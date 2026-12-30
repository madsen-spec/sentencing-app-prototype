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
    v.outcome ? ` that says “${v.outcome}”` : ''
  }. It can be this charge or ${orThese(review, v.others)}: the page does not say which.`;
