# Despliegue al PC viejo (servidor-jm) — paso a paso

> Servidor objetivo: **Debian 13, Celeron 847, 1.57 GiB RAM**, Tailscale `100.76.131.36`, usuario `stiven`.
> Tu PC: **Zorin OS 18.2 (Linux)** — ya no usas Windows, así que `scp`, `rsync`, `ssh` y `tar` funcionan nativamente.
> Alias SSH configurado: **`MiServidorGlobal`** (ver `~/.ssh/config`).
> Regla de oro: **nunca compilar en el servidor** (RNF-10). El build se hace en el PC personal.

Leyenda: 💻 = se ejecuta en tu PC personal (Zorin OS) · 🖥️ = en el PC viejo (Debian 13)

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
mkdir -p ~/finanzas-app ~/finanzas-data ~/finanzas-app-new

# 1. Variables de entorno (crear UNA vez; NUNCA va a git)
cat > ~/finanzas-app/.env << 'EOF'
DATABASE_URL="file:/home/stiven/finanzas-data/db.sqlite"
# RECOVERY_CODE: generar en el servidor (nunca en este repositorio)
# Ejemplo: openssl rand -hex 32
# RECOVERY_CODE="<valor-generado-en-el-servidor>"
EOF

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

### Paso 3: En el servidor (Debian 13) 🖥️

```bash
# Conectar
ssh MiServidorGlobal

# 1. Entrar a la nueva versión
cd ~/finanzas-app-new

# 2. Dar permisos de ejecución al schema-engine de Prisma (scp/rsync no conserva +x)
chmod +x node_modules/@prisma/engines/schema-engine-*

# 3. Aplicar migraciones a la BD (solo si cambió el schema; si no, salta 0 migraciones)
#    La BD vive en ~/finanzas-data/finanzas.db y PERSISTE entre versiones.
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

---

## C. Probar

| Desde | URL |
|-------|-----|
| PC personal (misma casa, LAN) | `http://192.168.1.35:3000` (tu IP en Zorin) o `http://192.168.1.42:3000` |
| Cualquier dispositivo con Tailscale (fuera de casa) | `http://100.76.131.36:3000` |
| Tailscale Funnel (HTTPS, si lo activaste) | `https://servidor-jm.tail2db815.ts.net` |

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

El script copia `finanzas-data/db.sqlite` a `~/finanzas-backups/`.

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
6. Refrescar la página: `Ctrl+Shift+R` (hard refresh)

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

UFW (Uncomplicated Firewall) restringe el acceso al puerto 3000 solo desde tu red local y Tailscale, protegiendo el servidor de accesos no autorizados desde Internet público.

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

### Paso 9: Configurar backup automático (si no está hecho)

El script `backup-db.sh` copia la base de datos SQLite a una carpeta de backups y conserva solo las últimas 8 copias.

```bash
# Dar permisos de ejecución al script
chmod +x ~/finanzas-app/deploy/backup-db.sh

# Abrir el editor de crontab
crontab -e

# Agregar la siguiente línea al final del archivo (ejecuta domingo a las 3 AM):
0 3 * * 0 /home/stiven/finanzas-app/deploy/backup-db.sh
```

**Para verificar que está configurado:**
```bash
crontab -l
```
Deberías ver la línea que acabas de agregar.

**Para probar el backup manualmente:**
```bash
/home/stiven/finanzas-app/deploy/backup-db.sh
```

---

### Checklist final antes de dar por listo el despliegue

| # | Componente | Qué verificar | Comando de prueba | Estado |
|---|------------|---------------|-------------------|--------|
| 1 | Build local | `npm run lint`, `npm run build`, `npm run test` sin errores | `npm run lint && npm run build && npm run test` | ☐ |
| 2 | Base de datos | El archivo `finanzas.db` existe y no se modificó | `ls -la ~/finanzas-app-data/finanzas.db` | ☐ |
| 3 | Archivo .env | Existe y tiene `DATABASE_URL` correcto | `cat ~/finanzas-app/.env` | ☐ |
| 4 | Migraciones | Se aplicaron sin errores | `node node_modules/prisma/build/index.js migrate deploy` | ☐ |
| 5 | Servicio systemd | La app está corriendo | `systemctl status finanzas` (debe decir "active (running)") | ☐ |
| 6 | CSS servido | Los estilos CSS se cargan correctamente | `curl -I http://localhost:3000/_next/static/css/*.css` (debe ser 200 OK) | ☐ |
| 7 | Service Worker limpio | Navegador: SW desregistrado + hard refresh | Abrir DevTools → Application → Service Workers → Unregister, luego `Ctrl+Shift+R` | ☐ |
| 8 | Login accesible | Página de login carga | `curl -I http://100.76.131.36:3000/login` (debe ser 200) | ☐ |
| 9 | PWA instalable | Manifest e iconos sirven sin sesión | `curl -I http://100.76.131.36:3000/manifest.webmanifest` (debe ser 200) | ☐ |
| 10 | UFW configurado | Puerto 3000 solo desde LAN y Tailscale | `sudo ufw status verbose` | ☐ |
| 11 | Backup cron | Backup automático programado | `crontab -l` (debe mostrar la línea del backup) | ☐ |

### Notas importantes

1. **La base de datos NUNCA se toca** en este despliegue. Solo las migraciones de schema si cambiaron el modelo de datos.
2. **El `.env` del servidor NO se sobrescribe.** El script `package-deploy.mjs` ya lo excluye del paquete. Debes crearlo manualmente en el servidor (ver Paso 3a).
3. **El Service Worker del navegador es el culpable del fallo anterior.** Debe desregistrarse antes de probar el despliegue nuevo (ver Paso 6).
4. **Tailscale Funnel:** Si usas HTTPS vía Tailscale Funnel, asegura que `SESSION_COOKIE_SECURE=true` esté en el `.env` del servidor, de lo contrario la cookie de sesión no se enviará por HTTPS.

---

## H. Rotación de copias de seguridad y recuperación de cuentas eliminadas

### H.1. Rotación de backups de la base de datos

El script `deploy/backup-db.sh` se ejecuta semanalmente (domingo 3 AM via cron) y:
- Copia `finanzas-data/db.sqlite` a `finanzas-backups/finanzas.db.YYYY-MM-DD`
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
