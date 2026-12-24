import { names } from '../../tours/english.js';
import { t, useLanguage } from '../../i18n/language.js';
import { useEffect, useRef, useState } from 'react';
import { request } from '../../api/client.js';
import { useTour } from '../../tours/TourProvider.jsx';
import Icon from '../layout/Icon.jsx';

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
        '/api/assistant/chat/', 'POST', { message, history, language }, true, true, TIMEOUT_MS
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
            <span className="assistant-avatar" aria-hidden="true"><Icon name="sparkle" size={18} /></span>
            <div className="assistant-title">
              <strong>{t("Assistant")}</strong>
              <small>{busy ? t("Thinking…") : t("AI assistant")}</small>
            </div>
            <button
              type="button"
              className="assistant-close"
              aria-label={t("Close assistant")}
              title={t("Close assistant")}
              onClick={() => setOpen(false)}
            >
              <Icon name="close" size={18} />
            </button>
          </div>

          <div className="assistant-messages" ref={listRef} aria-live="polite">
            <p className="assistant-msg from-assistant">{t(WELCOME)}</p>
            {turns.map((turn, index) => (
              <div key={index} className={'assistant-msg from-' + turn.role}>
                {turn.content}
                {Object.hasOwn(tour.options, turn.tour) && <button type="button" className="assistant-tour" onClick={() => {
                  setOpen(false);
                  tour.start(turn.tour);
                }}>{language === 'en' ? names[turn.tour] : tour.options[turn.tour].title} →</button>}
              </div>
            ))}
            {busy && (
              <p className="assistant-msg from-assistant assistant-typing">
                <span /><span /><span />
                <span className="sr-only">{t("Thinking…")}</span>
              </p>
            )}
            {error && <p className="assistant-error" role="alert">{t(error)}</p>}
          </div>

          <form className="assistant-form" onSubmit={send}>
            <textarea
              ref={inputRef}
              rows={1}
              value={text}
              maxLength={2000}
              placeholder={t("Type a message…")}
              aria-label={t("Message")}
              onChange={event => setText(event.target.value)}
              onKeyDown={onKeyDown}
            />
            <button
              type="submit"
              className="assistant-send"
              disabled={busy || !text.trim()}
              aria-label={t("Send")}
              title={t("Send")}
            >
              <Icon name="send" size={18} />
            </button>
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
        {open ? <Icon name="down" size={24} /> : <Icon name="sparkle" size={24} />}
      </button>
    </div>
  );
}
