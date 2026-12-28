/* Report an issue, without a screen: what a report holds, how it reads, and where it stays. The window itself is checked in tests/reader/ui.mjs and tests/ui.mjs. */
import { test, assert, fs, server, done } from './setup.mjs';
import * as I from '../src/app/issue/issue.mjs';
test.after(done);

const disk = new Map(),
  refuse = { set: false, del: false, quiet: false };
globalThis.localStorage = {
  getItem: k => disk.get(k) ?? null,
  setItem(k, v) {
    if (refuse.set) throw Object.assign(new Error('full'), { name: 'QuotaExceededError' });
    if (!refuse.quiet) disk.set(k, String(v));
  },
  removeItem(k) {
    if (refuse.del) throw new Error('no');
    disk.delete(k);
  },
};
const Kept = await server.ssrLoadModule('/src/app/issue/kept.js');
const KEY = 'colloquy2.issues',
  AT = '2026-12-27T17:00:00.000Z',
  one = (id, o = {}, at = AT) =>
    I.reportOf({ kind: 'figure', text: 'The range looks too low.', facts: ['Colloquy 0.3.0'], ...o }, { id, at });

test('a report holds what was written and the facts it shows, and nothing else', () => {
  const r = one('a1b2c3d4', { expected: ' 12 to 24 months ', charge: '', name: 'Secret', case: { label: 'Secret' } });
  assert.deepEqual(Object.keys(r), ['id', 'at', 'kind', 'text', 'expected', 'facts']);
  assert.doesNotMatch(I.textOf(r), /Secret|undefined|null/);
  assert.match(I.textOf(r), /What was expected:\n12 to 24 months/);
  /* Every value of the report can be read in the text that is shown before it is shared. */
  for (const v of [r.text, r.expected, ...r.facts]) assert.ok(I.textOf(r).includes(v));
});
test('nothing written is no report, and a long text is cut', () => {
  assert.equal(one('x', { text: '  \n ' }), null);
  assert.equal(one('x', { text: 'a'.repeat(9000) }).text.length, I.LONG);
  assert.equal(one('x', { kind: 'nonsense' }).kind, '');
  assert.equal(one('x', { charge: '18 Pa.C.S. § 2705, M-2' }).charge, '18 Pa.C.S. § 2705, M-2');
});
test('the system is named without the model of the device', () => {
  const say = (ua, p) => I.systemOf(ua, p);
  assert.equal(
    say(
      'Mozilla/5.0 (Linux; Android 16; SM-S936U Build/XYZ; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/143.0.7499.34 Mobile Safari/537.36',
      'android',
    ),
    'App for Android, Android 16, Chrome 143',
  );
  assert.equal(
    say('Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)', 'ios'),
    'App for iPhone and iPad, iOS 26.2',
  );
  assert.match(
    say('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/143.0.0.0 Safari/537.36', 'web'),
    /^Web page, Windows/,
  );
});
test('the name of the file says no more than the day', () => {
  assert.equal(I.fileName(one('a1b2c3d4')), 'colloquy-issue-2026-12-27-a1b2c3.txt');
});
test('reports stay on the device, newest first, and each can be deleted. The fifty-first pushes none out', async () => {
  for (let i = 0; i < I.MOST; i++) assert.equal((await Kept.keepReport(one('r' + i))).full, undefined);
  let { list, safe } = await Kept.reports();
  assert.equal(safe, true);
  assert.equal(list.length, I.MOST);
  assert.equal(list[0].id, 'r49');
  assert.equal((await Kept.keepReport(one('more'))).full, true);
  ({ list } = await Kept.reports());
  assert.deepEqual([list.length, list[0].id, list.at(-1).id], [I.MOST, 'r49', 'r0']);
  ({ list } = await Kept.dropReport('r49'));
  assert.equal(list[0].id, 'r48');
  Kept.typed.now = { text: 'half a sentence' };
  assert.equal(await Kept.dropReports(), true);
  assert.equal(disk.has(KEY), false, 'the key itself is gone');
  assert.equal(Kept.typed.now, null, 'and so is what was typed and not kept');
  assert.deepEqual((await Kept.reports()).list, []);
});
test('a device that does not keep it says so, and the report is still in the window', async () => {
  for (const how of ['set', 'quiet']) {
    refuse[how] = true;
    let k = await Kept.keepReport(one('lost-' + how));
    assert.equal(k.safe, false, how);
    assert.equal(k.list[0].id, 'lost-' + how);
    refuse[how] = false;
    k = await Kept.dropReport('lost-' + how);
    assert.deepEqual(k.list, []);
  }
  await Kept.keepReport(one('stays'));
  refuse.del = true;
  assert.equal(await Kept.dropReports(), false, 'an erase that failed is not called done');
  refuse.del = false;
  assert.equal(await Kept.dropReports(), true);
});
test('a second try after an erase that failed leaves a report that was kept since then', async () => {
  const later = new Date(Date.now() + 60000).toISOString(),
    ids = async () => (await Kept.reports()).list.map(r => r.id);
  await Kept.keepReport(one('old'));
  refuse.del = true;
  assert.equal(await Kept.dropReports(), false);
  assert.equal(await Kept.dropReports(true), false, 'still refused');
  refuse.del = false;
  await Kept.keepReport(one('about the erase', {}, later));
  Kept.typed.now = { text: 'half a sentence' };
  assert.equal(await Kept.dropReports(true), true);
  assert.deepEqual(await ids(), ['about the erase']);
  assert.ok(Kept.typed.now, 'and what is being typed');
  /* Nothing old is there any more: the device is not even asked to write. */
  refuse.set = true;
  assert.equal(await Kept.dropReports(true), true);
  refuse.set = false;
  assert.deepEqual(await ids(), ['about the erase']);
  /* The next erase takes everything again. */
  assert.equal(await Kept.dropReports(), true);
  assert.deepEqual([await ids(), Kept.typed.now], [[], null]);
  disk.set(KEY, '{');
  assert.equal(await Kept.dropReports(true), true);
  assert.equal(disk.has(KEY), false);
});
test('a store with something else in it breaks nothing', async () => {
  for (const bad of ['{', '{"a":1}', '[1,null,{"id":"x"}]']) {
    disk.set(KEY, bad);
    assert.deepEqual((await Kept.reports()).list, [], bad);
  }
  disk.delete(KEY);
});
/* The email, chosen on December 27, 2026 as the way a report goes out. */
const read = link => {
  const u = new URL(link);
  return { to: u.pathname, subject: u.searchParams.get('subject'), body: u.searchParams.get('body') };
};
test('the email is the report word for word, and its subject says only what it is about', () => {
  const r = one('m', {
    text: 'Line one & two = 100% + 1?\n\n§ 2702(a)(1) #3 “12–24” <b> \u{1f600}',
    expected: 'x',
    charge: '18 Pa.C.S. § 2705, M-2',
  });
  const link = I.mailOf(r, 'reports@app.example'),
    { to, subject, body } = read(link);
  assert.equal(to, 'reports@app.example');
  assert.equal(subject, 'Colloquy issue: A figure or a rule looks wrong');
  assert.equal(body, I.textOf(r).replace(/\n/g, '\r\n'));
  /* A plus sign or a line break that stands bare is read as something else by some mail apps. */
  assert.match(link, /^mailto:[\w@.]+\?subject=[^&?#+\s]+&body=[^&?#+\s]+$/);
  assert.equal(read(I.mailOf({ ...r, kind: '' }, 'reports@app.example')).subject, 'Colloquy issue');
});
test('a report that is too long for a link gives none, and half a letter at the cut breaks nothing', () => {
  const long = one('l', { text: '\u{1f600}'.repeat(3000), expected: 'a' + '\u{1f600}'.repeat(3000) });
  assert.match(long.expected, /[\ud800-\udbff]$/, 'the cut went through a letter');
  assert.throws(() => encodeURIComponent(long.expected), URIError);
  assert.doesNotThrow(() => decodeURIComponent(I.mailOf(long, 'reports@app.example')));
  assert.equal(I.mailOf(long, 'reports@app.example', 2000), '');
  const short = one('s'),
    link = I.mailOf(short, 'reports@app.example');
  assert.equal(I.mailOf(short, 'reports@app.example', link.length), link);
  assert.equal(I.mailOf(short, 'reports@app.example', link.length - 1), '');
});
test('the address stands in one file and is one plain address', async () => {
  const { ADDRESS } = await import('../src/app/issue/address.js');
  assert.match(ADDRESS, /^[\w.-]+@[\w-]+(\.[\w-]+)+$/);
  const has = fs
    .readdirSync('src', { recursive: true, withFileTypes: true })
    .filter(f => f.isFile() && fs.readFileSync(f.parentPath + '/' + f.name, 'utf8').includes(ADDRESS))
    .map(f => f.name);
  assert.deepEqual(has, ['address.js']);
});
test('the tool sends nothing by itself: it makes no request, and the one link it makes opens only on a press', () => {
  const code = Object.fromEntries(
      fs.readdirSync('src/app/issue').map(f => [f, fs.readFileSync('src/app/issue/' + f, 'utf8')]),
    ),
    count = (f, re) => (code[f].match(re) || []).length;
  for (const f of Object.keys(code)) {
    assert.doesNotMatch(code[f], /https?:|fetch\(|sendBeacon|XMLHttpRequest|WebSocket|clipboard/, f);
    assert.equal(count(f, /mailto:/g), f === 'issue.mjs' ? 1 : 0, f);
  }
  assert.equal(count('Issue.jsx', /openMail\(/g), 1);
  assert.equal(count('Issue.jsx', /mailIt\(/g), 1, 'the button of a kept report');
  assert.match(code['Issue.jsx'], /onClick=\{\(\) => keep\(mailIt\)\}/);
});
