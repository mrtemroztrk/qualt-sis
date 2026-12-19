import { useSearchParams } from 'react-router-dom';
import { useState } from 'react';
import { Card, Empty } from '../../../../components/ui/basic.jsx';
import Loading from '../../../../components/ui/Loading.jsx';
import { useAuth } from '../../../../context/AuthContext.jsx';
import { date } from '../../../../utils/format.js';
import { t, text, useLanguage } from '../../../../i18n/language.js';
import { useResource } from '../../components/shared.jsx';

const labels = { risk: 'At risk', watch: 'Watch', on_track: 'On track', insufficient: 'More evidence needed' };

function Calculation({ row }) {
  const outcomes = new Map();
  for (const source of row.evidence) {
    const key = source.course + ' · ' + source.lo;
    if (!outcomes.has(key)) outcomes.set(key, { ...source, parts: [] });
    outcomes.get(key).parts.push(source);
  }
  const entries = Array.from(outcomes.values());
  if (!entries.length) return <Empty>{t('No published assessments are linked yet.')}</Empty>;
  const sum = entries.reduce((total, item) => total + Number(item.po_weight), 0);
  return <div className="calculation">
    {entries.map(item => <div className="source-row" key={item.course + item.lo}>
      <div><b>{item.course}</b>
        {item.parts.map(p => <div key={p.id}>{p.component} · {p.result}
          <div><small>{text('LO weight', 'LO ağırlığı')} {p.lo_weight} / {item.parts.reduce((total, part) => total + Number(part.lo_weight), 0)}</small></div>
        </div>)}</div>
      <div><b>{item.lo} · {item.lo_score}%</b><div>{item.lo_title}</div></div>
      <div><small>{text('PO weight', 'PO ağırlığı')}</small><b>{item.po_weight} / {sum}</b></div>
    </div>)}
    <div className="formula">
      {entries.every(e => e.po_weight === entries[0].po_weight)
        ? '(' + entries.map(e => e.lo_score).join(' + ') + ') ÷ ' + entries.length
        : '(' + entries.map(e => e.lo_score + ' × ' + e.po_weight).join(' + ') + ') ÷ ' + sum}
      {' ≈ '}{row.score}%
    </div>
    <p>{text('Assessment percentages are weighted to give a learning outcome (LO). The weighted average of those outcomes gives the program outcome (PO).',
      'Sınav yüzdeleri kendi ağırlıklarıyla ortalanarak öğrenim çıktısını (LO) verir. Bu çıktıların ağırlıklı ortalaması program çıktısıdır (PO).')}</p>
  </div>;
}

export default function Progress({ open }) {
  useLanguage();
  const [state, refresh] = useResource('progress/');
  const [params] = useSearchParams();
  const selected = params.get('outcome');
  const [filter, setFilter] = useState('');
  const [search, setSearch] = useState('');
  const student = useAuth().is('STUDENT');
  return <Loading state={state} retry={refresh}>{rows => {
    const shown = rows.filter(row => (!filter || row.status === filter) &&
      (row.student + ' ' + row.outcome).toLowerCase().includes(search.toLowerCase()));
    if (selected) shown.sort((a, b) => Number(String(b.id) === selected) - Number(String(a.id) === selected));
    return <>
      <Card title={t('Program outcomes')}>
        <p className="muted">{text('Published scores are checked every five minutes. Missing grades are excluded.',
          'Açıklanan notlar beş dakikada bir kontrol edilir. Eksik notlar ortalamaya katılmaz.')}</p>
        <div className="auto-grid">
          <input placeholder={t(student ? 'Find an outcome' : 'Find a student number or outcome')} aria-label={t('Find progress')} value={search} onChange={e => setSearch(e.target.value)} />
          <select aria-label={t('Status')} value={filter} onChange={e => setFilter(e.target.value)}>
            <option value="">{t('All statuses')}</option>
            {Object.entries(labels).map(([id, title]) => <option value={id} key={id}>{t(title)} ({rows.filter(r => r.status === id).length})</option>)}
          </select>
        </div>
      </Card>
      {!shown.length && <Empty>{t('No matching records in the latest review.')}</Empty>}
      {shown.map((row, index) => <Card key={row.id} className="outcome">
        <div className="row spread"><h2>{!student && row.student + ' · '}{row.outcome}</h2>
          <span className={'auto-state ' + row.status}>{t(labels[row.status])}</span></div>
        <div className="row">
          <strong>{row.score == null ? '—' : row.score + '%'}</strong>
          {row.score != null && <progress aria-label={row.outcome} value={row.score} max="100" />}
          <span>{text('Target', 'Hedef')} {row.target}%</span>
          {row.previous != null && <small>{t('Previous')} {row.previous}%</small>}
        </div>
        <details open={student && (selected ? String(row.id) === selected : index === 0)}>
          <summary>{text('How was this calculated?', 'Bu puan nasıl hesaplandı?')}</summary>
          <Calculation row={row} />
        </details>
        <div className="row spread"><small>{t('Last change')} · {date(row.updated)}</small>
          {student && ['watch', 'risk'].includes(row.status) &&
            <button onClick={() => open('study')}>{text('Find study time', 'Çalışma saati bul')} →</button>}</div>
      </Card>)}
    </>;
  }}</Loading>;
}
