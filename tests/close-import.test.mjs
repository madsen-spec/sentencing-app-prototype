/* The import from the page check to the counts in a case, where several papers of one PDF say something of the same charge. The check, the last step and what goes into the case judge by the same numbers, and a sentence about one count stays with that count on every way through.
   The papers are short and made up. No person, no number and no act in them is real. The wanted sentences were typed by hand from the made-up papers. */
import { test, assert, server, done, flat } from './review/kit.mjs';
import { reader } from '../tools/words.mjs';
import { h, render } from 'preact';
import { C, CP, D, I, N, ONE, ONE_CP, TWO, linksOf, paper, start } from './papers-kit.mjs';
import { buildBatch, dayNow, keyOf, openCounts, optionsFor, sourceDate } from '../src/app/intake/decisions.mjs';
import { isDone, isRepeat } from '../src/app/intake/review.mjs';
const S = await server.ssrLoadModule('/src/app/store.js'),
  { catalog, begins } = await server.ssrLoadModule('/src/app/intake/lines.js'),
  { Match } = await server.ssrLoadModule('/src/app/intake/Match.jsx'),
  { Check } = await server.ssrLoadModule('/src/app/intake/Check.jsx'),
  { fromPaper } = await server.ssrLoadModule('/src/app/screens/Detail.jsx');
/* It brings the small page that the screens are drawn on. */
await reader(server);
test.after(done);

const C2 = 'complaint:2',
  I2 = 'charge_list:2',
  CP2 = 'cp_docket:2',
  WAS = '02/03/2026',
  LATER = '02/05/2026',
  MINE = ONE_CP.docket[0],
  OTHER = TWO.docket[0],
  REFS = { [C]: ONE, [C2]: ONE, [D]: ONE, [N]: ONE, [CP]: ONE_CP, [CP2]: ONE_CP, [I]: ONE_CP, [I2]: ONE_CP },
  line =
    (section, sub, grade, description) =>
    (group, page, number, more = {}) => {
      const docket = /docket|notice/.test(group);
      return [
        group,
        page,
        number,
        section,
        docket ? sub.replace(/[()]/g, '').toUpperCase() : sub,
        grade,
        { description, ...(/docket/.test(group) && { day: WAS }), ...more },
      ];
    },
  a = line('2701', '(a)(1)', 'M2', 'Simple Assault'),
  h9 = line('2709', '(a)(1)', 'S', 'Harassment'),
  t = line('2706', '(a)(1)', 'M1', 'Terroristic Threats'),
  g = line('2702', '(a)(1)', 'F1', 'Aggravated Assault'),
  /* refs: only those that differ from the numbers above. */
  made = async (rows, { refs = {}, notes = {} } = {}) => {
    const p = paper(rows, { ...REFS, ...refs }, notes);
    p[0].flags = [];
    return (await start(...p)).job;
  },
  listed = job => job.s.review.entries.filter(e => !isRepeat(job.s.review, e.id) && e.status !== 'excluded'),
  /* On to the last step. A charge that its own page calls ended is added as an open one. */
  last = async job => {
    for (let i = 0; i < 60 && !isDone(job.s.review, job.s.reading.extraction); i++) {
      const e = job.s.review.entries.find(y => y.status === 'pending');
      if (e && job.issueOf(e.id)?.open) job.asOpen(e.id);
      if (e) job.check(e.id);
      else {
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
  /* Every line chosen and both boxes ticked. only: the open counts alone, where the last step offers it. */
  answer = (job, { only = false, day = '2026-02-03' } = {}) => {
    for (const r of rowsOf(job)) {
      const said = job.contrary(r.id),
        open = only ? openCounts(said, r.counts) : [];
      job.choose(keyOf(r), {
        choice: String(optionsFor(r, catalog(), begins)[0].id),
        date: sourceDate(r.offense_date) || day,
        ok: true,
        ...(said && {
          open: true,
          to: job.boundOf(r),
          on: dayNow(),
          ...(open.length && { only: open }),
        }),
      });
    }
    job.be({ person: true });
    job.be({ counsel: true });
    return job;
  },
  /* As the last button hands it over (Intake.jsx). */
  build = job =>
    buildBatch({
      projection: job.s.mapped.projection,
      review: job.s.mapped.review,
      digest: job.s.reading.sha256,
      choices: job.s.choices,
      identity: job.s.sure.person,
      counsel: job.s.sure.counsel,
      catalog: catalog(),
      begins,
      ends: Object.fromEntries(rowsOf(job).map(r => [r.id, job.contrary(r.id)])),
      opened: Object.fromEntries(rowsOf(job).map(r => [r.id, job.openedBy(r.id)])),
      origins: Object.fromEntries(Object.entries(job.s.review.instead).map(([was, by]) => [by, was])),
      ...job.handed(),
      numbered: rowsOf(job)
        .map(r => r.id)
        .filter(job.numbered),
    }),
  refusal = job => {
    try {
      build(job);
      return '';
    } catch (e) {
      return e.message;
    }
  },
  /* A step of the import as it is drawn. */
  draw = (view, props) => {
    const root = document.createElement('div'),
      all = [],
      walk = n => {
        if (n.nodeType === 1) all.push(n);
        n.childNodes.forEach(walk);
      },
      words = n =>
        n.nodeType === 3
          ? n.data
          : n.childNodes.map(words).join('') + (/^(p|li|ul|b|h\d|div|button|label)$/.test(n.localName) ? ' ' : ''),
      kind = n => ' ' + (n.attrs.class || '') + ' ';
    render(h(view, props), root);
    walk(root);
    const buttons = all.filter(n => n.localName === 'button');
    return {
      text: flat(words(root)),
      stops: all.filter(n => kind(n).includes(' stop ')).map(n => flat(words(n))),
      buttons: buttons.map(n => flat(words(n))),
      shut: buttons.filter(n => n.disabled || n.attrs.disabled !== undefined).map(n => flat(words(n))),
      tap: name => {
        const b = buttons.find(n => flat(words(n)) === name);
        assert.ok(b, `no button “${name}” among ${buttons.map(n => flat(words(n))).join(' | ')}`);
        b.on.click.forEach(f => f.call(b, { type: 'click' }));
      },
    };
  },
  panel = job =>
    draw(Match, {
      job,
      target: { fresh: true },
      earlier: '',
      known: () => '',
      partly: () => null,
      onCommit() {},
    }),
  page = (job, n, row) => (job.goto(n, row), draw(Check, { job })),
  TOGETHER = 'Keep them together in this case';

/* ---- what the last button adds ---- */
/* The numbers of a page are its own and those of another case that a note on it names. */
const both = (own, note) => ({
  docket: [...(own.docket || []), ...(note.docket || [])],
  otn: [...(own.otn || []), ...(note.otn || [])],
});
const NOTED = `Co-defendant, docket number ${OTHER}`,
  PACKETS = {
    /* Three counts on the information, which names the co-defendant, and two of them on the docket sheet. */
    'the co-defendant in a note': [
      [a(I, 1, '1'), t(I, 1, '2'), h9(I, 1, '3'), a(CP, 2, '1'), t(CP, 2, '2')],
      { refs: { [I]: both({ otn: ONE.otn }, { docket: [OTHER] }) }, notes: { 1: NOTED } },
    ],
    'the co-defendant in a note, the docket sheet first': [
      [a(CP, 1, '1'), t(CP, 1, '2'), a(I, 2, '1'), t(I, 2, '2'), h9(I, 2, '3')],
      { refs: { [I]: both({ otn: ONE.otn }, { docket: [OTHER] }) }, notes: { 2: NOTED } },
    ],
    'a related case': [
      [a(C, 1, '1'), t(C, 1, '2'), a(I, 2, '1'), t(I, 2, '2'), h9(I, 2, '3'), a(CP, 3, '1')],
      {
        refs: { [I]: both({ docket: ONE_CP.docket }, { otn: TWO.otn }) },
        notes: { 2: `Compare the related case, OTN ${TWO.otn[0]}` },
      },
    ],
    'a page whose only numbers are those of a related case': [
      [a(C, 1, '1'), t(C, 1, '2'), a(I, 2, '1'), t(I, 2, '2'), h9(I, 2, '3')],
      { refs: { [I]: TWO }, notes: { 2: `Related case: ${OTHER}, OTN ${TWO.otn[0]}` } },
    ],
    'a related case that is in the file too': [
      [a(I, 1, '1'), t(I, 1, '2'), a(CP, 2, '1'), t(CP, 2, '2'), a(CP2, 3, '1'), h9(CP2, 3, '2')],
      { refs: { [I]: both(ONE_CP, { docket: [OTHER] }), [CP2]: TWO }, notes: { 1: `Related case: ${OTHER}` } },
    ],
    'two cases': [[a(C, 1, '1'), h9(C, 1, '2'), a(CP, 2, '1'), t(CP, 2, '2')], { refs: { [CP]: TWO } }],
    'one number agrees and another differs': [
      [a(I, 1, '1'), a(CP, 2, '1'), t(CP, 2, '2')],
      { refs: { [CP]: { docket: ONE_CP.docket, otn: TWO.otn } } },
    ],
    'an ordinary case with an outcome for one of two counts': [
      [
        a(C, 1, '1', { counts: 2 }),
        h9(C, 1, '2'),
        a(CP, 2, '1', { end: 'Pending' }),
        a(CP, 2, '2', { end: 'Withdrawn' }),
      ],
    ],
    'an amended information that ends one count and replaces another': [
      [a(C, 1, '1', { counts: 2 }), h9(C, 1, '2'), a(I, 2, '1'), a(I, 2, '2'), h9(I, 2, '4')],
      { notes: { 2: 'Count 2 is withdrawn. New count 4 replaces count 3.' } },
    ],
  };
test('whenever the last step has nothing left to ask and its button is on, the charges go into the case', async () => {
  const open = job =>
    (p => (p.shut.includes(p.buttons.at(-1)) ? 0 : +/^Add (\d+) counts? to the case$/.exec(p.buttons.at(-1))[1]))(
      panel(job),
    );
  let added = 0,
    asked = 0;
  for (const [name, [rows, more]] of Object.entries(PACKETS))
    for (const word of ['', 'same', 'other'])
      for (const out of ['', ...rows.map((_, i) => 'r' + (i + 1))]) {
        const job = await made(rows, more),
          at = `${name}, ${word || 'nothing said'}, ${out ? out + ' skipped' : 'all kept'}`;
        for (const p of job.s.reading.extraction.pages) {
          const o = word && job.caseOf(p.page);
          if (o && !o.said && (o.odd || o.sure)) job.sayCase(p.group, word);
        }
        if (out && !listed(job).some(e => e.id === out)) continue;
        if (out) job.skip(out);
        await last(job);
        answer(job);
        if (!open(job)) {
          assert.match(refusal(job), /two cases/, at);
          asked++;
          panel(job).tap(TOGETHER);
        }
        for (const only of [false, true]) {
          answer(job, { only });
          const n = open(job);
          assert.ok(n > 0, at);
          assert.equal(refusal(job), '', at);
          assert.equal(build(job).length, n, at);
          added++;
        }
      }
  /* Both ways were tried. */
  assert.ok(added > 120 && asked > 10, `${added} added, ${asked} asked`);
});
test('a number in a note about a co-defendant or a related case stops nothing, on the page or at the last button', async () => {
  for (const name of Object.keys(PACKETS).slice(0, 3)) {
    const job = await made(...PACKETS[name]);
    for (const p of job.s.reading.extraction.pages) assert.equal(job.caseOf(p.page), null, `${name}, page ${p.page}`);
    const three = await last(job);
    assert.deepEqual(panel(three).stops, [], name);
    assert.equal(refusal(answer(three)), '', name);
    assert.deepEqual(
      build(three)
        .map(b => [b.source.number, b.source.cases])
        .sort(),
      [
        ['1', undefined],
        ['2', undefined],
        ['3', undefined],
      ],
      name,
    );
  }
});
test('a page that only mentions the number of another case is not said to have it, beside another incident number or beside the page before it', async () => {
  const INCIDENT = 'PA26-0791001',
    NEXT = 'PA26-0802233',
    /* The second information has no number of the court of its own. It names that of the first one as a related case. */
    rows = [a(I, 1, '1'), t(I, 1, '2'), a(I2, 2, '1'), t(I2, 2, '2')],
    more = note => ({
      refs: { [I]: { ...ONE_CP, incident: [INCIDENT] }, [I2]: { docket: ONE_CP.docket, incident: [NEXT] } },
      notes: { 2: note },
    }),
    said = async note => {
      const p = page(await made(rows, more(note)), 2);
      return [/The docket number is the same\./, /has the incident number .* If this is another case/].map(w =>
        w.test(p.text),
      );
    };
  assert.deepEqual(await said(`Related case: Docket Number: ${MINE}`), [false, true]);
  assert.deepEqual(await said(`Docket Number: ${MINE}`), [true, false], 'the number of the page itself');
  /* The second page of one list, with nothing but the number of the co-defendant on it. */
  const second = async note => {
    const p = paper([a(I, 1, '1'), t(I, 2, '2')], REFS, { 2: note });
    p[0].flags = [];
    p[0].pages[1].references = { docket: [OTHER] };
    return page((await start(...p)).job, 2).stops;
  };
  assert.deepEqual(await second(NOTED), []);
  assert.match((await second(`Docket Number: ${OTHER}`))[0], new RegExp(`This page has the docket number ${OTHER}`));
});
test('the docket number of an earlier conviction is no number of this case, and what the other court called this one still is', async () => {
  const OLD = 'CP-12-CR-0000444-2019',
    /* The complaint tells of it below a charge. The docket sheet has one count more. */
    made_ = (act, first, on = C) =>
      made([a(on, 1, '1', { act }), t(on, 1, '2'), a(CP, 2, '1'), t(CP, 2, '2'), h9(CP, 2, '3')], {
        refs: { [on]: first, [CP]: { docket: [MINE], otn: ONE.otn } },
      });
  for (const act of [
    `The defendant was convicted of Robbery on 03/02/2019 at ${OLD}.`,
    `The defendant has a prior conviction for Robbery, No. ${OLD}, and had a red toy.`,
    `The defendant has a prior conviction, ${OLD}, and had a red toy.`,
    `His prior convictions ${OLD} are felonies.`,
    `He was on parole at ${OLD}.`,
    `He had previously been sentenced at docket ${OLD}.`,
    `A prior offense at ${OLD} was a felony.`,
    `Prior conviction: Theft, ${OLD}`,
    `The defendant was on bail at ${OLD} when this happened.`,
  ]) {
    const job = await made_(act, { docket: [OLD], otn: ONE.otn });
    assert.equal(job.caseOf(2), null, act);
    await last(job);
    assert.deepEqual(panel(job).stops, [], act);
    assert.equal(refusal(answer(job)), '', act);
    assert.equal(build(job).length, 3, act);
  }
  /* A paper of the court can tell of an earlier conviction too. */
  const court = await made_(
    `The defendant was convicted of Robbery on 03/02/2019 at ${OLD}.`,
    { docket: [MINE, OLD], otn: ONE.otn },
    I,
  );
  assert.deepEqual(court.s.review.facts.noted[1]?.docket, [OLD]);
  /* Two lines of a complaint. */
  const notedIn = async (act, below) =>
    (
      await start(
        ...paper([a(C, 1, '1', { act, below }), a(CP, 2, '1')], {
          [C]: { docket: [OLD], otn: ONE.otn },
          [CP]: ONE_CP,
        }),
      )
    ).job.s.review.facts.noted[1]?.docket;
  /* The sentence goes on in the next line, which can begin with a name. */
  for (const [act, below] of [
    ['The defendant was convicted of Robbery on 03/02/2019', `at ${OLD}.`],
    ['The defendant was convicted of Robbery in the Court of', `Common Pleas at ${OLD}.`],
    ['The defendant was convicted of Robbery on 03/02/2019 at docket number', `${OLD}.`],
  ])
    assert.deepEqual(await notedIn(act, below), [OLD], below);
  /* The number of the page itself, at its foot. */
  for (const [act, below] of [
    ['The defendant, a person who has been convicted of an offense, did possess a red toy', OLD],
    ['The defendant, a person who has been convicted of an offense,', `did possess a red toy ${OLD}`],
    ['No prior convictions', OLD],
  ])
    assert.equal(await notedIn(act, below), undefined, act);
  /* On a complaint, behind a mere label or the names of the parties, it can be the number of this case. */
  for (const below of [
    `CP Docket No.: ${OLD}`,
    `Court of Common Pleas of York County, Criminal Division, No. ${OLD}`,
    `In the Court of Common Pleas of York County, Pennsylvania, No. ${OLD}`,
    `MJ-12345-CR-0000123-2026, ${OLD}`,
    `Commonwealth v. Roe, No. ${OLD}`,
    `The defendant ran away. Docket Number: ${OLD}`,
  ])
    assert.equal(await notedIn('The defendant struck the victim.', below), undefined, below);
  assert.deepEqual(await notedIn('The defendant struck the victim.', `He was on bail at No. ${OLD} then.`), [OLD]);
  /* A paper of the court can say these of its own number. */
  for (const act of [
    `The defendant is sentenced at docket ${OLD}.`,
    `He is placed on probation at ${OLD}.`,
    `He was released on bail, docket ${OLD}.`,
    `At the earlier hearing, ${OLD}.`,
    `He has a prior conviction. Docket Number: ${OLD}`,
    `The prior order at ${OLD} is vacated.`,
    `His prior defense counsel withdrew at ${OLD}.`,
    `The prior charges at ${OLD} were filed again.`,
  ])
    assert.equal((await made_(act, { docket: [OLD], otn: ONE.otn }, I)).caseOf(1)?.here, OLD, act);
  /* Of two complaints, only the number of the district court says which one the docket sheet goes with. */
  const NEXT = 'MJ-12345-CR-0000090-2026';
  for (const note of [
    'Prior docket',
    'Prior Docket No.',
    'Prior Dkt. No.',
    'Prior Magisterial District Docket No.',
    'Lower Court Docket No:',
    'Previously docketed at',
    'Prior to transfer:',
  ]) {
    const job = await made([a(C, 1, '1'), a(C2, 2, '1'), a(CP, 3, '1')], {
      refs: { [C2]: { docket: [NEXT], otn: TWO.otn }, [CP]: { docket: [OTHER, NEXT] } },
      notes: { 3: `${note} ${NEXT}` },
    });
    assert.deepEqual(linksOf(job), { r3: 'r2' }, note);
  }
});
test('one answer that a number belongs to this case is enough, on whichever page it is given', async () => {
  const [A] = ONE.otn,
    [B] = TWO.otn,
    WRONG = 'T 555555-5',
    /* The first docket sheet has a misprinted OTN. Every other paper has the right one, and the later sheet has one count more. */
    rows = [a(I, 1, '1'), a(N, 2, ''), a(CP, 3, '1'), t(CP, 3, '2'), a(CP2, 4, '1'), t(CP2, 4, '2'), h9(CP2, 4, '3')],
    refs = { [CP]: { docket: [MINE], otn: [B] } },
    asks = job =>
      job.s.reading.extraction.pages
        .filter(p => (o => o && !o.said && (o.odd || o.sure))(job.caseOf(p.page)))
        .map(p => p.page);
  assert.deepEqual(asks(await made(rows, { refs })), [1, 2, 4], `${A} differs from ${B} on page 3`);
  for (const at of [1, 2, 4]) {
    const job = await made(rows, { refs });
    job.sayCase(job.s.reading.extraction.pages[at - 1].group, 'same');
    assert.deepEqual(asks(job), [], `said on page ${at}`);
    await last(job);
    assert.deepEqual(panel(job).stops, [], `said on page ${at}`);
    assert.equal(refusal(answer(job)), '');
    assert.deepEqual(
      build(job).map(b => b.source.cases),
      [undefined, undefined, undefined],
    );
  }
  /* A third number is another question. */
  const third = await made(
    rows.filter(r => r[0] !== N),
    { refs: { ...refs, [CP2]: { docket: [MINE], otn: [WRONG] } } },
  );
  third.sayCase(I, 'same');
  assert.deepEqual(asks(third), [4]);
  await last(third);
  assert.match(panel(third).stops[0], /may be of two cases/);
});

/* ---- a sentence that puts a new count in the place of a named one ---- */
/* The first complaint has one line for two counts. The amended one gives every count a line of its own. */
const RANGE = [a(C, 1, '1-2', { counts: 2 }), t(C, 1, '3'), a(C2, 2, '1'), t(C2, 2, '3'), a(C2, 2, '4')],
  offers = job => rowsOf(job).map(r => [r.id, r.counts]);
test('a new count that replaces one count of a line for two or three does not take the others with it', async () => {
  for (const said of [
    'New count 4 replaces count 2.',
    'Count 2 is withdrawn. New count 4 replaces count 2.',
    'Count 2 is withdrawn and replaced by count 4.',
  ]) {
    const job = await last(await made(RANGE, { notes: { 2: said } }));
    assert.deepEqual(
      offers(job),
      [
        ['r1', 2],
        ['r2', 1],
      ],
      said,
    );
    assert.ok(panel(job).stops[0].includes(said), said);
  }
  const three = await last(
    await made([a(C, 1, '1-3', { counts: 3 }), a(C2, 2, '1'), a(C2, 2, '2'), a(C2, 2, '4')], {
      notes: { 2: 'New count 4 replaces count 3.' },
    }),
  );
  assert.deepEqual(offers(three), [['r1', 3]]);
  /* One number and a quantity of two, and the amended complaint has a line for each. */
  const quantity = await last(
    await made([a(C, 1, '1', { counts: 2 }), t(C, 1, '3'), a(C2, 2, '2'), t(C2, 2, '3'), a(C2, 2, '4')], {
      notes: { 2: 'New count 4 replaces count 1.' },
    }),
  );
  assert.deepEqual(offers(quantity), [
    ['r1', 2],
    ['r2', 1],
  ]);
  assert.doesNotMatch(panel(quantity).text, /gives the quantity/);
  /* It took the place of every count of the line: the new one is listed, with its own number. */
  const all = await last(
    await made([a(C, 1, '1-2', { counts: 2 }), t(C, 1, '3'), t(C2, 2, '3'), a(C2, 2, '4', { counts: 2 })], {
      notes: { 2: 'Counts 1 and 2 are replaced by count 4.' },
    }),
  );
  assert.deepEqual(offers(all), [
    ['r2', 1],
    ['r4', 2],
  ]);
});
test('a sentence about one count stays with that count where the later paper has a line for each', async () => {
  const GONE = 'The Commonwealth withdraws Count 2.',
    saved = job => build(job).map(b => [b.source.row, b.source.unit, (b.source.contrary || []).map(c => c.words)]),
    only = p => p.buttons.filter(b => /^Take only/.test(b));
  /* A quantity of two on the complaint. */
  const two = await last(
    await made([a(C, 1, '1', { counts: 2 }), t(C, 1, '2'), a(I, 2, '1'), a(I, 2, '2'), t(I, 2, '3')], {
      notes: { 2: GONE },
    }),
  );
  assert.deepEqual(only(panel(two)), ['Take only the open count']);
  assert.deepEqual(saved(answer(two, { only: true })), [
    ['r1', 1, []],
    ['r2', 1, []],
  ]);
  assert.deepEqual(saved(answer(two)), [
    ['r1', 1, []],
    ['r1', 2, [GONE.slice(0, -1)]],
    ['r2', 1, []],
  ]);
  /* A quantity of three. The docket sheet ends the first count and the sentence the second. */
  const three = await last(
    await made(
      [
        a(C, 1, '1', { counts: 3 }),
        a(D, 2, '1', { end: 'Withdrawn' }),
        a(D, 2, '2', { end: 'Held for Court' }),
        a(D, 2, '3', { end: 'Held for Court' }),
        a(I, 3, '1'),
        a(I, 3, '2'),
        a(I, 3, '3'),
      ],
      { notes: { 3: GONE } },
    ),
  );
  assert.deepEqual(only(panel(three)), ['Take only the open count']);
  assert.deepEqual(saved(answer(three, { only: true })), [['r1', 3, []]]);
  /* The paper does not show which of the counts it means: the sentence is about the whole charge. */
  const whole = await last(
    await made([a(C, 1, '1-2', { counts: 2 }), a(I, 2, '1'), a(I, 2, '2'), t(I2, 3, '3')], {
      notes: { 2: 'Former count 2 is now count 1, and former count 1 is now count 2.', 3: GONE },
    }),
  );
  assert.deepEqual(only(panel(whole)), []);
  assert.ok(panel(whole).stops[0].includes(GONE));
  /* The first of its two lines stands for two counts, and a person took one count away before. */
  const taken = await made([a(C, 1, '1', { counts: 3 }), a(I, 2, '1', { counts: 2 }), a(I, 2, '2')], {
    notes: { 2: GONE },
  });
  taken.change('r1', 'counts', 2);
  assert.deepEqual(offers(await last(taken)), [['r1', 2]]);
  assert.deepEqual(only(panel(taken)), []);
  assert.ok(panel(taken).stops[0].includes(GONE));
});
test('“Take only the open count” is offered where one sentence ends a count and keeps the other', async () => {
  const form = note =>
    made([a(C, 1, '1-2', { counts: 2 }), t(C, 1, '3'), a(I, 2, '1'), a(I, 2, '2'), t(I, 2, '3')], {
      notes: { 2: note },
    }).then(last);
  for (const note of [
    'The Commonwealth withdraws Count 1, and Count 2 is held for court.',
    'The Commonwealth withdraws Count 1 and proceeds on Count 2.',
    'The motion to dismiss Count 1 is granted, and the motion to dismiss Count 2 is denied.',
  ]) {
    const job = await form(note);
    assert.ok(panel(job).buttons.includes('Take only the open count'), note);
    assert.deepEqual(
      build(answer(job, { only: true })).map(b => [b.source.row, b.source.unit, b.source.contrary]),
      [
        ['r1', 2, undefined],
        ['r2', 1, undefined],
      ],
      note,
    );
  }
  /* Both of them ended. */
  const both = panel(await form('The Commonwealth withdraws Count 1, and Count 2 is dismissed.'));
  assert.ok(!both.buttons.some(b => /^Take only/.test(b)));
  assert.equal(both.stops.length, 1);
});
test('a count whose new one is a count of the same charge has not ended', async () => {
  const form = (note, rows = [a(I, 2, '1'), a(I, 2, '2'), a(I2, 3, '1'), a(I2, 3, '3')]) =>
      made([a(C, 1, '1-2', { counts: 2 }), ...rows], { notes: { [rows.at(-1)[1]]: note } }).then(last),
    only = job => panel(job).buttons.filter(b => /^Take only/.test(b));
  for (const [note, rows] of [
    ['Count 2 is withdrawn. New count 3 replaces count 2.'],
    [
      'Count 2 of the complaint is withdrawn. New count 3 replaces count 2 of the complaint.',
      [a(I, 2, '1'), a(I, 2, '3')],
    ],
    ['New count 4 replaces count 2.', RANGE.slice(1)],
  ]) {
    const job = await form(note, rows);
    assert.equal(offers(job)[0].join(), 'r1,2', note);
    assert.deepEqual(only(job), [], note);
    assert.ok(panel(job).stops[0].includes(note), note);
    assert.equal(build(answer(job)).filter(b => b.source.row === 'r1').length, 2, note);
  }
  /* Beside another count that did end, only that one is left out. */
  for (const note of [
    'Count 1 is withdrawn. New count 3 replaces count 2.',
    'Count 1 is withdrawn, and count 2 is replaced by count 3.',
  ]) {
    const mixed = await form(note);
    assert.deepEqual(only(mixed), ['Take only the open count'], note);
    assert.deepEqual(
      build(answer(mixed, { only: true })).map(b => [b.source.row, b.source.unit]),
      [['r1', 2]],
      note,
    );
  }
});
test('a range that a person cuts down to one count is asked about that count alone', async () => {
  const ends = 'Count 2 is withdrawn.';
  for (const rows of [
    [a(C, 1, '1-2', { counts: 2 }), a(I, 2, '1'), a(I, 2, '2')],
    [a(I, 1, '1-2', { counts: 2 }), a(I2, 2, '1-2', { counts: 2 })],
  ])
    for (const [number, asked] of [
      ['1', false],
      ['2', true],
    ]) {
      const job = await made(rows, { notes: { 2: ends } });
      job.change('r1', 'number', number);
      job.change('r1', 'counts', 1);
      await last(job);
      assert.equal(!!job.contrary('r1'), asked, number);
      assert.equal(panel(job).stops.length, asked ? 1 : 0, number);
    }
});
test('a new count that replaced another one is no second line of a charge that is listed', async () => {
  const twin = /goes in too/,
    more = /has it once more/,
    says = 'New count 4 replaces count 3.';
  for (const [name, rows, id] of [
    ['a count of the first paper', [a(I, 1, '1'), a(I, 1, '3'), a(I2, 2, '1'), a(I2, 2, '4')], 'r4'],
    [
      'a count that the information added',
      [t(C, 1, '1'), t(I, 2, '1'), a(I, 2, '2'), a(I, 2, '3'), t(I2, 3, '1'), a(I2, 3, '2'), a(I2, 3, '4')],
      'r7',
    ],
    ['both printed', [a(I, 1, '1'), a(I, 1, '3'), a(I2, 2, '1'), a(I2, 2, '3'), a(I2, 2, '4')], 'r5'],
    ['another offense', [a(I, 1, '1'), h9(I, 1, '3'), a(I2, 2, '1'), a(I2, 2, '4')], 'r4'],
  ]) {
    const n = rows.at(-1)[1],
      job = await made(rows, { notes: { [n]: says } });
    assert.doesNotMatch(page(job, n, id).text, more, name);
    assert.equal(job.near(id), null, name);
    await last(job);
    assert.deepEqual(
      panel(job).stops.map(w => [w.includes(says), twin.test(w)]),
      [[true, false]],
      name,
    );
  }
  /* A docket sheet that keeps the withdrawn count has the new one too, before or after the amended paper. */
  const INFO = 'information:1',
    refs = { [INFO]: ONE_CP },
    sheet = n => [
      a(CP, n, '1', { end: 'Pending' }),
      a(CP, n, '2', { end: 'Withdrawn' }),
      a(CP, n, '3', { end: 'Pending' }),
    ],
    amended = n => [a(I2, n, '1'), a(I2, n, '3')],
    first = [a(INFO, 1, '1'), a(INFO, 1, '2')],
    third = {
      'the docket sheet second': [...first, ...sheet(2), ...amended(3)],
      'the docket sheet last': [...first, ...amended(2), ...sheet(3)],
    };
  for (const [name, rows] of Object.entries(third)) {
    const n = rows.findIndex(r => r[0] === I2),
      job = await last(await made(rows, { refs, notes: { [rows[n][1]]: 'New count 3 replaces count 2.' } }));
    assert.deepEqual(
      offers(job).map(([, c]) => c),
      [1, 1, 1],
      name,
    );
    assert.equal(panel(job).stops.length, 1, name);
    assert.match(panel(job).stops[0], /“Withdrawn” for this charge.*“New count 3 replaces count 2\.”/, name);
    /* Without the sentence it is asked. */
    assert.match(panel(await last(await made(rows, { refs }))).stops.join(), twin, name);
  }
  /* A line for two counts, one of which was replaced, is not the new count itself. */
  const two = await last(
    await made(
      [a(C, 1, '1'), a(INFO, 2, '1'), a(INFO, 2, '2-3', { counts: 2 }), a(I2, 3, '1'), a(I2, 3, '2'), a(I2, 3, '4')],
      {
        refs,
        notes: { 3: says },
      },
    ),
  );
  assert.match(panel(two).stops.join(), twin);
  /* Without the sentence nobody has said that it is one more count. */
  const plain = await last(await made([a(I, 1, '1'), a(I2, 2, '1'), a(I2, 2, '4')]));
  assert.match(panel(plain).stops.join(), twin);
  /* A person who lists it on its own can put it back. */
  const back = await made(RANGE, { notes: { 2: 'New count 4 replaces count 2.' } });
  back.split('r5');
  assert.equal(back.near('r5')?.id, 'r1');
});
test('a new count keeps its number when the paper of the replaced one gives the numbers, whether an earlier paper was skipped or is not there', async () => {
  const says = { notes: { 3: 'New count 3 replaces count 1.' } },
    later = [a(I, 2, '1'), h9(I, 2, '2'), h9(I2, 3, '2'), a(I2, 3, '3')],
    numbers = job =>
      build(answer(job))
        .map(b => [b.source.number, b.source.apart])
        .sort();
  const job = await made([g(C, 1, '1'), ...later], says);
  job.skip('r1');
  assert.deepEqual(numbers(await last(job)), [
    ['2', undefined],
    ['3', undefined],
  ]);
  /* With the charge of the complaint in the case, the complaint gives the numbers, and no other paper does. */
  assert.deepEqual(numbers(await last(await made([g(C, 1, '1'), ...later], says))), [
    ['1', undefined],
    ['2', true],
    ['3', true],
  ]);
  /* The information that gives the numbers has another count 3, which was skipped. */
  const taken = await made([g(C, 1, '1'), a(I, 2, '1'), h9(I, 2, '3'), t(I, 2, '4'), a(I2, 3, '3')], says);
  ['r1', 'r3'].forEach(id => taken.skip(id));
  assert.deepEqual(numbers(await last(taken)), [
    ['3', true],
    ['4', undefined],
  ]);
});
test('a line that is listed on its own is asked about the sentence that names its number, once the line it was matched with is skipped', async () => {
  const ends = 'Count 1 is withdrawn.',
    papers = [a(CP, 1, '1'), h9(CP, 1, '2'), a(I, 2, '1'), h9(I, 2, '2')],
    form = async (skip, note = ends) => {
      const job = await made(papers, { notes: { 1: note } });
      job.split('r3');
      if (skip) job.skip('r1');
      return job;
    };
  const job = await form(true);
  assert.ok(page(job, 2, 'r3').text.includes(ends), 'on the page');
  await last(job);
  assert.equal(panel(job).stops.length, 1);
  assert.ok(panel(job).stops[0].includes(`The docket sheet, page 1, says “${ends}”`));
  assert.deepEqual(
    build(answer(job)).map(b => [b.source.row, (b.source.contrary || []).map(c => [c.page, c.words])]),
    [
      ['r2', []],
      ['r3', [[1, ends.slice(0, -1)]]],
    ],
  );
  /* While the other line is in the case too, the sentence is about that one. And it is about the number that both have. */
  assert.equal((await form(false)).contrary('r3'), null);
  assert.equal((await form(true, 'Count 2 is withdrawn.')).contrary('r3'), null);
});

/* ---- “Take only the open count” ---- */
test('after only the open count is taken, no paper is said to differ that lists as many as go in', async () => {
  const notes = p => /it lists this charge (?:once|twice|\d+ times)|it gives the quantity/.test(p.text),
    form = rows => made([a(C, 1, '1', { counts: 2 }), a(D, 2, '1', { end: 'Held for Court' }), ...rows]).then(last),
    gone = a(D, 2, '2', { end: 'Withdrawn' });
  const job = await form([gone, a(I, 3, '1')]);
  assert.equal(notes(panel(job)), true, 'before the answer');
  panel(job).tap('Take only the open count');
  assert.equal(notes(panel(job)), false);
  assert.ok(panel(job).text.includes('Only the open count goes into the case.'));
  panel(job).tap('Take that back');
  assert.equal(notes(panel(job)), true, 'and after it is taken back');
  panel(job).tap('Both are still open');
  assert.equal(notes(panel(job)), true, 'two go in, and the information has one');
  /* A paper that has more than go in still differs. */
  const more = await form([gone, a(I, 3, '1', { counts: 3 })]);
  panel(more).tap('Take only the open count');
  assert.equal(notes(panel(more)), true);
  /* The count that stays out is of another line than the one that the note stands at. */
  const two = await last(
    await made([
      a(C, 1, '1-2', { counts: 2 }),
      a(C, 1, '3'),
      ...['Held for Court', 'Withdrawn', 'Held for Court'].map((end, i) => a(D, 2, String(i + 1), { end })),
      a(I, 3, '1'),
      a(I, 3, '2'),
    ]),
  );
  assert.deepEqual(offers(two), [
    ['r1', 2],
    ['r2', 1],
  ]);
  assert.equal(notes(panel(two)), true);
  panel(two).tap('Take only the open count');
  assert.equal(notes(panel(two)), false);
});
/* The docket sheet prints another day for the count that was withdrawn. */
const DAYS = [
    a(C, 1, '1', { counts: 2 }),
    a(D, 2, '1', { day: WAS, end: 'Held for Court' }),
    a(D, 2, '2', { day: LATER, end: 'Withdrawn' }),
    h9(C, 1, '2'),
    h9(D, 2, '3', { day: WAS }),
  ],
  daysIn = p => p.buttons.flatMap(b => /^Use (.*), from the docket sheet, page 2$/.exec(b)?.[1] || []);
test('after only the open count is taken, the day of the other one is not offered and does not stay', async () => {
  const job = await last(await made(DAYS.slice(0, 3)));
  assert.deepEqual(daysIn(panel(job)), ['February 3, 2026', 'February 5, 2026']);
  panel(job).tap('Take only the open count');
  assert.deepEqual(daysIn(panel(job)), ['February 3, 2026']);
  panel(job).tap('Take that back');
  /* The day of the withdrawn count was chosen before. */
  panel(job).tap('Use February 5, 2026, from the docket sheet, page 2');
  panel(job).tap('Take only the open count');
  assert.equal(job.s.choices[keyOf(rowsOf(job)[0])].date, '');
  assert.deepEqual(daysIn(panel(job)), ['February 3, 2026']);
  /* The day of the open count stays, and so does one that no page prints. */
  for (const day of ['2026-02-03', '2026-01-31']) {
    panel(job).tap('Take that back');
    job.choose(keyOf(rowsOf(job)[0]), { ...job.s.choices[keyOf(rowsOf(job)[0])], date: day });
    panel(job).tap('Take only the open count');
    assert.equal(job.s.choices[keyOf(rowsOf(job)[0])].date, day);
  }
  /* The one button for the days of all charges has the day of the open count too. */
  const more = await last(await made(DAYS));
  assert.ok(!panel(more).buttons.some(b => /^Use the days from/.test(b)));
  panel(more).tap('Take only the open count');
  panel(more).tap('Use the days from the docket sheet for 2 charges');
  assert.deepEqual(
    rowsOf(more).map(r => more.s.choices[keyOf(r)].date),
    ['2026-02-03', '2026-02-03'],
  );
  /* A person took the second count out of the range before. */
  const cut = await made([a(C, 1, '1-2', { counts: 2 }), ...DAYS.slice(1, 3)]);
  cut.change('r1', 'number', '1');
  cut.change('r1', 'counts', 1);
  assert.deepEqual(daysIn(panel(await last(cut))), ['February 3, 2026']);
});
test('a page is named for the day of a count only where it prints that day for this count', async () => {
  const from = (job, day, only) =>
    build(answer(job, { day, only })).map(b => [b.source.unit, b.source.dayFrom?.page || null]);
  const job = await last(await made(DAYS.slice(0, 3)));
  assert.deepEqual(from(job, '2026-02-03'), [
    [1, 2],
    [2, null],
  ]);
  assert.deepEqual(from(job, '2026-02-05'), [
    [1, null],
    [2, 2],
  ]);
  assert.deepEqual(from(job, '2026-02-05', true), [[1, null]]);
  /* The docket sheet does not show which of its lines is which count. */
  const open = await last(await made([a(C, 1, '1', { counts: 3 }), ...DAYS.slice(1, 3)]));
  assert.deepEqual(from(open, '2026-02-05'), [
    [1, 2],
    [2, 2],
    [3, 2],
  ]);
});
test('each count that goes in knows only the lines of the other papers that are about it', async () => {
  /* The docket sheet has the charges in another order than the complaint. */
  const form = rows => made([a(C, 1, '1', { counts: 2 }), h9(C, 1, '2'), h9(D, 2, '1'), ...rows]).then(last),
    texts = (job, only) =>
      build(answer(job, { only }))
        .filter(b => b.source.row === 'r1')
        .map(b => /also on page 2\. (.*?)\. /.exec(fromPaper(b.source))?.[1]);
  const job = await form([a(D, 2, '2', { end: 'Held for Court' }), a(D, 2, '3', { end: 'Withdrawn' })]);
  assert.deepEqual(texts(job, true), ['Page 2 gives it the number 2']);
  assert.deepEqual(texts(job, false), ['Page 2 gives it the number 2', 'Page 2 gives it the number 3']);
  assert.ok(build(job).every(b => (b.source.also || []).every(o => !('units' in o))));
  /* One line for both: it is about both. */
  assert.deepEqual(texts(await form([a(D, 2, '2')]), false), [
    'Page 2 gives it the number 2',
    'Page 2 gives it the number 2',
  ]);
});
