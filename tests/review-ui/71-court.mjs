/* Court view: the range and the maximum lead a page in one size, the way back from the totals leads to the charge it began at, the link about a time limit leads to its task, and in the test version one line at the top says both what it is and how old it is.
   Expected figures: aggravated assault with serious bodily injury, F-1, up to 20 years, 18 Pa.C.S. § 1103(1), and 48 to 60 months at a gravity score of 18 and a prior record score of 1, 204 Pa. Code § 303a.14. Theft over $2,000 to $25,000, F-3, up to 7 years, § 1103(3), and 2 to 5 months at a score of 8. */
import { AGG, DUI, RETAIL, THEFT, charge, demo, seed } from './kit.mjs';
import { heard } from './tree.mjs';

const HERE = '.court .page:not([inert])',
  INDECENT = 286, // § 3126(a)(1), M-2, a charge that brings the 72-hour notice for work with children
  WORKER = { children: true, childRole: ['employee'] },
  arrest = at => ({ events: [{ id: 'e1', kind: 'arrest', at }] }),
  DAY = { offense: '2026-10-03', hearing: '2027-01-15', sentencing: '' };

export default ({ test, open, tab, court, close, assert, audit, WEB, S }) => {
  const flat = t =>
      (t || '')
        .replace(/[\u200b\u2060]/g, '')
        .replace(/[\u00a0\s]+/g, ' ')
        .trim(),
    said = async (p, s) => flat(await p.locator(s).first().innerText()),
    where = p => said(p, '.court > header b'),
    enter = async (p, c, big) => {
      /* A case that was open before is saved first, or its last page would be written over the new one. */
      await p.waitForTimeout(600);
      await seed(p, c);
      if (big)
        await p.evaluate(n => document.documentElement.style.setProperty('font-size', n + '%', 'important'), big);
      await tab(p, 'Case');
      await court(p);
      await p.waitForTimeout(150);
    },
    three = (o = {}) =>
      demo({ charges: [charge('a1', AGG), charge('a2', DUI), charge('a3', RETAIL)], dates: DAY, ...o }),
    /* The two large figures of the page on the screen. */
    pair = p =>
      p.evaluate(HERE => {
        const page = document.querySelector(HERE),
          top = page.getBoundingClientRect().top;
        return {
          led: [...page.querySelectorAll('.giant .led')].map(e => {
            const n = e.querySelector('strong'),
              box = e.getBoundingClientRect(),
              /* The number and its unit, without the words that only a screen reader gets. */
              r = [...e.querySelectorAll('.big > :not(.sr)')].map(x => x.getBoundingClientRect());
            return {
              cap: e.querySelector('.cap').textContent.replace(/\u00a0/g, ' '),
              t: n && n.textContent,
              size: n && getComputedStyle(n).fontSize,
              top: r[0].top - top,
              bottom: Math.max(...r.map(x => x.bottom)),
              in: r.every(x => x.left >= box.left - 1 && x.right <= box.right + 1),
            };
          }),
          over: page.scrollWidth - page.clientWidth,
          high: innerHeight,
          list: [...page.querySelectorAll('.giant .figures dt')].map(e => e.textContent.replace(/\u00a0/g, ' ')),
          stamps: page.querySelectorAll('.giant .stamp').length,
        };
      }, HERE),
    next = async p => {
      await p.locator('.court [aria-label=Next]').click();
      await p.waitForTimeout(150);
    };

  /* ---- the range and the maximum ---- */
  for (const [size, scheme, big] of [
    ['small', 'light'],
    ['small', 'dark', 200],
    ['phone', 'dark'],
    ['phone', 'light', 118],
    ['phone', 'light', 200],
    ['land', 'light'],
    ['ipadp', 'dark'],
    ['ipad', 'light', 165],
    ['desk', 'light'],
  ])
    test(`court pair: the range and the maximum have one size, the range first: ${size}, ${scheme}${
      big ? ', text at ' + big + '%' : ''
    }`, async () => {
      const p = await open(size, { scheme, big }),
        bad = [];
      for (const [c, first] of [
        [three(), ['48–60', '20']],
        /* § 3802(a)(1) with a refused test, a fourth offense at a score of 2: 24 to under 30 months, F-2, up to 10 years. */
        [demo({ prs: '2', charges: [charge('a1', 1956), charge('a2', 22)] }), ['24 to under 30', '10']],
      ]) {
        await enter(p, c, big);
        for (const at of c.charges.keys()) {
          if (at) await next(p);
          const { led, over, list, stamps } = await pair(p),
            told = `${size}, ${await where(p)}: ${JSON.stringify(led)}`;
          assert.equal(led.length, 2, told);
          assert.match(led[0].cap, /range|Matrix sentence/, told);
          assert.match(led[1].cap, /^(?:Ordinary maximum|Maximum)$/, told);
          if (!at)
            assert.deepEqual(
              led.map(x => x.t),
              first,
              told,
            );
          assert.equal(led[0].size, led[1].size, told);
          assert.ok(led[0].top <= led[1].top && led[0].in && led[1].in, told);
          assert.ok(over <= 0, told);
          /* The maximum does not stand a second time in the list, and the test notice stands once. */
          assert.ok(!list.includes('Maximum') && list.includes('Mandatory minimum'), told + list);
          assert.equal(stamps, 1, told);
          (await p.evaluate(`(${audit})(${big || 100})`)).forEach(x => bad.push(`${size}, page ${at + 1}: ${x}`));
        }
        await p.keyboard.press('Escape');
        await p.waitForSelector('.court', { state: 'detached' });
      }
      if (bad.length) throw new Error([...new Set(bad)].slice(0, 20).join('\n   '));
      await close(p);
    });
  for (const [size, big] of [['phone'], ['phone', 118], ['small'], ['land'], ['ipadp']])
    test(`court pair: both figures are in the first view: ${size}${big ? ', text at ' + big + '%' : ''}`, async () => {
      const p = await open(size, { big });
      for (const c of [
        three({
          side: 'offer',
          offer: [charge('b1', DUI, {}, { count: '2' }), charge('b2', THEFT, {}, { count: '3' })],
        }),
        three({ charges: [charge('a1', AGG, { dw: 'used' }), charge('a2', DUI)] }),
        demo({ charges: [charge('a1', THEFT)] }),
      ]) {
        await enter(p, c, big);
        for (let at = 0; !at || /^Charge/.test(await where(p)); at++) {
          const { led, high } = await pair(p);
          assert.ok(led[1].bottom <= high - S[size][3], `${size}, ${await where(p)}: ${JSON.stringify(led)}`);
          await next(p);
        }
        await p.keyboard.press('Escape');
        await p.waitForSelector('.court', { state: 'detached' });
      }
      await close(p);
    });
  test('court pair: both figures are in the first view of a low phone, under a notice that was due and the name from a paper', async () => {
    const p = await open('small', { day: '2026-12-24' }),
      paper = { group: 'complaint:0', page: 1, row: 1, number: '1', unit: 2, quantity: 2, sha256: 'a'.repeat(64) };
    await p.setViewportSize({ width: 360, height: 640 });
    await enter(
      p,
      three({
        charges: [charge('a1', INDECENT), charge('a2', DUI, {}, { count: '1', source181: paper })],
        profile: WORKER,
        ...arrest('2026-12-20'),
      }),
    );
    await next(p);
    assert.match(await said(p, HERE), /^Complaint offense 1, count 2 of 2/);
    const { led, high } = await pair(p);
    assert.ok(led[1].bottom <= high, JSON.stringify(led));
    await close(p);
  });
  /* These windows are too narrow for the list beside the figures, and as low as any. */
  for (const [width, height, c] of [
    [667, 375, three({ charges: [charge('a1', AGG, { dw: 'used' }), charge('a2', DUI), charge('a3', RETAIL)] })],
    [568, 320, demo({ charges: [charge('a1', THEFT)] })],
  ])
    test(`court pair: on a small phone on its side both stand beside each other in the first view: ${width} by ${height}`, async () => {
      const p = await open('land');
      await p.setViewportSize({ width, height });
      await enter(p, c);
      for (const at of c.charges.keys()) {
        if (at) await next(p);
        const { led, over, high } = await pair(p),
          told = `${await where(p)}: ${JSON.stringify(led)}`;
        assert.equal(led.length, 2, told);
        assert.equal(led[0].top, led[1].top, told);
        assert.equal(led[0].size, led[1].size, told);
        assert.ok(led.every(x => x.in && x.bottom <= high) && over <= 0, told);
      }
      await close(p);
    });
  test('court pair: without a score the page asks for it above the maximum, and one press leads to the score', async () => {
    const p = await open('small');
    await enter(p, demo({ prs: null, charges: [charge('a1', THEFT)] }));
    assert.equal(
      await said(p, HERE + ' .giant .ask'),
      'The range needs a prior record score. Choose it on the charge page',
    );
    const { led, high } = await pair(p);
    assert.deepEqual(
      led.map(x => [x.cap, x.t]),
      [['Maximum', '7']],
    );
    assert.ok(led[0].bottom <= high, JSON.stringify(led));
    await p.locator(HERE + ' .giant .ask .link').click();
    await p.waitForSelector('.detail');
    await p.locator('.detail .prs button').nth(1).click();
    await p.getByRole('button', { name: 'Back to Court view' }).click();
    await p.waitForSelector('.court');
    assert.deepEqual(
      (await pair(p)).led.map(x => x.t),
      ['2–5', '7'],
    );
    await close(p);
  });
  test('court pair: a charge whose figures are held back shows neither of them', async () => {
    const p = await open();
    await enter(p, demo({ charges: [charge('a1', THEFT, { offenseDate: '2023-05-01' }), charge('a2', THEFT)] }));
    assert.equal(await p.locator('.court .page').first().locator('.led, .giant').count(), 0);
    assert.doesNotMatch(await said(p, '.court .page'), /Maximum|7 years/);
    assert.equal(await p.locator('.court .page').nth(1).locator('.led').count(), 2);
    await close(p);
  });

  /* ---- the totals ---- */
  for (const [size, big] of [['phone'], ['small'], ['small', 200], ['ipad']])
    test(`court totals: the range first, and every figure under its own word: ${size}${
      big ? ', text at ' + big + '%' : ''
    }`, async () => {
      const p = await open(size, { big });
      await enter(p, three(), big);
      await p
        .locator('.court > header')
        .getByRole('button', { name: /^Totals/ })
        .click();
      await p.waitForTimeout(200);
      const blocks = await p.evaluate(HERE => {
        const at = e => e.getBoundingClientRect();
        return [...document.querySelectorAll(HERE + ' .court-totals > div')].map(d => ({
          name: d.querySelector('h2').textContent,
          words: [...d.querySelectorAll('p:not(.alt) > small')].map(s => ({
            t: s.textContent,
            /* The word stands right above its figure, at the same edge. */
            near: (() => {
              const r = document.createRange();
              r.setStartAfter(s);
              r.setEndAfter(s.parentElement.lastChild);
              const b = r.getBoundingClientRect();
              return b.top >= at(s).bottom - 8 && b.top - at(s).bottom < 14 && Math.abs(b.left - at(s).left) < 3;
            })(),
          })),
          /* Every other result: the first word over each of its figures, and the gap above it. */
          others: [...d.querySelectorAll('.alt')].map(p => ({
            starts: [...p.querySelectorAll(':scope > span')].map(x => x.innerText.split(/\s/)[0]),
            gap: at(p).top - at(p.previousElementSibling).bottom,
          })),
        }));
      }, HERE);
      assert.match(blocks[0].name, /range/, JSON.stringify(blocks));
      assert.match(blocks[1].name, /maximum/i);
      assert.match(blocks[2].name, /minimum/i);
      for (const b of blocks.slice(0, 2)) {
        assert.deepEqual(
          b.words.map(w => w.t),
          ['Concurrent', 'Consecutive'],
          b.name,
        );
        assert.ok(
          b.words.every(w => w.near),
          JSON.stringify(b),
        );
        assert.ok(b.others.length > 0, b.name);
      }
      for (const x of blocks.flatMap(b => b.others)) {
        if (x.starts.length) assert.deepEqual(x.starts, ['Concurrent', 'Consecutive'], JSON.stringify(blocks));
        assert.ok(x.gap > 12, JSON.stringify(x));
      }
      await close(p);
    });
  test('court totals: on the smallest phone the first figure is in the first view, also when a notice is due', async () => {
    const p = await open('small', { day: '2026-12-24' });
    await enter(
      p,
      three({
        charges: [charge('a1', INDECENT), charge('a2', AGG), charge('a3', DUI)],
        profile: WORKER,
        ...arrest('2026-12-23'),
      }),
    );
    await p
      .locator('.court > header')
      .getByRole('button', { name: /^Totals/ })
      .click();
    await p.waitForTimeout(200);
    assert.match(await said(p, HERE), /^3 charges in the totals ?PRS 1, assumed/);
    const [low, high, lines] = await p.evaluate(HERE => {
      const [h, first] = ['h2', 'p:not(.foot, .assumes)'].map(s =>
          document.querySelector(`${HERE} .court-totals > div ${s}`),
        ),
        r = document.createRange();
      /* The number without its word above it and its length in years below it. */
      r.setStartAfter(first.querySelector('small'));
      r.setEndBefore(first.querySelector('.yrs'));
      return [
        [...r.getClientRects()].find(x => x.width > 1).bottom,
        innerHeight,
        h.clientHeight / parseFloat(getComputedStyle(h).fontSize),
      ];
    }, HERE);
    /* In the web version the line at the top has two sentences and is 44 points high. In the app it is up to 4 points lower. */
    assert.ok(low <= high + (WEB ? 4 : 0), `the number ends at ${low} of ${high}`);
    assert.ok(lines < 2, 'the heading takes one line');
    await close(p);
  });

  test('court totals: on a phone on its side the first numbers stand whole in the first view, under a notice that is due', async () => {
    const p = await open('land', { day: '2026-12-24' });
    await enter(
      p,
      three({
        charges: [charge('a1', INDECENT), charge('a2', AGG), charge('a3', DUI)],
        profile: WORKER,
        ...arrest('2026-12-23'),
      }),
    );
    await p
      .locator('.court > header')
      .getByRole('button', { name: /^Totals/ })
      .click();
    await p.waitForTimeout(200);
    /* The digits end at the line that the letters stand on, a fifth of their size above the lower edge of their box. */
    const [low, high] = await p.evaluate(HERE => {
      const e = document.querySelector(`${HERE} .court-totals > div p:not(.foot, .assumes)`),
        r = document.createRange();
      r.setStartAfter(e.querySelector('small'));
      r.setEndBefore(e.querySelector('.yrs'));
      const b = [...r.getClientRects()].find(x => x.width > 1);
      return [b.bottom - b.height / 5, innerHeight];
    }, HERE);
    /* The line at the top of the web version is 44 points high, for a thumb, and 20 points lower in the app. */
    assert.ok(low <= high + (WEB ? 20 : 0), `the digits end at ${low} of ${high}`);
    await close(p);
  });
  test('court pair: a phone with enough room shows both figures larger than the smallest phone does', async () => {
    const sizes = {};
    for (const [width, height] of [
      [320, 568],
      [360, 640],
      [390, 655],
    ]) {
      const p = await open('small');
      await p.setViewportSize({ width, height });
      await enter(p, three({ prs: '0', charges: [charge('a1', RETAIL, { dw: 'no' })] }));
      const { led, high } = await pair(p);
      assert.ok(led[1].bottom <= high, `${width}x${height}: ` + JSON.stringify(led));
      sizes[width] = await p
        .locator(HERE + ' .giant .big strong')
        .first()
        .evaluate(e => parseFloat(getComputedStyle(e).fontSize));
      await close(p);
    }
    assert.ok(sizes[360] >= sizes[320] * 1.2 && sizes[390] >= sizes[360], JSON.stringify(sizes));
  });

  /* ---- the line about a time limit ---- */
  test('court tasks: the link leads to the task that the line speaks of, wherever it stands on Case', async () => {
    const two = [charge('a1', INDECENT), charge('a2', DUI)],
      ASK = ['A time limit may be running. Urgent tasks', 'ask', 'Work with children'],
      DUE = [
        'Notice due by the end of Friday, December 25, 2026 (hour not entered). Urgent tasks',
        'due',
        'Child-care',
      ];
    for (const [name, o, [line, status, title]] of [
      ['nothing is dated', {}, ASK],
      ['a date from the interview stands first', { reminders: [{ id: 'r1', from: 'next', at: '2026-12-24' }] }, ASK],
      ['a ban that holds now stands first', { profile: { gun: true }, risks: { paper: 'information' } }, ASK],
      ['a notice is due', { profile: WORKER, ...arrest('2026-12-23') }, DUE],
    ])
      for (const size of ['phone', 'small', 'desk']) {
        const p = await open(size, { day: '2026-12-24' }),
          at = `${name}, ${size}`;
        await enter(p, demo({ charges: two, ...o }));
        assert.equal(await said(p, '.court .soon'), line, at);
        await p.locator('.court .soon .link').click();
        await p.waitForSelector('.court', { state: 'detached' });
        await p.waitForTimeout(200);
        const on = await p.evaluate(() => {
          const e = document.activeElement,
            r = e.getBoundingClientRect(),
            hit = document.elementFromPoint(r.left + r.width / 2, r.top + 12);
          return { status: e.dataset.status, text: e.innerText, seen: !!hit && e.contains(hit) };
        });
        assert.equal(on.status, status, at + JSON.stringify(on));
        assert.ok(flat(on.text).startsWith(title) && on.seen, at + JSON.stringify(on));
        await close(p);
      }
  });

  test('court tasks: the words in brackets about a missing hour stay on one line, also on narrow phones', async () => {
    for (const [width, height] of [
      [320, 568],
      [360, 640],
      [390, 844],
    ]) {
      const p = await open('small', { day: '2026-12-24' });
      await p.setViewportSize({ width, height });
      await enter(p, demo({ charges: [charge('a1', INDECENT)], profile: WORKER, ...arrest('2026-12-23') }));
      const lines = await p.locator('.court .soon').evaluate(e => {
        const t = e.firstChild,
          r = document.createRange();
        r.setStart(t, t.data.indexOf('('));
        r.setEnd(t, t.data.indexOf(')') + 1);
        return new Set([...r.getClientRects()].map(x => Math.round(x.top))).size;
      });
      assert.equal(lines, 1, `${width}x${height}`);
      await close(p);
    }
  });

  /* ---- the way back from the totals ----
     The pages glide here, as they do for everyone who has not asked for less movement. */
  const moving = async (c, size) => {
      const p = await open(size);
      await p.emulateMedia({ reducedMotion: 'no-preference' });
      await enter(p, c);
      /* Every name that the head has shown, and whether a page was seen between two places. */
      await p.evaluate(() => {
        window.__heads = [];
        window.__glides = 0;
        const b = document.querySelector('.court > header b'),
          pages = document.querySelector('.pages');
        new MutationObserver(() => window.__heads.push(b.textContent)).observe(b, {
          characterData: true,
          childList: true,
          subtree: true,
        });
        pages.addEventListener('scroll', () => {
          const x = pages.scrollLeft / pages.clientWidth;
          if (Math.abs(x - Math.round(x)) > 0.03) window.__glides++;
        });
      });
      return p;
    },
    seen = p =>
      p.evaluate(() => {
        const was = [window.__heads, window.__glides];
        window.__heads = [];
        window.__glides = 0;
        return was;
      }),
    head = (p, name) => p.locator('.court > header').getByRole('button', { name }),
    to = async (p, name, wait = 900) => {
      await head(p, name).click();
      await p.waitForTimeout(wait);
    };
  test('court back: from charge 2 of 3 to the totals and back, with the pages gliding', async () => {
    const p = await moving(three());
    await next(p);
    await p.waitForTimeout(700);
    assert.equal(await where(p), 'Charge 2 of 3');
    let [, glides] = await seen(p);
    assert.ok(glides > 0, 'a step to the next page still glides');
    /* The totals stand two pages on. The page between is never opened, so nothing is said about it. */
    const words = await heard(p, () => to(p, /^Totals/), 900);
    assert.equal(words.length, 1, words.join(' | '));
    assert.match(words[0], /^Total exposure\./);
    let [heads] = await seen(p);
    assert.deepEqual(heads, ['All charges']);
    await to(p, /^Back to charge 2\b/);
    assert.equal(await where(p), 'Charge 2 of 3');
    [heads] = await seen(p);
    assert.deepEqual(heads, ['Charge 2 of 3']);
    /* From the last charge the totals are the next page, so they glide in. */
    await next(p);
    await p.waitForTimeout(700);
    await seen(p);
    await to(p, /^Totals/);
    [heads, glides] = await seen(p);
    assert.ok(glides > 0);
    assert.deepEqual(heads, ['All charges']);
    await to(p, /^Back to charge 3\b/);
    assert.equal(await where(p), 'Charge 3 of 3');
    await close(p);
  });
  test('court back: from charge 7 of 12, from the plea page, and in an offer without charge 1', async () => {
    const twelve = Array.from({ length: 12 }, (_, i) => charge('a' + (i + 1), THEFT));
    let p = await moving(demo({ charges: twelve, page: 6 }));
    assert.equal(await where(p), 'Charge 7 of 12');
    await to(p, /^Totals/);
    await to(p, /^Back to charge 7\b/);
    assert.equal(await where(p), 'Charge 7 of 12');
    assert.deepEqual((await seen(p))[0], ['All charges', 'Charge 7 of 12']);
    /* On to the plea page and back to the totals: the charge is still the last one that was open. */
    await to(p, /^Totals/);
    await next(p);
    await p.waitForTimeout(700);
    assert.equal(await where(p), 'Plea colloquy');
    await to(p, /^Totals/);
    await to(p, /^Back to charge 7\b/);
    assert.equal(await where(p), 'Charge 7 of 12');
    await close(p);
    p = await moving(
      three({
        side: 'offer',
        offer: [charge('o2', DUI, {}, { n: 2 }), charge('o3', RETAIL, {}, { n: 3 }), charge('o4', THEFT, {}, { n: 4 })],
      }),
    );
    const from = await where(p),
      n = /^Charge (\d+)/.exec(from)[1];
    await to(p, /^Totals/);
    await to(p, new RegExp(`^Back to charge ${n}\\b`));
    assert.equal(await where(p), from);
    await close(p);
  });

  /* ---- the line at the top ---- */
  const top = p =>
    p.evaluate(() => {
      const line = document.querySelector('.ages'),
        s = getComputedStyle(line);
      return {
        high: document.querySelector('.tops > div').getBoundingClientRect().height,
        ground: s.backgroundColor,
        joined: line.classList.contains('joined'),
      };
    });
  if (!WEB)
    test('court line: the app has only the line about its age, in Court view too', async () => {
      const p = await open('phone', { day: '2026-12-25' });
      await enter(p, three());
      assert.equal(await said(p, '.ages p'), 'Sources checked Dec. 23, 2026. No update check. Details');
      assert.equal((await top(p)).joined, false);
      await p.locator('.ages .link').click();
      await p.waitForSelector('.sheet');
      assert.equal(await p.locator('a', { hasText: 'About this test' }).count(), 0);
      await close(p);
    });
  else {
    const TEST = 'Test version. Not approved by an attorney.';
    for (const [size, scheme, big] of [
      ['phone', 'light'],
      ['small', 'dark'],
      ['phone', 'dark', 200],
      ['small', 'light', 200],
      ['land', 'light'],
      ['desk', 'light'],
    ])
      test(`court line: one line has both warnings, on the ground of the test line: ${size}, ${scheme}${
        big ? ', text at ' + big + '%' : ''
      }`, async () => {
        const narrow = ['phone', 'small'].includes(size);
        for (const [day, stop, words] of [
          ['2026-12-25', false, 'Sources checked Dec. 23, 2026.'],
          ['2026-12-31', true, `One change in the law${narrow ? '' : ' since the check on Dec. 23, 2026'}.`],
        ]) {
          const p = await open(size, { scheme, big, day }),
            ground = await p.evaluate(() => getComputedStyle(document.querySelector('.strip')).backgroundColor);
          await seed(p, three());
          if (big)
            await p.evaluate(n => document.documentElement.style.setProperty('font-size', n + '%', 'important'), big);
          await tab(p, 'Case');
          await p.waitForTimeout(100);
          const before = await top(p);
          await court(p);
          await p.waitForTimeout(150);
          const now = await top(p);
          assert.equal(await p.locator('.strip').count(), 0);
          /* On the smallest phone in double type one word goes, as it does outside of Court view. */
          assert.equal(
            await said(p, '.ages p'),
            `${TEST} ${size === 'small' && big ? words.replace('Sources c', 'C') : words} Details`,
          );
          assert.equal(now.ground, stop ? before.ground : ground, 'the ground of the line');
          assert.ok(now.high >= 44 && now.high < before.high, `${now.high} of ${before.high}`);
          if (!big) assert.ok(now.high < 60, String(now.high));
          assert.deepEqual(await p.evaluate(`(${audit})(${big || 100})`), []);
          /* Anywhere on the words is the button, in the whole height of the line, and the flag has its own place. */
          const hit = await p.evaluate(() => {
            const r = document.querySelector('.ages p').getBoundingClientRect(),
              l = document.querySelector('.ages').getBoundingClientRect(),
              at = (x, y) => document.elementFromPoint(x, y),
              f = document.querySelector('.ages .to-issue').getBoundingClientRect(),
              on = [r.left + 4, (r.left + r.right) / 2, r.right - 8].flatMap(x =>
                [l.top + 1, (l.top + l.bottom) / 2, l.bottom - 1].map(y => !!at(x, y)?.closest('.ages .link')),
              );
            return [on, !!at((f.left + f.right) / 2, (f.top + f.bottom) / 2)?.closest('.to-issue')];
          });
          assert.deepEqual(hit, [Array(9).fill(true), true]);
          /* The two lines are back with the case. */
          await p.keyboard.press('Escape');
          await p.waitForSelector('.court', { state: 'detached' });
          assert.equal(await said(p, '.strip'), `${TEST} About this test`);
          assert.equal((await top(p)).high, before.high);
          await close(p);
        }
      });
    test('court line: a tap on the words opens the details, and the page about the test is one more tap away', async () => {
      const p = await open('phone', { day: '2026-12-31' });
      await enter(p, three());
      const r = await p.locator('.ages p').boundingBox();
      await p.mouse.click(r.x + 20, r.y + 8);
      await p.waitForSelector('.sheet');
      assert.match(await said(p, '.sheet h2'), /Dates and changes in the law/);
      const link = p.locator('.sheet a', { hasText: 'About this test' });
      assert.equal(await link.getAttribute('href'), process.env.START || '../');
      /* Closed, the sheet gives the focus back to the line, and Court view is still open. */
      await p.keyboard.press('Escape');
      await p.waitForSelector('.sheet', { state: 'detached' });
      assert.equal(await p.locator('.court').count(), 1);
      assert.ok(await p.evaluate(() => !!document.activeElement.closest('.ages')));
      await p.locator('.ages .to-issue').click();
      await p.waitForSelector('.sheet, dialog');
      await close(p);
    });
  }
};
