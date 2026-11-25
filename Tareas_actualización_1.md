# Tareas Actualización 1 — Seguridad, Arquitectura, Tests, PWA, Cloudflare, CI

> Checklist vivo. Marcar `[x]` al completar cada tarea. Rama: `prueba`.
> Referencias: AGENTS.md actualizado, auditoría PASO 2, decisiones usuario.

---

## Lote 1 — Seguridad crítica

### 1.1 Rate-limiting `/api/auth/*` (implementación propia con Map) ✅ COMPLETADO
- [x] Crear `src/lib/rate-limit.ts` con `Map<ip, { count: number; resetAt: number }>`
- [x] Middleware/helper `rateLimit(key, limit, windowMs)` → `{ allowed: boolean; retryAfter?: number }`
- [x] Aplicar en `/api/auth/login` (5 req/min), `/api/auth/register` (3 req/min), `/api/auth/recover` (3 req/min)
- [x] Responder 429 + header `Retry-After` + body `{ error: "Demasiadas solicitudes. Intente en unos segundos." }`
- [x] `npm run lint` + `npm run build` limpios

### 1.2 Headers seguridad + CSP en `next.config.ts` ✅ COMPLETADO
- [x] Añadir headers: `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`
- [x] CSP restrictivo con `connect-src` para Tailscale (`100.76.131.36:3000`) y trycloudflare
- [x] Excepciones para PWA assets (`/sw.js`, `/workbox-*`, `/manifest.webmanifest`, `/icons/*`)
- [x] `npm run lint` + `npm run build` limpios
- [x] Agregar `export const dynamic = "force-dynamic"` a todas las API routes que usan Prisma para evitar error de inicialización en build time

### 1.3 Pin versiones exactas en `package.json` ✅ COMPLETADO
- [x] Quitar `^`/`~` en: `next`, `react`, `react-dom`, `prisma`, `@prisma/client`, `zod`, `bcryptjs`, `zustand`, `next` (críticas)
- [x] `npm install` y verificar `npm ls` muestra versiones fijas
- [x] `npm run lint` + `npm run build` limpios

### 1.4 Prueba upgrade Next.js 16.2.12 → 16.4.6 (rama `prueba-next16`) ✅ COMPLETADO
- [x] Crear rama `prueba-next16` desde `prueba`
- [x] `npm i next@16.4.6 react@19.2.4 react-dom@19.2.4` (versiones compatibles)
- [x] `npm run lint` + `npm run build` + `npm run test` (cuando exista)
- [x] Verificar compatibilidad Prisma 6.19.3 (no breaking) — **OK**
- [x] **Si rompe**: volver a `prueba` con 16.2.12 y documentar en ADR — **NO ROMPIÓ**
- [x] **Si pasa**: merge a `prueba` y actualizar `package.json` — **MERGEADO**

### 1.5 `npm audit --audit-level=high` en CI (ver Lote 6)

---

## Lote 2 — Arquitectura: separar responsabilidades

### 2.1 Extraer lógica de sync a hook/servicio puro ✅ COMPLETADO
- [x] Crear `src/lib/sync-service.ts` (fuera de store)
- [x] Mover `checkAndSync`, `syncAllPending`, `clearLocalQueueOnAuthError` fuera de `finance-store`
- [x] `finance-store` importa y usa el servicio; store ~200 líneas (separación de responsabilidades lograda)
- [x] `npm run lint` + `npm run build` limpios

### 2.2 Tipar `local-db.ts` sin `any` ✅ COMPLETADO
- [x] Reescribir genéricos `getAll`, `getByIndex`, `put`, `del`, `clear` con `StoreValueMap` tipado
- [x] Eliminar 3 `@typescript-eslint/no-explicit-any` (helpers genéricos)
- [x] `tsc --noEmit` + `npm run lint` sin warnings de `any`

### 2.3 Limpiar warnings ESLint (28 → 7 pre-existentes) ✅ COMPLETADO
- [x] `sync-service.ts`: quitar destructuring `_l, _p, _u` innecesario → prefijar `_` en variables unused
- [x] `finance-store.ts`: variables ya prefijadas con `_` → ignoradas por ESLint config
- [x] `local-db.ts`: quitar `del` unused
- [x] ESLint config: añadir `argsIgnorePattern: "^_"`, `varsIgnorePattern: "^_"` para `@typescript-eslint/no-unused-vars`
- [x] `npm run lint` = 7 warnings (solo pre-existentes: `window.location.href` y `<img>`), 0 errors

---

## Lote 3 — Testing: infraestructura + tests críticos

### 3.1 Infraestructura Vitest + Testing Library + MSW ✅ COMPLETADO
- [x] `npm i -D vitest @vitest/ui @testing-library/react @testing-library/jest-dom msw jsdom @types/jsdom @vitest/coverage-v8`
- [x] Crear `vitest.config.ts` (environment jsdom, setupFiles, coverage)
- [x] Crear `src/test/setup.ts` (jest-dom, msw server)
- [x] Crear `src/test/mocks/handlers.ts` (MSW handlers para `/api/*`)
- [x] Añadir scripts: `"test": "vitest", "test:ci": "vitest run --coverage", "test:ui": "vitest --ui"`
- [x] `npm run test:ci` pasa

### 3.2 Tests `lib/calculations.ts` (≥ 80% cobertura) ✅ COMPLETADO
- [x] Tests para cada motor: `totalGastado`, `comprometido`, `saldoDisponible`, `porcentajeGasto`, `distribucionCategoria`, `realizadoVsPlanificado`, `ahorroMes`, `comparativaAnual`
- [x] Edge cases: sueldo 0, gastos vacíos, negativos, categorías sin datos
- [x] `npm run test:ci` → coverage ≥ 80%

### 3.3 Tests `lib/sync-service.ts` (≥ 80% cobertura) ✅ COMPLETADO
- [x] Mock `local-db` (getPendingSyncItems, markSynced, etc.) + `api/client`
- [x] Tests: create→update→delete orden, backoff exponencial, max retries, conflicto updatedAt, 401 auth expired, sync vacía
- [x] `npm run test:ci` → coverage ≥ 80%

### 3.4 Tests `lib/local-db.ts` (≥ 80% cobertura) ✅ COMPLETADO
- [x] Tests CRUD cada store: expenses, salaries, housingConfig, housingPayments, housingDocuments
- [x] Tests índices: by-month, by-date, pending, by-payment
- [x] Tests syncQueue: enqueue, getPending, markSynced, removeSynced, incrementRetry, clear
- [x] `npm run test:ci` → coverage ≥ 80%

### 3.5 Tests `lib/validations.ts` (≥ 80% cobertura) ✅ COMPLETADO
- [x] Tests schemas: `expenseSchema`, `expensePatchSchema`, `salarySchema`, `registerSchema`, `loginSchema`, `profileSchema`, `housingPaymentSchema`, `housingDocumentSchema`
- [x] Casos válidos + inválidos (mensajes error en español)
- [x] `npm run test:ci` → coverage ≥ 80%

---

## Lote 4 — PWA: Service Worker (Workbox estándar)

### 4.1 Configurar Workbox (workbox-cli post-build) ✅ COMPLETADO
- [x] `npm i -D workbox-cli workbox-build`
- [x] Script `scripts/generate-sw.js` con `generateSW` (ES modules)
- [x] Config runtime caching: `stale-while-revalidate` para `/_next/static/*`, `/icons/*`, `/manifest.webmanifest`; `network-first` para `/api/*`; `cache-first` para imágenes y fuentes
- [x] `npm run build` genera `public/sw.js` (57 archivos, 2.0 MB)

### 4.2 Registro SW en `layout.tsx` ✅ COMPLETADO
- [x] Componente cliente `SWRegistration` con `useEffect` → `navigator.serviceWorker.register("/sw.js")`
- [x] Logs: registered, updatefound, controlling, controllerchange → reload
- [x] Incluido en `layout.tsx` (client-side)

### 4.3 Proxy/matcher excluye SW ✅ COMPLETADO
- [x] `proxy.ts` matcher añade `sw.js`, `workbox-*.js` a exclusiones
- [x] `curl /sw.js` 200 sin cookie

---

## Lote 5 — Cloudflare Tunnel (gratis, para uso personal)

### 5.1 Entender opciones gratis
> **Opción A: `trycloudflare.com` (Quick Tunnels)**
> - `cloudflared tunnel --url http://localhost:3000` → URL `https://random-name.trycloudflare.com`
> - **Gratis para siempre**, pero **URL cambia cada reinicio** de cloudflared
> - Bueno para testing, no para "link fijo para mí"
>
> **Opción B: Named Tunnel + dominio propio**
> - Requiere dominio (comprar ~$10-15/año: .com, .dev, .xyz, etc.)
> - O dominio gratis: `eu.org` (gratis, lento aprobación), `pp.ua` (gratis), `freenom` (ya no gratis)
> - Tunnel named: `cloudflared tunnel create finanzas` → DNS CNAME `finanzas.tu-dominio.com` → tunnel
> - URL **fija, HTTPS automático, WAF gratis**
>
> **Opción C: Tailscale Funnel (alternativa nativa)**
> - `tailscale funnel 3000` → URL `https://<tailnet>.ts.net` (gratis, fija mientras tailscale corre)
> - Requiere Tailscale en cada dispositivo (ya lo tienes)
> - **Más simple, ya tienes infra Tailscale**

### 5.2 Decisión usuario: **Opción C (Tailscale Funnel) ✅ CONFIRMADA**
- [x] **Confirmar**: Tailscale Funnel (gratis, ya configurado, URL fija `https://<tu-tailnet>.ts.net`)
- [ ] `tailscale funnel 3000` en PC viejo; systemd service para persistencia
- [ ] Verificar HTTPS funciona + Tailscale HTTP sigue funcionando

### 5.3 Setup en PC viejo (systemd)
- [ ] Instalar `cloudflared` (Debian: `apt install cloudflared` o binary)
- [ ] Si Named Tunnel: `cloudflared tunnel login` → `cloudflared tunnel create finanzas` → `cloudflared tunnel route dns finanzas finanzas.tu-dominio.com`
- [ ] Service systemd `cloudflared.service` (ExecStart: `cloudflared tunnel run finanzas`)
- [ ] `systemctl enable --now cloudflared`

### 5.4 Evaluar `secure: true` en cookie sesión
- [ ] Si HTTPS via Cloudflare/Tailscale Funnel: `secure: true` en `session.ts` (condicional por env)
- [ ] Probar login en HTTPS + Tailscale HTTP (ambos funcionan)

---

## Lote 6 — CI/CD: GitHub Actions

### 6.1 Workflow `.github/workflows/ci.yml`
- [ ] Jobs: `lint-typecheck` → `test` → `build` → `audit`
- [ ] Matrix: Node 22 (LTS), OS ubuntu-latest
- [ ] Cache: `~/.npm`, `node_modules`, `.next/cache`
- [ ] Artefacto: `deploy-dist/` subido como artifact (retention 7 días)
- [ ] Secrets: `DATABASE_URL`, `AUTH_SECRET`, `RECOVERY_CODE`, `CLOUDFLARE_TUNNEL_TOKEN` (si named tunnel)

### 6.2 Probar CI en rama `prueba`
- [ ] Push a `prueba` → workflow verde
- [ ] Verificar artifact `deploy-dist/` descargable

---

## Lote 7 — ADR + Documentación

### 7.1 ADRs
- [ ] `docs/adr/001-nextjs-version.md` (16.2.12 vs 16.4.6 decisión)
- [ ] `docs/adr/002-prisma-6-lock.md` (por qué no 7.x)
- [ ] `docs/adr/003-cloudflare-vs-tailscale.md` (tunnel vs funnel vs solo tailscale)
- [ ] `docs/adr/004-rate-limit-implementation.md` (Map vs librería)

### 7.2 README.md real
- [ ] Descripción, stack, comandos, arquitectura, offline, PWA, deploy, Cloudflare/Tailscale

### 7.3 CHANGELOG.md
- [ ] Formato Keep a Changelog (Added, Changed, Fixed, Security)

---

## Estado actual por lote

| Lote | Estado | Bloqueado por |
|------|--------|---------------|
| 1 — Seguridad | ✅ **COMPLETADO** (1.1, 1.2, 1.3, 1.4) | — |
| 2 — Arquitectura | ✅ **COMPLETADO** (2.1, 2.2, 2.3) | Lote 1 ✅ |
| 3 — Tests | ✅ **COMPLETADO** (3.1-3.5) | Lote 2 ✅ (código limpio) |
| 4 — SW | ✅ **COMPLETADO** (4.1-4.3) | Lote 1 ✅ (build limpio) |
| 5 — Tailscale Funnel | 🔄 **En progreso** | Lote 1 ✅ |
| 6 — CI | ⏳ Pendiente | Lotes 1-4 (pipeline valida todo) |
| 7 — ADR/Docs | ⏳ Pendiente | Al final |

---

## Próxima acción inmediata

1. ✅ **Lote 1 (Seguridad) COMPLETADO**: Rate-limiting, Headers+CSP, Pin versiones, Next.js 16.4.6
2. ✅ **Tailscale Funnel confirmado** (gratis, URL fija)
3. ✅ **Lote 2 (Arquitectura) COMPLETADO**: Separar responsabilidades, tipar local-db.ts, limpiar warnings ESLint
4. ✅ **Lote 3 (Tests) COMPLETADO**: Infraestructura Vitest + Testing Library + MSW + tests críticos (calculations, sync-service, local-db, validations)
5. ✅ **Lote 4 (Service Worker) COMPLETADO**: Workbox CLI post-build, registro SW en layout.tsx, proxy excluye SW
6. **Iniciar Lote 5 (Tailscale Funnel)**: `tailscale funnel 3000` en PC viejo + systemd service para persistencia

---

*Actualizar este archivo marcando `[x]` al completar cada subtarea.*