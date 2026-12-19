import { t, useLanguage } from '../../../../i18n/language.js';
import { useState } from 'react';
import Loading from '../../../../components/ui/Loading.jsx';
import { Card, DataTable, Empty } from '../../../../components/ui/basic.jsx';
import { useResource } from '../../components/shared.jsx';
import Report from './Report.jsx';
import Syllabus from '../../teaching/syllabus_import/Syllabus.jsx';
import ExamSchedule from '../../planning/exam_conflicts/ExamSchedule.jsx';

function Details({ id, mode }) {
  useLanguage();
  const path = 'sections/' + id + '/';
  const [state, refresh] = useResource(path);
  return <Loading state={state} retry={refresh}>{data => <>
    {data.report && mode === 'sections' && <Report data={data.report} path={path} id={id} />}
    {data.report && mode === 'syllabus' && <Syllabus path={path} manages={data.manages} teaches={data.teaches} refresh={refresh} />}
    {(mode === 'schedule' || !data.report) && <Card title={t("Assessment dates")}>
      <small>{t("Times use your local time zone. Reminders arrive within 24 hours of the assessment.")}</small>
      {data.exams.map(part => <ExamSchedule key={part.id} part={part} teaches={data.teaches} refresh={refresh} />)}
      {!data.exams.length && <Empty>{t("No assessment dates available.")}</Empty>}
    </Card>}
    {mode !== 'schedule' && <Card title={t("Weekly plan")}>
      <DataTable headers={[t('Week'), t('Topic')]} rows={data.weeks.map(w => [w.number, w.topic])} />
    </Card>}
  </>}</Loading>;
}

export default function Sections({ mode }) {
  useLanguage();
  const [state, refresh] = useResource('sections/');
  const [selected, setSelected] = useState('');
  return <Loading state={state} retry={refresh}>{sections => {
    const items = mode === 'schedule' ? sections.filter(s => s.teaches) : sections;
    if (!items.length) return <Card><Empty>{t("No sections available for this account.")}</Empty></Card>;
    const id = selected || items[0].id;
    return <>
      <label className="field">{t("Course section")}
        <select value={id} onChange={e => setSelected(e.target.value)}>
          {items.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </label>
      <Details key={id} id={id} mode={mode} />
    </>;
  }}</Loading>;
}
