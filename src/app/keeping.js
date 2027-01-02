/* Where a case is kept: in this window alone, or on the device. New work stays in the window until someone presses Keep, and what is on the device stays there until someone erases it.
   store.js holds what is on the screen. This file moves it between the screen and the two stores (platform.js), and puts it together with what other windows of the same browser wrote (disk.js, merge.js). There is no screen here. */
import { clearShared, device, lock, nameOfKey, native, session, windows } from './platform.js';
import { DATA, newWindow, openDisk } from './disk.js';
import { mergeCase, openSplits, same } from './merge.js';
import {
  compared,
  isCase,
  isCharge,
  listed,
  opened,
  pack,
  packOne,
  stamp,
  unpack,
  unpackOne,
  unread,
} from './saved.js';
import { lineId, lineName, listOf } from './model.js';
import { isOut } from './counts.js';

const parse = raw => {
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};
/* What a person entered, without what the app notes beside it. */
const content = ({ id, rev, seen, by, era, side, page, updated, law, shown, ...x }) => x;
const HALF_HOUR = 18e5,
  TABS = ['charges', 'case', 'matrix', 'guide'];
/* Why a case has no report and no court view for now. */
export const waitsFor = c => (openSplits(c).length ? 'conflict' : unread(c) ? 'review' : '');

/* state: the app's state. blank(): an empty case. paint(): draws the screens. say(what, …): a message, in the words of store.js. */
export function openKeeping({ state, blank, paint, say }) {
  const me = newWindow(),
    BLANK = { ...blank(), id: 'blank', law: null },
    NOTHING = content(pack(BLANK)),
    disk = openDisk({ store: device, lock, me, fits: isCase, norm: x => pack(listed(x, BLANK)) }),
    /* IDs of kept cases with changes that the device does not have yet, each with the number of its last change. */
    dirty = new Map(),
    /* Cases that were taken out here and are still on the device. */
    drops = new Map(),
    /* IDs this window had before it was reloaded. */
    earlier = new Set(parse(session.get('windows')) || []);
  let changes = 0,
    patch = null,
    placed = false,
    clean = false,
    forgot = false,
    quiet = false,
    /* Another window wrote while this one was erasing. */
    missed = false,
    soon = 0,
    saver = 0,
    /* When the first change was made that the next save takes along. */
    since = 0;

  const isEmpty = c => same(content(pack(c)), NOTHING),
    /* A case that belongs on the device. stored: one that was read there again after it was written. */
    isKept = id => disk.has(id),
    stored = id => !!disk.baseOf(id),
    find = id =>
      state.current.id === id
        ? state.current
        : [...state.cases, ...state.loose].find(x => x.id === id) || drops.get(id),
    without = (l, id) => l.filter(x => x.id !== id),
    touch = id => void (disk.has(id) && dirty.set(id, ++changes));
  /* Puts a newer copy of a case wherever the window has it. */
  function put(c) {
    if (state.current.id === c.id) state.current = c;
    const swap = l => (l.some(x => x.id === c.id) ? l.map(x => (x.id === c.id ? c : x)) : l);
    state.cases = swap(state.cases);
    state.loose = swap(state.loose);
  }
  /* A case on the screen is compared with the figures it was saved with. */
  const onScreen = c => compared(c);
  /* Figures and other windows can change what is on the screen, and nobody should show a result in court that waits for an answer. */
  const settleScreen = () => {
    if (state.court && (waitsFor(state.current) || !listOf(state.current).some(x => !isOut(x)))) state.court = false;
  };

  /* ---- what this window has to let go ---- */
  /* The keys of this window's store. The first three hold cases. */
  const CASES = ['current', 'loose', 'unsaved'],
    KEYS = [...CASES, 'recents', 'place', 'windows'],
    /* What stood under a key when someone cleared or erased it: { text, id }, with the ID of the case that was cleared, or none after an erase. No text: it could not be read. It stays here until the store has been read again without it. */
    olds = new Map(),
    /* The IDs of the cases that a reload must not open, because the store may still hold them. */
    shut = new Set(),
    idsIn = text => {
      const x = parse(text);
      return [x, ...(Array.isArray(x) ? x : []), ...((x && x.list) || []).map(y => y && y.mine)]
        .map(y => y && y.id)
        .filter(id => typeof id === 'string');
    };
  /* Whether their IDs were written down for a reload. */
  let written = false;
  /* Notes what stands there before it goes. id: only an entry with that case in it. A store that never opened in this page has nothing of a case that began in it. */
  function note(keys, id = null) {
    for (const k of keys) {
      const text = session.read(k);
      if (text === undefined ? !olds.has(k) && (!id || session.opened()) : text && (!id || idsIn(text).includes(id)))
        olds.set(k, { text, id });
    }
  }
  /* Whether an old entry may still be there: the same text, or a store that cannot be read. */
  function lingers() {
    for (const [k, { text }] of [...olds]) {
      const now = session.read(k);
      if (now !== undefined && (text === undefined ? now === null : now !== text)) olds.delete(k);
    }
    return olds.size > 0;
  }
  /* Writes down which cases a reload must not open: in this window, or on the device where the window does not take it. True if one of them has it. */
  async function seal() {
    const mine = new Set([state.current, ...state.loose, ...state.cases].map(c => c.id));
    for (const [k, { text }] of olds) if (CASES.includes(k)) idsIn(text).forEach(id => shut.add(id));
    mine.forEach(id => shut.delete(id));
    const text = JSON.stringify([...shut].slice(-60));
    written = true;
    /* Cases that nobody could ever read have no ID here. */
    if ([...olds.values()].some(x => x.text === undefined) && !session.opened()) return false;
    if (session.set('out', text)) return true;
    try {
      await device.set('out', text);
      return (await device.get('out')) === text;
    } catch {
      return false;
    }
  }
  async function unseal() {
    shut.clear();
    written = false;
    session.del('out');
    try {
      if (await device.get('out')) await device.del('out');
    } catch {
      /* it names cases that are gone */
    }
  }
  /* The warning ends once nothing old is there any more. */
  function released() {
    const x = state.left;
    if (x && x.here) state.left = x.left.length || x.temporary ? { ...x, here: false } : null;
    if (shut.size || written) unseal();
  }
  /* Looks again after something was taken out. → whether an old case may still be in this window. The screen says so until it is gone. */
  async function lookHere() {
    if (!lingers()) {
      released();
      return false;
    }
    const safe = await seal();
    state.left = { left: [], told: true, temporary: false, ...state.left, here: true, shut: safe };
    return true;
  }

  /* ---- this window ---- */
  const texts = new WeakMap(),
    textOf = c => {
      if (!texts.has(c)) texts.set(c, JSON.stringify(stamp(pack(c), BLANK)));
      return texts.get(c);
    };
  const keepHere = (key, text) => (text === null ? (session.del(key), true) : session.set(key, text));
  /* What belongs to this window alone. False when a reload would lose it. */
  function toWindow() {
    const c = state.current,
      /* Also an empty case, while the device has others: a reload must not put one of those in its place. */
      own = !isKept(c.id) && (!isEmpty(c) || state.cases.length > 0),
      unsaved = [...dirty.keys()].map(find).filter(Boolean);
    const ok = [
      keepHere('current', own ? textOf(c) : null),
      keepHere('loose', state.loose.length ? `[${state.loose.map(textOf).join()}]` : null),
      /* Changes that the device did not take, with the version they were made to. */
      keepHere(
        'unsaved',
        state.trouble && unsaved.length
          ? JSON.stringify({ era: disk.era(), list: unsaved.map(x => ({ mine: pack(x), base: disk.baseOf(x.id) })) })
          : null,
      ),
      keepHere('recents', JSON.stringify(state.recents.map(lineName).filter(Boolean))),
      keepHere(
        'place',
        JSON.stringify({
          tab: state.tab,
          open: packOne(state.open),
          court: state.court,
          query: state.query,
          id: c.id,
        }),
      ),
    ];
    state.fragile = !(ok[0] && ok[1] && ok[2]);
    if (state.fragile) say('fragile');
    /* New work has taken the place of what the store did not let go. */
    if (state.left && state.left.here && !lingers()) released();
  }

  /* ---- the device ---- */
  /* The screen that was open, for the next start. It names nothing but a kept case. */
  const place = () =>
    isKept(state.current.id)
      ? {
          at: Date.now(),
          tab: state.tab,
          open: state.open && state.open.uid ? { uid: state.open.uid } : null,
          court: state.court,
        }
      : undefined;
  function work() {
    const cases = new Map();
    for (const id of [...dirty.keys()]) {
      const c = find(id);
      if (c && isKept(id) && !drops.has(id)) cases.set(id, pack(c));
      else dirty.delete(id);
    }
    return {
      marks: new Map(dirty),
      patch,
      drops: [...drops.keys()],
      put: cases,
      era: disk.era(),
      job: {
        put: cases,
        drop: [...drops.keys()],
        open: isKept(state.current.id) ? state.current.id : null,
        settings: patch,
        place: place(),
        recents: forgot ? null : undefined,
        finish: x => stamp(x, BLANK),
      },
    };
  }
  /* What came of it. Returns whether everything is on the device. */
  function took(w, r) {
    const before = state.current;
    if (w && r.got) {
      for (const [id, v] of r.got) {
        if (dirty.get(id) === w.marks.get(id)) dirty.delete(id);
        const mine = find(id);
        if (!mine) continue;
        const now = pack(mine),
          sent = w.put.get(id),
          next = same(now, sent) ? v : mergeCase(sent, now, v, me).value;
        if (!same(content(next), content(now))) put(unpack(next, BLANK));
      }
      if (r.ok || !r.bad.includes('settings'))
        if (w.patch && patch) {
          const rest = Object.entries(patch).filter(([k, v]) => w.patch[k] !== v);
          patch = rest.length ? Object.fromEntries(rest) : null;
        }
      if (r.ok) {
        placed = forgot = false;
        for (const id of w.drops) {
          if (r.moved.includes(id)) back(id);
          else if (drops.has(id)) drops.delete(id);
          /* Undo was pressed while the device was at work. */ else if (find(id)) {
            disk.begin(id);
            touch(id);
            persist();
          }
        }
      }
      if (r.erased) state.recents = [];
      if (r.lost.length) gone(r.lost, r.erased);
    }
    const was = state.trouble,
      waiting = dirty.size || drops.size || patch;
    state.trouble = r.ok || !waiting ? null : { full: !!r.full, off: !!r.off, drop: drops.size > 0 };
    /* Saving also takes out cases from before an erase. What is still there is named. */
    if (r.ok && (clean || state.left)) {
      const { told = true, temporary = false, here = false, left: old = [] } = state.left || {},
        left = DATA.filter(k =>
          k === 'cases' || k === 'current' ? r.bad.includes(k) || (old.includes(k) && !told) : old.includes(k),
        );
      clean = left.length > 0;
      state.left = clean || temporary || here ? { ...state.left, left, told, temporary, here } : null;
    }
    if (state.trouble || was || r.erased || r.lost.length) toWindow();
    if (state.trouble && !was && !quiet) say('unsaved', r.full);
    if (state.current !== before) {
      settleScreen();
      taken(before);
    }
    if (state.current !== before || was || state.trouble) paint();
    return r.ok;
  }
  /* A case that was to go stays, because another window has just changed it. */
  function back(id) {
    const c = drops.get(id);
    drops.delete(id);
    if (!c) return;
    if (!state.cases.some(x => x.id === id)) state.cases = [c, ...state.cases];
    say('moved');
    look();
  }
  /* Cases that another window took out. A change that was not saved yet is not thrown away: that case stays in this window alone. */
  function gone(ids, erased) {
    let kept = 0,
      open = false;
    for (const id of ids) {
      const c = find(id),
        changed = dirty.has(id);
      dirty.delete(id);
      drops.delete(id);
      disk.end(id);
      state.cases = without(state.cases, id);
      if (!c) continue;
      if (state.current.id === id) {
        open = true;
        if (!changed) {
          state.current = blank();
          state.open = null;
        }
      } else if (changed) state.loose = [c, ...state.loose];
      if (changed) kept++;
    }
    if (kept) say('orphan', erased);
    else if (open) say('gone', erased);
    settleScreen();
  }
  /* Another window took a charge or the whole offer out of the case on the screen. was: the case before that. A page or a sheet about it closes, so this says why, and it does not open again by itself when the charge comes back. Another offer in the place of the old one starts without the rows of what had left the old one. */
  function taken(was) {
    const c = state.current,
      left = k => !!was[k] && !!c[k] && was[k].some(x => !c[k].some(y => y.uid === x.uid)),
      stays = was.offer?.length && c.offer?.some(y => was.offer.some(x => x.uid === y.uid));
    if (c.id !== was.id) return;
    const other = !!was.offer && !stays && !(c.offer && !was.offer.length);
    if (!(other || left('charges') || left('offer'))) return;
    if (other) {
      const { [c.id + '|offer']: old, ...rows } = state.held.rows || {};
      state.held = { ...state.held, rows };
    }
    if (state.open?.uid && ![...c.charges, ...(c.offer || [])].some(x => x.uid === state.open.uid)) state.open = null;
    if (other) say('offerTaken', !!c.offer);
    else say('taken');
  }
  const busy = () => dirty.size > 0 || drops.size > 0 || !!patch || placed || clean || forgot;
  async function save() {
    clearTimeout(saver);
    saver = 0;
    toWindow();
    if (!busy()) return true;
    let w = null;
    const r = await disk.commit(() => (w = work()).job);
    return took(w, r);
  }
  /* A quarter of a second after a change, in case more follows. Changes without a pause between them do not put it off for more than a second. */
  function persist() {
    const at = Date.now();
    if (!saver) since = at;
    else if (at - since > 750) return;
    clearTimeout(saver);
    saver = setTimeout(save, 250);
  }
  /* The page is going away, and nothing after this line may run. */
  function now() {
    clearTimeout(saver);
    saver = 0;
    toWindow();
    if (!busy()) return;
    const w = work(),
      r = disk.now(() => w.job);
    if (r) took(w, r);
  }

  /* ---- other windows ---- */
  function look() {
    clearTimeout(soon);
    soon = setTimeout(takeUp, 40);
  }
  /* A case that this window has for itself alone and another window has kept, as after a tab was duplicated. Neither version is taken over the other. */
  const joined = (mine, theirs) => {
    const { value } = mergeCase(null, mine, theirs, me);
    return { value, more: !same(content(value), content(theirs)) };
  };
  /* Takes up what another window saved. Where both changed one thing, both values stay in the case until someone takes one. */
  function takeUp() {
    if (state.erasing) missed = true;
    if (!state.ready || native || state.erasing) return;
    missed = false;
    const alone = new Map([state.current, ...state.loose].filter(c => !isKept(c.id)).map(c => [c.id, pack(c)]));
    let t;
    try {
      t = disk.take(id => (find(id) ? pack(find(id)) : disk.baseOf(id)));
    } catch {
      return;
    }
    const before = state.current;
    for (const [id, v] of t.got) {
      if (drops.has(id)) back(id);
      if (alone.has(id)) {
        const { value, more } = joined(alone.get(id), v),
          c = unpack(value, BLANK);
        put(c);
        state.loose = without(state.loose, id);
        state.cases = [c, ...without(state.cases, id)];
        if (more) touch(id);
      } else if (find(id)) put(unpack(v, BLANK));
      else {
        const c = unpack(v, BLANK);
        if (!isEmpty(c)) state.cases = [c, ...state.cases];
      }
    }
    if (state.current !== before) state.current = onScreen(state.current);
    t.again.forEach(touch);
    if (t.lost.length) gone(t.lost, t.erased);
    const order = [...t.held.cases.keys()],
      at = c => order.indexOf(c.id);
    state.cases = [...state.cases].sort((a, b) => at(a) - at(b));
    if (t.held.settings) state.settings = { ...state.settings, ...t.held.settings, ...patch };
    /* A window that had not heard of an erase wrote an old case back. No window opens it, and the save below takes it out. */
    if (disk.undone(t.held)) clean = true;
    if (t.erased) state.recents = [];
    settleScreen();
    taken(before);
    if (dirty.size || clean || t.erased) persist();
    paint();
  }
  /* Before a report is made: everything here is written, and everything other windows wrote is read. */
  async function fresh() {
    if (saver || dirty.size) await save();
    takeUp();
    if (dirty.size) await save();
  }

  /* ---- Keep, Clear, erase ---- */
  /* Puts a case of this window on the device. True once it has been read there again. A second press waits for the first. */
  const going = new Map();
  function keep(id = state.current.id) {
    if (!going.has(id))
      going.set(
        id,
        take(id).finally(() => going.delete(id)),
      );
    return going.get(id);
  }
  async function take(id) {
    const c = find(id);
    if (!c || isKept(id)) return true;
    state.trouble = null;
    disk.begin(id);
    touch(id);
    state.loose = without(state.loose, id);
    state.cases = [c, ...state.cases];
    quiet = true;
    await save();
    quiet = false;
    if (stored(id)) {
      state.refused = null;
      paint();
      return true;
    }
    /* Taken out again before it was there. */
    if (!find(id) || drops.has(id)) return false;
    /* Not there, so it goes on belonging to this window alone. */
    const { full } = state.trouble || {};
    disk.end(id);
    dirty.delete(id);
    state.trouble = null;
    state.refused = { id, full: !!full };
    state.cases = without(state.cases, id);
    if (state.current.id !== id) state.loose = [find(id) || c, ...state.loose];
    toWindow();
    paint();
    return false;
  }
  /* Takes everything out of the device, this window and the phone's cache, then reads all three again.
     rest: only what an earlier try left behind. What was entered since then stays. */
  async function erase({ rest = false } = {}) {
    const was = state.left;
    /* Only this window still holds something, so the device is left alone. */
    if (rest && was && was.here && !was.left.length && !was.temporary && was.told) {
      const here = await empty();
      paint();
      return { left: [], told: true, temporary: false, here, shut: !!(state.left && state.left.shut), windows: 0 };
    }
    clearTimeout(saver);
    saver = 0;
    state.erasing = true;
    paint();
    const later = rest ? state.cases : [],
      /* What was entered since the first try goes straight back. */
      out = async () => {
        const r = await disk.erase();
        later.forEach(c => {
          disk.begin(c.id);
          touch(c.id);
        });
        if (later.length) await save();
        return r;
      },
      standing = async () => {
        try {
          return await disk.back();
        } catch {
          return DATA;
        }
      };
    dirty.clear();
    drops.clear();
    let r = await out();
    if (rest) state.damaged = false;
    else {
      [state.current, ...state.loose, ...state.cases].forEach(c => shut.add(c.id));
      note(session.keys() || KEYS);
      Object.assign(state, {
        cases: [],
        loose: [],
        recents: [],
        current: blank(),
        open: null,
        query: '',
        view: {},
        trouble: null,
        refused: null,
        damaged: false,
      });
    }
    const temporary = !(await clearShared()),
      here = await empty();
    /* Another window may have been writing its last change. It has heard of the erase by now, so what stands there again is taken out once more. What is there after that is named. */
    const far = await others.ask();
    let again = await standing();
    if (again.some(k => !r.left.includes(k))) {
      r = await out();
      again = await standing();
    }
    state.erasing = false;
    if (missed) look();
    const left = DATA.filter(k => r.left.includes(k) || again.includes(k));
    state.left = left.length || temporary || here ? { ...state.left, left, told: r.told, temporary, here } : null;
    /* How the app looks stays, and a change of it that was still waiting too. */
    if (patch) persist();
    paint();
    return {
      left,
      told: r.told,
      temporary,
      here,
      shut: !!(state.left && state.left.shut),
      windows: far.filter(n => n > 0).length,
    };
  }
  /* Takes what was noted out of this window and looks again. What was entered since then goes straight back. */
  async function empty() {
    note([...olds].filter(([, x]) => x.text === undefined).map(([k]) => k));
    [...olds.keys()].forEach(session.del);
    const here = await lookHere();
    if (state.ready) toWindow();
    return here;
  }
  const others = windows(() => [state.current, ...state.loose].filter(c => !isKept(c.id) && !isEmpty(c)).length);

  /* ---- the start ---- */
  async function boot() {
    others.listen();
    const held = await disk.look(),
      here = k => parse(session.get(k)),
      unsaved = here('unsaved'),
      at = here('place') || {},
      own = here('current'),
      names = l => (Array.isArray(l) ? l.map(lineId).filter(x => x !== null) : []),
      /* Cases that were cleared or erased while this window did not let them go. None is opened. */
      closed = new Set([...(here('out') || []), ...(parse(await textAt('out')) || [])]),
      isOpen = x => isCase(x) && !closed.has(x.id);
    session.set('windows', JSON.stringify([...earlier, me].slice(-12)));
    if (held) {
      state.cases = [...held.entries.values()].map(x => listed(x, BLANK)).filter(c => !isEmpty(c));
      if (held.settings) state.settings = { ...state.settings, ...held.settings };
      state.damaged = !!held.damaged || !!(await textAt('unread'));
      clean = disk.undone(held);
    } else state.trouble = { off: true, bad: [] };
    state.loose = (here('loose') || []).filter(isOpen).map(x => listed(x, BLANK));
    state.recents = [...new Set([...names(here('recents')), ...names(held && held.recents)])].slice(0, 8);
    /* Changes from before a reload that the device had not taken. */
    for (const { mine, base } of (unsaved && unsaved.list) || []) {
      if (!isOpen(mine)) continue;
      const c = listed(mine, BLANK);
      disk.resume(c.id, base, unsaved.era);
      if (find(c.id)) put(c);
      else state.cases = [c, ...state.cases];
      touch(c.id);
    }
    /* The case of this window, then the one this window had open, then the one the device had open last. */
    const byId = id => [...state.cases, ...state.loose].find(x => x.id === id);
    if (isOpen(own) && !isKept(own.id)) state.current = listed(own, BLANK);
    else {
      if (isOpen(own) && byId(own.id)) {
        const { value, more } = joined(pack(listed(own, BLANK)), pack(byId(own.id)));
        put(unpack(value, BLANK));
        if (more) touch(own.id);
      }
      state.current = byId(at.id) || byId(held && held.open) || state.current;
    }
    state.loose = without(state.loose, state.current.id);
    const far = held && held.place,
      /* A phone may close an app it is not showing. Within half an hour it opens where it was, in court view too. */
      screen = at.tab ? at : far && Date.now() - far.at < HALF_HOUR ? far : {};
    if (TABS.includes(screen.tab)) {
      const o = screen.open;
      state.tab = screen.tab;
      state.open = isCharge(o)
        ? unpackOne(o)
        : o && listOf(state.current).some(x => x.uid === o.uid)
        ? { uid: o.uid }
        : null;
      state.query = screen.query || '';
      state.court = !!screen.court;
    }
    state.current = onScreen(state.current);
    settleScreen();
    state.ready = true;
    /* Taken out now, or named again on the screen. */
    if (closed.size) {
      closed.forEach(id => {
        shut.add(id);
        note(CASES, id);
      });
      await empty();
    }
    paint();
    if (dirty.size || clean) persist();
  }
  const textAt = async key => {
    try {
      return (await device.get(key)) || null;
    } catch {
      return null;
    }
  };

  if (globalThis.document?.addEventListener) {
    /* Leaving the app must not lose the last tap. */
    document.addEventListener('visibilitychange', () => {
      if (!state.ready || state.erasing) return;
      if (document.hidden) {
        placed ||= !!place();
        save();
      } else takeUp();
    });
    addEventListener('pagehide', () => {
      if (state.ready && !state.erasing) native ? save() : now();
    });
  }
  /* In a browser, several windows share one store. Each takes up what the others saved. */
  if (globalThis.window?.addEventListener && !native) {
    addEventListener('storage', e => {
      const name = nameOfKey(e.key);
      if (name === 'gone') disk.heard(e.newValue);
      /* No key at all: the whole store was cleared. */
      if (!e.key || (name && name !== 'place')) look();
    });
    addEventListener('pageshow', e => {
      if (e.persisted) takeUp();
    });
  }

  return {
    me,
    boot,
    save,
    persist,
    fresh,
    keep,
    erase,
    isKept,
    stored,
    isEmpty,
    /* The same work: one case, one side of it and the same entries, whatever window wrote it last. Two cases can hold the same entries, and the two sides of one case are two reports. */
    sameWork: (a, b) => a.id === b.id && a.side === b.side && same(content(pack(a)), content(pack(b))),
    find,
    put,
    touch,
    onScreen,
    /* Whether a value came from this window, before a reload too. */
    mine: by => by === me || earlier.has(by),
    settings(p) {
      patch = { ...patch, ...p };
      persist();
    },
    /* The charges looked up, those that an earlier version left on the device too. */
    forget() {
      state.recents = [];
      forgot = true;
      persist();
    },
    /* The screen changed, and nothing else. */
    turned() {
      if (place()) placed = true;
      persist();
    },
    /* Takes a case out. Returns the way to put it back. */
    drop(c) {
      note(CASES, c.id);
      shut.add(c.id);
      if (isKept(c.id)) {
        drops.set(c.id, c);
        dirty.delete(c.id);
      }
      state.cases = without(state.cases, c.id);
      state.loose = without(state.loose, c.id);
      persist();
    },
    /* Saves, then looks for a case that was just taken out. → stuck: the device did not let it go. back: another window had just changed it, so it stays. here: this window may still hold it. */
    async sure(id) {
      await save();
      const here = shut.has(id) && (await lookHere()),
        stuck = drops.has(id);
      paint();
      return { stuck, back: !stuck && isKept(id), here };
    },
    /* Undo: the case belongs to this window again, so its old entry is no leftover and a reload may open it. */
    again(id) {
      for (const [k, x] of [...olds]) if (x.id === id || idsIn(x.text).includes(id)) olds.delete(k);
      shut.delete(id);
      if (olds.size) seal();
      else released();
    },
    /* Puts a case back that was on the device. */
    restore(c, at) {
      if (drops.has(c.id)) drops.delete(c.id);
      else disk.begin(c.id);
      touch(c.id);
      const l = without(state.cases, c.id);
      l.splice(Math.min(at, l.length), 0, c);
      state.cases = l;
      persist();
    },
  };
}
