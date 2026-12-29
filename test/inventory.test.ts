import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { consumptionByItem, parseQuantity, stockStatus, unitFor } from '../shared/inventory.js';
import type { Role } from '../shared/roles.js';
import { createApp } from '../server/app.js';
import { initDb } from '../server/db.js';
import { signToken } from '../server/middleware/requireAuth.js';
import { InventoryItem, InventoryMovement, Machine, User } from '../server/models/index.js';

const app = createApp();
let token: string;

/** Las peticiones que siguen las hace esta cuenta nueva. */
async function logInAs(username: string, role: Role) {
  const user = await User.create({ username, role, passwordHash: 'unused' });
  token = signToken(user);
  return user;
}

const send = (method: 'get' | 'post' | 'put' | 'delete', path = '', body?: object) =>
  request(app)[method](`/api/inventory${path}`).set('Authorization', `Bearer ${token}`).send(body);

const oil = { name: 'Aceite 15W40', type: 'supply', category: 'Lubricantes', unit: 'litro', minStock: 20, location: 'Depósito central' };
const create = async (extra: object = {}) => (await send('post', '', { ...oil, ...extra })).body.data;
const move = (id: number, type: string, quantity: unknown, note = '', machineId: unknown = null) => send('post', `/${id}/movements`, { type, quantity, note, machineId });

beforeEach(async () => {
  await initDb({ reset: true });
  await logInAs('ana', 'admin');
});

describe('inventory', () => {
  it('requires a session', async () => {
    expect((await request(app).get('/api/inventory')).status).toBe(401);
    expect((await request(app).post('/api/inventory').send(oil)).status).toBe(401);
  });

  it('creates an item and records the initial stock as the first movement', async () => {
    const res = await send('post', '', { ...oil, name: '  Aceite 15W40 ', initialStock: 50.5 });
    expect(res.status).toBe(201);
    expect(res.body.data).toEqual({ ...oil, id: expect.any(Number), stock: 50.5, lastMovementBy: 'ana' });
    expect((await send('get')).body.data).toEqual([res.body.data]);

    const movements = (await send('get', `/${res.body.data.id}/movements`)).body.data;
    expect(movements).toEqual([
      { id: expect.any(Number), type: 'in', quantity: 50.5, stockAfter: 50.5, note: 'Stock inicial', machine: null, generalUse: false, username: 'ana', createdAt: expect.any(String) },
    ]);
  });

  it('explains each invalid field', async () => {
    const res = await send('post', '', { name: ' ', type: 'toString', unit: 'galón', minStock: -1, initialStock: '5' });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.fields).sort()).toEqual(['initialStock', 'minStock', 'name', 'type', 'unit']);
  });

  it('rejects the same name in the same location, but not in another one', async () => {
    await create();
    const repeated = await send('post', '', { ...oil, initialStock: 5 });
    expect(repeated.status).toBe(409);
    expect(repeated.body.fields.name).toContain('Ya hay');
    expect(await InventoryMovement.count()).toBe(0);
    const other = await create({ location: 'Taller' });
    expect((await send('put', `/${other.id}`, oil)).status).toBe(409);
  });

  it('edits the item without touching its stock', async () => {
    const { id } = await create({ initialStock: 10 });
    const res = await send('put', `/${id}`, { ...oil, minStock: 5, stock: 999, initialStock: 999 });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ minStock: 5, stock: 10 });
    expect((await send('put', '/12345', oil)).status).toBe(404);
  });

  it('adjusts the stock with movements, newest first', async () => {
    const { id } = await create();
    expect((await move(id, 'in', 0.1)).body.data.item.stock).toBe(0.1);
    expect((await move(id, 'in', 0.2)).body.data.item.stock).toBe(0.3);
    const out = await move(id, 'out', 0.3, 'Cosechadora 3');
    expect(out.status).toBe(201);
    expect(out.body.data).toMatchObject({ item: { stock: 0 }, movement: { quantity: 0.3, stockAfter: 0, note: 'Cosechadora 3', username: 'ana' } });
    const history = (await send('get', `/${id}/movements`)).body.data;
    expect(history.map((m: { type: string }) => m.type)).toEqual(['out', 'in', 'in']);
  });

  it('rejects invalid movements', async () => {
    const { id } = await create({ initialStock: 10 });
    for (const quantity of [0, -1, 1.2345, '5', null]) expect((await move(id, 'out', quantity)).status).toBe(400);
    expect((await move(id, 'other', 1)).status).toBe(400);
    expect((await move(12345, 'in', 1)).status).toBe(404);
    expect((await send('get', '/abc/movements')).status).toBe(404);
  });

  it('never leaves the stock negative, even with simultaneous movements', async () => {
    const { id } = await create({ initialStock: 5 });
    const tooMuch = await move(id, 'out', 5.001);
    expect(tooMuch.status).toBe(409);
    expect(tooMuch.body.fields.quantity).toContain('Solo hay 5');

    const statuses = (await Promise.all(Array.from({ length: 8 }, () => move(id, 'out', 1)))).map((res) => res.status);
    expect(statuses.sort()).toEqual([201, 201, 201, 201, 201, 409, 409, 409]);
    expect((await send('get')).body.data[0].stock).toBe(0);
    expect(await InventoryMovement.count({ where: { itemId: id } })).toBe(6);
  });
});

describe('inventory roles', () => {
  it('lets an operator see the stock and register movements, but not create or edit items', async () => {
    const { id } = await create({ initialStock: 10 });
    const red = await logInAs('red', 'operator');
    expect((await send('get')).body.data).toHaveLength(1);
    expect((await move(id, 'in', 5)).status).toBe(201);
    expect((await move(id, 'out', 3)).body.data).toMatchObject({ item: { stock: 12 }, movement: { username: 'red' } });
    expect(await InventoryMovement.count({ where: { userId: red.id } })).toBe(2);

    expect((await send('post', '', { ...oil, name: 'Otro' })).status).toBe(403);
    expect((await send('put', `/${id}`, { ...oil, minStock: 1 })).status).toBe(403);
    expect((await send('get')).body.data).toMatchObject([{ minStock: 20, stock: 12 }]);
  });

  it('shows who made the last movement of each item', async () => {
    const moved = await create({ initialStock: 10 });
    const untouched = await create({ name: 'Sin movimientos' });
    expect(untouched.lastMovementBy).toBeNull();
    const red = await logInAs('red', 'operator');
    expect((await move(moved.id, 'out', 1)).body.data.item.lastMovementBy).toBe('red');
    const lastBy = async () => (await send('get')).body.data.map((item: { lastMovementBy: string | null }) => item.lastMovementBy);
    expect(await lastBy()).toEqual(['red', null]);

    await logInAs('jefa', 'admin');
    await red.update({ username: 'rojo' });
    expect((await send('put', `/${moved.id}`, { ...oil, minStock: 1 })).body.data.lastMovementBy).toBe('rojo');
    expect(await lastBy()).toEqual(['rojo', null]);
  });

  it('lets only an admin delete an item, keeping its history in the database', async () => {
    const { id } = await create({ initialStock: 10 });
    const admin = token;
    await logInAs('red', 'operator');
    expect((await send('delete', `/${id}`)).status).toBe(403);
    expect((await send('get')).body.data).toHaveLength(1);

    token = admin;
    expect((await send('delete', `/${id}`)).status).toBe(200);
    expect((await send('get')).body.data).toEqual([]);
    for (const res of [await send('delete', `/${id}`), await send('put', `/${id}`, oil), await move(id, 'in', 1), await send('get', `/${id}/movements`)]) {
      expect(res.status).toBe(404);
    }
    expect(await InventoryMovement.count({ where: { itemId: id } })).toBe(1);
    expect((await InventoryItem.findByPk(id, { paranoid: false }))?.deletedBy).toBe('ana');

    // El nombre queda libre, pero sigue sin poder repetirse entre los que existen.
    expect((await send('post', '', oil)).status).toBe(201);
    expect((await send('post', '', oil)).status).toBe(409);
  });

  it('keeps each movement linked to its account after a rename, and its name after a deletion', async () => {
    const { id } = await create();
    const red = await logInAs('red', 'operator');
    // Un usuario enviado en el pedido se ignora: vale el de la sesión.
    await send('post', `/${id}/movements`, { type: 'in', quantity: 1, note: '', username: 'ana', userId: 'x' });
    const names = async () => (await send('get', `/${id}/movements`)).body.data.map((m: { username: string }) => m.username);
    expect(await names()).toEqual(['red']);

    await red.update({ username: 'rojo' });
    expect(await names()).toEqual(['rojo']);

    await logInAs('blue', 'operator');
    await red.destroy();
    expect(await names()).toEqual(['red']);
  });
});

describe('movements of a machine', () => {
  const ofMachine = (id: number) => request(app).get(`/api/machines/${id}/movements`).set('Authorization', `Bearer ${token}`);

  it('assigns each output to the machine chosen, with its returns', async () => {
    const [red, blue] = await Machine.bulkCreate([{ name: 'La roja' }, { name: 'La azul' }]);
    const oilId = (await create({ initialStock: 100 })).id;
    const filterId = (await create({ name: 'Filtro', unit: 'unidad', initialStock: 5 })).id;
    expect((await move(oilId, 'out', 10, 'Service', red.id)).body.data.movement).toMatchObject({ machine: { id: red.id, name: 'La roja', deleted: false }, generalUse: false });
    await move(oilId, 'out', 7, '', blue.id);
    await move(oilId, 'in', 2.5, 'Sobró', red.id);
    await move(filterId, 'out', 1, '', red.id);
    await move(oilId, 'out', 1, 'Taller');

    const movements = (await ofMachine(red.id)).body.data;
    expect(movements.map((m: { item: { name: string } }) => m.item.name)).toEqual(['Filtro', 'Aceite 15W40', 'Aceite 15W40']);
    expect(consumptionByItem(movements)).toEqual([
      { item: { id: oilId, name: 'Aceite 15W40', unit: 'litro' }, quantity: 7.5, count: 2 },
      { item: { id: filterId, name: 'Filtro', unit: 'unidad' }, quantity: 1, count: 1 },
    ]);
    const history = (await send('get', `/${oilId}/movements`)).body.data;
    expect(history.map((m: { machine: { name: string } | null; generalUse: boolean }) => [m.machine?.name, m.generalUse])).toEqual([
      [undefined, true], ['La roja', false], ['La azul', false], ['La roja', false], [undefined, false],
    ]);
  });

  it('requires choosing a machine or general use in an output, but not in an entry', async () => {
    const { id } = await create({ initialStock: 10 });
    const without = (type: string) => send('post', `/${id}/movements`, { type, quantity: 1, note: '' });
    const res = await without('out');
    expect(res.status).toBe(400);
    expect(res.body.fields.machineId).toBeDefined();
    expect((await without('in')).status).toBe(201);
    for (const machineId of ['1', 0, 1.5, true]) expect((await move(id, 'out', 1, '', machineId)).status).toBe(400);
  });

  it('keeps the history of a deleted machine, and accepts nothing else for it', async () => {
    const machine = await Machine.create({ name: 'La roja' });
    const { id } = await create({ initialStock: 10 });
    await move(id, 'out', 1, '', machine.id);
    await machine.destroy();
    const rejected = await move(id, 'out', 1, '', machine.id);
    expect(rejected.status).toBe(409);
    expect(rejected.body.fields.machineId).toBeDefined();
    expect((await send('get')).body.data[0].stock).toBe(9);
    expect((await send('get', `/${id}/movements`)).body.data[0].machine).toEqual({ id: machine.id, name: 'La roja', deleted: true });
    expect((await ofMachine(machine.id)).status).toBe(404);
  });

  it('keeps showing what a machine used after the item is deleted', async () => {
    const machine = await Machine.create({ name: 'La roja' });
    const { id } = await create({ initialStock: 10 });
    await move(id, 'out', 1, '', machine.id);
    await send('delete', `/${id}`);
    expect((await ofMachine(machine.id)).body.data).toMatchObject([{ item: { name: 'Aceite 15W40' }, quantity: 1 }]);
  });
});

describe('inventory helpers', () => {
  it('reads numbers written in Spanish', () => {
    expect(['1,5', '1.5', '1.500', '1.500,25', '0.125', ' 20 '].map(parseQuantity)).toEqual([1.5, 1.5, 1500, 1500.25, 0.125, 20]);
    expect(['', 'abc', '-1', '1,2,3', '1e3'].map(parseQuantity)).toEqual([NaN, NaN, NaN, NaN, NaN]);
  });

  it('writes units in plural except for exactly one', () => {
    expect([unitFor(1, 'bolsa'), unitFor(0, 'unidad'), unitFor(2.5, 'litro'), unitFor(3, 'bidón'), unitFor(4, 'kg')]).toEqual(['bolsa', 'unidades', 'litros', 'bidones', 'kg']);
  });

  it('flags low and empty stock', () => {
    expect(stockStatus({ stock: 0, minStock: 0 })).toBe('empty');
    expect(stockStatus({ stock: 4, minStock: 5 })).toBe('low');
    expect(stockStatus({ stock: 5, minStock: 5 })).toBe('ok');
  });
});
