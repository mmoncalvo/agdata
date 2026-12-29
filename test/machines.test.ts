import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Role } from '../shared/roles.js';
import type { Vehicle } from '../shared/types.js';
import { createApp } from '../server/app.js';
import { initDb } from '../server/db.js';
import { signToken } from '../server/middleware/requireAuth.js';
import { Machine, MachineSource, User } from '../server/models/index.js';
import { createMissingMachines } from '../server/services/machines.js';

const app = createApp();
let token: string;

async function logInAs(username: string, role: Role) {
  token = signToken(await User.create({ username, role, passwordHash: 'unused' }));
}

const call = (method: 'get' | 'post' | 'put' | 'delete', path = '') => request(app)[method](`/api/machines${path}`).set('Authorization', `Bearer ${token}`);
const list = async () => (await call('get')).body.data;
const names = async () => (await list()).map((m: { name: string }) => m.name);

const harvester = { name: 'Cosechadora grande', type: 'harvester', brand: 'Marca', model: 'X9', plate: 'ABC 123', notes: '' };
const create = async (extra: object = {}) => (await call('post').send({ ...harvester, ...extra })).body.data;
const vehicle = (id: number, name: string, plate: string | null = null) => ({ id, name, summary: { plate } }) as Vehicle;

beforeEach(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  await initDb({ reset: true });
  await logInAs('ana', 'admin');
});

describe('machines', () => {
  it('requires a session', async () => {
    expect((await request(app).get('/api/machines')).status).toBe(401);
    expect((await request(app).get('/api/machines/1/photo')).status).toBe(401);
  });

  it('creates and edits a machine without any other system', async () => {
    const res = await call('post').send({ ...harvester, name: '  Cosechadora grande ' });
    expect(res.status).toBe(201);
    expect(res.body.data).toEqual({ ...harvester, id: expect.any(Number), vehicle: null, photoVersion: null });
    const edited = await call('put', `/${res.body.data.id}`).send({ ...harvester, name: 'La roja', type: 'tractor' });
    expect(edited.body.data).toMatchObject({ name: 'La roja', type: 'tractor', model: 'X9' });
    expect(await list()).toEqual([edited.body.data]);
  });

  it('explains each invalid field and unknown machines', async () => {
    const res = await call('post').send({ name: ' ', type: 'toString', brand: 'x'.repeat(61), vehicleId: 'uno' });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.fields).sort()).toEqual(['brand', 'name', 'type', 'vehicleId']);
    for (const path of ['/999', '/abc']) expect((await call('put', path).send(harvester)).status).toBe(404);
  });

  it('does not repeat a name between existing machines', async () => {
    const { id } = await create();
    const repeated = await call('post').send(harvester);
    expect(repeated.status).toBe(409);
    expect(repeated.body.fields.name).toContain('Ya hay');
    await call('delete', `/${id}`);
    expect((await call('post').send(harvester)).status).toBe(201);
  });

  it('keeps a deleted machine in the database', async () => {
    const { id } = await create();
    expect((await call('delete', `/${id}`)).status).toBe(200);
    expect(await list()).toEqual([]);
    expect((await call('delete', `/${id}`)).status).toBe(404);
    expect((await Machine.findByPk(id, { paranoid: false }))?.deletedBy).toBe('ana');
  });

  it('lets an operator see machines, but not change them', async () => {
    const { id } = await create();
    await logInAs('red', 'operator');
    expect(await list()).toHaveLength(1);
    const attempts = [call('post').send(harvester), call('put', `/${id}`).send(harvester), call('delete', `/${id}`), call('get', '/vehicles'), call('delete', `/${id}/photo`),
      call('put', `/${id}/photo`).set('Content-Type', 'image/jpeg').send(Buffer.from([0xff, 0xd8, 0xff]))];
    for (const res of await Promise.all(attempts)) expect(res.status).toBe(403);
    expect(await list()).toHaveLength(1);
  });
});

describe('machine photo', () => {
  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200_000, 7)]);
  const upload = (id: number, data: Buffer, type = 'image/jpeg') => call('put', `/${id}/photo`).set('Content-Type', type).send(data);

  it('saves, replaces, serves and removes the photo', async () => {
    const { id } = await create();
    expect((await call('get', `/${id}/photo`)).status).toBe(404);
    const first = (await upload(id, jpeg)).body.data.photoVersion;
    expect(first).toEqual(expect.any(Number));
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect((await upload(id, jpeg)).body.data.photoVersion).toBeGreaterThan(first);
    const res = await call('get', `/${id}/photo`);
    expect(res.headers['content-type']).toBe('image/jpeg');
    expect(res.body.equals(jpeg)).toBe(true);
    expect((await call('delete', `/${id}/photo`)).body.data.photoVersion).toBeNull();
  });

  it('rejects files that are not images, whatever they claim, and huge ones', async () => {
    const { id } = await create();
    expect((await upload(id, Buffer.from('<svg onload="alert(1)">'))).status).toBe(400);
    expect((await upload(id, jpeg, 'text/html')).status).toBe(400);
    expect((await upload(id, Buffer.concat([jpeg, Buffer.alloc(2 * 1024 * 1024)]))).status).toBe(413);
    expect((await upload(999, jpeg)).status).toBe(404);
    expect((await list())[0].photoVersion).toBeNull();
  });
});

describe('machines from SmartWay', () => {
  const fleet = [vehicle(1, 'Tractor A', 'AAA 111'), vehicle(2, 'Tractor B')];

  it('creates one machine per vehicle, once, and never overwrites what was edited', async () => {
    expect(await createMissingMachines(fleet)).toBe(2);
    const [a] = await list();
    expect(a).toMatchObject({ name: 'Tractor A', type: '', plate: 'AAA 111', vehicle: { id: 1, name: 'Tractor A' } });
    await call('put', `/${a.id}`).send({ ...harvester, name: 'La roja', plate: '' });
    expect(await createMissingMachines([vehicle(1, 'Nombre nuevo', 'BBB'), fleet[1]])).toBe(0);
    expect((await list())[0]).toMatchObject({ name: 'La roja', plate: '', vehicle: { id: 1, name: 'Nombre nuevo' } });
  });

  it('keeps going when the name is taken', async () => {
    await create({ name: 'Tractor A' });
    await createMissingMachines(fleet);
    expect(await names()).toEqual(['Tractor A', 'Tractor A (SmartWay 1)', 'Tractor B']);
  });

  it('does not bring back a deleted machine, but lets its vehicle move to another one', async () => {
    await createMissingMachines(fleet);
    await call('delete', `/${(await list())[0].id}`);
    expect(await createMissingMachines(fleet)).toBe(0);
    expect(await names()).toEqual(['Tractor B']);
    expect((await call('get', '/vehicles')).body.data[0]).toEqual({ id: 1, name: 'Tractor A', machine: null });
    expect((await create({ vehicleId: 1 })).vehicle).toEqual({ id: 1, name: 'Tractor A' });
  });

  it('moves a vehicle to a machine loaded by hand', async () => {
    await createMissingMachines(fleet);
    const mine = await create({ vehicleId: 1 });
    const machines = await list();
    expect(machines.map((m: { name: string; vehicle: { id: number } | null }) => [m.name, m.vehicle?.id])).toEqual([['Cosechadora grande', 1], ['Tractor A', undefined], ['Tractor B', 2]]);
    // Sin vehicleId no cambia.
    expect((await call('put', `/${mine.id}`).send(harvester)).body.data.vehicle.id).toBe(1);
  });

  it('never loses a vehicle: swaps it, or gives it a machine of its own', async () => {
    await createMissingMachines(fleet);
    const [a, b] = await list();
    const swapped = await call('put', `/${a.id}`).send({ ...harvester, name: 'Tractor A', vehicleId: 2 });
    expect(swapped.body.data.vehicle.id).toBe(2);
    expect((await list())[1]).toMatchObject({ id: b.id, vehicle: { id: 1 } });

    expect((await call('put', `/${a.id}`).send({ ...harvester, name: 'Tractor A', vehicleId: null })).body.data.vehicle).toBeNull();
    expect((await list()).find((m: { vehicle: { id: number } | null }) => m.vehicle?.id === 2)).toMatchObject({ name: 'Tractor B (SmartWay 2)' });
    expect(await MachineSource.count()).toBe(2);
  });

  it('rejects an unknown vehicle without saving anything else', async () => {
    const res = await call('post').send({ ...harvester, vehicleId: 77 });
    expect(res.status).toBe(400);
    expect(res.body.fields.vehicleId).toBeDefined();
    expect(await list()).toEqual([]);
  });
});
