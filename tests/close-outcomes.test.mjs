/* How a paper prints that a charge ended, and what the check of a scanned paper does with it: in the column of a docket sheet or in its list of outcomes, in words the app does not know, on two lines, on a line of its own, in a sentence that names the count, and on a page that is a picture. What the words mean is never decided. A person is asked, or shown the place.
   Two kinds of made-up papers: small ones written here, and the readings of small PDFs in tests/fixtures/outcomes.json. No person, number or act in them is real. What is expected was written down by hand from what the papers print. */
import { h, render } from 'preact';
import { test, assert, server, done, flat } from './review/kit.mjs';
import { reader } from '../tools/words.mjs';
import fs from 'node:fs';
import * as R from '../src/app/intake/review.mjs';
import { buildBatch, dayNow, keyOf, optionsFor } from '../src/app/intake/decisions.mjs';
import { outcomeWords } from '../src/app/intake/printed.mjs';
import { C, CP, D, I, ONE, ONE_CP, TWO, linksOf, paper, start } from './papers-kit.mjs';
const { Check } = await server.ssrLoadModule('/src/app/intake/Check.jsx'),
  { catalog, begins } = await server.ssrLoadModule('/src/app/intake/lines.js'),
  { answeredOpen } = await server.ssrLoadModule('/src/app/screens/Detail.jsx');
/* The stand-in for the page that the screens are drawn on. */
await reader(server);
test.after(done);

const PAPERS = JSON.parse(fs.readFileSync('tests/fixtures/outcomes.json', 'utf8')).papers,
  given = name => structuredClone(PAPERS[name]),
  /* change: what a test writes on the pages, as [page, the words of a line, the lines in its place]. */
  open = async (name, ...change) => {
    const { extraction, printed } = given(name);
    for (const [page, was, ...now] of change) {
      const l = printed[page - 1],
        i = l.findIndex(([t]) => t.startsWith(was));
      assert.ok(i >= 0, was);
      const [, box] = l[i];
      l.splice(i, 1, ...now.map((t, k) => [t, [box[0], box[1] + k * 0.012, box[2], box[3] + k * 0.012]]));
    }
    return (await start(extraction, printed)).job;
  },
  I2 = 'charge_list:2',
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
  REFS = { [C]: ONE, [D]: ONE, [CP]: ONE_CP, [I]: ONE_CP, [I2]: ONE_CP },
  made = async (rows, { refs = REFS, notes = {}, change = () => {} } = {}) => {
    const p = paper(rows, refs, notes);
    p[0].flags = [];
    change(...p);
    return (await start(...p)).job;
  },
  asks = (job, id) => {
    const o = job.issueOf(id);
    return o?.open ? /ended: “(.*?)\.”/.exec(o.text)?.[1] : null;
  },
  asked = job => job.s.review.entries.map(e => asks(job, e.id)),
  /* What the other pages and the sentences say of each charge that is offered. */
  told = job =>
    Object.fromEntries(
      job.s.review.entries.filter(e => e.status === 'pending').map(e => [e.values.number, job.endedBy(e.id)]),
    ),
  places = (job, page) => R.openOn(job.s.review, job.s.reading.extraction, page).areas,
  /* The words of a page of the check, as they stand on the screen. */
  words = n =>
    n.nodeType === 3
      ? n.data
      : n.childNodes.map(words).join('') + (/^(p|li|ul|b|h\d|div|button|label)$/.test(n.localName) ? ' ' : ''),
  screen = (job, page) => {
    job.goto(page);
    const at = document.createElement('div');
    render(h(Check, { job }), at);
    const said = flat(words(at));
    render(null, at);
    return said;
  },
  last = async job => {
    for (const e of job.s.review.entries) if (e.status === 'pending') job.check(e.id);
    for (let i = 0; i < 9 && !R.isDone(job.s.review, job.s.reading.extraction); i++) {
      job.areas();
      job.finish(true);
      if (job.nextOpen()) job.goto(job.nextOpen());
    }
    await job.verify();
    return job;
  },
  rowsOf = job => job.s.mapped.projection.charges,
  /* The line and the day of each charge, and “It is still open” where a page asks for it. */
  answer = job => {
    for (const r of rowsOf(job))
      job.choose(keyOf(r), {
        choice: String(optionsFor(r, catalog(), begins)[0].id),
        date: '2026-02-03',
        ok: true,
        ...(job.contrary(r.id) && { open: true, to: job.boundOf(r), on: dayNow() }),
      });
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
      ...(job.numbered && {
        numbered: rowsOf(job)
          .map(r => r.id)
          .filter(job.numbered),
      }),
    });

/* ---- words that the app does not know ---- */
test('an outcome in words that the app does not know asks the question that exists, and an open charge asks nothing', async () => {
  for (const end of [
    'Charge Withdrawn',
    'Nol Prossed',
    'Nol Pros',
    'Case Dismissed',
    'Remanded',
    'Discharged',
    'Vacated',
    'Severed',
    'Stayed',
    'Not Withdrawn',
    'Held',
    'Hung Jury',
    'No True Bill',
  ]) {
    const job = await made([a(CP, 1, '1', { day: WAS, end })]);
    assert.equal(asks(job, 'r1'), end);
    job.check('r1');
    job.finish(true);
    await job.verify();
    assert.notEqual(job.s.phase, 'match', end);
    /* Beside a complaint the last step says it. */
    const two = await made([a(C, 1, '1'), a(CP, 2, '1', { day: WAS, end })]);
    assert.equal(two.endedBy('r1'), `The docket sheet, page 2, says “${end}” for this charge.`);
  }
  for (const end of [
    '',
    'Pending',
    'Held for Court',
    'Waived for Court',
    'Proceed to Court',
    'X 791024-1',
    'OTN X 791024-1',
  ]) {
    const job = await made([a(CP, 1, '1', { day: WAS, end })]);
    assert.deepEqual(asked(job), [null], end);
  }
});
test('the list of outcomes below the charges is read in any words, and its last event holds', async () => {
  const WORDS = ['Charge Withdrawn', 'Nol Prossed', 'Probation Without Verdict'],
    FIRST = '1 / Simple Assault                                ',
    REST = '                         M2            18 § 2701 §§ A1',
    line = [1, '1 / Simple Assault'];
  assert.deepEqual(asked(await open('list of outcomes')), WORDS);
  const on = 'Proceed to Court (Information Filed)';
  assert.deepEqual(
    asked(await open('list of outcomes', [...line, FIRST + on + REST, FIRST + 'Charge Withdrawn' + REST])),
    WORDS,
    'the charge went on, and then it was withdrawn',
  );
  assert.deepEqual(
    asked(await open('list of outcomes', [...line, FIRST + 'Charge Withdrawn' + REST, FIRST + on + REST])),
    [null, ...WORDS.slice(1)],
    'the last event is that it goes on',
  );
});
test('an outcome that goes on in the next line of its column is read whole, and the words of the charge are none', async () => {
  assert.deepEqual(asked(await open('wrapped, common pleas')), [null, null, 'Nolle Prossed']);
  /* “Held for” and “Court” on two lines. */
  const job = await open('wrapped, district court');
  assert.deepEqual(asked(job), [null, null, null]);
  await last(job);
  assert.equal(job.s.phase, 'match', job.s.error);
  assert.deepEqual(
    rowsOf(job).map(r => job.openedBy(r.id)),
    [null, null, null],
  );
});
test('of an outcome in words that are not known a case keeps those of a court, and never a name or a number of the case', async () => {
  for (const [printed, kept] of [
    ['Charge Withdrawn', 'Charge Withdrawn'],
    ['Nol Prossed', 'Nol Prossed'],
    ['Probation Without Verdict', 'Probation Without Verdict'],
    ['Remanded to Lower Court', 'Remanded to Lower Court'],
    ['Case Dismissed by Hon. Jane Roe', 'Case Dismissed'],
    ['Charge Withdrawn J. Roe', 'Charge Withdrawn'],
    ['Discharged OTN X 791024-1', 'Discharged'],
    ['Remanded CP-00-CR-0791024-2026', 'Remanded'],
    ['Satisfied, John Doe paid', 'Satisfied'],
    ['Count 1 is withdrawn. New count 2 replaces count 1', 'Count 1 is withdrawn. New count 2 replaces count 1'],
    ['The Commonwealth withdraws Count 1, Terroristic Threats', 'The Commonwealth withdraws Count 1'],
    ['Jane Roe asked for this', ''],
    ['For the charge', ''],
  ])
    assert.equal(outcomeWords(printed), kept, printed);
  assert.ok(outcomeWords('Remanded to Lower Court and '.repeat(20)).length <= 120);
  /* Through the check and into the case. */
  for (const [end, words, says] of [
    ['Remanded to Lower Court', 'Remanded to Lower Court', '“Remanded to Lower Court.”'],
    ['Continued by Roe', '', 'another outcome.'],
  ]) {
    const job = await made([a(CP, 1, '1', { day: WAS, end })]);
    assert.equal(asks(job, 'r1'), end);
    job.asOpen('r1');
    assert.equal(asks(job, 'r1'), null, 'one tap');
    const [x] = batchOf(answer(await last(job)));
    assert.deepEqual(
      x.source.contrary.map(o => o.words),
      [words],
    );
    assert.match(answeredOpen(x.source), new RegExp(`^Docket sheet, page 1: ${says} You answered on`));
  }
});

/* ---- outside the column ---- */
test('an outcome before the day, or on a line of its own over or under the charge, is asked at that charge', async () => {
  const before = await made([a(CP, 1, '1', { day: WAS })], {
    change: x => {
      const [r] = x.charges;
      r.evidence.excerpt = `1 18 § 2701 A1 Simple Assault Withdrawn ${WAS}`;
      r.description = 'Simple Assault Withdrawn';
    },
  });
  assert.deepEqual(asked(before), ['Withdrawn']);
  for (const group of [CP, D])
    for (const [line, said] of [
      ['Withdrawn', 'Withdrawn'],
      ['Disposition: Withdrawn', 'Withdrawn'],
      ['Charge withdrawn by the Commonwealth.', 'Charge withdrawn by the Commonwealth'],
    ])
      for (const top of [-0.014, 0.017]) {
        const job = await made([a(group, 1, '1', { day: WAS }), a(group, 1, '2', { day: WAS })], {
          change: (x, printed) => {
            const [l, y, r] = x.charges[1].evidence.box;
            printed[0].splice(top < 0 ? 1 : 2, 0, [line, [l, y + top, r, y + top + 0.01]]);
          },
        });
        assert.deepEqual(asked(job), [null, said], `${line} ${top}`);
      }
});
test('an outcome that belongs to no charge for certain is a place to look at, with its own words', async () => {
  const at = line => ({
    change: (x, printed) => printed[0].push([line, [0.1, 0.8, 0.4, 0.81]]),
  });
  for (const line of ['Withdrawn', 'All other counts are dismissed.']) {
    const job = await made([a(CP, 1, '1', { day: WAS }), a(CP, 1, '2', { day: WAS })], at(line)),
      said = line.replace(/\.$/, '');
    assert.deepEqual(asked(job), [null, null]);
    assert.equal(places(job, 1), 1);
    const text = screen(job, 1);
    assert.ok(
      text.includes(
        `Look here The page prints “${said}” here. It is not clear for which charge. If a charge is no longer open, skip it. Show it I looked at it`,
      ),
      text,
    );
    assert.doesNotMatch(text, /by hand at this line/);
    /* One tap, and nothing is asked again. */
    job.free(true);
    assert.equal(places(job, 1), 0);
    await last(job);
    assert.equal(job.s.phase, 'match', job.s.error);
  }
  const plain = await made([a(CP, 1, '1', { day: WAS })], at('Printed: 07/20/2026'));
  assert.equal(places(plain, 1), 0);
});
test('on an information each of the usual lines below a count asks, and no act does', async () => {
  assert.deepEqual(asked(await open('below the counts')), [
    'Withdrawn',
    'Charge withdrawn by the Commonwealth',
    'Withdrawn',
    'Charge withdrawn',
    'Nolle prossed',
  ]);
  for (const act of [
    'Alleged act: withdrew money from the account.',
    'withdrew money from the account',
    'Withdrew the money from the account.',
    'Transferred the money to another account.',
    'Moved to the door and struck him.',
    'Merged into traffic without a signal.',
    'Dismissed the child from the room.',
  ])
    for (const more of [{ act }, { below: act }]) {
      const job = await made([a(I, 1, '1', { day: WAS, ...more })]);
      assert.deepEqual(asked(job), [null], act);
      assert.equal(places(job, 1), 0, act);
    }
  /* The end of an act in a new line. */
  const job = await made([
    a(I, 1, '1', { act: 'Alleged act: he caused the money to be', below: 'withdrawn from there' }),
  ]);
  assert.deepEqual([asked(job), places(job, 1)], [[null], 0]);
});

/* ---- sentences about counts ---- */
test('a sentence that a count is withdrawn or replaced is asked at that count, once, in both orders of the pages', async () => {
  const LIST = 'The list of charges, page ';
  for (const [name, want] of [
    ['withdrawn, a', { 1: LIST + '2, says “Count 1 is withdrawn.”', 2: '' }],
    ['withdrawn, b', { 1: LIST + '2, says “The Commonwealth withdraws Count 1, Terroristic Threats.”', 2: '' }],
    [
      'withdrawn, b, last page first',
      { 1: LIST + '1, says “The Commonwealth withdraws Count 1, Terroristic Threats.”', 2: '' },
    ],
    [
      'withdrawn and replaced, c',
      {
        1: LIST + '2, says “Counts 1 and 2 are withdrawn and replaced by count 3.”',
        2: LIST + '2, says “Counts 1 and 2 are withdrawn and replaced by count 3.”',
        3: '',
      },
    ],
  ]) {
    const job = await open(name);
    assert.deepEqual(told(job), want, name);
  }
  /* The words stand at the row, and the last step waits for the answer. */
  const job = await open('withdrawn, b');
  assert.match(
    screen(job, 1),
    /What a page says about this count Page 2 says: “The Commonwealth withdraws Count 1, Terroristic Threats\.” If the charge is no longer open, skip it\./,
  );
  await last(job);
  assert.equal(job.s.phase, 'match', job.s.error);
  answer(job);
  const batch = batchOf(job);
  assert.deepEqual(
    batch.map(b => [b.source.number, b.source.contrary?.map(o => [o.page, o.words])]),
    [
      ['1', [[2, 'The Commonwealth withdraws Count 1']]],
      ['2', undefined],
    ],
  );
  const k = keyOf(rowsOf(job)[0]);
  job.choose(k, { ...job.s.choices[k], open: undefined });
  assert.throws(() => batchOf(job), /Another page says how a charge ended/);
  /* Leaving it out is one tap, and nothing is left to answer. */
  const out = await open('withdrawn, b');
  out.skip(out.s.review.entries[0].id);
  await last(out);
  assert.equal(out.s.phase, 'match', out.s.error);
  assert.deepEqual(
    rowsOf(out).map(r => [r.number, out.contrary(r.id)]),
    [['2', null]],
  );
});
test('a count of which the same sentence says that it goes on is asked about by nobody', async () => {
  const H = (group, page, n) => [group, page, n, '2709', '(a)(1)', 'S', { description: 'Harassment' }],
    T = (group, page, n) => [group, page, n, '3921', '(a)', 'M1', { description: 'Theft By Unlawful Taking' }],
    rows = [a(I, 1, '1'), H(I, 1, '2'), T(I, 1, '3'), H(I2, 2, '2'), T(I2, 2, '3')],
    LIST = 'The list of charges, page 2, says “';
  for (const [note, want] of [
    ['The Commonwealth withdraws Count 1, and Counts 2 and 3 are held for court.', ['1']],
    ['The Commonwealth withdraws Count 1, Simple Assault, and Count 2, Harassment, is held for court.', ['1']],
    ['The motion to dismiss Count 2 is denied.', []],
    ['The Commonwealth withdraws Count 1, Simple Assault, and Count 2, Harassment.', ['1', '2']],
  ]) {
    const job = await made(rows, { notes: { 2: note } });
    assert.deepEqual(
      told(job),
      Object.fromEntries(['1', '2', '3'].map(n => [n, want.includes(n) ? `${LIST}${note.slice(0, -1)}.”` : ''])),
      note,
    );
    /* Only what the sentence says of a count goes with it into the case. */
    assert.deepEqual(
      batchOf(answer(await last(job))).map(b => !!b.source.contrary),
      ['1', '2', '3'].map(n => want.includes(n)),
      note,
    );
  }
});
test('of a line that stands for several counts it is known which of them the sentence names', async () => {
  const rows = [a(I, 1, '1-2', { counts: 2 }), [I2, 2, '3', '2709', '(a)(1)', 'S', { description: 'Harassment' }]];
  for (const [line, numbers] of [
    ['Count 2 is withdrawn.', ['2']],
    ['Counts 1 and 2 are withdrawn.', ['1', '2']],
  ]) {
    const job = await made(rows, { notes: { 2: line } });
    assert.deepEqual(
      job.told('r1').map(o => o.numbers),
      [numbers],
    );
    assert.equal(job.contrary('r1').by.length, 1, 'one question');
  }
});
test('a new count that replaces an old one is offered once, with its own number, in both orders of the pages', async () => {
  for (const [name, on] of [
    ['replaced', 2],
    ['replaced, last page first', 1],
  ]) {
    const job = await open(name),
      open_ = job.s.review.entries.filter(e => e.status === 'pending');
    assert.deepEqual(
      open_.map(e => [e.page, e.values.number]),
      [[on, '2']],
      name,
    );
    assert.match(
      screen(job, on),
      /Page \d says: “Count 1 is withdrawn\. New count 2 replaces count 1\.” If the charge/,
    );
    const batch = batchOf(answer(await last(job)));
    assert.deepEqual(
      batch.map(b => [b.source.number, b.source.apart]),
      [['2', undefined]],
      name,
    );
  }
  /* Another charge of the first paper is still there, so that paper gives the numbers. The new count keeps its own all the same. */
  const beside = await made(
    [a(I, 1, '1'), [I, 1, '3', '2709', '(a)(1)', 'S', { description: 'Harassment' }], a(I2, 2, '2')],
    { notes: { 2: 'Count 1 is withdrawn. New count 2 replaces count 1.' } },
  );
  assert.deepEqual(
    batchOf(answer(await last(beside)))
      .map(b => [b.source.row, b.source.number, b.source.apart])
      .sort(),
    [
      ['r2', '3', undefined],
      ['r3', '2', undefined],
    ],
  );
});
test('of two like counts the one that the sentence names becomes the new count', async () => {
  const H = (group, page, n) => [group, page, n, '2709', '(a)(1)', 'S', { description: 'Harassment' }],
    form = note =>
      made([H(I, 1, '1'), a(I, 1, '3'), a(I, 1, '4'), H(I2, 2, '1'), a(I2, 2, '5'), H(CP, 3, '1'), a(CP, 3, '5')], {
        notes: { 2: note },
      }),
    job = await form('Count 3 is withdrawn. New count 5 replaces count 4.');
  /* Count 3 is the one that is left over, and it is asked about. */
  assert.deepEqual(linksOf(job), { r1: 'r6', r4: 'r6', r3: 'r7', r5: 'r7' });
  assert.match(told(job)['3'], /Count 3 is withdrawn/);
  job.skip('r2');
  assert.deepEqual(
    batchOf(answer(await last(job))).map(b => b.source.number),
    ['1', '5'],
  );
  /* The other way round, and where the new count took the place of both. */
  assert.equal(linksOf(await form('Count 4 is withdrawn. New count 5 replaces count 3.')).r2, 'r7');
  const both = linksOf(await form('Counts 3 and 4 are replaced by count 5.'));
  assert.deepEqual([both.r2, both.r3].filter(Boolean).length, 1);
});
test('such a sentence reaches no count of another case, and none that the paper of another court numbers', async () => {
  const other = await made([a(I, 1, '1'), a(I2, 2, '2', { act: 'x' })], {
    refs: { [I]: ONE_CP, [I2]: TWO },
    notes: { 2: 'Count 1 is withdrawn.' },
  });
  assert.equal(other.endedBy('r1'), '');
  /* Nothing is lost: it is a place to look at on its own page. */
  assert.equal(places(other, 1), 0);
  assert.match(screen(other, 2), /The page prints “Count 1 is withdrawn” here\. It is not clear for which charge\./);
  /* The complaint has an offense 5, and the information speaks of its own count 5. */
  const court = await made([a(C, 1, '5'), [I, 2, '1', '2709', '(a)(1)', 'S', { description: 'Harassment' }]], {
    notes: { 2: 'Count 5 is withdrawn.' },
  });
  assert.equal(court.endedBy('r1'), '');
  assert.equal(places(court, 2), 1);
});

/* ---- pictures ---- */
test('a page that is a picture says once that what stands below its charges was not read, and asks for no tap', async () => {
  const SAYS =
      'On this page only the lines of the charges were read. What stands below them, such as “Withdrawn,” was not, so look for it there.',
    job = await open('pictures');
  for (const page of [1, 2, 3]) {
    for (const e of R.entriesOn(job.s.review, page)) if (e.status === 'pending') job.check(e.id);
    const text = screen(job, page);
    assert.equal(text.split(SAYS).length, 2, `page ${page}: ${text}`);
    assert.equal(places(job, page), 0);
  }
  for (const [name, pages] of [
    ['below the counts', 1],
    ['withdrawn, a', 2],
  ]) {
    const text = await open(name);
    for (const e of text.s.review.entries) if (e.status === 'pending') text.skip(e.id);
    for (let p = 1; p <= pages; p++) assert.doesNotMatch(screen(text, p), /only the lines of the charges were read/);
  }
  const { extraction, printed } = given('pictures');
  /* It comes last, behind a place that a person has to look at: that tap must not leave it above, out of sight. */
  const spot = { reason: 'count_without_readable_statute', evidence: { page: 1, excerpt: 'Harassment' } },
    { job: more } = await start({ ...structuredClone(extraction), candidates: [spot] }, printed);
  assert.match(
    screen(more, 1),
    /Look here .*I looked at it On this page only the lines .+ look for it there\. Add a charge that was missed/,
  );
  /* A picture without a charge says nothing of them. */
  extraction.charges = extraction.charges.filter(r => r.evidence.page !== 3);
  extraction.pages[2].row_ids = [];
  assert.doesNotMatch(screen((await start(extraction, printed)).job, 3), /only the lines of the charges/);
});

/* ---- what two papers say of one charge ---- */
test('a number of the case that a page names only in a note does not make it a page of that case, and the charge is offered once', async () => {
  for (const name of ['number in a note', 'number in a note, last page first']) {
    const job = await open(name);
    assert.deepEqual(linksOf(job), { 'p2-r1': 'p1-r1' });
    assert.match(screen(job, 2), /have no number in common that shows that they are of one case/, name);
  }
});
test('a number that no listed charge has, and a word that differs, stand in the box of what is printed more than once', async () => {
  /* A certified copy gives count 1 the number 12. */
  const rows = n => [a(I, 1, '1', { day: WAS }), a(I2, 2, n, { day: WAS })],
    copy = async n => {
      const job = await made(rows(n));
      assert.deepEqual(linksOf(job), { r2: 'r1' });
      return screen(job, 1);
    };
  assert.match(await copy('12'), /Printed more than once.*Page 2 gives it the number 12\./);
  assert.doesNotMatch(await copy('1'), /gives it the number/);
  /* Two copies of one count, but for one word of the act. */
  const job = await open('one word');
  assert.deepEqual(linksOf(job), { 'p2-r1': 'p1-r1' });
  assert.match(screen(job, 1), /It prints “green” below the count, and page 1 prints “red\.”/);
  const same = await open('one word', [2, 'Alleged act', 'Alleged act: moved the red toy near the hall.']);
  assert.doesNotMatch(screen(same, 1), /below the count, and page/);
});
test('a page that takes something back shows that line beside the outcome, and the question stays', async () => {
  const rows = [a(C, 1, '1'), a(CP, 2, '1', { day: WAS, end: 'Withdrawn' })],
    says = 'The docket sheet, page 2, says “Withdrawn” for this charge.';
  for (const line of [
    'VOID. Disregard this result sheet',
    'Superseded by the sheet of 02/04/2026',
    'Amended docket sheet',
  ]) {
    const job = await made(rows, { notes: { 2: line + '.' } });
    assert.equal(job.endedBy('r1'), says);
    assert.ok(screen(job, 1).includes(`Page 2 also prints: “${line}.”`), screen(job, 1));
    assert.deepEqual(job.alsoOn([2]), [`Page 2 also prints: “${line}.”`]);
    await last(job);
    assert.ok(job.contrary('r1'), 'still asked');
    /* On the page of the charge itself. */
    const one = await made([a(CP, 1, '1', { day: WAS, end: 'Withdrawn' })], { notes: { 1: line + '.' } });
    assert.deepEqual(asked(one), ['Withdrawn']);
    assert.ok(screen(one, 1).includes(`Page 1 also prints: “${line}.”`));
  }
  assert.doesNotMatch(screen(await made(rows, { notes: { 2: 'Printed on 02/04/2026.' } }), 1), /also prints/);
});

/* ---- what is no outcome, and what is one in other words ---- */
test('an act with a verb such as “struck” after the number of the count is no outcome of that count', async () => {
  for (const act of [
    'Count 1 - struck the victim, J. Doe, in the face with a closed fist.',
    'Count 1: struck, kicked and punched the victim.',
    'Offense 1 dropped on the floor.',
    'Count 1 - Smith was struck in the face.',
    'Count 1 - Theft: money was withdrawn from the account.',
    'Found guilty of burglary in 2010, he possessed a firearm.',
    'Guilty knowledge that the goods were stolen.',
    'She had withdrawn the charges one week earlier.',
    'He said that he would drop the charges I filed.',
  ]) {
    const job = await made([a(I, 1, '1', { act })]);
    assert.deepEqual([asked(job), told(job), places(job, 1)], [[null], { 1: '' }, 0], act);
  }
  for (const line of ['Count 1 is struck.', 'Count 1 dropped.', 'Count 1 is stricken by order of the court.']) {
    const job = await made([a(I, 1, '1')], { notes: { 1: line } });
    assert.equal(told(job)[1], `The list of charges, page 1, says “${line.replace(/\.$/, '')}.”`);
  }
});
test('the sentence reaches the count also with the name of the offense in it, or with the outcome before the count', async () => {
  const rows = [a(I, 1, '1'), a(I, 1, '2', { act: 'x' }), a(I2, 2, '2', { act: 'x' })];
  for (const line of [
    'Count 1 (Simple Assault) is withdrawn',
    'Count 1, Simple Assault, is hereby withdrawn',
    'Count 1 - Simple Assault is withdrawn',
    'COUNT 1 - SIMPLE ASSAULT IS WITHDRAWN',
    'The Commonwealth moves to withdraw Count 1',
    'Nolle prosequi is entered as to Count 1',
    'Leave is granted to nolle pros Count 1',
    'WITHDRAWN: Count 1',
    'Count 1 is deleted',
  ]) {
    const job = await made(rows, { notes: { 2: line + '.' } });
    assert.deepEqual(told(job), { 1: `The list of charges, page 2, says “${line}.”`, 2: '' }, line);
    assert.equal(places(job, 2), 0, 'asked once: ' + line);
  }
  /* Of a plea to one count and the end of others, only the others are meant. */
  const plea = await made(rows, { notes: { 2: 'Guilty to count 1, count 2 withdrawn.' } });
  assert.deepEqual(told(plea), {
    1: '',
    2: 'The list of charges, page 2, says “Guilty to count 1, count 2 withdrawn.”',
  });
  /* “Not withdrawn” is no such sentence. “Except” names the count that stays. */
  for (const [line, place] of [
    ['Count 1 is not withdrawn.', 0],
    ['All counts except Count 1 are withdrawn.', 1],
    ['Count 1 goes to trial. All other counts are withdrawn.', 1],
  ]) {
    const job = await made(rows, { notes: { 2: line } });
    assert.deepEqual([told(job), places(job, 2)], [{ 1: '', 2: '' }, place], line);
  }
  /* What a case keeps of it has no name. */
  assert.equal(outcomeWords('Count 1 (Simple Assault) is withdrawn'), 'Count 1 … is withdrawn');
  assert.equal(outcomeWords('Count 1 - Jane Doe is withdrawn'), 'Count 1 … is withdrawn');
  assert.equal(outcomeWords('ADA Roe moves to withdraw Count 1'), '');
});
test('where an amended paper has given the numbers anew, the withdrawn count is not the one that has the number now', async () => {
  const T = more => [I, 1, '1', '2706', '(a)(1)', 'M1', { description: 'Terroristic Threats', ...more }],
    H = (group, page, n) => [group, page, n, '2709', '(a)(1)', 'S', { description: 'Harassment' }],
    rows = [T(), H(I, 1, '2'), H(I2, 2, '1')],
    says = async line => told(await made(rows, { notes: { 2: line } }));
  assert.deepEqual(await says('The Commonwealth withdraws Count 1, Terroristic Threats.'), {
    1: 'The list of charges, page 2, says “The Commonwealth withdraws Count 1, Terroristic Threats.”',
    2: '',
  });
  assert.deepEqual(await says('Count 1 is withdrawn. Former count 2 is now count 1.'), {
    1: 'The list of charges, page 2, says “Count 1 is withdrawn. Former count 2 is now count 1.”',
    2: '',
  });
  /* Without a name nobody knows. The reader shows the line itself, and the words stand at that place. */
  for (const [name, page] of [
    ['numbers given anew', 2],
    ['numbers given anew, last page first', 1],
  ]) {
    const job = await open(name);
    assert.deepEqual(
      job.s.review.entries.filter(e => e.status === 'pending').map(e => job.endedBy(e.id)),
      ['', ''],
      name,
    );
    assert.equal(places(job, page), 1, 'one tap');
    assert.match(
      screen(job, page),
      /Count 1 is withdrawn\. ?It is not clear for which charge\. If a charge is no longer open, skip it\. Show it I looked at it/,
    );
  }
  /* A paper that is not amended speaks of its own count. */
  const own = await made(rows, { notes: { 2: 'Count 1 is withdrawn.' } });
  assert.deepEqual(told(own), { 1: '', 2: 'The list of charges, page 2, says “Count 1 is withdrawn.”' });
});
test('a new count that takes the place of two old ones stays when both are skipped, and no two charges get one number', async () => {
  const both = 'Counts 1 and 2 are withdrawn and replaced by count 3',
    job = await made([a(I, 1, '1'), a(I, 1, '2'), a(I2, 2, '3')], { notes: { 2: both + '.' } });
  assert.deepEqual(told(job), {
    2: `The list of charges, page 2, says “${both}.”`,
    3: `The list of charges, page 2, says “${both}.”`,
  });
  job.skip('r2');
  assert.deepEqual(
    batchOf(answer(await last(job))).map(b => [b.source.number, b.source.apart]),
    [['3', undefined]],
  );
  /* “New count 2”, and the first paper has a count 2 of its own, which is listed too. */
  const H = (group, page, n) => [group, page, n, '2709', '(a)(1)', 'S', { description: 'Harassment' }],
    two = await made([a(I, 1, '1'), H(I, 1, '2'), a(I2, 2, '2'), H(I2, 2, '3')], {
      notes: { 2: 'New count 2 replaces count 1.' },
    });
  assert.doesNotMatch(screen(two, 2), /not on the/);
  assert.deepEqual(
    batchOf(answer(await last(two)))
      .map(b => [b.source.row, b.source.number, b.source.apart])
      .sort(),
    [
      ['r2', '2', undefined],
      ['r3', '2', true],
    ],
  );
});

/* ---- ordinary docket sheets ---- */
test('the entries of a docket sheet ask for no look where each charge is asked about already, and the list goes on over the page', async () => {
  const ENDS = ['Guilty Plea - Negotiated', 'Nolle Prossed', 'Withdrawn'],
    job = await open('entries of a docket sheet');
  assert.deepEqual([asked(job), places(job, 1), places(job, 2)], [ENDS, 0, 0]);
  /* Where a charge is not asked about, the same lines say something. */
  const some = await open('entries of a docket sheet', [
    1,
    '3 / Harassment                                    Withdrawn',
    '3 / Harassment                                    Pending',
  ]);
  assert.deepEqual([asked(some), places(some, 2)], [[...ENDS.slice(0, 2), null], 1]);
  const over = await open('list over the page');
  assert.deepEqual(asked(over), ENDS);
  assert.deepEqual(asked(await open('list, words in two lines')), [ENDS[0], 'Dismissed - Rule 600']);
  /* The reader takes the line under the last row into that row. It speaks of all of them. */
  const last_ = await open('under the last row');
  assert.deepEqual([asked(last_), places(last_, 1)], [[null, null, null], 1]);
  assert.match(screen(last_, 1), /The page prints “All charges withdrawn” here/);
});
test('the whole outcome of two or three lines is asked, and after “open” none of it is left in the description', async () => {
  const job = await open('district court, words in two lines');
  assert.deepEqual(asked(job), [
    'Nolle Prossed',
    'Withdrawn by Commonwealth',
    'Dismissed - Rule 586',
    null,
    'Transferred to Juvenile Court',
  ]);
  for (const e of [...job.s.review.entries]) if (asks(job, e.id)) job.asOpen(e.id);
  assert.deepEqual(asked(job), [null, null, null, null, null], 'one tap each');
  assert.deepEqual(
    job.s.review.entries.filter((_, i) => i !== 3).map(e => e.values.description),
    [
      'Simple Assault',
      'Harassment - Subject Other to Physical Contact',
      'Terroristic Threats',
      'Recklessly Endangering Another Person',
    ],
  );
  await last(job);
  assert.equal(job.s.phase, 'match', job.s.error);
});
test('either answer about an outcome that was written over is the last word about it on the row', async () => {
  for (const [where, row] of [
    ['in its field', a(D, 1, '1', { day: WAS, disposition: 'Withdrawn' })],
    ['at the end of the words', a(CP, 1, '1', { day: WAS, end: 'Withdrawn' })],
    ['below the charge', a(C, 1, '1', { below: 'Disposition: Withdrawn' })],
  ]) {
    const job = await made([row]),
      LEFT = /The page was read as “Withdrawn\.” Without it, the charge would be added as an open one\./;
    job.change('r1', 'disposition', 'Pending');
    assert.match(screen(job, 1), /You wrote “Pending\.” It is still open It was misread/, where);
    assert.doesNotMatch(screen(job, 1), LEFT, where);
    job.asOpen('r1');
    assert.match(screen(job, 1), /You said that this charge is still open\./, where);
    assert.doesNotMatch(screen(job, 1), LEFT, where);
    /* The word of the page written once more, or put back, brings its question back. */
    job.change('r1', 'disposition', 'Withdrawn');
    assert.match(screen(job, 1), /ended: “Withdrawn\.” Skip it, or add it as an open charge/, where);
    job.reset('r1');
    job.change('r1', 'disposition', 'Pending');
    job.misread('r1');
    assert.match(screen(job, 1), /You said that “Withdrawn” was misread\./, where);
    assert.doesNotMatch(screen(job, 1), LEFT, where);
  }
});
test('small things beside an outcome: bail is no paper, a name keeps its capitals, and another column is no note', async () => {
  const bail = await made([a(CP, 1, '1', { day: WAS, end: 'Withdrawn' })], { notes: { 1: 'Bail Revoked' } });
  assert.deepEqual(bail.alsoOn([1]), []);
  const law = await made([a(CP, 1, '1', { day: WAS, end: 'Withdrawn' })], {
    notes: { 1: 'contrary to the Act of December 6, 1972, as amended' },
  });
  assert.deepEqual(law.alsoOn([1]), []);
  const act = who => `Alleged act: struck visitor ${who} in the hall.`,
    names = await made([a(I, 1, '1', { act: act('Quenlot') }), a(I2, 2, '1', { act: act('Veller') })]);
  assert.match(screen(names, 1), /It prints “Veller” below the count, and page 1 prints “Quenlot\.”/);
  const see = await open('number in the other column');
  assert.deepEqual(linksOf(see), { 'p2-r1': 'p1-r1' });
  assert.doesNotMatch(screen(see, 2), /have no number in common/);
});
test('an empty field for the outcome, a choice of outcomes, and charges that go on to trial ask for no look', async () => {
  for (const group of [C, D, CP, I])
    for (const [line, place] of [
      ['Case Disposition:      Disposition Date:', 0],
      ['Disposition:      Disposition Date: 02/03/2026', 0],
      ['Disposition:      Judge: Avery Quenlot', 0],
      ['All charges held for court.', 0],
      ['All charges are waived for court', 0],
      ['Case Status: Pending trial', 0],
      ['Held for Court      Dismissed      Withdrawn', 0],
      ['Case Disposition: Dismissed      Disposition Date: 02/03/2026', 1],
      ['All charges dismissed.', 1],
    ]) {
      const job = await made([a(group, 1, '1')], { notes: { 1: line } });
      assert.deepEqual([asked(job), places(job, 1)], [[null], place], `${group}: ${line}`);
    }
  /* The same words at the charge itself. */
  const at = async line => asked(await made([a(I, 1, '1', { act: line })]));
  assert.deepEqual(await at('Disposition: Disposition Date: 02/03/2026'), [null]);
  assert.deepEqual(await at('Disposition: Judge: Avery Quenlot'), [null]);
  assert.deepEqual(await at('Charge held for court.'), [null]);
  assert.deepEqual(asked(await made([a(D, 1, '1', { day: WAS, end: 'Charge Held for Court' })])), [null]);
});
test('a line about all charges below the list of a docket sheet is a place to look at', async () => {
  const row = '3 / Harassment                                    ',
    job = await open('entries of a docket sheet', [
      1,
      row + 'Withdrawn',
      row + 'Pending',
      'All other charges are withdrawn.',
    ]);
  assert.deepEqual([asked(job).at(-1), places(job, 1)], [null, 1]);
  assert.match(screen(job, 1), /The page prints “All other charges are withdrawn” here/);
});
