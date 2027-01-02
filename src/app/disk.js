/* What the device keeps, and how several windows of one browser share it. There is no screen here.
   Every change goes through one step: read what is stored now, put this window's changes into it (merge.js), write it, and read it again. Where the browser has navigator.locks, one window at a time takes that step. The step itself never waits in a browser, so without the lock no other code of this page runs in the middle of it either.
   Browsers do not promise that a second window sees a write at once. So a stored case says which writes of which windows are in it (“seen”). A window that finds a version without its own last write puts that write in again.

   In the store, each under “colloquy2.” in a browser:
     cases     every case that was kept
     current   the one that was open last, whole, as earlier versions wrote it
     place     the screen that was open, without the search
     recents   charges looked up in an earlier version. New ones are not written here
     settings  how the app looks
     gone      { n, ids }: how often everything was erased, and the IDs of cases taken out since. It stops another window from writing them back
     unread    a list that could not be read, set aside instead of written over
   The public web version also keeps “looked”: the day of the last look for a newer copy that worked (update.js). It says nothing about a case, so an erase leaves it, like the settings. */
import { canon, mergeCase, same } from './merge.js';

export const DATA = ['current', 'cases', 'recents', 'place', 'unread'],
  ALL = [...DATA, 'settings', 'gone'];
const ORDER = ['gone', 'unread', 'cases', 'current', 'settings', 'place', 'recents'];
const json = raw => {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
};
const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
/* The place and the search of this page only: two windows that were opened from one another start with the same session store. */
export const newWindow = () => {
  const n = new Uint32Array(2);
  globalThis.crypto?.getRandomValues?.(n);
  return 'w' + (n[0] || Date.now()).toString(36) + (n[1] || Math.floor(Math.random() * 1e9)).toString(36);
};

/* store: { sync, get(key), set(key, text), del(key) }. fits: whether an entry is a case. norm: a stored case as this version of the app would write it.
   lock(fn) runs fn while no other window is in its own step. */
export function openDisk({ store, lock, me, fits, norm = x => x }) {
  /* What this window knows of each kept case. base: the stored version it last read or wrote. n: its own last write. log: the version that stood there before each write. done: its writes up to here are in the base again. saw: the writes that are in this window's version. */
  const lines = new Map(),
    cache = new Map();
  /* n: the erases this window has acted on. told: the highest number it was told of. */
  let n = 0,
    told = 0;
  const fresh = base => ({ base, n: 0, done: 0, log: [], saw: (base && base.seen) || [] });
  const line = id => {
    if (!lines.has(id)) lines.set(id, fresh(null));
    return lines.get(id);
  };
  const sawOf = (t, w = me) => (((t && t.seen) || []).find(x => x[0] === w) || [])[1] || 0,
    behind = (l, t) => Math.max(sawOf(t), l.done) < l.n,
    /* What the stored version and this window's grew out of. */
    rootOf = (l, t) => {
      const k = Math.max(sawOf(t), l.done);
      if (k >= l.n) return l.base;
      const x = l.log.find(y => y[0] === k + 1);
      return x ? x[1] : l.base;
    },
    /* The writes that are in the version which comes out: those of the stored one, and those that came into this window's version after the two parted. */
    joined = (l, t) => {
      const root = rootOf(l, t),
        more = l.saw.filter(([w, k]) => k > sawOf(root, w) && k > sawOf(t, w));
      return [...(t.seen || []).filter(x => !more.some(y => y[0] === x[0])), ...more];
    };
  const normal = x => {
    const text = JSON.stringify(x),
      old = cache.get(x.id);
    if (old && old.text === text) return old.now;
    const now = norm(x);
    cache.set(x.id, { text, now });
    return now;
  };
  /* A case from before there were IDs gets one from its own content, so every window gives it the same. */
  const named = x => (typeof x.id === 'string' && x.id ? x : { ...x, id: 'old' + hash(canon(x)) });
  /* The number that an erase left, in the text of “gone”. */
  const count = text => {
    const x = json(text);
    return (isObj(x) && +x.n) || 0;
  };
  /* raw: { key: text or null } → what it says. An erase that this window knows of counts too: a window that had not heard of it can have written over the number. */
  function read(raw) {
    const gone = json(raw.gone),
      list = json(raw.cases),
      cur = json(raw.current),
      era = Math.max(count(raw.gone), n, told),
      out = {
        n: era,
        mark: count(raw.gone),
        ids: (isObj(gone) && Array.isArray(gone.ids) && gone.ids) || [],
        entries: new Map(),
        cases: new Map(),
        other: [],
        /* Written back by a window that had not heard of the erase. */
        old: 0,
        open: null,
        /* The list lacks the case in “current”, or has an older version of it. An earlier version of the app kept a case without a label there and nowhere else. */
        alone: false,
        damaged: list === undefined || (raw.cases && !Array.isArray(list)) ? raw.cases : null,
        settings: isObj(json(raw.settings)) ? json(raw.settings) : null,
        place: null,
        /* The screen of a window that had not heard of the erase. */
        stale: false,
        recents: Array.isArray(json(raw.recents)) ? json(raw.recents) : [],
      };
    const at = json(raw.place);
    if (isObj(at) && (at.era || 0) >= era) out.place = at;
    else out.stale = !!raw.place;
    const put = x => {
      /* A case without a number was written by an earlier version of the app, so before any erase. */
      if ((x.era || 0) < era) return void out.old++;
      const had = out.entries.get(x.id);
      /* The same case in both places: the later version. */
      if (
        had &&
        ((had.rev || 0) > (x.rev || 0) || ((had.rev || 0) === (x.rev || 0) && (had.updated || 0) > (x.updated || 0)))
      )
        return;
      out.entries.set(x.id, x);
    };
    for (const x of Array.isArray(list) ? list : []) fits(x) ? put(named(x)) : out.other.push(x);
    if (fits(cur)) {
      const x = named(cur),
        had = out.entries.get(x.id);
      put(x);
      if (out.entries.has(x.id)) out.open = x.id;
      out.alone = out.entries.get(x.id) === x && !(had && JSON.stringify(had) === JSON.stringify(x));
    }
    for (const [id, x] of out.entries) out.cases.set(id, normal(x));
    return out;
  }
  /* What the store should hold after this window's changes. jobs:
       put     Map of ID to the case as this window has it
       drop    IDs of cases to take out
       open    the ID of the case on the screen, if it is a kept one
       settings, place
       recents null: the list of an earlier version goes
       finish  adds what a stored case says about its figures */
  function plan(raw, { put = new Map(), drop = [], open = null, settings = null, place, recents, finish = x => x }) {
    const held = read(raw),
      list = new Map(held.entries),
      added = [],
      got = new Map(),
      lost = [],
      moved = [],
      went = [];
    let ids = held.ids;
    for (const [id, mine] of put) {
      const l = line(id),
        t = held.cases.get(id);
      if (!t && l.base && (held.n > n || ids.includes(id))) {
        lost.push(id);
        continue;
      }
      const v = finish({
        ...(t ? mergeCase(rootOf(l, t), mine, t, me).value : mine),
        rev: Math.max((t && t.rev) || 0, (l.base && l.base.rev) || 0) + 1,
        by: me,
        era: held.n,
        seen: [...(t ? joined(l, t) : l.saw).filter(x => x[0] !== me), [me, l.n + 1]].slice(-20),
      });
      got.set(id, { v, t: t || null });
      if (!list.has(id)) added.push(id);
      list.set(id, v);
      if (ids.includes(id)) ids = ids.filter(x => x !== id);
    }

    for (const id of drop) {
      const l = lines.get(id),
        t = held.cases.get(id);
      /* Another window changed it after this one last looked. It is shown first. */
      if (t && l && l.base && !same(t, l.base)) {
        moved.push(id);
        continue;
      }
      if (list.delete(id)) ids = [...ids.filter(x => x !== id), id].slice(-60);
      went.push(id);
    }
    /* What another window took out is told in this step too, whatever the step is about. Afterwards that erase is no news to this window any more, and the case would look like one that has to be written again. */
    for (const [id, l] of lines)
      if (l.base && !put.has(id) && !drop.includes(id) && !held.cases.has(id) && (held.n > n || held.ids.includes(id)))
        lost.push(id);
    const next = {},
      say = (k, v) => {
        const text = v === null ? null : JSON.stringify(v);
        if (text !== raw[k]) next[k] = text;
      };
    const now = open && list.has(open) ? open : held.open && list.has(held.open) ? held.open : null,
      /* What has to stand elsewhere before a key is written over: a list that could not be read, and a case that only “current” has. */
      first = {};
    if (ids !== held.ids || held.n > count(raw.gone)) say('gone', { n: held.n, ids });
    if (held.damaged && !raw.unread) {
      next.unread = held.damaged;
      first.cases = 'unread';
    }
    if (put.size || drop.length || held.old || (held.alone && now !== held.open)) {
      const l = [...added.map(id => list.get(id)), ...[...list].filter(([id]) => !added.includes(id)).map(x => x[1])];
      say('cases', l.length || held.other.length ? [...l, ...held.other] : null);
    }
    if (held.alone && now !== held.open && list.has(held.open) && 'cases' in next) first.current = 'cases';
    if (now ? got.has(now) || now !== held.open || held.old : raw.current && (drop.length || held.old))
      say('current', now ? list.get(now) : null);
    if (settings) say('settings', { ...held.settings, ...settings });
    /* The screen of a case that is gone is not written down. */
    if (place !== undefined && !(open && !list.has(open))) say('place', place && { ...place, era: held.n });
    else if (held.stale) say('place', null);
    if (recents === null) say('recents', null);
    return { held, next, first, got, lost, moved, drop: went };
  }
  const order = next => ORDER.filter(k => k in next);
  /* What was written and is not there. */
  function result(p, after, failed) {
    const bad = order(p.next).filter(k => (after[k] ?? null) !== p.next[k]),
      stored = bad.length ? read(after) : null,
      safe = id => !bad.length || (stored.cases.get(id)?.rev || 0) >= p.got.get(id).v.rev;
    for (const [id, { v, t }] of p.got) {
      if (!safe(id)) continue;
      const l = line(id);
      if (t && behind(l, t)) l.done = l.n;
      l.n++;
      l.log = [...l.log, [l.n, t]].slice(-8);
      l.base = normal(v);
      l.saw = v.seen;
    }
    const kept = [...p.got.keys()].filter(safe),
      out = !bad.includes('gone') && !bad.includes('cases') && !bad.includes('current');
    for (const id of [...p.lost, ...(out ? p.drop : [])]) lines.delete(id);
    const erased = p.held.n > n;
    n = p.held.n;
    return {
      ok: kept.length === p.got.size && !bad.includes('gone') && (out || !p.drop.length),
      full: failed.some(e => /quota/i.test(e?.name || '') || e?.code === 22),
      bad,
      got: new Map(kept.map(id => [id, p.got.get(id).v])),
      lost: p.lost,
      moved: p.moved,
      erased,
    };
  }
  const fast = fn => {
    const raw = Object.fromEntries(ALL.map(k => [k, store.get(k)])),
      p = plan(raw, fn()),
      failed = [];
    for (const k of order(p.next))
      try {
        const before = p.first[k];
        if (before && (store.get(before) ?? null) !== p.next[before]) continue;
        p.next[k] === null ? store.del(k) : store.set(k, p.next[k]);
      } catch (e) {
        failed.push(e);
        if (k === 'gone') break;
      }
    return result(
      p,
      Object.fromEntries(
        order(p.next)
          .concat('cases', 'current', 'gone')
          .map(k => [k, store.get(k)]),
      ),
      failed,
    );
  };
  const slow = async fn => {
    const all = async keys =>
        Object.fromEntries(await Promise.all(keys.map(async k => [k, (await store.get(k)) ?? null]))),
      p = plan(await all(ALL), fn()),
      failed = [];
    for (const k of order(p.next))
      try {
        const before = p.first[k];
        if (before && ((await store.get(before)) ?? null) !== p.next[before]) continue;
        await (p.next[k] === null ? store.del(k) : store.set(k, p.next[k]));
      } catch (e) {
        failed.push(e);
        if (k === 'gone') break;
      }
    return result(p, await all([...new Set([...order(p.next), 'cases', 'current', 'gone'])]), failed);
  };
  const lost = e => ({ ok: false, off: true, full: false, bad: [], got: new Map(), lost: [], moved: [], error: e });
  return {
    has: id => lines.has(id),
    baseOf: id => lines.get(id)?.base || null,
    /* A case of this window that is to be kept from now on. */
    begin: id => void line(id),
    end: id => void lines.delete(id),
    /* A case that was being saved when the page went away. */
    resume(id, base, era) {
      lines.set(id, fresh(base));
      n = Math.min(n, era);
    },
    era: () => n,
    /* The text of “gone” as another window wrote it. This window may already have written over it. */
    heard: text => void (told = Math.max(told, count(text))),
    /* An erase whose number is no longer in the store, or cases from before it that are there again. */
    undone: held => held.old > 0 || held.stale || held.n > held.mark,
    async look() {
      try {
        const raw = {};
        for (const k of ALL) raw[k] = (await store.get(k)) ?? null;
        const held = read(raw);
        n = held.n;
        for (const [id, t] of held.cases) lines.set(id, fresh(t));
        return held;
      } catch {
        return null;
      }
    },
    /* jobs is asked for once the step begins, so it holds the last tap. */
    commit: jobs =>
      lock(() => {
        try {
          return store.sync ? fast(jobs) : slow(jobs).catch(lost);
        } catch (e) {
          return lost(e);
        }
      }),
    /* While the page goes away there is no time to wait for the lock. */
    now(jobs) {
      if (!store.sync) return void slow(jobs).catch(() => {});
      try {
        return fast(jobs);
      } catch (e) {
        return lost(e);
      }
    },
    /* Another window wrote. mine(id): the case as this window has it.
       → got: what this window has now. again: cases to write once more. lost: cases that were erased there. */
    take(mine) {
      const held = read(Object.fromEntries(ALL.map(k => [k, store.get(k)]))),
        got = new Map(),
        again = [],
        lost = [];
      for (const [id, l] of [...lines]) {
        const t = held.cases.get(id);
        if (!t) {
          if (!l.base) continue;
          if (held.n > n || held.ids.includes(id)) {
            lost.push(id);
            lines.delete(id);
          } else again.push(id);
          continue;
        }
        if (same(t, l.base)) continue;
        const late = behind(l, t),
          { value } = mergeCase(rootOf(l, t), mine(id), t, me);
        /* What is new in it came from there, and a choice between two values says so. */
        value.by = t.by;
        l.saw = joined(l, t);
        got.set(id, value);
        if (late || !same(content(value), content(t))) again.push(id);
        if (late) l.done = l.n;
        l.base = t;
      }
      for (const [id, t] of held.cases)
        if (!lines.has(id)) {
          lines.set(id, fresh(t));
          got.set(id, t);
        }
      const erased = held.n > n;
      n = held.n;
      return { held, got, again, lost, erased };
    },
    /* Takes everything out, reads the store again, and says which keys are still there. Each is tried a second time by writing it empty first. */
    erase: () =>
      lock(async () => {
        const left = [],
          /* A key that cannot be read counts as one that is still there. */
          there = async k => {
            try {
              return (await store.get(k)) ?? null;
            } catch {
              return undefined;
            }
          },
          mark = JSON.stringify({ n: Math.max(n, told, count(await there('gone'))) + 1, ids: [] }),
          tell = async () => {
            try {
              await store.set('gone', mark);
            } catch {
              /* it is read again next */
            }
            return (await there('gone')) === mark;
          };
        let safe = await tell();
        for (const k of DATA) {
          for (const how of [() => store.del(k), () => store.set(k, ''), () => store.del(k)]) {
            try {
              await how();
            } catch {
              /* it is read again next */
            }
            if ((await there(k)) === null) break;
          }
          if ((await there(k)) !== null) left.push(k);
        }
        if (!safe) safe = await tell();
        if (safe) n = count(mark);
        /* What is left belongs to the time before the erase, and no window reads it any more. */
        if (safe || !left.length) lines.clear();
        return { left, told: safe };
      }).catch(() => ({ left: [...DATA], told: false })),
    /* A moment later: what stands there again, because another window had not heard of the erase. */
    async back() {
      const raw = {},
        /* An entry that cannot be read counts as one that is still there, and the others are judged on their own. Without the number of the erase none of them can be. */
        unseen = [];
      for (const k of ALL)
        try {
          raw[k] = (await store.get(k)) ?? null;
        } catch (e) {
          if (k === 'gone') throw e;
          raw[k] = null;
          unseen.push(k);
        }
      const held = read(raw);
      return DATA.filter(
        k =>
          unseen.includes(k) ||
          (raw[k] !== null &&
            !(k === 'current' || k === 'cases'
              ? !held.old &&
                !held.damaged &&
                !held.other.length &&
                [...held.entries.values()].every(x => x.era === held.n)
              : k === 'place' && !held.stale)),
      );
    },
  };
}
const content = ({ rev, seen, by, era, side, page, updated, law, shown, ...x }) => x;
function hash(t) {
  let a = 5381;
  for (let i = 0; i < t.length; i++) a = (Math.imul(a, 33) ^ t.charCodeAt(i)) >>> 0;
  return a.toString(36) + t.length.toString(36);
}
