import { useState } from 'react';
import { Card, DataTable, Empty, Row } from '../../../../components/ui/basic.jsx';
import Loading from '../../../../components/ui/Loading.jsx';
import { useAuth } from '../../../../context/AuthContext.jsx';
import { date } from '../../../../utils/format.js';
import { useResource } from '../../components/shared.jsx';

const labels = { risk: 'At risk', watch: 'Watch', on_track: 'On track', insufficient: 'More evidence needed' };

export default function Progress() {
  const [state, refresh] = useResource('progress/');
  const [filter, setFilter] = useState('');
  const [search, setSearch] = useState('');
  const { is } = useAuth();
  return <Loading state={state} retry={refresh}>{rows => {
    const shown = rows.filter(row => (!filter || row.status === filter) &&
      (row.student + ' ' + row.outcome).toLowerCase().includes(search.toLowerCase()));
    return <Card title="Program outcomes">
      <p>Reviewed every five minutes. A missing result is never counted as zero. Previous shows the last different score.</p>
      <div className="auto-grid">
        <input placeholder={is('STUDENT') ? 'Find an outcome' : 'Find a student number or outcome'} aria-label="Find progress" value={search} onChange={e => setSearch(e.target.value)} />
        <select aria-label="Status" value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="">All statuses</option>
          {Object.entries(labels).map(([id, title]) => <option value={id} key={id}>{title} ({rows.filter(r => r.status === id).length})</option>)}
        </select>
      </div>
      {!shown.length && <Empty>No matching records in the latest review.</Empty>}
      {shown.map(row => <details className="auto-line" key={row.id}>
        <summary>
          <strong>{!is('STUDENT') && row.student + ' · '}{row.outcome}</strong>
          <Row>
            <span className={'auto-state ' + row.status}>{labels[row.status]}</span>
            {row.score != null && <><progress aria-label={row.outcome} value={row.score} max="100" /> {row.score}%</>}
            {row.previous != null && <small>Previous {row.previous}%</small>}
          </Row>
        </summary>
        <small>Last change {date(row.updated)}</small>
        {row.evidence.length > 0 ? <>
          <div className="auto-evidence">
            <DataTable headers={['Course', 'Assessment', 'Score', 'LO', 'LO score', 'To LO', 'To PO']}
              rows={row.evidence.map(e => [e.course, e.component, e.result, e.lo, e.lo_score, e.lo_weight, e.po_weight])} />
          </div>
          <div className="auto-compact">
            {row.evidence.map(e => <div className="auto-line" key={e.id + e.lo}>
              <strong>{e.course} · {e.component}</strong>
              <div>{e.result} → {e.lo} ({e.lo_score}%)</div>
              <small>To LO {e.lo_weight} · To PO {e.po_weight}</small>
            </div>)}
          </div>
          <p>Each LO averages the assessment percentages using the “To LO” weights. The PO averages those LO scores using the “To PO” weights.</p>
        </> : <Empty>No published assessments are linked yet.</Empty>}
      </details>)}
    </Card>;
  }}</Loading>;
}
