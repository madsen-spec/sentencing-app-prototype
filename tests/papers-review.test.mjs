/* What a check of December 28, 2026, made with an AI tool, found in the matching of several papers: each case that went wrong, as a small made-up document. The same charge must not come twice, and no count may vanish without a word. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../src/app/intake/papers.mjs';
import * as R from '../src/app/intake/review.mjs';
import { C, D, N, doc, listed, read, settle, start, to } from './papers-kit.mjs';

const C2 = 'complaint:2',
  ocr = { flags: ['ocr'] },
  n = number => ({ number: String(number) }),
  threats = { description: 'Terroristic Threats' },
  open = job => job.s.review.entries.filter(e => e.status === 'pending').map(e => e.id),
  counts = job => R.sumOf(job.s.review).counts,
  beside = (x, id) => {
    const r = x.charges.find(y => y.id === id);
    return P.besideOf(x, P.foldsOf(x), id, r);
  };

/* ---- two cases ---- */
test('two complaints with other numbers are two cases, even before there is a tracking number', () => {
  const rows = [
      [C, 1, '2701', '(a)(1)', 'M2', n(1)],
      [C, 1, '2706', '(a)(1)', 'M1', { ...n(2), ...threats }],
      [C2, 2, '2701', '(a)(1)', 'M2', n(1)],
      [C2, 2, '2706', '(a)(1)', 'M1', { ...n(2), ...threats }],
    ],
    refs = (a, b) => ({ [C]: a, [C2]: b });
  let x = doc(
    rows,
    refs(
      { complaint: ['20260111'], incident: ['PA2026-000111'] },
      { complaint: ['20260999'], incident: ['PA2026-000999'] },
    ),
  );
  assert.equal(listed(x).length, 4);
  assert.deepEqual([P.otherCase(x, C2).sure, P.otherCase(x, C2).what], [true, 'complaint number']);
  /* In a scan a number can be misread, so there it is a question. */
  x.charges[0].flags = ['ocr'];
  assert.deepEqual([listed(x).length, P.otherCase(x, C2).sure], [2, false]);
  /* The same incident, another complaint: a question too. */
  x = doc(
    rows,
    refs({ complaint: ['1111111'], incident: ['777777'] }, { complaint: ['2222222'], incident: ['777777'] }),
  );
  assert.deepEqual([listed(x).length, P.otherCase(x, C2).sure], [2, false]);
  /* Nothing on them shows that they belong together: that is said, and nothing else is claimed. */
  x = doc(rows);
  assert.deepEqual([listed(x).length, P.otherCase(x, C2).none, P.otherCase(x, C2).sure], [2, true, false]);
  x = doc(rows, refs({ complaint: ['1111111'] }, { complaint: ['1111111'] }));
  assert.deepEqual([listed(x).length, P.otherCase(x, C2)], [2, null]);
});
test('a docket sheet that gives the incident where the complaint gives its own number is not another case', () => {
  const rows = [
    [C, 1, '2701', '(a)(1)', 'M2'],
    [D, 2, '2701', 'A1', 'M2'],
  ];
  let x = doc(rows, { [C]: { complaint: ['1111111'], incident: ['777777'] }, [D]: { complaint: ['777777'] } });
  assert.deepEqual([listed(x).length, P.otherCase(x, D)], [1, null]);
  x = doc(rows, { [C]: { complaint: ['1111111'] }, [D]: { complaint: ['777777'] } });
  assert.deepEqual([listed(x).length, P.otherCase(x, D).sure], [1, false], 'one number that differs is a question');
});
test('a paper goes with the one that it has a number in common with', async () => {
  const x = doc(
    [
      [C, 1, '2701', '(a)(1)', 'M2', n(1)],
      ['mdj_docket:1', 2, '2701', 'A1', 'M2'],
      ['notice:1', 3, '2701', 'A1', null, { counts: null }],
      ['notice:2', 4, '2701', 'A1', null, { counts: null }],
    ],
    {
      [C]: { otn: ['X 123456-7'] },
      'mdj_docket:1': { otn: ['X 765432-1'], docket: ['MJ-00000-CR-0000999-2026'] },
      'notice:1': { otn: ['X 123456-7'] },
      'notice:2': { docket: ['MJ-00000-CR-0000999-2026'] },
    },
  );
  assert.deepEqual(to(x), { r3: 'r1', r4: 'r2' });
  assert.deepEqual([P.otherCase(x, N), P.otherCase(x, 'notice:2').via.group], [null, D]);
  /* What a person says about the docket sheet holds for the notice that goes with it. */
  const { job } = await start(x);
  job.sayCase(D, 'same');
  assert.deepEqual(open(job), ['r1']);
  assert.equal(job.isOther('notice:2'), false);
});
test('two complaints that the reader took for one: the numbers on the pages tell them apart', () => {
  const x = doc([
    [C, 1, '2701', '(a)(1)', 'M2', n(1)],
    [C, 2, '2701', '(a)(1)', 'M2', n(1)],
  ]);
  assert.equal(listed(x).length, 1, 'the same page again');
  x.pages[0].references = { complaint: ['1111111'] };
  x.pages[1].references = { complaint: ['2222222'] };
  assert.equal(listed(x).length, 2);
  const o = P.otherPage(x, 2);
  assert.deepEqual([o.sure, o.here, o.there, o.first.pages], [true, '2222222', '1111111', [1]]);
  assert.equal(P.otherPage(x, 1), null);
});
test('a scan that misread two figures of the tracking number, and a person who says which case it is', async () => {
  const x = read('Packet-scanned.pdf');
  x.groups.find(g => g.group === C).references = { otn: ['X 123406-1'] };
  const { job } = await start(x);
  assert.equal(P.otherCase(x, D).sure, false);
  assert.equal(open(job).length, 5);
  /* Two cases of one day can have numbers that follow each other. Then only the last two figures differ. */
  const z = read('Packet-scanned.pdf');
  z.groups.find(g => g.group === C).references = { otn: ['X 123457-1'] };
  assert.equal((await start(z), P.otherCase(z, D).sure), true);
  /* Three figures are another case. The charges stay apart until a person says otherwise. */
  const y = read('Packet-scanned.pdf');
  y.groups.find(g => g.group === C).references = { otn: ['X 173406-1'] };
  const { job: other } = await start(y);
  /* Notice and docket sheet have one number, so the six lines of the docket sheet come once. */
  assert.equal(open(other).length, 10);
  assert.equal(other.isOther(D), true);
  for (const g of [N, D]) other.sayCase(g, 'same');
  assert.equal(open(other).length, 5);
  assert.equal(other.isOther(D), false);
  other.sayCase(D, 'other');
  assert.equal(other.isOther(D), true);
  assert.ok(open(other).length > 5);
});

/* ---- separate counts ---- */
test('an amended complaint: a count that it adds is one more charge, and another quantity is said', () => {
  let x = doc(
    [
      [C, 1, '2701', '(a)(1)', 'M2', n(1)],
      [C, 1, '2706', '(a)(1)', 'M1', { ...n(2), ...threats }],
      [C2, 2, '2701', '(a)(1)', 'M2', n(1)],
      [C2, 2, '2701', '(a)(1)', 'M2', n(2)],
      [C2, 2, '2706', '(a)(1)', 'M1', { ...n(3), ...threats }],
    ],
    { [C]: { otn: ['X 123456-7'] }, [C2]: { otn: ['X 123456-7'] } },
  );
  assert.deepEqual(listed(x), ['r1', 'r2', 'r4']);
  for (const [first, second, more] of [
    [1, 3, 2],
    [3, 1, -2],
  ]) {
    x = doc([
      [C, 1, '2701', '(a)(1)', 'M2', { ...n(1), counts: first }],
      [C2, 2, '2701', '(a)(1)', 'M2', { ...n(1), counts: second }],
    ]);
    const [b] = beside(x, 'r1');
    assert.deepEqual([listed(x).length, b.listed, b.more, b.lines], [1, second, more, false]);
  }
});
test('a line with another day than the one before it is one more charge, for a person to decide on', async () => {
  const x = doc([
      [C, 1, '2701', '(a)(1)', 'M2', n(1)],
      [D, 2, '2701', 'A1', 'M2', { offense_date: '07/15/2026' }],
      [D, 2, '2701', 'A1', 'M2', { offense_date: '08/20/2026' }],
    ]),
    { job, at } = await start(x);
  assert.deepEqual(open(job), ['r1', 'r3']);
  assert.deepEqual([job.near('r3').exact, job.near('r3').again, job.near('r3').id], [true, true, 'r1']);
  /* With the quantity corrected to 2 the line has its place. */
  job.change('r1', 'counts', '2');
  job.check('r1');
  assert.ok(R.isRepeat(job.s.review, 'r3'));
  assert.equal(at('r3').note, 'The same charge as r1');
  assert.equal(counts(job), 2);
});
test('a hearing notice prints no grade: its second line is no new charge, and what it shows is said', () => {
  const x = doc([
    [C, 1, '2701', '(a)(1)', 'M2', { counts: null }],
    [D, 2, '2701', 'A1', 'M2'],
    [D, 2, '2701', 'A1', 'M2'],
    [N, 3, '2701', 'A1', null, { counts: null }],
    [N, 3, '2701', 'A1', null, { counts: null }],
  ]);
  assert.deepEqual(listed(x), ['r1']);
  assert.deepEqual(
    beside(x, 'r1').map(b => [b.name, b.listed, b.more]),
    [
      ['docket sheet', 2, 2],
      ['hearing notice', 2, 2],
    ],
  );
  /* A notice with one line says nothing about a quantity. */
  const y = doc([
    [C, 1, '2701', '(a)(1)', 'M2', { counts: 3 }],
    [N, 2, '2701', 'A1', null, { counts: null }],
  ]);
  assert.equal(beside(y, 'r1')[0].more, 0);
});
test('a hearing notice over two pages is one paper, and the same notice twice is one too', () => {
  const x = doc([
    ['notice:1', 1, '2702', 'A1', null, { counts: null, description: 'Aggravated Assault' }],
    ['notice:1', 1, '2701', 'A1', null, { counts: null }],
    ['notice:2', 2, '2701', 'A1', null, { counts: null }],
    ['notice:2', 2, '2705', null, null, { counts: null, description: 'Recklessly Endangering' }],
  ]);
  assert.equal(listed(x).length, 4, 'the list goes on, so the second line is a second count');
  const y = doc([
    ['notice:1', 1, '2702', 'A1', null, { counts: null, description: 'Aggravated Assault' }],
    ['notice:1', 1, '2701', 'A1', null, { counts: null }],
    ['notice:2', 2, '2702', 'A1', null, { counts: null, description: 'Aggravated Assault' }],
    ['notice:2', 2, '2701', 'A1', null, { counts: null }],
  ]);
  assert.equal(listed(y).length, 2, 'the same list once more');
  /* Where the pages print their numbers, those decide. */
  Object.assign(y.pages[0], { printed_page: 1, printed_total: 2 });
  Object.assign(y.pages[1], { printed_page: 2, printed_total: 2 });
  assert.equal(listed(y).length, 4);
});

/* ---- which line belongs to which charge ---- */
test('two conspiracies with other offenses behind them are two charges, and each gets its own line', () => {
  const c = (what, more) => ['903', null, 'F1', { description: 'Criminal Conspiracy ' + what, ...more }],
    d = (what, disposition) => ['903', null, 'F1', { description: 'Conspiracy - ' + what, disposition }];
  let x = doc([
    [C, 1, ...c('Robbery', n(1))],
    [D, 2, ...d('Murder Of The First Degree', 'Held for Court')],
    [D, 2, ...d('Robbery-Inflict Threat Imm Ser Inj', 'Withdrawn')],
  ]);
  assert.deepEqual(to(x), { r3: 'r1' });
  assert.equal(
    P.nearOf(
      x,
      {},
      ...[[1], [0]].map((l, i) => {
        const l2 = l.map(k => x.charges[k]).map(r => ({ id: r.id, group: r.group, values: r }));
        return i ? l2 : l2[0];
      }),
    ),
    null,
    'nothing is offered as the same charge either',
  );
  x = doc([
    [C, 1, ...c('Robbery', n(1))],
    [C, 1, ...c('Aggravated Assault', n(2))],
    [D, 2, ...d('Aggravated Assault', 'Withdrawn')],
    [D, 2, ...d('Robbery-Inflict Threat Imm Ser Inj', 'Held for Court')],
  ]);
  assert.deepEqual(to(x), { r3: 'r2', r4: 'r1' }, 'whatever the order of the lines is');
  x = doc([
    [C, 1, ...c('Murder of the Third Degree', n(1))],
    [D, 2, ...d('Murder Of The First Degree')],
  ]);
  assert.equal(listed(x).length, 2);
  /* The words that stand on every conspiracy do not make two of one. */
  x = doc([
    [C, 1, ...c('Robbery', n(1))],
    [D, 2, '903', 'A1', 'F1', { description: 'Conspiracy - Engaging' }],
  ]);
  assert.equal(listed(x).length, 1);
});
test('a line goes to the count with its own day', () => {
  const x = doc([
    [C, 1, '2701', '(a)(1)', 'M2', { ...n(1), offense_date: '07/15/2026' }],
    [C, 1, '2701', '(a)(1)', 'M2', { ...n(2), offense_date: '08/20/2026' }],
    [D, 2, '2701', 'A1', 'M2', { offense_date: '8/20/26' }],
    [D, 2, '2701', 'A1', 'M2', { offense_date: '07/15/2026' }],
  ]);
  assert.deepEqual(to(x), { r3: 'r2', r4: 'r1' });
});
test('“§§” that a poor scan read as figures of the section', () => {
  for (const [section, sub] of [
    ['27018', 'A1'],
    ['270158', 'A1'],
  ]) {
    const x = doc([
      [C, 1, '2701', '(a)(1)', 'M2', n(1)],
      [D, 2, section, sub, 'M2', ocr],
    ]);
    assert.equal(listed(x).length, 1, section);
    assert.deepEqual(beside(x, 'r1')[0].section, [], 'and it is not offered as a correction');
    x.charges[1].flags = [];
    assert.equal(listed(x).length, 2, 'printed text is taken at its word');
  }
});

/* ---- after a correction ---- */
/* A complaint whose section can be misread, and a docket sheet with the true one. */
const misread = (section, more = []) =>
  doc([
    [C, 1, section, '(a)(1)', 'M1', { ...n(1), ...threats }],
    [D, 2, '2706', 'A1', 'M1', { ...threats, disposition: 'Withdrawn', offense_date: '07/15/2026' }],
    ...more,
  ]);
test('a correction that is taken back gives the docket sheet its charge again', async () => {
  const { job, at } = await start(
    doc([
      [C, 1, '2701', '(a)(1)', 'M2', n(1)],
      [D, 2, '2701', 'A1', 'M2'],
      [D, 2, '2709', 'A1', 'M2', { description: 'Harassment' }],
    ]),
  );
  job.change('r1', 'section', '2709');
  job.check('r1');
  /* The person made the first charge another one, so its own line waits, and the other line is the same now. */
  assert.deepEqual([at('r3').status, at('r2').status], ['excluded', 'pending']);
  const said = [];
  for (const step of ['reopen', 'reset', 'check']) {
    job[step]('r1');
    const { joined = [], back = [] } = job.s.told || {};
    said.push(...joined.map(e => 'once ' + e.id), ...back.map(e => 'waits ' + e.id));
  }
  assert.deepEqual([at('r3').status, at('r2').status], ['pending', 'excluded']);
  assert.deepEqual(said.sort(), ['once r2', 'waits r3'], 'and it is said');
});
test('a charge that was misread as another one of the docket sheet gives that one back when it is corrected', async () => {
  const { job, at } = await start(misread('2709', [[D, 2, '2709', 'A1', 'M1', { description: 'Harassment' }]]));
  assert.deepEqual(open(job), ['r1', 'r2']);
  job.change('r1', 'section', '2706');
  job.check('r1');
  assert.deepEqual([at('r2').status, at('r3').status], ['excluded', 'pending']);
});
test('the offense behind a conspiracy is given, as the app asks: the line of the docket sheet stays the same charge', async () => {
  const { job, at } = await start(read('Packet-attempts.pdf')),
    robbery = { title: '18', section: '3701', subsection: '(a)(1)(ii)', inchoate: 'Conspiracy' };
  assert.equal(at('p4-r3').status, 'excluded');
  job.fill('p2-r1', robbery);
  job.check('p2-r1');
  assert.equal(at('p4-r3').status, 'excluded', 'it does not come a second time');
  /* Also where the row was misread altogether, so that the line of the docket sheet stood alone at first. */
  const x = read('Packet-attempts.pdf');
  Object.assign(
    x.charges.find(r => r.id === 'p2-r1'),
    { section: '3126', subsection: '(a)(1)', grade: 'M2', description: 'Indecent Assault' },
  );
  const { job: other, at: there } = await start(x);
  assert.equal(there('p4-r3').status, 'pending');
  other.fill('p2-r1', { ...robbery, grade: 'F1', description: 'Conspiracy Robbery' });
  other.check('p2-r1');
  assert.equal(there('p4-r3').status, 'excluded');
  assert.deepEqual(
    other.s.told.joined.map(e => e.id),
    ['p4-r3'],
  );
  /* Another offense behind it is another charge. */
  const { job: third, at: here } = await start(read('Packet-attempts.pdf'));
  third.fill('p2-r1', { ...robbery, section: '3502', subsection: '(a)(1)', description: 'Conspiracy Burglary' });
  third.check('p2-r1');
  assert.equal(here('p4-r3').status, 'pending');
});
test('the order of the corrections does not matter: the docket sheet first, or the complaint first', async () => {
  for (const first of ['r1', 'r2']) {
    const { job, at } = await start(misread('2902')),
      fix = () => (job.change('r1', 'section', '2706'), job.check('r1'));
    if (first === 'r1') fix();
    else {
      job.check('r2');
      assert.equal(at('r2').status, 'checked');
      fix();
      assert.deepEqual(
        job.s.told.joined.map(e => e.id),
        ['r2'],
        'a charge that a person had checked does not go without a word',
      );
    }
    assert.deepEqual([at('r1').status, at('r2').status, counts(job)], ['checked', 'excluded', 1], first);
    assert.deepEqual(job.beside('r1')[0].dispositions, ['Withdrawn']);
  }
  /* A docket line that was misread itself: corrected, it is what the complaint already has. */
  const { job, at } = await start(
    doc([
      [C, 1, '2701', '(a)(1)', 'M2', { ...n(1), counts: 2 }],
      [D, 2, '2707', 'A1', 'M2', { description: 'X' }],
      [D, 2, '2708', 'A1', 'M2', { description: 'Y' }],
    ]),
  );
  for (const id of ['r2', 'r3']) {
    job.change(id, 'section', '2701');
    job.check(id);
    assert.equal(at(id).status, 'excluded', id);
  }
  job.check('r1');
  assert.deepEqual([at('r1').status, counts(job)], ['checked', 2], 'the complaint keeps both counts');
});
test('a charge that a person listed on its own keeps every other one', async () => {
  const { job, at } = await start(read('Packet.pdf'));
  job.split('p5-r2');
  job.check('p5-r2');
  assert.deepEqual([at('p1-r1').status, at('p5-r2').status], ['pending', 'checked']);
  settle(job);
  assert.equal(counts(job), 7);
  /* And a person can take it back in one step. */
  assert.equal(job.near('p5-r2').exact, true);
  job.join('p5-r2', job.near('p5-r2').id);
  assert.equal(counts(job), 6);
});
test('what repeats a repeat stands for the listed charge, with all that it says', async () => {
  const { job, at } = await start(
    doc([
      [C, 1, '2706', '(a)(3)', 'M1', { ...n(1), ...threats }],
      ['information:1', 2, '2706', '(a)(1)', 'M1', { ...n(1), ...threats, quantity_basis: 'one_listed_row' }],
      [D, 3, '2706', 'A1', 'M1', { ...threats, disposition: 'Withdrawn', offense_date: '07/15/2026' }],
    ]),
  );
  assert.deepEqual(open(job), ['r1', 'r2']);
  job.join('r2', job.near('r2').id);
  assert.deepEqual(
    job.beside('r1').map(b => [b.name, b.dispositions]),
    [
      ['information', []],
      ['docket sheet', ['Withdrawn']],
    ],
  );
  assert.equal(at('r3').note, 'The same charge as r1');
  assert.equal(job.daysOf('r1').length, 1);
  /* Listed on its own again, it takes its line along. */
  job.split('r2');
  assert.deepEqual(job.beside('r1'), []);
  assert.deepEqual(job.beside('r2')[0].dispositions, ['Withdrawn']);
});
test('a row entered by hand keeps what the docket sheet says', async () => {
  const x = misread('2902');
  x.charges[0].quantity_basis = 'numbered_count';
  const { job, at } = await start(x);
  job.byHand('r1', 1);
  job.change('added-1', 'section', '2706');
  job.check('added-1');
  assert.deepEqual([at('r2').status, at('r2').note], ['excluded', 'The same charge as r1']);
  assert.deepEqual(job.beside('added-1')[0].dispositions, ['Withdrawn']);
  assert.equal(job.daysOf('added-1').length, 1);
  /* Skipped, it stays one skipped charge. The reading taken back gives the docket sheet its charge again. */
  job.skip('added-1');
  assert.deepEqual([at('added-1'), at('r1').status, at('r2').status], [undefined, 'excluded', 'excluded']);
  assert.deepEqual(open(job), []);
  job.reopen('r1');
  job.reset('r1');
  assert.deepEqual(open(job).sort(), ['r1', 'r2']);
});
test('a charge that a person added, and that took in one of the docket sheet, can be skipped and come back', async () => {
  const { job, at } = await start(read('Packet.pdf'));
  job.goto(1);
  job.addRow();
  job.fill('added-1', {
    number: '5',
    counts: '1',
    title: '18',
    section: '5503',
    subsection: at('p5-r6').values.subsection,
    grade: at('p5-r6').values.grade,
    description: 'Disorderly Conduct',
  });
  job.check('added-1');
  assert.equal(at('p5-r6').status, 'excluded');
  job.skip('added-1');
  assert.deepEqual([at('added-1').status, at('p5-r6').status], ['excluded', 'excluded']);
  assert.ok(R.liveOf(job.s.review, R.repeatsNow(job.s.review)['p5-r6'].to[0]), 'the one it repeats is still there');
  assert.deepEqual(
    job.leftOut().map(e => e.id),
    ['added-1'],
  );
  /* The reader gets no row that is not one of the document. */
  assert.ok(R.finished(job.s.review, job.s.reading.extraction, '').entries.every(e => !e.added));
  /* Emptied and taken away, it gives the docket sheet its charge back. */
  job.reopen('added-1');
  for (const f of R.FIELDS) job.change('added-1', f, '');
  job.skip('added-1');
  assert.deepEqual([at('added-1'), at('p5-r6').status], [undefined, 'pending']);
});
test('a page that may be of another case is never ticked off with the others', async () => {
  const x = read('Packet.pdf');
  x.groups.find(g => g.group === D).references = { otn: ['X 765432'] };
  const { job } = await start(x);
  assert.equal(P.otherCase(x, D).sure, false);
  for (const id of open(job)) job.check(id);
  assert.ok(!R.quiet(job.s.review, x).includes(5));
  assert.ok(R.quiet(job.s.review, x).includes(4));
  job.sayCase(D, 'same');
  assert.ok(R.quiet(job.s.review, x).includes(5));
});

/* ---- at random ---- */
/* The figures of a small generator, so that a failure can be repeated. */
const dice = seed => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  },
  LAW = [
    ['2701', '(a)(1)', 'A1', 'M2', 'Simple Assault'],
    ['2706', '(a)(1)', 'A1', 'M1', 'Terroristic Threats'],
    ['2705', null, null, 'M2', 'Recklessly Endangering Another Person'],
    ['2709', '(a)(1)', 'A1', 'S', 'Harassment - Subject Other to Physical Contact'],
    ['5503', '(a)(1)', 'A1', 'S', 'Disorderly Conduct Engage In Fighting'],
    ['3921', '(a)', 'A', 'M1', 'Theft By Unlawful Taking-Movable Property'],
  ];
test('misread sections, corrected in any order: in the end each charge stands once with all its counts', async () => {
  for (let seed = 1; seed <= 150; seed++) {
    const rnd = dice(seed),
      pick = l => l[Math.floor(rnd() * l.length)],
      laws = [...LAW].sort(() => rnd() - 0.5).slice(0, 2 + Math.floor(rnd() * 3)),
      quantity = laws.map(() => 1 + Math.floor(rnd() * 2)),
      truth = {},
      rows = [
        ...laws.map(([s, a, , g, d], i) => [C, 1, s, a, g, { ...n(i + 1), counts: quantity[i], description: d }]),
        ...laws.map(([s, , a, , d]) => [N, 2, s, a, null, { counts: null, description: d }]),
        ...laws.flatMap(([s, , a, g, d], i) =>
          Array.from({ length: quantity[i] }, () => [D, 3, s, a, g, { description: d }]),
        ),
      ],
      x = doc(rows);
    x.charges.forEach(r => (truth[r.id] = r.section));
    /* One or two sections are read as one that nothing else has. */
    for (let i = 0; i < 1 + rnd() * 2; i++) pick(x.charges).section = pick(['2902', '3126', '6106']);
    const { job, at } = await start(x),
      said = 'seed ' + seed;
    for (let i = 0; i < 60 && open(job).length; i++) {
      const id = pick(open(job)),
        e = at(id);
      if (e.values.section !== truth[id]) job.change(id, 'section', truth[id]);
      /* A line of the notice has no quantity and no grade. A person gives them. */
      if (e.group === N) job.fill(id, { counts: '1', grade: laws.find(l => l[0] === truth[id])[3] });
      job.check(id);
      const { review } = job.s;
      for (const [k, s] of Object.entries(R.repeatsNow(review)))
        assert.ok(
          s.to.every(t => R.liveOf(review, t) && !R.isRepeat(review, t)),
          `${said}: ${k} repeats nothing`,
        );
    }
    assert.deepEqual(open(job), [], said);
    assert.equal(
      counts(job),
      quantity.reduce((p, q) => p + q, 0),
      said,
    );
    assert.ok(
      job.s.review.entries.every(e => (e.status === 'checked') === (e.group === C)),
      said + ': every charge stands on the complaint',
    );
  }
});
