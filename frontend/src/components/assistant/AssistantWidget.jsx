import { useEffect, useRef, useState } from 'react';
import { request } from '../../api/client.js';

// The model can take a while on the first message (it loads into memory).
const TIMEOUT_MS = 120000;
const HISTORY_TURNS = 10;
const WELCOME = 'Hi! Ask me about your courses, schedule, grades or announcements.';

/** Floating chat button (bottom-right) that opens a small assistant panel. */
export default function AssistantWidget() {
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

    const history = turns.slice(-HISTORY_TURNS);
    setTurns([...turns, { role: 'user', content: message }]);
    setText('');
    setError('');
    setBusy(true);

    try {
      const data = await request(
        '/api/assistant/chat/', 'POST', { message, history }, true, true, TIMEOUT_MS
      );
      setTurns(current => [...current, { role: 'assistant', content: data.reply }]);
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

  return (
    <div className="assistant">
      {open && (
        <section className="assistant-panel" id="assistant-panel" aria-label="Assistant">
          <div className="assistant-head">
            <strong>Assistant</strong>
            <button
              type="button"
              className="assistant-close"
              aria-label="Close assistant"
              onClick={() => setOpen(false)}
            >
              ×
            </button>
          </div>

          <div className="assistant-messages" ref={listRef} aria-live="polite">
            <p className="assistant-msg from-assistant">{WELCOME}</p>
            {turns.map((turn, index) => (
              <p key={index} className={'assistant-msg from-' + turn.role}>{turn.content}</p>
            ))}
            {busy && <p className="assistant-msg from-assistant muted">Thinking…</p>}
            {error && <p className="assistant-error" role="alert">{error}</p>}
          </div>

          <form className="assistant-form" onSubmit={send}>
            <textarea
              ref={inputRef}
              rows={2}
              value={text}
              maxLength={2000}
              placeholder="Type a message…"
              aria-label="Message"
              onChange={event => setText(event.target.value)}
              onKeyDown={onKeyDown}
            />
            <button type="submit" className="primary" disabled={busy || !text.trim()}>Send</button>
          </form>
        </section>
      )}

      <button
        type="button"
        className="assistant-toggle"
        aria-label={open ? 'Close assistant' : 'Open assistant'}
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
