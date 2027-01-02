/* The line under a charge that was just added, and the words that are spoken with it: whether the totals count the charge, and what its figures still wait for. All cases are made up. */
import { M, assert, byCite, caseOf, charge, done, flat, server, test } from './review/kit.mjs';
const [Merge, Saved, Store] = await Promise.all(
  ['merge.js', 'saved.js', 'store.js'].map(p => server.ssrLoadModule('/src/app/' + p)),
);
test.after(done);

const AGG = byCite('2702(a)(1)', /cause SBI$/),
  DUI = byCite('3802(c)', /2nd off\)$/),
  RETAIL = byCite('3929(a)(1)', />\$1,000/),
  THREAT = byCite('2706(a)(1)', /./),
  /* What is said of the last charge of the side that is open. */
  said = (list, o = {}) => {
    const c = caseOf(list, { dates: { offense: '2026-03-01' }, ...o }),
      side = c.side === 'offer' ? c.offer : c.charges;
    return flat(M.addedWords(c, side.at(-1).uid, side.length));
  },
  /* An offense date of its own that these guidelines do not reach. */
  before = { offenseDate: '2022-01-01' };

test('a charge in the totals is counted, and what is still open follows', () => {
  assert.equal(said([charge(RETAIL)]), 'Added as charge 1 and counted');
  /* The range can still wait for a score. The totals count the charge all the same. */
  assert.equal(said([charge(AGG), charge(RETAIL)], { prs: null }), 'Added as charge 2 and counted');
  assert.equal(said([charge(RETAIL), charge(DUI)]), 'Added as charge 2 and counted · history needed');
  assert.equal(said([charge(THREAT)]), 'Added as charge 1 and counted · a fact is needed');
  assert.equal(
    said([charge(AGG)], { side: 'offer', offer: [charge(AGG, {}, { uid: 'o1' }), charge(RETAIL, {}, { uid: 'o2' })] }),
    'Added to the offer as charge 2 and counted',
  );
});
test('a charge that the totals leave out says so', () => {
  assert.equal(said([charge(RETAIL), charge(RETAIL, before)]), 'Added as charge 2, not in the totals');
  assert.equal(said([charge(RETAIL, before)]), 'Added as charge 1, not in the totals');
  /* The words go by the totals of the case, whatever the page of the charge says. */
  for (const list of [
    [charge(AGG), charge(RETAIL)],
    [charge(DUI), charge(DUI)],
    [charge(AGG), charge(RETAIL, before)],
  ]) {
    const c = caseOf(list, { dates: { offense: '2026-03-01' } }),
      v = M.caseView(c);
    v.views.forEach(x => {
      const t = M.addedWords(c, x.uid, x.id);
      assert.equal(/ and counted/.test(t), v.totals.counted.includes(x.id), t);
      assert.equal(/not in the totals/.test(t), v.totals.left.includes(x.id), t);
    });
  }
});
test('while two entries wait for a choice nothing is said of the totals', () => {
  const blank = structuredClone(Store.state.current),
    c = { ...blank, prs: '1', charges: caseOf([charge(AGG), charge(RETAIL)]).charges },
    one = f => {
      const x = structuredClone(c);
      f(x);
      return Saved.pack(x);
    },
    held = Saved.unpack(
      Merge.mergeCase(
        Saved.pack(c),
        one(x => (x.dates.offense = '2026-03-01')),
        one(x => (x.dates.offense = '2022-01-01')),
        'me',
      ).value,
      blank,
    );
  assert.ok(Merge.openSplits(held).length);
  assert.equal(M.addedWords(held, 'c2', 2), 'Added as charge 2');
});
