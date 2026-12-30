/* What a second reading of December 29, 2026 found in the way two like counts are told apart, and in what became of the links when a person corrected something and took it back. Each test is one of its points. The numbers, the names, the days and the acts of a paper can speak against each other, and then nothing is certain: the line names every charge that it can be, and its outcome is asked about at each of them. All of it is made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { C, CP, I, ONE, ONE_CP, TWO, links, linksOf, paper, start } from './papers-kit.mjs';
import { factsOf, outcomeOf } from '../src/app/intake/printed.mjs';
import { foldsOf } from '../src/app/intake/papers.mjs';
import { keyOf, readyRow } from '../src/app/intake/decisions.mjs';

const D = 'mdj_docket:1',
  REFS = { [C]: ONE, [I]: ONE_CP, 'charge_list:2': ONE_CP, [CP]: ONE_CP, [D]: ONE },
  FERRY = 'shoved the ferryman against the rail',
  LAMP = 'threw a lantern at the lock keeper',
  BAKER = 'kicked the baker near the oven',
  /* A count of simple assault on one of the papers. */
  a = (group, page, number, more = {}) => [
    group,
    page,
    number,
    more.section || '2701',
    more.sub ?? (/docket/.test(group) ? 'A1' : '(a)(1)'),
    more.grade || 'M2',
    more,
  ],
  on = rows => links(paper(rows, REFS)),
  begin = (rows, refs = REFS) => start(...paper(rows, refs)),
  WAS = '02/03/2026',
  THEN = '03/09/2026';

test('the name of the offense tells two counts apart, and the number does not overrule it', () => {
  const drug = (group, page, number, what) => [
      group,
      page,
      number,
      '780-113',
      '(a)(30)',
      'F',
      { title: '35', description: 'Possession With Intent to Deliver ' + what },
    ],
    x = [drug(C, 1, '1', 'Heroin'), drug(C, 1, '2', 'Cocaine')];
  assert.deepEqual(on([...x, drug(I, 2, '1', 'Cocaine'), drug(I, 2, '2', 'Heroin')]), { r3: 'r2', r4: 'r1' });
  assert.deepEqual(on([...x, drug(I, 2, '1', 'Heroin'), drug(I, 2, '2', 'Cocaine')]), { r3: 'r1', r4: 'r2' });
  /* A name that only says less is no other name, and neither is one with a letter that a scan got wrong. */
  for (const description of ['Assault', 'Assauit', 'Simple Assauit'])
    assert.deepEqual(
      on([a(C, 1, '1'), a(C, 1, '2', { description }), a(CP, 2, null), a(CP, 2, null)]),
      { r3: 'r1 or r2', r4: 'r2 or r1' },
      description,
    );
});

test('a docket sheet gives no acts, so one word in common does not take a count from the one with its number', () => {
  const t = (group, page, number, more) => [
    group,
    page,
    number,
    '3929',
    /docket/.test(group) ? 'A1' : '(a)(1)',
    more.grade || 'M1',
    { description: 'Retail Theft', ...more },
  ];
  assert.deepEqual(
    on([
      t(CP, 1, '1', { day: WAS, first: '1' }),
      t(CP, 1, '4', { day: THEN, first: '4' }),
      t(I, 2, '1', { day: WAS, act: 'carried a tagged radio past the tills at the garden hall' }),
      t('charge_list:2', 3, '4', { day: THEN, act: 'carried a tagged kettle past the tills at the north door' }),
    ]),
    { r3: 'r1', r4: 'r2' },
  );
});

test('a number that one line gives to two counts names neither of them', () => {
  assert.deepEqual(
    on([
      a(C, 1, '1', { act: FERRY }),
      a(C, 1, '2', { act: LAMP }),
      a(I, 2, '1-2', { counts: 2 }),
      a(D, 3, '1', { grade: 'M1', day: WAS, end: 'Held for Court' }),
      a(D, 3, '2', { day: WAS, end: 'Withdrawn' }),
    ]),
    { r3: 'r1+r2', r4: 'r1', r5: 'r2' },
    'each line of the docket sheet to the count with its number',
  );
});

test('minors are named by their initials or as “Victim 1”, and that is a name too', () => {
  for (const [one, two] of [
    ['A.B., a minor', 'C.D., a minor'],
    ['Victim 1', 'Victim 2'],
  ])
    assert.deepEqual(
      on([
        a(C, 1, '1', { act: 'The defendant touched ' + one }),
        a(C, 1, '2', { act: 'The defendant touched ' + two }),
        a(I, 2, '1', { act: 'did touch ' + two }),
        a(I, 2, '2', { act: 'did touch ' + one }),
      ]),
      { r3: 'r2', r4: 'r1' },
      one,
    );
});

test('a county and an officer are no persons that tell two counts apart', () => {
  assert.deepEqual(
    on([
      a(C, 1, '1', { act: 'The defendant, in Dauphin County, struck a clerk with a bottle' }),
      a(C, 1, '2', { act: 'The defendant kicked a porter in the ribs' }),
      a(I, 2, '2', { act: 'did, in Dauphin County, cause bodily injury to another' }),
    ]),
    { r3: 'r2' },
  );
});

test('where the number names one count and the day the other, the line can be either', () => {
  const x = [a(C, 1, '1', { day: WAS }), a(C, 1, '2', { day: THEN })];
  assert.deepEqual(on([...x, a(I, 2, '1', { day: THEN }), a(I, 2, '2', { day: WAS })]), {
    r3: 'r1 or r2',
    r4: 'r2 or r1',
  });
  assert.deepEqual(on([...x, a(I, 2, '1', { day: WAS }), a(I, 2, '2', { day: THEN })]), { r3: 'r1', r4: 'r2' });
  /* An information with one count of the two has closed the gap, so its number says nothing and the day decides. */
  assert.deepEqual(on([...x, a(I, 2, '1', { day: THEN })]), { r3: 'r2' });
});

test('a count with another grade on the information does not make room for one that was added', () => {
  const x = [a(C, 1, '1', { act: 'The defendant shoved the ferryman' })],
    added = a(I, 2, '2', { act: 'did throw a lantern at the lock keeper' });
  for (const more of [{ grade: 'M1' }, { sub: '' }])
    assert.equal(
      on([...x, a(I, 2, '1', { act: 'did shove the ferryman', ...more }), added]).r3,
      undefined,
      'the added count is listed',
    );
});

test('an information that closes the gap after a withdrawn count: its numbers alone prove nothing', () => {
  const three = [a(C, 1, '1'), a(C, 1, '2'), a(C, 1, '3')],
    l = on([...three, a(I, 2, '1'), a(I, 2, '2')]);
  assert.deepEqual(l.r4.split(' or ').sort(), ['r1', 'r2', 'r3']);
  assert.deepEqual(l.r5.split(' or ').sort(), ['r1', 'r2', 'r3']);
  /* One that leaves the gap kept the numbers. */
  assert.deepEqual(on([...three, a(I, 2, '2'), a(I, 2, '3')]), { r4: 'r2', r5: 'r3' });
});

test('another act under a number that no paper had before is one more count', () => {
  assert.deepEqual(
    on([
      a(C, 1, '1', { act: FERRY }),
      a(C, 1, '2', { act: LAMP }),
      a(I, 2, '1', { act: FERRY }),
      a(I, 2, '3', { act: BAKER }),
    ]),
    { r3: 'r1' },
  );
});

test('a quantity of 2 against two people, or on two days, is two lines of the next paper and no third count', () => {
  assert.deepEqual(
    on([
      a(C, 1, '1', { act: 'The defendant struck Orrin Vale and Tansy Reed', counts: 2 }),
      a(I, 2, '1', { act: 'did strike Orrin Vale' }),
      a(I, 2, '2', { act: 'did strike Tansy Reed' }),
    ]),
    { r2: 'r1', r3: 'r1' },
  );
  assert.deepEqual(on([a(C, 1, '1', { counts: 2 }), a(D, 2, '1', { day: WAS }), a(D, 2, '2', { day: THEN })]), {
    r2: 'r1',
    r3: 'r1',
  });
});

test('a page of the information that is in the file twice does not hide an added count', () => {
  const page = n => a(I, n, '2', { act: 'did hit Tansy Reed twice', day: THEN }),
    [x, printed] = paper(
      [
        a(C, 1, '1', { act: 'The defendant struck Orrin Vale', day: WAS }),
        a(I, 2, '1', { act: 'did strike Orrin Vale', day: WAS }),
        page(3),
        page(4),
      ],
      REFS,
    ),
    same = foldsOf({ ...x, facts: factsOf(x, printed) });
  assert.deepEqual(same.r2.to, ['r1']);
  assert.equal(same.r3, undefined, 'the added count is listed');
  assert.deepEqual([same.r4.to, same.r4.copy], [['r3'], true]);
});

test('sixty like counts on three papers are told apart in a moment', () => {
  const n = 60,
    all = group => Array.from({ length: n }, (_, i) => a(group, group === C ? 1 : 2, String(i + 1))),
    [x, printed] = paper([...all(C), ...all(D)], REFS),
    facts = factsOf(x, printed),
    from = performance.now(),
    same = foldsOf({ ...x, facts });
  assert.equal(Object.keys(same).length, n);
  /* It took 14 seconds. The limit is wide, because the machine can be busy. */
  assert.ok(performance.now() - from < 4000, `${Math.round(performance.now() - from)} ms`);
});

/* ---- a correction, and the same taken back ---- */
const back = async (rows, id, field, value) => {
  const { job, at } = await begin(rows),
    first = linksOf(job);
  job.change(id, field, value);
  job.check(id);
  const between = linksOf(job);
  job.reset(id);
  job.check(id);
  return { job, at, first, between };
};

test('a correction that is taken back gives every line back to the charge it was read for', async () => {
  const unnumbered = [a(C, 1, '1', { act: FERRY }), a(C, 1, '2', { act: LAMP }), a(CP, 2, null, { end: 'Withdrawn' })],
    numbered = [a(C, 1, '1'), a(C, 1, '2'), a(D, 2, '1', { end: 'Withdrawn', day: WAS })];
  for (const rows of [unnumbered, numbered])
    for (const [field, value] of [
      ['section', '2702'],
      ['title', '75'],
      ['subsection', '(a)(3)'],
      ['inchoate', 'Attempt'],
    ]) {
      const { job, first, between } = await back(rows, 'r1', field, value);
      assert.equal(between.r3, 'r2', 'the line went to the other count');
      assert.deepEqual(linksOf(job), first, `${field}: ${first.r3}`);
      ['r1', 'r2'].forEach(id => job.check(id));
      assert.deepEqual(linksOf(job), first);
      assert.match(job.endedBy('r1'), /“Withdrawn”/);
      assert.equal(
        !!job.endedBy('r2'),
        rows === unnumbered,
        'which one it is stays open where the page does not say it',
      );
    }
});

test('a line that goes from one charge to another is named', async () => {
  const { job } = await begin([a(C, 1, '1'), a(C, 1, '2'), a(D, 2, '1', { end: 'Withdrawn', day: WAS })]);
  job.change('r1', 'section', '2702');
  job.check('r1');
  assert.deepEqual(
    job.s.told?.moved.map(e => e.id) || job.s.told,
    ['r3'],
    'its “Withdrawn” is now said of the other count',
  );
});

test('a section that was misread and is corrected: a line that fits two counts stays open between them', async () => {
  for (const bad of [['r1', 'r2'], ['r2']]) {
    const { job } = await begin([
      ...['1', '2'].map((n, i) =>
        a(C, 1, n, { act: [FERRY, LAMP][i], ...(bad.includes('r' + n) && { section: '2101' }) }),
      ),
      a(CP, 2, null, { end: 'Withdrawn' }),
      a(CP, 2, null, { end: 'Guilty' }),
    ]);
    for (const id of bad) {
      job.change(id, 'section', '2701');
      job.check(id);
    }
    const now = linksOf(job);
    for (const id of ['r3', 'r4']) assert.deepEqual(now[id]?.split(' or ').sort(), ['r1', 'r2'], `${bad}: ${id}`);
    /* The same with the numbers printed: then the page says it. */
    const { job: other } = await begin([
      ...['1', '2'].map(n => a(C, 1, n, { ...(bad.includes('r' + n) && { section: '2101' }) })),
      a(D, 2, '1', { end: 'Withdrawn', day: WAS }),
      a(D, 2, '2', { end: 'Guilty', day: WAS }),
    ]);
    for (const id of bad) {
      other.change(id, 'section', '2701');
      other.check(id);
    }
    assert.deepEqual(linksOf(other), { r3: 'r1', r4: 'r2' }, `${bad}, with numbers`);
  }
});

test('a line cannot be a charge that a person made another offense of', async () => {
  const { job } = await begin([a(C, 1, '1'), a(C, 1, '2'), a(CP, 2, null, { end: 'Withdrawn' })]);
  assert.equal(linksOf(job).r3, 'r1 or r2');
  job.change('r2', 'section', '2709');
  job.change('r2', 'description', 'Harassment');
  job.check('r1');
  job.check('r2');
  assert.equal(linksOf(job).r3, 'r1');
  assert.equal(job.endedBy('r2'), '');
  assert.match(job.endedBy('r1'), /says “Withdrawn” for this charge/);
});

test('a line that a person checked as one more count is not folded away by another decision', async () => {
  const { job, at } = await begin([a(C, 1, '1'), a(D, 2, '1', { day: WAS }), a(D, 2, '2', { day: WAS })]);
  assert.deepEqual(linksOf(job), { r2: 'r1' });
  job.check('r1');
  job.check('r3');
  job.split('r2');
  job.check('r2');
  assert.deepEqual(linksOf(job), {});
  assert.deepEqual(
    ['r1', 'r2', 'r3'].map(id => at(id).status),
    ['checked', 'checked', 'checked'],
  );
});

test('a quantity that is put back lets go of the line that it had taken in', async () => {
  const { job, at } = await begin([a(C, 1, '1'), a(D, 2, '1', { day: WAS }), a(D, 2, '2', { day: WAS })]);
  job.check('r1');
  job.change('r1', 'counts', '2');
  job.check('r1');
  assert.deepEqual(linksOf(job), { r2: 'r1', r3: 'r1' });
  job.reset('r1');
  job.check('r1');
  assert.deepEqual(linksOf(job), { r2: 'r1' });
  assert.equal(at('r3').status, 'pending', 'the second count of the docket sheet waits again');
});

test('“It is one of these charges” does not choose between two', async () => {
  const { job } = await begin([a(C, 1, '1'), a(C, 1, '2'), a(CP, 2, null, { end: 'Withdrawn' })]);
  job.split('r3');
  const near = job.near('r3');
  assert.deepEqual([near.id, near.others], ['r1', ['r2']]);
  job.join('r3', near.id);
  assert.equal(linksOf(job).r3, 'r1 or r2');
  assert.match(job.endedBy('r2'), /It can be this charge or offense 1 on page 1/);
});

/* ---- the outcome that a paper prints ---- */
const toLast = async job => {
  for (const e of job.s.review.entries) if (e.status === 'pending') job.check(e.id);
  job.finish(true);
  await job.verify();
  return job.s.phase;
};

test('“Add it as an open charge” answers the outcome of its own page alone, and it can be taken back', async () => {
  const { job } = await begin([
    a(C, 1, '1', { act: FERRY, below: 'Disposition: Transferred' }),
    a(CP, 2, '1', { end: 'Withdrawn', day: WAS }),
  ]);
  assert.match(job.issueOf('r1').text, /“Transferred\.”/);
  job.asOpen('r1');
  assert.equal(job.issueOf('r1'), null);
  assert.match(job.endedBy('r1'), /says “Withdrawn” for this charge/, 'the docket sheet says something else');
  job.reset('r1');
  assert.match(job.issueOf('r1')?.text || '', /Transferred/, 'the question is there again');
});

test('the outcome that was read needs an answer, whatever becomes of the words of the offense', async () => {
  const { job } = await begin([a(CP, 1, '1', { end: 'Withdrawn', day: WAS })]);
  assert.ok(job.issueOf('r1')?.open);
  job.change('r1', 'description', 'Simple Assault');
  assert.match(job.issueOf('r1')?.text || '', /“Withdrawn\.”/);
  assert.notEqual(await toLast(job), 'match');
  assert.match(job.s.error, /^Page 1, offense 1: /);
  job.asOpen('r1');
  assert.equal(await toLast(job), 'match');
  /* The same for a row that is entered by hand in its place. */
  const { job: hand } = await begin([a(CP, 1, '1', { end: 'Withdrawn', day: WAS })]);
  hand.byHand('r1');
  assert.match(hand.issueOf(hand.s.row)?.text || '', /“Withdrawn\.”/);
});

test('“It is still open” is asked again when another paper brings another outcome', async () => {
  const { job } = await begin([
    a(C, 1, '1'),
    a(D, 2, '1', { end: 'Replaced', day: WAS }),
    a(CP, 3, '1', { end: 'Withdrawn', day: WAS }),
  ]);
  job.split('r3');
  job.skip('r3');
  assert.equal(await toLast(job), 'match');
  const { projection } = job.s.mapped,
    r = projection.charges[0],
    lines = [{ id: 'M' }],
    pick = { choice: 'M', date: '2026-02-03', ok: true, open: true, to: job.endedBy('r1') };
  assert.match(pick.to, /“Replaced”/);
  job.choose(keyOf(r), pick);
  assert.equal(readyRow(r, job.s.choices[keyOf(r)], lines, job.endedBy('r1')), true);
  job.back();
  job.join('r3', 'r1');
  assert.match(job.endedBy('r1'), /“Replaced”.*“Withdrawn”/);
  assert.equal(await toLast(job), 'match');
  assert.equal(readyRow(job.s.mapped.projection.charges[0], job.s.choices[keyOf(r)], lines, job.endedBy('r1')), false);
});

test('the outcome is read where the day before it is damaged or missing too', () => {
  const row = excerpt => ({ kind: 'cp_docket', group: CP, description: 'Simple Assault', evidence: { excerpt } });
  assert.equal(outcomeOf(row('1 18 § 2701 §§ A1 M2 Simple Assault 0715/2026 Withdrawn'))?.text, 'Withdrawn');
  assert.equal(outcomeOf(row('1 18 § 2701 §§ A1 M2 Simple Assault 07/15/2026 Dismissed'))?.text, 'Dismissed');
  assert.equal(outcomeOf(row('1 18 § 2701 §§ A1 M2 Simple Assault Nolle Prossed'))?.text, 'Nolle Prossed');
  assert.equal(outcomeOf(row('1 18 § 2701 §§ A1 M2 Simple Assault')), null, 'the offense itself is no outcome');
});

test('two lines that say the same are said once', async () => {
  const { job } = await begin([
      ...['1', '2', '3'].map(n => a(C, 1, n)),
      a(CP, 2, null, { end: 'Withdrawn', day: WAS }),
      a(CP, 2, null, { end: 'Withdrawn', day: WAS }),
    ]),
    said = job.endedBy('r1');
  assert.equal(said.split('It can be this charge').length, 2, said);
  assert.match(said, /or offense 2 or offense 3 on page 1: the page does not say which/);
});

test('a page that names the second and the third of three cases can be said to be of neither', async () => {
  const L = 'charge_list:2',
    M = 'charge_list:3',
    THREE = { docket: ['CP-12-CR-0000555-2026'], otn: ['U 333222-1'] },
    { job, at } = await begin([a(C, 1, '1'), a(I, 2, '1'), a(L, 3, '1'), a(M, 4, '1')], {
      [C]: ONE,
      [I]: TWO,
      [L]: THREE,
      [M]: { docket: TWO.docket, otn: THREE.otn },
    });
  assert.ok(job.issueOf('r4')?.case);
  job.sayCase(M, 'other');
  assert.equal(job.issueOf('r4'), null);
  assert.ok(job.isOther(M));
  job.check('r4');
  assert.equal(at('r4').status, 'checked');
  assert.equal(linksOf(job).r4, undefined);
});
