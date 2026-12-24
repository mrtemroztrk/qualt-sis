import { t, useLanguage } from '../../i18n/language.js';
import { useEffect, useState } from 'react';
import ActionButton from '../../components/ui/ActionButton.jsx';
import Paged from '../../components/ui/Paged.jsx';
import Icon from '../../components/layout/Icon.jsx';
import { ListRow, PageHead, Tabs } from '../../components/ui/basic.jsx';
import { request } from '../../api/client.js';
import { useRemembered } from '../../context/AppStateContext.jsx';
import { useDialog } from '../../context/DialogContext.jsx';
import { usePage } from '../../context/PageContext.jsx';
import { date, human } from '../../utils/format.js';
import { openFeedbackDetail } from './FeedbackDetail.jsx';
import { openSharingDetail } from './SharingDetail.jsx';

/** "N unread notification(s)." refreshed every 30 seconds. */
function UnreadCount() {
  const language = useLanguage();
  const [text, setText] = useState('');

  useEffect(() => {
    let alive = true;

    const update = async () => {
      try {
        const data = await request('/api/feedback/notifications/?unread=true&page_size=1');
        if (alive) setText(`${data.count}${t(" unread notification(s).")}`);
      } catch {
        if (alive) setText(t('Notifications could not be refreshed.'));
      }
    };

    update();
    const timer = setInterval(update, 30000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [language]);

  return <span className="muted">{text}</span>;
}

export default function Notifications() {
  useLanguage();
  const dialog = useDialog();
  const { reload } = usePage();
  const [unread, setUnread] = useRemembered('notificationsUnread', false);

  return (
    <>
      <PageHead title={t("Notifications")} subtitle={t("Updates to your feedback and sharing requests.")} />

      <Tabs
        items={[['all', t('All')], ['unread', t('Unread')]]}
        selected={unread ? 'unread' : 'all'}
        onChange={value => setUnread(value === 'unread')}
        action={<UnreadCount />}
      />

      <Paged
        path={'/api/feedback/notifications/' + (unread ? '?unread=true' : '')}
        itemsClassName="list"
        render={notification => (
          <ListRow
            className={notification.is_read ? 'is-read' : 'is-unread'}
            icon={<Icon name="notifications" size={17} />}
            title={human(notification.event)}
            badges={!notification.is_read && <span className="badge accent">{t('New')}</span>}
            meta={date(notification.created_at)}
          >
              {notification.sharing_request && (
                <ActionButton onClick={() => openSharingDetail(dialog, notification.sharing_request)}>
                  {t("Open sharing request")}
                </ActionButton>
              )}
              {notification.feedback && (
                <ActionButton onClick={() => openFeedbackDetail(dialog, notification.feedback)}>
                  {t("Open conversation")}
                </ActionButton>
              )}
              {!notification.is_read && (
                <ActionButton onClick={() => request(
                  `/api/feedback/notifications/${notification.id}/read/`,
                  'POST',
                  {}
                ).then(reload)}>
                  {t("Mark as read")}
                </ActionButton>
              )}
          </ListRow>
        )}
      />
    </>
  );
}
