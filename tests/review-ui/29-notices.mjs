/* Item 3 of the repair list of December 26, 2026 [D08, D16, D17, D18, Z06, Z07, K5-3]. The form of a notice: a delivery that cannot have happened closes nothing, one that is still to come is a plan, each event keeps its own time, and an educator is asked about the charge itself. */
import { demo, charge, seed, kept } from './kit.mjs';
import { refuse, lift, stored, until } from './windows.mjs';
const INDECENT = 286, // § 3126(a)(1), M-2
  AGG = 98; // § 2702(a)(1)
export default ({ test, open, tab, court, close, assert }) => {
  const flat = t => t.replace(/[\u200b\u2060]/g, '').replace(/[\u00a0\s]+/g, ' '),
    said = async (p, s) => flat(await p.locator(s).first().innerText()),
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
    worker = (events, more = {}) =>
      demo({
        charges: [charge('c1', INDECENT)],
        profile: { children: true, childRole: ['employee'] },
        events,
        ...more,
      }),
    arrest = (at, more) => ({ id: 'e1', kind: 'arrest', at, ...more }),
    start = async (c, size) => {
      const p = await open(size);
      await seed(p, c);
      await tab(p, 'Case');
      return p;
    },
    sheet = async (p, id) => {
      await p.locator(`[data-id=${id}]`).first().click();
      await p.waitForSelector('.sheet');
    },
    when = async (p, i, t) => {
      await p.locator('.sheet input[type=date]').nth(i).fill(t.slice(0, 10));
      if (t.length > 10) await p.locator('.sheet input[type=time]').nth(i).fill(t.slice(11));
    },
    save = async p => {
      await p.locator('.sheet .btn', { hasText: 'Save' }).click();
      await p.waitForSelector('.sheet', { state: 'detached' });
    },
    /* December 27, 2026: a delivery closes a notice only once the form says who received it, that it was in writing and that something shows it (53-asks.mjs). */
    sure = async p => {
      for (const q of [/^Did it go to/, /^Was it in writing/, /^Is there proof/])
        await p
          .locator('.sheet')
          .getByRole('radiogroup', { name: q })
          .getByRole('radio', { name: 'Yes', exact: true })
          .click();
    },
    now = async p => {
      await p.waitForTimeout(400);
      return kept(p);
    };

  test('D17 a delivery dated before the arrest closes nothing, on the form and on the case', async () => {
    const p = await start(worker([arrest(hours(-30))]));
    await sheet(p, 'duty-cps-notice');
    await when(p, 1, hours(-54));
    const t = await said(p, '.sheet .stand');
    assert.match(t, /^Notice not confirmed: the time entered for it, .*, comes before the arrest\. Due by /);
    await save(p);
    const row = await said(p, '[data-id=duty-cps-notice]');
    assert.match(row, /72 hours Due Notice not confirmed/);
    assert.doesNotMatch(row, /in time/);
    await close(p);
  });

  test('D17 a delivery that is still to come is kept as a plan, and the notice stays due until it was given', async () => {
    const p = await start(worker([arrest(hours(-30))])),
      plan = hours(5);
    await sheet(p, 'duty-cps-notice');
    await when(p, 1, plan);
    assert.match(await said(p, '.sheet .stand'), /is still to come\. Due by /);
    await save(p);
    assert.match(await said(p, '[data-id=duty-cps-notice]'), /72 hours Due Planned for .* Enter when it was given\./);
    let e = (await now(p)).events[0];
    assert.deepEqual([e.given, e.planned], [{}, { 'cps-notice': plan }]);
    /* The same after the page was closed and opened again. */
    await p.reload();
    await p.waitForSelector('.tabs');
    await tab(p, 'Case');
    assert.match(await said(p, '[data-id=duty-cps-notice]'), /72 hours Due Planned for /);
    /* The delivery itself takes the place of the plan. */
    const given = hours(-1);
    await sheet(p, 'duty-cps-notice');
    assert.equal(await p.locator('.sheet input[type=date]').nth(1).inputValue(), '');
    await when(p, 1, given);
    assert.match(await said(p, '.sheet .stand'), /^Given at .*, in time\. No proof of delivery is entered\./);
    await sure(p);
    assert.match(await said(p, '.sheet .stand'), /^Given at .*, in time\.$/);
    await save(p);
    e = (await now(p)).events[0];
    assert.deepEqual([e.given, e.planned, e.proof], [{ 'cps-notice': given }, {}, { 'cps-notice': 'yes' }]);
    await close(p);
  });

  test('D16 with the day alone the form names both ends, and the hour settles it', async () => {
    /* The day three days back: some hours of it are more than 72 hours ago, and some are not. */
    const day = hours(-72).slice(0, 10),
      p = await start(worker([arrest(day)]));
    assert.match(
      await said(p, '[data-id=duty-cps-notice]'),
      /May be overdue The 72 hours after the arrest may have ended/,
    );
    await sheet(p, 'duty-cps-notice');
    assert.match(
      await said(p, '.sheet .stand'),
      /turns on the hour of the arrest, which is not entered\. Give the notice now\./,
    );
    await when(p, 1, hours(-0.1));
    assert.match(await said(p, '.sheet .stand'), /Whether that was in time turns on the hour of the arrest/);
    assert.doesNotMatch(await said(p, '.sheet .stand'), /had ended|\blate\b/);
    await when(p, 0, hours(-70));
    assert.match(await said(p, '.sheet .stand'), /^Given at .*, in time\./);
    await when(p, 0, hours(-73));
    assert.match(await said(p, '.sheet .stand'), /after the 72 hours had ended/);
    await close(p);
  });

  test('D18 an hour that was skipped is sent back at the field, and the day still counts', async () => {
    const p = await start(worker([arrest('')]));
    await sheet(p, 'duty-cps-notice');
    await when(p, 0, '2026-03-08T02:30');
    assert.match(await said(p, '.sheet .when-odd'), /^There was no 2:30 a\.m\. on March 8, 2026\./);
    assert.match(
      await said(p, '.sheet .stand'),
      /ended at 1:00 a\.m\. on Wednesday, March 11, 2026|ended at .* March 11, 2026/,
    );
    await when(p, 0, '2026-03-08T03:30');
    assert.equal(await p.locator('.sheet .when-odd').count(), 0);
    await close(p);
  });

  test('D08 three open events are three rows on the case and three parts of one form, and one delivery closes one of them', async () => {
    const p = await start(
        worker([
          arrest(hours(-80)),
          { id: 'e2', kind: 'conviction', at: hours(-30) },
          { id: 'e3', kind: 'listing', at: hours(-3) },
        ]),
      ),
      rows = async () => (await p.locator('[data-id=duty-cps-notice]').allInnerTexts()).map(flat);
    let l = await rows();
    assert.equal(l.length, 3);
    assert.match(l[0], /Overdue The 72 hours after the arrest ended/);
    assert.match(l[1], /Due by .*72 hours after the plea or verdict/);
    assert.match(l[2], /Due by .*72 hours after word of the listing/);
    await sheet(p, 'duty-cps-notice');
    const heads = (await p.locator('.sheet section .head h2').allInnerTexts()).map(flat);
    assert.deepEqual(heads, ['Arrest', 'Plea or verdict', 'Told of a founded or indicated child abuse listing']);
    /* The second one: its day, then the day its notice was given. */
    await when(p, 3, hours(-1));
    await sure(p);
    await save(p);
    /* Since the repair of December 27 a notice that was given steps behind a row of its own, and the two that run stay [C04]. */
    assert.equal((await rows()).length, 2);
    await p.locator('[data-id=done-due]').click();
    l = await rows();
    assert.match(l[0], /Overdue/);
    assert.match(l[1], /word of the listing/);
    assert.match(l[2], /Given at/);
    const c = await now(p);
    assert.deepEqual(
      c.events.map(e => Object.keys(e.given || {}).length),
      [0, 1, 0],
    );
    await close(p);
  });

  test('D16 a delivery that the browser would not store is said to be in this window only, and is stored on the next try', async () => {
    const p = await start(worker([arrest(hours(-30))])),
      given = () => (JSON.parse(localStorage['colloquy2.current']).events[0].given || {})['cps-notice'];
    await sheet(p, 'duty-cps-notice');
    await when(p, 1, hours(-2));
    await sure(p);
    await refuse(p, 'setItem', '^colloquy2\\.(cases|current)$');
    await save(p);
    await p.waitForSelector('.case .notice.stop');
    assert.match(await said(p, '.case .notice.stop'), /no room for the last change\. It is in this window only\./);
    assert.equal(((await stored(p)).events[0].given || {})['cps-notice'], undefined);
    await lift(p);
    await p.locator('.case .notice.stop .link', { hasText: 'Try again' }).click();
    await p.waitForSelector('.case .notice.stop', { state: 'detached' });
    assert.ok(await until(p, given), 'the delivery is not stored');
    await p.locator('[data-id=done-due]').click(); // what is done stands behind this row [C04]
    assert.match(await said(p, '[data-id=duty-cps-notice]'), /Given at/);
    await close(p);
  });

  test('Z06 a school case asks whether the person is an educator, and a yes brings the time that a complaint starts', async () => {
    for (const size of ['phone', 'ipad']) {
      const p = await start(
          demo({ charges: [charge('c1', AGG)], profile: { children: true, childRole: ['school'] }, events: [] }),
          size,
        ),
        ask = word =>
          p
            .locator('.sheet')
            .getByRole('radiogroup', { name: 'Is the person an educator?' })
            .getByRole('radio', { name: word, exact: true });
      const row = p.locator('[data-id=duty-educator-notice]');
      assert.match(flat(await row.innerText()), /Ask now Ask today whether the person is an educator/, size);
      await row.click();
      await p.waitForSelector('.sheet');
      await ask('Yes').click();
      await save(p);
      assert.match(flat(await row.innerText()), /Check today The day of the criminal complaint is not entered/);
      assert.equal((await now(p)).profile.educator, 'yes');
      await row.click();
      await p.waitForSelector('.sheet');
      assert.match(await said(p, '.sheet section .head h2'), /Criminal complaint/);
      await when(p, 0, hours(-20));
      await save(p);
      assert.match(flat(await row.innerText()), /Due Due by .*72 hours after the criminal complaint/);
      /* The school's own form still runs from an arrest, and that is not entered. */
      assert.match(await said(p, '[data-id=duty-school-notice]'), /The day of the arrest is not entered/);
      const c = await now(p);
      assert.deepEqual(
        c.events.map(e => e.kind),
        ['complaint'],
      );
      await close(p);
    }
  });

  test('Z07, K5-3 the questions about a person in care and a child-care center open their own rule, and the day of advice closes the second', async () => {
    const p = await start(demo({ charges: [charge('c1', AGG)], profile: { elder: true, children: false } }));
    await sheet(p, 'duty-care-abuse');
    let t = await said(p, '.sheet');
    assert.match(t, /Did it involve neglect or abuse of a patient in the delivery of health care\?/);
    assert.match(t, /10225\.70[14]/);
    await p.locator('.sheet [aria-label=Close]').click();
    await p.waitForSelector('.sheet', { state: 'detached' });
    await sheet(p, 'duty-childcare-entry');
    t = await said(p, '.sheet');
    assert.match(t, /awaiting trial/);
    assert.match(t, /3270\.32\(c\)/);
    await when(p, 0, hours(-1));
    await save(p);
    await p.locator('[data-id=done-due]').click(); // what is done stands behind this row [C04]
    assert.match(await said(p, '[data-id=duty-childcare-entry]'), /Done Advised at/);
    assert.ok((await now(p)).risks.done['childcare-entry']);
    await close(p);
  });

  test('D08 the longer form is no wider than the screen at 320 points and with large type', async () => {
    for (const [size, more] of [
      ['small', {}],
      ['phone', { big: 200 }],
    ]) {
      const p = await open(size, more);
      await seed(p, worker([arrest('2026-03-08T02:30'), { id: 'e3', kind: 'listing', at: hours(-3) }]));
      await tab(p, 'Case');
      await sheet(p, 'duty-cps-notice');
      const wide = await p.evaluate(() => {
        const b = document.querySelector('.sheet-body');
        return [b.scrollWidth - b.clientWidth, document.documentElement.scrollWidth - innerWidth];
      });
      assert.deepEqual(wide, [0, 0], size + ': something is wider than the screen');
      await close(p);
    }
  });

  test('court view says that a notice may have been due, and names nobody', async () => {
    const p = await start(worker([arrest(hours(-72).slice(0, 10))]), 'ipad');
    await court(p);
    const t = await said(p, '.court > header');
    assert.match(t, /A notice may have been due by .*\d{4}.*\. Urgent tasks\s*$/);
    assert.doesNotMatch(t, /§|child|employ|volunteer|school/i);
    await close(p);
  });
};
