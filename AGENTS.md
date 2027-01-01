<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Finanzas App — reglas para agentes

**Lee `PROYECTO.md` primero**: contiene la arquitectura completa, modelo de datos, motores de cálculo y el roadmap por fases acordado con el usuario. No te desvíes de ese plan sin confirmación.

- Antes de codificar una fase: revisa `TAREAS.md` (checklist vivo — al terminar tareas, márcalas `[x]`) y los RF/RNF aplicables en `docs/REQUERIMIENTOS.md`.
- Al cerrar una fase: `npm run lint` + `npm run build` limpios, `npm run test` si existe, y actualizar TAREAS.md, roadmap de PROYECTO.md y docs/ si cambió algo estructural.

## Comandos

- `npm run dev` — desarrollo; `npm run build` — producción; `npm run lint` — ESLint 9 flat config; `npm run test` — tests (Vitest + Playwright); `npm run test:ci` — CI mode.
- No existe script de typecheck; usa `npx tsc --noEmit` si cambias tipos.
- BD: `npx prisma migrate dev --name <nombre>` (migraciones), `npx prisma db seed` (siembra del usuario demo). En el servidor (sin CLI de npm): `node node_modules/prisma/build/index.js migrate deploy`.
- Empaquetar para producción: `npm run package:deploy` → `deploy-dist/` (standalone + static + public + prisma CLI). **El PC viejo nunca compila**.

## Contexto crítico del proyecto

- Idioma de la UI y moneda: **español, COP** (`formatCurrency` usa `es-CO`, 0 decimales). No introduzcas textos en inglés ni cambies el locale.
- **Prisma fijado en 6.x** (`prisma` y `@prisma/client` deben tener la MISMA versión). NO actualices a 7/8: v7 exige config file y driver adapters; v8 era RC. Si npm propone upgrade, ignóralo.
- Estado actual: la UI ya consume la API (Fase 3 hecha). Zustand (`finance-store`) es solo caché del mes en contexto — **sin `persist`**. localStorage solo guarda: el tema (`finance-app-theme`), los datos LEGADO para importar (`finanzas-app-storage` — nunca los borres; el banner de importación los usa una sola vez) y la marca `finanzas-app-imported`.
- La API exige autenticación: cookie `finanzas_session` validada contra la tabla `Session` vía `getCurrentUserId()` (src/lib/db/). El cliente API (`src/lib/api/client.ts`) redirige a `/login` ante cualquier 401.
- Los gastos pertenecen a un mes por su campo `date` ("YYYY-MM-DD"); no añadas campos de mes redundantes al tipo `Expense`. Filtrado por mes = `startsWith("YYYY-MM")`.
- `zodResolver` se usa con `as any` en los formularios (incompatibilidad de tipos conocida entre RHF y Zod 4) — no "corrijas" el cast; si lint lo marca, usa `// eslint-disable-next-line @typescript-eslint/no-explicit-any -- <razón>`.
- Schemas Zod compartidos cliente/servidor viven en `src/lib/validations.ts`. Hay separación **expenseSchema (default) vs expensePatchSchema (sin defaults)** — los defaults reescriben campos en PATCH, no los uses ahí.
- Respuestas de error de API: `{ error: string }` vía `jsonError()`/`notFound()` de `src/lib/api.ts`.

## Next.js 16 (verificado en node_modules/next/dist/docs)

- `cookies()`, `headers()`, `searchParams` y `params` son **async**: `await` siempre. En Route Handlers dinámicos: `ctx: { params: Promise<{ id: string }> }`.
- `proxy.ts` va en `src/` (mismo nivel que `app/`), export `proxy`, runtime nodejs fijo. El proxy solo verifica presencia de la cookie; la sesión real se valida contra BD en cada Route Handler. Su matcher excluye los assets PWA (`manifest.webmanifest`, `icons/`, `sw.js`) — si añades archivos públicos necesarios sin sesión, añádelos al lookahead; si no, el teléfono no podrá instalar la app.
- Cookie de sesión: SIN flag `secure` (acceso HTTP sobre Tailscale/LAN; el túnel aporta el cifrado). No lo actives o el login no funcionará en `http://100.76.131.36`. **Si se usa Cloudflare Tunnel (HTTPS), evaluar activar `secure: true` en producción.**
- Route Handlers no se cachean por defecto. Turbopack es el bundler de dev y build.

## Convenciones del código existente

- Componentes UI estilo shadcn/ui viven en `src/components/ui/` (Radix + CVA); reutilízalos antes de instalar librerías nuevas de UI.
- Estilos: solo clases Tailwind 4 (vía PostCSS, **no hay `tailwind.config`**); alternancia dark con clases `dark:` y `theme-store`.
- Alias de importación: `@/` → `src/`.
- Git: no hacer commits/push sin que el usuario lo pida explícitamente. **Rama de trabajo: `mejoras/YYYY-MM-DD` o `prueba` para experimentos.**
- react-hooks v6 (ESLint prohíbe `setState` en effects): para leer localStorage usa `useSyncExternalStore` con snapshot **memoizado** — devolver un objeto nuevo en cada llamada causa loop infinito (bug real ya corregido en `import-local-data.tsx`).

---

## Seguridad (nuevas reglas obligatorias)

### Autenticación y sesiones
- **Rate-limiting obligatorio** en `/api/auth/*` (login, register, recover): máx 5 req/min por IP. Usar `next-rate-limit` o implementación propia con Map en memoria (serverless-safe) + header `Retry-After`.
- **Cookie sesión**: `httpOnly: true`, `sameSite: "lax"`, `path: "/"`, `maxAge: 30d`. Flag `secure: true` **solo** cuando el tráfico llega por HTTPS (Cloudflare Tunnel). En Tailscale/LAN HTTP: `secure: false`.
- **Invalidación de sesión en logout**: borrar fila en BD + cookie (ya implementado en `destroyCurrentSession`).
- **Limpieza perezosa de sesiones expiradas**: al validar sesión, borrar todas las vencidas (ya en `getSessionUserId`).

### Validación y sanitización
- **Zod en servidor SIEMPRE**: nunca confiar en validación cliente. Todos los Route Handlers validan body/query con schemas de `src/lib/validations.ts`.
- **No exponer datos sensibles**: `select` explícito en Prisma (nunca `select: true` en User). `passwordHash` nunca sale de la BD.
- **Headers de seguridad** (en `next.config.ts` o middleware/proxy):
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()`
  - `Content-Security-Policy` restrictivo (ver `next.config.ts`)

### Dependencias y supply chain
- **`npm audit --audit-level=high`** en CI (falla el build si hay críticos/altos sin justificar).
- **Pin exacto de versiones** en `package.json` (sin `^` ni `~` en deps críticas: `next`, `prisma`, `zod`, `react`, `bcryptjs`).
- **Prisma 6.x fijado**: no actualizar a 7+ sin ADR aprobado (breaking: config file, driver adapters).
- **Next.js**: mantener en 16.x LTS; upgrades de patch (16.2.x → 16.4.x) solo tras probar en rama y verificar compatibilidad Prisma 6.

### Acceso y red
- **Solo Tailscale / Cloudflare Tunnel** para acceso externo. **Nunca** exponer puerto 3000 a Internet público directo.
- **ufw en servidor**: permitir 3000 solo desde `192.168.1.0/24` (LAN) y `tailscale0`.
- **Cloudflare Tunnel** (nuevo): `cloudflared` como servicio en el PC viejo; DNS en Cloudflare apunta al tunnel. HTTPS automático, WAF gratis, sin abrir puertos.

### Datos y privacidad
- **Backup BD automático**: cron semanal copiando `finanzas-data/db.sqlite` a ubicación segura (ver `deploy/backup-db.sh`).
- **Eliminación de cuenta**: borra usuario + datos en cascada (ON DELETE CASCADE) + limpia cookie (ya implementado).

---

## Testing (nueva infraestructura)

- **Unit/Integration**: Vitest + `@testing-library/react` + `msw` para mocks API. Ubicación: `src/**/*.test.ts(x)`.
- **E2E**: Playwright (Chromium, Firefox, WebKit). Ubicación: `e2e/**/*.spec.ts`.
- **Cobertura mínima**: 80% en `lib/calculations.ts`, `lib/sync-engine.ts`, `lib/local-db.ts`, `lib/validations.ts`.
- **CI**: GitHub Actions ejecuta `lint` → `typecheck` → `test` → `build` en cada push/PR.

---

## PWA y Service Worker

- **Service Worker** (`public/sw.js` + Workbox o nativo): cachea `static/`, `public/`, `manifest.webmanifest`, icons, fuentes. Estrategia: `stale-while-revalidate` para assets, `network-first` para API.
- **Registro SW** en `layout.tsx` (client-side) con `navigator.serviceWorker.register("/sw.js")`.
- **Manifest** en `src/app/manifest.ts` (Next 16) + iconos en `public/icons/`.
- **Proxy/matcher** excluye `/sw.js` y `/workbox-*.js` para servir sin sesión.

---

## CI/CD — GitHub Actions

- Workflow `.github/workflows/ci.yml`:
  1. `lint` + `tsc --noEmit`
  2. `test` (unit + integration)
  3. `build` (next build)
  4. `audit` (npm audit --audit-level=high)
  5. Opcional: `e2e` (Playwright) en PRs a main
- **Artefacto**: `deploy-dist/` subido como artifact para revisión manual (no deploy auto a producción).
- **Secrets**: `DATABASE_URL`, `AUTH_SECRET`, `RECOVERY_CODE`, `CLOUDFLARE_TUNNEL_TOKEN` en GitHub Secrets.

---

## Arquitectura — Mejoras en curso (lotes)

1. **Separar responsabilidades en `finance-store`**: extraer `sync-engine`, `api-client`, `notifications` a hooks/servicios puros.
2. **Tipar `local-db.ts` sin `any`**: genéricos correctamente tipados, eliminar `@typescript-eslint/no-explicit-any`.
3. **Limpiar warnings ESLint**: variables unused, destructuring `_` innecesario.
4. **Tests críticos primero**: `calculations.ts`, `sync-engine.ts`, `local-db.ts`, `validations.ts`.
5. **Rate-limit auth** + headers seguridad + CSP.
6. **Service Worker** + Cloudflare Tunnel setup.
7. **GitHub Actions CI** + `npm audit` en pipeline.
8. **ADR** para decisiones: Next.js upgrade, Prisma 6.x lock, Cloudflare vs Tailscale only.
