/* “About the defendant” on the screen, as it was asked for on December 28, 2026: “Is the person a U.S. citizen?” with Yes, No and Unsure, and the explanations under the questions on guns and custody. What the answers mean for the rules is tested in tests/about.test.mjs. */
import { demo, charge, seed, kept, THEFT } from './kit.mjs';
export default ({ test, open, tab, close, assert }) => {
  /* WebKit ends the text of a row of buttons with a line break. */
  const flat = t =>
      t
        .replace(/[\u200b\u2060]/g, '')
        .replace(/[\u00a0\s]+/g, ' ')
        .trim(),
    said = async (p, s) => flat(await p.locator(s).first().innerText()),
    ask = (p, id, name) => p.locator(`.sheet [data-id=ask-${id}]`).getByRole('radio', { name, exact: true }),
    CITIZEN = '.sheet [data-id=ask-noncitizen]',
    start = async (profile = {}, size = 'phone', o) => {
      const p = await open(size, o);
      await seed(p, demo({ charges: [charge('a1', THEFT)], profile }));
      if (o?.big)
        await p.evaluate(n => document.documentElement.style.setProperty('font-size', n + '%', 'important'), o.big);
      await tab(p, 'Case');
      await about(p);
      return p;
    },
    about = async p => {
      await p.locator('[data-id=about]').first().click();
      await p.waitForSelector(CITIZEN);
    },
    save = async p => {
      await p.locator('.sheet .btn', { hasText: /^Save/ }).click();
      await p.waitForSelector('.sheet', { state: 'detached' });
      await p.waitForTimeout(400);
      return (await kept(p)).profile;
    },
    marked = async p =>
      p.locator(CITIZEN + ' [role=radio]').evaluateAll(l => l.map(e => e.getAttribute('aria-checked') === 'true'));

  test('citizenship is asked as a plain question: nothing chosen at first, then Yes, No or Unsure, and Clear takes it back', async () => {
    const p = await start();
    assert.match(await said(p, CITIZEN), /^Is the person a U\.S\. citizen\?/);
    assert.deepEqual(await p.locator(CITIZEN + ' [role=radio]').allInnerTexts(), ['Yes', 'No', 'Unsure']);
    assert.doesNotMatch(await said(p, '.sheet'), /not a u\.s\. citizen|or not sure/i);
    assert.deepEqual(await marked(p), [false, false, false]);
    assert.equal(await p.locator(CITIZEN).getByRole('button', { name: 'Clear answer' }).count(), 0);
    await ask(p, 'noncitizen', 'Unsure').click();
    assert.deepEqual(await marked(p), [false, false, true]);
    assert.match(await said(p, CITIZEN), /Unsure is treated like No: the immigration rules are shown/);
    await p.locator(CITIZEN).getByRole('button', { name: 'Clear answer' }).click();
    assert.deepEqual(await marked(p), [false, false, false]);
    assert.ok(await ask(p, 'noncitizen', 'Yes').evaluate(e => e === document.activeElement));
    assert.match(await said(p, '.sheet .sheet-acts'), /Save$/, 'a cleared answer is not counted');
    /* The arrow keys go through the three as in every other row. */
    await p.keyboard.press('ArrowRight');
    assert.deepEqual(await marked(p), [false, true, false]);
    assert.deepEqual(await save(p), { noncitizen: 'not a citizen' });
    await close(p);
  });
  test('No and Unsure bring Immigration to the top for this defendant, Yes does not, and each stays what it was', async () => {
    for (const [name, value, on] of [
      ['No', 'not a citizen', true],
      ['Unsure', 'unsure', true],
      ['Yes', false, false],
    ]) {
      const p = await start();
      await ask(p, 'noncitizen', name).click();
      assert.deepEqual(await save(p), { noncitizen: value });
      const mine = p.locator('section:has(> h2:text-is("For this defendant"))');
      assert.equal(await mine.getByText('Immigration', { exact: true }).count(), on ? 1 : 0, name);
      await p.reload();
      await tab(p, 'Case');
      await about(p);
      assert.equal(await ask(p, 'noncitizen', name).getAttribute('aria-checked'), 'true', name);
      await close(p);
    }
  });
  test('an answer from an earlier version is not turned into a No: the sheet says what it was and asks', async () => {
    const p = await start({ noncitizen: true });
    assert.deepEqual(await marked(p), [false, false, false]);
    assert.match(await said(p, CITIZEN), /earlier version with “Not a U\.S\. citizen, or not sure”.*still counts/);
    assert.deepEqual(await save(p), { noncitizen: true }, 'saving something else keeps it');
    await about(p);
    await ask(p, 'noncitizen', 'Unsure').click();
    assert.doesNotMatch(await said(p, CITIZEN), /earlier version/);
    assert.deepEqual(await save(p), { noncitizen: 'unsure' });
    await close(p);
  });
  test('the explanations stand once, under the question they belong to, and fit the smallest phone and double type', async () => {
    for (const [size, o] of [
      ['small', {}],
      ['phone', { big: 200 }],
    ]) {
      const p = await start({}, size, o);
      const before = await said(p, '.sheet');
      assert.doesNotMatch(before, /certified mail|fugitive|Abuse History/, 'nothing is explained before it matters');
      await ask(p, 'noncitizen', 'Unsure').click();
      await ask(p, 'gun', 'Yes').click();
      await ask(p, 'family', 'Yes').click();
      const t = await said(p, '.sheet'),
        times = s => t.split(s).length - 1;
      for (const s of [
        'Date the sheriff’s notice ending the license to carry was received',
        'Ask in private about each one:',
        'Each party in a custody case has to give a signed form',
        'Has the person already appeared in person in the custody case?',
        'Date of the next custody conference, hearing or trial',
      ])
        assert.equal(times(s), 1, s);
      assert.equal(await p.locator('.own-bans li').count(), 5);
      /* What this change added stays inside the sheet. */
      const out = await p.evaluate(() => {
        const edge = document.querySelector('.sheet .group.pad').getBoundingClientRect().right;
        return ['ask-noncitizen', 'facts-gun', 'facts-family']
          .flatMap(id => [...document.querySelectorAll(`.sheet [data-id=${id}] *`)])
          .filter(e => !e.closest('.sr') && e.getBoundingClientRect().right > edge)
          .map(e => e.textContent.slice(0, 40));
      });
      assert.deepEqual(out, [], size);
      await close(p);
    }
  });
};
