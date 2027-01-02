/* The figures of the Case page: on a phone they stand in the first view, in the order of Court view, and no scrolling parts the words “Concurrent” and “Consecutive” from their numbers. In a report that is read on a phone each figure has the name of its column beside it. */
import { AGG, charge, demo, seed } from './kit.mjs';
const INDECENT = 286, // § 3126(a)(1), M-2, a charge that brings the 72-hour notice for work with children
  RETAIL = 595,
  SIMPLE = 85,
  THEFT = 430,
  flat = t =>
    t
      .replace(/[\u200b\u2060]/g, '')
      .replace(/[\u00a0\s]+/g, ' ')
      .trim(),
  day = { dates: { offense: '2026-03-01' } },
  numbered = ids => ids.map(([id, n, more], i) => charge('c' + i + n, id, {}, { n, ...more })),
  three = o =>
    demo({
      label: '',
      ...day,
      charges: numbered([
        [AGG, 1],
        [RETAIL, 2],
        [SIMPLE, 3],
      ]),
      ...o,
    }),
  /* The offer leaves charge 2 out and adds charge 4. */
  offered = {
    offer: numbered([
      [AGG, 1],
      [SIMPLE, 3],
      [THEFT, 4],
    ]),
  };
export default ({ test, open, tab, row, court, close, assert, WEB }) => {
  /* The web version has a line at the top that says it is a test, 45 points high for a thumb. The app has no such line, so there the numbers end that much higher. */
  const line = WEB ? 45 : 0;
  const start = async (size, c, o, [w, h] = []) => {
      const p = await open(size, o);
      if (w) await p.setViewportSize({ width: w, height: h });
      await seed(p, c);
      await tab(p, 'Case');
      /* The notice about a case of an earlier version is read once and then gone. */
      const ok = p.locator('.case .notice button', { hasText: /^OK$/ });
      if (await ok.count()) await ok.click();
      await p.evaluate(() => scrollTo(0, 0));
      await p.waitForTimeout(120);
      return p;
    },
    said = async (p, s) => flat(await p.locator(s).first().innerText()),
    /* How far the lower of the two numbers of a row stands above the bar of the tabs. The same length in years, in small print under the number, is not measured. */
    above = (p, s) =>
      p.evaluate(s => {
        const foot = e => {
          const years = e.querySelector('.yrs');
          return years ? years.getBoundingClientRect().top : e.getBoundingClientRect().bottom;
        };
        return Math.round(
          document.querySelector('.tabs').getBoundingClientRect().top -
            Math.max(...[...document.querySelectorAll(s)].map(foot)),
        );
      }, s),
    RANGE = '.totals .tr.range .v',
    MOST = '.totals .tr.maximum .v';

  test('case page: the range stands in the first view of the smallest phones, and on a larger phone the maximum too', async () => {
    const one = three({ charges: [charge('a1', AGG)] });
    for (const [size, w, h, name, c, s] of [
      ['small', 320, 568, 'one charge', one, RANGE],
      ['small', 320, 568, 'three charges', three(), RANGE],
      ['small', 320, 568, 'three charges and no day', three({ dates: {} }), RANGE],
      ['small', 320, 568, 'three charges with a label', three({ label: 'DEMO ONLY' }), RANGE],
      ['small', 360, 740, 'the offer', three({ ...offered, side: 'offer' }), RANGE],
      ['small', 375, 667, 'as charged, beside an offer', three(offered), RANGE],
      ['small', 375, 667, 'the offer', three({ ...offered, side: 'offer' }), RANGE],
      ['phone', 390, 844, 'three charges', three(), MOST],
      ['phone', 390, 844, 'three charges with a label', three({ label: 'DEMO ONLY' }), MOST],
    ]) {
      const p = await start(size, c, {}, [w, h]),
        left = await above(p, s);
      assert.ok(left + line >= 0, `${w}x${h}, ${name}: the number ends ${-left} px too low`);
      await close(p);
    }
  });
  test('case page: with a notice that is due the range still stands in the first view of a phone', async () => {
    const hours = n => {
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
      p = await start(
        'phone',
        three({
          charges: numbered([
            [INDECENT, 1],
            [AGG, 2],
            [RETAIL, 3],
          ]),
          profile: { children: true, childRole: ['employee'] },
          events: [{ id: 'e1', kind: 'arrest', at: hours(-30) }],
        }),
      );
    assert.equal(await p.locator('.first.now .row').count(), 1);
    const left = await above(p, RANGE);
    assert.ok(left >= 0, `the number ends ${-left} px too low`);
    await close(p);
  });
  test('case page: with probation alone the probation stands first, as in Court view', async () => {
    const names = (p, s) => p.locator(s).evaluateAll(l => l.map(e => e.textContent.replace(/[\u00a0\s]+/g, ' '))),
      FIRST = ['Probation in the guideline ranges', 'Maximum'];
    for (const size of ['phone', 'desk']) {
      /* Retail theft, F-3, at a prior record score of 0: probation and no months. Up to 7 years, 18 Pa.C.S. § 1103(3). */
      const one = three({ prs: '0', charges: [charge('a1', RETAIL, { dw: 'no' })] }),
        p = await start(size, one);
      assert.deepEqual((await names(p, '.totals .tr:not(.alt) .k')).slice(0, 2), FIRST, size);
      /* It leads in size too, as a range does in that place. */
      const big = s => p.locator(s).evaluate(e => parseFloat(getComputedStyle(e).fontSize)),
        pair = [await big('.totals .tr.probation .v'), await big(MOST)];
      assert.ok(pair[0] >= pair[1] * 1.5, `${size}: ${pair}`);
      const figure = /^([\d ]+months)/.exec(await said(p, '.totals .tr.probation .v'))[1];
      await court(p);
      const led = (await p.locator('.court .page:not([inert]) .giant .led').allInnerTexts()).map(flat);
      assert.ok(led[0].includes(figure) && /^Standard range/.test(led[0]), led.join(' | '));
      assert.match(led[1], /^(?:Ordinary maximum|Maximum) 7 years/);
      await close(p);
    }
    const p = await start('phone', three({ prs: '0', charges: [charge('a1', RETAIL), charge('a2', RETAIL)] })),
      here = await names(p, '.totals .tr:not(.alt) .k');
    assert.deepEqual(here.slice(0, 2), FIRST);
    await court(p);
    await p
      .locator('.court > header')
      .getByRole('button', { name: /^Totals/ })
      .click();
    await p.waitForTimeout(200);
    assert.deepEqual(
      (await names(p, '.court .page:not([inert]) .court-totals h2')).map(t => t.replace(', added together', '')),
      here,
    );
    await close(p);
  });
  test('case page: the title and its three buttons take one row on a narrow phone, and each button shows words or a picture', async () => {
    for (const [w, big] of [[320], [360], [390], [320, 200], [390, 200]]) {
      const p = await start('small', three(), big ? { big } : {}, [w, 740]),
        at = `${w} px${big ? `, ${big} percent` : ''}`,
        all = await p.evaluate(() => {
          const box = e => e.getBoundingClientRect(),
            seen = e => e && box(e).width > 0 && getComputedStyle(e).display !== 'none',
            head = document.querySelector('.case .large');
          return {
            title: box(head.querySelector('h1')).bottom,
            wide: head.scrollWidth - head.clientWidth,
            page: document.documentElement.scrollWidth - innerWidth,
            buttons: [...head.querySelectorAll('button')].map(b => ({
              ...{ top: box(b).top, width: box(b).width, height: box(b).height, right: box(b).right },
              says: b.innerText.trim(),
              name: b.getAttribute('aria-label') || b.innerText.trim(),
              picture: seen(b.querySelector('svg')),
            })),
          };
        });
      assert.deepEqual(
        all.buttons.map(b => b.name),
        ['Court view', 'Saved cases', 'New case'],
        at,
      );
      for (const b of all.buttons) {
        assert.ok(b.says || b.picture, `${at}: “${b.name}” is an empty button`);
        assert.ok(b.width >= 44 && b.height >= 44, `${at}: “${b.name}” is ${b.width} by ${b.height}`);
        assert.ok(b.right <= w, `${at}: “${b.name}” runs out of the page`);
        if (!big) assert.ok(b.top < all.title, `${at}: “${b.name}” stands under the title`);
      }
      assert.ok(all.wide <= 0 && all.page <= 0, at);
      await close(p);
    }
  });
  test('case page: the charges behind the figures are named once, in the card on a phone and above it beside the list', async () => {
    for (const [side, who, line] of [
      [
        'charged',
        'Charges 1, 2 and 3 Aggravated assault Retail theft Simple assault',
        'Sentence as charged: charges 1, 2 and 3.',
      ],
      [
        'offer',
        'Charges 1 and 3 as filed, and charge 4, added by the offer Aggravated assault Simple assault Theft by unlawful taking',
        'Offer sentence: charges 1 and 3 as filed, and charge 4, added by the offer.',
      ],
    ]) {
      const c = three({ ...offered, side });
      let p = await start('phone', c);
      assert.equal(await said(p, '.totals .whose'), who);
      assert.equal(await p.locator('.totals .scope').count(), 0);
      await close(p);
      p = await start('desk', c);
      assert.equal(await said(p, '.totals .scope'), line);
      assert.equal(await p.locator('.totals .whose').count(), 0);
      await close(p);
    }
    /* A charge that ended is not counted, and then its name does not stand beside the numbers. */
    let p = await start(
      'phone',
      three({
        ...offered,
        charges: numbered([
          [AGG, 1],
          [RETAIL, 2, { outcome: 'withdrawn' }],
          [SIMPLE, 3],
        ]),
      }),
    );
    assert.equal(await said(p, '.totals .whose'), 'Charges 1 and 3 Aggravated assault Simple assault');
    await close(p);
    /* Without an offer nothing has to be told apart. */
    p = await start('phone', three());
    assert.equal(await said(p, '.totals .whose'), '3 charges Aggravated assault Retail theft Simple assault');
    await close(p);
  });

  test('case page: on a tablet and on a computer each of two figures has its word right above it', async () => {
    for (const size of ['ipadp', 'ipad', 'desk']) {
      const p = await start(size, three()),
        rows = await p.evaluate(() =>
          [...document.querySelectorAll('.totals .tr:not(:has(.both))')].map(r =>
            [...r.querySelectorAll('.v')].map(v => {
              const word = v.querySelector('i').getBoundingClientRect(),
                all = v.getBoundingClientRect();
              return {
                word: v.innerText.split(/\s/)[0],
                high: word.height,
                over: word.top - all.top,
                under: all.bottom - word.bottom,
                left: word.left - all.left,
              };
            }),
          ),
        );
      assert.ok(rows.length >= 2, `${size}: ${rows.length} rows with two figures`);
      for (const l of rows) {
        assert.deepEqual(
          l.map(x => x.word),
          ['Concurrent', 'Consecutive'],
          size,
        );
        for (const x of l)
          assert.ok(x.high > 12 && x.over < 4 && x.under > 12 && Math.abs(x.left) < 2, `${size}: ${JSON.stringify(x)}`);
      }
      await close(p);
    }
  });
  test('case page: beside an open charge every figure of the totals stays inside its card, with its word above it', async () => {
    for (const [w, h, big] of [
      [900, 700],
      [1024, 768],
      [1194, 834],
      [1440, 900],
      [673, 841, 200], // one column in large type
    ]) {
      const p = await start('desk', three(offered), big ? { big } : {}, [w, h]),
        at = `${w}x${h}${big ? `, ${big} percent` : ''}`;
      if (!big) {
        await p.locator('.case .line').first().locator('button').first().click();
        await p.waitForSelector('.pane.list .totals');
      }
      const seen = await p.evaluate(() => {
        const right = document.querySelector('.total-card').getBoundingClientRect().right - 12,
          of = n => {
            const r = document.createRange();
            r.selectNodeContents(n);
            return Math.max(...[...r.getClientRects()].map(x => x.right));
          };
        return {
          over: [...document.querySelectorAll('.totals .tr > *')]
            .filter(e => of(e) > right)
            .map(e => e.innerText.replace(/\s+/g, ' ')),
          words: [...document.querySelectorAll('.totals .tr:not(:has(.both)) .v i')].filter(e => e.offsetHeight > 10)
            .length,
          pairs: document.querySelectorAll('.totals .tr:not(:has(.both))').length,
        };
      });
      assert.deepEqual(seen.over, [], at);
      assert.ok(seen.pairs >= 2 && seen.words === 2 * seen.pairs, `${at}: ${JSON.stringify(seen)}`);
      await close(p);
    }
  });
  test('reports on a phone: every figure in a table has the name of its column before it, and no word is split', async () => {
    const side = three({ ...offered, side: 'offer' });
    for (const [size, o, name, c] of [
      ['small', {}, '320 px', side],
      ['phone', {}, '390 px', side],
      ['phone', { big: 200 }, '390 px at twice the size', side],
      ['ipadp', {}, 'tablet', side],
      ['desk', {}, 'computer', demo(day)],
    ])
      for (const kind of ['Short report', 'Client summary']) {
        const p = await start(size, c, o),
          at = `${name}, ${kind}`;
        await row(p, kind).click();
        await p.locator('[data-id=read]').click();
        await p.waitForSelector('.reading[tabindex]');
        const seen = await p.evaluate(() => {
          const box = document.querySelector('.reading'),
            cells = [...document.querySelectorAll('.reading td')],
            before = e => getComputedStyle(e, '::before').content,
            split = [],
            walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
          while (walk.nextNode()) {
            const n = walk.currentNode;
            if (!n.parentElement.closest('table')) continue;
            for (const m of n.data.matchAll(/[\w$,.]+/g)) {
              const r = document.createRange();
              r.setStart(n, m.index);
              r.setEnd(n, m.index + m[0].length);
              /* A word that begins a line can have an empty box at the end of the line before. */
              const lines = new Set([...r.getClientRects()].filter(x => x.width > 0).map(x => Math.round(x.top)));
              if (lines.size > 1) split.push(m[0]);
            }
          }
          /* “20 years concurrent” and “32 years consecutive” in one cell. */
          const two = cells.flatMap(e => [...e.querySelectorAll('p')]).filter(e => / concurrent\n/.test(e.textContent)),
            apart = two.filter(e => {
              const n = e.firstChild,
                end = n.data.indexOf('\n'),
                r = document.createRange(),
                top = i => {
                  r.setStart(n, i);
                  r.setEnd(n, i + 1);
                  return [...r.getClientRects()].find(x => x.width > 0).top;
                };
              return top(end + 1) > top(end - 1);
            });
          return {
            stacked: getComputedStyle(cells[0]).display === 'block',
            wide: box.scrollWidth - box.clientWidth,
            split,
            two: two.length,
            apart: apart.length,
            named: cells.filter(e => e.dataset.of).length,
            shown: cells.filter(e => e.dataset.of && /: "$/.test(before(e))).length,
            heads: [...box.querySelectorAll('th.named')].filter(e => e.getClientRects().length).length,
          };
        });
        assert.equal(seen.stacked, !/ipadp|desk/.test(size), at);
        assert.ok(seen.wide <= 0, `${at}: ${seen.wide} px sideways`);
        assert.deepEqual(seen.split, [], at);
        assert.equal(seen.apart, seen.two, `${at}: two figures run on in one line`);
        if (c === side && kind === 'Short report') assert.ok(seen.two > 1, at);
        assert.ok(seen.named > 5, `${at}: ${seen.named} cells`);
        /* A name stands in the head of the table or beside the figure, never in both places. */
        assert.equal(seen.shown, seen.stacked ? seen.named : 0, at);
        assert.equal(seen.heads > 0, !seen.stacked, at);
        await close(p);
      }
  });
};
