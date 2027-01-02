/* Item 13 [D05, B02, F2.11, F4.12]. A fine that a gain can raise: the ordinary limit first, the other one with its condition, and nothing read from the value of the property. */
import { charge, demo, seed, kept, unfold, unfoldTotals, AGG, DUI, THEFT } from './kit.mjs';
const plain = t =>
    t
      .replace(/[\u200b\u2060]/g, '')
      .replace(/[\u00a0\s]+/g, ' ')
      .trim(),
  FENTANYL = 1551,
  WHOLE =
    /Up to \$250,000, or a larger amount sufficient to exhaust the assets used in and the profits from the illegal activity/;
export default ({ test, open, tab, court, assert, close }) => {
  const detail = async (p, c) => {
      await seed(p, demo({ prs: '0', charges: [c] }));
      await tab(p, 'Case');
      await p.locator('.line-main').first().click();
      await p.waitForSelector('.detail');
    },
    said = async (p, at) => plain(await p.locator(at).innerText()),
    /* Nothing may be wider than the page. */
    fits = p => p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
  test('B02 the gain is asked for, and only a gain over half the limit moves the fine', async () => {
    const p = await open();
    await detail(p, charge('a1', THEFT));
    /* Under the range a short row has the fine too, since the repair of December 27 [C07]. The whole of it stands further down, behind “Calculation and authorities” since December 28, 2026. */
    await unfold(p, 'law', 'sources');
    const fine = p.locator('.detail dl:not(.figures) > div', { hasText: /fine/i }).first(),
      short = p.locator('.detail .figures > div', { hasText: /^Fine/ }),
      ask = p.locator('.detail select[aria-label="Did the person gain anything from the offense?"]'),
      amount = p.locator('.detail label', { hasText: 'Amount of the gain' }).locator('input');
    assert.match(
      plain(await fine.innerText()),
      /Ordinary fine Up to \$15,000 With a proven gain of more than \$7,500 \(§ 1101\(8\)\): Up to twice the gain/,
    );
    /* The name and the figure one by one: the row has no box of its own (display: contents), and for such a row Safari's engine gives out the text without the space between the two. */
    assert.deepEqual(
      (await short.locator('dt, dd').allInnerTexts()).map(plain),
      ['Fine', 'Up to $15,000, or up to twice the gain under § 1101(8)'],
      'the short row does not read as the last word',
    );
    assert.equal(await amount.count(), 0, 'no amount is asked for before there is a gain');
    await ask.selectOption('proven');
    await amount.fill('8000');
    await amount.press('Enter');
    await amount.blur();
    await p.waitForTimeout(400);
    assert.match(
      plain(await fine.innerText()),
      /Ordinary fine Up to \$15,000 With a proven gain of \$8,000, as entered \(§ 1101\(8\)\): Up to \$16,000/,
    );
    assert.deepEqual((({ gainStatus, gain }) => [gainStatus, gain])((await kept(p)).charges[0].facts), [
      'proven',
      '8000',
    ]);
    await amount.fill('7500');
    await amount.blur();
    await p.waitForTimeout(300);
    assert.match(plain(await fine.innerText()), /^Fine Up to \$15,000$/);
    await ask.selectOption('none');
    await p.waitForTimeout(300);
    assert.equal(await amount.count(), 0);
    assert.match(plain(await fine.innerText()), /^Fine Up to \$15,000$/);
    await close(p);
  });
  test('D05 three counts: the ordinary total stands first, the higher one under it with its condition', async () => {
    const p = await open('small');
    await seed(
      p,
      demo({
        prs: '0',
        charges: [charge('a1', AGG), charge('a2', DUI), charge('a3', THEFT, { gainStatus: 'proven', gain: '8000' })],
      }),
    );
    await tab(p, 'Case');
    await unfoldTotals(p);
    const t = await said(p, '.totals');
    assert.match(
      t,
      /Ordinary fines \$1,500 to \$50,000 With a proven gain of \$8,000, as entered \(charge 3, § 1101\(8\)\) \$1,500 to \$51,000 The court still has to make the findings that a fine needs\./,
    );
    assert.ok(await fits(p));
    await court(p);
    const all = await said(p, '.court');
    /* Changed by hand on December 30, 2026: the case has no day of the offense. What the figures take for granted then stands between the name and the first figure, because it holds for every figure under that name, for the one with the gain as well. */
    assert.match(
      all,
      /Ordinary fines, added together Assumes an offense on or after January 1, 2024\. \$1,500 to \$50,000 With a proven gain of \$8,000, as entered \(charge 3, § 1101\(8\)\) \$1,500 to \$51,000/,
    );
    await close(p);
  });
  test('F4.12 the fentanyl fine keeps the assets and the profits on the charge, in the totals and in court view', async () => {
    const p = await open('small');
    await detail(p, charge('a1', FENTANYL));
    assert.match(await said(p, '.detail'), WHOLE);
    assert.doesNotMatch(await said(p, '.detail'), /based on profits/);
    assert.ok(await fits(p));
    await p.locator('.bar .back').click();
    assert.match(await said(p, '.totals'), WHOLE);
    await court(p);
    assert.match(await said(p, '.court'), WHOLE);
    assert.ok(await fits(p));
    await close(p);
  });
};
