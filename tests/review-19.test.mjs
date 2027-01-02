/* Item 19 [D13, D15, U01, U02, U04, U05]: stale law and false approvals.
   (a) the table of changes, (b) the day that decides, on each side of a change, (c) a change that this copy does not hold or has not checked, (d) the age of the copy, (e) approvals, (f) decisions and sources that are not settled or not opened, (g) a copy that does not fit together, and the look for a newer one, (h) the tools.
   The days, figures and words expected here come from the acts, the orders and the printed listings named beside them, never from the app. Every case is made up, and every approval in this file is mocked and kept in memory. */
import {
  test,
  assert,
  server,
  M,
  rules,
  everywhere,
  caseOf as anyDay,
  charge,
  pages,
  flat,
  strings,
  done,
} from './review/kit.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
test.after(done);
/* Loaded inside each test, so that a missing part fails its own test and no other. */
const Cur = () => server.ssrLoadModule('/src/engine/currency.mjs'),
  App = () => server.ssrLoadModule('/src/app/currency.js'),
  Paper = () => server.ssrLoadModule('/src/app/paper.js'),
  Approval = () => server.ssrLoadModule('/src/app/approval.js'),
  Registry = await server.ssrLoadModule('/src/engine/registry.mjs');
const read = f => fs.readFileSync(f, 'utf8').replace(/\r/g, ''),
  TABLE = () => JSON.parse(read('rules/changes.json')),
  NOTICES = () => JSON.parse(read('rules/duties.json')).duties,
  change = id => TABLE().changes.find(c => c.id === id);
/* A line of the Commission's list by its permanent number. */
const place = {};
M.getIndex().list.forEach(e => (place[Registry.idOf(e.id)] = e.id));
/* Every case is read on December 25, 2026, two days after the check, unless its test names another day. The clock of the computer that runs the tests decides nothing. */
const READ_ON = '2026-12-25T10:00',
  caseOf = (charges, o) => anyDay(charges, { now: READ_ON, ...o }),
  line = (id, facts = {}, more = {}) => charge(place[id], facts, more),
  /* A case with one charge, and what the app says of it. */
  one = (id, facts, o) => M.caseView(caseOf([line(id, facts)], o)),
  ruleOf = (v, id) => v.consequences.find(m => m.rule.id === id),
  /* The other scores that stand beside the printed one of a count, for its own grade. */
  others = v => v.ranges.filter(r => r.family === 'score').map(r => String(r.ogs)),
  inThread = async (o, run, ...args) => (await import('../tools/apart.mjs')).apart(o, run, ...args),
  every = said => Object.entries(said);
/* The registry of lines and the reviewed text of each line, so that a renumbered list cannot turn these tests into tests of other offenses. */
const words = (id, re) =>
  assert.match(Registry.recordOf(place[id]).cite + ' ' + Registry.recordOf(place[id]).desc, re, id);

/* ---- (a) the table ---- */
/* suspicion: the day on which a mandated reporter had cause to suspect someone. Since Act 87 of 2026 was read (December 27, 2026) it decides that act, and the offense date does not. */
const EVENTS = [
    'offense',
    'hearing',
    'plea',
    'sentencing',
    'license',
    'release',
    'filing',
    'program',
    'suspicion',
    'now',
  ],
  STATUS = [
    'in force',
    'future',
    'proposed',
    'non-precedential',
    'further review open',
    'review granted',
    'en banc pending',
    'not opened',
    'publication lag',
    'staff view, not law',
  ];
test('every entry of the table names its event, its side, its source and its test', () => {
  const T = TABLE(),
    ids = new Set(T.changes.map(c => c.id)),
    known = new Set([...rules, ...NOTICES()].map(r => r.id));
  assert.ok(T.changes.length >= 50);
  assert.equal(ids.size, T.changes.length, 'an id stands twice');
  for (const c of T.changes) {
    const at = c.id + ': ';
    assert.match(c.date, /^20\d\d-[01]\d-[0-3]\d$/, at + 'date');
    assert.ok(EVENTS.includes(c.event), at + 'event ' + c.event);
    assert.ok(['both', 'after', 'before', 'none'].includes(c.held), at + 'held');
    assert.ok(c.title && c.what, at + 'words');
    assert.ok(!c.until || c.until >= c.date, at + 'until');
    assert.ok(!c.until || c.why, at + 'a start in doubt says why');
    assert.ok(c.authority.length, at + 'authority');
    for (const a of c.authority) {
      assert.ok(a.cite && STATUS.includes(a.status), at + a.status);
      assert.match(a.url, /^https:\/\//, at + a.cite);
    }
    assert.ok(c.verified.by && /^2026-/.test(c.verified.on), at + 'who read it, and when');
    assert.match(c.verified.by, /No attorney has approved it\./, at + 'nothing here is an approval');
    for (const r of c.rules) assert.ok(known.has(r), at + 'no rule ' + r);
    for (const l of c.lines)
      if (/^L\d/.test(l)) for (const x of l.split('-')) assert.ok(place[x] !== undefined, at + 'no line ' + x);
    /* The test that covers it stands where the table says. */
    const [, file, name] = /^(tests\/[\w.-]+): (.+)$/.exec(c.test) || [];
    assert.ok(file, at + 'test');
    assert.ok(read(file).includes(`test('${name}'`), `${at}${file} has no test “${name}”`);
  }
  for (const a of T.authorities) assert.ok(STATUS.includes(a.status) && a.note && a.on, a.cite);
});
test('a rule that names a day since 2024 in what it prints is in the table', () => {
  /* The one exception says when a search was made: PennDOT had adopted no rule on early reinstatement “as of October 2024.” That is no change in the law. */
  const DAY =
      /(?:January|February|March|April|May|June|July|August|September|October|November|December) (?:\d{1,2}, )?20(?:2[4-9])/,
    here = new Set(TABLE().changes.flatMap(c => c.rules)),
    out = rules
      .filter(r => {
        const said = [r.title, r.text, r.needs, r.relief, r.duration, r.bars].flat(3).filter(Boolean).join(' | ');
        return DAY.test(said.replace(/as of October 2024/g, '')) && !here.has(r.id);
      })
      .map(r => r.id);
  /* Two decisions on one paragraph each. They are named with their month and changed no answer. */
  assert.deepEqual(out.sort(), ['imm-3126-a7', 'imm-agg-cimt']);
  /* A notice whose rule began since then stands there with the same first day. */
  const late = NOTICES().filter(d => d.from >= '2024');
  assert.ok(late.length >= 6);
  for (const d of late) assert.equal(TABLE().changes.find(c => c.rules.includes(d.id))?.date, d.from, d.id);
});
test('the known changes are in the table, each with the event that decides it', () => {
  /* From the acts and orders: 204 Pa. Code § 303a.2(a)(3); Act 44 of 2023, § 5; Act 58 of 2025, § 10; Act 36 of 2026, § 12(2), (4); Act 75 of 2026; Order No. 564 (Aug. 3, 2026); Act 87 of 2026; Act 84 of 2026, § 10; 12 C.F.R. § 314.1(b)(2). */
  const WANT = [
    ['eighth-edition', '2024-01-01', 'offense'],
    ['act-44-2023', '2024-06-11', 'sentencing'],
    ['act-58-2025', '2025-12-22', 'offense'],
    ['act-36-2026-grade', '2026-07-20', 'offense'],
    ['act-41-2026', '2026-09-18', 'offense'],
    ['act-46-2026', '2026-12-17', 'offense'],
    ['act-75-2026-restitution', '2026-12-21', 'offense'],
    ['act-75-2026-point', '2026-12-21', 'offense'],
    ['act-18-2026', '2026-12-26', 'offense'],
    ['rule-590-2027', '2027-01-01', 'hearing'],
    /* 23 Pa.C.S. § 6311(e): the duty arises with “reasonable cause to suspect.” The act was read on December 27, 2026. Before that this row said “offense,” which no text supports. */
    ['act-87-2026', '2027-01-20', 'suspicion'],
    ['act-84-2026', '2027-04-20', 'plea'],
    ['act-84-2026-program', '2027-04-20', 'program'],
    ['fdic-amounts-2027', '2027-10-01', 'plea'],
    ['act-36-2026-interlock', '2027-11-20', 'license'],
    ['act-36-2026-license', '2027-11-20', 'license'],
  ];
  for (const [id, date, event] of WANT) {
    const c = change(id);
    assert.ok(c, id);
    assert.deepEqual([c.date, c.event], [date, event], id);
  }
  /* An act that counts its start in days: approval and period give the first day of the later law. */
  const plus = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
  assert.equal(plus('2026-10-22', 60), change('act-75-2026-restitution').date, 'Act 75: October 22, 2026, and 60 days');
  assert.equal(plus('2026-10-22', 90), change('act-87-2026').date, 'Act 87: October 22, 2026, and 90 days');
  assert.equal(plus('2026-10-22', 180), change('act-84-2026').date, 'Act 84: October 22, 2026, and 180 days');
  assert.equal(plus('2025-10-23', 60), change('act-58-2025').date, 'Act 58: October 23, 2025, and 60 days');
});

/* ---- (b) the day that decides ---- */
test('an offense before January 1, 2024 is outside the app', async () => {
  /* 204 Pa. Code § 303a.2(a)(3): each count by its own day. Theft, L0430: over $2,000 to $25,000, F-3, OGS 8, up to 7 years, 18 Pa.C.S. § 1103(3). */
  const s = caseOf([charge(430, { offenseDate: '2023-12-31' }), charge(430, { offenseDate: '2024-01-01' })]),
    v = M.caseView(s),
    [old, now] = v.views;
  assert.ok(old.row.none && old.row.none.closed, 'the older count is closed');
  assert.equal(old.range, null);
  assert.equal(old.consequences.length, 0);
  assert.match(old.row.none.text, /December 31, 2023/);
  assert.match(old.row.none.cite, /303a\.2\(a\)\(3\)/);
  assert.equal(now.row.none || null, null);
  assert.equal(now.maxFull, '7 years');
  /* The totals and the lists are those of the later count alone. */
  const alone = M.caseView(caseOf([charge(430, { offenseDate: '2024-01-01' })]));
  assert.equal(flat(v.totals.rows.find(r => r.key === 'maximum').apart), '7 years');
  assert.deepEqual(v.consequences.map(m => m.rule.id).sort(), alone.consequences.map(m => m.rule.id).sort());
  const said = await everywhere(s);
  for (const [where, t] of every(said)) {
    /* The app names no older chapter and never works with one. */
    assert.doesNotMatch(t, /204 Pa\. Code (?:§+|ch\.|chapter) ?303(?!a)|Seventh Edition/i, where);
  }
  assert.match(said.short, /Eighth Edition covers offenses from January 1, 2024 on/);
  assert.match(said.full, /Eighth Edition covers offenses from January 1, 2024 on/);
  assert.match(said.client, /does not cover this charge, because of the day of the offense/);
  for (const k of ['short', 'full'])
    assert.match(said[k], /Charge 1 is not calculated, because of the day of the offense/, k);
  /* A blank day is unknown. It is never read as today and closes nothing. */
  assert.equal(M.caseView(caseOf([charge(430)])).views[0].row.none || null, null);
  /* The day entered for the whole case decides where a charge has none of its own, and a charge's own day comes first. */
  const both = M.caseView(
    caseOf([charge(430), charge(430, { offenseDate: '2024-02-01' })], { dates: { offense: '2023-06-01' } }),
  );
  assert.deepEqual(
    both.views.map(x => !!x.row.none),
    [true, false],
  );
});
test('a case with only an older offense has no figures, no totals and no list, and says why', async () => {
  const s = caseOf([charge(98, { offenseDate: '2022-05-05' })]),
    said = await everywhere(s);
  for (const k of ['short', 'full', 'client']) {
    assert.doesNotMatch(said[k], /20 years|\$25,000|1st strike|Tier/, k);
    assert.doesNotMatch(said[k], /not a crime|no crime/i, k + ': an older offense can still be a crime');
    assert.doesNotMatch(said[k], /the other charges counts/, k + ': there is no other charge');
  }
  assert.match(said.client, /Ask your lawyer which law applies to that day/);
});
test('a charge that is not calculated is never read as no crime, as no minimum, or as a gain of the offer', async () => {
  /* Aggravated assault on December 31, 2023 is outside 204 Pa. Code § 303a.2(a)(3); the retail theft of January 1, 2024 is inside. */
  const { plea } = await server.ssrLoadModule('/src/app/plea.js'),
    old = { offenseDate: '2023-12-31' },
    now = { offenseDate: '2024-01-01' },
    s = caseOf([charge(98, old), charge(595, now)], {
      dates: { hearing: '2027-01-05' },
      offer: [charge(98, old), charge(430, now)],
    }),
    v = M.caseView(s),
    items = plea(v).groups.flatMap(g => g.items),
    item = id => items.find(i => i.id === id).value.join(' ');
  assert.match(item('range:c1'), /The Eighth Edition covers offenses from January 1, 2024 on/);
  assert.doesNotMatch(JSON.stringify(items), /this is no crime/);
  assert.match(item('range:c2'), /^Up to 7 years\./); // 18 Pa.C.S. § 1103(3), a third-degree felony
  assert.match(item('mandatory'), /Charge 1: Outside this app\. No mandatory minimum is shown for it\./);
  /* Both sides hold a count without figures, so neither is weighed against the other. */
  const x = M.compareView(s);
  assert.deepEqual([x.figures, x.moved, x.same], [[], [], []]);
  assert.match(x.empty, /As charged, charge 1 is not calculated, because of the day of the offense\./);
  assert.match(x.empty, /In the offer, charge 1 is not calculated/);
  /* One side is enough. */
  const half = M.compareView({ ...s, offer: [charge(430, now)] });
  assert.match(half.empty, /^As charged, charge 1 is not calculated/);
  assert.doesNotMatch(half.empty, /In the offer/);
  assert.deepEqual(half.figures, []);
  for (const kind of ['short', 'full', 'client']) {
    const said = (await pages(kind, { ...s, side: 'offer' })).join(' ');
    assert.doesNotMatch(said, /ends with the offer|no longer (?:listed|apply)|Not listed with the offer/i, kind);
    assert.match(
      said,
      kind === 'client' ? /does not compare the offer with the charges as filed/ : /so the two sides are not compared/,
      kind,
    );
  }
  /* The short line under a charge names the reason in place of a maximum. */
  assert.equal(M.rangeLine(v.views[0]), 'Outside this app');
  assert.equal(M.beneath(v.views[0]), 'No figures for this charge.');
  assert.doesNotMatch(
    Object.values(await everywhere(s))
      .flatMap(x => strings(x))
      .join(' '),
    /this is no crime|No crime on the facts/,
  );
});
test('a saved case with figures for an older offense keeps them as earlier figures, and never shows “none” in their place', async () => {
  const Saved = await server.ssrLoadModule('/src/app/saved.js'),
    dates = { offense: '2024-06-01' },
    /* As the first versions did: figures for a count whose own day is before January 1, 2024. */
    shown = Saved.shownBy(caseOf([charge(98), charge(430)], { dates })),
    stored = {
      ...Saved.pack(caseOf([charge(98), charge(430, { offenseDate: '2023-12-31' })], { dates })),
      law: { app: '0.1.1', engine: 'another engine', rules: 'other rules', checked: '2026-12-01' },
      shown,
    },
    c = Saved.opened(JSON.parse(JSON.stringify(stored)), () => caseOf([]));
  assert.ok(c.before, 'the case says that something changed');
  const side = Saved.differences(c.before, () => caseOf([])).sides[0],
    [one, two] = side.counts,
    rows = side.totals.map(t => t.label);
  assert.deepEqual(one.figures, [], 'the count from June 1, 2024 keeps its figures');
  assert.equal(two.before.says.maximum, '7 years');
  assert.match(two.now.closed, /The offense is from December 31, 2023/);
  for (const f of two.figures) assert.equal(f.now, 'Not calculated', f.label);
  /* 42 Pa.C.S. § 9714(a)(1): ten years on charge 1, before and after. The row lost “charge 1” when it became the only one, and that is no change. */
  assert.ok(rows.includes('Ordinary maximum'), rows.join(' | '));
  assert.ok(!rows.some(l => /crime of violence|with a victim/i.test(l)), rows.join(' | '));
});
test('a listing that ended or began on another day gives no figure', async () => {
  /* The Commission's list of new offenses, September 22, 2026, and the acts: the last day of the older listing and the first day of the newer one. */
  const PAIRS = [
    ['L0212', '2024-02-11', 'L2687', '2024-02-12', /3011\(a\)\(1\)/], // Act 39 of 2023
    ['L0621', '2024-06-30', 'L2699', '2024-07-01', /3929\.3/], // Act 42 of 2023
    ['L2726', '2026-07-19', 'L2728', '2026-07-20', /3802\(h\)/], // Act 36 of 2026, § 12(2)
    ['L1030', '2026-09-17', 'L2729', '2026-09-18', /5902|3027|3028/], // Act 41 of 2026
  ];
  for (const [older, last, newer, first, cite] of PAIRS) {
    words(older, cite);
    words(newer, cite);
    const shut = (id, day) => !!(one(id, { offenseDate: day }).views[0].row.none || {}).closed;
    assert.deepEqual(
      [shut(older, last), shut(older, first), shut(newer, last), shut(newer, first)],
      [false, true, true, false],
      `${older} through ${last}, ${newer} from ${first}`,
    );
  }
  /* Offenses with no older listing at all. */
  for (const [id, first, before, cite] of [
    ['L2691', '2024-02-12', '2024-02-11', /3936/], // Act 41 of 2023, theft of mail
    ['L2706', '2025-08-26', '2025-08-25', /6318/], // Act 5 of 2025
    ['L2718', '2025-09-05', '2025-09-04', /4101\.1/], // Act 35 of 2025
    ['L2722', '2025-12-22', '2025-12-21', /3802\(h\)/], // Act 58 of 2025
  ]) {
    words(id, cite);
    assert.ok(one(id, { offenseDate: before }).views[0].row.none, id + ' before its day');
    assert.equal(one(id, { offenseDate: first }).views[0].row.none || null, null, id + ' on its day');
  }
  /* The refusal line of DUI after diversion: up to 6 months through July 19, 2026, up to 5 years from July 20, 2026. */
  assert.equal(one('L2726', { offenseDate: '2026-07-19' }).views[0].maxFull, '6 months');
  assert.equal(one('L2728', { offenseDate: '2026-07-20' }).views[0].maxFull, '5 years');
  const said = await everywhere(caseOf([line('L2726', { offenseDate: '2026-07-20' })]));
  for (const k of ['short', 'full']) {
    assert.match(said[k], /listing is for offenses through July 19, 2026/, k);
    assert.doesNotMatch(said[k], /Maximum 6 months/, k);
  }
  assert.match(said.client, /No figure is given for it/);
});
test('a start day on a weekend is left open', async () => {
  /* December 28, 2024 was a Saturday. 1 Pa.C.S. § 1908 leaves out a last day that falls on a weekend, and no decision on a start day was found. Act 98 of 2024: Sunday, December 15, 2024. */
  assert.equal(new Date('2024-12-28T00:00:00Z').getUTCDay(), 6);
  assert.equal(new Date('2024-12-15T00:00:00Z').getUTCDay(), 0);
  words('L2702', /3131/);
  words('L0305', /3131/);
  const state = (id, day) => {
    const v = one(id, { offenseDate: day }).views[0];
    return v.row.none ? 'closed' : v.changes.map(k => k.state).join() || 'plain';
  };
  assert.deepEqual(
    ['2024-12-27', '2024-12-28', '2024-12-29', '2024-12-30'].map(d => state('L2702', d)),
    ['closed', 'review', 'review', 'plain'],
  );
  assert.deepEqual(
    ['2024-12-27', '2024-12-28', '2024-12-29', '2024-12-30'].map(d => state('L0305', d)),
    ['plain', 'review', 'review', 'closed'],
  );
  words('L0168', /2719/);
  assert.deepEqual(
    ['2024-12-14', '2024-12-15', '2024-12-16', '2024-12-17'].map(d => state('L0168', d)),
    ['plain', 'review', 'review', 'plain'],
  );
  const said = await everywhere(caseOf([line('L2702', { offenseDate: '2024-12-28' })]));
  for (const k of ['short', 'full']) assert.match(said[k], /December 28, 2024 was a Saturday/, k);
});
test('a plea hearing on December 31, 2026 and one on January 1, 2027 get different lists', async () => {
  /* Order No. 564, 56 Pa.B. 5398: the amended Rule 590 takes effect January 1, 2027. Its paragraph (C)(2) lists the rights in the rule itself. */
  const Plea = await server.ssrLoadModule('/src/app/plea.js'),
    at = hearing => Plea.plea(M.caseView(caseOf([charge(430)], { dates: { hearing } }))),
    [a, b] = [at('2026-12-31'), at('2027-01-01')];
  assert.notDeepEqual(strings(a), strings(b));
  assert.match(flat(strings(a).join(' ')), /through December 31, 2026/);
  assert.match(flat(strings(b).join(' ')), /January 1, 2027/);
  /* The day of the offense and the day of the device do not choose the version. */
  const c = Plea.plea(
    M.caseView(
      caseOf([charge(430)], {
        dates: { hearing: '2026-12-31', offense: '2026-12-31', sentencing: '2027-02-01' },
        now: '2027-03-01T10:00',
      }),
    ),
  );
  assert.match(flat(strings(c).join(' ')), /through December 31, 2026/);
  const { currencyOf } = await App(),
    s = h => caseOf([charge(430)], { dates: { hearing: h } }),
    mark = h => currencyOf(s(h), M.caseView(s(h))).touching.find(t => t.change.id === 'rule-590-2027').at[0].state;
  assert.deepEqual([mark(''), mark('2026-12-31'), mark('2027-01-01')], ['date', 'good', 'ahead']);
});
test('the school change turns on the day of the threat: December 20 against December 21, 2026', async () => {
  /* Act 75 of 2026, approved October 22, 2026, in force after 60 days. 18 Pa.C.S. § 2706(b), last sentence, (d.1), (e). */
  words('L0124', /2706/);
  const id = 'civ-restitution-threat-costs',
    before = one('L0124', { offenseDate: '2026-12-20' }),
    after = one('L0124', { offenseDate: '2026-12-21' }),
    blank = one('L0124');
  assert.equal(ruleOf(before, id), undefined, 'the new costs do not reach a threat from the day before');
  assert.ok(
    before.leftOut.some(l => /December 21, 2026/.test(l.why) && /December 20, 2026/.test(l.why)),
    'and the reason is given',
  );
  assert.equal(ruleOf(after, id).status, 'depends');
  assert.equal(
    M.needsOf(ruleOf(after, id)),
    'the threat caused those costs',
    'the day is met, the costs are not known',
  );
  assert.match(
    M.needsOf(ruleOf(blank, id)),
    /on or after December 21, 2026/,
    'a blank day shows the rule with its condition',
  );
  /* The enhancement, § 2706(d.1), (e). Whether the general rule of 204 Pa. Code § 303a.3(b)(4) already gives it a point is an open question, so a blank answer shows both readings, 8 and 9, and nobody gets the point without an answer. tests/review-09.test.mjs reads every score and range. */
  assert.deepEqual(
    [before, after, blank].map(v => [v.views[0].row.ogs, others(v.views[0])]),
    [
      ['8', []],
      ['8', ['9']],
      ['8', ['9']],
    ],
  );
  const said = {
    20: await everywhere(caseOf([line('L0124', { offenseDate: '2026-12-20' })])),
    21: await everywhere(caseOf([line('L0124', { offenseDate: '2026-12-21' })])),
  };
  /* From the day on every report gives the second reading beside the printed score. The day before, only the full report speaks of it, and gives the reason why it is left out. */
  for (const [k, re] of [
    ['short', /with a threat against a school or college \(§ 2706\(d\.1\)\) OGS 9 4 to 7 months/i],
    ['full', /with a threat against a school or college \(§ 2706\(d\.1\)\) OGS 9 4 to 7 months/i],
    ['client', /the judge finds that the threat was against a school or college/],
  ]) {
    assert.match(flat(said[21][k]), re, k);
    assert.doesNotMatch(flat(said[20][k]), re, k);
  }
  assert.match(flat(said[20].full), /against a school or college applies to offenses on or after December 21, 2026/);
  assert.doesNotMatch(said[20].client, /supplies, equipment/i);
});
test('a new enhancement is asked for, never added without an answer, and called provisional', async () => {
  /* 18 Pa.C.S. § 6301(e), Act 5 of 2025, in force August 26, 2025, and 204 Pa. Code § 303a.3(b)(4). The line is printed with 10. */
  words('L1189', /6301\(a\)\(1\)\(ii\)/);
  const at = (d, reporter = '') =>
    one('L1189', { ...(d && { offenseDate: d }), ...(reporter && { reporter }) }).views[0];
  assert.deepEqual(
    ['2025-08-25', '2025-08-26', ''].map(d => [at(d).row.ogs, others(at(d))]),
    [
      ['10', []],
      ['10', ['11']],
      ['10', ['11']],
    ],
  );
  assert.equal(at('2025-08-25', 'found').row.ogs, '10', 'the law did not exist on that day');
  assert.equal(at('2025-08-26', 'found').row.ogs, '11');
  assert.equal(at('2025-08-26', 'no').row.ogs, '10');
  assert.match(at('2025-08-26', 'found').applied.join(' '), /provisional/);
  /* Every entry of the table that is carried by such a question has the same first day as the question. */
  const { FINDINGS } = await server.ssrLoadModule('/src/engine/findings.mjs'),
    carried = TABLE().changes.filter(c => c.finding);
  assert.deepEqual([...new Set(carried.map(c => c.finding))].sort(), ['phone', 'reporter', 'schoolTarget']);
  for (const f of FINDINGS.filter(f => f.from))
    assert.ok(
      carried.some(c => c.finding === f.id && c.date === (f.disputed ? f.disputed.day : f.from)),
      f.id + ' starts on a day that the table names',
    );
});
test('a handheld device counts only after the year of warnings', async () => {
  /* Act 18 of 2024: in force June 5, 2025. For the first 12 months only a written warning, 75 Pa.C.S. § 3316.1(c). June 5, 2026 is left open: 1 Pa.C.S. § 1910 supports it as the last day of warnings, and PennDOT's pages name June 5 and June 6. */
  words('L1763', /3732\(a\)/);
  const note = d =>
    M.notesFor(one('L1763', d ? { offenseDate: d } : {}).views[0])
      .map(k => k.text)
      .find(t => /^\(?.*handheld devices, (counts too|can count)/.test(t)) || '';
  for (const d of ['2025-06-04', '2025-06-05', '2026-06-04'])
    assert.equal(note(d), '', d + ': no conviction was possible');
  assert.match(note('2026-06-05'), /June 5, 2026 is not settled/);
  assert.match(note('2026-06-06'), /on or after June 6, 2026/);
  assert.match(note(''), /on or after June 6, 2026/);
  /* The plain line, F-3, 12: the point stands beside it as the second reading, on the open day too, and never before. */
  words('L1767', /3732\(a\).*Homicide by vehicle$/);
  const plain = d => one('L1767', d ? { offenseDate: d } : {}).views[0];
  assert.deepEqual(
    ['2026-06-04', '2026-06-05', '2026-06-06', ''].map(d => [plain(d).row.ogs, others(plain(d))]),
    [
      ['12', []],
      ['12', ['13']],
      ['12', ['13']],
      ['12', ['13']],
    ],
  );
  /* The open day is told as open, once beside the result and once in the list of dates. */
  const { caseLines } = await Paper(),
    lines = d => {
      const s = caseOf([line('L1767', { offenseDate: d })]);
      return flat(caseLines(s, M.caseView(s)).join(' '));
    };
  assert.match(lines('2026-06-05'), /June 5, 2026, by the day of the offense\. Not settled for the day entered/);
  for (const d of ['2026-06-04', '2026-06-06']) assert.doesNotMatch(lines(d), /Not settled/, d);
});
test('the day of sentencing decides the review conference on probation', () => {
  /* Act 44 of 2023, § 5: 42 Pa.C.S. § 9774.1 applies to probation imposed on or after June 11, 2024. */
  const at = d => ruleOf(one('L0124', {}, { dates: { sentencing: d } }), 'pr-felony');
  assert.equal(at('2024-06-10').status, 'review');
  assert.match(at('2024-06-10').change.text, /before June 11, 2024/);
  assert.equal(at('2024-06-11').change || null, null);
  assert.equal(at('').change || null, null, 'the words of the rule name the day themselves');
  /* The day of the offense does not decide it. */
  assert.equal(
    ruleOf(one('L0124', {}, { dates: { offense: '2024-05-01', sentencing: '2024-07-01' } }), 'pr-felony').change ||
      null,
    null,
  );
});
test('the license step decides the interlock: November 19 against November 20, 2027', async () => {
  /* Act 36 of 2026, §§ 5, 8, 9, 12(4). November 20, 2027 is a Saturday. */
  assert.equal(new Date('2027-11-20T00:00:00Z').getUTCDay(), 6);
  const at = (restoration, dates = { offense: '2026-08-01' }) =>
    ruleOf(M.caseView(caseOf([charge(2034, { restoration })], { dates })), 'interlock-required');
  assert.equal(at('2027-11-19').status, 'yes');
  assert.equal(at('2027-11-19').change || null, null);
  /* The later law starts on that Saturday, and the weekend no longer leaves its start in doubt (rules/changes.json). So the two days read like the Monday after them. The suspension came first: the act does not say how the later part applies. */
  for (const d of ['2027-11-20', '2027-11-21', '2027-11-22']) {
    assert.equal(at(d).status, 'review', d);
    assert.match(at(d).change.text, /does not say/, d);
    assert.doesNotMatch(at(d).change.text, /Saturday/, d);
  }
  /* Sentencing on the far side changes nothing. */
  for (const sentencing of ['2027-11-19', '2027-11-20', '2028-01-05']) {
    const m = at('', { offense: '2026-08-01', sentencing });
    assert.equal(m.status, 'yes', sentencing);
    assert.equal(m.change || null, null, sentencing);
  }
  const said = await everywhere(
    caseOf([charge(2034, { restoration: '2027-11-22' })], { dates: { offense: '2026-08-01' } }),
  );
  for (const k of ['short', 'full']) assert.match(said[k], /by the day of the license step/, k);
  assert.match(said.client, /Part of this law changes on November 20, 2027/);
});
test('the fee for child victims goes by the conviction or by the day of acceptance', async () => {
  /* Act 84 of 2026, §§ 2, 3 and 10: from April 20, 2027. An offense or a plea from before that day is not settled. */
  const id = 'cost-child-victim',
    /* § 3121(a)(1) stands in 42 Pa.C.S. § 9799.14, which § 2 of the act names. */
    lineOf = M.getIndex().list.find(e => /§ 3121\(a\)\(1\)/.test(e.cite)).id,
    at = dates => ruleOf(M.caseView(caseOf([charge(lineOf)], { dates })), id),
    /* The offenses below are of April 2027. A day that is still to come is no day of an offense, so today stands after them here. What the act says for each day is the same. */
    since = dates => ruleOf(M.caseView(caseOf([charge(lineOf)], { dates, now: '2027-06-02T09:00' })), id);
  assert.ok(at({}), 'a blank day shows the rule with its condition');
  assert.equal(at({ hearing: '2027-04-19', sentencing: '2027-04-19' }), undefined);
  /* A plea before that day and a sentence on or after it: the act does not say. */
  assert.equal(at({ hearing: '2027-04-19', sentencing: '2027-06-01' }).status, 'review');
  assert.match(
    at({ hearing: '2027-04-19', sentencing: '2027-06-01' }).change.text,
    /a plea before that day and a sentence on or after it/,
  );
  assert.ok(at({ hearing: '2027-04-19' }), 'the day of sentencing is still open');
  /* Every event on or after the day: nothing is left to wait for. The text was read before that day, so the page asks to confirm it. */
  const on = since({ hearing: '2027-04-20', sentencing: '2027-06-01', offense: '2027-04-20' });
  assert.deepEqual([on.status, on.change.state], ['yes', 'ahead']);
  assert.match(on.change.text, /read before that day\. Confirm it/);
  assert.equal(since({ hearing: '2027-04-20', sentencing: '2027-06-01', offense: '2027-04-19' }).status, 'review');
  assert.equal(at({ program: '2027-04-19' }), undefined, 'accepted before that day');
  assert.ok(since({ program: '2027-04-20', offense: '2027-04-20' }));
  assert.equal(since({ program: '2027-04-20', offense: '2027-04-01' }).status, 'review');
  /* The day of sentencing alone decides nothing here. */
  assert.ok(at({ sentencing: '2027-01-05' }));
  /* One of the two days is enough, so a report asks for the one or the other and names the fee once. */
  const asked = async dates =>
    /Not entered:.*?20, 2027\)\./.exec((await everywhere(caseOf([charge(lineOf)], { dates }))).short)?.[0];
  assert.equal(
    await asked({ offense: '2026-10-01' }),
    'Not entered: the day of the plea hearing or of acceptance into a program. These changes in the law turn on it: Child Victim Recovery Fee (April 20, 2027).',
  );
  assert.match(
    await asked({}),
    /^Not entered: the day of the offense and the day of the plea hearing or of acceptance into a program\. These changes in the law turn on them: Eighth Edition of the sentencing guidelines \(Jan\. 1, 2024\); .*Child Victim Recovery Fee \(April 20, 2027\)\.$/,
  );
  assert.equal(await asked({ offense: '2026-10-01', program: '2026-12-20' }), undefined, 'one of the two is enough');
});
test('separate days for the license, the release and the sentence decide separate outputs', async () => {
  const { useChanges, known, ofCount, outputsOf } = await Cur(),
    kept = known();
  /* Three made-up changes on one day, each with its own event. The copy holds only the older text. */
  const made = (id, event, rule) => ({
    id,
    title: id,
    date: '2028-02-01',
    event,
    what: id,
    held: 'before',
    lines: [],
    rules: [rule],
    outputs: ['demo'],
    authority: [{ cite: 'DEMO ONLY', url: '', status: 'future' }],
  });
  try {
    useChanges(
      {
        checked: '2026-12-25',
        changes: [
          made('demo-license', 'license', 'r-license'),
          made('demo-release', 'release', 'r-release'),
          made('demo-sentence', 'sentencing', 'r-sentence'),
        ],
        authorities: [],
        sources: [],
        postings: [],
      },
      '2026-12-23',
    );
    const rules = ['r-license', 'r-release', 'r-sentence'],
      at = days =>
        Object.fromEntries(
          Object.entries(outputsOf({ line: '', rules, days }).rules).map(([k, x]) => [k.slice(2), x.state]),
        );
    assert.deepEqual(at({ license: '2028-02-01', release: '2028-01-31', sentencing: '2028-01-31' }), {
      license: 'crosses',
      release: 'good',
      sentence: 'good',
    });
    assert.deepEqual(at({ license: '2028-01-31', release: '2028-02-01', sentencing: '2028-01-31' }), {
      license: 'good',
      release: 'crosses',
      sentence: 'good',
    });
    assert.deepEqual(at({ license: '2028-01-31', release: '2028-01-31', sentencing: '2028-02-01' }), {
      license: 'good',
      release: 'good',
      sentence: 'crosses',
    });
    assert.deepEqual(
      at({ sentencing: '2028-01-31' }),
      { license: 'date', release: 'date', sentence: 'good' },
      'a day that is missing is asked for, never taken from another event',
    );
    assert.equal(ofCount({ rules, days: {} }).marks.length, 3);
  } finally {
    useChanges(kept, kept.checked);
  }
});

/* ---- (c) a change that this copy does not hold, or has not checked ---- */
test('a later text that this copy does not hold leaves no definite result from its first day', async () => {
  /* 12 C.F.R. § 314.1(b)(2): the amounts are adjusted on October 1, 2027, and the later amounts are not known.
     Until December 27, 2026 this test also used Act 87 of 2026, which nobody had opened. It has been read since. It goes by the day of a suspicion and leaves line L1189 and the rules on a founded report alone (review-42.test.mjs). */
  const at = d =>
      caseOf([charge(595)], { dates: { hearing: d }, profile: { licensed: true, boards: ['job:banking'] } }),
    bank = d => ruleOf(M.caseView(at(d)), 'banking-dishonesty-misdemeanor');
  assert.equal(bank('2027-09-30').change || null, null);
  assert.equal(bank('2027-10-01').status, 'review');
  assert.equal(bank('2027-10-01').change.state, 'crosses');
  assert.match(bank('2027-10-01').change.text, /does not hold the later text/);
  assert.match(bank('2027-10-01').change.text, /October 1, 2027/);
  const said = await everywhere(at('2027-10-01'));
  for (const k of ['short', 'full']) assert.match(said[k], /October 1, 2027, by the day of the plea or verdict/, k);
  assert.match(said.client, /Part of this law changes on October 1, 2027\. Ask your lawyer before you rely on it/);
});
test('the preview of a report begins with what may not be relied on, right below its figures', async () => {
  const { outputOf } = await server.ssrLoadModule('/src/app/output.js'),
    says = (s, kind) => outputOf(kind, s, M.caseView(s)).risks.map(flat);
  for (const kind of ['short', 'full', 'client']) {
    /* The amounts for bank work change on October 1, 2027, and nobody can know them yet. Act 87 of 2026, which stood here, has been read since. */
    const day = d => says(caseOf([charge(595)], { now: '2027-10-05T10:00', dates: { hearing: d } }), kind);
    assert.match(day('2027-10-01')[0], /October 1, 2027.*This app does not hold the law for that day/, kind);
    assert.doesNotMatch(day('2027-09-30').join(' '), /does not hold the law/, kind);
    /* An offense from before the Eighth Edition beside one that it covers. */
    const old = says(
      caseOf([charge(98), charge(430, { offenseDate: '2023-12-31' })], { dates: { offense: '2024-06-01' } }),
      kind,
    );
    assert.match(old[0], /^Charge 2 is not calculated, because of the day of the offense/, kind);
    assert.match(old[1], /January 1, 2024.*Outside this app/, kind);
  }
});
test('a change that passed after the check marks what it touches, even inside 60 days', async () => {
  /* Act 18 of 2026, police animals: December 26, 2026, a Saturday. The rules were compared with their sources on December 23, 2026. */
  words('L1010', /5548/);
  const { noticesFor } = await App(),
    at = (now, offense) => caseOf([line('L1010', offense ? { offenseDate: offense } : {})], { now }),
    passed = s => noticesFor(s).some(n => n.id === 'passed');
  assert.equal(passed(at('2026-12-25T23:59')), false);
  assert.equal(passed(at('2026-12-26T00:00')), true, 'the first minute of the first day');
  /* One change, or two with the plea rule of January 1, 2027. */
  const full = now => noticesFor(at(now)).find(n => n.id === 'passed').text;
  assert.match(full('2026-12-26T00:00'), /^One known change .* The statements it touches are marked\.$/);
  assert.match(full('2027-01-01T00:00'), /^2 known changes .* The statements they touch are marked\.$/);
  const id = 'civ-restitution-police-animal',
    m = ruleOf(M.caseView(at('2026-12-27T09:00')), id);
  assert.match(m.change.text, /took effect after this copy was checked/);
  /* An offense from before the change stays as it was. */
  assert.equal(ruleOf(M.caseView(at('2026-12-27T09:00', '2026-12-25')), id).change || null, null);
  assert.equal(ruleOf(M.caseView(at('2026-12-29T09:00', '2026-12-28')), id).change.state, 'ahead');
  for (const kind of ['short', 'full', 'client']) {
    const said = (await pages(kind, at('2026-12-27T09:00'))).join(' ');
    assert.match(said, /One change in the law since the check on Dec\. 23, 2026/, kind + ', at the foot');
  }
  const said = await everywhere(at('2026-12-27T09:00'));
  for (const k of ['short', 'full']) assert.match(said[k], /Police animals of the Office of Attorney General/, k);
  /* Which of the two days starts the act is not settled, so both stand wherever the start is printed. */
  assert.match(said.client, /Part of this law changed on December 26 or December 28, 2026/);
});
test('a law passed in between that this copy never read stops the result, on day 1 and not only after 60 days', async () => {
  /* A made-up act of January 4, 2027 that changes a mandatory minimum, in a copy of the table that is changed in memory. */
  const demo = {
    id: 'demo-act',
    title: 'Demo act',
    date: '2027-01-04',
    event: 'offense',
    what: 'A made-up act.',
    held: 'before',
    lines: ['L0098'],
    rules: ['fa-fed-g1'],
    outputs: ['minimum', 'firearms'],
    authority: [{ cite: 'DEMO ONLY', url: 'https://example.org/', status: 'future' }],
    verified: { by: 'DEMO ONLY', on: '2026-12-25' },
    test: '',
  };
  const got = await inThread(
    { edits: [{ file: 'rules/changes.json', from: '"changes": [', to: `"changes": [${JSON.stringify(demo)},` }] },
    async (r, days) => {
      const { M } = r,
        out = {};
      for (const [k, facts, now] of days) {
        const c = {
            label: 'DEMO ONLY',
            prs: '1',
            profile: {},
            side: 'charged',
            now,
            charges: [{ uid: 'c1', spec: { offense: 98 }, facts: M.blankFactsOf(facts), own: null }],
          },
          v = M.caseView(c),
          x = v.views[0];
        out[k] = {
          closed: !!(x.row.none && x.row.none.closed),
          stop: x.row.none && x.row.none.stop,
          text: x.row.none ? x.row.none.text : '',
          range: x.range && x.range.words,
          gun: (v.consequences.find(m => m.rule.id === 'fa-fed-g1') || {}).status || '',
          short: (await r.report('short', c)).flat().join(' '),
          client: (await r.report('client', c)).flat().join(' '),
        };
      }
      return out;
    },
    [
      ['before', { offenseDate: '2027-01-03' }, '2027-01-05T09:00'],
      ['after', { offenseDate: '2027-01-04' }, '2027-01-05T09:00'],
      ['blank', {}, '2027-01-05T09:00'],
      ['early', {}, '2027-01-03T09:00'],
    ],
  );
  assert.equal(got.before.closed, false);
  assert.ok(got.before.range);
  assert.equal(got.before.gun, 'yes');
  assert.equal(got.after.closed, true, 'a figure has no law behind it, so none is printed');
  assert.equal(got.after.range, null);
  assert.match(got.after.text, /January 4, 2027/);
  assert.match(got.after.text, /does not hold the later text/);
  assert.doesNotMatch(got.after.short, /20 years/);
  assert.doesNotMatch(got.after.client, /20 years/);
  /* With no day entered the older result stands, and says that the law has changed since. */
  assert.equal(got.blank.closed, false);
  assert.match(got.blank.short, /Demo act: the law changed on January 4, 2027/);
  assert.match(got.blank.short, /took effect after this copy was checked/);
  assert.match(got.early.short, /Demo act: the law changes on January 4, 2027/);
});
test('a change that touches no output marks nothing', async () => {
  const { currencyOf } = await App(),
    idle = TABLE().changes.filter(c => !c.outputs.length);
  assert.ok(idle.length >= 8);
  const s = caseOf([charge(2034, { restoration: '2026-12-01' }), line('L0124')], {
      dates: { offense: '2028-05-01', sentencing: '2028-05-02' },
      /* Today and the sentence stand after the offense, or neither charge would have figures. */
      now: '2028-05-02T09:00',
    }),
    touched = new Set(currencyOf(s, M.caseView(s)).touching.map(t => t.change.id));
  for (const c of idle) assert.ok(!touched.has(c.id), c.id);
});
test('a change this app does not state is listed and marks no rule', () => {
  const none = TABLE().changes.filter(c => c.held === 'none');
  assert.deepEqual(none.map(c => c.id).sort(), [
    /* Act 46 of 2026, unlawful towing, has lines of its own since December 27, 2026 (review-42.test.mjs). 56 Pa.B. 8223 is a records rule that no figure turns on. */
    'act-36-2026-early',
    'act-89-2026',
    'dhs-records-2026',
    'marijuana-2026',
  ]);
  for (const c of none) assert.deepEqual([c.rules, c.lines], [[], []], c.id);
  /* 91 Fed. Reg. 22714 (Apr. 28, 2026) moved state-licensed medical marijuana to Schedule III. */
  assert.match(change('marijuana-2026').what, /This app does not say what that means/);
});
test('a later posting is not a change in the law', async () => {
  /* Pa.R.Crim.P. 590 was published August 15, 2026 and applies to hearings from January 1, 2027. The Northampton order is dated December 14, 2026 and was printed December 26, 2026; Pa.R.J.A. 103(d)(5)(iii) counts 30 days from the printing. */
  const { sideOf } = await Cur(),
    rule = change('rule-590-2027'),
    order = change('northampton-pfa-2026');
  assert.equal(rule.posted, '2026-08-15');
  assert.equal(sideOf(rule, '2026-08-16'), 'before');
  assert.equal(sideOf(rule, '2026-12-31'), 'before');
  assert.equal(sideOf(rule, '2027-01-01'), 'after');
  assert.equal(order.posted, '2026-12-26');
  assert.deepEqual(
    [order.date, order.until],
    ['2026-12-14', '2027-01-24'],
    'both days stay until an attorney has decided',
  );
  assert.equal(sideOf(order, '2026-12-13'), 'before');
  assert.equal(sideOf(order, '2026-12-20'), 'open');
  assert.equal(sideOf(order, '2027-01-25'), 'after');
  /* A copy of the table without the posting days gives the same states. */
  const { useChanges, known, judge } = await Cur(),
    kept = known(),
    days = ['', '2026-08-20', '2026-12-31', '2027-01-01', '2027-02-01'],
    all = () => known().changes.map(c => days.map(d => judge(c, Object.fromEntries(EVENTS.map(e => [e, d]))).state));
  const was = all();
  try {
    const T = TABLE();
    useChanges({ ...T, changes: T.changes.map(({ posted, ...c }) => c) }, kept.checked);
    assert.deepEqual(all(), was);
  } finally {
    useChanges(kept, kept.checked);
  }
});

/* ---- (d) the age of the copy ---- */
test('sixty days after the check the copy is not yet old, on day 61 it is, and the hour does not count', async () => {
  const { ageOf } = await Cur(),
    { noticesFor, sourcesLine } = await App();
  /* December 23, 2026 and 60 days: February 21, 2027. */
  assert.deepEqual(ageOf('2026-12-23', '2027-02-21'), { state: 'fresh', days: 60 });
  assert.deepEqual(ageOf('2026-12-23', '2027-02-22'), { state: 'old', days: 61 });
  const ids = now => noticesFor({ now, dates: {} }).map(n => n.id);
  assert.ok(!ids('2027-02-21T00:01').includes('old'));
  assert.ok(!ids('2027-02-21T23:59').includes('old'));
  assert.ok(ids('2027-02-22T00:00').includes('old'));
  assert.match(
    sourcesLine({ now: '2027-02-22T00:00', dates: {} }),
    /That was 61 days ago\. Check for changes in the law/,
  );
  assert.doesNotMatch(sourcesLine({ now: '2027-02-21T23:59', dates: {} }), /days ago/);
  /* Across the change of the clocks a day is still a day. */
  assert.equal(ageOf('2027-03-01', '2027-04-30').days, 60);
});
test('a device whose day lies before the check is told to check the clock', async () => {
  const { ageOf, passedSince } = await Cur(),
    { noticesFor } = await App();
  assert.equal(ageOf('2026-12-23', '2026-12-23').state, 'fresh');
  assert.equal(ageOf('2026-12-23', '2026-12-22').state, 'clock');
  assert.deepEqual(passedSince('2026-12-23', '2026-12-22'), []);
  const l = noticesFor({ now: '2026-12-22T23:59', dates: {} });
  assert.deepEqual(
    l.map(n => n.id),
    ['clock'],
  );
  assert.match(l[0].text, /Check the clock/);
  for (const kind of ['short', 'full', 'client'])
    assert.match(
      (await pages(kind, caseOf([charge(430)], { now: '2020-01-01T08:00' }))).join(' '),
      /Check the clock on this device/,
      kind,
    );
});
test('every page of every report says how old the copy is and that it is a draft', async () => {
  for (const kind of ['short', 'full', 'client']) {
    const fresh = await pages(kind, caseOf([charge(98), charge(2034)], { now: '2026-12-25T10:00' })),
      old = await pages(kind, caseOf([charge(98), charge(2034)], { now: '2027-02-22T10:00' }));
    assert.ok(fresh.length && old.length);
    fresh.forEach((t, i) => {
      assert.match(t, /Colloquy \d+\.\d+\.\d+(?:-dev)?, version [0-9a-f]{8}/, `${kind}, page ${i + 1}`);
      assert.match(t, /Sources checked Dec\. 23, 2026/, `${kind}, page ${i + 1}`);
      assert.match(t, /not yet approved by an attorney/, `${kind}, page ${i + 1}`);
    });
    old.forEach((t, i) =>
      assert.match(
        t,
        /\d changes in the law since the check on Dec\. 23, 2026, 61 days ago\./,
        `${kind}, page ${i + 1}`,
      ),
    );
  }
});
test('one line holds the gravest point, the age and the failed look, so none of them hides another', async () => {
  const { headline, noticesFor } = await App(),
    { updateNotice } = await server.ssrLoadModule('/src/app/update.js'),
    line = (now, state) => headline(noticesFor({ now, dates: {} }, state ? updateNotice({ state, last: '' }) : null));
  assert.equal(line('2026-12-25T09:00'), '', 'nothing is wrong yet');
  for (const state of ['offline', 'timeout', 'server']) {
    assert.equal(
      line('2026-12-25T09:00', state),
      'Updates could not be checked. This copy was checked on Dec. 23, 2026.',
      state,
    );
    /* Act 18 of 2026 took effect on December 26, 2026, three days after the check. */
    assert.equal(
      line('2026-12-26T09:00', state),
      'One change in the law since the check on Dec. 23, 2026. Updates could not be checked.',
      state,
    );
    assert.match(
      line('2027-02-22T09:00', state),
      /^\d changes in the law since the check on Dec\. 23, 2026, 61 days ago\. Updates could not be checked\.$/,
      state,
    );
    assert.equal(
      line('2026-12-22T09:00', state),
      'Check the clock on this device. Updates could not be checked.',
      state,
    );
  }
  assert.equal(line('2026-12-26T09:00', 'ok'), 'One change in the law since the check on Dec. 23, 2026.');
  assert.match(line('2026-12-26T09:00', 'newer'), /since the check on Dec\. 23, 2026\. A newer copy is out\.$/);
  assert.match(line('2027-02-21T09:00'), /since the check on Dec\. 23, 2026\.$/, 'day 60 is not yet old');
  /* A copy that never looks says so in every state, on the screen and on paper. */
  const { ageLine } = await Paper(),
    s = now => caseOf([charge(430)], { now }),
    never = { state: 'never', at: 0, last: '' };
  assert.deepEqual(ageLine(s('2026-12-25T09:00'), never), {
    stop: false,
    text: 'Sources checked Dec. 23, 2026. No update check.',
  });
  assert.deepEqual(ageLine(s('2026-12-26T09:00'), never), {
    stop: true,
    text: 'One change in the law since the check on Dec. 23, 2026. No update check.',
  });
  assert.deepEqual(ageLine(s('2026-12-25T09:00'), { state: 'ok', at: 1, last: '2026-12-25' }), {
    stop: false,
    text: 'Sources checked Dec. 23, 2026.',
  });
  for (const kind of ['short', 'full', 'client'])
    for (const t of await pages(kind, s('2026-12-26T09:00')))
      assert.match(t, /One change in the law since the check on Dec\. 23, 2026\. No update check\./, kind);
});
test('no page says that the law is current', async () => {
  const BLANKET =
      /\b(?:law|rules?|sources?|statutes?|guidelines) (?:is|are) (?:fully |all )?(?:current|up to date|verified|validated)\b|\b(?:current as of|verified law|law current|up-to-date law)\b/i,
    { reader } = await import('../tools/words.mjs'),
    r = await reader(server),
    said = { ...(await r.alone()), ...(await r.surfaces(caseOf([charge(98), charge(2034)]))) };
  let read = 0;
  for (const [where, x] of Object.entries(said))
    for (const t of [...x.seen, ...x.said]) {
      read++;
      const s = flat(t).replace(/does not say that the law is current/g, '');
      assert.doesNotMatch(s, BLANKET, where);
      assert.doesNotMatch(s, /\breviewed (?:on|by an attorney)\b|An attorney reviewed/i, where);
    }
  assert.ok(read > 500);
});

/* ---- (e) approvals ---- */
const ID = 'lic-dui-18',
  OTHER = 'interlock-required';
/* A mocked approval of one rule as it stands now. Nothing is written to a file. */
const mock = async (o = {}) => {
  const { printOf } = await server.ssrLoadModule('/src/app/versions.js');
  return { [ID]: { by: 'DEMO ONLY', date: '2026-12-25', print: { ...printOf(ID) }, ...o } };
};
test('a date for the whole file certifies nothing, on any page', async () => {
  const file = JSON.parse(read('content/approval.json'));
  assert.equal(file.date, '');
  assert.ok(!file.rules && !file.release);
  assert.doesNotMatch(file.note, /every draft notice/i);
  assert.match(file.note, /certif/i);
  const got = await inThread(
    { edits: [{ file: 'content/approval.json', from: '"date": ""', to: '"date": "2026-12-25"' }] },
    async r => {
      const c = {
          label: 'DEMO ONLY',
          prs: '1',
          profile: {},
          side: 'charged',
          now: '2026-12-25T10:00',
          charges: [{ uid: 'c1', spec: { offense: 2034 }, facts: r.M.blankFactsOf(), own: null }],
        },
        a = await r.server.ssrLoadModule('/src/app/approval.js'),
        all = { ...(await r.alone()), ...(await r.surfaces(c)) };
      return {
        notice: a.notice(),
        rule: a.statusOf('lic-dui-18').state,
        said: Object.values(all)
          .flatMap(x => x.seen)
          .join(' '),
      };
    },
  );
  assert.match(got.notice, /not yet approved by an attorney/);
  assert.equal(got.rule, 'none');
  assert.doesNotMatch(got.said, /reviewed (?:on )?December|An attorney reviewed|Rules reviewed/);
  assert.match(got.said, /not yet approved by an attorney/);
});
test('an approval holds for one rule, its words for the client, its tests and this engine, and for nothing else', async () => {
  const { statusOf } = await Approval(),
    good = await mock();
  assert.equal(statusOf(ID, good).state, 'current');
  assert.match(statusOf(ID, good).text, /^Approved by DEMO ONLY on December 25, 2026 for this text/);
  assert.equal(statusOf(OTHER, good).state, 'none', 'the rule beside it stays a draft');
  assert.match(statusOf(OTHER, good).text, /^Draft, not yet approved by an attorney\.$/);
  const print = good[ID].print,
    PART = {
      law: /legal text changed/,
      when: /predicate changed/,
      client: /client sentence changed/,
      tests: /linked tests changed/,
      engine: /engine changed/,
    };
  for (const [k, re] of Object.entries(PART)) {
    const s = statusOf(ID, await mock({ print: { ...print, [k]: 'x', all: 'x' } }));
    assert.equal(s.state, 'stale', k);
    assert.match(s.text, /^Draft, not yet approved by an attorney\./, k);
    assert.match(s.text, re, k);
  }
  /* No name, no real day, no print, or a rule that is not in this copy. */
  for (const o of [
    { by: '' },
    { date: '' },
    { date: 'yes' },
    { date: '2026-02-30' },
    { print: undefined },
    { print: {} },
  ])
    assert.notEqual(statusOf(ID, await mock(o)).state, 'current', JSON.stringify(o));
  assert.notEqual(
    statusOf('no-such-rule', { 'no-such-rule': { by: 'DEMO ONLY', date: '2026-12-25' } }).state,
    'current',
  );
});
test('a changed rule and a changed client sentence bring the draft notice back for that rule alone', async () => {
  const { printOf } = await server.ssrLoadModule('/src/app/versions.js'),
    two = Object.fromEntries([ID, OTHER].map(id => [id, { by: 'DEMO ONLY', date: '2026-12-25', print: printOf(id) }])),
    say = JSON.parse(read('content/plain.json')),
    rule = JSON.parse(read('rules/driving.json')).rules.find(r => r.id === ID),
    find = (o, k) => {
      for (const x in o) {
        if (x === k) return o[x];
        if (o[x] && typeof o[x] === 'object') {
          const y = find(o[x], k);
          if (y) return y;
        }
      }
      return null;
    },
    client = find(say, ID).say;
  const run = edits =>
    inThread(
      { edits },
      async (r, two) => {
        const { statusOf } = await r.server.ssrLoadModule('/src/app/approval.js');
        return Object.fromEntries(Object.keys(two).map(id => [id, statusOf(id, two)]));
      },
      two,
    );
  const same = await run([]);
  assert.deepEqual(
    Object.values(same).map(s => s.state),
    ['current', 'current'],
  );
  const law = await run([
    { file: 'rules/driving.json', from: JSON.stringify(rule.title), to: JSON.stringify(rule.title + ' or more') },
  ]);
  assert.equal(law[ID].state, 'stale');
  assert.match(law[ID].text, /legal text changed/);
  assert.equal(law[OTHER].state, 'current');
  assert.notEqual(law[ID].version, same[ID].version, 'the version beside the rule changes with it');
  assert.equal(law[OTHER].version, same[OTHER].version);
  const row = read('content/plain.json')
      .split('\n')
      .find(l => l.includes(`"${ID}"`)),
    words = await run([
      {
        file: 'content/plain.json',
        from: row,
        to: row.replace(JSON.stringify(client).slice(1, -1), 'You lose your license.'),
      },
    ]);
  assert.equal(words[ID].state, 'stale');
  assert.match(words[ID].text, /client sentence changed/);
  assert.equal(words[OTHER].state, 'current');
});
test('each rule on a page and in the full report shows its own version and state', async () => {
  const { statusOf } = await Approval(),
    { reader } = await import('../tools/words.mjs'),
    r = await reader(server),
    s = caseOf([charge(2034)]),
    all = await r.surfaces(s),
    v = M.caseView(s);
  let seen = 0;
  for (const m of v.consequences.filter(m => m.area === 'driving')) {
    const { version } = statusOf(m.rule.id);
    assert.match(version, /^[0-9a-f]{8}$/);
    assert.ok(
      all.Driving.seen.some(t => t.startsWith(`Draft, version ${version}.`)),
      m.rule.id + ' on the screen',
    );
    assert.ok(
      all['Full report'].seen.join(' ').includes(`Draft, version ${version}.`),
      m.rule.id + ' in the full report',
    );
    seen++;
  }
  assert.ok(seen > 1);
});
test('a notice that can be due at once shows its own version too, on its sheet and in the full report', async () => {
  /* Aggravated assault, a person who has a gun, works with children and is under a protection order. */
  const { statusOf } = await Approval(),
    { reader } = await import('../tools/words.mjs'),
    r = await reader(server),
    s = caseOf([charge(98)], {
      now: '2027-03-03T09:00',
      events: [{ id: 'e1', kind: 'arrest', at: '2027-03-02T09:00' }],
      profile: { gun: true, children: true, childRole: ['employee'] },
    }),
    all = await r.surfaces(s),
    /* A row that only asks opens the private questions, and those are no rule. */
    due = M.caseView(s).duties.filter(d => d.status !== 'ask'),
    ids = due.map(d => d.rule);
  assert.deepEqual(ids, ['cps-notice', 'gun-plea']);
  for (const id of ids) {
    const { version } = statusOf(id),
      line = `Draft, version ${version}.`;
    assert.match(version, /^[0-9a-f]{8}$/, id);
    assert.ok(all[`Case: ${id}`].seen.includes(line), id + ' on its sheet');
    assert.ok(all['Full report'].seen.join(' ').includes(line), id + ' in the full report');
    assert.ok(!all['Client report'].seen.join(' ').includes(line), id + ' stays off the client’s sheet');
  }
});
test('with some statements approved, the client’s sheet marks the others as drafts', async () => {
  /* Nothing is approved now. One notice says so for all of them, and no single one carries a mark. */
  const { clientStatus } = await Approval(),
    none = clientStatus([[ID], [OTHER]]);
  assert.match(none.notice, /An attorney has not approved these statements yet/);
  assert.equal(none.mark([ID]) + none.mark([OTHER]), '');
  assert.equal(clientStatus([]).notice, none.notice, 'a sheet without a statement');
  const got = await inThread(
    {
      edits: [
        {
          file: 'content/approval.json',
          from: '"date": ""',
          to: `"date": "", "rules": ${JSON.stringify(await mock())}`,
        },
      ],
    },
    async r => {
      const c = {
        label: 'DEMO ONLY',
        prs: '1',
        profile: {},
        side: 'charged',
        now: '2026-12-25T10:00',
        charges: [{ uid: 'c1', spec: { offense: 2034 }, facts: r.M.blankFactsOf(), own: null }],
      };
      const { clientLines } = await r.server.ssrLoadModule('/src/app/plain.js'),
        x = clientLines(r.M.caseView(c), c.profile);
      return {
        paper: (await r.report('client', c)).flat().join(' '),
        rows: [...x.groups.flatMap(g => g.rows), ...x.help].map(k => [k.text, k.rules]),
      };
    },
  );
  const said = flat(got.paper);
  assert.match(
    said,
    /An attorney has approved some of these statements\. The ones marked “Draft” are not approved yet\./,
  );
  /* The one that rests on the approved rule alone has no mark, and every other one has it. */
  let bare = 0;
  for (const [text, from] of got.rows) {
    const at = said.indexOf(flat(text));
    assert.ok(at >= 0, 'not on the sheet: ' + text);
    const marked = said.startsWith(' (Draft)', at + flat(text).length);
    assert.equal(marked, !(from.length === 1 && from[0] === ID), text);
    if (!marked) bare++;
  }
  assert.equal(bare, 1);
  assert.match(said, /Immigration \(Draft\)/);
});

/* ---- (f) decisions and sources ---- */
test('a decision under review, a proposed rule and an act that was not opened say so beside their names', async () => {
  const { labelOf, authorityOf } = await Cur();
  for (const [cite, label] of [
    ['Commonwealth v. Oglesby, 2026 PA Super 62', 'review granted'],
    ['Commonwealth v. Clayborne, 2026 PA Super 61', 'review granted'],
    ['Commonwealth v. Goodwin, 2026 PA Super 54', 'en banc pending'],
    ['Commonwealth v. Jones, 2026 PA Super 283, slip op. 18', 'further review open'],
    ['In re Tarselli, 2026 PA Super 284', 'further review open'],
    /* Act 87 of 2026 stood here until it was read on December 27, 2026. */
    ['56 Pa.B. 8223 (December 26, 2026)', 'not opened'],
    ['37 Pa. Code § 80.1, 56 Pa.B. 6490', 'proposed'],
  ])
    assert.equal(labelOf(cite), label, cite);
  assert.equal(labelOf('18 Pa.C.S. § 2706'), '');
  assert.equal(labelOf('37 Pa. Code § 80.1, 56 Pa.B. 6490 (proposed)'), '', 'a label is not said twice');
  assert.ok(authorityOf('Commonwealth v. Goodwin, 2026 PA Super 54').note);
  /* “At a glance” in the short report prints only the first authority of a rule, without a label. So none of those may need one. */
  for (const r of rules) assert.equal(labelOf((r.authority || [])[0]?.cite), '', r.id);
  /* Everything the app cites from this list carries its label where it is printed. */
  const { reader } = await import('../tools/words.mjs'),
    r = await reader(server),
    said = Object.values(await r.alone()).flatMap(x => x.seen);
  for (const [name, label] of [
    ['2026 PA Super 62', 'review granted'],
    ['2026 PA Super 61', 'review granted'],
    ['2026 PA Super 54', 'en banc pending'],
  ])
    for (const t of said)
      for (const m of t.matchAll(new RegExp(name + '\\b', 'g')))
        assert.match(
          t.slice(m.index, m.index + 160),
          new RegExp(label),
          t.slice(Math.max(0, m.index - 60), m.index + 90),
        );
});
test('an act that could not be opened is never proof that nothing changed', async () => {
  /* The records rule of the Department of Human Services, 56 Pa.B. 8223. Act 87 of 2026 stood here until it was read on December 27, 2026. */
  const c = change('dhs-records-2026');
  assert.equal(c.authority[0].status, 'not opened');
  assert.equal(c.held, 'none');
  assert.match(c.verified.by, /was not opened/);
  assert.match(c.what, /It was not opened for this copy/);
  const { judge, known } = await Cur(),
    k = known().changes.find(x => x.id === 'dhs-records-2026');
  assert.notEqual(judge(k, {}).state, 'good', 'the app never says that this law is covered');
});
test('how far a federal source had been published is stated, and is not read as “no change”', async () => {
  const { lagOf } = await Cur(),
    { lagLine } = await Paper(),
    usc = TABLE().sources.find(s => s.id === 'usc');
  /* The Code was complete through Pub. L. 119-162, except 119-155, and the official list of acts already ran to 119-164. */
  assert.match(usc.through, /119-162/);
  assert.match(usc.through, /except Pub\. L\. 119-155/);
  assert.match(usc.note, /119-164/);
  assert.deepEqual(
    lagOf(['18 U.S.C. § 922(g)(1)', '18 Pa.C.S. § 6105']).map(s => s.id),
    ['usc'],
  );
  assert.deepEqual(
    lagOf(['12 C.F.R. § 303.227', 'Matter of A-V-O-, 30 I&N Dec. 44 (BIA 2026)'])
      .map(s => s.id)
      .sort(),
    ['bia', 'cfr'],
  );
  const s = caseOf([charge(98)]),
    full = (await pages('full', s)).join(' ');
  assert.match(lagLine(M.caseView(s)), /United States Code, through Pub\. L\. 119-162/);
  assert.match(full, /United States Code, through Pub\. L\. 119-162/);
  assert.match(full, /Later laws and decisions are not in this copy/);
  /* Each rule that rests on a federal text names the day itself, on its card and in the full report. 18 U.S.C. § 922(g)(1) with 27 C.F.R. § 478.11: the Code is the older of the two. */
  const { federalThrough } = await App(),
    of = (...cites) => federalThrough({ authority: cites.map(cite => ({ cite })) });
  assert.equal(of('18 U.S.C. § 922(g)(1)', '27 C.F.R. § 478.11'), 'Federal text as published through Dec. 17, 2026.');
  assert.equal(of('12 C.F.R. § 303.227'), 'Federal text as published through Dec. 22, 2026.');
  assert.equal(of('18 Pa.C.S. § 6105', '204 Pa. Code § 303a.3(b)(4)'), '');
  const { reader } = await import('../tools/words.mjs'),
    said = Object.values(await (await reader(server)).surfaces(s)).flatMap(x => x.seen);
  const { statusOf } = await Approval();
  for (const r of M.caseView(s).consequences.map(m => m.rule)) {
    const l = federalThrough(r);
    assert.equal(!!l, /U\.S\.C\.|C\.F\.R\.|I&N Dec\./.test(r.authority.map(a => a.cite).join(' ')), r.id);
    /* The boards of a license share one list, and each stands there with its own version. */
    if (l && full.includes(`Draft, version ${statusOf(r.id).version}.`))
      assert.ok(full.includes(`Draft, version ${statusOf(r.id).version}. ${l}`), r.id);
  }
  assert.ok(said.some(t => /^Draft, version \w+\. Federal text as published through Dec\. 17, 2026\.$/.test(t)));
});
test('Jones: an acquittal under § 6106 with a count under § 6105 still open is left to the attorney, and moves no figure', async () => {
  /* Commonwealth v. Jones, 2026 PA Super 283 (Dec. 24, 2026): the claim was waived (slip op. 7–9), the defense had agreed to separate trials (14), and the first jury had not necessarily decided possession (10, 15–18). Commonwealth v. Wallace, 602 A.2d 345 (Pa. Super. 1992), where it had, was not opened. It is cited as Jones describes it. */
  const at = (cite, desc = /./) =>
      M.getIndex().list.find(e => !e.removed && e.cite.includes(cite) && desc.test(e.desc)).id,
    carry = at('§ 6106(a)(1)'),
    ban = at('§ 6105(a)(1)'),
    s = (a, b) => caseOf([charge(carry, {}, a ? { outcome: a } : {}), charge(ban, {}, b ? { outcome: b } : {})]),
    NOTE = /2026 PA Super 283/,
    noteOf = c => M.caseView(c).notes.find(n => NOTE.test(n.cite || ''));
  assert.ok(noteOf(s('acquitted', '')), 'an acquittal on one and the other open');
  for (const [a, b] of [
    ['', ''],
    ['withdrawn', ''],
    ['unknown', ''],
    ['', 'acquitted'],
    ['acquitted', 'acquitted'],
    ['acquitted', 'withdrawn'],
  ])
    assert.equal(noteOf(s(a, b)), undefined, `${a || 'open'} and ${b || 'open'}`);
  const n = noteOf(s('acquitted', ''));
  assert.match(n.text, /does not by itself end/);
  assert.match(n.text, /attorney/i);
  assert.match(n.text, /whether the defense asked for or agreed to separate trials/);
  assert.doesNotMatch(n.text, /\bis (?:not )?barred\b/);
  assert.match(n.cite, /Wallace, 602 A\.2d 345 \(Pa\. Super\. 1992\), as described in Jones$/);
  /* The figures of the count that is left are the ones it has alone. */
  const alone = M.caseView(caseOf([charge(ban)])).views[0],
    beside = M.caseView(s('acquitted', '')).views[1];
  assert.deepEqual(
    [beside.row.ogs, beside.range.words, beside.maxFull],
    [alone.row.ogs, alone.range.words, alone.maxFull],
  );
  /* It is a point for the lawyer, so the client's sheet leaves it out. */
  assert.doesNotMatch((await pages('client', s('acquitted', ''))).join(' '), /Jones|by itself end/);
  for (const k of ['short', 'full'])
    assert.match(
      (await pages(k, s('acquitted', ''))).join(' '),
      /2026 PA Super 283, slip op\. 7–18 \(further review open\)/,
      k,
    );
});
test('Tarselli: a weapon case from before the Eighth Edition is outside the app and changes no cell', async () => {
  /* In re Tarselli, 2026 PA Super 284: a robbery from 1992 and the weapon enhancement of the Third Edition. It reads nothing in 204 Pa. Code ch. 303a. */
  const robbery = M.getIndex().list.find(e => !e.removed && /§ 3701\(a\)\(1\)\(ii\)/.test(e.cite)).id,
    s = caseOf([charge(robbery, { dw: 'used', offenseDate: '1992-06-01' })]),
    v = M.caseView(s).views[0];
  assert.ok(v.row.none && v.row.none.closed);
  assert.equal(v.range, null);
  /* The same charge from 2024 keeps the point values of the printed matrix, § 303a.14 and § 303a.3(b)(5)(i). */
  const now = M.caseView(caseOf([charge(robbery, { dw: 'used', offenseDate: '2024-06-01' })])).views[0],
    plain = M.caseView(caseOf([charge(robbery, { offenseDate: '2024-06-01' })])).views[0];
  assert.ok(+now.row.ogs > +plain.row.ogs);
  assert.ok(
    TABLE().changes.every(c => !/Tarselli|Jones/.test(c.title)),
    'neither decision is a change that reaches an output',
  );
  const said = await everywhere(s);
  for (const [where, t] of every(said))
    assert.doesNotMatch(t, /deadly weapon enhancement of the Third Edition|§ 303\.10/, where);
});

/* ---- (g) one copy that fits together, and the look for a newer one ---- */
test('a rules file that does not fit the engine it came with is refused', async () => {
  const { fits, printOfData } = await server.ssrLoadModule('/src/app/fit.js');
  assert.deepEqual(fits(), [], 'this copy fits');
  /* The same files with one word, one figure or one rule changed after the build. */
  const got = await inThread(
    { edits: [{ file: 'rules/driving.json', from: '"checked": "2026-12-23"', to: '"checked": "2027-01-23"' }] },
    async r => (await r.server.ssrLoadModule('/src/app/fit.js')).fits(),
  );
  assert.deepEqual(got, ['rules/driving.json']);
  assert.notEqual(printOfData({ a: 1 }), printOfData({ a: 2 }));
  assert.equal(printOfData({ a: 1, b: [2] }), printOfData(JSON.parse('{"a":1,"b":[2]}')));
});
test('a look for a newer copy that failed is never read as “no change”', async () => {
  const { verdict, updateNotice, updateWords, LOOKS } = await server.ssrLoadModule('/src/app/update.js');
  assert.equal(verdict({ status: 200, body: { release: 'a' } }, 'a'), 'ok');
  assert.equal(verdict({ status: 200, body: { release: 'b' } }, 'a'), 'newer');
  for (const s of [500, 503, 404, 429]) assert.equal(verdict({ status: s, body: null }, 'a'), 'server', String(s));
  assert.equal(verdict({ status: 200, body: null }, 'a'), 'server', 'an answer that cannot be read');
  assert.equal(verdict({ status: 200, body: {} }, 'a'), 'server');
  assert.equal(verdict({ error: 'timeout' }, 'a'), 'timeout');
  assert.equal(verdict({ error: 'offline' }, 'a'), 'offline');
  for (const state of ['offline', 'timeout', 'server']) {
    const n = updateNotice({ state, last: '' });
    assert.match(n.text, /^Updates could not be checked\. This copy was checked on December 23, 2026\./, state);
    assert.doesNotMatch(n.text, /no change|up to date/i, state);
  }
  assert.match(updateNotice({ state: 'newer' }).text, /newer copy has been published/);
  assert.equal(updateNotice({ state: 'ok' }), null);
  assert.match(updateWords({ state: 'ok' }), /says nothing about changes in the law/);
  assert.match(updateWords({ state: 'never' }), /does not look for a newer one/);
  assert.equal(LOOKS, false, 'only the web version has an address to ask');
});

/* ---- (h) the tools ---- */
/* A copy of this project for others leaves out the two tools that print for the attorney. */
const PRINTS = fs.existsSync('tools/review-sheet.mjs');
test(
  'the printed sheet and the list of decisions show the state of each rule and approve nothing',
  {
    skip: !PRINTS && 'this copy does not hold the two tools',
  },
  () => {
    const run = (...a) => spawnSync(process.execPath, a, { encoding: 'utf8', maxBuffer: 1 << 28 }),
      dir = path.resolve('qa/out/review-19'),
      kept = ['review/attorney-review.html', 'review/decisions.csv'].map(f => [f, read(f)]);
    fs.mkdirSync(dir, { recursive: true });
    try {
      const sheet = path.join(dir, 'sheet.html'),
        csv = path.join(dir, 'decisions.csv');
      /* The tool ends with a fault while a sentence of the app is not on its list of words. That is another test's business. */
      let r = run('tools/review-sheet.mjs', '--out', sheet);
      assert.equal(r.stderr, '');
      const html = read(sheet),
        cards = html.split('<article id="').slice(1),
        cardOf = id => cards.find(c => c.startsWith(id + '"')) || '';
      /* Every rule and every notice has its own status and version, on its own card or on the card it shares with a rule of the same words. */
      const said = cards.filter(c => /<p class="id">/.test(c) && !c.startsWith('change-')),
        named = said.flatMap(c => /<p class="id">([^<]*)</.exec(c)[1].split(', '));
      assert.deepEqual([...named].sort(), [...rules, ...NOTICES()].map(x => x.id).sort());
      for (const c of said)
        assert.match(c, /<dt>Status<\/dt><dd>Draft, versions? [0-9a-f]{8}(, [0-9a-f]{8})*\./, c.slice(0, 80));
      /* The interlock rule names the change that waits for it, with the event that decides. */
      assert.match(
        cardOf('interlock-required'),
        /* The start is one day now, and no longer the two days of a weekend. */
        /November 20, 2027<\/a>, by the day of the license step/,
      );
      for (const c of TABLE().changes) assert.ok(cardOf('change-' + c.id), c.id);
      const places = new Set([...html.matchAll(/ id="([^"]+)"/g)].map(m => m[1]));
      for (const [, to] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(places.has(to), 'a link to nothing: #' + to);
      for (const no of [/Approved by [A-Z]/, /reviewed by an attorney/i, /approval date/i])
        assert.ok(!no.test(html), String(no));
      r = run('tools/decisions.mjs', '--out', csv);
      assert.equal(r.status, 0, r.stderr);
      const rows = read(csv).split('\n'),
        row = no => rows.find(x => x.includes(no)) || '';
      assert.match(rows[0], /"Status"/);
      /* Oglesby and Clayborne: appeal granted. Goodwin: the same question is before the court en banc. */
      assert.match(row('2026 PA Super 62'), /"review granted, 2026-10-06"/);
      assert.match(row('2026 PA Super 61'), /"review granted, 2026-10-20"/);
      assert.match(row('2026 PA Super 54'), /"en banc pending, /);
      for (const no of ['2026 PA Super 283', '2026 PA Super 284']) assert.match(row(no), /"further review open, /, no);
      assert.match(row('No. 1432 WDA 2019'), /"non-precedential"/);
      for (const [f, was] of kept) assert.equal(read(f), was, f + ' is left alone');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  },
);
test('the tool for versions lists the changes that reach a rule', () => {
  const say = id => spawnSync(process.execPath, ['tools/versions.mjs', id], { encoding: 'utf8' });
  let r = say(OTHER);
  assert.equal(r.status, 0, r.stderr);
  const changes = r.stdout.split('Known changes in the law that reach it:\n')[1] || '';
  /* One day now, and no longer the two days of a weekend. */
  assert.match(changes, /^ {2}November 20, 2027, by the day of the license step: /);
  assert.match(changes, /This copy holds the law on both sides of that day/);
  assert.match(r.stdout, /Approval: none recorded/);
  /* Where the table knows of none, the tool does not turn that into a statement about the law. */
  const none = rules.find(x => !TABLE().changes.some(c => c.rules.includes(x.id))).id;
  r = say(none);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /No change in rules\/changes\.json names it\. That does not mean that the law stands still\./);
});

/* ---- (i) the words that were corrected ---- */
test('reentry supervision: twelve months after a total minimum of four years, with its exceptions', async () => {
  /* 61 Pa.C.S. § 6137.2; Commonwealth v. Mumford, 2026 PA Super 31. */
  const r = rules.find(x => x.authority.some(a => /6137\.2/.test(a.cite)) && /reentry/i.test(x.title + x.text)),
    said = flat(`${r.text} ${r.needs || ''} ${r.relief || ''}`);
  assert.match(said, /4 years or more/);
  assert.match(said, /12 months/);
  assert.match(said, /not the RRRI minimum/);
  assert.match(said, /§ 9718\.5/);
  assert.ok(r.authority.some(a => /Mumford, 2026 PA Super 31/.test(a.cite)));
  const s = caseOf([charge(98)]),
    all = await everywhere(s);
  assert.match(all.short + all.full, /total minimum in state prison is four years or more/);
  assert.match(all.client, /If the Parole Board grants you parole during that same time in prison/);
});
test('the towing offense is named with what the statute leaves out', () => {
  /* 18 Pa.C.S. § 7332, Act 46 of 2026, in force December 17, 2026: fines only, no grade. The Commission has no line for it. Since December 27, 2026 the app has its fines (review-42.test.mjs), and until then this test asked for a note that it had none. */
  assert.ok(!M.getIndex().list.some(e => /§ 7332/.test(e.cite)));
  assert.match(
    JSON.parse(read('rules/sentencing.json')).coverage,
    /Unlawful towing, 18 Pa\.C\.S\. § 7332, in effect since December 17, 2026, is here with its fines.*states no grade and no jail term/,
  );
});
test('the guide says that earlier revocations count and that a sentence needs its findings', () => {
  const said = flat(strings(JSON.parse(read('content/guide.json'))).join(' '));
  assert.match(said, /the count does not reset/);
  assert.match(said, /Yarnish, 2026 PA Super 213/);
  assert.match(said, /Confinement without the required findings is an illegal sentence/);
});
