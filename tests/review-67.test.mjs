/* Faults that were found once the repairs of December 29, 2026 were joined: a ruled minimum beside the maximum of another result, ranges that a ruling hid, and sentences about a DUI that is held back which were not true of the case they stood in.
   None of these tests decides a question of law. Where a point is open, they ask that it is named and that no figure is made up for it.
   The figures were worked out by hand. 18 Pa.C.S. § 1103: at most 20 years for a first-degree felony and 10 for one of the second. 42 Pa.C.S. §§ 9714(a.1) and 9718.2(b): the maximum is twice the minimum, so 50 years with 25, and life with life. § 9720.2: life for trafficking with kidnapping, rape or IDSI. 75 Pa.C.S. § 3804: 48 hours for § 3802(b), 72 hours for § 3802(c), 90 days for its second offense. The ranges stand in the matrix of 204 Pa. Code § 303a.14. */
import fs from 'node:fs';
import { test, assert, M, server, done, flat, charge, caseOf, row } from './review/kit.mjs';
import { reader } from '../tools/words.mjs';
test.after(done);
const app = await reader(server),
  Saved = await server.ssrLoadModule('/src/app/saved.js'),
  { sayAnswer } = await server.ssrLoadModule('/src/app/spoken.js'),
  IMAGES = 1204, // § 6312(c), F-2, OGS 15
  ENDANGERS = 55, // § 2505(b), F-2, OGS 12
  ARSON = 340, // § 3301(a)(1)(ii), F-1, OGS 19
  BURGLARY = 393, // § 3502(a)(1)(i), F-1, OGS 15
  TRAFFICKING = [214, 2688], // § 3011(a)(2) and (a)(1), F-1, OGS 15
  RAPE = 244, // § 3121(a)(1), F-1
  PROMOTING = 2732, // § 5902(b), one line of it
  ROBBERY = 412, // § 3701(a)(1)(i), F-1
  THREATENS = 414, // § 3701(a)(1)(ii), F-1
  ASSAULT = 85, // § 2701(a)(1), M-2, two years
  A1 = 1927, // § 3802(a)(1), first offense
  B1 = 2014, // § 3802(b), first offense, .10 to less than .16
  C1 = 2031, // § 3802(c), first offense, at least .16
  C2 = 2034, // § 3802(c), second offense, five years
  C3 = 2038, // § 3802(c), third offense
  DEATH = 1773, // § 3735(a)(1)(i), F-2, three years and at most ten
  LOW = { bac: '.12' }, // fits § 3802(b), and lies under § 3802(c)
  HIGH = { bac: '.18' }, // fits § 3802(c), and lies over § 3802(b)
  MERGED = { outcome: 'merged' },
  UNKNOWN = { outcome: 'unknown' },
  /* [line, facts, more] for each charge. ruled: what the court ruled, on: for which charges. */
  make = (l, { ruled = {}, on = {}, offer, ...o } = {}) => {
    const one = ([id, facts = {}, more = {}], i) => ({
      ...charge(id, { dw: 'no', gang: 'no', dv: 'no', ...facts }, more),
      uid: more.uid || 'c' + (i + 1),
    });
    return caseOf(l.map(one), {
      prs: '2',
      prsBasis: 'record',
      dates: { offense: '2026-08-12', hearing: '', sentencing: '' },
      history: {
        violent: ruled.violent ? 'some' : 'none',
        sexual: ruled.sexual ? 'some' : 'none',
        dui: 'none',
        list: [],
        notice: { violent: ruled.violent && 'yes', sexual: ruled.sexual && 'yes' },
        ruling: ruled,
        covers: on,
      },
      ...(offer && { offer: offer.map(one) }),
      ...o,
    });
  },
  /* A list of charges and the same list from its end. at: the number of the nth charge of the first list. */
  turned = l => [
    [l, n => n],
    [[...l].reverse(), n => l.length + 1 - n],
  ],
  none = () => {},
  whole = state => ({ ...structuredClone(app.store.state.current), ...state }),
  seen = s => flat(s.seen.join(' ')),
  caseOn = state => seen(app.screen('Case', state, { tab: 'case' })),
  courtOn = state => seen(app.screen('Court', state, { tab: 'case' })),
  detailOn = (state, n) =>
    seen(
      app.screen(
        'Detail',
        state,
        { tab: 'case', open: { uid: state.charges[n - 1].uid } },
        { onBack: none, backLabel: 'Case' },
      ),
    ),
  areaOn = (state, id) => {
    const a = M.byArea(M.caseView(state).consequences).find(x => x.id === id);
    return seen(app.screen('AreaSheet', state, { tab: 'case' }, { a, title: 'DEMO ONLY', onClose: none }));
  },
  compareOn = state => seen(app.screen('Compare', state, { tab: 'case' }, { c: whole(state), onClose: none })),
  paper = async (kind, state) => (await app.report(kind, state)).map(p => flat(p.join(' '))),
  said = async state => ({
    Case: caseOn(state),
    'Court view': courtOn(state),
    'Short report': (await paper('short', state)).join(' '),
    'Full report': (await paper('full', state)).join(' '),
    'Client report': (await paper('client', state)).join(' '),
  }),
  times = (t, s) => t.split(s).length - 1,
  /* The other results in one row of the totals: [name, figure]. */
  others = (state, key) => (row(M.caseView(state), key).alts || []).map(a => [flat(M.altName(a)), flat(M.altText(a))]);

/* ---- a ruled minimum and the maximum beside it ---- */
const PAIR = /Mandatory minimum (25 years|10 years|life)\. Maximum (.*?)\. Fine/g;
test('each other result of a charge sets a ruled minimum beside the maximum that goes with it', () => {
  for (const [id, ruled, min, max] of [
    [IMAGES, { sexual: 'one' }, '25 years', '10 years, or 50 years or more under § 9718.2'],
    [IMAGES, { sexual: 'two' }, 'life', '10 years, or life under § 9718.2'],
    [ARSON, { violent: 'two' }, '25 years', '20 years, or 50 years or more under § 9714'],
    [BURGLARY, { violent: 'two' }, '25 years', '20 years, or 50 years or more under § 9714'],
    /* Twice ten years is what a first-degree felony carries in any case. */
    [ARSON, { violent: 'one' }, '10 years', '20 years'],
  ]) {
    const state = make([[id]], { ruled });
    for (const [where, text] of [
      ['Charge detail', detailOn(state, 1)],
      ['Court view', courtOn(state)],
    ]) {
      const pairs = [...text.matchAll(PAIR)].map(m => [m[1], m[2]]);
      assert.ok(pairs.length, `${id} ${where}`);
      for (const p of pairs) assert.deepEqual(p, [min, max], `${id} ${where}`);
    }
  }
  /* Without a ruling the ordinary maximum stands alone. */
  assert.match(detailOn(make([[IMAGES]]), 1), /No mandatory minimum found\. Maximum 10 years\. Fine/);
});
test('the scale of a charge says that it shows the ordinary maximum where a ruled minimum lies beyond it', () => {
  const scale = (id, ruled) => {
      const state = make([[id]], { ruled }),
        s = app.screen('Detail', state, { tab: 'case', open: { uid: 'c1' } }, { onBack: none, backLabel: 'Case' });
      return { seen: seen(s), said: flat(s.said.join(' ')) };
    },
    /* Half of ten years is five, and 25 years do not fit under it. */
    past = scale(IMAGES, { sexual: 'one' });
  assert.match(past.seen, /Under the ordinary maximum/);
  assert.match(past.said, /Highest minimum under the ordinary maximum 5 years\. Ordinary maximum 10 years/);
  assert.doesNotMatch(past.said, /Highest minimum the law allows/);
  /* Half of twenty years is ten, so the ruled ten years fit, and without a ruling nothing is beyond. */
  for (const s of [scale(ARSON, { violent: 'one' }), scale(ARSON, {})]) {
    assert.match(s.said, /Highest minimum the law allows 10 years\. Maximum 20 years/);
    assert.doesNotMatch(s.seen, /Under the ordinary maximum/);
  }
});

/* ---- what can change the ordinary range of a charge with a ruling ---- */
test('a ruling does not hide the results that change the ordinary range, in either order of the charges', async () => {
  /* Score 0: OGS 15 is 20 to 26 months, 16 is 24 to less than 30, 17 is 30 to 42, 18 is 36 to 48. OGS 12 is 9 to less than 12, which is added where the terms run one after the other: 24 + 9 and 30 + 12, 30 + 9 and 42 + 12, 36 + 9 and 48 + 12. */
  for (const [l, at] of turned([[IMAGES], [ENDANGERS]])) {
    const state = make(l, { prs: '0', ruled: { sexual: 'one' }, on: { sexual: ['c' + at(1)] } }),
      on = await said(state);
    assert.deepEqual(
      others(state, 'range').map(([name, t]) => [name, t.replace(/ \([^)]*\)/g, '')]),
      [
        [
          `With the nature of the images, a child known to the person or 51 to 200 images (charge ${at(1)}, § 9720.5)`,
          '24 to less than 30 months concurrent, 33 to less than 42 months consecutive',
        ],
        [
          `With 201 to 500 images (charge ${at(1)}, § 9720.5)`,
          '30 to 42 months concurrent, 39 to less than 54 months consecutive',
        ],
        [
          `With more than 500 images (charge ${at(1)}, § 9720.5)`,
          '36 to 48 months concurrent, 45 to less than 60 months consecutive',
        ],
      ],
    );
    for (const k of ['Case', 'Short report', 'Full report'])
      for (const t of ['33 to less than 42 months', '39 to less than 54 months', '45 to less than 60 months'])
        assert.ok(on[k].includes(t), `${k}: ${t}`);
    for (const k of ['Case', 'Short report'])
      assert.match(on[k], new RegExp(`Still open: a finding that changes the gravity score \\(charge ${at(1)}\\)`), k);
  }
});
test('the ordinary range has the same other results with a ruling as without one', () => {
  /* Score 2: OGS 16 is 36 to 48 months. Score 0: OGS 21 is 54 to 66. A score of 1 without the conviction that raises it is 0, and OGS 15 is then 20 to 26. */
  for (const [id, prs, ruled, name, months] of [
    [BURGLARY, '2', { violent: 'one' }, /harm to a domestic animal/, '36 to 48 months'],
    [BURGLARY, '2', { violent: 'two' }, /harm to a domestic animal/, '36 to 48 months'],
    [ARSON, '0', { violent: 'one' }, /more than three people inside/, '54 to 66 months'],
    [ARSON, '0', { violent: 'two' }, /more than three people inside/, '54 to 66 months'],
    [IMAGES, '1', { sexual: 'one' }, /the raising conviction left out/, '20 to 26 months'],
  ]) {
    const list = others(make([[id]], { prs, ruled }), 'range'),
      hit = list.filter(a => name.test(a[0]));
    assert.equal(hit.length, 1, `${id} ${name}`);
    assert.ok(hit[0][1].startsWith(months), hit[0][1]);
    assert.deepEqual(list, others(make([[id]], { prs }), 'range'));
  }
  /* The same where another charge has the ruling, and its life term. */
  for (const [l, at] of turned([[IMAGES], [TRAFFICKING[0]]])) {
    const ruled = make(l, { prs: '0', ruled: { sexual: 'two' }, on: { sexual: ['c' + at(2)] } });
    assert.ok(others(ruled, 'range').some(a => /more than 500 images/.test(a[0])));
    assert.deepEqual(others(ruled, 'range'), others(make(l, { prs: '0' }), 'range'));
  }
});
test('beside a ruling on another charge a result keeps that term and names it, in either order', () => {
  /* Charge 2 has ten years as ruled, 120 months, and nothing says that it ends sooner. OGS 16 at score 0 is 24 to less than 30 months, one after the other 120 + 24 and 120 + 30. */
  for (const [l, at] of turned([[IMAGES], [ARSON]])) {
    const list = others(
        make(l, {
          prs: '0',
          ruled: { sexual: 'one', violent: 'one' },
          on: { sexual: ['c' + at(1)], violent: ['c' + at(2)] },
        }),
        'range',
      ),
      [name, months] = list.find(a => /51 to 200 images/.test(a[0]));
    assert.match(
      name,
      new RegExp(
        `images \\(charge ${at(1)}, § 9720\\.5\\), and one earlier crime of violence, as the court ruled \\(charge ${at(
          2,
        )}, § 9714\\)`,
      ),
    );
    assert.equal(
      months.replace(/ \([^)]*\)/g, ''),
      '120 months or more concurrent, 144 to less than 150 months or more consecutive',
    );
  }
});
test('a comparison names what can change the ordinary range on a side with a ruling', () => {
  const text = compareOn(
    make([[BURGLARY], [ASSAULT]], {
      ruled: { violent: 'two' },
      on: { violent: ['c1'] },
      offer: [[BURGLARY, {}, { uid: 'c1' }]],
    }),
  );
  assert.match(text, /With harm to a domestic animal/);
  assert.match(text, /36 to 48 months/);
});
test('a finding that brings life by itself says life beside a ruled minimum, and its range stays', async () => {
  /* OGS 27 at score 0 is 90 to 114 months. */
  for (const id of TRAFFICKING)
    for (const [ruled, min] of [
      [{ sexual: 'two' }, 'life'],
      [{ sexual: 'one' }, '25 years'],
      [{ violent: 'two' }, '25 years'],
    ]) {
      const state = make([[id]], { prs: '0', ruled }),
        range = others(state, 'range').filter(a => /kidnapping/.test(a[0]));
      assert.equal(range.length, 1, `${id} ${min}`);
      assert.match(range[0][1], /^90 to 114 months/);
      assert.ok(others(state, 'maximum').some(a => /kidnapping/.test(a[0]) && a[1] === 'Life'));
      for (const text of [detailOn(state, 1), courtOn(state)])
        assert.match(
          text,
          new RegExp(
            `\\(OGS 27\\) 90 to 114 months \\(7 years 6 months to 9 years 6 months\\) Mandatory minimum ${min}\\. Maximum life\\. Fine`,
          ),
        );
    }
});

/* ---- which drive counts first, beside a count that is held back ---- */
const NUMBERS =
    'The lines for charges 1 and 2 have different offense numbers, so they are taken as separate drives. If the line for charge X counts charge Y as an earlier offense, that is not settled when both are sentenced on one day.',
  VELLON = 'leaves open whether the one sentenced first counts for the other.';
test('a line for a second offense keeps its open question where the other DUI is held back, in either order', async () => {
  for (const [l, at] of turned([
    [C2, { event: 'A', ...HIGH }],
    [C1, { event: 'B', ...LOW }],
  ])) {
    const text = NUMBERS.replace('X', at(1)).replace('Y', at(2)),
      on = await said(make(l));
    for (const k of ['Case', 'Court view', 'Short report', 'Full report']) {
      assert.equal(times(on[k], text), 1, k);
      assert.ok(on[k].includes(VELLON), k);
    }
  }
  /* The same words as where nothing is held back. With two held counts no figure is shown that could rest on it. */
  const notes = (a, b) =>
    M.caseView(
      make([
        [C2, { event: 'A', ...a }],
        [C1, { event: 'B', ...b }],
      ]),
    ).notes.filter(n => /different offense numbers/.test(n.text));
  assert.deepEqual(notes(HIGH, LOW), notes(HIGH, HIGH));
  assert.equal(notes(LOW, LOW).length, 0);
});
test('two DUIs of one offense number keep the question of the drives where one is held back', () => {
  /* Charge 1 has its figures, and charge 2 is held back for its level. */
  const UNSAID = at =>
      `Whether charges 1 and 2 came from one drive was not entered. If they came from separate drives, whether the one sentenced first counts as an earlier offense for the other is open. No figure is shown for that with charge ${at(
        2,
      )} while it is held back. Attorney review.`,
    APART = at =>
      `The DUIs here are marked as separate drives. Vellon holds that two DUIs sentenced together are not each an earlier offense of the other, and leaves open whether the one sentenced first counts for the other. No figure is shown for that on charges 1 and 2. Attorney review.`,
    open = state => /Still open: (.*?)\. (?:It|Each|One)/.exec(caseOn(state))?.[1] || '';
  for (const [a, b, say, first] of [
    [{}, {}, UNSAID, true],
    [{ event: 'A' }, { event: 'B' }, APART, false],
  ])
    for (const [l, at] of turned([
      [C1, { ...HIGH, ...a }],
      [B1, { ...HIGH, ...b }],
    ])) {
      const state = make(l);
      for (const text of [caseOn(state), courtOn(state)]) assert.equal(times(text, say(at)), 1);
      assert.match(open(state), /which DUI is sentenced first/);
      assert.equal(/which counts came from one event/.test(open(state)), first);
    }
  /* With a third DUI the totals show that result for the two that have figures. Only the one that is held back has none. */
  for (const [l, at] of turned([
    [C1, HIGH],
    [B1, HIGH],
    [A1, {}],
  ])) {
    const text = caseOn(make(l));
    assert.match(text, new RegExp(`With charge ${at(1)} as an earlier offense for charge ${at(3)}`));
    assert.match(
      text,
      /Whether charges 1, 2 and 3 came from one drive was not entered\. If they came from separate drives, whether the one sentenced first counts as an earlier offense for another is open\. No figure is shown for that with charge 2 while it is held back\./,
    );
  }
  /* Two letters, and the one that is held back has none: it can be from either drive or from a third. */
  for (const [l, at] of turned([
    [C1, { event: 'A', ...HIGH }],
    [A1, { event: 'B' }],
    [B1, HIGH],
  ])) {
    const state = make(l),
      own = `Which drive charge ${at(
        3,
      )} came from was not entered. If the DUIs came from separate drives, whether the one sentenced first counts as an earlier offense for another is open. No figure is shown for that with charge ${at(
        3,
      )} while it is held back. Attorney review.`;
    for (const text of [caseOn(state), courtOn(state)]) assert.equal(times(text, own), 1);
    for (const t of ['which counts came from one event', 'which DUI is sentenced first'])
      assert.ok(open(state).includes(t));
  }
  /* Where the note on separate drives says already what Vellon leaves open, it is not said again. */
  for (const [l, at] of turned([
    [C1, { event: 'A', ...LOW }],
    [A1, { event: 'B' }],
    [B1, HIGH],
  ])) {
    const text = caseOn(make(l));
    assert.match(
      text,
      new RegExp(
        `Which drive charge ${at(3)} came from was not entered, and no figure is shown for that with charge ${at(
          3,
        )} while it is held back\\.`,
      ),
    );
    assert.equal(times(text, 'whether the one sentenced first counts'), 1);
  }
  /* One drive leaves nothing open, and where both have their figures the totals show the results instead. */
  for (const [a, b] of [
    [{ event: 'A' }, { event: 'A' }],
    [{}, LOW],
  ])
    assert.doesNotMatch(
      caseOn(
        make([
          [C1, { ...HIGH, ...a }],
          [B1, { ...HIGH, ...b }],
        ]),
      ),
      /No figure is shown for that/,
    );
});

/* ---- why a DUI is held back ---- */
test('each DUI that is held back has its own reason, and the client reads both', async () => {
  for (const [l, at] of turned([[C3, { event: 'A', ...HIGH }], [C1, { event: 'B', ...LOW }], [ASSAULT]])) {
    const on = await said(make(l)),
      head = `Conflicting history on charge ${at(1)}, and conflicting alcohol level on charge ${at(2)}.`;
    for (const k of ['Case', 'Court view', 'Short report', 'Full report']) {
      assert.ok(on[k].includes(head), k);
      assert.doesNotMatch(on[k], /Conflicting history on charges/, k);
    }
    assert.match(
      on['Client report'],
      /because your lawyer must first settle which earlier DUI cases count and check whether your alcohol level fits\./,
    );
    /* Each reason brings its own section. */
    const note = M.caseView(make(l)).notes.find(n => /^Conflicting/.test(n.text));
    assert.match(note.cite, /§ 3806/);
    assert.match(note.cite, /§ 3802\(c\), \(g\)/);
  }
  /* Two levels under two lines: both sections stand there. One reason for all keeps its short words. */
  const level = M.caseView(make([[C1, { event: 'A', ...LOW }], [B1, { event: 'B', ...HIGH }], [ASSAULT]])).notes.find(
    n => /^Conflicting/.test(n.text),
  );
  assert.match(level.text, /^Conflicting alcohol level on charges 1 and 2\./);
  assert.match(level.cite, /§ 3802\(c\), \(g\).*§ 3802\(b\), \(g\)/);
  assert.match(level.client, /because your lawyer must first check whether your alcohol level fits\.$/);
});
test('a DUI that is held back for two reasons names both everywhere and says each thing once', async () => {
  const state = make([[C2, LOW], [ROBBERY]]),
    on = { ...(await said(state)), 'Charge detail 1': detailOn(state, 1) };
  for (const k of ['Charge detail 1', 'Court view', 'Short report', 'Full report']) {
    /* The questions for the plea hearing in Court view repeat the reason, each time in full. */
    const n = times(on[k], 'Stop. This line is for a second offense.');
    assert.ok(n, k);
    assert.equal(times(on[k], 'The charge as filed was not changed.'), n, k);
    assert.equal(times(on[k], 'fine is shown for it until both are settled.'), n, k);
    assert.doesNotMatch(on[k], /until the two agree|shown for it until then/, k);
  }
  assert.match(on.Case, /Conflicting history and alcohol level on charge 1\./);
  assert.match(
    on.Case,
    /charge 1 \(held back, because its line matches neither the entered history nor the alcohol level entered\)/,
  );
  assert.match(
    on['Client report'],
    /How serious a DUI is depends on which earlier DUI cases count and on your alcohol level\. What was entered here does not match the charge/,
  );
  /* One reason keeps its own closing words. */
  const text = facts => M.caseView(make([[C2, facts]])).views[0].row.none.text;
  assert.match(text(HIGH), /is shown for it until the two agree\.$/);
  assert.match(M.caseView(make([[C1, LOW]])).views[0].row.none.text, /is shown for it until then\.$/);
});
test('an offer beside a DUI held back for two reasons is not compared, and both reasons are named', async () => {
  const state = make([[C2, LOW], [ASSAULT]], { offer: [[C1, HIGH, { uid: 'c1' }]] });
  assert.match(compareOn(state), /its line matches neither the entered history nor the alcohol level entered/);
  assert.match(
    (await paper('client', { ...state, side: 'offer' })).join(' '),
    /because your lawyer must first settle which earlier DUI cases count and check whether your alcohol level fits the charge\./,
  );
});

/* ---- what the totals miss without it ---- */
const TOO_LOW = /The totals leave (?:it|them) out, so they (are|may be) too low\./;
test('the totals are called too low only where a DUI that is held back would add to them', () => {
  const low = l => (TOO_LOW.exec(caseOn(make(l))) || [])[1] || '';
  for (const [list, word] of [
    /* Part of the graver crime from the same crash, so it brings no sentence of its own. */
    [
      [
        [DEATH, { event: 'A' }],
        [C1, { event: 'A', ...LOW }],
      ],
      '',
    ],
    /* Merged, so it adds nothing either. */
    [[[C1, LOW, MERGED], [B1, LOW], [ASSAULT]], ''],
    /* No charge is left in the totals. */
    [
      [
        [C1, LOW],
        [B1, LOW, MERGED],
      ],
      '',
    ],
    /* The outcome is not known, or it is open whether two counts are from one drive. */
    [[[C1, LOW, UNKNOWN], [ASSAULT]], 'may be'],
    [
      [
        [C1, LOW],
        [B1, LOW],
      ],
      'may be',
    ],
    [
      [
        [C1, { event: 'A', ...LOW }],
        [A1, { event: 'A' }],
      ],
      'may be',
    ],
    /* A sentence of its own is missing. */
    [[[C1, LOW], [ASSAULT]], 'are'],
    [
      [
        [C1, { event: 'A', ...LOW }],
        [B1, { event: 'B', ...LOW }],
      ],
      'are',
    ],
    [
      [
        [DEATH, { event: 'A' }],
        [C1, { event: 'B', ...LOW }],
      ],
      'are',
    ],
  ])
    for (const [l] of turned(list)) assert.equal(low(l), word, JSON.stringify(l));
});
test('a DUI that is part of a graver count from one crash keeps that reason while it is held back', () => {
  for (const [l, at] of turned([
    [DEATH, { event: 'A' }],
    [C1, { event: 'A', ...LOW }],
  ])) {
    const held = caseOn(make(l)),
      fits = caseOn(make(l.map(([id, f]) => [id, id === C1 ? { ...f, ...HIGH } : f]))),
      TANNER = new RegExp(`[^.]*[Cc]harge ${at(2)}[^.]*no separate sentence[^.]*\\.`);
    assert.match(fits, /Tanner/);
    assert.match(held, /Tanner/);
    assert.equal((TANNER.exec(held) || [])[0], (TANNER.exec(fits) || [])[0]);
  }
});

test('a crash charge keeps the question of the crash where the DUI is held back', async () => {
  /* The totals may be too low, and this is why: from one crash the DUI is part of the homicide by vehicle, and from another drive it is not. */
  const ASKED = at =>
    `Whether charges 1 and 2 came from one crash was not entered. Driving under the influence is part of charge ${at(
      1,
    )} if both did, and it then brings no separate sentence. Attorney review.`;
  for (const [l, at] of turned([[DEATH], [C1, LOW]])) {
    const { 'Client report': client, ...on } = await said(make(l));
    for (const [k, t] of Object.entries(on)) assert.equal(times(t, ASKED(at)), 1, k);
    assert.match(on.Case, /Still open: which counts came from one event/);
    assert.match(client, /Your lawyer still has to check: whether two charges came from one event/);
    assert.equal((TOO_LOW.exec(on.Case) || [])[1], 'may be');
  }
  /* A crash with a letter, a drive with another one, and a DUI that can be from either. */
  for (const [l, at] of turned([
    [DEATH, { event: 'A' }],
    [A1, { event: 'B' }],
    [C1, LOW],
  ]))
    assert.equal(
      times(
        caseOn(make(l)),
        `Which crash charge ${at(3)} came from was not entered, so it is open whether it brings a sentence of its own.`,
      ),
      1,
    );
  /* Letters answer it, and so does a sentence of its own. */
  for (const l of [
    [
      [DEATH, { event: 'A' }],
      [C1, { event: 'A', ...LOW }],
    ],
    [
      [DEATH, { event: 'A' }],
      [C1, { event: 'B', ...LOW }],
    ],
    [[DEATH], [C1, LOW, { outcome: 'own' }]],
  ])
    assert.doesNotMatch(caseOn(make(l)), /came from (?:one crash )?was not entered/);
});

test('a DUI that is held back counts again where the crash charge does not end in a conviction', async () => {
  /* Without charge 1 the DUI has a sentence of its own, and the total without charge 1 does not hold it. */
  for (const [l, at] of turned([[DEATH, { event: 'A' }, UNKNOWN], [C1, { event: 'A', ...LOW }], [ASSAULT]])) {
    const on = await said(make(l)),
      scope = `These numbers cover charges 1 and 3 only. Charge 2 needs a separate review.`;
    assert.match(on.Case, new RegExp(`Without charge ${at(1)} 2 to 5 months`));
    for (const k of ['Case', 'Court view']) assert.equal((TOO_LOW.exec(on[k]) || [])[1], 'may be', k);
    for (const [k, t] of Object.entries(on)) assert.ok(t.includes(scope), k);
  }
  /* With a conviction on it nothing is missing, and with two people killed one conviction is enough. */
  const dui = [C1, { event: 'A', ...LOW }],
    killed = more => [DEATH, { event: 'A' }, more];
  for (const l of [
    [killed(), dui, [ASSAULT]],
    [killed(UNKNOWN), killed(), dui, [ASSAULT]],
    [killed(), killed(UNKNOWN), dui, [ASSAULT]],
  ]) {
    const sure = caseOn(make(l));
    assert.doesNotMatch(sure, TOO_LOW);
    assert.doesNotMatch(sure, /These numbers cover/);
  }
  assert.equal((TOO_LOW.exec(caseOn(make([killed(UNKNOWN), killed(UNKNOWN), dui, [ASSAULT]]))) || [])[1], 'may be');
});

/* ---- a charge without figures whose outcome is open ---- */
test('a charge without figures is not said to be shown with it and without it', async () => {
  const LATE = { offenseDate: '2027-05-01' },
    now = '2026-12-29T12:00';
  for (const list of [
    [[C1, LOW, UNKNOWN], [ASSAULT]],
    [[ROBBERY, LATE, UNKNOWN], [ASSAULT]],
  ])
    for (const [l, at] of turned(list)) {
      const state = make(l, { now }),
        on = await said(state),
        own = detailOn(state, at(1));
      for (const k of ['Short report', 'Full report'])
        assert.match(
          on[k],
          new RegExp(
            `Outcome not known: charge ${at(1)} \\([^:]*:? ?.*?\\)\\. It has no figures here, so no total counts it\\.`,
          ),
          k,
        );
      assert.match(
        on['Client report'],
        new RegExp(`It is not known yet how charge ${at(1)} will end\\. No number on this sheet counts it\\.`),
      );
      for (const [k, t] of Object.entries({ ...on, 'Charge detail': own }))
        assert.doesNotMatch(t, /with it and without it|These figures are for a conviction|The totals show both/, k);
      assert.match(own, /Outcome not known\./);
    }
  /* With one that has figures, each is told by itself. */
  const both = await said(make([[C1, LOW, UNKNOWN], [ROBBERY], [ASSAULT, {}, UNKNOWN]]));
  assert.match(both['Short report'], /The totals show the case with it and without it\. What needs a conviction/);
  assert.match(both['Client report'], /how charge 3 will end\. This sheet shows the case with it and without it\./);
  assert.match(both['Client report'], /how charge 1 will end\. No number on this sheet counts it\./);
  /* A charge with figures keeps its words. */
  const plain = make([[ROBBERY, {}, UNKNOWN], [ASSAULT]]);
  assert.match(detailOn(plain, 1), /Outcome not known\. These figures are for a conviction\./);
  assert.match((await paper('client', plain)).join(' '), /This sheet shows the case with it and without it\./);
});
test('a merged charge that is held back does not speak of figures it does not have', () => {
  const state = make([[C1, LOW, MERGED], [B1, LOW], [ASSAULT]]);
  assert.doesNotMatch(detailOn(state, 1), /These figures are for this charge alone/);
  assert.match(detailOn(state, 1), /Merged for sentencing\./);
  assert.match(detailOn(make([[C1, HIGH, MERGED], [ASSAULT]]), 1), /These figures are for this charge alone/);
});
test('the line on what the numbers cover counts no charge that the totals leave out', () => {
  const scope = l => (/These numbers cover [^.]*\. [^.]*\./.exec(courtOn(make(l))) || [''])[0],
    merged = [THREATENS, {}, MERGED];
  assert.equal(
    scope([[BURGLARY], [C1, LOW], merged]),
    'These numbers cover charge 1 only. Charge 2 needs a separate review.',
  );
  assert.equal(
    scope([merged, [C1, LOW], [BURGLARY]]),
    'These numbers cover charge 3 only. Charge 2 needs a separate review.',
  );
  /* Nothing is added up. */
  for (const [l] of turned([
    [C1, LOW],
    [B1, LOW, MERGED],
  ]))
    assert.equal(scope(l), '');
  assert.equal(
    scope([[C1, LOW], [ASSAULT], [BURGLARY]]),
    'These numbers cover charges 2 and 3 only. Charge 1 needs a separate review.',
  );
});

test('the client’s numbers are headed by the charge that they stand for', async () => {
  const head = async l =>
    (/(\S+ \S+(?: only)?) Longest sentence the law allows/.exec((await paper('client', make(l))).join(' ')) || [])[1];
  /* The DUI is part of the homicide by vehicle, so nothing is missing and one charge gives every number. */
  for (const [l, at] of turned([
    [DEATH, { event: 'A' }],
    [C1, { event: 'A', ...LOW }],
  ]))
    assert.equal(await head(l), `Charge ${at(1)} only`);
  assert.equal(await head([[DEATH]]), 'This charge');
});

/* ---- a merged DUI beside the one that is held back ---- */
test('a merged DUI is not measured against a stranger while the DUI it can belong to is held back', async () => {
  const NOTICE = /is marked as merged, but its/;
  for (const [l] of turned([[C1, LOW], [B1, LOW, MERGED], [ASSAULT]])) {
    const on = await said(make(l));
    for (const [k, t] of Object.entries(on)) assert.doesNotMatch(t, NOTICE, k);
    assert.doesNotMatch(on['Client report'], /by itself it can bring a longer sentence/);
  }
  /* A count from another drive is no such one, and without a hold the count is measured as before: 48 hours against none. */
  for (const [l, at] of turned([[C1, { event: 'A', ...LOW }], [B1, { event: 'B', ...LOW }, MERGED], [ASSAULT]]))
    assert.match(
      caseOn(make(l)),
      new RegExp(`Charge ${at(2)} is marked as merged, but its mandatory minimum \\(48 hours[^)]*\\) is longer than`),
    );
  assert.match(caseOn(make([[B1, LOW, MERGED], [ASSAULT]])), NOTICE);
  /* A homicide by vehicle is graver than the DUI in it, so it cannot be the one that merged into it. A maximum of ten years against two is still worth a look. */
  for (const [l, at] of turned([[DEATH, { event: 'A' }, MERGED], [C1, { event: 'A', ...LOW }], [ASSAULT]]))
    assert.match(caseOn(make(l)), new RegExp(`Charge ${at(1)} is marked as merged, but its`));
});

/* ---- two drives as a commercial driver ---- */
test('two drives as a commercial driver keep the loss for life while one level is open', async () => {
  const YES = { commercial: 'yes' },
    life = state => M.caseView(state).consequences.filter(m => m.rule.metBy === 'cdl-drives');
  for (const [l, at] of turned([
    [A1, { event: 'A', ...YES }],
    [C1, { event: 'B', ...LOW, ...YES }],
  ])) {
    const state = make(l),
      [m, ...more] = life(state);
    assert.equal(more.length, 0);
    /* It waits for the record on the count that is held back, and it names both. */
    assert.equal(m.status, 'depends');
    assert.deepEqual(m.each.map(e => e.id).sort(), [1, 2]);
    const text = areaOn(state, 'driving');
    assert.match(text, /Lifetime loss of commercial and school-vehicle driving/);
    assert.ok(text.includes(`the record supports the line for charge ${at(2)}`), text);
    assert.match(
      (await paper('full', state)).join(' '),
      /Lifetime loss of commercial and school-vehicle driving Depends/,
    );
    assert.match(
      (await paper('client', state)).join(' '),
      /DUI convictions from separate events mean that you cannot drive commercial or school vehicles for life/,
    );
  }
  /* The loss needs two convictions. Beside a count that fits, the record on one of two others is enough, and without such a count it takes both. */
  const needs = l => life(make(l)).map(m => m.needs),
    FITS = [A1, { event: 'A', ...YES }],
    [ONE, TWO] = [
      [C1, { event: 'B', ...LOW, ...YES }],
      [B1, { event: 'C', ...HIGH, ...YES }],
    ];
  for (const [l, at] of turned([ONE, FITS, TWO]))
    assert.deepEqual(needs(l), ['the record supports the line for charge 1 or charge 3'], at(1));
  for (const [l] of turned([ONE, TWO]))
    assert.deepEqual(needs(l), ['the record supports the lines for charges 1 and 2']);
  /* Two that fit bring it for certain, and then it is told once, without the third. */
  assert.deepEqual(
    life(make([FITS, [A1, { event: 'D', ...YES }], ONE])).map(m => [m.status, m.each.map(e => e.id)]),
    [['yes', [1, 2]]],
  );
  const yes = f =>
    make([
      [A1, { event: 'A', ...YES }],
      [C1, { event: 'B', ...YES, ...f }],
    ]);
  /* With a level that fits the rule applies. From one drive, or without a commercial license, it is not there. */
  assert.equal(life(yes(HIGH))[0].status, 'yes');
  assert.equal(life(yes({ ...LOW, event: 'A' })).length, 0);
  assert.equal(life(yes({ ...LOW, commercial: 'no' })).length, 0);
});

/* ---- small things ---- */
test('the spoken name of a charge without figures says why, and never that no minimum was found', () => {
  const say = l => flat(sayAnswer(M.caseView(make(l, { now: '2026-12-29T12:00' })).views[0]));
  for (const l of [[[C1, LOW], [ASSAULT]], [[C2, HIGH]], [[ROBBERY, { offenseDate: '2027-05-01' }], [ASSAULT]]]) {
    assert.doesNotMatch(say(l), /No mandatory minimum found|Maximum/);
    assert.ok(say(l).length > 10);
  }
  assert.equal(say([[C1, LOW]]), 'Held back until the conflict is resolved.');
  assert.match(say([[ASSAULT]]), /No mandatory minimum found\. Maximum 2 years/);
});
test('the client’s comparison ends each sentence with one period', async () => {
  for (const side of ['charged', 'offer']) {
    const state = make([[RAPE], [PROMOTING, { inCare: '' }]], {
        prs: '1',
        dates: { offense: '2026-10-01', hearing: '', sentencing: '' },
        ruled: { sexual: 'one' },
        on: { sexual: ['c1'] },
        offer: [[PROMOTING, { inCare: 'yes' }, { uid: 'c2' }]],
      }),
      text = (await paper('client', { ...state, side })).join(' ');
    assert.match(text, /In the ordinary calculation: it depends on the facts of charge 1\. /);
    assert.doesNotMatch(text, /[a-z0-9]\.\.(?!\.)/);
  }
});

/* ---- the window over a stored case ---- */
test('the window names every charge that the totals leave out now, in either order of the charges', () => {
  const BLANK = {
      id: 'blank',
      label: '',
      prs: null,
      profile: {},
      offer: null,
      side: 'charged',
      charges: [],
      updated: 0,
    },
    stored = JSON.parse(fs.readFileSync('tests/fixtures/stored-0.4.1.json', 'utf8')).cases,
    /* day: a day of the offense in place of the stored one that is still to come. */
    windowOf = (name, day) => {
      const kept = structuredClone(stored[name]);
      if (day) kept.charges.forEach(x => x.facts.offenseDate && (x.facts.offenseDate = day));
      const c = Saved.opened(kept, BLANK);
      return c.before ? seen(app.screen('Waiting', c, { waiting: 'review' }, {})) : '';
    };
  /* Two years are the maximum of the simple assault, the only charge that both versions count (18 Pa.C.S. § 1104(2)). Before: 20 years, and 20 with six months and two years. */
  for (const [name, left] of [
    ['day to come, a DUI outside its level, then an assault', 1],
    ['an assault, a DUI outside its level, then day to come', 3],
  ]) {
    /* With the day still to come, the earlier totals count a charge whose day cannot be right. So they are not shown, and no figure of the robbery is. */
    const held = windowOf(name),
      /* A real day before 2024 leaves the same charge out, and the two totals stand beside each other. */
      text = windowOf(name, '2023-12-31');
    assert.match(
      held,
      new RegExp(`The earlier totals count charge ${left}\\. They stay with the case and are not`),
      name,
    );
    assert.doesNotMatch(held, /20 years|22 years/, name);
    for (const said of [held, text]) {
      assert.match(said, new RegExp(`The totals and the lists now leave out charge ${left}\\.`), name);
      assert.match(said, /The totals now leave out charge 2\./, name);
    }
    assert.match(text, /Maximum Before 20 years concurrent, 22 years and 6 months consecutive Now 2 years/, name);
  }
  const one = windowOf('an assault, then a DUI outside its level');
  assert.match(one, /The totals now leave out charge 2\./);
  assert.doesNotMatch(one, /lists now leave out/);
  /* The DUI was part of the homicide by vehicle and in no total before. */
  const part = windowOf('homicide by vehicle with a DUI outside its level from one crash');
  assert.match(part, /DUI/);
  assert.doesNotMatch(part, /leave out/);
});
