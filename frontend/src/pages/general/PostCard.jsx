import { t, useLanguage } from '../../i18n/language.js';
import IconButton from '../../components/ui/IconButton.jsx';
import Icon from '../../components/layout/Icon.jsx';
import { Badge, ListRow } from '../../components/ui/basic.jsx';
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
    <ListRow
      className="post-row"
      icon={<Icon name="announcements" size={17} />}
      title={announcement.title}
      badges={announcement.status !== 'PUBLISHED' && <Badge value={announcement.status} />}
      meta={`${announcement.author_name} · ${date(announcement.published_at || announcement.created_at)}`}
      extra={<p className="list-extra copy">{announcement.body}</p>}
    >
      {manage && announcement.can_edit && (
        <IconButton icon="edit" label={t("Edit post")} onClick={() => editor(
          t('Edit announcement'),
          postFields(),
          announcement,
          values => request(`/api/announcements/${channel}/${announcement.id}/`, 'PATCH', values)
        )} />
      )}
    </ListRow>
  );
}
