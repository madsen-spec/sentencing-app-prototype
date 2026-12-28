/* Item 9 [D01, D02, U04]. A finding that changes the gravity score is a question on the charge, near the figure it changes. Until it has an answer, both results are on every screen. */
import { demo, charge, seed, kept, unfold } from './kit.mjs';
const BURGLARY = 397, // § 3502(a)(4), F-2, OGS 8
  THREAT = 2295, // § 2706(a)(1), M-1, OGS 7
  IMAGES = 1210, // § 6312(c), OGS 16
  AGG = 98; // § 2702(a)(1), F-1, OGS 18
export default ({ test, open, tab, court, close, assert }) => {
  const flat = t => t.replace(/[\u200b\u2060]/g, '').replace(/[\u00a0\s]+/g, ' '),
    said = async (p, s) => flat(await p.locator(s).first().innerText()),
    /* The printed matrix at a prior record score of 0: 8 is 1 to 4 months, 9 is 3 to 6, 7 is 24 months of probation. */
    one = (id, facts = {}, day = '2026-03-01', more = {}) =>
      demo({
        prs: '0',
        charges: [charge('c1', id, facts)],
        dates: { offense: day, sentencing: '', hearing: '' },
        ...more,
      }),
    detail = async (p, c) => {
      await seed(p, c);
      await tab(p, 'Case');
      await p.locator('.line-main').first().click();
      await p.waitForSelector('.detail');
      /* The questions stand behind a row of their own since December 28, 2026. What is still open is named beside the range. */
      await unfold(p, 'facts', 'law');
    },
    answer = (p, q, words) => p.locator('.score-facts').getByLabel(q, { exact: false }).selectOption({ label: words }),
    score = p => said(p, '.score-facts .live'),
    others = async p => (await p.locator('.detail .hero').first().innerText().then(flat)).match(/\(OGS \d+\)/g) || [];

  test('D01 the question about an animal stands with the facts that change the score, and the answer moves the figure', async () => {
    for (const size of ['phone', 'ipad']) {
      const p = await open(size);
      await detail(p, one(BURGLARY));
      /* not known: both results, close together at the top of the charge */
      assert.match(await said(p, '.big strong'), /^1–4$/, size);
      assert.deepEqual(await others(p), ['(OGS 9)'], size);
      assert.match(await said(p, '.detail .hero'), /With harm to a domestic animal \(OGS 9\) 3 to 6 months/);
      const first = p.locator('.score-facts .group > :not(.live)').first();
      assert.match(
        flat(await first.innerText()),
        /^Was a domestic animal harmed or killed in the course of the burglary\?/,
        size + ': the question comes first',
      );
      assert.match(flat(await first.innerText()), /18 Pa\.C\.S\. § 3502\(d\.1\)/);
      /* only alleged is not a finding */
      await answer(p, 'Was a domestic animal', 'Only alleged');
      assert.match(await said(p, '.big strong'), /^1–4$/);
      assert.deepEqual(await others(p), ['(OGS 9)']);
      /* yes: one result, one step with its name, and who decides */
      await answer(p, 'Was a domestic animal', 'Yes, found by the court');
      assert.match(await score(p), /Score 9: 3 to 6 months/, size);
      assert.match(await said(p, '.big strong'), /^3–6$/);
      assert.deepEqual(await others(p), []);
      assert.match(await said(p, '.detail .hero'), /Domestic animal harmed or killed, \+1/);
      assert.match(
        await said(p, '.detail .hero'),
        /as the court found\. The court decides that at sentencing, by a preponderance of the evidence/,
      );
      /* no: the ordinary result alone */
      await answer(p, 'Was a domestic animal', 'No');
      assert.match(await score(p), /Score 8: 1 to 4 months/);
      assert.deepEqual(await others(p), []);
      await p.waitForTimeout(400);
      assert.equal((await kept(p)).charges[0].facts.animal, 'no');
      /* the answer stays after the app is opened again */
      await p.reload();
      await p.waitForSelector('.tabs');
      await tab(p, 'Case');
      assert.doesNotMatch(await said(p, '.case'), /3 to 6 months/);
      await close(p);
    }
  });
  test('D01 the case, court view and the list of facts there show both results while the question is open', async () => {
    const p = await open();
    await seed(p, one(BURGLARY));
    await tab(p, 'Case');
    const c = await said(p, '.case');
    assert.match(c, /1 to 4 months/);
    assert.match(c, /With harm to a domestic animal \(§ 3502\(d\.1\)\) 3 to 6 months/);
    await court(p);
    const t = await said(p, '.court .page:not([inert])');
    assert.match(t, /With harm to a domestic animal \(OGS 9\) 3 to 6 months/);
    assert.match(t, /Harm to a domestic animal Not known/);
    assert.match(t, /Not answered: deadly weapon\. The figures here are without it\./);
    assert.equal(
      await p.locator('.court .page:not([inert]) select, .court .page:not([inert]) [role=radio]').count(),
      0,
      'court view asks and does not change',
    );
    await close(p);
  });
  test('D02 U04 the target of a threat and the people diverted from the building are two questions, and the target counts from December 21, 2026', async () => {
    const p = await open(),
      TARGET = 'Was the threat against a school entity',
      diverted = word =>
        p
          .locator('.detail')
          .getByRole('radiogroup', { name: /^Did the threat divert people/ })
          .getByRole('radio', { name: word, exact: true });
    await detail(p, one(THREAT, {}, '2026-12-21'));
    assert.match(await said(p, '.detail .hero'), /24 months/);
    assert.match(await said(p, '.detail .hero'), /With a threat against a school or college \(OGS 8\) 1 to 4 months/);
    assert.match(await said(p, '.detail .hero'), /With people diverted from the building \(F-3, OGS 8\) 1 to 4 months/);
    /* the grade is settled by one answer, and the point stays open */
    await diverted('No').click();
    assert.doesNotMatch(await said(p, '.detail .hero'), /With people diverted/);
    assert.match(await said(p, '.detail .hero'), /With a threat against a school or college/);
    await answer(p, TARGET, 'Yes, admitted');
    assert.match(await score(p), /Score 8: 1 to 4 months/);
    assert.match(await said(p, '.detail .hero'), /Threat against a school or college \(provisional\), \+1/);
    await answer(p, TARGET, 'No');
    assert.match(await score(p), /Score 7: 24 months/);
    await close(p);
    /* the day before, nothing is asked about the target and nothing is added */
    const q = await open();
    await detail(q, one(THREAT, { schoolTarget: 'found', diverted: 'no' }, '2026-12-20'));
    assert.match(await score(q), /Score 7: 24 months/);
    assert.equal(await q.locator('.score-facts').getByLabel(TARGET, { exact: false }).count(), 0);
    await close(q);
  });
  test('a weapon, a gang and a household member start as not answered, and an allegation adds nothing', async () => {
    const p = await open(),
      weapon = name => p.locator('.weapon').getByRole('radio', { name });
    await detail(p, one(AGG));
    assert.equal(await weapon(/^Not answered/).getAttribute('aria-checked'), 'true');
    assert.match(
      await said(p, '.open-line'), // right under the range since December 28, 2026, with the way to the questions
      /^Not answered: deadly weapon, family or household member, criminal gang\. The figures here are without them\. Answer$/,
    );
    await weapon(/^No\b/).click();
    assert.doesNotMatch(await said(p, '.open-line'), /deadly weapon/);
    assert.match(await score(p), /Score 18:/);
    assert.equal(await p.locator('.how-known').count(), 0);
    /* the basis is asked once there is something to know it by */
    await weapon(/^Used/).click();
    assert.match(await score(p), /Score 21:/);
    const basis = p.locator('.how-known select');
    await basis.selectOption({ label: 'Only alleged' });
    assert.match(await score(p), /Score 18:/);
    assert.match(await said(p, '.open-line'), /Entered but not counted: deadly weapon \(only alleged\)\./);
    await basis.selectOption({ label: 'Found by the court' });
    assert.match(await score(p), /Score 21:/);
    const home = p.locator('.score-facts').getByLabel('Family or household member', { exact: false }),
      gang = p.locator('.score-facts').getByLabel('Criminal gang', { exact: false });
    await home.selectOption({ label: 'Yes, agreed by the parties' });
    assert.match(await score(p), /Score 23:/);
    await home.selectOption({ label: 'Not answered' });
    await gang.selectOption({ label: 'No' });
    assert.match(await score(p), /Score 21:/);
    assert.match(
      await said(p, '.open-line'),
      /^Not answered: family or household member\. The figures here are without it\. Answer$/,
    );
    await p.waitForTimeout(400);
    const f = (await kept(p)).charges[0].facts;
    assert.deepEqual([f.dw, f.dwBasis, f.dv, f.gang], ['used', 'found', false, 'no']);
    await close(p);
  });
  test('the number of images: pictures and videos are entered, and a blank is not a zero', async () => {
    const p = await open(),
      n = words => p.locator('.numbers label', { hasText: words }).locator('input');
    /* § 6312(c), OGS 16. 204 Pa. Code § 303a.3(b)(6)(x)(B): 51 to 200 is +1, 201 to 500 is +2, more than 500 is +3; a video is 50 images. */
    await detail(p, one(IMAGES, { nature: 'no', childKnown: 'no', prepubescent: 'no' }));
    assert.deepEqual(await others(p), ['(OGS 17)', '(OGS 18)', '(OGS 19)']);
    await n('Pictures').fill('30');
    await n('Pictures').press('Tab');
    assert.deepEqual(await others(p), ['(OGS 17)', '(OGS 18)', '(OGS 19)'], 'the videos are not known yet');
    await n('Videos').fill('1');
    await n('Videos').press('Tab');
    assert.deepEqual(await others(p), ['(OGS 17)']); // 80 images
    await answer(p, 'Were there more than 50 images', 'Yes, found by the court');
    assert.match(await score(p), /Score 17:/);
    await n('Videos').fill('0');
    await n('Videos').press('Tab');
    assert.match(await score(p), /Score 16:/);
    assert.deepEqual(await others(p), []);
    /* what is no number is not taken */
    await n('Pictures').fill('many');
    await n('Pictures').press('Tab');
    assert.equal(await n('Pictures').inputValue(), '30');
    await close(p);
  });
  test('the questions fit every window, also in larger type', async () => {
    const bad = [];
    for (const big of [100, 165, 200]) {
      const p = await open('phone', { big });
      for (const [id, f] of [
        [BURGLARY, { dw: 'used' }],
        [IMAGES, {}],
        [218, {}],
        [346, { dw: 'possessed' }],
      ]) {
        await detail(p, one(id, f));
        for (const [width, height] of [
          [320, 568],
          [390, 844],
          [844, 390],
          [820, 1180],
          [1194, 834],
        ]) {
          await p.setViewportSize({ width: width - 1, height });
          await p.setViewportSize({ width, height });
          await p.waitForTimeout(120);
          (
            await p.evaluate(() => {
              const box = document.querySelector('.score-facts'),
                all = [...box.querySelectorAll('b, small, select, input, button, label, p, .live')].filter(
                  e => e.offsetParent,
                ),
                r = box.getBoundingClientRect();
              return [
                ...all
                  .filter(e => e.getBoundingClientRect().right > r.right + 1)
                  .map(e => 'runs out: ' + (e.innerText || e.tagName).slice(0, 40)),
                ...all
                  .filter(
                    e =>
                      e.scrollWidth > e.clientWidth + 1 &&
                      (e.tagName === 'BUTTON' || getComputedStyle(e).overflowX !== 'visible') &&
                      e.clientWidth,
                  )
                  .map(e => 'is cut: ' + (e.innerText || e.tagName).slice(0, 40)),
              ];
            })
          ).forEach(x => bad.push(`line ${id}, ${width} wide, ${big}%: ${x}`));
        }
        await p.setViewportSize({ width: 390, height: 844 });
      }
      await close(p);
    }
    assert.deepEqual([...new Set(bad)].slice(0, 12), []);
  });
};
