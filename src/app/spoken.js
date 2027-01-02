/* What a screen reader says where the eye takes a thing from its place on the page: which side of the case, which original count, which score, and every figure in whole words with its unit. */
import {
  CODE,
  NEITHER,
  SAME,
  aloud,
  assumes,
  cap,
  cellWords,
  chargesOf,
  countedIn,
  factRanges,
  countName,
  gradeText,
  isSource,
  linesOf,
  listOf,
  nb,
  needs,
  tidyDesc,
  twoScores,
  wordsOf,
} from './model.js';
import { scopeLine } from './ended.js';
import { captionOf, figuresOf, standingOf } from './figures.jsx';
import { countWords, idsOf } from './counts.js';
import { isClosed } from './currency.js';
import { inShort } from '../engine/refusal.mjs';

/* Marks that only steer the breaking of lines. */
const bare = t =>
    String(t)
      .replace(/[\u2060\u200b]/g, '')
      .replace(/\u00a0/g, ' '),
  words = t => bare(t).replace(/(\d)[–-](?=\d)/g, '$1 to '),
  /* A figure after its name: “Maximum life”, “Mandatory minimum depends on the facts”. */
  low = t => t.replace(/^[A-Z](?=[a-z])/, x => x.toLowerCase()),
  end = l =>
    l
      .filter(Boolean)
      .map(t => bare(/[.?!]”?$/.test(t) ? t : t + '.'))
      .join(' '),
  /* Without the same time in years, which stands in parentheses. */
  short = inShort,
  /* A result that an open fact would change is never given as the last word. */
  OPEN = ', unless an open fact applies',
  /* The figure that a result in front of the ordinary one speaks of. */
  WHAT = {
    maximum: 'Maximum',
    range: 'Guideline range for the minimum',
    probation: 'Probation',
    minimum: 'Mandatory minimum',
    fine: 'Fine',
  };

/* A cell of the matrix: “4 to 7 months, or probation with restrictive conditions”. */
export const sayCell = text =>
  words(
    cellWords(text)
      .replace(/; RC: (probation with restrictive conditions) is an alternative$/, ', or $1')
      .replace(/ \([^()]*\)/g, '')
      .replace(' / ', ', with '),
  );

/* Commonwealth v. Lee: what row H5 prints is no longer automatic, so its name never stands without that. */
export const nameCell = (ogs, text) =>
  sayCell(text) +
  (ogs === 'H5' ? ' as printed, not automatic for second-degree murder, individual review required' : '');

/* The answer to one charge: the range, the mandatory minimum, the maximum and restrictive conditions. court: in Court view the maximum stands right under the range, so it is said there. */
export const sayAnswer = (v, court) => {
  /* A charge without figures says only why. “No mandatory minimum found” would be an answer. */
  /* What stands whatever is chosen (choice.js) is read before the sentence about the choice. */
  if (v.stands)
    return end([
      cap(assumes(v.stands.of)),
      ...standingOf(v.stands).map(([name, t]) =>
        name === 'Mandatory minimum' && t === 'None found' ? 'No mandatory minimum found' : `${name} ${low(words(t))}`,
      ),
      words(needs(v)),
    ]);
  if (isClosed(v)) return end([words(needs(v))]);
  const [[, floor], [, most], [, conditions]] = figuresOf(v),
    /* The range with the other printed score turns on no fact, so it is read right after the first one. */
    second = v.ranges.find(isSource),
    said = r => aloud({ range: { ...r, rc: false } }),
    least = floor === 'None found' ? 'No mandatory minimum found' : 'Mandatory minimum ' + low(words(floor)),
    longest = 'Maximum ' + low(words(most)),
    part = v.range && 'Restrictive conditions ' + (/^Not/.test(conditions) ? 'are ' : '') + low(words(conditions));
  return end([
    /* Without a day of the offense: what every figure after it takes for granted. It is heard before the first one. */
    cap(assumes(v)),
    v.range && v.range.say
      ? `${captionOf(v)}. ${v.range.say}`
      : v.range
      ? `${captionOf(v)}${v.lead || twoScores(v) ? ':' : ''} ${said(v.range)}${
          factRanges(v).some(b => !isSource(b)) ? OPEN : ''
        }`
      : words(needs(v)),
    v.range && twoScores(v) && (second ? `With the ${CODE}: ${said(second.range)}. ${NEITHER}` : SAME),
    ...(court ? [longest, least, part] : [part, least, longest]),
  ]);
};
/* Without a score the answer itself asks for one. */
export const sayScore = (v, many) =>
  v.prs === null
    ? ''
    : v.strip &&
      `Prior record score ${v.prs}${
        v.charge.own !== null && v.charge.own !== undefined ? ', for this charge only' : many ? ', shared score' : ''
      }`;
/* “original count 2”, as a person entered it, “complaint offense 1, count 1 of 2”, as the paper calls it, or the place on this app's list. */
export const sayCount = v => {
  const [first, ...more] = countWords(v.charge);
  if (!first) return 'charge ' + v.id;
  return first.startsWith('Count ')
    ? 'original count ' + v.charge.count
    : [first.replace(/^./, x => x.toLowerCase()), ...more].join(', ');
};
/* Which side of the case is meant. A case without an offer has only one. */
const side = (c, on) => (c.offer ? (on === 'offer' ? 'Offer' : 'As charged') : '');
/* The charges that stand in one cell of the matrix: “Offer, charge 2”. */
export const whose = (ids, c) =>
  ids && ids.length
    ? [side(c, c.side), (ids.length > 1 ? 'charges ' : 'charge ') + ids.join(' and ')]
        .filter(Boolean)
        .join(', ')
        .replace(/^[a-z]/, x => x.toUpperCase())
    : '';
export const sayWhich = (v, c, on = c.side) =>
  bare([side(c, on), sayCount(v), ...v.title].filter(Boolean).join(', ')).replace(/^[a-z]/, x => x.toUpperCase());
/* The heading of one charge, for the eye and for a screen reader, from the same parts: its side, the number it was filed under and its place among the charges of that side. An offer can leave out charge 1, so charge 2 is then the first of the ones that remain. → { seen: [...], said } */
export function headOf(v, c, on = c.side) {
  const list = listOf({ ...c, side: on }),
    offer = on === 'offer' && !!c.offer,
    n = 'charge ' + v.id,
    number = !offer ? n : idsOf(c.charges).includes(v.id) ? n + ' as filed' : n + ', not on the charges as filed',
    at =
      c.offer && list.length > 1
        ? `${list.findIndex(x => x.uid === v.uid) + 1} of ${list.length}${offer ? ' in the offer' : ''}`
        : '',
    upper = t => t.replace(/^[a-z]/, x => x.toUpperCase()),
    head = [side(c, on), number].filter(Boolean).join(', ');
  return {
    seen: [nb(upper(head)), countName(v.charge), nb(at)],
    said: upper(
      bare(
        [side(c, on), countWords(v.charge).length ? sayCount(v) : number, at, ...v.title].filter(Boolean).join(', '),
      ),
    ),
  };
}
/* Where a page of Court view stands. A charge can keep its number in an offer that leaves out an earlier one, so the first of two pages can be “Charge 2 (1 of 2)”. No line ends inside the brackets. */
export const placeOf = (id, at, all) =>
  id === at ? `Charge ${id} of ${all}` : `Charge ${id} (${at}\u00a0of\u00a0${all})`;
/* One row of the case. more: what else the row shows. court: as in sayAnswer. */
export const sayRow = (v, c, more = [], court) =>
  end([sayWhich(v, c), sayScore(v, listOf(c).length > 1), sayAnswer(v, court), ...more.filter(Boolean).map(words)]);
/* The totals on the Case page, in Court view and in the comparison with the offer: the range first, then what limits it. Without a range the probation stands in its place. The reports keep the order of the engine. */
export const orderOf = rows =>
  rows.some(r => r.key === 'range')
    ? ['range', 'maximum', 'minimum', 'probation', 'fine']
    : ['probation', 'maximum', 'minimum', 'fine'];
/* The totals of one side of the case, in the order of the screen: “Maximum 7 years concurrent, 12 years consecutive”. */
export const sayTotals = v => {
  const t = v.totals;
  if (!t || !t.rows.length || !t.counted.length) return v.views.length ? 'There are no totals now' : '';
  return end([
    (t.counted.length > 1 ? 'Total exposure' : 'Exposure') + (v.side === 'offer' ? ' with the offer' : ''),
    scopeLine(v),
    assumes(countedIn(v)),
    ...orderOf(t.rows).flatMap(k => {
      const r = t.rows.find(x => x.key === k);
      if (!r) return [];
      if (r.wait) return `${WHAT[k]}: ${words(r.both)}`;
      const lines = linesOf(r),
        at = lines.findIndex(a => !a.alt),
        second = lines.find(isSource),
        open = lines.length > at + (second ? 2 : 1) ? OPEN : '',
        name = a => a.name.replace(', added together', ''),
        said = (a, called) => {
          const both = a.both || (a.together === a.apart && a.together);
          return both === '—'
            ? called + ' not known yet'
            : `${called} ${low(
                words(both ? short(both) : `${short(a.together)} concurrent, ${short(a.apart)} consecutive`),
              )}`;
        };
      /* A result that leads is read with its own figures, and the ordinary one after it with its own. */
      return [
        ...lines.slice(0, at).map(a => said(a, `${WHAT[k]}, ${words(low(name(a)))}:`)),
        said(lines[at], name(lines[at]) + (r.from ? ':' : '')) + open,
        second && said(second, words(name(second)) + ':'),
        second && second.unsure && NEITHER,
        ...r.gaps.map(words),
      ];
    }),
    t.left.length > 0 && `Not counted: ${chargesOf(t.left)}`,
  ]);
};
/* A line of the search results and where its button puts it: “Add § 3802(c), DUI, highest rate, M1, to the offer”. */
export const sayAdd = (e, c) =>
  `Add ${[
    e.cite.replace(/^\d+ (?:Pa\.C\.S\.|P\.S\.) /, ''),
    tidyDesc(wordsOf(e)),
    gradeText(e.cls).replace(/\b([FM])-(?=\d)/g, '$1'),
  ]
    .filter(Boolean)
    .join(', ')}, to ${sayTo(c)}`;
/* What a search found, in the order of the screen: what is asked before one line can be taken, then how many lines there are. n: what narrow.js made of the list. */
export function sayFound(n, count, notices) {
  const open = n.asks.filter(a => !a.value).length,
    first = n.parts[0],
    all = [
      notices > 0 && (notices > 1 ? notices + ' notices stand' : 'A notice stands') + ' above the lines',
      n.head && (n.kind || (n.kinds.length > 1 && n.head + ': ' + n.kinds.join(', '))),
      open > 0 && (open > 1 ? open + ' questions' : 'One question') + ' above the lines',
      first?.ask && [first.when, first.note.text].filter(Boolean).join(' '),
      count,
    ];
  return all.some(Boolean) ? end(all) : '';
}
/* “Case, offer, 2 charges” */
export const sayTab = (c, n) =>
  ['Case', side(c, c.side).toLowerCase(), n + (n === 1 ? ' charge' : ' charges')].filter(Boolean).join(', ');
export const sayTo = c => (c.side === 'offer' && c.offer ? 'the offer' : 'the case');
