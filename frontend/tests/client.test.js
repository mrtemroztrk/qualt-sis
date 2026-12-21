import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { request, all } from '../src/api/client.js';
import { clearSession, setSession, getSession } from '../src/api/session.js';

const originalFetch = globalThis.fetch;
const reply = (data, status = 200) => new Response(status === 204 ? null : JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json' }
});
beforeEach(() => {
  clearSession();
  setSession({ access: 'user-a', refresh: 'refresh-a', user: { id: 1 } });
});
afterEach(() => { globalThis.fetch = originalFetch; clearSession(); });

test('GET caches query-specific responses and coalesces parallel calls', async () => {
  let calls = 0;
  globalThis.fetch = async path => { calls++; return reply({ path }); };
  const path = '/api/program-outcomes/?department=1';
  await Promise.all([request(path), request(path)]);
  await request(path);
  await request('/api/program-outcomes/?department=2');
  assert.equal(calls, 2);
});

test('successful POST, PUT, PATCH and DELETE invalidate existing GET results', async () => {
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    let version = 1;
    globalThis.fetch = async (_, options) => {
      if (options.method !== 'GET') { version++; return reply(null, 204); }
      return reply({ version });
    };
    setSession(getSession());
    assert.equal((await request('/api/departments/')).version, 1);
    await request('/api/departments/1/', method, {});
    assert.equal((await request('/api/departments/')).version, 2);
  }
});

test('failed writes also invalidate cached snapshots', async () => {
  let reads = 0;
  globalThis.fetch = async (_, options) => options.method === 'GET'
    ? reply({ version: ++reads }) : reply({ detail: 'failed' }, 500);
  await request('/api/departments/');
  await assert.rejects(request('/api/departments/', 'POST', {}));
  assert.equal((await request('/api/departments/')).version, 2);
});

test('live endpoints and unauthenticated reads always reach the server', async () => {
  let calls = 0;
  globalThis.fetch = async () => { calls++; return reply({ ok: true }); };
  for (let i = 0; i < 2; i++) {
    await request('/api/library/availability/');
    await request('/api/feedback/notifications/');
    await request('/api/departments/', 'GET', undefined, false);
  }
  assert.equal(calls, 6);
});

test('logout/login never reuses another account response', async () => {
  globalThis.fetch = async (_, options) => reply({ viewer: options.headers.Authorization });
  assert.equal((await request('/api/departments/')).viewer, 'Bearer user-a');
  clearSession();
  await assert.rejects(request('/api/departments/'), /session has ended/);
  setSession({ access: 'user-b', refresh: 'refresh-b', user: { id: 2 } });
  assert.equal((await request('/api/departments/')).viewer, 'Bearer user-b');
});

test('a 401 refresh retries the network without waiting on its own cached promise', async () => {
  let calls = 0;
  globalThis.fetch = async (path, options) => {
    calls++;
    if (path === '/api/auth/refresh/') return reply({ access: 'new-access' });
    return options.headers.Authorization === 'Bearer new-access' ? reply({ ok: true }) : reply({}, 401);
  };
  assert.deepEqual(await request('/api/departments/'), { ok: true });
  await request('/api/departments/');
  assert.equal(calls, 3);
});

test('error responses are fetched again on the next attempt', async () => {
  let calls = 0;
  globalThis.fetch = async () => ++calls === 1 ? reply({}, 503) : reply({ ok: true });
  await assert.rejects(request('/api/departments/'));
  assert.deepEqual(await request('/api/departments/'), { ok: true });
  assert.equal(calls, 2);
});

test('pagination caches each page independently', async () => {
  let calls = 0;
  globalThis.fetch = async path => {
    calls++;
    return reply(path.includes('page=2') ? { results: [{ id: 2 }], next: null }
      : { results: [{ id: 1 }], next: '/api/departments/?page=2' });
  };
  // nextPath uses the browser origin only to resolve relative pagination links.
  globalThis.window = { location: { origin: 'http://localhost' } };
  try {
    assert.deepEqual(await all('/api/departments/'), [{ id: 1 }, { id: 2 }]);
    await all('/api/departments/');
    assert.equal(calls, 2);
  } finally { delete globalThis.window; }
});
