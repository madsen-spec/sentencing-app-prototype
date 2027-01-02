/* What a figure rests on, said beside the figure on every surface [accepted decisions A03 to A06, A10 and B01 to B09 of December 26, 2026].
   A04. After an earlier conviction under § 3802(h)(1) a later § 3802(c) DUI needs at least one year. The Commission has not listed that offense. The omnibus table gives 13 for a one-year minimum, and 14 with the point for a later offense. The matrix has 12-18 and 16-22 for them at prior record score 0, and 16-22 and 20-26 at 1.
   Worked out by hand at prior record score 1, with an assault of 48 to 60 months and a theft of 1 to 4: the raised DUI runs after the others, so 48 + 16 = 64 to 82 months with OGS 13 and 48 + 20 = 68 to 86 with OGS 14; with the theft in sequence too, 65 to 86 and 69 to 90. */
import { M, assert, caseOf, charge, done, everywhere, flat, nowhere, pages, server, test } from './review/kit.mjs';
test.after(done);

const AGG = 98, // § 2702(a)(1), F-1, OGS 18
  SECOND = 2034, // § 3802(c), second offense, M-1, OGS 9
  THIRD = 2038, // § 3802(c), third offense, F-3, OGS 13
  TWO_GRADES = 1970, // § 3802(a)(1) with an accident, third offense, M-1: after § 3802(h)(1) an M-1 or an F-3
  RETAIL = 595, // § 3929(a)(1), F-3, OGS 7
  NEITHER =
    'Guideline score needs confirmation. The two ranges illustrate different assumptions. Neither is an adopted score.',
  BOTH0 = '12 to 18 months with OGS 13, or 16 to 22 months with OGS 14',
  AFTER = {
    dui: 'some',
    list: [
      {
        id: 'd1',
        kind: 'dui',
        what: 'h1',
        state: 'pa',
        seen: 'yes',
        offense: '2026-01-05',
        completed: '2021-06-15',
        convicted: '2026-04-14',
        sentenced: '2026-04-14',
      },
    ],
  },
  all = (ids, o) =>
    caseOf(
      ids.map(id => charge(id)),
      o,
    ),
  entered = (ids, o = {}) => all(ids, { dates: { offense: '2026-06-20' }, history: AFTER, ...o }),
  LAWYER = ['totals', 'plea', 'short', 'full'],
  alt = (v, key, id = 'dui-h1') => v.totals.rows.find(r => r.key === key).alts.find(a => a.id === id);

/* ---- A04: the score of the raised DUI ---- */
test('A04: after an earlier § 3802(h)(1) conviction both ranges stand, each with its score, and neither is chosen', () => {
  for (const id of [SECOND, THIRD]) {
    const v = M.caseView(all([id], { prs: '0' })),
      [b] = v.views[0].ranges;
    assert.equal(flat(M.altText(alt(v, 'range'))), BOTH0, id);
    assert.equal(flat(M.rangeAltText(b, v.views[0])), BOTH0, id);
    /* Changed by hand on December 30, 2026: the case has no day of the offense, and only the law of December 22, 2025 brings this result, so its name says that day. */
    assert.match(flat(M.rangeAltName(b, v.views[0])), /OGS 13 or 14, offense on or after December 22, 2025\)$/, id);
    assert.ok(alt(v, 'range').unsure.startsWith(NEITHER), alt(v, 'range').unsure);
  }
});
test('A04: the required minimum, the maximum and the fine of that result do not turn on the score', () => {
  const v = M.caseView(all([SECOND], { prs: '0' }));
  assert.equal(M.altText(alt(v, 'minimum')), '1 year');
  assert.equal(M.altText(alt(v, 'maximum')), '7 years');
  assert.equal(M.altText(alt(v, 'fine')), '$2,500 to $15,000');
  for (const key of ['minimum', 'maximum', 'fine']) assert.equal(alt(v, key).unsure, '', key);
});
test('A04: the totals are worked out with each score, concurrent and consecutive', () => {
  const v = M.caseView(all([AGG, SECOND, RETAIL], { prs: '1' })),
    a = alt(v, 'range');
  assert.equal(
    flat(a.together),
    '64 to 82 months (5 years 4 months to 6 years 10 months) with OGS 13, or 68 to 86 months (5 years 8 months to 7 years 2 months) with OGS 14',
  );
  assert.equal(
    flat(a.apart),
    '65 to 86 months (5 years 5 months to 7 years 2 months) with OGS 13, or 69 to 90 months (5 years 9 months to 7 years 6 months) with OGS 14',
  );
});
test('A04: a result of two possible grades shows both scores for each of them', () => {
  const v = M.caseView(all([TWO_GRADES], { prs: '0' }));
  assert.deepEqual([...new Set(v.views[0].ranges.map(b => flat(M.rangeAltText(b, v.views[0]))))], [BOTH0]);
});
test('A04: where only the ordinary score is in play, no second range is made up', () => {
  /* A first offense has no raised result, and an ordinary earlier conviction rules it out. */
  const old = {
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
  };
  const v = M.caseView(all([SECOND], { prs: '0', dates: { offense: '2026-06-20' }, history: old }));
  assert.doesNotMatch(JSON.stringify([v.totals.rows, v.views[0].ranges]), /OGS 1[34]|"ogs":"1[34]"/);
});
test('A04: the plea screen, both reports of the lawyer and the totals show both ranges with the accepted words', async () => {
  const said = await everywhere(all([SECOND], { prs: '0' }));
  for (const k of LAWYER) {
    const t = flat(said[k]);
    assert.ok(t.includes(BOTH0) || /12 to 18 months with OGS 13\W+(?:or )?16 to 22 months with OGS 14/.test(t), k);
    assert.ok(t.includes(NEITHER), k + ' has the accepted words');
  }
  nowhere(said, /perhaps 14|OGS 13 \(perhaps/, 'a score is not called the better one');
});
test('A04: once the earlier conviction is entered, the first line has both ranges too', () => {
  const v = M.caseView(entered([SECOND], { prs: '0' })),
    [first] = M.linesOf ? M.linesOf(v.totals.rows.find(r => r.key === 'range')) : [alt(v, 'range')];
  assert.equal(flat(first.both || first.together), BOTH0);
  assert.ok(first.gaps ? first.gaps.join(' ').includes(NEITHER) : first.unsure.startsWith(NEITHER));
});
test('A04: a screen reader hears both, each with its score', async () => {
  const spoken = await server.ssrLoadModule('/src/app/spoken.js');
  assert.match(
    flat(spoken.sayTotals(M.caseView(entered([SECOND], { prs: '0' })))),
    /Guideline range for the minimum, with an earlier § 3802\(h\)\(1\) conviction[^:]*: 12 to 18 months with OGS 13, or 16 to 22 months with OGS 14\./,
  );
});
test('A04: the client’s pages keep the open range out, and say in plain words that it is not settled', async () => {
  for (const [name, c] of [
    ['open', all([SECOND], { prs: '0' })],
    ['open, two charges', all([SECOND, RETAIL], { prs: '0' })],
    ['entered', entered([SECOND], { prs: '0' })],
    ['entered, three charges', entered([AGG, SECOND, RETAIL], { prs: '1' })],
  ]) {
    const t = flat((await pages('client', c)).join(' '));
    assert.doesNotMatch(t, /12 to 18 months|16 to 22 months|OGS|64 to 82|68 to 86|65 to 86|69 to 90/, name);
    assert.match(t, /It is not settled which guideline range applies/i, name);
    /* The year that the law asks for is settled, and stays. */
    assert.match(t, /\b1 year\b/, name);
  }
});
