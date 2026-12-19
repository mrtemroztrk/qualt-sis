import { useState } from 'react';
import { Card, Empty, Notice } from '../../../../components/ui/basic.jsx';
import Loading from '../../../../components/ui/Loading.jsx';
import { useResource } from '../../components/shared.jsx';
import './matrix.css';

function Coverage({ data }) {
  const [focus, setFocus] = useState(null);
  const { outcomes, courses, uncovered } = data;
  if (!outcomes.length) return <Empty>No active program outcomes in this department.</Empty>;
  return <>
    <p>Each number counts active learning outcomes linked to a program outcome. Select a cell to see the links and relative weights.</p>
    <Notice>{uncovered.length ? 'No active course links · ' + uncovered.join(', ') : 'Every program outcome has at least one active course link.'}</Notice>
    {!courses.length ? <Empty>No active courses available.</Empty> :
      <div className="table-wrap matrix-table" tabIndex="0" aria-label="Curriculum coverage">
        <table>
          <thead><tr><th scope="col">Course</th>{outcomes.map(po =>
            <th key={po.id} scope="col" title={po.title}>{po.code}</th>)}</tr></thead>
          <tbody>{courses.map(course => <tr key={course.code}>
            <th scope="row" title={course.name}>{course.code}</th>
            {outcomes.map(po => {
              const links = course.cells[po.id] || [];
              return <td key={po.id}>
                <button aria-label={course.code + ' ' + po.code + ' · ' + links.length + ' links'}
                  aria-pressed={focus?.course === course && focus.po === po}
                  className={links.length ? 'mapped' : ''}
                  onClick={() => setFocus({ course, po, links })}>{links.length || '–'}</button>
              </td>;
            })}
          </tr>)}</tbody>
        </table>
      </div>}
    {focus && <section className="auto-line" aria-live="polite">
      <strong>{focus.course.code} · {focus.course.name}</strong>
      <p>{focus.po.code} · {focus.po.title}</p>
      {!focus.links.length && <Empty>No active learning outcome links this pair.</Empty>}
      {focus.links.map(link => <div className="row spread" key={link.code}>
        <span>{link.code} · {link.title}</span>
        <span className="auto-state">Weight {link.weight}</span>
      </div>)}
    </section>}
  </>;
}

export default function Matrix() {
  const [department, setDepartment] = useState('');
  const [state, refresh] = useResource('matrix/' + (department ? '?department=' + department : ''));
  return <Loading state={state} retry={refresh}>{data =>
    data.departments.length ? <Card title="Program outcome coverage">
      <label>Department
        <select value={data.selected} onChange={e => setDepartment(e.target.value)}>
          {data.departments.map(d => <option key={d.id} value={d.id}>{d.code} · {d.name}</option>)}
        </select>
      </label>
      <Coverage key={data.selected} data={data} />
    </Card> : <Empty>No department available.</Empty>
  }</Loading>;
}
