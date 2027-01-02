/* The days of a case against each other, entered by hand: a second sentence does not bring back the figures that the first one holds, a day that names no charge leads to the question that ties it to one, and a plea after sentencing is named beside every time that runs from it. The figures are worked out by hand in tests/close-dates.test.mjs. */
import fs from 'node:fs';
import { pdfText } from '../review/pdftext.mjs';
import { AGG, THEFT, charge, demo, kept, seed } from './kit.mjs';
export default ({ test, open, tab, court, close, assert, pdf }) => {
  const flat = t => t.replace(/[\u200b\u2060]/g, '').replace(/[\u00a0\s]+/g, ' '),
    said = async (p, s) => flat(await p.locator(s).first().innerText()),
    page = p => said(p, 'main'),
    save = async p => {
      await p.locator('.sheet .btn', { hasText: /^Save$/ }).click();
      await p.waitForSelector('.sheet', { state: 'detached' });
    },
    at = async c => {
      const p = await open('phone', { day: '2026-12-29' });
      await seed(p, demo({ prs: '0', prsBasis: 'known', ...c }));
      await tab(p, 'Case');
      return p;
    },
    /* A plea or a sentence is entered on the sheet of the notice that runs from it. */
    happened = async (p, kind, day, hour) => {
      await p.locator('[data-id=duty-cps-notice]').first().click();
      await p.waitForSelector('.sheet');
      await p.locator('.sheet select').last().selectOption({ label: kind });
      const last = p.locator('.sheet section').last();
      await last.locator('input[type=date]').first().fill(day);
      if (hour) await last.locator('input[type=time]').first().fill(hour);
      await save(p);
    },
    sentencing = async (p, day) => {
      await p.locator('[data-id=history]').first().click();
      await p
        .locator('.sheet')
        .getByLabel(/^Day of sentencing/)
        .first()
        .fill(day);
      await save(p);
    },
    WORK = { children: true, childRole: ['employee'] };
  test('a second day of sentencing does not bring back the figures of an offense that came after the first', async () => {
    const p = await at({ charges: [charge('a1', AGG)], profile: WORK, dates: { offense: '2026-08-10' } });
    /* § 2702(a)(1), gravity score 18, at a prior record score of 0. */
    assert.match(await page(p), /36 to 48 months/);
    await happened(p, 'Sentence', '2026-07-01');
    const HELD = /after sentencing on July 1, 2026/;
    assert.match(await page(p), HELD);
    assert.doesNotMatch(await page(p), /36 to 48 months/);
    await sentencing(p, '2026-12-10');
    assert.match(await page(p), HELD);
    assert.doesNotMatch(await page(p), /36 to 48 months/);
    await close(p);
  });
  test('a wrong day that was entered with a notice can be cleared on the dates sheet after the notice has gone', async () => {
    /* The person does no work with children, so no notice is left that shows the entry. */
    const p = await at({
      charges: [charge('a1', AGG)],
      profile: { children: false, gun: false, family: false, order: false },
      dates: { offense: '2026-08-10', hearing: '', sentencing: '2026-12-10' },
      events: [{ id: 'e1', kind: 'sentence', at: '2026-07-01' }],
    });
    assert.match(await page(p), /after sentencing on July 1, 2026/);
    assert.equal(await p.locator('[data-id=duty-cps-notice]').count(), 0);
    await p.locator('[data-id=history]').first().click();
    const day = p.locator('.sheet').getByLabel('Sentence: day');
    assert.equal(await day.inputValue(), '2026-07-01');
    await day.fill('');
    /* The field stays until the form is saved, so the right day can be entered instead. */
    assert.equal(await day.count(), 1);
    await save(p);
    assert.match(await page(p), /36 to 48 months/);
    await p.waitForTimeout(400);
    assert.deepEqual((await kept(p)).events, []);
    await close(p);
  });
  test('a plea hearing after sentencing can be corrected where the notice leads', async () => {
    const p = await at({
      charges: [charge('a1', AGG)],
      dates: { offense: '2026-08-10', hearing: '2026-12-20', sentencing: '2026-12-10' },
    });
    assert.match(await page(p), /The plea hearing on December 20, 2026 is after sentencing on December 10, 2026\./);
    await p.locator('.totals').getByRole('button', { name: 'Review the dates' }).click();
    const day = p.locator('.sheet').getByLabel(/^Day of the plea hearing/);
    assert.equal(await day.inputValue(), '2026-12-20');
    await day.fill('2026-12-01');
    await save(p);
    assert.doesNotMatch(await page(p), /Check the dates/);
    await p.waitForTimeout(400);
    assert.equal((await kept(p)).dates.hearing, '2026-12-01');
    await close(p);
  });
  test('a sentence that names no charge leads from the Case page to the question which charge it was for', async () => {
    const p = await at({
      charges: [charge('a1', AGG, { offenseDate: '2026-08-10' }), charge('a2', THEFT, { offenseDate: '2026-05-01' })],
      dates: { offense: '', hearing: '', sentencing: '2026-12-10' },
      events: [{ id: 'e1', kind: 'sentence', at: '2026-07-01' }],
    });
    const SAY = /Sentencing on July 1, 2026 names no charge\. If it was for charge 1, the figures of that charge/;
    assert.match(await page(p), SAY);
    assert.match(await page(p), /36 to 48 months/);
    await p.locator('.totals').getByRole('button', { name: 'Review the dates' }).click();
    await p.waitForSelector('.sheet');
    const which = p
      .locator('.sheet')
      .getByRole('group', { name: /Which charges was sentencing on July 1, 2026 for\?/ });
    assert.match(flat(await which.innerText()), /Until a charge is marked, the figures go by the later day\./);
    await which.getByRole('switch', { name: /Charge 2/ }).click();
    await save(p);
    assert.doesNotMatch(await page(p), /names no charge/);
    assert.match(await page(p), /36 to 48 months/);
    await p.waitForTimeout(400);
    assert.deepEqual(
      (await kept(p)).events.map(e => [e.kind, e.at, e.counts]),
      [['sentence', '2026-07-01', ['a2']]],
    );
    await close(p);
  });
  test('a plea after sentencing is named on the page of the case and of the charge, and beside the 72 hours of the client', async () => {
    const p = await at({
      charges: [charge('a1', AGG)],
      profile: WORK,
      dates: { offense: '2026-08-10', hearing: '', sentencing: '2026-12-10' },
      events: [{ id: 'e0', kind: 'arrest', at: '2026-08-11T09:00' }],
    });
    await happened(p, 'Plea or verdict', '2026-12-28', '10:00');
    const SAY =
      'Check the dates. The plea or verdict on December 28, 2026 is after sentencing on December 10, 2026. Correct the wrong day from the court papers.';
    assert.ok((await page(p)).includes(SAY));
    assert.match(await page(p), /36 to 48 months/);
    await p.locator('.case .line-main').first().click();
    await p.waitForSelector('.detail');
    assert.ok((await said(p, '.detail')).includes(SAY));
    await p.locator('.detail .back').first().click();
    const sheet = pdfText(fs.readFileSync(await (await pdf(p, 'Client summary')).path())).map(flat);
    assert.ok(
      sheet[0].includes(
        'the 72 hours end at 10:00 a.m. on Thursday, December 31, 2026. Your lawyer still has to check the day of your plea or the verdict.',
      ),
      sheet[0],
    );
    assert.ok(!sheet.join(' ').includes('Check the dates.'));
    const short = pdfText(fs.readFileSync(await (await pdf(p, 'Short report')).path())).map(flat);
    assert.ok(short[0].includes(SAY), short[0]);
    await close(p);
  });
  test('a notice about the days keeps the first figure of Court view in sight on a small phone, and leads to the days', async () => {
    const late = {
        charges: [charge('a1', AGG)],
        dates: { offense: '2026-08-10', hearing: '', sentencing: '2026-12-10' },
        events: [{ id: 'e1', kind: 'conviction', at: '2026-12-28' }],
      },
      /* The first sentence names no charge, and it comes before the offense of the first. */
      both = {
        ...late,
        charges: [charge('a1', AGG), charge('a2', THEFT, { offenseDate: '2026-05-01' })],
        events: [{ id: 'e0', kind: 'sentence', at: '2026-07-01' }, ...late.events],
      },
      FIT = 'Two days of this case do not fit each other.',
      TIE = 'A day of this case has to be tied to its charge.';
    for (const [size, w, h] of [
      ['small', 320, 568],
      ['land', 812, 375],
    ])
      for (const [c, says, part] of [
        [late, [FIT], 0.8],
        [both, [TIE, FIT], 0.5],
      ]) {
        const p = await open(size, { day: '2026-12-29' });
        await p.setViewportSize({ width: w, height: h });
        await seed(p, demo({ prs: '0', prsBasis: 'known', ...c }));
        await tab(p, 'Case');
        await court(p);
        await p.waitForTimeout(400);
        const page = p.locator('.court .page:not([inert])'),
          stops = page.locator('.notice.stop');
        assert.equal(await stops.count(), 1);
        assert.equal(flat(await stops.innerText()).trim(), says.join(' ') + ' Review the dates');
        /* The digits end above the lower fifth of their line. With both sentences on a phone on its side, their upper half shows. */
        const at = await page.locator('.giant strong').first().boundingBox();
        assert.ok(at.y > 0 && at.y + at.height * part < h, `${w}x${h}: ${at.y} ${at.height}`);
        await stops.getByRole('button', { name: 'Review the dates' }).click();
        await p.waitForSelector('.sheet');
        assert.ok(
          await p
            .locator('.sheet')
            .getByLabel(/^Day of sentencing/)
            .first()
            .isVisible(),
        );
        await close(p);
      }
  });
  test('a saved case with a plea on a day that is not on the calendar opens, names the entry and counts no time from it', async () => {
    /* Browsers read the first day in two ways, and none reads the second. 60 days after November 13, 2026 is January 12, 2027. */
    for (const [day, last] of [
      ['2026-11-31', false],
      ['2026-11-45', false],
      ['2026-11-13', true],
    ]) {
      const p = await at({
          charges: [charge('a1', AGG)],
          profile: { gun: true },
          dates: { offense: '2026-08-10' },
          events: [{ id: 'e1', kind: 'conviction', at: day }],
        }),
        t = await page(p);
      assert.match(t, /36 to 48 months/);
      assert.equal(t.includes(`The day of the plea or verdict, ${day}, is not on the calendar.`), !last, day);
      assert.equal(/January \d+, 2027/.test(t), last, day);
      if (last) assert.match(t, /January 12, 2027/);
      await close(p);
    }
  });
  test('an arrest on a day that is not on the calendar is cleared where the notice leads, and a day of release on the page of its charge', async () => {
    const NOTICE = /is not on the calendar/,
      /* The person does no work with children, so no notice is left that shows the arrest. */
      p = await at({
        charges: [charge('a1', AGG)],
        profile: { children: false, gun: false, family: false, order: false },
        dates: { offense: '2026-08-10', hearing: '', sentencing: '' },
        events: [{ id: 'e1', kind: 'arrest', at: '2026-11-31T10:00' }],
      });
    assert.match(await page(p), /The day of the arrest, 2026-11-31, is not on the calendar\./);
    assert.equal(await p.locator('[data-id=duty-cps-notice]').count(), 0);
    await p.locator('.totals').getByRole('button', { name: 'Review the dates' }).click();
    const entry = p.locator('.sheet').getByRole('group', { name: 'Arrest' });
    assert.match(flat(await entry.innerText()), /The entry “2026-11-31T10:00” is not a day on the calendar\./);
    await entry.getByRole('button', { name: 'Clear the entry' }).click();
    await save(p);
    assert.doesNotMatch(await page(p), NOTICE);
    await p.waitForTimeout(400);
    assert.deepEqual((await kept(p)).events, []);
    await close(p);
    const q = await at({
      charges: [charge('a1', AGG, { released: '2026-11-31' })],
      dates: { offense: '2026-08-10', hearing: '', sentencing: '' },
    });
    assert.match(await page(q), /The day of release on charge 1, 2026-11-31, is not on the calendar\./);
    await q.locator('.line-main').first().click();
    await q.waitForSelector('.detail');
    const law = q.locator('.law-facts');
    if (!(await law.getByRole('button', { name: 'Clear the entry' }).count()))
      await law.locator('button').first().click();
    await law.getByRole('button', { name: 'Clear the entry' }).click();
    assert.equal(await law.getByRole('button', { name: 'Clear the entry' }).count(), 0);
    await tab(q, 'Case');
    assert.doesNotMatch(await page(q), NOTICE);
    await q.waitForTimeout(400);
    assert.ok(!(await kept(q)).charges[0].facts.released);
    await close(q);
  });
  test('two entries of one kind on the dates sheet name their charges, and each is corrected on its own', async () => {
    const entry = (id, at, counts) => ({ id, kind: 'sentence', at, counts }),
      p = await at({
        charges: [charge('a1', AGG, { offenseDate: '2026-08-10' }), charge('a2', THEFT, { offenseDate: '2026-08-10' })],
        dates: { offense: '', hearing: '', sentencing: '' },
        events: [entry('e1', '2026-07-01', ['a1']), entry('e2', '2026-07-15', ['a2'])],
      });
    await p.locator('[data-id=history]').first().click();
    const day = n => p.locator('.sheet').getByLabel(`Sentence, charge ${n}: day`);
    assert.deepEqual([await day(1).inputValue(), await day(2).inputValue()], ['2026-07-01', '2026-07-15']);
    await day(2).fill('2026-12-15');
    await save(p);
    await p.waitForTimeout(400);
    assert.deepEqual(
      (await kept(p)).events.map(e => [e.id, e.at, e.counts]),
      [
        ['e1', '2026-07-01', ['a1']],
        ['e2', '2026-12-15', ['a2']],
      ],
    );
    await close(p);
  });
  test('the cell beside the score names the day that the charges go by', async () => {
    const p = await at({
        charges: [charge('a1', AGG, { offenseDate: '2026-03-11' }), charge('a2', THEFT, { offenseDate: '2026-04-20' })],
        dates: { offense: '2026-08-10' },
      }),
      cell = () => said(p, '.totals [data-id=case-day]');
    assert.equal((await cell()).trim(), 'Offense date Entered by charge');
    await close(p);
    /* The only charge was withdrawn, and its own day is still the day of the case. */
    const gone = await at({
      charges: [charge('a1', AGG, { offenseDate: '2026-03-11' }, { outcome: 'withdrawn' })],
      dates: { offense: '' },
    });
    assert.equal((await said(gone, '.totals [data-id=case-day]')).trim(), 'Offense date Mar 11, 2026');
    await close(gone);
  });
};
