/* The page of a charge names what is still open about its range right under the range, with the way to the question, also before the charge is added. The way back from the last change of a score stays beside the row of scores. The matrix says which score the case uses and leads back to a charge.
   The figures: a second DUI at the highest rate has a gravity score of 9, 3 to 6 months at a prior record score of 0, 4 to 7 at 1 and 5 to 8 at 2. Aggravated assault, 18: 60 to 72 months at 2 and 72 to 84 at 3. 204 Pa. Code § 303a.14. */
import { AGG, DUI, RETAIL, THEFT, charge, demo, kept, openScore, seed } from './kit.mjs';

export default ({ test, open, tab, look, shut, close, assert }) => {
  const flat = t =>
      (t || '')
        .replace(/[\u200b\u2060]/g, '')
        .replace(/[\u00a0\s]+/g, ' ')
        .trim(),
    said = async one => flat(await one.innerText()),
    text = p => said(p.locator('.detail')),
    score = (p, n) => p.locator('.detail .prs button').nth(n).click(),
    lines = async p => (await p.locator('.detail .open-line').allInnerTexts()).map(flat),
    first = p => p.locator('[data-id=open-range]'),
    gone = p => p.waitForSelector('.sheet', { state: 'detached' }),
    ROW = [charge('a1', AGG), charge('a2', DUI), charge('a3', RETAIL)],
    /* The case with one score, on the page of one of its charges. */
    onCharge = async (c, n = 0, size, o) => {
      const p = await open(size, o);
      await seed(p, c);
      if (o?.big) await larger(p, o.big);
      await tab(p, 'Case');
      await p.locator('.line .line-main').nth(n).click();
      await p.waitForSelector('.detail');
      return p;
    },
    larger = (p, n) =>
      p.evaluate(n => document.documentElement.style.setProperty('font-size', n + '%', 'important'), n),
    yes = async p => {
      await p.locator('.sheet .btn', { hasText: /^Change (?:\d+ charges|this charge)/ }).click();
      await gone(p);
    },
    undo = p => p.locator('.score-undo'),
    /* From the page of a charge back to the whole case. */
    toCase = async p => {
      await p.locator('.bar button').first().click();
      await p.waitForSelector('.case .totals');
    },
    /* The question that has the focus, the answer that has it, and whether all of the question can be seen. */
    focus = p =>
      p.evaluate(() => {
        const q = document.activeElement.closest('[data-ask]'),
          r = q?.getBoundingClientRect(),
          head = Math.max(
            0,
            ...[...document.querySelectorAll('.bar, .sheet > header, .ages')].map(
              e => e.getBoundingClientRect().bottom,
            ),
          );
        return {
          ask: q?.dataset.ask,
          tag: document.activeElement.getAttribute('role') || document.activeElement.tagName,
          seen: !!r && r.top >= head - 1 && r.top < innerHeight / 2,
          at: r && [Math.round(r.top), Math.round(head), innerHeight],
        };
      }),
    /* The boxes of controls that a finger reaches, with the room that a link has beyond its words. */
    reach = (p, list) =>
      p.evaluate(
        list =>
          list.map(s => {
            const e = document.querySelector(s),
              r = e.getBoundingClientRect(),
              a = getComputedStyle(e, '::after'),
              n = k => (a.content === 'none' || a.position !== 'absolute' ? 0 : -parseFloat(a[k]) || 0);
            return {
              s,
              top: r.top - n('top'),
              bottom: r.bottom + n('bottom'),
              left: r.left - n('left'),
              right: r.right + n('right'),
            };
          }),
        list,
      ),
    apart = (l, where) => {
      for (const x of l) assert.ok(x.bottom - x.top >= 43.5, `${where}: ${x.s} is ${x.bottom - x.top} high`);
      for (const x of l)
        for (const y of l)
          if (x !== y)
            assert.ok(
              x.bottom <= y.top + 0.6 || y.bottom <= x.top + 0.6 || x.right <= y.left + 0.6 || y.right <= x.left + 0.6,
              `${where}: ${x.s} and ${y.s} reach over each other: ${JSON.stringify([x, y])}`,
            );
    };

  /* ---- what is open about the range ---- */
  test('an open question about the range stands right under it, and its link leads to the question', async () => {
    const p = await open();
    await look(p, '3802(c) 2nd');
    /* Without a score there is no range, and so nothing that is open about it. */
    assert.deepEqual(await lines(p), []);
    await score(p, 1);
    assert.deepEqual(await lines(p), [
      'Still open: whether this score counts an earlier DUI conviction, and 1 more question. Answer',
      'Not answered: deadly weapon. The figures here are without it. Answer',
    ]);
    const [range, line, weapon, rule] = await p.evaluate(() =>
      ['.detail .big', '[data-id=open-range]', '[data-id=open-facts]', '.detail .hero .foot.warn'].map(
        s => document.querySelector(s).getBoundingClientRect().top,
      ),
    );
    assert.ok(range < line && line < weapon && weapon < rule, [range, line, weapon, rule].join());
    /* Two links with one word have two names. */
    assert.equal(
      await p
        .getByRole('button', { name: 'Answer: whether this score counts an earlier DUI conviction', exact: true })
        .count(),
      1,
    );
    assert.equal(await p.getByRole('button', { name: 'Answer: deadly weapon', exact: true }).count(), 1);
    await first(p).click();
    assert.deepEqual({ ...(await focus(p)), at: 0 }, { ask: 'outDui', tag: 'radio', seen: true, at: 0 });
    /* The answer goes to the other question, and that one stands in the window for earlier convictions. */
    await p.keyboard.press('ArrowRight');
    assert.deepEqual(await lines(p), [
      'Still open: whether the earlier conviction is under § 3802(h)(1). Answer',
      'Not answered: deadly weapon. The figures here are without it. Answer',
    ]);
    await first(p).focus();
    await p.keyboard.press('Enter');
    await p.waitForSelector('.sheet');
    assert.equal((await focus(p)).ask, 'dui');
    await p.keyboard.press('Escape');
    await gone(p);
    await p.locator('[data-id=open-facts]').click();
    assert.deepEqual({ ...(await focus(p)), at: 0 }, { ask: 'dw', tag: 'radio', seen: true, at: 0 });
    await close(p);
  });
  test('the link to an open question works with movement on, and the question is still there when it has stopped', async () => {
    const p = await open('small');
    await p.emulateMedia({ reducedMotion: 'no-preference' });
    await look(p, '3802(c) 2nd');
    await score(p, 1);
    await p.waitForTimeout(400);
    await first(p).click();
    await p.waitForTimeout(900);
    const at = await focus(p);
    assert.ok(at.ask === 'outDui' && at.seen, JSON.stringify(at));
    await close(p);
  });
  test('the range stays where it was on the smallest phone and in large type, and the links are large enough', async () => {
    for (const [size, big] of [
      ['small', 0],
      ['phone', 0],
      ['phone', 200],
      ['land', 0],
    ]) {
      const p = await open(size, { big }),
        where = `${size} ${big || 100}%`;
      await look(p, '3802(c) 2nd');
      await score(p, 1);
      await p.waitForTimeout(150);
      const {
        wide,
        big: range,
        tabs,
      } = await p.evaluate(() => ({
        wide: document.documentElement.scrollWidth - innerWidth,
        big: document.querySelector('.detail .big').getBoundingClientRect().bottom,
        tabs: document.querySelector('.tabs').getBoundingClientRect().top,
      }));
      assert.ok(wide <= 0, where);
      if (size !== 'land') assert.ok(range <= tabs, `${where}: the range ends at ${range}, the bar begins at ${tabs}`);
      apart(await reach(p, ['[data-id=open-range]', '[data-id=open-facts]']), where);
      await close(p);
    }
  });

  test('the link to an open question takes the focus to the answer that stands, and the arrows go on from there', async () => {
    const p = await open(),
      at = () =>
        p.evaluate(() => {
          const a = document.activeElement;
          return [a.closest('[data-ask]').dataset.ask, a.innerText.trim(), a.getAttribute('aria-checked')];
        });
    await look(p, '3802(c) 2nd');
    await score(p, 1);
    await first(p).focus();
    await p.keyboard.press('Enter');
    assert.deepEqual(await at(), ['outDui', 'Not known', 'true']);
    await p.keyboard.press('ArrowLeft');
    assert.deepEqual(await at(), ['outDui', 'No', 'true']);
    /* The same in the window for earlier convictions, from the totals of a case with this charge alone. */
    await seed(p, demo({ charges: [charge('a1', DUI)] }));
    await tab(p, 'Case');
    await p.locator('.totals .still-open .link').click();
    await p.waitForSelector('.sheet [data-ask=dui]');
    assert.deepEqual(await at(), ['dui', 'Not known', 'true']);
    await close(p);
  });
  test('in large type too the answer that takes the focus is in view', async () => {
    for (const size of ['small', 'land']) {
      const p = await open(size, { big: 200 }),
        seen = async (what, foot) => {
          const [top, bottom, from, to] = await p.evaluate(foot => {
            const r = document.activeElement.getBoundingClientRect(),
              box = s => document.querySelector(s).getBoundingClientRect();
            return [r.top, r.bottom, box(foot ? '.sheet-head' : '.bar').bottom, box(foot || '.tabs').top];
          }, foot);
          assert.ok(
            top >= from - 1 && bottom <= to + 1,
            `${size}, ${what}: ${[top, bottom, from, to].map(Math.round)}`,
          );
        };
      await look(p, '3802(c) 2nd');
      await score(p, 1);
      await first(p).click();
      assert.equal((await focus(p)).ask, 'outDui');
      await seen('the score');
      await p.locator('[data-id=open-facts]').click();
      assert.equal((await focus(p)).ask, 'dw');
      await seen('the weapon');
      await seed(p, demo({ charges: [charge('a1', DUI)] }));
      await larger(p, 200);
      await tab(p, 'Case');
      await p.locator('.totals .still-open .link').click();
      await p.waitForSelector('.sheet [data-ask=dui]');
      await seen('the sheet', '.sheet-acts');
      await close(p);
    }
  });

  /* ---- answers before the charge is added ---- */
  const answered = async (p, prs) => {
    await look(p, '3802(c) 2nd');
    await score(p, prs);
    await first(p).click();
    await p.locator('[data-ask=outDui]').getByRole('radio', { name: 'Yes', exact: true }).click();
    assert.doesNotMatch((await lines(p)).join(' '), /whether this score counts/);
  };
  test('an answer about a score that is only tried stays with that score', async () => {
    const p = await open();
    await answered(p, 1);
    assert.match(await text(p), /An answer about the score stays only with that score\./);
    await score(p, 2);
    assert.match((await lines(p))[0], /whether this score counts an earlier DUI conviction/);
    await score(p, 1);
    assert.doesNotMatch((await lines(p)).join(' '), /whether this score counts/);
    await close(p);
  });
  test('an answer about the score of one person does not go along to the case of another', async () => {
    const p = await open();
    await seed(p, demo({ prs: '1', charges: [charge('a1', AGG)] }));
    await answered(p, 1);
    await tab(p, 'Case');
    await p.locator('[aria-label="New case"]').click();
    await openScore(p);
    await p.locator('.case .prs button').nth(1).click();
    await tab(p, 'Charges');
    assert.match(await p.locator('.detail .prs [aria-checked=true]').innerText(), /1/);
    assert.match((await lines(p))[0], /whether this score counts an earlier DUI conviction/);
    await close(p);
  });
  test('an answer about the score goes into the case only with that score', async () => {
    for (const [words, prs, own, out] of [
      ['Use 1 for the case', '1', null, 'yes'],
      ['Use 1 for this charge only', null, '1', 'yes'],
      ['without a score', null, null, ''],
    ]) {
      const p = await open();
      await answered(p, 1);
      await p.locator('.act', { hasText: 'Add to case' }).click();
      await p.locator('.sheet .btn', { hasText: words }).click();
      await gone(p);
      await p.waitForTimeout(400);
      const c = await kept(p);
      assert.deepEqual([c.prs, c.charges[0].own ?? null, c.charges[0].facts.outDui || ''], [prs, own, out], words);
      await close(p);
    }
    /* The case has 2, and the charge was looked at with 1. */
    const p = await open();
    await seed(p, demo({ prs: '2', charges: [charge('a1', AGG)] }));
    await answered(p, 1);
    await p.locator('.act', { hasText: 'Add to case' }).click();
    await p.waitForTimeout(400);
    const c = await kept(p);
    assert.deepEqual([c.prs, c.charges[1].own ?? null, c.charges[1].facts.outDui || ''], ['2', null, '']);
    assert.match((await lines(p))[0], /whether this score counts an earlier DUI conviction/);
    await close(p);
  });
  test('earlier DUI matters can be entered before the charge is added, and they count on both pages', async () => {
    const p = await open();
    await look(p, '3802(c) 2nd');
    await score(p, 1);
    assert.match(await text(p), /With an earlier § 3802\(h\)\(1\) conviction/);
    await first(p).click();
    await p.locator('[data-ask=outDui]').getByRole('radio', { name: 'Yes', exact: true }).click();
    await first(p).click();
    const s = p.locator('.sheet'),
      box = s.locator('.group', { hasText: 'Earlier matter 1' }),
      day = (label, v) => box.locator('label', { hasText: label }).locator('input').fill(v);
    assert.match(await said(s), /For every charge in the case, and for the charge on the screen\./);
    await s
      .getByRole('radiogroup', { name: /Any earlier DUI conviction/ })
      .getByRole('radio', { name: 'Yes', exact: true })
      .click();
    await box.getByLabel('What was it?').selectOption({ index: 1 });
    await day('Day of that offense', '2021-01-05');
    await day('Day of conviction', '2021-04-14');
    await day('Day of sentence', '2021-04-14');
    await box
      .getByRole('radiogroup', { name: /Has someone seen the record/ })
      .getByRole('radio', { name: 'Yes', exact: true })
      .click();
    await s.getByRole('button', { name: 'Save' }).click();
    await gone(p);
    assert.deepEqual(await lines(p), ['Not answered: deadly weapon. The figures here are without it. Answer']);
    assert.doesNotMatch(await text(p), /With an earlier § 3802\(h\)\(1\) conviction/);
    /* The link that opened the window is gone, so the focus stands on the next one. */
    assert.equal(await p.evaluate(() => document.activeElement.dataset.id), 'open-facts');
    await p.locator('.act', { hasText: 'Add to case' }).click();
    await p.locator('.sheet .btn', { hasText: 'Use 1 for the case' }).click();
    await gone(p);
    assert.deepEqual(await lines(p), ['Not answered: deadly weapon. The figures here are without it. Answer']);
    assert.doesNotMatch(await text(p), /With an earlier § 3802\(h\)\(1\) conviction/);
    await close(p);
  });
  test('on the smallest phone too the answers of the first question about earlier matters are in view', async () => {
    const p = await open('small');
    await answered(p, 1);
    await first(p).click();
    await p.waitForSelector('.sheet');
    assert.equal((await focus(p)).ask, 'dui');
    const [row, answer, body] = await p.evaluate(() =>
      [
        document.activeElement.closest('.switch-row'),
        document.activeElement,
        document.querySelector('.sheet-body'),
      ].map(e => {
        const r = e.getBoundingClientRect();
        return [Math.round(r.top), Math.round(r.bottom)];
      }),
    );
    assert.ok(row[0] >= body[0] - 1 && answer[1] <= body[1] + 1, JSON.stringify({ row, answer, body }));
    await close(p);
  });
  test('a notice and a ruling about an earlier conviction wait until the charge is added', async () => {
    const p = await open();
    await look(p, '2702(a)(1)');
    await score(p, 1);
    await p.evaluate(() => scrollTo(0, 0));
    const row = p.locator('.detail [data-part=law] > .fold-h > .fold[aria-expanded=false]');
    if (await row.count()) await row.click();
    await p.locator('.detail .ask-row.to', { hasText: 'violence' }).first().click();
    const s = p.locator('.sheet');
    await s.waitFor();
    assert.equal((await focus(p)).ask, 'violent');
    assert.match(await said(s), /A notice or a ruling is entered after the charge is added\./);
    assert.equal(await s.locator('[role=radiogroup]', { hasText: 'given notice' }).count(), 0);
    await close(p);
  });
  test('the open fact that the totals name leads to its question on the page of the only charge', async () => {
    /* The question stands in the sheet for earlier convictions or in one of the two parts of the page. 314 is sexual extortion, 1944 a DUI with a refused test. */
    for (const [line, facts, ask] of [
      [DUI, {}, 'dui'],
      [THEFT, { dw: '' }, 'dw'],
      [314, {}, 'suicide'],
      [1944, {}, 'refusedTest'],
    ]) {
      const p = await open();
      await seed(p, demo({ charges: [charge('a1', line, facts)] }));
      await tab(p, 'Case');
      await p.locator('.totals .still-open .link').click();
      await p.waitForFunction(() => document.activeElement.closest('[data-ask]'));
      const at = await focus(p);
      assert.ok(at.ask === ask && at.seen, JSON.stringify([line, at]));
      await close(p);
    }
  });

  /* ---- the first score ---- */
  test('the first score of a case applies at once, from Case and from a charge, and the next one asks', async () => {
    const none = demo({
      prs: null,
      charges: [charge('a1', AGG), charge('a2', DUI, {}, { own: '1' }), charge('a3', RETAIL)],
      offer: [charge('b1', DUI), charge('b2', THEFT)],
    });
    for (const from of ['Case', 'charge']) {
      const p = await onCharge(none);
      if (from === 'Case') await toCase(p);
      const row = p.locator(from === 'Case' ? '.score-set .prs button' : '.detail .prs button');
      await row.nth(2).click();
      assert.equal(await p.locator('.sheet').count(), 0, from);
      assert.match(await said(p.locator('.toast')), /^Score 2 now applies to 4 charges/, from);
      await p.waitForTimeout(400);
      let c = await kept(p);
      assert.deepEqual([c.prs, ...c.charges.map(x => x.own ?? null)], ['2', null, '1', null], from);
      await row.nth(3).click();
      await p.waitForSelector('.sheet');
      assert.match(await said(p.locator('.sheet')), /Change the score to 3/, from);
      await p.keyboard.press('Escape');
      await gone(p);
      /* Back to a case without a score. */
      await undo(p).click();
      await p.waitForTimeout(400);
      c = await kept(p);
      assert.equal(c.prs, null, from);
      assert.equal(await undo(p).count(), 0, from);
      await close(p);
    }
  });

  test('without a score the arrow keys go along the row, and Enter chooses', async () => {
    const none = demo({ prs: null, charges: ROW });
    for (const where of ['.score-set', '.detail']) {
      const p = await onCharge(none),
        on = () => p.evaluate(() => document.activeElement.textContent.trim());
      if (where !== '.detail') await toCase(p);
      await p.locator(where + ' .prs [tabindex="0"]').focus();
      for (const [key, n] of [
        ['ArrowRight', '1'],
        ['ArrowRight', '2'],
        ['ArrowLeft', '1'],
        ['ArrowDown', '2'],
        ['ArrowRight', '3'],
      ]) {
        await p.keyboard.press(key);
        assert.equal(await on(), n, where);
      }
      assert.equal(await p.locator('.toast, .sheet').count(), 0, where);
      await p.waitForTimeout(400);
      assert.equal((await kept(p)).prs, null, where);
      await p.keyboard.press('Enter');
      await p.waitForTimeout(400);
      assert.equal((await kept(p)).prs, '3', where);
      assert.equal(await on(), '3', where);
      await close(p);
    }
  });
  test('a first score that comes in with a looked-up charge says how many charges have it, with an Undo that stays', async () => {
    const p = await open();
    await seed(
      p,
      demo({
        prs: null,
        charges: [charge('a1', AGG), charge('a2', RETAIL)],
        offer: [charge('b1', AGG), charge('b2', RETAIL)],
        side: 'offer',
      }),
    );
    await answered(p, 2);
    await p.locator('.act', { hasText: 'Add to offer' }).click();
    await p.locator('.sheet .btn', { hasText: 'Use 2 for the case' }).click();
    await gone(p);
    assert.match(
      await said(p.locator('.toast')),
      /^Added\. The case score is 2, assumed, and now applies to 5 charges on both sides Undo$/,
    );
    assert.equal(await undo(p).count(), 1);
    await p.locator('.toast').waitFor({ state: 'detached', timeout: 20000 });
    await undo(p).click();
    await p.waitForTimeout(400);
    const c = await kept(p);
    /* The charge stays, and the answer about the score went with the score. */
    assert.deepEqual([c.prs, c.offer.length, c.offer[2].facts.outDui || ''], [null, 3, '']);
    await close(p);
  });

  /* ---- the way back beside the row of scores ---- */
  test('after “Score separately” and “Use the case score” the focus stands on the score that is chosen', async () => {
    const p = await onCharge(demo({ prs: '2', charges: ROW }));
    for (const name of ['Score separately', 'Use the case score']) {
      await p.locator('.detail .hero').getByRole('button', { name }).focus();
      await p.keyboard.press('Enter');
      assert.deepEqual(
        await p.evaluate(() => {
          const a = document.activeElement,
            r = a.getBoundingClientRect(),
            edge = s => document.querySelector(s).getBoundingClientRect();
          return [
            a.textContent.trim(),
            a.getAttribute('aria-checked'),
            r.top >= edge('.bar').bottom && r.bottom <= edge('.tabs').top,
          ];
        }),
        ['2', 'true', true],
        name,
      );
    }
    await close(p);
  });
  test('the message about a score leaves the new range free, also on small phones', async () => {
    for (const [width, height] of [
      [320, 568],
      [360, 640],
      [390, 844],
    ]) {
      const p = await onCharge(demo({ prs: '1', charges: ROW }), 1, 'small'),
        at = `${width}x${height}`;
      await p.setViewportSize({ width, height });
      await score(p, 3);
      await p.locator('.sheet .btn', { hasText: 'Change only this charge' }).click();
      await gone(p);
      await p.waitForSelector('.toast');
      await p.waitForTimeout(500);
      const [box, range, chosen] = await p.evaluate(() =>
        ['.toast', '.detail .big', '.detail .prs [aria-checked=true]'].map(s => {
          const r = document.querySelector(s).getBoundingClientRect();
          return [r.top, r.bottom];
        }),
      );
      for (const r of [range, chosen])
        assert.ok(box[1] <= r[0] || r[1] <= box[0], `${at}: the message ${box} lies on ${r}`);
      assert.ok(range[0] >= 0 && range[1] <= height, at);
      await close(p);
    }
  });
  test('after an Undo the focus stands on the answer and on the score that are marked', async () => {
    const p = await onCharge(demo({ charges: [charge('a1', AGG, {}, { own: '2' }), charge('a2', RETAIL)] })),
      marked = () =>
        p.evaluate(() => {
          const a = document.activeElement;
          return [a.textContent.trim(), a.getAttribute('aria-checked')];
        }),
      dw = p.locator('.detail [data-ask=dw]');
    await p.locator('[data-id=open-facts]').click();
    const first = dw.locator('[role=radio][aria-checked=true]'),
      was = (await first.textContent()).trim();
    await first.focus();
    await p.keyboard.press('ArrowRight');
    const other = await marked();
    assert.equal(other[1], 'true');
    assert.notEqual(other[0], was);
    await p.locator('.detail').getByRole('button', { name: /^Undo/ }).first().focus();
    await p.keyboard.press('Enter');
    assert.deepEqual(await marked(), [was, 'true']);
    await p.locator('.detail .prs [aria-checked=true]').focus();
    await score(p, 3);
    await p.locator('.toast button', { hasText: 'Undo' }).focus();
    await p.keyboard.press('Enter');
    assert.deepEqual(await marked(), ['2', 'true']);
    await close(p);
  });
  test('without a case score no charge can take a score that nobody chose', async () => {
    const p = await onCharge(demo({ prs: null, charges: ROW })),
      alone = p.locator('.detail .hero').getByRole('button', { name: 'Score separately' });
    assert.equal(await alone.count(), 0);
    await score(p, 2);
    await alone.waitFor();
    await close(p);
  });
  test('the Undo of a score is still there when the message has gone, and brings back how the score was known', async () => {
    const p = await onCharge(demo({ prs: '2', prsBasis: 'record', charges: ROW }));
    assert.equal(await undo(p).count(), 0);
    await score(p, 3);
    await yes(p);
    assert.match(await text(p), /72–84/);
    await p.locator('.toast').waitFor({ state: 'detached', timeout: 20000 });
    assert.match(await said(undo(p)), /^Undo \(was 2\)/);
    /* The same way back stands on Case. */
    await toCase(p);
    await openScore(p);
    assert.equal(await undo(p).count(), 1);
    await undo(p).focus();
    await p.keyboard.press('Enter');
    assert.equal(await undo(p).count(), 0);
    assert.match(await p.evaluate(() => document.activeElement.textContent), /2/);
    assert.equal(await p.evaluate(() => document.activeElement.getAttribute('aria-checked')), 'true');
    await p.waitForTimeout(400);
    const c = await kept(p);
    assert.deepEqual([c.prs, c.prsBasis], ['2', 'record']);
    await close(p);
  });
  test('after “Work it out” too the Undo of the first score is in sight, and the focus is back on the link', async () => {
    const p = await open();
    await seed(p, demo({ prs: null, charges: ROW }));
    await tab(p, 'Case');
    const link = p.locator('.score-set .basis > .link').first();
    await link.click();
    await p.getByRole('button', { name: 'One more, Group 1' }).click();
    await p.locator('.sheet .btn', { hasText: 'Use this score' }).click();
    await gone(p);
    await p.locator('.toast').waitFor({ state: 'detached', timeout: 20000 });
    assert.ok(await undo(p).isVisible());
    assert.equal(flat(await p.evaluate(() => document.activeElement.textContent)), 'Work it out');
    await undo(p).click();
    await p.waitForTimeout(400);
    assert.equal((await kept(p)).prs, null);
    await close(p);
  });
  test('the name of the score keeps its lines together beside the Undo', async () => {
    for (const [size, width, big] of [
      ['phone', 390],
      ['phone', 360],
      ['phone', 390, 200],
    ]) {
      /* A charge with a score of its own says so beside the name. */
      const own = [charge('a1', AGG, {}, { own: '2' }), charge('a2', DUI)],
        p = await onCharge(demo({ prs: '1', charges: own }), 0, size, big ? { big } : {});
      await p.setViewportSize({ width, height: 844 });
      await score(p, 3);
      await undo(p).waitFor();
      const at = await p.evaluate(() => {
          const h = document.querySelector('.hero-prs h2'),
            r = document.createRange(),
            mid = x => (x.top + x.bottom) / 2;
          r.selectNodeContents(h);
          const tops = [...r.getClientRects()].filter(x => x.width > 1).map(mid),
            lines = tops.filter((y, i) => !i || y - tops[i - 1] > 4);
          return {
            size: parseFloat(getComputedStyle(h).fontSize),
            steps: lines.slice(1).map((y, i) => y - lines[i]),
            off: lines[0] - mid(document.querySelector('.hero-prs .link').getBoundingClientRect()),
          };
        }),
        name = `${width}, ${big || 100} percent: ${JSON.stringify(at)}`;
      assert.ok(at.steps.length > 0 && at.steps.every(y => y < at.size * 1.45), name);
      if (!big) assert.ok(Math.abs(at.off) < 3, name);
      await close(p);
    }
  });
  test('the Undo of a score goes with the next change, with its message and with a reload', async () => {
    const p = await onCharge(demo({ prs: '2', charges: [charge('a1', AGG)] }));
    await score(p, 3);
    assert.match(await said(undo(p)), /^Undo \(was 2\)/);
    await score(p, 4);
    assert.match(await said(undo(p)), /^Undo \(was 3\)/);
    /* A weapon is nothing about a score, and it stays after Undo. */
    await p.locator('[data-id=open-facts]').click();
    await p.locator('[data-ask=dw]').getByRole('radio', { name: 'Used' }).click();
    assert.equal(await undo(p).count(), 1);
    await undo(p).click();
    await p.waitForTimeout(400);
    let c = await kept(p);
    assert.deepEqual([c.prs, c.charges[0].facts.dw], ['3', 'used']);
    await score(p, 1);
    assert.equal(await undo(p).count(), 1);
    await p.waitForTimeout(400);
    await p.reload();
    await p.waitForSelector('.tabs');
    await tab(p, 'Case');
    await openScore(p);
    assert.equal(await undo(p).count(), 0);
    /* The Undo of the message and the one beside the scores are one and the same. */
    await seed(p, demo({ prs: '2', charges: ROW }));
    await tab(p, 'Case');
    await openScore(p);
    await p.locator('.score-set .prs button').nth(3).click();
    await yes(p);
    await p.locator('.toast button', { hasText: 'Undo' }).click();
    assert.equal(await undo(p).count(), 0);
    await close(p);
  });
  test('only a charge whose score the change moved has the Undo', async () => {
    const p = await onCharge(
      demo({ prs: '2', charges: [charge('a1', AGG), charge('a2', DUI, {}, { own: '1' }), charge('a3', RETAIL)] }),
    );
    await score(p, 3);
    await yes(p);
    assert.equal(await undo(p).count(), 1);
    await toCase(p);
    await p.locator('.line .line-main').nth(1).click();
    await p.waitForSelector('.detail');
    assert.equal(await undo(p).count(), 0);
    await close(p);
  });
  test('the Undo of a score, “Work it out” and the row of five leave each other their room, and the range stays in view', async () => {
    for (const [size, big] of [
      ['small', 0],
      ['phone', 0],
      ['phone', 200],
      ['ipadp', 0],
      ['land', 0],
    ]) {
      const p = await onCharge(demo({ prs: '2', charges: ROW }), 0, size, { big }),
        where = `${size} ${big || 100}%`,
        top = () => p.evaluate(() => document.querySelector('.detail .prs').getBoundingClientRect().top);
      await p.locator('.detail .prs button').nth(3).scrollIntoViewIfNeeded();
      /* Before the sheet opens: in a low window the line of the web version gives way to a sheet, and the page behind it moves up. */
      const before = await top();
      await score(p, 3);
      await p.waitForSelector('.sheet');
      await yes(p);
      await p.waitForTimeout(200);
      assert.ok(Math.abs((await top()) - before) < 60, `${where}: the row went from ${before} to ${await top()}`);
      assert.ok(
        await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        where + ' is wider than the screen',
      );
      const l = await reach(p, ['.detail .hero-prs .link', '.detail .score-undo', '.detail .prs button']);
      apart(l, where);
      /* Each word of the name of the row stays whole. */
      assert.equal(
        await p.evaluate(() => {
          const h = document.querySelector('.hero-prs h2');
          return h.scrollWidth - h.clientWidth;
        }),
        0,
        where,
      );
      if (size !== 'land' && !big)
        assert.ok(
          await p.evaluate(
            () =>
              document.querySelector('.detail .big').getBoundingClientRect().bottom <=
              document.querySelector('.tabs').getBoundingClientRect().top,
          ),
          where + ': the range is out of view',
        );
      /* On Case the two stand beside the list that says how the score is known. */
      await toCase(p);
      await openScore(p);
      apart(
        await reach(p, ['.score-set .basis > .link', '.score-set .score-undo', '.score-set .prs button']),
        where + ', Case',
      );
      await close(p);
    }
  });

  /* ---- the matrix ---- */
  test('another cell of the matrix says which score the case uses, and leads back to the charge', async () => {
    const c = demo({
        prs: '2',
        charges: [charge('a1', AGG), charge('a2', DUI, {}, { own: '0' }), charge('a3', RETAIL)],
      }),
      back = p => p.locator('.mx-back');
    for (const size of ['phone', 'small', 'desk']) {
      const p = await open(size);
      await seed(p, c);
      await tab(p, 'Matrix');
      assert.equal(await back(p).count(), 0, 'the cell of a charge needs no way back');
      await p.locator('[data-id="m13-0"]').click();
      await shut(p);
      assert.equal(await said(back(p)), 'The case uses PRS 2. Back to charge 1');
      /* In the row of a charge the way leads to that one, with the score it has. */
      await p.locator('[data-id="m9-3"]').click();
      await shut(p);
      assert.equal(await said(back(p)), 'The case uses PRS 2, and charge 2 has PRS 0. Back to charge 2');
      await tab(p, 'Guide');
      await tab(p, 'Matrix');
      await back(p).locator('.link').click();
      assert.equal(await back(p).count(), 0);
      const at = await p.evaluate(() => {
        const e = document.activeElement,
          r = e.getBoundingClientRect(),
          hit = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
        return [e.dataset.id, e.getAttribute('aria-current'), e.contains(hit) || (hit && hit.contains(e))];
      });
      assert.deepEqual([at[0], !!at[1], at[2]], ['m9-0', true, true], size);
      /* The charge chosen last is the one to go back to. */
      await p.locator('[data-id="m12-4"]').click();
      await shut(p);
      assert.equal(await said(back(p)), 'The case uses PRS 2, and charge 2 has PRS 0. Back to charge 2');
      await close(p);
    }
  });
  test('the matrix names no score that the case does not have, and gives no way to a charge that is not there', async () => {
    const p = await open(),
      other = async () => {
        await tab(p, 'Matrix');
        await p.locator('[data-id="m13-0"]').click();
        await shut(p);
        return p
          .locator('.mx-back')
          .count()
          .then(n => (n ? said(p.locator('.mx-back')) : ''));
      };
    assert.equal(await other(), '');
    await seed(p, demo({ prs: '2', charges: [] }));
    assert.equal(await other(), 'The case uses PRS 2.');
    await close(p);
  });
  test('the way back stays in reach with one score in view, and leaves the row of five its room', async () => {
    for (const size of ['small', 'phone']) {
      const p = await open(size);
      await seed(p, demo({ prs: '2', charges: ROW }));
      await tab(p, 'Matrix');
      await p.getByRole('radio', { name: 'One score' }).click();
      await p.locator('.mx-score .prs button').nth(4).click();
      await p.waitForTimeout(150);
      assert.match(await said(p.locator('.mx-back')), /^The case uses PRS 2\. Back to charge 1$/);
      apart(await reach(p, ['.mx-back .link', '.mx-score .prs button']), size);
      await close(p);
    }
  });
};
