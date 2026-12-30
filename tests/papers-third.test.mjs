/* What a check of the import found on December 30, 2026: the answer that a page is of the first case took the other case with it, a new count under the number of a withdrawn one went as its repeat, and a missing page was named without its place. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { C, CP, I, ONE, ONE_CP, links, linksOf, paper, start } from './papers-kit.mjs';
import * as R from '../src/app/intake/review.mjs';
import { lackText } from '../src/app/intake/words.mjs';

const TWO = { docket: ['CP-12-CR-0000172-2026'], otn: ['T 123456-2'] },
  CP2 = 'cp_docket:2',
  E = 'charge_list:2',
  A = 'struck Avery Doe with a closed fist',
  B = 'pushed Blair Roe against a railing',
  crossed = () =>
    paper(
      [
        [C, 1, '1', '2701', '(a)(1)', 'M2', { act: A }],
        [CP, 2, '1', '2701', 'A1', 'M2', { day: '02/03/2026', end: 'Guilty' }],
        [I, 3, '1', '2701', '(a)(1)', 'M2', { act: B }],
        [CP2, 4, '1', '2701', 'A1', 'M2', { day: '02/03/2026', end: 'Withdrawn' }],
        [E, 5, '1', '2701', '(a)(1)', 'M2', { act: A }],
      ],
      { [C]: ONE, [CP]: ONE_CP, [I]: TWO, [CP2]: TWO, [E]: { docket: ONE_CP.docket, otn: TWO.otn } },
    );

test('a page with the numbers of two cases that is said to be of the first one leaves the pages of the other where they are', async () => {
  const [x, printed] = crossed(),
    { job } = await start(x, printed),
    was = linksOf(job);
  assert.deepEqual(was, { r2: 'r1', r3: 'r4' });
  job.goto(5);
  job.sayCase(E, 'same');
  assert.deepEqual(linksOf(job), { ...was, r5: 'r1' });
  assert.equal(job.isOther(I), true);
  assert.equal(job.isOther(CP2), true);
  assert.doesNotMatch(job.endedBy('r1') || '', /Withdrawn/, 'the outcome of the other case is not told of this charge');
  /* The other answer, and back. */
  job.sayCase(E, 'other');
  assert.deepEqual(linksOf(job), { ...was, r5: 'r4' });
  job.sayCase(E, 'same');
  assert.deepEqual(linksOf(job), { ...was, r5: 'r1' });
});

test('another act on another day is a charge of its own, also under the number of one that was withdrawn', () => {
  const rows = (act, day) => [
      [C, 1, '1', '2702', '(a)(1)', 'F1', { act: 'struck Avery Doe with a shovel', description: 'Aggravated Assault' }],
      [
        C,
        1,
        '2',
        '2701',
        '(a)(1)',
        'M2',
        { act: 'The defendant did strike Blair Roe with a closed fist', day: '02/03/2026' },
      ],
      [I, 2, '1', '2702', '(a)(1)', 'F1', { act: 'struck Avery Doe with a shovel', description: 'Aggravated Assault' }],
      [I, 2, '2', '2701', '(a)(1)', 'M2', { act, day }],
    ],
    on = (act, day) => links(paper(rows(act, day), { [C]: ONE, [I]: ONE_CP })).r4;
  assert.equal(on('did cause bodily injury to Morgan Example by pushing down the stairs', '05/09/2026'), undefined);
  /* One of the two alone can be the same count in other words. */
  assert.equal(on('did cause bodily injury to B.R., a minor', '02/03/2026'), 'r2');
  assert.equal(on('did strike Blair Roe with a closed fist', '02/04/2026'), 'r2');
});

test('a page that may be missing is named where the numbers of the pages stop', async () => {
  const pages = l => ({
      flags: ['possible_missing_pages'],
      pages: l.map(([printed_page, printed_total], i) => ({ page: i + 1, printed_page, printed_total })),
    }),
    on = l => R.gapsIn(pages(l));
  assert.deepEqual(
    on([
      [1, 1],
      [1, 2],
    ]),
    { 2: { has: 1, of: 2, lacks: [2] } },
  );
  assert.deepEqual(
    on([
      [1, 2],
      [2, 2],
      [1, 2],
      [1, 1],
    ]),
    { 3: { has: 1, of: 2, lacks: [2] } },
  );
  assert.deepEqual(
    on([
      [1, 4],
      [4, 4],
    ]),
    { 1: { has: 1, of: 4, lacks: [2, 3] } },
  );
  assert.deepEqual(
    on([
      [3, 4],
      [null, null],
    ]),
    { 1: { has: 3, of: 4, lacks: [1, 2, 4] } },
  );
  assert.deepEqual(
    on([
      [2, 2],
      [1, 2],
    ]),
    {},
    'the pages are all there, in another order',
  );
  assert.deepEqual(R.gapsIn({ ...pages([[1, 2]]), flags: [] }), {}, 'only where the reader suspects it');
  assert.equal(lackText([2], 2), 'page 2 of 2 is');
  assert.equal(lackText([2, 3], 3), 'pages 2 and 3 of 3 are');
  assert.equal(lackText([1, 2, 4], 4), 'pages 1, 2 and 4 of 4 are');
  assert.equal(lackText([2, 3, 4, 5, 6], 8), 'pages 2 to 6 of 8 are');

  const [x, printed] = paper([[C, 1, '1', '2701', '(a)(1)', 'M2', { act: A }]], { [C]: ONE });
  x.flags = ['possible_missing_pages'];
  Object.assign(x.pages[0], { printed_page: 1, printed_total: 2 });
  const { job } = await start(x, printed);
  job.check('r1');
  job.finish();
  assert.deepEqual([R.openOn(job.s.review, x, 1).areas, R.isDone(job.s.review, x)], [1, false]);
  job.gap(true);
  job.finish();
  assert.equal(R.isDone(job.s.review, x), true);
  job.gap(false);
  assert.equal(R.isDone(job.s.review, x), false);
  job.areas();
  job.finish();
  assert.equal(R.isDone(job.s.review, x), true);
  assert.equal(R.isDone({ ...job.s.review, looked: [] }, x), false, 'the last guard counts it by itself');
});

test('a line that is listed on its own and joined again goes back to the charge that it came from', async () => {
  /* Two like counts. The first one has no grade in the list of charges, so by its fields the later line is more like the seventh. */
  const T1 = 'removed a drill from the shelf at Doe Hardware',
    T7 = 'left Roe Books with four novels under a coat',
    [x, printed] = paper(
      [
        [C, 1, '1', '3929', '(a)(1)', null, { act: T1, description: 'Retail Theft' }],
        [C, 1, '7', '3929', '(a)(1)', 'M1', { act: T7, description: 'Retail Theft' }],
        [I, 2, '1', '3929', '(a)(1)', 'M1', { act: T1, description: 'Retail Theft' }],
      ],
      { [C]: ONE, [I]: ONE_CP },
    ),
    { job } = await start(x, printed);
  assert.deepEqual(linksOf(job), { r3: 'r1' });
  job.split('r3');
  assert.deepEqual(linksOf(job), {});
  assert.equal(job.near('r3').id, 'r1');
  job.join('r3', job.near('r3').id);
  assert.deepEqual(linksOf(job), { r3: 'r1' });
  /* Where a person changed what the line says, it is compared like any other one. */
  job.split('r3');
  job.change('r3', 'section', '3921');
  assert.notEqual(job.near('r3')?.exact, true);
});

/* The last check, December 30, 2026. */
const FIRST = { docket: ['MJ-12345-CR-0000071-2026'], otn: ['T 123456-1'] },
  FIRST_CP = { docket: ['CP-12-CR-0000071-2026'], otn: FIRST.otn },
  OTHER = { docket: ['MJ-12345-CR-0000172-2026'], otn: ['T 765432-2'] },
  OTHER_CP = { docket: ['CP-12-CR-0000172-2026'], otn: OTHER.otn },
  C2 = 'complaint:2',
  THREAT = { description: 'Terroristic Threats' };

test('a page that is said to be of the other case goes to that one, whichever of the two numbers it shares with the first', async () => {
  const { job } = await start(
    ...paper(
      [
        [C, 1, '1', '2701', '(a)(1)', 'M2', { act: A }],
        [C, 1, '2', '2706', '(a)(1)', 'M1', { ...THREAT, act: 'told Avery Doe that the house would burn' }],
        [C2, 2, '1', '2701', '(a)(1)', 'M2', { act: B }],
        [CP, 3, '1', '2701', 'A1', 'M2', { day: '02/03/2026', end: 'Withdrawn' }],
        [I, 4, '1', '2701', '(a)(1)', 'M2', { act: B }],
        [I, 4, '2', '2706', '(a)(1)', 'M1', { ...THREAT, act: 'shouted at Blair Roe that nobody would find the body' }],
      ],
      { [C]: FIRST, [C2]: OTHER, [CP]: OTHER_CP, [I]: { docket: OTHER_CP.docket, otn: FIRST.otn } },
    ),
  );
  assert.deepEqual(linksOf(job), { r4: 'r3' });
  assert.ok(job.caseOf(4).torn);
  job.goto(4);
  job.sayCase(I, 'other');
  /* The second line is a threat against another person, which the complaint of that case does not have: it waits. */
  assert.deepEqual(linksOf(job), { r4: 'r3', r5: 'r3' });
  assert.equal(job.s.review.entries.find(e => e.id === 'r6').status, 'pending');
  assert.equal(job.endedBy('r1') || '', '', 'the docket sheet of the other case says nothing of this charge');
  assert.equal(job.caseOf(4).said, 'other');
  assert.equal(job.isOther(I), true);
});

test('the answer about a notice leaves the next notice where it is, if that one names the other case by both numbers', async () => {
  const N = 'notice:1',
    N2 = 'notice:2',
    { job } = await start(
      ...paper(
        [
          [C, 1, '1', '2701', '(a)(1)', 'M2', { act: A }],
          [C, 1, '2', '2706', '(a)(1)', 'M1', { ...THREAT, act: 'told Avery Doe that the house would burn' }],
          [C2, 2, '1', '2701', '(a)(1)', 'M2', { act: B }],
          [N, 3, null, '2701', 'A1', null],
          [N2, 4, null, '2701', 'A1', null],
          [N2, 4, null, '2706', 'A1', null, THREAT],
        ],
        { [C]: FIRST, [C2]: OTHER, [N]: { docket: FIRST.docket, otn: OTHER.otn }, [N2]: OTHER },
      ),
    );
  assert.deepEqual(linksOf(job), { r5: 'r3' });
  job.goto(3);
  job.sayCase(N, 'same');
  assert.deepEqual(linksOf(job), { r4: 'r1', r5: 'r3' });
  assert.equal(job.s.review.entries.find(e => e.id === 'r6').status, 'pending');
});

test('the missing pages of two papers with the same number of pages are told apart', () => {
  const on = l =>
    R.gapsIn({
      flags: ['possible_missing_pages'],
      groups: [],
      charges: [],
      pages: l.map(([group, printed_page, printed_total], i) => ({ page: i + 1, group, printed_page, printed_total })),
    });
  assert.deepEqual(
    on([
      [CP, 1, 4],
      [CP, 2, 4],
      [C, 1, 4],
      [C, 3, 4],
      [C, 4, 4],
    ]),
    { 2: { has: 2, of: 4, lacks: [3, 4] }, 3: { has: 1, of: 4, lacks: [2] } },
  );
  assert.deepEqual(
    on([
      [C, 2, 2],
      [CP, 1, 2],
    ]),
    { 1: { has: 2, of: 2, lacks: [1] }, 2: { has: 1, of: 2, lacks: [2] } },
  );
  /* The sheets of a notice are papers of their own for the reader, and a sheet that is out of order too. A page that it gave to no paper goes with its neighbor. */
  assert.deepEqual(
    on([
      ['notice:1', 1, 2],
      ['notice:2', 2, 2],
      [C, 3, 3],
      [C2, 1, 3],
      [null, 2, 3],
      [CP, 1, 2],
    ]),
    { 6: { has: 1, of: 2, lacks: [2] } },
  );
  /* A page that is in the file twice. */
  assert.deepEqual(
    on([
      [C, 1, 3],
      [C, 2, 3],
      [C, 2, 3],
      [C, 3, 3],
      [CP, 1, 2],
    ]),
    { 5: { has: 1, of: 2, lacks: [2] } },
  );
});

test('a repeat that tells of another act on another day has to be looked at, and one tap makes it a charge of its own', async () => {
  /* Heroin in February and cocaine in May are two counts. But an information that tells the act in the words of the statute, with a day that was misread or the last one of several, looks just the same. Listing it twice would show one charge as two, and dropping it without a word would lose a charge. */
  const on = (act, day) =>
      start(
        ...paper(
          [
            [
              C,
              1,
              '1',
              '3929',
              '(a)(1)',
              'M1',
              {
                act: 'removed a drill from the shelf of a hardware store',
                day: '02/03/2026',
                description: 'Retail Theft',
              },
            ],
            [I, 2, '1', '3929', '(a)(1)', 'M1', { act, day, description: 'Retail Theft' }],
          ],
          { [C]: ONE, [I]: ONE_CP },
        ),
      ).then(o => o.job),
    job = await on('left a book shop with four novels under a coat', '05/09/2026'),
    r = () => job.s.review,
    x = job.s.reading.extraction;
  assert.deepEqual(linksOf(job), { r2: 'r1' });
  assert.equal(R.isStrange(r(), 'r2'), true);
  assert.deepEqual(
    R.doubtsOn(r(), 2).map(e => e.id),
    ['r2'],
  );
  job.check('r1');
  assert.equal(R.openOn(r(), x, 2).areas, 1);
  assert.equal(R.quiet(r(), x).includes(2), false, 'the page is not done in one step with the others');
  job.doubt('r2', true);
  assert.equal(R.openOn(r(), x, 2).areas, 0);
  job.split('r2');
  assert.deepEqual(linksOf(job), {});
  assert.equal(R.doubtsOn(r(), 2).length, 0);
  /* Said by a person, it is no question any more. */
  job.join('r2', 'r1');
  assert.deepEqual(linksOf(job), { r2: 'r1' });
  /* One of the two alone is nothing to ask about. */
  for (const [act, day] of [
    ['left a book shop with four novels under a coat', '02/03/2026'],
    ['did remove a drill from a store without paying', '05/09/2026'],
  ]) {
    const same = await on(act, day);
    assert.deepEqual(linksOf(same), { r2: 'r1' });
    assert.equal(R.isStrange(same.s.review, 'r2'), false, act);
  }
  /* A paper that tells no act, with another day: a docket sheet can have a new count under the old number. */
  const sheet = await on(undefined, '05/09/2026');
  assert.deepEqual(linksOf(sheet), { r2: 'r1' });
  assert.equal(R.isStrange(sheet.s.review, 'r2'), true);
  /* Where the act names somebody else, one of the two is enough: without a day the number still decides, and a person looks. */
  const other = await start(
    ...paper(
      [
        [C, 1, '1', '2701', '(a)(1)', 'M2', { act: A }],
        [I, 2, '1', '2701', '(a)(1)', 'M2', { act: 'choked Harper Zoe inside the elevator' }],
      ],
      { [C]: ONE, [I]: ONE_CP },
    ),
  );
  assert.deepEqual(linksOf(other.job), { r2: 'r1' });
  assert.equal(R.isStrange(other.job.s.review, 'r2'), true);
});

test('two like counts that an information tells in the words of the statute are offered twice and not three times', () => {
  const T = { description: 'Theft By Unlawful Taking' },
    on = l => links(paper(l, { [C]: ONE, [I]: ONE_CP }));
  const to = on([
    [C, 1, '1', '3921', '(a)', 'M1', { ...T, act: 'took a bicycle from the porch of a house', day: '02/03/2026' }],
    [C, 1, '2', '3921', '(a)', 'M1', { ...T, act: 'removed copper pipe from a building site', day: '01/05/2026' }],
    [
      I,
      2,
      '1',
      '3921',
      '(a)',
      'M1',
      { ...T, act: 'did unlawfully take or exercise unlawful control over movable property', day: '02/03/2026' },
    ],
    [I, 2, '2', '3921', '(a)', 'M1', { ...T, act: 'unlawfully took property belonging to another', day: '01/05/2026' }],
  ]);
  assert.deepEqual(Object.keys(to).sort(), ['r3', 'r4']);
});

test('the way back to the own charge of a line stays when a person fills in what that charge did not say', async () => {
  const T1 = 'removed a drill from the shelf at Doe Hardware',
    { job } = await start(
      ...paper(
        [
          [C, 1, '1', '3929', '(a)(1)', null, { act: T1, description: 'Retail Theft' }],
          [C, 1, '7', '3929', '(a)(1)', 'M1', { act: 'left Roe Books with four novels', description: 'Retail Theft' }],
          [I, 2, '1', '3929', '(a)(1)', 'M1', { act: T1, description: 'Retail Theft' }],
        ],
        { [C]: ONE, [I]: ONE_CP },
      ),
    );
  job.change('r1', 'grade', 'M2');
  job.check('r1');
  job.check('r2');
  assert.deepEqual(linksOf(job), { r3: 'r1' });
  job.split('r3');
  assert.equal(job.near('r3').id, 'r1');
  job.join('r3', job.near('r3').id);
  assert.deepEqual(linksOf(job), { r3: 'r1' });
  /* Nor does a number that was misread and put right, or the quantity entered by hand. */
  job.split('r3');
  job.change('r1', 'number', '11');
  assert.equal(job.near('r3').id, 'r1');
  job.byHand('r1', 1);
  const hand = job.s.review.entries.find(e => e.added);
  assert.equal(job.near('r3').entry.id, hand.id);
  job.join('r3', job.near('r3').id);
  assert.equal(R.repeatsNow(job.s.review).r3.to.includes('r2'), false);
});

test('an answer about the case of a page can always be taken back there', async () => {
  const { job } = await start(
    ...paper(
      [
        [C, 1, '1', '2701', '(a)(1)', 'M2', { act: A }],
        [C2, 2, '1', '2701', '(a)(1)', 'M2', { act: B }],
        [CP, 3, '1', '2701', 'A1', 'M2', { day: '02/03/2026', end: 'Withdrawn' }],
      ],
      {
        [C]: { docket: FIRST.docket },
        [C2]: { otn: OTHER.otn },
        [CP]: { docket: FIRST_CP.docket, otn: OTHER.otn },
      },
    ),
  );
  job.goto(2);
  job.sayCase(C2, 'other');
  const was = linksOf(job);
  job.goto(3);
  assert.ok(job.caseOf(3));
  job.sayCase(CP, 'same');
  assert.equal(job.caseOf(3)?.said, 'same');
  assert.ok(job.caseOf(3).first.group, 'the page says which paper it is compared with, and offers the other answer');
  assert.notDeepEqual(linksOf(job), was);
  /* Also after the answer that had led to the question was changed. */
  job.sayCase(C2, 'same');
  assert.equal(job.caseOf(3)?.said, 'same');
  job.sayCase(C2, 'other');
  job.sayCase(CP, 'other');
  assert.deepEqual(linksOf(job), was);
});

test('an answer about one page leaves the charges of a second complaint in the list, also where two notices mix the numbers the opposite way', async () => {
  const S = { description: 'Simple Assault' },
    { job } = await start(
      ...paper(
        [
          [C, 1, '1', '2701', '(a)(1)', 'M2', S],
          [C, 1, '2', '2706', '(a)(1)', 'M1', THREAT],
          [C2, 2, '1', '2701', '(a)(1)', 'M2', S],
          [C2, 2, '2', '2706', '(a)(1)', 'M1', THREAT],
          ['notice:1', 3, null, '2701', 'A1', null, S],
          ['notice:2', 4, null, '2706', 'A1', null, THREAT],
          ['notice:3', 5, null, '2701', 'A1', null, S],
          ['notice:4', 6, null, '2706', 'A1', null, THREAT],
        ],
        {
          [C]: FIRST,
          [C2]: OTHER,
          'notice:1': { docket: OTHER.docket, otn: FIRST.otn },
          'notice:2': { docket: OTHER.docket, otn: FIRST.otn },
          'notice:3': { docket: FIRST.docket, otn: OTHER.otn },
          'notice:4': { docket: FIRST.docket, otn: OTHER.otn },
        },
      ),
    );
  job.goto(2);
  job.sayCase(C2, 'other');
  const to = linksOf(job);
  assert.equal(to.r3, undefined);
  assert.equal(to.r4, undefined);
});

test('a page that is said to be of the other case does not go to a page that is of neither yet', async () => {
  const M = 'mdj_docket:1',
    INFO = 'information:1',
    one = { act: A, day: '02/03/2026' },
    { job } = await start(
      ...paper(
        [
          [C, 1, '1', '2701', '(a)(1)', 'M2', one],
          [I, 2, '1', '2701', '(a)(1)', 'M2', one],
          [CP, 3, '1', '2701', 'A1', 'M2', { day: '02/03/2026' }],
          [E, 4, '1', '2701', '(a)(1)', 'M2', { act: B, day: '05/30/2026' }],
          [INFO, 5, '1', '2701', '(a)(1)', 'M2', one],
          [INFO, 5, '2', '2706', '(a)(1)', 'M1', { ...THREAT, act: 'told Avery Doe that the house would burn' }],
          [M, 6, '1', '2701', 'A1', 'M2', { day: '05/30/2026', end: 'Withdrawn' }],
          [M, 6, '2', '2706', 'A1', 'M1', { ...THREAT, day: '05/30/2026' }],
        ],
        {
          [C]: FIRST,
          [I]: FIRST_CP,
          [CP]: FIRST_CP,
          [E]: OTHER_CP,
          [INFO]: { docket: FIRST_CP.docket, otn: OTHER.otn },
          [M]: { docket: FIRST.docket, otn: OTHER.otn },
        },
      ),
    );
  assert.ok(job.caseOf(5).torn && job.caseOf(6).torn);
  job.goto(6);
  job.sayCase(M, 'other');
  /* The docket sheet and page 4 are of one case, and page 5 still asks for its own. */
  assert.deepEqual(linksOf(job), { r2: 'r1', r3: 'r1', r4: 'r7' });
  assert.ok(job.caseOf(5).torn);
});
