import { t, useLanguage } from '../i18n/language.js';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UNAVAILABLE, request } from '../api/client.js';
import {
  bumpEpoch,
  clearSession,
  current,
  getEpoch,
  getSession,
  registerSignOut,
  setSession
} from '../api/session.js';
import { storage } from '../utils/storage.js';

const AuthContext = createContext(null);

const LOGIN_TEXT = {
  title: 'Welcome back',
  subtitle: 'Sign in to your QUALT account.'
};

async function authenticate(email, password) {
  const data = await request('/api/auth/login/', 'POST', { email, password }, false);
  if (!data?.access || !data.refresh || !data.user) throw new Error(UNAVAILABLE);
  return data;
}

/**
 * Sign-in flow: login -> (optional) forced password change -> app.
 * phase is 'login', 'change' or 'app'.
 */
export function AuthProvider({ children }) {
  useLanguage();
  const [phase, setPhase] = useState('login');
  const [user, setUser] = useState(null);
  const [message, setMessage] = useState('');
  const [sessionKey, setSessionKey] = useState(0);
  const temporaryPassword = useRef('');
  const navigate = useNavigate();

  const signOut = useCallback((text = '') => {
    clearSession();
    temporaryPassword.current = '';
    setUser(null);
    setPhase('login');
    setMessage(text);
    setSessionKey(key => key + 1);
    window.dispatchEvent(new CustomEvent('qualt:logout'));
  }, []);

  useEffect(() => registerSignOut(signOut), [signOut]);

  const start = useCallback(async () => {
    const session = getSession();
    session.user = await request('/api/auth/me/');

    if (session.user.must_change_password) {
      signOut(t('Please sign in and change your temporary password.'));
      return;
    }

    setUser(session.user);
    setMessage('');
    setPhase('app');
    navigate('/overview', { replace: true });
    window.dispatchEvent(new CustomEvent('qualt:login', { detail: session }));
  }, [signOut, navigate]);

  const login = useCallback(async (email, password, remember) => {
    setMessage('');
    const stamp = getEpoch();

    try {
      const authenticated = await authenticate(email, password);
      if (stamp !== getEpoch()) return;

      setSession(authenticated);
      bumpEpoch();
      storage('qualt-email', remember ? email : null);

      if (authenticated.user.must_change_password) {
        temporaryPassword.current = password;
        setUser(authenticated.user);
        setPhase('change');
      } else {
        await start();
      }
    } catch (error) {
      signOut(error.status === 401 ? t('The email or password is incorrect.') : error.message);
    }
  }, [start, signOut]);

  const changePassword = useCallback(async (newPassword, confirmation) => {
    if (newPassword !== confirmation) {
      setMessage(t('The passwords do not match.'));
      return;
    }

    let changed = false;
    const stamp = getEpoch();

    try {
      await request('/api/auth/change-password/', 'POST', {
        old_password: temporaryPassword.current,
        new_password: newPassword
      });

      changed = true;
      temporaryPassword.current = '';

      const authenticated = await authenticate(getSession().user.email, newPassword);
      if (!current(stamp)) return;

      setSession(authenticated);
      await start();
    } catch (error) {
      if (changed) {
        signOut(t('Your password was updated. Please sign in with your new password.'));
      } else {
        setMessage(error.message);
      }
    }
  }, [start, signOut]);

  /** Replace the cached user, e.g. after the profile page reloads it. */
  const updateUser = useCallback(next => {
    const session = getSession();
    if (session) session.user = next;
    setUser(next);
  }, []);

  const is = useCallback((...roles) => !!user && roles.includes(user.role), [user]);

  const value = useMemo(() => ({
    phase,
    user,
    message,
    setMessage,
    sessionKey,
    loginText: phase === 'change'
      ? {
          title: t('Change your password'),
          subtitle: t('Please replace your temporary password to continue.')
        }
      : LOGIN_TEXT,
    login,
    changePassword,
    signOut,
    updateUser,
    is
  }), [phase, user, message, sessionKey, login, changePassword, signOut, updateUser, is]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
