import { useResource } from './shared.jsx';
import { date } from '../../../utils/format.js';
import { ErrorBox } from '../../../components/ui/basic.jsx';

export default function AttentionPanel({ open }) {
  const [state, refresh] = useResource('inbox/');
  const unread = (state.data || []).filter(item => !item.read);
  return <section className="center-updates">
    <div className="row spread">
      <h2>Recent updates</h2>
      <button onClick={() => open('inbox')}>View inbox {unread.length > 0 && '· ' + unread.length + ' unread'}</button>
    </div>
    {state.error ? <><ErrorBox error={state.error} /><button onClick={refresh}>Try again</button></>
      : state.loading ? <small>Checking for updates…</small>
      : !unread.length ? <small>You’re up to date.</small>
      : unread.slice(0, 3).map(item => <div key={item.id} className="center-update">
          <span>{item.message}</span><small>{date(item.created_at)}</small>
        </div>)}
  </section>;
}
