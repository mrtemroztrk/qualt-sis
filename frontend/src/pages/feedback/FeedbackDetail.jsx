import { t, useLanguage } from '../../i18n/language.js';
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
import { audit, conditionFields } from './shared.jsx';

/** Instructor asks the student for permission to share a feedback. */
export function openSharingEditor(editor, id) {
  editor(
    t('Request permission to share'),
    [
      opt('introduction', t('Your introduction'), 'textarea', { max: 3000 }),
      ...conditionFields(),
      opt('poll_question', t('Poll question (optional)'), 'text', { max: 300 }),
      opt('poll_options', t('Poll options, one per line'), 'lines', {
        help: t('Use 2–10 distinct options if you add a poll.')
      }),
      opt('poll_closes_at', t('Poll closes at'), 'datetime', { help: t('Your device’s local time.') })
    ],
    {},
    values => request(`/api/feedback/items/${id}/sharing-request/`, 'POST', values),
    {
      notice:
        audit() +
        t(' The original feedback is shared only after the student agrees ') +
        t('and you accept their conditions. Private replies are never shared.'),
      submit: t('Request permission')
    }
  );
}

export const openFeedbackDetail = (dialog, id) =>
  dialog.openModal(t('Private conversation'), <FeedbackDetail id={id} />);

export default function FeedbackDetail({ id }) {
  useLanguage();
  const dialog = useDialog();
  const { editor, confirmAction } = dialog;
  const { user, is } = useAuth();
  const { loadDepartments } = useAppState();
  const state = useLoad(() => request(`/api/feedback/items/${id}/`), [id]);

  return (
    <Loading state={state} retry={() => openFeedbackDetail(dialog, id)}>
      {feedback => (
        <>
          <p className="notice">{feedback.department_name || t('Awaiting department assignment')}</p>

          {is('ADMIN') && !feedback.department && (
            <ActionButton onClick={async () => {
              const departments = await loadDepartments();
              editor(
                t('Assign legacy feedback'),
                [choice('department', t('Department'), departmentOptions(departments), { numeric: true })],
                {},
                values => request(`/api/feedback/items/${id}/`, 'PATCH', values)
              );
            }}>
              {t("Assign department")}
            </ActionButton>
          )}

          <h3>{feedback.title}</h3>
          <p className="copy">{feedback.body}</p>
          <p className="muted">
            {`${feedback.student.name} · ${human(feedback.audience)} · ${date(feedback.created_at)}`}
          </p>

          {feedback.deleted_at && (
            <p className="notice">{t("This feedback was withdrawn. This is an audit record.")}</p>
          )}

          <Card title={t("Replies")}>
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
                t('Private reply'),
                [F('body', t('Message'), 'textarea', { max: 3000 })],
                {},
                values => request(`/api/feedback/items/${id}/replies/`, 'POST', values),
                { submit: t('Send reply'), after: () => openFeedbackDetail(dialog, id) }
              )}>
                {t("Reply")}
              </ActionButton>

              {is('STUDENT') && feedback.student.id === user.id && (
                <ActionButton
                  className="danger"
                  onClick={() => confirmAction(
                    t('Withdraw feedback?'),
                    t('This removes normal access and withdraws any sharing or ') +
                      t('discussion. Administrators retain the audit history.'),
                    () => request(`/api/feedback/items/${id}/`, 'DELETE')
                  )}
                >
                  {t("Withdraw feedback")}
                </ActionButton>
              )}

              {is('INSTRUCTOR', 'HEAD') && feedback.instructor === user.id && (
                <ActionButton onClick={() => openSharingEditor(editor, id)}>
                  {t("Request sharing permission")}
                </ActionButton>
              )}
            </div>
          )}
        </>
      )}
    </Loading>
  );
}
