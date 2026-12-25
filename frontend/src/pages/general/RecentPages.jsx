import { Link } from 'react-router-dom';
import { useAppState } from '../../context/AppStateContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { PAGES, canOpen } from '../../navigation.js';
import { text, t, useLanguage } from '../../i18n/language.js';
import Icon from '../../components/layout/Icon.jsx';

export default function RecentPages() {
  useLanguage();
  const { ui } = useAppState();
  const { is } = useAuth();
  const pages = (ui.recentPageIds || []).filter(id => PAGES[id] && canOpen(id, is));
  if (!pages.length) return null;

  return <section className="home-recent" aria-label={text('Recently visited pages', 'Son ziyaret edilen sayfalar')}>
    <span><Icon name="clock" size={15} />{text('Pick up where you left off', 'Kaldığın yerden devam et')}</span>
    <div>{pages.map(id => <Link key={id} to={PAGES[id].path}>
      <Icon name={id} size={14} />{t(PAGES[id].label)}<Icon name="chevron" size={12} />
    </Link>)}</div>
  </section>;
}
