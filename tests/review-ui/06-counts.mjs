/* Item 6 [D03, D08, B07]. How each count ended, which drive it came from, and the number it was filed under. The words beside two DUI counts changed on December 27, 2026 with finding D14: a sentence on each comes first until one drive is entered and something supports one sentence. */
import { charge, demo, discard, ends, kept, openAreas, seed, unfoldTotals, AGG, DUI, RETAIL, THEFT } from './kit.mjs';
const DRUG = 2053, // 75 Pa.C.S. § 3802(d)(1)(i), second offense, M-1, OGS 9
  GENERAL = 1930, // § 3802(a)(1), second offense, ungraded misdemeanor, six months at most
  FIRST = 1927; // § 3802(a)(1), first offense, ungraded misdemeanor, six months at most
/* The app glues a figure to its unit with signs that print nothing. */
const plain = t =>
  t
    .replace(/\u2060/g, '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ');
const say = async (p, s) => plain(await p.locator(s).first().innerText());
const saved = async p => {
  await p.waitForTimeout(400);
  return kept(p);
};
/* The figures under one heading of the totals, as they stand on the screen. Beside another result a heading reads “Ordinary maximum” in place of “Maximum.” */
/* Since December 28, 2026 the range stands first and the maximum after it, as on the page of a charge. The names below are in the order of the screen. Two or more other results of one figure wait behind a row under it, which the test opens. */
const block = async (p, name, next) => {
  await unfoldTotals(p);
  const t = await say(p, '.totals'),
    at = x => t.search(new RegExp('(?:Ordinary )?' + x, 'i'));
  if (at(name) < 0 || (next && at(next) <= at(name))) throw new Error(name + ' before ' + next + ': ' + t);
  return t.slice(at(name), next ? at(next) : undefined);
};
const drives = () => demo({ charges: [charge('c1', DUI), charge('c2', DRUG)] });
export default ({ test, open, tab, add, assert, close, court }) => {
  test('D03 two DUI counts: both totals stand until one tap says which drive, and Undo takes the tap back', async () => {
    const p = await open();
    await seed(p, drives());
    await tab(p, 'Case');
    /* One sentence: 5 years, 90 days. Two, one after the other: 5 + 5 = 10 years, 90 + 90 = 180 days. */
    const both = async why => {
      const most = await block(p, 'Maximum', 'Mandatory minimum'),
        least = await block(p, 'Mandatory minimum', 'Fines');
      assert.match(most, /5 years/, why);
      assert.match(most, /10 years/, why);
      assert.match(least, /90 days/, why);
      assert.match(least, /180 days/, why);
    };
    await both('nothing entered');
    assert.match(
      await say(p, '.event-ask'),
      /Did charges 1 and 2 come from one drive\? Until you say, the totals count a sentence on each\./,
    );
    assert.match(
      await say(p, '.case .line >> nth=1'),
      /Counted with a sentence of its own until you say whether both came from one drive\./,
    );
    await p.getByRole('button', { name: 'One drive', exact: true }).click();
    await both('one drive, and whether these two merge is not settled');
    assert.equal(await p.locator('.event-ask').count(), 0);
    assert.match(
      await say(p, '.case .line >> nth=1'),
      /Same drive as charge 1\. That alone does not decide merger, so both are counted\./,
    );
    let c = await saved(p);
    assert.equal(c.charges[0].facts.event, c.charges[1].facts.event);
    assert.ok(c.charges[0].facts.event);
    await p.locator('.toast button', { hasText: 'Undo' }).click();
    c = await saved(p);
    assert.deepEqual(
      c.charges.map(x => x.facts.event || ''),
      ['', ''],
    );
    await p.getByRole('button', { name: 'Separate drives', exact: true }).click();
    c = await saved(p);
    assert.notEqual(c.charges[0].facts.event, c.charges[1].facts.event);
    await p.reload();
    await p.waitForSelector('.tabs');
    await tab(p, 'Case');
    const most = await block(p, 'Maximum', 'Mandatory minimum');
    assert.match(most, /5 years.*10 years/, 'separate drives: 5 years together, 10 one after the other');
    assert.equal(await p.locator('.event-ask').count(), 0);
    await close(p);
  });
  test('D03 two counts under one subsection from one drive bring one sentence and no doubt', async () => {
    const p = await open();
    await seed(p, demo({ charges: [charge('c1', GENERAL), charge('c2', GENERAL)] }));
    await tab(p, 'Case');
    assert.match(await block(p, 'Maximum', 'Mandatory minimum'), /6 months.*12 months/);
    await p.getByRole('button', { name: 'One drive', exact: true }).click();
    const t = await block(p, 'Maximum', 'Mandatory minimum');
    assert.match(t, /6 months/);
    assert.doesNotMatch(t, /12 months|1 year/);
    await close(p);
  });
  test('D08 the outcome sheet changes nothing before Save: Cancel, × and Escape', async () => {
    const p = await open();
    await seed(p, demo());
    await tab(p, 'Case');
    const all = await say(p, '.totals'),
      button = p.locator('.line .state').nth(1);
    assert.equal(await button.getAttribute('aria-label'), 'Charge 2: convicted or still open. Change');
    for (const leave of [
      () => p.locator('.sheet .btn', { hasText: 'Cancel' }).click(),
      () => p.locator('.sheet [aria-label=Close]').first().click(),
      () => p.keyboard.press('Escape'),
    ]) {
      await button.click();
      await p.waitForSelector('.sheet');
      assert.match(await say(p, '.sheet'), /How did charge 2 end\?/);
      await p.locator('.sheet').getByRole('radio', { name: 'Acquitted' }).check();
      await leave();
      await discard(p); // it asks first since December 30, 2026
      assert.equal(await say(p, '.totals'), all);
      assert.equal((await saved(p)).charges[1].outcome, undefined);
      assert.equal(await p.evaluate(() => document.activeElement.className.split(' ')[0]), 'state', 'focus goes back');
      /* The answer that was not saved is gone when the sheet opens again. */
      await button.click();
      assert.equal(
        await p.locator('.sheet').getByRole('radio', { name: 'Convicted, or still open' }).isChecked(),
        true,
      );
      await p.keyboard.press('Escape');
      await p.waitForSelector('.sheet', { state: 'detached' });
    }
    await close(p);
  });
  test('D08 merged keeps its consequences, withdrawn and acquitted lose what needs a conviction, unknown shows both', async () => {
    const p = await open();
    await seed(p, demo({ charges: [charge('c1', FIRST), charge('c2', THEFT)] }));
    await tab(p, 'Case');
    const most = () => block(p, 'Maximum', 'Mandatory minimum'),
      guns = async () => {
        /* The rows stand behind one since December 28, 2026. It stays open once it was opened. */
        await openAreas(p);
        return say(p, '.listed .row >> nth=0');
      };
    /* By hand: six months for a first DUI under § 3802(a)(1), 7 years for the F-3 theft, 7 years and 6 months one after the other. Only the theft, a felony, bars guns under 18 U.S.C. § 922(g)(1). */
    assert.match(await most(), /7 years.*7 years and 6 months/);
    assert.match(await guns(), /Firearms.*Applies.*Federal ban/);
    await ends(p, 1, 'Convicted, but merged for sentencing');
    assert.match(await most(), /6 months/);
    assert.doesNotMatch(await most(), /7 years/);
    assert.match(await say(p, '.totals'), /Not in the totals: charge 2 \(merged for sentencing\)\./);
    assert.match(
      await say(p, '.case .line >> nth=1'),
      /Merged for sentencing\. In the consequences, not in the totals\./,
    );
    assert.match(await guns(), /Firearms.*Applies.*Federal ban/, 'a merged felony is still a felony conviction');
    assert.equal((await say(p, '.listed h2')).trim(), 'If convicted on every charge');
    for (const how of ['Withdrawn or dismissed', 'Acquitted']) {
      await ends(p, 1, how);
      assert.match(await most(), /6 months/);
      assert.doesNotMatch(await most(), /7 years/);
      assert.equal((await say(p, '.listed h2')).trim(), 'If convicted on charge 1');
      assert.doesNotMatch(await guns(), /Applies|Federal ban/, how);
      assert.equal(await p.locator('h2', { hasText: 'Charge 2, even without a conviction' }).count(), 1);
    }
    await ends(p, 1, 'Not known');
    assert.match(await most(), /7 years.*7 years and 6 months/);
    assert.match(await most(), /Without charge 2 6 months/);
    assert.match(await most(), /outcome is not known/);
    assert.match(await guns(), /Firearms.*Depends/, 'what needs a conviction waits for one');
    await close(p);
  });
  test('B07 an offer without count 1 still holds counts 2 and 3, on every screen, and Undo brings 1 back as 1', async () => {
    const p = await open();
    await seed(p, demo({ charges: [charge('a1', AGG), charge('a2', DUI), charge('a3', RETAIL)] }));
    await tab(p, 'Case');
    await p.locator('button.row', { hasText: 'Compare with an offer' }).click();
    const nums = async () => (await p.locator('.case .line .num').allInnerTexts()).map(plain);
    assert.deepEqual(await nums(), ['1', '2', '3']);
    await p.locator('.line-main').first().click();
    await p.waitForSelector('.detail');
    await p.getByRole('button', { name: /^Remove from/ }).click();
    if (await p.locator('.detail').count()) await p.locator('.back').click();
    assert.deepEqual(await nums(), ['2', '3']);
    /* Its row says what happened and holds the Undo. */
    assert.match(await say(p, '.taken-out'), /Charge 1, removed from the offer\./);
    await p.locator('.taken-out .undo').click();
    assert.deepEqual(await nums(), ['1', '2', '3']);
    await p.locator('.line-main').first().click();
    await p.waitForSelector('.detail');
    await p.getByRole('button', { name: /^Remove from/ }).click();
    if (await p.locator('.detail').count()) await p.locator('.back').click();
    assert.deepEqual(await nums(), ['2', '3']);
    await p.locator('.line-main').first().click();
    await p.waitForSelector('.detail');
    assert.match(await say(p, '.detail .where'), /Offer, charge 2/);
    await p.locator('.back').click();
    await court(p);
    assert.match(await say(p, '.court > header'), /Charge 2/);
    await p.keyboard.press('Escape');
    await p.waitForSelector('.court', { state: 'detached' });
    const c = await saved(p);
    assert.deepEqual(
      [c.charges.map(x => x.n), c.offer.map(x => x.n)],
      [
        [1, 2, 3],
        [2, 3],
      ],
    );
    /* The charges as filed are untouched. */
    await p.getByRole('radio', { name: 'As charged' }).click();
    assert.deepEqual(await nums(), ['1', '2', '3']);
    /* A count that is added to the offer now is number 4, though it is third in the list, and the message says so. */
    await p.getByRole('radio', { name: 'Offer' }).click();
    await add(p, '3921');
    assert.match(await say(p, '.results .added'), /Added to the offer as charge 4/);
    await tab(p, 'Case');
    assert.deepEqual(await nums(), ['2', '3', '4']);
    await close(p);
  });
  test('B07 a case kept by the earlier version: a box taken off opens as not known, never as withdrawn', async () => {
    const p = await open();
    await seed(p, demo({ charges: [charge('c1', DUI), charge('c2', THEFT, {}, { counted: false })] }));
    await tab(p, 'Case');
    assert.match(await say(p, '.case .line >> nth=1'), /Outcome not known\. The totals show both\./);
    await p.locator('.line .state').nth(1).click();
    assert.equal(await p.locator('.sheet').getByRole('radio', { name: 'Not known' }).isChecked(), true);
    await p.locator('.sheet').getByRole('radio', { name: 'Withdrawn or dismissed' }).check();
    await p.locator('.sheet .btn', { hasText: 'Save' }).click();
    const c = await saved(p);
    assert.deepEqual([c.charges[1].outcome, 'counted' in c.charges[1]], ['withdrawn', false]);
    await close(p);
  });
};
