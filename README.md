# Agdata

Muestra en la web el último reporte de los vehículos en SmartWay Panel y lleva el inventario de insumos y repuestos. Mismo stack y estructura que saad: Vite + React 19 + Tailwind 4 + shadcn/ui en la web, Express 4 + Sequelize en el servidor (SQLite en desarrollo, PostgreSQL en producción), todo en TypeScript y en el mismo puerto.

## Puesta en marcha

```bash
npm install
cp .env.example .env   # y completar SMARTWAY_USERNAME y SMARTWAY_PASSWORD
npm run dev
```

La vista queda en http://localhost:3000/vehicles y pide iniciar sesión: usuario `admin`, contraseña `admin`.

## Comandos

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo (API + web en el mismo puerto) |
| `npm run build` | Build de producción en `dist/` |
| `npm start` | Servidor de producción (requiere `DATABASE_URL` de Postgres, `JWT_SECRET`, `SMARTWAY_USERNAME` y `SMARTWAY_PASSWORD`) |
| `npm run user -- set <usuario>` | Crea una cuenta o le cambia la contraseña |
| `npm run user -- delete <usuario>` | Elimina una cuenta |
| `npm run user -- list` | Muestra las cuentas |
| `npm run db:seed` | Reinicia la base local: **borra todos los datos** y carga admin / admin y el inventario de ejemplo (solo SQLite) |
| `npm run lint` | Chequeo de tipos |
| `npm test` | Tests |

## Estructura

```
server.ts          Punto de entrada: API + web
server/config.ts   Único lugar que lee el .env
server/db.ts       Conexión: SQLite o Postgres
server/models/     Tablas (smartway_reports, users, inventory_items, inventory_movements)
server/routes/     Rutas de la API: /api/auth, /api/smartway, /api/inventory, /api/health
server/services/   Lógica: smartway.ts consulta SmartWay y guarda la respuesta
                   smartwayLive.ts consulta cada 30 minutos y envía los datos en vivo
                   inventory.ts guarda ítems y movimientos de stock
                   seed.ts carga los datos iniciales
scripts/           Comandos: user.ts (cuentas), seed.ts (reinicia la base local)
shared/            Tipos compartidos por servidor y web
src/               Web en React: pages/, layouts/, components/, hooks/, lib/
test/              Tests
```

`GET /api/smartway` pide a SmartWay la lista de vehículos de la cuenta y el último reporte de todos, lo guarda en la base si cambió y lo devuelve. Si SmartWay no responde, devuelve el último guardado con `stale: true`.

## Datos en vivo

`/vehicles` se actualiza sola con Server-Sent Events. El servidor consulta SmartWay cada 30 minutos (reporte y fallas), haya uno o cien clientes, guarda la última foto en memoria y la envía a todos.

| Ruta | Qué hace |
| --- | --- |
| `GET /api/smartway/stream` | Conexión abierta (`EventSource`): envía la última foto al conectar, un aviso `updating` cuando empieza una consulta y cada foto nueva |
| `POST /api/smartway/refresh` | Botón Actualizar: consulta en el momento y envía el resultado a todos |

`EventSource` no puede enviar la cabecera `Authorization`, así que el stream usa una cookie `HttpOnly` limitada a esa ruta, que se crea y se renueva con la sesión.

**Hosting:** necesita un servidor siempre encendido y un solo proceso (VPS, contenedor, Railway, Render, Fly.io). No sirve en funciones serverless (Vercel, Netlify, Lambda): se apagan entre peticiones, cortan las conexiones largas y no comparten memoria, así que se pierden el reloj de las consultas, la foto y la lista de clientes conectados.

## Inventario

`/inventario` lista los insumos y repuestos. Cada ítem pertenece a un solo depósito: el mismo producto en dos depósitos son dos ítems.

El stock no se edita a mano: cambia con entradas y salidas, que quedan en el historial con fecha, usuario y detalle. Los movimientos no se editan ni se borran; un error se corrige con otro movimiento. Una salida mayor que el stock se rechaza.

| Ruta | Qué hace |
| --- | --- |
| `GET /api/inventory` | Todos los ítems con su stock |
| `POST /api/inventory` | Crea un ítem; `initialStock` queda como primera entrada |
| `PUT /api/inventory/:id` | Edita los datos del ítem, no el stock |
| `GET /api/inventory/:id/movements` | Historial, del más nuevo al más viejo |
| `POST /api/inventory/:id/movements` | Registra una entrada (`in`) o salida (`out`) y ajusta el stock |

Las reglas de los formularios, las unidades y las categorías sugeridas están en `shared/inventory.ts`.

## Datos iniciales (seed)

Al arrancar con una base sin cuentas, el servidor crea el usuario `admin`. En SQLite la contraseña es `admin`, solo para desarrollo y demo. En Postgres sale de `ADMIN_PASSWORD`; si falta, no se crea y hay que usar `npm run user`.

En SQLite, si el inventario está vacío, también carga insumos y repuestos de ejemplo con sus movimientos (`server/services/seedInventory.ts`). Si ya hay algún ítem no agrega nada. En Postgres (por ejemplo, en Render) solo se cargan con la variable de entorno `SEED_DEMO_INVENTORY=true`: hay que definirla y volver a desplegar. Los ítems no se pueden borrar desde la web, así que conviene usarla solo en una demo.

## Login

Solo quien tiene cuenta puede ver `/vehicles` y consultar `/api/smartway`. No hay registro abierto ni roles: las cuentas se crean desde la terminal con `npm run user`, que usa la misma base que el servidor (en producción, la de `DATABASE_URL`).

La sesión vence a los 7 días sin uso. Cambiar la contraseña, eliminar la cuenta o cerrar sesión invalida todas las sesiones de ese usuario. Tras 10 intentos fallidos seguidos, ese usuario espera 15 minutos.
