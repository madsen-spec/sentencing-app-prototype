/* What a person answers while a file is checked, and what the case keeps of it: a word written over a printed outcome, a second reading of the same file, outcomes that are printed for only some of the counts of a charge, and a line that was listed as another charge.
   Short made-up papers. No person, no number and no act in them is real. The wanted sentences were typed by hand from the made-up papers. */
import { test, assert, server, done } from './review/kit.mjs';
import fs from 'node:fs';
import { C, CP, I, ONE, ONE_CP, applied, paper, start } from './papers-kit.mjs';
import * as Dec from '../src/app/intake/decisions.mjs';
import { openJob } from '../src/app/intake/job.js';
const { buildBatch, dayNow, keyOf, optionsFor, readyRow } = Dec,
  { catalog, begins } = await server.ssrLoadModule('/src/app/intake/lines.js'),
  { answeredOpen, fromPaper } = await server.ssrLoadModule('/src/app/screens/Detail.jsx');
test.after(done);

const D = 'mdj_docket:1',
  REFS = { [C]: ONE, [CP]: ONE_CP, [D]: ONE, [I]: ONE_CP },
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
  end = (group, page, number, word, more = {}) => a(group, page, number, { day: WAS, end: word, ...more }),
  begin = rows => start(...paper(rows, REFS)),
  toLast = async job => {
    for (const e of job.s.review.entries) if (e.status === 'pending') job.check(e.id);
    job.finish(true);
    await job.verify();
    return job.s.phase;
  },
  rowsOf = job => job.s.mapped.projection.charges,
  /* The line and the day for every charge, and an answer where another paper says that it ended. */
  answer = (job, more = {}, on = '2026-12-30') => {
    for (const r of rowsOf(job))
      job.choose(keyOf(r), {
        choice: String(optionsFor(r, catalog(), begins)[0].id),
        date: '2026-02-03',
        ok: true,
        ...(job.contrary(r.id) && { open: true, to: job.boundOf(r), on, ...more }),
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
      origins: Object.fromEntries(Object.entries(job.s.review.instead).map(([read, made]) => [made, read])),
    }),
  said = batch => batch.map(b => (b.source.contrary || []).map(c => `${c.words || 'none'} on ${c.page}`));

/* ---- a word written over a printed outcome ---- */
/* The three places where an outcome can stand: the field that the reader filled, the last words of the charge, and the lines below it. */
const PLACES = {
  'the field of a magisterial docket sheet': [a(D, 1, '1', { day: WAS, disposition: 'Withdrawn' })],
  'the last words of a line of the Court of Common Pleas': [end(CP, 1, '1', 'Withdrawn')],
  'the lines below a charge': [a(C, 1, '1', { below: 'Disposition: Withdrawn' })],
};
for (const [where, rows] of Object.entries(PLACES)) {
  test(`${where}: another word written over it leaves the question, and one tap answers it`, async () => {
    for (const word of ['Pending', 'Held for Court', 'Guilty']) {
      const { job, at } = await begin(rows);
      job.change('r1', 'disposition', word);
      const o = job.issueOf('r1');
      assert.equal(o?.open, true, word);
      assert.equal(o.text, `This page was read as “Withdrawn.” You wrote “${word}.”`);
      assert.notEqual(await toLast(job), 'match', word);
      assert.equal(job.s.error, `Page 1, offense 1: ${o.text}`);
      assert.equal(job.s.row, 'r1');
      job.asOpen('r1');
      assert.equal(job.issueOf('r1'), null, 'one tap');
      assert.deepEqual([at('r1').values.disposition, at('r1').values.description], [null, 'Simple Assault']);
      assert.equal(await toLast(job), 'match', job.s.error);
      const [x] = batchOf(answer(job));
      assert.deepEqual(
        x.source.contrary,
        [{ group: rows[0][0], page: 1, row: 'r1', words: 'Withdrawn', answer: 'open', on: dayNow() }],
        'the printed word, whatever was written',
      );
    }
  });
  test(`${where}: “It was misread” keeps that a person corrected it, and nothing about the page`, async () => {
    const { job, at } = await begin(rows);
    job.change('r1', 'disposition', 'Pending');
    job.misread('r1');
    assert.equal(job.issueOf('r1'), null, 'one tap');
    assert.equal(at('r1').values.disposition, 'Pending');
    assert.equal(job.misreadOf('r1'), 'Withdrawn');
    assert.equal(await toLast(job), 'match', job.s.error);
    assert.equal(job.openedBy('r1'), null);
    job.s.mapped.projection.review.decisions.r1.changed_fields = ['disposition'];
    const [x] = batchOf(answer(job));
    assert.ok(!('contrary' in x.source));
    assert.deepEqual(x.source.edited, { disposition: true });
    assert.match(fromPaper(x.source), /A person corrected the disposition\./);
    assert.doesNotMatch(fromPaper(x.source), /Withdrawn|Pending/);
  });
}
test('a word written over the outcome in the words of the charge itself is asked about too', async () => {
  const over = async word => {
    const f = await begin([end(CP, 1, '1', 'Withdrawn')]);
    f.job.change('r1', 'description', `Simple Assault ${word}`);
    return f;
  };
  for (const word of ['Pending', 'Guilty']) {
    const { job, at } = await over(word);
    assert.equal(job.issueOf('r1')?.text, `This page was read as “Withdrawn.” You wrote “${word}.”`);
    job.asOpen('r1');
    assert.equal(job.issueOf('r1'), null, 'one tap');
    assert.equal(at('r1').values.description, 'Simple Assault');
  }
  const { job } = await over('Pending');
  job.misread('r1');
  assert.equal(job.issueOf('r1'), null);
  assert.equal(await toLast(job), 'match');
  assert.ok(!('contrary' in batchOf(answer(job))[0].source));
  /* A name that was cut short on the page and is written out is no outcome. */
  const { job: long } = await begin([end(CP, 1, '1', 'Withdrawn')]);
  long.change('r1', 'description', 'Simple Assault Attempt Bodily Injury');
  assert.match(long.issueOf('r1')?.text, /^The page says how this charge ended: “Withdrawn\.”/);
  long.asOpen('r1');
  assert.equal(long.s.review.entries[0].values.description, 'Simple Assault Attempt Bodily Injury');
});
const PAGE = word => `The page says how this charge ended: “${word}.” Skip it, or add it as an open charge.`,
  /* One line of a docket sheet whose words end in the outcome, or the same without a column for it and with a line below. */
  words = (description, word) => [end(CP, 1, '1', word, { description })],
  below = (description, word) => [a(C, 1, '1', { description, below: `Disposition: ${word}` })];
test('the words of a charge can end like an outcome: one tap settles it, and they stay as they are', async () => {
  const LICENSE = 'Drive w/suspended/revoked license as condition of ARD/conviction for DUI';
  for (const name of ['Simple Assault Guilty', LICENSE]) {
    for (const rows of [words(name, 'Withdrawn'), below(name, 'Withdrawn')]) {
      const { job, at } = await begin(rows);
      assert.equal(job.issueOf('r1')?.text, PAGE('Withdrawn'), name);
      job.asOpen('r1');
      assert.equal(job.issueOf('r1'), null, 'one tap: ' + name);
      assert.equal(at('r1').values.description, name);
      /* Nor does a correction of its first word make the last one a word of theirs. */
      job.change('r1', 'description', name.replace(/^(\w+)/, '$1,'));
      assert.equal(job.issueOf('r1'), null, name);
      assert.equal(await toLast(job), 'match', job.s.error);
    }
  }
  /* The name that the list has for it, written over a shorter one. */
  const { job, at } = await begin(below('DUS-DUI', 'Withdrawn'));
  job.change('r1', 'description', LICENSE);
  assert.equal(job.issueOf('r1')?.text, PAGE('Withdrawn'));
  job.asOpen('r1');
  assert.equal(job.issueOf('r1'), null, 'one tap');
  assert.equal(at('r1').values.description, LICENSE);
});
test('only another outcome is called theirs: a corrected offense and a shortened outcome leave the question of the page', async () => {
  for (const [read, word, now] of [
    ['Simple Assault', 'Charge Withdrawn', 'Simple Assault - Attempt Charge Withdrawn'],
    ['Simple Assault', 'Case Dismissed', 'Simple Assault - Attempt Case Dismissed.'],
    ['Simple Assault', 'Not Guilty', 'Simple Assault - Attempt Not Guilty'],
    ['Simple Assault Guilty', 'Withdrawn', 'Simple Assault, Guilty Withdrawn'],
    ['Simple Assault', 'Guilty Plea - Negotiated', 'Simple Assault Guilty Plea'],
    /* Both at once, and without the word before it. */
    ['Simple Assault', 'Guilty Plea - Negotiated', 'Simple Assault - Attempt Guilty Plea'],
    ['Simple Assault', 'Not Guilty - Jury Trial', 'Simple Assault - Attempt Not Guilty'],
    ['Simple Assault', 'Charge Withdrawn', 'Simple Assault Withdrawn'],
    ['Simple Assault', 'Case Dismissed', 'Simple Assault - Attempt Dismissed'],
  ]) {
    const { job, at } = await begin(words(read, word));
    job.change('r1', 'description', now);
    assert.equal(job.issueOf('r1')?.text, PAGE(word), now);
    assert.ok(!job.issueOf('r1').misread, now);
    job.asOpen('r1');
    assert.equal(job.issueOf('r1'), null, 'one tap: ' + now);
    assert.doesNotMatch(at('r1').values.description, /withdrawn|dismissed|not guilty|plea/i);
    assert.equal(job.openedBy('r1').outcome, word);
  }
  /* “Guilty” and “Not Guilty” are two outcomes, although one stands in the other. */
  for (const [word, wrote, now] of [
    ['Not Guilty', 'Guilty', 'Simple Assault Guilty'],
    ['Not Guilty', 'Guilty', 'Simple Assault - Attempt Guilty'],
    ['Guilty', 'Not Guilty', 'Simple Assault Not Guilty'],
    ['Not Guilty - Jury Trial', 'Guilty', 'Simple Assault Guilty'],
    ['Charge Withdrawn', 'Pending', 'Simple Assault Pending'],
    ['Guilty Plea - Negotiated', 'Withdrawn', 'Simple Assault Withdrawn'],
  ]) {
    const { job } = await begin(words('Simple Assault', word));
    job.change('r1', 'description', now);
    assert.equal(job.issueOf('r1')?.text, `This page was read as “${word}.” You wrote “${wrote}.”`);
    assert.notEqual(await toLast(job), 'match', now);
    job.asOpen('r1');
    assert.equal(job.issueOf('r1'), null, 'one tap: ' + now);
  }
});
test('a word written behind the outcome goes with it: one tap settles it, and only the words of the charge are left', async () => {
  for (const [read, word, now, left] of [
    ['Simple Assault', 'Withdrawn', 'Simple Assault Withdrawn Pending', 'Simple Assault'],
    [
      'Simple Assault',
      'Charge Withdrawn',
      'Simple Assault - Attempt Charge Withdrawn Pending',
      'Simple Assault - Attempt',
    ],
    ['Simple Assault', 'Not Guilty', 'Simple Assault Dismissed Not Guilty', 'Simple Assault'],
    ['Simple Assault Guilty', 'Withdrawn', 'Simple Assault Guilty Withdrawn.', 'Simple Assault Guilty'],
  ]) {
    const { job, at } = await begin(words(read, word));
    job.change('r1', 'description', now);
    assert.equal(job.issueOf('r1')?.open, true, now);
    job.asOpen('r1');
    assert.equal(job.issueOf('r1'), null, 'one tap: ' + now);
    assert.equal(at('r1').values.description, left);
  }
});
test('an outcome that a person writes where the page prints none goes with one tap too', async () => {
  for (const [now, left] of [
    ['Simple Assault Withdrawn', 'Simple Assault'],
    ['Simple Assault - Attempt Not Guilty', 'Simple Assault - Attempt'],
  ]) {
    const { job, at } = await begin([a(CP, 1, '1', { day: WAS })]);
    job.change('r1', 'description', now);
    assert.match(job.issueOf('r1')?.text, /^The row says how this charge ended/, now);
    job.asOpen('r1');
    assert.equal(job.issueOf('r1'), null, 'one tap: ' + now);
    assert.equal(at('r1').values.description, left);
    assert.equal(await toLast(job), 'match', job.s.error);
    assert.ok(!('contrary' in batchOf(answer(job))[0].source), 'the page printed nothing of the kind');
  }
});
test('capitals make no other word, an empty field answers nothing, and the page is quoted with its own word', async () => {
  for (const [rows, word] of [
    [[end(CP, 1, '1', 'Withdrawn')], 'withdrawn'],
    [[end(CP, 1, '1', 'Withdrawn')], ' WITHDRAWN. '],
    [[a(D, 1, '1', { day: WAS, disposition: 'Withdrawn' })], 'withdrawn'],
    [[a(D, 1, '1', { day: WAS, disposition: 'Withdrawn' })], ''],
    [[a(C, 1, '1', { below: 'Disposition: Withdrawn' })], 'withdrawn'],
  ]) {
    const { job } = await begin(rows);
    job.change('r1', 'disposition', word);
    assert.equal(
      job.issueOf('r1')?.text,
      'The page says how this charge ended: “Withdrawn.” Skip it, or add it as an open charge.',
      word,
    );
    job.asOpen('r1');
    assert.equal(job.issueOf('r1'), null, 'one tap');
  }
});
test('a stroke of the table that was read with an outcome can be taken away, and that is no other outcome', async () => {
  const { job, at } = await begin([a(D, 1, '1', { day: WAS, disposition: '| Withdrawn' })]);
  for (const word of ['Withdrawn', 'withdrawn.', '']) {
    job.change('r1', 'disposition', word);
    assert.equal(job.issueOf('r1')?.text, PAGE('| Withdrawn'), word);
    assert.ok(!job.issueOf('r1').misread, word);
  }
  job.asOpen('r1');
  assert.equal(job.issueOf('r1'), null, 'one tap');
  assert.equal(at('r1').values.disposition, null);
  assert.equal(job.openedBy('r1').outcome, '| Withdrawn');
  job.change('r1', 'disposition', 'Pending');
  assert.equal(job.issueOf('r1')?.text, 'This page was read as “| Withdrawn.” You wrote “Pending.”');
});
test('the answer holds for the charge and the words it was given to, and for no other', async () => {
  const { job } = await begin([end(CP, 1, '1', 'Withdrawn'), end(CP, 1, '2', 'Guilty', { description: 'Harassment' })]),
    asked = () => ['r1', 'r2'].map(id => !!job.issueOf(id));
  job.change('r1', 'disposition', 'Pending');
  job.change('r2', 'disposition', 'Pending');
  job.misread('r1');
  assert.deepEqual(asked(), [false, true], 'the other charge waits for its own answer');
  job.change('r1', 'grade', 'M1');
  assert.deepEqual(asked(), [false, true], 'another field of the charge changes nothing about it');
  job.change('r1', 'disposition', 'pending');
  assert.equal(job.issueOf('r1'), null, 'the same word');
  job.change('r1', 'disposition', 'Held for Court');
  assert.match(job.issueOf('r1')?.text, /You wrote “Held for Court\.”$/, 'another word is asked about again');
  job.asOpen('r1');
  assert.equal(job.issueOf('r1'), null);
  job.change('r1', 'disposition', 'Pending');
  assert.match(job.issueOf('r1')?.text, /You wrote “Pending\.”$/, 'the first answer does not come back by itself');
  job.misread('r1');
  assert.equal(job.openedBy('r1'), null, 'the last answer counts');
  job.reset('r1');
  assert.match(job.issueOf('r1')?.text, /^The page says how this charge ended: “Withdrawn\.”/);
  /* A row that is entered by hand in its place keeps the question and the answer. */
  job.change('r1', 'disposition', 'Pending');
  job.byHand('r1', 1);
  const hand = job.s.row;
  assert.match(job.issueOf(hand)?.text, /You wrote “Pending\.”$/);
  job.misread(hand);
  assert.equal(job.issueOf(hand), null);
  assert.equal(job.openedBy(hand), null);
  /* Skipping is one tap as before. */
  job.skip('r2');
  assert.equal(await toLast(job), 'match', job.s.error);
});
test('nothing says that the page prints what a person wrote', async () => {
  /* Misread, and what they wrote is an end as well: the charge is still held, in words that name the row. */
  const { job } = await begin([end(CP, 1, '1', 'Guilty')]);
  job.change('r1', 'disposition', 'Withdrawn');
  job.misread('r1');
  const ROW = 'The row says how this charge ended: “Withdrawn.” Skip it, or add it as an open charge.';
  assert.equal(job.issueOf('r1')?.text, ROW);
  assert.notEqual(await toLast(job), 'match');
  job.asOpen('r1');
  assert.equal(await toLast(job), 'match');
  const [x] = batchOf(answer(job));
  assert.match(answeredOpen(x.source), /^Docket sheet, page 1: another outcome\. You answered/);
  assert.doesNotMatch(JSON.stringify(x.source), /Guilty|Withdrawn/);
  /* No outcome was read, and a person wrote one. */
  const { job: none } = await begin([a(C, 1, '1')]);
  none.change('r1', 'disposition', 'Withdrawn');
  assert.equal(none.issueOf('r1')?.text, ROW);
  none.asOpen('r1');
  assert.equal(none.issueOf('r1'), null);
  assert.equal(none.openedBy('r1'), null);
  /* The last guard has the reading beside it. */
  const { job: all } = await begin([a(C, 1, '1')]);
  await toLast(all);
  const p = structuredClone(all.s.mapped.projection);
  p.charges[0].disposition = 'Withdrawn';
  assert.equal(Dec.packetIssue(p, all.s.mapped.review.extraction), `Page 1, offense 1: ${ROW}`);
});
test('a word written over the line of a docket sheet does not hide its outcome from the charge that it repeats', async () => {
  /* The scan has another section on the docket sheet, so its line stands apart until somebody corrects it. */
  const make = async () => {
    const f = await begin([a(C, 1, '1'), [CP, 2, '1', '2710', 'A1', 'M2', { day: WAS, end: 'Withdrawn' }]]);
    f.job.change('r2', 'disposition', 'Pending');
    f.job.change('r2', 'section', '2701');
    return f.job;
  };
  let job = await make();
  job.check('r2');
  assert.deepEqual(job.s.review.same.r2?.to, ['r1']);
  assert.equal(job.endedBy('r1'), 'The docket sheet, page 2, says “Withdrawn” for this charge.');
  job = await make();
  job.misread('r2');
  job.check('r2');
  assert.deepEqual(job.s.review.same.r2?.to, ['r1']);
  assert.equal(job.endedBy('r1'), '');
});

test('an outcome that a person wrote for a line of another paper is called their correction, and the case does not quote it', async () => {
  for (const [end, misread] of [
    ['Withdrawn', true],
    [undefined, false],
  ]) {
    const { job } = await begin([a(C, 1, '1'), [CP, 2, '1', '2710', 'A1', 'M2', { day: WAS, ...(end && { end }) }]]);
    job.change('r2', 'disposition', 'Guilty');
    job.change('r2', 'section', '2701');
    if (misread) job.misread('r2');
    job.check('r2');
    assert.deepEqual(job.s.review.same.r2?.to, ['r1']);
    assert.equal(
      job.endedBy('r1'),
      'The docket sheet, page 2, says “Guilty” for this charge, as you corrected it.',
      String(end),
    );
    assert.equal(await toLast(job), 'match', job.s.error);
    const [x] = batchOf(answer(job));
    assert.match(answeredOpen(x.source), /^Docket sheet, page 2: another outcome\. You answered on/);
    assert.doesNotMatch(JSON.stringify(x.source), /Guilty/);
  }
});

/* ---- the reader starts again ---- */
/* readings: what the first and the second reading give as the printed lines. The thread ends once, at the first picture. */
const twice = async (x, readings) => {
  let reads = 0,
    lost = true;
  x.source_sha256 = 'a'.repeat(64);
  const job = openJob({
    paint: () => {},
    reader: {
      close() {},
      ask: async (what, o) =>
        ({
          pages: () => ({ total: x.page_count, thumb: new Uint8Array(4) }),
          read: () => ({
            sha256: 'a'.repeat(64),
            packed: false,
            extraction: structuredClone(x),
            printed: structuredClone(readings[Math.min(reads++, 1)]),
          }),
          page: () => {
            if (!lost) return { bytes: new Uint8Array([255, 216]) };
            lost = false;
            throw Object.assign(new Error('gone'), { code: 'gone' });
          },
          apply: () => applied(o),
        }[what]()),
    },
  });
  await job.add([new File([fs.readFileSync('tests/fixtures/complaint/Packet.pdf')], 'Packet.pdf')], 'file');
  for (let i = 0; i < 100 && job.s.items.some(y => y.state !== 'ready'); i++) await new Promise(r => setTimeout(r, 5));
  await job.read();
  /* Every page was opened, as on the screen (PageView.jsx). */
  x.pages.forEach(p => job.drawn(p.page));
  return { job, again: () => job.picture(1).then(Boolean, () => false), reads: () => reads };
};
test('a second reading with other printed lines begins the check anew, and one that only lacks them does not', async () => {
  const make = () => paper([a(C, 1, '1', { below: 'Disposition: Withdrawn' })], REFS),
    [x, lines] = make(),
    other = structuredClone(lines);
  other[0][1][0] = 'Disposition: Guilty';
  for (const [name, first, second, kept] of [
    ['the same lines', lines, lines, true],
    ['none, twice', null, null, true],
    ['only the first has them', lines, null, true],
    ['only the first has any', lines, [[]], true],
    ['only the second has them', null, lines, false],
    ['other lines', lines, other, false],
  ]) {
    const f = await twice(make()[0], [first, second]);
    f.job.change('r1', 'description', 'my own words');
    assert.equal(await f.again(), kept, name);
    assert.equal(f.reads(), 2, name);
    assert.equal(f.job.s.phase, kept ? 'check' : 'pages', name);
    assert.equal(f.job.s.review?.entries[0].values.description, kept ? 'my own words' : undefined, name);
    assert.equal(
      f.job.s.error,
      kept ? '' : 'The second reading was not the same as the first. Read the pages again.',
      name,
    );
    if (kept) continue;
    await f.job.read();
    assert.equal(f.job.s.phase, 'check', name);
    assert.match(f.job.issueOf('r1')?.text, /“(Withdrawn|Guilty)\.”/, 'what the first reading did not show');
  }
  assert.ok(x);
});
test('what was written and answered is there after the reader started again', async () => {
  const [x, lines] = paper([end(CP, 1, '1', 'Withdrawn'), end(CP, 1, '2', 'Guilty')], REFS),
    f = await twice(x, [lines, lines]);
  for (const id of ['r1', 'r2']) f.job.change(id, 'disposition', 'Pending');
  f.job.misread('r1');
  assert.equal(await f.again(), true);
  assert.equal(f.reads(), 2);
  assert.deepEqual([f.job.issueOf('r1'), !!f.job.issueOf('r2')?.misread], [null, true]);
  f.job.asOpen('r2');
  assert.equal(await toLast(f.job), 'match', f.job.s.error);
  assert.deepEqual(said(batchOf(answer(f.job))), [[], ['Guilty on 1']]);
});

/* ---- outcomes for some of the counts ---- */
const HELD = 'Held for Court',
  tied = async (rows, early = () => {}) => {
    const { job } = await begin(rows);
    early(job);
    assert.equal(await toLast(job), 'match', job.s.error);
    return job;
  };
test('each count of a range keeps the line of its own number, and the notice names the counts', async () => {
  const job = await tied([a(C, 1, '1-2', { counts: 2 }), end(CP, 3, '1', 'Guilty'), end(CP, 3, '2', 'Not Guilty')]),
    SAYS =
      'The docket sheet, page 3, says “Guilty” for 1 of these 2 counts (count 1) and “Not Guilty” for the other (count 2).';
  assert.equal(job.endedBy('r1'), SAYS);
  assert.deepEqual(Dec.openCounts(job.contrary('r1'), 2), [], 'no count is left open');
  assert.throws(() => batchOf(answer(job, { open: false })), /Another page says how a charge ended/);
  const batch = batchOf(answer(job));
  assert.deepEqual(said(batch), [['Guilty on 3'], ['Not Guilty on 3']]);
  assert.equal(
    answeredOpen(batch[1].source),
    'Docket sheet, page 3: “Not Guilty.” You answered on December 30, 2026, that this charge is still open.',
  );
});
test('a quantity under one number: the notice says how many counts ended, and only the open ones can go in', async () => {
  for (const [number, name] of [
    ['1', 'line'],
    ['1-2', 'count'],
  ]) {
    const job = await tied([a(C, 1, number, { counts: 2 }), end(D, 3, '1', HELD), end(D, 3, '2', 'Withdrawn')]),
      [row] = rowsOf(job);
    assert.equal(
      job.endedBy('r1'),
      `The docket sheet, page 3, says “Withdrawn” for 1 of these 2 counts (${name} 2) and “Held for Court” for the other (${name} 1).`,
    );
    const only = Dec.openCounts(job.contrary('r1'), 2);
    assert.deepEqual(only, [1]);
    assert.throws(() => batchOf(answer(job, { open: false })), /Another page says how a charge ended/);
    /* Both. */
    assert.deepEqual(said(batchOf(answer(job))), [[], ['Withdrawn on 3']]);
    /* The open one alone. */
    const batch = batchOf(answer(job, { only }));
    assert.deepEqual(said(batch), [[]]);
    assert.deepEqual([batch[0].source.unit, batch[0].source.quantity, batch[0].source.number], [1, 2, number]);
    assert.equal(Dec.takenOf(row, job.s.choices[keyOf(row)]).length, 1);
    /* Any other choice of counts is none. */
    for (const wrong of [[2], [1, 2], [], [3]])
      assert.throws(() => batchOf(answer(job, { only: wrong })), /still open have changed/, String(wrong));
    /* The answer ends with what it was given to, and then every count waits again. */
    answer(job, { only });
    job.back();
    job.skip('r2');
    job.change('r1', 'counts', '3');
    assert.equal(await toLast(job), number === '1' ? 'match' : job.s.phase);
    if (number !== '1') continue;
    assert.equal(readyRow(rowsOf(job)[0], job.s.choices[keyOf(row)], [{ id: 0 }], job.boundOf(rowsOf(job)[0])), false);
    assert.equal(Dec.takenOf(rowsOf(job)[0], job.s.choices[keyOf(row)]).length, 3);
  }
});
test('three counts, two of them ended: how many and which', async () => {
  const job = await tied([
    a(C, 1, '1-3', { counts: 3 }),
    end(D, 2, '1', 'Withdrawn'),
    end(D, 2, '2', HELD),
    end(D, 2, '3', 'Withdrawn'),
  ]);
  assert.equal(
    job.endedBy('r1'),
    'The docket sheet, page 2, says “Withdrawn” for 2 of these 3 counts (counts 1 and 3) and “Held for Court” for the other (count 2).',
  );
  const only = Dec.openCounts(job.contrary('r1'), 3);
  assert.deepEqual(only, [2]);
  assert.deepEqual(
    batchOf(answer(job, { only })).map(b => b.source.unit),
    [2],
  );
  assert.deepEqual(said(batchOf(answer(job))), [['Withdrawn on 2'], [], ['Withdrawn on 2']]);
});
test('every count ended, or nothing shows which: no part of the charge is offered alone', async () => {
  /* Every count ended the same way: it is said of the charge, and each count keeps its own line. */
  const both = await tied([a(C, 1, '1-2', { counts: 2 }), end(D, 2, '1', 'Withdrawn'), end(D, 3, '2', 'Withdrawn')]);
  assert.deepEqual(said(batchOf(answer(both))), [['Withdrawn on 2'], ['Withdrawn on 3']]);
  assert.deepEqual(Dec.openCounts(both.contrary('r1'), 2), []);
  for (const rows of [
    [end(CP, 2, '5', 'Guilty'), end(CP, 2, '6', 'Withdrawn')],
    [end(CP, 2, null, 'Withdrawn')],
    [end(CP, 2, '1-2', 'Withdrawn')],
  ]) {
    const job = await tied([a(C, 1, '1-2', { counts: 2 }), ...rows]);
    assert.ok(job.contrary('r1'));
    assert.deepEqual(Dec.openCounts(job.contrary('r1'), 2), []);
  }
});
test('where the numbers do not show it, every line stays with every count, as before', async () => {
  const ALL = 'for this charge';
  for (const [name, rows, words] of [
    ['other numbers', [end(CP, 2, '5', 'Guilty'), end(CP, 2, '6', 'Withdrawn')], ['Guilty on 2', 'Withdrawn on 2']],
    ['no numbers', [end(CP, 2, null, 'Guilty'), end(CP, 2, null, 'Withdrawn')], ['Guilty on 2', 'Withdrawn on 2']],
    ['one line for the whole range', [end(CP, 2, '1-2', 'Withdrawn')], ['Withdrawn on 2']],
  ]) {
    const job = await tied([a(C, 1, '1-2', { counts: 2 }), ...rows]);
    assert.ok(job.endedBy('r1').includes(ALL), name);
    assert.doesNotMatch(job.endedBy('r1'), /of these/, name);
    assert.deepEqual(said(batchOf(answer(job))), [words, words], name);
  }
  /* Two counts under one number, and one line for them. */
  const one = await tied([a(C, 1, '1', { counts: 2 }), end(CP, 2, '1', 'Withdrawn')]);
  assert.equal(one.endedBy('r1'), 'The docket sheet, page 2, says “Withdrawn” for this charge.');
  assert.deepEqual(said(batchOf(answer(one))), [['Withdrawn on 2'], ['Withdrawn on 2']]);
});
test('a line that stands for more counts than it has numbers is about the whole charge, and nothing is left out for it', async () => {
  for (const [name, rows, words] of [
    ['one line for three', [end(D, 2, '1', 'Withdrawn', { counts: 3 })], ['Withdrawn on 2']],
    [
      'two lines for three',
      [end(D, 2, '1', 'Withdrawn', { counts: 2 }), end(D, 2, '3', 'Held for Court')],
      ['Withdrawn on 2'],
    ],
    [
      'another paper with a quantity',
      [a(I, 2, '1', { counts: 3, below: 'Disposition: Withdrawn' })],
      ['Withdrawn on 2'],
    ],
  ]) {
    const job = await tied([a(C, 1, '1-3', { counts: 3 }), ...rows]);
    assert.match(
      job.endedBy('r1'),
      /^The (docket sheet|list of charges), page 2, says “Withdrawn” for this charge\.$/,
      name,
    );
    assert.deepEqual(Dec.openCounts(job.contrary('r1'), 3), [], name);
    assert.deepEqual(said(batchOf(answer(job))), [words, words, words], name);
  }
  /* The same for a line that was skipped after another one was listed apart from it. */
  const skipped = await tied([end(CP, 1, '1', 'Guilty', { counts: 2 }), a(I, 2, '1-2', { counts: 2 })], j => {
    j.split('r2');
    j.skip('r1');
  });
  assert.equal(skipped.endedBy('r2'), 'The docket sheet, page 1, which you skipped, says “Guilty” for number 1.');
  assert.deepEqual(Dec.openCounts(skipped.contrary('r2'), 2), []);
});
test('a paper on which one of the lines has no number: the notice names the count that it can name', async () => {
  const job = await tied([a(C, 1, '1-2', { counts: 2 }), end(D, 2, '1', 'Withdrawn'), end(D, 2, null, HELD)]);
  assert.equal(job.endedBy('r1'), 'The docket sheet, page 2, says “Withdrawn” for 1 of these 2 counts (count 1).');
  assert.deepEqual(job.beside('r1')[0].dispositions, [HELD], 'the other line is not lost');
  assert.deepEqual(Dec.openCounts(job.contrary('r1'), 2), [2]);
  assert.deepEqual(said(batchOf(answer(job))), [['Withdrawn on 2'], []]);
  /* And where that line says that a count ended, it can be either of them. */
  const both = await tied([a(C, 1, '1-2', { counts: 2 }), end(D, 2, '1', 'Withdrawn'), end(D, 2, null, 'Guilty')]);
  assert.equal(
    both.endedBy('r1'),
    'The docket sheet, page 2, says “Withdrawn” for 1 of these 2 counts (count 1), and the docket sheet, page 2, says “Guilty” for this charge.',
  );
  assert.deepEqual(Dec.openCounts(both.contrary('r1'), 2), []);
  assert.deepEqual(said(batchOf(answer(both))), [['Withdrawn on 2', 'Guilty on 2'], ['Guilty on 2']]);
});
test('a docket sheet that prints the first numbers beside its own is read by those, and one that speaks of new numbers by none', async () => {
  const job = await tied([
    a(C, 1, '1-2', { counts: 2 }),
    end(CP, 2, '1', 'Withdrawn', { original_number: '2' }),
    end(CP, 2, '2', 'Pending', { original_number: '1' }),
  ]);
  assert.match(job.endedBy('r1'), /“Withdrawn” for 1 of these 2 counts \(count 2\)/);
  const { job: moved } = await start(
    ...paper([a(C, 1, '1-2', { counts: 2 }), end(CP, 2, '1', 'Withdrawn')], REFS, {
      2: 'Former count 2 is now count 1.',
    }),
  );
  assert.equal(moved.endedBy('r1'), 'The docket sheet, page 2, says “Withdrawn” for this charge.');
});
test('a range that a person cuts down to one count keeps nothing of the line about the other', async () => {
  const job = await tied(
    [a(C, 1, '1-2', { counts: 2 }), end(CP, 3, '1', 'Guilty'), end(CP, 3, '2', 'Not Guilty')],
    j => {
      j.change('r1', 'number', '1');
      j.change('r1', 'counts', '1');
    },
  );
  assert.equal(job.endedBy('r1'), 'The docket sheet, page 3, says “Guilty” for this charge.');
  assert.deepEqual(said(batchOf(answer(job))), [['Guilty on 3']]);
});

/* ---- a line listed as another charge, and the first one skipped ---- */
test('the outcome on a line that was skipped is still asked about for the same number, and only then', async () => {
  const rows = [end(CP, 1, '1', 'Guilty'), a(I, 2, '1')],
    apart = (more = () => {}, l = rows) =>
      tied(l, j => {
        j.split('r2');
        j.asOpen('r1');
        more(j);
      }),
    job = await apart(j => j.skip('r1'));
  assert.deepEqual(
    rowsOf(job).map(r => r.id),
    ['r2'],
  );
  assert.equal(job.endedBy('r2'), 'The docket sheet, page 1, which you skipped, says “Guilty” for number 1.');
  assert.throws(() => batchOf(answer(job, { open: false })), /Another page says how a charge ended/);
  assert.deepEqual(batchOf(answer(job))[0].source.contrary, [
    { group: CP, page: 1, row: 'r1', words: 'Guilty', answer: 'open', on: '2026-12-30' },
  ]);
  /* The other line goes in as well: each has its own answer. */
  assert.equal((await apart()).endedBy('r2'), '');
  /* Another number, and an outcome that is none. */
  assert.equal((await apart(j => (j.change('r2', 'number', '4'), j.skip('r1')))).endedBy('r2'), '');
  assert.equal((await apart(j => j.skip('r1'), [end(CP, 1, '1', HELD), a(I, 2, '1')])).endedBy('r2'), '');
  /* A line that nobody listed on its own is skipped with its charge. */
  const { job: plain } = await begin([a(C, 1, '1'), end(CP, 2, '1', 'Withdrawn'), a(C, 1, '2')]);
  plain.split('r2');
  plain.skip('r2');
  assert.equal(plain.endedBy('r1'), '');
});
