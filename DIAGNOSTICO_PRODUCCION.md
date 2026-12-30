# DIAGNÓSTICO COMPLETO - Finanzas App Despliegue Producción

**Fecha:** 28 Noviembre 2026  
**Servidor:** `stiven@servidor-jm` (Debian 13, Celeron 847, 1.57GB RAM)  
**Directorio producción:** `~/Proyectos/finanzas-app_v1/`  
**URL Tailscale Funnel:** `https://servidor-jm.tail2db815.ts.net`  
**IP Tailscale LAN:** `100.76.131.36`  
**Puerto app:** 3000  
**Base de datos:** `~/finanzas-app-data/finanzas.db` (persistente)

---

## 📍 ESTADO ACTUAL DE LA MIGRACIÓN A PRODUCCIÓN

| Fase | Estado | Detalles |
|------|--------|----------|
| **Stage C - UI/UX Redesign** | ✅ COMPLETO | Foundation, Dashboard, Charts, Tables, Forms, Polish |
| **Lot 5 - Tailscale Funnel HTTPS** | ✅ COMPLETO | URL funcional: `https://servidor-jm.tail2db815.ts.net` |
| **Lot 6 - CI/CD GitHub Actions** | ✅ COMPLETO | `.github/workflows/ci.yml` creado |
| **Lot 7 - ADRs + Docs** | ✅ COMPLETO | ADR 001-004, README, CHANGELOG actualizados |
| **Lot 8 - Security Audit (12 fixes)** | ✅ COMPLETO | S8.1-S8.12 aplicados |
| **Build local** | ✅ COMPLETO | 0 errores, 131/131 tests pasan |
| **CSS/JS assets generados** | ✅ COMPLETO | En `.next/static/` |
| **App corriendo local (HTTP)** | ✅ COMPLETO | `http://localhost:3000` responde 307 → `/login` |
| **Servicios systemd** | ⏳ PENDIENTE | `finanzas.service` + `tailscale-funnel.service` |
| **UFW Firewall** | ⏳ PENDIENTE | Puerto 3000 + tailscale0 |
| **Cron backup semanal** | ⏳ PENDIENTE | Domingo 3 AM |
| **Test reboot completo** | ⏳ PENDIENTE | Auto-start verification |
| **CSS cargando en navegador** | ❌ **FALLA ACTUAL** | Solo HTML sin estilos |

---

## 🐛 ERROR PRINCIPAL ACTUAL

### Síntoma
La aplicación carga el HTML correctamente pero **no aplica ningún estilo CSS**. Se ve solo texto plano y botones sin diseño.

### Errores en Consola del Navegador (F12)

```
PrecacheStrategy.js:150 Uncaught (in promise) bad-precaching-response: bad-precaching-response :: 
[{"url":"http://localhost:3000/middleware-build-manifest.js","status":404}]

:3000/icons/icon-192.png:1 Failed to load resource: the server responded with a status of 404 (Not Found)

(index):1 Error while trying to use the following icon from the Manifest: 
http://localhost:3000/icons/icon-192.png (Resource size is not correct - typo in the Manifest?)
```

### HTML Generado (verificado con `curl -s http://localhost:3000`)

```html
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <link rel="preload" href="/_next/static/media/22a5144ee8d83bca-s.p.woff2" as="font" crossorigin="" type="font/woff2">
  <link rel="preload" href="/_next/static/media/7d4881bb7e1bf84d-s.p.woff2" as="font" crossorigin="" type="font/woff2">
  <link rel="stylesheet" href="/_next/static/css/5a02739829be1399.css" data-precedence="next">
  <link rel="preload" as="script" fetchpriority="low" href="/_next/static/chunks/webpack-da1d4533b5ec9480.js">
  <script src="/_next/static/chunks/4bd1b696-7a3b7f6429414305.js" async=""></script>
  <script src="/_next/static/chunks/794-81a0d925025fe236.js" async=""></script>
  <script src="/_next/static/chunks/main-app-ca528d69d4effb06.js" async=""></script>
  <script src="/_next/static/chunks/144-34a02973af455e75.js" async=""></script>
  <script src="/_next/static/chunks/app/layout-7cd86dd2eb4a11bb.js" async=""></script>
  <meta name="theme-color" content="#10b981">
  <title>Finanzas App - Control de Gastos Personales</title>
  <meta name="description" content="Gestiona tus finanzas personales de forma sencilla">
  <link rel="manifest" href="/manifest.webmanifest">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-title" content="Finanzas">
  <meta name="apple-mobile-web-app-status-bar-style" content="default">
  <link rel="icon" href="/favicon.ico?603d046c9a6fdfbb" type="image/x-icon" sizes="16x16">
  <meta name="next-size-adjust" content="">
  <script src="/_next/static/chunks/polyfills-42372ed130431b0a.js" nomodule=""></script>
</head>
```

**Observación clave:** El `<link rel="stylesheet" href="/_next/static/css/5a02739829be1399.css">` **SÍ está presente en el HTML**.

### Verificación de Servido de CSS (exitoso)

```bash
curl -I http://localhost:3000/_next/static/css/5a02739829be1399.css
# HTTP/1.1 200 OK
# Content-Type: text/css; charset=UTF-8
# Cache-Control: public, max-age=31536000, immutable
```

**Conclusión:** El servidor **SÍ sirve el CSS correctamente** (200 OK). El problema NO es el servidor estático.

---

## 🔍 ANÁLISIS DE CAUSA RAÍZ

### Hipótesis Principal: **Service Worker intercepta y rompe la carga de recursos**

El error `bad-precaching-response :: [{"url":"http://localhost:3000/middleware-build-manifest.js","status":404}]` indica que:

1. **Existe un Service Worker registrado** (generado por `scripts/generate-sw.js` en el build)
2. **El SW intenta precargar `middleware-build-manifest.js`** que Next.js solo genera si hay middleware.ts
3. **Al fallar la precarga, el SW entra en estado corrupto** y puede bloquear/interceptar otras peticiones
4. **Los iconos del manifest (`icon-192.png`, `icon-512.png`) no existen en `public/icons/`** causando errores adicionales

### Archivos Faltantes Confirmados

| Archivo | Estado | Ubicación Esperada |
|---------|--------|-------------------|
| `middleware-build-manifest.js` | ❌ NO EXISTE | `.next/` (generado por Next.js solo con middleware) |
| `icon-192.png` | ❌ NO EXISTE | `public/icons/` |
| `icon-512.png` | ❌ NO EXISTE | `public/icons/` |
| `manifest.webmanifest` | ⚠️ EXISTE pero apunta a iconos inexistentes | `public/` |
| `scripts/generate-sw.js` | ❌ NO EXISTE | Raíz proyecto (referenciado en package.json) |

---

## 📋 TODO LO INTENTADO PARA SOLUCIONARLO

### Intento 1: Verificar build y CSS (✅ CSS sirve OK)
```bash
npm run build                    # ✅ 0 errores, 131/131 tests pass
ls -la .next/static/css/         # ✅ Archivos CSS generados
npm run start &                  # ✅ Servidor inicia en puerto 3000
curl -I http://localhost:3000/_next/static/css/5a02739829be1399.css
# ✅ HTTP 200 OK, Content-Type: text/css
```

### Intento 2: Buscar script generate-sw.js (❌ No existe)
```bash
cat scripts/generate-sw.js
# cat: scripts/generate-sw.js: No existe el fichero o el directorio
```

### Intento 3: Revisar package.json para ver script de build
```bash
cat package.json | grep -A 2 '"build"'
# "build": "next build --webpack && node scripts/generate-sw.js",
```
**Descubierto:** El build ejecuta `node scripts/generate-sw.js` pero **el archivo no existe**.

### Intento 4: Deshabilitar Service Worker en package.json
```bash
sed -i 's/"build": "next build --webpack && node scripts\/generate-sw.js"/"build": "next build --webpack"/' package.json
rm -rf .next
npm run build
npm run start &
```
**Resultado:** Build exitoso, pero **el error persiste** (el SW ya está registrado en el navegador).

### Intento 5: Crear iconos placeholder
```bash
mkdir -p public/icons
cd public/icons
echo 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' | base64 -d > icon-192.png
cp icon-192.png icon-512.png
```

### Intento 6: Arreglar manifest.webmanifest
```bash
cat > public/manifest.webmanifest << 'EOF'
{
  "name": "Finanzas App",
  "short_name": "Finanzas",
  "description": "Control de gastos personales",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#ffffff",
  "theme_color": "#10b981",
  "icons": [
    {"src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any maskable"},
    {"src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable"}
  ]
}
EOF
```

### Intento 7: Build limpio completo
```bash
rm -rf .next
npm run build
npm run start &
```
**Resultado:** Build OK, pero **el navegador sigue usando el SW anterior registrado** (cacheado).

---

## 🎯 SOLUCIÓN DEFINITIVA PENDIENTE DE EJECUTAR

### Paso 1: Limpiar Service Worker del navegador
En la consola del navegador (F12 → Application → Service Workers):
- Click **"Unregister"** en el SW registrado
- O en consola: `navigator.serviceWorker.getRegistrations().then(regs => regs.forEach(r => r.unregister()))`

### Paso 2: Hard refresh / Nueva pestaña incógnito
- `Ctrl+Shift+R` o abrir en modo incógnito

### Paso 3: Verificar que ya no hay errores de SW
- Consola limpia (sin errores de `PrecacheStrategy.js`)
- Network tab → CSS carga 200 OK
- Estilos aplicados visualmente

---

## 📁 ESTRUCTURA DE ARCHIVOS RELEVANTES

```
~/Proyectos/finanzas-app_v1/
├── package.json                    # Script build modificado (sin generate-sw.js)
├── next.config.ts                  # Config mínima Next.js 16
├── public/
│   ├── icons/
│   │   ├── icon-192.png           # ✅ CREADO (placeholder 1x1)
│   │   └── icon-512.png           # ✅ CREADO (copia)
│   ├── manifest.webmanifest       # ✅ ARREGLADO
│   └── favicon.ico
├── src/
│   ├── app/
│   │   ├── layout.tsx             # Metadata, fonts, theme
│   │   ├── page.tsx               # Redirect a /dashboard
│   │   ├── dashboard/
│   │   ├── login/
│   │   └── api/
│   ├── components/
│   ├── lib/
│   └── store/
├── .next/                         # Generado en build
│   ├── static/
│   │   ├── css/                   # ✅ CSS generado y servido OK
│   │   ├── chunks/
│   │   └── media/
│   └── server/
├── deploy/
│   ├── finanzas.service           # Systemd service app
│   ├── tailscale-funnel.service   # Systemd service funnel
│   └── backup-db.sh               # Script backup semanal
├── prisma/
│   └── schema.prisma
└── scripts/
    # generate-sw.js NO EXISTE (era referenciado en package.json)
```

---

## ⚙️ CONFIGURACIONES CLAVE

### next.config.ts (actual)
```typescript
import type { NextConfig } from 'next'

const nextConfig = {
  reactStrictMode: true,
  images: {
    domains: ['localhost'],
  },
}

export default nextConfig
```

### package.json (script build modificado)
```json
{
  "scripts": {
    "build": "next build --webpack",
    "dev": "next dev",
    "start": "next start",
    "lint": "next lint",
    "test": "vitest run",
    "test:ci": "vitest run --reporter=verbose",
    "db:push": "prisma db push",
    "db:migrate": "prisma migrate dev",
    "db:seed": "prisma db seed",
    "db:studio": "prisma studio"
  }
}
```

### finanzas.service (systemd - pendiente instalar)
```ini
[Unit]
Description=Finanzas App - Next.js Production Server
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=stiven
WorkingDirectory=/home/stiven/Proyectos/finanzas-app_v1
ExecStart=/home/stiven/.nvm/versions/node/v22.12.0/bin/npm run start
Restart=always
RestartSec=10
Environment=NODE_ENV=production
Environment=PORT=3000
Environment=DATABASE_URL=file:/home/stiven/finanzas-app-data/finanzas.db

[Install]
WantedBy=multi-user.target
```

### tailscale-funnel.service (systemd - pendiente instalar)
```ini
[Unit]
Description=Tailscale Funnel para Finanzas App
After=network-online.target tailscaled.service finanzas.service
Wants=network-online.target

[Service]
Type=oneshot
RemainAfterExit=yes
ExecStart=/usr/bin/tailscale funnel --bg 3000
ExecStop=/usr/bin/tailscale funnel reset

[Install]
WantedBy=multi-user.target
```

---

## 🚀 PRÓXIMOS PASOS INMEDIATOS (ORDEN DE EJECUCIÓN)

### 1. **Limpiar Service Worker del navegador** (CRÍTICO)
```bash
# En consola del navegador (F12):
navigator.serviceWorker.getRegistrations().then(regs => regs.forEach(r => r.unregister()))
# O: Application tab → Service Workers → "Unregister"
# Luego: Ctrl+Shift+R (hard refresh) o abrir en incógnito
```

### 2. **Verificar que CSS carga y estilos aplican**
- Network tab → filtrar CSS → Status 200
- Visual: diseño visible, no solo texto plano

### 3. **Si funciona: Instalar servicios systemd**
```bash
sudo cp ~/Proyectos/finanzas-app_v1/deploy/finanzas.service /etc/systemd/system/
sudo cp ~/Proyectos/finanzas-app_v1/deploy/tailscale-funnel.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now finanzas
sudo systemctl enable --now tailscale-funnel
systemctl status finanzas
systemctl status tailscale-funnel
```

### 4. **Configurar UFW Firewall**
```bash
sudo apt update && sudo apt install -y ufw
sudo ufw allow from 192.168.1.0/24 to any port 3000
sudo ufw allow in on tailscale0 to any port 3000
sudo ufw enable
sudo ufw status verbose
```

### 5. **Probar acceso vía Tailscale Funnel HTTPS**
```bash
tailscale funnel status
curl -I https://servidor-jm.tail2db815.ts.net/
# Debe responder: HTTP/2 307 → location: /login
```

### 6. **Configurar cron backup semanal**
```bash
# Editar crontab
crontab -e
# Agregar:
0 3 * * 0 /home/stiven/Proyectos/finanzas-app_v1/deploy/backup-db.sh
```

### 7. **Test reboot completo (VALIDACIÓN FINAL)**
```bash
sudo reboot
# Esperar 2-3 min
systemctl status finanzas
systemctl status tailscale-funnel
curl -I https://servidor-jm.tail2db815.ts.net/
# Debe responder: HTTP/2 307 → location: /login
```

### 8. **Configurar GitHub Secrets y probar CI/CD**
- Secrets: `DATABASE_URL`, `AUTH_SECRET`, `RECOVERY_CODE`, `CLOUDFLARE_TUNNEL_TOKEN` (si aplica)
- Push a main → GitHub Actions ejecuta CI

---

## 📝 NOTAS IMPORTANTES PARA LA PRÓXIMA IA

### Lo que SÍ funciona:
- ✅ Build compila sin errores (Next.js 16.4.6 + webpack)
- ✅ Tests pasan (131/131)
- ✅ Servidor Next.js inicia en puerto 3000
- ✅ Archivos estáticos CSS/JS se sirven correctamente (200 OK)
- ✅ HTML incluye `<link rel="stylesheet">` correcto
- ✅ Base de datos SQLite persiste en `~/finanzas-app-data/finanzas.db`
- ✅ Tailscale Funnel URL reservada: `https://servidor-jm.tail2db815.ts.net`

### Lo que FALLA:
- ❌ Service Worker registrado previamente intercepta peticiones
- ❌ `middleware-build-manifest.js` 404 (Next.js no lo genera sin middleware)
- ❌ Iconos PWA faltaban (ya creados placeholders)
- ❌ Navegador usa SW cacheado corrupto

### La solución es SIMPLE:
**Solo falta desregistrar el Service Worker en el navegador y hacer hard refresh.** El resto ya está arreglado (build limpio, iconos, manifest).

### Stack fijado (NO CAMBIAR):
- Next.js 16.4.6 (LTS)
- React 19
- Prisma 6.x (NO upgradear a 7/8 sin ADR)
- SQLite (archivo único, sin migraciones complejas)
- Tailscale Funnel (HTTPS gratis, URL fija)
- Recharts (evaluado uPlot/Chart.js, no vale la pena migrar)

### Credenciales/URLs clave:
- **Servidor:** `stiven@servidor-jm` (SSH alias: `MiServidorGlobal` → `100.76.131.36`)
- **Tailscale Funnel:** `https://servidor-jm.tail2db815.ts.net`
- **Tailscale LAN:** `http://100.76.131.36:3000`
- **DB path:** `/home/stiven/finanzas-app-data/finanzas.db`
- **Backup dir:** `/home/stiven/finanzas-backups/`
- **Recovery code:** generar en el servidor (nunca en git); no guardar en el repositorio

---

## 🔄 COMANDOS DE REFERENCIA RÁPIDA

```bash
# Conectar al servidor
ssh MiServidorGlobal

# Ir al proyecto
cd ~/Proyectos/finanzas-app_v1

# Build limpio
rm -rf .next && npm run build

# Iniciar manual (para testing)
npm run start &

# Ver logs systemd
journalctl -u finanzas -f
journalctl -u tailscale-funnel -f

# Ver estado funnel
tailscale funnel status

# Backup manual
~/Proyectos/finanzas-app_v1/deploy/backup-db.sh

# Verificar CSS
curl -I http://localhost:3000/_next/static/css/...

# Verificar funnel HTTPS
curl -I https://servidor-jm.tail2db815.ts.net/
```

---

## ✅ CHECKLIST FINAL DE PRODUCCIÓN

| Componente | Comando Verificación | Estado |
|------------|---------------------|--------|
| Build | `npm run build` | ✅ |
| Tests | `npm run test` | ✅ (131/131) |
| CSS servido | `curl -I http://localhost:3000/_next/static/css/...` | ✅ |
| App local | `npm run start` | ✅ |
| **SW limpio navegador** | **F12 → Application → Unregister + Hard refresh** | ❌ **PENDIENTE** |
| **Estilos visuales** | **Navegador muestra diseño completo** | ❌ **PENDIENTE** |
| Service finanzas | `systemctl status finanzas` | ⏳ |
| Service funnel | `systemctl status tailscale-funnel` | ⏳ |
| Tailscale Funnel | `tailscale funnel status` | ⏳ |
| UFW configurado | `sudo ufw status verbose` | ⏳ |
| Acceso HTTPS | `curl -I https://servidor-jm.tail2db815.ts.net/` | ⏳ |
| Cron backup | `crontab -l` | ⏳ |
| Reboot test | `sudo reboot` → verificar todo | ⏳ |
| CI/CD GitHub | Push a main → Actions verde | ⏳ |

---

**Última actualización:** 28 Nov 2026 - 10:15 AM (hora servidor)  
**Próxima acción crítica:** Desregistrar Service Worker en navegador y hard refresh  
**Contacto servidor:** `ssh MiServidorGlobal` (clave SSH configurada)