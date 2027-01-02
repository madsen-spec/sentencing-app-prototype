/* What a change in the law does to a case, in words for the screen, the reports and the client. engine/currency.mjs compares the days, rules/changes.json names the changes and their sources.
   Nothing here says that the law is current. What it can say is how old this copy is, which known changes it holds, and which day is missing. */
import { checked, longDate } from './data.js';
import {
  ageOf,
  authorityOf,
  changeOf,
  fitOf,
  known,
  labelOf,
  lagOf,
  ofCount,
  passedSince,
  ruleMark,
  spanOf,
  startOf,
} from '../engine/currency.mjs';
import { dayOf, dayWords, noDay, nowHere, realDay } from '../engine/calendar.mjs';
import { enteredMatters, mattersOf } from '../engine/dui-priors.mjs';
import { asksDay, convictionsOf, dated } from '../engine/history.mjs';
import { endsOf, entry } from '../engine/index.mjs';
import { idOf } from '../engine/registry.mjs';
import { isOwn } from '../engine/unlisted.mjs';
import { idsOf, isOut, outcomeOf } from './counts.js';
import { NEITHER, heldBy, isHeld } from './misfit.js';
import plain from '../../content/plain.json';

/* The day in Pennsylvania. The device only says what time it is now. A test, or a saved case that is looked at again, can bring its own. */
export const todayOf = state => ((state && state.now) || nowHere()).slice(0, 10);
const day = d => dayWords(d);
/* “Dec. 23, 2026”, for a place without much room. */
const SHORT = {
  January: 'Jan.',
  February: 'Feb.',
  August: 'Aug.',
  September: 'Sept.',
  October: 'Oct.',
  November: 'Nov.',
  December: 'Dec.',
};
export const shortDay = d => day(d).replace(/^[A-Z][a-z]+/, m => SHORT[m] || m);

/* The event whose day decides. */
const DAY_OF = {
    offense: 'the day of the offense',
    hearing: 'the day of the plea hearing',
    plea: 'the day of the plea or verdict',
    sentencing: 'the day of sentencing',
    license: 'the day of the license step',
    release: 'the day of release',
    filing: 'the day of the filing',
    program: 'the day of acceptance into the program',
    suspicion: 'the day of the suspicion',
    now: 'the day on which it is applied',
  },
  ONE = {
    offense: 'an offense',
    hearing: 'a plea hearing',
    plea: 'a plea or verdict',
    sentencing: 'a sentence',
    license: 'a license step',
    release: 'a release',
    filing: 'a filing',
    program: 'an acceptance into a program',
    suspicion: 'a suspicion',
    now: 'a decision',
  };
export const dayOfEvent = k => DAY_OF[k];
/* The days of one count: its own offense, license step and release, and what the case says for all. */
export const daysOf = (facts, about = {}) => ({
  offense: (facts && facts.offenseDate) || about.offense || '',
  sentencing: about.sentencing || '',
  license: (facts && facts.restoration) || '',
  release: (facts && facts.released) || '',
  ...about.eventDays,
});
/* The last day that an offense can have: today. The clock of a device can stand on an earlier day than the check of this copy (noticesFor). Then the day of the check counts, so an offense before it is never taken for one that is still to come. */
const lastDay = state => [todayOf(state), checked || ''].sort()[1];
/* The days in a case that an offense in it mostly comes before: the arrest, the plea hearing, the plea or verdict and sentencing. Of several of one kind the last one counts, because the offense can belong to it. A plea or a sentence that names the charge was for that charge, so it counts by itself, whatever came later. So does one that can only have been for this charge, or that every charge it can have been for comes after (boundTo). counts: the charges it was for, where somebody said so. The same charge as filed and in the offer has one number. */
const AFTER = [
    ['arrest', 'the arrest'],
    ['hearing', 'the plea hearing'],
    ['conviction', 'the plea or verdict'],
    ['sentence', 'sentencing'],
  ],
  /* What an entry with charges of its own says about a day of the whole case, which names none. */
  NAMED_BY = { hearing: 'conviction', sentence: 'sentence' },
  /* Every charge on both sides under its number. */
  numbered = state =>
    [state.charges, state.offer].flatMap(l => idsOf(l).map((n, i) => ({ n, uid: l[i].uid, charge: l[i] }))),
  isSeveral = sides => new Set(sides.map(x => x.n)).size > 1,
  /* The charges that a plea hearing, a plea, a verdict or a sentence was for or can have been for. Nobody is sentenced on a charge that was withdrawn or ended in an acquittal, and there is no plea or verdict on one that was withdrawn. */
  canBeFor = (sides, { kind, counts }) =>
    sides.filter(({ uid, charge }) =>
      counts ? counts.includes(uid) : kind === 'sentence' ? !isOut(charge) : outcomeOf(charge) !== 'withdrawn',
    ),
  /* A day that names no charge was for one of them all the same. Where only one is left, or the offense of each comes after that day, the two days contradict each other whatever came later. → the charges that it counts for, or null */
  boundTo = (state, sides, x) => {
    const l = canBeFor(sides, x),
      whole = (state.dates || {}).offense || '',
      comesAfter = ({ charge: c }) => {
        const d = (c.facts || {}).offenseDate || whole;
        return !!d && !noDay(d) && dayOf(d) > x.day;
      };
    return l.length && (!isSeveral(l) || l.every(comesAfter)) ? l.map(y => y.uid) : null;
  };
function lastDays(state) {
  const dates = state.dates || {},
    sides = numbered(state),
    /* Every charge that carries the number of a named one. */
    named = l => {
      const at = new Set(sides.filter(x => l.includes(x.uid)).map(x => x.n));
      return sides.filter(x => at.has(x.n)).map(x => x.uid);
    },
    several = isSeveral(sides),
    entered = (state.events || []).map(e => ({
      kind: e.kind,
      day: dayOf(realDay(e.at)),
      ...((e.counts || []).length && { counts: named(e.counts) }),
    })),
    /* The plea hearing and sentencing are entered once for the whole case. Where an entry of the same day names its charges, the day was for those. */
    whole = (kind, entry) => {
      const day = dayOf(realDay(entry)),
        same = entered.filter(x => x.kind === NAMED_BY[kind] && x.day === day);
      return {
        kind,
        day,
        ...(same.length && same.every(x => x.counts) && { counts: same.flatMap(x => x.counts) }),
      };
    };
  const all = [...entered, whole('hearing', dates.hearing), whole('sentence', dates.sentencing)].filter(
    x => x.day && AFTER.some(([k]) => k === x.kind),
  );
  return all.map(x => {
    /* Alone it is the last one of its kind, and counts in any case. */
    const beside = !x.counts && holds(x) && all.some(y => y.kind === x.kind && y.day !== x.day),
      must = beside && boundTo(state, sides, x);
    return {
      ...x,
      /* open: the day can have been for another charge than the one it is held against, and nobody has said so. */
      ...(several && !x.counts && { open: true }),
      /* must: the charges that it counts for whatever came later. */
      ...(must && { must }),
    };
  });
}
/* The part of the case that these days come from. A key stands only where it holds something, so a case without it reads as before. */
export const datesFor = state => {
  const d = state.dates || {},
    days = Object.fromEntries(['hearing', 'filing', 'program', 'suspicion'].filter(k => d[k]).map(k => [k, d[k]])),
    late = passedSince(checked, todayOf(state)),
    last = lastDays(state);
  return {
    today: lastDay(state),
    ...(Object.keys(days).length && { eventDays: days }),
    ...(late.length && { late }),
    ...(last.length && { last }),
  };
};
/* The day of an offense is never still to come. A hearing can be. */
export const isToCome = (day, today) => !!today && !!day && !noDay(day) && dayOf(day) > today;
/* The day of each kind that an offense of this charge comes before: the first one that names the charge or has to be for it, or else the last one. Always in the same order. → [{ kind, what, day, open }] */
const endsFor = (last, uid) =>
    AFTER.flatMap(([kind, what]) => {
      const l = (last || [])
          .filter(x => x.kind === kind && (!x.counts || x.counts.includes(uid)))
          .sort((a, b) => (a.day < b.day ? -1 : 1)),
        end = l.find(x => x.counts || (x.must || []).includes(uid)) || l[l.length - 1];
      return end ? [{ kind, what, day: end.day, open: !!end.open }] : [];
    }),
  /* The ones that the day of an offense comes after. */
  passedBy = (day, last, uid) => (!day || noDay(day) ? [] : endsFor(last, uid).filter(x => x.day < dayOf(day)));
/* No offense comes after its own plea hearing, plea, verdict or sentencing, so one of the two days is wrong and the charge has no figure until it is corrected. An arrest can have been for another offense, so it only brings a warning. */
const holds = x => x.kind !== AFTER[0][0],
  offenseOf = (facts, about) => (facts && facts.offenseDate) || about.offense || '';
/* The days that the day of this offense cannot come after, or null. uid: the charge. It goes into every key under which a result is kept, because an entry can name one charge and not its twin. */
export function orderOf(facts, about, uid) {
  const day = offenseOf(facts, about),
    l = isToCome(day, about.today) ? [] : passedBy(day, about.last, uid);
  return l.some(holds) ? l : null;
}
/* The days that can have been for this charge, though a later one of their kind counts for it because none of them names a charge. */
export const untiedFor = (last, uid) =>
  endsFor(last, uid)
    .filter(x => holds(x) && x.open)
    .flatMap(end =>
      last.filter(x => x.kind === end.kind && x.open && x.day < end.day).map(x => ({ ...x, what: end.what })),
    );
/* The last day that the offense of a charge can have while nobody has entered one: today, or its own plea or sentence, whichever comes first. → { day }, with what it is (endsFor) where it is not today, or null where today is not known. */
export function latestDay(about, uid) {
  if (!about.today) return null;
  const [end] = endsFor(about.last, uid)
    .filter(holds)
    .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.open - b.open));
  return end && end.day < about.today ? end : { day: about.today };
}
/* “the arrest on March 1, 2026 and sentencing on June 1, 2026. Check the days on the court papers.” */
const passedWords = l => {
  const days = l.map(x => `${x.what} on ${dayWords(x.day)}`),
    all = days.length < 3 ? days.join(' and ') : `${days.slice(0, -1).join('; ')}; and ${days[days.length - 1]}`;
  return `${all}. ${
    l.length === 1 && l[0].what === AFTER[0][1]
      ? 'Check both on the charging papers.'
      : 'Check the days on the court papers.'
  }`;
};
/* Why the entry for the day of one charge cannot be right, read from a case as it is stored, without working out a figure: 'bad' for an entry that is no day, 'early' for one that is still to come, 'order' for one after its own plea or sentence, or ''. */
export function wrongDay(state, c) {
  const about = { offense: (state.dates || {}).offense || '', ...datesFor(state) },
    day = offenseOf(c.facts, about);
  return noDay(day) ? 'bad' : isToCome(day, about.today) ? 'early' : orderOf(c.facts, about, c.uid) ? 'order' : '';
}
/* The days of a plea or a sentence that the offense of some charge comes after. In a case with several charges such a day can have been for another one, so the form asks for which (Days.jsx). held: the days that hold a charge without a day of its own, or that do not fit another day (model.js, daysThatHold), for which the form asks too. kind: the event that keeps the answer. marked: the numbers of its charges. dated: an offense comes after it. late: a plea or a verdict after sentencing. passed: while no charge is named, a later day counts instead. → [{ kind, what, day, marked, dated }] */
export function resultDays(state, held = []) {
  const sides = numbered(state),
    { today, last = [] } = datesFor(state),
    about = { offense: (state.dates || {}).offense },
    days = sides
      .map(x => offenseOf(x.charge.facts, about))
      .filter(d => d && !noDay(d) && !isToCome(d, today))
      .map(dayOf),
    rows = new Map();
  if (!isSeveral(sides)) return [];
  AFTER.filter(([kind]) => holds({ kind })).forEach(([kind, what]) =>
    last
      .filter(x => x.kind === kind)
      .map(x => ({
        ...x,
        dated: days.some(d => d > x.day),
        asks: held.filter(h => h.kind === kind && h.day === x.day),
      }))
      .filter(x => x.dated || x.asks.length)
      .forEach(x => {
        const by = NAMED_BY[kind] || kind,
          key = x.day + by,
          row = rows.get(key) || { kind: by, what, day: x.day, dated: x.dated, uids: [] };
        if (x.asks.some(h => h.late)) row.late = true;
        /* A plea hearing and a plea on one day share a row, and each of them has to give way. */
        if (!last.some(y => y.kind === kind && y.day > x.day) || boundTo(state, sides, { kind, day: x.day }))
          row.stays = true;
        row.uids.push(...(x.counts || []));
        rows.set(key, row);
      }),
  );
  return [...rows.values()]
    .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0))
    .map(({ uids, stays, ...x }) => ({
      ...x,
      ...(!stays && { passed: true }),
      marked: [...new Set(sides.filter(y => uids.includes(y.uid)).map(y => y.n))],
    }));
}
/* The warning for an offense after the arrest, or nothing. figures: the charge has some. They stay, and the note says which day they use. A charge that is held says it in the words in place of its figures (closedBy). */
export function passedNote(facts, about, uid, figures) {
  const day = offenseOf(facts, about),
    l = isToCome(day, about.today) || orderOf(facts, about, uid) ? [] : passedBy(day, about.last, uid);
  return l.length
    ? {
        what: l.map(x => x.what),
        text: `The day of the offense, ${dayWords(dayOf(day))}, is after ${passedWords(l)}${
          figures ? ' The figures use the day as it was entered.' : ''
        }`,
      }
    : null;
}
/* What stands under a field for the day of an offense. state: the case with what the form holds. uid: the charge, empty for one that is only looked up, or left out for the day of the whole case, which every charge without a day of its own goes by. */
export function dayCheck(day, state, uid) {
  const { today, last } = datesFor(state);
  if (isToCome(day, today))
    return {
      stop: true,
      text: `${dayWords(
        dayOf(day),
      )} is still to come, so it cannot be the day of the offense. Check the original document, then enter the day.`,
    };
  const on =
      uid !== undefined
        ? [uid]
        : [...(state.charges || []), ...(state.offer || [])].filter(c => !(c.facts || {}).offenseDate).map(c => c.uid),
    by = new Map((on.length ? on : ['']).flatMap(u => passedBy(day, last, u)).map(x => [x.what + x.day, x])),
    place = x => AFTER.findIndex(([, what]) => what === x.what) + x.day,
    l = [...by.values()].sort((a, b) => (place(a) < place(b) ? -1 : 1));
  return l.length
    ? {
        text: `This day is after ${passedWords(l)}${
          l.some(holds) ? ' No figure is shown until one of them is corrected.' : ''
        }`,
      }
    : null;
}

/* ---- the listing of a count ---- */
const lineOf = row => (!row.entry ? '' : isOwn(row.entry.id) ? row.entry.id : idOf(row.entry.id) || '');
const spanFor = row =>
  !row.entry || (isOwn(row.entry.id) && !row.entry.eff)
    ? null
    : spanOf(row.entry.eff, isOwn(row.entry.id) ? null : endsOf(entry(row.entry.id)));
const countOf = (row, about, rules = []) => ({
  line: lineOf(row),
  span: spanFor(row),
  rules,
  days: daysOf(row.facts, about),
});
const NOTHING = 'This app shows no score, range, maximum or consequences for this charge.';
const from = c => `${ONE[c.event]} from ${startOf(c)} on`,
  changed = (c, m) => (m.late || c.date <= checked ? 'changed' : 'changes');
/* “Bank work after a conviction: the law changed on October 1, 2024, by the day of the plea or verdict.” */
const turnOf = (c, m) => `${c.title}: the law ${changed(c, m)} on ${startOf(c)}, by ${DAY_OF[c.event]}.`;
/* What stands where this copy cannot give the answer: a later text that it does not hold, a copy that is too old, a look for updates that failed [E04]. The second is for the copy as a whole. */
export const LAW_OPEN = 'Current law needs review for this issue. No final answer here.',
  COPY_OPEN = 'Current law needs review. No final answer here.';
/* The change lies beyond what this copy holds. */
const beyond = (c, m, what = 'this') =>
  `${turnOf(c, m)} ${LAW_OPEN} This copy was checked on ${day(
    checked,
  )} and does not hold the later text. Do not rely on ${what} for ${ONE[c.event]} on or after that day.`;
/* An entry that stands for no day, such as February 30, or for a day that is still to come. Nobody can say which guidelines or which law it brings, so the count has no figure until the entry is corrected. It is shown as it was made, and the day for the whole case never takes its place. */
const ODD_DAY = 'its offense date is not a day on the calendar',
  TO_COME = 'its offense date is still to come',
  REST = 'Check the original document. No range or total that depends on this date is available.',
  WAITS = `an invalid offense date. ${REST}`,
  WAITS_TOO = `an offense date that is still to come. ${REST}`,
  /* The day that holds a charge can have been for another one. Where that can be said. */
  wayOut = l => {
    const x = l.filter(y => holds(y) && y.open).pop();
    return x
      ? ` If ${x.what} on ${dayWords(
          x.day,
        )} was for another charge, name that charge under “Dates and earlier convictions.”`
      : '';
  };
/* toCome: it is a day on the calendar, after today. */
function oddDay(entry, own, toCome) {
  const { cite, url } = changeOf('eighth-edition').authority[0];
  return {
    closed: true,
    odd: true,
    ...(toCome && { toCome }),
    state: 'odd',
    stop: toCome ? 'Offense date still to come' : 'Invalid offense date',
    text: `This charge has ${toCome ? WAITS_TOO : WAITS} The entry${own ? '' : ' for the whole case'} is ${
      toCome ? dayWords(dayOf(entry)) + '.' : `“${entry}.”`
    }`,
    cite,
    url,
  };
}
/* The entry is a day, but it lies after a day that every offense comes before. Either of them can be the wrong one. */
function wrongOrder(entry, l) {
  const { cite, url } = changeOf('eighth-edition').authority[0],
    { what } = l.filter(holds).pop();
  return {
    closed: true,
    odd: true,
    after: l,
    /* Of several days the last one that holds the charge, for a place without much room. */
    behind: what,
    state: 'odd',
    stop: 'Offense date after ' + what,
    text: `The day of the offense, ${dayWords(dayOf(entry))}, is after ${passedWords(
      l,
    )} No range or total that depends on this date is available until one of the days is corrected.${wayOut(l)}`,
    cite,
    url,
  };
}
/* The same for a DUI line that fits the earlier matters on no day up to its plea or its sentence (engine/dui-lines.mjs, never). Where that day can have been for another charge, it is the last one only if it was for this charge, and the way out stands beside it. */
export const endWords = end =>
  end.what
    ? {
        last: `the last day it can have${end.open ? ` if ${end.what} on that day was for this charge` : ''}`,
        way: wayOut([end]),
      }
    : null;
/* No day is entered, and none could be right: the plea or the sentence of the charge comes before the first day that its figures are for (from), and no offense comes after its own plea. end: latestDay(). */
const beforeAny = ({ what, day, from }) => [`${what} on ${dayWords(day)}`, `offenses from ${dayWords(from)} on`];
export function noDayFits(row, end, from) {
  const line = lineOf(row),
    began = known().changes.find(c => c.event === 'offense' && c.date === from && c.at.has(line)),
    { cite, url } = (began || changeOf('eighth-edition')).authority[0],
    unfit = { ...end, from },
    [plea, offenses] = beforeAny(unfit);
  return {
    closed: true,
    state: 'fit',
    unfit,
    stop: 'Offense date not entered',
    text: `No day is entered for this offense. It cannot come after ${plea}, and the figures here are for ${offenses}. ${NOTHING} Check the days on the court papers, and enter the day of the offense.${wayOut(
      [end],
    )}`,
    /* Beside what an earlier version showed for the charge (saved.js). */
    never: `through ${dayWords(end.day)}`,
    cite,
    url,
  };
}
export const isUnfit = v => !!(v.row.none && v.row.none.unfit);
export const isOdd = v => !!(v.row.none && v.row.none.odd);
/* The entry is a day, but one that no offense can have yet. */
export const isEarly = v => isOdd(v) && !!v.row.none.toCome;
/* The entry is a day, but the offense would come after its own plea or sentence. */
export const isAfter = v => isOdd(v) && !!v.row.none.after;
/* “sentencing on September 30, 2026. Check the days on the court papers.” */
export const behindWords = v => passedWords(v.row.none.after);
/* The entry is no day at all. */
export const isNoDay = v => isOdd(v) && !isEarly(v) && !isAfter(v);
/* A count that this app must not calculate: the entry for its day is no day, one that is still to come or one after its own plea or sentence, the offense is older than the guidelines it holds, the listing was not in force on that day, or the law of that day is not in this copy. */
export function closedBy(row, about, order) {
  const f = countOf(row, about);
  const toCome = isToCome(f.days.offense, about.today);
  if (toCome || noDay(f.days.offense)) return oddDay(f.days.offense, f.days.offense !== about.offense, toCome);
  if (order) return wrongOrder(f.days.offense, order);
  const c = ofCount(f, about.late);
  if (!c.closed) return null;
  const own = { closed: true, state: c.figures };
  if (c.figures === 'outside') {
    const s = c.marks.find(m => m.state === 'outside').change;
    return {
      ...own,
      stop: 'Outside this app',
      text: `The offense is from ${day(f.days.offense)}. The Eighth Edition covers offenses from ${day(
        s.date,
      )} on. An earlier offense goes by the edition in force on that day. ${NOTHING}`,
      cite: s.authority[0].cite,
      url: s.authority[0].url,
    };
  }
  if (c.fit) {
    const e = entry(row.entry.id),
      ends = endsOf(e),
      t = c.turn && c.turn.change;
    return {
      ...own,
      stop: 'Not the listing for that day',
      text: `This line does not fit what you entered. The offense is from ${day(f.days.offense)}, and the ${
        isOwn(row.entry.id) ? 'section' : 'listing'
      } is for offenses ${c.fit === 'early' ? `from ${day(f.span.from)} on` : `through ${day(f.span.to)}`}. ${
        c.fit === 'late'
          ? (ends && ends.next) || 'Choose the listing for that day.'
          : t && t.held === 'after'
          ? isOwn(row.entry.id)
            ? 'The section is new, and there is no older version.'
            : 'There is no older listing.'
          : 'Choose the listing for that day.'
      } ${NOTHING}`,
      /* The act that ended the listing answers only for a day after it. For a day before the listing, the act that brought it does. */
      cite: (c.fit === 'late' && ends && ends.cite) || (t && t.authority[0].cite) || (ends && ends.cite) || '',
      url: (t && t.authority[0].url) || '',
    };
  }
  const m = c.marks.find(x => x.line && x.state === 'crosses');
  return {
    ...own,
    stop: 'Not verified for that day',
    text: `${m.side === 'before' ? earlier(m.change) : beyond(m.change, m, 'this charge')} ${NOTHING}`,
    cite: m.change.authority[0].cite,
    url: m.change.authority[0].url,
  };
}
/* The figures of a charge turn on a choice that is still open (choice.js). about.wait: the sentence that says which. It stands wherever the reason of another closed charge would. */
export const waitingBy = ({ wait }) => (wait ? { closed: true, choice: true, stop: wait, text: wait } : null);
export const isWaiting = v => !!(v.row.none && v.row.none.choice);
const earlier = c => c.was || `This is the law for ${from(c)}. What applied before that day is not in this app.`;
/* The case-wide sentence about the counts that were closed. */
export const isClosed = v => !!(v.row.none && v.row.none.closed);
/* The law for its day is not in this copy, so neither the figures nor the rules can be shown. A count whose line and history do not fit has its law here, and only its figures wait (misfit.js). So does one that waits for a choice. */
export const lacksLaw = v => isClosed(v) && !isHeld(v) && !isWaiting(v);
export const closedNotes = (views, name) =>
  [
    [isNoDay, many => `${many ? 'have' : 'has'} ${WAITS}`],
    [isEarly, many => `${many ? 'have' : 'has'} ${WAITS_TOO}`],
    /* One sentence for the charges that the same days hold. */
    ...[...new Map(views.filter(isAfter).map(v => [behindWords(v), v.row.none.after]))].map(([days, l]) => [
      v => isAfter(v) && behindWords(v) === days,
      many =>
        `${
          many ? 'have offense dates that are' : 'has an offense date that is'
        } after ${days} No range or total that depends on this date is available.`,
      wayOut(l),
    ]),
    /* No day is entered, so the words name the plea or the sentence that leaves none. */
    ...[...new Map(views.filter(isUnfit).map(v => [beforeAny(v.row.none.unfit).join(), v.row.none.unfit]))].map(
      ([days, end]) => [
        v => isUnfit(v) && beforeAny(v.row.none.unfit).join() === days,
        many =>
          `${many ? 'have' : 'has'} no offense date. ${many ? 'They' : 'It'} cannot come after ${
            beforeAny(end)[0]
          }, and the figures here are for ${beforeAny(end)[1]}.`,
        wayOut([end]),
      ],
    ),
    [
      v => lacksLaw(v) && !isOdd(v) && !isUnfit(v),
      many => `${many ? 'are' : 'is'} not calculated, because of the day of the offense.`,
    ],
  ].flatMap(([is, words, more = '']) => {
    const shut = views.filter(is);
    if (!shut.length) return [];
    const ids = name(shut.map(v => v.id)),
      many = shut.length > 1,
      it = many ? 'them' : 'it',
      /* With no other charge there are no totals and no list to leave it out of. */
      rest = views.every(lacksLaw)
        ? ''
        : ` The totals and the lists leave ${it} out. No rule that looks at the other charges counts ${it}.`;
    return {
      stop: true,
      key: true,
      closed: true,
      text: `${ids.charAt(0).toUpperCase() + ids.slice(1)} ${words(many)}${rest}${more}`,
      cite: shut[0].row.none.cite,
      url: shut[0].row.none.url,
    };
  });
/* The other days of a case that stand for no day on the calendar. Each counts as not entered, so nothing is worked out from it, and the entry stays as it was made. The day of the offense has a notice of its own (closedNotes). */
const DATED = [
    ['hearing', 'the plea hearing'],
    ['sentencing', 'sentencing'],
    ['program', 'acceptance into a program'],
    ['filing', 'the filing'],
    ['suspicion', 'the suspicion'],
  ],
  BEFORE = [
    ['offense', 'the offense'],
    ['accepted', 'the ARD acceptance'],
    ['completed', 'the end of the program'],
    ['convicted', 'conviction'],
    ['sentenced', 'sentence'],
    ['released', 'release'],
  ],
  ON_COUNT = [
    ['released', 'release'],
    ['restoration', 'the license step'],
  ],
  ENTERED = {
    ...Object.fromEntries(AFTER),
    summons: 'the summons',
    complaint: 'the criminal complaint',
    information: 'the information',
    indictment: 'the indictment',
    listing: 'word of the child abuse listing',
  };
/* The earlier matters that are read. The entries behind an answer that was changed to “No” stay in the saved case, where nobody sees them. So does a day that the form no longer asks for, because the matter is now of another kind (asksDay). */
const earlierIn = ({ history: h }) => [
  ...['violent', 'sexual'].flatMap(k => (h && h[k] === 'some' ? convictionsOf(h, k) : [])),
  ...enteredMatters(h),
];
export function oddDays(state, list = []) {
  const from = (at, fields, of = '') =>
    fields.filter(([k]) => noDay(at[k])).map(([k, words]) => `The day of ${words}${of}, ${at[k]},`);
  /* Sentencing can stand in two places with the same day, and is named once. */
  const l = [
    ...from(state.dates || {}, DATED),
    ...(state.events || []).flatMap(e =>
      from({ at: noDay(e.at) ? dayOf(e.at) : '' }, [['at', ENTERED[e.kind] || 'an event']]),
    ),
    ...earlierIn(state).flatMap(x =>
      from(
        x,
        BEFORE.filter(([k]) => asksDay(x, k)),
        x.kind === 'dui' ? ' in an earlier DUI matter' : ' of an earlier conviction',
      ),
    ),
    ...list.flatMap(([id, c]) => from(c.facts || {}, ON_COUNT, ` on charge ${id}`)),
  ];
  return [...new Set(l)];
}
export function oddDayNote(state, list) {
  const l = oddDays(state, list);
  return l.length
    ? {
        stop: true,
        key: true,
        closed: true,
        day: true,
        /* A day on one charge is corrected on its page, and the notice names the charge. Every other one stands on the sheet of the dates. */
        ...(oddDays(state).length > 0 && { settle: 'days' }),
        client: plain.figures.oddDay[l.length > 1 ? 1 : 0],
        text: `${l.length > 1 ? 'Check these dates' : 'Check a date'}. ${l
          .map(t => t + ' is not on the calendar.')
          .join(' ')} ${
          l.length > 1 ? 'They count as not entered until they are' : 'It counts as not entered until it is'
        } corrected from the original document.`,
      }
    : null;
}

/* The days of one earlier matter that cannot all be right, such as a sentence before its conviction (engine/history.mjs). Each is a day on the calendar, so the field that holds it shows nothing. → [{ id, kind, text }] */
export function crossedDays({ history: h }) {
  const of = l =>
    l.filter(x => x.wrong).map(x => ({ id: x.id, kind: x.kind, names: x.wrong, text: x.wrong.join(', and ') }));
  return [
    ...of(mattersOf(h)),
    ...['violent', 'sexual'].flatMap(k => (h && h[k] === 'some' ? of(convictionsOf(h, k).map(dated)) : [])),
  ];
}
/* A charge without figures says little else, and a page on that charge alone does not print the notices of the case. So a day that has to be corrected stands there too, unless the words in place of the figures name it. A notice about the days of some charges (on) stands on their pages, with figures or without. */
export const badDays = (notes, { uid, row: { none } }) =>
  notes.filter(n =>
    n.on ? n.on.includes(uid) : n.day && none && !(n.names && n.names.every(t => (none.why || '').includes(t))),
  );
/* “Sentencing on July 1, 2026”. */
const onDay = x => `${x.what} on ${dayWords(x.day)}`,
  capital = t => t.charAt(0).toUpperCase() + t.slice(1),
  both = l => (l.length < 3 ? l.join(' and ') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`),
  UNDER = 'under “Dates and earlier convictions.”';
/* Each plea hearing, plea or verdict that comes after a sentencing for the same charge, or for one that can be the same. Both days are on the calendar, so one of them is wrong, or each was for another charge. The same day is no fault. A hearing on the day of the plea or verdict itself is not named beside it. → [{ kind, what, day, open, ahead: a hearing that is still to come, after: the days of sentencing, on: the charges }] */
export function lateResults(state) {
  const sides = numbered(state),
    { today } = datesFor(state),
    of = Object.fromEntries(AFTER),
    l = lastDays(state).map(x => ({ ...x, what: of[x.kind], on: canBeFor(sides, x).map(y => y.uid) })),
    out = new Map();
  l.filter(x => ['hearing', 'conviction'].includes(x.kind)).forEach(x => {
    const shared = s => s.on.filter(u => x.on.includes(u)),
      after = l.filter(s => s.kind === 'sentence' && s.day < x.day && shared(s).length),
      ahead = x.kind === 'hearing' && isToCome(x.day, today);
    if (!after.length) return;
    if (x.kind === 'hearing' && l.some(y => y.kind === 'conviction' && y.day === x.day)) return;
    /* A hearing that is still to come cannot be tied to a charge, because the answer is kept as a plea. Once a charge is left that was not sentenced before it, it is for that one. */
    if (ahead && x.on.some(u => !after.some(s => s.on.includes(u)))) return;
    const key = x.kind + x.day,
      row = out.get(key) || { kind: x.kind, what: x.what, day: x.day, open: false, ahead, after: new Map(), on: [] };
    row.open = row.open || (!ahead && !!x.open) || after.some(s => s.open);
    after.forEach(s => row.after.set(s.day, { kind: s.kind, what: s.what, day: s.day }));
    row.on.push(...after.flatMap(shared));
    out.set(key, row);
  });
  return [...out.values()].map(x => ({
    ...x,
    after: [...x.after.values()].sort((a, b) => (a.day < b.day ? -1 : 1)),
    on: [...new Set(x.on)],
  }));
}
/* No figure rests on the order of these days, so all of them stay. asks: the days for which the form asks which charges they were for. first: the same in few words, where the first page of a report has no room for more. */
export function lateResultNote(state) {
  const l = lateResults(state);
  return l.length
    ? {
        stop: true,
        key: true,
        closed: true,
        day: true,
        lawyer: true,
        settle: 'days',
        on: l.flatMap(x => x.on),
        asks: l.flatMap(({ after, ...x }) => [...(x.ahead ? [] : [x]), ...after]).map(x => ({ ...x, late: true })),
        first: 'Two days of this case do not fit each other.',
        text: `Check the dates. ${l
          .map(x => `${capital(onDay(x))} is after ${both(x.after.map(onDay))}.`)
          .join(' ')} Correct the wrong day from the court papers${
          l.some(x => x.open)
            ? `, or name the charge that ${l.every(x => x.ahead) ? 'sentencing' : 'each day'} was for ${UNDER}`
            : '.'
        }`,
      }
    : null;
}
/* untied: [{ kind, what, day, id, uid }], the days that name no charge and would leave this one without figures if they were for it (model.js, untiedIn). name: chargesOf. */
export function untiedNote(untied, name) {
  const days = [...new Map(untied.map(x => [x.kind + x.day, x])).values()].sort((a, b) => (a.day < b.day ? -1 : 1));
  return days.length
    ? {
        stop: true,
        key: true,
        closed: true,
        day: true,
        lawyer: true,
        settle: 'days',
        on: untied.map(x => x.uid),
        asks: days,
        first: 'A day of this case has to be tied to its charge.',
        text: `Check which charge a day was for. ${days
          .map(d => {
            const ids = [...new Set(untied.filter(x => x.kind === d.kind && x.day === d.day).map(x => x.id))];
            return `${capital(onDay(d))} names no charge. If it was for ${ids.length > 1 ? 'one of ' : ''}${name(
              ids,
            )}, the figures of that charge cannot be used.`;
          })
          .join(' ')} Name the charge ${UNDER}`,
      }
    : null;
}
/* Whether the day of an event does not fit another day of the case, so that somebody still has to check it before anything counted from it can be relied on: an offense comes after it, or it is one of the days above.
   An arrest cannot name its charge. It is in no doubt for a time where the offense of one of the charges that the time is for does not come after it, whatever became of that charge. counts: those charges, or nothing for every charge of the case. */
export function inDoubt(state) {
  const last = lastDays(state),
    { today } = datesFor(state),
    whole = { offense: (state.dates || {}).offense || '' },
    sides = numbered(state).map(x => ({ ...x, day: offenseOf(x.charge.facts, whole) })),
    passed = sides
      .filter(x => !isOut(x.charge) && !isToCome(x.day, today))
      .flatMap(x => passedBy(x.day, last, x.uid).map(y => ({ ...y, uid: x.uid }))),
    keyOf = x => x.kind + x.day,
    keys = new Set([...lateResults(state).flatMap(x => [x, ...x.after]), ...passed.filter(holds)].map(keyOf)),
    arrests = passed.filter(x => !holds(x));
  return (e, counts = []) => {
    const day = e && e.at && dayOf(realDay(e.at)),
      asked = x => !counts.length || counts.some(h => h.uid === x.uid);
    return (
      !!day &&
      (keys.has(e.kind + day) ||
        (arrests.some(x => keyOf(x) === e.kind + day && asked(x)) &&
          !sides.some(x => asked(x) && x.day && !noDay(x.day) && dayOf(x.day) <= day)))
    );
  };
}
/* told: a DUI that rests on such a matter already tells the client that the lawyer has to settle the earlier cases. */
export function crossedDayNote(state, told) {
  const l = crossedDays(state);
  return l.length
    ? {
        stop: true,
        key: true,
        closed: true,
        crossed: true,
        first: 'The dates entered for an earlier case cannot all be right.',
        day: true,
        names: l.flatMap(x => x.names),
        ...(told && l.every(x => x.kind === 'dui') ? { lawyer: true } : { client: plain.figures.crossed }),
        text: `Check the dates. ${l
          .map(x => `In an earlier ${x.kind === 'dui' ? 'DUI matter' : 'conviction'}, ${x.text}.`)
          .join(' ')} These days count as not entered until they are corrected from the original document.`,
      }
    : null;
}

/* Two sides are compared only where every count on both is calculated. A count without figures would look like a gain of the offer. */
const WITHOUT = [
  ['bad', isNoDay, many => (many ? 'because their offense date is not a day on the calendar' : 'because ' + ODD_DAY)],
  ['early', isEarly, many => (many ? 'because their offense dates are still to come' : 'because ' + TO_COME)],
  /* One row for each day it can come after, so two charges that are held by different days are not said to share one. */
  ...AFTER.filter(([kind]) => holds({ kind })).map(([, what]) => [
    'order',
    v => isAfter(v) && v.row.none.behind === what,
    many => `because ${many ? 'their offense dates are' : 'its offense date is'} after ${what}`,
  ]),
  [
    'day',
    isUnfit,
    many =>
      `because no offense date is entered for ${
        many ? 'them' : 'it'
      }, and the plea or the sentence came before the days that the figures are for`,
  ],
  ['day', v => lacksLaw(v) && !isOdd(v) && !isUnfit(v), () => 'because of the day of the offense'],
  [
    'held',
    v => isHeld(v) && heldBy(v) === 'number' && v.row.none.days,
    () => 'because the days entered for an earlier DUI matter cannot all be right',
  ],
  [
    'held',
    v => isHeld(v) && heldBy(v) === 'number' && !v.row.none.days,
    many => `because ${many ? 'their lines' : 'its line'} and the entered history do not match`,
  ],
  [
    'level',
    v => isHeld(v) && heldBy(v) === 'level',
    many => `because ${many ? 'their lines' : 'its line'} and the alcohol level entered do not match`,
  ],
  [
    'both',
    v => isHeld(v) && heldBy(v) === 'both',
    many => `because ${many ? 'their lines match' : 'its line matches'} ${NEITHER}`,
  ],
  [
    'passenger',
    v => isHeld(v) && heldBy(v) === 'passenger',
    many => `because ${many ? 'their lines' : 'its line'} and the answer about a passenger under 18 do not match`,
  ],
  [
    'several',
    v => isHeld(v) && heldBy(v) === 'several',
    many => `because ${many ? 'their lines' : 'its line'} and more than one of the entries do not match`,
  ],
];
export const uncompared = (a, b, name) => {
  const said = [
    [a, 'As charged'],
    [b, 'In the offer'],
  ].flatMap(([v, side]) =>
    WITHOUT.map(([, is, why]) => [v.live.filter(is).map(x => x.id), why])
      .filter(([ids]) => ids.length)
      .map(
        ([ids, why]) =>
          `${side}, ${name(ids)} ${ids.length > 1 ? 'are' : 'is'} not calculated, ${why(ids.length > 1)}.`,
      ),
  );
  return said.length ? said.join(' ') + ' The figures would leave that out, so the two sides are not compared.' : '';
};
/* The reasons behind that sentence, for the client's own words: 'bad', 'early', 'order', 'day', 'held', 'level', 'both', 'passenger', 'several'. */
export const uncomparedBy = (a, b) => [
  ...new Set(WITHOUT.filter(([, is]) => [...a.live, ...b.live].some(is)).map(([key]) => key)),
];

/* ---- the marks on rules and figures ---- */
/* The words of one mark, or null where the app's own text already says it. */
function sayMark(m) {
  const c = m.change,
    a = c.authority[0],
    on = m.day && day(m.day),
    late = m.late ? ' It took effect after this copy was checked.' : '';
  let text = '';
  if (m.state === 'crosses') text = m.side === 'before' ? earlier(c) : beyond(c, m);
  else if (m.state === 'review')
    text =
      m.why === 'start'
        ? `Which law applies on ${on} is not settled. ${c.why}`
        : `${turnOf(c, m)} ${{ ...c.open, ...c.later }[m.why]}`;
  else if (m.state === 'ahead') text = `This is the text for ${from(c)}. It was read before that day. Confirm it.`;
  else if (m.state === 'soon' || m.state === 'date') {
    if (c.said && !m.late) return null;
    text = c.held === 'both' ? `${turnOf(c, m)} ${c.what}` : c.held === 'before' ? beyond(c, m) : '';
  }
  if (!text) return null;
  return {
    id: c.id,
    state: m.state,
    late: m.late,
    text: text + (m.state === 'ahead' || !late ? '' : late),
    client: `Part of this law ${changed(c, m)} on ${startOf(c)}. Ask your lawyer before you rely on it.`,
    cite: a.cite,
    url: a.url,
  };
}
/* A rule never stands as settled where the law for the day is open, unknown to this copy, or passed it by. A rule named under same has one answer under both texts, so an open day leaves that answer. */
const unsure = (m, id) =>
  m.state === 'crosses' ||
  (m.state === 'review' && !(m.change.same || []).includes(id)) ||
  (m.late && m.change.held !== 'both' && m.change.held !== 'after');
export function markRule(rule, marks) {
  if (rule.change || !marks.length) return rule;
  const m = dayMet(rule, marks);
  const k = ruleMark(marks, m.rule.id),
    say = k && sayMark(k);
  if (!say) return m;
  return {
    ...m,
    change: say,
    status: k.state === 'crosses' || (unsure(k, m.rule.id) && m.status === 'yes') ? 'review' : m.status,
  };
}
/* A rule whose condition names the first day of the law no longer waits for that day once the days that decide are entered. What is left then is a fact, or an open point of law. */
function dayMet(m, marks) {
  const id = m.rule.id,
    met = marks.find(
      k =>
        (k.side === 'after' || (k.side === 'before' && k.state === 'review')) && k.change.needs && id in k.change.needs,
    );
  if (!met || m.status !== 'depends') return m;
  const needs = met.change.needs[id];
  return needs ? { ...m, needs } : { ...m, status: 'yes', needs: undefined };
}
/* The rules of one count, marked. Where a law begins on a day and the day that decides lies before it, the rule goes off the list with its reason. */
export function markRules(list, row, about, left = []) {
  const { marks } = ofCount(
      countOf(
        row,
        about,
        list.map(m => m.rule.id),
      ),
      about.late,
    ),
    stay = list.filter(m => {
      const by = marks.filter(k => k.change.begins && k.rules.includes(m.rule.id)),
        off = by.find(k => k.side === 'before' && k.state === 'good');
      if (!off || by.some(k => k.side && k.side !== 'before')) return true;
      left.push({
        rule: m.rule,
        why: `The law begins on ${startOf(off.change)}, and ${DAY_OF[off.change.event].replace(
          /^the day of /,
          'the day entered for ',
        )} is ${day(off.day)}.`,
        cite: off.change.authority[0].cite,
      });
      return false;
    });
  return stay.map(m => markRule(m, marks));
}
export const marksOf = (row, about, ids) => ofCount(countOf(row, about, ids), about.late).marks;
/* A note under the figures that names the day and the open point by itself (notes.mjs). */
const inNote = m => m.change.said && !m.late && (m.change.outputs.join() === 'note' || !!m.change.finding);
/* What stands beside the figures of a count: a start that is in doubt, a text read before its day, a change that came after the check. */
export function figureMarks(row, about) {
  const c = ofCount(countOf(row, about), about.late);
  return c.closed
    ? []
    : c.marks
        .filter(m => m.line && !m.change.scope && !inNote(m))
        .map(sayMark)
        .filter(Boolean);
}
/* What the client reads about the changes one rule carries, each sentence once. */
export const clientChanges = m => [...new Set((m.each || [m]).map(x => x.change && x.change.client).filter(Boolean))];
/* Which charges a mark of a merged rule speaks of. → [{ ids, …mark }] */
export function changesOf(m) {
  if (!m.each) return m.change ? [{ ...m.change, ids: [] }] : [];
  const by = new Map();
  m.each.forEach(x => {
    if (!x.change) return;
    if (!by.has(x.change.text)) by.set(x.change.text, { ...x.change, ids: [] });
    by.get(x.change.text).ids.push(x.id);
  });
  return [...by.values()].map(x => (x.ids.length === m.each.length ? { ...x, ids: [] } : x));
}

/* ---- the age of the copy ---- */
/* Every statement that has to stand at the head of the app, the gravest first. update: what the last look for a newer copy brought (update.js), or null where a copy never looks. */
export function noticesFor(state, update = null) {
  const today = todayOf(state),
    age = ageOf(checked, today),
    late = age.state === 'clock' ? [] : passedSince(checked, today),
    out = [];
  if (age.state === 'clock')
    out.push({
      id: 'clock',
      tone: 'stop',
      short: 'Check the clock on this device.',
      text: `Check the clock on this device. It says ${day(today)}, and this copy was checked on ${day(
        checked,
      )}. Until the clock is right, this app cannot tell how old it is.`,
    });
  if (late.length)
    out.push({
      id: 'passed',
      tone: 'stop',
      short: `${late.length === 1 ? 'One change' : late.length + ' changes'} in the law since the check on ${shortDay(
        checked,
      )}${age.state === 'old' ? `, ${age.days} days ago` : ''}.`,
      text: `${
        late.length === 1 ? 'One known change' : late.length + ' known changes'
      } in the law took effect after this copy was checked on ${day(checked)}: ${late
        .map(id => `${changeOf(id).title}, ${startOf(changeOf(id))}`)
        .join('; ')}. The statements ${late.length === 1 ? 'it touches' : 'they touch'} are marked.`,
    });
  if (age.state === 'old')
    out.push({
      id: 'old',
      tone: 'stop',
      short: `Checked ${shortDay(checked)}, ${age.days} days ago.`,
      text: `This copy was checked on ${day(checked)}. That was ${
        age.days
      } days ago. ${COPY_OPEN} Check for changes in the law before you rely on it.`,
    });
  if (update) out.push(update);
  return out;
}
/* The one line for the head of the screen and the foot of a page: the gravest of these, and after it what the last look brought. A change that has passed must not hide that the look failed. */
export const headline = l => [l[0]?.short, l.length > 1 && l[l.length - 1].after].filter(Boolean).join(' ');
/* One line for the head of a report: when the rules were checked, and what is wrong with that. */
export function sourcesLine(state) {
  if (!checked) return '';
  const l = noticesFor(state);
  return `Sources checked ${longDate(checked)}.${l
    .map(
      x =>
        ' ' +
        {
          clock: 'The clock of the device was set to an earlier day. Check it.',
          passed: x.text.replace(/ took effect after this copy was checked on [^:]*:/, ' took effect since then:'),
          old: `That was ${ageOf(checked, todayOf(state)).days} days ago. Check for changes in the law.`,
        }[x.id],
    )
    .join('')}`;
}
export function clientSources(state) {
  if (!checked) return '';
  const l = noticesFor(state);
  return `The law in this sheet was checked on ${longDate(checked)}.${
    l.length ? ' Ask your lawyer what has changed since then.' : ''
  }`;
}

/* ---- the whole case ---- */
const NAMES = ['offense', 'hearing', 'sentencing', 'license', 'filing', 'program', 'suspicion', 'release'];
/* view: caseView(state). Which known changes touch this case and how each stands, which days are missing, and which sources are under review. */
export function currencyOf(state, view) {
  const by = new Map(),
    each = [];
  for (const v of view.views) {
    /* A charge that ended without a conviction has no figures. What is still listed for it can turn on a day. */
    const ids = view.consequences.filter(m => m.ids.includes(v.id)).map(m => m.rule.id),
      f = { ...countOf(v.row, v.about, ids), ...(isOut(v.charge) && { line: 'none', span: null }) },
      c = ofCount(f, v.about.late);
    each.push({ id: v.id, ...c });
    c.marks.forEach(m => {
      const k = m.change.id,
        /* A charge whose offense date is still to come, or comes after its plea or sentence, is not compared at all, by whatever day a change goes. */
        early = isEarly(v) ? 'early' : isAfter(v) ? 'order' : '';
      if (!by.has(k)) by.set(k, { change: m.change, at: [] });
      by.get(k).at.push({
        id: v.id,
        /* The change that began or ended the listing says that the listing does not fit. */
        state: early ? early : c.fit && m === c.turn ? 'line' : m.state,
        side: m.side,
        day: m.day,
        late: m.late && !early,
        why: m.why,
        rules: m.rules,
        line: m.line,
      });
    });
  }
  /* Rule 590 reaches the plea and no single count. */
  known()
    .changes.filter(c => c.event === 'hearing' && c.outputs.includes('plea'))
    .forEach(c => {
      const hearing = (state.dates || {}).hearing || '',
        m = ofPlea(c, hearing);
      by.set(c.id, { change: c, at: [{ id: 0, day: hearing, rules: [], line: false, ...m }] });
    });
  const touching = [...by.values()].sort((a, b) => (a.change.date < b.change.date ? -1 : 1)),
    missing = NAMES.map(event => {
      const l = touching.filter(t => t.at.some(x => x.state === 'date' || x.state === 'soon') && eventOf(t) === event);
      return {
        event,
        changes: l.map(t => t.change),
        /* The charges that miss it. The other days belong to the case as a whole. */
        ids: !['offense', 'license', 'release'].includes(event)
          ? []
          : [...new Set(l.flatMap(t => t.at.filter(x => !x.day && x.id).map(x => x.id)))].sort((a, b) => a - b),
      };
    }).filter(x => x.changes.length);
  return {
    each,
    touching,
    missing,
    marked: touching.filter(t =>
      t.at.some(x => ['review', 'crosses', 'ahead', 'line', 'outside'].includes(x.state) || x.late),
    ),
  };
}
/* The day that is missing may belong to another event than the change itself: the fee for child victims asks for the offense too. */
const eventOf = t => {
  const x = t.at.find(y => y.state === 'date' && y.why),
    e = x ? x.why : t.change.event;
  /* A plea is entered on the day of the hearing. */
  return e === 'plea' ? 'hearing' : e;
};
const ofPlea = (c, hearing) => {
  const side = !hearing ? '' : hearing < c.date ? 'before' : 'after';
  return { side, late: false, state: !side ? 'date' : side === 'after' && c.date > checked ? 'ahead' : 'good' };
};
/* “Applied: the law from January 1, 2024.” One line for each change in the sheet about sources. */
export const STANDS = {
  good: 'The day entered lies where this app holds the law.',
  soon: 'Nothing to change before that day.',
  ahead: 'The later text applies. It was read before it took effect.',
  date: 'Turns on a day that is not entered.',
  early: 'Not compared, because the offense date is still to come.',
  order: 'Not compared, because the dates entered cannot all be right.',
  review: 'Not settled for the day entered.',
  crosses: `This app does not hold the law for that day. ${LAW_OPEN}`,
  line: 'The listing was not in force on that day.',
  outside: 'Outside this app.',
};

/* ---- the authorities ---- */
export { authorityOf, labelOf, lagOf, known, changeOf, startOf };
/* “Federal text as published through Dec. 17, 2026.” It stands beside each rule that rests on a federal text. A page that opens today can still show an older edition, so the day of the check says less here. With several sources the earliest day counts. */
export const federalThrough = r => {
  const l = lagOf((r.authority || []).map(a => a.cite)).filter(s => s.federal);
  return l.length ? `Federal text as published through ${shortDay(l.map(s => s.day).sort()[0])}.` : '';
};
/* “(review granted)” beside a citation, or nothing. */
export const cited = cite => {
  const l = String(cite || '')
    .split('; ')
    .map(x => [x, labelOf(x)]);
  return l.some(x => x[1]) ? l.map(([x, y]) => (y ? `${x} (${y})` : x)).join('; ') : cite;
};
export { fitOf };
