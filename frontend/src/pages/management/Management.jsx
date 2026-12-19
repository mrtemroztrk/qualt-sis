import { t, useLanguage } from '../../i18n/language.js';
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
  F('code', t('Course code')),
  F('name', t('Course name')),
  num('credit', t('Credits')),
  num('ects', t('ECTS')),
  num('theory_hours', t('Theory hours'), { value: 0 }),
  num('practice_hours', t('Practice hours'), { value: 0 }),
  idList('prerequisites', t('Prerequisite course record numbers')),
  check('is_active', t('Active'), true)
];

const termFields = () => [
  num('year', t('Year'), { min: 2000, value: new Date().getFullYear() }),
  choice('season', t('Season'), ['FALL', 'SPRING', 'SUMMER']),
  opt('teaching_start', t('First teaching day'), 'date'),
  opt('teaching_end', t('Last teaching day'), 'date'),
  F('registration_start', t('Registration opens'), 'datetime'),
  F('registration_end', t('Registration closes'), 'datetime'),
  F('add_drop_start', t('Add/drop opens'), 'datetime'),
  F('add_drop_end', t('Add/drop closes'), 'datetime'),
  num('max_credit', t('Credit limit'), { value: 24 }),
  num('max_ects', t('ECTS limit'), { value: 30 })
];

const departmentFields = () => [
  F('code', t('Code')),
  F('name', t('Name')),
  F('language', t('Teaching language')),
  check('is_active', t('Active'), true)
];

function CoursesTab() {
  useLanguage();
  const { editor } = useDialog();

  return (
    <>
      <ActionButton
        className="primary"
        onClick={() => editor(t('New course'), courseFields(), {},
          values => request('/api/courses/manage/courses/', 'POST', values))}
      >
        {t("Add course")}
      </ActionButton>

      <Paged
        path="/api/courses/manage/courses/"
        render={course => (
          <Card title={course.code + ' · ' + course.name}>
            <p className="muted">
              {`${t("Record ")}${course.id} · ${human(course.kind)} · ${course.credit}${t(" credits · ")}` +
                `${course.ects}${t(" ECTS · ")}` + (course.is_active ? t('Active') : t('Inactive'))}
            </p>
            <ActionButton onClick={() => editor(t('Edit course'), courseFields(), course,
              values => request(`/api/courses/manage/courses/${course.id}/`, 'PATCH', values))}>
              {t("Edit course")}
            </ActionButton>
          </Card>
        )}
      />
    </>
  );
}

function SectionsTab({ termName }) {
  useLanguage();
  const dialog = useDialog();
  const { ensureTerms } = useAppState();

  const sectionEditor = async (data = {}) => {
    const courses = await all('/api/courses/manage/courses/');
    const terms = await ensureTerms();

    dialog.editor(
      data.id ? t('Edit section') : t('New section'),
      [
        choice('course', t('Course'), courses.map(course => [course.id, course.code + ' · ' + course.name]), {
          numeric: true
        }),
        choice('term', t('Term'), termOptions(terms), { numeric: true }),
        num('number', t('Section number'), { min: 1 }),
        opt('instructor', t('Instructor account number'), 'number', {
          min: 1,
          help: t('Use the account record number supplied by your administrator.')
        }),
        num('quota', t('Seat quota'), { min: 1 }),
        F('meeting_times', t('Meetings'), 'meetings')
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
      <ActionButton className="primary" onClick={() => sectionEditor()}>{t("Add section")}</ActionButton>

      <Paged
        path="/api/courses/manage/sections/"
        render={section => (
          <Card title={`${t("Section ")}${section.number}${t(" · Course record ")}${section.course}`}>
            <p>
              {`${termName(section.term)} · ${section.seats_taken}/${section.quota}${t(" seats taken · ")}` +
                `${t("Record ")}${section.id}`}
            </p>
            <div className="row">
              <ActionButton onClick={() => sectionEditor(section)}>{t("Edit")}</ActionButton>
              <ActionButton onClick={() => openRoster(
                dialog,
                `/api/courses/manage/sections/${section.id}/students/`,
                t('Section ') + section.number
              )}>
                {t("View students")}
              </ActionButton>
              <ActionButton
                className="danger"
                onClick={() => dialog.confirmAction(
                  t('Delete section?'),
                  t('Only sections without registered students can be deleted.'),
                  () => request(`/api/courses/manage/sections/${section.id}/`, 'DELETE')
                )}
              >
                {t("Delete")}
              </ActionButton>
            </div>
          </Card>
        )}
      />
    </>
  );
}

function PlansTab({ termName }) {
  useLanguage();
  const { editor, confirmAction } = useDialog();
  const { user, is } = useAuth();
  const { ensureTerms, loadDepartments } = useAppState();

  const planEditor = async (data = {}) => {
    const terms = await ensureTerms();
    const departments = await loadDepartments();

    const fields = [
      choice('department', t('Department'), departmentOptions(departments), {
        numeric: true,
        required: is('ADMIN')
      }),
      choice('term', t('Term'), termOptions(terms), { numeric: true }),
      num('class_year', t('Class year'), { min: 1 }),
      idList('mandatory_courses', t('Mandatory course record numbers')),
      num('elective_count', t('Required elective count'), { value: 0 })
    ];

    if (is('ADMIN')) {
      fields.push(idList('elective_options', t('Offered elective course record numbers')));
    }

    editor(
      data.id ? t('Edit term plan') : t('New term plan'),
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
      <ActionButton className="primary" onClick={() => planEditor()}>{t("Add term plan")}</ActionButton>

      <Paged
        path="/api/courses/manage/plans/"
        render={plan => (
          <Card title={`${termName(plan.term)}${t(" · Year ")}${plan.class_year}`}>
            <p>{`${t("Department record ")}${plan.department} · ${plan.elective_count}${t(" required electives")}`}</p>
            <p>{t('Mandatory: ') + (plan.mandatory_courses.map(course => course.code).join(', ') || t('None'))}</p>
            <p>{t('Electives: ') + (plan.elective_options.map(course => course.code).join(', ') || t('None'))}</p>
            <div className="row">
              <ActionButton onClick={() => planEditor(plan)}>{t("Edit plan")}</ActionButton>
              <ActionButton
                className="danger"
                onClick={() => confirmAction(
                  t('Delete term plan?'),
                  t('Students will no longer be able to register using this plan.'),
                  () => request(`/api/courses/manage/plans/${plan.id}/`, 'DELETE')
                )}
              >
                {t("Delete plan")}
              </ActionButton>
            </div>
          </Card>
        )}
      />
    </>
  );
}

function TermsTab() {
  useLanguage();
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
        onClick={() => editor(t('New academic term'), termFields(), {}, saveTerm('/api/courses/terms/', 'POST'))}
      >
        {t("Add term")}
      </ActionButton>

      <Paged
        path="/api/courses/terms/"
        render={term => (
          <Card title={termLabel(term)}>
            {term.teaching_start && <p>{t("Teaching dates ·")} {term.teaching_start} – {term.teaching_end}</p>}
            <p>{`${t("Registration: ")}${date(term.registration_start)} – ${date(term.registration_end)}`}</p>
            <p>{`${t("Add/drop: ")}${date(term.add_drop_start)} – ${date(term.add_drop_end)}`}</p>
            <p className="muted">{`${term.max_credit}${t(" credits · ")}${term.max_ects}${t(" ECTS maximum")}`}</p>
            <ActionButton onClick={() => editor(
              t('Edit academic term'),
              termFields(),
              term,
              saveTerm(`/api/courses/terms/${term.id}/`, 'PATCH')
            )}>
              {t("Edit term")}
            </ActionButton>
          </Card>
        )}
      />
    </>
  );
}

function DepartmentsTab() {
  useLanguage();
  const { editor } = useDialog();

  return (
    <>
      <ActionButton
        className="primary"
        onClick={() => editor(t('New department'), departmentFields(), {},
          values => request('/api/departments/', 'POST', values))}
      >
        {t("Add department")}
      </ActionButton>

      <Paged
        path="/api/departments/"
        render={department => (
          <Card title={department.code + ' · ' + department.name}>
            <p className="muted">
              {`${department.language}${t(" · Record ")}${department.id} · ` +
                (department.is_active ? t('Active') : t('Inactive'))}
            </p>
            <ActionButton onClick={() => editor(t('Edit department'), departmentFields(), department,
              values => request(`/api/departments/${department.id}/`, 'PATCH', values))}>
              {t("Edit")}
            </ActionButton>
          </Card>
        )}
      />
    </>
  );
}

export default function Management() {
  useLanguage();
  const { is } = useAuth();
  const { ensureTerms, terms } = useAppState();
  const [tab, setTab] = useRemembered('managementTab', 'courses');
  const state = useLoad(ensureTerms, []);

  const items = [['courses', t('Courses')], ['sections', t('Sections')], ['plans', t('Term plans')]];
  if (is('ADMIN')) items.push(['terms', t('Terms')], ['departments', t('Departments')]);

  const termName = id => {
    const term = terms.find(item => item.id === Number(id));
    return term ? termLabel(term) : `${t("Term ")}${id}`;
  };

  return (
    <>
      <PageHead
        title={t("Academic management")}
        subtitle={is('HEAD')
          ? t('Manage mandatory courses and plans for your department.')
          : t('Manage university electives, academic terms and departments.')}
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
