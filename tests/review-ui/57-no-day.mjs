/* A day that is not on the calendar, typed into a date field. The browser hands over an empty value for it, so the field would count as left blank without a word. */
import { demo, charge, seed, kept, THEFT } from './kit.mjs';
export default ({ test, open, tab, close, assert, eng }) => {
  const SAID = 'What was typed is not a full day on the calendar, so no day is entered. Check the original document.',
    flat = t => t.replace(/[\u200b\u2060]/g, '').replace(/[\u00a0\s]+/g, ' '),
    type = async (p, keys) => {
      const box = p.locator('.sheet input[type=date]').first(),
        at = await box.boundingBox();
      /* The left end is the month in the American order of the test browsers. */
      await p.mouse.click(at.x + 14, at.y + at.height / 2);
      await p.keyboard.type(keys);
      return box;
    },
    start = async () => {
      const p = await open();
      await seed(p, demo({ charges: [charge('a1', THEFT)], dates: { offense: '', hearing: '', sentencing: '' } }));
      await tab(p, 'Case');
      await p.locator('[data-id=history]').first().click();
      await p.waitForSelector('.sheet input[type=date]');
      return p;
    };
  test('an impossible day is not dropped without a word, and Save waits for it', async () => {
    const p = await start(),
      box = await type(p, '02302026');
    if (!(await box.evaluate(e => e.validity.badInput))) {
      /* This build of WebKit has a plain field that takes such a day apart itself. The real Safari was not tested. */
      assert.equal(eng, 'webkit');
      await close(p);
      return;
    }
    assert.equal(await box.inputValue(), '');
    await box.evaluate(e => e.blur());
    const sheet = async () => flat(await p.locator('.sheet').innerText());
    assert.ok((await sheet()).includes(SAID));
    await p.locator('.sheet .btn', { hasText: /^Save/ }).click();
    assert.equal(await p.locator('.sheet').count(), 1, 'the sheet stays');
    assert.equal(await box.evaluate(e => e === document.activeElement), true, 'at the field that needs a day');
    await box.fill('2026-02-28');
    assert.ok(!(await sheet()).includes(SAID));
    await p.locator('.sheet .btn', { hasText: /^Save/ }).click();
    await p.waitForSelector('.sheet', { state: 'detached' });
    await p.waitForTimeout(400);
    assert.equal((await kept(p)).dates.offense, '2026-02-28');
    await close(p);
  });
};
