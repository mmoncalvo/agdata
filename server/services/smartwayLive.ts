// Datos en vivo: el servidor consulta SmartWay cada 30 minutos, haya uno o cien clientes, guarda la
// última foto en memoria y se la envía a todos por Server-Sent Events. Alcanza para un solo proceso.
import type { Response } from 'express';
import type { LiveSection, SmartwayLive } from '../../shared/types.js';
import { HttpError } from '../middleware/errorHandler.js';
import { createMissingMachines } from './machines.js';
import { getSmartwayFaults, getSmartwayVehicles } from './smartway.js';

export const POLL_MS = 30 * 60_000;
/** Los proxies cortan las conexiones sin tráfico: cada tanto se envía un comentario vacío. */
const HEARTBEAT_MS = 25_000;

interface Client {
  res: Response;
  /** false si la sesión venció o se cerró desde que se conectó. */
  isValid: () => Promise<boolean>;
}

const clients = new Set<Client>();
let latest: SmartwayLive | null = null;
let pending: Promise<SmartwayLive> | null = null;
let polling = false;
let timer: NodeJS.Timeout | undefined;

/** Avisa que empezó una consulta: en la web, Actualizar queda girando hasta que llegan los datos. */
const UPDATING = 'event: updating\ndata: {}\n\n';
const toMessage = (live: SmartwayLive) => `data: ${JSON.stringify(live)}\n\n`;

/** Un error no corta el envío: viaja en el mensaje, junto con los últimos datos que hubiera. */
async function load<T>(get: () => Promise<T>, previous: T | null): Promise<LiveSection<T>> {
  try {
    return { data: await get(), error: null };
  } catch (err) {
    if (!(err instanceof HttpError)) console.error('[smartway] live update failed:', err);
    return { data: previous, error: err instanceof HttpError ? err.message : 'Error interno' };
  }
}

async function broadcast(message: string) {
  await Promise.all(
    [...clients].map(async (client) => {
      const valid = await client.isValid().catch(() => false);
      if (!clients.has(client)) return; // se desconectó mientras tanto
      if (valid) client.res.write(message);
      else client.res.end();
    }),
  );
}

async function update(): Promise<SmartwayLive> {
  for (const { res } of clients) res.write(UPDATING);
  // De a una: si el token venció, la primera lo renueva y la segunda ya usa el nuevo.
  const vehicles = await load(getSmartwayVehicles, latest?.vehicles.data ?? null);
  // Antes de avisar a los clientes: cuando reciban un vehículo nuevo, su máquina ya existe.
  if (vehicles.data) {
    await createMissingMachines(vehicles.data.vehicles).catch((err) => console.error('[machines] could not create machines from SmartWay:', err));
  }
  const faults = await load(getSmartwayFaults, latest?.faults.data ?? null);
  latest = { vehicles, faults };
  await broadcast(toMessage(latest));
  return latest;
}

/** Consulta ahora y envía el resultado a todos. Si ya hay una consulta en curso, espera esa misma. */
export function refreshSmartway(): Promise<SmartwayLive> {
  pending ??= update().finally(() => {
    pending = null;
    // Los 30 minutos se cuentan desde la última consulta, también si la pidió alguien con el botón.
    if (polling) {
      clearTimeout(timer);
      timer = setTimeout(refreshSmartway, POLL_MS);
    }
  });
  return pending;
}

export function startSmartwayPolling() {
  polling = true;
  void refreshSmartway();
}

export function stopSmartwayPolling() {
  polling = false;
  clearTimeout(timer);
}

/** Deja abierta la respuesta y le envía la última foto y todas las que sigan. */
export function streamSmartway(res: Response, isValid: Client['isValid']) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    // no-transform evita que la compresión retenga los mensajes; X-Accel-Buffering, que los retenga nginx.
    'Cache-Control': 'no-store, no-transform',
    'X-Accel-Buffering': 'no',
  });
  // Si la conexión se corta, el navegador vuelve a conectarse solo a los 5 segundos.
  res.write('retry: 5000\n\n');
  if (latest) res.write(toMessage(latest));
  if (pending) res.write(UPDATING);

  const client: Client = { res, isValid };
  clients.add(client);
  const heartbeat = setInterval(() => res.write(':\n\n'), HEARTBEAT_MS);
  res.on('close', () => {
    clearInterval(heartbeat);
    clients.delete(client);
  });
}
