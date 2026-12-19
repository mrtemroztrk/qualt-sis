import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { request } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { storage } from '../../utils/storage.js';

function LoginForm({ onForgot }) {
  const { login, setMessage } = useAuth();
  const [email, setEmail] = useState(() => storage('qualt-email') || '');
  const [remember, setRemember] = useState(() => !!storage('qualt-email'));
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async event => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const value = password;
      setPassword('');
      await login(email.trim(), value, remember);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit}>
      <label className="field">
        <span>Email address</span>
        <input
          type="email"
          autoComplete="username"
          maxLength={254}
          required
          autoCapitalize="none"
          value={email}
          onChange={event => setEmail(event.target.value)}
        />
      </label>

      <label className="field">
        <span>Password</span>
        <div className="password">
          <input
            type={show ? 'text' : 'password'}
            autoComplete="current-password"
            required
            value={password}
            onChange={event => setPassword(event.target.value)}
          />
          <button
            type="button"
            aria-label={show ? 'Hide password' : 'Show password'}
            aria-pressed={String(show)}
            onClick={() => setShow(!show)}
          >
            {show ? 'Hide' : 'Show'}
          </button>
        </div>
      </label>

      <div className="row spread">
        <label className="check">
          <input
            type="checkbox"
            checked={remember}
            onChange={event => {
              setRemember(event.target.checked);
              if (!event.target.checked) storage('qualt-email', null);
            }}
          />
          Remember my email
        </label>
        <button className="auth-link" type="button" onClick={onForgot}>
          Forgot password?
        </button>
      </div>

      <button className="primary" type="submit" disabled={busy}>Sign in</button>
    </form>
  );
}

function ForgotPasswordForm({ onBack }) {
  const { setMessage } = useAuth();
  const [email, setEmail] = useState(() => storage('qualt-email') || '');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const submit = async event => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage('');
    setNotice('');
    try {
      const result = await request('/api/auth/password-reset/', 'POST', { email: email.trim() }, false);
      setNotice(result.detail);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <p className="muted">Enter your account email and we’ll send a password reset link if it exists.</p>
      <form onSubmit={submit}>
        <label className="field">
          <span>Email address</span>
          <input
            type="email"
            autoComplete="email"
            maxLength={254}
            required
            autoCapitalize="none"
            autoFocus
            value={email}
            onChange={event => setEmail(event.target.value)}
          />
        </label>
        <button className="primary" type="submit" disabled={busy}>
          {busy ? 'Sending…' : 'Send reset link'}
        </button>
      </form>
      {notice && <p className="notice" role="status">{notice}</p>}
      <button className="auth-link" type="button" onClick={onBack}>Back to sign in</button>
    </>
  );
}

function ResetPasswordForm({ uid, token, onBack }) {
  const { setMessage } = useAuth();
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const submit = async event => {
    event.preventDefault();
    if (busy) return;
    if (newPassword !== confirmation) {
      setMessage('The passwords do not match.');
      return;
    }

    setBusy(true);
    setMessage('');
    setNotice('');
    try {
      const result = await request('/api/auth/password-reset/confirm/', 'POST', {
        uid,
        token,
        new_password: newPassword
      }, false);
      setNewPassword('');
      setConfirmation('');
      setNotice(result.detail);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <p className="muted">Choose a new password for your QUALT account.</p>
      <form onSubmit={submit}>
        <label className="field">
          <span>New password</span>
          <input
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            autoFocus
            value={newPassword}
            onChange={event => setNewPassword(event.target.value)}
          />
        </label>
        <label className="field">
          <span>Confirm new password</span>
          <input
            type="password"
            autoComplete="new-password"
            required
            value={confirmation}
            onChange={event => setConfirmation(event.target.value)}
          />
        </label>
        <button className="primary" type="submit" disabled={busy}>
          {busy ? 'Updating…' : 'Reset password'}
        </button>
      </form>
      {notice && (
        <p className="notice" role="status">
          {notice} <button className="auth-link" type="button" onClick={onBack}>Sign in</button>
        </p>
      )}
      {!notice && <button className="auth-link" type="button" onClick={onBack}>Back to sign in</button>}
    </>
  );
}

function ChangePasswordForm() {
  const { changePassword } = useAuth();
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async event => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await changePassword(newPassword, confirmation);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit}>
      <label className="field">
        <span>New password</span>
        <input
          type="password"
          autoComplete="new-password"
          required
          autoFocus
          value={newPassword}
          onChange={event => setNewPassword(event.target.value)}
        />
      </label>

      <label className="field">
        <span>Confirm new password</span>
        <input
          type="password"
          autoComplete="new-password"
          required
          value={confirmation}
          onChange={event => setConfirmation(event.target.value)}
        />
      </label>

      <button className="primary" type="submit" disabled={busy}>Update password</button>
    </form>
  );
}

/** Sign-in card, including the forced first-login password change. */
export default function LoginPage() {
  const { phase, message, setMessage, loginText } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const uid = searchParams.get('uid');
  const token = searchParams.get('token');
  const view = uid && token ? 'reset' : searchParams.get('view');

  const backToLogin = () => {
    setMessage('');
    setSearchParams({}, { replace: true });
  };

  return (
    <>
      <main className="card auth">
        <p className="eyebrow">Your campus, connected</p>
        <h1>{view === 'forgot' ? 'Forgot password?' : view === 'reset' ? 'Reset your password' : loginText.title}</h1>
        {phase === 'change' && <p className="muted">{loginText.subtitle}</p>}

        {phase === 'change'
          ? <ChangePasswordForm />
          : view === 'forgot'
            ? <ForgotPasswordForm onBack={backToLogin} />
            : view === 'reset'
              ? <ResetPasswordForm uid={uid} token={token} onBack={backToLogin} />
              : (
                <>
                  <p className="muted">{loginText.subtitle}</p>
                  <LoginForm onForgot={() => {
                    setMessage('');
                    setSearchParams({ view: 'forgot' });
                  }} />
                </>
              )}

        <p className="message" role="alert">{message}</p>
      </main>

      <p className="auth-footer">QUALT · Student Information System</p>
    </>
  );
}
