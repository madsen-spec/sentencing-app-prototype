/* Repair item 7, last group, on the screen: the two grounds that make a first promotion charge a felony [Z03], an exclusion that another charge does not take back [Z01], and the auctioneer's filing answer [Z05]. The law is in tests/review-40.test.mjs. */
import { demo, seed, kept, charge, unfold } from './kit.mjs';
const PROMOTE = 2732, // § 3027(a)(5), first offense, M-2, OGS 4
  FIGHT = 982, // § 5503(a)(1), M-3
  ASSAULT = 85, // § 2701(a)(1), M-2
  THEFT = 428, // § 3921(a), M-1
  EXCLUSION = 'Mandatory exclusion from Medicare and Medicaid for patient abuse',
  flat = t =>
    t
      .replace(/[\u200b\u2060]/g, '')
      .replace(/[\u00a0\s]+/g, ' ')
      .trim();
export default ({ test, open, tab, assert, close }) => {
  const said = async (p, s) => flat(await p.locator(s).first().innerText()),
    first = async (p, c, n = 0) => {
      await seed(p, c);
      await tab(p, 'Case');
      await p.locator('.line-main').nth(n).click();
      await p.waitForSelector('.detail');
    },
    answer = async (p, question, name) => {
      await unfold(p, 'facts', 'law', 'convicted'); // behind their rows since December 28, 2026
      await p.getByRole('radiogroup', { name: question }).getByRole('radio', { name, exact: true }).click();
      await p.waitForTimeout(200);
    },
    checked = (p, question) =>
      p.getByRole('radiogroup', { name: question }).locator('[aria-checked=true]').innerText().then(flat);
  test('Z03 a first promotion charge: compulsion or the relationship makes it a felony, and two answers of No take that away', async () => {
    const p = await open(),
      COMPEL = /compel someone to engage in or promote prostitution/,
      CARE = /spouse, child or ward, or someone the person was responsible for/,
      OTHER = /With compulsion, or a spouse, child, ward or someone in the person’s care/,
      /* Since the repair of December 27 [C07] the felony stands as one block with its own range, maximum and fine, and no longer inside the figures of the misdemeanor. 18 Pa.C.S. §§ 1103(3), 3027(c)(1)(i). */
      BLOCK =
        /Maximum 2 years Restrictive conditions .*? \(F-3, OGS 9\) 4 to 7 months, or probation with restrictive conditions \(RC\), if eligible No mandatory minimum found\. Maximum 7 years\. Fine up to \$15,000\./;
    await first(p, demo({ charges: [charge('a1', PROMOTE)], dates: { offense: '2026-12-23' } }));
    /* Nothing answered: the filed grade leads and the felony stands beside it. */
    let t = await said(p, '.detail');
    assert.match(t, /Standard range, unless a fact below applies 12 months of probation/);
    assert.match(t, OTHER);
    assert.match(t, BLOCK);
    await answer(p, COMPEL, 'Yes');
    t = await said(p, '.detail');
    assert.match(t, /4 to 7 months/);
    assert.match(t, /Maximum 7 years/);
    assert.match(t, /F-3 Gravity score 9 \(provisional\)/); // in the head of the charge since December 28, 2026
    assert.match(t, /The answers rule out a second-degree misdemeanor/);
    /* Kept, and the same after a reload. */
    await p.waitForTimeout(400);
    assert.equal((await kept(p)).charges[0].facts.compelled, 'yes');
    await p.reload();
    await p.waitForSelector('.detail');
    await unfold(p, 'facts', 'law');
    assert.equal(await checked(p, COMPEL), 'Yes');
    assert.match(await said(p, '.detail'), /Maximum 7 years/);
    /* One No leaves the other ground open. Two take the felony away. */
    await answer(p, COMPEL, 'No');
    assert.match(await said(p, '.detail'), BLOCK);
    await answer(p, CARE, 'No');
    t = await said(p, '.detail');
    assert.match(t, /12 months of probation/);
    assert.match(t, /Maximum 2 years(?!, or)/);
    assert.doesNotMatch(t, /Maximum 7 years/);
    assert.doesNotMatch(t, OTHER);
    /* The relationship alone brings it back, with no family points added for the same fact. */
    await answer(p, CARE, 'Yes');
    t = await said(p, '.detail');
    assert.match(t, /Maximum 7 years/);
    assert.match(t, /Gravity score 9 \(provisional\)/);
    await close(p);
  });
  test('Z01 the exclusion that one charge establishes stays on the case page, whatever the other charge says', async () => {
    const FOUND = { careLink: 'yes', earlierExclusions: 'more' };
    for (const link of [{}, { careLink: 'no' }, FOUND])
      for (const swap of [false, true]) {
        const p = await open(),
          two = [charge(swap ? 'a2' : 'a1', FIGHT, FOUND), charge(swap ? 'a1' : 'a2', ASSAULT, link)];
        await seed(p, demo({ profile: { elder: true }, charges: swap ? two.reverse() : two }));
        await tab(p, 'Case');
        const t = await said(p, '.case');
        assert.match(t, new RegExp('Health and elder care Applies ' + EXCLUSION), JSON.stringify([link, swap]));
        await close(p);
      }
  });
  test('Z05 the auctioneer’s filing answer changes the words of the card and not its label', async () => {
    const p = await open(),
      FILING = /certified record of the conviction filed with the Auctioneer Board/,
      WORDS = {
        'Not known': /Confirm whether the Board received a certified or exemplified copy\./,
        No: /No filing reported\. The § 26\(a\) record-filing condition remains open\./,
        Yes: /Filing reported\. Verify the record and date\./,
      };
    await first(
      p,
      demo({
        profile: { licensed: true, boards: ['auctioneers'] },
        charges: [charge('a1', THEFT, { licenseTerm: 'in' })],
      }),
    );
    for (const name of ['No', 'Yes', 'Not known']) {
      await answer(p, FILING, name);
      await p.locator('button.row', { hasText: 'Professional licenses' }).click();
      await p.waitForSelector('.sheet');
      const fold = p.locator('.sheet .fold', { hasText: 'Auctioneer' }).first();
      if ((await fold.getAttribute('aria-expanded')) === 'false') await fold.click();
      const t = await said(p, '.sheet');
      for (const [k, re] of Object.entries(WORDS)) assert.equal(re.test(t), k === name, `${name}: the words for ${k}`);
      assert.match(await said(p, '.sheet .rule:has-text("§ 26(a)")'), /Review/, name);
      await p.keyboard.press('Escape');
      await p.waitForSelector('.sheet', { state: 'detached' });
    }
    await close(p);
  });
};
