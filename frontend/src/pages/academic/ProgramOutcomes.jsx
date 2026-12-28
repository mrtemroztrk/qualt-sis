import { t, useLanguage } from '../../i18n/language.js';
import ActionButton from '../../components/ui/ActionButton.jsx';
import Loading from '../../components/ui/Loading.jsx';
import IconButton from '../../components/ui/IconButton.jsx';
import Icon from '../../components/layout/Icon.jsx';
import { Empty, ListRow, PageHead } from '../../components/ui/basic.jsx';
import Field from '../../components/forms/Field.jsx';
import { F, check, choice, departmentOptions, num } from '../../components/forms/fields.js';
import { request } from '../../api/client.js';
import { useAppState, useRemembered } from '../../context/AppStateContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useDialog } from '../../context/DialogContext.jsx';
import useLoad from '../../hooks/useLoad.js';

const outcomeFields = (isAdmin, departments, outcome = {}) => [
  ...(isAdmin && !outcome.department
    ? [choice('department', t('Department'), departmentOptions(departments), { numeric: true })]
    : []),
  F('code', t('Code'), 'text', { max: 16, help: t('For example, PO1 or PO12.') }),
  F('title', t('Title'), 'text', { max: 200 }),
  F('description', t('Description'), 'textarea', { max: 4000 }),
  num('display_order', t('Display order'), { min: 1, value: 1 }),
  check('is_active', t('Active'), true)
];

/** [{ id, name, outcomes }], one group per department in the order the API returns them. */
function byDepartment(outcomes) {
  const groups = new Map();
  for (const outcome of outcomes) {
    if (!groups.has(outcome.department)) {
      groups.set(outcome.department, { id: outcome.department, name: outcome.department_name, outcomes: [] });
    }
    groups.get(outcome.department).outcomes.push(outcome);
  }
  return [...groups.values()];
}

export default function ProgramOutcomes() {
  useLanguage();
  const { is } = useAuth();
  const { editor } = useDialog();
  const { loadDepartments } = useAppState();
  const isAdmin = is('ADMIN');
  const canManage = is('HEAD', 'ADMIN');

  // ADMIN sees every department's outcomes, so they are grouped and can be narrowed to one.
  const [department, setDepartment] = useRemembered('programOutcomeDepartment', '');

  const state = useLoad(
    () => Promise.all([isAdmin ? loadDepartments() : [], request('/api/program-outcomes/')]),
    []
  );

  const visibleGroups = outcomes => byDepartment(outcomes)
    .filter(group => !department || String(group.id) === String(department));

  const outcomeRow = (outcome, departments) => (
    <ListRow
      key={outcome.id}
      className={outcome.is_active ? '' : 'is-inactive'}
      icon={<span className="code-chip">{outcome.code}</span>}
      title={outcome.title}
      badges={!outcome.is_active && <span className="badge danger">{t('Inactive')}</span>}
      meta={!isAdmin && outcome.department_name}
      extra={outcome.description && <p className="list-extra copy">{outcome.description}</p>}
    >
      {canManage && (
        <IconButton icon="edit" label={t("Edit program outcome")} onClick={() => editor(
          t('Edit program outcome'),
          outcomeFields(isAdmin, departments, outcome),
          outcome,
          values => request(`/api/program-outcomes/${outcome.id}/`, 'PATCH', values)
        )} />
      )}
    </ListRow>
  );

  return (
    <Loading state={state}>
      {([departments, outcomes]) => (
        <>
          <PageHead
            title={t("Program outcomes")}
            subtitle={t("The knowledge and skills your program aims to develop.")}
            action={canManage && (
              <ActionButton
                className="primary"
                onClick={() => editor(
                  t('New program outcome'),
                  outcomeFields(isAdmin, departments),
                  department ? { department } : {},
                  values => request('/api/program-outcomes/', 'POST', values)
                )}
              >
                <span className="btn-icon"><Icon name="plus" size={16} />{t("Add outcome")}</span>
              </ActionButton>
            )}
          />

          {isAdmin && (
            <div className="toolbar">
              <Field
                field={choice('department', t('Department'), [
                  ['ALL', t('All departments')],
                  ...departmentOptions(departments)
                ], { required: false })}
                value={department || 'ALL'}
                onChange={value => setDepartment(value === 'ALL' ? '' : value)}
              />
            </div>
          )}

          {!isAdmin && (outcomes.length
            ? <div className="list">{outcomes.map(outcome => outcomeRow(outcome, departments))}</div>
            : <Empty />)}

          {isAdmin && visibleGroups(outcomes).map(group => (
            <section className="outcome-group" key={group.id ?? 'none'}>
              <h2>{group.name || t('Awaiting department assignment')}</h2>
              <div className="list">{group.outcomes.map(outcome => outcomeRow(outcome, departments))}</div>
            </section>
          ))}
          {isAdmin && !visibleGroups(outcomes).length && <Empty />}
        </>
      )}
    </Loading>
  );
}
