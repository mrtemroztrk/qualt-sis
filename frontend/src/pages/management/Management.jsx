import { t, useLanguage } from '../../i18n/language.js';
import ActionButton from '../../components/ui/ActionButton.jsx';
import Loading from '../../components/ui/Loading.jsx';
import Paged from '../../components/ui/Paged.jsx';
import { openRoster } from '../../components/academic/Roster.jsx';
import IconButton from '../../components/ui/IconButton.jsx';
import Icon from '../../components/layout/Icon.jsx';
import { ListRow, PageHead, Tabs } from '../../components/ui/basic.jsx';
import {
  F, check, choice, departmentOptions, idList, num, opt, termOptions
} from '../../components/forms/fields.js';
import { all, request } from '../../api/client.js';
import { useAppState, useRemembered } from '../../context/AppStateContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useDialog } from '../../context/DialogContext.jsx';
import useLoad from '../../hooks/useLoad.js';
import { date, human, person, termLabel } from '../../utils/format.js';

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

const kindBadge = kind => (
  <span className={'badge' + (kind === 'MANDATORY' ? ' accent' : '')}>{human(kind)}</span>
);
const inactiveBadge = active => !active && <span className="badge danger">{t('Inactive')}</span>;
const addLabel = label => <span className="btn-icon"><Icon name="plus" size={16} />{label}</span>;

function CoursesTab({ tabs }) {
  useLanguage();
  const { editor } = useDialog();

  return (
    <>
      <Tabs {...tabs} action={(
        <ActionButton
          className="primary"
          onClick={() => editor(t('New course'), courseFields(), {},
            values => request('/api/courses/manage/courses/', 'POST', values))}
        >
          {addLabel(t("Add course"))}
        </ActionButton>
      )} />

      <Paged
        path="/api/courses/manage/courses/"
        itemsClassName="list"
        render={course => (
          <ListRow
            icon={<Icon name="book" size={17} />}
            title={course.code + ' · ' + course.name}
            badges={<>{kindBadge(course.kind)}{inactiveBadge(course.is_active)}</>}
            meta={`${course.credit}${t(" credits · ")}${course.ects}${t(" ECTS")} · #${course.id}`}
          >
            <IconButton icon="edit" label={t("Edit course")} onClick={() => editor(t('Edit course'), courseFields(), course,
              values => request(`/api/courses/manage/courses/${course.id}/`, 'PATCH', values))} />
          </ListRow>
        )}
      />
    </>
  );
}

function SectionsTab({ tabs, termName }) {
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
      <Tabs {...tabs} action={(
        <ActionButton className="primary" onClick={() => sectionEditor()}>{addLabel(t("Add section"))}</ActionButton>
      )} />

      <Paged
        path="/api/courses/manage/sections/"
        itemsClassName="list"
        render={section => {
          const course = section.course_detail;
          return (
            <ListRow
              icon={<Icon name="layers" size={17} />}
              title={course
                ? `${course.code} · ${course.name}`
                : `${t("Section ")}${section.number}${t(" · Course record ")}${section.course}`}
              badges={<span className="badge">{`${t("Section ")}${section.number}`}</span>}
              meta={[
                termName(section.term),
                person(section.instructor_detail) || null,
                `${section.seats_taken}/${section.quota}${t(" seats taken")}`,
                `#${section.id}`
              ].filter(Boolean).join(' · ')}
            >
              <IconButton icon="users" label={t("View students")} onClick={() => openRoster(
                dialog,
                `/api/courses/manage/sections/${section.id}/students/`,
                t('Section ') + section.number
              )} />
              <IconButton icon="edit" label={t("Edit section")} onClick={() => sectionEditor(section)} />
              <IconButton
                icon="trash"
                danger
                label={t("Delete section")}
                onClick={() => dialog.confirmAction(
                  t('Delete section?'),
                  t('Only sections without registered students can be deleted.'),
                  () => request(`/api/courses/manage/sections/${section.id}/`, 'DELETE')
                )}
              />
            </ListRow>
          );
        }}
      />
    </>
  );
}

function PlansTab({ tabs, termName }) {
  useLanguage();
  const { editor, confirmAction } = useDialog();
  const { user, is } = useAuth();
  const { ensureTerms, loadDepartments, departments } = useAppState();
  useLoad(loadDepartments, []);

  const departmentName = id => {
    const department = (departments || []).find(row => row.id === Number(id));
    return department ? `${department.code} · ${department.name}` : `${t("Department record ")}${id}`;
  };

  const planEditor = async (data = {}) => {
    const terms = await ensureTerms();
    const loaded = await loadDepartments();

    const fields = [
      choice('department', t('Department'), departmentOptions(loaded), {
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
      <Tabs {...tabs} action={(
        <ActionButton className="primary" onClick={() => planEditor()}>{addLabel(t("Add term plan"))}</ActionButton>
      )} />

      <Paged
        path="/api/courses/manage/plans/"
        itemsClassName="list"
        render={plan => (
          <ListRow
            icon={<Icon name="calendar" size={17} />}
            title={`${termName(plan.term)}${t(" · Year ")}${plan.class_year}`}
            meta={`${departmentName(plan.department)} · ${plan.elective_count}${t(" required electives")}`}
            extra={(
              <p className="list-extra">
                {t('Mandatory: ') + (plan.mandatory_courses.map(course => course.code).join(', ') || t('None'))}
                <br />
                {t('Electives: ') + (plan.elective_options.map(course => course.code).join(', ') || t('None'))}
              </p>
            )}
          >
            <IconButton icon="edit" label={t("Edit plan")} onClick={() => planEditor(plan)} />
            <IconButton
              icon="trash"
              danger
              label={t("Delete plan")}
              onClick={() => confirmAction(
                t('Delete term plan?'),
                t('Students will no longer be able to register using this plan.'),
                () => request(`/api/courses/manage/plans/${plan.id}/`, 'DELETE')
              )}
            />
          </ListRow>
        )}
      />
    </>
  );
}

function TermsTab({ tabs }) {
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
      <Tabs {...tabs} action={(
        <ActionButton
          className="primary"
          onClick={() => editor(t('New academic term'), termFields(), {}, saveTerm('/api/courses/terms/', 'POST'))}
        >
          {addLabel(t("Add term"))}
        </ActionButton>
      )} />

      <Paged
        path="/api/courses/terms/"
        itemsClassName="list"
        render={term => (
          <ListRow
            icon={<Icon name="calendar" size={17} />}
            title={termLabel(term)}
            meta={[
              term.teaching_start && `${t("Teaching dates ·")} ${term.teaching_start} – ${term.teaching_end}`,
              `${term.max_credit}${t(" credits · ")}${term.max_ects}${t(" ECTS maximum")}`
            ].filter(Boolean).join(' · ')}
            extra={(
              <p className="list-extra">
                {`${t("Registration: ")}${date(term.registration_start)} – ${date(term.registration_end)}`}
                <br />
                {`${t("Add/drop: ")}${date(term.add_drop_start)} – ${date(term.add_drop_end)}`}
              </p>
            )}
          >
            <IconButton icon="edit" label={t("Edit term")} onClick={() => editor(
              t('Edit academic term'),
              termFields(),
              term,
              saveTerm(`/api/courses/terms/${term.id}/`, 'PATCH')
            )} />
          </ListRow>
        )}
      />
    </>
  );
}

function DepartmentsTab({ tabs }) {
  useLanguage();
  const { editor } = useDialog();

  return (
    <>
      <Tabs {...tabs} action={(
        <ActionButton
          className="primary"
          onClick={() => editor(t('New department'), departmentFields(), {},
            values => request('/api/departments/', 'POST', values))}
        >
          {addLabel(t("Add department"))}
        </ActionButton>
      )} />

      <Paged
        path="/api/departments/"
        itemsClassName="list"
        render={department => (
          <ListRow
            icon={<Icon name="building" size={17} />}
            title={department.code + ' · ' + department.name}
            badges={inactiveBadge(department.is_active)}
            meta={`${department.language} · #${department.id}`}
          >
            <IconButton icon="edit" label={t("Edit department")} onClick={() => editor(t('Edit department'), departmentFields(), department,
              values => request(`/api/departments/${department.id}/`, 'PATCH', values))} />
          </ListRow>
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

  const tabs = { items, selected: tab, onChange: setTab };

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
            {tab === 'courses' && <CoursesTab tabs={tabs} />}
            {tab === 'sections' && <SectionsTab tabs={tabs} termName={termName} />}
            {tab === 'plans' && <PlansTab tabs={tabs} termName={termName} />}
            {tab === 'terms' && <TermsTab tabs={tabs} />}
            {tab === 'departments' && <DepartmentsTab tabs={tabs} />}
          </>
        )}
      </Loading>
    </>
  );
}
