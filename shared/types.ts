// Tipos que comparten el servidor y la web.
import type { Role } from './roles.js';

export type ApiResponse<T> = { success: true; data: T } | { success: false; error: string; fields?: Record<string, string> };

/** Una medición de la máquina, por ejemplo "Nivel de Combustible": "52 %". */
export interface Reading {
  name: string;
  /** Valor con su unidad, como lo da SmartWay. */
  value: string;
  /** Hora local de la medición, sin zona horaria. */
  timestamp: string | null;
}

export interface Vehicle {
  id: number;
  name: string;
  /** Último mensaje recibido (ISO con zona horaria), o null si no hay. */
  lastMessageAt: string | null;
  location: string | null;
  /** Punto del último reporte de GPS, o null si no hay posición válida. */
  position: { lat: number; lng: number } | null;
  readings: Reading[];
  /** Datos del resumen de flota, como los muestra el panel de SmartWay. */
  summary: VehicleSummary;
}

export interface VehicleSummary {
  plate: string | null;
  norm: string | null;
  vin: string | null;
  state: string | null;
  speed: string | null;
  humidity: string | null;
  yield: string | null;
  distance: string | null;
  hours: string | null;
}

/** GET /api/smartway */
export interface SmartwayVehicles {
  vehicles: Vehicle[];
  /** Cuándo respondió SmartWay (ISO). */
  fetchedAt: string;
  /** true si SmartWay no respondió y esto es lo último guardado. */
  stale: boolean;
}

/** POST /api/auth/login y GET /api/auth/me */
export interface Session {
  token: string;
  user: SessionUser;
}

export interface SessionUser {
  id: string;
  username: string;
  role: Role;
}

/** Una falla de un vehículo, como la muestra el panel de SmartWay. */
export type Fault = {
  vehicleId: number;
  vehicleName: string;
  module: string;
  code: string;
  description: string;
  active: boolean;
  date: string | null;
};

export interface SmartwayFaults {
  faults: Fault[];
  fetchedAt: string;
  stale: boolean;
}

/** Parte de la foto en vivo: los datos y, si la última consulta falló sin nada guardado, el motivo. */
export interface LiveSection<T> {
  data: T | null;
  error: string | null;
}

/** Cada mensaje de GET /api/smartway/stream y la respuesta de POST /api/smartway/refresh. */
export interface SmartwayLive {
  vehicles: LiveSection<SmartwayVehicles>;
  faults: LiveSection<SmartwayFaults>;
}
