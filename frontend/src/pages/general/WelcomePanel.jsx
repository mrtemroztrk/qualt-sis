import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { locale, text, t, useLanguage } from '../../i18n/language.js';
import { human, istanbulDate } from '../../utils/format.js';
import Icon from '../../components/layout/Icon.jsx';

export default function WelcomePanel() {
  useLanguage();
  const { user, is } = useAuth();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const primary = is('STUDENT') ? ['/schedule', t('Weekly schedule')] :
    is('ADMIN', 'HEAD') ? ['/management', t('Academic management')] : ['/teaching', t('My teaching')];
  const format = options => new Intl.DateTimeFormat(locale(), { ...options, timeZone: 'Europe/Istanbul' }).format(now);

  return <section className="home-welcome" aria-labelledby="home-welcome-title">
    <div className="home-welcome-copy">
      <span className="home-kicker"><span className="role-marker" aria-hidden="true" />{text('YOUR CAMPUS, YOUR SPACE', 'KAMPÜSÜN, SENİN ALANIN')}<span className="welcome-role">{human(user.role)}</span></span>
      <h1 id="home-welcome-title">{text('Hello, ', 'Merhaba, ')}<span>{user.first_name || user.email?.split('@')[0]}.</span></h1>
      <p>{text('Your classes, plans and campus life. Everything you need for the day, together.', 'Derslerin, planların ve kampüs hayatın. Günün için gerekenler bir arada.')}</p>
      <div className="welcome-actions"><Link to={primary[0]} className="home-primary">{primary[1]}<Icon name="arrow" size={17} /></Link>
        <Link to="/automations" className="welcome-secondary">{t('Automation Center')}<Icon name="chevron" size={15} /></Link>
      </div>
    </div>
    <time className="home-date" dateTime={istanbulDate(now)} aria-label={format({ dateStyle: 'full' })}>
      <span className="date-caption"><Icon name="calendar" size={16} />{text('TODAY', 'BUGÜN')}</span>
      <strong>{format({ day: '2-digit' })}</strong>
      <span className="date-month">{format({ month: 'long', year: 'numeric' })}</span>
      <span className="date-weekday">{format({ weekday: 'long' })}</span>
    </time>
  </section>;
}
