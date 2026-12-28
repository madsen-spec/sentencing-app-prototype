/* Two findings of the engineering review of December 26, 2026, on the screen. A saved case can hold February 30 as the day of an offense, although no date field lets anyone enter it. The field then looks empty, so the entry is shown beside it. And where a charge has no figure, the page says which charges the numbers cover before it shows one. */
import { demo, seed, kept, charge, RETAIL, THEFT, unfoldSheet } from './kit.mjs';
export default ({ test, open, tab, close, assert }) => {
  const flat = t =>
      t
        .replace(/[\u200b\u2060]/g, '')
        .replace(/[\u00a0\s]+/g, ' ')
        .trim(),
    said = async (p, s) => flat(await p.locator(s).first().innerText()),
    ONLY2 =
      'These numbers cover charge 2 only. Charge 1 needs a separate review. We cannot give a total for both charges.',
    mixed = (day, o = {}) =>
      demo({
        prs: '0',
        charges: [charge('a1', THEFT, { offenseDate: day }), charge('a2', RETAIL, { offenseDate: '2024-03-01' })],
        ...o,
      }),
    /* The first number of the totals, and where the sentence stands. */
    order = (p, box, words, figure) =>
      p.evaluate(
        ([box, words, figure]) => {
          const t = document
            .querySelector(box)
            .innerText.replace(/[\u200b\u2060]/g, '')
            .replace(/[\u00a0\s]+/g, ' ');
          return [t.indexOf(words), t.search(new RegExp(figure))];
        },
        [box, words, figure],
      );

  test('dates: a day that does not exist brings no figure, and the entry stays in sight until it is corrected', async () => {
    const p = await open();
    await seed(p, demo({ prs: '0', charges: [charge('a1', THEFT, { offenseDate: '2024-02-30' })] }));
    await tab(p, 'Case');
    assert.match(await said(p, '.case'), /Charge 1 has an invalid offense date\. Check the original document\./);
    /* The card says so since December 28, 2026. It holds the charge, the score and the day, and no figure. */
    assert.match(await said(p, '.totals'), /^No totals\b/);
    assert.equal(await p.locator('.totals .tr').count(), 0, 'no totals');
    assert.match(await said(p, '.line .mini'), /^Invalid offense date\b/);
    await p.locator('.line-main').first().click();
    await p.waitForSelector('.detail');
    const page = await said(p, '.detail');
    assert.match(
      page,
      /This charge has an invalid offense date\. Check the original document\. No range or total that depends on this date is available\. The entry is “2024-02-30\.”/,
    );
    assert.ok(!/1 to 4 months|1–4|7 years|\$15,000/.test(page), page);
    /* The field for a day looks empty with an entry that it cannot hold. */
    const field = p.locator('.law-facts input[type=date]').first();
    assert.equal(await field.inputValue(), '');
    assert.equal(
      await said(p, '.law-facts .when-odd'),
      'The entry “2024-02-30” is not a day on the calendar. Check the original document, then enter the day. Clear the entry',
    );
    await field.fill('2024-02-29');
    await p.waitForTimeout(400);
    assert.equal(await p.locator('.law-facts .when-odd').count(), 0);
    assert.match(await said(p, '.detail'), /7 years/);
    assert.equal((await kept(p)).charges[0].facts.offenseDate, '2024-02-29');
    await close(p);
  });
  test('dates: clearing the entry leaves the day open, and nothing else changes it', async () => {
    const p = await open();
    await seed(p, demo({ prs: '0', dates: { offense: '2024-02-30' }, charges: [charge('a1', THEFT)] }));
    await tab(p, 'Case');
    await p.waitForTimeout(400);
    assert.equal((await kept(p)).dates.offense, '2024-02-30', 'opening the case does not touch it');
    await p.locator('.case button', { hasText: 'Dates and earlier convictions' }).first().click();
    const sheet = p.locator('.sheet');
    assert.match(flat(await sheet.innerText()), /The entry “2024-02-30” is not a day on the calendar\./);
    await sheet.getByRole('button', { name: 'Clear the entry' }).click();
    assert.equal(await sheet.locator('.when-odd').count(), 0);
    await sheet.locator('.btn', { hasText: 'Save' }).click();
    await sheet.waitFor({ state: 'detached' });
    await p.waitForTimeout(400);
    assert.equal((await kept(p)).dates.offense, '');
    assert.match(await said(p, '.total-card'), /7 years/);
    await close(p);
  });
  for (const [name, day] of [
    ['an older offense', '2023-12-31'],
    ['a day that does not exist', '2024-02-30'],
  ])
    test(`numbers for one of two charges, ${name}: Case, Court view and the preview say so before the first one`, async () => {
      const p = await open();
      await seed(p, mixed(day));
      await tab(p, 'Case');
      await p.waitForSelector('.totals');
      let [words, figure] = await order(p, '.totals', ONLY2, '7 years');
      assert.ok(words >= 0 && words < figure, `Case: ${words}, ${figure}`);
      /* The same order for the ear. */
      assert.ok(await p.locator('.totals .notice', { hasText: 'These numbers cover' }).count());
      await p.locator('[data-id=court]').click();
      await p.waitForSelector('.court');
      for (let i = 0; i < 4 && !(await p.locator('.court .page:not([inert]) .court-totals').count()); i++) {
        await p.locator('.court [aria-label=Next]').click();
        await p.waitForTimeout(80);
      }
      [words, figure] = await order(p, '.court .page:not([inert])', ONLY2, '7 years');
      assert.ok(words >= 0 && words < figure, `Court: ${words}, ${figure}`);
      await p.keyboard.press('Escape');
      await p.locator('.court').waitFor({ state: 'detached' });
      await p.locator('.case button', { hasText: 'Client summary' }).first().click();
      await p.waitForSelector('.sheet .sums, .sheet dl');
      await unfoldSheet(p); // the figures of the PDF, behind their row since December 28, 2026
      [words, figure] = await order(p, '.sheet', ONLY2, '7 years');
      assert.ok(words >= 0 && words < figure, `Preview: ${words}, ${figure}`);
      await close(p);
    });
  test('numbers for one of two charges: an offer without the older one has them all, and nothing is compared with the side that has a gap', async () => {
    const p = await open();
    await seed(p, mixed('2023-12-31', { offer: [charge('b2', RETAIL, { offenseDate: '2024-03-01' })], side: 'offer' }));
    await tab(p, 'Case');
    await p.waitForSelector('.totals');
    assert.ok(!/These numbers cover/.test(await said(p, '.case')), 'the offer has no gap');
    await p
      .locator('.case button', { hasText: /What the offer changes|Compare/ })
      .first()
      .click();
    assert.match(
      flat(await p.locator('.sheet').innerText()),
      /As charged, charge 1 is not calculated, because of the day of the offense\./,
    );
    assert.equal(await p.locator('.sheet .cmp-row, .sheet .cmp-lead dl').count(), 0);
    await close(p);
  });
};
