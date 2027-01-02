/* Which case the papers of one PDF are of, and what the last step writes. The panel names the case of the charges that are left. Charges of two cases go into one case only when a person says so. A number of the court that differs beside one that agrees is asked about once. The case keeps where else a charge stands and which page gave the day.
   The papers are short and made up. No person, no number and no act in them is real. The wanted sentences were typed by hand from the made-up papers. */
import { test, assert, server, done, flat } from './review/kit.mjs';
import { reader } from '../tools/words.mjs';
import { h, render } from 'preact';
import { C, CP, I, N, linksOf, paper, read as fixture, start } from './papers-kit.mjs';
import { buildBatch, dayNow, keyOf, optionsFor, sourceDate } from '../src/app/intake/decisions.mjs';
import { papersOf } from '../src/app/intake/papers.mjs';
import { isDone } from '../src/app/intake/review.mjs';
const S = await server.ssrLoadModule('/src/app/store.js'),
  Saved = await server.ssrLoadModule('/src/app/saved.js'),
  { mergeCase, same } = await server.ssrLoadModule('/src/app/merge.js'),
  { catalog, begins } = await server.ssrLoadModule('/src/app/intake/lines.js'),
  { Match } = await server.ssrLoadModule('/src/app/intake/Match.jsx'),
  { Check } = await server.ssrLoadModule('/src/app/intake/Check.jsx'),
  { fromPaper, keptTogether } = await server.ssrLoadModule('/src/app/screens/Detail.jsx');
/* It brings the small page that the screens are drawn on. */
const read = await reader(server),
  EMPTY = structuredClone(S.state.current);
test.after(done);

const M = 'mdj_docket:1',
  I2 = 'charge_list:2',
  CP2 = 'cp_docket:2',
  MJ = 'MJ-12345-CR-0000071-2026',
  COURT = 'CP-12-CR-0000071-2026',
  NEXT = 'CP-12-CR-0000090-2026',
  A = 'T 123456-1',
  B = 'T 765432-1',
  refs = (docket, otn, incident) => ({
    docket: [docket].flat(),
    ...(otn && { otn: [otn] }),
    ...(incident && { incident: [incident] }),
  }),
  a = (group, page, number, more = {}) => [
    group,
    page,
    number,
    ...(more.reap ? ['2705', ''] : ['2701', /docket/.test(group) ? 'A1' : '(a)(1)']),
    'M2',
    { ...more, ...(more.reap && { description: 'Recklessly Endangering Another Person' }) },
  ],
  begin = async (rows, numbers) => {
    const [x, printed] = paper(rows, numbers);
    return (await start({ ...x, flags: [] }, printed)).job;
  },
  /* On to the last step. early: what a person does before the check of the pages. A charge that a page says has ended is added as an open one. */
  last = async (job, early = () => {}) => {
    early(job);
    for (let i = 0; i < 40 && !isDone(job.s.review, job.s.reading.extraction); i++) {
      const e = job.s.review.entries.find(y => y.status === 'pending');
      if (e && job.issueOf(e.id)?.open) job.asOpen(e.id);
      if (e) job.check(e.id);
      else {
        /* A page with a question is finished by itself, once it was seen. */
        job.goto(job.nextOpen());
        job.areas();
        job.finish();
      }
    }
    await job.verify();
    assert.equal(job.s.phase, 'match', job.s.error);
    return job;
  },
  rowsOf = job => job.s.mapped.projection.charges,
  pick = (job, day = '2026-02-03') => {
    for (const r of rowsOf(job))
      job.choose(keyOf(r), {
        choice: String(optionsFor(r, catalog(), begins)[0].id),
        date: sourceDate(r.offense_date) || day,
        ok: true,
        ...(job.contrary(r.id) && { open: true, to: job.boundOf(r), on: dayNow() }),
      });
    job.be({ person: true });
    job.be({ counsel: true });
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
    origins: Object.fromEntries(Object.entries(job.s.review.instead).map(([was, made]) => [made, was])),
    ...job.handed?.(),
    ...more,
  }),
  build = (job, more) => buildBatch(input(job, more)),
  open = (charges = []) =>
    Object.assign(S.state, {
      ready: true,
      cases: [],
      loose: [],
      current: { ...structuredClone(EMPTY), id: 'case-' + Math.random(), charges },
    }).current,
  arrive = batch => {
    open();
    S.addReviewed(S.intakeTarget(), batch);
    return S.state.current;
  },
  /* A step of the import as it is drawn. */
  draw = (view, props) => {
    const root = document.createElement('div'),
      all = [],
      walk = n => {
        if (n.nodeType === 1) all.push(n);
        n.childNodes.forEach(walk);
      },
      words = n => (n.nodeType === 3 ? n.data : n.childNodes.map(words).join('')),
      of = f => all.filter(f).map(n => flat(words(n))),
      kind = n => ' ' + (n.attrs.class || '') + ' ';
    render(h(view, props), root);
    walk(root);
    const buttons = all.filter(n => n.localName === 'button');
    return {
      text: flat(words(root)),
      stops: of(n => kind(n).includes(' stop ')),
      notes: of(n => kind(n).includes(' notice ') && !kind(n).includes(' stop ')),
      lines: of(n => n.localName === 'p'),
      buttons: buttons.map(n => flat(words(n))),
      shut: buttons.filter(n => n.disabled || n.attrs.disabled !== undefined).map(n => flat(words(n))),
      tap: name => {
        const b = buttons.find(n => flat(words(n)) === name);
        assert.ok(b, `no button “${name}”`);
        b.on.click.forEach(f => f.call(b, { type: 'click' }));
      },
    };
  },
  panel = job => {
    open();
    return draw(Match, {
      job,
      target: S.intakeTarget(),
      earlier: '',
      known: S.alreadyIn,
      partly: S.partlyIn,
      onCommit() {},
    });
  },
  check = (job, n) => (job.goto(n), draw(Check, { job })),
  names = p => p.lines.filter(t => /^The pages name/.test(t)),
  OLD = /Skip the charges of the other case/;

/* ---- the case of the charges that are left ---- */
const TWO = { [C]: refs(MJ, A, 'PA26-1111'), [I]: refs(NEXT, B, 'PA26-1111') },
  two = () => begin([a(C, 1, '1'), a(I, 2, '1')], TWO);
test('the last step names the case of the charges that are left, and not that of a paper that was skipped', async () => {
  const later = panel(await last(await two(), j => j.skip('r1')));
  assert.deepEqual(names(later), [`The pages name docket ${NEXT}, OTN ${B}, incident PA26-1111.`]);
  assert.deepEqual(later.stops, []);
  assert.ok(
    later.notes.includes(
      `These charges come from the list of charges on page 2. The complaint on page 1, which you skipped, has the OTN ${A}.`,
    ),
    later.notes.join(' | '),
  );
  assert.match(later.text, /Each keeps the number that the list of charges prints/);
  const first = panel(await last(await two(), j => j.skip('r2')));
  assert.deepEqual(names(first), [`The pages name docket ${MJ}, OTN ${A}, incident PA26-1111.`]);
  assert.deepEqual(first.stops, []);
  assert.doesNotMatch(first.text, /These charges come from/);
  assert.match(first.text, /Each keeps the number that the complaint prints/);
  /* The control: one case on two papers, and the first one was skipped with all that repeats it. */
  const one = panel(
    await last(
      await begin([a(C, 1, '1'), a(I, 2, '1'), a(I, 2, '2', { reap: true })], {
        [C]: refs(MJ, A),
        [I]: refs(COURT, A),
      }),
      j => j.skip('r1'),
    ),
  );
  assert.deepEqual(names(one), [`The pages name docket ${COURT}, OTN ${A}.`]);
  assert.doesNotMatch(one.text, /These charges come from/);
});
test('a charge that is left keeps the number that its own paper prints', async () => {
  const counts = async early => {
    const job = pick(await last(await two(), early));
    return arrive(build(job)).charges.map(x => [x.count, x.source181.apart]);
  };
  assert.deepEqual(await counts(j => j.skip('r1')), [['1', undefined]]);
  assert.deepEqual(await counts(j => j.skip('r2')), [['1', undefined]]);
  /* The number of a second paper is still no number of the case. */
  const job = pick(
    await last(await begin([a(C, 1, '1'), a(I, 2, '4', { reap: true })], { [C]: refs(MJ, A), [I]: refs(COURT, A) })),
  );
  assert.deepEqual(
    arrive(build(job)).charges.map(x => x.count),
    ['1', ''],
  );
});

/* ---- charges of two cases ---- */
const REFUSED = `These charges are of two cases. The complaint on page 1 has the OTN ${A}, and the list of charges on page 2 has ${B}. Skip those of one case, keep them together in this case, or go back to page 2 and say that it is the same case.`,
  KEEP = 'Keep them together in this case';
test('charges of two cases do not go into one case unless a person says so', async () => {
  for (const word of ['', 'other']) {
    const job = pick(await last(await two(), j => word && j.sayCase(I, word))),
      p = panel(job);
    assert.equal(rowsOf(job).length, 2);
    assert.ok(p.stops[0]?.startsWith(REFUSED), p.stops.join(' | '));
    assert.equal(p.stops.length, 1);
    assert.doesNotMatch(p.text, OLD);
    assert.ok(p.shut.includes('Add 2 counts to the case'));
    assert.throws(() => build(job), { message: REFUSED });
  }
  /* The ways out: skip one, or say that it is the same case. */
  assert.equal(build(pick(await last(await two(), j => j.skip('r2')))).length, 1);
  const one = pick(await last(await two(), j => j.sayCase(I, 'same')));
  assert.equal(build(one).length, 1);
  assert.deepEqual(panel(one).stops, []);
  /* Three papers, and only the second and the third are of two cases. */
  const more = pick(
    await last(
      await begin([a(C, 1, '1'), a(I, 2, '1'), a(I2, 3, '2', { reap: true })], { ...TWO, [I2]: refs(COURT, A) }),
      j => j.skip('r1'),
    ),
  );
  assert.throws(
    () => build(more),
    /^Error: These charges are of two cases\. The list of charges on page 2 has the OTN/,
  );
});
test('a charge that was entered by hand on a page without a list counts by the numbers of that page', async () => {
  const x = paper([a(C, 1, '1'), a(C, 2, '2')], { [C]: refs(MJ, A) }),
    [doc] = x,
    second = doc.pages[1];
  /* The second page is another paper, and no charge was found on it. */
  doc.charges = doc.charges.slice(0, 1);
  Object.assign(second, { row_ids: [], group: null, references: refs(NEXT, B) });
  const { job } = await start({ ...doc, flags: [] }, x[1]);
  job.goto(2);
  job.addRow();
  const { row } = job.s;
  job.fill(row, { number: '2', counts: '1', title: '18', section: '2705', grade: 'M2', description: 'x' });
  pick(await last(job));
  assert.throws(() => build(job), /^Error: These charges are of two cases\. The complaint on page 1 has the OTN /);
  /* With the numbers of the first page there is nothing to say. */
  second.references = refs(COURT, A);
  const { job: one } = await start({ ...doc, flags: [] }, x[1]);
  one.goto(2);
  one.addRow();
  one.fill(one.s.row, { number: '2', counts: '1', title: '18', section: '2705', grade: 'M2', description: 'x' });
  assert.equal(build(pick(await last(one))).length, 2);
});
test('a charge that was entered on a page of another case is of that case, also where the reader has one list only or took the number from a picture', async () => {
  const x = paper([a(C, 1, '1')], { [C]: refs(MJ, A) }),
    [doc, printed] = x,
    { row_ids, group, ...blank } = doc.pages[0],
    /* The numbers of the complaint stand on its second sheet too, and the page of another case has no list. */
    numbers = [refs(MJ, A), refs(MJ, A), refs(NEXT, B)];
  doc.page_count = 3;
  doc.pages = numbers.map((references, i) => ({
    ...(i ? { ...blank, row_ids: [], group: null } : doc.pages[0]),
    page: i + 1,
    method: i ? 'pdf_text' : 'form_ocr',
    references,
  }));
  const with_ = async early => {
      const { job } = await start({ ...structuredClone(doc), flags: [] }, [...printed, [], []]);
      job.goto(3);
      job.addRow();
      job.fill(job.s.row, { number: '2', counts: '1', title: '18', section: '2705', grade: 'M2', description: 'x' });
      return pick(await last(job, early));
    },
    both = await with_(),
    here = `The complaint on page 1 has the OTN ${A}, and the paper on page 3 has ${B}.`;
  assert.equal(rowsOf(both)[1].group, C, 'the reader has one list, so the charge joins it');
  assert.throws(() => build(both), {
    message: `These charges are of two cases. ${here} Skip those of one case, or keep them together in this case.`,
  });
  both.keepTogether(true);
  assert.equal(build(pick(both)).length, 2);
  assert.ok(panel(both).lines.includes(`The paper on page 3 names docket ${NEXT}, OTN ${B}.`));
  /* The first charge is skipped: the panel names the case of the one that is left. */
  assert.deepEqual(names(panel(await with_(j => j.skip('r1')))), [`The pages name docket ${NEXT}, OTN ${B}.`]);
  /* A number on a picture that no printed page repeats may have been misread in one or two figures. */
  doc.pages[1].references = {};
  doc.pages[2].references = refs(MJ, 'T 123456-7');
  assert.equal(build(await with_()).length, 2);
  doc.pages[2].references = refs(MJ.replace('0000071', '0000088'), 'T 123456-7');
  assert.equal(build(await with_()).length, 2);
});
test('two complaints that the reader took for one paper: the panel names the one that is left', async () => {
  const [doc, printed] = paper([a(C, 1, '1'), a(C, 2, '1', { reap: true })], {
    [C]: { docket: [MJ, NEXT], otn: [A, B] },
  });
  [refs(MJ, A), refs(NEXT, B)].forEach((r, i) => (doc.pages[i].references = r));
  const { job } = await start({ ...doc, flags: [] }, printed);
  assert.deepEqual(names(panel(await last(job, j => j.skip('r1')))), [`The pages name docket ${NEXT}, OTN ${B}.`]);
});
test('one tap keeps the charges of two cases together, and the case says so', async () => {
  const job = pick(await last(await two())),
    p = panel(job);
  assert.ok(p.buttons.includes(KEEP), p.buttons.join(' | '));
  p.tap(KEEP);
  const q = panel(job);
  assert.deepEqual(q.stops, []);
  assert.ok(q.notes[0].startsWith('You said that these charges stay together in this case.'));
  assert.deepEqual(
    [job.s.sure.person, job.s.sure.counsel],
    [false, false],
    'the ticks above the button are given anew',
  );
  assert.match(q.text, /Every charge here belongs to this one person, and no page or charge is missing/);
  assert.ok(q.lines.includes(`The complaint on page 1 names docket ${MJ}, OTN ${A}, incident PA26-1111.`));
  assert.ok(q.lines.includes(`The list of charges on page 2 names docket ${NEXT}, OTN ${B}, incident PA26-1111.`));
  pick(job);
  assert.ok(!panel(job).shut.includes('Add 2 counts to the case'));
  /* Both lines stay apart, and each keeps the answer with its day. */
  const batch = build(job);
  assert.deepEqual(
    batch.map(b => [b.source.row, b.source.cases]),
    ['r1', 'r2'].map(r => [r, { answer: 'kept together', on: dayNow() }]),
  );
  assert.equal(
    keptTogether({ cases: { answer: 'kept together', on: '2026-12-31' } }),
    'The app asked whether the papers are of two cases. You answered on December 31, 2026, that their charges stay together in this case.',
  );
  /* It can be taken back. */
  panel(job).tap('Take that back');
  assert.throws(() => build(job), { message: REFUSED });
});
test('that answer ends when a page, a charge that is left or an answer about a case changes', async () => {
  const three = () => begin([a(C, 1, '1'), a(C, 1, '2', { reap: true }), a(I, 2, '1')], TWO),
    kept = async () => {
      const job = await last(await three());
      job.keepTogether?.(true);
      return pick(job);
    };
  assert.equal(build(await kept()).length, 3, 'the control');
  const changes = {
    'a charge was skipped': j => j.skipLast('r2'),
    'a charge was changed': async j => (j.change('r2', 'grade', 'M3'), last(j)),
    'an answer about a case': async j => (j.sayCase(I, 'other'), last(j)),
    'the pages were read again': async j => (await j.read(), last(j)),
  };
  for (const [name, change] of Object.entries(changes)) {
    const job = await kept();
    await change(job);
    if (rowsOf(job).every(r => optionsFor(r, catalog(), begins).length)) pick(job);
    assert.equal(job.s.together, null, name);
    assert.ok(panel(job).buttons.includes(KEEP), name);
    assert.throws(() => build(job), /of two cases/, name);
  }
  /* The last lock holds to the same: an answer to something else, or without a day, is none. */
  const job = await kept(),
    { together } = job.handed();
  for (const more of [null, {}, { ...together, on: '' }, { ...together, to: together.to.replace('r1', 'r9') }])
    assert.throws(() => build(job, { together: more }), /of two cases/, JSON.stringify(more));
  assert.throws(() => build(job, { said: { [I]: 'other' } }), /of two cases/);
});

/* ---- one number of the court agrees, and the other one differs ---- */
const ODD = { [I]: refs(COURT, 'X 123456-7'), [CP]: refs(COURT, 'X 123456-9') },
  MIRROR = { [I]: refs('CP-12-CR-0000099-2026', A), [CP]: refs(COURT, A) },
  sheet = numbers => begin([a(I, 1, '1'), a(CP, 2, '1', { day: '02/03/2026' })], numbers);
test('another OTN under one docket number, or another docket number with one OTN, is asked about once, and the charge is offered once', async () => {
  for (const [numbers, said] of [
    [
      ODD,
      `This page has the OTN X 123456-7. The docket sheet on page 2 has X 123456-9. Both have the docket number ${COURT}. Say whether it is the same case.`,
    ],
    [
      MIRROR,
      `This page has the docket number CP-12-CR-0000099-2026. The docket sheet on page 2 has ${COURT}. Both have the OTN ${A}. Say whether it is the same case.`,
    ],
  ]) {
    const job = await sheet(numbers);
    assert.deepEqual(linksOf(job), { r1: 'r2' });
    assert.equal(job.caseOf(2), null);
    const p = check(job, 1);
    assert.ok(p.stops[0]?.startsWith(said), p.stops.join(' | '));
    const [SAME, OTHER] = [
      'It is the same case: list each charge once',
      'It is another case: list its charges on their own',
    ];
    assert.ok(p.buttons.includes(OTHER));
    p.tap(SAME);
    assert.deepEqual(linksOf(job), { r1: 'r2' });
    assert.match(check(job, 1).stops[0], /You said that it is the same case, so each charge is listed once\./);
    check(job, 1).tap(OTHER);
    assert.deepEqual(linksOf(job), {}, 'two cases, so two charges');
  }
});
test('while nobody has said so, two such papers do not go into one case together', async () => {
  for (const numbers of [ODD, MIRROR]) {
    const apart = j => j.split('r1'),
      job = pick(await last(await sheet(numbers), apart));
    assert.equal(rowsOf(job).length, 2);
    assert.throws(() => build(job), /^Error: These charges may be of two cases\. The docket sheet on page 2 has the /);
    assert.equal(panel(job).stops.filter(t => /two cases|another case/.test(t)).length, 1);
    /* The same case: both go in. The other one: they are of two, and that is said. */
    const settled = pick(await last(await sheet(numbers), j => (apart(j), j.sayCase(I, 'same'))));
    assert.equal(build(settled).length, 2);
    const parted = pick(await last(await sheet(numbers), j => j.sayCase(I, 'other')));
    assert.throws(() => build(parted), /^Error: These charges are of two cases\./);
    /* As it comes, the charge goes in once, and the question stands in the last step. */
    const once = pick(await last(await sheet(numbers)));
    assert.equal(build(once).length, 1);
    assert.match(
      panel(once).stops.join(' '),
      /The list of charges on page 1 has the .+ If it is of another case, go back to page 1/,
    );
  }
  /* Only the first page is left: the panel has its number. */
  const alone = panel(await last(await sheet(ODD), j => (j.split('r1'), j.skip('r2'))));
  assert.deepEqual(names(alone), [`The pages name docket ${COURT}, OTN X 123456-7.`]);
});
test('two courts give one case two docket numbers, and that is not asked about', async () => {
  for (const [name, numbers] of Object.entries({
    'the district judge and the county court': { [C]: refs(MJ, A), [CP]: refs(COURT, A) },
    'another county': { [C]: refs(COURT, A), [CP]: refs('CP-00-CR-0000071-2026', A) },
    'both numbers on the later sheet': { [C]: refs(MJ, A), [CP]: refs([COURT, MJ], A) },
    'no OTN on one of them': { [C]: refs(COURT), [CP]: refs(COURT, A) },
  })) {
    const job = await begin([a(C, 1, '1'), a(CP, 2, '1', { day: '02/03/2026' })], numbers);
    assert.deepEqual(linksOf(job), { r2: 'r1' }, name);
    assert.deepEqual([job.caseOf(1), job.caseOf(2)], [null, null], name);
    assert.equal(build(pick(await last(job, j => j.split('r2')))).length, 2, name);
  }
});
test('a number that differs is asked about once, whatever number of papers have it', async () => {
  const job = await begin([a(I, 1, '1'), a(CP, 2, '1', { day: '02/03/2026' }), a(I2, 3, '1'), a(N, 4, null)], {
    [I]: ODD[I],
    [CP]: ODD[CP],
    [I2]: ODD[I],
    [N]: ODD[I],
  });
  assert.deepEqual(
    [1, 2, 3, 4].map(n => !!job.caseOf(n)),
    [1, 2, 3, 4].map(n => n === papersOf(job.s.reading.extraction)[1].pages[0]),
  );
  assert.equal(Object.keys(linksOf(job)).length, 3, 'one charge');
});

test('one misprinted number is one question: once it is answered, no later page asks about it, and nothing waits', async () => {
  const INF = 'information:1',
    CASE = { [C]: refs(MJ, A), [INF]: refs(COURT, 'T 123456-9'), [CP]: refs(COURT, A) },
    rows = [a(C, 1, '1'), a(INF, 2, '1'), a(CP, 3, '1', { day: '02/03/2026' })],
    asked = job => job.s.reading.extraction.pages.map(p => p.page).filter(n => (o => o && !o.said)(job.caseOf(n)));
  /* The docket sheet has the docket number of the information and the OTN of the complaint. */
  const job = await begin(rows, CASE);
  assert.deepEqual(asked(job), [2, 3]);
  job.sayCase(INF, 'same');
  assert.deepEqual(asked(job), []);
  assert.equal(build(pick(await last(job))).length, 1);
  /* The other answer: then the docket sheet does have the numbers of two cases. */
  const other = await begin(rows, CASE);
  other.sayCase(INF, 'other');
  assert.deepEqual(asked(other), [3]);
  /* Where one more sheet has both numbers, only the page with the misprint asks. */
  const more = () => begin([...rows, a(CP2, 4, '1', { day: '02/03/2026' })], { ...CASE, [CP2]: refs([COURT, MJ], A) });
  assert.deepEqual(asked(await more()), [2]);
  /* The two papers that differ are kept, and nobody has answered: refused, with the way to that page. */
  const kept = async word => {
    const job = await more();
    if (word) job.sayCase(INF, word);
    for (const id of ['r2', 'r3', 'r4']) job.split(id);
    for (const id of ['r1', 'r4']) job.skip(id);
    return pick(await last(job));
  };
  const open_ = await kept('');
  assert.throws(() => build(open_), /^Error: These charges may be of two cases\. .+ go back to page 2 and say/);
  assert.equal(build(await kept('same')).length, 2);
});
test('the question compares a page with the first case only, because “the same case” means that one', async () => {
  const numbers = (...l) => ({ docket: [COURT], otn: l }),
    asked = (job, n) => (o => o && [o.what, o.here, o.there])(job.caseOf(n));
  /* A list for both cases: the information is asked about, and the list names the first case. */
  const both = await begin([a(C, 1, '1'), a('information:1', 2, '1'), a(I, 3, '1')], {
    [C]: refs(MJ, A),
    'information:1': refs(NEXT, B),
    [I]: numbers(A, B),
  });
  assert.deepEqual(asked(both, 2), ['OTN', B, A]);
  assert.equal(asked(both, 3), null);
  /* Two lists with the docket number of the first case and the OTN of the other one: one question, about the first case. */
  const mixed = await begin([a(CP, 1, '1'), a(CP2, 2, '1'), a(I, 3, '1'), a(I2, 4, '1')], {
    [CP]: refs(COURT, A),
    [CP2]: refs(NEXT, B),
    [I]: numbers(B),
    [I2]: numbers(B),
  });
  assert.deepEqual(asked(mixed, 3), ['OTN', B, A]);
  assert.equal(asked(mixed, 4), null);
});
test('after one tap keeps the charges together, no notice asks once more about a paper whose charges are left', async () => {
  const job = pick(
    await last(
      await begin([a(I, 1, '1'), a(CP, 2, '1', { day: '02/03/2026' }), a(I2, 3, '2', { reap: true })], {
        [I]: ODD[I],
        [CP]: ODD[CP],
        [I2]: refs(NEXT, B),
      }),
      j => j.split('r1'),
    ),
  );
  assert.deepEqual(panel(job).stops.length, 1);
  job.keepTogether(true);
  assert.deepEqual(panel(job).stops, []);
  assert.equal(build(pick(job)).length, 3);
});

/* ---- which number stands where ---- */
test('a page with the numbers of two cases: the question says which number is whose, and opens each page', async () => {
  const rows = [a(CP, 1, '1', { day: '02/03/2026' }), a(CP2, 2, '1', { day: '02/03/2026' }), a(I, 3, '1')],
    both = { [CP]: refs(COURT, A), [CP2]: refs(NEXT, B) },
    job = await begin(rows, { ...both, [I]: refs(COURT, B) }),
    p = check(job, 3);
  assert.ok(
    p.stops[0].startsWith(
      `This page has the docket number ${COURT} of the docket sheet on page 1 and the OTN ${B} of the docket sheet on page 2, and those are of two cases. Say which case it is of. Until then its charges stand apart and cannot be added.`,
    ),
    p.stops[0],
  );
  for (const n of [1, 2]) {
    check(job, 3).tap(`Show page ${n}`);
    assert.equal(job.s.page, n);
  }
  /* The charge waits for the answer as before. */
  job.check('r3');
  assert.equal(job.s.review.entries.find(e => e.id === 'r3').status, 'pending');
  /* The other way round, and with the number of each case twice, where today's sentence stays. */
  const turned = check(await begin(rows, { ...both, [I]: refs(NEXT, A) }), 3).stops[0];
  assert.match(
    turned,
    new RegExp(
      `the OTN ${A} of the docket sheet on page 1 and the docket number ${NEXT} of the docket sheet on page 2`,
    ),
  );
});
test('another incident number beside the same docket number and OTN is said in one line, and nothing is asked', async () => {
  const numbers = there => ({ [I]: refs(COURT, A, there), [CP]: refs(COURT, A, 'PA26-791004') }),
    line = p => p.lines.filter(t => /has the incident number/.test(t));
  const job = await sheet(numbers('PA26-491004'));
  assert.deepEqual(line(check(job, 1)), [
    'This page has the incident number PA26-491004, and the docket sheet on page 2 has PA26-791004. The OTN and the docket number are the same.',
  ]);
  assert.deepEqual(line(check(job, 2)), []);
  assert.deepEqual([job.caseOf(1), job.caseOf(2)], [null, null]);
  assert.deepEqual(linksOf(job), { r1: 'r2' });
  assert.equal(build(pick(await last(job))).length, 1);
  /* The same number, also in another way of writing it. */
  for (const t of ['PA26-791004', 'PA 26-0791004', '26-791004'])
    assert.deepEqual(line(check(await sheet(numbers(t)), 1)), [], t);
});

/* ---- the other places of a charge, and the page of its day ---- */
const four = () =>
    begin(
      [a(C, 1, '1'), a(I, 2, '3'), a(N, 3, null), a(M, 4, '1', { day: '02/03/2026' }), a(C, 1, '2', { reap: true })],
      { [C]: refs(MJ, A), [I]: refs(COURT, A), [N]: refs(MJ, A), [M]: refs(MJ, A) },
    ),
  PLACES = [
    { group: N, page: 3, row: 'r3', number: null },
    { group: M, page: 4, row: 'r4', number: '1' },
    { group: I, page: 2, row: 'r2', number: '3' },
  ],
  byRow = l => [...l].sort((x, y) => (x.row < y.row ? -1 : 1));
test('the case keeps where else a charge stands and which page gave its day, and no number of the case', async () => {
  const job = pick(await last(await four())),
    batch = build(job),
    { source } = batch[0];
  assert.deepEqual(byRow(source.also || []), byRow(PLACES));
  assert.deepEqual(source.dayFrom, { page: 4 });
  assert.ok(!('also' in batch[1].source), 'the second charge stands on one page');
  assert.ok(!('dayFrom' in batch[1].source), 'a day that no page prints for it was entered');
  assert.doesNotMatch(JSON.stringify(batch), /12345|123456|0000071/);
  assert.match(
    fromPaper(source),
    /^Added from page 1 of a scanned complaint, printed offense 1, also on pages 2, 3 and 4\. Page 2 gives it the number 3\. The day of the offense is printed on page 4\. A person compared it/,
  );
  /* Another day than the one that is printed. */
  assert.ok(!('dayFrom' in build(pick(job, '2026-02-05'))[0].source));
  /* A line that can be this charge or another one is said apart. */
  assert.match(
    fromPaper({ ...source, also: [{ ...PLACES[0], either: true }] }),
    /^Added from page 1 of a scanned complaint, printed offense 1\. Page 3 can have this charge too, or one like it\. The day/,
  );
});
test('a day that a person typed names no page, unless a page prints it', async () => {
  const from = async (day, typed) => {
    const job = await begin([a(CP, 1, '1', { day }), a(I, 2, '1', { day: '02/03/2026' })], {
      [CP]: refs(COURT, A),
      [I]: refs(COURT, A),
    });
    if (typed) job.change('r1', 'offense_date', typed);
    return build(pick(await last(job)))[0].source.dayFrom;
  };
  assert.deepEqual(await from('02/03/2026'), { page: 1 });
  assert.deepEqual(await from('02/08/2026', '02/03/2026'), { page: 2 }, 'the list of charges prints that day');
  assert.equal(await from('02/03/2026', '02/09/2026'), undefined);
});
test('it stays through saving, opening, two copies of a case and the offer, and an older case opens as it was', async () => {
  const batch = build(pick(await last(await four()))),
    c = arrive(batch),
    stored = JSON.parse(JSON.stringify(Saved.pack(c))),
    back = Saved.unpack(structuredClone(stored), structuredClone(EMPTY)),
    { source } = batch[0];
  assert.equal(source.also?.length, 3);
  assert.deepEqual(back.charges[0].source181, source);
  assert.ok(same(JSON.parse(JSON.stringify(Saved.pack(back))), stored));
  const [here, there] = [structuredClone(stored), structuredClone(stored)];
  here.charges[0].count = '7';
  there.label = 'DEMO ONLY';
  assert.deepEqual(mergeCase(stored, here, there, 'me').value.charges[0].source181, source);
  S.setSide('offer');
  assert.deepEqual(S.state.current.offer[0].source181, source);
  /* A case from before this has none of it, and its charge says what it said. */
  const { also, dayFrom, ...old } = source,
    before = arrive([{ ...batch[0], source: old }]),
    again = Saved.unpack(JSON.parse(JSON.stringify(Saved.pack(before))), structuredClone(EMPTY));
  assert.deepEqual(again.charges[0].source181, old);
  assert.equal(
    fromPaper(old),
    'Added from page 1 of a scanned complaint, printed offense 1. A person compared it with the page then. A change made here since is not compared with it.',
  );
  /* The page of the charge says it, and nothing for the client does. */
  const says = await read.surfaces({ ...back, id: 'case-1' }),
    where = Object.keys(says).filter(k =>
      /also on pages 2, 3 and 4/.test(flat([...says[k].seen, ...says[k].said].join(' '))),
    );
  assert.ok(where.length > 0);
  assert.ok(
    where.every(k => k.startsWith('Charge detail')),
    where.join(', '),
  );
});

/* ---- the last locks ---- */
test('what comes back from the reader has to be what was checked and what was read', async () => {
  const job = pick(await last(await four(), j => j.skip('r5'))),
    LOCK = /What was checked and what was read do not fit together\. Nothing was added\. Read the pages again\./,
    /* The reader's own result has the numbers of each list that still has a charge. */
    honest = () => {
      const x = structuredClone({ ...input(job), catalog: null, begins: null });
      for (const g of x.projection.groups)
        g.references = structuredClone(x.review.extraction.groups.find(y => y.group === g.group).references);
      return x;
    },
    go = x => () => buildBatch({ ...x, catalog: catalog(), begins });
  assert.equal(honest().projection.groups.length, 1, 'three of the four lists have no charge left');
  assert.equal(go(honest())().length, 1);
  for (const [name, change] of Object.entries({
    'another docket number of the list': x => (x.projection.groups[0].references.docket = [NEXT]),
    'another OTN of the page': x => (x.projection.pages[0].references = refs(MJ, B)),
    'another place on the page': x =>
      (x.projection.charges[0].evidence = { ...x.projection.charges[0].evidence, box: [0, 0, 1, 1] }),
    'another number of the charge': x => (x.projection.charges[0].number = '2'),
    'words that nobody checked': x => (x.projection.charges[0].description = 'Something else'),
    'a charge that was skipped': x => (x.review.entries.find(e => e.id === 'r1').status = 'excluded'),
    'one charge less than was checked': x => (x.review.entries.find(e => e.id === 'r5').status = 'checked'),
    'a page that was not checked': x => (x.review.checked_pages = [1, 2, 3]),
    'a second place that is on no page': x => (x.places.r1.also[0].page = 1),
    'a second place that was listed as a charge': x => (x.review.entries.find(e => e.id === 'r2').status = 'pending'),
  })) {
    const x = honest();
    change(x);
    assert.throws(go(x), LOCK, name);
  }
});
test('the case takes only counts that say where they were read, from one document, each of them once', async () => {
  const batch = build(pick(await last(await four()))),
    [one, next] = batch,
    add = l => {
      open();
      S.addReviewed(S.intakeTarget(), l);
    },
    no = (l, why, words = /These charges are not from one reading of one document\. Nothing was added\./) => {
      assert.throws(() => add(l), words, why);
      assert.equal(S.state.current.charges.length, 0, why);
    },
    with_ = more => ({ ...one, source: { ...one.source, ...more } });
  no([], 'nothing', /^Error: There is nothing to add\.$/);
  no(Array(41).fill(one), 'too many', /More than 40 counts/);
  no([{ ...one, source: undefined }], 'no source');
  no([one, one], 'the same count twice');
  no([one, { ...next, source: { ...next.source, sha256: 'b'.repeat(64) } }], 'two documents');
  for (const more of [{ sha256: '' }, { group: '' }, { row: '' }, { page: 0 }, { unit: undefined }])
    no([with_(more)], JSON.stringify(more));
  add(batch);
  assert.equal(S.state.current.charges.length, 2);
  /* Two counts of one line are two units. */
  add([with_({ quantity: 2 }), with_({ quantity: 2, unit: 2 })]);
  assert.equal(S.state.current.charges.length, 2);
});

/* ---- a later paper of a saved case ---- */
test('some of the charges are in a saved case already: a notice says so, and nothing waits for it', async () => {
  const batch = build(pick(await last(await begin([a(C, 1, '1')], { [C]: refs(MJ, A) })))),
    old = { ...structuredClone(arrive(batch)), label: 'DEMO', id: 'old' },
    show = async (rows, day) => {
      const job = pick(await last(await begin(rows, { [C]: refs(MJ, A) })), day);
      open();
      S.state.cases = [old];
      return draw(Match, {
        job,
        target: S.intakeTarget(),
        earlier: '',
        known: S.alreadyIn,
        partly: S.partlyIn,
        onCommit() {},
      });
    },
    NOTE =
      '“DEMO” already has 1 of these 2 charges with the same day. This can be a newer paper of the same case. If it is, you can close this, open “DEMO” and add the others there by hand.',
    rows = [a(C, 1, '1'), a(C, 1, '2', { reap: true })],
    p = await show(rows);
  assert.ok(p.notes.includes(NOTE), p.notes.join(' | '));
  assert.deepEqual(p.stops, []);
  assert.ok(!p.shut.some(t => /^Add/.test(t)), 'the button does not wait');
  /* Another day, another charge, or every one of them there: no such notice. */
  assert.doesNotMatch((await show(rows, '2026-02-04')).text, /already has/);
  assert.doesNotMatch((await show([rows[1]])).text, /already has/);
  assert.match((await show([rows[0]])).text, /“DEMO” already has this charge with the same day/);
});

/* ---- the papers that come with the app ---- */
test('two cases in one file that comes with the tests: every charge that was refused goes in as it was once a person keeps them together', async () => {
  const job = pick(await last((await start(fixture('Packet-two-cases.pdf'))).job));
  assert.throws(
    () => build(job),
    /^Error: These charges are of two cases\. The complaint on pages 1 and 2 has the OTN X 123456-7, and the docket sheet on page 4 has X 765432-1\./,
  );
  job.keepTogether(true);
  const batch = build(pick(job));
  assert.equal(new Set(batch.map(b => b.source.row)).size, rowsOf(job).length);
  assert.ok(batch.every(b => b.source.cases?.answer === 'kept together'));
});
