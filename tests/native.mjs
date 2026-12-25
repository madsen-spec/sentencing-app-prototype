/* The built app behind Capacitor's own bridge scripts: WebKit as iPhone and iPad, Chromium as Android. A stand-in answers for the Swift and Java side,
   so this checks what the page asks of the phone and what it does with the answers. It is not a device: share sheets, haptics and keyboards are only recorded.
   Needs a fresh `npm run build`. usage: node tests/native.mjs [ios|android] [only-regex]   With no system, both run side by side. */
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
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
  T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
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
  Filesystem: ['readdir', 'writeFile', 'deleteFile'],
  Haptics: ['impact', 'selectionStart', 'selectionChanged'],
  Preferences: ['get', 'set', 'remove'],
  Share: ['share'],
  SplashScreen: ['hide'],
  KeepAwake: ['keepAwake', 'allowSleep'],
  SystemBars: ['setStyle'],
  ...(ios ? {} : { TextScale: ['get'] }),
};
/* width, height, and the room the system bars take */
const SIZE = {
  phone: ios ? [402, 874, 62, 34] : [412, 915, 30, 24],
  tablet: ios ? [1180, 820, 24, 20] : [1280, 800, 24, 48],
};

/* Runs in the page before the app. */
const phone = ({ ios, plugins, store, bars, scale, fails }) => {
  window.Capacitor = { DEBUG: false, isLoggingEnabled: false, Plugins: {} };
  window.WEBVIEW_SERVER_URL = location.origin;
  window.CapacitorNativeConfig = { cookiesEnabled: false, httpEnabled: false };
  const N = (window.__phone = {
      calls: [],
      files: new Map(),
      store,
      shared: [],
      fails,
      splash: true,
      awake: false,
      bar: null,
      home: 0,
      ahead: 0,
    }),
    ears = {},
    clock = Date.now.bind(Date);
  Date.now = () => clock() + N.ahead;
  const wait = ms => new Promise(r => setTimeout(r, ms)),
    at = o => o.directory + '/' + o.path,
    uri = k => 'file:///data/' + k;
  const does = {
    'Filesystem.readdir': async o => {
      await wait(2);
      const d = at(o) + '/',
        l = [...N.files].filter(([k]) => k.startsWith(d));
      if (!l.length && !N.folder) throw new Error('No such folder');
      return {
        files: l.map(([k, f]) => ({
          name: k.slice(d.length),
          type: 'file',
          size: f.data.length,
          mtime: f.mtime,
          uri: uri(k),
        })),
      };
    },
    /* As on a phone: the file is opened, then filled. If it is deleted in between, the writing still ends without an error and the file is gone. */
    'Filesystem.writeFile': async o => {
      N.folder = true;
      const f = N.files.get(at(o)) || {};
      f.data = '';
      N.files.set(at(o), f);
      await wait(12);
      f.data = o.data;
      f.mtime = Date.now();
      return { uri: uri(at(o)) };
    },
    'Filesystem.deleteFile': async o => {
      await wait(1);
      if (!N.files.delete(at(o))) throw new Error('No such file');
    },
    'Share.share': async o => {
      await wait(15);
      N.shared.push(
        ...o.files.map(u => {
          const f = N.files.get(u.replace('file:///data/', ''));
          return { name: u.split('/').pop(), size: f ? f.data.length : 0, head: f ? atob(f.data.slice(0, 8)) : '' };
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
async function open({ size = 'phone', scheme = 'light', store = {}, agent, scale, fails = '', framed } = {}) {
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
    away = [];
  page.on('pageerror', e => trouble.push(e.message));
  page.on('console', m => m.type() === 'error' && trouble.push(m.text()));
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
    })});${bridge}`,
  });
  await page.goto(url + (framed ? '/host' : ''));
  const p = framed
    ? page.frames().find(f => f !== page.mainFrame()) || (await page.waitForEvent('frameattached'))
    : page;
  await p.waitForSelector('.tabs');
  return Object.assign(p, { all: page, trouble, away });
}
async function close(p) {
  assert.deepEqual(p.trouble, [], 'page errors');
  assert.deepEqual(p.away, [], 'requests that left the device');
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
const report = async (p, label) => {
  const n = await p.evaluate(() => window.__phone.shared.length);
  await p.locator('.outputs button.row', { hasText: label }).click();
  await until(p, n => window.__phone.shared.length > n, n);
  return p.evaluate(() => window.__phone.shared.at(-1));
};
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
test('a report is on the device before it is shared, and an old copy is cleared at the next report', async () => {
  const p = await open();
  await add(p, 'simple assault');
  await tab(p, 'Case');
  const whole = x => assert.ok(x.size > 20000 && x.head.startsWith('%PDF-'), JSON.stringify(x)),
    later = () =>
      p.evaluate(() => {
        window.__phone.ahead += 11 * 60000;
      });
  whole(await report(p, 'Full report'));
  await later();
  whole(await report(p, 'Full report'));
  assert.equal(await p.evaluate(() => window.__phone.files.size), 1); // the same name again, after the old copy may be cleared
  await later();
  const x = await report(p, 'Client summary');
  whole(x);
  assert.deepEqual(await p.evaluate(() => [...window.__phone.files.keys()].map(k => k.split('/').pop())), [x.name]);
  await close(p);
});
test('erasing saved data also clears the copies made for sharing', async () => {
  const p = await open();
  await add(p, 'simple assault');
  await tab(p, 'Case');
  await report(p, 'Client summary');
  await until(p, () => /Simple assault|2701/i.test(window.__phone.store.current || ''));
  await tab(p, 'Guide');
  await row(p, 'Privacy and saved data').click();
  await p.locator('.sheet .btn', { hasText: 'Erase' }).click();
  await p.locator('.sheet .btn.red').click();
  await until(p, () => window.__phone.files.size === 0 && !/2701/.test(JSON.stringify(window.__phone.store)));
  await close(p);
});
test('a full phone is said plainly, and the next try works', async () => {
  const p = await open();
  await add(p, 'simple assault');
  await tab(p, 'Case');
  await p.evaluate(() => {
    window.__phone.fails = 'writeFile';
  });
  await p.locator('.outputs button.row', { hasText: 'Full report' }).click();
  await until(p, () => /could not be made/.test(document.querySelector('.toast')?.textContent));
  assert.equal(p.trouble.length, 1);
  p.trouble.length = 0; // the app logs the reason
  await p.evaluate(() => {
    window.__phone.fails = '';
  });
  assert.ok((await report(p, 'Full report')).size > 20000);
  await close(p);
  const q = await open({ fails: 'Preferences.set' });
  await q.fill('input[type=search]', 'simple assault');
  await until(q, () => window.__phone.calls.filter(c => c === 'Preferences.set').length >= 5);
  await q.waitForTimeout(80);
  assert.equal(await q.locator('.toast').count(), 0, 'nothing to lose yet');
  /* Tapped from inside the page, so a slow computer changes nothing. */
  const says = await q.evaluate(async () => {
    const N = window.__phone,
      FULL = /could not save the case/,
      text = () => document.querySelector('.toast')?.textContent || '',
      tap = i => document.querySelectorAll('.results .add')[i].click(),
      pause = ms => new Promise(r => setTimeout(r, ms)),
      out = {};
    const seen = async re => {
      for (let i = 0; i < 350; i++) {
        if (re.test(text())) return true;
        await pause(20);
      }
      return 'last seen: ' + text();
    };
    tap(0);
    out.warned = await seen(FULL);
    tap(1);
    out.covered = await seen(/Added as charge 2/);
    out.again = await seen(FULL);
    N.ahead += 3000;
    const n = N.calls.length;
    tap(2);
    out.third = await seen(/Added as charge 3/);
    for (let i = 0; i < 350 && N.calls.length < n + 5; i++) await pause(20);
    await pause(80);
    out.quiet = !FULL.test(text());
    N.ahead += 61000;
    tap(3);
    out.later = await seen(FULL);
    return out;
  });
  assert.deepEqual(says, { warned: true, covered: true, again: true, third: true, quiet: true, later: true });
  await close(q);
});
test('saved data that cannot be read, and a share sheet that is closed, stop nothing', async () => {
  const p = await open({ fails: 'Preferences.get|readdir' });
  await add(p, 'simple assault');
  await tab(p, 'Case');
  await p.evaluate(() => {
    window.__phone.fails = 'Share';
  });
  await p.locator('.toast').waitFor({ state: 'detached' });
  const row = p.locator('.outputs button.row', { hasText: 'Client summary' });
  await row.click();
  await until(p, () => window.__phone.calls.includes('Share.share'));
  await p.waitForTimeout(80);
  assert.equal(await p.locator('.toast').count(), 0);
  await p.evaluate(() => {
    window.__phone.fails = '';
  });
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
test('each system is told the truth about its backup', async () => {
  const p = await open();
  await tab(p, 'Guide');
  await row(p, 'Privacy and saved data').click();
  assert.match(
    await p.locator('.sheet').innerText(),
    ios ? /A device backup may include them\./ : /They are not in its backup and do not move to a new device\./,
  );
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
test('the phone may close the app: the case and the open charge are there again', async () => {
  const p = await open();
  await add(p, 'simple assault');
  await tab(p, 'Case');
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
  await add(p, 'simple assault');
  assert.match(await toast(p), /Added as charge 1/);
  const bar = SIZE.tablet[3],
    [low, room] = await p.evaluate(() => [
      document.querySelector('.toast').getBoundingClientRect().bottom,
      innerHeight,
    ]);
  assert.ok(low <= room - bar, `${low} of ${room}`);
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
