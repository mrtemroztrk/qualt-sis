import { t, useLanguage } from '../../i18n/language.js';
import ActionButton from './ActionButton.jsx';
import { ErrorBox } from './basic.jsx';
import { usePage } from '../../context/PageContext.jsx';

/**
 * Shows "Loading…" or an error with "Try again" for a useLoad() result,
 * otherwise renders children(data).
 */
export default function Loading({ state, children, retry }) {
  useLanguage();
  const { reload } = usePage();

  if (state.loading) return <p className="muted">{t("Loading…")}</p>;

  if (state.error) {
    return (
      <>
        <ErrorBox error={state.error} />
        <ActionButton onClick={retry || reload}>{t("Try again")}</ActionButton>
      </>
    );
  }

  return children(state.data);
}
