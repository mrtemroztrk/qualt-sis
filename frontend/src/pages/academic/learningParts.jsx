import { t, useLanguage } from '../../i18n/language.js';
import { useState } from 'react';
import ActionButton from '../../components/ui/ActionButton.jsx';
import Field from '../../components/forms/Field.jsx';
import Loading from '../../components/ui/Loading.jsx';
import Paged from '../../components/ui/Paged.jsx';
import IconButton from '../../components/ui/IconButton.jsx';
import Icon from '../../components/layout/Icon.jsx';
import { Card, DataTable, Empty, ListRow } from '../../components/ui/basic.jsx';
import { F, check, choice, num } from '../../components/forms/fields.js';
import { all, request } from '../../api/client.js';
import { useRemembered } from '../../context/AppStateContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useDialog } from '../../context/DialogContext.jsx';
import useLoad from '../../hooks/useLoad.js';
import { human, gradeStudentName, person } from '../../utils/format.js';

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
        <section className="card plain">
          <div className="panel-head">
            <div>
              <h2>{t("Learning outcomes")}</h2>
              <p className="muted">
                {`${course.code} · ${course.name} · ` + (course.kind === 'ELECTIVE'
                  ? t('Elective · may link to any department\'s program outcomes')
                  : `${t("Mandatory · ")}${course.department_name || t('No department')}`)}
              </p>
            </div>
            <ActionButton
              className="primary"
              tour="add-outcome"
              onClick={() => editor(
                t('New learning outcome'),
                learningOutcomeFields(),
                {},
                values => request(`/api/learning-outcomes/manage/courses/${courseId}/`, 'POST', values),
                { after: refresh }
              )}
            >
              <span className="btn-icon"><Icon name="plus" size={16} />{t("Add learning outcome")}</span>
            </ActionButton>
          </div>

          {outcomes.length ? (
            <div className="list">
              {outcomes.map(outcome => (
                <ListRow
                  key={outcome.id}
                  className={outcome.is_active ? '' : 'is-inactive'}
                  icon={<span className="code-chip">{outcome.code}</span>}
                  title={outcome.title}
                  badges={!outcome.is_active && <span className="badge danger">{t('Inactive')}</span>}
                  meta={outcome.description}
                >
                  <IconButton icon="link" tour="program-links" label={t("Program outcome links")}
                    onClick={() => editProgramLinks(editor, outcome, course)} />
                  <IconButton icon="edit" label={t("Edit learning outcome")} onClick={() => editor(
                    t('Edit learning outcome'),
                    learningOutcomeFields(),
                    outcome,
                    values => request(`/api/learning-outcomes/manage/${outcome.id}/`, 'PATCH', values),
                    { after: refresh }
                  )} />
                </ListRow>
              ))}
            </div>
          ) : <Empty>{t('No learning outcomes yet.')}</Empty>}
        </section>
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

/** ADMIN only: narrow courses (or their sections) by type and department.
 *  With `bare`, only the two fields are returned so they can join another row. */
export function CourseFilters({ kind, setKind, department, setDepartment, bare = false }) {
  useLanguage();
  const state = useLoad(() => all('/api/departments/'), []);
  const departments = state.data || [];

  const fields = (
    <>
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
    </>
  );

  return bare ? fields : <div className="toolbar">{fields}</div>;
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

  const courses = state.data || [];
  // Keep the chosen course while it is in the list, else open the first one.
  const course = courses.find(row => String(row.id) === String(courseId)) || courses[0];

  return (
    <>
      <form
        className="toolbar"
        onSubmit={event => {
          event.preventDefault();
          if (!course) return;
          setCourseId(choiceValue ?? String(course.id));
          setChoiceValue(null);
          refresh();
        }}
      >
        {isAdmin && (
          <CourseFilters
            bare
            kind={kind}
            department={department}
            setKind={value => { setChoiceValue(null); setKind(value); }}
            setDepartment={value => { setChoiceValue(null); setDepartment(value); }}
          />
        )}
        {course && (
          <>
            <Field
              field={choice('course', t('Course'), courses.map(row => [row.id, courseLabel(row)]))}
              value={choiceValue ?? String(course.id)}
              onChange={setChoiceValue}
            />
            <button className="primary" type="submit" data-tour="open-course">{t("Open course")}</button>
          </>
        )}
      </form>

      <Loading state={state} retry={refresh}>
        {() => course
          ? <CourseOutcomes course={course} courseId={course.id} refresh={refresh} version={version} />
          : <Empty>{isAdmin ? t('No courses match these filters.') : t('No manageable courses are available.')}</Empty>}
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
          <section className="card plain">
            <div className="panel-head">
              <div className="row">
                <button type="button" className="icon-btn" onClick={onBack}
                  title={t("Back to sections")} aria-label={t("Back to sections")}>
                  <Icon name="back" size={18} />
                </button>
                <div>
                  <h2>{`${matrix.section.course_code} · ${matrix.section.course_name}`}</h2>
                  <p className="muted">{`${t("Section ")}${matrix.section.number}`}</p>
                </div>
              </div>
            </div>
          </section>

          <div className="list">
          {matrix.components.map(component => (
            <ListRow
              key={component.id}
              icon={<span className="code-chip">{`${Number(component.weight)}%`}</span>}
              title={component.name}
              meta={`${human(component.kind)} · ` + (matrix.learning_outcomes
                .filter(outcome => component.links[String(outcome.id)] != null)
                .map(outcome => `${outcome.code} ${component.links[String(outcome.id)]}`)
                .join(', ') || t('No outcome links yet'))}
            >
              <IconButton icon="link" tour="component-links" label={t("Edit component links")} onClick={() => editor(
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
              )} />
            </ListRow>
          ))}
          </div>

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

// Same names as the Automation Center's progress page: [label, badge class].
const PROGRESS = {
  on_track: ['On track', 'success'],
  watch: ['Watch', 'warning'],
  risk: ['At risk', 'danger'],
  insufficient: ['More evidence needed', '']
};

/** One program outcome: its score on a bar with the target marked, and the courses behind it. */
function OutcomeScore({ outcome, target }) {
  useLanguage();
  const [label, tone] = PROGRESS[outcome.status] || PROGRESS.insufficient;
  // Cut, not rounded: 69.96 must not read as 70 next to "below target".
  const score = outcome.score == null ? null : Math.floor(Number(outcome.score) * 10) / 10;
  return (
    <section className="outcome-score">
      <span className="code-chip">{outcome.code}</span>
      <div>
        <div className="outcome-title">
          <h2>{outcome.title}</h2>
          <span className={('badge ' + tone).trim()}>{t(label)}</span>
        </div>
        {score != null && (
          <div className={('score-bar ' + tone).trim()} role="img"
            aria-label={`${t('Score: ')}${score} · ${t('Target')} ${target}`}>
            <span style={{ width: score + '%' }} />
            <i style={{ left: target + '%' }} />
          </div>
        )}
        <p className="outcome-courses">{outcome.courses?.length ? outcome.courses.join(' · ') : t('No score yet.')}</p>
      </div>
      <strong className="score-number" title={outcome.score ?? ''}>{score == null ? '—' : score.toFixed(1)}</strong>
    </section>
  );
}

/** Program outcome scores of one student. */
export function LearningProfile({ profile }) {
  useLanguage();
  const { student, target, program_outcomes: outcomes } = profile;
  const reached = outcomes.filter(outcome => outcome.status === 'on_track').length;
  return (
    <>
      <div className="outcome-summary">
        <div>
          <strong>{person(student)}</strong>
          <p className="muted">{[student.student_no, student.department_name].filter(Boolean).join(' · ')}</p>
        </div>
        {outcomes.length > 0 && (
          <p className="muted">{`${t('On track')}: ${reached} / ${outcomes.length} · ${t('Target')}: ${target}`}</p>
        )}
      </div>
      {outcomes.length ? (
        <div className="outcome-scores">
          {outcomes.map(outcome => <OutcomeScore key={outcome.id} outcome={outcome} target={target} />)}
        </div>
      ) : <Empty />}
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
        itemsClassName="list"
        render={student => (
          <ListRow
            icon={<Icon name="profile" size={17} />}
            title={gradeStudentName(student)}
            meta={`${student.email} · ${student.department_name || t('No department')}`}
          >
            <ActionButton onClick={() => open(student.id)}>{t("Open profile")}</ActionButton>
          </ListRow>
        )}
      />
    </Card>
  );
}
