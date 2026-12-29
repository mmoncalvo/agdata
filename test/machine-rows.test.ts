import { describe, expect, it } from 'vitest';
import type { Machine } from '../shared/machines';
import type { Fault, Vehicle } from '../shared/types';
import { toMachineFaults, toMachineRows } from '../src/lib/machine-rows';

const machine = (id: number, name: string, vehicleId?: number, plate = ''): Machine => ({
  id, name, type: 'tractor', brand: '', model: '', plate, notes: '', photoVersion: null, vehicle: vehicleId ? { id: vehicleId, name: 'SmartWay' } : null,
});
const vehicle = { id: 1, name: 'SmartWay', location: 'Campo', readings: [], summary: { plate: 'AAA', hours: '5 h' } } as unknown as Vehicle;

describe('machine rows', () => {
  it('uses the id and name of the machine with the data of its vehicle', () => {
    const [linked, manual, waiting] = toMachineRows([machine(7, 'La roja', 1), machine(1, 'A mano'), machine(8, 'Sin reporte', 99)], [vehicle]);
    expect(linked).toMatchObject({ id: 7, name: 'La roja', location: 'Campo', summary: { plate: 'AAA', hours: '5 h' } });
    // El id de esta máquina coincide con el de un vehículo ajeno: no debe tomar sus datos.
    expect(manual).toMatchObject({ id: 1, location: null, summary: { hours: null } });
    expect(waiting.lastMessageAt).toBeNull();
    expect(toMachineRows([machine(7, 'La roja', 1, 'BBB')], [vehicle])[0].summary.plate).toBe('BBB');
  });

  it('assigns each fault to the machine and drops those of deleted machines', () => {
    const fault = (vehicleId: number) => ({ vehicleId, vehicleName: 'SmartWay', code: 'P1' }) as Fault;
    expect(toMachineFaults([fault(1), fault(2)], [machine(7, 'La roja', 1)])).toMatchObject([{ vehicleId: 7, vehicleName: 'La roja' }]);
  });
});
