import { describe, expect, it } from 'vitest';
import { SUGGESTED_CATEGORIES, type InventoryItem } from '../shared/inventory';
import { categoriesFor, categoryAfterTypeChange, locationsOf } from '../src/lib/item-options';

const item = (data: Partial<InventoryItem>): InventoryItem => ({
  id: 1, name: 'Ítem', type: 'supply', category: '', unit: 'unidad', location: '', minStock: 0, stock: 0, lastMovementBy: null, ...data,
});
const oil = item({ category: 'Lubricantes', location: 'Taller' });
const items = [oil, item({ id: 2, category: 'Riego', location: 'Galpón' }), item({ id: 3, type: 'part', category: 'Filtros', location: 'Taller' })];

describe('item form options', () => {
  it('offers every suggested category plus the ones in use for that type', () => {
    expect(categoriesFor('supply', items)).toEqual([...SUGGESTED_CATEGORIES.supply, 'Riego'].sort((a, b) => a.localeCompare(b, 'es')));
    expect(categoriesFor('part', items)).not.toContain('Riego');
  });

  it('offers locations of both types, without repeats or blanks', () => {
    expect(locationsOf([...items, item({ id: 4 })])).toEqual(['Galpón', 'Taller']);
  });

  it('drops a category of the previous type and restores the saved one when going back', () => {
    expect(categoryAfterTypeChange('Lubricantes', 'supply', 'part', items, oil)).toBe('');
    expect(categoryAfterTypeChange('', 'part', 'supply', items, oil)).toBe('Lubricantes');
    expect(categoryAfterTypeChange('Filtros', 'part', 'supply', items, oil)).toBe('Lubricantes');
  });

  it('keeps a category typed by hand', () => {
    expect(categoryAfterTypeChange('Nueva', 'supply', 'part', items, null)).toBe('Nueva');
  });
});
