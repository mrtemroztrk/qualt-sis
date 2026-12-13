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
 */
export default function TermGate({ children }) {
  const { ensureTerms, terms, selectedTerm, setSelectedTerm } = useAppState();
  const state = useLoad(ensureTerms, []);

  return (
    <Loading state={state}>
      {() => {
        if (!terms.length) return <Empty>No academic terms have been published yet.</Empty>;

        return (
          <>
            <div className="toolbar">
              <Field
                field={choice('term', 'Academic term', termOptions(terms))}
                value={selectedTerm}
                onChange={setSelectedTerm}
              />
            </div>
            {selectedTerm && children(selectedTerm, termQuery(selectedTerm))}
          </>
        );
      }}
    </Loading>
  );
}
