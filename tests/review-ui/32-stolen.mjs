/* A stolen firearm on the screen, 204 Pa. Code § 303a.3(b)(5)(i)(C)(VIII): no weapon points for “theft when property stolen is a firearm”. The answer about the weapon is kept, and only its points come and go with what was taken. */
import { demo, seed, kept, charge, AGG, RETAIL, showAll, unfold } from './kit.mjs';
export default ({ test, open, tab, find, court, close, assert }) => {
  const flat = t =>
      t
        .replace(/[\u200b\u2060]/g, '')
        .replace(/[\u00a0\s]+/g, ' ')
        .trim(),
    said = async (p, s) => flat(await p.locator(s).first().innerText()),
    range = p => said(p, '.detail .big strong'),
    /* The facts that change the score stand behind their row since December 28, 2026. */
    pick = async (p, name) => {
      await unfold(p, 'facts');
      await p.locator('.detail').getByRole('radio', { name }).click();
      await p.waitForTimeout(150);
    },
    taken = async (p, what) => {
      await unfold(p, 'law');
      await p.locator('.detail').getByLabel('What was taken?').selectOption({ label: what });
      await p.waitForTimeout(150);
    },
    start = async (c, size) => {
      const p = await open(size);
      await seed(p, c);
      await tab(p, 'Case');
      await p.locator('.line-main').first().click();
      await p.waitForSelector('.detail');
      return p;
    },
    theft = (facts = {}, more = {}) => demo({ prs: '2', charges: [charge('a1', RETAIL, facts)], ...more }),
    RULE = /never added to theft when the property stolen is a firearm|Not added for this offense/i;

  test('stolen firearm: the weapon answer waits for what was taken, counts for other property, and drops out for a firearm', async () => {
    const p = await start(theft());
    assert.equal(await range(p), '2–5');
    await pick(p, /^Used/);
    /* Before it is known what was taken, nothing is added, and the page says what it waits for. */
    assert.equal(await range(p), '2–5');
    assert.match(await said(p, '.detail .weapon'), /nothing is added before “What was taken\?” is answered/);
    assert.match(
      await said(p, '.detail'),
      /Entered but not counted: deadly weapon \(it is not entered what was taken\)/,
    );
    await taken(p, 'Other merchandise');
    assert.equal(await range(p), '7–10');
    await taken(p, 'A motor vehicle');
    assert.equal(await range(p), '7–10');
    await taken(p, 'A firearm');
    assert.equal(await range(p), '2–5');
    const no = await said(p, '.detail .weapon-no');
    assert.match(no, RULE);
    assert.match(
      no,
      /Your answer, “Used”, is kept and adds nothing\. 204 Pa\. Code § 303a\.3\(b\)\(5\)\(i\)\(C\)\(VIII\)/,
    );
    await p.waitForTimeout(400);
    assert.equal((await kept(p)).charges[0].facts.dw, 'used');
    /* Reopened, the same. Another item brings the points back without asking again. */
    await p.reload();
    await p.waitForSelector('.detail');
    assert.equal(await range(p), '2–5');
    await taken(p, 'Other merchandise');
    assert.equal(await range(p), '7–10');
    await close(p);
  });
  test('stolen firearm: the case, court view and both sides show the range without the points', async () => {
    const armed = { dw: 'used', dwBasis: 'found', retailKind: 'firearm' },
      p = await open();
    await seed(
      p,
      demo({
        prs: '2',
        charges: [charge('a1', RETAIL, armed), charge('a2', AGG)],
        offer: [charge('b1', RETAIL, { ...armed, retailKind: 'ordinary' })],
      }),
    );
    await tab(p, 'Case');
    assert.match(await said(p, '.case .line .mini'), /2 to 5 months|2–5/);
    await court(p);
    const page = '.court .page:not([inert])';
    let seen = 0;
    for (let i = 0; i < 14; i++) {
      const t = await said(p, page);
      assert.doesNotMatch(t, /7 to 10 months|7–10/, t);
      if (/Retail theft/.test(t) && /2 to 5 months|2–5/.test(t)) seen++;
      const next = p.locator('.court [aria-label=Next]');
      if (!(await next.count()) || (await next.isDisabled())) break;
      await next.click();
      await p.waitForTimeout(80);
    }
    assert.ok(seen > 0, 'the theft was not seen in court view');
    await p.keyboard.press('Escape');
    await p.waitForSelector('.court', { state: 'detached' });
    await p.getByRole('radio', { name: 'Offer' }).click();
    await p.waitForTimeout(100);
    assert.match(await said(p, '.case .line .mini'), /7 to 10 months|7–10/);
    await close(p);
  });
  test('stolen firearm: found in the search, the same answer before the charge is in the case', async () => {
    const p = await open();
    await tab(p, 'Charges');
    await find(p, 'retail theft');
    await p.waitForSelector('.results .fold, .results .line-main');
    await showAll(p);
    await p
      .locator('.results .line-main', { hasText: /1,000, or a firearm/ })
      .first()
      .click();
    await p.waitForSelector('.detail');
    await p.locator('.prs button').nth(2).click();
    await pick(p, /^Used/);
    await taken(p, 'A firearm');
    assert.equal(await range(p), '2–5');
    assert.match(await said(p, '.detail .weapon-no'), /is kept and adds nothing/);
    await close(p);
  });
  test('stolen firearm: the page fits a small phone, with the rule in sight', async () => {
    const p = await start(theft({ dw: 'used', retailKind: 'firearm' }), 'small');
    const no = p.locator('.detail .weapon-no');
    await no.scrollIntoViewIfNeeded();
    const [w, room] = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]),
      box = await no.boundingBox();
    assert.ok(w <= room, `${w} in ${room}`);
    assert.ok(box.x >= 0 && box.x + box.width <= room, JSON.stringify(box));
    await close(p);
  });
};
