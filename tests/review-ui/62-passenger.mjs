/* A DUI line for a minor occupant beside the answer that no passenger was under 18: no figure on any page until the answer or the line is corrected. Then the words of Court view while an earlier DUI matter is open, and the conflict of an answer with a line for a commercial vehicle. The figures are worked out by hand in tests/close-dui.test.mjs. */
import { THEFT, charge, demo, seed, unfold } from './kit.mjs';
const CHILD1 = 1928, // 75 Pa.C.S. § 3802(a)(1), first offense, first violation with a minor occupant: M-1, up to 5 years
  SECOND = 2034, // § 3802(c), second offense
  CONFLICT = /This line is for a DUI with a passenger under 18, and you answered that there was none\./;
export default ({ test, open, tab, court, close, assert }) => {
  const flat = t => t.replace(/[\u200b\u2060]/g, '').replace(/[\u00a0\s]+/g, ' '),
    text = async (p, at = 'main') => flat(await p.locator(at).innerText()),
    start = async o => {
      const p = await open();
      await seed(p, demo({ prs: '0', dates: { offense: '2026-08-10', hearing: '', sentencing: '' }, ...o }));
      await tab(p, 'Case');
      return p;
    },
    history = list => ({
      history: { violent: 'none', sexual: 'none', older: 'none', dui: list.length ? 'some' : 'none', list },
    });
  test('a DUI line for a minor occupant waits while the answer is that no passenger was under 18, and the corrected answer brings its figures back', async () => {
    const p = await start({ charges: [charge('a1', CHILD1, { passenger: 'none' })], ...history([]) });
    assert.match(await text(p), CONFLICT);
    assert.match(await text(p, '.line >> nth=0'), /Held back until the conflict is resolved/);
    assert.doesNotMatch(await text(p), /5 years/);
    await p.locator('.line-main').first().click();
    await p.waitForSelector('.detail');
    assert.match(await text(p, '.detail'), CONFLICT);
    assert.equal(await p.locator('.detail .hero').count(), 0);
    await unfold(p, 'law');
    await p
      .locator('.detail .law-facts')
      .getByLabel('Was there a young passenger?')
      .selectOption({ label: 'Youngest was 14 to 17' });
    await p.waitForSelector('.detail .hero');
    const said = await text(p, '.detail');
    assert.doesNotMatch(said, CONFLICT);
    assert.match(said, /Maximum 5 years/);
    await close(p);
  });
  test('Court view says “History open” beside the first figure and beside the totals while a day of an earlier DUI matter is missing', async () => {
    const earlier = { id: 'd1', kind: 'dui', what: 'dui', state: 'pa', seen: 'yes', offense: '2021-01-10' },
      p = await start({
        charges: [charge('a1', SECOND), charge('a2', THEFT)],
        ...history([{ ...earlier, convicted: '', sentenced: '2021-04-10' }]),
      }),
      page = () => text(p, '.court .page:not([inert])'),
      before = (t, figure) => {
        const at = t.indexOf('History open');
        assert.ok(at >= 0 && at < t.search(figure), t.slice(0, 300));
      };
    await court(p);
    before(await page(), /Standard range|Maximum/);
    await p
      .locator('.court > header')
      .getByRole('button', { name: /^Totals/ })
      .click();
    await p.waitForTimeout(700);
    before(await page(), /Ordinary maximum|Maximum/);
    await close(p);
  });
  test('the answer that nobody was a commercial driver shows its conflict with a line for a commercial vehicle right away, and the other answer takes it away', async () => {
    const COMMERCIAL1 = 2181, // § 3802(f)(1)(i), first offense
      p = await start({ charges: [charge('a1', COMMERCIAL1)], ...history([]) }),
      said = p.locator('.detail .notice', { hasText: 'This line is for a commercial vehicle, and you answered' }),
      answer = async word => {
        await p
          .locator('.detail .law-facts')
          .getByRole('radiogroup', { name: /commercial driver/ })
          .getByRole('radio', { name: word, exact: true })
          .check();
        await p.waitForTimeout(150);
      };
    await p.locator('.line-main').first().click();
    await p.waitForSelector('.detail');
    await unfold(p, 'law');
    assert.equal(await said.count(), 0);
    await answer('No');
    /* It stands above the figures, and no part has to be opened for it. */
    assert.ok(await said.isVisible());
    const [note, hero] = await Promise.all([said, p.locator('.detail .hero')].map(x => x.boundingBox()));
    assert.ok(note.y < hero.y);
    await answer('Yes');
    assert.equal(await said.count(), 0);
    await close(p);
  });
};
