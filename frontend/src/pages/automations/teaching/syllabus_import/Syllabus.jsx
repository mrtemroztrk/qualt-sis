import { t, useLanguage } from '../../../../i18n/language.js';
import { useState } from 'react';
import { request } from '../../../../api/client.js';
import { Card, Notice, Row } from '../../../../components/ui/basic.jsx';
import { base, Run } from '../../components/shared.jsx';

function Review({ name, rows, fields, change, programs }) {
  useLanguage();
  const edit = (index, update) => change(rows.map((row, i) => i === index ? { ...row, ...update } : row));
  if (!rows.length) return null;
  return <section>
    <h3>{name}</h3>
    {rows.map((row, index) => <div key={index} className="auto-line">
      <div className="auto-grid">
        {fields.map(([field, label]) => <label key={field}>{label}
          <input value={row[field]} onChange={e => edit(index, { [field]: e.target.value })} />
        </label>)}
        {programs && <label>{t("Suggested program outcome")}
          <select value={row.program || ''} onChange={e => edit(index, { program: Number(e.target.value) || null })}>
            <option value="">{t("No link")}</option>
            {programs.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </label>}
      </div>
      <button type="button" onClick={() => change(rows.filter((_, i) => i !== index))}>{t("Remove from draft")}</button>
    </div>)}
  </section>;
}

export default function Syllabus({ path, manages, teaches, refresh }) {
  useLanguage();
  const [file, setFile] = useState(null);
  const [draft, setDraft] = useState(null);
  async function preview() {
    const form = new FormData();
    form.append('file', file);
    setDraft(await request(base + path + 'syllabus/preview/', 'POST', form));
  }
  async function confirm() {
    const payload = { weeks: draft.weeks, components: teaches ? draft.components : [], outcomes: manages ? draft.outcomes : [] };
    await request(base + path + 'syllabus/apply/', 'POST', payload);
    refresh();
  }
  const bind = key => ({ rows: draft[key], change: rows => setDraft({ ...draft, [key]: rows }) });
  return <Card title={t("Review a course PDF")}>
      <p>{t("Upload a searchable PDF (3 MB, 30 pages max). Use separate lines such as “LO1: Data modelling”, “Week 1: Tables” and “Final 60%”.")}</p>
      <p>{t("Existing records are kept. Remove duplicates before saving. Only the assigned instructor can save assessments. Course outcomes require a department head or administrator.")}</p>
      <Row>
        <input type="file" accept="application/pdf" aria-label={t("Syllabus PDF")}
          onChange={e => { setFile(e.target.files[0]); setDraft(null); }} />
        <Run disabled={!file} action={preview}>{t("Preview PDF")}</Run>
      </Row>
      {draft && <>
        <h3>{t("Review extracted items")}</h3>
        {draft.warnings.map(w => <Notice key={w}>{w}</Notice>)}
        {manages ? <Review name="Learning outcomes" {...bind('outcomes')} programs={draft.programs}
          fields={[[ 'code', t('LO code') ], ['title', t('Title')], ['weight', t('Link weight')]]} /> :
          draft.outcomes.map(o => <p key={o.code}>{o.code} · {o.title} {t("(read only)")}</p>)}
        {teaches ? <Review name="Assessments" {...bind('components')} fields={[[ 'name', t('Name') ], ['weight', t('Weight (%)')]]} /> :
          draft.components.map(c => <p key={c.name}>{c.name} · {c.weight}{t("% (read only)")}</p>)}
        <Review name="Weekly topics" {...bind('weeks')} fields={[[ 'number', t('Week') ], ['topic', t('Topic')]]} />
        <Row>
          <Run primary action={confirm}>{t("Confirm and save editable items")}</Run>
          <button onClick={() => setDraft(null)}>{t("Discard draft")}</button>
        </Row>
      </>}
  </Card>;
}
