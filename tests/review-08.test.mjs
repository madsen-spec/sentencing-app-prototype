/* Item 8 [D07, D16]. Saving from several windows, and saved cases that a later version opens. The storage tests use a store in memory whose windows can be made to see an older copy, so every order of reading and writing can be tried. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { M, server, done } from './setup.mjs';
import { Merge, base, browser, change, count, dice, start } from './review/windows.mjs';
import { apart as inCopy } from '../tools/apart.mjs';
/* Everything is loaded before the first test, because the copy of the app closes after the last one. */
const Saved = await server.ssrLoadModule('/src/app/saved.js');
test.after(done);
const { mergeCase, openSplits, settle, apart, inPlace, same } = Merge;

const both = (b, f, g) => mergeCase(b, change(b, f), change(b, g), 'me');

test('different fields: what each window changed stays', () => {
  const b = base();
  for (const [f, g] of [
    [x => (x.prs = '1'), x => (x.label = 'DEMO ONLY')],
    [x => (x.dates.offense = '2026-03-01'), x => (x.dates.hearing = '2026-04-01')],
    [x => (x.charges[0].facts.dw = 'used'), x => (x.charges[0].facts.school = true)],
    [x => (x.charges[0].own = '0'), x => (x.charges[1].own = '3')],
    [x => (x.profile.gun = true), x => (x.profile.noncitizen = true)],
    [x => (x.history.violent = 'some'), x => (x.history.notice.n1 = 'yes')],
    [x => (x.plea.charged.terms = 'No agreement.'), x => (x.plea.charged.kind = 'open')],
    [x => (x.checks.charged = { sign: { a: 1 }, marks: { k1: 'one' } }), x => (x.label = 'DEMO ONLY')],
  ])
    for (const [m, t] of [
      [f, g],
      [g, f],
    ]) {
      const { value, open } = both(b, m, t),
        want = change(b, x => {
          f(x);
          g(x);
        });
      assert.equal(open, 0);
      if (want.plea.charged.kind) want.plea.charged.rev = value.plea.charged.rev;
      assert.ok(same(value, want), f + ' and ' + g + '\n' + JSON.stringify(value));
    }
});
test('counts, events and convictions are joined by their own ID', () => {
  const b = base();
  let { value, open } = both(
    b,
    x => x.charges.push(count('mine')),
    x => x.charges.push(count('theirs')),
  );
  assert.deepEqual([value.charges.map(x => x.uid), open], [['a1', 'a2', 'theirs', 'mine'], 0]);
  /* Each window had called its new count charge 3. */
  assert.deepEqual(
    value.charges.map(x => x.n),
    [1, 2, 3, 4],
  );
  /* One takes a count out while the other changes another one. */
  ({ value, open } = both(
    b,
    x => x.charges.shift(),
    x => (x.charges[1].outcome = 'withdrawn'),
  ));
  assert.deepEqual([value.charges.map(x => [x.uid, x.n, x.outcome]), open], [[['a2', 1, 'withdrawn']], 0]);
  /* Two windows took out different counts. The third count had another number in each of them, and that is no question for anybody. */
  const three = change(b, x => x.charges.push(count('a3')));
  ({ value, open } = both(
    three,
    x => x.charges.splice(0, 2),
    x => x.charges.splice(1, 1),
  ));
  assert.deepEqual([value.charges.map(x => [x.uid, x.n]), open], [[['a3', 1]], 0]);
  /* How a count ended is an answer like any other. Two answers wait for a choice. */
  ({ value, open } = both(
    b,
    x => (x.charges[0].outcome = 'withdrawn'),
    x => (x.charges[0].outcome = 'merged'),
  ));
  assert.deepEqual([open, openSplits(value)[0].id], [1, 'charges/a1/outcome']);
  /* A count that is put back stands where it stood. */
  const gone = change(b, x => x.charges.shift());
  assert.deepEqual(
    mergeCase(
      gone,
      b,
      change(gone, x => x.charges.push(count('new'))),
    ).value.charges.map(x => x.uid),
    ['a1', 'a2', 'new'],
  );
  ({ value } = both(
    b,
    x => x.events.push({ id: 'e1', kind: 'arrest' }),
    x => x.events.push({ id: 'e2', kind: 'arrest' }),
  ));
  assert.equal(value.events.length, 2);
  ({ value } = both(
    base({ history: { list: [{ id: 'p1', event: 'A' }], notice: {} } }),
    x => (x.history.list[0].event = 'B'),
    x => x.history.list.push({ id: 'p2', event: 'C' }),
  ));
  assert.deepEqual(
    value.history.list.map(x => x.id + x.event),
    ['p1B', 'p2C'],
  );
  /* Boards are plain words. */
  ({ value } = both(
    base({ profile: { boards: ['nursing', 'medicine'] } }),
    x => x.profile.boards.shift(),
    x => x.profile.boards.push('teaching'),
  ));
  assert.deepEqual(value.profile.boards, ['medicine', 'teaching']);
});
test('a field this version does not know is merged and kept', () => {
  const b = base({ charges: [count('a1', { n: 1, outcome: '' }), count('a2', { n: 2 })], later: { a: 1 } }),
    { value, open } = both(
      b,
      x => (x.charges[0].outcome = 'withdrawn'),
      x => {
        x.charges[0].n = 4;
        x.later.b = 2;
      },
    );
  assert.equal(open, 0);
  assert.deepEqual([value.charges[0].n, value.charges[0].outcome, value.charges[1].n], [4, 'withdrawn', 2]);
  assert.deepEqual(value.later, { a: 1, b: 2 });
});
test('the same field in two ways is never chosen: both values wait', () => {
  const b = base({ label: 'DEMO ONLY' });
  for (const [f, g, id] of [
    [x => (x.prs = '1'), x => (x.prs = '3'), 'prs'],
    /* A score and how it is known are one answer. */
    [x => (x.prs = '1'), x => (x.prsBasis = 'record'), 'prs'],
    [x => (x.label = 'TEST A'), x => (x.label = 'TEST B'), 'label'],
    [x => (x.charges[0].facts.dw = 'used'), x => (x.charges[0].facts.dw = 'possessed'), 'charges/a1/facts/dw'],
    [x => (x.charges[0].own = '0'), x => (x.charges[0].own = '4'), 'charges/a1/own'],
    [x => (x.dates.hearing = '2026-05-01'), x => (x.dates.hearing = '2026-06-01'), 'dates/hearing'],
    [x => (x.plea.charged.terms = 'one'), x => (x.plea.charged.terms = 'two'), 'plea/charged/terms'],
    [x => x.charges.shift(), x => (x.charges[0].facts.school = true), 'charges/a1'],
    [x => (x.charges[0].facts.school = true), x => x.charges.shift(), 'charges/a1'],
    [x => (x.offer = [count('o1', { own: '1' })]), x => (x.offer = [count('o2')]), 'offer'],
  ]) {
    const mine = change(b, f),
      theirs = { ...change(b, g), by: 'other' },
      given = JSON.stringify([b, mine, theirs]),
      { value, open } = mergeCase(b, mine, theirs, 'me'),
      [x] = openSplits(value);
    assert.equal(open, 1, id);
    assert.equal(x.id, id);
    assert.equal(JSON.stringify([b, mine, theirs]), given, 'the merge changes none of the versions');
    /* What was stored first stands until someone chooses. */
    assert.deepEqual(inPlace(value, x), x.values[0].was);
    assert.deepEqual(
      x.values.map(y => y.by),
      ['other', 'me'],
    );
    for (const [i, want] of [theirs, mine].entries()) {
      const c = structuredClone(value);
      settle(c, id, x.values[i].was, 'me');
      assert.equal(openSplits(c).length, 0);
      const { split, by, updated, ...rest } = c,
        { by: b2, ...w } = want;
      if (id.startsWith('plea')) w.plea.charged.rev = rest.plea.charged.rev;
      assert.ok(same(rest, w), id + ' ' + i + '\n' + JSON.stringify(rest) + '\n' + JSON.stringify(w));
    }
    /* Or each version becomes a case of its own. */
    const two = apart(value);
    assert.equal(two.length, 2);
    assert.ok(two.every(c => openSplits(c).length === 0 && !c.split));
    assert.ok(!same({ ...two[0], updated: 0 }, { ...two[1], updated: 0 }));
  }
});
test('the same change in both windows is no conflict, and two copies of one offer are one offer', () => {
  const b = base();
  assert.equal(
    both(
      b,
      x => (x.prs = '1'),
      x => (x.prs = '1'),
    ).open,
    0,
  );
  const { value, open } = both(
    b,
    x => (x.offer = [count('o1'), count('o2')]),
    x => (x.offer = [count('p1', { line: 'line o1' }), count('p2', { line: 'line o2' })]),
  );
  assert.equal(open, 0);
  assert.equal(value.offer.length, 2);
});
test('two windows that settle one thing in two ways are asked again', () => {
  const b = base(),
    { value: open } = mergeCase(b, { ...b, prs: '1' }, { ...b, prs: '3', by: 'B' }, 'A'),
    x = openSplits(open)[0],
    a = change(open, c => settle(c, 'prs', x.values[0].was, 'A', 5)),
    c = change(open, k => settle(k, 'prs', x.values[1].was, 'B', 6));
  assert.equal(openSplits(mergeCase(open, a, open, 'A').value).length, 0);
  assert.equal(openSplits(mergeCase(open, a, a, 'A').value).length, 0);
  for (const [m, t] of [
    [a, c],
    [c, a],
  ]) {
    const { value } = mergeCase(open, m, t, 'A');
    assert.deepEqual(
      openSplits(value)[0]
        .values.map(v => v.was.prs)
        .sort(),
      ['1', '3'],
    );
  }
});
test('the old result that two windows found in a stored case is one record: the oldest, and no conflict', () => {
  const b = base(),
    seen = at => ({ id: 'r' + at, saved: at, law: { app: '0.' + at }, shown: null, inputs: { prs: '2' } });
  for (const [m, t] of [
    [seen(5), seen(3)],
    [seen(3), seen(5)],
    [seen(3), undefined],
    [undefined, seen(3)],
  ]) {
    const { value, open } = mergeCase(b, { ...b, before: m }, { ...b, before: t, by: 'B' }, 'A');
    assert.deepEqual([open, value.before.id], [0, 'r3']);
  }
  /* One window has looked at it, and the other has not heard of that: it does not ask again. */
  const { value } = mergeCase(
    b,
    { ...b, before: seen(3), label: 'DEMO ONLY' },
    { ...b, earlier: [seen(3)], by: 'B' },
    'A',
  );
  assert.equal(value.label, 'DEMO ONLY');
  assert.equal(Saved.unpack(value, { ...base(), id: 'blank' }).before, undefined);
});
test('checks made for the old facts keep what they rested on, so they come off', () => {
  const b = base({ checks: { charged: { sign: { facts: 'x' }, marks: { k1: 'one' } } } }),
    { value } = both(
      b,
      x => {
        x.charges[0].facts.dw = 'used';
        x.checks.charged = { sign: null, marks: {} };
        x.past = [{ side: 'charged', at: 1, marks: ['one'] }];
      },
      x => (x.checks.charged.marks.k2 = 'two'),
    );
  assert.deepEqual(value.checks.charged, { sign: { facts: 'x' }, marks: { k2: 'two' } });
  assert.equal(value.past.length, 1);
});

/* ---- the store ---- */
test('a window that saves reads what is stored first, in either order', async () => {
  for (const turn of [0, 1]) {
    const [b, A, B] = await start();
    A.edit('demo', x => (x.prs = '1'));
    B.edit('demo', x => (x.label = 'DEMO ONLY'));
    for (const w of turn ? [B, A] : [A, B]) await w.save();
    assert.deepEqual([b.list()[0].prs, b.list()[0].label], ['1', 'DEMO ONLY']);
    assert.equal(b.list()[0].rev, 2, 'each save is a revision');
    await b.calm();
    for (const w of [A, B]) assert.deepEqual([w.cases.get('demo').prs, w.cases.get('demo').label], ['1', 'DEMO ONLY']);
  }
});
test('a window that reads an old copy and writes over a newer one loses nothing', async () => {
  const [b, A, B] = await start();
  B.hold();
  A.edit('demo', x => (x.prs = '1'));
  await A.save();
  B.edit('demo', x => (x.label = 'DEMO ONLY'));
  await B.save();
  /* B did not see the first save, so for a moment the store lacks it. */
  assert.deepEqual([b.list()[0].prs, b.list()[0].label], ['2', 'DEMO ONLY']);
  await b.calm();
  assert.deepEqual([b.list()[0].prs, b.list()[0].label], ['1', 'DEMO ONLY']);
  assert.ok(same(A.cases.get('demo').prs, B.cases.get('demo').prs));
});
/* RUNS=20000 tries more orders. */
const RUNS = +process.env.RUNS || 1500;
test('three windows, some with an old copy, in many orders: every change of a field of its own survives', async () => {
  for (let run = 1; run <= RUNS; run++) {
    const r = dice(run),
      [b, ...w] = await start(['A', 'B', 'C']),
      want = {};
    for (let i = 0; i < 14; i++) {
      const x = w[Math.floor(r() * 3)],
        what = r();
      if (what < 0.4) {
        const k = x.me + Math.floor(r() * 3),
          v = run + '.' + i;
        want[k] = v;
        x.edit('demo', c => (c.profile[k] = v));
      } else if (what < 0.65) await x.save();
      else if (what < 0.8) x.take();
      else if (what < 0.9) x.hold();
      else x.free();
    }
    await b.calm();
    const c = b.list()[0];
    assert.deepEqual(c.profile, want, 'order ' + run);
    assert.equal(openSplits(c).length, 0, 'order ' + run + ' made a conflict of nothing');
    for (const x of w) assert.deepEqual(x.cases.get('demo').profile, want, 'order ' + run + ', window ' + x.me);
  }
});
test('three windows that change one field in many orders: no value is lost in silence', async () => {
  for (let run = 1; run <= RUNS; run++) {
    const r = dice(run),
      [b, ...w] = await start(['A', 'B', 'C']),
      /* The last value each window set, and those that someone changed after having seen them. */
      set = new Map();
    for (let i = 0; i < 10; i++) {
      const x = w[Math.floor(r() * 3)],
        what = r();
      if (what < 0.3) {
        const seen = x.cases.get('demo').label;
        x.edit('demo', c => (c.label = 'v' + i));
        for (const [k, v] of set) if (v === seen) set.delete(k);
        set.set(x.me, 'v' + i);
      } else if (what < 0.6) await x.save();
      else if (what < 0.8) x.take();
      else if (what < 0.9) x.hold();
      else x.free();
    }
    await b.calm();
    const c = b.list()[0],
      known = new Set([c.label, ...openSplits(c).flatMap(x => x.values.map(v => v.was.label))]);
    for (const v of set.values()) assert.ok(known.has(v), `order ${run}: ${v} is gone, ${[...known]} is left`);
    if (new Set(set.values()).size > 1) assert.ok(openSplits(c).length, 'order ' + run + ': no conflict is shown');
    for (const x of w)
      assert.ok(same(x.cases.get('demo').split, c.split), 'order ' + run + ': a window does not show it');
  }
});
test('two windows change two cases of the list, take one out and add one: the list has all of it', async () => {
  const [b, A, B] = await start(['A', 'B'], base()),
    more = id => ({ ...base(), id });
  A.keep(more('two'));
  await A.save();
  B.take();
  B.keep(more('three'));
  A.edit('demo', x => (x.label = 'DEMO ONLY'));
  B.edit('two', x => (x.prs = '4'));
  await A.save();
  await B.save();
  await b.calm();
  assert.deepEqual(
    b
      .list()
      .map(x => [x.id, x.label, x.prs])
      .sort(),
    [
      ['demo', 'DEMO ONLY', '2'],
      ['three', '', '2'],
      ['two', '', '4'],
    ],
  );
  await A.save(['two']);
  B.edit('demo', x => (x.prs = '0'));
  await B.save();
  await b.calm();
  assert.deepEqual(
    b
      .list()
      .map(x => x.id)
      .sort(),
    ['demo', 'three'],
  );
  assert.ok(!B.cases.has('two'));
});
test('a case that was taken out in one window is not written back by another, and its unsaved change is not dropped', async () => {
  const [b, A, B] = await start();
  B.edit('demo', x => (x.prs = '1'));
  await A.save(['demo']);
  const r = await B.save();
  assert.deepEqual([b.list(), r.lost], [[], ['demo']]);
  /* The window still has its own copy, to keep again or to clear. */
  assert.equal(B.cases.get('demo').prs, '1');
  await b.calm();
  assert.deepEqual(b.list(), []);
});
test('a case that another window has just changed is shown before it is taken out', async () => {
  const [b, A, B] = await start();
  B.edit('demo', x => (x.prs = '1'));
  await B.save();
  const r = await A.save(['demo']);
  assert.deepEqual([r.moved, b.list().length], [['demo'], 1]);
  A.take();
  await A.save(['demo']);
  assert.equal(b.list().length, 0);
});
test('a list that cannot be read is set aside, and entries that are no cases stay', async () => {
  const b = browser();
  b.disk.set('cases', '[{"id":"x","charges":[');
  const A = b.open('A');
  await A.boot();
  A.keep(base());
  await A.save();
  assert.equal(b.list().length, 1);
  assert.match(b.disk.get('unread'), /^\[\{"id":"x"/);
  const c = browser();
  c.disk.set('cases', JSON.stringify([{ odd: 1 }, base()]));
  const B = c.open('B');
  await B.boot();
  B.edit('demo', x => (x.prs = '1'));
  await B.save();
  assert.deepEqual(c.list().at(-1), { odd: 1 });
});
test('a case saved before there were IDs has the same one in every window', async () => {
  const b = browser(),
    { id, ...bare } = base();
  b.disk.set('current', JSON.stringify(bare));
  const A = b.open('A'),
    B = b.open('B');
  await A.boot();
  await B.boot();
  assert.deepEqual([...A.cases.keys()], [...B.cases.keys()]);
  const [one] = A.cases.keys();
  A.edit(one, x => (x.prs = '1'));
  B.edit(one, x => (x.label = 'DEMO ONLY'));
  await A.save();
  await B.save();
  await b.calm();
  assert.deepEqual(
    b.list().map(x => [x.prs, x.label]),
    [['1', 'DEMO ONLY']],
  );
});

/* ---- [D16] what a later version does with a saved case ---- */
/* The changed versions of the list live in memory, each in a thread of its own (tools/apart.mjs). No data file is touched. The figures below come from the printed table, 204 Pa. Code § 303a.14: at a prior record score of 1, gravity score 7 is 1 to 4 months, 8 is 2 to 5 and 18 is 48 to 60. */
const LIST = fs.readFileSync('src/data/offenses.json', 'utf8'),
  AT = Object.fromEntries(JSON.parse(LIST).fields.map((k, i) => [k, i]));
const LATER = {
  file: 'src/app/saved.js',
  from: 'engine: release.engine.slice(0, 16)',
  to: "engine: 'a later version'",
};
/* One row of the list with other words. more: rows that follow it. */
const row = (i, o, more = []) => {
  const old = JSON.parse(LIST).rows[i],
    now = structuredClone(old);
  Object.entries(o).forEach(([k, v]) => (now[AT[k]] = v));
  return {
    file: 'src/data/offenses.json',
    from: JSON.stringify(old),
    to: [now, ...more].map(x => JSON.stringify(x)).join(','),
  };
};
const RETAIL = '18 Pa.C.S. § 3929(a)(1)',
  BLANK = { ...base(), id: 'blank', prs: null, charges: [], updated: 0 };
const on = (uid, spec, facts = {}) => ({
  uid,
  spec: typeof spec === 'object' ? spec : { offense: spec },
  facts: { ...M.blankFactsOf(), ...facts },
  own: null,
});
/* Aggravated assault, retail theft over $1,000, and one more count so that a place in the middle can be told. */
const made = () => ({
  ...structuredClone(BLANK),
  id: 'c1',
  label: 'DEMO ONLY',
  prs: '1',
  updated: 1766600000000,
  law: Saved.LAW,
  charges: [on('a', 98), on('b', 595, { gang: true }), on('c', 430)],
});
const stored = c => JSON.parse(JSON.stringify(Saved.stamp(Saved.pack(c), BLANK)));
/* A case as version 0.1.2 left it: the line by its name, and nothing about the version or the figures. */
const old = c => {
  const { law, shown, ...x } = stored(c);
  return { ...x, charges: x.charges.map(({ rec, ...y }) => y) };
};
/* What a changed copy says about stored cases: opened, stored again and opened once more. */
const reopen = (edits, cases) =>
  inCopy(
    { edits: [LATER, ...edits] },
    async (r, cases, blank) => {
      const S = await r.server.ssrLoadModule('/src/app/saved.js'),
        out = {};
      for (const [name, saved] of Object.entries(cases)) {
        const c = S.opened(saved, blank),
          again = JSON.parse(JSON.stringify(S.stamp(S.pack(c), blank))),
          second = S.opened(again, blank),
          done = structuredClone(second);
        S.accept(done);
        done.prs = '2';
        done.updated++;
        const after = S.opened(JSON.parse(JSON.stringify(S.stamp(S.pack(done), blank))), blank);
        out[name] = {
          c,
          again,
          second,
          after,
          law: S.LAW,
          unread: [S.unread(c), S.unread(second), S.unread(after)],
          diff: c.before && S.differences(c.before, blank),
          now: S.shownBy(c),
          lines: c.charges.map(x => (x.spec.offense === undefined ? x.spec : r.M.getIndex().list[x.spec.offense].cite)),
        };
      }
      return out;
    },
    cases,
    BLANK,
  );
const theft = d => d.sides[0].counts.find(x => x.uid === 'b'),
  plain = t =>
    String(t)
      .replace(/\u00a0/g, ' ')
      .replace(/\u2060/g, '');

test('a saved count has the permanent ID of its line with words, grade and score, and the case its version and figures', () => {
  const s = stored(made()),
    b = s.charges[1];
  assert.deepEqual([b.rec.id, b.rec.cite, b.rec.cls, b.rec.ogs, b.rec.pog], ['L0595', RETAIL, 'F-3', '7', 'POG2']);
  assert.match(b.rec.desc, /^Retail theft-take merchandise/);
  assert.match(s.law.engine, /^[0-9a-f]{16}$/);
  assert.match(s.law.rules, /^[0-9a-f]{16}$/);
  assert.match(s.law.checked, /^\d{4}-\d\d-\d\d$/);
  const says = s.shown.charged.counts.find(x => x.uid === 'b').says;
  /* This figure is read for the count without the gang fact. The fact itself is checked further down. */
  const clean = stored({ ...made(), charges: [on('b', 595)] }).shown.charged.counts[0].says;
  assert.match(plain(clean.range), /1 to 4 months/);
  assert.equal(clean.gravity, '7');
  assert.equal(clean.prior, '1');
  assert.equal(plain(clean.maximum), '7 years', '18 Pa.C.S. § 1103(3)');
  assert.match(plain(clean.fine), /\$15,000/, '18 Pa.C.S. § 1101(3)');
  assert.equal(says.grade, 'F-3');
  /* The same version opens it again without a question. */
  const c = Saved.opened(s, BLANK);
  assert.deepEqual([c.before, c.aside, Saved.unread(c)], [undefined, undefined, false]);
  assert.ok(same(Saved.pack(c), Saved.pack(Saved.opened(stored(c), BLANK))), 'opening and storing change nothing');
});
test('a case of version 0.1.2, by the names of its lines, opens whole and says that no figures were kept', () => {
  const c = Saved.opened(old(made()), BLANK);
  assert.deepEqual(
    c.charges.map(x => x.spec.offense),
    [98, 595, 430],
  );
  assert.equal(c.before.light, true);
  assert.equal(Saved.unread(c), false, 'nothing is known to differ, so nothing waits');
  assert.equal(c.charges[1].facts.gang, true);
});
test('a new gravity score, a renamed statute, a line that is gone and one that could be two: each is shown, none is taken in silence', async () => {
  const c = made(),
    cases = { full: stored(c), old: old(c) },
    late = {
      ...stored(c),
      charges: stored(c).charges.map(({ rec, line, ...x }) => x),
      law: undefined,
      shown: undefined,
    },
    [score, name, gone, two, same_, swap] = await Promise.all([
      reopen([row(595, { ogs: '8' })], cases),
      reopen([row(595, { cite: '18 Pa.C.S. § 3929.9(a)' })], cases),
      reopen([row(595, { removed: 1 })], { ...cases, number: late }),
      reopen(
        [
          row(595, { desc: 'Theft from a store by a customer', ogs: '9' }),
          row(2762, {}, [
            (() => {
              const r = JSON.parse(LIST).rows[595];
              r[AT.id] = 2763;
              r[AT.desc] = 'Theft from a store by an employee';
              r[AT.ogs] = '6';
              return r;
            })(),
          ]),
        ],
        cases,
      ),
      reopen([], cases),
      /* The two lines change places, as when a new edition puts another line before them. */
      reopen(
        [
          row(
            595,
            Object.fromEntries(
              Object.entries(AT)
                .filter(([k]) => k !== 'id')
                .map(([k, i]) => [k, JSON.parse(LIST).rows[596][i]]),
            ),
          ),
          row(
            596,
            Object.fromEntries(
              Object.entries(AT)
                .filter(([k]) => k !== 'id')
                .map(([k, i]) => [k, JSON.parse(LIST).rows[595][i]]),
            ),
          ),
        ],
        { ...cases, number: late },
      ),
    ]);

  /* A new gravity score. */
  let x = score.full;
  assert.deepEqual(x.lines, ['18 Pa.C.S. § 2702(a)(1)', RETAIL, '18 Pa.C.S. § 3921(a)'], 'the count stays');
  assert.deepEqual(x.unread, [true, true, false], 'it waits until someone has looked, and then never again');
  let d = theft(x.diff);
  assert.equal(d.status, 'rescored');
  assert.deepEqual(
    d.changes.map(k => [k.label, k.before, k.now]),
    [['Offense gravity score', '7', '8']],
  );
  const range = d.figures.find(k => k.label === 'Standard range');
  assert.match(plain(range.before), /1 to 4 months/);
  assert.match(plain(range.now), /2 to 5 months/);
  assert.equal(x.diff.sides[0].counts[0].figures.length, 0, 'the assault did not change');
  assert.equal(x.again.before.law.engine, cases.full.law.engine, 'the old version stays on record');
  assert.equal(x.again.law.engine, 'a later version');
  assert.match(plain(x.after.earlier[0].shown.charged.counts[1].says.range), /1 to 4 months/);
  assert.equal(x.after.earlier[0].inputs.prs, '1', 'the old inputs stay on record after the score was changed');
  /* The same for a case that kept only the name: no old range, but the old score. */
  x = score.old;
  assert.deepEqual(x.unread, [true, true, false]);
  assert.equal(x.diff.figures, false);
  assert.deepEqual(
    theft(x.diff).changes.map(k => [k.before, k.now]),
    [['7', '8']],
  );

  /* A renamed statute keeps the count and says so. */
  for (const k of ['full', 'old']) {
    x = name[k];
    assert.equal(x.lines[1], '18 Pa.C.S. § 3929.9(a)');
    assert.deepEqual(x.unread, [true, true, false]);
    d = theft(x.diff);
    assert.equal(d.status, 'reworded');
    assert.deepEqual(
      d.changes.map(k => [k.label, k.before, k.now]),
      [['Statute', RETAIL, '18 Pa.C.S. § 3929.9(a)']],
    );
    assert.deepEqual(d.figures, [], 'no figure changed');
  }

  /* A line that is gone: the count stays, with its place and its old figures, and is mapped to nothing. */
  for (const k of ['full', 'old', 'number']) {
    x = gone[k];
    assert.deepEqual(x.lines, ['18 Pa.C.S. § 2702(a)(1)', '18 Pa.C.S. § 3921(a)'], k);
    for (const c of [x.c, x.second, x.after]) {
      assert.deepEqual(
        c.aside.map(a => [a.uid, a.side, a.place, a.why]),
        [['b', 'charges', 1, 'gone']],
        k,
      );
      assert.equal(c.aside[0].facts.gang, true);
    }
    assert.deepEqual(
      x.again.charges.map(y => y.uid),
      ['a', 'b', 'c'],
      'it is stored where it stood',
    );
    assert.equal(x.unread[0], true);
  }
  assert.match(plain(gone.full.second.aside[0].figures.says.range), /1 to 4 months/);
  assert.match(
    gone.old.c.aside[0].was.desc,
    /^Retail theft-take merchandise/,
    'its words are known without a record too',
  );

  /* A line that could be two: both are offered, none is chosen. */
  for (const k of ['full', 'old']) {
    x = two[k];
    assert.deepEqual(x.lines, ['18 Pa.C.S. § 2702(a)(1)', '18 Pa.C.S. § 3921(a)'], k);
    const a = x.c.aside[0];
    assert.equal(a.why, 'ambiguous');
    assert.deepEqual(a.choices.map(y => y.desc).sort(), [
      'Theft from a store by a customer',
      'Theft from a store by an employee',
    ]);
    assert.deepEqual(x.unread, [true, true, true], 'a yes to the figures does not answer it');
  }

  /* A later version with the same results asks nothing. */
  assert.deepEqual(same_.full.unread, [false, false, false]);
  assert.equal(same_.full.c.before, undefined);
  assert.equal(same_.full.again.law.engine, 'a later version');

  /* The lines moved: words, IDs and even bare numbers find the old line at its new place. */
  for (const k of ['full', 'old', 'number']) {
    assert.deepEqual(
      swap[k].c.charges.map(y => y.spec.offense),
      [98, 596, 430],
      k,
    );
    assert.equal(swap[k].unread[0], false, k);
  }
});
test('a person says which line it is, or leaves the count out: it returns to its place with its facts', () => {
  const c = {
    ...made(),
    charges: [on('a', 98), on('c', 430)],
    aside: [
      {
        ...on('b', 595, { gang: true }),
        rec: stored(made()).charges[1].rec,
        side: 'charges',
        place: 1,
        why: 'ambiguous',
        was: {},
        choices: [],
      },
    ],
  };
  const left = structuredClone(c);
  Saved.answer(left, 'b', null);
  assert.deepEqual([left.aside.length, Saved.asked(left).length, Saved.notCalculated(left).length], [1, 0, 1]);
  assert.deepEqual(Saved.opened(stored(left), BLANK).charges.length, 3, 'this version has that line');
  Saved.answer(c, 'b', 596);
  assert.deepEqual(
    c.charges.map(x => [x.uid, x.spec.offense, x.facts.gang]),
    [
      ['a', 98, false],
      ['b', 596, true],
      ['c', 430, false],
    ],
  );
  assert.equal(c.aside, undefined);
});

test('new words alone ask nothing; a rule that no longer fits, and a new score for a line of the app’s own, are shown', async () => {
  /* The one earlier DUI is known and ordinary, so no other grade is open on this charge (review-07). */
  const EARLIER = {
      ...made().history,
      dui: 'some',
      list: [
        {
          id: 'd1',
          kind: 'dui',
          what: 'dui',
          state: 'pa',
          seen: 'yes',
          offense: '2019-03-02',
          convicted: '2019-09-10',
          sentenced: '2019-09-10',
        },
      ],
    },
    c = {
      ...made(),
      history: EARLIER,
      dates: { ...made().dates, offense: '2026-08-12' },
      charges: [on('d', 2034), on('w', { own: 'clearance-notice' })],
    },
    cases = { full: stored(c), old: old(c) },
    driving = fs.readFileSync('rules/driving.json', 'utf8'),
    at = driving.indexOf('"id": "lic-dui-18"'),
    match = driving.slice(at, driving.indexOf('"inchoate"', at)),
    [words, rule, own, lost] = await Promise.all([
      reopen(
        [
          {
            file: 'src/app/model.js',
            /* The range stands inside another call since a figure can have a condition (engine/refusal.mjs), so the parenthesis is gone. */
            from: "v.range.min ? 'Minimum ' + v.range.words",
            to: "v.range.min ? 'Lowest term ' + v.range.words",
          },
        ],
        cases,
      ),
      /* 75 Pa.C.S. § 3804(e)(2)(ii): an 18-month suspension for a second highest-rate DUI, a first-degree misdemeanor. This copy forgets the misdemeanor. */
      reopen([{ file: 'rules/driving.json', from: match, to: match.replace(/"m-1",\s*/, '') }], cases),
      reopen(
        [
          {
            file: 'src/engine/unlisted.mjs',
            from: "desc: 'Willful failure to report an arrest, conviction or child abuse listing',\n    cls: 'M-3',\n    ogs: '2'",
            to: "desc: 'Willful failure to report an arrest, conviction or child abuse listing',\n    cls: 'M-3',\n    ogs: '3'",
          },
        ],
        cases,
      ),
      reopen(
        [{ file: 'src/engine/unlisted.mjs', from: "key: 'clearance-notice'", to: "key: 'clearance-notice-2'" }],
        cases,
      ),
    ]);
  assert.match(plain(words.full.now.charged.counts[0].says.range), /^Lowest term 4 to 7 months/);
  assert.deepEqual(words.full.unread, [false, false, false], 'the figures are the same');

  assert.deepEqual(rule.full.unread, [true, true, false]);
  const d = rule.full.diff.sides[0];
  assert.deepEqual(
    d.counts.map(x => x.figures),
    [[], []],
    'no figure changed',
  );
  assert.equal(d.rules, true);
  assert.deepEqual(
    d.areas.map(x => x.label),
    ['Driving'],
  );
  assert.match(plain(d.areas[0].before), /18-month license suspension/);
  assert.doesNotMatch(plain(d.areas[0].now), /18-month/);

  assert.deepEqual(own.full.unread, [true, true, false]);
  assert.deepEqual(
    own.full.diff.sides[0].counts[1].changes.map(x => [x.label, x.before, x.now]),
    [['Offense gravity score', '2', '3']],
  );
  /* A line of the app's own that a later version does not have. */
  assert.deepEqual(
    lost.full.second.aside.map(x => [x.uid, x.why, x.was.cite]),
    [['w', 'gone', '23 Pa.C.S. § 6344.3(h)']],
  );
  assert.equal(lost.old.second.aside.length, 1);
  assert.deepEqual(
    lost.full.again.charges.map(x => x.uid),
    ['d', 'w'],
  );
});
