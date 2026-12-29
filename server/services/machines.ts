// Máquinas de la empresa, su foto y su vínculo con los vehículos de SmartWay.
import { type Transaction, UniqueConstraintError } from 'sequelize';
import { MAX_MACHINE_NAME, type Machine as MachineData, type MachineInput, type MachinePayload, type VehicleOption } from '../../shared/machines.js';
import type { Vehicle } from '../../shared/types.js';
import { inTransaction } from '../db.js';
import { HttpError } from '../middleware/errorHandler.js';
import { Machine, MachinePhoto, MachineSource, type User } from '../models/index.js';

const SMARTWAY = { provider: 'smartway' } as const;
/** Todo menos la imagen, que se pide aparte. */
const details = [MachineSource, { model: MachinePhoto, attributes: ['machineId', 'updatedAt'] }];

const toMachine = (row: Machine): MachineData => {
  const source = row.sources?.find(({ provider }) => provider === SMARTWAY.provider);
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    brand: row.brand,
    model: row.modelName,
    plate: row.plate,
    notes: row.notes,
    vehicle: source ? { id: Number(source.externalId), name: source.externalName } : null,
    photoVersion: row.photo ? (row.photo.updatedAt as Date).getTime() : null,
  };
};

const toRow = ({ name, type, brand, model, plate, notes }: MachineInput) => ({ name, type, brand, modelName: model, plate, notes });

async function findMachine(id: number, transaction?: Transaction, include?: typeof details) {
  const machine = await Machine.findByPk(id, { transaction, include });
  if (!machine) throw new HttpError(404, 'Esa máquina no existe.');
  return machine;
}

const readMachine = async (id: number) => toMachine(await findMachine(id, undefined, details));

/** Convierte el choque con el índice único del nombre en un mensaje para el formulario. */
function explainDuplicate(err: unknown): never {
  if (err instanceof UniqueConstraintError) {
    const message = 'Ya hay una máquina con ese nombre';
    throw new HttpError(409, `${message}.`, { name: message });
  }
  throw err;
}

export async function listMachines(): Promise<MachineData[]> {
  const machines = (await Machine.findAll({ include: details })).map(toMachine);
  return machines.sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true }));
}

export async function createMachine({ vehicleId, ...input }: MachinePayload): Promise<MachineData> {
  const id = await inTransaction(async (transaction) => {
    const machine = await Machine.create(toRow(input), { transaction });
    if (vehicleId) await assignVehicle(machine.id, vehicleId, transaction);
    return machine.id;
  }).catch(explainDuplicate);
  return readMachine(id);
}

export async function updateMachine(id: number, { vehicleId, ...input }: MachinePayload): Promise<MachineData> {
  await inTransaction(async (transaction) => {
    const machine = await findMachine(id, transaction);
    await machine.update(toRow(input), { transaction });
    if (vehicleId !== undefined) await assignVehicle(id, vehicleId, transaction);
  }).catch(explainDuplicate);
  return readMachine(id);
}

/** La saca de los listados. La fila, su vehículo y sus consumos se conservan en la base. */
export async function deleteMachine(id: number, user: User): Promise<void> {
  const [deleted] = await Machine.update({ deletedAt: new Date(), deletedBy: user.username }, { where: { id } });
  if (!deleted) throw new HttpError(404, 'Esa máquina no existe.');
}

/** Los vehículos que informó SmartWay, con la máquina que los tiene. */
export async function listVehicleOptions(): Promise<VehicleOption[]> {
  const sources = await MachineSource.findAll({ where: SMARTWAY, include: Machine });
  return sources
    .map(({ externalId, externalName, machine }) => ({ id: Number(externalId), name: externalName, machine: machine ? { id: machine.id, name: machine.name } : null }))
    .sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true }));
}

const link = (machineId: number, { externalId, externalName }: Pick<MachineSource, 'externalId' | 'externalName'>, transaction: Transaction) =>
  MachineSource.create({ ...SMARTWAY, machineId, externalId, externalName }, { transaction });

/**
 * Pasa un vehículo a esta máquina, o la deja sin vehículo. El que tenía antes nunca queda suelto: va a la máquina que
 * cede el suyo o, si no hay, a una nueva.
 */
async function assignVehicle(machineId: number, vehicleId: number | null, transaction: Transaction) {
  const current = await MachineSource.findOne({ where: { ...SMARTWAY, machineId }, transaction });
  if ((current && Number(current.externalId)) === vehicleId) return;

  const wanted = vehicleId === null ? null : await MachineSource.findOne({ where: { ...SMARTWAY, externalId: String(vehicleId) }, include: Machine, transaction });
  if (vehicleId !== null && !wanted) {
    const message = 'SmartWay no informa ese vehículo';
    throw new HttpError(400, `${message}.`, { vehicleId: message });
  }
  await current?.destroy({ transaction });
  await wanted?.destroy({ transaction });
  if (wanted) await link(machineId, wanted, transaction);
  if (!current) return;
  // machine es null si se eliminó: ahí el vehículo no se vería más.
  if (wanted?.machine) await link(wanted.machineId, current, transaction);
  else await createFromVehicle(current, '', transaction);
}

async function createFromVehicle(source: Pick<MachineSource, 'externalId' | 'externalName'>, plate: string, transaction: Transaction) {
  let name = source.externalName.trim().slice(0, MAX_MACHINE_NAME);
  if (await Machine.count({ where: { name }, transaction })) {
    const suffix = ` (SmartWay ${source.externalId})`;
    name = name.slice(0, MAX_MACHINE_NAME - suffix.length) + suffix;
  }
  const machine = await Machine.create({ name, plate: plate.slice(0, 60) }, { transaction });
  await link(machine.id, source, transaction);
}

/** Crea una máquina por cada vehículo que todavía no tuvo una. A las que ya existen no les cambia nada. Devuelve cuántas creó. */
export async function createMissingMachines(vehicles: Vehicle[]): Promise<number> {
  if (!vehicles.length) return 0;
  const known = new Map((await MachineSource.findAll({ where: SMARTWAY })).map((source) => [source.externalId, source]));
  let created = 0;
  for (const vehicle of vehicles) {
    const externalId = String(vehicle.id);
    const source = known.get(externalId);
    const externalName = vehicle.name.slice(0, 255);
    if (source) {
      if (source.externalName !== externalName) await source.update({ externalName });
      continue;
    }
    try {
      await inTransaction((transaction) => createFromVehicle({ externalId, externalName }, vehicle.summary?.plate ?? '', transaction));
      created += 1;
    } catch (err) {
      // Otra instancia la creó a la vez, por ejemplo durante un despliegue. Si no, se reintenta en la próxima consulta.
      if (!(err instanceof UniqueConstraintError)) throw err;
    }
  }
  if (created) console.log(`[machines] Created from SmartWay: ${created}`);
  return created;
}

/** Tipo real de la imagen según sus primeros bytes: lo que declara quien la envía no alcanza. */
function imageType(data: Buffer): string | null {
  if (data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg';
  if (data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (data.toString('latin1', 0, 4) === 'RIFF' && data.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

export async function savePhoto(id: number, data: unknown): Promise<MachineData> {
  const mime = Buffer.isBuffer(data) ? imageType(data) : null;
  if (!mime) {
    const message = 'La foto tiene que ser JPG, PNG o WebP';
    throw new HttpError(400, `${message}.`, { photo: message });
  }
  await findMachine(id);
  await MachinePhoto.upsert({ machineId: id, mime, data });
  return readMachine(id);
}

export async function deletePhoto(id: number): Promise<MachineData> {
  await findMachine(id);
  await MachinePhoto.destroy({ where: { machineId: id } });
  return readMachine(id);
}

export async function readPhoto(id: number): Promise<MachinePhoto> {
  await findMachine(id);
  const photo = await MachinePhoto.findByPk(id);
  if (!photo) throw new HttpError(404, 'Esa máquina no tiene foto.');
  return photo;
}
