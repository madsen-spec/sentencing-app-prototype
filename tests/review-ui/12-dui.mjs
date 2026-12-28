/* Items 7 and 12 [D04, K1.4]. An earlier DUI matter is entered once for the case, with its own dates, and the alcohol level on the charge. Nothing is kept before Save, and a blank stays a blank. */
import { demo, charge, seed, kept, unfold, DUI, THEFT } from './kit.mjs';
export default ({ test, open, tab, assert, close }) => {
  const flat = t => t.replace(/[\u200b\u2060]/g, '').replace(/[\u00a0\s]+/g, ' ');
  const start = async o => {
    const p = await open();
    await seed(
      p,
      demo({ prs: '0', charges: [charge('a1', DUI), charge('a2', THEFT)], dates: { offense: '2026-08-12' }, ...o }),
    );
    await tab(p, 'Case');
    return p;
  };
  const sheet = async p => {
    await p.locator('[data-id="history"]').click();
    await p.waitForSelector('.sheet');
    return p.locator('.sheet');
  };
  test('D04 a conviction under § 3802(h)(1), entered with its dates, puts the higher result first and is kept', async () => {
    const p = await start();
    assert.match(flat(await p.locator('main').innerText()), /With an earlier § 3802\(h\)\(1\) conviction \(charge 1/);
    let s = await sheet(p);
    await s
      .getByRole('radiogroup', { name: /Any earlier DUI conviction/ })
      .getByRole('radio', { name: 'Yes', exact: true })
      .click();
    const box = s.locator('.group', { hasText: 'Earlier matter 1' }),
      day = (label, v) => box.locator('label', { hasText: label }).locator('input').fill(v);
    await box.getByLabel('What was it?').selectOption('h1');
    await day('Day of that offense', '2026-01-05');
    await day('Day the diversion program before it ended', '2021-06-15');
    await day('Day of conviction', '2026-04-14');
    await day('Day of sentence', '2026-04-14');
    await box
      .getByRole('radiogroup', { name: /Has someone seen the record/ })
      .getByRole('radio', { name: 'Yes', exact: true })
      .click();
    await s.getByRole('button', { name: 'Save' }).click();
    await p.waitForSelector('.sheet', { state: 'detached' });
    const said = flat(await p.locator('main').innerText());
    assert.match(said, /as entered \(charge 1, §§ 3803, 3804\) 14 years/);
    assert.ok(said.indexOf('14 years') < said.indexOf('Ordinary maximum'), 'the result that fits is read first');
    assert.match(flat(await p.locator('[data-id="history"]').innerText()), /1 entered\. 1 counts as a prior offense/);
    await p.waitForTimeout(400);
    const { list } = (await kept(p)).history;
    assert.deepEqual(
      list.map(x => [x.kind, x.what, x.offense, x.completed, x.convicted, x.sentenced, x.seen, x.commercial]),
      [['dui', 'h1', '2026-01-05', '2021-06-15', '2026-04-14', '2026-04-14', 'yes', '']],
    );
    await close(p);
  });
  test('D04 an ARD asks for its own two days, and stays apart from a conviction', async () => {
    const p = await start(),
      s = await sheet(p);
    await s
      .getByRole('radiogroup', { name: /Any earlier DUI conviction/ })
      .getByRole('radio', { name: 'Yes', exact: true })
      .click();
    const box = s.locator('.group', { hasText: 'Earlier matter 1' });
    await box.getByLabel('What was it?').selectOption('completed');
    const asked = flat(await box.innerText());
    assert.match(asked, /Day ARD was accepted/);
    assert.match(asked, /Day ARD was completed/);
    assert.doesNotMatch(asked, /Day of conviction|Day of sentence/);
    await close(p);
  });
  test('K1.4 an alcohol level is typed as the laboratory writes it, and a later sample leaves the question open', async () => {
    const p = await start();
    await p.locator('.line-main').first().click();
    await p.waitForSelector('.detail');
    await unfold(p, 'law');
    const facts = p.locator('.law-facts');
    await facts.getByLabel('Alcohol level').fill('.159');
    await facts
      .getByRole('radiogroup', { name: /Is that the level at the time/ })
      .getByRole('radio', { name: 'Later sample' })
      .click();
    await p.waitForTimeout(400);
    const { facts: f } = (await kept(p)).charges[0];
    assert.deepEqual([f.bac, f.bacAt, f.evaluation || ''], ['.159', 'later', '']);
    await close(p);
  });
  test('D04 on a small phone the sheet and its fields stay inside the screen', async () => {
    const p = await start({
        history: { dui: 'some', list: [{ id: 'd1', kind: 'dui', what: 'unsure', state: '' }] },
      }),
      s = await sheet(p);
    await p.setViewportSize({ width: 320, height: 568 });
    await p.waitForTimeout(200);
    const out = await s.evaluate(el =>
      [...el.querySelectorAll('select, input, button, b, small')]
        .map(x => [x.tagName, x.getBoundingClientRect()])
        .filter(([, r]) => r.width && (r.left < 0 || r.right > innerWidth + 1))
        .map(([t, r]) => t + ' ' + Math.round(r.left) + ' to ' + Math.round(r.right)),
    );
    assert.deepEqual(out, []);
    await close(p);
  });
};
