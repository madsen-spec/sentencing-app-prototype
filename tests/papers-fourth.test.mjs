/* What the last check found on December 30, 2026: a line that tells of something else than its charge went into it without a question on three ways, an answer could leave a person with no page to go to, and one right answer about a case moved two others. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { C, CP, I, ONE, ONE_CP, links, linksOf, paper, settle, start } from './papers-kit.mjs';
import * as R from '../src/app/intake/review.mjs';
import { captionIn } from '../src/app/intake/printed.mjs';

const INFO = 'information:1',
  C2 = 'complaint:2',
  DRILL = 'removed a drill from the shelf of a hardware store',
  NOVELS = 'left a book shop with four novels under a coat',
  RAZORS = 'concealed razors in a backpack at the pharmacy',
  theft = (group, page, number, act, day, more = {}) => [
    group,
    page,
    number,
    more.section || '3929',
    /docket/.test(group) ? 'A1' : '(a)(1)',
    'M1',
    { description: 'Retail Theft', act, day, ...more },
  ],
  hit = (group, page, number, act, day, more = {}) => [
    group,
    page,
    number,
    '2701',
    /docket/.test(group) ? 'A1' : '(a)(1)',
    'M2',
    { act, day, ...more },
  ],
  refs = { [C]: ONE, [INFO]: ONE_CP, [CP]: ONE_CP, [I]: ONE_CP },
  begin = async (...rows) => (await start(...paper(rows, refs))).job,
  /* The lines that are asked about, as soon as the file is read. notes: { page: what stands above the list }. */
  asks = (first, later, notes) =>
    Object.entries(R.begin(...paper([...first, ...later], refs, notes)).same)
      .filter(([, s]) => s.strange)
      .map(([id]) => id),
  odd = job => Object.keys(job.s.review.same).filter(id => R.isStrange(job.s.review, id)),
  open = (job, page) => R.openOn(job.s.review, job.s.reading.extraction, page),
  done = job => R.isDone(job.s.review, job.s.reading.extraction);

test('a new count under a number that became free is listed, also where its words are like those of another count', async () => {
  for (const [first, again, fresh] of [
    [DRILL, DRILL, 'removed a ladder from the shelf of a hardware store'],
    [
      DRILL,
      'did take merchandise offered for sale from a hardware store without paying',
      'did take a ladder offered for sale from a hardware store without paying',
    ],
  ]) {
    const job = await begin(
      theft(C, 1, '1', first, '01/05/2026'),
      theft(C, 1, '2', RAZORS, '02/03/2026'),
      theft(INFO, 2, '1', again, '01/05/2026'),
      theft(INFO, 2, '2', fresh, '03/21/2026'),
    );
    assert.deepEqual(linksOf(job), { r3: 'r1' });
  }
  const job = await begin(
    hit(C, 1, '1', 'struck Avery Doe with a closed fist', '01/05/2026'),
    hit(C, 1, '2', 'kicked a man near the parking garage', '02/03/2026'),
    hit(INFO, 2, '1', 'struck Avery Doe with a closed fist', '01/05/2026'),
    hit(INFO, 2, '2', 'threw a bottle at Avery Doe outside the tavern', '03/21/2026'),
  );
  assert.deepEqual(linksOf(job), { r3: 'r1' });
});

test('a paper after a line that tells of something else asks too, and follows that line once it is a charge of its own', async () => {
  const job = await begin(
      theft(C, 1, '1', DRILL, '02/03/2026'),
      theft(INFO, 2, '1', NOVELS, '05/09/2026'),
      theft(CP, 3, '1', undefined, '05/09/2026', { end: 'Nolle Prossed' }),
    ),
    was = structuredClone(job.s.review);
  assert.deepEqual(linksOf(job), { r2: 'r1', r3: 'r1' });
  assert.deepEqual(odd(job), ['r2', 'r3'], 'the docket sheet has the other day as well');
  job.goto(2);
  job.split('r2');
  assert.deepEqual(linksOf(job), { r3: 'r2' });
  assert.match(job.endedBy('r2'), /Nolle Prossed/);
  assert.equal(job.endedBy('r1') || '', '', 'the outcome is not told of the other theft');
  /* And back, with everything as it was. */
  assert.equal(job.near('r2').id, 'r1');
  job.join('r2', 'r1');
  assert.deepEqual(job.s.review.same, was.same);
  assert.deepEqual(job.s.review.first, was.first);
  assert.equal(R.sawDoubt(job.s.review, 'r2'), true, 'the person has just compared the two');
  assert.equal(R.sawDoubt(job.s.review, 'r3'), false);
  /* An answer about the case of a paper keeps what a person listed. */
  const { job: two } = await start(
    ...paper(
      [
        theft(C, 1, '1', DRILL, '02/03/2026'),
        theft(INFO, 2, '1', NOVELS, '05/09/2026'),
        theft(CP, 3, '1', undefined, '05/09/2026'),
      ],
      { ...refs, [CP]: { docket: ['CP-12-CR-0000090-2026'], otn: ['T 765432-1'] } },
    ),
  );
  two.sayCase(CP, 'same');
  assert.deepEqual(linksOf(two), { r2: 'r1', r3: 'r1' });
  two.split('r2');
  assert.deepEqual(linksOf(two), { r3: 'r2' });
  two.sayCase(CP, 'other');
  assert.deepEqual(linksOf(two), {});
  two.sayCase(CP, 'same');
  assert.deepEqual(linksOf(two), { r3: 'r2' });
  assert.equal(two.near('r2').id, 'r1');
});

test('a correction does not take away a charge with another act on another day that a person checked', async () => {
  const on = () =>
      begin(theft(C, 1, '1', DRILL, '01/05/2026', { section: '3920' }), theft(INFO, 2, '1', NOVELS, '05/09/2026')),
    fix = job => {
      job.goto(1);
      job.change('r1', 'section', '3929');
      job.check('r1');
    },
    job = await on();
  assert.deepEqual(linksOf(job), {});
  job.goto(2);
  job.check('r2');
  job.finish();
  fix(job);
  assert.deepEqual(linksOf(job), {});
  job.finish();
  assert.equal(done(job), true);
  assert.equal(job.near('r2').id, 'r1', 'the row offers to join the two');
  /* Not checked yet, it is a repeat, as if the section had been read right. Then a person has to look at it. */
  const other = await on();
  fix(other);
  assert.deepEqual(linksOf(other), { r2: 'r1' });
  assert.deepEqual(odd(other), ['r2']);
  assert.deepEqual(open(other, 2), { rows: 0, areas: 1 });
  other.goto(2);
  other.split('r2');
  assert.deepEqual(linksOf(other), {});
});

test('listing a line on its own changes no other line that a person checked or skipped', async () => {
  for (const act of ['check', 'skip']) {
    const job = await begin(
        theft(C, 1, '1', DRILL, '02/03/2026'),
        theft(CP, 2, '1', undefined, '05/09/2026'),
        theft(CP, 2, '2'),
      ),
      state = () => job.s.review.entries.map(e => [e.id, e.status, linksOf(job)[e.id] || '']);
    job.check('r1');
    job.goto(2);
    job[act]('r3');
    const was = state();
    assert.deepEqual(was[2], ['r3', act === 'skip' ? 'excluded' : 'checked', '']);
    job.split('r2');
    assert.deepEqual(state()[2], was[2]);
    job.join('r2', 'r1');
    assert.deepEqual(state(), was, act);
  }
});

test('a line that a person skipped asks nothing when a correction makes it a repeat', async () => {
  const job = await begin(
    theft(C, 1, '1', DRILL, '01/05/2026', { section: '3920' }),
    theft(INFO, 2, '1', NOVELS, '05/09/2026'),
  );
  job.goto(2);
  job.skip('r2');
  job.finish();
  job.goto(1);
  job.change('r1', 'section', '3929');
  job.check('r1');
  job.finish();
  assert.deepEqual(linksOf(job), { r2: 'r1' });
  assert.deepEqual(odd(job), []);
  assert.equal(done(job), true);
});

test('an answer that brings something new to look at opens the page again, and there is always a page to go to', async () => {
  const job = await begin(theft(C, 1, '1', DRILL, '02/03/2026'), theft(CP, 2, '1', undefined, '05/09/2026'));
  assert.deepEqual(odd(job), ['r2']);
  job.goto(2);
  job.split('r2');
  settle(job);
  assert.equal(done(job), true);
  /* The person says that it is the same charge after all, so there is nothing more to look at. */
  job.join('r2', 'r1');
  assert.deepEqual(linksOf(job), { r2: 'r1' });
  assert.equal(done(job), true);

  /* The docket sheet was said to be of another case, and then of this one. */
  const { job: two } = await start(
    ...paper([theft(C, 1, '1', DRILL, '02/03/2026'), theft(CP, 2, '1', undefined, '05/09/2026')], {
      ...refs,
      [CP]: { docket: ['CP-12-CR-0000090-2026'], otn: ['T 765432-1'] },
    }),
  );
  assert.ok(two.caseOf(2));
  two.sayCase(CP, 'other');
  settle(two);
  assert.equal(done(two), true);
  two.sayCase(CP, 'same');
  assert.deepEqual(linksOf(two), { r2: 'r1' });
  assert.equal(done(two), false);
  assert.equal(two.nextOpen(), 2);
  settle(two);
  assert.equal(done(two), true);
  const { page } = two.s;
  two.goto(two.nextOpen());
  assert.equal(two.s.page, page, 'no page left to go to');
});

test('what a person looked at is asked again when the line goes to another charge', async () => {
  const { job } = await start(
      ...paper(
        [
          theft(C, 1, '1', DRILL, '02/03/2026'),
          theft(C2, 2, '1', NOVELS, '03/09/2026'),
          theft(CP, 3, '1', undefined, '05/09/2026'),
        ],
        {
          [C]: ONE,
          [C2]: { docket: ['MJ-12345-CR-0000090-2026'], otn: ['T 765432-1'] },
          [CP]: { docket: ONE_CP.docket, otn: ['T 765432-1'] },
        },
      ),
    ),
    seen = () => R.sawDoubt(job.s.review, 'r3');
  job.goto(3);
  job.sayCase(CP, 'same');
  assert.equal(linksOf(job).r3, 'r1');
  job.doubt('r3', true);
  assert.equal(seen(), true);
  job.sayCase(CP, 'other');
  assert.equal(linksOf(job).r3, 'r2');
  assert.equal(seen(), false);
  assert.equal(open(job, 3).areas, 1);
});

test('a new count that an information puts first does not take the place of the old one', async () => {
  const job = await begin(
    theft(C, 1, '1', DRILL, '02/03/2026'),
    theft(INFO, 2, '1', NOVELS, '01/05/2026'),
    theft(INFO, 2, '2', undefined, '02/03/2026'),
  );
  assert.deepEqual(linksOf(job), { r3: 'r1' });
  const [x, printed] = paper(
    [
      theft(C, 1, '1', DRILL, '02/03/2026'),
      theft(INFO, 2, '1', undefined, '01/05/2026', { counts: 2 }),
      theft(INFO, 2, '2', undefined, '02/03/2026'),
    ],
    refs,
  );
  assert.deepEqual(links([x, printed]), { r3: 'r1' }, 'the new one is for two counts');
});

test('a question about another act is not asked where the number and the day agree and a name is only written in another way', () => {
  const at = asks,
    two = (group, page, a, b, day = '02/03/2026') => [hit(group, page, '1', a, day), hit(group, page, '2', b, day)],
    told = two(C, 1, 'struck Avery Doe with a closed fist', 'pushed Blair Roe against a railing');
  assert.deepEqual(at(told, two(INFO, 2, 'did strike A.D. with a fist', 'did push B.R. against a railing')), []);
  assert.deepEqual(
    at(told, two(INFO, 2, 'did strike Harper Zoe with a fist', 'did push Blair Roe against a railing')),
    ['r3'],
    'a new victim under the old number',
  );
  assert.deepEqual(at(told, two(INFO, 2, 'did strike H.Z. with a fist', 'did push B.R. against a railing')), ['r3']);
  /* Another child of the family: the surname fits, and the given name does not. */
  const kids = two(C, 1, 'struck Avery Doe with a closed fist', 'pushed Blair Doe against a railing');
  for (const day of ['02/03/2026', undefined])
    for (const other of ['did push C.D. against a railing', 'did push Casey Doe against a railing'])
      assert.deepEqual(at(kids, two(INFO, 2, 'did strike A.D. with a fist', other, day)), ['r4'], other);
  assert.deepEqual(
    at(kids, two(INFO, 2, 'did strike A. Doe with a fist', 'did push Blair M. Doe against a railing')),
    [],
  );
  assert.deepEqual(
    at(kids, two(INFO, 2, 'did strike Officer Doe with a fist', 'did push Blair Doe against a railing')),
    [],
    'a title is no given name',
  );
  /* The number and the day agree, and the act is another one whose words lean to the first count. */
  assert.deepEqual(
    at(
      two(C, 1, 'struck a woman in the kitchen', 'kicked a man near the parking garage'),
      two(INFO, 2, 'struck a woman in the kitchen', 'struck a boy with a belt in the kitchen'),
    ),
    ['r4'],
  );
  /* A docket sheet that prints the day of the arrest for every charge, and one with another day for one of them. */
  assert.deepEqual(at(told, two(CP, 2, undefined, undefined, '02/20/2026')), []);
  assert.deepEqual(at(told, [hit(CP, 2, '1', undefined, '02/20/2026'), hit(CP, 2, '2', undefined, '02/03/2026')]), [
    'r3',
  ]);
  /* Where the docket sheet stands in the file, a charge of another offense and one that was withdrawn change nothing about that. */
  const days = (n, ...more) => [...two(CP, n, undefined, undefined, '02/20/2026'), ...more];
  assert.deepEqual(
    at(days(1), two(C, 2, 'struck Avery Doe with a closed fist', 'pushed Blair Roe against a railing')),
    [],
  );
  assert.deepEqual(at(told, days(2, theft(CP, 2, '3', undefined, '02/20/2026'))), []);
  assert.deepEqual(at([...told, hit(C, 1, '3', 'choked Drew Moe with a cord', '02/03/2026')], days(2)), []);
  /* One more count can come with a day of its own. */
  assert.deepEqual(
    at(told, [...two(CP, 2, undefined, undefined, '02/20/2026'), hit(CP, 2, '3', undefined, '02/20/2026')]),
    ['r3', 'r4'],
  );
  /* The number of the charge stands at a line with another day, and only the day brings the next line here. */
  assert.deepEqual(
    at(
      [hit(C, 1, '1', 'struck a woman in the kitchen', '03/21/2026')],
      [hit(CP, 2, '1', undefined, '03/09/2026'), hit(CP, 2, '2', undefined, '03/21/2026')],
    ),
    ['r3'],
  );
});

test('the defendant is the one whom the heading of the paper names, and any other new name is asked about', () => {
  const first = [hit(C, 1, '1', 'struck Avery Doe with a closed fist', '02/03/2026')],
    HEAD = 'COMMONWEALTH OF PENNSYLVANIA v. CASEY ALLEN POE',
    /* → whether the line of the information is asked about */
    ask = (act, head = HEAD, day = '02/03/2026', old = first) =>
      asks(old, [hit(INFO, 2, '1', act, day)], head ? { 2: head } : {}).length > 0;
  for (const act of [
    'Casey Poe did strike another with a fist',
    'Casey Poe unlawfully struck another',
    'Casey Poe, the defendant, did strike another',
    'the defendant, Casey Poe, attempted to cause bodily injury to another',
    'the said Casey A. Poe did strike A.D. with a fist',
    'That Casey Poe did strike another',
    'And Casey Poe did strike another',
  ]) {
    assert.equal(ask(act), false, act);
    assert.equal(ask(act, null), true, 'no heading: ' + act);
  }
  for (const act of [
    'in striking Blair Roe did cause bodily injury',
    'did strike Blair Roe, did cause bodily injury',
    'Victim: Blair Roe',
    'Blair Roe did suffer a broken wrist when the defendant struck',
    'being shoved by the defendant, Blair Roe fell and broke a wrist',
    'did strike co-defendant Blair Roe with a fist',
    'Casey Poe did strike Blair Roe with a fist',
    /* A child of the defendant, and a name of which only the first letter is known. */
    'Casey Poe did strike Blair Poe with a fist',
    'did strike C. Poe with a fist',
  ])
    for (const day of ['02/03/2026', undefined]) assert.equal(ask(act, HEAD, day), true, act);
  /* What stands below the first charge is no heading. A father and a son, and a child with the first name in the middle. */
  const CITED = 'did strike Blair Roe, the defendant in Commonwealth v. Blair Roe, with a fist';
  assert.equal(ask(CITED), true);
  assert.equal(ask(CITED, null), true);
  assert.equal(
    asks(first, [
      hit(INFO, 2, '1', 'did strike Blair Roe with a fist, the defendant in', '02/03/2026', {
        below: 'Commonwealth v. Blair Roe',
      }),
    ]).length,
    1,
  );
  assert.equal(ask('did strike Casey Poe, Sr. with a fist', 'Commonwealth v. CASEY POE, JR.'), true);
  assert.equal(ask('Casey Poe, Jr. did strike another', 'Commonwealth v. CASEY POE, JR.'), false);
  assert.equal(ask('Casey Poe did strike Casey Poe, Senior, with a fist', 'Commonwealth v. CASEY POE'), true);
  assert.equal(ask('was seen beside Casey Poe\nBlair Poe was struck', 'Commonwealth v. CASEY POE'), true);
  assert.equal(ask('did strike Blair Casey Poe with a fist', 'Commonwealth v. CASEY POE'), true);
  assert.equal(ask('did strike Casey Blake Poe with a fist'), true, 'another middle name');
  assert.equal(ask('Defendant Poe did strike another'), false);
  assert.equal(ask('did strike co-Defendant Poe'), true);
  /* The heading of another paper names nobody here. */
  assert.deepEqual(asks(first, [hit(INFO, 2, '1', 'Casey Poe did strike another', '02/03/2026')], { 1: HEAD }), ['r2']);
  /* The defendant and the victim have one surname. */
  const wed = [hit(C, 1, '1', 'struck Avery Poe with a closed fist', '02/03/2026')];
  assert.equal(ask('Casey Poe did strike Avery Poe with a fist', HEAD, '02/03/2026', wed), false);
  assert.equal(ask('Casey Poe did strike another with a fist', HEAD, '02/03/2026', wed), false);
  assert.equal(ask('Casey Poe did strike Blair Poe with a fist', HEAD, '02/03/2026', wed), true);
  /* Both papers name the defendant: that name says nothing about the victim. */
  assert.equal(
    asks(
      [hit(C, 1, '1', 'Casey Poe struck Avery Doe with a fist', '02/03/2026')],
      [hit(INFO, 2, '1', 'Casey Poe did strike Blair Roe', '02/03/2026')],
      { 1: HEAD, 2: HEAD },
    ).length,
    1,
  );
});

test('the heading of a paper: who the defendant is', () => {
  const who = (...l) => (d => d && [d.first, ...d.middle, d.last, d.suffix].filter(Boolean).join(' '))(captionIn(l));
  for (const [name, ...l] of [
    ['casey poe', 'Commonwealth v. Casey Poe                  OTN: X 123456-7'],
    ['casey poe', 'Com. v. Casey Poe'],
    ['casey poe', 'COMMONWEALTH OF PENNSYLVANIA -vs- CASEY POE'],
    ['casey allen poe', 'COMMONWEALTH OF PENNSYLVANIA', 'VS.', 'CASEY ALLEN POE'],
    ['casey allen poe', 'COMMONWEALTH OF PENNSYLVANIA', 'VS.', 'DEFENDANT:   (NAME and ADDRESS):', 'Casey Allen Poe'],
    [
      'casey allen poe',
      'DEFENDANT:   (NAME and ADDRESS):',
      'CASEY      ALLEN      POE',
      'First Name   Middle Name   Last Name',
    ],
    ['casey a poe', 'Defendant: POE, CASEY A.     Docket No. 1'],
    ['casey poe', 'Name of Defendant: Casey Poe'],
    ['casey a poe', 'Defendant Name:  First: Casey  Middle: A.  Last: Poe'],
    ['casey poe', 'COMMONWEALTH v. CASEY POE, Defendant'],
    ['casey poe', 'Case Caption    Commonwealth of Pennsylvania v. Casey Poe Docket No. 4'],
    ['casey poe', 'v.      Page 1 of 3', 'Casey Poe'],
    ['casey poe jr', 'v.', 'Casey Poe, Jr.'],
    ['casey poe jr', 'v.', 'POE, CASEY, JR.'],
    ['casey poe', 'Commonwealth v. Casey Poe, Blair Roe'],
    ['casey poe', 'Commonwealth v. Casey Poe and Blair Roe'],
    /* Two columns, with a colon or a bracket between them. */
    [
      'casey poe',
      'COMMONWEALTH OF PENNSYLVANIA   :   IN THE COURT OF COMMON PLEAS',
      ':   OF MADE-UP COUNTY, PENNSYLVANIA',
      'v.                             :   CRIMINAL DIVISION',
      ':',
      'CASEY POE                      :   NO. CP-12-CR-0000001-2026',
    ],
    [
      'casey poe',
      'COMMONWEALTH OF PENNSYLVANIA   )   COURT OF COMMON PLEAS',
      'vs.    )   CRIMINAL ACTION',
      'CASEY POE   )   NO. 1',
    ],
    ['casey poe', 'vs.                 CRIMINAL ACTION', 'CASEY POE           TRIAL DIVISION'],
    /* The heading in the right column. */
    [
      'casey allen poe',
      'Magisterial District Number: 12-3-45     COMMONWEALTH OF PENNSYLVANIA',
      'Address: 1 Made-Up Street                DEFENDANT:   (NAME and ADDRESS):',
      'Telephone: 555-0100                      Casey     Allen     Poe',
    ],
    ['casey poe', 'v.                             :   SIMPLE ASSAULT', 'CASEY POE                      :   HARASSMENT'],
    ['casey poe', 'v.        Assigned: Blair Roe', 'CASEY POE        Attorney: Drew Moe'],
    ['casey poe sr', 'Commonwealth v. Casey Poe, Senior'],
    /* Another case is named above the heading, or below it. */
    [
      'casey poe',
      'No. 71 of 2026, consolidated with Commonwealth v. Blair Roe, No. 72 of 2026',
      'COMMONWEALTH OF PENNSYLVANIA',
      'v.',
      'CASEY POE',
    ],
    ['casey poe', 'To be tried with Commonwealth v. Blair Roe', 'Commonwealth v. Casey Poe'],
    ['casey poe', 'CO-DEFENDANTS', 'Commonwealth v. Blair Roe', 'COMMONWEALTH OF PENNSYLVANIA', 'v.', 'CASEY POE'],
    ['casey poe', 'Commonwealth v. Casey Poe', 'Related case: Commonwealth v. Blair Roe'],
  ])
    assert.equal(who(...l), name, l.join(' / '));
  for (const l of [
    ['Commonwealth v. [caption cut off]', 'Police Criminal Complaint'],
    ['Commonwealth v. Roe, 123 A.2d 4'],
    ['Commonwealth v. C. Poe'],
    ['Related case: Commonwealth v. Blair Roe'],
    ['Co-defendant: Blair Roe'],
    ['Attorney for  Defendant:  Blair Roe'],
    ['Victim: Blair Roe'],
    ['v.', 'Victim:  Blair Roe'],
    ['v.', 'The victim Blair Roe'],
    ['v.', 'Victims: Blair Roe'],
    ['the defendant struck Blair Roe'],
    ['a witness told the defendant: Blair Roe is hurt'],
    ['Blair Roe'],
  ])
    assert.equal(who(...l), null, l.join(' / '));
});

test('a line that names a person by the initials goes to the count that names the person in full', () => {
  const HEAD = { 2: 'Commonwealth v. Casey Poe' },
    to = (old, later) =>
      Object.fromEntries(
        Object.entries(R.begin(...paper([...old, ...later], refs, HEAD)).same).map(([k, s]) => [
          k,
          s.to.join() + (s.strange ? '?' : ''),
        ]),
      ),
    DAY = '02/03/2026',
    moe = [hit(C, 1, '1', 'kicked Drew Moe in the hallway', DAY)],
    two = [...moe, hit(C, 1, '2', 'pushed Blair Roe against a railing', DAY)];
  assert.deepEqual(
    to(moe, [hit(INFO, 2, '1', 'Casey Poe did kick D.M.', DAY), hit(INFO, 2, '2', 'Casey Poe did kick another', DAY)]),
    { r2: 'r1' },
    'the second count is a new one',
  );
  assert.deepEqual(
    to(two, [
      hit(INFO, 2, '1', 'Casey Poe did kick D.M.', DAY),
      hit(INFO, 2, '2', 'Casey Poe did push B.R.', DAY),
      hit(INFO, 2, '3', 'Casey Poe did strike another', DAY),
    ]),
    { r3: 'r1', r4: 'r2' },
  );
  /* The two in the other order, and with numbers of their own. */
  assert.deepEqual(
    to(two, [hit(INFO, 2, '1', 'did push B.R.', DAY), hit(INFO, 2, '2', 'did kick D.M.', DAY)]),
    { r3: 'r2?', r4: 'r1?' },
    'initials against the number: a person looks',
  );
  /* One paper that has the full name and the initials names two people, in both orders. */
  const [doe, minor] = ['struck Avery Doe with a closed fist', 'struck A.D., a minor, with a belt'];
  for (const [a, b] of [
    [doe, minor],
    [minor, doe],
  ])
    for (const day of [DAY, undefined])
      assert.deepEqual(
        to(
          [hit(C, 1, '1', a, DAY)],
          [
            hit(INFO, 2, '1', b.replace('struck', 'did strike'), day),
            hit(INFO, 2, '2', a.replace('struck', 'did strike'), day),
          ],
        ),
        { r3: 'r1' },
        b,
      );
  /* The full name under another number and on another day. */
  assert.deepEqual(
    to(
      [
        hit(C, 1, '1', 'pushed Blair Roe against a railing', DAY),
        hit(C, 1, '2', 'kicked Drew Moe in the hallway', DAY),
      ],
      [
        hit(INFO, 2, '1', 'did push Blair Roe', DAY),
        hit(INFO, 2, '2', 'did kick another', DAY),
        hit(INFO, 2, '3', 'did strike Drew Moe', '05/09/2026'),
      ],
    ),
    { r3: 'r1', r5: 'r2?' },
  );
  assert.deepEqual(to(moe, [hit(INFO, 2, '1', 'did kick D.M.', '05/09/2026')]), { r2: 'r1?' }, 'and against the day');
  assert.deepEqual(to(moe, [hit(INFO, 2, '2', 'did kick D.M.', '05/09/2026')]), {}, 'and against both: another count');
});

test('where one line is asked about, a later line with another day is asked about too', () => {
  const old = day => hit(C, 1, '1', 'struck Officer Doe', day),
    info = hit(INFO, 2, '1', 'did strike A.D. with a fist', '01/05/2026'),
    docket = day => hit(CP, 3, '1', undefined, day);
  assert.deepEqual(asks([old()], [info, docket('03/21/2026')]), ['r2', 'r3']);
  assert.deepEqual(asks([old()], [info, docket('01/05/2026')]), ['r2']);
});

test('where two pages could name the other case, a page goes to neither of them by itself', async () => {
  const cp = (n, otn) => ({ docket: [`CP-12-CR-0000${n}-2026`], otn: [otn] }),
    [OWN, OTHER] = ['T 123456-1', 'T 765432-2'],
    sheet = n => `cp_docket:${n}`,
    { job } = await start(
      ...paper(
        [
          hit(C, 1, '1', 'struck Avery Doe with a closed fist', '02/03/2026'),
          hit(sheet(1), 2, '1', undefined, '02/03/2026'),
          hit(sheet(2), 3, '1', undefined, '02/03/2026'),
          hit(sheet(3), 4, '1', undefined, '05/30/2026'),
          theft(sheet(3), 4, '2', undefined, '05/30/2026'),
          hit(sheet(4), 5, '1', undefined, '05/30/2026'),
          theft(sheet(4), 5, '2', undefined, '05/30/2026'),
          hit('notice:1', 6, null),
          theft('notice:1', 6, null),
        ],
        {
          [C]: {},
          [sheet(1)]: cp('071', OWN),
          [sheet(2)]: cp('071', OTHER),
          [sheet(3)]: cp('172', OWN),
          [sheet(4)]: cp('172', OTHER),
          'notice:1': { docket: ['MJ-12345-CR-0000172-2026'], otn: [OTHER] },
        },
      ),
    ),
    was = linksOf(job);
  assert.ok(job.caseOf(5).torn);
  job.goto(5);
  job.sayCase(sheet(4), 'other');
  assert.deepEqual(linksOf(job), was, 'the pages that nobody was asked about stay where they are');
  assert.equal(job.isOther(sheet(1)), false);
  assert.equal(job.isOther('notice:1'), true);
});

test('a page that is said to be of the other case goes to the one that its numbers name, where the file holds a third', async () => {
  const C3 = 'complaint:3',
    { job } = await start(
      ...paper(
        [
          hit(C, 1, '1', 'struck Avery Doe with a closed fist', '02/03/2026'),
          hit(C2, 2, '1', 'kicked Blair Roe outside the tavern', '03/09/2026'),
          hit(C3, 3, '1', 'pushed Casey Poe down the steps', '03/21/2026'),
          hit(INFO, 4, '1'),
        ],
        {
          [C]: ONE,
          [C2]: { docket: ['MJ-12345-CR-0000090-2026'], otn: ['T 765432-1'] },
          [C3]: { docket: ['MJ-12345-CR-0000172-2026'], otn: ['T 765432-2'] },
          [INFO]: { docket: ONE.docket, otn: ['T 765432-2'] },
        },
      ),
    );
  assert.ok(job.caseOf(4).torn);
  job.goto(4);
  job.sayCase(INFO, 'other');
  assert.deepEqual(linksOf(job), { r4: 'r3' });
});

test('a second page 2 with other charges is of another print, and its page 1 is missing', () => {
  const on = charges =>
      R.gapsIn({
        flags: ['possible_missing_pages'],
        groups: [],
        charges: charges.map(([page, number, section, subsection = null]) => ({
          number,
          section,
          subsection,
          grade: null,
          evidence: { page },
        })),
        pages: [
          [INFO, 1],
          [INFO, 2],
          [INFO, 2],
          [CP, 1],
        ].map(([group, printed_page], i) => ({ page: i + 1, group, printed_page, printed_total: 2 })),
      }),
    docket = { 4: { has: 1, of: 2, lacks: [2] } };
  assert.deepEqual(
    on([
      [1, '1', '2701'],
      [2, '3', '2706'],
      [3, '3', '2706'],
    ]),
    docket,
  );
  assert.deepEqual(
    on([
      [1, '1', '2701'],
      [2, '3', '2706', '(a)(1)'],
      [3, '3', '2706'],
    ]),
    docket,
    'the second scan of the page lost the subsection',
  );
  assert.deepEqual(
    on([
      [1, '1', '2701'],
      [2, '3', '2706', '(a)(1)'],
      [3, '3', '2706', '(a)(3)'],
    ]),
    { 3: { has: 2, of: 2, lacks: [1] }, ...docket },
    'another subsection is another print',
  );
  assert.deepEqual(
    on([
      [1, '1', '2701'],
      [2, '3', '2706'],
      [3, '3', '2702'],
      [3, '4', '2705'],
    ]),
    { 3: { has: 2, of: 2, lacks: [1] }, ...docket },
  );
});

test('a line with the quantity 2 that was listed on its own can be joined again after it was checked', async () => {
  const damage = (group, page, number, act, day, counts) => [
      group,
      page,
      number,
      '3304',
      '(a)(5)',
      'M3',
      { description: 'Criminal Mischief', act, day, ...(counts && { counts }) },
    ],
    [DOOR, PAINT] = ['kicked in the front door of the apartment', 'scratched the paint of a parked car with a key'],
    { job } = await start(
      ...paper(
        [
          damage(C, 1, '1', DOOR, '03/09/2026'),
          damage(C, 1, '2', PAINT, '02/03/2026'),
          damage(INFO, 2, '2', PAINT),
          damage(INFO, 2, '3', PAINT + ' of Drew Moe'),
          damage(INFO, 2, '4', 'broke two windows of the garage'),
          damage(C2, 3, '1', DOOR, undefined, 2),
        ],
        {
          [C]: { docket: ONE.docket, otn: ['T 765432-2'] },
          [INFO]: ONE_CP,
          [C2]: { docket: ['MJ-12345-CR-0000172-2026'], otn: ['T 765432-2'] },
        },
      ),
    );
  job.sayCase(INFO, 'same');
  assert.equal(linksOf(job).r6, 'r1+r2');
  job.goto(3);
  job.split('r6');
  job.check('r6');
  assert.doesNotThrow(() => job.join('r6', job.near('r6').id));
  assert.ok(R.isRepeat(job.s.review, 'r6'));
});
