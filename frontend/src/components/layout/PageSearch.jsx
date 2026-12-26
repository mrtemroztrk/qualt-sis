import { useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { menuGroups, PAGES, canOpen } from '../../navigation.js';
import { searchPages } from '../../utils/pageSearch.js';
import { t, text, useLanguage } from '../../i18n/language.js';
import Icon from './Icon.jsx';
import './page-search.css';

export default function PageSearch() {
  useLanguage();
  const { is } = useAuth();
  const navigate = useNavigate();
  const dialog = useRef(null);
  const input = useRef(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [opened, setOpened] = useState(false);
  const id = useId();
  const pages = menuGroups(is).flatMap(group => group.items
    .filter(key => canOpen(key, is))
    .map(key => ({ id: key, ...PAGES[key], group: t(group.label),
      originalLabel: PAGES[key].label, label: t(PAGES[key].label) })));
  const results = searchPages(pages, query);
  const selected = Math.min(active, Math.max(0, results.length - 1));

  function open() {
    if (document.querySelector('dialog[open]')) return;
    setQuery('');
    setActive(0);
    setOpened(true);
  }

  function close() {
    dialog.current?.close();
    setOpened(false);
  }

  function choose(page) {
    if (!page) return;
    close();
    navigate(page.path);
  }

  useEffect(() => {
    const element = dialog.current;
    if (opened && !element.open) {
      element.showModal();
      input.current?.focus();
    }
    return () => { if (element.open) element.close(); };
  }, [opened]);

  useEffect(() => {
    const shortcut = event => {
      if (event.repeat || event.isComposing || event.altKey ||
          !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return;
      if (dialog.current?.open) {
        event.preventDefault();
        input.current?.focus();
        return;
      }
      if (document.querySelector('dialog[open]')) return;
      event.preventDefault();
      open();
    };
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);

  useEffect(() => {
    if (opened) document.getElementById(`${id}-option-${selected}`)?.scrollIntoView({ block: 'nearest' });
  }, [selected, opened, id]);

  return <>
    <button type="button" className="page-search-trigger" onClick={open}
      aria-label={text('Search pages', 'Sayfa ara')} aria-haspopup="dialog" aria-keyshortcuts="Control+k Meta+k">
      <Icon name="search" size={17} />
      <span>{text('Search pages…', 'Sayfa ara…')}</span><kbd>Ctrl K</kbd>
    </button>
    <dialog ref={dialog} className="page-search" aria-labelledby={`${id}-title`}
      onCancel={() => setOpened(false)} onClose={() => setOpened(false)}
      onClick={event => {
        if (event.target !== dialog.current) return;
        const rect = dialog.current.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close();
      }}>
      <div className="page-search-heading">
        <h2 id={`${id}-title`}>{text('Where would you like to go?', 'Nereye gitmek istersin?')}</h2>
        <button type="button" onClick={close} aria-label={text('Close search', 'Aramayı kapat')}><Icon name="close" size={18} /></button>
      </div>
      <div className="page-search-input">
        <Icon name="search" size={20} />
        <input ref={input} type="text" role="combobox" autoComplete="off"
          aria-label={text('Search pages', 'Sayfa ara')} placeholder={text('Try schedule, grades, library…', 'Ders programı, notlar, kütüphane…')}
          aria-autocomplete="list" aria-controls={`${id}-results`} aria-expanded={opened}
          aria-activedescendant={results.length ? `${id}-option-${selected}` : undefined}
          value={query} onChange={event => { setQuery(event.target.value); setActive(0); }}
          onKeyDown={event => {
            if (event.isComposing) return;
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault();
              setActive(results.length ? (selected + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length : 0);
            } else if (event.key === 'Enter') {
              event.preventDefault();
              choose(results[selected]);
            }
          }} />
      </div>
      <div className="page-search-results" role="listbox" id={`${id}-results`} aria-label={text('Pages', 'Sayfalar')}>
        {results.map((page, index) => <button type="button" key={page.id} id={`${id}-option-${index}`}
          role="option" aria-selected={selected === index} tabIndex={-1}
          onMouseEnter={() => setActive(index)} onClick={() => choose(page)}>
          <span className="page-search-icon"><Icon name={page.id} /></span>
          <span><strong>{page.label}</strong><small>{page.group}</small></span>
          <Icon name="chevron" size={16} />
        </button>)}
      </div>
      {!results.length && <p className="page-search-empty" role="status">{text('No pages found. Try another word.', 'Sayfa bulunamadı. Başka bir sözcük dene.')}</p>}
      <div className="page-search-footer"><span><kbd>↑</kbd> <kbd>↓</kbd> {text('Navigate', 'Gezin')}</span>
        <span><kbd>Enter</kbd> {text('Open', 'Aç')}</span><span><kbd>Esc</kbd> {text('Close', 'Kapat')}</span>
      </div>
    </dialog>
  </>;
}
