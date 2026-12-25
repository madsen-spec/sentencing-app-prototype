/* What the entered facts say about earlier convictions, for the statutes that raise a sentence because of them.
 *
 * history = {
 *   violent: '' | 'none' | 'some',     earlier convictions for a crime of violence, 42 Pa.C.S. § 9714(g), or an equivalent crime
 *   sexual:  '' | 'none' | 'some',     earlier convictions for an offense listed in 42 Pa.C.S. § 9799.14, or an equivalent crime
 *   older: '' | 'none' | 'some',       earlier convictions covered by the older registration law, 42 Pa.C.S. § 9799.55
 *   list: [{ id, kind: 'violent' | 'sexual',
 *            how: '' | 'conviction' | 'merged' | 'juvenile' | 'ard' | 'vacated',   what the earlier case ended in; merged: a conviction with no sentence of its own
 *            listed: '' | 'yes' | 'no',       does that offense count for the statute?
 *            offense: '' | 'YYYY-MM-DD',      the day it was committed
 *            convicted: '' | 'YYYY-MM-DD',    the day of conviction
 *            sentenced: '' | 'YYYY-MM-DD',    the day of sentence
 *            confined: '' | 'yes' | 'no',     was the person confined on that sentence?
 *            released: '' | 'YYYY-MM-DD',     the day of release
 *            strike: '' | 'yes' | 'no',       was that case itself sentenced under § 9714(a)(1)?
 *            event: '' | 'A' | 'B' …,         which criminal transaction it came from; the same letter means the same one
 *            admitted: '' | 'yes' | 'no' }],  whether the person admits it. This is noted beside the proof and never takes its place
 *   notice: { violent: '' | 'yes' | 'no', sexual: … },          has the Commonwealth given notice that it will proceed under the statute?
 *   ruling: { violent: '' | 'none' | 'one' | 'two', sexual: … } what the sentencing court has decided, if it has
 *   dui: '' | 'none' | 'some',         earlier DUI matters. Their entries stand in the same list with kind 'dui' and have fields of their own (dui-priors.mjs) }
 *
 * A blank is never read as “no.” The answer is the set of outcomes the facts still allow: 0, 1 or 2 (two or more) earlier convictions that count.
 * The prior record score is not read here. It counts other things in another way, so it proves nothing under these statutes.
 */
export const blankHistory = () => ({
  violent: '',
  sexual: '',
  dui: '',
  older: '',
  list: [],
  notice: { violent: '', sexual: '' },
  ruling: { violent: '', sexual: '' },
});
const RULED = { none: [0], one: [1], two: [2] };
export const KINDS = {
  violent: 'crime of violence',
  sexual: 'offense listed in 42 Pa.C.S. § 9799.14',
};
/* Does one earlier conviction count? It has to be a listed offense, and the conviction has to come before the present offense was committed.
 * The strike decisions speak of a conviction and its sentence together: Commonwealth v. Shiffler, 879 A.2d 185 (Pa. 2005); Commonwealth v. Fields, 107 A.3d 738 (Pa. 2014).
 * No decision was found on a conviction whose sentence came only after the present offense, so that one stays open. So does a present offense committed before release from the earlier sentence:
 * Commonwealth v. Fluellen, No. 1389 EDA 2019 (Pa. Super. Mar. 26, 2020) (non-precedential), looks to the conviction alone; Fields, slip op. 10, speaks of confinement and then release.
 * A conviction that merged and carried no sentence: raised and left open in Commonwealth v. Lowmiller, 2021 PA Super 149. */
const CONFINED = 'whether the person was confined on each earlier sentence, and the day of release',
  RELEASED = 'the day of release from each earlier sentence',
  TOO_SOON = 'whether an earlier conviction counts when the next offense came before release from its sentence';
export function counts(x, offenseDate) {
  if (x.listed === 'no') return { answer: 'no', why: 'The earlier offense does not count for this statute.' };
  if (x.how === 'vacated') return { answer: 'no', why: 'The earlier conviction was vacated or overturned.' };
  /* Commonwealth v. Thomas, 743 A.2d 460 (Pa. Super. 1999). For § 9718.2 no appellate decision was found. */
  if (x.how === 'juvenile' && x.kind === 'violent')
    return { answer: 'no', why: 'A juvenile adjudication is not a conviction.' };
  if (x.convicted && offenseDate && x.convicted > offenseDate)
    return { answer: 'no', why: 'The conviction came after this offense was committed.' };
  const missing = [];
  if (!x.how) missing.push('whether the earlier case ended in an adult conviction that still stands');
  else if (x.how === 'merged')
    missing.push('whether a conviction counts when it merged with another count and had no sentence of its own');
  else if (x.how !== 'conviction')
    missing.push(
      `whether ${x.how === 'juvenile' ? 'a juvenile adjudication' : 'ARD'} counts as a conviction under ${
        x.kind === 'sexual' ? '§ 9718.2' : '§ 9714'
      }`,
    );
  if (x.listed !== 'yes') missing.push('whether the earlier offense is listed, or equivalent to a listed one');
  if (!x.convicted) missing.push('the date of the earlier conviction');
  if (!x.sentenced && x.how !== 'merged') missing.push('the day of sentence for the earlier conviction');
  if (!offenseDate) missing.push('the date of the present offense');
  if (x.convicted && x.convicted === offenseDate)
    missing.push('which came first on that day, the conviction or the present offense');
  else if (offenseDate && x.sentenced && x.sentenced >= offenseDate)
    missing.push('whether a conviction counts when its sentence did not come before this offense');
  if (x.kind === 'violent' && x.how !== 'merged') {
    if (x.confined !== 'no' && x.confined !== 'yes') missing.push(CONFINED);
    else if (x.confined === 'yes' && !x.released) missing.push(RELEASED);
    else if (x.confined === 'yes' && offenseDate && x.released >= offenseDate) missing.push(TOO_SOON);
  }
  return missing.length ? { answer: 'open', missing } : { answer: 'yes' };
}
/* Two strikes in order. Each has to be followed by its sentence and a chance to reform before the next offense: Shiffler; Commonwealth v. McClintic, 909 A.2d 1241, 1250–52 (Pa. 2006); Fields, slip op. 10 & n.5
 * (confinement and then release); Commonwealth v. Helsel, 53 A.3d 906, 915–17 (Pa. Super. 2012), for § 9718.2. An offense on the day itself, between conviction and sentence, or before release stays open.
 * Whether the second strike must itself have been sentenced under § 9714(a)(1): Commonwealth v. Armstrong, 74 A.3d 228, 239–42 (Pa. Super. 2013), aff'd on its reasoning, No. 2 EAP 2014 (Pa. Dec. 30, 2014), says so on facts where the
 * order failed as well; the text of (a)(2) does not. */
const reform = (x, next) =>
  x.confined === 'no'
    ? ['whether there was a chance to reform after an earlier sentence with no confinement']
    : x.confined !== 'yes'
    ? [CONFINED]
    : !x.released
    ? [RELEASED]
    : next && x.released >= next
    ? [TOO_SOON]
    : [];
function inOrder(first, second, kind, offenseDate) {
  if (first.convicted && second.offense && second.offense < first.convicted) return { answer: 'no' };
  const missing = [
    ...(!second.offense
      ? ['whether the second earlier offense was committed after the sentence for the first']
      : first.sentenced && second.offense <= first.sentenced
      ? ['whether the second earlier offense counts when it did not come after the sentence for the first']
      : []),
    ...reform(first, second.offense),
    ...reform(second, offenseDate),
    ...(kind === 'violent' && second.strike !== 'yes'
      ? [
          second.strike === 'no'
            ? 'whether two strikes are enough when the second was not sentenced under § 9714(a)(1)'
            : 'whether the second earlier conviction was sentenced under § 9714(a)(1)',
        ]
      : []),
  ];
  return missing.length ? { answer: 'open', missing } : { answer: 'yes' };
}

export function priors(history, kind, offenseDate = '') {
  const h = history || {},
    said = h[kind] || '',
    ruled = (h.ruling && h.ruling[kind]) || '';
  if (RULED[ruled]) return { can: RULED[ruled], known: true, missing: [], left: [], said, ruled };
  if (said === 'none') return { can: [0], known: true, missing: [], left: [], said };
  const list = (h.list || []).filter(x => x.kind === kind);
  if (said !== 'some' || !list.length)
    return {
      can: [0, 1, 2],
      known: false,
      said,
      left: [],
      missing: [
        said === 'some'
          ? `each earlier conviction for a${kind === 'sexual' ? 'n' : ''} ${
              KINDS[kind]
            }: the offense, the dates and the criminal transaction`
          : `whether the person has an earlier conviction for a${kind === 'sexual' ? 'n' : ''} ${KINDS[kind]}`,
      ],
    };
  const read = list.map(x => ({ x, ...counts(x, offenseDate) })),
    yes = read.filter(r => r.answer === 'yes').map(r => r.x),
    may = read.filter(r => r.answer === 'open').map(r => r.x),
    missing = new Set(read.flatMap(r => r.missing || [])),
    names = l => new Set(l.map(x => x.event).filter(Boolean)),
    bare = l => l.filter(x => !x.event).length;
  /* The fewest and the most separate transactions these convictions can come from. */
  const least = Math.min(2, Math.max(names(yes).size, yes.length ? 1 : 0)),
    most = Math.min(2, names([...yes, ...may]).size + bare([...yes, ...may]));
  let two = most < 2 ? 'no' : least === 2 ? 'yes' : 'open';
  if (two === 'open' && yes.length + may.length > 1 && bare([...yes, ...may]))
    missing.add('whether the earlier convictions came from separate criminal transactions');
  if (two !== 'no') {
    /* Any two of them from different transactions, in the right order, are enough. */
    const all = [...yes, ...may].filter(x => x),
      pairs = all.flatMap(a =>
        all.filter(b => b !== a && !(a.event && a.event === b.event)).map(b => inOrder(a, b, kind, offenseDate)),
      );
    if (!pairs.some(p => p.answer === 'yes')) {
      const [best] = pairs.filter(p => p.answer === 'open').sort((p, q) => p.missing.length - q.missing.length);
      two = best ? 'open' : 'no';
      if (best) best.missing.forEach(m => missing.add(m));
    }
  }
  const can = [];
  if (!yes.length) can.push(0);
  if (yes.length + may.length && two !== 'yes') can.push(1);
  if (two !== 'no') can.push(2);
  return {
    can,
    known: can.length === 1,
    said,
    missing: [...missing],
    left: read.filter(r => r.answer === 'no').map(r => ({ id: r.x.id, why: r.why })),
  };
}
/* The day before that many years, for a look-back that counts from the offense date. */
export const yearsBefore = (date, n) => {
  const [y, m, d] = date.split('-');
  return `${y - n}-${m}-${d}`;
};
