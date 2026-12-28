/* Where the reader's files come from. In the app for phones they lie in the app itself. The web version gets them from its own address when a reader is first used, about 119 MB, compares each one with reader/lock.json, and keeps them in this browser, so the next time works with no signal too.
   They hold nothing about a case. They stand under the id of their set, so a set that has changed is never mixed with an older one. */
import lock from '../../reader/lock.json';
import { WEB } from './web.mjs';

/* The service worker keeps this store when a new version of the app arrives (web/sw.js). */
export const STORE = `colloquy2-${'reader-' + lock.id}`;
export const LIST = lock.files.map(f => f.name),
  SIZE = lock.files.reduce((n, f) => n + f.size, 0);
/* page: the address of the app. */
export const folder = page => new URL(WEB ? `reader/${lock.id}/` : 'reader/', page).href;
const facts = new Map(lock.files.map(f => [f.name, f])),
  missing = code => Object.assign(new Error(code), { code }),
  hash = async b =>
    [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(n => n.toString(16).padStart(2, '0')).join('');
const store = async () => {
  try {
    return await caches.open(STORE);
  } catch {
    return null; // the browser keeps nothing here, and then the files come over again the next time
  }
};
/* Whether every file named is in this browser already. */
export async function here(names = LIST) {
  if (!WEB) return true;
  try {
    const kept = await caches.open(STORE),
      at = folder(document.baseURI),
      l = new Set((await kept.keys()).map(r => r.url));
    return names.every(n => l.has(at + n));
  } catch {
    return false;
  }
}
/* names: every file that will be asked for. tell({ got, all, kept }): how much of what had to come over is here, and whether this browser could keep it.
   → get(name), the same for every start of the thread, so a second start waits for what is still on its way and asks only for what failed. get.start(), get.done() and get.fail() say how a start goes. After a failure nothing is told until the next one. */
export function source(base, names, tell = () => {}) {
  const came = new Map(),
    /* What is on its way. */
    runs = new Map();
  let wanted = null,
    list = [],
    told = 0,
    room = true,
    mute = false;
  const size = n => facts.get(n).size,
    count = kept =>
      (wanted ||= (async () => {
        const l = new Set(((await kept?.keys()) || []).map(r => r.url));
        list = names.filter(n => !l.has(base + n));
      })());
  const say = last => {
    const now = Date.now();
    if (mute || !list.length || (!last && now - told < 120)) return;
    told = now;
    tell({
      got: list.reduce((n, f) => n + (came.get(f) || 0), 0),
      all: list.reduce((n, f) => n + size(f), 0),
      kept: room,
    });
  };
  /* Several files come over side by side. Each has its own count, so one that breaks off takes nothing from the others. */
  const put = (name, n) => {
    came.set(name, n);
    say(n === size(name));
  };
  async function body(r, name) {
    const out = new Uint8Array(size(name)),
      from = r.body.getReader();
    let at = 0;
    for (;;) {
      const { done, value } = await from.read();
      if (done) break;
      if (at + value.length > out.length) throw missing('files');
      out.set(value, at);
      at += value.length;
      /* The last byte counts once the file is compared and kept. */
      put(name, Math.min(at, out.length - 1));
    }
    if (at !== out.length) throw missing('load');
    return out;
  }
  async function overTheNet(name) {
    const { sha256 } = facts.get(name),
      url = base + name,
      kept = await store(),
      old = await kept?.match(url);
    if (old) {
      const b = new Uint8Array(await old.arrayBuffer());
      if (b.length === size(name) && (await hash(b)) === sha256) {
        /* Another window can have brought it since the count. */
        put(name, b.length);
        return b;
      }
      await kept.delete(url);
    }
    await count(kept);
    if (!list.includes(name)) list.push(name);
    say();
    /* The second time past everything the browser has kept by itself. */
    for (const cache of ['default', 'reload']) {
      let r, b;
      try {
        r = await fetch(url, { cache });
        if (r.ok) b = await body(r, name);
      } catch (e) {
        put(name, 0);
        if (cache === 'reload') throw e.code === 'files' ? e : missing('load');
        continue;
      }
      if (b && (await hash(b)) === sha256) {
        try {
          await kept.put(url, new Response(b, { headers: { 'content-type': r.headers.get('content-type') || '' } }));
        } catch {
          room = false; // this time it works all the same
        }
        put(name, b.length);
        return b;
      }
      put(name, 0);
      if (r.status >= 500 || r.status === 429) throw missing('load');
    }
    throw missing('files');
  }
  /* A scheme of the phone's own can answer a missing file with an empty page, so the sizes are compared. */
  async function fromTheApp(name) {
    const r = await fetch(base + name);
    if (!r.ok) throw missing('files');
    const b = new Uint8Array(await r.arrayBuffer());
    if (b.length !== facts.get(name).size) throw missing('files');
    return b;
  }
  if (!WEB) return Object.assign(fromTheApp, { start() {}, done() {}, fail() {} });
  const once = name => {
    if (!runs.has(name))
      runs.set(
        name,
        overTheNet(name).finally(() => runs.delete(name)),
      );
    return runs.get(name);
  };
  return Object.assign(once, {
    start: () => (mute = false),
    done() {
      list.forEach(n => came.set(n, size(n)));
      say(true);
    },
    fail: () => (mute = true),
  });
}
