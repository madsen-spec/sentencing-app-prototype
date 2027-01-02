/* The test site as a visitor meets it, in both browser engines: the start page, each task on it carried out in the app, the app with no connection, and the pages for a reviewer.
   usage: node tests/site.mjs [webkit|chromium] [only-regex]      Needs a fresh `npm run build:web` and `node tools/site.mjs`.
   SITE=https://… runs the same checks on the site that is online.
   The exit code is 1 when a test fails and 2 when no test has the name asked for. */
import { spawn } from 'node:child_process';
import http from 'node:http';
import net from 'node:net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { serve } from '../tools/site/screens.mjs';
import tries from '../web/site/tries.mjs';
import { onDay, save, yesTo } from '../web/site/screens.mjs';
import { lift, refuse, slowNews } from './review-ui/windows.mjs';
const eng = process.argv[2],
  only = new RegExp(process.argv[3] || '.');
if (!eng) {
  const codes = await Promise.all(
    ['webkit', 'chromium'].map(
      e =>
        new Promise(r =>
          spawn(process.execPath, [import.meta.filename, e, process.argv[3] || '.'], { stdio: 'inherit' }).on(
            'exit',
            r,
          ),
        ),
    ),
  );
  process.exit(Math.max(...codes.map(c => c ?? 1)));
}
const pw = await import('playwright'),
  { address, first } = JSON.parse(fs.readFileSync('web/site/site.json', 'utf8')),
  /* the same path as online, so an address that leaves the folder is noticed */
  local = process.env.SITE ? null : await serve('dist-site', new URL(address).pathname),
  url = process.env.SITE || local.url,
  browser = await pw[eng].launch(),
  jobs = [],
  test = (name, fn) => only.test(name) && jobs.push([name, fn]);
const SIZE = { small: [320, 568], phone: [390, 844], ipad: [820, 1180], low: [1093, 514], desk: [1440, 900] },
  WORDS = 'no one two three four five six seven eight nine ten eleven twelve'.split(' ');

/* before: a script that runs in the page ahead of its own, for a browser that refuses something. ready: is given the browser profile before its first page. by: another browser than the one the tests share. */
async function visit(at = '', size = 'phone', { before, ready, watch, by = browser, ...o } = {}, top = url) {
  const c = await by.newContext({
    viewport: { width: SIZE[size][0], height: SIZE[size][1] },
    hasTouch: true,
    reducedMotion: 'reduce',
    acceptDownloads: true,
    ...o,
  });
  if (ready) await ready(c);
  if (watch) await c.tracing.start({ screenshots: true, snapshots: true });
  const p = await c.newPage();
  p.setDefaultTimeout(15000);
  p.trouble = [];
  /* everything the browser said and every request that came to nothing, for a test that keeps them when it fails */
  p.said = [];
  p.lost = [];
  p.on('console', m => p.said.push(`${m.type()}  ${m.text()}  ${m.location().url}`));
  p.on('requestfailed', r => p.lost.push(`${r.url()}  ${r.failure()?.errorText || ''}`));
  p.on('pageerror', e => p.trouble.push(e.message));
  /* cut: the test has taken the connection away. Then the browser notes that the look for a newer copy found no server, which the app says too. */
  p.on(
    'console',
    m => m.type() === 'error' && !(p.cut && m.location().url.endsWith('/version.json')) && p.trouble.push(m.text()),
  );
  p.on('request', r => {
    if (!r.url().startsWith(top) && !/^(data|blob|about):/.test(r.url())) p.trouble.push('asked for ' + r.url());
  });
  await p.addInitScript(() => {
    window.copied = [];
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => void window.copied.push(t) } });
  });
  if (before) await p.addInitScript(before);
  await p.goto(top + at);
  return p;
}
const close = async p => {
  assert.deepEqual(p.trouble, []);
  await p.context().close();
};
/* Runs a check on a page that was opened with “watch”. When it fails, the page as it stood, what the browser said, the requests that failed, a picture and a trace go into a folder, and the message names it.
   PROOF=<folder> says where. The trace opens with `npx playwright show-trace`. */
async function proven(p, check) {
  try {
    await check();
  } catch (e) {
    const dir = fs.mkdtempSync(path.join(process.env.PROOF || os.tmpdir(), `colloquy-site-${eng}-`)),
      put = async (name, what) => {
        try {
          fs.writeFileSync(path.join(dir, name), await what());
        } catch (x) {
          fs.writeFileSync(path.join(dir, name + '.txt'), 'could not be saved: ' + x.message);
        }
      };
    await put('page.html', () => p.content());
    await put('frames.txt', async () =>
      (
        await Promise.all(p.frames().map(async f => `${f.url()}\n${await f.content().catch(x => x.message)}`))
      ).join('\n\n'),
    );
    await put('window.json', () =>
      p.evaluate(() =>
        JSON.stringify({
          width: innerWidth,
          height: innerHeight,
          wide: matchMedia('(min-width: 1020px) and (min-height: 540px)').matches,
          frames: document.querySelectorAll('iframe').length,
          state: document.readyState,
        }),
      ),
    );
    await put('console.txt', () => p.said.join('\n'));
    await put('requests.txt', () => p.lost.join('\n'));
    await put('page.png', () => p.screenshot());
    await p
      .context()
      .tracing.stop({ path: path.join(dir, 'trace.zip') })
      .catch(() => {});
    e.message += '\nWhat the page showed is in ' + dir;
    e.stack = e.message + '\n' + e.stack.split('\n').slice(1).join('\n');
    throw e;
  }
}
const tab = (p, t) => p.locator('.tabs button', { hasText: t }).click(),
  search = async (p, q) => {
    await tab(p, 'Charges');
    await p.fill('input[type=search]', q);
    await p.waitForSelector('.results :is(.line-main, [data-id=show-all])');
    /* A long list asks a question first, since December 28, 2026. */
    const all = p.locator('.results [data-id=show-all]');
    if (await all.count()) await all.click();
    await p.waitForSelector('.results .line-main');
  },
  add = async (p, q) => {
    await search(p, q);
    await p.locator('.results .add').first().click();
  },
  /* A report opens its preview. The file is made by the button there. */
  saved = async (p, name) => {
    await p.locator('button', { hasText: name }).first().click();
    const [d] = await Promise.all([
        p.waitForEvent('download'),
        p.locator('.sheet .btn', { hasText: 'Save test PDF' }).click(),
      ]),
      b = fs.readFileSync(await d.path());
    assert.match(d.suggestedFilename(), /^TEST_Colloquy_(As-charged|Offer)_[A-Za-z-]+_v\d{8}-\d{6}\.pdf$/);
    assert.equal(b.subarray(0, 5).toString(), '%PDF-');
    await p.waitForSelector('.sheet', { state: 'detached' });
    return b;
  },
  said = async (p, s) =>
    (await p.locator(s).first().innerText()).replace(/[\u2060\u200b]/g, '').replace(/\u00a0/g, ' ');

/* ---- the start page ---- */
/* The app beside the list is put there by the page's own script, and it loads on its own. A count before that says nothing, so each step is waited for, no longer than its limit. */
const appBeside = async p => {
  await p.locator('#phone iframe').waitFor({ state: 'attached', timeout: 15000 });
  await p.frameLocator('#phone iframe').locator('.tabs').waitFor({ timeout: 30000 });
};
for (const size of Object.keys(SIZE))
  test(`start page: ${size}`, async () => {
    for (const colorScheme of ['light', 'dark']) {
      const p = await visit('', size, { colorScheme });
      if (size === 'desk') await appBeside(p);
      await p.waitForLoadState('networkidle');
      const seen = await p.evaluate(() => ({
        wide: document.documentElement.scrollWidth - innerWidth,
        broken: [...document.images].filter(i => i.complete && !i.naturalWidth).map(i => i.src),
        heads: [...document.querySelectorAll('h1,h2,h3')].map(h => +h.tagName[1]),
        unnamed: [...document.querySelectorAll('input,textarea,button,a')].filter(
          e => !(e.labels?.length || e.getAttribute('aria-label') || e.innerText.trim() || e.querySelector('img[alt]')),
        ).length,
        small: [...document.querySelectorAll('.btn, .picks label, .check')]
          .map(e => e.getBoundingClientRect())
          .filter(r => r.width && (r.height < 43.5 || r.width < 43.5)).length,
        tasks: document.querySelectorAll('.tries > li').length,
      }));
      assert.ok(seen.wide <= 0, 'scrolls sideways by ' + seen.wide);
      assert.deepEqual(seen.broken, []);
      assert.equal(seen.heads[0], 1);
      seen.heads.forEach((h, i) => i && assert.ok(h - seen.heads[i - 1] < 2, 'a heading level is skipped'));
      assert.equal(seen.unnamed, 0);
      assert.equal(seen.small, 0);
      assert.equal(seen.tasks, tries.length);
      if (size !== 'desk') assert.ok(await p.locator('.peek img').isVisible());
      /* where the app is not beside the list, every task leads to it */
      assert.equal(await p.locator('.tries .go a').first().isVisible(), size !== 'desk');
      await close(p);
    }
  });
test('start page: on a wide screen the app runs beside the list, and only once', async () => {
  const p = await visit('', 'desk', { watch: true }),
    frames = () => p.locator('iframe').count();
  await proven(p, async () => {
    await appBeside(p);
    assert.equal(await frames(), 1);
    /* A window that is made small and wide again keeps the one it has. */
    await p.setViewportSize({ width: 390, height: 844 });
    await p.setViewportSize({ width: 1440, height: 900 });
    await p.waitForTimeout(300);
    assert.equal(await frames(), 1);
  });
  await close(p);
});
test('start page: an email with a report opens from the app beside the list, and the app stays there', async () => {
  const p = await visit('', 'desk'),
    f = p.frameLocator('#phone iframe'),
    mails = () => p.trouble.filter(t => t.startsWith('asked for mailto:'));
  await appBeside(p);
  await f.locator('[aria-label="Report an issue"]').first().click();
  await f.getByLabel('What happened?').fill('Made up.');
  await f.getByRole('button', { name: 'Keep and email' }).click();
  await f.getByText('It is sent only when you press Send there.').waitFor();
  for (let i = 0; i < 40 && !mails().length; i++) await p.waitForTimeout(50);
  assert.equal(mails().length, 1);
  assert.match(decodeURIComponent(mails()[0]), /What happened:\r\nMade up\./);
  await p.waitForTimeout(300);
  assert.equal(await f.locator('.tabs').count(), 1, 'the app is still beside the list');
  assert.equal(await p.locator('.tries').count(), 1, 'and the start page around it');
  p.trouble = p.trouble.filter(t => !t.startsWith('asked for mailto:'));
  await close(p);
});
test('start page: a window that becomes wide gets the app then', async () => {
  const p = await visit('', 'phone', { watch: true });
  await proven(p, async () => {
    await p.waitForLoadState('networkidle');
    assert.equal(await p.locator('iframe').count(), 0);
    await p.setViewportSize({ width: 1440, height: 900 });
    await appBeside(p);
    assert.equal(await p.locator('iframe').count(), 1);
  });
  await close(p);
});
test('start page: on a phone, a small tablet and a low window the app is not loaded, and the links lead to it', async () => {
  for (const size of Object.keys(SIZE).filter(s => s !== 'desk')) {
    const asked = [],
      p = await visit('', size, { ready: c => c.on('request', r => asked.push(r.url())) });
    await p.waitForLoadState('networkidle');
    await p.waitForTimeout(300);
    assert.equal(await p.locator('iframe').count(), 0, size);
    /* The small picture in the tab belongs to the app too, so the address of the app and its code are what counts. */
    assert.deepEqual(
      asked.filter(u => /\/app\/(?:$|assets\/)/.test(u)),
      [],
      size,
    );
    for (const l of ['a.btn[href="./app/"]', 'a.peek[href="./app/"]', '.tries .go a'])
      assert.ok(await p.locator(l).first().isVisible(), `${size}: ${l}`);
    await close(p);
  }
});
test('start page: when the app beside the list does not load, two links still open it', async () => {
  for (const which of ['a.btn[href="./app/"]', '.phone p a']) {
    const p = await visit('', 'desk', {
      /* The worker of the app asks for the same page. That request belongs to no window, so it goes on. */
      ready: c =>
        c.route('**/app/', r =>
          !r.request().serviceWorker() && r.request().frame().parentFrame() ? r.abort() : r.continue(),
        ),
    });
    await p.locator('#phone iframe').waitFor({ state: 'attached' });
    await p.waitForLoadState('networkidle');
    assert.equal(p.lost.filter(u => /\/app\//.test(u)).length, 1, 'the app was not held back');
    /* Asked of the window around it: Safari's engine never answers for a page that was held back. */
    assert.equal(
      await p.locator('#phone iframe').evaluate(f => f.contentDocument?.querySelectorAll('.tabs').length ?? 0),
      0,
    );
    /* the browser's own note about the page that was held back */
    p.trouble = [];
    await p.locator(which).click();
    await p.locator('.tabs').waitFor();
    assert.match(p.url(), /\/app\/$/);
    await close(p);
  }
});
test('start page: says that it is a draft before it offers the app, and offers it in the first view', async () => {
  const p = await visit(),
    note = await said(p, '.note'),
    more = await said(p, '.more'),
    day = fs
      .readdirSync('rules')
      .map(f => JSON.parse(fs.readFileSync('rules/' + f, 'utf8')).checked)
      .filter(Boolean)
      .sort()[0];
  for (const w of [
    'No attorney has approved the rules.',
    'Use made-up facts',
    'never a client’s name',
    'do not rely on it in a real case',
  ])
    assert.ok(note.includes(w), w);
  for (const w of [
    'An AI tool drafted the rules, the wording and the code',
    new Date(day + 'T12:00').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
    'does not give legal advice',
    'talk to a lawyer',
    'does not create an attorney-client relationship',
  ])
    assert.ok(more.includes(w), w);
  const n = WORDS[tries.length];
  assert.match(await said(p, '.ask'), new RegExp(`^${n} short things to try are listed below\\.`, 'i'));
  assert.match(await said(p, '#try'), new RegExp(`^${n} things to try$`, 'i'));
  const order = await p.evaluate(() =>
    ['h1', '.note', 'a.btn', '.more', '.ask a[href="#try"]'].map(
      s => document.querySelector(s).getBoundingClientRect().top,
    ),
  );
  assert.deepEqual(
    [...order].sort((a, b) => a - b),
    order,
  );
  await close(p);
  /* The whole button stands in the first view of a phone, also at the height that Safari leaves while its bars show, and of the smallest phone. */
  for (const [size, height] of [
    ['phone', 664],
    ['small', 568],
  ]) {
    const q = await visit('', size);
    await q.setViewportSize({ width: SIZE[size][0], height });
    const b = await q.locator('a.btn').first().boundingBox();
    assert.ok(b.y >= 0 && b.y + b.height <= height, `${size}: ${Math.round(b.y)} to ${Math.round(b.y + b.height)}`);
    await close(q);
  }
});
test('start page: the app can be passed with the keyboard on a wide screen', async () => {
  const p = await visit('', 'desk');
  const past = p.locator('.skip');
  await appBeside(p);
  assert.ok((await past.boundingBox()).width < 2);
  await past.focus();
  assert.ok((await past.boundingBox()).width > 100);
  await p.keyboard.press('Enter');
  await p.waitForURL(/#try$/);
  await close(p);
});
/* ---- the answers of a tester: item 20 of the December 24, 2026 review ---- */
const NOTES = 'colloquy2-test-notes',
  OLD = { stop: 'an old answer', range: 'Partly' },
  /* What both stores of the browser hold for this page, as one text. */
  inStores = p => p.evaluate(k => JSON.stringify([localStorage.getItem(k), sessionStorage.getItem(k)]), NOTES),
  onDevice = p => p.evaluate(k => localStorage.getItem(k) || '', NOTES),
  answer = (p, name) => p.inputValue(`[data-note=${name}]`),
  yes = p => p.on('dialog', d => d.accept()),
  says = (p, s, words) =>
    p.waitForFunction(([s, words]) => new RegExp(words).test(document.querySelector(s).textContent), [s, words.source]),
  /* A second window of the same browser. */
  beside = async (p, at = '') => {
    const q = await p.context().newPage();
    q.setDefaultTimeout(15000);
    q.trouble = [];
    q.on('pageerror', e => p.trouble.push('second window: ' + e.message));
    await q.goto(url + at);
    return q;
  },
  /* Answers that the page kept before it asked. */
  before = (p, o = OLD) => p.evaluate(([k, o]) => localStorage.setItem(k, JSON.stringify(o)), [NOTES, o]),
  keep = async p => {
    await p.click('#keep');
    await says(p, '#kept', /kept in this browser/);
  };

test('start page: answers stay in their window until someone keeps them', async () => {
  const p = await visit();
  assert.match(await said(p, '#kept'), /^Your answers stay in this window until you close it\.$/);
  await p.fill('[data-note=stop]', 'only for this window');
  await p.locator('.tries > li').nth(1).locator('.picks label', { hasText: 'Partly' }).click();
  /* a reload and the way through the app keep them */
  await p.reload();
  assert.equal(await answer(p, 'stop'), 'only for this window');
  await p.locator('a.btn', { hasText: 'Open the app' }).click();
  await p.waitForSelector('.tabs');
  await p.locator('a', { hasText: 'About this test' }).click();
  await p.waitForURL(url);
  assert.equal(await answer(p, 'stop'), 'only for this window');
  assert.ok(await p.locator('.tries input[name=range][value="Partly"]').isChecked());
  /* and nothing of them is on the device */
  assert.equal(await onDevice(p), '');
  const q = await beside(p);
  assert.equal(await answer(q, 'stop'), '');
  await p.close();
  const r = await beside(q);
  assert.equal(await answer(r, 'stop'), '');
  await q.context().close();
});
test('start page: Keep puts them on the device, and closing the window no longer ends them', async () => {
  const p = await visit();
  await p.fill('[data-note=stop]', 'to be kept');
  await keep(p);
  assert.match(
    await said(p, '#kept'),
    /^Your answers are kept in this browser until you choose “Start over” at the end\.$/,
  );
  assert.equal(await p.locator('#keep').isVisible(), false);
  assert.match(await onDevice(p), /to be kept/);
  /* what is typed now is kept as well */
  await p.fill('[data-note=wrong]', 'typed later');
  const q = await beside(p);
  await p.close();
  assert.equal(await answer(q, 'stop'), 'to be kept');
  assert.equal(await answer(q, 'wrong'), 'typed later');
  assert.match(await said(q, '#kept'), /^Your answers are kept in this browser/);
  await q.context().close();
});
test('start page: answers that were kept before stay, until they are erased', async () => {
  const p = await visit('review/');
  await before(p);
  await p.goto(url);
  assert.equal(await answer(p, 'stop'), 'an old answer');
  assert.ok(await p.locator('.tries input[name=range][value="Partly"]').isChecked());
  assert.match(await said(p, '#kept'), /^Your answers are kept in this browser/);
  await p.fill('[data-note=wrong]', 'and a new one');
  assert.match(await onDevice(p), /an old answer.*and a new one|and a new one.*an old answer/);
  await close(p);
});
test('start page: the answer to the task about the law and the last box do not take each other’s place', async () => {
  const p = await visit();
  const four = p.locator('.tries input[name=law][value="Yes"]');
  await p.locator('.tries > li').nth(3).locator('.picks label', { hasText: 'Yes' }).click();
  assert.ok(await four.isChecked());
  await p.fill('[data-note=wrong]', 'Retail theft: made-up remark');
  await p.reload();
  assert.ok(await four.isChecked());
  assert.equal(await answer(p, 'wrong'), 'Retail theft: made-up remark');
  await p.click('#copy');
  await says(p, '#said', /^Copied/);
  const [text] = await p.evaluate(() => window.copied);
  assert.match(text, /^4\. .*: Yes$/m);
  assert.match(text, /Wrong on the law:\nRetail theft: made-up remark$/);
  await close(p);
});
test('start page: the copy names the browser only when the box is ticked', async () => {
  const p = await visit();
  await p.click('#copy');
  assert.match(await said(p, '#said'), /nothing to copy/);
  await p.locator('.tries > li').nth(1).locator('.picks label', { hasText: 'Partly' }).click();
  await p.fill('[data-note=range-note]', 'The fine is hard to find.\nSecond line.');
  await p.fill('[data-note=wrong]', 'Retail theft: made-up remark');
  assert.equal(await p.locator('#browser').isChecked(), false);
  await p.click('#copy');
  assert.match(await said(p, '#said'), /^Copied/);
  /* the line can be read before it is added */
  const line = (await said(p, '#browser-line')).trim();
  assert.match(line, /^Browser: 390 by 844\. Mozilla/);
  await p.locator('.check').click();
  await p.click('#copy');
  const [bare, more] = await p.evaluate(() => window.copied);
  assert.match(bare, /^Colloquy, version \d/);
  assert.match(bare, /2\. Read the sentence: Partly\n {3}The fine is hard to find\.\n {3}Second line\./);
  assert.match(bare, /Wrong on the law:\nRetail theft: made-up remark$/);
  assert.doesNotMatch(bare, /Browser:|Mozilla|390 by 844/);
  assert.equal(more, bare + '\n\n' + line);
  /* the next visit asks again */
  await p.reload();
  assert.equal(await p.locator('#browser').isChecked(), false);
  await close(p);
});
test('start page: two windows keep each other’s answers', async () => {
  const p = await visit(),
    q = await beside(p);
  await p.fill('[data-note=stop]', 'typed in the first');
  await keep(p);
  /* the second had nothing of its own, so it takes the kept ones up */
  await q.waitForFunction(() => document.querySelector('[data-note=stop]').value === 'typed in the first');
  await q.fill('[data-note=missing]', 'typed in the second');
  await p.waitForFunction(() => document.querySelector('[data-note=missing]').value === 'typed in the second');
  await p.reload();
  assert.equal(await answer(p, 'stop'), 'typed in the first');
  assert.equal(await answer(p, 'missing'), 'typed in the second');
  await close(p);
});
test('start page: two windows with answers of their own are put together when the second one keeps', async () => {
  const p = await visit(),
    q = await beside(p);
  await p.fill('[data-note=stop]', 'the reason of the first');
  await p.fill('[data-note=wrong]', 'only in the first');
  await q.fill('[data-note=stop]', 'the reason of the second');
  await q.fill('[data-note=missing]', 'only in the second');
  await keep(p);
  await p.waitForTimeout(200);
  assert.equal(await answer(q, 'stop'), 'the reason of the second', 'answers of this window were replaced');
  await keep(q);
  for (const w of [p, q]) {
    await w.waitForFunction(() => document.querySelector('[data-note=missing]').value === 'only in the second');
    assert.equal(await answer(w, 'stop'), 'the reason of the first\nthe reason of the second');
    assert.equal(await answer(w, 'wrong'), 'only in the first');
  }
  assert.match(await said(q, '#keep-said'), /already held answers from another window/);
  await close(p);
});
for (const [name, before] of [
  [
    'refuses to keep anything',
    () => {
      const no = {
        get() {
          throw new DOMException('refused', 'SecurityError');
        },
      };
      Object.defineProperty(window, 'localStorage', no);
      Object.defineProperty(window, 'sessionStorage', no);
    },
  ],
  [
    'has no room left',
    () => {
      Storage.prototype.setItem = () => {
        throw new DOMException('full', 'QuotaExceededError');
      };
    },
  ],
])
  test(`start page: a browser that ${name} is told, and nothing typed is lost`, async () => {
    const p = await visit('', 'phone', { before });
    assert.match(await said(p, '#kept'), /^This browser does not keep what you type here\./);
    assert.equal(await p.locator('a[href="./app/"]:not([target=_blank])').count(), 0);
    await p.fill('[data-note=stop]', 'the first answer');
    await p.fill('[data-note=missing]', 'the second answer');
    await p.click('#copy');
    const [t] = await p.evaluate(() => window.copied);
    assert.match(t, /the first answer[\s\S]*the second answer/);
    /* An erase says no more than the page can know. */
    yes(p);
    await p.click('#clear');
    await says(p, '#said', name.startsWith('refuses') ? /does not let this page look for earlier ones/ : /were erased/);
    assert.equal(await answer(p, 'stop'), '');
    await close(p);
  });
test('start page: no room for Keep leaves the answers in the window and says so', async () => {
  const p = await visit();
  await p.fill('[data-note=stop]', 'an answer');
  await refuse(p, 'setItem', NOTES);
  await p.click('#keep');
  await says(p, '#keep-said', /did not keep your answers/);
  assert.match(await said(p, '#kept'), /^Your answers stay in this window/);
  assert.equal(await onDevice(p), '');
  await lift(p);
  await keep(p);
  assert.match(await onDevice(p), /an answer/);
  /* a kept answer that grows while the room runs out */
  await refuse(p, 'setItem', NOTES);
  await p.fill('[data-note=stop]', 'an answer that grew');
  await says(p, '#keep-said', /did not keep your last change/);
  assert.match(await said(p, '#kept'), /^Your answers stay in this window/);
  await p.reload();
  assert.equal(await answer(p, 'stop'), 'an answer that grew');
  await close(p);
});
test('start page: sharing that is closed or fails copies nothing, and copying is a button of its own', async () => {
  const p = await visit('', 'phone', {
    before: () => {
      window.refuse = 'AbortError';
      window.shared = [];
      navigator.share = d => {
        window.shared.push(d);
        return window.refuse ? Promise.reject(new DOMException('no', window.refuse)) : Promise.resolve();
      };
    },
  });
  await p.fill('[data-note=stop]', 'one answer');
  await p.click('#share');
  await says(p, '#said', /^The share sheet was closed\. Nothing was shared or copied\.$/);
  for (const why of ['DataError', 'NotAllowedError', 'InvalidStateError']) {
    await p.evaluate(w => (window.refuse = w), why);
    await p.click('#share');
    await says(p, '#said', /^Sharing was not confirmed, and nothing was copied\./);
    assert.match(await said(p, '#said'), /choose “Copy my answers\.”$/);
  }
  await p.waitForTimeout(300);
  assert.deepEqual(await p.evaluate(() => window.copied), []);
  assert.doesNotMatch(await p.evaluate(() => JSON.stringify(window.shared)), /Browser:|Mozilla/);
  await p.click('#copy');
  assert.match(await said(p, '#said'), /^Copied/);
  assert.equal((await p.evaluate(() => window.copied)).length, 1);
  await p.evaluate(() => (window.refuse = ''));
  await p.click('#share');
  await says(p, '#said', /^Shared\. “Start over” does not erase the copy you shared\.$/);
  await close(p);
});
/* ---- Start over ---- */
const GONE = /^Your answers were erased from this window and this browser\./,
  UNSURE = /^Earlier answers may return on this device\. Erasure was not confirmed\./;
test('start page: Start over erases both stores, and only then says so', async () => {
  for (const kept of [false, true]) {
    const p = await visit();
    await p.click('#clear');
    assert.match(await said(p, '#said'), /^There is nothing to erase\.$/);
    await p.fill('[data-note=stop]', 'to be erased');
    if (kept) await keep(p);
    /* No to the question changes nothing. */
    p.once('dialog', d => d.dismiss());
    await p.click('#clear');
    assert.equal(await answer(p, 'stop'), 'to be erased');
    p.once('dialog', d => d.accept());
    /* The words that claim it may not stand there while something is still stored. */
    await p.evaluate(k => {
      window.early = 0;
      new MutationObserver(() => {
        if (/were erased/.test(document.querySelector('#said').textContent))
          if ((localStorage.getItem(k) || '') + (sessionStorage.getItem(k) || '') !== '') window.early++;
      }).observe(document.querySelector('#said'), { childList: true, characterData: true, subtree: true });
    }, NOTES);
    await p.click('#clear');
    await says(p, '#said', GONE);
    assert.match(await said(p, '#said'), /Copies that you pasted, shared or sent are still where you put them\.$/);
    assert.equal(await p.evaluate(() => window.early), 0);
    assert.equal(await inStores(p), '[null,null]');
    assert.equal(await answer(p, 'stop'), '');
    await p.reload();
    assert.equal(await answer(p, 'stop'), '');
    const q = await beside(p);
    assert.equal(await answer(q, 'stop'), '');
    await close(p);
  }
});
test('start page: a store with no room (QuotaExceededError on the answers) does not bring them back after an erase', async () => {
  const p = await visit('review/');
  await before(p);
  await p.goto(url);
  yes(p);
  await refuse(p, 'setItem', NOTES);
  await p.click('#clear');
  await says(p, '#said', GONE);
  assert.equal(await onDevice(p), '');
  await p.reload();
  assert.equal(await answer(p, 'stop'), '');
  assert.equal(await p.locator('.tries input:checked').count(), 0);
  await close(p);
});
for (const silent of [false, true])
  test(`start page: answers that will not go are named, and Try again works, ${
    silent ? 'where the store says nothing' : 'where the store refuses aloud'
  }`, async () => {
    const p = await visit('review/');
    await before(p);
    await p.goto(url);
    yes(p);
    for (const what of ['setItem', 'removeItem']) await refuse(p, what, NOTES, { silent });
    await p.click('#clear');
    await says(p, '#said', UNSURE);
    assert.doesNotMatch(await said(p, '#said'), /were erased/);
    assert.match(await onDevice(p), /an old answer/);
    await p.locator('#said button', { hasText: 'Try again' }).click();
    await says(p, '#said', UNSURE);
    /* After a reload the page does not open them, says that they are still there, and offers the way out again. The store refuses once more. */
    await p.addInitScript(k => {
      if (sessionStorage.getItem('works')) return;
      for (const what of ['setItem', 'removeItem']) {
        const old = Storage.prototype[what];
        Storage.prototype[what] = function (name, ...v) {
          if (this === localStorage && name === k) throw new DOMException('no', 'QuotaExceededError');
          return old.call(this, name, ...v);
        };
      }
    }, NOTES);
    await p.reload();
    await says(p, '#keep-said', UNSURE);
    assert.equal(await answer(p, 'stop'), '');
    assert.match(await onDevice(p), /an old answer/);
    /* and with a store that works again it goes, at the latest on the next visit */
    await p.evaluate(() => sessionStorage.setItem('works', '1'));
    await p.reload();
    assert.equal(await onDevice(p), '');
    assert.equal(await answer(p, 'stop'), '');
    assert.doesNotMatch(await said(p, '#keep-said'), UNSURE);
    await close(p);
  });
test('start page: Try again finishes an erase that failed', async () => {
  const p = await visit('review/');
  await before(p);
  await p.goto(url);
  yes(p);
  for (const what of ['setItem', 'removeItem']) await refuse(p, what, NOTES);
  await p.click('#clear');
  await says(p, '#said', UNSURE);
  await lift(p);
  await p.locator('#said button', { hasText: 'Try again' }).click();
  await says(p, '#said', GONE);
  assert.equal(await inStores(p), '[null,null]');
  await close(p);
});
test('start page: only the answers of this window will not go', async () => {
  const p = await visit('', 'small');
  await p.fill('[data-note=stop]', 'typed here');
  yes(p);
  for (const what of ['setItem', 'removeItem']) await refuse(p, what, NOTES, { at: 'sessionStorage' });
  await p.click('#clear');
  await says(p, '#said', UNSURE);
  /* on a small phone the answer and its button are on the screen */
  const box = await p.locator('#said').boundingBox();
  assert.ok(box.y >= 0 && box.y + box.height <= 568, 'the answer stands at ' + JSON.stringify(box));
  await lift(p);
  await p.locator('#said button', { hasText: 'Try again' }).click();
  await says(p, '#said', GONE);
  await p.reload();
  assert.equal(await answer(p, 'stop'), '');
  await close(p);
});
test('start page: an erase empties the other windows, and what is typed there later is new', async () => {
  const p = await visit();
  await p.fill('[data-note=stop]', 'kept by the first');
  await keep(p);
  const q = await beside(p);
  assert.equal(await answer(q, 'stop'), 'kept by the first');
  yes(p);
  await p.click('#clear');
  await says(p, '#said', GONE);
  await q.waitForFunction(() => document.querySelector('[data-note=stop]').value === '');
  assert.match(await said(q, '#kept'), /^Your answers stay in this window/);
  assert.match(await said(q, '#keep-said'), /erased in another window/);
  await q.fill('[data-note=missing]', 'a new answer');
  assert.equal(await onDevice(p), '');
  assert.equal(await answer(p, 'missing'), '');
  await close(p);
});
test('start page: answers of another window that were never kept stay there, and the erase says so', async () => {
  const p = await visit(),
    q = await beside(p);
  await p.fill('[data-note=stop]', 'the first');
  await q.fill('[data-note=stop]', 'the second');
  yes(p);
  await p.click('#clear');
  await says(p, '#said', GONE);
  assert.match(await said(p, '#said'), /Another open window of this page has answers of its own\./);
  assert.equal(await answer(q, 'stop'), 'the second');
  await close(p);
});
test('start page: an old window that writes after the erase brings nothing back', async () => {
  for (const early of [true, false]) {
    const p = await visit('', 'phone', { ready: slowNews });
    await p.fill('[data-note=stop]', 'from before the erase');
    await keep(p);
    const q = await beside(p);
    assert.equal(await answer(q, 'stop'), 'from before the erase');
    /* The second window goes on seeing the store as it was, and has not heard of the erase when someone types there. */
    await q.evaluate(() => window.__stale());
    yes(p);
    if (early) {
      await p.click('#clear');
      await q.fill('[data-note=wrong]', 'typed by the old window');
      await says(p, '#said', GONE);
    } else {
      await p.click('#clear');
      await says(p, '#said', GONE);
      await q.fill('[data-note=wrong]', 'typed by the old window');
    }
    await p.waitForFunction(k => !localStorage.getItem(k), NOTES);
    assert.equal(await answer(p, 'stop'), '');
    /* Nobody opens them again, before or after that window has heard of it. */
    const r = await beside(p);
    assert.equal(await answer(r, 'stop'), '');
    await q.evaluate(() => window.__catchUp());
    await q.waitForFunction(() => document.querySelector('[data-note=stop]').value === '');
    await p.waitForTimeout(400);
    assert.doesNotMatch(await onDevice(p), /from before the erase/);
    assert.equal(await answer(p, 'stop'), '');
    await close(p);
  }
});
test('start page: the old window writes and nobody else is open: the next visit does not show the old answers', async () => {
  const p = await visit('', 'phone', { ready: slowNews });
  await p.fill('[data-note=stop]', 'from before the erase');
  await keep(p);
  const q = await beside(p);
  await q.evaluate(() => window.__stale());
  yes(p);
  await p.click('#clear');
  await says(p, '#said', GONE);
  await p.goto(url + 'review/');
  await q.fill('[data-note=wrong]', 'typed by the old window');
  assert.match(await onDevice(p), /from before the erase/, 'the barrier did not hold');
  await p.goto(url);
  assert.equal(await answer(p, 'stop'), '');
  assert.equal(await onDevice(p), '');
  await close(p);
});
test('start page: a kept answer that is emptied and typed again is not taken for an erase', async () => {
  const p = await visit();
  await p.fill('[data-note=stop]', 'one');
  await keep(p);
  await p.fill('[data-note=stop]', '');
  await p.locator('[data-note=stop]').pressSequentially('two');
  assert.equal(await answer(p, 'stop'), 'two');
  assert.equal(await said(p, '#keep-said'), '');
  const q = await beside(p);
  assert.equal(await answer(q, 'stop'), 'two');
  /* The page once wrote an empty entry on every visit. That holds no answer. */
  await p.evaluate(k => localStorage.setItem(k, '{}'), NOTES);
  const r = await beside(p);
  assert.match(await said(r, '#kept'), /^Your answers stay in this window/);
  await close(p);
});
test('start page: answers kept after an erase stay', async () => {
  const p = await visit();
  await p.fill('[data-note=stop]', 'the old one');
  await keep(p);
  yes(p);
  await p.click('#clear');
  await says(p, '#said', GONE);
  await p.fill('[data-note=stop]', 'the new one');
  await keep(p);
  const q = await beside(p);
  assert.equal(await answer(q, 'stop'), 'the new one');
  await p.reload();
  assert.equal(await answer(p, 'stop'), 'the new one');
  await close(p);
});
/* late: the style sheet comes after the script. WebKit then runs the script in a page of another height. The picture at the top comes last of all, and by then a person may have moved the page. */
for (const late of [false, true])
  test(`start page: coming back from the app opens the task that was left${
    late ? ', also with a slow style sheet' : ''
  }`, async () => {
    const p = await visit(),
      card = p.locator('.tries > li[data-id=about]');
    await card.locator('.go a').click();
    await p.waitForSelector('.tabs');
    let come;
    const picture = new Promise(done => (come = done));
    await p.route('**/img/start-*.png', async r => {
      await picture;
      await r.continue();
    });
    if (late)
      await p.route('**/site.css', async r => {
        await new Promise(done => setTimeout(done, 700));
        await r.continue();
      });
    await p.locator('a', { hasText: 'About this test' }).click();
    await p.waitForURL(url, { waitUntil: 'commit' });
    await p.waitForFunction(() => {
      const y = document.querySelector('.tries > li[data-id=about]')?.getBoundingClientRect().top;
      return document.styleSheets.length > 0 && y >= 0 && y < 120;
    });
    assert.notEqual(await p.evaluate(() => document.readyState), 'complete');
    /* It stays where a person takes it. */
    await p.mouse.move(100, 300);
    await p.mouse.wheel(0, -20000);
    await p.waitForFunction(() => scrollY === 0);
    come();
    await p.waitForLoadState('load');
    await p.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    assert.equal(await p.evaluate(() => scrollY), 0);
    await close(p);
  });
test('start page and app: without JavaScript they still say what to do', async () => {
  const p = await visit('', 'phone', { javaScriptEnabled: false });
  assert.ok(await p.locator('.peek img').isVisible());
  assert.equal(await p.locator('.picks').first().isVisible(), false);
  assert.equal(await p.locator('textarea:visible').count(), 0);
  assert.ok(await p.locator('.no-js').isVisible());
  assert.ok(await p.locator('a.btn', { hasText: 'Open the app' }).isVisible());
  await p.goto(url + 'app/');
  await p.locator('.wait').waitFor();
  assert.match(await said(p, '.wait'), /needs JavaScript/);
  await p.locator('.wait a').click();
  await p.waitForURL(url + 'review/');
  await close(p);
});
test('app: when its script does not arrive, the page says so', async () => {
  const p = await visit('review/');
  await p.route(/\/app\/assets\/index-[^/]+\.js$/, r => r.abort());
  await p.goto(url + 'app/');
  await p.locator('.wait a').waitFor();
  const box = await p.locator('.wait').boundingBox();
  assert.ok(box.y < 200, 'the line stands far down the page');
  p.trouble = [];
  await close(p);
});

/* ---- each task on the start page, in the order given and with the words given ---- */
test('tasks: all of them, one after another', async () => {
  const p = await visit('');
  await p.locator('a.btn', { hasText: 'Open the app' }).click();
  await p.waitForSelector('.tabs');
  const did = [],
    step = async (id, fn) => {
      did.push(id);
      await fn(tries.find(x => x.id === id).text);
    },
    shut = async () => {
      await p.keyboard.press('Escape');
      await p.waitForSelector('.sheet', { state: 'detached' });
    };
  await step('find', async text => {
    const asked = [...text.matchAll(/“(.+?)[,.]?”/g)].map(m => m[1]),
      want = {
        'dui second': /^75 Pa\.C\.S\. § 3802\(a\)\(1\)\nGeneral impairment.*2nd offense/,
        'pwid cocaine 12 grams': /^35 P\.S\. § 780-113\(a\)\(30\)\nCocaine \(10 to under 50 g\)/,
        /* Retail theft asks first, and its lines stand under what the open facts would make of them [C01]. */
        3929: /^First offense, under \$150\?\nFirst offense, under \$150 \(summary offense\)\n§ 3929\(a\)\(1\)/,
      };
    assert.deepEqual(asked.sort(), Object.keys(want).sort());
    for (const q of asked) {
      await search(p, q);
      assert.match((await said(p, '.results h2')) + '\n' + (await said(p, '.results .line-main')), want[q], q);
    }
  });
  await step('range', async () => {
    await p.locator('.results .line-main').first().click();
    await p.waitForSelector('.detail');
    await p.locator('.detail .prs button').nth(2).click();
    const d = await said(p, '.detail');
    for (const w of ['Prior record score', 'Standard range for the minimum', 'Maximum', 'Mandatory minimum'])
      assert.ok(d.includes(w), w);
    assert.match(await said(p, '.detail .big'), /\d/);
  });
  await step('after', async () => {
    assert.match(await said(p, '.detail'), /If convicted/);
    for (const name of ['Firearms', 'Professional licenses']) {
      const list = p.locator('.detail [data-part=convicted]');
      if (await list.locator('.fold[aria-expanded=false]').count()) await list.locator('.fold').click();
      await list.locator('button.row', { hasText: name }).click();
      assert.match(await said(p, '.sheet'), new RegExp(name));
      await shut();
    }
  });
  await step('law', async () => {
    await p.locator('.detail [data-id=open-law]').click();
    await p.locator('.offense-law .elements .pin').first().click();
    assert.match(await said(p, '.offense-law .statute .charged'), /\w/);
    await shut();
  });
  await step('facts', async text => {
    await search(p, /“(.+?)[,.]?”/.exec(text)[1]);
    await p.locator('.results .line-main').first().click();
    await p.waitForSelector('.detail');
    const before = await said(p, '.detail .big');
    await p.locator('.detail .fold', { hasText: 'Facts that change the score' }).click();
    await p.getByRole('radio', { name: 'Used' }).click();
    assert.notEqual(await said(p, '.detail .big'), before);
  });
  await step('case', async () => {
    await p.locator('.detail button', { hasText: 'Add to case' }).click();
    /* The score that was tried on the charge is not taken over unasked. */
    await p.locator('.sheet .btn', { hasText: /^Use 2 for the case$/ }).click();
    await p.waitForSelector('.sheet', { state: 'detached' });
    await add(p, 'retail theft 3rd offense');
    await add(p, 'dui second');
    await tab(p, 'Case');
    assert.match(await said(p, 'main'), /Total exposure/);
  });
  await step('about', async () => {
    await p.locator('button', { hasText: 'About the defendant' }).first().click();
    /* Asked the plain way round since December 28, 2026: No is the answer that brings the immigration rules. */
    await p.locator('.sheet [data-id=ask-noncitizen]').getByRole('radio', { name: 'No', exact: true }).click();
    for (const x of ['Owns or keeps firearms', 'Drives commercially']) await yesTo(p, x);
    await save(p);
    assert.match(await said(p, 'main'), /Total exposure[\s\S]*For this defendant/);
  });
  await step('offer', async () => {
    await p.locator('button', { hasText: 'Compare with an offer' }).click();
    await p.locator('main .line-main').first().click();
    await p.locator('button', { hasText: 'Remove from the offer' }).click();
    await tab(p, 'Case');
    await p.locator('button', { hasText: 'What the offer changes' }).click();
    assert.match(await said(p, '.sheet'), /What the offer changes/);
    await shut();
  });
  await step('court', async () => {
    await p.locator('button', { hasText: 'Court view' }).first().click();
    await p.waitForSelector('.court');
    await p.keyboard.press('ArrowRight');
    await p.keyboard.press('Escape');
    await p.waitForSelector('.court', { state: 'detached' });
  });
  await step('report', async () => {
    await onDay(p);
    const b = await saved(p, 'Client summary');
    assert.ok(b.length > 20000);
  });
  /* The two readers, new on December 28, 2026, each with the paper that the page hands out. */
  const paper = async text => {
      const at = /href="\.\/(samples\/[^"]+)"/.exec(text)[1],
        r = await p.request.get(url + at);
      assert.ok(r.ok(), at);
      return { name: at.split('/').pop(), mimeType: 'application/pdf', buffer: await r.body() };
    },
    next = '.ci-foot .btn:not([disabled])',
    /* The last page of both: a line for each charge, the day where none was printed, and the last confirmation. */
    lines = async n => {
      await p.locator('.ci-match').first().waitFor();
      for (const x of await p.locator('.ci-match').all()) {
        await x.locator('input[type=radio]').first().check();
        const day = x.locator('input[type=date]'),
          how = x.locator('select');
        if ((await day.count()) && (await day.isEnabled())) await day.fill('2026-07-15');
        if ((await how.count()) && !(await how.first().inputValue())) await how.first().selectOption('listed');
        for (const c of await x.locator('input[type=checkbox]').all()) await c.check();
      }
      for (const c of await p.locator('.ci-final input[type=checkbox]').all()) await c.check();
      await p.locator(next).click();
      await p.locator('dialog.ci-dialog').waitFor({ state: 'detached' });
      await p.locator('.line').first().waitFor();
      assert.equal(await p.locator('.line').count(), n);
    };
  await step('scan', async text => {
    await tab(p, 'Charges');
    await p.fill('input[type=search]', '');
    await p.locator('button', { hasText: 'Scan or Import Charges' }).first().click();
    await p.locator('.ci-dialog', { hasText: 'Choose a PDF' }).waitFor();
    assert.match(await said(p, '.ci-comes'), /about 119 MB/);
    await p.locator('.ci-dialog input[accept*=pdf]').setInputFiles(await paper(text));
    const button = words => p.locator('.ci-dialog').getByRole('button', { name: words }).first();
    await button('Read the charges').click({ timeout: 60000 });
    await p.locator('.ci-split').waitFor({ timeout: 180000 });
    /* Everything is taken as it was read: the page is made up, and the check itself has its own test (tests/reader/ui.mjs). */
    for (let i = 0; i < 40 && !(await button('Go on to the charges').isVisible()); i++)
      for (const words of ['I looked at it', 'Matches the page', /^Go to page/, /^I checked all of page/])
        if (await button(words).isVisible()) {
          await button(words).click();
          break;
        }
    await button('Go on to the charges').click();
    await lines(3);
  });
  await step('form', async text => {
    await tab(p, 'Charges');
    await p.locator('button', { hasText: 'Start from an intake form' }).first().click();
    await p.locator('.ci-dialog', { hasText: 'Choose the form' }).waitFor();
    await p.locator('.ci-dialog input[type=file]').setInputFiles(await paper(text));
    await p.locator('.fm-title').waitFor({ timeout: 60000 });
    for (let i = 0; i < 5; i++) await p.locator(next).click();
    await lines(5);
    await p.locator('button', { hasText: 'Interview answers' }).first().click();
    assert.match(await said(p, '.sheet'), /JORDAN SAMPLE/);
    await shut();
  });
  assert.deepEqual(
    did,
    tries.map(t => t.id),
  );
  await close(p);
});
const NO_WORKER = 'this build of the engine has no service worker',
  worker = p => p.evaluate(() => 'serviceWorker' in navigator);
/* A relay between the browser and the site that is online. */
async function relay() {
  const open = new Set(),
    keep = s => {
      open.add(s);
      s.on('error', () => {}).on('close', () => open.delete(s));
    },
    srv = http.createServer((q, r) => r.writeHead(502).end());
  srv.on('connection', keep);
  srv.on('connect', (q, s, head) => {
    const [host, port] = q.url.split(':'),
      up = net.connect(+port, host, () => {
        s.write('HTTP/1.1 200 OK\r\n\r\n');
        up.write(head);
        up.pipe(s).pipe(up);
      });
    keep(up);
    up.on('close', () => s.destroy());
  });
  await new Promise(done => srv.listen(0, '127.0.0.1', done));
  return {
    proxy: { server: `http://127.0.0.1:${srv.address().port}` },
    close: () => {
      srv.close();
      open.forEach(s => s.destroy());
    },
  };
}
/* The connection is really cut: this test has a server of its own, or online a relay, and shuts it. Online it has a browser of its own too. In a shared one, Safari’s engine goes on with a connection that a test beside this one holds open. */
test('app: opens and works with no connection', async () => {
  const own = local ? await serve('dist-site', new URL(address).pathname) : await relay(),
    by = local ? browser : await pw[eng].launch();
  try {
    const p = await visit(
      '',
      'phone',
      { by, serviceWorkers: 'allow', ...(own.proxy && { proxy: own.proxy }) },
      own.url,
    );
    await p.goto((own.url || url) + 'app/');
    await p.waitForSelector('.tabs');
    if (!(await worker(p))) {
      own.close();
      await close(p);
      return NO_WORKER;
    }
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => 1));
    await p.waitForFunction(async () => (await caches.keys()).length > 0);
    await p.waitForTimeout(1500);
    p.cut = true;
    own.close();
    await p.reload();
    await p.waitForSelector('.tabs');
    /* A look for a newer copy that found nobody is said, and never taken for “no change.” */
    await p.waitForFunction(() => /Updates could not be checked\./.test(document.querySelector('.ages').innerText));
    await add(p, 'burglary');
    await tab(p, 'Case');
    assert.ok((await saved(p, 'Short report')).length > 10000);
    await close(p);
  } finally {
    if (by !== browser) await by.close();
  }
});
/* The app on a server whose files and answers change while it runs, as they do when a new version is published. */
async function publisher() {
  const base = new URL(address).pathname,
    now = { status: 200, files: new Map() },
    kinds = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png' },
    srv = http.createServer((q, r) => {
      let f = decodeURI(q.url.split('?')[0]).slice(base.length);
      if (!f || f.endsWith('/')) f += 'index.html';
      const at = 'dist-site/' + f,
        data = now.files.get(f) ?? (fs.existsSync(at) ? fs.readFileSync(at) : null),
        status = now.status !== 200 ? now.status : data === null ? 404 : 200;
      r.writeHead(status, { 'content-type': kinds[f.split('.').pop()] || 'application/octet-stream' });
      r.end(status === 200 ? data : 'Error ' + status);
    });
  await new Promise(done => srv.listen(0, '127.0.0.1', done));
  now.url = `http://127.0.0.1:${srv.address().port}${base}`;
  now.close = () => {
    srv.close();
    srv.closeAllConnections();
  };
  return now;
}
if (local)
  test('app: one version follows another, and a fault on the server does not hide the app', async () => {
    const site = await publisher(),
      p = await visit('app/', 'phone', { serviceWorkers: 'allow' }, site.url),
      kept = () => p.evaluate(() => caches.keys()),
      /* asks for a new worker and says how its installation ended */
      update = () =>
        p.evaluate(async () => {
          const r = await navigator.serviceWorker.getRegistration(),
            found = new Promise(done => r.addEventListener('updatefound', () => done(r.installing), { once: true }));
          await r.update();
          const w = await found;
          while (w.state === 'installing')
            await new Promise(done => w.addEventListener('statechange', done, { once: true }));
          return w.state;
        });
    await p.waitForSelector('.tabs');
    if (!(await worker(p))) {
      site.close();
      await close(p);
      return NO_WORKER;
    }
    await p.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
    const [first, ...others] = await kept();
    assert.deepEqual(others, []);
    /* the server fails, and the kept app opens */
    site.status = 503;
    await p.reload();
    await p.waitForSelector('.tabs');
    site.status = 200;
    /* half of a new version: the worker and the script are new, the page is still the old one */
    const read = f => fs.readFileSync('dist-site/app/' + f, 'utf8'),
      page = read('index.html'),
      main = /assets\/index-[\w-]+\.js/.exec(page)[0],
      next = 'assets/index-next.js';
    site.files.set('app/' + next, read(main));
    site.files.set('app/sw.js', read('sw.js').replaceAll(main, next).replaceAll(first, 'colloquy2-next'));
    assert.equal(await update(), 'redundant', 'half of a new version was taken');
    assert.deepEqual(await kept(), [first], 'half of a new version was kept');
    /* the rest of it */
    site.files.set(
      'app/index.html',
      page.replaceAll(main, next).replace('</head>', '<meta name="mark" content="next"></head>'),
    );
    assert.equal(await update(), 'installed');
    await p.goto('about:blank');
    await p.goto(site.url + 'app/');
    await p.waitForSelector('meta[name=mark]', { state: 'attached' });
    await p.waitForFunction(async () => (await caches.keys()).join() === 'colloquy2-next');
    /* and it opens with no connection */
    p.cut = true;
    site.close();
    await p.reload();
    await p.waitForSelector('.tabs');
    await p.waitForSelector('meta[name=mark]', { state: 'attached' });
    p.trouble = p.trouble.filter(t => !/503/.test(t));
    await close(p);
  });
test('app: says it is a test version, and leads back to the start page', async () => {
  const p = await visit('app/');
  await p.waitForSelector('.tabs');
  assert.equal(await p.locator('.wait').isVisible(), false, 'the line for a slow start is still there');
  const t = await said(p, 'body');
  assert.match(t, /Test version\./);
  assert.match(t, /(no attorney has approved|not approved by an attorney)/i);
  await Promise.all([p.waitForURL(url), p.locator('a', { hasText: 'About this test' }).click()]);
  const m = await (await p.request.get(url + 'app/manifest.webmanifest')).json();
  assert.equal(m.short_name, 'Colloquy test');
  assert.equal(m.id, undefined, 'an id without the folder would stand for every app at this address');
  await close(p);
});

/* ---- the pages for a reviewer ---- */
const PAGES = [
  'review/',
  'review/screens/',
  'review/cases/',
  'review/cases/three-counts/',
  'review/rules/',
  'review/rules/firearms/',
  'code/',
  'nothing-here/',
];
for (const size of ['small', 'phone', 'desk'])
  test(`review pages: ${size}`, async () => {
    const p = await visit('review/', size);
    for (const at of PAGES) {
      if (at === 'nothing-here/' && !process.env.SITE) continue;
      await p.goto(url + at);
      /* The one page that is meant to be missing. For every such address GitHub shows the page 404.html at the top, which belongs to the first version and has its own files. */
      if (at === 'nothing-here/')
        p.trouble = p.trouble.filter(t => !/404/.test(t) && !t.startsWith('asked for ' + first));
      const seen = await p.evaluate(() => ({
        wide: document.documentElement.scrollWidth - innerWidth,
        heads: [...document.querySelectorAll('h1,h2,h3,h4,h5')].map(h => +h.tagName[1]),
        h1: document.querySelectorAll('h1').length,
        robots: document.querySelector('meta[name=robots]')?.content,
        styled: getComputedStyle(document.body).fontSize,
        stuck: [...document.querySelectorAll('.wide, pre, .shots')].filter(
          e => e.scrollWidth > e.clientWidth + 1 && e.tabIndex < 0,
        ).length,
        low: [...document.querySelectorAll('.bar a, .contents a, .links a, footer a, .wide:not(.places) a')].filter(
          a => a.getBoundingClientRect().height < 43,
        ).length,
      }));
      assert.ok(seen.wide <= 0, at + ' scrolls sideways by ' + seen.wide);
      assert.equal(seen.h1, 1, at);
      seen.heads.forEach((h, i) => i && assert.ok(h - seen.heads[i - 1] < 2, at + ' skips a heading level'));
      assert.equal(seen.robots, 'noindex, nofollow', at);
      assert.equal(seen.styled, '17px', at);
      assert.equal(seen.stuck, 0, at + ' has a box the keyboard cannot scroll');
      if (size !== 'desk') assert.equal(seen.low, 0, at + ' has links too low for a thumb');
    }
    await close(p);
  });
test('review pages: a link to one rule still shows that it is a draft', async () => {
  const p = await visit('review/rules/firearms/'),
    covered = await p.evaluate(() => {
      const [bar, note] = ['.stay p', '.note'].map(s => document.querySelector(s).getBoundingClientRect());
      return bar.top >= note.top && bar.bottom <= note.bottom && bar.left >= note.left && bar.right <= note.right;
    }),
    id = await p.evaluate(() => [...document.querySelectorAll('h3[id]')][6].id);
  assert.ok(covered, 'the short line shows beside the note that says the same');
  await p.goto('about:blank');
  await p.goto(url + 'review/rules/firearms/#' + id);
  await p.evaluate(() => document.fonts.ready);
  const seen = await p.evaluate(at => {
    const bar = document.querySelector('.stay p'),
      b = bar.getBoundingClientRect();
    return {
      words: bar.innerText,
      top: b.top,
      gap: document.getElementById(at).getBoundingClientRect().top - b.bottom,
    };
  }, id);
  assert.equal(seen.words, 'Draft, not approved by an attorney. Not legal advice.');
  assert.ok(seen.top <= 0 && seen.top > -20, 'the line stands at ' + seen.top);
  /* the typeface may arrive after the jump and move the lines a little */
  assert.ok(seen.gap >= 0 && seen.gap < 300, 'the heading stands ' + seen.gap + ' from the line');
  await close(p);
});
test('review pages: the browser survives every phone width', async () => {
  /* At some widths a wrapping rule once ended WebKit's page process on this page. */
  const p = await visit('review/screens/');
  for (let width = 300; width <= 440; width += 2) {
    await p.setViewportSize({ width, height: 700 });
    assert.ok(await p.evaluate(() => document.body.getBoundingClientRect().height > 700), 'at ' + width);
  }
  await close(p);
});
test('review pages: on paper nothing is cut off', async () => {
  /* Letter paper with half-inch margins */
  const p = await visit('review/');
  await p.setViewportSize({ width: 720, height: 960 });
  await p.emulateMedia({ media: 'print' });
  for (const at of ['review/', 'review/screens/', 'review/cases/', 'review/cases/three-counts/', 'review/rules/']) {
    await p.goto(url + at);
    const cut = await p.evaluate(() =>
      [...document.querySelectorAll('.wide, pre, .shots')]
        .filter(e => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)
        .map(e => (e.getAttribute('aria-label') || e.className).slice(0, 60)),
    );
    assert.deepEqual(cut, [], at);
  }
  await close(p);
});
/* Every file is asked for: the pages with their pictures, the text beside each page, the data and the reports. */
test('every file answers, and every page and text says what it is', async () => {
  const p = await visit('review/'),
    get = async (u, kind) => {
      const r = await p.request.get(u);
      assert.equal(r.status(), 200, u);
      assert.match(r.headers()['content-type'] || '', kind, u);
      return r;
    },
    text = async u => (await (await get(u, /^text\/plain; charset=utf-8/i)).text()).replace(/^\ufeff/, ''),
    index = await text(url + 'llms.txt'),
    all = [...index.matchAll(/\]\((https?:[^)]+)\)/g)].map(m => m[1].replace(address, url)),
    texts = all.filter(u => u.endsWith('/index.txt'));
  assert.ok(texts.length > 30);
  for (const u of texts)
    assert.match(await text(u), /^Test version [\d.]+(?:-dev)?\. Draft\. No attorney has approved/, u);
  for (const f of ['src/app/model.js', 'rules/licensing.json'])
    assert.match(
      (await text(url + 'code/' + f + '.txt')).split('\n')[0],
      /Draft: no attorney has approved the rules or the wording in this code\./,
    );
  for (const f of ['short-report', 'full-report', 'client-summary']) {
    assert.ok(all.includes(url + 'samples/' + f + '.pdf'), f);
    await get(url + 'samples/' + f + '.pdf', /^application\/pdf/);
  }
  await text(url + 'THIRD-PARTY-NOTICES.txt');
  const pictures = new Set(),
    pages = ['', 'app/', '404.html', ...texts.map(u => u.slice(url.length).replace('index.txt', ''))];
  for (const at of pages) {
    const h = await (await get(url + at, /^text\/html/)).text();
    assert.match(h, /<meta name="robots" content="noindex, nofollow">/, at + ' asks no search engine to stay away');
    assert.match(
      h,
      /<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src /,
      at + ' has no content security policy',
    );
    for (const [, to] of h.matchAll(/<(?:img|source)[^>]* (?:src|srcset)="([^"]+)"/g))
      pictures.add(new URL(to.replace(address, url), url + at).href);
  }
  assert.ok(pictures.size > 20);
  for (const u of pictures) assert.ok((await (await get(u, /^image\//)).body()).length > 200, u);
  await close(p);
});
/* The listing as a spreadsheet reads it. */
const cells = s => {
  const rows = [[]];
  let c = '',
    quoted = false;
  for (let i = 0; i < s.length; i++) {
    if (quoted && s[i] === '"' && s[i + 1] === '"') c += s[i++];
    else if (s[i] === '"') quoted = !quoted;
    else if (!quoted && (s[i] === ',' || s[i] === '\n')) {
      rows[rows.length - 1].push(c.replace(/\r$/, ''));
      c = '';
      if (s[i] === '\n') rows.push([]);
    } else c += s[i];
  }
  return rows.slice(0, -1);
};
test('listing: one row for each line, and each says that it is a draft', async () => {
  const p = await visit('review/'),
    r = await p.request.get(url + 'review/offenses-draft.csv');
  assert.equal(r.status(), 200);
  const [head, ...rows] = cells((await r.text()).replace(/^\ufeff/, '')),
    col = name => {
      assert.ok(head.includes(name), name);
      return head.indexOf(name);
    },
    { fields, rows: lines } = JSON.parse(fs.readFileSync('src/data/offenses.json', 'utf8')),
    gone = fields.indexOf('removed'),
    printed = Object.keys(JSON.parse(fs.readFileSync('src/data/code-prints.json', 'utf8')));
  assert.equal(rows.length, lines.filter(l => !l[gone]).length);
  assert.ok(rows.every(l => l.length === head.length));
  assert.equal(head[0], 'Status of this file');
  assert.ok(rows.every(l => l[0] === 'Draft, not approved by an attorney'));
  const a = col('Printed in the Code'),
    b = col('Corrected by the Commission'),
    both = rows.filter(l => l[a] || l[b]);
  assert.equal(both.length, printed.length);
  both.forEach(l => {
    assert.match(l[a], /^Grade \S+, gravity score \S+, prior offense group \d \(204 Pa\. Code § 303a\.\d+\)$/);
    assert.match(l[b], /^Grade \S+, gravity score \S+, prior offense group \d$/);
    assert.ok(!l[a].startsWith(l[b] + ' '), 'printed and corrected are the same: ' + l[a]);
    assert.ok(l[b].includes(`gravity score ${l[col('Gravity score')]},`));
  });
  await close(p);
});

if (!jobs.length) {
  console.error('No test has that name.');
  process.exit(2);
}
let failed = 0;
const missed = [],
  start = Date.now(),
  queue = [...jobs];
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let j; (j = queue.shift()); ) {
      const t = Date.now();
      try {
        const why = await j[1]();
        if (why) missed.push(j[0]);
        console.log(`${why ? 'NOT RUN' : 'ok   '} ${eng}  ${j[0]}  ${why || Date.now() - t + ' ms'}`);
      } catch (e) {
        failed++;
        console.log(`FAIL  ${eng}  ${j[0]}\n   ${e.stack.split('\n').slice(0, 14).join('\n   ')}`);
      }
    }
  }),
);
console.log(
  `${eng}: ${jobs.length - failed - missed.length} of ${jobs.length} passed${
    missed.length ? `, ${missed.length} not run in this engine,` : ''
  } in ${Math.round((Date.now() - start) / 1000)} s`,
);
await browser.close();
local?.close();
process.exit(failed ? 1 : 0);
