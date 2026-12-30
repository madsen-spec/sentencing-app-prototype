/* Items 1 and 2 [P01, P02, D05]. The dates and earlier convictions of a case are entered on one sheet. Nothing is kept before Save. */
import { demo, discard, seed, kept } from './kit.mjs';
export default ({ test, open, tab, assert, close }) => {
  const flat = t => t.replace(/[\u200b\u2060]/g, '').replace(/[\u00a0\s]+/g, ' '),
    sheet = async p => {
      await p.locator('[data-id="history"]').click();
      await p.waitForSelector('.sheet');
      return p.locator('.sheet');
    },
    gone = p => p.waitForSelector('.sheet', { state: 'detached' }),
    pick = (s, name, answer) =>
      s.getByRole('radiogroup', { name }).getByRole('radio', { name: answer, exact: true }).click();
  const choose = (s, name, v) => s.getByLabel(name).selectOption(v);
  const start = async o => {
    const p = await open();
    await seed(p, demo({ dates: { offense: '2026-03-01' }, ...o }));
    await tab(p, 'Case');
    return p;
  };
  test('P02 two earlier crimes of violence: 25 years stays open until the order, the release and the second strike are known', async () => {
    const p = await start();
    let s = await sheet(p);
    await pick(s, /Any earlier conviction for a crime of violence/, 'Yes');
    await s.getByRole('button', { name: 'Add another' }).click();
    const box = n => s.locator('.group', { hasText: 'Earlier conviction ' + n }),
      day = (n, label, v) => box(n).locator('label', { hasText: label }).locator('input').fill(v);
    for (const [n, l] of [
      [1, ['2010-06-01', '2011-04-01', '2011-04-28']],
      [2, ['2015-06-01', '2016-04-01', '2016-04-28']],
    ]) {
      await choose(box(n), 'What did the earlier case end in?', 'conviction');
      await pick(box(n), /Is it a listed crime of violence/, 'Yes');
      await day(n, 'Day that offense was committed', l[0]);
      await day(n, 'Day of conviction', l[1]);
      await day(n, 'Day of sentence', l[2]);
      await pick(box(n), /Was the person confined/, 'Yes');
      await choose(box(n), 'Which criminal transaction did it come from?', 'AB'[n - 1]);
    }
    await day(1, 'Day of release', '2016-01-01');
    await day(2, 'Day of release', '2018-06-01');
    await pick(box(2), /Was it sentenced as a second strike/, 'Yes');
    await s.getByRole('button', { name: 'Save' }).click();
    await gone(p);
    assert.match(flat(await p.locator('[data-id="history"]').innerText()), /came before release/);
    const text = flat(await p.locator('main').innerText());
    assert.match(text, /25 years/);
    s = await sheet(p);
    await day(1, 'Day of release', '2013-01-15');
    await s.getByRole('button', { name: 'Save' }).click();
    await gone(p);
    assert.doesNotMatch(flat(await p.locator('[data-id="history"]').innerText()), /Still open/);
    await p.waitForTimeout(400); // the case is written a quarter of a second after the last change
    const c = await kept(p);
    assert.deepEqual(
      c.history.list.map(x => [x.released, x.confined, x.strike]),
      [
        ['2013-01-15', 'yes', ''],
        ['2018-06-01', 'yes', 'yes'],
      ],
    );
    await close(p);
  });
  test('P02 Cancel, the close button and Escape keep nothing of what was entered on the sheet', async () => {
    for (const way of ['Cancel', 'Close', 'Escape']) {
      const p = await start();
      const s = await sheet(p);
      await pick(s, /Any earlier conviction for a crime of violence/, 'No');
      await s.locator('input[type=date]').first().fill('2025-01-01');
      if (way === 'Escape') await p.keyboard.press('Escape');
      else await s.getByRole('button', { name: way, exact: true }).first().click();
      await discard(p); // it asks first since December 30, 2026
      await p.waitForTimeout(400);
      const c = await kept(p);
      assert.equal((c.history || {}).violent || '', '', way);
      assert.equal(c.dates.offense, '2026-03-01', way);
      await close(p);
    }
  });
};
