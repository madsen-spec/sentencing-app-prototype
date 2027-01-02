/* What an open choice holds back, what ends the note that the facts were checked, and which preview may become a file. Two windows gave one thing two values, and until someone takes one no page may show a figure that the two bring differently.
   The right answer never comes from the held view itself: the case is settled by hand with each value, worked out like any other case, and compared. All cases here are made up. */
import fs from 'node:fs';
import { M, assert, done, server, test } from './setup.mjs';
import { reader } from '../tools/words.mjs';
const app = await reader(server),
  { blankHistory } = await server.ssrLoadModule('/src/engine/history.mjs'),
  load = p => server.ssrLoadModule('/src/app/' + p),
  [Merge, Saved, Settle, Choice, Spoken, Review, Checks, Paper, Currency, Store] = await Promise.all(
    [
      'merge.js',
      'saved.js',
      'settle.js',
      'choice.js',
      'spoken.js',
      'review.js',
      'checks.js',
      'paper.js',
      'currency.js',
      'store.js',
    ].map(load),
  );
test.after(done);

const AGG = 98,
  DUI = 2034,
  RETAIL = 595,
  THEFT = 430,
  charge = (uid, id, facts, more) => ({
    uid,
    n: +uid.slice(1),
    spec: { offense: id },
    facts: M.blankFactsOf(facts),
    own: null,
    ...more,
  }),
  blank = structuredClone(Store.state.current),
  base = {
    ...blank,
    id: 'demo1',
    label: 'DEMO ONLY',
    prs: '2',
    prsBasis: 'record',
    charges: [charge('a1', AGG), charge('a2', RETAIL)],
  },
  change = (c, fn) => {
    const x = structuredClone(c);
    fn(x);
    return x;
  },
  /* The two versions as two windows saved them, put together in the form of the store. */
  both = (c, f, g) =>
    Saved.unpack(Merge.mergeCase(Saved.pack(c), Saved.pack(change(c, f)), Saved.pack(change(c, g)), 'me').value, blank),
  SCORE = 'Choose the prior record score to see this range.',
  flat = t => String(t).replace(/\u00a0/g, ' '),
  /* Every line with a figure on the Case page, each with the place where it stands. */
  figures = v =>
    [
      ...v.views.flatMap(x => [
        [`range ${x.uid}`, M.rangesLine(x)],
        [`maximum ${x.uid}`, M.maxLine(x)],
        [`minimum ${x.uid}`, M.minLine(x)],
        [`lead ${x.uid}`, x.lead || ''],
        [`score ${x.uid}`, x.prs === null || x.prs === undefined ? '' : String(x.prs)],
      ]),
      ...((v.totals && v.totals.rows) || []).flatMap(r => [
        [`totals ${r.key}, together`, r.both || r.together],
        [`totals ${r.key}, apart`, r.both || r.apart],
      ]),
    ].map(([k, t]) => [k, flat(t)]),
  /* Two kept values, the case as each would leave it, and the case while both wait. */
  open = (f, g, c = base) => {
    const held = both(c, f, g);
    assert.ok(Merge.openSplits(held).length, 'the two versions are not in conflict');
    return { held, ways: [change(c, f), change(c, g)] };
  };

/* ---- the figures ---- */
const CHOICES = {
  'the score of the case': [x => (x.prs = '3'), x => (x.prs = '1'), 'the prior record score'],
  'the score of one charge': [x => (x.charges[0].own = '3'), x => (x.charges[0].own = '1'), 'the score of charge 1'],
  'the day of the offense': [
    x => (x.dates.offense = '2025-05-01'),
    x => (x.dates.offense = '2023-05-01'),
    'the day of the offense',
  ],
  'the offense of a charge': [
    x => (x.charges[1].spec = { offense: THEFT }),
    x => (x.charges[1].spec = { offense: DUI }),
    'the offense of charge 2',
  ],
  'how a charge ended': [
    x => (x.charges[1].outcome = 'withdrawn'),
    x => (x.charges[1].outcome = 'merged'),
    'how charge 2 ended',
  ],
  'a weapon': [x => (x.charges[0].facts.dw = 'used'), x => (x.charges[0].facts.dw = 'possessed'), ''],
  'a charge that one window took out': [
    x => (x.charges[1].facts.dw = 'used'),
    x => x.charges.pop(),
    'whether the charge that was taken out stays in the case',
  ],
};
const waiting = (name, c) => open(CHOICES[name][0], CHOICES[name][1], c),
  /* Every sentence that asks for a choice, each once. */
  asks = v => [
    ...new Set(
      [...flat(JSON.stringify(v)).matchAll(/(?:Choose|Make the open choices)(?: [^"\\]+)? to see [^"\\]+?\./g)].map(
        m => m[0],
      ),
    ),
  ];
test('a figure that two kept values bring differently stands nowhere on the Case page, and one that both bring stays', () => {
  for (const [name, [f, g]] of Object.entries(CHOICES)) {
    const { held, ways } = open(f, g),
      v = M.caseView(held),
      now = figures(v),
      each = ways.map(c => new Map(figures(M.caseView(c)))),
      places = [...new Set(each.flatMap(m => [...m.keys()]))];
    let moved = 0;
    for (const k of places) {
      const l = each.map(m => m.get(k)),
        shown = (now.find(([p]) => p === k) || [])[1];
      if (l.every(t => t === l[0])) continue;
      moved++;
      for (const t of l.filter(t => t && /\d/.test(t)))
        assert.notEqual(shown, t, `${name}: ${k} still shows the figure of one version`);
    }
    assert.ok(moved > 0, name + ': the two values change nothing, so this case tests nothing');
    /* What the lines read aloud say is the same. */
    const aloud = flat(Spoken.sayTotals(v)),
      totals = l => l.filter(([k]) => k.startsWith('totals ')).map(([, t]) => t);
    for (const c of ways)
      for (const t of totals(figures(M.caseView(c))))
        if (/\d/.test(t) && !totals(now).includes(t)) assert.ok(!aloud.includes(t), `${name}: read aloud, ${t}`);
  }
});
test('what stands in its place names the thing that is open', () => {
  for (const [name, [, , thing]] of Object.entries(CHOICES)) {
    const l = asks(M.caseView(waiting(name).held));
    assert.ok(l.length > 0, name);
    /* The words of a rule can wait too, as those of a rule that both offenses bring in other words, or the day on which a bar ends. So can a note on another charge: a DUI that an earlier one raised leaves a question open for the score of charge 1, 204 Pa. Code § 303a.4(b)(4), and a theft does not. The page gave that note of one version without a word, and this test did not name the sentence that now stands for it. */
    for (const t of l)
      assert.match(
        t,
        /^Choose .+ to see (?:this range|this figure|these figures|every note on these totals|every note on this charge|what this rule says here|how long this lasts|what relief there is)\.$/,
        name,
      );
    if (thing) for (const t of l) assert.ok(t.startsWith(`Choose ${thing} to see `), `${name}: ${t}`);
  }
});
test('two scores hold only what a score moves: the ranges wait, and the maximum stays', () => {
  const { held, ways } = waiting('the score of the case'),
    v = M.caseView(held),
    [one, two] = ways.map(c => M.caseView(c));
  for (const [i, x] of v.views.entries()) {
    assert.equal(flat(M.rangesLine(x)), SCORE);
    assert.equal(x.prs, null, 'no score is named beside it');
    assert.equal(M.maxLine(x), M.maxLine(one.views[i]));
    assert.equal(M.maxLine(x), M.maxLine(two.views[i]));
    assert.ok(!x.row.none, 'the law of the charge is known');
  }
  const row = (q, key) => q.totals.rows.find(r => r.key === key);
  assert.equal(flat(row(v, 'range').together), SCORE);
  assert.equal(
    row(v, 'maximum').both || row(v, 'maximum').together,
    row(one, 'maximum').both || row(one, 'maximum').together,
  );
  assert.match(flat(Spoken.sayTotals(v)), /Choose the prior record score to see this range/);
  assert.match(flat(Spoken.sayAnswer(v.views[0])), /Choose the prior record score to see this range/);
});
test('what a waiting charge adds to its score is named only where both versions add it', () => {
  const added = c => M.caseView(c).views[0].applied.map(flat),
    { held, ways } = waiting('a weapon');
  assert.match(added(ways[0]).join(), /^Deadly weapon used, \+3/);
  assert.match(added(ways[1]).join(), /^Deadly weapon possessed, \+2/);
  assert.deepEqual(added(held), []);
  const armed = { ...base, charges: [charge('a1', AGG, { dw: 'used' })] },
    day = waiting('the day of the offense', armed);
  assert.deepEqual(
    added(day.held),
    added(day.ways[0]).filter(t => added(day.ways[1]).includes(t)),
  );
});
test('the figures are back as soon as one value is taken, whichever it is', () => {
  for (const [name, [f, g]] of Object.entries(CHOICES)) {
    const { held, ways } = open(f, g);
    for (const c of ways) {
      const stored = structuredClone(Saved.pack(held)),
        want = Saved.pack(c),
        x = Merge.openSplits(stored)[0],
        was = x.values
          .map(y => y.was)
          .find(w => {
            const t = structuredClone(stored);
            Merge.settle(t, x.id, w);
            return Merge.same(t.charges, want.charges) && Merge.same(t.dates, want.dates) && t.prs === want.prs;
          });
      assert.ok(was !== undefined, name + ': one of the values is lost');
      Merge.settle(stored, x.id, was);
      assert.deepEqual(figures(M.caseView(Saved.unpack(stored, blank))), figures(M.caseView(c)), name);
    }
  }
});
test('a choice that changes no figure holds nothing back', () => {
  for (const [name, f, g, words = []] of [
    ['a label', x => (x.label = 'TEST A'), x => (x.label = 'TEST B')],
    ['how one score is known', x => (x.prsBasis = 'agreed'), x => (x.prsBasis = 'worked')],
    /* No figure turns on these two days, but the end of the bar on work at a bank does: seven years after the offense is May 1, 2032 or May 20, 2032, 12 U.S.C. § 1829(c)(1). The row said the first day as if it were settled, and this test took that for right. */
    [
      'two days under one law',
      x => (x.dates.offense = '2025-05-01'),
      x => (x.dates.offense = '2025-05-20'),
      ['Choose the day of the offense to see how long this lasts.'],
    ],
    ['the number of a count', x => (x.charges[0].count = '4'), x => (x.charges[0].count = '7')],
  ]) {
    const { held, ways } = open(f, g),
      v = M.caseView(held);
    assert.deepEqual(figures(v), figures(M.caseView(ways[0])), name);
    assert.deepEqual(asks(v), words, name);
  }
});
test('several open things have one sentence, and a private answer is never named', () => {
  const two = open(
      x => {
        x.prs = '3';
        x.dates.offense = '2025-05-01';
      },
      x => {
        x.prs = '1';
        x.dates.offense = '2023-05-01';
      },
    ).held,
    v = M.caseView(two);
  assert.equal(Merge.openSplits(two).length, 2);
  /* The range turns on both, and the maximum on the day alone. */
  for (const t of asks(v)) assert.match(t, /^(?:Make the open choices|Choose the day of the offense) to see /);
  for (const x of v.views) assert.match(flat(M.rangesLine(x)), /^Make the open choices to see /);
  for (const [k, t] of figures(v)) assert.ok(!/\d/.test(t), `${k}: ${t}`);
  const profile = open(
    x => (x.profile = { ...x.profile, noncitizen: true }),
    x => (x.profile = { ...x.profile, noncitizen: false }),
  );
  for (const m of JSON.stringify(M.caseView(profile.held)).matchAll(/(?:Choose|the open choice about) [^".]+/g))
    assert.doesNotMatch(m[0], /citizen|immigra/i, 'other people can see the Case page');
});
test('with more ways to settle a case than are worked out, every figure waits', () => {
  const six = { ...base, charges: ['a1', 'a2', 'a3', 'a4', 'a5', 'a6'].map((u, i) => charge(u, i % 2 ? RETAIL : AGG)) },
    v = M.caseView(
      open(
        x => x.charges.forEach(c => (c.own = '3')),
        x => x.charges.forEach(c => (c.own = '1')),
        six,
      ).held,
    );
  assert.equal(v.views.length, 6);
  for (const x of v.views) assert.match(flat(M.rangesLine(x)), /^Make the open choices to see /);
  for (const r of v.totals.rows) assert.match(flat(r.both || r.together), /^Make the open choices to see /);
});

/* ---- the other pages ---- */
const page = (c, uid) => {
  const l = M.listOf(c);
  return M.chargePage(c, l.findIndex(x => x.uid === uid) + 1, s => M.listOf(s).find(x => x.uid === uid));
};
test('the page of a charge holds the same figures, also for a charge that is only looked up', () => {
  const { held, ways } = waiting('the score of the case');
  assert.equal(flat(M.rangesLine(page(held, 'a1'))), SCORE);
  assert.match(flat(Spoken.sayAnswer(page(held, 'a1'))), /Choose the prior record score to see this range/);
  const look = { uid: 'look', spec: { offense: THEFT }, facts: M.blankFactsOf(), own: null },
    read = c => flat(M.rangesLine(M.chargePage(c, 1, s => M.bySheet(s, look))));
  assert.equal(read(held), SCORE);
  assert.notEqual(read(ways[0]), read(ways[1]));
  /* A score that is tried for this charge alone does not wait for the one of the case. */
  const tried = M.chargePage(held, 1, s => M.bySheet(s, { ...look, own: '4' }));
  assert.match(flat(M.rangesLine(tried)), /\d/);
});
test('the comparison shows no line that the open score moves, and stands whole where only a label is open', () => {
  const offer = { ...base, offer: [charge('b1', THEFT)] },
    { held, ways } = waiting('the score of the case', offer),
    x = M.compareView(held);
  assert.equal(flat(x.empty), 'Choose the prior record score to see the two sides beside each other.');
  assert.deepEqual([x.figures, x.moved], [[], []]);
  for (const side of [x.a, x.b]) for (const y of side.live) assert.equal(flat(M.rangesLine(y)), SCORE);
  assert.ok(ways.every(c => M.compareView(c).figures.length > 0));
  const label = M.compareView(
    open(
      y => (y.label = 'TEST A'),
      y => (y.label = 'TEST B'),
      offer,
    ).held,
  );
  assert.ok(label.figures.length > 0 && !label.empty);
});
test('a deadline that rests on an open time names no day, and the task stays', () => {
  const school = {
      ...base,
      profile: { ...base.profile, children: true, childRole: ['school'] },
      events: [{ id: 'e1', kind: 'arrest', at: '' }],
    },
    { held, ways } = open(
      x => (x.events[0].at = '2026-12-29T10:00'),
      x => (x.events[0].at = '2026-12-28T10:00'),
      school,
    ),
    due = c => M.caseView(c).duties;
  const moved = due(ways[0]).filter(d => !due(ways[1]).some(x => x.rule === d.rule && x.when === d.when));
  assert.ok(moved.length > 0, 'no deadline rests on the arrest');
  for (const d of moved) {
    const x = due(held).find(y => y.rule === d.rule);
    assert.ok(x, 'the task is missing: ' + d.rule);
    assert.match(flat(x.when), /^Choose one time for “[^”]+” to see (?:this deadline|what is due here)\.$/);
    assert.equal(x.due, '');
    assert.notEqual(x.when, d.when);
  }
  const u = M.urgentFor(held, held.charges[0], []);
  for (const d of u.duties.filter(x => moved.some(y => y.rule === x.rule))) assert.match(flat(d.when), /^Choose /);
});
test('a rule that one charge brings whatever is chosen still applies, and only the other charge waits', () => {
  const { held, ways } = waiting('a charge that one window took out'),
    [two, one] = ways.map(c => M.caseView(c).consequences),
    rows = (l, id) => l.filter(m => m.rule.id === id),
    list = M.caseView(held).consequences;
  let sure = 0;
  for (const m of one) {
    const [a, b] = [rows(two, m.rule.id), rows(one, m.rule.id)];
    if (a.length !== 1 || b.length !== 1 || a[0].status !== m.status || m.each.some(e => e.status !== m.status))
      continue;
    if (!a[0].each.some(e => e.id === 1 && e.status === m.status)) continue;
    const now = rows(list, m.rule.id);
    assert.equal(now.length, 1);
    assert.equal(now[0].status, m.status, m.rule.title);
    assert.doesNotMatch(flat(M.needsOf(now[0])), /open choice/, m.rule.title);
    if (a[0].ids.length > 1) {
      sure++;
      assert.equal(now[0].each.find(e => e.id === 1).status, m.each[0].status);
      assert.equal(now[0].each.find(e => e.id === 2).status, 'depends', m.rule.title);
    }
  }
  assert.ok(sure > 10, 'few rules rest on both charges: ' + sure);
});
test('a consequence that only one version brings stays in the list and waits', () => {
  const { held, ways } = waiting('the offense of a charge'),
    ids = c => new Set(M.caseView(c).consequences.map(m => m.rule.id)),
    [a, b] = ways.map(ids),
    v = M.caseView(held),
    apart = [...a, ...b].filter(id => !a.has(id) || !b.has(id));
  assert.ok(apart.length > 0);
  for (const id of apart) {
    const m = v.consequences.find(x => x.rule.id === id);
    assert.ok(m, 'a rule went missing: ' + id);
    assert.equal(m.status, 'depends');
    assert.match(flat(M.needsOf(m)), /the open choice about the offense of charge 2 brings it/);
  }
});
test('a charge that waits for a choice is not said to wait for its law', () => {
  const { held } = waiting('the day of the offense'),
    v = M.caseView(held),
    shut = v.views.filter(x => x.row.none);
  assert.ok(shut.length > 0, 'the two days have one law');
  for (const x of shut) {
    assert.ok(Currency.isWaiting(x));
    assert.ok(!Currency.lacksLaw(x));
    assert.match(flat(x.row.none.text || x.wait), /Choose the day of the offense to see these figures/);
  }
  const still = flat(JSON.stringify(Paper.openFacts(held, v)));
  assert.ok(!still.includes('the law on the day of the offense'), still);
  assert.ok(still.includes('the choice between two versions'), still);
});
test('what a later version compares with is still the version that was saved first, not a sentence', () => {
  const { held } = waiting('the score of the case'),
    first = { ...held, split: undefined };
  assert.deepEqual(Saved.shownBy(held), Saved.shownBy(first));
  assert.ok(!/Choose the prior/.test(JSON.stringify(Saved.shownBy(held))));
  /* The first figures are in the store and nowhere on a page. */
  assert.ok(Settle.conflictsOf(held).length === 1);
});
test('the score that waits is known to the places that would ask for one', () => {
  const { held } = waiting('the score of the case');
  assert.deepEqual([...Choice.waitingFor(held, 'prs')].sort(), ['1', '3']);
  assert.equal(Choice.withoutOpen(held).prs, null);
  assert.equal(Choice.waitingFor(base, 'prs'), null);
  assert.equal(Choice.withoutOpen(base), base);
  const basis = open(
    x => (x.prsBasis = 'agreed'),
    x => (x.prsBasis = 'worked'),
  ).held;
  assert.equal(Choice.waitingFor(basis, 'prs'), null, 'one score that is known in two ways');
});

/* ---- the note that the facts were checked ---- */
const SOURCE = {
    group: 'complaint:0',
    page: 2,
    row: 1,
    number: '1',
    sha256: 'a'.repeat(64),
    printed: '18 § 2702 A1',
  },
  read = { ...base, charges: [charge('a1', AGG, {}, { source181: SOURCE }), charge('a2', RETAIL)] },
  checked = c => change(c, x => Review.checkFacts(x, Date.parse('2026-12-27T12:00:00Z')));
test('the note on the facts goes when only the page, the row or the file behind an entry changed, or when it is gone', () => {
  const c = checked(read);
  assert.equal(Review.factsState(c), 'checked');
  assert.equal(
    Review.factsState(Saved.unpack(JSON.parse(JSON.stringify(Saved.pack(c))), blank)),
    'checked',
    'opened again',
  );
  for (const [name, fn] of Object.entries({
    'another page': x => (x.charges[0].source181.page = 3),
    'another row': x => (x.charges[0].source181.row = 2),
    'another file': x => (x.charges[0].source181.sha256 = 'b'.repeat(64)),
    'no source any more': x => delete x.charges[0].source181,
    'the source of another count': x => {
      x.charges[1].source181 = x.charges[0].source181;
      delete x.charges[0].source181;
    },
    'a source for a count that had none': x => (x.charges[1].source181 = { ...SOURCE, row: 2 }),
  })) {
    const x = change(c, fn);
    assert.equal(Review.factsState(x), 'changed', name);
    assert.match(Review.reviewLine(x), /^Facts changed since they were checked/, name);
    /* Nothing new was entered, so the checks of a plea hold. */
    assert.deepEqual(Checks.signOf(x, 'charged'), Checks.signOf(c, 'charged'), name);
  }
  /* Taking it back brings the note back, and the order in which the store holds the fields says nothing. */
  const back = change(c, x => {
    x.charges[0].source181 = Object.fromEntries(Object.entries(SOURCE).reverse());
  });
  assert.equal(Review.factsState(back), 'checked');
});
test('the source of a count in the offer counts too', () => {
  const c = checked({ ...read, offer: [charge('b1', AGG, {}, { source181: SOURCE })] });
  assert.equal(Review.factsState(c), 'checked');
  assert.equal(Review.factsState(change(c, x => (x.offer[0].source181.row = 9))), 'changed');
});
test('a case that was never read from a paper keeps the note it had', () => {
  /* The note as the app wrote it before the source was part of it. */
  const side = k => {
      const { version, ...rest } = Checks.signOf(base, k);
      return rest;
    },
    /* It did not carry the id of its case either. A note that does is a newer one, and rests on more. */
    c = change(checked(base), x => {
      delete x.factsChecked.id;
      x.factsChecked.sign = Checks.print([side('charged'), null]);
    });
  assert.equal(Review.factsState(c), 'checked');
});

/* ---- the preview and the file ---- */
test('a preview is of one case and one side: another case or side with the same entries is other work', () => {
  const c = { ...base, offer: [charge('b1', AGG), charge('b2', RETAIL)] },
    same = Store.sameWork;
  assert.equal(same(c, structuredClone(c)), true);
  assert.equal(same(c, { ...structuredClone(c), id: 'demo2' }), false, 'a second case with the same entries');
  assert.equal(same(c, { ...structuredClone(c), side: 'offer' }), false, 'the other side');
  assert.equal(same(c, { ...structuredClone(c), prs: '3' }), false);
  assert.equal(
    same(
      read,
      change(read, x => (x.charges[0].source181.page = 3)),
    ),
    false,
    'another source',
  );
  /* Who wrote it last and which page is open are in no file. */
  assert.equal(same(c, { ...structuredClone(c), rev: 9, by: 'w2', page: 3, updated: 5 }), true);
});

/* ---- what stands while something else waits ---- */
/* The words of one page as someone reads them, line by line. */
const screen = (name, c, patch = { tab: 'case' }, props = {}, sheet = false) =>
    app.screen(name, c, patch, props, sheet).seen.map(t =>
      t
        .replace(/[\u200b\u2060]/g, '')
        .replace(/[\u00a0\s]+/g, ' ')
        .trim(),
    ),
  casePage = c => screen('Case', c),
  detail = (c, uid) => screen('Detail', c, { tab: 'case', open: { uid } }, { onBack() {}, backLabel: 'Case' }),
  row = (l, start) => l.find(t => t.startsWith(start)) || '',
  /* Both orders: whichever window saved first. */
  orders = (f, g, c = base) => [open(f, g, c).held, open(g, f, c).held];

/* An arrest at 10:00 a.m. on Tuesday, December 29, 2026. 72 hours later it is 10:00 a.m. on Friday, January 1, 2027. */
const ARREST = {
    ...base,
    now: '2026-12-30T09:00',
    profile: { ...base.profile, children: true, childRole: ['school'] },
    events: [{ id: 'e1', kind: 'arrest', at: '2026-12-29T10:00' }],
  },
  DUE = /^Due by 10:00 a\.m\. on Friday, January 1, 2027, 72 hours after the arrest\./,
  school = l => l.filter(d => d.rule === 'school-notice');
test('a deadline that is the same whatever is chosen stands with its time, and no charge is named beside it that one version lacks', () => {
  for (const [name, f, g, c, beside] of [
    [
      'one of two charges',
      x => (x.charges[1].facts.dw = 'used'),
      x => x.charges.splice(1, 1),
      ARREST,
      'charge 1. The open choice can add a charge here',
    ],
    [
      'the offer',
      x => (x.offer[0].facts.dw = 'used'),
      x => (x.offer = null),
      { ...ARREST, offer: [charge('b1', RETAIL), charge('b2', THEFT)] },
      'charges 1 and 2 as filed',
    ],
  ])
    for (const held of orders(f, g, c)) {
      const x = { ...held, now: ARREST.now },
        l = school(M.caseView(x).duties);
      assert.equal(l.length, 1, name);
      assert.equal(l[0].status, 'due', name);
      assert.match(flat(l[0].when), DUE, name);
      assert.equal(flat(l[0].because), beside, name);
      assert.match(casePage(x).join('\n'), /Due by 10:00 a\.m\. on Friday, January 1, 2027/, name);
      /* On the page of the first charge, and where the duties are asked for alone. */
      assert.match(flat(school(M.urgentFor(x, x.charges[0], []).duties)[0].when), DUE, name);
      assert.match(flat(school(M.dueIn(x).duties)[0].when), DUE, name);
    }
});
test('a deadline stands also where more ways are open than are worked out, unless one of the choices moves it', () => {
  const six = {
      ...ARREST,
      charges: ['a1', 'a2', 'a3', 'a4', 'a5', 'a6'].map((u, i) => charge(u, i % 2 ? RETAIL : AGG)),
    },
    own =
      (n, more = () => {}) =>
      x => {
        x.charges.forEach(c => (c.own = n));
        more(x);
      },
    due = held => school(M.caseView({ ...held, now: ARREST.now }).duties)[0];
  /* Six scores make 64 ways. */
  assert.match(flat(due(open(own('3'), own('1'), six).held).when), DUE);
  /* A day of the arrest that is open as well brings two deadlines. */
  const moved = due(
    open(
      own('3', x => (x.events[0].at = '2026-12-29T10:00')),
      own('1', x => (x.events[0].at = '2026-12-28T10:00')),
      { ...six, events: [{ id: 'e1', kind: 'arrest', at: '' }] },
    ).held,
  );
  assert.equal(flat(moved.when), 'Make the open choices to see this deadline.');
  assert.equal(moved.due, '');
});
test('the day on which a bar ends waits where two days of the offense bring two, and the bar itself applies', () => {
  /* Seven years after May 1, 2025 and after May 1, 2026, 12 U.S.C. § 1829(c)(1). */
  const [f, g] = ['2025-05-01', '2026-05-01'].map(d => x => (x.dates.offense = d)),
    stolen = { ...base, charges: [charge('a1', AGG), charge('a2', THEFT)] },
    { ways } = open(f, g, stolen),
    bar = c => M.caseView(c).consequences.find(m => m.rule.id === 'banking-dishonesty-felony');
  assert.match(flat(bar(ways[0]).rule.duration), /The bar ends on May 1, 2032,/);
  assert.match(flat(bar(ways[1]).rule.duration), /The bar ends on May 1, 2033,/);
  for (const held of orders(f, g, stolen)) {
    const m = bar(held);
    assert.equal(m.status, bar(ways[0]).status, 'both days bring the bar');
    assert.equal(flat(m.rule.duration), 'Choose the day of the offense to see how long this lasts.');
    assert.equal(m.rule.text, bar(ways[0]).rule.text, 'what is the same in both stands');
    assert.doesNotMatch(flat(JSON.stringify(M.caseView(held).consequences)), /May 1, 203[23]/);
    assert.doesNotMatch(flat(JSON.stringify(page(held, 'a2').consequences)), /May 1, 203[23]/);
  }
});
test('what one of two private answers brings stands in both orders, marked as waiting, and the answer is not named', () => {
  const [yes, no] = [true, false].map(t => x => (x.profile = { ...x.profile, noncitizen: t })),
    /* The rows under “For this defendant”, on Case and on the page of a charge. */
    mine = l => {
      const i = l.indexOf('For this defendant');
      return i < 0 ? [] : l.slice(i + 1, i + 2);
    },
    [a, b] = orders(yes, no);
  /* Alone, the first answer brings the row and the second does not. */
  assert.match(mine(casePage(change(base, yes))).join(), /^Immigration /);
  assert.deepEqual(mine(casePage(change(base, no))), []);
  for (const read of [casePage, c => detail(c, 'a1')]) {
    const [x, y] = [a, b].map(c => mine(read(c)).join());
    assert.match(x, /^Immigration Depends Waits for the choice between two private answers/);
    assert.equal(y, x, 'which window saved first changes nothing');
  }
  for (const c of [a, b]) {
    const l = casePage(c);
    assert.equal(row(l, 'About the defendant'), 'About the defendant Private answers: two entries, not chosen');
    assert.doesNotMatch(l.join('\n'), /(?:choice|Choose|not chosen)[^\n]*(?:citizen|noncitizen)/i);
  }
});

/* ---- the rows of one charge ---- */
test('a maximum, a minimum and a fine that are the same in every way stand, and only the range waits', () => {
  /* Aggravated assault that causes serious bodily injury, F-1: 20 years, and up to $25,000. A weapon that was used brings gravity 21 and one that was possessed 20. At score 2 the matrix has 78 to 90 and 72 to 84 months. */
  const says = 'Choose one answer for “Deadly weapon” on charge 1 to see this range.';
  for (const held of orders(...CHOICES['a weapon'].slice(0, 2))) {
    const v = M.caseView(held).views[0],
      line = row(casePage(held), '1 Aggravated assault'),
      l = detail(held, 'a1').join('\n');
    assert.deepEqual(v.stands.keys, ['maximum', 'minimum', 'fine']);
    assert.ok(line.includes(says) && line.includes('Max 20 years'), line);
    assert.ok(l.includes(says) && /\nMaximum\n20 years/.test(l) && /\nFine\nUp to \$25,000\n/.test(l), l.slice(0, 900));
    for (const t of [line, l, flat(Spoken.sayAnswer(v))])
      assert.doesNotMatch(t.split('Compare all five scores')[0], /78 to 90|72 to 84/);
    assert.match(flat(Spoken.sayAnswer(v)), /maximum 20 years.*Choose one answer/i);
  }
});
const crime = (id, year, event, more) => ({
    id,
    kind: 'violent',
    how: 'conviction',
    listed: 'yes',
    offense: `${year - 1}-06-01`,
    convicted: `${year}-04-01`,
    sentenced: `${year}-04-28`,
    confined: 'yes',
    released: `${year + 2}-06-01`,
    event,
    ...more,
  }),
  STRIKES = {
    ...base,
    history: {
      ...blankHistory(),
      violent: 'some',
      sexual: 'none',
      dui: 'none',
      older: 'none',
      list: [crime('p1', 2008, 'A'), crime('p2', 2016, 'B', { strike: 'yes' })],
      notice: { violent: 'yes', sexual: '' },
    },
  },
  oneOut = x => x.history.list.splice(1, 1),
  noStrike = x => (x.history.list[1].strike = 'no');
test('a range that is the same in every way stands while the maximum and the minimum wait', () => {
  /* Gravity 18 at score 2: 60 to 72 months. With one earlier crime of violence the maximum is 20 years, and with two it can be 50 years or more, 42 Pa.C.S. § 9714(a)(1), (a)(2), (a.1). */
  for (const held of orders(oneOut, noStrike, STRIKES)) {
    const v = M.caseView(held).views[0],
      l = casePage(held),
      line = row(l, '1 Aggravated assault'),
      says = 'Choose one version of the earlier convictions to see the other figures.';
    assert.deepEqual(v.stands.keys, ['range', 'fine']);
    assert.ok(line.includes('Minimum 60 to 72 months') && line.includes(says), line);
    assert.doesNotMatch(line, /Max |Mandatory/);
    const one = detail(held, 'a1');
    assert.ok(one.some(t => t.includes('60 to 72 months')) && one.some(t => t.includes(says)));
    assert.ok(!one.includes('Maximum') && !one.includes('Mandatory minimum'), 'no row that waits is shown as a figure');
    /* The charge has one place in the matrix, whatever is chosen. */
    const cell = row(screen('Matrix', held, { tab: 'matrix' }), 'Charge 1 OGS 18 PRS 2 60 to 72 months');
    assert.ok(cell.endsWith('charge 1: ' + says), cell);
  }
});
test('whether a charge counts leaves its own figures, and only the totals wait', () => {
  /* Two counts of one act that merge bring one sentence. The count keeps its range, which the matrix has at gravity 7 and score 2: 2 to 5 months. */
  for (const [was, now, says] of [
    ['', 'merged', 'Choose how charge 2 ended to see whether this charge counts in the totals.'],
    ['', 'convicted', 'Choose how charge 2 ended to see the rest of this charge.'],
  ])
    for (const held of orders(
      x => (x.charges[1].outcome = was),
      x => (x.charges[1].outcome = now),
      { ...base, charges: [base.charges[0], { ...base.charges[1], outcome: 'pending' }] },
    )) {
      const x = M.caseView(held).views[1];
      assert.match(flat(M.rangesLine(x)), /^Minimum 2 to 5 months/);
      assert.equal(M.maxLine(x), '7 years');
      assert.equal(flat(x.ends), says);
      assert.ok(row(casePage(held), '2 Retail theft').includes(says));
      assert.match(detail(held, 'a2').join('\n'), /^Choose how charge 2 ended to see/m);
    }
});
test('where the rows of a charge cannot be compared one by one, the whole charge waits', () => {
  /* Another offense has another grade, other questions and other notes, and a charge that one version took out has no rows. */
  for (const name of ['the offense of a charge', 'a charge that one window took out']) {
    const x = M.caseView(waiting(name).held).views.find(y => y.uid === 'a2');
    if (!x) continue;
    assert.ok(!x.stands, name);
    assert.match(flat(M.rangesLine(x)), / to see these figures\.$/, name);
  }
});
test('two scores leave the other figures of a line with two printed scores, and of a line with a conviction left out', () => {
  /* Boating under influence with a refused test, 30 Pa.C.S. §§ 5502, 5502.1, stands in the list as M-1: 5 years, at least 90 days, and $1,500 to $10,000 for the second offense, and at least 1 year and $2,500 to $10,000 for the third. A second-degree felony: 10 years and up to $25,000, 18 Pa.C.S. §§ 1101(2), 1103(2). */
  for (const [id, facts, most, least, fine] of [
    [1796, {}, '5 years', '90 days', '$1,500 to $10,000'],
    [1799, {}, '5 years', '1 year', '$2,500 to $10,000'],
    [1102, { outBan: 'yes' }, '10 years', 'None found', 'Up to $25,000'],
  ]) {
    const c = open(...CHOICES['the score of the case'].slice(0, 2), {
        ...base,
        charges: [charge('a1', id, facts), charge('a2', THEFT)],
      }).held,
      v = M.caseView(c).views[0];
    assert.equal(flat(M.rangesLine(v)), SCORE, id);
    assert.deepEqual([M.maxLine(v), M.minLine(v), v.fine].map(flat), [most, least, fine], id);
    const line = casePage(c).find(t => t.startsWith('1 ') && t.includes(SCORE)) || '';
    assert.ok(line.includes(`Max ${most}`), `${id}: ${line}`);
    if (least !== 'None found') assert.ok(line.includes(`Mandatory ${least}`), line);
    const one = detail(c, 'a1');
    assert.ok(
      [most, least, fine, SCORE].every(t => one.includes(t)),
      id,
    );
    assert.doesNotMatch(one.join('\n'), /Grade –|Gravity score –/, id);
  }
});

/* ---- the note and an open choice ---- */
const NOTE = c => flat(Review.reviewLine(c)).split(' · ')[0],
  turned = c => change(c, x => Review.checkFacts(x, Date.parse('2026-12-28T12:00:00Z')));
test('the facts do not stand as checked while two entries for one of them wait, and nobody can say so then', () => {
  const [f, g] = CHOICES['the score of the case'],
    /* The window with score 3 compared the case with the record. */
    seen = x => {
      f(x);
      Review.checkFacts(x, Date.parse('2026-12-27T12:00:00Z'));
    };
  for (const held of orders(seen, g)) {
    assert.equal(Review.factsState(held), 'open');
    assert.equal(NOTE(held), 'Facts not checked while two entries wait');
    assert.equal(Review.factsWhy(held), 'This cannot be turned on while two entries for one fact wait for a choice.');
    assert.deepEqual(turned(held).factsChecked, held.factsChecked, 'the switch does nothing');
    const l = casePage(held);
    assert.ok(row(l, 'Facts checked against the record').endsWith('wait for a choice.'));
    assert.doesNotMatch(l.join('\n'), /Checked on December/);
    /* After the choice the note is compared again. */
    const settled = prs => {
      const x = structuredClone(Saved.pack(held)),
        s = Merge.openSplits(x)[0];
      Merge.settle(x, s.id, s.values.find(v => v.was.prs === prs).was);
      return Review.factsState(Saved.unpack(x, blank));
    };
    assert.equal(settled('3'), 'checked', 'exactly the case that was checked');
    assert.equal(settled('1'), 'changed');
  }
  /* Two names for the case are no fact. */
  const names = open(
    x => (x.label = 'TEST A'),
    x => (x.label = 'TEST B'),
    checked(base),
  ).held;
  assert.equal(Review.factsState(names), 'checked');
});
test('the note belongs to one case: the second one of “Both kept” starts without it', () => {
  const was = { ...Store.state };
  try {
    const held = open(
      x => (x.label = 'TEST A'),
      x => (x.label = 'TEST B'),
      checked(base),
    ).held;
    Object.assign(Store.state, { ready: true, current: held, loose: [], cases: [] });
    Store.keepBoth();
    const [other] = Store.state.loose;
    assert.notEqual(other.id, held.id);
    assert.equal(other.factsChecked, undefined);
    assert.equal(NOTE(other), 'Facts not checked');
    assert.equal(Review.factsState(Store.state.current), 'checked', 'the case that stays was checked');
  } finally {
    Object.assign(Store.state, was);
  }
  const c = checked(base);
  assert.equal(c.factsChecked.id, 'demo1');
  assert.equal(Review.factsState({ ...structuredClone(c), id: 'demo2' }), 'none', 'another case with the same entries');
});
test('the note goes with the reason for a score of its own and with a count that is not calculated', () => {
  const own = checked({
      ...base,
      charges: [charge('a1', AGG, {}, { own: '1', ownWhy: 'compare' }), charge('a2', RETAIL)],
    }),
    why = change(own, x => (x.charges[0].ownWhy = 'lapsed'));
  assert.equal(Review.factsState(own), 'checked');
  assert.equal(Review.factsState(why), 'changed');
  /* A count that this version does not list stands on Case all the same. */
  const stored = Saved.pack(base);
  stored.charges.push({
    ...structuredClone(stored.charges[1]),
    uid: 'z9',
    n: 3,
    line: '18 Pa.C.S. § 9999|Made up|F-3|x',
    rec: { cite: '18 Pa.C.S. § 9999', title: 'Made up', grade: 'F-3' },
  });
  const listed = Saved.unpack(stored, blank);
  assert.equal(listed.aside.length, 1);
  const c = checked(listed);
  assert.equal(
    Review.factsState(Saved.unpack(JSON.parse(JSON.stringify(Saved.pack(c))), blank)),
    'checked',
    'opened again',
  );
  const less = change(c, x => Saved.dropAside(x, 'z9'));
  assert.equal(Review.factsState(less), 'changed');
  /* The checks of a plea never rested on either, and those in stored cases have to hold. */
  assert.deepEqual(Checks.signOf(why, 'charged'), Checks.signOf(own, 'charged'));
  assert.deepEqual(Checks.signOf(less, 'charged'), Checks.signOf(c, 'charged'));
  /* A note of an earlier version of the app was given without them, so it ends no sooner than it did. */
  const older = change(own, x => {
    delete x.factsChecked.id;
    const { version, ...rest } = Checks.signOf(own, 'charged');
    x.factsChecked.sign = Checks.print([rest, null]);
  });
  assert.equal(Review.factsState(older), 'checked');
  assert.equal(Review.factsState(change(older, x => (x.prs = '3'))), 'changed');
});

/* ---- the words around the figures ---- */
test('a charge that only the other version still has is said to wait, and its results stand under a conviction', () => {
  const one = { ...base, charges: [charge('a1', AGG)] },
    [gone, stays] = orders(
      x => (x.charges[0].facts.dw = 'used'),
      x => x.charges.pop(),
      one,
    ),
    l = casePage(gone);
  assert.equal(gone.charges.length, 0, 'the version without the charge was saved first');
  assert.ok(l.includes('A charge waits for the choice.'));
  assert.ok(l.includes('If the charge stays and brings a conviction'));
  assert.doesNotMatch(l.join('\n'), /Without a conviction|Add charges to see/);
  assert.ok(casePage(stays).includes('If convicted'));
  /* With another charge beside it. */
  const two = casePage(open(CHOICES['a charge that one window took out'][0], x => x.charges.pop()).held);
  assert.ok(
    two.includes('One more charge waits for the choice and is not in this list.'),
    two.join('\n').slice(0, 900),
  );
  /* A case without charges still says what to do, and results without a conviction keep their name. */
  assert.match(casePage({ ...base, charges: [] }).join('\n'), /Add charges to see the total exposure/);
});
test('the rows for the days, the earlier convictions and the hearing name neither of two entries', () => {
  for (const [k, name, a, b, id] of [
    ['sentencing', 'Sentencing', '2026-02-10', '2027-03-01', 'Dates and earlier convictions'],
    ['program', 'Accepted into a program', '2026-11-10', '2026-12-10', 'Dates and earlier convictions'],
    ['hearing', 'Hearing', '2027-02-10', '2026-12-31', 'Plea hearing and agreement'],
  ])
    for (const c of orders(
      x => (x.dates[k] = a),
      x => (x.dates[k] = b),
      { ...base, dates: { ...base.dates, offense: '2026-01-12' } },
    )) {
      const t = row(casePage(c), id);
      assert.ok(t.includes(`${name}: two entries, not chosen`), t);
      assert.doesNotMatch(t, /Feb 10|Mar 1,|Nov 10|Dec 10|Dec 31/);
      if (k !== 'hearing') assert.match(t, /Offense Jan 12, 2026/, 'the other day is settled');
    }
  for (const c of orders(oneOut, noStrike, STRIKES)) {
    const t = row(casePage(c), 'Dates and earlier convictions');
    assert.ok(t.includes('Crimes of violence: two entries, not chosen'), t);
    assert.doesNotMatch(t, /\d entered|two strikes/);
  }
});

/* ---- the view is worked out once ---- */
test('the held view stands between two calls for the same state of a case, and any change makes a new one', () => {
  const c = { ...waiting('the score of the case').held, now: '2026-12-30T09:00' },
    v = M.caseView(c),
    was = JSON.stringify(v);
  assert.equal(M.caseView(c).views, v.views);
  assert.equal(M.caseView(structuredClone(c)).views, v.views, 'an equal state is the same state');
  /* The pages that share it change nothing in it. */
  casePage(c);
  detail(c, 'a1');
  screen('Matrix', c, { tab: 'matrix' });
  assert.equal(M.caseView(c).views, v.views);
  assert.equal(JSON.stringify(M.caseView(c)), was);
  /* The same object with another answer in it, another minute and another side are other questions. */
  const max = x => flat(M.maxLine(M.caseView(x).views[1])),
    same = structuredClone(c);
  assert.equal(max(same), '7 years');
  same.charges[1].spec.offense = AGG;
  assert.match(max(same), /^20 years/);
  assert.notEqual(M.caseView({ ...c, now: '2026-12-30T09:01' }).views, v.views);
});

/* ---- on paper ---- */
test('on paper each charge and the totals repeat that the rules changed, for as long as the notice stands', () => {
  const NOTICE = 'The list or the rules changed since this case was saved. Look at the differences first.',
    c = { ...base, before: { id: 'v1', saved: 1766600000000, shown: null, law: null, inputs: { charges: [] } } },
    times = l => l.join('\n').split(NOTICE).length - 1;
  /* Two charges and the totals. */
  assert.equal(times(casePage(c)), 3);
  assert.equal(times(detail(c, 'a1')), 1);
  assert.equal(times(casePage(base)), 0);
  assert.equal(times(casePage({ ...c, before: { ...c.before, light: true } })), 0);
  /* On a screen the notice itself is there. */
  assert.match(
    fs.readFileSync('src/app/styles.css', 'utf8'),
    /@media screen \{\s*\.on-paper \{\s*display: none !important;/,
  );
});
