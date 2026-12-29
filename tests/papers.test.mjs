/* One PDF with several papers of one case: which rows stand for the same charge, and what becomes of them up to the counts in a case. The readings are those of the original Charge Reader 1.8.1 for fictional documents (tests/fixtures/complaint/packets.py). Since December 28, 2026, a charge that several papers print is listed once. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../src/app/intake/papers.mjs';
import * as R from '../src/app/intake/review.mjs';
import { buildBatch, keyOf } from '../src/app/intake/decisions.mjs';
import { C, D, N, doc, listed, read, settle, start, to } from './papers-kit.mjs';

test('a complaint, a hearing notice and a docket sheet in one PDF: each charge is listed once', () => {
  for (const f of ['Packet.pdf', 'Packet-scanned.pdf']) {
    const x = read(f),
      left = x.charges.filter(r => listed(x).includes(r.id));
    assert.equal(x.charges.length, 14, f);
    assert.deepEqual(
      left.map(r => [r.group, r.section, r.counts]),
      [
        [C, '2701', 2],
        [C, '2706', 1],
        [C, '2705', 1],
        [C, '2709', 1],
        /* The docket sheet has one charge more. It is not lost. */
        [D, '5503', 1],
      ],
      f,
    );
    assert.equal(R.sumOf(R.begin(x)).counts, 6, 'both counts of simple assault are there');
  }
});
test('the same offense twice on one paper is two charges', () => {
  assert.equal(
    listed(
      doc([
        [C, 1, '2701', '(a)(1)', 'M2', { number: '1' }],
        [C, 1, '2701', '(a)(1)', 'M2', { number: '2' }],
      ]),
    ).length,
    2,
  );
  /* And their lines on the docket sheet go one to each. */
  const x = doc([
    [C, 1, '2701', '(a)(1)', 'M2', { number: '1' }],
    [C, 1, '2701', '(a)(1)', 'M2', { number: '2' }],
    [D, 2, '2701', 'A1', 'M2'],
    [D, 2, '2701', 'A1', 'M2'],
  ]);
  assert.deepEqual(to(x), { r3: 'r1', r4: 'r2' });
  /* A docket sheet alone: two lines, two counts. */
  assert.equal(
    listed(
      doc([
        [D, 1, '2701', 'A1', 'M2'],
        [D, 1, '2701', 'A1', 'M2'],
      ]),
    ).length,
    2,
  );
});
test('another subsection, another offense or an attempt is a charge of its own', () => {
  const x = doc([
    [C, 1, '2701', '(a)(1)', 'M2'],
    [D, 2, '2701', 'A1', 'M2'],
    [D, 2, '2701', 'A3', 'M2'],
    [D, 2, '2702', 'A1', 'F1', { description: 'Aggravated Assault' }],
    [D, 2, '901', 'A', 'M2', { description: 'Criminal Attempt - Simple Assault' }],
  ]);
  assert.deepEqual(to(x), { r2: 'r1' });
});
test('a paper that comes first in the file does not have to come first in the list', () => {
  const x = doc([
    [D, 1, '2701', 'A1', 'M2'],
    [N, 2, '2701', 'A1', null, { counts: null }],
    [C, 3, '2701', '(a)(1)', 'M2'],
  ]);
  assert.deepEqual(listed(x), ['r3']);
});
test('a grade or a subsection that one paper lacks or gives otherwise is the same charge, and it is said', () => {
  const x = doc([
      [C, 1, '2706', '(a)(1)', 'M1', { description: 'Terroristic Threats' }],
      [
        D,
        2,
        '2706',
        'A1',
        'F3',
        { description: 'Terroristic Threats', offense_date: '07/15/2026', disposition: 'Withdrawn' },
      ],
      [N, 3, '2706', null, null, { description: 'Terroristic Threats', counts: null }],
    ]),
    same = P.foldsOf(x);
  assert.deepEqual(listed(x), ['r1']);
  const [docket, notice] = P.besideOf(x, same, 'r1', x.charges[0]);
  assert.deepEqual(
    [docket.name, docket.pages, docket.grade, docket.subsection, docket.dates, docket.dispositions],
    ['docket sheet', [2], ['F3'], [], ['07/15/2026'], ['Withdrawn']],
  );
  assert.deepEqual([notice.grade, notice.subsection, notice.more], [[], [], 0]);
});
test('more lines on the docket sheet than counts on the complaint: one charge, and the number is said', () => {
  const x = doc([[C, 1, '2701', '(a)(1)', 'M2'], ...[1, 2, 3].map(() => [D, 2, '2701', 'A1', 'M2'])]),
    [b] = P.besideOf(x, P.foldsOf(x), 'r1', x.charges[0]);
  assert.deepEqual(listed(x), ['r1']);
  assert.deepEqual([b.listed, b.mine, b.more], [3, 1, 2]);
  /* Fewer lines say nothing where a number is missing in the docket sheet: a line may not have been read. */
  const y = doc([
    [C, 1, '2701', '(a)(1)', 'M2', { counts: 2 }],
    [D, 2, '2701', 'A1', 'M2'],
  ]);
  assert.equal(P.besideOf(y, P.foldsOf(y), 'r1', y.charges[0])[0].more, -1);
  y.groups[1].flags = ['sequence_gap'];
  assert.equal(P.besideOf(y, P.foldsOf(y), 'r1', y.charges[0])[0].more, 0);
});
test('a page that is there twice is one page', () => {
  const x = read('Twice.pdf'),
    same = P.foldsOf(x);
  assert.ok(Object.values(same).length && Object.values(same).every(s => s.copy));
  assert.equal(listed(x).length, x.charges.length / 2);
});
test('two cases in one PDF: the same offense in both is two charges', () => {
  const rows = [
      [C, 1, '2701', '(a)(1)', 'M2'],
      [D, 2, '2701', 'A1', 'M2'],
    ],
    refs = (a, b) => ({ [C]: { otn: [a] }, [D]: { otn: [b] } });
  let x = doc(rows, refs('X 123456-7', 'X 765432-1'));
  assert.equal(listed(x).length, 2);
  assert.deepEqual([P.otherCase(x, D).sure, P.otherCase(x, D).what, P.otherCase(x, C)], [true, 'OTN', null]);
  const [c, d] = x.charges.map(r => ({ id: r.id, group: r.group, values: r }));
  assert.equal(P.nearOf(x, {}, d, [c]), null, 'nothing is offered as the same charge');
  /* A correction does not make them one either. */
  assert.equal(P.sameNow(x, {}, d, [c]), null);
  /* One figure that differs is another case where the page was read as text, and may be a misread one in a scan. */
  x = doc(rows, refs('X 123456-7', 'X 123456-1'));
  assert.equal(listed(x).length, 2);
  x.charges[0].flags = ['ocr'];
  assert.equal(listed(x).length, 1);
  assert.equal(P.otherCase(x, D).sure, false, 'and then it is said');
  /* A number that was not read whole proves nothing. */
  x = doc(rows, refs('X 1234', 'X 765432-1'));
  assert.deepEqual([listed(x).length, P.otherCase(x, D).sure], [1, false]);
  /* The two courts give one case two docket numbers. The tracking number is the same. */
  x = doc(rows, {
    [C]: { otn: ['X 123456-7'], docket: ['CP-00-CR-0000001-2026'] },
    [D]: { otn: ['X 123456-7'], docket: ['MJ-00000-CR-0000123-2026'] },
  });
  assert.deepEqual([listed(x).length, P.otherCase(x, D)], [1, null]);
  x = doc(rows, { [C]: { docket: ['MJ-00000-CR-0000123-2026'] }, [D]: { docket: ['MJ-00000-CR-0000124-2026'] } });
  assert.equal(listed(x).length, 2);
});
test('a paper of another case is known by any paper before it, not only by the first', () => {
  const x = doc(
    [
      [C, 1, '2701', '(a)(1)', 'M2'],
      ['mdj_docket:1', 2, '2701', 'A1', 'M2'],
      ['mdj_docket:2', 3, '2701', 'A1', 'M2'],
    ],
    { 'mdj_docket:1': { otn: ['X 123456-7'] }, 'mdj_docket:2': { otn: ['X 765432-1'] } },
  );
  assert.deepEqual(listed(x), ['r1', 'r3']);
  assert.equal(P.otherCase(x, 'mdj_docket:2').first.group, 'mdj_docket:1');
});
test('a poor scan: a section alone, a misread section and the notice that has both are one charge', () => {
  const ocr = { flags: ['ocr'] },
    x = doc([
      [C, 1, '2709', null, 'S', { ...ocr, description: null }],
      [D, 2, '2700', '5A1', null, { ...ocr, description: 'Harassment - Subject Other to Physical' }],
      [N, 3, '2709', 'A1', null, { ...ocr, description: 'Harassment - Subject Other to Physical', counts: null }],
    ]);
  assert.deepEqual(listed(x), ['r1']);
  const l = P.besideOf(x, P.foldsOf(x), 'r1', x.charges[0]);
  assert.deepEqual(
    l.map(b => [b.section, b.subsection, b.description]),
    [
      [[], ['A1'], ['Harassment - Subject Other to Physical']],
      [[], ['A1'], ['Harassment - Subject Other to Physical']],
    ],
    'what a scan misread is not offered as a correction',
  );
  /* Text that was not scanned is taken at its word. */
  const y = doc([
    [C, 1, '2709', '(a)(1)', 'S', { description: 'Harassment' }],
    [D, 2, '2709', 'AY', 'S', { description: 'Harassment' }],
  ]);
  assert.equal(listed(y).length, 2);
});
test('an attempt that one paper marks and the other names by § 901 is one charge', () => {
  const x = doc([
    [C, 1, '2702', '(a)(1)', 'F1', { description: 'Aggravated Assault', inchoate: 'Attempt' }],
    [D, 2, '901', 'A', 'F1', { description: 'Criminal Attempt - Aggravated Assault' }],
  ]);
  assert.deepEqual(to(x), { r2: 'r1' });
  /* Without the mark it could be another charge. It stays, and the first one is named beside it. */
  x.charges[0].inchoate = null;
  assert.deepEqual(listed(x), ['r1', 'r2']);
  const [c, d] = x.charges.map(r => ({ id: r.id, group: r.group, values: r }));
  assert.equal(P.nearOf(x, {}, d, [c]).row, c);
  assert.equal(P.nearOf(x, {}, c, [d]), null);
  assert.deepEqual(P.besideOf(x, { r2: { to: ['r1'] } }, 'r1', x.charges[0])[0].form, ['Attempt']);
});
test('a conspiracy by its own section finds the offense behind it by its words', () => {
  const v = {
      title: '18',
      section: '903',
      subsection: null,
      grade: 'F1',
      description: 'Criminal Conspiracy Engaging Robbery',
    },
    rows = [
      { id: 'a', values: { title: '18', section: '2701', subsection: '(a)(1)', description: 'Simple Assault' } },
      { id: 'b', values: { title: '18', section: '3701', subsection: '(a)(1)(ii)', description: 'Robbery' } },
      { id: 'c', values: { title: '18', section: '3701', subsection: '(a)(1)(ii)', description: 'Robbery' } },
    ],
    l = P.behindOf(v, rows);
  assert.deepEqual([l.form, l.behind.map(r => r.id)], ['Conspiracy', ['b']]);
  assert.equal(P.behindOf(rows[1].values, rows), null);
});

/* ---- the job ---- */
test('the packet from the read to the counts: 6 counts, each from the paper it stands on', async () => {
  const { job, asked } = await start(read('Packet.pdf'));
  assert.equal(job.s.review.entries.filter(e => e.status === 'pending').length, 5);
  settle(job);
  await job.verify();
  assert.equal(job.s.error, '');
  assert.equal(job.s.phase, 'match');
  assert.deepEqual(job.leftOut(), [], 'a repeat is no charge that was skipped');
  /* The record that the reader checks names what each repeat repeats. */
  const { entries } = asked.find(q => q[0] === 'apply')[1].review;
  assert.ok(entries.filter(e => e.status === 'excluded').every(e => /^The same charge as p\d+-r\d+/.test(e.note)));
  const { projection: p, review } = job.s.mapped,
    list = p.charges.map((r, i) => ({
      id: i,
      cite: `18 Pa.C.S. § ${r.section}${
        /^[A-Z]\d$/.test(r.subsection || '')
          ? `(${r.subsection[0].toLowerCase()})(${r.subsection[1]})`
          : r.subsection || ''
      }`,
      cls: r.grade,
    })),
    batch = buildBatch({
      projection: p,
      review,
      digest: 'a'.repeat(64),
      identity: true,
      counsel: true,
      catalog: list,
      choices: Object.fromEntries(
        p.charges.map((r, i) => [keyOf(r), { choice: String(i), date: '2026-07-15', ok: true }]),
      ),
    });
  assert.deepEqual(
    batch.map(c => [c.source.page, c.source.number, c.source.unit, !!c.source.apart]),
    [
      [1, '1', 1, false],
      [1, '1', 2, false],
      [1, '2', 1, false],
      [2, '3', 1, false],
      [2, '4', 1, false],
      [5, '6', 1, true],
    ],
  );
});
test('one tap skips a charge, on its page, for the whole page and in the last step', async () => {
  const { job, at } = await start(read('Packet.pdf'));
  job.skip('p1-r1');
  assert.deepEqual([at('p1-r1').status, job.s.row], ['excluded', 'p1-r2'], 'and the next one opens');
  /* What repeats a skipped charge does not come back as a charge. */
  assert.equal(job.s.review.entries.filter(e => e.status === 'pending').length, 4);
  job.finish();
  job.check('p1-r2');
  job.finish();
  assert.equal(job.s.page, 2);
  job.skipRest();
  assert.equal(R.openOn(job.s.review, job.s.reading.extraction, 2).rows, 0);
  job.reopen('p2-r1');
  job.check('p2-r1');
  settle(job);
  await job.verify();
  assert.deepEqual(
    job.s.mapped.projection.charges.map(r => r.section),
    ['2706', '2705', '5503'],
  );
  const key = r => keyOf(r),
    [a, b] = job.s.mapped.projection.charges;
  job.choose(key(b), { choice: '1', date: '2026-07-15', ok: true });
  job.be({ person: true });
  await job.skipLast(a.id);
  assert.equal(job.s.phase, 'match', 'the last step stays open');
  assert.deepEqual(
    job.s.mapped.projection.charges.map(r => r.section),
    ['2705', '5503'],
  );
  assert.equal(job.s.choices[key(b)].choice, '1', 'the others keep their line');
  assert.equal(job.s.sure.person, false, 'but what was confirmed for all is asked again');
  assert.deepEqual(
    job
      .leftOut()
      .map(e => e.id)
      .sort(),
    ['p1-r1', 'p1-r2', 'p2-r2'],
  );
  for (const r of [...job.s.mapped.projection.charges]) await job.skipLast(r.id);
  assert.equal(job.s.phase, 'check');
  assert.match(job.s.error, /nothing to add/);
});
test('a repeat can be listed on its own, and a person can say that two are one', async () => {
  const { job, at } = await start(read('Packet.pdf'));
  settle(job);
  job.split('p5-r2');
  assert.deepEqual([at('p5-r2').status, job.s.page, job.s.row], ['pending', 5, 'p5-r2']);
  assert.ok(!job.s.review.pages.includes(5), 'its page is open again');
  job.check('p1-r1');
  assert.equal(at('p5-r2').status, 'pending', 'it is not folded again behind the back of the person');
  job.join('p5-r2', 'p1-r1');
  assert.ok(R.isRepeat(job.s.review, 'p5-r2'));
  assert.equal(job.s.review.entries.filter(e => e.status === 'pending').length, 0);
});
test('a corrected row takes its repeats with it', async () => {
  const x = read('Packet.pdf');
  /* The complaint's first section was misread as another real one, so the docket sheet seemed to have a charge of its own. */
  Object.assign(
    x.charges.find(r => r.id === 'p1-r2'),
    { section: '2902', description: 'Unlawful Restraint' },
  );
  const { job, at } = await start(x);
  assert.equal(at('p5-r3').status, 'pending');
  job.change('p1-r2', 'section', '2706');
  job.check('p1-r2');
  assert.deepEqual([at('p5-r3').status, at('p5-r3').note], ['excluded', 'The same charge as p1-r2']);
});
test('papers whose numbers differ by one figure in a scan can be told apart in one step', async () => {
  const x = read('Packet-scanned.pdf');
  x.groups.find(g => g.group === C).references = { otn: ['X 123456-1'] };
  const { job } = await start(x),
    open = () => job.s.review.entries.filter(e => e.status === 'pending').length;
  assert.equal(P.otherCase(job.s.reading.extraction, D).sure, false);
  assert.equal(open(), 5);
  job.goto(5);
  job.sayCase(D, 'other');
  assert.equal(open(), 10);
  /* And back again. */
  job.sayCase(D, 'same');
  assert.equal(open(), 5);
});
