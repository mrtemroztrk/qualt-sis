import { useState } from 'react';
import Loading from '../../components/ui/Loading.jsx';
import TermGate from '../../components/academic/TermGate.jsx';
import { Empty, PageHead } from '../../components/ui/basic.jsx';
import ActionButton from '../../components/ui/ActionButton.jsx';
import Icon from '../../components/layout/Icon.jsx';
import { useAppState } from '../../context/AppStateContext.jsx';
import { download, request } from '../../api/client.js';
import useLoad from '../../hooks/useLoad.js';
import { date, itemNotes, dayNames } from '../../utils/format.js';
import { t, text, useLanguage } from '../../i18n/language.js';
import './schedule.css';

const base = '/api/registration/schedule/';

function ExportButtons({ term, data }) {
  const lang = useLanguage();
  const [choose, setChoose] = useState(false);
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const query = '?term=' + term.id + '&lang=' + lang;
  const calendar = () => download(base + 'calendar/' + query + '&start=' + start + '&end=' + end, 'qualt-schedule.ics');
  return <>
    <div className="row">
      <ActionButton onClick={() => download(base + 'pdf/' + query, 'qualt-schedule.pdf')}>
        <Icon name="download" /> {text('Download PDF', 'PDF indir')}
      </ActionButton>
      <ActionButton className="primary" disabled={!data.days.length}
        onClick={() => term.teaching_start ? calendar() : setChoose(!choose)}>
        <Icon name="schedule" /> {text('Export calendar', 'Takvime aktar')}
      </ActionButton>
    </div>
    {choose && <div className="toolbar">
      <label>{t('First teaching day')}<input type="date" value={start} onChange={e => setStart(e.target.value)} /></label>
      <label>{t('Last teaching day')}<input type="date" min={start} value={end} onChange={e => setEnd(e.target.value)} /></label>
      <ActionButton disabled={!start || !end || start > end} onClick={calendar}>{t('Download calendar (.ics)')}</ActionButton>
    </div>}
  </>;
}

function Timetable({ data }) {
  const days = Array.from({ length: Math.max(5, ...data.days.map(d => d.weekday)) }, (_, i) => i + 1);
  const colors = [...new Set(data.days.flatMap(d => d.slots.map(slot => slot.course.code)))];
  return <div className="timetable" style={{ '--days': days.length }}>
    {days.map(day => {
      const slots = data.days.find(d => d.weekday === day)?.slots || [];
      return <section key={day} className="day-column">
        <h2>{t(dayNames[day])}</h2>
        {!slots.length && <small>{text('No classes', 'Ders yok')}</small>}
        {slots.map(slot => <article key={slot.meeting_id} className={'course-block shade-' + colors.indexOf(slot.course.code) % 5}>
          <strong>{slot.start_time.slice(0, 5)} – {slot.end_time.slice(0, 5)}</strong>
          <div>{slot.course.code}</div><b>{slot.course.name}</b>
          <span>{slot.room || text('Room pending', 'Derslik bekleniyor')}</span>
          <span>{slot.instructor || t('Instructor not assigned')}</span>
          {itemNotes(slot) && <em>{itemNotes(slot)}</em>}
        </article>)}
      </section>;
    })}
  </div>;
}

function ScheduleTerm({ termQuery }) {
  const { terms } = useAppState();
  const state = useLoad(async () => {
    try { return { data: await request(base + termQuery) }; }
    catch (error) {
      if (error.status === 404) return { missing: error.message };
      throw error;
    }
  }, [termQuery]);
  return <Loading state={state}>{({ data, missing }) => {
    if (missing) return <Empty>{t(missing)}</Empty>;
    const term = terms.find(item => item.id === data.term);
    return <>
      <div className="row spread schedule-actions">
        <small>{t('Approved')} · {date(data.approved_at)} · {t('(Istanbul time)')}</small>
        {term && <ExportButtons data={data} term={term} />}
      </div>
      {data.has_pending_changes && <p className="notice">{t('Changes are awaiting approval. This schedule shows your last approved selection.')}</p>}
      {data.days.length ? <Timetable data={data} /> : <Empty>{t('No meeting times are available.')}</Empty>}
      {!!data.unscheduled.length && <p className="notice">{t('Times pending: ')}{data.unscheduled.join(', ')}</p>}
    </>;
  }}</Loading>;
}

export default function Schedule() {
  useLanguage();
  return <>
    <PageHead title={t('Weekly schedule')} subtitle={t('Your most recently approved course selection.')} />
    <TermGate>{(term, query) => <ScheduleTerm key={term} termQuery={query} />}</TermGate>
  </>;
}
