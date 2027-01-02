/* What the readers' review asked of Court view: which side it shows, one step to the totals and back to the same charge, a list whose boxes have short names, sources that open by themselves, and a way back from an edit. */
import { demo, seed, toPlea, charge, AGG, DUI, RETAIL } from './kit.mjs';
const flat = t =>
  (t || '')
    .replace(/[\u200b\u2060]/g, '')
    .replace(/[\u00a0\s]+/g, ' ')
    .trim();
const GUN = 1104, // § 6105(a)(1), F-1, OGS 18
  DATES = { offense: '2026-10-03', hearing: '2027-01-15', sentencing: '' };
const four = (o = {}) =>
  demo({ prs: '2', charges: [charge('a1', AGG), charge('a2', GUN), charge('a3', DUI)], dates: DATES, ...o });
export default ({ test, open, tab, court, close, assert }) => {
  const page = p => p.locator('.court .page:not([inert])'),
    head = async p => flat(await p.locator('.court > header').innerText()),
    where = async p => flat(await p.locator('.court > header b').innerText()),
    start = async (c, size = 'phone', o) => {
      const p = await open(size, o);
      await seed(p, c);
      await tab(p, 'Case');
      await court(p);
      return p;
    },
    turn = async (p, key) => {
      await p.keyboard.press(key);
      await p.waitForTimeout(450);
    },
    press = async (p, name) => {
      await p.locator('.court > header').getByRole('button', { name }).click();
      await p.waitForTimeout(700);
    };

  test('Court names the side it shows, the filed one as plainly as the offer', async () => {
    const o = { offer: [charge('o1', AGG, {}, { n: 1 }), charge('o3', DUI, {}, { n: 3 })] };
    for (const [c, side, other] of [
      [four(), 'As charged', 'Offer'],
      [four({ ...o, side: 'charged' }), 'As charged', 'Offer'],
      [four({ ...o, side: 'offer' }), 'Offer', 'As charged'],
    ]) {
      const p = await start(c);
      for (let i = 0; i < 2; i++) {
        const t = await head(p);
        assert.ok(t.includes(side) && !t.includes(other), t);
        await turn(p, 'ArrowRight');
      }
      await close(p);
    }
  });

  test('one press from any charge to the totals, and one press back to the same charge', async () => {
    const p = await start(four());
    assert.equal(await where(p), 'Charge 1 of 3');
    await press(p, /^Totals/);
    assert.equal(await where(p), 'All charges');
    assert.match(flat(await page(p).innerText()), /Total exposure/);
    await press(p, /^Back to charge 1\b/);
    assert.equal(await where(p), 'Charge 1 of 3');
    await turn(p, 'ArrowRight');
    await press(p, /^Totals/);
    await press(p, /^Back to charge 2\b/);
    assert.equal(await where(p), 'Charge 2 of 3');
    /* From the plea page too. */
    await toPlea(p);
    await press(p, /^Totals/);
    assert.equal(await where(p), 'All charges');
    await close(p);
  });

  test('control: one charge has no page of totals, so there is no way to one', async () => {
    const p = await start(demo({ charges: [charge('a1', AGG)] }));
    assert.equal(
      await p
        .locator('.court > header')
        .getByRole('button', { name: /^(?:Totals|Back to)/ })
        .count(),
      0,
    );
    await close(p);
  });

  test('the totals say which score they rest on, and what is open, before the first figure', async () => {
    const p = await start(four());
    await press(p, /^Totals/);
    const t = flat(await page(p).innerText()),
      first = t.search(/Ordinary maximum|Maximum/);
    assert.ok(t.indexOf('PRS 2, assumed') >= 0 && t.indexOf('PRS 2, assumed') < first, t.slice(0, 300));
    assert.ok(t.indexOf('History open') >= 0 && t.indexOf('History open') < first, t.slice(0, 300));
    await close(p);
    /* A charge with a score of its own: the line does not give one number for all. */
    const q = await start(
      four({ charges: [charge('a1', AGG), charge('a2', GUN, {}, { own: '0', why: 'outBan' }), charge('a3', DUI)] }),
    );
    await press(q, /^Totals/);
    const u = flat(await page(q).innerText());
    assert.match(u, /PRS by charge: 2, 0, 2/);
    await close(q);
  });

  test('every item of the plea list is a box with a short name, and the first result is its description', async () => {
    const p = await start(four());
    await toPlea(p);
    const boxes = page(p).getByRole('checkbox');
    assert.ok((await boxes.count()) > 20);
    const names = await boxes.evaluateAll(l =>
      l.map(e => {
        const say = k =>
          (e.getAttribute(k) || '')
            .split(' ')
            .filter(Boolean)
            .map(i => document.getElementById(i)?.textContent || '?')
            .join(' ');
        return { name: say('aria-labelledby'), more: say('aria-describedby'), h: e.getBoundingClientRect().height };
      }),
    );
    for (const { name, more, h } of names) {
      const n = name.trim().split(/\s+/).length;
      assert.ok(n > 0 && n < 34 && !name.includes('?'), `${n} words: ${name.slice(0, 90)}`);
      assert.ok(
        more.trim().split(/\s+/).length < 80,
        `the description of “${name}” has ${more.split(/\s+/).length} words`,
      );
      assert.ok(h < 340, `“${name}” is ${Math.round(h)} px tall`);
    }
    for (const name of [
      'Maximum aggregate sentence',
      'Any mandatory sentence',
      'The range of sentences, with fines, for charge 3',
    ])
      assert.equal(await page(p).getByRole('checkbox', { name, exact: true }).count(), 1, name);
    const total = names.find(x => x.name.trim() === 'Maximum aggregate sentence');
    assert.match(flat(total.more), /45 years, the ordinary maximum/);
    assert.match(flat(total.more), /\d+ more (?:results|lines) below/);
    /* What does not fit into a name stands below as text that can be read by itself. */
    const inside = await page(p).evaluate(
      e => [...e.querySelectorAll('button')].filter(b => /With two qualifying priors/.test(b.textContent)).length,
    );
    assert.equal(inside, 0, 'the other results are still inside a button');
    assert.match(flat(await page(p).innerText()), /With two qualifying priors, 25 to 50 years illustrates one term\./);
    await close(p);
  });

  test('a box is checked by touch and by the keyboard, says so, and goes with a changed figure', async () => {
    const p = await start(four());
    await toPlea(p);
    const box = page(p).getByRole('checkbox', { name: 'Maximum aggregate sentence', exact: true });
    assert.equal(await box.getAttribute('aria-checked'), 'false');
    await box.click();
    assert.equal(await box.getAttribute('aria-checked'), 'true');
    await box.focus();
    await p.keyboard.press('Space');
    assert.equal(await box.getAttribute('aria-checked'), 'false');
    /* The lists on the page of a charge work the same way. */
    for (let i = 0; i < 6; i++) if ((await where(p)) !== 'Charge 1 of 3') await turn(p, 'ArrowLeft');
    const max = page(p).getByRole('checkbox', { name: /^(?:Ordinary maximum|Maximum) sentence$/ });
    await max.click();
    assert.equal(await max.getAttribute('aria-checked'), 'true');
    await close(p);
  });

  test('the sources of an item open apart from its box, as links, and opening them checks nothing', async () => {
    const p = await start(four());
    await toPlea(p);
    const name = 'Maximum aggregate sentence',
      go = page(p).getByRole('button', { name: `Sources: ${name}`, exact: true });
    assert.equal(await go.getAttribute('aria-expanded'), 'false');
    await go.click();
    assert.equal(await go.getAttribute('aria-expanded'), 'true');
    const links = page(p).locator('.say li', { hasText: name }).getByRole('link');
    const l = await links.evaluateAll(a => a.map(x => [x.innerText, x.href, x.target]));
    assert.ok(l.length > 1, l.length + ' links');
    assert.ok(l.some(x => /9714/.test(x[0])));
    for (const [text, href, target] of l) {
      assert.match(href, /^https:\/\//);
      assert.equal(target, '_blank');
      assert.match(text, /\d/);
    }
    assert.equal(await page(p).getByRole('checkbox', { name, exact: true }).getAttribute('aria-checked'), 'false');
    await go.click();
    assert.equal(await links.count(), 0);
    /* An item without a source of its own has no such button. */
    assert.equal(
      await page(p)
        .getByRole('button', { name: /^Sources: Identity/ })
        .count(),
      0,
    );
    await close(p);
  });

  test('an edit from the second charge: the button names Court view, and leads back to that charge with the new figures', async () => {
    const p = await start(four());
    await turn(p, 'ArrowRight');
    const was = flat(await page(p).locator('.giant strong').first().innerText());
    await page(p).getByRole('button', { name: 'Change it on the charge page' }).first().click();
    await p.waitForSelector('.court', { state: 'detached' });
    await p.waitForSelector('.detail');
    const back = p.getByRole('button', { name: 'Back to Court view' });
    assert.equal(await back.count(), 1);
    /* Another score for the whole case. */
    await p.locator('.detail .prs button').nth(3).click();
    await p.locator('.sheet .btn', { hasText: /^Change \d+ charges/ }).click();
    await p.waitForSelector('.sheet', { state: 'detached' });
    await back.click();
    await p.waitForSelector('.court');
    await p.waitForTimeout(500);
    assert.equal(await where(p), 'Charge 2 of 3');
    assert.notEqual(flat(await page(p).locator('.giant strong').first().innerText()), was);
    /* Court view closes to the case, not to the charge. */
    await p.keyboard.press('Escape');
    await p.waitForSelector('.court', { state: 'detached' });
    assert.equal(await p.locator('.narrow .detail').count(), 0);
    await close(p);
  });

  test('Escape on that charge page leads back the same way, and a charge opened from the case leads back to the case', async () => {
    const p = await start(four());
    await page(p).getByRole('button', { name: 'Change it on the charge page' }).first().click();
    await p.waitForSelector('.detail');
    await p.keyboard.press('Escape');
    await p.waitForSelector('.court');
    await p.waitForTimeout(400);
    assert.equal(await where(p), 'Charge 1 of 3');
    await p.keyboard.press('Escape');
    await p.waitForSelector('.court', { state: 'detached' });
    await p.locator('.charge-row, .counts button.line-main, .line .line-main').first().click();
    await p.waitForSelector('.detail');
    assert.equal(await p.getByRole('button', { name: 'Back to Court view' }).count(), 0);
    assert.equal(await p.getByRole('button', { name: 'Back to Case' }).count(), 1);
    await close(p);
  });

  test('a charge that is removed on the way does not lead back to its page', async () => {
    const p = await start(four());
    await turn(p, 'ArrowRight');
    await page(p).getByRole('button', { name: 'Change it on the charge page' }).first().click();
    await p.waitForSelector('.detail');
    await p
      .getByRole('button', { name: /^Remove/ })
      .first()
      .click();
    await p.waitForTimeout(500);
    assert.equal(await p.locator('.court').count(), 0);
    assert.equal(await p.locator('.narrow .detail').count(), 0);
    assert.match(flat(await p.locator('.case').innerText()), /2 charges|Aggravated assault/);
    await close(p);
  });

  test('the hearing and the agreement, changed from the plea page, lead back to the plea page', async () => {
    const p = await start(four());
    await toPlea(p);
    await page(p).getByRole('button', { name: 'Change the hearing or the agreement' }).click();
    await p.waitForSelector('.sheet');
    await p.locator('.sheet .btn', { hasText: /^Cancel$/ }).click();
    await p.waitForSelector('.court');
    await p.waitForTimeout(400);
    assert.equal(await where(p), 'Plea colloquy');
    await close(p);
  });

  for (const [size, o, name] of [
    ['phone', {}, 'phone'],
    ['small', { big: 200 }, 'smallest phone at twice the type size'],
    ['ipad', {}, 'tablet'],
    ['land', {}, 'phone on its side'],
  ])
    test(`the head of Court view and the boxes fit, ${name}`, async () => {
      const p = await start(four(), size, o),
        check = async at => {
          const bad = await p.evaluate(() => {
            const all = [...document.querySelectorAll('.court > header *, .court .page:not([inert]) .say *')].filter(
                e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden',
              ),
              out = all.filter(e => {
                const r = e.getBoundingClientRect();
                return r.right > innerWidth + 1 || r.left < -1;
              });
            return {
              out: out.map(e => e.tagName + ' ' + e.textContent.slice(0, 30)).slice(0, 3),
              low: [...document.querySelectorAll('.court > header button')]
                .map(b => b.getBoundingClientRect())
                .filter(r => r.height < 24 || r.width < 24).length,
              head: document.querySelector('.court > header').getBoundingClientRect().height / innerHeight,
            };
          });
          assert.deepEqual(bad.out, [], at);
          assert.equal(bad.low, 0, at + ': a button in the head is too small');
          assert.ok(bad.head < 0.45, `${at}: the head takes ${Math.round(bad.head * 100)} percent of the screen`);
        };
      await check('charge');
      await press(p, /^Totals/);
      await check('totals');
      await toPlea(p);
      await page(p)
        .getByRole('button', { name: /^Sources: Maximum aggregate/ })
        .click();
      await check('plea');
      await close(p);
    });
  test('the page of a charge has the same boxes, and its Details buttons stay', async () => {
    const p = await start(demo({ charges: [charge('a1', RETAIL), charge('a2', DUI)] }));
    assert.ok((await page(p).getByRole('checkbox').count()) > 4);
    assert.ok(
      (await page(p)
        .getByRole('button', { name: /^Details: / })
        .count()) > 1,
    );
    await close(p);
  });
};
