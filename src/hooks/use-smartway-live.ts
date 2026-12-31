import { useCallback, useEffect, useRef, useState } from 'react';
import type { Fault, SmartwayLive } from '@shared/types';
import { api } from '@/api';
import { toast } from '@/lib/toast';

export type LiveStatus = 'connecting' | 'live' | 'reconnecting';

const MIN_RETRY_MS = 5_000;
const MAX_RETRY_MS = 60_000;
/** Cuánto quedan resaltados los vehículos con datos nuevos. */
const HIGHLIGHT_MS = 5_000;
/** Una consulta muy rápida igual se nota: el ícono de Actualizar da al menos una vuelta. */
const MIN_UPDATING_MS = 1_000;
const NONE: ReadonlySet<number> = new Set();

/** Vehículos con algún dato distinto al de la foto anterior. */
function changedVehicles(previous: SmartwayLive | null, next: SmartwayLive): ReadonlySet<number> {
  const before = previous?.vehicles.data;
  if (!before || !next.vehicles.data) return NONE;
  const known = new Map(before.vehicles.map((vehicle) => [vehicle.id, JSON.stringify(vehicle)]));
  return new Set(next.vehicles.data.vehicles.filter((vehicle) => known.get(vehicle.id) !== JSON.stringify(vehicle)).map(({ id }) => id));
}

/** Fallas activas que no estaban en la foto anterior. */
function newActiveFaults(previous: SmartwayLive | null, next: SmartwayLive): Fault[] {
  const before = previous?.faults.data;
  const after = next.faults.data;
  if (!before || !after) return [];
  const key = (fault: Fault) => `${fault.vehicleId}|${fault.module}|${fault.code}`;
  const known = new Set(before.faults.filter((fault) => fault.active).map(key));
  return after.faults.filter((fault) => fault.active && !known.has(key(fault)));
}

/** Datos de SmartWay en vivo: el servidor los envía, acá no se consulta nada cada tanto. */
export function useSmartwayLive() {
  const [live, setLive] = useState<SmartwayLive | null>(null);
  const [status, setStatus] = useState<LiveStatus>('connecting');
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [changedIds, setChangedIds] = useState(NONE);
  /** El servidor está consultando SmartWay, por el intervalo o porque alguien presionó Actualizar. */
  const [updating, setUpdating] = useState(false);
  const previous = useRef<SmartwayLive | null>(null);

  const receive = useCallback((next: SmartwayLive) => {
    const changed = changedVehicles(previous.current, next);
    const fresh = newActiveFaults(previous.current, next);
    if (fresh.length) {
      const names = [...new Set(fresh.map((fault) => fault.vehicleName))].join(', ');
      toast.warning(fresh.length === 1 ? 'Nueva falla activa' : `${fresh.length} nuevas fallas activas`, { description: names });
    }
    previous.current = next;
    setLive(next);
    // La misma foto puede llegar dos veces (botón y envío en vivo): la segunda no trae cambios ni apaga el resaltado.
    if (changed.size) setChangedIds(changed);
  }, []);

  useEffect(() => {
    if (!changedIds.size) return;
    const timer = window.setTimeout(() => setChangedIds(NONE), HIGHLIGHT_MS);
    return () => window.clearTimeout(timer);
  }, [changedIds]);

  useEffect(() => {
    let source: EventSource;
    let timer: number | undefined;
    let updatingTimer: number | undefined;
    let updatingSince = 0;
    let retryMs = MIN_RETRY_MS;
    let stopped = false;

    const open = () => {
      source = new EventSource('/api/smartway/stream');
      source.onopen = () => {
        retryMs = MIN_RETRY_MS;
        setStatus('live');
      };
      source.addEventListener('updating', () => {
        window.clearTimeout(updatingTimer);
        updatingSince = Date.now();
        setUpdating(true);
      });
      source.onmessage = (event: MessageEvent<string>) => {
        receive(JSON.parse(event.data) as SmartwayLive);
        setRefreshError(null);
        updatingTimer = window.setTimeout(() => setUpdating(false), updatingSince + MIN_UPDATING_MS - Date.now());
      };
      source.onerror = () => {
        setStatus('reconnecting');
        setUpdating(false);
        // Si solo se cortó la conexión, el navegador reintenta solo. Si el servidor respondió con un error, abandona.
        if (source.readyState === EventSource.CLOSED) void recover();
      };
    };

    // Renueva la sesión del envío en vivo (un 401 lleva al ingreso) y vuelve a conectar.
    const recover = async () => {
      await api('/auth/me').catch(() => {});
      if (stopped) return;
      timer = window.setTimeout(open, retryMs);
      retryMs = Math.min(retryMs * 2, MAX_RETRY_MS);
    };

    open();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      window.clearTimeout(updatingTimer);
      source.close();
    };
  }, [receive]);

  /** Pide una consulta inmediata. El resultado les llega también a los demás clientes. */
  const refresh = useCallback(async () => {
    setRefreshing(true);
    setRefreshError(null);
    try {
      receive(await api<SmartwayLive>('/smartway/refresh', { method: 'POST' }));
      toast.info('Datos de SmartWay actualizados');
    } catch (err) {
      setRefreshError((err as Error).message);
    } finally {
      setRefreshing(false);
    }
  }, [receive]);

  return { live, status, changedIds, refresh, refreshing: refreshing || updating, refreshError };
}
