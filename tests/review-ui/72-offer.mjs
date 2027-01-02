/* The offer on the screen: the totals in the row of a charge that left it and the count at the top of its sheet with the way to the consequences. */
import { AGG, DUI, RETAIL, THEFT, charge, demo, kept, seed } from './kit.mjs';
const GUN = 1104, // § 6105(a)(1), 20 years
  SIMPLE = 85, // § 2701(a)(1), 2 years
  flat = t =>
    t
      .replace(/[\u200b\u2060]/g, '')
      .replace(/[\u00a0\s]+/g, ' ')
      .trim(),
  /* [the line, its number]. A charge of the offer keeps the uid of the one it was copied from. */
  numbered = l => l.map(([id, n, more]) => charge('c' + n, id, {}, { n, ...more })),
  THREE = [
    [AGG, 1],
    [GUN, 2],
    [DUI, 3],
  ],
  make = (charges, offer, o = {}) =>
    demo({
      label: '',
      prs: '2',
      dates: { offense: '2026-03-01' },
      charges: numbered(charges),
      offer: offer && numbered(offer),
      side: offer ? 'offer' : 'charged',
      ...o,
    }),
  FIRST = 'As charged, then with the offer now:';
export default ({ test, open, tab, close, assert }) => {
  const start = async (c, size = 'phone', o = {}) => {
      const p = await open(size, o);
      await seed(p, c);
      if (o.big)
        await p.evaluate(n => document.documentElement.style.setProperty('font-size', n + '%', 'important'), o.big);
      await tab(p, 'Case');
      /* The notice about a case of an earlier version is read once and then gone. */
      const ok = p.locator('.case .notice button', { hasText: /^OK$/ });
      if (await ok.count()) await ok.click();
      return p;
    },
    out = async (p, n) => {
      await p.getByRole('button', { name: new RegExp(`^Remove from offer, charge ${n},`) }).click();
      await p.waitForTimeout(150);
    },
    said = async (p, s) => flat(await p.locator(s).last().innerText()),
    focus = p => p.evaluate(() => document.activeElement.dataset.id || flat(document.activeElement.innerText)),
    /* The lines of figures in one place: name, as charged, with the offer. The length in years is only in the sheet. */
    figures = (p, s) =>
      p.locator(s + ' .moving > div').evaluateAll(l =>
        l.map(e => {
          const words = x => {
            const c = x.cloneNode(true);
            c.querySelectorAll('.sr, .yrs').forEach(y => y.remove());
            return c.textContent
              .replace(/[\u200b\u2060]/g, '')
              .replace(/[\u00a0\s]+/g, ' ')
              .trim();
          };
          return [words(e.querySelector('dt')), words(e.querySelector('dd > span')), words(e.querySelector('dd b'))];
        }),
      ),
    compare = async p => {
      await p.locator('.offer-now .link').click();
      await p.waitForSelector('.cmp-lead');
      await p.waitForTimeout(250);
    },
    /* Where a part stands: inside the part of the window that nothing covers, and how large it is. */
    place = (p, s) =>
      p
        .locator(s)
        .last()
        .evaluate(e => {
          const r = e.getBoundingClientRect(),
            tabs = document.querySelector('.tabs').getBoundingClientRect(),
            at = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(20, r.height / 2));
          return {
            seen: r.top >= 0 && r.top < (tabs.top > 0 ? tabs.top : innerHeight) && e.contains(at),
            whole: r.top >= 0 && r.bottom <= (tabs.top > 0 ? tabs.top : innerHeight) + 0.5,
            width: r.width,
            height: r.height,
            bottom: r.bottom,
            wide: document.documentElement.scrollWidth - innerWidth,
          };
        });

  test('offer: a charge that leaves shows the totals at once, in its own row, and Undo keeps the focus', async () => {
    const p = await start(make(THREE, THREE));
    await out(p, 2);
    /* 20, 20 and 5 years one after another, and without the firearm 20 and 5. */
    const l = await figures(p, '.offer-now');
    assert.deepEqual(l.at(-1), ['Ordinary maximum, consecutive', '45 years', '25 years']);
    assert.match(l[0][0], /^Guideline range for the minimum/, 'the range stands first');
    const t = await said(p, '.taken-out');
    assert.match(
      t,
      /^Firearms: persons not to possess Charge 2, removed from the offer\. Check any earlier deadlines\./,
    );
    assert.ok(t.includes(FIRST), t);
    assert.match(t, /Unofficial AI test\..* Compare totals$/);
    assert.equal(await focus(p), 'undo-c2');
    assert.ok((await place(p, '.taken-out .undo')).seen, 'Undo is out of view');
    assert.ok((await place(p, '.offer-now .moving')).seen, 'the figures are out of view');
    /* The next stop of the keyboard is the way to the whole comparison. */
    await p.keyboard.press('Tab');
    assert.equal(await p.evaluate(() => document.activeElement.innerText), 'Compare totals');
    await p.locator('.taken-out .undo').click();
    assert.equal(await p.locator('.offer-now, .taken-out').count(), 0);
    await close(p);
  });
  test('offer: the figures stand once, on the row that left last, and they are the first ones of the sheet', async () => {
    const p = await start(
        make(
          [
            [AGG, 1],
            [RETAIL, 2],
            [SIMPLE, 3],
          ],
          [
            [AGG, 1],
            [RETAIL, 2],
            [SIMPLE, 3],
          ],
        ),
      ),
      row = () =>
        p.evaluate(() => document.querySelector('.offer-now').closest('.taken-out').querySelector('.undo').dataset.id);
    await out(p, 1);
    assert.equal(await row(), 'undo-c1');
    await out(p, 2);
    assert.equal(await p.locator('.offer-now').count(), 1);
    assert.equal(await row(), 'undo-c2');
    /* Back in the offer and out of it once more: that charge is the last one again. */
    await p.locator('[data-id=undo-c1]').click();
    assert.equal(await row(), 'undo-c2');
    await out(p, 1);
    assert.equal(await row(), 'undo-c1');
    assert.equal(await p.locator('.taken-out').count(), 2);
    const here = await figures(p, '.offer-now'),
      t = await said(p, '.offer-now');
    await compare(p);
    const all = await figures(p, '.cmp-lead'),
      names = l => [...new Set(l.map(x => x[0].split(', ')[0]))];
    assert.deepEqual(here, all.slice(0, here.length));
    assert.equal(names(here).length, 2);
    assert.ok(t.includes(`${names(all).length - 2} more main figures change.`), t);
    await close(p);
  });
  test('offer: a charge that is removed on its own page shows the totals too, also from the last line of the screen', async () => {
    for (const [size, move] of [
      ['phone', 'reduce'],
      ['small', 'reduce'],
      ['phone', 'no-preference'],
      ['ipad', 'reduce'],
    ]) {
      const p = await start(make(THREE, THREE), size),
        at = size + ', ' + move,
        line = p.locator('.case .line-main').nth(1);
      await p.emulateMedia({ reducedMotion: move });
      /* Its line stands at the lower end of the list, right above the tabs. */
      await line.evaluate(e => {
        const box = e.closest('.pane') || document.scrollingElement;
        box.scrollBy({ top: e.getBoundingClientRect().top + 60 - innerHeight + 110, behavior: 'instant' });
      });
      await p.waitForTimeout(250);
      await line.click({ position: { x: 60, y: 20 } });
      await p.locator('.detail button', { hasText: 'Remove from the offer' }).click();
      await p.waitForTimeout(move === 'reduce' ? 200 : 700);
      assert.equal(await focus(p), 'undo-c2', at);
      assert.ok((await place(p, '.taken-out .undo')).seen, at + ': Undo is out of view');
      const f = await place(p, '.offer-now .moving'),
        tabs = await p.evaluate(() => document.querySelector('.tabs').getBoundingClientRect().top || innerHeight);
      assert.ok(f.seen, at + ': the figures are out of view');
      if (size === 'phone') assert.ok(f.bottom <= tabs, at + ': the figures are cut off');
      await close(p);
    }
  });
  test('offer: two charges of one name are told apart by their numbers, also for a screen reader', async () => {
    const l = [
        [THEFT, 1],
        [THEFT, 2],
        [AGG, 3],
      ],
      p = await start(make(l, l)),
      heard = async () => {
        await p.waitForTimeout(900);
        return flat(await p.locator('[data-voice]').first().textContent());
      };
    await out(p, 1);
    assert.match(await heard(), /^Charge 1, Theft by unlawful taking.*: removed from the offer\. Check any earlier/);
    await out(p, 2);
    assert.match(await heard(), /^Charge 2, Theft by unlawful taking.*: removed from the offer\. Check any earlier/);
    for (const n of [1, 2])
      assert.equal(await p.getByRole('button', { name: `Undo, charge ${n}, Theft by unlawful taking` }).count(), 1);
    await p.getByRole('button', { name: 'Undo, charge 1, Theft' }).click();
    assert.match(await heard(), /^Charge 1, Theft by unlawful taking.*: back in the offer\./);
    await close(p);
  });
  test('offer: a charge that only the offer had shows the totals too when it leaves', async () => {
    const p = await start(
      make(
        [
          [AGG, 1],
          [SIMPLE, 2],
        ],
        [
          [SIMPLE, 2],
          [THEFT, 4],
        ],
      ),
    );
    await out(p, 4);
    const t = await said(p, '.taken-out');
    assert.match(t, /Charge 4, removed from the offer\. Undo As charged, then/);
    assert.doesNotMatch(t, /deadlines/);
    assert.deepEqual((await figures(p, '.offer-now')).at(-1), ['Ordinary maximum, consecutive', '22 years', '2 years']);
    assert.match(t, /Unofficial AI test\..* Compare totals$/);
    await close(p);
  });
  test('offer: no figure stands in the row of the last charge, or beside a notice that only the sheet has', async () => {
    let p = await start(make([[AGG, 1]], [[AGG, 1]]));
    await out(p, 1);
    assert.match(await said(p, '.offer-now'), /^The offer has no charge yet\. Compare totals$/);
    await p.locator('.taken-out .undo').click();
    await p.waitForTimeout(400);
    assert.equal((await kept(p)).offer.length, 1);
    await close(p);
    /* Charge 1 is marked as merged into a lesser one, so the totals can be too low. */
    const l = [
      [AGG, 1],
      [SIMPLE, 2],
      [RETAIL, 3],
    ];
    p = await start(make(l, [[AGG, 1, { outcome: 'merged' }], ...l.slice(1)]));
    await out(p, 3);
    assert.equal(
      await said(p, '.offer-now'),
      'A notice goes with these totals. Read it under “Compare totals.” Compare totals',
    );
    await compare(p);
    assert.match(await said(p, '.sheet .notice.stop'), /marked as merged/);
    await close(p);
  });
  test('offer: the row fits small phones, a phone on its side and very large letters', async () => {
    for (const [size, o] of [
      ['small', {}],
      ['land', {}],
      ['ipad', {}],
      ['small', { big: 150 }],
      ['small', { big: 200 }],
      ['phone', { big: 200 }],
    ]) {
      const p = await start(make(THREE, THREE), size, o),
        at = size + ' ' + JSON.stringify(o);
      await out(p, 2);
      const undo = await place(p, '.taken-out .undo'),
        link = await place(p, '.offer-now .link');
      assert.ok(undo.seen && undo.whole, at + ': Undo is out of view');
      assert.equal(await focus(p), 'undo-c2', at);
      assert.ok(undo.width >= 44 && undo.height >= 44, at);
      /* In very large letters Undo stands under the name, so no word of the name breaks. Otherwise it stands beside it. */
      const name = await p.evaluate(() => {
        const b = document.querySelector('.taken-out b'),
          [n, u, card] = ['.taken-out b', '.taken-out .undo', '.rows'].map(s =>
            document.querySelector(s).getBoundingClientRect(),
          ),
          r = document.createRange();
        return {
          under: u.top >= n.bottom,
          line: u.left >= card.left,
          broken: [...b.textContent.matchAll(/[^\s\u00a0]+/g)]
            .filter(m => {
              r.setStart(b.firstChild, m.index);
              r.setEnd(b.firstChild, m.index + m[0].length);
              return new Set([...r.getClientRects()].filter(x => x.width > 0).map(x => Math.round(x.top))).size > 1;
            })
            .map(m => m[0]),
        };
      });
      assert.deepEqual(name, { under: !!o.big, line: !o.big, broken: [] }, at);
      assert.ok(link.height >= 44, at);
      assert.ok(link.wide <= 0, at + ': the page scrolls sideways');
      assert.deepEqual(
        await p.locator('.offer-now, .offer-now *').evaluateAll(l => {
          const r = document.querySelector('.taken-out').getBoundingClientRect().right;
          return l
            .filter(e => !e.closest('.sr, .yrs') && e.getBoundingClientRect().right > r + 1)
            .map(e => e.className || e.tagName);
        }),
        [],
        at + ': words leave the row',
      );
      await close(p);
    }
  });

  test('offer: a new offer begins without the row and the Undo of the one before', async () => {
    const p = await start(make(THREE, THREE)),
      row = name => p.locator('.case button.row', { hasText: name }),
      undo = p.locator('.toast button', { hasText: 'Undo' }),
      drop = async () => {
        await row('What the offer changes').click();
        await p.locator('.sheet button', { hasText: 'Remove the offer' }).click();
        await p.waitForSelector('.sheet', { state: 'detached' });
      };
    await out(p, 2);
    await drop();
    /* Undo brings that offer back, with the row of the charge that had left it. */
    await undo.click();
    assert.equal(await p.locator('.taken-out').count(), 1);
    await drop();
    await row('Compare with an offer').click();
    assert.match(await said(p, '.copied'), /^The offer is a copy of the 3 charges\./);
    assert.equal(await p.locator('.taken-out').count(), 0, 'a charge that left the old offer');
    assert.equal(await undo.count(), 0, 'the Undo of the old offer');
    await p.waitForTimeout(400);
    const c = await kept(p);
    assert.deepEqual([c.offer.length, c.charges.length, c.split], [3, 3, undefined]);
    await close(p);
  });
  test('offer: the message of a score goes with the charge that leaves, and its row has the only Undo', async () => {
    const p = await start(make(THREE, THREE), 'desk'),
      pane = p.locator('.detail');
    await p.locator('.case .line-main').nth(1).click();
    await pane.locator('.prs button').nth(4).click();
    await p.locator('.sheet button', { hasText: 'Change only this charge' }).click();
    await p.waitForSelector('.sheet', { state: 'detached' });
    assert.match(await said(p, '.toast'), /^Score 4 for this charge only/);
    await out(p, 2);
    assert.equal(await p.locator('.toast').count(), 0);
    await p.locator('.taken-out .undo').click();
    assert.equal(await p.locator('.sheet').count(), 0);
    await p.waitForTimeout(400);
    assert.equal((await kept(p)).offer.find(x => x.uid === 'c2').own, '4', 'it comes back with its score');
    await close(p);
  });
  test('offer: the sheet begins with what changes, and one tap leads to the consequences, with movement on too', async () => {
    for (const move of ['reduce', 'no-preference'])
      for (const [size, o] of [
        ['phone', {}],
        ['small', { big: 200 }],
      ]) {
        const p = await start(make(THREE, [THREE[0], THREE[2]]), size, o),
          at = `${size} ${o.big || 100}%, ${move}`;
        await p.emulateMedia({ reducedMotion: move });
        await p.locator('.case button.row', { hasText: 'What the offer changes' }).click();
        await p.waitForSelector('.cmp-lead');
        await p.waitForTimeout(500);
        const t = await said(p, '.cmp-lead'),
          [, n, m] = /^(\d+) main figures and (\d+) areas of consequences change\./.exec(t) || [];
        assert.ok(n, at + ': ' + t.slice(0, 90));
        assert.equal(+n, new Set((await figures(p, '.cmp-lead')).map(x => x[0].split(', ')[0])).size, at);
        assert.equal(+m, await p.locator('.sheet .moved').count(), at);
        const link = p.locator('.how-many .link');
        assert.ok((await link.boundingBox()).height >= 44, at);
        await link.click();
        await p.waitForTimeout(move === 'reduce' ? 150 : 900);
        assert.equal(await p.evaluate(() => document.activeElement.innerText), 'Consequences that change', at);
        const h = await place(p, '#consequences-change');
        assert.ok(h.seen, at + ': the heading is out of view');
        assert.ok(h.wide <= 0, at + ': the page scrolls sideways');
        await close(p);
      }
  });
  test('offer: without a consequence that changes the sheet says so and has no link to them', async () => {
    const l = [
        [AGG, 1],
        [RETAIL, 2],
      ],
      p = await start(make(l, l));
    await p.locator('.case button.row', { hasText: 'What the offer changes' }).click();
    await p.waitForSelector('.cmp-lead');
    assert.match(
      await said(p, '.cmp-lead'),
      /^No main figure and no area of consequences changes\. The offer has the same charges/,
    );
    assert.equal(await p.locator('.how-many .link').count(), 0);
    await close(p);
  });
};
