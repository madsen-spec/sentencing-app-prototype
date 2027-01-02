/* The end of an import and of the intake form: which pages one tap confirms, the line that stands chosen, what a charge still lacks, and the names that charges from a paper carry afterwards.
   The papers are short and made up. No person, no number and no act in them is real. */
import { test, assert, server, done, flat } from './review/kit.mjs';
import { reader } from '../tools/words.mjs';
import { h, render } from 'preact';
import { C, D, paper, start } from './papers-kit.mjs';
import * as Dec from '../src/app/intake/decisions.mjs';
import { isDone } from '../src/app/intake/review.mjs';
const { boundTo, dayNow, keyOf, lackOf, optionsFor, readyRow, withLine } = Dec,
  S = await server.ssrLoadModule('/src/app/store.js'),
  { catalog, begins } = await server.ssrLoadModule('/src/app/intake/lines.js'),
  { Match } = await server.ssrLoadModule('/src/app/intake/Match.jsx'),
  { Check } = await server.ssrLoadModule('/src/app/intake/Check.jsx'),
  Form = await server.ssrLoadModule('/src/app/form/charges.mjs');
/* It brings the small page that the screens are drawn on. */
await reader(server);
const EMPTY = structuredClone(S.state.current);
test.after(done);

const DAY = '2026-02-03',
  simple = (n, more = {}) => [C, 1, n, '2701', '(a)(1)', 'M2', more],
  /* The checked charges of a short paper, on the last step. early: what a person does before the check of the pages. */
  last = async (rows, early = () => {}, [x, printed] = paper(rows)) => {
    const { job } = await start({ ...x, flags: [] }, printed);
    early(job);
    for (let i = 0; i < 40 && !isDone(job.s.review, job.s.reading.extraction); i++) {
      const e = job.s.review.entries.find(y => y.status === 'pending');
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
  open = () => {
    Object.assign(S.state, {
      ready: true,
      cases: [],
      loose: [],
      current: { ...structuredClone(EMPTY), id: 'case-' + Math.random(), charges: [] },
    });
  },
  /* The last step, or the check of the pages, as it is drawn. */
  draw = (job, view = Match) => {
    open();
    const root = document.createElement('div'),
      all = [],
      walk = n => {
        if (n.nodeType === 1) all.push(n);
        n.childNodes.forEach(walk);
      },
      words = n => (n.nodeType === 3 ? n.data : n.childNodes.map(words).join('')),
      is = (n, k) => (n[k] !== undefined ? n[k] : n.attrs[k] !== undefined);
    render(
      h(view, {
        job,
        target: S.intakeTarget(),
        earlier: '',
        known: S.alreadyIn,
        partly: S.partlyIn,
        onCommit() {},
      }),
      root,
    );
    walk(root);
    const under = (n, tag) => (n.localName === tag ? [n] : n.childNodes.flatMap(c => under(c, tag))),
      foot = under(root, 'footer')[0],
      inputs = type => all.filter(n => n.localName === 'input' && (n.type || n.attrs.type) === type);
    return {
      all,
      words,
      text: flat(words(root)),
      legends: all.filter(n => n.localName === 'legend').map(n => flat(words(n))),
      /* Whether each line that is offered stands chosen. */
      lines: inputs('radio').map(n => !!is(n, 'checked')),
      days: inputs('date'),
      boxes: inputs('checkbox'),
      /* The line above the main button. */
      foot: flat(
        foot.childNodes
          .filter(n => n.localName === 'p')
          .map(words)
          .join(' | '),
      ),
      /* What the list above the last boxes says: [[task, the charges, what their buttons are called], …]. */
      lacks: under(root, 'dl').flatMap(l =>
        l.childNodes.map(d => [
          flat(words(under(d, 'dt')[0])),
          under(d, 'button').map(b => flat(words(b))),
          under(d, 'button').map(b => b.attrs['aria-label']),
        ]),
      ),
      off: n => !!is(n, 'disabled'),
      do: (n, what, value) => {
        Object.assign(n, value);
        n.on[what].forEach(f => f.call(n, { type: what, currentTarget: n, target: n }));
      },
    };
  };

/* ---- the names in the case ---- */
test('the last step says what the charges will be called', async () => {
  const says = async rows =>
    /Each keeps .+?(?=\s\d of them|\s*(The next step|Every charge))/.exec(draw(await last(rows)).text)[0];
  assert.equal(
    await says([simple('1', { counts: 2 })]),
    'Each keeps the number that the complaint prints and is named by it, such as “Complaint offense 1, count 1 of 2”. A later information can number them differently.',
  );
  assert.equal(
    await says([['information:1', 1, '3', '2701', '(a)(1)', 'M2', { quantity_basis: 'numbered_count' }]]),
    'Each keeps the number that the information prints and is named by it, such as “Information count 3”.',
  );
  assert.equal(
    await says([simple('1'), [D, 2, '6', '2705', '', 'M2', { description: 'Recklessly Endangering Another Person' }]]),
    'Each keeps the number that the complaint prints and is named by it, such as “Complaint offense 1”. A later information can number them differently. A charge from another paper is named by that paper.',
  );
});

/* ---- the pages ---- */
test('one tap confirms only pages that were opened, and says how many are left to look through', async () => {
  const [x, printed] = paper([simple('1')]),
    /* Behind the complaint stand four pages without a charge. */
    more = [2, 3, 4, 5].map(page => ({ ...x.pages[0], page, row_ids: [], group: undefined, kind: undefined })),
    { job } = await start({ ...x, flags: [], page_count: 5, pages: [...x.pages, ...more] }, [
      ...printed,
      ...more.map(() => []),
    ]),
    foot = () => draw(job, Check).foot;
  job.s.seen = [];
  job.drawn(1);
  assert.equal(foot(), '1 charge, 1 count | 1 charge to check on this page.');
  job.check('r1');
  job.finish();
  assert.deepEqual([job.s.review.pages, job.s.page], [[1], 2]);
  assert.equal(foot(), '1 charge, 1 count | 4 pages left. Look for a missed charge.');
  /* Page 2 is on the screen, page 4 was opened too, and nobody saw page 3 or page 5. */
  job.drawn(2);
  job.drawn(4);
  job.drawn(4);
  assert.deepEqual(job.s.seen, [1, 2, 4]);
  assert.match(draw(job, Check).text, /I checked pages 2 and 4, which I opened/);
  job.finish(true);
  assert.deepEqual([job.s.review.pages, job.s.page], [[1, 2, 4], 3]);
  job.finish(true);
  assert.deepEqual(job.s.review.pages, [1, 2, 4], 'a page that is not drawn yet');
  assert.doesNotMatch(draw(job, Check).text, /which I opened/);
  job.finish();
  assert.equal(foot(), '1 charge, 1 count | Last page. Look for a missed charge.');
  /* A paper of one page has no such line, as before. */
  const { job: lone } = await start({ ...paper([simple('1')])[0], flags: [] }, printed);
  lone.check('r1');
  assert.equal(draw(lone, Check).foot, '1 charge, 1 count');
  /* Another reading begins with no page opened. */
  await job.read();
  assert.deepEqual(job.s.seen, []);
});

/* ---- the line that stands chosen ---- */
test('the one line that fits stands chosen, and nothing goes in without the box', async () => {
  const job = await last([simple('1')]),
    [r] = rowsOf(job),
    id = String(optionsFor(r, catalog(), begins)[0].id);
  assert.equal(optionsFor(r, catalog(), begins).length, 1);
  let p = draw(job);
  assert.deepEqual(p.lines, [true]);
  assert.deepEqual(p.legends, ['The only line of the list that fits:']);
  /* The screen alone writes nothing down. */
  assert.deepEqual(job.s.choices, {});
  assert.ok(p.off(p.boxes[0]), 'not before there is a day');
  p.do(p.days[0], 'input', { value: DAY });
  assert.deepEqual(job.s.choices[keyOf(r)], { choice: '', date: DAY, ok: false }, 'nobody confirmed the line yet');
  assert.equal(readyRow(r, job.s.choices[keyOf(r)], optionsFor(r, catalog(), begins)), false);
  p = draw(job);
  assert.ok(!p.off(p.boxes[0]));
  p.do(p.boxes[0], 'change', { checked: true });
  assert.deepEqual(job.s.choices[keyOf(r)], { choice: id, date: DAY, ok: true });
  assert.ok(readyRow(r, job.s.choices[keyOf(r)], optionsFor(r, catalog(), begins)));
});
test('a doubt that comes up after the day was entered takes the line back, and the day stays', async () => {
  /* The docket sheet lists another charge. A person then says that it is the same one, so the two papers differ. */
  const job = await last([
      simple('1'),
      [D, 2, '4', '2705', '', 'M2', { description: 'Recklessly Endangering Another Person' }],
    ]),
    p = draw(job);
  assert.deepEqual(p.lines, [true, true]);
  p.do(p.days[0], 'input', { value: DAY });
  job.back();
  job.reset('r2');
  job.join('r2', 'r1');
  for (const n of [1, 2]) {
    job.goto(n);
    job.areas();
    job.finish();
  }
  await job.verify();
  assert.equal(job.s.phase, 'match', job.s.error);
  const q = draw(job);
  assert.match(q.text, /The docket sheet, page 2, has section 2705/);
  assert.deepEqual(
    [q.lines, q.legends, q.days[0].value ?? q.days[0].attrs.value],
    [[false], ['Which line is it?'], DAY],
  );
});
test('a day that the row prints leaves the box alone to be ticked, and it writes the line down', async () => {
  const job = await last([simple('1', { offense_date: '02/03/2026' })]),
    p = draw(job);
  assert.ok(!p.off(p.boxes[0]));
  p.do(p.boxes[0], 'change', { checked: true });
  const [r] = rowsOf(job);
  assert.equal(job.s.choices[keyOf(r)].choice, String(optionsFor(r, catalog(), begins)[0].id));
});
test('where more than one line fits, or something read speaks for another one, nothing stands chosen', async () => {
  const none = async (rows, early, legend = 'Which line is it?') => {
    const p = draw(await last(rows, early));
    assert.ok(p.lines.length > 0, 'a line is offered');
    assert.ok(
      p.lines.every(on => !on),
      p.text,
    );
    assert.equal(p.legends[0], legend);
  };
  /* Several lines with the same subsection and grade. */
  await none([[C, 1, '1', '3929', '(a)(1)', 'F3', {}]]);
  /* A docket sheet of the same case has another grade. */
  await none([simple('1'), [D, 2, '1', '2701', 'A1', 'M1', { day: '02/03/2026' }]]);
  /* The page names no subsection, and the list has three of the same grade beside the line without one. */
  await none([[C, 1, '1', '4111', '', 'M2', {}]]);
  /* The page was read as an attempt, and a person took that away. */
  await none([simple('1', { inchoate: 'Attempt' })], job => job.change('r1', 'inchoate', ''));
});
test('withLine changes nothing where a person chose, where there is doubt, or where the number of lines is not one', () => {
  const one = [{ id: 7 }],
    two = [{ id: 7 }, { id: 8 }];
  assert.deepEqual(withLine(undefined, one), { choice: '7' });
  assert.deepEqual(withLine({ choice: '', date: DAY, ok: false }, one), { choice: '7', date: DAY, ok: false });
  for (const [pick, l, doubt] of [
    [{ choice: '9' }, one],
    [undefined, one, true],
    [undefined, []],
    [{ choice: '', date: DAY }, two],
  ])
    assert.equal(withLine(pick, l, doubt), pick);
});

/* ---- what a charge still needs ---- */
/* Every way to pick one of each. */
const all = o => Object.entries(o).reduce((l, [k, vs]) => l.flatMap(x => vs.map(v => ({ ...x, [k]: v }))), [{}]);
test('lackOf names nothing exactly where a charge is ready, and otherwise the first thing that is open', () => {
  const base = { id: 'r1', group: C, evidence: { page: 1 } },
    contrary = { said: 'x', by: [] };
  let ready = 0;
  for (const o of all({
    printed: ['', '02/03/2026', 'February'],
    choice: [undefined, '', '7', '9'],
    date: [undefined, '', DAY, '2026-02-04', '2062-02-03', '2019-02-03'],
    ok: [false, true],
    options: [[], [{ id: 7 }], [{ id: 7 }, { id: 9 }]],
    ends: [false, true],
    answer: ['none', 'open', 'closed', 'older'],
  })) {
    const row = { ...base, offense_date: o.printed },
      bound = o.ends ? boundTo(row, 'a', contrary) : '',
      pick = {
        choice: o.choice,
        date: o.date,
        ok: o.ok,
        ...{
          none: {},
          open: { open: true, to: bound },
          closed: { open: false, to: bound },
          older: { open: true, to: 'b' },
        }[o.answer],
      },
      lack = lackOf(row, pick, o.options, bound),
      now = readyRow(row, pick, o.options, bound);
    assert.equal(lack === '', now, JSON.stringify([o, lack]));
    ready += now;
    if (o.ends && o.answer !== 'open') assert.equal(lack, 'ends');
    else if (!o.options.length) assert.equal(lack, 'none');
    else if (!o.options.some(e => String(e.id) === o.choice)) assert.equal(lack, 'line');
    else if (o.printed === 'February' || (!o.printed && ![DAY, '2026-02-04'].includes(o.date)))
      assert.equal(lack, 'day');
    else assert.equal(lack, now ? '' : 'box');
  }
  assert.ok(ready > 0);
  assert.equal(lackOf(base, undefined, []), 'none');
  assert.equal(lackOf(base, undefined, [{ id: 7 }]), 'line');
});
test('the same for a count of the intake form', () => {
  const list = catalog(),
    at = (cite, cls) => list.find(e => flat(e.cite).startsWith(cite) && e.cls === cls),
    line = at('18 Pa.C.S. § 2701(a)(1)', 'M-2'),
    /* The list has no step down for an attempt here. */
    whole = list.find(e => !begins(e) && !/Inchoate/.test(e.cite));
  const seen = new Set();
  for (const o of all({
    line: [null, line, whole],
    form: [undefined, '', 'listed', 'attempt'],
    differs: [false, true],
    date: ['', '02/03/2026', '2/2026', '01/01/2062'],
    cite: ['18 Pa.C.S. § 2701(a)(1)', '18 Pa.C.S. § 2705'],
  })) {
    const x = { row: 'c1', n: '1', date: o.date, cite: o.cite, grade: 'M2', event: '', desc: '' },
      pick = { form: o.form, differs: o.differs },
      lack = Form.lackOf(x, pick, o.line, () => '', list);
    seen.add(lack);
    assert.equal(
      lack === '',
      Form.ready(x, pick, o.line, () => '', list),
      JSON.stringify([o, lack]),
    );
    if (o.date !== '02/03/2026') assert.equal(lack, 'entry');
    else if (!o.line) assert.equal(lack, 'line');
    else if (!o.form || (o.form === 'attempt' && o.line === whole)) assert.equal(lack, 'form');
  }
  assert.deepEqual([...seen].sort(), ['', 'differs', 'entry', 'form', 'line']);
});
test('the line at the bottom counts the charges that the list above the boxes names', async () => {
  const job = await last([
      simple('1'),
      [C, 1, '2', '3929', '(a)(1)', 'F3', {}],
      simple('3', { offense_date: '02/03/2026' }),
      [C, 1, '4', '9999', '(z)', 'M2', {}],
      simple('5'),
      [D, 2, null, '2705', '', 'M2', { description: 'Recklessly Endangering Another Person' }],
    ]),
    rows = rowsOf(job),
    done = (r, more) =>
      job.choose(keyOf(r), {
        choice: String(optionsFor(r, catalog(), begins)[0].id),
        date: DAY,
        ok: true,
        ...more,
      });
  let p = draw(job);
  assert.equal(p.foot, '6 charges to finish. Show the next');
  assert.deepEqual(p.lacks, [
    ['Correct it or skip it', ['Offense 4'], ['Offense 4: correct it or skip it']],
    ['Choose the line', ['Offense 2'], ['Offense 2: choose the line']],
    [
      'Enter the day',
      ['Offense 1', 'Offense 5', 'Recklessly Endangering Another Person'],
      ['Offense 1: enter the day', 'Offense 5: enter the day', 'Recklessly Endangering Another Person: enter the day'],
    ],
    ['Compare it with the page', ['Offense 3'], ['Offense 3: compare it with the page']],
  ]);
  assert.match(p.text, /No day was read for this charge\. Enter it from the page\./);
  /* One charge after the other is settled, and both places say the same number. */
  for (const r of [rows[0], rows[1], rows[2], rows[4]]) {
    done(r);
    p = draw(job);
    assert.equal(p.foot.split(' ')[0], String(p.lacks.flatMap(l => l[1]).length));
  }
  assert.equal(p.foot, '2 charges to finish. Show the next');
  /* One is left: the line names what it is, and there is no list. */
  await job.skipLast(rows[3].id);
  p = draw(job);
  assert.equal(p.foot, 'The day of the offense is missing. Show it');
  assert.deepEqual(p.lacks, []);
  done(rowsOf(job).at(-1), { ok: false });
  assert.equal(draw(job).foot, 'The charge is not compared with the page yet. Show it');
  done(rowsOf(job).at(-1));
  assert.equal(draw(job).foot, 'Two boxes are left to tick. Show them');
  job.be({ person: true });
  assert.equal(draw(job).foot, 'One box is left to tick. Show it');
  job.be({ counsel: true });
  /* Only a screen reader hears this. */
  assert.equal(draw(job).foot, 'Ready to add 5 counts.');
  assert.equal(draw(job).all.find(n => n.attrs.id === 'ci-lack').attrs.class, 'sr');
});
test('the question about two cases comes before the charges, and after the answer they are counted', async () => {
  const [x, printed] = paper([simple('1'), ['charge_list:1', 2, '1', '2705', '', 'M2', {}]], {
      'complaint:1': { otn: ['X 123456-7'] },
      'charge_list:1': { otn: ['X 765432-1'] },
    }),
    job = await last([], undefined, [x, printed]);
  assert.match(draw(job).text, /These charges are of two cases\./);
  assert.equal(draw(job).foot, 'Answer the question about two cases at the top first. Go there');
  job.keepTogether(true);
  assert.equal(draw(job).foot, '2 charges to finish. Show the next');
});
test('the offer to use one day for the others stands in the first charge that has a day', async () => {
  const job = await last([simple('1'), simple('2'), simple('3')]),
    offer = (p = draw(job)) =>
      p.all
        .filter(n => n.localName === 'button' && /Use the same day/.test(p.words(n)))
        .map(n => [n.parentNode.attrs.id, flat(p.words(n)), n]),
    days = () => rowsOf(job).map(r => job.s.choices[keyOf(r)]?.date || '');
  assert.deepEqual(offer(), []);
  let p = draw(job);
  /* The year is not typed in full yet. */
  p.do(p.days[1], 'input', { value: '0002-02-03' });
  assert.deepEqual(offer(), []);
  p.do(p.days[1], 'input', { value: DAY });
  assert.deepEqual(
    offer().map(l => l.slice(0, 2)),
    [['match-1', 'Use the same day for the other 2 charges']],
  );
  p = draw(job);
  p.do(offer(p)[0][2], 'click');
  assert.deepEqual(days(), [DAY, DAY, DAY]);
  assert.deepEqual(offer(), []);
});
test('a charge that was skipped on the last step comes back with its line, its day and its tick', async () => {
  const job = await last([simple('1'), simple('2'), simple('3'), simple('4')]),
    ids = () => rowsOf(job).map(r => r.id),
    said = () => JSON.stringify([job.s.review, job.s.mapped.projection.charges]),
    /* What stands in the list: a charge by its heading, or the line of one that was skipped. */
    list = () => {
      const p = draw(job);
      return p.all
        .filter(n => n.localName === 'li' && /^ci-(match|away)/.test(n.attrs.class))
        .map(n => (/away/.test(n.attrs.class) ? flat(p.words(n)) : n.attrs.id));
    },
    LINE = 'Skipped: Simple Assault, page 1 Take it in again';
  for (const r of rowsOf(job)) {
    const id = String(optionsFor(r, catalog(), begins)[0].id);
    job.choose(keyOf(r), { choice: id, date: DAY, ok: true });
  }
  const all = structuredClone(job.s.choices),
    before = said();
  await job.skipLast('r2');
  await job.skipLast('r3');
  assert.deepEqual(ids(), ['r1', 'r4']);
  assert.deepEqual(list(), ['match-0', LINE, LINE, 'match-1']);
  /* The first comes back, and the one that was skipped after it stays out. */
  await job.takeAgain('r2');
  assert.deepEqual(ids(), ['r1', 'r2', 'r4']);
  assert.deepEqual(list(), ['match-0', 'match-1', LINE, 'match-2']);
  assert.equal(draw(job).foot, 'Two boxes are left to tick. Show them', 'nothing of it is asked again');
  await job.takeAgain('r3');
  assert.deepEqual(job.s.choices, all);
  assert.equal(said(), before);
  assert.deepEqual(job.s.skipped, []);
  /* A second tap does nothing. */
  await job.takeAgain('r3');
  assert.equal(said(), before);
  /* A change of the check ends the offer. What was skipped comes back on its page, as before. */
  await job.skipLast('r2');
  job.back();
  job.reopen('r3');
  assert.deepEqual(job.s.skipped, []);
});
test('a note at the top that keeps every charge out comes first, and two papers with one number are told apart', async () => {
  /* Two charges of one paper with the same number. */
  const job = await last([simple('1'), [C, 1, '1', '2705', '', 'M2', {}]]),
    p = draw(job);
  assert.equal(p.foot, 'Settle the note at the top first. Go there');
  assert.deepEqual(p.lacks, []);
  const two = draw(await last([simple('1'), ['charge_list:1', 2, '1', '2705', '', 'M2', {}]]));
  assert.deepEqual(two.lacks[0][1], ['Offense 1, page 1', 'Offense 1, page 2']);
});
