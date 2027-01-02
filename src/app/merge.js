/* Puts two versions of one case together. Both grew out of one earlier version, the base. What one of them changed stays changed. Where both changed the same thing in two ways nothing is chosen: the case keeps both values under “split” until a person takes one.
   There is no storage and no screen here. A field this file does not know is merged like any other, so it survives. */

import { number } from './counts.js';
import { bySheet } from './model.js';

const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x),
  /* Keys in one order. A field that is missing and one that is null are the same. */
  tidy = x =>
    Array.isArray(x)
      ? x.map(tidy)
      : isObj(x)
      ? Object.fromEntries(
          Object.keys(x)
            .sort()
            .filter(k => x[k] !== undefined && x[k] !== null)
            .map(k => [k, tidy(x[k])]),
        )
      : x ?? null;
export const canon = x => JSON.stringify(tidy(x));
export const same = (a, b) => a === b || canon(a) === canon(b);

/* These say which window wrote a version and what it had on its screen. They are never in conflict. */
export const WINDOW = ['side', 'page', 'updated', 'rev', 'seen', 'by', 'era', 'law', 'shown'];
/* Fields that mean something only together: a score with how it is known and what was looked up about its convictions, a line of the list with its record and with the line that was filed, and a date from the interview with the answer whether it is right. */
const TOGETHER = {
  case: [['prs', 'prsBasis', 'counts', 'prsSeen']],
  charge: [
    ['own', 'ownBy', 'ownWhy'],
    ['spec', 'line', 'rec', 'filed'],
  ],
  reminder: [['at', 'answer']],
};
const LISTS = ['charges', 'offer', 'was'],
  kindOf = path =>
    !path.length
      ? 'case'
      : path.length !== 2
      ? ''
      : LISTS.includes(path[0])
      ? 'charge'
      : path[0] === 'reminders'
      ? 'reminder'
      : '';
export const keyOf = x => (isObj(x) ? x.uid ?? x.id : undefined);
const keyed = l => l.every(x => typeof keyOf(x) === 'string') && new Set(l.map(keyOf)).size === l.length,
  pick = (x, keys) => Object.fromEntries(keys.filter(k => x[k] !== undefined).map(k => [k, x[k]]));
/* Two offers made at the same moment are copies of the same charges under other uids. */
const bare = l => l.map(({ uid, ...x }) => x);

/* → { value, open }: open is the number of values that wait for a choice. me: the window that merges. */
export function mergeCase(base, mine, theirs, me = '') {
  const clashes = [];
  const clash = (at, keys, m, t) => clashes.push({ at, keys, m, t });

  function val(b, m, t, path) {
    const last = path[path.length - 1];
    /* What a set of checks rested on: the newer record, and an older one rather than none. checks.js compares it with the merged case afterwards. */
    if (path[0] === 'checks' && last === 'sign') return [m, t].find(x => x && !same(x, b)) || m || t;
    if (same(m, t) || same(m, b)) return t;
    if (same(t, b)) return m;
    /* That the facts were checked is one record: the newer one. review.js compares it with the merged case afterwards. */
    if (path.length === 1 && last === 'factsChecked')
      return [m, t].filter(Boolean).sort((x, y) => (y.at || 0) - (x.at || 0))[0];
    /* The number of a count follows from the list, so it is worked out again below. */
    if (last === 'n' && LISTS.includes(path[0])) return t ?? m;
    /* What an earlier version of the app showed (saved.js) is one record, never a choice. The oldest is the one to look at. */
    if (path.length === 1 && last === 'before') return !m || !t ? m || t : (m.saved || 0) <= (t.saved || 0) ? m : t;
    /* Both sides revised the terms, so the terms that come out are newer than either. */
    if (last === 'rev' && typeof m === 'number' && typeof t === 'number') return Math.max(m, t) + 1;

    if (isObj(m) && isObj(t)) return obj(isObj(b) ? b : {}, m, t, path);
    if (Array.isArray(m) && Array.isArray(t)) {
      if (path.length === 1 && last === 'offer' && !Array.isArray(b)) {
        if (same(bare(m), bare(t))) return t;
      } else return list(Array.isArray(b) ? b : [], m, t, path);
    }
    clash(path.slice(0, -1), [last], { [last]: m }, { [last]: t });
    return t;
  }
  function obj(b, m, t, path) {
    const out = {},
      done = new Set(path.length ? [] : [...WINDOW, 'split']);
    for (const keys of TOGETHER[kindOf(path)] || []) {
      keys.forEach(k => done.add(k));
      const [x, y, z] = [b, m, t].map(v => pick(v, keys));
      if (!same(y, z) && !same(y, x) && !same(z, x)) clash(path, keys, y, z);
      Object.assign(out, !same(y, x) && same(z, x) ? y : z);
    }
    for (const k of new Set([...Object.keys(t), ...Object.keys(m)])) {
      if (done.has(k)) continue;
      const v = val(b[k], m[k], t[k], [...path, k]);
      if (v !== undefined) out[k] = v;
    }
    return out;
  }
  function list(b, m, t, path) {
    if (![b, m, t].every(keyed)) {
      /* Plain words, or entries with no name of their own: what either added is in, what either took out is out. */
      const has = l => new Set(l.map(canon)),
        [B, M, T] = [b, m, t].map(has),
        out = [
          ...t.filter(x => M.has(canon(x)) || !B.has(canon(x))),
          ...m.filter(x => !T.has(canon(x)) && !B.has(canon(x))),
        ];
      return path.length === 1 && path[0] === 'past' ? out.sort((x, y) => (x.at || 0) - (y.at || 0)).slice(-12) : out;
    }
    const at = l => new Map(l.map(x => [keyOf(x), x])),
      [B, M, T] = [b, m, t].map(at),
      out = [];
    for (const x of t) {
      const k = keyOf(x);
      if (M.has(k)) out.push(val(B.get(k), M.get(k), x, [...path, k]));
      else if (!B.has(k)) out.push(x);
      else if (!same(x, B.get(k))) {
        /* Taken out here, changed there. */
        clash(path, [k], {}, { [k]: x });
        out.push(x);
      }
    }
    m.forEach((x, i) => {
      const k = keyOf(x);
      if (T.has(k)) return;
      if (B.has(k)) {
        /* Taken out there, changed here. */
        if (!same(x, B.get(k))) clash(path, [k], { [k]: x }, {});
        return;
      }
      /* Added here: before the entry it stood in front of, and otherwise at the end. */
      const next = m.slice(i + 1).find(y => out.some(z => keyOf(z) === keyOf(y)));
      out.splice(next ? out.findIndex(z => keyOf(z) === keyOf(next)) : out.length, 0, x);
    });
    return out;
  }

  const value = obj(base || {}, mine, theirs, []);
  for (const k of WINDOW) if (mine[k] !== undefined) value[k] = mine[k];
  if (mine.updated || theirs.updated) value.updated = Math.max(mine.updated || 0, theirs.updated || 0);
  if (value.side === 'offer' && !value.offer) value.side = 'charged';
  /* The counts are copied first: the versions that were put together stay as they are. */
  for (const k of ['charges', 'offer']) if (Array.isArray(value[k])) value[k] = value[k].map(x => ({ ...x }));
  if (value.charges) number(value, theirs);
  /* The score sheet came from one window and a DUI charge from the other. The charge then has the score that the sheet gives it. Where one version already had both, the charge stays as it is. */
  const score = v => pick(v, ['prs', 'prsBasis', 'counts']);
  for (const k of ['charges', 'offer'])
    if (Array.isArray(value[k]))
      value[k] = value[k].map(x =>
        [mine, theirs].some(v => same(score(v), score(value)) && (v[k] || []).some(y => keyOf(y) === keyOf(x)))
          ? x
          : bySheet(value, x, /^75 Pa\.C\.S\. § 3802/.test((x.rec || {}).cite || '')),
      );
  const split = splits((base || {}).split, mine.split, theirs.split);
  for (const { at, keys, m, t } of clashes) {
    const id = [...at, keys[0]].join('/'),
      old = split.find(x => x.id === id),
      /* In the order they were stored: the version on the device came first. */
      two = [
        { by: theirs.by || '', at: theirs.updated || 0, was: t },
        { by: me, at: mine.updated || 0, was: m },
      ];
    if (old && !old.took) old.values = distinct([...old.values, ...two]);
    else {
      if (old) split.splice(split.indexOf(old), 1);
      const from = pathTo(base || {}, at),
        i = Array.isArray(from) ? from.findIndex(x => keyOf(x) === keys[0]) : -1;
      split.push({ id, at, keys, ...(i >= 0 && { place: i }), values: two });
    }
  }
  if (split.length) value.split = trim(split);
  else delete value.split;
  return { value, open: openSplits(value).length };
}
const distinct = l => l.filter((x, i) => l.findIndex(y => same(y.was, x.was)) === i),
  /* Settled ones stay for a while, so that a window which settles the same thing another way is noticed. */
  trim = l => {
    const old = l.filter(x => x.took);
    return l.filter(x => !x.took || old.indexOf(x) >= old.length - 12);
  };
function splits(b = [], m = [], t = []) {
  const at = l => new Map(l.map(x => [x.id, x])),
    [B, M, T] = [b, m, t].map(at),
    out = [];
  for (const id of new Set([...T.keys(), ...M.keys()])) {
    const x = M.get(id),
      y = T.get(id),
      z = B.get(id);
    if (!x || !y) {
      const one = x || y;
      if (!z || !same(one, z)) out.push(one);
    } else if (same(x, y) || same(x, z)) out.push(y);
    else if (same(y, z)) out.push(x);
    else if (x.took && y.took)
      /* Settled in two windows in two ways: it is open again, between the two choices. */
      out.push(same(x.took.was, y.took.was) ? y : { ...y, took: undefined, values: [y.took, x.took] });
    else out.push({ ...y, took: undefined, values: distinct([...y.values, ...x.values]) });
  }
  return out.map(({ took, ...x }) => structuredClone(took ? { ...x, took } : x));
}
const step = (o, k) => (Array.isArray(o) ? o.find(x => keyOf(x) === k) : o ? o[k] : undefined),
  pathTo = (c, at) => at.reduce(step, c);
/* What stands in the case now where the two values belong. A key of a list is the uid of an entry. */
export const inPlace = (c, x) => {
  const on = pathTo(c, x.at);
  if (Array.isArray(on)) {
    const one = step(on, x.keys[0]);
    return one ? { [x.keys[0]]: one } : {};
  }
  return on ? pick(on, x.keys) : {};
};
/* The values that wait for a choice. One whose charge has since been taken out waits for nothing. */
export const openSplits = c => (c.split || []).filter(x => !x.took && pathTo(c, x.at) !== undefined);
/* These change a copy of the case. */
export function settle(c, id, was, by = '', now = Date.now()) {
  const x = (c.split || []).find(k => k.id === id),
    on = x && pathTo(c, x.at),
    before = { charges: [...(c.charges || [])], offer: c.offer && [...c.offer] };
  if (!on) return;
  if (Array.isArray(on)) {
    const k = x.keys[0],
      i = on.findIndex(y => keyOf(y) === k);
    if (was[k] && i >= 0) on[i] = structuredClone(was[k]);
    else if (was[k]) on.splice(Math.min(x.place ?? on.length, on.length), 0, structuredClone(was[k]));
    else if (i >= 0) on.splice(i, 1);
  } else
    for (const k of x.keys) {
      if (was[k] === undefined) delete on[k];
      else on[k] = structuredClone(was[k]);
    }
  if (c.side === 'offer' && !c.offer) c.side = 'charged';
  if (c.charges) number(c, before);
  x.took = { by, at: now, was: structuredClone(was) };
}
/* Every version as a case of its own, with nothing left to choose. The first is the one the device had first. */
export function apart(c) {
  const wait = openSplits(c),
    n = Math.max(1, ...wait.map(x => x.values.length));
  return Array.from({ length: n }, (_, i) => {
    const one = structuredClone(c);
    for (const x of wait) settle(one, x.id, x.values[Math.min(i, x.values.length - 1)].was);
    delete one.split;
    return one;
  });
}
