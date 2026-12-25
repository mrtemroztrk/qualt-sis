import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { cachedRead, cacheTtl, clearRequestCache } from '../src/api/cache.js';

beforeEach(clearRequestCache);
const deferred = () => {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
};

test('endpoint policy leaves auth, grades, seats, bookings and notifications live', () => {
  for (const path of ['/api/auth/me/', '/api/grades/mine/', '/api/registration/schedule/',
    '/api/courses/sections/', '/api/courses/my-plan/', '/api/library/availability/',
    '/api/feedback/notifications/', '/api/automations/study/', '/api/learning-outcomes/mine/', '/api/unknown/']) {
    assert.equal(cacheTtl(path), 0, path);
  }
  assert.equal(cacheTtl('/api/courses/terms/?page=2'), 60_000);
  assert.equal(cacheTtl('/api/program-outcomes/12/'), 60_000);
  assert.equal(cacheTtl('/api/announcements/student/mine/'), 15_000);
});

test('repeated and concurrent reads share one fetch and return independent objects', async () => {
  let count = 0;
  const load = async () => { count += 1; return { rows: [{ id: 1 }] }; };
  const [a, b] = await Promise.all([cachedRead('key', 1000, load), cachedRead('key', 1000, load)]);
  a.rows[0].id = 9;
  assert.equal(b.rows[0].id, 1);
  assert.equal((await cachedRead('key', 1000, load)).rows[0].id, 1);
  assert.equal(count, 1);
});

test('expired entries fetch again', async t => {
  const now = Date.now;
  let clock = 100;
  Date.now = () => clock;
  t.after(() => { Date.now = now; });
  let count = 0;
  const load = async () => ({ count: ++count });
  assert.equal((await cachedRead('key', 10, load)).count, 1);
  clock = 110;
  assert.equal((await cachedRead('key', 10, load)).count, 2);
});

test('failed requests are not stored or left pending', async () => {
  await assert.rejects(cachedRead('key', 1000, async () => { throw new Error('offline'); }), /offline/);
  assert.deepEqual(await cachedRead('key', 1000, async () => ({ ok: true })), { ok: true });
});

test('invalidation re-fetches when an older request finishes', async () => {
  const old = deferred();
  let count = 0;
  const load = () => ++count === 1 ? old.promise : Promise.resolve({ version: 2 });
  const read = cachedRead('key', 1000, load);
  await Promise.resolve();
  clearRequestCache();
  old.resolve({ version: 1 });
  assert.equal((await read).version, 2);
  assert.equal((await cachedRead('key', 1000, load)).version, 2);
  assert.equal(count, 2);
});

test('session ending rejects a pending response and cached hits', async () => {
  const old = deferred();
  let valid = true;
  const read = cachedRead('key', 1000, () => old.promise, () => valid);
  await Promise.resolve();
  valid = false;
  clearRequestCache();
  old.resolve({ private: true });
  await assert.rejects(read, /session has ended/);
  await assert.rejects(cachedRead('key', 1000, async () => ({}), () => false), /session has ended/);
});

test('LRU memory bound evicts the least recently used response', async () => {
  for (let i = 0; i < 100; i++) await cachedRead(String(i), 60_000, async () => ({ i }));
  await cachedRead('0', 60_000, async () => assert.fail('0 should be retained'));
  await cachedRead('100', 60_000, async () => ({ i: 100 }));
  let fetched = false;
  await cachedRead('1', 60_000, async () => { fetched = true; return { i: 1 }; });
  assert.equal(fetched, true);
});

test('oversized responses are delivered but not retained', async () => {
  let count = 0;
  const load = async () => { count += 1; return { text: 'x'.repeat(300_000) }; };
  await cachedRead('large', 1000, load);
  await cachedRead('large', 1000, load);
  assert.equal(count, 2);
});
