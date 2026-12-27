/* How the counts of a case ended, in words: under the title of every report, beside the totals, and on the client's sheet. The client's sentences are in content/plain.json under "counts". */
import plain from '../../content/plain.json';
import { cap, chargesOf, fullName } from './model.js';
import { noSentence, stateOf } from './counts.js';
import { isClosed, isOdd } from './currency.js';
import { isHeld } from './misfit.js';

const HOW = ['withdrawn', 'acquitted', 'merged', 'unknown'],
  low = t =>
    /^([A-Z]{2}|[A-Z]-\d|U\.S|Act \d|Pennsylvania|Medicare)/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1);

const groups = v => HOW.map(how => [how, v.views.filter(x => x.outcome === how)]).filter(g => g[1].length),
  /* Whether anything is still listed for a charge that ended without a conviction. */
  lasts = (v, l) => l.some(x => v.consequences.some(m => m.each.some(e => e.out && e.id === x.id))),
  allOpen = v => v.live.length > 0 && v.live.every(x => x.maybe);
const and = l => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);
/* For the lawyer: one entry for each charge that ended without a conviction, one for all that merged, and one for all whose outcome is not known. An ordinary conviction says nothing. */
export const endedLines = v =>
  groups(v).flatMap(([how, l]) => {
    const many = l.length > 1,
      it = many ? 'them' : 'it',
      line = (l, ...said) => ({
        how,
        ids: l.map(x => x.id),
        text: [
          `${cap(stateOf(how))}: ${l.map(x => `charge ${x.id} (${low(fullName(x))})`).join(', ')}.`,
          ...said.filter(Boolean),
        ].join(' '),
      });
    if (how === 'merged')
      return line(l, `${many ? 'They add no sentence. Their' : 'It adds no sentence. Its'} other consequences stay.`);
    if (how === 'unknown')
      return line(
        l,
        allOpen(v)
          ? 'The figures show what a conviction would bring.'
          : `The totals show the case with ${it} and without ${it}. What needs a conviction waits for one.`,
      );
    return l.map(x => {
      const { listed, stays } = v.ended.find(e => e.id === x.id);
      return line(
        [x],
        'It is in no total.',
        listed.length && `Still listed, because no conviction is needed: ${listed.map(low).join('; ')}.`,
        stays.length && `What was done can still matter for ${and(stays.map(s => low(s.title)))}.`,
      );
    });
  });
/* [one|more than one] in a client sentence picks the words for the number of charges. {0} is the charges. */
const say = (t, ids, ...more) =>
  [chargesOf(ids), ...more].reduce(
    (s, x, i) =>
      s
        .split(`{${i}}`)
        .map((p, k, all) => p + (k < all.length - 1 ? (k || p ? x : cap(x)) : ''))
        .join(''),
    t.replace(/\[([^|\]]*)\|([^\]]*)\]/g, (_, a, b) => (ids.length > 1 ? b : a)),
  );
export const endedForClient = v =>
  groups(v).flatMap(([how, l]) => {
    const ids = l.map(x => x.id);
    return [
      say(plain.counts[how === 'unknown' && allOpen(v) ? 'open' : how], ids),
      ...(lasts(v, l) || v.ended.some(e => ids.includes(e.id) && e.stays.length) ? [say(plain.counts.after, ids)] : []),
    ];
  });
/* Why a charge is not in the totals, in a few words. */
export function outOfTotals(v) {
  return (v.totals ? v.totals.left : []).map(id => {
    const x = v.views.find(q => q.id === id),
      t = x.twin;
    return {
      id,
      why:
        x.outcome && x.outcome !== 'unknown' && x.outcome !== 'own'
          ? stateOf(x.outcome)
          : x.row.none
          ? isHeld(x)
            ? 'held back, because its line and the entered history do not match'
            : isOdd(x)
            ? 'its offense date is not a day on the calendar'
            : x.row.none.closed
            ? 'not calculated for the day of the offense'
            : 'no crime on the facts entered'
          : t
          ? `${t.known ? 'same' : 'counted as one'} ${t.event} ${t.known ? 'as' : 'with'} charge ${t.with}`
          : '',
    };
  });
}
export const notInTotals = v => {
  const l = outOfTotals(v);
  return l.length ? `Not in the totals: ${l.map(x => `charge ${x.id}${x.why ? ` (${x.why})` : ''}`).join(', ')}.` : '';
};
/* What the numbers of a side cover, where a charge has none because the app could not work it out: the day of the offense, an entry that is no day, or a DUI line that the entered history contradicts. It stands before the first number wherever numbers stand, and again on each page they run on to, so nobody takes one charge for the whole case. Empty where every charge has its numbers, and where none has. */
const EVERY = [
  '',
  '',
  'both charges',
  ...'three four five six seven eight nine'.split(' ').map(n => `all ${n} charges`),
];
export function scopeLine(v) {
  const gap = v.live.filter(x => isClosed(x) && !noSentence(x.charge)),
    on = v.live.filter(x => !x.row.none),
    n = gap.length + on.length,
    names = l => chargesOf(l.map(x => x.id));
  return gap.length && on.length
    ? `These numbers cover ${names(on)} only. ${cap(names(gap))} ${
        gap.length > 1 ? 'need' : 'needs'
      } a separate review. We cannot give a total for ${EVERY[n] || `all ${n} charges`}.`
    : '';
}
/* The note on two counts from one event names the charge it stands for, unless its words already do. */
export const twinLine = x =>
  (new RegExp(`\\b${x.id}\\b`).test(x.twin.text) ? '' : `Charge ${x.id}: `) +
  (new RegExp(`\\b${x.id}\\b`).test(x.twin.text) ? x.twin.text : low(x.twin.text));
/* The same for the client. Pairs that read alike are told once. */
export function apartForClient(v) {
  const by = new Map();
  v.live
    .filter(x => x.twin)
    .forEach(x => {
      const t = x.twin,
        /* open: nobody has entered whether both came from one event, so both are counted. each: one event, and both are counted all the same. */
        key = t.own
          ? 'own'
          : !t.known
          ? t.part
            ? 'part-open'
            : t.open
            ? 'both-open'
            : 'one-open'
          : t.counted
          ? 'each'
          : t.part
          ? 'part'
          : t.open
          ? 'both'
          : 'one',
        k = [key, t.event, t.act, /^part/.test(key) ? t.with : ''].join('|');
      by.set(k, {
        key,
        t,
        ids: [...new Set([...(by.get(k)?.ids || []), x.id, ...(/^(part|one)$/.test(key) ? [] : [t.with])])],
      });
    });
  return [...by.values()].map(({ key, t, ids }) =>
    say(
      plain.counts.apart[key],
      ids.sort((a, b) => a - b),
      t.event,
      t.act,
      'charge ' + t.with,
      t.many,
    ),
  );
}
/* Beside the figures of one charge: why they are not simply added. */
export const NOT_ADDED = {
  merged: 'Merged for sentencing. These figures are for this charge alone and are not added to the totals.',
  unknown: 'Outcome not known. These figures are for a conviction.',
  withdrawn: 'Withdrawn or dismissed. This page shows what a conviction would have brought.',
  acquitted: 'Acquitted. This page shows what a conviction would have brought.',
};
export const standing = x => plain.counts.alone[x.outcome] || '';
/* What was done can still matter to the client where a charge ended without a conviction. */
export const lastingFor = v =>
  v.ended
    .filter(e => e.stays.length)
    .map(e => ({
      title: `Charge ${e.id}, even without a conviction`,
      lines: e.stays.map(s => plain.counts.stays[s.id]),
    }));
