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
 *            disputed: '' | 'yes' | 'no',     is it disputed whether it came from a separate criminal transaction? A yes goes before the letter. A missing one reads as not answered
 *            admitted: '' | 'yes' | 'no' }],  whether the person admits it. This is noted beside the proof and never takes its place (admissionNotes)
 *   notice: { violent: '' | 'yes' | 'no', sexual: … },          has the Commonwealth given notice that it will proceed under the statute?
 *   ruling: { violent: '' | 'none' | 'one' | 'two', sexual: … } what the sentencing court has decided, if it has
 *   covers: { violent: [uid, …], sexual: … },                   the counts that ruling was made on, as filed
 *   scope: { violent: 'yes' | 'no' | 'open' | 'none', sexual: … } what covers means for the one count that is read here (model.js, rulingsOf). It is worked out and never stored:
 *            yes: the ruling was made on this count, no: on another one, open: nobody has said on which of several, none: it fits no count of the case
 *   dui: '' | 'none' | 'some',         earlier DUI matters. Their entries stand in the same list with kind 'dui' and have fields of their own (dui-priors.mjs) }
 *
 * A blank is never read as “no.” The answer is the set of outcomes the facts still allow: 0, 1 or 2 (two or more) earlier convictions that count.
 * A ruling does not override an answer that contradicts it. Then can is empty and conflict is true, and nothing that turns on earlier convictions is worked out until someone settles which of the two is right.
 * Where it is disputed whether an earlier conviction came from a separate criminal transaction, and the number of convictions that count turns on it, can is empty too and dispute says what each end of it would bring (priors).
 * The prior record score is not read here. It counts other things in another way, so it proves nothing under these statutes.
 */
import { SAYS } from './accepted.mjs';
import { dayWords, isDay, noDay, realDay } from './calendar.mjs';

export const blankHistory = () => ({
  violent: '',
  sexual: '',
  dui: '',
  older: '',
  list: [],
  notice: { violent: '', sexual: '' },
  ruling: { violent: '', sexual: '' },
});
/* How many earlier convictions a ruling counts, or null where the court has not ruled. */
export const numberRuled = r => ({ none: 0, one: 1, two: 2 }[r] ?? null);
/* An earlier matter with only the days that exist and that fit each other. An entry such as February 30 counts as not entered (calendar.mjs), and the case says so (model.js, dayNotice). */
const DAYS = ['offense', 'accepted', 'completed', 'convicted', 'sentenced', 'released'];
const onCalendar = x =>
  DAYS.some(k => noDay(x[k]))
    ? { ...x, ...Object.fromEntries(DAYS.filter(k => k in x).map(k => [k, realDay(x[k])])) }
    : x;
/* Two days of one matter that cannot both be right: a conviction before its offense, a sentence before its conviction, the end of a program before it began. One day for both is possible, so only an earlier one counts.
 * A release is compared with the offense alone, because a person can be let out before the trial. The program that ended before an offense under § 3802(h)(1) belongs to an earlier case, so its end is not compared with that offense.
 * The entries do not say which of the two is wrong. So neither is used, as with a day that does not exist. wrong: the same in words, for the notice on the case (currency.js) and for a DUI line that rests on the matter (dui-after.mjs). */
const ORDER = [
    ['offense', 'accepted'],
    ['accepted', 'completed'],
    ['offense', 'completed'],
    ['offense', 'convicted'],
    ['convicted', 'sentenced'],
    ['offense', 'sentenced'],
    ['offense', 'released'],
  ],
  NAMED = {
    offense: 'offense',
    accepted: 'acceptance into the program',
    completed: 'end of the program',
    convicted: 'conviction',
    sentenced: 'sentence',
    released: 'release',
  },
  seen = (x, k) => isDay(x[k]) && asksDay(x, k) && !(k === 'completed' && x.what === 'h1');
/* Whether the form still asks for this day. One that it no longer asks for stays in the saved case, where nobody sees it (Answers.jsx). The entries of a DUI matter come here without those (dui-priors.mjs). */
export function asksDay(x, k) {
  return !(x.how === 'merged' && /^(?:sentenced|released)$/.test(k)) && !(k === 'released' && x.confined !== 'yes');
}
function inTurn(x) {
  const bad = ORDER.filter(([a, b]) => seen(x, a) && seen(x, b) && x[b] < x[a]);
  if (!bad.length) return x;
  const name = k => (k === 'convicted' && x.what === 'juvenile' ? 'adjudication' : NAMED[k]),
    /* The first pair for each day says enough: a conviction before the offense puts the sentence there too. */
    said = bad.filter(([a, b], i) => !bad.slice(0, i).some(([c, d]) => a === c || b === d));
  return {
    ...x,
    ...Object.fromEntries(bad.flat().map(k => [k, ''])),
    wrong: said.map(([a, b]) => `the ${name(b)} on ${dayWords(x[b])} comes before the ${name(a)} on ${dayWords(x[a])}`),
  };
}
export const dated = x => inTurn(onCalendar(x));
/* The earlier convictions of one kind, without the answers that nobody is asked for there. Confinement and release count under § 9718.2 only for the order of two convictions, so the form does not ask about them beside a single one (Answers.jsx).
   What was given while there were two stays in the saved case, where nobody sees it. */
export function convictionsOf(history, kind) {
  const l = ((history && history.list) || []).filter(x => x.kind === kind);
  return kind === 'sexual' && l.length < 2 ? l.map(x => ({ ...x, confined: '', released: '' })) : l;
}
export const CROSSED = 'the right days of an earlier case, because the ones entered do not fit each other';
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
  APART = 'whether the earlier convictions came from separate criminal transactions',
  IN_DISPUTE = 'whether an earlier conviction came from a separate criminal transaction, which is disputed',
  WHICH = 'which charge the court’s ruling covers',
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
  if (x.wrong) missing.push(CROSSED);
  else {
    if (!x.convicted) missing.push('the date of the earlier conviction');
    if (!x.sentenced && x.how !== 'merged') missing.push('the day of sentence for the earlier conviction');
  }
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

const doubted = (a, b) => a.disputed === 'yes' || b.disputed === 'yes';
/* Whether all of these pairs can turn out to be one transaction each, if the dispute ends that way. Each needs a disputed conviction in it. Two convictions that nobody disputes keep their letters, so a disputed one cannot bring them together. */
function canJoin(pairs) {
  if (!pairs.every(p => p.doubt)) return false;
  const groups = [];
  pairs.forEach(({ of }) => {
    const met = groups.filter(g => of.some(x => g.has(x))),
      all = new Set([...of, ...met.flatMap(g => [...g])]);
    met.forEach(g => groups.splice(groups.indexOf(g), 1));
    groups.push(all);
  });
  return groups.every(g => new Set([...g].filter(x => x.disputed !== 'yes' && x.event).map(x => x.event)).size < 2);
}
/* What the answer and the entries say by themselves, whatever the court has ruled.
 * dispute: where it is disputed whether a conviction came from a separate transaction, and the answer turns on it: { who, many, apart, joined }. who: the convictions in dispute, by their numbers in the list. apart: the outcomes if each came from a transaction of its own. joined: the outcomes if they did not. can then holds both. */
export function entered(history, kind, offenseDate = '') {
  const h = history || {},
    said = h[kind] || '';
  if (said === 'none') return { can: [0], known: true, missing: [], left: [], said };
  const list = convictionsOf(h, kind).map(dated);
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
    /* Two of them bring the higher result only if the same two are sure to count, came from different transactions and stand in the right order. What one pair proves never helps another pair. */
    pairs = [...yes, ...may]
      .flatMap((a, _, all) =>
        all
          .filter(b => b !== a && (doubted(a, b) || !(a.event && a.event === b.event)))
          .map(b => {
            const order = inOrder(a, b, kind, offenseDate),
              /* If the dispute ends that way, the two are apart whatever their letters say. */
              doubt = doubted(a, b),
              apart = doubt || (!!a.event && !!b.event);
            return {
              ...order,
              of: [a, b],
              doubt,
              sure: yes.includes(a) && yes.includes(b) && order.answer === 'yes' && apart,
              gaps: [...(apart ? [] : [APART]), ...(order.missing || [])],
            };
          }),
      )
      .filter(p => p.answer !== 'no'),
    two = pairs.some(p => p.sure) ? 'yes' : pairs.length ? 'open' : 'no',
    /* The least that the same pairs come to if the dispute ends the other way. */
    least = canJoin(pairs) ? 'no' : two === 'yes' && canJoin(pairs.filter(p => p.sure)) ? 'open' : two;
  const disputed = list
    .map((x, i) => ({ x, n: i + 1 }))
    .filter(({ x }) => x.disputed === 'yes' && pairs.some(p => p.of.includes(x)));
  if (least !== two) missing.add(IN_DISPUTE);
  if (two === 'open') pairs.reduce((a, b) => (b.gaps.length < a.gaps.length ? b : a)).gaps.forEach(m => missing.add(m));
  const outcomes = two => [
      ...(yes.length ? [] : [0]),
      ...(yes.length + may.length && two !== 'yes' ? [1] : []),
      ...(two !== 'no' ? [2] : []),
    ],
    can = [...new Set([...outcomes(least), ...outcomes(two)])].sort();
  return {
    can,
    known: can.length === 1,
    ...(least !== two && {
      dispute: {
        who: `earlier conviction${disputed.length > 1 ? 's' : ''} ${listed(disputed.map(numbered))}`,
        many: disputed.length > 1,
        apart: outcomes(two),
        joined: outcomes(least),
      },
    }),
    said,
    missing: [...missing],
    left: read.filter(r => r.answer === 'no').map(r => ({ id: r.x.id, why: r.why })),
  };
}
/* The same with the ruling. It speaks for the counts it was made on and for no other: of two offenses with a conviction between them, only the later one followed it.
 * The answer that there is no earlier conviction at all is about the person, so a ruling that counts one contradicts it on every count.
 * most: the most that the answer and the entries leave possible, where the ruling counts more. A ruling that counts fewer is no conflict, because the court can leave out a conviction that the entries would allow.
 * A dispute about separate transactions that the answer turns on holds every result back. The judge decides it, so a ruling that speaks for this count ends it here. */
export function priors(history, kind, offenseDate = '') {
  const h = history || {},
    ruled = (h.ruling && h.ruling[kind]) || '',
    n = numberRuled(ruled),
    scope = (h.scope && h.scope[kind]) || 'yes',
    facts = entered(h, kind, offenseDate),
    most = Math.max(...facts.can),
    open = facts.dispute ? { ...facts, can: [], known: false } : facts;
  if (n === null) return open;
  if (scope === 'none' || (n > most && (scope === 'yes' || facts.said === 'none')))
    return { can: [], known: false, missing: [], left: facts.left, said: facts.said, ruled, conflict: true, most };
  if (scope === 'no') return open;
  if (scope === 'open') return { ...open, missing: [...open.missing, WHICH] };
  return { can: [n], known: true, missing: [], left: [], said: facts.said, ruled };
}
/* What the person says to each earlier conviction that can count, in words. It moves no figure: the court decides on the complete record, by a preponderance of the evidence, and an answer noted here does not say which facts the person meant.
 * So a “yes” says what the record still has to establish, and a “no” or a blank says what is disputed or not proved.
 * If either side contests the record, the court must hold a hearing: 42 Pa.C.S. §§ 9714(d), 9718.2(c), read December 27, 2026. Once the court has ruled, there is nothing left to say here.
 * → [{ said, ids, text, cite, own }], one entry for each answer, or for each conviction (each). own: the same without the name of the conviction. */
const DAY = t =>
    new Date(t + 'T12:00Z').toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone: 'UTC',
    }),
  listed = l => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]),
  /* An earlier conviction by its number in the list and its day. */
  numbered = ({ x, n }) => n + (x.convicted ? ` (${DAY(x.convicted)})` : '');
export function admissionNotes(history, kind, offenseDate = '', each = false) {
  const h = history || {};
  if (h[kind] !== 'some' || numberRuled(h.ruling && h.ruling[kind]) !== null) return [];
  const all = convictionsOf(h, kind)
      .map((x, i) => ({ x: dated(x), n: i + 1 }))
      .filter(({ x }) => counts(x, offenseDate).answer !== 'no'),
    what =
      all.length > 1
        ? 'identity, conviction, dates, separate transactions and sequence'
        : 'identity, conviction and dates',
    record = 'Obtain the record before relying on this increase.',
    note = (said, l) => {
      const many = l.length > 1,
        own =
          said === 'yes'
            ? `admission recorded for ${many ? 'these priors' : 'this prior'} only. ${
                SAYS.B03
              } Identify what the record establishes about ${what}. A note here does not establish a valid admission or waive a jury issue.`
            : said === 'no'
            ? `the person denies ${
                many ? 'them' : 'it'
              }. Disputed until the record shows them: ${what}. ${record} If either side contests the record, the court must hold a hearing.`
            : `no answer on whether the person admits ${many ? 'them' : 'it'}. Not proved here: ${what}. ${record}`;
      return {
        said,
        ids: l.map(({ x }) => x.id),
        text: `Earlier conviction${many ? 's' : ''} ${listed(l.map(numbered))}: ${own}`,
        own: own.charAt(0).toUpperCase() + own.slice(1),
        cite: kind === 'sexual' ? '42 Pa.C.S. § 9718.2(c)' : '42 Pa.C.S. § 9714(d)',
      };
    };
  return ['no', '', 'yes'].flatMap(said => {
    const l = all.filter(({ x }) => (x.admitted || '') === said);
    return each ? l.map(q => note(said, [q])) : l.length ? note(said, l) : [];
  });
}
/* The day before that many years, for a look-back that counts from the offense date. */
export const yearsBefore = (date, n) => {
  const [y, m, d] = date.split('-');
  return `${y - n}-${m}-${d}`;
};
