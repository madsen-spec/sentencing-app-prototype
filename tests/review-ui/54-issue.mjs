/* Report an issue [asked for on December 27, 2026]: it can be reached from every screen, says what goes with a report before anything is kept, sends nothing by itself, and leaves the screen behind it as it was. It goes out only as an email of the person's own, or by hand. The report itself is tested in tests/issue.test.mjs. */
import fs from 'node:fs';
import { demo, seed } from './kit.mjs';
import { ADDRESS } from '../../src/app/issue/address.js';

const flat = t =>
  t
    .replace(/[\u200b\u2060]/g, '')
    .replace(/[\u00a0\s]+/g, ' ')
    .trim();
export default ({ test, open, tab, look, assert, close, shut, row, court, SIZES }) => {
  const box = p => p.locator('dialog.issue'),
    flag = p => p.locator('[aria-label="Report an issue"]:visible').last(),
    facts = async p => {
      if (!(await box(p).locator('.is-facts[open]').count())) await box(p).getByText('What else goes with it').click();
      return flat(await box(p).locator('.is-facts').innerText());
    },
    leave = async p => {
      await p.keyboard.press('Escape');
      await box(p).waitFor({ state: 'detached' });
    },
    kept = p => p.evaluate(() => localStorage.getItem('colloquy2.issues'));

  test('issue: every screen has the flag, and the report names the screen without what stands on it', async () => {
    const p = await open();
    await seed(p, demo({ label: 'SECRET LABEL' }));
    for (const t of ['Charges', 'Case', 'Matrix', 'Guide']) {
      await tab(p, t);
      await flag(p).click();
      const said = await facts(p);
      assert.match(said, new RegExp('Screen: ' + t), t);
      assert.match(said, /Colloquy \d+\.\d+\.\d+.*sources checked/);
      assert.doesNotMatch(flat(await box(p).innerText()), /SECRET|Aggravated|prior record score 1/i, t);
      await leave(p);
    }
    await look(p, '2702(a)(1)');
    await flag(p).click();
    assert.match(await facts(p), /page of a charge/);
    /* The line of the open charge goes in only when it is ticked. */
    assert.match(flat(await box(p).innerText()), /Add the line of the open charge 18 Pa\.C\.S\. § 2702\(a\)\(1\)/);
    assert.equal(await box(p).locator('.is-tick input').isChecked(), false);
    await leave(p);
    await tab(p, 'Case');
    await p.locator('[data-id=about]').click();
    await p.waitForSelector('.sheet');
    await p.locator('.sheet [aria-label="Report an issue"]').click();
    assert.match(await facts(p), /Screen: Case, with a sheet open/);
    await leave(p);
    assert.equal(await p.locator('.sheet').count(), 1, 'the sheet behind it is still open');
    await shut(p);
    await court(p);
    await flag(p).click();
    assert.match(await facts(p), /Screen: Court view/);
    await leave(p);
    await close(p);
  });
  test('issue: kept, read again, saved as a file and deleted, and nothing leaves by itself', async () => {
    const p = await open();
    await tab(p, 'Guide');
    await row(p, 'Report an issue').click();
    const keep = box(p).getByRole('button', { name: 'Keep it here' });
    assert.equal(await keep.isDisabled(), true);
    await box(p).getByText('A figure or a rule looks wrong').click();
    await box(p).getByLabel('What happened?').fill('The range is one step too low.');
    /* A look at the screen behind loses nothing. */
    await leave(p);
    await row(p, 'Report an issue').click();
    assert.equal(await box(p).getByLabel('What happened?').inputValue(), 'The range is one step too low.');
    await keep.click();
    await box(p).getByText('The report is kept on this device. Send it when you are ready.').waitFor();
    assert.match(await kept(p), /one step too low/);
    await box(p).locator('.is-kept summary').first().click();
    const shown = await box(p).locator('.is-kept pre').innerText();
    assert.match(shown, /What happened:\nThe range is one step too low\./);
    const [file] = await Promise.all([
      p.waitForEvent('download', { timeout: 5000 }).catch(() => null),
      box(p).getByRole('button', { name: 'Share or save' }).click(),
    ]);
    if (file) {
      assert.match(file.suggestedFilename(), /^colloquy-issue-\d{4}-\d\d-\d\d-\w+\.txt$/);
      assert.equal(
        fs
          .readFileSync(await file.path(), 'utf8')
          .replace(/^\ufeff/, '')
          .trim(),
        shown.trim(),
      );
    }
    await p.reload();
    await p.waitForSelector('.tabs');
    await flag(p).click();
    await box(p).locator('.is-kept li').waitFor();
    await box(p).getByRole('button', { name: 'Delete' }).click();
    assert.match(await kept(p), /one step/, 'the first press only asks');
    await box(p).getByRole('button', { name: 'Delete for good' }).click();
    await box(p).locator('.is-kept').waitFor({ state: 'detached' });
    await box(p).getByText('The report was deleted.').waitFor();
    assert.equal(await kept(p), null);
    await close(p);
  });
  test('issue: the email holds the report word for word, and a report that is too long for a link says so', async () => {
    const p = await open(),
      say = box(p).locator('p[role=status]'),
      /* What the browser itself was asked to open, not what the page meant to. */
      mails = () => p.away,
      until = async n => {
        for (let i = 0; i < 40 && mails().length < n; i++) await p.waitForTimeout(50);
        assert.equal(mails().length, n);
      };
    await tab(p, 'Matrix');
    await flag(p).click();
    /* Where it goes is said before the press. */
    assert.ok(flat(await box(p).innerText()).includes(`Opens your own mail app. The email goes to ${ADDRESS}`));
    const send = box(p).getByRole('button', { name: 'Keep and email' });
    assert.equal(await send.isDisabled(), true);
    await box(p).getByText('A figure or a rule looks wrong').click();
    await box(p).getByLabel('What happened?').fill('Cell 9 & PRS 2:\n+1 month, 100% off');
    await until(0);
    await send.click();
    await say.getByText('It is sent only when you press Send there.').waitFor();
    await until(1);
    await box(p).locator('.is-kept summary').click();
    const shown = await box(p).locator('.is-kept pre').textContent(),
      [link] = mails(),
      u = new URL(link);
    assert.equal(u.pathname, ADDRESS);
    assert.equal(u.searchParams.get('subject'), 'Colloquy issue: A figure or a rule looks wrong');
    assert.equal(u.searchParams.get('body').replace(/\r\n/g, '\n'), shown);
    assert.match(await kept(p), /100% off/);
    /* Too long for a link: kept, no link, and the way out is named. */
    await box(p).getByLabel('What happened?').fill('word '.repeat(600));
    await send.click();
    await say.getByText('This report is too long for an email link.').waitFor();
    assert.ok((await say.innerText()).includes(ADDRESS));
    assert.equal(await box(p).locator('.is-kept li').count(), 2);
    await until(1);
    /* The same from the list. A double press opens one email. */
    await box(p).locator('.is-kept li').nth(1).getByRole('button', { name: 'Email' }).dblclick();
    await p.waitForTimeout(300);
    await until(2);
    assert.equal(mails()[1], link);
    assert.equal(await p.locator('.tabs').count(), 1, 'the page stays');
    p.away = [];
    await close(p);
  });
  test('issue: Erase saved data takes the reports out too', async () => {
    const p = await open();
    await seed(p, demo());
    await flag(p).click();
    await box(p).getByLabel('What happened?').fill('To be erased.');
    await box(p).getByRole('button', { name: 'Keep it here' }).click();
    await box(p).locator('.is-kept li').waitFor();
    await leave(p);
    await tab(p, 'Guide');
    await row(p, 'Privacy').click();
    await p.locator('.sheet .btn', { hasText: 'Erase saved data' }).click();
    await p.locator('.sheet .btn.red').click();
    await p.waitForFunction(() => localStorage.getItem('colloquy2.issues') === null);
    await close(p);
    /* The device lets nothing be removed. A report is named as left only where there is one. */
    for (const one of [false, true]) {
      const q = await open();
      await seed(q, demo());
      await q.evaluate(one => {
        if (one) localStorage.setItem('colloquy2.issues', '[{"id":"r1","at":"2026-12-01T00:00:00Z","text":"x"}]');
        Storage.prototype.removeItem = () => {
          throw new DOMException('', 'SecurityError');
        };
      }, one);
      await tab(q, 'Guide');
      await row(q, 'Privacy').click();
      await q.locator('.sheet .btn', { hasText: 'Erase saved data' }).click();
      await q.locator('.sheet .btn.red').click();
      const said = flat(await q.locator('[data-erased=no]').innerText());
      (one ? assert.match : assert.doesNotMatch)(said, /a report of an issue/);
      await close(q);
    }
  });
  test('issue: a device that keeps nothing says so, also after the report was saved as a file', async () => {
    const p = await open('small');
    await p.evaluate(() => {
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if (/issues/.test(k)) throw new DOMException('', 'QuotaExceededError');
        return set.call(this, k, v);
      };
      delete Navigator.prototype.share;
      delete Navigator.prototype.canShare;
    });
    await flag(p).click();
    await box(p).getByLabel('What happened?').fill('One.');
    await box(p).getByRole('button', { name: 'Keep it here' }).click();
    const note = box(p).getByText(
      'This device did not keep the report. Share it now, or it is gone when the app closes.',
    );
    await note.waitFor();
    /* The words stand where they can be seen, on a small phone too. */
    await p.waitForFunction(() => document.activeElement?.matches('dialog.issue [role=status]'));
    const at = await note.boundingBox();
    assert.ok(at.y > 40 && at.y + at.height <= 568, JSON.stringify(at));
    await box(p).getByText('Reports in this window').waitFor();
    await close(p);
  });
  test('issue: a second window that has no room left keeps what was typed and says so', async () => {
    const p = await open(),
      q = await p.context().newPage(),
      say = x => box(x).locator('p[role=status]');
    await p.evaluate(() =>
      localStorage.setItem(
        'colloquy2.issues',
        JSON.stringify(
          Array.from({ length: 49 }, (_, i) => ({ id: 'r' + i, at: '2026-12-01T00:00:00Z', text: 't' + i, facts: [] })),
        ),
      ),
    );
    await q.goto(p.url());
    await q.waitForSelector('.tabs');
    for (const x of [p, q]) {
      await flag(x).click();
      await box(x).locator('.is-kept li').first().waitFor();
      await box(x)
        .getByLabel('What happened?')
        .fill(x === p ? 'from the first' : 'from the second');
    }
    const keep = x => box(x).getByRole('button', { name: 'Keep it here' }).click();
    await keep(p);
    await say(p).getByText('The report is kept on this device').waitFor();
    await keep(q);
    await say(q).getByText('There was no room for this report, so it was not kept.').waitFor();
    assert.equal(await box(q).getByLabel('What happened?').inputValue(), 'from the second');
    assert.equal(JSON.parse(await kept(p)).length, 50);
    /* The same with the email. The report is not in the list, so nothing points to the list for sending it. */
    await p.evaluate(() => {
      const l = JSON.parse(localStorage.getItem('colloquy2.issues'));
      localStorage.setItem('colloquy2.issues', JSON.stringify(l.slice(1)));
    });
    await q.keyboard.press('Escape');
    await flag(q).click();
    await box(q).locator('.is-kept li').first().waitFor();
    await p.evaluate(() => {
      const l = JSON.parse(localStorage.getItem('colloquy2.issues'));
      localStorage.setItem('colloquy2.issues', JSON.stringify([{ ...l[0], id: 'last' }, ...l]));
    });
    await box(q).getByRole('button', { name: 'Keep and email' }).click();
    await say(q).getByText('There was no room for this report').waitFor();
    assert.equal(
      flat(await say(q).innerText()),
      'Your mail app should open with the report. It is sent only when you press Send there. There was no room for this report, so it was not kept. Delete one below and keep it then.',
    );
    await close(p);
  });
  test('issue: the flag leaves the buttons of Court view to the finger', async () => {
    for (const size of ['land', 'ipad', 'phone']) {
      const p = await open(size);
      await seed(p, demo());
      await tab(p, 'Case');
      await court(p);
      const over = await p.evaluate(() =>
        [...document.querySelectorAll('.court button')].flatMap(b => {
          const r = b.getBoundingClientRect();
          if (!r.width || b.closest('.ages') || r.top >= innerHeight) return [];
          const hits = Array.from({ length: Math.floor(r.height / 2) - 1 }, (_, i) =>
            document.elementFromPoint(r.x + r.width * 0.6, r.y + 1 + i * 2)?.closest('.to-issue'),
          );
          const n = hits.filter(Boolean).length / hits.length;
          return n > 0.1 ? [`${b.getAttribute('aria-label') || b.textContent} ${Math.round(n * 100)}%`] : [];
        }),
      );
      assert.deepEqual(over, [], size);
      await close(p);
    }
  });
  test('issue: the tick for the open charge never passes to another charge, and the app’s own lines can be named', async () => {
    const p = await open(),
      tick = () => box(p).locator('.is-tick input');
    await tab(p, 'Charges');
    await look(p, '2702(a)(1)');
    await flag(p).click();
    await tick().check();
    await box(p).getByLabel('What happened?').fill('Held back.');
    await leave(p);
    await flag(p).click();
    assert.equal(await tick().isChecked(), true);
    await leave(p);
    await p.keyboard.press('Escape');
    await look(p, 'retail theft summary');
    await flag(p).click();
    assert.match(flat(await box(p).innerText()), /Add the line of the open charge 18 Pa\.C\.S\. § 3929/);
    assert.equal(await tick().isChecked(), false);
    assert.equal(await box(p).getByLabel('What happened?').inputValue(), 'Held back.');
    await close(p);
  });
  test('issue: it fits every size, in both color schemes and in large type', async () => {
    for (const [size, scheme, big] of SIZES.filter((_, i) => i % 2 === 0)) {
      const p = await open(size, { scheme, big });
      await p.evaluate(() =>
        localStorage.setItem('colloquy2.issues', '[{"id":"r1","at":"2026-12-01T00:00:00Z","text":"x","facts":[]}]'),
      );
      await flag(p).click();
      await box(p).locator('.is-kept li').waitFor();
      await box(p).getByLabel('What happened?').fill('x');
      const bad = await p.evaluate(() => {
        const d = document.querySelector('dialog.issue'),
          r = d.getBoundingClientRect(),
          out = [];
        if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) out.push('outside');
        for (const e of d.querySelectorAll('*'))
          if (e.scrollWidth > e.clientWidth + 2 && e.clientWidth && getComputedStyle(e).display !== 'inline')
            out.push(e.tagName + '.' + e.className + ' ' + e.scrollWidth + '>' + e.clientWidth);
        const b = [...d.querySelectorAll('button')].filter(x => x.getBoundingClientRect().height < 40);
        return [...out, ...b.map(x => 'low button ' + x.textContent)];
      });
      assert.deepEqual(bad, [], `${size} ${scheme} ${big || 100}%`);
      await close(p);
    }
  });
};
