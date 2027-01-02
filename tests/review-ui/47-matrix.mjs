/* Repair item 10 on the Matrix screen: the chosen cell stays named above the table, with whose it is and what a printed cell does not settle [C08], and row H5 says in every cell that its printed entry is not automatic [UX brief, matrix]. */
import { demo, seed, charge, AGG, DUI, RETAIL } from './kit.mjs';
const flat = t =>
  t
    .replace(/[\u200b\u2060]/g, '')
    .replace(/[\u00a0\s]+/g, ' ')
    .trim();
export default ({ test, open, tab, shut, close, assert }) => {
  const three = o =>
      demo({
        prs: '1',
        charges: [charge('a1', AGG), charge('a2', DUI), charge('a3', RETAIL)],
        ...o,
      }),
    start = async (c, size, o) => {
      const p = await open(size, o);
      await seed(p, c);
      await tab(p, 'Matrix');
      return p;
    },
    /* The dots between the parts are drawn by the styles. */
    parts = async one => (await one.locator('.dots > span').allInnerTexts()).map(flat).join(' · '),
    at = p => parts(p.locator('.mx-at')),
    chip = (p, n) => p.locator('.mx-form .chip', { hasText: 'Charge ' + n }),
    scrollTo = (p, y) =>
      p.evaluate(y => {
        const e = document.querySelector('.pane.main');
        (e && e.scrollHeight > e.clientHeight ? e : document.scrollingElement).scrollTop = y;
      }, y),
    /* What stands at the middle of an element: itself, or something that covers it. */
    seen = one =>
      one.evaluate(e => {
        const r = e.getBoundingClientRect(),
          hit = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
        return { top: r.top, bottom: r.bottom, free: !!hit && (e.contains(hit) || hit.contains(e)) };
      });

  test('C08 the chosen cell is named above the table: whose it is, its scores, what is printed and what that leaves open', async () => {
    const p = await start(three({ side: 'offer', offer: [charge('b2', DUI), charge('b3', RETAIL)] }));
    /* A charge of the offer keeps the number it was filed under. Changed by hand on December 29, 2026: the line also says that the earlier DUI matters are still open, because this table shows a figure like any other page. Later that day the missing day of the offense was added for the same reason. On December 30, 2026 what the ranges assume without that day was added, here and below. */
    assert.equal(
      await at(p),
      'Offer, charge 2 · OGS 9 · PRS 1 · 4 to 7 months · check RC eligibility · history open, offense date not entered, assumes an offense on or after January 1, 2024',
    );
    await chip(p, 3).click();
    assert.equal(
      await at(p),
      'Offer, charge 3 · OGS 7 · PRS 1 · 1 to 4 months · check RC eligibility · offense date not entered, assumes an offense on or after January 1, 2024',
    );
    /* A cell that no charge has. */
    await p.locator('[data-id="m13-0"]').click();
    await shut(p);
    assert.equal(await at(p), 'OGS 13 · PRS 0 · 12 to 18 months');
    await p.locator('[data-id="m5-2"]').click();
    await shut(p);
    assert.equal(
      await at(p),
      'OGS 5 · PRS 2 · 24 months of probation, with 1 to 3 months of restrictive conditions · check RC eligibility',
    );
    await close(p);
    /* Without an offer there are no two sides. */
    const q = await start(three());
    /* Changed by hand on December 29, 2026, for the same two reasons as above. */
    assert.equal(
      await at(q),
      'Charge 1 · OGS 18 · PRS 1 · 48 to 60 months · history open, offense date not entered, assumes an offense on or after January 1, 2024',
    );
    await close(q);
  });

  test('where two charges stand in one cell, each open point names its charge', async () => {
    const p = await start(three({ charges: [charge('b2', DUI), charge('b3', DUI)], dates: { offense: '2026-08-10' } }));
    assert.equal(
      await at(p),
      'Charges 1 and 2 · OGS 9 · PRS 1 · 4 to 7 months · check RC eligibility · charge 1: history open · charge 2: history open',
    );
    await close(p);
  });

  test('C08 with an offer the charges as filed are named as such', async () => {
    const p = await start(three({ side: 'charged', offer: [charge('b2', DUI)] }));
    await chip(p, 2).click();
    /* Changed by hand on December 29, 2026, for the same reason as above. */
    assert.equal(
      await at(p),
      'As charged, charge 2 · OGS 9 · PRS 1 · 4 to 7 months · check RC eligibility · history open, offense date not entered, assumes an offense on or after January 1, 2024',
    );
    await close(p);
  });

  test('C08 the named cell stays in view while the table is read, in both forms', async () => {
    for (const size of ['phone', 'small', 'ipad', 'ipadp'])
      for (const form of ['All five scores', 'One score']) {
        const p = await start(three(), size),
          where = size + ', ' + form;
        await p.getByRole('radio', { name: form }).click();
        await chip(p, 2).click();
        /* Right under the lines at the top. The web version has one more of them. */
        const top = 140 + (await p.evaluate(() => document.querySelector('.strip')?.offsetHeight || 0));
        for (const y of [500, 900]) {
          await scrollTo(p, y);
          await p.waitForTimeout(80);
          const s = await seen(p.locator('.mx-at'));
          assert.ok(s.free && s.top >= 0 && s.top < top, `${where}, ${y}: ${JSON.stringify(s)}`);
        }
        /* And it covers neither the chosen cell nor the scores above the columns. */
        await chip(p, 2).click();
        for (const e of ['.mx [aria-current]', form === 'One score' ? '.mx-score .prs' : '.mx thead th.on'])
          assert.ok((await seen(p.locator(e))).free, where + ': ' + e + ' is covered');
        await close(p);
      }
  });

  test('C08 the arrow keys move the name with the cell', async () => {
    const p = await start(three(), 'desk');
    await chip(p, 2).click();
    await p.locator('.mx [aria-current]').focus();
    await p.keyboard.press('ArrowDown');
    assert.equal(await at(p), 'OGS 8 · PRS 1 · 2 to 5 months · check RC eligibility');
    await p.keyboard.press('ArrowRight');
    assert.equal(await at(p), 'OGS 8 · PRS 2 · 3 to 6 months · check RC eligibility');
    await close(p);
  });

  test('C08 the sheet of a cell says that a printed cell does not decide who is eligible', async () => {
    const p = await start(three());
    await p.locator('[data-id="m9-1"]').click();
    let t = flat(await p.locator('.sheet').innerText());
    assert.equal(await parts(p.locator('.sheet .sheet-sub')), 'Gravity score 9, prior record score 1 · charge 2');
    assert.match(t, /Probation with restrictive conditions \(RC\) is open only to an eligible person\./);
    await shut(p);
    await p.locator('[data-id="m13-0"]').click();
    t = flat(await p.locator('.sheet').innerText());
    assert.doesNotMatch(t, /eligible person/);
    await close(p);
  });

  const LEE =
    'Second-degree murder requires individual review. The printed life-without-parole entry cannot be applied automatically. Check culpability, procedural posture and current authority.';
  test('H5 every cell of the row, its name and the row itself say that the printed entry is not automatic', async () => {
    for (const [size, big, form] of [
      ['small', 0, 'All five scores'],
      ['small', 0, 'One score'],
      ['small', 200, 'One score'],
      ['desk', 0, 'All five scores'],
    ]) {
      const p = await start(three(), size, big ? { big } : {}),
        where = `${size} ${big || 100}%, ${form}`;
      await p.getByRole('radio', { name: form }).click();
      const cells = p.locator('.mx [data-id^="mH5-"]');
      assert.equal(await cells.count(), form === 'One score' ? 1 : 5, where);
      for (const name of await cells.evaluateAll(l => l.map(e => e.getAttribute('aria-label'))))
        assert.match(
          flat(name),
          /^OGS H5, PRS \d: life without the possibility of parole as printed, not automatic for second-degree murder, individual review required, level H$/i,
          where,
        );
      const row = form === 'One score' ? cells.first().locator('xpath=ancestor::li') : p.locator('.mx tr.mx-note');
      assert.match(
        flat(await row.innerText()),
        /Second-degree murder: not automatic\. Individual review required\./,
        where,
      );
      /* First-degree murder is another matter. */
      for (const name of await p
        .locator('.mx [data-id^="mH6-"]')
        .evaluateAll(l => l.map(e => e.getAttribute('aria-label'))))
        assert.doesNotMatch(name, /automatic|review/, where);
      await close(p);
    }
  });

  test('H5 in the sheet of the cell the review comes before the printed entry, and in view at the largest type', async () => {
    for (const [size, big] of [
      ['small', 0],
      ['small', 200],
      ['phone', 200],
      ['ipad', 0],
    ]) {
      const p = await start(three(), size, big ? { big } : {}),
        where = `${size} ${big || 100}%`;
      await p.locator('.mx [data-id^="mH5-"]').first().click();
      const t = flat(await p.locator('.sheet').innerText());
      assert.ok(t.includes(LEE), where + ': ' + t.slice(0, 300));
      assert.ok(
        t.indexOf(LEE) < t.search(/Life without the possibility of parole/),
        where + ': the printed entry first',
      );
      /* What is read first is in the window: the whole of the first sentence, without scrolling. */
      const s = await p.locator('.sheet .lee-first').evaluate(e => {
        const r = document.createRange(),
          text = document.createTreeWalker(e, NodeFilter.SHOW_TEXT).nextNode();
        r.setStart(text, 0);
        r.setEnd(text, text.data.indexOf('.') + 1);
        const b = r.getBoundingClientRect();
        return { top: b.top, bottom: b.bottom, high: innerHeight };
      });
      assert.ok(s.top >= 0 && s.bottom <= s.high, `${where}: ${JSON.stringify(s)}`);
      /* No number is added to or taken from an entry that is not a number. */
      assert.doesNotMatch(t, /24 months (above|below|longer|shorter)/, where);
      await shut(p);
      await p
        .locator('.mx [data-id^="mH6-"]')
        .first()
        .evaluate(e => e.click());
      await p.waitForSelector('.sheet');
      assert.ok(!flat(await p.locator('.sheet').innerText()).includes('individual review'), where);
      await close(p);
    }
  });
  test('H5 the strip names the entry as printed, and what it needs', async () => {
    const p = await start(three());
    await p.locator('[data-id="mH5-2"]').click();
    await shut(p);
    assert.equal(
      await at(p),
      'OGS H5 · PRS 2 · Life without the possibility of parole as printed · not automatic, individual review required',
    );
    await close(p);
  });
};
