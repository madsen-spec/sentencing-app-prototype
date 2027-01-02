/* The client summary waits for the day of each offense, and an offense that comes after its own sentence has no figure until one of the two days is corrected or the sentence is said to have been for another charge. The figures are worked out by hand in tests/legal-2-impossible-day.test.mjs. */
import { AGG, THEFT, charge, demo, kept, onDay, seed } from './kit.mjs';
export default ({ test, open, tab, close, assert }) => {
  const flat = t => t.replace(/[\u200b\u2060]/g, '').replace(/[\u00a0\s]+/g, ' '),
    said = async (p, s) => flat(await p.locator(s).first().innerText()),
    summary = p => p.locator('.outputs button.row', { hasText: 'Client summary' }),
    gone = p => p.waitForSelector('.sheet', { state: 'detached' });
  test('the client summary says that it waits, leads to the field for the day, and is made once the day is there', async () => {
    const p = await open(),
      got = [];
    p.on('download', d => got.push(d.suggestedFilename()));
    await seed(p, demo({ prs: '0', charges: [charge('a1', THEFT)] }));
    await tab(p, 'Case');
    assert.match(flat(await summary(p).innerText()), /Waits for the date of the offense/);
    await summary(p).click();
    await p.locator('.sheet .btn', { hasText: 'Enter the date' }).waitFor();
    assert.match(
      await said(p, '.sheet'),
      /The client summary waits for the date of the offense\. No date is entered\./,
    );
    assert.equal(await p.locator('.sheet .page-one, .sheet .file').count(), 0);
    assert.equal(await p.locator('.sheet .btn', { hasText: 'PDF' }).count(), 0);
    /* Back makes nothing. */
    await p.locator('.sheet .btn', { hasText: /^Back$/ }).click();
    await gone(p);
    assert.deepEqual(got, []);
    await summary(p).click();
    await p.locator('.sheet .btn', { hasText: 'Enter the date' }).click();
    await p.waitForSelector('.sheet input[type=date]');
    await p.locator('.sheet input[type=date]').first().fill('2026-03-01');
    await p.locator('.sheet .btn', { hasText: /^Save$/ }).click();
    await gone(p);
    assert.doesNotMatch(flat(await summary(p).innerText()), /Waits/);
    await summary(p).click();
    await p.locator('.sheet .btn', { hasText: /^Save test PDF$/ }).waitFor();
    await close(p);
  });
  test('an offense after sentencing has no figure, and naming the other charge for that day brings it back', async () => {
    const p = await open();
    await seed(
      p,
      demo({
        prs: '0',
        charges: [charge('a1', AGG, { offenseDate: '2026-10-01' }), charge('a2', THEFT, { offenseDate: '2026-06-01' })],
        dates: { offense: '', hearing: '', sentencing: '2026-09-30' },
      }),
    );
    await tab(p, 'Case');
    const line = async n => flat(await p.locator('.case .line').nth(n).innerText());
    assert.match(await line(0), /Offense date after sentencing/);
    assert.doesNotMatch(await line(0), /36 to 48 months/);
    /* § 3921(a), F-3, 18 Pa.C.S. § 1103(3). */
    assert.match(await said(p, '.case .totals'), /7 years/);
    await p.locator('[data-id=history]').click();
    const which = p
      .locator('.sheet')
      .getByRole('group', { name: /Which charges was sentencing on September 30, 2026 for\?/ });
    await which.getByRole('switch', { name: /Charge 2/ }).click();
    await p.locator('.sheet .btn', { hasText: /^Save$/ }).click();
    await gone(p);
    /* § 2702(a)(1), gravity score 18, at a prior record score of 0. */
    assert.match(await line(0), /36 to 48 months/);
    await p.waitForTimeout(400);
    assert.deepEqual(
      (await kept(p)).events.map(e => [e.kind, e.at, e.counts]),
      [['sentence', '2026-09-30', ['a2']]],
    );
    await close(p);
  });
  test('a day for the whole case holds every charge after its sentence, and the earlier day brings them back', async () => {
    const p = await open();
    await seed(
      p,
      demo({
        prs: '0',
        charges: [charge('a1', THEFT)],
        dates: { offense: '2026-10-01', hearing: '', sentencing: '2026-09-30' },
      }),
    );
    await tab(p, 'Case');
    const page = async () => flat(await p.locator('main').innerText());
    assert.match(await page(), /Offense date after sentencing/);
    assert.doesNotMatch(await page(), /7 years|1 to 4 months/);
    await onDay(p, '2026-06-01');
    assert.match(await page(), /7 years/);
    await close(p);
  });
};
