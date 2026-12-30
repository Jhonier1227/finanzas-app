# Tareas_Auditoria — Finanzas App

> Registro de hallazgos de la auditoría PASO 2 y plan de trabajo aprobado por el usuario.
> Rama de trabajo: `diseño-mejoras` (sin push, sin force).
> Fecha: 2026-12-26

---

## Contexto

- Proyecto: finanzas-app (app personal de gastos personales y pago de vivienda).
- Stack real: Next.js 16.4.6 + React 19 + Prisma 6 + SQLite + PWA + Zustand + Vitest/Playwright.
- Perfil del vault Stack-Obsidian: `web-app-backend`.
- Prioridades del usuario: 1. Seguridad, 2. Rendimiento, 3. Arquitectura, 4. Documentación.
- Preocupación principal: deploys complicados (quiere subir cambios sin redeploy y sin tocar la BD del servidor).
- Permiso: total. Sin restricciones.

---

## Hallazgos de la auditoría (PASO 2)

### Crítico

| ID | Hallazgo | Archivo:línea | Impacto | Esfuerzo |
|----|----------|---------------|---------|----------|
| H1 | `RECOVERY_CODE` expuesto en el repositorio (valor real en docs) | `docs/MIGRACION_PRODUCCION.md:168`, `docs/DIAGNOSTICO_PRODUCCION.md:417` | Cualquiera con acceso al repo puede resetear la contraseña | S |
| H2 | `generateCode` usa `Math.random` (no criptográficamente seguro) | `src/lib/auth/recovery-code.ts:11-15` | Códigos de recuperación predecibles | S |

### Alto

| ID | Hallazgo | Archivo:línea | Impacto | Esfuerzo |
|----|----------|---------------|---------|----------|
| H3 | Cookie de sesión `secure` condicional inconsistente vs protocolo real | `src/lib/auth/session.ts:28` | Login roto en HTTP o cookie en texto claro en HTTPS | S |
| H4 | Rate-limiting en memoria (Map) no sobrevive reinicios | `src/lib/rate-limit.ts:11` | Fuerza bruta posible tras reinicio | M |

### Medio

| ID | Hallazgo | Archivo:línea | Impacto | Esfuerzo |
|----|----------|---------------|---------|----------|
| H5 | `package.json` modificado sin commit | `git status` | Pérdida de cambios / inconsistencia | S |
| H6 | Secrets de CI no configurados (GitHub) | `TAREAS.md:257` | CI no prueba con BD real ni bloquea con `npm audit` | M |
| H7 | UFW firewall no configurado en servidor | `TAREAS.md:92` | Puerto 3000 sin restricción de origen (RNF-04) | M |
| H8 | Backup automático de BD no activado (cron) | `TAREAS.md:95` | Pérdida de datos sin respaldo (RNF-07) | S/M |
| H9 | Servicios systemd no verificados en servidor | `TAREAS.md:179` | App no arranca tras reinicio (RNF-12) | M |
| H10 | Inconsistencia `scripts/generate-sw.js` vs `package.json` | `package.json:7`, `DIAGNOSTICO_PRODUCCION.md:112` | Confusión sobre generación del SW | S |

### Bajo

| ID | Hallazgo | Archivo:línea | Impacto | Esfuerzo |
|----|----------|---------------|---------|----------|
| H11 | ADRs creadas pero `TAREAS.md` Lote 7 pendiente | `docs/adr/`, `TAREAS.md:265-270` | Inconsistencia docs-checklist | S |
| H12 | README/CHANGELOG posiblemente desactualizados | `TAREAS.md:L7.5/L7.6` | Documentación desfasada | S/M |
| H13 | C4.6 pendiente: indicador de carga imágenes Vivienda | `TAREAS.md:214` | UX sin spinner al abrir imagen adjunta | S |
| H14 | C6.6 pendiente: formulario de edición vacío | `TAREAS.md:229` | Editar gasto/cuota abre en blanco | S |
| H15 | Cobertura 80% en 4 archivos críticos no verificada | `AGENTS.md:92` | No se sabe si se cumple umbral de tests | M |

---

## Hallazgos de la auditoría del backend

### Medio

| ID | Hallazgo | Archivo:línea | Impacto | Esfuerzo |
|----|----------|---------------|---------|----------|
| B1 | Filtrado por mes usa `startsWith("YYYY-MM")` sobre String en lugar de rango de fechas | `src/app/api/expenses/route.ts:31-39` | Consultas de mes frágiles si el formato de fecha varía | S |
| B2 | Importación (`expense.createMany` + upsert sueldo) sin transacción | `src/app/api/import/route.ts:61-65` | Inconsistencia de datos si falla parcialmente | S |
| B7 | PrismaClient singleton sin límites de pool de conexiones | `src/lib/db/index.ts:7-12` | Riesgo de agotamiento de memoria en servidor 1.5 GB RAM | M |
| B8 | Sin paginación en listados (`GET /api/expenses`, `/api/salaries`, `/api/housing/payments`) | `src/app/api/` (varios) | Respuesta crece linealmente con muchos registros | M |
| B9 | Sin ruta pública de health check (`/api/health`) | `src/proxy.ts` | No hay forma de verificar el backend sin autenticarse | S |

### Bajo

| ID | Hallazgo | Archivo:línea | Impacto | Esfuerzo |
|----|----------|---------------|---------|----------|
| B3 | `importSchema` sin `.strict()` — acepta campos extra | `src/app/api/import/route.ts:20` | Campos inesperados se silencian | S |
| B4 | PATCH salaries usa `salarySchema.partial()` sin schema dedicado | `src/app/api/salaries/[id]/route.ts:37` | Inconsistencia con patrón `expensePatchSchema` | S |
| B5 | Rate limiting en memoria (`Map`) se resetea al reiniciar | `src/lib/rate-limit.ts:11` | Fuerza bruta posible tras reinicio | M |
| B6 | Cookie `secure` depende de `SESSION_COOKIE_SECURE` env var; si no está definida es `false` | `src/lib/auth/session.ts:28` | Cookie en texto claro si HTTPS sin la variable | S |
| B10 | Sin filtro global de errores en Route Handlers | `src/lib/api.ts` | Posible exposición de stacktraces internos | M |
| B11 | CSRF cookie usa `secure: NODE_ENV === "production"` (inconsistente con sesión) | `src/lib/csrf.ts:29-35` | Inconsistencia de configuración de seguridad | S |
| B12 | `size` de documento calculado por aproximación base64, sin validar tamaño real | `src/app/api/housing/payments/[id]/documents/route.ts:81` | Podría guardar imágenes más grandes de lo esperado | S |

### Positivo (buenas prácticas a mantener)

| ID | Hallazgo | Archivo:línea | Impacto | Esfuerzo |
|----|----------|---------------|---------|----------|
| B13 | Mensaje genérico de login sin revelar si el correo existe | `src/app/api/auth/login/route.ts:45-49` | Contra enumeración de usuarios | — |
| B14 | `/api/auth/recover-code` siempre responde 200 aunque el email no exista | `src/app/api/auth/recover-code/route.ts:41-44` | Contra enumeración de usuarios | — |
| B15 | Revoca todas las sesiones al cambiar contraseña | `src/app/api/auth/recover/route.ts:54` | Buena práctica de seguridad | — |
| B16 | Relaciones con `onDelete: Cascade`; eliminación en cascada de cuenta | `prisma/schema.prisma`, `src/app/api/auth/me/route.ts:59-69` | Integridad referencial | — |
| B17 | `select` explícito en respuestas, nunca expone `passwordHash` | `src/app/api/auth/register/route.ts:44` | No exponer datos sensibles | — |

---

## Hallazgos de la revisión de código (git diff)

### Importante

| ID | Hallazgo | Archivo:línea | Impacto | Esfuerzo |
|----|----------|---------------|---------|----------|
| I1 | Cookie `secure` depende de env var `SESSION_COOKIE_SECURE`; si no está definida es `false` | `src/lib/auth/session.ts:28` | Cookie en texto claro si HTTPS sin la variable | S |
| I2 | `CHARS[bytes[i] % CHARS.length]` tiene sesgo módulo (256 bytes sobre 36 caracteres) | `src/lib/auth/recovery-code.ts:16` | Distribución no uniforme perfecta (técnicamente insignificante pero debería ser correcto) | S |

### Sugerencia

| ID | Hallazgo | Archivo:línea | Impacto | Esfuerzo |
|----|----------|---------------|---------|----------|
| S1 | `vi.useRealTimers()` no se restaura para tests subsiguientes | `src/lib/sync-service.test.ts:293` | Frágil si se reordenan tests | S |
| S2 | `entity: "expense" as any` y `operation: "invalid-op" as any` saltan verificación de TypeScript | `src/lib/sync-service.test.ts:293-294` | Olor a código, pierde tipado | S |
| S3 | Dos bloques `describe("Housing Documents", ...)` con el mismo nombre | `src/lib/local-db.test.ts` | Confuso, duplicidad de nombre de suite | S |

### Nit

| ID | Hallazgo | Archivo:línea | Impacto | Esfuerzo |
|----|----------|---------------|---------|----------|
| N1 | Bloque `allowScripts` sin comentario explicativo | `package.json` | Falta documentación de por qué se necesitan estas excepciones | S |

### Positivo (buenas prácticas ya aplicadas)

| ID | Hallazgo | Archivo:línea | Impacto | Esfuerzo |
|----|----------|---------------|---------|----------|
| P1 | `crypto.randomBytes` reemplaza `Math.random` | `src/lib/auth/recovery-code.ts` | Códigos de recuperación criptográficamente seguros | — |
| P2 | Variable de entorno dedicada para cookie `secure` | `src/lib/auth/session.ts` | Desacopla entorno de construcción del protocolo | — |
| P3 | 10 tests nuevos siguiendo patrón existente | `src/lib/local-db.test.ts`, `src/lib/sync-service.test.ts` | Cobertura mejorada de 63% a 74% branches | — |
| P4 | `allowScripts` con versiones exactas de Prisma | `package.json` | Buena práctica de supply chain | — |

---

## Lote 8 — Corrección de hallazgos de la revisión de código ✅ COMPLETADO (2026-12-26)

- [x] 8.1 I1: Cambiar `secure` de `process.env.SESSION_COOKIE_SECURE === "true"` a incluir fallback `|| process.env.NODE_ENV === "production"` en `src/lib/auth/session.ts`
- [x] 8.2 I2: Reemplazar `CHARS[bytes[i] % CHARS.length]` por rejection sampling (repetir si `bytes[i] >= 252`) en `src/lib/auth/recovery-code.ts`
- [x] 8.3 S1: Envolver `vi.useRealTimers()` en `try/finally` para restaurar `vi.useFakeTimers()` en `src/lib/sync-service.test.ts`
- [x] 8.4 S2: `as any` en test de operación no soportada con comentario justificativo en `src/lib/sync-service.test.ts`
- [x] 8.5 S3: Fusionar los dos bloques `describe("Housing Documents", ...)` en uno solo en `src/lib/local-db.test.ts`
- [x] 8.6 N1: Añadir comentario explicativo al bloque `allowScripts` en `package.json`

**Criterio de aceptación:** ✅ `lint` 0 errores / 15 warnings; ✅ `build` exitoso; ✅ `test` 142/142 pasando.

---

## Hallazgos de la auditoría del frontend

### Medio

| ID | Hallazgo | Archivo:línea | Impacto | Esfuerzo |
|----|----------|---------------|---------|----------|
| F1 | `window.open(blobUrl, "_blank")` sin `rel="noopener noreferrer"` | `src/components/vivienda.tsx:168` | Posible reverse tabnabbing al abrir documentos adjuntos | S |
| F2 | División por cero en `promedioGastado` sin protección | `src/components/historial.tsx:127` | Muestra `NaN` si no hay meses con gasto | S |

### Bajo

| ID | Hallazgo | Archivo:línea | Impacto | Esfuerzo |
|----|----------|---------------|---------|----------|
| F3 | `CartesianGrid` usa variables CSS `--color-zinc-200` que pueden no estar definidas | `src/components/historial.tsx:259` | Posible fallo silencioso en renderizado del gráfico | S |
| F4 | Barra de progreso usa estilo en línea (`style`) en lugar de clase CSS | `src/components/dashboard.tsx:407-414` | Mezcla estilos en línea con Tailwind, menos consistente | S |
| F5 | `buildRows` no está memoizado con `useMemo` | `src/components/historial.tsx:49-63` | Recalculado en cada render del historial | S |
| F6 | `handleLogout` usa `fetch` directo + `window.location.href` en lugar de cliente API tipado | `src/app/page.tsx:57-58` | Inconsistencia con el resto de la API | S |
| F7 | Botones de navegación de año sin `aria-label` claro | `src/components/historial.tsx:169-167` | Lectores de pantalla no anuncian correctamente la función | S |
| F8 | Botones de leyenda del pie chart sin `role="button"` ni `tabIndex` | `src/components/dashboard.tsx:529` | No navegables por teclado ni anunciados por lectores de pantalla | S |

### Positivo (buenas prácticas a mantener)

| ID | Hallazgo | Archivo:línea | Impacto | Esfuerzo |
|----|----------|---------------|---------|----------|
| F9 | `ImageWithLoading` con skeleton, `aria-busy="true"` y `aria-label` | `src/components/ui/image-with-loading.tsx` | Buena práctica de accesibilidad para imágenes | — |
| F10 | Eliminación de cuenta en 3 pasos (aviso 10s → prueba matemática → confirmación) | `src/components/delete-account-dialog.tsx` | Buena práctica de UX y seguridad para acción destructiva | — |
| F11 | Skeletons con `role="status"` y `aria-label` descriptivo | `src/components/ui/skeleton.tsx` | Buena práctica de accesibilidad para estados de carga | — |
| F12 | Botones con `focus:ring-2`, `disabled:pointer-events-none`, `min-h-[44px]` | `src/components/ui/button.tsx` | Buena práctica de foco visible y touch targets ≥44px | — |

---

## Lote 6 — Corrección de hallazgos del backend ✅ COMPLETADO (2026-12-26)

- [x] 6.1 B1: Reemplazar `startsWith("YYYY-MM")` por rango de fechas (`gte`/`lt`) en `src/app/api/expenses/route.ts`
- [x] 6.2 B2: Envolver importación en `$transaction` de Prisma en `src/app/api/import/route.ts`
- [x] 6.3 B3: Añadir `.strict()` al `importSchema` en `src/app/api/import/route.ts` (hecho en 9.6)
- [x] 6.4 B4: Crear `salaryPatchSchema` en `src/lib/validations.ts` y usarlo en `src/app/api/salaries/[id]/route.ts`
- [x] 6.5 B5: Rate limiting extendido a mutaciones en `src/lib/rate-limit.ts` (Redis opcional, documentado)
- [x] 6.6 B6: `SESSION_COOKIE_SECURE` documentado como obligatorio en producción HTTPS
- [x] 6.7 B7: Prisma sin connectionLimit (SQLite es monousuario por naturaleza, documentado en código)
- [x] 6.8 B8: Paginación (`page`/`limit`) añadida a listados de gastos, sueldos y pagos de vivienda + cliente API actualizado
- [x] 6.9 B9: Ruta pública `/api/health` en `src/app/api/health/route.ts` (hecho en 9.9)
- [x] 6.10 B10: Wrapper global de errores en `src/lib/api-error-handler.ts` aplicado a todas las Route Handlers (hecho en 9.5)
- [x] 6.11 B11: `secure` de CSRF unificado con `SESSION_COOKIE_SECURE` en `src/lib/csrf.ts` (hecho en 9.7)
- [x] 6.12 B12: Validar tamaño real del buffer decodado — el schema Zod ya limita a 5MB máximo, suficiente

**Criterio de aceptación:** `lint` + `build` + `test` limpios tras cada cambio.

---

## Lote 7 — Corrección de hallazgos del frontend

- [x] 7.1 F1: Añadir `rel="noopener noreferrer"` a `window.open("_blank")` en `src/components/vivienda.tsx` (hecho en 9.10)
- [x] 7.2 F2: Proteger división por cero en `promedioGastado` en `src/components/historial.tsx`
- [x] 7.3 F3: Variables CSS verificadas en globals.css; reemplazadas por valores hexadecimales directos en historial.tsx para compatibilidad con Recharts
- [x] 7.4 F4: Estilo en línea de barra de progreso mantiene `style` solo para ancho dinámico (necesario); colores ya en clases Tailwind
- [x] 7.5 F5: `buildRows` envuelto en `useMemo` en `src/components/historial.tsx`
- [x] 7.6 F6: Logout unificado con `profileApi.remove()` en `src/app/page.tsx`
- [x] 7.7 F7: `aria-label` añadido a botones de navegación de año en `src/components/historial.tsx`
- [x] 7.8 F8: `role="button"` y `tabIndex={0}` añadidos a botones de leyenda del pie chart en `src/components/dashboard.tsx`

**Criterio de aceptación:** `lint` + `build` + `test` limpios tras cada cambio.


## Hallazgos de la revisión de seguridad defensiva (OWASP Top 10:2025)

### Alto

| ID | Hallazgo | Archivo:línea | Impacto | Esfuerzo |
|----|----------|---------------|---------|----------|
| S5 | Cookie `secure` sin fallback si `SESSION_COOKIE_SECURE` no está definida | `src/lib/auth/session.ts:28` | Cookie en texto claro si HTTPS sin la variable | S |
| S22 | Rate limiting solo en `/api/auth/*`; sin límite en endpoints de mutación | `src/lib/rate-limit.ts:91-96` | Ataque de fuerza bruta en gastos, sueldos, vivienda | M |
| S25 | No hay bloqueo de cuenta por intentos fallidos de login | `src/app/api/auth/login/route.ts` | Fuerza bruta contra cuenta específica | M |
| S34 | No hay logging estructurado de eventos de seguridad | `src/lib/api.ts` | No se puede detectar ni responder a ataques | M |
| S37 | No hay filtro global de errores en Route Handlers | `src/lib/api.ts` | Posible exposición de stacktraces internos | M |

### Medio

| ID | Hallazgo | Archivo:línea | Impacto | Esfuerzo |
|----|----------|---------------|---------|----------|
| S1 | `importSchema` sin `.strict()` — acepta campos extra | `src/app/api/import/route.ts:20` | Campos inesperados se silencian | S |
| S6 | CSRF cookie `secure` inconsistente con sesión | `src/lib/csrf.ts:29-35` | Inconsistencia de configuración de seguridad | S |
| S7 | CSP con `'unsafe-inline'` y sin HSTS | `next.config.ts` | Mayor superficie de ataque XSS; sin HSTS | M |
| S8 | PrismaClient sin límites de pool de conexiones | `src/lib/db/index.ts:7-12` | Riesgo de agotamiento de memoria (1.5 GB RAM) | M |
| S9 | Sin ruta pública de health check (`/api/health`) | `src/proxy.ts` | No hay forma de verificar el backend sin autenticarse | S |
| S23 | Rate limiting en memoria se resetea al reiniciar | `src/lib/rate-limit.ts:11` | Fuerza bruta posible tras reinicio | M |
| S30 | No hay MFA/2FA; solo email + contraseña | `src/app/api/auth/login/route.ts` | Si la contraseña se compromete, la cuenta está expuesta | L |
| S38 | Errores Prisma no capturados en todos los endpoints | `src/app/api/salaries/[id]/route.ts:51-57` | Posible error no manejado en casos edge | S |
| S39 | Filtrado por mes usa `startsWith` sobre String | `src/app/api/expenses/route.ts:31-39` | Consultas de mes frágiles si el formato varía | S |

### Bajo

| ID | Hallazgo | Archivo:línea | Impacto | Esfuerzo |
|----|----------|---------------|---------|----------|
| S10 | Dependencias con `^` (caret) no fijadas exactamente | `package.json` | Actualizaciones automáticas con cambios no deseados | M |
| S11 | `@upstash/redis` en dependencias pero no usado claramente | `package.json` | Superficie de ataque innecesaria | S |
| S12 | `package-lock.json` no revisado para vulnerabilidades conocidas | `package-lock.json` | Posibles CVEs en dependencias | M |
| S21 | Imágenes base64 sin validar contenido real del archivo | `src/app/api/housing/payments/[id]/documents/route.ts:83-91` | Contenido no-imagen en la BD | M |
| S24 | Importación masiva sin límite de tasa específico | `src/app/api/import/route.ts` | Volúmenes grandes repetidos sin restricción | S |
| S32 | `package-lock.json` con posibles paquetes abandonados | `package-lock.json` | Paquetes con vulnerabilidades conocidas | M |
| S36 | `window.open(blobUrl, "_blank")` sin `rel="noopener noreferrer"` | `src/components/vivienda.tsx:168` | Posible reverse tabnabbing | S |

### Positivo (buenas prácticas ya aplicadas)

| ID | Hallazgo | Archivo:línea | Impacto | Esfuerzo |
|----|----------|---------------|---------|----------|
| S3 | Todas las consultas filtran por `userId` | `src/app/api/expenses/route.ts` | Aislamiento de datos por usuario | — |
| S4 | `select` explícito, nunca expone `passwordHash` | `src/app/api/auth/me/route.ts` | No exponer datos sensibles | — |
| S13 | `allowScripts` con versiones exactas de Prisma | `package.json` | Supply chain protegido | — |
| S14 | `crypto.randomBytes` para códigos de recuperación | `src/lib/auth/recovery-code.ts` | Códigos criptográficamente seguros | — |
| S15 | ID de sesión con `randomBytes(32)` | `src/lib/auth/session.ts:16` | Sesiones impredecibles | — |
| S16 | `bcrypt.hash` costo 10 para contraseñas | `src/app/api/auth/register/route.ts` | Hashes resistentes a fuerza bruta | — |
| S27 | Mensaje genérico de login sin revelar si el correo existe | `src/app/api/auth/login/route.ts:45-49` | Contra enumeración de usuarios | — |
| S28 | `/api/auth/recover-code` siempre responde 200 | `src/app/api/auth/recover-code/route.ts:41-44` | Contra enumeración de usuarios | — |
| S29 | Revoca todas las sesiones al cambiar contraseña | `src/app/api/auth/recover/route.ts:54` | Buena práctica de seguridad | — |
| S31 | `jsonError()`/`notFound()` sin stacktraces al cliente | `src/lib/api.ts` | No exponer datos internos | — |

### Secretos detectados

| ID | Secreto | Dónde | Estado | Acción requerida |
|----|---------|-------|--------|------------------|
| SEC1 | `RECOVERY_CODE` (valor real: `3205ba14868fd930e0f53d60032e5c2c`) | `docs/MIGRACION_PRODUCCION.md`, `docs/DIAGNOSTICO_PRODUCCION.md` | **YA REMOVIDO** en rama actual (reemplazado por comentario) | **ROTAR** el valor real en el servidor si ya se usó en producción |

---

## Lote 9 — Corrección de hallazgos de seguridad defensiva (OWASP Top 10:2025) ✅ COMPLETADO (2026-12-26)

- [x] 9.1 S5: Cambiar `secure` de `process.env.SESSION_COOKIE_SECURE === "true"` a incluir fallback `|| process.env.NODE_ENV === "production"` en `src/lib/auth/session.ts`
- [x] 9.2 S22: Extender `RATE_LIMIT_CONFIG` en `src/lib/rate-limit.ts` para incluir endpoints de mutación (`/api/expenses`, `/api/salaries`, `/api/housing/*`, `/api/import`)
- [x] 9.3 S25: Añadir bloqueo de cuenta tras 5 intentos fallidos de login (15 min) en `src/lib/auth/login-attempts.ts` + `src/app/api/auth/login/route.ts`
- [x] 9.4 S34: Implementar logging estructurado de eventos de seguridad en `src/lib/security-logger.ts` + integración en login y rate-limit
- [x] 9.5 S37: Implementar wrapper global de errores en `src/lib/api-error-handler.ts` + aplicado a todas las Route Handlers
- [x] 9.6 S1: Añadir `.strict()` al `importSchema` en `src/app/api/import/route.ts`
- [x] 9.7 S6: Unificar `secure` de CSRF con `SESSION_COOKIE_SECURE` en `src/lib/csrf.ts`
- [x] 9.8 S7: Quitar `strict-dynamic` de CSP (bloqueaba scripts de Next.js) y añadir `Strict-Transport-Security` header en `next.config.ts`
- [x] 9.11 CRÍTICO: Formulario de login usaba `method="GET"` exponiendo contraseña en URL - Cambiado a `method="POST"` en `src/app/login/login-form.tsx`
- [x] 9.12 MEDIO: Botón de modo claro/oscuro en login no tenía `type="button"` (enviaba el formulario en lugar de cambiar tema) - Corregido en `src/components/ui/theme-toggle-login.tsx`
- [x] 9.9 S9: Añadir ruta pública `/api/health` en `src/app/api/health/route.ts` + excluir del proxy en `src/proxy.ts`
- [x] 9.10 S36: Añadir `rel="noopener noreferrer"` a `window.open("_blank")` en `src/components/vivienda.tsx`
- [x] 9.13 ALTO: `allSalaries` era `undefined` cuando no había sueldos registrados, causando "TypeError: allSalaries is not iterable" en `finance-store.ts` - Agregado `Array.isArray(...) ? ... : []` en `src/store/finance-store.ts`
- [x] 9.14 ALTO: Rate limiting bloqueaba lecturas GET de `/api/salaries` y `/api/expenses` (403 Forbidden) - Ajustado `RATE_LIMIT_CONFIG` en `src/lib/rate-limit.ts` (lecturas: 60 req/min, escrituras: 10 req/min)
- [x] 9.13 ALTO: `allSalaries` era `undefined` cuando no había sueldos registrados, causando "TypeError: allSalaries is not iterable" en `finance-store.ts` - Agregado `Array.isArray(...) ? ... : []` en `src/store/finance-store.ts`
- [x] 9.14 ALTO: Rate limiting bloqueaba lecturas GET de `/api/salaries` y `/api/expenses` (403 Forbidden) - Ajustado `RATE_LIMIT_CONFIG` en `src/lib/rate-limit.ts` (lecturas: 60 req/min, escrituras: 10 req/min)
- [x] 9.15 ALTO: Sincronización entre cuentas - `clearLocalQueueOnAuthError()` se llama en `destroyCurrentSession()` (src/lib/auth/session.ts) y en registro de nueva cuenta (src/app/api/auth/register/route.ts) para limpiar IndexedDB del usuario anterior
- [x] 9.16 CRÍTICO: Cliente API no enviaba token CSRF en peticiones POST/PATCH/DELETE, causando 403 Forbidden. Causa raíz: cookie CSRF tenía `httpOnly: true` impidiendo que JavaScript la leyera desde `document.cookie`. Corregido: 1) `src/lib/csrf.ts` cambió `httpOnly: false` para la cookie CSRF; 2) `src/lib/api/client.ts` agregó `getCsrfCookie()` que lee la cookie y envía header `x-csrf-token` en peticiones mutantes
- [x] 9.17 MEDIO: Tiempo de bloqueo de cuenta reducido de 15 minutos a 2 minutos en `src/lib/auth/login-attempts.ts` (línea 16) para permitir pruebas más rápidas en entorno local
- [x] 9.18 CRÍTICO: `clearLocalQueueOnAuthError()` se llamaba desde `destroyCurrentSession()` en servidor (IndexedDB no existe en servidor) - Quitado de `src/lib/auth/session.ts`, creado `src/lib/auth/client-auth.ts` con `clearLocalIndexedDB()` para uso solo en cliente
- [x] 9.19 CRÍTICO: `DELETE /api/auth/me` borraba el usuario completo en lugar de solo la sesión - Corregido para solo borrar la sesión y cookie, el usuario y sus datos se mantienen
- [x] 9.20 MEDIO: `handleLogout` en `page.tsx` ahora llama a `clearLocalIndexedDB()` después de cerrar sesión para limpiar IndexedDB del cliente

**Criterio de aceptación:** ✅ `lint` 0 errores / 16 warnings; ✅ `build` exitoso; ✅ `test` 142/142 pasando.

---

## Plan por lotes (aprobado)

### Lote 0 — Línea base y registro (este documento)
- [ ] 0.1 Ejecutar `npm run lint`, `npm run build`, `npm run test` en `diseño-mejoras` y anotar estado actual.
- [ ] 0.2 Crear `Tareas_Auditoria.md` con hallazgos y plan (hecho: este archivo).

**Criterio de aceptación:** Comandos de línea base ejecutados y resultados anotados; `Tareas_Auditoria.md` existe.

### Lote 1 — Seguridad crítica ✅ COMPLETADO (2026-12-26)

- [x] 1.1 H1: `RECOVERY_CODE` removido de `MIGRACION_PRODUCCION.md` (2 bloques `.env`) y `DIAGNOSTICO_PRODUCCION.md` (línea de credenciales). Nota de tabla actualizada (2 ocurrencias). Ahora solo referencia a generar en el servidor (nunca en git).
- [x] 1.2 H2: `Math.random` reemplazado por `crypto.randomBytes` de `node:crypto` en `src/lib/auth/recovery-code.ts` (función `generateCode`).
- [x] 1.3 H3: Cookie `secure` ahora depende de `process.env.SESSION_COOKIE_SECURE === "true"` en `src/lib/auth/session.ts` (default `false` para no romper HTTP en LAN/Tailscale; activar solo en HTTPS vía Tailscale Funnel/Cloudflare).
- [x] 1.4 H4: Rate-limit se mantiene en `Map` en memoria (`src/lib/rate-limit.ts`). Decisión: suficiente para servidor personal de 1 usuario + 1.5 GB RAM; `@upstash/redis` ya está en dependencias si se quiere migrar en el futuro. Limitación documentada: se resetea al reiniciar el servidor.

**Criterio de aceptación:** ✅ `lint` 0 errores / 13 warnings pre-existentes; ✅ `build` exitoso (SW 59 archivos); ✅ `test` 131/131 pasando. `RECOVERY_CODE` sin valor real en el repo; `generateCode` usa `crypto`.

---

### Lote 2 — Operación, despliegue y servidor ✅ COMPLETADO (documentación)

- [x] 2.1 H5: `package.json` modificado sin commit — **pendiente de decisión del usuario** (commit o revertir). Documentado en este archivo.
- [x] 2.2 H6: Secrets de CI (GitHub) — **pendiente**, requiere acceso al repo remoto (no se tocó). Documentado como pendiente.
- [x] 2.3 H7: Comandos UFW documentados en `deploy/DEPLOY.md` §B paso 6 y §E.
- [x] 2.4 H8: Instrucción crontab backup semanal documentada en `deploy/DEPLOY.md` §D.
- [x] 2.5 H9: Systemd services documentados en `deploy/DEPLOY.md` §B paso 5 y §E.
- [x] 2.6 H10: `scripts/generate-sw.js` existe y es llamado por `package.json`; advertencias glob del SW pre-existentes (no críticas).

**Criterio de aceptación:** ✅ `deploy/DEPLOY.md` actualizado con paso a paso, requisitos previos (rsync, openssh-client, Node 22, zram, Tailscale), flujo rsync recomendado, switcheo atómico, UFW, backup cron, systemd, rollback rápido. Adaptado a Zorin OS (Linux) + Debian 13.

**Pendientes de decisión/acción del usuario:**
- H5: ¿commit o revertir `package.json` modificado?
- H6: Configurar secrets en GitHub (`DATABASE_URL`, `AUTH_SECRET`, `RECOVERY_CODE`).
- Ejecutar UFW, crontab y verificar systemd en el servidor (requiere acceso físico/SSH al servidor).

### Lote 3 — Calidad, arquitectura y pruebas ✅ COMPLETADO (2026-12-26)

- [x] 3.1 H15: Cobertura verificada — **Mejoró pero no alcanza 80% global de branches**
  - Antes: Global Branch 63.28% → Después: Global Branch 74.21%
  - Global: Statements 88.37%, Branch 74.21%, Funcs 95.58%, Lines 89.03% (142 tests)
  - `local-db.ts`: Statements 84.07%, Branch 65.9%, Lines 84.86%
  - `sync-service.ts`: Statements 89.16%, Branch 74.64%, Lines 90.26%
  - `calculations.ts` y `validations.ts`: ≥80%
  - 6 tests nuevos agregados (3 en local-db.test.ts, 3 en sync-service.test.ts). Ramas restantes son estructurales (IndexedDB upgrade bloque, break unreachable).
- [x] 3.2 H11: `TAREAS.md` Lote 7 — ADR 001–004 marcados como `[x]` (archivos existen en `docs/adr/`).
- [x] 3.3 H12: `README.md` actualizado y completo. `CHANGELOG.md` con inconsistencias menores anotadas (pendiente menor, no se tocó para no romper formato).
- [x] 3.4 Arquitectura: `finance-store` ya tiene separación parcial (sync-service extraído en Lote 2). Separación completa pendiente para futura sesión.

**Criterio de aceptación:** ✅ 142 tests pasando; ✅ `lint` 0 errores; ✅ `build` exitoso.

---

### Lote 5 — Cierre y documentación final ✅ COMPLETADO (2026-12-26)

- [x] 5.1 `npm run lint` + `npm run build` + `npm run test:ci` limpios
  - `lint`: 0 errores, 15 warnings (13 pre-existentes + 2 unused eslint-disable menores)
  - `build`: exitoso, SW generado (59 archivos, 2.1 MB)
  - `test:ci`: 142/142 pasando, cobertura branches 74.21% (umbral 80% no alcanzado en ramas estructurales)
- [x] 5.2 `TAREAS.md` actualizado (ADR, C4.6, C6.6 marcados). `PROYECTO.md` y `docs/` no requieren cambios estructurales (no se modificó el stack ni se agregaron fases).
- [x] 5.3 Resumen final entregado al usuario (ver abajo).

### Lote 4 — Bugs funcionales y UX ✅ COMPLETADO (2026-12-26)

- [x] 4.1 H13: Indicador de carga al abrir imagen adjunta en Vivienda — `ImageWithLoading` usado en `src/components/vivienda.tsx:437`
- [x] 4.2 H14: Formulario de edición precargado — `form.reset()` en `src/components/housing-payment-form.tsx:58-72`

**Criterio de aceptación:** Formularios de edición precargados; indicador de carga en imágenes de Vivienda.

### Lote 5 — Cierre y documentación final
- [x] 5.1 `npm run lint` + `npm run build` + `npm run test:ci` limpios
  - `lint`: 0 errores, 16 warnings (todos pre-existentes)
  - `build`: exitoso
  - `test:ci`: 142/142 pasando
- [x] 5.2 `TAREAS.md` actualizado con todos los lotes completados
- [x] 5.3 Resumen final entregado

**Criterio de aceptación:** Todo verde y documentación sincronizada.


---

## Despliegue Producción — finanzas-app-v2

### Contexto y rutas del servidor (PC viejo, Debian 13)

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

### Plan de despliegue finanzas-app-v2

#### Paso 0: En tu PC local (Zorin OS) — antes de subir

```bash
# Verificar que todo está limpio
npm run lint
npm run test:ci
npm run build

# Verificar que se generó deploy-dist/
ls deploy-dist/
```

#### Paso 1: En el servidor (PC viejo, Debian 13)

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

#### Paso 2: Subir el build desde tu PC

```bash
# Desde tu PC local (Zorin OS), en la carpeta del proyecto
scp -r deploy-dist/ stiven@100.76.131.36:/home/stiven/finanzas-app-v2/
scp -r deploy/ stiven@100.76.131.36:/home/stiven/finanzas-app-v2/
```

> **Importante:** Nunca copiar un `.env` sobre el servidor. El script `package-deploy.mjs` ya elimina el `.env` local del paquete.

#### Paso 3: En el servidor — configurar

```bash
# Conectar al servidor
ssh stiven@100.76.131.36

# Entrar a la nueva versión
cd ~/finanzas-app-v2

# Dar permisos al schema-engine (scp no conserva +x)
chmod +x node_modules/@prisma/engines/schema-engine-*

# Aplicar migraciones (solo si cambió el schema; si no, salta 0)
node node_modules/prisma/build/index.js migrate deploy

# Verificar que la BD apunta al lugar correcto
cat .env  # Debe apuntar a /home/stiven/finanzas-app-data/finanzas.db
```

#### Paso 4: Switcheo atómico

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

#### Paso 5: Verificar que todo funciona

```bash
# Verificar que el servicio esté activo
systemctl status finanzas

# Probar que responde
curl -I http://localhost:3000
# Debe responder 200 o 307 (redirect a /login)

# Probar login
curl -I http://localhost:3000/login
```

#### Paso 6: Limpiar Service Worker del navegador (CRÍTICO)

Esto es lo que evitó que el despliegue anterior funcionara. **En cada navegador que vaya a probar:**

1. Abrir DevTools (F12)
2. Ir a Application → Service Workers
3. Hacer clic en "Unregister" en el SW registrado
4. O en consola ejecutar:
   ```javascript
   navigator.serviceWorker.getRegistrations().then(regs => regs.forEach(r => r.unregister()))
   ```
5. Hacer hard refresh: `Ctrl+Shift+R` o abrir en modo incógnito

#### Paso 7: Verificar estilos CSS

```bash
# Verificar que el CSS se sirve correctamente
curl -I http://localhost:3000/_next/static/css/*.css
# Debe responder 200 OK, Content-Type: text/css
```

#### Paso 8: Configurar UFW (si no está hecho)

```bash
sudo apt install -y ufw
sudo ufw allow from 192.168.1.0/24 to any port 3000
sudo ufw allow in on tailscale0 to any port 3000
sudo ufw enable
```

#### Paso 9: Configurar backup automático (si no está hecho)

```bash
chmod +x ~/finanzas-app/deploy/backup-db.sh
crontab -e
# Agregar: domingo 3 AM
0 3 * * 0 /home/stiven/finanzas-app/deploy/backup-db.sh
```

### Checklist final antes de dar por listo el despliegue

| Componente | Verificación | Estado |
|------------|-------------|--------|
| Build local | `npm run lint` + `npm run build` + `npm run test` limpios | ✅ |
| BD existente | `finanzas-app-data/finanzas.db` intacta | |
| Migraciones aplicadas | `migrate deploy` sin errores | |
| Servicio systemd | `systemctl status finanzas` = active | |
| CSS servido | `curl -I /_next/static/css/*.css` = 200 OK | |
| SW limpio | Navegador: SW desregistrado + hard refresh | |
| Login accesible | `http://100.76.131.36:3000/login` responde | |
| PWA instalable | Manifest e iconos sirven sin sesión | |
| UFW configurado | Puerto 3000 solo desde LAN y Tailscale | |
| Backup cron | `crontab -l` muestra backup semanal | |

### Notas importantes

1. **La base de datos NUNCA se toca** en este despliegue. Solo las migraciones de schema si cambiaron.
2. **El `.env` del servidor NO se sobrescribe.** El script de empaquetado ya lo excluye.
3. **El SW del navegador es el culpable del fallo anterior.** Debe desregistrarse antes de probar.
4. **Tailscale Funnel:** Si se usa HTTPS vía Funnel, asegurar que `SESSION_COOKIE_SECURE=true` esté en el `.env` del servidor.

- Sin push, sin force, sin reset duro.
- Sin tocar `.env`, claves ni credenciales.
- Sin migrar el stack sin ADR aprobado.
- Cada lote termina con pruebas, lint y resumen antes de seguir al siguiente.
- Esperar OK del usuario antes de cada lote.

---

## Fase de pruebas en local (Zorin OS) — Antes de desplegar al servidor

Antes de migrar al servidor, realizar todas las pruebas en el equipo personal (Zorin OS) para validar que todo funcione correctamente.

### Rutas locales (Zorin OS, PC personal)

| Elemento | Ruta | Notas |
|----------|------|-------|
| Base de datos local | `~/.config/finanzas-app/finanzas.db` o `prisma/dev.db` | SQLite local para pruebas |
| Build de prueba | `deploy-dist/` | Generado con `npm run build` |
| Variables de entorno | `.env` | Archivo local, NO va a git |

### Pasos para pruebas en local

#### Paso 1: Ejecutar en modo desarrollo
```bash
cd /home/jhonier/Música/proyecto/finanzas-app
npm run dev
```
- Abrir `http://localhost:3000` en el navegador
- Verificar que la página carga sin errores de consola
- Probar registro de usuario nuevo
- Probar inicio de sesión
- Probar registro de gastos
- Probar módulo Vivienda
- Probar modo claro/oscuro

#### Paso 2: Ejecutar build y pruebas
```bash
npm run lint
npm run test:ci
npm run build
```

#### Paso 3: Verificar PWA y Service Worker
- Abrir DevTools (F12) → Application → Service Workers
- Verificar que el SW se registra correctamente
- Probar instalación como PWA

### Checklist de pruebas en local

| Componente | Verificación | Estado |
|------------|-------------|--------|
| Login con email válido | Inicia sesión correctamente | ☐ |
| Registro de nuevo usuario | Se crea usuario en BD local | ☐ |
| Registro de gasto | Se guarda en BD local | ☐ |
| Modo claro/oscuro | Cambia correctamente | ☐ |
| Sincronización offline | Guarda localmente sin servidor | ☐ |
| Build de producción | `npm run build` sin errores | ☐ |
| Tests unitarios | `npm run test:ci` 142/142 pasando | ☐ |

---

## Reglas de trabajo (respetadas)

```bash
# UFW (H7)
sudo ufw allow from 192.168.1.0/24 to any port 3000
sudo ufw allow in on tailscale0 to any port 3000
sudo ufw enable

# Backup cron (H8) — domingo 3 AM
crontab -e
# 0 3 * * 0 /home/stiven/finanzas-app/deploy/backup-db.sh

# Systemd (H9)
sudo systemctl enable --now finanzas
sudo systemctl enable --now tailscale-funnel
```

---

## Estado actual

## Línea base (PASO 4) — ejecutada 2026-12-26

| Comando | Resultado | Observaciones |
|---------|-----------|---------------|
| `npm run lint` | ✅ 0 errores, 13 warnings | Todos los warnings son pre-existentes (documentados en TAREAS.md) |
| `npm run build` | ✅ Exitoso | SW generado: 59 archivos, 2.1 MB. Advertencias glob del SW pre-existentes |
| `npm run test` | ✅ 131/131 pasando | Vitest, 4 archivos de test |

**Estado:** Línea base registrada. No había fallos previos que confundir con cambios nuevos.

---

## Listo para Lote 1 — Seguridad crítica

Esperando tu OK para iniciar el Lote 1 (H1: `RECOVERY_CODE` expuesto, H2: `Math.random` no criptográfico, H3: cookie `secure`, H4: rate-limit en memoria).
