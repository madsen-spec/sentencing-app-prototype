/* Several open points in one case: what one of them does to a figure that another one leads with.
   Cases in which an excluded conviction, a line with two printed scores, an earlier crime of violence and two DUI counts stand side by side. Each test reads what a page says as a whole: the name of a figure, the figure, and the words that belong to it.
   Every range was added up by hand from the cells of the matrix, 204 Pa. Code § 303a.14, at the prior record scores 0, 1, 2, 3 and 4:
     OGS 20 (robbery, § 3701(a)(1)(i))              48-60, 60-72, 72-84, 84-96, 96 to 120, the limit of 20 years
     OGS 18 (assault, § 2702(a)(1), and § 6105, F-1) 36-48, 48-60, 60-72, 72-84, 84 to 120, the same limit
     OGS 16 (§ 6105 with another aggravator, F-1)   24-<30, 30-42, 36-48, 48-60
     OGS 9 (a second DUI, by car or by boat)        3-6, 4-7, 5-8, 6-9, 12-18
     OGS 7 (that boat line in the printed Code)     1-4 at 1, 2-5 at 2, 3-6 at 3
   The mandatory minimums and the maximums come from the statutes named beside them. All facts are made up. */
import { test, assert, M, server, done, flat, charge, caseOf, pages, row } from './review/kit.mjs';
import { reader } from '../tools/words.mjs';
const { blankHistory } = await server.ssrLoadModule('/src/engine/history.mjs'),
  Lines = await server.ssrLoadModule('/src/engine/scenarios.mjs'),
  Saved = await server.ssrLoadModule('/src/app/saved.js'),
  Output = await server.ssrLoadModule('/src/app/output.js'),
  Spoken = await server.ssrLoadModule('/src/app/spoken.js');
test.after(done);
const app = await reader(server);

/* Every general question is answered, so that nothing else is open. */
const CLOSED = { dw: 'no', gang: 'no', dv: 'no', gainStatus: 'none', victimAge: '30', defendantAge: '30' },
  DROVE = { dw: 'no', gang: 'no', dv: 'no', commercial: 'no', hurt: 'no', passenger: 'none' },
  /* The score as entered still counts the conviction that made the count a first-degree felony. It is excluded, § 303a.4(b)(4). */
  RAISED = { ...CLOSED, outRaiser: 'no' },
  counts = {
    robbery: (e = '') => charge(412, { ...CLOSED, event: e }), // § 3701(a)(1)(i), F-1, OGS 20: 20 years
    assault: (e = '') => charge(98, { ...CLOSED, event: e }), // § 2702(a)(1), F-1, OGS 18: 20 years
    gun: () => charge(1103, RAISED), // § 6105(a)(1) (previous conviction), F-1, OGS 18: 20 years
    other: () => charge(1102, CLOSED), // the same without a previous conviction, F-2, OGS 16: 10 years
    lesser: () => charge(1106, RAISED), // § 6105(a)(1), F-1, OGS 16
    boat: () => charge(1796, DROVE), // 30 Pa.C.S. § 5502(a)(1), second offense, M-1, OGS 9 or 7: 90 days, 5 years
    theft: () => charge(430, CLOSED), // F-3, OGS 7: 7 years
    dui: (e = '') => charge(1947, { ...DROVE, event: e }), // § 3802(a)(1), second offense with a refused test, M-1, OGS 9
  },
  crime = (id, convicted, event, more = {}) => ({
    id,
    kind: 'violent',
    how: 'conviction',
    listed: 'yes',
    offense: +convicted.slice(0, 4) - 1 + '-06-01',
    convicted,
    sentenced: convicted.replace(/-01$/, '-28'),
    confined: 'yes',
    released: +convicted.slice(0, 4) + 2 + '-06-01',
    event,
    ...more,
  }),
  FIRST = crime('p1', '2008-04-01', 'A'),
  SECOND = crime('p2', '2016-04-01', 'B', { strike: 'yes' }),
  TWO = [FIRST, SECOND],
  DISPUTED = [FIRST, { ...SECOND, disputed: 'yes' }],
  DUI = {
    id: 'd1',
    kind: 'dui',
    what: 'dui',
    state: 'pa',
    offense: '2021-01-10',
    accepted: '',
    completed: '',
    convicted: '2021-03-10',
    sentenced: '2021-03-10',
    lowest: 'no',
    commercial: 'no',
    seen: 'yes',
  },
  history = (list, more = {}) => ({
    ...blankHistory(),
    violent: list.some(x => x.kind === 'violent') ? 'some' : 'none',
    sexual: 'none',
    older: 'none',
    dui: list.some(x => x.kind === 'dui') ? 'some' : 'none',
    list,
    notice: { violent: 'yes', sexual: 'yes' },
    ...more,
  }),
  made = (list, prs, earlier = [], o = {}) =>
    caseOf(list, {
      prs,
      prsBasis: 'record',
      dates: { offense: '2026-08-12', sentencing: '2026-12-01', hearing: '' },
      history: history(earlier),
      ...o,
    }),
  offer = list => list.map((c, i) => ({ ...c, uid: 'o' + (i + 1) })),
  /* [the name, one at a time, one after the other] of each line of a total. */
  linesAt = (v, key) => M.linesOf(row(v, key)).map(l => [l.name, l.both || l.together, l.both || l.apart].map(flat)),
  /* Months alone, without the same in years. */
  short = t => flat(t).replace(/ \([^()]*(?:year|month)[^()]*\)/g, ''),
  said = x => flat(x.seen.join(' ')),
  blankCase = () => ({ ...made([], null), id: 'blank', updated: 0 }),
  page = async (kind, s) => (await pages(kind, s)).join(' '),
  times = (t, words) => t.split(words).length - 1;
const COUNTED = 'which has to be left out.',
  LEFT = 'With the raising conviction left out, as entered',
  NONE_LEFT = 'PRS 0 if no other conviction counts.',
  NEITHER = 'The printed Code and the Commission correction give different scores. Neither is adopted here.';

/* ---- 1. the range at the score that still counts an excluded conviction ---- */
test('the range at the score as entered has one name on every page, and it is no result that can come out otherwise', async () => {
  /* OGS 16: 48-60 at score 3. Without the conviction 24-<30 at 0 up to 36-48 at 2. */
  const s = made([counts.lesser()], '3'),
    NAME = 'With the score as entered (PRS 3)',
    v = M.caseView(s);
  assert.deepEqual(
    linesAt(v, 'range').map(l => [l[0], short(l[1])]),
    [
      [LEFT + ' (§ 303a.4(b)(4))', '24 to less than 30 months with PRS 0, or 36 to 48 months with PRS 2'],
      [NAME, '48 to 60 months'],
    ],
  );
  const seen = {
    Case: said(app.screen('Case', s, { tab: 'case' })),
    'Court view': said(app.screen('Court', s, { tab: 'case' })),
    'Charge page': said(
      app.screen('Detail', s, { tab: 'case', open: { uid: 'c1' } }, { onBack() {}, backLabel: 'Case' }),
    ),
    'Read aloud': flat(Spoken.sayTotals(v)),
    'Before the short report': JSON.stringify(Output.outputOf('short', s, v).figures.map(f => f.name + ' ' + f.value)),
    'Short report': await page('short', s),
    'Full report': await page('full', s),
  };
  for (const [k, t] of Object.entries(seen)) {
    assert.match(flat(t), /With the score as entered \(PRS 3\)/i, k);
    assert.doesNotMatch(t, /range otherwise/i, k);
  }
  /* What is wrong with that score stands with its range. */
  for (const k of ['Case', 'Court view', 'Charge page', 'Short report', 'Full report'])
    assert.ok(seen[k].includes('This score still counts the conviction that raised this charge, ' + COUNTED), k);
});
test('beside an offer that range has the same name', async () => {
  /* OGS 18 at score 2: 60-72. */
  const s = made([counts.gun()], '2', [], { offer: offer([counts.other()]) }),
    range = M.compareView(s).figures.find(f => f.key === 'range');
  assert.equal(short(range.a.one), '36 to 48 months with PRS 0, or 48 to 60 months with PRS 1');
  assert.ok(
    range.a.gaps.map(short).includes('With the score as entered (PRS 2): 60 to 72 months.'),
    range.a.gaps.join('|'),
  );
  for (const t of [
    said(app.screen('Compare', s, { tab: 'case' }, { c: s, onClose() {} })),
    await page('short', s),
    await page('full', s),
  ]) {
    assert.match(t, /With the score as entered \(PRS 2\)/);
    assert.doesNotMatch(t, /Guideline range otherwise/);
  }
});
test('with several charges the name says which charge has that score', async () => {
  const s = made([counts.gun(), counts.boat()], '2'),
    v = M.caseView(s),
    [lead, entered] = linesAt(v, 'range');
  /* § 6105 at 0: 36-48, at 1: 48-60, at 2: 60-72, and the boat line at 2: 5-8. */
  assert.deepEqual(
    [lead[0], short(lead[1]), short(lead[2])],
    [
      LEFT + ' (charge 1, § 303a.4(b)(4)), Commission correction',
      '36 to 48 months with PRS 0, or 48 to 60 months with PRS 1',
      '41 to 56 months with PRS 0, or 53 to 68 months with PRS 1',
    ],
  );
  assert.deepEqual(
    [entered[0], short(entered[1]), short(entered[2])],
    ['With the score as entered (charge 1, PRS 2), Commission correction', '60 to 72 months', '65 to 80 months'],
  );
  assert.ok(
    said(app.screen('Case', s, { tab: 'case' })).includes(
      'This score still counts the conviction that raised charge 1, ' + COUNTED,
    ),
  );
  for (const kind of ['short', 'full']) {
    const t = await page(kind, s);
    assert.match(t, /With the score as entered \(charge 1, PRS 2\), concurrent/, kind);
    assert.match(t, /With the score as entered \(charge 1, PRS 2\), consecutive/, kind);
    assert.doesNotMatch(t, /Otherwise (?:concurrent|consecutive)/, kind);
  }
});
test('where another result leads too, the ordinary range is still one that can come out otherwise', async () => {
  const v = M.caseView(made([counts.robbery('A'), counts.assault('A'), counts.gun()], '3', TWO)),
    names = linesAt(v, 'range').map(l => l[0]);
  assert.ok(names.includes('Guideline range otherwise, with the score as entered (charge 3, PRS 3)'), names.join('|'));
  /* Without an excluded conviction nothing is new. */
  const plain = M.caseView(made([counts.robbery('A'), counts.assault('A')], '3', TWO));
  assert.ok(linesAt(plain, 'minimum').some(l => l[0] === 'Mandatory minimum otherwise'));
  assert.equal(M.linesOf(row(plain, 'range')).find(l => !l.alt).gaps.length, 0);
});
test('an old case that stored the older name of that range opens without a notice, and a real change finds its row', () => {
  const s = made([counts.gun(), counts.boat()], '2'),
    blank = () => ({ ...made([], null), id: 'blank', updated: 0 }),
    stored = JSON.parse(
      JSON.stringify(Saved.stamp(Saved.pack({ ...s, id: 'old', updated: 1766600000000, law: Saved.LAW }), blank())),
    ),
    older = stored.shown.charged.totals.map(([name, ...rest]) => [
      name
        .replace(/^With the score as entered \([^)]*\)/, 'Guideline range otherwise')
        .replace(/(as entered \(charge 1, § 303a\.4\(b\)\(4\)\)), Commission correction$/, '$1'),
      ...rest,
    ]);
  assert.notDeepEqual(older, stored.shown.charged.totals);
  stored.law = { ...stored.law, engine: 'an older one' };
  stored.shown.charged.totals = older;
  assert.ok(!Saved.opened(JSON.parse(JSON.stringify(stored)), blank()).before, 'only a name differs');
  /* 41-56 with PRS 0 was 40-55 in the made-up old version. The row is the same one. */
  const lead = older.find(x => /^With the raising/.test(x[0]) && /41 to 56/.test(flat(x[1])));
  lead[1] = lead[1].replace(/41/, '40');
  const c = Saved.opened(JSON.parse(JSON.stringify(stored)), blank()),
    [side] = Saved.differences(c.before, blank()).sides;
  assert.equal(side.totals.length, 1);
  assert.match(flat(side.totals[0].before), /40 to 56 months/);
  assert.match(flat(side.totals[0].now), /41 to 56 months/);
});

/* ---- 2. the sheet that changes the score ---- */
const moves = (s, to) => M.scoreChange(s, { to }).sides[0].follows.map(f => ({ ...f, name: flat(f.name) })),
  at = (l, name) => {
    const f = l.find(x => x.name === name);
    assert.ok(f, name + ' is not in ' + l.map(x => x.name).join(' | '));
    return f;
  };
test('on the score sheet the total leaves out the excluded conviction, as the row of the charge does', () => {
  /* Robbery, § 6105, the boat line and the DUI at score 3.
     Without the conviction: 84-96, 36-48 at 0 or 60-72 at 2, 6-9 and 6-9. That is 132-162 or 156-186 one after another. At the score as entered it would be 168-198.
     At score 4: 96-120, 84-120, 12-18 and 12-18, that is 204-276. */
  const s = made([counts.robbery('A'), counts.gun(), counts.boat(), counts.dui('B')], '3', [...DISPUTED, DUI]),
    l = moves(s, '4'),
    all = at(l, 'Consecutive, Commission correction');
  assert.match(flat(all.from), /^132–162 with PRS 0, or 156–186 with PRS 2/);
  assert.match(flat(all.to), /^204 to 276 months/);
  assert.equal(all.alt, false);
  /* Which of the two figures counts the conviction is said, and what has to remain for each score. */
  assert.match(
    flat(all.caution),
    /^Now with the raising conviction left out, as entered \(charge 2, § 303a\.4\(b\)\(4\)\)\. PRS 0 if no other/,
  );
  assert.match(
    flat(at(l, 'Consecutive, with the printed Code (charge 3, § 303a.10)').caution),
    /^Now with the raising conviction left out/,
  );
  assert.ok(!l.some(f => /168/.test(f.from)), 'no total still counts the conviction without a word');
});
test('the same on the score sheet with one printed score, and beside § 9714', () => {
  /* § 6105 and theft at score 2: 36-48 or 48-60 and 3-6, so 39-54 or 51-66. At score 3: 72-84 and 4-7. */
  const l = moves(made([counts.gun(), counts.theft()], '2'), '3'),
    all = at(l, 'Consecutive');
  assert.deepEqual([all.from, all.to].map(flat), ['39–54 with PRS 0, or 51–66 with PRS 1', '76–91']);
  /* The other score asks about the conviction again. What the total without it becomes stands with the open results: 36-48 and 4-7, or 60-72 and 4-7. */
  const open = at(l, 'Consecutive, with the raising conviction left out (charge 1, § 303a.4(b)(4))');
  assert.deepEqual(
    [open.alt, open.from, open.to].map(x => (typeof x === 'string' ? flat(x) : x)),
    [true, '39–54 with PRS 0, or 51–66 with PRS 1', '40–55 with PRS 0, or 64–79 with PRS 2'],
  );
  assert.doesNotMatch(flat(open.caution), /Now with/);
  /* Robbery, assault, § 6105 and the boat line at 3, with two earlier crimes of violence: 84-96, 72-84, 36-48 or 60-72, 6-9. The 25-year term waits for its proof and has lines of its own. At 4: 96-120, 84-120, 84-120, 12-18. */
  const two = at(
    moves(made([counts.robbery('A'), counts.assault('A'), counts.gun(), counts.boat()], '3', TWO), '4'),
    'Consecutive, Commission correction',
  );
  assert.deepEqual([two.from, two.to].map(flat), ['198–237 with PRS 0, or 222–261 with PRS 2', '276–378']);
});
test('a score sheet without an excluded conviction says nothing about one', () => {
  /* Robbery and theft at 1: 60-72 and 1-4. At 2: 72-84 and 2-5 is not asked here. */
  const l = moves(made([counts.robbery(), counts.theft()], '1'), '2');
  assert.ok(l.length);
  assert.ok(l.every(f => !/conviction left out/.test(f.caution || '')));
});

/* ---- 3. which printed score the leading total uses ---- */
test('the total that leads names the printed score it is worked out with', async () => {
  /* As on the score sheet above. With the printed Code the boat line has 3-6: 129-159 or 153-183. */
  const s = made([counts.robbery('A'), counts.gun(), counts.boat(), counts.dui('B')], '3', [...DISPUTED, DUI]),
    [lead] = linesAt(M.caseView(s), 'range');
  assert.equal(lead[0], LEFT + ' (charge 2, § 303a.4(b)(4)), Commission correction');
  assert.match(short(lead[2]), /^132 to 162 months with PRS 0, or 156 to 186 months with PRS 2/);
  for (const kind of ['short', 'full']) {
    const t = await page(kind, s),
      from = t.indexOf(LEFT + ' (charge 2, § 303a.4(b)(4))'),
      part = t.slice(from, t.indexOf('With the score as entered (charge 2, PRS 3), concurrent', from));
    assert.match(part, /Concurrent Commission correction: 84 to 96 months/, kind);
    assert.match(part, /Consecutive Commission correction: 132 to 162 months/, kind);
    /* Two ranges for one result, and what has to remain for each. They stand with the first line that needs them. */
    assert.ok(part.includes(NONE_LEFT), kind);
  }
  /* A case without a line that has two scores names no source. */
  const plain = M.caseView(made([counts.gun(), counts.theft()], '2'));
  assert.ok(M.linesOf(row(plain, 'range')).every(l => !/correction/.test(l.name)));
});

/* ---- 4. each sentence once ---- */
test('two notes in one place never say a sentence twice', () => {
  const { eachOnce } = Lines;
  assert.deepEqual(eachOnce(['One is so. Two is so.', '', undefined, 'Two is so. Three is so.', 'One is so.']), [
    'One is so. Two is so.',
    'Three is so.',
  ]);
  /* The periods in a name or a citation end no sentence, so nothing is cut out of one. */
  const cite = 'Commonwealth v. Made, 1 A.3d 2 (Pa. Super. 2020). 42 Pa.C.S. § 9714.';
  assert.deepEqual(eachOnce([cite, 'Commonwealth v. Other, 2 A.3d 3 (Pa. Super. 2021).']), [
    cite,
    'Commonwealth v. Other, 2 A.3d 3 (Pa. Super. 2021).',
  ]);
});
test('no page says the same twice where two results are joined', async () => {
  const OTHERS = 'The other results are worked out with the Commission correction.',
    PROOF = 'Whether a jury must decide that is not settled.',
    twice = (t, words) => new RegExp((words + ' ' + words).replace(/[.()]/g, '\\$&')).test(t),
    third = charge(1799, DROVE); // the same boat line as a third offense: OGS 13, printed Code 7
  /* The conviction of the gun count is left out, and the boat line can have one left out too. */
  const both = made([counts.gun(), third], '2', [], { offer: offer([counts.gun(), counts.boat()]) }),
    ONE = 'PRS 1 if one or two misdemeanors do.';
  for (const kind of ['short', 'full']) {
    const t = await page(kind, both);
    assert.ok(t.includes(OTHERS), kind);
    assert.ok(!twice(t, `${NEITHER} ${OTHERS}`), kind + ': the two printed scores');
    assert.ok(!twice(t, `${NONE_LEFT} ${ONE}`), kind + ': what has to remain');
  }
  assert.ok(
    !twice(said(app.screen('Compare', both, { tab: 'case' }, { c: both, onClose() {} })), `${NONE_LEFT} ${ONE}`),
  );
  /* Two earlier crimes of violence and the gun count: one note for both results. */
  const strikes = made([counts.robbery('A'), counts.assault('A'), counts.gun(), counts.boat()], '3', TWO),
    t = await page('short', strikes),
    from = t.indexOf(
      'With two or more earlier crimes of violence, as entered (charges 1 and 2, § 9714), and the raising',
    );
  assert.ok(from > 0);
  const note = t.slice(from, t.indexOf('With two or more earlier crimes of violence alone', from));
  assert.equal(times(note, PROOF), 1);
  assert.equal(times(note, 'so it is counted once.'), 1);
});
test('page one of the client sheet asks to wait once, however many reasons there are', async () => {
  /* The earlier case for violence is disputed, and the DUI count does not fit an answer that there is no earlier DUI. */
  const s = made([counts.robbery('A'), counts.assault('A'), counts.gun(), counts.dui('B')], '4', DISPUTED),
    [first] = await pages('client', s);
  assert.equal(times(first, 'Your sentence is still being checked.'), 1);
  assert.equal(times(first, 'Do not decide whether to plead from these figures.'), 1);
  assert.match(first, /It could be much longer than these figures say\./);
  assert.match(first, /plead from these figures\. They leave out charge 4, because your lawyer must first settle/);
});

/* ---- 5. a result that a dispute holds back ---- */
const DEPENDS = 'It depends on facts about your earlier convictions that are disputed.',
  between = (t, a, b) => {
    const i = t.indexOf(a);
    assert.ok(i >= 0, a + ' is not there');
    return t.slice(i, t.indexOf(b, i + a.length));
  };
test('the totals of the client sheet say with the shortest sentence that a longer one is disputed', async () => {
  /* If the disputed conviction counts, § 9714(a) requires at least 10 years on each of the two. The boat line has 90 days by itself. */
  for (const [list, found] of [
    [[counts.robbery('A'), counts.assault('A')], /None found/],
    [[counts.robbery('A'), counts.assault('A'), counts.boat()], /90 days/],
  ]) {
    const t = await page('client', made(list, '4', DISPUTED)),
      all = t.slice(t.indexOf('All charges together')),
      least = between(all, 'Shortest sentence the law requires', 'Fine');
    assert.match(least, found);
    assert.equal(times(least, DEPENDS), 1, least);
  }
  /* Nothing is held where nothing is disputed. */
  const none = await page('client', made([counts.robbery('A'), counts.assault('A')], '4', []));
  assert.ok(!none.includes(DEPENDS));
});
test('the first lines of the comparison say what is held back on each side', async () => {
  const s = made([counts.robbery('A'), counts.assault('A'), counts.gun(), counts.dui('B')], '3', [...DISPUTED, DUI], {
      offer: offer([counts.assault('A'), counts.gun(), charge(1947, { ...DROVE, event: 'B', refusedTest: 'none' })]),
    }),
    x = M.compareView(s),
    name = k => x.figures.find(f => f.key === k).label,
    HELD = 'held back until the dispute is resolved.';
  /* The names that the totals of one side have. 90 days and 5 days are from § 3804 alone. */
  assert.deepEqual([name('maximum'), name('minimum')], ['Ordinary maximum', 'Mandatory minimum otherwise']);
  assert.deepEqual(x.counts.map(flat), [
    `As charged, repeat-offender result (charges 1 and 2, § 9714): ${HELD}`,
    `With the offer, repeat-offender result (charge 1, § 9714): ${HELD}`,
  ]);
  const t = said(app.screen('Compare', s, { tab: 'case' }, { c: s, onClose() {} })),
    head = t.slice(0, t.indexOf('All figures side by side'));
  assert.ok(head.includes(`repeat-offender result (charges 1 and 2, § 9714): ${HELD}`), head);
  assert.match(head, /Does not change: ordinary maximum \(20 years concurrent/);
  assert.doesNotMatch(head, /(?:^|[^y] )[Mm]aximum \(/);
});
test('a result that waits for its proof stands in the first lines too, with its figures', () => {
  /* § 9714(a)(2): 25 years, and (a.1): at least twice that. One episode brings the term once, so one after another it is 50 years and the 20 of the other count, or more. */
  const s = made([counts.robbery('A'), counts.assault('A')], '0', TWO, { offer: offer([counts.robbery('A')]) }),
    x = M.compareView(s);
  assert.deepEqual(x.counts.map(flat), [
    'As charged, with two or more earlier crimes of violence, as entered (§ 9714): maximum 50 years or more concurrent, 70 years or more consecutive; mandatory minimum 25 years concurrent, 25 years or more consecutive.',
    'With the offer, with two or more earlier crimes of violence, as entered (§ 9714): maximum 50 years or more; mandatory minimum 25 years.',
  ]);
  /* What a court has ruled on is in the figures, so nothing is called ordinary there. */
  const ruled = M.compareView({
    ...s,
    history: history(TWO, { ruling: { violent: 'two', sexual: '' }, covers: { violent: ['c1', 'c2', 'o1'] } }),
  });
  assert.equal(ruled.figures.find(f => f.key === 'maximum').label, 'Maximum');
  assert.equal(ruled.counts.length, 1);
  /* Nor where nothing leads. */
  const none = M.compareView(made([counts.robbery(), counts.theft()], '1', [], { offer: offer([counts.theft()]) }));
  assert.deepEqual([none.figures.find(f => f.key === 'minimum').label, none.counts.length], ['Mandatory minimum', 0]);
});
test('beside a ruling the range of the comparison is the ordinary one, without the excluded conviction', () => {
  /* Robbery at 2: 72-84, § 6105 without the conviction: 36-48 at 0, 48-60 at 1. So 108-132 or 120-144. The 25 years of the ruling stand with the minimum. */
  const s = made([counts.robbery('A'), counts.gun()], '2', [], {
      history: history(TWO, { ruling: { violent: 'two', sexual: '' }, covers: { violent: ['c1'] } }),
      offer: offer([counts.gun()]),
    }),
    range = M.compareView(s).figures.find(f => f.key === 'range');
  assert.equal(range.label, 'Ordinary guideline range for the minimum');
  assert.equal(short(range.a.consecutive), '108 to 132 months with PRS 0, or 120 to 144 months with PRS 1');
});

/* ---- a short count beside a longer range ---- */
/* Months and conditions, without the same time in years and without the list of what is missing. */
const brief = t => short(t).replace(/ \(missing: [^)]*\)/g, ''),
  /* The two figures of the line whose name begins so. */
  figuresAt = (v, key, name) => {
    const l = linesAt(v, key).filter(([n]) => n.startsWith(name));
    assert.equal(l.length, 1, `${key}: ${name} in ${linesAt(v, key).map(x => x[0])}`);
    return l[0].slice(1).map(brief);
  },
  RANGE = 'Guideline range for the minimum',
  UNCOVERED = 'With a refusal that § 3804(c) does not cover';
const refusedFirst = (e = '') => charge(1944, { ...DROVE, event: e }), // § 3802(a)(1), first offense with a refused test, OGS 7: 6 months
  shield = () => charge(1186, CLOSED); // § 6121(a), F-3, 7 years: at least 5 years, after any other sentence, § 6121(b), (c)
test('at the same time a short count with an open end leaves the top of a longer range as it is', () => {
  /* OGS 18 at 0: 36-48. The refused first offense has 72 hours or more, and with a maximum of 6 months never more than 3 months, 42 Pa.C.S. § 9756(b)(1). Without § 3804(c) it is probation. */
  for (const [l, n] of [
    [[refusedFirst('A'), counts.assault('A')], 1],
    [[counts.assault('A'), refusedFirst('A')], 2],
  ]) {
    const v = M.caseView(made(l, '0'));
    assert.deepEqual(figuresAt(v, 'range', RANGE), [
      '36 to 48 months',
      `36 months and 72 hours to 48 months and 72 hours or more if § 3804(c) applies to charge ${n}`,
    ]);
    assert.deepEqual(figuresAt(v, 'range', UNCOVERED), ['36 to 48 months', '36 to 48 months']);
  }
  /* A second offense at 0 is 3-6 with § 3804(c), and 5 days or more, never above 3 months, without it. Robbery at 0: 48-60. */
  const two = M.caseView(made([counts.dui('A'), counts.robbery('B')], '0', [DUI]));
  assert.deepEqual(figuresAt(two, 'range', RANGE), [
    '48 to 60 months',
    '51 to 66 months if § 3804(c) applies to charge 1',
  ]);
  assert.deepEqual(figuresAt(two, 'range', UNCOVERED), [
    '48 to 60 months',
    '48 months and 5 days to 60 months and 5 days or more',
  ]);
  /* The same without a refused test: § 3802(a)(1), second offense, and § 6105, F-1. */
  assert.deepEqual(
    figuresAt(M.caseView(made([charge(1930, DROVE), charge(1103, CLOSED)], '0', [DUI])), 'range', RANGE),
    ['36 to 48 months', '36 months and 5 days to 48 months and 5 days or more'],
  );
});
test('the open end stays where the count can go above the top, or where nothing limits it', () => {
  /* A refused first offense with a passenger under 18 is an M-1, § 3803(b)(4.1): 5 years, so up to 30 months. Theft at 0: 1-4. Without § 3804(c) nothing but probation is added to it. */
  const child = M.caseView(made([charge(1945, { ...DROVE, passenger: '13', event: 'A' }), counts.theft()], '0'));
  assert.deepEqual(figuresAt(child, 'range', RANGE), [
    '1 to 4 months or more if § 3804(c) applies to charge 1',
    '1 month and 72 hours to 4 months and 72 hours or more if § 3804(c) applies to charge 1',
  ]);
  assert.deepEqual(figuresAt(child, 'range', UNCOVERED), ['1 to 4 months', '1 to 4 months']);
  /* Five years that run after everything else: 48 + 60 and 60 + 60 at the same time too. They are more than half of the seven years, so that half is no limit. */
  assert.deepEqual(figuresAt(M.caseView(made([counts.robbery(), shield()], '0')), 'range', RANGE), [
    '108 to 120 months or more',
    '108 to 120 months or more',
  ]);
  /* Alone the count keeps its words. */
  assert.deepEqual(figuresAt(M.caseView(made([refusedFirst()], '0')), 'range', RANGE), [
    '72 hours or more if § 3804(c) applies',
    '72 hours or more if § 3804(c) applies',
  ]);
});
test('beside an excluded conviction only the total one after another turns on the refusal', () => {
  /* § 6105 at 0 and at 2: 36-48 and 60-72. The DUI at the same scores: 3-6 and 5-8. */
  for (const l of [
    [counts.gun(), counts.dui()],
    [counts.dui(), counts.gun()],
  ]) {
    const n = l[0].spec.offense === 1947 ? 1 : 2;
    assert.deepEqual(figuresAt(M.caseView(made(l, '3', [DUI])), 'range', 'With earlier DUIs left out'), [
      '36 to 48 months with PRS 0, or 60 to 72 months with PRS 2',
      `39 to 54 months with PRS 0, or 65 to 80 months with PRS 2, if § 3804(c) applies to charge ${n}`,
    ]);
  }
});
test('an offer that adds such a count changes the range one after another alone', async () => {
  const s = made([counts.assault('A')], '0', [], { offer: offer([counts.assault('A'), refusedFirst('B')]) }),
    find = key => M.compareView(s).figures.find(f => f.key === key);
  assert.equal(short(find('range').a.one), '36 to 48 months');
  assert.equal(short(find('range').b.concurrent), '36 to 48 months');
  assert.match(flat(find('range').b.consecutive), /if § 3804\(c\) applies to charge 2/);
  /* Without § 3804(c) the offer has 6 months of probation, § 3804(a)(1). So probation is no figure that stays the same. */
  assert.equal(find('probation').a.one, 'None');
  const shown = said(app.screen('Compare', s, { tab: 'case' }, { c: s, onClose() {} }));
  assert.doesNotMatch(shown, /Does not change:[^.]*probation/);
  for (const t of [shown, await page('short', s), await page('full', s)])
    assert.match(t, /None if § 3804\(c\) applies to charge 2 \(missing: which test, proof of refusal\)/);
});
test('no probation stands without a condition where there is none either way', () => {
  /* 35 P.S. § 780-113(a)(11), a first offense, at 0: OGS 7 in the corrections is 24 months of probation, and OGS 8 in the printed Code is 1-4 months. The DUI has a range of jail with § 3804(c) and without it. */
  const v = M.caseView(made([counts.dui('A'), charge(1316, { ...CLOSED, event: 'B' })], '0', [DUI]));
  assert.deepEqual(figuresAt(v, 'probation', 'With the printed Code'), ['None', 'None']);
});

/* ---- the range that goes with a refusal that § 3804(c) does not cover ---- */
test('an uncovered refusal never seems to raise the range to the term for an earlier crime of violence', async () => {
  /* Robbery at 3: 84-96. The refused first offense, OGS 7 at 3: 3-6, cut to 3 by its maximum of 6 months. Without § 3804(c): 6 months of probation. The ten years of § 9714(a)(1) are a minimum, and stand in that row. */
  const one = made([counts.robbery('A'), refusedFirst('B')], '3', [FIRST]),
    v = M.caseView(one);
  assert.deepEqual(figuresAt(v, 'range', RANGE), [
    '84 to 96 months',
    '87 to 99 months if § 3804(c) applies to charge 2',
  ]);
  assert.deepEqual(figuresAt(v, 'range', UNCOVERED + ' (charge 2, § 3804(a))'), ['84 to 96 months', '84 to 96 months']);
  assert.ok(!row(v, 'range').alts.some(a => /120 months/.test(a.together)));
  assert.deepEqual(figuresAt(v, 'minimum', UNCOVERED), [
    '10 years, and 6 months of probation',
    '10 years, and 6 months of probation',
  ]);
  /* At 4 with two earlier strikes: robbery 96-120, assault 84-120, the refused offense 3 (OGS 7: 4-7, cut to 3). Without § 3804(c) it is OGS 4: 1-4, cut to 3. */
  const two = M.caseView(made([counts.robbery('A'), counts.assault('A'), refusedFirst('B')], '4', TWO));
  assert.deepEqual(figuresAt(two, 'range', RANGE), [
    '96 to 120 months',
    '183 to 243 months if § 3804(c) applies to charge 3',
  ]);
  assert.deepEqual(figuresAt(two, 'range', UNCOVERED + ' (charge 3, § 3804(a))'), [
    '96 to 120 months',
    '181 to 243 months',
  ]);
  /* A second offense without § 3804(c), OGS 7 at 3: 3-6, cut to 3. */
  assert.deepEqual(
    figuresAt(M.caseView(made([counts.robbery('A'), counts.dui('B')], '3', [FIRST, DUI])), 'range', UNCOVERED),
    ['84 to 96 months', '87 to 99 months'],
  );
  /* The same in the comparison. */
  const beside = M.compareView({ ...one, offer: offer([counts.robbery('A')]) }).figures.find(f => f.key === 'range').a;
  assert.ok(
    beside.gaps.map(short).includes(UNCOVERED + ' (charge 2, § 3804(a)): 84 to 96 months.'),
    beside.gaps.join('|'),
  );
  /* The table of the report has each result whole, so there the ten years stand with their own name. */
  assert.match(
    await page('short', one),
    /With a refusal that § 3804\(c\) does not cover \(charge 2, § 3804\(a\)\), and one earlier crime of violence, as entered \(charge 1, § 9714\), together/,
  );
});
test('where something established moves the range too, the refusal is one more finding on top of all of it', () => {
  /* Robbery and § 6105 (OGS 16) at 3 with one earlier strike: 120 months or more, and 24-<30 at 0 or 36-48 at 2 for the second count after it. */
  const v = M.caseView(made([counts.robbery('A'), counts.lesser(), refusedFirst('B')], '3', [FIRST]));
  assert.deepEqual(figuresAt(v, 'range', UNCOVERED), [
    '120 months or more',
    '144 to less than 150 months or more with PRS 0, or 156 to 168 months or more with PRS 2',
  ]);
});

/* ---- the term of one episode beside another open result ---- */
test('a range that counts a 25-year term says so too where another open result is named first', () => {
  /* At 2: robbery 72-84, assault 60-72. Without the earlier DUI the refused or tested second offense is 3-6 at 0 and 4-7 at 1. With the term on charge 1: 300 + 60 + 3 = 363 to 300 + 72 + 6 = 378, and on charge 2: 300 + 72 + 3 = 375 to 390. One more month each at 1. */
  const ONLY = 'This counts the ordinary ranges of the other crimes of violence. Their minimum is open.',
    s = made([counts.robbery('A'), counts.assault('A'), charge(2034, DROVE)], '2', [...TWO, DUI]),
    lines = M.linesOf(row(M.caseView(s), 'range')),
    out = lines.find(l => /^With earlier DUIs left out/.test(l.name));
  assert.equal(
    short(out.apart),
    '363 to 378 months or more, or 375 to 390 months or more with PRS 0, or 364 to 379 months or more, or 376 to 391 months or more with PRS 1',
  );
  assert.equal(times(out.gaps.join(' '), ONLY), 1);
  /* The ordinary range counts no such term. */
  assert.equal(times(lines[0].gaps.join(' '), ONLY), 0);
  for (const name of ['Case', 'Court']) assert.ok(said(app.screen(name, s, { tab: 'case' })).includes(ONLY), name);
  /* That one episode brings the term once stands with the result itself, in the row that it leads. */
  assert.equal(
    times(
      row(M.caseView(s), 'minimum')
        .alts.map(a => a.once)
        .join(' '),
      'it is counted once',
    ),
    1,
  );
});

/* ---- an old case in which the other count of a drive is counted now ---- */
test('a row that spoke for the first count of a drive goes with the same row for the second one', () => {
  /* One drive, § 3802(a)(1) with a refused test and § 3802(c). An older version counted the first one, and this one counts the second, which waits for nothing. Without the earlier DUI: OGS 9 at 0, 3-6, for either count. */
  const drive = [counts.dui('A'), charge(2034, { ...DROVE, event: 'A' })];
  for (const [l, figure, other] of [
    [drive, '3 to 6 months', '2 to 6 months'],
    /* The theft at 1 is 2-5 and runs beside it or after it. */
    [
      [...drive, counts.theft()],
      '3 to 6 months concurrent, 5 to 11 months consecutive',
      '2 to 6 months concurrent, 5 to 11 months consecutive',
    ],
  ]) {
    const stored = JSON.parse(
        JSON.stringify(
          Saved.stamp(
            Saved.pack({ ...made(l, '1', [DUI]), id: 'old', updated: 1766600000000, law: Saved.LAW }),
            blankCase(),
          ),
        ),
      ),
      side = stored.shown.charged,
      left = side.totals.find(x => /^With earlier DUIs left out/.test(x[0]));
    assert.deepEqual(
      side.counts.slice(0, 2).map(x => x.counted),
      [false, true],
    );
    assert.equal(short(left[1]), figure);
    stored.law = { ...stored.law, engine: 'an older one' };
    [side.counts[0].counted, side.counts[1].counted] = [true, false];
    left[0] = left[0].replace('charge 2', 'charge 1');
    const rows = () => {
      const c = Saved.opened(JSON.parse(JSON.stringify(stored)), blankCase());
      return Saved.differences(c.before, blankCase()).sides[0].totals.filter(t =>
        /earlier DUIs left out/.test(t.label),
      );
    };
    assert.deepEqual(rows(), []);
    /* A figure that did change is told once, with both sides of it. */
    left[1] = left[1].replace(/^3/, '2');
    assert.deepEqual(
      rows().map(t => [t.before, t.now].map(short)),
      [[other, figure]],
    );
  }
});
test('a note of an old case that got one more sentence says each sentence once', () => {
  const MORE = ' With other convictions beside it the score can also stay at 3.',
    stored = JSON.parse(
      JSON.stringify(
        Saved.stamp(
          Saved.pack({
            ...made([counts.gun(), counts.dui()], '3', [DUI]),
            id: 'old',
            updated: 1766600000000,
            law: Saved.LAW,
          }),
          blankCase(),
        ),
      ),
    ),
    lead = stored.shown.charged.totals.find(x => x[0].startsWith(LEFT));
  assert.ok(lead[2].endsWith(MORE), lead[2]);
  stored.law = { ...stored.law, engine: 'an older one' };
  lead[2] = lead[2].replace(MORE, '');
  lead[1] = lead[1].replace('36 to 48', '35 to 48');
  const { before } = Saved.opened(JSON.parse(JSON.stringify(stored)), blankCase()),
    [told] = Saved.differences(before, blankCase()).sides[0].totals.filter(t => /35 to 48/.test(flat(t.before)));
  assert.equal(times(told.note, NONE_LEFT), 1);
  assert.equal(times(told.note, MORE.trim()), 1);
});

/* ---- 6. the client's table beside an offer ---- */
test('the table of the client calls no sentence the longest that the law allows where a line below it is longer', async () => {
  const s = made([counts.robbery('A'), counts.assault('A')], '0', TWO, { offer: offer([counts.robbery('A')]) }),
    t = await page('client', s),
    table = t.slice(t.indexOf('What the offer changes'));
  assert.match(table, /Ordinary longest sentence 20 years if they run at the same time, 40 years if one after another/);
  assert.match(table, /50 years or more/);
  assert.doesNotMatch(table.slice(0, table.indexOf('50 years or more')), /Longest sentence the law allows/);
  /* One earlier crime of violence: 10 years, and twice that is the ordinary maximum of 20 years. Nothing is longer. */
  const one = await page(
    'client',
    made([counts.robbery('A'), counts.assault('A')], '0', [FIRST], { offer: offer([counts.robbery('A')]) }),
  );
  assert.match(
    one.slice(one.indexOf('What the offer changes')),
    /Longest sentence the law allows 20 years if they run/,
  );
});

/* ---- 7. two DUI counts of one drive on page one of the client's sheet ---- */
test('page one gives the client both figures of two DUI counts that may not merge', async () => {
  /* § 3802(a)(1) and (c), each a first offense: 6 months each, § 3803. One at a time 6 months, one after the other 12. */
  const s = made([charge(1927, { event: 'A' }), charge(2031, { event: 'A' })], '0'),
    [first] = await pages('client', s);
  assert.match(
    first,
    /If the charges do not merge 6 months if they run at the same time, 12 months if one after another/,
  );
  assert.doesNotMatch(first, /another fact is proven/);
  /* With a minor in the car as a second such case, § 3803(b)(4.1): 5 years each. The minimum is 90 days for the one and 5 days for the other, § 3804(c) and (a), each with one month for the passenger, § 3804(c.1). */
  const TOWN = { ...DROVE, event: 'A', passenger: '13' },
    [minor] = await pages('client', made([charge(1932, { ...TOWN, bac: '0.09' }), charge(2036, TOWN)], '1', [DUI]));
  assert.match(
    minor,
    /If the charges do not merge 5 years if they run at the same time, 10 years if one after another/,
  );
  assert.match(
    minor,
    /If the charges do not merge (?:at least )?90 days,? plus 1 month if they run at the same time, (?:at least )?95 days,? plus 2 months if one after another/i,
  );
});
test('page one says nothing of a score where no range stands, and names the charge of the one minimum that is settled', async () => {
  /* A refused second offense, which is open, and § 3802(a)(1), general impairment, a first offense: 6 months of probation, § 3804(a)(1). Both are DUI charges. Nobody has answered the questions about earlier cases. */
  const open = o => made([charge(1947, DROVE), charge(1927, DROVE)], '1', [], { history: undefined, ...o }),
    [first] = await pages('client', open()),
    SCORE = 'The guideline range uses a prior record score';
  assert.match(first, /Guideline range for the minimum Not settled yet\./);
  assert.ok(!first.includes(SCORE), first);
  assert.ok(first.includes('The minimum of 6 months of probation applies to charge 2.'), first);
  assert.doesNotMatch(first, /The DUI minimum applies to that charge/);
  /* With one DUI and a settled range both sentences stand as before: theft at 1 is 2-5 months. */
  const [plain] = await pages('client', made([charge(1927, DROVE), counts.theft()], '1'));
  assert.ok(plain.includes(SCORE + ' of 1 for each charge.'), plain);
  assert.ok(plain.includes('The DUI minimum applies to that charge.'), plain);
  /* Where the ranges are probation alone, that is what the score brings: 6 months at 0. */
  const [none] = await pages('client', made([charge(1927, DROVE)], '0'));
  assert.ok(none.includes(SCORE + ' of 0.'), none);
});
test('with a third charge the two columns stay, and the open merger is no fact that somebody proves', async () => {
  const [first] = await pages(
    'client',
    made([charge(1927, { event: 'A' }), charge(2031, { event: 'A' }), charge(595, CLOSED)], '0'),
  );
  assert.match(first, /If the charges do not merge/);
  assert.match(first, /Could be longer if the charges do not merge\./);
  assert.doesNotMatch(first, /another fact is proven|if they run at the same time/);
});
