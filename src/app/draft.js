/* Whether a sheet holds something that Save would keep and that closing it would lose. An answer that was given and taken back again, a role that was chosen twice, and an empty line are no entry. */

const isObj = x => !!x && typeof x === 'object';
/* Without what says nothing: a blank, an empty list, an empty group. No and 0 are answers and stay. */
const said = x => {
  if (Array.isArray(x)) {
    const l = x.map(said).filter(y => y !== undefined);
    /* A list of names is a set: the order in which they were tapped means nothing. */
    return l.length ? (l.every(y => typeof y === 'string') ? [...l].sort() : l) : undefined;
  }
  if (isObj(x)) {
    const l = Object.keys(x)
      .sort()
      .map(k => [k, said(x[k])])
      .filter(([, y]) => y !== undefined);
    return l.length ? Object.fromEntries(l) : undefined;
  }
  return x === '' || x === null ? undefined : x;
};
/* A record in which nobody has entered anything yet. */
export const isBlank = ({ id, kind, ...x }) => said(x) === undefined;
export const sameEntries = (a, b) => JSON.stringify(said(a)) === JSON.stringify(said(b));
