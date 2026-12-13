import ActionButton from '../../components/ui/ActionButton.jsx';
import Paged from '../../components/ui/Paged.jsx';
import { Badge, Card, PageHead } from '../../components/ui/basic.jsx';
import { F, check, choice } from '../../components/forms/fields.js';
import { all, request } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useDialog } from '../../context/DialogContext.jsx';
import { date, human } from '../../utils/format.js';
import { openFeedbackDetail } from './FeedbackDetail.jsx';
import { AUDIT } from './shared.jsx';

export default function Feedback() {
  const { is } = useAuth();
  const dialog = useDialog();

  const newFeedback = async () => {
    const instructors = await all('/api/feedback/instructors/');

    dialog.editor(
      'New private feedback',
      [
        F('title', 'Title', 'text', { max: 200 }),
        F('body', 'Your feedback', 'textarea', { max: 5000 }),
        choice('audience', 'Send to', [
          ['INSTRUCTOR', 'Selected instructor'],
          ['HEAD', 'Department heads'],
          ['BOTH', 'Instructor and department heads']
        ], { value: 'INSTRUCTOR' }),
        choice(
          'instructor',
          'Instructor',
          instructors.map(instructor => [
            instructor.id,
            instructor.name || 'Instructor ' + instructor.id
          ]),
          { numeric: true, required: false }
        ),
        check('is_anonymous', 'Hide my identity from recipients', true)
      ],
      {},
      values => request('/api/feedback/items/', 'POST', values),
      {
        notice: AUDIT + ' HEAD feedback is currently visible to all department heads.',
        submit: 'Send feedback',
        // "Department heads" needs no instructor: disable and clear it.
        fieldProps: raw => ({
          instructor: { disabled: raw.audience === 'HEAD', required: raw.audience !== 'HEAD' }
        }),
        transform: raw => (raw.audience === 'HEAD' ? { ...raw, instructor: '' } : raw),
        validate: values => {
          if (values.audience === 'HEAD') values.instructor = null;
        }
      }
    );
  };

  return (
    <>
      <PageHead title="Private feedback" subtitle="Conversations with instructors and department heads." />
      <p className="notice">{AUDIT}</p>

      {is('STUDENT') && (
        <ActionButton className="primary" onClick={newFeedback}>New feedback</ActionButton>
      )}

      <Paged
        path="/api/feedback/items/"
        render={feedback => (
          <Card title={feedback.title}>
            <p className="muted">
              {`${feedback.student.name} · ${human(feedback.audience)} · ${date(feedback.created_at)}`}
            </p>
            {feedback.deleted_at && <Badge value="Withdrawn · audit record" />}
            <p className="copy">{feedback.body}</p>
            <ActionButton onClick={() => openFeedbackDetail(dialog, feedback.id)}>
              Open conversation
            </ActionButton>
          </Card>
        )}
      />
    </>
  );
}
