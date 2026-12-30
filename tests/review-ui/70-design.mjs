/* The first ten fixes from the two design reviews of December 29, 2026: nothing that was entered goes away without a word, no deadline closes before it is met, and no figure stands for something else. */
import { charge, demo, discard, kept, RETAIL, seed } from './kit.mjs';

export default ({ test, open, tab, court, close, assert, WEB, eng }) => {
  const flat = t =>
      t
        .replace(/[\u200b\u2060]/g, '')
        .replace(/[\u00a0\s]+/g, ' ')
        .trim(),
    say = async (p, s) => flat(await p.locator(s).first().innerText()),
    gone = p => p.waitForSelector('.sheet', { state: 'detached' }),
    stored = async p => {
      await p.waitForTimeout(400); // the case is written a quarter of a second after the last change
      return kept(p);
    };

  /* ---- 1. unsaved entries ---- */
  const SIMPLE = 85, // 18 Pa.C.S. § 2701(a)(1), simple assault, M-2
    INDECENT = 286, // § 3126(a)(1), indecent assault, M-2
    /* Pennsylvania clock time, so many hours from now. */
    hours = n => {
      const x = Object.fromEntries(
        new Intl.DateTimeFormat('en-CA', {
          timeZone: 'America/New_York',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          hourCycle: 'h23',
        })
          .formatToParts(Date.now() + n * 36e5)
          .map(y => [y.type, y.value]),
      );
      return `${x.year}-${x.month}-${x.day}T${x.hour}:${x.minute}`;
    },
    arrest = (at, more) => ({ id: 'e1', kind: 'arrest', at, ...more }),
    /* Paid work with children, and a charge that brings the 72-hour notice. */
    worker = (events, more = {}) => ({
      charges: [charge('c1', INDECENT)],
      profile: { children: true, childRole: ['employee'] },
      /* The question about a child-care center is settled, so that the notice stands alone. */
      risks: {
        paper: '',
        carry: '',
        notice: '',
        county: '',
        custody: {},
        orders: [],
        contempts: [],
        victim: {},
        done: { 'childcare-entry': hours(-1) },
        proof: { 'childcare-entry': 'yes' },
      },
      events,
      ...more,
    }),
    /* A final order that sets 24 hours to turn guns in. */
    ORDERED = '.first [data-id=duty-order-surrender]',
    ordered = () => ({
      profile: { gun: true, family: true, order: true, noncitizen: false, children: false },
      risks: {
        paper: 'information',
        carry: 'yes',
        notice: '',
        county: '',
        custody: {},
        contempts: [],
        victim: {},
        done: {},
        proof: {},
        orders: [
          {
            id: 'o1',
            kind: 'final',
            county: 'Berks',
            entered: hours(-3),
            served: hours(-1),
            until: hours(9000).slice(0, 10),
            surrender: 'yes',
            hearing: 'yes',
            partner: 'yes',
            restrains: 'yes',
            threat: 'yes',
          },
        ],
      },
    }),
    pick = (p, id, a) => p.locator(`.sheet [data-id=ask-${id}]`).getByRole('radio', { name: a, exact: true }).click(),
    /* Each sheet that takes entries: how it opens, one entry, and what its own button says. */
    SHEETS = {
      'About the defendant': [p => p.locator('[data-id=about]').click(), p => pick(p, 'gun', 'Yes'), 'Save 1 answer'],
      'Dates and earlier convictions': [
        p => p.locator('[data-id=history]').click(),
        p => p.locator('.sheet input[type=date]').first().fill('2026-03-01'),
        'Save',
      ],
      'Plea hearing and agreement': [
        p => p.locator('[data-id=plea-facts]').click(),
        /* The browser hands over what is typed only when the field is left. */
        async p => {
          await p.locator('.sheet textarea').focus();
          await p.keyboard.type('A made-up term');
        },
        'Save',
      ],
      'How did charge 2 end?': [
        p => p.locator('.line .state').nth(1).click(),
        p =>
          p
            .locator('.sheet')
            .getByRole('radio', { name: /Withdrawn/ })
            .click(),
        'Save',
      ],
      'Prior record score': [
        p => p.locator('.case .rests .link', { hasText: 'Work it out' }).click(),
        p => p.getByRole('button', { name: 'One more, Group 2' }).click(),
        'Use this score',
      ],
    },
    asks = p => p.waitForSelector('.sheet [role=alertdialog]'),
    /* Discard and Save in the question answer nothing in its first half second. */
    ready = async p => {
      await asks(p);
      await p.waitForTimeout(500);
    },
    start = async (o = {}, size) => {
      const p = await open(size);
      await seed(p, demo({ prs: null, ...o }));
      await tab(p, 'Case');
      return p;
    };
  for (const [title, [enter, change, words]] of Object.entries(SHEETS))
    test(`design 1: ${title}: no way out drops an entry without asking`, async () => {
      const p = await start(),
        box = p.locator('.sheet [role=alertdialog]'),
        before = JSON.stringify({ ...(await stored(p)), updated: 0 });
      await enter(p);
      await p.waitForSelector('.sheet');
      assert.equal(await p.locator('.sheet').getAttribute('aria-label'), title);
      await change(p);
      for (const [name, leave] of [
        ['Escape', () => p.keyboard.press('Escape')],
        ['Cancel', () => p.locator('.sheet-acts .btn', { hasText: 'Cancel' }).click()],
        ['the cross', () => p.locator('.sheet .sheet-head [aria-label=Close]').click()],
        ['a tap beside it', () => p.locator('.scrim').click({ position: { x: 5, y: 5 } })],
        ['Back', () => p.evaluate(() => window.__closeSheet())],
      ]) {
        await leave();
        await asks(p);
        assert.match(
          flat(await box.innerText()),
          /^You have unsaved entries\. Discard leaves the case as it was\./,
          name,
        );
        assert.equal(await p.evaluate(() => document.activeElement.textContent), 'Stay', name);
        await box.getByRole('button', { name: 'Stay' }).click();
        await box.waitFor({ state: 'detached' });
        assert.equal(await p.locator('.sheet').count(), 1, name);
      }
      /* Escape answers the question with Stay. */
      await p.keyboard.press('Escape');
      await asks(p);
      await p.keyboard.press('Escape');
      await box.waitFor({ state: 'detached' });
      assert.equal(await p.locator('.sheet').count(), 1);
      /* Discard leaves the case as it was. */
      await p.keyboard.press('Escape');
      await ready(p);
      await box.getByRole('button', { name: 'Discard' }).click();
      await gone(p);
      assert.equal(JSON.stringify({ ...(await stored(p)), updated: 0 }), before);
      /* The button of the sheet stands in the question too, and does the same. */
      await enter(p);
      await p.waitForSelector('.sheet');
      await change(p);
      await p.keyboard.press('Escape');
      await ready(p);
      await box.getByRole('button', { name: words, exact: true }).click();
      await p.waitForFunction(() => !document.querySelector('.sheet [role=alertdialog]'));
      if (title === 'Prior record score') await p.locator('.sheet .btn', { hasText: 'Change' }).last().click();
      await gone(p);
      assert.notEqual(JSON.stringify({ ...(await stored(p)), updated: 0 }), before);
      await close(p);
    });
  test('design 1: a sheet with nothing entered, or with an answer that was taken back, closes at once', async () => {
    const p = await start();
    for (const [title, [enter]] of Object.entries(SHEETS)) {
      await enter(p);
      await p.waitForSelector('.sheet');
      await p.keyboard.press('Escape');
      await gone(p);
      assert.equal(await p.locator('.scrim').count(), 0, title);
    }
    await p.locator('[data-id=about]').click();
    await pick(p, 'gun', 'Yes');
    await pick(p, 'gun', 'Not known');
    await p.locator('.sheet .btn', { hasText: 'Cancel' }).click();
    await gone(p);
    await p.locator('.case .rests .link', { hasText: 'Work it out' }).click();
    await p.getByRole('button', { name: 'One more, Group 2' }).click();
    await p.getByRole('button', { name: 'One fewer, Group 2' }).click();
    await p.keyboard.press('Escape');
    await gone(p);
    await close(p);
  });
  test('design 1: a notice asks too, an event without a day does not, and a swipe down stays', async () => {
    const p = await start(worker([arrest(hours(-30))])),
      s = p.locator('.sheet'),
      enter = async () => {
        await p.locator('[data-id=duty-cps-notice]').click();
        await p.waitForSelector('.sheet');
      };
    await enter();
    await s.locator('select').last().selectOption({ index: 1 });
    await p.keyboard.press('Escape');
    await gone(p);
    await enter();
    await s.locator('input[type=date]').first().fill(hours(-54).slice(0, 10));
    await p.locator('.sheet-head').evaluate(h => {
      /* A desktop WebKit has touch events and no way to make a touch, so the points are put on a plain event. */
      const go = (type, y) => {
        const e = new Event(type, { bubbles: true, cancelable: true }),
          at = [{ identifier: 1, target: h, clientX: 100, clientY: y }];
        e.touches = type === 'touchend' ? [] : at;
        e.changedTouches = at;
        h.dispatchEvent(e);
      };
      go('touchstart', 200);
      go('touchmove', 330);
      go('touchend', 330);
    });
    await asks(p);
    assert.equal(await s.evaluate(e => e.style.transform), '');
    await s.getByRole('button', { name: 'Stay' }).click();
    assert.equal(await s.locator('input[type=date]').first().inputValue(), hours(-54).slice(0, 10));
    await close(p);
  });
  test('design 1: half a date counts as an entry, and Save in the question leads back to it', async () => {
    const p = await start();
    await p.locator('[data-id=history]').click();
    const day = p.locator('.sheet input[type=date]').first();
    await day.click();
    await p.keyboard.press('Home');
    await p.keyboard.type('02');
    /* This desktop WebKit does not say that half a day was typed. */
    const half = await day.evaluate(f => f.validity.badInput);
    await p.keyboard.press('Escape');
    if (half) {
      await ready(p);
      await p.locator('.sheet [role=alertdialog]').getByRole('button', { name: 'Save' }).click();
      await p.waitForTimeout(100);
      assert.equal(await p.locator('.sheet').count(), 1, 'not saved with half a date');
      assert.equal(await p.evaluate(() => document.activeElement.type), 'date');
    } else assert.equal(eng, 'webkit');
    await close(p);
  });
  test('design 1: two quick taps on Cancel save nothing and discard nothing', async () => {
    const p = await start();
    for (const [title, [enter, change]] of Object.entries(SHEETS)) {
      const before = JSON.stringify({ ...(await stored(p)), updated: 0 });
      await enter(p);
      await p.waitForSelector('.sheet');
      await change(p);
      const b = await p.locator('.sheet-acts .btn', { hasText: 'Cancel' }).boundingBox();
      for (const wait of [80, 250]) {
        await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
        await p.waitForTimeout(wait);
        await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
        await p.waitForTimeout(100);
        assert.equal(await p.locator('.sheet').count(), 1, `${title}, ${wait} ms`);
        assert.equal(JSON.stringify({ ...(await stored(p)), updated: 0 }), before, `${title}, ${wait} ms`);
        await p.locator('.sheet [role=alertdialog]').getByRole('button', { name: 'Stay' }).click();
      }
      await p.keyboard.press('Escape');
      await discard(p);
      assert.equal(JSON.stringify({ ...(await stored(p)), updated: 0 }), before, title);
    }
    await close(p);
  });
  test('design 1: “Change the facts behind this” and Save go back to half a day or half an hour', async () => {
    let p = await start(ordered());
    await p.locator(ORDERED).first().click();
    await p.waitForSelector('.sheet');
    const day = p.locator('.sheet input[type=date]').first();
    await day.fill(hours(0).slice(0, 10));
    await p.locator('.sheet .btn', { hasText: 'Save' }).click();
    await gone(p);
    const done = (await stored(p)).risks.done;
    if (!(await p.locator(ORDERED).count())) await p.locator('[data-id=done-due]').click();
    await p.locator('[data-id=duty-order-surrender]').first().click();
    await p.waitForSelector('.sheet');
    await day.click();
    await p.keyboard.press('Home');
    await p.keyboard.press('Delete');
    if (await day.evaluate(f => f.validity.badInput)) {
      await p.locator('.sheet .link', { hasText: /hange the facts behind this/ }).click();
      await p.waitForTimeout(400);
      assert.equal(await p.locator('.sheet input[type=date]').count(), 1, 'the sheet closed over half a date');
      assert.equal(await p.evaluate(() => document.activeElement.type), 'date');
      assert.deepEqual((await stored(p)).risks.done, done);
    }
    await close(p);
    p = await start(worker([arrest(hours(-30).slice(0, 10))]));
    await p.locator('[data-id=duty-cps-notice]').first().click();
    await p.waitForSelector('.sheet');
    const hour = p.locator('.sheet input[type=time]').first();
    await hour.click();
    await p.keyboard.press('Home');
    await p.keyboard.type('10');
    if (await hour.evaluate(f => f.validity.badInput)) {
      await p.keyboard.press('Escape');
      await ready(p);
      await p.locator('.sheet [role=alertdialog]').getByRole('button', { name: 'Save' }).click();
      await p.waitForTimeout(100);
      assert.equal(await p.evaluate(() => document.activeElement.type), 'time');
      await p.keyboard.press('Shift+Tab');
      await p.waitForTimeout(100);
      assert.match(await say(p, '.sheet .when-odd'), /not a full hour, so no hour is entered/);
    }
    await close(p);
  });
  test('design 1: an answer that opened an empty record, or asked about proof, is no entry once it is taken back', async () => {
    const p = await start(ordered());
    await p.locator('[data-id=history]').click();
    const dui = p.locator('.sheet').getByRole('radiogroup', { name: /Any earlier DUI/ });
    await dui.getByRole('radio', { name: 'Yes', exact: true }).click();
    await p.keyboard.press('Escape');
    await asks(p);
    await p.keyboard.press('Escape');
    await dui.getByRole('radio', { name: 'Not known', exact: true }).click();
    await p.keyboard.press('Escape');
    await gone(p);
    await p.locator(ORDERED).first().click();
    await p.waitForSelector('.sheet');
    const day = p.locator('.sheet input[type=date]').first();
    await day.fill(hours(0).slice(0, 10));
    await p
      .locator('.sheet')
      .getByRole('radiogroup', { name: 'Is there proof of it?' })
      .getByRole('radio', { name: 'Yes', exact: true })
      .click();
    await day.fill('');
    await p.keyboard.press('Escape');
    await gone(p);
    await close(p);
  });
  test('design 1: on the smallest phone in large type every answer of the question can be reached', async () => {
    const p = await start();
    for (const [width, height] of [
      [320, 568],
      [844, 390],
    ]) {
      await p.setViewportSize({ width, height });
      await p.evaluate(() => document.documentElement.style.setProperty('font-size', '200%', 'important'));
      await p.locator('[data-id=about]').click();
      await pick(p, 'gun', 'Yes');
      await p.locator('.sheet .sheet-head [aria-label=Close]').click();
      await asks(p);
      for (const name of ['Discard', 'Stay', /^Save/]) {
        const b = p.locator('.sheet [role=alertdialog]').getByRole('button', { name });
        await b.focus();
        await b.scrollIntoViewIfNeeded();
        await p.waitForTimeout(100);
        const at = await b.evaluate(e => {
          const r = e.getBoundingClientRect();
          return { top: r.top, bottom: r.bottom, high: innerHeight };
        });
        assert.ok(at.top >= 0 && at.bottom <= at.high + 1, `${width}x${height}, ${name}: ${JSON.stringify(at)}`);
      }
      await discard(p);
    }
    await close(p);
  });
  test('design 1: the browser asks before a reload takes unsaved entries away, and only then', async () => {
    const p = await start();
    let asked = 0;
    p.on('dialog', d => {
      asked++;
      d.type() === 'beforeunload' ? d.dismiss() : d.accept();
    });
    await p.locator('[data-id=about]').click();
    await pick(p, 'gun', 'Yes');
    await p.evaluate(() => location.reload()).catch(() => {});
    await p.waitForTimeout(500);
    assert.equal(asked, 1);
    assert.equal(await p.locator('.sheet').count(), 1);
    await pick(p, 'gun', 'Not known');
    await p.reload();
    await p.waitForSelector('.tabs');
    assert.equal(asked, 1);
    await close(p);
  });
  if (WEB)
    test('design 1: the browser’s own Back asks once, and Stay keeps the way back', async () => {
      const p = await start();
      await p.locator('[data-id=about]').click();
      await pick(p, 'gun', 'Yes');
      for (let i = 0; i < 2; i++) {
        await p.goBack();
        await asks(p);
        await p.locator('.sheet [role=alertdialog]').getByRole('button', { name: 'Stay' }).click();
        await p.waitForTimeout(100);
        assert.equal(await p.locator('.sheet').count(), 1);
      }
      await close(p);
    });
  test('design 1: “Save, and change the facts behind this” saves and asks nothing', async () => {
    const p = await start(ordered());
    await p.locator(ORDERED).first().click();
    await p.waitForSelector('.sheet');
    await p.locator('.sheet input[type=date]').first().fill(hours(0).slice(0, 10));
    await p.locator('.sheet .link', { hasText: 'Save, and change the facts' }).click();
    await p.waitForFunction(() =>
      /About the defendant/.test(document.querySelector('.sheet')?.getAttribute('aria-label')),
    );
    assert.notDeepEqual((await stored(p)).risks.done, {});
    await close(p);
  });

  /* ---- 2, 3 and 10. scores ---- */
  const DUI2 = '3802(c) second',
    look = async (p, q, n = 0) => {
      await tab(p, 'Charges');
      if (await p.locator('.detail').count()) await p.keyboard.press('Escape');
      await p.waitForSelector('.detail', { state: 'detached' });
      await p.fill('input[type=search]', q);
      await p.waitForTimeout(400);
      await p.locator('.results .line-main').nth(n).click();
      await p.waitForSelector('.detail');
    };
  test('design 2: a DUI that was looked up brings both of its scores into the case', async () => {
    const p = await open();
    await look(p, DUI2);
    const cite = await say(p, '.detail .where');
    assert.match(cite, /3802\(c\)/);
    await p.locator('.detail .link', { hasText: 'Work it out' }).click();
    await p.getByRole('button', { name: 'One more, Group 1' }).click();
    await p.getByRole('button', { name: 'One more, DUI convictions in group 1' }).click();
    await p.locator('.sheet .btn', { hasText: 'Use this score' }).click();
    await gone(p);
    assert.equal(await say(p, '.detail .prs [aria-checked=true] .n'), '0');
    /* Opened again, the sheet still has what was entered. */
    await p.locator('.detail .link', { hasText: 'Work it out' }).click();
    assert.equal(await say(p, '.sheet .answer strong'), '1');
    await p.keyboard.press('Escape');
    await gone(p);
    await p.locator('.detail .act', { hasText: 'Add to case' }).click();
    await p.waitForSelector('.sheet');
    const t = await say(p, '.sheet');
    assert.match(t, /The convictions you entered give a score of 1, and 0 on a DUI charge/);
    assert.match(t, /Use 1 for the case, 0 on this DUI/);
    assert.doesNotMatch(t, /Use 0 for the case/);
    await p.locator('.sheet .btn', { hasText: 'Use 1 for the case' }).click();
    await gone(p);
    const c = await stored(p);
    assert.deepEqual(
      [c.prs, c.prsBasis, c.counts.pog1, c.counts.dui1, c.charges[0].own, c.charges[0].ownBy],
      ['1', 'worked', 1, 1, '0', 'worked'],
    );
    /* The next charge has the score of the case. */
    await look(p, '2701(a)(1)');
    assert.equal(await say(p, '.detail .prs [aria-checked=true] .n'), '1');
    await close(p);
  });
  test('design 2: both scores go with the next charge that is looked up, each to its own kind', async () => {
    const p = await open();
    await look(p, DUI2);
    await p.locator('.detail .link', { hasText: 'Work it out' }).click();
    await p.getByRole('button', { name: 'One more, Group 1' }).click();
    await p.getByRole('button', { name: 'One more, DUI convictions in group 1' }).click();
    await p.locator('.sheet .btn', { hasText: 'Use this score' }).click();
    await gone(p);
    await look(p, '2701(a)(1)');
    assert.equal(await say(p, '.detail .prs .carried .n'), '1');
    /* The last charge was looked at with 0, so that is not where this 1 comes from. */
    assert.equal(
      await say(p, '.detail .foot.warn'),
      'Score 1 comes from the convictions you entered at an earlier lookup. Check it for this one.',
    );
    assert.match(
      await p.locator('.detail .prs .carried').getAttribute('aria-label'),
      /From the convictions entered at an earlier lookup, not chosen here$/,
    );
    await p.locator('.detail .act', { hasText: 'Add to case' }).click();
    await p.locator('.sheet .btn', { hasText: 'Use 1 for the case' }).click();
    await gone(p);
    const c = await stored(p);
    assert.deepEqual([c.prs, c.prsBasis, c.counts.dui1], ['1', 'worked', 1]);
    await close(p);
  });
  test('design 2: a score tapped on a DUI is not carried to another kind of charge', async () => {
    const p = await open();
    await look(p, DUI2);
    await p.locator('.detail .prs button').nth(0).click();
    await look(p, '2701(a)(1)');
    assert.equal(await p.locator('.detail .prs :is([aria-checked=true], .carried)').count(), 0);
    await look(p, DUI2);
    assert.equal(await say(p, '.detail .prs .carried .n'), '0');
    await close(p);
  });
  test('design 3: “Work it out” says which score is in use, and has no result before something is entered', async () => {
    const p = await start({ prs: '2', charges: [charge('a1', 595)] });
    const enter = async () => {
      if (!(await p.locator('.case .rests .link').count())) await p.locator('[data-id=case-score]').click();
      await p.locator('.case .rests .link', { hasText: 'Work it out' }).click();
      await p.waitForSelector('.sheet');
    };
    await enter();
    assert.equal(await say(p, '.sheet .in-use'), 'The case uses 2, assumed. No earlier convictions are entered here.');
    assert.equal(await p.locator('.sheet .answer').count(), 0);
    await p.locator('.sheet .btn', { hasText: 'No earlier convictions: use 0' }).click();
    await gone(p);
    let c = await stored(p);
    assert.deepEqual(
      [c.prs, c.prsBasis],
      ['0', ''],
      'nobody entered a conviction, so the score is not worked out from any',
    );
    assert.match(await say(p, '[data-id=case-score]'), /0, assumed/);
    /* With one charge no window with the changes came before it, so Undo stands ready. */
    await p
      .locator('.toast', { hasText: 'Score 0 now applies to 1 charge' })
      .getByRole('button', { name: 'Undo' })
      .click();
    c = await stored(p);
    assert.deepEqual([c.prs, c.prsBasis], ['2', '']);
    await enter();
    await p.getByRole('button', { name: 'One more, Group 2' }).click();
    assert.equal(await say(p, '.sheet .in-use'), 'The case uses 2, assumed.');
    assert.equal(await say(p, '.sheet .answer strong'), '2');
    await p.locator('.sheet .btn', { hasText: 'Use this score' }).click();
    await gone(p);
    c = await stored(p);
    assert.deepEqual([c.prs, c.prsBasis], ['2', 'worked']);
    await close(p);
  });
  test('design 3: a 0 that was checked against the record stays checked', async () => {
    const p = await start({ prs: '0', prsBasis: 'record', charges: [charge('a1', 595)] });
    await p.locator('[data-id=case-score]').click();
    await p.locator('.case .rests .link', { hasText: 'Work it out' }).click();
    assert.match(await say(p, '.sheet .in-use'), /^The case uses 0, checked against the record\./);
    await p.locator('.sheet .btn', { hasText: 'use 0' }).click();
    await gone(p);
    const c = await stored(p);
    assert.deepEqual([c.prs, c.prsBasis], ['0', 'record']);
    await close(p);
  });
  /* ---- 4 and 5. the 72-hour notice ---- */
  const NOTICE = '[data-id=duty-cps-notice]',
    AGAIN = '[data-id=again]',
    sure = async p => {
      for (const q of [/^Did it go to/, /^Was it in writing/, /^Is there proof/])
        await p
          .locator('.sheet')
          .getByRole('radiogroup', { name: q })
          .getByRole('radio', { name: 'Yes', exact: true })
          .click();
      await p.locator('.sheet .btn', { hasText: 'Save' }).click();
      await gone(p);
    };
  for (const [when, at] of [
    ['late', -2],
    ['in time', -140],
  ])
    test(`design 4: a notice that was given ${when} stays an open task until it is shown who received it and how`, async () => {
      const p = await start(
        worker([arrest(hours(-150), { given: { 'cps-notice': hours(at) } })], { updated: Date.now() }),
      );
      assert.match(await say(p, NOTICE), /Not confirmed/);
      await court(p);
      assert.match(await say(p, '.court'), /A notice still has to be checked\./);
      await p.locator('.court [aria-label="Close court view"]').click();
      await p.waitForSelector('.court', { state: 'detached' });
      await p.locator(NOTICE).click();
      await p.waitForSelector('.sheet');
      await sure(p);
      /* Now it is done, and the row for the next one stays. */
      assert.equal(await p.locator('.first ' + NOTICE).count(), 0);
      await p.locator('[data-id=done-due]').click();
      assert.match(await say(p, NOTICE), when === 'late' ? /Given late/ : /Given/);
      assert.match(
        await say(p, AGAIN),
        /^Another 72 hours after a plea or verdict .*A plea or verdict (starts|can start) another 72 hours for the .*notice\. Enter its day here when it happens\.$/,
      );
      await court(p);
      assert.match(await say(p, '.court'), /A plea or verdict starts a time limit\./);
      await close(p);
    });
  test('design 5: the next 72 hours stand on Case from the start, and go once the plea is entered', async () => {
    const p = await start(worker([]));
    assert.equal(await p.locator(AGAIN).count(), 1);
    await p.locator(AGAIN).click();
    await p.waitForSelector('.sheet');
    await p.locator('.sheet select').last().selectOption('conviction');
    const part = p.locator('.sheet section', { hasText: /plea|convict/i }).last();
    await part.locator('input[type=date]').first().fill(hours(-20).slice(0, 10));
    await p.locator('.sheet .btn', { hasText: 'Save' }).click();
    await gone(p);
    assert.equal(await p.locator(AGAIN).count(), 0);
    assert.ok((await p.locator(NOTICE).count()) > 0);
    await close(p);
  });
  test('design 5: without work with children nothing is said about it', async () => {
    const p = await start({ charges: [charge('c1', INDECENT)] });
    assert.equal(await p.locator(AGAIN).count(), 0);
    await close(p);
  });

  /* ---- 8. a weapon without a source ---- */
  const armed = basis =>
    start({
      prs: '2',
      prsBasis: 'record',
      charges: [charge('c1', SIMPLE, { dw: 'used', ...(basis && { dwBasis: basis }) })],
    });
  test('design 8: a weapon that nobody has a source for is marked, with the range without it', async () => {
    const p = await armed();
    const row = '.line[data-id=c1], .line-main[data-id=c1]';
    assert.match(
      await say(p, row),
      /7 to 10 months.*Deadly weapon used, \+3, if established.*Without the weapon: 2 to 5 months or RC/,
    );
    assert.match(
      await p.locator('.line-main[data-id=c1]').getAttribute('aria-label'),
      /if established.*Without the weapon: 2 to 5 months/,
    );
    assert.match(await say(p, '.case'), /the source for the weapon/);
    await p.locator('.line-main[data-id=c1]').click();
    await p.waitForSelector('.detail');
    const NOTE = 'Deadly weapon used, +3, if established. Without the weapon: 2 to 5 months or RC.';
    assert.equal(await say(p, '.detail .range .applied'), NOTE);
    assert.equal(await p.locator('.detail .applied').count(), 1);
    /* It stands right under the number. */
    const [a, b] = await p.evaluate(() =>
      ['.detail .range .lead', '.detail .range .applied'].map(q => document.querySelector(q).getBoundingClientRect()),
    );
    assert.ok(b.top - a.bottom < 24, `${b.top - a.bottom}`);
    await p.keyboard.press('Escape');
    await court(p);
    assert.equal(await say(p, '.court .giant .applied'), NOTE);
    await close(p);
  });
  test('design 8: with a source the words are the ones of a finding', async () => {
    for (const basis of ['admitted', 'agreed', 'found']) {
      const p = await armed(basis);
      const t = await say(p, '.line-main[data-id=c1]');
      assert.match(t, /Deadly weapon used, \+3/);
      assert.doesNotMatch(t, /if established|Without the weapon/);
      assert.doesNotMatch(await say(p, '.case'), /source for the weapon/);
      await close(p);
    }
  });

  /* ---- 9. the report to a licensing board ---- */
  test('design 9: the row of a state board leads with the 30 days, and a law license keeps its own rule', async () => {
    const p = await start({
      profile: { licensed: true, boards: ['nursing', 'barbers', 'job:attorney'] },
      charges: [charge('c1', RETAIL)],
    });
    const rows = (await p.locator('[data-part=mine] .row').allInnerTexts()).map(flat),
      of = name => rows.find(t => t.startsWith(name));
    for (const name of ['Nursing', 'Barbers'])
      assert.match(
        of(name),
        /Report a felony or misdemeanor conviction, plea or ARD to the board in writing within 30 days\./,
        rows.join(' | '),
      );
    assert.doesNotMatch(of('Law license'), /30 days/);
    assert.match(of('Law license'), /20 days/);
    await close(p);
  });

  const enterDui = async p => {
    await p.locator('.detail .link', { hasText: 'Work it out' }).click();
    await p.getByRole('button', { name: 'One more, Group 1' }).click();
    await p.getByRole('button', { name: 'One more, DUI convictions in group 1' }).click();
    await p.locator('.sheet .btn', { hasText: 'Use this score' }).click();
    await gone(p);
  };
  test('design 2: a tap that agrees with a score that was worked out keeps the convictions behind it', async () => {
    for (const [first, then, own] of [
      ['2701(a)(1)', DUI2, '0'], // carried from an assault to a DUI
      [DUI2, '2701(a)(1)', null], // and the other way round
      [DUI2, '', '0'], // tapped where it was worked out
    ]) {
      const p = await open(),
        where = `${first}, ${then}`;
      await look(p, first);
      await enterDui(p);
      if (then) await look(p, then);
      await p.locator(`.detail .prs ${then ? '.carried' : '[aria-checked=true]'}`).click();
      await p.locator('.detail .act', { hasText: 'Add to case' }).click();
      await p.waitForSelector('.sheet');
      await p.locator('.sheet .btn', { hasText: 'Use 1 for the case' }).click();
      await gone(p);
      const c = await stored(p);
      assert.deepEqual([c.prs, c.prsBasis, c.counts.dui1, c.charges[0].own], ['1', 'worked', 1, own], where);
      await close(p);
    }
  });
  test('design 3: the message after “Work it out” is true for a DUI, and goes when another score is tapped', async () => {
    let p = await start({ charges: [charge('c1', 595)] });
    const work = async () => {
      await p.locator('.case .rests .link', { hasText: 'Work it out' }).click();
      await p.getByRole('button', { name: 'One more, Group 1' }).click();
    };
    await work();
    await p.getByRole('button', { name: 'One more, DUI convictions in group 1' }).click();
    await p.locator('.sheet .btn', { hasText: 'Use this score' }).click();
    await gone(p);
    const c = await stored(p);
    if (c.charges[0].own === '0')
      assert.match(await say(p, '.toast'), /^The case score is 1 now, and the DUI charge has 0/);
    else assert.match(await say(p, '.toast'), /^Score 1 now applies to 1 charge/);
    await close(p);
    p = await start({ prs: '2', charges: [charge('c1', RETAIL)] });
    await p.locator('.line-main').first().click();
    await p.waitForSelector('.detail');
    await p.locator('.detail .link', { hasText: 'Work it out' }).click();
    await p.getByRole('button', { name: 'One more, Group 1' }).click();
    await p.locator('.sheet .btn', { hasText: 'Use this score' }).click();
    await gone(p);
    await p.waitForSelector('.toast');
    await p.locator('.detail .prs button').nth(3).click();
    await p.waitForTimeout(150);
    assert.equal(await p.locator('.toast button', { hasText: 'Undo' }).count(), 0);
    assert.equal((await stored(p)).prs, '3');
    assert.ok(!(await stored(p)).split);
    await close(p);
  });
  test('design 10: a score that was only tried goes with an erase', async () => {
    const p = await open();
    await look(p, '2702(a)(1)');
    await p.locator('.detail .prs button').nth(3).click();
    await tab(p, 'Guide');
    await p.getByRole('button', { name: /Privacy/ }).click();
    await p.locator('.sheet .btn', { hasText: 'Erase saved data' }).click();
    await p.locator('.sheet .btn.red').click();
    await p.waitForSelector('[data-erased=yes]');
    if (await p.locator('.sheet').count()) await p.keyboard.press('Escape');
    await gone(p);
    await look(p, 'burglary');
    assert.equal(await p.locator('.detail .prs :is([aria-checked=true], .carried)').count(), 0);
    await close(p);
  });
  test('design 10: a score that was only tried does not go into a new case', async () => {
    const p = await open();
    await look(p, '2702(a)(1)');
    await p.locator('.detail .prs button').nth(4).click();
    await look(p, 'burglary');
    /* It is marked, and not checked. */
    assert.equal(await p.locator('.detail .prs [aria-checked=true]').count(), 0);
    assert.equal(await say(p, '.detail .prs .carried .n'), '4');
    assert.match(await p.locator('.detail .prs .carried').getAttribute('aria-label'), /not chosen here$/);
    /* One tap on it chooses it. */
    await p.locator('.detail .prs .carried').click();
    assert.equal(await p.locator('.detail .prs [aria-checked=true]').count(), 1);
    assert.equal(await p.locator('.detail .foot.warn', { hasText: 'last charge you looked up' }).count(), 0);
    /* A new case, begun while the charge is still open on the other tab. */
    await seedless(p);
    await tab(p, 'Charges');
    assert.equal(await p.locator('.detail .prs :is([aria-checked=true], .carried)').count(), 0);
    await look(p, 'burglary');
    assert.equal(await p.locator('.detail .prs :is([aria-checked=true], .carried)').count(), 0);
    await close(p);
  });
  /* A new case from the Case tab: a name makes the open one worth keeping aside. */
  async function seedless(p) {
    await tab(p, 'Case');
    await p.locator('.case, main').first().waitFor();
    const more = p.getByRole('button', { name: /New case/ });
    await more.first().click();
  }
};
