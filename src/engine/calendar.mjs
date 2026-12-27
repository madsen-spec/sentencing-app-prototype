/* Clock and calendar arithmetic for deadlines. No legal rule is stated here.
 *
 * A time is the time on a clock in Pennsylvania, written YYYY-MM-DDTHH:mm. A day is written YYYY-MM-DD. The zone of the device never moves a deadline: the device only says what time it is now.
 * One hour of the year comes twice, in the night on which the clocks go back. A time that the app has worked out in that hour carries its distance from universal time, -04:00 for the first and -05:00 for the second. A time that somebody entered there carries none, and span() then gives both.
 * A period of hours is elapsed time, so it stays right across the night on which the clocks change. A period of days is counted from the day after the event.
 * Daylight time runs from the second Sunday of March to the first Sunday of November, 15 U.S.C. § 260a(a).
 */
const HOUR = 36e5,
  DAY = 24 * HOUR;
/* A real day of the calendar. February 30 is refused, not moved to March. */
export const isDay = t => {
  const ms = /^\d{4}-\d{2}-\d{2}$/.test(t || '') ? Date.parse(t + 'T00:00:00Z') : NaN;
  return !isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === t;
};
export const isTime = t =>
  /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?(-0[45]:00)?$/.test(t || '') && isDay(t.slice(0, 10));
export const dayOf = t => (t || '').slice(0, 10);
/* An entry that stands for no day: February 30, a month zero, or words. An empty field is no entry at all. Such an entry is kept and shown as it was made. It is never moved to a day that exists, and nothing is counted from it. */
export const noDay = t => !!t && !isDay(t) && !isTime(t);
/* The same entry for whatever counts days: nothing, where it stands for no day. */
export const realDay = t => (noDay(t) ? '' : t);

/* The nth Sunday of a month, at an hour of universal time. */
const sunday = (y, month, n, hour) =>
  Date.UTC(y, month, 1 + ((7 - new Date(Date.UTC(y, month, 1)).getUTCDay()) % 7) + 7 * (n - 1), hour);
const behind = ms => {
  const y = new Date(ms).getUTCFullYear();
  return ms >= sunday(y, 2, 2, 7) && ms < sunday(y, 10, 1, 6) ? 4 : 5;
};
const ZONE = /-0([45]):00$/,
  wallOf = t => Date.parse((t.length === 16 ? t + ':00' : t) + 'Z');
/* The moment of a Pennsylvania clock time. Without a zone, the hour that comes twice in November is read as the first one, so no deadline ends too late. */
export const instant = t => {
  const zone = ZONE.exec(t);
  if (zone) return wallOf(t.slice(0, -6)) + zone[1] * HOUR;
  const wall = wallOf(t),
    summer = wall + 4 * HOUR;
  return behind(summer) === 4 ? summer : wall + 5 * HOUR;
};
/* The Pennsylvania clock time of a moment, to the minute, or to the second if there are seconds. */
export const clock = ms => new Date(ms - behind(ms) * HOUR).toISOString().slice(0, ms % 6e4 ? 19 : 16);
/* Whether the clock shows this moment's time twice that night. */
const twice = ms => (behind(ms - HOUR) !== behind(ms) ? behind(ms) === 5 : behind(ms + HOUR) === 5 && behind(ms) === 4);
/* The same time so that it means one moment only. */
export const stamp = ms => clock(ms) + (twice(ms) ? `-0${behind(ms)}:00` : '');
export const nowHere = () => stamp(Math.floor(Date.now() / 6e4) * 6e4);
/* An entered hour that never was: the clocks went from 2:00 to 3:00 a.m. that night. */
export const isGap = t => isTime(t) && !ZONE.test(t) && clock(instant(t)) !== t;
/* An entered hour that came twice that night, with nothing to say which one is meant. */
export const isTwice = t => isTime(t) && !ZONE.test(t) && !isGap(t) && twice(instant(t));
/* The first and the last moment that an entry can mean: a day alone, or an hour that never was, is anywhere in its day. */
export const span = t => {
  if (isTime(t) && !isGap(t)) return [instant(t), instant(t) + (isTwice(t) ? HOUR : 0)];
  const day = dayOf(t);
  return [instant(day + 'T00:00'), instant(plusDays(day, 1) + 'T00:00') - 6e4];
};

export const plusHours = (t, n) => stamp(instant(t) + n * HOUR);
export const plusDays = (day, n) => new Date(Date.parse(day + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
/* Whole days from one day to a later one. */
export const daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / DAY);
const weekday = day => new Date(day + 'T00:00:00Z').getUTCDay();
export const isWeekend = day => [0, 6].includes(weekday(day));
/* The Friday before a Saturday or Sunday. The court's own holidays are not known here, so whoever prints this says to check them. */
export const fridayBefore = day => (isWeekend(day) ? plusDays(day, weekday(day) ? -1 : -2) : day);

const MONTHS = 'January February March April May June July August September October November December'.split(' ');
export const dayWords = day =>
  noDay(day)
    ? `${day} (not a day on the calendar)`
    : `${MONTHS[+day.slice(5, 7) - 1]} ${+day.slice(8, 10)}, ${day.slice(0, 4)}`;
export const weekdayWords = day =>
  'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' ')[weekday(day)] + ', ' + dayWords(day);
const bare = t => {
  const h = +t.slice(11, 13),
    m = t.slice(14, 16);
  return h === 0 && m === '00'
    ? 'midnight'
    : h === 12 && m === '00'
    ? 'noon'
    : `${h % 12 || 12}:${m} ${h < 12 ? 'a.m.' : 'p.m.'}`;
};
/* In the hour that comes twice a clock time names its zone: “1:30 a.m. EST”. */
export const hourWords = t => bare(t) + (ZONE.test(t) ? (/4:00$/.test(t) ? ' EDT' : ' EST') : '');
/* “10:00 a.m. on Wednesday, December 23, 2026”. Midnight belongs to the day that ends with it, so nobody reads it a day late. */
export const timeWords = t =>
  t.slice(11, 16) === '00:00'
    ? `midnight at the end of ${weekdayWords(plusDays(dayOf(t), -1))}`
    : `${hourWords(t)} on ${weekdayWords(dayOf(t))}${
        ZONE.test(t) ? `, the ${/4:00$/.test(t) ? 'first' : 'second'} ${bare(t)} that night` : ''
      }`;
/* “2 days 3 hours”, “45 minutes”. */
export const spanWords = ms => {
  const min = Math.floor(Math.abs(ms) / 6e4),
    d = Math.floor(min / 1440),
    h = Math.floor((min % 1440) / 60),
    n = (x, w) => (x ? `${x} ${w}${x === 1 ? '' : 's'}` : '');
  return d
    ? [n(d, 'day'), n(h, 'hour')].filter(Boolean).join(' ')
    : h
    ? [n(h, 'hour'), n(min % 60, 'minute')].filter(Boolean).join(' ')
    : n(min, 'minute') || 'less than a minute';
};
