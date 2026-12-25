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

export async function read(key, fallback) {
  try {
    const raw = native ? (await Preferences.get({ key })).value : localStorage.getItem('colloquy.' + key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}
export async function write(key, value) {
  try {
    const raw = JSON.stringify(value);
    if (native) await Preferences.set({ key, value: raw });
    else localStorage.setItem('colloquy.' + key, raw);
    return true;
  } catch {
    return false;
  }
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
  const o = new ResizeObserver(f);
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
export const keepAwake = quiet(on => (native ? (on ? KeepAwake.keepAwake() : KeepAwake.allowSleep()) : null));
/* Capacitor's own bars, because they put the style back after the phone turns. Android web views before 140 keep the page out from behind the bars, so there the icons follow the phone's setting, as the strips under them do. */
const strips = platform === 'android' && +(/Chrome\/(\d+)/.exec(navigator.userAgent) || [])[1] < 140;
export const statusBar = quiet(
  dark =>
    native &&
    SystemBars.setStyle({
      style: strips ? SystemBarsStyle.Default : dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light,
    }),
);
/* The person has asked for less movement. */
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/* Brings a part of the page into view by moving the app's own scrollers, the inner one first. scrollIntoView would also move a page that shows the app in a frame. */
export function bring(el, block = 'nearest', behavior = calm() ? 'instant' : 'smooth') {
  if (!el) return;
  const page = document.scrollingElement,
    last = el.closest('.pane') || page,
    n = v => parseFloat(v) || 0,
    near = (before, after) => (before < 0 ? before : Math.max(0, Math.min(after, before)));
  for (let box = el.parentElement; box; box = box === last ? null : box.parentElement) {
    const s = getComputedStyle(box);
    if (box !== last && !/auto|scroll/.test(s.overflowY)) continue;
    const r = el.getBoundingClientRect(),
      own = getComputedStyle(el),
      seen = box === page ? { top: 0, left: 0, right: innerWidth, bottom: innerHeight } : box.getBoundingClientRect(),
      up = r.top - n(own.scrollMarginTop) - n(s.scrollPaddingTop) - seen.top,
      down = r.bottom + n(own.scrollMarginBottom) + n(s.scrollPaddingBottom) - seen.bottom;
    box.scrollBy({
      top: block === 'start' ? up : block === 'end' ? down : near(up, down),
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
const SHARED = 'reports';
/* The app that receives a report may read it after the share sheet closes, so a copy is cleared later: at the next report or the next start. */
export const clearShared = quiet(async (age = 600000) => {
  if (!native) return;
  const { files } = await Filesystem.readdir({ path: SHARED, directory: Directory.Cache });
  await Promise.all(
    files
      .filter(f => !(Date.now() - (f.mtime || 0) < age))
      .map(f => Filesystem.deleteFile({ path: SHARED + '/' + f.name, directory: Directory.Cache })),
  );
});
/* A phone gets its own share sheet (print, mail, save to Files). Any other browser downloads the PDF. */
export async function sharePdf(doc, name) {
  if (native) {
    const data = doc.output('datauristring').split(',')[1];
    try {
      await clearShared();
    } catch {
      /* no folder yet */
    } // first, or it could delete the copy written next, which has the same name
    const { uri } = await Filesystem.writeFile({
      path: SHARED + '/' + name,
      data,
      directory: Directory.Cache,
      recursive: true,
    });
    try {
      await Share.share({ title: name, files: [uri] });
    } catch {
      /* closed without sharing */
    }
    return;
  }
  const blob = doc.output('blob');
  /* On an iPhone or iPad, Safari can open the same share sheet that the app uses. */
  if (
    /iP(?:hone|ad|od)/.test(navigator.userAgent) ||
    (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1)
  ) {
    const files = [new File([blob], name, { type: 'application/pdf' })];
    if (navigator.canShare?.({ files }))
      try {
        return await navigator.share({ files });
      } catch (e) {
        if (e.name === 'AbortError') return; // closed without sharing. Any other refusal falls through to a download
      }
  }
  const url = URL.createObjectURL(blob),
    a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
