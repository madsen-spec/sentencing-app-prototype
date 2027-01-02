/* How the counts of a case ended, in words: under the title of every report, beside the totals, and on the client's sheet. The client's sentences are in content/plain.json under "counts". */
import plain from '../../content/plain.json';
import { cap, chargesOf, fullName } from './model.js';
import { stateOf } from './counts.js';
import { isAfter, isClosed, isEarly, isOdd, isUnfit, isWaiting, lacksLaw } from './currency.js';
import { NEITHER, addsNone, heldBy, isHeld } from './misfit.js';

const HOW = ['withdrawn', 'acquitted', 'merged', 'unknown'],
  low = t =>
    /^([A-Z]{2}|[A-Z]-\d|U\.S|Act \d|Pennsylvania|Medicare)/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1);

const groups = v => HOW.map(how => [how, v.views.filter(x => x.outcome === how)]).filter(g => g[1].length),
  /* Whether anything is still listed for a charge that ended without a conviction. */
  lasts = (v, l) => l.some(x => v.consequences.some(m => m.each.some(e => e.out && e.id === x.id))),
  /* The charges whose outcome is not known, by what the totals show: the case with them and without them (both, model.js), only a conviction, or nothing, because the charge has no figures. */
  byTotals = l =>
    [
      ['unknown', l.filter(x => !x.row.none && x.both)],
      ['open', l.filter(x => !x.row.none && !x.both)],
      ['without', l.filter(x => x.row.none)],
    ].filter(g => g[1].length),
  /* The merged charges by what is listed for them. Nothing is, while the day of the offense keeps the law from being read. */
  byLaw = l =>
    [
      ['merged', l.filter(x => !lacksLaw(x))],
      ['mergedOut', l.filter(lacksLaw)],
    ].filter(g => g[1].length);
const and = l => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);
/* For the lawyer: one entry for each charge that ended without a conviction, one for all that merged, or two where nothing can be listed for some of them, and one for all whose outcome is not known, or two where some of those have no figures. An ordinary conviction says nothing. */
export const endedLines = v =>
  groups(v).flatMap(([how, l]) => {
    const many = l.length > 1,
      line = (l, ...said) => ({
        how,
        ids: l.map(x => x.id),
        text: [
          `${cap(stateOf(how))}: ${l.map(x => `charge ${x.id} (${low(fullName(x))})`).join(', ')}.`,
          ...said.filter(Boolean),
        ].join(' '),
      });
    if (how === 'merged')
      return byLaw(l).map(([key, l]) => {
        const many = l.length > 1;
        return line(
          l,
          `${many ? 'They add no sentence. Their' : 'It adds no sentence. Its'} other consequences ${
            key === 'merged'
              ? 'stay'
              : l.every(isOdd)
              ? `are not listed until ${many ? 'their days are' : 'its day is'} corrected`
              : 'are not listed, because of the day of the offense'
          }.`,
        );
      });
    if (how === 'unknown')
      return byTotals(l).map(([key, l]) => {
        const many = l.length > 1,
          it = many ? 'them' : 'it';
        return line(
          l,
          {
            unknown: `The totals show the case with ${it} and without ${it}. What needs a conviction waits for one.`,
            open: 'The figures show what a conviction would bring.',
            without: `${many ? 'They have' : 'It has'} no figures here, so no total counts ${it}.`,
          }[key],
        );
      });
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
/* [one|more than one] in a client sentence picks the words for the number of charges, and [one|two|more than two] tells two from more. {0} is the charges. */
const say = (t, ids, ...more) =>
  [chargesOf(ids), ...more].reduce(
    (s, x, i) =>
      s
        .split(`{${i}}`)
        .map((p, k, all) => p + (k < all.length - 1 ? (k || p ? x : cap(x)) : ''))
        .join(''),
    t.replace(/\[([^|\]]*)\|([^|\]]*)(?:\|([^\]]*))?\]/g, (_, a, b, more = b) =>
      ids.length > 2 ? more : ids.length > 1 ? b : a,
    ),
  );
export const endedForClient = v =>
  groups(v).flatMap(([how, l]) => {
    const ids = l.map(x => x.id);
    return [
      ...(how === 'unknown' ? byTotals(l) : how === 'merged' ? byLaw(l) : [[how, l]]).map(([key, l]) =>
        say(
          plain.counts[key],
          l.map(x => x.id),
        ),
      ),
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
          : isWaiting(x)
          ? 'a choice about it is open'
          : x.row.none
          ? isHeld(x)
            ? `held back, because its line ${
                {
                  number: 'and the entered history do not match',
                  level: 'and the alcohol level entered do not match',
                  both: `matches ${NEITHER}`,
                  passenger: 'and the answer about a passenger under 18 do not match',
                  several: 'and more than one of the entries do not match',
                }[heldBy(x)]
              }`
            : isEarly(x)
            ? 'its offense date is still to come'
            : isAfter(x)
            ? /* As short as it can be, because the first page of a report has it in a narrow column. */
              `offense date after ${x.row.none.behind}`
            : isOdd(x)
            ? 'its offense date is not a day on the calendar'
            : isUnfit(x)
            ? 'no offense date fits its figures'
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
/* What the numbers of a side cover, where a charge has none because the app could not work it out: the day of the offense, an entry that is no day, or a DUI line that the entered history or the alcohol level contradicts. A charge that adds nothing to a total, because it merged or is part of another one from the same crash, is neither covered nor missing. The sentence stands before the first number wherever numbers stand, and again on each page they run on to, so nobody takes one charge for the whole case. Empty where every charge has its numbers, and where none has. */
const EVERY = [
  '',
  '',
  'both charges',
  ...'three four five six seven eight nine'.split(' ').map(n => `all ${n} charges`),
];
export function scopeLine(v) {
  /* A figure that waits for a choice says so in its own place, and no total leaves such a charge out. */
  const gap = v.live.filter(x => isClosed(x) && !isWaiting(x) && !addsNone(x, v.live)),
    on = v.live.filter(x => !x.row.none && x.counted),
    n = v.live.length,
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
        /* open: nobody has entered whether both came from one event, so both are counted. which: nobody has entered which of several events it came from. each: one event, and both are counted all the same. */
        key = t.own
          ? 'own'
          : t.which
          ? 'which'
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
          : t.confirm
          ? 'confirm'
          : t.open
          ? 'both'
          : 'one',
        k = [key, t.event, t.act, /^part/.test(key) ? t.with : ''].join('|');
      by.set(k, {
        key,
        t,
        ids: [...new Set([...(by.get(k)?.ids || []), x.id, ...(/^(part|one|which)$/.test(key) ? [] : [t.with])])],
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
/* Beside the figures of one charge: why they are not simply added. A charge without figures has none to speak of. */
const NOT_ADDED = {
    merged: 'Merged for sentencing. These figures are for this charge alone and are not added to the totals.',
    unknown: 'Outcome not known. These figures are for a conviction.',
    withdrawn: 'Withdrawn or dismissed. This page shows what a conviction would have brought.',
    acquitted: 'Acquitted. This page shows what a conviction would have brought.',
  },
  BARE = ['merged', 'unknown'];
export const notAdded = x =>
  x.row.none && BARE.includes(x.outcome) ? cap(stateOf(x.outcome)) + '.' : NOT_ADDED[x.outcome] || '';
export const standing = x => (x.row.none ? plain.counts.alone.without : plain.counts.alone)[x.outcome] || '';
/* What was done can still matter to the client where a charge ended without a conviction. */
export const lastingFor = v =>
  v.ended
    .filter(e => e.stays.length)
    .map(e => ({
      title: `Charge ${e.id}, even without a conviction`,
      lines: e.stays.map(s => plain.counts.stays[s.id]),
    }));
