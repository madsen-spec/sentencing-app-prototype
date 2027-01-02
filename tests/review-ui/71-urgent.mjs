/* What has to be done now, on the screen: the way to a new urgent task, its color, the hour that is missing, the short rows above the figures, and the question about a child-care center. */
import { demo, seed, kept, charge, AGG, DUI } from './kit.mjs';
const INDECENT = 286, // § 3126(a)(1), M-2
  DAY = '2026-12-24', // the clock of every page here: December 24, 2026 at noon
  WORKER = { children: true, childRole: ['employee'] },
  arrest = at => ({ events: [{ id: 'e1', kind: 'arrest', at }] }),
  ORDER = { id: 'o1', kind: 'temporary', county: 'Berks', served: '2026-12-23T18:00', until: '2027-06-01' };
const flat = t =>
  t
    .replace(/[\u200b\u2060]/g, '')
    .replace(/[\u00a0\s]+/g, ' ')
    .trim();
export default ({ test, open, tab, court, close, assert }) => {
  const said = async (p, s) => flat(await p.locator(s).first().innerText()),
    start = async (c, size, o) => {
      const p = await open(size, { day: DAY, ...o });
      await seed(p, demo({ charges: [charge('a1', INDECENT)], ...c }));
      if (o && o.big)
        await p.evaluate(n => document.documentElement.style.setProperty('font-size', n + '%', 'important'), o.big);
      await tab(p, 'Case');
      return p;
    },
    save = async p => {
      await p.locator('.sheet .btn', { hasText: /^Save/ }).click();
      await p.waitForSelector('.sheet', { state: 'detached' });
      await p.waitForTimeout(150);
    },
    yes = (p, id, name = 'Yes') =>
      p.locator(`.sheet [data-id=ask-${id}]`).getByRole('radio', { name, exact: true }).click(),
    paid = p => p.locator('.sheet button', { hasText: 'Paid work with children' }).click(),
    /* The key of the row that has the focus. */
    onRow = p => p.evaluate(() => document.activeElement.dataset.key || document.activeElement.outerHTML.slice(0, 120)),
    /* How far the row with the focus and the heading of its list stand below the top of the window. */
    places = p =>
      p.evaluate(() => {
        const row = document.activeElement,
          top = e => Math.round(e.getBoundingClientRect().top);
        return { row: top(row), head: top(row.closest('.first').querySelector('h2')), high: innerHeight };
      }),
    fits = async (p, name) =>
      assert.ok(await p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth), name + ': too wide'),
    link = (p, name) => p.locator('.saved-line').getByRole('button', { name, exact: true }),
    door = '[data-id=duty-childcare-entry]',
    ask = async (p, name) => {
      await p.locator(door).click();
      await p.locator('.sheet').getByRole('radio', { name, exact: true }).click();
    };

  /* ---- the dates from the interview ---- */
  test('dates from the interview: Undo shows the row where it stands again, with the focus', async () => {
    for (const size of ['phone', 'small', 'desk']) {
      const p = await start(
          {
            charges: [charge('a1', AGG), charge('a2', DUI)],
            reminders: [
              { id: 'r1', from: 'urgent', at: '2026-12-20' },
              { id: 'r2', from: 'next', at: '2027-01-12' },
            ],
          },
          size,
        ),
        part = () =>
          p.evaluate(() => document.activeElement.closest('[data-id=reminders]')?.closest('.first').className);
      await p.locator('[data-id=reminders]').click();
      await p.locator('.sheet').getByRole('radio', { name: 'Yes' }).first().click();
      await p
        .locator('.sheet')
        .getByRole('button', { name: /^Remove/ })
        .last()
        .click();
      await save(p);
      assert.match(await part(), /next/, size);
      await p.locator('.toast button', { hasText: 'Undo' }).click();
      assert.match(await part(), /now/, size);
      const [top, bottom, low] = await p.evaluate(() => {
        const r = document.activeElement.getBoundingClientRect(),
          tabs = document.querySelector('.tabs').getBoundingClientRect();
        return [r.top, r.bottom, tabs.width > tabs.height ? tabs.top : innerHeight];
      });
      assert.ok(top >= 0 && bottom <= low, `${size}: the row stands at ${top} to ${bottom}`);
      await close(p);
    }
  });

  /* ---- the way to a new urgent task ---- */
  test('urgent tasks: after the private answers the first link leads to the new urgent task, and the second to the rest', async () => {
    const p = await start({ charges: [charge('a1', AGG)] });
    await p.locator('[data-id=about]').click();
    await yes(p, 'children');
    await paid(p);
    /* What a screen reader hears, each time it changes. */
    await p.evaluate(() => {
      window.heard = [];
      new MutationObserver(() => {
        const t = [...document.querySelectorAll('[aria-live], [role=status]')].map(e => e.textContent.trim());
        t.filter(x => /saved/i.test(x)).forEach(x => window.heard.push(x));
      }).observe(document.body, { childList: true, subtree: true, characterData: true });
    });
    await save(p);
    assert.equal(
      await said(p, '.saved-line'),
      '1 answer saved Go to the new urgent task Review new issues Jump to totals',
    );
    assert.doesNotMatch(await said(p, '.saved-line'), /child|work|notice|hour/i);
    await p.waitForTimeout(400);
    const heard = (await p.evaluate(() => window.heard)).map(flat).filter(t => /answer saved\./.test(t));
    assert.deepEqual([...new Set(heard)], ['1 answer saved. 1 new urgent task.']);
    await link(p, 'Go to the new urgent task').click();
    await p.waitForTimeout(300);
    assert.equal(await onRow(p), 'cps-notice:first');
    const at = await places(p);
    assert.ok(at.head >= 0 && at.row > at.head && at.row < at.high / 2, JSON.stringify(at));
    /* The row is still one of the places that the Tab key stops at, and Enter opens its sheet. */
    assert.equal(await p.evaluate(() => document.activeElement.tabIndex), 0);
    await p.keyboard.press('Enter');
    assert.match(await said(p, '.sheet h2'), /72 hours/);
    await p.keyboard.press('Escape');
    await p.waitForSelector('.sheet', { state: 'detached' });
    await link(p, 'Review new issues').click();
    await p.waitForTimeout(300);
    assert.equal(
      await p.evaluate(() => document.activeElement === document.querySelector('[data-part=mine] h2')),
      true,
    );
    await close(p);
  });
  test('urgent tasks: several are counted, one that was there before is not new, and an order needs no charge', async () => {
    /* From the list below the figures, with the arrest entered and an order served yesterday. */
    let p = await start({ ...arrest('2026-12-23T10:00'), risks: { orders: [ORDER] } });
    await p.locator('.first [data-id=asks]').click();
    await yes(p, 'children');
    await paid(p);
    await yes(p, 'order');
    await save(p);
    const [, n] = /Go to the (\d) new urgent tasks/.exec(await said(p, '.first .saved-line'));
    assert.equal(+n, await p.locator('.first.now .row.due[data-key]').count());
    await link(p, `Go to the ${n} new urgent tasks`).click();
    await p.waitForTimeout(300);
    assert.equal(await onRow(p), await p.locator('.first.now .row.due[data-key]').first().getAttribute('data-key'));
    /* One more answer that brings no task of that kind. */
    await p.locator('[data-id=about]').click();
    await yes(p, 'military', 'No');
    await save(p);
    assert.equal(await said(p, '.saved-line'), '3 answers saved Nothing new on these charges Jump to totals');
    await close(p);
    p = await start({ charges: [], risks: { orders: [{ ...ORDER, surrender: 'yes' }], carry: 'yes' } });
    await p.locator('[data-id=about]').click();
    await yes(p, 'order');
    await save(p);
    assert.match(await said(p, '.saved-line'), /^1 answer saved Go to the (?:\d )?new urgent tasks?$/);
    await close(p);
  });
  test('urgent tasks: the line after the answers fits a narrow window and large type, and each link has its size', async () => {
    for (const [size, big] of [
      ['small', 0],
      ['small', 200],
      ['phone', 200],
      ['land', 0],
    ]) {
      const p = await start({ charges: [charge('a1', AGG)] }, size, big ? { big } : {}),
        name = `${size}, ${big || 100} percent`;
      await p.locator('[data-id=about]').click();
      await yes(p, 'children');
      await paid(p);
      await save(p);
      await fits(p, name);
      const boxes = await p.locator('.saved-line .link').evaluateAll(l =>
        l.map(e => {
          const r = e.getBoundingClientRect();
          return [Math.round(r.height), r.left >= 0 && r.right <= innerWidth];
        }),
      );
      assert.equal(boxes.length, 3, name);
      assert.ok(
        boxes.every(([h, inside]) => h >= 44 && inside),
        `${name}: ${JSON.stringify(boxes)}`,
      );
      await link(p, 'Go to the new urgent task').click();
      await p.waitForTimeout(300);
      const at = await places(p);
      assert.ok(at.row >= 0 && at.row < at.high * 0.7, `${name}: ${JSON.stringify(at)}`);
      await close(p);
    }
  });
  test('urgent tasks: with movement on, the page glides to the new task and stops at its row', async () => {
    const p = await start({ charges: [charge('a1', AGG)] });
    await p.emulateMedia({ reducedMotion: 'no-preference' });
    await p.locator('[data-id=about]').click();
    await yes(p, 'children');
    await paid(p);
    await save(p);
    await p.waitForTimeout(500);
    await link(p, 'Go to the new urgent task').click();
    /* The focus is there at once, and the row follows. */
    assert.equal(await onRow(p), 'cps-notice:first');
    await p.waitForTimeout(1200);
    const at = await places(p);
    assert.ok(at.head >= 0 && at.row > at.head && at.row < at.high / 2, JSON.stringify(at));
    await close(p);
  });

  /* ---- the color ---- */
  test('urgent tasks: what is due has a color of its own, on its row, in its sheet and in the dark', async () => {
    for (const scheme of ['light', 'dark']) {
      const p = await start({ charges: [charge('a1', AGG)], profile: WORKER, ...arrest('2026-12-23T10:00') }, 'phone', {
          scheme,
        }),
        look = (s, k) =>
          p
            .locator(s)
            .first()
            .evaluate((e, k) => getComputedStyle(e)[k], k),
        pill = '.first.now .row[data-status=due] .pill',
        now = await look(pill, 'backgroundColor');
      assert.equal(await look('.first.now .row[data-status=due] .ri', 'color'), now, scheme);
      for (const s of ['.pill.yes', '.pill.no', '.pill.depends', '.pill.review'])
        if (await p.locator(s).count()) {
          assert.notEqual(await look(s, 'backgroundColor'), now, scheme + ' ' + s);
          assert.notEqual(await look(s, 'color'), now, scheme + ' ' + s);
        }
      /* The word stands on it with enough contrast. */
      const ratio = await p
        .locator(pill)
        .first()
        .evaluate(e => {
          const lum = c =>
              c
                .match(/[\d.]+/g)
                .slice(0, 3)
                .map(x => x / 255)
                .map(x => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
                .reduce((n, x, i) => n + x * [0.2126, 0.7152, 0.0722][i], 0),
            s = getComputedStyle(e),
            [a, b] = [lum(s.color), lum(s.backgroundColor)].sort((x, y) => y - x);
          return (a + 0.05) / (b + 0.05);
        });
      assert.ok(ratio >= 4.5, `${scheme}: ${ratio}`);
      await p.locator('.first.now .row[data-status=due]').click();
      await p.waitForSelector('.sheet');
      assert.equal(await look('.sheet .stand', 'color'), now, scheme + ', the line of the sheet');
      await close(p);
    }
  });

  /* ---- the hour that is missing ---- */
  test('urgent tasks: a missing hour is named on the row and in Court view, and the line there wraps', async () => {
    for (const [size, big] of [
      ['phone', 0],
      ['small', 0],
      ['small', 200],
      ['land', 0],
    ]) {
      const p = await start({ profile: WORKER, ...arrest('2026-12-20') }, size, big ? { big } : {}),
        name = `${size}, ${big || 100} percent`;
      assert.match(
        await said(p, '.first.now .row.due'),
        /Overdue The 72 hours after the arrest ended at midnight at the end of Wednesday, December 23, 2026 at the latest \(hour not entered\)\./,
        name,
      );
      await fits(p, name);
      await court(p);
      const line = p.locator('.court .soon');
      assert.match(
        flat(await line.innerText()),
        /A notice was due by the end of Wednesday, December 23, 2026 at the latest \(hour not entered\)\. Urgent tasks$/,
        name,
      );
      assert.doesNotMatch(flat(await line.innerText()), /child|employe/i, name);
      await fits(p, name);
      await close(p);
    }
  });

  /* ---- the short rows above the figures ---- */
  test('urgent tasks: a row above the figures names the day once, and its sheet has the whole sentence', async () => {
    const p = await start({ profile: WORKER, ...arrest('2026-12-23') });
    assert.match(
      await said(p, '.first.now .row.due'),
      /Due by midnight at the end of Friday, December 25, 2026 \(hour not entered\)\. 1 day 12 hours left\.$/,
    );
    await p.locator('.first.now .row.due').first().click();
    assert.match(
      await said(p, '.sheet .stand'),
      /^Due by midnight at the end of Friday, December 25, 2026 \(hour not entered\), 72 hours after the start of the day of the arrest\. 1 day 12 hours left\.$/,
    );
    /* The field names the event. */
    assert.match(await said(p, '.sheet .group'), /^Day and time of the arrest/);
    await close(p);
  });

  test('urgent tasks: the word beside a long title does not squeeze it, and never lies on other words', async () => {
    for (const [size, lines] of [
      ['small', 3],
      ['phone', 2],
      ['desk', 2],
    ]) {
      const p = await start({ profile: { ...WORKER, entry: true }, charges: [charge('a1', AGG)] }, size);
      for (const r of await p.locator('.first .row.due:has(.pill)').evaluateAll(l =>
        l.map(e => {
          const [b, pill, em] = ['b', '.pill', 'em'].map(s => e.querySelector(s)),
            words = document.createRange(),
            box = pill.getBoundingClientRect(),
            hits = r =>
              r.left < box.right - 1 && box.left < r.right - 1 && r.top < box.bottom - 4 && box.top < r.bottom - 4;
          return {
            title: b.textContent,
            lines: new Set([...b.getClientRects()].map(r => Math.round(r.top))).size,
            over: [b, em].some(x => {
              words.selectNodeContents(x);
              return [...words.getClientRects()].some(hits);
            }),
            right: Math.round(e.querySelector('.rt').getBoundingClientRect().right - box.right),
            /* The word belongs to the title. It never stands beside a line of the text below. */
            beside: (box.top + box.bottom) / 2 > em.getBoundingClientRect().top,
            /* A line of the title, as a part of the size of its letters. The other rows of the app have 1.32. */
            line:
              e.querySelector('.rl').clientHeight /
              new Set([...b.getClientRects()].map(r => Math.round(r.top))).size /
              parseFloat(getComputedStyle(b).fontSize),
          };
        }),
      )) {
        assert.ok(r.lines <= lines, `${size}: ${JSON.stringify(r)}`);
        assert.equal(r.over, false, `${size}: ${JSON.stringify(r)}`);
        assert.equal(r.right, 0, `${size}: ${JSON.stringify(r)}`);
        assert.equal(r.beside, false, `${size}: ${JSON.stringify(r)}`);
        assert.ok(r.line < 1.37, `${size}: ${JSON.stringify(r)}`);
      }
      await close(p);
    }
  });

  /* ---- whether the person goes into a child-care center ---- */
  test('child-care question: the sheet begins with it, and Yes, No and Not known each put the row where it belongs', async () => {
    const p = await start({ charges: [charge('a1', AGG), charge('a2', DUI)] }),
      /* The case is written to the device a moment after it changed. */
      keeps = async want => {
        for (let i = 0; i < 20 && (await kept(p)).profile.entry !== want; i++) await p.waitForTimeout(100);
        assert.equal((await kept(p)).profile.entry, want);
      };
    assert.match(await said(p, '.first.next ' + door), /Ask now Ask today whether the person goes into a child-care/);
    await p.locator(door).click();
    assert.equal(
      await said(p, '.sheet .group .switch-row'),
      'Does the person go into a child-care center or home? For work, as a volunteer, or only to pick up a child. The operator may have to keep the person out. Yes No Not known',
    );
    /* The question says it once, and nothing above it says it again. */
    assert.equal(await p.locator('.sheet .stand').count(), 0);
    /* The sentence that follows from an answer stands under it, so neither the answers nor the page behind the sheet move. */
    const still = () =>
        p.evaluate(() => {
          const top = s => Math.round(document.querySelector(s).getBoundingClientRect().top);
          return [top('.sheet [role=radio]'), top('.app .first.next h2')];
        }),
      stood = await still();
    await p.locator('.sheet').getByRole('radio', { name: 'Yes', exact: true }).click();
    await p.waitForTimeout(150);
    assert.deepEqual(await still(), stood);
    assert.match(await said(p, '.sheet .stand'), /^The person goes into a child-care center or home\./);
    await keeps(undefined); // nothing is kept before Save
    /* An answer that was not saved is asked about. */
    await p.keyboard.press('Escape');
    await p.locator('.sheet [role=alertdialog]').waitFor();
    await p.waitForTimeout(500);
    await p.locator('.sheet [role=alertdialog]').getByRole('button', { name: 'Stay' }).click();
    await save(p);
    await keeps(true);
    /* It is work for today now, above the figures, and the focus went there with it. */
    assert.match(await said(p, '.first.now ' + door), /Check today The person goes into a child-care center or home\./);
    assert.equal(await onRow(p), await p.locator(door).getAttribute('data-key'));
    await p.reload();
    await p.waitForSelector('.tabs');
    await tab(p, 'Case');
    assert.equal(await p.locator('.first.now ' + door).count(), 1);
    /* The row of the private questions counts the answers of its own sheet. */
    assert.doesNotMatch(await said(p, '[data-id=about]'), /saved/);
    /* No: nothing left to do, and nobody was advised. */
    await ask(p, 'No');
    await save(p);
    await keeps(false);
    assert.equal(await p.locator('.first.now').count(), 0);
    assert.equal(await p.evaluate(() => document.activeElement.dataset.id), 'done-due', 'the row it went behind');
    await p.locator('[data-id=done-due]').click();
    assert.match(await said(p, door), / Answered The person does not go into a child-care center or home\./);
    /* There the answer can be corrected or taken back. */
    await ask(p, 'Not known');
    await save(p);
    await keeps(undefined);
    assert.match(await said(p, '.first.next ' + door), /Ask now/);
    await close(p);
  });
  test('child-care question: the count leads to the first row to ask, and work with children opens at its own question', async () => {
    const p = await start({ charges: [charge('a1', AGG)] });
    await p.locator('[data-id=to-ask]').click();
    await p.waitForTimeout(300);
    const first = p.locator('.first [data-status=ask]').first();
    assert.equal(await onRow(p), await first.getAttribute('data-key'));
    assert.equal(await p.evaluate(() => document.activeElement.tabIndex), 0);
    const at = await places(p);
    assert.ok(at.row >= 0 && at.row < at.high / 2, JSON.stringify(at));
    await p.locator('.first [data-status=ask]', { hasText: 'Work with children' }).click();
    await p.waitForSelector('.sheet');
    await p.waitForTimeout(200);
    assert.equal(
      await p.evaluate(() => {
        const on = document.activeElement,
          r = on.getBoundingClientRect();
        return (
          on.closest('[data-id=ask-children]') &&
          on.getAttribute('role') === 'radio' &&
          r.top > 0 &&
          r.bottom < innerHeight
        );
      }),
      true,
    );
    await close(p);
  });
  test('child-care question: it fits a narrow window and large type, and each answer has its size', async () => {
    for (const [size, big] of [
      ['small', 0],
      ['small', 200],
      ['phone', 200],
      ['land', 0],
    ]) {
      const p = await start({ charges: [charge('a1', AGG)] }, size, big ? { big } : {}),
        name = `${size}, ${big || 100} percent`;
      await p.locator(door).click();
      const l = await p
        .locator('.sheet .group .switch-row')
        .first()
        .getByRole('radio')
        .evaluateAll(l =>
          l.map(e => {
            const r = e.getBoundingClientRect(),
              /* The label around a hidden button can be what is pressed. */
              b = (e.closest('label') || e).getBoundingClientRect();
            return [Math.round(Math.max(r.height, b.height)), r.left >= 0 && r.right <= innerWidth];
          }),
        );
      assert.equal(l.length, 3, name);
      assert.ok(
        l.every(([h, inside]) => h >= 44 && inside),
        `${name}: ${JSON.stringify(l)}`,
      );
      assert.ok(
        await p.evaluate(() => {
          const b = document.querySelector('.sheet .sheet-body');
          return b.scrollWidth <= b.clientWidth;
        }),
        name + ': the sheet is too wide',
      );
      if (!big && size === 'small')
        assert.ok(
          await p
            .locator('.sheet .group .switch-row [role=radio]')
            .first()
            .evaluate(e => e.getBoundingClientRect().bottom < innerHeight - 60),
          'the question stands in the first view',
        );
      await close(p);
    }
  });
};
