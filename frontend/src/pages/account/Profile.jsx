import { t, useLanguage } from '../../i18n/language.js';
import ActionButton from '../../components/ui/ActionButton.jsx';
import Loading from '../../components/ui/Loading.jsx';
import { Card, PageHead } from '../../components/ui/basic.jsx';
import { F } from '../../components/forms/fields.js';
import { all, request } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useDialog } from '../../context/DialogContext.jsx';
import useLoad from '../../hooks/useLoad.js';
import { human, person } from '../../utils/format.js';

export default function Profile() {
  useLanguage();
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
            <PageHead title={t("My account")} subtitle={t("Your institutional account details.")} />

            <Card>
              <div className="panel-head">
                <div className="row">
                  <span className="avatar" aria-hidden="true">
                    {(user.first_name?.[0] || user.email[0]).toUpperCase()}{(user.last_name?.[0] || '').toUpperCase()}
                  </span>
                  <div>
                    <h2>{person(user)}</h2>
                    <p className="muted">{`${user.email} · ${human(user.role)}`}</p>
                  </div>
                </div>
                <ActionButton onClick={() => editor(
                t('Change password'),
                [
                  F('old_password', t('Current password'), 'password'),
                  F('new_password', t('New password'), 'password'),
                  F('confirmation', t('Confirm new password'), 'password')
                ],
                {},
                values => request('/api/auth/change-password/', 'POST', {
                  old_password: values.old_password,
                  new_password: values.new_password
                }),
                {
                  validate: values => {
                    if (values.new_password !== values.confirmation) {
                      throw new Error(t('The passwords do not match.'));
                    }
                  },
                  after: () => signOut(t('Your password was updated. Please sign in again.'))
                }
              )}>
                {t("Change password")}
              </ActionButton>
              </div>

              <dl className="details">
                {[
                  [t('Student number'), user.student_no],
                  [t('Department'), department ? department.name : t('Not assigned')],
                  [t('Class year'), user.class_year],
                  [t('Advisor account'), user.advisor]
                ].filter(([, value]) => value != null && value !== '').map(([label, value]) => (
                  <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
                ))}
              </dl>
            </Card>
          </>
        );
      }}
    </Loading>
  );
}
