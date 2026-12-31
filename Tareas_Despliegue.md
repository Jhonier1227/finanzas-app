# Tareas de Despliegue — finanzas-app (rama `diseño-mejoras`)

> Checklist para dejar la app lista para actualizar el servidor sin perder datos, con el diseño cargando y con una guía de despliegue paso a paso.

---

## Cómo gestionar este archivo
- Un lote a la vez; al terminar, espera confirmación.
- Marca `[x]` solo con evidencia real y agrega `✅ COMPLETADO` o `⛔ BLOQUEADO` (con motivo).
- No te conectes al servidor ni ejecutes nada en él: esos comandos los corre el usuario.
- Nunca `migrate reset` ni `db push` sobre datos reales. Sin commit ni push sin permiso.

---

## Datos del servidor (confirmados)
- **Base real:** `/home/stiven/finanzas-app-data/finanzas.db`
- `/home/stiven/finanzas-data/db.sqlite` no tiene registros propios: se conserva como respaldo, sin borrarla
- Copias de ambas en `/home/stiven/finanzas-backups/antes-de-actualizar/`
- `finanzas.db` tiene `_prisma_migrations` vacía; su esquema parece corresponder a `init`, `user_profile`, `housing` y `housing_documents`. Faltan `recovery_code` y `add_data_policy`
- El servicio falla porque `server.js` quedó en `finanzas-app/deploy-dist/`
- Node en el servidor: v22.23.5

---

## Lote 1: Verificaciones
- [x] `npm ci` sin ERESOLVE ni `--legacy-peer-deps` ✅ COMPLETADO
- [x] Eliminar `fix_vivienda.js` tras confirmar que no se usa ✅ COMPLETADO
- [x] Corregir lint en `policy-consent-dialog.tsx` (`any` → eslint-disable) ✅ COMPLETADO
- [x] Corregir lint en `vivienda.tsx` (`Date.now()` → contador con useRef) ✅ COMPLETADO
- [x] Sacar de git `public/sw.js`, `workbox-*.js` y sus `.map`, y agregarlos a `.gitignore` ✅ COMPLETADO
- [x] `tsc --noEmit`, `npm run lint`, `npm test -- --run` y `npm run package:deploy` sin errores ✅ COMPLETADO

### Resumen Lote 1
**Archivos modificados:**
- `package.json`: `@types/node` actualizado a `^22` (resuelve ERESOLVE con vitest 5.1.1)
- `package-lock.json`: actualizado
- `src/components/policy-consent-dialog.tsx`: añadido `eslint-disable` para `as any` en zodResolver
- `src/components/vivienda.tsx`: `Date.now()` → contador con `useRef` (evita warning de React)
- `.gitignore`: añadidos `/public/sw.js`, `/public/sw.js.map`, `/public/workbox-*.js`, `/public/workbox-*.js.map`
- Eliminado `fix_vivienda.js` (script temporal ya no necesario)
- `package-lock.json` actualizado

**Verificación:**
- `npm install` sin ERESOLVE ✅
- `npx tsc --noEmit` → 0 errores ✅
- `npm run lint` → 0 errores (solo warnings preexistentes) ✅
- `npm test -- --run` → 151/151 tests passing ✅
- `npm run package:deploy` → build exitoso, genera `deploy-dist/` ✅

---

## Lote 2: Paquete, diseño y sesión
- [ ] `package-deploy.mjs` no debe incluir ninguna base (`*.db`, `*.sqlite`) ni `.env`; hoy copia `prisma/dev.db`
- [ ] Acceso solo por HTTPS con `tailscale serve`; por HTTP el CSP actual deja la página sin diseño
- [ ] El service worker no guarda en caché `/api/*`
- [ ] `finanzas.service`: agregar `EnvironmentFile=/home/stiven/finanzas-config/app.env`
- [ ] `backup-db.sh`: usar `finanzas-app-data/finanzas.db` y fallar si el archivo no existe
- [ ] `DeletionLog`: quitar la relación en cascada con una migración nueva, con prueba
- [ ] Probar `deploy-dist` en local: `/login` con estilos y CSS en 200

---

## Lote 3: Reescribir `deploy/DEPLOY.md`
Una sola guía, sin secciones duplicadas. Cada paso indica dónde se ejecuta (PC o servidor), el comando exacto, el resultado esperado y qué hacer si falla.

- [ ] 0. Requisitos: versiones de Node, `sqlite3`, `rsync`, Tailscale
- [ ] 1. Detener el servicio y descargar las copias de respaldo al PC
- [ ] 2. Compilar y verificar en el PC desde `main` actualizado
- [ ] 3. Crear `~/finanzas-app-new` vacía; subir el CONTENIDO de `deploy-dist/` a su raíz y `deploy/` a `deploy/`; comprobar que existe `server.js`
- [ ] 4. Crear `~/finanzas-config/app.env` (`chmod 600`) con `DATABASE_URL` hacia `finanzas.db`, `SESSION_COOKIE_SECURE="true"` y las demás variables actuales
- [ ] 5. Ensayo en una COPIA: comparar el esquema con las 4 migraciones; `migrate resolve --applied` para cada una; `migrate deploy`; `migrate status`; comparar conteos antes y después
- [ ] 6. Respaldo nuevo de la base real con `.backup` y `PRAGMA integrity_check`
- [ ] 7. Repetir en la base real el paso 5, solo si el ensayo salió bien
- [ ] 8. Cambiar carpetas, conservando la anterior con fecha y hora
- [ ] 9. Instalar el `.service`, `daemon-reload` e iniciar
- [ ] 10. Configurar `tailscale serve --bg 3000`
- [ ] 11. Verificar: servicio, logs, estilos, login, sueldos, gastos, pagos, fotos y política
- [ ] 12. Programar y probar la copia de seguridad y su restauración
- [ ] Rollback: detener, restaurar app, base y `.service` anteriores, iniciar

---

## Lote 4: Ensayo y entrega
- [ ] Probar en local la secuencia de migración con una base simulada (esquema de 4 migraciones, sin historial)
- [ ] Indicar qué pasos no se pudieron probar
- [ ] Pedir permiso para commit y push, para revisar antes de fusionar con `main`

---

## Verificaciones actuales (Estado Lote 1)
| Comando | Resultado |
|---------|-----------|
| `npm install` | ✅ Sin ERESOLVE (actualizado `@types/node` a `^22`) |
| `npx tsc --noEmit` | ✅ 0 errores |
| `npm run lint` | ✅ 0 errores (solo warnings preexistentes) |
| `npm test -- --run` | ✅ 151/151 tests passing |
| `npm run package:deploy` | ✅ Build exitoso, genera `deploy-dist/` |

---

## Archivos modificados en Lote 1
| Archivo | Cambio |
|---------|--------|
| `package.json` | `@types/node`: `^20` → `^22` (resuelve ERESOLVE con vitest 5.1.1) |
| `src/components/policy-consent-dialog.tsx` | Añadido `eslint-disable` para `as any` en `zodResolver` |
| `src/components/vivienda.tsx` | `Date.now()` → contador con `useRef` (evita warning React) |
| `.gitignore` | Añadidos `/public/sw.js`, `/public/sw.js.map`, `/public/workbox-*.js`, `/public/workbox-*.js.map` |
| `fix_vivienda.js` | Eliminado (script temporal ya no necesario) |
| `package-lock.json` | Actualizado |
| `public/sw.js`, `public/sw.js.map`, `public/workbox-*.js`, `public/workbox-*.js.map` | Eliminados de git (agregados a `.gitignore`) |

---

## Próximos pasos (Lote 2)
Continuar con:
1. Verificar `package-deploy.mjs` no incluya `*.db`, `*.sqlite` ni `.env`
2. Configurar `tailscale serve` para HTTPS
3. Ajustar CSP para permitir estilos en HTTPS
4. Actualizar `finanzas.service` con `EnvironmentFile`
5. Mejorar `backup-db.sh`
6. Migración para quitar cascada en `DeletionLog`
7. Probar `deploy-dist` en local