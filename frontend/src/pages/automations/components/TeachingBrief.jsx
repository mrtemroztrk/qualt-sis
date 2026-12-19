import { useState } from 'react';
import { request } from '../../../api/client.js';
import Loading from '../../../components/ui/Loading.jsx';
import useLoad from '../../../hooks/useLoad.js';
import { t, notice, text, useLanguage } from '../../../i18n/language.js';
import { date } from '../../../utils/format.js';
import { base } from './shared.jsx';

export default function TeachingBrief({ open }) {
  useLanguage();
  const [version, setVersion] = useState(0);
  const state = useLoad(() => Promise.all([
    request(base + 'digest/?range=next'), request(base + 'revision/'),
  ]), [version]);

  return <Loading state={state} retry={() => setVersion(v => v + 1)}>{([week, exams]) => {
    const next = week.items.find(event => event.tool === 'calendar');
    const priorities = exams.flatMap(exam => exam.topics
      .filter(topic => topic.below > 0)
      .map(topic => ({ ...topic, section: exam.section })));
    const topic = priorities.sort((a, b) => b.below - a.below)[0];
    return <section className="teaching-brief">
      <h2>{text('Teaching priorities', 'Ders ve danışmanlık öncelikleri')}</h2>
      <div>
        <button onClick={() => open('advising')}>
          <span>{t('Pending reviews')} →</span>
          <strong>{week.pending ? week.pending + text(' awaiting review', ' form onay bekliyor') :
            text('No forms waiting', 'Bekleyen form yok')}</strong>
          <small>{text('View registration requests', 'Ders kayıt taleplerini incele')}</small>
        </button>
        <button onClick={() => open('calendar')}>
          <span>{text('Next exam', 'Sıradaki sınav')} →</span>
          <strong>{next?.title || text('No exams in the next 7 days', 'Önümüzdeki 7 gün sınav yok')}</strong>
          <small>{next ? date(next.time) : t('Exam calendar')}</small>
        </button>
        <button onClick={() => open('revision')}>
          <span>{t('Class revision')} →</span>
          <strong>{topic ? notice(topic.section) + ' · ' + topic.title : text('No priority topics', 'Öncelikli konu yok')}</strong>
          <small>{topic ? topic.below + ' / ' + topic.measured + text(' below target', ' öğrenci hedefin altında') :
            text('Review upcoming assessments', 'Yaklaşan sınavları incele')}</small>
        </button>
      </div>
    </section>;
  }}</Loading>;
}
