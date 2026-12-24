import { t, useLanguage } from '../../i18n/language.js';
import ActionButton from '../../components/ui/ActionButton.jsx';
import Paged from '../../components/ui/Paged.jsx';
import Icon from '../../components/layout/Icon.jsx';
import { Badge, ListRow, PageHead } from '../../components/ui/basic.jsx';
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
        itemsClassName="list"
        render={proposal => (
          <ListRow
            icon={<Icon name="sharing" size={17} />}
            title={proposal.feedback_title}
            badges={<Badge value={proposal.state} />}
            meta={`${proposal.student.name} · ${date(proposal.created_at)}`}
          >
            <ActionButton onClick={() => openSharingDetail(dialog, proposal.id)}>
              {t("Review proposal")}
            </ActionButton>
          </ListRow>
        )}
      />
    </>
  );
}
