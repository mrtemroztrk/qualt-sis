import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { canOpen, pathOf } from '../navigation.js';
import { storage } from '../utils/storage.js';
import { text, useLanguage, changeLanguage } from '../i18n/language.js';
import { english, names } from './english.js';
import Spotlight, { findTarget } from './Spotlight.jsx';
import { automationTour, introduction, tours } from './tours.js';
import './tour.css';

const TourContext = createContext(null);
export const useTour = () => useContext(TourContext);

function url(step) {
  return pathOf(step.page) + (step.tool ? '?tool=' + step.tool : '');
}

/** The open form dialog, or null. Checked on every change of the shared <dialog>. */
function useOpenDialog(active) {
  const [dialog, setDialog] = useState(null);
  useEffect(() => {
    if (!active) return;
    const check = () => setDialog(document.querySelector('dialog[open]'));
    check();
    const observer = new MutationObserver(check);
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['open'] });
    return () => observer.disconnect();
  }, [active]);
  return active ? dialog : null;
}

export default function TourProvider({ children }) {
  const lang = useLanguage();
  const { user, is } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const seenKey = 'qualt-tour-v1-' + user.id + '-' + user.role;
  const options = useMemo(() => ({
    intro: { title: 'Başlangıç turu', steps: introduction(user.role) },
    ...Object.fromEntries(Object.entries(tours)
      .filter(([, tour]) => tour.roles.includes(user.role))
      .map(([id, tour]) => [id, {
        ...tour, steps: tour.steps.filter(item => !item.roles || item.roles.includes(user.role)),
      }])),
    automations: { title: 'Otomasyon Merkezi turu', steps: automationTour(user.role) },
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
  const dialog = useOpenDialog(active);
  const [found, setFound] = useState(null);
  const onFound = useCallback(value => setFound(value), []);
  // A form that is not part of this step (a confirmation, a result) is left alone.
  const covered = !!dialog && !step?.form;
  const shown = active && !compact && !away && !covered;
  const missing = found === false && !!step?.missing;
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
    setFound(null);
    resume();
    if (url(next) !== location.pathname + location.search) navigate(url(next), { replace: true });
  }

  useEffect(() => {
    const reset = () => storage(savedKey, null);
    window.addEventListener('qualt:logout', reset);
    return () => window.removeEventListener('qualt:logout', reset);
  }, [savedKey]);

  // Steps inside a form can only be shown while that form is open, so Next and Back pass over them.
  const beside = direction => {
    let index = position.index + direction;
    while (tour.steps[index]?.form && !dialog) index += direction;
    return index;
  };
  const last = active && beside(1) >= tour.steps.length;
  // Leaving the form's last step needs the form closed first; the user decides whether to save.
  const waiting = active && !!step.form && !!dialog && !tour.steps[position.index + 1]?.form;
  const forward = () => {
    if (waiting) return;
    if (last) close();
    else go(position.id, beside(1));
  };
  const back = () => {
    if (covered || (step.form && !tour.steps[position.index - 1]?.form)) return;
    go(position.id, Math.max(0, beside(-1)));
  };
  const steps = useRef({});
  steps.current = { step, position, forward, tour };

  useEffect(() => {
    if (!step) return;
    storage(seenKey, 'seen');
    storage(savedKey, JSON.stringify({ ...position, compact }));
    // In a form the cursor belongs in the field, not on the tour.
    if (!compact && !away && !step.form) panel.current?.focus({ preventScroll: true });
  }, [step, position, away, compact, seenKey, savedKey]);

  // "Try it" steps move on when the user presses the highlighted control.
  useEffect(() => {
    if (!shown || !step.tryIt) return;
    const onClick = event => {
      const target = findTarget(step);
      if (!target?.contains(event.target)) return;
      const { position: now } = steps.current;
      // Let the page handle the click first.
      setTimeout(() => {
        const current = steps.current;
        if (current.position?.id !== now.id || current.position?.index !== now.index) return;
        if (current.tour.steps[now.index + 1]) go(now.id, now.index + 1);
      }, 0);
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  });

  // Saving or cancelling the form continues with the first step after it.
  const wasOpen = useRef(false);
  useEffect(() => {
    const closed = wasOpen.current && !dialog;
    wasOpen.current = !!dialog;
    if (closed && step?.form && !compact) forward();
  }, [dialog]); // eslint-disable-line react-hooks/exhaustive-deps

  // Bring the highlighted field into focus, so the user can type right away.
  useEffect(() => {
    if (!step?.form || !dialog || compact) return;
    const target = findTarget(step);
    target?.querySelector('input:not([type=checkbox]), select, textarea')?.focus({ preventScroll: true });
  }, [step, dialog, compact]);

  useEffect(() => {
    if (!active) return;
    const onKey = event => {
      if (event.defaultPrevented || event.repeat || event.isComposing || event.altKey ||
          event.ctrlKey || event.metaKey || event.shiftKey || covered ||
          event.target.closest('input, textarea, select, [contenteditable], [role="slider"]')) return;
      // In a form, Escape closes the form (and the tour continues after it).
      if (event.key === 'Escape' && dialog) return;
      if (event.key === 'Escape') close();
      else if (!compact && event.key === 'ArrowRight') forward();
      else if (!compact && event.key === 'ArrowLeft') back();
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const view = active && <>
    {shown && <Spotlight step={step} panel={panel} onFound={onFound} />}
    <section id="tour-panel" ref={panel} lang={lang} tabIndex={-1}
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
          <p>{missing ? copy?.[2] || step.missing : copy?.[1] || step.text}</p>
          {waiting
            ? <p className="tour-hint">{text('Save or cancel the form to continue.', 'Devam etmek için formu kaydet veya vazgeç.')}</p>
            : step.tryIt && found && <p className="tour-hint">{text('Try it: press the highlighted button.', 'Sen dene: aydınlatılan yere bas.')}</p>}
          {away && <button className="tour-return" onClick={() => go(position.id, position.index)}>
            ↩ {text('Return to step', 'Adıma dön')}
          </button>}
        </div>
        <div className="tour-actions">
          <button type="button" disabled={!position.index || (step.form && !tour.steps[position.index - 1]?.form)} onClick={back} aria-keyshortcuts="ArrowLeft">← {text('Back', 'Geri')}</button>
          <button type="button" className="primary" disabled={waiting} onClick={forward} aria-keyshortcuts="ArrowRight">
            {last ? text('Finish ✓', 'Bitir ✓') : text('Next →', 'İleri →')}
          </button>
        </div>
      </>}
    </section>
  </>;

  // A modal form covers the page and blocks everything outside it, so during a form
  // step the tour is drawn inside the form's own layer.
  return <TourContext.Provider value={{ active, options, start: (id = 'intro') => go(id, 0) }}>
    {children}
    {view && createPortal(view, step.form && dialog ? dialog : document.body)}
  </TourContext.Provider>;
}
