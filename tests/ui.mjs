/* The app in real browser engines: WebKit (iPhone, iPad) and Chromium (Android). Needs a fresh `npm run build`.
   usage: node tests/ui.mjs [webkit|chromium] [only-regex]   With no engine, both run side by side. PAGES=2 opens fewer pages at a time, for a busy computer.
   DIST=dist-web runs it on the public test version (npm run build:web), with the tests of its line at the top and of the browser's Back.
   START=<address> is for a copy that does not stand beside the start page: its link is that address, and a frame around it keeps the link.
   DAY=2027-11-20 sets the clock of every page to that day. The line at the top says more once a change in the law has passed. */
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { ends, onDay, openScore, showAll, unfold, unfoldSheet } from './review-ui/kit.mjs';
const eng = process.argv[2],
  only = new RegExp(process.argv[3] || '.');
if (!eng) {
  const run = (e, part) =>
    new Promise(r => {
      const c = spawn(process.execPath, [import.meta.filename, e, part], { stdio: 'inherit' });
      c.on('exit', r);
    });
  const codes = await Promise.all(
    [
      ['webkit', '^(?!screens)'],
      ['webkit', '^screens.*light'],
      ['webkit', '^screens(?!.*light)'],
      ['chromium', '.'],
    ].map(([e, part]) => run(e, process.argv[3] || part)),
  );
  process.exit(codes.some(Boolean) ? 1 : 0);
}
const pw = await import('playwright'),
  DIST = process.env.DIST || 'dist',
  WEB = DIST !== 'dist',
  FRONT = process.env.START || '../',
  T = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.woff2': 'font/woff2',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.webmanifest': 'application/manifest+json',
  };
const srv = http
  .createServer((q, r) => {
    const f = path.join(DIST, q.url === '/' ? 'index.html' : decodeURI(q.url.split('?')[0]));
    fs.readFile(f, (e, d) => {
      r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || '' });
      r.end(d);
    });
  })
  .listen(0);
await new Promise(r => srv.on('listening', r));
const url = 'http://localhost:' + srv.address().port,
  browser = await pw[eng].launch();
/* width, height, and the room the clock and the home bar take */
const S = {
  phone: [390, 844, 59, 34],
  small: [320, 568, 20, 0],
  land: [844, 390, 0, 21],
  maxland: [932, 430, 0, 21],
  ipad: [1194, 834, 24, 20],
  ipadp: [820, 1180, 24, 20],
  fold: [673, 841, 24, 16],
  desk: [1440, 900, 0, 0],
};
const jobs = [],
  test = (name, fn) => only.test(name) && jobs.push([name, fn]);

async function open(size = 'phone', o = {}) {
  const c = await browser.newContext({
      viewport: { width: S[size][0], height: S[size][1] },
      colorScheme: o.scheme || 'light',
      hasTouch: true,
      reducedMotion: 'reduce',
      acceptDownloads: true,
      serviceWorkers: o.worker || 'allow',
    }),
    p = await c.newPage();
  p.setDefaultTimeout(9000);
  if (o.day || process.env.DAY) await p.clock.setFixedTime(new Date((o.day || process.env.DAY) + 'T12:00'));
  p.trouble = [];
  p.away = [];
  p.on('pageerror', e => p.trouble.push(e.message));
  p.on('console', m => m.type() === 'error' && p.trouble.push(m.text()));
  p.on('request', r => {
    if (!r.url().startsWith(url) && !/^(data|blob):/.test(r.url())) p.away.push(r.url());
  });
  await p.addInitScript(
    ([t, u, big]) =>
      document.addEventListener('DOMContentLoaded', () => {
        const s = document.documentElement.style;
        s.setProperty('--safe-area-inset-top', t + 'px');
        s.setProperty('--safe-area-inset-bottom', u + 'px');
        if (big) s.setProperty('font-size', big + '%', 'important');
      }),
    [S[size][2], S[size][3], o.big],
  );
  await p.goto(url);
  await p.waitForSelector('.tabs');
  if (o.big)
    await p.evaluate(n => document.documentElement.style.setProperty('font-size', n + '%', 'important'), o.big);
  return p;
}
const tab = (p, t) => p.locator('.tabs button', { hasText: t }).click();
const find = (p, q) => p.fill('input[type=search]', q);
async function add(p, q, n = 0) {
  await tab(p, 'Charges');
  await find(p, q);
  await showAll(p);
  await p.locator('.results .add').nth(n).click();
}
async function look(p, q, n = 0) {
  await tab(p, 'Charges');
  await find(p, q);
  await showAll(p);
  await p.locator('.results .line-main').nth(n).click();
  await p.waitForSelector('.detail');
}
const text = async (p, s) => (await p.locator(s).first().innerText()).replace(/\u2060/g, '').replace(/\u00a0/g, ' ');
const plainOf = t => t.replace(/\s+/g, ' ').trim();
const shut = async p => {
  await p.keyboard.press('Escape');
  await p.waitForSelector('.sheet', { state: 'detached' });
};
/* The Yes beside a private question. Citizenship is asked the plain way round since December 28, 2026 (“Not a U.S. citizen, or not sure” was a double negative), so there the answer that leads to the immigration rules is No. */
const NO = /^Not a U\.S/;
const ASKED = [
  [NO, 'noncitizen'],
  [/firearms/, 'gun'],
  [/^Licensed/, 'licensed'],
  [/^Custody/, 'family'],
  [/children/, 'children'],
];
const says = (p, x, word = 'Yes') =>
  p
    .locator(`.sheet [data-id=ask-${ASKED.find(([re]) => re.test(x))[1]}]`)
    .getByRole('radio', { name: word, exact: true });
const about = async (p, chips, board) => {
  await p.locator('[data-id=about]').click();
  for (const x of chips) await says(p, x, NO.test(x) ? 'No' : 'Yes').click();
  for (const b of [].concat(board || []))
    await p
      .locator('.sheet')
      .getByLabel(/^License or job/)
      .selectOption(b);
  await p.locator('.sheet .btn', { hasText: 'Save' }).click();
  await p.waitForSelector('.sheet', { state: 'detached' });
};
const court = async p => {
  await p.locator('.act', { hasText: 'Court view' }).click();
  await p.waitForSelector('.court');
};
const row = (p, t) => p.locator('button.row', { hasText: t });
/* New work stays in its window until someone presses Keep. */
const keepIt = async p => {
  await tab(p, 'Case');
  await p.getByRole('button', { name: 'Keep on this device' }).click();
  await p.waitForSelector('[data-kept=device]');
};
/* A report button opens the preview. The PDF is made by the button at its end. */
const pdf = async (p, label) => {
  const d = p.waitForEvent('download');
  await row(p, label).click();
  await p.locator('.sheet .btn', { hasText: /^Save test PDF$/ }).click();
  const f = await d;
  await p.waitForSelector('.sheet', { state: 'detached' });
  return f;
};
/* The case score of a case with more than one charge. The first one applies at once. For another one the sheet names the charges it reaches, then takes a yes. */
const score = async (p, n) => {
  await openScore(p);
  const first = !(await p.locator('.prs [aria-checked=true]').count());
  await p.locator('.prs button').nth(n).click();
  if (first) return;
  await p.locator('.sheet .btn', { hasText: /^Change \d+ charges/ }).click();
  await p.waitForSelector('.sheet', { state: 'detached' });
};
async function close(p) {
  assert.deepEqual(p.trouble, [], 'page errors');
  assert.deepEqual(p.away, [], 'requests that left the device');
  await p.context().close();
}

/* ---- tasks ---- */
test('look up a charge and read its range', async () => {
  const p = await open();
  await look(p, '2702(a)(1)');
  assert.match(await text(p, '.charge-head h1'), /Aggravated assault/);
  await p.locator('.prs button').nth(2).click();
  assert.equal(await text(p, '.big strong'), '60–72');
  await unfold(p, 'facts', 'sources');
  await p.getByRole('switch', { name: /Attempt/ }).check();
  assert.match(await text(p, '.facts'), /17/);
  await p.getByRole('switch', { name: /Attempt/ }).uncheck();
  await p.getByRole('radio', { name: 'Used' }).click();
  assert.match(await text(p, '.facts'), /21/);
  await p.locator('.weapon').getByRole('radio', { name: /^No\b/ }).click();
  assert.match(await text(p, '.detail [data-part=sources]'), /9714/);
  await close(p);
});
test('two windows of one browser keep the same case', async () => {
  const p = await open(),
    q = await p.context().newPage(),
    kept = w => w.evaluate(() => JSON.parse(localStorage.getItem('colloquy2.current')).charges.length),
    shows = (w, t) => w.waitForFunction(x => document.querySelector('.pane.main, main').innerText.includes(x), t);
  q.setDefaultTimeout(9000);
  await q.goto(url);
  await q.waitForSelector('.tabs');
  await add(p, '2702(a)(1)');
  await keepIt(p);
  /* The other window lists it and does not open it by itself. */
  await tab(q, 'Case');
  assert.equal(await q.locator('.line').count(), 0);
  await q.getByLabel('Saved cases').click();
  await q.locator('.sheet .line-main', { hasText: '1 charge' }).click();
  await shows(q, 'Aggravated assault');
  await add(q, '3921');
  await q.waitForFunction(() => JSON.parse(localStorage.getItem('colloquy2.current')).charges.length === 2);
  /* A window that was only looked at must not write its older copy when it is left. */
  await p.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await p.waitForTimeout(80);
  assert.equal(await kept(p), 2);
  await tab(p, 'Case');
  await shows(p, 'Theft');
  /* Erasing in one empties the other. */
  await tab(q, 'Case');
  await shows(q, 'Theft');
  await tab(p, 'Guide');
  await row(p, 'Privacy').click();
  await p.locator('.sheet .btn', { hasText: 'Erase saved data' }).click();
  await p.locator('.sheet .btn.red').click();
  await q.waitForFunction(() => !/Theft|Aggravated assault/.test(document.body.innerText));
  await q.close();
  await close(p);
});
test('words typed the instant the app appears are searched', async () => {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 } }),
    p = await c.newPage();
  p.trouble = [];
  p.away = [];
  p.setDefaultTimeout(5000);
  await p.addInitScript(() => {
    new MutationObserver((_, me) => {
      const i = document.querySelector('input[type=search]');
      if (!i) return;
      me.disconnect();
      i.value = 'burglary';
      i.dispatchEvent(new Event('input', { bubbles: true }));
    }).observe(document, { childList: true, subtree: true });
  });
  await p.goto(url);
  await p.waitForSelector('.hit');
  assert.match(await text(p, '.hit h2'), /3502/);
  await close(p);
});
test('no line of the page shows under the tab bar or a sheet', async () => {
  for (const size of ['phone', 'land']) {
    const p = await open(size),
      past = s => p.evaluate(s => document.querySelector(s).getBoundingClientRect().bottom - innerHeight, s);
    assert.equal(await past('.tabs'), 1, size);
    await tab(p, 'Case');
    await p.locator('[data-id=about]').click();
    await p.waitForSelector('.sheet');
    assert.equal(await past('.sheet'), 1, size + ' sheet');
    await close(p);
  }
});
test('nicknames, numbers and typing mistakes find the charge', async () => {
  const p = await open();
  for (const [q, want] of [
    ['6105', /6105/],
    ['pwid fentanyl', /780-113\(a\)\(30\)/],
    ['REAP', /2705/],
    ['agravated asault', /2702/],
    ['75 3802', /3802/],
    ['ewoc', /4304/],
  ]) {
    await find(p, q);
    /* Since December 28, 2026 a long list stands closed under its section numbers. The first of them is the first result. */
    await p.waitForSelector('.hit h2, .by-cite h2');
    assert.match(await text(p, '.hit h2, .by-cite h2'), want, q);
  }
  await find(p, 'zzzzqq');
  assert.match(await text(p, '.count'), /No lines/);
  await find(p, '18 9999');
  await p.waitForSelector('.empty');
  /* A subsection the list does not have is answered with the nearest one above it, and the screen says so. */
  await find(p, '75 3735(a)(1)(iii)');
  await p.waitForSelector('.hint');
  assert.equal(
    (await p.locator('.hint').innerText()).replace(/\u2060/g, '').replace(/\s+/g, ' '),
    'No exact match. Related sections are shown for reference. You entered § 3735(a)(1)(iii). These are the lines under § 3735(a)(1). Open one to check it before you add it.',
  );
  assert.equal(await p.locator('.line').count(), 2);
  await find(p, '780-115');
  await p.getByText('63 lines').waitFor();
  await close(p);
});
test('“Search for” shows every line again, whatever the list was narrowed to', async () => {
  const p = await open();
  await find(p, 'durg delivery');
  await p.waitForSelector('.hint');
  assert.match(await text(p, '.hint'), /Showing results for drug delivery\. Search for durg delivery/);
  await p.locator('.chip', { hasText: 'Cocaine' }).click();
  assert.equal(await p.locator('.chip[aria-pressed=true]').count(), 1);
  await p.locator('.hint .link').click();
  await p.waitForSelector('.hint', { state: 'detached' });
  assert.equal(await p.locator('.chip[aria-pressed=true]').count(), 0);
  /* The number of lines stands on “Not known” since December 28, 2026, not above the question too. */
  assert.match(await text(p, '[data-id=show-all]'), /\d+ lines/);
  /* A list this long asks which drug before it shows a line. “Not known” shows them all. */
  assert.equal(await p.locator('.line').count(), 0);
  await p.locator('[data-id=show-all]').click();
  assert.ok((await p.locator('.line').count()) > 30);
  await close(p);
});
test('the chips of a list add up to its lines, and each shows as many as it says', async () => {
  const p = await open(),
    /* While a long list asks its question, the number of lines stands on “Not known”, since December 28, 2026. */
    lines = async () => parseInt((await text(p, '.count, [data-id=show-all]')).replace(/^\D+/, ''));
  for (const q of ['780-113', 'theft', 'dui']) {
    await find(p, q);
    await p.waitForSelector('.chip');
    const all = await lines(),
      chips = p.locator('.chip');
    let sum = 0;
    for (let i = 0; i < (await chips.count()); i++) {
      await chips.nth(i).click();
      sum += await lines();
      await chips.nth(i).click();
    }
    assert.equal(sum, all, q);
  }
  await close(p);
});
test('older and newer listings carry their dates', async () => {
  const p = await open();
  await find(p, 'promoting prostitution');
  await showAll(p);
  await p.waitForSelector('.dated');
  const t = (await p.locator('.dated').allInnerTexts()).join('|');
  assert.match(t, /Through Sept\. 17, 2026/);
  assert.match(t, /From Sept\. 18, 2026/);
  await close(p);
});
test('build a case, count charges, keep it, delete it, undo', async () => {
  const p = await open();
  await add(p, '2702(a)(1)');
  await add(p, 'dui 2nd offense highest');
  await add(p, 'retail theft');
  await tab(p, 'Case');
  assert.equal(await p.locator('.line').count(), 3);
  await score(p, 1);
  const all = await text(p, '.totals');
  await ends(p, 0, 'Withdrawn or dismissed');
  assert.notEqual(await text(p, '.totals'), all);
  assert.match(await text(p, '.totals'), /Not in the totals: charge 1 \(withdrawn or dismissed\)\./);
  await ends(p, 0, 'Convicted, or still open');
  assert.equal(await text(p, '.totals'), all);
  await p.fill('input[type=text]', 'Sample A');
  await keepIt(p);
  await p.waitForTimeout(400);
  await p.reload();
  await p.waitForSelector('.tabs');
  await tab(p, 'Case');
  assert.match(await text(p, '.large h1'), /Sample A/);
  assert.equal(await p.locator('.line').count(), 3);
  await p.getByLabel('New case').click();
  assert.equal(await p.locator('.line').count(), 0);
  await p.getByLabel('Saved cases').click();
  await p.locator('.sheet .line-main').click();
  await p.waitForSelector('.sheet', { state: 'detached' });
  assert.equal(await p.locator('.line').count(), 3);
  await p.getByLabel('Saved cases').click();
  await p.getByLabel('Delete Sample A').click();
  assert.match(await text(p, '.sheet .line'), /Deleted/);
  await p.getByLabel('Undo, Sample A').click();
  await p.waitForSelector('[aria-label="Delete Sample A"]');
  await p.getByLabel('Delete Sample A').click();
  await shut(p);
  await p.getByLabel('Saved cases').click();
  assert.match(await text(p, '.sheet'), /No case is kept on this device/);
  await close(p);
});
test('a case of version 0.1.2 opens on the right charge after the list changes, and a charge that left the list stays', async () => {
  const p = await open(),
    fact = { inchoate: false, dw: 'none', school: false, gang: false, gangConfirmed: false, dv: false, underlying: '' },
    /* As that version wrote it: a number that no longer fits, with the words of the line. */
    one = (uid, line) => ({ uid, spec: { offense: 635 }, line, facts: fact, own: null, counted: true });
  /* A line of the listing. Since December 27 a search for retail theft alone begins with the summary offense, which the listing does not have [C01]. */
  await add(p, 'retail theft 3rd offense');
  await p.waitForFunction(() => sessionStorage['colloquy2.current']);
  const { line } = await p.evaluate(() => JSON.parse(sessionStorage['colloquy2.current']).charges[0]),
    c = {
      id: 'demo-d',
      label: 'Sample D',
      prs: '1',
      charges: [one('a1', line), one('a2', '18 Pa.C.S. § 9999||Repealed offense|F-3|5')],
      offer: null,
      side: 'charged',
      profile: {},
      page: 0,
      updated: 1,
    };
  await p.goto(url + '/none');
  await p.evaluate(x => {
    sessionStorage.clear();
    localStorage['colloquy2.current'] = JSON.stringify(x);
    localStorage['colloquy2.cases'] = JSON.stringify([x]);
  }, c);
  p.trouble.length = 0;
  await p.goto(url);
  await p.waitForSelector('.tabs');
  /* The earlier results come first, because one count has none now. */
  await p.waitForSelector('.sheet');
  assert.match(await text(p, '.sheet'), /Repealed offense[\s\S]*This version does not list this line/);
  await p.locator('.sheet .btn', { hasText: 'Use new results' }).click();
  await p.waitForSelector('.sheet', { state: 'detached' });
  await tab(p, 'Case');
  const shows = async () => {
    assert.equal(await p.locator('.case .line').count(), 2);
    assert.match(await text(p, '.case .line >> nth=0'), /Retail theft/);
    assert.match(
      await text(p, '.asides .line'),
      /Repealed offense[\s\S]*Not calculated\. This version of the app does not list this line/,
    );
    assert.match(await text(p, '.totals'), /Not calculated, so not in these totals: .*Repealed offense/);
  };
  await shows();
  /* It stays after another start too. */
  await p.waitForTimeout(400);
  await p.reload();
  await p.waitForSelector('.tabs');
  await tab(p, 'Case');
  await shows();
  await close(p);
});
test('damaged saved data never stops the app from opening', async () => {
  const p = await open();
  await p.goto(url + '/none');
  await p.evaluate(() => {
    localStorage['colloquy2.current'] = '{"charges":[{"x":1}]}';
    localStorage['colloquy2.cases'] = '[null,{"id":1},7]';
    localStorage['colloquy2.recents'] = '["nonsense",3]';
    localStorage['colloquy2.place'] = '{"at":' + Date.now() + ',"tab":"nowhere","open":{"spec":7},"court":true}';
  });
  p.trouble.length = 0;
  await p.goto(url);
  await p.waitForSelector('.tabs');
  await look(p, 'burglary');
  await close(p);
});
test('client details move the right rows to the top', async () => {
  const p = await open();
  await add(p, '2702(a)(1)');
  await tab(p, 'Case');
  await about(
    p,
    ['Not a U.S. citizen', 'Owns firearms', 'Licensed or regulated work', 'Custody case'],
    ['nursing', 'job:ems', 'job:rideshare'],
  );
  /* Since the repair of December 27 the closed row counts the private answers and never names them, because someone beside the person can read it [C04]. The answers themselves stand in the sheet. */
  assert.equal(plainOf(await text(p, '[data-id=about]')), 'About the defendant 4 private answers saved');
  await p.locator('[data-id=about]').click();
  for (const x of ['Not a U.S. citizen', 'Owns firearms', 'Licensed or regulated work', 'Custody case'])
    assert.equal(await says(p, x, NO.test(x) ? 'No' : 'Yes').getAttribute('aria-checked'), 'true', x);
  for (const w of [/Nursing/, /EMS certification/, /Ride-share driving/i]) assert.match(await text(p, '.sheet'), w);
  await shut(p);
  const rows = await text(p, 'section:has(> h2:text-is("For this defendant"))');
  for (const w of ['Immigration', 'Firearms', 'Nursing', 'Child custody']) assert.match(rows, new RegExp(w));
  assert.match(rows, /Pennsylvania and federal bans/);
  await close(p);
});
test('court view: pages, check marks, arrow keys, Escape and focus', async () => {
  const p = await open('ipad');
  await add(p, '2702(a)(1)');
  await add(p, '6105');
  await tab(p, 'Case');
  await score(p, 1);
  await court(p);
  assert.equal(await p.locator('.toast').count(), 0);
  assert.match(await text(p, '.court header'), /Charge 1 of 2/);
  await p.locator('.page').first().locator('.say button').first().click();
  assert.equal(await p.locator('.say [aria-checked=true]').count(), 1);
  assert.ok(await p.evaluate(() => document.activeElement.closest('.court')), 'focus is in court view');
  await p.keyboard.press('ArrowRight');
  await p.waitForFunction(() => /Charge 2/.test(document.querySelector('.court header').innerText));
  await p.locator('.court [aria-label=Next]').click();
  await p.waitForFunction(() => /All charges/.test(document.querySelector('.court header').innerText));
  assert.match(await text(p, '.court-totals'), /Consecutive/);
  assert.ok(await p.evaluate(() => document.querySelector('.behind').inert));
  await p.keyboard.press('Escape');
  await p.waitForSelector('.court', { state: 'detached' });
  await p.waitForFunction(() => document.activeElement.dataset.id === 'court');
  await close(p);
});
test('court view: the keyboard scrolls the page and turns it, wherever the last tap was', async () => {
  const p = await open('ipad');
  await add(p, '2702(a)(1)');
  await add(p, '6105');
  await tab(p, 'Case');
  await score(p, 1);
  await court(p);
  const top = n => p.evaluate(i => document.querySelectorAll('.page')[i].scrollTop, n),
    at = w => p.waitForFunction(x => new RegExp(x).test(document.querySelector('.court header').innerText), w);
  await p.keyboard.press('PageDown');
  await p.waitForFunction(() => document.querySelector('.page').scrollTop > 100);
  await p.keyboard.press('End');
  await p.waitForFunction(() => {
    const e = document.querySelector('.page');
    return e.scrollTop + e.clientHeight > e.scrollHeight - 4;
  });
  await p.locator('.court [aria-label=Next]').tap();
  await at('Charge 2');
  await p.keyboard.press('ArrowLeft');
  await at('Charge 1');
  await p.keyboard.press('ArrowRight');
  await at('Charge 2');
  if (eng === 'webkit') {
    await p.keyboard.press('PageDown');
    await p.waitForFunction(() => document.querySelectorAll('.page')[1].scrollTop > 100);
  }
  /* The row of scores is only read here, so the arrows turn the page over it too. */
  assert.match(await p.locator('.page').nth(1).locator('.prs [aria-current=true] .n').innerText(), /Score\s1/);
  await p.locator('.page').nth(1).locator('.prs li').nth(3).click();
  assert.match(await p.locator('.page').nth(1).locator('.prs [aria-current=true] .n').innerText(), /Score\s1/);
  await p.keyboard.press('ArrowLeft');
  await at('Charge 1');
  /* The case is stored a quarter of a second after the last turn of the page. */
  await p.waitForTimeout(400);
  assert.equal(await p.evaluate(() => JSON.parse(sessionStorage.getItem('colloquy2.current')).prs), '1');
  assert.ok((await top(0)) >= 0);
  await close(p);
});
test('court view says when the figures are the offer’s, what it leaves out, and how to reach the plea', async () => {
  const p = await open();
  await add(p, '2702(a)(1)');
  await add(p, '6105');
  await tab(p, 'Case');
  await p.fill('input[type=text]', 'Commonwealth v. A Long Sample Name');
  await row(p, 'Plea hearing and agreement').click();
  await p.locator('.sheet input[type=date]').fill('2027-02-10');
  await p.locator('.sheet').getByRole('button', { name: 'Save' }).click();
  await p.waitForSelector('.sheet', { state: 'detached' });
  await row(p, 'Plea colloquy').click();
  await p.waitForSelector('.court');
  assert.match(await text(p, '.court header'), /Plea colloquy/);
  assert.match(await p.locator('.page').last().innerText(), /knowing, intelligent and voluntary/);
  assert.match(await p.locator('.page').last().innerText(), /with this case’s figures/);
  await p.keyboard.press('Escape');
  await p.waitForSelector('.court', { state: 'detached' });
  await p.waitForFunction(
    () => document.activeElement.dataset.id === 'court' || document.activeElement.dataset.id === 'plea',
  );
  await court(p);
  assert.match(await text(p, '.court header'), /Charge 1 of 2/);
  assert.match(await text(p, '.page'), /No list of consequences is complete/);
  assert.match(await text(p, '.page'), /record clearing are on the Case page/);
  await p.keyboard.press('Escape');
  await p.waitForSelector('.court', { state: 'detached' });
  await row(p, 'Compare with an offer').click();
  await court(p);
  assert.match(await text(p, '.court header small'), /^Offer · /);
  const seen = await p.evaluate(() => {
    const n = document.querySelector('.court header small').firstChild,
      g = document.createRange();
    g.setStart(n, 0);
    g.setEnd(n, 5);
    return (
      g.getBoundingClientRect().right <= document.querySelector('.court header small').getBoundingClientRect().right
    );
  });
  assert.ok(seen, 'the word Offer is never the part that is cut');
  assert.match(await p.locator('.page').last().innerText(), /with the offer’s figures/);
  await close(p);
});
test('a case with no name is never lost', async () => {
  const p = await open(),
    saved = async () => {
      await p.getByLabel('Saved cases').click();
      await p.waitForSelector('.sheet');
      return text(p, '.sheet');
    };
  await add(p, '2702(a)(1)');
  await add(p, '6105');
  await tab(p, 'Case');
  await p.getByLabel('New case').click();
  assert.match(await text(p, '.toast'), /Set aside in this window as “Unnamed, /);
  await p.locator('.toast button').click();
  assert.equal(await p.locator('.line').count(), 2);
  assert.match(await saved(), /No case is kept on this device[\s\S]*In this window only[\s\S]*2 charges, open now/);
  await shut(p);
  await p.getByLabel('New case').click();
  assert.match(await saved(), /Unnamed, .*\n2 charges/);
  await p.locator('.sheet .line-main').click();
  await p.waitForSelector('.sheet', { state: 'detached' });
  assert.equal(await p.locator('.line').count(), 2);
  await p.fill('input[type=text]', 'Sample F');
  assert.match(await saved(), /Sample F/);
  await shut(p);
  await p.fill('input[type=text]', '');
  assert.match(await saved(), /Unnamed, .*\n2 charges, open now/);
  await shut(p);
  await p.waitForTimeout(400);
  await p.reload();
  await p.waitForSelector('.tabs');
  await tab(p, 'Case');
  assert.match(await saved(), /2 charges, open now/);
  await close(p);
});
test('the keyboard scrolls a sheet, reaches the first result and closes a charge', async () => {
  const p = await open('ipad');
  await find(p, 'burglary');
  await p.waitForSelector('.hit');
  await p.locator('input[type=search]').press('Enter');
  assert.ok(
    await p.evaluate(() => document.activeElement === document.querySelector('.results .line-main')),
    'Enter goes to the first result',
  );
  await p.keyboard.press('Enter');
  await p.waitForSelector('.detail');
  await unfold(p, 'convicted');
  await p.locator('button.row.told', { hasText: 'Immigration' }).click();
  await p.waitForSelector('.sheet');
  await p.keyboard.press('PageDown');
  await p.waitForFunction(() => document.querySelector('.sheet-body').scrollTop > 100);
  await shut(p);
  assert.equal(await p.locator('.detail').count(), 1, 'Escape closes one thing at a time');
  await p.keyboard.press('Escape');
  await p.waitForSelector('.detail', { state: 'detached' });
  assert.equal(await p.inputValue('input[type=search]'), 'burglary');
  await close(p);
});
test('what a figure rests on is on the charge page, and the offer sheet names what turns', async () => {
  const p = await open();
  await look(p, '2702(a)(1)');
  await unfold(p, 'sources');
  assert.match(await text(p, '.detail [data-part=sources]'), /Statutes behind the figures[\s\S]*1103/);
  await p.locator('.act', { hasText: 'Add to case' }).click();
  await tab(p, 'Case');
  await p.locator('.prs button').nth(0).click();
  await row(p, 'Compare with an offer').click();
  await p.locator('.line-main').first().click();
  await p.waitForSelector('.detail');
  await unfold(p, 'facts');
  await p.getByRole('switch', { name: /Attempt/ }).check();
  await p.locator('.bar .back').click();
  await row(p, 'What the offer changes').click();
  await p.waitForSelector('.sheet');
  await unfoldSheet(p);
  assert.match(await text(p, '.sheet'), /Label changes: .*\(Applies to /);
  await close(p);
});
test('the matrix gives each level in a letter, and the lowest ranges their hours', async () => {
  for (const size of ['small', 'phone', 'ipadp', 'ipad']) {
    const p = await open(size);
    await tab(p, 'Matrix');
    assert.equal(await p.locator('.mx .lvl').evaluateAll(l => l.filter(e => e.offsetHeight > 0).length), 190, size);
    if (size === 'phone') {
      await p.locator('[data-id="m1-0"]').click();
      await p.waitForSelector('.sheet');
      assert.match(await text(p, '.sheet'), /Community service guideline: \d+ to \d+ hours, or a comparable fine/);
    }
    await close(p);
  }
});
test('the three PDFs are made and named', async () => {
  const p = await open();
  await add(p, 'dui 2nd offense highest');
  await tab(p, 'Case');
  await p.fill('input[type=text]', 'Sample/B');
  await onDay(p); // the client summary waits for a day of the offense
  for (const [label, file] of [
    ['Short report', 'Short-report'],
    ['Full report', 'Full-report'],
    ['Client summary', 'Client-summary'],
  ]) {
    const f = await pdf(p, label);
    assert.match(f.suggestedFilename(), new RegExp(`^TEST_Colloquy_As-charged_${file}_v\\d{8}-\\d{6}\\.pdf$`));
    const b = fs.readFileSync(await f.path());
    assert.equal(b.subarray(0, 5).toString(), '%PDF-');
    assert.ok(b.length > 20000);
  }
  await close(p);
});
test('the app reopens where it was, for half an hour', async () => {
  const p = await open(),
    again = async () => {
      await p.waitForTimeout(400);
      await p.reload();
      await p.waitForSelector('.tabs');
    };
  await add(p, '2702(a)(1)');
  await add(p, '6105');
  await look(p, 'burglary');
  const h = await text(p, '.detail h1');
  await again();
  assert.equal(await text(p, '.detail h1'), h);
  await p.locator('.bar .back').click();
  assert.equal(await p.inputValue('input[type=search]'), 'burglary');
  await tab(p, 'Case');
  await court(p);
  await p.locator('.court [aria-label=Next]').click();
  await p.waitForFunction(() => /Charge 2/.test(document.querySelector('.court header').innerText));
  await again();
  await p.waitForSelector('.court');
  assert.match(await text(p, '.court header'), /Charge 2 of 2/);
  /* Another window starts with an empty case, because this one was not kept. */
  const another = async () => {
    const q = await p.context().newPage();
    q.setDefaultTimeout(9000);
    await q.goto(url);
    await q.waitForSelector('.tabs, .court');
    return q;
  };
  let q = await another();
  assert.match(await text(q, '.large h1'), /Find a charge/);
  await tab(q, 'Case');
  assert.equal(await q.locator('.line').count(), 0);
  await q.close();
  /* Kept, it opens where it was, and after half an hour at the start. */
  await p.keyboard.press('Escape');
  await p.waitForSelector('.court', { state: 'detached' });
  await keepIt(p);
  await court(p);
  await p.waitForTimeout(400);
  q = await another();
  await q.waitForSelector('.court');
  await q.close();
  await p.evaluate(() => {
    const v = JSON.parse(localStorage['colloquy2.place']);
    v.at -= 31 * 6e4;
    localStorage['colloquy2.place'] = JSON.stringify(v);
  });
  q = await another();
  assert.equal(await q.locator('.court, .detail').count(), 0);
  assert.match(await text(q, '.large h1'), /Find a charge/);
  await tab(q, 'Case');
  assert.equal(await q.locator('.line').count(), 2);
  await q.close();
  await close(p);
});
test('each tab keeps its place, a second tap returns to its start, and Back returns to the same row', async () => {
  const p = await open();
  await find(p, 'theft');
  await showAll(p);
  await p.waitForSelector('.hit');
  await p.evaluate(() => scrollTo(0, 900));
  await p.waitForTimeout(80);
  const y = await p.evaluate(() => scrollY);
  assert.ok(y > 500);
  const i = await p.evaluate(() =>
    [...document.querySelectorAll('.results .line-main')].findIndex(e => e.getBoundingClientRect().top > 260),
  );
  await p.locator('.results .line-main').nth(i).click();
  await p.waitForSelector('.detail');
  const h = await text(p, '.detail h1');
  await tab(p, 'Matrix');
  await tab(p, 'Charges');
  assert.equal(await text(p, '.detail h1'), h);
  await p.locator('.bar .back').click();
  await p.waitForSelector('.results');
  await p.waitForTimeout(80);
  assert.ok(Math.abs((await p.evaluate(() => scrollY)) - y) < 4, 'the list is where it was');
  assert.equal(
    await p.evaluate(
      n => [...document.querySelectorAll('.results .line-main')].indexOf(document.activeElement) === n,
      i,
    ),
    true,
    'focus is on the row that was opened',
  );
  await tab(p, 'Charges');
  assert.equal(await p.inputValue('input[type=search]'), '');
  await close(p);
});
test('an open sheet stays open when a tablet is turned', async () => {
  const p = await open('ipad');
  await add(p, '2702(a)(1)');
  await tab(p, 'Case');
  await p.locator('[data-id=about]').click();
  await says(p, 'Owns firearms').click();
  for (const [w, h] of [
    [834, 1194],
    [1194, 834],
  ]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(120);
    assert.equal(await p.locator('.sheet').count(), 1);
    assert.match(await text(p, '.sheet'), /About the defendant/);
    assert.equal(await says(p, 'Owns firearms').getAttribute('aria-checked'), 'true');
  }
  await p.locator('.sheet .btn', { hasText: 'Save' }).click();
  await p.waitForSelector('.sheet', { state: 'detached' });
  /* The row counts the answers and does not name them [C04]. */
  assert.match(await text(p, '[data-id=about]'), /1 private answer saved/);
  await close(p);
});
test('phone gestures: a swipe from the left edge goes back, and the keyboard moves the tabs aside', async () => {
  const p = await open();
  const swipe = (from, to, down = 0) =>
    p.evaluate(
      ([a, b, d]) => {
        const t = (type, x, y) => {
          const e = new Event(type, { bubbles: true, cancelable: true });
          e.touches = type === 'touchend' ? [] : [{ clientX: x, clientY: y }];
          document.querySelector('.detail').dispatchEvent(e);
        };
        t('touchstart', a, 400);
        for (let i = 1; i < 9; i++) t('touchmove', a + ((b - a) * i) / 8, 400 + (d * i) / 8);
        t('touchend');
      },
      [from, to, down],
    );
  await look(p, 'burglary');
  await swipe(8, 60);
  assert.equal(await p.locator('.detail').count(), 1, 'a short pull lets go');
  await swipe(120, 380);
  assert.equal(await p.locator('.detail').count(), 1, 'only the edge');
  await swipe(8, 14, 300);
  assert.equal(await p.locator('.detail').count(), 1, 'scrolling is not a swipe');
  await swipe(8, 260);
  await p.waitForSelector('.results');
  assert.equal(await p.locator('.detail').count(), 0);
  await p.evaluate(() => dispatchEvent(new Event('keyboardWillShow')));
  assert.equal(await p.locator('.tabs').isVisible(), false);
  await p.evaluate(() => dispatchEvent(new Event('keyboardWillHide')));
  await p.waitForFunction(() => document.querySelector('.tabs').offsetHeight > 0);
  await close(p);
});
test('a case that cannot be drawn leaves the rest within reach', async () => {
  const p = await open();
  await add(p, '6105');
  await tab(p, 'Case');
  await p.fill('input[type=text]', 'Sample E');
  await keepIt(p);
  await p.waitForTimeout(400);
  await p.goto(url + '/none');
  await p.evaluate(() => {
    const v = JSON.parse(localStorage['colloquy2.current']);
    v.id = 'other';
    v.label = '';
    v.profile = null;
    localStorage['colloquy2.current'] = JSON.stringify(v);
    /* As after a restart of the browser. */
    sessionStorage.clear();
  });
  await p.goto(url);
  await p.waitForSelector('.crash');
  assert.match(await text(p, '.crash'), /could not be opened/);
  assert.match(await text(p, '.crash'), /The cases you kept are still there\./);
  assert.equal(await p.locator('.strip').count(), WEB ? 1 : 0);
  await p.getByRole('button', { name: 'Start a new case' }).click();
  await p.waitForSelector('.tabs');
  await tab(p, 'Case');
  await p.getByLabel('Saved cases').click();
  await p.locator('.sheet .line-main', { hasText: 'Sample E' }).click();
  await p.waitForSelector('.sheet', { state: 'detached' });
  assert.match(await text(p, '.large h1'), /Sample E/);
  p.trouble.length = 0;
  await close(p);
});
test('two counts that each suspend the license are counted, and the offer says when one drops', async () => {
  const p = await open();
  await add(p, '3735.1');
  await add(p, '3742.1');
  await tab(p, 'Case');
  /* The consequences stand behind one row since December 28, 2026. */
  await p.locator('.listed .fold').click();
  assert.match(await text(p, '.screen'), /1-year license suspension, for each of 2 convictions/);
  await row(p, 'Compare with an offer').click();
  await ends(p, 1, 'Withdrawn or dismissed');
  await row(p, 'What the offer changes').click();
  await p.waitForSelector('.sheet');
  await unfoldSheet(p);
  assert.match(
    await text(p, '.sheet'),
    /Number changes: 1-year license suspension \(2 as charged, 1 with the offer\)\./,
  );
  await close(p);
});
test('compare an offer, remove it, undo', async () => {
  const p = await open();
  await add(p, '2702(a)(1)');
  await add(p, 'dui 2nd offense highest');
  await tab(p, 'Case');
  await score(p, 1);
  await row(p, 'Compare with an offer').click();
  assert.equal(await p.locator('.line').count(), 2);
  await ends(p, 0, 'Withdrawn or dismissed');
  await row(p, 'What the offer changes').click();
  await p.waitForSelector('.sheet');
  await unfoldSheet(p);
  const t = await text(p, '.sheet');
  for (const w of [
    /As charged/,
    /Offer/,
    /20.years\s*concurrent/,
    /25.years\s*consecutive/,
    /5.years/,
    /Not listed with the offer|Consequences that change/,
  ])
    assert.match(t, w);
  await p.getByRole('button', { name: 'Remove the offer' }).click();
  await p.waitForSelector('.toast');
  assert.equal(await row(p, 'What the offer changes').count(), 0);
  assert.doesNotMatch(await text(p, '.totals'), /Not in the totals/);
  await p.locator('.toast button').click();
  assert.equal(await row(p, 'What the offer changes').count(), 1);
  assert.match(await text(p, '.totals'), /Not in the totals: charge 1 \(withdrawn or dismissed\)\./);
  await close(p);
});
test('one charge can carry its own prior record score, on its page and in court', async () => {
  const p = await open('ipad');
  await add(p, '2702(a)(1)');
  await add(p, 'burglary');
  await tab(p, 'Case');
  await score(p, 1);
  await p.locator('.line-main').first().click();
  await p.waitForSelector('.detail');
  await p.locator('.detail .link', { hasText: 'Score separately' }).click();
  await p.locator('.detail .prs button').nth(4).click();
  const big = await text(p, '.detail .big strong');
  await court(p);
  /* The score and its basis stand in the first line of the page, with the statute, since the repair of December 27 [C07]. */
  assert.match(await text(p, '.page:nth-of-type(1) .where'), /PRS 4, for this charge only/);
  assert.match(await p.locator('.page').first().locator('.prs [aria-current=true] .n').innerText(), /Score\s4/);
  assert.match(await p.locator('.page').nth(1).locator('.prs [aria-current=true] .n').innerText(), /Score\s1/);
  await p.keyboard.press('Escape');
  await p.waitForSelector('.court', { state: 'detached' });
  await p.locator('.detail .link', { hasText: 'Use the case score' }).click();
  assert.notEqual(await text(p, '.detail .big strong'), big);
  await close(p);
});
test('a score tried on a charge that is only looked up does not reach the case', async () => {
  const p = await open(),
    chosen = s => p.locator(s + ' .prs [aria-checked=true] .n');
  await look(p, '2702(a)(1)');
  await p.locator('.detail .prs button').nth(4).click();
  assert.equal(await text(p, '.big strong'), '84–120');
  await p.keyboard.press('Escape');
  await p.waitForSelector('.detail', { state: 'detached' });
  /* The next charge starts from that score and says where it came from. Since December 30, 2026 it is marked there, and not checked as if someone had chosen it for this charge. */
  await look(p, 'burglary');
  assert.equal(await chosen('.detail').count(), 0);
  assert.equal(await text(p, '.detail .prs .carried .n'), '4');
  assert.match(await text(p, '.detail .foot.warn'), /Score 4 is from the last charge you looked up/);
  await p.keyboard.press('Escape');
  await p.waitForSelector('.detail', { state: 'detached' });
  await add(p, '2702(a)(1)');
  await tab(p, 'Case');
  assert.equal(await chosen('main').count(), 0, 'the case took a score nobody chose for it');
  await p.locator('main .prs button').nth(1).click();
  /* With a case score set, a charge looked up can still be tried at another. */
  await look(p, 'burglary');
  await p.locator('.detail .prs button').nth(3).click();
  assert.match(await text(p, '.detail .hero'), /This view only\. The case score stays at 1\./);
  await tab(p, 'Case');
  await openScore(p);
  assert.equal(await chosen('main').first().innerText(), '1');
  await close(p);
});
test('matrix, prior record helper, unlisted offense and score', async () => {
  const p = await open();
  await tab(p, 'Matrix');
  assert.equal(await p.locator('.mx td button').count(), 190);
  await p.locator('.mx td button').first().focus();
  await p.keyboard.press('ArrowRight');
  await p.keyboard.press('ArrowDown');
  assert.match(await p.evaluate(() => document.activeElement.getAttribute('aria-label')), /PRS 1/);
  await p.locator('.mx td button').nth(40).click();
  await p.waitForSelector('.sheet');
  await p.getByRole('button', { name: 'Close' }).click();
  await p.waitForSelector('.sheet', { state: 'detached' });
  await tab(p, 'Guide');
  await p.locator('button.row', { hasText: 'Work out the prior record score' }).click();
  await p.locator('.st [aria-label^="One more"]').first().click();
  const n = await text(p, '.answer strong');
  /* The button stands at the foot of the window beside Cancel since December 30, 2026. */
  await p.locator('.sheet-acts .btn', { hasText: 'Use this score' }).click();
  await p.waitForSelector('.sheet', { state: 'detached' });
  await tab(p, 'Case');
  await openScore(p);
  assert.equal(await p.locator('.prs [aria-checked=true] .n').innerText(), n);
  await tab(p, 'Charges');
  for (const x of ['Unlisted offense', 'I know the gravity score']) {
    await p.locator('button.row', { hasText: x }).click();
    await p.waitForSelector('.sheet');
    await p.keyboard.press('Escape');
    await p.waitForSelector('.sheet', { state: 'detached' });
  }
  await close(p);
});
test('every guide page opens, and links go only to official pages, each in a tab of its own', async () => {
  const p = await open('desk'),
    own = JSON.parse(fs.readFileSync('content/approval.json', 'utf8')).makerSite,
    known = ['www.legis.state.pa.us', 'www.pacodeandbulletin.gov', 'www.pacourts.us'];
  if (own) known.push(new URL(own).host);
  await tab(p, 'Guide');
  const rows = p.locator('.screen button.row'),
    n = await rows.count(),
    hosts = new Set();
  assert.ok(n > 15);
  for (let i = 0; i < n; i++) {
    await rows.nth(i).click();
    await p.waitForSelector('.sheet, dialog.issue');
    /* “Report an issue” is a window of its own (tests/review-ui/54-issue.mjs). */
    if (await p.locator('dialog.issue').count()) {
      await p.keyboard.press('Escape');
      await p.waitForSelector('dialog.issue', { state: 'detached' });
      continue;
    }
    for (const [h, rel, target] of await p.$$eval('.sheet a', a => a.map(x => [x.href, x.rel, x.target]))) {
      /* The way back to the page about the test version, in the sheet about this copy. It belongs to the same site and stays in its tab. */
      if (WEB && h === new URL(FRONT, url + '/').href) continue;
      hosts.add(new URL(h).host);
      assert.match(rel, /noopener/);
      assert.equal(target, '_blank');
    }
    await p.keyboard.press('Escape');
    await p.waitForSelector('.sheet', { state: 'detached' });
  }
  assert.deepEqual(
    [...hosts].filter(h => !known.includes(h)),
    [],
  );
  assert.ok(hosts.size > 2);
  await close(p);
});
test('the Guide says how far the rules were checked, as the rule files have it', async () => {
  const p = await open(),
    files = fs
      .readdirSync('rules')
      .map(f => JSON.parse(fs.readFileSync('rules/' + f, 'utf8')))
      .filter(f => f.rules),
    day = new Date(files.map(f => f.checked).sort()[0] + 'T12:00').toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }),
    unread = new Set(
      files
        .flatMap(f => f.rules)
        .flatMap(r => r.authority || [])
        .filter(a => a.read === false)
        .map(a => a.cite),
    ).size,
    page = async name => {
      await row(p, name).click();
      await p.waitForSelector('.sheet');
      const t = (await text(p, '.sheet')).replace(/\s+/g, ' ');
      await shut(p);
      return t;
    };
  await tab(p, 'Guide');
  const about = await page('Sources and limits'),
    said =
      ['', ' One cited decision was not opened.', ' Two cited decisions were not opened.'][unread] ??
      ` ${unread} cited decisions were not opened.`;
  assert.ok(
    about.includes(
      `Consequence rules were compared with the cited sources on ${day}. No citator was run on the decisions.${said}`,
    ),
    about,
  );
  assert.equal(/not opened/.test(about), unread > 0);
  assert.match(about, /Review: the law is unsettled, or the charge alone cannot answer the question\./);
  assert.match(
    await page('Privacy and saved data'),
    /Cases you keep stay (?:on this device|in this browser) until you erase them, without a password or encryption of their own\./,
  );
  await close(p);
});
test('a browser that does not save the case says so, once there is one to lose', async () => {
  const p = await open();
  await p.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('full', 'QuotaExceededError');
    };
  });
  await tab(p, 'Guide');
  await tab(p, 'Charges');
  await p.waitForTimeout(400);
  assert.equal(await p.locator('.toast').count(), 0);
  await add(p, 'burglary');
  await p.waitForFunction(() => /not save/.test(document.querySelector('.toast')?.innerText));
  assert.equal(
    (await text(p, '.toast')).trim(),
    'This browser did not save the case. It is lost when this page closes or reloads.',
  );
  await close(p);
});
test('the hatched part of the bar is as tall as the bar, and the widest figure in court keeps the margin', async () => {
  for (const size of ['phone', 'small', 'land']) {
    const p = await open(size),
      box = s => p.evaluate(s => document.querySelector(s).getBoundingClientRect().toJSON(), s);
    await add(p, 'burglary');
    await tab(p, 'Case');
    await p.locator('.prs button').nth(4).click();
    await court(p);
    assert.equal(await text(p, '.giant strong'), '48–120');
    /* The scale waits behind its name since the repair of December 27 [C02]. */
    await p.locator('.page:not([inert]) .scale-fold .fold').click();
    assert.equal((await box('.track .over')).height, (await box('.track')).height, size);
    const right = await p.evaluate(() => {
      const g = document.createRange();
      g.selectNodeContents(document.querySelector('.giant strong'));
      return g.getBoundingClientRect().right;
    });
    assert.ok(right <= (await box('.giant')).right, size);
    await close(p);
  }
});
if (eng === 'chromium')
  test('a contrast theme of the system still shows what is chosen, the switches and the range bar', async () => {
    const p = await open(),
      color = s => p.evaluate(s => getComputedStyle(document.querySelector(s)).backgroundColor, s);
    await p.emulateMedia({ forcedColors: 'active' });
    await look(p, 'burglary');
    await p.locator('.prs button').nth(2).click();
    await unfold(p, 'scores', 'facts');
    await p.locator('.detail .scale-fold .fold').click(); // the scale waits behind its name since the repair of December 27 [C02]
    for (const s of ['.prs', '.segmented'])
      assert.notEqual(await color(s + ' [aria-checked=true]'), await color(s + ' [aria-checked=false]'), s);
    assert.notEqual(await color('.track .std'), await color('.track'));
    const off = await color('input[role=switch]');
    await p.locator('input[role=switch]').first().check();
    await p.waitForFunction(
      c => getComputedStyle(document.querySelector('input[role=switch]')).backgroundColor !== c,
      off,
    );
    await tab(p, 'Charges');
    await tab(p, 'Charges');
    await find(p, 'theft');
    await p.locator('.chip').first().click();
    assert.notEqual(await color('.chip[aria-pressed=true]'), await color('.chip[aria-pressed=false]'));
    await close(p);
  });
/* ---- the public test version ---- */
if (WEB) {
  /* A page that comes before the app and shows it in a frame. Here the app's service worker would answer for that page too, so it stays off. */
  const START = `<!doctype html><title>Start</title><link rel="icon" href="data:,"><h1>Start</h1><a href="/">Open the app</a>
<iframe src="/" style="display:block;margin:900px 0 1600px;width:390px;height:700px"></iframe>`,
    starts = async p => {
      await p.route(url + '/start', r => r.fulfill({ contentType: 'text/html', body: START }));
      await p.goto(url + '/start');
    },
    enter = async p => {
      await starts(p);
      await p.click('a');
      await p.waitForSelector('.tabs');
    },
    goBack = p => p.evaluate(() => void history.back()),
    left = p => p.waitForURL(url + '/start');
  test('test version: the line stands at the top of every screen and covers nothing', async () => {
    for (const size of ['phone', 'small', 'land', 'ipad']) {
      const p = await open(size),
        /* Words and controls that begin behind the line. */
        hidden = () =>
          p.evaluate(() => {
            const low = document.querySelector('.tops').getBoundingClientRect().bottom;
            return [...document.querySelectorAll('.app *, .sheet *')]
              .filter(e => {
                if (e.closest('.tops, [inert]')) return false;
                if (
                  !e.matches('button, a, input, select') &&
                  ![...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())
                )
                  return false;
                const r = e.getBoundingClientRect();
                return r.width > 1.5 && r.height > 1.5 && r.bottom > 0 && r.top < low - 0.5;
              })
              .map(e => e.className + ' ' + e.textContent.slice(0, 30));
          }),
        /* Bars that stay while the page moves stop at its lower edge. */
        below = s =>
          p.evaluate(s => {
            const at = x => document.querySelector(x).getBoundingClientRect();
            return at(s).top - at('.tops').bottom;
          }, s),
        onTop = link =>
          p.evaluate(link => {
            const r = document.querySelector(link).getBoundingClientRect();
            return !!document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest(link);
          }, link),
        fine = async (name, link = '.strip a') => {
          assert.deepEqual(await hidden(), [], size + ', ' + name);
          assert.ok(await onTop(link), size + ', ' + name + ': the link is covered');
        };
      assert.equal(
        (await text(p, '.strip')).replace(/\s+/g, ' ').trim(),
        'Test version. Not approved by an attorney. About this test',
      );
      assert.equal(await p.locator('.strip a').getAttribute('href'), FRONT);
      assert.equal(await p.locator('a', { hasText: 'About this test' }).count(), 1);
      for (const t of ['Charges', 'Case', 'Matrix', 'Guide']) {
        await tab(p, t);
        await p.waitForTimeout(60);
        await p.evaluate(() => (document.querySelector('.pane') || document.scrollingElement).scrollTo(0, 0));
        await fine(t);
      }
      await look(p, 'burglary');
      await fine('charge');
      await p.evaluate(() => {
        for (const e of [document.scrollingElement, ...document.querySelectorAll('.pane')]) e.scrollTo(0, 500);
      });
      await p.waitForTimeout(80);
      assert.ok((await below('.bar')) >= -0.5, size + ', the bar of a charge');
      await add(p, 'burglary');
      await tab(p, 'Case');
      await court(p);
      /* In Court view one line says what this version is and how old it is, and its Details lead to the page about the test. */
      assert.match(await text(p, '.ages p'), /^Test version\. Not approved by an attorney\. (?:Sources|One|\d+) /);
      assert.equal(await p.locator('.strip').count(), 0);
      await fine('Court view', '.ages .link');
      await p.locator('.ages .link').click();
      assert.equal(await p.locator('.sheet a', { hasText: 'About this test' }).getAttribute('href'), FRONT);
      assert.deepEqual(await hidden(), [], size + ', the details of the line');
      await shut(p);
      await p.keyboard.press('Escape');
      await p.waitForSelector('.court', { state: 'detached' });
      await p.locator('[data-id=about]').click();
      await p.waitForSelector('.sheet');
      assert.deepEqual(await hidden(), [], size + ', sheet');
      assert.ok((await below('.sheet')) >= -0.5, size + ', the edge of a sheet');
      await shut(p);
      await p.emulateMedia({ media: 'print' });
      assert.equal(await p.locator('.strip').isVisible(), false);
      assert.equal(
        await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--strip').trim()),
        '0px',
      );
      await close(p);
    }
  });
  test('test version: the browser’s Back closes what is open, and a second Back leaves', async () => {
    const p = await open('phone', { worker: 'block' });
    await enter(p);
    await look(p, 'burglary');
    await goBack(p);
    await p.waitForSelector('.detail', { state: 'detached' });
    assert.equal(await p.inputValue('input[type=search]'), 'burglary');
    await goBack(p);
    await left(p);
    /* With nothing open, Back leaves at once. */
    await enter(p);
    await goBack(p);
    await left(p);
    /* So it does when the charge was closed in the app. */
    await enter(p);
    await look(p, 'burglary');
    await p.locator('.bar .back').click();
    await p.waitForSelector('.detail', { state: 'detached' });
    await goBack(p);
    await left(p);
    await close(p);
  });
  test('test version: Back closes a sheet before the charge under it, and Court view', async () => {
    const p = await open('phone', { worker: 'block' });
    await enter(p);
    await look(p, 'burglary');
    await unfold(p, 'convicted');
    await p.locator('button.row.told', { hasText: 'Immigration' }).click();
    await p.waitForSelector('.sheet');
    await goBack(p);
    await p.waitForSelector('.sheet', { state: 'detached' });
    assert.equal(await p.locator('.detail').count(), 1);
    await goBack(p);
    await left(p);
    await enter(p);
    if (await p.locator('.detail').count()) await p.locator('.bar .back').click();
    await add(p, 'burglary');
    await tab(p, 'Case');
    await court(p);
    await goBack(p);
    await p.waitForSelector('.court', { state: 'detached' });
    assert.match(await text(p, '.large h1'), /Case/);
    await goBack(p);
    await left(p);
    await close(p);
  });
  test('test version: Back still closes the open charge after a reload', async () => {
    const p = await open('phone', { worker: 'block' });
    await enter(p);
    await look(p, 'burglary');
    await p.waitForTimeout(400);
    await p.reload();
    await p.waitForSelector('.detail');
    await goBack(p);
    await p.waitForSelector('.detail', { state: 'detached' });
    await goBack(p);
    await left(p);
    await close(p);
  });
  test('test version: an app shown in a frame leaves the page around it where it is', async () => {
    const p = await open('desk', { worker: 'block' });
    await starts(p);
    const f = await (await p.waitForSelector('iframe')).contentFrame();
    await f.waitForSelector('.tabs');
    assert.equal(
      (await f.locator('.strip').innerText()).trim(),
      'Test version. Not approved by an attorney.' + (FRONT === '../' ? '' : ' About this test'),
    );
    await p.evaluate(() => scrollTo(0, 700));
    const at = () => p.evaluate(() => [Math.round(scrollY), history.length]),
      was = await at(),
      press = (s, t = '') =>
        f.evaluate(([s, t]) => [...document.querySelectorAll(s)].find(e => e.innerText.includes(t)).click(), [s, t]);
    await press('.tabs button', 'Matrix');
    await f.waitForSelector('.mx');
    await press('.key-link');
    await f.waitForFunction(() => document.querySelector('.legend').getBoundingClientRect().bottom <= innerHeight);
    await press('.tabs button', 'Charges');
    await f.fill('input[type=search]', 'burglary');
    await press('.results .line-main');
    await f.waitForSelector('.detail');
    await p.waitForTimeout(80);
    assert.deepEqual(await at(), was);
    await close(p);
  });
} else
  test('only the public test version has a line at the top', async () => {
    const p = await open();
    assert.equal(await p.locator('.strip').count(), 0);
    assert.doesNotMatch(await text(p, 'body'), /Test version/);
    await close(p);
  });
test('works with no connection', async () => {
  const p = await open();
  await p.context().setOffline(true);
  await look(p, 'burglary');
  await p.locator('.prs button').nth(3).click();
  await p.locator('.act').click();
  await p.locator('.sheet .btn', { hasText: 'Use 3 for the case' }).click();
  await p.waitForSelector('.sheet', { state: 'detached' });
  await tab(p, 'Case');
  await court(p);
  await close(p);
});
test('erase saved data', async () => {
  const p = await open();
  await add(p, 'theft');
  await tab(p, 'Case');
  await p.fill('input[type=text]', 'Sample C');
  await tab(p, 'Guide');
  await p.locator('button.row', { hasText: 'Privacy' }).click();
  await p.locator('.sheet .btn').click();
  await p.getByRole('button', { name: 'Erase', exact: true }).click();
  await p.waitForSelector('[data-erased=yes]');
  assert.match(await text(p, '.sheet'), /Your cases are erased\./);
  const raw = await p.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]));
  assert.doesNotMatch(raw, /Sample C/);
  await p.getByRole('button', { name: 'Done' }).click();
  await p.waitForSelector('.sheet', { state: 'detached' });
  await tab(p, 'Case');
  assert.equal(await p.locator('.line').count(), 0);
  await close(p);
});
test('keyboard only: search, open, add', async () => {
  const p = await open('ipad');
  await p.evaluate(() => new Promise(r => requestAnimationFrame(() => setTimeout(r, 200))));
  await p.keyboard.press('/');
  await p.waitForFunction(() => document.activeElement.type === 'search');
  await p.keyboard.type('6106');
  await p.waitForSelector('.hit');
  for (let i = 0; i < 12; i++) {
    await p.keyboard.press(eng === 'webkit' ? 'Alt+Tab' : 'Tab');
    if (await p.evaluate(() => document.activeElement.classList.contains('line-main'))) break;
  }
  assert.ok(
    await p.evaluate(() => document.activeElement.classList.contains('line-main')),
    'a result can be reached with Tab',
  );
  await p.keyboard.press('Enter');
  await p.waitForSelector('.detail');
  await close(p);
});

/* ---- every screen, checked the same way ---- */
const WALK = [
  ['home', async p => {}],
  /* Since December 28, 2026 much of a screen waits behind a row that names it. Each such screen is checked closed, as it opens, and with all of it open. */
  [
    'home, every subject open',
    async p => {
      for (const b of await p.locator('.common .fold').all()) await b.click();
    },
  ],
  [
    'results that ask first',
    async p => {
      await find(p, 'dui');
      await p.waitForSelector('.narrow-by.ask');
    },
  ],
  [
    'results under their headings',
    async p => {
      await find(p, 'theft');
      await p.locator('.by-cite .fold').nth(1).click();
      await p.waitForSelector('.hit');
    },
  ],
  [
    'results',
    async p => {
      await showAll(p);
      await p.waitForSelector('.hit h2');
    },
  ],
  [
    'charge',
    async p => {
      await look(p, '2702(a)(1)');
      await p.locator('.prs button').nth(2).click();
    },
  ],
  ['charge, every part open', p => unfold(p)],
  [
    'the widest range',
    async p => {
      await look(p, '2502(c)');
      await p.locator('.prs button').nth(3).click();
      await unfold(p, 'scores', 'convicted');
    },
  ],
  [
    'consequence sheet',
    async p => {
      await p.locator('.detail [data-part=convicted] button.row').first().click();
      await p.waitForSelector('.sheet');
    },
    async p => {
      await p.keyboard.press('Escape');
      await p.waitForSelector('.sheet', { state: 'detached' });
    },
  ],
  [
    'case',
    async p => {
      await add(p, '2702(a)(1)');
      await add(p, 'dui 2nd offense highest');
      await add(p, '6105');
      await tab(p, 'Case');
      await score(p, 2);
      await about(p, ['Licensed', 'Not a U.S.']);
    },
  ],
  ['case, the score open', openScore],
  [
    'about sheet',
    async p => {
      await p.locator('[data-id=about]').click();
      await p.waitForSelector('.sheet');
    },
    shut,
  ],
  [
    'dates and changes in the law',
    async p => {
      await p.locator('.ages .link').click();
      await p.waitForSelector('.sheet');
      await p.locator('.sheet .fold', { hasText: 'Changes still ahead' }).click();
    },
    shut,
  ],
  [
    'saved cases sheet',
    async p => {
      await p.getByLabel('Saved cases').click();
      await p.waitForSelector('.sheet');
    },
    shut,
  ],
  [
    'score sheet',
    async p => {
      await openScore(p);
      await p.locator('.case .rests .link', { hasText: 'Work it out' }).click();
      await p.waitForSelector('.sheet');
    },
    shut,
  ],
  [
    'what changes the totals',
    async p => {
      for (const f of await p.locator('.changes .fold').all())
        if ((await f.getAttribute('aria-expanded')) === 'false') await f.click();
    },
  ],
  [
    'licenses sheet',
    async p => {
      await row(p, 'Professional licenses').click();
      await p.waitForSelector('.sheet');
      await p.locator('.sheet .fold').first().click();
    },
    shut,
  ],
  ['court', court],
  [
    'court, mandatory minimum',
    async p => {
      await p.locator('.court [aria-label=Next]').click();
      await p.waitForTimeout(260);
    },
  ],
  [
    'court, all charges',
    async p => {
      for (let i = 0; i < 2; i++) {
        await p.locator('.court [aria-label=Next]').click();
        await p.waitForTimeout(260);
      }
    },
  ],
  [
    'court, plea',
    async p => {
      await p.locator('.court [aria-label=Next]').click();
      await p.waitForTimeout(260);
    },
    async p => {
      await p.keyboard.press('Escape');
      await p.waitForSelector('.court', { state: 'detached' });
    },
  ],
  [
    'offer',
    async p => {
      await row(p, 'Compare with an offer').click();
      /* In an offer the outcome is a line of its own under each charge [C06]. */
      await p.locator('.line [data-outcome]').nth(0).click();
      await p.waitForSelector('.sheet');
    },
  ],
  [
    'offer with a withdrawn count',
    async p => {
      await p.locator('.sheet').getByRole('radio', { name: 'Withdrawn or dismissed' }).check();
      await p.locator('.sheet .btn', { hasText: 'Save' }).click();
      await p.waitForSelector('.sheet', { state: 'detached' });
    },
  ],
  [
    'compare sheet',
    async p => {
      await row(p, 'What the offer changes').click();
      await p.waitForSelector('.sheet');
    },
  ],
  [
    'compare sheet, every part open',
    async p => {
      for (const f of await p
        .locator('.sheet .fold[aria-expanded=false]')
        .all()
        .then(l => l.reverse()))
        await f.click();
    },
    shut,
  ],
  [
    'matrix',
    async p => {
      await tab(p, 'Matrix');
    },
  ],
  [
    'matrix cell sheet',
    async p => {
      await p.locator('.marked').first().click();
      await p.waitForSelector('.sheet');
    },
    shut,
  ],
  [
    'guide',
    async p => {
      await tab(p, 'Guide');
    },
  ],
  [
    'prior record sheet',
    async p => {
      await p.locator('button.row', { hasText: 'Work out' }).click();
      await p.waitForSelector('.sheet');
    },
    async p => {
      await p.keyboard.press('Escape');
      await p.waitForSelector('.sheet', { state: 'detached' });
    },
  ],
];
function audit(big) {
  /* Runs inside the page. Looks for: text cut off, running out of its box or over other text; missing names; small targets; weak contrast; tiny type; headings out of order; repeated ids; sheet placement and focus. */
  const out = [],
    seen = e => {
      const r = e.getBoundingClientRect(),
        s = getComputedStyle(e);
      return (
        r.width > 1.5 &&
        r.height > 1.5 &&
        s.visibility !== 'hidden' &&
        /* What a closed fold holds has a place and no picture. The licenses of the parts by others are shown word for word. */
        e.checkVisibility() &&
        !e.closest('.parts') &&
        !e.closest('[inert]') &&
        !e.closest('[aria-hidden=true]')
      );
    };
  const top =
      document.querySelector('dialog[open]') ||
      document.querySelector('.sheet') ||
      document.querySelector('.court') ||
      document.body,
    all = [...top.querySelectorAll('*')].filter(seen),
    id = e =>
      e.tagName.toLowerCase() +
      '.' +
      (e.className.baseVal ?? e.className) +
      ' “' +
      (e.innerText || e.getAttribute('aria-label') || '').slice(0, 40).replace(/\n/g, ' ') +
      '”';
  const de = document.documentElement;
  if (de.scrollWidth > innerWidth) out.push('page scrolls sideways by ' + (de.scrollWidth - innerWidth));
  const slides = e => {
    for (let n = e.parentElement; n; n = n.parentElement)
      if (
        /auto|scroll/.test(getComputedStyle(n).overflowX) &&
        n.scrollWidth > n.clientWidth + 1 &&
        !n.matches('.pages, .sheet-body, .pane, .page')
      )
        return true;
    return false;
  };
  const words = [];
  for (const e of all)
    for (const n of e.childNodes)
      if (n.nodeType === 3 && n.data.trim()) {
        const g = document.createRange();
        g.selectNodeContents(n);
        for (const r of g.getClientRects()) if (r.width > 1) words.push([e, r]);
      }
  for (const [e, r] of words) {
    if (slides(e)) continue;
    if (r.right > innerWidth + 1 || r.left < -1) out.push('text off the screen: ' + id(e));
    const box = e.closest('button, .pill, .rule, .group, .hero, .total-card, .notice, .empty, .toast, .sheet, .def');
    if (box) {
      const q = box.getBoundingClientRect();
      if (r.right > q.right + 1 || r.left < q.left - 1) out.push('text outside its box: ' + id(e));
    }
    const five = e.closest('.prs');
    if (five && r.right > five.getBoundingClientRect().right + 1) out.push('a range outside its row: ' + id(e));
  }
  const pen = document.createElement('canvas').getContext('2d'),
    wide = (t, e) => {
      const s = getComputedStyle(e);
      pen.font = [s.fontStyle, s.fontWeight, s.fontSize, s.fontFamily].join(' ');
      return pen.measureText(t).width + (parseFloat(s.letterSpacing) || 0) * t.length;
    };
  /* No line ends with a dot that belongs to the next one, no date is split between its month, its day and its year, and no number is cut from its unit. */
  for (const e of all)
    for (const n of e.childNodes)
      if (n.nodeType === 3 && !slides(e))
        for (const m of n.data.matchAll(/\d[\s-]\u2060?(?:years?|months?|days?|hours?)\b/g)) {
          const g = document.createRange(),
            at = (a, b) => {
              g.setStart(n, a);
              g.setEnd(n, b);
              return g.getBoundingClientRect();
            };
          if (at(m.index + m[0].length - 1, m.index + m[0].length).top > at(m.index, m.index + 1).bottom - 2)
            out.push('a number cut from its unit: ' + n.data.slice(Math.max(0, m.index - 20), m.index + 12));
        }
  for (const e of all)
    for (const n of e.childNodes)
      if (n.nodeType === 3 && !slides(e))
        for (const m of n.data.matchAll(
          /·(?=\s\S)|(?:January|February|March|April|May|June|July|August|September|October|November|December|(?:Jan|Feb|Aug|Sept|Oct|Nov|Dec)\.)\s\d{1,2},\s\d{4}/g,
        )) {
          const g = document.createRange(),
            line = (a, b) => {
              g.setStart(n, a);
              g.setEnd(n, b);
              return g.getBoundingClientRect();
            },
            at = m.index,
            end = at + m[0].length;
          if (m[0] === '·') {
            if (line(end + 1, end + 2).top > line(at, at + 1).bottom - 2)
              out.push('a dot left at the end of a line: ' + id(e));
            /* The last digit, not the year as a whole: a year that is cut in the middle still begins on the first line. */
          } else if (line(end - 1, end).top > line(at, at + 3).bottom - 2) {
            /* On a phone in double type a date can be wider than its column. There it may break, and only before its year. At 390 points it was cut inside the year until the repair of December 27, 2026. */
            const tight = innerWidth / parseFloat(getComputedStyle(de).fontSize) <= 12.5,
              day = line(end - 6, end - 5).top < line(at, at + 3).bottom - 2,
              year = line(end - 4, end - 3).top === line(end - 1, end).top,
              /* A line of a charge on Case stands between its number and its bin, so a date such as “December 22, 2025” can be wider than it in any type, at 320 points for one. Since December 30, 2026 such a line names days like that one. So there a date may break too where it is wider than its line, and between its month and its day only where these two are wider as well. What is measured is the type itself, so a date that would fit still has to stay whole. */
              row = e.closest('.mini > span'),
              over = t => !!row && wide(t, e) > row.getBoundingClientRect().width - 1,
              [, month, num] = /^(\S+)\s(\d+)/.exec(m[0]),
              one = (a, b) => line(a, a + 1).top === line(b - 1, b).top,
              late = over(`${month} ${num},`) && one(at, at + month.length) && one(at + month.length + 1, end);
            if (!year || !((day && (tight || over(m[0]))) || late)) out.push('a date over two lines: ' + id(e));
          }
        }
  /* At the normal text size no word breaks over two lines, a range breaks only after its dash, and the arrow of a link stays with its last word. */
  if (big === 100) {
    for (const e of all)
      for (const n of e.childNodes)
        if (n.nodeType === 3 && !slides(e))
          for (const m of n.data.matchAll(/[^\s\u200b\/\-–—]{2,}/g)) {
            const g = document.createRange();
            g.setStart(n, m.index);
            g.setEnd(n, m.index + m[0].length);
            const r = [...g.getClientRects()].filter(x => x.width > 0.5);
            if (r.length > 1 && r.at(-1).top > r[0].bottom - 2)
              out.push('a word over two lines, ' + m[0] + ': ' + id(e));
          }
    for (const e of all)
      if (e.matches('.tail') && e.getClientRects().length > 1)
        out.push('a link arrow alone on its line: ' + id(e.parentElement));
  }
  for (const e of all)
    if (e.matches('.dots')) {
      const l = e.getBoundingClientRect().left;
      [...e.children].forEach((x, i, l2) => {
        const r = x.getBoundingClientRect();
        if ((!i || r.top > l2[i - 1].getBoundingClientRect().bottom - 2) && Math.abs(r.left - l) > 1)
          out.push('a dot shows at the start of a line: ' + id(e));
      });
    }
  const flat = words.filter(
    ([e]) =>
      !e.closest(
        '.tops, .bar, .searchbar, .mx-score, .mx-at, .side-pin, .tabs, .toast-box, thead, .sheet-head, .sheet-acts, .court > header, .law-bar',
      ) && !slides(e),
  );
  let hits = 0;
  for (let i = 0; i < flat.length && hits < 5; i++)
    for (let j = i + 1; j < flat.length; j++) {
      const [x, p] = flat[i],
        [y, q] = flat[j];
      if (x === y || x.contains(y) || y.contains(x)) continue;
      const w = Math.min(p.right, q.right) - Math.max(p.left, q.left),
        h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
      if (w > 2 && h > Math.min(p.height, q.height) * 0.45) {
        const pane = x.closest('.pane'),
          other = y.closest('.pane');
        if (pane !== other) continue;
        out.push('text over text: ' + id(x) + ' / ' + id(y));
        if (++hits > 4) break;
      }
    }
  for (const e of all)
    if (e.matches('button, a[href], input, select, [role=button]')) {
      const name = (
        e.getAttribute('aria-label') ||
        e.innerText ||
        (e.labels && [...e.labels].map(l => l.innerText).join(' ')) ||
        ''
      ).trim();
      if (!name) out.push('no name: ' + id(e));
      const q = ((e.matches('input') && e.closest('label')) || e).getBoundingClientRect(),
        more = getComputedStyle(e, '::after'),
        grow =
          more.position === 'absolute' && more.content !== 'none' && parseFloat(more.top) < 0
            ? -2 * parseFloat(more.top)
            : 0,
        /* A place for the thumb that goes on under the button counts only where a tap there does reach it. */
        under =
          more.position === 'absolute' && more.content !== 'none' && more.top === '0px' ? parseFloat(more.height) : 0,
        there = under > q.height && document.elementFromPoint(q.x + q.width / 2, q.y + under - 1.5),
        h = there && e.contains(there) ? under : q.height + grow,
        w = q.width + grow;
      if (e.matches('a.cite, .link, .more') && !e.matches('.cites a')) {
        if (h < 24) out.push('small target ' + Math.round(w) + 'x' + Math.round(h) + ': ' + id(e));
      } else if (h < 43.5 || w < 43.5) out.push('small target ' + Math.round(w) + 'x' + Math.round(h) + ': ' + id(e));
    }
  const ids = [...document.querySelectorAll('[id]')].map(e => e.id);
  ids.filter((x, i) => ids.indexOf(x) !== i).forEach(x => out.push('duplicate id ' + x));
  const hs = [...top.querySelectorAll('h1,h2,h3,h4')].filter(seen).map(h => +h.tagName[1]);
  hs.forEach((h, i) => {
    if (i && h > hs[i - 1] + 1) out.push('heading jumps from h' + hs[i - 1] + ' to h' + h);
  });
  const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true }),
    rgb = c => {
      cv.clearRect(0, 0, 1, 1);
      cv.fillStyle = c;
      cv.fillRect(0, 0, 1, 1);
      const d = cv.getImageData(0, 0, 1, 1).data;
      return [d[0], d[1], d[2], d[3] / 255];
    };
  const mix = (a, b) => a.slice(0, 3).map((x, i) => x * a[3] + b[i] * (1 - a[3])),
    lum = c => {
      const [r, g, b] = c.map(x => {
        x /= 255;
        return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
  const back = e => {
      const chain = [];
      for (let n = e; n; n = n.parentElement) {
        const c = rgb(getComputedStyle(n).backgroundColor);
        if (c[3]) chain.push(c);
        if (c[3] === 1) break;
      }
      let b = [255, 255, 255];
      chain.reverse().forEach(c => {
        b = mix(c, b);
      });
      return b;
    },
    dim = e => {
      let o = 1;
      for (let n = e; n; n = n.parentElement) o *= +getComputedStyle(n).opacity;
      return o;
    };
  for (const e of all) {
    const own = [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim());
    if (!own || e.closest(':disabled, [aria-disabled=true]')) continue;
    const s = getComputedStyle(e),
      b = back(e),
      f = rgb(s.color);
    f[3] *= dim(e);
    const c = mix(f, b),
      [x, y] = [lum(c), lum(b)].sort((m, n) => n - m),
      ratio = (x + 0.05) / (y + 0.05),
      px = parseFloat(s.fontSize),
      large = px >= 24 || (px >= 18.66 && +s.fontWeight >= 700);
    if (ratio < (large ? 3 : 4.5)) out.push('contrast ' + ratio.toFixed(2) + ': ' + id(e));
    if (px < (e.closest('.tops, .tabs, .bar') ? Math.min((12.9 * big) / 100, 18) : (12.9 * big) / 100))
      out.push('type ' + px + 'px: ' + id(e));
  }
  const sheet = document.querySelector('.sheet');
  if (sheet && innerWidth < 600 && Math.abs(sheet.getBoundingClientRect().bottom - innerHeight) > 1)
    out.push('sheet does not reach the bottom edge');
  if (sheet && !sheet.contains(document.activeElement)) out.push('focus is outside the open sheet');
  /* Save and Cancel stand under the part of a sheet that scrolls, never over it, and never past the edge. */
  const acts = document.querySelector('.sheet-acts');
  if (acts) {
    const a = acts.getBoundingClientRect(),
      b = document.querySelector('.sheet-body').getBoundingClientRect();
    if (b.bottom > a.top + 0.5) out.push('the buttons of a sheet cover what it says');
    if (a.bottom > innerHeight + 1.5) out.push('the buttons of a sheet are off the screen');
    if (b.height < 90) out.push('the buttons of a sheet leave no room to read it');
  }
  const f = document.querySelector('.tabs')?.getBoundingClientRect();
  if (f && f.bottom > innerHeight + 1) out.push('tab bar is off the screen');
  return [...new Set(out)];
}
test('screens: the checks themselves catch planted faults', async () => {
  const p = await open(),
    run = () => p.evaluate(`(${audit})(100)`);
  assert.deepEqual(await run(), []);
  for (const [css, want] of [
    ['.quick h2 { white-space: nowrap; letter-spacing: 3em; }', /text (off the screen|outside its box)/],
    ['.quick h2 { color: #bbb; }', /contrast/],
    ['.quick h2 { font-size: 9px; }', /type 9px/],
    ['.quick li button { min-height: 20px; padding: 0; }', /small target/],
    ['.quick h2 { margin-bottom: -40px; }', /text over text/],
    ['.screen { width: 130vw; }', /sideways/],
  ]) {
    const h = await p.addStyleTag({ content: css });
    assert.match((await run()).join('|'), want, css);
    await h.evaluate(e => e.remove());
  }
  for (const [html, want] of [
    ['<p style="width:9em">Aggravated · intimidation</p>', /a dot left at the end of a line/],
    ['<p style="width:6em">Offenses from January 1, 2024</p>', /a date over two lines/],
    /* In the line of a charge: a date that would fit, one that breaks inside its year, and one that breaks inside its day. */
    ['<p class="mini"><span style="width:13em">Offenses from December 22, 2025</span></p>', /a date over two lines/],
    [
      '<p class="mini"><span style="width:8em">Offenses from December&nbsp;22,&nbsp;2025</span></p>',
      /a date over two lines/,
    ],
    [
      '<p class="mini"><span style="width:6em">Offenses from December&nbsp;22, 2025</span></p>',
      /a date over two lines/,
    ],
    ['<p style="width:10em;text-wrap:wrap">Probation for 12 months</p>', /a number cut from its unit/],
    ['<p style="width:11em;text-wrap:wrap">Suspended for a 90-month term</p>', /a number cut from its unit/],
    [
      '<small class="dots" style="padding-left:12px;width:9em"><span>One fact</span><span>another one</span></small>',
      /a dot shows at the start of a line/,
    ],
    ['<p style="width:4em">Registration</p>', /a word over two lines, Registration/],
    [
      '<p style="width:1.6em"><a class="cite" href="https://example.org/">Act 1 <span class="tail" style="white-space:normal">of <svg width="13" height="13"></svg></span></a></p>',
      /a link arrow alone on its line/,
    ],
  ]) {
    await p.evaluate(h => {
      const d = document.createElement('div');
      d.id = 'planted';
      d.innerHTML = h;
      document.querySelector('.screen').append(d);
    }, html);
    assert.match((await run()).join('|'), want, html);
    await p.evaluate(() => document.querySelector('#planted').remove());
  }
  /* A line that is narrower than the date, or than its month and day, leaves it no other way. */
  for (const width of ['8em', '6em']) {
    await p.evaluate(w => {
      const d = document.createElement('p');
      d.id = 'planted';
      d.className = 'mini';
      d.innerHTML = `<span style="width:${w}">Offenses from December 22, 2025</span>`;
      document.querySelector('.screen').append(d);
    }, width);
    assert.doesNotMatch((await run()).join('|'), /over two lines/, width);
    await p.evaluate(() => document.querySelector('#planted').remove());
  }
  await p.evaluate(() => {
    const b = document.createElement('button');
    b.style.cssText = 'width:60px;height:60px';
    document.querySelector('.screen').append(b);
  });
  assert.match((await run()).join('|'), /no name/);
  await close(p);
});
/* Five ranges such as 186–240 are the widest row in the app. They stand side by side where they fit, and one below the other where they do not. */
test('screens: five long ranges fit every phone, at the usual size and with Larger text', async () => {
  const p = await open(),
    bad = [],
    WIDEST = '180–240 180–240 180–240 180–240 186–240',
    sizes = [
      [320, 568],
      [344, 882],
      [375, 667],
      [390, 844],
      [430, 932],
      [740, 360],
      [844, 390],
      [1194, 834],
    ],
    at = async (where, big) => {
      for (const [width, height] of sizes) {
        /* Twice, since WebKit takes note of a new screen only when the window changes after it. */
        await p.setViewportSize({ width: width - 1, height });
        await p.setViewportSize({ width, height });
        await p.waitForTimeout(120);
        (await p.evaluate(`(${audit})(${big})`)).forEach(x => bad.push(`${where}, ${width} wide, ${big}%: ${x}`));
      }
      await p.setViewportSize({ width: 390, height: 844 });
      await p.waitForTimeout(120);
    },
    stands = async (down, what) => {
      /* The ranges of all five scores stand behind “Compare all five scores” since December 28, 2026. The row above the answer has the scores alone. */
      if (
        (await p.evaluate(() => document.querySelector('[data-part=scores] .prs').classList.contains('down'))) !== down
      )
        bad.push(what + (down ? ' should stand one below the other' : ' should stand side by side'));
    },
    /* Back to the list first, where a charge is still open. */
    from = async q => {
      await tab(p, 'Charges');
      if (await p.locator('.detail').count()) await p.locator('.bar .back').click();
      await look(p, q);
      await unfold(p, 'scores');
    };
  await add(p, 'murder third degree victim under 13');
  for (const big of [100, 118]) {
    if (big > 100) {
      await tab(p, 'Guide');
      await row(p, 'Appearance').click();
      await p.locator('.sheet .switch-row', { hasText: 'Larger text' }).click();
      await shut(p);
    }
    await from('murder third degree victim under 13');
    assert.equal((await p.locator('.detail .prs .t').allInnerTexts()).join(' ').replace(/\u2060/g, ''), WIDEST);
    await stands(big > 100, `long ranges at ${big}%`);
    await at('charge', big);
    await tab(p, 'Case');
    await court(p);
    await at('court', big);
    await p.keyboard.press('Escape');
    await p.waitForSelector('.court', { state: 'detached' });
    /* Short ranges, which most charges have, stay side by side in larger type too. */
    await from('simple assault');
    await stands(false, `short ranges at ${big}%`);
    await at('short ranges', big);
  }
  if (bad.length) throw new Error(bad.length + ' problems\n   ' + [...new Set(bad)].slice(0, 22).join('\n   '));
  await close(p);
});
/* The row of scores with their ranges: how it stands, how it should stand, and where the page is. */
const FIVE = '.detail [data-part=scores]',
  strip = (p, within) =>
    p.evaluate(s => {
      const r = document.querySelector(s + ' .prs'),
        x = r.cloneNode(true),
        page = r.closest('.page, .pane') || document.scrollingElement;
      x.classList.remove('down');
      r.after(x);
      const tight = x.scrollWidth > x.clientWidth;
      x.remove();
      const [a, b] = [...r.children].map(c => c.getBoundingClientRect().top);
      return { down: b > a + 1, tight, at: page.scrollTop };
    }, within),
  larger = async p => {
    await tab(p, 'Guide');
    await row(p, 'Appearance').click();
    await p.locator('.sheet .switch-row', { hasText: 'Larger text' }).click();
    await shut(p);
  },
  size = async (p, width, height) => {
    /* Twice, since WebKit takes note of a new screen only when the window changes after it. */
    await p.setViewportSize({ width: width - 7, height });
    await p.waitForTimeout(80);
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(150);
  };
test('an answer that turns the row of scores stays where it was tapped', async () => {
  for (const [where, big, width, height, q, words] of [
    ['.detail', false, 320, 568, 'drug delivery resulting in death', 'Used'],
    ['.detail', true, 402, 760, 'attempt murder serious bodily injury', 'Possessed'],
    ['.detail', false, 900, 700, '908.1(a)(2)', 'Possessed'],
  ]) {
    const p = await open(),
      name = [where, width, q].join(' ');
    if (big) await larger(p);
    await size(p, width, height);
    if (where === '.court') {
      await add(p, q);
      await tab(p, 'Case');
      await court(p);
    } else {
      await look(p, q);
      await unfold(p, 'facts', 'scores');
    }
    await p.waitForSelector(where + ' .weapon');
    const answer = t =>
        p
          .locator(`${where} .page:not([inert]) .weapon [role=radio], .detail .weapon [role=radio]`)
          .filter({ hasText: new RegExp('^' + t) })
          .last(),
      top = async t => (await answer(t).boundingBox()).y;
    const put = async share => {
      await answer(words).evaluate((e, y) => {
        const page = e.closest('.page, .pane') || document.scrollingElement;
        page.scrollTop += e.getBoundingClientRect().top - y;
      }, height * share);
      await p.waitForTimeout(80);
    };
    /* The question stands below the middle of the screen. The row is above it, on the screen or not. */
    for (const share of [0.55, 0.75]) {
      await put(share);
      for (const t of [words, 'No']) {
        const one = await strip(p, FIVE),
          y = await top(t),
          b = await answer(t).boundingBox();
        await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
        await p.waitForTimeout(120);
        const two = await strip(p, FIVE);
        assert.notEqual(two.down, one.down, name + ': the row did not turn, so this shows nothing');
        assert.equal(await answer(t).getAttribute('aria-checked'), 'true', name);
        assert.ok(Math.abs((await top(t)) - y) < 1.5, `${name}: “${t}” went from ${y} to ${await top(t)}`);
      }
    }
    /* The same with the arrow keys, higher on the screen, so that every answer is in view and the browser has no reason to scroll. */
    await put(0.35);
    const y = await top('No');
    await answer('No').focus();
    for (let n = 0; n < 3 && (await answer(words).getAttribute('aria-checked')) !== 'true'; n++)
      await p.keyboard.press('ArrowRight');
    await p.waitForTimeout(120);
    assert.equal(await answer(words).getAttribute('aria-checked'), 'true', name);
    assert.ok(Math.abs((await top('No')) - y) < 1.5, `${name}, by key: from ${y} to ${await top('No')}`);
    await close(p);
  }
});
test('the row of scores: the place on the page, a new width and another line', async () => {
  const p = await open();
  await size(p, 320, 568);
  const q = 'murder third degree victim under 13';
  /* Near the end of a charge, the same place is there again after another screen. */
  await look(p, q);
  await unfold(p, 'scores');
  assert.equal((await strip(p, FIVE)).down, true);
  for (const up of [0, 100]) {
    await p.evaluate(up => {
      const s = document.scrollingElement;
      s.scrollTop = s.scrollHeight - s.clientHeight - up;
    }, up);
    await p.waitForTimeout(80);
    const { at } = await strip(p, FIVE);
    await tab(p, 'Matrix');
    await tab(p, 'Charges');
    await p.waitForSelector('.detail');
    await p.waitForTimeout(150);
    assert.ok(Math.abs((await strip(p, FIVE)).at - at) < 1.5, up + ' above the end');
  }
  /* Another line of a charge in the case opens at its beginning. */
  await p.locator('.bar .back').click();
  await look(p, '3011(a)(1)');
  await p.locator('.bar .act', { hasText: 'Add to case' }).click();
  const others = p.locator('.detail section', { hasText: /^Other lines/ }),
    turned = new Set();
  await others.waitFor();
  /* Both parts are closed again on each line that is opened. The row that opens the other lines shows them all. */
  await unfold(p, 'scores', 'lines');
  const lines = await others.locator('button.row').count();
  for (let n = 0; n < Math.min(lines, 8); n++) {
    const one = await strip(p, FIVE);
    await others.locator('button.row').nth(n).click();
    await p.waitForTimeout(150);
    const at = await p.evaluate(
      () => (document.querySelector('.detail').closest('.pane') || document.scrollingElement).scrollTop,
    );
    assert.equal(at, 0, 'line ' + n + ' opens at ' + at);
    await unfold(p, 'scores', 'lines');
    const two = await strip(p, FIVE);
    turned.add(one.down !== two.down);
  }
  assert.ok(turned.has(true), 'no line turned the row, so this shows nothing');
  /* A jump from one width to another, with nothing in between. */
  await larger(p);
  for (const [q, one, two] of [
    ['attempt murder serious bodily injury', 410, 412],
    ['attempt murder serious bodily injury', 372, 390],
    ['simple assault', 390, 360],
  ]) {
    await size(p, one, 800);
    await tab(p, 'Charges');
    if (await p.locator('.detail').count()) await p.locator('.bar .back').click();
    await look(p, q);
    await unfold(p, 'scores');
    for (const width of [two, one, two]) {
      await p.setViewportSize({ width, height: 800 });
      await p.waitForTimeout(250);
      const { down, tight } = await strip(p, FIVE);
      assert.equal(down, tight, `${q}, ${width} wide`);
      if (q === 'simple assault') assert.equal(down, false, 'short ranges stand side by side, ' + width + ' wide');
    }
  }
  await close(p);
});
test('the heading over the scores fits a small phone at twice the usual type', async () => {
  for (const width of [280, 320, 360]) {
    const p = await open('small', { big: 200 });
    await size(p, width, 653);
    /* A charge with a range. A search for retail theft alone now begins with the summary offense, which has no score row [C01]. */
    await look(p, 'retail theft 3rd offense');
    await p.waitForSelector('.detail .prs');
    const over = await p.evaluate(() => {
      const d = document.scrollingElement;
      return [
        d.scrollWidth - d.clientWidth,
        document.querySelector('.hero-prs h2').scrollWidth - document.querySelector('.hero-prs h2').clientWidth,
      ];
    });
    assert.deepEqual(over, [0, 0], width + ' wide');
    await close(p);
  }
});
const SIZES = [
  ['phone', 'light'],
  ['phone', 'dark'],
  ['small', 'light'],
  ['ipad', 'light'],
  ['ipad', 'dark'],
  ['ipadp', 'dark'],
  ['land', 'light'],
  ['maxland', 'dark'],
  ['fold', 'light'],
  ['phone', 'light', 150],
  ['phone', 'dark', 200],
  ['small', 'light', 165],
  ['ipad', 'light', 165],
  ['ipad', 'dark', 236],
  ['land', 'light', 118],
  ['maxland', 'dark', 150],
  ['land', 'dark', 200],
];
for (const [size, scheme, big] of SIZES)
  test(`screens hold together: ${size}, ${scheme}${big ? ', text at ' + big + '%' : ''}`, async () => {
    const p = await open(size, { scheme, big }),
      bad = [];
    for (const [name, go, back] of WALK) {
      await go(p);
      await p.waitForTimeout(60);
      (await p.evaluate(`(${audit})(${big || 100})`)).forEach(x => bad.push(name + ': ' + x));
      if (back) await back(p);
    }
    if (bad.length) throw new Error(bad.length + ' problems\n   ' + [...new Set(bad)].slice(0, 22).join('\n   '));
    await close(p);
  });

/* The tests of the December 24, 2026 review, one file for each finding. */
for (const f of fs.readdirSync('tests/review-ui').sort())
  if (/^\d.*\.mjs$/.test(f))
    (await import('./review-ui/' + f)).default({
      ...{ test, open, tab, find, add, look, text, shut, about, court, row, close },
      ...{ url, eng, WEB, DIST, S, assert, browser, audit, SIZES, keepIt, pdf, WALK },
    });

if (!jobs.length) {
  console.log('No test has a name that matches ' + process.argv[3]);
  process.exit(1);
}
let failed = 0;
const start = Date.now(),
  queue = [...jobs];
await Promise.all(
  Array.from({ length: +process.env.PAGES || 6 }, async () => {
    for (let j; (j = queue.shift()); ) {
      const t = Date.now();
      try {
        await j[1]();
        console.log(`ok    ${eng}  ${j[0]}  ${Date.now() - t} ms`);
      } catch (e) {
        failed++;
        if (process.env.SHOT) await browser.contexts().at(-1)?.pages()[0]?.screenshot({ path: 'failed.png' });
        /* The line of the step that failed, so that a log says where to look. */
        const at = (String(e.stack).match(/tests[\\/][\w./\\-]+:\d+/) || [''])[0];
        console.log(`FAIL  ${eng}  ${j[0]}  ${at}\n   ${String(e.message).slice(0, 2600)}`);
      }
    }
  }),
);
console.log(
  `${eng}: ${jobs.length - failed} of ${jobs.length} passed in ${((Date.now() - start) / 1000).toFixed(1)} s`,
);
await browser.close();
srv.close();
process.exit(failed ? 1 : 0);
