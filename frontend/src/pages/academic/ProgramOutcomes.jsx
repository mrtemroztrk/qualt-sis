import ActionButton from '../../components/ui/ActionButton.jsx';
import Loading from '../../components/ui/Loading.jsx';
import Paged from '../../components/ui/Paged.jsx';
import { Badge, Card, PageHead } from '../../components/ui/basic.jsx';
import { F, check, choice, departmentOptions, num } from '../../components/forms/fields.js';
import { request } from '../../api/client.js';
import { useAppState } from '../../context/AppStateContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useDialog } from '../../context/DialogContext.jsx';
import useLoad from '../../hooks/useLoad.js';

const outcomeFields = (isAdmin, departments, outcome = {}) => [
  ...(isAdmin && !outcome.department
    ? [choice('department', 'Department', departmentOptions(departments), { numeric: true })]
    : []),
  F('code', 'Code', 'text', { max: 16, help: 'For example, PO1 or PO12.' }),
  F('title', 'Title', 'text', { max: 200 }),
  F('description', 'Description', 'textarea', { max: 4000 }),
  num('display_order', 'Display order', { min: 1, value: 1 }),
  check('is_active', 'Active', true)
];

export default function ProgramOutcomes() {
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
            title="Program outcomes"
            subtitle="The knowledge and skills your program aims to develop."
          />

          {canManage && (
            <ActionButton
              className="primary"
              onClick={() => editor(
                'New program outcome',
                outcomeFields(isAdmin, departments),
                {},
                values => request('/api/program-outcomes/', 'POST', values)
              )}
            >
              Add outcome
            </ActionButton>
          )}

          <Paged
            path="/api/program-outcomes/"
            render={outcome => (
              <Card title={`${outcome.code} · ${outcome.title}`}>
                <p className="muted">{outcome.department_name || 'Awaiting department assignment'}</p>
                <p className="copy">{outcome.description}</p>
                {!outcome.is_active && <Badge value="Inactive" />}
                {canManage && (
                  <ActionButton onClick={() => editor(
                    'Edit program outcome',
                    outcomeFields(isAdmin, departments, outcome),
                    outcome,
                    values => request(`/api/program-outcomes/${outcome.id}/`, 'PATCH', values)
                  )}>
                    Edit
                  </ActionButton>
                )}
              </Card>
            )}
          />
        </>
      )}
    </Loading>
  );
}
