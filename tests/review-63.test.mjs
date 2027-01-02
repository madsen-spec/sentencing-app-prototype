/* Eleven faults on driving under the influence, found when version 0.4.2-dev was read against its own rules on December 29, 2026: a guideline range that no order showed, open points that the lists left out, sentences that were told twice or were not true of the case, and rows that a client could not tell apart.
   None of these tests decides a question of law. Where a point is open, they ask that it is named and that no figure is made up for it.
   Every figure was added up by hand from 75 Pa.C.S. §§ 3803, 3804 and the matrix of 204 Pa. Code § 303a.14 at a prior record score of 0, never copied from the app. */
import { test, assert, server, M, done, flat, charge, caseOf, everywhere, nowhere, pages, row } from './review/kit.mjs';
import { reader } from '../tools/words.mjs';
test.after(done);
const app = await reader(server);

/* ---- what the cases are made of ---- */
const A1 = 1927, // § 3802(a)(1), first offense
  B1 = 2014, // § 3802(b), first offense
  C1 = 2031, // § 3802(c), first offense
  A2 = 1930, // § 3802(a)(1), second offense
  C2 = 2034, // § 3802(c), second offense
  D2 = 2110, // § 3802(d)(2), second offense
  A3 = 1934, // § 3802(a)(1), third offense
  B3 = 2021, // § 3802(b), third offense
  A4 = 1939, // § 3802(a)(1), fourth or later offense
  B4 = 2026, // § 3802(b), fourth or later offense
  C4 = 2043, // § 3802(c), fourth offense
  AFTER = 2727, // § 3802(h)(1) for (c) or (d)
  DEATH = 1773, // § 3735(a)(1)(i)
  DEATH_PRIOR = 1774, // § 3735(a)(1)(ii)
  HURT = 1775, // § 3735.1(a)
  REFUSED = 1944, // § 3802(a)(1), refused testing, first offense
  /* The 72 hours of § 3804(c) need a refused breath test, or a blood test under a valid search warrant, and an admission or a finding. Without them the figure says so with a condition (legal-1-refused.test.mjs). */
  TESTED = { refusedTest: 'breath', refusedProof: 'admitted' };
let made = 0;
const matter = o => ({
    id: 'm' + ++made,
    kind: 'dui',
    what: '',
    state: 'pa',
    offense: '',
    accepted: '',
    completed: '',
    convicted: '',
    sentenced: '',
    lowest: '',
    commercial: '',
    seen: 'yes',
    ...o,
  }),
  earlier = (...list) => ({ dui: 'some', list }),
  NONE = { dui: 'none', list: [] },
  day = '2026-08-12',
  /* [line, letter of the drive] */
  make = (l, history, more = {}) =>
    caseOf(
      l.map(([id, event]) => charge(id, { ...(event && { event }), ...(id === REFUSED && TESTED) })),
      { prs: '0', dates: { offense: day }, ...(history && { history }), ...more },
    ),
  results = (s, family) => M.caseView(s).totals.scenarios.filter(x => x.family === family),
  sides = x => [flat(x.together || x.both), flat(x.apart || x.both)],
  /* Every order of a list. */
  orders = l =>
    l.length < 2 ? [l] : l.flatMap((x, i) => orders([...l.slice(0, i), ...l.slice(i + 1)]).map(r => [x, ...r])),
  /* “charge 3 first, then charge 2” → the lines of this case in that order */
  turns = (t, l) =>
    flat(t)
      .match(/charge \d/g)
      .map(m => l[m.slice(-1) - 1][0])
      .join(' '),
  /* The range of each order that is shown, by the lines and never by the number of a charge. */
  ranges = l =>
    Object.fromEntries(
      results(make(l), 'sameday').map(x => [turns(x.named, l), flat(x.range.apart).replace(/ \(.*/, '')]),
    ),
  gapsOf = s => M.caseView(s).totals.rows.map(r => r.gaps.map(flat)),
  times = (t, s) => t.split(s).length - 1,
  /* What the screens and the reports say, with the window before each report. */
  read = async s => {
    const all = await app.surfaces(s);
    return k => flat(all[k].seen.join(' '));
  },
  WINDOWS = ['Before the short report', 'Before the full report', 'Before the client report'];

/* ---- 1. the highest guideline range of several drives ---- */
const LEFT_OUT =
  /Of all orders, the ones with the lowest and the highest maximum, mandatory jail term and guideline range are shown\. Another order can give other figures\./;
test('three drives on one day: the orders with the lowest and the highest guideline range are shown, however they were entered', () => {
  /* Every one of these runs after the others, § 3804(c.2), so the ranges add up either way. (c), fourth offense: OGS 14, 16 to 22 months. Fifth: OGS 15, 20 to 26. (a)(1), fourth or later: OGS 9, 3 to 6. (b), fourth or later: OGS 13, 12 to 18.
     The other line first makes both (c) counts fifth offenses: 3 + 20 + 20 to 6 + 26 + 26. A (c) count first: 16 + 20 + 3 to 22 + 26 + 6. */
  for (const [other, first, later] of [
    [A4, '43 to 58 months', '39 to 54 months'],
    [B4, '52 to 70 months', '48 to 66 months'],
  ])
    for (const l of orders([
      [other, 'A'],
      [C4, 'B'],
      [C4, 'C'],
    ]))
      assert.deepEqual(ranges(l), { [`${other} ${C4} ${C4}`]: first, [`${C4} ${C4} ${other}`]: later });
});
test('three drives on one day: the highest range stands on every page that has the totals', async () => {
  const said = await everywhere(
    make([
      [C4, 'B'],
      [A4, 'A'],
      [C4, 'C'],
    ]),
  );
  for (const k of ['totals', 'short', 'full', 'client']) {
    assert.match(said[k], /43 to 58 months/, k);
    assert.match(said[k], /39 to 54 months/, k);
  }
});
test('two drives on one day keep their two orders and no more', () => {
  /* (a)(1) and then (c) as a second offense: OGS 9, 3 to 6 months. (c) and then (a)(1) as a second offense: 5 days and 72 hours or more. */
  const two = results(
    make(
      [
        [A1, 'A'],
        [C1, 'B'],
      ],
      NONE,
    ),
    'sameday',
  );
  assert.deepEqual(
    two.map(x => flat(x.range.apart)),
    ['3 to 6 months', '5 days and 72 hours or more'],
  );
});
test('another case score: each order is set beside itself, even where the score changes which orders are shown', () => {
  /* At a score of 3, (b) as a second offense is 3 months, half of its maximum, (c) as a third 24 to less than 30, (c) as a second and (b) as a third 6 to 9 each. At 0 they are 1 to 3, 12 to 18, and 3 to 6 each. The last offense runs after the others. */
  const l = [[A1], [B1], [C1]],
    moves = M.scoreChange(make(l, NONE), { to: '3' }).sides[0].follows.filter(x => /each as an earlier/.test(x.name)),
    of = (...ids) => {
      const m = moves.filter(x => !/^Probation/.test(x.name) && turns(x.name, l) === ids.join(' '));
      assert.equal(m.length, 1, ids.join(' '));
      return [flat(m[0].from), flat(m[0].to)];
    };
  assert.deepEqual(of(A1, B1, C1), ['13–21', '27 to less than 33 months']);
  assert.deepEqual(of(A1, C1, B1), ['6–12', '12–18']);
});

/* ---- 2. when another order can give other figures ---- */
test('several drives on one day: the page speaks of other orders only where it leaves one out', () => {
  /* (b) as a fourth offense 7 years, (a)(1) as a third 2 years: 2 + 7 + 7 with (a)(1) first. (b) as a third 5 years, everything after it 7: 19 in both of the other orders. So there are two results, and both are shown. */
  for (const l of orders([
    [A3, 'A'],
    [B3, 'B'],
    [B3, 'C'],
  ])) {
    const s = make(l);
    assert.deepEqual(
      results(s, 'sameday')
        .map(x => flat(x.maximum.apart))
        .sort(),
      ['16 years', '19 years'],
    );
    assert.doesNotMatch(gapsOf(s).flat().join(' '), /[Aa]nother order|Of all orders|Not every order/);
  }
  const four = make([
    [A4, 'A'],
    [C4, 'B'],
    [C4, 'C'],
  ]);
  assert.doesNotMatch(gapsOf(four).flat().join(' '), /[Aa]nother order|Of all orders/);
  /* With three different lines three of six results are shown, and with five drives two orders. */
  assert.match(
    gapsOf(make([[A1], [B1], [C1]], NONE))
      .flat()
      .join(' '),
    LEFT_OUT,
  );
  assert.match(
    gapsOf(
      make(
        [A1, B1, C1, 2107, 1997].map((id, i) => [id, 'ABCDE'[i]]),
        NONE,
      ),
    )
      .flat()
      .join(' '),
    /Not every order is shown\. Another order can give other figures\./,
  );
});

test('several drives on one day: without a prior record score the sentence on the orders claims no guideline range', () => {
  const l = [
      [A1, 'A'],
      [B1, 'B'],
      [C1, 'C'],
    ],
    said = prs => gapsOf(make(l, NONE, { prs })).flat().join(' ');
  /* No score, no range. The orders that are left out still differ in the maximum and the jail term. */
  assert.match(
    said(null),
    /Of all orders, the ones with the lowest and the highest maximum and mandatory jail term are shown\. Another order can give other figures\./,
  );
  assert.doesNotMatch(said(null), /guideline range/);
  assert.match(said('0'), LEFT_OUT);
});

/* ---- 3. what the first figure takes for granted ---- */
test('drives that nobody has entered: every row says once that each count has a sentence of its own', async () => {
  for (const [l, SAID] of [
    ...orders([[A1], [B1], [C1]]).map(l => [
      l,
      'Counts a separate sentence on each of charges 1, 2 and 3, because nobody has entered whether they came from one drive.',
    ]),
    [
      [[C1, 'A'], [A1, 'B'], [B1]],
      'Counts a separate sentence on charge 3, because nobody has entered which drive it came from.',
    ],
  ]) {
    const s = make(l, NONE),
      all = gapsOf(s);
    assert.equal(all.length, 5);
    for (const gaps of all) {
      assert.equal(times(gaps.join(' '), SAID), 1, gaps.join(' '));
      assert.equal(times(gaps.join(' '), 'Of all orders, '), 1);
    }
    if (l[0][0] === C1 && l[0][1]) nowhere(await everywhere(s), new RegExp(`${SAID} ${SAID}`), 'told twice');
  }
});

/* ---- 4. a count without a letter ---- */
test('a count without a letter: the result names each drive that the note names, in every order of entry', async () => {
  for (const [set, figures] of [
    /* Two sentences of 90 days and 5 years are left, whichever two of the three share one. */
    [
      [[D2, 'C'], [C2, 'B'], [D2]],
      ['180 days', '10 years'],
    ],
    /* (b) 30 days for § 3802(h)(1), 48 hours for a first offense, 72 hours for a refusal. The line for (h)(1) stays with the refusal. */
    [
      [[B1], [2725, 'B'], [REFUSED, 'C']],
      ['30 days and 72 hours', '12 months'],
    ],
  ])
    for (const l of orders(set)) {
      const s = make(l),
        v = M.caseView(s),
        loose = l.findIndex(x => !x[1]) + 1,
        note = flat(v.views[loose - 1].twin.text),
        [one, ...more] = results(s, 'event');
      assert.equal(more.length, 0);
      for (const other of [1, 2, 3].filter(n => n !== loose)) {
        const pair = [loose, other].sort().join(' and ');
        assert.match(note, new RegExp(`in one sentence with .*charge ${other}\\b`));
        assert.match(flat(one.named), new RegExp(`for charges ${pair}\\b`));
        assert.match(flat(one.if), new RegExp(`charges ${pair} came from one drive`));
      }
      assert.deepEqual(
        [one.minimum, one.maximum].map(x => sides(x)[1]),
        figures,
      );
    }
  const said = await everywhere(make([[D2, 'C'], [C2, 'B'], [D2]]));
  for (const k of ['totals', 'short', 'full'])
    assert.match(said[k], /[Ww]ith one sentence for charges 1 and 3, or for charges 2 and 3/, k);
  assert.match(said.plea, /10 years if charges 1 and 3 came from one drive, or charges 2 and 3 came from one drive/);
});

/* ---- 5. separate drives without a result for the same day ---- */
const OPEN =
    /The DUIs here are marked as separate drives\. Vellon holds that two DUIs sentenced together are not each an earlier offense of the other, and leaves open whether the one sentenced first counts for the other\. No figure is shown for that on (charges? [\d, and]+)\. Attorney review\./,
  PROGRAM = earlier(matter({ what: 'completed', accepted: '2025-06-01', completed: '2026-01-05' })),
  openOn = s => {
    const hit = M.caseView(s).notes.filter(n => OPEN.test(flat(n.text)));
    assert.ok(hit.length < 2, 'told once');
    return hit.length ? OPEN.exec(flat(hit[0].text))[1] : '';
  };
test('separate drives with a DUI after diversion or a crash crime: the open question of the same day is named, and no figure is worked out for it', async () => {
  for (const [set, history, all] of [
    [
      [
        [AFTER, 'A'],
        [AFTER, 'B'],
      ],
      PROGRAM,
      true,
    ],
    [
      [
        [AFTER, 'A'],
        [C1, 'B'],
      ],
      PROGRAM,
      true,
    ],
    [
      [
        [DEATH, 'A'],
        [C1, 'B'],
      ],
      undefined,
      true,
    ],
    [
      [
        [HURT, 'A'],
        [C1, 'B'],
      ],
      undefined,
      true,
    ],
    [
      [
        [DEATH, 'A'],
        [C1, 'A'],
        [C1, 'B'],
      ],
      undefined,
      true,
    ],
    /* The two ordinary lines have their result, so only the other one is named. */
    [
      [
        [AFTER, 'A'],
        [C1, 'B'],
        [C1, 'C'],
      ],
      PROGRAM,
      false,
    ],
  ])
    for (const l of orders(set)) {
      const s = make(l, history);
      assert.equal(
        openOn(s),
        all
          ? l.length > 2
            ? 'charges 1, 2 and 3'
            : 'charges 1 and 2'
          : `charge ${l.findIndex(x => x[0] === AFTER) + 1}`,
      );
      assert.equal(results(s, 'sameday').length, all ? 0 : 1);
    }
  /* A count without a letter has its result with the one of charge B, so there is a figure for both of them. */
  for (const l of orders([[AFTER, 'A'], [C1, 'B'], [C1]])) {
    const s = make(l, PROGRAM);
    assert.equal(openOn(s), `charge ${l.findIndex(x => x[0] === AFTER) + 1}`);
    assert.equal(results(s, 'sameday').length, 1);
  }
  /* § 3804(c)(2), § 3803(b)(4): 90 days and 5 years on each. */
  const s = make(
      [
        [AFTER, 'A'],
        [AFTER, 'B'],
      ],
      PROGRAM,
    ),
    v = M.caseView(s);
  assert.deepEqual(sides(row(v, 'minimum')), ['90 days', '180 days']);
  assert.deepEqual(sides(row(v, 'maximum')), ['5 years', '10 years']);
  const page = await read(s);
  for (const k of ['Case', 'Court view', 'Short report', 'Full report']) assert.match(page(k), OPEN, k);
  for (const k of ['Case', 'Short report', 'Full report'])
    assert.match(page(k), /Still open: which DUI is sentenced first/, k);
  for (const k of WINDOWS) assert.match(page(k), /Open in the figures: which DUI is sentenced first/, k);
  assert.match(page('Client report'), /Your lawyer still has to check: [^.]*which DUI is sentenced first/);
  assert.doesNotMatch(page('Client report'), /Vellon|Attorney review/);
});
test('one drive, drives that nobody has entered, and ordinary lines have no such note', () => {
  for (const [l, history] of [
    [
      [
        [AFTER, 'A'],
        [C1, 'A'],
      ],
      PROGRAM,
    ],
    [[[AFTER], [C1]], PROGRAM],
    [[[AFTER, 'A'], [C1]], PROGRAM],
    [
      [
        [DEATH, 'A'],
        [C1, 'A'],
      ],
    ],
    [
      [
        [C1, 'A'],
        [C1, 'B'],
      ],
      NONE,
    ],
    [
      [
        [A1, 'A'],
        [B1, 'B'],
        [C1, 'C'],
      ],
      NONE,
    ],
  ])
    assert.equal(openOn(make(l, history)), '');
  /* The result for the two ordinary lines stands as before: 90 days and 5 years for the second offense, 72 hours and 6 months for the first. */
  const [one] = results(
    make(
      [
        [C1, 'A'],
        [C1, 'B'],
      ],
      NONE,
    ),
    'sameday',
  );
  assert.deepEqual(
    [...sides(one.minimum), ...sides(one.maximum)],
    ['90 days', '90 days and 72 hours', '5 years', '5 years and 6 months'],
  );
});

test('separate drives with lines for two offense numbers beside a DUI after diversion: what Vellon holds is said once', async () => {
  for (const l of orders([
    [AFTER, 'C'],
    [C1, 'A'],
    [C2, 'B'],
  ])) {
    const all = M.caseView(make(l, PROGRAM)).notes.map(n => flat(n.text || n)),
      open = all.filter(t => /The DUIs here are marked as separate drives/.test(t));
    assert.equal(times(all.join(' '), 'Vellon holds that'), 1);
    assert.deepEqual(open, [
      'The DUIs here are marked as separate drives, and whether the one sentenced first counts for another is open for all of them. No figure is shown for that on charges 1, 2 and 3. Attorney review.',
    ]);
  }
  const page = await read(
    make(
      [
        [AFTER, 'C'],
        [C1, 'A'],
        [C2, 'B'],
      ],
      PROGRAM,
    ),
  );
  for (const k of ['Case', 'Court view', 'Short report', 'Full report'])
    assert.equal(times(page(k), 'Vellon holds that'), 1, k);
});
test('separate drives with a line that the list does not follow with a later one: the open question is named for it', () => {
  /* § 3802(c) with a passenger under 18, fourth offense: the Commission prints no line for a fifth. For the ordinary fourth offense it does. */
  const CHILD = 2044;
  assert.equal(
    openOn(
      make([
        [CHILD, 'A'],
        [CHILD, 'B'],
      ]),
    ),
    'charges 1 and 2',
  );
  for (const l of orders([
    [CHILD, 'A'],
    [C4, 'B'],
  ])) {
    const s = make(l),
      [one, ...more] = results(s, 'sameday'),
      n = l.findIndex(x => x[0] === CHILD) + 1;
    assert.equal(openOn(s), `charge ${n}`);
    assert.equal(more.length, 0);
    assert.equal(flat(one.named), `With charge ${n} as an earlier offense for charge ${3 - n}`);
  }
  /* “4th/subsq off” stands for every later offense, so no other figure is left to show. */
  assert.equal(
    openOn(
      make([
        [A4, 'A'],
        [A4, 'B'],
      ]),
    ),
    '',
  );
});

/* ---- 6. a day that belongs to an earlier answer ---- */
test('a completion day left over from another answer: no page speaks of a program that is not entered', async () => {
  const PROGRAM_SAID = /program(?: that you entered)? was completed before December 22, 2025/;
  for (const what of ['unsure', '']) {
    const s = make([[AFTER]], earlier(matter({ what, completed: '2021-06-15' }))),
      said = await everywhere(s);
    nowhere(said, PROGRAM_SAID, `matter “${what}”`);
    /* What is missing stays. */
    for (const k of ['detail', 'short', 'full'])
      assert.match(said[k], /leaves open whether a completed program supports it\. Still missing: /, k);
  }
  /* Beside a program from after the act, in both orders, and with one from before it. */
  const left = matter({ what: 'unsure', completed: '2021-06-15' }),
    old = matter({ what: 'completed', completed: '2021-06-15' }),
    told = (...l) =>
      flat(
        M.notesFor(M.caseView(make([[AFTER]], earlier(...l))).views[0])
          .map(n => n.text)
          .join(' '),
      );
  assert.match(told(old), /That program was completed before December 22, 2025/);
  assert.equal(told(left, old), told(old, left));
  assert.match(told(left, old), /That program was completed before December 22, 2025/);
});

test('an answer left over from another kind of matter: every page reads the matter as if it were blank', async () => {
  const { DUI_ASKED, DUI_WHAT } = await server.ssrLoadModule('/src/app/questions.js'),
    { mattersOf } = await server.ssrLoadModule('/src/engine/dui-priors.mjs'),
    FULL = {
      state: 'nj',
      offense: '2018-01-01',
      accepted: '2018-02-01',
      completed: '2018-03-01',
      convicted: '2018-04-01',
      sentenced: '2018-05-01',
      lowest: 'yes',
      commercial: 'yes',
      seen: 'yes',
    };
  /* What is read is what the form asks for that kind, and nothing else. */
  for (const [what] of DUI_WHAT) {
    /* “dui: some” since December 30, 2026: a list counts only behind the answer that there are earlier matters. */
    const [x] = mattersOf({ dui: 'some', list: [matter({ what, ...FULL })] });
    assert.deepEqual(
      Object.keys(FULL)
        .filter(k => x[k])
        .sort(),
      [...new Set(DUI_ASKED.filter(a => a.of.includes(what)).map(a => a.id))].sort(),
      what,
    );
  }
  /* A conviction set back to “Not known”: no page says that a conviction was entered, and the result for § 3802(h)(1) stays. */
  const blank = make([[C2]], earlier(matter({ what: '', state: '', seen: '' }))),
    was = make([[C2]], earlier(matter({ what: '', ...FULL, state: 'pa' }))),
    [a, b] = [await everywhere(was), await everywhere(blank)];
  nowhere(a, /You entered an earlier conviction/, 'conviction');
  for (const k of ['detail', 'totals', 'plea']) assert.equal(a[k], b[k], k);
  assert.match(a.detail, /Still missing: what the earlier matter was/);
  /* A completed program changed to one that was not completed: the day of acceptance is missing, and the day it ended settles nothing. */
  for (const line of [DEATH, DEATH_PRIOR]) {
    const v = M.caseView({
      ...make([[line]], earlier(matter({ what: 'accepted', completed: '2026-11-01' }))),
      dates: { offense: day, sentencing: '2026-10-01' },
    });
    assert.match(flat(v.views[0].min.text), line === DEATH ? /^3 years/ : /^5 years/);
    assert.match(
      flat(
        M.notesFor(v.views[0])
          .map(n => n.text)
          .join(' '),
      ),
      /; the day the ARD was accepted\./,
    );
  }
});

/* ---- 7. homicide by vehicle and the lists of what is open ---- */
const FITS = 'whether earlier DUI matters count for homicide by vehicle while DUI',
  ard = accepted => matter({ what: 'accepted', accepted }),
  death = (line, history) => ({ ...make([[line]], history), dates: { offense: '2026-08-04' } });
test('homicide by vehicle while DUI: the lists of what is open name the earlier DUI matters as long as they can move the line', async () => {
  for (const [name, s] of [
    ['line (i), not known', death(DEATH, { dui: '', list: [] })],
    ['line (i), nothing entered', death(DEATH)],
    ['line (i), one ARD', death(DEATH, earlier(ard('2020-01-01')))],
    ['line (ii), not known', death(DEATH_PRIOR, { dui: '', list: [] })],
    ['line (ii), nothing entered', death(DEATH_PRIOR)],
    ['line (ii), one ARD', death(DEATH_PRIOR, earlier(ard('2020-01-01')))],
    ['line (ii), two ARDs', death(DEATH_PRIOR, earlier(ard('2020-01-01'), ard('2015-01-01')))],
    ['line (ii), two ARDs the other way', death(DEATH_PRIOR, earlier(ard('2015-01-01'), ard('2020-01-01')))],
  ]) {
    const page = await read(s);
    assert.match(page('Case'), new RegExp(`Still open: ${FITS}; deadly weapon\\.`), name);
    for (const k of ['Short report', 'Full report'])
      assert.match(page(k), new RegExp(`(?:Still|Also) open: ${FITS}; deadly weapon\\.`), `${name}: ${k}`);
    for (const k of WINDOWS)
      assert.match(page(k), new RegExp(`Open in the figures: ${FITS} and deadly weapon\\.`), `${name}: ${k}`);
    assert.match(page('Client report'), /Your lawyer still has to check: [^.]*earlier DUI cases/, name);
  }
  /* With nothing entered, the page of line (ii) says for whom it is. Before, only an entered matter brought that sentence. */
  const said = await everywhere(death(DEATH_PRIOR));
  for (const k of ['detail', 'short', 'full'])
    assert.match(
      said[k],
      /This line is for a person with an earlier DUI matter\. Without one the offense is a second-degree felony with at least 3 years for each death\./,
      k,
    );
  /* § 3735(a)(2), (a)(3): 3 years without an earlier matter and 5 with one. No figure moves. */
  for (const [line, least] of [
    [DEATH, '3 years'],
    [DEATH_PRIOR, '5 years'],
  ])
    assert.equal(flat(M.caseView(death(line)).views[0].min.text), least);
});
test('homicide by vehicle while DUI: an answer that settles the line takes the point off the lists', async () => {
  const conviction = matter({ what: 'dui', offense: '2018-01-02', convicted: '2018-05-01', sentenced: '2018-06-20' });
  for (const s of [
    death(DEATH, NONE),
    death(DEATH_PRIOR, earlier(conviction)),
    death(DEATH_PRIOR, earlier(conviction, ard('2015-01-01'))),
  ]) {
    const page = await read(s);
    for (const k of ['Case', 'Short report', 'Full report', ...WINDOWS]) assert.ok(!page(k).includes(FITS), k);
  }
});

/* ---- 8. the first page of the client's sheet ---- */
const front = async s => (await pages('client', s)).find(t => /The numbers in short/.test(t)),
  /* Since December 30, 2026 it stands under the row it is about and names each cause, and the row is no longer called the limit. */
  LONGER = 'Could be longer if ';
test('the client’s first page: one row for one label, with the highest term, and a word on a longer sentence', async () => {
  for (const [l, history, term] of [
    /* 6 months of probation, then 30 days, then 1 year: § 3804(a)(1), (b)(2), (c)(3). */
    ...orders([[A1], [B1], [C1]]).map(l => [l, NONE, '1 year plus 30 days, and 6 months of probation']),
    [[[C1, 'A'], [A1, 'B'], [B1]], NONE, '1 year plus 30 days, and 6 months of probation'],
    /* 5 days, then 1 year for a third and 1 year for a fourth offense. */
    [[[C2, 'A'], [C2, 'B'], [A2]], undefined, '2 years and 5 days'],
  ]) {
    const page = await front(make(l, history));
    assert.equal(times(page, 'If another fact is proven'), 1);
    assert.ok(page.includes(`If another fact is proven ${term} ${term}`), page);
    assert.equal(times(page, LONGER), 1);
    assert.match(page, /Could be longer if [^.]*another fact is proven[^.]*\. Shortest sentence/);
    assert.ok(!page.includes('Longest sentence the law allows'));
  }
});
test('the client’s first page: without an open result there is no word on a longer sentence', async () => {
  for (const l of [
    [[C1]],
    [
      [C1, 'A'],
      [C1, 'A'],
    ],
  ])
    assert.ok(!(await front(make(l, NONE))).includes(LONGER));
});

/* ---- 9. “both” and more than two charges ---- */
test('the client’s sheet: three charges are all counted, and two are both counted', async () => {
  const three = (await pages('client', make([[A1], [B1], [C1]], NONE))).join(' '),
    two = (await pages('client', make([[A1], [C1]], NONE))).join(' ');
  assert.match(three, /Charges 1, 2 and 3 are all counted here\. If they came from one drive/);
  assert.doesNotMatch(three, /2 and 3 are both/);
  assert.match(two, /Charges 1 and 2 are both counted here\. If they came from one drive/);
  /* One crash that nobody has entered, with two counts of driving in it. */
  const crash = (await pages('client', make([[DEATH], [A1], [C1]], NONE))).join(' ');
  assert.match(
    crash,
    /Charges 1, 2 and 3 are all counted here\. If they came from one crash, driving under the influence is part of charge 1 /,
  );
});
