import { Router, type Request } from 'express';
import { quantityError, validateItem, validateMovement, type ItemInput, type MovementInput } from '../../shared/inventory.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';
import { currentUser, requireItemManager } from '../middleware/requireAuth.js';
import { createItem, deleteItem, listItems, listMovements, registerMovement, updateItem } from '../services/inventory.js';
import { ok } from '../services/response.js';

export const inventoryRoutes = Router();
inventoryRoutes.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

const bodyOf = (req: Request) => (req.body ?? {}) as Record<string, unknown>;
const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
const number = (value: unknown) => (typeof value === 'number' ? value : NaN);

function idOf(req: Request) {
  if (!/^\d{1,9}$/.test(req.params.id)) throw new HttpError(404, 'Ese ítem no existe.');
  return Number(req.params.id);
}

function reject(errors: Record<string, string | undefined>) {
  const fields = Object.fromEntries(Object.entries(errors).filter((entry): entry is [string, string] => !!entry[1]));
  if (Object.keys(fields).length) throw new HttpError(400, 'Revisá los campos marcados.', fields);
}

function itemInput(body: Record<string, unknown>): ItemInput {
  return {
    name: text(body.name),
    type: text(body.type) as ItemInput['type'],
    category: text(body.category),
    unit: text(body.unit),
    minStock: number(body.minStock ?? 0),
    location: text(body.location),
  };
}

inventoryRoutes.get('/', asyncHandler(async (_req, res) => ok(res, await listItems())));

inventoryRoutes.post('/', requireItemManager, asyncHandler(async (req, res) => {
  const body = bodyOf(req);
  const input = itemInput(body);
  const initialStock = number(body.initialStock ?? 0);
  reject({ ...validateItem(input), initialStock: quantityError(initialStock) });
  ok(res, await createItem(input, initialStock, currentUser(req)), 201);
}));

inventoryRoutes.put('/:id', requireItemManager, asyncHandler(async (req, res) => {
  const input = itemInput(bodyOf(req));
  reject(validateItem(input));
  ok(res, await updateItem(idOf(req), input));
}));

inventoryRoutes.delete('/:id', requireItemManager, asyncHandler(async (req, res) => {
  await deleteItem(idOf(req), currentUser(req));
  ok(res, null);
}));

inventoryRoutes.get('/:id/movements', asyncHandler(async (req, res) => ok(res, await listMovements(idOf(req)))));

inventoryRoutes.post('/:id/movements', asyncHandler(async (req, res) => {
  const body = bodyOf(req);
  const input: MovementInput = { type: text(body.type) as MovementInput['type'], quantity: number(body.quantity), note: text(body.note) };
  reject(validateMovement(input));
  ok(res, await registerMovement(idOf(req), input, currentUser(req)), 201);
}));
