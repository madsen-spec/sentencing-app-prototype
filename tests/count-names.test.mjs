/* What a charge from a scanned paper is called. One offense of a complaint can bring several counts, and its number alone named them alike. The name is the same on every screen, in both reports, on the client summary and for a screen reader.
   Nobody in here is real. */
import { test, assert, server, M, R, byCite, caseOf, charge, done, flat, pages } from './review/kit.mjs';
import { countWords } from '../src/app/counts.js';
const Say = await server.ssrLoadModule('/src/app/spoken.js'),
  { outputOf } = await server.ssrLoadModule('/src/app/output.js'),
  { signOf } = await server.ssrLoadModule('/src/app/checks.js');
test.after(done);

const from = (number, unit = 1, quantity = 1, more = {}) => ({
    sha256: 'a'.repeat(64),
    group: 'complaint:1',
    page: 1,
    row: 'r1',
    number,
    unit,
    quantity,
    ...more,
  }),
  name = (count, source181) => countWords({ count, source181 }).join(', ');
test('a charge is called after its paper, and a number that a person entered comes first', () => {
  for (const [want, count, source] of [
    ['Complaint offense 2', '2', from('2')],
    ['Complaint offense 1, count 1 of 2', '1', from('1', 1, 2)],
    ['Complaint offense 1, count 2 of 2', '1', from('1', 2, 2)],
    /* A printed range has a number for each count. */
    ['Complaint offense 3', '3', from('3-5', 1, 3)],
    ['Complaint offense 5', '5', from('3-5', 3, 3)],
    ['Information count 3', '3', from('3', 1, 1, { group: 'information:1' })],
    ['Docket sheet offense 6', '', from('6', 1, 1, { group: 'mdj_docket:2', apart: true })],
    ['Hearing notice offense 1', '', from('1', 1, 1, { group: 'notice:1', apart: true })],
    ['List of charges offense 4', '4', from('4', 1, 1, { group: 'charge_list:1' })],
    /* Entered by hand from a page without a list. */
    ['Offense 2', '2', from('2', 1, 1, { group: 'manual:3' })],
    /* A person wrote another number, or took it away. */
    ['Count 7', '7', from('1', 1, 2)],
    ['Count 4', '4', from('6', 1, 1, { group: 'mdj_docket:2', apart: true })],
    ['', '', from('1', 1, 2)],
    /* No plain number on the paper. */
    ['', '', from('')],
    ['', '', from(null)],
    ['', '', from('12345')],
    /* Typed on Case or in the intake form. */
    ['Count 3', '3', undefined],
    ['', '', undefined],
    ['', undefined, undefined],
    /* Kept by an earlier version of the app. */
    ['Complaint offense 2', '2', { group: 'complaint', page: 1, row: 'r1', number: '2' }],
    ['Complaint offense 3', '3', { group: 'complaint', page: 1, row: 'r1', number: '3-5' }],
  ])
    assert.equal(name(count, source), want);
});

const line = byCite('18 Pa.C.S. § 2701(a)(1)', /attempt/).id,
  day = { offenseDate: '2026-02-03' },
  two = () =>
    caseOf(
      [
        charge(line, day, { count: '1', source181: from('1', 1, 2) }),
        charge(line, day, { count: '1', source181: from('1', 2, 2) }),
        charge(line, day, { count: '2' }),
      ],
      { dates: { offense: '2026-02-03' } },
    ),
  NAMES = ['Complaint offense 1, count 1 of 2', 'Complaint offense 1, count 2 of 2', 'Count 2'];
test('two counts of one offense are never called alike, on any page and in any report', async () => {
  const c = two(),
    v = M.caseView(c),
    all = l => assert.equal(new Set(l).size, 3, l.join(' | '));
  assert.deepEqual(
    v.views.map(x => flat(M.countName(x.charge))),
    NAMES,
  );
  assert.deepEqual(v.views.map(Say.sayCount), [
    'complaint offense 1, count 1 of 2',
    'complaint offense 1, count 2 of 2',
    'original count 2',
  ]);
  all(v.views.map(x => Say.sayWhich(x, c)));
  all(v.views.map(x => Say.sayRow(x, c)));
  all(v.views.map(x => Say.headOf(x, c).said));
  assert.deepEqual(flat(Say.headOf(v.views[1], c).seen.filter(Boolean).join(' · ')), 'Charge 2 · ' + NAMES[1]);
  /* No line ends before a number. */
  assert.deepEqual(M.countName(v.views[0].charge).split(' '), [
    'Complaint',
    'offense\u00a01,',
    'count\u00a01\u00a0of\u00a02',
  ]);
  for (const kind of ['full', 'short', 'client']) {
    const text = (await pages(kind, c)).join(' ').toLowerCase();
    for (const t of NAMES) assert.ok(text.includes(t.toLowerCase()), `${kind}: ${t}`);
    assert.ok(!/\bcount 1\b(?! of)/.test(text), kind);
    const said = flat(JSON.stringify(outputOf(kind, c, v)));
    for (const t of NAMES) assert.ok(said.includes(t), `the preview of ${kind}: ${t}`);
  }
});
test('the number that is stored and the mark of a check stay as they were', () => {
  const c = two();
  assert.deepEqual(
    c.charges.map(x => x.count),
    ['1', '1', '2'],
  );
  /* What the mark “facts checked” rests on knows the number and not the name. */
  const typed = { ...c, charges: c.charges.map(({ source181, ...x }) => x) };
  assert.deepEqual(signOf(c, 'charged'), signOf(typed, 'charged'));
});
