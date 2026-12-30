/* “Elements and full statute”: one closed row on the page of a charge, and the window behind it. The page itself stays as it was. */
export default ({ test, open, tab, close, assert, WEB, DIST }) => {
  const flat = t =>
      t
        .replace(/[\u200b\u2060]/g, '')
        .replace(/[\u00a0\s]+/g, ' ')
        .trim(),
    look = async (p, q, n = 0) => {
      await tab(p, 'Charges');
      await p.locator('input[type=search]').fill(q);
      await p.waitForTimeout(500);
      await p.locator('.line-main').nth(n).click();
      await p.waitForSelector('[data-id=open-law]');
    },
    enter = async p => {
      await p.locator('[data-id=open-law]').click();
      await p.waitForSelector('.offense-law .elements, .offense-law .statute');
    },
    text = async p => flat(await p.locator('.offense-law').innerText()),
    to = (p, name) => p.locator('.offense-law .segmented').getByRole('radio', { name });

  test('law: the page of a charge has one row for it, and none of the text', async () => {
    const p = await open('phone');
    await look(p, '2702(a)(1)');
    assert.equal(await p.locator('[data-id=open-law]').count(), 1);
    assert.match(
      flat(await p.locator('[data-id=open-law]').innerText()),
      /^Elements and full statute What has to be proved, and the text of § 2702$/,
    );
    assert.doesNotMatch(
      flat(await p.locator('.detail').innerText()),
      /The Commonwealth has to prove|guilty of aggravated assault/,
    );
    await close(p);
  });
  test('law: the elements stand first, each with the way to its words in the statute', async () => {
    const p = await open('phone');
    await look(p, '2702(a)(1)');
    await enter(p);
    const t = await text(p);
    assert.match(t, /The Commonwealth has to prove/);
    assert.match(t, /serious bodily injury/);
    assert.match(t, /Draft breakdown, not approved by an attorney/);
    await p.locator('.offense-law .elements .pin').first().click();
    await p.waitForSelector('.offense-law .statute .charged');
    assert.match(
      flat(await p.locator('.offense-law .statute .charged').first().innerText()),
      /^\(1\) attempts to cause serious bodily injury to another/,
    );
    assert.match(await text(p), /Copied from the site of the General Assembly on December 30, 2026/);
    /* The words that were asked for are in view, below the two tabs. */
    const [a, b] = await p.evaluate(() =>
      [
        document.querySelector('.offense-law .charged').getBoundingClientRect(),
        document.querySelector('.law-bar').getBoundingClientRect(),
      ].map(r => [r.top, r.bottom]),
    );
    assert.ok(a[0] >= b[1] - 1 && a[0] < 844, `${a} ${b}`);
    await close(p);
  });
  test('law: a long statute opens at the subsection that is charged', async () => {
    const p = await open('phone');
    await look(p, '780-113(a)(30) heroin');
    await enter(p);
    await to(p, 'Full statute').click();
    await p.waitForSelector('.offense-law .charged');
    const box = await p.locator('.offense-law .charged').first().boundingBox();
    assert.ok(box.y > 0 && box.y < 600, String(box.y));
    assert.match(
      flat(await p.locator('.offense-law .charged').first().innerText()),
      /^\(30\) Except as authorized by this act/,
    );
    await close(p);
  });
  test('law: a definition opens under its word, and a grade in another section leads there and back', async () => {
    const p = await open('phone');
    await look(p, '3921(a)');
    await enter(p);
    await p.locator('.offense-law .elements .pin', { hasText: '§ 3903' }).first().click();
    await p.waitForSelector('.offense-law .back-to');
    assert.match(await text(p), /§ 3903\. Grading of theft offenses/);
    /* Where the reader is, and the way back, stay in view over the words. § 3903 sets grades and is no offense, so there is nothing to switch to. */
    assert.match(flat(await p.locator('.law-bar').innerText()), /^Back to § 3921\(a\) § 3903$/);
    assert.ok((await p.locator('.offense-law .back-to').boundingBox()).y < 300);
    await p.locator('.offense-law .back-to').click();
    assert.match(await text(p), /The Commonwealth has to prove/);
    assert.equal(await p.locator('.offense-law .back-to').count(), 0);
    /* What few people need waits behind a row that says how much there is. */
    const more = p.locator('.offense-law h3:text-is("More from the statute") + .folds .fold').first();
    assert.equal(await more.getAttribute('aria-expanded'), 'false');
    const defined = p.locator('.offense-law h3:text-is("Words the Code defines") + .folds'),
      word = defined.locator('.fold').first();
    assert.equal(await defined.locator('.statute p').count(), 0);
    await word.click();
    assert.equal(await word.getAttribute('aria-expanded'), 'true');
    assert.ok((await defined.locator('.statute p').count()) > 0);
    await close(p);
  });
  test('law: words that were taken out of the law say so and show the older text', async () => {
    const p = await open('phone', { day: '2026-12-30' });
    await look(p, '7510(a)');
    await enter(p);
    assert.match(
      await text(p),
      /Act 34 of July 10, 2015 took these words out of the law .*The Commonwealth has to prove/,
    );
    await to(p, 'Full statute').click();
    const t = await text(p);
    assert.match(t, /Act 34 of July 10, 2015 took these words out of the law/);
    assert.match(t, /municipal housing code avoidance if:/);
    await close(p);
  });
  test('law: a charge line for offenses before a change does not pass off the law of today as its own', async () => {
    const p = await open('phone', { day: '2026-12-30' });
    /* The older words of § 5902(a) are here, and those of § 3929.3 are not. */
    await look(p, 'prostitution-business (3rd off)');
    await enter(p);
    let t = await text(p);
    assert.match(t, /Act 41 of July 20, 2026 changed these words on September 18, 2026/);
    assert.match(t, /Was an inmate of a house of prostitution/);
    assert.match(t, /M-2: The offense was a third offense/);
    await to(p, 'Full statute').click();
    assert.match(await text(p), /is an inmate of a house of prostitution or otherwise engages/);
    await p.keyboard.press('Escape');
    await p.waitForSelector('.sheet', { state: 'detached' });
    await p.reload();
    await look(p, 'organized retail theft ($5,000');
    await enter(p);
    t = await text(p);
    assert.match(t, /This charge is for offenses through June 30, 2024\. Below is the law as it reads today\./);
    assert.doesNotMatch(t, /The grade of this charge/);
    await close(p);
  });
  test('law: a word that a third title defines, and a ruling on it, are there', async () => {
    const p = await open('phone', { day: '2026-12-30' });
    await look(p, '3802(d)(1)(i)');
    await enter(p);
    const word = name => p.locator('.offense-law .fold', { hasText: name }).first();
    await word('“Controlled substance”').waitFor();
    await word('“Prior offense”').click();
    assert.match(
      await text(p),
      /Section 3806 was declared unconstitutional on May 30, 2025.*After that decision, Act 58 of 2025 amended subsection \(a\)/,
    );
    await close(p);
  });
  test('law: the way back leads to the line that was left, and the phone’s own Back takes it first', async () => {
    const p = await open('phone');
    await look(p, '3921(a)');
    await enter(p);
    const pane = p.locator('.sheet-body'),
      y = () => pane.evaluate(e => e.scrollTop),
      pin = p.locator('.offense-law .folds .pin').first();
    await p.locator('.offense-law .fold').first().click();
    await pin.scrollIntoViewIfNeeded();
    const was = await y();
    await pin.click();
    await p.waitForSelector('.offense-law .statute');
    assert.ok(await p.evaluate(() => document.querySelector('.offense-law').contains(document.activeElement)));
    await p.evaluate(() => window.__closeSheet());
    assert.ok(Math.abs((await y()) - was) < 3, `${await y()} ${was}`);
    assert.ok(await pin.evaluate(e => e === document.activeElement));
    await p.evaluate(() => window.__closeSheet());
    await p.waitForSelector('.sheet', { state: 'detached' });
    await close(p);
  });
  test('law: closing the window gives back the page and the focus, and the case is as it was', async () => {
    const p = await open('phone');
    await look(p, '3502');
    /* The bar at the top grows short as the page moves, so the page is read where the row stands. */
    await p.locator('[data-id=open-law]').scrollIntoViewIfNeeded();
    await p.waitForTimeout(400);
    const before = await p.locator('.detail').innerText();
    await enter(p);
    await p.keyboard.press('Escape');
    await p.waitForSelector('.sheet', { state: 'detached' });
    assert.equal(await p.locator('.detail').innerText(), before);
    assert.ok(await p.locator('[data-id=open-law]').evaluate(e => e === document.activeElement));
    await close(p);
  });
  test('law: a citation stops at the words that it rests on, also far down in a long subsection', async () => {
    const p = await open('phone');
    await look(p, '780-113(a)(33)');
    await enter(p);
    await p.locator('.offense-law .fold', { hasText: 'Exceptions and defenses' }).click();
    const line = p.locator('.offense-law .folds li', { hasText: 'fentanyl' }).first();
    await line.locator('.pin').click();
    await p.waitForSelector('.offense-law .statute .charged');
    const words = p.locator('.offense-law .statute p', { hasText: /fentanyl test strip/i }).first(),
      box = await words.boundingBox();
    assert.ok(box.y > 0 && box.y < 600, String(box.y));
    await close(p);
  });
  test('law: a tap that gives the button no focus, as in Safari, still leads back to its line', async () => {
    const p = await open('phone');
    await look(p, '3921(a)');
    await enter(p);
    const pin = p.locator('.offense-law .elements .pin', { hasText: '§ 3903' }).first();
    await pin.evaluate(b => (document.activeElement.blur(), b.click()));
    await p.waitForSelector('.offense-law .back-to');
    await p.locator('.offense-law .back-to').evaluate(b => (document.activeElement.blur(), b.click()));
    assert.ok(await pin.evaluate(e => e === document.activeElement));
    await pin.evaluate(b => (document.activeElement.blur(), b.click()));
    await p.waitForSelector('.offense-law .back-to');
    await p.locator('.offense-law .back-to').evaluate(b => (document.activeElement.blur(), b.click()));
    await to(p, 'Full statute').evaluate(b => (document.activeElement.blur(), b.click()));
    assert.ok(await p.evaluate(() => document.querySelector('.sheet').contains(document.activeElement)));
    await close(p);
  });
  test('law: when the words of another title cannot be loaded, the window says so', async () => {
    const p = await open('phone', { worker: 'block' });
    await p.route(/\/35-[^/]*\.json/, r => r.abort());
    await look(p, '3802(d)(1)(i)');
    await enter(p);
    await p.locator('.offense-law [role=alert]').waitFor();
    assert.match(await text(p), /Some definitions and citations could not be loaded/);
    assert.match(await text(p), /The Commonwealth has to prove/);
    p.trouble.length = 0;
    await close(p);
  });
  test('law: in large type the way back stays in view over the words of another section', async () => {
    const p = await open('small', { big: 200 });
    await look(p, '3921(a)');
    await enter(p);
    await p.locator('.offense-law .elements .pin', { hasText: '§ 3903' }).last().click();
    await p.waitForSelector('.offense-law .back-to');
    const back = await p.locator('.offense-law .back-to').boundingBox(),
      pane = await p.locator('.sheet-body').boundingBox();
    assert.ok(back.y >= pane.y - 1 && back.y < pane.y + 120, `${back.y} ${pane.y}`);
    assert.match(flat(await p.locator('.law-bar .away').innerText()), /Back to § 3921\(a\).*§ 3903/);
    await p.locator('.offense-law .back-to').click();
    assert.equal(await p.locator('.offense-law .back-to').count(), 0);
    await close(p);
  });
  test('law: two decisions stand under the elements, and a longer list waits behind a row', async () => {
    const p = await open('phone');
    await look(p, '2506(a)');
    await enter(p);
    const notes = p.locator('.offense-law .notes li'),
      more = p.locator('.offense-law .fold', { hasText: 'More decisions' });
    assert.equal(await notes.count(), 2);
    await more.click();
    assert.equal(await notes.count(), 2 + +(await more.locator('.tally').innerText()));
    await close(p);
  });
  test('law: two words of one name from two sections open one at a time', async () => {
    const p = await open('phone');
    await look(p, '2702.1(a)(1)');
    await enter(p);
    const same = p.locator('.offense-law .fold', { hasText: '“Firearm”' });
    await same.nth(1).waitFor();
    await same.nth(1).click();
    assert.equal(await same.nth(0).getAttribute('aria-expanded'), 'false');
    assert.equal(await same.nth(1).getAttribute('aria-expanded'), 'true');
    await close(p);
  });
  if (WEB)
    test('law: the browser’s Back goes from a citation to the elements, then closes the window, then leaves', async () => {
      const p = await open('phone');
      await look(p, '3921(a)');
      await enter(p);
      await p.locator('.offense-law .elements .pin', { hasText: '§ 3903' }).first().click();
      await p.waitForSelector('.offense-law .back-to');
      await p.evaluate(() => void history.back());
      await p.waitForSelector('.offense-law .back-to', { state: 'detached' });
      assert.equal(await p.locator('.sheet').count(), 1);
      await p.evaluate(() => void history.back());
      await p.waitForSelector('.sheet', { state: 'detached' });
      assert.equal(await p.locator('.detail').count(), 1);
      await close(p);
    });
  test('law: nothing is cut off on the smallest phone in large type', async () => {
    const p = await open('small');
    await p.evaluate(() => document.documentElement.style.setProperty('font-size', '200%', 'important'));
    await look(p, '2702(a)(1)');
    await enter(p);
    for (const name of ['Elements', 'Full statute']) {
      await to(p, name).click();
      const wide = await p.locator('.sheet-body').evaluate(e => e.scrollWidth - e.clientWidth);
      assert.ok(wide <= 1, name + ' is ' + wide + ' too wide');
    }
    await close(p);
  });
};
