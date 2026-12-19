import { useNavigate } from 'react-router-dom';
import { Card, Empty, Row } from '../../../../components/ui/basic.jsx';
import Loading from '../../../../components/ui/Loading.jsx';
import { date } from '../../../../utils/format.js';
import { useResource } from '../../components/shared.jsx';

export default function Digest({ open, tools }) {
  const [state, refresh] = useResource('digest/');
  const navigate = useNavigate();
  return <Loading state={state} retry={refresh}>{data =>
    <Card title="Still ahead this week">
      <Row>
        <small>{data.start} – {data.end} · Campus week in Istanbul · Times shown locally</small>
        <button onClick={refresh}>Refresh</button>
      </Row>
      {data.pending > 0 && <button onClick={() => open('advising')}>Pending reviews · {data.pending} →</button>}
      {!data.items.length && <Empty>No more scheduled events this week.</Empty>}
      {data.items.map((item, index) => <article key={index} className="auto-line">
        <div className="row spread">
          <div><strong>{item.title}</strong><div>{date(item.time)}</div></div>
          {item.tool === 'library'
            ? <button onClick={() => navigate('/library')}>Library →</button>
            : <button onClick={() => open(item.tool)}>{tools.find(t => t.id === item.tool)?.title} →</button>}
        </div>
      </article>)}
    </Card>
  }</Loading>;
}
