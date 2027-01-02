/* What has been gone over in court. A check belongs to one side of one case as it stood when the check was made: its charges, their facts and scores, what is known about the person, the agreement, the day of the hearing and the version of the rule. When any of these changes, every check on that side is taken off and kept apart as an earlier one, with the reason. The app never makes a check itself. */
import { risksOf } from '../engine/risks.mjs';
import { lineName, seenOf } from './model.js';
import { number } from './counts.js';
import { WORDING, pleaOf, versionOf } from './hearing.js';

/* A short print of a value, enough to see that it changed. */
export function print(x) {
  const t = JSON.stringify(x) || '';
  let a = 0xdeadbeef,
    b = 0x41c6ce57;
  for (let i = 0; i < t.length; i++) {
    const c = t.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
export const WHY = {
  charges: 'the charges changed',
  facts: 'a fact of the case changed',
  /* The same words on purpose. Other people can read the screen in court, so it never says which private fact it was. */
  person: 'a fact of the case changed',
  /* Also where the number is the same and only its source, the convictions behind it or a mark on them is new. */
  score: 'a prior record score or what it rests on changed',
  terms: 'the plea or its terms changed',
  hearing: 'the hearing date changed',
  version: 'the version of the rule or of this list changed',
  offer: 'the offer was removed',
  cleared: 'they were cleared',
  older: 'they were made in an earlier version of the app',
};
const lineOf = c => (c.spec.offense === undefined ? c.spec : lineName(c.spec.offense));
/* Only what somebody entered, in one order. A blank is left out, so a form that is opened and saved as it was changes nothing. */
function entered(x) {
  if (Array.isArray(x)) {
    const l = x.map(entered).filter(y => y !== undefined);
    return l.length ? l.sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1)) : undefined;
  }
  if (x && typeof x === 'object') {
    const l = Object.keys(x)
      .sort()
      .map(k => [k, entered(x[k])])
      .filter(([, y]) => y !== undefined);
    return l.length ? Object.fromEntries(l) : undefined;
  }
  return x === '' || x === null ? undefined : x;
}
/* What is known about the person, and what has happened to them: the private answers, guns, custody, protection orders and contempt cases, and each arrest, plea or listing with its day. It changes the advice before a plea on both sides. That a notice was given or a step was taken is a record, not a fact the advice rests on. */
function personOf(c) {
  const { done, proof, orders, contempts, ...risks } = risksOf(c),
    bare = l => l.map(({ id, given, planned, got, written, proof, ...x }) => x);
  return entered({
    profile: c.profile,
    risks: { ...risks, orders: bare(orders), contempts: bare(contempts) },
    events: bare((c.events || []).filter(e => e.at)),
  });
}
export function signOf(c, side) {
  const l = side === 'offer' ? c.offer || [] : c.charges,
    { hearing = '', ...days } = c.dates || {};
  return {
    charges: print(l.map(x => [x.uid, lineOf(x), x.counted, x.outcome || '', x.count || ''])),
    facts: print([l.map(x => x.facts || {}), days, c.history || {}]),
    person: print(personOf(c)),
    /* What was looked up about the convictions counts once it is entered, so the checks of an older case stay on. */
    score: print([
      c.prs,
      c.prsBasis || '',
      c.counts || {},
      l.map(x => x.own ?? null),
      ...(c.prsSeen ? [seenOf(c)] : []),
    ]),
    terms: print(pleaOf(c, side)),
    hearing: print(hearing),
    version: print([versionOf(hearing), WORDING]),
  };
}
const blank = () => ({ sign: null, marks: {} });
export const checksOf = (c, side = c.side) => ({ ...blank(), ...(c.checks || {})[side] });
export const marksOf = (c, side) => checksOf(c, side).marks;
/* The most recent set that was taken off this side, unless new checks have been made since. */
export const lastTaken = (c, side = c.side) =>
  Object.keys(marksOf(c, side)).length ? null : (c.past || []).filter(x => x.side === side).slice(-1)[0] || null;
/* A set that went because something private changed. The lawyer's own page says so (Case.jsx), the court view does not. */
export const isPrivate = t => !!t && t.why.includes('person');

/* These change a copy of the case. */
export function takeOff(c, side, why, at = Date.now()) {
  const { marks } = checksOf(c, side),
    list = Object.values(marks);
  c.checks = { ...c.checks, [side]: blank() };
  if (!list.length) return;
  c.past = [
    ...(c.past || []),
    { side, at, why, hearing: (c.dates || {}).hearing || '', rev: pleaOf(c, side).rev, marks: list },
  ].slice(-12);
}
export function mark(c, side, key, label) {
  const now = checksOf(c, side),
    marks = { ...now.marks };
  if (marks[key]) delete marks[key];
  else marks[key] = label;
  c.checks = { ...c.checks, [side]: { sign: Object.keys(marks).length ? signOf(c, side) : null, marks } };
}
/* What has changed since a set was made. An earlier version of the app did not write down all that a check rests on, so nobody can tell, and its checks go for that reason. */
function changed(sign, now) {
  const l = Object.keys(now),
    has = k => !!sign && sign[k] !== undefined;
  return [...(l.every(has) ? [] : ['older']), ...l.filter(k => has(k) && sign[k] !== now[k])];
}
/* Run after every change of the case, and when one is opened. was: the case before, so an earlier set names the hearing it was made for. at: the time to name as the end of the old checks. */
export function renew(c, was = c, at = Date.now()) {
  number(c, was);
  for (const side of ['charged', 'offer']) {
    const { sign, marks } = checksOf(c, side);
    if (!Object.keys(marks).length) continue;
    const why = side === 'offer' && !c.offer ? ['offer'] : changed(sign, signOf(c, side));
    if (!why.length) continue;
    const kept = { ...c, dates: was.dates, plea: was.plea };
    takeOff(kept, side, why, at);
    c.checks = kept.checks;
    c.past = kept.past;
  }
  /* Checks of an earlier version of the app did not say what they rested on. */
  if (c.said && Object.keys(c.said).length)
    c.past = [
      ...(c.past || []),
      {
        side: c.side,
        at: c.updated || 0,
        why: ['older'],
        hearing: '',
        rev: 0,
        marks: Object.keys(c.said).map(k => k.split('|')[1]),
      },
    ].slice(-12);
  delete c.said;
}
