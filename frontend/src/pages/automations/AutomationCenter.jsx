import { t, locale, useLanguage } from '../../i18n/language.js';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Empty } from '../../components/ui/basic.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { categories, toolsFor } from './registry.js';
import AutomationCard from './components/AutomationCard.jsx';
import TeachingBrief from './components/TeachingBrief.jsx';
import DailyBrief from './components/DailyBrief.jsx';
import AttentionPanel from './components/AttentionPanel.jsx';
import './automations.css';
import './center.css';

function readFavorites(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    return Array.isArray(saved) ? saved : [];
  } catch { return []; }
}

export default function AutomationCenter() {
  useLanguage();
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const storageKey = 'qualt-tools-' + user.id;
  const [favorites, setFavorites] = useState(() => readFavorites(storageKey));
  const tools = toolsFor(user.role);
  const selected = tools.find(tool => tool.id === params.get('tool'));
  const open = id => setParams(id ? { tool: id } : {});

  useEffect(() => { window.scrollTo(0, 0); }, [selected?.id]);

  function toggle(id) {
    const next = favorites.includes(id) ? favorites.filter(key => key !== id) : [...favorites, id];
    setFavorites(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* Session only. */ }
  }

  if (selected) {
    const Page = selected.page;
    return <div className="automation">
      <button className="center-back" onClick={() => open(null)}>{t("← Automation Center")}</button>
      <h1>{selected.title}</h1>
      <Page key={selected.id} mode={selected.id} open={open} tools={tools} />
    </div>;
  }

  const search = query.trim().toLocaleLowerCase(locale());
  const matches = tools.filter(tool =>
    [tool.title, tool.text, t(categories[tool.group])].join(' ').toLocaleLowerCase(locale()).includes(search));
  const groups = { favorites: t('Favorites'), ...categories };
  return <div className="automation center">
    <div className="center-heading">
      <div><h1>{t("Automation Center")}</h1><span className="muted">{t("Star a tool to keep it at the top.")}</span></div>
      <input type="search" value={query} onChange={event => setQuery(event.target.value)}
        aria-label={t("Search tools")} placeholder={t("Search tools and categories")} />
    </div>
    {!search && user.role === 'STUDENT' && <DailyBrief open={open} />}
    {!search && ['INSTRUCTOR', 'HEAD'].includes(user.role) && <TeachingBrief open={open} />}
    {!search && <AttentionPanel open={open} />}
    {!matches.length && <Empty>{t("No tools match your search.")}</Empty>}
    {Object.entries(groups).map(([key, title]) => {
      const items = matches.filter(tool => (favorites.includes(tool.id) && !search ? 'favorites' : tool.group) === key);
      if (!items.length) return null;
      return <section key={key} className="tool-group">
        <h2>{t(title)}</h2>
        <div className="tool-grid">
          {items.map(tool => <AutomationCard key={tool.id} tool={tool} pinned={favorites.includes(tool.id)}
            open={open} toggle={toggle} />)}
        </div>
      </section>;
    })}
  </div>;
}
