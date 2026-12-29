import { SUGGESTED_CATEGORIES, type InventoryItem, type ItemType } from '../../shared/inventory';

const unique = (values: string[]) => [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));

/** Categorías sugeridas para un tipo, más las que ya usan sus ítems. */
export const categoriesFor = (type: ItemType, items: InventoryItem[]) =>
  unique([...SUGGESTED_CATEGORIES[type], ...items.filter((item) => item.type === type).map((item) => item.category)]);

/** Depósitos en uso, de insumos y de repuestos. */
export const locationsOf = (items: InventoryItem[]) => unique(items.map((item) => item.location));

/**
 * Categoría que queda al cambiar el tipo en el formulario. Una propia del tipo anterior ("Filtros" en un insumo)
 * se vacía; una escrita a mano se conserva. Al volver al tipo guardado, un campo vacío recupera su categoría.
 */
export function categoryAfterTypeChange(category: string, from: ItemType, to: ItemType, items: InventoryItem[], saved: InventoryItem | null) {
  const kept = categoriesFor(from, items).includes(category) && !categoriesFor(to, items).includes(category) ? '' : category;
  return kept || (saved?.type === to ? saved.category : '');
}
