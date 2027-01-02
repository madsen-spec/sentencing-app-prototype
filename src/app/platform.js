/* Everything that differs between a phone build and a browser. */
import { Capacitor, registerPlugin, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Share } from '@capacitor/share';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { KeepAwake } from '@capacitor-community/keep-awake';
import { App as NativeApp } from '@capacitor/app';
import { SplashScreen } from '@capacitor/splash-screen';

export const native = Capacitor.isNativePlatform();
export const platform = Capacitor.getPlatform();
/* The Android project keeps saved cases out of the phone's backup. An iPhone or a browser may include them. */
export const backup =
  platform === 'android'
    ? 'They are not in its backup and do not move to a new device.'
    : 'A device backup may include them.';
/* What becomes of work that the device did not take. A phone has one window, and it ends with the app. */
export const ONLY_HERE = native ? 'It is lost when the app closes.' : 'It is in this window only.';
const quiet =
  f =>
  (...a) => {
    try {
      const p = f(...a);
      if (p && p.catch) p.catch(() => {});
      return p;
    } catch {
      /* a browser has no such feature */
    }
  };

/* A message in the log names the place and the kind of error, never its words: an error can quote a label or an answer. */
export const log = (where, e) => console.error('Colloquy: ' + where + (e && e.name ? ` (${e.name})` : ''));

/* ---- what is kept (disk.js) ---- */
const PRE = 'colloquy2.';
/* What a key of the browser's store stands for in this app. Blank for a key that is not the app's own. */
export const nameOfKey = key => (key && key.startsWith(PRE) ? key.slice(PRE.length) : '');
/* What stays on the device. Each call can fail: a browser may refuse the store or have no room. */
export const device = native
  ? {
      sync: false,
      get: async key => (await Preferences.get({ key })).value,
      set: (key, value) => Preferences.set({ key, value }),
      del: key => Preferences.remove({ key }),
    }
  : {
      sync: true,
      get: key => localStorage.getItem(PRE + key),
      set: (key, value) => localStorage.setItem(PRE + key, value),
      del: key => localStorage.removeItem(PRE + key),
    };
/* What belongs to this window alone. It outlives a reload and ends with the window. Where the browser refuses it, it is held in memory and ends with the page.
   A browser can refuse a write or a removal, or say nothing and leave what stood there. So each is read again, and nothing counts as stored or as gone before that. */
const memory = new Map();
let opened = false;
export const session = {
  /* Whether the browser has let this page look into the store at least once. */
  opened: () => opened,
  /* What the browser itself holds under a key: its text, null for nothing, undefined where it does not let the app look. */
  read(key) {
    try {
      const text = sessionStorage.getItem(PRE + key);
      opened = true;
      return text || null;
    } catch {
      return undefined;
    }
  },
  /* What only the memory has is newer than an entry that the browser did not let go. */
  get: key => memory.get(key) ?? session.read(key) ?? null,
  /* False when only the memory has it. */
  set(key, value) {
    try {
      sessionStorage.setItem(PRE + key, value);
    } catch {
      /* it is read again next */
    }
    if (session.read(key) === (value || null)) {
      memory.delete(key);
      return true;
    }
    session.del(key);
    memory.set(key, value);
    return false;
  },
  /* True once it has been read again and nothing is there. What cannot be taken out is written over with nothing. */
  del(key) {
    memory.delete(key);
    for (const how of ['removeItem', 'setItem', 'removeItem']) {
      try {
        sessionStorage[how](PRE + key, '');
      } catch {
        /* it is read again next */
      }
      if (session.read(key) === null) return true;
    }
    return false;
  },
  /* The keys that hold something, or null where the browser does not let the app look. */
  keys() {
    try {
      return Object.keys(sessionStorage)
        .filter(k => k.startsWith(PRE) && sessionStorage.getItem(k))
        .map(k => k.slice(PRE.length));
    } catch {
      return null;
    }
  },
};
/* One window at a time. If another holds the lock for four seconds, this one goes on without it: its step does not wait in the middle, and it reads again afterwards. As long as the lock is not to be had, each later step waits a quarter of a second for it, so that an edit which another window wrote over soon stands in the store again. */
let last = Promise.resolve(),
  patience = 4000;
export function lock(fn) {
  const locks = !native && globalThis.navigator?.locks;
  if (!locks) return (last = last.then(fn, fn));
  const stop = new AbortController(),
    t = setTimeout(() => stop.abort(), patience);
  let began = false;
  return locks
    .request('colloquy2', { signal: stop.signal }, () => {
      began = true;
      patience = 4000;
      clearTimeout(t);
      return fn();
    })
    .catch(e => {
      clearTimeout(t);
      if (began) throw e;
      patience = 250;
      return fn();
    });
}
/* The other windows of this browser. answer(): a number that this window tells when another one asks. ask() → the numbers of the others, after a short wait. */
export function windows(answer) {
  let line = null,
    heard = null;
  return {
    listen() {
      if (native || line || !globalThis.BroadcastChannel) return;
      try {
        line = new BroadcastChannel('colloquy2');
        line.onmessage = e => (e.data === 'who' ? line.postMessage([answer()]) : heard && heard.push(e.data[0]));
      } catch {
        line = null; // the browser refuses it, and then nobody answers
      }
    },
    async ask(ms = 300) {
      heard = [];
      if (line) line.postMessage('who');
      await new Promise(r => setTimeout(r, ms));
      const all = heard;
      heard = null;
      return all;
    },
  };
}
/* Android's web view would enlarge every size by itself and break the layout, so MainActivity turns that off and the page scales its own type. */
let androidScale = 1;
export async function readTextScale() {
  if (platform !== 'android') return;
  try {
    androidScale = Math.max(0.85, Math.min(2, (await registerPlugin('TextScale').get()).value || 1));
  } catch {
    /* the default size */
  }
}
/* iPhone and iPad text size: the system body font is 17 points at the default setting. One hidden line in that font stays on the page, so a size chosen in Control Center is seen at once. */
let probe = null;
const line = () => {
  if (!probe) {
    probe = document.createElement('p');
    probe.textContent = 'x';
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText =
      'font:-apple-system-body;position:absolute;top:0;margin:0;visibility:hidden;pointer-events:none';
    document.body.append(probe);
  }
  return probe;
};
export function systemTextScale() {
  if (platform !== 'ios') return androidScale;
  const n = parseFloat(getComputedStyle(line()).fontSize);
  return n ? Math.max(0.85, Math.min(2, n / 17)) : 1;
}
export function onTextScale(f) {
  if (platform !== 'ios') return () => {};
  /* A frame later: new type changes the size of nearly everything else that is being watched. */
  const o = new ResizeObserver(() => requestAnimationFrame(f));
  o.observe(line());
  return () => o.disconnect();
}
/* The tick is silent until a selection has been started once. */
let ticking = false;
export const tap = quiet(async () => {
  if (!native) return;
  if (!ticking) {
    ticking = true;
    await Haptics.selectionStart();
  }
  await Haptics.selectionChanged();
});
export const thud = quiet(() => native && Haptics.impact({ style: ImpactStyle.Light }));
/* In a browser the lock ends each time the page is out of sight, so it is asked for again when the page comes back. */
let awake = false,
  light = null;
const holdOn = async () => {
  if (!awake || document.hidden || (light && !light.released)) return;
  const mine = await navigator.wakeLock?.request('screen').catch(() => null);
  if (awake) light = mine;
  else await mine?.release();
};
export const keepAwake = quiet(on => {
  if (native) return on ? KeepAwake.keepAwake() : KeepAwake.allowSleep();
  awake = on;
  document.removeEventListener('visibilitychange', holdOn);
  if (on) {
    document.addEventListener('visibilitychange', holdOn);
    return holdOn();
  }
  const old = light;
  light = null;
  return old?.release();
});
/* Capacitor's own bars, because they put the style back after the phone turns. Android web views before 140 keep the page out from behind the bars, so there the icons follow the phone's setting, as the strips under them do. */
const strips = platform === 'android' && +(/Chrome\/(\d+)/.exec(navigator.userAgent) || [])[1] < 140;
export const statusBar = quiet(
  dark =>
    native &&
    SystemBars.setStyle({
      style: strips ? SystemBarsStyle.Default : dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light,
    }),
);
/* Brings a heading or a row to the top of the page and gives it the focus, so a keyboard and a screen reader go on from there. What can take the focus by itself keeps its place in the order of the Tab key. */
export function goTo(h, behavior) {
  if (!h) return;
  bring(h, 'start', behavior);
  if (h.tabIndex < 0) h.tabIndex = -1;
  h.focus({ preventScroll: true });
}
/* The person has asked for less movement. */
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/* Where one of several answers had the focus, the one that is marked now. */
export const marked = a => a.closest('[role=radiogroup]')?.querySelector('[role=radio][tabindex="0"]') || a;
/* Brings a part of the page into view by moving the app's own scrollers, the inner one first. scrollIntoView would also move a page that shows the app in a frame. keep: a part above it that may not leave the view for that. */
export function bring(el, block = 'nearest', behavior = calm() ? 'instant' : 'smooth', keep) {
  if (!el) return;
  const page = document.scrollingElement,
    last = el.closest('.pane') || page,
    n = v => parseFloat(v) || 0,
    near = (before, after) => (before < 0 ? before : Math.max(0, Math.min(after, before)));
  for (let box = el.parentElement; box; box = box === last ? null : box.parentElement) {
    const s = getComputedStyle(box);
    if (s.position === 'fixed') return; // a sheet or Court view: the page behind it stays where it is
    if (box !== last && !/auto|scroll/.test(s.overflowY)) continue;
    const r = el.getBoundingClientRect(),
      own = getComputedStyle(el),
      seen = box === page ? { top: 0, left: 0, right: innerWidth, bottom: innerHeight } : box.getBoundingClientRect(),
      up = r.top - n(own.scrollMarginTop) - n(s.scrollPaddingTop) - seen.top,
      down = r.bottom + n(own.scrollMarginBottom) + n(s.scrollPaddingBottom) - seen.bottom,
      room = keep ? Math.max(0, keep.getBoundingClientRect().top - n(s.scrollPaddingTop) - seen.top) : Infinity;
    box.scrollBy({
      top: Math.min(room, block === 'start' ? up : block === 'end' ? down : near(up, down)),
      left: near(r.left - n(s.scrollPaddingLeft) - seen.left, r.right + n(s.scrollPaddingRight) - seen.right),
      behavior: box === last ? behavior : 'instant',
    });
    el = box;
    block = 'nearest';
  }
}
export const ready = quiet(() => native && SplashScreen.hide());
export function onBack(handler) {
  if (!native) return () => {};
  const h = NativeApp.addListener('backButton', () => {
    if (!handler()) NativeApp.minimizeApp();
  });
  return () => h.then(x => x.remove());
}
/* ---- a PDF on its way out ---- */
/* On a phone the share sheet needs a file. Each PDF gets a folder of its own under “reports” in the phone's cache, so two of them never share a name. */
const SHARED = 'reports',
  CACHE = { directory: Directory.Cache };
const there = async path => {
  try {
    return (await Filesystem.readdir({ path, ...CACHE })).files;
  } catch {
    return null; // no such folder
  }
};
/* Takes out one folder, or all of them, and looks again. True when nothing is left. */
export async function clearShared(folder = '') {
  if (!native) return true;
  const path = folder ? SHARED + '/' + folder : SHARED;
  if ((await there(path)) === null) return true;
  try {
    await Filesystem.rmdir({ path, ...CACHE, recursive: true });
  } catch (e) {
    log('a temporary PDF was not removed', e);
  }
  return !((await there(path)) || []).length;
}
/* The app that takes a PDF may still read it when the share sheet has closed. So the copy goes a minute later, or at the next start if the phone stops the app before that. */
const LATER = 60000;
const apple = () =>
  /iP(?:hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
/* The browser puts it with its downloads. */
function toDownloads(blob, name) {
  const url = URL.createObjectURL(blob),
    a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return { how: 'saved' };
}
/* Whether a plain text goes to a share sheet: on a phone, and in Safari there. Any other browser saves it as a text file. */
export const textSheet = () => native || (apple() && !!navigator.share);
/* Hands a plain text over, such as the report of an issue. → 'shared', 'closed', 'saved' or 'failed' */
export async function shareText(text, name) {
  try {
    if (native) await Share.share({ title: name, text });
    else if (!textSheet()) {
      const blob = new Blob([text + '\n'], { type: 'text/plain' });
      return toDownloads(blob, name).how;
    } else await navigator.share({ title: name, text });
    return 'shared';
  } catch (e) {
    return e?.name === 'AbortError' || /cancel/i.test(e?.message || '') ? 'closed' : 'failed';
  }
}
/* Every build of this copy can hand a link to the person's mail app. */
export const canMail = true;
/* A browser on Windows hands a link of more than about 2,000 characters to no other program, and says nothing. For the phones no limit is known. */
export const LINK_MOST = native ? Infinity : 2000;
/* Opens the mail app with a message that waits there for Send. No page learns whether one opened, so nobody is told that it did.
   The start page shows the app in a frame that may load nothing else, and there Chromium put an error in the place of the app. So the window itself opens the link. */
export function openMail(link) {
  const a = document.createElement('a');
  a.href = link;
  a.target = '_top';
  document.body.append(a);
  a.click();
  a.remove();
}
const unique = () => [...crypto.getRandomValues(new Uint8Array(8))].map(x => x.toString(16).padStart(2, '0')).join('');
/* Hands a finished PDF over. A phone shows its share sheet, and so does Safari on an iPhone or iPad. Any other browser saves it with its downloads. Nothing is ever copied to the clipboard, and a share sheet that fails does not turn into a download by itself.
   → 'saved' in the downloads, 'shared', 'closed' without sharing, 'failed', or 'unwritten' when the phone did not take the file. left: true when a temporary copy is still on the phone. */
export async function sharePdf(doc, name, { download = false } = {}) {
  if (native) {
    const folder = unique(),
      data = doc.output('datauristring').split(',')[1];
    let how = 'unwritten';
    try {
      const { uri } = await Filesystem.writeFile({
        path: `${SHARED}/${folder}/${name}`,
        data,
        ...CACHE,
        recursive: true,
      });
      try {
        await Share.share({ title: name, files: [uri] });
        how = 'shared';
      } catch (e) {
        how = /cancel/i.test(e?.message || '') ? 'closed' : 'failed';
      }
    } catch (e) {
      log('the PDF was not written', e);
    }
    if (how === 'shared') {
      setTimeout(() => clearShared(folder), LATER);
      return { how };
    }
    return { how, left: !(await clearShared(folder)) };
  }
  const blob = doc.output('blob');
  /* On an iPhone or iPad, Safari can open the same share sheet that the app uses. */
  if (apple() && !download) {
    const files = [new File([blob], name, { type: 'application/pdf' })];
    if (navigator.canShare?.({ files }))
      try {
        await navigator.share({ files });
        return { how: 'shared' };
      } catch (e) {
        return { how: e.name === 'AbortError' ? 'closed' : 'failed' };
      }
  }
  return toDownloads(blob, name);
}
/* Whether this browser opens a share sheet for a PDF, so the button can say so. */
export const sheetHere = () => native || (apple() && !!navigator.canShare);
