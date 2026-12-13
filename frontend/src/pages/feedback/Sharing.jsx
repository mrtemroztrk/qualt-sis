import ActionButton from '../../components/ui/ActionButton.jsx';
import Paged from '../../components/ui/Paged.jsx';
import { Badge, Card, PageHead } from '../../components/ui/basic.jsx';
import { useDialog } from '../../context/DialogContext.jsx';
import { date } from '../../utils/format.js';
import { openSharingDetail } from './SharingDetail.jsx';
import { AUDIT } from './shared.jsx';

export default function Sharing() {
  const dialog = useDialog();

  return (
    <>
      <PageHead
        title="Sharing permissions"
        subtitle="Review the exact content and audience before agreeing."
      />
      <p className="notice">{AUDIT}</p>

      <Paged
        path="/api/feedback/sharing-requests/"
        render={proposal => (
          <Card title={proposal.feedback_title}>
            <Badge value={proposal.state} />
            <p className="muted">{`${proposal.student.name} · ${date(proposal.created_at)}`}</p>
            <ActionButton onClick={() => openSharingDetail(dialog, proposal.id)}>
              Review proposal
            </ActionButton>
          </Card>
        )}
      />
    </>
  );
}
