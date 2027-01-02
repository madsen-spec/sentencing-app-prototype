/* Item 2 of the repair list of December 26, 2026 [D06, D13]. An answer on an admission says at once what is left to prove, and Court view does not repeat what the person said. Second-degree murder opens with what the court has to decide. */
import { charge, demo, seed, kept } from './kit.mjs';
export default ({ test, open, tab, assert, close }) => {
  const flat = t => t.replace(/[\u200b\u2060]/g, '').replace(/[\u00a0\s]+/g, ' '),
    text = async (p, at = 'main') => flat(await p.locator(at).innerText()),
    prior = (id, convicted, event) => ({
      id,
      kind: 'violent',
      how: 'conviction',
      listed: 'yes',
      offense: +convicted.slice(0, 4) - 1 + '-06-01',
      convicted,
      sentenced: convicted,
      confined: 'yes',
      released: +convicted.slice(0, 4) + 2 + '-06-01',
      event,
      strike: 'yes',
      admitted: '',
    }),
    court = async p => {
      await p
        .getByRole('button', { name: /Court view/ })
        .first()
        .click();
      await p.waitForSelector('.court');
      return text(p, '.court .page:not([inert])');
    };
  test('D06 the answer on an admission says what is left to prove, for that conviction alone, and no figure moves', async () => {
    const p = await open();
    await seed(
      p,
      demo({
        charges: [charge('a1', 98), charge('a2', 430)],
        dates: { offense: '2026-03-01' },
        history: {
          violent: 'some',
          sexual: '',
          dui: '',
          older: '',
          list: [prior('p1', '2008-04-01', 'A'), prior('p2', '2016-04-01', 'B')],
          notice: {},
          ruling: {},
        },
      }),
    );
    await tab(p, 'Case');
    const total = async () => (await text(p)).match(/Ordinary maximum.*?(?=What can change)/)[0],
      before = await total();
    await p.getByRole('button', { name: /^Dates and earlier convictions/ }).click();
    const s = p.locator('.sheet'),
      one = n => s.locator('.group', { hasText: 'Earlier conviction ' + n }),
      answer = (n, name) =>
        one(n)
          .getByRole('radiogroup', { name: 'Does the person admit it?' })
          .getByRole('radio', { name, exact: true })
          .click();
    await s.waitFor();
    assert.match(flat(await one(1).innerText()), /No answer on whether the person admits it\. Not proved here/);
    await answer(1, 'Yes');
    await answer(2, 'No');
    const [a, b] = [flat(await one(1).innerText()), flat(await one(2).innerText())];
    assert.match(a, /Admission recorded for this prior only\. .*does not establish a valid admission or waive a jury/);
    assert.doesNotMatch(a, /denies/);
    assert.match(b, /The person denies it\. Disputed until the record shows them: .*the court must hold a hearing/);
    assert.doesNotMatch(b, /Admission recorded/);
    await s.getByRole('button', { name: 'Save' }).click();
    await s.waitFor({ state: 'detached' });
    /* The case is written a quarter of a second after the last change. */
    await p.waitForTimeout(400);
    assert.deepEqual(
      (await kept(p)).history.list.map(x => x.admitted),
      ['yes', 'no'],
    );
    assert.equal(await total(), before);
    assert.match(await text(p), /2 entered, 1 denied/);
    /* Someone else can read that screen. */
    assert.doesNotMatch(await court(p), /denies|denied|Admission recorded/);
    await close(p);
  });
  test('D13 second-degree murder in Court view: life is the maximum, the assessment comes first, and the printed LWOP comes last', async () => {
    for (const size of ['phone', 'ipad']) {
      const p = await open(size);
      await seed(p, demo({ prs: '0', charges: [charge('a1', 25)], dates: { offense: '2026-08-12' } }));
      await tab(p, 'Case');
      const said = await court(p);
      assert.match(said, /Second-degree murder, adult/);
      assert.match(await text(p, '.court .page:not([inert]) .giant'), /Maximum Life /i);
      const first = said.search(/The court must assess individual culpability/),
        label = said.search(/LWOP/);
      assert.ok(first > 0 && label > first, said.slice(0, 600));
      assert.doesNotMatch(said, /Life without parole(?! remains)|as printed/);
      assert.match(said, /The historical matrix entry is LWOP\. Confirm governing law and procedural posture/);
      const aloud = await p.locator('[aria-live]').allInnerTexts();
      assert.doesNotMatch(flat(aloud.join(' ')), /Matrix sentence life without parole/);
      await close(p);
    }
  });
};
