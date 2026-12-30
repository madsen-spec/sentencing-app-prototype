/* Item 2 of the repair list of December 26, 2026 [D09]. A DUI line and the entered history that contradict each other: no figure on any page, both readings side by side on the charge page, and two ways to settle it. Neither changes how the charge was filed. */
import { charge, demo, discard, seed, kept } from './kit.mjs';
const FIRST = 2031, // 75 Pa.C.S. § 3802(c), first offense
  SECOND = 2034, // the same, second offense
  THEFT = 430;
export default ({ test, open, tab, assert, close }) => {
  const flat = t => t.replace(/[\u200b\u2060]/g, '').replace(/[\u00a0\s]+/g, ' '),
    text = async (p, at = 'main') => flat(await p.locator(at).innerText()),
    NONE = { violent: '', sexual: '', dui: 'none', older: '', list: [], notice: {}, ruling: {} },
    /* The case is written a quarter of a second after the last change. */
    reload = async p => {
      await p.waitForTimeout(400);
      await p.reload();
      await p.waitForSelector('.tabs');
      await tab(p, 'Case');
    },
    start = async (o = {}, size) => {
      const p = await open(size);
      await seed(
        p,
        demo({
          prs: '0',
          charges: [charge('a1', SECOND, { event: 'A' }, { count: '3' }), charge('a2', THEFT)],
          dates: { offense: '2026-08-12' },
          history: NONE,
          ...o,
        }),
      );
      await tab(p, 'Case');
      return p;
    },
    page = async p => {
      await p.locator('.line-main').first().click();
      await p.waitForSelector('.detail');
    },
    /* The figures of the second and of the first offense, wherever they could stand as the answer. */
    FIGURES = /\b90 days, or|\b5 years\b|\$1,500|\$10,000|3 to 6 months|\b72 hours, or|\$1,000 to|\$5,000/;
  test('D09 a second-offense line with no earlier DUI: held back on Case and in Court view, and both readings on the charge page', async () => {
    const p = await start();
    let said = await text(p);
    assert.match(said, /Conflicting history on charge 1/);
    assert.match(await text(p, '.line >> nth=0'), /Held back until the conflict is resolved/);
    assert.doesNotMatch(await text(p, '.line >> nth=0'), /Max |Mandatory/);
    assert.match(said, /Not in the totals|leave it out/);
    assert.doesNotMatch(said, FIGURES);
    await page(p);
    said = await text(p, '.detail');
    assert.match(said, /Stop\. This line is for a second offense/);
    const both = await p.locator('.readings .group').allInnerTexts();
    assert.equal(both.length, 2);
    assert.match(
      flat(both[0]),
      /First offense, if the entries are right.*7.*72 hours, or.*6 months.*\$1,000 to \$5,000/,
    );
    assert.match(
      flat(both[1]),
      /Second offense, if the line is right.*9.*3 to 6 months.*90 days, or.*5 years.*\$1,500 to \$10,000/,
    );
    /* No figure stands anywhere else on the page, and the questions and the rules are still there. */
    assert.equal(await p.locator('.detail .hero').count(), 0);
    assert.match(said, /If convicted/);
    assert.match(said, /Facts that decide the law/);
    await p.locator('.detail [aria-label="Back"], .detail .back').first().click();
    /* Court view reads out what follows, without a figure. */
    await p
      .getByRole('button', { name: /Court view/ })
      .first()
      .click();
    await p.waitForSelector('.court');
    said = await text(p, '.court .page:not([inert])');
    assert.match(said, /Held back until the conflict is resolved/);
    assert.doesNotMatch(said, FIGURES);
    assert.match(said, /On the record/);
    await close(p);
  });
  test('D09 the line that fits can be used: the figures come back, the facts stay, and the filed line stays in sight', async () => {
    const p = await start();
    await page(p);
    await p.getByRole('button', { name: /^Use this line: First offense/ }).click();
    let said = await text(p, '.detail');
    assert.match(said, /Filed as a second offense\. The figures are for a first offense/);
    assert.equal(await p.locator('.readings').count(), 0);
    assert.match(said, /Mandatory minimum 72 hours/);
    assert.match(said, /Maximum 6 months/);
    await reload(p);
    const c = (await kept(p)).charges[0];
    assert.equal(c.facts.event, 'A');
    assert.equal(c.count, '3');
    assert.match(await text(p, '.line >> nth=0'), /Filed as a second offense/);
    assert.doesNotMatch(await text(p), /Conflicting history|Held back/);
    /* And the way back. */
    await page(p);
    await p.getByRole('button', { name: 'Use the line as filed' }).click();
    said = await text(p, '.detail');
    assert.match(said, /Stop\. This line is for a second offense/);
    assert.doesNotMatch(said, /Filed as/);
    await close(p);
  });
  test('D09 correcting the entries: the form says what does not fit before it is saved, and Cancel changes nothing', async () => {
    const p = await start();
    await page(p);
    await p.getByRole('button', { name: /^Correct the entries/ }).click();
    const s = p.locator('.sheet');
    await s.waitFor();
    assert.match(flat(await s.locator('.notice.stop').innerText()), /second offense.*Nothing was changed.*charge 1/);
    await s
      .getByRole('radiogroup', { name: /Any earlier DUI/ })
      .getByRole('radio', { name: 'Not known' })
      .click();
    assert.equal(await s.locator('.notice.stop').count(), 0);
    await s.getByRole('button', { name: 'Cancel' }).click();
    await discard(p); // it asks first since December 30, 2026
    assert.equal((await kept(p)).history.dui, 'none');
    assert.equal(await p.locator('.readings').count(), 1);
    /* The notice at the top leads there too. */
    await p.getByRole('button', { name: 'Review earlier DUI matters' }).click();
    await s
      .getByRole('radiogroup', { name: /Any earlier DUI/ })
      .getByRole('radio', { name: 'Not known' })
      .click();
    await s.getByRole('button', { name: 'Save' }).click();
    await s.waitFor({ state: 'detached' });
    assert.equal(await p.locator('.readings').count(), 0);
    assert.match(await text(p, '.detail'), /Mandatory minimum 90 days/);
    await close(p);
  });
  test('D09 a charge that is only looked up shows the same two readings, and using one keeps its facts', async () => {
    const p = await start({ charges: [charge('a2', THEFT)] });
    await tab(p, 'Charges');
    await p.locator('input[type=search]').fill('3802(c)');
    await p.waitForTimeout(400);
    await p
      .locator('.hit button, .hits button', { hasText: /2nd|second/i })
      .first()
      .click();
    await p.waitForSelector('.detail');
    if (await p.locator('.readings').count()) {
      await p.getByRole('button', { name: /^Use this line: First offense/ }).click();
      assert.match(await text(p, '.detail'), /Mandatory minimum 72 hours/);
      assert.doesNotMatch(await text(p, '.detail'), /Filed as/);
    } else assert.fail('no readings: ' + (await text(p, '.detail')).slice(0, 300));
    await close(p);
  });
};
