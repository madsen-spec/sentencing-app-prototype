import { render } from 'preact';
import { useEffect, useErrorBoundary, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Search, FolderClosed, Grid3x3, BookOpen, RotateCcw } from 'lucide-preact';
import '@fontsource/public-sans/latin-400.css';
import '@fontsource/public-sans/latin-500.css';
import '@fontsource/public-sans/latin-600.css';
import '@fontsource/public-sans/latin-700.css';
import './styles.css';
import { useStore, set, boot, clearToast, newCase, state, whatIs } from './store.js';
import { Charges } from './screens/Charges.jsx';
import { Detail } from './screens/Detail.jsx';
import { Case } from './screens/Case.jsx';
import { Matrix } from './screens/Matrix.jsx';
import { Guide } from './screens/Guide.jsx';
import { Court } from './screens/Court.jsx';
import { listOf } from './model.js';
import {
  bring,
  calm,
  clearShared,
  native,
  onBack,
  onTextScale,
  readTextScale,
  ready,
  statusBar,
  systemTextScale,
  tap,
} from './platform.js';

const TABS = [
  ['charges', 'Charges', Search],
  ['case', 'Case', FolderClosed],
  ['matrix', 'Matrix', Grid3x3],
  ['guide', 'Guide', BookOpen],
];
/* A tablet or a desktop, not a phone on its side. The height is the device's, because a keyboard takes half of an iPad's window and must not change the layout under it. */
const WIDE = '(min-width: 900px) and (min-device-width: 500px) and (min-device-height: 500px)';
const EASE = 'cubic-bezier(.2, .85, .25, 1)';
const media = q => {
  const [m, set] = useState(() => matchMedia(q).matches);
  useEffect(() => {
    const l = matchMedia(q),
      f = () => set(l.matches);
    f();
    l.addEventListener('change', f);
    return () => l.removeEventListener('change', f);
  }, [q]);
  return m;
};
/* What stands on top closes first: a sheet, then Court view, then the open charge. */
const closeTop = () => {
  if (window.__closeSheet) window.__closeSheet();
  else if (state.court) set({ court: false });
  else if (live(state.open)) set({ open: null });
  else return false;
  return true;
};
const back = () => {
  if (closeTop()) return true;
  if (state.query && state.tab === 'charges') {
    set({ query: '' });
    return true;
  }
  if (state.tab !== 'charges') {
    set({ tab: 'charges' });
    return true;
  }
  return false;
};
/* Each tab keeps the charge it had open, and every screen the place it was scrolled to. */
const was = {},
  spots = new Map(),
  page = () => document.scrollingElement;
const live = o => !!o && (!o.uid || listOf(state.current).some(c => c.uid === o.uid));

function App() {
  const s = useStore(),
    wide = media(WIDE),
    dark = media('(prefers-color-scheme: dark)'),
    wants = s.settings.theme;
  useEffect(() => {
    const host = document.documentElement;
    if (wants === 'auto') {
      if (host.dataset.own) {
        delete host.dataset.own;
        delete host.dataset.theme;
      }
    } else {
      host.dataset.own = '1';
      host.dataset.theme = wants;
    }
    statusBar(wants === 'dark' || (wants === 'auto' && dark));
  }, [wants, dark]);
  useLayoutEffect(() => {
    const f = () => {
      if (document.hidden) return;
      const n = systemTextScale() * (s.settings.big ? 1.18 : 1);
      document.documentElement.style.fontSize = n === 1 ? '' : n * 100 + '%';
    };
    f();
    document.addEventListener('visibilitychange', f);
    const stop = onTextScale(f);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', f);
    };
  }, [s.settings.big]);
  /* A keyboard on an iPad: slash or Command-F goes straight to the search field, and Escape closes the open charge. */
  useEffect(() => {
    const k = e => {
      if (
        e.key === 'Escape' &&
        state.open &&
        !window.__closeSheet &&
        !state.court &&
        !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)
      )
        set({ open: null });
      if (
        (e.key === '/' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) ||
        (e.key === 'f' && (e.metaKey || e.ctrlKey) && native)
      ) {
        if (window.__closeSheet || state.court) return;
        e.preventDefault();
        set({ tab: 'charges', ...(matchMedia(WIDE).matches ? {} : { open: null }) });
        setTimeout(() => document.querySelector('input[type=search]')?.focus(), 30);
      }
    };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, []);
  /* The keyboard covers half a phone, so the tabs and the large title step aside while it is up. With a hardware keyboard it reports no height, and they stay. */
  useEffect(() => {
    const kb = document.documentElement.classList,
      on = e => kb.toggle('kb', e.keyboardHeight !== 0),
      off = () => kb.remove('kb');
    addEventListener('keyboardWillShow', on);
    addEventListener('keyboardWillHide', off);
    return () => {
      removeEventListener('keyboardWillShow', on);
      removeEventListener('keyboardWillHide', off);
    };
  }, []);
  useEffect(() => onBack(back), []);
  useSwipeBack();
  useBrowserBack();

  const open = live(s.open),
    listTab = s.tab === 'charges' || s.tab === 'case',
    what = open ? whatIs(s.open) : '';
  const list = s.tab === 'matrix' ? 'matrix|' + s.current.id + s.current.updated : s.tab + '|',
    at = useRef({ list: '', detail: '', tab: '', what: '' });
  useEffect(() => {
    const f = e => {
      const el = e.target === document ? page() : e.target,
        k = at.current;
      if (el === page()) spots.set(k.what ? k.detail : k.list, el.scrollTop);
      else if (el.classList?.contains('pane'))
        spots.set(el.classList.contains('main') && k.what ? k.detail : k.list, el.scrollTop);
    };
    addEventListener('scroll', f, { capture: true, passive: true });
    return () => removeEventListener('scroll', f, true);
  }, []);
  useLayoutEffect(() => {
    if (!s.ready) return;
    const old = at.current,
      k = (at.current = { list, detail: s.tab + '|' + what, tab: s.tab, what }),
      main = document.querySelector('.pane.main'),
      side = document.querySelector('.pane.list');
    const move = (el, key) => {
        if (el) el.scrollTo({ top: spots.get(key) || 0, behavior: 'instant' });
      },
      same = old.tab === s.tab,
      fresh = same && what && what !== old.what;
    if (fresh) {
      if (s.open.added) spots.set(k.detail, spots.get(old.detail) || 0);
      else spots.delete(k.detail);
    }
    if (wide) {
      if (!same) move(side, k.list);
      move(main, what ? k.detail : k.list);
    } else move(page(), what ? k.detail : k.list);
    if (s.tab === 'matrix' && !spots.has(list)) bring(document.querySelector('.marked'), 'start', 'instant');
    if (!wide && same && old.what && !what && !calm())
      document.querySelector('main')?.animate(
        [
          { transform: 'translateX(-28px)', opacity: 0 },
          { transform: 'none', opacity: 1 },
        ],
        { duration: 280, easing: EASE },
      );
  }, [what, s.tab, wide, s.ready]);
  /* Screen readers and keyboards follow the eye: to the new heading, and back to the row that opened it. */
  const seen = useRef(null);
  useLayoutEffect(() => {
    const p = seen.current,
      now = (seen.current = { what, tab: s.tab, court: s.court });
    if (!p || !s.ready || now.court || (p.what === what && p.court === now.court) || p.tab !== s.tab) return;
    const row = p.court
      ? document.querySelector('[data-id="court"]')
      : !what
      ? pressed.id && document.querySelector(`[data-id="${CSS.escape(pressed.id)}"]`)
      : s.open.added
      ? document.querySelector('.act.done')
      : null;
    (row || document.querySelector(what ? '.detail h1' : '.screen h1'))?.focus({ preventScroll: true });
  }, [what, s.tab, s.court, s.ready]);

  if (!s.ready) return null;
  const go = t => {
    tap();
    if (s.tab === t) {
      was[t] = null;
      spots.delete(list);
      set({ open: null, ...(t === 'charges' ? { query: '' } : {}) });
      (document.querySelector('.pane.list, .pane.solo') || page()).scrollTo({
        top: 0,
        behavior: calm() ? 'instant' : 'smooth',
      });
      return;
    }
    was[s.tab] = s.open;
    set({ tab: t, open: live(was[t]) ? was[t] : null });
  };
  const n = listOf(s.current).length,
    Main = { charges: Charges, case: Case, matrix: Matrix, guide: Guide }[s.tab],
    shut = () => set({ open: null });
  const nav = (
    <nav class="tabs" aria-label="Main">
      <span class="mark" aria-hidden="true">
        <Mark />
        Colloquy
      </span>
      {TABS.map(([id, label, I]) => (
        <button
          type="button"
          aria-current={s.tab === id ? 'page' : undefined}
          aria-label={id === 'case' && n > 0 ? `Case, ${n} ${n === 1 ? 'charge' : 'charges'}` : undefined}
          onClick={() => go(id)}
        >
          <span class="ti">
            <I size={24} strokeWidth={s.tab === id ? 2.2 : 1.8} aria-hidden="true" />
            {id === 'case' && n > 0 && <em aria-hidden="true">{n}</em>}
          </span>
          {label}
        </button>
      ))}
    </nav>
  );
  return (
    <div
      class={'app ' + (wide ? 'wide' : 'narrow') + (listTab ? ' split' : '')}
      onClickCapture={e => {
        const b = e.target.closest('button, a, input, select');
        if (b) {
          window.__pressed = b;
          if (b.dataset.id) pressed.id = b.dataset.id;
        }
      }}
    >
      {__WEB_TEST__ && <TestLine />}
      <div class="behind" inert={s.court}>
        {nav}
        {wide ? (
          <>
            {listTab && (s.tab === 'charges' || open) ? (
              <>
                <div class="pane list" key={'l' + s.tab}>
                  <Main />
                </div>
                <main class="pane main" key={'m' + s.tab}>
                  {open ? <Detail split onBack={s.tab === 'case' ? shut : null} backLabel="Case" /> : <Welcome />}
                </main>
              </>
            ) : (
              <main class="pane main solo" key={'s' + s.tab}>
                <Main wide />
              </main>
            )}
          </>
        ) : (
          <main>{open ? <Detail onBack={shut} backLabel={s.tab === 'case' ? 'Case' : 'Charges'} /> : <Main />}</main>
        )}
      </div>
      {s.court && <Court roomy={wide} />}
      <div class="toast-box" aria-live="polite">
        {s.toast && (
          <div class="toast">
            {s.toast.text}
            {s.toast.undo && (
              <button
                type="button"
                onClick={() => {
                  const u = s.toast.undo;
                  clearToast();
                  u();
                }}
              >
                <RotateCcw size={16} aria-hidden="true" /> Undo
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
const pressed = { id: '' };
/* The public test version says what it is on every screen, Court view included. The pages make room for the line as they do for the clock. */
function TestLine() {
  const line = useRef();
  useLayoutEffect(() => {
    const fit = () =>
        document.documentElement.style.setProperty('--strip', line.current.getBoundingClientRect().height + 'px'),
      o = new ResizeObserver(fit);
    fit();
    o.observe(line.current);
    return () => o.disconnect();
  }, []);
  return (
    <aside class="strip" aria-label="Test version">
      <p ref={line}>
        Test version. Not approved by an attorney.
        {top === self && (
          <>
            {' '}
            <a class="link" href="../">
              About this test
            </a>
          </>
        )}
      </p>
    </aside>
  );
}
/* In the public test version the browser's own Back closes what is open before it leaves. A tap that opens something puts one entry into the history, and only another tap can put the next, so a second Back always leaves. A page that shows the app in a frame keeps its history to itself. */
let swiped = 0;
function useBrowserBack() {
  useEffect(() => {
    if (!__WEB_TEST__ || top !== self) return;
    let held = !!history.state?.open;
    const hold = e => {
        if (held || e.target.closest?.('a')) return;
        setTimeout(() => {
          if (held || !(window.__closeSheet || state.court || live(state.open))) return;
          history.scrollRestoration = 'manual';
          history.pushState({ open: 1 }, '');
          held = true;
        });
      },
      pop = () => {
        const before = held;
        held = !!history.state?.open;
        /* A swipe that the app has just answered is not answered twice. */
        if (!before || held || Date.now() - swiped < 800) return;
        /* With nothing left to close, this Back leaves at once. */
        if (!closeTop()) history.back();
      };
    addEventListener('click', hold, true);
    addEventListener('popstate', pop);
    return () => {
      removeEventListener('click', hold, true);
      removeEventListener('popstate', pop);
    };
  }, []);
}
/* A swipe from the left edge pulls the page along and goes back, as it does everywhere else on an iPhone. */
function useSwipeBack() {
  useEffect(() => {
    let el = null,
      x = 0,
      y = 0,
      d = 0;
    const move = e => {
      const t = e.touches[0];
      d = Math.max(0, t.clientX - x);
      if (d < 12) {
        if (Math.abs(t.clientY - y) > 12) {
          d = 0;
          stop();
        }
        return;
      }
      e.preventDefault();
      if (!calm()) {
        el.style.animation = 'none';
        el.style.transform = `translateX(${d}px)`;
      }
    };
    const stop = () => {
      removeEventListener('touchmove', move);
      if (!el) return;
      const page = el;
      el = null;
      if (d > innerWidth * 0.3) {
        swiped = Date.now();
        return back();
      }
      if (d && !calm())
        page.animate([{ transform: page.style.transform || 'none' }, { transform: 'none' }], {
          duration: 220,
          easing: EASE,
        });
      page.style.transform = '';
    };
    const start = e => {
      const t = e.touches[0];
      if (e.touches.length > 1 || t.clientX >= 24 || !state.open || window.__closeSheet || state.court) return;
      el = document.querySelector('.narrow .detail');
      if (!el) return;
      x = t.clientX;
      y = t.clientY;
      d = 0;
      addEventListener('touchmove', move, { passive: false });
    };
    const cancel = () => {
      d = 0;
      stop();
    };
    addEventListener('touchstart', start, { passive: true });
    addEventListener('touchend', stop);
    addEventListener('touchcancel', cancel);
    return () => {
      removeEventListener('touchstart', start);
      removeEventListener('touchend', stop);
      removeEventListener('touchcancel', cancel);
    };
  }, []);
}
export const Mark = () => (
  <svg viewBox="0 0 32 32" width="28" height="28">
    <rect width="32" height="32" rx="7.5" fill="var(--accent)" />
    <g fill="none" stroke="var(--on-accent)" stroke-width="4.2">
      <path stroke-linecap="round" opacity=".42" d="M21.6 22.2A8.4 8.4 0 1 1 21.6 9.8" />
      <path d="M7.9 13.7A8.4 8.4 0 0 1 15.7 7.6" />
    </g>
  </svg>
);
const Welcome = () => (
  <div class="welcome">
    <Mark />
    <h2>Find a charge to see the whole exposure</h2>
    <p>
      Guideline range, maximum, mandatory minimum, fine, and what a conviction does to firearms, driving, licenses,
      immigration status and work.
    </p>
  </div>
);
/* If one case cannot be drawn, the rest of the app and every saved case stay within reach. */
function Safe({ children }) {
  const [bad, again] = useErrorBoundary(e => console.error(e));
  return bad ? (
    <>
      {__WEB_TEST__ && <TestLine />}
      <main class="screen crash">
        <div class="empty" role="alert">
          <h1>This case could not be opened</h1>
          <p>Your saved cases are still on this device.</p>
          <button
            type="button"
            class="btn"
            onClick={() => {
              newCase();
              clearToast();
              set({ open: null, court: false, query: '', tab: 'charges' });
              again();
            }}
          >
            Start a new case
          </button>
        </div>
      </main>
    </>
  ) : (
    children
  );
}

/* Only Chromium has this. See “blink” in styles.css. */
if (navigator.userAgentData) document.documentElement.classList.add('blink');
Promise.all([boot(), readTextScale()])
  .then(() => {
    render(
      <Safe>
        <App />
      </Safe>,
      document.getElementById('app'),
    );
    clearShared();
  })
  .catch(e => {
    console.error(e);
    document.getElementById('app').innerHTML =
      '<p style="margin:30vh 32px 0;font:17px/1.45 system-ui;text-align:center">Colloquy could not start. Close it and open it again. If that does not help, reinstall the app.</p>';
  })
  .finally(ready);
/* The public test version keeps a copy of itself in the browser, so it opens with no signal. */
if (__WEB_TEST__ && 'serviceWorker' in navigator)
  addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
