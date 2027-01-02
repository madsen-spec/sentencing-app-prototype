/* The words for what waits for a person: one thing that two windows entered in two ways (merge.js), and a saved count that this version cannot calculate (saved.js). Nothing is chosen or changed here, and there is no screen. */
import { basisOf, boardName, cap, charge, factsFor, lineScores, nameOf, seenOf } from './model.js';
import { FLAGS, ROLES, citizenWords } from './areas.js';
import {
  COUNT,
  DATES,
  DUI_ASKED,
  DUI_WHAT,
  EARLIER,
  ENTRY,
  HOW,
  PLEA,
  PROGRAM,
  PRS_SEEN,
  RISK,
  SUSPICION,
  UNKNOWN,
  YESNO,
} from './questions.js';
import { EVENTS, whenOfEvent } from './duties.js';
import { SAID, isSure } from './reminders.js';
import { dayOf, dayWords, hourWords, isDay, isTime } from '../engine/calendar.mjs';
import { idsOf, outcomeOf, stateOf } from './counts.js';
import { inPlace, keyOf, openSplits, same } from './merge.js';
import { dayBehind, lineOf, notCalculated, pack, unpackOne, wordsOf } from './saved.js';

/* ---- one value in words ---- */
const day = t => (isTime(t) ? `${hourWords(t)} on ${dayWords(dayOf(t))}` : dayWords(t)),
  /* A value of any kind, for a field that this file has no words for. */
  any = v =>
    v === undefined || v === null || v === ''
      ? 'Not entered'
      : v === true
      ? 'Yes'
      : v === false
      ? 'No'
      : isDay(v) || isTime(v)
      ? day(v)
      : Array.isArray(v)
      ? v.map(any).join(', ') || 'None'
      : typeof v === 'object'
      ? 'Several entries'
      : String(v),
  from = options => v => (options.find(o => o[0] === (v ?? '')) || [])[1] || any(v),
  /* “homeAge” is “Home age”. */
  spelled = k =>
    cap(
      String(k)
        .replace(/([A-Z])/g, ' $1')
        .toLowerCase(),
    ),
  gone = (k, words) => was => was[k] ? words(was[k]) : 'Taken out';
const low = t => t.charAt(0).toLowerCase() + t.slice(1);
const NO_YES = from(YESNO),
  SOME = from([['some', 'Yes'], ['none', 'No'], UNKNOWN]),
  answer = q => (q.options ? from(q.options) : any);

/* ---- the name of a count ---- */
/* A count as it is stored, or as the app holds it. */
function titled(x) {
  try {
    const one = unpackOne(x);
    if (one) return charge(one, null).title.filter(Boolean)[0];
    return wordsOf(lineOf(x).before) || 'A count without words';
  } catch {
    return wordsOf(x.rec) || 'A count that cannot be read';
  }
}
const PLACE = { charges: 'Charge', offer: 'Offer, charge', was: 'Taken off the filed charges' };
function countName(c, list, uid, values) {
  const l = c[list] || [],
    i = l.findIndex(x => x.uid === uid),
    x = l[i] || values.map(v => v.was[uid]).find(Boolean);
  return [PLACE[list] + (i < 0 || list === 'was' ? '' : ' ' + idsOf(l)[i]), x && titled(x)].filter(Boolean).join(': ');
}

/* ---- what a place in the case is called ---- */
const EARLY = {
  how: ['What did the earlier case end in?', from(HOW)],
  offense: ['Day that offense was committed', any],
  convicted: ['Day of conviction', any],
  sentenced: ['Day of sentence', any],
  confined: ['Was the person confined on that sentence?', NO_YES],
  released: ['Day of release', any],
  strike: ['Was it sentenced as a second strike?', NO_YES],
  event: ['Which criminal transaction did it come from?', v => (v ? 'Transaction ' + v : any(v))],
  disputed: ['Is it disputed whether this was a separate criminal transaction?', NO_YES],
  admitted: ['Does the person admit it?', NO_YES],
};
const early = x =>
  [
    x.kind === 'dui' ? from(DUI_WHAT)(x.what) : from(HOW)(x.how),
    (x.convicted || x.accepted || x.offense) && day(x.convicted || x.accepted || x.offense),
  ]
    .filter(Boolean)
    .join(', ');
const event = x => `${from(EVENTS)(x.kind)}, ${x.at ? day(x.at) : 'no day entered'}`,
  noted = x => `${x.at ? day(x.at) : 'No full date'}, ${isSure(x) ? 'confirmed' : 'not confirmed'}`;
/* → [what it belongs to, what it is called, one version of it in words]. c: the case in the form of the store. */
function placed(c, { at, keys, values }) {
  const [a, b, d, e] = at,
    k = keys[0],
    one = words => was => words(was[k]),
    other = where => [where, spelled(k), one(any)];
  if (!at.length) {
    if (k === 'label') return ['', 'Test label', one(v => (v && v.trim() ? `“${v.trim()}”` : 'No label'))];
    if (k === 'prs')
      return [
        '',
        'Prior record score',
        was =>
          [
            was.prs === null || was.prs === undefined ? 'No score' : `Score ${was.prs}, ${basisOf(was)}`,
            /* Two versions can differ in these marks alone. */
            ...(values.some(v => v.was.prsSeen)
              ? [
                  `express finding for juvenile adjudications: ${low(
                    from(PRS_SEEN.juvenile.options)(seenOf(was).juvenile),
                  )}`,
                  `lapse: ${low(from(PRS_SEEN.lapse.options)(seenOf(was).lapse))}`,
                ]
              : []),
          ].join('; '),
      ];
    if (k === 'offer')
      return [
        '',
        'The offer',
        one(v => (v ? `An offer with ${v.length} ${v.length === 1 ? 'charge' : 'charges'}` : 'No offer')),
      ];
    return other('');
  }
  if (PLACE[a]) {
    if (at.length === 1)
      return [
        countName(c, a, k, values),
        'Is this count still in the case?',
        gone(k, () => 'Kept, with what was changed on it'),
      ];
    const where = countName(c, a, b, values);
    if (at.length === 2) {
      if (k === 'own')
        return [
          where,
          'Score of this count',
          one(v => (v === null || v === undefined ? 'The case score' : `Score ${v} for this count only`)),
        ];
      if (k === 'outcome' || k === 'counted')
        return [where, 'How did this count end?', was => cap(stateOf(outcomeOf(was))) || 'Convicted, or still open'];
      if (k === 'spec') return [where, 'The offense', was => (was.spec ? titled(was) : any())];
      return other(where);
    }
    if (d === 'facts') {
      const x = (c[a] || []).find(y => y.uid === b);
      let q = COUNT[k];
      try {
        q ||= factsFor(charge(unpackOne(x), null).row).find(f => f.id === k);
      } catch {
        /* a count that is not calculated has no questions */
      }
      return q ? [where, q.label, one(answer(q))] : other(where);
    }
    return other(where);
  }
  if (a === 'dates') {
    const l = [
      ...DATES,
      ['hearing', PLEA.hearing.label],
      ['program', PROGRAM.label],
      ['suspicion', SUSPICION.label],
    ].find(x => x[0] === k);
    return l ? ['', l[1], one(any)] : other('Dates');
  }
  if (a === 'profile') {
    const f = FLAGS.find(x => x.id === k),
      where = 'About the defendant';
    if (k === 'noncitizen') return [where, f.q, one(citizenWords)];
    if (f) return [where, f.q || f.label, one(v => (v === undefined || v === null ? 'Not known' : any(v)))];
    if (k === 'entry') return [where, ENTRY.label, one(v => (typeof v === 'boolean' ? any(v) : 'Not known'))];
    if (k === 'homeAge') return [where, 'Age of the person who lives there', one(any)];
    if (k === 'homeDays') return [where, 'Days lived there in one calendar year', one(any)];
    if (k === 'educator') return [where, 'Is the person an educator?', one(any)];
    if (k === 'boards') return [where, 'License or job', one(v => (v || []).map(boardName).join(', ') || 'None')];
    if (k === 'childRole')
      return [
        where,
        'Role with children',
        one(
          v =>
            []
              .concat(v || [])
              .map(from(ROLES))
              .join(', ') || 'None',
        ),
      ];
    return other(where);
  }
  if (a === 'history') {
    const where = 'Earlier convictions';
    if (at.length === 1) {
      if (k === 'older') return [where, 'Any earlier conviction covered by the older registration law?', one(SOME)];
      return EARLIER[k] ? [where, EARLIER[k].label, one(SOME)] : other(where);
    }
    if (b === 'notice' && EARLIER[k]) return [EARLIER[k].label, 'Has the Commonwealth given notice?', one(NO_YES)];
    if (b === 'ruling' && EARLIER[k])
      return [EARLIER[k].label, 'What has the court ruled?', one(from(EARLIER[k].ruling || []))];
    if (b === 'covers' && EARLIER[k])
      return [
        EARLIER[k].label,
        'Which charges does the ruling cover?',
        one(v => (v || []).map(uid => countName(c, 'charges', uid, [])).join('; ') || 'None marked'),
      ];
    if (b === 'list') {
      if (at.length === 2) return [where, 'Is this entry still there?', gone(k, early)];
      const list = (c.history || {}).list || [],
        x = list.find(y => keyOf(y) === d) || {},
        n = list.filter(y => y.kind === x.kind).indexOf(x) + 1,
        its = [`${(EARLIER[x.kind] || {}).label || where}, entry ${n}`];
      if (x.kind === 'dui') {
        if (k === 'what') return [...its, 'What was it?', one(from(DUI_WHAT))];
        const q = DUI_ASKED.find(y => y.id === k && y.of.includes(x.what)) || DUI_ASKED.find(y => y.id === k);
        return q ? [...its, q.label, one(answer(q))] : other(its[0]);
      }
      if (k === 'listed' && EARLIER[x.kind]) return [...its, EARLIER[x.kind].listed, one(NO_YES)];
      return EARLY[k] ? [...its, EARLY[k][0], one(EARLY[k][1])] : other(its[0]);
    }
    return other(where);
  }
  if (a === 'plea') {
    const side =
      b === 'offer' ? 'Plea agreement in the offer' : b === 'charged' ? 'Plea to the charges as filed' : 'Plea hearing';
    if (k === 'terms') return [side, 'Terms of the agreement', one(v => (v && v.trim() ? `“${v.trim()}”` : any()))];
    return PLEA[k] ? [side, PLEA[k].label, one(answer(PLEA[k]))] : other(side);
  }
  if (a === 'events') {
    if (at.length === 1) return ['Events', 'Is this entry still there?', gone(k, event)];
    const x = (c.events || []).find(y => y.id === b),
      where = x ? from(EVENTS)(x.kind) : 'Events';
    if (d === 'given') return [where, 'When the notice was given', one(any)];
    if (d === 'planned') return [where, 'When the notice is planned for', one(any)];
    if (d === 'got') return [where, 'Did the notice go to the right person?', one(NO_YES)];
    if (d === 'written') return [where, 'Was the notice in writing?', one(NO_YES)];
    if (d === 'proof') return [where, 'Is there proof of the notice?', one(any)];
    return k === 'at' ? [where, x ? whenOfEvent(x.kind) : 'When it happened', one(any)] : other(where);
  }
  if (a === 'reminders') {
    const where = 'Dates from the interview',
      x = at.length > 1 && (c.reminders || []).find(y => y.id === b);
    return x
      ? [where, SAID[x.from], noted]
      : [where, 'Is this entry still there?', gone(k, y => `${SAID[y.from]}: ${noted(y)}`)];
  }
  if (a === 'risks') {
    /* list: the questions of RISK. where: whose answer it is. */
    const asked = (list, where) => {
        const q = list.find(x => x[0] === k);
        return q ? [where, q[1], one(q[2].day || q[2].when ? any : from(q[2].options || YESNO))] : other(where);
      },
      lists = { orders: 'Protection order', contempts: 'Contempt case' };
    if (b === 'custody') return asked(RISK.custody, 'Custody case');
    if (b === 'victim') return [countName(c, 'charges', k, []), 'Who was the victim?', one(from(RISK.victim))];
    if (lists[b]) {
      if (at.length === 2)
        return [lists[b], 'Is this entry still there?', gone(k, () => 'Kept, with what was changed in it')];
      const n = ((c.risks || {})[b] || []).findIndex(x => x.id === d) + 1;
      return asked(RISK[b], n ? `${lists[b]} ${n}` : lists[b]);
    }
    if (b === 'done' || b === 'proof')
      return ['Do first', b === 'done' ? 'When a step was taken' : 'Is there proof of a step?', one(any)];
    if (k === 'county') return ['', RISK.county[0], one(from(RISK.county[1]))];
    return asked(RISK.gun, 'Guns');
  }
  if (a === 'checks') return ['Court view', 'A check', one(v => (v ? 'Checked: ' + v : 'Not checked'))];
  return other(spelled(e || d || b || a));
}
/* Everything that waits for a choice in the case on the screen.
   → { id, where, label, values: [{ was, words, by, at }] }. A value that stands in the case now and is none of the two, as after a later change, is listed too and has no window. */
export function conflictsOf(c) {
  const stored = pack(c);
  return openSplits(stored).map(x => {
    const [where, label, words] = placed(stored, x),
      now = inPlace(stored, x),
      all = x.values.some(v => same(v.was, now)) ? x.values : [...x.values, { was: now, by: null, at: 0 }];
    return { id: x.id, where, label, values: all.map(v => ({ ...v, words: words(v.was) })) };
  });
}

/* ---- counts that are not calculated ---- */
export const WHY_ASIDE = {
  gone: 'This version of the app does not list this line.',
  ambiguous: 'This line could be one of several in this version, and none was chosen.',
};
/* One count that stands aside: its old words, why it is not calculated, and the figures an earlier version showed for it. c: the case. An earlier figure is not shown where the day it rests on cannot be right. */
export function asideView(x, c) {
  const stored = pack(c),
    day = dayBehind(stored, x.uid),
    /* While a choice in the case is open, nobody can say which of its values an earlier figure went by. */
    f = !day.why && !openSplits(stored).length && x.figures && x.figures.says;
  return {
    uid: x.uid,
    n: x.n ?? null,
    title: (x.figures && x.figures.title) || wordsOf(x.was) || 'A count without words',
    name: (x.was && x.was.cite) || (x.figures && x.figures.name) || '',
    grade: (x.was && x.was.cls) || '',
    why: WHY_ASIDE[x.why] || WHY_ASIDE.gone,
    ask: x.why === 'ambiguous',
    day,
    /* An earlier version showed figures for it. */
    kept: !!(x.figures && x.figures.says),
    before: f
      ? [f.range, f.maximum && 'Max ' + f.maximum.charAt(0).toLowerCase() + f.maximum.slice(1)].filter(Boolean)
      : [],
  };
}
export const asides = (c, side = c.side) => notCalculated(c, side).map(x => asideView(x, c));
/* What a page with figures says about the counts that are not in them. client: in words for the person. */
export function leftAside(c, side = c.side, client = false) {
  const at = side === 'offer' && c.offer ? 'offer' : 'charged',
    names = k =>
      asides(c, k)
        .map(x => x.title)
        .join('; '),
    own = names(at),
    other = c.offer ? names(at === 'offer' ? 'charged' : 'offer') : '',
    /* With an offer in the case, the page also compares the two sides. */
    [here, there] = !c.offer
      ? ['']
      : at === 'offer'
      ? [' in the offer', ' as charged']
      : [' as charged', ' in the offer'];
  return [
    own &&
      (client
        ? `Not covered${here}: ${own}. Ask your lawyer about it.`
        : `Not calculated${here}: ${own}. No figure and no consequence here takes it into account.`),
    other &&
      (client
        ? `Not covered${there}: ${other}. Ask your lawyer about it.`
        : `Not calculated${there}: ${other}. The comparison leaves it out.`),
  ]
    .filter(Boolean)
    .join(' ');
}
/* The plea list names what the record needs for each charge, so it says which charges it does not have. */
export function leftOffPlea(c, side = c.side) {
  const l = asides(c, side === 'offer' && c.offer ? 'offer' : 'charged').map(x => x.title),
    [it, its] = l.length === 1 ? ['it', 'its'] : ['them', 'their'];
  return l.length
    ? `Not calculated: ${l.join(
        '; ',
      )}. This list does not cover ${it}. Add ${its} nature and possible sentence by hand.`
    : '';
}
/* A line that could be the saved one, for the question which it is. */
export const choiceWords = l => ({
  entry: l.entry,
  title: wordsOf(l),
  under: [l.cite, l.cls, l.ogs && 'OGS ' + lineScores({ ...l, id: l.entry })].filter(Boolean).join(', '),
});
/* The result that this line would have with the facts of the count. */
export function resultWith(x, entry, prs) {
  try {
    const v = charge({ ...x, spec: { offense: entry }, own: x.own ?? null }, prs);
    return { row: nameOf(v.row), view: v };
  } catch {
    return null;
  }
}
