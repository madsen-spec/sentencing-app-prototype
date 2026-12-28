/* What was left of three accepted decisions of December 26, 2026, on the screens: the records to ask for beside the earlier DUI matters [A03], the private questions on detention and removal [A07],
   and who received a notice, in what form and with what proof [A09]. The words themselves are read in tests/review-52.test.mjs. */
import { THEFT, DUI, charge, demo, kept, seed, unfold } from './kit.mjs';
const INDECENT = 286; // § 3126(a)(1), M-2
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
    };
  const start = async (state, size, o) => {
    const p = await open(size, o);
    await seed(p, state);
    await tab(p, 'Case');
    return p;
  };

  test('A07 the private review before a plea asks about detention and removal for these charges, with the charge and the source', async () => {
    const p = await start(demo({ charges: [charge('a1', THEFT), charge('a2', DUI)] }));
    await p.locator('[data-id=private]').first().click();
    await p.waitForSelector('.sheet');
    const t = await said(p, '.sheet');
    assert.match(t, /Ask about these charges These follow from the charges\. They say nothing about this person\./);
    assert.match(t, /Detention Detention now Charge 1 Does an entry or document ground in 8 U\.S\.C\. § 1182/);
    assert.match(t, /Removal The theft section Charge 1 Which section and paragraph would the plea name/);
    assert.match(t, /The DUI record Charge 2 Would the record show driving while knowingly barred/);
    assert.match(t, /The judge’s immigration warning in court is separate and does not replace this advice\./);
    /* The questions stand between what is said to every client and the rules. */
    const heads = await p.locator('.sheet h2').allInnerTexts();
    assert.ok(
      heads.findIndex(x => /Say to every client/.test(x)) < heads.findIndex(x => /Ask about these charges/.test(x)),
      heads.join(' | '),
    );
    assert.ok((await p.locator('.sheet .asks-on a').count()) >= 4, 'each question has its source');
    await close(p);
  });
  test('A07 the same questions stand there whatever is known about the person, and none of them is in Court view', async () => {
    let first = '';
    for (const profile of [{}, { noncitizen: true }, { noncitizen: false }]) {
      const p = await start(demo({ profile, charges: [charge('a1', THEFT)] }));
      await p.locator('[data-id=private]').first().click();
      await p.waitForSelector('.sheet .asks-on');
      const t = (await p.locator('.sheet .asks-on').allInnerTexts()).join(' ');
      first = first || t;
      assert.equal(t, first);
      await p.keyboard.press('Escape');
      await p.waitForSelector('.sheet', { state: 'detached' });
      await court(p);
      for (let i = 0; i < 3; i++) {
        assert.doesNotMatch(await said(p, '.court'), /entry or document ground|federal definition of theft/);
        await p.keyboard.press('ArrowRight');
        await p.waitForTimeout(300);
      }
      await close(p);
    }
  });
  test('A03 the form for earlier DUI matters begins with the records to ask for', async () => {
    const p = await start(demo({ charges: [charge('a1', DUI)] }));
    await p.locator('.case .line').first().click();
    await p.waitForSelector('.detail');
    await unfold(p, 'law');
    await p
      .locator('.detail')
      .getByRole('button', { name: /Earlier DUI matters/ })
      .first()
      .click();
    await p.waitForSelector('.sheet');
    assert.match(
      await said(p, '.sheet'),
      /Earlier DUI matters .*Ask for each earlier statute and its version, the dates of the conduct and the judgment, any diversion and when it was completed, the disposition now proposed, and the PennDOT record\./,
    );
    await close(p);
  });

  const worker = more =>
    demo({
      charges: [charge('a1', INDECENT)],
      profile: { children: true, childRole: ['employee'] },
      /* The case was saved now, so the delivery lies behind it and is no plan. */
      updated: Date.now(),
      events: [{ id: 'e1', kind: 'arrest', at: hours(-30), given: { 'cps-notice': hours(-2) }, ...more }],
    });
  const answer = (p, name, value) =>
    p.locator('.sheet').getByRole('radiogroup', { name }).getByRole('radio', { name: value, exact: true }).click();
  test('A09 a delivery stays in sight as not confirmed until recipient, writing and proof are entered', async () => {
    const p = await start(worker()),
      row = '[data-id=duty-cps-notice]';
    assert.match(
      await said(p, row),
      /72 hours Not confirmed Given at .*, in time\. No proof of delivery is entered\. Enter whether it was in writing and who received it\./,
    );
    await p.locator(row).click();
    await p.waitForSelector('.sheet');
    assert.match(await said(p, '.sheet'), /The app sends no notice to anyone\./);
    /* Somebody else received it: the clock runs on. */
    await answer(p, /^Did it go to the administrator or designee of each employer and program/, 'No');
    assert.match(
      await said(p, '.sheet .stand'),
      /^Notice not confirmed: the one given at .*, did not go to the administrator or designee of each employer and program\. Due by /,
    );
    await answer(p, /^Did it go to/, 'Yes');
    await answer(p, /^Was it in writing/, 'No');
    assert.match(
      await said(p, '.sheet .stand'),
      /^Notice not confirmed: the one given at .*, was not in writing\. Due by /,
    );
    await answer(p, /^Was it in writing/, 'Yes');
    assert.match(await said(p, '.sheet .stand'), /in time\. No proof of delivery is entered\.$/);
    await answer(p, /^Is there proof of delivery/, 'Yes');
    assert.match(await said(p, '.sheet .stand'), /^Given at .*, in time\.$/);
    await p.locator('.sheet .btn', { hasText: /^Save$/ }).click();
    await p.waitForSelector('.sheet', { state: 'detached' });
    await p.waitForTimeout(500);
    const [e] = (await kept(p)).events;
    assert.deepEqual(
      [e.got, e.written, e.proof].map(x => x['cps-notice']),
      ['yes', 'yes', 'yes'],
    );
    /* Now it is done, and stands behind the row of what is done. */
    assert.equal(await p.locator(row).count(), 0);
    await p
      .locator('.first')
      .getByRole('button', { name: /done|ended/i })
      .first()
      .click();
    assert.match(await said(p, row), /72 hours Given Given at .*, in time\./);
    await close(p);
  });
  test('A09 the form with its three questions fits, also on the smallest phone at twice the type size', async () => {
    for (const [size, big] of [
      ['phone', 0],
      ['small', 200],
      ['ipad', 0],
    ]) {
      const p = await start(worker(), size, big ? { big } : {});
      await p.locator('[data-id=duty-cps-notice]').click();
      await p.waitForSelector('.sheet');
      const out = await p.evaluate(() =>
        [...document.querySelectorAll('.sheet *')]
          .filter(e => e.getClientRects().length)
          .filter(e => e.getBoundingClientRect().right > innerWidth + 1)
          .map(e => e.tagName + ' ' + e.textContent.slice(0, 40)),
      );
      assert.deepEqual(out, [], size);
      await close(p);
    }
  });
};
