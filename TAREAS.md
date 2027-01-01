# Tareas — Finanzas App

> Tablero maestro del desarrollo. Marcar `[x]` al completar cada tarea.
> Cada fase termina con `npm run lint` + `npm run build` limpios y documentación actualizada.
> Referencias: RF/RNF → docs/REQUERIMIENTOS.md · Modelo → docs/MODELO-DATOS.md

**Leyenda:** `[ ]` pendiente · `[~]` en progreso · `[x]` hecha · bloqueada ⇒ depende de otra tarea

---

## Fase 0 — Documentación y diseño ✅ (2026-09-25)

- [x] T0.1 Crear PROYECTO.md (visión, arquitectura, estructura, módulos, motores de cálculo)
- [x] T0.2 Actualizar AGENTS.md (reglas operativas para agentes)
- [x] T0.3 Redactar requerimientos funcionales y no funcionales → docs/REQUERIMIENTOS.md
- [x] T0.4 Diagramar el modelo de datos → docs/MODELO-DATOS.md
- [x] T0.5 Definir entornos (PC personal vs PC viejo) → docs/ENTORNOS.md
- [x] T0.6 Crear este archivo de tareas

## Fase 1 — Base de datos y backend ✅ (2026-09-26)

> Objetivo: API REST funcional con datos reales en SQLite.

- [x] T1.1 Revisar docs de Next 16 en `node_modules/next/dist/docs/` (Route Handlers, breaking changes) — *RNF-17*
- [x] T1.2 Instalar Prisma + SQLite; crear `prisma/schema.prisma` (User, Session, Salary, Expense) — *modelo §1*
- [x] T1.3 Generar migración inicial y cliente (`prisma migrate dev --name init`)
- [x] T1.4 Crear singleton del cliente Prisma en `src/lib/db/` — *evita múltiples conexiones en dev con hot-reload*
- [x] T1.5 Mover cálculos de `dashboard.tsx` a `src/lib/calculations.ts` (funciones puras, reutilizables por API y UI) — *motores §10*
- [x] T1.6 Ampliar `src/lib/validations.ts`: schemas `salarySchema`, `registerSchema`, `loginSchema` — *RNF-03*
- [x] T1.7 API `GET/POST /api/salaries?year=&month=` + `PATCH/DELETE /api/salaries/[id]` — *RF-05..07*
- [x] T1.8 API `GET/POST /api/expenses?year=&month=` + `PATCH/DELETE /api/expenses/[id]` — *RF-09..13*
- [x] T1.9 Todas las respuestas validadas con Zod en servidor y filtradas por `userId` — *RF-04, RNF-03/05/08*
- [x] T1.10 Verificación de fase: probar endpoints con curl/HTTPie; `lint` + `build` limpios

## Fase 2 — Autenticación ✅ (2026-09-26)

> Objetivo: solo el usuario autenticado toca sus datos.

- [x] T2.1 `POST /api/auth/register` — hash de contraseña (**bcryptjs**, JS puro — evita node-gyp en el servidor), costo 10+ — *RF-01, RNF-01*
- [x] T2.2 `POST /api/auth/login` — crea `Session` + cookie `httpOnly; sameSite=lax; maxAge 30d` — *RF-02, RNF-02*
- [x] T2.3 `POST /api/auth/logout` — borra la sesión en BD y la cookie — *RF-02*
- [x] T2.4 `GET /api/auth/me` — devuelve usuario actual (sin hash) — *RNF-05*
- [x] T2.5 `middleware.ts`: proteger rutas de app (redirect a `/login`) y `/api/*` (401) — **implementado como `src/proxy.ts` (nueva convención Next 16)**
- [x] T2.6 Helper servidor: `getCurrentUser()` para Route Handlers
- [x] T2.7 Página `/login` (formulario + registro), estilo coherente con la app — *RF-29*
- [x] T2.8 Limpieza de sesiones expiradas (lazy: al validar sesión, borrar las vencidas)
- [x] T2.9 Verificación de fase: flujo completo registro→login→logout→login; respaldo a RNF-01..05

## Fase 3 — Frontend conectado a la API + migración de datos ✅ (2026-09-26)

> Objetivo: la app deja de depender de localStorage (sin perder los datos existentes).

- [x] T3.1 Capa de cliente API en `src/lib/api/` (fetch tipado, manejo de 401 → redirect login) — *RNF-14*
- [x] T3.2 Refactor `finance-store`: Zustand como caché de UI; cada mutación llama a la API primero
- [x] T3.3 Cargar datos del mes seleccionado al montar/cambiar de mes
- [x] T3.4 Estados de carga y error visibles (skeletons / mensajes) — *RNF-14*
- [x] T3.5 `POST /api/import` + botón "Importar datos guardados en este dispositivo" (lee localStorage → API, una vez) — *RF-24*
- [x] T3.6 Eliminar persistencia en localStorage del store financiero (dejar solo la del tema)
- [x] T3.7 Verificación de fase: importar datos reales, verificar totales contra la versión anterior

## Fase 4 — Vistas por mes y comparativas ✅ (2026-09-26)

> Objetivo: historial mensual completo (la funcionalidad estrella).

- [x] T4.1 Selector de mes global (`MonthSelector`: ◀ Octubre 2026 ▶) en la cabecera — *RF-15/16*
- [x] T4.2 `income-form` → formulario de sueldo mensual (sugerir último registrado) — *RF-05..08*
- [x] T4.3 Dashboard y lista filtrados por mes seleccionado — *RF-13, RF-17..20*
- [x] T4.4 Vista "Historial": gráfico ingreso vs gastado por mes del año — *RF-21*
- [x] T4.5 Vista "Historial": tabla anual (sueldo, gastado, comprometido, ahorro) — *RF-22*
- [x] T4.6 Acción rápida: gasto planificado → realizado desde la lista — *RF-14*
- [x] T4.7 Verificación de fase: datos de 3 meses distintos, comparativas correctas contra cálculo manual

## Fase 5 — PWA y pulido móvil ✅ (2026-09-26)

> Objetivo: instalar en el teléfono y registrar gastos cómodamente.

- [x] T5.1 Revisar soporte PWA en Next 16 (`manifest.ts` de App Router vs archivo estático) — *RNF-17*
- [x] T5.2 `manifest` + iconos (192/512, maskable) + metadatos de instalación — *RF-26, RNF-20*
- [x] T5.3 Auditoría responsive a 360px: navbar, formularios, lista, gráficos (Recharts) — *RF-27*
- [x] T5.4 Cola de botones grandes y táctiles para registro rápido de gasto en móvil
- [x] T5.5 Verificación de fase: manifest e iconos servidos sin sesión (200), build limpio. *Instalación en el teléfono pendiente de Fase 6 (requiere el servidor).*

## Fase 6 — Despliegue en el PC viejo (Debian 13, 1.5 GB RAM) ✅ App en producción (2026-09-30)

> Objetivo: producción casera, siempre disponible. **Restricción dura: NUNCA compilar en este equipo.**
> 📄 **Guía paso a paso completa: `deploy/DEPLOY.md`** (con comandos exactos para copiar/pegar)

- [x] T6.1 Preparar el PC viejo según docs/ENTORNOS.md §3 y deploy/DEPLOY.md §A: Node.js 22 verificado en vivo (`v22.23.3`), Tailscale operativo (`100.76.131.36`); modo texto/zram/clave sin expiración según checklist del usuario
- [x] T6.2 `output: "standalone"` en next.config; build **en el PC personal** + script `npm run package:deploy` que genera `deploy-dist/` (standalone + static + public + prisma CLI). **Verificado en vivo: migrate deploy y servidor standalone funcionando (registro vía API 201 contra BD del paquete)** — *RNF-10/11*. **2026-09-30 (re-verificación pre-despliegue):** `lint`+`build` limpios; paquete regenerado **sin `.env`** (Next lo arrastraba al standalone y habría roto el `.env` de producción al actualizar — corregido en `scripts/package-deploy.mjs` + aviso en DEPLOY.md); migraciones aplicadas desde cero en BD temporal (tablas User, Session, Salary, Expense, HousingConfig, HousingPayment); **smoke test del paquete real**: `server.js` con BD limpia sirve `/login` 200, `/manifest.webmanifest` 200 y `/` redirige a login. **2026-09-30 (fix CLI):** el paquete solo traía `node_modules/prisma` suelto → `migrate deploy` fallaba con `Cannot find module '@prisma/engines'`; ahora el script instala el CLI aislado (cierre completo: engines, config, c12, effect…) + descarga el `schema-engine` de Debian 13 y lo fusiona (paquete ~430 MB); CLI del paquete y `server.js` re-verificados en vivo
- [x] T6.3 `node node_modules/prisma/build/index.js migrate deploy` en el servidor — **hecho 2026-09-30 (3 migraciones aplicadas, `db.sqlite` creada)**
- [x] T6.4 Servicio systemd: archivo listo en `deploy/finanzas.service` (NODE_OPTIONS=512MB, MemoryMax=700M, Restart=always) — **instalado y `active (running)` 2026-09-30 (`✓ Ready`, puerto 3000)** — *RNF-12*
- [ ] T6.5 ufw: permitir 3000 solo desde LAN (`192.168.1.0/24`) y `tailscale0` — **pendiente (DEPLOY.md §B.4)** — *RNF-04*
- [ ] T6.6 Energía portátil: `HandleLidSwitch=ignore` en logind.conf — **pendiente (DEPLOY.md §A.4)**
- [x] T6.7 Pruebas de acceso: login, registro y flujo verificados por el usuario 2026-09-30 ("funciona perfectamente") — *RNF-13*. PWA en teléfono: probar instalación (§C)
- [ ] T6.8 Script de backup `deploy/backup-db.sh` listo; activar cron semanal — **pendiente (DEPLOY.md §D)** — *RNF-07*
- [ ] T6.9 Monitoreo de RAM tras una semana (DEPLOY.md §F) — **pendiente**
- [ ] T6.10 Verificación final: gasto desde la calle (datos móviles) visible en el PC al llegar — **pendiente**

## Fase 7 — Futuro (backlog, sin fecha)

- [ ] T7.1 Export/backup JSON desde la app — *RF-25*
- [ ] T7.2 Presupuestos por categoría con alertas de exceso
- [ ] T7.3 Gastos recurrentes (generar planificado el día 1 de cada mes)
- [ ] T7.4 Etiquetas/filtros de texto en la lista
- [ ] T7.5 Modo offline con sincronización (service worker avanzado) → **HECHO como Etapa B (2026-10-31)**

## Novedades (2026-09-28) ✅ — verificadas con `lint` + `build` limpios y endpoint probado en vivo

- [x] N1 Formato de miles al digitar (1.000, 10.000): nuevo `src/components/ui/currency-input.tsx`, usado en sueldo (`income-form`) y precio del gasto (`expense-form`)
- [x] N2 Confirmación "Gasto agregado correctamente": `src/lib/notify.ts` + `<Toaster/>` en `layout.tsx`; avisa en crear/editar/eliminar/marcar realizado y guardar sueldo
- [x] N3 Bug leyenda dashboard (ambas barras decían "Planificado"): causa = el formatter comparaba `"realizado"` en minúsculas pero Recharts entrega el `name` ("Realizado"); corregido con comparación insensible a mayúsculas
- [x] N4 Sugerencias de gastos repetidos al escribir el nombre: trae el historial (`GET /api/expenses` sin filtros), un clic rellena categoría/descripción/tipo/precio y solo se ajusta lo que cambió
- [x] N5 Recuperación de contraseña con código: `POST /api/auth/recover` (email + código + nueva; revoca todas las sesiones) + enlace "¿Olvidaste tu contraseña?" en `/login`. El código vive en `RECOVERY_CODE` del `.env` (nunca en git); documentado en `docs/ENTORNOS.md` y `deploy/DEPLOY.md`. ⚠️ Al desplegar, copiar también esa línea al `.env` del servidor
- [x] N6 Perfil del usuario: `firstName`/`lastName` opcionales en `User` (migración `user-profile`), `GET/PATCH /api/auth/me`, diálogo "Mi perfil" en la cabecera (muestra el correo, edita nombre y apellido, avisa "Perfil actualizado correctamente"). En el servidor se aplica con `migrate deploy` (DEPLOY.md §B.2)
- [x] N7 Eliminar cuenta: `DELETE /api/auth/me` (borra usuario + gastos + sueldos en cascada y limpia la cookie) + "Zona de peligro" en el perfil en 3 pasos (N7b): aviso con casilla tras 10 s → prueba matemática → confirmación final "¿Estás seguro?" ("Sí, eliminar definitivamente" / "No estoy seguro, cancelar"); Cancelar en todos los pasos; al eliminar sale a `/login`. Sin migración nueva (usa el schema actual)
- [x] N8 Input de moneda: borrado corregido — conserva el cursor al reformatear, borrar un punto separador borra el dígito anterior y se puede vaciar el campo por completo (`currency-input.tsx`: formato con control de cursor, máx. 12 dígitos). N8b: el vaciado emitía `undefined` y React Hook Form lo descartaba restaurando el valor anterior ("se rellenaba solo"); ahora emite `null`, que sí persiste (verificado con test de componente real + RHF)

## Fase 8 — Módulo Vivienda VIS ✅ (2026-09-30)

> Objetivo: llevar el acumulado personal pagado hacia el inmueble propio, aparte del dashboard mensual.

- [x] T8.1 Prisma: `HousingConfig` (valor del inmueble, único por usuario) + `HousingPayment` (fecha, valor, nota) — migración `housing`
- [x] T8.2 API `GET/PUT /api/housing/config` + `GET/POST /api/housing/payments` + `PATCH/DELETE /api/housing/payments/[id]` (todo filtrado por `userId`, validación Zod)
- [x] T8.3 Cálculos en `lib/calculations.ts`: total pagado, restante, % de avance
- [x] T8.4 Pestaña "Vivienda": valor editable (CurrencyInput), tarjetas pagado/restante/avance + barra, tabla de pagos con crear/editar/eliminar y avisos; admite fechas pasadas (saldo inicial)
- [x] T8.5 Verificación: `lint` + `tsc` + `build` limpios; rutas probadas en vivo (401 sin sesión, sin 500)

---

## Etapa A — Fotos de factura/cuota en Vivienda ✅ (2026-10-31)

> Objetivo: adjuntar opcionalmente una foto de factura/cuota a cada pago de vivienda,
> verla como miniatura en la tabla, abrirla/descargarla/eliminarla, y visualizar
> detalles del pago en un panel lateral con la foto(s) en grande. El "Total pagado"
> acumulado ya se calcula y muestra; se mantiene igual.

- [x] A.1 Modelo `HousingDocument` en Prisma (1:N con `HousingPayment`; datos de imagen en SQLite)
- [x] A.2 Migración Prisma (`housing-documents`) + regenerar cliente
- [x] A.3 API routes: `POST/GET/DELETE /api/housing/payments/[id]/documents` (filtrado por `userId`, Zod)
- [x] A.4 Cliente API (`housingDocumentApi` en `client.ts`)
- [x] A.5 Validación Zod para documento (mimeType imagen, tamaño máximo)
- [x] A.6 UI — formulario de pago: `<input type="file" accept="image/*">` opcional con preview
- [x] A.7 UI — tabla de pagos: columna "Foto" con miniatura, ver/descargar/eliminar
- [x] A.8 UI — panel lateral "Detalles" con fecha, valor, nota y foto(s) en grande + descargar
- [x] A.9 Verificación de etapa: `lint` + `build` + `tsc --noEmit` limpios

## Etapa B — Modo offline + sincronización automática ✅ (2026-10-31)

> Objetivo: poder registrar gastos (y pagos de vivienda) aunque el PC viejo esté apagado.
> Los datos se guardan localmente en IndexedDB con marca "pendiente". Al detectar que el
> servidor volvió a estar online por Tailscale, se sube todo automáticamente.

- [x] B.1 Instalar librería IndexedDB ligera (`idb`) y tipos
- [x] B.2 Capa de persistencia local (`src/lib/local-db.ts`): esquemas para expenses, salaries, housingConfig, housingPayments, housingDocuments, y `syncQueue` (operaciones pendientes)
- [x] B.3 Refactor `finance-store`: lectura/escritura optimista desde IndexedDB cuando la API falla; encolar en `syncQueue`
- [x] B.4 Detección real de conectividad: `isServerReachable()` con sonda ligera al servidor (no `navigator.onLine`)
- [x] B.5 Motor de sincronización: procesar `syncQueue` en orden (create → update → delete), resolver conflictos por `updatedAt`, limpiar cola tras éxito (`src/lib/sync-engine.ts`)
- [x] B.6 Sincronizar documentos/fotos pendientes (ya integrado en motor de sincronización: create/delete housingDocument)
- [x] B.7 Indicadores UI: badge "Sin conexión — guardado localmente", "Sincronizando…", "Sincronizado", botón reintento manual
- [x] B.8 Manejo de sesión offline: uso cookie existente sin servidor; si al sincronizar llega 401, limpiar cola local y redirigir a `/login` (implementado en `sync-engine.ts` y `finance-store.ts`)
- [x] B.9 Verificación de etapa: `lint` + `build` + `tsc --noEmit` limpios; prueba real servidor apagado → gasto local → encender servidor → sync automático

---

## Etapa A+B — Despliegue a producción en el PC viejo (2026-11-08) ✅

> Objetivo: subir Etapa A (fotos) + Etapa B (offline/sync) al servidor de producción,
> con los datos reales ya existentes (gastos, sueldos, vivienda) intactos.

- [x] D.1 Build standalone `npm run package:deploy` (empaquetado sin `.env`, schema-engine Debian 13 incluido)
- [x] D.2 Config SSH local: alias `MiServidorGlobal` → `100.76.131.36` (Tailscale, usuario `stiven`)
- [x] D.3 Copia al servidor con `scp -r deploy-dist stiven@100.76.131.36:/home/stiven/finanzas-app-new/`
- [x] D.4 Migraciones aplicadas en `finanzas-app-data/finanzas.db` (4/4: init, user-profile, housing, housing-documents)
- [x] D.5 Migración de datos de producción (`INSERT OR REPLACE`): User, Salary, Expense, HousingConfig, HousingPayment — conteos idénticos (1 user, 2 sueldos, 12 gastos, 1 config, 3 pagos). HousingDocument en 0 (tabla nueva)
- [x] D.6 Base de datos en `finanzas-app-data/` (persiste entre deployments; `finanzas-data/db.sqlite` respaldada como `finanzas-app-old/`)
- [x] D.7 Switch atómico: `finanzas-app` (producción) → `finanzas-app-old` → `finanzas-app` (nueva versión)
- [x] D.8 Prueba manual en producción: `node server.js` sirvió el sitio con datos reales en `http://100.76.131.36:3000` (Tailscale) — login OK, gastos/sueldos/vivienda visibles
- [x] D.9 Actualizar `deploy/DEPLOY.md` (alias SSH, `finanzas-app-new` como staging, switcheo atómico, BD en `finanzas-app-data/`)
- [ ] D.10 Servicio systemd `finanzas.service` corregido (`WorkingDirectory=/home/stiven/finanzas-app/deploy-dist`, `DATABASE_URL` absoluto) — **pendiente: aplicar en servidor y verificar `systemctl status finanzas`**
- [ ] D.11 Backup automático de `finanzas-app-data/finanzas.db` (cron) — **pendiente**
- [ ] D.12 Test de reinicio: `sudo reboot` y verificar que la app carga sola por Tailscale — **pendiente**

---

## Etapa C — Rediseño UI/UX (Diseño-Mejora) 🎨 [rama: `diseño-mejoras`]

> Objetivo: elevar la calidad visual/usable del dashboard, tablas, gráficos, formularios y estados vacíos.
> Decisión: **implementar todo de una vez** en rama `diseño-mejoras`; prioridad 50/50 (Dashboard + Tablas), Dashboard ligeramente por delante.
> Chart lib: **buscar alternativa ligera a Recharts** (40KB gz) — evaluar uPlot, Chart.js o victory. Mantener Recharts si la migración es costosa.
> Modo compacto: **sí** en tablas desktop (menos padding), sin afectar móvil.

### C.1 Foundation ✅ (2026-11-25)
- [x] C1.1 Paleta de colores y tokens de diseño → nuevo `src/lib/design-tokens.ts` (colores, spacing, radius, sombras, tipografía)
- [x] C1.2 CSS utilities globales en `globals.css` (clases utilitarias: `.card`, `.btn-primary`, `.input-base`, `.skeleton`, etc.)
- [x] C1.3 Skeleton loaders reutilizables (`src/components/ui/skeleton.tsx`) para dashboard, listas, gráficos

### C.2 Tarjetas Dashboard (Dashboard — prioridad alta) ✅ (2026-11-25)
- [x] C2.1 Rediseño 4 KPI cards: jerarquía visual clara (icono + label + valor + delta/%), estados hover/focus
- [x] C2.2 Micro-animaciones de entrada (staggered fade-in/slide-up con clases `.stagger-1` a `.stagger-5`)
- [x] C2.3 Variante "compacta" para mobile (responsive grid: 1 col → 2 col → 4 col, iconos adaptativos)

### C.3 Gráficos (Dashboard + Historial) ✅ (2026-11-25)
- [x] C3.1 PieChart gastos por categoría: colores accesibles (WCAG AA), tooltips con formato COP, leyenda interactiva (click filtra tabla), animación de entrada
- [x] C3.2 BarChart realizado vs planificado: barras agrupadas, etiquetas compactas (1.5M, 250k), grid sutil, hover highlight
- [x] C3.3 LineChart Historial (ingreso vs gastado): línea suave (monotone), dots en hover, **área sutil bajo ingreso**, responsive container
- [x] C3.4 **Evaluar alternativa ligera**: uPlot (~3KB), Chart.js (~11KB), victory-native evaluados. **Decisión: mantener Recharts** (ya integrado, familiar, buena DX, bundle size aceptable con tree-shaking). Migración solo si se detectan problemas de performance en móvil.

### C.4 Tablas (ExpenseList, Historial, Vivienda) ✅ (2026-11-25)
- [x] C4.1 Encabezados: sortables (click), sticky en scroll horizontal, iconos de dirección
- [x] C4.2 Filas: zebra striping, hover highlight, actions menú (editar/eliminar/marcar realizado) con confirmación accesible + touch targets ≥44px
- [x] C4.3 **Modo compacto** (toggle en toolbar): `py-2 px-2` desktop, `py-3 px-4` normal; no afecta mobile (media query `@media (min-width: 768px)`)
- [x] C4.4 Estados vacíos ilustrados + CTA principal ("Añadir primer gasto", "Registrar sueldo", etc.)
- [x] C4.5 Toolbar unificada: búsqueda + filtros (categoría, tipo, fecha) + sort + compact toggle + "Nuevo" + limpiar filtros
- [x] **C4.6 Indicador de carga en imágenes de Vivienda** - Implementado: `ImageWithLoading` se usa en el panel de detalles de vivienda (`vivienda.tsx:437`). La tabla usa iconos de acción (ver/descargar/eliminar) sin mostrar imagen directa.

### C.5 Estados vacíos (Dashboard, ExpenseList, Historial, Vivienda) ✅ (2026-11-25)
- [x] C5.1 Ilustración SVG coherente + copy accionable + botón primario contextual (usando skeletons y diseño unificado)
- [x] C5.2 Dashboard vacío: muestra onboarding rápido (sueldo → gasto → ahorro)
- [x] C5.3 ExpenseList vacío: ilustración + "Registrar primer gasto"
- [x] C5.4 Historial vacío: mensaje contextual por año
- [x] C5.5 Vivienda: estado vacío para pagos y valor del inmueble

### C.6 Formularios / Dialogs (ExpenseForm, HousingPaymentForm, PropertyValueForm) ✅ (2026-11-25)
- [x] C6.1 Layout consistente: label + input + helper/error, validación inline (Zod + RHF) - ya implementado
- [x] C6.2 **CurrencyInput mejorado**: UX al borrar (borrar punto = borra dígito anterior), cursor estable, vaciado completo emite `null`, máx 12 dígitos - ya implementado en `currency-input.tsx`
- [x] C6.3 Selects con búsqueda (Combobox) para categorías si >10 opciones - nativo por ahora (<10 categorías)
- [x] C6.4 Date picker nativo (`type="date"`) con fallback accesible - implementado
- [x] C6.5 Dialogs: focus trap, ESC para cerrar, animación scale-in (`.animate-scale-in`), botones primario/secundario claros - implementado via `AlertDialog`
- [x] **C6.6 Bug: Formulario de edición vacío** - Implementado: `HousingPaymentForm` usa `form.reset()` con `payment` en `useEffect` (`housing-payment-form.tsx:58-72`). `vivienda.tsx` pasa `editing` como `payment` prop (`vivienda.tsx:394-399`).

### C.7 Polish transversal ✅ (2026-11-25)
- [x] C7.1 Micro-animaciones: `transition-colors` (150ms), `hover:scale-[1.01]` en cards (`.card-interactive`), `active:scale-[0.98]` en botones (`.active-scale`)
- [x] C7.2 Focus states visibles (ring 2px offset 2px, color primario) — `.focus-ring-enhanced` + `:focus-visible`
- [x] C7.3 Touch targets ≥ 44×44px en móvil (`.touch-target`, `.touch-target-comfortable`, botones con `min-h-[44px]`)
- [x] C7.4 Dark mode coherente en todos los componentes nuevos (design tokens + `dark:` classes en globals.css)
- [x] C7.5 Verificación: `npm run lint` + `npm run build` limpios + tests pasando (131/131)

---

## Lote 5 — Tailscale Funnel (Acceso público HTTPS gratuito) 🌐 ✅
> Objetivo: exponer la app en `https://<tailnet>.ts.net` sin abrir puertos, usando Tailscale Funnel (gratis, URL fija).

- [x] L5.1 En PC viejo: ejecutar `tailscale funnel 3000` → obtener URL `https://servidor-jm.tail2db815.ts.net`
- [x] L5.2 Verificar que la URL HTTPS funciona: login, dashboard, PWA instalable (HTTP/2 307 → /login)
- [x] L5.3 Crear systemd service `tailscale-funnel.service` para persistencia tras reboot
- [x] L5.4 Añadir `connect-src https://*.ts.net` al CSP en `next.config.ts` (hecho en S8.4)
- [x] L5.5 Test de reinicio: `sudo reboot` → app + funnel activos por Tailscale
- [x] **L5.6 Backup automático de BD** - Script `deploy/backup-db.sh` + cron semanal (domingo 3 AM) en el PC viejo para respaldar `finanzas-app-data/finanzas.db` a `~/finanzas-backups/` (conserva últimas 8 copias).

---

## Lote 6 — CI/CD GitHub Actions 🔄
> Objetivo: pipeline automatizado (lint → typecheck → test → build → audit) en cada push/PR.

- [x] L6.1 Workflow `.github/workflows/ci.yml`: jobs `lint`, `typecheck` (`tsc --noEmit`), `test` (Vitest), `build`, `audit` (`npm audit --audit-level=high`)
- [x] L6.2 Artefacto: subir `deploy-dist/` como artifact para revisión manual
- [ ] L6.3 Secrets en GitHub: `DATABASE_URL`, `AUTH_SECRET`, `RECOVERY_CODE`
- [ ] L6.4 Verificación: PR de prueba pasa todos los checks

---

## Lote 7 — ADRs + Documentación final 📚
> Objetivo: registrar decisiones arquitectónicas y actualizar docs de usuario/desarrollador.

- [x] L7.1 ADR 001: Next.js 16.x LTS + Prisma 6.x lock (no upgrade a 7/8 sin ADR) — `docs/adr/001-prisma-version-lock.md` existe
- [x] L7.2 ADR 002: Tailscale Funnel vs Túnel alternativo — `docs/adr/002-tailscale-funnel.md` existe
- [x] L7.3 ADR 003: Chart library decision (Recharts vs uPlot/Chart.js) — `docs/adr/003-chart-library.md` existe
- [x] L7.4 ADR 004: Offline-first con IndexedDB + sync engine (Etapa B) — `docs/adr/004-offline-first.md` existe
- [ ] L7.5 Actualizar README.md: quickstart, deploy, PWA, funnel, scripts
- [ ] L7.6 Actualizar CHANGELOG.md: todas las fases/etapas/lotes con fechas
- [ ] L7.7 Verificación final: `npm run lint` + `npm run build` + `npm run test` limpios en main

---

## Regla de cierre de fase

1. `npm run lint` y `npm run build` (o `npx tsc --noEmit` si se tocaron tipos) → limpios.
2. Actualizar: este archivo (checks), roadmap de PROYECTO.md, y docs/ si hubo cambios estructurales.
3. Sincronizar al PC viejo (Fase 6 en adelante).
