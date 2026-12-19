import { useState } from 'react';
import { request } from '../../../../api/client.js';
import { Card, Empty, Notice } from '../../../../components/ui/basic.jsx';
import Loading from '../../../../components/ui/Loading.jsx';
import { base, Run, useResource } from '../../components/shared.jsx';

function Policy({ policy }) {
  const [form, setForm] = useState(policy);
  const [saved, setSaved] = useState(false);
  const fields = [['risk', 'Risk below (%)'], ['target', 'Target (%)'], ['minimum', 'Minimum assessments']];
  return <Card title={policy.name}>
    <div className="auto-grid">
      {fields.map(([field, label]) => <label key={field}>{label}
        <input type="number" min="1" max="100" value={form[field]} onChange={e => {
          setSaved(false);
          setForm({ ...form, [field]: e.target.value });
        }} />
      </label>)}
    </div>
    <Run primary action={async () => {
      await request(base + 'policies/', 'PUT', form);
      setSaved(true);
    }}>Save thresholds</Run>
    {saved && <Notice>Saved. The next academic review will use these thresholds.</Notice>}
    <h3>Program outcomes without an active LO</h3>
    {policy.gaps.length ? policy.gaps.map(gap => <p key={gap}>{gap}</p>) : <Empty>No gaps found.</Empty>}
  </Card>;
}

export default function Policies() {
  const [state, refresh] = useResource('policies/');
  return <Loading state={state} retry={refresh}>{rows => rows.map(p => <Policy key={p.department} policy={p} />)}</Loading>;
}
