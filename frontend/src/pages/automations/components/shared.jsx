import { useState } from 'react';
import { request } from '../../../api/client.js';
import { ErrorBox } from '../../../components/ui/basic.jsx';
import useLoad from '../../../hooks/useLoad.js';

export const base = '/api/automations/';

export function useResource(path) {
  const [revision, setRevision] = useState(0);
  const state = useLoad(() => request(base + path), [path, revision]);
  return [state, () => setRevision(v => v + 1)];
}

export function Run({ children, action, disabled, primary = false }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  async function run() {
    setError(null);
    setBusy(true);
    try {
      await action();
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }
  return <>
    <button type="button" className={primary ? 'primary' : ''} disabled={busy || disabled} onClick={run}>
      {busy ? 'Working…' : children}
    </button>
    <ErrorBox error={error} />
  </>;
}
