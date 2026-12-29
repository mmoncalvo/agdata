// Reglas y tipos de las máquinas. Los usan los formularios y el servidor, así no se contradicen.
// "Máquina" es lo que administra la empresa en Agdata; "vehículo", lo que informa SmartWay sobre ella.
export const MACHINE_TYPES = {
  harvester: 'Cosechadora',
  tractor: 'Tractor',
  sprayer: 'Pulverizadora',
  seeder: 'Sembradora',
  implement: 'Implemento',
  truck: 'Camión',
  pickup: 'Camioneta',
  other: 'Otro',
} as const;
export type MachineType = keyof typeof MACHINE_TYPES;

export const machineTypeLabel = (type: MachineType | '') => (type ? MACHINE_TYPES[type] : 'Sin definir');

export interface MachineInput {
  name: string;
  /** Vacío solo en las que se crearon desde SmartWay y nadie completó todavía. */
  type: MachineType | '';
  brand: string;
  model: string;
  plate: string;
  notes: string;
}

export interface Machine extends MachineInput {
  id: number;
  /** El vehículo de SmartWay que le da datos, o null si no tiene. */
  vehicle: { id: number; name: string } | null;
  /** Cambia con cada foto nueva; null si no tiene foto. */
  photoVersion: number | null;
}

/** Un vehículo de SmartWay y la máquina que lo tiene. */
export interface VehicleOption {
  id: number;
  name: string;
  /** null si la máquina que lo tenía se eliminó. */
  machine: { id: number; name: string } | null;
}

/** POST y PUT /api/machines. Sin vehicleId el vehículo no cambia; con null, la máquina queda sin vehículo. */
export type MachinePayload = MachineInput & { vehicleId?: number | null };

export type MachineErrors = Partial<Record<keyof MachineInput | 'vehicleId' | 'photo', string>>;

export const MAX_MACHINE_NAME = 120;
/** La web achica la foto antes de enviarla: queda muy por debajo de esto. */
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

/** Devuelve un mensaje por campo inválido. Sin errores, el objeto queda vacío. */
export function validateMachine(input: MachineInput): MachineErrors {
  const errors: MachineErrors = {};
  if (!input.name.trim()) errors.name = 'Escribí un nombre';
  else if (input.name.trim().length > MAX_MACHINE_NAME) errors.name = `Máximo ${MAX_MACHINE_NAME} caracteres`;
  if (!Object.hasOwn(MACHINE_TYPES, input.type)) errors.type = 'Elegí un tipo';
  for (const field of ['brand', 'model', 'plate'] as const) {
    if (input[field].trim().length > 60) errors[field] = 'Máximo 60 caracteres';
  }
  if (input.notes.trim().length > 500) errors.notes = 'Máximo 500 caracteres';
  return errors;
}
