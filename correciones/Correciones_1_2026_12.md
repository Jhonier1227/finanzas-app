# Correcciones — 1/2026 (mes de diciembre 2026)

> Rama de trabajo: `diseño-mejoras` (confirmada con `git status`, árbol limpio).
> **Sin commit ni push** — se espera confirmación del usuario antes de continuar.

## Tareas Lote 1: Datos que no se muestran ✅ COMPLETADAS

| Tarea | Estado | Descripción |
|---|---|---|
| **1.1** Ajustar tipos cliente `salariesApi.list` y `housingApi.list` a arreglos | ✅ COMPLETADO | `src/lib/api/client.ts`: `salariesApi.list` y `housingApi.list` ahora retornan `SalaryDto[]` y `HousingPaymentDto[]` en lugar de `PaginatedResponse`. |
| **1.2** Corregir `finance-store.ts` (sueldo del mes y sugerido) | ✅ COMPLETADO | salaries/housing son arreglos puros; expenses aún usa `.data` (endpoint `/api/expenses` sí es paginado). Lógica segura: `Array.isArray(exp) ? exp : exp?.data ?? []`. |
| **1.3** Historial: corregir `Cannot read properties of undefined (reading 'find')` | ✅ COMPLETADO | `src/components/historial.tsx`: salaries/expenses reciben arreglos directos; `buildRows` usa `salaries.find()` sobre arreglo, no sobre `.data`. |
| **1.4** Vivienda: corregir "No se pudo cargar la vivienda" | ✅ COMPLETADO | `src/components/vivienda.tsx`: `paymentsResult.data` → `paymentsResult` (arreglo directo). |

**Salidas verificadas (Lote 1):**
- `npx tsc --noEmit`: exit 0, sin errores
- `npm test -- --run`: 5 archivos, 141 tests passing
- `npm run build`: éxito (advertencias preexistentes de Workbox globs, no fallan build)

**Problemas resueltos en este lote:**
1. ✅ El sueldo desaparece al refrescar — arreglado al tipar salaries/housing como arreglos puros y quitar `.data` en consumidores.
2. ✅ Historial: `Cannot read properties of undefined (reading 'find')` — arreglado al pasar arreglos directos a `buildRows`.
3. ✅ Vivienda: "No se pudo cargar la vivienda" — arreglado al quitar `.data` de `paymentsResult`.
4. ⏳ Gastos — pendiente de verificar en navegador (Lote 2).

---

## Lote 2: Persistencia de gastos (pendiente)

### 2.1 Gastos que no aparecen — verificar en navegador

**Pendiente:** Crear un gasto y confirmar que queda en la base de datos. Luego refresca, cierra sesión e ingresa de nuevo.

- Si falla, revisar en este orden:
  - Respuesta del POST (un 403 indica token CSRF vencido)
  - Si quedó solo en IndexedDB
  - El mes seleccionado
- Si la causa está en las tareas 4, 5 o 6 de `instrucciones-correccion-finanzas-app.md`, aplicarlas.

---

## Lote 3: Preparación para el servidor (sin desplegar)

### 3.1 Base de datos
- [ ] Definir una sola ruta absoluta fuera de la carpeta de la app (`deploy/DEPLOY.md` menciona rutas distintas)
- [ ] Documentar que se usa `prisma migrate deploy`, nunca `migrate reset`

### 3.2 Acceso
- [ ] Confirmar acceso por HTTPS: en producción las cookies son `secure` y por HTTP falla el inicio de sesión

---

# Cierre
- [x] `npx tsc --noEmit` sin errores
- [x] `npm test -- --run` en verde (141/141)
- [x] `npm run build` exitoso
- [ ] Sueldo, gastos, Historial y Vivienda funcionan tras refrescar y reingresar (pendiente verificación navegador Lote 2)
