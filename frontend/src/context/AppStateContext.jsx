import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { all } from '../api/client.js';
import { clearRequestCache } from '../api/cache.js';

const AppStateContext = createContext(null);

function pickTerm(terms) {
  const now = Date.now();
  const active = terms.find(term =>
    new Date(term.registration_start) <= now && now < new Date(term.add_drop_end)
  );
  return String((active || terms[0]).id);
}

/**
 * State shared between pages for one signed-in session: academic terms,
 * the selected term, departments and remembered tab choices.
 * It is re-created on every sign-in (see App.jsx), so sign-out clears it.
 */
export function AppStateProvider({ children }) {
  const [terms, setTerms] = useState([]);
  const [selectedTerm, setSelectedTermState] = useState('');
  const [departments, setDepartments] = useState([]);
  const [ui, setUi] = useState({});

  const termsRef = useRef([]);
  const selectedRef = useRef('');

  const setSelectedTerm = useCallback(value => {
    selectedRef.current = value;
    setSelectedTermState(value);
  }, []);

  /** Reuse the API cache, which expires and is cleared after writes. */
  const ensureTerms = useCallback(async () => {
    termsRef.current = await all('/api/courses/terms/');
    setTerms(termsRef.current);
    if (!selectedRef.current && termsRef.current.length) {
      setSelectedTerm(pickTerm(termsRef.current));
    }
    return termsRef.current;
  }, [setSelectedTerm]);

  /** Forget cached terms after a term is created or edited. */
  const resetTerms = useCallback(() => {
    clearRequestCache();
    termsRef.current = [];
    setTerms([]);
  }, []);

  const loadDepartments = useCallback(async () => {
    const list = await all('/api/departments/');
    setDepartments(list);
    return list;
  }, []);

  const setUiValue = useCallback((key, value) => {
    setUi(previous => ({ ...previous, [key]: value }));
  }, []);

  /** Navigation shortcuts only; cleared with the rest of the signed-in UI. */
  const rememberPage = useCallback(id => {
    if (id === 'overview') return;
    setUi(previous => {
      const pages = previous.recentPageIds || [];
      if (pages[0] === id) return previous;
      return { ...previous, recentPageIds: [id, ...pages.filter(page => page !== id)].slice(0, 4) };
    });
  }, []);

  const value = useMemo(() => ({
    terms,
    selectedTerm,
    setSelectedTerm,
    ensureTerms,
    resetTerms,
    departments,
    loadDepartments,
    ui,
    setUiValue,
    rememberPage
  }), [terms, selectedTerm, setSelectedTerm, ensureTerms, resetTerms,
    departments, loadDepartments, ui, setUiValue, rememberPage]);

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export const useAppState = () => useContext(AppStateContext);

/** Like useState, but the value survives page changes until sign-out. */
export function useRemembered(key, initial) {
  const { ui, setUiValue } = useAppState();
  const value = key in ui ? ui[key] : initial;
  const set = useCallback(next => setUiValue(key, next), [key, setUiValue]);
  return [value, set];
}
