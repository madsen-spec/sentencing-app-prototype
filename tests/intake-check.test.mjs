/* Scan or Import Charges without a screen: the pages, the attorney's check and the job that holds both. The reader is a stand-in that answers with what the original Charge Reader 1.8.1 gave for the fictional documents (tests/fixtures/complaint/expected). The reader itself is checked by tests/reader/parity.mjs. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { packet, pictureOf, plainPicture } from '../src/reader/packet.mjs';
import { notesOf, othersOf, restOf } from '../src/reader/notes.mjs';
import { openJob, wordsOf } from '../src/app/intake/job.js';
import * as Q from '../src/app/intake/queue.js';
import * as R from '../src/app/intake/review.mjs';
import { dayNow, keyOf, packetIssue, validDate } from '../src/app/intake/decisions.mjs';

const DIR = 'tests/fixtures/complaint/',
  bytes = f => new Uint8Array(fs.readFileSync(DIR + f)),
  read = f => JSON.parse(fs.readFileSync(`${DIR}expected/${f}.json`, 'utf8')),
  file = (f, name = f) => new File([bytes(f)], name),
  tick = () => new Promise(r => setTimeout(r, 5)),
  settle = async job => {
    for (let i = 0; i < 100 && job.s.items.some(x => ['new', 'busy'].includes(x.state)); i++) await tick();
  };
const GOOD = { short: 1200, sharp: 1, paper: 200, burnt: 0, printed: 20, even: 1 };

/* ---- the pages ---- */
test('a file is known by its first bytes, not by its name', async () => {
  assert.equal((await Q.pageOf(file('Complaint.pdf', 'photo.jpg'), 'photo')).type, 'pdf');
  assert.equal((await Q.pageOf(file('Page-1.jpg', 'scan.pdf'), 'file')).type, 'jpg');
  await assert.rejects(Q.pageOf(new File(['<html>'], 'x.pdf'), 'file'), /Choose a PDF, or pictures/);
  await assert.rejects(Q.pageOf(new File([], 'x.pdf'), 'file'), /empty/);
  await assert.rejects(Q.pageOf(new File([bytes('Page-1.jpg').slice(0, 40)], 'x.jpg'), 'photo'), /damaged/);
});
test('a PDF stands alone, a page stands once, and there are limits', async () => {
  const pdf = await Q.pageOf(file('Complaint.pdf'), 'file'),
    a = await Q.pageOf(file('Page-1.jpg'), 'photo'),
    b = await Q.pageOf(file('Page-2.jpg'), 'photo');
  assert.equal(Q.fitsWith([a], [b]).length, 2);
  assert.throws(() => Q.fitsWith([pdf], [a]), /not both/);
  assert.throws(() => Q.fitsWith([a], [{ ...a, id: 'other' }]), /already in the list/);
  assert.throws(
    () =>
      Q.fitsWith(
        Array.from({ length: 20 }, (_, i) => ({ ...a, hash: 'h' + i })),
        [b],
      ),
    /up to 20 pages/,
  );
  assert.throws(() => Q.fitsWith([{ ...a, bytes: { length: 121 * 1024 * 1024 } }], [b]), /larger than 120 MB/);
});
test('what is wrong with a picture is said in words, and strong shadows are evened out first', () => {
  assert.deepEqual(Q.troubles(GOOD), []);
  assert.deepEqual(Q.troubles({ ...GOOD, sharp: 0.1 }), ['blurred']);
  assert.deepEqual(Q.troubles({ ...GOOD, short: 600, paper: 30 }), ['small', 'dark']);
  assert.deepEqual(Q.troubles({ ...GOOD, printed: 0, sharp: 0 }), ['blank']);
  assert.ok(['blurred', 'small', 'dark', 'burnt', 'blank'].every(k => Q.TROUBLE[k]));
  assert.equal(Q.needsLight(GOOD), false);
  assert.equal(Q.needsLight({ ...GOOD, even: 0.5 }), true);
});
test('photos become one PDF, byte for byte, and only a plain upright JPEG goes in untouched', () => {
  const a = bytes('Page-1.jpg'),
    b = bytes('Page-2.jpg'),
    made = packet([a, b]),
    text = Buffer.from(made).toString('latin1');
  assert.ok(text.startsWith('%PDF-1.4') && text.endsWith('%%EOF\n'));
  assert.ok(text.includes(Buffer.from(a).toString('latin1')) && text.includes(Buffer.from(b).toString('latin1')));
  assert.equal(plainPicture(a), true);
  /* the same picture with a note that the camera was held sideways */
  const exif = Uint8Array.from([
      0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1,
      0, 6, 0, 0, 0, 0, 0, 0,
    ]),
    turned = new Uint8Array([...a.slice(0, 2), ...exif, ...a.slice(2)]);
  assert.equal(pictureOf(turned).turn, 6);
  assert.equal(plainPicture(turned), false);
});
test('a photo that holds a second picture is drawn as one page, and gray in 16 bits is refused', async () => {
  const a = bytes('Page-1.jpg'),
    two = new Uint8Array([...a.slice(0, 2), 0xff, 0xe2, 0, 8, 0x4d, 0x50, 0x46, 0, 0, 0, ...a.slice(2)]),
    item = (b, x) => ({ type: 'jpg', bytes: b, corners: null, turn: 0, even: false, ...x });
  assert.equal(pictureOf(two).more, true);
  assert.equal(plainPicture(two), false);
  assert.deepEqual([pictureOf(two).width, pictureOf(two).height], [pictureOf(a).width, pictureOf(a).height]);
  /* alone, and among several */
  assert.deepEqual([Q.needsDrawing(item(a), true), Q.needsDrawing(item(a), false)], [false, false]);
  assert.deepEqual([Q.needsDrawing(item(two), true), Q.needsDrawing(item(two), false)], [true, true]);
  const png = (bits, colors) => {
    const b = new Uint8Array(40),
      v = new DataView(b.buffer);
    b.set([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
    v.setUint32(16, 1700);
    v.setUint32(20, 2200);
    b.set([bits, colors], 24);
    return new File([b], 'page.png');
  };
  await assert.rejects(Q.pageOf(png(16, 0), 'photo'), /16 bits.*JPEG/);
  assert.equal((await Q.pageOf(png(8, 0), 'photo')).type, 'png');
  assert.equal((await Q.pageOf(png(8, 2), 'photo')).type, 'png');
});

/* ---- the check ---- */
const all = x => {
  let r = R.begin(x);
  for (const e of r.entries) r = R.check(r, e.id);
  x.candidates.forEach((_, i) => (r = R.seeArea(r, x, i, true)));
  x.pages.forEach(p => (r = R.finishPage(r, x, p.page)));
  return r;
};
test('nothing counts as checked by itself, and a page without charges must be finished too', () => {
  const x = read('Complaint.pdf');
  let r = R.begin(x);
  assert.equal(R.isDone(r, x), false);
  assert.equal(R.finishPage(r, x, 1), r, 'a page with open rows cannot be finished');
  for (const e of r.entries) r = R.check(r, e.id);
  r = R.finishPage(r, x, 1);
  assert.deepEqual(r.pages, [1]);
  assert.equal(R.isDone(r, x), false);
  assert.equal(R.isDone(R.finishPage(r, x, 2), x), true);
  assert.equal(R.finished(r, x, '2026-12-27T12:00:00Z').review_steps_complete, false);
});
test('a missing quantity, grade or description is never filled in, and such a row cannot be checked', () => {
  const x = read('Trouble.pdf');
  let r = R.begin(x);
  assert.equal(r.entries.find(e => e.id === 'p1-r2').values.counts, null);
  assert.equal(r.entries.find(e => e.id === 'p1-r1').values.grade, null);
  for (const e of r.entries) r = R.check(r, e.id);
  assert.ok(r.entries.every(e => e.status === 'pending'));
  assert.deepEqual(R.lacks(r.entries[1]), ['counts', 'description']);
  r = R.change(r, 'p1-r2', 'counts', '0');
  assert.equal(r.entries[1].values.counts, null, 'zero is not a quantity');
  r = R.change(r, 'p1-r2', 'counts', 'two');
  assert.equal(r.entries[1].values.counts, null);
  r = R.change(R.change(r, 'p1-r2', 'counts', '1'), 'p1-r2', 'description', 'Recklessly endangering another person');
  r = R.check(r, 'p1-r2');
  assert.equal(r.entries[1].status, 'checked');
  assert.deepEqual(R.changed(x, r.entries[1]), ['counts', 'description']);
});
test('any change opens the row and the page again, and the first reading stays beside it', () => {
  const x = read('Complaint.pdf'),
    before = JSON.stringify(x);
  let r = all(x);
  r = R.change(r, 'p1-r1', 'counts', '3');
  assert.equal(r.entries[0].status, 'pending');
  assert.deepEqual(r.pages, [2]);
  assert.equal(R.isDone(r, x), false);
  assert.deepEqual(R.changed(x, r.entries[0]), ['counts']);
  r = R.reset(r, x, 'p1-r1');
  assert.equal(r.entries[0].values.counts, 2);
  assert.equal(JSON.stringify(x), before);
});
/* Until December 28, 2026, a row stayed out only with a reason. Now it is skipped with none. */
test('a row that was read is skipped with no reason, one that was added is simply taken away', () => {
  const x = read('Complaint.pdf');
  let r = R.begin(x);
  r = R.skip(r, 'p1-r2');
  assert.equal(r.entries[1].status, 'excluded');
  assert.ok(r.entries[1].note, 'the form of the reader itself asks for a note, so the app writes one');
  const [more, id] = R.add(r, x, 2);
  assert.equal(id, 'added-1');
  assert.equal(more.entries.at(-1).group, x.groups[0].group);
  assert.equal(R.add(more, x, 2)[1], 'added-2');
  assert.equal(R.skip(more, id).entries.length, 2);
});
test('remarks of the reader: words for a person, with places on the page', () => {
  for (const f of fs.readdirSync(DIR + 'expected'))
    for (const row of JSON.parse(fs.readFileSync(`${DIR}expected/${f}`, 'utf8')).charges) {
      for (const n of notesOf(row)) {
        assert.ok(n.title && !/undefined|\[object|_/.test(JSON.stringify([n.title, n.lines])), f + ' ' + n.title);
        for (const p of n.places) assert.ok(p.label && p.box.length === 4 && p.page >= 1);
      }
      for (const field of R.FIELDS) assert.ok(Array.isArray(othersOf(row, field, row[field])));
      assert.ok(restOf(row, []));
    }
});
test('the day of an offense is a real one, from 2024 to today', () => {
  assert.match(dayNow(), /^\d{4}-\d\d-\d\d$/);
  for (const [day, good] of [
    ['2024-01-01', true],
    ['2023-12-31', false],
    ['2026-02-30', false],
    ['2026-12-27', true],
    ['2026-12-28', false],
    ['2062-10-03', false],
    ['10/03/2026', false],
  ])
    assert.equal(validDate(day, '2026-12-27'), good, day);
});
/* Until December 28, 2026, two lists in one document never passed. Now they do, and one number twice on the same paper still does not. */
test('one number twice on one paper does not pass, and the words say what to do', () => {
  const x = read('Complaint.pdf'),
    p = { ...x, charges: x.charges.map(r => ({ ...r, number: '1' })) };
  assert.match(packetIssue(p, x), /Two charges on the complaint have the number 1\. Skip one of them/);
  assert.equal(packetIssue({ ...x, review: {} }, x), '');
});

/* ---- the job: pages, reading, check ---- */
function fake(over = {}) {
  const asked = [];
  let closed = 0;
  const answers = {
    pages: () => ({ total: 2, thumb: bytes('Page-1.jpg') }),
    look: () => ({ quality: GOOD, corners: null, thumb: bytes('Page-1.jpg') }),
    fix: x => ({ bytes: bytes('Page-2.jpg'), thumb: bytes('Page-1.jpg'), quality: GOOD, got: x }),
    read: () => {
      const extraction = read('Complaint.pdf');
      return { sha256: extraction.source_sha256, packed: false, extraction };
    },
    page: () => ({ bytes: bytes('Page-1.jpg') }),
    apply: ({ review }) => ({
      ...structuredClone(review.extraction),
      charges: review.entries
        .filter(e => e.status === 'checked')
        .map(e => ({ ...review.extraction.charges.find(r => r.id === e.id), ...e.values })),
      review: {
        steps_complete: true,
        extraction_version: '1.8.1',
        checked_pages: review.checked_pages,
        checked_candidates: review.checked_candidates,
        excluded_ids: [],
        decisions: Object.fromEntries(review.entries.map(e => [e.id, { status: e.status, changed_fields: [] }])),
      },
    }),
    ...over,
  };
  return {
    asked,
    get closed() {
      return closed;
    },
    reader: {
      ask: (what, x, o = {}) => {
        asked.push([what, x]);
        return new Promise((yes, no) => {
          o.signal?.addEventListener('abort', () => no(new DOMException('Stopped', 'AbortError')));
          Promise.resolve()
            .then(() => answers[what](x, o))
            .then(yes, no);
        });
      },
      close: () => closed++,
    },
  };
}
const start = over => {
  const f = fake(over);
  let painted = 0;
  return Object.assign(f, { job: openJob({ reader: f.reader, paint: () => painted++ }), painted: () => painted });
};
const gone = code => Object.assign(new Error(code), { code });
test('from two photos to checked rows: the order counts, untouched photos go in as they are', async () => {
  const f = start();
  await f.job.add([file('Page-2.jpg'), file('Page-1.jpg')], 'camera');
  await settle(f.job);
  assert.deepEqual(
    f.job.s.items.map(x => x.state),
    ['ready', 'ready'],
  );
  f.job.move(f.job.s.items[1].id, -1);
  await f.job.read();
  const [, x] = f.asked.find(a => a[0] === 'read');
  assert.equal(x.kind, 'pictures');
  assert.deepEqual(
    x.pages.map(b => Buffer.compare(Buffer.from(b), Buffer.from(bytes('Page-1.jpg')))),
    [0, Buffer.compare(Buffer.from(bytes('Page-2.jpg')), Buffer.from(bytes('Page-1.jpg')))],
  );
  assert.equal(f.job.s.phase, 'check');
  assert.deepEqual(
    f.job.s.reading.manifest.map(m => [m.page, m.from, m.turned]),
    [
      [1, 'camera', 0],
      [2, 'camera', 0],
    ],
  );
  f.job.check('p1-r1');
  assert.equal(f.job.s.row, 'p1-r2', 'the next open row opens');
  f.job.check('p1-r2');
  f.job.finish();
  assert.equal(f.job.s.page, 2);
  f.job.finish();
  await f.job.verify();
  assert.equal(f.job.s.phase, 'match');
  /* A change after that takes the match and both confirmations back. */
  f.job.be({ person: true, counsel: true });
  f.job.change('p1-r1', 'counts', '1');
  assert.equal(f.job.s.mapped, null);
  assert.deepEqual(f.job.s.sure, { person: false, counsel: false });
});
test('a correction takes back the line and the day that were chosen for the row, and only for that row', async () => {
  const f = start();
  await f.job.add([file('Complaint.pdf')], 'file');
  await settle(f.job);
  await f.job.read();
  const keys = ['complaint:1/1/p1-r1', 'complaint:1/1/p1-r2'],
    fill = () => keys.forEach(k => f.job.choose(k, { choice: '85', date: '2025-04-08', ok: true }));
  for (const change of [
    j => j.change('p1-r1', 'offense_date', '4/9/2025'),
    j => j.reset('p1-r1'),
    j => j.skip('p1-r1'),
    j => j.rewrite('p1-r1', 'subsection', '(a)(2)'),
  ]) {
    fill();
    change(f.job);
    assert.deepEqual(Object.keys(f.job.s.choices), [keys[1]]);
  }
  assert.deepEqual([f.job.s.phase, f.job.s.page, f.job.s.row], ['check', 1, 'p1-r1']);
  assert.equal(f.job.s.review.entries[0].status, 'pending', 'a row that was written another way is checked again');
});
test('a row entered by hand instead keeps the fields, but the quantity is asked for', async () => {
  const f = start();
  await f.job.add([file('Complaint.pdf')], 'file');
  await settle(f.job);
  await f.job.read();
  f.job.byHand('p1-r1');
  const [old, made] = f.job.s.review.entries;
  assert.deepEqual([old.status, old.note], ['excluded', 'Entered by hand instead']);
  assert.deepEqual([made.id, made.added, made.page, made.group], ['added-1', true, 1, old.group]);
  assert.deepEqual(made.values, { ...old.values, counts: null });
  assert.equal(f.job.s.row, 'added-1');
  assert.deepEqual(R.lacks(made), ['counts']);
  assert.deepEqual(R.sumOf(f.job.s.review), { rows: 2, counts: 1, open: 1 });
  const x = f.job.s.reading.extraction,
    given = R.change(f.job.s.review, 'added-1', 'counts', '2').entries[1];
  assert.equal(R.asItStands(x, given).quantity_basis, 'reviewer_entered');
  assert.equal(R.asItStands(x, f.job.s.review.entries[2]).quantity_basis, 'printed_quantity');
});
test('a row that a person entered by hand never takes the trace of the reading with it', async () => {
  const f = start();
  await f.job.add([file('Complaint.pdf')], 'file');
  await settle(f.job);
  await f.job.read();
  const x = f.job.s.reading.extraction,
    entry = id => f.job.s.review.entries.find(e => e.id === id),
    out = () => f.job.leftOut().map(e => e.id);
  /* What the reader saw stays beside the row that was entered in its place. */
  f.job.byHand('p1-r1');
  assert.equal(f.job.readOf('added-1'), R.rowOf(x, 'p1-r1'));
  assert.equal(f.job.originOf('added-1'), 'p1-r1');
  assert.deepEqual(out(), [], 'the charge is still in');
  /* Skipped, it gives its place back to the row that was read, which is then the skipped one. */
  f.job.skip('added-1');
  assert.equal(entry('added-1'), undefined);
  assert.deepEqual(out(), ['p1-r1']);
  /* The next row that is added stands for nothing that was read. Until December 28, 2026, it got the number of the one that was gone, and what had pointed to that one pointed to it. */
  f.job.addRow();
  assert.equal(f.job.s.review.entries.at(-1).id, 'added-2');
  assert.equal(f.job.readOf('added-2'), null);
  assert.deepEqual(out(), ['p1-r1']);
  /* A row that holds nothing is only taken away. One that holds something is still named at the end. It stays on its page and can come back, which it could not before. */
  f.job.skip('added-2');
  assert.equal(entry('added-2'), undefined);
  assert.equal(out().length, 1);
  f.job.addRow();
  f.job.change('added-3', 'description', 'Harassment');
  f.job.skip('added-3');
  assert.equal(entry('added-3').status, 'excluded');
  assert.deepEqual(
    f.job.leftOut().map(e => [e.page, e.text]),
    [
      [1, entry('p1-r1').values.description],
      [1, 'Harassment'],
    ],
  );
  f.job.reopen('added-3');
  assert.deepEqual([entry('added-3').status, out().length], ['pending', 1], 'one that came back is no longer named');
  f.job.change('added-3', 'description', '');
  f.job.skip('added-3');
  /* Back to the reading: the row entered by hand goes, and the one that was read is open again. */
  f.job.reopen('p1-r1');
  f.job.byHand('p1-r1');
  f.job.reopen('p1-r1');
  assert.deepEqual(
    f.job.s.review.entries.map(e => [e.id, e.status]),
    [
      ['p1-r1', 'pending'],
      ['p1-r2', 'pending'],
    ],
  );
  assert.deepEqual([f.job.s.review.instead, f.job.s.row], [{}, 'p1-r1']);
});
test('back to the pages and on again: the check stays while the pages are the ones that were read', async () => {
  const f = start();
  await f.job.add([file('Page-1.jpg'), file('Page-2.jpg')], 'photo');
  await settle(f.job);
  assert.equal(f.job.same(), false);
  await f.job.read();
  f.job.check('p1-r1');
  f.job.back();
  assert.equal(f.job.s.phase, 'pages');
  assert.equal(f.job.same(), true);
  f.job.on();
  assert.equal(f.job.s.review.entries[0].status, 'checked');
  f.job.back();
  const [first] = f.job.s.items;
  for (let i = 0; i < 4; i++) {
    await f.job.turn(first.id);
    assert.equal(f.job.same(), i === 3, 'four quarter turns are none');
  }
  f.job.move(first.id, 1);
  assert.equal(f.job.same(), false);
});
test('several pages from the scanner for one: the first takes its place, the others follow it', async () => {
  const f = start();
  await f.job.add([file('Page-1.jpg'), file('Page-2.jpg')], 'photo');
  await settle(f.job);
  const [first, second] = f.job.s.items;
  await f.job.add([file('Simulated-photo.jpg'), file('Form-page-1.jpg')], 'scanner', first.id);
  await settle(f.job);
  assert.deepEqual(
    f.job.s.items.map(x => (x.id === second.id ? 'second' : x.from)),
    ['scanner', 'scanner', 'second'],
  );
});
test('a turned page is drawn once more, and a change made meanwhile wins', async () => {
  const f = start();
  await f.job.add([file('Page-1.jpg')], 'photo');
  await settle(f.job);
  const id = f.job.s.items[0].id;
  await Promise.all([f.job.turn(id), f.job.turn(id)]);
  await settle(f.job);
  assert.equal(f.job.s.items[0].turn, 2);
  assert.equal(f.asked.filter(a => a[0] === 'fix').at(-1)[1].turn, 2);
  await f.job.read();
  assert.deepEqual(Buffer.from(f.asked.find(a => a[0] === 'read')[1].pages[0]), Buffer.from(bytes('Page-2.jpg')));
  assert.equal(f.job.s.reading.manifest[0].turned, 180);
});
test('stop: the read ends, nothing is left of it, and it can start again', async () => {
  let n = 0;
  const f = start({
    read: () => (n++ ? { sha256: 'a'.repeat(64), extraction: read('Complaint.pdf') } : new Promise(() => {})),
  });
  await f.job.add([file('Complaint.pdf')], 'file');
  await settle(f.job);
  const run = f.job.read();
  await tick();
  assert.ok(f.job.s.busy);
  f.job.cancel();
  await run;
  assert.equal(f.job.s.busy, null);
  assert.equal(f.job.s.error, '');
  assert.equal(f.job.s.phase, 'pages');
  assert.equal(f.job.s.reading, null);
  await f.job.read();
  assert.equal(f.job.s.phase, 'check');
});
test('an answer that comes after the window closed changes nothing, and everything held is given up', async () => {
  let answer;
  const f = start({ read: () => new Promise(r => (answer = r)) });
  await f.job.add([file('Complaint.pdf')], 'file');
  await settle(f.job);
  const run = f.job.read();
  await tick();
  f.job.close();
  const painted = f.painted();
  answer({ sha256: 'a'.repeat(64), extraction: read('Complaint.pdf') });
  await run;
  await tick();
  assert.equal(f.closed, 1);
  assert.equal(f.painted(), painted);
  assert.deepEqual([f.job.s.items, f.job.s.reading, f.job.s.review], [[], null, null]);
});
test('the phone ends the thread in the background: the same reading keeps the check, another one ends it', async () => {
  for (const same of [true, false]) {
    let reads = 0,
      lost = true;
    const f = start({
      read: () => {
        const extraction = read('Complaint.pdf');
        if (reads++ && !same) extraction.charges[0].counts = 9;
        return { sha256: extraction.source_sha256, extraction };
      },
      page: () => {
        if (!lost) return { bytes: bytes('Page-1.jpg') };
        lost = false;
        throw gone('gone');
      },
    });
    await f.job.add([file('Complaint.pdf')], 'file');
    await settle(f.job);
    await f.job.read();
    f.job.check('p1-r1');
    const shown = await f.job.picture(1).then(
      () => true,
      () => false,
    );
    assert.equal(shown, same);
    assert.equal(reads, 2);
    assert.equal(f.job.s.phase, same ? 'check' : 'pages');
    assert.equal(f.job.s.review?.entries[0].status, same ? 'checked' : undefined);
  }
});
test('while the reader starts again for a page, the person can stop it, and the window is free afterwards', async () => {
  let reads = 0;
  const f = start({
    read: (_, { on }) => {
      const extraction = read('Complaint.pdf');
      if (reads++ === 1) {
        on({ page: 1, total: 2 });
        return new Promise(() => {});
      }
      return { sha256: extraction.source_sha256, extraction };
    },
    page: () => {
      throw gone('gone');
    },
  });
  await f.job.add([file('Complaint.pdf')], 'file');
  await settle(f.job);
  await f.job.read();
  const shown = Promise.allSettled([f.job.picture(1), f.job.picture(2)]);
  await tick();
  assert.deepEqual(f.job.s.busy, { what: 'again', page: 1, total: 2 });
  assert.equal(reads, 2, 'two pages wait for one second reading');
  f.job.cancel();
  assert.deepEqual(
    (await shown).map(x => x.status),
    ['rejected', 'rejected'],
  );
  assert.equal(f.job.s.busy, null);
  assert.equal(f.job.s.phase, 'check');
  assert.equal(f.job.s.error, '');
});
test('each kind of failure has words of its own and never a trace of the document', async () => {
  for (const code of ['files', 'memory', 'source', 'stopped', 'gone']) {
    const f = start({
      read: () => {
        throw gone(code);
      },
    });
    await f.job.add([file('Complaint.pdf')], 'file');
    await settle(f.job);
    await f.job.read();
    assert.equal(f.job.s.error, wordsOf({ code }));
    assert.ok(f.job.s.error.length > 20 && !/undefined|Error/.test(f.job.s.error), f.job.s.error);
    assert.equal(f.job.s.phase, 'pages');
  }
  assert.doesNotMatch(wordsOf(new Error('secret name of a person')), /secret/);
});
test('a reader that answers for another document is refused', async () => {
  const f = start({ apply: ({ review }) => ({ ...review.extraction, source_sha256: 'b'.repeat(64) }) });
  await f.job.add([file('Complaint.pdf')], 'file');
  await settle(f.job);
  await f.job.read();
  f.job.check('p1-r1');
  f.job.check('p1-r2');
  f.job.finish();
  f.job.finish();
  await f.job.verify();
  assert.equal(f.job.s.phase, 'check');
  assert.match(f.job.s.error, /did not return a completed review/);
});
test('a picture that cannot be read is named, and the others stay', async () => {
  const f = start();
  await f.job.add([file('Page-1.jpg'), new File(['text'], 'note.txt'), file('Page-2.jpg')], 'photo');
  await settle(f.job);
  assert.equal(f.job.s.items.length, 2);
  assert.match(f.job.s.error, /Choose a PDF, or pictures/);
  const [first] = f.job.s.items;
  await f.job.add([file('Simulated-photo.jpg')], 'camera', first.id);
  assert.equal(f.job.s.items.length, 2);
  assert.notEqual(f.job.s.items[0].id, first.id, 'the new photo stands in the place of the old one');
  f.job.remove(f.job.s.items[0].id);
  assert.equal(f.job.s.items.length, 1);
});
