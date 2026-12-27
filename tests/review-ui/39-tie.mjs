/* Finding K3-1 on the screen: the answer behind the score raises the question who the victim was, and the exact tie starts the 24 hours. Accepted choice A08: the words are the client's (tests/review-39.test.mjs). */
import { demo, seed, kept, charge } from './kit.mjs';
const SIMPLE = 85, // § 2701(a)(1), M-2
  flat = t =>
    t
      .replace(/[\u200b\u2060]/g, '')
      .replace(/[\u00a0\s]+/g, ' ')
      .trim();
export default ({ test, open, tab, assert, close }) => {
  const row = (p, id) => p.locator(`.first [data-id=duty-${id}]`),
    stand = async p => flat(await p.locator('.sheet .stand').innerText());
  test('K3-1 the household answer for the score asks for the exact tie, and an old answer is asked again', async () => {
    for (const [facts, victim, why] of [
      [{ dv: true }, {}, /The score counts the victim as a family or household member/],
      [{}, { a1: 'family' }, /An earlier answer says that the victim was family/],
    ]) {
      const p = await open(),
        at = new Date(Date.now() - 2 * 36e5);
      at.setMinutes(at.getMinutes() - at.getTimezoneOffset());
      await seed(
        p,
        demo({
          charges: [charge('a1', SIMPLE, facts)],
          profile: { gun: true },
          events: [{ id: 'e1', kind: 'conviction', at: at.toISOString().slice(0, 16) }],
          risks: {
            paper: '',
            carry: 'no',
            notice: '',
            county: '',
            custody: {},
            victim,
            done: {},
            proof: {},
            orders: [],
            contempts: [],
          },
        }),
      );
      await tab(p, 'Case');
      assert.match(flat(await row(p, 'gun-domestic').innerText()), /Ask now Ask today exactly who the victim was/);
      await row(p, 'gun-domestic').click();
      assert.match(flat(await p.locator('.sheet').innerText()), why);
      const list = p.locator('.sheet select');
      assert.equal(await list.inputValue(), victim.a1 || '');
      /* The old answer can be read there until another one takes its place. */
      assert.equal(await list.locator('option', { hasText: 'tie not entered' }).count(), victim.a1 ? 1 : 0);
      await list.selectOption({ label: 'Live-in partner or partner’s child' });
      assert.match(await stand(p), /Due by .*24 hours after the plea or verdict/);
      assert.equal(await list.locator('option', { hasText: 'tie not entered' }).count(), 0);
      assert.match(
        flat(await p.locator('.sheet').innerText()),
        /entered as someone with whom the person lived as a spouse, parent or guardian\. Confirm it in the record/,
      );
      await p.locator('.sheet .btn', { hasText: 'Save' }).click();
      await p.waitForSelector('.sheet', { state: 'detached' });
      await p.waitForTimeout(400);
      assert.deepEqual((await kept(p)).risks.victim, { a1: 'home' });
      await close(p);
    }
  });
};
