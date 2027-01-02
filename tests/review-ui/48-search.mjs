/* The search page asks and never decides [C01, and the search table of the UX brief], an open charge that belongs to another search says so [UX brief, “An old result stays actionable during a new search”], and Court view keeps the focus [UX brief, “Court focus and interruptions”].
   The steps of retail theft that are expected here come from 18 Pa.C.S. § 3929(b)(1); tests/review-43.test.mjs works them out one by one. */
import { charge, demo, kept, seed, showAll, unfold } from './kit.mjs';
const flat = t =>
  t
    .replace(/[\u200b\u2060]/g, '')
    .replace(/[\u00a0\s]+/g, ' ')
    .trim();
export default ({ test, open, tab, find, court, close, assert, S }) => {
  const ask = (p, label) => p.locator('.asks .ask-row', { hasText: label }).locator('select'),
    /* A closed part has its count beside its name since December 28, 2026. The name alone is compared. */
    heads = async p =>
      (
        await p.locator('.results .part > h2').evaluateAll(l => l.map(e => (e.querySelector('.rt b') || e).innerText))
      ).map(flat),
    first = p => p.locator('.results .line').first(),
    strip = async p => flat(await p.locator('.line .added').first().innerText()),
    /* Whole and not covered. */
    inView = (p, one) =>
      one.evaluate(e => {
        const r = e.getBoundingClientRect(),
          hit = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
        return r.top >= 0 && r.bottom <= innerHeight && !!hit && (e.contains(hit) || hit.contains(e));
      }),
    charges = async p => {
      await p.waitForTimeout(400);
      return (await kept(p))?.charges || [];
    };

  test('C01 “retail theft $140” asks first, and the first offense leads the list as a question in the first view', async () => {
    for (const size of ['phone', 'ipad']) {
      const p = await open(size);
      await find(p, 'retail theft $140');
      const lead = flat(await p.locator('.results .notice.lead').innerText());
      assert.match(lead, /^First, repeat or special property\? Confirm history and what was taken\./, size);
      for (const q of ['What was taken?', 'Which offense is this?', 'Is $140 the total price?'])
        assert.equal(await ask(p, q).inputValue(), '', size + ': ' + q);
      assert.equal((await heads(p))[0], 'First offense, under $150?', size);
      assert.match(
        flat(await first(p).innerText()),
        /^First offense, under \$150 \(summary offense\) § 3929\(a\)\(1\)/,
      );
      assert.ok(await inView(p, first(p).locator('.line-main .rt b')), size + ': the first line is in view');
      await close(p);
    }
  });

  test('C01 a summary offense added before the answers says that a fact is needed, and carries none', async () => {
    const p = await open();
    await find(p, 'retail theft firearm $100');
    assert.deepEqual((await heads(p)).slice(0, 2), [
      'If a firearm was taken',
      'Other merchandise: first offense, under $150?',
    ]);
    await showAll(p);
    await p.locator('[data-id="oown:retail-theft-summary"]').locator('xpath=..').locator('.add').click();
    assert.equal(await strip(p), 'Added as charge 1 and counted · a fact is needed Undo');
    const [c] = await charges(p);
    for (const k of ['retailKind', 'retailValue', 'retailOffense']) assert.ok(!c.facts[k], k + ' was filled in');
    await close(p);
  });

  test('C01 what was tapped goes along: a firearm leaves the felony lines and the charge does not ask again', async () => {
    const p = await open();
    await find(p, 'retail theft $140');
    await ask(p, 'What was taken?').selectOption('firearm');
    assert.deepEqual((await heads(p)).slice(0, 2), ['A firearm was taken', 'Third or later offense, at any price']);
    await first(p).locator('.line-main').click();
    await p.waitForSelector('.detail');
    await unfold(p, 'facts', 'law');
    assert.equal(
      await p.locator('.law-facts .ask-row', { hasText: 'What was taken?' }).locator('select').inputValue(),
      'firearm',
    );
    /* Back finds the answer as it was. */
    await p.locator('.bar .back').click();
    assert.equal(await ask(p, 'What was taken?').inputValue(), 'firearm');
    /* All three answered: the summary offense is no question any more, and needs nothing. */
    await ask(p, 'What was taken?').selectOption('ordinary');
    await ask(p, 'Which offense is this?').selectOption('1');
    await ask(p, 'Is $140 the total price?').selectOption('yes');
    assert.equal(await p.locator('.results .notice.lead').count(), 0);
    assert.equal((await heads(p))[0], 'First offense, under $150');
    await first(p).locator('.add').click();
    assert.equal(await strip(p), 'Added as charge 1 and counted Undo');
    const [c] = await charges(p);
    assert.deepEqual([c.facts.retailKind, c.facts.retailOffense, c.facts.retailValue], ['ordinary', '1', '140']);
    await close(p);
  });

  test('C01 $1,000.01: the misdemeanor lines are gone and the page says why', async () => {
    const p = await open();
    await find(p, 'retail theft $1000.01');
    assert.equal((await heads(p))[0], 'More than $1,000');
    assert.match(
      flat(await p.locator('.results .part').first().innerText()),
      /\$1,000\.01 is more than \$1,000\. .*third-degree felony, so the first-degree misdemeanor lines .* are left out\. If the amount is wrong, correct it in the search\./,
    );
    assert.doesNotMatch(flat(await p.locator('.results').innerText()), /· M-1/);
    await close(p);
  });

  test('C01 a DUI line is a candidate: the list says what to confirm, and an added one that history is needed', async () => {
    const p = await open();
    await find(p, 'dui second');
    assert.equal(
      flat(await p.locator('.results .notice.lead').innerText()),
      'Select a candidate. Confirm the prior and passenger facts before using a sentence.',
    );
    await showAll(p); // a long list asks first since December 28, 2026
    await first(p).locator('.add').click();
    assert.equal(await strip(p), 'Added as charge 1 and counted · history needed Undo');
    /* A line that turns on nothing open is simply added. */
    await find(p, 'theft $8,000');
    await first(p).locator('.add').click();
    assert.equal(await strip(p), 'Added as charge 2 and counted Undo');
    await close(p);
  });

  test('C01 the questions stand whole at every size, and in large type', async () => {
    for (const [size, o] of [['phone'], ['small'], ['ipadp'], ['small', { big: 200 }]]) {
      const p = await open(size, o),
        at = size + (o ? ' ' + o.big + '%' : '');
      await find(p, 'retail theft $140');
      await ask(p, 'Which offense is this?').selectOption('ard');
      const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(wide <= 0, `${at}: ${wide} px wider than the window`);
      for (const box of await p
        .locator('.asks select')
        .evaluateAll(l => l.map(e => ({ h: e.getBoundingClientRect().height, cut: e.scrollHeight - e.clientHeight }))))
        assert.ok(box.h >= 44 && box.cut <= 1, `${at}: ${JSON.stringify(box)}`);
      await close(p);
    }
  });

  /* ---- an open charge and another search ---- */
  const DUI_NAME = '§ 3802(c) DUI',
    dui = async (p, score = '0') => {
      await find(p, '3802c');
      await first(p).locator('.line-main').click();
      await p.waitForSelector('.detail');
      if (score !== null) await p.locator('.detail .prs button').nth(+score).click();
    },
    pin = p => p.locator('.bar .astray'),
    adds = p => pin(p).locator('.btn');
  test('an open charge that the new list does not have says so, and its button names the charge and the side', async () => {
    const p = await open('desk');
    await dui(p);
    assert.equal(await pin(p).count(), 0, 'it belongs to this list');
    assert.equal(await p.locator('.bar .act').count(), 1);
    /* Scrolled away from its heading. */
    await p.locator('.pane.main').evaluate(e => (e.scrollTop = 900));
    await p.locator('input[type=search]').fill('2702a4');
    assert.match(
      flat(await pin(p).innerText()),
      /^“2702a4” does not list this charge\. It is open from an earlier search\./,
    );
    assert.equal(flat(await adds(p).innerText()), `Add ${DUI_NAME} to As charged`);
    assert.ok(await inView(p, adds(p)), 'the line stays over the scrolled page');
    assert.equal(await p.locator('.bar .act').count(), 0, 'no second button without a name');
    /* A phone in the hand, then the wide window again. */
    for (const [w, h] of [
      [390, 844],
      [1190, 834],
      [844, 390],
    ]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(200);
      assert.equal(flat(await adds(p).innerText()), `Add ${DUI_NAME} to As charged`, `${w} × ${h}`);
      assert.ok(await inView(p, adds(p)), `${w} × ${h}`);
      assert.match(flat(await p.locator('.detail h1').innerText()), /^DUI/, `${w} × ${h}`);
    }
    await p.setViewportSize({ width: 1190, height: 834 });
    /* The question about the score names the charge and the side again. */
    await adds(p).click();
    const sheet = flat(await p.locator('.sheet').innerText());
    assert.match(sheet, /Each choice adds § 3802\(c\) DUI, Highest rate of alcohol.*\(1st offense\), to As charged\./);
    assert.match(sheet, /with a score of 0\. The case has no score yet\./);
    await p.locator('.sheet .btn', { hasText: 'Use 0 for this charge only' }).click();
    await p.locator('.sheet').waitFor({ state: 'detached' });
    const l = await charges(p);
    assert.deepEqual(
      l.map(c => [c.spec.offense, c.own]),
      [[2031, '0']],
    );
    /* It is in the case now, and still not in this list. */
    assert.match(
      flat(await pin(p).innerText()),
      /^“2702a4” does not list this charge\. It is charge 1 of your case\.$/,
    );
    assert.equal(await adds(p).count(), 0);
    await close(p);
  });

  test('a new selection, the plus of a new row, Enter and Back each do what they say beside an old charge', async () => {
    const p = await open('desk');
    await dui(p, null);
    /* An answer that was tried stays with the charge. */
    await unfold(p, 'law');
    const passenger = p.locator('.law-facts .ask-row', { hasText: 'young passenger' }).locator('select');
    await passenger.selectOption('none');
    await p.locator('input[type=search]').fill('2702a4');
    await pin(p).waitFor();
    assert.equal(await passenger.inputValue(), 'none', 'the unsaved answer stays');
    /* Enter goes to the first new line and opens nothing. */
    await p.locator('input[type=search]').press('Enter');
    assert.match(
      await p.evaluate(() => document.activeElement.closest('.line')?.innerText || ''),
      /deadly weapon/i,
      'the focus is on the first new line',
    );
    assert.equal(await pin(p).count(), 1);
    assert.equal((await charges(p)).length, 0);
    /* The plus of a new row adds that row, and the old charge stays pinned. */
    await first(p).locator('.add').click();
    let l = await charges(p);
    assert.equal(l.length, 1);
    assert.notEqual(l[0].spec.offense, 2031);
    assert.equal(await pin(p).count(), 1);
    /* A new row takes the place of the old charge. */
    await first(p).locator('.line-main').click();
    assert.equal(await pin(p).count(), 0);
    assert.match(flat(await p.locator('.detail h1').innerText()), /^Aggravated assault/);
    /* On a phone, Back leads from the old charge to the list of the new search. */
    await p.locator('input[type=search]').fill('3802c');
    await pin(p).waitFor();
    await p.setViewportSize({ width: 390, height: 844 });
    await p.locator('.bar .back').click();
    await p.waitForSelector('.results');
    assert.equal(await p.locator('input[type=search]').inputValue(), '3802c');
    assert.match(flat(await p.locator('.results .hit h2').first().innerText()), /§ 3802\(c\)/);
    /* The same words in another form find the same line: nothing is pinned. */
    await p.setViewportSize({ width: 1440, height: 900 });
    await first(p).locator('.line-main').click();
    await p.locator('input[type=search]').fill('75 3802(c)');
    await p.waitForTimeout(150);
    assert.equal(await pin(p).count(), 0);
    await close(p);
  });

  test('on the offer side the button and the question say so, and only the offer changes', async () => {
    const p = await open('desk');
    await seed(p, demo({ prs: null, charges: [charge('a1', 98)], offer: [charge('b1', 85)], side: 'offer' }));
    await dui(p, '2');
    await p.locator('input[type=search]').fill('2702a4');
    assert.equal(flat(await adds(p).innerText()), `Add ${DUI_NAME} to the offer`);
    await adds(p).click();
    assert.match(flat(await p.locator('.sheet').innerText()), /Each choice adds § 3802\(c\) DUI,.*, to the offer\./);
    await p.locator('.sheet .btn', { hasText: 'Use 2 for this charge only' }).click();
    await p.waitForTimeout(400);
    const c = await kept(p);
    assert.deepEqual(
      c.charges.map(x => x.spec.offense),
      [98],
    );
    assert.deepEqual(
      c.offer.map(x => [x.spec.offense, x.own]),
      [
        [85, null],
        [2031, '2'],
      ],
    );
    await close(p);
  });

  test('a score alone and an unlisted offense are pinned by their own names', async () => {
    const p = await open('desk');
    await p.locator('.rows .row, .group button', { hasText: 'Unlisted offense' }).first().click();
    await p
      .locator('.sheet button', { hasText: /^M-\u2060?1/ })
      .first()
      .click();
    await p.waitForSelector('.detail');
    await p.locator('input[type=search]').fill('2702a4');
    assert.match(flat(await adds(p).innerText()), /^Add Unlisted offense .*to As charged$/);
    await close(p);
  });

  /* ---- Court view ---- */
  test('Court view: Tab and Shift+Tab go around inside it, the line above it included, and Escape goes back one step at a time', async () => {
    for (const size of ['phone', 'ipad']) {
      const p = await open(size);
      await seed(p, demo({ side: 'charged' }));
      await tab(p, 'Case');
      const opener = p.locator('button', { hasText: 'Court view' }).first();
      await opener.focus();
      await p.keyboard.press('Enter');
      await p.waitForSelector('.court');
      const where = () =>
          p.evaluate(() => {
            const a = document.activeElement,
              d = document.querySelector('[role=dialog][aria-label="Court view"]');
            return {
              inside: !!d && d.contains(a) && !a.closest('[inert]'),
              words: a.getAttribute('aria-label') || a.innerText.slice(0, 40),
              tag: a.tagName,
            };
          }),
        go = async key => {
          await p.keyboard.press(key);
          return where();
        };
      /* Backwards from the first charge: the buttons over it, the Details of the line above, and around to the end of the page. */
      const back = [];
      for (let i = 0; i < 40; i++) {
        const w = await go('Shift+Tab');
        assert.ok(w.inside, `${size}: Shift+Tab ${i + 1} left Court view for ${w.tag} “${w.words}”`);
        back.push(w.words);
      }
      const names = back.join(' | ');
      assert.match(names, /Close court view \| Report an issue \| (?:About.*? \| )?Details/, size + ': ' + names);
      for (let i = 0; i < 40; i++) {
        const w = await go('Tab');
        assert.ok(w.inside, `${size}: Tab ${i + 1} left Court view for ${w.tag} “${w.words}”`);
      }
      /* Details opens over Court view. Escape closes that, then Court view, and the focus follows. */
      await p.locator('.ages .link').focus();
      await p.keyboard.press('Enter');
      await p.locator('.sheet').waitFor();
      await p.keyboard.press('Escape');
      await p.locator('.sheet').waitFor({ state: 'detached' });
      assert.equal(await p.locator('.court').count(), 1, size + ': one Escape closes one thing');
      assert.equal((await where()).words, 'Details', size);
      await p.keyboard.press('Escape');
      await p.locator('.court').waitFor({ state: 'detached' });
      assert.match((await p.evaluate(() => document.activeElement.innerText)) || '', /Court view/, size);
      await close(p);
    }
  });
};
