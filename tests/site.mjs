/* The test site as a visitor meets it, in both browser engines: the start page, each task on it carried out in the app, the app with no connection, and the pages for a reviewer.
   usage: node tests/site.mjs [webkit|chromium] [only-regex]      Needs a fresh `npm run build:web` and `node tools/site.mjs`.
   SITE=https://… runs the same checks on the site that is online.
   The exit code is 1 when a test fails and 2 when no test has the name asked for. */
import { spawn } from 'node:child_process';
import http from 'node:http';
import net from 'node:net';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { serve } from '../tools/site/screens.mjs';
import tries from '../web/site/tries.mjs';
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
  { address } = JSON.parse(fs.readFileSync('web/site/site.json', 'utf8')),
  /* the same path as online, so an address that leaves the folder is noticed */
  local = process.env.SITE ? null : await serve('dist-site', new URL(address).pathname),
  url = process.env.SITE || local.url,
  browser = await pw[eng].launch(),
  jobs = [],
  test = (name, fn) => only.test(name) && jobs.push([name, fn]);
const SIZE = { small: [320, 568], phone: [390, 844], ipad: [820, 1180], low: [1093, 514], desk: [1440, 900] },
  WORDS = 'no one two three four five six seven eight nine ten eleven twelve'.split(' ');

/* before: a script that runs in the page ahead of its own, for a browser that refuses something. */
async function visit(at = '', size = 'phone', { before, ...o } = {}, top = url) {
  const c = await browser.newContext({
      viewport: { width: SIZE[size][0], height: SIZE[size][1] },
      hasTouch: true,
      reducedMotion: 'reduce',
      acceptDownloads: true,
      ...o,
    }),
    p = await c.newPage();
  p.setDefaultTimeout(15000);
  p.trouble = [];
  p.on('pageerror', e => p.trouble.push(e.message));
  p.on('console', m => m.type() === 'error' && p.trouble.push(m.text()));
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
const tab = (p, t) => p.locator('.tabs button', { hasText: t }).click(),
  search = async (p, q) => {
    await tab(p, 'Charges');
    await p.fill('input[type=search]', q);
    await p.waitForSelector('.results .line-main');
  },
  add = async (p, q) => {
    await search(p, q);
    await p.locator('.results .add').first().click();
  },
  saved = async (p, name) => {
    const [d] = await Promise.all([p.waitForEvent('download'), p.locator('button', { hasText: name }).first().click()]),
      b = fs.readFileSync(await d.path());
    assert.equal(b.subarray(0, 5).toString(), '%PDF-');
    return b;
  },
  said = async (p, s) =>
    (await p.locator(s).first().innerText()).replace(/[\u2060\u200b]/g, '').replace(/\u00a0/g, ' ');

/* ---- the start page ---- */
for (const size of Object.keys(SIZE))
  test(`start page: ${size}`, async () => {
    for (const colorScheme of ['light', 'dark']) {
      const p = await visit('', size, { colorScheme });
      await p.waitForLoadState('networkidle');
      const seen = await p.evaluate(() => ({
        wide: document.documentElement.scrollWidth - innerWidth,
        broken: [...document.images].filter(i => i.complete && !i.naturalWidth).map(i => i.src),
        heads: [...document.querySelectorAll('h1,h2,h3')].map(h => +h.tagName[1]),
        unnamed: [...document.querySelectorAll('input,textarea,button,a')].filter(
          e => !(e.labels?.length || e.getAttribute('aria-label') || e.innerText.trim() || e.querySelector('img[alt]')),
        ).length,
        small: [...document.querySelectorAll('.btn, .picks label')]
          .map(e => e.getBoundingClientRect())
          .filter(r => r.width && (r.height < 43.5 || r.width < 43.5)).length,
        frame: document.querySelectorAll('iframe').length,
        tasks: document.querySelectorAll('.tries > li').length,
      }));
      assert.ok(seen.wide <= 0, 'scrolls sideways by ' + seen.wide);
      assert.deepEqual(seen.broken, []);
      assert.equal(seen.heads[0], 1);
      seen.heads.forEach((h, i) => i && assert.ok(h - seen.heads[i - 1] < 2, 'a heading level is skipped'));
      assert.equal(seen.unnamed, 0);
      assert.equal(seen.small, 0);
      assert.equal(seen.frame, size === 'desk' ? 1 : 0);
      assert.equal(seen.tasks, tries.length);
      if (size === 'desk') await p.frameLocator('iframe').locator('.tabs').waitFor();
      else assert.ok(await p.locator('.peek img').isVisible());
      /* where the app is not beside the list, every task leads to it */
      assert.equal(await p.locator('.tries .go a').first().isVisible(), size !== 'desk');
      await close(p);
    }
  });
test('start page: says that it is a draft before it offers the app', async () => {
  const p = await visit(),
    note = await said(p, '.note'),
    day = fs
      .readdirSync('rules')
      .map(f => JSON.parse(fs.readFileSync('rules/' + f, 'utf8')).checked)
      .filter(Boolean)
      .sort()[0];
  for (const w of [
    'No attorney has approved the rules.',
    'An AI tool drafted the rules, the wording and the code',
    new Date(day + 'T12:00').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
    'Use made-up facts',
    'do not rely on it in a real case',
    'talk to a lawyer',
    'does not create an attorney-client relationship',
  ])
    assert.ok(note.includes(w), w);
  const n = WORDS[tries.length];
  assert.match(await said(p, '.ask'), new RegExp(`^${n} short things to try are listed below\\.`, 'i'));
  assert.match(await said(p, '#try'), new RegExp(`^${n} things to try$`, 'i'));
  const order = await p.evaluate(() =>
    ['h1', '.note', '.ask a[href="#try"]', 'a.btn'].map(s => document.querySelector(s).getBoundingClientRect().top),
  );
  assert.deepEqual(
    [...order].sort((a, b) => a - b),
    order,
  );
  await close(p);
});
test('start page: the app can be passed with the keyboard on a wide screen', async () => {
  const p = await visit('', 'desk');
  const past = p.locator('.skip');
  await p.frameLocator('iframe').locator('.tabs').waitFor();
  assert.ok((await past.boundingBox()).width < 2);
  await past.focus();
  assert.ok((await past.boundingBox()).width > 100);
  await p.keyboard.press('Enter');
  await p.waitForURL(/#try$/);
  await close(p);
});
test('start page: answers are kept, copied and erased', async () => {
  const p = await visit();
  await p.click('#copy');
  assert.match(await said(p, '#said'), /nothing to copy/);
  await p.locator('.tries > li').nth(1).locator('.picks label', { hasText: 'Partly' }).click();
  await p.fill('[data-note=range-note]', 'The fine is hard to find.\nSecond line.');
  await p.fill('[data-note=law]', 'Retail theft: made-up remark');
  await p.reload();
  assert.equal(await p.inputValue('[data-note=range-note]'), 'The fine is hard to find.\nSecond line.');
  assert.ok(await p.locator('.tries input[name=range][value="Partly"]').isChecked());
  await p.click('#copy');
  assert.match(await said(p, '#said'), /^Copied/);
  const [t] = await p.evaluate(() => window.copied);
  assert.match(t, /^Colloquy, version \d/);
  assert.match(t, /2\. Read the sentence: Partly\n {3}The fine is hard to find\.\n {3}Second line\./);
  assert.match(t, /Wrong on the law:\nRetail theft: made-up remark/);
  assert.match(t, /Browser: 390 by 844/);
  p.on('dialog', d => d.accept());
  await p.click('#clear');
  assert.equal(await p.inputValue('[data-note=law]'), '');
  await p.reload();
  assert.equal(await p.inputValue('[data-note=range-note]'), '');
  await close(p);
});
test('start page: two windows keep each other’s answers', async () => {
  const p = await visit(),
    q = await p.context().newPage();
  await q.goto(url);
  await p.fill('[data-note=stop]', 'typed in the first');
  await q.fill('[data-note=missing]', 'typed in the second');
  await p.waitForFunction(() => document.querySelector('[data-note=missing]').value === 'typed in the second');
  await p.reload();
  assert.equal(await p.inputValue('[data-note=stop]'), 'typed in the first');
  assert.equal(await p.inputValue('[data-note=missing]'), 'typed in the second');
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
    await close(p);
  });
test('start page: answers that cannot be shared are copied', async () => {
  const p = await visit('', 'phone', {
    before: () => {
      window.refuse = 'AbortError';
      navigator.share = () => Promise.reject(new DOMException('no', window.refuse));
    },
  });
  await p.fill('[data-note=stop]', 'one answer');
  await p.click('#share');
  assert.equal(await said(p, '#said'), '', 'closing the share sheet is not a fault');
  await p.evaluate(() => (window.refuse = 'DataError'));
  await p.click('#share');
  await p.waitForFunction(() => window.copied.length === 1);
  assert.match(await said(p, '#said'), /did not share them, so they are copied/);
  await close(p);
});
test('start page: coming back from the app opens the task that was left', async () => {
  const p = await visit(),
    card = p.locator('.tries > li[data-id=about]');
  await card.locator('.go a').click();
  await p.locator('a', { hasText: 'About this test' }).click();
  await p.waitForURL(url);
  await p.waitForFunction(() => {
    const y = document.querySelector('.tries > li[data-id=about]').getBoundingClientRect().top;
    return y >= 0 && y < 120;
  });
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
        3929: /^18 Pa\.C\.S\. § 3929\(a\)\(1\)\n/,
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
    await p.locator('.detail').getByRole('radio', { name: '2' }).first().click();
    const d = await said(p, '.detail');
    for (const w of ['Prior record score', 'Standard range for the minimum', 'Maximum', 'Mandatory minimum'])
      assert.ok(d.includes(w), w);
    assert.match(await said(p, '.detail .big'), /\d/);
  });
  await step('after', async () => {
    assert.match(await said(p, '.detail'), /If convicted/);
    for (const name of ['Firearms', 'Professional licenses']) {
      await p.locator('.detail button', { hasText: name }).first().click();
      assert.match(await said(p, '.sheet'), new RegExp(name));
      await shut();
    }
  });
  await step('facts', async text => {
    await search(p, /“(.+?)[,.]?”/.exec(text)[1]);
    await p.locator('.results .line-main').first().click();
    await p.waitForSelector('.detail');
    const before = await said(p, '.detail .big');
    assert.match(await said(p, '.detail'), /Facts that change the score/);
    await p.getByRole('radio', { name: 'Used' }).click();
    assert.notEqual(await said(p, '.detail .big'), before);
  });
  await step('case', async () => {
    await p.locator('.detail button', { hasText: 'Add to case' }).click();
    await add(p, 'retail theft 3rd offense');
    await add(p, 'dui second');
    await tab(p, 'Case');
    assert.match(await said(p, 'main'), /Total exposure/);
  });
  await step('about', async () => {
    await p.locator('button', { hasText: 'About the defendant' }).first().click();
    for (const chip of ['Not a U.S. citizen', 'Owns firearms', 'Commercial driver'])
      await p.locator('.sheet .chip', { hasText: chip }).click();
    await p.locator('.sheet .btn', { hasText: 'Done' }).click();
    await p.waitForSelector('.sheet', { state: 'detached' });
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
    const b = await saved(p, 'Client summary');
    assert.ok(b.length > 20000);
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
/* The connection is really cut: this test has a server of its own, or online a relay, and shuts it. */
test('app: opens and works with no connection', async () => {
  const own = local ? await serve('dist-site', new URL(address).pathname) : await relay(),
    p = await visit('', 'phone', { serviceWorkers: 'allow', ...(own.proxy && { proxy: own.proxy }) }, own.url);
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
  own.close();
  await p.reload();
  await p.waitForSelector('.tabs');
  await add(p, 'burglary');
  await tab(p, 'Case');
  assert.ok((await saved(p, 'Short report')).length > 10000);
  await close(p);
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
    site.files.set('app/sw.js', read('sw.js').replaceAll(main, next).replaceAll(first, 'colloquy-next'));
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
    await p.waitForFunction(async () => (await caches.keys()).join() === 'colloquy-next');
    /* and it opens with no connection */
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
      /* the one page that is meant to be missing */
      if (at === 'nothing-here/') p.trouble = p.trouble.filter(t => !/404/.test(t));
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
  for (const u of texts) assert.match(await text(u), /^Test version [\d.]+\. Draft\. No attorney has approved/, u);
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
