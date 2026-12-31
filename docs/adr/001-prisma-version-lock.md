# ADR 001: Prisma Version Lock (6.x)

## Status
**Accepted** — 2025-11-25

## Context
Prisma ORM es una dependencia crítica del proyecto Finanzas App. Actualmente usamos **Prisma 6.19.3** (última estable de la serie 6.x).

Prisma 7.x fue lanzada con **breaking changes** significativos:
- Requiere archivo de configuración obligatorio (`prisma.config.ts`)
- Introduce **Driver Adapters** como nueva abstracción obligatoria
- Cambios en el CLI y migraciones
- Cambios en el cliente generado

Prisma 8.x estaba en RC al momento de esta decisión.

## Decision
**Mantener Prisma en 6.x (6.19.x)** y **no actualizar a 7.x/8.x** hasta que:
1. Exista una razón técnica convincente (nueva feature crítica, security fix no backportable)
2. Se haya probado exhaustivamente la migración en entorno de staging
3. Se haya aprobado mediante ADR específico

## Rationale
| Factor | Evaluación |
|--------|------------|
| **Estabilidad** | Prisma 6.x es LTS probada en producción (PC viejo Debian 13, 1.5GB RAM) |
| **Riesgo migración** | Alto: breaking changes en CLI, config, drivers, cliente generado |
| **Entorno objetivo** | PC viejo (Debian 13, 1.5GB RAM, Node.js 22) — recursos limitados, cualquier breaking change puede romper el deploy |
| **Vulnerabilidades** | `npm audit` reporta 5 high en deps transitivas de Prisma 6.x (`deepmerge-ts`, `effect`). **Mitigación:** solo afectan build/dev, no runtime en producción. Aceptamos riesgo. |
| **Costo de migración** | Alto: requiere refactor de `package-deploy.mjs`, `DEPLOY.md`, scripts de migración, test completo en PC viejo |
| **Beneficio esperado** | Bajo: Prisma 7.x no aporta features críticas para nuestro caso de uso (CRUD simple, offline sync, SQLite) |

## Alternatives Considered
1. **Actualizar a 7.x ahora** — Rechazado: riesgo alto, beneficio bajo, rompe pipeline de deploy probado
2. **Actualizar a 8.x (RC)** — Rechazado: no estable
3. **Fork/parchear vulnerabilidades** — Rechazado: complejidad innecesaria para deps solo de build

## Consequences
- **Positivo:** Deploy estable, cero sorpresas en PC viejo, pipeline de deploy inalterado
- **Negativo:** `npm audit` seguirá reportando 5 high en deps de build (no runtime). Se acepta riesgo documentado.
- **Monitoreo:** Revisar cada 6 meses si Prisma 7.x/8.x se estabiliza y ofrece beneficios tangibles.

## Related
- ADR 002: Tailscale Funnel vs Cloudflare Tunnel
- ADR 003: Chart Library Decision (Recharts)
- ADR 004: Offline-first con IndexedDB + Sync Engine

## Review Date
**2026-05-25** (6 meses) — Reevaluar si Prisma 7.x/8.x se estabilizó y aporta valor.