import type { Machine } from '@shared/machines';
import type { Fault, Vehicle } from '@shared/types';

/** Una máquina con los datos de su vehículo. id y name son los de la máquina, no los de SmartWay. */
export interface MachineRow extends Vehicle {
  machine: Machine;
}

const NO_DATA: Omit<Vehicle, 'id' | 'name'> = {
  lastMessageAt: null,
  location: null,
  position: null,
  readings: [],
  summary: { plate: null, norm: null, vin: null, state: null, speed: null, humidity: null, yield: null, distance: null, hours: null },
};

/** Une cada máquina con su vehículo. Las que no tienen, o cuyos datos todavía no llegaron, quedan sin mediciones. */
export function toMachineRows(machines: Machine[], vehicles: Vehicle[]): MachineRow[] {
  const byId = new Map(vehicles.map((vehicle) => [vehicle.id, vehicle]));
  return machines.map((machine) => {
    const data = (machine.vehicle && byId.get(machine.vehicle.id)) ?? NO_DATA;
    return { ...data, summary: { ...data.summary, plate: machine.plate || data.summary.plate }, id: machine.id, name: machine.name, machine };
  });
}

/** Las fallas con el id y el nombre de la máquina. Las de vehículos cuya máquina se eliminó quedan afuera. */
export function toMachineFaults(faults: Fault[], machines: Machine[]): Fault[] {
  const byVehicle = new Map(machines.flatMap((machine) => (machine.vehicle ? [[machine.vehicle.id, machine] as const] : [])));
  return faults.flatMap((fault) => {
    const machine = byVehicle.get(fault.vehicleId);
    return machine ? [{ ...fault, vehicleId: machine.id, vehicleName: machine.name }] : [];
  });
}
