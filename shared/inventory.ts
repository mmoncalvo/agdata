// Reglas y tipos del inventario. Los usan los formularios y el servidor, así no se contradicen.
export const ITEM_TYPES = { supply: 'Insumo', part: 'Repuesto' } as const;
export type ItemType = keyof typeof ITEM_TYPES;

export const MOVEMENT_TYPES = { in: 'Entrada', out: 'Salida' } as const;
export type MovementType = keyof typeof MOVEMENT_TYPES;

export const UNITS = ['unidad', 'litro', 'kg', 'tonelada', 'metro', 'bolsa', 'bidón', 'tambor', 'caja', 'juego'] as const;

const PLURALS: Record<string, string> = { kg: 'kg', unidad: 'unidades', bidón: 'bidones', tambor: 'tambores' };
/** "1 bolsa", "85 bolsas", "640 kg". */
export const unitFor = (value: number, unit: string) => (value === 1 ? unit : (PLURALS[unit] ?? `${unit}s`));

/** Sugerencias del formulario: se puede escribir cualquier otra categoría. */
export const SUGGESTED_CATEGORIES: Record<ItemType, string[]> = {
  supply: ['Combustibles', 'Fertilizantes', 'Fitosanitarios', 'Fluidos y aditivos', 'Lubricantes', 'Semillas', 'Taller y seguridad'],
  part: ['Correas y cadenas', 'Cosecha', 'Eléctrico', 'Filtros', 'Hidráulica', 'Neumáticos', 'Picos y boquillas', 'Retenes y juntas', 'Rodamientos', 'Siembra'],
};

/** Las cantidades admiten hasta 3 decimales. */
export const MAX_QUANTITY = 99_999_999;

export interface ItemInput {
  name: string;
  type: ItemType;
  category: string;
  unit: string;
  /** 0 = solo avisa cuando se termina. */
  minStock: number;
  /** Depósito. Vacío = sin definir. */
  location: string;
}

/** Un ítem en un depósito. El mismo producto en dos depósitos son dos ítems, cada uno con su stock. */
export interface InventoryItem extends ItemInput {
  id: number;
  /** Solo cambia con movimientos. */
  stock: number;
  /** Quién registró el último movimiento, o null si no hay ninguno. */
  lastMovementBy: string | null;
}

export interface MovementInput {
  type: MovementType;
  quantity: number;
  /** Motivo, por ejemplo "Service de 250 h". */
  note: string;
  /**
   * En una salida, la máquina donde se usa, o null si es para uso general: hay que elegir una de las dos cosas.
   * En una entrada, la máquina que lo devuelve, si es una devolución.
   */
  machineId?: number | null;
}

export interface InventoryMovement extends Omit<MovementInput, 'machineId'> {
  id: number;
  /** null si no es de ninguna máquina. */
  machine: { id: number; name: string; deleted: boolean } | null;
  /** Salida registrada como uso general. En las anteriores a que existieran las máquinas no se sabe: quedan en false. */
  generalUse: boolean;
  /** Stock del ítem después de este movimiento. */
  stockAfter: number;
  /** Quién lo registró: su nombre actual o, si la cuenta se eliminó, el que tenía. */
  username: string;
  createdAt: string;
}

/** Respuesta de POST /api/inventory/:id/movements */
export interface MovementResult {
  item: InventoryItem;
  movement: InventoryMovement;
}

/** GET /api/machines/:id/movements: lo que salió para una máquina y lo que devolvió. */
export interface MachineMovement extends InventoryMovement {
  item: Pick<InventoryItem, 'id' | 'name' | 'unit'>;
}

/** Lo que usó una máquina de cada ítem: salidas menos devoluciones, de mayor a menor cantidad de movimientos. */
export function consumptionByItem(movements: MachineMovement[]) {
  const totals = new Map<number, { item: MachineMovement['item']; quantity: number; count: number }>();
  for (const { item, type, quantity } of movements) {
    const total = totals.get(item.id) ?? { item, quantity: 0, count: 0 };
    total.quantity = Math.round((total.quantity + (type === 'out' ? quantity : -quantity)) * 1000) / 1000;
    total.count += 1;
    totals.set(item.id, total);
  }
  return [...totals.values()].sort((a, b) => b.count - a.count || a.item.name.localeCompare(b.item.name, 'es', { numeric: true }));
}

export type ItemErrors = Partial<Record<keyof ItemInput | 'initialStock', string>>;
export type MovementErrors = Partial<Record<keyof MovementInput, string>>;

/** Un mensaje si la cantidad no es válida. Cero sí vale: cada formulario decide si lo acepta. */
export function quantityError(value: number): string | undefined {
  if (!Number.isFinite(value)) return 'Escribí un número';
  if (value < 0) return 'No puede ser negativo';
  if (value > MAX_QUANTITY) return 'Es demasiado grande';
  if (Math.abs(value * 1000 - Math.round(value * 1000)) > 1e-4) return 'Hasta 3 decimales';
  return undefined;
}

const isKeyOf = (options: object, value: unknown) => typeof value === 'string' && Object.hasOwn(options, value);

/** Devuelve un mensaje por campo inválido. Sin errores, el objeto queda vacío. */
export function validateItem(input: ItemInput): ItemErrors {
  const errors: ItemErrors = {};
  if (!input.name.trim()) errors.name = 'Escribí un nombre';
  else if (input.name.trim().length > 120) errors.name = 'Máximo 120 caracteres';
  if (!isKeyOf(ITEM_TYPES, input.type)) errors.type = 'Elegí insumo o repuesto';
  if (input.category.trim().length > 60) errors.category = 'Máximo 60 caracteres';
  if (!(UNITS as readonly string[]).includes(input.unit)) errors.unit = 'Elegí una unidad';
  if (input.location.trim().length > 60) errors.location = 'Máximo 60 caracteres';
  const minStock = quantityError(input.minStock);
  if (minStock) errors.minStock = minStock;
  return errors;
}

export function validateMovement(input: MovementInput): MovementErrors {
  const errors: MovementErrors = {};
  if (!isKeyOf(MOVEMENT_TYPES, input.type)) errors.type = 'Elegí entrada o salida';
  const quantity = quantityError(input.quantity) ?? (input.quantity === 0 ? 'Tiene que ser mayor que cero' : undefined);
  if (quantity) errors.quantity = quantity;
  if (input.note.trim().length > 200) errors.note = 'Máximo 200 caracteres';
  if (input.machineId === undefined ? input.type === 'out' : input.machineId !== null && !(Number.isSafeInteger(input.machineId) && input.machineId > 0)) {
    errors.machineId = 'Elegí una máquina o "Uso general"';
  }
  return errors;
}

/**
 * Número escrito a la española: "1,5", "1.500" (mil quinientos) o "1.500,25". También acepta "1.5".
 * NaN si está vacío o no es un número.
 */
export function parseQuantity(text: string): number {
  const value = text.trim();
  if (/^[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(value)) return Number(value.replaceAll('.', '').replace(',', '.'));
  return /^\d+([.,]\d+)?$/.test(value) ? Number(value.replace(',', '.')) : NaN;
}

export type StockStatus = 'ok' | 'low' | 'empty';

export function stockStatus({ stock, minStock }: Pick<InventoryItem, 'stock' | 'minStock'>): StockStatus {
  if (stock === 0) return 'empty';
  return stock < minStock ? 'low' : 'ok';
}
