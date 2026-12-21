// Holds the signed-in session outside React so the API client can read and
// refresh tokens. AuthContext keeps React state in sync with it.

import { clearRequestCache } from './cache.js';

const state = {
  session: null,
  epoch: 0,
  refreshPromise: null,
  onSignOut: null
};

export const getSession = () => state.session;
export const getEpoch = () => state.epoch;

export function setSession(session) {
  clearRequestCache();
  state.session = session;
}

export function bumpEpoch() {
  clearRequestCache();
  state.epoch += 1;
  return state.epoch;
}

/** True while the session that started an action is still the active one. */
export const current = stamp => !!state.session && state.epoch === stamp;

export const getRefreshPromise = () => state.refreshPromise;
export function setRefreshPromise(promise) {
  state.refreshPromise = promise;
}

export function registerSignOut(handler) {
  state.onSignOut = handler;
}

export function requestSignOut(message) {
  if (state.onSignOut) state.onSignOut(message);
}

export function clearSession() {
  clearRequestCache();
  state.session = null;
  state.refreshPromise = null;
  state.epoch += 1;
}
