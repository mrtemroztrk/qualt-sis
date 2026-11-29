import { useEffect, useState } from 'react';
import ActionButton from '../../components/ui/ActionButton.jsx';
import Paged from '../../components/ui/Paged.jsx';
import { Badge, Card, PageHead, Tabs } from '../../components/ui/basic.jsx';
import { request } from '../../api/client.js';
import { useRemembered } from '../../context/AppStateContext.jsx';
import { useDialog } from '../../context/DialogContext.jsx';
import { usePage } from '../../context/PageContext.jsx';
import { date, human } from '../../utils/format.js';
import { openFeedbackDetail } from './FeedbackDetail.jsx';
import { openSharingDetail } from './SharingDetail.jsx';

/** "N unread notification(s)." refreshed every 30 seconds. */
function UnreadCount() {
  const [text, setText] = useState('');

  useEffect(() => {
    let alive = true;

    const update = async () => {
      try {
        const data = await request('/api/feedback/notifications/?unread=true&page_size=1');
        if (alive) setText(`${data.count} unread notification(s).`);
      } catch {
        if (alive) setText('Notifications could not be refreshed.');
      }
    };

    update();
    const timer = setInterval(update, 30000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  return <p className="muted">{text}</p>;
}

export default function Notifications() {
  const dialog = useDialog();
  const { reload } = usePage();
  const [unread, setUnread] = useRemembered('notificationsUnread', false);

  return (
    <>
      <PageHead title="Notifications" subtitle="Updates to your feedback and sharing requests." />

      <Tabs
        items={[['all', 'All'], ['unread', 'Unread']]}
        selected={unread ? 'unread' : 'all'}
        onChange={value => setUnread(value === 'unread')}
      />

      <UnreadCount />

      <Paged
        path={'/api/feedback/notifications/' + (unread ? '?unread=true' : '')}
        render={notification => (
          <Card title={human(notification.event)}>
            <p className="muted">{date(notification.created_at)}</p>
            <Badge value={notification.is_read ? 'Read' : 'Unread'} />
            <div className="row">
              {notification.sharing_request && (
                <ActionButton onClick={() => openSharingDetail(dialog, notification.sharing_request)}>
                  Open sharing request
                </ActionButton>
              )}
              {notification.feedback && (
                <ActionButton onClick={() => openFeedbackDetail(dialog, notification.feedback)}>
                  Open conversation
                </ActionButton>
              )}
              {!notification.is_read && (
                <ActionButton onClick={() => request(
                  `/api/feedback/notifications/${notification.id}/read/`,
                  'POST',
                  {}
                ).then(reload)}>
                  Mark as read
                </ActionButton>
              )}
            </div>
          </Card>
        )}
      />
    </>
  );
}
