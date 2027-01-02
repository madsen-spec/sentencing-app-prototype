/* Item 20 [D14, D11, D12, B09]. What an erase leaves in the store, what an old window can write back, and what a PDF is called and said to hold before it is made. The storage tests use a store in memory whose keys can be made to refuse a write or a removal. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { M, server, done } from './setup.mjs';
import { base, browser, change, start } from './review/windows.mjs';
import { pdfText } from './review/pdftext.mjs';
/* Everything is loaded before the first test, because the copy of the app closes after the last one. */
const Saved = await server.ssrLoadModule('/src/app/saved.js'),
  { omitted, outputOf } = await server.ssrLoadModule('/src/app/output.js'),
  { leftAside, leftOffPlea } = await server.ssrLoadModule('/src/app/settle.js'),
  { buildReport } = await server.ssrLoadModule('/src/app/report.js');
test.after(done);

const old = (id, label, o = {}) => base({ id, label, updated: 1, ...o }),
  at = (b, key) => JSON.parse(b.disk.get(key) || 'null'),
  labels = b => [...new Set([...(at(b, 'cases') || []), at(b, 'current')].filter(Boolean).map(x => x.label))];

/* ---- [D11] what was on the device before stays there ---- */
test('a case that only “current” holds, as an earlier version left it, goes into the list before another one takes its place', async () => {
  const b = browser(),
    w = b.open('A');
  b.disk.set('cases', JSON.stringify([old('one', 'TEST ONE')]));
  b.disk.set('current', JSON.stringify(old('two', 'TEST TWO')));
  await w.boot();
  w.open = 'one';
  await w.save();
  assert.equal(at(b, 'current').label, 'TEST ONE');
  assert.deepEqual(labels(b).sort(), ['TEST ONE', 'TEST TWO']);
});
test('and when the list has no room for it, “current” is not written over, whether the store says so or not', async () => {
  for (const how of ['full', 'stuck']) {
    const b = browser(),
      w = b.open('A');
    b.disk.set('cases', JSON.stringify([old('one', 'TEST ONE')]));
    b.disk.set('current', JSON.stringify(old('two', 'TEST TWO')));
    await w.boot();
    w.open = 'one';
    w.store[how] = 'cases';
    await w.save();
    assert.deepEqual(labels(b).sort(), ['TEST ONE', 'TEST TWO'], how);
    /* A case that is kept now finds no place either, and is not called kept. */
    w.keep(old('three', 'TEST THREE'));
    w.open = 'three';
    const r = await w.save();
    assert.equal(r.ok, false, how);
    assert.equal(r.got.size, 0, how);
    assert.deepEqual(labels(b).sort(), ['TEST ONE', 'TEST TWO'], how);
    /* With room again, all three are there. */
    w.store[how] = null;
    assert.equal((await w.save()).ok, true);
    assert.deepEqual(labels(b).sort(), ['TEST ONE', 'TEST THREE', 'TEST TWO'], how);
  }
});
test('a list that cannot be read is not written over while there is no room to set it aside', async () => {
  for (const how of ['full', 'stuck']) {
    const b = browser(),
      w = b.open('A');
    b.disk.set('cases', '[{"id":"one","label":"TEST ONE","char');
    await w.boot();
    w.store[how] = 'unread';
    w.keep(old('two', 'TEST TWO'));
    await w.save();
    assert.equal(b.disk.get('cases'), '[{"id":"one","label":"TEST ONE","char', how);
    w.store[how] = null;
    w.edit('two', x => (x.prs = '1'));
    await w.save();
    assert.equal(b.disk.get('unread'), '[{"id":"one","label":"TEST ONE","char', how);
    assert.deepEqual(labels(b), ['TEST TWO'], how);
  }
});

/* ---- [D14] erasing ---- */
const erase = async w => {
    const r = await w.disk.erase();
    w.cases.clear();
    w.dirty.clear();
    return r;
  },
  opened = async (b, name = 'new') => {
    const w = b.open(name);
    await w.boot();
    return [...w.cases.values()].map(x => x.label);
  };
test('an erase takes out every key of the cases, leaves how the app looks, and leaves a number that stops old windows', async () => {
  const [b, w] = await start(['A'], base({ label: 'DEMO ONLY' }));
  for (const [k, v] of Object.entries({
    current: old('demo', 'DEMO ONLY'),
    recents: ['a line'],
    place: { tab: 'case' },
    unread: 'x',
    settings: { theme: 'dark' },
  }))
    b.disk.set(k, JSON.stringify(v));
  assert.deepEqual(await erase(w), { left: [], told: true });
  assert.deepEqual([...b.disk.keys()].sort(), ['gone', 'settings']);
  assert.deepEqual(at(b, 'gone'), { n: 1, ids: [] });
  assert.deepEqual(await opened(b), []);
  /* A second one counts on. */
  await erase(w);
  assert.equal(at(b, 'gone').n, 2);
});
test('each key that will not go is named, no window opens it, and the next save or erase takes it out', async () => {
  for (const key of ['cases', 'current'])
    for (const again of ['erase', 'save']) {
      const [b, w] = await start(['A'], base({ label: 'DEMO ONLY' }));
      b.disk.set('current', b.disk.get('cases').slice(1, -1));
      w.store.stuck = key;
      assert.deepEqual(await erase(w), { left: [key], told: true });
      assert.match(b.disk.get(key), /DEMO ONLY/);
      assert.deepEqual(await opened(b), [], key);
      w.store.stuck = null;
      if (again === 'erase') assert.deepEqual(await erase(w), { left: [], told: true });
      else {
        w.keep(old('two', 'TEST TWO'));
        assert.equal((await w.save()).ok, true);
      }
      assert.doesNotMatch(JSON.stringify([...b.disk]), /DEMO ONLY/, `${key}, ${again}`);
    }
});
test('a store that refuses everything: nothing is called erased, and the case is still there to be erased', async () => {
  const [b, w] = await start(['A'], base({ label: 'DEMO ONLY' }));
  const { set, del } = w.store;
  w.store.set = w.store.del = () => {
    throw new Error('refused');
  };
  const r = await w.disk.erase();
  assert.equal(r.told, false);
  assert.deepEqual(r.left, ['cases']);
  assert.deepEqual(await opened(b), ['DEMO ONLY'], 'a new window can open it, so the screen must not say otherwise');
  Object.assign(w.store, { set, del });
  assert.deepEqual(await erase(w), { left: [], told: true });
  assert.deepEqual(await opened(b, 'next'), []);
});
test('a full store cannot take the number first, so it is written once the cases are gone', async () => {
  const [b, w] = await start(['A'], base({ label: 'DEMO ONLY' })),
    { set } = w.store;
  w.store.set = (k, v) => {
    if (b.disk.has('cases')) throw Object.assign(new Error('full'), { name: 'QuotaExceededError' });
    set(k, v);
  };
  assert.deepEqual(await erase(w), { left: [], told: true });
  assert.equal(at(b, 'gone').n, 1);
});
test('a window with an old copy of the store writes after the erase: its case is never opened and goes with the next save', async () => {
  for (const takesOut of [false, true]) {
    const c = base({ label: 'DEMO ONLY' }),
      [b, w, late] = await start(['A', 'B'], c);
    late.keep(old('two', 'TEST TWO'));
    await late.save();
    w.take();
    late.hold();
    await erase(w);
    late.edit('demo', x => (x.prs = '1'));
    /* Taking a case out as well makes the old window write over the number of the erase. */
    await late.save(takesOut ? ['two'] : []);
    assert.match(b.disk.get('cases'), /DEMO ONLY/, 'the barrier did not make an old window write');
    assert.equal(at(b, 'gone').n, takesOut ? 0 : 1);
    /* The window that erased knows its own number, whatever stands there now. */
    const t = w.take();
    assert.equal(t.got.size, 0);
    assert.equal(w.disk.undone(t.held), true);
    await w.save();
    assert.doesNotMatch(JSON.stringify([...b.disk]), /DEMO ONLY|TEST TWO/);
    assert.equal(at(b, 'gone').n, 1);
    /* The old window hears of it: its cases are lost to the store and said to be so, and not one of its later saves brings them back. */
    late.free();
    late.disk.heard(JSON.stringify({ n: 1, ids: [] }));
    late.dirty.add('demo');
    const r = await late.save();
    /* Every case it still knows of, and not only the one it was about to write. */
    assert.deepEqual([...r.lost].sort(), takesOut ? ['demo'] : ['demo', 'two']);
    assert.doesNotMatch(JSON.stringify([...b.disk]), /DEMO ONLY|TEST TWO/);
  }
});
test('a window that saves nothing but its screen right after the erase learns of it in that step, and brings nothing back', async () => {
  for (const how of ['erased', 'taken out']) {
    const [b, w, other] = await start(['A', 'B'], base({ label: 'DEMO ONLY' }));
    if (how === 'erased') await erase(w);
    else await w.save(['demo']);
    /* The other window has not been told yet. Its save has no change of a case in it. */
    const r = await other.save();
    assert.deepEqual(r.lost, ['demo'], how);
    const t = other.take();
    assert.deepEqual([t.again, t.lost, t.got.size], [[], [], 0], how);
    await other.save();
    assert.doesNotMatch(JSON.stringify([...b.disk]), /DEMO ONLY/, how);
  }
});
test('a new case that is kept after the erase stays through all of this', async () => {
  const [b, w, late] = await start(['A', 'B'], base({ label: 'DEMO ONLY' }));
  late.hold();
  await erase(w);
  w.keep(old('two', 'TEST TWO'));
  await w.save();
  late.edit('demo', x => (x.prs = '1'));
  await late.save();
  assert.equal(b.list().length, 1, 'the barrier did not make an old window write over the list');
  /* The window that wrote it finds it missing and puts it in again. */
  const t = w.take();
  assert.deepEqual(t.again, ['two']);
  w.dirty.add('two');
  await w.save();
  late.free();
  assert.deepEqual(await opened(b), ['TEST TWO']);
  assert.doesNotMatch(JSON.stringify([...b.disk]), /DEMO ONLY/);
});
/* Seen in a browser in one of six runs: the second window had just turned to another page, so it wrote where it was in the moment between the erase and its next look at the store. It then counted the erase as heard, took its case for one that had gone missing, and put it back. */
test('a window that writes something else right after the erase lets go of its cases, and never puts one back', async () => {
  const two = async () => {
      const all = await start(['A', 'B'], base({ label: 'DEMO ONLY' }));
      all[2].keep(old('two', 'TEST TWO'));
      await all[2].save();
      all[1].take();
      return all;
    },
    all = ['demo', 'two'];
  for (const [what, job] of Object.entries({
    'where it was': () => ({ place: { tab: 'case' }, open: 'demo' }),
    'how the app looks': () => ({ settings: { theme: 'dark' }, open: 'demo' }),
    'a case it takes out': () => ({ drop: ['two'], open: 'demo' }),
    'one changed case': late => ({ put: new Map([['demo', late.cases.get('demo')]]), open: 'demo' }),
  })) {
    const [b, w, late] = await two();
    await erase(w);
    const r = await late.disk.commit(() => job(late));
    /* The case that this window took out in the same step is gone by its own doing. */
    assert.deepEqual([...r.lost].sort(), what === 'a case it takes out' ? ['demo'] : all, what);
    const t = late.take();
    assert.deepEqual([t.again, [...t.got], late.disk.has('demo'), late.disk.has('two')], [[], [], false, false], what);
    await late.save();
    assert.deepEqual(await opened(b), [], what);
    assert.doesNotMatch(JSON.stringify([...b.disk]), /DEMO ONLY|TEST TWO/, what);
    /* A case that is kept later is a new one, and it stays. */
    late.keep(old('three', 'TEST THREE'));
    assert.equal((await late.save()).ok, true, what);
    assert.deepEqual(await opened(b, 'next'), ['TEST THREE'], what);
  }
});

/* ---- [B09, D12] what the preview says, and what the PDF then holds ---- */
/* Three lines of the list: aggravated assault, § 2702(a)(1), F-1, gravity score 18; retail theft over $1,000, § 3929(a)(1), F-3, 7; theft by unlawful taking, § 3921(a), F-3. */
const AGG = 98,
  RETAIL = 595,
  THEFT = 430,
  BLANK = { ...base(), id: 'blank', prs: null, charges: [], updated: 0 },
  on = (uid, spec, o = {}) => ({
    uid,
    spec: typeof spec === 'object' ? spec : { offense: spec },
    facts: M.blankFactsOf(),
    own: null,
    ...o,
  }),
  made = (o = {}) => ({ ...structuredClone(BLANK), id: 'c1', label: 'DEMO ONLY', prs: '2', side: 'charged', ...o }),
  AT = new Date(2027, 0, 5, 14, 32, 5),
  says = (kind, c) => outputOf(kind, c, M.caseView(c), AT),
  pages = async (kind, c) => {
    const doc = await buildReport(kind, c, M.caseView(c));
    return pdfText(Buffer.from(doc.output('arraybuffer'))).map(t => t.replace(/\s+/g, ' '));
  };
test('what an offer leaves out of the filed charges is named by the line, and by the number of the count once every count has one', () => {
  const left = (charges, offer) => omitted(made({ charges, offer }));
  assert.deepEqual(left([on('a', AGG)], null), [], 'no offer');
  assert.deepEqual(left([on('a', AGG), on('b', RETAIL)], [on('d', RETAIL), on('e', AGG)]), [], 'the same two');
  assert.deepEqual(left([on('a', AGG), on('b', RETAIL)], [on('d', RETAIL)]), [1]);
  /* The same line filed twice and offered once: one of the two is out. */
  assert.deepEqual(left([on('a', RETAIL), on('b', RETAIL)], [on('d', RETAIL)]), [2]);
  assert.deepEqual(left([on('a', RETAIL), on('b', RETAIL)], [on('d', RETAIL), on('e', RETAIL)]), []);
  assert.deepEqual(left([on('a', AGG), on('b', RETAIL)], []), [1, 2]);
  /* A charge chosen by grade has no line, so its own choice stands for it. */
  const plain = { grade: 'm-1', ogs: '5' };
  assert.deepEqual(left([on('a', plain), on('b', AGG)], [on('d', { ...plain })]), [2]);
  /* With numbers: count 3 is in the offer, and the count of the same line before it is not. */
  const n = (uid, spec, n) => on(uid, spec, { n });
  assert.deepEqual(left([n('a', AGG, 1), n('b', RETAIL, 2), n('c', RETAIL, 3)], [n('d', RETAIL, 3)]), [1, 2]);
  /* A count that was amended keeps its number, so it is not called omitted. */
  assert.deepEqual(left([n('a', AGG, 1), n('b', RETAIL, 2)], [n('d', THEFT, 1), n('e', RETAIL, 2)]), []);
  /* One count without a number: the lines decide again. */
  assert.deepEqual(left([n('a', AGG, 1), n('b', RETAIL, 2)], [on('d', AGG)]), [2]);
});
test('the preview is of the side on the screen: its counts in and out, what the offer drops, the score, the reader and the file', () => {
  const c = made({
      side: 'offer',
      charges: [on('a', AGG), on('b', RETAIL), on('d', THEFT)],
      offer: [on('e', RETAIL), on('f', THEFT, { outcome: 'withdrawn' })],
    }),
    names = l => l.map(x => [x.title, x.under]);
  const offer = says('client', c);
  assert.deepEqual(
    [offer.side, offer.reader, offer.label, offer.file],
    ['Offer', 'The client', 'Client summary', 'TEST_Colloquy_Offer_Client-summary_v20270105-143205.pdf'],
  );
  assert.deepEqual(names(offer.counts.in), [['1. Retail theft', '18 Pa.C.S. § 3929(a)(1)']]);
  assert.deepEqual(names(offer.counts.out), [['2. Theft by unlawful taking', '18 Pa.C.S. § 3921(a)']]);
  assert.equal(offer.omitted, 'Charge 1 as filed is not in the offer.');
  assert.equal(offer.score, '2, assumed, not confirmed');
  const filed = says('full', { ...c, side: 'charged' });
  assert.deepEqual(
    [filed.side, filed.reader, filed.file],
    ['As charged', 'The lawyer', 'TEST_Colloquy_As-charged_Full-report_v20270105-143205.pdf'],
  );
  assert.equal(filed.counts.in.length, 3);
  assert.deepEqual([filed.counts.out, filed.omitted], [[], ''], 'nothing of the offer is said of the other side');
});
test('the score: chosen or not, and whether anyone has checked it', () => {
  const at = (prs, prsBasis) => says('short', made({ prs, prsBasis, charges: [on('a', RETAIL)] })),
    open = x => x.risks.filter(t => /prior record score/i.test(t));
  assert.equal(at('0', '').score, '0, assumed, not confirmed');
  assert.deepEqual(open(at('0', '')), ['The prior record score is assumed. Nobody has checked it.']);
  assert.equal(at('2', 'record').score, '2, checked against the record');
  assert.deepEqual(open(at('2', 'record')), []);
  assert.equal(at(null, '').score, 'Not chosen');
  assert.deepEqual(open(at(null, '')), ['No prior record score is chosen, so the ranges that need one are missing.']);
});
test('the preview names each kind of private answer that shapes the PDF, and none that was not given', () => {
  const at = o => says('client', made({ charges: [on('a', RETAIL)], ...o })).answers;
  assert.deepEqual(at({}), []);
  assert.deepEqual(at({ profile: { gun: false, noncitizen: false } }), [], 'a no is not an answer to hide');
  assert.deepEqual(at({ profile: { gun: true } }), ['owns firearms']);
  assert.ok(at({ profile: { noncitizen: true } }).some(t => /citizen/.test(t)));
  assert.deepEqual(at({ history: { ...base().history, violent: 'some' } }), ['earlier convictions']);
  /* The client's summary prints no day of the case, so it gives none away. The lawyer's reports print them. */
  const days = { offense: '2026-01-02', hearing: '2027-02-03', sentencing: '2027-04-05' };
  for (const k of Object.keys(days)) {
    const dated = { dates: { ...base().dates, [k]: days[k] } };
    assert.deepEqual(at(dated), [], k);
    for (const kind of ['short', 'full'])
      assert.deepEqual(says(kind, made({ charges: [on('a', RETAIL)], ...dated })).answers, ['dates of the case'], k);
  }
  const plea = { ...base().plea, charged: { ...base().plea.charged, terms: 'Made-up terms.' } };
  assert.deepEqual(at({ plea }), ['the terms of the agreement']);
  /* The terms belong to one side, and the other side's PDF does not have them. */
  assert.deepEqual(at({ plea, side: 'offer', offer: [on('b', THEFT)] }), []);
});
/* One count whose line no version ever had. It stands for a line that a later version takes off the list. */
const withGone = (o = {}) => {
  const c = made({ charges: [on('a', AGG), on('b', RETAIL)], ...o }),
    s = JSON.parse(JSON.stringify(Saved.stamp(Saved.pack(c), BLANK)));
  Object.assign(s.charges[1], {
    line: 'A line of an older list',
    rec: {
      id: 'L9999',
      cite: '18 Pa.C.S. § 9999(a)',
      of: '',
      desc: 'Made-up offense',
      cls: 'M-1',
      ogs: '5',
      pog: 'POG1',
    },
  });
  return Saved.unpack(s, BLANK);
};
test('a count that is not calculated is named in the preview and in each PDF, with what that means, and is in no figure', async () => {
  const c = withGone();
  assert.deepEqual([c.charges.length, c.aside.length], [1, 1]);
  const x = says('full', c);
  assert.equal(x.counts.in.length, 1);
  assert.equal(x.counts.aside.length, 1);
  assert.match(x.counts.aside[0].title, /^Retail theft/, 'by the name it was shown under');
  assert.match(x.counts.aside[0].note, /^Not calculated\. This version of the app does not list this line\.$/);
  for (const kind of ['short', 'full', 'client']) {
    const [first, ...rest] = await pages(kind, c),
      all = [first, ...rest].join(' ');
    if (kind === 'client') {
      assert.match(first, /Not covered: Retail theft: [^.]*\. Ask your lawyer about it\./);
      assert.doesNotMatch(all, /Not calculated/);
    } else
      assert.match(
        first,
        /Not calculated: Retail theft: [^.]*\. No figure and no consequence here takes it into account\./,
        kind,
      );
    /* Its own statute, and the longest sentence of its grade (7 years for an F-3), stand nowhere. */
    assert.doesNotMatch(all, /3929|9999|\b27 years/, kind);
  }
  assert.match(leftOffPlea(c), /^Not calculated: Retail theft[^.]*\. This list does not cover it\. Add its nature/);
  /* Without such a count nothing is said. */
  const plain = made({ charges: [on('a', AGG)] });
  assert.deepEqual([leftAside(plain), leftOffPlea(plain), says('full', plain).counts.aside], ['', '', []]);
  for (const kind of ['short', 'client'])
    assert.doesNotMatch((await pages(kind, plain)).join(' '), /Not calculated|Not covered/);
});
test('with an offer, the words say on which side the count is missing, and that the comparison leaves it out', async () => {
  const c = withGone({ offer: [on('d', THEFT)] });
  assert.match(leftAside(c, 'charged'), /^Not calculated as charged: Retail theft[^.]*\. No figure and no consequence/);
  assert.match(
    leftAside(c, 'offer'),
    /^Not calculated as charged: Retail theft[^.]*\. The comparison leaves it out\.$/,
  );
  assert.equal(leftOffPlea(c, 'offer'), '', 'the plea to the offer has all its counts');
  const offer = { ...c, side: 'offer' };
  assert.match(
    (await pages('full', offer))[0],
    /Not calculated as charged: Retail theft[^.]*\. The comparison leaves it out\./,
  );
  assert.match(
    (await pages('client', offer))[0],
    /Not covered as charged: Retail theft[^.]*\. Ask your lawyer about it\./,
  );
});
test('each PDF is of the side that its preview named', async () => {
  const c = made({ charges: [on('a', AGG), on('b', RETAIL)], offer: [on('d', THEFT)] });
  for (const kind of ['short', 'full', 'client']) {
    const filed = (await pages(kind, c)).join(' '),
      offer = (await pages(kind, { ...c, side: 'offer' })).join(' ');
    assert.match(filed, /As charged/, kind);
    assert.match(offer, /Offer/, kind);
    assert.match(filed, /Retail theft/i, kind);
    assert.match(offer, /Theft by unlawful taking/i, kind);
  }
});

/* ---- [D12] nothing that was entered goes into a log or over a network ---- */
test('the app writes to the log in one place, sends nothing of a case, never touches the clipboard, and the phone keeps no log of its calls', () => {
  const files = fs
    .readdirSync('src/app', { recursive: true, withFileTypes: true })
    .filter(f => f.isFile() && /\.jsx?$/.test(f.name))
    .map(f => (f.parentPath + '/' + f.name).replace(/\\/g, '/'));
  assert.ok(files.length > 30, files.length + ' files read');
  const uses = r =>
    files.flatMap(f =>
      fs
        .readFileSync(f, 'utf8')
        .split('\n')
        .filter(l => r.test(l))
        .map(l => f.replace(/^.*src\/app\//, '') + ': ' + l.trim()),
    );
  const log = uses(/\bconsole\s*\./);
  assert.equal(log.length, 1, log.join('\n'));
  assert.match(log[0], /^platform\.js: export const log = \(where, e\)/);
  /* Three requests, and none carries anything. One, only in the public web version (review-19): which version is published at its own address. The other, since December 28, 2026: the empty intake form, a file of the app itself, on the way to a person's downloads. The third, since December 30, 2026: the texts of the statutes and their elements, 14 files of the app itself, one pair for each title of law. */
  assert.deepEqual(
    uses(/\bfetch\(|XMLHttpRequest|sendBeacon|new WebSocket|EventSource|navigator\.clipboard|execCommand/).sort(),
    [
      'form/Form.jsx: const r = await fetch(blank);',
      "law/law-files.js: export const load = f => fetch(f).then(r => (r.ok ? r.json() : Promise.reject(Error(f + ' ' + r.status))));",
      "update.js: const r = await fetch('./version.json', { cache: 'no-store', signal: stop.signal });",
    ],
  );
  assert.match(
    fs.readFileSync('src/app/form/Form.jsx', 'utf8'),
    /^import blank from '\.\/Colloquy-Intake-PA01\.pdf\?url';$/m,
  );
  /* What is fetched there is a file from one of two lists that the build itself writes, never an address made of anything that was typed. */
  assert.deepEqual(
    uses(/^import .*law-files\.js|\bload\(files/).map(l => l.replace(/\s+/g, ' ')),
    [
      "law/load.js: import { load, parts, texts } from './law-files.js';",
      'law/load.js: load(files[path]).catch(e => {',
    ],
  );
  assert.equal(
    fs
      .readFileSync('src/app/law/law-files.js', 'utf8')
      .match(/import\.meta\.glob\('[^']+', \{\s*query: '\?url&no-inline',/g).length,
    2,
  );
  assert.match(fs.readFileSync('src/app/update.js', 'utf8'), /export function look\(\) \{\n  if \(!LOOKS\) return/);
  /* Each call of it passes fixed words. */
  const calls = uses(/(?<!const )\blog\(/);
  assert.ok(calls.length >= 5);
  for (const l of calls) assert.match(l, /\blog\('[^'${}]*', e\)/, l);
  assert.equal(JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8')).loggingBehavior, 'none');
});
