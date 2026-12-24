import { t, useLanguage } from '../../i18n/language.js';
import ActionButton from '../../components/ui/ActionButton.jsx';
import Loading from '../../components/ui/Loading.jsx';
import Paged from '../../components/ui/Paged.jsx';
import IconButton from '../../components/ui/IconButton.jsx';
import Icon from '../../components/layout/Icon.jsx';
import { ListRow, PageHead } from '../../components/ui/basic.jsx';
import { F, check, choice, departmentOptions, num } from '../../components/forms/fields.js';
import { request } from '../../api/client.js';
import { useAppState } from '../../context/AppStateContext.jsx';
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

export default function ProgramOutcomes() {
  useLanguage();
  const { is } = useAuth();
  const { editor } = useDialog();
  const { loadDepartments } = useAppState();
  const isAdmin = is('ADMIN');
  const canManage = is('HEAD', 'ADMIN');

  const state = useLoad(() => (isAdmin ? loadDepartments() : []), []);

  return (
    <Loading state={state}>
      {departments => (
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
                  {},
                  values => request('/api/program-outcomes/', 'POST', values)
                )}
              >
                <span className="btn-icon"><Icon name="plus" size={16} />{t("Add outcome")}</span>
              </ActionButton>
            )}
          />

          <Paged
            path="/api/program-outcomes/"
            itemsClassName="list"
            render={outcome => (
              <ListRow
                className={outcome.is_active ? '' : 'is-inactive'}
                icon={<span className="code-chip">{outcome.code}</span>}
                title={outcome.title}
                badges={!outcome.is_active && <span className="badge danger">{t('Inactive')}</span>}
                meta={outcome.department_name || t('Awaiting department assignment')}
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
            )}
          />
        </>
      )}
    </Loading>
  );
}
