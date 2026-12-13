import ActionButton from '../../components/ui/ActionButton.jsx';
import Loading from '../../components/ui/Loading.jsx';
import Paged from '../../components/ui/Paged.jsx';
import { openRoster } from '../../components/academic/Roster.jsx';
import { Card, PageHead, Tabs } from '../../components/ui/basic.jsx';
import {
  F, check, choice, departmentOptions, idList, num, opt, termOptions
} from '../../components/forms/fields.js';
import { all, request } from '../../api/client.js';
import { useAppState, useRemembered } from '../../context/AppStateContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useDialog } from '../../context/DialogContext.jsx';
import useLoad from '../../hooks/useLoad.js';
import { date, human, termLabel } from '../../utils/format.js';

const courseFields = () => [
  F('code', 'Course code'),
  F('name', 'Course name'),
  num('credit', 'Credits'),
  num('ects', 'ECTS'),
  num('theory_hours', 'Theory hours', { value: 0 }),
  num('practice_hours', 'Practice hours', { value: 0 }),
  idList('prerequisites', 'Prerequisite course record numbers'),
  check('is_active', 'Active', true)
];

const termFields = () => [
  num('year', 'Year', { min: 2000, value: new Date().getFullYear() }),
  choice('season', 'Season', ['FALL', 'SPRING', 'SUMMER']),
  F('registration_start', 'Registration opens', 'datetime'),
  F('registration_end', 'Registration closes', 'datetime'),
  F('add_drop_start', 'Add/drop opens', 'datetime'),
  F('add_drop_end', 'Add/drop closes', 'datetime'),
  num('max_credit', 'Credit limit', { value: 24 }),
  num('max_ects', 'ECTS limit', { value: 30 })
];

const departmentFields = () => [
  F('code', 'Code'),
  F('name', 'Name'),
  F('language', 'Teaching language'),
  check('is_active', 'Active', true)
];

function CoursesTab() {
  const { editor } = useDialog();

  return (
    <>
      <ActionButton
        className="primary"
        onClick={() => editor('New course', courseFields(), {},
          values => request('/api/courses/manage/courses/', 'POST', values))}
      >
        Add course
      </ActionButton>

      <Paged
        path="/api/courses/manage/courses/"
        render={course => (
          <Card title={course.code + ' · ' + course.name}>
            <p className="muted">
              {`Record ${course.id} · ${human(course.kind)} · ${course.credit} credits · ` +
                `${course.ects} ECTS · ` + (course.is_active ? 'Active' : 'Inactive')}
            </p>
            <ActionButton onClick={() => editor('Edit course', courseFields(), course,
              values => request(`/api/courses/manage/courses/${course.id}/`, 'PATCH', values))}>
              Edit course
            </ActionButton>
          </Card>
        )}
      />
    </>
  );
}

function SectionsTab({ termName }) {
  const dialog = useDialog();
  const { ensureTerms } = useAppState();

  const sectionEditor = async (data = {}) => {
    const courses = await all('/api/courses/manage/courses/');
    const terms = await ensureTerms();

    dialog.editor(
      data.id ? 'Edit section' : 'New section',
      [
        choice('course', 'Course', courses.map(course => [course.id, course.code + ' · ' + course.name]), {
          numeric: true
        }),
        choice('term', 'Term', termOptions(terms), { numeric: true }),
        num('number', 'Section number', { min: 1 }),
        opt('instructor', 'Instructor account number', 'number', {
          min: 1,
          help: 'Use the account record number supplied by your administrator.'
        }),
        num('quota', 'Seat quota', { min: 1 }),
        F('meeting_times', 'Meetings', 'meetings')
      ],
      data,
      values => request(
        '/api/courses/manage/sections/' + (data.id ? data.id + '/' : ''),
        data.id ? 'PATCH' : 'POST',
        values
      )
    );
  };

  return (
    <>
      <ActionButton className="primary" onClick={() => sectionEditor()}>Add section</ActionButton>

      <Paged
        path="/api/courses/manage/sections/"
        render={section => (
          <Card title={`Section ${section.number} · Course record ${section.course}`}>
            <p>
              {`${termName(section.term)} · ${section.seats_taken}/${section.quota} seats taken · ` +
                `Record ${section.id}`}
            </p>
            <div className="row">
              <ActionButton onClick={() => sectionEditor(section)}>Edit</ActionButton>
              <ActionButton onClick={() => openRoster(
                dialog,
                `/api/courses/manage/sections/${section.id}/students/`,
                'Section ' + section.number
              )}>
                View students
              </ActionButton>
              <ActionButton
                className="danger"
                onClick={() => dialog.confirmAction(
                  'Delete section?',
                  'Only sections without registered students can be deleted.',
                  () => request(`/api/courses/manage/sections/${section.id}/`, 'DELETE')
                )}
              >
                Delete
              </ActionButton>
            </div>
          </Card>
        )}
      />
    </>
  );
}

function PlansTab({ termName }) {
  const { editor, confirmAction } = useDialog();
  const { user, is } = useAuth();
  const { ensureTerms, loadDepartments } = useAppState();

  const planEditor = async (data = {}) => {
    const terms = await ensureTerms();
    const departments = await loadDepartments();

    const fields = [
      choice('department', 'Department', departmentOptions(departments), {
        numeric: true,
        required: is('ADMIN')
      }),
      choice('term', 'Term', termOptions(terms), { numeric: true }),
      num('class_year', 'Class year', { min: 1 }),
      idList('mandatory_courses', 'Mandatory course record numbers'),
      num('elective_count', 'Required elective count', { value: 0 })
    ];

    if (is('ADMIN')) {
      fields.push(idList('elective_options', 'Offered elective course record numbers'));
    }

    editor(
      data.id ? 'Edit term plan' : 'New term plan',
      fields,
      { department: user.department, ...data },
      values => {
        if (!values.department) delete values.department;
        return request(
          '/api/courses/manage/plans/' + (data.id ? data.id + '/' : ''),
          data.id ? 'PATCH' : 'POST',
          values
        );
      }
    );
  };

  return (
    <>
      <ActionButton className="primary" onClick={() => planEditor()}>Add term plan</ActionButton>

      <Paged
        path="/api/courses/manage/plans/"
        render={plan => (
          <Card title={`${termName(plan.term)} · Year ${plan.class_year}`}>
            <p>{`Department record ${plan.department} · ${plan.elective_count} required electives`}</p>
            <p>{'Mandatory: ' + (plan.mandatory_courses.map(course => course.code).join(', ') || 'None')}</p>
            <p>{'Electives: ' + (plan.elective_options.map(course => course.code).join(', ') || 'None')}</p>
            <div className="row">
              <ActionButton onClick={() => planEditor(plan)}>Edit plan</ActionButton>
              <ActionButton
                className="danger"
                onClick={() => confirmAction(
                  'Delete term plan?',
                  'Students will no longer be able to register using this plan.',
                  () => request(`/api/courses/manage/plans/${plan.id}/`, 'DELETE')
                )}
              >
                Delete plan
              </ActionButton>
            </div>
          </Card>
        )}
      />
    </>
  );
}

function TermsTab() {
  const { editor } = useDialog();
  const { resetTerms } = useAppState();

  const saveTerm = (path, method) => async values => {
    const result = await request(path, method, values);
    resetTerms();
    return result;
  };

  return (
    <>
      <ActionButton
        className="primary"
        onClick={() => editor('New academic term', termFields(), {}, saveTerm('/api/courses/terms/', 'POST'))}
      >
        Add term
      </ActionButton>

      <Paged
        path="/api/courses/terms/"
        render={term => (
          <Card title={termLabel(term)}>
            <p>{`Registration: ${date(term.registration_start)} – ${date(term.registration_end)}`}</p>
            <p>{`Add/drop: ${date(term.add_drop_start)} – ${date(term.add_drop_end)}`}</p>
            <p className="muted">{`${term.max_credit} credits · ${term.max_ects} ECTS maximum`}</p>
            <ActionButton onClick={() => editor(
              'Edit academic term',
              termFields(),
              term,
              saveTerm(`/api/courses/terms/${term.id}/`, 'PATCH')
            )}>
              Edit term
            </ActionButton>
          </Card>
        )}
      />
    </>
  );
}

function DepartmentsTab() {
  const { editor } = useDialog();

  return (
    <>
      <ActionButton
        className="primary"
        onClick={() => editor('New department', departmentFields(), {},
          values => request('/api/departments/', 'POST', values))}
      >
        Add department
      </ActionButton>

      <Paged
        path="/api/departments/"
        render={department => (
          <Card title={department.code + ' · ' + department.name}>
            <p className="muted">
              {`${department.language} · Record ${department.id} · ` +
                (department.is_active ? 'Active' : 'Inactive')}
            </p>
            <ActionButton onClick={() => editor('Edit department', departmentFields(), department,
              values => request(`/api/departments/${department.id}/`, 'PATCH', values))}>
              Edit
            </ActionButton>
          </Card>
        )}
      />
    </>
  );
}

export default function Management() {
  const { is } = useAuth();
  const { ensureTerms, terms } = useAppState();
  const [tab, setTab] = useRemembered('managementTab', 'courses');
  const state = useLoad(ensureTerms, []);

  const items = [['courses', 'Courses'], ['sections', 'Sections'], ['plans', 'Term plans']];
  if (is('ADMIN')) items.push(['terms', 'Terms'], ['departments', 'Departments']);

  const termName = id => {
    const term = terms.find(item => item.id === Number(id));
    return term ? termLabel(term) : `Term ${id}`;
  };

  return (
    <>
      <PageHead
        title="Academic management"
        subtitle={is('HEAD')
          ? 'Manage mandatory courses and plans for your department.'
          : 'Manage university electives, academic terms and departments.'}
      />

      <Loading state={state}>
        {() => (
          <>
            <Tabs items={items} selected={tab} onChange={setTab} />
            {tab === 'courses' && <CoursesTab />}
            {tab === 'sections' && <SectionsTab termName={termName} />}
            {tab === 'plans' && <PlansTab termName={termName} />}
            {tab === 'terms' && <TermsTab />}
            {tab === 'departments' && <DepartmentsTab />}
          </>
        )}
      </Loading>
    </>
  );
}
