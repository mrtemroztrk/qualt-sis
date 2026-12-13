import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { storage } from '../../utils/storage.js';

function initialDark() {
  const saved = storage('qualt-theme');
  if (saved) return saved === 'dark';
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
}

/** Top bar: brand, dark mode toggle and sign out. */
export default function Header() {
  const { phase, signOut } = useAuth();
  const [dark, setDark] = useState(initialDark);

  useEffect(() => {
    document.body.classList.toggle('dark-mode', dark);
  }, [dark]);

  const toggle = () => {
    const next = !dark;
    setDark(next);
    storage('qualt-theme', next ? 'dark' : 'light');
  };

  return (
    <header>
      <div className="brand">
        QUALT
        <small>STUDENT INFORMATION SYSTEM</small>
      </div>

      <div className="row">
        <button type="button" aria-pressed={String(dark)} onClick={toggle}>
          {dark ? 'Light mode' : 'Dark mode'}
        </button>
        {phase !== 'login' && (
          <button type="button" onClick={() => signOut()}>Sign out</button>
        )}
      </div>
    </header>
  );
}
