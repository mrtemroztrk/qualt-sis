import ActionButton from '../../components/ui/ActionButton.jsx';
import Loading from '../../components/ui/Loading.jsx';
import { Card, DataTable, PageHead } from '../../components/ui/basic.jsx';
import { F } from '../../components/forms/fields.js';
import { all, request } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useDialog } from '../../context/DialogContext.jsx';
import useLoad from '../../hooks/useLoad.js';
import { human, person } from '../../utils/format.js';

export default function Profile() {
  const { updateUser, signOut } = useAuth();
  const { editor } = useDialog();

  const state = useLoad(async () => {
    const user = await request('/api/auth/me/');
    updateUser(user);
    const departments = await all('/api/departments/');
    return { user, departments };
  }, []);

  return (
    <Loading state={state}>
      {({ user, departments }) => {
        const department = departments.find(item => item.id === user.department);

        return (
          <>
            <PageHead title="My account" subtitle="Your institutional account details." />

            <Card title={person(user)}>
              <DataTable
                headers={['Detail', 'Value']}
                rows={[
                  ['Email', user.email],
                  ['Role', human(user.role)],
                  ['Student number', user.student_no],
                  ['Department', department ? department.name : 'Not assigned'],
                  ['Class year', user.class_year],
                  ['Advisor account', user.advisor]
                ]}
              />

              <ActionButton onClick={() => editor(
                'Change password',
                [
                  F('old_password', 'Current password', 'password'),
                  F('new_password', 'New password', 'password'),
                  F('confirmation', 'Confirm new password', 'password')
                ],
                {},
                values => request('/api/auth/change-password/', 'POST', {
                  old_password: values.old_password,
                  new_password: values.new_password
                }),
                {
                  validate: values => {
                    if (values.new_password !== values.confirmation) {
                      throw new Error('The passwords do not match.');
                    }
                  },
                  after: () => signOut('Your password was updated. Please sign in again.')
                }
              )}>
                Change password
              </ActionButton>
            </Card>
          </>
        );
      }}
    </Loading>
  );
}
