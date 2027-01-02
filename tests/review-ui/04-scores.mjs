/* Item 4 [P04, B04, B08, D09, F4.05]. A score is changed in one place, for one count or for all, after the app has said which. */
import { weapon, seed, kept, charge, discard, openScore, AGG, DUI, THEFT, RETAIL } from './kit.mjs';
/* The app glues a range together with a sign that prints nothing. */
const plain = t => t.replace(/\u2060/g, '');
const bigs = async (p, side) => {
  const sw = p.getByRole('radio', { name: side });
  if (await sw.count()) await sw.click();
  return (await p.locator('.case .line .mini > span:first-child').allInnerTexts()).map(t =>
    plain(t).replace(/\u00a0/g, ' '),
  );
};
export default ({ test, open, tab, look, court, assert, close }) => {
  test('P04 court view changes no score and no fact', async () => {
    const p = await open();
    await seed(p, weapon({ side: 'offer' }));
    await tab(p, 'Case');
    await court(p);
    const b = p.locator('.court .page:not([inert]) .prs button');
    if (await b.count()) await b.nth(0).click();
    await p.waitForTimeout(500);
    assert.equal((await kept(p)).prs, '1', 'one tap in court view changed the shared score of both sides');
    assert.equal(await b.count(), 0, 'court view still has score buttons');
    assert.equal(
      await p.locator('.court .page:not([inert]) [role=switch], .court .page:not([inert]) .seg [role=radio]').count(),
      0,
      'court view still changes facts',
    );
    await close(p);
  });
  test('P04 a shared score waits for a yes that names the counts and the sides', async () => {
    const p = await open();
    await seed(p, weapon({ side: 'offer' }));
    await tab(p, 'Case');
    await openScore(p);
    await p.locator('.prs button').nth(0).click();
    await p.waitForTimeout(500);
    assert.equal((await kept(p)).prs, '1', 'the score of both sides changed at one tap');
    const words = plain(await p.locator('.sheet').innerText());
    assert.match(words, /As charged[\s\S]*66–78[\s\S]*54–66/);
    assert.match(words, /Offer/);
    await p.locator('.sheet .btn', { hasText: 'Cancel' }).click();
    await p.waitForTimeout(400);
    assert.equal((await kept(p)).prs, '1');
    await close(p);
  });
  test('P04 one count of the offer gets its own score: the others and the charges as filed stay, after a reload too, and Undo takes it back', async () => {
    const p = await open();
    await seed(p, weapon({ side: 'offer' }));
    await tab(p, 'Case');
    await p.locator('.line-main').first().click();
    await p.waitForSelector('.detail');
    await p.locator('.detail .prs button').nth(0).click();
    await p.waitForSelector('.sheet');
    assert.equal((await kept(p)).prs, '1');
    await p.locator('.sheet .btn', { hasText: 'Change only this charge' }).click();
    await p.waitForSelector('.sheet', { state: 'detached' });
    assert.match(plain(await p.locator('.big strong').innerText()), /3–6/);
    await p.waitForTimeout(400);
    let c = await kept(p);
    assert.deepEqual(
      [c.prs, c.offer.map(x => x.own), c.charges.map(x => x.own)],
      ['1', ['0', null], [null, null, null]],
    );
    await p.locator('.toast button', { hasText: 'Undo' }).click();
    await p.waitForTimeout(400);
    c = await kept(p);
    assert.deepEqual(
      c.offer.map(x => x.own),
      [null, null],
    );
    /* Once more, and this time it stays. */
    await p.locator('.detail .prs button').nth(0).click();
    await p.locator('.sheet .btn', { hasText: 'Change only this charge' }).click();
    await p.waitForSelector('.sheet', { state: 'detached' });
    await p.waitForTimeout(400);
    await p.reload();
    await p.waitForSelector('.tabs');
    await tab(p, 'Case');
    const back = p.locator('.bar .back');
    if (await back.count()) await back.click();
    const offer = await bigs(p, 'Offer'),
      filed = await bigs(p, 'As charged');
    assert.match(offer[0], /^Minimum 3 to 6 months/);
    assert.match(offer[1], /^Minimum 2 to 5 months/);
    assert.match(filed[0], /^Minimum 66 to 78 months/);
    assert.match(filed[1], /^Minimum 4 to 7 months/);
    await close(p);
  });
  test('P04 a shared change after a yes reaches every count but the one with its own score, and Undo takes it back', async () => {
    const p = await open();
    const c = weapon({ side: 'charged' });
    c.offer[0].own = '0';
    await seed(p, c);
    await tab(p, 'Case');
    await openScore(p);
    await p.locator('.prs button').nth(2).click();
    await p.waitForSelector('.sheet');
    assert.match(plain(await p.locator('.sheet').innerText()), /keeps its own score of 0/);
    await p.locator('.sheet .btn', { hasText: 'Change 4 charges on both sides' }).click();
    await p.waitForSelector('.sheet', { state: 'detached' });
    await p.waitForTimeout(400);
    let k = await kept(p);
    assert.deepEqual([k.prs, k.offer[0].own], ['2', '0']);
    await p.locator('.toast button', { hasText: 'Undo' }).click();
    await p.waitForTimeout(400);
    k = await kept(p);
    assert.deepEqual([k.prs, k.offer[0].own], ['1', '0']);
    await close(p);
  });
  test('P04 a score tried on a charge that is only looked up is not kept unless someone says what it is for', async () => {
    for (const [words, prs, own] of [
      ['Add without a score', null, null],
      ['Use 1 for this charge only', null, '1'],
      ['Use 1 for the case', '1', null],
    ]) {
      const p = await open();
      await look(p, '2702(a)(1)');
      await p.locator('.detail .prs button').nth(1).click();
      await p.locator('.act', { hasText: 'Add to case' }).click();
      await p.waitForSelector('.sheet');
      await p.waitForTimeout(350);
      assert.equal(((await kept(p)) || { charges: [] }).charges.length, 0, 'added before the question was answered');
      await p.locator('.sheet .btn', { hasText: words }).click();
      await p.waitForSelector('.sheet', { state: 'detached' });
      await p.waitForTimeout(400);
      const c = await kept(p);
      assert.deepEqual([c.charges.length, c.prs, c.charges[0].own], [1, prs, own], words);
      await look(p, 'burglary');
      const on = p.locator('.detail .prs [aria-checked=true] .n');
      assert.equal(await on.count(), prs === null ? 0 : 1, words + ': the tried score was borrowed again');
      await close(p);
    }
  });
  test('P04 closing the question adds nothing', async () => {
    const p = await open();
    await look(p, '2702(a)(1)');
    await p.locator('.detail .prs button').nth(1).click();
    await p.locator('.act', { hasText: 'Add to case' }).click();
    await p.waitForSelector('.sheet');
    await p.keyboard.press('Escape');
    await p.waitForSelector('.sheet', { state: 'detached' });
    assert.equal(await p.locator('.act', { hasText: 'Add to case' }).count(), 1);
    await close(p);
  });
  test('P04 the score helper leaves an earlier DUI out on the DUI counts only, and closing it keeps nothing', async () => {
    const p = await open();
    await seed(p, weapon({ prs: null }));
    await tab(p, 'Case');
    const work = async () => {
      await p.locator('.case .rests .link', { hasText: 'Work it out' }).click();
      await p.waitForSelector('.sheet');
      await p.getByRole('button', { name: 'One more, Group 1' }).click();
      await p.getByRole('button', { name: 'One more, DUI convictions in group 1' }).click();
    };
    await work();
    await p.keyboard.press('Escape');
    await discard(p); // it asks first since December 30, 2026
    await p.waitForTimeout(400);
    let c = await kept(p);
    assert.deepEqual([c.prs, c.counts], [null, undefined]);
    /* The first score of a case replaces nothing, so it applies at once. The message names the DUI charges. */
    await work();
    await p.locator('.sheet .btn', { hasText: 'Use this score' }).click();
    await p.waitForSelector('.sheet', { state: 'detached' });
    assert.match(
      plain(await p.locator('.toast').innerText()),
      /^Score 1 now applies to 3 charges on both sides, and 2 DUI charges have 0/,
    );
    await p.waitForTimeout(400);
    c = await kept(p);
    assert.deepEqual(
      [c.prs, c.prsBasis, c.charges.map(x => x.own), c.offer.map(x => x.own)],
      ['1', 'worked', [null, '0', null], ['0', null]],
    );
    await close(p);
  });
  test('P04 a score that replaces another one shows the earlier DUI left out on the DUI counts before anything changes', async () => {
    const p = await open();
    await seed(p, weapon({ prs: '3' }));
    await tab(p, 'Case');
    await openScore(p);
    await p.locator('.case .rests .link', { hasText: 'Work it out' }).click();
    await p.waitForSelector('.sheet');
    await p.getByRole('button', { name: 'One more, Group 1' }).click();
    await p.getByRole('button', { name: 'One more, DUI convictions in group 1' }).click();
    await p.locator('.sheet .btn', { hasText: 'Use this score' }).click();
    await p.waitForFunction(() => /Change the score to 1/.test(document.querySelector('.sheet')?.innerText));
    assert.match(plain(await p.locator('.sheet').innerText()), /earlier DUIs left out/);
    assert.equal((await kept(p)).prs, '3');
    await p.locator('.sheet .btn', { hasText: 'Change 5 charges on both sides' }).click();
    await p.waitForSelector('.sheet', { state: 'detached' });
    await p.waitForTimeout(400);
    const c = await kept(p);
    assert.deepEqual(
      [c.prs, c.prsBasis, c.charges.map(x => x.own), c.offer.map(x => x.own)],
      ['1', 'worked', [null, '0', null], ['0', null]],
    );
    await close(p);
  });
};
