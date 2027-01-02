/* The built app behind Capacitor's own bridge scripts: WebKit as iPhone and iPad, Chromium as Android. A stand-in answers for the Swift and Java side,
   so this checks what the page asks of the phone and what it does with the answers. It is not a device: share sheets, haptics and keyboards are only recorded.
   Needs a fresh `npm run build`. usage: node tests/native.mjs [ios|android] [only-regex]   With no system, both run side by side. */
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { ADDRESS } from '../src/app/issue/address.js';
import { onDay } from './review-ui/kit.mjs';
const sys = process.argv[2],
  only = new RegExp(process.argv[3] || '.'),
  ios = sys === 'ios';
if (!sys) {
  const codes = await Promise.all(
    ['ios', 'android'].map(
      s => new Promise(r => spawn(process.execPath, [import.meta.filename, s], { stdio: 'inherit' }).on('exit', r)),
    ),
  );
  process.exit(codes.some(Boolean) ? 1 : 0);
}
const pw = await import('playwright'),
  T = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.mjs': 'text/javascript',
    '.css': 'text/css',
    '.woff2': 'font/woff2',
    '.wasm': 'application/wasm',
    '.json': 'application/json',
  };
/* /host shows the app in a frame, so the room for the page can shrink while the screen keeps its size. That is what a keyboard does on a tablet. */
const HOST =
  '<!doctype html><meta name="viewport" content="width=device-width"><style>body{margin:0}iframe{border:0;display:block;width:100vw;height:100vh}</style><iframe src="/"></iframe>';
const srv = http
  .createServer((q, r) => {
    if (q.url === '/host') {
      r.writeHead(200, { 'content-type': 'text/html' });
      return r.end(HOST);
    }
    const f = path.join('dist', q.url === '/' ? 'index.html' : decodeURI(q.url.split('?')[0]));
    fs.readFile(f, (e, d) => {
      r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || '' });
      r.end(d);
    });
  })
  .listen(0);
await new Promise(r => srv.on('listening', r));
const url = 'http://localhost:' + srv.address().port,
  browser = await pw[ios ? 'webkit' : 'chromium'].launch();
const bridge = fs.readFileSync(
  ios
    ? 'node_modules/@capacitor/ios/Sources/Capacitor/assets/native-bridge.js'
    : 'node_modules/@capacitor/android/capacitor/src/main/assets/native-bridge.js',
  'utf8',
);
const PLUGINS = {
  App: ['minimizeApp'],
  Filesystem: ['readdir', 'writeFile', 'rmdir'],
  Haptics: ['impact', 'selectionStart', 'selectionChanged'],
  Preferences: ['get', 'set', 'remove'],
  Share: ['share'],
  SplashScreen: ['hide'],
  KeepAwake: ['keepAwake', 'allowSleep'],
  SystemBars: ['setStyle'],
  ...(ios ? { PageScanner: ['scan', 'page', 'done', 'clean'] } : { TextScale: ['get'] }),
};
/* The fictional complaint, for the page scanner and the camera. Without the reader in the build there is nothing to scan with. */
const SCANS = fs.existsSync('dist/reader'),
  PAGES = SCANS
    ? ['Page-1.jpg', 'Page-2.jpg'].map(f => fs.readFileSync('tests/fixtures/complaint/' + f).toString('base64'))
    : [];
/* width, height, and the room the system bars take */
const SIZE = {
  phone: ios ? [402, 874, 62, 34] : [412, 915, 30, 24],
  tablet: ios ? [1180, 820, 24, 20] : [1280, 800, 24, 48],
};

/* Runs in the page before the app. */
const phone = ({ ios, plugins, store, bars, scale, fails, files }) => {
  window.Capacitor = { DEBUG: false, isLoggingEnabled: false, Plugins: {} };
  window.WEBVIEW_SERVER_URL = location.origin;
  window.CapacitorNativeConfig = { cookiesEnabled: false, httpEnabled: false };
  const N = (window.__phone = {
      calls: [],
      files: new Map(Object.entries(files)),
      folders: new Set(),
      store,
      shared: [],
      fails,
      cancel: false,
      waits: [],
      copied: 0,
      splash: true,
      awake: false,
      bar: null,
      home: 0,
    }),
    ears = {};
  /* A wait of half a minute or more is held back, and the test lets it pass (pass). */
  const soon = window.setTimeout.bind(window);
  window.setTimeout = (f, ms, ...a) => (ms >= 30000 ? (N.waits.push([ms, f]), 0) : soon(f, ms, ...a));
  if (navigator.clipboard) for (const k of ['write', 'writeText']) navigator.clipboard[k] = async () => void N.copied++;
  document.execCommand = () => !!++N.copied;
  const wait = ms => new Promise(r => soon(r, ms)),
    at = o => o.directory + '/' + o.path,
    up = k => k.slice(0, k.lastIndexOf('/')),
    uri = k => 'file:///data/' + k,
    folders = k => {
      for (let d = up(k); d.includes('/'); d = up(d)) N.folders.add(d);
    };
  [...N.files.keys()].forEach(folders);
  const does = {
    /* What lies in a folder directly. */
    'Filesystem.readdir': async o => {
      await wait(2);
      const d = at(o);
      if (!N.folders.has(d)) throw new Error('No such folder');
      return {
        files: [...N.folders, ...N.files.keys()]
          .filter(k => up(k) === d)
          .map(k => ({
            name: k.slice(d.length + 1),
            type: N.folders.has(k) ? 'directory' : 'file',
            size: (N.files.get(k)?.data || '').length,
            mtime: N.files.get(k)?.mtime || 0,
            uri: uri(k),
          })),
      };
    },
    /* As on a phone: the file is opened, then filled. If it is deleted in between, the writing still ends without an error and the file is gone. */
    'Filesystem.writeFile': async o => {
      if (!o.recursive && !N.folders.has(up(at(o)))) throw new Error('Missing parent directory');
      folders(at(o));
      const f = N.files.get(at(o)) || {};
      f.data = '';
      N.files.set(at(o), f);
      await wait(12);
      f.data = o.data;
      f.mtime = Date.now();
      return { uri: uri(at(o)) };
    },
    'Filesystem.rmdir': async o => {
      await wait(1);
      const d = at(o),
        inside = k => k.startsWith(d + '/');
      if (!N.folders.has(d)) throw new Error('No such folder');
      if (!o.recursive && [...N.folders, ...N.files.keys()].some(inside))
        throw new Error('Cannot delete directory with children');
      for (const k of [...N.files.keys()].filter(inside)) N.files.delete(k);
      for (const k of [...N.folders].filter(k => k === d || inside(k))) N.folders.delete(k);
    },
    'Share.share': async o => {
      await wait(15);
      if (N.cancel) throw new Error('Share canceled');
      if (!o.files) return void N.shared.push({ title: o.title, text: o.text });
      N.shared.push(
        ...o.files.map(u => {
          const k = u.replace('file:///data/', ''),
            f = N.files.get(k);
          return {
            title: o.title,
            name: k.split('/').pop(),
            folder: up(k),
            size: f ? f.data.length : 0,
            head: f ? atob(f.data.slice(0, 8)) : '',
          };
        }),
      );
    },
    'Preferences.get': async o => ({ value: o.key in N.store ? N.store[o.key] : null }),
    'Preferences.set': async o => {
      N.store[o.key] = o.value;
    },
    'Preferences.remove': async o => {
      delete N.store[o.key];
    },
    'SplashScreen.hide': async () => {
      N.splash = false;
    },
    'KeepAwake.keepAwake': async () => {
      N.awake = true;
    },
    'KeepAwake.allowSleep': async () => {
      N.awake = false;
    },
    'SystemBars.setStyle': async o => {
      N.bar = o.style;
    },
    'App.minimizeApp': async () => {
      N.home++;
    },
    'TextScale.get': async () => ({ value: scale || 1 }),
    /* The scanner of iPhone and iPad: N.scan is what the person does in it. */
    'PageScanner.scan': async () => {
      await wait(10);
      if (typeof N.scan === 'string') throw new Error(N.scan);
      N.taken = N.scan;
      return { count: N.taken.length };
    },
    'PageScanner.page': async o => {
      if (N.slow) await wait(N.slow);
      /* N.lost: the pages that do not come over, and how often each one fails. */
      if (N.lost?.[o.index] > 0) {
        N.lost[o.index]--;
        throw new Error('The page could not be written.');
      }
      if (!N.taken?.[o.index]) throw new Error('There is no such page.');
      return { data: N.taken[o.index] };
    },
    'PageScanner.done': async () => {
      N.taken = null;
    },
    'PageScanner.clean': async () => ({ left: 0 }),
  };
  const answer = r =>
    ios ? window.Capacitor.fromNative(r) : window.androidBridge.onmessage({ data: JSON.stringify(r) });
  let line = Promise.resolve();
  const take = c => {
    const name = c.pluginId + '.' + c.methodName,
      o = c.options || {},
      back = { callbackId: c.callbackId, pluginId: c.pluginId, methodName: c.methodName };
    N.calls.push(name);
    if (c.methodName === 'addListener') return void (ears[o.eventName] ||= []).push(back);
    if (c.methodName === 'removeListener')
      return void (ears[o.eventName] = (ears[o.eventName] || []).filter(x => x.callbackId !== o.callbackId));
    const run = async () => {
      await wait(0);
      try {
        if (N.fails && new RegExp(N.fails).test(name)) throw new Error('refused');
        const data = await (does[name] ? does[name](o) : undefined);
        answer({ ...back, save: false, success: true, data: data || {} });
      } catch (e) {
        answer({ ...back, save: false, success: false, error: { message: e.message } });
      }
    };
    if (ios) line = line.then(run);
    else run(); // an iPhone takes the calls one after another, Android side by side
  };
  if (ios)
    Object.defineProperty(window, 'webkit', {
      configurable: true,
      writable: true,
      value: { messageHandlers: { bridge: { postMessage: d => take(JSON.parse(JSON.stringify(d))) } } },
    });
  else window.androidBridge = { postMessage: s => take(JSON.parse(s)) };
  N.tell = event => (ears[event] || []).forEach(b => answer({ ...b, save: true, success: true, data: {} }));
  window.Capacitor.PluginHeaders = Object.entries(plugins).map(([name, m]) => ({
    name,
    methods: [
      { name: 'addListener' },
      { name: 'removeListener' },
      { name: 'removeAllListeners', rtype: 'promise' },
      ...m.map(n => ({ name: n, rtype: 'promise' })),
    ],
  }));
  document.addEventListener('DOMContentLoaded', () => {
    const s = document.documentElement.style;
    s.setProperty('--safe-area-inset-top', bars[0] + 'px');
    s.setProperty('--safe-area-inset-bottom', bars[1] + 'px');
  });
};
async function open({
  size = 'phone',
  scheme = 'light',
  store = {},
  files = {},
  agent,
  scale,
  fails = '',
  framed,
} = {}) {
  const [w, h, top, bottom] = SIZE[size],
    c = await browser.newContext({
      viewport: { width: w, height: h },
      screen: { width: w, height: h },
      colorScheme: scheme,
      hasTouch: true,
      reducedMotion: 'reduce',
      ...(agent ? { userAgent: agent } : {}),
    }),
    page = await c.newPage();
  page.setDefaultTimeout(9000);
  const trouble = [],
    away = [],
    lines = [];
  page.on('pageerror', e => trouble.push(e.message));
  page.on('console', m => {
    lines.push(m.text());
    if (m.type() === 'error') trouble.push(m.text());
  });
  page.on('request', r => {
    if (!r.url().startsWith(url) && !/^(data|blob):/.test(r.url())) away.push(r.url());
  });
  await page.addInitScript({
    content: `(${phone})(${JSON.stringify({
      ios,
      plugins: PLUGINS,
      store,
      bars: [top, bottom],
      scale,
      fails,
      files,
    })});${bridge}`,
  });
  await page.goto(url + (framed ? '/host' : ''));
  const p = framed
    ? page.frames().find(f => f !== page.mainFrame()) || (await page.waitForEvent('frameattached'))
    : page;
  await p.waitForSelector('.tabs');
  return Object.assign(p, { all: page, trouble, away, lines });
}
/* trouble: what the log may say in this test. */
async function close(p, ...trouble) {
  assert.deepEqual(p.trouble, trouble, 'page errors');
  assert.deepEqual(p.away, [], 'requests that left the device');
  /* A phone's log can be read by others, so nothing that was entered or shown may stand in it. */
  assert.deepEqual(
    p.lines.filter(t => /DEMO|assault|2701|TEST_/i.test(t)),
    [],
    'the log names what was entered',
  );
  await p.all.context().close();
}
const until = (p, f, arg) => p.waitForFunction(f, arg),
  asked = async (p, name) => (await p.evaluate(() => window.__phone.calls)).filter(x => new RegExp(name).test(x));
const tab = (p, t) => p.locator('.tabs button', { hasText: t }).click(),
  row = (p, t) => p.locator('button.row', { hasText: t }),
  toast = p => p.locator('.toast').innerText();
const add = async (p, q) => {
  await tab(p, 'Charges');
  await p.fill('input[type=search]', q);
  await p.locator('.results .add').first().click();
};
/* The preview, up to its last button. */
const preview = async (p, label) => {
  await p.locator('.outputs button.row', { hasText: label }).click();
  await p.locator('.sheet .btn', { hasText: 'Share test PDF' }).waitFor();
  return p.locator('.sheet .btn', { hasText: 'Share test PDF' });
};
const report = async (p, label) => {
  const n = await p.evaluate(() => window.__phone.shared.length);
  await (await preview(p, label)).click();
  await until(p, n => window.__phone.shared.length > n, n);
  await p.waitForSelector('.sheet', { state: 'detached' });
  return p.evaluate(() => window.__phone.shared.at(-1));
};
const words = l => l.innerText().then(t => t.replace(/[\u00a0\s]+/g, ' ').replace(/[\u2060\u200b]/g, '')),
  phoneHas = p =>
    p.evaluate(() => ({ files: [...window.__phone.files.keys()], folders: [...window.__phone.folders].sort() })),
  /* The held waits pass. Returns how long they were. */
  pass = p =>
    p.evaluate(() => {
      const l = window.__phone.waits.splice(0);
      l.forEach(x => x[1]());
      return l.map(x => x[0]);
    }),
  fail = (p, what) =>
    p.evaluate(x => {
      window.__phone.fails = x;
    }, what),
  cancel = (p, on) =>
    p.evaluate(x => {
      window.__phone.cancel = x;
    }, on),
  keepIt = async p => {
    await p.locator('.keeps .chip', { hasText: 'Keep on this device' }).click();
    await p.waitForSelector('.keeps[data-kept=device]');
  };
const REPORTS = 'CACHE/reports';
const jobs = [],
  test = (name, fn, on) => (!on || on === sys) && only.test(name) && jobs.push([name, fn]);

test('starts without an error, takes the launch screen away and asks the phone for nothing else', async () => {
  const p = await open();
  await until(p, () => !window.__phone.splash && window.__phone.bar);
  assert.equal(await p.evaluate(() => window.__phone.bar), 'LIGHT');
  await p.waitForTimeout(120);
  assert.deepEqual([...new Set(await asked(p, '.'))].sort(), [
    'App.addListener',
    'Filesystem.readdir',
    'Preferences.get',
    'SplashScreen.hide',
    'SystemBars.setStyle',
    ...(ios ? [] : ['TextScale.get']),
  ]);
  await close(p);
});
test('each PDF is whole before it is shared, lies in a folder of its own, and is gone a minute later', async () => {
  const p = await open();
  await p.evaluate(() => {
    const D = Date,
      now = new D('2027-01-05T14:32:05').getTime();
    window.Date = class extends D {
      constructor(...a) {
        super(...(a.length ? a : [now]));
      }
      static now = () => now;
    };
  });
  await add(p, 'simple assault');
  await tab(p, 'Case');
  await p.fill('.case input[type=text]', 'DEMO ONLY');
  const whole = x => assert.ok(x.size > 20000 && x.head.startsWith('%PDF-'), JSON.stringify(x)),
    one = await report(p, 'Full report'),
    two = await report(p, 'Full report');
  whole(one);
  whole(two);
  /* Made in the same second, so the names are the same. The label is in neither. */
  assert.equal(one.name, 'TEST_Colloquy_As-charged_Full-report_v20270105-143205.pdf');
  assert.equal(two.name, one.name);
  assert.equal(one.title, one.name);
  for (const x of [one, two]) assert.match(x.folder, /^CACHE\/reports\/[0-9a-f]{16}$/);
  assert.notEqual(one.folder, two.folder);
  assert.deepEqual((await phoneHas(p)).files.sort(), [one, two].map(x => x.folder + '/' + x.name).sort());
  assert.deepEqual(await pass(p), [60000, 60000]);
  await until(p, () => window.__phone.files.size === 0);
  assert.deepEqual((await phoneHas(p)).folders, [REPORTS]);
  await close(p);
});
test('what an earlier run or an earlier version left behind is taken out at the start', async () => {
  const p = await open({
    files: {
      [REPORTS + '/0011223344556677/TEST_Colloquy_Offer_Short-report_v20261225-143205.pdf']: { data: 'JVBERi0' },
      [REPORTS + '/Short-report_DEMO-ONLY.pdf']: { data: 'JVBERi0' }, // where version 0.1.2 put it
    },
  });
  await until(p, () => window.__phone.files.size === 0);
  assert.deepEqual((await phoneHas(p)).folders, []);
  await close(p);
});
test('a share sheet that is closed, and one that fails, leave no file behind and copy nothing', async () => {
  const p = await open();
  await add(p, 'simple assault');
  await tab(p, 'Case');
  await onDay(p); // the client summary waits for a day of the offense
  const go = await preview(p, 'Client summary');
  for (const [on, fails, says] of [
    [true, '', 'The share sheet was closed. Nothing was shared, saved or copied.'],
    [false, 'Share', 'Sharing did not work. Nothing was shared, saved or copied.'],
  ]) {
    await cancel(p, on);
    await fail(p, fails);
    await go.click();
    await until(p, t => document.querySelector('.sheet .notice')?.textContent.trim() === t, says);
    assert.deepEqual(await phoneHas(p), { files: [], folders: [REPORTS] });
    assert.equal(await p.locator('.sheet .notice .link').count(), 0, 'a phone has no downloads to offer');
    assert.deepEqual(await pass(p), []);
  }
  assert.deepEqual(await p.evaluate(() => [window.__phone.shared, window.__phone.copied]), [[], 0]);
  /* The preview is still open, and the next try goes through. */
  await cancel(p, false);
  await fail(p, '');
  await go.click();
  await until(p, () => window.__phone.shared.length === 1);
  await p.waitForSelector('.sheet', { state: 'detached' });
  assert.match(await toast(p), /Client summary made/);
  await close(p);
});
test('a copy that cannot be removed is named, and it goes at the next start or with an erase', async () => {
  const p = await open(),
    LEFT = 'Colloquy: a temporary PDF was not removed (Error)';
  await add(p, 'simple assault');
  await tab(p, 'Case');
  await cancel(p, true);
  await fail(p, 'rmdir');
  await (await preview(p, 'Short report')).click();
  await until(p, () =>
    /A temporary copy is still on this phone/.test(document.querySelector('.sheet .notice')?.textContent),
  );
  const left = (await phoneHas(p)).files;
  assert.equal(left.length, 1);
  await p.locator('.sheet .btn', { hasText: 'Back' }).click();
  await p.waitForSelector('.sheet', { state: 'detached' });
  /* An erase does not call it done while the copy lies there. */
  await tab(p, 'Guide');
  await row(p, 'Privacy and saved data').click();
  await p.locator('.sheet .btn', { hasText: 'Erase saved data' }).click();
  await p.locator('.sheet .btn.red').click();
  await p.waitForSelector('[data-erased=no]');
  assert.match(await words(p.locator('[data-erased=no]')), /Still on this device: a temporary copy of a PDF\./);
  await fail(p, '');
  await p.locator('[data-erased=no] .btn', { hasText: 'Try again' }).click();
  await p.waitForSelector('[data-erased=yes]');
  assert.deepEqual((await phoneHas(p)).files, []);
  await close(p, LEFT, LEFT);
  const q = await open({ files: { [left[0]]: { data: 'JVBERi0' } } });
  await until(q, () => window.__phone.files.size === 0);
  await close(q);
});
test('Back, the cross and the phone’s own Back make no file', async () => {
  const p = await open();
  await add(p, 'simple assault');
  await tab(p, 'Case');
  for (const out of [
    () => p.locator('.sheet .btn', { hasText: 'Back' }).click(),
    () => p.locator('.sheet [aria-label=Close]').click(),
    ...(ios ? [] : [() => p.evaluate(() => window.__phone.tell('backButton'))]),
  ]) {
    await preview(p, 'Full report');
    await out();
    await p.waitForSelector('.sheet', { state: 'detached' });
  }
  assert.deepEqual(await asked(p, 'writeFile|Share'), []);
  await close(p);
});
test('erasing saved data takes out the kept cases and the copies made for sharing', async () => {
  const p = await open();
  await add(p, 'simple assault');
  await tab(p, 'Case');
  await p.fill('.case input[type=text]', 'DEMO ONLY');
  await keepIt(p);
  await onDay(p); // the client summary waits for a day of the offense
  await report(p, 'Client summary');
  const kept = await p.evaluate(() => JSON.stringify(window.__phone.store));
  assert.match(kept, /2701/);
  assert.match(kept, /DEMO ONLY/);
  await tab(p, 'Guide');
  await row(p, 'Privacy and saved data').click();
  await p.locator('.sheet .btn', { hasText: 'Erase saved data' }).click();
  await p.locator('.sheet .btn.red').click();
  await p.waitForSelector('[data-erased=yes]');
  assert.deepEqual(await phoneHas(p), { files: [], folders: [] });
  /* What stays is the number of the erase. */
  assert.deepEqual(await p.evaluate(() => Object.keys(window.__phone.store)), ['gone']);
  assert.match(
    await words(p.locator('[data-erased=yes]')),
    /Downloads, copies you shared, device backups and print-outs are outside the app/,
  );
  await close(p);
});
test('an erase that the phone refuses is not called done, and trying again finishes it', async () => {
  for (const fails of ['Preferences.set', 'Preferences.remove', 'Preferences.(set|remove)']) {
    const p = await open();
    await add(p, 'simple assault');
    await tab(p, 'Case');
    await p.fill('.case input[type=text]', 'DEMO ONLY');
    await keepIt(p);
    await until(p, () => /DEMO ONLY/.test(JSON.stringify(window.__phone.store)));
    await tab(p, 'Guide');
    await row(p, 'Privacy and saved data').click();
    await p.locator('.sheet .btn', { hasText: 'Erase saved data' }).click();
    await fail(p, fails);
    await p.locator('.sheet .btn.red').click();
    await p.waitForSelector('[data-erased]');
    const still = await p.evaluate(() => /DEMO ONLY/.test(JSON.stringify(window.__phone.store))),
      no = p.locator('[data-erased=no]');
    /* Said to be done only where nothing is left and the number of the erase is stored. */
    assert.equal(await no.count(), 1, fails + ': called done');
    if (still) assert.match(await words(no), /Still on this device: /, fails);
    assert.match(await words(no), /delete the app from this phone/);
    await fail(p, '');
    await no.locator('.btn', { hasText: 'Try again' }).click();
    await p.waitForSelector('[data-erased=yes]');
    assert.doesNotMatch(await p.evaluate(() => JSON.stringify(window.__phone.store)), /DEMO|2701/);
    p.trouble.length = 0; // the log names the kind of error, and close() checks that it names nothing else
    await close(p);
  }
});
test('a full phone is said plainly, and the next try works', async () => {
  const p = await open();
  await add(p, 'simple assault');
  await tab(p, 'Case');
  const go = await preview(p, 'Full report');
  await fail(p, 'writeFile');
  await go.click();
  await until(p, () =>
    /did not take the PDF.*may be out of space/.test(document.querySelector('.sheet .notice')?.textContent),
  );
  assert.deepEqual(await p.evaluate(() => window.__phone.shared), []);
  assert.deepEqual(await phoneHas(p), { files: [], folders: [] });
  await fail(p, '');
  await go.click();
  await until(p, () => window.__phone.shared.length === 1);
  assert.ok((await p.evaluate(() => window.__phone.shared[0].size)) > 20000);
  await p.waitForSelector('.sheet', { state: 'detached' });
  await close(p, 'Colloquy: the PDF was not written (Error)');
});
test('Keep on a phone that takes nothing: it says so, keeps the case open, and the next try works', async () => {
  const p = await open({ fails: 'Preferences.set' }),
    line = p.locator('.keeps');
  await add(p, 'simple assault');
  await tab(p, 'Case');
  /* New work asks nothing of the phone's store. */
  assert.match(
    await words(line),
    /* December 27, 2026: the accepted words of decision C02 come first. */
    /^Temporary workspace\. Not kept\. It ends when the app closes, and the phone can close the app while you use another one\./,
  );
  assert.deepEqual(await asked(p, 'Preferences.set'), []);
  await line.locator('.chip', { hasText: 'Keep on this device' }).click();
  await until(p, () =>
    /did not take the case, so it is not kept/.test(document.querySelector('.keeps [role=alert]')?.textContent),
  );
  assert.equal(await line.getAttribute('data-kept'), 'window');
  assert.deepEqual(await p.evaluate(() => window.__phone.store), {});
  await fail(p, '');
  await line.locator('.chip', { hasText: 'Try again to keep it' }).click();
  await p.waitForSelector('.keeps[data-kept=device]');
  assert.match(await p.evaluate(() => JSON.stringify(window.__phone.store)), /2701/);
  /* A change to a kept case that the phone does not take: said at once, still on the screen, and saved by the next try. */
  await fail(p, 'Preferences.set');
  await p.fill('.case input[type=text]', 'DEMO ONLY');
  await until(p, () =>
    /did not save the last change\. It is lost when the app closes\./.test(
      document.querySelector('.toast')?.textContent,
    ),
  );
  const note = p.locator('.notice.stop');
  assert.match(await words(note), /This device did not take the last change\. It is lost when the app closes\./);
  assert.doesNotMatch(await p.evaluate(() => JSON.stringify(window.__phone.store)), /DEMO/);
  await fail(p, '');
  await note.locator('.link', { hasText: 'Try again' }).click();
  await note.waitFor({ state: 'detached' });
  assert.match(await p.evaluate(() => JSON.stringify(window.__phone.store)), /DEMO ONLY/);
  await close(p);
});
test('a phone that lets nothing be read opens all the same, and says that nothing can be kept', async () => {
  const p = await open({ fails: 'Preferences.get|readdir' });
  await add(p, 'simple assault');
  await tab(p, 'Case');
  await until(p, () =>
    /does not let the app read or write its storage\. Nothing can be kept\./.test(
      document.querySelector('.notice.stop')?.textContent,
    ),
  );
  await onDay(p); // the client summary waits for a day of the offense
  assert.ok((await report(p, 'Client summary')).size > 20000);
  await close(p);
});
test('a choice gives a tick, and the tick is started once', async () => {
  const p = await open();
  for (const t of ['Matrix', 'Guide', 'Charges']) await tab(p, t);
  await p.waitForTimeout(60);
  const l = await asked(p, '^Haptics.sel');
  assert.equal(l[0], 'Haptics.selectionStart');
  assert.equal(l.filter(x => x === 'Haptics.selectionStart').length, 1);
  assert.ok(l.length >= 3, l.join());
  await close(p);
});
test('court view keeps the screen on, and lets it sleep again afterwards', async () => {
  const p = await open();
  await add(p, 'simple assault');
  await tab(p, 'Case');
  await p.locator('.act', { hasText: 'Court view' }).click();
  await until(p, () => window.__phone.awake);
  await p.keyboard.press('Escape');
  await until(p, () => !window.__phone.awake);
  await close(p);
});
test('the clock and battery stay readable: light, dark, and by choice', async () => {
  const p = await open({ scheme: 'dark' });
  await until(p, () => window.__phone.bar === 'DARK');
  await tab(p, 'Guide');
  await row(p, 'Appearance').click();
  await p.locator('.sheet button', { hasText: 'Light' }).click();
  await until(p, () => window.__phone.bar === 'LIGHT');
  await close(p);
});
test(
  'an older Android web view keeps the phone’s own icon color',
  async () => {
    const p = await open({
      scheme: 'dark',
      agent:
        'Mozilla/5.0 (Linux; Android 13; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.0.0 Mobile Safari/537.36',
    });
    await until(p, () => window.__phone.bar === 'DEFAULT');
    await close(p);
  },
  'android',
);
test('each system is told the truth about its backup, and a phone is not told of windows', async () => {
  const p = await open();
  await tab(p, 'Case');
  const screens = [await words(p.locator('.case'))];
  await add(p, 'simple assault');
  await tab(p, 'Case');
  screens.push(await words(p.locator('.case')));
  await p.locator('[aria-label="Saved cases"]').click();
  screens.push(await words(p.locator('.sheet')));
  await p.locator('.sheet [aria-label=Close]').click();
  await tab(p, 'Guide');
  await row(p, 'Privacy and saved data').click();
  const t = await words(p.locator('.sheet'));
  screens.push(t);
  assert.match(
    t,
    ios ? /A device backup may include them\./ : /They are not in its backup and do not move to a new device\./,
  );
  assert.match(t, /no server, and on its own it sends nothing you type or choose\./);
  assert.match(
    t,
    /stay in the app and end when the app closes\. The phone can close the app while you use another one\./,
  );
  await p.locator('.sheet .btn', { hasText: 'Erase saved data' }).click();
  screens.push(await words(p.locator('.sheet')));
  for (const s of screens) assert.doesNotMatch(s, /window|browser|reload/i);
  await close(p);
});
test(
  'Back closes one thing at a time, then leaves the app',
  async () => {
    const p = await open(),
      back = () => p.evaluate(() => window.__phone.tell('backButton')),
      home = () => p.evaluate(() => window.__phone.home);
    await add(p, 'simple assault');
    await tab(p, 'Case');
    await p.locator('.line-main').first().click();
    await p.waitForSelector('.detail');
    await p.locator('.detail button.row').first().click();
    await p.waitForSelector('.sheet');
    await back();
    await p.waitForSelector('.sheet', { state: 'detached' });
    assert.equal(await p.locator('.detail').count(), 1);
    await back();
    await p.waitForSelector('.detail', { state: 'detached' });
    await p.locator('.act', { hasText: 'Court view' }).click();
    await p.waitForSelector('.court');
    await back();
    await p.waitForSelector('.court', { state: 'detached' });
    await back();
    await p.waitForSelector('input[type=search]');
    assert.equal(await p.inputValue('input[type=search]'), 'simple assault');
    await back();
    await until(p, () => document.querySelector('input[type=search]').value === '');
    assert.equal(await home(), 0);
    await back();
    await until(p, () => window.__phone.home === 1);
    await close(p);
  },
  'android',
);
test('the tabs step aside for the keyboard, and stay for a hardware keyboard', async () => {
  const p = await open(),
    says = (event, h) =>
      p.evaluate(
        ([e, h]) => window.Capacitor.triggerEvent(e, 'window', h === undefined ? {} : { keyboardHeight: h }),
        [event, h],
      ),
    tabs = p.locator('.tabs');
  await says('keyboardWillShow', 336);
  await tabs.waitFor({ state: 'hidden' });
  await says('keyboardWillHide');
  await tabs.waitFor({ state: 'visible' });
  await says('keyboardWillShow', 0);
  await p.waitForTimeout(60);
  assert.ok(await tabs.isVisible());
  await close(p);
});
test('a tablet on its side keeps its layout, the field and the words while the keyboard is up', async () => {
  const p = await open({ size: 'tablet', framed: true }),
    room = h =>
      p.all.evaluate(h => {
        document.querySelector('iframe').style.height = h ? h + 'px' : '';
      }, h),
    now = () =>
      p.evaluate(() => [
        document.querySelector('.app').classList.contains('wide'),
        document.activeElement === window.__field,
        window.__field.value,
      ]);
  await p.locator('input[type=search]').click();
  await p.evaluate(() => {
    window.__field = document.activeElement;
  });
  await p.all.keyboard.type('simple');
  await room(400);
  await p.waitForTimeout(200);
  assert.deepEqual(await now(), [true, true, 'simple']);
  await p.all.keyboard.type(' assault');
  await p.waitForSelector('.results .line');
  assert.deepEqual(await now(), [true, true, 'simple assault']);
  await room(0);
  await p.waitForTimeout(120);
  assert.deepEqual(await now(), [true, true, 'simple assault']);
  await close(p);
});
test('the text size set on the phone reaches the page', async () => {
  const p = await open({ scale: 1.3 }),
    size = () => p.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize) / 16);
  /* The hidden line in the system’s body font: 17 points is the usual size, 22 is a larger one. */
  if (ios)
    for (const n of [22, 17]) {
      await p.evaluate(n => {
        [...document.querySelectorAll('p[aria-hidden]')].find(x => x.textContent === 'x').style.fontSize = n + 'px';
      }, n);
      await until(
        p,
        n => Math.abs(parseFloat(document.documentElement.style.fontSize || 100) / 100 - n / 17) < 0.01,
        n,
      );
    }
  else assert.ok(Math.abs((await size()) - 1.3) < 0.01, String(await size()));
  await close(p);
});
test('work that was not kept ends with the app, and the phone has nothing of it', async () => {
  const p = await open();
  await add(p, 'simple assault');
  await tab(p, 'Case');
  await p.fill('.case input[type=text]', 'DEMO ONLY');
  await p.locator('.line-main').first().click();
  await p.waitForSelector('.detail');
  await p.waitForTimeout(400);
  const store = await p.evaluate(() => window.__phone.store);
  assert.doesNotMatch(JSON.stringify(store), /DEMO|2701|assault/i);
  await close(p);
  const q = await open({ store });
  await tab(q, 'Case');
  assert.equal(await q.locator('.line-main').count(), 0);
  await close(q);
});
test('the phone may close the app: a kept case and the open charge are there again', async () => {
  const p = await open();
  await add(p, 'simple assault');
  await tab(p, 'Case');
  await keepIt(p);
  await p.locator('.prs button').nth(2).click();
  await p.locator('.line-main').first().click();
  const name = await p.locator('.detail h1').innerText();
  await until(
    p,
    () => /"open":\{/.test(window.__phone.store.place || '') && /"prs":"2"/.test(window.__phone.store.current || ''),
  );
  const store = await p.evaluate(() => window.__phone.store);
  await close(p);
  const q = await open({ store });
  await q.waitForSelector('.detail');
  assert.equal(await q.locator('.detail h1').innerText(), name);
  await tab(q, 'Case');
  /* Changed by hand on December 28, 2026: a case with a score names it on the card with the figures, and a tap opens the row of scores. */
  assert.match(await q.locator('[data-id=case-score]').innerText(), /\b2, assumed/);
  await q.locator('[data-id=case-score]').click();
  assert.equal(
    await q
      .locator('.prs [aria-pressed=true], .prs [aria-checked=true]')
      .first()
      .innerText()
      .then(t => t.trim()),
    '2',
  );
  await close(q);
});
test('a message stays clear of the system bar on a tablet', async () => {
  const p = await open({ size: 'tablet' });
  await p.fill('input[type=search]', 'simple assault');
  await p.locator('.results .line-main').first().click();
  await p.locator('.act', { hasText: 'Add to case' }).click();
  await p.locator('.btn', { hasText: 'Remove from the case' }).click();
  assert.match(await toast(p), /Charge removed/);
  const bar = SIZE.tablet[3],
    [low, room] = await p.evaluate(() => [
      document.querySelector('.toast').getBoundingClientRect().bottom,
      innerHeight,
    ]);
  assert.ok(low <= room - bar, `${low} of ${room}`);
  await close(p);
});

if (SCANS) {
  const scan = async p => {
      await p
        .getByRole('button', { name: /Scan or Import Charges/ })
        .first()
        .click();
      await p.locator('dialog.ci-dialog').waitFor();
    },
    btn = (p, name) => p.locator('dialog.ci-dialog').getByRole('button', { name }),
    shut = async p => {
      await btn(p, 'Close').first().click();
      if (await p.locator('.ci-sure').count()) await btn(p, 'Close').last().click();
      await p.locator('dialog.ci-dialog').waitFor({ state: 'detached' });
    };
  test(
    'iPhone page scanner: its pages come over one at a time, are given up, and are read into the case',
    async () => {
      const p = await open();
      await p.evaluate(l => (window.__phone.scan = l), PAGES);
      await scan(p);
      assert.deepEqual(await asked(p, 'PageScanner'), [], 'nothing opens before a tap');
      await btn(p, 'Take photos').click();
      await p.locator('.tile').nth(1).waitFor();
      await until(p, () => window.__phone.taken === null);
      assert.deepEqual(await asked(p, 'PageScanner'), [
        'PageScanner.scan',
        'PageScanner.page',
        'PageScanner.page',
        'PageScanner.done',
      ]);
      await p.waitForFunction(() => document.querySelectorAll('.tile img').length === 2, null, { timeout: 60000 });
      await btn(p, 'Read the charges').click();
      await p.locator('.ci-row').nth(1).waitFor({ timeout: 90000 });
      assert.equal(await p.evaluate(() => window.__phone.awake), false, 'the phone may sleep again after the read');
      assert.deepEqual(await phoneHas(p), { files: [], folders: [] }, 'no page is written on the phone');
      /* While pages are held, one note says that a scan is open, and nothing about it. */
      assert.deepEqual(await p.evaluate(() => window.__phone.store), { scan: '1' });
      await shut(p);
      await until(p, () => !Object.keys(window.__phone.store).length);
      assert.equal((await asked(p, 'PageScanner')).at(-1), 'PageScanner.clean', 'copies of chosen files are removed');
      await close(p);
    },
    'ios',
  );
  test(
    'iPhone page scanner: while pages come over nothing else can begin, one that fails is asked for again, and what is missing is named',
    async () => {
      const p = await open(),
        /* The same page with a letter after its end is another file with the same picture. */
        more = (n, t) => Buffer.concat([Buffer.from(PAGES[n], 'base64'), Buffer.from(t)]).toString('base64'),
        four = [PAGES[0], PAGES[1], more(0, 'a'), more(1, 'a')];
      await scan(p);
      await p.locator('dialog input[type=file]').first().setInputFiles('tests/fixtures/complaint/Form-page-1.jpg');
      await p.waitForFunction(() => document.querySelectorAll('.tile img').length === 1, null, { timeout: 60000 });
      await p.evaluate(l => Object.assign(window.__phone, { scan: l, slow: 250, lost: { 1: 1, 2: 2 } }), four);
      await btn(p, 'Take photos').click();
      await p.getByText(/Getting page \d of 4…/).waitFor();
      /* The read cannot start without the pages that are on their way, and a second scan cannot take their place. */
      assert.equal(await p.locator('.ci-in[inert]').count(), 1);
      await p.locator('.ci-busy').waitFor({ state: 'detached' });
      assert.equal(await p.locator('.tile').count(), 4, 'the first photo and three pages of the scan');
      assert.match(
        await p.locator('.ci-error').innerText(),
        /^Page 3 of this scan could not be taken over\. Take it again\.$/,
      );
      assert.deepEqual((await asked(p, 'PageScanner')).filter(c => c === 'PageScanner.scan').length, 1);
      /* Two pages for one that is taken again: the first takes its place, the other follows it. */
      await p.evaluate(
        l => Object.assign(window.__phone, { scan: l, slow: 0, lost: {} }),
        [more(0, 'b'), more(1, 'b')],
      );
      await btn(p, 'Take page 1 again').click();
      await p.locator('.tile').nth(4).waitFor();
      assert.equal(await p.locator('.tile').count(), 5);
      assert.equal(await p.locator('.ci-error').count(), 0);
      await shut(p);
      await close(p, 'Colloquy: a page of the scanner did not come over (Error)');
    },
    'ios',
  );
  test(
    'iPhone page scanner: closed without a page nothing happens, one that cannot start gives way to the camera in the app',
    async () => {
      const p = await open();
      await scan(p);
      await p.evaluate(() => (window.__phone.scan = []));
      await btn(p, 'Take photos').click();
      /* A scan can be lost while Apple's window is open, so the note stands from there on. It goes when nothing came of it. */
      await until(p, () => window.__phone.calls.includes('PageScanner.done'));
      assert.ok((await p.evaluate(() => window.__phone.calls)).some(c => c === 'Preferences.set'));
      await until(p, () => !('scan' in window.__phone.store));
      assert.equal(await p.locator('.tile, .cam').count(), 0);
      await p.evaluate(() => {
        window.__phone.scan = 'The camera is not allowed.';
        Object.defineProperty(MediaDevices.prototype, 'getUserMedia', {
          value: async () => {
            throw new DOMException('', 'NotAllowedError');
          },
        });
      });
      await btn(p, 'Take photos').click();
      await p.getByText(/may not use the camera\. Allow it in the settings/).waitFor();
      await p.locator('.cam').getByRole('button', { name: 'Close' }).click();
      await shut(p);
      await close(p, 'Colloquy: the page scanner did not start (Error)');
    },
    'ios',
  );
  test('the phone ended the app during a scan: the next start says so once, and the note is gone', async () => {
    const p = await open({ store: { scan: '1' } });
    await p
      .getByText('The phone closed the app during a scan. Nothing was added. Take the pages again.')
      .first()
      .waitFor();
    await until(p, () => !('scan' in window.__phone.store));
    await close(p);
  });
  test('the phone’s own Back closes the window for issues first, then asks before the scan is given up', async () => {
    const p = await open();
    await scan(p);
    await p.locator('dialog input[type=file]').first().setInputFiles('tests/fixtures/complaint/Page-1.jpg');
    await p.locator('.tile').waitFor();
    await btn(p, 'Report an issue').click();
    await p.locator('dialog.issue').waitFor();
    if (ios) await p.keyboard.press('Escape');
    else await p.evaluate(() => window.__phone.tell('backButton'));
    await p.locator('dialog.issue').waitFor({ state: 'detached' });
    if (ios) await p.keyboard.press('Escape');
    else await p.evaluate(() => window.__phone.tell('backButton'));
    await p.locator('.ci-sure').waitFor();
    assert.equal(await p.locator('.tile').count(), 1);
    await shut(p);
    assert.equal(await p.evaluate(() => window.__phone.home), 0);
    await close(p);
  });
}
test('a report of an issue goes to the share sheet as text, and stays when that is closed', async () => {
  const p = await open(),
    box = p.locator('dialog.issue');
  await p.locator('.ages [aria-label="Report an issue"]').click();
  await box.getByLabel('What happened?').fill('Something is off.');
  await cancel(p, true);
  await box.getByRole('button', { name: 'Keep and share' }).click();
  await box.getByText('The report was not shared. It is still on this device.').waitFor();
  assert.equal(await box.locator('.is-kept li').count(), 1);
  assert.match(await p.evaluate(() => window.__phone.store.issues), /Something is off/);
  await cancel(p, false);
  await box.getByRole('button', { name: 'Share', exact: true }).click();
  await box.getByText('The report was handed over. It is still on this device.').waitFor();
  assert.deepEqual(await phoneHas(p), { files: [], folders: [] });
  await close(p);
});
test('a report goes to the mail app as one link, and the phone has kept it before that', async () => {
  const p = await open(),
    box = p.locator('dialog.issue'),
    long = 'Off by + 1 & more, 100% '.repeat(150).trim();
  await p.evaluate(() => {
    window.__mails = [];
    addEventListener(
      'click',
      e => {
        const a = e.target.closest?.('a[href^="mailto:"]');
        if (a) window.__mails.push({ href: a.href, kept: window.__phone.store.issues || '' });
      },
      true,
    );
  });
  await p.locator('.ages [aria-label="Report an issue"]').click();
  await box.getByText('Something does not work').click();
  await box.getByLabel('What happened?').fill(long);
  await box.getByRole('button', { name: 'Keep and email' }).click();
  await box
    .getByText('Your mail app should open with the report. It is sent only when you press Send there.')
    .waitFor();
  await box.locator('.is-kept summary').click();
  const [mail, ...more] = await p.evaluate(() => window.__mails),
    shown = await box.locator('.is-kept pre').textContent(),
    u = new URL(mail.href);
  assert.equal(more.length, 0);
  assert.ok(mail.kept.includes(long), 'kept before the mail app opens');
  assert.equal(u.pathname, ADDRESS);
  assert.equal(u.searchParams.get('subject'), 'Colloquy issue: Something does not work');
  assert.equal(u.searchParams.get('body').replace(/\r\n/g, '\n'), shown);
  /* The page stays where it was. */
  assert.equal(await p.locator('.tabs').count(), 1);
  assert.equal(await box.getByLabel('What happened?').inputValue(), '');
  await box.getByRole('button', { name: 'Email', exact: true }).click();
  await p.waitForFunction(() => window.__mails.length === 2);
  /* Two presses, two links, and nothing else left the app. */
  assert.deepEqual(p.away, [mail.href, mail.href]);
  p.away = [];
  await close(p);
});

let failed = 0;
const began = Date.now(),
  queue = [...jobs];
await Promise.all(
  Array.from({ length: 5 }, async () => {
    for (let j; (j = queue.shift()); ) {
      const t = Date.now();
      try {
        await j[1]();
        console.log(`ok    ${sys}  ${j[0]}  ${Date.now() - t} ms`);
      } catch (e) {
        failed++;
        console.log(`FAIL  ${sys}  ${j[0]}\n   ${String(e.message).slice(0, 1800)}`);
      }
    }
  }),
);
console.log(
  `${sys}: ${jobs.length - failed} of ${jobs.length} passed in ${((Date.now() - began) / 1000).toFixed(1)} s`,
);
await browser.close();
srv.close();
process.exit(failed ? 1 : 0);
