import { t, useLanguage } from '../../../../i18n/language.js';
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
  useLanguage();
  const [confirm, setConfirm] = useState(false);
  const [requested, setRequested] = useState(null);
  const last = job.runs[0];
  const busy = job.active || (requested && requested > (last?.id || 0));
  const tone = { failed: 'risk', success: 'on_track', queued: 'watch', running: 'watch' };
  const interval = job.interval ? t('Every ') + job.interval / 60 + t(' min') : t('Monday 08:00 · Istanbul');
  async function start() {
    const result = await request(base + 'runs/' + job.key + '/', 'POST');
    setRequested(result.id);
    setConfirm(false);
    refresh();
  }
  return <Card>
    <div className="row spread">
      <div><strong>{t(job.label)}</strong><div><small>{interval}</small></div></div>
      <Row>
        <span className={'auto-state ' + (tone[last?.status] || '')}>{last ? human(last.status) : t('Not run yet')}</span>
        <button disabled={busy} onClick={() => setConfirm(!confirm)}>{confirm ? t('Cancel') : t('Run now')}</button>
      </Row>
    </div>
    {confirm && <div className="auto-line">
      <p>{t("This runs")} {t(job.label).toLowerCase()} {t("for all eligible accounts. It can update data and send inbox notifications.")}</p>
      <Run primary action={start}>{t("Confirm run")}</Run>
    </div>}
    {last?.error && <Notice>{t("Run #")}{last.id} · {last.error}</Notice>}
    {requested && <small role="status">{t("Requested run #")}{requested}</small>}
    {!job.active && ['queued', 'running'].includes(last?.status) && <Notice>{t("The last request timed out. You can retry.")}</Notice>}
    {last && <details>
      <summary>{t("Latest request")} {date(last.queued_at)} · {last.processed} {t("processed ·")} {last.notices} {t("new notices")}</summary>
      <DataTable headers={[t('Run'), t('Requested'), t('Source'), t('Status'), t('Duration'), t('Processed'), t('Notices'), t('Error')]}
        rows={job.runs.map(r => [r.id, date(r.queued_at), human(r.source), human(r.status), duration(r),
          r.processed, r.notices, r.error || '—'])} />
    </details>}
  </Card>;
}

export default function History() {
  useLanguage();
  const [state, refresh] = useResource('runs/');
  const busy = state.data?.some(job => job.active);
  useEffect(() => {
    if (!busy || state.loading || state.error) return;
    const timer = setTimeout(refresh, 4000);
    return () => clearTimeout(timer);
  }, [busy, state.loading, state.error, refresh]);
  return <>
    <Row><button onClick={refresh}>{t("Refresh history")}</button><small>{t("Last 10 requests per job · Local times")}</small></Row>
    <Loading state={state.data ? { ...state, loading: false } : state} retry={refresh}>{jobs => jobs.length
      ? jobs.map(job => <Job job={job} refresh={refresh} key={job.key} />)
      : <Empty>{t("No jobs configured.")}</Empty>}</Loading>
  </>;
}
