import { useState } from 'react';
import { request } from '../../../../api/client.js';
import { useAppState } from '../../../../context/AppStateContext.jsx';
import { Card, Empty } from '../../../../components/ui/basic.jsx';
import Loading from '../../../../components/ui/Loading.jsx';
import Icon from '../../../../components/layout/Icon.jsx';
import { t, text, useLanguage } from '../../../../i18n/language.js';
import { istanbulTime } from '../../../../utils/format.js';
import { dayLabel } from '../../notifications/weekly_digest/Digest.jsx';
import { base, Run, useResource } from '../../components/shared.jsx';

const endpoint = base + 'study/';
const hour = n => String(n).padStart(2, '0') + ':00';
const slot = value => dayLabel(value) + ' · ' + istanbulTime(value) + ' – ' + istanbulTime(new Date(+new Date(value) + 3600000));

export function Suggestion({ item, changed }) {
  const [index, setIndex] = useState(0);
  const start = item.options[index] || item.options[0];
  const weak = item.score != null && item.score < item.target;
  async function decide(skip) {
    await request(endpoint, 'POST', { exam: item.exam, start, skip });
    changed();
  }
  return <article className="study-suggestion">
    <div className="row spread">
      <span className="label-chip">{item.course} · {item.assessment}</span>
      <small>{dayLabel(item.deadline)} · {istanbulTime(item.deadline)}</small>
    </div>
    <h3>{item.topic}</h3>
    {item.replace && <p className="notice">{text('The previous time conflicts. Approve a replacement below.', 'Eski saatin çakışıyor. Aşağıdan yeni bir saati onaylayabilirsin.')}</p>}
    <p>{item.score == null ? text('This topic is included in the upcoming assessment.', 'Bu konu yaklaşan sınavın kapsamında.') :
      text('Your score', 'Puanın') + ' ' + item.score + '% · ' + text('Target', 'Hedef') + ' ' + item.target + '% · ' +
      (weak ? t('Review first') : text('Keep practising', 'Pekiştirme önerisi'))}</p>
    <div className="study-time"><Icon name="clock" /> {slot(start)}</div>
    <div className="row">
      <Run primary action={() => decide(false)}>{item.replace ? text('Move session', 'Saati değiştir') : text('Add to plan', 'Planıma ekle')}</Run>
      {item.options.length > 1 && <button onClick={() => setIndex((index + 1) % item.options.length)}>{text('Another time', 'Başka saat öner')}</button>}
      <Run action={() => decide(true)}>{text('Skip this day', 'Bu günü geç')}</Run>
    </div>
  </article>;
}

function Availability({ data, changed }) {
  const [start, setStart] = useState(data.start_hour);
  const [end, setEnd] = useState(data.end_hour);
  const [saved, setSaved] = useState(false);
  function field(label, value, set, offset) {
    return <label>{label}<select value={value} onChange={e => { set(+e.target.value); setSaved(false); }}>
      {Array.from({ length: 24 }, (_, i) => <option key={i} value={i + offset}>{hour(i + offset)}</option>)}
    </select></label>;
  }
  return <details className="study-hours">
    <summary>{text('Study hours', 'Çalışma saatleri')} · {hour(data.start_hour)} – {hour(data.end_hour)}</summary>
    <div className="toolbar">
      {field(t('Start'), start, setStart, 0)}{field(t('End'), end, setEnd, 1)}
      <Run disabled={start >= end} action={async () => {
        await request(endpoint, 'PUT', { start_hour: start, end_hour: end });
        setSaved(true);
        changed();
      }}>{t('Save')}</Run>
      {start >= end && <small>{t('End time must be after start time.')}</small>}
      {saved && <small>{text('Saved', 'Kaydedildi')}</small>}
    </div>
  </details>;
}

export function RefreshDemo({ changed }) {
  const { resetTerms } = useAppState();
  return <Run action={async () => {
    await request(endpoint + 'demo/', 'POST');
    resetTerms();
    changed();
  }}>{text('Refresh demo data', 'Örnek verileri güncelle')}</Run>;
}

export default function StudyPlan() {
  useLanguage();
  const [state, refresh] = useResource('study/');
  return <Loading state={state} retry={refresh}>{data => <>
    <Card title={text('Suggested study sessions', 'Önerilen çalışma saatleri')}>
      <p className="muted">{text('Up to two free hours per day before your exams. Classes, exams and bookings are excluded. Times are in Istanbul.',
        'Sınavlarından önce günde en fazla iki boş saat önerilir. Ders, sınav ve oda rezervasyonlarınla çakışan saatler elenir. Saatler İstanbul saatidir.')}</p>
      <Availability data={data} changed={refresh} />
      {data.proposals.map(item => <Suggestion key={item.exam} item={item} changed={refresh} />)}
      {!data.proposals.length && <Empty>{text('No new free slots before upcoming exams. Check your study hours or exam calendar.',
        'Yaklaşan sınavlar için yeni bir boş saat bulunamadı. Çalışma saatlerini ve sınav takvimini kontrol edebilirsin.')}</Empty>}
    </Card>
    <Card title={text('In your plan', 'Planındaki çalışmalar')}>
      <p>{text('An inbox reminder arrives 30 minutes before each session.', 'Çalışmadan 30 dakika önce gelen kutuna hatırlatma gelir.')}</p>
      {!data.blocks.length && <Empty>{text('Sessions you accept appear here.', 'Onayladığın çalışmalar burada görünür.')}</Empty>}
      {data.blocks.map(item => <div className="auto-line row spread" key={item.id}>
        <div><b>{item.course} · {item.topic}</b><div>{slot(item.start)}</div>
          {item.conflict && <span className="auto-state risk">{text('Conflict', 'Çakışma')}</span>}</div>
        <Run action={async () => { await request(endpoint + item.id + '/', 'DELETE'); refresh(); }}>{t('Remove')}</Run>
      </div>)}
    </Card>
    <div className="row"><button onClick={refresh}>{t('Refresh plan')}</button>
      {data.demo && <RefreshDemo changed={refresh} />}</div>
  </>}</Loading>;
}
