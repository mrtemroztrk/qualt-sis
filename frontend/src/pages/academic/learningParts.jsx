import { t, useLanguage } from '../../i18n/language.js';
import { useState } from 'react';
import ActionButton from '../../components/ui/ActionButton.jsx';
import Field from '../../components/forms/Field.jsx';
import Loading from '../../components/ui/Loading.jsx';
import Paged from '../../components/ui/Paged.jsx';
import { Badge, Card, DataTable, Empty } from '../../components/ui/basic.jsx';
import { F, check, choice, num } from '../../components/forms/fields.js';
import { all, request } from '../../api/client.js';
import { useRemembered } from '../../context/AppStateContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useDialog } from '../../context/DialogContext.jsx';
import useLoad from '../../hooks/useLoad.js';
import { human, gradeStudentName } from '../../utils/format.js';

const learningOutcomeFields = () => [
  F('code', t('Code'), 'text', { max: 16 }),
  F('title', t('Title'), 'text', { max: 200 }),
  F('description', t('Description'), 'textarea', { max: 4000 }),
  num('display_order', t('Display order'), { min: 1, value: 1 }),
  check('is_active', t('Active'), true)
];

/** Weighted links from a course learning outcome to program outcomes. */
async function editProgramLinks(editor, outcome, course) {
  // A mandatory course links only to its own department's outcomes.
  const departmentQuery = course?.kind === 'MANDATORY' && course.department
    ? '?department=' + course.department
    : '';
  const [programs, links] = await Promise.all([
    all('/api/program-outcomes/' + departmentQuery),
    request(`/api/learning-outcomes/manage/${outcome.id}/program-links/`)
  ]);

  const initial = {};
  links.forEach(link => { initial['po_' + link.program_outcome] = link.weight; });

  editor(
    t('Program outcome links - ') + outcome.code,
    programs.map(program => num(
      'po_' + program.id,
      `${program.code} - ${program.title}`,
      { required: false, min: 1, maxValue: 100 }
    )),
    initial,
    values => request(`/api/learning-outcomes/manage/${outcome.id}/program-links/`, 'PUT', {
      links: programs
        .map(program => ({ program_outcome: program.id, weight: values['po_' + program.id] }))
        .filter(link => link.weight != null && link.weight !== '')
    }),
    {
      notice: t('Weights are relative and may be different from 100% in total.'),
      submit: t('Save links')
    }
  );
}

function CourseOutcomes({ course, courseId, refresh, version }) {
  useLanguage();
  const { editor } = useDialog();
  const state = useLoad(() => all(`/api/learning-outcomes/manage/courses/${courseId}/`), [courseId, version]);

  return (
    <Loading state={state} retry={refresh}>
      {outcomes => (
        <Card title={t("Learning outcomes")}>
          <ActionButton
            className="primary"
            onClick={() => editor(
              t('New learning outcome'),
              learningOutcomeFields(),
              {},
              values => request(`/api/learning-outcomes/manage/courses/${courseId}/`, 'POST', values),
              { after: refresh }
            )}
          >
            {t("Add learning outcome")}
          </ActionButton>

          {outcomes.map(outcome => (
            <Card key={outcome.id} title={`${outcome.code} - ${outcome.title}`}>
              <p className="copy">{outcome.description}</p>
              {!outcome.is_active && <Badge value="Inactive" />}
              <ActionButton onClick={() => editor(
                t('Edit learning outcome'),
                learningOutcomeFields(),
                outcome,
                values => request(`/api/learning-outcomes/manage/${outcome.id}/`, 'PATCH', values),
                { after: refresh }
              )}>
                {t("Edit")}
              </ActionButton>
              <ActionButton onClick={() => editProgramLinks(editor, outcome, course)}>
                {t("Program outcome links")}
              </ActionButton>
            </Card>
          ))}
        </Card>
      )}
    </Loading>
  );
}

/** "kind=...&department=..." for the filter values ('' when nothing is filtered). */
export function courseFilterQuery(kind, department) {
  const params = new URLSearchParams();
  if (kind && kind !== 'ALL') params.set('kind', kind);
  if (department) params.set('department', department);
  return params.toString();
}

const KIND_FILTERS = [['ALL', 'All courses'], ['MANDATORY', 'Mandatory'], ['ELECTIVE', 'Elective']];

const courseLabel = course =>
  `${course.code} - ${course.name}` + (course.is_active ? '' : ' (inactive)');

/** ADMIN only: narrow courses (or their sections) by type and department. */
export function CourseFilters({ kind, setKind, department, setDepartment }) {
  useLanguage();
  const state = useLoad(() => all('/api/departments/'), []);
  const departments = state.data || [];

  return (
    <div className="toolbar">
      <Field
        field={choice('kind', t('Course type'), KIND_FILTERS, { required: false })}
        value={kind}
        onChange={value => {
          setKind(value || 'ALL');
          if (value === 'ELECTIVE') setDepartment('');
        }}
      />
      <Field
        field={choice('department', t('Department'), [
          ['ALL', t('All departments')],
          ...departments.map(row => [row.id, `${row.code} · ${row.name}`])
        ], { required: false })}
        value={department || 'ALL'}
        onChange={value => setDepartment(value === 'ALL' ? '' : value)}
        disabled={kind === 'ELECTIVE'}
      />
    </div>
  );
}

/** HEAD/ADMIN: pick a course and manage its learning outcomes. */
export function CourseManager() {
  useLanguage();
  const { is } = useAuth();
  const isAdmin = is('ADMIN');
  const [courseId, setCourseId] = useRemembered('learningCourseId', '');
  const [choiceValue, setChoiceValue] = useState(null);
  const [kind, setKind] = useRemembered('learningCourseKind', 'ALL');
  const [department, setDepartment] = useRemembered('learningCourseDepartment', '');
  const [version, setVersion] = useState(0);
  const refresh = () => setVersion(value => value + 1);

  const query = courseFilterQuery(kind, department);

  const state = useLoad(
    () => all('/api/learning-outcomes/manage/courses/' + (query ? '?' + query : '')),
    [query, version]
  );

  return (
    <>
      <h2>{t("Course learning outcomes")}</h2>
      {isAdmin && (
        <CourseFilters
          kind={kind}
          department={department}
          setKind={value => { setChoiceValue(null); setKind(value); }}
          setDepartment={value => { setChoiceValue(null); setDepartment(value); }}
        />
      )}
      <Loading state={state} retry={refresh}>
        {courses => {
          if (!courses.length) {
            return <Empty>{isAdmin ? t('No courses match these filters.') : t('No manageable courses are available.')}</Empty>;
          }

          // Keep the chosen course while it is in the list, else open the first one.
          const course = courses.find(row => String(row.id) === String(courseId)) || courses[0];

          return (
            <>
              <form
                className="toolbar"
                onSubmit={event => {
                  event.preventDefault();
                  setCourseId(choiceValue ?? String(course.id));
                  setChoiceValue(null);
                  refresh();
                }}
              >
                <Field
                  field={choice('course', t('Course'), courses.map(row => [row.id, courseLabel(row)]))}
                  value={choiceValue ?? String(course.id)}
                  onChange={setChoiceValue}
                />
                <button className="primary" type="submit">{t("Open course")}</button>
              </form>
              <p className="muted">
                {course.kind === 'ELECTIVE'
                  ? t('Elective · may link to any department\'s program outcomes')
                  : `${t("Mandatory · ")}${course.department_name || t('No department')}`}
              </p>

              <div>
                <CourseOutcomes course={course} courseId={course.id} refresh={refresh} version={version} />
              </div>
            </>
          );
        }}
      </Loading>
    </>
  );
}

/** Component x learning outcome weights for one section, plus scores. */
export function SectionMatrix({ sectionId, managed = false, onBack }) {
  useLanguage();
  const { editor } = useDialog();
  const scope = managed ? 'manage' : 'teaching';

  const state = useLoad(async () => {
    const matrix = await request(`/api/learning-outcomes/${scope}/sections/${sectionId}/matrix/`);
    const scores = managed
      ? null
      : await request(`/api/learning-outcomes/teaching/sections/${sectionId}/scores/`);
    return { matrix, scores };
  }, [sectionId, managed]);

  return (
    <Loading state={state}>
      {({ matrix, scores }) => (
        <>
          <Card title={`${matrix.section.course_code} - ${matrix.section.course_name}`}>
            <p>{`${t("Section ")}${matrix.section.number}`}</p>
            <button type="button" onClick={onBack}>{t("Back to sections")}</button>
          </Card>

          {matrix.components.map(component => (
            <Card key={component.id} title={component.name}>
              <p className="muted">{`${human(component.kind)} - ${component.weight}%`}</p>
              <ActionButton onClick={() => editor(
                t('Learning outcome links - ') + component.name,
                matrix.learning_outcomes.map(outcome => num(
                  'lo_' + outcome.id,
                  `${outcome.code} - ${outcome.title}`,
                  { required: false, min: 1, maxValue: 100 }
                )),
                Object.fromEntries(matrix.learning_outcomes.map(outcome => [
                  'lo_' + outcome.id,
                  component.links[String(outcome.id)] ?? ''
                ])),
                values => request(`/api/learning-outcomes/${scope}/components/${component.id}/links/`, 'PUT', {
                  links: matrix.learning_outcomes
                    .map(outcome => ({ learning_outcome: outcome.id, weight: values['lo_' + outcome.id] }))
                    .filter(link => link.weight != null && link.weight !== '')
                }),
                { notice: t('Relative weights describe how much this component measures each outcome.') }
              )}>
                {t("Edit component links")}
              </ActionButton>
            </Card>
          ))}

          {scores && (
            <Card title={t("Learning outcome scores")}>
              <DataTable
                headers={[t('Student'), ...scores.learning_outcomes.map(outcome => outcome.code)]}
                rows={scores.students.map(student => [
                  gradeStudentName(student),
                  ...scores.learning_outcomes.map(outcome => student.scores[String(outcome.id)] ?? '-')
                ])}
              />
            </Card>
          )}
        </>
      )}
    </Loading>
  );
}

/** Program outcome scores of one student. */
export function LearningProfile({ profile }) {
  useLanguage();
  return (
    <>
      <p className="muted">
        {`${profile.student.student_no || t('Student')}${t(" - Department ")}${profile.student.department || '-'}`}
      </p>
      {profile.program_outcomes.map(outcome => (
        <Card key={outcome.id ?? outcome.code} title={`${outcome.code} - ${outcome.title}`}>
          <p>{outcome.score == null ? t('No score yet.') : `${t("Score: ")}${outcome.score}`}</p>
          {outcome.courses?.length > 0 && (
            <DataTable headers={[t('Contributing course')]} rows={outcome.courses.map(course => [course])} />
          )}
        </Card>
      ))}
    </>
  );
}

export function MyLearningProfile() {
  const state = useLoad(() => request('/api/learning-outcomes/mine/'), []);
  return <Loading state={state}>{profile => <LearningProfile profile={profile} />}</Loading>;
}

/** HEAD/ADMIN: list of students with a link to their PO profile. */
export function StudentProfiles() {
  useLanguage();
  const { openModal } = useDialog();

  const open = async id => {
    const profile = await request(`/api/learning-outcomes/students/${id}/`);
    openModal(t('Program outcome profile'), <LearningProfile profile={profile} />);
  };

  return (
    <Card title={t("Student program profiles")}>
      <Paged
        path="/api/learning-outcomes/students/"
        render={student => (
          <Card title={gradeStudentName(student)}>
            <p className="muted">{`${student.email} - ${student.department_name || t('No department')}`}</p>
            <ActionButton onClick={() => open(student.id)}>{t("Open profile")}</ActionButton>
          </Card>
        )}
      />
    </Card>
  );
}
