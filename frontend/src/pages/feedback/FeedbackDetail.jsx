import ActionButton from '../../components/ui/ActionButton.jsx';
import Loading from '../../components/ui/Loading.jsx';
import Paged from '../../components/ui/Paged.jsx';
import { Card } from '../../components/ui/basic.jsx';
import { F, choice, departmentOptions, opt } from '../../components/forms/fields.js';
import { request } from '../../api/client.js';
import { useAppState } from '../../context/AppStateContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useDialog } from '../../context/DialogContext.jsx';
import useLoad from '../../hooks/useLoad.js';
import { date, human } from '../../utils/format.js';
import { AUDIT, conditionFields } from './shared.jsx';

/** Instructor asks the student for permission to share a feedback. */
export function openSharingEditor(editor, id) {
  editor(
    'Request permission to share',
    [
      opt('introduction', 'Your introduction', 'textarea', { max: 3000 }),
      ...conditionFields(),
      opt('poll_question', 'Poll question (optional)', 'text', { max: 300 }),
      opt('poll_options', 'Poll options, one per line', 'lines', {
        help: 'Use 2–10 distinct options if you add a poll.'
      }),
      opt('poll_closes_at', 'Poll closes at', 'datetime', { help: 'Your device’s local time.' })
    ],
    {},
    values => request(`/api/feedback/items/${id}/sharing-request/`, 'POST', values),
    {
      notice:
        AUDIT +
        ' The original feedback is shared only after the student agrees ' +
        'and you accept their conditions. Private replies are never shared.',
      submit: 'Request permission'
    }
  );
}

export const openFeedbackDetail = (dialog, id) =>
  dialog.openModal('Private conversation', <FeedbackDetail id={id} />);

export default function FeedbackDetail({ id }) {
  const dialog = useDialog();
  const { editor, confirmAction } = dialog;
  const { user, is } = useAuth();
  const { loadDepartments } = useAppState();
  const state = useLoad(() => request(`/api/feedback/items/${id}/`), [id]);

  return (
    <Loading state={state} retry={() => openFeedbackDetail(dialog, id)}>
      {feedback => (
        <>
          <p className="notice">{feedback.department_name || 'Awaiting department assignment'}</p>

          {is('ADMIN') && !feedback.department && (
            <ActionButton onClick={async () => {
              const departments = await loadDepartments();
              editor(
                'Assign legacy feedback',
                [choice('department', 'Department', departmentOptions(departments), { numeric: true })],
                {},
                values => request(`/api/feedback/items/${id}/`, 'PATCH', values)
              );
            }}>
              Assign department
            </ActionButton>
          )}

          <h3>{feedback.title}</h3>
          <p className="copy">{feedback.body}</p>
          <p className="muted">
            {`${feedback.student.name} · ${human(feedback.audience)} · ${date(feedback.created_at)}`}
          </p>

          {feedback.deleted_at && (
            <p className="notice">This feedback was withdrawn. This is an audit record.</p>
          )}

          <Card title="Replies">
            <Paged
              path={`/api/feedback/items/${id}/replies/`}
              render={reply => (
                <Card title={reply.author.name}>
                  <p className="copy">{reply.body}</p>
                  <p className="muted">{date(reply.created_at)}</p>
                </Card>
              )}
            />
          </Card>

          {!feedback.deleted_at && (
            <div className="row">
              <ActionButton onClick={() => editor(
                'Private reply',
                [F('body', 'Message', 'textarea', { max: 3000 })],
                {},
                values => request(`/api/feedback/items/${id}/replies/`, 'POST', values),
                { submit: 'Send reply', after: () => openFeedbackDetail(dialog, id) }
              )}>
                Reply
              </ActionButton>

              {is('STUDENT') && feedback.student.id === user.id && (
                <ActionButton
                  className="danger"
                  onClick={() => confirmAction(
                    'Withdraw feedback?',
                    'This removes normal access and withdraws any sharing or ' +
                      'discussion. Administrators retain the audit history.',
                    () => request(`/api/feedback/items/${id}/`, 'DELETE')
                  )}
                >
                  Withdraw feedback
                </ActionButton>
              )}

              {is('INSTRUCTOR', 'HEAD') && feedback.instructor === user.id && (
                <ActionButton onClick={() => openSharingEditor(editor, id)}>
                  Request sharing permission
                </ActionButton>
              )}
            </div>
          )}
        </>
      )}
    </Loading>
  );
}
