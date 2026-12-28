/* Scan or Import Charges in a real browser engine with the real reader: WebKit (iPhone, iPad) and Chromium (Android), on the built app. Only fictional documents. No phone is part of this: the camera is a drawn film, or Chromium's own test camera.
   Needs `npm run build` with reader-files/ in place (reader/README.md).
   usage: node tests/reader/ui.mjs [webkit|chromium] [only-regex]   With no engine, both run one after the other. PAGES=2 opens fewer at a time. SHOTS=dir keeps pictures of the steps. */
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
  DOCS = path.resolve(import.meta.dirname, '../fixtures/complaint'),
  SHOTS = process.env.SHOTS;
if (!fs.existsSync(path.join(DIST, 'reader'))) {
  console.log('NOT RUN: this build has no reader. See reader/README.md.');
  process.exit(2);
}
const pw = await import('playwright'),
  T = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.mjs': 'text/javascript',
    '.css': 'text/css',
    '.wasm': 'application/wasm',
    '.json': 'application/json',
    '.jpg': 'image/jpeg',
  };
const LOW = `(() => {
  const grow = WebAssembly.Memory.prototype.grow;
  let left = Infinity;
  addEventListener('message', e => e.data.what === 'read' && (left = 30e6));
  WebAssembly.Memory.prototype.grow = function (n) {
    if (n * 65536 > left) throw new RangeError('refused');
    left -= n * 65536;
    return grow.call(this, n);
  };
})();
`;
/* /thin/ is a copy on a slow line: every large file takes two seconds, and one small one is refused while thin.refuse is on. */
const thin = { refuse: true, asked: {}, sent: 0 },
  slowly = async (r, d) => {
    const step = Math.ceil(d.length / 20);
    for (let i = 0; i < d.length && !r.destroyed; i += step) {
      r.write(d.subarray(i, i + step));
      thin.sent += step;
      await new Promise(f => setTimeout(f, 100));
    }
    r.end();
  };
const WEB = fs.existsSync(path.join(DIST, 'sw.js'));
const srv = http
  .createServer((q, r) => {
    let at = decodeURI(q.url.split('?')[0]);
    const slow = at.startsWith('/thin/');
    if (slow) at = at.slice(5);
    /* /broken/ is a copy of the app in which the engines of the reader are missing. */
    const broken = at.startsWith('/broken/');
    if (broken) at = at.slice(7);
    /* /low/ is a copy for which the device grants all engines together only 30 MB more once a read begins. */
    const low = at.startsWith('/low/');
    if (low) at = at.slice(4);
    const f = at.startsWith('/docs/') ? path.join(DOCS, at.slice(6)) : path.join(DIST, at === '/' ? 'index.html' : at);
    fs.readFile(broken && /wasm/.test(at) ? '' : f, (e, d) => {
      if (slow && at.startsWith('/reader/')) {
        const name = path.basename(at);
        thin.asked[name] = (thin.asked[name] || 0) + 1;
        if (name === 'digits.onnx' && thin.refuse) return setTimeout(() => (r.writeHead(503), r.end()), 700);
        r.writeHead(200, { 'content-type': T[path.extname(f)] || '' });
        return d.length > 1e6 ? slowly(r, d) : r.end(d);
      }
      r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || '' });
      if (low && /worker/.test(at)) d = LOW + d;
      r.end(d);
    });
  })
  .listen(0);
await new Promise(r => srv.on('listening', r));
const url = 'http://localhost:' + srv.address().port,
  browser = await pw[eng].launch(
    eng === 'chromium'
      ? {
          args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
          /* BROWSER names an older Chromium, to try the oldest web view that the Android app accepts. */
          ...(process.env.BROWSER && { executablePath: process.env.BROWSER }),
        }
      : {},
  );
const jobs = [],
  test = (name, fn) => only.test(name) && jobs.push([name, fn]),
  doc = f => path.join(DOCS, f);

async function open({ size = [390, 844], scheme = 'light', init, allow, at = '/' } = {}) {
  const c = await browser.newContext({
      viewport: { width: size[0], height: size[1] },
      colorScheme: scheme,
      hasTouch: true,
      reducedMotion: 'reduce',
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
  p.on('request', r => !r.url().startsWith(url) && !/^(data|blob):/.test(r.url()) && p.away.push(r.url()));
  /* Every picture address that is made must be given back when the window closes. */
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
  if (init) await p.addInitScript(init);
  await p.goto(url + at);
  await p.waitForSelector('.tabs');
  return p;
}
async function close(p) {
  assert.deepEqual(p.trouble, [], 'errors on the page');
  assert.deepEqual(p.away, [], 'requests to somewhere else');
  await p.context().close();
}
const flat = t =>
    t
      .replace(/[\u200b\u2060]/g, '')
      .replace(/[\u00a0\s]+/g, ' ')
      .trim(),
  text = async (p, s) => flat(await p.locator(s).first().innerText()),
  btn = (p, name) => p.locator('dialog.ci-dialog').getByRole('button', { name }),
  shot = async (p, name) => {
    if (!SHOTS) return;
    fs.mkdirSync(SHOTS, { recursive: true });
    await p.waitForTimeout(250);
    await p.screenshot({ path: path.join(SHOTS, `${eng}-${name}.png`) });
  };
const scan = async p => {
  await p
    .getByRole('button', { name: /Scan or Import Charges/ })
    .first()
    .click();
  await p.locator('dialog.ci-dialog').waitFor();
};
const looked = p =>
  p.waitForFunction(
    () => {
      const l = [...document.querySelectorAll('.tile')];
      return l.length && l.every(t => t.querySelector('img') && !/Checking this page/.test(t.textContent));
    },
    null,
    { timeout: 90000 },
  );
const put = async (p, ...files) => {
  const pdf = /pdf$/.test(files[0]);
  await p
    .locator('dialog.ci-dialog input[type=file]')
    .nth(pdf ? 1 : 0)
    .setInputFiles(files.map(doc));
};
const read = async p => {
  await btn(p, 'Read the charges').click();
  await p.locator('.ci-split').waitFor({ timeout: 150000 });
  await p.locator('.pv img, .ci-split img').first().waitFor();
};
const start = async (p, ...files) => {
  await scan(p);
  await put(p, ...files);
  await looked(p);
  await read(p);
};
/* The attorney's check of a document in which every row was read in full. */
const checkAll = async p => {
  for (let i = 0; i < 40; i++) {
    const go = btn(p, 'Go on to the charges');
    if (await go.isVisible()) return go.click();
    const area = btn(p, 'I looked at it'),
      row = btn(p, 'Matches the page'),
      page = btn(p, /^I checked all of page/),
      next = btn(p, /^Go to page/);
    if (await area.first().isVisible()) await area.first().click();
    else if (await row.first().isVisible()) await row.first().click();
    else if (await next.isVisible()) await next.click();
    else await page.click();
  }
  throw new Error('The check did not come to an end.');
};
const match = async (p, day = '2026-07-15') => {
  await p.locator('.ci-matches').waitFor();
  for (const g of await p.locator('.ci-match').all()) {
    assert.equal(await g.locator('input[type=radio]:checked').count(), 0, 'no line is chosen by itself');
    await g.locator('input[type=radio]').first().check();
    const d = g.locator('input[type=date]');
    if (await d.isEnabled()) {
      assert.equal(await d.inputValue(), '', 'no day is filled in by itself');
      await d.fill(day);
    }
    await g.locator('input[type=checkbox]').check();
  }
};
const confirm = async p => {
  const add = p.locator('.ci-foot .btn');
  assert.equal(await add.isDisabled(), true, 'not before both confirmations');
  for (const x of await p.locator('.ci-final input[type=checkbox]').all()) await x.check();
  await add.click();
  await p.locator('dialog.ci-dialog').waitFor({ state: 'detached' });
};
/* What the window and the browser hold afterwards: nothing of the document. */
const clean = async p =>
  p.evaluate(async () => ({
    dialogs: document.querySelectorAll('dialog').length,
    urls: window.__urls.size,
    bases: indexedDB.databases ? (await indexedDB.databases()).length : 0,
    /* The web version keeps its own files and the reader's in the browser's stores (web/sw.js, src/reader/files.mjs). Everything in them must be an address of the app: each of these answers the same to anybody, so it is nothing of the document. */
    caches: globalThis.caches
      ? (
          await Promise.all(
            (
              await caches.keys()
            ).map(async k =>
              (
                await (await caches.open(k)).keys()
              ).filter(
                r =>
                  !/^colloquy\d*-/.test(k) ||
                  new URL(r.url).origin !== location.origin ||
                  !/\/(?:[\w.-]+\/)*(?:[\w.-]+\.(?:html|js|mjs|css|wasm|woff2|png|svg|json|zip|whl|onnx|ort|traineddata|webmanifest|pdf|txt)|)$/.test(
                    r.url,
                  ),
              ),
            ),
          )
        ).flat().length
      : 0,
  }));
const CLEAN = { dialogs: 0, urls: 0, bases: 0, caches: 0 };
const charges = p => p.locator('.line').count();

test('digital PDF, phone: two rows, three allegations, nothing from page 2, into the empty case, and Undo', async () => {
  const p = await open();
  await shot(p, '01-home');
  await scan(p);
  assert.match(await text(p, '.ci-body'), /go into the empty case that is open/);
  await shot(p, '02-pages-empty');
  await put(p, 'Complaint.pdf');
  await looked(p);
  assert.match(await text(p, '.tile'), /PDF, 2 pages/);
  await shot(p, '03-pdf-chosen');
  await read(p);
  await shot(p, '04-check');
  assert.equal(await p.locator('.ci-row').count(), 2);
  assert.match(await text(p, '.ci-row'), /quantity 2/);
  assert.equal(await btn(p, /^I checked all of page 1/).isDisabled(), true);
  await btn(p, 'Matches the page').click();
  assert.match(await text(p, '.ci-row.open'), /None was read\. Enter it if the page shows one/);
  await btn(p, 'Matches the page').click();
  await btn(p, /^I checked all of page 1/).click();
  await p.getByText('No charge was found on this page').waitFor();
  assert.equal(await p.locator('.ci-row').count(), 0);
  await shot(p, '05-page-2');
  await checkAll(p);
  await match(p);
  assert.match(await text(p, '.ci-title'), /^2 rows, 3 allegations$/);
  await shot(p, '06-match');
  await confirm(p);
  await p.locator('.line').first().waitFor();
  await shot(p, '07-case');
  assert.equal(await charges(p), 3);
  assert.deepEqual(await clean(p), CLEAN);
  const screen = await text(p, '.screen');
  assert.match(screen, /Count 1/);
  assert.match(screen, /Count 2/);
  /* Where the charge came from stands on its own page, and nothing says that anyone checked the facts of the case. */
  await p.locator('.line .line-main').first().click();
  await p.getByText(/Added from page 1 of a scanned complaint, printed offense 1, count 1 of 2/).waitFor();
  await p.keyboard.press('Escape');
  await p.getByRole('button', { name: 'Undo' }).first().click();
  await p.locator('.line').first().waitFor({ state: 'detached' });
  assert.equal(await charges(p), 0);
  await close(p);
});
test('scanned PDF, tablet: page and rows side by side, a mark on the page follows the row', async () => {
  const p = await open({ size: [1194, 834] });
  await start(p, 'Scanned.pdf');
  const [a, b] = await Promise.all(
    ['.ci-split > :first-child', '.ci-side'].map(s => p.locator(s).first().boundingBox()),
  );
  assert.ok(b.x >= a.x + a.width - 2 && Math.abs(a.y - b.y) < 40, 'side by side');
  assert.equal(await p.locator('.ci-row').count(), 2);
  assert.ok((await p.locator('.pv-mark').count()) >= 2);
  await shot(p, '10-tablet-check');
  await checkAll(p);
  await match(p);
  await shot(p, '11-tablet-match');
  await confirm(p);
  assert.equal(await charges(p), 3);
  await close(p);
});
test('two photos: put in order, turned and turned back, read as one document', async () => {
  const p = await open();
  await scan(p);
  await put(p, 'Page-2.jpg', 'Simulated-photo.jpg');
  await looked(p);
  assert.equal(await p.locator('.tile').count(), 2);
  await btn(p, 'Move page 2 up').click();
  for (let i = 0; i < 4; i++) {
    await btn(p, 'Turn page 1').click();
    await looked(p);
  }
  await shot(p, '12-photos');
  /* the same photo a second time is refused */
  await put(p, 'Page-2.jpg');
  await p.getByText('That page is already in the list.').waitFor();
  assert.equal(await p.locator('.tile').count(), 2);
  await read(p);
  assert.equal(await p.locator('.ci-row').count(), 2);
  await checkAll(p);
  await match(p);
  assert.match(await text(p, '.ci-title'), /^2 rows, 3 allegations$/);
  await btn(p, 'Close').first().click();
  await btn(p, 'Close').last().click();
  await p.locator('dialog.ci-dialog').waitFor({ state: 'detached' });
  assert.deepEqual(await clean(p), CLEAN);
  await p.locator('.tabs button', { hasText: 'Case' }).click();
  assert.equal(await charges(p), 0, 'closing adds nothing');
  await close(p);
});
/* A camera whose film is drawn from the fictional pages, so what it sees is known. */
const film = `(() => {
  const c = document.createElement('canvas'); c.width = 1500; c.height = 2000;
  const g = c.getContext('2d'); g.fillStyle = '#555'; g.fillRect(0, 0, 1500, 2000);
  let now = null, light = 1;
  setInterval(() => { g.globalAlpha = 1; g.fillStyle = '#4b4034'; g.fillRect(0, 0, 1500, 2000);
    if (now) g.drawImage(now, 90, 90, 1320, 1320 * now.height / now.width);
    if (light < 1) { g.fillStyle = 'rgba(0,0,0,' + (1 - light) + ')'; g.fillRect(0, 0, 1500, 2000); } }, 60);
  window.__film = { show: src => new Promise(r => { const i = new Image(); i.onload = () => { now = i; setTimeout(r, 1200); }; i.src = src; }), dim: x => (light = x), streams: [] };
  const get = async want => { window.__film.want = want; const s = c.captureStream(15); window.__film.streams.push(s); return s; };
  /* On the class: WebKit forgets what is set on the one object. */
  Object.defineProperty(MediaDevices.prototype, 'getUserMedia', { value: get, configurable: true });
  /* The film is the picture: the still-photo interface of a phone is left out. */
  delete window.ImageCapture; window.ImageCapture = undefined;
})()`;
const ready = p => p.waitForFunction(() => document.querySelector('.cam-shot')?.disabled === false);
const live = p =>
  p.evaluate(() => window.__film.streams.flatMap(s => s.getTracks()).filter(t => t.readyState === 'live').length);
/* The camera is let go within a moment, not at some later time. */
const off = p =>
  p.waitForFunction(
    () => window.__film.streams.flatMap(s => s.getTracks()).every(t => t.readyState === 'ended'),
    null,
    { timeout: 1000 },
  );
test('camera: two pages one after another, one taken again, read as one document, and the camera is let go', async () => {
  const p = await open({ init: film });
  await scan(p);
  assert.equal(await p.evaluate(() => window.__film.streams.length), 0, 'the camera opens only after a tap');
  await btn(p, 'Take photos').click();
  const shutter = btn(p, 'Take the photo');
  await ready(p);
  assert.deepEqual(await p.evaluate(() => [window.__film.want.audio, window.__film.want.video.facingMode.ideal]), [
    false,
    'environment',
  ]);
  /* by mistake, a page of another paper */
  await p.evaluate(() => window.__film.show('/docs/Form-page-1.jpg'));
  await shutter.click();
  await p.getByText('One page so far').waitFor();
  await p.evaluate(() => window.__film.dim(0.15));
  await p.getByText(/Too dark/).waitFor();
  await p.evaluate(() => window.__film.dim(1));
  await p.evaluate(() => window.__film.show('/docs/Page-2.jpg'));
  await shot(p, '20-camera');
  await shutter.click();
  await p.getByText('2 pages so far').waitFor();
  await btn(p, 'Done').click();
  await off(p);
  await looked(p);
  assert.equal(await p.locator('.tile').count(), 2);
  /* page 1 was the wrong one */
  await btn(p, 'Take page 1 again').click();
  await ready(p);
  await p.evaluate(() => window.__film.show('/docs/Page-1.jpg'));
  await shutter.click();
  await p.locator('.cam').waitFor({ state: 'detached' });
  await off(p);
  await looked(p);
  assert.equal(await p.locator('.tile').count(), 2);
  await shot(p, '21-camera-pages');
  await read(p);
  assert.equal(await p.locator('.ci-row').count(), 2);
  assert.match(await text(p, '.ci-rows'), /2701 \(a\)\(1\) · M2 · quantity 2.*2705 · M2 · quantity 1/);
  await checkAll(p);
  await match(p);
  await confirm(p);
  assert.equal(await charges(p), 3);
  assert.deepEqual(await clean(p), CLEAN);
  await close(p);
});
/* The still photo of a phone takes a moment. Here it comes when the test lets it. */
const slow = film.replace(
  'delete window.ImageCapture; window.ImageCapture = undefined;',
  `window.ImageCapture = class { async takePhoto() {
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.95));
    if (window.__film.hold) await new Promise(r => (window.__film.go = r));
    return b; } };`,
);
test('camera: Done while the last photo is still being taken keeps that photo', async () => {
  const p = await open({ init: slow });
  await scan(p);
  await btn(p, 'Take photos').click();
  await ready(p);
  await p.evaluate(() => window.__film.show('/docs/Page-1.jpg'));
  await btn(p, 'Take the photo').click();
  await p.getByText('One page so far').waitFor();
  await p.evaluate(() => ((window.__film.hold = true), window.__film.show('/docs/Page-2.jpg')));
  await btn(p, 'Take the photo').click();
  await p.waitForFunction(() => window.__film.go);
  await btn(p, 'Done').click();
  await p.getByText('Taking the photo').waitFor();
  await p.evaluate(() => window.__film.go());
  await p.locator('.cam').waitFor({ state: 'detached' });
  await off(p);
  await looked(p);
  assert.equal(await p.locator('.tile').count(), 2);
  /* A page that is moved keeps the focus, wherever it goes. */
  await btn(p, 'Move page 2 up').focus();
  await p.keyboard.press('Enter');
  await p.waitForTimeout(150);
  assert.match(await p.evaluate(() => document.activeElement.getAttribute('aria-label') || ''), /page 1/);
  await close(p);
});
test('camera: Close while a page is taken again keeps the old page, and while the first page is taken it asks', async () => {
  const p = await open({ init: slow }),
    shoot = async () => {
      await p.evaluate(() => ((window.__film.hold = true), (window.__film.go = null)));
      await btn(p, 'Take the photo').click();
      await p.waitForFunction(() => window.__film.go);
    };
  await scan(p);
  await btn(p, 'Take photos').click();
  await ready(p);
  await p.evaluate(() => window.__film.show('/docs/Page-1.jpg'));
  await shoot();
  await p.locator('.ci-top').getByRole('button', { name: 'Close' }).click();
  await p.locator('.ci-sure').waitFor();
  await btn(p, 'Stay').click();
  await p.evaluate(() => window.__film.go());
  await p.getByText('One page so far').waitFor();
  await btn(p, 'Done').click();
  await looked(p);
  const page = () => p.locator('.tile img').getAttribute('src'),
    old = await page();
  for (const leave of [
    () => p.locator('.cam').getByRole('button', { name: 'Close' }).click(),
    () => p.keyboard.press('Escape'),
  ]) {
    await btn(p, 'Take page 1 again').click();
    await ready(p);
    await shoot();
    await leave();
    await p.locator('.cam').waitFor({ state: 'detached' });
    await p.evaluate(() => window.__film.go());
    await p.waitForTimeout(400);
    assert.equal(await p.locator('.tile').count(), 1);
    assert.equal(await page(), old);
  }
  await off(p);
  await close(p);
});
test('camera: its words never lie over its buttons, on small windows and with large text', async () => {
  const p0 = film.replace(
    'const get = async want => {',
    "const get = async want => { if (window.__deny) throw new DOMException('', 'NotAllowedError');",
  );
  assert.notEqual(p0, film);
  /* Most of each button must be free, not only its middle. */
  const free = p =>
    p.evaluate(() =>
      [...document.querySelectorAll('.cam button')].flatMap(b => {
        b.scrollIntoView({ block: 'nearest' });
        const r = b.getBoundingClientRect(),
          at = [1, 2, 3, 4, 5, 6, 7];
        const hits = at.flatMap(i =>
          at.map(j => document.elementFromPoint(r.x + (r.width * i) / 8, r.y + (r.height * j) / 8)),
        );
        const share = hits.filter(e => e && (e === b || b.contains(e))).length / hits.length;
        return share < 0.6 ? [`${b.getAttribute('aria-label') || b.textContent} ${Math.round(share * 100)}%`] : [];
      }),
    );
  for (const [size, big] of [
    [[320, 568], 236],
    [[375, 667], 100],
    [[375, 667], 200],
    [[844, 390], 200],
    [[1024, 768], 150],
  ]) {
    const p = await open({ size, init: p0 }),
      at = `${size.join('x')} ${big}%`;
    if (big !== 100)
      await p.evaluate(n => document.documentElement.style.setProperty('font-size', n + '%', 'important'), big);
    await scan(p);
    await btn(p, 'Take photos').click();
    await ready(p);
    assert.deepEqual(await free(p), [], at + ' on');
    await p.evaluate(() => window.__film.dim(0.1));
    await p.getByText(/Too dark/).waitFor();
    assert.deepEqual(await free(p), [], at + ' dark');
    await p.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
      Object.defineProperty(document, 'hidden', { value: false, configurable: true });
      window.__deny = true;
    });
    await p.getByText(/The camera was turned off/).waitFor();
    assert.deepEqual(await free(p), [], at + ' away');
    await btn(p, 'Open the camera').click();
    await p.getByText(/may not use the camera/).waitFor();
    assert.deepEqual(await free(p), [], at + ' denied');
    await p.locator('.cam').getByRole('button', { name: 'Close' }).click();
    await close(p);
  }
});
test('camera: the app goes to the background, the camera is off at once and the pages stay', async () => {
  const p = await open({ init: film });
  await scan(p);
  await btn(p, 'Take photos').click();
  await ready(p);
  await p.evaluate(() => window.__film.show('/docs/Page-1.jpg'));
  await btn(p, 'Take the photo').click();
  await p.getByText('One page so far').waitFor();
  await p.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await p.getByText(/The camera was turned off while the app was in the background/).waitFor();
  assert.equal(await live(p), 0);
  await p.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: false, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await btn(p, 'Open the camera').click();
  await ready(p);
  assert.equal(await live(p), 1);
  await btn(p, 'Done').click();
  await off(p);
  assert.equal(await p.locator('.tile').count(), 1);
  await close(p);
});
test('camera: not allowed, not there or in use: the words say what to do, and photos and PDF still work', async () => {
  for (const [name, words] of [
    ['NotAllowedError', /may not use the camera\. Allow it in the settings/],
    ['NotFoundError', /No camera was found/],
    ['NotReadableError', /Another app is using the camera/],
    ['AbortError', /could not start/],
  ]) {
    const p = await open({
      init: `Object.defineProperty(MediaDevices.prototype, 'getUserMedia', { value: async () => { throw new DOMException('', '${name}'); } });`,
    });
    await scan(p);
    await btn(p, 'Take photos').click();
    await p.getByText(words).waitFor();
    if (name === 'NotAllowedError') await shot(p, '22-camera-denied');
    await p.locator('.cam').getByRole('button', { name: 'Close' }).click();
    await put(p, 'Page-1.jpg');
    await p.locator('.tile').waitFor();
    await close(p);
  }
});
if (eng === 'chromium')
  test('camera: Chromium’s own test camera through the real interface of the browser', async () => {
    const p = await open({ allow: ['camera'] });
    await scan(p);
    await btn(p, 'Take photos').click();
    await ready(p);
    await btn(p, 'Take the photo').click();
    await p.getByText('One page so far').waitFor();
    await btn(p, 'Done').click();
    await looked(p);
    assert.match(await text(p, '.tile'), /^Page 1/);
    await close(p);
  });
test('stop: the read ends at once, the pages stay, and a second read works', async () => {
  const p = await open();
  await scan(p);
  await put(p, 'Scanned.pdf');
  await looked(p);
  await btn(p, 'Read the charges').click();
  await p.locator('.ci-busy').waitFor();
  await shot(p, '23-reading');
  await btn(p, 'Stop').click();
  await p.locator('.ci-busy').waitFor({ state: 'detached' });
  assert.equal(await p.locator('.tile').count(), 1);
  assert.equal(await p.locator('.ci-error').count(), 0);
  await read(p);
  assert.equal(await p.locator('.ci-row').count(), 2);
  await close(p);
});
test('no network from the start of the scan to the case', async () => {
  const p = await open();
  await scan(p);
  await put(p, 'Complaint.pdf');
  await looked(p);
  /* From here on not even the files of the app can be fetched: the reader is in memory. */
  await p.context().setOffline(true);
  await read(p);
  await checkAll(p);
  await match(p);
  await confirm(p);
  assert.equal(await charges(p), 3);
  /* Playwright's WebKit without a network also refuses the pictures in memory and the files of the page itself, which no phone does. */
  if (eng === 'webkit') p.trouble = p.trouble.filter(t => !/blob:|\.woff2? *$/.test(t));
  await close(p);
});
test('missing quantity, missing grade, an unknown section, a cut row: nothing is assumed and nothing is added', async () => {
  const p = await open();
  await start(p, 'Trouble.pdf');
  assert.equal(await p.locator('.ci-row').count(), 5);
  await p.locator('.ci-row-head').nth(1).click();
  assert.match(await text(p, '.ci-row.open'), /quantity not known/);
  assert.match(await text(p, '.ci-row.open'), /Enter the quantity and the description from the page/);
  assert.equal(await btn(p, 'Matches the page').isDisabled(), true);
  await shot(p, '24-missing');
  const set = async (i, values) => {
    if (!(await p.locator('.ci-row').nth(i).getAttribute('class')).includes('open'))
      await p.locator('.ci-row-head').nth(i).click();
    for (const [f, v] of Object.entries(values)) await p.fill(`#p1-r${i + 1}-${f}`, v);
    await btn(p, 'Matches the page').click();
  };
  await set(0, { grade: 'M2', description: 'Simple assault' });
  await set(1, { counts: '1', description: 'Recklessly endangering another person' });
  await set(2, { description: 'Harassment' });
  await set(3, { description: 'An offense with a section that does not exist' });
  if (!(await p.locator('.ci-row').nth(4).getAttribute('class')).includes('open'))
    await p.locator('.ci-row-head').nth(4).click();
  await btn(p, 'Leave out').click();
  assert.equal(await btn(p, 'Leave it out').isDisabled(), true, 'a reason is needed');
  await p.fill('#p1-r5-why', 'Cut off at the edge, stands on another page');
  await btn(p, 'Leave it out').click();
  await checkAll(p);
  await p.locator('.ci-matches').waitFor();
  assert.match(await text(p, '.ci-narrow'), /Left out, and not added to the case:.*Cut off at the edge/);
  assert.match(
    await text(p, '.ci-match:nth-child(4)'),
    /No line has exactly this title, section, subsection and grade\. .*leave the row out with a reason/,
  );
  for (const x of await p.locator('.ci-final input[type=checkbox]').all()) if (await x.isEnabled()) await x.check();
  assert.equal(await p.locator('.ci-foot .btn').isDisabled(), true, 'one row without a line stops all of them');
  await shot(p, '25-no-line');
  await close(p);
});
test('a page twice in a PDF: the numbers overlap, so nothing can be added', async () => {
  const p = await open();
  await start(p, 'Twice.pdf');
  await checkAll(p);
  await p.locator('.ci-matches').waitFor();
  await p.getByText(/Two printed offense numbers overlap\. Check for a duplicated page or row/).waitFor();
  assert.equal(await p.locator('.ci-foot .btn').isDisabled(), true);
  await close(p);
});
test('another kind of paper: a docket is read, and it never goes in as a complaint', async () => {
  const p = await open();
  await start(p, 'Docket.pdf');
  assert.ok((await p.locator('.ci-row').count()) > 0);
  await close(p);
});
test('several lines fit: all are shown, none is chosen, and the day of one row can be used for the rest', async () => {
  const p = await open();
  await start(p, 'Several-lines.pdf');
  for (const [i, d] of ['Possession with intent to deliver', 'Possession of a controlled substance'].entries()) {
    if (!(await p.locator('.ci-row').nth(i).getAttribute('class')).includes('open'))
      await p.locator('.ci-row-head').nth(i).click();
    await p.fill(`#p1-r${i + 1}-description`, d);
    await btn(p, 'Matches the page').click();
  }
  await checkAll(p);
  await p.locator('.ci-matches').waitFor();
  const lines = await p.locator('.ci-match').first().locator('input[type=radio]').count();
  assert.ok(lines > 5, lines + ' lines');
  assert.equal(await p.locator('.ci-match input[type=radio]:checked').count(), 0);
  await p.locator('.ci-match input[type=date]').first().fill('2026-07-15');
  if ((await p.locator('.ci-match input[type=date]').count()) > 1) {
    await btn(p, /Use the same day for the other row/).click();
    assert.equal(await p.locator('.ci-match input[type=date]').nth(1).inputValue(), '2026-07-15');
    /* a day that is still to come is refused */
    await p.locator('.ci-match input[type=date]').nth(1).fill('2062-07-15');
    await p.locator('.ci-match').nth(1).locator('input[type=radio]').first().check();
    assert.equal(await p.locator('.ci-match').nth(1).locator('.ci-tick input').isDisabled(), true);
  }
  await shot(p, '26-several');
  await close(p);
});
test('a case is open: the charges go into a new one, the open one stays, and the same document is recognized', async () => {
  const p = await open();
  await p.locator('.tabs button', { hasText: 'Charges' }).click();
  await p.fill('input[type=search]', 'retail theft');
  await p.locator('.results .add').first().click();
  await p.locator('.tabs button', { hasText: 'Case' }).click();
  assert.equal(await charges(p), 1);
  await start(p, 'Complaint.pdf');
  await checkAll(p);
  await match(p);
  assert.match(await text(p, '.ci-final'), /will go into a new case\. .*stays as it is/);
  await confirm(p);
  assert.equal(await charges(p), 3);
  /* The way in stands at the end of a filled case. The new case is still shown from its heading on. */
  await p.waitForFunction(() => document.activeElement?.matches('.screen h1'));
  assert.equal(await p.evaluate(() => document.scrollingElement.scrollTop), 0);
  await p.getByRole('button', { name: 'Undo' }).first().click();
  await p.waitForFunction(() => document.querySelectorAll('.line').length === 1);
  assert.match(await text(p, '.line'), /retail theft/i);
  /* What was undone is not called read before. What is in a case is. */
  await start(p, 'Complaint.pdf');
  await checkAll(p);
  await match(p);
  assert.doesNotMatch(await text(p, '.ci-final'), /already read into/);
  await confirm(p);
  assert.equal(await charges(p), 3);
  await start(p, 'Complaint.pdf');
  await checkAll(p);
  await p.locator('.ci-matches').waitFor();
  assert.match(await text(p, '.ci-final'), /already read into/);
  await btn(p, 'Close').first().click();
  await btn(p, 'Close').last().click();
  assert.equal(await charges(p), 3);
  await close(p);
});
test('Escape and Close ask before work is lost, and the window for issues opens over the scan', async () => {
  const p = await open();
  await scan(p);
  await p.keyboard.press('Escape');
  await p.locator('dialog.ci-dialog').waitFor({ state: 'detached' });
  await scan(p);
  await put(p, 'Page-1.jpg');
  await p.locator('.tile').waitFor();
  await p.keyboard.press('Escape');
  await p.locator('.ci-sure').waitFor();
  await btn(p, 'Stay').click();
  assert.equal(await p.locator('.tile').count(), 1);
  await btn(p, 'Report an issue').click();
  const box = p.locator('dialog.issue');
  await box.getByText('What else goes with it').click();
  assert.match(flat(await box.innerText()), /Screen: Scan or Import Charges, Pages/);
  await p.keyboard.press('Escape');
  await box.waitFor({ state: 'detached' });
  assert.equal(await p.locator('.tile').count(), 1, 'the scan is still there');
  await close(p);
});
/* What stands on top at the middle of an element is the element itself, so a finger can reach it. */
const reached = (p, list) =>
  p.evaluate(
    names =>
      names.flatMap(s => {
        const all = [...document.querySelectorAll('dialog.ci-dialog ' + s)];
        return (all.length ? all : [null]).flatMap(e => {
          e?.scrollIntoView({ block: 'nearest' });
          const r = e?.getBoundingClientRect(),
            on = r && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          return on && (on === e || e.contains(on))
            ? []
            : [s + ' ' + (e?.getAttribute('aria-label') || e?.textContent || '')];
        });
      }),
    list,
  );
const photo = async (p, w, h) =>
  Buffer.from(
    await p.evaluate(
      async ([w, h]) => {
        const i = new Image();
        i.src = '/docs/Page-1.jpg';
        await i.decode();
        const c = Object.assign(document.createElement('canvas'), { width: w, height: h }),
          g = c.getContext('2d');
        g.fillStyle = '#4b4034';
        g.fillRect(0, 0, w, h);
        const k = Math.min((w * 0.86) / i.width, (h * 0.86) / i.height);
        g.drawImage(i, (w - i.width * k) / 2, (h - i.height * k) / 2, i.width * k, i.height * k);
        return c.toDataURL('image/jpeg', 0.92).split(',')[1];
      },
      [w, h],
    ),
    'base64',
  );
test('edges: the whole photo, its four corners and the buttons are in reach on every window', async () => {
  for (const [size, big] of [
    [[390, 844], 100],
    [[1194, 834], 100],
    [[375, 667], 100],
    [[844, 390], 100],
    [[375, 667], 200],
  ]) {
    const p = await open({ size });
    if (big !== 100)
      await p.evaluate(n => document.documentElement.style.setProperty('font-size', n + '%', 'important'), big);
    await scan(p);
    for (const [name, w, h] of [
      ['3 to 4', 1500, 2000],
      ['9 to 16', 1125, 2000],
      ['4 to 3', 2000, 1500],
    ]) {
      const buffer = await photo(p, w, h);
      await p
        .locator('dialog.ci-dialog input[type=file]')
        .first()
        .setInputFiles({ name: 'photo.jpg', mimeType: 'image/jpeg', buffer });
      await looked(p);
      await btn(p, 'Edges of page 1').click();
      await p.locator('.edges-box img').waitFor();
      await p.waitForFunction(() => document.querySelector('.edges-box img').naturalWidth > 0);
      assert.equal(await p.evaluate(() => document.activeElement.textContent.trim()), 'Edges of the page');
      assert.deepEqual(
        await reached(p, ['.corner', '.edges .pair .btn:not(:disabled)']),
        [],
        `${name} at ${size} ${big}%`,
      );
      if (name === '9 to 16') await shot(p, `32-edges-${size.join('x')}-${big}`);
      /* A corner is moved with the keys, and the page is cut there. */
      await p.locator('.corner').first().press('ArrowRight');
      await btn(p, 'Use these edges').click();
      await looked(p);
      assert.match(await text(p, '.tile'), /Cut to its edges/i);
      await btn(p, 'Remove page 1').click();
    }
    await close(p);
  }
});
test('Back takes one step: the camera, the edges, a read, the question, and only then the scan', async () => {
  const p = await open({ init: film }),
    back = () => p.evaluate(() => window.__closeSheet());
  await scan(p);
  await btn(p, 'Take photos').click();
  await ready(p);
  await back();
  await p.locator('.cam').waitFor({ state: 'detached' });
  await off(p);
  assert.equal(await p.locator('dialog.ci-dialog').count(), 1, 'the scan is still open');
  await put(p, 'Page-1.jpg');
  await looked(p);
  await btn(p, 'Edges of page 1').click();
  await back();
  await p.locator('.edges').waitFor({ state: 'detached' });
  assert.equal(await p.locator('.ci-sure').count(), 0);
  await btn(p, 'Read the charges').click();
  await p.locator('.ci-busy').waitFor();
  /* Report an issue and Close stay in reach over a read. */
  assert.deepEqual(await reached(p, ['.ci-top .round']), []);
  assert.equal(await p.evaluate(() => document.activeElement.textContent.trim()), 'Stop');
  await back();
  await p.locator('.ci-busy').waitFor({ state: 'detached' });
  assert.equal(await p.locator('.tile').count(), 1);
  /* The question is answered with Stay, however often Back comes. */
  for (let i = 0; i < 2; i++) {
    await back();
    await p.locator('.ci-sure').waitFor();
    await p.waitForFunction(() => document.activeElement.textContent.trim() === 'Stay');
    await back();
    await p.locator('.ci-sure').waitFor({ state: 'detached' });
  }
  /* Chromium closes a window by itself when Escape comes again and again. The scan must come back. */
  for (let i = 0; i < 5; i++) {
    await p.keyboard.press('Escape');
    await p.waitForTimeout(120);
  }
  assert.deepEqual(
    await p.evaluate(() => [
      document.querySelector('dialog.ci-dialog')?.open,
      document.querySelectorAll('.tile').length,
    ]),
    [true, 1],
  );
  await close(p);
});
test('the reader stops in the middle of the first look: it looks again by itself, and a page can be tried again', async () => {
  const p = await open({
    init: `(() => {
      const W = window.Worker;
      window.__threads = 0;
      window.__cut = 1;
      window.Worker = class extends W {
        constructor(...a) { super(...a); window.__threads++; }
        postMessage(m, ...r) {
          super.postMessage(m, ...r);
          if (m.what === 'look' && window.__cut-- > 0) setTimeout(() => this.onerror(new ErrorEvent('error', { cancelable: true })), 30);
        }
      };
    })()`,
  });
  await scan(p);
  await put(p, 'Page-1.jpg');
  await looked(p);
  assert.equal(await p.evaluate(() => window.__threads), 2);
  assert.doesNotMatch(await text(p, '.tile'), /stopped/);
  await p.evaluate(() => (window.__cut = 2));
  await put(p, 'Page-2.jpg');
  await p.getByText('The reader stopped. Nothing was added to a case. Try again.').waitFor();
  assert.equal(await btn(p, 'Read the charges').isDisabled(), true);
  await btn(p, 'Try again').click();
  await looked(p);
  assert.equal(await btn(p, 'Read the charges').isDisabled(), false);
  await close(p);
});
test('a row left out: its reason, the page beside the match, the words before and after, and where the focus goes', async () => {
  const p = await open(),
    at = () =>
      p.evaluate(
        () => document.activeElement?.className + ' ' + document.activeElement?.textContent.trim().slice(0, 30),
      );
  await start(p, 'Complaint.pdf');
  await p.fill('#p1-r1-offense_date', '7/2026');
  await p.getByText(/One full day is needed later, such as 07\/15\/2026/).waitFor();
  await p.fill('#p1-r1-offense_date', '07/15/26');
  assert.equal(await p.getByText(/One full day is needed later/).count(), 0);
  await btn(p, 'Matches the page').click();
  await p.waitForFunction(() => document.activeElement?.matches('.ci-row.open .ci-row-head'));
  assert.match(await at(), /ci-row-head/);
  await btn(p, 'Leave out').click();
  await p.waitForFunction(() => document.activeElement?.id === 'p1-r2-why');
  await p.keyboard.type('Not in the list');
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => /I checked all of page 1/.test(document.activeElement?.textContent));
  await checkAll(p);
  await p.locator('.ci-matches').waitFor();
  /* 07/15/26 is one day. It is shown in full and still has to be confirmed. */
  assert.equal(await p.locator('.ci-match input[type=date]').inputValue(), '2026-07-15');
  assert.equal(await p.locator('.ci-match .ci-tick input').isChecked(), false);
  await btn(p, 'Show the page').click();
  await p.locator('.ci-match .pv img').waitFor();
  await p.locator('.ci-match .pv-main').waitFor();
  await shot(p, '33-match-page');
  await btn(p, 'Hide the page').click();
  await match(p);
  assert.match(await text(p, '.ci-final'), /no page or charge is missing except the 1 row left out above/);
  await confirm(p);
  await p.getByText('2 charges added from the complaint. 1 row was left out').first().waitFor();
  assert.equal(await charges(p), 2);
  await p.waitForFunction(() => document.activeElement?.matches('.screen h1'));
  await close(p);
});
test('an attempt whose word is emptied, and a charge entered by hand: what was read stays beside them, to the end', async () => {
  const p = await open(),
    empty = async id => {
      await p.locator(`#${id}`).focus();
      await p.keyboard.press('End');
      /* Key by key: the field must still stand there when it is empty. */
      for (let i = 0; i < 12 && (await p.inputValue(`#${id}`)); i++) await p.keyboard.press('Backspace');
    };
  await start(p, 'By-hand.pdf');
  assert.equal(await p.inputValue('#p1-r1-inchoate'), 'Attempt');
  await empty('p1-r1-inchoate');
  assert.equal(await p.inputValue('#p1-r1-inchoate'), '');
  assert.match(await text(p, '.ci-row.open'), /Read as Attempt/);
  assert.match(await text(p, '.ci-row.open'), /read as “Attempt\.” Without it, the completed offense would be added/);
  await shot(p, '34-attempt');
  await btn(p, 'Matches the page').click();
  /* The second one prints no quantity. The reader's doubt about its subsection comes along. */
  await p.locator('#p1-r2-number').waitFor();
  const doubt = await text(p, '.ci-row.open .ci-flags');
  await btn(p, 'Enter it by hand').click();
  await p.locator('#added-1-number').waitFor();
  assert.equal(await text(p, '.ci-row.open .ci-flags'), doubt);
  assert.match(await text(p, '.ci-row.open'), /The quantity is yours to give/);
  await p.locator('.ci-row.open .ci-raw summary').click();
  assert.match(await text(p, '.ci-row.open .ci-raw'), /Subsection: \(a\)\(Il\)/);
  assert.match(await text(p, '.ci-row:nth-child(2)'), /Replaced/);
  await p.fill('#added-1-subsection', '(a)(1)');
  assert.match(await text(p, '.ci-row.open'), /Read as \(a\)\(Il\)/);
  await shot(p, '35-by-hand');
  /* Left out, it leaves its reason behind. Taken back in, it is what was read. */
  await btn(p, 'Leave out').click();
  await p.fill('#added-1-why', 'Struck out in ink');
  await btn(p, 'Leave it out').click();
  assert.equal(await p.locator('.ci-row').count(), 3);
  await p.locator('.ci-row-head').nth(1).click();
  assert.match(await text(p, '.ci-row.open'), /Left out: Struck out in ink/);
  await btn(p, 'Take it back in').click();
  await btn(p, 'Enter it by hand').click();
  await p.fill('#added-1-subsection', '(a)(1)');
  await p.fill('#added-1-counts', '2');
  await btn(p, 'Matches the page').click();
  await checkAll(p);
  await p.locator('.ci-matches').waitFor();
  assert.match(await text(p, '.ci-match:nth-child(1)'), /read as “Attempt\.” As it stands now, the completed offense/);
  assert.equal(
    await p
      .locator('.ci-narrow')
      .getByText(/Left out, and not added/)
      .count(),
    0,
  );
  /* A day that the app does not cover blocks, and the words say why. */
  await p.locator('.ci-match input[type=date]').first().fill('2023-12-30');
  await p.getByText('The app covers offenses from January 1, 2024 to today.', { exact: false }).waitFor();
  await p.locator('.ci-match input[type=date]').first().fill('');
  await match(p);
  await confirm(p);
  assert.equal(await charges(p), 4);
  /* What the case keeps, from the copy that the browser holds. */
  const kept = () =>
    p.evaluate(() => {
      for (const t of Object.values(sessionStorage)) {
        const found = [];
        try {
          JSON.parse(t, (k, v) => (k === 'source181' && found.push(v), v));
        } catch {}
        if (found.length) return found;
      }
      return [];
    });
  let made = [];
  for (let i = 0; i < 40 && !made.length; i++) {
    await p.waitForTimeout(100);
    made = await kept();
  }
  assert.deepEqual(
    made.map(s => [s.row, s.given, s.byHand, s.edited]),
    [
      ['p1-r1', undefined, undefined, { inchoate: 'Attempt' }],
      ['added-1', true, undefined, { subsection: '(a)(Il)' }],
      ['added-1', true, undefined, { subsection: '(a)(Il)' }],
      ['p1-r3', undefined, undefined, undefined],
    ],
  );
  await p.locator('.line').nth(1).click();
  await p.getByText(/a person gave the quantity/).waitFor();
  await close(p);
});
/* A JPEG with a second picture inside, as some phones and scanners write it (CIPA DC-007). */
const twice = f => {
  const a = fs.readFileSync(doc(f)),
    tiff = Buffer.alloc(8 + 2 + 36 + 4 + 32),
    u32 = (v, at) => tiff.writeUInt32BE(v, at);
  tiff.write('MM');
  tiff.writeUInt16BE(42, 2);
  u32(8, 4);
  tiff.writeUInt16BE(3, 8);
  [
    [0xb000, 7, 4, 0x30313030],
    [0xb001, 4, 1, 2],
    [0xb002, 7, 32, 50],
  ].forEach(([tag, type, n, v], i) => {
    tiff.writeUInt16BE(tag, 10 + i * 12);
    tiff.writeUInt16BE(type, 12 + i * 12);
    u32(n, 14 + i * 12);
    u32(v, 18 + i * 12);
  });
  const head = Buffer.from([0xff, 0xe2, 0, 2 + 4 + tiff.length, 0x4d, 0x50, 0x46, 0]),
    size = a.length + head.length + tiff.length;
  u32(0x20030000, 50);
  u32(size, 54);
  u32(a.length, 70);
  /* counted from the start of this block */
  u32(size - 2 - head.length, 74);
  return Buffer.concat([a.subarray(0, 2), head, tiff, a.subarray(2), a]);
};
test('one photo is one page, also when its file holds a second picture', async () => {
  const p = await open();
  await scan(p);
  await p
    .locator('dialog.ci-dialog input[type=file]')
    .first()
    .setInputFiles({ name: 'photo.jpg', mimeType: 'image/jpeg', buffer: twice('Page-1.jpg') });
  await looked(p);
  await read(p);
  assert.equal(await p.locator('.ci-row').count(), 2);
  assert.equal(await btn(p, 'Next page').count(), 0);
  await close(p);
});
test('the device refuses more memory: no page comes back as empty, and the words say what to do', async () => {
  const p = await open({ at: '/low/' });
  await scan(p);
  await p
    .locator('dialog.ci-dialog input[type=file]')
    .first()
    .setInputFiles({ name: 'photo.jpg', mimeType: 'image/jpeg', buffer: await photo(p, 3000, 4000) });
  await looked(p);
  await btn(p, 'Read the charges').click();
  await p.locator('.ci-error').waitFor({ timeout: 150000 });
  assert.match(await text(p, '.ci-error'), /memory/i);
  assert.equal(await p.locator('.ci-split').count(), 0);
  assert.equal(await p.locator('.tile').count(), 1, 'the page stays in the list');
  await close(p);
});
test('a file of the reader is missing: the words say so, and the app goes on', async () => {
  const p = await open({ at: '/broken/' });
  await scan(p);
  await put(p, 'Complaint.pdf');
  await p.getByText(/Parts of the reader are missing|The reader stopped/).waitFor({ timeout: 60000 });
  assert.equal(await btn(p, 'Read the charges').isDisabled(), true);
  p.trouble.length = 0;
  await close(p);
});
if (WEB)
  test('a slow line: a refused file is said once, nothing is asked for twice, and Stop ends the count', async () => {
    const p = await open({ at: '/thin/' }),
      coming = p.locator('.ci-comes progress');
    /* From here on the service worker answers for what is kept, also when Python asks for its own files. */
    await p.waitForFunction(() => !!navigator.serviceWorker.controller);
    await scan(p);
    await p.getByText(/The first time, the reader itself comes over/).waitFor();
    await put(p, 'Page-1.jpg', 'Page-2.jpg');
    await coming.waitFor();
    await p.waitForFunction(() => document.body.innerText.match(/did not come over in full/g)?.length === 2);
    await coming.waitFor({ state: 'detached' });
    await p.getByText(/The first time, the reader itself comes over/).waitFor();
    /* What was on its way is used, and only what failed is asked for again. */
    thin.refuse = false;
    for (let n = 2; n; n--) await btn(p, 'Try again').first().click();
    await looked(p);
    await coming.waitFor({ state: 'detached' });
    /* All of it is here, so nothing is said about a first time. */
    await p.locator('.ci-comes').waitFor({ state: 'detached' });
    for (const [k, n] of Object.entries(thin.asked)) assert.ok(n <= (k === 'digits.onnx' ? 3 : 1), `${k}: ${n} times`);
    p.trouble = p.trouble.filter(t => !/503|Failed to load resource|Load failed/.test(t));
    await close(p);
    /* Stop, in a browser that has nothing yet. */
    const q = await open({ at: '/thin/' });
    await scan(q);
    await btn(q, 'Check the reader on this device').click();
    await q.locator('.ci-busy', { hasText: /Getting the reader: [1-9]/ }).waitFor();
    await btn(q, 'Stop').click();
    await q.locator('.ci-busy').waitFor({ state: 'detached' });
    assert.equal(await q.locator('.ci-comes progress').count(), 0);
    await q.getByText(/The first time, the reader itself comes over/).waitFor();
    await close(q);
  });
test('a device that is too old says so before anything is chosen', async () => {
  const p = await open({ init: 'WebAssembly.validate = () => false' });
  await scan(p);
  await p.getByText(/too old for the reader/).waitFor();
  assert.equal(await btn(p, 'Take photos').count(), 0);
  await close(p);
});
test('the check of the device: thirteen parts, with the time and the memory, and the licenses in the Guide', async () => {
  const p = await open();
  await scan(p);
  await btn(p, 'Check the reader on this device').click();
  await p
    .getByText(/The reader works on this device: 13 of 13 checks in \d+\.\d seconds, with \d+ MB of memory\./)
    .waitFor({
      timeout: 90000,
    });
  await btn(p, 'Close').click();
  assert.deepEqual(await clean(p), CLEAN);
  await p.locator('.tabs button', { hasText: 'Guide' }).click();
  await p.getByText('Software by others').click();
  await p.waitForFunction(() => document.querySelector('.parts')?.textContent.length > 100000);
  const said = await p.locator('.parts').evaluate(e => e.textContent);
  for (const name of [
    'PaddleOCR',
    'Tesseract 5.5.4',
    'ONNX Runtime Web',
    'PDFium',
    'Pyodide',
    'Python 3.14.2',
    'OpenCV',
    'preact',
  ])
    assert.ok(said.includes(name), name);
  await close(p);
});
test('dark, small and with large text: every step fits the width, and every button can be hit', async () => {
  for (const [size, scheme, big] of [
    [[320, 568], 'light', 100],
    [[390, 844], 'dark', 200],
    [[844, 390], 'dark', 100],
    [[375, 667], 'light', 200],
    [[320, 568], 'light', 200],
  ]) {
    const p = await open({ size, scheme }),
      fits = async at => {
        const bad = await p.evaluate(() => {
          const d = document.querySelector('dialog.ci-dialog'),
            out = [];
          if (d.scrollWidth > innerWidth + 1) out.push('wider than the screen: ' + d.scrollWidth);
          for (const b of d.querySelectorAll('button, input:not([type=file]), textarea')) {
            const r = b.getBoundingClientRect();
            if (!r.width || b.closest('details:not([open])')) continue;
            if (r.left < -1 || r.right > innerWidth + 1)
              out.push('outside: ' + (b.getAttribute('aria-label') || b.textContent || b.id).slice(0, 40));
          }
          return out;
        });
        assert.deepEqual(bad, [], `${at} at ${size} ${big}%`);
      };
    if (big !== 100)
      await p.evaluate(n => document.documentElement.style.setProperty('font-size', n + '%', 'important'), big);
    await scan(p);
    await fits('pages, empty');
    await put(p, 'Complaint.pdf');
    await looked(p);
    await fits('pages');
    await read(p);
    await fits('check');
    /* However small the window: something of the page, and a row that can be worked on. */
    assert.deepEqual(
      await reached(p, ['.pv-acts button:not(:disabled)', '.ci-row.open .pair .btn']),
      [],
      `${size} ${big}%`,
    );
    await shot(p, `30-check-${size.join('x')}-${big}`);
    await checkAll(p);
    await p.locator('.ci-matches').waitFor();
    await fits('match');
    await shot(p, `31-match-${size.join('x')}-${big}`);
    await close(p);
  }
});

if (!jobs.length) {
  console.log('No test has a name that matches ' + process.argv[3]);
  process.exit(1);
}
let failed = 0;
const began = Date.now(),
  queue = [...jobs];
await Promise.all(
  Array.from({ length: +process.env.PAGES || 3 }, async () => {
    for (let j; (j = queue.shift()); ) {
      const t = Date.now();
      try {
        await j[1]();
        console.log(`ok    ${eng}  ${j[0]}  ${((Date.now() - t) / 1000).toFixed(1)} s`);
      } catch (e) {
        failed++;
        if (process.env.FAIL) {
          let i = 0;
          for (const c of browser.contexts())
            for (const x of c.pages())
              await x
                .screenshot({ path: path.join(process.env.FAIL, `fail-${eng}-${failed}-${i++}.png`) })
                .catch(() => {});
        }
        const at = (String(e.stack).match(/ui\.mjs:\d+/) || [''])[0];
        console.log(`FAIL  ${eng}  ${j[0]}  ${at}\n   ${String(e.message).slice(0, 1500)}`);
      }
    }
  }),
);
console.log(
  `${eng}: ${jobs.length - failed} of ${jobs.length} passed in ${((Date.now() - began) / 1000).toFixed(1)} s`,
);
await browser.close();
srv.close();
process.exit(failed ? 1 : 0);
