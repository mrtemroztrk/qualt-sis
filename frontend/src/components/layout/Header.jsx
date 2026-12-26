import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { storage } from '../../utils/storage.js';
import { changeLanguage, useLanguage, t, text } from '../../i18n/language.js';
import Icon from './Icon.jsx';
import PageSearch from './PageSearch.jsx';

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
    {phase === 'app' && <a className="skip-content" href="#content">{text('Skip to content', 'İçeriğe geç')}</a>}
    <div className="workspace-brand">
      <span className="brand-symbol" aria-hidden="true"><Icon name="building" size={25} /></span>
      <div className="brand">QUALT<span className="brand-campus">campus</span><small>{t('STUDENT INFORMATION SYSTEM')}</small></div>
    </div>
    <div className="row header-actions">
      {phase === 'app' && <PageSearch />}
      <button onClick={changeLanguage} title={text('Türkçe', 'English')} aria-label={text('Türkçe', 'English')}>
        {lang.toUpperCase()} <span aria-hidden="true">⇄</span>
      </button>
      <button aria-label={theme} title={theme} onClick={() => setDark(!dark)}><Icon name={dark ? 'sun' : 'moon'} /></button>
      {phase === 'app' && <details className="user-menu" onBlur={e => {
        if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false;
      }}>
        <summary aria-label={t('My account')}>{user.first_name?.[0] || user.email?.[0]?.toUpperCase()}{user.last_name?.[0]}</summary>
        <div><strong>{[user.first_name, user.last_name].filter(Boolean).join(' ') || user.email}</strong>
          <button onClick={e => { e.currentTarget.closest('details').open = false; navigate('/profile'); }}>{t('My account')}</button>
          <button onClick={() => signOut()}>{t('Sign out')}</button>
        </div>
      </details>}
      {phase === 'change' && <button onClick={() => signOut()}>{t('Sign out')}</button>}
    </div>
  </header>;
}
