/* Several windows of one browser over one store in memory, for the storage tests of items 8 and 20. A window that is held sees its own writes and nothing newer from the others, as a second process of a browser may for a moment. */
import { number } from '../../src/app/counts.js';
import { server } from '../setup.mjs';
export const Merge = await server.ssrLoadModule('/src/app/merge.js'),
  Disk = await server.ssrLoadModule('/src/app/disk.js');

export const count = (uid, o = {}) => ({
    uid,
    spec: { offense: 1 },
    line: 'line ' + uid,
    facts: { dw: 'none', school: false },
    own: null,
    ...o,
  }),
  base = (o = {}) => ({
    id: 'demo',
    label: '',
    prs: '2',
    prsBasis: '',
    charges: [count('a1', { n: 1 }), count('a2', { n: 2 })],
    offer: null,
    profile: {},
    dates: { offense: '', hearing: '', sentencing: '' },
    history: { violent: '', list: [], notice: {} },
    plea: { forum: '', charged: { terms: '', kind: '', rev: 1 }, offer: { terms: '', rev: 0 } },
    checks: {},
    past: [],
    events: [],
    was: [],
    ...o,
  }),
  /* As the app does it: every change numbers the counts again where that is due. */
  change = (c, fn) => {
    const x = structuredClone(c);
    fn(x);
    return number(x, c);
  };

export function browser(log = () => {}) {
  const disk = new Map(),
    windows = [];
  const open = me => {
    let held = null;
    const store = {
        sync: true,
        /* full: a key that cannot be written, or '*'. stuck: a key that cannot be taken out. */
        full: null,
        stuck: null,
        get: k => (held || disk).get(k) ?? null,
        set(k, v) {
          if (store.full === k || store.full === '*')
            throw Object.assign(new Error('full'), { name: 'QuotaExceededError' });
          if (store.stuck === k) return;
          disk.set(k, v);
          held?.set(k, v);
        },
        del(k) {
          if (store.stuck === k) return;
          disk.delete(k);
          held?.delete(k);
        },
      },
      d = Disk.openDisk({ store, lock: async fn => fn(), me, fits: c => !!c && Array.isArray(c.charges) }),
      w = {
        me,
        store,
        disk: d,
        cases: new Map(),
        dirty: new Set(),
        lost: [],
        /* The ID of the case on the screen. Left out, it is the first one of the list. */
        open: undefined,
        hold: () => (held = new Map(disk)),
        free: () => (held = null),
        async boot() {
          const h = await d.look();
          w.cases = new Map([...h.cases].map(([id, c]) => [id, structuredClone(c)]));
        },
        edit(id, fn) {
          w.cases.set(id, change(w.cases.get(id), fn));
          w.dirty.add(id);
        },
        keep(c) {
          d.begin(c.id);
          w.cases.set(c.id, c);
          w.dirty.add(c.id);
        },
        async save(drop = []) {
          const r = await d.commit(() => ({
            put: new Map([...w.dirty].map(id => [id, w.cases.get(id)])),
            drop,
            open: w.open === undefined ? [...w.cases.keys()][0] : w.open,
          }));
          for (const [id, v] of r.got) {
            w.cases.set(id, structuredClone(v));
            w.dirty.delete(id);
          }
          /* As in the app: a case with a change that was not saved yet stays in its window. */
          for (const id of r.lost) {
            w.lost.push(id);
            if (!w.dirty.delete(id)) w.cases.delete(id);
          }
          log(me, 'save', r);
          return r;
        },
        take() {
          const r = d.take(id => w.cases.get(id));
          for (const [id, v] of r.got) w.cases.set(id, structuredClone(v));
          for (const id of r.again) w.dirty.add(id);
          for (const id of r.lost) {
            w.lost.push(id);
            w.dirty.delete(id);
            w.cases.delete(id);
          }
          log(me, 'take', r);
          return r;
        },
      };
    windows.push(w);
    return w;
  };
  const list = () => JSON.parse(disk.get('cases') || '[]');
  /* Everybody hears of everything, and writes what is still to be written, until nothing changes. */
  const calm = async () => {
    for (let i = 0; i < 12; i++) {
      let busy = false;
      for (const w of windows) {
        w.free();
        if (w.take().got.size) busy = true;
        if (w.dirty.size) {
          busy = true;
          await w.save();
        }
      }
      if (!busy) return;
    }
    throw new Error('the windows never came to rest');
  };
  return { disk, open, list, calm };
}
export const start = async (names = ['A', 'B'], c = base(), log) => {
  const b = browser(log);
  b.disk.set('cases', JSON.stringify([c]));
  const w = [];
  for (const n of names) {
    w.push(b.open(n));
    await w.at(-1).boot();
  }
  return [b, ...w];
};
/* The same numbers each time, so a failure can be repeated. */
export const dice = seed => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
