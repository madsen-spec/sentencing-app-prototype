/* The check before a PDF names near its top what is still open and how many answers are private, each with its way down. */
import { AGG, DUI, charge, demo, seed } from './kit.mjs';
const flat = t =>
    t
      .replace(/[\u200b\u2060]/g, '')
      .replace(/[\u00a0\s]+/g, ' ')
      .trim(),
  one = (o = {}) => demo({ label: '', prs: '2', charges: [charge('a1', AGG)], ...o }),
  two = (o = {}) => one({ dates: { offense: '2026-03-01' }, charges: [charge('a1', AGG), charge('a2', DUI)], ...o });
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
    shut = async p => {
      await p.keyboard.press('Escape');
      await p.waitForSelector('.sheet', { state: 'detached' });
    },
    preview = async (p, name) => {
      await p.locator('.outputs button.row', { hasText: name }).click();
      await p.locator('.sheet .btn', { hasText: /^Save test PDF$/ }).waitFor();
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
            width: r.width,
            height: r.height,
            bottom: r.bottom,
            wide: document.documentElement.scrollWidth - innerWidth,
          };
        });
  const PRIVATE = { gun: true, noncitizen: true },
    ways = async p => (await p.locator('.to-parts .link').allInnerTexts()).map(flat);
  test('check before a PDF: what is open and how many answers are private stand near the top, each with its way down', async () => {
    const p = await start(two({ profile: PRIVATE }));
    for (const name of ['Client summary', 'Short report', 'Full report']) {
      await preview(p, name);
      const [first, second, ...more] = await ways(p);
      assert.deepEqual(more, [], name);
      /* The number is that of the points listed, with those in the closed row. */
      const listed = await p.evaluate(() => {
        const part = document.getElementById('still-open').closest('section');
        return (
          part.querySelectorAll('.open-points > li').length +
          (parseInt(part.querySelector('.fold')?.innerText, 10) || 0)
        );
      });
      assert.equal(first, `Still open: ${listed} ${listed === 1 ? 'point' : 'points'}`, name);
      assert.match(second, /^Private answers: \d+$/, name + ': the link names an answer');
      /* Both stand above the list and in the first view. */
      const top = await p.locator('.sheet .sum').first().boundingBox();
      for (const s of ['.to-parts .link:first-child', '.to-parts .link:last-child']) {
        const at = await place(p, s);
        assert.ok(at.seen && at.bottom <= top.y, name + ': ' + s);
        assert.ok(at.height >= 44 && at.width >= 44, name + ': ' + s);
      }
      for (const [i, id] of [
        [1, 'private-answers'],
        [0, 'still-open'],
      ]) {
        await p.locator('.to-parts .link').nth(i).click();
        await p.waitForTimeout(150);
        assert.equal(await p.evaluate(() => document.activeElement.id), id, name);
        assert.ok((await place(p, '#' + id)).seen, name + ': the heading is out of view');
        await p.locator('.sheet-body').evaluate(e => e.scrollTo(0, 0));
      }
      await shut(p);
    }
    await close(p);
  });
  test('check before a PDF: what was opened for one client is closed for the next', async () => {
    const p = await start(two({ label: 'CLIENT A', profile: PRIVATE })),
      folds = open => p.locator(`.sheet .fold[aria-expanded=${open}]`).count();
    await p.evaluate(x => {
      const l = JSON.parse(localStorage['colloquy2.cases'] || '[]');
      localStorage['colloquy2.cases'] = JSON.stringify([...l, x]);
    }, two({ id: 'demo2', label: 'CLIENT B', profile: PRIVATE }));
    await p.reload();
    await p.waitForSelector('.tabs');
    await tab(p, 'Case');
    await preview(p, 'Client summary');
    const all = await folds(false);
    for (let i = 0; i < all; i++) await p.locator('.sheet .fold[aria-expanded=false]').first().click();
    assert.ok((await folds(true)) >= 3);
    await shut(p);
    await p.locator('[aria-label="Saved cases"]').click();
    await p.locator('.sheet .line-main', { hasText: 'CLIENT B' }).click();
    await p.waitForSelector('.sheet', { state: 'detached' });
    await preview(p, 'Client summary');
    assert.equal(await folds(true), 0);
    await close(p);
  });
  test('check before a PDF: with movement on the way down ends at its heading, and without a private answer there is only one', async () => {
    const p = await start(two({ profile: { gun: true } }));
    await p.emulateMedia({ reducedMotion: 'no-preference' });
    await preview(p, 'Client summary');
    await p.waitForTimeout(400);
    await p.locator('.to-parts .link').last().click();
    await p.waitForTimeout(900);
    assert.equal(await p.evaluate(() => document.activeElement.id), 'private-answers');
    assert.ok((await place(p, '#private-answers')).seen);
    await close(p);
    const q = await start(one());
    await preview(q, 'Short report'); // a day counts as such an answer, and the client summary needs one
    assert.equal(await q.locator('#private-answers').count(), 0);
    const l = await ways(q);
    assert.equal(l.length, 1);
    assert.match(l[0], /^Still open: \d+ points?$/);
    await close(q);
  });
  test('check before a PDF: the day of the offense is no private answer of a client summary, and the closed rows say what they hold', async () => {
    const reminders = [
        { id: 'r1', from: 'urgent', at: '2026-12-30' },
        { id: 'r2', from: 'next', at: '2027-01-12T09:30' },
      ],
      p = await start(two({ reminders })),
      rows = () => p.locator('.sheet .fold').allInnerTexts();
    for (const [name, n] of [
      ['Client summary', 0],
      ['Short report', 1],
    ]) {
      await preview(p, name);
      assert.equal(await p.locator('#private-answers').count(), n, name);
      assert.deepEqual((await ways(p)).slice(1), n ? ['Private answers: 1'] : [], name);
      const t = (await rows()).map(flat);
      assert.ok(
        t.some(x => /^\d+ more open points Dates from the interview, questions not asked, /.test(x)),
        t.join(' | '),
      );
      assert.ok(t.includes('Figures In short. The pages have the exact words.'), t.join(' | '));
      await shut(p);
    }
    await close(p);
  });
  test('check before a PDF: the two ways down fit a small phone and very large letters', async () => {
    for (const o of [{}, { big: 200 }]) {
      const p = await start(two({ profile: PRIVATE }), 'small', o);
      await preview(p, 'Client summary');
      for (const b of await p.locator('.to-parts .link').all()) {
        const r = await b.boundingBox();
        assert.ok(r.height >= 44 && r.x >= 0 && r.x + r.width <= 320, JSON.stringify([o, r]));
      }
      assert.ok((await place(p, '.to-parts')).wide <= 0);
      await close(p);
    }
  });
};
