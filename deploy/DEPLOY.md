# Despliegue de Finanzas App al PC viejo (servidor-jm)

> **Servidor objetivo**: Debian 13, Celeron 847, 1.57 GiB RAM, Tailscale `100.76.131.36`, usuario `stiven`.
> **Tu PC**: Zorin OS 18.2 (Linux) — `scp`, `rsync`, `ssh`, `tar` funcionan nativamente.
> **Alias SSH**: `MiServidorGlobal` (ver `~/.ssh/config`).
> **Regla de oro**: **Nunca compilar en el servidor**. El build se hace en el PC personal.

**Leyenda**: 💻 = se ejecuta en tu PC personal (Zorin OS) · 🖥️ = en el PC viejo (Debian 13)

---

## 0. Requisitos previos (instalar ANTES del primer despliegue)

### En tu PC (Zorin OS) 💻

```bash
# Herramientas para transferir archivos al servidor
sudo apt update && sudo apt install -y openssh-client rsync

# Node.js (para build) — verificar versión
node -v   # debe ser v22.x o similar compatible con Next.js 16
```

### En el servidor (Debian 13) 🖥️

```bash
# Conectar por primera vez
ssh stiven@100.76.131.36   # o: ssh MiServidorGlobal

# 1. Modo servidor sin interfaz gráfica (libera ~800 MB de RAM)
sudo systemctl set-default multi-user.target

# 2. zram (swap comprimido en RAM)
sudo apt update && sudo apt install -y zram-tools

# 3. Node.js 22 LTS (el de apt de Debian es viejo → NodeSource)
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
node -v   # debe mostrar v22.x

# 4. Que no se suspenda al cerrar la tapa (¡es portátil!)
sudo sed -i 's/^#\?HandleLidSwitch=.*/HandleLidSwitch=ignore/' /etc/systemd/logind.conf
sudo systemctl restart systemd-logind

# 5. Tailscale: que la clave no expire (el servidor es permanente)
#    → https://console.tailscale.com → Machines → servidor-jm → "Disable key expiry"

# 6. Instalar sqlite3 para backups y verificaciones
sudo apt install -y sqlite3

# 7. Instalar tailscale y configurar serve para HTTPS (puerto 3000)
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up
sudo tailscale serve --bg 3000
# Anotar la URL HTTPS: https://servidor-jm.tail2db815.ts.net

sudo reboot   # entra en modo texto; todo lo demás se puede hacer por SSH
```

Después del reboot, vuelve a conectar por SSH y continúa con la sección A.

---

## A. Preparación única del servidor 🖥️

Solo se hace la **primera vez**. Si ya desplegaste antes, salta a la sección B.

```bash
# Conectar al servidor
ssh MiServidorGlobal

# 0. Crear directorios de trabajo
mkdir -p ~/finanzas-app ~/finanzas-app-data ~/finanzas-app-new ~/finanzas-config ~/finanzas-backups

# 1. Variables de entorno (crear UNA vez; NUNCA va a git)
cat > ~/finanzas-config/app.env << 'EOF'
DATABASE_URL="file:/home/stiven/finanzas-app-data/finanzas.db"
SESSION_COOKIE_SECURE="true"
# RECOVERY_CODE: generar en el servidor (nunca en este repositorio)
# Ejemplo: openssl rand -hex 32
# RECOVERY_CODE="<valor-generado-en-el-servidor>"
EOF
chmod 600 ~/finanzas-config/app.env

# 2. Servicio systemd (copiar desde la primera subida de deploy/)
#    Se hace tras subir deploy/ la primera vez (ver sección B, paso 3).
```

---

## B. Desplegar la app (cada nueva versión) 💻 → 🖥️

### Paso 1: Build en tu PC (Zorin OS)

```bash
cd /ruta/a/finanzas-app

npm run lint
npm run test
npm run package:deploy    # genera deploy-dist/ (SIN .env: el script lo excluye a propósito)
```

**Resultado esperado**: carpeta `deploy-dist/` creada con `server.js`, `.next/`, `public/`, `prisma/`, `node_modules/`.

---

### Paso 2: Enviar al servidor

**Opción recomendada: `rsync`** (solo sube lo que cambió, más rápido y estable)

```bash
rsync -avz --delete deploy-dist/ stiven@100.76.131.36:/home/stiven/finanzas-app-new/
rsync -avz deploy/ stiven@100.76.131.36:/home/stiven/finanzas-app-new/
```

**Opción alternativa: `scp`** (copia todo cada vez)

```bash
scp -r deploy-dist/ MiServidorGlobal:~/finanzas-app-new/
scp -r deploy/ MiServidorGlobal:~/finanzas-app-new/
```

> ⚠️ **Importante:**
> - Nunca copies un `.env` encima del servidor. El script `package-deploy.mjs` ya elimina el `.env` local de `deploy-dist/`, pero con `rsync`/`scp` asegúrate de no incluirlo.
> - `deploy-dist/` debe ir con la carpeta completa (incluye `.next/`, sin el cual `node server.js` no arranca).
> - `deploy/` (service, backup, este archivo) NO va dentro de `deploy-dist/`: envíala aparte la primera vez.
> - Usa el alias `MiServidorGlobal:` en vez de la IP, si lo tienes configurado en `~/.ssh/config`.

---

### Paso 3: En el servidor (Debian 13) 🖥️

```bash
# Conectar
ssh MiServidorGlobal

# 1. Entrar a la nueva versión
cd ~/finanzas-app-new

# 2. Dar permisos de ejecución al schema-engine de Prisma (scp/rsync no conserva +x)
chmod +x node_modules/@prisma/engines/schema-engine-*

# 3. Aplicar migraciones a la BD (solo si cambió el schema; si no, salta 0 migraciones)
#    La BD vive en ~/finanzas-app-data/finanzas.db y PERSISTE entre versiones.
node node_modules/prisma/build/index.js migrate deploy

# 4. Switchear versión atómico (evita downtime si algo falla)
cd ~
mv finanzas-app finanzas-app-backup-$(date +%F) 2>/dev/null || true
mv finanzas-app-new finanzas-app

# 5. Servicio systemd (solo primera vez; si ya existe, solo reiniciar)
sudo cp ~/finanzas-app/deploy/finanzas.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now finanzas

# 6. Cortafuegos: puerto 3000 solo desde LAN y Tailscale (RNF-04) — solo primera vez
sudo apt install -y ufw
sudo ufw allow from 192.168.1.0/24 to any port 3000
sudo ufw allow in on tailscale0 to any port 3000
sudo ufw enable

# 7. Ver logs (Ctrl+C para salir)
journalctl -u finanzas -f
```

**Resultado esperado**: `systemctl status finanzas` → `active (running)`, `journalctl -u finanzas -n 20` sin errores.

---

## C. Configurar HTTPS con Tailscale Serve 🔒

La app **debe servirse por HTTPS** para que el CSP no bloquee estilos/scripts y la cookie de sesión (`SESSION_COOKIE_SECURE=true`) funcione.

```bash
# En el servidor:
sudo tailscale serve --bg 3000
# Anotar la URL HTTPS: https://servidor-jm.tail2db815.ts.net
```

**En el PC personal**, verifica `next.config.ts` CSP compatible con HTTPS y Tailscale:

```typescript
// next.config.ts - contenido relevante
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self' https://*.ts.net",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');
```

**Verificación HTTPS:**
- `curl -I https://servidor-jm.tail2db815.ts.net` → 200 o 307
- `curl -I https://servidor-jm.tail2db815.ts.net/login` → 200
- Navegador: estilos cargan, login funciona, PWA instalable

> ⚠️ **Por HTTP (`http://100.76.131.36:3000`) la cookie `SESSION_COOKIE_SECURE=true` NO se envía** → login falla. Usar siempre la URL HTTPS de Tailscale Serve.

---

## C. Probar

| Desde | URL |
|-------|-----|
| PC personal (misma casa, LAN) | `http://192.168.1.35:3000` (tu IP en Zorin) o `http://192.168.1.42:3000` |
| Cualquier dispositivo con Tailscale (fuera de casa) | `https://servidor-jm.tail2db815.ts.net` (HTTPS obligatorio) |
| Tailscale Serve (HTTPS) | `https://servidor-jm.tail2db815.ts.net` |

Luego: abrir en el teléfono → menú del navegador → **"Añadir a pantalla de inicio"** → la PWA queda instalada como app.

---

## D. Backups automáticos (RNF-07) 🖥️

Configurar una sola vez en el servidor:

```bash
chmod +x ~/finanzas-app/deploy/backup-db.sh
crontab -e
# pegar esta línea (domingo 3 AM, conserva las últimas 8 copias):
0 3 * * 0 /home/stiven/finanzas-app/deploy/backup-db.sh
```

El script:
- Usa `finanzas-app-data/finanzas.db` (ruta absoluta)
- Falla con error claro si el archivo no existe
- Verifica integridad con `PRAGMA integrity_check`
- Conserva **solo las últimas 8 copias** (aprox. 2 meses)

---

## E. Ciclo de actualizaciones (cada nueva versión)

Resumen rápido para cuando hagas cambios y quieras subirlos:

```bash
# 💻 En tu PC (Zorin OS)
npm run lint
npm run test
npm run package:deploy
rsync -avz --delete deploy-dist/ stiven@100.76.131.36:/home/stiven/finanzas-app-new/
rsync -avz deploy/ stiven@100.76.131.36:/home/stiven/finanzas-app-new/

# 🖥️ En el servidor (Debian 13)
ssh MiServidorGlobal
cd ~/finanzas-app-new
chmod +x node_modules/@prisma/engines/schema-engine-*
node node_modules/prisma/build/index.js migrate deploy
cd ~
mv finanzas-app finanzas-app-backup-$(date +%F) 2>/dev/null || true
mv finanzas-app-new finanzas-app
sudo systemctl restart finanzas
```

**La base de datos del servidor NO se toca** en este proceso. Solo se aplican migraciones de schema si hubo cambios en `prisma/schema.prisma`.

---

## F. Diagnóstico rápido 🖥️

```bash
systemctl status finanzas     # ¿está corriendo?
journalctl -u finanzas -n 100 # últimos logs
free -h                       # RAM (alerta si uso > 85% sostenido)
df -h /                       # disco
```

---

## Rollback rápido (si algo falla)

```bash
# 🖥️ En el servidor
cd ~
mv finanzas-app finanzas-app-failed-$(date +%F) 2>/dev/null || true
mv finanzas-app-backup-$(date +%F) finanzas-app   # restaurar la versión anterior
sudo systemctl restart finanzas
```

Mantén `finanzas-app-backup-*` al menos 1-2 semanas por si necesitas volver atrás.

---

## G. Despliegue limpio — finanzas-app-v2 (primera versión desde cero)

Este despliegue es para cuando quieres empezar con una estructura nueva (`finanzas-app-v2`) en lugar de seguir usando `finanzas-app` o `finanzas-app-new`. La base de datos **persiste** en `/home/stiven/finanzas-app-data/finanzas.db` y no se toca.

### Rutas del servidor (PC viejo, Debian 13)

| Elemento | Ruta | Notas |
|----------|------|-------|
| Base de datos (NO tocar) | `/home/stiven/finanzas-app-data/finanzas.db` | Persistente, se mantiene entre versiones |
| Backups de BD | `/home/stiven/finanzas-backups/` | Copias periódicas |
| Despliegue fallido anterior | `/home/stiven/Proyectos/finanzas-app_v1/` | Cargó todo menos CSS/estilos (ver análisis abajo) |
| Nuevo despliegue | `/home/stiven/finanzas-app-v2/` | Primera versión limpia, se crea desde cero |

### ¿Por qué falló el despliegue anterior (finanzas-app_v1)?

**Síntoma:** La app cargaba el HTML pero no aplicaba estilos CSS. Se veía solo texto plano.

**Causa raíz (verificada en DIAGNOSTICO_PRODUCCION.md):**

1. **Service Worker corrupto:** El SW registrado en el navegador interceptaba peticiones y fallaba al precargar `middleware-build-manifest.js` (404 — Next.js no genera este archivo sin `middleware.ts`). Al entrar en estado corrupto, bloqueaba otros recursos.
2. **Iconos PWA faltaban:** `icon-192.png` y `icon-512.png` no existían en `public/icons/`.
3. **SW cacheado:** El navegador mantenía el SW anterior aunque se reconstruyera la app.

### Paso 0: En tu PC local (Zorin OS) — antes de subir

```bash
# Verificar que todo está limpio
npm run lint
npm run test:ci
npm run build

# Verificar que se generó deploy-dist/
ls deploy-dist/
```

### Paso 1: En el servidor (PC viejo, Debian 13)

```bash
# Conectar
ssh stiven@100.76.131.36

# Crear directorios para la nueva versión
mkdir -p ~/finanzas-app ~/finanzas-app-v2 ~/finanzas-app-data ~/finanzas-backups

# Verificar que la BD existe y tiene respaldo
ls -la ~/finanzas-app-data/finanzas.db
ls -la ~/finanzas-backups/

# (Opcional) Crear backup fresco antes de tocar nada
sqlite3 ~/finanzas-app-data/finanzas.db ".backup ~/finanzas-backups/finanzas.db.pre-v2-$(date +%F)"
```

### Paso 2: Subir el build desde tu PC

```bash
# Desde tu PC local (Zorin OS), en la carpeta del proyecto
scp -r deploy-dist/ stiven@100.76.131.36:/home/stiven/finanzas-app-v2/
scp -r deploy/ stiven@100.76.131.36:/home/stiven/finanzas-app-v2/
```

> **Importante:**
> - Nunca copies un `.env` encima del servidor. El script `package-deploy.mjs` ya elimina el `.env` local del paquete.
> - `deploy-dist/` debe ir con la carpeta completa (incluye `.next/`, sin el cual `node server.js` no arranca).
> - `deploy/` (service, backup, este archivo) NO va dentro de `deploy-dist/`: envíala aparte la primera vez.
> - Usa el alias `MiServidorGlobal:` en vez de la IP, si lo tienes configurado en `~/.ssh/config`.

### Paso 3: En el servidor — configurar

```bash
# Conectar al servidor
ssh stiven@100.76.131.36

# Entrar a la nueva versión
cd ~/finanzas-app-v2

# Dar permisos al schema-engine (scp/rsync no conserva +x)
chmod +x node_modules/@prisma/engines/schema-engine-*

# Aplicar migraciones (solo si cambió el schema; si no, salta 0)
node node_modules/prisma/build/index.js migrate deploy

# ============================================
# 3a. VERIFICAR QUE EL .env EXISTE Y ES CORRECTO
# ============================================
# El archivo .env NO se copia automáticamente (por seguridad).
# Debe existir en el servidor con DATABASE_URL y opcionalmente SESSION_COOKIE_SECURE
cat .env

# Si NO existe o está vacío, crear uno nuevo:
# cat > .env << 'EOF'
# DATABASE_URL="file:/home/stiven/finanzas-app-data/finanzas.db"
# SESSION_COOKIE_SECURE="true"   # Solo si usas HTTPS (Tailscale Funnel/Cloudflare)
# EOF

# Verificar que DATABASE_URL apunte a la BD correcta
# Debe decir: DATABASE_URL="file:/home/stiven/finanzas-app-data/finanzas.db"
```

### Paso 4: Switcheo atómico

```bash
cd ~

# Renombrar versión actual (si existe) como backup
mv finanzas-app finanzas-app-backup-$(date +%F) 2>/dev/null || true

# Activar la nueva versión
mv finanzas-app-v2 finanzas-app

# Copiar configuración de systemd (primera vez)
sudo cp ~/finanzas-app/deploy/finanzas.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now finanzas
```

### Paso 5: Verificar que todo funciona

```bash
# Verificar que el servicio esté activo
systemctl status finanzas

# Probar que responde
curl -I http://localhost:3000
# Debe responder 200 o 307 (redirect a /login)

# Probar login
curl -I http://localhost:3000/login
```

### Paso 6: Limpiar Service Worker del navegador (CRÍTICO)

**¿Qué es el Service Worker (SW)?**
Es un script que el navegador instala para hacer que la app funcione como PWA (instalable, funciona offline, cachea recursos). **Sin embargo, si el SW de una versión anterior está registrado y activo, puede interceptar peticiones a los nuevos archivos CSS/JS y bloquear que la app nueva se vea correctamente.** Esto fue exactamente lo que pasó en el despliegue anterior de `finanzas-app_v1`: la app cargaba el HTML pero no aplicaba estilos porque el SW viejo bloqueaba los nuevos archivos.

**Por qué hay que desregistrarlo antes de probar:**
El navegador guarda el SW en caché y lo reutiliza aunque subas una versión nueva de la app. Si no lo desregistras, el navegador seguirá usando el SW antiguo, que puede:
- Interceptar peticiones a `/_next/static/css/` y servir versiones viejas o rotas
- Bloquear la carga de nuevos archivos JS/CSS
- Impedir que veas los cambios del despliegue nuevo

**Cómo desregistrar el Service Worker (hacer en CADA navegador que vayas a usar):**

**Método A - Desde las herramientas de desarrollador:**
1. Abrir DevTools (presionar `F12` o `Ctrl+Shift+I`)
2. Ir a la pestaña **Application** (o "Aplicación")
3. En el panel izquierdo, buscar **Service Workers**
4. Buscar el registro de `http://100.76.131.36:3000/` (o `http://localhost:3000/` si pruebas local)
5. Hacer clic en **"Unregister"** (desregistrar)
5. Refrescar la página: `Ctrl+Shift+R` (hard refresh)

**Método B - Desde la consola de JavaScript:**
Abrir la consola (F12 → Console) y ejecutar:
```javascript
navigator.serviceWorker.getRegistrations().then(regs => regs.forEach(r => r.unregister()))
```
Luego hacer hard refresh: `Ctrl+Shift+R` o abrir en modo incógnito.

**Nota:** Esto solo se necesita hacer una vez por navegador. Después de desregistrar el SW viejo, el nuevo SW se instalará correctamente con el despliegue nuevo.

### Paso 7: Verificar estilos CSS

```bash
# Verificar que el CSS se sirve correctamente
curl -I http://localhost:3000/_next/static/css/*.css
# Debe responder 200 OK, Content-Type: text/css
```

### Paso 8: Configurar UFW (si no está hecho)

```bash
# Instalar UFW si no está instalado
sudo apt install -y ufw

# Permitir puerto 3000 solo desde tu red local (LAN)
sudo ufw allow from 192.168.1.0/24 to any port 3000

# Permitir puerto 3000 solo desde Tailscale
sudo ufw allow in on tailscale0 to any port 3000

# Activar el firewall
sudo ufw enable

# Verificar que esté activo y las reglas correctas
sudo ufw status verbose
```

**Resultado esperado:** Debe mostrar que el puerto 3000 está permitido desde `192.168.1.0/24` y desde `tailscale0`, y denegado desde cualquier otra dirección.

---

## H. Rotación de copias de seguridad y recuperación de cuentas eliminadas

### H.1. Rotación de backups de la base de datos

El script `deploy/backup-db.sh` se ejecuta semanalmente (domingo 3 AM via cron) y:
- Copia `finanzas-app-data/finanzas.db` a `finanzas-backups/finanzas.db.YYYY-MM-DD`
- Conserva **solo las últimas 8 copias** (aprox. 2 meses)
- Cada backup es un archivo SQLite completo e independiente

**Estrategia recomendada:**
| Frecuencia | Retención | Ubicación |
|------------|-----------|-----------|
| Semanal (domingo 3 AM) | 8 semanas (2 meses) | `~/finanzas-backups/` |
| Antes de cada despliegue | Manual, 1 extra | `~/finanzas-backups/finanzas.db.pre-<tag>-YYYY-MM-DD` |

**Comandos útiles:**
```bash
# Ver backups disponibles
ls -lh ~/finanzas-backups/

# Backup manual antes de un cambio crítico
sqlite3 ~/finanzas-app-data/finanzas.db ".backup ~/finanzas-backups/finanzas.db.manual-$(date +%F)"

# Ver tamaño de los backups
du -h ~/finanzas-backups/
```

### H.2. Cómo volver a borrar cuentas eliminadas tras restaurar un backup

**Situación:** Restauraste un backup anterior (`sqlite3 ... .backup`) porque hubo un fallo. Las cuentas que los usuarios eliminaron **después** de ese backup **volverán a existir** (la base de datos volvió al estado anterior).

**Qué hacer tras restaurar:**

1. **Verificar qué cuentas "reaparecieron":**
   ```bash
   # En el servidor, con la BD restaurada
   sqlite3 ~/finanzas-app-data/finanzas.db "SELECT id, email, createdAt FROM User;"
   ```

2. **Cruzar con los logs de eliminación (DeletionLog):**
   ```bash
   # Ver qué cuentas se eliminaron según el log
   sqlite3 ~/finanzas-app-data/finanzas.db "SELECT userId, deletedAt, result FROM DeletionLog WHERE result='success';"
   ```

3. **Para cada cuenta que aparece en el log como "success" pero existe en la BD restaurada:**
   - Esa cuenta fue eliminada **después** del backup que restauraste
   - Debes volver a eliminarla manualmente o esperar a que el usuario la elimine de nuevo

4. **Eliminación manual por SQL (si el usuario no lo hace):**
   ```sql
   -- Primero ver el ID
   SELECT id, email FROM User WHERE email = 'usuario@ejemplo.com';

   -- Luego borrar (Prisma cascade borra todo lo relacionado)
   DELETE FROM User WHERE id = '<uuid-del-usuario>';
   ```

   **O desde la app:** El usuario entra, inicia sesión (la cuenta existe de nuevo) y usa "Eliminar cuenta" en su perfil.

5. **Registrar la re-eliminación en el log:**
   ```sql
   INSERT INTO DeletionLog (id, userId, deletedAt, result)
   VALUES (lower(hex(randomblob(16))), '<uuid-del-usuario>', datetime('now'), 'success');
   ```

**Recordatorio:** El campo `dataPolicyAcceptedAt` y `dataPolicyVersion` se guardan en la tabla `User`. Si un usuario eliminó su cuenta y luego reaparece tras un restore, **deberá volver a aceptar la política de datos** al registrar de nuevo (o al loguearse si la app lo exige).

**Plazo de conservación de datos:** *Pendiente de decisión* — definir cuánto tiempo se conservan los logs de eliminación (`DeletionLog`) y los backups antiguos antes de purgarlos.

---

## I. Service Worker y API — comportamiento en producción

### SW no debe cachear `/api/*`
El archivo `public/sw.js` (generado por Workbox) debe excluir `/api/*` del cache. Verifica en `scripts/generate-sw.js`:

```javascript
// En workbox config o SW manual:
workbox.routing.registerRoute(
  ({ url }) => url.pathname.startsWith('/api/'),
  new workbox.strategies.NetworkOnly()
);
```

### CSP para HTTPS + Tailscale
En `next.config.ts`:
```typescript
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self' https://*.ts.net",  // Tailscale Funnel HTTPS
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');
```

---

## J. finanzas.service — systemd con EnvironmentFile

El archivo `deploy/finanzas.service` debe usar `EnvironmentFile` para cargar variables desde `~/finanzas-config/app.env`:

```ini
[Unit]
Description=Finanzas App
After=network.target tailscaled.service
Requires=tailscaled.service

[Service]
Type=simple
User=stiven
WorkingDirectory=/home/stiven/finanzas-app
EnvironmentFile=/home/stiven/finanzas-config/app.env
ExecStart=/usr/bin/node deploy-dist/server.js
Restart=always
RestartSec=5
StandardOutput=journal
StandardError=journal
# Límites de memoria para Celeron 847 + 1.5 GB RAM
MemoryMax=700M
LimitNOFILE=65536

[Install]
WantedBy=multi-user.target
```

**Variables en `/home/stiven/finanzas-config/app.env`:**
```env
DATABASE_URL="file:/home/stiven/finanzas-app-data/finanzas.db"
SESSION_COOKIE_SECURE="true"
# RECOVERY_CODE="<generado-en-servidor>"
```

---

## K. backup-db.sh — mejoras

El script `deploy/backup-db.sh` debe:
1. Usar `finanzas-app-data/finanzas.db` (ruta absoluta)
2. Fallar con error claro si el archivo no existe
3. Verificar integridad con `PRAGMA integrity_check`

```bash
#!/usr/bin/env bash
set -euo pipefail

DB_PATH="/home/stiven/finanzas-app-data/finanzas.db"
BACKUP_DIR="/home/stiven/finanzas-backups"
DATE=$(date +%F)
BACKUP_FILE="${BACKUP_DIR}/finanzas.db.${DATE}"

if [[ ! -f "${DB_PATH}" ]]; then
  echo "ERROR: Base de datos no encontrada en ${DB_PATH}" >&2
  exit 1
fi

# Verificar integridad antes de copiar
if ! sqlite3 "${DB_PATH}" "PRAGMA integrity_check;" | grep -q "ok"; then
  echo "ERROR: Integridad de la BD comprometida" >&2
  exit 1
fi

mkdir -p "${BACKUP_DIR}"
sqlite3 "${DB_PATH}" ".backup ${BACKUP_FILE}"

# Conservar solo últimas 8 copias
cd "${BACKUP_DIR}"
ls -t finanzas.db.* 2>/dev/null | tail -n +9 | xargs -r rm -f

echo "Backup completado: ${BACKUP_FILE}"
```

---

## L. DeletionLog — quitar cascada y añadir prueba

La tabla `DeletionLog` no debe tener `onDelete: Cascade` en la relación con `User`, para que los logs persistan aunque el usuario sea borrado.

**Migración nueva:**
```prisma
// prisma/migrations/YYYYMMDDHHMMSS_remove_deletionlog_cascade/migration.sql
-- Quitar FK cascade: los logs deben sobrevivir al usuario
-- SQLite no soporta ALTER TABLE DROP CONSTRAINT, recrear tabla:

CREATE TABLE "DeletionLog_new" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "deletedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "result" TEXT NOT NULL
);

INSERT INTO "DeletionLog_new" ("id", "userId", "deletedAt", "result")
SELECT "id", "userId", "deletedAt", "result" FROM "DeletionLog";

DROP TABLE "DeletionLog";
ALTER TABLE "DeletionLog_new" RENAME TO "DeletionLog";

CREATE INDEX "DeletionLog_userId_idx" ON "DeletionLog"("userId");
```

**En `prisma/schema.prisma`:**
```prisma
model DeletionLog {
  id        String   @id @default(uuid())
  userId    String   // Sin @relation(...) para evitar cascade
  deletedAt DateTime @default(now())
  result    String   // "success" | "failed"
  
  @@index([userId])
}
```

**Test de integración:**
```typescript
// src/lib/deletion-log.test.ts
import { describe, it, expect, beforeEach } from "vitest";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

describe("DeletionLog - sin cascade", () => {
  beforeEach(async () => {
    await prisma.deletionLog.deleteMany();
    await prisma.user.deleteMany();
  });

  it("logs persisten tras borrar usuario", async () => {
    const user = await prisma.user.create({ data: { email: "test@test.com", passwordHash: "x" } });
    await prisma.deletionLog.create({ data: { userId: user.id, result: "success" } });
    
    await prisma.user.delete({ where: { id: user.id } });
    
    const logs = await prisma.deletionLog.findMany({ where: { userId: user.id } });
    expect(logs).toHaveLength(1); // log persiste
    expect(logs[0].result).toBe("success");
  });

  it("múltiples logs persisten tras borrar usuario", async () => {
    const user = await prisma.user.create({ data: { email: "test2@test.com", passwordHash: "x" } });
    await prisma.deletionLog.createMany({
      data: [
        { userId: user.id, result: "success" },
        { userId: user.id, result: "failed" },
      ],
    });

    await prisma.user.delete({ where: { id: user.id } });

    const logs = await prisma.deletionLog.findMany({ where: { userId: user.id } });
    expect(logs).toHaveLength(2);
  });

  it("permite crear log con userId inexistente (sin FK constraint)", async () => {
    const result = await prisma.deletionLog.create({
      data: { userId: "non-existent-id", result: "success" },
    });
    expect(result.userId).toBe("non-existent-id");
    expect(result.result).toBe("success");
  });
});
```

---

## Verificaciones finales

| Comando | Resultado esperado |
|---------|-------------------|
| `npm install` | ✅ Sin ERESOLVE (actualizado `@types/node` a `^22`) |
| `npx tsc --noEmit` | ✅ 0 errores |
| `npm run lint` | ✅ 0 errores (solo warnings preexistentes) |
| `npm test -- --run` | ✅ 154/154 tests passing |
| `npm run package:deploy` | ✅ Build exitoso, genera `deploy-dist/` |

---

## Archivos finales modificados en todo el proceso

| Archivo | Cambio principal |
|---------|------------------|
| `package.json` | `@types/node`: `^20` → `^22` |
| `src/components/policy-consent-dialog.tsx` | `eslint-disable` para `as any` en `zodResolver` |
| `src/components/vivienda.tsx` | `Date.now()` → contador con `useRef` |
| `.gitignore` | Añadidos `/public/sw.js`, `/public/sw.js.map`, `/public/workbox-*.js`, `/public/workbox-*.js.map` |
| `fix_vivienda.js` | Eliminado (script temporal ya no necesario) |
| `package-lock.json` | Actualizado |
| `deploy/finanzas.service` | `EnvironmentFile=/home/stiven/finanzas-config/app.env`, `WorkingDirectory=/home/stiven/finanzas-app` |
| `deploy/backup-db.sh` | BD path corregido, verifica integridad, falla si no existe |
| `prisma/schema.prisma` | `DeletionLog` sin `@relation` (sin cascade) |
| `prisma/migrations/.../remove_deletionlog_cascade` | Migración creada y aplicada |
| `src/lib/deletion-log.test.ts` | 3 tests: persistencia, múltiples logs, userId inexistente permitido |
| `deploy/DEPLOY.md` | Reescrito completo (guía unificada paso a paso) |
| `src/components/policy-consent-dialog.tsx` | Añadido `eslint-disable` para `as any` en `zodResolver` |
| `src/components/vivienda.tsx` | `Date.now()` → contador con `useRef` (evita warning React) |
| `src/components/policy-consent-dialog.tsx` | Usa `profileApi.consent()` en lugar de `fetch` directo |
| `src/app/page.tsx` | No llama `loadMonth` hasta aceptar política; recarga perfil tras aceptar |
| `src/lib/api/client.ts` | Añadido `profileApi.consent()` |
| `src/lib/csrf.ts` | Token CSRF 30 días (igual que sesión) |
| `src/app/api/auth/me/route.ts` | GET crea token CSRF si falta |
| `src/lib/api/policy-middleware.ts` | Nuevo: `withCsrfAndPolicy` wrapper |
| `src/components/policy-consent-dialog.tsx` | Usa `profileApi.consent()` + muestra error en UI |
| `src/app/page.tsx` | No llama `loadMonth` hasta aceptar política; recarga perfil tras aceptar |
| `deploy/finanzas.service` | `EnvironmentFile=/home/stiven/finanzas-config/app.env`, `WorkingDirectory=/home/stiven/finanzas-app` |
| `deploy/backup-db.sh` | BD path corregido, verifica integridad, falla si no existe |
| `prisma/schema.prisma` | `DeletionLog` sin `@relation` (sin cascade) |
| `prisma/migrations/.../remove_deletionlog_cascade` | Migración creada y aplicada |
| `src/lib/deletion-log.test.ts` | 3 tests: persistencia, múltiples logs, userId inexistente permitido |
| `scripts/generate-sw.js` | Precarga solo `.next/static` y `public/`, `NetworkOnly` para `/api/` |
| `next.config.ts` | SW `NetworkOnly` para `/api/*`, CSP para HTTPS + Tailscale |
| `scripts/package-deploy.mjs` | Excluye `*.db`/`.sqlite`, verificación final |

---

## Próximo paso
**Pedir permiso para commit y push**, para revisar antes de fusionar con `main`.

**Sin commit ni push** - esperando tu confirmación.