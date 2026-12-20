import { t, useLanguage } from '../../i18n/language.js';
import ActionButton from '../../components/ui/ActionButton.jsx';
import Paged from '../../components/ui/Paged.jsx';
import { Badge, Card, PageHead } from '../../components/ui/basic.jsx';
import { useDialog } from '../../context/DialogContext.jsx';
import { date } from '../../utils/format.js';
import { openSharingDetail } from './SharingDetail.jsx';
import { audit } from './shared.jsx';

export default function Sharing() {
  useLanguage();
  const dialog = useDialog();

  return (
    <>
      <PageHead
        title={t("Sharing permissions")}
        subtitle={t("Review the exact content and audience before agreeing.")}
      />
      <p className="notice">{audit()}</p>

      <Paged
        path="/api/feedback/sharing-requests/"
        render={proposal => (
          <Card title={proposal.feedback_title}>
            <Badge value={proposal.state} />
            <p className="muted">{`${proposal.student.name} · ${date(proposal.created_at)}`}</p>
            <ActionButton onClick={() => openSharingDetail(dialog, proposal.id)}>
              {t("Review proposal")}
            </ActionButton>
          </Card>
        )}
      />
    </>
  );
}
