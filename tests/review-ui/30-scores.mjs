/* Item 4 of the repair list of December 26, 2026 [D10, D11]. The sheet that comes before a change of score names every figure that will move, a change for one count of the offer moves nothing else, and a side with a conviction that bars restrictive conditions is offered none. */
import { weapon, seed, kept, charge, ends, openScore, AGG, DUI, THEFT } from './kit.mjs';
export default ({ test, open, tab, court, close, assert }) => {
  const flat = t => t.replace(/[\u200b\u2060]/g, '').replace(/[\u00a0\s]+/g, ' '),
    said = async (p, s) => flat(await p.locator(s).first().innerText()),
    made = o =>
      weapon({
        charges: [charge('a1', AGG, { dw: 'used' }), charge('a2', DUI), charge('a3', THEFT)],
        offer: [charge('b1', DUI), charge('b2', THEFT)],
        side: 'offer',
        ...o,
      }),
    start = async (c, size) => {
      const p = await open(size);
      await seed(p, c);
      await tab(p, 'Case');
      return p;
    },
    on = async (p, name) => {
      await p.getByRole('radio', { name }).click();
      await p.waitForTimeout(100);
    },
    /* Every range of the side on the screen, a line for each charge, and what is added up from them. */
    ranges = async p => (await p.locator('.case .line .mini > span:first-child').allInnerTexts()).map(flat),
    /* The rows of the sheet from one heading to the next: what a figure is, and what it would become. */
    listed = (p, from) =>
      p.evaluate(head => {
        const f = t =>
            t
              .replace(/[\u200b\u2060]/g, '')
              .replace(/[\u00a0\s]+/g, ' ')
              .trim(),
          h = [...document.querySelectorAll('.sheet h2, .sheet h3, .sheet h4')].filter(x => x.offsetParent),
          at = h.findIndex(x => f(x.innerText) === head),
          rows = [];
        if (at < 0) return null;
        for (let x = h[at].nextElementSibling; x && !/^H\d$/.test(x.tagName); x = x.nextElementSibling)
          if (x.matches('ul'))
            for (const li of x.children)
              rows.push(
                [
                  li.querySelector('.rt b') || li.querySelector('.rt'),
                  ...li.querySelectorAll('.from-to > span, .from-to > b'),
                ]
                  .map(n => f(n.innerText))
                  .join(' | '),
              );
        return rows;
      }, from),
    pick = async (p, n) => {
      await p.locator('.line-main').first().click();
      await p.waitForSelector('.detail');
      await p.locator('.detail .prs button').nth(n).click();
      await p.waitForSelector('.sheet');
    },
    press = async (p, t) => {
      await p.locator('.sheet .btn', { hasText: t }).click();
      await p.waitForSelector('.sheet', { state: 'detached' });
      await p.waitForTimeout(400);
    },
    back = async p => {
      const b = p.locator('.bar .back');
      if (await b.count()) await b.click();
      await p.waitForSelector('.case');
    };

  test('D10 the sheet names the totals of the offer that one score moves, and the results that hang on an open question', async () => {
    const p = await start(made());
    await pick(p, 0);
    assert.deepEqual(await listed(p, 'Only this charge'), ['DUI | 4–7 RC | 3–6 RC']);
    assert.deepEqual(await listed(p, 'Totals of the offer'), ['Concurrent | 4–7 | 3–6', 'Consecutive | 6–12 | 5–11']);
    const fold = p.locator('.sheet .fold').first(),
      n = +(await fold.locator('.tally').innerText());
    assert.equal(await fold.getAttribute('aria-expanded'), 'false');
    await fold.click();
    const more = (await p.locator('.sheet .moves').first().locator('li').allInnerTexts()).map(flat);
    assert.equal(more.length, n);
    assert.ok(
      more.some(t => /earlier § 3802\(h\)\(1\) conviction/.test(t) && /16–22.*12–18/.test(t)),
      more.join('\n'),
    );
    /* For the ear, whole words. */
    assert.match(
      flat(await p.locator('.sheet li .sr').nth(1).textContent()),
      /Now 4 to 7 months\. Then 3 to 6 months\./,
    );
    await close(p);
  });
  test('D10 one score changed in the offer: that count and the sum follow, and the charges as filed stay, with Undo and after a reload', async () => {
    const p = await start(made());
    const before = await ranges(p);
    await on(p, 'As charged');
    const filed = [await ranges(p), await said(p, '.case .totals')];
    await on(p, 'Offer');
    await pick(p, 0);
    await press(p, 'Change only this charge');
    await back(p);
    const after = async () => {
      const [l, t] = [await ranges(p), await said(p, '.case .totals')];
      assert.match(l[0], /^Minimum 3 to 6 months|^3–6/);
      assert.match(l[1], /^Minimum 2 to 5 months|^2–5/);
      assert.match(t, /5 to 11 months/);
      assert.doesNotMatch([...l, t].join(' '), /4 to 10 months|4–10|1 to 4 months|1–4/);
      await on(p, 'As charged');
      assert.deepEqual([await ranges(p), await said(p, '.case .totals')], filed);
      assert.match(filed[1], /72 to 90 months/);
      await on(p, 'Offer');
    };
    await after();
    await p.reload();
    await p.waitForSelector('.tabs');
    await tab(p, 'Case');
    await back(p);
    await after();
    /* A count with a score of its own changes at one tap, and its page says what goes with it. Taken back this time. */
    await p.locator('.line-main').first().click();
    await p.waitForSelector('.detail');
    assert.match(
      await said(p, '.detail'),
      /for this charge only\. The other charges keep their scores, and the totals follow\./,
    );
    await p.locator('.detail .prs button').nth(2).click();
    await p.waitForTimeout(400);
    assert.deepEqual(
      (await kept(p)).offer.map(x => x.own),
      ['2', null],
    );
    await p.locator('.toast button', { hasText: 'Undo' }).click();
    await p.waitForTimeout(400);
    assert.deepEqual(
      (await kept(p)).offer.map(x => x.own),
      ['0', null],
    );
    await back(p);
    await after();
    assert.notDeepEqual(before, await ranges(p));
    await close(p);
  });
  test('D11 beside the assault no count is offered restrictive conditions: on the sheet, on the charge and in court view', async () => {
    const p = await start(made({ side: 'charged' }));
    await openScore(p);
    await p.locator('.prs button').nth(0).click();
    await p.waitForSelector('.sheet');
    assert.deepEqual(await listed(p, 'As charged'), [
      'Aggravated assault | 66–78 | 54–66',
      'DUI | 4–7 | 3–6',
      'Theft by unlawful taking | 2–5 | 1–4',
    ]);
    assert.deepEqual(await listed(p, 'Offer'), ['DUI | 4–7 RC | 3–6 RC', 'Theft by unlawful taking | 2–5 RC | 1–4 RC']);
    assert.match(
      await said(p, '.sheet'),
      /restrictive conditions \(RC\) is barred on this side by a conviction on charge 1, unless the prosecutor waives the bar/,
    );
    await p.locator('.sheet .btn', { hasText: 'Cancel' }).click();
    await p.waitForSelector('.sheet', { state: 'detached' });
    assert.equal((await kept(p)).prs, '1');
    /* The count itself. */
    await p.locator('.line-main').nth(1).click();
    await p.waitForSelector('.detail');
    assert.doesNotMatch(await said(p, '.detail .prs'), /\bRC\b/);
    assert.match(await said(p, '.detail .figures'), /Restrictive conditions \(RC\) Barred unless waived/);
    assert.match(await said(p, '.detail'), /barred by a conviction on charge 1, unless the prosecutor waives/);
    await back(p);
    /* Court view: no page of the side as filed offers them, and none has a button for a score. */
    await court(p);
    const page = '.court .page:not([inert])';
    let seen = 0;
    for (let i = 0; i < 14; i++) {
      const t = await said(p, page);
      if (/DUI|Theft by unlawful taking/.test(t)) seen++;
      for (const x of await p.locator(`${page} table`).allInnerTexts()) assert.doesNotMatch(flat(x), /\bRC\b/, t);
      assert.equal(await p.locator(`${page} .prs button`).count(), 0);
      const next = p.locator('.court [aria-label=Next]');
      if (!(await next.count()) || (await next.isDisabled())) break;
      await next.click();
      await p.waitForTimeout(80);
    }
    assert.ok(seen > 0, 'no charge was seen in court view');
    await close(p);
  });
  test('D11 with the assault withdrawn the conditions come back on the other counts', async () => {
    const p = await start(made({ side: 'charged' }));
    await ends(p, 0, 'Withdrawn');
    await openScore(p);
    await p.locator('.prs button').nth(0).click();
    await p.waitForSelector('.sheet');
    const l = await listed(p, 'As charged');
    assert.ok(l.includes('DUI | 4–7 RC | 3–6 RC'), l.join('\n'));
    assert.ok(l.includes('Theft by unlawful taking | 2–5 RC | 1–4 RC'), l.join('\n'));
    assert.doesNotMatch(await said(p, '.sheet'), /barred on this side/);
    await close(p);
  });
  test('D10 the sheet fits a small phone, with everything open', async () => {
    const p = await start(made(), 'small');
    await pick(p, 0);
    for (const f of await p.locator('.sheet .fold').all()) await f.click();
    const [w, room] = await p.locator('.sheet-body').evaluate(b => [b.scrollWidth, b.clientWidth]);
    assert.ok(w <= room, `${w} in ${room}`);
    await close(p);
  });
};
