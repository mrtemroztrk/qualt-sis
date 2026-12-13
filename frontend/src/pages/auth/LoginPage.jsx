import { useState } from 'react';
import { UNAVAILABLE } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { storage } from '../../utils/storage.js';

function LoginForm() {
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
        <button type="button" onClick={() => setMessage(UNAVAILABLE)}>
          Forgot password?
        </button>
      </div>

      <button className="primary" type="submit" disabled={busy}>Sign in</button>
    </form>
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
  const { phase, message, loginText } = useAuth();

  return (
    <>
      <main className="card auth">
        <p className="eyebrow">Your campus, connected</p>
        <h1>{loginText.title}</h1>
        <p className="muted">{loginText.subtitle}</p>

        {phase === 'change' ? <ChangePasswordForm /> : <LoginForm />}

        <p className="message" role="alert">{message}</p>
      </main>

      <p className="auth-footer">QUALT · Student Information System</p>
    </>
  );
}
