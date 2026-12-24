import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import axios from 'axios';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../server/app.js';
import { initDb } from '../server/db.js';
import { User } from '../server/models/index.js';
import { saveUser } from '../server/services/users.js';

const password = 'una clave larga';
const get = vi.spyOn(axios, 'get');
let server: Server;
let base: string;
let token: string;
let cookie: string;

const refresh = () => request(server).post('/api/smartway/refresh').set('Authorization', `Bearer ${token}`);

/** Abre el stream como EventSource: next() da el próximo mensaje, o null si el servidor cerró. */
async function connect() {
  const res = await fetch(`${base}/api/smartway/stream`, { headers: { Cookie: cookie, 'Accept-Encoding': 'gzip' } });
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  const next = async () => {
    for (;;) {
      // Como onmessage: los eventos con nombre (updating) no cuentan.
      const match = buffer.match(/(?:^|\n\n)data: (.*)\n\n/);
      if (match) {
        buffer = buffer.slice(match.index! + match[0].length);
        return JSON.parse(match[1]);
      }
      const { value, done } = await reader.read();
      if (done) return null;
      buffer += value;
    }
  };
  return { res, next };
}

beforeEach(async () => {
  get.mockReset();
  get.mockImplementation(async (url) => {
    if (url.includes('/vehicles/list/')) return { data: [{ id: 1 }] };
    return { data: url.includes('last_dtcs') ? [] : [{ vehicle_id: 1, vehicle_description: 'Cosechadora 1', phone_number: '+598' }] };
  });
  await initDb({ reset: true });
  await saveUser('ana', password);
  server = createApp().listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const login = await request(server).post('/api/auth/login').send({ username: 'ana', password });
  token = login.body.data.token;
  const setCookie = login.headers['set-cookie'][0];
  expect(setCookie).toMatch(/HttpOnly/);
  expect(setCookie).toMatch(/Path=\/api\/smartway\/stream/);
  cookie = setCookie.split(';')[0];
});
afterEach(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
});

describe('GET /api/smartway/stream', () => {
  it('rejects a connection without a session', async () => {
    expect((await fetch(`${base}/api/smartway/stream`)).status).toBe(401);
    expect((await request(server).post('/api/smartway/refresh')).status).toBe(401);
    expect(get).not.toHaveBeenCalled();
  });

  it('sends one refresh to every client, and the last snapshot to new ones, without querying again', async () => {
    await refresh();
    const [a, b] = await Promise.all([connect(), connect()]);
    expect(a.res.headers.get('content-type')).toContain('text/event-stream');
    await Promise.all([a.next(), b.next()]);

    get.mockClear();
    const res = await refresh();
    expect(res.status).toBe(200);
    expect(res.body.data.vehicles.data.vehicles[0].name).toBe('Cosechadora 1');
    expect(await a.next()).toEqual(res.body.data);
    expect(await b.next()).toEqual(res.body.data);
    expect(await (await connect()).next()).toEqual(res.body.data);
    expect(JSON.stringify(res.body)).not.toContain('+598');
    expect(get).toHaveBeenCalledTimes(4); // reporte y fallas, cada uno con su lista de vehículos
  });

  it('announces each query before its data', async () => {
    const client = await fetch(`${base}/api/smartway/stream`, { headers: { Cookie: cookie } });
    const reader = client.body!.pipeThrough(new TextDecoderStream()).getReader();
    let text = '';
    const until = async (part: string) => {
      while (!text.includes(part)) text += (await reader.read()).value ?? '';
    };
    await until('retry');
    text = '';
    let answer = (_: { data: unknown[] }) => {};
    get.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
    const response = refresh().then((res) => res.status);
    await until('event: updating');
    expect(text).not.toContain('"faults"'); // SmartWay todavía no respondió
    answer({ data: [] });
    await until('"faults"');
    expect(await response).toBe(200);
  });

  it('closes the stream when the session ends', async () => {
    await refresh();
    const client = await connect();
    await client.next();
    await User.increment('tokenVersion', { where: { username: 'ana' } });
    const other = await request(server).post('/api/auth/login').send({ username: 'ana', password });
    token = other.body.data.token;
    await refresh();
    expect(await client.next()).toBeNull();
  });

  it('clears the cookie on logout', async () => {
    const res = await request(server).post('/api/auth/logout').set('Authorization', `Bearer ${token}`);
    expect(res.headers['set-cookie'][0]).toMatch(/^agdata_stream=;/);
    expect((await connect()).res.status).toBe(401);
  });
});
