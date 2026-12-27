/* Whether another copy of the app has been published. Only the public web version looks, at its own address, and it sends nothing about a case. The installed app and the single page never look, and say so.
   An answer tells which copy is published. It never tells that the law has not changed, and a look that failed is never taken for “no change.” */
import { useEffect, useState } from 'preact/hooks';
import { checked } from './data.js';
import { COPY_OPEN, shortDay, todayOf } from './currency.js';
import { release } from './versions.js';
import { device } from './platform.js';
import { dayWords, isDay } from '../engine/calendar.mjs';

export const LOOKS = typeof __UPDATES__ === 'boolean' && __UPDATES__,
  WAIT = 4000,
  AGAIN = 36e5;
/* state: checking | ok | newer | offline | timeout | server | never. at: when the last look ended. last: the day of the last look that worked. */
let now = { state: LOOKS ? 'checking' : 'never', at: 0, last: '' },
  busy = null;
const hear = new Set(),
  put = x => {
    now = { ...now, ...x };
    hear.forEach(f => f(now));
  };
/* The day of the last look that worked. It says nothing about a case, so it stays when the cases are erased. */
const recall = async () => {
    try {
      return (await device.get('looked')) || '';
    } catch {
      return '';
    }
  },
  note = async day => {
    try {
      await device.set('looked', day);
    } catch {
      /* the browser keeps nothing, and then the day is not named */
    }
  };
/* What an answer means. answer: { status, body } or { error: 'timeout' | 'offline' }. */
export function verdict({ status = 0, body = null, error = '' }, own = release.all) {
  if (error) return error;
  if (status !== 200) return 'server';
  return !body || typeof body.release !== 'string' || !body.release ? 'server' : body.release === own ? 'ok' : 'newer';
}
async function ask() {
  if (navigator.onLine === false) return { error: 'offline' };
  const stop = new AbortController();
  let late = false;
  const timer = setTimeout(() => {
    late = true;
    stop.abort();
  }, WAIT);
  try {
    const r = await fetch('./version.json', { cache: 'no-store', signal: stop.signal });
    return { status: r.status, body: r.ok ? await r.json().catch(() => (late ? Promise.reject() : null)) : null };
  } catch {
    return { error: late ? 'timeout' : 'offline' };
  } finally {
    clearTimeout(timer);
  }
}
export function look() {
  if (!LOOKS) return Promise.resolve(now);
  return (busy ||= ask()
    .then(async a => {
      const state = verdict(a),
        worked = state === 'ok' || state === 'newer',
        day = todayOf();
      if (worked) note(day);
      put({ state, at: Date.now(), ...(worked && { last: day }) });
      return now;
    })
    .finally(() => (busy = null)));
}
/* At the start, when the connection comes back or goes, and when the app is taken up again after an hour. */
export async function watch() {
  if (!LOOKS) return;
  const last = await recall();
  if (isDay(last)) put({ last });
  addEventListener('online', look);
  addEventListener('offline', () => put({ state: 'offline', at: Date.now() }));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - now.at > AGAIN) look();
  });
  look();
}
export function useUpdate() {
  const [u, set] = useState(now);
  useEffect(() => {
    hear.add(set);
    set(now);
    return () => hear.delete(set);
  }, []);
  return u;
}

const WHY = {
  offline: 'There is no connection to the address of the app.',
  timeout: 'The server did not answer in time.',
  server: 'The server answered with a fault.',
};
/* What the last look adds to the statements about the age of the copy, or null. after: the words that stand behind a graver point in the one line at the top. */
export function updateNotice(u = now) {
  const failed = d => `Updates could not be checked. This copy was checked on ${d}.`,
    newer = 'A newer copy has been published. Load it before you rely on this one.';
  if (WHY[u.state])
    return {
      id: u.state,
      tone: 'stop',
      short: failed(shortDay(checked)),
      after: 'Updates could not be checked.',
      text: `${failed(dayWords(checked))} ${WHY[u.state]}${
        u.last ? ` The last look that worked was on ${dayWords(u.last)}.` : ''
      } ${COPY_OPEN}`,
    };
  return u.state === 'newer'
    ? { id: 'newer', tone: 'stop', short: newer, after: 'A newer copy is out.', text: newer }
    : null;
}
/* Behind that line, for a copy that never looks. */
export const neverLooks = (u = now) => (u.state === 'never' ? 'No update check.' : '');
/* The same for a copy that is well, or that never looks. */
export const updateWords = u =>
  u.state === 'never'
    ? 'This copy does not look for a newer one by itself.'
    : u.state === 'checking'
    ? 'Looking for a newer copy.'
    : u.state === 'ok'
    ? 'The published copy is this one. That says nothing about changes in the law.'
    : '';
