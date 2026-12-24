import { useEffect, useRef, useState } from 'react';
import { ErrorBox } from './basic.jsx';

/**
 * Button that runs an async action, disables itself meanwhile and shows the
 * error right after itself if the action fails.
 * `tour` marks the button for the guided tours (tours/tours.js).
 */
export default function ActionButton({ onClick, className = '', disabled = false, title, tour, children }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const run = async () => {
    if (busy || disabled) return;
    setBusy(true);
    setError(null);

    try {
      await onClick();
    } catch (failure) {
      if (mounted.current) setError(failure);
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  return (
    <>
      <button type="button" className={className} disabled={busy || disabled} onClick={run}
        title={title} aria-label={title} data-tour={tour}>
        {children}
      </button>
      <ErrorBox error={error} />
    </>
  );
}
