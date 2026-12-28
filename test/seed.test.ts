import { beforeEach, describe, expect, it, vi } from 'vitest';
import { config } from '../server/config.js';
import { initDb } from '../server/db.js';
import { InventoryItem, InventoryMovement, User } from '../server/models/index.js';
import { quantityError, stockStatus, validateItem } from '../shared/inventory.js';
import { listItems, listMovements } from '../server/services/inventory.js';
import { seedIfEmpty } from '../server/services/seed.js';
import { checkCredentials, saveUser } from '../server/services/users.js';

const sqlite = config.database;

beforeEach(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  config.database = sqlite;
  config.adminPassword = '';
  config.seedDemoInventory = false;
  await initDb({ reset: true });
});

describe('seedIfEmpty', () => {
  it('creates admin / admin on an empty SQLite database, only once', async () => {
    await seedIfEmpty();
    await seedIfEmpty();
    expect(await User.count()).toBe(1);
    expect(await checkCredentials('admin', 'admin')).not.toBeNull();
  });

  it('does nothing when there are users', async () => {
    await saveUser('ana', 'una clave larga');
    await seedIfEmpty();
    expect(await User.count({ where: { username: 'admin' } })).toBe(0);
  });

  it('never creates the known password on Postgres', async () => {
    config.database = { dialect: 'postgres', url: 'postgres://unused', ssl: false };
    await seedIfEmpty();
    expect(await User.count()).toBe(0);
    expect(await InventoryItem.count()).toBe(0);

    config.adminPassword = 'admin';
    await expect(seedIfEmpty()).rejects.toThrow('al menos');

    config.adminPassword = 'una clave larga';
    await seedIfEmpty();
    expect(await checkCredentials('admin', 'una clave larga')).not.toBeNull();
  });

  it('loads the demo inventory once, with valid items and a history that adds up', async () => {
    await saveUser('ana', 'una clave larga');
    await seedIfEmpty();
    const items = await listItems();
    const movements = await InventoryMovement.count();
    expect(items.length).toBeGreaterThan(80);
    for (const item of items) {
      expect(validateItem(item), item.name).toEqual({});
      let stock = 0;
      const history = (await listMovements(item.id)).reverse();
      for (const [index, move] of history.entries()) {
        stock = Math.round((stock + (move.type === 'in' ? move.quantity : -move.quantity)) * 1000) / 1000;
        expect(quantityError(move.stockAfter), item.name).toBeUndefined();
        expect(move.stockAfter, item.name).toBe(stock);
        if (index) expect(move.createdAt > history[index - 1].createdAt, item.name).toBe(true);
      }
      expect(item.stock, item.name).toBe(stock);
    }
    // El ejemplo tiene que mostrar los avisos de stock, sin que todo esté en rojo.
    const low = items.filter((item) => stockStatus(item) !== 'ok').length;
    expect(low).toBeGreaterThan(5);
    expect(low).toBeLessThan(items.length / 3);

    await seedIfEmpty();
    expect([await InventoryItem.count(), await InventoryMovement.count()]).toEqual([items.length, movements]);
  });

  it('skips the demo inventory when the dialect is Postgres, unless asked to (queries still run on SQLite)', async () => {
    config.database = { dialect: 'postgres', url: 'postgres://unused', ssl: false };
    await seedIfEmpty();
    expect(await InventoryItem.count()).toBe(0);

    config.seedDemoInventory = true;
    await seedIfEmpty();
    const items = await InventoryItem.count();
    expect(items).toBeGreaterThan(80);
    await seedIfEmpty();
    expect(await InventoryItem.count()).toBe(items);
  });

  it('keeps going when another instance loads the demo inventory first', async () => {
    await seedIfEmpty();
    const items = await InventoryItem.count();
    vi.spyOn(InventoryItem, 'count').mockResolvedValueOnce(0 as never);
    await seedIfEmpty();
    expect(await InventoryItem.count()).toBe(items);
  });

  it('keeps an inventory that already has items', async () => {
    await InventoryItem.create({ name: 'Propio', type: 'part', unit: 'unidad' });
    await seedIfEmpty();
    expect(await InventoryItem.count()).toBe(1);
  });
});
