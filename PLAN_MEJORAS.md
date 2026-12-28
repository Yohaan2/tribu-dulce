# Plan de mejoras: Tribu Dulce

Auditoría del 26/12/2026 sobre el commit `8a9209b`. No se modificó código, base de datos, `.env` ni producción.

**Actualizado con tus respuestas** (sección G): solo Android, sin página pública, Supabase se retira y las deudas viejas conservan su precio.

**Cómo se verificó.** Leí el código y compilé una copia aislada, sin tu `.env` y sin base de datos. La abrí en Edge con pantalla de 390×844 y respuestas de API ficticias.

- **Reproducido**: lo vi fallar en el navegador.
- **Confirmado**: se ve en el código o en la configuración, pero no lo ejecuté contra una base de datos real.
- **Probable**: falta verificarlo; se indica cómo.

---

## Mapa del proyecto

| Pieza | Qué hay |
|---|---|
| Tipo de app | Herramienta interna de ventas y cobros. No hay catálogo ni pedidos públicos. La única pantalla sin sesión es `/login` |
| Rutas | `/dashboard`, `/sales`, `/sales-history`, `/debts`, `/clients`, `/products`, `/predictions`, `/calendar`, `/audit`, `/users`, `/settings`, `/login` |
| Roles | SUPERADMIN, ADMIN y EMPLOYEE (vendedor: solo ve sus ventas y deudas) |
| Flujos principales | Registrar venta, cobrar una deuda, consultar el historial, crear un cliente |
| API | 25 archivos de ruta en `src/app/api`: auth, clients, products, sales, debts, exchange-rate, dashboard, predictions, audit, users |
| Sesión | JWT de 8 h guardado dos veces: cookie httpOnly (la lee el middleware) y `localStorage` (la usa la API) |
| Estado | React Query para datos (staleTime de 5 min) y Zustand para sesión y carrito, ambos solo en memoria |
| PWA | `next-pwa` 5.6.0 con configuración por defecto, `manifest.ts` y build con Webpack |

---

## A. Resumen

**Estado general.** La base es razonable: el build y TypeScript pasan, los permisos por rol se comprueban en el servidor y la venta se crea en una transacción. Los problemas graves están en la confiabilidad: la app a veces muestra o guarda datos equivocados sin avisar. Además, la parte PWA hoy no funciona.

**Los 5 problemas más importantes:**

1. **La PWA no tiene service worker.** Se genera el archivo, pero ninguna página lo activa. Sin internet la app no abre. Activarlo tal como está sería peor: guardaría deudas y clientes 24 h en el teléfono sin separar usuarios.
2. **La app puede mostrar o guardar montos falsos.** Al subir un precio, sube también las deudas viejas, cuando deberían conservar el suyo. Si falla la tasa de cambio, usa 40 Bs/$ sin avisar y permite guardar la venta. Si falla la consulta de deudas, dice «¡Todo al día!».
3. **Cerrar sesión sin conexión deja la app en blanco.** Recargar no lo arregla. Dura hasta que vence la cookie (8 h).
4. **Se pueden duplicar ventas y pagos.** Si la conexión se corta después de guardar y se reintenta, el servidor registra otra vez.
5. **El servidor está expuesto y no hay respaldos.** Next.js 16.2.6 tiene vulnerabilidades críticas publicadas, Docker publica el puerto de la base de datos en todas las interfaces y, si el VPS falla, se pierde todo.

---

## Estado: implementado en la rama `mejoras/plan-completo`

Las cinco fases están en código. El resto de este documento es la auditoría original, con las cifras y líneas de antes de los cambios.

| Métrica (local, móvil, caché vacía) | Antes | Ahora | Meta |
|---|---|---|---|
| Rendimiento `/login` · `/dashboard` · `/sales` | 91 · 80 · 81 | 98 · 87 · 87 | 95 · 90 · 90 |
| Bloqueo del hilo (TBT), mismas pantallas | 386 · 808 · 802 ms | 165 · 457 · 487 ms | 200 · 300 · 300 ms |
| Accesibilidad, mismas pantallas | 92 · 86 · 83 | 100 · 100 · 100 | 95 |
| JS inicial (gzip) `/login` · `/sales` · `/dashboard` | 205 · 231 · 333 KB | 159 · 176 · 170 KB | 150 · 180 · 200 KB |
| Lint | 117 errores, 113 avisos | 0 | 0 errores |
| `npm audit` en producción | con avisos críticos | 0 | 0 críticos o altos |
| Tests | ninguno | 34 | dinero y permisos |

Con 20.000 ventas ficticias, los índices bajan el dashboard de 1.960 a 20 ms y Clientes de 758 a 6 ms.

**No alcanzan la meta:** rendimiento y TBT de `/dashboard` y `/sales`, y el JS de `/login`. Lo que queda es sobre todo React y Next.

**Cambios respecto al plan:**

- 2.1: la página sin conexión es `public/offline.html`, sin dependencias de la app, en vez de una ruta de Next.
- 2.2: no se usa `deploymentId`. Con dos compilaciones seguidas, la app abierta avisó y siguió navegando sin él.
- 1.5: se retiró `recharts`. El gráfico son siete barras hechas con CSS.
- 5.2: también se retiró `tailwind-merge`.
- 0.1: por ahora no hay copia fuera del VPS, por decisión tuya.

**Falta verificar fuera de este equipo:** imagen Docker, respaldo en el VPS, túnel SSH de DBeaver, puerto 5432 desde internet, teléfono Android real, TalkBack y la vista previa en WhatsApp.

---

## B. Métricas actuales y metas

Medido en local: Lighthouse móvil, mediana de 3 corridas, caché vacía.

| Métrica | Actual | Meta |
|---|---|---|
| Rendimiento `/login` | 91 | ≥ 95 |
| Rendimiento `/dashboard` | 80 | ≥ 90 |
| Rendimiento `/sales` | 81 | ≥ 90 |
| Bloqueo del hilo (TBT) `/login` · `/dashboard` · `/sales` | 386 · 808 · 802 ms | < 200 · 300 · 300 ms |
| CLS `/sales` | 0 con caché vacía; **0,539** con caché caliente | < 0,1 siempre |
| Accesibilidad `/login` · `/dashboard` · `/sales` | 92 · 86 · 83 | ≥ 95 |
| JS inicial (gzip) `/login` · `/sales` · `/dashboard` | 205 · 231 · 333 KB | < 150 · 180 · 200 KB |
| JS descargado tras el prefetch, cualquier pantalla interna | 388 KB | < 230 KB |
| Precarga prevista del service worker | 93 archivos, 4,63 MB | < 1,5 MB |
| Respuesta de `/api/sales` con 1.000 ventas ficticias | 1,2 MB sin comprimir | < 50 KB por página |
| Lint | 117 errores, 113 avisos | 0 errores |
| `npm audit` | 2 críticas, 15 altas, 11 moderadas | 0 críticas o altas en producción |
| Tests | No existen | Cubrir dinero y permisos |

**Límites de estas cifras:**

- Son optimistas: el servidor era local y la API respondía en 150 ms.
- Lighthouse dio un LCP cercano a 0,9 s en las tres pantallas. No lo uso como referencia, porque las internas envían HTML vacío y dependen de la API.
- No medí INP, la base de datos ni un teléfono real.
- Para medir producción: `npx lighthouse https://tribu-dulce.shop/login --view` (usa perfil móvil por defecto).
- Para medir INP y arranque real: Chrome en Android conectado por USB, `chrome://inspect`, pestaña Performance.

---

## C. Hallazgos

**Esfuerzo:** S = pocas líneas en 1 a 3 archivos. M = varios archivos o una migración. L = cambio transversal.

| ID | Área | Problema | Evidencia | Estado | Impacto | Esf. | Riesgo |
|---|---|---|---|---|---|---|---|
| H01 | Datos | Si falla la tasa se usa 40 Bs/$ sin avisar y se puede guardar la venta. Con la tasa caída, $2 se mostró como Bs. 80 | `src/stores/sales.store.ts:34`, `src/app/sales/page.tsx:334`, `src/app/debts/page.tsx:41`, `src/app/sales-history/page.tsx:55`, `src/services/exchange-rate.service.ts:36` | Reproducido | Crítico | S | Bajo |
| H02 | Datos | Los errores de carga se muestran como «sin datos». Deudas dice «¡Todo al día!»; el dashboard cae a $0,00 | `src/app/debts/page.tsx:25,338`, `src/app/dashboard/page.tsx:58,68`, `src/app/sales-history/page.tsx:44,369` | Reproducido en deudas; confirmado en el resto | Crítico | S | Bajo |
| H03 | Sesión | Si falla la petición de logout, se borra `localStorage` pero queda la cookie. El middleware y la app se contradicen y la pantalla queda en blanco | `src/lib/auth/index.ts:90`, `src/middleware.ts:56`, `src/components/layout/MainLayout.tsx:28` | Reproducido | Crítico | S | Medio |
| H04 | Datos | Los pagos no usan transacción, bloqueo ni clave de idempotencia. Un reintento o dos cobros a la vez pueden duplicar el abono. Las ventas tampoco se protegen contra reintentos | `src/services/payments.service.ts:50-126`, `src/app/api/sales/route.ts:33` | Confirmado | Crítico | M | Medio |
| H05 | Venta | El buscador de clientes trae **una** coincidencia parcial, sin orden definido, y la selecciona sola. Buscar «Mar» puede elegir a la persona equivocada | `src/app/sales/page.tsx:131-133`, `src/lib/db/postgres.ts:381` | Confirmado | Alto | S | Bajo |
| H06 | Venta | La fecha se fija al abrir la pantalla y no se renueva. Si la app queda abierta hasta el día siguiente, la venta sale con fecha de ayer | `src/app/sales/page.tsx:49,106,113` | Confirmado | Alto | S | Bajo |
| H07 | Datos | Las deudas viejas se recalculan con el precio **actual**, contrario a tu regla. Afecta a Deudas, Dashboard y al cobro: si algo pasó de $10 a $12 y pagan $10, la venta sigue debiendo $2. Clientes sí usa el precio original, por eso las cifras no coinciden. Además, cobrar o vender no refresca Clientes | `src/lib/db/postgres.ts:611,766,784,903` (commit `75bc30d`, 14/09/2026), `src/hooks/useDebts.ts:33`, `src/hooks/useSales.ts:83` | Confirmado | Crítico | S | Bajo |
| H08 | Datos | Editar una venta lee el resultado fuera de su transacción: responde y audita los valores **anteriores** | `src/lib/db/postgres.ts:739`, `src/app/api/sales/[id]/route.ts:74-81` | Confirmado | Alto | S | Bajo |
| H09 | API | El servidor acepta del navegador precio, totales, tasa implícita y fecha, también si los envía un vendedor. La pantalla de venta le deja elegir fecha. Al editar, los productos no se validan | `src/app/api/sales/route.ts:33`, `src/schemas/sale.schema.ts:3-18`, `src/app/api/sales/[id]/route.ts:56-72`, `src/app/sales/page.tsx:174` | Confirmado | Alto | M | Medio |
| H10 | Datos | Pasar una venta a «Pendiente» borra sus abonos. La confirmación no lo menciona | `src/lib/db/postgres.ts:705-707`, `src/app/sales-history/page.tsx:828` | Confirmado | Alto | S | Bajo |
| H11 | Seguridad | Next 16.2.6 tiene avisos críticos, entre ellos ejecución remota en el optimizador de imágenes. También hay avisos en `zod` y `typeorm` | `package.json:22,31,32` | Versión confirmada; explotación aquí probable, no probada | Crítico | M | Medio |
| H12 | Seguridad | PostgreSQL se publica en `0.0.0.0:5432` en el compose de producción | `docker-compose.yml:9-10` | Configuración confirmada; acceso externo probable. Verificar desde fuera: `nc -vz tribu-dulce.shop 5432` | Crítico | S | Bajo |
| H13 | Seguridad | El límite de intentos de login usa todo `X-Forwarded-For`, que el cliente puede variar. El secreto JWT tiene un valor de respaldo escrito en el código | `src/app/api/auth/login/route.ts:49`, `nginx/nginx.conf:90`, `src/lib/auth/jwt.ts:3`, `src/lib/auth/jwt-edge.ts:3` | Confirmado | Alto | S | Bajo |
| H14 | PWA | El service worker nunca se registra: `next-pwa` inyecta el registro en `main.js`, que App Router no carga. Resultado: 0 registros, 0 cachés, sin apertura offline | `next.config.ts:4-9`, `node_modules/next-pwa/index.js` (bloque `entries['main.js']`) | Reproducido | Crítico | M | Medio |
| H15 | PWA | La configuración generada cachearía `/api/*` privado 24 h sin separar usuarios y precargaría 2,24 MB de imágenes sin uso. Hoy está inactiva | `node_modules/next-pwa/cache.js:129-143`, `public/images/` | Confirmado (riesgo latente) | Crítico si se activa | M | Medio |
| H16 | PWA | No hay página offline, aviso de versión nueva, ayuda para instalar ni pantallas de error propias. Tras un deploy, una pestaña vieja puede pedir archivos que ya no existen | No existen `error.tsx`, `global-error.tsx` ni `not-found.tsx`; `next.config.ts` sin `deploymentId` | Ausencias confirmadas; fallo tras deploy probable | Alto | M | Bajo |
| H17 | PWA | Lo escrito se pierde: el carrito desaparece al recargar. Al vencer la sesión se guarda la ruta de retorno, pero el login no la usa | `src/stores/sales.store.ts:30`, `src/lib/api.ts:26`, `src/app/login/page.tsx:56` | Carrito reproducido; retorno confirmado | Alto | S | Bajo |
| H18 | Móvil | Los campos de monto no piden teclado decimal, y `pb-safe` no existe en el CSS generado. El zoom al enfocar campos es de iOS y no te afecta | `src/components/layout/BottomNavigation.tsx:34`, `src/app/sales/page.tsx:321`, `src/app/debts/page.tsx:771` | Confirmado | Bajo | S | Bajo |
| H19 | Rendimiento | La app queda en blanco hasta que responde `/api/auth/me`. Luego vacía la caché y repite consultas: en Ventas, Deudas y Clientes se pidieron dos veces | `src/components/layout/MainLayout.tsx:33`, `src/app/providers.tsx:25-28` | Reproducido | Alto | S | Medio |
| H20 | Rendimiento | `/api/sales` devuelve todo el historial sin paginar, incluso al abrir «Registrar venta», que no lo usa. Con 1.000 ventas, Historial pintó 3.015 controles | `src/app/sales/page.tsx:19`, `src/hooks/useSales.ts:76`, `src/lib/db/postgres.ts:555-569` | Reproducido con datos ficticios | Alto | M | Medio |
| H21 | Rendimiento | Recharts (106 KB) se descarga también en Ventas por el prefetch. Supabase (unos 63 KB) va en todas las pantallas aunque se use Postgres. Una fuente TTF de 139 KB se usa solo para el logo | `src/app/dashboard/page.tsx:19-27`, `src/lib/auth/index.ts:2`, `src/components/layout/Sidebar.tsx:26` | Reproducido | Medio | S | Bajo |
| H22 | Backend | Faltan índices en ventas, productos vendidos y pagos. Dashboard carga todas las ventas cada 30 s, Clientes carga todas las de cada cliente y Previsiones hace una consulta por previsión | `src/migrations/1782507006094-InitialSchema.ts`, `src/lib/db/postgres.ts:329,911,1262-1267`, `src/hooks/useDashboard.ts:30` | Confirmado; costo real sin medir | Medio | M | Medio |
| H23 | Backend | La consulta externa de la tasa no tiene tiempo límite. Si ese servicio se cuelga, también se cuelga la tasa en la app | `src/services/exchange-rate.service.ts:47` | Confirmado | Medio | S | Bajo |
| H24 | UX | En Deudas, la vista por defecto (lista) no permite cobrar. Hay que descubrir la vista de tarjetas | `src/app/debts/page.tsx:31,418,434-485,726` | Confirmado | Alto | S | Bajo |
| H25 | UX | En Ventas, con 12 productos el carrito queda a 1.528 px, casi dos pantallas abajo. La barra fija y el menú ocupan 210 de 844 px. Los botones +/− miden 24 px | `src/app/sales/page.tsx:215,266,275,357` | Reproducido | Alto | M | Bajo |
| H26 | UX | Hay controles que no hacen nada («Forgot Password», «Remember me», «Filtrar»), textos en inglés y 18 `alert`/`confirm` nativos | `src/app/login/page.tsx:156-197`, `src/app/sales-history/page.tsx:337` | Confirmado | Medio | S | Bajo |
| H27 | Accesibilidad | El gris de los textos secundarios tiene contraste 2,63 (mínimo 4,5). Hay etiquetas sin asociar a su campo y modales sin rol ni control de foco | `src/app/dashboard/page.tsx:107`, `src/app/debts/page.tsx:738,768`, `src/app/clients/page.tsx:273,297` | Contraste medido; resto confirmado | Medio | M | Bajo |
| H28 | SEO | Robots permite indexar una herramienta privada. La imagen para compartir se declara de 1200×630, pero mide 2000×2000 | `src/app/robots.ts:7`, `src/app/layout.tsx:46-53` | Confirmado | Bajo | S | Bajo |
| H29 | Privacidad | Los datos de pago de una persona están escritos en el JavaScript, que se descarga sin iniciar sesión | `src/app/debts/page.tsx:644,646` | Reproducido (HTTP 200 sin sesión) | Medio | S | Bajo |
| H30 | Operación | No hay respaldos de la base. Un fallo del VPS o un borrado accidental pierde ventas y deudas | Confirmado por ti; no hay nada en el repositorio | Confirmado | Crítico | S | Bajo |

### Lo que está bien y no conviene cambiar

- Los permisos se verifican en el servidor y se consulta el usuario en cada petición, así que desactivar a alguien surte efecto enseguida (`src/lib/auth/withAuth.ts:37-47`).
- Crear una venta usa una transacción completa (`src/lib/db/postgres.ts:618`).
- Los botones de guardar se desactivan mientras envían, lo que evita el doble toque normal.
- `output: 'standalone'`, imagen Docker sin root, HTTPS, HTTP/2, gzip y cabeceras de seguridad básicas.
- `sw.js` se sirve con `max-age=0`: Nginx no necesita una regla especial.
- El icono de la app: el dibujo principal cabe en la zona segura de Android.
- TypeScript compila sin errores.

---

## D. Plan por fases

Dentro de cada fase, las tareas van por impacto dividido entre esfuerzo. **Salvo que se indique otra cosa, cada tarea se revierte con `git revert` de su commit y un nuevo deploy.**

### Fase 0: bugs críticos y seguridad

**Orden:** 0.1 → 0.2 → 0.3 → 0.4 → 0.5 → 0.6 → 0.7 → 0.8 → 0.9 → 0.10 → 0.11. El respaldo va primero porque protege todo lo demás. Supabase se retira antes de tocar los pagos para no mantener dos versiones.

**0.1 Respaldos automáticos** (H30)
- Cambiar: script `backup.sh`, similar a `renew.sh`, que corre cada noche con cron. Guarda una copia comprimida, conserva 14 días y falla de forma visible si la copia sale vacía. Una segunda copia sale del VPS, por ejemplo a Google Drive con `rclone`.
- Archivos: `backup.sh` nuevo, `.gitignore`. Dependencias: que tú instales el cron en el VPS y elijas el destino externo.
- Aceptación: hay una copia diaria fuera del VPS y **una restauración probada** en una base temporal. Probar: `pg_restore` en local y comparar el número de ventas.
- Cuidado: la copia contiene clientes, deudas y contraseñas cifradas. Permisos 600 y nunca en Git.

**0.2 Cerrar el puerto de la base de datos** (H12)
- Cambiar: publicar `127.0.0.1:5432:5432` en vez de `5432:5432`. Deja de verse desde internet y tú sigues entrando con DBeaver por túnel SSH.
- Archivos: `docker-compose.yml`. Dependencias: configurar antes DBeaver: pestaña **SSH**, activar «Use SSH Tunnel» con la IP, usuario y clave del VPS; en **Main**, host `127.0.0.1` y puerto `5432`.
- Aceptación: la app funciona, DBeaver conecta por SSH y el puerto no responde desde internet.
- Probar: `docker compose config` y luego `nc -vz tribu-dulce.shop 5432` desde otra red. Revertir: restaurar `ports`.
- Después: cambiar la contraseña de la base, porque el puerto pudo estar expuesto.

**0.3 Las deudas conservan su precio** (H07)
- Cambiar: usar siempre el precio guardado en la venta en Deudas, Dashboard y cobro. Refrescar Clientes tras vender o cobrar.
- Archivos: `lib/db/postgres.ts`, `useDebts.ts`, `useSales.ts`, `useProducts.ts`. Dependencias: ninguna.
- Los precios originales siguen guardados, así que no hay que migrar datos. Las deudas que hoy se ven infladas bajarán a su monto real.
- Aceptación: tras cambiar un precio, Clientes, Deudas y Dashboard mantienen la cifra anterior. Probar: test con un cambio de precio.
- Revisar cobros ya hechos: esta consulta de solo lectura lista ventas pagadas cuyo cobro no coincide con su total. También puede mostrar ventas marcadas como pagadas a mano, que no registran pago.

```sql
SELECT s.id, c.name, s.created_at, s.total_usd, COALESCE(SUM(p.amount_usd), 0) AS cobrado
FROM sales s JOIN clients c ON c.id = s.client_id
LEFT JOIN payments p ON p.sale_id = s.id
WHERE s.status = 'PAID'
GROUP BY s.id, c.name
HAVING ABS(COALESCE(SUM(p.amount_usd), 0) - s.total_usd) > 0.01
ORDER BY s.created_at DESC;
```

**0.4 No inventar la tasa ni ocultar errores** (H01, H02, H23)
- Cambiar: quitar el 40 por defecto. Sin tasa, bloquear «Guardar venta» y explicar por qué. Mostrar «No pudimos cargar» con «Reintentar» en vez de estados vacíos. Límite de 5 s a la consulta externa.
- Archivos: `sales.store.ts`, `sales/page.tsx`, `debts/page.tsx`, `sales-history/page.tsx`, `dashboard/page.tsx`, `clients/page.tsx`, `products/page.tsx`, `exchange-rate.service.ts`.
- Dependencias: ninguna.
- Aceptación: con la API caída, ninguna pantalla muestra $0,00, «Todo al día» ni 40 Bs.
- Probar: bloquear cada endpoint en DevTools.

**0.5 Arreglar la pantalla en blanco** (H03)
- Cambiar: que logout borre la cookie aunque el token no sea válido. Si hay cookie pero no `localStorage`, recuperar la sesión con `/api/auth/me` usando la cookie. Si no hay red, avisar y no cerrar a medias.
- Archivos: `lib/auth/index.ts`, `lib/auth/withAuth.ts`, `api/auth/logout/route.ts`, `MainLayout.tsx`.
- Dependencias: si la API acepta la cookie, exigir mismo origen en las peticiones que escriben.
- Aceptación: ninguna combinación de cookie y `localStorage` deja la pantalla vacía.
- Probar: cerrar sesión con la petición bloqueada y recargar.

**0.6 Actualizar dependencias vulnerables** (H11)
- Cambiar: Next y `eslint-config-next` a 16.5.3 (última estable al auditar), `zod` ≥ 4.6.6 y `typeorm` ≥ 1.1.0. No usar `npm audit fix --force`: propone bajar `next-pwa` a la 2.0.2.
- Archivos: `package.json`, `package-lock.json`.
- Dependencias: leer la guía de actualización de Next antes de tocar código.
- Aceptación: build correcto y sin avisos críticos o altos en dependencias de producción, salvo los de `next-pwa`, que se resuelven en 2.1.
- Probar: `npm run build`, `npm audit --omit=dev` y recorrido manual.

**0.7 Retirar Supabase**
- Cambiar: borrar el adaptador (925 líneas), sus clientes, las ramas en login, middleware y sesión, y las dos dependencias npm. Quita unos 63 KB de cada pantalla.
- Archivos: `lib/db/supabase.ts`, `lib/db/index.ts`, `lib/supabase/`, `lib/auth/index.ts`, `middleware.ts`, `login/page.tsx`, `api/auth/login/route.ts`, `docker-compose.yml`, `supabase_schema.sql`, `package.json`.
- Dependencias: ninguna. Tú borras después las claves de tu `.env` y cierras el proyecto en Supabase, si aún existe.
- Aceptación: build correcto y ninguna referencia a Supabase en `src`. Probar: login, logout y una venta.

**0.8 Evitar ventas y pagos duplicados** (H04)
- Cambiar: clave única por intento, creada en el teléfono y guardada con índice único. El pago completo va en una transacción con bloqueo de las ventas del cliente. Rechazar pagos de $0.
- Archivos: `payments.service.ts`, `lib/db/postgres.ts`, `lib/db/interface.ts`, los esquemas, los hooks y una migración nueva.
- Dependencias: 0.1 y 0.7.
- Aceptación: enviar dos veces la misma petición crea un solo registro; dos cobros simultáneos no superan la deuda.
- Probar: test con una base local. Revertir: `npm run migration:revert` y luego el código.

**0.9 Corregir edición, fecha y búsqueda** (H05, H06, H08, H10)
- Cambiar: leer la venta editada dentro de la transacción. Mostrar una lista de coincidencias y no elegir sola. Usar la hora de guardado, salvo que se elija otra fecha. Avisar cuántos abonos se borrarán.
- Archivos: `lib/db/postgres.ts`, `sales/page.tsx`, `select-input.tsx`, `sales-history/page.tsx`.
- Dependencias: ninguna.
- Aceptación: la auditoría registra el valor nuevo; buscar «Mar» muestra todas las coincidencias; una venta hecha tras medianoche lleva la fecha correcta.
- Probar: tests de edición y prueba manual cambiando la hora del equipo.

**0.10 Validar montos en el servidor** (H09)
- Cambiar: calcular totales con productos y tasa de la base. Si quien vende es vendedor, ignorar precio y fecha enviados y ocultarle el campo de fecha; el admin sí puede cambiarlos. Validar los productos al editar y que el abono sea menor al total.
- Archivos: `sale.schema.ts`, `api/sales/route.ts`, `api/sales/[id]/route.ts`, `lib/db/postgres.ts`, `sales/page.tsx`.
- Dependencias: 0.4.
- Aceptación: un vendedor que altere precio, total o fecha desde el navegador no cambia lo guardado; una cantidad negativa devuelve 400.
- Probar: tests de API.

**0.11 Reforzar el login** (H13)
- Cambiar: usar `X-Real-IP`, que Nginx ya envía. No arrancar en producción sin `JWT_SECRET`.
- Archivos: `api/auth/login/route.ts`, `jwt.ts`, `jwt-edge.ts`.
- Dependencias: comprobar que el VPS tiene `JWT_SECRET`.
- Aceptación: al sexto fallo responde 429 aunque cambie `X-Forwarded-For`.
- Probar: `curl` local a través de Nginx.

### Fase 1: mejoras rápidas de alto impacto

**1.1 Cobrar desde la vista de lista** (H24)
- Cambiar: botón «Registrar pago» en el detalle. Archivos: `debts/page.tsx`. Dependencias: 0.8.
- Aceptación: cobrar en 3 toques desde Deudas, sin cambiar de vista. Probar: como ADMIN y como vendedor, que no debe ver el botón.

**1.2 No perder lo escrito** (H17)
- Cambiar: guardar el carrito con `persist` de Zustand (ya incluido), separado por usuario. Volver a la pantalla anterior tras el login, aceptando solo rutas internas.
- Archivos: `sales.store.ts`, `sales/page.tsx`, `login/page.tsx`. Dependencias: ninguna.
- Aceptación: el carrito sobrevive a recargar y a una sesión vencida, y no aparece a otro usuario. Probar: recargar, cambiar de usuario.

**1.3 Arranque más rápido** (H19)
- Cambiar: mostrar la estructura de la app con el usuario guardado mientras se valida. Vaciar la caché solo cuando cambia de un usuario a otro.
- Archivos: `MainLayout.tsx`, `providers.tsx`, `auth.store.ts`. Dependencias: 0.5.
- Aceptación: cada endpoint se pide una vez y no hay pantalla blanca. Probar: pestaña Red con 4G simulado.

**1.4 No descargar el historial al vender** (H20, parte 1)
- Cambiar: separar `useCreateSale` de `useSales`. Archivos: `useSales.ts`, `sales/page.tsx`. Dependencias: ninguna.
- Aceptación: `/sales` no llama a `GET /api/sales`. Probar: pestaña Red.

**1.5 Reducir JavaScript** (H21)
- Cambiar: cargar recharts con `next/dynamic`. Convertir la fuente a WOFF2 con las letras necesarias.
- Archivos: `dashboard/page.tsx`, `Sidebar.tsx`. Dependencias: 0.7.
- Aceptación: `/sales` < 180 KB y sin recharts. Probar: comparar el build.

**1.6 Teclado de montos** (H18)
- Cambiar: `inputMode="decimal"` en montos y `tel` en teléfonos. Archivos: `sales/page.tsx`, `debts/page.tsx`, `clients/page.tsx`, `products/page.tsx`. Dependencias: ninguna.
- Aceptación: Android abre el teclado numérico con decimales. Probar: teléfono real.

**1.7 Sacar los datos de pago del código** (H29)
- Cambiar: leerlos de un endpoint con sesión, alimentado por variables de entorno del servidor. Archivos: `debts/page.tsx`, endpoint nuevo. Dependencias: que tú agregues las variables al VPS.
- Aceptación: no aparecen en `.next/static`. Probar: buscar en el build.

### Fase 2: PWA y rendimiento

**2.1 Reemplazar `next-pwa`** (H14, H15)

| Opción | A favor | En contra |
|---|---|---|
| Serwist | Precarga automática; mantenido (9.6.0, noviembre 2026) | Dos dependencias nuevas; más configuración |
| **Service worker propio (recomendado)** | Unas 80 líneas, sin dependencias; funciona con Turbopack; control total de qué no se guarda | Hay que mantener las reglas a mano |

`next-pwa` no se publica desde agosto de 2022. Recomiendo el propio porque solo hace falta guardar archivos estáticos y una página offline. Si más adelante quieres ventas offline con sincronización, conviene Serwist.

| Recurso | Regla |
|---|---|
| `/_next/static/*` | Caché primero: el nombre cambia con cada versión |
| Iconos y logo | Mostrar la copia y actualizar detrás |
| Pantallas (HTML) | Siempre red; si falla, página offline |
| `/api/*` y datos de navegación (RSC) | **Nunca se guardan** |

- Archivos: `public/sw.js` (quitarlo de `.gitignore`), registro en `providers.tsx`, `offline/page.tsx`, `next.config.ts`, `package.json`; borrar `public/images/` y los SVG de plantilla.
- Dependencias: 0.5 y 0.6.
- Aceptación: hay 1 registro; sin red aparece la página offline; no hay ninguna URL `/api/` en caché; al cerrar sesión no quedan datos.
- Probar: DevTools → Application, y modo avión en un teléfono.
- **Revertir:** quitar el archivo no basta. Hay que publicar un `sw.js` que borre las cachés y se desregistre. Se prepara antes de activar.

**2.2 Avisar de versiones nuevas** (H16)
- Cambiar: barra «Hay una versión nueva · Actualizar», sin recargar durante una venta. Agregar `deploymentId`, `error.tsx`, `global-error.tsx` y `not-found.tsx`.
- Archivos: `next.config.ts`, `Dockerfile`, `providers.tsx`, páginas de error. Dependencias: 2.1.
- Aceptación: tras un deploy, una app abierta muestra el aviso y no falla. Probar: dos builds locales seguidos.

**2.3 Sin conexión, con reglas claras**
- Cambiar: aviso «Sin conexión». Conservar el carrito y permitir reintentar con la misma clave de 0.8. No registrar ventas offline en esta etapa.
- Archivos: `lib/api.ts`, `MainLayout.tsx`, `sales/page.tsx`. Dependencias: 0.8, 1.2, 2.1.
- Aceptación: cortar la red al guardar conserva el carrito y no duplica. Probar: cortar la red antes y después de que el servidor responda.

**2.4 Instalación** (H16)
- Cambiar: botón «Instalar». En el manifest: `id`, `start_url: '/dashboard'`, accesos directos a Venta y Deudas, capturas y un solo color de tema (hoy hay dos: `manifest.ts:12` y `layout.tsx:12`).
- Archivos: `manifest.ts`, `layout.tsx`, `settings/page.tsx`. Dependencias: ninguna.
- Aceptación: DevTools no muestra errores de manifest. Probar: instalar en Android.

**2.5 Paginar ventas y aligerar consultas** (H20 parte 2, H22)
- Cambiar: paginar Historial con filtros en el servidor. Calendario pide solo su mes. Calcular Top clientes y saldos en SQL. Agregar índices en `sales(created_at)`, `sales(client_id)`, `sales(created_by, created_at)`, `sales(status)`, `sale_items(sale_id)` y `payments(sale_id)`.
- Archivos: `lib/db/postgres.ts`, `interface.ts`, `api/sales/route.ts`, `useSales.ts`, `sales-history/page.tsx`, `calendar/page.tsx`, migración nueva.
- Dependencias: 0.1 y 0.3.
- Aceptación: `/api/sales` < 50 KB por página; mismos totales que antes. Probar: `EXPLAIN ANALYZE` en una copia local. Revertir: `migration:revert`.

### Fase 3: UI/UX

**3.1 Rediseñar Registrar venta** (H25)
- Cambiar: cantidades en la misma tarjeta del producto y resumen en un panel inferior. Ver sección E. Archivos: `sales/page.tsx`. Dependencias: 0.9, 1.2.
- Aceptación: venta de 2 productos sin desplazarse para revisar; botones ≥ 44 px. Probar: con una mano en un teléfono de 390 px.

**3.2 Quitar controles falsos y unificar mensajes** (H26)
- Cambiar: eliminar lo que no funciona, traducir el login y reemplazar `alert`/`confirm` por avisos propios. «Deshacer» solo donde sea seguro; borrar una venta sigue pidiendo confirmación.
- Archivos: `login/page.tsx`, `sales-history/page.tsx`, componentes `toast` y `confirm-dialog`. Dependencias: ninguna.
- Aceptación: todo botón visible hace algo; 0 `alert` nativos. Probar: recorrido manual y búsqueda en el código.

**3.3 Accesibilidad y componentes comunes** (H27)
- Cambiar: gris secundario más oscuro, texto mínimo de 12 px, etiquetas asociadas y un modal compartido con `<dialog>`. Reunir los marrones repetidos (`#5C2320`, `#541919`, `#7A2F2B`) en variables.
- Archivos: `globals.css`, `components/ui`, páginas con modales. Dependencias: 3.2.
- Aceptación: accesibilidad ≥ 95; se puede usar con teclado. Probar: Lighthouse y TalkBack.

### Fase 4: SEO

**4.1 No indexar la herramienta interna** (H28)
- Cambiar: `robots: { index: false }` en la metadata, sin bloquear el rastreo para que Google pueda leer la orden. Quitar palabras clave genéricas. Crear una imagen real de 1200×630.
- Archivos: `layout.tsx`, `robots.ts`, `public/`. Dependencias: ninguna.
- Aceptación: `/login` incluye `noindex` y el enlace se ve bien en WhatsApp. Probar: `curl -s URL/login | grep robots` y enviarse el enlace.

Sitemap, productos, datos estructurados y SEO local **no aplican hoy**: no hay contenido público.

### Fase 5: deuda técnica opcional

**5.1 Tests y CI:** dinero, permisos y sesión. Aceptación: corren en cada push. Conviene empezar por los tests de 0.8 y 0.10.

**5.2 Limpieza:** `passport.ts`, `ProtectedRoute.tsx` y `react-hook-form` no se usan; quitar 4 `console.log`; bajar los errores de lint por módulo; pasar de `middleware` a `proxy`, que Next 16 recomienda. Aceptación: build igual y lint sin errores.

---

## E. Cambios de UI: antes y después

**Registrar venta**

```
ANTES                              DESPUÉS
┌───────────────────────────┐      ┌───────────────────────────┐
│ ☰ Registrar   $/Bs 250 AD │      │ ← Nueva venta   Bs 250/$  │
│ Cliente  [Seleccionar  v] │      │ [Buscar cliente...    ]   │
│ Fecha    [26/12/2026    ] │      │ Hoy · Cambiar fecha       │
│ Torta           $2   [+]  │      │ Torta     $2  [−] 1 [+]   │
│ Galletas        $3   [+]  │      │ Galletas  $3        [+]   │
│ ... 12 productos ...      │      │ Brownie   $4  [−] 2 [+]   │
│ (2 pantallas más abajo)   │      │                           │
│ Resumen, cantidades, pago │      │                           │
├───────────────────────────┤      ├───────────────────────────┤
│ TOTAL $9    [Guardar]     │      │ 3 prod. · $10   [Revisar] │
└───────────────────────────┘      └───────────────────────────┘
                                   «Revisar» abre: productos,
                                   Pagado/Pendiente/Abono, Guardar
```

**Deudas**

```
ANTES: detalle desde la lista      DESPUÉS
┌───────────────────────────┐      ┌───────────────────────────┐
│ Ana Pérez         $18,00  │      │ Ana Pérez         $18,00  │
│ Productos, abonos         │      │ Productos, abonos         │
│ WhatsApp                  │      │ [WhatsApp]                │
│ [    Cerrar detalles    ] │      │ [   Registrar pago      ] │
└───────────────────────────┘      └───────────────────────────┘

ANTES: API caída                   DESPUÉS
┌───────────────────────────┐      ┌───────────────────────────┐
│       ¡Todo al día!       │      │ No pudimos cargar deudas  │
│  No hay cuentas pendientes│      │ [ Reintentar ]            │
└───────────────────────────┘      └───────────────────────────┘
```

**Historial**

```
ANTES                              DESPUÉS
┌───────────────────────────┐      ┌───────────────────────────┐
│ [+ Nueva Venta] [Filtrar] │      │ [Buscar...]               │
│ (Filtrar no hace nada)    │      │ Todas Pendientes Pagadas  │
│ Ana  $12  Pend [o][/][x]  │      │ Ana · 14:30   $12  Pend > │
│                       (+) │      │ Luis · 11:30  $8  Pagado >│
│ carga todo el historial   │      │ [ Cargar más ]        (+) │
└───────────────────────────┘      └───────────────────────────┘
                                   Tocar abre el detalle;
                                   editar y borrar van dentro
```

**Inicio y login**

```
ANTES                              DESPUÉS
Arranque: pantalla blanca          Estructura y siluetas al instante
Login: «Password», «Forgot         Login: todo en español, sin
Password», «Remember me»           controles que no funcionan
Tras entrar: siempre Dashboard     Tras entrar: donde estabas
```

---

## F. Qué NO recomiendo hacer

- **Activar el service worker actual con una línea.** Resolvería H14 y crearía H15: datos privados guardados en el teléfono.
- **Registrar ventas offline ahora.** Implica conflictos de precios, tasa y duplicados. Primero deben estar 0.8 y 2.3.
- **Ejecutar `npm audit fix --force`.** Instala un `next-pwa` de otra época.
- **Reescribir con Server Components.** Son pantallas privadas e interactivas; las mejoras puntuales dan casi todo el beneficio.
- **Agregar Redis, varias instancias o una CDN.** Una instancia no lo necesita.
- **Agregar una librería de componentes.** Bastan 3 o 4 componentes propios.
- **Hacer SEO de productos o SEO local** mientras no haya páginas públicas.

---

## G. Decisiones y supuestos

| Tema | Tu respuesta | Efecto en el plan |
|---|---|---|
| Teléfonos | Solo Android | Se eliminan los ajustes para iPhone |
| Uso | Administración, sin página pública | SEO queda en una sola tarea |
| Base de datos | Solo tú, a veces, con DBeaver | Puerto cerrado a internet y túnel SSH (0.2) |
| Precio nuevo, deuda vieja | Conserva el precio viejo | El código hace lo contrario; pasa a Fase 0 (0.3) |
| Vendedor | No cambia precio ni fecha; el admin sí | Se aplica en el servidor (0.10) |
| Supabase | Ya no se usa | Se retira (0.7) |
| Respaldos | No hay | Primera tarea (0.1) |

**Pendiente de decidir:** a dónde enviar la copia externa de los respaldos (Google Drive es lo más simple).

**Supuestos:**

- La URL es `https://tribu-dulce.shop`, tomada de Nginx. No la visité.
- Es un sistema de gestión que se usa sobre todo como administrador; se conserva el rol de vendedor.
- Producción usa Postgres, como indica `docker-compose.yml`.
- Sin quejas concretas, prioricé perder dinero o datos, luego quedarse sin acceso y después la velocidad.

**Sin verificar:** duplicados con una base real, tiempos de consultas, si hubo cobros con precio inflado, estado del VPS y versión desplegada. Leí el adaptador de Supabase solo por lint y no revisé a fondo las pantallas de Previsiones, Auditoría y Usuarios.
