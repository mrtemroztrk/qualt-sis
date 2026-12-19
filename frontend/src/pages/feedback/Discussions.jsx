import { t, useLanguage } from '../../i18n/language.js';
import ActionButton from '../../components/ui/ActionButton.jsx';
import Paged from '../../components/ui/Paged.jsx';
import { Badge, Card, PageHead } from '../../components/ui/basic.jsx';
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
        render={discussion => (
          <Card title={discussion.title}>
            <p className="muted">{`${discussion.instructor.name} · ${date(discussion.published_at)}`}</p>
            <p className="copy">{discussion.introduction || discussion.original_feedback}</p>
            {discussion.state !== 'PUBLISHED' && <Badge value={discussion.state + t(' · audit record')} />}
            <ActionButton onClick={() => openDiscussionDetail(dialog, discussion.id)}>
              {t("Open discussion")}
            </ActionButton>
          </Card>
        )}
      />
    </>
  );
}
