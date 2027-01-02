/* Item 20 [D14, D11, D12, B09]. What the app keeps and where, what an erase leaves behind, and what a PDF shows before it is made. The profile of each test is a new one of the browser, so nothing of a real person is ever near. */
import fs from 'node:fs';
import { demo, weapon, seed, kept, charge, openScore, unfoldSheet, AGG, DUI, RETAIL } from './kit.mjs';
import {
  all,
  cut,
  hold,
  free,
  go,
  refuse,
  lift,
  rest,
  sheetGone,
  slowNews,
  stored,
  two,
  until,
  words,
  LABEL,
} from './windows.mjs';
import { pdfText } from '../review/pdftext.mjs';

const KINDS = ['Short report', 'Full report', 'Client summary'],
  /* The client summary waits for the day of each offense. */
  DATED = { dates: { offense: '2026-03-01' } };
/* The words of the case the tests use. None of them may stand in a store after an erase, in a file name or in a log. */
const CASE = /DEMO ONLY|2702|Aggravated|L0098/;
/* A store that refuses to write one key, as a full one does. */
const full = (p, key) => refuse(p, 'setItem', '^' + key.replace('.', '\\.') + '$');

export default ({ test, open, tab, add, row, url, assert, close, keepIt, pdf, shut, audit, SIZES, WEB }) => {
  const privacy = async p => {
      await tab(p, 'Guide');
      await row(p, 'Privacy').click();
    },
    press = p => p.locator('.sheet .btn.red').click(),
    erase = async p => {
      await privacy(p);
      await p.locator('.sheet .btn', { hasText: 'Erase saved data' }).click();
      await press(p);
    },
    done = p => p.waitForSelector('[data-erased=yes]'),
    another = async p => {
      const q = await p.context().newPage();
      q.setDefaultTimeout(9000);
      q.trouble = p.trouble;
      q.on('pageerror', e => p.trouble.push(e.message));
      await q.goto(url);
      await q.waitForSelector('.tabs');
      return q;
    },
    charges = p => p.locator('.case .line').count(),
    keys = p => p.evaluate(() => Object.keys(localStorage).sort());

  /* ---- [D11] session only, Keep and Clear ---- */
  test('D11 new work is in its window only: nothing of it is on the device, and it ends with the window', async () => {
    const p = await open();
    await tab(p, 'Case');
    assert.match(await words(p, '[data-kept=empty]'), /New work stays in this window until you press Keep\./);
    await add(p, '2702(a)(1)');
    await tab(p, 'Case');
    await p.fill(LABEL, 'DEMO ONLY');
    await rest(700);
    assert.doesNotMatch(await p.evaluate(() => JSON.stringify({ ...localStorage })), CASE);
    assert.match(
      await words(p, '[data-kept=window]'),
      /Not kept\. It is in this window only and ends when you close it\./,
    );
    /* A reload is no exit. */
    await p.reload();
    await p.waitForSelector('.tabs');
    await tab(p, 'Case');
    assert.equal(await charges(p), 1);
    /* Closing the window is one. */
    const q = await another(p);
    await p.close();
    await tab(q, 'Case');
    assert.equal(await charges(q), 0);
    assert.doesNotMatch(await all(q), CASE);
    await q.context().close();
  });
  test('D11 a case that was kept is there after the window has closed; Clear asks first, and Undo brings it back', async () => {
    const p = await open();
    await add(p, '2702(a)(1)');
    await tab(p, 'Case');
    await p.fill(LABEL, 'DEMO ONLY');
    await keepIt(p);
    assert.match(
      await words(p, '[data-kept=device]'),
      /Kept on this device until you erase it\. No password protects it\./,
    );
    const q = await another(p);
    await p.close();
    await tab(q, 'Case');
    assert.equal(await charges(q), 1);
    await q.locator('[data-kept] .chip', { hasText: 'Clear' }).click();
    assert.match(await words(q, '[data-kept]'), /Delete this case from this device\?/);
    await q.locator('[data-kept] .chip', { hasText: 'Leave it' }).click();
    await rest(500);
    assert.equal((await stored(q, 'cases')).length, 1);
    await q.locator('[data-kept] .chip', { hasText: 'Clear' }).click();
    await q.locator('[data-kept] .chip', { hasText: 'Delete' }).click();
    await until(q, () => !localStorage['colloquy2.cases']);
    assert.doesNotMatch(await all(q), CASE);
    assert.equal(await charges(q), 0);
    await q.locator('.toast button', { hasText: 'Undo' }).click();
    await until(q, () => !!localStorage['colloquy2.cases']);
    assert.equal(await charges(q), 1);
    assert.equal((await stored(q, 'cases'))[0].label, 'DEMO ONLY');
    await q.context().close();
  });
  test('D11 a case that another window keeps while the list is open joins it at the end, and can be deleted and brought back there', async () => {
    const a = await open(),
      b = await another(a);
    await seed(a, two({ label: 'FIRST TEST' }));
    await tab(b, 'Case');
    await until(b, () => /FIRST TEST/.test(localStorage['colloquy2.cases'] || ''));
    await rest(200);
    await b.getByLabel('Saved cases').click();
    const rows = () => b.locator('.sheet .line b').allInnerTexts();
    assert.deepEqual(await rows(), ['FIRST TEST']);
    await tab(a, 'Case');
    await a.getByRole('button', { name: 'New case', exact: true }).click();
    await add(a, '3921');
    await keepIt(a);
    await b.waitForFunction(() => document.querySelectorAll('.sheet .line').length === 2);
    assert.match((await rows())[1], /^Unnamed, /);
    await b
      .locator('.sheet .line')
      .nth(1)
      .getByRole('button', { name: /^Delete/ })
      .click();
    assert.match(await words(b, '.sheet .line:nth-of-type(2)'), /Deleted/);
    await b.locator('.sheet .line').nth(1).getByRole('button', { name: /^Undo/ }).click();
    await b.waitForFunction(() => document.querySelectorAll('.sheet .line .danger').length === 2);
    assert.equal((await rows()).length, 2);
    await b.close();
    await close(a);
  });
  test('D11 what an earlier version left on the device stays until someone erases it', async () => {
    const p = await open(),
      old = [demo(), demo({ id: 'demo2', label: 'TEST TWO', charges: [charge('b1', RETAIL)] })];
    await p.goto(url + '/none');
    await p.evaluate(l => {
      localStorage['colloquy2.cases'] = JSON.stringify(l);
      localStorage['colloquy2.current'] = JSON.stringify(l[0]);
      localStorage['colloquy2.recents'] = JSON.stringify(['a line looked up before']);
    }, old);
    p.trouble.length = 0;
    await p.goto(url);
    await p.waitForSelector('.tabs');
    await tab(p, 'Case');
    assert.equal(await charges(p), 3);
    await p.getByLabel('New case').click();
    await p.fill(LABEL, 'TEST THREE');
    await rest(700);
    const q = await another(p);
    await p.close();
    await rest(500);
    assert.deepEqual((await stored(q, 'cases')).map(x => [x.label, x.charges.length]).sort(), [
      ['DEMO ONLY', 3],
      ['TEST TWO', 1],
    ]);
    assert.ok((await keys(q)).includes('colloquy2.recents'));
    await erase(q);
    await done(q);
    /* The web version also keeps the day on which it last looked for a newer copy. */
    assert.deepEqual(
      (await keys(q)).filter(k => !/gone|settings/.test(k)),
      WEB ? ['colloquy2.looked'] : [],
    );
    await q.context().close();
  });
  test('D11 a browser that holds nothing for the window: the app says that a reload loses the work', async () => {
    const p = await open();
    await refuse(p, 'setItem', '^colloquy2\\.', { at: 'sessionStorage' });
    await add(p, '2702(a)(1)');
    await rest(500);
    assert.match(await words(p, '.toast'), /did not save the case\. It is lost when this page closes or reloads\./);
    await tab(p, 'Case');
    assert.match(
      await words(p, '[data-kept=window]'),
      /This browser holds it for this page only, so a reload loses it\./,
    );
    await close(p);
  });
  test('D14 Keep on a full store: not called kept, and it can be tried again', async () => {
    const p = await open();
    await add(p, '2702(a)(1)');
    await tab(p, 'Case');
    await refuse(p, 'setItem', '^colloquy2\\.(cases|current)$');
    await p.getByRole('button', { name: 'Keep on this device' }).click();
    await p.waitForSelector('[data-kept] [role=alert]');
    assert.match(await words(p, '[data-kept=window]'), /This browser has no room for the case, so it is not kept\./);
    assert.equal(await p.locator('.toast', { hasText: 'Kept' }).count(), 0);
    await lift(p);
    await p.getByRole('button', { name: 'Try again to keep it' }).click();
    await p.waitForSelector('[data-kept=device]');
    assert.equal((await stored(p, 'cases')).length, 1);
    await close(p);
  });
  test('D14 a change of a kept case that finds no room: the case says so until it is stored', async () => {
    const p = await open();
    await seed(p, two({ label: 'DEMO ONLY' }));
    await tab(p, 'Case');
    await refuse(p, 'setItem', '^colloquy2\\.(cases|current)$');
    await openScore(p);
    await p.locator('.case .prs button').nth(1).click();
    await p.waitForSelector('.case .notice.stop');
    assert.match(await words(p, '.case .notice.stop'), /no room for the last change\. It is in this window only\./);
    assert.equal((await stored(p)).prs, '2');
    /* A reload of the page does not lose it. */
    await lift(p);
    await p.reload();
    await p.waitForSelector('.tabs');
    await until(p, () => JSON.parse(localStorage['colloquy2.current']).prs === '1');
    assert.equal((await stored(p)).prs, '1');
    await refuse(p, 'setItem', '^colloquy2\\.(cases|current)$');
    await openScore(p);
    await p.locator('.case .prs button').nth(3).click();
    await p.waitForSelector('.case .notice.stop');
    await lift(p);
    await p.locator('.case .notice.stop .link', { hasText: 'Try again' }).click();
    await p.waitForSelector('.case .notice.stop', { state: 'detached' });
    assert.equal((await stored(p)).prs, '3');
    await close(p);
  });

  /* ---- [D14] erasing ---- */
  test('D14 an erase that works: both stores are empty of cases, a reload finds none, and it names the copies outside', async () => {
    const p = await open();
    await seed(p, demo());
    await p.evaluate(() => (localStorage['colloquy2.settings'] = '{"theme":"dark"}'));
    await erase(p);
    await done(p);
    const t = await words(p, '.sheet');
    assert.match(t, /Your cases are erased\. The app read its storage again and found none of them\./);
    assert.match(
      t,
      /Downloads, copies you shared, device backups and print-outs are outside the app\. Delete those yourself\./,
    );
    assert.doesNotMatch(await all(p), CASE);
    /* The web version also keeps the day on which it last looked for a newer copy. */
    assert.deepEqual(await keys(p), ['colloquy2.gone', ...(WEB ? ['colloquy2.looked'] : []), 'colloquy2.settings']);
    await p.reload();
    await p.waitForSelector('.tabs');
    await tab(p, 'Case');
    assert.equal(await charges(p), 0);
    await close(p);
  });
  test('D14 an erase that meets a full store does not say done while the case is still there', async () => {
    const p = await open();
    await seed(p, demo());
    await full(p, 'colloquy2.current');
    await erase(p);
    await rest(900);
    const said = await words(p),
      left = /2702|DEMO ONLY/.test(await all(p));
    assert.ok(!(left && /were erased|was erased|is erased/.test(said)), 'it said erased, and the case is still stored');
    assert.equal(left, false, 'the case is still stored');
    await p.reload();
    await p.waitForSelector('.tabs');
    await tab(p, 'Case');
    assert.doesNotMatch(await words(p), /DEMO ONLY|Aggravated assault/, 'the case came back after a reload');
    await close(p);
  });
  for (const silent of [false, true])
    test(`D14 a removal that ${
      silent ? 'does nothing and says nothing' : 'is refused'
    }: the app names what is left, never opens it, and Try again finishes`, async () => {
      const p = await open(),
        stop = async x => {
          await refuse(x, 'removeItem', '^colloquy2\\.cases$', { silent });
          await refuse(x, 'setItem', '^colloquy2\\.cases$', { silent });
        };
      await seed(p, demo());
      await rest(400);
      await tab(p, 'Case');
      await p.fill(LABEL, 'DEMO ONLY 2');
      await until(p, () => !!localStorage['colloquy2.cases']);
      await stop(p);
      await erase(p);
      await p.waitForSelector('[data-erased=no]');
      const t = await words(p, '.sheet');
      assert.match(t, /Some saved data could not be removed\. Still on this device: the list of saved cases\./);
      assert.match(t, /The app does not open it any more\./);
      assert.doesNotMatch(t, /are erased/);
      assert.match(await p.evaluate(() => localStorage['colloquy2.cases']), CASE);
      assert.equal(await p.evaluate(() => localStorage['colloquy2.current'] ?? null), null, 'the other key went');
      /* The notice stays on Case when the sheet is closed. */
      await shut(p);
      await tab(p, 'Case');
      assert.equal(await charges(p), 0);
      assert.match(
        await words(p, '.case .notice.stop'),
        /Erasing was not finished\. Still on this device: the list of saved cases\./,
      );
      /* Work that began in the meantime is not thrown away by the second try, on the device or in the window. The list still refuses, so the case that is kept now stands in “current”. */
      await p.fill(LABEL, 'TEST KEPT');
      await p.getByRole('button', { name: 'Keep on this device' }).click();
      await p.waitForSelector('[data-kept=device]');
      assert.equal((await stored(p)).label, 'TEST KEPT');
      await p.getByLabel('New case').click();
      await p.fill(LABEL, 'TEST NEW');
      await rest(400);
      assert.match(await p.evaluate(() => localStorage['colloquy2.cases']), CASE);
      await lift(p);
      await p.locator('.case .notice.stop .link', { hasText: 'Try again' }).click();
      await p.waitForSelector('.case .notice.stop', { state: 'detached' });
      await rest(400);
      assert.doesNotMatch(await all(p), CASE);
      assert.equal(await p.locator(LABEL).inputValue(), 'TEST NEW');
      assert.deepEqual(
        (await stored(p, 'cases')).map(x => x.label),
        ['TEST KEPT'],
      );
      await close(p);
    });
  test('D14 what a failed erase left behind is not opened after a reload either, and goes once the store lets it', async () => {
    const p = await open();
    /* As an earlier version of the app left them. */
    await p.goto(url + '/none');
    await p.evaluate(c => {
      localStorage['colloquy2.cases'] = JSON.stringify([c]);
      localStorage['colloquy2.current'] = JSON.stringify(c);
    }, demo());
    p.trouble.length = 0;
    await p.goto(url);
    await p.waitForSelector('.tabs');
    await refuse(p, 'removeItem', '^colloquy2\\.(cases|current)$');
    await refuse(p, 'setItem', '^colloquy2\\.(cases|current)$');
    await erase(p);
    await p.waitForSelector('[data-erased=no]');
    assert.match(await words(p, '.sheet'), /Still on this device: the case open last and the list of saved cases\./);
    await p.reload();
    await p.waitForSelector('.tabs');
    await tab(p, 'Case');
    assert.equal(await charges(p), 0);
    await until(p, () => !localStorage['colloquy2.cases'] && !localStorage['colloquy2.current']);
    assert.doesNotMatch(await all(p), CASE);
    await close(p);
  });
  test('D14 a store that refuses everything: the app says that old cases can come back and that other windows could not be told', async () => {
    const p = await open();
    await seed(p, demo());
    for (const what of ['removeItem', 'setItem']) await refuse(p, what, '^colloquy2\\.');
    await erase(p);
    await p.waitForSelector('[data-erased=no]');
    const t = await words(p, '.sheet');
    assert.match(t, /It may come back after a reload\./);
    assert.match(t, /Close other windows of the app, or they can write old cases back\./);
    await lift(p);
    await press(p);
    await done(p);
    assert.doesNotMatch(await all(p), CASE);
    await close(p);
  });
  test('D14 an erase in one window: the other one closes the case and does not write it back, and its unsaved change is not lost', async () => {
    const a = await open();
    await seed(a, two({ label: 'DEMO ONLY' }));
    const b = await another(a);
    await tab(b, 'Case');
    /* A change that waits in window B while A erases. */
    await hold(b);
    await openScore(b);
    await b.locator('.case .prs button').nth(3).click();
    await erase(a);
    await done(a);
    await go(b);
    await rest(300);
    await free(b);
    await rest(900);
    assert.doesNotMatch(await a.evaluate(() => JSON.stringify({ ...localStorage })), CASE, 'B wrote the case back');
    assert.match(
      await words(b, '.toast'),
      /Saved cases were erased in another window\. Your last change is in this window only\./,
    );
    assert.equal(await b.locator('[data-kept=window]').count(), 1);
    assert.equal(
      await b
        .locator('.case .prs button[aria-checked=true]')
        .innerText()
        .then(t => t.trim()),
      '3',
    );
    /* A window that had changed nothing just closes it. */
    await b.locator('[data-kept] .chip', { hasText: 'Clear' }).click();
    await rest(400);
    assert.doesNotMatch(await all(b), CASE);
    await b.close();
    await close(a);
  });
  test('D14 a window that had not heard of the erase writes an old case back: nobody opens it, and it is taken out again', async () => {
    const a = await open();
    await slowNews(a.context());
    await seed(a, two({ label: 'DEMO ONLY' }));
    const b = await another(a);
    await tab(b, 'Case');
    await b.evaluate(() => void window.__stale());
    await erase(a);
    await done(a);
    /* A is held too, so that the old case can be seen in the store before anybody takes it out. */
    await a.evaluate(() => void window.__stale());
    await openScore(b);
    await b.locator('.case .prs button').nth(3).click();
    const back = await until(b, () => /DEMO ONLY/.test(localStorage['colloquy2.cases'] || ''));
    assert.equal(back, true, 'the barrier did not make an old window write');
    const c = await another(a);
    await tab(c, 'Case');
    assert.equal(await charges(c), 0, 'a new window opened an erased case');
    for (const p of [b, a]) await p.evaluate(() => window.__catchUp());
    await b.waitForSelector('.toast');
    assert.match(await words(b, '.toast'), /Saved cases were erased in another window\./);
    await rest(1200);
    assert.equal(await charges(b), 0);
    for (const p of [a, b, c]) assert.doesNotMatch(await all(p), CASE, 'the old case is still stored');
    /* The mark of the erase is still there, so the next old window is stopped as well. */
    assert.ok((await stored(a, 'gone')).n > 0);
    await b.close();
    await c.close();
    await close(a);
  });
  test('D14 a window that turns away in the moment of the erase closes its case too, and does not put it back', async () => {
    const a = await open();
    await slowNews(a.context());
    await seed(a, two({ label: 'DEMO ONLY' }));
    const b = await another(a);
    await tab(b, 'Case');
    await b.evaluate(() => void window.__stale());
    await erase(a);
    await done(a);
    /* The news of the erase arrives, and in the same moment window B writes which page it was showing. */
    await b.evaluate(() => {
      window.__catchUp();
      Object.defineProperty(document, 'hidden', { value: true, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await rest(900);
    for (const p of [a, b]) assert.doesNotMatch(await all(p), CASE, 'the erased case is stored again');
    assert.equal(await charges(b), 0);
    assert.match(await words(b, '.toast'), /Saved cases were erased in another window\./);
    await b.close();
    await close(a);
  });
  test('D14 a window that saves only its screen between the erase and the news of it brings nothing back', async () => {
    const a = await open();
    await slowNews(a.context());
    await seed(a, two({ label: 'DEMO ONLY' }));
    const b = await another(a);
    await tab(b, 'Case');
    await rest(500);
    await b.evaluate(() => void window.__deaf());
    await erase(a);
    await done(a);
    /* B turns to another page and changes nothing else. Its save reads the store, where the number of the erase stands by now. */
    await tab(b, 'Guide');
    await rest(600);
    await b.evaluate(() => window.__catchUp());
    await rest(900);
    for (const p of [a, b]) assert.doesNotMatch(await all(p), CASE, 'the erased case is stored again');
    assert.match(await words(b, '.toast'), /Saved cases were erased in another window\./);
    await tab(b, 'Case');
    assert.equal(await charges(b), 0);
    await b.close();
    await close(a);
  });
  test('D14 a new case that another window keeps while the erase is still at work stays, and both windows list it', async () => {
    const a = await open();
    await seed(a, demo());
    const b = await another(a);
    await tab(b, 'Case');
    await b.getByLabel('New case').click();
    await b.fill(LABEL, 'TEST B');
    /* B presses Keep at the moment it hears of the erase, so its case comes in while A is still looking for what is left. */
    await b.evaluate(() =>
      addEventListener('storage', e => {
        if (e.key === 'colloquy2.gone') document.querySelector('[data-kept=window] .chip').click();
      }),
    );
    await erase(a);
    await done(a);
    await b.waitForSelector('[data-kept=device]');
    await rest(600);
    assert.deepEqual(
      (await stored(a, 'cases')).map(x => x.label),
      ['TEST B'],
    );
    await a.keyboard.press('Escape');
    await sheetGone(a);
    await a.locator('.tabs button', { hasText: 'Case' }).click();
    await a.getByLabel('Saved cases').click({ timeout: 3000 });
    assert.match(await words(a, '.sheet'), /TEST B/, 'the window that erased does not know what is stored now');
    await b.close();
    await close(a);
  });
  test('D14 a case that another window never kept is named after an erase', async () => {
    const a = await open();
    await seed(a, demo());
    const b = await another(a);
    await b
      .getByLabel('New case')
      .click()
      .catch(() => {});
    await tab(b, 'Case');
    await b.getByLabel('New case').click();
    await b.fill(LABEL, 'TEST B');
    await rest(400);
    await erase(a);
    await done(a);
    assert.match(
      await words(a, '.sheet'),
      /Another window still holds a case that was never kept\. Press Clear there, or close it\./,
    );
    assert.equal(await b.locator(LABEL).inputValue(), 'TEST B', 'it is that window’s own work');
    await b.close();
    await close(a);
  });

  /* ---- [B09, D12] the preview and the file ---- */
  test('B09 a report button shows what will be in the PDF, and saves nothing by itself', async () => {
    const p = await open(),
      got = [];
    p.on('download', d => got.push(d.suggestedFilename()));
    await seed(p, weapon({ side: 'offer', ...DATED }));
    await tab(p, 'Case');
    await row(p, 'Client summary').click();
    await rest(2500);
    assert.deepEqual(got, [], 'one tap saved a PDF');
    await close(p);
  });
  test('B09 the preview names the file, the reader, the side, the counts in and out, the score, the open points and the copies outside', async () => {
    const p = await open(),
      c = weapon({ side: 'offer', profile: { noncitizen: true, gun: true }, ...DATED });
    c.offer.push(charge('b3', AGG, {}, { outcome: 'withdrawn' }));
    await seed(p, c);
    await tab(p, 'Case');
    await row(p, 'Client summary').click();
    await p.locator('.sheet .btn', { hasText: /^Save test PDF$/ }).waitFor();
    /* What is left out is named without a tap. The lists and the file stand behind rows of their own since December 28, 2026. */
    assert.match(
      await words(p, '.sheet'),
      /Charges\s+2 in the PDF, 1 left out of the figures \(1\. Aggravated assault[^)]*\)[\s\S]*Charge 3 as filed is not in the offer\.[\s\S]*The prior record score is assumed\. Nobody has checked it\./,
    );
    await unfoldSheet(p);
    const t = await words(p, '.sheet');
    assert.match(t, /TEST_Colloquy_Offer_Client-summary_v\d{8}-\d{6}\.pdf/);
    assert.match(t, /Written for\s+The client/);
    assert.match(t, /Side\s+Offer/);
    /* Filed: 1 aggravated assault, 2 DUI, 3 retail theft. The offer has the DUI, a theft that was not filed, which is number 4, and the aggravated assault, withdrawn. Each keeps its number. */
    assert.match(t, /In the PDF: 2\s+2\. DUI[\s\S]*4\. Theft[\s\S]*Left out/);
    assert.match(t, /Left out of the figures: 1\s+1\. Aggravated assault\s[^\n]*\. Withdrawn or dismissed\n/);
    assert.match(t, /Charge 3 as filed is not in the offer\./);
    assert.match(t, /Prior record score\s+1, assumed, not confirmed/);
    assert.match(t, /Mandatory minimum\s+90 days/);
    assert.match(t, /The prior record score is assumed\. Nobody has checked it\./);
    /* An answer of an earlier version meant both, so since December 28, 2026 nobody is called a noncitizen for it. The day that the summary waits for is not printed in it, so it is none of the things a reader can learn. */
    assert.match(
      t,
      /Someone who reads the PDF can learn or guess these: not a U\.S\. citizen, or not sure, owns firearms\./i,
    );
    assert.match(t, /Check who will receive it\./);
    assert.match(t, /Erasing cases here does not erase downloads, backups or copies you shared\./);
    await close(p);
  });
  test('B09 Back, the cross, Escape and a tap beside the preview make no file, for each report', async () => {
    const p = await open(),
      got = [];
    p.on('download', d => got.push(d.suggestedFilename()));
    await seed(p, demo(DATED));
    await tab(p, 'Case');
    const ways = {
      Back: () => p.locator('.sheet .btn', { hasText: /^Back$/ }).click(),
      'the cross': () => p.locator('.sheet').getByLabel('Close').click(),
      Escape: () => p.keyboard.press('Escape'),
      'a tap beside it': () => p.mouse.click(195, 8),
    };
    for (const kind of KINDS)
      for (const [name, leave] of Object.entries(ways)) {
        await row(p, kind).click();
        await p.locator('.sheet .btn', { hasText: /^Save test PDF$/ }).waitFor();
        await leave();
        await sheetGone(p);
        assert.deepEqual(got, [], `${kind}, ${name}`);
      }
    /* Leaving while the PDF is still being made makes none either. */
    await row(p, 'Full report').click();
    await p.keyboard.press('Escape');
    await rest(1500);
    assert.deepEqual(got, []);
    await close(p);
  });
  test('B09 each PDF is of the side and the counts that the preview showed, in its name and in its words', async () => {
    const p = await open();
    await seed(p, weapon(DATED));
    await tab(p, 'Case');
    for (const [side, name, own, other] of [
      ['As charged', 'As-charged', /Retail theft/, /Theft by unlawful taking/],
      ['Offer', 'Offer', /Theft by unlawful taking/, /Retail theft/],
    ]) {
      await p.locator('.case .segmented').getByRole('radio', { name: side }).click();
      for (const kind of KINDS) {
        const f = await pdf(p, kind),
          t = pdfText(fs.readFileSync(await f.path())).join('\n');
        assert.match(
          f.suggestedFilename(),
          new RegExp(`^TEST_Colloquy_${name}_${kind.replace(' ', '-')}_v\\d{8}-\\d{6}\\.pdf$`),
        );
        assert.match(t, own, `${kind}, ${side}`);
        /* The full report compares the two sides, so it names both. */
        if (kind === 'Client summary') assert.doesNotMatch(t, other, `${kind}, ${side}`);
        assert.match(t.slice(0, 400), side === 'Offer' ? /offer/i : /As charged/i);
      }
    }
    await close(p);
  });
  test('D12 the name of a file is generic, versioned and starts with TEST', async () => {
    const p = await open();
    await seed(p, weapon({ side: 'offer' }));
    await tab(p, 'Case');
    const file = p.waitForEvent('download');
    await row(p, 'Short report').click();
    const go = p.locator('.sheet .btn', { hasText: /^Save test PDF/ });
    await go.click({ timeout: 2500 }).catch(() => {});
    const name = (await file).suggestedFilename();
    assert.match(name, /^TEST_/, name);
    assert.doesNotMatch(name, /demo|only/i, name);
    /* The next one has another name. */
    await rest(1100);
    const next = (await pdf(p, 'Short report')).suggestedFilename();
    assert.notEqual(next, name);
    await close(p);
  });
  /* An iPhone’s browser has a share sheet. This one is a stand-in that ends the way the test says, and writes down whatever reaches the clipboard. */
  /* The public test version never shares the client's summary (18-public.mjs), so there the lawyer's report is shared. */
  const [SHARED, IN_ITS_NAME] = WEB ? ['Short report', 'Short-report'] : ['Client summary', 'Client-summary'];
  const iphone = async how => {
    const p = await open();
    await p.context().addInitScript(how => {
      const say = (o, k, v) => Object.defineProperty(o, k, { configurable: true, get: () => v });
      say(Navigator.prototype, 'userAgent', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1');
      window.__shared = [];
      window.__copied = [];
      navigator.canShare = () => true;
      navigator.share = async x => {
        window.__shared.push(x.files[0].name);
        if (window.__how !== 'ok') throw new DOMException('DEMO ONLY', window.__how);
      };
      window.__how = how;
      const copy = async x => void window.__copied.push(String(x));
      say(Navigator.prototype, 'clipboard', { writeText: copy, write: copy });
      document.execCommand = c => window.__copied.push(c);
    }, how);
    p.got = [];
    p.said = [];
    p.on('download', d => p.got.push(d.suggestedFilename()));
    p.on('console', m => p.said.push(m.text()));
    await seed(p, demo(DATED));
    await tab(p, 'Case');
    await row(p, SHARED).click();
    /* As someone does who has read the preview to its end. */
    await p.waitForSelector('.sheet .open-points');
    await p.evaluate(() => {
      const body = document.querySelector('.sheet-body');
      body.scrollTop = body.scrollHeight;
    });
    await p.locator('.sheet .btn', { hasText: /^Share test PDF$/ }).click();
    return p;
  };
  const copied = p => p.evaluate(() => window.__copied);
  test('D12 sharing that is cancelled: nothing is saved or copied, and the preview says so', async () => {
    const p = await iphone('AbortError');
    await p.waitForSelector('.sheet [role=alert]');
    assert.match(
      await words(p, '.sheet [role=alert]'),
      /The share sheet was closed\. Nothing was shared, saved or copied\./,
    );
    await rest(400);
    assert.deepEqual(await cut(p, '.sheet [role=alert]'), [0, 0], 'the message is out of view');
    await rest(500);
    assert.deepEqual([await copied(p), p.got], [[], []]);
    /* The same button tries again. */
    await p.evaluate(() => (window.__how = 'ok'));
    await p.locator('.sheet .btn', { hasText: /^Share test PDF$/ }).click();
    await sheetGone(p);
    const names = await p.evaluate(() => window.__shared);
    assert.equal(names.length, 2);
    for (const n of names) assert.match(n, new RegExp(`^TEST_Colloquy_As-charged_${IN_ITS_NAME}_v[\\d-]+\\.pdf$`));
    assert.deepEqual([await copied(p), p.got], [[], []]);
    await close(p);
  });
  test('D12 sharing that fails: nothing is saved or copied until someone presses “Save it to downloads”', async () => {
    const p = await iphone('NotAllowedError');
    await p.waitForSelector('.sheet [role=alert]');
    assert.match(await words(p, '.sheet [role=alert]'), /Sharing did not work\. Nothing was shared, saved or copied\./);
    await rest(500);
    assert.deepEqual([await copied(p), p.got], [[], []]);
    await p.getByRole('button', { name: 'Save it to downloads' }).click();
    await sheetGone(p);
    await rest(300);
    assert.equal(p.got.length, 1);
    assert.ok(p.got[0].startsWith(`TEST_Colloquy_As-charged_${IN_ITS_NAME}_v`), p.got[0]);
    assert.deepEqual(await copied(p), []);
    await close(p);
  });
  test('D12 the log names a place and a kind of error, never the label, a charge or an answer', async () => {
    const p = await open(),
      said = [];
    p.on('console', m => said.push(m.text()));
    await seed(p, demo({ profile: { noncitizen: true }, ...DATED }));
    await tab(p, 'Case');
    await p.evaluate(() => {
      URL.createObjectURL = () => {
        throw new TypeError('cannot save the PDF of DEMO ONLY, Aggravated assault, not a citizen');
      };
    });
    await row(p, 'Client summary').click();
    await p.locator('.sheet .btn', { hasText: /^Save test PDF$/ }).click();
    await p.waitForSelector('.sheet .notice.stop');
    assert.doesNotMatch(await words(p, '.sheet .notice.stop'), /DEMO ONLY|citizen/);
    await shut(p);
    await erase(p);
    await done(p);
    assert.ok(said.length > 0, 'the failure is not in the log');
    assert.doesNotMatch(said.join('\n'), /DEMO|Aggravated|assault|citizen|2702/i);
    p.trouble.length = 0;
    await close(p);
  });
  test('D11 no field asks for a name, initials, a docket number or facts that identify someone', async () => {
    const p = await open();
    await tab(p, 'Case');
    const asks = await p.evaluate(() =>
      [...document.querySelectorAll('input, textarea')].map(
        x => x.placeholder + ' ' + (x.getAttribute('aria-label') || ''),
      ),
    );
    assert.doesNotMatch(asks.join('|'), /initial|docket|client|A made-up name/i);
    assert.match(await words(p, '#label-hint'), /Made-up facts only\. No real name, initials, docket number/);
    await privacy(p);
    const t = await words(p, '.sheet');
    assert.doesNotMatch(t, /Use initials/i);
    assert.match(t, /made-up/i);
    assert.doesNotMatch(t, /Nothing you type or choose is sent anywhere|A PDF leaves the app only when you share it/);
    await close(p);
  });

  /* ---- how it looks ---- */
  for (const size of ['phone', 'small'])
    test(`D14 the question before an erase and what came of it stand on the screen as a whole, with their buttons: ${size}`, async () => {
      const p = await open(size);
      await seed(p, demo());
      await privacy(p);
      const out = async step => {
        await rest(150);
        assert.deepEqual(await cut(p, '.sheet .group.pad'), [0, 0], step + ': cut at the top and at the bottom');
      };
      await p.locator('.sheet .btn', { hasText: 'Erase saved data' }).click();
      await out('the question');
      await refuse(p, 'removeItem', '^colloquy2\\.');
      await refuse(p, 'setItem', '^colloquy2\\.');
      await press(p);
      await p.waitForSelector('[data-erased=no]');
      await out('the erase that failed');
      await lift(p);
      await press(p);
      await done(p);
      await out('the erase that is done');
      await close(p);
    });
  for (const [size, scheme, big] of SIZES)
    test(`D14 the parts about keeping and erasing hold together: ${size}, ${scheme}${
      big ? ', text at ' + big + '%' : ''
    }`, async () => {
      const p = await open(size, { scheme, big }),
        bad = [],
        measure = async name => {
          await rest(80);
          (await p.evaluate(`(${audit})(${big || 100})`)).forEach(x => bad.push(name + ': ' + x));
        };
      await add(p, '2702(a)(1)');
      await add(p, '3929(a)(1)');
      await tab(p, 'Case');
      await measure('not kept');
      await refuse(p, 'setItem', '^colloquy2\\.(cases|current)$');
      await p.getByRole('button', { name: 'Keep on this device' }).click();
      await p.waitForSelector('[data-kept] [role=alert]');
      await measure('refused');
      await lift(p);
      await p.getByRole('button', { name: 'Try again to keep it' }).click();
      await p.waitForSelector('[data-kept=device]');
      await p.waitForSelector('.toast', { state: 'detached' });
      await p.locator('[data-kept] .chip', { hasText: 'Clear' }).click();
      await measure('Clear asks');
      await p.locator('[data-kept] .chip', { hasText: 'Leave it' }).click();
      await p.getByLabel('Saved cases').click();
      await p.waitForSelector('.sheet');
      await measure('saved cases');
      await shut(p);
      await refuse(p, 'setItem', '^colloquy2\\.(cases|current)$');
      await p.fill(LABEL, 'DEMO ONLY');
      await p.waitForSelector('.case .notice.stop');
      await p.waitForSelector('.toast', { state: 'detached' });
      await measure('no room');
      await lift(p);
      await privacy(p);
      await measure('privacy');
      await p.locator('.sheet .btn', { hasText: 'Erase saved data' }).click();
      await measure('erase asks');
      await refuse(p, 'removeItem', '^colloquy2\\.');
      await refuse(p, 'setItem', '^colloquy2\\.');
      await press(p);
      await p.waitForSelector('[data-erased=no]');
      await measure('erase failed');
      await shut(p);
      await tab(p, 'Case');
      await measure('erase not finished');
      await lift(p);
      await erase(p);
      await done(p);
      await measure('erased');
      if (bad.length) throw new Error(bad.length + ' problems\n   ' + [...new Set(bad)].slice(0, 22).join('\n   '));
      await close(p);
    });
};
