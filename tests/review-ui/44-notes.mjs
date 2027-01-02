/* Repair item 10 on the screen: one number for one charge on both sides of a case [C05], the test warning beside every answer [C09], and what is kept where [E02, accepted decision C02]. */
import { demo, seed, kept, charge, weapon, AGG, DUI, RETAIL, THEFT } from './kit.mjs';
const flat = t =>
  t
    .replace(/[\u200b\u2060]/g, '')
    .replace(/[\u00a0\s]+/g, ' ')
    .trim();
const STAMP =
  /^Unofficial AI test\. Fictional facts only\. No attorney approval\. Do not rely on this in a case\. Sources checked December 23, 2026, version [0-9a-f]{8}\.$/;
/* A case with a full copy of its three charges as the offer, as the button “Compare with an offer” makes it. */
const copied = (o = {}) =>
  demo({
    charges: [charge('a1', AGG, { dw: 'used' }), charge('a2', DUI), charge('a3', RETAIL)].map((x, i) => ({
      ...x,
      n: i + 1,
    })),
    offer: [charge('b1', AGG, { dw: 'used' }), charge('b2', DUI), charge('b3', RETAIL)].map((x, i) => ({
      ...x,
      n: i + 1,
    })),
    side: 'offer',
    ...o,
  });
export default ({ test, open, tab, find, court, close, assert }) => {
  const said = async (p, s) => flat(await p.locator(s).first().innerText()),
    /* What the eye reads above the name of the charge, and the name a screen reader gives the heading. */
    heading = async (p, uid) => {
      await tab(p, 'Case');
      if (await p.locator('.detail .back').count()) await p.locator('.detail .back').click();
      await p.locator(`.line-main[data-id=${uid}]`).click();
      await p.waitForSelector('.detail');
      /* The dots between the parts are drawn, not written. Since December 28, 2026 the line has the grade and the gravity score too, which stood in a table of their own. */
      const seen = (await p.locator('.detail .where > span').allInnerTexts()).map(flat).join(' · '),
        name = flat(await p.locator('.detail h1').getAttribute('aria-label'));
      await p.locator('.detail .back').click();
      return { seen, name };
    };

  test('C05 one number for one charge: the heading that is read out has the number and the place that stand on the page', async () => {
    const p = await open();
    await seed(p, copied());
    await tab(p, 'Case');
    let h = await heading(p, 'b2');
    assert.equal(
      h.seen,
      '75 Pa.C.S. § 3802(c) · M-1 · Gravity score 9 · Offer, charge 2 as filed · 2 of 3 in the offer',
    );
    assert.equal(
      h.name,
      'Offer, charge 2 as filed, 2 of 3 in the offer, DUI, Highest rate of alcohol: BAC at least .16 (2nd offense)',
    );
    /* Charge 1 leaves the offer. The two that stay keep the numbers they were filed under. */
    await p.locator('[data-id=out-b1]').click(); // on the row itself since the repair of December 27 [C06]
    h = await heading(p, 'b2');
    assert.equal(
      h.seen,
      '75 Pa.C.S. § 3802(c) · M-1 · Gravity score 9 · Offer, charge 2 as filed · 1 of 2 in the offer',
    );
    assert.match(h.name, /^Offer, charge 2 as filed, 1 of 2 in the offer, DUI, /);
    h = await heading(p, 'b3');
    /* Since December 28, 2026 every charge names its grade and gravity score at the top, not only one that has no choice of a grade further down. */
    assert.equal(
      h.seen,
      '18 Pa.C.S. § 3929(a)(1) · F-3 · Gravity score 7 · Offer, charge 3 as filed · 2 of 2 in the offer',
    );
    assert.match(h.name, /^Offer, charge 3 as filed, 2 of 2 in the offer, Retail theft, /);
    /* The same after a reload, and Undo gives the place back. */
    await p.waitForTimeout(400);
    await p.reload();
    await p.waitForSelector('.tabs');
    h = await heading(p, 'b2');
    assert.match(h.name, /^Offer, charge 2 as filed, 1 of 2 in the offer, DUI, /);
    /* The other side has its own words. */
    await p.locator('.segmented').getByText('As charged').click();
    h = await heading(p, 'a2');
    assert.equal(h.seen, '75 Pa.C.S. § 3802(c) · M-1 · Gravity score 9 · As charged, charge 2 · 2 of 3');
    assert.match(h.name, /^As charged, charge 2, 2 of 3, DUI, /);
    await close(p);
  });

  test('C05 a charge that was never filed says so, and a number typed from the charging document is said too', async () => {
    const p = await open();
    await seed(
      p,
      weapon({
        side: 'offer',
        offer: [charge('b1', DUI, {}, { count: '7', n: 2 }), charge('b2', THEFT, {}, { n: 4 })],
      }),
    );
    let h = await heading(p, 'b1');
    assert.equal(
      h.seen,
      '75 Pa.C.S. § 3802(c) · M-1 · Gravity score 9 · Offer, charge 2 as filed · Count 7 · 1 of 2 in the offer',
    );
    assert.match(h.name, /^Offer, original count 7, 1 of 2 in the offer, DUI, /);
    h = await heading(p, 'b2');
    assert.equal(
      h.seen,
      '18 Pa.C.S. § 3921(a) · F-3 · Gravity score 8 · Offer, charge 4, not on the charges as filed · 2 of 2 in the offer',
    );
    assert.match(
      h.name,
      /^Offer, charge 4, not on the charges as filed, 2 of 2 in the offer, Theft by unlawful taking/,
    );
    await close(p);
  });

  test('C05 one charge and no offer: nothing is numbered that has no other beside it', async () => {
    const p = await open();
    await seed(p, demo({ charges: [charge('a1', DUI)] }));
    const h = await heading(p, 'a1');
    assert.equal(h.seen, '75 Pa.C.S. § 3802(c) · M-1 · Gravity score 9 · Charge 1');
    assert.match(h.name, /^Charge 1, DUI, /);
    await close(p);
  });

  test('C09 the warning stands inside every answer: the charge, the totals, the comparison, Court view and the matrix', async () => {
    const p = await open();
    await seed(p, weapon({ side: 'offer' }));
    await tab(p, 'Case');
    assert.match(await said(p, '.totals .stamp'), STAMP);
    await p.locator('.line-main').first().click();
    await p.waitForSelector('.detail');
    assert.match(await said(p, '.detail .hero .stamp'), STAMP);
    /* The answer as it is selected and copied. */
    const copy = await p.evaluate(() => {
      const s = getSelection();
      s.selectAllChildren(document.querySelector('.detail .hero'));
      const t = s.toString();
      s.removeAllRanges();
      return t;
    });
    assert.match(flat(copy), /4–7 months.*Unofficial AI test\. .*Do not rely on this in a case\./);
    /* It stands inside the box of the answer and before every control under it, so a picture of the answer has it. Since December 28, 2026 the numbers of the score stand above the answer, and the five ranges to compare come after it. */
    const at = s =>
      p
        .locator(s)
        .first()
        .evaluate(e => e.getBoundingClientRect().top);
    assert.ok((await at('.detail .hero .stamp')) < (await at('.detail [data-part=scores]')));
    await p.locator('.detail .back').click();
    await p.getByRole('button', { name: /^What the offer changes/ }).click();
    await p.waitForSelector('.sheet');
    assert.match(await said(p, '.sheet .stamp'), STAMP);
    await p.keyboard.press('Escape');
    await p.waitForSelector('.sheet', { state: 'detached' });
    await court(p);
    assert.match(await said(p, '.court .page:not([inert]) .stamp'), STAMP);
    await p.locator('.court [aria-label=Next]').click();
    await p.waitForTimeout(150);
    await p.locator('.court [aria-label=Next]').click();
    await p.waitForTimeout(150);
    assert.match(await said(p, '.court .page:not([inert]) h1'), /Total exposure/);
    assert.match(await said(p, '.court .page:not([inert]) .stamp'), STAMP);
    await p.keyboard.press('Escape');
    await p.waitForSelector('.court', { state: 'detached' });
    await tab(p, 'Matrix');
    assert.match(await said(p, '.matrix-screen .stamp'), STAMP);
    await p.locator('.mx [aria-current]').click();
    assert.match(await said(p, '.sheet .stamp'), STAMP);
    await close(p);
  });

  test('C09 a charge that is only looked up, and one without a range, carry the warning too', async () => {
    const p = await open();
    await tab(p, 'Charges');
    await find(p, '2702(a)(1)');
    await p.locator('.results .line-main').first().click();
    await p.waitForSelector('.detail');
    assert.match(await said(p, '.detail .hero .stamp'), STAMP);
    const SUMMARY = {
      ...charge('a1', 0, { retailValue: '100', retailOffense: '1', retailKind: 'ordinary' }),
      spec: { own: 'retail-theft-summary' },
    };
    await seed(p, demo({ charges: [SUMMARY] }));
    await tab(p, 'Case');
    await p.locator('.line-main').first().click();
    await p.waitForSelector('.detail');
    assert.match(await said(p, '.detail .hero .stamp'), STAMP);
    await close(p);
  });

  test('C09 Court view reads the same whatever was answered in private', async () => {
    const p = await open(),
      pages = async profile => {
        await seed(p, weapon({ profile }));
        await tab(p, 'Case');
        await court(p);
        return p.evaluate(() => [...document.querySelectorAll('.court .page, .court > header')].map(e => e.innerText));
      },
      none = await pages({});
    await p.keyboard.press('Escape');
    const all = await pages({
      noncitizen: true,
      gun: true,
      family: true,
      children: true,
      licensed: true,
      boards: ['nursing'],
    });
    assert.equal(all.length, none.length);
    for (const [i, t] of all.entries()) assert.equal(flat(t), flat(none[i]), 'page ' + i);
    await close(p);
  });

  test('E02 what the browser keeps is said in plain words: fictional cases only, who can see them, and what erasing does not reach', async () => {
    const p = await open();
    await tab(p, 'Guide');
    await p.locator('.row', { hasText: 'Privacy' }).first().click();
    const t = await said(p, '.sheet');
    assert.match(t, /Fictional cases only\./);
    assert.match(t, /This browser can restore a session\./);
    assert.match(t, /Anyone with access to this browser profile may see what is kept\./);
    assert.match(t, /Saving a PDF makes a separate copy that erasing here cannot remove\./);
    /* The other places name what is outside: backups, downloads and shared copies. */
    assert.match(t, /Erasing cases here does not erase downloads, backups or copies you shared\./);
    await close(p);
  });

  test('C02 the workspace is temporary until someone keeps it, and the line says who can see a kept case', async () => {
    const p = await open();
    await tab(p, 'Case');
    assert.equal(
      await said(p, '[data-kept=empty]'),
      'Temporary workspace. New work stays in this window until you press Keep.',
    );
    await tab(p, 'Charges');
    await find(p, '2702(a)(1)');
    await p.locator('.results .add').first().click();
    await tab(p, 'Case');
    assert.match(
      await said(p, '[data-kept=window]'),
      /^Temporary workspace\. Not kept\. It is in this window only and ends when you close it\./,
    );
    await p.locator('.keeps').getByRole('button', { name: /^Keep/ }).click();
    await p.waitForSelector('[data-kept=device]');
    assert.match(
      await said(p, '[data-kept=device]'),
      /^Kept on this device until you erase it\. No password protects it\. Anyone with access to this browser profile may see it\./,
    );
    await close(p);
  });

  test('C02 the last look before a PDF: check the details, and earlier copies stay where they are', async () => {
    const p = await open();
    await seed(p, weapon({ dates: { offense: '2026-03-01' } })); // the client summary waits for a day of the offense
    await tab(p, 'Case');
    await p.locator('.outputs .row', { hasText: 'Client summary' }).click();
    await p.waitForSelector('.sheet .sum');
    const t = await said(p, '.sheet');
    assert.match(
      t,
      /Review the selected details before saving or exporting\. Previously downloaded copies remain separate\./,
    );
    /* It stands ahead of the list, not at the end. */
    assert.ok(t.indexOf('Review the selected details') < t.indexOf('What is in it'));
    assert.ok(await kept(p));
    await close(p);
  });
};
