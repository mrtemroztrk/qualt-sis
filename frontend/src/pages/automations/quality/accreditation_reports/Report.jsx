import { download } from '../../../../api/client.js';
import { Card, DataTable, Empty, Notice, Row } from '../../../../components/ui/basic.jsx';
import { base, Run } from '../../components/shared.jsx';

export default function Report({ data, path, id }) {
  return <>
    <Card title="Academic checks">
      {data.issues.length
        ? <ul>{data.issues.map(issue => <li key={issue}>{issue}</li>)}</ul>
        : <Notice>No configuration or grading gaps found.</Notice>}
    </Card>
    <Card title="Accreditation report">
      <p>{data.roster} approved students · Target {data.target}% · Published results only</p>
      <Row>
        {['pdf', 'xlsx'].map(type => <Run key={type} action={() =>
          download(base + path + 'report/' + type + '/', 'section-' + id + '.' + type)
        }>Download {type === 'pdf' ? 'PDF' : 'Excel'}</Run>)}
      </Row>
      {data.improve.length > 0 && <Notice>Below the mean target · {data.improve.join(', ')}</Notice>}
      {!data.outcomes.length && <Empty>No active learning outcomes.</Empty>}
      {data.outcomes.map(row => <div className="auto-line" key={row.code}>
        <strong>{row.code} · {row.title}</strong>
        <p>Program links (relative weights) · {row.links.join(', ') || 'None'}</p>
        {row.measured ? <>
          <Row>
            <progress value={row.average} max="100" aria-label={row.code + ' mean'} />
            Mean {row.average}% · {row.met} of {row.measured} measured students at target ({row.rate}%)
          </Row>
          {data.previous_term && <small>{data.previous_term} mean · {row.previous ?? 'Unmeasured'}</small>}
          <DataTable headers={['Below 50%', '50% to under 70%', '70% and above']} rows={[row.distribution]} />
        </> : <Empty>No published evidence yet.</Empty>}
      </div>)}
    </Card>
  </>;
}
