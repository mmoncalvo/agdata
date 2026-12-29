// Pasa la respuesta de SmartWay a lo que muestra la web. Deja afuera los datos internos del
// equipo (teléfono y número de la SIM, versiones), que no deben llegar al navegador.
import type { Fault, Reading, Vehicle } from '../../shared/types.js';

/** Cada vehículo mezcla datos sueltos (vehicle_id) con una entrada por medición, con su nombre como clave. */
export interface RawVehicle {
  /** SmartWay lo manda como texto en este reporte y como número en el de fallas. */
  vehicle_id: number | string;
  vehicle_description?: string | null;
  last_message_timestamp_iso?: string | null;
  position?: { location?: string | null; latitude?: number | null; longitude?: number | null; is_valid?: boolean | null } | null;
  [key: string]: unknown;
}

interface RawReading {
  variable_id: number;
  value: unknown;
  timestamp?: string | null;
}

/** Solo las mediciones de la máquina tienen variable_id; el resto es estado del equipo GPS. */
const isReading = (value: unknown): value is RawReading =>
  typeof value === 'object' && value !== null && 'variable_id' in value && 'value' in value;

/** "speed" repite "Velocidad", sin unidad. */
const DUPLICATED = new Set(['speed']);

function toReadings(raw: RawVehicle): Reading[] {
  return Object.entries(raw).flatMap(([name, entry]) =>
    isReading(entry) && !DUPLICATED.has(name)
      ? [{ name, value: String(entry.value ?? '').trim(), timestamp: entry.timestamp ?? null }]
      : [],
  );
}

/** Las fechas sin dato llegan vacías o como "-". */
const toDate = (value?: string | null) => (value && !Number.isNaN(Date.parse(value)) ? value : null);

/**
 * Último mensaje. A los equipos que dejaron de reportar hace tiempo SmartWay les manda "-", aunque sus datos
 * conservan la hora: en ese caso vale la más reciente. Esas horas vienen sin zona; son de la zona UTC-3, como el resto.
 */
function toLastMessage(raw: RawVehicle): string | null {
  const reported = toDate(raw.last_message_timestamp_iso);
  if (reported) return reported;
  const latest = Object.values(raw)
    .map((entry) => (entry as { timestamp?: unknown } | null)?.timestamp)
    .filter((value): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(value))
    .sort()
    .at(-1);
  return latest ? `${latest}-03:00` : null;
}

/** Solo si GPS marcó la posición como válida y trae coordenadas. */
const toPosition = (position: RawVehicle['position']) =>
  position && position.is_valid !== false && typeof position.latitude === 'number' && typeof position.longitude === 'number'
    ? { lat: position.latitude, lng: position.longitude }
    : null;

const text = (value: unknown) => (typeof value === 'string' || typeof value === 'number' ? String(value).trim() || null : null);

/** Resumen de flota: matrícula, norma, VIN y estado vienen como campos sueltos; el resto son mediciones. */
function toSummary(raw: RawVehicle, readings: Reading[]): Vehicle['summary'] {
  const measure = (name: string) => readings.find((r) => r.name === name)?.value ?? null;
  const state = raw.vehicle_state as { value?: unknown } | undefined;
  return {
    plate: text(raw.vehicle_plate),
    norm: text(raw.vehicle_normversion_id),
    vin: text(raw.tin),
    state: text(state?.value),
    speed: measure('Velocidad'),
    humidity: measure('Humedad'),
    yield: measure('Rendimiento Humedo*'),
    distance: measure('Distancia Total Recorrida*'),
    hours: measure('Horas Totales de Operacion del Motor'),
  };
}

export const toVehicles = (report: RawVehicle[]): Vehicle[] =>
  report.map((raw) => {
    const readings = toReadings(raw);
    return {
      // Siempre número: con ese id se une cada vehículo con su máquina y con sus fallas.
      id: Number(raw.vehicle_id),
      name: raw.vehicle_description || `Vehículo ${raw.vehicle_id}`,
      lastMessageAt: toLastMessage(raw),
      location: raw.position?.location || null,
      position: toPosition(raw.position),
      readings,
      summary: toSummary(raw, readings),
    };
  });

/** Una fila de last_dtcs: un vehículo con sus códigos de falla (dtc null cuando no tiene). */
export type RawDtc = { dtc: string | null; status: number | null; description: string | null; timestamp: string | null; ecu_public_description: string | null };
export type RawDtcVehicle = { vehicle_id: number | string; vehicle_description?: string; dtcs?: RawDtc[] };

/** Aplana las fallas: status 2 es activa, 1 inactiva. */
export const toFaults = (report: RawDtcVehicle[]): Fault[] =>
  report.flatMap((v) =>
    (v.dtcs ?? [])
      .filter((d) => d.dtc !== null && d.dtc !== undefined)
      .map((d) => ({
        vehicleId: Number(v.vehicle_id),
        vehicleName: v.vehicle_description ?? `Vehículo ${v.vehicle_id}`,
        module: d.ecu_public_description ?? '',
        code: d.dtc ?? '',
        description: d.description ?? '',
        active: d.status === 2,
        date: d.timestamp ?? null,
      })),
  );
