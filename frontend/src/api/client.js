import { t } from '../i18n/language.js';
import { human } from '../utils/format.js';
import { cachedRead, cacheTtl, clearRequestCache } from './cache.js';
import {
  current,
  getEpoch,
  getRefreshPromise,
  getSession,
  requestSignOut,
  setRefreshPromise
} from './session.js';

const ORIGIN = import.meta.env.VITE_API_ORIGIN || '';
export const API = ORIGIN.replace(/\/+$/, '');

export const UNAVAILABLE =
  'This action is currently unavailable. Please try again later.';

/** Flattens DRF error payloads into readable text. */
export function messages(value) {
  if (typeof value === 'string') return t(value);
  if (Array.isArray(value)) return value.map(messages).join('\n');

  if (value && typeof value === 'object') {
    return Object.entries(value)
      .filter(([key]) => key !== 'code')
      .map(([key, item]) =>
        (key === 'detail' || key === 'non_field_errors' ? '' : human(key) + ': ') +
        messages(item)
      )
      .join('\n');
  }

  return '';
}

function refreshTokens(owner, stamp) {
  if (!getRefreshPromise()) {
    const promise = request(
      '/api/auth/refresh/',
      'POST',
      { refresh: owner.refresh },
      false
    )
      .then(tokens => {
        if (!current(stamp)) throw new Error('Your session has ended.');
        if (!tokens?.access) throw new Error(UNAVAILABLE);

        owner.access = tokens.access;
        if (tokens.refresh) owner.refresh = tokens.refresh;
      })
      .catch(error => {
        if (error.status === 401 && current(stamp)) {
          requestSignOut('Your session has expired. Please sign in again.');
        }
        throw error;
      })
      .finally(() => {
        if (getRefreshPromise() === promise) setRefreshPromise(null);
      });

    setRefreshPromise(promise);
  }

  return getRefreshPromise();
}

/**
 * Calls the Django API. Adds the Bearer token, refreshes it once on 401,
 * supports FormData and gives up after `timeout` ms (20 seconds by default).
 */
export async function request(path, method = 'GET', body, auth = true, retry = true, timeout = 20000) {
  method = method.toUpperCase();
  const stamp = getEpoch();
  const ttl = auth && method === 'GET' && body === undefined ? cacheTtl(path) : 0;
  if (ttl) {
    return cachedRead(
      JSON.stringify([stamp, API, path]), ttl,
      () => networkRequest(path, method, body, auth, retry, timeout),
      () => current(stamp)
    );
  }

  const write = auth && !['GET', 'HEAD', 'OPTIONS'].includes(method);
  if (write) clearRequestCache();
  try {
    return await networkRequest(path, method, body, auth, retry, timeout);
  } finally {
    // Also clear after errors: the server may have committed before a timeout.
    if (write) clearRequestCache();
  }
}

async function networkRequest(path, method, body, auth, retry, timeout) {
  const stamp = getEpoch();
  const owner = getSession();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  try {
    if (auth && !owner) throw new Error('Please sign in again.');

    const headers = { Accept: 'application/json' };
    const isForm = body instanceof FormData;

    if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
    if (auth) headers.Authorization = 'Bearer ' + owner.access;

    const response = await fetch(API + path, {
      method,
      headers,
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
      signal: controller.signal
    });

    const data = response.status === 204
      ? null
      : await response.json().catch(() => null);

    if (auth && !current(stamp)) throw new Error('Your session has ended.');

    if (response.status === 401 && auth && retry) {
      await refreshTokens(owner, stamp);
      return networkRequest(path, method, body, auth, false, timeout);
    }

    if (!response.ok) {
      const error = new Error(
        response.status >= 500 ? UNAVAILABLE : messages(data) || UNAVAILABLE
      );
      error.status = response.status;
      error.data = data;

      if (response.status === 401 && auth) {
        requestSignOut('Your session has expired. Please sign in again.');
      }
      throw error;
    }

    if (response.status !== 204 && data === null) throw new Error(UNAVAILABLE);

    return data;
  } catch (error) {
    if (error.name === 'AbortError' || error instanceof TypeError) {
      throw new Error(UNAVAILABLE);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

/** Turns an absolute "next" URL from DRF pagination into an /api/... path. */
export function nextPath(url) {
  const parsed = new URL(url, API || window.location.origin);
  if (!parsed.pathname.startsWith('/api/')) throw new Error(UNAVAILABLE);
  return parsed.pathname + parsed.search;
}

/** Loads every page of a paginated endpoint. */
export async function all(path) {
  const result = [];
  let next = path;

  while (next) {
    const data = await request(next);
    if (Array.isArray(data)) return result.concat(data);

    result.push(...data.results);
    next = data.next ? nextPath(data.next) : null;
  }

  return result;
}

/** Downloads a file (e.g. CSV template) with the current token. */
export async function download(path, filename) {
  const session = getSession();
  const response = await fetch(API + path, {
    headers: { Authorization: 'Bearer ' + session.access }
  });

  if (response.status === 401) {
    const tokens = await request(
      '/api/auth/refresh/',
      'POST',
      { refresh: session.refresh },
      false
    );
    session.access = tokens.access;
    return download(path, filename);
  }

  if (!response.ok) throw new Error(UNAVAILABLE);

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
