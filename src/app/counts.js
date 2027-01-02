/* The number a charge was filed under, and how the charge ended.
 *
 * A number stays with its charge. An offer without charge 1 still holds charges 2 and 3, and a charge that Undo brings back has the number it had. Only a case with no offer is numbered again from 1 when a charge
 * is added or taken off, because then the list stands for the papers as filed. */
const good = n => Number.isInteger(n) && n > 0;
/* The numbers to print. A list whose charges have none yet, or have one twice, is counted from the top. */
export function idsOf(list) {
  const l = (list || []).map(c => c.n);
  return l.length && l.every(good) && new Set(l).size === l.length ? l : l.map((_, i) => i + 1);
}
const uids = l => JSON.stringify((l || []).map(c => c.uid)),
  line = c => JSON.stringify(c.spec || {}),
  facts = c => JSON.stringify(c.facts || {});
/* Changes a copy of the case. was: the case before the change. */
export function number(c, was = c) {
  const filed = c.charges || [],
    offer = c.offer || [];
  if (!c.offer && !(was && was.offer) && was !== c && uids(filed) !== uids(was.charges)) {
    filed.forEach((x, i) => (x.n = i + 1));
    return c;
  }
  const next = () => 1 + Math.max(0, ...[...filed, ...offer].map(x => (good(x.n) ? x.n : 0))),
    once = l => {
      const seen = new Set();
      l.forEach(x => (good(x.n) && !seen.has(x.n) ? seen.add(x.n) : delete x.n));
    };
  once(filed);
  once(offer);
  if (!filed.some(x => x.n)) filed.forEach((x, i) => (x.n = i + 1));
  filed.filter(x => !x.n).forEach(x => (x.n = next()));
  /* An offer from an earlier version of the app: the same offense keeps its place, the one with the same facts first. */
  for (const same of [(a, b) => line(a) === line(b) && facts(a) === facts(b), (a, b) => line(a) === line(b)])
    offer
      .filter(x => !x.n)
      .forEach(x => {
        const from = filed.find(f => same(f, x) && !offer.some(o => o.n === f.n));
        if (from) x.n = from.n;
      });
  offer.filter(x => !x.n).forEach(x => (x.n = next()));
  return c;
}

/* ---- what the papers call a charge ---- */
/* The number that the paper prints beside the charge. A range such as 3-5 gives each of its counts one number. */
const RANGE = /^(\d+)(?:[-–](\d+))?$/;
export const printedNumber = ({ number, unit }) => {
  const [, first, last] = RANGE.exec(number) || [],
    n = String(last ? +first + (unit || 1) - 1 : first || '');
  return n.length > 4 ? '' : n;
};
/* The paper by the name of its list (intake/papers.mjs). An older case knows only complaints. */
const PAPER = {
  information: 'information',
  cp_docket: 'docket sheet',
  mdj_docket: 'docket sheet',
  charge_list: 'list of charges',
  charge_attachment: 'list of charges',
  summons: 'summons',
  warrant: 'warrant',
  notice: 'hearing notice',
  bail_bond: 'bail bond',
  manual: 'paper',
};
export const paperOf = group => PAPER[String(group).split(':')[0]] || 'complaint';
/* What a charge is called after the paper that it was filed on, in parts that each stay on one line: “Complaint offense 1” and “count 1 of 2”. One offense of a complaint can bring several counts, so its number alone would name them alike. A number that a person entered comes first: “Count 3”. [] where there is none. */
export function countWords({ count, source181: s }) {
  const own = String(count || '').trim(),
    printed = s ? printedNumber(s) : '';
  if (!s || own !== (s.apart ? '' : printed)) return own ? ['Count ' + own] : [];
  if (!printed) return [];
  const paper = paperOf(s.group),
    of = paper === 'paper' ? 'offense' : paper + (paper === 'information' ? ' count' : ' offense'),
    many = !/[-–]/.test(s.number) && s.quantity > 1;
  return [
    `${of[0].toUpperCase()}${of.slice(1)} ${printed}`,
    ...(many ? [`count ${s.unit || 1} of ${s.quantity}`] : []),
  ];
}

/* How a charge ended. Nothing entered is the usual case: the app shows what a conviction would bring. An earlier version had a check box instead. A box taken off did not say why, so it opens as not known. */
export const outcomeOf = c => c.outcome || (c.counted === false ? 'unknown' : c.counted === true ? 'own' : '');
export const isOut = c => ['withdrawn', 'acquitted'].includes(outcomeOf(c)),
  /* No sentence of its own: it ended without a conviction, or it merged into another count. */
  noSentence = c => isOut(c) || outcomeOf(c) === 'merged';
/* key, the choice, the state in a few words, and what it does to the sentence and to everything else */
export const OUTCOMES = [
  ['', 'Convicted, or still open', '', 'The usual view: what a conviction on this charge would bring.'],
  [
    'own',
    'Convicted, with a sentence of its own',
    'a sentence of its own',
    'Counted in every total, even beside another count from the same event.',
  ],
  [
    'merged',
    'Convicted, but merged for sentencing',
    'merged for sentencing',
    'No sentence of its own. Everything else that the conviction brings stays.',
  ],
  [
    'withdrawn',
    'Withdrawn or dismissed',
    'withdrawn or dismissed',
    'No sentence, and nothing that needs a conviction. What turns on an order, a refused test or the conduct stays.',
  ],
  [
    'acquitted',
    'Acquitted',
    'acquitted',
    'No sentence, and nothing that needs a conviction. What turns on an order, a refused test or the conduct stays.',
  ],
  [
    'unknown',
    'Not known',
    'outcome not known',
    'The figures are for a conviction. Where another charge is certain, the totals also show the case without this one. What needs a conviction waits for one.',
  ],
];
export const stateOf = k => (OUTCOMES.find(o => o[0] === k) || OUTCOMES[0])[2];
/* The letters for one event: a drive, a trip, a crash or an incident. The same letter is the same event. */
export const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
