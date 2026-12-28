/* Item 14 [A02, A03, A06]. Offenses the Commission does not list, and summary offenses, are entries like any other: found, answered, kept, and shown in court without an empty score. */
import { charge, demo, seed, kept, unfold, THEFT } from './kit.mjs';
const own = (uid, key, f = {}) => ({ ...charge(uid, 0, f), spec: { own: key } }),
  plain = t => t.replace(/[\u200b\u2060]/g, '').replace(/[\u00a0\s]+/g, ' ');
export default ({ test, open, tab, find, court, assert, close }) => {
  test('A02 a provisional score is marked in the search, on the charge and in court view', async () => {
    const p = await open();
    await tab(p, 'Charges');
    await find(p, '62 1407');
    const row = p.locator('.results .line', { hasText: 'Provider fraud' }).first();
    assert.match(plain(await row.innerText()), /Default/);
    await row.locator('.line-main').click();
    await p.waitForSelector('.detail');
    const said = plain(await p.locator('.detail').innerText());
    assert.match(said, /9 \(provisional\)/);
    assert.match(said, /default for an unlisted offense, not listed by the Commission/);
    assert.doesNotMatch(said, /Printed there as/);
    await p.locator('.act', { hasText: 'Add to case' }).click();
    await p.waitForTimeout(400);
    assert.deepEqual(
      (await kept(p)).charges.map(c => c.spec),
      [{ own: 'mcare-fraud-first' }],
    );
    await tab(p, 'Case');
    await court(p);
    await p.locator('.court [aria-label=Next]').click();
    await p.waitForTimeout(150);
    assert.match(plain(await p.locator('.court').innerText()), /OGS 9 \(provisional\)/);
    await close(p);
  });
  test('A03 a summary offense in the offer keeps its figures and shows no score, after a reload too', async () => {
    const p = await open();
    await seed(
      p,
      demo({
        prs: '0',
        side: 'offer',
        charges: [charge('a1', THEFT)],
        offer: [
          own('b1', 'retail-theft-summary', { retailValue: '149.99', retailOffense: '1', retailKind: 'ordinary' }),
        ],
      }),
    );
    await p.reload();
    await p.waitForSelector('.tabs');
    await tab(p, 'Case');
    const line = p.locator('.case .line').first();
    assert.match(plain(await line.innerText()), /No guideline range for a summary offense/);
    await line.locator('.line-main').click();
    await p.waitForSelector('.detail');
    const said = plain(await p.locator('.detail').innerText());
    assert.match(said, /No guideline range for a summary offense/);
    assert.match(said, /90 days/);
    assert.match(said, /\$300/);
    assert.doesNotMatch(said, /This score depends on another offense/);
    await p.locator('.bar .back').click();
    await court(p);
    for (let i = 0; i < 6; i++) {
      const at = plain(await p.locator('.court').innerText());
      assert.doesNotMatch(at, /OGS (?!\d)/, 'an empty score on page ' + i);
      const next = p.locator('.court [aria-label=Next]');
      if (!(await next.isEnabled())) break;
      await next.click();
      await p.waitForTimeout(80);
    }
    await close(p);
  });
  test('A02 an answer that rules the offense out takes its figures away', async () => {
    const p = await open();
    await seed(p, demo({ prs: '0', charges: [own('a1', 'clearance-notice')] }));
    await tab(p, 'Case');
    await p.locator('.line-main').first().click();
    await p.waitForSelector('.detail');
    assert.match(
      plain(await p.locator('.detail .hero').innerText()),
      /These figures apply only if the failure was willful and no written notice was given within 72 hours/,
    );
    await unfold(p, 'law', 'sources');
    const ask = p.locator('.detail [role=radiogroup]', { hasText: 'Not known' }).first();
    await ask.getByRole('radio', { name: 'No', exact: true }).click();
    await p.waitForTimeout(400);
    const said = plain(await p.locator('.detail').innerText());
    assert.match(said, /this is no crime on the facts entered/);
    assert.match(said, /Maximum None/);
    assert.doesNotMatch(said, /\(was 2\)|Up to \$2,500|\(provisional\)/);
    assert.equal((await kept(p)).charges[0].facts.willful, 'no');
    await close(p);
  });
};
