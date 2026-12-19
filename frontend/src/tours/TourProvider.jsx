import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { canOpen, pathOf } from '../navigation.js';
import { storage } from '../utils/storage.js';
import { text, useLanguage, changeLanguage } from '../i18n/language.js';
import { english, names } from './english.js';
import { introduction, tours } from './tours.js';
import './tour.css';

const TourContext = createContext(null);
export const useTour = () => useContext(TourContext);

function url(step) {
  return pathOf(step.page) + (step.tool ? '?tool=' + step.tool : '');
}

// Some pages render their controls only after a request completes.
function highlight(step, panel) {
  const main = document.getElementById('content');
  if (!main) return;
  let target;
  const mark = () => {
    const next = (step.target && main.querySelector(step.target)) || main.querySelector('h1');
    if (!next || next === target) return;
    target?.classList.remove('tour-focus');
    target = next;
    target.classList.add('tour-focus');
    const rect = target.getBoundingClientRect();
    const top = window.scrollY + rect.top;
    const space = panel.getBoundingClientRect().top - 20;
    const offset = Math.max(16, Math.min(120, (space - rect.height) / 2));
    window.scrollTo(0, top + rect.height <= space ? 0 : Math.max(0, top - offset));
  };
  mark();
  const observer = new MutationObserver(mark);
  observer.observe(main, { childList: true, subtree: true });
  return () => {
    observer.disconnect();
    target?.classList.remove('tour-focus');
  };
}

export default function TourProvider({ children }) {
  const lang = useLanguage();
  const { user, is } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const seenKey = 'qualt-tour-v1-' + user.id + '-' + user.role;
  const options = useMemo(() => ({
    intro: { title: 'Başlangıç turu', steps: introduction(user.role) },
    ...Object.fromEntries(Object.entries(tours).filter(([, tour]) => tour.roles.includes(user.role))),
  }), [user.role]);
  const savedKey = seenKey + '-position';
  const [position, setPosition] = useState(() => {
    try {
      const saved = JSON.parse(storage(savedKey));
      if (options[saved?.id]?.steps?.[saved.index]) return saved;
    } catch { /* Ignore a damaged local preference. */ }
    return storage(seenKey) ? null : { id: 'intro', index: 0 };
  });
  const [compact, setCompact] = useState(!!position?.compact);
  const panel = useRef(null);
  const tour = options[position?.id];
  const step = tour?.steps[position.index];
  const active = !!step;
  const away = active && url(step) !== location.pathname + location.search;
  const copy = active && lang === 'en' ? english[step.title] : null;
  const resume = () => setCompact(false);

  function close() {
    storage(seenKey, 'seen');
    storage(savedKey, null);
    setPosition(null);
    if (panel.current?.contains(document.activeElement)) {
      document.querySelector('.tour-launch')?.focus({ preventScroll: true });
    }
  }

  function go(id, index) {
    const next = options[id]?.steps?.[index];
    if (!next || !canOpen(next.page, is)) return;
    storage(seenKey, 'seen');
    setPosition({ id, index });
    resume();
    if (url(next) !== location.pathname + location.search) navigate(url(next), { replace: true });
  }

  useEffect(() => {
    const reset = () => storage(savedKey, null);
    window.addEventListener('qualt:logout', reset);
    return () => window.removeEventListener('qualt:logout', reset);
  }, [savedKey]);

  const last = active && position.index === tour.steps.length - 1;
  const forward = () => last ? close() : go(position.id, position.index + 1);
  const back = () => go(position.id, position.index - 1);

  useEffect(() => {
    if (!step) return;
    storage(seenKey, 'seen');
    storage(savedKey, JSON.stringify({ ...position, compact }));
    if (compact || away) return;
    panel.current?.focus({ preventScroll: true });
    return highlight(step, panel.current);
  }, [step, position, away, compact, seenKey, savedKey]);

  useEffect(() => {
    if (!active) return;
    const onKey = event => {
      if (event.defaultPrevented || event.repeat || event.isComposing || event.altKey ||
          event.ctrlKey || event.metaKey || event.shiftKey || document.querySelector('dialog[open]') ||
          event.target.closest('input, textarea, select, [contenteditable], [role="slider"]')) return;
      if (event.key === 'Escape') close();
      else if (!compact && event.key === 'ArrowRight') forward();
      else if (!compact && event.key === 'ArrowLeft') back();
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return <TourContext.Provider value={{ active, options, start: (id = 'intro') => go(id, 0) }}>
    {children}
    {active && <section id="tour-panel" ref={panel} lang={lang} tabIndex={-1}
      aria-label={text('Guided tour', 'Kullanım turu')} className={'tour-panel' + (compact ? ' compact' : '')}>
      <div className="tour-bar">
        {compact
          ? <button onClick={resume}>{text('Resume', 'Tura dön')} · {position.index + 1}/{tour.steps.length}</button>
          : <>
            <select aria-label={text('Choose a tour', 'Tur seç')} value={position.id} onChange={e => go(e.target.value, 0)}>
              {Object.entries(options).map(([id, item]) => <option key={id} value={id}>{text(names[id], item.title)}</option>)}
            </select>
            <button onClick={changeLanguage} className="tour-language" aria-label={text('Türkçe', 'English')} title={text('Türkçe', 'English')}>{text('🇬🇧', '🇹🇷')}</button>
            <button aria-label={text('Minimize tour', 'Turu küçült')} title={text('Minimize', 'Küçült')} onClick={() => setCompact(true)}>−</button>
          </>}
        <button aria-label={text('Close tour', 'Turu kapat')} title={text('Close (Esc)', 'Kapat (Esc)')} onClick={close}>×</button>
      </div>
      {!compact && <>
        <div className="tour-track" aria-hidden="true">
          <span style={{ width: (position.index + 1) / tour.steps.length * 100 + '%' }} />
        </div>
        <div aria-live="polite" aria-atomic="true">
          <div className="tour-count">{text('STEP', 'ADIM')} {position.index + 1} / {tour.steps.length}</div>
          <h2>{copy?.[0] || step.title}</h2>
          <p>{copy?.[1] || step.text}</p>
          {away && <button className="tour-return" onClick={() => go(position.id, position.index)}>
            ↩ {text('Return to step', 'Adıma dön')}
          </button>}
        </div>
        <div className="tour-actions">
          <button disabled={!position.index} onClick={back} aria-keyshortcuts="ArrowLeft">← {text('Back', 'Geri')}</button>
          <button className="primary" onClick={forward} aria-keyshortcuts="ArrowRight">
            {last ? text('Finish ✓', 'Bitir ✓') : text('Next →', 'İleri →')}
          </button>
        </div>
      </>}
    </section>}
  </TourContext.Provider>;
}
