/* The line above the matrix names what its cell cannot know of the charge that stands in it: that no day of the offense is entered, or one after the arrest, and that the entries on an earlier DUI leave its history open. */
import { demo, seed, charge, DUI, THEFT } from './kit.mjs';
export default ({ test, open, tab, close, assert }) => {
  const flat = t => t.replace(/[\u200b\u2060]/g, '').replace(/[\u00a0\s]+/g, ' '),
    at = async o => {
      const p = await open();
      await seed(p, demo({ prs: '0', charges: [charge('a1', THEFT)], ...o }));
      await tab(p, 'Matrix');
      const t = (await p.locator('.mx-at .dots > span').allInnerTexts()).map(flat).join(' · ');
      await close(p);
      return t;
    },
    days = o => ({ dates: { offense: '', hearing: '', sentencing: '', ...o } });
  test('the matrix says that the day of the offense is missing, or lies after the arrest', async () => {
    /* Changed by hand on December 30, 2026: the line also says what the ranges in it assume without that day. */
    assert.match(await at(days({})), / · offense date not entered, assumes an offense on or after January 1, 2024$/);
    assert.match(
      await at({ ...days({ offense: '2026-08-10' }), events: [{ id: 'e1', kind: 'arrest', at: '2026-05-01' }] }),
      / · the day of the offense is after the arrest$/,
    );
    /* After its own sentence the charge has no range, and so no cell. Until that rule the cell stood here with a warning. */
    assert.equal(await at(days({ offense: '2026-08-10', sentencing: '2026-05-01' })), '');
    assert.doesNotMatch(await at(days({ offense: '2026-08-10', sentencing: '2026-11-01' })), /charge 1:|offense/);
  });
  test('an earlier DUI without its days leaves the history open on the matrix too', async () => {
    const dui = { id: 'd1', kind: 'dui', what: 'dui', state: 'pa', offense: '', convicted: '', sentenced: '' },
      say = list =>
        at({
          charges: [charge('a1', DUI)],
          history: { dui: list.length ? 'some' : 'none', list },
          ...days({ offense: '2026-08-10' }),
        });
    assert.match(await say([dui]), / · history open$/);
    assert.doesNotMatch(await say([]), /history open/);
  });
  /* A sample taken later, and a charge that nobody has decided yet. The other pages said so, and this one was silent. */
  test('a later sample and an outcome that is not known are named on the matrix', async () => {
    const say = (facts, outcome) =>
      at({ charges: [charge('a1', DUI, facts, outcome ? { outcome } : {})], ...days({ offense: '2026-08-10' }) });
    assert.match(
      await say({ bacAt: 'later' }, 'unknown'),
      / · (?:history open, )?later sample, check § 3802\(g\), outcome not known$/,
    );
    assert.doesNotMatch(await say({ bacAt: 'driving' }), /later sample|outcome not known/);
  });
};
