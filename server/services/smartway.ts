// Último reporte de los vehículos en SmartWay Panel. El token no sale del servidor.
import { isDeepStrictEqual } from 'node:util';
import axios from 'axios';
import type { SmartwayFaults, SmartwayVehicles } from '../../shared/types.js';
import { config } from '../config.js';
import { clearSmartwayToken, getSmartwayToken } from './smartwayLogin.js';
import { HttpError } from '../middleware/errorHandler.js';
import { SmartwayFaultReport, SmartwayReport } from '../models/index.js';
import { toFaults, toVehicles, type RawDtcVehicle, type RawVehicle } from './smartwayReport.js';

/** GET autenticado al backend de SmartWay; si el token venció, pide uno nuevo y reintenta una sola vez. */
async function fetchSmartway<T>(url: string, params?: { vehicle_ids: string }): Promise<T> {
  const get = async () =>
    axios.get<T>(url, {
      params,
      headers: { Authorization: `Bearer ${await getSmartwayToken()}`, Accept: 'application/json' },
      timeout: 15_000,
    });
  let response;
  try {
    response = await get();
  } catch (err) {
    if (!axios.isAxiosError(err) || ![401, 403].includes(err.response?.status ?? 0)) throw err;
    clearSmartwayToken();
    response = await get();
  }
  // Una página de error o de mantenimiento con estado 200 no es el dato esperado.
  if (!Array.isArray(response.data)) throw new Error('unexpected response format');
  return response.data;
}

/** Ids de todos los vehículos de la cuenta, ordenados y separados por comas. Se piden cada vez: un vehículo nuevo aparece solo. */
async function fetchVehicleIds(): Promise<string> {
  const vehicles = await fetchSmartway<{ id: number }[]>(config.smartway.vehiclesUrl);
  if (!vehicles.length) throw new Error('the account has no vehicles');
  return vehicles.map((v) => v.id).sort((a, b) => a - b).join(',');
}

const latestReport = () => SmartwayReport.findOne({ order: [['id', 'DESC']] });

/** Guarda la respuesta; si es igual a la anterior solo actualiza la fecha, así no se acumulan copias. */
async function saveReport(vehicleIds: string, payload: RawVehicle[]) {
  const fetchedAt = new Date();
  const latest = await latestReport();
  if (latest && isDeepStrictEqual(latest.payload, payload)) return latest.update({ vehicleIds, fetchedAt });
  return SmartwayReport.create({ vehicleIds, payload, fetchedAt });
}

const toSmartwayVehicles = (report: SmartwayReport, stale: boolean): SmartwayVehicles => ({
  vehicles: toVehicles(report.payload),
  fetchedAt: report.fetchedAt.toISOString(),
  stale,
});

/** Pide el último reporte y lo guarda. Si SmartWay falla, devuelve el último guardado con stale: true. */
export async function getSmartwayVehicles(): Promise<SmartwayVehicles> {
  if (!config.smartwayLogin.username || !config.smartwayLogin.password) {
    throw new HttpError(503, 'Faltan SMARTWAY_USERNAME o SMARTWAY_PASSWORD en el archivo .env.');
  }

  let vehicleIds: string;
  let payload: RawVehicle[];
  try {
    vehicleIds = await fetchVehicleIds();
    payload = await fetchSmartway<RawVehicle[]>(config.smartway.url, { vehicle_ids: vehicleIds });
  } catch (err) {
    // Solo estado y mensaje: el error completo de axios incluye el token.
    const status = axios.isAxiosError(err) ? err.response?.status : undefined;
    console.error('[smartway] request failed:', status ?? '-', err instanceof Error ? err.message : 'unknown error');
    const latest = await latestReport();
    if (latest) return toSmartwayVehicles(latest, true);
    throw new HttpError(502, status === 401 || status === 403 ? 'SmartWay rechazó el token.' : 'No pudimos obtener los datos de SmartWay.');
  }
  return toSmartwayVehicles(await saveReport(vehicleIds, payload), false);
}

const latestFaultReport = () => SmartwayFaultReport.findOne({ order: [['id', 'DESC']] });

/** Guarda las fallas igual que el reporte: si no cambiaron, solo actualiza la fecha. */
async function saveFaultReport(vehicleIds: string, payload: RawDtcVehicle[]) {
  const fetchedAt = new Date();
  const latest = await latestFaultReport();
  if (latest && isDeepStrictEqual(latest.payload, payload)) return latest.update({ vehicleIds, fetchedAt });
  return SmartwayFaultReport.create({ vehicleIds, payload, fetchedAt });
}

const toSmartwayFaults = (report: SmartwayFaultReport, stale: boolean): SmartwayFaults => ({
  faults: toFaults(report.payload),
  fetchedAt: report.fetchedAt.toISOString(),
  stale,
});

/** Fallas activas e inactivas. Si SmartWay falla, devuelve las últimas guardadas con stale: true. */
export async function getSmartwayFaults(): Promise<SmartwayFaults> {
  if (!config.smartwayLogin.username || !config.smartwayLogin.password) {
    throw new HttpError(503, 'Faltan SMARTWAY_USERNAME o SMARTWAY_PASSWORD en el archivo .env.');
  }

  let vehicleIds: string;
  let payload: RawDtcVehicle[];
  try {
    vehicleIds = await fetchVehicleIds();
    payload = await fetchSmartway<RawDtcVehicle[]>(config.smartway.dtcsUrl, { vehicle_ids: vehicleIds });
  } catch (err) {
    const status = axios.isAxiosError(err) ? err.response?.status : undefined;
    console.error('[smartway] faults request failed:', status ?? '-', err instanceof Error ? err.message : 'unknown error');
    const latest = await latestFaultReport();
    if (latest) return toSmartwayFaults(latest, true);
    throw new HttpError(502, 'No pudimos obtener las fallas de SmartWay.');
  }
  return toSmartwayFaults(await saveFaultReport(vehicleIds, payload), false);
}
