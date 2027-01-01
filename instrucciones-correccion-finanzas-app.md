# Corrección de errores: finanzas-app (rama `diseño-mejoras`)

## Reglas
- Corrige una tarea a la vez, en este orden, con un commit por tarea.
- Cambios mínimos. No refactorices lo que no se pide ni actualices dependencias.
- En las tareas 1 a 5 escribe primero una prueba que falle, luego corrige.
- Al terminar cada tarea ejecuta `npx tsc --noEmit`, `npm test -- --run` y `npm run build`, y muestra la salida real. No des nada por resuelto sin ella.

## Tarea 0: error `next/headers` en `session.ts`
En el código publicado, `src/app/page.tsx` NO importa `session.ts`. El error puede venir de cambios locales sin commit o de la caché.
1. Muestra `git status` y `git diff`.
2. Borra `.next` y ejecuta `npm run dev`.
3. Si persiste, busca qué archivo de cliente importa `@/lib/auth/session`, directa o indirectamente. Ese código solo puede usarse en el servidor.

## Tarea 1: el registro responde 500 (`indexedDB is not defined`)
`src/app/api/auth/register/route.ts` llama a `clearLocalQueueOnAuthError()` en el servidor. El usuario se crea y luego falla, así que al reintentar sale 409.
- Quita la llamada y su import de la ruta.
- Limpia los datos locales en el cliente (`login-form.tsx`) tras un registro o login exitoso, ver tarea 3.
- Criterio: registrar responde 201 y entra a la app.

## Tarea 2: la limpieza local puede dañar IndexedDB
`src/lib/auth/client-clear-indexeddb.ts` abre la base en versión 1 con un `upgrade` vacío. Si la base no existe, la crea sin tablas y después todo falla con `NotFoundError: No objectStore named syncQueue`.
- Elimina ese archivo y `client-auth.ts`. Usa solo `getLocalDB()` de `local-db.ts`.
- Los navegadores ya dañados deben recuperarse: sube `DB_VERSION` a 2 y haz que `upgrade` cree solo las tablas que falten.

## Tarea 3: los datos de un usuario quedan para el siguiente
`removeSyncedItems()` solo borra lo ya sincronizado.
- En logout, registro y login de otra cuenta usa `clearAllLocalData()`.
- Si hay cambios pendientes al cerrar sesión, avisa antes de borrarlos.

## Tarea 4: los gastos offline no aparecen
`getLocalExpensesByMonth` busca la clave exacta `2026-12`, pero las fechas son `2026-12-10`.
- Usa un rango: `IDBKeyRange.bound(`${prefix}-01`, `${prefix}-31`)`.

## Tarea 5: operaciones que se reenvían siempre
En `sync-service.ts` solo se marcan como sincronizados los create/update de gastos y pagos de vivienda. Sueldos, configuración, documentos y borrados quedan en la cola.
- Marca cada operación exitosa por el `id` del elemento de la cola.

## Tarea 6: a las 24 horas fallan los guardados (403)
La cookie CSRF dura 24 h, la sesión 30 días, y el token solo se crea en login y registro.
- Iguala la duración a la de la sesión y crea el token en `GET /api/auth/me` si falta.
- En el store, un error 401 o 403 no debe tratarse como "sin conexión".

## Tarea 7: `npm ci` falla con ERESOLVE
Conflicto entre `@types/node@^20` y `vitest@5.1.1`. Propón el ajuste mínimo de versiones y espera aprobación.

## Revisar sin cambiar todavía
- El botón de cerrar sesión llama a `DELETE /api/auth/me`, que cierra las sesiones en todos los dispositivos y no valida CSRF. Existe `POST /api/auth/logout`.
- El CSP incluye `upgrade-insecure-requests`, que puede romper el acceso por HTTP a la IP de Tailscale.
