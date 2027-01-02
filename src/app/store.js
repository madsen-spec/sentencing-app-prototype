import { useState, useLayoutEffect } from 'preact/hooks';
import { ONLY_HERE, native } from './platform.js';
import { specOf } from '../engine/index.mjs';
import {
  addedWords,
  newCharge,
  newUid,
  listOf,
  findCharge,
  own,
  bySheet,
  withOwn,
  withScore,
  withWhy,
  withAnswers,
  sameCounts,
  scoreChange,
  seenOf,
  withSeen,
  toldIn,
} from './model.js';
import { blankHistory } from '../engine/history.mjs';
import { childAnswer } from '../engine/duties.mjs';
import { blankRisks } from '../engine/risks.mjs';
import { blankPlea, blankSide } from './hearing.js';
import { mark, renew, takeOff } from './checks.js';
import { printedNumber } from './counts.js';
import { sameEntries } from './draft.js';
import { apart, mergeCase, same, settle } from './merge.js';
import { waitingFor } from './choice.js';
import { LAW, accept, answer, differences, dropAside, pack, unpack } from './saved.js';
import { openKeeping } from './keeping.js';
import { dropReports } from './issue/kept.js';
import { dropInterview, dropInterviews, dropLost, interviewOf, keepInterview } from './form/record.js';
import { keepReminders } from './reminders.js';

const blank = () => ({
  id: newUid(),
  label: '',
  prs: null,
  prsBasis: '',
  charges: [],
  offer: null,
  side: 'charged',
  profile: {},
  /* Facts that reach every charge on both sides. A blank date or answer means not known. */
  dates: { offense: '', hearing: '', sentencing: '' },
  history: blankHistory(),
  /* The plea hearing and the agreement (plea.js), what has been gone over in court, and the sets of checks that were taken off (checks.js). */
  plea: blankPlea(),
  checks: {},
  past: [],
  /* What can start a deadline (duties.js), and the charges that were filed and later left the list: a notice their arrest started does not end with them. */
  events: [],
  was: [],
  /* Guns, custody, protection orders and contempt cases: facts that stand apart from the charges (engine/risks.mjs). */
  risks: blankRisks(),
  page: 0,
  updated: 0,
  /* The version of the rules that worked it out (saved.js). */
  law: LAW,
});
export const state = {
  ready: false,
  tab: 'charges',
  open: null,
  held: {},
  /* The rows that stand open on a page (useOpened). */
  opened: {},
  court: false,
  query: '',
  view: {},
  toast: null,
  current: blank(),
  /* The last change of a score, for the Undo beside the row of scores (screens/Score.jsx): { was: the case before it, undo }. In memory only. */
  scored: null,
  /* The cases on the device, and those set aside in this window alone (keeping.js). */
  cases: [],
  loose: [],
  recents: [],
  /* What went wrong with saving or erasing and is still so. */
  trouble: null,
  refused: null,
  left: null,
  damaged: false,
  fragile: false,
  erasing: false,
  waiting: '',
  settings: { theme: 'auto', big: false, welcomed: false },
};
const subs = new Set();
let changes = 0;
const paint = () => {
  /* The Undo of a score ends here, beside the scores and in its message, whatever changed one of them: a tap, an answer, a charge that left, another case, an erase or another window. */
  if (isOver(state.toast?.undo)) state.toast = null;
  if (isOver(state.scored?.undo)) state.scored = null;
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
  const elsewhere = 'tab' in patch && patch.tab !== state.tab;
  if (elsewhere || ('open' in patch && whatIs(patch.open) !== whatIs(state.open))) state.held = {};
  /* A charge starts with every row closed each time it is opened from its list. One that goes from the search into the case is still the same page. */
  if ('open' in patch && !elsewhere && whatIs(patch.open) !== whatIs(state.open)) {
    const now = state.opened[state.tab];
    state.opened = {
      ...state.opened,
      [state.tab]: patch.open?.added && now ? { ...now, of: whatIs(patch.open) } : null,
    };
  }
  if ('court' in patch && patch.court !== state.court) {
    covered();
    clearTimeout(toastTimer);
    state.toast = null;
  }
  if (patch.tab === 'case' && state.tab !== 'case' && state.toast?.undo) fade(2000);
  Object.assign(state, patch);
  if (state.ready && ['tab', 'open', 'court', 'query'].some(k => k in patch)) keeping.turned();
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
/* The rows that someone opened on a page. They are still open after a look at another screen, so that the page is found again as it was left. page: a name, and for a charge the name of the tab it is open in. of: what the page is about. Another case starts with every row closed. */
export function useOpened(page, of = '') {
  const s = useStore(),
    now = s.opened[page],
    rows = now && now.of === of ? now.rows : {};
  return [
    rows,
    more => {
      const p = state.opened[page];
      state.opened = { ...state.opened, [page]: { of, rows: { ...(p && p.of === of ? p.rows : {}), ...more } } };
      paint();
    },
  ];
}
/* What is being entered in an open sheet. It is held apart from the case until Save, and like the sheet it outlives a turned tablet. change(fn) lets fn alter a copy. from: the case as it was at the first change, for saveDraft. first: what the sheet showed before it, for isTouched. */
export function useDraft(key, from) {
  const [d, put] = useHeld(key, null),
    now = d || from;
  return [
    now,
    fn => {
      const next = structuredClone(now);
      fn(next);
      if (!d)
        state.held = {
          ...state.held,
          from: { ...state.held.from, [key]: state.current },
          first: { ...state.held.first, [key]: now },
        };
      put(next);
    },
  ];
}
export const dropDraft = key => {
  const { [key]: gone, ...rest } = state.held,
    { [key]: old, ...from } = rest.from || {},
    { [key]: shown, ...first } = rest.first || {};
  state.held = { ...rest, from, first };
};
/* Whether the entries of a sheet differ from what it showed when it opened. as(d): what Save would keep of them. */
export const isTouched = (key, as = d => d) =>
  !!state.held[key] && !sameEntries(as(state.held[key]), as((state.held.first || {})[key]));
/* Save in such a sheet. Its changes belong to the case as it was at the first of them, in whichever of its drafts that was. What another window has changed since then stays (merge.js). */
let ground = null;
export function saveDraft(keys, fn) {
  ground =
    keys
      .map(k => (state.held.from || {})[k])
      .filter(Boolean)
      .sort((a, b) => a.updated - b.updated)[0] || null;
  try {
    return fn();
  } finally {
    ground = null;
  }
}
/* The filter and length of a result list belong to its search, so Back returns to the same list. */
const VIEW = { grade: null, more: 40, plain: false, read: '', all: false, parts: {} };
export const viewOf = q => (state.view.q === q ? state.view : { q, ...VIEW });
export const setView = (q, patch) => {
  state.view = { ...viewOf(q), ...patch };
  paint();
};

/* ---- saving ---- */
/* Said only when there is a case to lose. Said again a minute later if it is still true, or at the next change if something covered it before it could be read. */
const NO_ROOM = native
  ? 'This device did not save the case. It is lost when the app closes.'
  : 'This browser did not save the case. It is lost when this page closes or reloads.';
let warned = 0;
const covered = () => {
  if (state.toast?.text === NO_ROOM && Date.now() - warned < 2000) warned = 0;
};
const GONE = { true: 'Saved cases were erased in another window.', false: 'This case was deleted in another window.' };
const SAY = {
  fragile() {
    if (Date.now() - warned < 6e4) return;
    toast(NO_ROOM);
    warned = Date.now();
  },
  unsaved: full =>
    toast(
      `This ${native ? 'device' : 'browser'} ${
        full ? 'has no room for' : 'did not save'
      } the last change. ${ONLY_HERE}`,
    ),
  moved: () => toast('Another window has just changed that case, so it was not deleted.'),
  offerTaken: again => toast(`The offer was ${again ? 'replaced' : 'removed'} in another window.`),
  taken: () => toast('A charge was removed in another window.'),
  gone(erased) {
    letGo();
    dropLost(id => !!keeping.find(id));
    toast(GONE[!!erased]);
  },
  orphan(erased) {
    dropLost(id => !!keeping.find(id));
    toast(GONE[!!erased] + ' Your last change is in this window only.');
  },
};
const keeping = openKeeping({ state, blank, paint, say: (what, x) => SAY[what](x) }),
  { persist } = keeping;
const { isKept } = keeping;
export const { boot, fresh, stored: isStored, isEmpty, mine, sameWork, find: caseById } = keeping,
  /* Writes what the device has not taken yet. */
  saveAgain = () => keeping.save();
export { waitsFor } from './keeping.js';

/* Undo takes back one change and nothing else, in whichever case it was made. */
function onCase(id, fn) {
  if (state.current.id === id) return edit(fn);
  const old = keeping.find(id);
  if (!old) return;
  const c = structuredClone(old);
  fn(c);
  renew(c, old);
  take(c);
}
/* Two versions are put together in the form of the store, where each line is named by its record. What is entered here has the time of now, also in a sheet that was opened long before: where two values wait for a choice, each stands with its time. */
const joined = (base, mine, theirs) =>
  unpack(mergeCase(pack(base), pack({ ...mine, updated: Date.now() }), pack(theirs), keeping.me).value, blank());
/* Makes x, a copy, the same as c. */
const become = (x, c) => {
  Object.keys(x).forEach(k => delete x[k]);
  return Object.assign(x, c);
};
const take = c => {
  c.updated = Date.now();
  keeping.put(c);
  keeping.touch(c.id);
  persist();
  paint();
};
/* after: the case right after the change. What has changed since then stays. If another window has changed the same thing, both values wait for a choice. */
const takeBack =
  (before, after, { side, checks } = {}) =>
  () =>
    onCase(before.id, x =>
      become(x, {
        ...joined(after, before, x),
        side: side || x.side,
        page: x.page,
        ...(!checks && { checks: x.checks, past: x.past }),
      }),
    );
export function edit(fn) {
  const old = state.current,
    from = ground && ground.id === old.id ? ground : old;
  let c = structuredClone(from);
  fn(c);
  if (from !== old) c = { ...joined(from, c, old), checks: old.checks, past: old.past };
  renew(c, old);
  take(c);
}
export function settings(patch) {
  state.settings = { ...state.settings, ...patch };
  keeping.settings(patch);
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
/* about: what the message speaks of, so that it can go when that is no longer so. */
export function toast(text, undo, about) {
  covered();
  state.toast = { text, undo, about };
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
  keeping.forget();
  paint();
}
/* ---- the prior record score ----
 * A score belongs to a count, 204 Pa. Code § 303a.2(b)(1). The case holds one score for every charge that has none of its own, on both sides, so changing it can move figures that are not on the screen.
 * askScore is the only way a screen changes it. The first score of a case applies at once, because it replaces nothing. After that, with more than one charge in the case, it opens the sheet that lists what would change (screens/Score.jsx), and nothing is written until someone says yes there.
 * ask = { to, uid, basis, counts, seen, duiTo, sheet }. sheet: it comes from the sheet that works a score out (screens/Guide.jsx). */

const everyCharge = c => [...c.charges, ...(c.offer || [])],
  /* All that belongs to a score. While it is the same, taking back the last change of one leaves everything else as it is. */
  scoreGround = c =>
    JSON.stringify([
      c.id,
      c.prs,
      c.prsBasis,
      c.counts,
      c.prsSeen,
      c.split,
      everyCharge(c).map(x => [x.uid, own(x), x.ownBy, x.ownWhy, toldIn(x.facts)]),
    ]);
/* ground: what the Undo of a score belongs to. */
const isOver = undo => !!undo?.ground && undo.ground !== scoreGround(state.current);
/* In a case with one charge the first score replaced nothing, and another number is one tap away. */
function keepUndo(was, undo) {
  undo.ground = scoreGround(state.current);
  if (was.prs !== null || everyCharge(was).length > 1) state.scored = { was, undo };
  paint();
  return undo;
}
/* A charge can come in with answers about what its score leaves out. They are written in the same change as the score, so that its Undo takes both back. They go along only with the score they were given for, and an answer that the app has just given stays. told: { uid, prs, facts } */
const keepTold = (c, told) => {
  const x = told && findCharge(c, told.uid);
  if (x && (own(x) ?? c.prs) === told.prs) x.facts = withAnswers(x.facts, { ...told.facts, ...toldIn(x.facts) });
};
export function askScore(ask) {
  const c = state.current,
    entered = n => (Object.values(n || {}).some(Boolean) ? n : null);
  /* Two scores wait for a choice. A third one would leave both of them open, so the two are shown instead. */
  if (waitingFor(c, 'prs')) return openWaiting('conflict');
  if (c.prs === null) return useScore(ask);
  /* The score in use, known in the same way and from the same convictions, changes nothing. A mark on them can be new. It moves no figure, so there is nothing to choose. */
  if (
    ask.to === c.prs &&
    (!ask.counts || (ask.basis === c.prsBasis && sameEntries(entered(ask.counts), entered(c.counts))))
  ) {
    if (ask.counts && ask.seen && !same(seenOf({ prsSeen: ask.seen }), seenOf(c))) setSeen(ask.seen);
    return;
  }
  if (everyCharge(c).length < 2 && !everyCharge(c).some(x => own(x) !== null)) return useScore(ask);
  state.held = { ...state.held, 'score-ask': ask };
  paint();
}
/* One score for the whole case. → how many charges have it now, in words, or '' where there is no other charge. */
export function useScore(ask, told) {
  const c = state.current,
    { hit } = scoreChange(c, ask),
    /* A DUI charge does not take the case score where the convictions entered hold an earlier DUI. */
    takes = hit.filter(r => !r.leaves),
    n = takes.length,
    dui = hit.length - n,
    reach = `now applies to ${n} ${n === 1 ? 'charge' : 'charges'}${
      new Set(takes.map(r => r.side)).size > 1 ? ' on both sides' : ''
    }`;
  edit(x => {
    const next = withScore(x, ask);
    /* Marks that belonged to other convictions are gone from the case, not blank in it. */
    delete x.prsSeen;
    Object.assign(x, next);
    keepTold(x, told);
  });
  state.tried = undefined;
  const undo = keepUndo(c, takeBack(c, state.current));
  /* With one charge the row of five says it all. A score from the sheet can replace one that is no longer in sight. */
  if (everyCharge(c).length > 1 || ask.sheet)
    toast(
      (n ? `Score ${ask.to} ${reach}` : `The case score is ${ask.to} now`) +
        (dui ? `, and ${dui === 1 ? 'the DUI charge has' : `${dui} DUI charges have`} ${ask.duiTo}` : ''),
      undo,
      'score',
    );
  else if (state.toast?.about === 'score') clearToast();
  return n && everyCharge(c).length > 1 ? reach : '';
}
/* The score sheet is about the person, so its convictions and the two marks on them belong to the case. A score for one charge alone does not bring other convictions into the case.
   → the sentence that says so, or '' where the convictions are those of the case. ask: what the sheet gave (askScore). */
export const notKept = (c, ask) =>
  !ask?.counts || sameCounts(ask.counts, c.counts)
    ? ''
    : `The convictions entered${
        Object.values(ask.seen || {}).some(Boolean) ? ' and what was verified' : ''
      } were not kept`;
/* A score for one charge. The case score and every other charge stay as they are. why: its reason, where the app worked it out (model.js, withOwn). ask: what the score sheet gave, if the score comes from there. A mark on the convictions of the case is kept with them, also where the score is the same as before. */
export function useOwnScore(uid, p, why, ask, told) {
  const c = state.current,
    x = findCharge(c, uid);
  if (!x) return;
  const moved = own(x) !== p,
    lost = notKept(c, ask),
    marks = !lost && ask?.counts && ask.seen && !same(seenOf({ prsSeen: ask.seen }), seenOf(c)) ? ask.seen : null;
  if (moved || marks)
    edit(y => {
      if (moved) Object.assign(y, withOwn(y, uid, p, why));
      if (marks) markSeen(y, marks);
      keepTold(y, told);
    });
  /* With the convictions entered, a DUI charge that takes the case score again has it without the earlier DUIs. */
  const now = own(findCharge(state.current, uid));
  if (moved)
    toast(
      [now === null ? 'This charge takes the case score again' : `Score ${now} for this charge only`, lost]
        .filter(Boolean)
        .join('. '),
      keepUndo(c, takeBack(c, state.current)),
    );
  else if (lost) toast(`This charge keeps its score of ${now}. ${lost}`);
}
/* Why it has one [A05]. q: the question about its score that belongs to this charge. */
export function setOwnWhy(uid, id, q) {
  edit(y => Object.assign(y, withWhy(y, uid, id, q)));
}
/* What was looked up about the convictions behind a score: one mark or both (questions.js, PRS_SEEN). */
function markSeen(c, marks) {
  const { prsSeen } = withSeen(c, { ...seenOf(c), ...marks });
  if (prsSeen) c.prsSeen = prsSeen;
  else delete c.prsSeen;
}
export function setSeen(marks) {
  edit(c => markSeen(c, marks));
}
export function setBasis(b) {
  edit(c => {
    c.prsBasis = b;
  });
}
const put = (c, side, l) => {
  if (side === 'offer' && c.offer) c.offer = l;
  else c.charges = l;
};
/* ---- charges read from a complaint (intake/) ----
 * They go into the open case only while it is empty and in this window alone. Otherwise they go into a new case, and the open one is set aside unchanged. Either way they arrive as one change, with one Undo. */
const isFree = c =>
  isEmpty(c) && !isKept(c.id) && !isStored(c.id) && c.side === 'charged' && !c.offer && c.charges.length === 0;
/* Where the charges will go. The window over the app shows it before the reading begins, and addReviewed holds to it. */
export const intakeTarget = () => ({
  id: state.current.id,
  fresh: isFree(state.current),
  name: isEmpty(state.current) ? '' : caseName(state.current),
});
/* The case that already has charges from the same file or from one of the same photos, if this window knows one. */
export function readBefore(marks) {
  const c = [state.current, ...state.cases, ...state.loose].find(x =>
    everyCharge(x).some(k => marks.includes(k.source181?.sha256) || marks.includes(k.source181?.original)),
  );
  return c ? caseName(c) : '';
}
/* The case where every one of these charges is filed already: the line, the day, and whether it is the offense itself or an attempt, a solicitation or a conspiracy. Which of the three it is makes no difference here. It can come from another file: a second scan, or a copy that was saved again. An offer is no filing, so it does not count here.
   A line that was chosen to match the entered history (misfit.js) stands under the one that was filed, and a count without a day of its own has the day of the case. picks: [{ id: the line, date, begun }] */
export function alreadyIn(picks) {
  const c = isReady(picks) && everyCase().find(x => filedOf(x, picks) === picks.length);
  return c ? caseName(c) : '';
}
/* The case where some of them are filed already, but not all: perhaps a newer paper of the same case. → { name, some, of } or null */
export function partlyIn(picks) {
  const found = (isReady(picks) ? everyCase() : [])
    .map(c => ({ c, some: filedOf(c, picks) }))
    .filter(f => f.some)
    .sort((a, b) => b.some - a.some)[0];
  return found && found.some < picks.length ? { name: caseName(found.c), some: found.some, of: picks.length } : null;
}
const isReady = picks => picks.length > 0 && picks.every(k => k.id && k.date),
  everyCase = () => [state.current, ...state.cases, ...state.loose],
  markOf = (spec, day, begun) => JSON.stringify([spec, day, !!begun]),
  /* How many of the lines with their days are filed in a case, each count for one. */
  filedOf = (x, picks) => {
    const has = x.charges.map(k =>
      markOf(k.filed || k.spec, (k.facts || {}).offenseDate || (x.dates || {}).offense, (k.facts || {}).inchoate),
    );
    return picks.filter(k => {
      const at = has.indexOf(markOf(specOf(k.id), k.date, k.begun));
      if (at >= 0) has.splice(at, 1);
      return at >= 0;
    }).length;
  };
const stillThere = target => {
  if (!state.ready || state.erasing || state.waiting || ground || state.current.id !== target.id)
    throw new Error('The open case changed in the meantime. Nothing was added. Close this and start again.');
  if (target.fresh && !isFree(state.current))
    throw new Error('The open case is no longer empty. Nothing was added. Close this and start again.');
};
/* Another window can delete or fill the open case while a paper is being read. What was read and checked is still good, so the way on is the place of now, which a person sees and confirms again. → that place, or nothing while the first one still holds. */
export const movedTarget = target => {
  const now = intakeTarget();
  return now.id === target.id && now.fresh === target.fresh ? null : now;
};
/* fill(draft) puts what was read into the target, as one change with one Undo. → the case as it arrived. */
function arrive(target, fill, words) {
  const before = state.current;
  if (!target.fresh) turnTo(blank());
  state.tried = undefined;
  edit(fill);
  const added = state.current;
  set({ tab: 'case', open: null, court: false, query: '' });
  toast(words, () => {
    /* Only the case as it arrived is taken back. Once somebody worked on it, its charges are removed one by one. */
    if (state.current !== added || isKept(added.id))
      return toast('The case has changed since then, so it was left as it is.');
    dropInterview(added.id);
    if (target.fresh) return edit(draft => become(draft, structuredClone(before)));
    const back = keeping.find(before.id);
    if (back) turnTo(back);
    else turnTo(blank());
    deleteCase(added.id);
  });
  return added;
}
/* Every count says where it was read, all of them in one document, and none is there twice. */
const isOneReading = batch => {
  const place = ({ group, page, row, unit }) => JSON.stringify([group, page, row, unit]);
  return (
    batch.every(
      ({ source: s }) =>
        s &&
        /^[0-9a-f]{64}$/.test(s.sha256) &&
        s.group &&
        s.row &&
        [s.page, s.unit].every(n => Number.isInteger(n) && n > 0),
    ) &&
    new Set(batch.map(b => b.source.sha256)).size === 1 &&
    new Set(batch.map(b => place(b.source))).size === batch.length
  );
};
/* out: how many charges the person skipped. */
export function addReviewed(target, batch, out = 0) {
  if (!batch.length) throw new Error('There is nothing to add.');
  if (batch.length > 40) throw new Error('More than 40 counts cannot be added at once.');
  if (!isOneReading(batch))
    throw new Error('These charges are not from one reading of one document. Nothing was added. Read the pages again.');
  stillThere(target);
  const rows = batch.map(({ id, date, begun, source }) => ({
    ...newCharge(specOf(id), { offenseDate: date, ...(begun && { inchoate: true }) }),
    count: source.apart ? '' : printedNumber(source),
    source181: { ...source },
  }));
  const left = out ? `. ${out} ${out === 1 ? 'was' : 'were'} skipped` : '';
  arrive(
    target,
    draft => {
      draft.charges.push(...rows);
    },
    /* Case counts each count as a charge of its own, and so does this. */
    `${rows.length} ${rows.length === 1 ? 'charge' : 'charges'} added from the ${
      batch.every(b => /^complaint:/.test(b.source.group)) ? 'complaint' : 'pages'
    }${left}`,
  );
  return rows.map(r => r.uid);
}
/* A case from the intake form (form/). x: what a person confirmed there (form/charges.mjs, caseOf). answers: the interview, which stays beside the case in memory (form/record.js). */
export function openInterview(target, x, answers) {
  if (x.charges.length > 40) throw new Error('More than 40 counts cannot be added at once.');
  stillThere(target);
  const rows = x.charges.map(c => ({ ...newCharge(specOf(c.offense), c.facts), count: c.count })),
    added = arrive(
      target,
      draft => {
        draft.label = 'Intake interview';
        draft.prs = x.prs;
        Object.assign(draft.dates, x.dates);
        Object.assign(draft.profile, x.profile);
        Object.assign(draft.risks, x.risks);
        Object.assign(draft.history, x.history);
        if (x.arrest) draft.events.push({ id: newUid(), kind: 'arrest', at: x.arrest });
        if (x.reminders.length) draft.reminders = x.reminders.map(r => ({ id: newUid(), ...r }));
        draft.charges.push(...rows);
      },
      rows.length
        ? `Case opened with ${rows.length} ${rows.length === 1 ? 'charge' : 'charges'} from the intake form`
        : 'Case opened from the intake form, without a charge',
    );
  keepInterview(added.id, answers);
  paint();
}
/* The dates from the interview as their sheet leaves them (reminders.js). What leaves the list can be taken back. → what was done, or nothing where only answers changed. */
export function saveReminders(list) {
  const was = state.current,
    gone = list.filter(r => r.off).length;
  edit(x => keepReminders(x, list));
  const words = [
    state.current.events.length > was.events.length && 'Arrest entered',
    gone > 0 && (gone > 1 ? `${gone} dates removed` : 'Date removed'),
  ]
    .filter(Boolean)
    .join('. ');
  if (!words) return;
  toast(words, takeBack(was, state.current));
  return words;
}
/* say(words, undo) shows what was done. A row that shows it itself gives its own; everything else has the message at the edge of the screen. */
export function addCharge(spec, facts, { quiet, say = toast } = {}) {
  const c = newCharge(spec, facts),
    id = state.current.id,
    side = state.current.side;
  edit(x => {
    listOf(x).push(bySheet(x, c));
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
  /* The number the count keeps, which is not its place in the list once a count was taken out (counts.js). */
  if (!quiet) say(addedWords(state.current, c.uid, findCharge(state.current, c.uid).n).replace(' · ', ', '), undo);
  return c.uid;
}
/* order: the rows as they stand on the screen, with those that were taken out before. Undo puts the charge back between the neighbors that are still there. */
export function removeCharge(uid, { say = toast, order = listOf(state.current).map(c => c.uid) } = {}) {
  const id = state.current.id,
    side = state.current.side,
    place = order.indexOf(uid),
    score = c => [c.prs, c.counts],
    was = score(state.current),
    gone = listOf(state.current).find(c => c.uid === uid);
  if (!gone) return;
  if (state.open?.uid === uid) state.open = null;
  /* Once an arrest or a role with children was entered, a charge that leaves the filed list is kept aside, because its notice may already have been due. */
  const aside =
    side === 'charged' &&
    ((state.current.events || []).length > 0 || ['known', 'which'].includes(childAnswer(state.current.profile)));
  edit(x => {
    put(
      x,
      side,
      listOf(x, side).filter(c => c.uid !== uid),
    );
    if (aside) x.was = [...(x.was || []).filter(c => c.uid !== uid), gone];
  });
  say('Charge removed', () =>
    onCase(id, x => {
      const l = [...listOf(x, side)];
      if (l.some(c => c.uid === uid)) return;
      const next = l.findIndex(c => order.indexOf(c.uid) > place),
        before = l.findLastIndex(c => order.indexOf(c.uid) >= 0 && order.indexOf(c.uid) < place);
      l.splice(next < 0 ? before + 1 : next, 0, same(score(x), was) ? gone : bySheet(x, gone));
      put(x, side, l);
      x.was = (x.was || []).filter(c => c.uid !== uid);
    }),
  );
}
export function patchCharge(uid, fn) {
  edit(x => {
    const c = findCharge(x, uid);
    if (c) fn(c);
  });
}

/* Answers on the page of one charge. Gives back the way to undo them. */
export function answerFacts(uid, f) {
  const was = state.current;
  patchCharge(uid, x => {
    x.facts = withAnswers(x.facts, f);
  });
  return takeBack(was, state.current);
}

/* The offer starts as a copy of the charges. The charges as filed stay as they are. */
export function setSide(side) {
  state.open = null;
  /* A new offer begins without the rows of charges that left the one before (screens/Rows.jsx), and that one does not come back over it. */
  if (side === 'offer' && !state.current.offer) {
    const { [state.current.id + '|offer']: gone, ...rows } = state.held.rows || {};
    state.held = { ...state.held, rows };
    if (state.toast?.about === 'offer') clearToast();
  }
  edit(x => {
    if (side === 'offer' && !x.offer) {
      const copy = l => structuredClone(l).map(c => ({ ...c, uid: newUid() })),
        /* Counts that this version cannot calculate are copied with the others. */
        far = (x.aside || []).filter(a => a.side === 'charges');
      x.offer = copy(x.charges);
      if (far.length) x.aside = [...x.aside, ...copy(far).map(a => ({ ...a, side: 'offer' }))];
      /* A new offer has terms of its own. */
      const p = { ...blankPlea(), ...x.plea };
      x.plea = { ...p, offer: { ...blankSide(), rev: (p.offer.rev || 0) + 1 } };
    }
    x.side = side;
    x.page = 0;
  });
}
export function dropOffer() {
  const was = state.current;
  state.open = null;
  edit(x => {
    x.offer = null;
    x.side = 'charged';
    x.page = 0;
    (x.aside || []).filter(a => a.side === 'offer').forEach(a => dropAside(x, a.uid));
  });
  toast('Offer removed', takeBack(was, state.current, { side: 'offer' }), 'offer');
}
/* What has been gone over in court, for the side on the screen (checks.js). The key holds the figures too, so a line whose figure changes is a new line. */
export function say(key, label) {
  edit(x => mark(x, x.side, key, label));
}
export function clearSaid() {
  const was = state.current;
  edit(x => takeOff(x, x.side, ['cleared']));
  toast('Checks cleared', takeBack(was, state.current, { checks: true }));
}
/* The plea hearing and the terms of one side. Every saved change of the terms is a new revision. */
export function savePlea(side, { hearing, forum, counsel, written, ...own }) {
  edit(x => {
    const p = { ...blankPlea(), ...x.plea },
      was = { ...blankSide(), ...p[side] },
      next = { ...was, ...own };
    if (JSON.stringify(next) !== JSON.stringify(was)) next.rev = (was.rev || 0) + 1;
    x.dates = { ...x.dates, hearing };
    x.plea = { ...p, forum, counsel, written, [side]: next };
  });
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
/* Nothing that was open in one case stays open in the next: no line about saved answers, no question whether to delete it, no charges with their buttons to remove them, no message with an Undo, no sheet. Only the list of saved cases does, which closes by itself. */
const letGo = () => {
  state.held = state.held.case === 'saved' ? { case: 'saved' } : {};
  clearToast();
};
/* Turning to another case never loses the one on screen. A kept one is on the device. Any other one is set aside in this window. */
function turnTo(next) {
  const before = state.current,
    aside = !isKept(before.id) && !isEmpty(before);
  state.loose = [...(aside ? [before] : []), ...state.loose].filter(x => x.id !== next.id);
  state.current = keeping.onScreen(next);
  state.open = null;
  letGo();
  /* A score that was tried on a charge belongs to the work on the case before. */
  state.tried = undefined;
  persist();
  paint();
  return aside && before;
}
const turn = next => {
  const before = turnTo(next);
  if (before)
    toast(
      `Set aside ${native ? '' : 'in this window '}as “${caseName(before)}”${native ? ' until the app closes' : ''}`,
      () => {
        const c = keeping.find(before.id);
        if (c) turnTo(c);
      },
    );
};
export const newCase = () => turn(blank());
export function openCase(id) {
  const c = keeping.find(id);
  if (c && state.current.id !== id) turn(c);
}
/* Gives back the way to undo it, and with it what a second look at the stores finds (keeping.js). The list keeps the row in place, so a second tap cannot delete the next case. */
export function deleteCase(id) {
  const kept = isKept(id),
    where = kept ? 'cases' : 'loose',
    at = state[where].findIndex(c => c.id === id),
    gone = keeping.find(id),
    open = state.current.id === id;
  if (!gone) return null;
  const interview = interviewOf(id);
  dropInterview(id);
  keeping.drop(gone);
  if (open) {
    state.current = blank();
    state.open = null;
    letGo();
    state.tried = undefined;
  }
  paint();
  const undo = () => {
    keeping.again(id);
    if (interview) keepInterview(id, interview);
    if (kept) keeping.restore(gone, Math.max(0, at));
    if (open && isEmpty(state.current)) state.current = gone;
    else if (!kept && !state.loose.some(c => c.id === id))
      state.loose = [...state.loose.slice(0, Math.max(0, at)), gone, ...state.loose.slice(Math.max(0, at))];
    persist();
    paint();
  };
  return Object.assign(undo, { sure: keeping.sure(id) });
}
/* Takes the case off the screen. A kept one leaves the device too, so the screen asks first. Nothing is called deleted or cleared before both stores have been read again. */
export async function clearCase() {
  const { id } = state.current,
    kept = isKept(id),
    undo = deleteCase(id);
  if (!undo) return;
  const { stuck, back, here } = await undo.sure;
  /* That another window changed it has been said. */
  if (back) return;
  toast(
    stuck
      ? 'Not deleted yet'
      : here
      ? 'The case is off the screen'
      : kept
      ? 'Deleted from this device'
      : 'Case cleared',
    undo,
  );
}
/* Until then a case is in this window alone. */
export async function keepCase(id = state.current.id) {
  const ok = await keeping.keep(id);
  if (ok) toast('Kept on this device until you erase it');
  return ok;
}
/* Both return what is still there (keeping.js). The second takes out only what the first left behind. */
/* The reports of issues go with the cases. reports: true when one could not be removed. */
const withReports = async (erase, again, rest) => {
  /* What is left of an earlier erase goes alone. A case that was begun since then stays, and its interview with it. */
  if (!rest) dropInterviews();
  const gone = await dropReports(again),
    r = await erase;
  return { ...r, reports: !gone };
};
export const eraseAll = again => withReports(keeping.erase(), again),
  eraseRest = () => withReports(keeping.erase({ rest: true }), true, true);

/* ---- what waits for a person ---- */
/* The sheet for it (screens/Settle.jsx): 'conflict', 'review', or 'earlier' for the results that were looked at before. */
export const openWaiting = kind => set({ waiting: kind });
/* Two windows changed one thing in two ways (merge.js). list: [id, the value that stays] for each. */
export function settleAll(list) {
  edit(c => {
    const x = pack(c);
    list.forEach(([id, was]) => settle(x, id, was, keeping.me));
    become(c, { ...unpack(x, blank()), checks: c.checks, past: c.past });
  });
}
/* Each version becomes a case of its own. The one that was stored first stays in this case. */
export function keepBoth() {
  const c = state.current,
    [first, ...others] = apart(pack(c)).map(x => unpack(x, blank())),
    kept = isKept(c.id),
    more = others.map((x, i) => {
      const end = ` (${i + 2})`,
        /* Nobody has compared the new case with the record, so the note that the facts were checked stays behind (review.js). */
        { rev, seen, by, era, factsChecked, ...own } = x;
      return {
        ...own,
        id: newUid(),
        label: (x.label.trim() || 'Second version').slice(0, 40 - end.length) + end,
        updated: Date.now(),
      };
    });
  edit(x => void become(x, first));
  if (kept) more.forEach(x => keeping.restore(x, state.cases.findIndex(y => y.id === c.id) + 1));
  else state.loose = [...more, ...state.loose];
  persist();
  paint();
  toast(`Both kept. The other one is in Saved cases as “${more.map(x => x.label).join('”, “')}”`);
}
/* The old result of the case on the screen beside the new one (saved.js). */
export const changesIn = before => differences(before, blank());
/* A person has looked at what a new version of the rules changes. The old result stays on record. lines: [uid, line or null] for each count that could be one of several lines. */
export function acceptChanges(lines = []) {
  edit(c => {
    lines.forEach(([uid, line]) => answer(c, uid, line));
    accept(c);
  });
}
export function dropLine(uid) {
  const was = state.current;
  edit(c => dropAside(c, uid));
  toast('Count removed', takeBack(was, state.current));
}
