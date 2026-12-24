import { describe, expect, it } from 'vitest';
import { toFaults, toVehicles } from '../server/services/smartwayReport.js';

describe('toFaults', () => {
  it('flattens faults, marks status 2 as active, and skips empty entries', () => {
    const faults = toFaults([
      { vehicle_id: 1, vehicle_description: 'Cosechadora 1', dtcs: [{ dtc: null, status: null, description: null, timestamp: null, ecu_public_description: null }] },
      {
        vehicle_id: 2,
        vehicle_description: 'Cosechadora 2',
        dtcs: [
          { dtc: '25601', status: 2, description: 'SPN: 100 / FMI: 1', timestamp: '2026-01-10T08:00:00', ecu_public_description: '0 / Motor' },
          { dtc: '51203', status: 1, description: 'SPN: 200 / FMI: 3', timestamp: '2026-01-12T09:00:00', ecu_public_description: '2 / Módulo 2' },
        ],
      },
    ]);
    expect(faults).toEqual([
      { vehicleId: 2, vehicleName: 'Cosechadora 2', module: '0 / Motor', code: '25601', description: 'SPN: 100 / FMI: 1', active: true, date: '2026-01-10T08:00:00' },
      { vehicleId: 2, vehicleName: 'Cosechadora 2', module: '2 / Módulo 2', code: '51203', description: 'SPN: 200 / FMI: 3', active: false, date: '2026-01-12T09:00:00' },
    ]);
  });
});

describe('last message', () => {
  const last = (raw: object) => toVehicles([{ vehicle_id: 1, ...raw }])[0].lastMessageAt;

  it('uses the latest timestamp in the data when SmartWay sends "-"', () => {
    const data = { position: { timestamp: '2026-01-05T06:00:00' }, gps_status: { timestamp: '2026-01-08T08:00:00', value: false }, Humedad: { variable_id: 1, value: '13 %', timestamp: '-' } };
    expect(last({ last_message_timestamp_iso: '-', ...data })).toBe('2026-01-08T08:00:00-03:00');
    expect(last({ last_message_timestamp_iso: '2026-01-15T10:20:30-03:00', ...data })).toBe('2026-01-15T10:20:30-03:00');
    expect(last({ last_message_timestamp_iso: '-', position: null })).toBeNull();
  });
});
