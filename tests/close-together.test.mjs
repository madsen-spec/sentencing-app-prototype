/* What one file can ask at the same time: how a charge ended, for which of its counts, of which case its paper is, and what a person wrote over it. Each of these is tested on its own in the other files that begin with “close”. Here they meet, and a charge is still offered once and left out with one tap.
   Short made-up papers. No person, no number and no act in them is real. The wanted sentences were typed by hand from the made-up papers. */
import { test, assert, server, done, flat } from './review/kit.mjs';
import fs from 'node:fs';
import { C, CP, D, I, ONE, ONE_CP, TWO, paper, start } from './papers-kit.mjs';
import { buildBatch, dayNow, keyOf, optionsFor } from '../src/app/intake/decisions.mjs';
const { catalog, begins } = await server.ssrLoadModule('/src/app/intake/lines.js'),
  { answeredOpen, fromPaper } = await server.ssrLoadModule('/src/app/screens/Detail.jsx');
test.after(done);

const PAPERS = JSON.parse(fs.readFileSync('tests/fixtures/outcomes.json', 'utf8')).papers,
  open = async name => {
    const { extraction, printed } = structuredClone(PAPERS[name]);
    return (await start(extraction, printed)).job;
  },
  I2 = 'charge_list:2',
  WAS = '02/03/2026',
  REFS = { [C]: ONE, [D]: ONE, [CP]: ONE_CP, [I]: ONE_CP, [I2]: ONE_CP },
  a = (group, page, number, more = {}) => [
    group,
    page,
    number,
    '2701',
    /docket/.test(group) ? 'A1' : '(a)(1)',
    'M2',
    more,
  ],
  h = (group, page, number, more = {}) => [
    group,
    page,
    number,
    '2709',
    /docket/.test(group) ? 'A1' : '(a)(1)',
    'S',
    { description: 'Harassment', ...more },
  ],
  made = async (rows, { refs = REFS, notes = {} } = {}) => {
    const p = paper(rows, refs, notes);
    p[0].flags = [];
    return (await start(...p)).job;
  },
  offered = job => job.s.review.entries.filter(e => !job.s.review.same[e.id] && e.status !== 'excluded').map(e => e.id),
  last = async job => {
    for (const e of job.s.review.entries) if (e.status === 'pending') job.check(e.id);
    for (let i = 0; i < 9 && job.nextOpen(); i++) {
      job.goto(job.nextOpen());
      job.areas();
      job.finish(true);
    }
    await job.verify();
    assert.equal(job.s.phase, 'match', job.s.error);
    return job;
  },
  rowsOf = job => job.s.mapped.projection.charges,
  answer = (job, only = () => null) => {
    for (const r of rowsOf(job)) {
      const counts = only(r.id);
      job.choose(keyOf(r), {
        choice: String(optionsFor(r, catalog(), begins)[0].id),
        date: '2026-02-03',
        ok: true,
        ...(job.contrary(r.id) && {
          open: true,
          to: job.boundOf(r),
          on: dayNow(),
          ...(counts && { only: counts }),
        }),
      });
    }
    return job;
  },
  /* As the last button hands it over (Intake.jsx). */
  batchOf = job =>
    buildBatch({
      projection: job.s.mapped.projection,
      review: job.s.mapped.review,
      digest: job.s.reading.sha256,
      choices: job.s.choices,
      identity: true,
      counsel: true,
      catalog: catalog(),
      begins,
      ends: Object.fromEntries(rowsOf(job).map(r => [r.id, job.contrary(r.id)])),
      opened: Object.fromEntries(rowsOf(job).map(r => [r.id, job.openedBy(r.id)])),
      origins: Object.fromEntries(Object.entries(job.s.review.instead).map(([read, made]) => [made, read])),
      ...job.handed(),
      numbered: rowsOf(job)
        .map(r => r.id)
        .filter(job.numbered),
    });

test('an outcome of two lines is asked in full as long as nobody writes over it, and what is written over it is compared with all of it', async () => {
  const NOLLE = 'The page says how this charge ended: “Nolle Prossed.” Skip it, or add it as an open charge.';
  for (const [name, id] of [
    ['district court, words in two lines', 'p1-r1'],
    ['wrapped, common pleas', 'p1-r3'],
  ]) {
    /* The field holds only “Nolle”, as it was read. That is no word of the person. */
    const job = await open(name);
    assert.equal(job.issueOf(id).text, NOLLE, name);
    assert.ok(!job.issueOf(id).misread, name);
    /* Its words in other letters are not another outcome either. */
    job.change(id, 'disposition', 'nolle prossed');
    assert.equal(job.issueOf(id).text, NOLLE, name);
    job.change(id, 'disposition', 'Pending');
    assert.equal(job.issueOf(id).text, 'This page was read as “Nolle Prossed.” You wrote “Pending.”', name);
    /* One tap for each of the two answers. */
    const other = await open(name);
    other.change(id, 'disposition', 'Pending');
    other.misread(id);
    assert.equal(other.issueOf(id), null, name);
    assert.equal(other.misreadOf(id), 'Nolle Prossed', name);
    job.asOpen(id);
    assert.equal(job.issueOf(id), null, name);
    const { disposition, description } = job.s.review.entries.find(e => e.id === id).values;
    assert.equal(disposition, null, name);
    assert.doesNotMatch(description, /nolle|pross/i, name);
    assert.equal(job.openedBy(id).outcome, 'Nolle Prossed', name);
  }
});
test('one of two counts ended in words that the app does not know: the notice names the count, and only the open one goes in', async () => {
  const job = await last(
    await made([
      a(C, 1, '1', { counts: 2 }),
      a(CP, 2, '1', { day: WAS, end: 'Pending' }),
      a(CP, 2, '2', { day: WAS, end: 'Remanded' }),
    ]),
  );
  assert.deepEqual(offered(job), ['r1']);
  assert.match(job.endedBy('r1'), /“Remanded” for 1 of these 2 counts \(line 2\)/);
  const batch = batchOf(answer(job, () => [1]));
  assert.deepEqual(
    batch.map(b => [b.source.unit, b.source.contrary]),
    [[1, undefined]],
  );
  assert.deepEqual(
    batchOf(answer(job)).map(b => (b.source.contrary || []).map(c => c.words)),
    [[], ['Remanded']],
    'both are still open',
  );
});
test('a sentence that names one count of a range is about that count, whichever paper has the line', async () => {
  for (const [rows, at] of [
    [[a(I, 1, '1-2', { counts: 2 }), h(I2, 2, '3')], 'r1'],
    [[a(I, 1, '1-2', { counts: 2 }), a(I2, 2, '1-2', { counts: 2 }), h(I2, 2, '3')], 'r1'],
    /* The later paper has a line of its own for each count. */
    [[a(C, 1, '1-2', { counts: 2 }), h(C, 1, '3'), a(I, 2, '1'), a(I, 2, '2'), h(I, 2, '3')], 'r1'],
  ]) {
    const job = await last(await made(rows, { notes: { 2: 'Count 2 is withdrawn.' } })),
      { by } = job.contrary(at);
    assert.deepEqual(
      by.map(o => [o.units, o.spoken]),
      [[[2], true]],
    );
    const only = batchOf(answer(job, id => id === at && [1])).filter(b => b.source.row === at);
    assert.deepEqual(
      only.map(b => [b.source.unit, b.source.contrary]),
      [[1, undefined]],
    );
    const both = batchOf(answer(job)).filter(b => b.source.row === at);
    assert.deepEqual(
      both.map(b => b.source.contrary?.length || 0),
      [0, 1],
    );
    assert.match(flat(answeredOpen(both[1].source)), /page 2: “Count 2 is withdrawn\.”/);
  }
  /* Both named: the sentence is about the whole charge. */
  const all = await made([a(I, 1, '1-2', { counts: 2 }), h(I2, 2, '3')], {
    notes: { 2: 'Counts 1 and 2 are withdrawn.' },
  });
  assert.deepEqual(
    all.contrary('r1').by.map(o => o.units),
    [undefined],
  );
});
test('charges of two cases that stay together keep how each of them ended, and none of them the number of the other case', async () => {
  const job = await last(
      await made([a(C, 1, '1'), a(D, 2, '1', { day: WAS, disposition: 'Withdrawn' }), h('complaint:2', 3, '4')], {
        refs: { ...REFS, 'complaint:2': TWO },
      }),
    ),
    put = () => batchOf(answer(job));
  assert.deepEqual(offered(job), ['r1', 'r3']);
  assert.throws(put, /two cases/);
  job.keepTogether(true);
  const [one, two] = put().map(b => b.source);
  assert.deepEqual([one.number, one.apart, two.number, two.apart], ['1', undefined, '4', true]);
  assert.deepEqual(
    one.contrary.map(c => [c.page, c.words]),
    [[2, 'Withdrawn']],
  );
  assert.equal(two.contrary, undefined);
  assert.equal(one.cases.answer, 'kept together');
  assert.deepEqual(
    one.also.map(o => o.page),
    [2],
  );
  assert.match(flat(fromPaper(one)), /also on page 2/);
});
test('with every charge of the first paper skipped the next one gives the numbers, and a count of a third paper gets none', async () => {
  const papers = [a(I, 1, '1'), h(I, 1, '2'), a(I2, 2, '3')],
    note = { notes: { 2: 'New count 3 replaces count 1.' } },
    first = await last(await made(papers, note));
  assert.equal(first.numbered('r3'), true, 'the first paper still gives the numbers');
  const job = await made(papers, note);
  job.skip('r2');
  await last(job);
  assert.equal(job.numbered('r3'), false);
  assert.deepEqual(
    batchOf(answer(job)).map(b => [b.source.number, b.source.apart]),
    [['3', undefined]],
  );
});
test('a charge with every one of these questions is left out with one tap, in the check and in the last step', async () => {
  const papers = [
      a(C, 1, '1-2', { counts: 2, below: 'Charge withdrawn.' }),
      a(D, 2, '1', { day: WAS, disposition: 'Remanded' }),
      h(I, 3, '3'),
    ],
    note = { refs: { ...REFS, [I]: ONE }, notes: { 3: 'Count 2 of the complaint is withdrawn.' } },
    early = await made(papers, note);
  assert.deepEqual(offered(early), ['r1', 'r3']);
  assert.deepEqual(
    early.contrary('r1').by.map(o => [o.outcome, o.units]),
    [
      ['Remanded', [1]],
      ['Count 2 of the complaint is withdrawn', [2]],
    ],
  );
  assert.ok(early.issueOf('r1').open);
  early.change('r1', 'disposition', 'Pending');
  assert.ok(early.issueOf('r1').misread);
  early.skip('r1');
  await last(early);
  assert.deepEqual(
    rowsOf(early).map(r => r.id),
    ['r3'],
  );
  const late = await made(papers, note);
  late.asOpen('r1');
  await last(late);
  late.skip('r1');
  await last(late);
  assert.deepEqual(
    batchOf(answer(late)).map(b => b.source.row),
    ['r3'],
  );
});
