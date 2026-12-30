/* Days of an earlier DUI that cannot all be right: entered at once, by an edit, and in a case that was closed and opened again. And a day that is not on the calendar, typed into the form for an earlier conviction. */
import { demo, charge, seed, kept, DUI } from './kit.mjs';
export default ({ test, open, tab, close, assert, eng }) => {
  const flat = t => t.replace(/[\u200b\u2060]/g, '').replace(/[\u00a0\s]+/g, ' '),
    SAYS =
      'These days cannot all be right: the sentence on April 10, 2021 comes before the conviction on May 10, 2021. They count as not entered until they are corrected from the original document.',
    WHY = 'the sentence on April 10, 2021 comes before the conviction on May 10, 2021',
    earlier = o => ({
      id: 'd1',
      kind: 'dui',
      what: 'dui',
      state: 'pa',
      offense: '2021-01-10',
      accepted: '',
      completed: '',
      convicted: '2021-03-10',
      sentenced: '2021-04-10',
      lowest: 'no',
      commercial: 'no',
      seen: 'yes',
      ...o,
    }),
    start = async o => {
      const p = await open();
      await seed(
        p,
        demo({
          prs: '0',
          charges: [charge('a1', DUI)],
          dates: { offense: '2026-08-10', hearing: '', sentencing: '2026-09-30' },
          history: { violent: '', sexual: '', dui: 'some', older: '', list: [earlier(o)], notice: {}, ruling: {} },
        }),
      );
      await tab(p, 'Case');
      return p;
    },
    main = async p => flat(await p.locator('main').innerText()),
    form = async p => {
      await p.locator('[data-id=history]').first().click();
      await p.waitForSelector('.sheet input[type=date]');
      return p.locator('.sheet .ask-row', { hasText: 'Day of conviction' }).locator('input[type=date]');
    },
    save = async p => {
      await p.locator('.sheet .btn', { hasText: /^Save/ }).click();
      await p.waitForSelector('.sheet', { state: 'detached' });
      await p.waitForTimeout(500);
    };
  test('an edit that puts a sentence before its conviction takes the figures away, also after the case is opened again', async () => {
    const p = await start();
    assert.match(await main(p), /90 days/);
    const day = await form(p);
    await day.fill('2021-05-10');
    assert.ok(flat(await p.locator('.sheet').innerText()).includes(SAYS));
    await save(p);
    const held = async () => {
      const t = await main(p);
      assert.doesNotMatch(t, /90 days|3 to 6 months/);
      assert.ok(t.includes(WHY));
    };
    await held();
    assert.equal((await kept(p)).history.list[0].convicted, '2021-05-10', 'the entry stays as it was made');
    await p.reload();
    await p.waitForSelector('main');
    await tab(p, 'Case');
    await held();
    await (await form(p)).fill('2021-04-10');
    assert.doesNotMatch(flat(await p.locator('.sheet').innerText()), /cannot all be right/);
    await save(p);
    assert.match(await main(p), /90 days/);
    await close(p);
  });
  test('a day that does not exist is not dropped without a word in the form for an earlier conviction either', async () => {
    const p = await start({ convicted: '' }),
      box = await form(p),
      at = await box.boundingBox();
    await box.scrollIntoViewIfNeeded();
    const now = (await box.boundingBox()) || at;
    /* The left end is the month in the American order of the test browsers. */
    await p.mouse.click(now.x + 14, now.y + now.height / 2);
    await p.keyboard.type('02292021');
    if (!(await box.evaluate(e => e.validity.badInput))) {
      /* This build of WebKit has a plain field that takes such a day apart itself. The real Safari was not tested. */
      assert.equal(eng, 'webkit');
      return close(p);
    }
    await box.evaluate(e => e.blur());
    assert.match(flat(await p.locator('.sheet').innerText()), /What was typed is not a full day on the calendar/);
    await p.locator('.sheet .btn', { hasText: /^Save/ }).click();
    assert.equal(await p.locator('.sheet').count(), 1, 'the sheet stays');
    await box.fill('2021-02-28');
    await save(p);
    assert.equal((await kept(p)).history.list[0].convicted, '2021-02-28');
    await close(p);
  });
};
