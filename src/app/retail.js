/* A search for retail theft, 18 Pa.C.S. § 3929(a). The grade turns on three facts: the price, what was taken and how many earlier offenses count, subsection (b)(1). The words of a search can name all three and settle none of them: “firearm” may be another charge, and an amount may be the restitution. So the words only leave out what they rule out and put the likelier lines first, every line that is left stands under a heading that says when it fits, and only an answer given above the list goes along to a charge. */
import { getIndex, offered } from './model.js';
import { itemAsked } from '../engine/findings.mjs';
import { COUNT, UNKNOWN } from './questions.js';

const LAW = '18 Pa.C.S. § 3929(b)(1)',
  ACT = /^18 Pa\.C\.S\. § 3929\(a\)/,
  NAMED = /\bretail\b|\bshoplift\w*|(?:^|[^\d.])3929(?![\d.])/i,
  THINGS = [
    ['firearm', /\b(?:(?:hand)?guns?|firearms?|pistols?|revolvers?|rifles?|shotguns?)\b/gi],
    ['vehicle', /\b(?:motor\s+)?vehicles?\b|\b(?:cars?|trucks?|motorcycles?|atvs?)\b/gi],
  ],
  THING = { firearm: 'a firearm', vehicle: 'a motor vehicle' },
  NTH =
    /\b(?:an?\s+)?(1st|first|2nd|second|3rd|third|4th|fourth|5th|fifth)\b(?!\s+degree)(?:\s+(?:or\s+)?(?:later|subsequent))?(?:[\s-]+(?:off\w*|time))?/gi,
  WHICH = { '1st': '1', first: '1', '2nd': '2', second: '2' },
  SUM =
    /(?:(\bunder|\bbelow|\bless than|\bup to|\bover|\babove|\bmore than|\bat least|\babout|\baround|<=|>=|<|>)\s*)?\$\s*(\d[\d,]*(?:\.\d+)?)(\s*k\b)?/gi,
  FILLER = /\b(?:worth|valued?(?: at)?|total(?:ing)?|in cash|between|from|to|and)\b|(?:^|\s)-(?=\s|$)/gi,
  SMALL = 15000,
  LARGE = 100000;
const dollars = cents =>
  '$' + (cents / 100).toLocaleString('en-US', { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 });

/* What the words of a search say about the three facts, and the search without those words. The amounts are in cents, from low to high. price: the one amount that was typed, which may be the price. corrected: the same search with its spelling put right. */
export function retailWords(q, corrected = '') {
  if (!NAMED.test(q) && !NAMED.test(corrected)) return null;
  let rest = q,
    item = '',
    nth = '';
  const sums = [];
  rest = rest.replace(SUM, (_, word = '', n, k) => {
    const cents = Math.round(parseFloat(n.replace(/,/g, '')) * (k ? 1000 : 1) * 100),
      w = word.toLowerCase();
    sums.push({
      cents,
      exact: !w || /^a(?:bout|round)$/.test(w),
      low: /^(?:under|below|less than|up to|<=?)$/.test(w)
        ? 0
        : /^(?:over|above|more than|>)$/.test(w)
        ? cents + 1
        : cents,
      high: /^(?:over|above|more than|at least|>=?)$/.test(w)
        ? Infinity
        : /^(?:under|below|less than|<)$/.test(w)
        ? cents - 1
        : cents,
    });
    return ' ';
  });
  for (const [name, re] of THINGS)
    rest = rest.replace(re, () => {
      item ||= name;
      return ' ';
    });
  rest = rest.replace(NTH, (_, n) => {
    nth ||= WHICH[n.toLowerCase()] || '3';
    return ' ';
  });
  if (sums.length) rest = rest.replace(FILLER, ' ');
  return {
    rest: rest.replace(/\s+/g, ' ').trim(),
    item,
    nth,
    low: sums.length ? Math.min(...sums.map(s => s.low)) : 0,
    high: sums.length ? Math.max(...sums.map(s => s.high)) : Infinity,
    price: sums.length === 1 && sums[0].exact ? sums[0].cents : null,
  };
}

/* ---- the steps of (b)(1), as the listing has them, with the app's own line for the summary offense ---- */
const ORDER = ['summary', 'second', 'middle', 'felony', 'third', 'disaster'];
export const isRetail = e => ACT.test(e.cite);
const stepOf = e =>
  e.own
    ? 'summary'
    : /disaster/.test(e.desc)
    ? 'disaster'
    : /3rd\/subsq/.test(e.desc)
    ? 'third'
    : />\$1,000/.test(e.desc)
    ? 'felony'
    : /1st\/2nd/.test(e.desc)
    ? 'middle'
    : 'second';
/* Whether a step can be the right one on what is known. A blank rules nothing out. The same rule grades the charge once it is added (retail in engine/grading.mjs), and a test holds the two together.
   taken: '' | 'ordinary' | 'firearm' | 'vehicle'. nth: '' | '1' | '2' | 'ard' | '3'. */
function fits(step, { taken, nth, low, high }) {
  const special = taken === 'firearm' || taken === 'vehicle',
    risen = special || nth === '3' || low > LARGE,
    is = n => !nth || nth === 'ard' || nth === n;
  return {
    summary: !risen && low < SMALL && is('1'),
    second: !risen && low < SMALL && is('2'),
    middle: !risen && high >= SMALL && low <= LARGE,
    felony: high > LARGE || taken !== 'ordinary',
    third: !nth || nth === '3',
    disaster: true,
  }[step];
}
/* What is known: an answer before the words, and no amount once someone has said that it is not the price. */
const known = (typed, { taken = '', nth = '', price = '' } = {}) => ({
  taken,
  nth: nth || typed.nth,
  ...(price === 'no' ? { low: 0, high: Infinity } : { low: typed.low, high: typed.high }),
});
const everyLine = cites =>
  [...getIndex().list.filter(e => !e.removed && cites.has(e.cite)), ...offered(getIndex().list)].filter(isRetail);
/* The lines that are left, in the order of the steps. The line for the thing that was typed comes first while nobody has said what was taken, and so does the line for a third offense where nothing else makes it a felony.
   lines: what the other words of the search leave, such as a grade. Where none of them fits the facts, every line that fits is shown, and lost says so. */
export function retailLeft({ typed, lines }, said) {
  const k = known(typed, said),
    special = k.taken === 'firearm' || k.taken === 'vehicle',
    first =
      typed.item && !k.taken ? ['felony'] : k.nth === '3' && !special && k.low <= LARGE ? ['third', 'felony'] : [],
    order = [...first, ...ORDER.filter(s => !first.includes(s))],
    sorted = list =>
      list
        .filter(e => fits(stepOf(e), k))
        .sort((a, b) => order.indexOf(stepOf(a)) - order.indexOf(stepOf(b)) || a.cite.localeCompare(b.cite)),
    left = sorted(lines);
  if (left.length) return { left, lost: false };
  return { left: sorted(everyLine(new Set(lines.filter(e => !e.own).map(e => e.cite)))), lost: true };
}

/* ---- above the list and over its parts ---- */
const LEAD = 'First, repeat or special property? Confirm history and what was taken.';
/* The heading of a step and, where it helps, the reason. open: a fact is still not known, so the first line is a question. */
function headOf(step, k, typed, open, acts) {
  const other = typed.item && !k.taken ? 'Other merchandise: ' : '',
    named = t => (other ? other + t.charAt(0).toLowerCase() + t.slice(1) : t),
    exact = n => typed.price === n && k.low === n;
  if (step === 'summary')
    return {
      when: named('First offense, under $150') + (open ? '?' : ''),
      ask: open,
      /* The line itself says that it is a summary offense with no range. */
      note: acts && {
        text: 'The summary offense stands under (a)(1) here and covers every act under § 3929(a).',
        cite: LAW + '(i)',
      },
    };
  if (step === 'second')
    return {
      when: named('Second offense, under $150'),
      note: k.nth === 'ard' && {
        text: 'This fits only if the earlier ARD or other diversion counts as an offense. If it does not, the first offense fits. That is unsettled.',
        cite: '18 Pa.C.S. § 3929(b.1); Commonwealth v. Shifflett, 335 A.3d 1158 (Pa. 2025)',
      },
    };
  if (step === 'middle')
    return {
      when: named('First or second offense, $150 to $1,000'),
      note: exact(LARGE)
        ? {
            text: 'Exactly $1,000 is not more than $1,000, so this is still the lower grade.',
            cite: LAW + '(iii), (v)',
          }
        : exact(SMALL)
        ? { text: 'Exactly $150 is not under $150.', cite: LAW + '(iii)' }
        : null,
    };
  if (step === 'third')
    return {
      when: 'Third or later offense, at any price',
      note: { text: 'The number of the offense alone makes it at least a third-degree felony.', cite: LAW + '(iv)' },
    };
  if (step === 'disaster')
    return {
      when: 'Only during a disaster',
      note: {
        text: 'A second-degree felony if the theft was committed during a manmade, natural or war-caused disaster.',
        cite: '18 Pa.C.S. § 3903(a)(1)',
      },
    };
  /* The felony line covers more than $1,000 and special property alike. */
  const any = { text: 'At least a third-degree felony at any price.', cite: LAW + '(v)' };
  if (k.low > LARGE)
    return {
      when: 'More than $1,000',
      note: {
        text: `${
          typed.price !== null ? dollars(typed.price) + ' is more than $1,000. That' : 'That'
        } alone makes a retail theft at least a third-degree felony, so the first-degree misdemeanor lines for $150 to $1,000 are left out. If the amount is wrong, correct it in the search.`,
        cite: LAW + '(v)',
      },
    };
  if (k.taken === 'ordinary') return { when: 'More than $1,000' };
  if (k.taken) return { when: `${k.taken === 'firearm' ? 'A firearm' : 'A motor vehicle'} was taken`, note: any };
  const large = k.high > LARGE;
  if (typed.item)
    return {
      when: `If ${THING[typed.item]} was taken${large ? ', or the price is more than $1,000' : ''}`,
      ask: true,
      note: {
        text: `Taking ${
          THING[typed.item]
        } is at least a third-degree felony at any price. A word in a search can mean something else, so nothing is settled yet.`,
        cite: LAW + '(v)',
      },
    };
  return large
    ? { when: 'More than $1,000, or a firearm or a motor vehicle' }
    : { when: 'If a firearm or a motor vehicle was taken', note: any };
}
/* res.retail: { typed, lines } from the search (find.js). said: the answers so far, each '' until it is given. */
export function retailParts(retail, said) {
  const { typed } = retail,
    { taken = '', nth = '', price = '' } = said,
    k = known(typed, said),
    { left, lost } = retailLeft(retail, said),
    open = !(taken && nth && price === 'yes'),
    acts = !retail.lines.some(e => !e.own && e.cite.endsWith('(a)(1)')),
    steps = [...new Set(left.map(stepOf))];
  return {
    lead: taken && nth ? '' : LEAD,
    lost: lost ? 'No line fits both the grade in the search and the facts. These lines fit the facts.' : '',
    /* The parts of the list say what each answer does to the grade, so the questions stand in one row each. */
    asks: [
      { key: 'taken', label: COUNT.retailKind.label, options: COUNT.retailKind.options, value: taken },
      { key: 'nth', label: COUNT.retailOffense.label, options: COUNT.retailOffense.options, value: nth },
      typed.price !== null && {
        key: 'price',
        label: `Is ${dollars(typed.price)} the total price?`,
        options: [UNKNOWN, ['yes', 'Yes'], ['no', 'No']],
        value: price,
      },
    ]
      .filter(Boolean)
      .map(a => ({ ...a, brief: true })),
    facts: {
      ...(taken && { retailKind: taken }),
      ...(nth && { retailOffense: nth }),
      ...(price === 'yes' && { retailValue: String(typed.price / 100) }),
    },
    own: left.find(e => e.own) || null,
    parts: steps.map(step => ({
      ...headOf(step, k, typed, open, acts),
      lines: left.filter(e => stepOf(e) === step),
    })),
  };
}
/* Which answers a line takes along: only what the charge itself asks. */
export const asksRetail = (e, key) => (e.own ? isRetail(e) : key === 'retailKind' && itemAsked(e));
