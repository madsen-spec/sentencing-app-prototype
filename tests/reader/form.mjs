/* The intake form in a real browser engine with its real reader, on the built app. Only the fictional pages that came with the form. No phone is part of this.
   Needs a build with reader-files/ in place (reader/README.md). DIST=dist-web tries the web version, where the reader comes over the net and the app must work without one afterwards.
   usage: node tests/reader/form.mjs [webkit|chromium] [only-regex]   SHOTS=dir keeps pictures of the steps. */
import { spawnSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const eng = process.argv[2],
  only = new RegExp(process.argv[3] || '.', 'i');
if (!['webkit', 'chromium'].includes(eng)) {
  const codes = ['chromium', 'webkit'].map(
    e => spawnSync(process.execPath, [import.meta.filename, e, process.argv[2] || '.'], { stdio: 'inherit' }).status,
  );
  process.exit(codes.some(Boolean) ? 1 : 0);
}
const DIST = process.env.DIST || 'dist',
  WEB = fs.existsSync(path.join(DIST, 'sw.js')),
  DOCS = path.resolve(import.meta.dirname, '../fixtures/form'),
  SHOTS = process.env.SHOTS,
  T = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.mjs': 'text/javascript',
    '.css': 'text/css',
    '.wasm': 'application/wasm',
    '.json': 'application/json',
    '.pdf': 'application/pdf',
  };
if (!fs.existsSync(path.join(DIST, 'reader'))) {
  console.log('NOT RUN: this build has no reader. See reader/README.md.');
  process.exit(2);
}
/* fault(address, answer, content): true where it has dealt with the request itself. */
const serve = async fault => {
  const srv = http
    .createServer((q, r) => {
      const at = decodeURI(q.url.split('?')[0]);
      fs.readFile(path.join(DIST, at === '/' ? 'index.html' : at), (e, d) => {
        if (fault?.(at, r, d)) return;
        r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(at === '/' ? '.html' : at)] || '' });
        r.end(d);
      });
    })
    .listen(0);
  await new Promise(r => srv.on('listening', r));
  return srv;
};
const pw = await import('playwright'),
  srv = await serve(),
  url = 'http://localhost:' + srv.address().port,
  browser = await pw[eng].launch(
    eng === 'chromium' ? { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } : {},
  ),
  jobs = [],
  test = (name, fn) => only.test(name) && jobs.push([name, fn]),
  doc = f => path.join(DOCS, f);

async function open({ size = [390, 844], scheme = 'light', motion = 'reduce', root, allow, from = url } = {}) {
  const c = await browser.newContext({
      viewport: { width: size[0], height: size[1] },
      colorScheme: scheme,
      hasTouch: true,
      reducedMotion: motion,
      acceptDownloads: true,
      ...(SHOTS && { deviceScaleFactor: 2 }),
      ...(allow && { permissions: allow }),
    }),
    p = await c.newPage();
  p.setDefaultTimeout(20000);
  p.trouble = [];
  p.away = [];
  p.on('pageerror', e => p.trouble.push(e.message));
  p.on('console', m => m.type() === 'error' && p.trouble.push(m.text() + ' ' + (m.location()?.url || '')));
  p.on('request', r => !r.url().startsWith(from) && !/^(data|blob):/.test(r.url()) && p.away.push(r.url()));
  p.on('request', r => r.method() !== 'GET' && p.away.push(r.method() + ' ' + r.url()));
  await p.addInitScript(() => {
    const live = (window.__urls = new Set()),
      { createObjectURL: make, revokeObjectURL: drop } = URL;
    URL.createObjectURL = b => {
      const u = make.call(URL, b);
      live.add(u);
      return u;
    };
    URL.revokeObjectURL = u => (live.delete(u), drop.call(URL, u));
  });
  /* The size that a person sets for all letters. */
  if (root)
    await p.addInitScript(px => {
      document.addEventListener('DOMContentLoaded', () =>
        document.documentElement.style.setProperty('font-size', px, 'important'),
      );
    }, root);
  await p.goto(from + '/');
  await p.waitForSelector('.tabs');
  return p;
}
async function close(p) {
  assert.deepEqual(p.trouble, [], 'errors on the page');
  assert.deepEqual(p.away, [], 'requests to somewhere else');
  await p.context().close();
}
const text = async (p, s) =>
    (await p.locator(s).first().innerText())
      .replace(/[\u200b\u2060]/g, '')
      .replace(/[\u00a0\s]+/g, ' ')
      .trim(),
  foot = '.ci-foot .btn',
  shot = async (p, name) => {
    if (!SHOTS) return;
    fs.mkdirSync(SHOTS, { recursive: true });
    await p.waitForTimeout(250);
    await p.screenshot({ path: path.join(SHOTS, `${eng}-form-${name}.png`) });
  },
  start = async p => {
    await p.locator('[data-id=form]').click();
    await p.locator('[data-id=form-type]').waitFor();
  },
  give = async (p, f) => {
    await p.locator('.ci-dialog input[type=file]').setInputFiles(f);
  },
  read = async (p, f) => {
    await give(p, doc(f));
    await p.locator('.fm-title').waitFor({ timeout: 60000 });
  },
  /* What a careful person does with each entry in doubt is not the matter here, so each is taken as it stands. */
  settle = async p => {
    for (let n; (n = await p.locator('.fm-look .link').count()); ) {
      await p.locator('.fm-look .link').first().click();
      await p.waitForFunction(k => document.querySelectorAll('.fm-look .link').length < k, n);
    }
  },
  /* change: other words for a box, by its key. */
  through = async (p, change = {}) => {
    for (const n of [1, 2, 3, 4, 5]) {
      assert.match(await text(p, '.ci-pages [aria-current]'), new RegExp(`${n}$`));
      for (const [k, t] of Object.entries(change)) {
        const box = p.locator('#fm-' + k);
        if (await box.count()) await box.fill(t);
      }
      await settle(p);
      await p.locator(foot).click();
    }
    await p.locator('.ci-title').waitFor();
  },
  pickAll = async p => {
    for (const x of await p.locator('.ci-match').all()) {
      await x.locator('input[type=radio]').first().check();
      await x.locator('select').selectOption('listed');
      const differs = x.locator('.ci-tick input');
      if (await differs.count()) await differs.check();
    }
  },
  pickOut = async p => {
    for (const tick of await p.locator('.ci-match .ci-tick input').all()) await tick.check();
  },
  commitNow = async p => {
    await p.locator(foot).click();
    await p.locator('dialog.ci-dialog').waitFor({ state: 'detached' });
  },
  commit = async p => {
    assert.equal(await p.locator(foot).isDisabled(), true, 'not before the last confirmation');
    await p.locator('.ci-final input').check();
    await commitNow(p);
  },
  /* Everything that the browser holds for this address, as one text. */
  held = p =>
    p.evaluate(async () => {
      const all = [JSON.stringify(localStorage), JSON.stringify(sessionStorage), location.href, document.title];
      for (const d of (await indexedDB.databases?.()) || []) all.push(d.name);
      if (globalThis.caches)
        for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) all.push(r.url);
      return all.join('\n');
    });

test('typed PDF on a phone: five sections, five counts, the case, the answers beside it, and Undo', async () => {
  const p = await open();
  await start(p);
  assert.match(await text(p, '.ci-body'), /into the empty case that is open/);
  await shot(p, '01-page');
  await read(p, 'five.pdf');
  await shot(p, '02-answers');
  assert.equal(await p.locator('#fm-client').inputValue(), 'JORDAN SAMPLE');
  assert.equal(await p.locator('.fm-clip').count(), 0, 'exact answers need no piece of the page');
  await through(p);
  assert.equal(await p.locator('.ci-match').count(), 5);
  assert.equal(await p.locator('.ci-match input[type=radio]:checked').count(), 0, 'no line is picked by itself');
  await shot(p, '03-charges');
  await pickAll(p);
  /* Two counts of the example are dated after the arrest. */
  assert.equal(await p.locator('.ci-match .notice', { hasText: 'after the arrest on November 9, 2026' }).count(), 2);
  assert.match(await text(p, '.ci-final'), /5 charges, prior record score 2, marked as assumed/);
  /* What goes in is named, and a choice on this page is added to it. */
  assert.match(
    await text(p, '.ci-final'),
    /The answers about the defendant go in too: .*work with children.*citizenship.*can show in a report/,
  );
  assert.doesNotMatch(await text(p, '.ci-final'), /with its deadlines/);
  await p.locator('.fm-more input').check();
  assert.match(await text(p, '.ci-final'), /the arrest on November 9, 2026, with its deadlines/);
  await p.locator('.fm-more input').uncheck();
  assert.match(await text(p, '.fm-dates'), /CHECK NOTICE DATE.*No full date.*STATUS.*January 6, 2027/);
  for (const s of await p.locator('.fm-more select').all()) assert.equal(await s.inputValue(), '', 'left open');
  assert.equal(await p.locator('.fm-more input').isChecked(), false);
  await commit(p);
  await shot(p, '04-case');
  assert.equal(await p.locator('.line').count(), 5);
  assert.match(await text(p, '.case'), /2, assumed/);
  assert.deepEqual(
    await p
      .locator('.line .count-of')
      .allInnerTexts()
      .then(l => l.map(t => t.replace(/\D/g, ''))),
    ['1', '2', '3', '5', '7'],
  );
  assert.match(await text(p, '[data-id=reminders]'), /Dates from the interview 3 to check/);
  await p.locator('[data-id=interview]').click();
  assert.match(await text(p, '.answers'), /JORDAN SAMPLE.*202-555-0145.*0\.171/);
  await shot(p, '05-interview');
  await p.keyboard.press('Escape');
  await p.locator('.sheet').waitFor({ state: 'detached' });
  const kept = await held(p);
  for (const secret of ['JORDAN', '202-555', 'DEMO', '0.171', 'EXAMPLE', '1994', 'ARD', 'CHECK NOTICE'])
    assert.ok(!kept.includes(secret), secret + ' is in the browser');
  assert.equal(await p.evaluate(() => window.__urls.size), 0, 'the picture of the page is given back');
  /* A reload keeps the case and ends the interview. */
  await p.reload();
  await p.waitForSelector('.tabs');
  await p.locator('.tabs button', { hasText: 'Case' }).click();
  assert.equal(await p.locator('.line').count(), 5);
  assert.equal(await p.locator('[data-id=interview]').count(), 0);
  assert.equal(await p.locator('[data-id=reminders]').count(), 1, 'the dates stay');
  await close(p);
});
test('the dates of an interview: named on the last page, one row on Case, an answer for each, and none in Court view', async () => {
  const p = await open(),
    row = p.locator('[data-id=reminders]'),
    block = name => p.locator('.sheet section', { has: p.locator('h2', { hasText: name }) }),
    save = async () => {
      await p.locator('.sheet .btn', { hasText: 'Save' }).click();
      await p.locator('.sheet').waitFor({ state: 'detached' });
    },
    where = () => row.evaluate(e => e.closest('.first').className);
  await p.clock.setFixedTime(new Date('2026-12-31T10:00:00-05:00'));
  await start(p);
  await read(p, 'five.pdf');
  await through(p, { urgent: 'CHECK NOTICE DATE 01/04/2027, PFA HEARING 1/12/27 at 9:30 am' });
  await pickAll(p);
  const dates = p.locator('.fm-dates li');
  assert.deepEqual(
    await dates
      .locator('b')
      .allInnerTexts()
      .then(l => l.map(t => t.replace(/\u00a0/g, ' '))),
    ['January 4, 2027', 'January 12, 2027, 9:30 a.m.', 'January 6, 2027', 'November 9, 2026, 4:20 p.m.'],
  );
  assert.match(await text(p, '.ci-final'), /and 4 reminders to check\..*go no further\. Only the dates above do\./);
  /* One is left out, and one comes back. */
  await dates
    .nth(2)
    .getByRole('button', { name: /^Leave out/ })
    .click();
  assert.match(await dates.nth(2).innerText(), /Not in the case/);
  await dates
    .nth(1)
    .getByRole('button', { name: /^Leave out/ })
    .click();
  await dates
    .nth(1)
    .getByRole('button', { name: /^Put back/ })
    .click();
  assert.match(await text(p, '.ci-final'), /and 3 reminders to check\./);
  await commit(p);
  /* Nobody was asked about the arrest yet, so the row stands above the figures. */
  assert.match(await where(), /now/);
  assert.match(
    await text(p, '[data-id=reminders]'),
    /Dates from the interview 3 to check Order, notice or deadline: January 4, 2027\.$/,
  );
  const due = await p.locator('.due[data-key]').count();
  await row.click();
  assert.equal(await p.locator('.sheet section').count(), 3);
  assert.equal(await p.locator('.sheet [aria-checked=true]').count(), 0, 'no answer is marked by itself');
  /* The words of the form stand before the first date, because they tell two alike apart. */
  assert.match(await text(p, '.sheet'), /On the form .*“CHECK NOTICE DATE 01\/04\/2027.* January 4, 2027 Remove/);
  await block('January 4').getByRole('radio', { name: 'Yes' }).click();
  await block('January 12').getByRole('radio', { name: 'No', exact: true }).click();
  await block('January 12').locator('input[type=date]').fill('2027-01-14');
  await block('November 9').getByRole('radio', { name: 'Not known' }).click();
  await save();
  /* Each was answered, and none is near: it waits with what comes next, and the focus goes with it. */
  await p.waitForFunction(() => document.activeElement?.dataset.id === 'reminders');
  assert.match(await where(), /next/);
  assert.equal(await p.locator('.due[data-key]').count(), due, 'nothing is counted from them');
  /* The row shows that the answers were taken, and what is left. */
  assert.match(
    await text(p, '[data-id=reminders]'),
    /1 to check Order, notice or deadline: January 4, 2027\. Confirmed\.$/,
  );
  await p.reload();
  await p.waitForSelector('.tabs');
  await p.locator('.tabs button', { hasText: 'Case' }).click();
  assert.match(await text(p, '[data-id=reminders]'), /1 to check/);
  /* The arrest goes in with Yes, a date goes off the list, and one Undo takes both back. */
  await row.click();
  assert.match(await text(p, '.sheet'), /January 14, 2027 Remove Order, notice or deadline\. Confirmed\./);
  assert.equal(await p.locator('.sheet h2', { hasText: 'On the form' }).count(), 0, 'the words went with the window');
  await block('January 4')
    .getByRole('button', { name: /^Remove/ })
    .click();
  assert.match(await block('January 4').innerText(), /It leaves the list when you save/);
  await block('November 9').getByRole('radio', { name: 'Yes' }).click();
  await save();
  assert.match(
    await text(p, '[data-id=reminders]'),
    /Confirmed Next event|Confirmed Order, notice or deadline: January 14, 2027\. The app/,
  );
  assert.match(await text(p, '.toast'), /Arrest entered\. Date removed/);
  await p.locator('.toast button', { hasText: 'Undo' }).click();
  await p.waitForFunction(() => /1\sto\scheck/.test(document.querySelector('[data-id=reminders]').innerText));
  await p.locator('[data-id=court]').click();
  await p.locator('.court').waitFor();
  assert.doesNotMatch(await p.locator('.court').innerText(), /from the interview|January (4|12|14)/i);
  await close(p);
});
test('Undo takes the whole case back, and a case that is open is set aside, not changed', async () => {
  const p = await open();
  await p.locator('.search input, input[type=search]').first().fill('simple assault');
  await p.locator('.add').first().click();
  await p.locator('.tabs button', { hasText: 'Case' }).click();
  assert.equal(await p.locator('.line').count(), 1);
  await start(p);
  assert.match(await text(p, '.ci-body'), /into a new case.*stays as it is/);
  await read(p, 'two.pdf');
  await through(p);
  await pickAll(p);
  await commit(p);
  assert.equal(await p.locator('.line').count(), 2);
  await p.locator('.toast button', { hasText: 'Undo' }).click();
  await p.waitForFunction(() => document.querySelectorAll('.line').length === 1);
  assert.equal(await p.locator('[data-id=interview]').count(), 0);
  await close(p);
});
test('letters like handwriting: what is in doubt stops the section, and a change lifts it', async () => {
  const p = await open();
  await start(p);
  await read(p, 'pen.jpg');
  await shot(p, '10-pen');
  assert.equal(await p.locator(foot).isDisabled(), true);
  assert.match(await text(p, '.ci-foot'), /entries need a look first/);
  assert.ok((await p.locator('.fm-clip').count()) > 8);
  await p.locator('.ci-foot .link').click();
  await p.waitForFunction(() => document.activeElement?.closest('.lacks'));
  await p.locator('#fm-dob').fill('03/17/1994');
  assert.equal(await p.locator('#fm-dob-look').count(), 0);
  await through(p);
  await p.locator('.ci-dialog .link', { hasText: 'Back to the answers' }).click();
  /* A correction opens its section again. */
  await p.locator('.ci-pages button').nth(1).click();
  await p.locator('#fm-c1_grade').fill('F1');
  await p.locator('#fm-c1_date').fill('11/09/2026');
  await p.locator('#fm-c1_cite').fill('18 2702(a)(1)');
  assert.match(await text(p, foot), /Section 2 of 5/);
  await p.locator(foot).click();
  await p.locator('.ci-title').waitFor();
  assert.equal(await p.locator('.ci-match').first().locator('input[type=radio]').count(), 2);
  await close(p);
});
test('a photo at an angle on a computer: the page stands beside the answers and shows the place', async () => {
  const p = await open({ size: [1440, 900] });
  await start(p);
  await read(p, 'angle.jpg');
  await p.locator('.fm-split > .pv img').waitFor();
  await p.locator('#fm-docket').focus();
  await p.locator('.fm-split > .pv .pv-main').waitFor();
  await shot(p, '20-wide');
  await close(p);
});
test('another paper, an empty file and a picture that is none: each says what to do', async () => {
  const p = await open(),
    says = r => p.locator('.ci-error', { hasText: r }).waitFor({ timeout: 60000 });
  await start(p);
  await give(p, path.resolve(DOCS, '../complaint/Page-1.jpg'));
  await says(/not recognized as the intake form/);
  await shot(p, '30-refused');
  await give(p, path.resolve(DOCS, '../complaint/Complaint.pdf'));
  await says(/one page/);
  await give(p, { name: 'x.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('no picture') });
  await says(/could not be opened/);
  await give(p, { name: 'x.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(0) });
  await says(/empty/);
  p.trouble = p.trouble.filter(t => !/blob:/.test(t));
  await close(p);
});
test('typed by hand with the keyboard alone, without a charge, and Close asks first', async () => {
  const p = await open({ size: [820, 1180] });
  await p.locator('[data-id=form]').focus();
  await p.keyboard.press('Enter');
  await p.locator('[data-id=form-type]').waitFor();
  await p.locator('[data-id=form-type]').focus();
  await p.keyboard.press('Enter');
  /* The new page puts the focus on its heading a moment after it is drawn. Without this wait the test typed faster than that on a busy computer. */
  await p.waitForFunction(() => document.activeElement?.id === 'ci-title');
  await p.locator('#fm-client').focus();
  await p.keyboard.type('Made Up');
  await p.keyboard.press('Tab');
  await p.keyboard.type('01/02/1990');
  assert.equal(await p.locator('#fm-dob').inputValue(), '01/02/1990');
  await p.keyboard.press('Escape');
  await p.locator('.ci-sure').waitFor();
  await p.waitForFunction(() => /Stay/.test(document.activeElement.textContent));
  await p.keyboard.press('Enter');
  await p.locator('.ci-sure').waitFor({ state: 'detached' });
  for (let i = 0; i < 5; i++) {
    if (i === 1) {
      await p.locator('.ci-add').focus();
      await p.keyboard.press('Enter');
      await p.waitForFunction(() => document.activeElement?.id === 'fm-c2_n');
    }
    await p.locator(foot).focus();
    await p.keyboard.press('Enter');
    await p.waitForTimeout(80);
  }
  await p.locator('.ci-title', { hasText: 'No charge on the form' }).waitFor();
  await p.locator('.ci-final input').focus();
  await p.keyboard.press('Space');
  await p.locator(foot).focus();
  await p.keyboard.press('Enter');
  await p.locator('dialog.ci-dialog').waitFor({ state: 'detached' });
  assert.equal(await p.locator('.line').count(), 0);
  await p.locator('[data-id=interview]').click();
  assert.match(await text(p, '.answers'), /Made Up/);
  await close(p);
});
test('the count total and a double number keep the case closed until they are right', async () => {
  const p = await open();
  await start(p);
  await read(p, 'two.pdf');
  await p.locator('.ci-pages button').nth(1).click();
  await p.locator('#fm-total').fill('3');
  await p.locator('.ci-pages button').nth(0).click();
  await through(p);
  await p.locator('.notice.stop', { hasText: 'The count total is 3, and 2 charges are filled in' }).waitFor();
  await pickAll(p);
  assert.equal(await p.locator('.ci-final input').isDisabled(), true);
  await p.locator('.ci-match .link', { hasText: 'Leave this count out' }).first().click();
  assert.equal(await p.locator('.ci-final input').isDisabled(), true, 'the total still differs');
  await close(p);
});
test('the last page names what each count still needs, and one tap goes to the very field, also with motion', async () => {
  const p = await open({ size: [320, 568], motion: 'no-preference' });
  await start(p);
  await read(p, 'five.pdf');
  await through(p);
  const says = () => text(p, '.ci-foot .foot'),
    next = () => p.locator('.ci-foot .foot .link').click(),
    /* The focus is on it, and it is seen between the head and the foot. */
    at = async s => {
      await p.waitForFunction(s => document.activeElement?.matches(s), s);
      await p.waitForFunction(() => {
        const r = document.activeElement.getBoundingClientRect(),
          b = document.querySelector('.ci-body').getBoundingClientRect();
        return r.top >= b.top && r.bottom <= b.bottom;
      });
    };
  assert.equal(await says(), '5 counts to finish. Show the next');
  assert.equal(await p.locator('.ci-lacks .link').count(), 5);
  await next();
  await at('#fm-c1-lines input');
  await p.keyboard.press('Space');
  await p.locator('.ci-lacks .link[aria-label="Count 1: say how it is charged"]').click();
  await at('#fm-c1-form');
  await p.locator('#fm-c1-form').selectOption('listed');
  await p.waitForFunction(() => /^4 counts/.test(document.querySelector('.ci-foot .foot').textContent));
  await pickAll(p);
  assert.equal(await p.locator('.ci-lacks').count(), 0);
  assert.equal(await says(), 'One box is left to tick. Show it');
  await next();
  await at('.ci-final input');
  /* What stayed open is named beside the last box. It may stay open. */
  const unset = p.locator('.ci-final p', { hasText: 'Left open' });
  assert.match(
    (await unset.innerText()).replace(/\s+/g, ' '),
    /^Left open: charging paper, county, the arrest, earlier DUI or DUI diversion and earlier sexual offense conviction\. Show them$/,
  );
  assert.ok(
    await unset.evaluate(e => {
      const r = e.getBoundingClientRect(),
        b = document.querySelector('.ci-body').getBoundingClientRect();
      return r.top >= b.top && r.bottom <= b.bottom;
    }),
    'it is seen with the box',
  );
  await unset.locator('.link').click();
  await at('#fm-paper');
  for (const s of await p.locator('.fm-more select').all()) await s.selectOption({ index: 1 });
  assert.match((await unset.innerText()).replace(/\s+/g, ' '), /^Left open: the arrest\. Show it$/);
  await unset.locator('.link').click();
  await at('.fm-more .ci-tick input');
  await p.keyboard.press('Space');
  await unset.waitFor({ state: 'detached' });
  await next();
  await at('.ci-final input');
  await p.keyboard.press('Space');
  assert.equal(await text(p, '.ci-foot .sr[role=status]'), 'Ready to open the case with 5 charges.');
  await commitNow(p);
  await close(p);
});
test('an attempt only where the list has figures for one', async () => {
  const p = await open();
  await start(p);
  await p.locator('[data-id=form-type]').click();
  await p.locator('.ci-pages button').nth(1).click();
  const say = { n: '1', date: '11/09/2026', cite: '18 2502(a)', grade: 'H1', desc: 'MURDER' };
  for (const [k, v] of Object.entries(say)) await p.locator('#fm-c1_' + k).fill(v);
  await p.locator('#fm-total').fill('1');
  await p.locator('.ci-pages button').nth(0).click();
  await through(p);
  await p.locator('.ci-match input[type=radio]').first().check();
  await p.locator('.ci-match select').selectOption('conspiracy');
  await p.locator('.ci-match .notice.stop', { hasText: 'no figures for an attempt, a solicitation' }).waitFor();
  for (const tick of await p.locator('.ci-match .ci-tick input').all()) await tick.check();
  assert.equal(await p.locator('.ci-final input').isDisabled(), true);
  const all = p.locator('.ci-match .link', { hasText: 'Show every line of this section' });
  if (await all.count()) await all.click();
  await p.locator('.ci-lines label', { hasText: 'conspiracy to murder (no serious bodily injury)' }).first().click();
  assert.equal(await p.locator('.ci-match .notice.stop').count(), 0);
  await pickOut(p);
  await p.locator('.ci-final input').check();
  await commitNow(p);
  assert.match(await text(p, '.line'), /conspiracy to murder/i);
  await close(p);
});
test('an entry that is emptied stays in its place, and a changed answer takes back what was chosen beside it', async () => {
  const p = await open();
  await start(p);
  await read(p, 'five.pdf');
  await p.locator('#fm-arrest').fill('');
  assert.equal(await p.evaluate(() => document.activeElement?.id), 'fm-arrest', 'it is still there while it is empty');
  await p.keyboard.type('11/08/2026 09:15');
  await through(p);
  await p.locator('.fm-more input').check();
  await p.locator('.ci-dialog .link', { hasText: 'Back to the answers' }).click();
  await p.locator('.ci-pages button').nth(0).click();
  await p.locator('#fm-arrest').fill('11/07/2026 09:15');
  await p.locator(foot).click();
  await p.locator('.ci-title').waitFor();
  assert.equal(await p.locator('.fm-more input').isChecked(), false);
  await close(p);
});
test('with very large letters each section begins at its top, and what needs a look comes into view', async () => {
  const p = await open({ size: [320, 640], root: '32px' }),
    seen = s =>
      p.waitForFunction(q => {
        const r = document.querySelector(q)?.getBoundingClientRect(),
          b = document.querySelector('.ci-main').getBoundingClientRect();
        return r && r.top >= b.top - 1 && r.top < b.bottom - 20;
      }, s);
  await start(p);
  await read(p, 'pen.jpg');
  await p.locator('.ci-foot .link').click();
  await p.waitForFunction(() => document.activeElement?.closest('.lacks'));
  await p.evaluate(() => (document.activeElement.dataset.now = '1'));
  await seen('[data-now]');
  for (let n = 1; n < 6; n++) {
    await settle(p);
    await p.locator(foot).click();
    await p.waitForFunction(
      k => document.querySelector('.ci-title') || document.querySelector('.ci-pages [aria-current]')?.textContent == k,
      n + 1,
    );
    await seen(n < 5 ? '.ci-pages' : '.ci-title');
  }
  await close(p);
});
/* A second window of the same browser erases what is kept. */
const eraseElsewhere = async p => {
  const q = await p.context().newPage();
  await q.goto(url + '/');
  await q.locator('.tabs button', { hasText: 'Guide' }).click();
  await q.locator('.row', { hasText: 'Privacy' }).first().click();
  await q.locator('.sheet .btn', { hasText: 'Erase saved data' }).click();
  await q.locator('.sheet .btn.red').click();
  await q.waitForFunction(() => !localStorage.getItem('colloquy2.current'));
  await q.close();
};
const kept = async p => {
  await p.locator('.search input, input[type=search]').first().fill('simple assault');
  await p.locator('.add').first().click();
  await p.locator('.tabs button', { hasText: 'Case' }).click();
  await p.locator('[data-id=keep], .keep, button', { hasText: /^Keep/ }).first().click();
  const sure = p.getByRole('button', { name: 'Keep on this device' });
  if (await sure.count()) await sure.click();
  await p.waitForFunction(() => !!localStorage.getItem('colloquy2.current'));
};
test('another window erases the open case: the answers are kept, and the new place is confirmed again', async () => {
  const p = await open();
  await kept(p);
  await start(p);
  await read(p, 'two.pdf');
  await through(p);
  await pickAll(p);
  assert.match(await text(p, '.ci-final'), /Into a new case/);
  await p.locator('.ci-final input').check();
  await eraseElsewhere(p);
  await p.waitForFunction(() => !document.querySelector('.pane .line, main .line'));
  await p.locator(foot).click();
  await p.locator('.ci-error', { hasText: 'changed in another window' }).waitFor();
  assert.equal(await p.locator('.ci-final input').isChecked(), false);
  assert.match(await text(p, '.ci-final'), /Into the empty case: 2 charges/);
  await commit(p);
  assert.equal(await p.locator('.line').count(), 2);
  await close(p);
});
test('an erase in another window leaves an interview with a case that stays', async () => {
  const p = await open();
  await kept(p);
  await start(p);
  await read(p, 'five.pdf');
  await through(p);
  await pickAll(p);
  await commit(p);
  /* Back to the kept case, so the one from the interview waits in this window alone. */
  await p.getByLabel('Saved cases').click();
  await p.locator('.sheet .line-main', { hasText: '1 charge' }).click();
  await p.waitForFunction(() => document.querySelectorAll('.pane .line, main .line').length === 1);
  await eraseElsewhere(p);
  await p.getByLabel('Saved cases').click();
  await p.locator('.sheet .line-main', { hasText: 'Intake interview' }).click();
  await p.locator('[data-id=interview]').click();
  assert.match(await text(p, '.answers'), /JORDAN SAMPLE/);
  await close(p);
});
test('the browser asks before a reload or a second Back ends a form that is being checked', async () => {
  const p = await open();
  await start(p);
  const asks = () =>
    p.evaluate(() => {
      const e = new Event('beforeunload', { cancelable: true });
      dispatchEvent(e);
      return e.defaultPrevented;
    });
  assert.equal(await asks(), false, 'nothing is there yet');
  await p.locator('[data-id=form-type]').click();
  assert.equal(await asks(), true);
  await p.locator('.ci-top [aria-label=Close]').click();
  await p.locator('.ci-sure .btn', { hasText: 'Close' }).click();
  await p.locator('dialog.ci-dialog').waitFor({ state: 'detached' });
  assert.equal(await asks(), false);
  await close(p);
});
if (WEB)
  test('Back closes the window for issues, then asks before the answers are given up', async () => {
    const p = await open();
    await start(p);
    await p.locator('[data-id=form-type]').click();
    await p.locator('#fm-client').fill('Made Up');
    await p.locator('.ci-top').getByRole('button', { name: 'Report an issue' }).click();
    await p.locator('dialog.issue').waitFor();
    /* The tap that opened the window puts its entry into the history a few milliseconds later. This script can be faster than that, a person is not. */
    await p.waitForFunction(() => history.state?.open > 1);
    await p.goBack();
    await p.locator('dialog.issue').waitFor({ state: 'detached' });
    assert.equal(await p.locator('.ci-sure').count(), 0);
    await p.goBack();
    await p.locator('.ci-sure').waitFor();
    await p.locator('.ci-sure .btn', { hasText: 'Stay' }).click();
    assert.equal(await p.locator('#fm-client').inputValue(), 'Made Up');
    /* The same for this tap. */
    await p.waitForFunction(() => history.state?.open);
    await p.goBack();
    await p.locator('.ci-sure').waitFor();
    await close(p);
  });
test('the thread of the reader reaches no other address', async () => {
  const p = await open(),
    other = await serve(),
    away = 'http://localhost:' + other.address().port + '/version.json';
  let got = 0;
  other.on('request', () => got++);
  if (WEB) await p.waitForFunction(() => !!navigator.serviceWorker?.controller);
  await start(p);
  await read(p, 'two.pdf');
  const [w] = p.workers(),
    ways = await w.evaluate(async to => {
      const t = f =>
        Promise.resolve()
          .then(f)
          .then(
            () => 'open',
            () => 'shut',
          );
      return {
        fetch: await t(() => self.fetch(to)),
        proto: await t(() => WorkerGlobalScope.prototype.fetch.call(self, to)),
        others: ['XMLHttpRequest', 'WebSocket', 'EventSource', 'Worker', 'BroadcastChannel'].filter(k => self[k]),
      };
    }, away);
  assert.deepEqual(ways, { fetch: 'shut', proto: 'shut', others: [] });
  if (WEB)
    assert.equal(
      await w.evaluate(
        to =>
          import(to.replace('version.json', 'x.js')).then(
            () => 1,
            () => 0,
          ),
        away,
      ),
      0,
    );
  assert.equal(got, 0);
  other.close();
  p.trouble = [];
  p.away = [];
  await close(p);
});
test('the empty form is handed out as it was made', async () => {
  const p = await open();
  await start(p);
  const [d] = await Promise.all([p.waitForEvent('download'), p.locator('[data-id=form-blank]').click()]);
  assert.equal(d.suggestedFilename(), 'Colloquy-Intake-PA01.pdf');
  assert.ok(fs.readFileSync(await d.path()).equals(fs.readFileSync('src/app/form/Colloquy-Intake-PA01.pdf')));
  await close(p);
});
/* On every size and with very large letters: nothing runs out at the side, and every button can be reached and pressed. */
for (const [w, h, root, scheme] of [
  [320, 640],
  [390, 844],
  [820, 1180],
  [1440, 900],
  [390, 844, '32px', 'dark'],
  [844, 390, undefined, 'dark'],
])
  test(`fits ${w} by ${h}${root ? ' with letters at ' + root : ''}`, async () => {
    const p = await open({ size: [w, h], root, scheme }),
      fits = async where => {
        const wide = await p.evaluate(() => {
          const box = document.querySelector('dialog.ci-dialog'),
            out = [];
          for (const el of box.querySelectorAll('button, input, select, textarea, p, h2, h3, h4, label, li')) {
            if (!el.getClientRects().length || el.closest('.pv')) continue;
            const r = el.getBoundingClientRect(),
              b = box.getBoundingClientRect();
            if (r.left < b.left - 1 || r.right > b.right + 1) out.push(el.outerHTML.slice(0, 90));
          }
          return out;
        });
        assert.deepEqual(wide, [], where);
        const small = await p.evaluate(() =>
          [...document.querySelectorAll('dialog.ci-dialog button')]
            .filter(b => b.getClientRects().length && !b.closest('.ci-lines, .ci-foot .foot, .notice, .pv'))
            .filter(b => b.getBoundingClientRect().height < 43)
            .map(b => b.outerHTML.slice(0, 90)),
        );
        assert.deepEqual(small, [], where + ': large enough to touch');
        await shot(p, `${w}x${h}${root ? '-large' : ''}-${where}`);
      };
    await start(p);
    await fits('1-page');
    await read(p, 'pen.jpg');
    await fits('2-section-1');
    for (const n of [1, 2, 3, 4, 5]) {
      await settle(p);
      if (n > 1) await fits(`2-section-${n}`);
      await p.locator(foot).click();
    }
    await p.locator('.ci-title').waitFor();
    await pickAll(p);
    await fits('3-charges');
    await p.locator('.ci-final').scrollIntoViewIfNeeded();
    await commit(p);
    await close(p);
  });
if (WEB && eng === 'chromium')
  test('after the first time it works without a connection, also after a reload', async () => {
    const p = await open();
    await start(p);
    assert.match(await text(p, '.ci-comes'), /about 23 MB/);
    await read(p, 'two.pdf');
    await p.locator('.ci-top [aria-label=Close]').click();
    await p.locator('.ci-sure .btn', { hasText: 'Close' }).click();
    await p.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await p.waitForFunction(() => !!navigator.serviceWorker.controller);
    await p.context().setOffline(true);
    await p.reload();
    await p.waitForSelector('.tabs');
    await start(p);
    assert.equal(await p.locator('.ci-comes').count(), 0, 'nothing has to come over any more');
    await read(p, 'pen.jpg');
    assert.equal(await p.locator('#fm-client').inputValue(), 'JORDAN SAMPLE');
    p.trouble = p.trouble.filter(t => !/ERR_INTERNET_DISCONNECTED|version\.json|Failed to load resource/.test(t));
    await close(p);
  });
if (WEB)
  test('one file breaks off once, or is refused: the count never falls back, ends, and Try again brings the rest', async () => {
    const seen = {};
    let refuse = true,
      half = 0;
    const own = await serve((at, r, d) => {
        if (!at.startsWith('/reader/')) return false;
        const n = (seen[at] = (seen[at] || 0) + 1);
        if (at.endsWith('eng.traineddata') && n === 1) {
          /* Half of it, and then the line is dead. */
          r.writeHead(200, { 'content-length': d.length });
          r.write(d.subarray(0, d.length / 2));
          half = d.length / 2e6 + 1;
          setTimeout(() => r.destroy(), 300);
          return true;
        }
        if (at.endsWith('text.wasm') && refuse) {
          setTimeout(() => (r.writeHead(503), r.end()), 1200);
          return true;
        }
        return false;
      }),
      p = await open({ from: 'http://localhost:' + own.address().port });
    await start(p);
    await give(p, doc('two.pdf'));
    await p.locator('.ci-busy').waitFor();
    const watch = p.evaluate(async () => {
      const l = [];
      for (;;) {
        const t = document.querySelector('.ci-busy p')?.textContent;
        if (!t) return l;
        const n = +/: (\d+) of/.exec(t)?.[1];
        if (n >= 0 && l.at(-1) !== n) l.push(n);
        await new Promise(r => setTimeout(r, 20));
      }
    });
    await p.locator('.ci-error', { hasText: 'did not come over in full' }).waitFor();
    const counts = await watch;
    /* Only the file that broke off loses its own half, never what the others brought. */
    assert.ok(
      counts.every((n, i) => !i || n >= counts[i - 1] - half),
      counts.join(' '),
    );
    refuse = false;
    await read(p, 'two.pdf');
    for (const [k, n] of Object.entries(seen)) assert.ok(n <= 3, k + ' was asked for ' + n + ' times');
    await p.locator('.ci-busy').waitFor({ state: 'detached' });
    p.trouble = p.trouble.filter(t => !/503|Failed to load resource|Load failed|network|ERR_/i.test(t));
    await close(p);
    own.closeAllConnections();
    own.close();
  });
if (eng === 'chromium')
  test('the camera of the app takes the page, and a picture without the form says so', async () => {
    const p = await open({ allow: ['camera'] });
    await start(p);
    await p.locator('[data-id=form-photo]').click();
    const shutter = p.locator('.cam-shot');
    await shutter.waitFor();
    await p.waitForFunction(() => {
      const b = document.querySelector('.cam-shot');
      return b && !b.disabled && b.getAttribute('aria-disabled') !== 'true';
    });
    await shutter.click();
    await p.locator('.ci-error', { hasText: /not recognized|too small/ }).waitFor({ timeout: 60000 });
    await close(p);
  });

let bad = 0;
const next = async () => {
  for (let j; (j = jobs.shift()); ) {
    const t = Date.now();
    let e = null;
    try {
      await j[1]();
    } catch (x) {
      e = x;
      bad++;
    }
    const at = e && /form\.mjs:(\d+)/.exec(e.stack || '')?.[0];
    console.log(
      `${e ? 'FAIL ' : 'ok   '} ${eng}  ${j[0]}  ${
        e ? at + '\n   ' + e.message.slice(0, 700) : ((Date.now() - t) / 1000).toFixed(1) + ' s'
      }`,
    );
  }
};
await Promise.all(Array.from({ length: +(process.env.PAGES || 3) }, next));
await browser.close();
srv.close();
console.log(bad ? `${bad} failed` : 'all passed');
process.exit(bad ? 1 : 0);
