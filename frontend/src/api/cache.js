/** Short-lived JSON response cache. Private data never leaves session memory. */
const entries = new Map();
const pending = new Map();
const MAX_ENTRIES = 100;
const MAX_ENTRY_LENGTH = 256 * 1024;
let generation = 0;

/** Only explicitly selected reads are cached; unknown endpoints stay live. */
export function cacheTtl(path) {
  const pathname = path.split('?')[0];
  if (/^\/api\/(departments\/|courses\/terms\/|courses\/manage\/(courses|plans)\/|program-outcomes\/)(\d+\/)?$/.test(pathname)) {
    return 60_000;
  }
  if (/^\/api\/learning-outcomes\/manage\/courses\/(\d+\/)?$/.test(pathname)) return 60_000;
  if (/^\/api\/announcements\/(official|student)\/(mine\/|\d+\/)?$/.test(pathname)) return 15_000;
  return 0;
}

/** Detach old requests as well as completed responses after writes or logout. */
export function clearRequestCache() {
  generation += 1;
  entries.clear();
  pending.clear();
}

function checkSession(isCurrent) {
  if (!isCurrent()) throw new Error('Your session has ended.');
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

/** Coalesce concurrent reads, limit memory, and never retain failures. */
export async function cachedRead(key, ttl, load, isCurrent = () => true, retries = 1) {
  checkSession(isCurrent);
  const stamp = generation;
  let task;
  const hit = entries.get(key);
  if (hit && hit.expires > Date.now()) {
    entries.delete(key);
    entries.set(key, hit);
    return clone(hit.data);
  }
  entries.delete(key);

  task = pending.get(key);
  if (!task) {
    task = Promise.resolve().then(load).then(data => {
      checkSession(isCurrent);
      if (generation === stamp) {
        const encoded = JSON.stringify(data);
        if (encoded !== undefined && encoded.length <= MAX_ENTRY_LENGTH) {
          entries.set(key, { data: JSON.parse(encoded), expires: Date.now() + ttl });
          while (entries.size > MAX_ENTRIES) entries.delete(entries.keys().next().value);
        }
      }
      return data;
    }).finally(() => {
      if (pending.get(key) === task) pending.delete(key);
    });
    pending.set(key, task);
  }

  const data = await task;
  checkSession(isCurrent);
  // An older read may finish after a write. Re-read rather than show its old snapshot.
  if (generation !== stamp) {
    if (!retries) throw new Error('Data changed. Please refresh the page.');
    return cachedRead(key, ttl, load, isCurrent, retries - 1);
  }
  return clone(data);
}
