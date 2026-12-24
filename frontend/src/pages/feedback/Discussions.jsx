import { t, useLanguage } from '../../i18n/language.js';
import ActionButton from '../../components/ui/ActionButton.jsx';
import Paged from '../../components/ui/Paged.jsx';
import Icon from '../../components/layout/Icon.jsx';
import { Badge, ListRow, PageHead } from '../../components/ui/basic.jsx';
import { useDialog } from '../../context/DialogContext.jsx';
import { date } from '../../utils/format.js';
import { openDiscussionDetail } from './DiscussionDetail.jsx';

export default function Discussions() {
  useLanguage();
  const dialog = useDialog();

  return (
    <>
      <PageHead title={t("Discussions")} subtitle={t("Feedback shared with permission.")} />
      <Paged
        path="/api/feedback/discussions/"
        itemsClassName="list"
        render={discussion => (
          <ListRow
            icon={<Icon name="discussions" size={17} />}
            title={discussion.title}
            badges={discussion.state !== 'PUBLISHED' && <Badge value={discussion.state + t(' · audit record')} />}
            meta={`${discussion.instructor.name} · ${date(discussion.published_at)}`}
            extra={<p className="list-extra copy clamp">{discussion.introduction || discussion.original_feedback}</p>}
          >
            <ActionButton onClick={() => openDiscussionDetail(dialog, discussion.id)}>
              {t("Open discussion")}
            </ActionButton>
          </ListRow>
        )}
      />
    </>
  );
}
