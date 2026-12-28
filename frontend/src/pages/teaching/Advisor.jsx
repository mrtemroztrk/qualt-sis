import { t, useLanguage } from '../../i18n/language.js';
import ActionButton from '../../components/ui/ActionButton.jsx';
import Paged from '../../components/ui/Paged.jsx';
import TermGate from '../../components/academic/TermGate.jsx';
import Icon from '../../components/layout/Icon.jsx';
import { Badge, Card, DataTable, ListRow, PageHead, Tabs } from '../../components/ui/basic.jsx';
import { F } from '../../components/forms/fields.js';
import { request } from '../../api/client.js';
import { useAppState, useRemembered } from '../../context/AppStateContext.jsx';
import { useDialog } from '../../context/DialogContext.jsx';
import { human, itemNotes, meetingText, person } from '../../utils/format.js';

function RegistrationForm({ registration }) {
  useLanguage();
  const { editor } = useDialog();
  const { terms } = useAppState();
  const term = terms.find(row => row.id === registration.term);
  const { student } = registration;
  // Retakes are on the form but do not count toward the term's limits.
  const hasRetake = registration.items.some(item => item.is_retake);
  const load = (label, total, limit) =>
    `${label} ${total}${limit ? ` / ${t('at most')} ${limit}` : ''}`;

  const decide = action => editor(
    action === 'approve' ? t('Approve registration') : t('Return registration'),
    [F('note', t('Note to student'), 'textarea', { required: action === 'return', max: 2000 })],
    {},
    values => request(`/api/registration/advisor/${registration.id}/${action}/`, 'POST', values),
    { submit: action === 'approve' ? t('Approve') : t('Return') }
  );

  return (
    <Card>
      <div className="panel-head">
        <div>
          <div className="list-title"><h2>{person(student)}</h2><Badge value={registration.status} /></div>
          <p className="muted">{`${student.student_no || '—'}${t(" · Year ")}${student.class_year ?? '—'}`}</p>
          <p className="muted">
            {load(t('Credits'), registration.counted_credit, term?.max_credit)}
            {' · '}
            {load(t('ECTS'), registration.counted_ects, term?.max_ects)}
            {hasRetake && ` (${t('retakes not counted')})`}
          </p>
        </div>
        {registration.status === 'SUBMITTED' && (
          <div className="row">
            <ActionButton className="primary" onClick={() => decide('approve')}>{t("Approve")}</ActionButton>
            <ActionButton onClick={() => decide('return')}>{t("Return for changes")}</ActionButton>
          </div>
        )}
      </div>

      <DataTable
        headers={[
          t('Course'), t('Course type'), t('Credits'), t('ECTS'), t('Section'),
          t('Instructor'), t('Meetings'), t('Warnings')
        ]}
        rows={registration.items.map(item => {
          const { course, number, instructor } = item.section;
          return [
            `${course.code} · ${course.name}`,
            human(course.kind),
            course.credit,
            course.ects,
            number,
            person(instructor),
            meetingText(item.section) || t('Meeting times have not been set.'),
            itemNotes(item) || '—'
          ];
        })}
      />

      {registration.advisor_note && <p className="notice">{registration.advisor_note}</p>}
    </Card>
  );
}

// The forms that wait for a decision come first; the others are one click away.
const FORM_FILTERS = [['SUBMITTED', 'Pending'], ['APPROVED', 'Approved'], ['RETURNED', 'Returned'], ['ALL', 'All']];

export default function Advisor() {
  useLanguage();
  const [status, setStatus] = useRemembered('advisorFormStatus', 'SUBMITTED');
  return (
    <>
      <PageHead title={t("Advisor review")} subtitle={t("Review course selections from your assigned students.")} />
      <TermGate>
        {(term, termQuery) => (
          <div key={term}>
            <Card title={t("Registration forms")}>
              <Tabs
                items={FORM_FILTERS.map(([value, label]) => [value, t(label)])}
                selected={status}
                onChange={setStatus}
              />
              <Paged
                path={'/api/registration/advisor/' + termQuery + (status === 'ALL' ? '' : '&status=' + status)}
                itemsClassName="stack"
                render={registration => <RegistrationForm registration={registration} />}
              />
            </Card>

            <Card title={t("Your advisees")}>
              <Paged
                path={'/api/registration/advisor/students/' + termQuery}
                itemsClassName="list"
                render={student => (
                  <ListRow
                    icon={<Icon name="profile" size={17} />}
                    title={person(student)}
                    badges={student.registration
                      ? <Badge value={student.registration.status} />
                      : <span className="badge">{t('Not started')}</span>}
                    meta={`${student.student_no || '—'}${t(" · Year ")}${student.class_year ?? '—'}`}
                  />
                )}
              />
            </Card>
          </div>
        )}
      </TermGate>
    </>
  );
}
