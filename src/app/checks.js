/* What has been gone over in court. A check belongs to one side of one case as it stood when the check was made: its charges, their facts and scores, the agreement, the day of the hearing and the version of the rule. When any of these changes, every check on that side is taken off and kept apart as an earlier one, with the reason. The app never makes a check itself. */
import { lineName } from './model.js';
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
  score: 'a prior record score changed',
  terms: 'the plea or its terms changed',
  hearing: 'the hearing date changed',
  version: 'the version of the rule or of this list changed',
  offer: 'the offer was removed',
  cleared: 'they were cleared',
  older: 'they were made in an earlier version of the app',
};
const lineOf = c => (c.spec.offense === undefined ? c.spec : lineName(c.spec.offense));
export function signOf(c, side) {
  const l = side === 'offer' ? c.offer || [] : c.charges,
    { hearing = '', ...days } = c.dates || {};
  return {
    charges: print(l.map(x => [x.uid, lineOf(x), x.counted, x.outcome || '', x.count || ''])),
    facts: print([l.map(x => x.facts || {}), days, c.history || {}]),
    score: print([c.prs, c.prsBasis || '', c.counts || {}, l.map(x => x.own ?? null)]),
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
/* Run after every change of the case, and when one is opened. was: the case before, so an earlier set names the hearing it was made for. at: the time to name as the end of the old checks. */
export function renew(c, was = c, at = Date.now()) {
  number(c, was);
  for (const side of ['charged', 'offer']) {
    const { sign, marks } = checksOf(c, side);
    if (!Object.keys(marks).length) continue;
    const now = signOf(c, side),
      why = side === 'offer' && !c.offer ? ['offer'] : Object.keys(now).filter(k => !sign || sign[k] !== now[k]);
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
