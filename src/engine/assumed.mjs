/* The days of an offense that the figures of a count are right for, while nobody has entered the day. This is the one place that works them out. The words beside every figure name them, “assumes an offense on or after January 1, 2024” (model.js, assumes), on the screens, on paper and beside what an earlier version showed.
 * The guidelines in this app begin on January 1, 2024. Four things can leave fewer days:
 *   the printed line began later or has ended
 *   a line of the app's own shows the later of two laws while the day is open (unlisted.mjs)
 *   a fact is found whose point counts only from a later day on (findings.mjs). The score in front is the one without it, so it is right only before that day
 *   the line of a DUI prints the number of the offense, and the earlier matters give that number on some days only (dui-lines.mjs)
 * Days are compared here and nothing else. Which law applies on a day is said where that law stands. */
import { plusDays } from './calendar.mjs';
import { FIRST_DAY, spanOf } from './currency.mjs';
import { fitDays } from './dui-lines.mjs';
import { endsOf, entry } from './index.mjs';
import { FLAT_FROM, figuresOf, isOwn } from './unlisted.mjs';

/* The first and the last day of the line itself. to: '' where it has no last day. */
function lineDays(e, facts) {
  if (!e) return { from: FIRST_DAY, to: '' };
  const { from, to } = spanOf(e.eff, isOwn(e.id) ? null : endsOf(entry(e.id))),
    later = (figuresOf(e.id, facts) || {}).was ? FLAT_FROM : '';
  return { from: [FIRST_DAY, from, later].sort().at(-1), to };
}
/* The last day before a point that the court has found counts. Where it is not settled that the point counts at all, the score in front stays the same on every day (findings.mjs, read). */
const beforePoint = ({ findings }) =>
  ((findings && findings.items) || [])
    .filter(i => i.undated && i.answered && i.state === 'open' && !i.law.length)
    .map(i => plusDays(i.from, -1));
/* row: the count (makeRow). list, others: the lines of the list and the other DUI counts, as misfitOf() reads them. last: the last day that the offense can have by what is entered, and today. Without them no earlier matter is read. end: the words for that last day, where a plea or a sentence sets it (currency.js, endWords).
   → { spans: [{ from, to }], misfit } spans: the days, to: '' where there is no last one. misfit: the line and the earlier matters fit each other on none of them, and why (dui-lines.mjs).
   → { spans: [], misfit: null, from } where the plea or the sentence comes before the first of these days. Then no day is left at all.
   by: true where the plea or the sentence leaves no day, and not the line or the clock. */
export function assumedDays(row, { list, others, last, today, end } = {}) {
  const { from, to: ends } = lineDays(row.entry, row.facts),
    to = [ends, ...beforePoint(row)].filter(Boolean).sort()[0] || '',
    whole = { spans: [{ from, to }], misfit: null },
    stop = to && to < last ? to : last;
  /* A line that is still to begin has no day either, but there it is the clock that ends the days and nothing that was entered. */
  if (last && last < from && last < today) return { spans: [], misfit: null, from, by: true };
  if (!last || from > stop) return whole;
  const by = stop === last && last < today,
    read = fitDays(row, list, others, from, stop, today, by ? end : null);
  if (!read) return whole;
  if (read.misfit) return { ...read, by };
  /* Whether the line fits is asked up to the plea. The words name every day on which it does, and the plea ends none of them. Without this, a line that stops fitting after the plea would be called right for all later days. */
  const until = to && to < today ? to : today,
    { spans } = stop === until ? read : fitDays(row, list, others, from, until, today);
  return { ...read, spans: spans.filter(s => s.from <= stop).map(s => (s.to === until ? { ...s, to } : s)) };
}
