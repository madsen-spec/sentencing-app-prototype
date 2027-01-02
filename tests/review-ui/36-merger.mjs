/* Finding D14, accepted decision B04. A shared drive alone does not decide merger. What the screen says first about two DUI counts, before and after somebody enters the drive.
   Worked out by hand: § 3802(a)(1), second offense, 6 months at most and 5 days at least; § 3802(d)(2), second offense, 5 years and 90 days. A sentence on each: 5 years, or 5 years 6 months one after the other, and 90 or 95 days. One sentence: 5 years and 90 days. */
import { charge, demo, seed, unfoldTotals } from './kit.mjs';
const GENERAL = 1930, // § 3802(a)(1), second offense
  DRUGS = 2110; // § 3802(d)(2), second offense
const plain = t =>
  t
    .replace(/\u2060/g, '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ');
const say = async (p, s) => plain(await p.locator(s).first().innerText());
const pair = () => demo({ charges: [charge('c1', GENERAL), charge('c2', DRUGS)] });
export default ({ test, open, tab, assert, close }) => {
  test('merger: two DUI counts with different elements: a sentence on each comes first, one sentence only if they merge, and Undo goes back', async () => {
    const p = await open();
    await seed(p, pair());
    await tab(p, 'Case');
    /* Two or more other results of one figure stand behind a row since December 28, 2026. */
    const totals = async () => {
        await unfoldTotals(p);
        return say(p, '.totals');
      },
      before = await totals();
    assert.match(before, /5 years and 6 months/);
    assert.match(before, /95 days/);
    assert.match(before, /nobody has entered whether they came from one drive/);
    assert.match(before, /charges 1 and 2 came from one drive and merge/);
    assert.doesNotMatch(before, /as one drive and one sentence/);
    await p.getByRole('button', { name: 'One drive', exact: true }).click();
    const same = await totals();
    assert.match(same, /5 years and 6 months/);
    assert.match(same, /95 days/);
    assert.match(
      same,
      /Counts a separate sentence on each of charges 1 and 2, from one drive\. Whether they merge is not settled\./,
    );
    assert.match(same, /charges 1 and 2 merge/);
    assert.match(
      await say(p, '.case .line >> nth=0'),
      /Same drive as charge 2\. That alone does not decide merger, so both are counted\./,
    );
    await p.locator('.toast button', { hasText: 'Undo' }).click();
    await p.waitForTimeout(400);
    assert.equal(await totals(), before);
    await p.getByRole('button', { name: 'Separate drives', exact: true }).click();
    const two = await totals();
    assert.match(two, /5 years and 6 months/);
    assert.doesNotMatch(two, /merge/);
    await p.reload();
    await p.waitForSelector('.tabs');
    await tab(p, 'Case');
    assert.equal(await totals(), two, 'the answer is kept');
    await close(p);
  });
  test('merger: a published decision for the pair keeps one sentence first, and the other result stays beside it', async () => {
    const p = await open();
    await seed(p, demo({ charges: [charge('c1', GENERAL, { event: 'A' }), charge('c2', 2034, { event: 'A' })] }));
    await tab(p, 'Case');
    await unfoldTotals(p);
    const t = await say(p, '.totals');
    // The published decision leads for this pair, so the lawyer is asked to confirm the merger. The words said before that it was not settled.
    assert.match(t, /Counts one sentence for charges 1 and 2, from one drive\. Confirm that they merge\./);
    assert.match(t, /charges 1 and 2 do not merge/);
    assert.match(t, /5 years and 6 months/);
    await close(p);
  });
};
