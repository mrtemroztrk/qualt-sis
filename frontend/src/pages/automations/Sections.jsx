import { useState } from 'react';
import { request } from '../../api/client.js';
import Loading from '../../components/ui/Loading.jsx';
import { Card, DataTable, Empty, Row } from '../../components/ui/basic.jsx';
import { date } from '../../utils/format.js';
import { base, Run, useResource } from './shared.jsx';
import Report from './Report.jsx';
import Syllabus from './Syllabus.jsx';

function Schedule({ part, teaches, refresh }) {
  const [when, setWhen] = useState('');
  async function save(clear) {
    await request(base + 'exams/' + part.id + '/', clear ? 'DELETE' : 'PUT',
      clear ? undefined : { starts_at: new Date(when).toISOString() });
    refresh();
  }
  return <div className="auto-line">
    <strong>{part.name}</strong> · {part.starts_at ? date(part.starts_at) : 'Unscheduled'}
    {teaches && <Row>
      <input type="datetime-local" aria-label={part.name + ' date and time'} value={when} onChange={e => setWhen(e.target.value)} />
      <Run disabled={!when} action={() => save(false)}>Set date</Run>
      {part.starts_at && <Run action={() => save(true)}>Clear</Run>}
    </Row>}
  </div>;
}

function Details({ id }) {
  const path = 'sections/' + id + '/';
  const [state, refresh] = useResource(path);
  return <Loading state={state} retry={refresh}>{data => <>
    {data.report && <Report data={data.report} path={path} id={id} />}
    {data.report && <Syllabus path={path} manages={data.manages} teaches={data.teaches} refresh={refresh} />}
    <Card title="Assessment dates">
      <small>Times use your local time zone. Reminders arrive within 24 hours of the assessment.</small>
      {data.exams.map(part => <Schedule key={part.id} part={part} teaches={data.teaches} refresh={refresh} />)}
      {!data.exams.length && <Empty>No assessment dates available.</Empty>}
    </Card>
    <Card title="Weekly plan">
      <DataTable headers={['Week', 'Topic']} rows={data.weeks.map(w => [w.number, w.topic])} />
    </Card>
  </>}</Loading>;
}

export default function Sections() {
  const [state, refresh] = useResource('sections/');
  const [selected, setSelected] = useState('');
  return <Loading state={state} retry={refresh}>{items => {
    if (!items.length) return <Card><Empty>No sections available for this account.</Empty></Card>;
    const id = selected || items[0].id;
    return <>
      <label className="field">Course section
        <select value={id} onChange={e => setSelected(e.target.value)}>
          {items.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </label>
      <Details key={id} id={id} />
    </>;
  }}</Loading>;
}
