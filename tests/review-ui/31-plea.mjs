/* Item 5 of the repair list of December 26, 2026 [D07, U05]. On the forms themselves: each private answer and each event that changes takes the checks off both sides, a form that is left without Save changes nothing, and court view never says what the private fact was. */
/* December 27, 2026: an item of a list in Court view is a checkbox with a short name (52-court.mjs), so these tests look for aria-checked where they looked for aria-pressed. */
import { weapon, discard, seed, kept, toPlea } from './kit.mjs';
const LINES = [/factual basis/i, /terms of (?:any|the) agreement/i, /voluntarily accepts/i],
  /* What would give a private fact away to somebody who looks at the screen in court. */
  TELLS = /citizen|commercial|licen[cs]e|gun|firearm|custody|arrest|children|protection order/i;
export default ({ test, open, tab, court, assert, close }) => {
  const flat = t => t.replace(/[\u200b\u2060]/g, '').replace(/[\u00a0\s]+/g, ' '),
    page = p => p.locator('.court .page:not([inert])'),
    box = (p, re) => page(p).locator('button[aria-checked]', { hasText: re }).first(),
    start = async (hearing, more = {}) => {
      const p = await open();
      await seed(p, weapon({ side: 'charged', dates: { offense: '2026-03-01', hearing, sentencing: '' }, ...more }));
      await tab(p, 'Case');
      return p;
    },
    turn = async (p, name) => {
      await p.getByRole('radio', { name }).click();
      await p.waitForTimeout(100);
    },
    plea = async p => {
      await court(p);
      await toPlea(p);
    },
    leave = async p => {
      await p.keyboard.press('Escape');
      await p.waitForSelector('.court', { state: 'detached' });
    },
    checkBoth = async p => {
      for (const side of ['As charged', 'Offer']) {
        await turn(p, side);
        await plea(p);
        for (const re of LINES)
          if ((await box(p, re).getAttribute('aria-checked')) === 'false') await box(p, re).click();
        assert.equal(await page(p).locator('button[aria-checked=true]').count(), 3, side);
        await leave(p);
      }
      await turn(p, 'As charged');
    },
    count = async p => {
      await p.waitForTimeout(400);
      const c = await kept(p);
      return ['charged', 'offer'].map(s => Object.keys(((c.checks || {})[s] || { marks: {} }).marks).length);
    },
    about = async (p, fn, end = 'Save') => {
      await p.locator('[data-id=about]').first().click();
      await p.waitForSelector('.sheet [data-id=ask-noncitizen]');
      await fn(p.locator('.sheet'));
      if (end === 'Escape') await p.keyboard.press('Escape');
      else if (end === 'Cancel') await p.locator('.sheet').getByRole('button', { name: 'Cancel' }).click();
      else await p.locator('.sheet .btn', { hasText: /^Save/ }).click();
      if (end !== 'Save') await discard(p); // it asks first since December 30, 2026
      await p.waitForSelector('.sheet', { state: 'detached' });
    },
    say = (id, name) => s => s.locator(`[data-id=ask-${id}]`).getByRole('radio', { name, exact: true }).click(),
    /* Both sides: nothing pressed, the earlier three to be read, and no word of what the private fact was. */
    gone = async (p, what) => {
      for (const side of ['As charged', 'Offer']) {
        await turn(p, side);
        assert.match(
          flat(await p.locator('[data-id=plea]').innerText()),
          /3 earlier checks no longer count\. Go over each item again\./,
          `${what}, ${side}: the case`,
        );
        assert.match(flat(await p.locator('.case').innerText()), /go over in private what that changes/, what);
        await plea(p);
        assert.equal(await page(p).locator('button[aria-checked=true]').count(), 0, `${what}, ${side}: still checked`);
        const t = flat(await page(p).locator('.taken summary').innerText());
        assert.match(t, /a fact of the case changed\. Go over each item again\. Show 3 earlier checks/, what);
        assert.doesNotMatch(t, TELLS, `${what}, ${side}: the reason is told`);
        assert.doesNotMatch(flat(await page(p).innerText()), /go over in private/, what);
        await page(p).locator('.taken summary').click();
        assert.equal(await page(p).locator('.taken li').count(), 3);
        assert.equal(await page(p).locator('.taken button').count(), 0);
        await leave(p);
      }
      await turn(p, 'As charged');
    };
  const CHANGES = {
    citizenship: p => about(p, say('noncitizen', 'No')), // the question is “Is the person a U.S. citizen?” since December 28, 2026
    'commercial driving': p => about(p, say('cdl', 'Yes')),
    guns: p => about(p, say('gun', 'Yes')),
    family: p => about(p, say('family', 'Yes')),
    'work with children': p => about(p, say('children', 'No')),
  };
  for (const [what, make] of Object.entries(CHANGES))
    test('D07 on the form, both sides go blank and stay blank after a reload: ' + what, async () => {
      const p = await start('2026-12-31');
      await checkBoth(p);
      assert.deepEqual(await count(p), [3, 3]);
      await make(p);
      assert.deepEqual(await count(p), [0, 0], what);
      await gone(p, what);
      await p.waitForTimeout(400);
      await p.reload();
      await p.waitForSelector('.tabs');
      await tab(p, 'Case');
      assert.deepEqual(await count(p), [0, 0], what + ', opened again');
      await gone(p, what + ', opened again');
      await close(p);
    });
  test('D07 on the form, the hour of an arrest and the day of custody papers take the checks off, and a delivery does not', async () => {
    const p = await start('2027-01-15', {
      profile: { children: true, childRole: ['employee'], family: true },
      events: [{ id: 'e1', kind: 'arrest', at: '2026-12-20T10:00' }],
    });
    const form = async fn => {
      /* A notice that was given stands behind the row “Done or ended” [C04]. */
      const past = p.locator('[data-id=done-due][aria-expanded=false]');
      if (await past.count()) await past.click();
      await p.locator('[data-id=duty-cps-notice]').first().click();
      await p.waitForSelector('.sheet');
      await fn(p.locator('.sheet'));
      await p.locator('.sheet .btn', { hasText: 'Save' }).click();
      await p.waitForSelector('.sheet', { state: 'detached' });
    };
    await checkBoth(p);
    await form(async s => {
      await s.locator('input[type=date]').nth(1).fill('2026-12-21');
      await s.locator('input[type=time]').nth(1).fill('09:00');
    });
    assert.deepEqual(await count(p), [3, 3], 'a notice that was given is a record, not a fact of the plea');
    await form(s => s.locator('input[type=time]').first().fill('16:00'));
    assert.deepEqual(await count(p), [0, 0], 'the hour of the arrest');
    await gone(p, 'arrest');
    await checkBoth(p);
    await about(p, s =>
      s.locator('[data-id=ask-family] ~ .under input[type=date], .under input[type=date]').last().fill('2026-12-22'),
    );
    assert.deepEqual(await count(p), [0, 0], 'the custody papers');
    await close(p);
  });
  test('D07 a form that is left with Cancel or Escape, and one that is saved as it was, change nothing', async () => {
    const p = await start('2027-01-01', { profile: { noncitizen: true, gun: false } });
    await checkBoth(p);
    for (const end of ['Cancel', 'Escape']) {
      await about(p, say('cdl', 'Yes'), end);
      assert.deepEqual(await count(p), [3, 3], end);
      assert.equal((await kept(p)).profile.cdl, undefined);
    }
    await about(p, async () => {});
    assert.deepEqual(await count(p), [3, 3], 'saved as it was');
    assert.match(flat(await p.locator('[data-id=plea]').innerText()), /What Rule 590 asks the record to show/);
    await close(p);
  });
  test('U05 with no date nothing can be checked, and from December 31 to January 1 the list and the checks change', async () => {
    const p = await start('');
    await plea(p);
    assert.equal(await page(p).locator('button[aria-checked]').count(), 0);
    await leave(p);
    const day = async d => {
      await p.locator('[data-id=plea-facts]').click();
      await p.waitForSelector('.sheet input[type=date]');
      await p.locator('.sheet input[type=date]').fill(d);
      await p.locator('.sheet').getByRole('button', { name: 'Save' }).click();
      await p.waitForSelector('.sheet', { state: 'detached' });
    };
    await day('2026-12-31');
    await checkBoth(p);
    await plea(p);
    const old = flat(await page(p).innerText());
    /* The accepted words for what the old rule does not name, A10. */
    assert.match(old, /Earlier hearing • review existing duties/);
    assert.equal(old.match(/Immigration warning, given to every defendant/g).length, 1);
    await leave(p);
    await day('2027-01-01');
    assert.deepEqual(await count(p), [0, 0]);
    await plea(p);
    const now = flat(await page(p).innerText());
    assert.match(now, /Asked with the judge present/);
    assert.match(now, /The court does not ask about immigration status/);
    assert.match(now, /the hearing date changed, and the version of the rule or of this list changed/);
    await close(p);
  });
};
