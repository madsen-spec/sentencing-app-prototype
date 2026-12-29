import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBatch,
  documentIssue,
  sourceDate,
  validDate,
  keyOf,
  clashes,
  ended,
  formOf,
  linesNear,
  optionsFor,
  packetIssue,
  rowIssue,
  writtenOtherwise,
} from '../src/app/intake/decisions.mjs';

// These are synthetic shape tests. The separate browser tests send real PDFs and images through reader 1.8.1.
const digest = '0'.repeat(64);
const group = 'complaint:1';
const base = {
  title: '18',
  kind: 'complaint',
  group,
  grade: 'M2',
  quantity_basis: 'printed_quantity',
  evidence: { page: 1 },
};
const a = {
  ...base,
  number: '1',
  id: 'p1-r1',
  section: '2701',
  subsection: '(a)(1)',
  description: 'Simple Assault',
  counts: 2,
};
const b = {
  ...base,
  number: '2',
  id: 'p1-r2',
  section: '2705',
  subsection: null,
  description: 'Recklessly Endangering Another Person',
  counts: 1,
};
const source = {
  schema: 'pa-charge-reader/1',
  version: '1.8.1',
  status: 'review_required',
  human_verified: false,
  source_sha256: digest,
  page_count: 2,
  pages: [
    { page: 1, row_ids: [a.id, b.id] },
    { page: 2, row_ids: [] },
  ],
  row_count: 2,
  charges: [a, b],
  candidates: [{ page: 2 }],
  groups: [{ group, row_count: 2, represented_quantity: 3, known_quantity_subtotal: 3, unknown_quantity_rows: 0 }],
};
const catalog = [
  { id: 85, cite: '18 Pa.C.S. § 2701(a)(1)', cls: 'M2' },
  { id: 123, cite: '18 Pa.C.S. § 2705', cls: 'M-2' },
  { id: 900, cite: '18 Pa.C.S. § 2701(a)(11)', cls: 'M2' },
  { id: 901, cite: '18 Pa.C.S. § 2701(a)(1)', cls: 'M1' },
  { id: 902, cite: '18 Pa.C.S. § 2701(a)(1)', cls: 'M2', removed: true },
];
const step = () => ({ status: 'checked', changed_fields: [] });
function item() {
  const projection = structuredClone(source);
  projection.review = {
    extraction_version: '1.8.1',
    steps_complete: true,
    checked_pages: [1, 2],
    checked_candidates: [0],
    decisions: { [a.id]: step(), [b.id]: step() },
    excluded_ids: [],
  };
  const review = {
    schema: 'pa-charge-review/1',
    source_sha256: digest,
    reader_version: '1.8.1',
    review_steps_complete: true,
    extraction: structuredClone(source),
  };
  const choices = {
    [keyOf(a)]: { choice: '85', ok: true, date: '2025-04-08' },
    [keyOf(b)]: { choice: '123', ok: true, date: '2025-03-02' },
  };
  return { projection, review, choices, catalog, identity: true, counsel: true, digest };
}
test('two printed rows, three separate allegations with no matter fields', () => {
  const input = item(),
    before = structuredClone(input);
  const batch = buildBatch(input);
  assert.deepEqual(
    batch.map(x => [x.id, x.source.row, x.source.unit, x.date]),
    [
      [85, a.id, 1, '2025-04-08'],
      [85, a.id, 2, '2025-04-08'],
      [123, b.id, 1, '2025-03-02'],
    ],
  );
  assert.deepEqual(Object.keys(batch[0]), ['id', 'date', 'source']);
  assert.deepEqual(
    Object.keys(batch[0].source).sort(),
    ['reader', 'sha256', 'group', 'page', 'row', 'number', 'unit', 'quantity'].sort(),
  );
  assert.deepEqual(input, before);
});
test('only exact supported citations, subsection and grade become choices', () => {
  assert.deepEqual(
    optionsFor(a, catalog).map(x => x.id),
    [85],
  );
  for (const bad of [
    { grade: 'F3' },
    { title: '19' },
    { section: '2701.1' },
    { subsection: null },
    { description: ' ' },
  ])
    assert.deepEqual(optionsFor({ ...a, ...bad }, catalog), []);
});
test('readable dates and leap days pass. Unknown dates, invalid dates and earlier editions stay unresolved', () => {
  assert.equal(sourceDate(' 2/29/2024 '), '2024-02-29');
  for (const s of [
    '07/15/26',
    '7-15-2026',
    '07.15.2026',
    'July 15, 2026',
    'Jul. 15 2026',
    '15 July 2026',
    'JULY 15th, 2026',
  ])
    assert.equal(sourceDate(s), '2026-07-15', s);
  assert.equal(sourceDate('Sept. 1, 2025'), '2025-09-01');
  for (const s of [
    '15/07/2026',
    '07/2026',
    'July 2026',
    '07/15/26 - 07/16/26',
    '07/15-2026',
    'on or about 07/15/2026',
    '02/30/2026',
    'Juli 15, 2026',
    'Mayor 5, 2026',
    '07/15/98',
    '7/15/202',
  ])
    assert.equal(sourceDate(s), '', s);
  assert.ok(validDate('2024-01-01'));
  for (const d of ['2023-12-31', '2025-02-29', '2026-13-05', '2025-01-00', '2025-1-1', '2025-04-08Z', '', null])
    assert.equal(validDate(d), false);
});
test('a confirmed date in the reader takes precedence', () => {
  const input = item();
  input.projection.charges[0].offense_date = '4/8/2025';
  assert.equal(buildBatch(input).length, 3);
  input.choices[keyOf(a)].date = '2025-04-09';
  assert.throws(() => buildBatch(input));
});
test('a nonoverlapping range may be confirmed once', () => {
  const input = item();
  input.projection.charges[0].number = '3–4';
  assert.equal(buildBatch(input).length, 3);
});
test('the number of a footnote and the S of a summary offense do not hide a line, another grade does', () => {
  const list = [
    { id: 1, cite: '75 Pa.C.S. § 3732(a)', cls: 'F-3^1' },
    { id: 2, cite: '75 Pa.C.S. § 3736(a)', cls: 'Summary' },
    { id: 3, cite: '75 Pa.C.S. § 3736(a)', cls: 'M-3' },
  ];
  const row = { ...a, title: '75', section: '3732', subsection: '(a)', grade: 'F3' };
  const ids = o => optionsFor({ ...row, ...o }, list).map(e => e.id);
  assert.deepEqual(ids({}), [1]);
  assert.deepEqual(ids({ grade: 'F31' }), []);
  for (const grade of ['S', 'Summary', 'SUMMARY OFFENSE'])
    assert.deepEqual(ids({ section: '3736', grade }), [2], grade);
  assert.deepEqual(ids({ section: '3736', grade: 'M' }), []);
});
test('a subsection written another way is named, and never taken for the printed one', () => {
  for (const subsection of ['A1', '(A)(1)', 'a (1)']) {
    const row = { ...a, subsection };
    assert.deepEqual(optionsFor(row, catalog), [], subsection);
    assert.deepEqual(writtenOtherwise(row, catalog), ['(a)(1)'], subsection);
  }
  assert.deepEqual(writtenOtherwise({ ...a, subsection: 'A11' }, catalog), ['(a)(11)']);
  assert.deepEqual(writtenOtherwise(a, catalog), []);
  assert.deepEqual(writtenOtherwise({ ...a, subsection: 'A1', grade: 'F1' }, catalog), []);
});
test('the lines of the section are shown once each, those of the same grade first', () => {
  const list = [...catalog, { id: 950, cite: '18 Pa.C.S. § 2701(a)(1)', cls: 'M-2' }];
  assert.deepEqual(
    linesNear({ ...a, subsection: '(b)', grade: 'M1' }, list).map(e => e.id),
    [901, 85, 900],
  );
});
test('a row the reader does not vouch for says so, with the way out', () => {
  assert.equal(rowIssue(a), null);
  assert.equal(rowIssue({ ...a, counts: null, quantity_basis: null }), null, 'a missing quantity is asked for anyway');
  assert.equal(rowIssue({ ...a, provisional: true }).hand, true);
  for (const quantity_basis of ['numbered_count', 'one_listed_row', null])
    assert.deepEqual([true, true], (({ hand, one }) => [hand, one])(rowIssue({ ...a, quantity_basis })));
  /* A docket sheet and an information print each count on a line of its own, so there one line is one count. */
  for (const g of ['mdj_docket:1', 'cp_docket:1', 'information:1'])
    assert.equal(rowIssue({ ...a, group: g, counts: 1, quantity_basis: 'one_listed_row' }), null, g);
  assert.equal(rowIssue({ ...a, group: 'notice:1', counts: 1, quantity_basis: 'one_listed_row' }).one, true);
  /* Until December 28, 2026, any attempt or conspiracy had to stay out. The list has figures for them, so only a word that is none of the three stops. */
  assert.equal(rowIssue({ ...a, inchoate: 'Conspiracy' }), null);
  const word = rowIssue({ ...a, inchoate: 'attempt or conspiracy' });
  assert.equal(word.hand, undefined);
  assert.match(word.text, /Write one word/);
  assert.doesNotMatch(word.text, /reason/);
  const d = item();
  d.projection.charges[1].provisional = true;
  assert.match(packetIssue(d.projection, d.review.extraction), /^Page 1, offense 2: The reader is not sure/);
});
test('each kind of document that cannot go in has words of its own', () => {
  const x = item().review.extraction,
    say = o => documentIssue({ ...x, ...o });
  assert.equal(say({}), '');
  assert.equal(say({ groups: [] }), '', 'it can be entered by hand');
  /* Both were refused until the opposite was asked for (December 28, 2026): a docket sheet alone, and several papers of one case in one PDF. */
  assert.equal(say({ groups: [{ group: 'mdj_docket:1' }] }), '');
  assert.equal(say({ groups: [{ group }, { group: 'notice:1' }, { group: 'mdj_docket:1' }] }), '');
  assert.match(say({ status: 'unreadable' }), /Nothing could be read/);
});
test('a document without a list can be entered by hand, page by page, and nothing else can pass that way', () => {
  const make = () => {
    const d = item(),
      row = (r, page) => ({
        ...r,
        kind: 'manual',
        group: 'manual:' + page,
        quantity_basis: 'reviewer_entered',
        evidence: { page },
      });
    d.review.extraction = { ...d.review.extraction, charges: [], groups: [], row_count: 0 };
    d.projection.charges = [row(a, 1), row(b, 2)];
    d.projection.pages = [
      { page: 1, row_ids: [a.id] },
      { page: 2, row_ids: [b.id] },
    ];
    d.projection.groups = d.projection.charges.map(r => ({
      group: r.group,
      row_count: 1,
      represented_quantity: r.counts,
      known_quantity_subtotal: r.counts,
      unknown_quantity_rows: 0,
    }));
    d.choices = Object.fromEntries(
      d.projection.charges.map((r, i) => [keyOf(r), { choice: ['85', '123'][i], ok: true, date: '2025-04-08' }]),
    );
    return d;
  };
  const batch = buildBatch(make());
  assert.deepEqual(
    batch.map(x => [x.id, x.source.page, x.source.byHand]),
    [
      [85, 1, true],
      [85, 1, true],
      [123, 2, true],
    ],
  );
  for (const change of [
    d => (d.projection.charges[0].quantity_basis = 'printed_quantity'),
    d => (d.projection.charges[0].kind = 'complaint'),
    d => (d.projection.groups[0].group = 'mdj_docket:1'),
    d => (d.review.extraction.groups = [{ group: 'mdj_docket:1' }]),
  ]) {
    const d = make();
    change(d);
    assert.throws(() => buildBatch(d));
  }
});
test('a count says which photo it came from and what a person corrected, without the words themselves', () => {
  const d = item();
  d.projection.review.decisions[a.id].changed_fields = ['grade', 'description'];
  d.review.extraction.charges[0].grade = 'M1';
  d.review.extraction.charges[0].description = 'Simp1e';
  d.manifest = [
    { page: 1, from: 'camera', sha256: '7'.repeat(64) },
    { page: 2, from: 'photo', sha256: '8'.repeat(64) },
  ];
  const [x] = buildBatch(d);
  assert.deepEqual([x.source.from, x.source.original], ['camera', '7'.repeat(64)]);
  assert.deepEqual(x.source.edited, { grade: 'M1', description: true });
  d.manifest = [{ page: 1, from: 'file', sha256: digest }];
  assert.deepEqual([buildBatch(d)[0].source.from, buildBatch(d)[0].source.original], ['file', undefined]);
});
test('a row entered by hand in the place of one that was read keeps what the reader had, but not its quantity', () => {
  const d = item(),
    made = { ...a, id: 'added-1', counts: 1, quantity_basis: 'reviewer_entered', grade: 'M2' };
  d.review.extraction.charges[0].grade = 'M1';
  d.review.extraction.charges[0].counts = 7;
  d.projection.charges[0] = made;
  d.projection.pages[0].row_ids = d.projection.pages[0].row_ids.map(id => (id === a.id ? made.id : id));
  d.projection.review.decisions = {
    [made.id]: { status: 'checked', changed_fields: ['number', 'grade', 'counts', 'description'] },
    [b.id]: step(),
    [a.id]: { status: 'excluded', changed_fields: [] },
  };
  d.projection.review.excluded_ids = [a.id];
  for (const k of ['represented_quantity', 'known_quantity_subtotal'])
    d.projection.groups[0][k] = d.projection.charges.reduce((n, r) => n + r.counts, 0);
  d.choices = { ...d.choices, [keyOf(made)]: { choice: '85', ok: true, date: '2025-04-08' } };
  d.origins = { [made.id]: a.id };
  const [x] = buildBatch(d);
  assert.deepEqual([x.source.row, x.source.given, x.source.byHand], [made.id, true, undefined]);
  assert.deepEqual(x.source.edited, { grade: 'M1' });
  delete d.origins;
  assert.equal(buildBatch(d)[0].source.byHand, true, 'one that stands for nothing that was read');
});
test('an attempt goes in as one, when the list has figures for it', () => {
  const d = item();
  d.projection.charges[0].inchoate = 'Criminal attempt';
  d.begins = e => e.id === 85;
  const batch = buildBatch(d);
  assert.deepEqual(
    batch.map(x => [x.id, x.begun, x.source.form]),
    [
      [85, true, 'attempt'],
      [85, true, 'attempt'],
      [123, undefined, undefined],
    ],
  );
  assert.deepEqual(
    ['Attempt', 'SOLICITATION', 'conspiracy', 'both', ''].map(inchoate => formOf({ inchoate })),
    ['attempt', 'solicitation', 'conspiracy', '', ''],
  );
});
test('a charge that was held for court is still open, and one that ended is not', () => {
  for (const s of [
    'Held for Court',
    'HELD FOR COURT',
    'Waived for Court',
    'Bound Over',
    'Held for Court (Lower Court)',
  ])
    assert.equal(ended(s), false, s);
  for (const s of [
    'Withdrawn',
    'Dismissed',
    'Nolle Prossed',
    'Guilty Plea',
    'Held for Court / Withdrawn',
    'Waived',
    '?',
  ])
    assert.equal(ended(s), true, s);
  assert.equal(ended(''), false);
  const d = item();
  d.projection.charges[1].disposition = 'Held for Court';
  assert.equal(buildBatch(d).length, 3);
  assert.match(rowIssue({ ...a, disposition: 'Withdrawn' }).text, /“Withdrawn.”/);
  assert.equal(rowIssue({ ...a, disposition: 'Withdrawn' }).open, true);
});
test('a paper that never prints parentheses finds the line without them, a complaint does not', () => {
  const ids = o => optionsFor({ ...a, ...o }, catalog).map(e => e.id);
  assert.deepEqual(ids({ subsection: 'A1', group: 'mdj_docket:1' }), [85]);
  assert.deepEqual(ids({ subsection: 'A11', group: 'mdj_docket:1' }), [900]);
  assert.deepEqual(ids({ subsection: 'A1', group }), []);
  assert.deepEqual(ids({ subsection: '(a)(1)(1)', group: 'mdj_docket:1' }), [], 'with parentheses they count');
});
test('one number twice on one paper is a clash, on two papers it is none', () => {
  const row = (g, number) => ({ group: g, number });
  assert.equal(clashes([row('complaint:1', '1'), row('mdj_docket:1', '1')]).length, 0);
  assert.equal(clashes([row('complaint:1', '1'), row('complaint:1', '01')]).length, 1);
  assert.equal(clashes([row('complaint:1', '1-3'), row('complaint:1', '2')]).length, 1);
  assert.equal(clashes([row('notice:1', null), row('notice:1', null)]).length, 0);
});
const refusals = {
  'raw extraction without review': d => (d.projection = d.review.extraction),
  'older reader': d => (d.projection.version = '1.8.0'),
  'old extraction': d => (d.review.extraction.version = '1.7.0'),
  'wrong source digest': d => (d.digest = '1'.repeat(64)),
  'mismatched review': d => (d.review.source_sha256 = '2'.repeat(64)),
  'inconsistent original': d => (d.review.extraction.source_sha256 = '3'.repeat(64)),
  'unreadable source': d => (d.review.extraction.status = 'unreadable'),
  'unknown reader schema': d => (d.projection.schema = 'other'),
  'unexpected human verification flag': d => (d.projection.human_verified = true),
  'unreviewed page': d => (d.projection.review.checked_pages = [1]),
  'repeated physical page': d => (d.projection.review.checked_pages = [1, 1]),
  'unreviewed area': d => (d.projection.review.checked_candidates = []),
  'incorrect area reference': d => (d.projection.review.checked_candidates = [1]),
  'incomplete review': d => (d.review.review_steps_complete = false),
  'partial projection': d => (d.projection.review.steps_complete = false),
  'pending row': d => (d.projection.review.decisions[b.id].status = 'pending'),
  'disputed row': d => (d.projection.review.excluded_ids = [b.id]),
  'missing source row': d => d.projection.pages[0].row_ids.pop(),
  'page mismatch': d => (d.projection.charges[1].evidence = { page: 2 }),
  /* A second list in the document is no reason any more. A charge of a list that the document does not have is one. */
  'group that was not read': d => {
    d.projection.charges[1].group = d.projection.groups[0].group = 'bail_bond:2';
    d.projection.charges[1].kind = 'bail_bond';
    d.choices[keyOf(d.projection.charges[1])] = { choice: '123', ok: true, date: '2025-03-02' };
  },
  'mixed group': d => (d.projection.charges[1].group = 'complaint:2'),
  'docket mixed in': d => (d.projection.charges[1].kind = 'common_pleas_docket'),
  'inchoate mark': d => (d.projection.charges[0].inchoate = 'attempt'),
  'inchoate mark on a line without figures for it': d => {
    d.projection.charges[0].inchoate = 'attempt';
    d.begins = () => false;
  },
  'inchoate mark that names two things': d => {
    d.projection.charges[0].inchoate = 'attempt, conspiracy';
    d.begins = () => true;
  },
  'disposition entered': d => (d.projection.charges[1].disposition = 'withdrawn'),
  'missing grade on last row': d => (d.projection.charges[1].grade = null),
  'unresolved provisional row': d => (d.projection.charges[0].provisional = true),
  'unknown quantity': d => (d.projection.charges[1].counts = null),
  'zero quantity': d => (d.projection.charges[0].counts = 0),
  'unverified quantity basis': d => (d.projection.charges[0].quantity_basis = null),
  'group report disagrees': d => (d.projection.groups[0].represented_quantity = 2),
  'over 40 counts': d => {
    d.projection.charges[0].counts = 40;
    const g = d.projection.groups[0];
    g.represented_quantity = g.known_quantity_subtotal = 41;
  },
  'missing offense number': d => (d.projection.charges[1].number = ''),
  'reused row id': d => (d.projection.charges[1].id = a.id),
  'duplicate number after padding': d => (d.projection.charges[1].number = '01'),
  'overlapping range': d => (d.projection.charges[0].number = '1-2'),
  'inconsistent range': d => (d.projection.charges[0].number = '3-5'),
  'missing line selection': d => delete d.choices[keyOf(b)],
  'wrong grade': d => (d.choices[keyOf(a)].choice = '901'),
  'nearby subsection': d => (d.choices[keyOf(a)].choice = '900'),
  'missing date': d => (d.choices[keyOf(a)].date = ''),
  'missing row confirmation': d => (d.choices[keyOf(b)].ok = false),
  'no identity confirmation': d => (d.identity = false),
  'no counsel approval': d => (d.counsel = false),
};
for (const [label, change] of Object.entries(refusals))
  test('stop whole batch for ' + label, () => {
    const d = item();
    change(d);
    assert.throws(() => buildBatch(d));
  });
