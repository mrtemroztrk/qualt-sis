import { t, notice, useLanguage } from '../../../../i18n/language.js';
import { request } from '../../../../api/client.js';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../../context/AuthContext.jsx';
import Loading from '../../../../components/ui/Loading.jsx';
import { Card, Empty, Row } from '../../../../components/ui/basic.jsx';
import { date } from '../../../../utils/format.js';
import { base, Run, useResource } from '../../components/shared.jsx';

const destinations = {
  digest: 'digest', study: 'study', 'study-conflict': 'study',
  exam: 'calendar', 'exam-change': 'calendar', 'teaching-exam': 'calendar',
  revision: 'revision', review: 'advising', decision: 'advising',
  health: 'sections', report: 'sections', gap: 'policies', progress: 'progress',
  skipped: 'queue', expired: 'queue', offer: 'queue',
};

const studentPages = {
  registration: ['/registration', 'Course registration'], grade: ['/grades', 'Grades'],
  room: ['/library', 'Library'], consent: ['/sharing', 'Sharing permissions'],
};

export default function Inbox({ tools, open }) {
  useLanguage();
  const [state, refresh] = useResource('inbox/');
  const navigate = useNavigate();
  const { is } = useAuth();
  function shortcut(category) {
    const target = tools.find(tool => tool.id === destinations[category]);
    if (target) return <button onClick={() => open(target.id)}>{target.title} →</button>;
    const page = studentPages[category];
    if (page && is('STUDENT')) {
      return <button onClick={() => navigate(page[0])}>{t(page[1])} →</button>;
    }
    return null;
  }
  return <Loading state={state} retry={refresh}>{items => (
    <Card title={t("Recent updates")}>
      <Row>
        <button onClick={refresh}>{t("Refresh")}</button>
        <Run disabled={!items.some(i => !i.read)} action={async () => {
          await request(base + 'inbox/', 'POST');
          refresh();
        }}>{t("Mark all as read")}</Run>
      </Row>
      {!items.length && <Empty>{t("Your reminders and new results will appear here.")}</Empty>}
      {items.map(item => <article key={item.id} className="auto-line">
        <small>{!item.read && <strong>{t("New ·")} </strong>}{date(item.created_at)}</small>
        <div className="row spread"><span>{notice(item.message)}</span>{shortcut(item.category)}</div>
      </article>)}
    </Card>
  )}</Loading>;
}
