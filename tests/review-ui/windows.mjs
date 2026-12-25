/* What the tests of items 8 and 20 share: two windows of one browser, barriers that the test controls, and copies of the app that are changed on their way to the window. No file is changed for any of it. */
import fs from 'node:fs';
import { dataPrint } from '../../src/engine/versions.mjs';
import { charge, demo, AGG } from './kit.mjs';

export const LABEL = '.case .field input[type=text]';
/* One charge, so that a tap on a score is one change and no sheet asks first. */
export const two = (o = {}) => demo({ label: '', prs: '2', charges: [charge('a1', AGG)], ...o });
export const rest = ms => new Promise(r => setTimeout(r, ms));
/* What the browser holds under one key, whatever window looks. */
export const stored = (p, key = 'current') => p.evaluate(k => JSON.parse(localStorage.getItem('colloquy2.' + k)), key);
/* Everything both stores of the browser hold, as text. */
export const all = p => p.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]));
export const words = async (p, s = 'body') =>
  (await p.locator(s).first().innerText()).replace(/[\u2060\u200b]/g, '').replace(/\u00a0/g, ' ');
export const until = async (p, fn, arg, ms = 6000) => {
  const end = Date.now() + ms;
  for (;;) {
    const got = await p.evaluate(fn, arg);
    if (got || Date.now() > end) return got;
    await rest(25);
  }
};
export const sheetGone = p => p.waitForSelector('.sheet', { state: 'detached' });
/* How many pixels of the last such element are out of view at the top and at the bottom: outside the window, or outside a part that scrolls. */
export const cut = (p, selector) =>
  p.evaluate(s => {
    const box = [...document.querySelectorAll(s)].at(-1),
      r = box.getBoundingClientRect();
    let top = 0,
      bottom = innerHeight;
    for (let x = box.parentElement; x; x = x.parentElement)
      if (/auto|scroll/.test(getComputedStyle(x).overflowY)) {
        const s = x.getBoundingClientRect();
        [top, bottom] = [Math.max(top, s.top), Math.min(bottom, s.bottom)];
      }
    return [Math.round(Math.max(0, top - r.top)), Math.round(Math.max(0, r.bottom - bottom))];
  }, selector);

/* ---- barriers ---- */
/* A window's own waits of a tenth of a second to a second, which is how long it waits before it saves, stand still until the test lets them go. Each window has its own.
   A save that was due before that, as after a turn to another page, is made first and is over when this returns. Otherwise it could take along what the test does next. */
export const hold = p =>
  p.evaluate(() => {
    const real = window.setTimeout,
      off = window.clearTimeout,
      held = new Map();
    let n = 1e9;
    window.setTimeout = (f, ms = 0, ...a) => {
      if (ms < 100 || ms > 1000) return real(f, ms, ...a);
      held.set(++n, () => f(...a));
      return n;
    };
    window.clearTimeout = id => void (held.delete(id) || off(id));
    window.__go = () => {
      const l = [...held.values()];
      held.clear();
      l.forEach(f => f());
      return l.length;
    };
    window.__free = () => {
      Object.assign(window, { setTimeout: real, clearTimeout: off });
      window.__go();
    };
    return new Promise(over => real(over, 1001)).then(
      () => navigator.locks && navigator.locks.request('colloquy2', () => {}),
    );
  });
export const go = p => p.evaluate(() => window.__go()),
  free = p => p.evaluate(() => window.__free());
/* A page of the same address that takes the lock the app writes under, and keeps it until the test says so. */
export async function locked(p, url) {
  const c = await p.context().newPage();
  await c.goto(url + '/none');
  await c.evaluate(
    () =>
      new Promise(ready => {
        navigator.locks.request('colloquy2', () => new Promise(off => ((window.__off = off), ready())));
      }),
  );
  return { off: () => c.evaluate(() => window.__off()), close: () => c.close() };
}
/* For a whole browser, before its windows open. Browsers do not promise that a window sees another one's write at once. Here a window can be told to go on seeing what stood there: its own writes show, and the news of others waits (__stale). Or it reads the store as it is and only the news waits (__deaf). noLock: a browser without navigator.locks. */
export const slowNews = (context, { noLock = false } = {}) =>
  context.addInitScript(without => {
    if (without) delete Navigator.prototype.locks;
    const get = Storage.prototype.getItem,
      set = Storage.prototype.setItem,
      del = Storage.prototype.removeItem;
    let old = null,
      deaf = false,
      news = [];
    const own = s => old && s === localStorage;
    Storage.prototype.getItem = function (k) {
      return own(this) ? old.get(k) ?? null : get.call(this, k);
    };
    Storage.prototype.setItem = function (k, v) {
      if (own(this)) old.set(k, String(v));
      return set.call(this, k, v);
    };
    Storage.prototype.removeItem = function (k) {
      if (own(this)) old.delete(k);
      return del.call(this, k);
    };
    addEventListener(
      'storage',
      e => {
        if (!old && !deaf) return;
        e.stopImmediatePropagation();
        news.push({ key: e.key, newValue: e.newValue });
      },
      true,
    );
    window.__stale = () => (old = new Map(Object.keys(localStorage).map(k => [k, get.call(localStorage, k)])));
    window.__deaf = () => (deaf = true);
    window.__catchUp = () => {
      const l = news;
      old = null;
      deaf = false;
      news = [];
      l.forEach(e => dispatchEvent(new StorageEvent('storage', e)));
      return l.length;
    };
  }, noLock);
/* A store that refuses to write or to take out some keys. what: 'setItem' or 'removeItem'. keys: a pattern. once the test calls lift(), it works again. */
export const refuse = (p, what, keys, { silent = false, at = 'localStorage' } = {}) =>
  p.evaluate(
    ([what, keys, silent, at]) => {
      const old = Storage.prototype[what],
        re = new RegExp(keys);
      Storage.prototype[what] = function (name, ...v) {
        if (this === window[at] && re.test(name)) {
          if (silent) return;
          throw what === 'setItem'
            ? new DOMException('The quota has been exceeded.', 'QuotaExceededError')
            : new DOMException('The operation is insecure.', 'SecurityError');
        }
        return old.call(this, name, ...v);
      };
      (window.__lift ||= []).push(() => (Storage.prototype[what] = old));
    },
    [what, keys, silent, at],
  );
export const lift = p =>
  p.evaluate(() =>
    (window.__lift || [])
      .splice(0)
      .reverse()
      .forEach(f => f()),
  );

/* ---- a later version of the app ---- */
const FIELD = { cite: 3, desc: 5, cls: 6, ogs: 7, pog: 8, removed: 16 };
/* The app as a later version would be, whose list has other lines. rows: { number of a line: { field: new value } }, or a function for a new line made from an old one. The answer to this window's request is changed on its way, with the print of the rules and the print of the list, or the app would take the two for files of different versions and calculate nothing (fit.js). */
export async function later(p, { rows = {}, more = [], print = 'a later version' } = {}) {
  const law = (await stored(p)).law;
  await p.route(/\/assets\/index-[^/]*\.js$/, async route => {
    const r = await route.fetch();
    let t = await r.text();
    const at = n => {
        const i = t.search(new RegExp('\\[' + n + ',["\'`](?:303a|unpub|new)')),
          end = t.indexOf(']', i) + 1;
        if (i < 0) throw new Error('line ' + n + ' is not in the built file');
        return [i, end, JSON.parse(t.slice(i, end).replace(/`/g, '"'))];
      },
      change = (row, o) => {
        for (const [k, v] of Object.entries(o)) row[FIELD[k]] = v;
        return row;
      };
    const last = t.lastIndexOf('],[2762,') + 2,
      add = more.map(([from, o], i) => {
        const row = change(at(from)[2], o);
        row[0] = 2763 + i;
        return JSON.stringify(row);
      });
    if (add.length) {
      const end = t.indexOf(']', last) + 1;
      t = t.slice(0, end) + ',' + add.join() + t.slice(end);
    }
    for (const [n, o] of Object.entries(rows)) {
      const [i, end, row] = at(n);
      t = t.slice(0, i) + JSON.stringify(change(row, o)) + t.slice(end);
    }
    const LIST = 'src/data/offenses.json',
      list = JSON.parse(fs.readFileSync(LIST, 'utf8')),
      was = dataPrint(list);
    list.rows.push(
      ...more.map(([from, o], i) => change([2763 + i, ...list.rows.find(x => x[0] === from).slice(1)], o)),
    );
    for (const [n, o] of Object.entries(rows))
      change(
        list.rows.find(x => x[0] === +n),
        o,
      );
    if (!t.includes(was)) throw new Error('the print of the list is not in the built file');
    t = t.replaceAll(was, dataPrint(list));
    const parts = t.split(law.engine);
    if (parts.length < 2) throw new Error('the print of the engine is not in the built file');
    await route.fulfill({ response: r, body: parts.join(print.padEnd(16, '.').slice(0, 16)) });
  });
}
