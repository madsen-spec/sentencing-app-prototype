/* Repair item 10 on the Case screen: private answers stay closed, what is new after them is one tap away, and finished tasks step back while a running clock never does [C04]. A charge leaves the offer from its own row, and what that does not end is said there [C06]. In two columns both show the same side and say which charges they speak of [C08]. */
import { demo, seed, kept, charge, AGG, DUI, RETAIL, unfoldSheet } from './kit.mjs';
const flat = t =>
  t
    .replace(/[\u200b\u2060]/g, '')
    .replace(/[\u00a0\s]+/g, ' ')
    .trim();
const INDECENT = 286; // § 3126(a)(1), M-2
export default ({ test, open, tab, court, close, assert }) => {
  const said = async (p, s, n = 0) => flat(await p.locator(s).nth(n).innerText()),
    three = o =>
      demo({
        prs: '1',
        charges: [charge('a1', AGG, { dw: 'used' }), charge('a2', DUI), charge('a3', RETAIL)],
        ...o,
      }),
    start = async (c, size, o) => {
      const p = await open(size, o);
      await seed(p, c);
      await tab(p, 'Case');
      return p;
    },
    /* The offer as a copy of the charges, made on the screen, so that the rows know where they come from. */
    copied = async (size, o) => {
      const p = await start(three(o), size);
      await p.locator('button.row', { hasText: 'Compare with an offer' }).click();
      await p.waitForSelector('.copied');
      return p;
    },
    answer = async (p, ids, name = 'Yes') => {
      await p.waitForSelector('.sheet');
      /* “Is the person a U.S. citizen?” since December 28, 2026: there No is the answer that brings the rules. */
      for (const id of ids)
        await p
          .locator(`.sheet [data-id=ask-${id}]`)
          .getByRole('radio', { name: id === 'noncitizen' && name === 'Yes' ? 'No' : name, exact: true })
          .click();
      await p.locator('.sheet button', { hasText: /^Save/ }).first().click();
      await p.waitForSelector('.sheet', { state: 'detached' });
      await p.waitForTimeout(150);
    },
    seen = (p, s) =>
      p.evaluate(s => {
        const e = document.querySelector(s).getBoundingClientRect(),
          tabs = document.querySelector('.tabs').getBoundingClientRect(),
          low = tabs.width > tabs.height ? tabs.top : innerHeight;
        return e.top >= 0 && e.bottom <= low;
      }, s);

  /* ---- C04 ---- */
  test('C04 the closed row says how many private answers are saved, and never which', async () => {
    for (const [profile, words] of [
      [{}, 'About the defendant Citizenship, firearms, licenses, work and family'],
      [{ noncitizen: true }, 'About the defendant 1 private answer saved'],
      [{ noncitizen: false }, 'About the defendant 1 private answer saved'],
      [
        { noncitizen: true, gun: true, licensed: true, boards: ['nursing'] },
        'About the defendant 3 private answers saved',
      ],
    ]) {
      const p = await start(three({ profile }));
      assert.equal(await said(p, '[data-id=about]'), words);
      await close(p);
    }
  });

  test('C04 after the private answers one line says what was saved and leads to what is new, and to the totals', async () => {
    const p = await start(three());
    await p.locator('[data-id=about]').click();
    await answer(p, ['noncitizen', 'gun', 'licensed']);
    assert.equal(await said(p, '.saved-line'), '3 answers saved Review new issues Jump to totals');
    assert.ok(await seen(p, '.saved-line'), 'where the sheet was opened');
    /* It stands beside the row that was tapped, and it names no answer. */
    assert.doesNotMatch(await said(p, '.saved-line'), /citizen|gun|firearm|licen/i);
    const at = s =>
      p.evaluate(s => {
        const h = document.querySelector(s);
        return [h.getBoundingClientRect().top, document.activeElement === h];
      }, s);
    await p.locator('.saved-line').getByRole('button', { name: 'Review new issues' }).click();
    await p.waitForTimeout(500);
    let [top, on] = await at('[data-part=mine] h2');
    assert.ok(top >= 0 && top < 300 && on, `the new issues stand at ${top}`);
    assert.match(await said(p, '[data-part=mine]'), /^For this defendant Immigration/);
    await p.evaluate(() => scrollTo(0, 0));
    await p.locator('.saved-line').getByRole('button', { name: 'Jump to totals' }).click();
    await p.waitForTimeout(500);
    [top, on] = await at('.totals h2');
    assert.ok(top >= 0 && top < 300 && on, `the totals stand at ${top}`);
    await close(p);
  });

  test('C04 answers that bring nothing new say so, from the list at the top as well', async () => {
    const p = await start(three());
    await p.locator('.first [data-id=asks]').click();
    await answer(p, ['military'], 'No');
    assert.equal(await said(p, '.first .saved-line'), '1 answer saved Nothing new on these charges Jump to totals');
    assert.ok(await seen(p, '.first .saved-line'));
    /* It is about that one visit. Another screen ends it. */
    await tab(p, 'Matrix');
    await tab(p, 'Case');
    assert.equal(await p.locator('.saved-line').count(), 0);
    await close(p);
  });

  test('C04 P01 every case has the same reminder of a private review before a plea, and the row gives no answer away', async () => {
    const rows = [];
    for (const profile of [{}, { noncitizen: true }, { noncitizen: false }]) {
      const p = await start(three({ profile }));
      rows.push(await said(p, '.first [data-id=private]'));
      assert.doesNotMatch(rows.at(-1), /immigra|citizen|deport|detention/i);
      /* What it is about comes only on request. */
      await p.locator('.first [data-id=private]').click();
      await p.waitForSelector('.sheet');
      const t = await said(p, '.sheet');
      assert.match(t, /^Private review before a plea or program/);
      assert.match(
        t,
        /“Speak privately with your lawyer about immigration before any plea, program or travel\. Detention may be possible even before conviction\.”/,
      );
      for (const w of [/exact subsection/, /admi/, /custody/i, /suspended/, /Padilla v\. Kentucky/]) assert.match(t, w);
      assert.doesNotMatch(t, /this person is|the person is not a citizen|answered/i, 'nobody’s status is named');
      await p.locator('.sheet .fold', { hasText: 'Rules on these charges' }).click();
      assert.match(await said(p, '.sheet'), /Mandatory immigration custody can start at arrest or charge/);
      await p.keyboard.press('Escape');
      await p.waitForSelector('.sheet', { state: 'detached' });
      await close(p);
    }
    assert.equal(new Set(rows).size, 1, 'the same words for everyone: ' + rows.join(' / '));
    /* With no charge that could bring a plea there is nothing to review. */
    const p = await start(three({ charges: [charge('a1', AGG, {}, { outcome: 'withdrawn' })] }));
    assert.equal(await p.locator('.first [data-id=private]').count(), 0);
    await close(p);
  });

  test('C04 the row about gun bans at a plea keeps its own word', async () => {
    const p = await start(three({ profile: { gun: true } }));
    const t = await said(p, '.first [data-id=duty-gun-plea]');
    assert.match(t, /Before the plea/);
    assert.match(await said(p, '.first [data-id=private]'), /^Private review before a plea or program Every case /);
    await close(p);
  });
  test('C04 the reminder stands after every running clock and before the questions', async () => {
    const now = Date.now(),
      day = n => new Date(now - n * 864e5).toISOString().slice(0, 10),
      p = await start(
        demo({
          prs: '0',
          charges: [charge('a1', INDECENT), charge('a2', AGG)],
          profile: { children: true, childRole: ['employee'] },
          events: [{ id: 'e1', kind: 'arrest', at: day(1) }],
        }),
      );
    const l = await p
      .locator('.first .group > button')
      .evaluateAll(l => l.map(e => [e.dataset.id, e.querySelector('.pill')?.textContent || '']));
    const at = l.findIndex(([id]) => id === 'private');
    assert.ok(at > 0, JSON.stringify(l));
    for (const [, tag] of l.slice(0, at))
      assert.match(tag, /^(Overdue|May be overdue|Due|Check today|In force|Counsel decides)$/);
    for (const [id, tag] of l.slice(at + 1))
      if (/^duty/.test(id)) assert.doesNotMatch(tag, /^(Overdue|May be overdue|Due|Check today)$/, id);
    await close(p);
  });

  test('C04 what is done steps back behind one row, and a clock that still runs never does', async () => {
    const iso = n => {
        const d = new Date(Date.now() + n * 36e5 - 5 * 36e5); // Eastern time is five hours behind in winter
        return d.toISOString().slice(0, 16);
      },
      p = await start(
        demo({
          prs: '0',
          charges: [charge('a1', INDECENT)],
          profile: { children: true, childRole: ['employee'] },
          updated: Date.now(), // saved just now, so a delivery before it is no plan
          events: [
            {
              id: 'e1',
              kind: 'arrest',
              at: iso(-30),
              given: { 'cps-notice': iso(-6) },
              got: { 'cps-notice': 'yes' }, // since December 27 a delivery also says who received it and that it was in writing (53-asks.mjs)
              written: { 'cps-notice': 'yes' },
              proof: { 'cps-notice': 'yes' },
            },
            { id: 'e2', kind: 'conviction', at: iso(-20) },
          ],
        }),
      );
    const open = await p.locator('.first [data-id=duty-cps-notice]').allInnerTexts();
    assert.equal(open.length, 1, 'only the one that runs: ' + open.join(' / '));
    assert.match(flat(open[0]), /72 hours Due/);
    const done = p.locator('.first [data-id=done-due]');
    assert.match(flat(await done.innerText()), /^Done or ended 1 /);
    assert.equal(await done.getAttribute('aria-expanded'), 'false');
    await done.click();
    assert.equal(await p.locator('.first [data-id=duty-cps-notice]').count(), 2);
    assert.match(flat(await p.locator('.first [data-id=duty-cps-notice]').nth(1).innerText()), /Given at .*in time/);
    await close(p);
  });

  /* ---- C06 ---- */
  test('C06 every charge of the offer has its two actions on its own row, and the page says what they leave open', async () => {
    const p = await copied();
    const rows = p.locator('.rows > .line');
    assert.equal(await rows.count(), 3);
    for (let i = 0; i < 3; i++) {
      const b = await rows
        .nth(i)
        .locator('.line-acts button')
        .evaluateAll(l =>
          l.map(e => {
            const r = e.getBoundingClientRect();
            return [
              e.textContent.replace(/\u00a0/g, ' '),
              r.height >= 44 && r.width >= 44,
              e.getAttribute('aria-label'),
            ];
          }),
        );
      assert.deepEqual(
        b.map(x => x.slice(0, 2)),
        [
          ['Change outcome', true],
          ['Remove from offer', true],
        ],
      );
      for (const [words, , name] of b) assert.ok(name.startsWith(words) && name.includes('charge ' + (i + 1)), name);
    }
    assert.match(await said(p, '.pinned'), /Removing a charge from the offer keeps its earlier duties and deadlines\./);
    /* The charges as filed have no such row. There a charge leaves through Edit, as before. */
    await p.locator('.case .segmented [role=radio]', { hasText: 'As charged' }).click();
    assert.equal(await p.locator('.line-acts').count(), 0);
    assert.equal(await p.locator('[data-id=edit-rows]').count(), 1);
    await close(p);
  });

  test('C06 a removed charge says what it left and what it did not end, with Undo and the way to the comparison', async () => {
    const p = await copied();
    await p
      .locator('.rows > .line')
      .first()
      .getByRole('button', { name: /^Remove from offer/ })
      .click();
    await p.waitForTimeout(200);
    const t = await said(p, '.taken-out');
    assert.match(t, /^Aggravated assault Cause serious bodily injury\. Removed from the offer\./);
    assert.match(t, /Filed charge 1 is out of the offer’s sentence\. Check any earlier deadlines\./);
    assert.match(t, /Compare totals Undo$/);
    assert.equal((await said(p, '.case .segmented')).replace(/^✓ /, ''), 'As charged 3 charges Offer 2 charges');
    /* The tasks that the filed charge started are still there, and the list says whose they are. */
    assert.match(await said(p, '.first .scope'), /^Filed events still open: charge 1( and|, 2)?/);
    await p.locator('.taken-out').getByRole('button', { name: 'Compare totals' }).click();
    await p.waitForSelector('.cmp');
    assert.match(await said(p, '.sheet'), /The offer leaves out charge 1, Aggravated assault\./);
    await unfoldSheet(p); // the two sides beside each other stand behind their row since December 28, 2026
    assert.match(await said(p, '.sheet'), /As charged .*Offer/);
    await p.keyboard.press('Escape');
    await p.waitForSelector('.sheet', { state: 'detached' });
    await p.locator('.taken-out .undo').click();
    assert.equal(await p.locator('.taken-out').count(), 0);
    assert.equal(await p.locator('.rows > .line').count(), 3);
    await p.waitForTimeout(400);
    assert.equal((await kept(p)).offer.length, 3);
    await close(p);
  });

  test('C06 the outcome of a charge in the offer is changed from its row', async () => {
    const p = await copied('small');
    await p
      .locator('.rows > .line')
      .nth(2)
      .getByRole('button', { name: /^Change outcome/ })
      .click();
    await p.waitForSelector('.sheet');
    assert.match(await said(p, '.sheet'), /How did charge 3 end\?/);
    await p
      .locator('.sheet')
      .getByRole('radio', { name: /Withdrawn/ })
      .click();
    await p.locator('.sheet button', { hasText: /^Save/ }).first().click();
    await p.waitForSelector('.sheet', { state: 'detached' });
    assert.match(await said(p, '.rows > .line', 2), /Withdrawn.*In no total\./);
    await close(p);
  });

  /* ---- C06, C08: which charges each part speaks of ---- */
  test('C06 C08 with an offer the totals and the tasks each name their charges', async () => {
    const p = await copied();
    await p
      .locator('.rows > .line')
      .first()
      .getByRole('button', { name: /^Remove from offer/ })
      .click();
    await p.waitForTimeout(200);
    assert.equal(await said(p, '.totals .scope'), 'Offer sentence: charges 2 and 3 as filed.');
    assert.match(await said(p, '.first .scope'), /^Filed events still open: charge/);
    await p.locator('.case .segmented [role=radio]', { hasText: 'As charged' }).click();
    assert.equal(await said(p, '.totals .scope'), 'Sentence as charged: charges 1, 2 and 3.');
    assert.equal(await p.locator('.first .scope').count(), 0, 'on this side every task is about its own charges');
    await close(p);
    /* Without an offer there is one set of charges and nothing to tell apart. */
    const q = await start(three());
    assert.equal(await q.locator('.scope').count(), 0);
    await close(q);
  });

  test('C08 in two columns the switch for the side stands over both and stays in view', async () => {
    for (const size of ['ipad', 'ipadp']) {
      const p = await copied(size);
      await p
        .locator('.rows > .line')
        .first()
        .getByRole('button', { name: /^Remove from offer/ })
        .click();
      await p.waitForTimeout(200);
      const one = p.locator('.case .segmented', { hasText: 'As charged' });
      assert.equal(await one.count(), 1, size + ': one switch, not two');
      const place = () =>
        p.evaluate(() => {
          const r = s => document.querySelector(s).getBoundingClientRect(),
            bar = r('.side-pin'),
            [a, b] = [...document.querySelectorAll('.case .cols > .col')].map(e => e.getBoundingClientRect()),
            hit = document.elementFromPoint(bar.left + bar.width / 2, bar.top + bar.height / 2);
          return {
            wide: bar.left <= a.left + 1 && bar.right >= b.right - 1,
            top: bar.top,
            shown: !!hit?.closest('.side-pin'),
          };
        });
      for (const y of [0, 700, 1800]) {
        await p.evaluate(y => {
          const e = document.querySelector('.pane.main') || document.scrollingElement;
          (e.scrollHeight > e.clientHeight ? e : document.scrollingElement).scrollTop = y;
        }, y);
        await p.waitForTimeout(120);
        const s = await place();
        assert.ok(s.wide, `${size}, ${y}: over both columns`);
        if (y) assert.ok(s.top >= 0 && s.top < 120 && s.shown, `${size}, ${y}: ${JSON.stringify(s)}`);
      }
      /* The other side, from the switch over both. */
      await p.locator('.side-pin [role=radio]', { hasText: 'As charged' }).click();
      assert.equal(await said(p, '.totals .scope'), 'Sentence as charged: charges 1, 2 and 3.');
      await close(p);
    }
  });

  test('C08 nothing private or urgent from these rows reaches Court view', async () => {
    const p = await start(three({ profile: { noncitizen: true, gun: true } }));
    await court(p);
    const t = flat(await p.locator('.court').innerText());
    assert.doesNotMatch(t, /private review before a plea|answers? saved|owns firearms/i);
    await close(p);
  });
};
