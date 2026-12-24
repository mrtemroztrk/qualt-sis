import { t, useLanguage } from '../../i18n/language.js';
import { useState } from 'react';
import ActionButton from '../../components/ui/ActionButton.jsx';
import BulkImport from './BulkImport.jsx';
import Field from '../../components/forms/Field.jsx';
import Loading from '../../components/ui/Loading.jsx';
import Icon from '../../components/layout/Icon.jsx';
import { Card, PageHead } from '../../components/ui/basic.jsx';
import { F, choice, departmentOptions, num, opt } from '../../components/forms/fields.js';
import { request } from '../../api/client.js';
import { useAppState } from '../../context/AppStateContext.jsx';
import { useDialog } from '../../context/DialogContext.jsx';
import useLoad from '../../hooks/useLoad.js';

function AccountCreated({ user }) {
  useLanguage();
  return (
    <>
      <p>{`${t("Account ")}${user.id} · ${user.email}`}</p>
      {user.temporary_password && (
        <>
          <p className="muted">{t("Temporary password")}</p>
          <p className="copy">{user.temporary_password}</p>
          <p className="notice">
            {t("Share this only with the account owner. It will disappear when this window closes.")}
          </p>
        </>
      )}
    </>
  );
}

function AssignmentFinder({ departments }) {
  useLanguage();
  const { editor } = useDialog();
  const [id, setId] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const idField = num('user', t('Account record number'), { min: 1 });

  const submit = async event => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage('');

    try {
      const user = await request(`/api/auth/users/${id === '' ? null : Number(id)}/`);
      editor(
        t('Assignment · ') + user.email,
        [
          choice('department', t('Department'), departmentOptions(departments), {
            numeric: true,
            required: user.role !== 'ADMIN'
          }),
          opt('advisor', t('Advisor account number'), 'number', { min: 1 }),
          opt('class_year', t('Class year'), 'number', { min: 1, maxValue: 6 })
        ],
        user,
        values => request(`/api/auth/users/${user.id}/`, 'PATCH', values)
      );
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title={t("Academic assignment")} tour="find-account">
      <form className="toolbar" onSubmit={submit}>
        <Field field={idField} value={id} onChange={setId} />
        <button className="primary" type="submit" disabled={busy}>{t("Find account")}</button>
      </form>
      <p className="message">{message}</p>
    </Card>
  );
}

export default function Users() {
  useLanguage();
  const { openModal, editor } = useDialog();
  const { loadDepartments } = useAppState();
  const state = useLoad(loadDepartments, []);

  return (
    <Loading state={state}>
      {departments => (
        <>
          <PageHead
            title={t("User accounts")}
            subtitle={t("Create institutional accounts and manage academic assignments.")}
            action={(
            <ActionButton
              className="primary"
              tour="create-account"
              onClick={() => editor(
                t('New institutional account'),
                [
                  F('email', t('Email address'), 'email', { wide: true }),
                  opt('first_name', t('First name')),
                  opt('last_name', t('Last name')),
                  choice('role', t('Role'), ['STUDENT', 'INSTRUCTOR', 'HEAD', 'ADMIN'], { value: 'STUDENT' }),
                  opt('student_no', t('Student number')),
                  choice('department', t('Department'), departmentOptions(departments), {
                    numeric: true,
                    required: false
                  }),
                  opt('class_year', t('Class year'), 'number', { min: 1, maxValue: 6 }),
                  opt('advisor', t('Advisor account number'), 'number', { min: 1 })
                ],
                {},
                values => {
                  if (values.role !== 'STUDENT') {
                    values.student_no = null;
                    values.advisor = null;
                    values.class_year = null;
                  }
                  if (values.role === 'ADMIN') values.department = null;
                  return request('/api/auth/users/', 'POST', values);
                },
                {
                  notice:
                    t('The account receives a temporary password by email and must ') +
                    t('change it at first sign-in.'),
                  submit: t('Create account'),
                  // Student-only fields appear only for students; admins have no department.
                  fieldProps: raw => {
                    const student = raw.role === 'STUDENT';
                    return {
                      student_no: { hidden: !student },
                      class_year: { hidden: !student },
                      advisor: { hidden: !student },
                      department: { hidden: raw.role === 'ADMIN' }
                    };
                  },
                  after: user => openModal(t('Account created'), <AccountCreated user={user} />)
                }
              )}
            >
              <span className="btn-icon"><Icon name="plus" size={16} />{t("Create account")}</span>
            </ActionButton>
            )}
          />

          <BulkImport />

          <AssignmentFinder departments={departments} />
        </>
      )}
    </Loading>
  );
}
