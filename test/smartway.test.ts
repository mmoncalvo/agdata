import axios, { AxiosError, type AxiosResponse } from 'axios';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../server/app.js';
import { initDb } from '../server/db.js';
import { signToken } from '../server/middleware/requireAuth.js';
import { SmartwayReport, User } from '../server/models/index.js';

const app = createApp();
const report = [
  {
    // Texto, como lo manda SmartWay en este reporte.
    vehicle_id: '1',
    vehicle_description: 'Cosechadora 1',
    last_message_timestamp_iso: '2026-01-15T10:20:30-03:00',
    position: { location: 'Campo 1' },
    phone_number: '+59800000000',
    gps_speed: { value: 0, is_header: true },
    speed: { variable_id: 1, value: 0 },
    'Nivel de Combustible': { variable_id: 2, value: '52 % ', timestamp: '2026-01-15T10:20:00' },
  },
  { vehicle_id: '2', last_message_timestamp_iso: '-', position: null },
];
const vehicles = [
  {
    id: 1,
    name: 'Cosechadora 1',
    lastMessageAt: '2026-01-15T10:20:30-03:00',
    location: 'Campo 1',
    readings: [{ name: 'Nivel de Combustible', value: '52 %', timestamp: '2026-01-15T10:20:00' }],
  },
  { id: 2, name: 'Vehículo 2', lastMessageAt: null, location: null, readings: [] },
];
const get = vi.spyOn(axios, 'get');
/** Respuesta a la lista de vehículos y al reporte. */
const list = vi.fn();
const lastReport = vi.fn();
let token: string;

const getSmartway = () => request(app).get('/api/smartway').set('Authorization', `Bearer ${token}`);

function rejectWith(status: number, query = lastReport) {
  query.mockRejectedValueOnce(new AxiosError('failed', 'ERR', undefined, undefined, { status } as AxiosResponse));
}

beforeEach(async () => {
  list.mockReset().mockResolvedValue({ data: [{ id: 2 }, { id: 1 }] });
  lastReport.mockReset();
  get.mockReset().mockImplementation((url) => (url.includes('/vehicles/list/') ? list() : lastReport()));
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await initDb({ reset: true });
  token = signToken(await User.create({ username: 'ana', passwordHash: 'unused' }));
});
afterEach(() => vi.mocked(console.error).mockRestore());

describe('GET /api/smartway', () => {
  it('returns only what the page shows and saves the report', async () => {
    lastReport.mockResolvedValueOnce({ data: report });
    const res = await getSmartway();
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ vehicles, stale: false });
    expect(get.mock.calls[1][1]).toMatchObject({ params: { vehicle_ids: '1,2' }, headers: { Authorization: 'Bearer test-token' } });
    expect(await SmartwayReport.count()).toBe(1);
  });

  it('only adds a row when the report changes', async () => {
    lastReport.mockResolvedValueOnce({ data: report }).mockResolvedValueOnce({ data: report }).mockResolvedValueOnce({ data: [] });
    await getSmartway();
    await getSmartway();
    expect(await SmartwayReport.count()).toBe(1);
    await getSmartway();
    expect(await SmartwayReport.count()).toBe(2);
  });

  it('falls back to the saved report when SmartWay fails', async () => {
    lastReport.mockResolvedValueOnce({ data: report });
    await getSmartway();
    rejectWith(500);
    const res = await getSmartway();
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ vehicles, stale: true });
  });

  it('asks for the vehicles the account has at that moment', async () => {
    lastReport.mockResolvedValue({ data: report });
    await getSmartway();
    list.mockResolvedValueOnce({ data: [{ id: 10 }, { id: 2 }, { id: 1 }] });
    await getSmartway();
    expect(get.mock.calls[3][1]).toMatchObject({ params: { vehicle_ids: '1,2,10' } });
  });

  it('falls back to the saved report when the vehicle list fails or is empty', async () => {
    lastReport.mockResolvedValueOnce({ data: report });
    await getSmartway();
    rejectWith(500, list);
    expect((await getSmartway()).body.data).toMatchObject({ vehicles, stale: true });
    list.mockResolvedValueOnce({ data: [] });
    expect((await getSmartway()).body.data).toMatchObject({ vehicles, stale: true });
    expect(lastReport).toHaveBeenCalledTimes(1);
  });

  it('answers 502 without leaking the token when nothing is saved', async () => {
    rejectWith(401, list);
    rejectWith(401, list); // también con el token renovado
    const res = await getSmartway();
    expect(res.status).toBe(502);
    expect(res.body).toEqual({ success: false, error: 'SmartWay rechazó el token.' });
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain('test-token');
  });
});
