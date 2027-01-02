/* Item 1 of the repair list of December 26, 2026 [D01, R09]. A saved ruling stays in sight whatever is answered above it, the form says what does not fit, and nothing is cleared without being asked. */
import { AGG, DUI, RETAIL, charge, demo, discard, seed, kept } from './kit.mjs';
import { LABEL, until } from './windows.mjs';
const LISTED = 266, // § 3124.2(a.1), F-3
  OTHER = 202; // § 2904(a) where the person is a parent or guardian: not a listed offense
export default ({ test, open, tab, url, assert, close }) => {
  const flat = t => t.replace(/[\u200b\u2060]/g, '').replace(/[\u00a0\s]+/g, ' '),
    main = async p => flat(await p.locator('main').innerText()),
    sheet = async p => {
      await p.locator('[data-id="history"]').click();
      await p.waitForSelector('.sheet');
      return p.locator('.sheet');
    },
    save = async (p, s) => {
      await s.getByRole('button', { name: 'Save' }).click();
      await p.waitForSelector('.sheet', { state: 'detached' });
    },
    asked = s => s.getByRole('radiogroup', { name: /Any earlier conviction for an offense listed/ }),
    ruling = s => s.getByLabel('What has the court ruled?'),
    /* The case is written a quarter of a second after the last change. */
    reload = async p => {
      await p.waitForTimeout(400);
      await p.reload();
      await p.waitForSelector('.tabs');
      await tab(p, 'Case');
    },
    start = async (o = {}, size) => {
      const p = await open(size);
      await seed(p, demo({ prs: '0', charges: [charge('a1', LISTED)], dates: { offense: '2026-10-03' }, ...o }));
      await tab(p, 'Case');
      return p;
    };
  const LIFE = /Life imprisonment|Maximum[^.]{0,60}\bLife\b|as the court ruled|50 years|25 years/;
  test('D01 a ruling, then No, Save and a reload: the ruling is still in the form, and no life sentence is shown', async () => {
    const p = await start();
    let s = await sheet(p);
    await ruling(s).selectOption('two');
    await save(p, s);
    assert.match(await main(p), /Life/, 'a ruling nobody contradicts settles the result');
    s = await sheet(p);
    await asked(s).getByRole('radio', { name: 'No', exact: true }).click();
    /* The form says so before anything is saved, and the ruling is where it was. */
    assert.match(
      flat(await s.locator('.notice.stop').innerText()),
      /do not fit.*two or more earlier convictions.*Nothing was removed/,
    );
    assert.equal(await ruling(s).inputValue(), 'two');
    await save(p, s);
    await reload(p);
    let said = await main(p);
    assert.doesNotMatch(said, LIFE);
    assert.match(said, /Conflicting history/);
    assert.match(said, /Repeat-offender result \(§ 9718\.2\) Held back until the conflict is resolved/);
    assert.match(said, /Ordinary maximum 7 years/);
    assert.equal((await kept(p)).history.ruling.sexual, 'two', 'the ruling was cleared without a word');
    /* The charge page and Court view say the same. */
    await p.locator('.line-main').first().click();
    await p.waitForSelector('.detail');
    said = flat(await p.locator('.detail').innerText());
    assert.match(said, /Conflicting history/);
    assert.match(said, /Held back until a conflict is resolved/);
    assert.doesNotMatch(said, /Life imprisonment|as the court ruled|50 years/);
    /* The notice leads to the form that settles it. */
    await p.locator('.detail .notice.stop').getByRole('button', { name: 'Review earlier convictions' }).click();
    s = p.locator('.sheet');
    await ruling(s).selectOption('none');
    assert.equal(await s.locator('.notice.stop').count(), 0);
    await save(p, s);
    said = flat(await p.locator('.detail').innerText());
    assert.doesNotMatch(said, /Conflicting history|[Hh]eld back/);
    assert.match(said, /Mandatory minimum None found/);
    assert.match(said, /Maximum 7 years/);
    await close(p);
  });
  test('D01 taking the ruling back, or answering Yes, ends the conflict too, and Cancel changes nothing', async () => {
    const history = {
      violent: '',
      sexual: 'none',
      dui: '',
      older: '',
      list: [],
      notice: {},
      ruling: { sexual: 'two' },
    };
    for (const [how, after] of [
      ['ruling', /Maximum 7 years/],
      ['unknown', /Life/],
    ]) {
      const p = await start({ history });
      assert.match(await main(p), /Conflicting history/);
      let s = await sheet(p);
      if (how === 'ruling') await ruling(s).selectOption('');
      else await asked(s).getByRole('radio', { name: 'Not known', exact: true }).click();
      await s.getByRole('button', { name: 'Cancel', exact: true }).first().click();
      await discard(p); // it asks first since December 30, 2026
      assert.match(await main(p), /Conflicting history/, 'Cancel kept a change');
      s = await sheet(p);
      if (how === 'ruling') await ruling(s).selectOption('');
      else await asked(s).getByRole('radio', { name: 'Not known', exact: true }).click();
      await save(p, s);
      const said = await main(p);
      assert.doesNotMatch(said, /Conflicting history|[Hh]eld back/, how);
      assert.match(said, after, how);
      await close(p);
    }
  });
  test('R09 with two listed counts the form asks which one the ruling covers, and only that one gets the result', async () => {
    const list = [
        {
          id: 'p',
          kind: 'sexual',
          how: 'conviction',
          listed: 'yes',
          offense: '2024-06-01',
          convicted: '2025-02-11',
          sentenced: '2025-03-20',
          confined: 'no',
          released: '',
          strike: '',
          event: 'A',
          admitted: '',
        },
      ],
      p = await start({
        charges: [charge('a1', LISTED, { offenseDate: '2024-01-31' }), charge('a2', LISTED)],
        history: { violent: '', sexual: 'some', dui: '', older: '', list, notice: {}, ruling: {} },
      });
    let s = await sheet(p);
    assert.equal(await s.getByRole('group', { name: 'Which charges does the ruling cover?' }).count(), 0);
    await ruling(s).selectOption('one');
    const which = s.getByRole('group', { name: 'Which charges does the ruling cover?' });
    assert.equal(await which.getByRole('switch').count(), 2);
    assert.equal(
      await which.getByRole('switch', { checked: true }).count(),
      0,
      'a count was marked without being asked',
    );
    await which.getByRole('switch').nth(1).check();
    await save(p, s);
    await reload(p);
    const said = await main(p);
    assert.match(said, /With one earlier listed sexual offense, as the court ruled \(charge 2, § 9718\.2\)/);
    assert.match(said, /57 years/);
    assert.doesNotMatch(said, /100 years|as the court ruled \(charges 1 and 2/);
    assert.deepEqual((await kept(p)).history.covers.sexual, ['a2']);
    /* Marked on the count whose offense came before the conviction, it does not fit there. */
    s = await sheet(p);
    const again = s.getByRole('group', { name: 'Which charges does the ruling cover?' });
    await again.getByRole('switch').nth(1).uncheck();
    await again.getByRole('switch').nth(0).check();
    assert.match(flat(await s.locator('.notice.stop').innerText()), /do not allow that many.*charge 1/);
    await close(p);
  });

  /* ---- two windows of one case ---- */
  const pair = async (o, day) => {
      const a = await open('phone', { day });
      await seed(a, demo({ charges: [charge('a1', AGG), charge('a2', DUI), charge('a3', RETAIL)], ...o }));
      const b = await a.context().newPage();
      b.setDefaultTimeout(9000);
      await b.goto(url);
      await b.waitForSelector('.tabs');
      await tab(a, 'Case');
      await tab(b, 'Case');
      return [a, b];
    },
    GONE = () => /^A charge was removed in another window\.$/.test(document.querySelector('.toast')?.innerText.trim());
  test('two windows: where two entries wait for a choice, the one made here has the time when it was saved', async () => {
    const [a, b] = await pair({ updated: new Date('2026-12-30T15:12').getTime() }, '2026-12-31'),
      at = t => a.clock.setFixedTime(new Date('2026-12-31T' + t)),
      day = (p, t) => p.locator('.sheet input[type=date]').first().fill(t),
      press = p => p.locator('.sheet').getByRole('button', { name: 'Save' }).click();
    /* B has saved the case before, and its sheet stands open with an entry while A saves. */
    await b.locator(LABEL).fill('DEMO B');
    await until(a, l => document.querySelector(l).value === 'DEMO B', LABEL);
    await sheet(b);
    await day(b, '2026-03-02');
    await at('19:31');
    await sheet(a);
    await day(a, '2026-03-01');
    await press(a);
    await until(b, () => JSON.parse(localStorage['colloquy2.current']).dates?.offense === '2026-03-01');
    await b.waitForTimeout(300);
    await at('19:45');
    await press(b);
    await b.waitForSelector('.sheet .picks');
    const said = flat(await b.locator('.sheet').innerText());
    assert.match(said, /March 1, 2026 Another window, 7:31:00 PM/);
    assert.match(said, /March 2, 2026 This window, 7:45:00 PM/);
    await b.close();
    await close(a);
  });
  test('two windows: an offer that the other one removes or replaces takes its rows with it, and this is said', async () => {
    const three = () => [charge('a1', AGG), charge('a2', DUI), charge('a3', RETAIL)],
      [a, b] = await pair({ charges: three(), offer: three().map(c => ({ ...c, uid: 'b' + c.uid })), side: 'offer' }),
      word = t => a.waitForFunction(t => document.querySelector('.toast')?.innerText.trim() === t, t),
      remove = async () => {
        await b.locator('.case button.row', { hasText: 'What the offer changes' }).click();
        await b.locator('.sheet button', { hasText: 'Remove the offer' }).click();
        await b.waitForSelector('.sheet', { state: 'detached' });
      },
      again = () => b.locator('.case button', { hasText: 'Compare with an offer' }).first().click();
    await a.locator('[data-id=out-ba2]').click();
    assert.equal(await a.locator('.taken-out').count(), 1);
    await b.waitForFunction(() => document.querySelectorAll('.case .line').length === 2);
    await remove();
    await word('The offer was removed in another window.');
    await again();
    await a.waitForFunction(() => document.querySelectorAll('.case .line').length === 3);
    assert.equal(await a.locator('.taken-out').count(), 0);
    /* Court view changes to the charges as filed, and says why. */
    await a
      .locator('[role=radiogroup] [role=radio]', { hasText: /^Offer/ })
      .first()
      .click();
    await a.locator('[data-id=court]').click();
    await a.waitForSelector('.court');
    await remove();
    await word('The offer was removed in another window.');
    await b.close();
    await close(a);
  });
  test('two windows: a case that the other one deletes takes its open sheet with it', async () => {
    const [a, b] = await pair({ profile: { noncitizen: true } });
    await a.locator('.case button.row', { hasText: 'Immigration' }).first().click();
    await a.waitForSelector('.sheet');
    await b.locator('.keeps .chip', { hasText: 'Clear' }).click();
    await b.locator('.keeps .chip', { hasText: 'Delete' }).click();
    await a.waitForSelector('.keeps[data-kept=empty]');
    await a.waitForSelector('.sheet', { state: 'detached' });
    await b.close();
    await close(a);
  });
  test('two windows: a case that the other one deletes leaves no line about saved answers behind', async () => {
    const [a, b] = await pair();
    await a.locator('[data-id=about]').click();
    await a.locator('.sheet [data-id=ask-gun]').getByRole('radio', { name: 'Yes', exact: true }).click();
    await save(a, a.locator('.sheet'));
    assert.equal(await a.locator('.saved-line').count(), 1);
    await b.waitForTimeout(400);
    await b.locator('.keeps .chip', { hasText: 'Clear' }).click();
    await b.locator('.keeps .chip', { hasText: 'Delete' }).click();
    await a.waitForSelector('.keeps[data-kept=empty]');
    assert.equal(await a.locator('.saved-line').count(), 0);
    await b.close();
    await close(a);
  });
  test('two windows: what was open about a charge that the other one removes closes with a word, and does not open again by itself', async () => {
    const [a, b] = await pair(),
      lines = n => a.waitForFunction(n => document.querySelectorAll('.case .line').length === n, n),
      takeOut = async n => {
        await b.locator('.case .rows .add.danger').nth(n).click();
        await a.waitForFunction(GONE);
      },
      putBack = async () => {
        await b.locator('.taken-out .undo').first().click();
        await lines(3);
        await a.waitForTimeout(200);
      };
    await b.locator('[data-id=edit-rows]').click();
    /* The sheet about how it ended, with an answer that is not saved. */
    const door = a.locator('.case .line [data-outcome]').nth(1);
    await door.click();
    await a
      .locator('.sheet')
      .getByRole('radio', { name: /^Withdrawn/ })
      .check();
    await takeOut(1);
    assert.equal(await a.locator('.sheet').count(), 0);
    await putBack();
    assert.equal(await a.locator('.sheet').count(), 0, 'the sheet opened by itself');
    await door.click();
    assert.equal(
      await a
        .locator('.sheet')
        .getByRole('radio', { name: /^Withdrawn/ })
        .isChecked(),
      false,
    );
    await a.keyboard.press('Escape');
    await a.waitForSelector('.sheet', { state: 'detached' });
    /* Its page. */
    await a.locator('.case .line-main').nth(1).click();
    await a.waitForSelector('.detail');
    await takeOut(1);
    await a.waitForSelector('.detail', { state: 'detached' });
    await putBack();
    assert.equal(await a.locator('.detail').count(), 0, 'the page opened by itself');
    /* Court view, which ends with the last charge. */
    await a.locator('[data-id=court]').click();
    await a.waitForSelector('.court');
    await takeOut(0);
    assert.equal(await a.locator('.court').count(), 1);
    await takeOut(0);
    await takeOut(0);
    await a.waitForSelector('.court', { state: 'detached' });
    assert.ok(await a.evaluate(GONE));
    await b.close();
    await close(a);
  });
  test('D01 a charge that is not listed has no notice and no question, beside one that has', async () => {
    const p = await start({
      charges: [charge('a1', OTHER), charge('a2', LISTED)],
      history: { violent: '', sexual: 'none', dui: '', older: '', list: [], notice: {}, ruling: { sexual: 'two' } },
    });
    await p.locator('.line-main').first().click();
    await p.waitForSelector('.detail');
    assert.doesNotMatch(flat(await p.locator('.detail').innerText()), /Conflicting history|[Hh]eld back|9718\.2/);
    await close(p);
  });
};
