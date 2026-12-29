/* The window over the app in which a paper is read: the complaint (Intake.jsx) and the intake form (form/Form.jsx). */
import { render } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { X } from 'lucide-preact';
import { keepAwake } from '../platform.js';
import { IssueButton } from '../issue/Issue.jsx';
import { land } from './land.js';
import './intake.css';

export const MOVED =
  'The open case changed in another window. Look again at where this goes on this page, then confirm it once more.';
/* What is being done, over everything but the head. say: the words. at and of: how far it is. */
export function Busy({ say, at, of, onStop }) {
  const stop = useRef();
  /* What lies under this cannot be used meanwhile, so the focus comes here and goes back afterwards. */
  useLayoutEffect(() => {
    const from = document.activeElement;
    stop.current.focus({ preventScroll: true });
    return () =>
      setTimeout(() => {
        const free = () => document.activeElement === document.body || !!document.activeElement?.matches('dialog');
        if (!free()) return;
        if (from?.isConnected && !from.disabled && from.closest('dialog.ci-dialog'))
          return from.focus({ preventScroll: true });
        /* The step that opens meanwhile may have put the focus where it belongs. */
        setTimeout(() => free() && land('.ci-foot .btn:not(:disabled)', '#ci-title'), 20);
      });
  }, []);
  return (
    <div class="ci-busy">
      <div class="ci-busy-box">
        <p role="status">{say}</p>
        <progress max={of || 1} value={at} />
        <p class="foot out">It all happens on this device. You can use the paper meanwhile, but keep the app open.</p>
        <button type="button" class="btn quiet full" ref={stop} onClick={onStop}>
          Stop
        </button>
      </div>
    </div>
  );
}
/* title, steps: [[key, name]], phase: the key of the step that is open.
   holds(): whether closing would lose something. inner.current: what Escape and Back do before they mean the whole window. */
export function Frame({
  title,
  steps,
  phase,
  busy,
  files,
  error,
  holds,
  lose,
  close,
  inner,
  onStop,
  over,
  still,
  children,
}) {
  const [sure, setSure] = useState(false),
    head = useRef();
  /* The device must not fall asleep in the middle of a read, or while the reader comes over. */
  const wake = !!busy || !!files;
  useEffect(() => {
    if (!wake) return;
    keepAwake(true);
    return () => keepAwake(false);
  }, [wake]);
  const first = useRef(true),
    all = useRef();
  useEffect(() => {
    if (first.current) return void (first.current = false);
    /* On a small screen each step begins at its top, not where the last one was left. */
    all.current.scrollTop = 0;
    if (phase !== still) head.current?.focus();
  }, [phase]);
  const leave = () => (holds() ? setSure(true) : close()),
    stay = () => {
      setSure(false);
      land('.ci-top [aria-label="Close"]');
    };
  /* Escape and the phone's own Back take back one step: a question is answered with Stay, a read stops, the camera or the edges of a photo close. Only then do they mean the whole window. */
  useLayoutEffect(() => {
    close.ask = () => (sure ? stay() : busy ? onStop() : inner.current ? inner.current() : leave());
  });
  useLayoutEffect(() => {
    if (sure) land('.ci-sure .btn');
  }, [sure]);
  const at = steps.findIndex(s => s[0] === phase);
  return (
    <>
      <header class="ci-top">
        <div>
          <h2 id="ci-title" ref={head} tabIndex={-1}>
            {title}
          </h2>
          <ol class="ci-steps" aria-label="Steps">
            {steps.map(([k, t], i) => (
              <li key={k} class={i < at ? 'done' : ''} aria-current={i === at ? 'step' : undefined}>
                {t}
              </li>
            ))}
          </ol>
        </div>
        <IssueButton where={title + ', ' + steps[at][1]} />
        <button type="button" class="round" aria-label="Close" onClick={leave}>
          <X size={20} aria-hidden="true" />
        </button>
      </header>
      {sure && (
        <div class="ci-sure" role="alertdialog" aria-label="Close without adding">
          <p>{lose}</p>
          <div class="pair">
            <button type="button" class="btn quiet" onClick={stay}>
              Stay
            </button>
            <button type="button" class="btn" onClick={() => close()}>
              Close
            </button>
          </div>
        </div>
      )}
      <div class="ci-main">
        <div class="ci-in" inert={!!busy} ref={all}>
          {error && (
            <p class="notice stop ci-error" role="alert">
              {error}
            </p>
          )}
          {children}
        </div>
        {busy && over}
      </div>
    </>
  );
}
/* make({ paint, close, listen }) gives { view, job }. end(hidden): what else ends with the window. hidden: the phone put the app away. */
export function openWindow(make, end = () => {}) {
  if (document.querySelector('dialog.ci-dialog')) return;
  /* Safari gives a tapped button no focus, so there the pressed one is remembered (main.jsx). */
  const from = document.activeElement === document.body ? window.__pressed : document.activeElement,
    modal = document.createElement('dialog'),
    outer = window.__closeSheet;
  let draw = () => {},
    done = false;
  modal.className = 'ci-dialog';
  modal.setAttribute('aria-labelledby', 'ci-title');
  document.body.append(modal);
  /* A second Back in the browser, a reload or a closed tab would end the window without a question, so the browser asks its own. */
  const warn = e => {
    if (!job.any()) return;
    e.preventDefault();
    e.returnValue = true;
  };
  const close = e => {
    if (done) return;
    done = true;
    window.__closeSheet = outer;
    removeEventListener('pagehide', close);
    removeEventListener('beforeunload', warn);
    job.close();
    end(e?.type === 'pagehide');
    render(null, modal);
    modal.close();
    modal.remove();
    /* After the charges went in, another case is on the screen, and the button that opened this is gone or stands at its end. So the new case is shown from its heading on. */
    setTimeout(() => {
      const back = !e?.added && from?.isConnected && from.getClientRects().length,
        to = back ? from : document.querySelector('.screen h1');
      if (e?.added) (to?.closest('.pane') || document.scrollingElement).scrollTo({ top: 0, behavior: 'instant' });
      to?.focus({ preventScroll: true });
    });
  };
  const { view, job } = make({ paint: () => draw(), close, listen: f => (draw = f) });
  const ask = () => (close.ask || close)();
  modal.addEventListener('cancel', e => {
    if (e.target !== modal) return;
    e.preventDefault();
    ask();
  });
  /* Chromium closes a window by itself when Escape or Back comes a second time without a tap in between. What was read is still there, so the window comes back with it. */
  modal.addEventListener('close', e => {
    if (done || e.target !== modal) return;
    modal.showModal();
    land('.ci-sure .btn', '.ci-busy .btn', '#ci-title');
  });
  addEventListener('pagehide', close);
  addEventListener('beforeunload', warn);
  window.__closeSheet = ask;
  render(view, modal);
  modal.showModal();
}
