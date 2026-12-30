import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Role } from '../shared/roles.js';
import { createApp } from '../server/app.js';
import { initDb } from '../server/db.js';
import { signToken } from '../server/middleware/requireAuth.js';
import { InventoryMovement, User } from '../server/models/index.js';

const app = createApp();
let token: string;
let adminId: string;

/** Las peticiones que siguen las hace esta cuenta nueva. */
async function logInAs(username: string, role: Role) {
  const user = await User.create({ username, role, passwordHash: 'unused' });
  token = signToken(user);
  return user;
}

const send = (method: 'get' | 'post' | 'put' | 'delete', path = '', body?: object) =>
  request(app)[method](`/api/users${path}`).set('Authorization', `Bearer ${token}`).send(body);

const login = (username: string, password: string) => request(app).post('/api/auth/login').send({ username, password });

const beto = { username: 'beto', role: 'operator', password: 'clave larga 1', confirmPassword: 'clave larga 1' };
const createBeto = async () => (await send('post', '', beto)).body.data;

beforeEach(async () => {
  await initDb({ reset: true });
  adminId = (await logInAs('ana', 'admin')).id;
});

describe('users', () => {
  it('requires a session', async () => {
    expect((await request(app).get('/api/users')).status).toBe(401);
    expect((await request(app).post('/api/users').send(beto)).status).toBe(401);
  });

  it('is only for administrators', async () => {
    const { id } = await createBeto();
    await logInAs('red', 'operator');
    expect((await send('get')).status).toBe(403);
    expect((await send('post', '', beto)).status).toBe(403);
    expect((await send('put', `/${id}`, beto)).status).toBe(403);
    expect((await send('delete', `/${id}`)).status).toBe(403);
  });

  it('lists every account without the password, ordered by username', async () => {
    await createBeto();
    const res = await send('get');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([
      { id: adminId, username: 'ana', role: 'admin' },
      { id: expect.any(String), username: 'beto', role: 'operator' },
    ]);
  });

  it('creates an account that can log in, trimming the username', async () => {
    const res = await send('post', '', { ...beto, username: '  beto  ' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ username: 'beto', role: 'operator' });
    expect((await login('beto', beto.password)).status).toBe(200);
  });

  it('explains each invalid field and requires a password on create', async () => {
    const res = await send('post', '', { username: 'x', role: 'jefe', password: 'clave larga 1', confirmPassword: 'distinta larga' });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.fields).sort()).toEqual(['confirmPassword', 'role', 'username']);

    const missing = await send('post', '', { username: 'beto', role: 'operator', password: '', confirmPassword: '' });
    expect(missing.body.fields.password).toBe('Obligatoria');
  });

  it('rejects a username that already exists', async () => {
    await createBeto();
    const res = await send('post', '', beto);
    expect(res.status).toBe(409);
    expect(res.body.fields.username).toContain('Ya existe');
    expect((await send('put', `/${adminId}`, { ...beto, username: 'beto', password: '', confirmPassword: '' })).status).toBe(409);
  });

  it('edits username and role, keeping the password when left empty', async () => {
    const { id } = await createBeto();
    const res = await send('put', `/${id}`, { username: 'beto2', role: 'admin', password: '', confirmPassword: '' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ username: 'beto2', role: 'admin' });
    expect((await login('beto2', beto.password)).status).toBe(200);
    expect((await send('put', '/no-existe', beto)).status).toBe(404);
  });

  it('changes the password and ends the previous sessions of that account', async () => {
    const { id } = await createBeto();
    const betoToken = (await login('beto', beto.password)).body.data.token;
    const res = await send('put', `/${id}`, { username: 'beto', role: 'operator', password: 'nueva clave larga', confirmPassword: 'nueva clave larga' });
    expect(res.status).toBe(200);
    expect((await request(app).get('/api/auth/me').set('Authorization', `Bearer ${betoToken}`)).status).toBe(401);
    expect((await login('beto', 'nueva clave larga')).status).toBe(200);
    expect((await login('beto', beto.password)).status).toBe(401);
  });

  it('deletes an account, keeping its name in the movement history', async () => {
    const { id } = await createBeto();
    const betoToken = (await login('beto', beto.password)).body.data.token;
    const item = (await request(app).post('/api/inventory').set('Authorization', `Bearer ${token}`)
      .send({ name: 'Aceite', type: 'supply', category: 'Lubricantes', unit: 'litro', minStock: 0, location: '' })).body.data;
    await request(app).post(`/api/inventory/${item.id}/movements`).set('Authorization', `Bearer ${betoToken}`).send({ type: 'in', quantity: 1, note: '' });

    expect((await send('delete', `/${id}`)).status).toBe(200);
    expect((await send('get')).body.data).toEqual([{ id: adminId, username: 'ana', role: 'admin' }]);
    expect((await send('delete', `/${id}`)).status).toBe(404);

    const movement = (await InventoryMovement.findOne({ where: { itemId: item.id } }))!;
    expect(movement.username).toBe('beto');
    expect(movement.userId).toBeNull();
  });

  it('never lets an administrator delete or demote themselves', async () => {
    expect((await send('delete', `/${adminId}`)).status).toBe(400);
    const res = await send('put', `/${adminId}`, { username: 'ana', role: 'operator', password: '', confirmPassword: '' });
    expect(res.status).toBe(400);
    expect(res.body.fields.role).toBeDefined();
    expect((await User.findByPk(adminId))!.role).toBe('admin');
  });

  it('lets an administrator demote or delete another administrator', async () => {
    const jefa = await logInAs('jefa', 'admin');
    token = signToken(jefa);
    expect((await send('put', `/${adminId}`, { username: 'ana', role: 'operator', password: '', confirmPassword: '' })).status).toBe(200);
    expect((await send('delete', `/${adminId}`)).status).toBe(200);
    expect((await send('get')).body.data).toEqual([{ id: jefa.id, username: 'jefa', role: 'admin' }]);
  });
});