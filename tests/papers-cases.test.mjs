/* What a second check of December 28, 2026, made with an AI tool, found in the matching of several papers: each case that went wrong, as a small made-up document. What is expected here was written down by hand from the papers that each document stands for, before the code was run. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../src/app/intake/papers.mjs';
import * as R from '../src/app/intake/review.mjs';
import { gradeOf } from '../src/app/intake/papers.mjs';
import { C, D, N, doc, listed, start, to } from './papers-kit.mjs';

const C2 = 'complaint:2',
  D2 = 'mdj_docket:2',
  CP = 'cp_docket:1',
  I = 'information:1',
  N2 = 'notice:2',
  ocr = { flags: ['ocr'] },
  n = number => ({ number: String(number) }),
  says = description => ({ description }),
  theft = says('Theft By Unlawful Taking'),
  stolen = says('Receiving Stolen Property'),
  threats = says('Terroristic Threats'),
  open = job => job.s.review.entries.filter(e => e.status === 'pending').map(e => e.id),
  told = job => Object.fromEntries(Object.entries(job.s.told || {}).map(([k, l]) => [k, l.map(e => e.id)])),
  /* The numbers of two made-up cases. The two defendants of one incident share its number. */
  A = {
    otn: ['X 123456-7'],
    docket: ['MJ-00000-CR-0000123-2026'],
    cp: ['CP-00-CR-0000456-2026'],
    complaint: ['20260111'],
    incident: ['PA2026-000111'],
  },
  B = {
    otn: ['X 765432-1'],
    docket: ['MJ-00000-CR-0000999-2026'],
    cp: ['CP-00-CR-0000789-2026'],
    complaint: ['20260999'],
    incident: ['PA2026-000999'],
  },
  some = (o, ...keys) => Object.fromEntries(keys.map(k => [k === 'cp' ? 'docket' : k, o[k]]));

/* ---- which papers are of one case ---- */
test('the docket sheet of another defendant after the same incident is another case', () => {
  const x = doc(
    [
      [C, 1, '3921', '(a)', 'M1', theft],
      [C, 1, '3925', '(a)', 'M1', stolen],
      [D, 2, '3921', 'A', 'M1', theft],
      [D, 2, '3925', 'A', 'M1', stolen],
      [D2, 3, '3921', 'A', 'M1', theft],
      [D2, 3, '3925', 'A', 'M1', stolen],
    ],
    {
      [C]: some(A, 'complaint', 'incident'),
      [D]: some(A, 'otn', 'docket', 'incident'),
      [D2]: { ...some(B, 'otn', 'docket'), incident: A.incident },
    },
  );
  assert.deepEqual(listed(x), ['r1', 'r2', 'r5', 'r6']);
  assert.deepEqual([P.otherCase(x, D), P.otherCase(x, D2).sure, P.otherCase(x, D2).what], [null, true, 'OTN']);
});
test('a complaint goes with the paper that has its own number before one that shares only the incident', () => {
  const x = doc(
    [
      [C, 1, '2701', '(a)(1)', 'M2'],
      [C2, 2, '2701', '(a)(1)', 'M2'],
      [D, 3, '2701', 'A1', 'M2'],
      [D2, 4, '2701', 'A1', 'M2'],
    ],
    {
      [C]: { complaint: B.complaint, incident: A.incident },
      [C2]: some(A, 'otn', 'complaint', 'incident'),
      [D]: some(A, 'docket', 'otn', 'incident'),
      [D2]: some(B, 'docket', 'otn', 'complaint'),
    },
  );
  assert.deepEqual(to(x), { r3: 'r2', r4: 'r1' });
});
test('an information of another case is known by a later paper', () => {
  const x = doc(
    [
      [C, 1, '3921', '(a)', 'M1', theft],
      [I, 2, '3921', '(a)', 'M1', theft],
      [I, 2, '3304', '(a)(1)', 'M2', says('Criminal Mischief')],
      [CP, 3, '3921', 'A', 'M1', theft],
    ],
    { [C]: some(A, 'otn'), [I]: some(B, 'cp'), [CP]: some(A, 'otn', 'cp') },
  );
  assert.deepEqual(to(x), { r4: 'r1' });
  assert.equal(P.otherCase(x, I).sure, true);
});
test('a hearing notice that names two cases lists nothing again', () => {
  const x = doc(
    [
      [C, 1, '2701', '(a)(1)', 'M2'],
      [C2, 2, '3921', '(a)', 'M1', theft],
      [C2, 2, '3925', '(a)', 'M1', stolen],
      [N, 3, '2701', 'A1', null],
      [N, 3, '3921', 'A', null, theft],
      [N, 3, '3925', 'A', null, stolen],
    ],
    { [C]: some(A, 'otn'), [C2]: some(B, 'otn'), [N]: { otn: [...A.otn, ...B.otn] } },
  );
  assert.deepEqual(to(x), { r4: 'r1', r5: 'r2', r6: 'r3' });
});
test('a paper without any number goes to the case that has its charges', () => {
  const T = 'charge_attachment:1',
    x = doc(
      [
        [C, 1, '2701', '(a)(1)', 'M2'],
        [C2, 2, '3921', '(a)', 'M1', theft],
        [C2, 2, '3925', '(a)', 'M1', stolen],
        [T, 3, '3921', 'A', null, theft],
        [T, 3, '3925', 'A', null, stolen],
      ],
      { [C]: some(A, 'otn'), [C2]: some(B, 'otn') },
    );
  assert.deepEqual(to(x), { r4: 'r2', r5: 'r3' });
});
test('what a person says about a complaint goes for the papers that belong to it', async () => {
  const x = doc(
      [
        [C, 1, '2701', '(a)(1)', 'M2'],
        [C2, 2, '3921', '(a)', 'M1', { ...theft, ...ocr }],
        [C2, 2, '3925', '(a)', 'M1', { ...stolen, ...ocr }],
        [D, 3, '3921', 'A', 'M1', theft],
        [D, 3, '3925', 'A', 'M1', stolen],
        [CP, 4, '3921', 'A', 'M1', theft],
        [CP, 4, '3925', 'A', 'M1', stolen],
      ],
      {
        [C]: some(A, 'complaint'),
        [C2]: some(B, 'complaint'),
        [D]: some(B, 'complaint', 'docket', 'otn'),
        [CP]: some(B, 'cp', 'otn'),
      },
    ),
    { job } = await start(x);
  assert.deepEqual(open(job), ['r1', 'r2', 'r3']);
  for (const word of ['other', 'same', 'other']) {
    job.sayCase(C2, word);
    assert.deepEqual(open(job), ['r1', 'r2', 'r3'], word);
    assert.deepEqual([job.isOther(D), job.isOther(CP)], Array(2).fill(word === 'other'), word);
  }
});
test('the page says the same about its case as the list does', async () => {
  const x = doc(
      [
        [C, 1, '2701', '(a)(1)', 'M2'],
        [N, 2, '2701', 'A1', null],
        [D, 3, '2701', 'A1', 'M2'],
      ],
      { [C]: some(A, 'otn'), [N]: some(B, 'otn'), [D]: some(B, 'otn') },
    ),
    { job } = await start(x);
  assert.deepEqual([job.caseOf(2).sure, job.caseOf(3).sure, open(job)], [true, true, ['r1', 'r3']]);
  job.sayCase(D, 'same');
  /* The notice goes with the docket sheet, so nothing is left to ask on its page. Before that its page still named the two numbers, while the last step said nothing. */
  assert.deepEqual([job.isOther(N), job.caseOf(2), open(job)], [false, null, ['r1']]);
});
test('two complaints from pictures with other numbers throughout: printed text beside them settles it', () => {
  const rows = [
      [C, 1, '3921', '(a)', 'M1', { ...theft, ...ocr }],
      [C2, 2, '3921', '(a)', 'M1', { ...theft, ...ocr }],
    ],
    refs = { [C]: some(A, 'complaint', 'incident'), [C2]: some(B, 'complaint', 'incident') },
    x = doc(rows, refs);
  /* The form of a complaint is read from a picture, so its number can be wrong: a question. */
  assert.deepEqual([listed(x).length, P.otherCase(x, C2).sure], [1, false]);
  /* The affidavits behind them print the same numbers as text. */
  x.pages.push(
    { page: 3, group: null, row_ids: [], flags: [], method: 'pdf_text', references: refs[C] },
    { page: 4, group: null, row_ids: [], flags: [], method: 'pdf_text', references: refs[C2] },
  );
  assert.deepEqual([listed(x).length, P.otherCase(x, C2).sure], [2, true]);
});

/* ---- the sheets of one paper ---- */
test('the sheets of one complaint in the wrong order: two counts of one offense stay two', () => {
  const x = doc(
      [
        [C, 1, '3921', '(a)', 'M1', { ...theft, ...n(3) }],
        [C, 1, '2709', '(a)(1)', 'S', { ...says('Harassment'), ...n(4) }],
        [C2, 2, '3921', '(a)', 'M1', { ...theft, ...n(1) }],
        [C2, 2, '3304', '(a)(1)', 'M2', { ...says('Criminal Mischief'), ...n(2) }],
        [D, 3, '3921', 'A', 'M1', theft],
        [D, 3, '3304', 'A1', 'M2', says('Criminal Mischief')],
        [D, 3, '3921', 'A', 'M1', theft],
        [D, 3, '2709', 'A1', 'S', says('Harassment')],
      ],
      { [C]: some(A, 'otn'), [C2]: some(A, 'otn'), [D]: some(A, 'otn') },
    ),
    sheet = (page, printed) => Object.assign(x.pages[page - 1], { printed_page: printed, printed_total: 3 });
  sheet(1, 2);
  sheet(2, 1);
  assert.deepEqual(listed(x), ['r1', 'r2', 'r3', 'r4']);
  assert.equal(new Set(Object.values(to(x))).size, 4, 'each line of the docket sheet has a charge of its own');
  /* The very same page of a second copy is not the next sheet. */
  sheet(2, 2);
  assert.deepEqual(listed(x), ['r1', 'r2', 'r4']);
});
test('a second notice after a charge was withdrawn is no further sheet of the first one', async () => {
  const three = [
      ['3921', 'A', null, theft],
      ['3925', 'A', null, stolen],
      ['3304', 'A1', null, says('Criminal Mischief')],
    ],
    on = (g, page, l) => l.map(r => [g, page, ...r]),
    first = [
      [C, 1, '3921', '(a)', 'M1', theft],
      [C, 1, '3925', '(a)', 'M1', stolen],
      [C, 1, '3304', '(a)(1)', 'M2', says('Criminal Mischief')],
    ];
  for (const [name, second] of [
    ['one is gone', three.slice(0, 2)],
    ['the first is gone', three.slice(1)],
    ['another order', [three[2], three[0], three[1]]],
  ]) {
    const x = doc([...first, ...on(N, 2, three), ...on(N2, 3, second)]),
      { job } = await start(x);
    assert.deepEqual(open(job), ['r1', 'r2', 'r3'], name);
    assert.ok(
      ['r1', 'r2', 'r3'].every(id => job.beside(id).every(b => !b.more)),
      name,
    );
  }
  /* A list that goes on over two sheets says each charge once. */
  const long = doc([...first, ...on(N, 2, three.slice(0, 2)), ...on(N2, 3, three.slice(2))]);
  assert.deepEqual(listed(long), ['r1', 'r2', 'r3']);
});

/* ---- which rows are one charge ---- */
test('two conspiracies on the docket sheet, one count on the complaint: the second is asked about', () => {
  const x = doc([
    [C, 1, '903', null, 'F1', says('Criminal Conspiracy')],
    [D, 2, '903', null, 'F1', says('Conspiracy - Robbery-Threat Immed Ser Injury')],
    [D, 2, '903', null, 'F1', says('Conspiracy - Burglary - Overnight Accommodations')],
  ]);
  assert.deepEqual(listed(x), ['r1', 'r3']);
});
test('two offenses whose sections differ by one figure are two in printed text, and also in a scan when one is the graver', () => {
  const rows = more => [
    [C, 1, '3126', '(a)(1)', 'M2', { ...says('Indecent Assault'), ...more }],
    [I, 2, '3125', '(a)(1)', null, { ...says('Aggravated Indecent Assault'), ...more }],
  ];
  assert.equal(listed(doc(rows({}))).length, 2);
  assert.equal(listed(doc(rows(ocr))).length, 2);
  /* Read wrong in a scan, with the same words: one charge. */
  const x = doc([
    [C, 1, '2706', '(a)(1)', 'M1', { ...threats, ...ocr }],
    [D, 2, '2708', 'A1', 'M1', { ...threats, ...ocr }],
  ]);
  assert.deepEqual(to(x), { r2: 'r1' });
});
test('an attempted homicide and an attempted murder of the first degree are one charge', () => {
  const x = doc([
    [C, 1, '901', '(a)', 'F1', says('Criminal Attempt Homicide')],
    [D, 2, '901', 'A', 'F1', says('Criminal Attempt - Murder Of The First Degree')],
  ]);
  assert.deepEqual(to(x), { r2: 'r1' });
});
test('a grade in words is the grade, and nothing is said to differ', () => {
  for (const [said, grade] of [
    ['Felony of the First Degree', 'F1'],
    ['Felony of the 1st Degree', 'F1'],
    ['Felony of the Second Degree', 'F2'],
    ['Felony of the Third Degree', 'F3'],
    ['Misdemeanor of the First Degree', 'M1'],
    ['Misdemeanor of the 3rd Degree', 'M3'],
    ['Felony', 'F'],
    ['Misdemeanor', 'M'],
    ['Summary Offense', 'S'],
    ['Summary', 'S'],
    ['F1', 'F1'],
    ['M2', 'M2'],
    ['S', 'S'],
  ])
    assert.equal(gradeOf(said), grade, said);
  const x = doc([
    [I, 1, '2702', null, 'Felony of the First Degree', says('Aggravated Assault')],
    [D, 2, '2702', 'A1', 'F1', says('Aggravated Assault')],
  ]);
  assert.deepEqual(to(x), { r2: 'r1' });
  assert.deepEqual(P.besideOf(x, P.foldsOf(x), 'r1', x.charges[0])[0].grade, []);
});
test('the short names of the Crimes Code and the Vehicle Code, and a subsection written into the section', () => {
  const x = doc([
    [C, 1, '2701', '(a)(1)', 'M2', { title: 'CC' }],
    [C, 1, '2706', '(a)(1)', 'M1', { title: 'PACC', ...threats }],
    [C, 1, '2705', null, 'M2', { title: 'Crimes Code', ...says('Recklessly Endangering Another Person') }],
    [C, 1, '3714', '(a)', 'S', { title: 'VC', ...says('Careless Driving') }],
    [C, 1, '3921A', null, 'M1', theft],
    [C, 1, '780113', '(a)(16)', 'M', { title: '35', ...says('Possession of Controlled Substance') }],
    [D, 2, '2701', 'A1', 'M2'],
    [D, 2, '2706', 'A1', 'M1', says('Terroristic Threats W/ Int To Terrorize')],
    [D, 2, '2705', null, 'M2', says('Recklessly Endangering Another Person')],
    [D, 2, '3714', 'A', 'S', { title: '75', ...says('Careless Driving') }],
    [D, 2, '3921', 'A', 'M1', says('Theft By Unlaw Taking-Movable Prop')],
    [D, 2, '780-113', 'A16', 'M', { title: '35', ...says('Int Poss Contr Subst By Per Not Reg') }],
  ]);
  assert.deepEqual(to(x), { r7: 'r1', r8: 'r2', r9: 'r3', r10: 'r4', r11: 'r5', r12: 'r6' });
  /* § 3802 of title 75 is no § 3802 of title 18. */
  const y = doc([
    [C, 1, '3742', null, 'F3', { title: 'CC', ...says('Xaaaa') }],
    [D, 2, '3742', null, 'F3', { title: '75', ...says('Accidents Involving Death Or Injury') }],
  ]);
  assert.equal(listed(y).length, 2);
});
test('a scan: strokes that run together, a misread title, and a subsection that became part of the number', () => {
  const scan = o => ({ ...o, ...ocr }),
    x = doc([
      [C, 1, '3701', '(a)(1)(ii)', 'F1', scan(says('Robbery'))],
      [C, 1, '3802', '(a)(1)', 'M', scan({ title: '90', ...says('DUI General Impairment') })],
      [C, 1, '550341', null, 'S', scan(says('Disorderly Conduct'))],
      [D, 2, '3701', 'All', 'F1', scan(says('Robbery-Threat Immed Ser Injury'))],
      [D, 2, '3802', 'A1*', 'M', scan({ title: '75', ...says('DUI: Gen Imp/Inc of Driving Safely - 1st Off') })],
      [D, 2, '5503', 'A1', 'S', scan(says('Disorderly Conduct Engage In Fighting'))],
    ]);
  assert.deepEqual(to(x), { r4: 'r1', r5: 'r2', r6: 'r3' });
  /* The same in printed text is what it says. */
  for (const r of x.charges) r.flags = [];
  assert.deepEqual(to(x), {});
});

/* ---- while a person checks ---- */
const two = () =>
  doc(
    [
      [C, 1, '2701', '(a)(1)', 'M2', n(1)],
      [C, 1, '2706', '(a)(1)', 'M1', { ...threats, ...n(2) }],
      [D, 2, '2701', 'A1', 'M2'],
      [D, 2, '2706', 'A1', 'M1', threats],
    ],
    { [C]: some(A, 'otn'), [D]: some(B, 'otn') },
  );
test('a charge that was joined to one that a person added comes back when that one is taken away', async () => {
  const x = doc([
      [C, 1, '2701', '(a)(1)', 'M2', n(1)],
      [D, 2, '2701', 'A1', 'M2'],
      [D, 2, '5503', 'A1', 'S', says('Disorderly Conduct')],
    ]),
    { job, at } = await start(x);
  job.addRow();
  const made = job.s.row;
  job.fill(made, { number: '2', counts: '1', title: '18', section: '5503', grade: 'M3', description: 'Conduct' });
  job.join('r3', made);
  assert.equal(at('r3').status, 'excluded');
  job.fill(made, Object.fromEntries(R.FIELDS.map(f => [f, ''])));
  job.skip(made);
  assert.deepEqual([at(made), at('r3').status, told(job).back], [undefined, 'pending', ['r3']]);
});
test('charges that were checked or skipped first, and then the paper is of the same case: each stands once', async () => {
  let { job, at } = await start(two());
  job.goto(2);
  job.check('r3');
  job.sayCase(D, 'same');
  assert.deepEqual([at('r3').status, at('r4').status], ['excluded', 'excluded']);
  /* moved: since December 30, 2026, a line that goes from one charge to another is named too. */
  assert.deepEqual(told(job), { joined: ['r3', 'r4'], passed: [], moved: [], back: [] });
  assert.deepEqual(
    R.leftOut(job.s.review).map(e => e.id),
    [],
  );
  ({ job, at } = await start(two()));
  job.goto(2);
  job.skip('r3');
  job.skip('r4');
  job.sayCase(D, 'same');
  assert.deepEqual(
    [Object.keys(job.s.review.same), R.leftOut(job.s.review).length],
    [['r3', 'r4'], 0],
    'a skipped line of the docket sheet is the charge that the complaint has',
  );
  /* The charge of the complaint was skipped. The one that a person wants in the case stays in it. */
  ({ job, at } = await start(two()));
  job.skip('r1');
  job.skip('r2');
  job.goto(2);
  job.check('r3');
  job.sayCase(D, 'same');
  assert.deepEqual([at('r3').status, at('r4').status], ['checked', 'excluded']);
  assert.deepEqual(told(job), { joined: [], passed: ['r4'], moved: [], back: [] });
});
test('what is said about one paper leaves the decisions on the others alone', async () => {
  const x = two(),
    more = doc(
      [
        ...x.charges.map(r => [
          r.group,
          r.evidence.page,
          r.section,
          r.subsection,
          r.grade,
          { ...says(r.description), number: r.number },
        ]),
        [N, 3, '2701', 'A1', null],
        [CP, 4, '2706', 'A3', 'M1', threats],
      ],
      { [C]: some(A, 'otn'), [D]: some(B, 'otn'), [N]: { otn: ['X 123456-9'] }, [CP]: some(A, 'otn') },
    ),
    { job, at } = await start(more);
  job.goto(4);
  job.join('r6', 'r2');
  assert.equal(job.s.review.same.r6.by, 'join');
  for (const word of ['same', 'other', 'same']) {
    job.goto(2);
    job.sayCase(D, word);
    assert.deepEqual([at('r6').status, job.s.review.same.r6], ['excluded', { to: ['r2'], by: 'join' }], word);
    assert.ok(!told(job).back?.includes('r6'), word);
  }
});
test('a row whose match no longer fits keeps what a person decided about it', async () => {
  const { job, at } = await start(two());
  job.goto(2);
  job.check('r3');
  job.skip('r4');
  job.goto(1);
  job.fill('r1', { section: '2902', subsection: '(a)(1)', grade: 'M1', description: 'Unlawful Restraint' });
  job.fill('r2', { section: '5503', subsection: '(a)(1)', grade: 'S', description: 'Disorderly Conduct' });
  job.check('r1');
  job.check('r2');
  job.goto(2);
  job.sayCase(D, 'same');
  assert.deepEqual([at('r3').status, at('r4').status], ['checked', 'excluded']);
  assert.deepEqual([Object.keys(job.s.review.same), job.s.told], [[], null]);
});
test('a row that is let go can be the one that another row repeats: both come back', async () => {
  /* The docket line was misread as an offense that the notice has. */
  const x = doc([
      [C, 1, '2701', '(a)(1)', 'M2', n(1)],
      [N, 2, '2701', 'A1', null],
      [N, 2, '2706', 'A1', null, threats],
      [D, 3, '2706', 'A1', 'M2', says('Simple Assault')],
    ]),
    { job, at } = await start(x);
  job.goto(3);
  if (at('r4').status === 'excluded') job.split('r4');
  job.fill('r4', { section: '2701', description: 'Simple Assault' });
  job.goto(1);
  job.check('r1');
  job.goto(3);
  if (at('r4').status === 'pending') job.check('r4');
  assert.deepEqual([at('r4').status, at('r3').status], ['excluded', 'pending']);
  assert.deepEqual(R.repeatsNow(job.s.review).r4.to, ['r1']);
});
test('what is said beside a charge uses the corrected line, not the misreading', async () => {
  const x = doc([
      [C, 1, '2701', '(a)(1)', 'M2', n(1)],
      [D, 2, '2707', 'A1', 'M2', says('Xaaaa')],
    ]),
    { job, at } = await start(x);
  job.check('r1');
  job.goto(2);
  job.fill('r2', { section: '2701', description: 'Simple Assault' });
  job.check('r2');
  assert.equal(at('r2').status, 'excluded');
  assert.deepEqual(
    job.beside('r1').map(b => [b.name, b.section, b.more]),
    [['docket sheet', [], 0]],
  );
});

/* ---- many made-up packets of two cases ---- */
test('two cases in one PDF, in any order and with any of their numbers missing: no charge of one case comes twice, and none goes into the other case unasked', () => {
  let s = 20261228;
  const rnd = () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    f = p => rnd() < p,
    mix = l =>
      l
        .map(y => [rnd(), y])
        .sort((a, b) => a[0] - b[0])
        .map(y => y[1]);
  let seen = 0;
  for (const shared of [false, true])
    for (let k = 0; k < 1500; k++) {
      const papers = [],
        count = {};
      [A, { ...B, ...(shared && { incident: A.incident }) }].forEach((c, i) => {
        const put = (kind, keep) =>
          papers.push({ i, kind, refs: some(c, ...Object.keys(keep).filter(y => f(keep[y]))) });
        if (f(0.7)) put('complaint', { otn: 0.6, complaint: 0.7, incident: 0.7 });
        if (f(0.6)) put('mdj_docket', { docket: 1, otn: 0.8, complaint: 0.5, incident: 0.5 });
        if (f(0.6)) put('notice', { docket: 1, otn: 0.7 });
        if (f(0.4)) put('information', { cp: 1, otn: 0.7 });
        if (f(0.4)) put('cp_docket', { cp: 1, otn: 0.9 });
      });
      const l = mix(papers).map(p => ({ ...p, group: `${p.kind}:${(count[p.kind] = (count[p.kind] || 0) + 1)}` }));
      if (l.length < 2) continue;
      seen++;
      const x = doc(
          l.map((p, j) => [p.group, j + 1, '2701', '(a)(1)', 'M2']),
          Object.fromEntries(l.map(p => [p.group, p.refs])),
        ),
        same = P.foldsOf(x),
        at = j => same[`r${j + 1}`]?.to[0] || `r${j + 1}`,
        /* Two papers belong together when a chain of numbers leads from one to the other. A shared incident alone does not. */
        id = l.map((_, j) => j),
        root = j => (id[j] === j ? j : root(id[j])),
        has = (p, q, k) => (p.refs[k] || []).some(v => q.refs[k]?.includes(v)),
        unlike = (p, q) =>
          has({ refs: { d: ['1'] } }, { refs: { d: ['1'] } }, 'd') &&
          ['otn', 'docket'].some(
            k =>
              p.refs[k] &&
              q.refs[k] &&
              (k === 'otn' || p.refs[k][0].slice(0, 2) === q.refs[k][0].slice(0, 2)) &&
              !has(p, q, k),
          );
      l.forEach((p, a) =>
        l.slice(0, a).forEach((q, b) => {
          if (['otn', 'docket', 'complaint', ...(shared ? [] : ['incident'])].some(k => has(p, q, k)))
            id[root(a)] = root(b);
        }),
      );
      l.forEach((p, a) =>
        l.slice(0, a).forEach((q, b) => {
          const all = JSON.stringify(l.map(y => [y.group, y.i, y.refs]));
          if (root(a) === root(b))
            assert.equal(at(a), at(b), `the same charge twice: ${p.group}, ${q.group} of ${all}`);
          else if (at(a) === at(b) && unlike(p, q))
            assert.ok(
              P.otherCase(x, p.group) || P.otherCase(x, q.group),
              `joined unasked: ${p.group}, ${q.group} of ${all}`,
            );
        }),
      );
    }
  assert.ok(seen > 2000);
});
