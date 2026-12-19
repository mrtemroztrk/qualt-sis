import { t, useLanguage } from '../../i18n/language.js';
import ActionButton from '../../components/ui/ActionButton.jsx';
import Paged from '../../components/ui/Paged.jsx';
import TermGate from '../../components/academic/TermGate.jsx';
import { Badge, Card, DataTable, PageHead } from '../../components/ui/basic.jsx';
import { F } from '../../components/forms/fields.js';
import { request } from '../../api/client.js';
import { useDialog } from '../../context/DialogContext.jsx';
import { human, itemNotes, person } from '../../utils/format.js';

function RegistrationForm({ registration }) {
  useLanguage();
  const { editor } = useDialog();

  const decide = action => editor(
    action === 'approve' ? t('Approve registration') : t('Return registration'),
    [F('note', t('Note to student'), 'textarea', { required: action === 'return', max: 2000 })],
    {},
    values => request(`/api/registration/advisor/${registration.id}/${action}/`, 'POST', values),
    { submit: action === 'approve' ? t('Approve') : t('Return') }
  );

  return (
    <Card title={person(registration.student)}>
      <Badge value={registration.status} />
      <p>{`${registration.counted_credit}${t(" counted credits · ")}${registration.counted_ects}${t(" counted ECTS")}`}</p>

      <DataTable
        headers={[t('Course'), t('Section'), t('Notes')]}
        rows={registration.items.map(item => [
          item.section.course.code,
          item.section.number,
          itemNotes(item)
        ])}
      />

      {registration.advisor_note && <p className="notice">{registration.advisor_note}</p>}

      {registration.status === 'SUBMITTED' && (
        <div className="row">
          <ActionButton onClick={() => decide('approve')}>{t("Approve")}</ActionButton>
          <ActionButton onClick={() => decide('return')}>{t("Return for changes")}</ActionButton>
        </div>
      )}
    </Card>
  );
}

export default function Advisor() {
  useLanguage();
  return (
    <>
      <PageHead title={t("Advisor review")} subtitle={t("Review course selections from your assigned students.")} />
      <TermGate>
        {(term, termQuery) => (
          <div key={term}>
            <Card title={t("Your advisees")}>
              <Paged
                path={'/api/registration/advisor/students/' + termQuery}
                render={student => (
                  <Card title={person(student)}>
                    <p>
                      {`${student.student_no || '—'}${t(" · Year ")}${student.class_year ?? '—'} · ` +
                        (student.registration ? human(student.registration.status) : t('Not started'))}
                    </p>
                  </Card>
                )}
              />
            </Card>

            <Card title={t("Registration forms")}>
              <Paged
                path={'/api/registration/advisor/' + termQuery}
                render={registration => <RegistrationForm registration={registration} />}
              />
            </Card>
          </div>
        )}
      </TermGate>
    </>
  );
}
