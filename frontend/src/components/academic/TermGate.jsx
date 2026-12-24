import { t, useLanguage } from '../../i18n/language.js';
import Field from '../forms/Field.jsx';
import Loading from '../ui/Loading.jsx';
import { Empty } from '../ui/basic.jsx';
import { choice, termOptions } from '../forms/fields.js';
import { useAppState } from '../../context/AppStateContext.jsx';
import useLoad from '../../hooks/useLoad.js';

const termQuery = term => '?term=' + encodeURIComponent(term);

/**
 * Shows the "Academic term" picker and renders children(term, termQuery)
 * for the selected term. The choice is shared by every page.
 * With `inline`, the picker is passed as children's third argument instead,
 * so a page can put it in the same row as its own filters.
 */
export default function TermGate({ children, inline = false }) {
  useLanguage();
  const { ensureTerms, terms, selectedTerm, setSelectedTerm } = useAppState();
  const state = useLoad(ensureTerms, []);

  return (
    <Loading state={state}>
      {() => {
        if (!terms.length) return <Empty>{t("No academic terms have been published yet.")}</Empty>;

        const picker = (
          <Field
            field={choice('term', t('Academic term'), termOptions(terms))}
            value={selectedTerm}
            onChange={setSelectedTerm}
          />
        );

        if (inline) return selectedTerm ? children(selectedTerm, termQuery(selectedTerm), picker) : picker;

        return (
          <>
            <div className="toolbar">{picker}</div>
            {selectedTerm && children(selectedTerm, termQuery(selectedTerm))}
          </>
        );
      }}
    </Loading>
  );
}
