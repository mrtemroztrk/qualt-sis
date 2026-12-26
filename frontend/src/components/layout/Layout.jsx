import { useEffect, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTour } from '../../tours/TourProvider.jsx';
import { t, text, useLanguage } from '../../i18n/language.js';
import Icon from './Icon.jsx';
import AssistantWidget from '../assistant/AssistantWidget.jsx';
import { ErrorBox } from '../ui/basic.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { usePage } from '../../context/PageContext.jsx';
import { useAppState } from '../../context/AppStateContext.jsx';
import { PAGES, canOpen, menuGroups } from '../../navigation.js';
import { human, person } from '../../utils/format.js';

function NavGroup({ group, index, dismiss }) {
  const [open, setOpen] = useState(true);
  const location = useLocation();
  const navigate = useNavigate();
  const { reload } = usePage();
  const itemsId = `nav-group-${index}`;

  const go = path => {
    // Clicking the open page again reloads it, like the old app.
    dismiss();
    if (location.pathname === path && !location.search) reload();
    else navigate(path);
  };

  return (
    <section className="nav-group">
      <button
        type="button"
        className="nav-group-toggle"
        aria-expanded={String(open)}
        aria-controls={itemsId}
        onClick={() => setOpen(!open)}
      >
        {t(group.label)}
      </button>
      <div className="nav-group-items" id={itemsId} hidden={!open}>
        {group.items.map(id => (
          <button
            key={id}
            type="button"
            aria-current={location.pathname === PAGES[id].path ? 'page' : 'false'}
            onClick={() => go(PAGES[id].path)}
          >
            <Icon name={id} />{t(PAGES[id].label)}
          </button>
        ))}
      </div>
    </section>
  );
}

/** Signed-in shell: side menu + page content. */
export default function Layout() {
  useLanguage();
  const tour = useTour();
  const [menu, setMenu] = useState(false);
  const toggle = useRef(null);
  const { user, is } = useAuth();
  const { rememberPage } = useAppState();
  const { reloadKey, reload, pageError, clearError } = usePage();
  const location = useLocation();
  const currentPageId = Object.keys(PAGES).find(id => PAGES[id].path === location.pathname);
  const currentPage = PAGES[currentPageId];

  useEffect(() => {
    if (currentPageId && canOpen(currentPageId, is)) rememberPage(currentPageId);
  }, [currentPageId, is, rememberPage]);

  useEffect(() => clearError(), [location.pathname, clearError]);
  useEffect(() => setMenu(false), [location.pathname, location.search]);
  useEffect(() => {
    if (!menu) return;
    const close = event => {
      if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return;
      setMenu(false);
      toggle.current?.focus();
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [menu]);

  return (
    <div id="app" className="shell">
      <button ref={toggle} type="button" className="mobile-toggle" aria-controls="sidebar" aria-expanded={menu} onClick={() => setMenu(!menu)}>
        <Icon name={menu ? 'close' : 'menu'} /> {text('Menu', 'Menü')}
      </button>
      <aside id="sidebar" className={menu ? 'expanded' : ''}>
        <div className="sidebar-identity">
          <span className="sidebar-avatar" aria-hidden="true">{user.first_name?.[0] || user.email?.[0]?.toUpperCase()}{user.last_name?.[0]}</span>
          <div><strong>{person(user)}</strong><span>{human(user.role)}</span></div>
        </div>
        <nav id="nav" aria-label={t("Main navigation")}>
          {menuGroups(is).map((group, index) => (
            <NavGroup key={t(group.label)} group={group} index={index} dismiss={() => setMenu(false)} />
          ))}
        </nav>
        <div className="sidebar-help">
          <small>{text('Need a hand?', 'Yardıma mı ihtiyacın var?')}</small>
          <button type="button" className="tour-launch" onClick={() => { setMenu(false); tour.start(); }}>
            <Icon name="help" /> {text('Help & guided tour', 'Yardım ve kullanım turu')}
          </button>
        </div>
      </aside>

      <main id="content" className="content" tabIndex={-1}>
        <div className="workspace-trail" aria-label={text('Current page', 'Bulunduğun sayfa')}>
          <div><span>QUALT</span><Icon name="chevron" size={14} /><strong>{t(currentPage?.label || 'Overview')}</strong></div>
          <button type="button" className="workspace-refresh" onClick={reload}>
            <Icon name="refresh" size={15} />{text('Refresh', 'Yenile')}
          </button>
        </div>
        <ErrorBox error={pageError} />
        <div className="workspace-page" key={location.pathname + ':' + reloadKey}>
          <Outlet />
        </div>
      </main>

      <AssistantWidget />
    </div>
  );
}
