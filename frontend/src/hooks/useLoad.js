import { useEffect, useRef, useState } from 'react';

/**
 * Runs an async loader when `deps` change.
 * Returns { data, error, loading }.
 */
export default function useLoad(loader, deps) {
  const [state, setState] = useState({ data: undefined, error: null, loading: true });
  const version = useRef(0);

  useEffect(() => {
    const own = ++version.current;
    setState(previous => ({ ...previous, error: null, loading: true }));

    Promise.resolve()
      .then(loader)
      .then(data => {
        if (own === version.current) setState({ data, error: null, loading: false });
      })
      .catch(error => {
        if (own === version.current) setState({ data: undefined, error, loading: false });
      });

    return () => { version.current += 1; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return state;
}
