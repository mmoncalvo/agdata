# Máquinas: requerimientos, flujo y propuesta técnica

Relevamiento del 2026-12-29. Se implementa con la opción recomendada en cada pregunta de la sección 5. El detalle de lo que ya funciona está en el README.

## Vehículo y máquina

En la realidad son lo mismo: el mismo tractor o la misma cosechadora. Se usan dos palabras solo para distinguir de dónde sale el dato.

| Palabra | Qué es | Quién la escribe |
| --- | --- | --- |
| **Vehículo** | Lo que informa SmartWay, con su nomenclatura: id, ubicación, mediciones y fallas. | SmartWay. No se edita en Agdata. |
| **Máquina** | Lo que la empresa administra en Agdata: nombre, foto, tipo y consumos de inventario. | Los usuarios. |

Cada máquina puede apuntar a su vehículo de SmartWay. Se guardan por separado para que una actualización de SmartWay no pise el nombre ni la foto. El inventario apunta siempre a la máquina, nunca al vehículo.

## 1. Requerimientos

**Pedido** es lo que se pidió con esas palabras o casi. **Propuesto** es lo que hace falta para que lo pedido funcione, y se puede cambiar.

### Máquinas

| N.º | Requerimiento | Origen |
| --- | --- | --- |
| M1 | Agregar, ver, editar y eliminar máquinas desde el sistema (CRUD). | Pedido |
| M2 | Las máquinas tienen su propio modelo de datos, separado de los sistemas de terceros. | Pedido |
| M3 | Cada máquina tiene un nombre que se puede editar. | Pedido |
| M4 | Cada máquina puede tener una imagen, que se puede sacar con la cámara, para reconocerla fácil. | Pedido |
| M5 | Hay máquinas de distintos tipos (siembra, cosecha, fumigación), así que cada una tiene un tipo. | Pedido el contexto; propuesto el campo |
| M6 | Una máquina puede existir sin SmartWay ni ningún otro sistema. | Propuesto, se desprende de M1 y M2 |
| M7 | Dos máquinas activas no pueden tener el mismo nombre, porque se eligen de una lista. | Propuesto |
| M8 | Eliminar pide confirmación y conserva el historial, igual que en Inventario. | Pedido para Inventario; propuesto acá |
| M9 | Agregar y editar usan el mismo formulario, con las mismas opciones y componentes de shadcn. | Pedido para todas las vistas |

### Datos de otros sistemas

| N.º | Requerimiento | Origen |
| --- | --- | --- |
| D1 | Los datos de sistemas de terceros, como SmartWay, se asignan a cada máquina. | Pedido |
| D2 | La empresa usa varios sistemas de seguimiento. SmartWay es el primero; el modelo admite otros sin cambiar la máquina ni el inventario. | Pedido |
| D3 | El nombre y la foto de Agdata mandan: una actualización de SmartWay nunca los pisa. El nombre de SmartWay se ve como referencia. | Propuesto, se desprende de M3 |
| D4 | Un vehículo de SmartWay pertenece a una sola máquina a la vez. | Propuesto |
| D5 | Los datos externos generan las máquinas: un vehículo nuevo de SmartWay crea la suya. | Pedido |
| D6 | Si SmartWay falla o quita el vehículo de la cuenta, la máquina, su foto y sus consumos siguen. | Propuesto |

### Salidas de inventario

| N.º | Requerimiento | Origen |
| --- | --- | --- |
| S1 | Una salida se asigna a una máquina del sistema. Ejemplo: salen 10 litros de aceite de motor para una cosechadora. | Pedido |
| S2 | La mayoría de las salidas van a una máquina, pero algunas no: se tiene que poder registrar una salida sin máquina. | Pedido |
| S3 | La máquina se elige de una lista con nombre y foto, no se escribe a mano. | Propuesto, se desprende de S1 y M4 |
| S4 | El movimiento sigue guardando quién lo registró. | Pedido, ya existe |
| S5 | Desde la máquina se ve todo lo que consumió, y desde el ítem, a qué máquina fue cada salida. | Propuesto |
| S6 | Los movimientos no se editan. Si se eligió mal la máquina, se registra una entrada como devolución de esa máquina y una salida nueva para la correcta. | Propuesto, sigue la regla actual |

## 2. Flujo de usuario

### Alta manual

1. El administrador entra a **Máquinas** y toca **Nueva máquina**.
2. Completa nombre y tipo, que son obligatorios. Marca, modelo, matrícula y notas son opcionales.
3. Agrega la foto: en el celular puede abrir la cámara, en la computadora elige un archivo.
4. Guarda. La máquina aparece en el listado y ya se puede elegir en una salida.

### Alta desde SmartWay

1. El servidor consulta SmartWay como hoy. Por cada vehículo que todavía no tiene máquina, crea una con el nombre y la matrícula que informa SmartWay. Si ese nombre ya está en uso, le agrega el id del vehículo.
2. La máquina aparece en el listado, con ubicación, mediciones y fallas, y ya se puede elegir en una salida.
3. El administrador completa lo que falta: nombre propio, tipo y foto. Las consultas siguientes no pisan esos datos.

**Si la máquina ya estaba cargada a mano,** el administrador abre su ficha y le asigna el vehículo. La máquina que se había creado sola queda sin vehículo y se puede eliminar. Si ya tenía consumos, se conservan en ella.

### Salida de un insumo

1. En **Inventario**, cualquier usuario toca **Movimiento** en "Aceite de motor" y elige **Salida**.
2. Escribe 10 en la cantidad.
3. En **Máquina** busca por nombre y elige, viendo la foto. Si no es para una máquina, elige **Uso general**.
4. Agrega un motivo si quiere, por ejemplo "Service de 250 h", y registra.
5. El stock baja 10 litros y la salida queda en el historial del ítem y en el de la máquina, con fecha y usuario.

En una entrada, la máquina es opcional y significa devolución: se resta del consumo de esa máquina.

### Listados y ficha

- **Máquinas:** foto, nombre, tipo, último mensaje, ubicación y horas de motor. Las que no tienen SmartWay muestran un guion. Búsqueda y filtros como los actuales. Se conservan Estado actual, Resumen de flota, Fallas, el mapa y el botón Actualizar.
- **Ficha de la máquina:** foto y datos, mediciones y fallas si tiene SmartWay, y **Consumos** con sus salidas y devoluciones.
- **Historial del ítem:** cada movimiento muestra la máquina, con enlace a su ficha.

### Edición y eliminación

- El administrador edita con el mismo formulario del alta. Al cambiar el nombre, cambia en todos lados, incluido el historial.
- Al eliminar se pide confirmación. La máquina sale de los listados y de las opciones, sus consumos se conservan y SmartWay no la vuelve a crear. Su vehículo se puede asignar a otra máquina.

## 3. Modelo de datos

```
machines 1 ── 0..n machine_sources     datos de SmartWay u otro sistema
machines 1 ── 0..1 machine_photos      foto
machines 1 ── 0..n inventory_movements consumos y devoluciones
```

| Tabla | Campos | Reglas |
| --- | --- | --- |
| `machines` (nueva) | `id`, `name`, `type`, `brand`, `model`, `plate`, `notes`, `created_at`, `updated_at`, `deleted_at`, `deleted_by` | Nombre único entre las activas. Eliminar solo marca la fila, como en `inventory_items`. |
| `machine_sources` (nueva) | `id`, `machine_id`, `provider` (`smartway`), `external_id` (texto), `external_name` | Único por `provider` + `external_id` (D4). Una máquina tiene como máximo un vínculo por proveedor. Al eliminar la máquina el vínculo se conserva, para que SmartWay no la cree de nuevo; asignar el vehículo a otra máquina lo mueve. |
| `machine_photos` (nueva) | `machine_id`, `mime`, `data`, `updated_at` | Una foto por máquina. En tabla aparte para que los listados no carguen las imágenes. |
| `inventory_movements` (cambia) | se agregan `machine_id`, que puede ser nulo, y `general_use` | `general_use` distingue una salida de uso general de un movimiento anterior a este cambio, que no tiene máquina. |

- **Datos de SmartWay:** `smartway_reports` y `smartway_fault_reports` no cambian. El vínculo se hace por el id del vehículo, no por el nombre.
- **Movimientos anteriores:** conservan su texto y quedan sin máquina. No se intenta adivinarla a partir del texto.
- **Consumo:** se suma por ítem, salidas menos devoluciones. No se suman unidades distintas entre sí.
- **Foto en la base:** el disco de Render se pierde en cada despliegue, salvo que se contrate uno persistente, así que una foto guardada como archivo desaparecería. El navegador la achica antes de subirla, lo que además quita la ubicación que agregan los celulares. Si algún día hay muchas fotos por máquina, conviene pasar a un almacenamiento externo.

## 4. Módulos en el código

### `shared/`

| Archivo | Cambio |
| --- | --- |
| `machines.ts` (nuevo) | Tipos de máquina, `MachineInput`, `Machine` y `validateMachine`, como `inventory.ts`. |
| `inventory.ts` | `MovementInput` suma `machineId`; `InventoryMovement` suma la máquina; `validateMovement` exige elegir máquina o uso general en las salidas. |
| `roles.ts` | `canManageMachines`, junto a `canManageItems`. |

### `server/`

| Archivo | Cambio |
| --- | --- |
| `models/Machine.ts`, `MachineSource.ts`, `MachinePhoto.ts` (nuevos) | Las tres tablas. |
| `models/InventoryMovement.ts` | Relación con `Machine`, incluidas las eliminadas para el historial. |
| `db.ts` | Agregar `machine_id` a `inventory_movements` sin perder datos. Hay que crear `machines` antes, porque la columna la referencia y hoy las columnas se agregan antes que las tablas nuevas. |
| `services/machines.ts` (nuevo) | CRUD, vínculos, foto, consumos y creación de las máquinas que faltan. |
| `services/inventory.ts` | Comprobar que la máquina exista y esté activa, y guardarla en la misma transacción que el stock. |
| `routes/machines.ts` (nuevo), `routes/index.ts` | Las rutas de abajo, después de `requireAuth`. |
| `middleware/requireAuth.ts` | `requireMachineManager`, como `requireItemManager`. |
| `services/smartway*.ts` | Siguen hablando de vehículos. Después de cada consulta correcta, avisan a `machines.ts` para crear las máquinas que faltan. |

| Ruta | Qué hace | Quién |
| --- | --- | --- |
| `GET /api/machines` | Máquinas activas con sus vínculos | Todos |
| `POST /api/machines` | Alta, con vínculo opcional | Administrador |
| `PUT /api/machines/:id` | Edición | Administrador |
| `DELETE /api/machines/:id` | Eliminación con historial conservado | Administrador |
| `GET /api/machines/vehicles` | Vehículos de SmartWay y su máquina; se asignan al crear o editar | Administrador |
| `GET /api/machines/:id/photo` | Foto | Todos |
| `PUT` y `DELETE /api/machines/:id/photo` | Subir o quitar la foto | Administrador |
| `GET /api/machines/:id/movements` | Consumos y devoluciones | Todos |

La foto necesita su propio límite de tamaño, porque la API acepta hoy hasta 100 KB por petición, y el servidor debe comprobar que el archivo sea realmente una imagen. Como la sesión viaja en una cabecera, la web pide la foto con `fetch` y no con una dirección directa en `<img>`.

### `src/`

| Archivo | Cambio |
| --- | --- |
| `pages/Machines.tsx` (nuevo) | Reemplaza a `Vehicles.tsx` y reutiliza sus secciones. Ruta `/maquinas`; `/vehicles` redirige. |
| `components/machines/` (nuevo) | Formulario, ficha, foto, selector de máquina y selector de vehículo de SmartWay. |
| `components/vehicles/` | Tablas, mapa y fallas muestran el nombre de la máquina en lugar del de SmartWay. |
| `components/inventory/movement-dialog.tsx` | Selector de máquina. |
| `components/inventory/item-sheet.tsx` | Máquina de cada movimiento. |
| `components/confirm-delete.tsx` | Se reutiliza sin cambios. |
| `components/nav-config.ts`, `router.tsx` | Menú y rutas. |

### Orden de implementación

1. Máquinas con CRUD manual y foto.
2. Creación desde SmartWay, asignación manual y unión con la vista de vehículos.
3. Máquina en las salidas y consumos por máquina.

Cada etapa se puede usar sin esperar la siguiente, e incluye sus tests.

## 5. Preguntas

| N.º | Pregunta | Opción A | Opción B | Recomendación |
| --- | --- | --- | --- | --- |
| 1 | ¿Vehículos y Máquinas son una sola sección? | Una sola, **Máquinas**, con todo lo que hoy muestra Vehículos. | Dos: Máquinas para administrar y Vehículos para el monitoreo. | **A.** Evita dos listas de las mismas máquinas. |
| 2 | ¿Qué pasa cuando SmartWay trae un vehículo nuevo? | Queda sin asignar hasta que el administrador cree la máquina o lo asigne a una existente. | La máquina se crea sola y el administrador la completa después. | **B.** Es lo pedido: los datos externos generan las máquinas. |
| 3 | Algunas salidas no van a una máquina. ¿Cómo se registran? | Hay que elegir siempre: una máquina o "Uso general". | El campo es opcional y se puede dejar vacío. | **A.** Permite salidas sin máquina y distingue "no corresponde" de un olvido. |
| 4 | ¿Quién crea y edita máquinas, foto incluida? | Solo el administrador. | El administrador, y los operadores pueden cambiar la foto. | **A.** Es la misma regla que ya tiene Inventario. |
| 5 | ¿Hay otro sistema para conectar ahora? | No: solo SmartWay, con el modelo listo para sumar otros. | Sí: se diseña ya con ese segundo sistema a la vista. | **A.** De todos modos conviene saber qué otros sistemas usa la empresa. |
| 6 | ¿El seed carga máquinas de ejemplo? | No: solo las de SmartWay y las cargadas a mano. | Sí: máquinas inventadas, unidas a los movimientos de ejemplo. | **A.** No mezcla máquinas inventadas con las reales. |

## 6. Fuera de este alcance

Mantenimiento programado por horas de motor, costos por máquina, operarios o lotes asignados, y varias fotos por máquina.
