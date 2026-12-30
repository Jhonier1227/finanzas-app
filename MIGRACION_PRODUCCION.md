# Guía de Migración a Producción - Finanzas App

> **Versión:** 1.0  
> **Fecha:** 2026-11-28  
> **Proyecto:** Finanzas App - Migración a `~/Proyectos/finanzas-app_v1`

---

## 📋 **Resumen**

Este documento describe paso a paso cómo migrar la aplicación **Finanzas App** desde la ubicación actual (`~/finanzas-app`) a la nueva estructura organizada en `~/Proyectos/finanzas-app_v1`, manteniendo la base de datos actual (`finanzas-app-data/finanzas.db`) y configurando todo para producción con Tailscale Funnel HTTPS.

---

## ⚠️ **IMPORTANTE: Permisos y Estructura de Carpetas**

> **⚠️ CRÍTICO: Nunca crear carpetas en `/` (root del sistema).**  
> Todo debe ir en `/home/stiven/` (home del usuario). Si ya creaste carpetas en `/`, muévelas primero:

```bash
# Si creaste carpetas en / por error, muévelas a tu home:
sudo mv /finanzas-app /finanzas-app-data /finanzas-app-old /finanzas-backups /Proyectos /home/stiven/
sudo chown -R stiven:stiven /home/stiven/finanzas-app /home/stiven/finanzas-app-data /home/stiven/finanzas-app-old /home/stiven/finanzas-backups /home/stiven/Proyectos
```

### **Estructura CORRECTA (todo en /home/stiven/):**
```
stiven@servidor-jm:~$ tree -L 3
.
├── Proyectos/
│   └── finanzas-app_v1/           # Nueva versión (deploy-dist)
│       ├── deploy-dist/           # Build standalone (Next.js)
│       ├── deploy/                # Scripts deploy, backup, systemd
│       │   ├── backup-db.sh
│       │   ├── finanzas.service
│       │   └── tailscale-funnel.service
│       ├── .env                   # Variables de producción
│       ├── package.json
│       ├── .next/                 # Build output
│       └── node_modules/          # Solo dependencias prod
├── finanzas-app-data/             # Base de datos (se mantiene)
│   ├── finanzas.db                # BD actual (10.6 MB)
│   └── finanzas.db.backup-*       # Backups históricos
├── finanzas-backups/              # Backups automáticos + manuales
│   ├── finanzas.db.20261126-022600
│   ├── .env.20261126-024000
│   └── ...
├── finanzas-app-old/              # (Eliminar tras validar)
└── Proyectos/                     # (Otros proyectos)
```

> **Regla de oro:** Todo en `/home/stiven/`, **nada en `/`**. Usa `sudo` solo para `systemctl`, `ufw`, `cp` a `/etc/`, y `reboot`.

---

## 📋 **Checklist Rápido de Migración**

| Paso | Acción | Comando/Verificación | ✅ |
|------|--------|---------------------|-----|
| 1 | Build local OK | `npm run lint && npm run build && npm run test` | ☐ |
| 2 | Backup BD actual | `cp ~/finanzas-app-data/finanzas.db ~/finanzas-backups/` | ☐ |
| 3 | Backup .env | `cp ~/finanzas-app/.env ~/finanzas-backups/` | ☐ |
| 4 | Scp deploy-dist/ | `scp -r deploy-dist/ servidor:~/Proyectos/finanzas-app_v1/` | ☐ |
| 4 | Scp deploy/ | `scp -r deploy/ servidor:~/Proyectos/finanzas-app_v1/` | ☐ |
| 5 | .env producción | Creado en `~/Proyectos/finanzas-app_v1/.env` | ☐ |
| 6 | `npm ci --omit=dev` | Ejecutado en servidor | ☐ |
| 7 | `npx prisma migrate deploy` | Ejecutado | ☐ |
| 8 | Systemd services | `finanzas` + `tailscale-funnel` active | ☐ |
| 9 | Cron backup | `crontab -e` configurado | ☐ |
| 8 | UFW configurado | Puerto 3000 + tailscale0 | ☐ |
| 9 | Test reinicio | `sudo reboot` → todo auto-inicia | ☐ |
| 10 | Limpieza | `rm -rf ~/finanzas-app-old` (tras validar) | ☐ |

---

## 🖥️ **PASO A PASO - MIGRACIÓN DETALLADA**

### **FASE 1: Preparación en PC Personal (Windows)**

```powershell
# 1. En tu PC personal (Windows)
cd C:\Users\maily\Music\Prueba_modelo\finanzas-app

# 2. Verificar estado limpio
npm run lint
npm run test
npm run build

# 3. Generar paquete de despliegue (genera deploy-dist/)
npm run package:deploy

# 4. Verificar que se generó deploy-dist/
ls deploy-dist/
# Debe contener: .next/, node_modules/, package.json, public/, server.js, etc.
```

### **2. En el PC Viejo (Servidor) - Preparar Estructura**

```bash
# Conectar por SSH al servidor
ssh stiven@servidor-jm

# 1. Crear estructura de directorios nueva (EN TU HOME, NO EN /)
mkdir -p ~/Proyectos/finanzas-app_v1
mkdir -p ~/finanzas-backups

# 2. Detener servicios actuales
sudo systemctl stop finanzas
sudo systemctl stop tailscale-funnel  # si existe

# 3. Backup de la BD actual (CRÍTICO)
cp ~/finanzas-app-data/finanzas.db ~/finanzas-backups/finanzas.db.$(date +%Y%m%d-%H%M%S)

# 4. Backup del .env actual (tiene RECOVERY_CODE, etc.)
cp ~/finanzas-app/.env ~/finanzas-backups/.env.$(date +%Y%m%d-%H%M%S)

# 3. Verificar backups
ls -la ~/finanzas-backups/
```

### **3. En tu PC Personal - Enviar Nuevo Build**

```powershell
# Desde tu PC personal (Windows)
# Usar el alias SSH configurado (MiServidorGlobal) o IP Tailscale

# ⚠️ IMPORTANTE: 
# - SIN barra final en el origen (deploy-dist NO deploy-dist/)
# - Usar ruta absoluta /home/stiven/... en destino (no ~)
# - Usar scp -C para compresión

# Enviar build standalone
scp -C -r deploy-dist stiven@servidor-jm:/home/stiven/Proyectos/finanzas-app_v1/

# Enviar scripts de deploy
scp -C -r deploy stiven@servidor-jm:/home/stiven/Proyectos/finanzas-app_v1/

# Si usas IP Tailscale en lugar de alias:
# scp -C -r deploy-dist stiven@100.76.131.36:/home/stiven/Proyectos/finanzas-app_v1/
# scp -C -r deploy stiven@100.76.131.36:/home/stiven/Proyectos/finanzas-app_v1/
```

### **4. En el PC Viejo - Configurar Nueva Versión**

```bash
# 1. Entrar a la nueva carpeta
cd ~/Proyectos/finanzas-app_v1

# 2. Crear .env de producción (usar backup como referencia)
cat > .env << 'EOF'
DATABASE_URL="file:/home/stiven/finanzas-app-data/finanzas.db"
# RECOVERY_CODE: generar en el servidor (NUNCA en este repositorio)
# Ejemplo: openssl rand -hex 32
# RECOVERY_CODE="<valor-generado-en-el-servidor>"
# Opcional: Rate limit Redis (producción)
# UPSTASH_REDIS_REST_URL="https://..."
# UPSTASH_REDIS_REST_TOKEN="..."
EOF

# 3. Dar permisos a scripts
chmod +x deploy/backup-db.sh
chmod +x deploy/finanzas.service 2>/dev/null || true
chmod +x deploy/tailscale-funnel.service 2>/dev/null || true

# 4. Instalar dependencias de producción (solo runtime, no dev)
npm ci --omit=dev

# 3. Verificar que prisma client se generó
npx prisma generate

# 4. Aplicar migraciones (si hay nuevas)
npx prisma migrate deploy
```

### **5. Configurar Systemd Services (requiere sudo)**

```bash
# 1. Copiar/actualizar service de la app
sudo cp ~/Proyectos/finanzas-app_v1/deploy/finanzas.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now finanzas

# 2. Copiar/actualizar service de Tailscale Funnel
sudo cp ~/Proyectos/finanzas-app_v1/deploy/tailscale-funnel.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now tailscale-funnel

# 3. Verificar ambos servicios
systemctl status finanzas
systemctl status tailscale-funnel

# Ver logs si hay problemas
journalctl -u finanzas -f
journalctl -u tailscale-funnel -f
```

### **5. Configurar Cron para Backups Automáticos**

```bash
# Editar crontab
crontab -e

# Agregar línea (domingo 3 AM, conserva últimas 8 copias):
0 3 * * 0 /home/stiven/Proyectos/finanzas-app_v1/deploy/backup-db.sh
```

### **6. Configurar Firewall (UFW)**

```bash
sudo ufw allow from 192.168.1.0/24 to any port 3000
sudo ufw allow in on tailscale0 to any port 3000
sudo ufw enable
```

### **6. Probar la Nueva Versión**

```bash
# 1. Verificar que la app responde localmente
curl -I http://localhost:3000

# 2. Verificar Tailscale Funnel
curl -I https://servidor-jm.tail2db815.ts.net/

# 3. Probar login en navegador
# Abrir https://servidor-jm.tail2db815.ts.net/ en navegador
```

### **7. Test de Reinicio Completo (CRÍTICO)**

```bash
# Reiniciar servidor completo
sudo reboot

# Esperar 2-3 minutos y verificar:
systemctl status finanzas
# Debe mostrar: Active: active (running)

systemctl status tailscale-funnel
# Debe mostrar: Active: active (running)

# Verificar acceso externo
curl -I https://servidor-jm.tail2db815.ts.net/
# Debe responder HTTP/2 307 → location: /login
```

### **8. Limpieza Post-Migración (tras validar 1-2 semanas)**

```bash
# 1. Eliminar versión antigua
rm -rf ~/finanzas-app-old

# 2. Eliminar carpeta antigua (opcional, mantener por seguridad unas semanas)
# rm -rf ~/finanzas-app

# 3. Verificar backups
ls -la ~/finanzas-backups/

# 4. Verificar que la BD apunta al lugar correcto
cat ~/Proyectos/finanzas-app_v1/.env
# DATABASE_URL="file:/home/stiven/finanzas-app-data/finanzas.db"
```

---

## 📂 **Estructura Final Esperada**

```bash
stiven@servidor-jm:~$ tree -L 3
.
├── Proyectos
│   └── finanzas-app_v1/
│       ├── deploy-dist/          # Build standalone (Next.js)
│       ├── deploy/               # Scripts deploy, backup, systemd
│       │   ├── backup-db.sh
│       │   ├── finanzas.service
│       │   └── tailscale-funnel.service
│       ├── .env                  # Variables producción
│       ├── package.json
│       ├── .next/                # Build output
│       └── node_modules/         # Solo dependencias prod
├── finanzas-app-data/
│   ├── finanzas.db               # BD actual (10.6 MB)
│   └── finanzas.db.backup-*      # Backups históricos
├── finanzas-backups/
│   ├── finanzas.db.20261126-022600
│   ├── .env.20261126-024000
│   └── ...
├── finanzas-app-old/             # (Eliminar tras validar)
└── Proyectos/                    # (Otros proyectos)
```

---

## ⚠️ **Notas Importantes / Troubleshooting**

### **Si el servicio `tailscale-funnel` falla:**
```bash
# Ver logs
journalctl -u tailscale-funnel -n 50 --no-pager

# Verificar tailscale
tailscale status

# Probar manualmente
sudo -u stiven tailscale funnel 3000
```

### **Si la app no inicia:**
```bash
# Ver logs
journalctl -u finanzas -n 100 --no-pager

# Verificar BD
ls -la ~/finanzas-app-data/finanzas.db

# Verificar .env
cat ~/Proyectos/finanzas-app_v1/.env
```

### **Si el build falla en el servidor:**
```bash
# En el servidor, dentro de ~/Proyectos/finanzas-app_v1
npm ci --omit=dev
npx prisma generate
npx prisma migrate deploy
```

### **Verificar Tailscale Funnel:**
```bash
# Ver URL actual
tailscale funnel status

# Debería mostrar algo como:
# https://servidor-jm.tail2db815.ts.net -> localhost:3000
```

---

## ⚠️ **Notas Importantes / Recordatorios**

| ⚠️ Importante | Descripción |
|---------------|-------------|
| **NUNCA copies `.env` al repo** | Está en `.gitignore` |
| **`finanzas-app-data/` se mantiene** | Es la BD compartida entre versiones |
| **`finanzas-app-old`** | Mantener 1-2 semanas por si hay rollback |
| **`finanzas-app-data` NO se mueve** | La BD se queda donde está, la app apunta via `DATABASE_URL` |
| **RECOVERY_CODE** | Generar en el servidor (nunca en git); ver .env.example |
| **Tailscale Funnel URL** | `https://servidor-jm.tail2db815.ts.net` (gratis, fija, HTTPS) |
| **Permisos** | Todo en `/home/stiven/`, usa `sudo` solo para `systemctl`, `ufw`, `cp` a `/etc/`, `reboot` |

---

## 📞 **Contacto / Soporte**

Si algo falla durante la migración:

1. **Revisa logs:** `journalctl -u finanzas -n 100`
2. **Verifica BD:** `sqlite3 ~/finanzas-app-data/finanzas.db ".tables"`
3. **Rollback rápido:** `mv ~/Proyectos/finanzas-app_v1 ~/Proyectos/finanzas-app_v1.failed && mv ~/finanzas-app-old ~/finanzas-app_v1` (restaurar anterior)

---

**Última actualización:** 2026-11-28  
**Versión:** 1.1  
**Autor:** Asistente IA + Usuario  
**Proyecto:** Finanzas App v1.0.0

---

## 📋 **Checklist Rápido de Migración**

| Paso | Acción | Comando/Verificación | ✅ |
|------|--------|---------------------|-----|
| 1 | Build local OK | `npm run lint && npm run build && npm run test` | ☐ |
| 2 | Backup BD actual | `cp ~/finanzas-app-data/finanzas.db ~/finanzas-backups/` | ☐ |
| 3 | Backup .env | `cp ~/finanzas-app/.env ~/finanzas-backups/` | ☐ |
| 4 | Scp deploy-dist/ | `scp -r deploy-dist/ servidor:~/Proyectos/finanzas-app_v1/` | ☐ |
| 5 | Scp deploy/ | `scp -r deploy/ servidor:~/Proyectos/finanzas-app_v1/` | ☐ |
| 6 | .env producción | Creado en `~/Proyectos/finanzas-app_v1/.env` | ☐ |
| 7 | `npm ci --omit=dev` | Ejecutado en servidor | ☐ |
| 8 | `npx prisma migrate deploy` | Ejecutado | ☐ |
| 9 | Systemd services | `finanzas` + `tailscale-funnel` active | ☐ |
| 10 | Cron backup | `crontab -e` configurado | ☐ |
| 10 | UFW configurado | Puerto 3000 + tailscale0 | ☐ |
| 11 | Test reinicio | `sudo reboot` → todo auto-inicia | ☐ |
| 11 | Limpieza | `rm -rf ~/finanzas-app-old` (tras validar) | ☐ |

---

## 🖥️ **PASO A PASO - MIGRACIÓN DETALLADA**

### **FASE 1: Preparación en PC Personal (Windows)**

```powershell
# 1. En tu PC personal (Windows)
cd C:\Users\maily\Music\Prueba_modelo\finanzas-app

# 2. Verificar estado limpio
npm run lint
npm run test
npm run build

# 3. Generar paquete de despliegue (genera deploy-dist/)
npm run package:deploy

# 4. Verificar que se generó deploy-dist/
ls deploy-dist/
# Debe contener: .next/, node_modules/, package.json, public/, server.js, etc.
```

### **2. En el PC Viejo (Servidor) - Preparar Estructura**

```bash
# Conectar por SSH al servidor
ssh stiven@servidor-jm

# 1. Crear estructura de directorios nueva
mkdir -p ~/Proyectos/finanzas-app_v1
mkdir -p ~/finanzas-backups

# 2. Detener servicios actuales
sudo systemctl stop finanzas
sudo systemctl stop tailscale-funnel  # si existe

# 3. Backup de la BD actual (CRÍTICO)
cp ~/finanzas-app-data/finanzas.db ~/finanzas-backups/finanzas.db.$(date +%Y%m%d-%H%M%S)

# 4. Backup del .env actual (tiene RECOVERY_CODE, etc.)
cp ~/finanzas-app/.env ~/finanzas-backups/.env.$(date +%Y%m%d-%H%M%S)

# 3. Verificar backups
ls -la ~/finanzas-backups/
```

### **3. En tu PC Personal - Enviar Nuevo Build**

```powershell
# Desde tu PC personal (Windows)
# Usar el alias SSH configurado (MiServidorGlobal) o IP Tailscale

# ⚠️ IMPORTANTE: 
# - SIN barra final en el origen (deploy-dist NO deploy-dist/)
# - Usar ruta absoluta /home/stiven/... en destino (no ~)
# - Usar scp -C para compresión

# Enviar build standalone
scp -C -r deploy-dist stiven@servidor-jm:/home/stiven/Proyectos/finanzas-app_v1/

# Enviar scripts de deploy
scp -C -r deploy stiven@servidor-jm:/home/stiven/Proyectos/finanzas-app_v1/

# Si usas IP Tailscale en lugar de alias:
# scp -C -r deploy-dist stiven@100.76.131.36:/home/stiven/Proyectos/finanzas-app_v1/
# scp -C -r deploy stiven@100.76.131.36:/home/stiven/Proyectos/finanzas-app_v1/
```

### **4. En el PC Viejo - Configurar Nueva Versión**

```bash
# 1. Entrar a la nueva carpeta
cd ~/Proyectos/finanzas-app_v1

# 2. Crear .env de producción (usar backup como referencia)
cat > .env << 'EOF'
DATABASE_URL="file:/home/stiven/finanzas-app-data/finanzas.db"
# RECOVERY_CODE: generar en el servidor (NUNCA en este repositorio)
# Ejemplo: openssl rand -hex 32
# RECOVERY_CODE="<valor-generado-en-el-servidor>"
# Opcional: Rate limit Redis (producción)
# UPSTASH_REDIS_REST_URL="https://..."
# UPSTASH_REDIS_REST_TOKEN="..."
EOF

# 3. Dar permisos a scripts
chmod +x deploy/backup-db.sh
chmod +x deploy/finanzas.service 2>/dev/null || true
chmod +x deploy/tailscale-funnel.service 2>/dev/null || true

# 4. Instalar dependencias de producción (solo runtime, no dev)
npm ci --omit=dev

# 3. Verificar que prisma client se generó
npx prisma generate

# 4. Aplicar migraciones (si hay nuevas)
npx prisma migrate deploy
```

### **5. Configurar Systemd Services**

```bash
# 1. Copiar/actualizar service de la app
sudo cp ~/Proyectos/finanzas-app_v1/deploy/finanzas.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now finanzas

# 2. Copiar/actualizar service de Tailscale Funnel
sudo cp ~/Proyectos/finanzas-app_v1/deploy/tailscale-funnel.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now tailscale-funnel

# 3. Verificar ambos servicios
systemctl status finanzas
systemctl status tailscale-funnel

# Ver logs si hay problemas
journalctl -u finanzas -f
journalctl -u tailscale-funnel -f
```

### **5. Configurar Cron para Backups Automáticos**

```bash
# Editar crontab
crontab -e

# Agregar línea (domingo 3 AM, conserva últimas 8 copias):
0 3 * * 0 /home/stiven/Proyectos/finanzas-app_v1/deploy/backup-db.sh
```

### **6. Configurar Firewall (UFW)**

```bash
sudo ufw allow from 192.168.1.0/24 to any port 3000
sudo ufw allow in on tailscale0 to any port 3000
sudo ufw enable
```

### **6. Probar la Nueva Versión**

```bash
# 1. Verificar que la app responde localmente
curl -I http://localhost:3000
# Debe responder 200 o 307 (redirect a login)

# 2. Verificar Tailscale Funnel
curl -I https://servidor-jm.tail2db815.ts.net/
# Debe responder HTTP/2 307 → location: /login

# 3. Probar login en navegador
# Abrir https://servidor-jm.tail2db815.ts.net/ en navegador
# - Debe mostrar página de login
# - Login con credenciales
# - Ver dashboard, gastos, historial, vivienda
# - Probar PWA: menú navegador → "Instalar app"
```

### **7. Test de Reinicio Completo (CRÍTICO)**

```bash
# Reiniciar servidor completo
sudo reboot

# Esperar 2-3 minutos y verificar:
systemctl status finanzas
# Debe mostrar: Active: active (running)

systemctl status tailscale-funnel
# Debe mostrar: Active: active (running)

# Verificar acceso externo
curl -I https://servidor-jm.tail2db815.ts.net/
# Debe responder HTTP/2 307 → location: /login
```

### **8. Limpieza Post-Migración (tras validar 1-2 semanas)**

```bash
# 1. Eliminar versión antigua
rm -rf ~/finanzas-app-old

# 2. Eliminar carpeta antigua (opcional, mantener por seguridad unas semanas)
# rm -rf ~/finanzas-app

# 3. Verificar backups
ls -la ~/finanzas-backups/

# 4. Verificar que la BD apunta al lugar correcto
cat ~/Proyectos/finanzas-app_v1/.env
# DATABASE_URL="file:/home/stiven/finanzas-app-data/finanzas.db"
```

---

## 📂 **Estructura Final Esperada**

```bash
stiven@servidor-jm:~$ tree -L 3
.
├── Proyectos
│   └── finanzas-app_v1/
│       ├── deploy-dist/          # Build standalone (Next.js)
│       ├── deploy/               # Scripts deploy, backup, systemd
│       │   ├── backup-db.sh
│       │   ├── finanzas.service
│       │   └── tailscale-funnel.service
│       ├── .env                  # Variables producción
│       ├── package.json
│       ├── .next/                # Build output
│       └── node_modules/         # Solo dependencias prod
├── finanzas-app-data/
│   ├── finanzas.db               # BD actual (10.6 MB)
│   └── finanzas.db.backup-*      # Backups históricos
├── finanzas-backups/
│   ├── finanzas.db.20261126-022600
│   ├── .env.20261126-024000
│   └── ...
├── finanzas-app-old/             # (Eliminar tras validar)
└── Proyectos/                    # (Otros proyectos)
```

---

## ⚠️ **Notas Importantes / Troubleshooting**

### **Si el servicio `tailscale-funnel` falla:**
```bash
# Ver logs
journalctl -u tailscale-funnel -n 50 --no-pager

# Verificar tailscale
tailscale status

# Probar manualmente
sudo -u stiven tailscale funnel 3000
```

### **Si la app no inicia:**
```bash
# Ver logs
journalctl -u finanzas -n 100 --no-pager

# Verificar BD
ls -la ~/finanzas-app-data/finanzas.db

# Verificar .env
cat ~/Proyectos/finanzas-app_v1/.env
```

### **Si el build falla en el servidor:**
```bash
# En el servidor, dentro de ~/Proyectos/finanzas-app_v1
npm ci --omit=dev
npx prisma generate
npx prisma migrate deploy
```

### **Verificar Tailscale Funnel:**
```bash
# Ver URL actual
tailscale funnel status

# Debería mostrar algo como:
# https://servidor-jm.tail2db815.ts.net -> localhost:3000
```

---

## ⚠️ **Notas Importantes / Recordatorios**

| ⚠️ Importante | Descripción |
|---------------|-------------|
| **NUNCA copies `.env` al repo** | Está en `.gitignore` |
| **`finanzas-app-data/` se mantiene** | Es la BD compartida entre versiones |
| **`finanzas-app-old`** | Mantener 1-2 semanas por si hay rollback |
| **`finanzas-app-data` NO se mueve** | La BD se queda donde está, la app apunta via `DATABASE_URL` |
| **RECOVERY_CODE** | Generar en el servidor (nunca en git); ver .env.example |
| **Tailscale Funnel URL** | `https://servidor-jm.tail2db815.ts.net` (gratis, fija, HTTPS) |

---

## 📞 **Contacto / Soporte**

Si algo falla durante la migración:

1. **Revisa logs:** `journalctl -u finanzas -n 100`
2. **Verifica BD:** `sqlite3 ~/finanzas-app-data/finanzas.db ".tables"`
3. **Rollback rápido:** `mv ~/Proyectos/finanzas-app_v1 ~/Proyectos/finanzas-app_v1.failed && mv ~/finanzas-app-old ~/finanzas-app_v1` (restaurar anterior)

---

**Última actualización:** 2026-11-26  
**Versión:** 1.0  
**Autor:** Asistente IA + Usuario  
**Proyecto:** Finanzas App v1.0.0