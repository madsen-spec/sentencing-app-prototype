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

async function open({ size = [390, 844], scheme = 'light', motion = 'reduce', init, allow, at = '/' } = {}) {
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
  /* Seen as the window stands, with nothing scrolled for it. */
  inView = (p, s) =>
    p.evaluate(s => {
      const r = document.querySelector(s)?.getBoundingClientRect(),
        on = r && document.elementFromPoint(r.x + r.width / 2, r.y + Math.min(12, r.height / 2));
      return !!on?.closest(s);
    }, s),
  /* On a small phone, on one that lies on its side and as the window was: each answer in a notice has a line of its own, a tap on the end of its words and just under them is a tap on it, and the number of a case is not torn apart. */
  answers = async (p, box) => {
    const was = p.viewportSize();
    for (const size of [{ width: 320, height: 568 }, { width: 812, height: 375 }, was]) {
      await p.setViewportSize(size);
      const all = await p.locator(`${box} > .link`).all();
      assert.ok(all.length > 1, box);
      for (const b of all) {
        await b.scrollIntoViewIfNeeded();
        assert.deepEqual(
          await b.evaluate(e => {
            const words = document.createRange(),
              on = (x, y) => e.contains(document.elementFromPoint(x, y));
            words.selectNodeContents(e);
            const end = [...words.getClientRects()].at(-1);
            return {
              alone: e.getBoundingClientRect().top >= e.previousElementSibling.getBoundingClientRect().bottom,
              end: on(end.right - 1, end.y + end.height / 2),
              under: on(end.x + 3, end.bottom - 1),
            };
          }),
          { alone: true, end: true, under: true },
          `${size.width}: ${await b.innerText()}`,
        );
      }
      assert.deepEqual(
        await p.locator(`${box} .ci-num`).evaluateAll(l =>
          l
            .filter(e => {
              const words = document.createRange();
              words.selectNodeContents(e);
              return new Set([...words.getClientRects()].map(r => Math.round(r.y))).size > 1;
            })
            .map(e => e.textContent),
        ),
        [],
        `${size.width}: a number on two lines`,
      );
    }
  },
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
/* shown: what stands there once the page is drawn. */
const read = async (p, shown = '.pv img, .ci-split img') => {
  await btn(p, 'Read the charges').click();
  await p.locator('.ci-split').waitFor({ timeout: 150000 });
  await p.locator(shown).first().waitFor();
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
    /* One line alone stands chosen and says so. Among several, or where another paper names another offense, none does. */
    const alone = /^The only line/.test(await g.locator('legend').innerText());
    assert.equal(await g.locator('input[type=radio]:checked').count(), alone ? 1 : 0);
    assert.ok(!alone || (await g.locator('input[type=radio]').count()) === 1);
    if (!alone) await g.locator('input[type=radio]').first().check();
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
  assert.match(await text(p, '.ci-title'), /^2 charges, 3 counts$/);
  await shot(p, '06-match');
  await confirm(p);
  await p.locator('.line').first().waitFor();
  await shot(p, '07-case');
  assert.equal(await charges(p), 3);
  assert.deepEqual(await clean(p), CLEAN);
  const screen = await text(p, '.screen');
  /* The two counts of one offense have two names. */
  for (const t of ['Complaint offense 1, count 1 of 2', 'Complaint offense 1, count 2 of 2', 'Complaint offense 2 '])
    assert.equal(screen.split(t).length, 2, t);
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
  assert.match(await text(p, '.ci-title'), /^2 charges, 3 counts$/);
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
  /* Playwright's WebKit without a network also refuses the pictures in memory and the files of the page itself, which no phone does. Since January 2, 2027 the app says so in place of a picture that does not load. */
  await read(p, eng === 'webkit' ? '.pv-none:not([role=status])' : undefined);
  await checkAll(p);
  await match(p);
  await confirm(p);
  assert.equal(await charges(p), 3);
  if (eng === 'webkit') p.trouble = p.trouble.filter(t => !/blob:|\.woff2? *$/.test(t));
  await close(p);
});
test('missing quantity, missing grade, an unknown section, a cut row: nothing is assumed and nothing is added', async () => {
  const p = await open();
  await start(p, 'Trouble.pdf');
  assert.equal(await p.locator('.ci-row').count(), 5);
  await p.locator('.ci-row-head').nth(1).click();
  assert.match(await text(p, '.ci-row.open'), /quantity not known/);
  assert.match(
    await text(p, '.ci-row.open'),
    /To add this charge, enter the quantity and the description\. If you do not want it, skip it\./,
  );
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
  /* One tap, and no question why (since December 28, 2026). Until then a reason was needed. */
  await btn(p, 'Skip it').click();
  assert.match(await text(p, '.ci-row:nth-child(5)'), /Skipped/);
  assert.equal(await p.locator('.ci-side textarea[id$=why], .ci-side input[id$=why]').count(), 0);
  await checkAll(p);
  await p.locator('.ci-matches').waitFor();
  assert.match(await text(p, '.ci-narrow'), /Skipped, and not added to the case: Page 1/);
  assert.match(
    await text(p, '.ci-match:nth-child(4)'),
    /No line has exactly this title, section, subsection and grade\. .*If you skip it, the other charges can still go in/,
  );
  for (const x of await p.locator('.ci-final input[type=checkbox]').all()) if (await x.isEnabled()) await x.check();
  assert.equal(await p.locator('.ci-foot .btn').isDisabled(), true, 'one row without a line stops all of them');
  await shot(p, '25-no-line');
  /* It can be skipped right here, and the last step stays open. */
  await p.locator('.ci-match:nth-child(4)').getByRole('button', { name: /^Skip/ }).click();
  await p.waitForFunction(() => document.querySelectorAll('.ci-match').length === 3);
  await close(p);
});
/* Until December 28, 2026, such a document was refused at the very end. Now a charge that is there twice is offered once. */
test('a page twice in a PDF: its charges are listed once and can be added', async () => {
  const p = await open();
  await start(p, 'Twice.pdf');
  const n = await p.locator('.ci-row').count();
  await checkAll(p);
  await match(p);
  assert.equal(await p.locator('.ci-match').count(), n);
  await confirm(p);
  assert.ok((await charges(p)) >= n);
  await close(p);
});
/* Until December 28, 2026, a docket sheet was read and then refused. */
test('a docket sheet alone: each line is one count, and it says where it came from', async () => {
  const p = await open();
  await start(p, 'Packet-docket-alone.pdf'); // its offense dates are of 2026: the older made-up docket is from before this app's guidelines
  const n = await p.locator('.ci-row').count();
  assert.equal(n, 6);
  await checkAll(p);
  await match(p);
  assert.match(await text(p, '.ci-title'), new RegExp(`^${n} charges?, ${n} counts?$`));
  await confirm(p);
  assert.equal(await charges(p), n);
  await p.locator('.line .line-main').first().click();
  await p.getByText(/Added from page 1 of a scanned docket sheet/).waitFor();
  await close(p);
});
/* Since December 28, 2026, a charge that a complaint, a hearing notice and a docket sheet print is listed once. */
for (const f of ['Packet.pdf', 'Packet-scanned.pdf'])
  test(`${f}: a complaint, a hearing notice and a docket sheet give each charge once`, async () => {
    const p = await open(),
      seen = [];
    let rest = 0;
    await start(p, f);
    assert.match(
      await text(p, '.ci-papers'),
      /page 4 \(hearing notice\) and page 5 \(docket sheet\)\. The same charge is listed only once/,
    );
    /* The notice stands over the list, and it is what the window opens with. */
    assert.equal(await inView(p, '.ci-papers'), true, 'the notice is seen first');
    await shot(p, '40-packet');
    assert.match(await text(p, '.ci-foot'), /^5 charges, 6 counts/);
    assert.match(
      await text(p, '.ci-row.open'),
      /Printed more than once, listed once The same on page 4 \(hearing notice\) and page 5 \(docket sheet\)/,
    );
    /* Every tap that a person needs, with nothing skipped. */
    for (let i = 0; i < 40 && !(await btn(p, 'Go on to the charges').isVisible()); i++) {
      const row = btn(p, 'Matches the page').first();
      if (await row.isVisible()) {
        seen.push(await text(p, '.ci-row.open .ci-row-text b'));
        await row.click();
      } else if (await btn(p, 'I looked at it').first().isVisible()) await btn(p, 'I looked at it').first().click();
      else if (!rest && / pages left\. /.test(await text(p, '.ci-foot'))) {
        rest = await p.locator('.ci-pages button:not(.done)').count();
        assert.match(await text(p, '.ci-side'), /5 charges on this page are already in your list/);
        assert.equal(
          (await text(p, '.ci-foot .foot:last-of-type')).replace(/^\d+/, 'N'),
          /* What stands below the charges is read only where the page is no picture. */
          `N pages left. Look for a missed charge${f === 'Packet.pdf' ? '' : ' or outcome'}.`,
        );
        /* No button confirms a page that was not opened. */
        assert.equal(await btn(p, /^I checked pages/).count(), 0);
        await p.locator('.ci-same summary').click();
        /* Each button says which charge it is for. */
        assert.equal(await btn(p, /^List it as another charge: /).count(), 5);
        assert.equal(await btn(p, 'List it as another charge: Simple Assault, line 2').count(), 1);
        await shot(p, '41-packet-docket');
      } else await btn(p, /^I checked all of page/).click();
    }
    assert.ok(rest > 1, 'the last pages have nothing to decide');
    assert.equal(seen.length, 5, 'five charges are asked about, not fourteen: ' + seen.join('; '));
    await btn(p, 'Go on to the charges').click();
    await p.locator('.ci-matches').waitFor();
    assert.match(await text(p, '.ci-title'), /^5 charges, 6 counts$/);
    /* The complaint prints no day. The docket sheet does, and a person takes it over. */
    await btn(p, /^Use the days from the docket sheet for 4 charges$/).click();
    for (const g of await p.locator('.ci-match').all()) {
      assert.equal(await g.locator('input[type=date]').inputValue(), '2026-07-15');
      assert.equal(await g.locator('.ci-tick input').isChecked(), false);
      await g.locator('input[type=radio]').first().check();
      await g.locator('.ci-tick input').check();
    }
    await shot(p, '42-packet-match');
    await confirm(p);
    assert.equal(await charges(p), 6);
    assert.deepEqual(await clean(p), CLEAN);
    await close(p);
  });
test('a charge that somebody struck through is no row of the reader: the line is shown, and the page waits until a person looked at it', async () => {
  const p = await open();
  await start(p, 'Struck-line.pdf');
  assert.match(await text(p, '.ci-foot'), /^1 charge, 2 counts/);
  assert.match(
    await text(p, '.ci-area'),
    /^Look here Something is drawn or written by hand at this line of the list\. Compare it with the charges above\. If one that you want is missing, add it below\. 2 2706 \(a\)\(1\) 18 1 M1 I looked at it$/,
  );
  await btn(p, 'Matches the page').first().click();
  assert.equal(await btn(p, /^I checked all of page/).isEnabled(), false, 'not before the line was looked at');
  await btn(p, 'I looked at it').click();
  assert.equal(await btn(p, /^I checked all of page/).isEnabled(), true);
  await shot(p, '45-struck');
  await btn(p, 'Looked at').click();
  assert.equal(await btn(p, /^I checked all of page/).isEnabled(), false, 'taken back');
  await btn(p, 'I looked at it').click();
  await checkAll(p);
  await match(p);
  await confirm(p);
  assert.equal(await charges(p), 2);
  assert.deepEqual(await clean(p), CLEAN);
  await close(p);
});
test('on the picture of the page a frame stands around its line and never runs through the words', async () => {
  const p = await open();
  await start(p, 'Several-lines.pdf');
  await p.locator('.pv-mark').first().waitFor();
  const inner = await p.locator('.pv-mark').evaluateAll(l =>
    l.map(e => {
      const page = e.offsetParent.getBoundingClientRect(),
        r = e.getBoundingClientRect(),
        line = parseFloat(getComputedStyle(e).borderTopWidth),
        top = page.top + (parseFloat(e.style.top) / 100) * page.height,
        low = top + (parseFloat(e.style.height) / 100) * page.height;
      return [r.top + line <= top + 0.5, r.bottom - line >= low - 0.5];
    }),
  );
  assert.ok(inner.length > 1, 'more than the frame of the charge that is open');
  assert.deepEqual(
    inner.filter(x => !x[0] || !x[1]),
    [],
  );
  await close(p);
});
/* Every window in which a button once lay on a line, and the phone on its side. The lines of a docket sheet are low, and those of a complaint hold what the person is said to have done. */
for (const [file, kind] of [
  ['Packet-docket-alone.pdf', 'low'],
  ['Packet.pdf', 'tall'],
])
  test(`the picture of the page: no button lies on the line that is being checked, ${kind} lines, on eight windows`, async () => {
    const p = await open({ size: [320, 568] });
    let at = '';
    const state = whole =>
        p.evaluate(whole => {
          const box = s => document.querySelector(s).getBoundingClientRect(),
            [line, room, all] = ['.pv-main', '.pv-room', '.pv'].map(box);
          return [
            [...document.querySelectorAll('.pv-acts button')]
              .filter(b => {
                const r = b.getBoundingClientRect();
                return r.right > line.left && r.left < line.right && r.bottom > line.top && r.top < line.bottom;
              })
              .map(b => b.getAttribute('aria-label')),
            !whole || (line.top >= room.top && line.bottom <= room.bottom),
            /* Nothing of the height is given up for the buttons. */
            Math.abs(room.height - all.height) < 3,
          ];
        }, whole),
      /* On a slow computer the view needs a moment to come to rest. */
      look = async (what, whole = true) => {
        const right = [[], true, true];
        let now;
        for (let i = 0; i < 20 && JSON.stringify(now) !== JSON.stringify(right); i++) {
          await p.waitForTimeout(150);
          now = await state(whole);
        }
        assert.deepEqual(now, right, `${at}, ${what}`);
      },
      rows = p.locator('.ci-row-head');
    await start(p, file);
    for (const [width, height] of [
      [320, 568],
      [320, 714],
      [360, 740],
      [375, 812],
      [390, 844],
      [393, 852],
      [844, 390],
      [568, 320],
    ]) {
      at = `${width} by ${height}`;
      await p.setViewportSize({ width, height });
      for (let i = 0; i < (await rows.count()); i++) {
        if ((await rows.nth(i).getAttribute('aria-expanded')) !== 'true') await rows.nth(i).click();
        await look(`row ${i + 1}`);
      }
      /* On its side the line can be longer than the view. */
      for (let i = 1; i < 5; i++) {
        await btn(p, 'Turn this view').click();
        await look(`turned ${i}`, i % 2 === 0);
      }
      if (kind === 'low')
        for (const i of [1, 2]) {
          await btn(p, 'Larger').click();
          await look('larger ' + i);
        }
      await p.setViewportSize({ width: height, height: width });
      await look('the phone turned');
      await p.setViewportSize({ width, height });
      await look('and turned back');
      while (await btn(p, 'Smaller').isEnabled()) await btn(p, 'Smaller').click();
      await rows.first().click();
      await look('another row');
    }
    await close(p);
  });
test('the picture of the page on a phone on its side: buttons that make way for a line stay clear of the camera', async () => {
  const p = await open({ size: [844, 390] }),
    CAMERA = 47;
  await p.evaluate(n => document.documentElement.style.setProperty('--safe-area-inset-left', n + 'px'), CAMERA);
  await start(p, 'Packet-docket-alone.pdf');
  let moved = 0;
  for (let i = 0; i < 4; i++) {
    await btn(p, 'Turn this view').click();
    await p.waitForTimeout(300);
    const at = await p
      .locator('.pv-acts button')
      .evaluateAll(l => l.map(b => Math.round(b.getBoundingClientRect().left)));
    assert.ok(Math.min(...at) >= CAMERA, `${at}`);
    moved += at[0] < 100;
  }
  assert.ok(moved > 0, 'a button went to the left side');
  await close(p);
});
test('what somebody wrote beside a charge has to be looked at, and a charge that the docket sheet calls withdrawn needs an answer', async () => {
  const p = await open();
  await start(p, 'Packet-ended.pdf');
  assert.match(await text(p, '.ci-foot'), /^2 charges, 3 counts/);
  /* The writing beside the grade of the first charge. The page waits for it. */
  assert.match(
    await text(p, '.ci-area'),
    /^Look here Something is drawn or written by hand at this charge\. Only the print was read: Simple Assault, .*M2/,
  );
  await btn(p, 'Matches the page').first().click();
  await btn(p, 'Matches the page').first().click();
  assert.equal(await btn(p, /^I checked all of page/).isEnabled(), false);
  await btn(p, 'Show it').click();
  await shot(p, '43-pen');
  await btn(p, 'I looked at it').click();
  await checkAll(p);
  await p.locator('.ci-matches').waitFor();
  /* Terroristic Threats: page 3 calls it withdrawn. */
  const one = p.locator('.ci-match').nth(1),
    tick = one.locator('.ci-tick input');
  assert.match(
    (await one.innerText()).replace(/\s+/g, ' '),
    /The docket sheet, page 3, says “Withdrawn” for this charge\. If this charge is no longer open, skip it\./,
  );
  assert.equal(await p.getByText(/If this charge is no longer open/).count(), 1, 'the other charge goes on to trial');
  await btn(p, /^Use the days? from the docket sheet/).click();
  for (const g of await p.locator('.ci-match').all()) await g.locator('input[type=radio]').first().check();
  await p.locator('.ci-match').first().locator('.ci-tick input').check();
  assert.equal(await tick.isEnabled(), false);
  await shot(p, '44-withdrawn');
  await btn(p, 'It is still open').click();
  await tick.check();
  /* Taking it back takes the tick back as well. */
  await btn(p, 'Take that back').click();
  assert.deepEqual([await tick.isChecked(), await tick.isEnabled()], [false, false]);
  await one.getByRole('button', { name: /^Skip/ }).click();
  await p.waitForFunction(() => document.querySelectorAll('.ci-match').length === 1);
  await confirm(p);
  assert.equal(await charges(p), 2, 'two counts of the charge that is left');
  assert.deepEqual(await clean(p), CLEAN);
  await close(p);
});
test('a charge that the docket sheet calls withdrawn and a person calls open: its page says both with the day, also after a reload and in the offer', async () => {
  const p = await open(),
    today = await p.evaluate(() =>
      new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
    ),
    says = `Docket sheet, page 3: “Withdrawn.” You answered on ${today}, that this charge is still open.`,
    line = p.locator('.from-paper.contrary');
  await start(p, 'Packet-ended.pdf');
  await checkAll(p);
  await p.locator('.ci-matches').waitFor();
  const one = p.locator('.ci-match').nth(1);
  assert.match(flat(await one.innerText()), /^Page \d.*says “Withdrawn” for this charge/);
  await btn(p, 'It is still open').click();
  /* Back and forth without a change: the answer holds. */
  await btn(p, 'Back to the check').click();
  await btn(p, 'Go on to the charges').click();
  await p.locator('.ci-matches').waitFor();
  assert.match(flat(await one.innerText()), /You said that this charge is still open/);
  await match(p);
  await confirm(p);
  /* Three counts: two of the first charge, and the one that was answered for. */
  assert.equal(await charges(p), 3);
  await p.locator('.line .line-main').nth(0).click();
  await p.locator('.from-paper').waitFor();
  assert.equal(await line.count(), 0, 'the other charge goes on to trial');
  await p.locator('.back').click();
  await p.locator('.line .line-main').nth(2).click();
  await line.waitFor();
  assert.equal(flat(await line.innerText()), says);
  await line.scrollIntoViewIfNeeded();
  await shot(p, '45-still-open');
  await p.waitForTimeout(600);
  await p.reload();
  await line.waitFor();
  assert.equal(flat(await line.innerText()), says);
  await p.locator('.back').click();
  await p.getByRole('button', { name: /^Compare with an offer/ }).click();
  await p.locator('.line .line-main').nth(2).click();
  await line.waitFor();
  assert.equal(flat(await line.innerText()), says);
  await close(p);
});
test('a charge that its own page calls withdrawn and a person adds as an open one: its page says so as well', async () => {
  const p = await open();
  await start(p, 'Packet-ended.pdf');
  await checkAll(p);
  await p.locator('.ci-matches').waitFor();
  /* The line of the docket sheet on page 3 becomes a charge of its own. */
  await btn(p, 'Back to the check').click();
  await p.locator('.ci-pages button').nth(2).click();
  await p.locator('.ci-same summary').click();
  await btn(p, /^List it as another charge: Terroristic Threats/).click();
  assert.match(await text(p, '.ci-row.open'), /The page says how this charge ended: “Withdrawn\.”/);
  await btn(p, 'Add it as an open charge').click();
  await btn(p, 'Matches the page').click();
  await btn(p, /^I checked all of page 3/).click();
  await btn(p, 'Go on to the charges').click();
  await p.locator('.ci-matches').waitFor();
  await match(p);
  await confirm(p);
  assert.equal(await charges(p), 4);
  await p.locator('.line .line-main').nth(3).click();
  assert.match(await text(p, '.from-paper'), /^Added from page 3 of a scanned docket sheet/);
  assert.match(
    await text(p, '.from-paper.contrary'),
    /^Docket sheet, page 3: “Withdrawn\.” You answered on [A-Z][a-z]+ \d+, \d{4}, that this charge is still open\.$/,
  );
  await close(p);
});
test('charges that ended below the count, in a sentence, at the foot of a page and in the list of a docket sheet: each is asked where it stands', async () => {
  const p = await open(),
    row = p.locator('.ci-row.open'),
    says = async () => flat(await row.innerText()),
    done = btn(p, /^I checked all of page/);
  await start(p, '../Packet-outcomes.pdf');
  /* Page 1: a sentence of the amended information names the first count, and the line below the last one says that it ended. */
  await p.getByText('What a page says about this count').waitFor();
  assert.match(
    await says(),
    /Page 2 says: “The Commonwealth withdraws Count 1, Terroristic Threats\.” If the charge is no longer open, skip it\. Page 2 also prints: “Amended Criminal Information\.”/,
  );
  await shot(p, '46-sentence');
  await btn(p, 'Matches the page').click();
  assert.match(await says(), /ended: “Charge withdrawn by the Commonwealth\.” Skip it, or add it as an open charge\./);
  await row.getByRole('button', { name: 'Skip it' }).last().click();
  await done.click();
  /* Page 3 has the next charge: the list of outcomes, in words that the app does not know, on a sheet that takes itself back. */
  await p.getByText('VOID. Disregard this result sheet').waitFor();
  assert.match(
    await says(),
    /ended: “Remanded to Lower Court\.” Skip it, or add it as an open charge\. Page 3 also prints: “VOID\. Disregard this result sheet\.”/,
  );
  await shot(p, '48-void');
  await btn(p, 'Add it as an open charge').click();
  await btn(p, 'Matches the page').click();
  await done.click();
  /* Page 2: a line that names no count. The page waits until somebody looked there. */
  await p.getByText('It is not clear for which charge').waitFor();
  assert.match(
    await text(p, '.ci-area'),
    /^Look here The page prints “All other counts are dismissed” here\. It is not clear for which charge\. If a charge is no longer open, skip it\./,
  );
  assert.equal(await done.isEnabled(), false);
  await btn(p, 'Show it').click();
  await shot(p, '47-foot');
  await btn(p, 'I looked at it').click();
  await done.click();
  await btn(p, 'Go on to the charges').click();
  await p.locator('.ci-matches').waitFor();
  /* The last step waits for the count that the sentence names, and for no other. */
  const one = p.locator('.ci-match').first();
  assert.equal(await p.getByText(/If this charge is no longer open/).count(), 1);
  assert.match(
    flat(await one.innerText()),
    /The list of charges, page 2, says “The Commonwealth withdraws Count 1, Terroristic Threats\.” If this charge is no longer open, skip it\. Page 2 also prints/,
  );
  await shot(p, '49-sentence-match');
  await btn(p, 'It is still open').click();
  await match(p);
  await confirm(p);
  assert.equal(await charges(p), 2);
  await p.locator('.line .line-main').first().click();
  assert.match(
    flat(await p.locator('.from-paper.contrary').innerText()),
    /^List of charges, page 2: “The Commonwealth withdraws Count 1\.” You answered on .*, that this charge is still open\.$/,
  );
  await close(p);
});
test('a page that is a picture says once that what stands below its charges was not read, and that asks for no tap', async () => {
  const NOT =
      /On this page only the lines of the charges were read\. What stands below them, such as “Withdrawn,” was not/,
    p = await open();
  await start(p, 'Scanned.pdf');
  for (let i = 0; i < 2; i++) await btn(p, 'Matches the page').first().click();
  /* Below the charges, where it takes no room from the page. The button that finishes the page is all that it takes. */
  assert.match(await text(p, '.ci-side'), NOT);
  assert.equal(await p.getByText(NOT).count(), 1);
  await shot(p, '50-picture');
  assert.equal(await btn(p, /^I checked all of page 1/).isEnabled(), true);
  await btn(p, /^I checked all of page 1/).click();
  await p.getByText('No charge was found on this page').waitFor();
  assert.equal(await p.getByText(NOT).count(), 0);
  await close(p);
});
test('a scanned packet in a small window: the sentence about what was not read leaves the page in view, and every button in reach', async () => {
  const SAYS = 'On this page only the lines of the charges were read.',
    SMALL = [320, 568],
    ASIDE = [812, 375],
    p = await open({ size: SMALL }),
    turn = async ([width, height]) => {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(300);
    },
    /* The height that the page has beside or above its charges. */
    least = async (px, size) => {
      const [page, foot] = await Promise.all(['.pv', '.ci-foot'].map(q => p.locator(q).boundingBox()));
      assert.ok(page.height >= px, `${size}: the page has ${page.height} px, and the part below it ${foot.height}`);
    },
    /* The sentence is seen as the list stands, with nothing scrolled for it. */
    seen = async size => {
      const said = await p.getByText(SAYS).boundingBox(),
        list = await p.locator('.ci-side').boundingBox();
      assert.ok(said.y >= list.y && said.y + said.height <= list.y + list.height, `${size}: the sentence is in view`);
      await least(130, size);
      await shot(p, `51-scan-${size.join('x')}`);
    };
  await start(p, 'Packet-scanned.pdf');
  /* Every charge of a page is checked: once on a small phone, and once on a phone on its side. */
  for (const [n, size] of [SMALL, ASIDE].entries()) {
    await turn(size);
    while (await btn(p, 'Matches the page').first().isVisible()) await btn(p, 'Matches the page').first().click();
    await seen(size);
    await btn(p, `I checked all of page ${n + 1}`).click();
  }
  /* Page after page, until nothing waits on those that are left. */
  for (let i = 0; i < 40 && !/ pages left\. /.test(await text(p, '.ci-foot')); i++) {
    const row = btn(p, 'Matches the page').first(),
      area = btn(p, 'I looked at it').first(),
      next = btn(p, /^Go to page/);
    if (await row.isVisible()) await row.click();
    else if (await area.isVisible()) await area.click();
    else if (await next.isVisible()) await next.click();
    else await btn(p, /^I checked all of page/).click();
  }
  assert.equal(await p.getByText(SAYS).count(), 1, 'said once');
  for (const size of [ASIDE, SMALL]) {
    await turn(size);
    await least(80, size);
    await shot(p, `52-scan-rest-${size.join('x')}`);
    for (const b of await p.locator('.ci-foot button').all())
      assert.ok(
        await b.evaluate(e => {
          const r = e.getBoundingClientRect();
          return r.bottom <= innerHeight && e.contains(document.elementFromPoint(r.x + r.width / 2, r.bottom - 4));
        }),
        `${size}: ${await b.innerText()}`,
      );
  }
  await close(p);
});
test('pages without a charge: each is confirmed once it was opened, with the button in the same place, and a double tap confirms one', async () => {
  const { jsPDF } = await import('jspdf'),
    d = new jsPDF(),
    PAGES = 9;
  for (let n = 1; n <= PAGES; n++) {
    if (n > 1) d.addPage();
    d.text(`Made-up letter, sheet ${n}. It lists no charge.`, 20, 30);
  }
  const p = await open({ size: [320, 568], motion: 'no-preference' }),
    main = btn(p, /^I checked all of page/),
    checked = () => p.locator('.ci-pages .done').count(),
    label = n =>
      p
        .locator('.ci-pages button')
        .nth(n - 1)
        .getAttribute('aria-label'),
    onPage = n => p.locator('.ci-side h3', { hasText: `Page ${n} of ${PAGES}` }).waitFor();
  await scan(p);
  await p
    .locator('dialog.ci-dialog input[type=file]')
    .nth(1)
    .setInputFiles({ name: 'Letters.pdf', mimeType: 'application/pdf', buffer: Buffer.from(d.output('arraybuffer')) });
  await looked(p);
  await read(p);
  await onPage(1);
  assert.equal(await text(p, '.ci-foot .foot'), '9 pages left. Look for a missed charge.');
  await p.waitForFunction(() => document.querySelector('.ci-foot .btn:not(:disabled)'));
  assert.deepEqual([await label(1), await label(2)], ['Page 1, opened', 'Page 2, not opened']);
  const at = await main.boundingBox();
  await main.dblclick();
  await onPage(2);
  await p.waitForTimeout(700);
  assert.equal(await checked(), 1, 'the second tap confirms nothing');
  for (let n = 2; n < 5; n++) {
    await onPage(n);
    assert.deepEqual(await main.boundingBox(), at, 'the button stays under the thumb');
    await main.click();
  }
  await onPage(5);
  assert.equal(await checked(), 4);
  /* Pages 7 and 8 are opened by their numbers. Together they and page 5 can be confirmed, and page 6 and page 9 cannot. */
  await p.waitForFunction(() => document.querySelector('.ci-foot .btn:not(:disabled)'));
  for (const n of [7, 8]) {
    await p
      .locator('.ci-pages button')
      .nth(n - 1)
      .click();
    await onPage(n);
    await p.waitForFunction(() => document.querySelector('.ci-foot .btn.full:not(.quiet):not(:disabled)'));
    assert.equal(await label(n), `Page ${n}, opened`);
  }
  const both = btn(p, 'I checked pages 5, 7 and 8, which I opened');
  assert.deepEqual(await main.boundingBox(), at);
  assert.ok((await both.boundingBox()).height >= 44);
  await both.click();
  await onPage(6);
  assert.deepEqual(
    [await checked(), await label(6), await label(7), await label(9)],
    [7, 'Page 6, opened', 'Page 7, checked', 'Page 9, not opened'],
  );
  await main.click();
  await onPage(9);
  assert.equal(await text(p, '.ci-foot .foot'), 'Last page. Look for a missed charge.');
  await close(p);
});
test('another word written over a printed outcome: the page asks which is right, and one tap answers it', async () => {
  const p = await open(),
    row = p.locator('.ci-row.open'),
    ASKS = 'This page was read as “Withdrawn.” You wrote “Pending.”',
    wait = words => row.getByText(words).waitFor(),
    write = async word => {
      await p.locator('#p3-r3-disposition').fill(word);
      await p.locator('#p3-r3-disposition').blur();
    };
  await start(p, 'Packet-ended.pdf');
  await p.locator('.ci-pages button').nth(2).click();
  await p.locator('.ci-same summary').click();
  await btn(p, /^List it as another charge: Terroristic Threats/).click();
  await row.getByText('The page says how this charge ended: “Withdrawn.”').waitFor();
  await write('Pending');
  await wait(ASKS);
  await row.getByText(ASKS).scrollIntoViewIfNeeded();
  await shot(p, '46-written-over');
  await answers(p, '.ci-row.open .notice.stop');
  /* Misread: the person's word stays, and nothing more is asked. */
  await btn(p, 'It was misread').click();
  await wait('You said that “Withdrawn” was misread.');
  assert.equal(await p.inputValue('#p3-r3-disposition'), 'Pending');
  assert.equal(await row.getByText('This page was read as').count(), 0);
  /* Another word is another answer. */
  await write('Held for Court');
  await wait('This page was read as “Withdrawn.” You wrote “Held for Court.”');
  await btn(p, 'It is still open').click();
  await wait('You said that this charge is still open.');
  assert.equal(await p.inputValue('#p3-r3-disposition'), '');
  assert.equal(await row.locator('.notice').count(), 0, 'nothing more is said about that word');
  await btn(p, 'Matches the page').click();
  await p.locator('.ci-pages button').first().click();
  await checkAll(p);
  await p.locator('.ci-matches').waitFor();
  await match(p);
  await confirm(p);
  assert.equal(await charges(p), 4);
  await p.locator('.line .line-main').nth(3).click();
  assert.match(
    await text(p, '.from-paper.contrary'),
    /^Docket sheet, page 3: “Withdrawn\.” You answered on [A-Z][a-z]+ \d+, \d{4}, that this charge is still open\.$/,
  );
  await close(p);
});
test('another outcome written behind the words of a charge: one notice asks about it, and after the answer none is left', async () => {
  const p = await open(),
    row = p.locator('.ci-row.open'),
    says = async () => (await row.locator('p.notice.stop, .notice.stop p').allInnerTexts()).map(flat);
  await start(p, 'Packet-ended.pdf');
  await p.locator('.ci-pages button').nth(2).click();
  await p.locator('.ci-same summary').click();
  await btn(p, /^List it as another charge: Terroristic Threats/).click();
  await p.locator('#p3-r3-disposition').fill('');
  await p.locator('#p3-r3-description').fill('Terroristic Threats Pending');
  assert.deepEqual(await says(), ['This page was read as “Withdrawn.” You wrote “Pending.”']);
  await btn(p, 'It was misread').click();
  await row.getByText('You said that “Withdrawn” was misread.').waitFor();
  assert.deepEqual(await says(), []);
  /* What was read comes back with its question. */
  await btn(p, 'Put back what was read').click();
  await row.getByText('The page says how this charge ended: “Withdrawn.”').waitFor();
  await close(p);
});
test('one of two counts is withdrawn: the last step names the count, takes only the open one or both, and each keeps its own line', async () => {
  const p = await open(),
    one = p.locator('.ci-match').first(),
    SAYS =
      'The docket sheet, page 3, says “Withdrawn” for 1 of these 2 counts (line 2) and “Held for Court” for the other (line 1).',
    says = async () => {
      const at = one.locator('.notice.stop');
      return [flat(await at.locator('p').innerText()), ...(await at.locator('button').allInnerTexts()).map(flat)];
    };
  await start(p, '../Packet-one-of-two.pdf');
  await checkAll(p);
  await p.locator('.ci-matches').waitFor();
  assert.match(await text(p, '.ci-title'), /^2 charges, 3 counts$/);
  assert.deepEqual(await says(), [SAYS, 'Take only the open count', 'Both are still open', 'Skip this charge']);
  await shot(p, '47-one-of-two');
  await answers(p, '.ci-match .notice.stop');
  await btn(p, 'Take only the open count').click();
  assert.deepEqual(await says(), [SAYS + ' Only the open count goes into the case.', 'Take that back']);
  assert.match(await text(p, '.ci-title'), /^2 charges, 2 counts$/);
  assert.match(await text(p, '.ci-in'), /Skipped, and not added to the case: Page 1, Simple Assault, 1 of 2 counts/);
  await shot(p, '48-only-the-open-count');
  await btn(p, 'Take that back').click();
  assert.match(await text(p, '.ci-title'), /^2 charges, 3 counts$/);
  await btn(p, 'Both are still open').click();
  assert.deepEqual(await says(), [SAYS + ' You said that both are still open.', 'Take that back']);
  await match(p);
  await confirm(p);
  assert.equal(await charges(p), 3);
  for (const [i, n] of [0, 1, 0].entries()) {
    await p.locator('.line .line-main').nth(i).click();
    await p.locator('.from-paper').first().waitFor();
    assert.equal(await p.locator('.from-paper.contrary').count(), n, 'charge ' + (i + 1));
    await p.locator('.back').click();
  }
  await close(p);
});
test('one of two counts is withdrawn: only the open one goes into the case, and one tap leaves the whole charge out', async () => {
  const p = await open();
  await start(p, '../Packet-one-of-two.pdf');
  await checkAll(p);
  await p.locator('.ci-matches').waitFor();
  await btn(p, 'Take only the open count').click();
  await match(p);
  await confirm(p);
  assert.equal(await charges(p), 2);
  await p.locator('.line .line-main').first().click();
  await p.locator('.from-paper').first().waitFor();
  assert.equal(await p.locator('.from-paper.contrary').count(), 0);
  await close(p);
  const q = await open();
  await start(q, '../Packet-one-of-two.pdf');
  await checkAll(q);
  await q.locator('.ci-matches').waitFor();
  await q.locator('.ci-match .notice.stop').getByRole('button', { name: 'Skip this charge' }).click();
  await q.waitForFunction(() => document.querySelectorAll('.ci-match').length === 1);
  assert.match(await text(q, '.ci-title'), /^1 charge, 1 count$/);
  await close(q);
});
test('the last step names what each charge still needs, and one tap goes to the very field, also with motion and large text', async () => {
  const p = await open({ size: [320, 568], motion: 'no-preference' });
  await start(p, 'Packet.pdf');
  await checkAll(p);
  await p.locator('.ci-matches').waitFor();
  const foot = () => text(p, '.ci-foot .foot'),
    names = () => p.locator('.ci-lacks .link').count(),
    /* The focus stands in the field, and all of it is seen. */
    at = async id => {
      await p.waitForFunction(id => document.activeElement?.id === id, id);
      await p.waitForFunction(id => {
        const r = document.getElementById(id).getBoundingClientRect(),
          f = document.querySelector('.ci-foot').getBoundingClientRect();
        return r.top >= 0 && r.bottom <= Math.max(f.top, innerHeight / 2) && r.height > 0;
      }, id);
    },
    next = () => p.locator('.ci-foot .foot .link').click();
  for (const large of [false, true]) {
    if (large) await p.evaluate(() => document.documentElement.style.setProperty('font-size', '200%', 'important'));
    assert.equal(await foot(), '5 charges to finish. Show the next');
    assert.equal(await names(), 5);
    for (const b of await p.locator('.ci-lacks .link, .ci-foot .foot .link').all()) {
      const r = await b.boundingBox();
      assert.ok(r.height >= 44 && r.width >= 44, await b.innerText());
      assert.ok(r.x >= 0 && r.x + r.width <= 320);
    }
    await next();
    await at('day-0');
    await btn(p, 'Offense 3: enter the day').click();
    await at('day-2');
  }
  await p.evaluate(() => document.documentElement.style.removeProperty('font-size'));
  await btn(p, /^Use the days/).click();
  await btn(p, 'Offense 6: compare it with the page').waitFor();
  const boxes = p.locator('.ci-match .ci-tick input');
  for (let i = 0; i < 5; i++) {
    await next();
    await at('box-' + i);
    await p.keyboard.press('Space');
    if (i === 3) assert.equal(await foot(), 'The charge is not compared with the page yet. Show it');
    assert.equal(await boxes.nth(i).isChecked(), true);
  }
  assert.equal(await names(), 0);
  assert.equal(await foot(), 'Two boxes are left to tick. Show them');
  await next();
  await p.waitForFunction(() => document.activeElement?.matches('.ci-final .ci-tick:first-of-type input'));
  await p.keyboard.press('Space');
  assert.equal(await foot(), 'One box is left to tick. Show it');
  await next();
  await p.waitForFunction(() => document.activeElement?.matches('.ci-final input:not(:checked)'));
  await p.keyboard.press('Space');
  /* Nothing more is seen there, and a screen reader hears that the way is free. */
  assert.equal(await p.locator('.ci-foot .foot').count(), 0);
  assert.equal(await text(p, '.ci-foot .sr[role=status]'), 'Ready to add 6 counts.');
  await p.locator('.ci-foot .btn').click();
  await p.locator('dialog.ci-dialog').waitFor({ state: 'detached' });
  await close(p);
});
/* The ring that stands around a part of the last step after a tap. */
const ringed = (p, s) => p.locator(s).evaluate(e => getComputedStyle(e).outlineStyle === 'solid');
test('in very large type the box that a link leads to is seen, and a ring marks its entry until the focus leaves', async () => {
  const p = await open({ size: [320, 568] });
  await p.evaluate(() => document.documentElement.style.setProperty('font-size', '200%', 'important'));
  await start(p, 'Packet.pdf');
  await checkAll(p);
  const days = btn(p, /^Use the days/);
  /* On two lines its words stand in the middle, as on every other button. */
  assert.equal(await days.evaluate(e => getComputedStyle(e).textAlign), 'center');
  await days.click();
  for (let i = 0; i < 5; i++) {
    await p.locator('.ci-foot .foot .link').tap();
    await p.waitForFunction(id => document.activeElement?.id === id, 'box-' + i);
    assert.ok(await inView(p, '#box-' + i), `box ${i + 1} is the topmost thing in its place`);
    assert.ok(await ringed(p, `.ci-tick:has(#box-${i})`), 'the whole entry is marked');
    await p.locator('#box-' + i).tap();
    await p.evaluate(() => document.activeElement.blur());
    assert.ok(!(await ringed(p, `.ci-tick:has(#box-${i})`)), 'the mark goes with the focus');
  }
  await close(p);
});
test('a charge skipped by mistake in the last step: a line stands in its place, and one tap brings it back as it was', async () => {
  const p = await open({ size: [320, 568] }),
    state = () =>
      p
        .locator('.ci-match')
        .evaluateAll(l =>
          l.map(e => [
            e.querySelector('h3').textContent,
            e.querySelector('input[type=radio]:checked')?.parentElement.textContent,
            e.querySelector('input[type=date]').value,
            e.querySelector('.ci-tick input').checked,
          ]),
        ),
    line = p.locator('.ci-away');
  await start(p, 'Packet.pdf');
  await checkAll(p);
  await btn(p, /^Use the days/).click();
  for (const b of await p.locator('.ci-match .ci-tick input').all()) await b.check();
  const before = await state();
  assert.equal(before.length, 5);
  const third = p.locator('.ci-match').nth(2);
  await third.getByRole('button', { name: /^Skip/ }).click();
  await line.waitFor();
  /* It is seen where the tap was, between the second and the fourth charge. */
  await p.waitForFunction(() => document.activeElement?.closest('#match-2'));
  assert.ok(await inView(p, '.ci-away'));
  assert.equal(
    await line.evaluate(e => e.previousElementSibling.id + ' ' + e.nextElementSibling.id),
    'match-1 match-2',
  );
  assert.match(await text(p, '.ci-away'), /^Skipped: .+, page \d Take it in again$/);
  await shot(p, '50-skipped-line');
  const again = btn(p, /^Take it in again: /);
  assert.equal(await again.count(), 2, 'there and in the list at the top');
  /* The list at the top works too. */
  await again.nth(0).click();
  await line.waitFor({ state: 'detached' });
  await p.waitForFunction(() => document.activeElement?.closest('#match-2'));
  assert.deepEqual(await state(), before);
  assert.equal(await text(p, '.ci-foot .foot'), 'Two boxes are left to tick. Show them');
  /* The one that is skipped first comes back alone. */
  await third.getByRole('button', { name: /^Skip/ }).click();
  await p.waitForFunction(() => document.querySelectorAll('.ci-away').length === 1);
  await p.locator('.ci-match').nth(0).getByRole('button', { name: /^Skip/ }).click();
  await p.waitForFunction(() => document.querySelectorAll('.ci-away').length === 2);
  await line.nth(1).getByRole('button').click();
  await p.waitForFunction(() => document.querySelectorAll('.ci-away').length === 1);
  assert.deepEqual(await state(), before.slice(1));
  await confirm(p);
  await p
    .getByText(/4 charges added from the pages\. 1 was skipped|added from the pages\. 1 was skipped/)
    .first()
    .waitFor();
  await close(p);
});
test('the only charge skipped by mistake in the last step: the main button brings it back as it was', async () => {
  const p = await open(),
    main = p.locator('.ci-foot .btn.full'),
    state = () =>
      p
        .locator('.ci-match')
        .evaluateAll(l =>
          l.map(e => [e.querySelector('input[type=date]').value, e.querySelector('.ci-tick input').checked]),
        );
  await start(p, 'Twice.pdf');
  await checkAll(p);
  await p.locator('.ci-match input[type=date]').first().fill('2026-07-15');
  await p.locator('.ci-match .ci-tick input').first().check();
  assert.deepEqual(await state(), [['2026-07-15', true]]);
  await p.locator('.ci-match').getByRole('button', { name: /^Skip/ }).click();
  await p.waitForFunction(() =>
    /^Take the last charge in again$/.test(document.querySelector('.ci-foot .btn.full')?.textContent),
  );
  assert.match(await text(p, '.ci-error'), /Every charge was skipped, so there is nothing to add\./);
  await main.click();
  await p.locator('.ci-match').waitFor();
  assert.deepEqual(await state(), [['2026-07-15', true]]);
  assert.equal(await charges(p), 0);
  await close(p);
});
test('the button for the same day comes and goes below the box, so a second tap hits nothing else', async () => {
  const p = await open(),
    days = () => p.locator('.ci-match input[type=date]').evaluateAll(l => l.map(e => e.value)),
    boxes = () => p.locator('.ci-match .ci-tick input').evaluateAll(l => l.map(e => e.checked)),
    at = async l => {
      const b = await l.boundingBox();
      return [b.x + b.width / 2, b.y + b.height / 2];
    };
  await start(p, 'Packet.pdf');
  await checkAll(p);
  /* The one charge whose day the page prints: its tick makes the button appear. */
  const last = p.locator('.ci-match').last(),
    box = last.locator('.ci-tick input');
  await box.scrollIntoViewIfNeeded();
  const spot = await at(box),
    before = await days();
  await p.touchscreen.tap(...spot);
  assert.equal(await box.isChecked(), true);
  assert.deepEqual((await at(box)).map(Math.round), spot.map(Math.round), 'the box stays where it was');
  await p.touchscreen.tap(...spot);
  assert.equal(await box.isChecked(), false, 'the second tap takes the tick back');
  assert.deepEqual((await days()).slice(0, -1), before.slice(0, -1), 'and fills in no day');
  /* Two taps on the button: no box is ticked by the second one. */
  await p.locator('.ci-match input[type=date]').first().fill('2026-07-14');
  const same = p.locator('#match-0').getByRole('button', { name: /^Use the same day for the other/ });
  await same.scrollIntoViewIfNeeded();
  const there = await at(same),
    next = () => at(p.locator('#match-1 h3')),
    under = await next(),
    ticks = await boxes();
  await p.touchscreen.tap(...there);
  await p.waitForTimeout(150);
  /* A line as high as the button takes its place. Without it the next charge moved up, and the second tap could skip it. */
  assert.match(await text(p, '#match-0 .ci-given'), /^The other (charge has|\d+ charges have) the same day\.$/);
  const moved = (await next())[1] - under[1];
  assert.ok(Math.abs(moved) < 2, `the next charge moved by ${moved}`);
  await p.touchscreen.tap(...there);
  await p.waitForTimeout(150);
  assert.equal((await days())[1], '2026-07-14');
  assert.deepEqual(await boxes(), ticks);
  /* Another day in one of them, and the line is no longer true. */
  await p.locator('.ci-match input[type=date]').nth(1).fill('2026-07-13');
  await p.locator('.ci-given').waitFor({ state: 'detached' });
  await close(p);
});
test('a paper without a charge: the main button adds one by hand, and does not lead on to nothing', async () => {
  const p = await open(),
    main = p.locator('.ci-foot .btn.full');
  await start(p, 'No-rows.pdf');
  await btn(p, /^I checked all of page 1/).click();
  await p.waitForFunction(() =>
    /^Add a charge that was missed$/.test(document.querySelector('.ci-foot .btn').textContent),
  );
  await shot(p, '51-no-charge');
  await main.click();
  await p.waitForFunction(() => document.activeElement?.closest('.ci-row.open'));
  assert.match(await text(p, '.ci-foot'), /^1 charge, 0 counts/);
  assert.equal(await p.locator('.ci-error').count(), 0);
  await close(p);
});
test('a page without a charge gets the room that its words leave free, and a page with charges keeps its own', async () => {
  const p = await open(),
    room = () =>
      p.evaluate(() => {
        const [all, page, side] = ['.ci-split', '.ci-split > .pv', '.ci-side'].map(s => document.querySelector(s));
        return {
          share: page.clientHeight / all.clientHeight,
          page: page.clientHeight,
          side: side.clientHeight,
          words: side.scrollHeight,
        };
      });
  await start(p, 'Packet.pdf');
  const full = await room();
  assert.ok(Math.abs(full.share - 0.38) < 0.01, JSON.stringify(full));
  /* Beside charges it keeps its height, also in a wider window, so a row stays under the finger that opens it. */
  await p.setViewportSize({ width: 600, height: 960 });
  await btn(p, /^Page 5/).click();
  const head = p.locator('.ci-row-head').last(),
    top = async () => Math.round((await head.boundingBox()).y),
    was = await top();
  for (let i = 0; i < 2; i++) {
    await head.click();
    await p.waitForTimeout(200);
    assert.equal(await top(), was, 'tap ' + (i + 1));
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await btn(p, /^Page 3/).click();
  await p.getByText('No charge was found on this page').waitFor();
  const bare = await room();
  assert.ok(bare.page > full.page + 40, JSON.stringify([full, bare]));
  assert.ok(bare.words <= bare.side, 'all of its words are seen');
  await close(p);
});
test('on a narrow phone no word in the name of a charge is cut by the mark or the button beside it', async () => {
  const p = await open({ size: [320, 568] }),
    cut = () =>
      p.locator('.ci-row-head b').evaluateAll(l =>
        l.flatMap(b => {
          const t = b.firstChild,
            r = document.createRange();
          return [...t.data.matchAll(/\S+/g)]
            .filter(w => {
              r.setStart(t, w.index);
              r.setEnd(t, w.index + w[0].length);
              return new Set([...r.getClientRects()].map(x => Math.round(x.top))).size > 1;
            })
            .map(w => w[0]);
        }),
      );
  await start(p, 'Packet.pdf');
  for (const n of [5, 2]) {
    await btn(p, new RegExp('^Page ' + n)).click();
    await p.locator('.ci-row.open').waitFor();
    assert.deepEqual(await cut(), [], `page ${n}, to check`);
  }
  await btn(p, 'Matches the page').click();
  await p.locator('.ci-state.checked').waitFor();
  assert.deepEqual(await cut(), [], 'checked');
  await close(p);
});
test('skip: one tap on a closed row, for a whole page and in the last step, and it can come back', async () => {
  const p = await open(),
    skip = name => p.locator('.ci-skip').and(btn(p, name));
  await start(p, 'Packet.pdf');
  /* The second row is closed. Its button works all the same. */
  await skip('Skip Terroristic Threats').click();
  assert.match(await text(p, '.ci-row:nth-child(2)'), /Skipped/);
  assert.match(await text(p, '.ci-foot'), /^4 charges, 5 counts/);
  await p.locator('.ci-row-head').nth(1).click();
  await btn(p, 'Add it after all').click();
  assert.match(await text(p, '.ci-foot'), /^5 charges, 6 counts/);
  await btn(p, 'Skip the 2 charges on this page that are not checked').click();
  assert.match(await text(p, '.ci-foot'), /^3 charges, 3 counts/);
  /* A charge that was checked can be skipped all the same, and be checked again. */
  await btn(p, 'Page 2').click();
  await btn(p, 'Matches the page').click();
  await p.locator('.ci-row-head').first().click();
  await p.locator('.ci-row.open').getByRole('button', { name: 'Skip it', exact: true }).click();
  assert.match(await text(p, '.ci-foot'), /^2 charges, 2 counts/);
  await p.locator('.ci-row-head').first().click();
  await btn(p, 'Add it after all').click();
  assert.match(await text(p, '.ci-foot'), /^3 charges, 3 counts/);
  await checkAll(p);
  await p.locator('.ci-matches').waitFor();
  await p.locator('.ci-match').first().getByRole('button', { name: /^Skip/ }).click();
  await p.waitForFunction(() => document.querySelectorAll('.ci-match').length === 2);
  assert.match(
    await text(p, '.ci-narrow'),
    /Skipped, and not added to the case: Page 1, Simple Assault Page 1, Terroristic Threats Page 2, Recklessly/,
  );
  await match(p);
  await confirm(p);
  await p
    .getByText(/2 charges added from the pages\. 3 were skipped/)
    .first()
    .waitFor();
  assert.equal(await charges(p), 2);
  await close(p);
});
test('two cases in one PDF: the same offense in both stays two charges, and both pages say so', async () => {
  const p = await open();
  await start(p, 'Packet-two-cases.pdf');
  assert.match(await text(p, '.ci-foot'), /^7 charges, 8 counts/);
  /* Was “names another case”. A paper can be of another case because of the one that it goes with, and then it names none (December 28, 2026). */
  assert.match(
    await text(p, '.ci-papers'),
    /The docket sheet on page 4 is of another case, so the charges there are listed apart/,
  );
  await btn(p, 'Page 4').click();
  assert.match(await text(p, '.ci-side'), /OTN X 765432-1\. The complaint on pages 1 and 2 has X 123456-7/);
  /* The complaint has these offenses too, so "not on the complaint" would be wrong. */
  assert.equal(await p.locator('.ci-row').getByText('from another case').count(), 3);
  assert.doesNotMatch(await text(p, '.ci-rows'), /not on the complaint/);
  await shot(p, '43-two-cases');
  /* The person knows better than the numbers, both ways. */
  await btn(p, 'It is the same case: list each charge once').click();
  assert.match(await text(p, '.ci-side'), /You said that it is the same case/);
  assert.equal(
    await text(p, '.ci-told'),
    '3 charges on page 4 are the same as others in your list, so they are listed once.',
  );
  assert.match(await text(p, '.ci-foot'), /^4 charges, 5 counts/);
  await btn(p, 'It is another case: list its charges on their own').click();
  assert.match(await text(p, '.ci-side'), /You said that this is another case/);
  assert.match(await text(p, '.ci-foot'), /^7 charges, 8 counts/); // the page has said it, so the line below does not say it again
  /* The other case goes with one tap. */
  await btn(p, 'Skip the 3 charges on this page that are not checked').click();
  await checkAll(p);
  await p.locator('.ci-matches').waitFor();
  assert.match(await text(p, '.ci-title'), /^4 charges, 5 counts$/);
  assert.doesNotMatch(await text(p, '.ci-final'), /765432/);
  await close(p);
});
test('two cases in one PDF: a notice that names only the docket of the second case goes with it, and the last step says which pages are meant', async () => {
  const p = await open(),
    side = () => text(p, '.ci-side'),
    foot = () => text(p, '.ci-foot'),
    goto = (p, name) => p.locator('.ci-pages').getByRole('button', { name });
  await start(p, 'Packet-two-cases-notice.pdf');
  assert.match(
    await text(p, '.ci-papers'),
    /The docket sheet on page 3 and hearing notice on page 5 are of another case, so the charges there are listed apart/,
  );
  assert.match(await foot(), /^6 charges, 6 counts, and 1 without a quantity/);
  await goto(p, 'Page 5').click();
  assert.match(await side(), /This page goes with the docket sheet on page 3, which is of another case\./);
  /* Two of its three charges are listed on page 3, and one only here. */
  assert.match(await side(), /The charges here are listed apart from those on page 1\. Skip them if/);
  assert.match(await side(), /2 charges on this page are already in your list/);
  await shot(p, '46-two-cases-notice');
  /* What a person says about the docket sheet goes for the notice too, both ways. */
  await goto(p, 'Page 3').click();
  await btn(p, 'It is the same case: list each charge once').click();
  await goto(p, 'Page 5').click();
  assert.doesNotMatch(await side(), /another case/);
  await goto(p, 'Page 3').click();
  await btn(p, 'It is another case: list its charges on their own').click();
  assert.match(await foot(), /^6 charges, 6 counts, and 1 without a quantity/);
  /* Only the charge that no other page has goes on to the last step. */
  await goto(p, 'Page 1').click();
  await btn(p, 'Skip the 2 charges on this page that are not checked').click();
  await goto(p, 'Page 3').click();
  await btn(p, 'Skip the 3 charges on this page that are not checked').click();
  await goto(p, 'Page 5').click();
  /* A hearing notice prints no quantity and no grade. */
  await p.fill('#p5-r3-counts', '1');
  await p.fill('#p5-r3-grade', 'M2');
  await checkAll(p);
  await p.locator('.ci-matches').waitFor();
  assert.match(await text(p, '.ci-title'), /^1 charge, /);
  /* Was “Skip the charges of the other case.” That told a person to skip the only charge that was left. */
  assert.match(
    await text(p, '.ci-final'),
    /These charges come from the hearing notice on page 5\. The complaint on page 1, which you skipped, is of another case\./,
  );
  assert.equal(await p.locator('.ci-two').count(), 0);
  await close(p);
});
test('two cases in one PDF: the last step does not put their charges into one case, until one tap says that they stay together', async () => {
  const p = await open(),
    add = p.locator('.ci-foot .btn.full'),
    asked = () => text(p, '.ci-two');
  await start(p, 'Packet-two-cases.pdf');
  await checkAll(p);
  /* The question comes before the charges, so that nobody finishes one that is then skipped. */
  const foot = () => text(p, '.ci-foot .foot');
  await p.locator('.ci-two').waitFor();
  assert.equal(await foot(), 'Answer the question about two cases at the top first. Go there');
  await btn(p, 'Keep them together in this case').click();
  assert.equal(await foot(), '7 charges to finish. Show the next');
  await p.locator('.ci-two').getByRole('button', { name: 'Take that back' }).click();
  await match(p);
  assert.match(
    await asked(),
    /^These charges are of two cases\. The complaint on pages 1 and 2 has the OTN X 123456-7, and the docket sheet on page 4 has X 765432-1\. Skip those of one case, keep them together in this case, or go back to page 4 and say that it is the same case\./,
  );
  assert.doesNotMatch(await text(p, '.ci-narrow'), /Skip the charges of the other case/);
  /* The tick of the attorney and the button wait for the answer. */
  await p.locator('.ci-final input[type=checkbox]').nth(0).check();
  assert.equal(await p.locator('.ci-final input[type=checkbox]').nth(1).isDisabled(), true);
  assert.equal(await add.isDisabled(), true);
  assert.match(await text(p, '.ci-foot'), /Answer the question about two cases at the top first\./);
  await p.locator('.ci-two').scrollIntoViewIfNeeded();
  await shot(p, '47-two-cases-last-step');
  assert.equal(await p.locator('.ci-two .ci-num').count(), 2, 'both numbers');
  await answers(p, '.ci-two');
  /* The way back to the page. */
  await btn(p, 'Go back to page 4').click();
  await p.locator('.ci-split').waitFor();
  assert.match(await text(p, '.ci-side'), /Page 4 of 5/);
  assert.match(await text(p, '.ci-side'), /It is the same case: list each charge once/);
  await btn(p, 'Go on to the charges').click();
  await p.locator('.ci-two').waitFor();
  await btn(p, 'Keep them together in this case').click();
  assert.match(await asked(), /^You said that these charges stay together in this case\. ?Take that back$/);
  await p.locator('.ci-final').scrollIntoViewIfNeeded();
  await shot(p, '48-two-cases-together');
  /* A charge that is skipped now ends the answer. */
  await btn(p, /^Skip Recklessly/)
    .first()
    .click();
  await p.locator('.ci-two .link', { hasText: 'Keep them together' }).waitFor();
  assert.equal(await add.isDisabled(), true);
  await btn(p, 'Keep them together in this case').click();
  await confirm(p);
  assert.equal(await charges(p), 7);
  /* The charge says it after the app was opened anew. */
  await p.reload();
  await p.waitForSelector('.line');
  await p.locator('.line .line-main').first().click();
  await p
    .getByText(
      /The app asked whether the papers are of two cases\. You answered on .+, that their charges stay together/,
    )
    .waitFor();
  await close(p);
});
test('what a decision changed stands where it is seen, and the focus stays in view, also in a small window with large text', async () => {
  for (const [size, big] of [
    [[320, 568], 200],
    [[390, 844], 200],
    [[390, 844], 100],
    [[1194, 834], 100],
  ]) {
    const p = await open({ size }),
      at = `${size} ${big}%`,
      /* The whole of what has the focus, or as much of it as the window can hold. */
      seen = () =>
        p.waitForFunction(() => {
          const a = document.activeElement,
            r = a?.closest('dialog.ci-dialog') && a.getBoundingClientRect();
          return r && r.bottom > 0 && r.top < innerHeight && r.top >= -1;
        });
    if (big !== 100)
      await p.evaluate(n => document.documentElement.style.setProperty('font-size', n + '%', 'important'), big);
    await start(p, 'Packet.pdf');
    await p.fill('#p1-r1-section', '2702');
    await btn(p, 'Matches the page').click();
    assert.match(await text(p, '.ci-told'), /no longer the same as (one|others) in your list\. Check or skip/, at);
    const box = await p.locator('.ci-told p').boundingBox();
    /* Changed by hand on December 30, 2026: the message also says which line stands for another charge now, so in the smallest window it is longer than the place for it. It starts in view, moves in itself to its end, and a charge stays free above it. */
    const told = p.locator('.ci-told');
    assert.ok(box.y >= 0 && box.y < size[1] - 60, `${at}: the message is at ${box.y}, ${box.height} high`);
    if (box.y + box.height > size[1] + 1) {
      assert.deepEqual([size[0], big], [320, 200], `${at}: the message has room for all of it`);
      assert.ok(
        await told.evaluate(e => (e.scrollTo(0, 9999), e.scrollTop + e.clientHeight >= e.scrollHeight - 1)),
        at,
      );
    } else assert.equal(await inView(p, '.ci-told p'), true, at);
    await shot(p, `45-told-${size.join('x')}-${big}`);
    /* As a thumb does it: the head of the charge is moved to the top of the free place and tapped there. */
    const head = p.locator('.ci-row-head').first();
    await head.evaluate(e => e.scrollIntoView({ block: 'start' }));
    await head.click({ position: { x: 60, y: 20 } });
    await btn(p, 'Change').first().press('Enter');
    await seen();
    await btn(p, 'Put back what was read').first().press('Enter');
    await seen();
    await btn(p, 'Matches the page').click();
    await checkAll(p);
    await p.locator('.ci-matches').waitFor();
    for (let left = await p.locator('.ci-match').count(); left > 1; left--) {
      await p
        .locator('.ci-match')
        .nth(Math.min(2, left - 1))
        .getByRole('button', { name: /^Skip/ })
        .press('Enter');
      await p.waitForFunction(n => document.querySelectorAll('.ci-match').length === n, left - 1);
      await seen();
      assert.notEqual(await p.evaluate(() => document.activeElement.tagName), 'BODY', at);
    }
    await close(p);
  }
});
test('an attempt, a conspiracy and a charge that was withdrawn: what the docket sheet says is shown', async () => {
  const p = await open();
  await start(p, 'Packet-attempts.pdf');
  await btn(p, 'Matches the page').click();
  assert.match(await text(p, '.ci-row.open'), /It says “Withdrawn\.” If the charge is no longer open, skip it/);
  await btn(p, 'Matches the page').click();
  await btn(p, /^I checked all of page 1/).click();
  /* A conspiracy by its own section has no figures. The offense behind it is named from its words, and a person picks it. */
  assert.match(await text(p, '.ci-row.open'), /A conspiracy is charged by its own section/);
  assert.equal(await btn(p, 'Matches the page').isDisabled(), true);
  assert.match(
    await text(p, '.ci-row.open'),
    /To add this charge, enter the offense behind it\. If you do not want it, skip it/,
  );
  assert.doesNotMatch(await text(p, '.ci-row.open'), /the finished offense would be added/);
  await btn(p, /^Robbery, 18 § 3701 \(a\)\(1\)\(ii\)$/).click();
  assert.equal(await p.inputValue('#p2-r1-section'), '3701');
  assert.equal(await p.inputValue('#p2-r1-inchoate'), 'Conspiracy');
  assert.match(await text(p, '.ci-row.open'), /Read as 903/);
  await shot(p, '44-conspiracy');
  await btn(p, 'Matches the page').click();
  await btn(p, /^I checked all of page 2/).click();
  assert.match(await text(p, '.ci-row.open'), /much like offense 1 on page 1: Aggravated Assault/);
  await btn(p, 'It is the same charge').click();
  await checkAll(p);
  await p.locator('.ci-matches').waitFor();
  assert.match(await text(p, '.ci-title'), /^3 charges, 3 counts$/);
  assert.match(await text(p, '.ci-match:nth-child(1)'), /The docket sheet, page 4, has an attempt\./);
  assert.match(await text(p, '.ci-match:nth-child(2)'), /says “Withdrawn” for this charge/);
  assert.match(await text(p, '.ci-match:nth-child(3)'), /as a conspiracy/);
  /* Since December 29, 2026 a person answers first whether a charge is open that another page calls withdrawn. */
  assert.equal(await p.locator('.ci-match').nth(1).locator('input[type=checkbox]').isDisabled(), true);
  await btn(p, 'It is still open').click();
  await match(p);
  await confirm(p);
  assert.equal(await charges(p), 3);
  await p.locator('.line .line-main').nth(2).click();
  await p
    .getByText(/conspiracy/i)
    .first()
    .waitFor();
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
  /* A choice of lines is marked as a whole when the link leads to it. */
  await p.locator('.ci-foot .foot .link').tap();
  await p.waitForFunction(() => document.activeElement?.matches('#line-0 input'));
  assert.ok(await ringed(p, '#line-0'));
  await p.locator('.ci-match input[type=date]').first().fill('2026-07-15');
  if ((await p.locator('.ci-match input[type=date]').count()) > 1) {
    /* It stands in the charge whose day was entered. */
    await p
      .locator('#match-0')
      .getByRole('button', { name: /^Use the same day for the other/ })
      .click();
    await p.waitForFunction(() => document.activeElement?.id === 'day-0');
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
/* A copy that was saved again has another fingerprint, and until December 30, 2026, nothing said that a case has its charges. */
test('another file of a case that is saved: the last step names the case that has the same charges with the same days', async () => {
  const p = await open(),
    copy = Buffer.concat([fs.readFileSync(doc('Complaint.pdf')), Buffer.from('\n% saved again\n')]),
    again = async () => {
      await scan(p);
      await p
        .locator('dialog.ci-dialog input[type=file]')
        .nth(1)
        .setInputFiles({ name: 'Complaint (1).pdf', mimeType: 'application/pdf', buffer: copy });
      await looked(p);
      await read(p);
      await checkAll(p);
    };
  await start(p, 'Complaint.pdf');
  await checkAll(p);
  await match(p);
  assert.doesNotMatch(await text(p, '.ci-final'), /already/);
  await confirm(p);
  const n = await charges(p);
  await again();
  await p.locator('.ci-matches').waitFor();
  assert.doesNotMatch(await text(p, '.ci-final'), /already/, 'before the lines and days are chosen');
  await match(p);
  assert.match(
    await text(p, '.ci-final'),
    /already has these charges with the same days\. If this is the same case, close this and open “.+” instead\. Adding the charges again makes a second case\./,
  );
  await btn(p, 'Close').first().click();
  await btn(p, 'Close').last().click();
  assert.equal(await charges(p), n);
  /* Another day is another case, as far as the app can tell. */
  await again();
  await match(p, '2026-07-16');
  assert.doesNotMatch(await text(p, '.ci-final'), /already/);
  await btn(p, 'Close').first().click();
  await btn(p, 'Close').last().click();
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
test('a row skipped: the page beside the match, the words before and after, and where the focus goes', async () => {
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
  await btn(p, 'Skip it').click();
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
  assert.match(await text(p, '.ci-final'), /no page or charge is missing except the 1 charge skipped above/);
  await confirm(p);
  /* The message counts as Case does, where each count is a charge of its own. */
  await p.getByText('2 charges added from the complaint. 1 was skipped').first().waitFor();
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
  await btn(p, 'Enter another quantity').click(); // beside “It is 1 count” since December 28, 2026
  await p.locator('#added-1-number').waitFor();
  assert.equal(await text(p, '.ci-row.open .ci-flags'), doubt);
  assert.match(await text(p, '.ci-row.open'), /The quantity is yours to give/);
  await p.locator('.ci-row.open .ci-raw summary').click();
  assert.match(await text(p, '.ci-row.open .ci-raw'), /Subsection: \(a\)\(Il\)/);
  assert.match(await text(p, '.ci-row:nth-child(2)'), /Replaced/);
  await p.fill('#added-1-subsection', '(a)(1)');
  assert.match(await text(p, '.ci-row.open'), /Read as \(a\)\(Il\)/);
  await shot(p, '35-by-hand');
  /* Skipped, it gives its place back to what was read. Taken back in, that is there again. */
  await btn(p, 'Skip it').click();
  assert.equal(await p.locator('.ci-row').count(), 3);
  await p.locator('.ci-row-head').nth(1).click();
  assert.match(await text(p, '.ci-row.open'), /Skipped\. It does not go into the case/);
  await btn(p, 'Add it after all').click();
  /* The correction is still there. A number is never given to two rows, so the new one is the second. */
  assert.equal(await p.inputValue('#p1-r2-subsection'), '(a)(1)');
  await btn(p, 'Enter another quantity').click();
  await p.fill('#added-2-counts', '2');
  await btn(p, 'Matches the page').click();
  await checkAll(p);
  await p.locator('.ci-matches').waitFor();
  assert.match(await text(p, '.ci-match:nth-child(1)'), /read as “Attempt\.” As it stands now, the completed offense/);
  assert.equal(
    await p
      .locator('.ci-narrow')
      .getByText(/Skipped, and not added/)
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
      ['added-2', true, undefined, { subsection: '(a)(Il)' }],
      ['added-2', true, undefined, { subsection: '(a)(Il)' }],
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
