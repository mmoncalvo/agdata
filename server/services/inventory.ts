// Inventario de insumos y repuestos. El stock solo cambia con movimientos, para que siempre se pueda explicar.
import { literal, Op, Transaction, UniqueConstraintError } from 'sequelize';
import type {
  InventoryItem as Item,
  InventoryMovement as Movement,
  ItemInput,
  MovementInput,
  MovementResult,
} from '../../shared/inventory.js';
import { sequelize } from '../db.js';
import { HttpError } from '../middleware/errorHandler.js';
import { InventoryItem, InventoryMovement, User } from '../models/index.js';

const nameOf = (row: InventoryMovement) => row.user?.username ?? row.username;

const toItem = (row: InventoryItem, lastMovementBy: string | null): Item => ({
  id: row.id,
  name: row.name,
  type: row.type,
  category: row.category,
  unit: row.unit,
  location: row.location,
  stock: Number(row.stock),
  minStock: Number(row.minStock),
  lastMovementBy,
});

const toMovement = (row: InventoryMovement): Movement => ({
  id: row.id,
  type: row.type,
  quantity: Number(row.quantity),
  stockAfter: Number(row.stockAfter),
  note: row.note,
  username: nameOf(row),
  createdAt: (row.createdAt as Date).toISOString(),
});

/** El primer comando toma el bloqueo de escritura: en SQLite, sin esto, dos movimientos a la vez pueden fallar. */
const inTransaction = <T>(work: (transaction: Transaction) => Promise<T>) =>
  sequelize.transaction({ type: Transaction.TYPES.IMMEDIATE }, work);

async function findItem(id: number, transaction?: Transaction) {
  const item = await InventoryItem.findByPk(id, { transaction });
  if (!item) throw new HttpError(404, 'Ese ítem no existe.');
  return item;
}

async function readItem(id: number, transaction?: Transaction): Promise<Item> {
  const item = await findItem(id, transaction);
  const last = await InventoryMovement.findOne({ where: { itemId: id }, include: User, order: [['id', 'DESC']], transaction });
  return toItem(item, last && nameOf(last));
}

/** Convierte el choque con el índice único (nombre + depósito) en un mensaje para el formulario. */
function explainDuplicate(err: unknown): never {
  if (err instanceof UniqueConstraintError) {
    const message = 'Ya hay un ítem con ese nombre en ese depósito';
    throw new HttpError(409, `${message}.`, { name: message });
  }
  throw err;
}

export async function listItems(): Promise<Item[]> {
  const lastIds = literal('(SELECT MAX(id) FROM inventory_movements GROUP BY item_id)');
  const [rows, last] = await Promise.all([
    InventoryItem.findAll(),
    InventoryMovement.findAll({ where: { id: { [Op.in]: lastIds } }, include: User }),
  ]);
  const lastBy = new Map(last.map((movement) => [movement.itemId, nameOf(movement)]));
  const items = rows.map((row) => toItem(row, lastBy.get(row.id) ?? null));
  return items.sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true }));
}

/** El stock inicial queda como primera entrada del historial. */
export async function createItem(input: ItemInput, initialStock: number, user: User): Promise<Item> {
  return inTransaction(async (transaction) => {
    const { id } = await InventoryItem.create({ ...input }, { transaction });
    if (initialStock > 0) await applyMovement(id, { type: 'in', quantity: initialStock, note: 'Stock inicial' }, user, transaction);
    return readItem(id, transaction);
  }).catch(explainDuplicate);
}

export async function updateItem(id: number, input: ItemInput): Promise<Item> {
  const item = await findItem(id);
  // Solo los datos del ítem: el stock no se guarda acá, para no pisar un movimiento simultáneo.
  await item.update({ ...input }).catch(explainDuplicate);
  return readItem(id);
}

/** Elimina el ítem con todo su historial. */
export async function deleteItem(id: number): Promise<void> {
  await inTransaction(async (transaction) => {
    // El bloqueo hace esperar a un movimiento simultáneo, para que no quede uno sin su ítem.
    const item = await InventoryItem.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!item) throw new HttpError(404, 'Ese ítem no existe.');
    await InventoryMovement.destroy({ where: { itemId: id }, transaction });
    await item.destroy({ transaction });
  });
}

export async function listMovements(id: number): Promise<Movement[]> {
  await findItem(id);
  return (await InventoryMovement.findAll({ where: { itemId: id }, include: User, order: [['id', 'DESC']] })).map(toMovement);
}

export const registerMovement = (id: number, input: MovementInput, user: User): Promise<MovementResult> =>
  inTransaction((transaction) => applyMovement(id, input, user, transaction));

/**
 * Ajusta el stock y guarda el movimiento, o ninguna de las dos cosas. La base hace la cuenta y comprueba
 * que alcance en un solo comando: dos salidas simultáneas nunca dejan el stock en negativo.
 */
async function applyMovement(id: number, input: MovementInput, user: User, transaction: Transaction): Promise<MovementResult> {
  // toFixed: el valor va dentro del SQL, así que solo puede ser un número. ROUND evita restos como 0,30000000000000004.
  const change = (input.type === 'in' ? input.quantity : -input.quantity).toFixed(3);
  const result = `ROUND(stock + (${change}), 3)`;
  const [updated] = await InventoryItem.update(
    { stock: literal(result) },
    { where: { [Op.and]: [{ id }, literal(`${result} >= 0`)] }, transaction },
  );
  const item = await findItem(id, transaction);
  if (!updated) {
    const message = `Solo hay ${Number(item.stock).toLocaleString('es', { maximumFractionDigits: 3 })} en stock`;
    throw new HttpError(409, `${message}.`, { quantity: message });
  }
  const movement = await InventoryMovement.create({ ...input, itemId: id, stockAfter: item.stock, userId: user.id, username: user.username }, { transaction });
  return { item: toItem(item, user.username), movement: toMovement(movement) };
}
