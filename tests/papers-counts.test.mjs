/* Counts of the same offense look alike on every paper of a case. These are the tests for what tells them apart: the act and the person, the number that a paper gives them, also after a change of the numbers, and the day. And for what may not go into a case unasked: a charge whose outcome is printed, and a page that names two cases or none. All of it is made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { C, CP, I, ONE, ONE_CP, TWO, applied, doc, links, paper, start } from './papers-kit.mjs';
import * as P from '../src/app/intake/papers.mjs';
import * as R from '../src/app/intake/review.mjs';
import {
  buildBatch,
  ended,
  endingOf,
  keyOf,
  optionsFor,
  packetIssue,
  readyRow,
  rowIssue,
} from '../src/app/intake/decisions.mjs';
import { factsOf, numbersIn, outcomeOf } from '../src/app/intake/printed.mjs';

const A = 'shoved the ferryman against the rail',
  B = 'threw a lantern at the lock keeper';

test('what a page says about its numbers', () => {
  const moved = s => numbersIn(s)?.moved;
  assert.deepEqual(moved('Former count 2 is now count 1.'), [['2', '1']]);
  assert.deepEqual(moved('Count 3 (formerly count 5).'), [['5', '3']]);
  assert.deepEqual(moved('Count 4 was renumbered as count 2.'), [['4', '2']]);
  assert.deepEqual(moved('Counts 1, 2 and 3 correspond to offenses 3, 1 and 2 respectively.'), [
    ['3', '1'],
    ['1', '2'],
    ['2', '3'],
  ]);
  assert.equal(numbersIn('Original count 2 before renumbering.').before, true);
  assert.equal(numbersIn('The counts were renumbered.').unclear, true, 'it says so, and not how');
  assert.equal(numbersIn('Count 1: Simple Assault, 3 counts in all.'), null);
  assert.equal(numbersIn(''), null);
});

test('two counts of one offense, and an information that turns their numbers round', () => {
  const rows = [
      [C, 1, '1', '2701', '(a)(1)', 'M2', { act: A }],
      [C, 1, '2', '2701', '(a)(1)', 'M2', { act: B }],
      [I, 2, '1', '2701', '(a)(1)', 'M2', { act: B }],
      [I, 2, '2', '2701', '(a)(1)', 'M2', { act: A }],
      [CP, 3, '1', '2701', 'A1', 'M2', { end: 'Guilty', day: '02/03/2026' }],
      [CP, 3, '2', '2701', 'A1', 'M2', { end: 'Withdrawn', day: '02/03/2026' }],
    ],
    refs = { [C]: ONE, [I]: ONE_CP, [CP]: ONE_CP };
  assert.deepEqual(
    links(paper(rows, refs, { 2: 'Counts 1 and 2 correspond to offenses 2 and 1 respectively.' })),
    { r3: 'r2', r4: 'r1', r5: 'r1 or r2', r6: 'r2 or r1' },
    'the acts say it for the information. The docket sheet does not say which of the two ways of counting it means',
  );
  /* It prints the first number as well, in a column of its own: then it does. */
  const both = rows.map(r =>
    r[0] === CP ? [...r.slice(0, 6), { ...r[6], original_number: r[2] === '1' ? '2' : '1' }] : r,
  );
  assert.deepEqual(links(paper(both, refs, { 2: 'Counts 1 and 2 correspond to offenses 2 and 1 respectively.' })), {
    r3: 'r2',
    r4: 'r1',
    r5: 'r2',
    r6: 'r1',
  });
  /* Without the sentence the acts still show that the numbers changed, and the information says how. */
  const { r3, r4 } = links(paper(rows, refs));
  assert.deepEqual([r3, r4], ['r2', 'r1']);
  /* The same act against two people, and the information writes it in other words: the person says which one it is. */
  const who = n => ({ act: n + ' by the mill' });
  assert.deepEqual(
    links(
      paper(
        [
          [C, 1, '1', '2701', '(a)(1)', 'M2', who('struck Orrin Vale')],
          [C, 1, '2', '2701', '(a)(1)', 'M2', who('struck Tansy Reed')],
          [I, 2, '1', '2701', '(a)(1)', 'M2', who('hit T. Reed twice')],
          [I, 2, '2', '2701', '(a)(1)', 'M2', who('hit O. Vale')],
        ],
        { [C]: ONE, [I]: ONE_CP },
      ),
    ),
    { r3: 'r2', r4: 'r1' },
  );
  /* The same numbers and no change: each line to its own number. */
  assert.deepEqual(
    links(
      paper(
        [
          rows[0],
          rows[1],
          [CP, 2, '2', '2701', 'A1', 'M2', { end: 'Guilty' }],
          [CP, 2, '1', '2701', 'A1', 'M2', { end: 'Withdrawn' }],
        ],
        { [C]: ONE, [CP]: ONE_CP },
      ),
    ),
    { r3: 'r2', r4: 'r1' },
  );
});

test('a count that the information adds is one more charge, and not a quantity', () => {
  const l = links(
    paper(
      [
        [C, 1, '1', '2701', '(a)(1)', 'M2', { act: A }],
        [I, 2, '1', '2701', '(a)(1)', 'M2', { act: A }],
        [I, 2, '2', '2701', '(a)(1)', 'M2', { act: B }],
      ],
      { [C]: ONE, [I]: ONE_CP },
    ),
  );
  assert.deepEqual(l, { r2: 'r1' }, 'r3 waits for a person');
});

test('a line that can be either of two counts names both, and its outcome is given to neither', async () => {
  const [x, printed] = paper(
      [
        [C, 1, '1', '2701', '(a)(1)', 'M2', { act: A }],
        [C, 1, '2', '2701', '(a)(1)', 'M2', { act: B }],
        [CP, 2, null, '2701', 'A1', 'M2', { end: 'Guilty', day: '02/03/2026' }],
        [CP, 2, null, '2701', 'A1', 'M2', { end: 'Withdrawn', day: '02/03/2026' }],
      ],
      { [C]: ONE, [CP]: ONE_CP },
    ),
    { job } = await start(x, printed),
    said = id => job.beside(id).flatMap(b => b.dispositions),
    vague = id => job.beside(id).flatMap(b => b.vague);
  assert.deepEqual(links([x, printed]), { r3: 'r1 or r2', r4: 'r2 or r1' });
  for (const id of ['r1', 'r2']) {
    assert.deepEqual(said(id), []);
    assert.deepEqual(
      vague(id).map(v => v.outcome),
      ['Guilty', 'Withdrawn'],
    );
    assert.deepEqual(
      vague(id)[0].others,
      ['r1', 'r2'].filter(t => t !== id),
    );
  }
  /* Where both lines say the same, it does not matter which is which. */
  const [y, more] = paper(
      [
        [C, 1, '1', '2701', '(a)(1)', 'M2', { act: A }],
        [C, 1, '2', '2701', '(a)(1)', 'M2', { act: B }],
        [CP, 2, null, '2701', 'A1', 'M2', { end: 'Guilty', day: '02/03/2026' }],
        [CP, 2, null, '2701', 'A1', 'M2', { end: 'Guilty', day: '02/03/2026' }],
      ],
      { [C]: ONE, [CP]: ONE_CP },
    ),
    b = (await start(y, more)).job.beside('r1');
  assert.deepEqual([b[0].dispositions, b[0].vague], [['Guilty'], []]);
});

test('an outcome at the end of the words of a docket sheet is the outcome, and holds the charge', async () => {
  const [x, printed] = paper(
      [
        [CP, 1, '1', '2701', 'A1', 'M2', { end: 'Withdrawn', day: '02/03/2026' }],
        [CP, 1, '2', '2709', 'A1', 'M3', { end: 'Pending', day: '02/03/2026', description: 'Harassment' }],
        [
          CP,
          1,
          '3',
          '2705',
          '',
          'M2',
          { end: 'Held for Court', day: '02/03/2026', description: 'Reckless Endangerment' },
        ],
      ],
      { [CP]: ONE_CP },
    ),
    { job, at } = await start(x, printed);
  assert.deepEqual(outcomeOf({ ...x.charges[0], kind: 'cp_docket' }), {
    text: 'Withdrawn',
    description: 'Simple Assault',
  });
  assert.equal(job.issueOf('r1')?.open, true);
  assert.match(job.issueOf('r1')?.text || '', /“Withdrawn\.”/);
  assert.equal(ended('Pending'), false, 'it waits, so it is open');
  assert.equal(job.issueOf('r2'), null);
  assert.equal(job.issueOf('r3'), null);
  /* It is held in the last step as well, by what the reader hands on. */
  ['r1', 'r2', 'r3'].forEach(id => job.check(id));
  const list = [{ id: 1, cite: '18 Pa.C.S. § 2701(a)(1)', cls: 'M-2' }],
    row = applied({ review: R.finished(job.s.review, x, '') }).charges[0];
  assert.equal(rowIssue(row)?.open, true);
  assert.match(
    packetIssue(applied({ review: R.finished(job.s.review, x, '') }), x),
    /Page 1, offense 1: .*“Withdrawn\.”/,
  );
  assert.deepEqual(optionsFor(row, list), [], 'no line of the list is offered for it');
  /* A person says that it is open: the words lose the outcome, and the row waits for its check again. */
  job.asOpen('r1');
  assert.equal(at('r1').values.description, 'Simple Assault');
  assert.equal(at('r1').status, 'pending');
  assert.equal(job.issueOf('r1'), null);
  assert.equal(endingOf(R.asItStands(x, at('r1'))), null);
  assert.equal(optionsFor({ ...row, description: 'Simple Assault' }, list).length, 1);
});

test('an outcome on the lines below a charge holds it until a person says that it is open', async () => {
  const [x, printed] = paper(
      [
        [I, 1, '1', '2701', '(a)(1)', 'M2', { act: A, below: 'Finding: Guilty' }],
        [I, 1, '2', '2709', '(a)(1)', 'M3', { act: B, description: 'Harassment' }],
      ],
      { [I]: ONE_CP },
    ),
    { job, at } = await start(x, printed);
  assert.match(job.issueOf('r1')?.text || '', /“Guilty\.”/);
  assert.equal(job.issueOf('r2'), null, 'the finding belongs to the charge above it');
  job.check('r1');
  job.check('r2');
  job.finish(true);
  await job.verify();
  /* The message names the charge since December 30, 2026, and the window opens it. With two on one page a person had to look for it. */
  assert.match(job.s.error, /^Page 1, offense 1: The page says how this charge ended: “Guilty\.”/);
  assert.equal(job.s.row, 'r1');
  assert.notEqual(job.s.phase, 'match');
  job.asOpen('r1');
  assert.equal(at('r1').status, 'pending');
  job.check('r1');
  job.finish(true);
  await job.verify();
  assert.equal(job.s.phase, 'match');
});

test('a page with the docket number of one case and the tracking number of another is of neither until a person says so', async () => {
  const E = 'charge_list:2',
    make = () =>
      paper(
        [
          [C, 1, '1', '2701', '(a)(1)', 'M2', { act: A }],
          [CP, 2, '1', '2701', 'A1', 'M2', { day: '02/03/2026' }],
          [I, 3, '1', '2701', '(a)(1)', 'M2', { act: A }],
          [E, 4, '1', '2701', '(a)(1)', 'M2', { act: A }],
        ],
        { [C]: ONE, [CP]: ONE_CP, [I]: TWO, [E]: { docket: ONE_CP.docket, otn: TWO.otn } },
      ),
    [x, printed] = make();
  assert.deepEqual(links([x, printed]), { r2: 'r1' }, 'a sound paper beside it is not taken for the wrong one');
  const { job, at } = await start(x, printed);
  assert.equal(job.caseOpen(E), true);
  assert.equal(job.caseOpen(CP), false);
  assert.equal(job.isOther(I), true);
  assert.equal(job.issueOf('r4')?.case, true);
  job.check('r4');
  assert.equal(at('r4').status, 'pending', 'it cannot be checked');
  job.goto(4);
  job.sayCase(E, 'same');
  assert.deepEqual(job.s.review.same.r4?.to, ['r1']);
  assert.equal(job.caseOpen(E), false);
  const b = (await start(...make())).job;
  b.goto(4);
  b.sayCase(E, 'other');
  assert.deepEqual(b.s.review.same.r4?.to, ['r3'], 'then it is of the other of the two');
  /* A notice that names two cases with both numbers of each is of both, as before. */
  const N = 'notice:1',
    y = paper(
      [
        [C, 1, '1', '2701', '(a)(1)', 'M2', { act: A }],
        [I, 2, '1', '2709', '(a)(1)', 'M3', { act: B, description: 'Harassment' }],
        [N, 3, null, '2701', '(a)(1)', null],
        [N, 3, null, '2709', '(a)(1)', null, { description: 'Harassment' }],
      ],
      { [C]: ONE_CP, [I]: TWO, [N]: { docket: [...ONE_CP.docket, ...TWO.docket], otn: [...ONE_CP.otn, ...TWO.otn] } },
    );
  assert.deepEqual(links(y), { r3: 'r1', r4: 'r2' });
});

test('a page without any number: a question in a file of one case, and apart in a file that holds two', async () => {
  const E = 'charge_list:2',
    rows = [
      [C, 1, '1', '2701', '(a)(1)', 'M2', { act: A }],
      [I, 2, '1', '2701', '(a)(1)', 'M2', { act: A }],
      [E, 3, '1', '2701', '(a)(1)', 'M2', { act: A }],
    ],
    one = await start(...paper(rows, { [C]: ONE, [I]: ONE_CP })),
    two = await start(...paper(rows, { [C]: ONE, [I]: TWO }));
  assert.deepEqual(one.job.s.review.same.r3.to, ['r1'], 'each charge is listed once');
  assert.equal(one.job.caseOf(3)?.none, true, 'and the page asks');
  assert.equal(R.asks(one.job.s.review, one.job.s.reading.extraction, 3), true);
  assert.equal(two.job.s.review.same.r3, undefined);
  assert.equal(two.job.caseOf(3)?.bare, true);
  assert.equal(two.job.issueOf('r3')?.case, true);
  two.job.goto(3);
  two.job.sayCase(E, 'other');
  assert.deepEqual(two.job.s.review.same.r3.to, ['r2']);
});

test('what was read is put back: the other pages belong to the charge again at once', async () => {
  const [x, printed] = paper(
    [
      [C, 1, '1', '2701', '(a)(1)', 'M2', { act: A }],
      [C, 1, '2', '2701', '(a)(1)', 'M2', { act: B }],
      [I, 2, '1', '2701', '(a)(1)', 'M2', { act: B }],
      [I, 2, '2', '2701', '(a)(1)', 'M2', { act: A }],
    ],
    { [C]: ONE, [I]: ONE_CP },
  );
  for (const id of ['r1', 'r2']) {
    const { job, at } = await start(x, printed),
      links = () => JSON.stringify(Object.entries(R.repeatsNow(job.s.review)).sort()),
      was = links(),
      its = Object.keys(job.s.review.same).filter(k => job.s.review.same[k].to.includes(id));
    assert.equal(its.length, 1);
    job.change(id, 'section', '3304');
    job.check(id);
    assert.equal(R.isRepeat(job.s.review, its[0]), false, 'another offense now, so the other page waits for a person');
    assert.equal(at(its[0]).status, 'pending');
    job.reset(id);
    assert.equal(links(), was);
    /* The same when it is written back by hand. */
    job.change(id, 'section', '3304');
    job.check(id);
    job.change(id, 'section', '2701');
    job.check(id);
    assert.equal(links(), was);
    /* Not one that a person has listed on its own. */
    job.split(its[0]);
    job.change(id, 'section', '3304');
    job.check(id);
    job.reset(id);
    assert.equal(R.isRepeat(job.s.review, its[0]), false);
  }
});

test('a corrected row does not take a line that speaks of another act and another day', async () => {
  const [x, printed] = paper(
      [
        [C, 1, '1', '2710', '(a)(1)', 'M2', { act: 'struck Orrin Vale by the mill', day: '02/03/2026' }],
        [I, 2, '4', '2701', '(a)(1)', 'M2', { act: 'struck Tansy Reed by the weir', day: '03/09/2026' }],
      ],
      { [C]: ONE, [I]: ONE_CP },
    ),
    { job } = await start(x, printed);
  job.change('r1', 'section', '2701');
  job.check('r1');
  assert.equal(R.isRepeat(job.s.review, 'r2'), false);
  assert.equal(job.near('r2').exact, true, 'both are shown beside each other');
});

test('a range of numbers that lost its dash is held, and the day below a charge is offered', async () => {
  const [x, printed] = paper(
      [
        [
          I,
          1,
          '12',
          '2701',
          '(a)(1)',
          'M2',
          { line: '1-2 2701(a)(1) Simple Assault M2 2', counts: 2, day: '02/03/2026' },
        ],
        [I, 1, '3', '2709', '(a)(I?)', 'M3', { line: '3 § 2709 (a)(I?) M3', description: 'Harassment' }],
      ],
      { [I]: ONE_CP },
    ),
    { job, at } = await start(x, printed);
  assert.equal(job.issueOf('r1')?.number, '1-2');
  job.check('r1');
  assert.equal(at('r1').status, 'pending');
  job.change('r1', 'number', '1-2');
  assert.equal(job.issueOf('r1'), null);
  job.check('r1');
  assert.equal(at('r1').status, 'checked');
  assert.equal(at('r1').values.offense_date, null, 'nothing is filled in by itself');
  assert.deepEqual(job.daysOf('r1'), [{ day: '2026-02-03', name: 'list of charges', pages: [1] }]);
  assert.equal(job.factOf('r2').odd, '(a)(I?)', 'a subsection that the page itself does not show clearly');
});

test('a page that is only a picture says nothing here, and the rows decide as before', () => {
  const [x] = paper(
    [
      [C, 1, '1', '2701', '(a)(1)', 'M2'],
      [C, 1, '2', '2701', '(a)(1)', 'M2'],
      ['mdj_docket:1', 2, null, '2701', 'A1', 'M2'],
      ['mdj_docket:1', 2, null, '2701', 'A1', 'M2'],
    ],
    { [C]: ONE, 'mdj_docket:1': ONE },
  );
  assert.deepEqual(factsOf(x).notes, {});
  assert.deepEqual(links([x, null]), { r3: 'r1 or r2', r4: 'r2 or r1' });
});

test('what is drawn by hand over a charge, and a subsection printed with a question mark, are places that a person has to look at', async () => {
  const [x, printed] = paper(
    [
      [C, 1, '1', '2701', '(a)(1)', 'M2', { act: A }],
      [C, 1, '2', '2709', '(a)(1)', 'M3', { act: B, description: 'Harassment' }],
      [I, 2, '1', '2701', '(a)(1)', 'M2', { act: A }],
      [I, 2, '2', '2709', '(a)', 'M3', { act: B, description: 'Harassment', line: '18 Pa.C.S. § 2709(a)(I?) M3' }],
    ],
    { [C]: ONE, [I]: ONE_CP },
  );
  /* A stroke over the grade of the first charge on page 2, and one that belongs to no charge. */
  printed[1].push([null, [0.4, 0.198, 0.44, 0.216]], [null, [0.4, 0.9, 0.44, 0.92]]);
  assert.deepEqual(
    Object.entries(factsOf(x, printed).rows).map(([id, f]) => [id, !!f.drawn, f.odd || '']),
    [
      ['r1', false, ''],
      ['r2', false, ''],
      ['r3', true, ''],
      ['r4', false, '(a)(I?)'],
    ],
  );
  const { job } = await start(x, printed),
    waits = () => R.openOn(job.s.review, x, 2).areas;
  assert.deepEqual(R.repeatsNow(job.s.review).r3.to, ['r1']);
  assert.equal(waits(), 2);
  job.goto(1);
  job.check('r1');
  job.check('r2');
  job.finish(true);
  assert.deepEqual([job.s.review.pages, R.isDone(job.s.review, x)], [[1], false], 'page 2 is not finished in passing');
  job.goto(2);
  job.doubt('r3', true);
  job.finish();
  assert.deepEqual([waits(), R.isDone(job.s.review, x)], [1, false]);
  job.doubt('r4', true);
  job.finish();
  assert.equal(R.isDone(job.s.review, x), true);
  /* It can be opened again, and all places of a page can be answered in one step. */
  job.doubt('r3', false);
  assert.deepEqual([waits(), R.isDone(job.s.review, x)], [1, false]);
  job.goto(2);
  job.areas();
  job.finish();
  assert.equal(R.isDone(job.s.review, x), true);
  /* The last guard counts the places by itself, whatever the list of finished pages says. */
  assert.equal(R.isDone({ ...job.s.review, looked: ['r3'] }, x), false);
  /* The reader gets nothing of it. */
  assert.deepEqual(R.finished(job.s.review, x, '').checked_candidates, []);
});

test('a charge that another page calls ended goes in only after a person has said that it is still open', async () => {
  const [x, printed] = paper(
      [
        [C, 1, '1', '2701', '(a)(1)', 'M2', { act: A }],
        [C, 1, '2', '2709', '(a)(1)', 'M3', { act: B, description: 'Harassment' }],
        [CP, 2, '1', '2701', 'A1', 'M2', { day: '02/03/2026', end: 'Withdrawn' }],
        [CP, 2, '2', '2709', 'A1', 'M3', { day: '02/03/2026', end: 'Held for Court', description: 'Harassment' }],
      ],
      { [C]: ONE, [CP]: ONE_CP },
    ),
    { job, at } = await start(x, printed);
  assert.match(job.endedBy('r1'), /^The docket sheet, page 2, says “Withdrawn” for this charge\.$/);
  assert.equal(job.endedBy('r2'), '', 'a charge that goes on to trial is open');
  job.check('r1');
  job.check('r2');
  job.finish(true);
  await job.verify();
  assert.equal(job.s.phase, 'match');
  const line = { id: 'M', cite: '18', n: '2701', sub: '(a)(1)', grade: 'M2' },
    row = job.s.mapped.projection.charges.find(r => r.id === 'r1'),
    pick = { choice: 'M', date: '2026-02-03', ok: true };
  assert.equal(readyRow(row, pick, [line]), true, 'without the other page it could go in');
  assert.equal(readyRow(row, pick, [line], job.boundOf(row)), false);
  /* Until December 30, 2026 “open” alone was enough here. An answer that does not say what it was given to holds for nothing. */
  assert.equal(readyRow(row, { ...pick, open: true }, [line], job.boundOf(row)), false);
  assert.equal(readyRow(row, { ...pick, open: true, to: job.boundOf(row) }, [line], job.boundOf(row)), true);
  /* The batch is the last guard, whatever a screen let through. */
  const input = more => ({
    projection: job.s.mapped.projection,
    review: job.s.mapped.review,
    digest: x.source_sha256,
    identity: true,
    counsel: true,
    catalog: [line],
    choices: { [keyOf(row)]: { ...pick, ...more } },
    ends: { r1: job.contrary('r1') },
  });
  assert.throws(() => buildBatch(input({})), /says how a charge ended/);
  assert.equal(at('r1').status, 'checked');
});
