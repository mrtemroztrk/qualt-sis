import { useState } from 'react';
import ActionButton from '../../components/ui/ActionButton.jsx';
import Field from '../../components/forms/Field.jsx';
import Loading from '../../components/ui/Loading.jsx';
import Paged from '../../components/ui/Paged.jsx';
import { Badge, Card, DataTable, Empty } from '../../components/ui/basic.jsx';
import { F, check, choice, num } from '../../components/forms/fields.js';
import { all, request } from '../../api/client.js';
import { useRemembered } from '../../context/AppStateContext.jsx';
import { useDialog } from '../../context/DialogContext.jsx';
import useLoad from '../../hooks/useLoad.js';
import { gradeStudentName } from '../../utils/format.js';

const learningOutcomeFields = () => [
  F('code', 'Code', 'text', { max: 16 }),
  F('title', 'Title', 'text', { max: 200 }),
  F('description', 'Description', 'textarea', { max: 4000 }),
  num('display_order', 'Display order', { min: 1, value: 1 }),
  check('is_active', 'Active', true)
];

/** Weighted links from a course learning outcome to program outcomes. */
async function editProgramLinks(editor, outcome) {
  const [programs, links] = await Promise.all([
    all('/api/program-outcomes/'),
    request(`/api/learning-outcomes/manage/${outcome.id}/program-links/`)
  ]);

  const initial = {};
  links.forEach(link => { initial['po_' + link.program_outcome] = link.weight; });

  editor(
    'Program outcome links - ' + outcome.code,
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
      notice: 'Weights are relative and may be different from 100% in total.',
      submit: 'Save links'
    }
  );
}

function CourseOutcomes({ courseId, refresh, version }) {
  const { editor } = useDialog();
  const state = useLoad(() => all(`/api/learning-outcomes/manage/courses/${courseId}/`), [courseId, version]);

  return (
    <Loading state={state} retry={refresh}>
      {outcomes => (
        <Card title="Learning outcomes">
          <ActionButton
            className="primary"
            onClick={() => editor(
              'New learning outcome',
              learningOutcomeFields(),
              {},
              values => request(`/api/learning-outcomes/manage/courses/${courseId}/`, 'POST', values),
              { after: refresh }
            )}
          >
            Add learning outcome
          </ActionButton>

          {outcomes.map(outcome => (
            <Card key={outcome.id} title={`${outcome.code} - ${outcome.title}`}>
              <p className="copy">{outcome.description}</p>
              {!outcome.is_active && <Badge value="Inactive" />}
              <ActionButton onClick={() => editor(
                'Edit learning outcome',
                learningOutcomeFields(),
                outcome,
                values => request(`/api/learning-outcomes/manage/${outcome.id}/`, 'PATCH', values),
                { after: refresh }
              )}>
                Edit
              </ActionButton>
              <ActionButton onClick={() => editProgramLinks(editor, outcome)}>
                Program outcome links
              </ActionButton>
            </Card>
          ))}
        </Card>
      )}
    </Loading>
  );
}

/** HEAD/ADMIN: pick a course and manage its learning outcomes. */
export function CourseManager() {
  const [courseId, setCourseId] = useRemembered('learningCourseId', '');
  const [choiceValue, setChoiceValue] = useState(null);
  const [version, setVersion] = useState(0);
  const refresh = () => setVersion(value => value + 1);

  const state = useLoad(() => all('/api/courses/manage/courses/'), [version]);

  return (
    <>
      <h2>Course learning outcomes</h2>
      <Loading state={state} retry={refresh}>
        {courses => {
          if (!courses.length) return <Empty>No manageable courses are available.</Empty>;

          const active = courseId || String(courses[0].id);

          return (
            <>
              <form
                className="toolbar"
                onSubmit={event => {
                  event.preventDefault();
                  setCourseId(choiceValue ?? active);
                  refresh();
                }}
              >
                <Field
                  field={choice('course', 'Course', courses.map(course => [
                    course.id,
                    `${course.code} - ${course.name}`
                  ]))}
                  value={choiceValue ?? active}
                  onChange={setChoiceValue}
                />
                <button className="primary" type="submit">Open course</button>
              </form>

              <div>
                <CourseOutcomes courseId={active} refresh={refresh} version={version} />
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
            <p>{`Section ${matrix.section.number}`}</p>
            <button type="button" onClick={onBack}>Back to sections</button>
          </Card>

          {matrix.components.map(component => (
            <Card key={component.id} title={component.name}>
              <p className="muted">{`${component.kind} - ${component.weight}%`}</p>
              <ActionButton onClick={() => editor(
                'Learning outcome links - ' + component.name,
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
                { notice: 'Relative weights describe how much this component measures each outcome.' }
              )}>
                Edit component links
              </ActionButton>
            </Card>
          ))}

          {scores && (
            <Card title="Learning outcome scores">
              <DataTable
                headers={['Student', ...scores.learning_outcomes.map(outcome => outcome.code)]}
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
  return (
    <>
      <p className="muted">
        {`${profile.student.student_no || 'Student'} - Department ${profile.student.department || '-'}`}
      </p>
      {profile.program_outcomes.map(outcome => (
        <Card key={outcome.id ?? outcome.code} title={`${outcome.code} - ${outcome.title}`}>
          <p>{outcome.score == null ? 'No score yet.' : `Score: ${outcome.score}`}</p>
          {outcome.courses?.length > 0 && (
            <DataTable headers={['Contributing course']} rows={outcome.courses.map(course => [course])} />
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
  const { openModal } = useDialog();

  const open = async id => {
    const profile = await request(`/api/learning-outcomes/students/${id}/`);
    openModal('Program outcome profile', <LearningProfile profile={profile} />);
  };

  return (
    <Card title="Student program profiles">
      <Paged
        path="/api/learning-outcomes/students/"
        render={student => (
          <Card title={gradeStudentName(student)}>
            <p className="muted">{`${student.email} - ${student.department_name || 'No department'}`}</p>
            <ActionButton onClick={() => open(student.id)}>Open profile</ActionButton>
          </Card>
        )}
      />
    </Card>
  );
}
