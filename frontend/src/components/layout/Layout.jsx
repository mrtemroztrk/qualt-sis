import { useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTour } from '../../tours/TourProvider.jsx';
import { t, text, useLanguage } from '../../i18n/language.js';
import Icon from './Icon.jsx';
import AssistantWidget from '../assistant/AssistantWidget.jsx';
import { ErrorBox } from '../ui/basic.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { usePage } from '../../context/PageContext.jsx';
import { PAGES, menuGroups } from '../../navigation.js';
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
  const { user, is } = useAuth();
  const { reloadKey, pageError, clearError } = usePage();
  const location = useLocation();

  useEffect(() => clearError(), [location.pathname, clearError]);

  return (
    <div id="app" className="shell">
      <button className="mobile-toggle" aria-controls="sidebar" aria-expanded={menu} onClick={() => setMenu(!menu)}>
        <Icon name="menu" /> {text('Menu', 'Menü')}
      </button>
      <aside id="sidebar" className={menu ? 'expanded' : ''}>
        <nav id="nav" aria-label={t("Main navigation")}>
          {menuGroups(is).map((group, index) => (
            <NavGroup key={t(group.label)} group={group} index={index} dismiss={() => setMenu(false)} />
          ))}
        </nav>
        <button className="tour-launch" onClick={() => { setMenu(false); tour.start(); }}>
          <Icon name="help" /> {text('Help & guided tour', 'Yardım ve kullanım turu')}
        </button>
        <div className="account">{person(user) + ' · ' + human(user.role)}</div>
      </aside>

      <main id="content" className="content" tabIndex={-1}>
        <ErrorBox error={pageError} />
        <div key={location.pathname + ':' + reloadKey}>
          <Outlet />
        </div>
      </main>

      <AssistantWidget />
    </div>
  );
}
