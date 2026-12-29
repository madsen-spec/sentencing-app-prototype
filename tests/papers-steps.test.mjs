/* What a third check of December 28, 2026, made with an AI tool, found in the matching of several papers and in the steps of the check: each case as a small made-up document. What is expected was written down by hand from what the papers say. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../src/app/intake/papers.mjs';
import * as R from '../src/app/intake/review.mjs';
import { C, D, N, doc, listed, start, to } from './papers-kit.mjs';

const C2 = 'complaint:2',
  D2 = 'mdj_docket:2',
  CP = 'cp_docket:1',
  I = 'information:1',
  N2 = 'notice:2',
  ocr = { flags: ['ocr'] },
  n = number => ({ number: String(number) }),
  says = description => ({ description }),
  threats = says('Terroristic Threats'),
  theft = says('Theft By Unlawful Taking'),
  one = { otn: ['X 123456-7'] },
  another = { otn: ['X 765432-1'] },
  open = job => job.s.review.entries.filter(e => e.status === 'pending').map(e => e.id),
  more = (job, id) => job.beside(id).map(b => [b.name, b.listed, b.mine, b.more]),
  told = job => Object.fromEntries(Object.entries(job.s.told || {}).map(([k, l]) => [k, l.map(e => e.id)]));

/* ---- which papers, and which sheets ---- */
test('the next sheet of a complaint whose tracking number was misread is no second complaint', () => {
  const x = doc(
    [
      [C, 1, '2701', '(a)(1)', 'M2', { ...n(1), ...ocr }],
      [C, 1, '2706', '(a)(1)', 'M1', { ...n(2), ...threats, ...ocr }],
      [C2, 2, '2701', '(a)(1)', 'M2', { ...n(3), ...ocr }],
      [C2, 2, '2705', null, 'M2', { ...n(4), ...says('Recklessly Endangering Another Person'), ...ocr }],
    ],
    { [C]: one, [C2]: { otn: ['X 123456-1'] } },
  );
  Object.assign(x.pages[0], { printed_page: 1, printed_total: 3 });
  Object.assign(x.pages[1], { printed_page: 2, printed_total: 3 });
  assert.deepEqual(listed(x), ['r1', 'r2', 'r3', 'r4']);
  assert.equal(P.leadOf(x, C2), C, 'and the row does not say that it is on another complaint');
  /* An offense number that was misread as one of the first sheet does not make a copy of it. */
  const y = doc([
    [C, 1, '2701', '(a)(1)', 'M2', { ...n(1), ...ocr }],
    [C, 2, '2701', '(a)(1)', 'M2', { ...n(1), ...ocr }],
    [C, 2, '2706', '(a)(1)', 'M1', { ...n(3), ...threats, ...ocr }],
  ]);
  Object.assign(y.pages[0], { printed_page: 1, printed_total: 3 });
  Object.assign(y.pages[1], { printed_page: 2, printed_total: 3 });
  assert.deepEqual(listed(y), ['r1', 'r2', 'r3']);
});
test('a docket sheet that shares no number with its complaint goes to the one that has its charges', async () => {
  const rows = [
      [C, 1, '2701', '(a)(1)', 'M2', n(1)],
      [C2, 2, '3921', '(a)', 'M1', { ...n(1), ...theft }],
      [C2, 2, '2701', '(a)(1)', 'M2', n(2)],
      [CP, 3, '3921', 'A', 'M1', { ...theft, disposition: 'Held for Court' }],
      [CP, 3, '2701', 'A1', 'M2', { disposition: 'Withdrawn' }],
    ],
    refs = {
      [C]: { docket: ['MJ-00000-CR-0000123-2026'] },
      [C2]: { docket: ['MJ-00000-CR-0000457-2026'] },
      [CP]: { docket: ['CP-00-CR-0000789-2026'], ...another },
    },
    x = doc(rows, refs);
  assert.deepEqual(to(x), { r4: 'r2', r5: 'r3' });
  const o = P.otherCase(x, CP);
  assert.deepEqual([o.sure, o.like, o.via.group], [true, true, C2]);
  /* Where its charges fit both, nobody can know: a question. */
  const y = doc([rows[0], [C2, 2, '2701', '(a)(1)', 'M2', n(1)], [CP, 3, '2701', 'A1', 'M2']], refs);
  assert.deepEqual([to(y), P.otherCase(y, CP).none, P.otherCase(y, CP).sure], [{ r3: 'r1' }, true, false]);
  const { job } = await start(y);
  job.sayCase(CP, 'other');
  assert.deepEqual(open(job), ['r1', 'r2'], 'then it is that of the second complaint');
});
test('an incident number that three people typed in three ways is a question, not another case', () => {
  const x = doc(
    [
      [C, 1, '2701', '(a)(1)', 'M2', ocr],
      [D, 2, '2701', 'A1', 'M2'],
    ],
    {
      [C]: { complaint: ['26-04417'], incident: ['PA2026-004417'] },
      [D]: { ...one, complaint: ['2026-4417'], incident: ['BP-26-04417'] },
    },
  );
  x.pages.push({
    page: 3,
    group: null,
    row_ids: [],
    flags: [],
    method: 'pdf_text',
    references: { complaint: ['26-04417'], incident: ['PA2026-004417'] },
  });
  for (const [a, b] of [
    [['PA2026-000111'], ['2026-000111']],
    [['2026-04417'], ['2026-4417']],
  ]) {
    x.groups[0].references = { complaint: ['20260111'], incident: a };
    x.groups[1].references = { ...one, complaint: b, incident: b };
    x.pages[2].references = x.groups[0].references;
    assert.deepEqual([listed(x), P.otherCase(x, D).sure], [['r1'], false], b[0]);
  }
});
test('complaints of two defendants with one incident number, and docket sheets that show two cases: the page asks', async () => {
  const police = { complaint: ['26-08811'], incident: ['26-08811'] },
    x = doc(
      [
        [C, 1, '2701', '(a)(1)', 'M2'],
        [C2, 2, '2701', '(a)(1)', 'M2'],
        [C2, 2, '5104', null, 'M2', says('Resisting Arrest')],
        [D, 3, '2701', 'A1', 'M2'],
        [D2, 4, '2701', 'A1', 'M2'],
        [D2, 4, '5104', null, 'M2', says('Resist Arrest/Other Law Enforce')],
      ],
      {
        [C]: police,
        [C2]: police,
        [D]: { ...one, docket: ['MJ-00000-CR-0000123-2026'], ...police },
        [D2]: { otn: ['X 123457-1'], docket: ['MJ-00000-CR-0000124-2026'], ...police },
      },
    ),
    o = P.otherCase(x, C2);
  assert.deepEqual([o.both, o.sure, o.first.group], [true, false, C]);
  const { job } = await start(x);
  job.sayCase(C2, 'other');
  assert.deepEqual(open(job), ['r1', 'r2', 'r3']);
  /* Two complaints with one number and nothing against it are one case, as before. */
  assert.equal(
    P.otherCase(
      doc(
        [
          [C, 1, '2701', '(a)(1)', 'M2'],
          [C2, 2, '2701', '(a)(1)', 'M2'],
        ],
        { [C]: police, [C2]: police },
      ),
      C2,
    ),
    null,
  );
});
test('a later notice with the one charge that is left is no further sheet of the first one', async () => {
  const head = { ...one, docket: ['MJ-00000-CR-0000123-2026'] },
    rows = [
      [C, 1, '2701', '(a)(1)', 'M2'],
      [C, 1, '2706', '(a)(1)', 'M1', threats],
      [N, 2, '2701', 'A1', null],
      [N, 2, '2706', 'A1', null, threats],
      [N2, 3, '2701', 'A1', null],
    ],
    make = (l, refs) => {
      const x = doc(l, refs);
      for (const p of x.pages) p.references = refs[p.group];
      return x;
    },
    { job } = await start(make(rows, { [C]: one, [N]: head, [N2]: head }));
  assert.deepEqual(
    [open(job), job.beside('r1').map(b => b.more)],
    [
      ['r1', 'r2'],
      [0, 0],
    ],
  );
  assert.equal(
    listed(
      make(
        rows.slice(2).map(([g, p, ...r]) => [g, p - 1, ...r]),
        { [N]: head, [N2]: head },
      ),
    ).length,
    2,
  );
});

/* ---- which rows are one charge ---- */
test('“Attempted Robbery” on the complaint is the docket sheet’s “Criminal Attempt - Robbery …”', () => {
  for (const [here, there] of [
    ['Attempted Murder', 'Criminal Attempt - Murder Of The First Degree'],
    ['Attempted Robbery', 'Criminal Attempt - Robbery-Threat Immed Ser Injury'],
    ['Attempted Burglary', 'Criminal Attempt - Burglary - Overnight Accommodations; Person Present'],
    ['Attempted Rape', 'Criminal Attempt - Rape Forcible Compulsion'],
  ]) {
    const x = doc([
      [C, 1, '901', '(a)', 'F1', { ...says(here), ...ocr }],
      [D, 2, '901', 'A', 'F1', says(there)],
    ]);
    assert.deepEqual(to(x), { r2: 'r1' }, here);
  }
  /* The capitals that an officer writes. */
  const x = doc([
    [C, 1, '903', null, 'F', says('Criminal Conspiracy PWID')],
    [
      D,
      2,
      '903',
      null,
      'F',
      says('Conspiracy - Manufacture, Delivery, or Possession With Intent to Manufacture or Deliver'),
    ],
  ]);
  assert.deepEqual(to(x), { r2: 'r1' });
});
test('half of the words of the offense behind a conspiracy are enough to ask', async () => {
  const { job } = await start(
    doc([
      [
        C,
        1,
        '780-113',
        '(a)(30)',
        'F',
        { title: '35', inchoate: 'Conspiracy', ...says('Delivery of a Controlled Substance') },
      ],
      [
        D,
        2,
        '903',
        null,
        'F',
        says('Conspiracy - Manufacture, Delivery, or Possession With Intent to Manufacture or Deliver'),
      ],
    ]),
  );
  assert.deepEqual([open(job), job.near('r2')?.id], [['r1', 'r2'], 'r1']);
});
test('a line goes to the row with exactly its words, not to one whose words are among them', () => {
  const x = doc([
    [C, 1, '903', null, 'F1', says('Criminal Conspiracy Robbery')],
    [C, 1, '903', null, 'F1', says('Criminal Conspiracy Robbery of Motor Vehicle')],
    [D, 2, '903', null, 'F1', says('Conspiracy - Robbery Of Motor Vehicle')],
    [D, 2, '903', null, 'F1', says('Conspiracy - Robbery-Threat Immed Ser Injury')],
  ]);
  assert.deepEqual(to(x), { r3: 'r2', r4: 'r1' });
});
test('what a row says itself goes before what only another paper says about it', () => {
  const x = doc([
    [C, 1, '3701', '(a)(1)(ii)', 'F1', { ...says('Robbery'), ...ocr }],
    [I, 2, '3701', '(a)(1)(i)', 'F1', says('Robbery')],
    [CP, 3, '3701', 'A1I', 'F1', says('Robbery-Inflict Serious Bodily Injury')],
    [CP, 3, '3701', 'A1II', 'F1', says('Robbery-Threat Immed Ser Injury')],
  ]);
  assert.equal(to(x).r4, 'r1');
  assert.ok(listed(x).includes('r3'));
});
test('subsections written a-1 and a-3 are (a)(1) and (a)(3)', () => {
  const x = doc([
    [C, 1, '2701', 'a-1', 'M2', ocr],
    [C, 1, '2701', 'a-3', 'M2', ocr],
    [D, 2, '2701', 'A3', 'M2'],
  ]);
  assert.deepEqual(to(x), { r3: 'r2' });
  assert.deepEqual(P.besideOf(x, P.foldsOf(x), 'r2', x.charges[1])[0].subsection, []);
});
test('FEL, MISD, MU and FU are grades, and a second line of another grade is said to be one more', async () => {
  for (const [said, grade] of [
    ['FEL', 'F'],
    ['FU', 'F'],
    ['MISD', 'M'],
    ['MU', 'M'],
    ['U', ''],
  ])
    assert.equal(P.gradeOf(said), grade, said);
  const x = doc([
      [C, 1, '3921', '(a)', 'M1', theft],
      [D, 2, '3921', 'A', 'F3', theft],
      [D, 2, '3921', 'A', 'F3', theft],
    ]),
    { job } = await start(x);
  assert.deepEqual([open(job), more(job, 'r1')], [['r1'], [['docket sheet', 2, 1, 1]]]);
});
test('the short words of a docket sheet for the graver offense', () => {
  for (const [a, b, section, other] of [
    ['Indecent Assault', 'Agg. Ind. Assault W/O Consent', '3126', '3125'],
    ['Homicide by Vehicle', 'Homicide By Vehicle While DUI', '3732', '3735'],
    ['Sexual Assault', 'Statutory Sexual Assault: 4 Years Older', '3124.1', '3122.1'],
  ])
    assert.equal(
      listed(
        doc([
          [C, 1, section, null, null, { ...says(a), ...ocr }],
          [N, 2, other, null, null, says(b)],
        ]),
      ).length,
      2,
      b,
    );
});
test('CC2705, 780.113 and a title that no scan can have read right', () => {
  const x = doc([
    [C, 1, 'CC2705', null, 'M2', { ...says('REAP'), ...ocr }],
    [C, 1, '780.113', '(a)(30)', 'F', { title: '35', ...says('PWID'), ...ocr }],
    [C, 1, '1543', '(a)', 'S', { title: '90', ...says('DUS'), ...ocr }],
    [D, 2, '2705', null, 'M2', says('Recklessly Endangering Another Person')],
    [D, 2, '780-113', 'A30', 'F', { title: '35', ...says('Manufacture, Delivery, or Possession With Intent') }],
    [D, 2, '1543', 'A', 'S', { title: '75', ...says('Driving While Operating Privilege Is Suspended') }],
  ]);
  assert.deepEqual(to(x), { r4: 'r1', r5: 'r2', r6: 'r3' });
});

/* ---- step by step ---- */
test('lines that one correction lets go are one charge, and wait once', async () => {
  /* The first of two counts was misread. The other papers have both. */
  let { job, at } = await start(
    doc([
      [C, 1, '2701', '(a)(1)', 'M2', { ...n(1), ...ocr }],
      [C, 1, '2701', '(a)(1)', 'M2', { ...n(2), ...ocr }],
      [N, 2, '2701', 'A3', null, { counts: null }],
      [N, 2, '2701', 'A1', null, { counts: null }],
      [D, 3, '2701', 'A3', 'M2'],
      [D, 3, '2701', 'A1', 'M2'],
    ]),
  );
  job.fill('r1', { subsection: '(a)(3)' });
  job.check('r1');
  assert.deepEqual(open(job), ['r2']);
  job.skip('r2');
  assert.deepEqual([open(job), R.leftOut(job.s.review).map(e => e.id)], [[], ['r2']]);
  /* One charge on four papers, and the complaint turns out to have another one. */
  ({ job, at } = await start(
    doc([
      [C, 1, '2701', '(a)(1)', 'M2', n(1)],
      [N, 2, '2701', 'A1', null, { counts: null }],
      [D, 3, '2701', 'A1', 'M2'],
      [CP, 4, '2701', 'A1', 'M2'],
    ]),
  ));
  job.fill('r1', { section: '2902', subsection: '(a)(1)', grade: 'M1', description: 'Unlawful Restraint' });
  job.check('r1');
  assert.equal(open(job).length, 1, 'one line waits for the three papers');
  job.skip(open(job)[0]);
  assert.deepEqual([open(job), at('r1').status], [[], 'checked']);
});
test('a line of the docket sheet that was skipped first is still its word on the charge that is corrected later', async () => {
  const { job, at } = await start(
    doc([
      [D, 1, '2701', 'A1', 'M2'],
      [D, 1, '2706', 'A1', 'M1', { ...threats, disposition: 'Withdrawn' }],
      [C, 2, '2701', '(a)(1)', 'M2', n(1)],
      [C, 2, '2901', '(a)(1)', 'F1', { ...n(2), ...says('Kidnapping') }],
    ]),
  );
  job.goto(1);
  job.skip('r2');
  job.goto(2);
  job.check('r3');
  job.fill('r4', { section: '2706', grade: 'M1', description: 'Terroristic Threats' });
  job.check('r4');
  assert.deepEqual([at('r2').status, job.beside('r4').map(b => b.dispositions)], ['excluded', [['Withdrawn']]]);
  assert.deepEqual([R.leftOut(job.s.review), told(job).joined], [[], ['r2']]);
});
test('a skipped count is not counted as one that stands here', async () => {
  /* Two of three counts go in, and the docket sheet lists two: nothing differs. */
  let { job } = await start(
    doc([
      [C, 1, '2701', '(a)(1)', 'M2', { ...n(1), counts: 1 }],
      [C, 1, '2701', '(a)(1)', 'M2', { ...n(2), counts: 2 }],
      [D, 2, '2701', 'A1', 'M2'],
      [D, 2, '2701', 'A1', 'M2'],
    ]),
  );
  job.skip('r1');
  job.check('r2');
  assert.deepEqual(more(job, 'r2'), [['docket sheet', 2, 2, 0]]);
  /* Listed on its own by mistake, then skipped. */
  ({ job } = await start(
    doc([
      [C, 1, '2701', '(a)(1)', 'M2', n(1)],
      [D, 2, '2701', 'A1', 'M2'],
      [CP, 3, '2701', 'A1', 'M2'],
    ]),
  ));
  job.split('r2');
  job.skip('r2');
  job.goto(1);
  job.check('r1');
  assert.deepEqual(more(job, 'r1'), [['docket sheet', 1, 1, 0]]);
});
test('another number of counts is said whichever of them the other paper has, and after one was skipped', async () => {
  let { job } = await start(
    doc([
      [C, 1, '2701', '(a)(1)', 'M2', n(1)],
      [C, 1, '2701', '(a)(1)', 'M2', n(2)],
      [I, 2, '2701', '(a)(1)', 'M2', n(1)],
    ]),
  );
  job.check('r1');
  job.check('r2');
  assert.deepEqual([more(job, 'r1'), more(job, 'r2')], [[['information', 1, 2, 0]], [['information', 1, 2, -1]]]);
  assert.deepEqual([job.beside('r2')[0].rows, job.beside('r2')[0].pages], [[], [2]]);
  ({ job } = await start(
    doc([
      [C, 1, '2701', '(a)(1)', 'M2', n(1)],
      [C, 1, '2701', '(a)(1)', 'M2', n(2)],
      [D, 2, '2701', 'A1', 'M2'],
      [D, 2, '2701', 'A1', 'M2'],
      [D, 2, '2701', 'A1', 'M2'],
    ]),
  ));
  job.skip('r2');
  job.check('r1');
  assert.deepEqual(more(job, 'r1'), [['docket sheet', 3, 1, 1]], 'one more than the two that the complaint has');
});
test('“It is the same case” about one docket sheet does not send another one away', async () => {
  const x = doc(
      [
        [C, 1, '2701', '(a)(1)', 'M2', n(1)],
        [C, 1, '2706', '(a)(1)', 'M1', { ...n(2), ...threats }],
        [D, 2, '2701', 'A1', 'M2'],
        [D, 2, '2706', 'A1', 'M1', threats],
        [D2, 3, '2701', 'A1', 'M2'],
        [D2, 3, '2706', 'A1', 'M1', threats],
      ],
      {
        [C]: { complaint: ['20260111'], incident: ['PA2026-000111'] },
        [D]: { ...one, docket: ['MJ-00000-CR-0000123-2026'] },
        [D2]: { ...another, docket: ['MJ-00000-CR-0000150-2026'] },
      },
    ),
    { job } = await start(x);
  assert.deepEqual(open(job), ['r1', 'r2', 'r5', 'r6']);
  job.sayCase(D2, 'same');
  assert.deepEqual([open(job), job.isOther(D), job.isOther(D2)], [['r1', 'r2'], false, false]);
});
test('a page that goes with a docket sheet says no more that it is of another case, once a person has said that it is not', async () => {
  const { job } = await start(
    doc(
      [
        [C, 1, '2701', '(a)(1)', 'M2', n(1)],
        [N, 2, '2701', 'A1', null, { counts: null }],
        [D, 3, '2701', 'A1', 'M2'],
      ],
      {
        [C]: one,
        [D]: { ...another, docket: ['MJ-00000-CR-0000999-2026'] },
        [N]: { docket: ['MJ-00000-CR-0000999-2026'] },
      },
    ),
  );
  assert.equal(job.caseOf(2).via.group, D);
  job.sayCase(D, 'same');
  assert.deepEqual([job.caseOf(2), job.caseOf(3).said, open(job)], [null, 'same', ['r1']]);
});
test('what is said about a paper while a row is open for a change decides nothing on that row', async () => {
  const { job, at } = await start(
    doc(
      [
        [C, 1, '2706', '(a)(1)', 'M1', { ...n(1), ...threats, ...ocr }],
        [C, 1, '2701', '(a)(1)', 'M2', { ...n(2), ...ocr }],
        [D, 2, '2706', 'A1', 'M1', threats],
        [D, 2, '2701', 'A1', 'M2'],
        [N, 3, '2701', 'A1', null, { counts: null }],
      ],
      { [C]: one, [D]: one, [N]: { otn: ['X 123456-1'] } },
    ),
  );
  job.fill('r1', { section: '2709', grade: 'S', description: 'Harassment' });
  job.check('r1');
  job.goto(2);
  job.check('r3');
  job.reopen('r1');
  job.goto(3);
  job.sayCase(N, 'same');
  /* The line of the notice goes into the simple assault, as it was said. The threats stay as they were decided. */
  assert.deepEqual([at('r3').status, told(job).joined], ['checked', ['r5']]);
  job.check('r1');
  assert.equal(at('r3').status, 'checked');
});
test('a page that is there twice goes with its first copy, also after a correction', async () => {
  const harassment = says('Harassment');
  let { job, at } = await start(
    doc([
      [C, 1, '2706', '(a)(1)', 'M1', { ...n(1), ...threats }],
      [D, 2, '2706', 'A1', 'M1', { ...n(1), ...threats }],
      [D, 2, '2709', 'A1', 'S', { ...n(2), ...harassment }],
      [D, 3, '2706', 'A1', 'M1', { ...n(1), ...threats }],
      [D, 3, '2709', 'A1', 'S', { ...n(2), ...harassment }],
    ]),
  );
  assert.match(at('r4').note, /The same charge as r1$/, 'the note names the charge that is listed');
  job.fill('r1', { section: '2709', grade: 'S', description: 'Harassment' });
  job.check('r1');
  const now = R.repeatsNow(job.s.review);
  assert.deepEqual([at('r2').status, now.r4.to, now.r3.to, now.r5.to], ['pending', ['r2'], ['r1'], ['r1']]);
  assert.deepEqual(
    job.beside('r1').map(b => [b.section, b.grade, b.more]),
    [[[], [], 0]],
  );
  /* A complaint page twice, with one figure misread on one of them. */
  ({ job, at } = await start(
    doc([
      [C, 1, '2701', '(a)(1)', 'M2', { ...n(1), ...ocr }],
      [C, 2, '2701', '(a)(3)', 'M2', { ...n(1), ...ocr }],
    ]),
  ));
  job.fill('r1', { subsection: '(a)(3)' });
  job.check('r1');
  assert.deepEqual(
    [at('r2').status, R.repeatsNow(job.s.review).r2.to, job.s.review.same.r2.copy],
    ['excluded', ['r1'], true],
  );
  assert.deepEqual(
    more(job, 'r1').map(l => l[3]),
    [0],
  );
  /* And back, when the correction is taken back. */
  job.reset('r1');
  assert.equal(at('r2').status, 'pending');
});
test('a charge that a person skipped is known as skipped where another line is compared with it', async () => {
  const { job } = await start(
    doc([
      [C, 1, '2706', '(a)(1)', 'M1', { ...n(1), ...threats }],
      [C, 1, '2701', '(a)(1)', 'M2', n(2)],
      [D, 2, '2706', 'A3', 'M1', threats],
      [D, 2, '2701', 'A1', 'M2'],
    ]),
  );
  job.skip('r1');
  assert.deepEqual([job.near('r3').id, job.near('r3').entry.status], ['r1', 'excluded']);
});

/* ---- rarer cases that a check of these repairs found ---- */
test('a complaint that is there twice is one complaint, also if the tracking number on one sheet was misread', () => {
  const four = (a, b, p) => [
      [a, p, '2701', '(a)(1)', 'M2', { ...n(1), ...ocr }],
      [a, p, '2706', '(a)(1)', 'M1', { ...n(2), ...threats, ...ocr }],
      [b, p + 1, '2705', null, 'M2', { ...n(3), ...says('Recklessly Endangering Another Person'), ...ocr }],
      [b, p + 1, '2709', '(a)(1)', 'S', { ...n(4), ...says('Harassment'), ...ocr }],
    ],
    sheet = (x, l) => l.forEach((k, i) => Object.assign(x.pages[i], { printed_page: k, printed_total: 3 })),
    odd = { otn: ['X 123456-1'] },
    refs = { [C]: one, [C2]: odd, 'complaint:3': one, 'complaint:4': odd },
    x = doc([...four(C, C2, 1), ...four('complaint:3', 'complaint:4', 3)], refs);
  sheet(x, [1, 2, 1, 2]);
  assert.deepEqual(to(x), { r5: 'r1', r6: 'r2', r7: 'r3', r8: 'r4' });
  /* Only the first sheet once more. */
  const y = doc([...four(C, C2, 1), ...four('complaint:3', 'complaint:4', 3).slice(0, 2)], refs);
  sheet(y, [1, 2, 1]);
  assert.deepEqual(to(y), { r5: 'r1', r6: 'r2' });
  /* A second count of an offense on the second sheet stays one. */
  const z = doc(
    [
      [C, 1, '2701', '(a)(1)', 'M2', { ...n(1), ...ocr }],
      [C2, 2, '2701', '(a)(1)', 'M2', { ...n(2), ...ocr }],
    ],
    refs,
  );
  sheet(z, [1, 2]);
  assert.deepEqual(listed(z), ['r1', 'r2']);
});
test('two lines with the very same words go to the counts in the order of the page', () => {
  assert.deepEqual(
    to(
      doc([
        [C, 1, '2701', null, 'M2', { ...says('Simple Assault by Physical Menace'), ...ocr }],
        [C, 1, '2701', null, 'M2', ocr],
        [D, 2, '2701', 'A3', 'M2', { disposition: 'Withdrawn' }],
        [D, 2, '2701', 'A1', 'M2', { disposition: 'Held for Court' }],
      ]),
    ),
    { r3: 'r1', r4: 'r2' },
  );
  /* Different words tell them apart, whatever the order. */
  assert.deepEqual(
    to(
      doc([
        [C, 1, '3701', null, 'F1', { ...says('Robbery'), ...ocr }],
        [C, 1, '3701', null, 'F1', { ...says('Robbery - Threat of Immediate Serious Injury'), ...ocr }],
        [D, 2, '3701', 'A1II', 'F1', says('Robbery-Threat Immed Ser Injury')],
        [D, 2, '3701', 'A1I', 'F1', says('Robbery-Inflict Serious Bodily Injury')],
      ]),
    ),
    { r3: 'r2', r4: 'r1' },
  );
});
test('“It is the same case” about one paper: another one that names a different case is asked about, and can be put apart', async () => {
  const make = more =>
      doc(
        [
          [C, 1, '2701', '(a)(1)', 'M2', { ...n(1), ...ocr }],
          [D, 2, '2701', 'A1', 'M2', { disposition: 'Withdrawn' }],
          [D, 2, '5104', null, 'M2', says('Resist Arrest/Other Law Enforce')],
          [D2, 3, '2701', 'A1', 'M2'],
          ...more,
        ],
        {
          [C]: { complaint: ['20260301'] },
          [D]: { ...another, docket: ['MJ-00000-CR-0000345-2026'] },
          [D2]: { ...one, docket: ['MJ-00000-CR-0000210-2026'] },
          [N]: { ...one, docket: ['MJ-00000-CR-0000210-2026'] },
        },
      ),
    { job } = await start(make([[N, 4, '2701', 'A1', null, { counts: null }]]));
  job.sayCase(D2, 'same');
  const o = job.caseOf(2);
  assert.deepEqual([o.sure, o.what, o.here, o.there], [false, 'OTN', 'X 765432-1', 'X 123456-7']);
  assert.equal(R.asks(job.s.review, job.s.reading.extraction, 2), true, 'the page is not finished with the others');
  assert.equal(job.caseOf(4), null, 'the notice of the same case is not asked about');
  job.sayCase(D, 'other');
  assert.deepEqual([open(job), job.beside('r1').flatMap(b => b.dispositions)], [['r1', 'r2', 'r3'], []]);
});
test('a line that a person checked goes before one that they skipped when a charge is corrected later', async () => {
  const { job, at } = await start(
    doc([
      [D, 1, '2701', 'A1', 'M2', { disposition: 'Withdrawn' }],
      [D, 1, '2701', 'A1', 'M2', { disposition: 'Held for Court' }],
      [C, 2, '2701', '(a)(3)', 'M2', { ...n(1), ...ocr }],
    ]),
  );
  job.goto(1);
  job.skip('r1');
  job.check('r2');
  job.goto(2);
  job.fill('r3', { subsection: '(a)(1)' });
  job.check('r3');
  assert.deepEqual(R.repeatsNow(job.s.review).r2.to, ['r3']);
  assert.deepEqual([at('r1').status, R.leftOut(job.s.review).map(e => e.id)], ['excluded', ['r1']]);
  assert.deepEqual(
    job.beside('r3').flatMap(b => b.dispositions),
    ['Held for Court'],
  );
});
test('“It is the same case” joins a charge that was checked on both papers, also after a small correction', async () => {
  for (const [read, typed, there] of [
    [[C, 1, '3921', null, null, { ...theft, ...ocr }], { grade: 'M1' }, 'M1'],
    [[C, 1, '3921', '(a)', 'M1', { ...says('Theft By Unlawful Takinq'), ...ocr }], theft, 'F3'],
  ]) {
    const { job } = await start(
      doc([read, [D, 2, '3921', 'A', there, theft]], {
        [C]: one,
        [D]: { ...another, docket: ['MJ-00000-CR-0000999-2026'] },
      }),
    );
    /* The number on the form is only in a picture. A printed page has it too, so it was not misread. */
    job.s.reading.extraction.pages[0].method = 'pdf_text';
    job.fill('r1', typed);
    job.check('r1');
    job.goto(2);
    job.check('r2');
    job.sayCase(D, 'same');
    assert.deepEqual([R.repeatsNow(job.s.review).r2?.to, told(job).joined], [['r1'], ['r2']], there);
  }
});
test('a page is asked about, and named, as the last step says it', async () => {
  /* The charges of the docket sheet fit both complaints once the second one is another case. */
  const x = doc(
      [
        [C, 1, '2701', '(a)(1)', 'M2', n(1)],
        [C2, 2, '2701', '(a)(1)', 'M2', n(1)],
        [CP, 3, '2701', 'A1', 'M2'],
      ],
      { [C]: one, [C2]: { incident: ['26-08811'] }, [CP]: { docket: ['CP-00-CR-0000789-2026'] } },
    ),
    { job } = await start(x);
  job.sayCase(C2, 'other');
  assert.deepEqual([job.caseOf(3)?.sure, job.caseOf(3)?.none], [false, true]);
  assert.equal(R.asks(job.s.review, x, 3), true);
});
test('a skipped count whose quantity was not read is one, and nobody is offered to add it again', async () => {
  for (const out of ['r1', 'r2']) {
    const { job } = await start(
      doc([
        [C, 1, '2701', '(a)(1)', 'M2', { ...n(1), counts: out === 'r1' ? null : 1 }],
        [C, 1, '2701', '(a)(1)', 'M2', { ...n(2), counts: out === 'r2' ? null : 1 }],
        [D, 2, '2701', 'A1', 'M2'],
        [D, 2, '2701', 'A1', 'M2'],
      ]),
    );
    job.skip(out);
    const kept = out === 'r1' ? 'r2' : 'r1';
    job.check(kept);
    assert.deepEqual(
      job.beside(kept).map(b => b.more),
      [0],
      out,
    );
  }
});
test('a skipped line that a correction ties to a charge is skipped again when the next one lets it go', async () => {
  const { job, at } = await start(
    doc([
      [D, 1, '2706', 'A1', 'M1', { ...threats, disposition: 'Withdrawn' }],
      [D, 1, '2701', 'A1', 'M2'],
      [C, 2, '2901', '(a)(1)', 'F1', { ...n(1), ...says('Kidnapping'), ...ocr }],
      [C, 2, '2701', '(a)(1)', 'M2', { ...n(2), ...ocr }],
    ]),
  );
  job.goto(1);
  job.skip('r1');
  job.goto(2);
  job.fill('r3', { section: '2706', grade: 'M1', description: 'Terroristic Threats' });
  job.check('r3');
  assert.deepEqual(R.repeatsNow(job.s.review).r1.to, ['r3']);
  job.reopen('r3');
  job.fill('r3', { section: '2902', grade: 'M1', description: 'Unlawful Restraint' });
  job.check('r3');
  assert.deepEqual([at('r1').status, R.leftOut(job.s.review).map(e => e.id), open(job)], ['excluded', ['r1'], ['r4']]);
  /* A person can still list it as a charge of its own. */
  job.reset('r3');
  job.fill('r3', { section: '2706', grade: 'M1', description: 'Terroristic Threats' });
  job.check('r3');
  job.split('r1');
  assert.equal(at('r1').status, 'pending');
});
