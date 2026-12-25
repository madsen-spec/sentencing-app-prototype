import { useState, useLayoutEffect } from 'preact/hooks';
import { native, read, write, clearShared } from './platform.js';
import { newCharge, newUid, lineName, lineId, listOf, findCharge } from './model.js';

const blank = () => ({
  id: newUid(),
  label: '',
  prs: null,
  charges: [],
  offer: null,
  side: 'charged',
  profile: {},
  said: {},
  page: 0,
  updated: 0,
});
export const state = {
  ready: false,
  tab: 'charges',
  open: null,
  held: {},
  court: false,
  query: '',
  view: {},
  toast: null,
  current: blank(),
  cases: [],
  recents: [],
  settings: { theme: 'auto', big: false, welcomed: false },
};
const subs = new Set();
let saver = 0,
  changes = 0;
const paint = () => {
  changes++;
  subs.forEach(f => f());
};
/* A change made between a screen's first drawing and its first listening is drawn as soon as it listens. */
export function useStore() {
  const [, set] = useState(0),
    at = changes;
  useLayoutEffect(() => {
    const f = () => set(n => n + 1);
    subs.add(f);
    if (changes !== at) f();
    return () => subs.delete(f);
  }, []);
  return state;
}
/* What is open, whatever facts are being tried on it. */
export const whatIs = o => (o ? o.uid || JSON.stringify(o.spec) : '');
export function set(patch) {
  if (('tab' in patch && patch.tab !== state.tab) || ('open' in patch && whatIs(patch.open) !== whatIs(state.open)))
    state.held = {};
  if ('court' in patch && patch.court !== state.court) {
    covered();
    clearTimeout(toastTimer);
    state.toast = null;
  }
  if (patch.tab === 'case' && state.tab !== 'case' && state.toast?.undo) fade(2000);
  Object.assign(state, patch);
  if (state.ready && ['tab', 'open', 'court', 'query'].some(k => k in patch)) persist();
  paint();
}
/* An open sheet is held here, so turning a tablet or resizing its window does not close it. */
export function useHeld(key, first) {
  const s = useStore();
  return [
    key in s.held ? s.held[key] : first,
    v => {
      state.held = { ...state.held, [key]: v };
      paint();
    },
  ];
}
/* The filter and length of a result list belong to its search, so Back returns to the same list. */
const VIEW = { grade: null, more: 40, plain: false };
export const viewOf = q => (state.view.q === q ? state.view : { q, ...VIEW });
export const setView = (q, patch) => {
  state.view = { ...viewOf(q), ...patch };
  paint();
};

/* Saved charges name their line by its words. A later update of the Commission's list can move a line, and a number would then point at another offense. */
const packOne = x => (!x || !x.spec || x.spec.offense === undefined ? x : { ...x, line: lineName(x.spec.offense) }),
  packAll = l => l.map(packOne);
const unpackOne = x => {
  if (!x || !x.line) return x || null;
  const { line, ...rest } = x,
    id = lineId(line);
  return id === null ? null : { ...rest, spec: { ...rest.spec, offense: id } };
};
const pack = c => ({ ...c, charges: packAll(c.charges), offer: c.offer ? packAll(c.offer) : null });
function unpack(c) {
  const lost = [...(c.lost || [])];
  const all = l =>
    l.flatMap(({ line, ...x }) => {
      if (x.spec.offense === undefined || !line) return [x];
      const id = lineId(line);
      if (id !== null) return [{ ...x, spec: { ...x.spec, offense: id } }];
      const words = line.split('|').slice(0, 3).filter(Boolean).join(', ');
      if (!lost.includes(words)) lost.push(words);
      return [];
    });
  return { ...blank(), ...c, charges: all(c.charges), offer: Array.isArray(c.offer) ? all(c.offer) : null, lost };
}
const isCharge = x => !!x && !!x.spec && typeof x.spec === 'object',
  isCase = c =>
    !!c &&
    Array.isArray(c.charges) &&
    c.charges.every(isCharge) &&
    (!Array.isArray(c.offer) || c.offer.every(isCharge));
/* Said only when there is a case to lose. Said again a minute later if it is still true, or at the next change if something covered it before it could be read. */
const NO_ROOM = native
  ? 'This device could not save the case. Check its free space.'
  : 'This browser did not save the case. It is lost when this page closes or reloads.';
let warned = 0;
const covered = () => {
  if (state.toast?.text === NO_ROOM && Date.now() - warned < 2000) warned = 0;
};
const savePlace = () =>
  write('place', {
    at: Date.now(),
    tab: state.tab,
    open: packOne(state.open),
    court: state.court,
    query: state.query,
  });
async function save() {
  clearTimeout(saver);
  saver = 0;
  const ok = await Promise.all([
    write('current', pack(state.current)),
    write('cases', state.cases.map(pack)),
    write('recents', state.recents.map(lineName).filter(Boolean)),
    write('settings', state.settings),
    savePlace(),
  ]);
  if (ok.includes(false) && Date.now() - warned > 6e4 && (filled(state.current) || state.cases.length)) {
    toast(NO_ROOM);
    warned = Date.now();
  }
}
function persist() {
  clearTimeout(saver);
  saver = setTimeout(save, 250);
}
/* Leaving the app must not lose the last tap. With no change waiting, only the place is written, so a window that was just looked at never puts an older case over a newer one. */
if (globalThis.document) {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.ready) saver ? save() : savePlace();
  });
  addEventListener('pagehide', () => {
    if (saver) save();
  });
}
async function load() {
  const [current, cases, recents, settings] = await Promise.all([
    read('current', null),
    read('cases', []),
    read('recents', []),
    read('settings', null),
  ]);
  if (isCase(current)) state.current = unpack(current);
  state.cases = Array.isArray(cases) ? cases.filter(isCase).map(unpack) : [];
  state.recents = Array.isArray(recents) ? recents.map(lineId).filter(x => x !== null) : [];
  if (settings) state.settings = { ...state.settings, ...settings };
}
/* In a browser, two windows share one store. Each takes up what the other saved, so neither writes back an older case. */
if (globalThis.window?.addEventListener && !native) {
  let soon = 0;
  const takeUp = async () => {
    if (!state.ready || saver) return;
    await load();
    if (state.court && !listOf(state.current).some(x => x.counted !== false)) state.court = false;
    paint();
  };
  addEventListener('storage', e => {
    if (e.key && !/^colloquy\.(?!place)/.test(e.key)) return;
    clearTimeout(soon);
    soon = setTimeout(takeUp, 40);
  });
  addEventListener('pageshow', e => {
    if (e.persisted) takeUp();
  });
}
export async function boot() {
  await load();
  const place = await read('place', null);
  /* A phone may close an app it is not showing. Within half an hour it opens where it was, in court view too. */
  if (place && Date.now() - place.at < 18e5 && ['charges', 'case', 'matrix', 'guide'].includes(place.tab)) {
    state.tab = place.tab;
    state.open = isCharge(place.open)
      ? unpackOne(place.open)
      : place.open && listOf(state.current).some(x => x.uid === place.open.uid)
      ? { uid: place.open.uid }
      : null;
    state.query = place.query || '';
    state.court = !!place.court && listOf(state.current).some(x => x.counted !== false);
  }
  state.ready = true;
  paint();
}
/* Undo takes back one change and nothing else, in whichever case it was made. */
function onCase(id, fn) {
  if (state.current.id === id) return edit(fn);
  const old = state.cases.find(x => x.id === id);
  if (!old) return;
  const c = structuredClone(old);
  fn(c);
  c.updated = Date.now();
  state.cases = state.cases.map(x => (x.id === id ? c : x));
  persist();
  paint();
}
export function edit(fn) {
  const c = structuredClone(state.current);
  fn(c);
  c.updated = Date.now();
  state.current = c;
  keepCase();
  persist();
  paint();
}
export function settings(patch) {
  state.settings = { ...state.settings, ...patch };
  persist();
  paint();
}

let toastTimer = 0;
function fade(ms) {
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    state.toast = null;
    paint();
  }, ms);
}
/* On Case a message lies over the totals, so it is gone sooner there. */
export function toast(text, undo) {
  covered();
  state.toast = { text, undo };
  paint();
  fade(state.tab === 'case' ? 4000 : 5000);
}
export function clearToast() {
  covered();
  clearTimeout(toastTimer);
  state.toast = null;
  paint();
}

export function remember(id) {
  state.recents = [id, ...state.recents.filter(x => x !== id)].slice(0, 8);
  persist();
}
export function forgetRecents() {
  state.recents = [];
  persist();
  paint();
}
export function setPrs(p) {
  edit(c => {
    c.prs = p;
  });
}
const put = (c, side, l) => {
  if (side === 'offer' && c.offer) c.offer = l;
  else c.charges = l;
};
export function addCharge(spec, facts, { quiet } = {}) {
  const c = newCharge(spec, facts),
    id = state.current.id,
    side = state.current.side;
  edit(x => {
    listOf(x).push(c);
  });
  const undo = () => {
    if (state.open?.uid === c.uid) state.open = { spec, facts: facts || {} };
    onCase(id, x => {
      put(
        x,
        side,
        listOf(x, side).filter(k => k.uid !== c.uid),
      );
    });
  };
  if (!quiet)
    toast(
      (side === 'offer' ? 'Added to the offer as charge ' : 'Added as charge ') + listOf(state.current).length,
      undo,
    );
  return c.uid;
}
export function removeCharge(uid) {
  const id = state.current.id,
    side = state.current.side,
    at = listOf(state.current).findIndex(c => c.uid === uid),
    gone = listOf(state.current)[at];
  if (!gone) return;
  if (state.open?.uid === uid) state.open = null;
  edit(x => {
    put(
      x,
      side,
      listOf(x, side).filter(c => c.uid !== uid),
    );
  });
  toast('Charge removed', () =>
    onCase(id, x => {
      const l = [...listOf(x, side)];
      l.splice(Math.min(at, l.length), 0, gone);
      put(x, side, l);
    }),
  );
}
export function patchCharge(uid, fn) {
  edit(x => {
    const c = findCharge(x, uid);
    if (c) fn(c);
  });
}

/* The offer starts as a copy of the charges. The charges as filed stay as they are. */
export function setSide(side) {
  state.open = null;
  edit(x => {
    if (side === 'offer' && !x.offer) x.offer = structuredClone(x.charges).map(c => ({ ...c, uid: newUid() }));
    x.side = side;
    x.page = 0;
  });
}
export function dropOffer() {
  const id = state.current.id,
    offer = state.current.offer;
  state.open = null;
  edit(x => {
    x.offer = null;
    x.side = 'charged';
    x.page = 0;
  });
  toast('Offer removed', () =>
    onCase(id, x => {
      x.offer = offer;
      x.side = 'offer';
    }),
  );
}
/* What has been covered in court, kept with the case. A line whose figure changes is a new line, so its check does not carry over. */
export function say(key) {
  edit(x => {
    const s = { ...(x.said || {}) };
    if (s[key]) delete s[key];
    else s[key] = 1;
    x.said = s;
  });
}
export function clearSaid() {
  const id = state.current.id,
    said = state.current.said;
  edit(x => {
    x.said = {};
  });
  toast('Checks cleared', () =>
    onCase(id, x => {
      x.said = said;
    }),
  );
}
export function setPage(n) {
  if (state.current.page !== n)
    edit(x => {
      x.page = n;
    });
}

/* A case with no name is listed by the time it was last changed. */
export const caseName = c =>
  c.label.trim() ||
  'Unnamed, ' +
    new Date(c.updated || Date.now()).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
const filled = c => c.charges.length > 0 || (c.offer || []).length > 0;
/* A case joins the saved list once it is named, or once it is set aside with charges in it. It stays there, name or no name, until it is deleted or emptied. */
function keepCase() {
  const c = state.current,
    i = state.cases.findIndex(x => x.id === c.id);
  if (!c.label.trim() && (i < 0 || !filled(c))) {
    if (i >= 0) state.cases = state.cases.filter(x => x.id !== c.id);
    return;
  }
  state.cases = i >= 0 ? state.cases.map(x => (x.id === c.id ? c : x)) : [c, ...state.cases];
}
/* Turning to another case never loses the one on screen. */
function turnTo(next) {
  const before = state.current,
    aside = filled(before) && !state.cases.some(x => x.id === before.id);
  if (aside) state.cases = [before, ...state.cases];
  state.current = next;
  state.open = null;
  persist();
  paint();
  if (aside)
    toast(`Kept in Saved cases as “${caseName(before)}”`, () => {
      state.cases = state.cases.filter(x => x.id !== before.id);
      state.current = before;
      state.open = null;
      persist();
      paint();
    });
}
export function newCase() {
  turnTo(blank());
}
export function openCase(id) {
  const c = state.cases.find(x => x.id === id);
  if (c && state.current.id !== id) turnTo(structuredClone(c));
}
/* Gives back the way to undo it. The list keeps the row in place, so a second tap cannot delete the next client's case. */
export function deleteCase(id) {
  const at = state.cases.findIndex(c => c.id === id),
    gone = state.cases[at],
    open = state.current.id === id;
  if (!gone) return null;
  state.cases = state.cases.filter(c => c.id !== id);
  if (open) {
    state.current = blank();
    state.open = null;
  }
  persist();
  paint();
  return () => {
    if (!state.cases.some(c => c.id === id)) {
      const l = [...state.cases];
      l.splice(Math.min(at, l.length), 0, gone);
      state.cases = l;
    }
    if (open && !state.current.charges.length && !state.current.label.trim()) state.current = structuredClone(gone);
    persist();
    paint();
  };
}
export function eraseAll() {
  state.cases = [];
  state.recents = [];
  state.current = blank();
  state.open = null;
  state.query = '';
  state.view = {};
  persist();
  clearShared(0);
  toast('Saved cases, recent charges and the open case were erased');
}
