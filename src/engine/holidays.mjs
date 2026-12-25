/* The legal public holidays that 5 U.S.C. § 6103(a) names, for a date that is counted back from a hearing.
 * A court can close on other days too: the ones Pennsylvania adds and the ones the county sets. So whoever prints a date from here says to check the court’s calendar.
 * Read at uscode.house.gov on December 25, 2026, through Public Law 119-162.
 */
import { isWeekend, plusDays } from './calendar.mjs';

const pad = n => String(n).padStart(2, '0'),
  weekday = day => new Date(day + 'T00:00:00Z').getUTCDay();
/* The nth Monday, or another weekday, of a month. n = -1 is the last one. */
const nth = (year, month, wanted, n) => {
  const first = `${year}-${pad(month)}-01`,
    days = new Date(Date.UTC(year, month, 0)).getUTCDate(),
    at = 1 + ((wanted - weekday(first) + 7) % 7);
  return `${year}-${pad(month)}-${pad(n > 0 ? at + 7 * (n - 1) : at + 7 * Math.floor((days - at) / 7))}`;
};
const cache = new Map();
const of = year => {
  if (!cache.has(year))
    cache.set(
      year,
      new Map([
        [`${year}-01-01`, 'New Year’s Day'],
        [nth(year, 1, 1, 3), 'Birthday of Martin Luther King, Jr.'],
        [nth(year, 2, 1, 3), 'Washington’s Birthday'],
        [nth(year, 5, 1, -1), 'Memorial Day'],
        [`${year}-06-19`, 'Juneteenth'],
        [`${year}-07-04`, 'Independence Day'],
        [nth(year, 9, 1, 1), 'Labor Day'],
        [nth(year, 10, 1, 2), 'Columbus Day'],
        [`${year}-11-11`, 'Veterans Day'],
        [nth(year, 11, 4, 4), 'Thanksgiving Day'],
        [`${year}-12-25`, 'Christmas Day'],
      ]),
    );
  return cache.get(year);
};
export const holidayOf = day => of(+day.slice(0, 4)).get(day) || '';
/* A holiday on a Saturday is often kept on the Friday before, and one on a Sunday on the Monday after. For counting back, both days are treated as closed, because the earlier day is the safe one. */
export const isClosed = day =>
  isWeekend(day) ||
  !!holidayOf(day) ||
  (weekday(day) === 5 && !!holidayOf(plusDays(day, 1))) ||
  (weekday(day) === 1 && !!holidayOf(plusDays(day, -1)));
/* The day itself if the courts are open, or else the last business day before it. */
export const courtDayBefore = day => {
  while (isClosed(day)) day = plusDays(day, -1);
  return day;
};
/* The next business day after a day. */
export const courtDayAfter = day => {
  do day = plusDays(day, 1);
  while (isClosed(day));
  return day;
};
