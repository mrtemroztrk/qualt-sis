import { t, useLanguage } from '../../i18n/language.js';
import ActionButton from '../../components/ui/ActionButton.jsx';
import { Badge, Card } from '../../components/ui/basic.jsx';
import { F, choice } from '../../components/forms/fields.js';
import { request } from '../../api/client.js';
import { useDialog } from '../../context/DialogContext.jsx';
import { date } from '../../utils/format.js';

export const postFields = () => [
  F('title', t('Title'), 'text', { max: 200 }),
  F('body', t('Message'), 'textarea', { max: 10000 }),
  choice('status', t('Publication status'), ['DRAFT', 'PUBLISHED', 'ARCHIVED'], { value: 'DRAFT' })
];

/** One announcement, with "Edit post" when the user may edit it. */
export default function PostCard({ announcement, channel, manage = true }) {
  useLanguage();
  const { editor } = useDialog();

  return (
    <Card title={announcement.title}>
      <Badge value={announcement.status} />
      <p className="muted">
        {`${announcement.author_name} · ${date(announcement.published_at || announcement.created_at)}`}
      </p>
      <p className="copy">{announcement.body}</p>

      {manage && announcement.can_edit && (
        <ActionButton onClick={() => editor(
          t('Edit announcement'),
          postFields(),
          announcement,
          values => request(`/api/announcements/${channel}/${announcement.id}/`, 'PATCH', values)
        )}>
          {t("Edit post")}
        </ActionButton>
      )}
    </Card>
  );
}
