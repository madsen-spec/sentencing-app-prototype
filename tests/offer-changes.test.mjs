/* What an offer changes, in two places: the first line of the sheet says how many main figures and areas of consequences change, and the row of a charge that left the offer has the first figures. */
import { M, assert, charge, caseOf, done, flat, server, test } from './review/kit.mjs';
import { reader } from '../tools/words.mjs';
test.after(done);
const app = await reader(server),
  { sayChanges } = await server.ssrLoadModule('/src/app/screens/Compare.jsx'),
  { mergeCase } = await server.ssrLoadModule('/src/app/merge.js'),
  { changedFigures, compared } = await server.ssrLoadModule('/src/app/screens/Moves.jsx');
const AGG = 98, // § 2702(a)(1), first-degree felony, 20 years
  GUN = 1104, // § 6105(a)(1), 20 years
  DUI = 2034, // 75 Pa.C.S. § 3802(c), second offense, 5 years
  RETAIL = 595, // § 3929(a)(1), over $1,000, 7 years
  SIMPLE = 85, // § 2701(a)(1), 2 years
  THEFT = 430, // § 3921(a), over $2,000, 7 years
  RAISED = 1103, // § 6105(a)(1), a felony of the first degree because of an earlier conviction, OGS 18
  LEFT_OUT = { outRaiser: 'no' }, // that conviction does not count in the score
  numbered = l => l.map(([id, n, more, facts = {}]) => charge(id, facts, { uid: 'c' + n, n, ...more })),
  /* charges and offer: [the line, its number, how it ended, its facts]. The offer keeps the uid of a charge that was copied into it. */
  make = (charges, offer, o = {}) =>
    caseOf(numbered(charges), {
      id: 'demo1',
      prs: '2',
      dates: { offense: '2026-03-01' },
      offer: numbered(offer),
      side: 'offer',
      ...o,
    }),
  said = r => flat(r.said.join(' ')),
  sheet = s => said(app.screen('Compare', s, { tab: 'case' }, { c: s, onClose() {} })),
  /* The Case page after charges left the offer, in this order. */
  after = (s, ...gone) =>
    said(
      app.screen('Case', s, {
        tab: 'case',
        held: {
          rows: {
            'demo1|offer': {
              order: ['c1', 'c2', 'c3', 'c4'],
              gone: Object.fromEntries(
                gone.map(n => ['c' + n, { title: ['Charge ' + n, ''], id: n, side: 'the offer', more: '' }]),
              ),
            },
          },
        },
      }),
    ),
  /* The part of the page between the row and the next one. */
  row = (t, n) => t.slice(t.indexOf(`Charge ${n}, removed from the offer.`)).split(/(?<!“)Compare totals/)[0],
  FIRST = 'As charged, then with the offer now:';

test('the first line counts the figures and the areas that change, in full sentences', () => {
  const lines = n =>
      Array.from({ length: n }, (_, i) => ['concurrent', 'consecutive'].map(how => ({ label: 'f' + i, how }))).flat(),
    say = (figures, areas, o = {}) =>
      sayChanges({ blind: '', limits: [], moved: Array(areas).fill({}), ...o }, lines(figures));
  for (const [figures, areas, o, words] of [
    [3, 2, {}, '3 main figures and 2 areas of consequences change.'],
    [1, 1, {}, '1 main figure and 1 area of consequences change.'],
    [3, 0, {}, '3 main figures change. No area of consequences changes.'],
    [1, 0, {}, '1 main figure changes. No area of consequences changes.'],
    [0, 2, {}, 'No main figure changes. 2 areas of consequences change.'],
    [0, 1, {}, 'No main figure changes. 1 area of consequences changes.'],
    [0, 0, {}, 'No main figure and no area of consequences changes.'],
    [2, 0, { blind: 'why' }, '2 main figures change. The consequences are not compared.'],
    [0, 0, { blind: 'why' }, 'No main figure changes. The consequences are not compared.'],
    [
      2,
      1,
      { limits: ['why'] },
      '2 main figures change. 1 area of consequences changes, as far as they can be compared.',
    ],
    [
      2,
      0,
      { limits: ['why'] },
      '2 main figures change. No area of consequences changes, as far as they can be compared.',
    ],
  ])
    assert.equal(say(figures, areas, o), words);
});
test('the numbers in the first line are those of the lists below it', () => {
  const LISTED = [
    [
      [
        [AGG, 1],
        [GUN, 2],
        [DUI, 3],
      ],
      [
        [AGG, 1],
        [DUI, 3],
      ],
    ],
    [
      [
        [AGG, 1],
        [RETAIL, 2],
        [SIMPLE, 3],
      ],
      [[RETAIL, 2]],
    ],
    [[[AGG, 1]], [[SIMPLE, 2]]],
    [
      [
        [RETAIL, 1],
        [THEFT, 2],
      ],
      [[RETAIL, 1]],
    ],
    [
      [
        [AGG, 1],
        [SIMPLE, 2],
      ],
      [
        [AGG, 1],
        [SIMPLE, 2],
      ],
    ],
  ];
  for (const [charges, offer] of LISTED)
    for (const prs of ['2', null]) {
      const s = make(charges, offer, { prs }),
        t = sheet(s),
        { changed } = changedFigures(compared(s).figures),
        /* The figures by their names, read from the sheet itself. */
        shown = [...new Set(changed.map(l => l.label))].filter(l => t.includes(l)).length,
        areas = M.compareView(s).moved.length,
        [, figures = 'No', , moved = 'no'] =
          /(\d+|No) main figures?(?: changes?\.)?( and)? (\d+|No|no) areas? of consequences/.exec(t),
        n = w => (/no/i.test(w) ? 0 : +w);
      assert.deepEqual([n(figures), n(moved)], [shown, areas], t.slice(0, 300));
      assert.equal(t.includes('Go to the consequences'), areas > 0);
      assert.ok(t.search(/main figure/) < t.indexOf('The offer'), 'the count stands first');
    }
});
test('nothing is counted where the two sides cannot be compared', () => {
  const t = sheet(make([[AGG, 1]], []));
  assert.match(t, /The offer has no charge yet\./);
  assert.doesNotMatch(t, /main figure/);
});
test('“None found” beside another way of saying that there is none is no figure that changes', () => {
  const figure = (a, b) => [
    { key: 'minimum', label: 'Highest known mandatory minimum', a: { one: a, gaps: [] }, b: { one: b, gaps: [] } },
  ];
  for (const [a, b] of [
    ['None found', 'None on these charges by themselves'],
    ['None', 'None found'],
  ]) {
    const { changed, same, lines } = changedFigures(figure(a, b));
    assert.deepEqual([changed.length, same.length], [0, 0]);
    assert.ok(lines[0].other, 'the sheet says that something beside the figure differs');
  }
  /* A condition is news, and so is every number. */
  for (const b of ['None if § 3804(c) applies to charge 2', '90 days'])
    assert.equal(changedFigures(figure('None', b)).changed.length, 1, b);
});

/* ---- the row of a charge that left the offer ---- */
test('the row has the range first, then the maximum, as charged and with the offer, and counts the others', () => {
  /* 20, 20 and 5 years one after another are 45, and without the firearm 25. */
  const s = make(
      [
        [AGG, 1],
        [GUN, 2],
        [DUI, 3],
      ],
      [
        [AGG, 1],
        [DUI, 3],
      ],
    ),
    t = row(after(s, 2), 2),
    { changed } = changedFigures(compared(s).figures),
    names = [...new Set(changed.map(l => l.label))];
  assert.ok(t.includes(FIRST), t);
  assert.ok(t.indexOf('ange for the minimum') < t.indexOf('aximum'), t);
  assert.match(t, /aximum, consecutive As charged 45 years[^,]*, with the offer 25 years/);
  assert.ok(names.length > 2);
  assert.match(t, new RegExp(`${names.length - 2} more main figures? changes?\\.`));
  assert.match(t, /Unofficial AI test\./, 'the figures have the notice of the test version');
});
test('where neither side has a range, the probation stands first in the row and in the sheet, as on Case', () => {
  /* Retail theft at a gravity score of 7 and a prior record score of 0 is probation alone. */
  const s = make(
      [
        [RETAIL, 1],
        [RETAIL, 2],
      ],
      [[RETAIL, 1]],
      { prs: '0' },
    ),
    { figures } = compared(s);
  assert.deepEqual(
    figures.slice(0, 2).map(f => f.key),
    ['probation', 'maximum'],
  );
});
test('the row leaves out the length in years, and never the score that a range goes with', () => {
  /* The printed matrix at a gravity score of 18: 36 to 48 months at a prior record score of 0, and 48 to 60 at 1. */
  const s = make(
      [
        [RAISED, 1, {}, LEFT_OUT],
        [AGG, 2],
        [DUI, 3],
      ],
      [
        [RAISED, 1, {}, LEFT_OUT],
        [DUI, 3],
      ],
    ),
    t = row(after(s, 2), 2);
  assert.match(t, /with the offer 36 to 48 months with PRS 0 or 48 to 60 months with PRS 1/);
  assert.doesNotMatch(t, /3 to 4 years/);
  assert.match(sheet(s), /36 to 48 months 3 to 4 years, with PRS 0/);
});
test('only the row of the charge that left last has figures', () => {
  const s = make(
    [
      [AGG, 1],
      [RETAIL, 2],
      [SIMPLE, 3],
    ],
    [[SIMPLE, 3]],
  );
  for (const [order, last, other] of [
    [[1, 2], 2, 1],
    [[2, 1], 1, 2],
  ]) {
    const t = after(s, ...order);
    assert.equal(t.split(FIRST).length - 1, 1);
    assert.ok(row(t, last).includes(FIRST), t);
    assert.equal(t.split('Compare totals').length - 1, 1);
    assert.ok(t.includes(`Charge ${other}, removed from the offer.`));
  }
});
test('no figure stands in the row without the notice that goes with it, and none where the offer is empty', () => {
  /* Charge 1 is marked as merged into the lesser charge 2, so the totals can be too low. */
  const merged = make(
    [
      [AGG, 1],
      [SIMPLE, 2],
      [RETAIL, 3],
    ],
    [
      [AGG, 1, { outcome: 'merged' }],
      [SIMPLE, 2],
    ],
  );
  assert.ok(compared(merged).merged.length > 0);
  const t = row(after(merged, 3), 3);
  assert.match(t, /A notice goes with these totals\. Read it under “Compare totals\.”/);
  assert.doesNotMatch(t, /year|month|As charged,/);
  const none = row(after(make([[AGG, 1]], []), 1), 1);
  assert.match(none, /The offer has no charge yet\./);
  assert.doesNotMatch(none, /year|month|As charged,/);
});
test('two windows that disagree on the score leave the row without a figure until one is chosen', () => {
  const kept = make(
      [
        [AGG, 1],
        [GUN, 2],
        [DUI, 3],
      ],
      [
        [AGG, 1],
        [DUI, 3],
      ],
    ),
    both = mergeCase(kept, { ...kept, prs: '3' }, { ...kept, prs: '4' }).value,
    t = row(after(both, 2), 2);
  assert.match(t, /Choose the prior record score to see the two sides beside each other\./);
  assert.doesNotMatch(t, /year|month|As charged,/);
});
