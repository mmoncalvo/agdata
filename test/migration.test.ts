import { beforeEach, describe, expect, it } from 'vitest';
import { initDb, sequelize } from '../server/db.js';
import { InventoryItem, InventoryMovement, User } from '../server/models/index.js';

/** Deja la base como estaba antes de los roles: una cuenta y sus movimientos, sin las columnas nuevas. */
beforeEach(async () => {
  await initDb({ reset: true });
  await sequelize.query('DROP TABLE inventory_movements');
  await sequelize.query('DROP TABLE users');
  await sequelize.query(`CREATE TABLE users (id VARCHAR(255) PRIMARY KEY, username VARCHAR(255) NOT NULL UNIQUE, password_hash VARCHAR(255) NOT NULL,
    token_version INTEGER NOT NULL DEFAULT 0, created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL)`);
  await sequelize.query(`CREATE TABLE inventory_movements (id INTEGER PRIMARY KEY AUTOINCREMENT, item_id INTEGER NOT NULL, type VARCHAR(10) NOT NULL,
    quantity DECIMAL(14,3) NOT NULL, stock_after DECIMAL(14,3) NOT NULL, note VARCHAR(200) NOT NULL DEFAULT '', username VARCHAR(255) NOT NULL, created_at DATETIME NOT NULL)`);
  await sequelize.query("INSERT INTO users VALUES ('u1', 'ana', 'hash', 0, '2026-01-01', '2026-01-01')");
  await sequelize.query('DROP TABLE inventory_items');
  await sequelize.query(`CREATE TABLE inventory_items (id INTEGER PRIMARY KEY AUTOINCREMENT, name VARCHAR(120) NOT NULL, type VARCHAR(20) NOT NULL, category VARCHAR(60) NOT NULL DEFAULT '',
    unit VARCHAR(20) NOT NULL, location VARCHAR(60) NOT NULL DEFAULT '', stock DECIMAL(14,3) NOT NULL DEFAULT 0, min_stock DECIMAL(14,3) NOT NULL DEFAULT 0, created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL)`);
  await sequelize.query('CREATE UNIQUE INDEX inventory_items_name_location ON inventory_items (name, location)');
  await sequelize.query("INSERT INTO inventory_items (name, type, unit, stock, created_at, updated_at) VALUES ('Aceite', 'supply', 'litro', 3, '2026-01-01', '2026-01-01')");
  const id = 1;
  for (const [type, username] of [['in', 'ana'], ['out', 'borrado']]) {
    await sequelize.query(`INSERT INTO inventory_movements (item_id, type, quantity, stock_after, username, created_at) VALUES (${id}, '${type}', 1, 3, '${username}', '2026-01-02')`);
  }
});

describe('initDb on a database from before the roles', () => {
  it('keeps everyone an admin and links the movements to their accounts, once', async () => {
    await initDb();
    expect((await User.findOne())?.role).toBe('admin');
    const links = async () => (await InventoryMovement.findAll({ order: [['id', 'ASC']] })).map((m) => [m.username, m.userId]);
    expect(await links()).toEqual([['ana', 'u1'], ['borrado', null]]);

    // Los movimientos anteriores a las máquinas quedan sin máquina, no como uso general.
    expect((await InventoryMovement.findAll()).map((m) => [m.machineId, m.generalUse])).toEqual([[null, false], [null, false]]);

    // En el próximo arranque los operadores siguen siendo operadores.
    await User.create({ username: 'red', passwordHash: 'x', role: 'operator' });
    await initDb();
    expect((await User.findOne({ where: { username: 'red' } }))?.role).toBe('operator');

    // Un ítem eliminado libera su nombre; entre los que existen no se repite.
    const item = { name: 'Aceite', type: 'supply', unit: 'litro' };
    await expect(InventoryItem.create(item)).rejects.toThrow();
    await InventoryItem.destroy({ where: { name: 'Aceite' } });
    await InventoryItem.create(item);
    await expect(InventoryItem.create(item)).rejects.toThrow();

    await User.destroy({ where: { username: 'ana' } });
    expect(await links()).toEqual([['ana', null], ['borrado', null]]);
  });
});
