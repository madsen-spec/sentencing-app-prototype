/* Repair item 8 on the screen: the two sentence questions on a drug felony [B14], what they do to the sealing card on that charge and on the one beside it [R29, R30], and the custody form for a drug charge [R23]. The law is in tests/review-41.test.mjs. */
import { demo, seed, kept, charge, openAreas, unfold } from './kit.mjs';
const HEROIN = 1527, // § 780-113(a)(30), 15 years
  POSSESSION = 1503, // § 780-113(a)(16), 1 year
  THEFT = 543, // § 3924, M-1, 5 years
  LOW = /Minimum sentence on this count, in months/,
  HIGH = /Maximum sentence on this count, in months/,
  flat = t =>
    t
      .replace(/[\u200b\u2060]/g, '')
      .replace(/[\u00a0\s]+/g, ' ')
      .trim();
export default ({ test, open, tab, assert, close }) => {
  const openCharge = async (p, c, n = 0) => {
      await seed(p, c);
      await tab(p, 'Case');
      await p.locator('.line-main').nth(n).click();
      await p.waitForSelector('.detail');
    },
    put = async (p, label, text) => {
      const f = p.getByLabel(label);
      await f.fill(text);
      await f.blur();
      await p.waitForTimeout(200);
    },
    /* The sheet of one area holds each rule as a card. */
    record = async p => {
      await p.locator('.detail button.row', { hasText: 'Record clearing' }).first().click();
      await p.waitForSelector('.sheet');
      const t = flat(await p.locator('.sheet').first().innerText());
      await p.keyboard.press('Escape');
      await p.waitForTimeout(300);
      return t;
    };
  test('B14 the sentence questions on a drug felony: 29 to 59 keeps the ten-year path open, 30 to 59 and 29 to 60 close it, and a blank settles nothing', async () => {
    const p = await open();
    await openCharge(p, demo({ charges: [charge('a1', HEROIN)] }));
    await unfold(p, 'law', 'convicted'); // both behind their rows since December 28, 2026
    const why = flat(await p.locator('.law-facts').innerText());
    assert.match(why, /never a guideline figure/);
    assert.match(why, /never the most the law allows/);
    const rows = flat(await p.locator('.detail').innerText());
    assert.match(rows, LOW);
    assert.match(rows, HIGH);
    for (const [a, b, open10] of [
      ['', '', true],
      ['29', '59', true],
      ['30', '59', false],
      ['29', '60', false],
      ['29', '', true],
    ]) {
      await put(p, LOW, a);
      await put(p, HIGH, b);
      const t = await record(p);
      assert.equal(/Drug Act record may seal automatically after 10 years/.test(t), open10, `${a} to ${b}`);
      assert.equal(/This drug sentence is too long for sealing after 10 years/.test(t), !open10, `${a} to ${b}`);
      if (a === '29' && b === '59') assert.match(t, /the one you entered, 29 to 59 months, which is under both limits/);
      if (a === '29' && !b) assert.match(t, /you entered a minimum of 29 months and not the other term/);
    }
    /* Kept, and the same after a reload. */
    await put(p, HIGH, '59');
    await p.waitForTimeout(400);
    const { drugMin, drugMax } = (await kept(p)).charges[0].facts;
    assert.deepEqual([drugMin, drugMax], ['29', '59']);
    await p.reload();
    await p.waitForSelector('.detail');
    await unfold(p, 'law');
    assert.equal(await p.getByLabel(LOW).inputValue(), '29');
    assert.equal(await p.getByLabel(HIGH).inputValue(), '59');
    await close(p);
  });
  test('R29 R30 a drug charge beside a theft: the card says that the question is open and what is needed besides', async () => {
    const p = await open(),
      c = facts => demo({ charges: [charge('a1', HEROIN, facts), charge('a2', THEFT), charge('a3', POSSESSION)] }),
      whole = async facts => {
        await seed(p, c(facts));
        await tab(p, 'Case');
        await openAreas(p); // the areas stand behind their rows since December 28, 2026
        await p.locator('button.row', { hasText: 'Record clearing' }).first().click();
        await p.waitForSelector('.sheet');
        return flat(await p.locator('.sheet').first().innerText());
      };
    let t = await whole({});
    assert.match(t, /10-year automatic sealing is unsettled beside a conviction here Review/);
    assert.match(t, /Also needed: the sentence on this count was under 30 months minimum/i);
    assert.match(t, /Bars a petition for 15 years:/);
    assert.match(
      t,
      /A companion conviction may affect this record\. Review the linked dispositions before giving a date/,
    );
    t = await whole({ drugMin: '36', drugMax: '72' });
    assert.match(t, /The sentence you entered for this count, 36 to 72 months, reaches a limit/);
    assert.doesNotMatch(t, /10-year automatic sealing is unsettled/);
    await close(p);
  });
};
