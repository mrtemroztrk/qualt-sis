import { t, notice, useLanguage } from '../../../../i18n/language.js';
import { useAuth } from '../../../../context/AuthContext.jsx';
import { Card, Empty, Row } from '../../../../components/ui/basic.jsx';
import Loading from '../../../../components/ui/Loading.jsx';
import { date } from '../../../../utils/format.js';
import { useResource } from '../../components/shared.jsx';

function Result({ topic, student }) {
  useLanguage();
  if (student) {
    if (topic.score == null) return <small>{t("No published evidence yet")}</small>;
    return <Row>
      <progress max="100" value={topic.score} aria-label={topic.code + ' score'} />
      {topic.score}%
      {topic.priority && <span className="auto-state watch">{t("Review first")}</span>}
    </Row>;
  }
  if (!topic.measured) return <small>{t("No published evidence yet")}</small>;
  return <Row>
    <progress max={topic.measured} value={topic.below} aria-label={topic.code + t(' below target')} />
    {topic.below} / {topic.measured} {t("measured students below target")}
  </Row>;
}

export default function Revision() {
  useLanguage();
  const [state, refresh] = useResource('revision/');
  const student = useAuth().is('STUDENT');
  return <Loading state={state} retry={refresh}>{items => <>
    <Card title={student ? t('My revision plan') : t('Class revision priorities')}>
      <p>{student
        ? t('Start with the lowest scores among the outcomes covered by each assessment.')
        : t('Topics are ranked by the number of students below the department target.')}
        {' '}{t("Only published results count. Missing results are excluded.")}</p>
      <button onClick={refresh}>{t("Refresh plan")}</button>
      {!items.length && <Empty>{t("No upcoming assessments.")}</Empty>}
    </Card>
    {items.map(item => <Card title={notice(item.section) + ' · ' + item.name} key={item.id}>
      <small>{date(item.start)} {t("· Target")} {item.target}%</small>
      {!item.topics.length && <Empty>{t("No active learning outcomes linked to this assessment.")}</Empty>}
      {item.topics.map(topic => <div className="auto-line" key={topic.code}>
        <strong>{topic.code} · {topic.title}</strong>
        <div><Result topic={topic} student={student} /></div>
      </div>)}
    </Card>)}
  </>}</Loading>;
}
