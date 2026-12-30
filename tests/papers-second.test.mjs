/* What a second check of December 30, 2026 found in the way a line of a later paper is given to a charge. Each test is one of its points: first the wrong answer that was certain, then the charge that vanished, then what a page prints and draws around a charge. All of it is made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { C, CP, I, ONE, ONE_CP, links, linksOf, paper, settle, start } from './papers-kit.mjs';
import { factsOf } from '../src/app/intake/printed.mjs';
import { isDone, looseOn, openOn, sawLoose } from '../src/app/intake/review.mjs';

const D = 'mdj_docket:1',
  I2 = 'charge_list:2',
  REFS = { [C]: ONE, 'complaint:2': ONE, [I]: ONE_CP, [I2]: ONE_CP, [CP]: ONE_CP, [D]: ONE },
  WAS = '02/03/2026',
  THEN = '03/09/2026',
  LAST = '03/21/2026',
  HELD = 'Held for Court',
  /* offense: [section, subsection on a form, on a docket sheet, grade, words, title] */
  O = {
    simple: ['2701', '(a)(1)', 'A1', 'M2', 'Simple Assault'],
    harass: ['2709', '(a)(1)', 'A1', 'S', 'Harassment'],
    grave: ['2702', '(a)(1)', 'A1', 'F1', 'Aggravated Assault'],
    weapon: ['2702', '(a)(4)', 'A4', 'F2', 'Aggravated Assault'],
    burglary: ['3502', '(a)(2)', 'A2', 'F1', 'Burglary'],
    keeping: ['3925', '(a)', 'A', 'M1', 'Receiving Stolen Property'],
    damage: ['3304', '(a)(5)', 'A5', 'M3', 'Criminal Mischief'],
    retail: ['3929', '(a)(1)', 'A1', 'M1', 'Retail Theft'],
    selling: ['780-113', '(a)(30)', 'A30', 'F', 'Possession With Intent to Deliver', '35'],
    having: ['780-113', '(a)(16)', 'A16', 'M', 'Possession of a Controlled Substance', '35'],
    pipes: ['780-113', '(a)(32)', 'A32', 'M', 'Possession of Drug Paraphernalia', '35'],
  },
  a = (group, page, number, what, { sub, grade, section, ...more } = {}) => {
    const [s, form, sheet, g, description, title = '18'] = O[what];
    return [
      group,
      page,
      String(number),
      section || s,
      sub ?? (/docket/.test(group) ? sheet : form),
      grade === undefined ? g : grade,
      { title, description, ...more },
    ];
  },
  on = rows => links(paper(rows, REFS)),
  begin = rows => start(...paper(rows, REFS)),
  struck = name => ({ act: `The defendant did strike ${name} with a closed fist` }),
  hurt = name => ({ act: `did cause bodily injury to ${name}` }),
  sheet = (page, number, what, end, more) => a(CP, page, number, what, { day: WAS, end, ...more }),
  first = (page, number, what, end, more) => a(D, page, number, what, { day: WAS, end, ...more }),
  /* The lawyer skips what a paper says is withdrawn, checks the rest, and gives the list to the case. */
  taken = async rows => {
    const { job } = await begin(rows);
    for (const e of [...job.s.review.entries])
      if (e.status === 'pending' && /“Withdrawn”/.test(job.endedBy(e.id) || '')) job.skip(e.id);
    settle(job);
    await job.verify();
    return job.s.mapped?.projection.charges.map(c => c.section + c.subsection);
  };

test('one misread section on the complaint does not cross the outcomes of two like counts', async () => {
  for (const ocr of [true, false])
    for (const bad of ['r1', 'r2']) {
      const count = (number, name) =>
          a(C, 1, number, 'simple', {
            ...struck(name),
            flags: ocr ? ['ocr'] : [],
            ...(bad === 'r' + number && { section: '2707' }),
          }),
        { job } = await begin([
          count(1, 'Jane Doe'),
          count(2, 'John Roe'),
          sheet(2, 1, 'simple', 'Guilty'),
          sheet(2, 2, 'simple', 'Nolle Prossed'),
        ]);
      if (ocr) assert.deepEqual(linksOf(job), { r3: 'r1', r4: 'r2' }, `${bad} misread, before anybody corrects it`);
      job.change(bad, 'section', '2701');
      job.check('r1');
      job.check('r2');
      const now = linksOf(job),
        told = `${bad} misread, ${ocr ? 'a scan' : 'printed'}: ${JSON.stringify(now)}`;
      assert.match(now.r3 || '', /^r1$|^r1 or r2$|^r2 or r1$/, told);
      assert.match(now.r4 || '', /^r2$|^r1 or r2$|^r2 or r1$/, told);
    }
});

test('a charge under another subsection is no repeat of one that was withdrawn', async () => {
  const drugs = [
      a(C, 1, 1, 'selling', { act: 'The defendant did possess cocaine packaged for sale', day: WAS }),
      a(C, 1, 2, 'pipes', { act: 'The defendant did have glassine bags', day: WAS }),
      first(2, 1, 'selling', 'Withdrawn'),
      first(2, 2, 'pipes', HELD),
      a(I, 3, 1, 'having', { act: 'did knowingly possess a controlled substance, to wit, cocaine', day: WAS }),
      a(I, 3, 2, 'pipes', { act: 'did possess drug paraphernalia, to wit, glassine bags', day: WAS }),
    ],
    assault = [
      a(C, 1, 1, 'grave', { ...struck('Jane Doe'), day: WAS }),
      a(C, 1, 2, 'simple', { ...struck('Jane Doe'), day: WAS }),
      first(2, 1, 'grave', 'Withdrawn'),
      first(2, 2, 'simple', HELD),
      a(I, 3, 1, 'weapon', { ...struck('Jane Doe'), day: WAS }),
      a(I, 3, 2, 'simple', { ...struck('Jane Doe'), day: WAS }),
    ];
  assert.equal(on(drugs).r5, undefined, 'possession is offered');
  assert.deepEqual((await taken(drugs)).sort(), ['780-113(a)(16)', '780-113(a)(32)']);
  assert.equal(on(assault).r5, undefined, 'assault with a deadly weapon is offered');
  assert.deepEqual((await taken(assault)).sort(), ['2701(a)(1)', '2702(a)(4)']);
});

test('a subsection that says less, or that a scan could not read, is no other subsection', () => {
  const act = { act: 'carried a tagged level past the tills at the annex', day: WAS },
    form = [a(C, 1, 1, 'retail', act)],
    /* The row of the docket sheet is the one that is offered here: it writes A1. */
    listed = [a(I, 1, 1, 'retail', act), sheet(2, 1, 'retail', 'Guilty')];
  for (const sub of ['(a)', '(a)(1)']) {
    assert.deepEqual(on([...form, a(I, 2, 1, 'retail', { ...act, sub, grade: 'F3' })]), { r2: 'r1' }, sub);
    assert.deepEqual(on([...listed, a(I2, 3, 1, 'retail', { ...act, sub })]), { r1: 'r2', r3: 'r2' }, sub);
  }
  assert.equal(on([...listed, a(I2, 3, 1, 'retail', { ...act, sub: '(b)' })]).r3, undefined);
});

test('a new count against another person is offered, and it is no repeat of the count that was withdrawn', async () => {
  const x = [
    a(C, 1, 1, 'grave', struck('John Roe')),
    a(C, 1, 2, 'harass', struck('Jane Doe')),
    a(C, 1, 3, 'simple', struck('Jane Doe')),
    first(2, 1, 'grave', HELD),
    first(2, 2, 'harass', 'Withdrawn'),
    first(2, 3, 'simple', 'Withdrawn'),
    a(I, 3, 1, 'grave', hurt('John Roe')),
    a(I, 3, 2, 'simple', hurt('John Roe')),
  ];
  assert.equal(on(x).r8, undefined);
  assert.deepEqual((await taken(x)).sort(), ['2701(a)(1)', '2702(a)(1)']);
  /* It has the number of the one that was withdrawn. */
  const same = [
    a(C, 1, 1, 'grave', struck('John Roe')),
    a(C, 1, 2, 'simple', struck('Jane Doe')),
    first(2, 1, 'grave', HELD),
    first(2, 2, 'simple', 'Withdrawn'),
    a(I, 3, 1, 'grave', hurt('John Roe')),
    a(I, 3, 2, 'simple', hurt('John Roe')),
  ];
  assert.equal(on(same).r6, undefined);
  /* A name that no paper had before can be the defendant's, or the same person's in another form. */
  for (const name of ['J.D., a minor', 'Morgan Example'])
    assert.equal(
      on([a(C, 1, 1, 'simple', struck('Jane Doe')), a(I, 2, 1, 'simple', hurt(name))]).r2,
      'r1',
      `no second offer for ${name}`,
    );
});

test('two drugs: each line goes to the count with its drug, or the page does not say which', () => {
  const sale = what => ({ act: `The defendant did possess ${what} packaged for sale` }),
    pocket = what => ({ act: `The defendant did have ${what} in a pocket` }),
    intent = what => ({ act: `did possess with intent to deliver a controlled substance, to wit, ${what}` }),
    knew = what => ({ act: `did knowingly possess a controlled substance, to wit, ${what}` });
  const turned = on([
    a(C, 1, 1, 'selling', sale('heroin')),
    a(C, 1, 2, 'having', pocket('heroin')),
    a(C, 1, 3, 'selling', sale('fentanyl')),
    a(C, 1, 4, 'having', pocket('fentanyl')),
    a(I, 2, 1, 'selling', intent('fentanyl')),
    a(I, 2, 2, 'having', knew('fentanyl')),
    a(I, 2, 3, 'selling', intent('heroin')),
    a(I, 2, 4, 'having', knew('heroin')),
    sheet(3, 1, 'selling', 'Guilty'),
    sheet(3, 2, 'having', 'Nolle Prossed'),
  ]);
  assert.deepEqual([turned.r5, turned.r6, turned.r7, turned.r8], ['r3', 'r4', 'r1', 'r2']);
  assert.deepEqual(
    [turned.r9, turned.r10],
    ['r1 or r3', 'r2 or r4'],
    'the sheet has no drug, and both papers are numbered',
  );
  /* A count is gone and another one was added: the numbers of the sheet prove nothing. */
  const fewer = on([
    a(C, 1, 1, 'selling', sale('heroin')),
    a(C, 1, 2, 'selling', sale('fentanyl')),
    a(C, 1, 3, 'having', pocket('heroin')),
    a(C, 1, 4, 'having', pocket('fentanyl')),
    first(2, 1, 'selling', 'Withdrawn'),
    first(2, 2, 'selling', HELD),
    first(2, 3, 'having', HELD),
    first(2, 4, 'having', HELD),
    sheet(3, 1, 'selling', 'Guilty'),
    sheet(3, 2, 'having', 'Nolle Prossed'),
    sheet(3, 3, 'having', 'Guilty'),
    sheet(3, 4, 'pipes', 'Nolle Prossed'),
  ]);
  assert.deepEqual([fewer.r9, fewer.r10, fewer.r11, fewer.r12], ['r1 or r2', 'r3 or r4', 'r4 or r3', undefined]);
});

test('a line without a subsection is not taken for an offense that its words do not name, whatever grade stands beside it', () => {
  const again = [
    a(C, 1, 1, 'having', { day: WAS }),
    a(C, 1, 2, 'selling', { day: WAS }),
    a('complaint:2', 2, 1, 'selling', { sub: '', grade: 'M', day: WAS }),
    a('complaint:2', 2, 2, 'having', { sub: '', day: WAS }),
  ];
  /* The grade of the other offense stands beside the first line, so a person decides on it. */
  assert.deepEqual(on(again), { r4: 'r1' });
});

test('one like count is gone and another charge was added: number 1 of the new sheet proves nothing', () => {
  const x = more => [
    a(C, 1, 1, 'simple', struck('Jane Doe')),
    a(C, 1, 2, 'simple', struck('John Roe')),
    first(2, 1, 'simple', 'Withdrawn'),
    first(2, 2, 'simple', HELD),
    ...more,
  ];
  assert.deepEqual(on(x([sheet(3, 1, 'simple', 'Guilty'), sheet(3, 2, 'harass', 'Nolle Prossed')])), {
    r3: 'r1',
    r4: 'r2',
    r5: 'r1 or r2',
  });
  assert.equal(on(x([a(I, 3, 1, 'simple'), a(I, 3, 2, 'harass')])).r5, 'r1 or r2');
});

test('a page of the complaint that is in the file twice asks nothing', () => {
  const counts = page => [
    a(C, page, 1, 'simple', struck('Jane Doe')),
    a(C, page, 2, 'simple', struck('John Roe')),
    a(C, page, 3, 'harass', struck('Jane Doe')),
  ];
  const found = on([
    ...counts(1),
    ...counts(2),
    sheet(3, 1, 'simple', 'Guilty'),
    sheet(3, 2, 'simple', 'Nolle Prossed'),
  ]);
  assert.deepEqual([found.r7, found.r8], ['r1', 'r2']);
});

test('the printed day names the count, also where its grade or subsection is missing or was changed', async () => {
  for (const [what, change, right] of [
    ['no grade', { grade: null }, ['grade', 'F1']],
    ['another grade', { grade: 'F2' }, ['grade', 'F1']],
    ['no subsection', { sub: '' }, ['subsection', '(a)(2)']],
  ]) {
    const { job } = await begin([
      a(C, 1, 1, 'burglary', { day: WAS }),
      a(C, 1, 2, 'burglary', { day: THEN }),
      a(C, 1, 3, 'burglary', { day: LAST, ...change }),
      a(CP, 2, 1, 'burglary', { day: THEN, end: 'Guilty' }),
      a(CP, 2, 2, 'burglary', { day: LAST, end: 'Nolle Prossed' }),
    ]);
    assert.deepEqual(linksOf(job), { r4: 'r2', r5: 'r3' }, what);
    job.change('r3', ...right);
    assert.deepEqual(linksOf(job), { r4: 'r2', r5: 'r3' }, what + ', corrected');
  }
});

test('a day that only one of two like counts has says nothing against the other', () => {
  const x = [
    a(C, 1, 1, 'harass', struck('Jane Doe')),
    a(C, 1, 2, 'simple', struck('Jane Doe')),
    a(C, 1, 3, 'simple', { ...struck('John Roe'), day: WAS }),
    sheet(2, 1, 'simple', 'Nolle Prossed'),
    sheet(2, 2, 'simple', 'Guilty'),
  ];
  assert.deepEqual(on(x), { r4: 'r3 or r2', r5: 'r2 or r3' });
});

test('an amended information after one that was renumbered does not go back to the numbers of the complaint', () => {
  const x = [
      a(C, 1, 1, 'harass', struck('Jane Doe')),
      a(C, 1, 2, 'simple', struck('Jane Doe')),
      a(C, 1, 3, 'simple', struck('John Roe')),
    ],
    paperOf = (group, page) => [a(group, page, 1, 'simple'), a(group, page, 2, 'simple')];
  assert.deepEqual(on([...x, ...paperOf(I, 2), ...paperOf(I2, 3), a(I2, 3, 3, 'pipes')]), {
    r4: 'r2 or r3',
    r5: 'r3 or r2',
    r6: 'r2 or r3',
    r7: 'r3 or r2',
  });
});

test('a grade that was raised on one line leaves both lines open, not one of them', () => {
  assert.deepEqual(
    on([
      a(C, 1, 1, 'harass', struck('Jane Doe')),
      a(C, 1, 2, 'simple', struck('Jane Doe')),
      a(C, 1, 3, 'simple', struck('John Roe')),
      sheet(2, 1, 'simple', 'Guilty', { grade: 'M1' }),
      sheet(2, 2, 'simple', 'Nolle Prossed'),
    ]),
    { r4: 'r3 or r2', r5: 'r2 or r3' },
  );
});

/* ---- what the page prints and draws ---- */
const under = (below, more = {}) => {
    const [x, printed] = paper(
        [a(I, 1, 1, 'simple', struck('Jane Doe')), a(I, 1, 2, 'simple', { ...struck('Jane Doe'), below })],
        REFS,
      ),
      box = x.charges[1].evidence.box,
      at = printed[0].at(-1)[1];
    /* More lines right below the last one. */
    (more.lines || []).forEach((t, i) =>
      printed[0].push([t, [box[0], at[3] + 0.004 + i * 0.018, box[2], at[3] + 0.016 + i * 0.018]]),
    );
    return factsOf(x, printed).rows.r2;
  },
  none = under('').names;

test('the one who signs an information is no person of its last count', () => {
  for (const lines of [
    ['________________________', 'Robin Prosecutor', 'District Attorney'],
    ['Against the peace and dignity of the Commonwealth.', 'Robin Prosecutor', 'District Attorney'],
    ['/s/ Robin Prosecutor', 'Attorney for the Commonwealth'],
    ['Robin Prosecutor, Assistant District Attorney'],
  ])
    assert.deepEqual(under('', { lines }).names, none, lines.join(' / '));
  /* What stands below the closing words of each count still belongs to it. */
  assert.equal(
    under('Against the peace and dignity of the Commonwealth.', { lines: ['Finding: Nolle Prossed'] }).outcome,
    'Nolle Prossed',
  );
  /* An added count against somebody else stays one, with the signature right below it. */
  const [x, printed] = paper(
      [
        a(I, 1, 1, 'simple', struck('Jane Doe')),
        a(I2, 2, 1, 'simple', struck('Jane Doe')),
        a(I2, 2, 2, 'simple', { ...struck('Kim Muster'), below: 'Robin Prosecutor, District Attorney' }),
      ],
      REFS,
    ),
    names = factsOf(x, printed).rows.r3.names;
  assert.ok(names.includes('muster') && !names.includes('attorney') && !names.includes('prosecutor'), names.join());
});

test('an outcome ends with its line, and a day or the next field beside it is no part of it', () => {
  for (const [below, outcome] of [
    ['Disposition: Held for Court\nOffense Date 02/03/2026', HELD],
    ['Disposition: Held for Court\nBefore Judge Example', HELD],
    ['Disposition: Held for Court 08/01/2026', HELD],
    ['Finding: Not Guilty on 08/01/2026', 'Not Guilty'],
    ['Finding: Nolle\nProssed', 'Nolle Prossed'],
  ]) {
    const [line, ...lines] = below.split('\n');
    assert.equal(under(line, { lines }).outcome, outcome, below);
  }
});

test('a docket sheet that gives the outcomes in a list of its own: the last event holds, also on the next page', () => {
  const rows = [a(CP, 1, 1, 'simple', { day: WAS }), a(CP, 1, 2, 'harass', { day: WAS }), a(I, 3, 1, 'grave')],
    list = (simple, harass) => [
      ['1 / Simple Assault     ' + simple + '     M2', [0.1, 0.6, 0.9, 0.61]],
      ['2 / Harassment     ' + harass + '     S', [0.1, 0.63, 0.9, 0.64]],
    ],
    head = [['Disposition', [0.1, 0.5, 0.3, 0.51]]],
    outcomes = (one, two) => {
      const [x, printed] = paper(rows, REFS);
      x.pages[1] = { ...x.pages[1], group: undefined, references: ONE_CP };
      printed[0].push(...one);
      printed[1] = two;
      const f = factsOf(x, printed).rows;
      return [f.r1.outcome, f.r2.outcome];
    },
    early = list('Proceed to Court (Information Filed)', 'Proceed to Court (Information Filed)'),
    late = list('Nolle Prossed', 'Guilty Plea');
  assert.deepEqual(outcomes([], []), [null, null]);
  assert.deepEqual(outcomes([...head, ...early, ...late], []), ['Nolle Prossed', 'Guilty Plea']);
  assert.deepEqual(outcomes([...head, ...early], late), ['Nolle Prossed', 'Guilty Plea'], 'on the next page');
  assert.deepEqual(outcomes(late, []), [null, null], 'only below its heading');
});

test('a line that is struck through and was read as no charge has to be looked at', async () => {
  const [x, printed] = paper([a(C, 1, 1, 'simple', struck('Jane Doe'))], REFS),
    at = [0.1, 0.4, 0.9, 0.415],
    stroke = [null, [0.1, 0.406, 0.6, 0.409]];
  printed[0].push(['2 2706 (a)(1) 18 1 M1', at], stroke);
  assert.deepEqual(factsOf(x, printed).loose, { 1: ['2 2706 (a)(1) 18 1 M1'] });
  const { job } = await start(x, printed),
    { extraction } = job.s.reading;
  assert.deepEqual(looseOn(job.s.review, 1), ['2 2706 (a)(1) 18 1 M1']);
  job.check('r1');
  job.finish();
  assert.equal(isDone(job.s.review, extraction), false, 'the page waits for it');
  const before = openOn(job.s.review, extraction, 1).areas;
  job.loose(true);
  assert.equal(sawLoose(job.s.review, 1), true);
  assert.equal(openOn(job.s.review, extraction, 1).areas, before - 1);
  job.finish();
  assert.equal(isDone(job.s.review, extraction), true);
  job.loose(false);
  assert.equal(isDone(job.s.review, extraction), false, 'taking it back opens the page again');
  /* A line that is no line of a list, and one that nothing is drawn over, ask nothing. */
  for (const more of [[['The defendant was told of the hearing.', at], stroke], [['2 2706 (a)(1) 18 1 M1', at]]]) {
    const [y, lines] = paper([a(C, 1, 1, 'simple', struck('Jane Doe'))], REFS);
    lines[0].push(...more);
    assert.deepEqual(factsOf(y, lines).loose, {});
  }
});

test('a mark of a whole page is said of the page, never of one charge', () => {
  const [x, printed] = paper([a(C, 1, 1, 'simple'), a(C, 1, 2, 'harass')], REFS);
  printed[0].push([null, [0, 0, 1, 1]]);
  const f = factsOf(x, printed);
  assert.deepEqual([f.rows.r1.drawn, f.rows.r2.drawn, f.loose], ['page', 'page', {}]);
});
