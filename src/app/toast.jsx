/* A message about what was just done, with its Undo. It never lies over the control that was pressed or the one after it, and while it stands the page ends above it, so nothing at the end of a page is out of reach. */
import { flushSync } from 'preact/compat';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { RotateCcw } from 'lucide-preact';
import { clearToast } from './store.js';
import { tell } from './voice.jsx';
import { bring, marked } from './platform.js';

const FOCUS =
  'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary';
const seen = e => e.getClientRects().length > 0 && !e.closest('[inert]');
/* What was pressed, or what stands in for it once it is gone, and the next control in the order of the page. On the page of a charge the range too, which a new score has just changed. */
function near() {
  const page = document.querySelector('.court .page:not([inert])') || document.querySelector('.app .behind'),
    all = page ? [...page.querySelectorAll(FOCUS)].filter(e => seen(e) && !e.closest('.tabs')) : [],
    a = document.activeElement,
    at = Math.max(all.indexOf(a), a === document.body || !all.includes(a) ? all.indexOf(window.__pressed) : -1);
  return [
    ...(at < 0 ? [] : all.slice(at, at + 2)),
    ...(page ? [...page.querySelectorAll('.detail .hero .big')].filter(seen) : []),
  ];
}
const over = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/* The app has moved the page after the message came up, so the message looks for its place once more when the page rests. Nothing does this when a finger moves the page. */
let look = null;
export function placeAgain() {
  const box = () => document.querySelector('.pane.main') || document.scrollingElement;
  let y = box().scrollTop,
    still = 0,
    left = 90;
  const wait = () => {
    const now = box().scrollTop;
    still = now === y ? still + 1 : 0;
    y = now;
    if (still < 3 && left--) requestAnimationFrame(wait);
    else look?.();
  };
  requestAnimationFrame(wait);
}
/* side: there is room for the message in the column of the tabs, where it covers nothing. */
export function Toast({ toast, side }) {
  const box = useRef(),
    from = useRef();
  useLayoutEffect(() => {
    if (toast) tell(toast.text);
  }, [toast]);
  useLayoutEffect(() => {
    const root = document.documentElement.style,
      { classList, firstElementChild: el } = box.current;
    classList.remove('top');
    if (!el) return;
    /* Asked again when the focus moves: a sheet that closes gives it back to the control that opened it, and a keyboard takes it to the next one. Never while a control is being tapped, because a page that moves under the finger loses the tap. */
    let tapped = false;
    const press = () => {
      tapped = true;
      setTimeout(() => {
        tapped = false;
      });
    };
    const fit = () => {
      const a = document.activeElement;
      if (tapped || box.current.contains(a)) return;
      from.current = a;
      if (side) return;
      const list = near(),
        // the drawing in the box starts a little lower and moves up, so the box is measured
        hides = () => list.some(e => over(box.current.getBoundingClientRect(), e.getBoundingClientRect()));
      classList.remove('top');
      if (hides()) classList.add('top');
      /* In large type neither place may be free. Then the page moves instead. */
      if (hides()) {
        classList.remove('top');
        for (const e of list.reverse()) bring(e, 'nearest', 'instant');
      }
    };
    /* Safari moves the page to the control with the focus by a timer that starts after it has told of the focus, so the look is repeated behind that timer. */
    let on = true;
    const again = () => on && box.current && fit(),
      moved = () => {
        fit();
        if (!tapped) setTimeout(() => requestAnimationFrame(again));
      };
    if (!side) root.setProperty('--dock', el.offsetHeight + 12 + 'px');
    fit();
    look = again;
    addEventListener('mousedown', press, true);
    addEventListener('focusin', moved);
    return () => {
      on = false;
      look = null;
      removeEventListener('mousedown', press, true);
      removeEventListener('focusin', moved);
      root.removeProperty('--dock');
    };
  }, [toast, side]);
  return (
    <div class={'toast-box' + (side ? ' side' : '')} ref={box}>
      {toast && (
        <div class="toast">
          {/* With no button beside it the text stands by itself, as WebKit adds a line after an element here. */}
          {toast.undo ? <span>{toast.text}</span> : toast.text}
          {toast.undo && (
            <button
              type="button"
              onClick={() => {
                const u = toast.undo;
                flushSync(() => {
                  clearToast();
                  u();
                });
                /* The button is gone, so the focus goes back to where it was. A row that Undo put in another place of the page is looked for there and brought into view. Last comes the heading of what is there now. */
                const a = from.current,
                  there = a?.isConnected && a !== document.body,
                  moved = !there && a?.dataset.id && document.querySelector(`[data-id="${CSS.escape(a.dataset.id)}"]`);
                if (moved) bring(moved, 'nearest', 'instant');
                (there ? marked(a) : moved || document.querySelector('main h1, .screen h1'))?.focus({
                  preventScroll: true,
                });
                tell('Undone');
              }}
            >
              <RotateCcw size={16} aria-hidden="true" /> Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}
