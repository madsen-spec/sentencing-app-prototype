/* The subsection in a search, on the screen. “A.1” from a docket sheet can be (a.1) or (a)(1), and in 18 Pa.C.S. § 3124.2 the one is Tier III and the other Tier I. The app names both, adds nothing, and takes a choice. */
import { demo, seed, kept, charge, DUI, unfold } from './kit.mjs';
export default ({ test, open, tab, find, close, assert }) => {
  const flat = t =>
      t
        .replace(/[\u200b\u2060]/g, '')
        .replace(/[\u00a0\s]+/g, ' ')
        .trim(),
    said = async (p, s) => flat(await p.locator(s).first().innerText()),
    options = async p => (await p.locator('.which .row b').allInnerTexts()).map(flat),
    lines = async p => (await p.locator('.results .hit h2').allInnerTexts()).map(flat),
    asked = async (p, q) => {
      await tab(p, 'Charges');
      await find(p, q);
      await p.waitForSelector('.results');
    },
    filed = async p => {
      await p.waitForTimeout(400);
      const c = await kept(p);
      return c ? c.charges.map(x => x.spec.offense) : [];
    };

  test('subsection: a point between the marks names each reading, and neither typing nor Enter picks one', async () => {
    const p = await open();
    for (const [q, typed, choices, want] of [
      ['18 § 3124.2 §§ A.1', 'A.1', '(a.1) and (a)(1)', ['18 Pa.C.S. § 3124.2(a.1)']],
      ['18 § 2709 §§ A.1', 'A.1', '(a.1) and (a)(1)', ['18 Pa.C.S. § 2709(a.1)', '18 Pa.C.S. § 2709(a)(1)']],
      ['18 § 3124.2 §§ A.6.1', 'A.6.1', '(a.6)(1), (a)(6.1) and (a)(6)(1)', ['18 Pa.C.S. § 3124.2(a.6)(1)']],
    ]) {
      await asked(p, q);
      assert.equal(
        await said(p, '.which .notice'),
        `Check the subsection on the original page. You entered ${typed}. The choices ${choices} can mean different offenses. No charge has been added.`,
      );
      assert.deepEqual(await options(p), want);
      assert.equal(await p.locator('.results .line, .results .add').count(), 0, q);
      await p.locator('input[type=search]').press('Enter');
      await p.waitForTimeout(150);
      assert.deepEqual(await options(p), want, q + ' after Enter');
      assert.equal(await p.locator('.detail').count(), 0);
      assert.equal(await p.inputValue('input[type=search]'), q);
    }
    assert.deepEqual(await filed(p), []);
    /* For the ear, once: what to do, and that nothing was added. */
    await asked(p, '18 § 3124.2 §§ A.1');
    await p.waitForFunction(() => /original page/.test(document.querySelector('[data-voice]').textContent));
    assert.equal(
      await p.locator('[data-voice]').first().textContent(),
      'Check the subsection on the original page. One choice. No charge has been added.',
    );
    /* The way back to the box, with what was typed. */
    await p.getByRole('button', { name: 'Correct the citation' }).click();
    assert.equal(await p.evaluate(() => document.activeElement.type), 'search');
    await close(p);
  });
  test('subsection: the reading that is chosen brings its exact line, and the tier goes with it', async () => {
    const p = await open();
    await seed(p, demo({ prs: '0', charges: [charge('a1', DUI)], offer: [charge('b1', DUI)], side: 'charged' }));
    await asked(p, '18 § 3124.2 §§ A.1');
    await p.locator('.which .row').first().click();
    assert.match(await said(p, '.results .chose'), /^You entered A\.1 and chose \(a\.1\)\. ?Choose again$/);
    assert.deepEqual(await lines(p), ['18 Pa.C.S. § 3124.2(a.1)']);
    assert.ok(await p.locator('.results .chose').evaluate(e => e === document.activeElement));
    assert.deepEqual(await filed(p), [DUI], 'choosing a reading added a charge');
    await p.locator('.results .add').first().click();
    assert.deepEqual(await filed(p), [DUI, 266]);
    await p.locator('.results .line-main').first().click();
    await p.waitForSelector('.detail');
    assert.match(await said(p, '.detail'), /Gravity score ?10 /);
    await unfold(p, 'convicted'); // behind its row since December 28, 2026
    assert.match(await said(p, '.detail'), /Tier III/);
    /* Back to the same list, with the choice kept. Then the charge is taken out again. */
    await p.locator('.bar .back').click();
    await p.waitForSelector('.results .chose');
    await p.locator('.results .added .link').click();
    assert.deepEqual(await filed(p), [DUI]);
    /* The offer takes it by itself, and it is there after a reload. */
    await tab(p, 'Case');
    await p.getByRole('radio', { name: 'Offer' }).click();
    await asked(p, '18 § 3124.2 §§ A.1');
    if (await p.locator('.which .row').count()) await p.locator('.which .row').first().click();
    await p.locator('.results .add').first().click();
    await p.waitForTimeout(400);
    await p.reload();
    await p.waitForSelector('.tabs');
    const c = await kept(p);
    assert.deepEqual(
      [c.charges, c.offer].map(l => l.map(x => x.spec.offense)),
      [[DUI], [DUI, 266]],
    );
    await close(p);
  });
  test('subsection: “Choose again” goes back to the readings, and the other one brings its own line', async () => {
    const p = await open();
    await asked(p, '18 § 2709 §§ A.1');
    await p.locator('.which .row').first().click();
    assert.deepEqual(await lines(p), ['18 Pa.C.S. § 2709(a.1)(1)(i)', '18 Pa.C.S. § 2709(a.1)(1)(ii)']);
    await p.getByRole('button', { name: 'Choose again' }).click();
    await p.waitForTimeout(100);
    assert.ok(await p.locator('.results.which').evaluate(e => e === document.activeElement));
    await p.locator('.which .row').nth(1).click();
    assert.deepEqual(await lines(p), ['18 Pa.C.S. § 2709(a)(1)']);
    /* Another search asks afresh. */
    await asked(p, '30 § 5502 §§ A.1');
    assert.deepEqual(await options(p), ['30 Pa.C.S. § 5502(a.1)', '30 Pa.C.S. § 5502(a)(1)']);
    await close(p);
  });
  test('subsection: with no exact match the lines are for reference, and a line is opened before it is added', async () => {
    const p = await open();
    for (const [q, entered, shown] of [
      ['18 § 2702(a)(99)', '§ 2702(a)(99)', '§ 2702(a)'],
      ['18 § 2709 §§ A.9', '§ 2709 A.9', '§ 2709'],
    ]) {
      await asked(p, q);
      assert.equal(
        await said(p, '.results .hint'),
        `No exact match. Related sections are shown for reference. You entered ${entered}. These are the lines under ${shown}. Open one to check it before you add it.`,
      );
      assert.ok((await p.locator('.results .line').count()) > 1, q);
      assert.equal(await p.locator('.results .add').count(), 0, q);
    }
    assert.deepEqual(await filed(p), []);
    await p.locator('.results .line-main').first().click();
    await p.waitForSelector('.detail');
    assert.ok(await p.getByRole('button', { name: 'Add to case' }).first().isVisible());
    await close(p);
  });
  test('subsection: the choice fits a small phone, with type at 200%', async () => {
    for (const o of [{}, { big: 200 }]) {
      const p = await open('small', o);
      await asked(p, '18 § 3124.2 §§ A.6.1');
      const [w, room] = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
      assert.ok(w <= room, `${w} in ${room}`);
      for (const b of await p.locator('.which .row, .which .btn').all()) {
        await b.scrollIntoViewIfNeeded();
        const r = await b.boundingBox();
        assert.ok(r.height >= 44 && r.x >= 0 && r.x + r.width <= room, JSON.stringify(r));
      }
      await close(p);
    }
  });
};
