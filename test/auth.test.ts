import axios from 'axios';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../server/app.js';
import { config } from '../server/config.js';
import { initDb } from '../server/db.js';
import { User } from '../server/models/index.js';
import { saveUser } from '../server/services/users.js';

const app = createApp();
const password = 'una clave larga';
const get = vi.spyOn(axios, 'get');

const login = (username: string, pass = password) => request(app).post('/api/auth/login').send({ username, password: pass });
const smartway = (token: string) => request(app).get('/api/smartway').set('Authorization', `Bearer ${token}`);

beforeEach(async () => {
  get.mockReset();
  // Sirve tanto de lista de vehículos (id) como de reporte (vehicle_id).
  get.mockResolvedValue({ data: [{ id: 1, vehicle_id: 1 }] });
  await initDb({ reset: true });
  await saveUser('Ana', password);
});

describe('auth', () => {
  it('rejects /api/smartway without a session and never calls SmartWay', async () => {
    expect((await request(app).get('/api/smartway')).status).toBe(401);
    expect((await smartway('nope')).status).toBe(401);
    expect(get).not.toHaveBeenCalled();
  });

  it('logs in ignoring the case of the username, without exposing the hash', async () => {
    const res = await login(' ANA ');
    expect(res.status).toBe(200);
    expect(res.body.data.user).toEqual({ id: expect.any(String), username: 'ana', role: 'operator' });
    expect((await smartway(res.body.data.token)).status).toBe(200);
  });

  it('answers the same for a wrong password and an unknown user', async () => {
    const wrong = await login('ana', 'otra clave larga');
    const unknown = await login('nadie');
    expect([wrong.status, unknown.status]).toEqual([401, 401]);
    expect(wrong.body).toEqual(unknown.body);
    expect((await request(app).post('/api/auth/login').send({ username: { a: 1 }, password })).status).toBe(400);
  });

  it('rejects expired tokens and tokens signed with another secret', async () => {
    const user = (await User.findOne())!;
    const payload = { id: user.id, v: user.tokenVersion };
    expect((await smartway(jwt.sign(payload, config.jwtSecret, { expiresIn: -1 }))).status).toBe(401);
    expect((await smartway(jwt.sign(payload, 'other', { expiresIn: '1d' }))).status).toBe(401);
  });

  it('ends the session on logout, password change and user deletion', async () => {
    let token = (await login('ana')).body.data.token;
    expect((await request(app).post('/api/auth/logout').set('Authorization', `Bearer ${token}`)).status).toBe(200);
    expect((await smartway(token)).status).toBe(401);

    token = (await login('ana')).body.data.token;
    expect(await saveUser('ana', 'clave nueva larga')).toBe('updated');
    expect((await smartway(token)).status).toBe(401);

    token = (await login('ana', 'clave nueva larga')).body.data.token;
    await User.destroy({ where: { username: 'ana' } });
    expect((await smartway(token)).status).toBe(401);
  });

  it('blocks a username after too many failures, even with the right password', async () => {
    await saveUser('beto', password);
    for (let i = 0; i < config.loginRateLimit.perUserIp; i++) expect((await login('beto', 'mal')).status).toBe(401);
    expect((await login('beto')).status).toBe(429);
    expect((await login('ana')).status).toBe(200);
  });

  it('refuses weak passwords and invalid usernames', async () => {
    await expect(saveUser('caro', 'corta')).rejects.toThrow('al menos');
    await expect(saveUser('caro', 'x'.repeat(73))).rejects.toThrow('demasiado larga');
    await expect(saveUser('con espacio', password)).rejects.toThrow('El usuario');
  });
});
