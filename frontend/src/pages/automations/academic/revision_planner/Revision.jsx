import { useAuth } from '../../../../context/AuthContext.jsx';
import { Card, Empty, Row } from '../../../../components/ui/basic.jsx';
import Loading from '../../../../components/ui/Loading.jsx';
import { date } from '../../../../utils/format.js';
import { useResource } from '../../components/shared.jsx';

function Result({ topic, student }) {
  if (student) {
    if (topic.score == null) return <small>No published evidence yet</small>;
    return <Row>
      <progress max="100" value={topic.score} aria-label={topic.code + ' score'} />
      {topic.score}%
      {topic.priority && <span className="auto-state watch">Review first</span>}
    </Row>;
  }
  if (!topic.measured) return <small>No published evidence yet</small>;
  return <Row>
    <progress max={topic.measured} value={topic.below} aria-label={topic.code + ' below target'} />
    {topic.below} of {topic.measured} measured students below target
  </Row>;
}

export default function Revision() {
  const [state, refresh] = useResource('revision/');
  const student = useAuth().is('STUDENT');
  return <Loading state={state} retry={refresh}>{items => <>
    <Card title={student ? 'My revision plan' : 'Class revision priorities'}>
      <p>{student
        ? 'Start with the lowest scores among the outcomes covered by each assessment.'
        : 'Topics are ranked by the number of students below the department target.'}
        {' '}Only published results count. Missing results are excluded.</p>
      <button onClick={refresh}>Refresh plan</button>
      {!items.length && <Empty>No upcoming assessments.</Empty>}
    </Card>
    {items.map(item => <Card title={item.section + ' · ' + item.name} key={item.id}>
      <small>{date(item.start)} · Target {item.target}%</small>
      {!item.topics.length && <Empty>No active learning outcomes linked to this assessment.</Empty>}
      {item.topics.map(topic => <div className="auto-line" key={topic.code}>
        <strong>{topic.code} · {topic.title}</strong>
        <div><Result topic={topic} student={student} /></div>
      </div>)}
    </Card>)}
  </>}</Loading>;
}
