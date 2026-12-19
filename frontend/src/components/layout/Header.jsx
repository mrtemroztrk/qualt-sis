import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { storage } from '../../utils/storage.js';
import { changeLanguage, useLanguage, t, text } from '../../i18n/language.js';
import Icon from './Icon.jsx';

function initialDark() {
  const saved = storage('qualt-theme');
  if (saved) return saved === 'dark';
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
}

export default function Header() {
  const { phase, user, signOut } = useAuth();
  const [dark, setDark] = useState(initialDark);
  const lang = useLanguage();
  const navigate = useNavigate();
  const theme = t(dark ? 'Light mode' : 'Dark mode');

  useEffect(() => {
    document.body.classList.toggle('dark-mode', dark);
    storage('qualt-theme', dark ? 'dark' : 'light');
  }, [dark]);

  return <header className="campus-header">
    <div className="brand">QUALT<small>{t('STUDENT INFORMATION SYSTEM')}</small></div>
    <div className="row">
      <button onClick={changeLanguage} title={text('Türkçe', 'English')} aria-label={text('Türkçe', 'English')}>
        {lang.toUpperCase()} <span aria-hidden="true">⇄</span>
      </button>
      <button aria-label={theme} title={theme} onClick={() => setDark(!dark)}><Icon name={dark ? 'sun' : 'moon'} /></button>
      {phase === 'app' && <details className="user-menu" onBlur={e => {
        if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false;
      }}>
        <summary aria-label={t('My account')}>{user.first_name?.[0]}{user.last_name?.[0]}</summary>
        <div><strong>{user.first_name} {user.last_name}</strong>
          <button onClick={e => { e.currentTarget.closest('details').open = false; navigate('/profile'); }}>{t('My account')}</button>
          <button onClick={() => signOut()}>{t('Sign out')}</button>
        </div>
      </details>}
      {phase === 'change' && <button onClick={() => signOut()}>{t('Sign out')}</button>}
    </div>
  </header>;
}
