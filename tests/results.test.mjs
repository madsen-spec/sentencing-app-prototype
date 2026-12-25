/* A result that brings a grade, a score, a fine or an order of its own (src/engine/branches.mjs) stays in one piece from the engine to the last report.
   The two results here are made up for this test, with figures worked out by hand from the matrix in 204 Pa. Code § 303a.14 and from 18 Pa.C.S. §§ 1101, 1103, 1104. */
import { test, assert, server, M, done, charge, caseOf, everywhere, row } from './review/kit.mjs';
const { MAKERS } = await server.ssrLoadModule('/src/engine/makers.mjs');
test.after(done);

const THEFT = 430, // § 3921(a), F-3, OGS 8, 7 years, $15,000
  DUI = 2034, // § 3802(c), second offense, M-1, OGS 9, 5 years, 90 days, $1,500 to $10,000
  TRESPASS = 431; // a first-degree misdemeanor, OGS 6: used below for a range of probation that becomes a range for a jail term
/* The made-up result stands alone: the app's own results for this line are left out while it is used. */
const using = async (make, run) => {
  const held = MAKERS.splice(0, MAKERS.length, make);
  try {
    return await run();
  } finally {
    MAKERS.splice(0, MAKERS.length, ...held);
  }
};
const graded =
  status =>
  (a, r, info, { p, add }) =>
    p.key === '3802(c)' &&
    add({
      id: 'made-up',
      family: 'dui',
      section: '§ 3804',
      status,
      if: 'the made-up fact is true',
      unless: 'the made-up fact is not true',
      short: 'the made-up fact',
      grade: 'F-3',
      ogs: '13',
      maximum: 84,
      floor: { y: 1 },
      fine: '$2,500 to $15,000',
      stack: { with: 'all', cite: '75 Pa.C.S. § 3804(c.2)', url: '' },
      moves: ['maximum', 'minimum', 'range', 'probation', 'fine'],
      needs: ['the made-up fact'],
      cite: '75 Pa.C.S. § 3804',
      url: '',
    });
const say = a => [a.together, a.apart];

test('every figure of one count comes from the same result', () =>
  using(graded('open'), () => {
    const v = M.charge(charge(DUI, { event: 'A' }), '0', 1);
    /* OGS 9 at a score of 0 is 3 to 6 months. OGS 13 is 12 to 18 months. */
    assert.equal(v.range.words.slice(0, 13), '3 to 6 months');
    assert.equal(v.ranges.length, 1);
    assert.match(v.ranges[0].range.words, /^12 to 18 months/);
    assert.equal(M.rangeAltName(v.ranges[0], v), 'With the made-up fact (F-3, OGS 13)');
    assert.deepEqual(say(M.altsOf(v.solo, 'maximum')[0]), ['7 years', '7 years']);
    assert.deepEqual(say(M.floorsBeside(v.solo)[0]), ['1 year', '1 year']);
    assert.deepEqual(say(M.altsOf(v.solo, 'fine')[0]), ['$2,500 to $15,000', '$2,500 to $15,000']);
    /* The ordinary result is untouched. */
    assert.equal(v.max, '5 years');
    assert.equal(v.min.text, '90 days, or restrictive probation');
  }));
test('a sentence that has to run after the others is added in both columns of its own result only', () =>
  using(graded('open'), () => {
    const v = M.caseView(caseOf([charge(DUI, {}), charge(THEFT)], { prs: '0' })),
      most = row(v, 'maximum');
    assert.deepEqual(say(most), ['7 years', '12 years']);
    assert.deepEqual(say(most.alts[0]), ['14 years', '14 years']);
    assert.deepEqual(say(row(v, 'fine').alts[0]), ['$2,500 to $30,000', '$2,500 to $30,000']);
  }));
test('a rule that one of the two grades brings turns on the open fact', () =>
  using(graded('open'), () => {
    const v = M.charge(charge(DUI, {}), '0', 1),
      plain = M.charge(charge(THEFT, {}), '0', 1),
      felony = plain.consequences.filter(m => m.status === 'yes').map(m => m.rule.id);
    const new3 = v.consequences.filter(m => m.branch === 'made-up');
    assert.ok(new3.length > 0, 'the felony grade brings rules of its own');
    new3.forEach(m => assert.match(M.needsOf(m), /^the made-up fact is true/, m.rule.id));
    assert.ok(new3.some(m => felony.includes(m.rule.id)));
    v.consequences
      .filter(m => m.needs === 'the made-up fact is not true')
      .forEach(m => assert.equal(m.status, 'depends', m.rule.id));
  }));
test('both results print wherever the charge does', () =>
  using(graded('open'), async () => {
    const said = await everywhere(caseOf([charge(DUI, {}), charge(THEFT)], { prs: '0' }));
    for (const where of ['short', 'full']) {
      assert.match(said[where], /12 to 18 months/, where);
      assert.match(said[where], /3 to 6 months/, where);
      assert.match(said[where], /14 years/, where);
      assert.match(said[where], /\$2,500 to \$15,000/, where);
    }
    assert.match(said.client, /If the made-up fact is true: 7 years/);
    assert.match(said.client, /If the made-up fact is true: a minimum of 12 to 18 months/);
    assert.match(said.client, /If the made-up fact is true: \$2,500 to \$15,000/);
    assert.match(said.client, /If the made-up fact is true: 1 year/);
  }));
test('a score that turns probation into a jail range shows both, also in the totals', () => {
  const make = (a, r, info, { p, add }) =>
    r.entry &&
    r.entry.id === TRESPASS &&
    add({
      id: 'made-up-score',
      family: 'score',
      section: '§ 303a.3(b)',
      status: 'open',
      if: 'the court makes the made-up finding',
      short: 'the made-up finding',
      ogs: '8',
      moves: ['range', 'probation'],
      cite: '204 Pa. Code § 303a.3(b)',
      url: '',
    });
  return using(make, () => {
    const v = M.charge(charge(TRESPASS, {}), '0', 1);
    assert.match(v.range.words, /probation/);
    assert.match(v.ranges[0].range.words, /^1 to 4 months/);
    const c = M.caseView(caseOf([charge(TRESPASS, {}), charge(THEFT)], { prs: '0' }));
    assert.deepEqual(say(row(c, 'range').alts[0]), ['1 to 4 months', '2 to 8 months']);
    assert.deepEqual(say(row(c, 'probation').alts[0]), ['None', 'None']);
    const one = M.caseView(caseOf([charge(TRESPASS, {})], { prs: '0' }));
    assert.equal(row(one, 'range').both, 'Probation only');
    assert.deepEqual(say(row(one, 'range').alts[0]), ['1 to 4 months', '1 to 4 months']);
  });
});
