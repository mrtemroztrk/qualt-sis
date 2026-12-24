import { t, useLanguage } from '../../i18n/language.js';
import ActionButton from '../../components/ui/ActionButton.jsx';
import IconButton from '../../components/ui/IconButton.jsx';
import Loading from '../../components/ui/Loading.jsx';
import Paged from '../../components/ui/Paged.jsx';
import SectionCard from '../../components/academic/SectionCard.jsx';
import TermGate from '../../components/academic/TermGate.jsx';
import { Badge, Card, DataTable, Empty, ErrorBox, PageHead } from '../../components/ui/basic.jsx';
import { all, request } from '../../api/client.js';
import { useAppState } from '../../context/AppStateContext.jsx';
import { useDialog } from '../../context/DialogContext.jsx';
import { usePage } from '../../context/PageContext.jsx';
import useLoad from '../../hooks/useLoad.js';
import { date, itemNotes } from '../../utils/format.js';

function RegistrationTerm({ termId, termQuery }) {
  useLanguage();
  const { terms } = useAppState();
  const { confirmAction } = useDialog();
  const { reload } = usePage();

  const state = useLoad(() => Promise.allSettled([
    request('/api/courses/my-plan/' + termQuery),
    request('/api/registration/retakes/' + termQuery),
    all('/api/registration/mine/' + termQuery)
  ]), [termQuery]);

  return (
    <Loading state={state}>
      {results => {
        const plan = results[0].status === 'fulfilled' ? results[0].value : null;
        const retakes = results[1].status === 'fulfilled' ? results[1].value : [];
        const forms = results[2].status === 'fulfilled' ? results[2].value : [];
        const failures = results.filter(result => result.status === 'rejected');

        const term = terms.find(item => String(item.id) === termId);
        const now = Date.now();
        const open =
          (new Date(term.registration_start) <= now && now < new Date(term.registration_end)) ||
          (new Date(term.add_drop_start) <= now && now < new Date(term.add_drop_end));

        const form = forms[0];

        const allowed = plan
          ? new Set([...plan.mandatory_courses, ...plan.elective_options, ...retakes]
            .map(course => course.id))
          : new Set();

        return (
          <>
            {failures.map((result, index) => <ErrorBox key={index} error={result.reason} />)}

            <p className="notice copy">
              {`${t("Registration: ")}${date(term.registration_start)} – ${date(term.registration_end)}\n` +
                `${t("Add/drop: ")}${date(term.add_drop_start)} – ${date(term.add_drop_end)}`}
            </p>

            {!open && <p className="notice">{t("Course registration is currently closed.")}</p>}

            {plan && (
              <Card title={t("Your term plan")} className="tour-plan">
                <p>{`${t("Year ")}${plan.class_year}${t(" · Choose ")}${plan.elective_count}${t(" elective course(s).")}`}</p>
                <DataTable
                  headers={[t('Mandatory course'), t('Prerequisites')]}
                  rows={plan.mandatory_courses.map(course => [
                    `${course.code} · ${course.name}`,
                    course.missing_prerequisites.length
                      ? t('Complete: ') + course.missing_prerequisites.join(', ')
                      : t('Met')
                  ])}
                />
                <p className="muted">
                  {t('Offered electives: ') +
                    (plan.elective_options.map(course => course.code).join(', ') || t('None'))}
                </p>
              </Card>
            )}

            {retakes.length > 0 && (
              <Card title={t("Retake courses")}>
                <DataTable
                  headers={[t('Course'), t('Requirement')]}
                  rows={retakes.map(course => [
                    course.code + ' · ' + course.name,
                    course.required ? t('Required this term') : t('No section currently required')
                  ])}
                />
                <p className="muted">
                  {t("Retakes do not count toward credit limits. Review any timetable conflicts with your instructor.")}
                </p>
              </Card>
            )}

            {form
              ? (
                <Card className="tour-selection">
                  <div className="panel-head">
                    <div>
                      <div className="list-title"><h2>{t("Your selection")}</h2><Badge value={form.status} /></div>
                      <p className="muted">
                        {`${form.counted_credit}/${term.max_credit}${t(" counted credits · ")}` +
                          `${form.counted_ects}/${term.max_ects}${t(" counted ECTS · ")}` +
                          `${t("Total: ")}${form.total_credit} ${t("Credits")} / ${form.total_ects}${t(" ECTS")}`}
                      </p>
                    </div>
                    {open && ['DRAFT', 'RETURNED'].includes(form.status) && (
                      <ActionButton
                        className="primary"
                        tour="submit-registration"
                        onClick={() => confirmAction(
                          t('Submit registration?'),
                          t('Send this course selection to your advisor for approval.'),
                          () => request(`/api/registration/${form.id}/submit/`, 'POST', {})
                        )}
                      >
                        {t("Submit to advisor")}
                      </ActionButton>
                    )}
                  </div>
                  {form.advisor_note && <p className="notice">{t('Advisor note: ') + form.advisor_note}</p>}

                  <DataTable
                    headers={[t('Course'), t('Section'), t('Notes'), '']}
                    rows={form.items.map(item => [
                      item.section.course.code,
                      item.section.number,
                      itemNotes(item),
                      <div>
                        {open && (
                          <IconButton icon="trash" danger label={t("Remove")} onClick={() => confirmAction(
                            t('Remove course?'),
                            `${item.section.course.code}${t(" will be removed. ")}` +
                              t('Changes require a new advisor approval.'),
                            () => request(`/api/registration/items/${item.id}/`, 'DELETE')
                          )} />
                        )}
                      </div>
                    ])}
                  />
                </Card>
              )
              : <Empty>{t("You have not selected any courses for this term.")}</Empty>}

            {plan && (
              <Card title={t("Available sections")} className="tour-sections">
                <Paged
                  path={'/api/courses/sections/' + termQuery}
                  itemsClassName="list"
                  render={section => {
                    if (!allowed.has(section.course.id)) return null;

                    const alreadyAdded = form?.items.some(
                      selection => selection.section.course.id === section.course.id
                    );

                    return (
                      <SectionCard section={section}>
                        <ActionButton
                          className="primary"
                          tour="add-section"
                          disabled={!!alreadyAdded || !open || section.seats_taken >= section.quota}
                          onClick={() => request('/api/registration/items/', 'POST', {
                            section: section.id
                          }).then(reload)}
                        >
                          {alreadyAdded ? t('Already selected') : t('Add course')}
                        </ActionButton>
                      </SectionCard>
                    );
                  }}
                />
              </Card>
            )}
          </>
        );
      }}
    </Loading>
  );
}

export default function Registration() {
  useLanguage();
  return (
    <>
      <PageHead
        title={t("Course registration")}
        subtitle={t("Build your course selection and send it to your advisor.")}
      />
      <TermGate>
        {(term, termQuery) => <RegistrationTerm key={term} termId={term} termQuery={termQuery} />}
      </TermGate>
    </>
  );
}
