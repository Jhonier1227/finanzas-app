# ADR 003: Chart Library Decision (Recharts vs uPlot vs Chart.js)

## Status
**Accepted** — 2025-11-25

## Context
La aplicación necesita gráficos interactivos para:
- PieChart: Distribución de gastos por categoría (Dashboard)
- BarChart: Realizado vs Planificado por categoría (Dashboard)
- LineChart: Ingreso vs Gastado por mes (Historial)

Opciones evaluadas:
1. **Recharts** (actual) - ~40KB gz, React nativo, buena DX, animaciones nativas
2. **uPlot** - ~3KB gz, canvas, muy rápido, API más baja nivel
3. **Chart.js** - ~11KB gz, canvas, popular, buena documentación
4. **Victory Native** - ~15KB, React nativo, pero menos mantenido

## Decision
**Mantener Recharts**

## Rationale
| Factor | Recharts | uPlot | Chart.js |
|--------|----------|-------|----------|
| **Bundle size** | ~40KB gz | ~3KB gz | ~11KB gz |
| **React integration** | Nativo (componentes) | Hooks personalizados | Wrapper necesario |
| **TypeScript** | Excelente | Bueno | Bueno |
| **Animaciones** | Nativas, declarativas | Manuales | Básicas |
| **Accesibilidad** | Buena (ARIA) | Manual | Media |
| **Mantenimiento** | Activo | Activo | Muy activo |
| **Curva aprendizaje** | Baja (React-like) | Media (canvas) | Media |

## Rationale
1. **Ya integrado** - Migración costosa sin beneficio crítico
2. **Bundle size aceptable** - 40KB gz es <5% del bundle total (~1MB)
3. **DX superior** - Componentes React declarativos, TypeScript first-class
4. **Funcionalidad completa** - Cubre todos los casos de uso actuales
5. **Mantenibilidad** - Equipo familiarizado, menos riesgo de bugs

## Consequences
- **Positivo**: Desarrollo rápido, menos bugs, mantenimiento sencillo
- **Negativo**: Bundle mayor que uPlot/Chart.js
- **Mitigación**: Code-splitting automático de Next.js + tree-shaking reduce impacto real

## Alternatives Considered
- **uPlot**: Solo si bundle size crítico o gráficos de alta frecuencia (ej. tiempo real)
- **Chart.js**: Si se necesita compatibilidad con código legacy no-React

## Related
- ADR 001: Prisma Version Lock
- ADR 002: Tailscale Funnel vs Cloudflare Tunnel
- ADR 004: Offline-first con IndexedDB

## Review Date
**2026-05-26** (6 meses)