import { useState } from 'react';
import { request } from '../../../../api/client.js';
import { Notice, Row } from '../../../../components/ui/basic.jsx';
import { date } from '../../../../utils/format.js';
import { base, Run } from '../../components/shared.jsx';

export default function ExamSchedule({ part, teaches, refresh }) {
  const [when, setWhen] = useState('');
  const [minutes, setMinutes] = useState(part.minutes);
  const [preview, setPreview] = useState(null);
  const path = base + 'exams/' + part.id + '/';
  const slot = when ? { starts_at: new Date(when).toISOString(), minutes: Number(minutes) } : null;
  const checked = preview && preview.start === when && preview.minutes === minutes;
  const conflict = checked && (preview.students > 0 || preview.instructor_busy);

  async function check() {
    const result = await request(path, 'POST', slot);
    setPreview({ ...result, start: when, minutes });
  }
  async function save(clear) {
    try {
      await request(path, clear ? 'DELETE' : 'PUT', clear ? undefined : { ...slot, allow_conflicts: conflict });
      refresh();
    } catch (error) {
      setPreview(null);
      throw error;
    }
  }
  return <div className="auto-line">
    <strong>{part.name}</strong> · {part.starts_at ? date(part.starts_at) + ' · ' + part.minutes + ' min' : 'Unscheduled'}
    {teaches && <>
      <div className="auto-grid">
        <label>New date and time
          <input type="datetime-local" aria-label={part.name + ' date and time'} value={when}
            onChange={e => { setWhen(e.target.value); setPreview(null); }} />
        </label>
        <label>Duration in minutes
          <input type="number" min="1" max="360" value={minutes}
            onChange={e => { setMinutes(e.target.value); setPreview(null); }} />
        </label>
      </div>
      {checked && <Notice>{conflict
        ? 'Overlapping assessments for ' + preview.students + ' student(s).' + (preview.instructor_busy ? ' You are also scheduled to teach another assessment.' : '')
        : 'No overlapping assessments found for you or your approved students.'}</Notice>}
      <Row>
        <Run disabled={!when || !minutes} action={check}>Check conflicts</Run>
        {checked && <Run primary action={() => save(false)}>{conflict ? 'Schedule despite conflicts' : 'Set date'}</Run>}
        {part.starts_at && <Run action={() => save(true)}>Clear</Run>}
      </Row>
    </>}
  </div>;
}
