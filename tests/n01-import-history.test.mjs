/* A charge that a person takes over as an open one although a page of the same file says that it ended. The case keeps which page said so, in its own words, and what the person answered on which day. The answer holds for exactly the lines and the words it was given to.
   Two short made-up papers: a complaint and a docket sheet. No person, no number and no act in them is real. The wanted sentences were typed by hand from the made-up papers. */
import { test, assert, server, M, done, flat, charge, caseOf } from './review/kit.mjs';
import { reader } from '../tools/words.mjs';
import { C, CP, ONE, ONE_CP, paper, start } from './papers-kit.mjs';
import { buildBatch, dayNow, keyOf, optionsFor, readyRow } from '../src/app/intake/decisions.mjs';
import { outcomeWords } from '../src/app/intake/printed.mjs';
const S = await server.ssrLoadModule('/src/app/store.js'),
  Saved = await server.ssrLoadModule('/src/app/saved.js'),
  { mergeCase, same } = await server.ssrLoadModule('/src/app/merge.js'),
  { catalog, begins } = await server.ssrLoadModule('/src/app/intake/lines.js'),
  { answeredOpen } = await server.ssrLoadModule('/src/app/screens/Detail.jsx');
const read = await reader(server),
  EMPTY = structuredClone(S.state.current);
test.after(done);

const D = 'mdj_docket:1',
  REFS = { [C]: ONE, [CP]: ONE_CP, [D]: ONE },
  WAS = '02/03/2026',
  a = (group, page, number, more = {}) => [
    group,
    page,
    number,
    '2701',
    /docket/.test(group) ? 'A1' : '(a)(1)',
    'M2',
    more,
  ],
  /* The import up to its last step. early: what a person does before the check of the pages. */
  last = async (rows, early = () => {}) => {
    const { job } = await start(...paper(rows, REFS));
    early(job);
    for (const e of job.s.review.entries) if (e.status === 'pending') job.check(e.id);
    job.finish(true);
    await job.verify();
    assert.equal(job.s.phase, 'match', job.s.error);
    return job;
  },
  rowsOf = job => job.s.mapped.projection.charges,
  /* The line and the day, and “It is still open” where a page asks for it. */
  answer = (job, on = dayNow()) => {
    for (const r of rowsOf(job))
      job.choose(keyOf(r), {
        choice: String(optionsFor(r, catalog(), begins)[0].id),
        date: '2026-02-03',
        ok: true,
        ...(job.contrary(r.id) && { open: true, to: job.boundOf(r), on }),
      });
    return job;
  },
  /* As the last button hands it over (Intake.jsx). */
  input = (job, more = {}) => ({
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
    ...more,
  }),
  both = () => last([a(C, 1, '1'), a(CP, 3, '1', { day: WAS, end: 'Withdrawn' }), a(C, 2, '2')]),
  /* One count of the complaint against one line of the docket sheet on page 2. */
  one = (end = 'Withdrawn') => last([a(C, 1, '1'), a(CP, 2, '1', { day: WAS, end })]),
  /* The case that a batch arrives in. */
  arrive = batch => {
    Object.assign(S.state, { ready: true, current: { ...structuredClone(EMPTY), id: 'case-' + Math.random() } });
    S.addReviewed(S.intakeTarget(), batch);
    return S.state.current;
  },
  TRACE = { group: CP, page: 2, row: 'r2', words: 'Withdrawn', answer: 'open', on: '2026-12-30' },
  SAYS = 'Docket sheet, page 2: “Withdrawn.” You answered on December 30, 2026, that this charge is still open.';

/* ---- the page of the charge, and no other ---- */
/* This one comes first: once the store has saved something, Case says where it is kept. */
test('the page of the charge says it in one line, and no report, summary or court page has a word of it', async () => {
  const id = optionsFor(
      { title: '18', section: '2701', subsection: '(a)(1)', grade: 'M2', description: 'x' },
      catalog(),
    )[0].id,
    source = {
      reader: '1.8.1',
      sha256: 'a'.repeat(64),
      group: C,
      page: 1,
      row: 'r1',
      number: '1',
      unit: 1,
      quantity: 1,
    },
    of = source181 =>
      caseOf([charge(id, { offenseDate: '2026-02-03' }, { source181, uid: 'k1' })], {
        offer: [charge(id, { offenseDate: '2026-02-03' }, { source181, uid: 'k2' })],
      }),
    [without, with_] = [await read.surfaces(of(source)), await read.surfaces(of({ ...source, contrary: [TRACE] }))],
    says = Object.keys(with_).filter(k => flat([...with_[k].seen, ...with_[k].said].join(' ')).includes(SAYS)),
    differ = Object.keys(with_).filter(k => JSON.stringify(with_[k]) !== JSON.stringify(without[k]));
  assert.deepEqual(says, ['Charge detail 1, as charged', 'Charge detail 1, offer']);
  assert.deepEqual(differ, says, 'every other page is the same, word for word');
  assert.deepEqual(Object.keys(with_), Object.keys(without));
  for (const k of ['Client report', 'Short report', 'Full report', 'Court view'])
    assert.ok(
      Object.keys(with_).some(n => n.startsWith(k)),
      k,
    );
});

/* ---- what the case keeps ---- */
test('a charge taken over as an open one keeps which page called it ended, the words, the answer and the day', async () => {
  const job = answer(await one(), '2026-12-30'),
    batch = buildBatch(input(job));
  assert.equal(batch.length, 1);
  assert.deepEqual([batch[0].source.page, batch[0].source.row], [1, 'r1'], 'its own place as before');
  assert.deepEqual(batch[0].source.contrary, [TRACE]);
  /* Through the store and back. */
  const c = arrive(batch),
    back = Saved.unpack(JSON.parse(JSON.stringify(Saved.pack(c))), structuredClone(EMPTY));
  for (const x of [c, back]) assert.deepEqual(x.charges[0].source181.contrary, [TRACE]);
  assert.equal(answeredOpen(back.charges[0].source181), SAYS);
});
test('a charge that no page calls ended keeps nothing of the kind, and neither does one that goes on to trial', async () => {
  for (const end of ['Held for Court', '']) {
    const job = answer(await one(end)),
      [x] = buildBatch(input(job));
    assert.equal(job.contrary('r1'), null);
    assert.ok(!('contrary' in x.source), end);
  }
});
test('each charge keeps what was said about it, and each count of a charge the same', async () => {
  const job = answer(
      await last([
        a(C, 1, '1', { counts: 2 }),
        [C, 1, '2', '2709', '(a)(1)', 'M3', { description: 'Harassment' }],
        a(CP, 2, '1', { day: WAS, end: 'Withdrawn' }),
        [D, 3, '2', '2709', 'A1', 'M3', { description: 'Harassment', day: WAS, end: 'Dismissed' }],
      ]),
      '2026-12-30',
    ),
    of = Object.groupBy(buildBatch(input(job)), b => b.source.row);
  assert.equal(of.r1.length, 2);
  for (const b of of.r1) assert.deepEqual(b.source.contrary, [{ ...TRACE, row: 'r3' }]);
  assert.deepEqual(of.r2[0].source.contrary, [{ ...TRACE, group: D, page: 3, row: 'r4', words: 'Dismissed' }]);
});
test('a line that can be one of two charges is kept as that', async () => {
  const job = answer(
      await last([a(C, 1, '1'), a(C, 1, '2'), a(CP, 2, null, { day: WAS, end: 'Withdrawn' })]),
      '2026-12-30',
    ),
    batch = buildBatch(input(job));
  assert.equal(batch.length, 2);
  for (const b of batch) assert.deepEqual(b.source.contrary, [{ ...TRACE, row: 'r3', either: true }]);
  assert.equal(
    answeredOpen(batch[0].source),
    'Docket sheet, page 2, for this charge or one like it: “Withdrawn.” You answered on December 30, 2026, that this charge is still open.',
  );
});
test('the outcome on the page of the charge itself is kept too, in its column and on the line below', async () => {
  for (const [rows, group, words] of [
    [[a(CP, 1, '1', { day: WAS, end: 'Withdrawn' })], CP, 'Withdrawn'],
    [[a(C, 1, '1', { below: 'Disposition: Transferred' })], C, 'Transferred'],
  ]) {
    const job = answer(await last(rows, j => j.asOpen('r1'))),
      [x] = buildBatch(input(job));
    assert.deepEqual(x.source.contrary, [{ group, page: 1, row: 'r1', words, answer: 'open', on: dayNow() }]);
    /* Without an answer the page is what it was: the charge does not go in. */
    const { job: left } = await start(...paper(rows, REFS));
    left.check('r1');
    left.finish(true);
    await left.verify();
    assert.notEqual(left.s.phase, 'match');
  }
});
test('of the printed words only the outcome is kept, never a name beside it', () => {
  for (const [printed, kept] of [
    ['Withdrawn', 'Withdrawn'],
    ['WITHDRAWN', 'WITHDRAWN'],
    ['Withdrawn by the Commonwealth', 'Withdrawn by the Commonwealth'],
    ['Withdrawn by ADA Jane Roe', 'Withdrawn'],
    ['Dismissed - Lack of Evidence', 'Dismissed - Lack of Evidence'],
    ['Dismissed (J. Roe, MDJ)', 'Dismissed'],
    ['Guilty Plea - Negotiated', 'Guilty Plea - Negotiated'],
    ['Nolle Prossed Roe', 'Nolle Prossed'],
    ['Moved to Non-Traffic', 'Moved to Non-Traffic'],
    ['Replaced', 'Replaced'],
    ['Roe asked for this', ''],
    ['', ''],
  ])
    assert.equal(outcomeWords(printed), kept, printed);
  const on = { ...TRACE, words: '' };
  assert.match(answeredOpen({ contrary: [on] }), /^Docket sheet, page 2: another outcome\. You answered/);
});

/* ---- what the answer holds for ---- */
test('the answer holds for exactly the lines and the words it was given to, and the last guard refuses any other', async () => {
  const job = answer(await one()),
    row = rowsOf(job)[0],
    k = keyOf(row),
    pick = job.s.choices[k],
    options = optionsFor(row, catalog(), begins),
    AGAIN = /has changed since you answered/,
    with_ = more => input(job, { choices: { [k]: { ...pick, ...more } } });
  assert.equal(buildBatch(input(job)).length, 1, 'as it was answered');
  /* No answer, one without what it was given to, one given to the words alone, one from an earlier text, and one without a day. */
  assert.throws(() => buildBatch(with_({ open: false })), /Another page says how a charge ended/);
  for (const more of [
    { to: undefined },
    { to: job.endedBy('r1') },
    { to: pick.to.replaceAll('Withdrawn', 'Dismissed') },
    { on: undefined },
    { on: '2999-01-01' },
  ])
    assert.throws(() => buildBatch(with_(more)), AGAIN, JSON.stringify(more));
  /* The same words on another line, on another page and in another file. */
  const { r1: now } = input(job).ends;
  for (const more of [{ row: 'r9' }, { page: 1 }, { group: D }, { outcome: 'Dismissed' }, { either: true }])
    assert.throws(
      () => buildBatch(input(job, { ends: { r1: { ...now, by: [{ ...now.by[0], ...more }] } } })),
      AGAIN,
      JSON.stringify(more),
    );
  const other = structuredClone({ ...input(job), catalog: null, begins: null });
  other.digest = 'b'.repeat(64);
  for (const x of [other.projection, other.review, other.review.extraction]) x.source_sha256 = other.digest;
  assert.throws(() => buildBatch({ ...other, catalog: catalog(), begins }), AGAIN, 'another file');
  /* The charge itself says something else than when it was answered for. */
  const changed = structuredClone(input(job).projection);
  changed.charges[0].number = '4';
  assert.throws(() => buildBatch(input(job, { projection: changed })), AGAIN, 'another number');
  /* Nothing says so any more. Then there is nothing that the answer was given to. */
  assert.throws(() => buildBatch(input(job, { ends: {} })), AGAIN);
  /* The button of the last step waits for the same. */
  assert.equal(readyRow(row, pick, options, job.boundOf(row)), true);
  assert.equal(readyRow(row, { ...pick, to: job.endedBy('r1') }, options, job.boundOf(row)), false);
  assert.equal(readyRow(row, { ...pick, open: undefined }, options, job.boundOf(row)), false);
});
test('the last step asks again when another line says the very same words', async () => {
  const job = await last([
    a(C, 1, '1'),
    a(CP, 2, null, { day: WAS, end: 'Withdrawn' }),
    a(CP, 2, null, { day: WAS, end: 'Withdrawn' }),
  ]);
  /* Two lines for one count: both are among what was answered. */
  answer(job);
  const k = keyOf(rowsOf(job)[0]),
    said = job.endedBy('r1');
  assert.deepEqual(
    job.contrary('r1').by.map(l => l.row),
    ['r2', 'r3'],
  );
  assert.equal(job.s.choices[k].open, true);
  job.back();
  job.split('r3');
  job.skip('r3');
  job.finish(true);
  await job.verify();
  assert.equal(job.s.phase, 'match', job.s.error);
  assert.equal(job.endedBy('r1'), said, 'the sentence on the screen is the same');
  assert.deepEqual([job.s.choices[k].open, job.s.choices[k].ok], [false, false]);
  assert.throws(() => buildBatch(input(job)), /Another page says how a charge ended/);
});

/* ---- a source that is missing or cannot be read ---- */
test('no answer takes the place of a line that was not read, of a page that cannot be read or of an outcome on the row', async () => {
  const job = answer(await one()),
    row = rowsOf(job)[0],
    k = keyOf(row),
    forced = (more, change = () => {}) => {
      const x = structuredClone({ ...input(job), catalog: null, begins: null });
      change(x);
      const to = JSON.stringify([
        x.digest,
        keyOf(x.projection.charges[0]),
        JSON.parse(job.boundOf(row))[2],
        more?.r1 ?? x.ends.r1,
      ]);
      return () =>
        buildBatch({
          ...x,
          catalog: catalog(),
          begins,
          ends: more || x.ends,
          choices: { [k]: { ...job.s.choices[k], open: true, to } },
        });
    },
    now = job.contrary('r1');
  assert.doesNotThrow(forced(), 'the control');
  /* A contrary line that stands on no page of the reading, one without words, and words without any line. */
  for (const by of [[{ ...now.by[0], row: 'r7' }], [{ ...now.by[0], outcome: '' }], [], undefined])
    assert.throws(forced({ r1: { said: now.said, by } }), /was not read\. Nothing was added/, JSON.stringify(by));
  assert.throws(forced({ r1: now.said }), /was not read/, 'the sentence alone');
  /* The document as a whole. */
  assert.throws(
    forced(null, x => (x.review.extraction.status = 'unreadable')),
    /Nothing could be read on these pages/,
  );
  /* The row without its page, without its quantity, and with an outcome of its own. “Still open” is about another paper and helps none of them. */
  assert.throws(
    forced(null, x => (x.projection.pages[0].row_ids = [])),
    /do not reconcile/,
  );
  assert.throws(
    forced(null, x => (x.projection.charges[0].counts = null)),
    /quantity of a charge is not known/,
  );
  assert.throws(
    forced(null, x => (x.projection.charges[0].disposition = 'Withdrawn')),
    /says how this charge ended/,
  );
});

/* ---- saved cases ---- */
test('a case saved before this opens as it was, and its charge says nothing more', async () => {
  const batch = buildBatch(input(answer(await one()))),
    { contrary, ...source } = batch[0].source,
    old = JSON.parse(JSON.stringify(Saved.pack(arrive([{ ...batch[0], source }])))),
    back = Saved.unpack(structuredClone(old), structuredClone(EMPTY));
  assert.ok(contrary);
  assert.deepEqual(back.charges[0].source181, source);
  assert.ok(same(JSON.parse(JSON.stringify(Saved.pack(back))), old));
  const page = read.screen(
    'Detail',
    back,
    { tab: 'case', open: { uid: back.charges[0].uid } },
    { onBack() {}, backLabel: 'Case' },
  );
  assert.match(flat(page.seen.join(' ')), /Added from page 1 of a scanned complaint/);
  assert.doesNotMatch(flat(page.seen.join(' ')), /You answered on/);
});
test('the trace stays through two copies of a case, an Undo, a removal and the offer', async () => {
  const c = arrive(buildBatch(input(answer(await one(), '2026-12-30')))),
    { uid } = c.charges[0],
    trace = x => x.source181.contrary,
    base = Saved.pack(c),
    here = structuredClone(base),
    there = structuredClone(base);
  here.charges[0].count = '7';
  there.charges[0].facts = { ...there.charges[0].facts, injury: 'x' };
  there.label = 'DEMO ONLY';
  for (const [m, t] of [
    [here, there],
    [there, here],
  ]) {
    const { value, open } = mergeCase(base, m, t, 'me');
    assert.equal(open, 0);
    assert.equal(value.charges[0].count, '7');
    assert.deepEqual(trace(value.charges[0]), [TRACE]);
  }
  /* Taken out here and changed there: both versions wait for a choice, and the one with the charge has it all. */
  const { value } = mergeCase(base, { ...structuredClone(base), charges: [] }, here, 'me');
  assert.deepEqual(trace(value.charges[0]), [TRACE]);
  /* Removed and brought back with Undo. */
  let undo;
  S.removeCharge(uid, { say: (_, back) => (undo = back) });
  assert.equal(S.state.current.charges.length, 0);
  undo();
  assert.deepEqual(trace(S.state.current.charges[0]), [TRACE]);
  /* An answer on the page of the charge and its Undo. */
  S.answerFacts(uid, { offenseDate: '2026-02-04' })();
  assert.deepEqual(trace(S.state.current.charges[0]), [TRACE]);
  /* The offer begins as a copy, and it is there after the offer was removed as well. */
  S.setSide('offer');
  assert.notEqual(S.state.current.offer[0].uid, uid);
  assert.deepEqual(trace(S.state.current.offer[0]), [TRACE]);
  S.dropOffer();
  assert.deepEqual(trace(S.state.current.charges[0]), [TRACE]);
  assert.equal(M.caseView(S.state.current).views.length, 1);
});
