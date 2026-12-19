import { names } from '../../tours/english.js';
import { t, useLanguage } from '../../i18n/language.js';
import { useEffect, useRef, useState } from 'react';
import { request } from '../../api/client.js';
import { useTour } from '../../tours/TourProvider.jsx';

// The model can take a while on the first message (it loads into memory).
const TIMEOUT_MS = 120000;
const HISTORY_TURNS = 10;
const WELCOME = 'Hi! Ask me about your courses, schedule, grades or announcements.';

/** Floating chat button (bottom-right) that opens a small assistant panel. */
export default function AssistantWidget() {
  const language = useLanguage();
  const tour = useTour();
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const listRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [turns, busy, open]);

  const send = async event => {
    event.preventDefault();
    const message = text.trim();
    if (!message || busy) return;

    const history = turns.slice(-HISTORY_TURNS).map(({ role, content }) => ({ role, content }));
    setTurns([...turns, { role: 'user', content: message }]);
    setText('');
    setError('');
    setBusy(true);

    try {
      const data = await request(
        '/api/assistant/chat/', 'POST', { message, history }, true, true, TIMEOUT_MS
      );
      setTurns(current => [...current, { role: 'assistant', content: data.reply, tour: data.tour }]);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  };

  // Enter sends, Shift+Enter adds a new line.
  const onKeyDown = event => {
    if (event.key === 'Enter' && !event.shiftKey) send(event);
  };

  if (tour.active) return null;
  return (
    <div className="assistant">
      {open && (
        <section className="assistant-panel" id="assistant-panel" aria-label={t("Assistant")}>
          <div className="assistant-head">
            <strong>{t("Assistant")}</strong>
            <button
              type="button"
              className="assistant-close"
              aria-label={t("Close assistant")}
              onClick={() => setOpen(false)}
            >
              ×
            </button>
          </div>

          <div className="assistant-messages" ref={listRef} aria-live="polite">
            <p className="assistant-msg from-assistant">{t(WELCOME)}</p>
            {turns.map((turn, index) => (
              <div key={index} className={'assistant-msg from-' + turn.role}>
                {turn.content}
                {Object.hasOwn(tour.options, turn.tour) && <button type="button" onClick={() => {
                  setOpen(false);
                  tour.start(turn.tour);
                }}>{language === 'en' ? names[turn.tour] : tour.options[turn.tour].title} →</button>}
              </div>
            ))}
            {busy && <p className="assistant-msg from-assistant muted">{t("Thinking…")}</p>}
            {error && <p className="assistant-error" role="alert">{t(error)}</p>}
          </div>

          <form className="assistant-form" onSubmit={send}>
            <textarea
              ref={inputRef}
              rows={2}
              value={text}
              maxLength={2000}
              placeholder={t("Type a message…")}
              aria-label={t("Message")}
              onChange={event => setText(event.target.value)}
              onKeyDown={onKeyDown}
            />
            <button type="submit" className="primary" disabled={busy || !text.trim()}>{t("Send")}</button>
          </form>
        </section>
      )}

      <button
        type="button"
        className="assistant-toggle"
        aria-label={open ? t('Close assistant') : t('Open assistant')}
        aria-expanded={String(open)}
        aria-controls="assistant-panel"
        onClick={() => setOpen(!open)}
      >
        {open ? '×' : (
          <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
            <path
              fill="currentColor"
              d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm3 6.5a1.5 1.5 0 1 0 0 .01Zm5 0a1.5 1.5 0 1 0 0 .01Zm5 0a1.5 1.5 0 1 0 0 .01Z"
            />
          </svg>
        )}
      </button>
    </div>
  );
}
