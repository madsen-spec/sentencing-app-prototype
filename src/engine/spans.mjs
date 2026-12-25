/* Lengths of time in words.
 * The calculator's own files round years to one decimal, “53 to 71 months (4.4 to 5.9 years)”, and count a 90-day maximum as three months. Those files are not edited.
 * Their figures are right, so they stay. Only the words are made exact here, each time from the number of months that stands before them:
 *  - Years beside months are written out in years and months. Whole years stay short: “48 to 60 months (4 to 5 years)”.
 *  - A term that the statute gives in days stays in days. Probation may not run longer than the maximum for the offense (42 Pa.C.S. § 9754(a)), so on a 90-day offense it ends at 90 days, and three months can be longer. */
const unit = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');

/* 53 is “4 years 5 months”. */
export function spell(n) {
  const years = Math.floor(n / 12),
    months = n - years * 12;
  return [years && unit(years, 'year'), (months || !years) && unit(months, 'month')].filter(Boolean).join(' ');
}
/* 48 and 60 are “4 to 5 years”. 53 and 71 are “4 years 5 months to 5 years 11 months”. */
export function span(lo, hi, less) {
  const top = (less ? 'less than ' : '') + spell(hi);
  if (lo === hi) return spell(hi);
  if (!lo) return 'up to ' + top;
  return (lo % 12 || hi % 12 ? spell(lo) : lo / 12) + ' to ' + top;
}
const RANGE = /(\d+) to (less than )?(\d+) months \([\d.]+ to (?:less than )?[\d.]+ years\)/g,
  ONE = /(\d+) months \([\d.]+ years?\)/g;
/* The same sentence with its rounded years written out. Anything else in it stays as it is. */
export const exact = t =>
  typeof t !== 'string'
    ? t
    : t
        .replace(RANGE, (_, lo, less, hi) =>
          lo === hi ? `${hi} months (${spell(+hi)})` : `${lo} to ${less || ''}${hi} months (${span(+lo, +hi, !!less)})`,
        )
        .replace(ONE, (_, n) => `${n} months (${spell(+n)})`);
/* What stands in brackets after a number of months, however it is written. */
export const GLOSS = / \((?:up to )?\d[^()]*\byears?\b[^()]*\)/;

/* The days of a maximum that the statute gives in days alone, or 0. */
export const daysOf = limit => {
  const t = limit && limit.term;
  return t && t.d && !t.y && !t.m && !t.h ? t.d : 0;
};
/* A range as limits.js worked it out, in exact words. days: the range of probation ends at a maximum of that many days. rcWords: how long the restrictive conditions are. */
export function rangeWords(r, limit) {
  if (!r) return r;
  const x = { ...r, notes: r.notes.map(n => ({ ...n, text: exact(n.text) })) };
  for (const k of ['big', 'plain', 'aggravated', 'mitigated']) x[k] = exact(x[k]);
  const days = daysOf(limit);
  /* A minimum may be no more than half the maximum. Half of 90 days is 45 days, never “1.5 months”. */
  if (days && x.sum && x.sum.lo) {
    const half = t => (t && t.m === limit.months / 2 ? { d: days / 2 } : t);
    x.sum = { ...x.sum, lo: half(x.sum.lo), hi: half(x.sum.hi) };
  }
  if (!x.sum || x.sum.probation === undefined) return x;
  const held = n => days > 0 && n >= limit.months,
    months = n => (held(n) ? unit(days, 'day') : unit(n, 'month'));
  if (held(x.sum.probation)) x.days = days;
  const rc = / (\d+)(?:-(\d+))? RC$/.exec(x.big);
  if (rc) {
    const lo = +rc[1],
      hi = +(rc[2] || rc[1]);
    x.rcWords = lo === hi || held(lo) ? months(hi) : held(hi) ? `${months(lo)} to ${months(hi)}` : `${lo}–${hi} months`;
  }
  if (days && x.aggravated)
    x.aggravated = x.aggravated.replace(/(\d+) months? of general probation(?:, this charge’s maximum)?/, (t, n) =>
      held(+n) ? unit(days, 'day') + ' of general probation, this charge’s maximum' : t,
    );
  if (days && x.mitigated)
    x.mitigated = x.mitigated.replace(/less than (\d+) months of general probation/, (t, n) =>
      held(+n) ? `less than ${unit(days, 'day')} of general probation` : t,
    );
  if (days && x.plain)
    x.plain = x.plain
      .replace(/(\d+) months? of probation/, (t, n) => (held(+n) ? unit(days, 'day') + ' of probation' : t))
      .replace(/with .+ of restrictive conditions/, `with ${x.rcWords} of restrictive conditions`);
  return x;
}
/* The totals in exact words. A charge whose probation ends at a maximum in days is added in days, beside the months of the others. L: limits.js */
export function totalWords(t, items, L) {
  for (const r of t.rows) {
    for (const k of ['both', 'together', 'apart']) r[k] = exact(r[k]);
    r.gaps = (r.gaps || []).map(exact);
  }
  const row = t.rows.find(r => r.key === 'probation'),
    on = items.filter(x => x.counted && x.info.range && x.info.range.sum && x.info.range.sum.probation !== undefined);
  if (!row || !on.some(x => x.info.range.days)) return t;
  const parts = on.map(x => {
      const { days, sum } = x.info.range,
        hi = L.term(days ? { d: days } : { m: sum.probation });
      return { hi, lo: sum.sanctions ? L.term() : hi };
    }),
    longest = l => l.reduce((a, b) => (L.inMonths(b) > L.inMonths(a) ? b : a)),
    sum = l => l.reduce((a, b) => ({ y: a.y + b.y, m: a.m + b.m, d: a.d + b.d, h: a.h + b.h })),
    say = (lo, hi) =>
      L.inMonths(lo) === L.inMonths(hi)
        ? L.termText(hi)
        : / plus /.test(L.termText(lo) + L.termText(hi))
        ? L.termText(lo) + ', up to ' + L.termText(hi)
        : (L.inMonths(lo) ? L.termText(lo) : '0') + ' to ' + L.termText(hi);
  for (const [k, how] of [
    ['together', longest],
    ['apart', sum],
  ])
    row[k] = say(how(parts.map(p => p.lo)), how(parts.map(p => p.hi)));
  row.both = null;
  return t;
}
