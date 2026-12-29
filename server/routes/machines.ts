import express, { Router, type Request } from 'express';
import { MAX_PHOTO_BYTES, validateMachine, type MachinePayload } from '../../shared/machines.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';
import { currentUser, requireMachineManager } from '../middleware/requireAuth.js';
import { createMachine, deleteMachine, deletePhoto, listMachines, listVehicleOptions, readPhoto, savePhoto, updateMachine } from '../services/machines.js';
import { listMachineMovements } from '../services/inventory.js';
import { bodyOf, reject, text } from '../services/request.js';
import { ok } from '../services/response.js';

export const machineRoutes = Router();
machineRoutes.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

function idOf(req: Request) {
  if (!/^\d{1,9}$/.test(req.params.id)) throw new HttpError(404, 'Esa máquina no existe.');
  return Number(req.params.id);
}

function machineInput(req: Request): MachinePayload {
  const body = bodyOf(req);
  const input: MachinePayload = {
    name: text(body.name),
    type: text(body.type) as MachinePayload['type'],
    brand: text(body.brand),
    model: text(body.model),
    plate: text(body.plate),
    notes: text(body.notes),
  };
  const { vehicleId } = body;
  const validVehicle = vehicleId === undefined || vehicleId === null || (Number.isSafeInteger(vehicleId) && (vehicleId as number) > 0);
  reject({ ...validateMachine(input), vehicleId: validVehicle ? undefined : 'Elegí un vehículo de la lista' });
  return { ...input, vehicleId: vehicleId as MachinePayload['vehicleId'] };
}

machineRoutes.get('/', asyncHandler(async (_req, res) => ok(res, await listMachines())));

machineRoutes.get('/vehicles', requireMachineManager, asyncHandler(async (_req, res) => ok(res, await listVehicleOptions())));

machineRoutes.post('/', requireMachineManager, asyncHandler(async (req, res) => ok(res, await createMachine(machineInput(req)), 201)));

machineRoutes.put('/:id', requireMachineManager, asyncHandler(async (req, res) => ok(res, await updateMachine(idOf(req), machineInput(req)))));

machineRoutes.delete('/:id', requireMachineManager, asyncHandler(async (req, res) => {
  await deleteMachine(idOf(req), currentUser(req));
  ok(res, null);
}));

machineRoutes.get('/:id/movements', asyncHandler(async (req, res) => ok(res, await listMachineMovements(idOf(req)))));

machineRoutes.get('/:id/photo', asyncHandler(async (req, res) => {
  const { mime, data } = await readPhoto(idOf(req));
  // La web agrega la versión de la foto a la dirección: una foto nueva es otra dirección.
  res.setHeader('Cache-Control', 'private, max-age=31536000, immutable');
  res.type(mime).send(data);
}));

// El cuerpo es la imagen misma, con su propio límite de tamaño.
machineRoutes.put('/:id/photo', requireMachineManager, express.raw({ type: 'image/*', limit: MAX_PHOTO_BYTES }), asyncHandler(async (req, res) => {
  ok(res, await savePhoto(idOf(req), req.body));
}));

machineRoutes.delete('/:id/photo', requireMachineManager, asyncHandler(async (req, res) => ok(res, await deletePhoto(idOf(req)))));
