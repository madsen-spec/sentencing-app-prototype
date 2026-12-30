/* Item 1 of the repair list of December 26, 2026 [D01, R09]. A saved ruling stays in sight whatever is answered above it, the form says what does not fit, and nothing is cleared without being asked. */
import { charge, demo, discard, seed, kept } from './kit.mjs';
const LISTED = 266, // § 3124.2(a.1), F-3
  OTHER = 202; // § 2904(a) where the person is a parent or guardian: not a listed offense
export default ({ test, open, tab, assert, close }) => {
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
