/* Finding D12 of the December 26, 2026 review, on the screen. How a contempt case was started decides which court has it and which dates run. A civil petition goes to the court that issued the order, 23 Pa.C.S. § 6114.1(a), and nothing of the criminal case comes with it. The law is tested in tests/review-35.test.mjs. */
import { demo, charge, seed, kept } from './kit.mjs';
const SIMPLE = 85; // § 2701(a)(1), M-2
export default ({ test, open, tab, close, assert }) => {
  const flat = t =>
      t
        .replace(/[\u200b\u2060]/g, '')
        .replace(/[\u00a0\s]+/g, ' ')
        .trim(),
    said = async (p, s) => flat(await p.locator(s).first().innerText()),
    pick = (p, name, word) =>
      p.locator('.sheet .one-of').last().getByRole('combobox', { name, exact: true }).selectOption({ label: word }),
    row = (p, id) => p.locator(`.first [data-id=duty-${id}]`),
    asked = p =>
      p
        .locator('.sheet .one-of')
        .last()
        .evaluate(b => b.innerText.replace(/[\u00a0\s]+/g, ' ')),
    facts = async p => {
      await p.locator('[data-id=about]').click();
      await p.waitForSelector('.sheet [data-id=facts-order]');
    },
    save = async p => {
      await p.locator('.sheet .btn', { hasText: 'Save' }).click();
      await p.waitForSelector('.sheet', { state: 'detached' });
    },
    COMPLAINT = {
      id: 'k1',
      how: 'private',
      economic: 'no',
      kind: 'final',
      order: 'Berks',
      violation: 'Northampton',
      filed: '2027-02-05',
      approval: '',
      decided: '',
      heard: '',
      result: '',
    },
    one = o =>
      demo({
        charges: [charge('a1', SIMPLE)],
        profile: { order: true },
        risks: {
          paper: '',
          carry: '',
          notice: '',
          county: '',
          custody: {},
          victim: {},
          done: {},
          proof: {},
          orders: [{ id: 'o1', kind: 'final', county: 'Berks', until: '2029-06-01' }],
          contempts: [{ ...COMPLAINT, ...o }],
        },
      });

  test('contempt: a complaint that turns out to be a civil petition loses the criminal clock, and gets it back', async () => {
    const p = await open();
    await seed(p, one());
    await tab(p, 'Case');
    assert.match(flat(await row(p, 'contempt-case').innerText()), /February 15, 2027/);
    assert.equal(await row(p, 'contempt-approval').count(), 1);
    assert.equal(await row(p, 'contempt-local').count(), 1);
    await facts(p);
    assert.match(await asked(p), /County where it is said to have been broken/);
    await pick(p, 'How it was started', 'Civil petition');
    /* What only a criminal case needs is no longer asked. */
    const left = await asked(p);
    for (const re of [
      /County where it is said to have been broken/,
      /Only support or other money/,
      /Answer of the District/,
    ])
      assert.doesNotMatch(left, re);
    assert.match(left, /County that entered the order/);
    await save(p);
    const t = flat(await row(p, 'contempt-case').innerText());
    assert.match(t, /Civil contempt of a protection order/);
    assert.match(t, /the court that issued the order, in Berks County/);
    assert.doesNotMatch(t, /February 15|Northampton/);
    assert.equal(await row(p, 'contempt-approval').count(), 0);
    assert.equal(await row(p, 'contempt-local').count(), 0, 'the local order of the other county');
    await row(p, 'contempt-case').click();
    const sheet = await said(p, '.sheet');
    assert.match(sheet, /No statute sets a day/);
    assert.match(sheet, /until the person complies or shows the intent to comply/);
    assert.match(sheet, /right to a lawyer/);
    assert.doesNotMatch(sheet, /within ten days of filing|supervised probation|Pa\.R\.Crim\.P\. 506/);
    await p.locator('.sheet .btn', { hasText: 'Cancel' }).click();
    await p.waitForSelector('.sheet', { state: 'detached' });
    /* The answers of the complaint were kept, so nothing has to be entered twice. */
    await p.waitForTimeout(400);
    assert.equal((await kept(p)).risks.contempts[0].violation, 'Northampton');
    await facts(p);
    await pick(p, 'How it was started', 'Private complaint');
    await save(p);
    assert.match(flat(await row(p, 'contempt-case').innerText()), /February 15, 2027/);
    assert.equal(await row(p, 'contempt-approval').count(), 1);
    await close(p);
  });
  test('contempt: with an unknown route the page asks for it first, and the early day is said with its condition', async () => {
    const p = await open();
    await seed(p, one({ how: '' }));
    await tab(p, 'Case');
    const t = flat(await row(p, 'contempt-case').innerText());
    assert.match(t, /If this is criminal contempt/);
    assert.match(t, /A civil petition has no such day/);
    await row(p, 'contempt-case').click();
    assert.match(
      await said(p, '.sheet .law'),
      /^Confirm the issuing court and type of proceeding before filing or relying on a hearing date\./,
    );
    await close(p);
  });
};
