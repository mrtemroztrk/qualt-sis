import { t, useLanguage } from '../../i18n/language.js';
import ActionButton from '../../components/ui/ActionButton.jsx';
import Loading from '../../components/ui/Loading.jsx';
import Paged from '../../components/ui/Paged.jsx';
import { Card } from '../../components/ui/basic.jsx';
import { F } from '../../components/forms/fields.js';
import { request } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useDialog } from '../../context/DialogContext.jsx';
import useLoad from '../../hooks/useLoad.js';
import { date } from '../../utils/format.js';
import { Conditions } from './shared.jsx';

export const openDiscussionDetail = (dialog, id) =>
  dialog.openModal(t('Discussion'), <DiscussionDetail id={id} />);

function IndividualVotes({ id, poll }) {
  return (
    <Paged
      path={`/api/feedback/discussions/${id}/votes/`}
      render={vote => (
        <Card title={vote.student.name}>
          <p>
            {(poll.options.find(option => option.index === vote.option)?.label || vote.option) +
              ' · ' + date(vote.updated_at)}
          </p>
        </Card>
      )}
    />
  );
}

function Poll({ id, discussion }) {
  useLanguage();
  const dialog = useDialog();
  const { user, is } = useAuth();
  const poll = discussion.poll;
  const canVote = is('STUDENT') && !poll.is_closed;

  return (
    <Card title={poll.question}>
      <p className="muted">{`${poll.is_closed ? t('Closed') : t('Closes')} · ${date(poll.closes_at)}`}</p>

      {is('STUDENT') && (
        <p className="notice">
          {t("Your vote is visible to the requesting instructor and administrators. Only the original feedback author’s identity is hidden from the instructor when identity sharing is disabled.")}
        </p>
      )}

      {poll.options.map(option => (
        <div className="row" key={option.index}>
          <p>{option.label + (poll.my_option === option.index ? t(' · Your vote') : '')}</p>
          {canVote && (
            <ActionButton onClick={() => dialog.confirmAction(
              t('Submit your vote?'),
              option.label,
              () => request(`/api/feedback/discussions/${id}/vote/`, 'POST', { option: option.index }),
              () => openDiscussionDetail(dialog, id)
            )}>
              {poll.my_option === option.index ? t('Selected') : t('Vote')}
            </ActionButton>
          )}
        </div>
      ))}

      {poll.results
        ? (
          <>
            <p>{`${poll.results.total_votes} votes`}</p>
            {poll.results.options.map(option => (
              <div key={option.label}>
                <p>{`${option.label}: ${option.votes} (${option.percentage}%)`}</p>
                <progress className="progress" max={100} value={option.percentage} aria-label={option.label} />
              </div>
            ))}
          </>
        )
        : <p className="muted">{t("Poll results are not shared with you.")}</p>}

      {(is('ADMIN') || (is('INSTRUCTOR', 'HEAD') && discussion.instructor.id === user.id)) && (
        <ActionButton onClick={() => dialog.openModal(t('Individual votes'), <IndividualVotes id={id} poll={poll} />)}>
          {t("View individual votes")}
        </ActionButton>
      )}
    </Card>
  );
}

export default function DiscussionDetail({ id }) {
  useLanguage();
  const dialog = useDialog();
  const { user, is } = useAuth();
  const state = useLoad(() => request(`/api/feedback/discussions/${id}/`), [id]);

  return (
    <Loading state={state}>
      {discussion => (
        <>
          <p className="notice">{discussion.department_name || t('Awaiting department assignment')}</p>
          <h3>{discussion.title}</h3>
          <p className="muted">{discussion.instructor.name}</p>
          <blockquote className="copy">{discussion.original_feedback}</blockquote>
          <p className="copy">{discussion.introduction}</p>

          <Conditions data={discussion.conditions} title={t("Sharing permissions")} />

          {discussion.poll && <Poll id={id} discussion={discussion} />}

          <Card title={t("Comments")}>
            <Paged
              path={`/api/feedback/discussions/${id}/comments/`}
              render={comment => (
                <Card title={comment.author.name}>
                  <p className="copy">{comment.body}</p>
                  <p className="muted">{date(comment.created_at)}</p>
                </Card>
              )}
            />
          </Card>

          {discussion.state === 'PUBLISHED' &&
            (is('STUDENT') || (is('INSTRUCTOR', 'HEAD') && discussion.instructor.id === user.id)) && (
            <ActionButton onClick={() => dialog.editor(
              t('New comment'),
              [F('body', t('Comment'), 'textarea', { max: 3000 })],
              {},
              values => request(`/api/feedback/discussions/${id}/comments/`, 'POST', values),
              { submit: t('Post comment'), after: () => openDiscussionDetail(dialog, id) }
            )}>
              {t("Add comment")}
            </ActionButton>
          )}
        </>
      )}
    </Loading>
  );
}
