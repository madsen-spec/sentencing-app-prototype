/* A deadly weapon that is only alleged, found with made-up cases on December 29, 2026. The row that shows the range for each answer gave the same range three times, a page that says that restrictive probation is barred still offered it in that row, and the matrix named the score of the charge without a word that something is open.
   The figures are read from the matrix, 204 Pa. Code § 303a.14, by hand. */
import { test, assert, M, server, done, flat, charge, caseOf, everywhere } from './review/kit.mjs';
import { reader } from '../tools/words.mjs';
test.after(done);
const app = await reader(server),
  DATES = { offense: '2026-08-10', hearing: '', sentencing: '2026-09-30' },
  one = (id, facts) =>
    caseOf([charge(id, { dv: 'no', gang: 'no', gainStatus: 'proven', ...facts })], { prs: '0', dates: DATES }),
  view = (id, facts) => M.caseView(one(id, facts)).views[0],
  ASSAULT = 85, // § 2701(a)(1), OGS 7
  CASH = 419, // § 3701(a)(1)(v), OGS 8. A conviction bars restrictive probation, 42 Pa.C.S. §§ 9802, 9804
  MUTUAL = 88, // § 2701(a)(1) in a fight by mutual consent, M-3, OGS 5
  ranges = v => Object.values(M.weaponRanges(v)).map(flat),
  ANSWERS = [
    ['not answered', {}],
    ['no', { dw: 'no' }],
    ['possessed, only alleged', { dw: 'possessed', dwBasis: 'alleged' }],
    ['used, only alleged', { dw: 'used', dwBasis: 'alleged' }],
    ['possessed, found', { dw: 'possessed', dwBasis: 'found' }],
    ['used, agreed', { dw: 'used', dwBasis: 'agreed' }],
  ];

test('the range beside each answer is the one that answer brings, whatever has been entered', () => {
  /* Without the weapon, with 2 points, with 3 points: rows 7, 9 and 10. */
  for (const [name, facts] of ANSWERS)
    assert.deepEqual(ranges(view(ASSAULT, facts)), ['24 P', '3–6 RC', '5–8 RC'], name);
  /* What is only alleged is still not in the figure of the charge. */
  assert.equal(view(ASSAULT, ANSWERS[2][1]).row.ogs, '7');
  assert.equal(view(ASSAULT, ANSWERS[4][1]).row.ogs, '9');
});
test('where a conviction bars restrictive probation, the row does not offer it', () => {
  /* Rows 8, 10 and 11. */
  for (const [name, facts] of ANSWERS) {
    const v = view(CASH, facts);
    assert.ok(v.noRc, name);
    assert.deepEqual(ranges(v), ['1–4', '5–8', '7–10'], name);
    for (const t of Object.values(M.weaponRanges(v, M.aloud))) assert.doesNotMatch(t, /restrictive/, name);
  }
  assert.match(M.weaponRanges(view(ASSAULT, {}), M.aloud).used, /or probation with restrictive conditions/);
});
test('while the weapon is only alleged, every page says that it is not counted and what a finding would add', async () => {
  const RAISES =
    /Entered but not counted, because it is only alleged or a condition is still open: deadly weapon\. A finding by the court would raise the gravity score: a deadly weapon by 2 points if it was possessed or 3 if it was used\./;
  for (const [, facts] of ANSWERS.slice(2, 4)) {
    const state = one(ASSAULT, facts),
      v = M.caseView(state).views[0],
      said = await everywhere(state),
      seen = await app.surfaces(state),
      text = k => flat(seen[k].seen.join(' '));
    assert.equal(M.openWords(v), 'A fact is open');
    for (const k of ['totals', 'short', 'full']) assert.match(said[k], RAISES, k);
    assert.match(
      said.client,
      /only alleged so far, or is not certain, so the figures here leave it out: (?:a )?deadly weapon\. If the judge finds it is true, the range could be higher\./,
    );
    assert.match(text('Court view'), /A fact is open/);
    assert.match(
      text('Court view'),
      /How it is known: only alleged\. Not counted yet\. The ranges for possessed and used are what a finding by the court would bring\./,
    );
    assert.match(text('Charge detail 1'), /Not counted yet\. The ranges for possessed and used are what a finding/);
    assert.match(
      flat(app.screen('Matrix', state, { tab: 'matrix' }).seen.join(' ')),
      /Charge 1 OGS 7 PRS 0 24 months of probation not counted on charge 1: deadly weapon \(only alleged\)/,
    );
  }
});
test('a finding, a no or an agreement takes those words away again', async () => {
  for (const [name, facts] of [ANSWERS[1], ANSWERS[4], ANSWERS[5]]) {
    const state = one(ASSAULT, facts),
      said = Object.values(await everywhere(state)).join(' '),
      seen = flat(
        Object.values(await app.surfaces(state))
          .flatMap(x => x.seen)
          .join(' '),
      );
    assert.equal(M.openWords(M.caseView(state).views[0]), '', name);
    assert.doesNotMatch(said + seen, /A finding by the court would raise|Not counted yet|only alleged so far/, name);
    assert.doesNotMatch(
      flat(app.screen('Matrix', state, { tab: 'matrix' }).seen.join(' ')),
      /not counted on charge/,
      name,
    );
  }
});
test('the matrix says where the limit of the charge ends before the printed cell does', () => {
  /* § 2701(b)(1), a fight by mutual consent, is a misdemeanor of the third degree: one year, 18 Pa.C.S. § 1104(3). Row 5 prints 18 months of probation at prior record score 1. */
  const state = caseOf([charge(MUTUAL, { dw: 'no', dv: 'no' })], { prs: '1', dates: DATES }),
    seen = flat(app.screen('Matrix', state, { tab: 'matrix' }).seen.join(' '));
  assert.match(
    seen,
    /Charge 1 OGS 5 PRS 1 18 months of probation charge 1 stops at its own limit: 12 months of probation/,
  );
});
