# Changelog

Todos los cambios notables de este proyecto se documentan en este archivo.

El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.0.0/),
y este proyecto adhiere a [Semantic Versioning](https://semver.org/lang/es/).

## [1.0.0] - 2026-11-26

### ✨ Agregado
- **Lote 5 - Tailscale Funnel**: Acceso público HTTPS gratuito (`https://*.ts.net`)
  - Túnel Tailscale Funnel en puerto 3000
  - Systemd service `tailscale-funnel.service` con auto-restart
  - CSP actualizado con `connect-src https://*.ts.net`
- **Lote 6 - CI/CD GitHub Actions**: Pipeline automatizado
  - Jobs: lint → typecheck → test → build → audit
  - Artefacto `deploy-dist/` como artifact
  - `npm audit --audit-level=high` en pipeline
- **Lote 7 - ADRs**: 4 Architecture Decision Records documentados
  - ADR 001: Prisma 6.x lock (no upgrade a 7/8 sin ADR)
  - ADR 002: Tailscale Funnel vs Cloudflare Tunnel
  - ADR 003: Chart library (Recharts mantenido)
  - ADR 004: Offline-first con IndexedDB + Sync Engine
- **Etapa C - Rediseño UI/UX completada**:
  - **Foundation**: Design tokens (`design-tokens.ts`), CSS utilities (`globals.css`), Skeleton loaders
  - **Dashboard**: 4 KPI cards rediseñadas, progress bar semáforo, micro-animaciones staggered
  - **Gráficos**: PieChart (leyenda interactiva), BarChart (labels compactos), LineChart (área bajo ingreso)
  - **Tablas**: Headers sortables + sticky, modo compacto toggle, toolbar unificada, touch targets ≥44px
  - **Estados vacíos**: Ilustraciones SVG + CTA contextual en todas las vistas
  - **Formularios**: CurrencyInput mejorado, validación Zod+RHF, dialogs con focus trap/ESC/scale-in
  - **Polish**: Micro-animaciones, focus states visibles, touch targets ≥44px, dark mode coherente
- **Lote 5 - Tailscale Funnel**: Acceso HTTPS público gratuito (`https://*.ts.net`)
  - Systemd service `tailscale-funnel.service` con auto-restart
  - CSP `connect-src https://*.ts.net`
- **Lote 8 - Auditoría Seguridad** (12 fixes):
  - S8.1: Límite 5MB en upload base64 (A2)
  - S8.2: Cookie `Secure` condicional a HTTPS (A4)
  - S8.3: CSRF Double-Submit en mutaciones (A5)
  - S8.4: CSP condicional dev/prod sin `unsafe-eval` en prod (A3)
  - S8.5: ADR Prisma 7.x lock
  - S8.6: Rate limit Redis persistente (Upstash) con fallback memoria
  - S8.7: Recovery code → TOTP/BD con expiración 15min (M2)
  - S8.8: CSP `connect-src` dinámico via env
  - S8.9: Validación errores sin stack traces en prod
  - S8.10: `console.warn` solo en dev
  - S8.11: Test passwords → fixtures/env
  - S8.12: `RECOVERY_CODE` con entropía criptográfica

### 🔧 Corregido
- **C6.6**: Bug formulario edición vacío (ExpenseForm + HousingPaymentForm)
- **C4.6**: Loading en imágenes Vivienda (skeleton/spinner en tabla + panel detalle)
- **S8.1**: Límite 5MB en upload base64 (fotos vivienda)
- **S8.2**: Cookie `Secure` condicional a HTTPS
- **S8.3**: CSRF Double-Submit en todas las mutaciones POST/PATCH/DELETE
- **S8.4**: CSP condicional dev/prod (sin `unsafe-eval` en prod)
- **S8.10**: `console.warn` solo en desarrollo
- **S8.11**: Test passwords → fixtures/env
- **S8.12**: `RECOVERY_CODE` con entropía criptográfica (16 bytes hex)

### 🔄 Cambiado
- **CSP**: `connect-src` incluye `https://*.ts.net` para Tailscale Funnel
- **Recovery code**: Migración de código estático en `.env` → códigos TOTP/BD con expiración 15min, hash bcrypt, un solo uso
- **Rate limit**: Nuevo endpoint `/api/auth/recover-code` (2 req/hora), Redis persistente opcional (Upstash)
- **CSP**: `script-src` sin `unsafe-eval` en producción

### 🗑️ Eliminado
- Código de recuperación estático en `.env` (migrado a BD con expiración)
- `console.warn` en producción (solo en desarrollo)

### 🔒 Seguridad
- CSP estricto sin `unsafe-eval` en producción
- CSRF Double-Submit en todas las mutaciones
- Rate limiting en endpoints auth (5/min login, 3/min register/recover)
- Cookies: `httpOnly`, `sameSite=lax`, `secure` en producción
- Rate limit persistente opcional (Upstash Redis)
- Validación Zod en todas las entradas (cliente + servidor)
- Rate limit persistente en Redis (opcional, Upstash)

## [0.9.0] - 2026-11-08

### ✨ Agregado
- **Lote 5 - Tailscale Funnel**: Acceso público HTTPS gratuito
- **Etapa C - Rediseño UI/UX** (Foundation, Dashboard, Gráficos, Tablas, Estados vacíos, Formularios, Polish)
- **Lote 8 - Auditoría Seguridad**: 12 fixes (S8.1-S8.12)

### 🔧 Corregido
- Bug formulario edición vacío (ExpenseForm + HousingPaymentForm)
- Loading en imágenes Vivienda (skeleton/spinner)
- Límite 5MB upload base64
- Cookie Secure condicional
- CSRF Double-Submit

## [0.8.0] - 2026-11-08

### ✨ Agregado
- **Etapa C - Rediseño UI/UX**: Foundation, Dashboard, Gráficos, Tablas, Formularios, Estados vacíos, Polish
- **Lote 5 - Tailscale Funnel**: Preparación (CSP, systemd service docs)

### 🔧 Corregido
- Build warnings reducidos
- Tests estables (131/131)

## [0.7.0] - 2026-10-31

### ✨ Agregado
- **Etapa A**: Fotos de factura/cuota en Vivienda (HousingDocument + panel Detalles)
- **Etapa B**: Modo offline + sincronización automática (IndexedDB + syncQueue + sync-engine.ts)

### 🔧 Corregido
- Sync engine: conflicto resolution por updatedAt
- Offline detection: sonda activa vs navigator.onLine
- Backup automático script documentado

## [0.6.0] - 2026-09-30

### ✨ Agregado
- **Fase 6**: Despliegue en PC viejo (Debian 13) — producción
- **Fase 8**: Módulo Vivienda VIS (valor inmueble + pagos libres)
- **Novedades 2026-09-28**: Formato miles, confirmaciones, bug leyenda, sugerencias gasto, recuperación contraseña, perfil usuario, eliminar cuenta, CurrencyInput mejorado

## [0.5.0] - 2026-09-26

### ✨ Agregado
- **Fase 3**: Frontend conectado a API + migración localStorage → BD
- **Fase 4**: Sueldos por mes, selector mes, comparativas mensuales/anuales
- **Fase 5**: PWA (manifest, iconos, responsive)

## [0.4.0] - 2026-09-26

### ✨ Agregado
- **Fase 1**: Prisma + SQLite + API routes (gastos, sueldos)
- **Fase 2**: Autenticación (registro/login, sesiones, proxy)

## [0.3.0] - 2026-09-25

### ✨ Agregado
- **Fase 0**: Documentación completa (PROYECTO.md, AGENTS.md, REQUERIMIENTOS.md, MODELO-DATOS.md, ENTORNOS.md, TAREAS.md)

## [0.1.0] - 2026-09-25

### ✨ Agregado
- Proyecto inicial: Next.js 16 + React 19 + TypeScript + Tailwind 4
- Estado local (Zustand) + localStorage
- Dashboard, Gastos, Historial, Vivienda (mock)