import { beforeEach, describe, expect, it, vi } from 'vitest';
import { config } from '../server/config.js';
import { initDb } from '../server/db.js';
import { InventoryItem, InventoryMovement, User } from '../server/models/index.js';
import { quantityError, stockStatus, validateItem } from '../shared/inventory.js';
import { listItems, listMovements } from '../server/services/inventory.js';
import { seedIfEmpty } from '../server/services/seed.js';
import { seedInventoryIfEmpty } from '../server/services/seedInventory.js';
import { checkCredentials, saveUser } from '../server/services/users.js';

const sqlite = config.database;

beforeEach(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  config.database = sqlite;
  config.adminPassword = '';
  await initDb({ reset: true });
});

describe('seedIfEmpty', () => {
  it('creates admin / admin and the demo operators on an empty SQLite database, only once', async () => {
    await seedIfEmpty();
    await seedIfEmpty();
    expect(await User.count()).toBe(4);
    expect((await checkCredentials('admin', 'admin'))?.role).toBe('admin');
    for (const name of ['red', 'green', 'blue']) expect((await checkCredentials(name, `${name}123`))?.role).toBe('operator');
  });

  it('adds the demo operators next to an existing admin, without touching an account that uses one of their names', async () => {
    await saveUser('jefa', 'una clave larga', { role: 'admin' });
    await saveUser('red', 'otra clave larga', { role: 'admin' });
    await seedIfEmpty();
    expect((await checkCredentials('red', 'otra clave larga'))?.role).toBe('admin');
    expect((await User.findAll({ order: [['username', 'ASC']] })).map((user) => user.username)).toEqual(['blue', 'green', 'jefa', 'red']);
  });

  it('does not bring back a deleted demo operator while others remain', async () => {
    await seedIfEmpty();
    await User.destroy({ where: { username: 'red' } });
    await seedIfEmpty();
    expect(await User.count({ where: { username: 'red' } })).toBe(0);
  });

  it('does nothing when there are users', async () => {
    await saveUser('ana', 'una clave larga');
    await seedIfEmpty();
    expect(await User.count({ where: { username: 'admin' } })).toBe(0);
  });

  it('never creates the known admin password on Postgres', async () => {
    config.database = { dialect: 'postgres', url: 'postgres://unused', ssl: false };
    await seedIfEmpty();
    expect(await User.count()).toBe(0);
    // El inventario de ejemplo no depende del motor (acá las consultas siguen yendo a SQLite).
    expect(await InventoryItem.count()).toBeGreaterThan(80);

    config.adminPassword = 'admin';
    await expect(seedIfEmpty()).rejects.toThrow('al menos');

    config.adminPassword = 'una clave larga';
    await seedIfEmpty();
    expect((await checkCredentials('admin', 'una clave larga'))?.role).toBe('admin');
    expect(await User.count()).toBe(4);
  });

  it('adds the operators and their movements to a database that already has the demo inventory, only once', async () => {
    await saveUser('admin', 'una clave larga', { role: 'admin' });
    await seedInventoryIfEmpty('admin');
    const before = await InventoryMovement.count();
    config.database = { dialect: 'postgres', url: 'postgres://unused', ssl: false };
    await seedIfEmpty();
    await seedIfEmpty();
    for (const name of ['red', 'green', 'blue']) {
      const user = await checkCredentials(name, `${name}123`);
      expect(user?.role).toBe('operator');
      expect(await InventoryMovement.count({ where: { userId: user!.id } })).toBe(2);
    }
    expect(await InventoryMovement.count()).toBe(before + 6);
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

  it('keeps going when another instance loads the demo inventory first', async () => {
    await seedIfEmpty();
    const items = await InventoryItem.count();
    vi.spyOn(InventoryItem, 'count').mockResolvedValueOnce(0 as never);
    await seedIfEmpty();
    expect(await InventoryItem.count()).toBe(items);
  });

  it('does not reload the demo inventory after every item was deleted', async () => {
    const item = await InventoryItem.create({ name: 'Propio', type: 'part', unit: 'unidad' });
    await item.destroy();
    await seedIfEmpty();
    expect(await InventoryItem.count()).toBe(0);
  });

  it('keeps an inventory that already has items', async () => {
    await InventoryItem.create({ name: 'Propio', type: 'part', unit: 'unidad' });
    await seedIfEmpty();
    expect(await InventoryItem.count()).toBe(1);
  });
});
