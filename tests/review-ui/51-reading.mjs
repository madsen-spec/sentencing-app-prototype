/* The report as a page to read, from the preview that comes before every PDF [P03]. It has the words of exactly that PDF, in one column, with headings, tables and links that a keyboard and a screen reader can follow. */
import { demo, seed, kept, openScore } from './kit.mjs';
const flat = t =>
  t
    .replace(/[\u200b\u2060]/g, '')
    .replace(/[\u00a0\s]+/g, ' ')
    .trim();
export default ({ test, open, tab, row, close, assert }) => {
  const READ = '[data-id=read]',
    start = async (c, kind = 'Full report', size = 'phone', o) => {
      const p = await open(size, o);
      await seed(p, c);
      await tab(p, 'Case');
      await row(p, kind).click();
      await p.locator('.sheet .btn', { hasText: /^(?:Save|Share) test PDF$/ }).waitFor();
      return p;
    },
    read = async p => {
      await p.locator(READ).click();
      await p.waitForSelector('.reading');
    },
    /* Where a part stands under the head of the sheet. */
    under = (p, text) =>
      p.evaluate(t => {
        const box = document.querySelector('.sheet-body').getBoundingClientRect(),
          h = [...document.querySelectorAll('.reading h3, .reading h2')].find(e => e.innerText === t);
        return h ? Math.round(h.getBoundingClientRect().top - box.top) : null;
      }, text),
    focus = p => p.evaluate(() => (document.activeElement.innerText || '').trim().slice(0, 80));

  test('P03 the preview offers the same report as a page, with the headings, the tables and the warning of the PDF, and makes no file', async () => {
    const p = await start(demo()),
      got = [];
    p.on('download', d => got.push(d.suggestedFilename()));
    await read(p);
    const t = flat(await p.locator('.reading').innerText());
    for (const s of [
      'Unofficial software test',
      'Do first',
      'At a glance',
      'Firearms',
      'Record clearing',
      'Aggravated assault',
    ])
      assert.ok(t.includes(s), s);
    /* The sheet has the title. Each step below it is one level. */
    const steps = await p
      .locator('.sheet')
      .evaluate(s => [...s.querySelectorAll('h1,h2,h3,h4,h5')].map(h => +h.tagName[1]));
    assert.equal(steps[0], 2);
    steps.slice(1).reduce((a, b) => {
      assert.ok(b > 2 && b <= a + 1, `a heading steps from h${a} to h${b}`);
      return b;
    }, 2);
    assert.ok(steps.length > 12);
    const loose = await p.evaluate(
      () => [...document.querySelectorAll('.reading th')].filter(e => !/^(?:col|row)$/.test(e.scope)).length,
    );
    assert.equal(loose, 0, 'a table heading that names nothing');
    assert.ok((await p.locator('.reading').getByRole('rowheader').count()) > 9);
    assert.ok((await p.locator('.reading').getByRole('table').count()) > 2);
    assert.deepEqual(got, []);
    await close(p);
  });

  test('P03 with the keyboard: a row of “At a glance” leads to its part, and the part leads back', async () => {
    const p = await start(demo());
    await read(p);
    const go = p.locator('.reading').getByRole('link', { name: 'Go to Firearms', exact: true });
    await go.focus();
    await p.keyboard.press('Enter');
    await p.waitForTimeout(700);
    assert.equal(await focus(p), 'Firearms');
    const at = await under(p, 'Firearms');
    assert.ok(at > -4 && at < 90, `the part begins ${at} px under the head of the sheet`);
    /* The next stop after the heading is the way back. */
    await p.keyboard.press('Tab');
    assert.match(await focus(p), /^At a glance: page \d+$/);
    await p.keyboard.press('Enter');
    await p.waitForTimeout(700);
    assert.equal(await focus(p), 'At a glance');
    const top = await under(p, 'At a glance');
    assert.ok(top > -4 && top < 90, `“At a glance” stands ${top} px under the head of the sheet`);
    assert.equal(new URL(p.url()).hash, '', 'the address of the app has changed');
    await close(p);
  });

  test('P03 back to the check: the same preview, at the same place, and its button still makes the file', async () => {
    const p = await start(demo(), 'Short report'),
      /* The name of the file stands under “File details” since December 28, 2026. */
      details = p.locator('#in-file, [aria-controls=in-file], .sheet .fold', { hasText: 'File details' }).first();
    await details.click();
    const name = await p.locator('.sheet .file').innerText();
    await read(p);
    assert.equal(await p.locator('.sheet .btn', { hasText: /test PDF/ }).count(), 0, 'a file from the page');
    await p.locator('.sheet .btn', { hasText: /^Back to the check$/ }).click();
    /* The page that opens is the one that takes the focus. The first page of the PDF stands in the check itself since December 28, 2026. */
    await p.waitForSelector('.reading[tabindex]', { state: 'detached' });
    assert.equal(await p.evaluate(s => document.activeElement === document.querySelector(s), READ), true);
    const seen = await p.evaluate(s => {
      const r = document.querySelector(s).getBoundingClientRect();
      return r.top >= 0 && r.bottom <= innerHeight;
    }, READ);
    assert.ok(seen, 'the button that was pressed is out of view');
    assert.equal(await p.locator('.sheet .file').innerText(), name);
    const file = p.waitForEvent('download');
    await p.locator('.sheet .btn', { hasText: /^Save test PDF$/ }).click();
    assert.equal((await file).suggestedFilename().replace(/\.pdf$/, ''), name.replace(/\.pdf$/, ''));
    await close(p);
  });

  test('P03 the page is a picture of one state: a change in another window ends it, and the check says so', async () => {
    const p = await start(demo({ prs: '1' }));
    await read(p);
    const q = await p.context().newPage();
    await q.goto(p.url());
    await q.waitForSelector('.tabs');
    await q.locator('.tabs button', { hasText: 'Case' }).click();
    await openScore(q);
    await q.locator('.prs button').nth(3).click();
    const sure = q.locator('.sheet .btn', { hasText: /^Change \d+ charges/ });
    await sure.click({ timeout: 2500 }).catch(() => {});
    await p.waitForFunction(() =>
      /has just changed in another window/.test(document.querySelector('.sheet').innerText),
    );
    assert.equal(await p.locator('.reading[tabindex]').count(), 0, 'the old words are still there');
    assert.match(flat(await p.locator('.sheet').innerText()), /Prior record score 3, /);
    await close(p);
  });

  test('P03 the client’s summary reads the same way, in the client’s words, with nothing of the lawyer’s reports', async () => {
    const p = await start(demo({ dates: { offense: '2026-03-01' } }), 'Client summary'); // it waits for a day of the offense
    await read(p);
    const t = flat(await p.locator('.reading').innerText());
    assert.match(t, /Unofficial software test/);
    assert.match(t, /Ask your lawyer|your lawyer/);
    assert.doesNotMatch(t, /Legal interpretation pending|Report review pending|OGS/);
    await close(p);
  });

  for (const [size, o, name] of [
    ['phone', {}, 'phone'],
    ['small', { big: 200 }, 'smallest phone at twice the type size'],
    ['ipad', {}, 'tablet'],
    ['phone', { scheme: 'dark' }, 'dark'],
  ])
    test(`P03 the page fits, ${name}: nothing runs past its side, and every link is large enough to press`, async () => {
      const p = await start(demo(), 'Full report', size, o);
      await read(p);
      const over = await p.evaluate(() => {
        const box = document.querySelector('.sheet-body'),
          right = box.getBoundingClientRect().right;
        return [
          box.scrollWidth - box.clientWidth,
          [...document.querySelectorAll('.reading *')]
            .filter(e => e.getClientRects().length && e.getBoundingClientRect().right > right + 1)
            .map(e => e.tagName + ' ' + e.innerText.slice(0, 40))
            .slice(0, 3),
        ];
      });
      assert.ok(over[0] <= 0, `${over[0]} px sideways`);
      assert.deepEqual(over[1], []);
      const low = await p.evaluate(
        () =>
          [...document.querySelectorAll('.reading a[href^="#"]')]
            .map(a => a.getBoundingClientRect())
            .filter(r => r.height < 24 || r.width < 24).length,
      );
      assert.equal(low, 0, 'links that are too small');
      await close(p);
    });

  test('P03 what was read leaves no trace: the case that is kept has nothing new', async () => {
    const p = await start(demo()),
      was = await kept(p);
    await read(p);
    await p.locator('.sheet .btn', { hasText: /^Back to the check$/ }).click();
    await p.waitForTimeout(400);
    assert.deepEqual(await kept(p), was);
    await close(p);
  });

  test('P03 a line that is bold in the PDF is bold on the page to read and in the check before it', async () => {
    const p = await start(demo({ dates: { offense: '2026-03-01' } }), 'Client summary', 'phone', { scheme: 'dark' }),
      weights = () =>
        p
          .locator('.reading')
          .evaluateAll(l =>
            l.flatMap(e =>
              [...e.querySelectorAll('p')]
                .filter(x => /still being checked|The law in this sheet was checked/.test(x.innerText))
                .map(x => [x.innerText.trim().slice(0, 12), getComputedStyle(x).fontWeight]),
            ),
          );
    const SAME = [
      ['The law in t', '400'],
      ['Your sentenc', '600'],
    ];
    await p.locator('[data-id=rest-of-page]').click();
    assert.deepEqual(await weights(), SAME);
    await read(p);
    assert.deepEqual(await weights(), SAME);
    await close(p);
  });
};
