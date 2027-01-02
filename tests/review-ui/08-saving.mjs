/* Item 8 [D07, D16]. Two windows of one browser write to one store, and a later version of the app opens an old case. Every barrier is one that the test controls (windows.mjs). */
import {
  charge,
  demo,
  openScore,
  seed,
  kept,
  toPlea,
  unfold,
  unfoldCase,
  unfoldSheet,
  AGG,
  THEFT,
  RETAIL,
} from './kit.mjs';
import * as W from './windows.mjs';
const { LABEL, two, rest, stored, words, until, hold, go, free } = W;

/* The five scores of a case that has one stand behind the score itself since December 28, 2026. */
const shows = async p => {
  await openScore(p);
  return {
    label: await p.locator(LABEL).inputValue(),
    prs: (await p.locator('.case .prs button[aria-checked=true]').innerText()).trim(),
  };
};
const both = { label: 'DEMO ONLY', prs: '1' },
  says = x => ({ label: x.label, prs: x.prs });

export default ({ test, open, tab, row, court, url, assert, close, keepIt, pdf, shut, S, audit, SIZES }) => {
  /* A and B show the same saved case. first(context) runs before either window opens. */
  const pair = async (c = two(), { size = 'phone', first } = {}) => {
    const a = await open(size, { worker: 'block' });
    if (first) await first(a.context());
    await seed(a, c);
    const b = await a.context().newPage();
    b.setDefaultTimeout(9000);
    b.trouble = a.trouble;
    b.on('pageerror', e => a.trouble.push(e.message));
    await b.goto(url);
    await b.waitForSelector('.tabs');
    await tab(a, 'Case');
    await tab(b, 'Case');
    return [a, b];
  };
  const setScore = async (p, n) => {
    await openScore(p);
    await p.locator('.case .prs button').nth(n).click();
  };
  const setLabel = (p, t = 'DEMO ONLY') => p.locator(LABEL).fill(t);
  const settled = async (a, b, why, want = both) => {
    assert.deepEqual(says(await stored(a)), want, why + ': stored');
    assert.deepEqual(says((await stored(a, 'cases'))[0]), want, why + ': in the list');
    for (const [n, p] of [
      ['A', a],
      ['B', b],
    ])
      assert.deepEqual(await shows(p), want, `${why}: on the screen of window ${n}`);
  };
  const end = async (a, ...more) => {
    for (const p of more) await p.close();
    await close(a);
  };

  /* ---- [D07] different fields ---- */
  /* The edit is made inside the page at a set moment, so the gap between two windows does not hang on the speed of the test. */
  const edit = (p, what, when) =>
    p.evaluate(
      async ([what, when, label]) => {
        await new Promise(r => setTimeout(r, Math.max(0, when - Date.now())));
        const at = Date.now();
        if (what === 'score') document.querySelectorAll('.case .prs button')[1].click();
        else {
          const box = document.querySelector(label);
          box.value = 'DEMO ONLY';
          box.dispatchEvent(new Event('input', { bubbles: true }));
        }
        return at;
      },
      [what, when, LABEL],
    );
  for (const order of ['score first', 'label first'])
    test(`D07 a score in one window and a label in the other within 135 ms: both stay (${order})`, async () => {
      const gaps = [];
      let near = 0;
      for (let i = 0; i < 12 && near < 3; i++) {
        const [a, b] = await pair();
        await openScore(a);
        const t = Date.now() + 250,
          later = t + [10, 60, 110][near],
          [x, y] = await Promise.all([
            edit(a, 'score', order === 'score first' ? t : later),
            edit(b, 'label', order === 'score first' ? later : t),
          ]),
          gap = order === 'score first' ? y - x : x - y;
        gaps.push(gap);
        if (gap >= 0 && gap <= 135) near++;
        await rest(1200);
        await settled(a, b, `${gap} ms apart`);
        await end(a, b);
      }
      assert.equal(near, 3, 'fewer than three rounds were within 135 ms: ' + gaps);
    });

  for (const order of ['A saves first', 'B saves first'])
    test(`D07 two edits wait in their windows, then are saved one after the other: both stay (${order})`, async () => {
      const [a, b] = await pair();
      await Promise.all([hold(a), hold(b)]);
      await setScore(a, 1);
      await setLabel(b);
      await rest(500);
      /* Neither window has written yet. */
      assert.deepEqual(says(await stored(a)), { label: '', prs: '2' }, 'the barrier did not hold the saves back');
      const [x, y] = order === 'A saves first' ? [a, b] : [b, a],
        now = k => JSON.parse(localStorage.getItem('colloquy2.current'))[k[0]] === k[1];
      assert.ok(await go(x), 'no save was waiting');
      assert.ok(await until(x, now, x === a ? ['prs', '1'] : ['label', 'DEMO ONLY']), 'the first save was not made');
      /* The other window has heard of it, and still has its own save to make. */
      await rest(200);
      assert.ok(await go(y), 'the second window dropped its save');
      await rest(200);
      await free(a);
      await free(b);
      await rest(700);
      await settled(a, b, order);
      await end(a, b);
    });

  /* A save waits a quarter of a second, in case more follows. Someone who goes on without such a pause must not put it off for as long as that lasts. Here the clock of both windows stands still, and only the test moves it. */
  test('D07 changes that follow each other without a pause are stored within a second, and the other window shows them', async () => {
    const [a, b] = await pair(),
      has = async label => {
        const there = l => JSON.parse(localStorage.getItem('colloquy2.current')).label === l;
        assert.ok(await until(a, there, label, 1500), label + ' is not stored');
        await rest(100);
        await a.clock.runFor(100);
        assert.equal(await b.locator(LABEL).inputValue(), label, 'on the screen of window B');
      };
    await rest(700);
    await a.clock.install();
    await a.clock.pauseAt(await a.evaluate(() => Date.now() + 5000));
    /* A second in all, and never more than a fifth of it without a change. */
    for (let n = 1; n <= 5; n++) {
      await setLabel(a, 'DEMO ' + n);
      await a.clock.runFor(200);
    }
    await has('DEMO 5');
    await setLabel(a, 'DEMO 6');
    await a.clock.runFor(300);
    await has('DEMO 6');
    await end(a, b);
  });
  test('D07 a third page holds the lock: both edits wait for it, and both stay', async () => {
    const [a, b] = await pair(),
      c = await W.locked(a, url);
    await setScore(a, 1);
    await setLabel(b);
    await rest(1200);
    assert.deepEqual(says(await stored(a)), { label: '', prs: '2' }, 'a window wrote without the lock');
    await c.off();
    await rest(900);
    await settled(a, b, 'after the lock');
    await c.close();
    await end(a, b);
  });
  test('D07 a page that never gives the lock back: after four seconds each window saves without it, and both edits stay', async () => {
    const [a, b] = await pair(),
      c = await W.locked(a, url);
    await setScore(a, 1);
    await setLabel(b);
    /* Four seconds, then a quarter of a second for each later step. */
    await until(
      a,
      () => {
        const c = JSON.parse(localStorage.getItem('colloquy2.current'));
        return c.prs === '1' && c.label === 'DEMO ONLY';
      },
      null,
      7500,
    );
    await rest(700);
    await settled(a, b, 'without the lock');
    await c.close();
    await end(a, b);
  });
  for (const who of ['A', 'B'])
    test(`D07 no lock, and window ${who} writes from an old copy over a newer one: the lost edit is written again`, async () => {
      const [a, b] = await pair(two(), { first: c => W.slowNews(c, { noLock: true }) });
      assert.equal(await a.evaluate(() => 'locks' in navigator && !!navigator.locks), false);
      const late = who === 'A' ? a : b,
        quick = who === 'A' ? b : a,
        does = p => (p === a ? setScore(a, 1) : setLabel(b));
      await late.evaluate(() => void window.__stale());
      await does(quick);
      await rest(700);
      assert.deepEqual(
        says(await stored(quick)),
        quick === a ? { label: '', prs: '1' } : { label: 'DEMO ONLY', prs: '2' },
      );
      await does(late);
      await rest(700);
      /* The barrier did what it is there for: the second write stood on the old copy. */
      const heard = await late.evaluate(() => window.__catchUp());
      assert.ok(heard > 0, 'the late window had heard of the first save');
      await rest(1200);
      await settled(a, b, 'after the news');
      await end(a, b);
    });
  test('D07 an open sheet with a draft: Save adds its dates to what the other window has changed since', async () => {
    const [a, b] = await pair();
    await a.locator('[data-id="history"]').click();
    const day = a.locator('.sheet input[type=date]').first();
    await day.fill('2026-03-01');
    await setLabel(b);
    await setScore(b, 1);
    await rest(700);
    assert.deepEqual(says(await stored(a)), both);
    await a.locator('.sheet .btn', { hasText: 'Save' }).click();
    await W.sheetGone(a);
    await rest(700);
    await settled(a, b, 'after Save');
    assert.equal((await stored(a)).dates.offense, '2026-03-01');
    /* The same date in two ways: the draft does not win and does not lose. */
    await a.locator('[data-id="history"]').click();
    await day.fill('2026-03-02');
    await b.locator('[data-id="history"]').click();
    await b.locator('.sheet input[type=date]').first().fill('2026-03-03');
    await b.locator('.sheet .btn', { hasText: 'Save' }).click();
    await W.sheetGone(b);
    await rest(700);
    await a.locator('.sheet .btn', { hasText: 'Save' }).click();
    await a.waitForSelector('.sheet .picks');
    assert.match(await words(a, '.sheet'), /Day of the offense[\s\S]*March 3, 2026[\s\S]*March 2, 2026/);
    await end(a, b);
  });
  test('D07 the list of saved cases and the settings are joined too: two cases kept and two settings changed at once', async () => {
    const [a, b] = await pair(two({ label: 'DEMO ONLY' }));
    for (const [p, name] of [
      [a, 'TEST A'],
      [b, 'TEST B'],
    ]) {
      await p.getByLabel('New case').click();
      await setLabel(p, name);
    }
    await Promise.all([keepIt(a), keepIt(b)]);
    await rest(900);
    const names = l => l.map(x => x.label).sort();
    assert.deepEqual(names(await stored(a, 'cases')), ['DEMO ONLY', 'TEST A', 'TEST B']);
    for (const p of [a, b]) {
      await p.getByLabel('Saved cases').click();
      const t = await words(p, '.sheet');
      for (const name of ['DEMO ONLY', 'TEST A', 'TEST B']) assert.match(t, new RegExp(name));
      await shut(p);
      await tab(p, 'Guide');
    }
    await Promise.all([hold(a), hold(b)]);
    for (const p of [a, b]) await row(p, 'Appearance').click();
    await a.locator('.sheet').getByRole('radio', { name: 'Dark' }).click();
    await b.locator('.sheet').getByRole('switch').first().click();
    await go(a);
    await rest(300);
    await go(b);
    await rest(300);
    const now = await stored(a, 'settings');
    assert.deepEqual([now.theme, now.big], ['dark', true]);
    await end(a, b);
  });

  /* ---- [D07] one field in two ways ---- */
  /* A keeps 1 and B keeps 3, and B had not heard of A when it was changed. */
  const clash = async (c = two({ label: 'DEMO ONLY' }), o) => {
    const [a, b] = await pair(c, o);
    await Promise.all([hold(a), hold(b)]);
    await setScore(a, 1);
    await setScore(b, 3);
    await go(a);
    assert.ok(await until(a, () => JSON.parse(localStorage.getItem('colloquy2.current')).prs === '1'), 'A did not save');
    await rest(200);
    await go(b);
    await rest(200);
    await free(a);
    await free(b);
    await rest(700);
    return [a, b];
  };
  const asks = async p =>
    p
      .locator('.sheet')
      .first()
      .innerText({ timeout: 1500 })
      .catch(() => '');
  const TWO = /Score 1[\s\S]*Score 3|Score 3[\s\S]*Score 1/;

  test('D07 two different edits of one field are never settled in silence', async () => {
    const [a, b] = await clash(),
      all = await a.evaluate(() => JSON.stringify(localStorage));
    /* Both scores must still be known to the browser. */
    assert.match(all, /\\"1\\"/, 'score 1 is gone from the store');
    assert.match(all, /\\"3\\"/, 'score 3 is gone from the store');
    for (const p of [a, b]) assert.match(await asks(p), TWO, 'no sheet shows both scores');
    await end(a, b);
  });
  test('D07 after a reload both values still wait, and a third window asks too', async () => {
    const [a, b] = await clash();
    for (const p of [a, b]) {
      await p.reload();
      await p.waitForSelector('.sheet .picks');
      assert.match(await asks(p), TWO);
      /* Nothing is taken beforehand, and nothing can be kept before one is taken. */
      assert.equal(await p.locator('.sheet [role=radio][aria-checked=true]').count(), 0);
      assert.equal(await p.locator('.sheet .btn', { hasText: 'Keep this one' }).isDisabled(), true);
    }
    const c = await a.context().newPage();
    await c.goto(url);
    await c.waitForSelector('.sheet .picks');
    assert.match(await asks(c), TWO);
    await end(a, b, c);
  });
  test('D07 no report, no court view and no plea page while two values wait; all of them once one is taken', async () => {
    const [a, b] = await clash(),
      got = [];
    a.on('download', d => got.push(d.suggestedFilename()));
    const later = async p => {
      await p.locator('.sheet .btn', { hasText: 'Not now' }).click();
      await W.sheetGone(p);
    };
    await later(a);
    assert.match(
      await words(a, '.case .notice.stop'),
      /Two windows changed this case in different ways\. Both versions are kept\. Until you choose, each figure that the choice can change is held back, and there is no report and no court view\./,
    );
    /* Window A saved its score of 1 first. Until December 30, 2026 the figures of both windows followed it for now. This expectation was changed by hand: the notice scrolls away, and a printed page can stand without it, so no figure of the version that was saved first is shown any more. The sentence in its place names what to choose, and the scores wait beside each other. */
    await later(b);
    for (const p of [a, b]) {
      assert.match(await words(p, '.case [data-id=case-score]'), /1 or 3, not chosen/);
      assert.equal(await p.locator('.case .prs button').count(), 0, 'no score reads as the one of the case');
      assert.match(await words(p, '.case .line'), /Choose the prior record score to see this range\./);
      assert.doesNotMatch(await words(p, '.case'), /48 to 60 months/);
    }
    await b.locator('.case .notice.stop .link').click();
    await b.waitForSelector('.sheet .picks');
    for (const kind of ['Short report', 'Full report', 'Client summary', 'Plea colloquy']) {
      await row(a, kind).click();
      await a.waitForSelector('.sheet .picks');
      assert.equal(await a.locator('.sheet .file, .court').count(), 0, kind);
      await later(a);
    }
    await a.locator('.act', { hasText: 'Court view' }).click();
    await a.waitForSelector('.sheet .picks');
    assert.equal(await a.locator('.court').count(), 0);
    await later(a);
    assert.deepEqual(got, []);
    /* The other window settles it, and this one hears of it. */
    await b.locator('.sheet [role=radio]', { hasText: 'Score 3' }).click();
    await b.locator('.sheet .btn', { hasText: 'Keep this one' }).click();
    await W.sheetGone(b);
    await a.waitForFunction(() => !document.querySelector('.case .notice.stop'));
    await rest(500);
    await settled(a, b, 'after the choice', { label: 'DEMO ONLY', prs: '3' });
    /* The figure is back in both windows. */
    for (const p of [a, b]) assert.match(await words(p, '.case .line'), /Minimum \d+ to \d+ months/);
    assert.match((await pdf(a, 'Short report')).suggestedFilename(), /^TEST_Colloquy_As-charged_Short-report_v/);
    await court(a);
    await end(a, b);
  });
  /* Everything a page says: its words, the names of its controls and what is read aloud. */
  const saysAll = p =>
    p.evaluate(() =>
      [
        document.body.innerText,
        ...[...document.querySelectorAll('[aria-label]')].map(e => e.getAttribute('aria-label')),
        ...[...document.querySelectorAll('[aria-live], [role=status], [role=alert]')].map(e => e.textContent),
      ]
        .join('\n')
        .replace(/[\u2060\u200b]/g, '')
        .replace(/\u00a0/g, ' '),
    );
  /* Every range, and every cell of the matrix that holds a charge. */
  const terms = t => new Set(t.match(/(?:\d+|RS) to \d+ months|OGS \w+, PRS \d: [^\n]*, charge \d[^\n]*/g) || []);
  /* Each page of the case as it stands on the screen and as the browser prints it, page by page. */
  const PAGES = {
    Case: async p => {
      await tab(p, 'Case');
      await unfoldCase(p);
    },
    'What the offer changes': async p => {
      await tab(p, 'Case');
      await p.locator('.case .row', { hasText: 'What the offer changes' }).click();
      await p.waitForSelector('.sheet');
      await unfoldSheet(p);
    },
    'a charge': async p => {
      await tab(p, 'Case');
      await p.locator('.case .line-main').first().click();
      await unfold(p);
    },
    Matrix: p => tab(p, 'Matrix'),
  };
  const everyPage = async p => {
    const got = {};
    for (const [name, to] of Object.entries(PAGES)) {
      await to(p);
      await rest(150);
      got[name] = await saysAll(p);
      await p.emulateMedia({ media: 'print' });
      got[name + ', printed'] = await saysAll(p);
      await p.emulateMedia({ media: 'screen' });
      if (await p.locator('.sheet').count()) await shut(p);
      if (await p.locator('.detail .back, .bar .back').count()) {
        await p.locator('.detail .back, .bar .back').first().click();
        await p.waitForSelector('.detail', { state: 'detached' });
      }
    }
    return got;
  };
  const offered = (o = {}) =>
    demo({
      charges: [charge('a1', AGG, { dw: 'used' }), charge('a3', RETAIL)],
      offer: [charge('b1', THEFT)],
      ...o,
    });
  const waits = {
    id: 'prs',
    at: [],
    keys: ['prs', 'prsBasis', 'counts', 'prsSeen'],
    values: [
      { by: 'w1', at: 1766599990000, was: { prs: '1' } },
      { by: 'w2', at: 1766600000000, was: { prs: '3' } },
    ],
  };
  test('D07 while two scores wait no page and no printed page shows a figure of either, and each says what to choose', async () => {
    /* What each score would bring comes from the pages of a case that has it. */
    const p = await open('desk', { worker: 'block' }),
      of = {};
    for (const prs of ['1', '3']) {
      await seed(p, offered({ prs }));
      of[prs] = await everyPage(p);
    }
    await seed(p, offered({ split: [waits] }));
    await p.waitForSelector('.sheet .picks');
    await p.locator('.sheet .btn', { hasText: 'Not now' }).click();
    await W.sheetGone(p);
    const now = await everyPage(p);
    for (const [name, t] of Object.entries(now)) {
      const [one, three, here] = [of['1'][name], of['3'][name], t].map(terms),
        apart = [...one, ...three].filter(x => one.has(x) !== three.has(x));
      assert.ok(apart.length > 0, name + ': the two scores bring the same page, so this proves nothing');
      assert.deepEqual(
        apart.filter(x => here.has(x)),
        [],
        name + ' shows a figure of one version',
      );
      assert.match(t, /Choose the prior record score to see /, name + ' does not say what to choose');
    }
    /* The maximum does not turn on the score, so it stands. */
    assert.match(now.Case, /20 years/);
    await close(p);
  });
  test('D07 the figures are back in both windows once a score is taken, and an open label holds nothing', async () => {
    const a = await open('desk', { worker: 'block' });
    await seed(a, offered({ split: [waits] }));
    const b = await a.context().newPage();
    b.on('pageerror', e => a.trouble.push(e.message));
    await b.goto(url);
    for (const p of [a, b]) {
      await p.waitForSelector('.sheet .picks');
      await p.locator('.sheet .btn', { hasText: 'Not now' }).click();
      await W.sheetGone(p);
      await tab(p, 'Case');
      assert.match(await words(p, '.case .line'), /Choose the prior record score to see this range\./);
    }
    /* The row of the score leads to the two values. */
    await a.locator('.case [data-id=case-score]').click();
    await a.waitForSelector('.sheet .picks');
    await a.locator('.sheet [role=radio]', { hasText: 'Score 3' }).click();
    await a.locator('.sheet .btn', { hasText: 'Keep this one' }).click();
    await W.sheetGone(a);
    await b.waitForFunction(() => !document.querySelector('.case .notice.stop'));
    const line = [];
    for (const p of [a, b]) {
      line.push((await words(p, '.case .line')).match(/Minimum \d+ to \d+ months/)?.[0]);
      assert.doesNotMatch(await words(p, '.case'), /to see this range/);
    }
    assert.ok(line[0] && line[0] === line[1], line.join(' | '));
    await end(a, b);
    const label = await open('desk', { worker: 'block' }),
      values = ['TEST A', 'TEST B'].map((t, i) => ({ by: 'w' + i, at: 1 + i, was: { label: t } }));
    await seed(label, offered({ split: [{ id: 'label', at: [], keys: ['label'], values }] }));
    await label.waitForSelector('.sheet .picks');
    await label.locator('.sheet .btn', { hasText: 'Not now' }).click();
    await W.sheetGone(label);
    await tab(label, 'Case');
    assert.match(await words(label, '.case .line'), /Minimum \d+ to \d+ months/);
    assert.doesNotMatch(await words(label, '.case'), /to see (?:this|these)/);
    await close(label);
  });
  test('D07 a preview that is open when the conflict comes makes no file: the question takes its place', async () => {
    const [a, b] = await pair(two({ label: 'DEMO ONLY' })),
      got = [];
    a.on('download', d => got.push(d.suggestedFilename()));
    await row(a, 'Short report').click();
    const save = a.locator('.sheet .btn', { hasText: /^Save test PDF$/ });
    await save.waitFor();
    /* Another field: the preview is made anew and says so. */
    await setScore(b, 1);
    await a.waitForFunction(() =>
      /has just changed in another window/.test(document.querySelector('.sheet').innerText),
    );
    assert.match(await words(a, '.sheet'), /Prior record score\s+1, /);
    assert.deepEqual(got, []);
    /* A conflict in the store: the button does not save. */
    await save.waitFor();
    await a.evaluate(() => {
      const c = JSON.parse(localStorage['colloquy2.current']),
        two = [
          { by: 'x', at: 1, was: { label: 'TEST A' } },
          { by: 'y', at: 2, was: { label: 'TEST B' } },
        ];
      Object.assign(c, {
        label: 'TEST A',
        rev: c.rev + 1,
        split: [{ id: 'label', at: [], keys: ['label'], values: two }],
      });
      localStorage['colloquy2.cases'] = JSON.stringify([c]);
      localStorage['colloquy2.current'] = JSON.stringify(c);
    });
    await save.click();
    await a.waitForSelector('.sheet .picks');
    assert.match(await words(a, '.sheet'), /Test label[\s\S]*“TEST A”[\s\S]*“TEST B”/);
    assert.deepEqual(got, []);
    await end(a, b);
  });
  test('D07 a preview of the offer is made anew as soon as another window removes the offer, and it names the side it now has', async () => {
    const [a, b] = await pair(offered({ side: 'offer' }), { size: 'desk' }),
      got = [];
    a.on('download', d => got.push(d.suggestedFilename()));
    await row(a, 'Short report').click();
    const save = a.locator('.sheet .btn', { hasText: /^Save test PDF$/ });
    await save.waitFor();
    assert.match(await words(a, '.sheet .sum'), /Side\s+Offer/);
    await row(b, 'What the offer changes').click();
    await b.locator('.sheet .btn', { hasText: 'Remove the offer' }).click();
    await a.waitForFunction(() =>
      /Another case or another side is open now/.test(document.querySelector('.sheet').innerText),
    );
    await save.waitFor();
    assert.match(await words(a, '.sheet .sum'), /Side\s+As charged/);
    assert.deepEqual(got, [], 'no file was made of the first preview');
    /* The file is the one that this preview shows. */
    const [file] = await Promise.all([a.waitForEvent('download'), save.click()]);
    assert.match(file.suggestedFilename(), /^TEST_Colloquy_As-charged_Short-report_v/);
    await end(a, b);
  });
  test('D07 both versions as separate cases: each has its own score, and nothing waits any more', async () => {
    const [a, b] = await clash();
    await a.getByRole('button', { name: 'Keep both as separate cases' }).click();
    await W.sheetGone(a);
    await rest(900);
    const list = await stored(a, 'cases');
    assert.deepEqual(
      list.map(says).sort((x, y) => (x.label < y.label ? -1 : 1)),
      [
        { label: 'DEMO ONLY', prs: '1' },
        { label: 'DEMO ONLY (2)', prs: '3' },
      ],
    );
    assert.equal(list.filter(x => x.split).length, 0);
    assert.notEqual(list[0].id, list[1].id);
    assert.equal(await b.locator('.case .notice.stop, .sheet').count(), 0);
    await end(a, b);
  });
  test('D07 a count taken out in one window and changed in the other: it stays until someone chooses', async () => {
    const [a, b] = await pair(demo({ prs: '1' }));
    await Promise.all([hold(a), hold(b)]);
    for (const p of [a, b]) {
      await p.locator('.case .line-main', { hasText: 'Retail theft' }).click();
      await p.waitForSelector('.detail');
    }
    await a
      .getByRole('button', { name: /Remove/ })
      .first()
      .click();
    await unfold(b, 'facts');
    await b.getByRole('switch', { name: /Attempt/ }).check();
    await go(a);
    await rest(300);
    await go(b);
    await rest(300);
    await free(a);
    await free(b);
    await a.waitForSelector('.sheet .picks');
    const t = await words(a, '.sheet');
    assert.match(t, /Is this count still in the case\?[\s\S]*Retail theft[\s\S]*Taken out[\s\S]*Kept/);
    await a.locator('.sheet [role=radio]', { hasText: 'Kept' }).first().click();
    await a.locator('.sheet .btn', { hasText: 'Keep this one' }).click();
    await W.sheetGone(a);
    await rest(700);
    const c = await stored(a);
    assert.deepEqual(
      c.charges.map(x => [x.uid, x.facts.inchoate]),
      [
        ['a1', false],
        ['a2', false],
        ['a3', true],
      ],
    );
    await end(a, b);
  });

  /* ---- [D16] a later version ---- */
  /* A case as this version keeps it: with the permanent ID of each line, its figures and its version. */
  const saved = async (c = demo({ prs: '1', charges: [charge('a1', AGG), charge('a3', RETAIL)] })) => {
    const p = await open('phone', { worker: 'block' });
    await seed(p, c);
    await tab(p, 'Case');
    await setLabel(p, 'DEMO ONLY.');
    await setLabel(p, 'DEMO ONLY');
    await p.locator('.notice .link', { hasText: 'OK' }).click();
    await until(p, () => !!JSON.parse(localStorage.getItem('colloquy2.current')).shown);
    await rest(400);
    const x = await stored(p);
    assert.equal(x.charges[1].rec.id, 'L0595');
    return p;
  };
  const again = async (p, change) => {
    await W.later(p, change);
    await p.reload();
    await p.waitForSelector('.tabs');
  };
  const use = async p => {
    await p.locator('.sheet .btn', { hasText: /^(Use new results|Save)$/ }).click();
    await W.sheetGone(p);
  };
  /* 204 Pa. Code § 303a.14: at a prior record score of 1, gravity score 7 is 1 to 4 months and 8 is 2 to 5. */
  test('D16 a new gravity score: the old result and the difference come first, and no report before', async () => {
    const p = await saved(),
      got = [];
    p.on('download', d => got.push(d.suggestedFilename()));
    await again(p, { rows: { [RETAIL]: { ogs: '8' } } });
    await p.waitForSelector('.sheet .moved');
    const t = await words(p, '.sheet');
    assert.match(
      t,
      /This case was saved on [A-Z][a-z]+ \d+, \d{4} with version [\d.]+(?:-dev)?, and the list or the rules changed since\./,
    );
    assert.match(t, /Retail theft[\s\S]*Offense gravity score\s+Before\s+7\s+Now\s+8/i);
    assert.match(t, /Standard range\s+Before\s+Minimum 1 to 4 months\s+Now\s+Minimum 2 to 5 months/i);
    assert.match(t, /No change: 1\. Aggravated assault/);
    await p.locator('.sheet .btn', { hasText: 'Not now' }).click();
    await W.sheetGone(p);
    await tab(p, 'Case');
    assert.match(
      await words(p, '.case .notice.stop'),
      /Its earlier results are kept, and the figures below are the new ones\. Look at the differences before you use them\./,
    );
    assert.match(await p.locator('.case .line', { hasText: 'Retail theft' }).innerText(), /Minimum 2.to 5.months/);
    for (const press of [
      () => row(p, 'Full report').click(),
      () => p.locator('.act', { hasText: 'Court view' }).click(),
    ]) {
      await press();
      await p.waitForSelector('.sheet .moved');
      assert.equal(await p.locator('.court, .sheet .file').count(), 0);
      await shut(p);
    }
    /* It waits over a reload as well. */
    await p.reload();
    await p.waitForSelector('.sheet .moved');
    assert.deepEqual(got, []);
    await use(p);
    await rest(500);
    const c = await kept(p);
    assert.equal(c.charges[1].rec.ogs, '8');
    /* The newest record is the one just looked at. The seed of this test left an older one, without figures. */
    const was = c.earlier.at(-1);
    assert.equal(was.inputs.charges[1].rec.ogs, '7', 'the old line stays on record');
    assert.equal(was.inputs.prs, '1');
    assert.match(was.law.engine, /^[0-9a-f]{16}$/);
    assert.notEqual(c.law.engine, was.law.engine);
    await row(p, 'Earlier results').click();
    assert.match(await words(p, '.sheet'), /Retail theft[\s\S]*Offense gravity score\s+7[\s\S]*Minimum 1 to 4 months/i);
    await shut(p);
    await pdf(p, 'Short report');
    assert.equal(got.length, 1);
    await close(p);
  });
  test('D16 a renamed statute keeps the count and says so', async () => {
    const p = await saved();
    await again(p, { rows: { [RETAIL]: { cite: '18 Pa.C.S. § 3929.9(a)' } } });
    await p.waitForSelector('.sheet .moved');
    const t = await words(p, '.sheet');
    assert.match(t, /The words of this line changed\./);
    assert.match(t, /Statute\s+Before\s+18 Pa\.C\.S\. § 3929\(a\)\(1\)\s+Now\s+18 Pa\.C\.S\. § 3929\.9\(a\)/i);
    await use(p);
    await tab(p, 'Case');
    assert.equal(await p.locator('.case .line').count(), 2);
    await close(p);
  });
  test('D16 a line that could be two: both are offered, none is chosen, and the count waits', async () => {
    const p = await saved();
    await again(p, {
      rows: { [RETAIL]: { desc: 'Theft from a store by a customer', ogs: '9' } },
      more: [[RETAIL, { desc: 'Theft from a store by an employee', ogs: '6' }]],
    });
    await p.waitForSelector('.sheet .picks');
    const t = await words(p, '.sheet');
    assert.match(t, /Theft from a store by a customer/);
    assert.match(t, /Theft from a store by an employee/);
    assert.equal(await p.locator('.sheet [role=radio][aria-checked=true]').count(), 0);
    assert.equal(await p.locator('.sheet .btn', { hasText: 'Use new results' }).isDisabled(), true);
    await p.locator('.sheet .btn', { hasText: 'Not now' }).click();
    await W.sheetGone(p);
    await tab(p, 'Case');
    assert.match(
      await words(p, '.case .asides'),
      /Retail theft[\s\S]*Not calculated\. This line could be one of several/,
    );
    assert.equal(await p.locator('.case .line:not(.asides .line)').count(), 1);
    await p.locator('.case .asides .link').click();
    await p.locator('.sheet [role=radio]', { hasText: 'by an employee' }).click();
    await use(p);
    await rest(500);
    const c = await kept(p);
    assert.deepEqual(
      c.charges.map(x => [x.uid, x.rec.ogs]),
      [
        ['a1', '18'],
        ['a3', '6'],
      ],
    );
    assert.equal(await p.locator('.case .asides').count(), 0);
    await close(p);
  });
  test('D16 Case says why a case waits and which figures it shows: a version that kept no figures, and a count that could be two lines', async () => {
    const p = await saved(),
      c = await stored(p);
    await W.later(p, {
      rows: { [RETAIL]: { desc: 'Theft from a store by a customer', ogs: '9' } },
      more: [[RETAIL, { desc: 'Theft from a store by an employee', ogs: '6' }]],
    });
    for (const [was, says, act] of [
      [
        { law: undefined, shown: undefined },
        /The list or the rules changed since this case was saved\. The version that saved it kept no figures, and the figures below are the new ones\./,
        'See what changed',
      ],
      /* Saved by the later version itself, with a count that an older window had put in. */
      [
        { law: { ...c.law, engine: 'a later version.' } },
        /The list has more than one line that a count of this case could be\. The count is not in the figures below\./,
        'Choose the line',
      ],
    ]) {
      await p.goto(url + '/none');
      await p.evaluate(
        x => {
          sessionStorage.clear();
          localStorage['colloquy2.current'] = JSON.stringify(x);
          localStorage['colloquy2.cases'] = JSON.stringify([x]);
        },
        { ...c, ...was },
      );
      p.trouble.length = 0;
      await p.goto(url);
      await p.waitForSelector('.sheet .picks');
      await p.locator('.sheet .btn', { hasText: 'Not now' }).click();
      await W.sheetGone(p);
      await tab(p, 'Case');
      assert.match(await words(p, '.case .notice.stop'), says);
      assert.equal(await p.locator('.case .line:not(.asides .line)').count(), 1);
      await p.locator('.case .notice.stop .link', { hasText: act }).click();
      await p.waitForSelector('.sheet .picks');
      await shut(p);
    }
    await close(p);
  });
  test('D16 a line that is gone: the count stays with its old figures, in no total, and is named in the preview', async () => {
    /* With a day of the offense, because the client summary waits for one. */
    const p = await saved(
      demo({ prs: '1', charges: [charge('a1', AGG), charge('a3', RETAIL)], dates: { offense: '2026-03-01' } }),
    );
    await again(p, { rows: { [RETAIL]: { removed: 1 } } });
    await p.waitForSelector('.sheet .moved');
    assert.match(
      await words(p, '.sheet'),
      /Retail theft[\s\S]*This version does not list this line\. The count stays in the case and is not calculated\. These are its earlier figures\.[\s\S]*Minimum 1 to 4 months/,
    );
    await use(p);
    await tab(p, 'Case');
    assert.match(
      await words(p, '.case .asides'),
      /Retail theft[\s\S]*Not calculated\.[\s\S]*Before: Minimum 1 to 4 months, Max 7 years/,
    );
    assert.match(await words(p, '.case .totals'), /Not calculated, so not in these totals: Retail theft/);
    await row(p, 'Client summary').click();
    await p.locator('.sheet .btn', { hasText: /^Save test PDF$/ }).waitFor();
    assert.match(await words(p, '.sheet'), /Charges\s+1 in the PDF, 1 not calculated \(Retail theft/);
    await unfoldSheet(p);
    assert.match(
      await words(p, '.sheet'),
      /In the PDF: 1[\s\S]*Aggravated assault[\s\S]*Not calculated: 1[\s\S]*Retail theft/,
    );
    await shut(p);
    /* Court view: with the totals, and with the plea list, which has nothing on this count. */
    const court = () => p.locator('.act', { hasText: 'Court view' }).click();
    await court();
    await toPlea(p);
    await p.getByRole('button', { name: 'Enter the hearing date' }).click();
    await p.locator('.sheet input[type=date]').first().fill('2026-12-28');
    await p.locator('.sheet').getByRole('button', { name: 'Save' }).click();
    await W.sheetGone(p);
    /* December 27, 2026: the plea page is there again by itself (52-court.mjs). It was opened a second time here. */
    await p.waitForSelector('.court');
    await rest(400);
    assert.match(
      await words(p, '.court .page:not([inert])'),
      /Not calculated: Retail theft[^.]*\. This list does not cover it\. Add its nature and possible sentence by hand\.[\s\S]*The nature of the charge/i,
    );
    await p.keyboard.press('ArrowLeft');
    await until(p, () =>
      /Not calculated: Retail theft/.test(document.querySelector('.court .page:not([inert])').textContent),
    );
    await p.keyboard.press('Escape');
    await p.waitForSelector('.court', { state: 'detached' });
    /* Only a person takes it out, and Undo brings it back. */
    await p.locator('.case .asides .danger').click();
    await p.waitForSelector('.case .asides', { state: 'detached' });
    await p.locator('.toast button', { hasText: 'Undo' }).click();
    await p.waitForSelector('.case .asides');
    await rest(500);
    assert.deepEqual(
      (await kept(p)).charges.map(x => x.uid),
      ['a1', 'a3'],
    );
    await close(p);
  });
  test('D16 a later version with the same lines and results asks nothing', async () => {
    const p = await saved();
    await again(p, {});
    await rest(900);
    assert.equal(await p.locator('.sheet').count(), 0);
    await tab(p, 'Case');
    assert.equal(await p.locator('.case .notice').count(), 0);
    await pdf(p, 'Short report');
    await close(p);
  });

  /* ---- how the new sheets look ---- */
  for (const [size, scheme, big] of SIZES)
    test(`D07 the sheets that ask hold together: ${size}, ${scheme}${
      big ? ', text at ' + big + '%' : ''
    }`, async () => {
      const p = await open(size, { scheme, big, worker: 'block' }),
        bad = [],
        measure = async name => {
          await rest(80);
          (await p.evaluate(`(${audit})(${big || 100})`)).forEach(x => bad.push(name + ': ' + x));
        },
        v = (by, at, was) => ({ by, at, was }),
        x = demo({ rev: 4, law: null, charges: [charge('a1', AGG, { dw: 'used' }), charge('a2', THEFT)] });
      x.split = [
        {
          id: 'prs',
          at: [],
          keys: ['prs', 'prsBasis', 'counts'],
          values: [v('w1', 1766599990000, { prs: '1' }), v('w2', 1766600000000, { prs: '3', prsBasis: 'record' })],
        },
        {
          id: 'charges/a1/facts/dw',
          at: ['charges', 'a1', 'facts'],
          keys: ['dw'],
          values: [v('w1', 1766599990000, { dw: 'used' }), v('w2', 1766600000000, { dw: 'possessed' })],
        },
      ];
      await p.evaluate(c => localStorage.setItem('colloquy2.current', JSON.stringify(c)), x);
      await p.reload();
      await p.waitForSelector('.sheet .picks');
      await measure('conflict');
      await shut(p);
      await tab(p, 'Case');
      await measure('case with a conflict');
      /* One line that is gone, one with a new score, and one that could be two. */
      const { split, ...c } = x,
        old = (uid, line) => ({ ...charge(uid, 0), spec: { offense: 1 }, line });
      c.id = 'demo2';
      c.charges.push(
        old('a3', '18 Pa.C.S. § 9999||Repealed offense|F-3|5'),
        old('a4', '18 Pa.C.S. § 3929(a)(1)||Retail theft-take merchandise (>$1,000/or firearm/motor vehicle)|F-3|5'),
      );
      await p.evaluate(c => {
        sessionStorage.clear();
        localStorage.clear();
        localStorage.setItem('colloquy2.current', JSON.stringify(c));
      }, c);
      await p.goto(url + '/none');
      await p.evaluate(c => {
        sessionStorage.clear();
        localStorage.clear();
        localStorage.setItem('colloquy2.current', JSON.stringify(c));
      }, c);
      p.trouble.length = 0;
      await p.goto(url);
      await p.waitForSelector('.sheet .moved');
      await measure('review');
      await use(p);
      await tab(p, 'Case');
      await measure('case with a count that is not calculated');
      await row(p, 'Earlier results').click();
      await p.waitForSelector('.sheet');
      await measure('earlier results');
      await shut(p);
      await row(p, 'Full report').click();
      await p.locator('.sheet .btn', { hasText: /^Save test PDF$/ }).waitFor();
      await measure('preview');
      if (bad.length) throw new Error(bad.length + ' problems\n   ' + [...new Set(bad)].slice(0, 22).join('\n   '));
      await close(p);
    });
};
