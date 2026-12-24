import { useEffect, useRef } from 'react';

const GAP = 16;
const PAD = 8;

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = () => window.innerWidth <= 800;

/** The step's element: in the open form for `form` steps, else on the page. */
export function findTarget(step) {
  if (!step?.target) return null;
  const root = step.form ? document.querySelector('dialog[open]') : document;
  const found = [...(root?.querySelectorAll(step.target) || [])];
  return found.find(item =>
    !item.closest('.tour-panel') && item.getClientRects().length > 0
    && (step.form || !item.closest('dialog'))) || null;
}

/** Put the explanation next to the target, or back in its corner when no side has room. */
function place(panel, rect) {
  // Measured with the class on: without it the panel is pinned to the corner.
  panel.classList.remove('top');
  panel.classList.add('beside');
  const { offsetWidth: width, offsetHeight: height } = panel;
  const maxLeft = window.innerWidth - width - 12;
  const maxTop = window.innerHeight - height - 12;
  const clamp = (value, max) => Math.max(12, Math.min(value, max));

  let spot = null;
  if (rect.right + PAD + GAP <= maxLeft) spot = [rect.right + PAD + GAP, clamp(rect.top, maxTop)];
  else if (rect.bottom + PAD + GAP <= maxTop) spot = [clamp(rect.left, maxLeft), rect.bottom + PAD + GAP];
  else if (rect.top - PAD - GAP - height >= 12) spot = [clamp(rect.left, maxLeft), rect.top - PAD - GAP - height];
  else if (rect.left - PAD - GAP - width >= 12) spot = [rect.left - PAD - GAP - width, clamp(rect.top, maxTop)];
  if (!spot) return dock(panel);

  panel.style.left = spot[0] + 'px';
  panel.style.top = spot[1] + 'px';
}

/** The panel's normal place: the bottom right corner. */
function dock(panel) {
  panel.classList.remove('beside', 'top');
  panel.style.left = panel.style.top = '';
}

/** The lit area: the target, or only its top part when it would leave no room for the text. */
function litArea(target, panel) {
  const rect = target.getBoundingClientRect();
  const room = window.innerHeight - (small() ? 24 : panel.offsetHeight + PAD + GAP + 12) - PAD;
  const wide = rect.right + PAD + GAP + panel.offsetWidth > window.innerWidth - 12;
  if (!small() && wide && rect.height > 200 && rect.bottom > room) {
    const height = Math.max(160, room - Math.max(rect.top, 0));
    return new DOMRect(rect.left, rect.top, rect.width, Math.min(rect.height, height));
  }
  return rect;
}

/**
 * Darkens the page except for the step's element and moves a pointer to it.
 * Nothing here takes clicks: the page underneath stays usable, and the pointer
 * only shows where to press.
 *
 * The element is looked up on every frame, because pages render after their
 * requests finish and re-render after a save. Positions are written straight to
 * the DOM, so React does not re-render while scrolling.
 */
export default function Spotlight({ step, panel, onFound }) {
  const light = useRef(null);
  const pointer = useRef(null);

  useEffect(() => {
    let frame;
    let target = null;
    let reported;
    let settle = 0;
    const started = performance.now();

    const draw = now => {
      frame = requestAnimationFrame(draw);
      const next = findTarget(step);

      // Give the page a moment to load before saying that the element is missing.
      const found = next ? true : now - started > 1500 ? false : undefined;
      if (found !== undefined && found !== reported) {
        reported = found;
        onFound(found);
      }

      if (next && next !== target) {
        // Glide only when moving to another element; follow scrolling without delay.
        settle = now + 480;
        const tall = next.getBoundingClientRect().height > window.innerHeight * 0.5;
        next.scrollIntoView({
          block: small() || tall ? 'start' : 'center',
          behavior: reducedMotion() ? 'auto' : 'smooth',
        });
      }
      target = next;

      const box = panel.current;
      light.current.classList.toggle('on', !!target);
      pointer.current.classList.toggle('on', !!target && !!step.tap);
      if (!target) {
        if (box) dock(box);
        return;
      }

      const gliding = String(now < settle);
      light.current.dataset.glide = gliding;
      pointer.current.dataset.glide = gliding;

      const rect = box ? litArea(target, box) : target.getBoundingClientRect();
      Object.assign(light.current.style, {
        left: rect.left - PAD + 'px',
        top: rect.top - PAD + 'px',
        width: rect.width + PAD * 2 + 'px',
        height: rect.height + PAD * 2 + 'px',
      });
      pointer.current.style.transform =
        `translate(${rect.left + Math.min(rect.width / 2, 120)}px, ${rect.top + rect.height / 2}px)`;
      if (!box) return;
      if (small()) {
        // No room beside it on a phone: use the edge that is further from the element.
        dock(box);
        box.classList.toggle('top', rect.top + rect.height / 2 > window.innerHeight * 0.45);
      } else place(box, rect);
    };

    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [step, panel, onFound]);

  return (
    <>
      <div ref={light} className="tour-light" aria-hidden="true" />
      <div ref={pointer} className="tour-pointer" aria-hidden="true">
        <span />
        <svg viewBox="0 0 24 24" width="26" height="26">
          <path d="M5 3l14 8-6 1.6L10 19z" fill="#fff" stroke="#111827" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      </div>
    </>
  );
}
