/* The first score of a case applies at once, and every later one asks. The way back from the last change of a score, which stands beside the row of five scores until the next one: what it brings back, what it leaves, and when it goes.
   The lines: 98 aggravated assault. 2034 a second DUI at the highest rate. 430 theft. */
import { test, assert, server, done, flat, charge, caseOf } from './review/kit.mjs';
const S = await server.ssrLoadModule('/src/app/store.js');
test.after(done);
const EMPTY = structuredClone(S.state.current),
  AGG = 98,
  DUI = 2034,
  THEFT = 430;
let made = 0;
const start = ({ charges = [charge(AGG), charge(DUI)], ...o } = {}) => {
    S.state.held = {};
    S.state.scored = null;
    S.state.current = {
      ...structuredClone(EMPTY),
      id: 'case-' + ++made,
      label: 'DEMO ONLY',
      ...caseOf(charges, {
        prs: '2',
        prsBasis: 'record',
        offer: [{ ...charge(THEFT), uid: 'o1' }],
        ...o,
      }),
    };
  },
  now = () => S.state.current,
  asked = () => !!S.state.held['score-ask'];
test('the first score of a case applies at once, and every later one asks first', () => {
  start({ prs: null, prsBasis: '', charges: [charge(AGG), charge(DUI, {}, { own: '1' })] });
  S.askScore({ to: '2' });
  assert.deepEqual([now().prs, asked()], ['2', false]);
  assert.equal(now().charges[1].own, '1', 'a charge with its own score keeps it');
  assert.match(flat(S.state.toast.text), /^Score 2 now applies to 2 charges on both sides$/);
  S.askScore({ to: '3' });
  assert.deepEqual([now().prs, asked()], ['2', true]);
  /* Back to a case without a score, and to how it was known. */
  S.state.scored.undo();
  assert.deepEqual([now().prs, now().prsBasis], [null, '']);
  assert.ok(!S.state.scored);
});
test('the first score that was worked out names the DUI charges that have another one', () => {
  start({ prs: null, prsBasis: '' });
  const n = { pog4: 0, pog3: 0, pog2: 0, pog1: 1, dui3: 0, dui2: 0, dui1: 1 };
  S.askScore({ to: '1', duiTo: '0', counts: n, basis: 'worked', sheet: true });
  assert.deepEqual([now().prs, now().charges.map(c => c.own ?? null), asked()], ['1', [null, '0'], false]);
  assert.match(flat(S.state.toast.text), /, and the DUI charge has 0$/);
});
test('the way back brings the score, how it was known and the answers about it, and leaves what was entered since', () => {
  start({ charges: [charge(AGG), charge(DUI, { outDui: 'yes' })] });
  S.useScore({ to: '3' });
  assert.deepEqual([now().prs, now().prsBasis, now().charges[1].facts.outDui], ['3', '', '']);
  assert.ok(S.state.scored);
  S.edit(x => (x.dates = { ...x.dates, hearing: '2027-01-20' }));
  S.answerFacts('c1', { dw: 'used' });
  assert.ok(S.state.scored, 'a day and a weapon change nothing about a score');
  S.state.scored.undo();
  assert.deepEqual([now().prs, now().prsBasis, now().charges[1].facts.outDui], ['2', 'record', 'yes']);
  assert.deepEqual([now().dates.hearing, now().charges[0].facts.dw], ['2027-01-20', 'used']);
});
test('the way back goes with the next change of a score, of the charges or of the case', () => {
  const ends = {
    'another basis': () => S.setBasis('told'),
    'an answer about the score': () => S.answerFacts('c2', { outDui: 'yes' }),
    'a score for one charge': () => S.edit(x => (x.charges[0].own = '4')),
    'a charge more': () => S.addCharge({ offense: THEFT }, {}, { quiet: true }),
    'a charge less': () => S.removeCharge('c1', { say() {} }),
    'another case': () => S.newCase(),
  };
  for (const [what, f] of Object.entries(ends)) {
    start();
    S.useScore({ to: '3' });
    const { undo } = S.state.scored;
    assert.equal(typeof undo, 'function', what);
    f();
    assert.ok(!S.state.scored, what);
  }
  /* The next score has its own way back, to the one before it. */
  start();
  S.useScore({ to: '3' });
  S.useScore({ to: '4' });
  S.state.scored.undo();
  assert.equal(now().prs, '3');
});
test('with one charge the first score has no way back, and a change of it has one', () => {
  start({ prs: null, prsBasis: '', charges: [charge(AGG)], offer: null });
  S.askScore({ to: '2' });
  assert.deepEqual([now().prs, !!S.state.scored], ['2', false]);
  S.askScore({ to: '3' });
  assert.deepEqual([now().prs, asked()], ['3', false]);
  S.state.scored.undo();
  assert.equal(now().prs, '2');
});
test('a score for one charge alone has the way back too', () => {
  start();
  S.useOwnScore('c2', '1', { id: 'dui' });
  assert.equal(now().charges[1].own, '1');
  assert.ok(S.state.scored);
  S.state.scored.undo();
  assert.deepEqual([now().prs, now().charges[1].own ?? null], ['2', null]);
});
test('the message of a score goes with a charge that leaves, so its Undo opens no choice between two windows', () => {
  start();
  S.useOwnScore('c2', '4');
  S.edit(x => (x.dates = { ...x.dates, hearing: '2027-01-20' }));
  assert.equal(flat(S.state.toast.text), 'Score 4 for this charge only', 'a day changes nothing about a score');
  S.removeCharge('c2', { say() {} });
  assert.ok(!S.state.toast, 'the message stays');
  /* The same with the first score of a case with one charge, which has no way back beside the row. */
  start({ prs: null, prsBasis: '', charges: [charge(DUI)], offer: null });
  S.useScore({
    to: '1',
    duiTo: '0',
    counts: { pog4: 0, pog3: 0, pog2: 0, pog1: 1, dui3: 0, dui2: 0, dui1: 1 },
    basis: 'worked',
    sheet: true,
  });
  assert.ok(S.state.toast.undo && !S.state.scored);
  S.removeCharge('c1', { say() {} });
  assert.ok(!S.state.toast, 'the message stays');
  assert.ok(!now().split);
});
test('the first score names both sides only where both have a charge that takes it', () => {
  const said = o => {
    start({ prs: null, prsBasis: '', ...o });
    S.useScore({ to: '2' });
    return flat(S.state.toast.text);
  };
  assert.equal(said({ offer: null }), 'Score 2 now applies to 2 charges');
  assert.equal(said(), 'Score 2 now applies to 3 charges on both sides');
  assert.equal(
    said({ offer: [charge(THEFT, {}, { uid: 'o1', own: '1' })] }),
    'Score 2 now applies to 2 charges',
    'the charge of the offer keeps its own score',
  );
});
test('a charge that comes in with an answer about its score keeps the way back, and one Undo takes both', () => {
  for (const [how, give, prs, own] of [
    ['for the case', (uid, told) => S.useScore({ to: '2' }, told), '2', null],
    ['for the charge', (uid, told) => S.useOwnScore(uid, '2', '', undefined, told), null, '2'],
  ]) {
    start({ prs: null, prsBasis: '' });
    const uid = S.addCharge({ offense: DUI }, {}, { quiet: true }),
      added = () => now().charges.find(c => c.uid === uid);
    give(uid, { uid, prs: '2', facts: { outDui: 'yes' } });
    assert.deepEqual([now().prs, added().own ?? null, added().facts.outDui], [prs, own, 'yes'], how);
    assert.ok(S.state.scored, how);
    S.state.scored.undo();
    assert.deepEqual([now().prs, added().own ?? null, added().facts.outDui || ''], [null, null, ''], how);
    /* An answer stays behind where the charge gets another score. */
    give(uid, { uid, prs: '1', facts: { outDui: 'yes' } });
    assert.equal(added().facts.outDui || '', '', how);
  }
});
