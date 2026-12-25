/* What a screen reader says where the eye takes a thing from its place on the page: which side of the case, which original count, which score, and every figure in whole words with its unit. */
import { aloud, cellWords, chargesOf, gradeText, linesOf, listOf, needs, tidyDesc, wordsOf } from './model.js';
import { captionOf, figuresOf } from './figures.jsx';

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
  short = t => t.replace(/ \([^()]*\)/g, ''),
  /* A result that an open fact would change is never given as the last word. */
  OPEN = ', unless an open fact applies';

/* A cell of the matrix: “4 to 7 months, or probation with restrictive conditions”. */
export const sayCell = text =>
  words(
    cellWords(text)
      .replace(/; RC: (probation with restrictive conditions) is an alternative$/, ', or $1')
      .replace(/ \([^()]*\)/g, '')
      .replace(' / ', ', with '),
  );

/* The answer to one charge: the range, the mandatory minimum, the maximum and restrictive conditions. */
export const sayAnswer = v => {
  const [[, floor], [, most], [, conditions]] = figuresOf(v);
  return end([
    v.range
      ? `${captionOf(v)} ${aloud({ range: { ...v.range, rc: false } })}${v.ranges.length ? OPEN : ''}`
      : words(needs(v)),
    v.range && 'Restrictive conditions ' + (/^Not/.test(conditions) ? 'are ' : '') + low(words(conditions)),
    floor === 'None found' ? 'No mandatory minimum found' : 'Mandatory minimum ' + low(words(floor)),
    'Maximum ' + low(words(most)),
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
/* “original count 2”, as the charging document numbers it, or the place on this app's list. */
export const sayCount = v => (v.charge.count ? 'original count ' + v.charge.count : 'charge ' + v.id);
/* Which side of the case is meant. A case without an offer has only one. */
const side = (c, on) => (c.offer ? (on === 'offer' ? 'Offer' : 'As charged') : '');
export const sayWhich = (v, c, on = c.side) =>
  bare([side(c, on), sayCount(v), ...v.title].filter(Boolean).join(', ')).replace(/^[a-z]/, x => x.toUpperCase());
/* Where a page of Court view stands. A charge can keep its number in an offer that leaves out an earlier one, so the first of two pages can be “Charge 2 (1 of 2)”. */
export const placeOf = (id, at, all) => (id === at ? `Charge ${id} of ${all}` : `Charge ${id} (${at} of ${all})`);
/* One row of the case. more: what else the row shows. */
export const sayRow = (v, c, more = []) =>
  end([sayWhich(v, c), sayScore(v, listOf(c).length > 1), sayAnswer(v), ...more.filter(Boolean).map(words)]);
/* The totals of one side of the case, in the order of the screen: “Maximum 7 years concurrent, 12 years consecutive”. */
export const sayTotals = v => {
  const t = v.totals;
  if (!t || !t.rows.length || !t.counted.length) return v.views.length ? 'There are no totals now' : '';
  return end([
    (t.counted.length > 1 ? 'Total exposure' : 'Exposure') + (v.side === 'offer' ? ' with the offer' : ''),
    ...['maximum', 'range', 'probation', 'minimum', 'fine'].flatMap(k => {
      const r = t.rows.find(x => x.key === k);
      if (!r) return [];
      const [now, ...others] = linesOf(r),
        name = now.name.replace(', added together', ''),
        both = r.both || (r.together === r.apart && r.together);
      return [
        both === '—'
          ? name + ' not known yet'
          : `${name} ${low(
              words(both ? short(both) : `${short(r.together)} concurrent, ${short(r.apart)} consecutive`),
            )}${others.length ? OPEN : ''}`,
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
      first?.ask && first.when + ' ' + first.note.text,
      count,
    ];
  return all.some(Boolean) ? end(all) : '';
}
/* “Case, offer, 2 charges” */
export const sayTab = (c, n) =>
  ['Case', side(c, c.side).toLowerCase(), n + (n === 1 ? ' charge' : ' charges')].filter(Boolean).join(', ');
export const sayTo = c => (c.side === 'offer' && c.offer ? 'the offer' : 'the case');
