/* Repair item 10, E01: an erase or a Clear is called done only after the store of the window has been read again without the case. A browser can refuse to take an entry out, or say nothing and keep it. The store of each test is one that is told to misbehave, so this shows what the app does then, and not that any browser does it. */
import { demo, seed, AGG, charge } from './kit.mjs';
import { all, lift, refuse, rest, until, words, LABEL } from './windows.mjs';

const CASE = /DEMO ONLY|2702|Aggravated/,
  /* Clear takes out the case. The charges that were looked up and the search stay, as before. */
  CLEARED = /DEMO ONLY|\\"offense\\"/,
  DONE = /are erased|Erased\.|Case cleared|Deleted from this device/,
  OPEN = /This window may still contain the earlier case\. Erasure is not confirmed\. Do not share the device\./;

export default ({ test, open, tab, add, row, assert, close, shut, audit, SIZES }) => {
  const charges = p => p.locator('.case .line').count(),
    /* A case that nobody kept: it is in the store of its window alone. */
    alone = async p => {
      await add(p, '2702(a)(1)');
      await tab(p, 'Case');
      await p.fill(LABEL, 'DEMO ONLY');
      await until(p, () => /DEMO ONLY/.test(sessionStorage['colloquy2.current'] || ''));
      assert.equal(await charges(p), 1);
      assert.doesNotMatch(await p.evaluate(() => JSON.stringify({ ...localStorage })), CASE);
    },
    privacy = async p => {
      await tab(p, 'Guide');
      await row(p, 'Privacy').click();
    },
    press = p => p.locator('.sheet .btn.red').click(),
    erase = async p => {
      await privacy(p);
      await p.locator('.sheet .btn', { hasText: 'Erase saved data' }).click();
      await press(p);
    },
    /* Neither the removal nor a write reaches the entry. */
    stuck = async (p, silent) => {
      for (const what of ['removeItem', 'setItem'])
        await refuse(p, what, '^colloquy2\\.current$', { silent, at: 'sessionStorage' });
    },
    /* A window whose store cannot be opened at all from here on. */
    shutStore = p =>
      p.evaluate(() => {
        const at = 'sessionStorage' in window && Object.getOwnPropertyDescriptor(window, 'sessionStorage');
        window.__open = () =>
          at ? Object.defineProperty(window, 'sessionStorage', at) : void delete window.sessionStorage;
        Object.defineProperty(window, 'sessionStorage', {
          configurable: true,
          get() {
            throw new DOMException('The operation is insecure.', 'SecurityError');
          },
        });
      }),
    openStore = p => p.evaluate(() => void window.__open()),
    notice = p => words(p, '.case .notice.stop');

  for (const silent of [false, true])
    test(`E01 a window that ${
      silent ? 'keeps the case and says nothing' : 'refuses to let the case go'
    }: erasing is not called done, on the first try or the next, and a reload does not open the case`, async () => {
      const p = await open();
      await alone(p);
      await stuck(p, silent);
      await erase(p);
      await p.waitForSelector('[data-erased=no]');
      let t = await words(p, '.sheet');
      assert.match(t, OPEN);
      assert.doesNotMatch(t, DONE);
      assert.match(t, /The app does not open it any more\./);
      assert.match(t, /Downloads, shared copies and backups are separate\./);
      await shut(p);
      await tab(p, 'Case');
      assert.equal(await charges(p), 0);
      assert.match(await notice(p), OPEN);
      /* The second try looks again, and work that began since then stays. */
      await p.fill(LABEL, 'TEST NEW');
      await rest(400);
      await p.locator('.case .notice.stop .link', { hasText: 'Try again' }).click();
      await rest(600);
      assert.doesNotMatch(await words(p), DONE);
      assert.match(await notice(p), OPEN);
      assert.equal(await p.locator(LABEL).inputValue(), 'TEST NEW');
      assert.match(await p.evaluate(() => sessionStorage['colloquy2.current']), CASE);
      /* A reload ends what the test told the store to do. The old case is not opened, and it is taken out now. */
      await p.reload();
      await p.waitForSelector('.tabs');
      await tab(p, 'Case');
      assert.equal(await charges(p), 0);
      assert.doesNotMatch(await words(p), /DEMO ONLY/);
      await until(p, () => !/DEMO ONLY/.test(sessionStorage['colloquy2.current'] || ''));
      assert.doesNotMatch(await all(p), CASE);
      await p.waitForSelector('.case .notice.stop', { state: 'detached' });
      await close(p);
    });

  test('E01 once the window lets go, the second try says so, and the new work is still there after a reload', async () => {
    const p = await open();
    await alone(p);
    await stuck(p, false);
    await erase(p);
    await p.waitForSelector('[data-erased=no]');
    await shut(p);
    await tab(p, 'Case');
    await p.fill(LABEL, 'TEST NEW');
    await rest(400);
    await lift(p);
    await p.locator('.case .notice.stop .link', { hasText: 'Try again' }).click();
    await p.waitForSelector('.case .notice.stop', { state: 'detached' });
    await p.waitForFunction(() => /Erased\./.test(document.querySelector('.toast')?.innerText || ''));
    await rest(400);
    assert.doesNotMatch(await all(p), CASE);
    /* Nothing is left of the note that kept the old case shut. */
    assert.equal(await p.evaluate(() => 'colloquy.out' in localStorage || 'colloquy.out' in sessionStorage), false);
    await p.reload();
    await p.waitForSelector('.tabs');
    await tab(p, 'Case');
    assert.equal(await p.locator(LABEL).inputValue(), 'TEST NEW');
    await close(p);
  });

  test('E01 a window that only refuses the removal: the entry is written over, read again and gone', async () => {
    const p = await open();
    await alone(p);
    await refuse(p, 'removeItem', '^colloquy2\\.', { at: 'sessionStorage' });
    await erase(p);
    await p.waitForSelector('[data-erased=yes]');
    assert.doesNotMatch(await all(p), CASE);
    await p.reload();
    await p.waitForSelector('.tabs');
    await tab(p, 'Case');
    assert.equal(await charges(p), 0);
    await close(p);
  });

  test('E01 a store that cannot be read: nobody knows, so nothing is called erased, and the warning stays until it can', async () => {
    const p = await open();
    await alone(p);
    await shutStore(p);
    await erase(p);
    await p.waitForSelector('[data-erased=no]');
    const t = await words(p, '.sheet');
    assert.match(t, OPEN);
    assert.doesNotMatch(t, DONE);
    await press(p);
    await rest(500);
    assert.match(await words(p, '.sheet'), OPEN);
    await openStore(p);
    assert.match(await all(p), CASE);
    await press(p);
    await p.waitForSelector('[data-erased=yes]');
    assert.doesNotMatch(await all(p), CASE);
    await p.reload();
    await p.waitForSelector('.tabs');
    await tab(p, 'Case');
    assert.equal(await charges(p), 0);
    await close(p);
  });

  test('E01 one saved entry that cannot be read is named, and nothing is called erased until it can', async () => {
    const p = await open();
    await alone(p);
    await p.locator('[data-kept] .chip', { hasText: 'Keep' }).first().click();
    await until(p, () => /DEMO ONLY/.test(localStorage['colloquy2.cases'] || ''));
    /* The device neither shows this one entry nor lets it go, and it does not say so. All the others are ordinary. */
    await refuse(p, 'getItem', '^colloquy2\\.cases$');
    for (const what of ['removeItem', 'setItem']) await refuse(p, what, '^colloquy2\\.cases$', { silent: true });
    await erase(p);
    await p.waitForSelector('[data-erased=no]');
    const t = await words(p, '.sheet');
    assert.match(t, /Still on this device: the list of saved cases\./);
    assert.doesNotMatch(t, DONE);
    await lift(p);
    assert.match(await p.evaluate(() => localStorage['colloquy2.cases'] || ''), CASE);
    await press(p);
    await p.waitForSelector('[data-erased=yes]');
    assert.doesNotMatch(await all(p), CASE);
    await close(p);
  });

  for (const silent of [false, true])
    test(`E01 Clear in a window that ${
      silent ? 'keeps the case and says nothing' : 'refuses to let the case go'
    }: not called cleared, and a reload does not bring it back`, async () => {
      const p = await open();
      await alone(p);
      await stuck(p, silent);
      await p.locator('[data-kept] .chip', { hasText: 'Clear' }).click();
      await p.waitForSelector('.case .notice.stop');
      assert.equal(await charges(p), 0);
      assert.match(await notice(p), OPEN);
      assert.doesNotMatch(await words(p), DONE);
      await p.reload();
      await p.waitForSelector('.tabs');
      await tab(p, 'Case');
      assert.equal(await charges(p), 0);
      await until(p, () => !/DEMO ONLY/.test(sessionStorage['colloquy2.current'] || ''));
      assert.doesNotMatch(await all(p), CLEARED);
      await close(p);
    });

  test('E01 Clear on a kept case that the device does not let go: not called deleted', async () => {
    const p = await open();
    await seed(p, demo({ charges: [charge('a1', AGG)] }));
    await tab(p, 'Case');
    await p.fill(LABEL, 'DEMO ONLY 2');
    await until(p, () => /DEMO ONLY 2/.test(localStorage['colloquy2.current'] || ''));
    for (const what of ['removeItem', 'setItem']) await refuse(p, what, '^colloquy2\\.(cases|current)$');
    await p.locator('[data-kept] .chip', { hasText: 'Clear' }).click();
    await p.locator('[data-kept] .chip', { hasText: 'Delete' }).click();
    await rest(700);
    assert.match(await p.evaluate(() => JSON.stringify({ ...localStorage })), CASE);
    assert.doesNotMatch(await words(p), DONE);
    assert.match(await words(p, '.case .notice.stop'), /did not take the last change/);
    await lift(p);
    await p.locator('.case .notice.stop .link', { hasText: 'Try again' }).click();
    await until(p, () => !/DEMO ONLY/.test(JSON.stringify({ ...localStorage })));
    assert.doesNotMatch(await all(p), CLEARED);
    await close(p);
  });

  test('E01 the ordinary Clear still says so, Undo brings the case back, and it is there after a reload', async () => {
    const p = await open();
    await alone(p);
    const clear = () => p.locator('[data-kept] .chip', { hasText: 'Clear' }).click();
    await clear();
    await p.waitForFunction(() => /Case cleared/.test(document.querySelector('.toast')?.innerText || ''));
    assert.doesNotMatch(await all(p), CLEARED);
    await p.locator('.toast button', { hasText: 'Undo' }).click();
    assert.equal(await charges(p), 1);
    await rest(500);
    await p.reload();
    await p.waitForSelector('.tabs');
    await tab(p, 'Case');
    assert.equal(await charges(p), 1);
    assert.equal(await p.locator('.case .notice.stop').count(), 0);
    /* The same where the window refused the first time: Undo takes the block off again. */
    await stuck(p, false);
    await clear();
    await p.waitForSelector('.case .notice.stop');
    await lift(p);
    await p.locator('.toast button', { hasText: 'Undo' }).click();
    assert.equal(await charges(p), 1);
    await rest(500);
    assert.equal(await p.locator('.case .notice.stop').count(), 0);
    await p.reload();
    await p.waitForSelector('.tabs');
    await tab(p, 'Case');
    assert.equal(await charges(p), 1);
    await close(p);
  });

  test('E01 a case that is set aside in the window goes too, and one that nobody cleared stays', async () => {
    const p = await open();
    await alone(p);
    await p.getByLabel('New case').click();
    await p.fill(LABEL, 'TEST TWO');
    await rest(400);
    /* The list of what was set aside refuses, and the case on the screen is cleared: the other one is not touched and not called old. */
    await refuse(p, 'removeItem', '^colloquy2\\.current$', { at: 'sessionStorage' });
    await refuse(p, 'setItem', '^colloquy2\\.current$', { at: 'sessionStorage' });
    await p.locator('[data-kept] .chip', { hasText: 'Clear' }).click();
    await p.waitForSelector('.case .notice.stop');
    await p.reload();
    await p.waitForSelector('.tabs');
    await tab(p, 'Case');
    assert.doesNotMatch(await words(p), /TEST TWO/);
    await p.getByLabel('Saved cases').click();
    await p.waitForSelector('.sheet');
    assert.match(await words(p, '.sheet'), /DEMO ONLY/);
    assert.doesNotMatch(await words(p, '.sheet'), /TEST TWO/);
    await close(p);
  });

  for (const [size, scheme, big] of SIZES)
    test(`E01 the warning stands on the screen as a whole: ${size}, ${scheme}${
      big ? ', text at ' + big + '%' : ''
    }`, async () => {
      const p = await open(size, { scheme, big }),
        bad = [],
        measure = async name => {
          await rest(80);
          (await p.evaluate(`(${audit})(${big || 100})`)).forEach(x => bad.push(name + ': ' + x));
        };
      await alone(p);
      await stuck(p, false);
      await erase(p);
      await p.waitForSelector('[data-erased=no]');
      await measure('the sheet');
      await shut(p);
      await tab(p, 'Case');
      await measure('Case');
      assert.deepEqual(bad, []);
      await close(p);
    });
};
