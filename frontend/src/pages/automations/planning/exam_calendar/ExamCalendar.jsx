import { download } from '../../../../api/client.js';
import { Card, Empty, Row } from '../../../../components/ui/basic.jsx';
import Loading from '../../../../components/ui/Loading.jsx';
import { date } from '../../../../utils/format.js';
import { base, Run, useResource } from '../../components/shared.jsx';

export default function ExamCalendar() {
  const [state, refresh] = useResource('calendar/');
  return <Loading state={state} retry={refresh}>{items =>
    <Card title="Upcoming assessments">
      <p>Times are local. Download a new calendar file after date changes.</p>
      <Row>
        <button onClick={refresh}>Refresh</button>
        <Run disabled={!items.length} action={() => download(base + 'calendar/download/', 'qualt-exams.ics')}>
          Download calendar (.ics)
        </Run>
      </Row>
      {!items.length && <Empty>No upcoming assessments.</Empty>}
      {items.map(item => <article className="auto-line" key={item.id}>
        <strong>{item.section} · {item.name}</strong>
        <Row>
          {date(item.start)} – {date(item.end)}
          {item.overlap && <span className="auto-state watch">Overlaps another assessment</span>}
        </Row>
      </article>)}
    </Card>
  }</Loading>;
}
