/* Item 3 [P03, K5.3, B06, E12]. What an arrest can start stands before everything a conviction would bring: on the first relevant screen, in court view, and in the private questions. */
import { demo, charge, discard, seed, kept } from './kit.mjs';
const INDECENT = 286;
export default ({ test, open, tab, court, close, look, assert, url }) => {
  const flat = t => t.replace(/[\u200b\u2060]/g, '').replace(/[\u00a0\s]+/g, ' '),
    said = async (p, s) => flat(await p.locator(s).first().innerText()),
    pad = n => String(n).padStart(2, '0'),
    /* Pennsylvania clock time, so many hours from now. */
    hours = n => {
      const x = Object.fromEntries(
        new Intl.DateTimeFormat('en-CA', {
          timeZone: 'America/New_York',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          hourCycle: 'h23',
        })
          .formatToParts(Date.now() + n * 36e5)
          .map(y => [y.type, y.value]),
      );
      return `${x.year}-${x.month}-${x.day}T${x.hour}:${x.minute}`;
    },
    one = (more = {}) => demo({ charges: [charge('c1', INDECENT)], ...more }),
    worker = (at, more = {}) =>
      one({
        profile: { children: true, childRole: ['employee'] },
        events: at ? [{ id: 'e1', kind: 'arrest', at }] : [],
        ...more,
      }),
    ask = (p, id, word) => p.locator(`.sheet [data-id=ask-${id}]`).getByRole('radio', { name: word, exact: true }),
    save = async p => {
      await p.locator('.sheet .btn', { hasText: 'Save' }).click();
      await p.waitForSelector('.sheet', { state: 'detached' });
    };
  test('P03 the notice stands above everything else on the case, and on the charge before any consequence', async () => {
    for (const size of ['phone', 'ipad']) {
      const p = await open(size);
      await seed(p, worker(hours(-20)));
      await tab(p, 'Case');
      const due = p.locator('.first [data-id=duty-cps-notice]').first();
      assert.match(flat(await due.innerText()), /Child-care and volunteer notice: 72 hours Due Due by/, size);
      const above = (a, b) =>
        p.evaluate(
          ([a, b]) => {
            const top = s =>
              [...document.querySelectorAll(s)].filter(e => e.offsetParent)[0].getBoundingClientRect().top;
            return top(a) < top(b);
          },
          [a, b],
        );
      assert.ok(await above('.first', '.line'), size + ': the charges come first');
      assert.ok(await above('.first', '[data-id=about]'), size + ': the case details come first');
      await p.locator('.line-main').first().click();
      await p.waitForSelector('.detail');
      if (size === 'phone') {
        assert.equal(await p.locator('.detail .first [data-id=duty-cps-notice]').count(), 1);
        const at = await p.locator('.detail .first').boundingBox(),
          facts = await p.getByRole('heading', { name: 'Facts that change the score' }).boundingBox(),
          then = await p.getByRole('heading', { name: 'If convicted' }).boundingBox();
        assert.ok(at.y < facts.y && at.y < then.y, 'the notice comes after what a conviction would bring');
      }
      await close(p);
    }
  });
  test('P03 a charge that was only looked up already asks, before it is added to a case', async () => {
    const p = await open();
    await look(p, 'indecent assault without consent');
    const t = await said(p, '.detail .first');
    assert.match(t, /Work with children Ask now/);
    assert.match(t, /Ask in private about paid or volunteer work with children/);
    assert.match(t, /Ask in private Firearms, citizenship, custody/);
    await p.locator('.detail .first [data-id=duty-cps-notice]').click();
    await ask(p, 'children', 'Yes').click();
    await p.locator('.sheet .chip', { hasText: 'Volunteer work' }).click();
    await save(p);
    assert.match(await said(p, '.detail .first'), /Check today/);
    assert.match(await said(p, '.detail .first'), /may already be due/);
    await close(p);
  });
  test('P03 the day and hour of the arrest set the end, and a notice given in time closes it', async () => {
    const p = await open();
    await seed(p, worker(''));
    await tab(p, 'Case');
    await p.locator('[data-id=duty-cps-notice]').click();
    const at = hours(-30),
      given = hours(-2),
      day = i => p.locator('.sheet input[type=date]').nth(i),
      hour = i => p.locator('.sheet input[type=time]').nth(i);
    assert.equal(await hour(0).isDisabled(), true); // an hour without a day means nothing
    await day(0).fill(at.slice(0, 10));
    assert.match(await said(p, '.sheet .stand'), /Due by midnight at the end of/); // the hour is not known yet
    await hour(0).fill(at.slice(11));
    assert.match(await said(p, '.sheet .stand'), /Due by .* (day|hour)s? .*left/);
    await day(1).fill(given.slice(0, 10));
    await hour(1).fill(given.slice(11));
    assert.match(await said(p, '.sheet .stand'), /Given/);
    /* It is done once the form also says who received it, that it was in writing and that something shows it (53-asks.mjs). */
    for (const q of [/^Did it go to/, /^Was it in writing/, /^Is there proof/])
      await p
        .locator('.sheet')
        .getByRole('radiogroup', { name: q })
        .getByRole('radio', { name: 'Yes', exact: true })
        .click();
    await save(p);
    /* What is done steps behind one row since the repair of December 27 [C04]. */
    assert.equal(await p.locator('[data-id=duty-cps-notice]').count(), 0);
    await p.locator('[data-id=done-due]').click();
    assert.match(await said(p, '[data-id=duty-cps-notice]'), /Given/);
    await p.waitForTimeout(400);
    const c = await kept(p);
    assert.equal(c.events.length, 1);
    assert.equal(c.events[0].at, at);
    assert.equal(c.events[0].given['cps-notice'], given);
    await close(p);
  });
  test('P03 a second event starts a second clock, and the first one stays', async () => {
    const p = await open();
    await seed(p, worker(hours(-90)));
    await tab(p, 'Case');
    assert.match(await said(p, '[data-id=duty-cps-notice]'), /Overdue/);
    await p.locator('[data-id=duty-cps-notice]').first().click();
    await p.locator('.sheet select').last().selectOption({ label: 'Plea or verdict' });
    const at = hours(-1);
    await p.locator('.sheet input[type=date]').nth(2).fill(at.slice(0, 10));
    await p.locator('.sheet input[type=time]').nth(2).fill(at.slice(11));
    await save(p);
    const all = await p.locator('[data-id=duty-cps-notice]').allInnerTexts();
    assert.equal(all.length, 2);
    assert.match(flat(all[0]), /Overdue/);
    assert.match(flat(all[1]), /Due by/);
    await close(p);
  });
  test('P03 removing the charge does not remove the notice, and Undo puts both back', async () => {
    const p = await open();
    await seed(p, worker(hours(-20), { charges: [charge('c1', INDECENT), charge('c2', 595)] }));
    await tab(p, 'Case');
    await p.locator('.line-main').first().click();
    await p.getByRole('button', { name: 'Remove from the case' }).click();
    /* The Undo stands in the row that the charge left, and no longer in a message over the page (C06). */
    await p.waitForSelector('.taken-out');
    const left = await said(p, '.first');
    assert.match(left, /Child-care and volunteer notice/);
    assert.match(left, /no longer on the list/);
    await p.waitForTimeout(400);
    assert.equal((await kept(p)).was.length, 1);
    await p.locator('.taken-out button', { hasText: 'Undo' }).click();
    await p.waitForTimeout(400);
    const c = await kept(p);
    assert.equal(c.was.length, 0);
    assert.equal(c.charges.length, 2);
    await close(p);
  });
  test('P03 court view shows a time, and nothing about the person', async () => {
    const p = await open('ipad');
    await seed(p, worker(hours(-20)));
    await tab(p, 'Case');
    await court(p);
    const t = await said(p, '.court > header');
    assert.match(t, /Notice due by .*\d{4}\. Urgent tasks\s*$/);
    /* The section would give the reason away. It stands in the sheet of the task. */
    assert.doesNotMatch(t, /§|child|employ|volunteer|school/i);
    await close(p);
  });
  test('P03 the private questions start unanswered, and Cancel, the cross and Escape keep nothing', async () => {
    const p = await open();
    await seed(p, one());
    await tab(p, 'Case');
    const start = async () => {
      await p.locator('[data-id=about]').click();
      await p.waitForSelector('.sheet');
      /* A question nobody asked is never shown as a no. */
      for (const id of ['children', 'gun', 'noncitizen', 'family']) {
        /* Citizenship has Yes, No and Unsure since December 28, 2026, and starts with none of them chosen. */
        if (id === 'noncitizen')
          for (const x of ['Yes', 'Unsure'])
            assert.equal(await ask(p, id, x).getAttribute('aria-checked'), 'false', id + ', ' + x);
        else assert.equal(await ask(p, id, 'Not known').getAttribute('aria-checked'), 'true', id);
        assert.equal(await ask(p, id, 'No').getAttribute('aria-checked'), 'false', id);
      }
      await ask(p, 'gun', 'Yes').click();
      assert.equal(await ask(p, 'gun', 'Yes').getAttribute('aria-checked'), 'true');
    };
    for (const leave of [
      () => p.locator('.sheet .btn', { hasText: 'Cancel' }).click(),
      () => p.locator('.sheet [aria-label=Close]').click(),
      () => p.keyboard.press('Escape'),
    ]) {
      await start();
      await leave();
      await discard(p); // it asks first since December 30, 2026
      assert.equal(await p.evaluate(() => document.activeElement.dataset.id), 'about');
    }
    await start();
    await ask(p, 'children', 'No').click();
    await save(p);
    await p.waitForTimeout(400);
    assert.deepEqual((await kept(p)).profile, { gun: true, children: false });
    assert.equal(await p.locator('.first [data-id=duty-cps-notice]').count(), 0);
    assert.doesNotMatch(await said(p, '.first'), /Firearms/i);
    await close(p);
  });
  test('P03 the notice sheet reads well at 320 points and with large type', async () => {
    for (const [size, more] of [
      ['small', {}],
      ['phone', { big: 200 }],
    ]) {
      const p = await open(size, more);
      await seed(p, worker(hours(-20)));
      await tab(p, 'Case');
      await p.locator('[data-id=duty-cps-notice]').click();
      await p.waitForSelector('.sheet');
      const wide = await p.evaluate(() => {
        const b = document.querySelector('.sheet-body');
        return [b.scrollWidth - b.clientWidth, document.documentElement.scrollWidth - innerWidth];
      });
      assert.deepEqual(wide, [0, 0], size + ': something is wider than the screen');
      await close(p);
    }
  });
};
