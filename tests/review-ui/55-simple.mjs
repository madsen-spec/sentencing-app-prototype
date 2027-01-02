/* The simpler screens of December 28, 2026: each begins with what it is about, the answer and what to do next, and keeps the rest one tap away. The four sizes and the examples are those of the request: one charge, three charges, no score yet, a prior record that contradicts itself, two urgent notices, a long title, and an offer without one of the charges. The windows of a browser stand in for the devices. */
import { demo, seed, kept, charge, weapon, AGG, DUI, RETAIL, unfold, openScore, showAll } from './kit.mjs';
const ASSAULT = 85, // § 2701(a)(1), M-2, OGS 4
  THEFT2 = 596, // § 3929(a)(1), a second offense at under $150, M-2, OGS 3
  REAP = 123, // § 2705, M-2, OGS 4
  DEVICES = [
    [320, 640],
    [390, 844],
    [820, 1180],
    [1440, 900],
  ],
  flat = t =>
    t
      .replace(/[\u200b\u2060]/g, '')
      .replace(/[\u00a0\s]+/g, ' ')
      .trim(),
  three = (o = {}) =>
    demo({
      label: '',
      prs: '2',
      charges: [charge('a1', ASSAULT), charge('a2', THEFT2), charge('a3', REAP)],
      ...o,
    });
export default ({ test, open, tab, find, close, assert, eng, WEB }) => {
  /* The web version has one more line at the top, which says that it is a test. The app has no such line. On the narrowest phone it takes two rows, 45 points, so the window is that much taller there. */
  const SIZES = DEVICES.map(([w, h]) => [w, h + (WEB && w === 320 ? 45 : 0)]),
    at = async (w, h, o = {}) => {
      /* The room that the clock and the home bar take is that of the nearest device. */
      const p = await open({ 320: 'small', 390: 'phone', 820: 'ipadp', 1440: 'desk' }[w], o);
      await p.setViewportSize({ width: w - 7, height: h });
      await p.waitForTimeout(60);
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(160);
      return p;
    },
    /* A case that an earlier version kept says so once at the top. These cases are written here, so that line is answered first. */
    begin = async (p, c) => {
      await seed(p, c);
      await tab(p, 'Case');
      const ok = p.locator('.case .notice button', { hasText: /^OK$/ });
      if (await ok.count()) await ok.click();
      await p.evaluate(() => scrollTo(0, 0));
      await p.waitForTimeout(80);
    },
    said = async (p, s) => flat(await p.locator(s).first().innerText()),
    /* Whether a finger would find an element at its middle, near its top and near its foot. */
    seen = (p, s) =>
      p
        .locator(s)
        .first()
        .evaluate(e => {
          const r = e.getBoundingClientRect(),
            hit = y => {
              const x = document.elementFromPoint(r.left + Math.min(30, r.width / 2), y);
              /* The number stands so close under its name that their boxes touch. */
              return !!x && (e.contains(x) || x.contains(e) || !!x.closest('.lead'));
            };
          return {
            top: Math.round(r.top),
            bottom: Math.round(r.bottom),
            free:
              r.top >= 0 &&
              r.bottom <= innerHeight &&
              hit(r.top + 3) &&
              hit((r.top + r.bottom) / 2) &&
              hit(r.bottom - 3),
          };
        }),
    /* The parts of the Case page from the top down. */
    order = p =>
      p.evaluate(() => {
        const l = {
          sides: '.case .segmented',
          urgent: '.first.now',
          totals: '.totals',
          changes: '.changes:not(.listed)',
          next: '.first.next',
          charges: '.pinned',
          offer: '.acts',
          reports: '.outputs',
          consequences: '.listed',
          setup: '.setup',
        };
        return Object.entries(l)
          .map(([k, s]) => [k, document.querySelector(s)])
          .filter(([, e]) => e)
          .map(([k, e]) => [k, e.getBoundingClientRect().top])
          .sort((a, b) => a[1] - b[1])
          .map(([k]) => k);
      });

  test('simpler screens: a new score leaves the name of the range, its number and its unit in view, up and down, by finger and by keyboard', async () => {
    for (const [w, h] of SIZES)
      for (const way of ['tap', 'keyboard']) {
        const p = await at(w, h);
        await find(p, 'simple assault');
        await p.locator('.results .line-main', { hasText: 'Attempt/' }).first().click();
        await p.waitForSelector('.detail .hero .prs');
        const row = p.locator('.detail .hero .prs [role=radio]');
        /* 204 Pa. Code § 303a.14, gravity score 4: up from no score to 2 and 4, and down again to 1 and 0. */
        for (const n of [2, 4, 1, 0]) {
          if (way === 'tap') await row.nth(n).click();
          else {
            await row.nth(n).focus();
            await p.keyboard.press('Space');
          }
          await p.waitForTimeout(140);
          const name = `${w}x${h}, ${way}, score ${n}`;
          assert.equal(await row.nth(n).getAttribute('aria-checked'), 'true', name);
          for (const [what, s] of [
            ['the name of the range', '.detail .range .cap'],
            ['its number', '.detail .range .big strong'],
            ['its unit', '.detail .range .big > span'],
            ['the score that was chosen', '.detail .hero .prs [aria-checked=true]'],
          ]) {
            const r = await seen(p, s);
            assert.ok(r.free, `${name}: ${what} is covered, ${JSON.stringify(r)}`);
          }
        }
        await close(p);
      }
  });

  test('simpler screens: one charge and three charges show the working answer in the first view of the case, at a score and before one', async () => {
    const one = o => demo({ label: '', prs: '2', charges: [charge('a1', ASSAULT)], ...o });
    for (const [w, h] of SIZES)
      for (const [name, c, range] of [
        ['one charge', one(), true],
        ['three charges', three(), true],
        ['one charge, no score', one({ prs: null }), false],
        ['three charges, no score', three({ prs: null }), false],
      ]) {
        const p = await at(w, h);
        await begin(p, c);
        const what = `${w}x${h}, ${name}`;
        assert.ok((await seen(p, '.totals h2')).free, what + ': the heading');
        if (range) {
          const r = await seen(p, '.totals .tr.range .v');
          assert.ok(r.free, `${what}: the range stands at ${r.top} to ${r.bottom}`);
          assert.match(await said(p, '.totals'), /assumed/, what + ': how the score is known');
        } else {
          /* No score is chosen for anyone. The page asks for it where the range would stand. */
          assert.match(await said(p, '.totals'), /Not entered|Choose/, what);
          assert.equal(await p.locator('.totals [aria-checked=true]').count(), 0, what + ': a score was chosen');
          assert.ok((await seen(p, '.totals')).top < h / 2, what);
        }
        await close(p);
      }
  });

  test('simpler screens: with no day of the offense one line on the smallest phone says so and what the figures assume, right above them', async () => {
    const WORDS = 'Assumes an offense on or after January 1, 2024.',
      cell = '.totals [data-id=case-day]',
      times = t => t.split(/assumes an offense/i).length - 1;
    for (const [w, h] of SIZES) {
      const p = await at(w, h),
        small = w === 320;
      await begin(p, three());
      const card = await said(p, '.total-card');
      assert.equal(times(card), 1, `${w}x${h}: ${card}`);
      assert.ok(
        card.indexOf(WORDS) > 0 && card.indexOf(WORDS) < card.indexOf('Guideline range for the minimum'),
        `${w}x${h}: ${card}`,
      );
      assert.equal(
        await said(p, cell),
        small ? 'Offense date not entered ' + WORDS : 'Offense date Not entered',
        `${w}x${h}`,
      );
      /* Nothing comes between the words and the table, or they are its first line. They are no smaller than the smallest type of the app, 13 points, and from the usual phone on they take one line. */
      const at0 = await p.evaluate(() => {
        const e =
            document.querySelector('.trs > .assumes') || document.querySelector('.totals [data-id=case-day] small'),
          g = document.createRange(),
          t = document.querySelector('.trs').getBoundingClientRect();
        g.selectNodeContents(e);
        return {
          type: parseFloat(getComputedStyle(e).fontSize),
          lines: new Set([...g.getClientRects()].map(r => Math.round(r.top))).size,
          gap: t.top - e.getBoundingClientRect().bottom,
        };
      });
      assert.ok(at0.type >= 13, `${w}x${h}: ${at0.type}`);
      assert.equal(at0.lines, small ? 2 : 1, `${w}x${h}: lines`);
      assert.ok(at0.gap < 12, `${w}x${h}: ${at0.gap} between the words and the figures`);
      if (small) {
        /* The row of the five scores comes between the two when it opens. Then the words move to the head of the table. */
        await p.locator('.totals [data-id=case-score]').click();
        await p.waitForTimeout(80);
        assert.equal(await said(p, cell), 'Offense date Not entered');
        assert.ok((await said(p, '.trs')).startsWith(WORDS), await said(p, '.trs'));
        await p.locator('.totals [data-id=case-score]').click();
        /* Where only one charge has no day, the line names it. */
        const c = three();
        c.charges[0].facts.offenseDate = c.charges[2].facts.offenseDate = '2026-03-01';
        await begin(p, c);
        assert.equal(
          await said(p, cell),
          'Offense date not entered Charge 2: assumes an offense on or after January 1, 2024.',
        );
        assert.ok((await seen(p, '.totals .tr.range .v')).free, 'the range with one day missing');
        /* The line leads to the days, and with a day it is the day. */
        await p.locator(cell).click();
        await p.waitForSelector('.sheet input[type=date]');
        await p.keyboard.press('Escape');
        await p.waitForSelector('.sheet', { state: 'detached' });
        await begin(p, three({ dates: { offense: '2026-03-01' } }));
        assert.equal(await said(p, cell), 'Offense date Mar 1, 2026');
        assert.equal(times(await said(p, '.total-card')), 0);
      }
      await close(p);
    }
  });

  test('simpler screens: the case runs from what is due and the answer down to the reports and the setup, and nothing on it is gone', async () => {
    const p = await open();
    await begin(p, three({ side: 'offer', offer: [charge('b1', ASSAULT), charge('b3', REAP)] }));
    assert.deepEqual(await order(p), [
      'sides',
      'totals',
      'changes',
      'next',
      'charges',
      'offer',
      'reports',
      'consequences',
      'setup',
    ]);
    const t = await said(p, '.case');
    for (const name of [
      'Court view',
      'What can change the totals',
      'What to do next',
      'Private review before a plea or program',
      'Charges in the offer',
      'Removing a charge from the offer keeps its earlier duties and deadlines.',
      'What the offer changes',
      'Plea hearing and agreement',
      'Plea colloquy',
      'Short report',
      'Full report',
      'Client summary',
      'Facts checked against the record',
      'If convicted',
    ])
      assert.ok(t.includes(name), 'the page has no “' + name + '”');
    await close(p);
  });

  test('simpler screens: two urgent notices and a long name stand whole above the answer, each with its state and its deadline', async () => {
    const hour = n => {
      const x = Object.fromEntries(
        new Intl.DateTimeFormat('en-US', {
          timeZone: 'America/New_York',
          hourCycle: 'h23',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        })
          .formatToParts(Date.now() + n * 36e5)
          .map(y => [y.type, y.value]),
      );
      return `${x.year}-${x.month}-${x.day}T${x.hour}:${x.minute}`;
    };
    const c = demo({
      label: 'DEMO ONLY, a fictional case with a very long name that takes more than one line',
      charges: [charge('a1', AGG), charge('a2', RETAIL)],
      profile: { children: true, childRole: ['employee'], gun: true, order: true },
      events: [{ id: 'e1', kind: 'arrest', at: hour(-30) }],
      risks: {
        paper: 'information',
        carry: 'yes',
        orders: [
          {
            id: 'o1',
            kind: 'final',
            county: 'Berks',
            entered: hour(-3),
            served: hour(-1),
            hearing: 'yes',
            partner: 'yes',
            restrains: 'yes',
            threat: 'yes',
            surrender: 'yes',
          },
        ],
      },
    });
    for (const [w, h] of SIZES) {
      const p = await at(w, h);
      await begin(p, c);
      const due = p.locator('.first.now .row.due', { hasText: /Due by .+ \d{4}[,.] / }),
        name = `${w}x${h}`;
      assert.ok((await due.count()) >= 2, `${name}: ${await due.count()} rows with a deadline`);
      const rows = (await due.allInnerTexts()).map(flat);
      assert.ok(
        rows.some(t => /72 hours Due /.test(t)),
        name + ': ' + rows.join(' / '),
      );
      /* The hour, the day and the time that is left. The title says what the 72 hours are. */
      assert.ok(
        rows.some(t => /72 hours Due Due by \d+:\d\d [ap]\.m\. on [^.]+ \d{4}\. .+ left\.$/.test(t)),
        name + ': ' + rows.join(' / '),
      );
      assert.ok(
        rows.some(t => /24 hours Due /.test(t)),
        name + ': ' + rows.join(' / '),
      );
      const o = await order(p);
      assert.ok(o.indexOf('urgent') <= o.indexOf('totals'), name + ': ' + o.join(', '));
      /* The first of them needs no scrolling. */
      assert.ok((await seen(p, '.first.now .row.due')).free, name);
      assert.ok(
        await p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth),
        name + ': the page is wider than the window',
      );
      await close(p);
    }
  });

  test('simpler screens: a prior record that contradicts itself stands beside the answer it unsettles', async () => {
    const p = await open();
    await seed(
      p,
      demo({
        charges: [charge('a1', AGG), charge('a2', DUI)],
        history: { violent: 'none', list: [], ruling: { violent: 'two' } },
      }),
    );
    await tab(p, 'Case');
    const stop = p.locator('.case .notice.stop, .totals .notice').first(),
      y = async s => (await p.locator(s).first().boundingBox()).y;
    assert.ok((await stop.boundingBox()).y < (await y('.totals .tr.range')), 'the conflict comes after the figures');
    assert.match(flat(await stop.innerText()), /earlier|prior|conflict|contradict|agree/i);
    await close(p);
  });

  test('simpler screens: a long list asks one question first, and neither “Not known” nor a grade enters a fact', async () => {
    const p = await open();
    await find(p, 'theft');
    const ask = p.locator('.results .narrow-by.ask');
    assert.match(flat(await ask.innerText()), /^Which grade is charged\?.*Not known\. Show all \d+ lines$/);
    const all = +flat(await p.locator('.results [data-id=show-all]').innerText()).match(/\d+/)[0];
    assert.equal(await p.locator('.results .line-main').count(), 0, 'lines before the question');
    /* Every section number stands under it, so a line can be reached without an answer. */
    await p.locator('.results .by-cite .fold').first().click();
    assert.ok((await p.locator('.results .line-main').count()) > 1);
    await showAll(p);
    /* The long list comes in steps, as before. */
    for (const more = p.locator('.results button', { hasText: /^Show \d+ more$/ }); await more.count(); )
      await more.click();
    assert.equal(await p.locator('.results .line-main').count(), all, 'not every line is there');
    await p.reload();
    await p.waitForSelector('.tabs');
    await find(p, 'theft');
    await ask.locator('.chip', { hasText: 'F-3' }).click();
    /* A grade makes the list shorter, and what is left of it is still reached through its section numbers. */
    const left = +(await said(p, '.results')).match(/(\d+) (?:of \d+ )?lines/)[1];
    assert.ok(left > 0 && left < all, `${left} of ${all}`);
    if (!(await p.locator('.results .line-main').count())) await p.locator('.results .by-cite .fold').first().click();
    await p.locator('.results .line-main').first().click();
    await p.locator('.act', { hasText: 'Add to case' }).click();
    await p.waitForTimeout(400);
    const c = await kept(p);
    assert.equal(c.prs, null, 'a score that nobody chose');
    assert.deepEqual(
      Object.entries(c.charges[0].facts).filter(([, v]) => v && v !== 'none'),
      [],
      'a fact that nobody entered',
    );
    await close(p);
  });

  test('simpler screens: every heading of a long list opens on all of its lines, however many stand before it', async () => {
    const p = await open('desk');
    /* More lines than a list shows at once, so a limit on the whole list would leave the last headings empty. */
    for (const q of ['homicide', 'obstruct']) {
      await find(p, q);
      const all = +flat(await p.locator('.results [data-id=show-all]').innerText()).match(/(\d+) lines/)[1],
        folds = p.locator('.results .fold[aria-expanded=false]');
      assert.ok(all > 40, `${q}: ${all} lines are too few to show this`);
      assert.ok((await folds.count()) > 1, q + ': no closed headings');
      while (await folds.count()) await folds.first().click();
      assert.equal(await p.locator('.results .line-main').count(), all, q + ': lines are missing');
    }
    await close(p);
  });

  test('simpler screens: an exact section number and a short list are answered with their lines, without a question', async () => {
    const p = await open();
    for (const q of ['3802(c)', '18 Pa.C.S. § 2705', 'escape']) {
      await find(p, q);
      assert.ok((await p.locator('.results .line-main').count()) > 0, q + ': no line');
      assert.equal(await p.locator('.results .narrow-by.ask').count(), 0, q + ': a question first');
    }
    await close(p);
  });

  test('simpler screens: a part that was opened is still open after a look at another tab, and another charge starts with its own', async () => {
    const p = await open();
    await begin(p, demo());
    await p.locator('.line-main').first().click();
    await p.waitForSelector('.detail');
    await unfold(p, 'convicted');
    const part = k => p.locator(`.detail [data-part=${k}] > .fold-h > .fold`);
    await tab(p, 'Guide');
    await tab(p, 'Case');
    await p.waitForSelector('.detail');
    assert.equal(await part('convicted').getAttribute('aria-expanded'), 'true');
    assert.equal(await part('sources').getAttribute('aria-expanded'), 'false');
    await p.locator('.bar .back').click();
    await p.locator('.line-main').nth(1).click();
    await p.waitForSelector('.detail');
    assert.equal(await part('convicted').getAttribute('aria-expanded'), 'false');
    await close(p);
  });

  test('simpler screens: the comparison begins with what changes, says what does not, and keeps both sides whole behind one row', async () => {
    for (const [w, h] of SIZES) {
      const p = await at(w, h);
      await begin(p, three({ side: 'offer', offer: [charge('b1', ASSAULT), charge('b3', REAP)] }));
      await p.locator('.case button.row', { hasText: 'What the offer changes' }).click();
      await p.waitForSelector('.sheet [data-id=side-by-side]');
      const t = await said(p, '.sheet'),
        name = `${w}x${h}`;
      assert.match(t, /Retail theft/, name + ': the charge that leaves is not named');
      assert.match(t, /same|unchanged|no change/i, name + ': what stays the same is not said');
      const row = p.locator('.sheet [data-id=side-by-side]').first();
      assert.equal(await row.getAttribute('aria-expanded'), 'false', name);
      await row.click();
      const rows = (await p.locator('.sheet .cmp-row h4').allInnerTexts()).map(flat);
      for (const x of [/range/i, /maximum/i, /minimum/i, /fine/i])
        assert.ok(
          rows.some(r => x.test(r)),
          `${name}: ${x} is not beside the other side: ${rows.join(', ')}`,
        );
      await close(p);
    }
  });

  test('simpler screens: a report names its reader, the side and what is open before its file, and shows its first page', async () => {
    const p = await open();
    await begin(p, weapon({ side: 'offer', dates: { offense: '2026-03-01' } })); // the client summary waits for a day of the offense
    for (const [kind, reader] of [
      ['Short report', /lawyer|attorney|counsel/i],
      ['Client summary', /client/i],
    ]) {
      await p.locator('.outputs button.row', { hasText: kind }).click();
      await p.locator('.sheet .btn', { hasText: /^Save test PDF$/ }).waitFor();
      const t = await said(p, '.sheet');
      assert.match(t, reader, kind);
      assert.match(t, /Offer/, kind);
      assert.match(t, /The prior record score is assumed\. Nobody has checked it\./, kind);
      const y = s =>
        p
          .locator(s)
          .first()
          .evaluate(e => e.getBoundingClientRect().top);
      assert.ok(await p.locator('.sheet .page-one .reading').count(), kind + ': no first page');
      const details = p.locator('.sheet .fold', { hasText: 'File details' });
      assert.equal(await details.getAttribute('aria-expanded'), 'false', kind);
      assert.ok(
        (await y('.sheet .page-one')) < (await details.evaluate(e => e.getBoundingClientRect().top)),
        kind + ': the file comes before the page',
      );
      await p.keyboard.press('Escape');
      await p.waitForSelector('.sheet', { state: 'detached' });
    }
    await close(p);
  });

  test('simpler screens: the row of scores of a case opens, sets every charge once, and says so', async () => {
    const p = await open();
    await begin(p, three());
    await openScore(p);
    await p.locator('.case .prs [role=radio]').nth(3).click();
    await p.locator('.sheet .btn', { hasText: 'Change 3 charges' }).click();
    await p.waitForSelector('.sheet', { state: 'detached' });
    await p.waitForTimeout(400);
    assert.equal((await kept(p)).prs, '3');
    const live = await p.locator('[aria-live]').evaluateAll(l => l.map(e => e.textContent.trim()).filter(Boolean));
    assert.ok(live.length <= 1, 'more than one message at once: ' + live.join(' / '));
    await close(p);
  });

  test('simpler screens: a tablet that is turned draws the case in one column or two, and the control in use keeps its focus and stays in view', async () => {
    const p = await at(1180, 820);
    await begin(p, three());
    await p.locator('.case .line-main').first().click();
    await p.waitForSelector('.detail');
    const row = p.locator('.case button.row', { hasText: 'Short report' }).first();
    await row.focus();
    await p.waitForTimeout(250);
    const held = () =>
      p.evaluate(() => {
        const e = document.activeElement,
          r = e.getBoundingClientRect();
        return { words: e.textContent.slice(0, 12), in: r.top >= 0 && r.bottom <= innerHeight };
      });
    assert.deepEqual(await held(), { words: 'Short report', in: true }, 'before');
    /* Beside an open charge the case has one column. With nothing open it has two on a tablet that stands. */
    await p.setViewportSize({ width: 820, height: 1180 });
    await p.waitForTimeout(400);
    await p.locator('.bar .back').click();
    await p.waitForTimeout(250);
    assert.equal(await p.locator('.case.two').count(), 1, 'the case stands in one column');
    await row.focus();
    await p.waitForTimeout(250);
    for (const [size, two] of [
      [170, 0],
      [100, 1],
    ]) {
      await p.evaluate(n => document.documentElement.style.setProperty('font-size', n + '%', 'important'), size);
      await p.waitForTimeout(500);
      assert.equal(await p.locator('.case.two').count(), two, size + '%');
      assert.deepEqual(await held(), { words: 'Short report', in: true }, size + '%');
    }
    await close(p);
  });

  test('simpler screens: the questions marked “Ask now” are counted beside the first heading, and the count leads to them', async () => {
    for (const [w, h] of SIZES) {
      const p = await at(w, h),
        name = `${w}x${h}`;
      await begin(p, three());
      const n = await p.locator('.case .first .pill', { hasText: /^Ask now$/ }).count(),
        link = p.locator('.case [data-id=to-ask]');
      assert.ok(n > 0, name + ': nothing is asked');
      assert.equal(
        flat(await link.innerText()),
        n + (w < 360 ? '' : n === 1 ? ' question' : ' questions') + ' to ask now',
        name,
      );
      const top = () => p.evaluate(() => document.activeElement.getBoundingClientRect().top);
      assert.ok(
        (await link.evaluate(e => e.getBoundingClientRect().bottom)) < h / 2,
        name + ': the count stands too low',
      );
      await link.click();
      await p.waitForTimeout(400);
      assert.ok((await top()) > 0 && (await top()) < h - 100, `${name}: the questions stand at ${await top()}`);
      /* The first of them, which is still one of the places where the Tab key stops. */
      assert.equal(
        await p.evaluate(() => {
          const on = document.activeElement;
          return on === document.querySelector('.first [data-status=ask]') && on.tabIndex;
        }),
        0,
        name,
      );
      await close(p);
    }
  });
};
