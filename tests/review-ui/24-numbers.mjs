/* Item 24 [C09]. Exact years beside months, days that stay days, straight columns, and nothing cut off on a phone 320 pixels wide. */
import { demo, charge, seed, toPlea, AGG, DUI, RETAIL, unfold, unfoldSheet, unfoldTotals } from './kit.mjs';
const INTERLOCK = 1783, // 75 Pa.C.S. § 3808(a)(1), maximum 90 days
  MARIJUANA = 1716, // 35 P.S. § 780-113(a)(31)(i), maximum 30 days
  BOATING = 1807; // 30 Pa.C.S. § 5502(a)(1), mandatory minimum of 1 month plus 30 days
const three = o => demo({ offer: [charge('b1', AGG), charge('b2', DUI)], ...o });
/* Runs in the page. Words that leave the window or their box, a number that parts from its unit, a line that starts with a comma, and any year with a decimal point, on the screen or in a name that is read out. */
export const wrong = () => {
  const out = [],
    top = document.querySelector('.sheet') || document.querySelector('.court') || document.body,
    seen = e => {
      const r = e.getBoundingClientRect();
      return r.width > 1.5 && r.height > 1.5 && !e.closest('[inert]') && getComputedStyle(e).visibility !== 'hidden';
    },
    slides = e => {
      for (let n = e.parentElement; n; n = n.parentElement)
        if (/auto|scroll/.test(getComputedStyle(n).overflowX) && n.scrollWidth > n.clientWidth + 1) return true;
      return false;
    },
    g = document.createRange();
  if (document.documentElement.scrollWidth > innerWidth) out.push('the page scrolls sideways');
  for (const e of [...top.querySelectorAll('*')].filter(seen)) {
    const said = e.getAttribute('aria-label') || '';
    if (/\d\.\d+ (?:to [\d.]+ )?years?/.test(said)) out.push('decimal years are read out: ' + said);
    for (const n of e.childNodes) {
      if (n.nodeType !== 3 || !n.data.trim()) continue;
      if (/\d\.\d+[\s\u00a0](?:to[\s\u00a0][\d.]+[\s\u00a0])?years?/.test(n.data)) out.push('decimal years: ' + n.data);
      g.selectNodeContents(n);
      const box = e.closest('button, .group, .hero, .total-card, .notice, .sheet, .prs, .bar'),
        q = box && box.getBoundingClientRect();
      if (slides(e)) continue;
      for (const r of g.getClientRects()) {
        if (r.width <= 1) continue;
        if (r.left < -0.5 || r.right > innerWidth + 0.5) out.push('off the screen: ' + n.data);
        if (q && (r.left < q.left - 0.5 || r.right > q.right + 0.5)) out.push('outside its box: ' + n.data);
      }
      for (const m of n.data.matchAll(/\d[\s\u00a0](?:years?|months?|days?|hours?)\b/g)) {
        const at = (a, b) => {
          g.setStart(n, a);
          g.setEnd(n, b);
          return g.getBoundingClientRect();
        };
        if (at(m.index + 2, m.index + 3).top > at(m.index, m.index + 1).bottom - 2)
          out.push('a number parts from its unit: ' + n.data);
      }
    }
  }
  return [...new Set(out)];
};
/* The left edges of what stands in one column: the heading and the figure under it. */
const edges = () =>
  [...document.querySelectorAll('.total-card .tr')]
    .filter(t => t.querySelectorAll('.v').length === 2)
    .map(t => [...t.querySelectorAll('.v')].map(v => [...v.children, v].map(x => x.getBoundingClientRect().left)));
export default ({ test, open, tab, court, text, assert, close }) => {
  const plain = t =>
    t
      .replace(/\u2060/g, '')
      .replace(/[\u00a0\n]+/g, ' ')
      .replace(/ +/g, ' ');
  for (const big of [undefined, 165]) {
    const at = big ? `, text at ${big}%` : '';
    test(`C09 the totals and the comparison on a phone 320 wide${at}`, async () => {
      const p = await open('small', { big });
      await seed(p, three());
      await tab(p, 'Case');
      await unfoldTotals(p); // other results of one figure, behind their row since December 28, 2026
      const said = plain(await text(p, '.total-card'));
      assert.match(said, /Concurrent 48 to 60 months 4 to 5 years/);
      assert.match(said, /Consecutive 53 to 71 months 4 years 5 months to 5 years 11 months/);
      const rows = await p.evaluate(edges);
      assert.ok(rows.length > 2, 'no rows with two figures');
      for (const side of [0, 1]) {
        const lefts = rows.flatMap(r => r[side]);
        assert.ok(Math.max(...lefts) - Math.min(...lefts) < 0.6, 'a figure stands beside its column: ' + lefts);
      }
      assert.deepEqual(await p.evaluate(wrong), [], 'Case');
      await p.locator('button.row', { hasText: 'What the offer changes' }).click();
      await p.waitForSelector('.cmp');
      assert.deepEqual(await p.evaluate(wrong), [], 'what the offer changes');
      await unfoldSheet(p); // the two sides beside each other, behind their row since December 28, 2026
      const both = plain(await text(p, '.sheet'));
      assert.match(both, /53 to 71 months 4 years 5 months to 5 years 11 months, consecutive/);
      assert.match(both, /52 to 67 months 4 years 4 months to 5 years 7 months, consecutive/);
      assert.match(both, /Guideline range for the minimum As charged .+? Offer /);
      assert.deepEqual(await p.evaluate(wrong), [], 'comparison');
      await close(p);
    });
    test(`C09 the bar of a charge says what each figure is on a phone 320 wide${at}`, async () => {
      const p = await open('small', { big });
      /* Half of the maximum: 10 of 20 years, 30 months of 5 years, 42 months of 7 years. */
      await seed(p, demo({ prs: '4', charges: [charge('a1', AGG), charge('a2', DUI), charge('a3', RETAIL)] }));
      await tab(p, 'Case');
      for (const [i, half, most] of [
        [0, '10 years', '20 years'],
        [1, '30 months', '5 years'],
        [2, '42 months', '7 years'],
      ]) {
        await p.locator('.line-main').nth(i).click();
        await p.waitForSelector('.detail');
        /* The scale waits behind its name since the repair of December 27 [C02]. */
        await unfold(p, 'scores');
        await p.locator('.detail .scale-fold .fold').click();
        assert.match(plain(await text(p, '.detail .scale')), new RegExp(`${half} highest minimum ${most} maximum`));
        assert.deepEqual(await p.evaluate(wrong), [], 'charge ' + (i + 1));
        await p.locator('.detail button', { hasText: 'Case' }).first().click();
        await p.waitForSelector('.detail', { state: 'detached' });
      }
      await close(p);
    });
    test(`C09 the court pages and the matrix on a phone 320 wide${at}`, async () => {
      const p = await open('small', { big });
      await seed(p, three({ dates: { offense: '2026-03-01', hearing: '2027-01-15' } }));
      await tab(p, 'Case');
      await court(p);
      for (let i = 0; i < 12; i++) {
        assert.deepEqual(await p.evaluate(wrong), [], 'court page ' + (i + 1));
        const said = plain(await p.locator('.court .page:not([inert])').innerText());
        if (/Total exposure/.test(said)) assert.match(said, /53 to 71 months 4 years 5 months to 5 years 11 months/);
        const next = p.locator('.court [aria-label=Next]');
        if (await next.isDisabled()) break;
        await next.click();
        await p.waitForTimeout(80);
      }
      await p.keyboard.press('Escape');
      await p.waitForSelector('.court', { state: 'detached' });
      await tab(p, 'Matrix');
      /* In large type a phone shows the matrix one score at a time, and the range in words. */
      await p
        .locator('.mx button', { hasText: /20(?:–| to )26/ })
        .first()
        .click();
      await p.waitForSelector('.sheet');
      assert.match(plain(await text(p, '.sheet')), /20 to 26 months \(1 year 8 months to 2 years 2 months\)/);
      assert.deepEqual(await p.evaluate(wrong), [], 'matrix cell');
      await close(p);
    });
    test(`C09 90 days stay 90 days on every page of a charge, and are read out as days${at}`, async () => {
      const p = await open('small', { big });
      await seed(
        p,
        demo({
          prs: '4',
          charges: [charge('a1', INTERLOCK), charge('a2', MARIJUANA), charge('a3', BOATING, {}, { own: '0' })],
          dates: { offense: '2026-03-01', hearing: '2027-01-15' },
        }),
      );
      await tab(p, 'Case');
      assert.match(plain(await text(p, '.pane.main, main')), /90 days of probation, with 1–2 months of restrictive/);
      assert.deepEqual(await p.evaluate(wrong), [], 'Case');
      for (const [i, days, half] of [
        [0, 90, 45],
        [1, 30, 15],
      ]) {
        await p.locator('.line-main').nth(i).click();
        await p.waitForSelector('.detail');
        await unfold(p, 'scores');
        await p.locator('.detail .scale-fold .fold').click();
        const said = plain(await text(p, '.detail'));
        /* A label and its figure since item 22 [C08], no longer a sentence with a full stop. */
        assert.match(said, new RegExp(`Maximum ${days} days\\b`));
        /* At large text sizes each figure under the bar has a line of its own, without the zero. */
        assert.match(said, new RegExp(`${big ? '' : '0 '}(?:${half} days highest minimum )?${days} days maximum`));
        assert.doesNotMatch(said, new RegExp(`\\b${days / 30} months? (?:of probation|maximum)`));
        const read = await p
          .locator('.detail [aria-label], .detail [role=img]')
          .evaluateAll(l => l.map(e => e.getAttribute('aria-label') || ''));
        assert.ok(
          read.some(t => t.includes(`Maximum ${days} days`)),
          'the bar is read out as: ' + read.join(' / '),
        );
        assert.ok(!read.some(t => /\b\d+(?:\.\d+)? (?:mo|d|h|y)\b/.test(t)), 'a unit is read out as a letter');
        const strip = await p
          .locator('.detail [data-part=scores] .prs button')
          .evaluateAll(l => l.map(e => e.getAttribute('aria-label')));
        assert.equal(strip.length, 5);
        assert.match(
          strip[4],
          new RegExp(`^Prior record score 4, ${days} days of probation, with .+ of restrictive conditions`),
        );
        assert.deepEqual(await p.evaluate(wrong), [], 'charge ' + (i + 1));
        await p.locator('.detail button', { hasText: 'Case' }).first().click();
        await p.waitForSelector('.detail', { state: 'detached' });
      }
      await court(p);
      /* In large type on a phone the number stands before its name, as the range does. */
      assert.match(
        plain(await p.locator('.court .page:not([inert])').innerText()),
        big ? /\b90 days Maximum\b/ : /\bMaximum 90 days\b/,
      );
      await toPlea(p);
      assert.match(plain(await p.locator('.court .page:not([inert])').innerText()), /90 days/);
      assert.deepEqual(await p.evaluate(wrong), [], 'plea page');
      await close(p);
    });
  }
};
