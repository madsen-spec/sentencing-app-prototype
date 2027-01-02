/* The rest of the accepted wording on the screens [A06, A10, B01, B05, B07, B08, B09, C01]. The sentences are typed here from the record of the decisions of December 26, 2026, and never read from the app. */
/* December 27, 2026: an item of a list in Court view is a checkbox with a short name (52-court.mjs), so these tests look for aria-checked where they looked for aria-pressed. */
import { demo, seed, kept, toPlea, charge, AGG, DUI, RETAIL, THEFT, openAreas, unfold } from './kit.mjs';
const flat = t =>
  t
    .replace(/[\u200b\u2060]/g, '')
    .replace(/[\u00a0\s]+/g, ' ')
    .trim();
const times = (t, s) => t.split(s).length - 1,
  OLD = 'Hearing through December 31, 2026',
  NEW = 'January 1, 2027 onward • amended inquiries',
  CHECKED =
    'Reviewed on the facts shown. Recheck after a change. The court’s inquiry and private legal advice remain separate.',
  CONFLICT =
    'An earlier ruling conflicts with the present history. Review the listed convictions and counts before using a repeat-offender figure.',
  BESIDE = 'Another count may prevent this option. Review the whole disposition and any required waiver.',
  SPECIAL = 'A special rule may change this result. Check the controlling facts and authority before quoting a term.',
  REGISTER =
    'Registration, supervision and imprisonment are separate. Obtain reporting instructions at sentencing and confirm when each obligation begins.',
  CUSTODY =
    /* Since December 28, 2026 an explanation, on request. Before that the accepted sentence stood here alone. */
    'Each party in a custody case has to give a signed form, the Criminal Record/Abuse History form.',
  WAITING = 'Legal interpretation pending · Report review pending',
  INDECENT = 286, // § 3126(a)(1), Tier I
  MURDER = 25; // § 2502(b)
export default ({ test, open, tab, court, close, assert }) => {
  const page = p => p.locator('.court .page:not([inert])'),
    said = async l => flat(await l.innerText()),
    start = async (c, size = 'phone', o) => {
      const p = await open(size, o);
      await seed(p, c);
      await tab(p, 'Case');
      return p;
    },
    plea = async p => {
      await court(p);
      await toPlea(p);
    },
    detail = async (p, n) => {
      await p.locator('.charge-row, .counts button.line-main, .line .line-main').nth(n).click();
      await p.waitForSelector('.detail');
    },
    /* The app writes a moment after an edit. */
    stored = async p => {
      await p.waitForTimeout(400);
      return kept(p);
    },
    /* Nothing reaches past the side of the page, and no line is cut. */
    wide = (p, s) =>
      p.evaluate(q => {
        const box = document.querySelector(q),
          over = [...box.querySelectorAll('*')].filter(
            e => e.getClientRects().length && e.getBoundingClientRect().right > innerWidth + 1,
          );
        return over.map(e => e.className || e.tagName).slice(0, 3);
      }, s);

  test('A10 without a hearing date both lists are there to read, each under its own days, and nothing can be checked', async () => {
    const p = await start(demo());
    await plea(p);
    const t = await said(page(p));
    assert.ok(t.indexOf(OLD) >= 0 && t.indexOf(OLD) < t.indexOf(NEW), 'both, the older first');
    assert.match(
      t,
      /Both lists are below, so either can be read\. Nothing can be checked off before the date is entered\./,
    );
    assert.equal(await page(p).locator('[aria-pressed], input, [role=checkbox]').count(), 0);
    assert.equal(await page(p).locator('.say i').count(), 0, 'no box that could look checked or unchecked');
    assert.ok(!t.includes(CHECKED));
    /* The accepted words name the lists, and the groups of each stand one level below. */
    const heads = await page(p)
      .locator('h2, h3')
      .evaluateAll(l =>
        l.map(e => [
          e.tagName,
          e.textContent
            .replace(/[\u200b\u2060]/g, '')
            .replace(/[\u00a0\s]+/g, ' ')
            .trim(),
        ]),
      );
    const at = [OLD, NEW].map(s => heads.findIndex(([tag, x]) => tag === 'H2' && x === s));
    assert.ok(at[0] >= 0 && at[1] > at[0] + 3, JSON.stringify(at));
    assert.ok(heads.slice(at[0] + 1).every(([tag, x]) => tag === 'H3' || x === NEW));
    /* What differs between the two can be read in each. */
    const lists = page(p).locator('.version');
    assert.match(await said(lists.nth(0)), /Earlier hearing • review existing duties/);
    assert.ok(!/Asked with the judge present/.test(await said(lists.nth(0))));
    assert.match(await said(lists.nth(1)), /Asked with the judge present/);
    /* A tap on a line is only a tap. */
    await lists.nth(1).locator('.say li').first().click();
    assert.deepEqual((await stored(p)).checks || {}, {});
    /* The date is asked for right there. */
    await page(p).getByRole('button', { name: 'Enter the hearing date' }).click();
    await p.locator('.sheet input[type=date]').fill('2027-01-05');
    await p.locator('.sheet').getByRole('button', { name: 'Save' }).click();
    await p.waitForSelector('.sheet', { state: 'detached' });
    /* The plea page is there again by itself (52-court.mjs). */
    await p.waitForSelector('.court');
    await p.waitForTimeout(400);
    const now = await said(page(p));
    assert.ok(now.includes(NEW) && !now.includes(OLD));
    assert.ok((await page(p).locator('button[aria-checked]').count()) > 10);
    await close(p);
  });

  test('A10 the key to the check marks has the accepted words, and a check never says that the plea is valid', async () => {
    const p = await start(demo({ dates: { offense: '2026-10-03', hearing: '2026-12-31', sentencing: '' } }));
    await plea(p);
    const t = await said(page(p));
    assert.equal(times(t, CHECKED), 1);
    assert.match(t, /It does not show that the plea is valid\./);
    assert.match(await said(page(p).locator('.version-head')), /^Hearing through December 31, 2026$/);
    /* In words, because a mark above the list looks like an item that is done. */
    assert.equal(await said(page(p).locator('.key')), 'A check mark means: ' + CHECKED);
    assert.equal(await page(p).locator('.key svg').count(), 0);
    assert.match(t, /Earlier hearing • review existing duties/);
    await close(p);
  });

  test('A10 both lists fit the smallest phone, with large type too', async () => {
    for (const o of [{}, { big: true }]) {
      const p = await start(demo(), 'small', o);
      await plea(p);
      assert.deepEqual(await wide(p, '.court .page:not([inert])'), [], JSON.stringify(o));
      await close(p);
    }
  });

  test('C01 the facts can be marked as checked, any change ends it, Undo brings it back, and nothing marks the law or the report', async () => {
    /* With a day of the offense, because the client summary waits for one. */
    const p = await start(demo({ prsBasis: 'record', dates: { offense: '2026-03-01' } })),
      line = async () => (await p.locator('[data-id=review-line] span').allInnerTexts()).map(flat).join(' · '),
      on = p.getByRole('switch', { name: /Facts checked against the record/ });
    assert.ok((await line()) === `Facts not checked · ${WAITING}`);
    assert.equal(await on.isChecked(), false);
    /* One switch, and it is for the facts. */
    assert.equal(await p.locator('.outputs [role=switch]').count(), 1);
    await on.click();
    assert.ok((await line()) === `Facts checked · ${WAITING}`);
    assert.match(await said(p.locator('[data-id=review]')), /Checked on [A-Z][a-z]+ \d+, \d{4}, version [0-9a-f]{8}\./);
    /* It is on the case, so it is there after a reload. */
    assert.ok((await stored(p)).factsChecked.sign);
    await p.reload();
    await p.waitForSelector('.tabs');
    await tab(p, 'Case');
    assert.ok((await line()).startsWith('Facts checked ·'));
    /* The preview of each report says it too. */
    for (const name of ['Short report', 'Full report', 'Client summary']) {
      await p.locator('.outputs button.row', { hasText: name }).click();
      await p.waitForSelector('.sheet .sum');
      assert.match(
        await said(p.locator('.sheet .sum').first()),
        /Review Facts checked ?Legal interpretation pending ?Report review pending/,
      );
      await p.keyboard.press('Escape');
      await p.waitForSelector('.sheet', { state: 'detached' });
    }
    /* A fact of one charge changes. */
    await detail(p, 2);
    await unfold(p, 'facts');
    await p.locator('.detail .weapon').getByRole('radio', { name: /^Used/ }).click();
    await p.waitForTimeout(400);
    await p.locator('.changed button', { hasText: 'Undo' }).waitFor();
    await p.locator('.detail .back, .bar .back').first().click();
    await p.waitForSelector('.detail', { state: 'detached' });
    assert.ok((await line()) === `Facts changed since they were checked · ${WAITING}`);
    assert.equal(await on.isChecked(), false);
    await close(p);
  });

  test('C01 the note goes when the page behind a charge that was read from a paper is another one', async () => {
    const source181 = { group: 'complaint:0', page: 2, row: 1, number: '1', sha256: 'a'.repeat(64) },
      p = await start(demo({ charges: [charge('a1', AGG, {}, { source181 })] })),
      line = async () => (await p.locator('[data-id=review-line] span').allInnerTexts()).map(flat).join(' · '),
      on = p.getByRole('switch', { name: /Facts checked against the record/ }),
      again = async () => {
        await p.reload();
        await p.waitForSelector('.tabs');
        await tab(p, 'Case');
      };
    await on.click();
    await again();
    assert.ok((await line()).startsWith('Facts checked ·'), await line());
    /* Nothing that was entered changes, only where it came from. */
    await p.evaluate(() => {
      for (const store of [localStorage, sessionStorage])
        for (const k of Object.keys(store))
          if (k.startsWith('colloquy2.'))
            store.setItem(k, store.getItem(k).replaceAll('"page":2,"row":1', '"page":3,"row":1'));
    });
    await again();
    assert.equal((await stored(p)).charges[0].source181.page, 3);
    assert.ok((await line()).startsWith('Facts changed since they were checked ·'), await line());
    assert.equal(await on.isChecked(), false);
    await close(p);
  });

  test('C01 taking the change back brings the note back, and turning the switch off takes it away', async () => {
    const p = await start(demo({ prsBasis: 'record' })),
      line = async () => (await p.locator('[data-id=review-line] span').allInnerTexts()).map(flat).join(' · '),
      on = p.getByRole('switch', { name: /Facts checked against the record/ });
    await on.click();
    await detail(p, 2);
    await unfold(p, 'facts');
    await p.locator('.detail .weapon').getByRole('radio', { name: /^Used/ }).click();
    await p.locator('.changed button', { hasText: 'Undo' }).click();
    await p.locator('.detail .back, .bar .back').first().click();
    await p.waitForSelector('.detail', { state: 'detached' });
    assert.ok((await line()).startsWith('Facts checked ·'), await line());
    await on.click();
    assert.ok((await line()).startsWith('Facts not checked ·'));
    assert.equal((await stored(p)).factsChecked, undefined);
    await close(p);
  });

  test('B08 the registration part begins with the accepted words, and an area without a rule has none', async () => {
    const p = await start(demo({ charges: [charge('a1', INDECENT)] }));
    await openAreas(p);
    await p.locator('button.row.told', { hasText: 'Sex-offense registration' }).click();
    const sheet = p.locator('.sheet');
    await sheet.waitFor();
    assert.equal(await said(sheet.locator('.area-lead')), REGISTER);
    assert.ok(
      await sheet.evaluate(e => {
        const a = e.querySelector('.area-lead'),
          b = e.querySelector('.subject');
        return !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
      }),
    );
    await p.keyboard.press('Escape');
    await sheet.waitFor({ state: 'detached' });
    await p.locator('button.row.told', { hasText: 'Immigration' }).click();
    await sheet.waitFor();
    assert.equal(await sheet.locator('.area-lead').count(), 0);
    await close(p);
  });

  test('B09 the custody questions begin with an explanation of the form, only once a custody case is there, and fit the smallest phone', async () => {
    const p = await start(demo({ charges: [charge('a1', THEFT)] }), 'small', { big: true });
    await p.locator('[data-id=about]').first().click();
    const sheet = p.locator('.sheet');
    await sheet.locator('[data-id=ask-family]').waitFor();
    assert.ok(!(await said(sheet)).includes(CUSTODY));
    await sheet
      .locator('[data-id=ask-family]')
      .getByRole('radio', { name: 'Yes', exact: true })
      .evaluate(e => e.click());
    await sheet.locator('[data-id=facts-family]').waitFor();
    assert.ok((await said(sheet.locator('[data-id=facts-family]'))).startsWith(CUSTODY));
    assert.deepEqual(await wide(p, '.sheet'), []);
    await close(p);
  });

  test('B07 second-degree murder: the special rule stands under the answer and before the historical entry', async () => {
    const p = await start(demo({ charges: [charge('a1', MURDER)] }));
    await detail(p, 0);
    await unfold(p); // the historical entry stands under “Calculation and authorities” since December 28, 2026
    const t = await said(p.locator('.detail'));
    assert.equal(times(t, SPECIAL), 1);
    assert.match(t, /historical matrix entry/i);
    assert.ok(t.indexOf(SPECIAL) < t.search(/historical matrix entry/i), 'the rule before the printed entry');
    assert.match(await said(p.locator('.detail .checks')), /^Second-degree murder by an adult\. A special rule/);
    await close(p);
  });

  test('B07 a weapon answer that a rule leaves out keeps the answer, the reason and the accepted words, once', async () => {
    const p = await start(demo({ charges: [charge('a1', 104, { dw: 'used' })] })); // § 2702(a)(4), a weapon is an element
    await detail(p, 0);
    const no = await said(p.locator('.detail .weapon-no'));
    assert.match(
      no,
      /Not added for this offense: 18 Pa\.C\.S\. § 2702\(a\)\(4\)\. Your answer, “Used”, is kept and adds nothing\./,
    );
    assert.ok(no.endsWith(SPECIAL), no);
    assert.equal(times(await said(p.locator('.detail')), SPECIAL), 1);
    await close(p);
  });

  test('B05 beside another count the range says that the other count may prevent restrictive conditions, and alone it does not', async () => {
    const p = await start(demo({ charges: [charge('a1', THEFT), charge('a2', RETAIL)] }));
    await detail(p, 0);
    assert.equal(times(await said(p.locator('.detail')), BESIDE), 1);
    await seed(p, demo({ charges: [charge('a1', THEFT)] }));
    await tab(p, 'Case');
    await detail(p, 0);
    assert.equal(times(await said(p.locator('.detail')), BESIDE), 0);
    /* A crime of violence surely bars them, and then that is what the page says. */
    await seed(p, demo({ charges: [charge('a1', AGG), charge('a2', THEFT)] }));
    await tab(p, 'Case');
    await detail(p, 1);
    const t = await said(p.locator('.detail'));
    assert.equal(times(t, BESIDE), 0);
    assert.match(t, /barred by a conviction on charge 1/);
    await close(p);
  });

  test('B01 a ruling that the answers contradict is said once at the top of the charge page, in the accepted words', async () => {
    const p = await start(
      demo({
        charges: [charge('a1', AGG), charge('a2', DUI)],
        history: { violent: 'none', list: [], ruling: { violent: 'two' } },
      }),
    );
    assert.equal(times(await said(p.locator('.screen.case')), CONFLICT), 1, 'on Case');
    await detail(p, 0);
    const t = await said(p.locator('.detail'));
    assert.equal(times(t, CONFLICT), 1, 'on the charge page');
    assert.ok((await said(p.locator('.detail .notice.stop').first())).startsWith(`Conflicting history. ${CONFLICT}`));
    await close(p);
  });
};
