/* Item 1 of the repair list of December 26, 2026 [D01, D02, R09]. A ruling that counts earlier convictions, and the answers that do not fit it.
   42 Pa.C.S. § 9718.2(a)(1): at least 25 years when, at the time of the offense, the person had already been convicted of a listed or equivalent offense, and (b) a maximum of twice that, 50 years.
   (a)(2): life for two or more from separate criminal transactions, the second after the sentence for the first and a chance to reform (Commonwealth v. Helsel, 53 A.3d 906, 915–17 (Pa. Super. 2012)).
   42 Pa.C.S. § 9714(a)(1), (a)(2), (a.1): 10 and 20 years with one earlier crime of violence, 25 and 50 with two or more in the same order.
   The ordinary limit of a third-degree felony is 7 years, 18 Pa.C.S. § 1103(3), and of a first-degree felony 20 years, § 1103(1).
   A ruling can be real, so it is never dropped in silence. It never overrides an answer either. While the two disagree there is no repeat-offender figure at all, and the ordinary figures say that they are only that. */
import {
  test,
  assert,
  M,
  Plea,
  server,
  list,
  charge,
  caseOf,
  everywhere,
  nowhere,
  pages,
  row,
  flat,
  strings,
  done,
} from './review/kit.mjs';
test.after(done);
const { priors, blankHistory } = await server.ssrLoadModule('/src/engine/history.mjs'),
  Spoken = await server.ssrLoadModule('/src/app/spoken.js'),
  Figures = await server.ssrLoadModule('/src/app/figures.jsx'),
  Output = await server.ssrLoadModule('/src/app/output.js'),
  OFFENSE = '2026-10-03',
  BATTERED = 98, // aggravated assault, a crime of violence and a first-degree felony
  LISTED = 266; // § 3124.2(a.1), a listed offense and a third-degree felony
const cite = id => list.find(e => e.id === id);
test('the lines these tests stand on are the ones they name', () => {
  assert.equal(cite(LISTED).cite, '18 Pa.C.S. § 3124.2(a.1)');
  assert.equal(cite(LISTED).cls, 'F-3');
  assert.match(cite(BATTERED).cite, /^18 Pa\.C\.S\. § 2702\(a\)\(1\)/);
  assert.equal(cite(BATTERED).cls, 'F-1');
  assert.equal(cite(271).cite, '18 Pa.C.S. § 3124.2(a.6)(1)');
  for (const id of [202, 204]) assert.match(cite(id).cite + cite(id).desc, /§ 2904\(a\).*parent\/guardian/);
});
/* The history of a case after someone changed one part of it. A ruling that was entered earlier stays where it was. */
const history = o => {
    const h = blankHistory();
    return { ...h, ...o, ruling: { ...h.ruling, ...o.ruling }, notice: { ...h.notice, ...o.notice } };
  },
  entry = (kind, id, offense, convicted, sentenced, released, event, more = {}) => ({
    id,
    kind,
    how: 'conviction',
    listed: 'yes',
    offense,
    convicted,
    sentenced,
    confined: 'yes',
    released,
    strike: kind === 'violent' ? 'yes' : '',
    event,
    admitted: '',
    ...more,
  }),
  /* Through the store and back, as a saved case comes back after a reload. */
  reloaded = c => JSON.parse(JSON.stringify(c)),
  on = (id, o, more = {}) =>
    reloaded(
      caseOf(
        [].concat(id).map(x => (Array.isArray(x) ? charge(...x) : charge(x))),
        { prs: '0', dates: { offense: OFFENSE }, history: history(o), ...more },
      ),
    );
/* What each surface prints, with what a screen reader is given and the words of the preview. */
async function printed(state) {
  const v = M.caseView(state),
    said = await everywhere(state),
    say = (...x) => flat(strings(x).join(' | '));
  return {
    row: say(v.views.map(x => [M.rangeLine(x), M.maxLine(x), M.minLine(x), M.beneath(x), Figures.figuresOf(x)])),
    page: say(
      v.views.map(x => [
        x.maxFull,
        x.min.text,
        x.min.caution,
        x.min.notes,
        x.alerts,
        ['maximum', 'minimum'].flatMap(k => M.altsOf(x.solo, k).map(a => `${M.altName(a)}: ${M.altText(a)}`)),
        M.notesFor(x, true),
        M.minimums(x),
      ]),
    ),
    spoken: say(
      v.views.map(x => Spoken.sayRow(x, state)),
      Spoken.sayTotals(v),
    ),
    totals: say(
      v.totals.rows.flatMap(r => M.linesOf(r)).map(r => [r.name, M.altText(r), r.gaps]),
      v.notes.map(n => n.text),
      v.conditions.map(M.floorText),
    ),
    preview: say(Output.outputOf('short', state, v, new Date(2026, 11, 26))),
    rules: say(
      v.consequences
        .filter(m => /^sexrepeat/.test(m.rule.id))
        .map(m => [m.rule.title, m.rule.text, m.rule.duration, m.rule.needs, m.needs]),
    ),
    plea: said.plea,
    short: said.short,
    full: said.full,
    client: said.client,
  };
}
/* A repeat-offender sentence told as a result, or as the figure of a result. A registration for life, the 25 years before a petition to end it, and a driver's ban are other things. */
const SENTENCE =
  /as the court ruled|count: life|Life imprisonment|life in prison|Life without parole|§ 9718\.2\):? Life|Life if |sentence is life|(?:at least|minimum of) (?:10|25) years (?:if|in prison|when|the maximum)|\b(?:20|25)-year (?:minimum|mandatory)|requires at least 25 years|or 50 (?:years )?under|\b50 years/i;
/* The history itself, called ruled on. “It does not apply, as ruled” is right where that is the ruling. */
const RULED = /(?<!does not apply), as ruled/i;
const LAWYER = ['row', 'page', 'spoken', 'totals', 'plea', 'short', 'full', 'preview'];
/* The two statutes, one charge each, with what the ordinary law gives it. */
const KINDS = [
  { kind: 'sexual', id: LISTED, section: '§ 9718.2', years: 7 },
  { kind: 'violent', id: BATTERED, section: '§ 9714', years: 20 },
];
for (const { kind, id, section, years } of KINDS) {
  test(`D01 ${section}: a ruling that two count, and then the answer No, is a conflict on every surface and brings no repeat-offender figure`, async () => {
    for (const ruling of ['two', 'one']) {
      const state = on(id, { [kind]: 'none', ruling: { [kind]: ruling } }),
        said = await printed(state),
        v = M.caseView(state);
      nowhere(said, SENTENCE, `${section}, ruling ${ruling}, answer No`);
      nowhere(said, RULED, `${section}, ruling ${ruling}, answer No`);
      for (const k of LAWYER) assert.match(said[k], /held back/i, `${k} does not say that a result is held back`);
      for (const k of ['page', 'totals', 'plea', 'short', 'full', 'preview'])
        assert.match(said[k], /conflicting history/i, `${k} does not name the conflict`);
      assert.match(
        said.client,
        /Your sentence is still being checked\. Do not decide whether to plead from these figures/,
      );
      assert.equal(said.client.match(/Your sentence is still being checked/g).length, 1, 'the warning stands once');
      /* What does not turn on the conflict stays, and is called what it is. */
      const max = v.totals.rows.find(r => r.key === 'maximum');
      assert.equal(flat(max.both || max.together), years + ' years');
      assert.equal(max.label, 'Ordinary maximum');
      assert.ok(v.views[0].range, 'the guideline range does not turn on the conflict');
      assert.ok(v.totals.scenarios.every(s => s.family !== kind || s.held));
      /* The ruling is still in the case. */
      assert.equal(state.history.ruling[kind], ruling);
    }
  });
  test(`D01 ${section}: once someone settles that nothing earlier counts, the ordinary limit stands alone`, async () => {
    for (const o of [
      { [kind]: 'none' },
      { [kind]: 'none', ruling: { [kind]: 'none' } },
      { ruling: { [kind]: 'none' } },
    ]) {
      const state = on(id, o),
        v = M.caseView(state),
        said = await printed(state);
      nowhere(said, SENTENCE, `${section}, ${JSON.stringify(o)}`);
      nowhere(said, RULED, `${section}, ${JSON.stringify(o)}`);
      nowhere(
        said,
        /held back|conflicting history|does not match the other answers/i,
        `${section}, ${JSON.stringify(o)}`,
      );
      assert.equal(flat(v.views[0].maxFull), years + ' years');
      assert.deepEqual(
        M.altsOf(v.totals, 'maximum').filter(a => a.family === kind),
        [],
      );
      assert.ok(!v.conditions.some(k => k.cite.includes(section)), 'a minimum under ' + section + ' is still listed');
    }
  });
  test(`${section}: a ruling still settles a history that nobody answered, and one that fits what was entered`, () => {
    /* Corrected by hand on December 27, 2026, for accepted decision A02: the figures are the same, and a maximum that is only the pair of a mandatory minimum now reads “or more”, because it is no limit. */
    const max = {
      sexual: { one: '50 years or more', two: /^Life/ },
      violent: { one: '20 years', two: '50 years or more' },
    }[kind];
    for (const ruling of ['one', 'two']) {
      const s = M.caseView(on(id, { ruling: { [kind]: ruling } })).totals.scenarios.filter(x => x.family === kind);
      assert.deepEqual(
        s.map(x => x.id + ':' + x.status),
        [`${kind}-${ruling}:found`],
      );
      const got = flat(s[0].maximum.both || s[0].maximum.together);
      typeof max[ruling] === 'string' ? assert.equal(got, max[ruling]) : assert.match(got, max[ruling]);
    }
  });
  test(`${section}: a ruling that counts more than the convictions entered allow is a conflict, and one more entry settles it`, () => {
    const A = entry(kind, 'a', '2012-02-01', '2013-02-01', '2013-04-01', '2015-04-01', 'A'),
      B = entry(kind, 'b', '2017-02-01', '2018-02-01', '2018-04-01', '2020-04-01', 'B'),
      late = entry(kind, 'l', '2026-11-01', '2026-12-01', '2026-12-10', '', 'A'),
      status = (list, ruling) =>
        M.caseView(on(id, { [kind]: 'some', list, ruling: { [kind]: ruling } }))
          .totals.scenarios.filter(x => x.family === kind)
          .map(x => x.id + ':' + x.status);
    assert.deepEqual(status([A], 'two'), [kind + '-held:held'], 'one conviction and a ruling for two');
    assert.deepEqual(status([late], 'one'), [kind + '-held:held'], 'a conviction that came after this offense');
    assert.deepEqual(status([A, B], 'two'), [kind + '-two:found']);
    assert.deepEqual(status([A], 'one'), [kind + '-one:found']);
    /* The court may leave out a conviction that the entries would allow. */
    assert.deepEqual(status([A, B], 'one'), [kind + '-one:found']);
    assert.deepEqual(status([A, B], 'none'), []);
  });
}
test('D01 the notice names the ruling, the answer, and what holds if nothing counts', () => {
  const text = o =>
    flat(
      M.caseView(on(LISTED, o))
        .views[0].alerts.map(a => a.text)
        .join(' '),
    );
  const no = text({ sexual: 'none', ruling: { sexual: 'two' } });
  assert.match(no, /two or more qualifying convictions/);
  assert.match(no, /you answered that there were none/);
  assert.match(no, /No repeat-offender figure or total/);
  assert.match(no, /If the ruling stands, .* too low/);
  assert.match(no, /ordinary maximum of 7 years and no § 9718\.2 minimum/);
  assert.match(text({ sexual: 'none', ruling: { sexual: 'one' } }), /one qualifying conviction/);
});
/* Item 1 of the first review: these lines are not listed in § 9799.14, or not for a parent, guardian or other lawful custodian. */
const REPEAT =
  /9718\.2|sexrepeat|listed sexual offenses?, or (?:an )?equivalent|repeat-offender|held back|conflicting history|does not match the other answers/i;
test('D01 lines 202, 204 and 271 and a lawful custodian stay out, whatever was ruled and answered', async () => {
  for (const history of [{ sexual: 'none', ruling: { sexual: 'two' } }, { ruling: { sexual: 'two' } }]) {
    for (const id of [202, 204, 271]) nowhere(await printed(on(id, history)), REPEAT, 'line ' + id);
    for (const id of [201, 203, 205])
      for (const custodian of ['parent', 'other'])
        nowhere(await printed(on([[id, { custodian }]], history)), REPEAT, `line ${id}, ${custodian}`);
  }
});
test('D01 in a mixed case the conflict holds back the listed count alone', async () => {
  for (const other of [202, 204, 271, [201, { custodian: 'parent' }], [203, { custodian: 'other' }]]) {
    const state = on([other, LISTED], { sexual: 'none', ruling: { sexual: 'two' } }),
      v = M.caseView(state);
    nowhere(await printed(state), SENTENCE, 'mixed with ' + other);
    const told = x => x.alerts.filter(a => /conflicting history/i.test(a.text)).length;
    assert.deepEqual(v.views.map(told), [0, 1], 'the notice belongs to the listed count alone');
    const s = v.totals.scenarios.filter(x => x.family === 'sexual');
    assert.deepEqual(
      s.map(x => [x.id, x.ids]),
      [['sexual-held', [2]]],
    );
    assert.match(flat(M.altName(M.altsOf(v.totals, 'maximum')[0])), /charge 2, § 9718\.2/);
    assert.deepEqual(
      M.altsOf(v.views[0].solo, 'maximum').filter(x => x.held || x.family === 'sexual'),
      [],
    );
  }
});
/* R09. Two offenses, January 31, 2024 and October 3, 2026, and a conviction of February 11, 2025 between them. Only the later one followed a conviction. Together the maximums are 7 and 50 years, 57 in sequence. */
const EARLY = [LISTED, { offenseDate: '2024-01-31' }],
  LATE = [LISTED, { offenseDate: OFFENSE }],
  BETWEEN = entry('sexual', 'p', '2024-06-01', '2025-02-11', '2025-03-20', '', 'A', { confined: 'no' }),
  after = (counts, more = {}, o = {}) =>
    M.caseView(on(counts, { sexual: 'some', list: [BETWEEN], ruling: { sexual: 'one' }, ...more }, o)),
  say = s => [flat(s.minimum.both || s.minimum.apart), flat(s.maximum.together), flat(s.maximum.apart)];
test('R09 one ruling does not make both counts a repeat offense: only the later one can use the conviction', async () => {
  for (const [counts, late] of [
    [[EARLY, LATE], 2],
    [[LATE, EARLY], 1],
  ]) {
    const v = after(counts),
      s = v.totals.scenarios.filter(x => x.family === 'sexual');
    assert.deepEqual(
      s.map(x => [x.id, x.ids]),
      [['sexual-one', [late]]],
    );
    assert.deepEqual(say(s[0]), ['25 years', '50 years or more', '57 years or more']);
    assert.notEqual(s[0].status, 'found', 'nobody has said which count the ruling covers');
    assert.match(s[0].needs.join('; '), /which charge the court’s ruling covers/);
    const early = v.views.find(x => x.id !== late);
    assert.deepEqual(
      early.info.branches.filter(b => b.family === 'sexual'),
      [],
    );
    assert.equal(flat(early.maxFull), '7 years');
    const state = on(counts, { sexual: 'some', list: [BETWEEN], ruling: { sexual: 'one' } });
    nowhere(await printed(state), /\b100 years|\b50 years in prison if the sentences run one after/, 'both counts');
  }
});
test('R09 a ruling that is tied to a count speaks for that count, and for its copy in the offer', () => {
  const tied = after([EARLY, LATE], { covers: { sexual: ['c2'] } });
  assert.deepEqual(
    tied.totals.scenarios.filter(x => x.family === 'sexual').map(x => [x.id, x.ids, x.status]),
    [['sexual-one', [2], 'found']],
  );
  /* Tied to the count that the dates rule out, it is a conflict there, and the other count goes by the facts. */
  const wrong = after([EARLY, LATE], { covers: { sexual: ['c1'] } });
  assert.deepEqual(
    wrong.totals.scenarios.filter(x => x.family === 'sexual').map(x => [x.id, x.ids, x.status]),
    [
      ['sexual-held', [1], 'held'],
      ['sexual-one', [2], 'fits'],
    ],
  );
  const offer = [charge(...LATE)].map(c => ({ ...c, uid: 'o2', n: 2 })),
    c = on(
      [EARLY, LATE],
      { sexual: 'some', list: [BETWEEN], ruling: { sexual: 'one' }, covers: { sexual: ['c2'] } },
      { offer, side: 'offer' },
    );
  c.charges.forEach((x, i) => (x.n = i + 1));
  assert.deepEqual(
    M.caseView(c, 'offer')
      .totals.scenarios.filter(x => x.family === 'sexual')
      .map(x => [x.id, x.ids, x.status]),
    [['sexual-one', [2], 'found']],
  );
});
test('R09 a ruling that fits no count of the case is a conflict on each', () => {
  const both = after([EARLY, [LISTED, { offenseDate: '2024-03-31' }]]);
  assert.deepEqual(
    both.totals.scenarios.filter(x => x.family === 'sexual').map(x => [x.id, x.ids]),
    [['sexual-held', [1, 2]]],
  );
  /* A count that was withdrawn is not asked about, and the ruling then belongs to the one that is left. */
  const state = on([EARLY, LATE], { sexual: 'some', list: [BETWEEN], ruling: { sexual: 'one' } });
  state.charges[0].outcome = 'withdrawn';
  assert.deepEqual(
    M.caseView(state)
      .totals.scenarios.filter(x => x.family === 'sexual')
      .map(x => [x.id, x.ids, x.status]),
    [['sexual-one', [2], 'found']],
  );
});
test('R09 “it does not apply” reaches only the count it was said of', () => {
  const v = o =>
    after([LATE, LATE], { ruling: { sexual: 'none' }, ...o })
      .totals.scenarios.filter(x => x.family === 'sexual')
      .map(x => [x.id, x.ids, x.status]);
  assert.deepEqual(v({}), [['sexual-one', [1, 2], 'fits']]);
  assert.deepEqual(v({ covers: { sexual: ['c1'] } }), [['sexual-one', [2], 'fits']]);
  assert.deepEqual(v({ covers: { sexual: ['c1', 'c2'] } }), []);
});
/* D02. A of January 9 and B of February 8, 2024 were sentenced together on May 2, 2024, and the person was released on October 1. C is an offense of March 5, 2025. The present offense is of October 3, 2026.
   A and B alone are out of order, so without C there is one earlier conviction. With C there are two. While nobody knows whether C counts, both results are open. */
for (const { kind, id, section } of KINDS)
  test(`D02 ${section}: a third conviction that may not count leaves both results open`, () => {
    const at = listed => {
        const l = [
          entry(kind, 'a', '2024-01-09', '2024-04-02', '2024-05-02', '2024-10-01', 'A'),
          entry(kind, 'b', '2024-02-08', '2024-04-02', '2024-05-02', '2024-10-01', 'B'),
          entry(kind, 'c', '2025-03-05', '2025-06-02', '2025-07-01', '2026-02-01', 'C', { listed }),
        ];
        return {
          p: priors({ ...blankHistory(), [kind]: 'some', list: l }, kind, OFFENSE),
          ids: M.caseView(on(id, { [kind]: 'some', list: l }))
            .totals.scenarios.filter(x => x.family === kind)
            .map(x => x.id + ':' + x.status),
        };
      },
      [no, unknown, yes] = ['no', '', 'yes'].map(at);
    assert.deepEqual([no.p.can, no.p.known], [[1], true]);
    assert.deepEqual([yes.p.can, yes.p.known], [[2], true]);
    assert.deepEqual([unknown.p.can, unknown.p.known], [[1, 2], false]);
    assert.ok(
      unknown.p.missing.some(t => /listed/.test(t)),
      'it does not ask whether C is listed',
    );
    assert.deepEqual(no.ids, [kind + '-one:fits']);
    assert.deepEqual(unknown.ids, [kind + '-one:open', kind + '-two:open']);
    assert.deepEqual(yes.ids, [kind + '-two:fits']);
  });
test('D02 two confirmed convictions from two transactions still settle it, whatever a third one is', () => {
  const l = [
    entry('sexual', 'a', '2012-02-01', '2013-02-01', '2013-04-01', '2015-04-01', 'A'),
    entry('sexual', 'b', '2017-02-01', '2018-02-01', '2018-04-01', '2020-04-01', 'B'),
    entry('sexual', 'c', '2021-02-01', '2022-02-01', '2022-04-01', '2023-04-01', 'C', { listed: '' }),
  ];
  assert.deepEqual(priors({ ...blankHistory(), sexual: 'some', list: l }, 'sexual', OFFENSE).can, [2]);
});
test('the plea comparison shows the conflict on the side where the count stands, and nowhere calls the offer safer', () => {
  const c = on(
    [LISTED, 202],
    { sexual: 'none', ruling: { sexual: 'two' } },
    { offer: [{ ...charge(202), uid: 'o2', n: 2 }] },
  );
  c.charges.forEach((x, i) => (x.n = i + 1));
  const x = M.compareView(c),
    max = x.figures.find(f => f.key === 'maximum');
  assert.match(flat(max.a.gaps.join(' ')), /held back/i);
  assert.doesNotMatch(flat(max.b.gaps.join(' ')), /held back/i);
  nowhere({ compare: flat(strings(x.figures).join(' | ')) }, SENTENCE, 'the comparison');
});
test('a charge that is only looked up never takes over a ruling that was made on the case', () => {
  const c = on([LATE], { sexual: 'some', list: [BETWEEN], ruling: { sexual: 'one' } }),
    look = M.charge(
      { uid: 'look', spec: { offense: LISTED }, facts: { offenseDate: OFFENSE }, own: null },
      '0',
      1,
      M.aboutOf(c),
    );
  assert.deepEqual(
    look.info.branches.filter(b => b.family === 'sexual').map(b => b.id + ':' + b.status),
    ['sexual-one:fits'],
  );
});
test('a case kept in an earlier version: the held result stands in the saved words as one sentence, and no figure is promised', async () => {
  const { shownBy } = await server.ssrLoadModule('/src/app/saved.js'),
    says = c => shownBy(c).charged.counts[0].says.depends;
  const held = says(on([LISTED], { sexual: 'none', ruling: { sexual: 'two' } }));
  assert.match(
    held,
    /^Held back\. A saved court ruling conflicts with the earlier convictions entered, so no § 9718\.2 minimum is shown$/,
  );
  /* The words of an open result stay as they were. */
  const open = says(on([LISTED], { sexual: '' }));
  assert.match(open, /: at least 25 years, a maximum of 50 years or more/);
  for (const t of [held, open]) assert.doesNotMatch(t, /\.\s*:|another result/);
});
