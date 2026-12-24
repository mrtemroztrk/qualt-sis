import { useRef, useState } from 'react';
import { t, useLanguage } from '../../i18n/language.js';
import { download, request } from '../../api/client.js';
import { Card, DataTable, Notice } from '../../components/ui/basic.jsx';

const IMPORT = '/api/auth/users/import/';

/** The temporary passwords as a CSV file, built in the browser (nothing is stored). */
function savePasswords(rows) {
  const lines = ['email;temporary_password', ...rows.map(row => `${row.email};${row.temporary_password}`)];
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv' }));
  link.download = 'temporary-passwords.csv';
  link.click();
  URL.revokeObjectURL(link.href);
}

/**
 * ADMIN: create many accounts from an Excel or CSV file.
 * 1. Check file: every row is validated, nothing is saved.
 * 2. Create accounts: only when every row is valid; all or nothing.
 */
export default function BulkImport() {
  useLanguage();
  const input = useRef(null);
  const [file, setFile] = useState(null);
  const [result, setResult] = useState(null);
  const [created, setCreated] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const send = async (chosen, apply) => {
    const form = new FormData();
    form.append('file', chosen);
    if (apply) form.append('apply', 'true');
    setBusy(true);
    setMessage('');
    try {
      setResult(await request(IMPORT, 'POST', form));
      setCreated(apply);
    } catch (error) {
      // A 400 for rows with problems still lists the rows.
      if (error.data?.rows) setResult(error.data);
      else setResult(null);
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  };

  const choose = event => {
    const chosen = event.target.files?.[0];
    event.target.value = '';
    if (!chosen) return;
    setFile(chosen);
    send(chosen, false);
  };

  const reset = () => {
    setFile(null);
    setResult(null);
    setCreated(false);
    setMessage('');
  };

  const rows = result?.rows || [];

  return (
    <Card title={t('Import accounts from Excel or CSV')}>
      <p className="muted">
        {t('Create many accounts at once. Each row follows the same rules as a single account. Nothing is saved until you press Create.')}
      </p>

      <div className="row">
        <button type="button" data-tour="import-template" onClick={() => download(IMPORT + 'template/', 'accounts-template.xlsx')}>
          {t('Download template')}
        </button>
        {!created && (
          <button type="button" className="primary" data-tour="import-file" disabled={busy} onClick={() => input.current?.click()}>
            {file ? t('Choose another file') : t('Choose file')}
          </button>
        )}
        <input ref={input} type="file" accept=".xlsx,.csv" hidden onChange={choose} />
        {file && <span className="muted">{file.name}</span>}
      </div>

      {busy && <p className="muted">{t('Checking…')}</p>}
      {message && <p className="message" role="alert">{t(message)}</p>}

      {result && !created && (
        result.invalid
          ? <p className="message">{`${result.invalid} ${t('row(s) have problems. Fix the file and choose it again.')}`}</p>
          : (
            <div className="row">
              <p>{`${result.valid} ${t('row(s) are valid.')}`}</p>
              <button type="button" className="primary" disabled={busy} onClick={() => send(file, true)}>
                {`${t('Create')} ${result.valid} ${t('accounts')}`}
              </button>
            </div>
          )
      )}

      {created && (
        <>
          <Notice>
            {`${result.created} ${t('accounts created. Each one also got its temporary password by email. The passwords below disappear when you leave this page; share each only with its owner.')}`}
          </Notice>
          <div className="row">
            <button type="button" onClick={() => savePasswords(rows)}>{t('Download passwords (CSV)')}</button>
            <button type="button" onClick={reset}>{t('Import another file')}</button>
          </div>
        </>
      )}

      {rows.length > 0 && (
        <DataTable
          headers={[
            t('Row'), t('Email address'), t('Name'), t('Role'), t('Department'),
            created ? t('Temporary password') : t('Status')
          ]}
          rows={rows.map(row => [
            row.line,
            row.email,
            row.name,
            row.role,
            row.department,
            created
              ? <code>{row.temporary_password}</code>
              : row.errors.length
                ? <span className="message">{row.errors.join(' · ')}</span>
                : t('OK')
          ])}
        />
      )}
    </Card>
  );
}
