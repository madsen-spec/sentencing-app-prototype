/* Item 22, the screens [C04, C05, C07, C08], and the held answer (review of December 25, R1). Sizes, type, turning, both schemes and reduced motion in a browser: a stand-in for a device, never a device. */
import fs from 'node:fs';
import {
  charge,
  demo,
  discard,
  openAreas,
  openScore,
  seed,
  showAll,
  unfold,
  unfoldCase,
  unfoldSheet,
  weapon,
} from './kit.mjs';
import { heard, tree } from './tree.mjs';
export default ({ test, look, find, tab, close, open, court, assert, eng, audit, WALK, WEB }) => {
  /* WebKit moves through buttons with Alt-Tab. */
  const TAB = eng === 'webkit' ? 'Alt+Tab' : 'Tab';
  const larger = async p => {
    await tab(p, 'Guide');
    await p.locator('button.row', { hasText: 'Appearance' }).click();
    await p.locator('.sheet .switch-row', { hasText: 'Larger text' }).click();
    await p.keyboard.press('Escape');
    await p.waitForSelector('.sheet', { state: 'detached' });
  };
  /* Where the control with the focus stands, and what covers it. */
  const focused = p =>
    p.evaluate(() => {
      const a = document.activeElement,
        r = a.getBoundingClientRect(),
        bar = document.querySelector('.tabs').getBoundingClientRect(),
        at = y => document.elementFromPoint(r.left + r.width / 2, y);
      return {
        words: a.innerText.split('\n')[0].trim(),
        top: r.top,
        bottom: r.bottom,
        bar: bar.top,
        free: a.contains(at(r.top + 2)) && a.contains(at(r.bottom - 2)),
      };
    });
  const plain = t =>
    t
      .replace(/[\u2060\u200b]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  /* The sizes the request names, in the usual type and in type twice as large. A window of that size in a browser is not a phone or a tablet. */
  const SIZES = [
    [320, 568],
    [390, 844],
    [820, 1180],
    [1180, 820],
  ];
  /* What the clock and the home bar take from the top and the bottom of such a screen. */
  const EDGES = { 320: [20, 0], 390: [59, 34], 820: [24, 20], 844: [0, 21], 1180: [24, 20] };
  /* A browser context keeps the size of its screen, so the size is set twice: WebKit takes note of a new screen only when the window changes after it. */
  const at = async (width, height, big, o = {}) => {
    const p = await open('phone', { ...o, ...(big ? { big } : {}) });
    await turn(p, width, height);
    return p;
  };
  const turn = async (p, width, height) => {
    const e = EDGES[width];
    if (e)
      await p.addInitScript(
        ([t, u]) =>
          document.addEventListener('DOMContentLoaded', () => {
            document.documentElement.style.setProperty('--safe-area-inset-top', t + 'px');
            document.documentElement.style.setProperty('--safe-area-inset-bottom', u + 'px');
          }),
        e,
      );
    if (e)
      await p.evaluate(([t, u]) => {
        document.documentElement.style.setProperty('--safe-area-inset-top', t + 'px');
        document.documentElement.style.setProperty('--safe-area-inset-bottom', u + 'px');
      }, e);
    await p.setViewportSize({ width: width - 7, height });
    await p.waitForTimeout(60);
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(160);
    /* However busy this computer is, the app has had its frames to put things back. */
    await p.evaluate(async () => {
      for (let i = 0; i < 8; i++) await new Promise(r => requestAnimationFrame(r));
    });
  };
  const EACH = SIZES.flatMap(([w, h]) => [0, 200].map(big => [w, h, big, `${w}x${h}, ${big || 100}%`]));
  /* Where one element stands, and whether a finger would find it at its middle and near its upper and lower edge. */
  const seen = (p, s, n = 0) =>
    p
      .locator(s)
      .nth(n)
      .evaluate(e => {
        const r = e.getBoundingClientRect(),
          hit = y => {
            const x = document.elementFromPoint(r.left + r.width / 2, y);
            return !!x && (e.contains(x) || x.contains(e));
          };
        return {
          top: r.top,
          bottom: r.bottom,
          left: r.left,
          right: r.right,
          w: r.width,
          h: r.height,
          free:
            r.top >= 0 && r.bottom <= innerHeight && hit(r.top + 3) && hit((r.top + r.bottom) / 2) && hit(r.bottom - 3),
        };
      });

  /* ---- the answer first [C04, C08] ---- */
  /* Two charges in an offer: DUI, highest rate, second offense, count 2, and theft, count 3, at a prior record score of 1.
     Expected: 4 to 7 months at gravity score 9 and prior record score 1, 204 Pa. Code § 303a.14, as the review reads the matrix; at least 90 days, 75 Pa.C.S. § 3804(c)(2)(i); at most 5 years for an M-1, 18 Pa.C.S. § 1104(1). */
  const OFFER = () =>
    weapon({
      side: 'offer',
      offer: [charge('b1', 2034, {}, { count: '2' }), charge('b2', 430, {}, { count: '3' })],
    });
  const ANSWER = [
    ['Standard range for the minimum', /^4–7 months/],
    ['Mandatory minimum', /^90 days/],
    ['Maximum', /^5 years/],
    ['Restrictive conditions (RC)', /if eligible/i],
    /* The fine belongs to the same result, so it stands with it and not in a second list further down, since the repair of December 27 [C07]. 75 Pa.C.S. § 3804(c)(2)(ii); 18 Pa.C.S. § 1101(4). */
    ['Fine', /^\$1,500 to \$10,000/],
  ];
  /* Court view leads with the range and the maximum in one size, and the others follow in one list. Beside the ordinary maximum of this second offense stands a longer one, so its name says which one it is. */
  const IN_COURT = [ANSWER[0], ['Ordinary maximum', /^5 years/], ANSWER[1], ANSWER[3], ANSWER[4]];
  /* The labels and the figures beside them, from the top of the answer down to the row of scores with their ranges. Since December 28, 2026 the score is chosen from a short row above the answer, which has no ranges, so the answer stays where it is when it changes. The five scores to compare stand after the answer on both pages, as before. */
  const answer = (p, box) =>
    p.evaluate(box => {
      const root = document.querySelector(box),
        scores = root.closest('.detail')?.querySelector('[data-part=scores]') || root.querySelector('.prs'),
        /* What the eye reads, so without the words that only a screen reader gets. */
        flat = e => {
          const ear = [...e.querySelectorAll('.sr')];
          ear.forEach(x => (x.style.display = 'none'));
          const t = e.innerText
            .replace(/[\u2060\u200b]/g, '')
            .replace(/\s+/g, ' ')
            .trim();
          ear.forEach(x => (x.style.display = ''));
          return t;
        },
        before = e => !scores || !!(e.compareDocumentPosition(scores) & Node.DOCUMENT_POSITION_FOLLOWING),
        cap = [...root.querySelectorAll('.cap')].find(e => /range/.test(e.textContent)),
        /* On the charge page the name of the range and its figure stand in one block of their own inside the answer, since December 28, 2026. */
        all = cap.closest('.detail .range, .giant'),
        big = all.querySelector('strong').parentElement,
        led = all.querySelectorAll('.led')[1];
      return {
        first: before(big),
        rows: [
          [flat(cap), flat(big)],
          ...(led ? [[flat(led.querySelector('.cap')), flat(led.querySelector('.big'))]] : []),
          ...[...all.querySelectorAll('.figures > div')]
            .filter(before)
            .map(d => [flat(d.querySelector('dt')), flat(d.querySelector('dd'))]),
        ],
        lined: [...all.querySelectorAll('.figures > div')].map(d => [
          Math.round(d.querySelector('dt').getBoundingClientRect().left),
          Math.round(d.querySelector('dd').getBoundingClientRect().left),
        ]),
        tabular: [...all.querySelectorAll('.figures dd, strong')].every(e =>
          /tabular-nums/.test(getComputedStyle(e).fontVariantNumeric),
        ),
      };
    }, box);
  test('C04 C08 the answer stands before the five scores, with the same labels on the charge page and in Court view', async () => {
    for (const [w, h, big, name] of EACH) {
      const p = await at(w, h, big);
      await seed(p, OFFER());
      await tab(p, 'Case');
      await p.locator('.line-main').first().click();
      await p.waitForSelector('.detail .big');
      for (const [where, box, number, EXPECTED] of [
        ['charge', '.detail .hero', '.detail .big strong', ANSWER],
        ['Court view', '.court .page:not([inert])', '.court .page:not([inert]) .giant strong', IN_COURT],
      ]) {
        if (where === 'Court view') {
          if (await p.locator('.bar .back').count()) await p.locator('.bar .back').click();
          await court(p);
        }
        const a = await answer(p, box),
          told = name + ', ' + where;
        assert.ok(a.first, told + ': the scores stand before the range');
        assert.equal(a.rows.length, EXPECTED.length, told + ': ' + JSON.stringify(a.rows));
        EXPECTED.forEach(([label, figure], i) => {
          assert.ok(a.rows[i][0].startsWith(label), `${told}: ${label}, not ${a.rows[i][0]}`);
          assert.match(a.rows[i][1], figure, told + ': ' + label);
        });
        assert.ok(a.tabular, told + ': figures of one width');
        /* Side by side the labels start on one line and the figures on another. One below the other they start together. */
        for (const k of [0, 1])
          assert.equal(new Set(a.lined.map(x => x[k])).size, 1, told + ': ' + JSON.stringify(a.lined));
        /* In the usual type, and on a tablet in either type, nothing has to be scrolled for the number. On a phone in twice the type it stands no further than on the next screen. */
        const s = await seen(p, number);
        /* The web version has a line at the top that says it is a test, at least 45 points high on the smallest phone and in large type. The app has no such line. Since December 28, 2026 the score stands above the range, so there the range begins in view and ends that much lower. */
        const line = WEB && where === 'charge' && (big || h === 568) ? 45 : 0;
        if (!big || w > 500)
          assert.ok(
            s.free || (line && s.bottom - line < h - 64),
            `${told}: the range is not in the first view, it stands at ${s.top} to ${s.bottom}`,
          );
        else assert.ok(s.bottom < 2 * h, `${told}: the range stands at ${s.top}`);
      }
      await close(p);
    }
  });
  test('C08 beside each other the numbers stand alone, and every note has the whole width and the name of its side', async () => {
    for (const [w, h, big] of [
      [390, 844, 0],
      [320, 568, 0],
      [820, 1180, 0],
      [390, 844, 200],
    ]) {
      const p = await at(w, h, big),
        size = [w, h, big].join(' ');
      await seed(p, OFFER());
      await tab(p, 'Case');
      await p.locator('button.row', { hasText: 'What the offer changes' }).click();
      await p.waitForSelector('.sheet [data-id=side-by-side]');
      await unfoldSheet(p);
      const rows = await p.evaluate(() =>
        [...document.querySelectorAll('.cmp-row')].map(r => ({
          label: r.querySelector('h4').innerText,
          sides: [...r.querySelectorAll('.two-up > div')].map(d => d.innerText.replace(/\s+/g, ' ').trim()),
          small: r.querySelectorAll('.two-up small').length,
          wide: r.clientWidth,
          nums: getComputedStyle(r.querySelector('.two-up b')).fontVariantNumeric,
          notes: [...r.querySelectorAll(':scope > p')].map(n => [
            n.innerText.replace(/\s+/g, ' ').trim(),
            n.clientWidth,
          ]),
        })),
      );
      const range = rows.find(r => /range for the minimum/.test(r.label));
      /* DUI, highest rate, second offense: 4 to 7 months at a score of 1. Theft of the third degree: 2 to 5. Together 6 to 12. */
      assert.match(plain(range.sides[1]), /^Offer 4 to 7 months concurrent 6 to 12 months consecutive$/, size);
      for (const r of rows) {
        assert.equal(r.small, 0, size + ', a note in a narrow column under ' + r.label);
        assert.match(r.nums, /tabular-nums/, size);
        for (const [t, wide] of r.notes) assert.ok(wide > r.wide * 0.95, `${size}: “${t}” has ${wide} of ${r.wide}`);
      }
      /* The caveat that turns the recommendation around: barred beside the assault as charged, open in the offer. */
      const say = range.notes.map(n => plain(n[0]));
      assert.ok(
        say.some(t =>
          /^As charged\. Charges \d and \d: probation with restrictive conditions \(RC\) is barred by a conviction here/.test(
            t,
          ),
        ),
        size + ': ' + say.join(' / '),
      );
      assert.ok(
        say.some(t =>
          /^Offer\. Charges \d and \d: probation with restrictive conditions \(RC\) may be allowed instead, if eligible\.$/.test(
            t,
          ),
        ),
        size + ': ' + say.join(' / '),
      );
      await close(p);
    }
  });
  test('C04 each of the five scores can be brought into view and chosen, in every size and type', async () => {
    for (const [w, h, big, name] of EACH) {
      const p = await at(w, h, big);
      await seed(p, demo({ charges: [charge('a1', 430)], prs: '0' }));
      const row = async (where, box) => {
        assert.equal(await p.locator(box + ' .prs [role=radio]').count(), 5, name + ', ' + where);
        for (const n of [4, 3, 2, 1, 0]) {
          const one = p.locator(box + ' .prs [role=radio]').nth(n);
          await one.scrollIntoViewIfNeeded();
          const s = await seen(p, box + ' .prs [role=radio]', n);
          assert.ok(
            s.free && s.left >= 0 && s.right <= w,
            `${name}, ${where}: score ${n} stands at ${JSON.stringify(s)}`,
          );
          assert.ok(s.w >= 44 && s.h >= 44, `${name}, ${where}: score ${n} is ${s.w} by ${s.h}`);
          await one.click();
          assert.equal(await one.getAttribute('aria-checked'), 'true', `${name}, ${where}: score ${n}`);
        }
      };
      await tab(p, 'Case');
      await openScore(p);
      await row('Case', '.case');
      await p.locator('.line-main').first().click();
      await p.waitForSelector('.detail .prs');
      await row('charge', '.detail');
      /* § 3921(a) is an F-3 with a gravity score of 8, and the review reads 1 to 4 months in the matrix at a score of 0. */
      assert.match(plain(await p.locator('.detail .big').innerText()), /^1–4 months/, name);
      await close(p);
    }
  });
  test('C04 a score that is tapped stays under the finger while the answer above it changes', async () => {
    for (const [w, h, big, name] of EACH) {
      const p = await at(w, h, big);
      await look(p, 'dui 2nd offense highest');
      await p.waitForSelector('.detail .prs');
      const box = n => seen(p, '.detail .prs [role=radio]', n);
      for (const n of [1, 4, 0, 3, 4, 2]) {
        await p.locator('.detail .prs [role=radio]').nth(n).scrollIntoViewIfNeeded();
        await p.waitForTimeout(60);
        const was = await box(n);
        await p.mouse.click((was.left + was.right) / 2, (was.top + was.bottom) / 2);
        await p.waitForTimeout(160);
        const now = await box(n);
        /* Since December 28, 2026 the page moves where the new range would stand outside the view, and only as far as it takes to show the range with its name. The name was once left behind the bar. */
        const lead = await p.evaluate(() => {
          const r = document.querySelector('.detail .range .lead').getBoundingClientRect(),
            bar = document.querySelector('.detail .bar').getBoundingClientRect().bottom,
            tabs = document.querySelector('.tabs').getBoundingClientRect(),
            low = tabs.width > tabs.height ? tabs.top : innerHeight;
          return { above: r.top - bar, below: low - r.bottom, high: r.height, room: low - bar, bar };
        });
        assert.ok(
          /* In the largest type on the smallest phone the score and all of the range do not fit together. Then the score that was pressed stands right under the bar, and the name and the number of the range under it. */
          lead.above > -1.5 && (lead.below > -1.5 || lead.high > lead.room || (big && now.top - lead.bar < 24)),
          `${name}: the range is out of view after score ${n}, ${JSON.stringify(lead)}`,
        );
        assert.ok(now.free, `${name}: score ${n} is no longer in view`);
        const moved = was.top - now.top;
        assert.ok(
          Math.abs(moved) < 1.5 || (moved > 0 && lead.below < 32),
          `${name}: score ${n} went from ${was.top} to ${now.top}, ${JSON.stringify(lead)}`,
        );
      }
      await close(p);
    }
  });

  /* ---- the matrix [C04] ---- */
  /* The whole matrix as it was typed from the official pages for item 23: { '9': ['3-6 (RC)', …] }. */
  const PRINTED = Object.fromEntries(
    fs
      .readFileSync('tests/fixtures/matrix-303a.14.txt', 'utf8')
      .split('\n')
      .filter(l => l.trim() && !l.startsWith('#'))
      .map(l => l.split('|').map(x => x.trim()))
      .map(([ogs, ...cells]) => [ogs, cells.map(c => c.split(' ~')[0])]),
  );
  /* The figures of a cell in the order they are printed, whatever words stand around them. */
  const figures = t => plain(t).match(/\d+/g) || [];
  /* The cell that is chosen, the two headers that name it, and whether each can be seen now. */
  const chosen = p =>
    p.evaluate(() => {
      const cell = document.querySelector('.mx [aria-current]') || document.querySelector('.mx .marked');
      if (!cell) return null;
      const flat = e =>
          e.innerText
            .replace(/[\u2060\u200b]/g, '')
            .replace(/\s+/g, ' ')
            .trim(),
        [, ogs, prs] = cell.getAttribute('aria-label').match(/^OGS (\w+), PRS (\d)/),
        row = cell.closest('tr, li').querySelector('th, b'),
        column = [...document.querySelectorAll('.mx thead th, .mx-score [role=radio]')]
          .filter(e => e.getClientRects().length)
          .find(e => flat(e).endsWith(prs)),
        free = e => {
          const r = e.getBoundingClientRect(),
            x = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
          return r.top >= 0 && r.left >= 0 && r.right <= innerWidth && !!x && (e.contains(x) || x.contains(e));
        },
        cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true }),
        light = c => {
          cv.fillStyle = c;
          cv.fillRect(0, 0, 1, 1);
          const [r, g, b] = [...cv.getImageData(0, 0, 1, 1).data].map(v =>
            v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4,
          );
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        },
        /* The darkest and the lightest ground behind a header against the page: 1 means no mark at all. */
        mark = e =>
          Math.max(
            ...[e, ...e.querySelectorAll('*')]
              .map(x => getComputedStyle(x).backgroundColor)
              .filter(c => !/, 0\)$|transparent/.test(c))
              .map(c => {
                const [a, b] = [light(c), light(getComputedStyle(document.body).backgroundColor)].sort((m, n) => n - m);
                return (a + 0.05) / (b + 0.05);
              }),
            1,
          );
      return {
        id: cell.dataset.id,
        said: cell.getAttribute('aria-label'),
        row: flat(row),
        column: flat(column).slice(-1),
        free: { cell: free(cell), row: free(row), column: free(column) },
        /* How many points of the cell the header of its column covers. The middle of a cell can be free while its first line is not. */
        covered: Math.max(0, Math.round(column.getBoundingClientRect().bottom - cell.getBoundingClientRect().top)),
        mark: { row: mark(row), column: mark(column) },
      };
    });
  const form = async (p, name) => {
    const one = p.locator('.mx-form').getByRole('radio', { name, exact: true });
    if ((await one.getAttribute('aria-checked')) !== 'true') await one.click();
    await p.waitForTimeout(60);
  };
  test('C04 the matrix opens at the first charge, with the headers of its row and its column in view and marked', async () => {
    for (const [w, h, big, name] of EACH)
      for (const scheme of ['light', 'dark']) {
        const p = await at(w, h, big, { scheme });
        await seed(p, OFFER());
        await tab(p, 'Matrix');
        await p.waitForTimeout(200);
        const c = await chosen(p),
          told = `${name}, ${scheme}: ${JSON.stringify(c)}`;
        /* The first charge of the offer is the DUI at gravity score 9, and the score is 1. It is count 2 as filed and keeps that number. */
        assert.equal(c.id, 'm9-1', told);
        assert.match(
          c.said,
          /^OGS 9, PRS 1: 4 to 7 months, or probation with restrictive conditions, level C, charge 2/,
        );
        assert.deepEqual([c.row, c.column], ['9', '1'], told);
        assert.deepEqual(c.free, { cell: true, row: true, column: true }, told);
        /* A change of light and dark, not of color alone: at least 3 to 1 against the page. */
        assert.ok(c.mark.row >= 3 && c.mark.column >= 3, told);
        await close(p);
      }
  });
  test('C04 one score at a time makes a list in a single column, and all five scores can be read in it', async () => {
    for (const [w, h, big, name] of EACH) {
      const p = await at(w, h, big);
      await seed(p, OFFER());
      await tab(p, 'Matrix');
      await form(p, 'One score');
      for (const n of [1, 0, 2, 3, 4]) {
        const one = p.locator('.mx-score [role=radio]').nth(n);
        const s = await seen(p, '.mx-score [role=radio]', n);
        /* The row of scores stays at the top of the list, so a score is chosen without scrolling back. */
        assert.ok(s.free && s.w >= 44 && s.h >= 44, `${name}: score ${n} stands at ${JSON.stringify(s)}`);
        await one.click();
        await p.waitForTimeout(60);
        const list = await p.evaluate(() => {
          const flat = t => t.replace(/[\u2060\u200b]/g, '').replace(/\s+/g, ' '),
            broken = [],
            rows = [...document.querySelectorAll('.mx [data-id]')];
          for (const b of rows) {
            const walk = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
            for (let n = walk.nextNode(); n; n = walk.nextNode())
              for (const m of n.data.matchAll(/[^\s\u200b\u2060\u00a0\/–-]{2,}/g)) {
                const g = document.createRange();
                g.setStart(n, m.index);
                g.setEnd(n, m.index + m[0].length);
                if (new Set([...g.getClientRects()].filter(r => r.width > 0.5).map(r => Math.round(r.top))).size > 1)
                  broken.push(m[0]);
              }
          }
          return {
            rows: rows.map(b => [b.dataset.id, flat(b.closest('tr, li').innerText)]),
            left: new Set(rows.map(b => Math.round(b.getBoundingClientRect().left))).size,
            out: rows.some(b => b.getBoundingClientRect().left < 0 || b.getBoundingClientRect().right > innerWidth),
            wide: document.documentElement.scrollWidth - innerWidth,
            broken: [...new Set(broken)],
          };
        });
        assert.equal(list.rows.length, 38, `${name}, score ${n}`);
        assert.equal(list.left, 1, name + ': more than one column');
        assert.ok(!list.out && list.wide <= 0, name + ': the list moves sideways');
        assert.deepEqual(list.broken, [], `${name}, score ${n}: words cut in two`);
        for (const [id, words] of list.rows) {
          const [, ogs, prs] = id.match(/^m(\w+)-(\d)$/),
            print = PRINTED[ogs][n].replace(/\s*\(\d+-\d+\)$/, '');
          assert.equal(+prs, n);
          assert.ok(words.startsWith(ogs + ' '), `${name}: ${words}`);
          assert.deepEqual(
            figures(words.replace(/^\w+ /, '').replace(/Charge [\d, ]+$/, '')),
            figures(print),
            `${name}, OGS ${ogs}, PRS ${n}: “${words}”, printed as ${print}`,
          );
        }
        /* The chosen row stays where it is while the score changes. */
        const c = await chosen(p);
        assert.equal(c.id, 'm9-' + n, name);
        assert.deepEqual(c.free, { cell: true, row: true, column: true }, `${name}, score ${n}: ${JSON.stringify(c)}`);
      }
      await close(p);
    }
  });
  test('C04 where five columns are wider than the screen a button names the scores out of view and brings them in', async () => {
    for (const [w, h, big, name] of EACH) {
      const p = await at(w, h, big);
      await seed(p, OFFER());
      await tab(p, 'Matrix');
      await form(p, 'All five scores');
      await p.waitForTimeout(120);
      const inView = () =>
        p.evaluate(() =>
          [...document.querySelectorAll('.mx thead th')].slice(1).flatMap((e, i) => {
            const r = e.getBoundingClientRect(),
              from = document.querySelector('.mx thead th').getBoundingClientRect().right;
            return r.left >= from - 2 && r.right <= innerWidth + 1 ? [i] : [];
          }),
        );
      const now = await inView(),
        more = p.locator('.mx-more');
      if (now.length === 5) assert.equal(await more.count(), 0, name + ': a button for nothing');
      else {
        assert.ok(big && w < 500, name + ': five columns do not fit in the usual type: ' + now);
        assert.match(
          plain(await more.innerText()),
          /^Show PRS (?:4|3 and 4|2 to 4|1 to 4)$/,
          name + ': ' + (await more.innerText()),
        );
        await more.scrollIntoViewIfNeeded();
        await more.click();
        await p.waitForTimeout(120);
        assert.ok((await inView()).includes(4), `${name}: score 4 is still out of view: ${await inView()}`);
        assert.match(
          plain(await more.innerText()),
          /^Show PRS (?:0|0 and 1|0 to 2|0 to 3)$/,
          name + ': ' + (await more.innerText()),
        );
        /* The column with the gravity scores stays at the left. */
        const s = await seen(p, '.mx thead th', 0);
        assert.ok(s.left >= -1 && s.left < 20, name + ': ' + JSON.stringify(s));
        await more.click();
        await p.waitForTimeout(120);
        assert.ok((await inView()).includes(0), name);
      }
      await close(p);
    }
  });
  test('C04 large type on a phone opens the matrix as the list, and the form that was chosen stays', async () => {
    for (const [w, h, big, name] of EACH) {
      const p = await at(w, h, big);
      await tab(p, 'Matrix');
      const cells = () => p.locator('.mx button').count();
      assert.equal(await cells(), big && w < 500 ? 38 : 190, name);
      await form(p, big && w < 500 ? 'All five scores' : 'One score');
      const now = await cells();
      assert.equal(now, big && w < 500 ? 190 : 38, name);
      await tab(p, 'Guide');
      await tab(p, 'Matrix');
      assert.equal(await cells(), now, name + ': the form was forgotten');
      await close(p);
    }
  });
  test('C04 the arrow keys move the chosen cell with its headers, and no header hides it', async () => {
    for (const [w, h, big, name] of EACH) {
      const p = await at(w, h, big);
      await seed(p, OFFER());
      await tab(p, 'Matrix');
      await form(p, 'All five scores');
      await p.locator('.mx [aria-current]').focus();
      let ogs = 9,
        prs = 1;
      for (const key of [
        'ArrowRight',
        'ArrowRight',
        'ArrowRight',
        ...Array(6).fill('ArrowUp'),
        'ArrowLeft',
        ...Array(9).fill('ArrowDown'),
      ]) {
        await p.keyboard.press(key);
        await p.waitForTimeout(40);
        if (key === 'ArrowUp') ogs++;
        if (key === 'ArrowDown') ogs--;
        if (key === 'ArrowRight') prs++;
        if (key === 'ArrowLeft') prs--;
        const c = await chosen(p),
          told = `${name}, ${key}: ${JSON.stringify(c)}`;
        assert.equal(c.id, `m${ogs}-${prs}`, told);
        assert.equal(await p.evaluate(() => document.activeElement.dataset.id), c.id, told);
        assert.deepEqual([c.row, c.column], [String(ogs), String(prs)], told);
        assert.deepEqual(c.free, { cell: true, row: true, column: true }, told);
        /* The words above the table take one line or three, and the headers stand under them. The cell keeps clear of where the headers are now [December 27]. */
        assert.ok(c.covered <= 1, `${told}: the header covers ${c.covered} points of the cell`);
      }
      await close(p);
    }
  });

  /* ---- two panes, turning, and larger type while the app is open [C05] ---- */
  /* The parts of the page that stand side by side now, each with the width its words have, measured in the type that is shown. */
  const beside = p =>
    p.evaluate(() => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize),
        all = [...document.querySelectorAll('.pane, .cols > *')]
          .filter(e => e.innerText.trim())
          .map(e => ({ e, r: e.getBoundingClientRect(), s: getComputedStyle(e) })),
        next = (a, b) =>
          a.e.parentElement === b.e.parentElement &&
          (a.r.right <= b.r.left + 1 || b.r.right <= a.r.left + 1) &&
          a.r.top < b.r.bottom &&
          b.r.top < a.r.bottom;
      return all
        .filter(a => all.some(b => a !== b && next(a, b)))
        .map(({ e, r, s }) => ({
          rem: Math.round(((r.width - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight)) / rem) * 10) / 10,
          words: e.innerText.replace(/[\u2060\u200b]/g, '').replace(/\s+/g, ' '),
        }));
    });
  /* The smallest phone of the request shows 320 points, 288 of them without the margins. That is 18 times the usual size of the type. */
  const LEGIBLE = 18;
  test('C05 two panes stand side by side only where both can be read, and larger type brings one page back', async () => {
    for (const [w, h, big, name] of EACH) {
      const p = await at(w, h, big);
      await seed(p, OFFER());
      await tab(p, 'Case');
      const two = !big && w > 500,
        all = await beside(p);
      assert.equal(all.length, two ? 2 : 0, `${name}, Case: ${JSON.stringify(all.map(x => x.rem))}`);
      if (two) {
        /* The charges with their numbers and the score are on the left, the totals and what can change them on the right. */
        /* The score went to the totals that rest on it on December 28, 2026. Under the charges stand the offer and the plea. */
        assert.match(
          all[0].words,
          /^Charges in the offer.*Count 2.*Count 3.*What the offer changes.*Plea colloquy/,
          name,
        );
        assert.match(
          all[1].words,
          /^Total exposure.*Prior record score.*What can change the totals.*What to do next.*Reports/,
          name,
        );
      }
      await p.locator('.line-main').nth(1).click();
      await p.waitForSelector('.detail');
      const open = await beside(p);
      assert.equal(
        open.length,
        !big && w === 1180 ? 2 : 0,
        `${name}, a charge: ${JSON.stringify(open.map(x => x.rem))}`,
      );
      for (const x of [...all, ...open]) assert.ok(x.rem >= LEGIBLE, `${name}: a column of ${x.rem} rem`);
      await close(p);
    }
  });
  test('C05 on a tablet the charges stay beside the totals while the longer column scrolls', async () => {
    for (const [w, h] of [
      [820, 1180],
      [1180, 820],
    ]) {
      const p = await at(w, h);
      await seed(
        p,
        demo({ charges: [charge('a1', 98), charge('a2', 595), charge('a3', 430)], profile: { gun: true } }),
      );
      await tab(p, 'Case');
      await p.locator('.outputs').scrollIntoViewIfNeeded();
      await p.waitForTimeout(80);
      const s = await seen(p, '.line-main', 2);
      assert.ok(s.free, `${w}x${h}: with the reports in view the third charge stands at ${s.top} to ${s.bottom}`);
      await close(p);
    }
  });
  /* With no day of the offense each row of a charge has two more lines, and on a tablet held on its side the window holds the charges and not all that stands under them. */
  test('C05 on a tablet every charge stays in view, and what stands under the charges can be reached', async () => {
    for (const [w, h] of [
      [820, 1180],
      [1180, 820],
    ])
      for (const day of ['', '2026-03-01'])
        for (const l of [
          [98, 595, 430],
          [85, 596, 123],
        ]) {
          const p = await at(w, h),
            name = `${w}x${h}, ${day || 'no day'}, charges ${l.join(', ')}`,
            all = async when => {
              for (const i of [0, 1, 2]) {
                const s = await seen(p, '.line-main', i);
                assert.ok(s.free, `${name}, ${when}: charge ${i + 1} stands at ${s.top} to ${s.bottom}`);
              }
            };
          await seed(
            p,
            demo({ charges: l.map((id, i) => charge('a' + i, id)), profile: { gun: true }, dates: { offense: day } }),
          );
          await tab(p, 'Case');
          await p.locator('.outputs').scrollIntoViewIfNeeded();
          await p.waitForTimeout(120);
          await all('the reports in view');
          /* A key moves on to the rows under the charges, and each comes into view. */
          for (const id of ['plea-facts', 'plea']) {
            await p.locator(`.acts [data-id=${id}]`).focus();
            await p.waitForTimeout(80);
            const s = await seen(p, `.acts [data-id=${id}]`);
            assert.ok(s.free, `${name}: the row ${id} has the focus at ${s.top} to ${s.bottom}`);
          }
          /* Back at the first charge, all of them stand as before. */
          await p.locator('.line-main').first().focus();
          await p.waitForTimeout(80);
          await all('the focus back');
          await close(p);
        }
  });
  /* Puts one control a little below the header, so that what is above it is out of view. */
  const put = async (one, below) => {
    await one.evaluate((e, y) => {
      const box = e.closest('.sheet-body, .page, .pane') || document.scrollingElement,
        top = box === document.scrollingElement ? 0 : box.getBoundingClientRect().top;
      box.scrollTop += e.getBoundingClientRect().top - top - y;
    }, below);
    await one.page().waitForTimeout(220);
    return one.evaluate(e => {
      const box = e.closest('.sheet-body, .page, .pane') || document.scrollingElement;
      return { y: e.getBoundingClientRect().top, at: box.scrollTop };
    });
  };
  const inView = one =>
    one.evaluate(e => {
      const r = e.getBoundingClientRect(),
        x = document.elementFromPoint(
          (r.left + r.right) / 2,
          Math.max(r.top + 4, (r.top + Math.min(r.bottom, innerHeight)) / 2),
        );
      return {
        top: r.top,
        bottom: r.bottom,
        high: innerHeight,
        free: !!x && (e.contains(x) || x.contains(e)) && r.top >= 0,
      };
    });
  /* From the first size to the second and back. The control that was in view stays in view, and the way back leads to the same point. */
  const turned = async (p, name, one, [w, h], [w2, h2], below, more) => {
    const was = await put(one, below);
    assert.ok(was.at > 60, `${name}: the page does not scroll, so this shows nothing`);
    await turn(p, w2, h2);
    const there = await inView(one);
    assert.ok(there.free, `${name}: after the turn it stands at ${JSON.stringify(there)}`);
    if (more) await more();
    await turn(p, w, h);
    const now = await one.evaluate(e => e.getBoundingClientRect().top);
    assert.ok(Math.abs(now - was.y) <= 2, `${name}: it went from ${was.y} to ${now} and back`);
    if (more) await more();
  };
  const TURNS = [
    [
      [390, 844],
      [844, 390],
    ],
    [
      [820, 1180],
      [1180, 820],
    ],
    [
      [1180, 820],
      [820, 1180],
    ],
  ].flatMap(([a, b]) => [0, 200].map(big => [a, b, big, `${a.join('x')} to ${b.join('x')}, ${big || 100}%`]));
  /* A long case: three charges, and rows for every area of consequences. */
  const LONG = o => demo({ charges: [charge('a1', 98), charge('a2', 2034), charge('a3', 595)], ...o });
  test('C05 turning the device keeps the open charge, its score and the place on its page', async () => {
    for (const [a, b, big, name] of TURNS) {
      const p = await at(...a, big);
      await seed(p, LONG());
      await tab(p, 'Case');
      await p.locator('.line-main').nth(2).click();
      await p.waitForSelector('.detail');
      const said = () => p.locator('.detail h1').innerText(),
        title = await said();
      await unfold(p);
      /* Under the lines at the top. The web version has one more of them. */
      const row = p.locator('.detail button.row', { hasText: 'Immigration' }).first(),
        below = 130 + (await p.evaluate(() => document.querySelector('.strip')?.offsetHeight || 0));
      await turned(p, name, row, a, b, below, async () => {
        assert.equal(await said(), title, name);
        assert.equal(plain(await p.locator('.detail .hero .prs [aria-checked=true] .n').innerText()), '1', name);
      });
      await close(p);
    }
  });
  test('C05 turning the device keeps the place in Case, in the results of a search with their words and focus, and in Court view', async () => {
    for (const [a, b, big, name] of TURNS) {
      const p = await at(...a, big);
      await seed(p, LONG());
      await tab(p, 'Case');
      await openAreas(p);
      await turned(p, name + ', Case', p.locator('.case button.row', { hasText: 'Immigration' }).first(), a, b, 130);
      await tab(p, 'Charges');
      const field = p.locator('input[type=search]');
      await field.fill('theft');
      await showAll(p);
      await field.focus();
      await turned(p, name + ', results', p.locator('.results .line-main').nth(6), a, b, 160, async () => {
        assert.equal(await field.inputValue(), 'theft', name);
        assert.equal(
          await p.evaluate(() => document.activeElement.type),
          'search',
          name + ': the field lost the focus',
        );
      });
      await tab(p, 'Case');
      await court(p);
      await p.locator('.court [aria-label=Next]').click();
      /* Where two columns stand side by side nobody can tell which one is being read, but the line that was checked last is known. */
      const line = p.locator('.court .page').nth(1).locator('.say-main').nth(6);
      await line.click();
      await turned(p, name + ', Court view', line, a, b, 200, async () =>
        assert.match(plain(await p.locator('.court > header b').innerText()), /^Charge 2 of 3$/, name),
      );
      await close(p);
    }
  });
  test('C05 turning the device keeps an open sheet, the answers in it that are not saved, and the chosen cell of the matrix', async () => {
    for (const [a, b, big, name] of TURNS) {
      const p = await at(...a, big);
      await seed(p, LONG());
      await tab(p, 'Case');
      await p.locator('[data-id=about]').click();
      await p.waitForSelector('.sheet');
      const yes = p.locator('.sheet [data-id=ask-gun]').getByRole('radio', { name: 'Yes', exact: true });
      await yes.click();
      await turn(p, ...b);
      const still = async () => {
        assert.equal(await yes.getAttribute('aria-checked'), 'true', name + ': the answer is gone');
        assert.ok(
          await p.evaluate(() => !!document.activeElement.closest('.sheet')),
          name + ': the focus left the sheet',
        );
        assert.ok((await inView(yes)).free, `${name}: the answer stands at ${JSON.stringify(await inView(yes))}`);
      };
      await still();
      await turn(p, ...a);
      await still();
      await p.keyboard.press('Escape');
      await discard(p); // it asks first since December 30, 2026
      await tab(p, 'Matrix');
      const cell = p.locator('[data-id="m5-1"]');
      await cell.click();
      await p.waitForSelector('.sheet');
      await p.keyboard.press('Escape');
      await p.waitForSelector('.sheet', { state: 'detached' });
      for (const [w, h] of [b, a]) {
        await turn(p, w, h);
        assert.equal(await cell.getAttribute('aria-current'), 'true', name);
        const c = await chosen(p);
        assert.deepEqual(c.free, { cell: true, row: true, column: true }, `${name}, ${w}x${h}: ${JSON.stringify(c)}`);
      }
      await close(p);
    }
  });
  test('C05 on a slow device, whose frames come late, the answer that was tapped stays in view through a turn', async () => {
    for (const [a, b, big, name] of TURNS) {
      const p = await at(...a, big);
      await seed(p, LONG());
      await p.evaluate(() => {
        const raf = window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame = f => raf(() => setTimeout(() => raf(f), 110));
      });
      await tab(p, 'Case');
      await p.locator('[data-id=about]').click();
      await p.waitForSelector('.sheet');
      const yes = p.locator('.sheet [data-id=ask-gun]').getByRole('radio', { name: 'Yes', exact: true });
      for (const [w, h] of [b, a, b, a]) {
        /* Tapped, and turned at once. */
        await yes.click();
        await turn(p, w, h);
        await p.waitForTimeout(700);
        const now = await inView(yes);
        assert.ok(now.free, `${name}, at ${w}x${h}: the answer stands at ${JSON.stringify(now)}`);
      }
      await close(p);
    }
  });
  test('C05 type that grows or shrinks while the app is open keeps the place', async () => {
    for (const [w, h] of SIZES) {
      const p = await at(w, h);
      await seed(p, LONG());
      await tab(p, 'Case');
      const type = async n => {
          await p.evaluate(n => document.documentElement.style.setProperty('font-size', n + '%', 'important'), n);
          await p.waitForTimeout(200);
        },
        grow = async (name, one, below) => {
          const was = await put(one, below);
          for (const n of [200, 135]) {
            await type(n);
            const s = await inView(one);
            assert.ok(s.free, `${w}x${h}, ${name}, ${n}%: it stands at ${JSON.stringify(s)}`);
          }
          await type(100);
          const now = await one.evaluate(e => e.getBoundingClientRect().top);
          assert.ok(Math.abs(now - was.y) <= 2, `${w}x${h}, ${name}: from ${was.y} to ${now}`);
        };
      /* Under the lines at the top. The web version has one more of them. */
      const below = 120 + (await p.evaluate(() => document.querySelector('.strip')?.offsetHeight || 0));
      await openAreas(p);
      await grow('Case', p.locator('.case button.row', { hasText: 'Immigration' }).first(), below);
      await p.locator('.line-main').nth(2).click();
      await p.waitForSelector('.detail');
      await unfold(p);
      await grow('a charge', p.locator('.detail button.row', { hasText: 'Immigration' }).first(), below);
      await close(p);
    }
  });
  /* ---- what is said [C07] ----
     Names, roles and live regions are read from the browser's own accessibility tree (tree.mjs). Nobody has heard a screen reader here. */
  /* What the app still had to write would take the place of the new case. */
  const again = async (p, c) => {
    await p.waitForTimeout(450);
    await seed(p, c);
  };
  const names = async (p, role) => (await tree(p, eng)).filter(n => n.role === role).map(n => n.name);
  /* Every one of the words, in this order. */
  const inOrder = (name = '', words, who) => {
    let from = 0;
    for (const w of words) {
      const i = name.toLowerCase().indexOf(w.toLowerCase(), from);
      assert.ok(i >= 0, `${who}: “${w}” is missing or out of order in “${name}”`);
      from = i + w.length;
    }
  };
  /* Worked out by hand at a prior record score of 1, 204 Pa. Code § 303a.14.
     Offer: DUI, highest rate, second offense, gravity score 9, and theft of more than $2,000 up to $25,000, an F-3 with gravity score 8.
     As charged: aggravated assault, 18 and 3 more for the weapon that was used, the same DUI, and retail theft over $1,000, an F-3 with gravity score 7.
     Maximum terms: 18 Pa.C.S. §§ 1103(1), 1103(3) and 1104(1). At least 90 days on the DUI: 75 Pa.C.S. § 3804(c)(2)(i). The assault closes restrictive conditions on the other two: 42 Pa.C.S. §§ 9802, 9804. */
  const SAID = {
    offer: [
      ['Offer', 'original count 2', 'DUI', 'highest rate', 'Prior record score 1', 'shared', '4 to 7 months'].concat([
        'restrictive conditions if eligible',
        'mandatory minimum 90 days',
        'maximum 5 years',
      ]),
      ['Offer', 'original count 3', 'Theft', 'Prior record score 1', 'shared', '2 to 5 months'].concat([
        'restrictive conditions if eligible',
        'no mandatory minimum',
        'maximum 7 years',
      ]),
    ],
    charged: [
      ['As charged', 'charge 1', 'Aggravated assault', 'Prior record score 1', 'shared', '66 to 78 months'].concat([
        'restrictive conditions are not in this range',
        'mandatory minimum depends',
        'maximum 20 years',
      ]),
      ['As charged', 'charge 2', 'DUI', 'Prior record score 1', 'shared', '4 to 7 months'].concat([
        'restrictive conditions barred unless waived',
        'mandatory minimum 90 days',
        'maximum 5 years',
      ]),
      ['As charged', 'charge 3', 'Retail theft', 'Prior record score 1', 'shared', '1 to 4 months'].concat([
        'restrictive conditions barred unless waived',
        'no mandatory minimum',
        'maximum 7 years',
      ]),
    ],
  };
  test('C07 a charge on Case is named with its side, original count, score, range and unit, floor, maximum and restrictive conditions', async () => {
    const p = await open();
    for (const side of ['offer', 'charged']) {
      await again(p, { ...OFFER(), side });
      await tab(p, 'Case');
      const rows = (await names(p, 'button')).filter(
        n => /DUI|assault|theft/i.test(n) && /Prior record score/i.test(n),
      );
      assert.equal(rows.length, SAID[side].length, side + ': ' + JSON.stringify(rows));
      SAID[side].forEach((words, i) => inOrder(rows[i], words, `${side}, row ${i + 1}`));
      const tabs = (await names(p, 'button')).filter(n => /^Case, /.test(n));
      assert.deepEqual(tabs, [side === 'offer' ? 'Case, offer, 2 charges' : 'Case, as charged, 3 charges']);
    }
    await close(p);
  });
  test('C07 whatever a row shows is in its name, also for a charge that is not counted', async () => {
    const p = await open();
    await seed(p, {
      ...OFFER(),
      side: 'charged',
      charges: [
        charge('a1', 2034, {}, { count: '4', own: '0' }),
        charge('a2', 2034, {}, { outcome: 'merged' }),
        charge('a3', 430, { dw: 'used' }),
      ],
    });
    await tab(p, 'Case');
    const shown = await p.locator('.case .line-main').evaluateAll(l =>
      l.map(b => [
        b.getAttribute('aria-label') || b.textContent,
        /* what is not already said with the figures */
        [...b.querySelectorAll('.soft, .twin')].map(e => e.textContent),
      ]),
    );
    const flat = t => plain(t).replace(/\.$/, '');
    assert.ok(shown.some(([, l]) => l.length > 0));
    for (const [name, lines] of shown)
      for (const t of lines) assert.ok(flat(name).includes(flat(t)), `“${t}” is not in “${name}”`);
    await close(p);
  });
  test('C07 an open charge names its side and original count in its heading, and no screen leaves a range in signs', async () => {
    const p = await open();
    await seed(p, OFFER());
    await tab(p, 'Case');
    /* “4–7”, “4–7 RC” or “24 P” by themselves, or a dash before the unit. A dash between two sections of a statute, such as “3803–3804”, is not a range of months. */
    const signs = async where => {
      const bad = (await tree(p, eng))
        .map(n => n.name)
        .filter(t => /^\d{1,3}[–-]\d{1,3}(?: RC)?$|^\d+ P$|\d[–-]\d+ (?:months|days|RC|P)\b|(?:^|[^(])\bRC\b/.test(t));
      assert.deepEqual([...new Set(bad)], [], where);
    };
    await signs('Case');
    await p.locator('.line-main').first().click();
    await p.waitForSelector('.detail');
    inOrder((await names(p, 'heading'))[0], ['Offer', 'original count 2', 'DUI', 'highest rate'], 'the heading');
    await signs('a charge');
    await p.locator('.detail .prs button').nth(2).click();
    await p.waitForSelector('.sheet');
    await signs('the question about the score');
    await p.keyboard.press('Escape');
    await p.waitForSelector('.sheet', { state: 'detached' });
    await p.locator('.back').click();
    await p.locator('button.row', { hasText: 'What the offer changes' }).click();
    await p.waitForSelector('.sheet');
    await signs('the comparison');
    await p.keyboard.press('Escape');
    await p.waitForSelector('.sheet', { state: 'detached' });
    await court(p);
    for (const n of [1, 2, 3, 4]) {
      if (n > 1) await p.locator('.court [aria-label=Next]').click();
      await p.waitForTimeout(120);
      await signs('Court view, page ' + n);
    }
    await p.keyboard.press('Escape');
    await p.waitForSelector('.court', { state: 'detached' });
    await tab(p, 'Charges');
    await find(p, 'dui second');
    await signs('the results of a search');
    await close(p);
  });
  test('C07 Next and Previous in Court view say which charge they lead to, and the page says which one it is', async () => {
    const p = await open();
    await seed(p, OFFER());
    await tab(p, 'Case');
    await court(p);
    const at = async () => {
        const l = await tree(p, eng),
          name = re => l.filter(n => n.role === 'button' && re.test(n.name)).map(n => n.name);
        return {
          next: name(/^Next/),
          previous: name(/^Previous/),
          group: l.map(n => n.name).filter(t => /^Offer, /.test(t)),
        };
      },
      next = p.locator('.court [aria-label=Next]');
    let s = await at();
    inOrder(s.next[0], ['Next', 'theft', 'original count 3'], 'page 1');
    assert.deepEqual(s.previous, ['Previous']);
    assert.ok(
      s.group.some(t => /^Offer, original count 2, DUI/.test(t)),
      JSON.stringify(s.group),
    );
    await next.click();
    await p.waitForTimeout(200);
    s = await at();
    inOrder(s.previous[0], ['Previous', 'DUI', 'original count 2'], 'page 2');
    inOrder(s.next[0], ['Next', 'total exposure'], 'page 2');
    assert.ok(
      s.group.some(t => /^Offer, original count 3, Theft/.test(t)),
      JSON.stringify(s.group),
    );
    await next.click();
    await p.waitForTimeout(200);
    s = await at();
    inOrder(s.previous[0], ['Previous', 'theft', 'original count 3'], 'page 3');
    inOrder(s.next[0], ['Next', 'plea colloquy'], 'page 3');
    await next.click();
    await p.waitForTimeout(200);
    s = await at();
    inOrder(s.previous[0], ['Previous', 'total exposure'], 'page 4');
    assert.deepEqual(s.next, ['Next']);
    await close(p);
  });
  test('C07 the button that adds a line says what it adds and to which side', async () => {
    const p = await open();
    for (const [side, to] of [
      ['offer', 'to the offer'],
      ['charged', 'to the case'],
    ]) {
      await again(p, { ...OFFER(), side });
      await tab(p, 'Charges');
      await find(p, 'dui second');
      await p.locator('.results .chip', { hasText: 'Highest' }).click();
      const add = (await names(p, 'button')).filter(n => /^Add /.test(n));
      inOrder(add[0], ['Add', '§ 3802(c)', 'highest rate', '2nd offense', 'M1', to], side);
      assert.ok(
        add.every(n => n.endsWith(to)),
        add.join(' / '),
      );
      await tab(p, 'Case');
      assert.ok((await names(p, 'button')).includes('Add a charge ' + to), side);
    }
    await close(p);
  });
  /* One change of one live region, with these words in it. */
  const once = (said, words, who) => {
    if (process.env.SAY) console.log(`   [${eng}] ${who}: ${said.join(' /// ')}`);
    assert.equal(said.length, 1, `${who}: said ${said.length} times: ${JSON.stringify(said, null, 1)}`);
    inOrder(said[0], words, who);
    assert.doesNotMatch(said[0], /\d[–-]\d+ (?:months|RC)/, who);
  };
  test('C07 a new score or a new fact on a charge is answered with one result, once', async () => {
    const p = await open();
    await look(p, 'dui second');
    await p.locator('.detail .back').click();
    await p.locator('.results .chip', { hasText: 'Highest' }).click();
    await p.locator('.results .line-main').first().click();
    await p.waitForSelector('.detail');
    const pick = n => () => p.locator('.detail .prs button').nth(n).click();
    await unfold(p, 'facts');
    await pick(1)();
    /* Gravity score 9 at 2, then 9 and 3 more for a weapon that was used, at 2. */
    once(
      await heard(p, pick(2)),
      ['Prior record score 2', '5 to 8 months', 'if eligible', '90 days', '5 years'],
      'score',
    );
    once(
      await heard(p, () => p.locator('.weapon').getByRole('radio', { name: /^Used/ }).click()),
      ['Prior record score 2', '16 to 22 months', '90 days', '5 years'],
      'weapon',
    );
    /* The same answer again changes nothing. */
    assert.deepEqual(await heard(p, () => p.locator('.weapon').getByRole('radio', { name: /^Used/ }).click()), []);
    await close(p);
  });
  test('C07 a change of the case is answered with one message that holds the new totals', async () => {
    const p = await open();
    await seed(p, OFFER());
    await tab(p, 'Case');
    await openScore(p);
    /* 5 to 8 and 3 to 6 months at a score of 2. Together the higher one, one after the other 8 to 14. Maximum 7 years, or 5 and 7. Since December 28, 2026 the range is said first and the maximum after it, in the order of the screen. */
    once(
      await heard(p, async () => {
        await p.locator('.case .prs button').nth(2).click();
        await p.locator('.sheet .btn', { hasText: /^Change 5 charges/ }).click();
      }),
      ['Score 2', 'offer', '5 to 8 months', '8 to 14 months', '7 years', '12 years', '90 days'],
      'the case score',
    );
    await again(p, OFFER());
    await tab(p, 'Case');
    /* The offer keeps the numbers of the filed charges, so the row is found by its name. The way out stands on the row itself [C06]. */
    const gone = await heard(p, () =>
      p.getByRole('button', { name: /^Remove from offer, charge \d, Theft by unlawful/ }).click(),
    );
    once(gone, ['Theft', 'removed from the offer', '4 to 7 months', '5 years', '90 days'], 'one charge out');
    assert.doesNotMatch(gone[0], /12 years|7 years/);
    once(
      await heard(p, () => p.locator('.taken-out .undo').click()),
      ['Theft', 'back in the offer', '4 to 7 months', '6 to 12 months', '7 years', '12 years'],
      'and back',
    );
    /* The other side: 66 to 78 months, or 71 to 89 with the other two after it; 20 years, or 32. */
    once(
      await heard(p, () => p.locator('.case .segmented').getByRole('radio', { name: 'As charged' }).click()),
      ['total exposure', '66 to 78 months', '71 to 89 months', '20 years', '32 years', '90 days'],
      'the other side',
    );
    await close(p);
  });
  test('C07 adding a charge and taking it back is said once, with where it went', async () => {
    const p = await open();
    await seed(p, OFFER());
    await tab(p, 'Charges');
    await find(p, 'burglary');
    await p.waitForTimeout(300);
    once(await heard(p, () => p.locator('.results .add').first().click()), ['added to the offer'], 'from the results');
    once(await heard(p, () => p.locator('.results .added .link').click()), ['burglary', 'out of the offer'], 'undo');
    await p.locator('.results .line-main').first().click();
    await p.waitForSelector('.detail');
    once(
      await heard(p, () => p.locator('.detail .act', { hasText: 'Add to offer' }).click()),
      ['added to the offer'],
      'from the charge',
    );
    await close(p);
  });
  test('C07 the score helper says the number of convictions and the score together, once', async () => {
    const p = await open();
    await seed(p, OFFER());
    await tab(p, 'Case');
    await openScore(p);
    await p.locator('.case .link', { hasText: 'Work it out' }).click();
    await p.waitForSelector('.sheet');
    const more = () => p.getByRole('button', { name: 'One more, Group 1' }).click();
    /* One or two convictions in group 1 make a score of 1, three make 2: 204 Pa. Code § 303a.4. */
    for (const [n, score] of [
      [1, 1],
      [2, 1],
      [3, 2],
    ])
      once(await heard(p, more), ['Group 1', String(n), 'Prior record score ' + score], n + ' convictions');
    await close(p);
  });
  test('C07 a turned page of Court view is said once: which charge, and its answer', async () => {
    const p = await open();
    await seed(p, OFFER());
    await tab(p, 'Case');
    await court(p);
    const next = () => p.locator('.court [aria-label=Next]').click();
    /* In the order of the page: the maximum stands right under the range. */
    const page2 = [...SAID.offer[1].slice(0, 6), 'maximum 7 years', 'no mandatory minimum', 'restrictive conditions'];
    once(await heard(p, next), page2, 'page 2');
    once(
      await heard(p, next),
      ['total exposure', 'offer', '4 to 7 months', '6 to 12 months', '7 years', '12 years'],
      'page 3',
    );
    once(await heard(p, next), ['plea colloquy'], 'page 4');
    /* Stepping with the keyboard keeps the focus on the button, and the page is said all the same. */
    await p.locator('.court [aria-label=Previous]').focus();
    await p.keyboard.press('Enter');
    await p.waitForTimeout(300);
    once(await heard(p, () => p.keyboard.press('Enter')), page2, 'back to page 2');
    await close(p);
  });
  test('C07 a search says how much it found once, after the typing, and coming back to it says nothing', async () => {
    const p = await open(),
      field = p.locator('input[type=search]');
    await field.click();
    const typed = await heard(p, () => field.pressSequentially('dui second', { delay: 70 }), 1700);
    once(typed, ['choose the tier', 'lines'], 'typed');
    const lines = +/(\d+) lines/.exec(typed[0])[1],
      chosen = await heard(p, () => p.locator('.results .chip', { hasText: 'Highest' }).click(), 1700);
    once(chosen, ['lines'], 'a tier');
    assert.ok(+/(\d+) lines/.exec(chosen[0])[1] < lines);
    assert.deepEqual(
      await heard(
        p,
        async () => {
          await p.locator('.results .line-main').first().click();
          await p.waitForSelector('.detail');
          await p.waitForTimeout(1200);
          await p.locator('.detail .back').click();
          await p.waitForSelector('.detail', { state: 'detached' });
        },
        1700,
      ),
      [],
    );
    await close(p);
  });
  test('C07 beside each other, the side that was changed gives the result, and only that one', async () => {
    const p = await at(1180, 820);
    await seed(p, OFFER());
    await tab(p, 'Case');
    await p.locator('.line-main').first().click();
    await p.waitForSelector('.pane.main .detail');
    await openScore(p);
    await unfold(p, 'facts');
    const inCase = await heard(p, async () => {
      await p.locator('.case .prs button').nth(2).click();
      await p.locator('.sheet .btn', { hasText: /^Change 5 charges/ }).click();
    });
    once(inCase, ['total exposure', '5 to 8 months', '8 to 14 months'], 'in the case');
    /* 9 and 3 more, at 2 */
    const onCharge = await heard(p, () => p.locator('.detail .weapon').getByRole('radio', { name: /^Used/ }).click());
    once(onCharge, ['Prior record score 2', '16 to 22 months', '90 days', '5 years'], 'on the charge');
    assert.doesNotMatch(onCharge[0], /total exposure/i);
    await close(p);
  });
  test('C07 no result of one charge is said on another one, and none stays behind', async () => {
    const p = await open();
    await seed(p, OFFER());
    await tab(p, 'Case');
    /* The result of the edit was still waiting when the next charge was opened. */
    const said = await heard(p, async () => {
      await p.locator('.line-main').first().click();
      await p.waitForSelector('.detail');
      await unfold(p, 'facts');
      await p.locator('.weapon').getByRole('radio', { name: /^Used/ }).click();
      await p.locator('.detail .back').click();
      await p.locator('.line-main').nth(1).click();
      await p.waitForSelector('.detail');
    });
    assert.deepEqual(said, []);
    await unfold(p, 'facts');
    once(
      await heard(p, () => p.locator('.weapon').getByRole('radio', { name: /^Used/ }).click()),
      ['Prior record score 1', '8 to 11 months', '7 years'],
      'theft, 8 and 3 more',
    );
    /* A result that anybody could still find at the end of the page a minute later would belong to an older answer. */
    await p.waitForFunction(
      () => [...document.querySelectorAll('[data-voice]')].every(e => !e.textContent.trim()),
      null,
      { timeout: 15000 },
    );
    await close(p);
  });
  test('C07 Save is answered once, Cancel and answers that are still a draft with nothing', async () => {
    const p = await open(),
      sheet = async id => {
        await p.locator(`[data-id=${id}]`).click();
        await p.waitForSelector('.sheet');
      },
      gone = () => p.waitForSelector('.sheet', { state: 'detached' });
    await seed(p, OFFER());
    await tab(p, 'Case');
    /* An answer about the person changes what is listed and none of the totals. */
    let said = await heard(p, async () => {
      await sheet('about');
      await p.locator('.sheet .tri [role=radio]').first().click();
      await p.waitForTimeout(700);
    });
    assert.deepEqual(said, [], 'a draft: ' + said.join(' / '));
    said = await heard(p, async () => {
      await p.locator('.sheet .btn', { hasText: 'Save' }).click();
      await gone();
    });
    once(said, ['Saved for this case'], 'answers about the person');
    assert.doesNotMatch(said[0], /exposure/i, 'totals that have not changed');
    said = await heard(p, async () => {
      await sheet('about');
      await p.locator('.sheet .tri [role=radio]').nth(1).click();
      await p.locator('.sheet .btn', { hasText: 'Cancel' }).click();
      await discard(p); // it asks first since December 30, 2026
    });
    assert.deepEqual(said, [], 'Cancel: ' + said.join(' / '));
    await close(p);
  });
  test('C07 on any screen there is one place that speaks, and it is within reach', async () => {
    const p = await open(),
      /* An engine builds its tree a moment after the page, later still on a busy machine. */
      live = async where => {
        let l = [];
        for (let i = 0; i < 4 && l.length !== 1; i++) {
          await p.waitForTimeout(150 * (i + 1));
          l = (await tree(p, eng)).filter(n => n.live !== 'off');
        }
        assert.deepEqual(
          l.map(n => n.live),
          ['polite'],
          where + ': ' + JSON.stringify(l),
        );
      };
    await seed(p, OFFER());
    await live('the list of charges');
    await tab(p, 'Case');
    await live('Case');
    await p.locator('.line-main').first().click();
    await p.waitForSelector('.detail');
    await live('a charge');
    await p.locator('.detail .link', { hasText: 'Work it out' }).click();
    await p.waitForSelector('.sheet');
    await live('the score helper');
    await p.keyboard.press('Escape');
    await p.waitForSelector('.sheet', { state: 'detached' });
    await p.locator('.back').click();
    await p.locator('[data-id=plea-facts]').click();
    await p.waitForSelector('.sheet');
    await live('the plea sheet');
    await p.keyboard.press('Escape');
    await p.waitForSelector('.sheet', { state: 'detached' });
    await court(p);
    await live('Court view');
    await close(p);
  });
  /* ---- every screen and sheet, in the four sizes, up to double type, light and dark [C04, C05] ---- */
  /* Runs inside the page, beside the audit of the walk. Looks for a word that is split, a choice whose words are cut off, a sheet with no room for what is in it, and bars that take the page away. */
  function room() {
    const out = [],
      dialog = document.querySelector('dialog[open]'),
      top = dialog || document.querySelector('.sheet') || document.querySelector('.court') || document.body,
      seen = e => {
        const r = e.getBoundingClientRect();
        return (
          r.width > 1.5 &&
          r.height > 1.5 &&
          getComputedStyle(e).visibility !== 'hidden' &&
          e.checkVisibility() &&
          !e.closest('[inert], .parts')
        );
      },
      all = [...top.querySelectorAll('*')].filter(seen),
      id = e =>
        e.localName +
        '.' +
        (e.className.baseVal ?? e.className) +
        ' “' +
        (e.innerText || '').slice(0, 40).replace(/\n/g, ' ') +
        '”',
      pen = document.createElement('canvas').getContext('2d'),
      wide = (t, e) => {
        const s = getComputedStyle(e);
        pen.font = [s.fontStyle, s.fontWeight, s.fontSize, s.fontFamily].join(' ');
        return pen.measureText(t).width + (parseFloat(s.letterSpacing) || 0) * t.length;
      },
      slides = e => {
        /* The pages of Court view stand side by side. Each of them has to hold its own words. */
        for (let n = e.parentElement; n && !n.matches('.page'); n = n.parentElement)
          if (/auto|scroll/.test(getComputedStyle(n).overflowX) && n.scrollWidth > n.clientWidth + 1) return true;
        return false;
      };
    for (const e of all)
      for (const n of e.childNodes)
        if (n.nodeType === 3 && !slides(e) && !e.closest('.sr, select'))
          /* A citation may break between two parentheses, as in § 303a.4(e)(7) and (ii). */
          for (const m of n.data.matchAll(/(?:[^\s\u200b\/\-–—)]|\)(?!\())+\)?/g)) {
            const g = document.createRange();
            g.setStart(n, m.index);
            g.setEnd(n, m.index + m[0].length);
            const r = [...g.getClientRects()].filter(x => x.width > 0.5);
            /* Only in running text may a word of 14 letters or more be divided. A device that knows how gives it a hyphen. */
            if (r.length > 1 && r.at(-1).top > r[0].bottom - 2 && (!e.closest('p, li, a') || m[0].length < 14))
              out.push(`the word “${m[0]}” is split: ${id(e)}`);
          }
    for (const e of all)
      if (e.matches('select')) {
        const s = getComputedStyle(e),
          t = e.selectedOptions[0]?.textContent || '',
          free = e.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight),
          tall = e.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom),
          copy = document.createElement('div');
        copy.style.cssText = `position: absolute; width: ${free}px; font: ${s.font}; line-height: ${s.lineHeight}; letter-spacing: ${s.letterSpacing}`;
        copy.textContent = t;
        e.parentElement.append(copy);
        const needs = copy.getBoundingClientRect().height;
        copy.remove();
        if (wide(t, e) > free + 1 && (s.whiteSpace !== 'normal' || needs > tall + 1))
          out.push(`a choice is cut off: “${t}” needs ${Math.round(wide(t, e))} of ${Math.round(free)}`);
      }
    /* A line about the test version, or about the age of the copy, stands over every page and every sheet. */
    const body = document.querySelector('.sheet-body'),
      under = innerHeight - (document.querySelector('.tops')?.getBoundingClientRect().bottom || 0);
    if (body && body.scrollHeight > body.clientHeight + 1 && body.clientHeight < under * 0.4)
      out.push(`a sheet leaves ${body.clientHeight} of ${Math.round(under)} for what is in it`);
    if (!body && !dialog) {
      /* What stands still while the page goes by. */
      const still = all.filter(
          e => /fixed|sticky/.test(getComputedStyle(e).position) && !e.closest('.sr') && !e.matches('.pane *'),
        ),
        rows = [];
      for (const e of still) {
        const r = e.getBoundingClientRect();
        if (r.width > innerWidth * 0.6 && r.top < innerHeight && r.bottom > 0)
          rows.push([Math.max(0, r.top), Math.min(innerHeight, r.bottom)]);
      }
      rows.sort((a, b) => a[0] - b[0]);
      let taken = 0,
        to = 0;
      for (const [a, b] of rows) {
        taken += Math.max(0, b - Math.max(a, to));
        to = Math.max(to, b);
      }
      if (taken > innerHeight * 0.5) out.push(`bars take ${Math.round(taken)} of ${innerHeight}`);
    }
    return out;
  }
  for (const [w, h] of SIZES)
    for (const [scheme, big] of [
      ['light', 0],
      ['dark', 0],
      ['light', 200],
      ['dark', 200],
    ])
      test(`C04 C05 every screen holds together: ${w}x${h}, ${scheme}, text at ${big || 100}%`, async () => {
        const p = await at(w, h, big, { scheme }),
          bad = [];
        for (const [name, go, back] of WALK) {
          await go(p);
          await p.waitForTimeout(80);
          for (const x of [...(await p.evaluate(`(${audit})(${big || 100})`)), ...(await p.evaluate(`(${room})()`))])
            bad.push(name + ': ' + x);
          if (back) await back(p);
        }
        if (bad.length) throw new Error(bad.length + ' problems\n   ' + [...new Set(bad)].slice(0, 40).join('\n   '));
        await close(p);
      });
  /* The walk above opens a chosen list of sheets. This one opens whatever a row of Case, of a charge or of the Guide leads to, with every part of it unfolded. */
  for (const [w, h, big] of [
    [320, 568, 0],
    [320, 568, 200],
    [390, 844, 200],
    [820, 1180, 200],
  ])
    test(`C04 C05 whatever a row opens holds together: ${w}x${h}, text at ${big || 100}%`, async () => {
      const p = await at(w, h, big),
        bad = [],
        been = [];
      const check = async where => {
        for (const x of [...(await p.evaluate(`(${audit})(${big || 100})`)), ...(await p.evaluate(`(${room})()`))])
          bad.push(where + ': ' + x);
      };
      const rows = 'main button.row, main .duty button, main .head .link, main .prs button';
      const all = async (name, go) => {
        await go();
        await check(name);
        const n = await p.locator(rows).count();
        for (let i = 0; i < n; i++) {
          const b = p.locator(rows).nth(i);
          if (!(await b.count()) || (await b.isDisabled())) continue;
          const words = plain((await b.getAttribute('aria-label')) || (await b.innerText())).slice(0, 40),
            before = await p.evaluate(() => document.querySelector('main').innerText.length);
          await b.click();
          await p.waitForTimeout(140);
          const sheet = (await p.locator('.sheet').count()) > 0,
            where = name + ' > ' + words;
          if (await p.locator('dialog[open]').count()) {
            await check(where);
            been.push(where);
            await p.keyboard.press('Escape');
            await p.waitForSelector('dialog[open]', { state: 'detached' });
          } else if (sheet) {
            const folds = await p.locator('.sheet .fold[aria-expanded=false]').count();
            for (let k = 0; k < Math.min(folds, 12); k++)
              await p.locator('.sheet .fold[aria-expanded=false]').first().click();
            await check(where);
            been.push(where);
            await p.keyboard.press('Escape');
            await p.waitForSelector('.sheet', { state: 'detached' });
          } else if (await p.locator('.court').count()) {
            await check(where);
            been.push(where);
            await p.keyboard.press('Escape');
            await p.waitForSelector('.court', { state: 'detached' });
          } else if ((await p.evaluate(() => document.querySelector('main').innerText.length)) !== before) {
            await check(where);
            been.push(where);
            await go();
          }
        }
      };
      await seed(p, OFFER());
      await all('Case', async () => {
        await tab(p, 'Charges');
        await tab(p, 'Case');
        await unfoldCase(p);
      });
      await all('Guide', async () => {
        await tab(p, 'Case');
        await tab(p, 'Guide');
        if (await p.locator('.bar .back').count()) await p.locator('.bar .back').click();
      });
      await all('Charge', async () => {
        await tab(p, 'Charges');
        if (!(await p.locator('.detail').count())) await look(p, '2702(a)(1)');
        await unfold(p);
      });
      assert.ok(been.length > 40, 'opened only ' + been.length + ': ' + been.join(' / '));
      if (process.env.SAY) console.log(been.join('\n'));
      if (bad.length) throw new Error(bad.length + ' problems\n   ' + [...new Set(bad)].slice(0, 40).join('\n   '));
      await close(p);
    });
  /* Every page of Court view, as charged and with the offer: each charge, the totals and the plea list. */
  test('C04 C05 every page of Court view holds together, in every size and type', async () => {
    const bad = [];
    let pages = 0;
    for (const [w, h, big, name] of EACH) {
      const p = await at(w, h, big);
      for (const c of [OFFER(), { ...OFFER(), side: 'charged' }]) {
        await seed(p, c);
        await tab(p, 'Case');
        await court(p);
        for (let last = ''; ; pages++) {
          const where = plain(await p.locator('.court > header b').innerText());
          if (where === last) break;
          last = where;
          for (const x of [...(await p.evaluate(`(${audit})(${big || 100})`)), ...(await p.evaluate(`(${room})()`))])
            bad.push(`${name}, ${c.side}, ${where}: ${x}`);
          const next = p.locator('.court [aria-label=Next]');
          if (await next.isDisabled()) {
            pages++;
            break;
          }
          await next.click();
          await p.waitForTimeout(120);
        }
        await p.keyboard.press('Escape');
        await p.waitForSelector('.court', { state: 'detached' });
      }
      await close(p);
    }
    /* In eight sizes and types: two sides with their charges, the totals and the plea list. */
    assert.ok(pages >= 8 * 8, 'opened only ' + pages + ' pages');
    if (bad.length) throw new Error(bad.length + ' problems\n   ' + [...new Set(bad)].slice(0, 40).join('\n   '));
  });
  test('C04 C05 with reduced motion nothing slides, fades or glides, and without it the same steps do', async () => {
    for (const calm of [false, true]) {
      const p = await open();
      await p.emulateMedia({ reducedMotion: calm ? 'reduce' : 'no-preference' });
      await seed(p, OFFER());
      await p.evaluate(() => {
        const was = (window.__was = { moves: new Set(), glides: new Set() }),
          name = a => a.animationName || a.transitionProperty || a.id || 'animation';
        const look = () => {
          for (const a of document.getAnimations()) if (a.playState === 'running') was.moves.add(name(a));
          const g = document.querySelector('.pages');
          if (g) {
            const x = g.scrollLeft / g.clientWidth;
            if (Math.abs(x - Math.round(x)) > 0.03) was.glides.add('a page of Court view');
          }
          const y = document.scrollingElement.scrollTop;
          if (window.__from && y > 20 && y < window.__from - 20) was.glides.add('the page to its top');
          requestAnimationFrame(look);
        };
        look();
      });
      await look(p, '2702(a)(1)');
      await p.waitForTimeout(400);
      await p.locator('.bar .back').click();
      await p.waitForTimeout(400);
      await tab(p, 'Case');
      await p.locator('[data-id=about]').click();
      await p.waitForSelector('.sheet');
      await p.waitForTimeout(400);
      await p.keyboard.press('Escape');
      await p.waitForSelector('.sheet', { state: 'detached' });
      await court(p);
      await p.waitForTimeout(300);
      await p.locator('.court [aria-label=Next]').click();
      await p.waitForTimeout(700);
      assert.equal(await p.locator('.page:not([inert])').count(), 1);
      /* The words hold together since the repairs of January 2, 2027: “2 of 2” has spaces that do not break. */
      assert.match(await p.locator('.court > header b').innerText(), /2\sof\s2/);
      await p.keyboard.press('Escape');
      await p.waitForSelector('.court', { state: 'detached' });
      /* A second tap on the open tab goes back to the top. */
      await p.evaluate(() => {
        document.scrollingElement.scrollTop = 900;
        window.__from = document.scrollingElement.scrollTop;
      });
      await p.waitForTimeout(100);
      await tab(p, 'Case');
      await p.waitForTimeout(900);
      assert.equal(await p.evaluate(() => document.scrollingElement.scrollTop), 0);
      const { moves, glides } = await p.evaluate(() => ({
        moves: [...window.__was.moves],
        glides: [...window.__was.glides],
      }));
      if (calm) assert.deepEqual([moves, glides], [[], []], 'with reduced motion');
      else {
        /* The probe sees motion where there is some, or the first half would show nothing. */
        assert.ok(moves.length >= 3, 'saw only ' + moves.join(', '));
        assert.deepEqual(glides.sort(), ['a page of Court view', 'the page to its top']);
      }
      await close(p);
    }
  });
  test('C06 the main controls take a touch anywhere in 44 by 44 points, in every size and type (a browser stands in for a device)', async () => {
    /* Runs inside the page: the points 21.4 from the middle of a control in each direction, and what a finger would hit there. The half point that is missing is the rounding of the browser. */
    const reach = p =>
      p.evaluate(() => {
        const top = document.querySelector('.sheet') || document.querySelector('.court') || document.body,
          out = [];
        let n = 0;
        for (const e of top.querySelectorAll('button, a[href], input, select, label.tick, [role=button]')) {
          /* Smaller by design: the links to a statute in a text, a fold, and the line about the age of the copy, whose page the Guide opens too. */
          if (e.matches('a.cite, .more, .ages .link, input[type=file]') || e.closest('[inert]')) continue;
          const own = e.matches('input') ? e.closest('label') || e : e;
          own.scrollIntoView({ block: 'center', inline: 'nearest' });
          const r = own.getBoundingClientRect();
          if (r.width < 2 || r.height < 2 || getComputedStyle(own).visibility === 'hidden') continue;
          /* The flag in the line at the top: its place for the thumb goes on under the line, because above it is the clock. */
          const place = e.matches('.to-issue') && getComputedStyle(e, '::after'),
            x = r.left + r.width / 2,
            y = r.top + Math.max(r.height, (place && place.content !== 'none' && parseFloat(place.height)) || 0) / 2,
            hits = (a, b) => {
              const h = document.elementFromPoint(a, b);
              return !!h && (own.contains(h) || h.closest('label') === own);
            };
          if (!hits(x, y)) continue;
          n++;
          const miss = [
            [x - 21.4, y, 'left'],
            [x + 21.4, y, 'right'],
            [x, y - 21.4, 'above'],
            [x, y + 21.4, 'below'],
          ].filter(([a, b]) => a > 0 && a < innerWidth && b > 0 && b < innerHeight && !hits(a, b));
          if (miss.length)
            out.push(
              `“${(e.getAttribute('aria-label') || e.innerText || '').replace(/\s+/g, ' ').slice(0, 40)}” ${Math.round(
                r.width,
              )}x${Math.round(r.height)} misses ${miss.map(m => m[2]).join(', ')}`,
            );
        }
        return { n, out };
      });
    const bad = [];
    let seenAll = 0;
    for (const [w, h, big] of EACH) {
      const p = await at(w, h, big),
        note = async where => {
          const { n, out } = await reach(p);
          seenAll += n;
          assert.ok(n > 3, where + ' has only ' + n + ' controls');
          for (const x of out) bad.push(`${w}x${h} ${big || 100}%, ${where}: ${x}`);
        };
      await seed(p, OFFER());
      await tab(p, 'Charges');
      await note('Charges');
      for (const b of await p.locator('.common .fold').all()) await b.click();
      await note('Charges, every subject open');
      await find(p, 'theft');
      await p.waitForSelector('.results .fold');
      await note('results under their headings');
      await showAll(p);
      await p.waitForSelector('.results .add');
      await note('results');
      await look(p, '2702(a)(1)');
      await note('a charge');
      await unfold(p);
      await note('a charge, every part open');
      await tab(p, 'Case');
      await note('Case');
      await unfoldCase(p);
      await note('Case, every part open');
      await p.locator('[data-id=about]').click();
      await p.waitForSelector('.sheet');
      await note('About the defendant');
      await p.keyboard.press('Escape');
      await p.waitForSelector('.sheet', { state: 'detached' });
      await tab(p, 'Matrix');
      await note('Matrix');
      await tab(p, 'Case');
      await court(p);
      await note('Court view');
      await close(p);
    }
    assert.ok(seenAll > 400, 'measured only ' + seenAll);
    if (bad.length) throw new Error(bad.length + ' problems\n   ' + [...new Set(bad)].slice(0, 60).join('\n   '));
  });
  test('held answer R1: an answer chosen with the keyboard is never left under the tab bar', async () => {
    for (const [width, height, big] of [
      [320, 568, 'larger'],
      [320, 810, 'larger'],
      [375, 667, 200],
      [390, 844, 200],
    ]) {
      const p = await open('small', big === 'larger' ? {} : { big }),
        name = `${width}x${height}, ${big === 'larger' ? 'Larger text' : big + '%'}`;
      if (big === 'larger') await larger(p);
      await p.setViewportSize({ width: width - 7, height });
      await p.waitForTimeout(80);
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(150);
      await look(p, 'drug delivery resulting in death');
      await p.locator('.prs button').nth(3).click();
      await unfold(p, 'facts');
      await p.locator('.weapon').waitFor();
      /* By keyboard only, from the row of scores down to the question. */
      for (let i = 0; i < 40; i++) {
        await p.keyboard.press(TAB);
        if (await p.evaluate(() => !!document.activeElement.closest('.weapon'))) break;
      }
      await p.waitForTimeout(250);
      /* The question starts unanswered. Down through every answer, round to the first, and back up over the end. */
      assert.equal((await focused(p)).words, 'Not answered', name);
      for (const [key, want] of [
        ['ArrowDown', 'No'],
        ['ArrowDown', 'Possessed'],
        ['ArrowDown', 'Used'],
        ['ArrowDown', 'Not answered'],
        ['ArrowUp', 'Used'],
      ]) {
        await p.keyboard.press(key);
        await p.waitForTimeout(350);
        const f = await focused(p);
        assert.equal(f.words, want, name);
        assert.ok(
          f.bottom <= f.bar + 0.5 && f.free,
          `${name}: “${want}” stands at ${f.top} to ${f.bottom}, the tab bar at ${f.bar}`,
        );
      }
      await close(p);
    }
  });
  test('a day in the line of a charge stays whole where it fits, and breaks only between its parts where it does not', async () => {
    /* The second of the three charges is a second DUI with an alcohol level of .16 or more, on no day. 75 Pa.C.S. § 3804(c)(2): at least 90 days, and up to five years for a misdemeanor of the first degree, § 3803(b)(4). Both change for offenses from December 22, 2025, so each line names that day. */
    const LINES = [
      /^Max 5 years, or 7 .*December 22, 2025$/,
      /^Mandatory 90 days, or 1 year .*December 22, 2025$/,
      /^Assumes .*January 1, 2024$/,
    ];
    const count = { whole: 0, broken: 0 };
    for (const [w, h, big] of [
      [320, 568, 0],
      [320, 568, 118],
      [320, 568, 135],
      [320, 568, 165],
      [320, 568, 200],
      [360, 800, 150],
      [390, 844, 0],
      [390, 844, 165],
      [390, 844, 200],
      [820, 1180, 0],
    ]) {
      const p = await at(w, h, big),
        name = `${w}x${h}, ${big || 100}%`;
      await seed(p, demo({ prs: '2' }));
      await tab(p, 'Case');
      await p.waitForSelector('.line .mini');
      await p.waitForTimeout(80);
      const rows = await p.locator('.line .mini > span').evaluateAll(l =>
        l.map(row => {
          const letters = [],
            walk = document.createTreeWalker(row, NodeFilter.SHOW_TEXT),
            g = document.createRange();
          for (let n; (n = walk.nextNode()); )
            for (let i = 0; i < n.data.length; i++) {
              g.setStart(n, i);
              g.setEnd(n, i + 1);
              const r = g.getBoundingClientRect();
              letters.push([n.data[i], r.width ? r.top : null]);
            }
          const text = letters.map(x => x[0]).join(''),
            days = [...text.matchAll(/[A-Z][a-z]+\s\d{1,2},\s\d{4}/g)].map(m => {
              let lines = [''],
                top = null;
              for (const [c, y] of letters.slice(m.index, m.index + m[0].length)) {
                if (y !== null && top !== null && y > top + 4) lines.push('');
                if (y !== null) top = y;
                lines[lines.length - 1] += c;
              }
              /* What each would take on one line, in the same type. */
              const wide = t => {
                const probe = document.createElement('i');
                probe.style.cssText = 'position:absolute;font-style:normal;white-space:nowrap;visibility:hidden';
                probe.textContent = t;
                row.append(probe);
                const x = probe.getBoundingClientRect().width;
                probe.remove();
                return x;
              };
              return {
                lines: lines.map(x => x.replace(/\s+/g, ' ').trim()),
                over: wide(m[0]) > row.getBoundingClientRect().width,
                overMonth: wide(m[0].slice(0, -5)) > row.getBoundingClientRect().width,
              };
            });
          return {
            text: text
              .replace(/\u2060/g, '')
              .replace(/\s+/g, ' ')
              .trim(),
            days,
          };
        }),
      );
      const texts = rows.map(r => r.text);
      for (const x of LINES)
        assert.ok(
          texts.some(t => x.test(t)),
          `${name}: ${x} in ${JSON.stringify(texts)}`,
        );
      for (const { text, days } of rows)
        for (const { lines, over, overMonth } of days) {
          const [, month, day, year] = /^([A-Z][a-z]+) (\d+), (\d{4})$/.exec(lines.join(' ')) || [];
          assert.ok(year, `${name}: ${text}: a number or a word is cut in ${JSON.stringify(lines)}`);
          assert.deepEqual(
            lines,
            !over ? [`${month} ${day}, ${year}`] : overMonth ? [month, `${day}, ${year}`] : [`${month} ${day},`, year],
            `${name}: ${text}`,
          );
          count[over ? 'broken' : 'whole']++;
        }
      await close(p);
    }
    assert.ok(count.whole > 8 && count.broken > 4, JSON.stringify(count));
  });
  test('a control that is off is dimmed, and the words that say why it is off are not', async () => {
    const said = (p, s) =>
        p.locator(s).evaluate(e => {
          const dim = n => {
            let o = 1;
            for (; n; n = n.parentElement) o *= +getComputedStyle(n).opacity;
            return o;
          };
          const control = e.querySelector('input, select');
          return {
            off: control.disabled,
            control: dim(control),
            words: [...e.querySelectorAll('b, small, cite')].map(dim),
            text: e.innerText.replace(/\s+/g, ' '),
          };
        }),
      weak = async p => (await p.evaluate(`(${audit})(100)`)).filter(x => /^contrast/.test(x));
    for (const scheme of ['light', 'dark']) {
      const p = await open('phone', { scheme });
      /* Two values wait for a choice, so the facts cannot be marked as checked. */
      await seed(
        p,
        demo({
          rev: 4,
          law: null,
          split: [
            {
              id: 'prs',
              at: [],
              keys: ['prs', 'prsBasis', 'counts'],
              values: [
                { by: 'w1', at: 1, was: { prs: '1' } },
                { by: 'w2', at: 2, was: { prs: '3', prsBasis: 'record' } },
              ],
            },
          ],
        }),
      );
      await p.waitForSelector('.sheet .picks');
      await p.keyboard.press('Escape');
      await p.waitForSelector('.sheet', { state: 'detached' });
      await tab(p, 'Case');
      const facts = await said(p, '[data-id=review] .switch-row');
      assert.equal(facts.off, true);
      assert.ok(facts.control < 0.6, `the switch has ${facts.control}`);
      assert.deepEqual([...new Set(facts.words)], [1]);
      assert.match(facts.text, /Facts checked against the record This cannot be turned on while two entries/);
      assert.deepEqual(await weak(p), [], scheme + ': the facts of the case');
      /* The points for a school zone go to the crimes that the rule names, not to a conspiracy to commit one of them: 204 Pa. Code § 303a.3(b)(5)(ii)(B). */
      await seed(p, demo({ charges: [charge('a1', 1527, { inchoate: true })] }));
      await tab(p, 'Case');
      await p.locator('.line-main').first().click();
      await unfold(p, 'facts');
      const zone = await said(p, '.detail .switch-row.ask-row:has(select[aria-label="School zone"])');
      assert.equal(zone.off, true);
      assert.ok(zone.control < 0.6, `the list of answers has ${zone.control}`);
      assert.deepEqual([...new Set(zone.words)], [1]);
      assert.match(zone.text, /School zone Not added for an attempt, solicitation or conspiracy\./);
      assert.deepEqual(await weak(p), [], scheme + ': the school zone');
      await close(p);
    }
  });
};
