import { render } from 'preact';
import { useEffect, useErrorBoundary, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Search, FolderClosed, Grid3x3, BookOpen } from 'lucide-preact';
import '@fontsource/public-sans/latin-400.css';
import '@fontsource/public-sans/latin-500.css';
import '@fontsource/public-sans/latin-600.css';
import '@fontsource/public-sans/latin-700.css';
import './styles.css';
import { useStore, set, setPage, boot, clearToast, newCase, state, waitsFor, whatIs } from './store.js';
import { Charges } from './screens/Charges.jsx';
import { Detail } from './screens/Detail.jsx';
import { Case } from './screens/Case.jsx';
import { Matrix, showCell } from './screens/Matrix.jsx';
import { Guide } from './screens/Guide.jsx';
import { Court } from './screens/Court.jsx';
import { ScoreChange } from './screens/Score.jsx';
import { Waiting } from './screens/Settle.jsx';
import { AgeLine, Currency } from './screens/Currency.jsx';
import { IssueButton } from './issue/Issue.jsx';
import { afterCut } from './scan.jsx';
import { Unfit } from './screens/Unfit.jsx';
import { fits } from './fit.js';
import { watch } from './update.js';
import { caseView, listOf } from './model.js';
import { newSearch, pressed, toSearch } from './place.js';
import { copy, forget, keep, lost, refit, restore, settle, touch } from './anchor.js';
import { isWide, twoColumns, useRoom } from './room.js';
import { Toast } from './toast.jsx';
import { Voice } from './voice.jsx';
import { sayTab } from './spoken.js';
import {
  bring,
  calm,
  clearShared,
  log,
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
/* Closes the open charge. One that was opened from Court view leads back to its own page there, unless a question about the case waits first. */
const shut = () => {
  const n = state.open?.court ? caseView(state.current).live.findIndex(x => x.uid === state.open.uid) : -1;
  if (n < 0 || waitsFor(state.current)) return set({ open: null });
  setPage(n);
  set({ open: null, court: true });
};
/* What stands on top closes first: a sheet, then Court view, then the open charge. */
const closeTop = () => {
  if (window.__closeSheet) window.__closeSheet();
  else if (state.court) set({ court: false });
  else if (live(state.open)) shut();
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
  page = () => document.scrollingElement;
const live = o => !!o && (!o.uid || listOf(state.current).some(c => c.uid === o.uid));

function App() {
  const s = useStore(),
    room = useRoom(),
    wide = isWide(),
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
        shut();
      if (
        (e.key === '/' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) ||
        (e.key === 'f' && (e.metaKey || e.ctrlKey) && native)
      ) {
        if (window.__closeSheet || state.court) return;
        e.preventDefault();
        toSearch(isWide());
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
    /* The window gets shorter, so the field that is being filled in comes back into view. */
    const keep = () =>
      document.activeElement?.matches('input, textarea') && bring(document.activeElement, 'nearest', 'instant');
    addEventListener('keyboardWillShow', on);
    addEventListener('keyboardWillHide', off);
    addEventListener('resize', keep);
    return () => {
      removeEventListener('keyboardWillShow', on);
      removeEventListener('keyboardWillHide', off);
      removeEventListener('resize', keep);
    };
  }, []);
  useEffect(() => onBack(back), []);
  useSwipeBack();
  useBrowserBack();

  const open = live(s.open),
    listTab = s.tab === 'charges' || s.tab === 'case',
    /* The list beside the open charge. */
    both = wide && listTab && (s.tab === 'charges' || open),
    what = open ? whatIs(s.open) : '';
  const list = s.tab === 'matrix' ? 'matrix|' + s.current.id + s.current.updated : s.tab + '|',
    at = useRef({ list: '', detail: '', tab: '', what: '', both: false, room: '' });
  /* The boxes that scroll now, each with the name its place is kept under, and with the way to what is chosen in it. */
  const scrollers = () => {
    const k = at.current,
      side = document.querySelector('.pane.list'),
      main = document.querySelector('.pane.main') || page(),
      row = p =>
        (!p || p.chosen || k.beside) && bring(side.querySelector('[aria-current="true"]'), 'nearest', 'instant'),
      cell = p => (!p || p.chosen) && showCell();
    return [
      ...(side ? [[k.list, side, row]] : []),
      ...(k.what || !side ? [[k.what ? k.detail : k.list, main, k.tab === 'matrix' ? cell : null]] : []),
      ...[...document.querySelectorAll('.sheet-body, .court .page')].map(e => [e, e]),
    ];
  };
  useEffect(() => {
    const f = e => {
        const el = e.target === document ? page() : e.target,
          one = scrollers().find(x => x[1] === el);
        if (one) keep(...one);
      },
      /* WebKit gives a tapped button no focus, so a tap counts as well. A sheet lies outside of the app's own element. */
      t = e => {
        const c = e.target.closest?.('button, a, input, select, textarea, summary, [tabindex]');
        if (c) touch(c);
      };
    addEventListener('scroll', f, { capture: true, passive: true });
    addEventListener('focusin', t);
    addEventListener('click', t, true);
    return () => {
      removeEventListener('scroll', f, true);
      removeEventListener('focusin', t);
      removeEventListener('click', t, true);
    };
  }, []);
  /* A tap can open a charge before the last movement of the page was reported, so the places are read once more at every tap. */
  const keepPlaces = () => {
    scrollers().forEach(x => keep(...x));
    settle();
  };
  useEffect(() => {
    if (s.ready) scrollers().forEach(x => keep(...x));
  });
  useLayoutEffect(() => {
    if (!s.ready) return;
    const old = at.current,
      same = old.tab === s.tab,
      turned = !!old.room && old.room !== room,
      k = (at.current = { list, detail: s.tab + '|' + what, tab: s.tab, what, both, room });
    k.beside = both && !(same && old.both);
    if (same && what && what !== old.what) {
      if (s.open.added) copy(old.detail, k.detail);
      else forget(k.detail);
    }
    if (turned) {
      /* Side by side, the panes scroll and the window does not. */
      if (wide) page().scrollTo({ top: 0, behavior: 'instant' });
      refit(scrollers);
      const gone = lost();
      if (gone)
        (
          (gone.dataset.id && document.querySelector(`[data-id="${CSS.escape(gone.dataset.id)}"]`)) ||
          document.querySelector(what ? '.detail h1' : '.screen h1')
        )?.focus({ preventScroll: true });
    } else
      scrollers()
        .filter(([key]) => typeof key === 'string' && (key !== list || !both || k.beside))
        .forEach(x => restore(...x));
    if (!wide && same && old.what && !what && !turned && !calm())
      document.querySelector('main')?.animate(
        [
          { transform: 'translateX(-28px)', opacity: 0 },
          { transform: 'none', opacity: 1 },
        ],
        { duration: 280, easing: EASE },
      );
  }, [what, s.tab, wide, room, s.ready]);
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
      forget(list);
      set({ open: null, ...(t === 'charges' ? { query: '' } : {}) });
      (document.querySelector('.pane.list, .pane.solo') || page()).scrollTo({
        top: 0,
        behavior: calm() ? 'instant' : 'smooth',
      });
      return;
    }
    was[s.tab] = s.open && { ...s.open, of: s.current.id };
    const { of, ...o } = was[t] || {};
    /* A charge that is only looked up stays open over a new case. The score that was tried on it and the answers about it do not, because that was the score of somebody else. */
    if (of !== s.current.id) {
      delete o.prs;
      delete o.ask;
      delete o.at;
    }
    set({ tab: t, open: of && live(o) ? o : null });
  };
  const n = listOf(s.current).length,
    Main = { charges: Charges, case: Case, matrix: Matrix, guide: Guide }[s.tab];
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
          aria-label={id === 'case' && n > 0 ? sayTab(s.current, n) : undefined}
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
          keepPlaces();
          window.__pressed = b;
          if (b.dataset.id) pressed.id = b.dataset.id;
        }
      }}
    >
      {/* Court view and the lines above it are one dialog. They stay in view there, so their Details button is one of the controls that the Tab key goes around. */}
      <div class="front" {...(s.court && { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Court view' })}>
        <Tops />
        {s.court && <Court />}
      </div>
      <div class="behind" inert={s.court}>
        {nav}
        {/* One page on a phone and in large type, two beside each other where both can be read. Each keeps its elements when the device is turned, and with them its open sheet, its unsaved answers and the focus. */}
        <main class={!wide && !open && s.tab === 'case' && twoColumns() ? 'broad' : undefined}>
          {(both || !open || (wide && !listTab)) && (
            <div class={!wide ? 'hold' : both ? 'pane list' : 'pane main solo'} key={'s' + s.tab}>
              <Main wide={!both && twoColumns()} />
            </div>
          )}
          {(both || (open && !wide)) && (
            <div class={wide ? 'pane main' : 'hold'} key={'d' + s.tab}>
              {!open ? (
                <Welcome />
              ) : (
                <Detail
                  split={both}
                  onBack={both && s.tab !== 'case' ? null : shut}
                  backLabel={
                    s.open.court ? 'Court view' : s.tab === 'case' ? 'Case' : s.query.trim() ? 'Results' : 'Charges'
                  }
                  onSearch={!both && s.tab === 'charges' ? newSearch : null}
                />
              )}
            </div>
          )}
        </main>
      </div>
      <ScoreChange />
      <Waiting />
      <Toast toast={s.toast} side={wide && !s.court} />
      {!s.court && <Voice />}
    </div>
  );
}
/* What stands above every screen, Court view included: the public test version says what it is, and every copy says how old it is. In Court view one line says both. The pages make room for these lines as they do for the clock. */
function Tops() {
  const { court } = useStore(),
    lines = useRef(),
    [open, setOpen] = useState(false);
  const fit = () =>
    document.documentElement.style.setProperty('--strip', lines.current.getBoundingClientRect().height + 'px');
  /* In the same step in which Court view opens or closes, or its head first stands too low and then jumps. */
  useLayoutEffect(() => {
    fit();
  }, [court]);
  useLayoutEffect(() => {
    const o = new ResizeObserver(() => requestAnimationFrame(() => lines.current && fit())); // a frame later, or Court view changes its height while the browser reports sizes
    o.observe(lines.current);
    return () => o.disconnect();
  }, []);
  return (
    <>
      <div class="tops">
        <div ref={lines}>
          {__WEB_TEST__ && !court && <TestLine />}
          <AgeLine joined={__WEB_TEST__ && court} onOpen={() => setOpen(true)} />
        </div>
      </div>
      {open && <Currency onClose={() => setOpen(false)} />}
    </>
  );
}
/* The whole line leads to the page about the test. */
function TestLine() {
  return (
    <aside class="strip" aria-label="Test version">
      <p>
        {top === self ? (
          <a href="../">
            Test version. Not approved by an attorney. <span class="link">About this test</span>
          </a>
        ) : (
          'Test version. Not approved by an attorney.'
        )}
      </p>
    </aside>
  );
}
/* In the public test version the browser's own Back closes what is open before it leaves. A tap that opens something puts one entry into the history, and only another tap can put the next, so a second Back always leaves. Over the pages of a reader a camera or another window can open. That is one more entry, so Back closes it and the next Back still asks before the pages are given up. A page that shows the app in a frame keeps its history to itself. */
let swiped = 0;
function useBrowserBack() {
  useEffect(() => {
    if (!__WEB_TEST__ || top !== self) return;
    const entries = () => +history.state?.open || 0,
      layers = () =>
        document.querySelectorAll('dialog.ci-dialog, dialog.ci-dialog :is(.cam, .edges), dialog.ci-dialog ~ dialog')
          .length ||
        +!!(window.__closeSheet || state.court || live(state.open)) +
          !!document.querySelector('.offense-law[data-led]');
    let held = entries();
    const hold = e => {
        if (e.target.closest?.('a')) return;
        setTimeout(() => {
          if (layers() <= held) return;
          history.scrollRestoration = 'manual';
          history.pushState({ open: ++held }, '');
        });
      },
      pop = () => {
        const before = held;
        held = entries();
        /* A swipe that the app has just answered is not answered twice. */
        if (held >= before || Date.now() - swiped < 800) return;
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
  const [bad, again] = useErrorBoundary(e => log('a case could not be drawn', e));
  return bad ? (
    <>
      <Tops />
      <main class="screen crash">
        <div class="empty" role="alert">
          <h1>This case could not be opened</h1>
          <p>The cases you kept are still there.</p>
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
          <IssueButton words more={['Error: ' + (bad?.name || 'unknown')]} />
        </div>
      </main>
    </>
  ) : (
    children
  );
}

/* Only Chromium has this. See “blink” in styles.css. */
if (navigator.userAgentData) document.documentElement.classList.add('blink');
const start = () =>
  Promise.all([boot(), readTextScale()])
    .then(() => {
      render(
        <Safe>
          <App />
        </Safe>,
        document.getElementById('app'),
      );
      clearShared();
      afterCut();
      watch();
    })
    .catch(e => {
      log('the app did not start', e);
      const box = document.getElementById('app');
      box.innerHTML =
        '<p style="margin:30vh 32px 24px;font:17px/1.45 system-ui;text-align:center">' +
        (native
          ? 'Colloquy could not start. Close it and open it again. If that does not help, reinstall the app.'
          : 'Colloquy could not start. Reload the page.') +
        '</p><div style="display:grid;place-items:center"></div>';
      /* Also from here an issue can be reported. */
      try {
        render(<IssueButton words where="The app did not start" />, box.lastElementChild);
      } catch (e) {
        log('no report button', e);
      }
    })
    .finally(ready);
/* The public test version keeps a copy of itself in the browser, so it opens with no signal. */
if (__WEB_TEST__ && 'serviceWorker' in navigator)
  addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
/* Rules and a calculator from different versions give no figures, so the app does not open with them. */
const unfit = fits();
if (unfit.length) {
  render(
    <>
      <div class="tops">{__WEB_TEST__ && <TestLine />}</div>
      <Unfit files={unfit} />
    </>,
    document.getElementById('app'),
  );
  ready();
} else start();
