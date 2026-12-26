import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { clearRequestCache } from '../api/cache.js';

const PageContext = createContext(null);

/**
 * `reload()` re-mounts the current page so it fetches fresh data (the old
 * app's `go(route)`). `showError()` shows an error above the page content.
 */
export function PageProvider({ children }) {
  const [reloadKey, setReloadKey] = useState(0);
  const [pageError, setPageError] = useState(null);

  const reload = useCallback(() => {
    clearRequestCache();
    setPageError(null);
    setReloadKey(key => key + 1);
  }, []);

  const showError = useCallback(error => setPageError(error), []);
  const clearError = useCallback(() => setPageError(null), []);

  const value = useMemo(
    () => ({ reloadKey, reload, pageError, showError, clearError }),
    [reloadKey, reload, pageError, showError, clearError]
  );

  return <PageContext.Provider value={value}>{children}</PageContext.Provider>;
}

export const usePage = () => useContext(PageContext);
