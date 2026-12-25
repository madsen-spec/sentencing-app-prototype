/* Clock arithmetic for deadlines. The expected values were worked out on a calendar by hand, and then compared with the time zone data of Node, which the app does not use. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/engine/calendar.mjs';

test('72 hours are elapsed hours, through weekends, a new year and both clock changes', () => {
  for (const [from, to] of [
    ['2026-12-20T10:00', '2026-12-23T10:00'],
    ['2026-12-29T15:30', '2027-01-01T15:30'],
    ['2027-03-12T10:00', '2027-03-15T11:00'], // clocks go forward on March 14, 2027
    ['2027-11-05T10:00', '2027-11-08T09:00'], // clocks go back on November 7, 2027
    ['2026-12-20T00:00', '2026-12-23T00:00'],
    ['2028-02-27T08:15', '2028-03-01T08:15'], // a leap year
  ])
    assert.equal(C.plusHours(from, 72), to, from);
});
test('Pennsylvania time agrees with the time zone data, hour by hour for four years', () => {
  const f = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  let n = 0;
  for (let ms = Date.UTC(2026, 0, 1); ms < Date.UTC(2030, 0, 1); ms += 36e5) {
    const p = Object.fromEntries(f.formatToParts(ms).map(x => [x.type, x.value]));
    if (C.clock(ms) !== `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`) assert.fail(new Date(ms).toISOString());
    n++;
  }
  assert.equal(n, 35064);
});
test('days are counted on the calendar', () => {
  assert.equal(C.plusDays('2026-12-30', 3), '2027-01-02');
  assert.equal(C.plusDays('2027-03-01', -1), '2027-02-28');
  assert.equal(C.daysBetween('2027-03-03', '2027-05-02'), 60);
  assert.equal(C.isWeekend('2026-12-27'), true);
  assert.equal(C.isWeekend('2026-12-28'), false);
});
test('a day or an hour that does not exist is not a time', () => {
  for (const x of ['2027-02-29', '2026-13-01', '2026-1-1', '', undefined, 'today']) assert.equal(C.isDay(x), false, x);
  for (const x of ['2026-12-20T24:00', '2026-12-20T10:60', '2026-02-30T10:00', '2026-12-20', ''])
    assert.equal(C.isTime(x), false, x);
  assert.equal(C.isTime('2026-12-20T23:59'), true);
});
test('midnight is named by the day it ends', () => {
  assert.equal(C.timeWords('2026-12-23T00:00'), 'midnight at the end of Tuesday, December 22, 2026');
  assert.equal(C.timeWords('2026-12-23T10:00'), '10:00 a.m. on Wednesday, December 23, 2026');
  assert.equal(C.timeWords('2026-12-23T12:00'), 'noon on Wednesday, December 23, 2026');
  assert.equal(C.spanWords(51 * 36e5), '2 days 3 hours');
  assert.equal(C.spanWords(45 * 6e4), '45 minutes');
});
