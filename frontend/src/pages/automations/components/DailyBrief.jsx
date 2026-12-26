import { useNavigate } from 'react-router-dom';
import { request } from '../../../api/client.js';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useAppState } from '../../../context/AppStateContext.jsx';
import { Card, Empty } from '../../../components/ui/basic.jsx';
import Icon from '../../../components/layout/Icon.jsx';
import Loading from '../../../components/ui/Loading.jsx';
import { text, t, useLanguage, notice, locale } from '../../../i18n/language.js';
import { istanbulDate, istanbulTime } from '../../../utils/format.js';
import useLoad from '../../../hooks/useLoad.js';
import { useState } from 'react';
import { Agenda, dayLabel } from '../notifications/weekly_digest/Digest.jsx';
import { RefreshDemo, Suggestion } from '../planning/study_plan/StudyPlan.jsx';
import { base } from './shared.jsx';
import { dashboardSummary } from '../../../utils/dashboardSummary.js';

function NextEvents({ items, open }) {
  const navigate = useNavigate();
  const { setSelectedTerm } = useAppState();
  const today = istanbulDate(new Date());
  const next = items.find(i => i.tool === 'schedule');
  const exam = items.find(i => i.tool === 'calendar');
  return <div className="next-events">
    {[next, exam].map((item, index) => <button key={index} onClick={() => {
      if (index) open('calendar');
      else {
        if (item) setSelectedTerm(String(item.term));
        navigate('/schedule');
      }
    }}>
      <span className="event-icon"><Icon name={index ? 'clock' : 'schedule'} size={22} /></span>
      <span><small>{index ? text('Next exam', 'Sıradaki sınav') : text('Next class', 'Sıradaki ders')}</small>
        <b>{item?.title || text('Nothing in the next 7 days', '7 gün içinde etkinlik yok')}</b>
        {item && <span>{istanbulDate(item.time) === today ? text('Today', 'Bugün') : dayLabel(item.time)} · {istanbulTime(item.time)}{item.room && ' · ' + item.room}</span>}
      </span><Icon name="arrow" /></button>)}
  </div>;
}

function WeekPreview({ digest, open }) {
  const [selected, select] = useState(0);
  const weekday = new Intl.DateTimeFormat(locale(), { weekday: 'short', timeZone: 'Europe/Istanbul' });
  const days = Array.from({ length: 7 }, (_, offset) => {
    const date = new Date(digest.start + 'T12:00:00+03:00');
    date.setUTCDate(date.getUTCDate() + offset);
    return { date, events: digest.items.filter(item => istanbulDate(item.time) === istanbulDate(date)) };
  });
  const { date, events } = days[selected];
  return <Card className="today-card" title={selected ? dayLabel(date) : text('Today', 'Bugün')}>
    <div className="week-preview">
      {days.map((day, i) => <button key={i} onClick={() => select(i)} aria-pressed={i === selected}
        aria-label={dayLabel(day.date) + ' · ' + day.events.length + text(' events', ' etkinlik')}>
        <span>{weekday.format(day.date)}</span>
        <b>{day.date.getUTCDate()}</b>
        <i className={day.events.length ? 'has-events' : ''} />
      </button>)}
    </div>
    {events.length ? <Agenda items={events} open={open} showDays={false} /> :
      <p className="muted">{selected ? text('No events on this day.', 'Bu gün için etkinlik yok.') :
        text('No more events today.', 'Bugün başka etkinlik yok.')}</p>}
    <button className="brief-link" onClick={() => open('digest')}>{text('Next 7 days', 'Önümüzdeki 7 gün')} →</button>
  </Card>;
}

export default function DailyBrief({ home = false, showGreeting = true, open }) {
  useLanguage();
  const { user } = useAuth();
  const [revision, setRevision] = useState(0);
  const changed = () => setRevision(v => v + 1);
  const state = useLoad(async () => {
    const [digest, plan, progress] = await Promise.all(['digest/?range=next', 'study/', 'progress/'].map(path => request(base + path)));
    return { digest, plan, progress };
  }, [revision]);
  return <Loading state={state} retry={changed}>{({ digest, plan, progress }) => {
    const due = digest.items.filter(i => ['advising', 'queue'].includes(i.tool));
    const conflict = plan.blocks.some(item => item.conflict);
    const priority = plan.proposals.find(p => p.replace) || plan.proposals[0];
    const summary = dashboardSummary(digest, plan, progress);
    return <div className="brief">
      {home && <div className="dashboard-metrics" aria-label={text('Activity summary', 'Etkinlik özeti')}>
        {[
          ['schedule', text('Classes', 'Dersler'), summary.classes, text('Next 7 days', 'Önümüzdeki 7 gün'), () => navigate('/schedule')],
          ['calendar', text('Exams', 'Sınavlar'), summary.exams, text('Next 7 days', 'Önümüzdeki 7 gün'), () => open('calendar')],
          ['study', text('Study sessions', 'Çalışma oturumları'), summary.sessions, text('Saved sessions', 'Kaydedilen oturumlar'), () => open('study')],
          ['progress', text('To review', 'İncelenecekler'), summary.review ?? '—', summary.review === null ? text('No published scores', 'Yayımlanmış puan yok') : text('Below target', 'Hedefin altında'), () => open('progress')]
        ].map(([id, label, value, detail, action]) => <button type="button" key={id} onClick={action}>
          <span className="metric-label"><Icon name={id === 'study' ? 'book' : id === 'progress' ? 'target' : id} size={16} />{label}</span>
          <strong>{value}</strong><small>{detail}</small>
        </button>)}
      </div>}
      <section className="daily-hero">
        <div className="row spread">
          <div><div className="eyebrow">{showGreeting ? dayLabel(new Date()) : text('YOUR DAY AT A GLANCE', 'GÜNÜNE GENEL BAKIŞ')}</div>
            {home && showGreeting ? <h1>{text('Hello, ', 'Merhaba, ')}{user.first_name}</h1> :
              <h2>{text('Today’s priorities', 'Bugünün öncelikleri')}</h2>}</div>
          <button onClick={() => open('digest')}>{text('Full agenda', 'Ajandam')} <Icon name="arrow" /></button>
        </div>
        <NextEvents items={digest.items} open={open} />
      </section>
      {(conflict || due.length > 0) && <div className="notice row">
        {conflict && <button onClick={() => open('study')}>{text('Reschedule a conflicting session', 'Çakışan çalışmayı yeniden planla')} →</button>}
        {due.map(i => <button key={i.time + i.title} onClick={() => open(i.tool)}>{notice(i.title)} · {dayLabel(i.time)} →</button>)}
      </div>}
      <div className="brief-columns">
        <WeekPreview digest={digest} open={open} />
        <Card className="recommendation" title={text('Suggested for you', 'Senin için önerilen')}>
          {priority ? <Suggestion item={priority} changed={changed} /> :
            <p>{plan.blocks.length ? text('Your sessions are in your plan.', 'Çalışmaların planına eklendi.') :
              text('No new study suggestions. Check your study hours and upcoming assessments.', 'Şu an çalışma önerisi yok. Uygun saatlerini ve sınavlarını kontrol edebilirsin.')}</p>}
          <button className="brief-link" onClick={() => open('study')}>{text('Manage my study plan', 'Çalışma planımı yönet')} →</button>
        </Card>
      </div>
      {home && <Card title={t('My progress')}>
        {!progress.length && <Empty>{t('No published evidence yet.')}</Empty>}
        <div className="brief-columns">{progress.map(row =>
          <button key={row.id} className="mini-score" onClick={() => open('progress', row.id)}>
            <span>{row.outcome}</span><strong>{row.score == null ? '—' : row.score + '%'}</strong>
            <small>{text('Target', 'Hedef')} {row.target}% · {text('See calculation', 'Hesabı incele')} →</small>
          </button>)}</div>
      </Card>}
      {plan.demo && <div className="demo-refresh"><small>{text('Local demo', 'Yerel demo')} · {user.student_no}</small>
        <RefreshDemo changed={changed} /></div>}
    </div>;
  }}</Loading>;
}
