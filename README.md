# Agdata

Administra las máquinas de la empresa, con los datos en vivo de SmartWay Panel, y lleva el inventario de insumos y repuestos. Mismo stack y estructura que saad: Vite + React 19 + Tailwind 4 + shadcn/ui en la web, Express 4 + Sequelize en el servidor (SQLite en desarrollo, PostgreSQL en producción), todo en TypeScript y en el mismo puerto.

## Puesta en marcha

```bash
npm install
cp .env.example .env   # y completar SMARTWAY_USERNAME y SMARTWAY_PASSWORD
npm run dev
```

La vista queda en http://localhost:3000/maquinas y pide iniciar sesión: usuario `admin`, contraseña `admin`. También hay tres operadores de ejemplo: `red` / `red123`, `green` / `green123` y `blue` / `blue123`.

## Comandos

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo (API + web en el mismo puerto) |
| `npm run build` | Build de producción en `dist/` |
| `npm start` | Servidor de producción (requiere `DATABASE_URL` de Postgres, `JWT_SECRET`, `SMARTWAY_USERNAME` y `SMARTWAY_PASSWORD`) |
| `npm run user -- set <usuario> [rol]` | Crea una cuenta (`operator` si no se indica el rol) o le cambia la contraseña |
| `npm run user -- role <usuario> <rol>` | Cambia el rol: `admin` u `operator` |
| `npm run user -- delete <usuario>` | Elimina una cuenta |
| `npm run user -- list` | Muestra las cuentas y sus roles |
| `npm run db:seed` | Reinicia la base local: **borra todos los datos** y carga los usuarios y el inventario de ejemplo (solo SQLite) |
| `npm run lint` | Chequeo de tipos |
| `npm test` | Tests |

## Estructura

```
server.ts          Punto de entrada: API + web
server/config.ts   Único lugar que lee el .env
server/db.ts       Conexión: SQLite o Postgres
server/models/     Tablas (smartway_reports, users, machines, machine_sources, machine_photos,
                   inventory_items, inventory_movements)
server/routes/     Rutas de la API: /api/auth, /api/smartway, /api/machines, /api/inventory, /api/health
server/services/   Lógica: smartway.ts consulta SmartWay y guarda la respuesta
                   smartwayLive.ts consulta cada 30 minutos y envía los datos en vivo
                   machines.ts guarda las máquinas, su foto y su vehículo de SmartWay
                   inventory.ts guarda ítems y movimientos de stock
                   seed.ts carga los datos iniciales
scripts/           Comandos: user.ts (cuentas), seed.ts (reinicia la base local)
shared/            Tipos compartidos por servidor y web
src/               Web en React: pages/, layouts/, components/, hooks/, lib/
test/              Tests
```

`GET /api/smartway` pide a SmartWay la lista de vehículos de la cuenta y el último reporte de todos, lo guarda en la base si cambió y lo devuelve. Si SmartWay no responde, devuelve el último guardado con `stale: true`.

## Datos en vivo

`/maquinas` se actualiza sola con Server-Sent Events. El servidor consulta SmartWay cada 30 minutos (reporte y fallas), haya uno o cien clientes, guarda la última foto en memoria y la envía a todos.

| Ruta | Qué hace |
| --- | --- |
| `GET /api/smartway/stream` | Conexión abierta (`EventSource`): envía la última foto al conectar, un aviso `updating` cuando empieza una consulta y cada foto nueva |
| `POST /api/smartway/refresh` | Botón Actualizar: consulta en el momento y envía el resultado a todos |

`EventSource` no puede enviar la cabecera `Authorization`, así que el stream usa una cookie `HttpOnly` limitada a esa ruta, que se crea y se renueva con la sesión.

**Hosting:** necesita un servidor siempre encendido y un solo proceso (VPS, contenedor, Railway, Render, Fly.io). No sirve en funciones serverless (Vercel, Netlify, Lambda): se apagan entre peticiones, cortan las conexiones largas y no comparten memoria, así que se pierden el reloj de las consultas, la foto y la lista de clientes conectados.

## Máquinas

`/maquinas` lista las máquinas de la empresa. "Máquina" es lo que se administra en Agdata (nombre, foto, tipo) y "vehículo", lo que informa SmartWay; se guardan por separado, así que SmartWay nunca pisa el nombre ni la foto.

Cada vehículo nuevo de SmartWay crea su máquina, y las demás se agregan a mano. Si una ya estaba cargada a mano, al editarla se le asigna el vehículo. Cada vehículo está en una sola máquina: si la que lo recibe ya tenía uno, se intercambian, y si queda suelto pasa a una máquina nueva. Eliminar una máquina la saca de los listados, conserva sus datos en la base y no deja que SmartWay la cree de nuevo.

La foto se achica en el navegador y se guarda en la base, porque el disco del hosting se pierde en cada despliegue.

| Ruta | Qué hace |
| --- | --- |
| `GET /api/machines` | Todas las máquinas con su vehículo |
| `GET /api/machines/vehicles` | Vehículos de SmartWay y qué máquina tiene cada uno (solo administradores) |
| `POST /api/machines`, `PUT` y `DELETE /api/machines/:id` | Alta, edición y borrado (solo administradores); `vehicleId` asigna el vehículo |
| `GET /api/machines/:id/movements` | Salidas para esa máquina y sus devoluciones |
| `GET /api/machines/:id/photo` | La foto |
| `PUT` y `DELETE /api/machines/:id/photo` | Sube la imagen como cuerpo de la petición, o la quita (solo administradores) |

Las reglas del formulario y los tipos están en `shared/machines.ts`. Para sumar otro sistema además de SmartWay, `machine_sources` admite un vínculo por sistema.

## Inventario

`/inventario` lista los insumos y repuestos. Cada ítem pertenece a un solo depósito: el mismo producto en dos depósitos son dos ítems.

El stock no se edita a mano: cambia con entradas y salidas, que quedan en el historial con fecha, usuario y detalle. La columna Usuario del listado, y su filtro, muestran quién hizo el último movimiento de cada ítem. Cada movimiento queda relacionado con la cuenta que lo registró: si cambia de nombre, el historial muestra el nuevo; si se elimina, conserva el que tenía. Los movimientos no se editan ni se borran sueltos; un error se corrige con otro movimiento.

Toda salida indica la máquina donde se usa o "Uso general". Una entrada puede indicar la máquina que devuelve lo que sobró. La ficha de cada máquina muestra su consumo por ítem (salidas menos devoluciones) y el historial. Si se eligió mal la máquina, se registra una devolución de esa máquina y una salida para la correcta. Los movimientos anteriores a que existieran las máquinas conservan su detalle y quedan sin máquina.

Una salida mayor que el stock se rechaza. Eliminar un ítem pide confirmación y lo saca del listado; en la base se conservan sus movimientos y quién lo eliminó.

| Ruta | Qué hace |
| --- | --- |
| `GET /api/inventory` | Todos los ítems con su stock |
| `POST /api/inventory` | Crea un ítem (solo administradores); `initialStock` queda como primera entrada |
| `PUT /api/inventory/:id` | Edita los datos del ítem, no el stock (solo administradores) |
| `DELETE /api/inventory/:id` | Saca el ítem del inventario (solo administradores); él y sus movimientos se conservan en la base |
| `GET /api/inventory/:id/movements` | Historial, del más nuevo al más viejo |
| `POST /api/inventory/:id/movements` | Registra una entrada (`in`) o salida (`out`) y ajusta el stock. `machineId` es la máquina; en una salida es obligatorio, y `null` significa uso general |

Las reglas de los formularios, las unidades y las categorías sugeridas están en `shared/inventory.ts`.

## Datos iniciales (seed)

Al arrancar con una base sin cuentas, el servidor crea el usuario `admin`. En SQLite la contraseña es `admin`, solo para desarrollo y demo. En Postgres sale de `ADMIN_PASSWORD`; si falta, no se crea y hay que usar `npm run user -- set admin admin`.

Si no hay ningún operador, también crea `red`, `green` y `blue`, con el color más `123` como contraseña y algunas entradas y salidas de ejemplo a su nombre. Funciona igual en SQLite y en Postgres. Esas contraseñas son públicas: antes de usar el sitio en serio hay que cambiarlas con `npm run user -- set <usuario>`.

Si el inventario está vacío, también carga insumos y repuestos de ejemplo con sus movimientos (`server/services/seedInventory.ts`). Funciona igual en SQLite y en Postgres. Si ya hay algún ítem, aunque esté eliminado, no agrega nada.

## Login

Solo quien tiene cuenta puede ver las máquinas y consultar `/api/smartway`. No hay registro abierto: las cuentas se crean desde la terminal con `npm run user`, que usa la misma base que el servidor (en producción, la de `DATABASE_URL`).

| Rol | Qué puede hacer |
| --- | --- |
| `admin` (Administrador) | Todo, incluido crear, editar y eliminar máquinas e ítems del inventario |
| `operator` (Operador) | Ver las máquinas y el inventario, y registrar entradas y salidas |

Los roles están en `shared/roles.ts` y los hace cumplir el servidor. Las cuentas creadas antes de que existieran los roles quedan como administradores.

La sesión vence a los 7 días sin uso. Cambiar la contraseña, eliminar la cuenta o cerrar sesión invalida todas las sesiones de ese usuario. Tras 10 intentos fallidos seguidos, ese usuario espera 15 minutos.
