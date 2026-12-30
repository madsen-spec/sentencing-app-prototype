/* Item 5 [P05, D09, E11, U04]. A check belongs to one side, one set of counts and terms, one hearing date and one version of the rule. */
/* December 27, 2026: an item of a list in Court view is a checkbox with a short name (52-court.mjs), so these tests look for aria-checked where they looked for aria-pressed. */
import { weapon, demo, discard, ends, seed, kept, toPlea, unfold } from './kit.mjs';
const LINES = [/factual basis/i, /terms of (?:any|the) agreement/i, /voluntarily accepts/i];
export default ({ test, open, tab, court, assert, close }) => {
  const box = (p, re) => p.locator('.court .page:not([inert]) button[aria-checked]', { hasText: re }).first();
  test('P05 checks made on the charges as filed are blank on the offer', async () => {
    const p = await open();
    await seed(p, weapon({ side: 'charged', dates: { offense: '2026-03-01', hearing: '2027-01-15' } }));
    await tab(p, 'Case');
    await court(p);
    await toPlea(p);
    for (const re of LINES) {
      await box(p, re).click();
      assert.equal(await box(p, re).getAttribute('aria-checked'), 'true');
    }
    await p.keyboard.press('Escape');
    await p.waitForSelector('.court', { state: 'detached' });
    await p.getByRole('radio', { name: 'Offer' }).click();
    await court(p);
    await toPlea(p);
    for (const re of LINES)
      assert.equal(await box(p, re).getAttribute('aria-checked'), 'false', re + ' is still checked on the offer');
    await close(p);
  });
  test('P05 without a hearing date the plea page asks for one and nothing can be checked', async () => {
    const p = await open();
    await seed(p, demo());
    await tab(p, 'Case');
    await court(p);
    await toPlea(p);
    assert.match(await p.locator('.court .page:not([inert])').innerText(), /hearing date/i);
    assert.equal(await p.locator('.court .page:not([inert]) button[aria-checked]').count(), 0);
    await close(p);
  });
  const flat = t => t.replace(/[\u200b\u2060]/g, '').replace(/[\u00a0\s]+/g, ' '),
    here = async p => flat(await p.locator('.court .page:not([inert])').innerText()),
    leave = async p => {
      await p.keyboard.press('Escape');
      await p.waitForSelector('.court', { state: 'detached' });
    },
    /* Opens the plea sheet from the Case page, makes one change, saves. */
    details = async (p, fn) => {
      await p.locator('[data-id="plea-facts"]').click();
      await p.waitForSelector('.sheet');
      await fn(p.locator('.sheet'));
      await p.locator('.sheet').getByRole('button', { name: 'Save' }).click();
      await p.waitForSelector('.sheet', { state: 'detached' });
    },
    plea = async p => {
      await court(p);
      await toPlea(p);
    },
    checkAll = async p => {
      for (const re of LINES) if ((await box(p, re).getAttribute('aria-checked')) === 'false') await box(p, re).click();
      for (const re of LINES) assert.equal(await box(p, re).getAttribute('aria-checked'), 'true');
    },
    none = async (p, what) => {
      assert.equal(await p.locator('.court button[aria-checked=true]').count(), 0, what + ': a check is still on');
      assert.match(await here(p), /Something the earlier checks depended on has changed/, what);
    };
  test('P05 the missing date is entered from the plea page itself, whatever the clock of the device says', async () => {
    const p = await open();
    await p.clock.setFixedTime(new Date('2027-06-01T12:00:00'));
    await seed(p, demo());
    await tab(p, 'Case');
    await plea(p);
    await p.getByRole('button', { name: 'Enter the hearing date' }).click();
    await p.waitForSelector('.sheet input[type=date]');
    assert.equal(await p.locator('.court').count(), 0);
    await p.locator('.sheet input[type=date]').fill('2026-12-31');
    assert.match(flat(await p.locator('.sheet').innerText()), /in force through December 31, 2026/);
    await p.locator('.sheet').getByRole('button', { name: 'Save' }).click();
    await p.waitForSelector('.sheet', { state: 'detached' });
    /* December 27, 2026: the plea page is there again by itself (52-court.mjs). It was opened a second time here. */
    await p.waitForSelector('.court');
    await p.waitForTimeout(400);
    let t = await here(p);
    assert.match(t, /Hearing on Dec 31, 2026/);
    assert.match(t, /in force through December 31, 2026/);
    assert.match(t, /Comment \(4\)/);
    /* The accepted words for what the old rule does not name, A10. */
    assert.match(t, /Earlier hearing • review existing duties/);
    await leave(p);
    await details(p, s => s.locator('input[type=date]').fill('2027-01-01'));
    await plea(p);
    t = await here(p);
    assert.match(t, /in force from January 1, 2027/);
    assert.match(t, /Asked with the judge present/);
    assert.ok(!/review existing duties/.test(t));
    await close(p);
  });
  test('P05 facts, terms, counts, date and version each take the checks off, and saving and reopening brings none back', async () => {
    const p = await open();
    await seed(p, weapon({ dates: { offense: '2026-03-01', hearing: '2026-12-30', sentencing: '' } }));
    await tab(p, 'Case');
    const steps = [
      ['the terms', () => details(p, s => s.locator('textarea').fill('Plea to count 2. The rest withdrawn.'))],
      ['the hearing date', () => details(p, s => s.locator('input[type=date]').fill('2026-12-31'))],
      ['the version', () => details(p, s => s.locator('input[type=date]').fill('2027-01-04'))],
      ['a count', () => ends(p, 2, 'Withdrawn or dismissed')],
      [
        'a fact',
        async () => {
          await p.locator('.line-main').first().click();
          await unfold(p, 'law');
          await p.locator('.law-facts input[type=text]').first().fill('12');
          await p.keyboard.press('Tab');
          await p.locator('.back').click();
        },
      ],
    ];
    for (const [what, change] of steps) {
      await plea(p);
      await checkAll(p);
      await leave(p);
      await change();
      await plea(p);
      await none(p, what);
      await leave(p);
    }
    /* Saved, closed and opened again. */
    await p.waitForTimeout(400);
    assert.deepEqual(Object.keys((await kept(p)).checks.charged.marks), []);
    assert.equal((await kept(p)).past.length, steps.length);
    await p.reload();
    await p.waitForSelector('.tabs');
    await tab(p, 'Case');
    await plea(p);
    await none(p, 'opened again');
    /* The earlier ones can be read, and are not buttons. */
    await p.locator('.court .page:not([inert]) .taken summary').click();
    assert.match(await p.locator('.court .page:not([inert]) .taken ul').innerText(), /factual basis/i);
    assert.equal(await p.locator('.court .taken button').count(), 0);
    await close(p);
  });
  test('P05 the sheet for the hearing and the agreement keeps nothing until Save', async () => {
    const p = await open();
    await seed(p, weapon({ side: 'offer', dates: { offense: '', hearing: '2027-01-15', sentencing: '' } }));
    await tab(p, 'Case');
    for (const shut of ['Escape', 'Cancel']) {
      await p.locator('[data-id="plea-facts"]').click();
      await p.waitForSelector('.sheet textarea');
      await p.locator('.sheet textarea').fill('Never kept.');
      await p.locator('.sheet input[type=date]').fill('2026-11-01');
      if (shut === 'Escape') await p.keyboard.press('Escape');
      else await p.locator('.sheet').getByRole('button', { name: 'Cancel' }).click();
      await discard(p); // it asks first since December 30, 2026
    }
    assert.match(flat(await p.locator('[data-id="plea-facts"]').innerText()), /Hearing Jan 15, 2027/);
    await details(p, s => s.locator('textarea').fill('Plea to both counts of the offer.'));
    await p.waitForTimeout(400);
    const c = await kept(p);
    assert.equal(c.plea.offer.terms, 'Plea to both counts of the offer.');
    assert.equal(c.plea.offer.rev, 1);
    assert.equal(c.plea.charged.terms, '', 'the terms of the offer are not the terms of the charges as filed');
    await plea(p);
    assert.match(await here(p), /Plea to both counts of the offer\./);
    await close(p);
  });
};
