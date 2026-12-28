/* Which lines a checked row is offered, with the real list, and what becomes of the questions when the reader's thread ends. */
import { test, assert, server, done } from './setup.mjs';
import { linesNear, optionsFor } from '../src/app/intake/decisions.mjs';
import { openReader } from '../src/reader/client.js';
import { broken, failed } from '../src/reader/failed.mjs';
test.after(done);
const { catalog, lineText } = await server.ssrLoadModule('/src/app/intake/lines.js');

const printed = e => /^(\d+) (?:Pa\.C\.S\.|P\.S\.) § ([\d.-]+[a-z]?)((?:\([\w.-]+\))*)$/i.exec(e.cite),
  asRow = e => {
    const [, title, section, subsection] = printed(e);
    return {
      title,
      section,
      subsection: subsection || null,
      grade: e.cls === 'Summary' ? 'S' : e.cls.replace(/\^\d+$/, '').replace('-', ''),
      description: 'As printed',
    };
  };
const usable = catalog().filter(e => printed(e) && e.cls);

test('every line that has one citation and a grade is offered for just that citation and grade', () => {
  assert.ok(usable.length > 2700, String(usable.length));
  const rest = catalog().filter(e => !usable.includes(e));
  /* The others cite a whole act, or have no grade. They are added by hand. */
  assert.ok(rest.length < 40, rest.map(e => e.cite + ' ' + e.cls).join('; '));
  const by = new Map();
  for (const e of usable) {
    const k = JSON.stringify(asRow(e));
    by.set(k, [...(by.get(k) || []), e]);
  }
  let checked = 0;
  for (const [k, l] of by) {
    if (checked++ % 7) continue;
    assert.deepEqual(new Set(optionsFor(JSON.parse(k), usable).map(e => e.id)), new Set(l.map(e => e.id)), k);
  }
});
test('no two lines that are offered together look the same', () => {
  const by = new Map();
  for (const e of usable) {
    const k = JSON.stringify(asRow(e)),
      { title, more } = lineText(e);
    by.set(k, [...(by.get(k) || []), title + ' | ' + more]);
  }
  const same = [...by].filter(([, l]) => new Set(l).size !== l.length);
  assert.deepEqual(same, []);
});
test('a summary offense and the lines of a long section', () => {
  const own = usable.filter(e => e.cls === 'Summary');
  assert.ok(own.length > 3);
  for (const e of own)
    assert.ok(
      optionsFor(asRow(e), catalog()).some(x => x.id === e.id),
      e.cite,
    );
  const near = linesNear({ title: '18', section: '2702', grade: 'F1' }, catalog());
  assert.ok(near.length > 3);
  assert.equal(near[0].cls.startsWith('F-1'), true);
  assert.equal(new Set(near.map(e => e.cite + e.cls)).size, near.length);
});

/* ---- the thread ---- */
class Fake {
  static all = [];
  constructor() {
    this.got = [];
    Fake.all.push(this);
  }
  postMessage(m) {
    this.got.push(m);
  }
  terminate() {
    this.over = true;
  }
}
const wait = () => new Promise(r => setTimeout(r, 0));
test('only the question that ended the thread fails. The others are asked again, in the same order', async () => {
  globalThis.Worker = Fake;
  globalThis.document = { baseURI: 'https://localhost/' };
  Fake.all = [];
  const reader = openReader(),
    all = ['look', 'fix', 'pages'].map((what, i) => reader.ask(what, { bytes: i }));
  const [first] = Fake.all,
    ids = first.got.slice(1).map(m => m.id);
  first.onmessage({ data: { id: ids[0], done: 'one' } });
  first.onmessage({ data: { id: ids[1], failed: 'memory' } });
  assert.equal(await all[0], 'one');
  await assert.rejects(all[1], e => e.code === 'memory');
  assert.equal(first.over, true);
  const second = Fake.all[1];
  assert.deepEqual(
    second.got.slice(1).map(m => [m.id, m.what, m.bytes]),
    [[ids[2], 'pages', 2]],
  );
  /* An answer that the old thread still sends counts for nothing. */
  first.onmessage({ data: { id: ids[2], done: 'late' } });
  let told = false;
  all[2].then(
    () => (told = true),
    () => {},
  );
  await wait();
  assert.equal(told, false);
  second.onmessage({ data: { id: ids[2], failed: 'source' } });
  await assert.rejects(all[2], e => e.code === 'source');
  assert.equal(Fake.all.length, 2, 'a document that cannot be read ends no thread');
  reader.close();
  delete globalThis.Worker;
  delete globalThis.document;
});
test('a thread that never starts fails every question once and does not go round in circles', async () => {
  globalThis.Worker = Fake;
  globalThis.document = { baseURI: 'https://localhost/' };
  Fake.all = [];
  const reader = openReader(),
    all = [1, 2, 3].map(n => reader.ask('look', { bytes: n }));
  for (let i = 0; i < Fake.all.length && i < 9; i++) Fake.all[i].onerror({ preventDefault() {} });
  for (const p of all) await assert.rejects(p, e => e.code === 'stopped');
  assert.equal(Fake.all.length, 3);
  reader.close();
  delete globalThis.Worker;
  delete globalThis.document;
});
test('what went wrong: a bad document, no memory and a stopped engine are three things', () => {
  const py = (type, message = '') => Object.assign(new Error(message), { type }),
    say = (e, ours = 'source') => failed(e, ours).code;
  assert.equal(say(py('InputError', 'PDF cannot be opened.')), 'source');
  assert.equal(say(py('InputError'), 'review'), 'review');
  assert.equal(say(py('UnidentifiedImageError')), 'source');
  assert.equal(say(py('MemoryError')), 'memory');
  assert.equal(say(py('_ArrayMemoryError')), 'memory');
  assert.equal(say(new Error('not enough memory for this PDF')), 'memory');
  assert.equal(say(new Error('Aborted(OOM). Build with -sASSERTIONS')), 'stopped');
  assert.equal(say(new Error('unreachable')), 'stopped');
  assert.equal(say(Object.assign(new Error('x'), { code: 'files' })), 'files');
  const pages = (...flags) => broken({ pages: [{ flags: ['visual_check_required'] }, { flags }] });
  assert.equal(pages(), '');
  assert.equal(pages('page_error_ValueError'), '', 'the reader marks such a page itself');
  assert.equal(pages('page_error_MemoryError'), 'memory');
  assert.equal(pages('page_error_JsException'), 'stopped');
  assert.equal(pages('ocr_unavailable'), 'stopped');
});
test('an engine that is refused memory three times in a row is noticed, also when it says nothing itself', async () => {
  const { forgetRefused, refused } = await import('../src/reader/refused.mjs'),
    a = new WebAssembly.Memory({ initial: 1, maximum: 4 }),
    b = new WebAssembly.Memory({ initial: 1, maximum: 4 }),
    no = m => assert.throws(() => m.grow(9), RangeError);
  assert.equal(a.grow(1), 1, 'a growth that is granted answers as before');
  /* An engine asks for less and gets it: nothing is wrong. */
  no(a);
  no(a);
  a.grow(1);
  no(a);
  no(b);
  no(b);
  assert.equal(refused(), false);
  no(b);
  assert.equal(refused(), true);
  forgetRefused();
  assert.equal(refused(), false);
  no(b);
  assert.equal(refused(), false, 'every question begins at zero');
});
