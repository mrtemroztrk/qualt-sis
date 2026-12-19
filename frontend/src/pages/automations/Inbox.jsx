import { request } from '../../api/client.js';
import Loading from '../../components/ui/Loading.jsx';
import { Card, Empty, Row } from '../../components/ui/basic.jsx';
import { date } from '../../utils/format.js';
import { base, Run, useResource } from './shared.jsx';

export default function Inbox() {
  const [state, refresh] = useResource('inbox/');
  return <Loading state={state} retry={refresh}>{items => (
    <Card title="Recent updates">
      <Row>
        <button onClick={refresh}>Refresh</button>
        <Run disabled={!items.some(i => !i.read)} action={async () => {
          await request(base + 'inbox/', 'POST');
          refresh();
        }}>Mark all as read</Run>
      </Row>
      {!items.length && <Empty>Your reminders and new results will appear here.</Empty>}
      {items.map(item => <article key={item.id} className="auto-line">
        <small>{!item.read && <strong>New · </strong>}{date(item.created_at)}</small>
        <div>{item.message}</div>
      </article>)}
    </Card>
  )}</Loading>;
}
