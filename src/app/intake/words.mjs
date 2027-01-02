/* The few turns of phrase that the steps of the import share. */
import { liveOf } from './review.mjs';

export const list = l => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]);
export const upper = s => s.replace(/^./, c => c.toUpperCase());
export const pagesText = l => (l.length === 1 ? 'page ' : 'pages ') + list(l);
/* [2, 3, 4, 7], 8 → “pages 2 to 4 and 7 of 8 are” */
export const lackText = (l, of) => {
  const runs = l.reduce((r, n) => (r.at(-1)?.[1] === n - 1 ? (r.at(-1)[1] = n) : r.push([n, n]), r), []),
    said = runs.flatMap(([a, b]) => (a === b ? [a] : b === a + 1 ? [a, b] : [`${a} to ${b}`]));
  return `page${l.length > 1 ? 's' : ''} ${list(said)} of ${of} ${l.length > 1 ? 'are' : 'is'}`;
};
/* The other charges that a line can stand for just as well. */
export const orThese = (review, ids) =>
  [...ids]
    .sort((a, b) => review.entries.findIndex(e => e.id === a) - review.entries.findIndex(e => e.id === b))
    .map(id => liveOf(review, id))
    .filter(Boolean)
    /* The page is said once for all that stand on it. */
    .map(
      (y, i, l) =>
        `${y.values.number ? 'offense ' + y.values.number : 'the charge'}${
          l[i + 1]?.page === y.page ? '' : ` on page ${y.page}`
        }`,
    )
    .join(' or ');
export const vagueText = (review, v) =>
  `Page ${v.page} has a line for this offense${v.day ? `, dated ${v.day},` : ''}${
    v.outcome ? ` that says “${v.outcome}”${v.typed ? CORRECTED : ''}` : ''
  }. It can be this charge or ${orThese(review, v.others)}: the page does not say which.`;
/* What a page prints that takes it back or changes it: “VOID. Disregard this result sheet.” */
export const alsoText = (page, l) =>
  `Page ${page} also prints: ${list(
    l.map(t => t.replace(/[\s.]+$/, '')).map((t, i) => `“${t}${i < l.length - 1 ? '' : '.'}”`),
  )}`;
/* A photo or a scan gives the reader no lines but those of the charges. */
export const UNREAD =
  'On this page only the lines of the charges were read. What stands below them, such as “Withdrawn,” was not, so look for it there.';
/* Behind an outcome that a person wrote for a line. */
export const CORRECTED = ', as you corrected it';
/* Which outcome a paper prints for which counts of one charge: “Withdrawn” for 1 of these 2 counts (count 2) and “Held for Court” for the other (count 1). ends: { outcome, units, label }, label: the numbers of the counts or of the lines, as they are printed. n: the quantity of the charge. what: “count” or “line”. */
export const countsText = (ends, n, what) => {
  const said = [...new Set(ends.map(l => l.outcome))].map(outcome => {
      const l = ends.filter(y => y.outcome === outcome),
        of = f => [...new Set(l.flatMap(f))].sort((a, b) => a - b),
        names = of(y => y.label);
      return { outcome, units: of(y => y.units), names: `${what}${names.length > 1 ? 's' : ''} ${list(names)}` };
    }),
    all = said.flatMap(p => p.units),
    /* Each count is named once, so the last ones are the others. */
    rest = said.length > 1 && all.length === n && new Set(all).size === n && said.at(-1);
  return list(
    said.map(
      (p, i) =>
        `“${p.outcome}” for ${
          p === rest
            ? `the other${p.units.length > 1 ? ' ' + p.units.length : ''}`
            : p.units.length + (i ? '' : ` of these ${n} counts`)
        } (${p.names})`,
    ),
  );
};
