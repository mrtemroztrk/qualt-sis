import { t, useLanguage } from '../../i18n/language.js';
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import ActionButton from './ActionButton.jsx';
import { Empty, ErrorBox } from './basic.jsx';
import { nextPath, request } from '../../api/client.js';
import LoadingPlaceholder from './LoadingPlaceholder.jsx';

/**
 * Lists a paginated endpoint with a "Load more" button.
 * `render(item)` returns the element for one item (or null to skip it).
 */
export default function Paged({
  path,
  render,
  itemKey = item => item.id,
  itemsClassName = 'card-list-grid'
}) {
  useLanguage();
  const [items, setItems] = useState([]);
  const [next, setNext] = useState(null);
  const [error, setError] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const version = useRef(0);

  const load = useCallback(async target => {
    const own = version.current;
    const data = await request(target);
    if (own !== version.current) return;

    const page = Array.isArray(data) ? data : data.results;
    setItems(previous => previous.concat(page));
    setNext(!Array.isArray(data) && data.next ? nextPath(data.next) : null);
    setError(null);
    setLoaded(true);
  }, []);

  useEffect(() => {
    const own = ++version.current;
    setItems([]);
    setNext(null);
    setLoaded(false);
    setError(null);

    load(path).catch(failure => {
      if (own === version.current) setError(failure);
    });

    return () => { version.current += 1; };
  }, [path, load]);

  const rendered = items
    .map(item => {
      const element = render(item);
      return element ? <Fragment key={itemKey(item)}>{element}</Fragment> : null;
    })
    .filter(Boolean);

  const retry = async () => {
    setError(null);
    await load(next || path);
  };

  return (
    <>
      <div className={itemsClassName}>
        {rendered}
        {loaded && !rendered.length && <Empty />}
        {!loaded && !error && <LoadingPlaceholder rows={2} />}
        <ErrorBox error={error} />
      </div>
      <div className="row">
        {error
          ? <ActionButton onClick={retry}>{t("Retry")}</ActionButton>
          : next && <ActionButton onClick={() => load(next)}>{t("Load more")}</ActionButton>}
      </div>
    </>
  );
}
