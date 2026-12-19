import { t, useLanguage } from '../../i18n/language.js';
import ActionButton from '../../components/ui/ActionButton.jsx';
import Loading from '../../components/ui/Loading.jsx';
import { Badge, Card } from '../../components/ui/basic.jsx';
import { request } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useDialog } from '../../context/DialogContext.jsx';
import useLoad from '../../hooks/useLoad.js';
import { date } from '../../utils/format.js';
import { audit, Conditions, conditionFields } from './shared.jsx';

export const openSharingDetail = (dialog, id) =>
  dialog.openModal(t('Sharing proposal'), <SharingDetail id={id} />);

export default function SharingDetail({ id }) {
  useLanguage();
  const { editor, confirmAction } = useDialog();
  const { user, is } = useAuth();
  const state = useLoad(() => request(`/api/feedback/sharing-requests/${id}/`), [id]);
  const base = `/api/feedback/sharing-requests/${id}/`;

  return (
    <Loading state={state}>
      {proposal => {
        const isStudentOwner = is('STUDENT') && proposal.student.id === user.id;
        const isInstructorOwner = is('INSTRUCTOR', 'HEAD') && proposal.instructor === user.id;

        return (
          <>
            <p className="notice">{proposal.department_name || t('Awaiting department assignment')}</p>
            <h3>{proposal.feedback_title}</h3>
            <Badge value={proposal.state} />
            <p className="notice">{audit()}</p>

            <Card title={t("Original feedback")}>
              <p className="copy">{proposal.feedback_body}</p>
            </Card>

            <Card title={t("Instructor introduction")}>
              <p className="copy">{proposal.introduction || t('No introduction.')}</p>
            </Card>

            {proposal.poll_question && (
              <Card title={t("Proposed poll")}>
                <p>{proposal.poll_question}</p>
                {proposal.poll_options.map((option, index) => (
                  <p key={index}>{`${index + 1}. ${option}`}</p>
                ))}
                <p className="muted">{t('Closes ') + date(proposal.poll_closes_at)}</p>
              </Card>
            )}

            <Conditions
              data={proposal.conditions}
              title={proposal.state === 'PUBLISHED' ? t('Published conditions') : t('Instructor proposal')}
            />

            {proposal.student_conditions && (
              <Conditions data={proposal.student_conditions} title={t("Student’s accepted conditions")} />
            )}

            <div className="row">
              {isStudentOwner && proposal.state === 'PENDING' && (
                <>
                  <ActionButton onClick={() => confirmAction(
                    t('Reject sharing?'),
                    t('Your private conversation will remain available.'),
                    () => request(base + 'respond/', 'POST', { action: 'reject' })
                  )}>
                    {t("Reject")}
                  </ActionButton>

                  <ActionButton onClick={() => confirmAction(
                    t('Approve this proposal?'),
                    t('Approve the exact original text, introduction, poll and permissions ') +
                      t('shown above. The instructor must still publish it.'),
                    () => request(base + 'respond/', 'POST', { action: 'approve' })
                  )}>
                    {t("Approve")}
                  </ActionButton>

                  <ActionButton onClick={() => editor(
                    t('Your sharing conditions'),
                    conditionFields(),
                    proposal.conditions,
                    values => request(base + 'respond/', 'POST', { action: 'counter', conditions: values }),
                    { notice: audit(), submit: t('Send conditions') }
                  )}>
                    {t("Propose conditions")}
                  </ActionButton>
                </>
              )}

              {isInstructorOwner && ['APPROVED', 'COUNTERED'].includes(proposal.state) && (
                <ActionButton
                  className="primary"
                  onClick={() => confirmAction(
                    t('Publish this discussion?'),
                    t('Publish using the student’s exact accepted conditions shown above.'),
                    () => request(base + 'publish/', 'POST', { accept_conditions: true })
                  )}
                >
                  {t("Accept conditions and publish")}
                </ActionButton>
              )}

              {(isStudentOwner || isInstructorOwner) &&
                ['PENDING', 'APPROVED', 'COUNTERED', 'PUBLISHED'].includes(proposal.state) && (
                <ActionButton
                  className="danger"
                  onClick={() => confirmAction(
                    t('Withdraw sharing?'),
                    t('The discussion will no longer be shared and cannot be republished. ') +
                      t('Private replies remain available. Administrators retain audit access.'),
                    () => request(base + 'withdraw/', 'POST', {})
                  )}
                >
                  {t("Withdraw sharing")}
                </ActionButton>
              )}
            </div>
          </>
        );
      }}
    </Loading>
  );
}
