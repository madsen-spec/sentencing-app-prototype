/* The dates that the intake form named: an order, a notice, a deadline, the next event, or an arrest that nobody confirmed. A case holds them as c.reminders and apart from its events. So no deadline is counted from them, and they stand on Case alone: never in Court view, in a report or on a client page.
   Each is { id, from, at, answer }.
     from    the box of the form that named it
     at      the day, with its hour where the form had one, or '' where the form names no full date
     answer  'yes', 'no' or 'unknown', once a person was asked
   The words of the form are not kept here. They stay in the interview (form/record.js). There is no screen here. */
import { dayOf, dayWords, daysBetween, hourWords, isTime, nowHere } from '../engine/calendar.mjs';

export const SAID = { urgent: 'Order, notice or deadline', next: 'Next event', arrest: 'Arrest' };
/* The same where no full date is known. */
const BARE = {
  urgent: 'An order, a notice or a deadline without a full date',
  next: 'A next event without a full date',
};
export const whenWords = at => (isTime(at) ? `${dayWords(dayOf(at))}, ${hourWords(at)}` : dayWords(at));
/* A person compared it with the paper: the date is right, or the paper names none. */
export const isSure = r => r.answer === (r.at ? 'yes' : 'no');
/* The date of the form is wrong, or the paper has one that the form does not name, and nobody has entered it yet. */
export const lacks = r => r.answer === (r.at ? 'no' : 'yes');
const daysTo = (r, now) => daysBetween(dayOf(now), dayOf(r.at)),
  isNear = (r, now) => !!r.at && !lacks(r) && [0, 1].includes(daysTo(r, now)),
  /* What nobody was asked about yet stands first. After an answer it waits with what comes next. */
  presses = (r, now) => isNear(r, now) || !r.answer;
/* In the order of their days, those without one first. An arrest is over, so it comes after what can still be due. Once the case has an arrest, nothing is left to ask about it. */
export function remindersIn(c) {
  const arrested = (c.events || []).some(e => e.kind === 'arrest' && e.at),
    place = r => (r.from === 'arrest' ? '~' : '') + r.at;
  return (c.reminders || [])
    .filter(r => r.from !== 'arrest' || !arrested)
    .sort((a, b) => (place(a) < place(b) ? -1 : place(a) > place(b) ? 1 : 0));
}
/* The one row that stands for all of them, or nothing. now: whether it belongs above the figures. open: how many are still to check, for the mark beside the title. */
export function reminderRow(c, now = nowHere()) {
  const all = remindersIn(c);
  if (!all.length) return null;
  const open = all.filter(r => !isSure(r)),
    above = all.some(r => presses(r, now)),
    /* The one that the row names: the next day to come, whatever was answered. Without one, the first that is still to check, an arrest last. */
    first = all.find(r => r.from !== 'arrest' && r.at && !lacks(r) && daysTo(r, now) >= 0) || open[0] || all[0],
    day = { 0: 'today, ', 1: 'tomorrow, ' }[first.at && daysTo(first, now)] || '',
    name = lacks(first)
      ? `${SAID[first.from]}: the date on the paper is not entered`
      : first.at
      ? `${SAID[first.from]}: ${day}${whenWords(first.at)}`
      : BARE[first.from];
  return {
    now: above,
    open: open.length,
    /* “4:20 p.m.” has its period. */
    text: `${name.replace(/\.?$/, '.')}${
      !open.length
        ? first.at && daysTo(first, now) < 0
          ? ' The day has passed. Remove it when nothing is left to do.'
          : ' The app sets no alarm.'
        : isSure(first)
        ? ' Confirmed.'
        : /* Above the figures the row is as short as it can be. */
        above
        ? ''
        : ` Check ${open.length > 1 ? 'each' : 'it'} against its paper.`
    }`,
  };
}
/* Changes a copy of the case. list: the entries as the sheet leaves them (screens/Reminders.jsx). There an entry can have two marks more. right: the date that stands on the paper. off: it comes off the list.
   An arrest with its day confirmed becomes an event of the case and starts its deadlines. The event keeps the id of the entry, so two windows that confirm it add one arrest. The list stays when its last entry goes, so that another window can tell what was taken out (merge.js). */
export function keepReminders(c, list) {
  const left = new Map(
    list.map(({ right, off, ...r }) => [r.id, { off, r: right ? { ...r, at: right, answer: 'yes' } : r }]),
  );
  c.reminders = (c.reminders || []).flatMap(was => {
    const { off, r } = left.get(was.id) || { r: was };
    if (off) return [];
    if (r.from !== 'arrest' || !isSure(r)) return [r];
    c.events = [...(c.events || []).filter(e => e.id !== r.id), { id: r.id, kind: 'arrest', at: r.at }];
    return [];
  });
}
/* For the preview of a report. */
export function notInFile(c) {
  const n = remindersIn(c).filter(r => !isSure(r)).length;
  return (
    n > 0 &&
    (n > 1
      ? `${n} dates from the interview are not confirmed. They are on Case and not in this file.`
      : 'One date from the interview is not confirmed. It is on Case and not in this file.')
  );
}
