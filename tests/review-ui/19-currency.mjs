/* Item 19 [D13, D15, U01, U02, U04, U05]. How old this copy is, which changes in the law have passed since, the days that decide which law applies, and a copy whose parts do not fit.
   Every day here comes from an act or an order, not from the app: 204 Pa. Code § 303a.2(a)(3) (January 1, 2024); Act 18 of 2026 (December 26, 2026); Order No. 564 of August 3, 2026 (January 1, 2027); Act 87 of 2026 (January 20, 2027); Act 84 of 2026 (April 20, 2027); 12 C.F.R. § 314.1(b)(2) (October 1, 2027); Act 36 of 2026 (November 20, 2027). The rules were checked on December 23, 2026.
   DIST=dist-web adds the look for a newer copy. Those tests have a server of their own, which goes away, never answers or answers with a fault. Only Chromium keeps the app for use without a connection here: this build of WebKit has no service worker. */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { AGG, DUI, THEFT, charge, demo, kept, openAreas, seed } from './kit.mjs';
import { pdfText } from '../review/pdftext.mjs';

const CHILD = 1189, // § 6301(a)(1)(ii), a course of conduct of a sexual nature
  /* Retail theft, which can keep a person from work at a bank. The amounts for that change on October 1, 2027, by the day of the plea, 12 C.F.R. § 314.1(b)(2), and nobody can know them yet.
     Until December 27, 2026 Act 87 of 2026 stood here, which nobody had opened. It has been read since and reaches no figure and no line (tests/review-42.test.mjs). */
  BANK = 595,
  UNKNOWN = { offense: '2026-11-02', hearing: '2027-10-01' },
  KINDS = { short: 'Short report', full: 'Full report', client: 'Client summary' },
  /* Six changes after the check, with the words that the app has for each. The first three lie inside 60 days.
     Act 18 of 2026 starts on a Saturday or on the Monday after it. Which of the two is not settled, so the app names both days. */
  PASSED = [
    ['2026-12-26', 'December 26 or December 28, 2026', 'Police animals of the Office of Attorney General'],
    ['2027-01-01', 'January 1, 2027', 'What the court must ask before a plea'],
    ['2027-01-20', 'January 20, 2027', 'Reports of child sexual abuse material and hazing'],
    ['2027-04-20', 'April 20, 2027', 'Child Victim Recovery Fee after a conviction'],
    ['2027-10-01', 'October 1, 2027', 'Dollar limits for bank work are adjusted'],
    ['2027-11-20', 'November 20, 2027', 'Ignition interlock before the license comes back'],
  ],
  WHY = {
    gone: 'There is no connection to the address of the app.',
    slow: 'The server did not answer in time.',
    fault: 'The server answered with a fault.',
  };
const flat = t =>
  t
    .replace(/[\u200b\u2060]/g, '')
    .replace(/[\u00a0\s]+/g, ' ')
    .trim();

export default ({ test, open, tab, assert, close, court, pdf, shut, audit, SIZES, S, browser, eng, WEB, DIST }) => {
  const words = async (p, s) => flat(await p.locator(s).first().innerText()),
    line = p => words(p, '.ages p'),
    noon = d => new Date(d + 'T12:00'),
    /* Another day on the device, and the app started again. */
    on = async (p, day) => {
      await p.clock.setFixedTime(noon(day));
      await p.reload();
      await p.waitForSelector('.tabs');
    },
    sheet = async p => {
      await p.locator('.ages .link').click();
      await p.waitForSelector('.sheet');
      return words(p, '.sheet');
    },
    fold = (p, label) => p.locator('.sheet .fold', { hasText: label }).click(),
    dates = async p => {
      await tab(p, 'Case');
      await p.locator('[data-id="history"]').click();
      await p.waitForSelector('.sheet');
      return p.locator('.sheet');
    },
    save = async p => {
      await p.locator('.sheet .btn', { hasText: 'Save' }).click();
      await p.waitForSelector('.sheet', { state: 'detached' });
    },
    /* The card on work at a bank, opened from the Case page. */
    bank = async p => {
      await openAreas(p);
      await p.locator('button.row', { hasText: /^Work and public office/ }).click();
      await p.waitForSelector('.sheet');
      await fold(p, 'Banking');
      const t = await words(p, '.sheet .rule:has-text("Bank employment bar applies unless an exception fits")');
      await shut(p);
      return t;
    },
    /* The line of a charge on the Case page. */
    charges = async p => (await p.locator('.case .line').allInnerTexts()).map(flat),
    QUIET = WEB ? '' : ' No update check.',
    NUMBER = /\b\d+(?:–| to )\d+\b(?! months of probation)|\b\d+ (?:months?|years?|days)\b|\bOGS \d|\$\d/;

  test('D13 the line at the top says when the rules were checked, and its sheet does not call the law current', async () => {
    const p = await open('phone', { day: '2026-12-25' });
    assert.equal(await line(p), `Sources checked Dec. 23, 2026.${QUIET} Details`);
    let t = await sheet(p);
    assert.match(t, /Dates and changes in the law Sources checked December 23, 2026/);
    assert.match(t, /The app does not say that the law is current\./);
    assert.match(t, /No attorney|not yet approved by an attorney/);
    assert.match(t, /There is no charge in the open case yet\./);
    assert.match(
      t,
      WEB
        ? /The published copy is this one\. That says nothing about changes in the law\./
        : /This copy does not look for a newer one by itself\./,
    );
    await fold(p, 'Changes still ahead');
    t = await words(p, '.sheet');
    for (const [, day, title] of PASSED) {
      assert.ok(t.includes(title), title);
      assert.ok(t.includes(day), day);
    }
    await shut(p);
    /* Closed, the sheet hands the focus back to the button that opened it. */
    assert.equal(await p.evaluate(() => document.activeElement.closest('.ages') !== null), true);
    await close(p);
  });
  test('U02 the calendar day decides about the age: 60 days are not old, 61 are, and a day before the check stops', async () => {
    const p = await open('phone', { day: '2026-12-22' });
    assert.equal(await line(p), `Check the clock on this device.${QUIET} Details`);
    for (const [day, want] of [
      ['2026-12-23', /^Sources checked Dec\. 23, 2026\./],
      ['2026-12-25', /^Sources checked Dec\. 23, 2026\./],
      ['2026-12-26', /^One change in the law since the check on Dec\. 23, 2026\./],
      ['2027-01-01', /^2 changes in the law since the check on Dec\. 23, 2026\./],
      ['2027-02-21', /^\d changes in the law since the check on Dec\. 23, 2026\./],
      ['2027-02-22', /^\d changes in the law since the check on Dec\. 23, 2026, 61 days ago\./],
    ]) {
      await on(p, day);
      assert.match(await line(p), want, day);
      assert.equal(await p.locator('.ages.stop').count(), day < '2026-12-26' ? 0 : 1, day);
    }
    await close(p);
  });
  test('U02 a change passes while the app is open: the line says so without a new start', async () => {
    const p = await open('phone', { day: '2026-12-25' });
    assert.match(await line(p), /^Sources checked/);
    await p.clock.setFixedTime(noon('2026-12-26'));
    /* Taken up again, as a phone does when the app comes back to the front. */
    await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await p.waitForFunction(() => /One change in the law/.test(document.querySelector('.ages').innerText));
    await close(p);
  });

  /* ---- the day of the offense ---- */
  test('U04 an offense of December 31, 2023 gets no figure on any screen, and one of January 1, 2024 does', async () => {
    const p = await open('phone', { day: '2026-12-25' });
    await seed(p, demo({ charges: [charge('a1', AGG), charge('a2', THEFT)] }));
    let s = await dates(p);
    await s
      .locator('label', { hasText: /^Day of the offense/ })
      .locator('input')
      .fill('2024-01-01');
    await save(p);
    assert.match((await charges(p))[0], /48 to 60 months/);
    assert.match((await charges(p))[1], /\d+ to \d+ months/);
    /* One of the two offenses is a day older. */
    s = await dates(p);
    await s.locator('.fold', { hasText: 'Another day for one charge' }).click();
    await s.locator('label', { hasText: 'Charge 2' }).locator('input').fill('2023-12-31');
    await save(p);
    const [one, two] = await charges(p);
    assert.match(one, /48 to 60 months/);
    assert.match(two, /Outside this app/);
    assert.doesNotMatch(two.replace(/more than \$2,000 to \$25,000/, ''), NUMBER);
    const all = await words(p, 'main');
    assert.match(all, /Charge 2 is not calculated, because of the day of the offense\./);
    assert.match(all, /If convicted on charge 1/);
    assert.match(all, /Not in the totals: charge 2 \(not calculated for the day of the offense\)/);
    /* Its own page: the reason and the authority, no range, no matrix row, no list of consequences. */
    await p.locator('.case .line-main').nth(1).click();
    await p.waitForSelector('.detail');
    let d = await words(p, '.detail');
    assert.match(
      d,
      /The offense is from December 31, 2023\. The Eighth Edition covers offenses from January 1, 2024 on\./,
    );
    assert.match(d, /204 Pa\. Code §§ 303a\.2\(a\)\(3\), 303a\.8/);
    assert.equal(await p.locator('.detail .big').count(), 0);
    assert.equal(await p.locator('.detail .prs').count(), 0);
    assert.doesNotMatch(d, /If convicted Firearms|Chapter 303\b|§ 303\.\d/);
    /* The court view of the same charge. */
    await tab(p, 'Case');
    await court(p);
    await p.locator('.court [aria-label=Next]').click();
    await p.waitForFunction(() => /Charge 2 of 2/.test(document.querySelector('.court > header').innerText));
    d = await words(p, '.court .page:not([inert])');
    assert.match(d, /The offense is from December 31, 2023\./);
    assert.equal(await p.locator('.court .page:not([inert]) .big').count(), 0);
    await p.keyboard.press('Escape');
    /* The whole case from before the edition. */
    s = await dates(p);
    await s
      .locator('label', { hasText: /^Day of the offense/ })
      .locator('input')
      .fill('2023-06-01');
    await save(p);
    const none = await words(p, 'main');
    for (const x of await charges(p)) assert.match(x, /Outside this app/);
    assert.doesNotMatch(none, /If convicted|Exposure|Total exposure|Guideline range for the minimum|the other charges/);
    assert.match(none, /Charges 1 and 2 are not calculated, because of the day of the offense\. 204 Pa\. Code/);
    await close(p);
  });
  test('U01 a case that an earlier version saved with figures for an older offense shows them as earlier figures only', async () => {
    const p = await open('phone', { day: '2026-12-25' });
    await seed(p, demo({ dates: { offense: '2024-06-01' }, charges: [charge('a1', AGG), charge('a2', THEFT)] }));
    await tab(p, 'Case');
    await p.getByRole('button', { name: 'OK' }).click();
    await p.waitForTimeout(500);
    /* What a version without the check of the day left behind: the figures of both charges, and a day from 2023 on one of them. */
    const c = await kept(p);
    assert.equal(c.shown.charged.counts.length, 2);
    c.charges[1].facts.offenseDate = '2023-12-31';
    c.law = { ...c.law, app: '0.1.1', engine: 'another engine' };
    await seed(p, c);
    await p.waitForSelector('.sheet');
    const t = await words(p, '.sheet');
    assert.match(t, /The rules have changed/);
    assert.match(
      t,
      /The offense is from December 31, 2023\..* These are its earlier figures\. Standard range Minimum 2 to 5 months Longest sentence 7 years/,
    );
    assert.match(t, /No change: 1\. Aggravated assault/);
    /* Nothing reads as “none now.” */
    assert.doesNotMatch(t, /Now None/);
    await p.locator('.sheet .btn', { hasText: 'Use new results' }).click();
    await p.waitForSelector('.sheet', { state: 'detached' });
    await tab(p, 'Case');
    assert.match((await charges(p))[1], /Outside this app/);
    await close(p);
  });
  test('U04 a blank day of the offense stays blank: the screen asks for it and never takes the day of the device', async () => {
    const p = await open('phone', { day: '2027-12-01' });
    await seed(p, demo({ charges: [charge('a1', CHILD)] }));
    await tab(p, 'Case');
    const t = await sheet(p);
    assert.match(t, /Not entered: the day of the offense/);
    await shut(p);
    await tab(p, 'Case');
    assert.match(await words(p, '[data-id="history"]'), /No dates|Nothing entered|not known/i);
    assert.equal(((await kept(p)).dates || {}).offense || '', '');
    await close(p);
  });

  /* ---- a later text that nobody can know yet ---- */
  /* The amounts reach work at a bank and no figure, so the card stops and the totals stay. A law that reaches a figure is tested with a made-up act in tests/review-19.test.mjs. */
  test('U01 a later text that this copy does not hold stops its own card from its first day: September 30 against October 1, 2027', async () => {
    const p = await open('phone', { day: '2027-01-25' }),
      STOP =
        /This copy was checked on December 23, 2026 and does not hold the later text\. Do not rely on this for a plea or verdict on or after that day\./;
    for (const [hearing, stopped] of [
      ['2027-09-30', false],
      ['2027-10-01', true],
    ]) {
      await seed(p, demo({ dates: { offense: '2026-11-02', hearing }, charges: [charge('a1', BANK)] }));
      await tab(p, 'Case');
      assert.match(await words(p, '.totals'), /1 to 4 months/, hearing);
      assert.equal(await p.locator('.totals .notice.stop').count(), 0, hearing);
      const rule = await bank(p);
      assert.match(rule, stopped ? /^Bank employment .* fits Review/ : /^Bank employment .* fits Depends/, hearing);
      assert.equal(STOP.test(rule), stopped, hearing);
    }
    await close(p);
  });
  test('U04 the day of the license step decides the interlock, and the day of sentencing does not', async () => {
    const p = await open('phone', { day: '2026-12-25' });
    for (const [step, sentencing, want, change] of [
      ['2027-11-19', '2028-02-01', /Applies/, false],
      ['2027-11-22', '2026-12-30', /Review/, true],
      ['', '2028-02-01', /Applies/, false],
    ]) {
      await seed(
        p,
        demo({ dates: { offense: '2026-08-12', sentencing }, charges: [charge('a1', DUI, { restoration: step })] }),
      );
      await tab(p, 'Case');
      await openAreas(p);
      await p.locator('button.row', { hasText: /^Driving/ }).click();
      await p.waitForSelector('.sheet');
      const rule = p.locator('.sheet .rule', { hasText: '1 year of ignition interlock before full license' }).first(),
        t = flat(await rule.innerText()),
        at = `${step || 'blank'}, sentenced ${sentencing}`;
      assert.match(t, want, at);
      assert.equal(/the law changes on November 20, 2027, by the day of the license step/.test(t), change, at);
      /* Each rule says that it is a draft, with its own version. */
      assert.match(t, /Draft, version [0-9a-f]{8}\./, at);
      await shut(p);
    }
    await close(p);
  });

  /* ---- a copy whose parts do not fit ---- */
  test('U01 rules that the calculator was not built with give no figure, no tab and no silent result', async () => {
    const p = await open('phone', { worker: 'block', day: '2026-12-25' });
    await seed(p, demo({ charges: [charge('a1', AGG)] }));
    /* One word of one rule is changed in the file that the browser gets, as if an old rules file stood beside a new calculator. */
    const chunk = fs.readdirSync(DIST + '/assets').find(f => /^index-.*\.js$/.test(f)),
      code = fs.readFileSync(`${DIST}/assets/${chunk}`, 'utf8'),
      was = '1 year of ignition interlock before full license restoration';
    assert.equal(code.split(was).length, 2, 'the title of the rule stands once in the file');
    await p.route('**/' + chunk, r =>
      r.fulfill({ contentType: 'text/javascript', body: code.replace(was, was.replace('1 year', '2 years')) }),
    );
    await p.reload();
    await p.waitForSelector('.crash');
    const t = await words(p, 'body');
    assert.match(t, /Nothing is calculated in this copy/);
    assert.match(t, /Its rules and its calculator come from different versions/);
    assert.match(t, /The file that does not fit: rules\/driving\.json\./);
    assert.equal(await p.locator('.tabs').count(), 0);
    assert.doesNotMatch(t, NUMBER);
    assert.deepEqual((await p.evaluate(`(${audit})(100)`)).slice(0, 5), [], 'the page itself holds together');
    /* The case is still there once a whole copy is loaded. */
    await p.unroute('**/' + chunk);
    await p.getByRole('button', { name: 'Load the app again' }).click();
    await p.waitForSelector('.tabs');
    await tab(p, 'Case');
    assert.match((await charges(p))[0], /Aggravated assault.*48 to 60 months/);
    await close(p);
  });

  /* ---- the longest line in every window ---- */
  for (const [size, scheme, big] of SIZES)
    test(`the longest line at the top covers nothing: ${size}, ${scheme}${
      big ? ', text at ' + big + '%' : ''
    }`, async () => {
      const p = await open(size, { scheme, big, day: '2027-12-01' }),
        bad = [],
        see = async name => {
          await p.waitForTimeout(60);
          (await p.evaluate(`(${audit})(${big || 100})`)).forEach(x => bad.push(name + ': ' + x));
        };
      await seed(
        p,
        demo({
          dates: { offense: '2027-11-22' },
          charges: [charge('a1', CHILD), charge('a2', DUI), charge('a3', THEFT, { offenseDate: '2023-12-31' })],
        }),
      );
      if (big)
        await p.evaluate(n => document.documentElement.style.setProperty('font-size', n + '%', 'important'), big);
      /* On a narrow screen the number of days stands only behind Details. The day of the check stays in the line. */
      const narrow = await p.evaluate(() => {
        const line = document.querySelector('.ages'),
          s = getComputedStyle(line);
        return (
          line.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) <=
          23 * parseFloat(getComputedStyle(document.documentElement).fontSize)
        );
      });
      assert.match(
        await line(p),
        narrow
          ? /^\d\d changes in the law since the check on Dec\. 23, 2026\. Details$/
          : /^\d\d changes in the law since the check on Dec\. 23, 2026, 343 days ago\./,
      );
      for (const t of ['Charges', 'Case', 'Guide']) {
        await tab(p, t);
        await see(t);
        /* The first heading lies below the line, not behind it. */
        const [end, start] = await p.evaluate(() => [
          document.querySelector('.tops').getBoundingClientRect().bottom,
          document.querySelector('.screen h1').getBoundingClientRect().top,
        ]);
        assert.ok(start >= end - 1, `${t}: the heading starts at ${start}, the line ends at ${end}`);
      }
      await tab(p, 'Case');
      await p.locator('.case .line-main').nth(2).click();
      await p.waitForSelector('.detail');
      await see('a charge from 2023');
      await tab(p, 'Case');
      await dates(p);
      await p.locator('.sheet .fold', { hasText: 'Another day for one charge' }).click();
      await see('the days of each charge');
      await shut(p);
      await sheet(p);
      for (const f of ['Compared with this case', 'In force since the check', 'Decisions and drafts to watch'])
        await fold(p, f);
      await see('dates and changes');
      assert.match(await words(p, '.sheet'), /That was 343 days ago\./);
      await shut(p);
      await court(p);
      await see('court view');
      if (bad.length) throw new Error(bad.length + ' problems\n   ' + [...new Set(bad)].slice(0, 22).join('\n   '));
      await close(p);
    });

  if (!WEB) return;

  /* ---- the look for a newer copy, with a server that fails ---- */
  /* mode: ok, gone (the connection breaks), slow (no answer comes) or fault (503). release: what the server says is published, or its own. */
  async function site() {
    const now = { mode: 'ok', release: '', asked: 0 },
      open = new Set(),
      T = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', json: 'application/json' },
      srv = http.createServer((q, r) => {
        const f = decodeURI(q.url.split('?')[0]).slice(1) || 'index.html';
        if (f === 'version.json') now.asked++;
        if (now.mode === 'gone') return q.socket.destroy();
        if (now.mode === 'slow') return;
        if (now.mode === 'fault') return r.writeHead(503).end('Error 503');
        fs.readFile(path.join(DIST, f), (e, d) => {
          r.writeHead(e ? 404 : 200, { 'content-type': T[f.split('.').pop()] || 'application/octet-stream' });
          r.end(f === 'version.json' && now.release ? JSON.stringify({ release: now.release }) : d);
        });
      });
    srv.on('connection', s => open.add(s) && s.on('close', () => open.delete(s)).on('error', () => {}));
    await new Promise(done => srv.listen(0, '127.0.0.1', done));
    now.url = `http://127.0.0.1:${srv.address().port}/`;
    now.close = () => {
      srv.close();
      open.forEach(s => s.destroy());
    };
    return now;
  }
  async function visit(at, day, worker = 'allow') {
    const c = await browser.newContext({
        viewport: { width: S.phone[0], height: S.phone[1] },
        hasTouch: true,
        reducedMotion: 'reduce',
        acceptDownloads: true,
        serviceWorkers: worker,
      }),
      p = await c.newPage();
    p.setDefaultTimeout(12000);
    await p.clock.setFixedTime(noon(day));
    p.trouble = [];
    p.away = [];
    p.on('pageerror', e => p.trouble.push(e.message));
    /* The browser itself notes every request that fails, and here they are meant to. */
    p.on('console', m => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && p.trouble.push(m.text()));
    p.on('request', r => !r.url().startsWith(at.url) && !/^(data|blob):/.test(r.url()) && p.away.push(r.url()));
    await p.goto(at.url);
    await p.waitForSelector('.tabs');
    return p;
  }
  const says = (p, re) =>
      p.waitForFunction(
        ([s, f]) =>
          new RegExp(s, f).test(
            document
              .querySelector('.ages')
              .innerText.replace(/[\u200b\u2060]/g, '')
              .replace(/[\u00a0\s]+/g, ' ')
              .trim(),
          ),
        [re.source, re.flags],
      ),
    again = p => p.evaluate(() => dispatchEvent(new Event('online')));

  test('U02 a look that fails while the app is open is said, never read as “no change,” and leaves the app readable', async () => {
    const at = await site(),
      p = await visit(at, '2026-12-25', 'block');
    await says(p, /^Sources checked Dec\. 23, 2026\. Details$/);
    assert.equal(at.asked, 1, 'one question at the start');
    for (const mode of ['fault', 'gone', 'slow']) {
      at.mode = mode;
      await again(p);
      await says(p, /^Updates could not be checked\. This copy was checked on Dec\. 23, 2026\. Details$/);
      const t = await sheet(p);
      assert.ok(
        t.includes(`Updates could not be checked. This copy was checked on December 23, 2026. ${WHY[mode]}`),
        mode + ': ' + t.slice(0, 300),
      );
      assert.match(t, /The last look that worked was on December 25, 2026\./);
      assert.doesNotMatch(t, /no change|up to date/i);
      await shut(p);
      /* The app still answers. */
      await tab(p, 'Charges');
      await p.fill('input[type=search]', '2702(a)(1)');
      await p.locator('.results .line-main').first().waitFor();
      at.mode = 'ok';
      await again(p);
      await says(p, /^Sources checked Dec\. 23, 2026\. Details$/);
    }
    at.close();
    await close(p);
  });
  test('U02 a newer copy that has been published is said, and one button loads it', async () => {
    const at = await site(),
      p = await visit(at, '2026-12-25', 'block');
    await says(p, /^Sources checked/);
    at.release = '0123456789abcdef';
    await again(p);
    await says(p, /^A newer copy has been published\. Load it before you rely on this one\. Details$/);
    await sheet(p);
    at.release = '';
    await Promise.all([p.waitForEvent('load'), p.getByRole('button', { name: 'Load the newer copy' }).click()]);
    await says(p, /^Sources checked Dec\. 23, 2026\. Details$/);
    /* An answer that cannot be read is no answer. */
    at.release = 'x';
    await p.route('**/version.json', r => r.fulfill({ contentType: 'application/json', body: '<html>' }));
    await again(p);
    await says(p, /^Updates could not be checked\./);
    at.close();
    await close(p);
  });

  if (eng !== 'chromium') return;
  /* Online once, so that the browser keeps the app. Then the server fails, a known change passes, and the app is started again. */
  const warm = async at => {
    const p = await visit(at, '2026-12-25');
    await p.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
    return p;
  };
  for (const mode of ['gone', 'fault', 'slow'])
    test(`U02 started online, then ${
      { gone: 'without a connection', fault: 'with a fault on the server', slow: 'with a server that never answers' }[
        mode
      ]
    }: each known change that passed is said beside the failed look`, async () => {
      const at = await site(),
        p = await warm(at);
      await seed(p, demo({ dates: UNKNOWN, charges: [charge('a1', BANK), charge('a2', AGG)] }));
      at.mode = mode;
      /* A server that never answers costs seven seconds at each start, so there the three changes inside 60 days are enough. */
      const list = mode === 'slow' ? PASSED.slice(0, 3) : PASSED;
      for (const [day, named, title] of list) {
        await on(p, day);
        await says(
          p,
          /^(One change|\d+ changes) in the law since the check on Dec\. 23, 2026(, \d+ days ago)?\. Updates could not be checked\. Details$/,
        );
        const t = await sheet(p);
        assert.ok(t.includes(WHY[mode]), day + ': ' + WHY[mode]);
        assert.ok(t.includes(`${title}, ${named}`), `${day}: ${title}`);
        await shut(p);
        /* Nothing that the later law reaches stands as settled, and the rest can still be read. */
        await tab(p, 'Case');
        const c = await charges(p);
        assert.equal(c.length, 2);
        assert.match(await words(p, '.totals'), /\d+ to \d+ months/);
        assert.match(await bank(p), /fits Review.*does not hold the later text/);
      }
      at.close();
      await close(p);
    });
  test('U02 all three reports made without a connection carry the failed look, the change that passed and the open point', async () => {
    const at = await site(),
      p = await warm(at);
    await seed(
      p,
      demo({
        dates: UNKNOWN,
        charges: [charge('a1', BANK)],
        profile: { licensed: true, boards: ['job:banking'] },
      }),
    );
    at.mode = 'gone';
    await on(p, '2027-01-25');
    await tab(p, 'Case');
    for (const [kind, label] of Object.entries(KINDS)) {
      const list = pdfText(fs.readFileSync(await (await pdf(p, label)).path())).map(flat);
      assert.ok(list.length > 0, kind);
      list.forEach((t, i) =>
        assert.match(
          t,
          /4 changes in the law since the check on Dec\. 23, 2026\. Updates could not be checked\./,
          `${kind}, page ${i + 1}`,
        ),
      );
      assert.match(
        list.join(' '),
        {
          short: /does not hold the law for that day/,
          full: /does not hold the later text/,
          client: /Ask your lawyer before you rely on it/,
        }[kind],
        kind,
      );
    }
    at.close();
    await close(p);
  });
};
