/* Repair item 10 on the screen, the page of one charge and Court view: every result stands as one block with its own range, minimum, maximum and fine [C07], the scale waits behind its name [C02], the parts of a long page are one tap away and an edit says what it changed [C03]. */
import { demo, seed, kept, charge, weapon, AGG, DUI, RETAIL, THEFT, unfold } from './kit.mjs';
const flat = t =>
  t
    .replace(/[\u200b\u2060]/g, '')
    .replace(/[\u00a0\s]+/g, ' ')
    .trim();
export default ({ test, open, tab, find, court, close, assert }) => {
  const said = async (p, s) => flat(await p.locator(s).first().innerText()),
    charged = async (p, n = 0) => {
      await tab(p, 'Case');
      await p.locator('.line-main').nth(n).click();
      await p.waitForSelector('.detail');
    },
    /* The blocks of one answer as the eye reads them: the ordinary result first, then every other one. */
    blocks = (p, box) =>
      p.evaluate(box => {
        const root = document.querySelector(box),
          flat = e => {
            const c = e.cloneNode(true);
            c.querySelectorAll('.sr').forEach(x => x.remove());
            return c.textContent
              .replace(/[\u200b\u2060]/g, '')
              .replace(/[\u00a0\s]+/g, ' ')
              .trim();
          },
          top = e => e.getBoundingClientRect().top;
        return {
          figures: [...root.querySelectorAll('.figures > div')].map(d => [
            flat(d.querySelector('dt')),
            flat(d.querySelector('dd')),
          ]),
          others: [...root.querySelectorAll('.other-ranges > div')].map(d => [...d.children].map(flat)),
          order: top(root.querySelector('.figures')) < top(root.querySelector('.other-ranges')),
        };
      }, box);
  /* DUI, highest rate, second offense, at a prior record score of 1. 75 Pa.C.S. §§ 3803(b)(4), 3804(c)(2); with an earlier § 3802(h)(1) conviction §§ 3803(b)(4.1), 3804(c)(3) apply, F-3. */
  const ORDINARY = [
      ['Mandatory minimum', '90 days'],
      ['Maximum', '5 years'],
      ['Restrictive conditions (RC)', 'If eligible'],
      ['Fine', '$1,500 to $10,000'],
    ],
    OTHERS = [
      /* Corrected by hand on December 27, 2026, for accepted decision A04: both possible scores stand, each with its range, and neither is adopted. */
      [
        /* The case has no day of the offense. Changed by hand on December 30, 2026: a result that only the law of December 22, 2025 brings names that day, and the other result has the words that stand beside every figure without a day. */
        'With an earlier § 3802(h)(1) conviction (F-3, OGS 13 or 14, offense on or after December 22, 2025)',
        '16 to 22 months with OGS 13 or 20 to 26 months with OGS 14',
        'Mandatory minimum 1 year, or restrictive probation. Maximum 7 years. Fine $2,500 to $15,000.',
        'Guideline score needs confirmation. The two ranges illustrate different assumptions. Neither is an adopted score.',
      ],
      [
        'With earlier DUIs left out (PRS 0)',
        '3 to 6 months, or probation with restrictive conditions (RC), if eligible',
        'Mandatory minimum 90 days, or restrictive probation. Maximum 5 years. Fine $1,500 to $10,000.',
        'Assumes an offense on or after January 1, 2024.',
      ],
    ];

  test('C07 one block for each result: nobody has to pair a range with a minimum from another list', async () => {
    const p = await open();
    await seed(p, weapon({ side: 'offer' }));
    await charged(p);
    let b = await blocks(p, '.detail .hero');
    assert.deepEqual(b.figures, ORDINARY);
    assert.deepEqual(b.others, OTHERS);
    assert.ok(b.order, 'the ordinary figures stand with the ordinary range, before the other results');
    await p.locator('.detail .back').click();
    await court(p);
    b = await blocks(p, '.court .page:not([inert])');
    /* Here the maximum stands large under the range, and only there. */
    assert.equal(await said(p, '.court .giant .led + .led'), 'Ordinary maximum 5 years');
    assert.deepEqual(
      b.figures,
      ORDINARY.filter(([name]) => name !== 'Maximum'),
    );
    assert.deepEqual(b.others, OTHERS);
    assert.ok(b.order);
    await close(p);
  });

  test('C07 a result without a range of its own still stands beside the figure it would replace', async () => {
    const p = await open();
    /* Aggravated assault with no answer about earlier crimes of violence: the longer minimum has no other range. */
    await seed(p, demo({ charges: [charge('a1', AGG)] }));
    await charged(p);
    const t = await said(p, '.detail .figures');
    assert.match(t, /Mandatory minimum Depends on the facts/);
    assert.match(t, /Maximum 20 years, or 50 years or more under § 9714/);
    assert.equal(await p.locator('.detail .other-ranges').count(), 0);
    await close(p);
  });

  test('C07 Court view leads with the side, the score and what is open, and links to the urgent tasks', async () => {
    const p = await open();
    await seed(p, weapon({ side: 'offer' }));
    await tab(p, 'Case');
    await court(p);
    const where = (await p.locator('.court .page:not([inert]) .where > span').allInnerTexts()).map(flat);
    /* Changed by hand on December 29, 2026: a missing day of the offense is named here too, because the day decides which law applies. */
    assert.deepEqual(where, [
      '75 Pa.C.S. § 3802(c)',
      'M-1',
      'OGS 9',
      'PRS 1, assumed',
      'History open',
      'Offense date not entered',
    ]);
    assert.match(await said(p, '.court > header'), /Charge 2 \(1 of 2\) Offer/);
    const link = p.locator('.court > header').getByRole('button', { name: 'Urgent tasks' });
    assert.equal(await link.count(), 1);
    await link.click();
    await p.waitForSelector('.court', { state: 'detached' });
    await p.waitForSelector('.first');
    const y = await p
      .locator('.first h2')
      .first()
      .evaluate(e => e.getBoundingClientRect().top);
    assert.ok(y >= 0 && y < 500, 'Do first is in view: ' + y);
    await close(p);
  });

  for (const [size, big, name] of [
    ['phone', 200, '390 wide, type at 200%'],
    ['small', 0, '320 wide'],
  ])
    test('C07 Court view shows the answer without a scroll on a phone ' + name, async () => {
      const p = await open(size, big ? { big } : {});
      await seed(p, weapon({ side: 'offer' }));
      if (big)
        await p.evaluate(n => document.documentElement.style.setProperty('font-size', n + '%', 'important'), big);
      await tab(p, 'Case');
      await court(p);
      await p.waitForTimeout(200);
      const at = await p.evaluate(() => {
        const r = s => document.querySelector(s).getBoundingClientRect(),
          n = r('.court .page:not([inert]) .giant strong');
        return {
          number: [Math.round(n.top), Math.round(n.bottom)],
          head: Math.round(r('.court > header').bottom),
          next: Math.round(r('.court [aria-label=Next]').bottom),
          high: innerHeight,
        };
      });
      assert.ok(at.number[1] <= at.high, 'the range ends inside the window: ' + JSON.stringify(at));
      assert.ok(at.next <= at.high / 2, 'the next charge can be reached: ' + JSON.stringify(at));
      assert.ok(at.head <= at.high * 0.42, 'the head leaves room for the answer: ' + JSON.stringify(at));
      await close(p);
    });

  test('C02 the scale waits behind its name, and says that half of the maximum is a limit and not a prediction', async () => {
    const p = await open();
    await seed(p, demo({ prs: '0', charges: [charge('a1', THEFT)] }));
    await charged(p);
    const hero = await said(p, '.detail .hero');
    assert.match(hero, /1–4 months/);
    assert.doesNotMatch(hero, /42 months|highest minimum/);
    assert.equal(await p.locator('.detail .expo').count(), 0);
    /* It stands with the comparison of the five scores since December 28, 2026. */
    await unfold(p, 'scores');
    const fold = p.locator('.detail').getByRole('button', { name: 'How minimum and maximum terms relate' });
    assert.equal(await fold.getAttribute('aria-expanded'), 'false');
    await fold.click();
    const open_ = await said(p, '.detail [data-part=scores]');
    assert.match(open_, /42 months highest minimum 7 years maximum/);
    assert.match(
      open_,
      /For an ordinary 7-year maximum imposed, half is 42 months\. A shorter maximum changes that limit\. 42 Pa\.C\.S\. § 9756\(b\)\(1\)/,
    );
    /* The same in Court view. */
    await p.locator('.detail .back').click();
    await court(p);
    const page = '.court .page:not([inert])';
    assert.equal(await p.locator(page + ' .expo').count(), 0);
    await p.locator(page).getByRole('button', { name: 'How minimum and maximum terms relate' }).click();
    assert.match(await said(p, page), /For an ordinary 7-year maximum imposed, half is 42 months\./);
    await close(p);
  });

  test('C03 the parts of a long page are one tap below the answer', async () => {
    const p = await open();
    await seed(p, weapon());
    await charged(p);
    /* Until December 28, 2026 three chips led down a long page. Now each part is a row under the answer that names it, says in a few words what is in it, and opens in place. */
    const folds = p.locator('.detail .pieces .fold-h > .fold'),
      names = async () => (await folds.locator('b').allInnerTexts()).map(flat);
    assert.deepEqual(await names(), [
      'Facts that change the score',
      'Facts that decide the law',
      'Compare all five scores',
      'If convicted',
      'Calculation and authorities',
      'Other lines for 18 Pa.C.S. § 2702(a)(1)',
    ]);
    const y = l => l.evaluate(e => e.getBoundingClientRect().top);
    assert.ok((await y(p.locator('.detail .big'))) < (await y(folds.first())), 'they stand under the answer');
    /* All of them together take less than one screen. */
    const last = await folds.last().evaluate(e => e.getBoundingClientRect().bottom);
    assert.ok(last - (await y(folds.first())) < 844 - 84, 'the rows are longer than a screen');
    for (const [name, inside] of [
      ['Facts that change the score', /Deadly weapon/],
      ['If convicted', /Firearms/],
      ['Calculation and authorities', /Statutes behind the figures/],
    ]) {
      const fold = p.locator('.detail').getByRole('button', { name: new RegExp('^' + name) });
      assert.equal(await fold.getAttribute('aria-expanded'), 'false', name);
      await fold.focus();
      const at = await y(fold);
      await p.keyboard.press('Enter');
      await p.waitForTimeout(150);
      assert.equal(await fold.getAttribute('aria-expanded'), 'true', name);
      assert.ok(await fold.evaluate(e => e === document.activeElement), name + ' keeps the focus');
      assert.ok(Math.abs((await y(fold)) - at) < 1.5, name + ' stays where it was pressed');
      assert.match(flat(await fold.locator('xpath=ancestor::section[1]').innerText()), inside);
      await p.keyboard.press('Enter');
    }
    await close(p);
  });

  test('C03 an edit says in one line what it changed, the line stays in view, and Undo takes it back', async () => {
    const p = await open();
    await seed(p, demo({ prs: '0', charges: [charge('a1', AGG), charge('a2', RETAIL)] }));
    await charged(p);
    assert.equal(await p.locator('.detail .changed').count(), 0);
    await unfold(p, 'facts');
    await p.locator('.detail .weapon').getByRole('radio', { name: 'Used' }).click();
    await p.waitForTimeout(200);
    /* Changed by hand on December 30, 2026: the new range says what it assumes without a day of the offense. */
    assert.equal(
      await said(p, '.detail .changed'),
      'Deadly weapon: Used, if established OGS 18 → 21 PRS 0 36–48 → 54–66 months assumes an offense on or after January 1, 2024 Undo',
    );
    const seen = async () => {
      const r = await p.locator('.detail .changed').boundingBox();
      return r.y >= 0 && r.y + r.height <= 844 - 60;
    };
    assert.ok(await seen(), 'in view beside the control');
    await p.evaluate(() => scrollBy(0, 900));
    await p.waitForTimeout(100);
    assert.ok(await seen(), 'in view after a scroll');
    await p.locator('.detail .changed').getByRole('button', { name: 'Undo' }).click();
    assert.equal(await p.locator('.detail .changed').count(), 0);
    await p.waitForTimeout(400);
    assert.equal((await kept(p)).charges[0].facts.dw, 'none');
    assert.match(await said(p, '.detail .big'), /36–48/);
    /* Another charge does not show the line of this one. */
    await p.locator('.detail .weapon').getByRole('radio', { name: 'Possessed' }).click();
    assert.match(await said(p, '.detail .changed'), /Possessed/);
    await p.locator('.detail .back').click();
    await p.locator('.line-main').nth(1).click();
    await p.waitForSelector('.detail');
    assert.equal(await p.locator('.detail .changed').count(), 0);
    await close(p);
  });

  test('C03 the line comes and goes, and what was tapped keeps its place on the screen', async () => {
    for (const size of ['phone', 'small', 'land', 'ipad', 'ipadp']) {
      const p = await open(size),
        high = p.viewportSize().height;
      await seed(p, demo({ prs: '0', charges: [charge('a1', AGG), charge('a2', RETAIL)] }));
      await charged(p);
      await unfold(p, 'facts');
      const used = p.locator('.detail .weapon').getByRole('radio', { name: 'Used' }),
        y = async () => (await used.boundingBox()).y,
        /* With the mouse, because a click by name first scrolls the page as it sees fit. */
        press = async e => {
          const b = await e.boundingBox();
          await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
          await p.waitForTimeout(150);
        };
      for (const share of [0.45, 0.6]) {
        await used.evaluate((e, y) => {
          const page = e.closest('.pane') || document.scrollingElement;
          page.scrollTop += e.getBoundingClientRect().top - y;
        }, high * share);
        await p.waitForTimeout(80);
        const at = await y();
        await press(used);
        assert.equal(await p.locator('.detail .changed').count(), 1, `${size}, ${share}`);
        assert.ok(Math.abs((await y()) - at) < 1.5, `${size}: from ${at} to ${await y()}`);
        await press(p.locator('.detail .changed').getByRole('button', { name: 'Undo' }));
        assert.equal(await p.locator('.detail .changed').count(), 0);
        assert.ok(Math.abs((await y()) - at) < 1.5, `${size}, after Undo: from ${at} to ${await y()}`);
      }
      await close(p);
    }
  });

  test('C03 an answer that moves no score says which figure it moved, or that none did', async () => {
    const p = await open();
    await seed(p, demo({ prs: '0', charges: [charge('a1', DUI)] }));
    await charged(p);
    await unfold(p, 'law');
    /* A young passenger bars a program. It moves no figure of the line that is filed. 75 Pa.C.S. § 3807(a)(2)(iii). */
    await p
      .locator('.detail .law-facts')
      .getByLabel('Was there a young passenger?')
      .selectOption({ label: 'One was 13 or younger' });
    await p.waitForTimeout(200);
    assert.equal(
      await said(p, '.detail .changed'),
      'Was there a young passenger? One was 13 or younger No figure changed Undo',
    );
    await close(p);
  });

  test('C03 in large type on a phone the line keeps to the figure that moved, so that the page below it stays readable', async () => {
    const p = await open('phone', { big: 200 });
    await seed(p, demo({ prs: '0', charges: [charge('a1', AGG)] }));
    await charged(p);
    await unfold(p, 'facts');
    await p.locator('.detail .weapon').getByRole('radio', { name: 'Used' }).click();
    await p.waitForTimeout(300);
    assert.equal(await said(p, '.detail .changed'), '36–48 → 54–66 months Undo');
    /* The whole line is still there for a screen reader. */
    assert.equal(
      flat(await p.locator('.detail .changed').getAttribute('aria-label')),
      /* Changed by hand on December 30, 2026, for the same reason as above. */
      'What the last answer changed. Deadly weapon: Used, if established. Assumes an offense on or after January 1, 2024',
    );
    const line = await p.locator('.detail .changed').boundingBox(),
      used = await p.locator('.detail .weapon').getByRole('radio', { name: 'Used' }).boundingBox();
    assert.ok(line.height <= 844 * 0.2, `the line takes ${Math.round(line.height)} of 844 points`);
    assert.ok(used.y >= line.y + line.height - 1, 'the answer that was given stands below the line, not under it');
    await close(p);
  });

  test('C03 a charge that is only looked up has the same line, and the case does not change', async () => {
    const p = await open();
    await tab(p, 'Charges');
    await find(p, '2702(a)(1)');
    await p.locator('.results .line-main').first().click();
    await p.waitForSelector('.detail');
    await p.locator('.detail .prs button').first().click();
    await unfold(p, 'facts');
    await p.locator('.detail .weapon').getByRole('radio', { name: 'Used' }).click();
    assert.match(await said(p, '.detail .changed'), /OGS 18 → 21 PRS 0 36–48 → 54–66 months/);
    /* The line is about one answer. Another score moves the figures too, so the line goes and never credits the answer with both. */
    await p.locator('.detail .prs button').nth(2).click();
    assert.match(await said(p, '.detail .big'), /78–90/);
    assert.equal(await p.locator('.detail .changed').count(), 0);
    await p
      .locator('.detail .weapon')
      .getByRole('radio', { name: /^No(?!t)/ })
      .click();
    await p.locator('.detail .changed').getByRole('button', { name: 'Undo' }).click();
    assert.equal(
      await p.locator('.detail .weapon').getByRole('radio', { name: 'Used' }).getAttribute('aria-checked'),
      'true',
    );
    await close(p);
  });
};
