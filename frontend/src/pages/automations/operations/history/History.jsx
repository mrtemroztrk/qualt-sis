import { useEffect, useState } from 'react';
import { request } from '../../../../api/client.js';
import { Card, DataTable, Empty, Notice, Row } from '../../../../components/ui/basic.jsx';
import Loading from '../../../../components/ui/Loading.jsx';
import { date, human } from '../../../../utils/format.js';
import { base, Run, useResource } from '../../components/shared.jsx';

function duration(run) {
  if (!run.started_at || !run.finished_at) return '—';
  return (new Date(run.finished_at) - new Date(run.started_at)) + ' ms';
}

function Job({ job, refresh }) {
  const [confirm, setConfirm] = useState(false);
  const [requested, setRequested] = useState(null);
  const last = job.runs[0];
  const busy = job.active || (requested && requested > (last?.id || 0));
  const tone = { failed: 'risk', success: 'on_track', queued: 'watch', running: 'watch' };
  const interval = job.interval ? 'Every ' + job.interval / 60 + ' min' : 'Monday 08:00 · Istanbul';
  async function start() {
    const result = await request(base + 'runs/' + job.key + '/', 'POST');
    setRequested(result.id);
    setConfirm(false);
    refresh();
  }
  return <Card>
    <div className="row spread">
      <div><strong>{job.label}</strong><div><small>{interval}</small></div></div>
      <Row>
        <span className={'auto-state ' + (tone[last?.status] || '')}>{last ? human(last.status) : 'Not run yet'}</span>
        <button disabled={busy} onClick={() => setConfirm(!confirm)}>{confirm ? 'Cancel' : 'Run now'}</button>
      </Row>
    </div>
    {confirm && <div className="auto-line">
      <p>This runs {job.label.toLowerCase()} for all eligible accounts. It can update data and send inbox notifications.</p>
      <Run primary action={start}>Confirm run</Run>
    </div>}
    {last?.error && <Notice>Run #{last.id} · {last.error}</Notice>}
    {requested && <small role="status">Requested run #{requested}</small>}
    {!job.active && ['queued', 'running'].includes(last?.status) && <Notice>The last request timed out. You can retry.</Notice>}
    {last && <details>
      <summary>Latest request {date(last.queued_at)} · {last.processed} processed · {last.notices} new notices</summary>
      <DataTable headers={['Run', 'Requested', 'Source', 'Status', 'Duration', 'Processed', 'Notices', 'Error']}
        rows={job.runs.map(r => [r.id, date(r.queued_at), human(r.source), human(r.status), duration(r),
          r.processed, r.notices, r.error || '—'])} />
    </details>}
  </Card>;
}

export default function History() {
  const [state, refresh] = useResource('runs/');
  const busy = state.data?.some(job => job.active);
  useEffect(() => {
    if (!busy || state.loading || state.error) return;
    const timer = setTimeout(refresh, 4000);
    return () => clearTimeout(timer);
  }, [busy, state.loading, state.error, refresh]);
  return <>
    <Row><button onClick={refresh}>Refresh history</button><small>Last 10 requests per job · Local times</small></Row>
    <Loading state={state.data ? { ...state, loading: false } : state} retry={refresh}>{jobs => jobs.length
      ? jobs.map(job => <Job job={job} refresh={refresh} key={job.key} />)
      : <Empty>No jobs configured.</Empty>}</Loading>
  </>;
}
