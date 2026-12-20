import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Empty, Tabs } from '../../../../components/ui/basic.jsx';
import Loading from '../../../../components/ui/Loading.jsx';
import { istanbulDate, istanbulTime } from '../../../../utils/format.js';
import { useAppState } from '../../../../context/AppStateContext.jsx';
import { locale, t, text, notice, useLanguage } from '../../../../i18n/language.js';
import { useResource } from '../../components/shared.jsx';

export const dayLabel = value => new Intl.DateTimeFormat(locale(), {
  timeZone: 'Europe/Istanbul', weekday: 'long', day: 'numeric', month: 'long'
}).format(new Date(value));

export function Agenda({ items, open, showDays = true }) {
  const navigate = useNavigate();
  const { setSelectedTerm } = useAppState();
  const labels = { library: 'Library', calendar: 'Exam calendar', schedule: 'Weekly schedule',
    queue: 'Waitlist', study: 'Study', advising: 'Registration status' };
  function view(item) {
    if (item.tool === 'schedule') {
      setSelectedTerm(String(item.term));
      navigate('/schedule');
    } else if (item.tool === 'library') navigate('/library');
    else open(item.tool);
  }
  return <div className="agenda">{items.map((item, index) => {
    const day = istanbulDate(item.time);
    return <div key={index}>
      {showDays && (!index || day !== istanbulDate(items[index - 1].time)) && <h3>{dayLabel(item.time)}</h3>}
      <button onClick={() => view(item)} className={'agenda-event event-' + item.tool}>
        <time>{istanbulTime(item.time)}{item.end && <small>{istanbulTime(item.end)}</small>}</time>
        <span><b>{['queue', 'advising', 'library'].includes(item.tool) ? notice(item.title) : item.title}</b>
          <small>{t(labels[item.tool])}{item.room && ' · ' + item.room}</small>
        </span><span>→</span>
      </button>
    </div>;
  })}</div>;
}

export default function Digest({ open }) {
  useLanguage();
  const [range, setRange] = useState('next');
  const [state, refresh] = useResource('digest/?range=' + range);
  return <Card title={text('Your agenda', 'Ajandan')}>
    <Tabs selected={range} onChange={setRange} items={[
      ['week', text('This week', 'Bu hafta')], ['next', text('Next 7 days', 'Önümüzdeki 7 gün')]
    ]} />
    <Loading state={state} retry={refresh}>{data => <>
      <div className="row spread">
        <small>{dayLabel(data.start)} – {dayLabel(data.end)} · {t('(Istanbul time)')}</small>
        <button onClick={refresh}>{t('Refresh')}</button>
      </div>
      {data.pending > 0 && <button onClick={() => open('advising')}>{t('Pending reviews')} · {data.pending} →</button>}
      {!data.items.length && <Empty>{text('No upcoming events in this period.', 'Bu aralıkta yaklaşan etkinlik yok.')}</Empty>}
      <Agenda items={data.items} open={open} />
    </>}</Loading>
  </Card>;
}
