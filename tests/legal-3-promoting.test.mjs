/* A first or second offense of promoting prostitution that is a third-degree felony because of compulsion, or because of who was promoted: the prior offense group, the score, and when the family points count.
   Worked out by hand, never from the app:
   18 Pa.C.S. § 3027, from September 18, 2026. Subsection (a)(5) to (9): first offense M-2, second M-1, third F-3, (c)(1)(i)(D), (ii), (iii). Compulsion, (i)(B), or a spouse, child, ward or someone in the actor's care, (i)(C), makes any of them F-3. 18 Pa.C.S. §§ 1101(3), 1103(3): 7 years and $15,000.
   The prior offense group is 3 under 204 Pa. Code § 303a.4(a)(3)(iii)(B)(I): an unlisted F-3 in chapters 25 to 32 of Title 18. The score is 9, the default for an F-3 in § 303a.11(a), and stays provisional.
   The family points are 2, § 303a.3(b)(5)(iv). A fact that already set the grade adds none, § 303a.3(b)(3). On these lines they are added only on a separate finding of the court: 9 + 2 = 11.
   Printed matrix, 204 Pa. Code § 303a.14, at prior record scores 0 to 4. Score 9: 3 to 6, 4 to 7, 5 to 8, 6 to 9, 12 to 18 months. Score 11: 7 to 10, 8 to 11, 12 to 18, 16 to 22, 20 to 26. At score 1 the M-2 with 4 + 2 = 6 is 24 months of probation, and with 4 it is 12. */
import {
  test,
  assert,
  server,
  M,
  Engine,
  charge,
  caseOf,
  everywhere,
  nowhere,
  flat,
  pages,
  done,
} from './review/kit.mjs';
import { reader } from '../tools/words.mjs';
test.after(done);

const app = await reader(server),
  Saved = await server.ssrLoadModule('/src/app/saved.js'),
  NEW = { offense: '2026-10-01' },
  /* No weapon and no gain, so no other fact has a figure like the ones that are looked for. */
  PLAIN = { dw: 'no', gang: 'no', gainStatus: 'none' },
  promo = (list, o = {}) =>
    caseOf(
      list.map(([id, facts = {}]) => charge(id, { ...PLAIN, ...facts })),
      { dates: NEW, ...o },
    ),
  view = (facts, id = FIRST[0], o = {}) => M.caseView(promo([[id, facts]], o)).views[0],
  /* Every result for the range of one charge: its grade, its score and its months. The first one is what the app stands on. */
  scores = v => [
    [v.row.grade, v.row.ogs, flat(v.range.words)],
    ...v.ranges.map(r => [r.grade, r.ogs, flat(r.range.words)]),
  ],
  /* { page: all its words }, with what is read aloud. The court view and the charge page list what a weapon would bring, and 9 + 2 for one is 8 to 11 months as well, so those rows are left out. */
  WEAPON = /(?:Possessed|Used),? (?:[\d–]+(?: RC)?, )?\d+ to \d+ months/g,
  read = async state =>
    Object.fromEntries(
      Object.entries(await app.surfaces(state)).map(([k, x]) => [
        k,
        flat([...x.seen, ...x.said].join(' ')).replace(WEAPON, 'a weapon'),
      ]),
    ),
  on = (said, names, re, why = '') =>
    names.forEach(n => assert.match(said[n], re, `${n} does not say it${why && ': ' + why}`)),
  LAWYER = ['Case', 'Court view', 'Charge detail 1', 'Short report', 'Full report'],
  CLIENT = 'Client report',
  /* The first and the second offense under each of the paragraphs (5) to (9). */
  FIRST = [2732, 2735, 2738, 2741, 2744],
  SECOND = [2733, 2736, 2739, 2742, 2745],
  THIRD = 2734,
  ASSAULT = 85, // § 2701(a)(1), M-2, score 7
  NINE = ['F-3', '9', '4 to 7 months'],
  ELEVEN = ['F-3', '11', '8 to 11 months'],
  M2 = ['M-2', '6', '24 months (2 years) of probation'],
  /* A relationship that is entered, and no finding of the court. “yes” is an entry that does not say what it rests on. */
  UNFOUND = ['admitted', 'agreed', 'yes'],
  /* The question on a separate finding, and whether it is on the page. */
  asksApart = v => M.asksOf(v).includes('familyApart');

/* ---- the group and the score ---- */
test('each of the ten lines has score 9, provisional, and prior offense group 3, with the rule for the group', () => {
  const own = Engine.ownLines().filter(e => e.answered);
  assert.deepEqual(
    own.map(e => e.id).sort(),
    [5, 6, 7, 8, 9].flatMap(n => [`own:promoting-${n}-compelled`, `own:promoting-${n}-in-care`]),
  );
  for (const e of own) {
    assert.deepEqual([e.cls, e.ogs, M.pogText(e.pog)], ['F-3', '9', '3'], e.id);
    const [first] = e.notes;
    assert.ok(first.provisional, e.id);
    assert.match(first.text, /^Provisional: /);
    assert.match(first.text, /group 3 comes from § 303a\.4\(a\)\(3\)\(iii\)\(B\)\(I\)/);
    assert.match(first.text, /An attorney must confirm the score and the group\./);
    assert.match(first.cite, /303a\.4\(a\)\(3\)\(iii\)\(B\)\(I\)/);
  }
});
test('every first and second offense on either ground stands at 9 and group 3, with the months of the matrix', () => {
  for (const [ground, line] of [
    [{ compelled: 'yes' }, 'compelled'],
    [{ inCare: 'yes', compelled: 'no' }, 'in-care'],
  ])
    [FIRST, SECOND].forEach(l =>
      l.forEach((id, i) => {
        const v = view({ dv: 'no', ...ground }, id);
        assert.equal(v.row.entry.id, `own:promoting-${i + 5}-${line}`);
        assert.equal(M.pogText(v.row.entry.pog), '3', v.row.entry.id);
        assert.deepEqual([v.maxFull, v.fine], ['7 years', 'Up to $15,000']);
        assert.deepEqual(scores(v), [NINE], `${id} ${line}`);
      }),
    );
  ['3 to 6', '4 to 7', '5 to 8', '6 to 9', '12 to 18'].forEach((months, prs) =>
    assert.deepEqual(
      scores(view({ compelled: 'yes', dv: 'no' }, FIRST[0], { prs: String(prs) })),
      [['F-3', '9', `${months} months`]],
      `prior record score ${prs}`,
    ),
  );
  ['7 to 10', '8 to 11', '12 to 18', '16 to 22', '20 to 26'].forEach((months, prs) => {
    const [only, ...more] = scores(
      view({ compelled: 'yes', inCare: 'no', dv: 'found' }, FIRST[0], { prs: String(prs) }),
    );
    assert.equal(only[1], '11');
    /* From two years on the app adds the same time in years. */
    assert.ok(only[2].startsWith(`${months} months`), `prior record score ${prs}: ${only[2]}`);
    assert.deepEqual(more, []);
  });
});

/* ---- when the family points count ---- */
/* compelled, inCare, familyApart, what stands first and what stands beside it. */
const TABLE = {
  /* An admission or an agreement is no finding of the court. */
  unfound: [
    ['yes', '', '', [NINE, ELEVEN]],
    ['yes', 'no', '', [NINE, ELEVEN]],
    ['yes', 'yes', '', [NINE, ELEVEN]],
    ['', 'yes', '', [NINE, ELEVEN]],
    ['no', 'yes', '', [NINE]],
    ['', '', '', [M2, NINE, ELEVEN]],
    ['no', 'no', '', [M2]],
  ],
  found: [
    /* Compulsion alone sets the grade, so the finding is a fact of its own. */
    ['yes', 'no', '', [ELEVEN]],
    /* Whether the relationship can set the grade too is not answered yet. */
    ['yes', '', '', [NINE, ELEVEN]],
    /* Both are proved: the lawyer says whether the finding is separate. */
    ['yes', 'yes', '', [NINE, ELEVEN]],
    ['yes', 'yes', 'yes', [ELEVEN]],
    ['yes', 'yes', 'no', [NINE]],
    /* The relationship alone sets the grade. */
    ['no', 'yes', '', [NINE]],
    ['', 'yes', '', [NINE, ELEVEN]],
    ['', '', '', [M2, NINE, ELEVEN]],
    ['no', 'no', '', [M2]],
  ],
};
test('the points are added only on a court finding that did not already set the grade, in any order of the answers', () => {
  for (const [table, basis] of [
    [TABLE.unfound, UNFOUND],
    [TABLE.found, ['found']],
  ])
    for (const dv of basis)
      for (const [compelled, inCare, familyApart, want] of table)
        for (const facts of [
          { dv, compelled, inCare, familyApart },
          { familyApart, inCare, compelled, dv },
        ])
          for (const id of [FIRST[0], FIRST[4]])
            assert.deepEqual(scores(view(facts, id)), want, `${id} ${JSON.stringify(facts)}`);
  /* A second offense is graded the same way: score 9 on the ground, and 11 only with the finding. */
  for (const id of SECOND) {
    assert.deepEqual(scores(view({ dv: 'admitted', compelled: 'yes' }, id)), [NINE, ELEVEN]);
    assert.deepEqual(scores(view({ dv: 'found', compelled: 'yes', inCare: 'no' }, id)), [ELEVEN]);
  }
  /* No relationship, or one that is only alleged and that nobody has to answer for here. */
  assert.deepEqual(scores(view({ dv: 'no', compelled: 'yes', inCare: 'yes' })), [NINE]);
  assert.deepEqual(scores(view({ dv: 'alleged', compelled: 'yes', inCare: 'yes' })), [NINE]);
});
test('an answer about a separate finding that is not asked for counts for nothing', () => {
  /* It can be left over from other answers, and it can stand in a stored case. */
  for (const [facts, want] of [
    [{ dv: 'found', compelled: 'yes', inCare: 'no', familyApart: 'no' }, [ELEVEN]],
    [{ dv: 'found', compelled: 'yes', inCare: '', familyApart: 'no' }, [NINE, ELEVEN]],
    [{ dv: 'found', compelled: 'yes', inCare: '', familyApart: 'yes' }, [NINE, ELEVEN]],
    [{ dv: 'found', compelled: '', inCare: 'yes', familyApart: 'yes' }, [NINE, ELEVEN]],
    [{ dv: 'found', compelled: '', inCare: 'yes', familyApart: 'no' }, [NINE, ELEVEN]],
    [{ dv: 'found', compelled: 'no', inCare: 'yes', familyApart: 'yes' }, [NINE]],
    [{ dv: 'found', compelled: '', inCare: '', familyApart: 'no' }, [M2, NINE, ELEVEN]],
    ...UNFOUND.flatMap(dv => [
      [{ dv, compelled: 'yes', inCare: 'yes', familyApart: 'yes' }, [NINE, ELEVEN]],
      [{ dv, compelled: 'yes', inCare: 'yes', familyApart: 'no' }, [NINE, ELEVEN]],
    ]),
    [{ dv: 'no', compelled: 'yes', inCare: 'yes', familyApart: 'yes' }, [NINE]],
  ]) {
    assert.deepEqual(scores(view(facts)), want, JSON.stringify(facts));
    assert.ok(!asksApart(view(facts)), JSON.stringify(facts));
  }
  /* On a line of the Commission's list it moves nothing either: 9 + 2 for the third offense. */
  for (const familyApart of ['', 'yes', 'no'])
    assert.equal(view({ dv: 'found', familyApart }, THIRD).row.ogs, '11', familyApart);
});
test('the question is asked only where both grounds are proved and the court has found the relationship', async () => {
  const LABEL = /Is the court’s family finding separate from what set the grade\?/;
  for (const dv of ['', 'no', 'alleged', 'admitted', 'agreed', 'yes', 'found'])
    for (const compelled of ['', 'yes', 'no'])
      for (const inCare of ['', 'yes', 'no'])
        assert.equal(
          asksApart(view({ dv, compelled, inCare })),
          dv === 'found' && compelled === 'yes' && inCare === 'yes',
          [dv, compelled, inCare].join(),
        );
  assert.ok(!asksApart(view({ dv: 'found' }, THIRD)));
  const asked = await read(promo([[FIRST[0], { dv: 'found', compelled: 'yes', inCare: 'yes' }]])),
    closed = await read(promo([[FIRST[0], { dv: 'found', compelled: 'no', inCare: 'yes' }]]));
  on(asked, ['Charge detail 1'], LABEL);
  nowhere(closed, LABEL, 'a question that nothing waits for');
  /* The relationship alone: 9 on every page, and 11 on none. */
  on(closed, [...LAWYER, CLIENT], /4 to 7 months/);
  nowhere(closed, /8 to 11 months|OGS 11|separate family finding/, 'points for the fact that set the grade');
  on(
    closed,
    ['Court view', 'Charge detail 1', 'Short report', 'Full report'],
    /The relationship already sets the grade/,
  );
});

/* ---- the other lines keep their rule ---- */
test('every other line adds the points on an admission or an agreement as before', () => {
  for (const dv of [...UNFOUND, 'found']) {
    /* The listed first offense: 4 + 2. The second: 7 + 2. The third is an F-3 already: 9 + 2. A simple assault: 7 + 2. */
    for (const [id, ogs] of [
      [FIRST[0], '6'],
      [SECOND[0], '9'],
      [THIRD, '11'],
      [ASSAULT, '9'],
    ]) {
      const v = view({ dv, ...(id !== THIRD && { compelled: 'no', inCare: 'no' }) }, id);
      assert.equal(v.row.ogs, ogs, `${id} ${dv}`);
      assert.ok(v.row.adjustments.dv, `${id} ${dv}`);
      assert.ok(!v.row.kin, `${id} ${dv}`);
    }
  }
  /* The groups of the listed lines stay the ones of the list. */
  assert.deepEqual(
    [FIRST[0], SECOND[0], THIRD].map(id => M.pogText(view({}, id).row.entry.pog)),
    ['1', '3', '3'],
  );
});
test('an attempt follows its line: 9 with 11 beside it on an admission, and 11 on a separate finding', () => {
  for (const [facts, want] of [
    [{ dv: 'admitted', compelled: 'yes' }, [NINE, ELEVEN]],
    [{ dv: 'found', compelled: 'yes', inCare: 'no' }, [ELEVEN]],
  ])
    assert.deepEqual(scores(view({ ...facts, inchoate: true })), want);
});

/* ---- every page ---- */
const CONDITION = /separate court finding that the victim was a family or household member/,
  ON_TOP =
    /If the judge separately finds that the other person was family or lived with you, and that is not what made the charge more serious: a minimum of 8 to 11 months/;
test('compulsion with an admission: 4 to 7 months lead on every page, and 8 to 11 stand beside them with their condition', async () => {
  const state = promo([[FIRST[0], { dv: 'admitted', compelled: 'yes' }]]),
    said = await read(state);
  on(said, [...LAWYER, CLIENT], /4 to 7 months/);
  for (const n of [...LAWYER, CLIENT]) {
    const [nine, eleven] = ['4 to 7 months', '8 to 11 months'].map(t => said[n].indexOf(t));
    assert.ok(eleven > nine, `${n}: the figure without the points comes first`);
  }
  on(said, ['Case', 'Short report', 'Full report'], /With a separate family finding \(§ 3027\(c\)\(1\)\(i\)\)/);
  on(said, ['Court view', 'Charge detail 1'], /With a separate family finding \(OGS 11\) 8 to 11 months/);
  on(said, LAWYER.slice(1), CONDITION);
  on(said, ['Court view', 'Charge detail 1', 'Full report'], /this needs a separate court finding/);
  on(said, ['Charge detail 1'], /An admission or an agreement alone does not add them\./);
  on(said, ['Charge detail 1', 'Short report', 'Full report'], /Prior offense group 3(?! or|, open)/);
  nowhere(said, /prior offense group (?:2|is open)|2 or 3, open/i, 'another group');
  /* The client reads the condition in plain words, and nothing of scores, groups or sections. */
  on(said, [CLIENT], ON_TOP);
  assert.doesNotMatch(said[CLIENT], /family points|separate court finding|OGS|offense group|303a/);
  /* Page one of either report stands alone. */
  for (const kind of ['short', 'full']) {
    const [one] = await pages(kind, state);
    assert.match(one, /4 to 7 months/, kind);
    assert.match(one, /With a separate family finding .{0,40}OGS 11\. Range 8 to 11 months\./, kind);
  }
  /* The plea list and the totals, as the kit reads them. */
  const all = await everywhere(state);
  assert.match(all.totals, /4 to 7 months/);
  assert.match(all.totals, /8 to 11 months/);
});
test('both grounds proved and a court finding: yes leaves 11 alone, no leaves 9 alone with the reason', async () => {
  const both = { dv: 'found', compelled: 'yes', inCare: 'yes' },
    yes = await read(promo([[FIRST[0], { ...both, familyApart: 'yes' }]])),
    no = await read(promo([[FIRST[0], { ...both, familyApart: 'no' }]]));
  on(yes, [...LAWYER, CLIENT], /8 to 11 months/);
  nowhere(
    yes,
    /4 to 7 months|With a separate family finding|this needs a separate court finding/,
    'a point that is closed',
  );
  on(no, [...LAWYER, CLIENT], /4 to 7 months/);
  nowhere(
    no,
    /8 to 11 months|OGS 11|With a separate family finding|this needs a separate court finding/,
    'a point that is closed',
  );
  on(
    no,
    ['Case', 'Charge detail 1', 'Full report'],
    /You answered that the court’s family finding is not separate from what set the grade, so its points are not added again\. 204 Pa\. Code § 303a\.3\(b\)\(3\)/,
  );
});
test('whether the points count changes no consequence, and the duties still know of a family member', () => {
  const at = facts => promo([[FIRST[0], { compelled: 'yes', inCare: 'yes', ...facts }]]),
    rulesOf = facts =>
      M.caseView(at(facts))
        .consequences.map(m => m.rule.id)
        .sort(),
    counted = { dv: 'found', familyApart: 'yes' };
  for (const facts of [
    counted,
    { dv: 'found', familyApart: 'no' },
    { dv: 'found' },
    { dv: 'admitted' },
    { dv: 'yes' },
  ]) {
    assert.deepEqual(rulesOf(facts), rulesOf(counted), JSON.stringify(facts));
    assert.deepEqual(
      M.hitsOf(at(facts)).map(h => h.dv),
      [true],
      JSON.stringify(facts),
    );
  }
  assert.deepEqual(
    M.hitsOf(at({ dv: 'no' })).map(h => h.dv),
    [false],
  );
});

/* ---- more than one charge ---- */
test('two charges: each has its own answer, and the note on what is open names the one that needs a finding', () => {
  /* Nobody has answered the family question on the third offense (a yes adds 2 points), nor on the compulsion charge (a yes alone does not). */
  const v = M.caseView(
    promo([
      [FIRST[0], { compelled: 'yes', inCare: 'no', dv: '' }],
      [THIRD, { dv: '' }],
    ]),
  );
  assert.ok(
    flat(JSON.stringify(v.notes)).includes(
      'a family or household member by 2 points (on charge 1, only on a separate court finding that did not already set the grade)',
    ),
  );
  /* A finding on the first charge says nothing of the second. */
  const [a, b] = M.caseView(
    promo([
      [FIRST[0], { compelled: 'yes', inCare: 'no', dv: 'found' }],
      [FIRST[4], { compelled: 'yes', inCare: 'no', dv: 'admitted' }],
    ]),
  ).views;
  assert.deepEqual([scores(a), scores(b)], [[ELEVEN], [NINE, ELEVEN]]);
});
test('an offer with an admission in place of the finding: 8 to 11 months against 4 to 7, with 8 to 11 still possible', async () => {
  const state = {
    ...promo([[FIRST[0], { dv: 'found', compelled: 'yes', inCare: 'no' }]]),
    offer: [{ ...charge(FIRST[0], { ...PLAIN, dv: 'admitted', compelled: 'yes', inCare: 'no' }), uid: 'o1' }],
  };
  const said = await read(state);
  assert.match(
    said.Comparison,
    /Guideline range for the minimum As charged 8 to 11 months Offer 4 to 7 months.{0,120}Offer\. With a separate family finding \(§ 3027\(c\)\(1\)\(i\)\): 8 to 11 months/,
  );
});

/* ---- a stored case ---- */
test('a case from before keeps every answer, reads the new question as unanswered, and says that its range has changed', () => {
  const BLANK = {
      id: 'blank',
      label: '',
      prs: null,
      profile: {},
      offer: null,
      side: 'charged',
      charges: [],
      updated: 0,
    },
    /* What the earlier version showed on an admission: score 11 and 8 to 11 months. Today only a separate finding brings these figures. */
    shown = Saved.shownBy(promo([[FIRST[0], { dv: 'found', compelled: 'yes', inCare: 'no' }]])),
    c = promo([[FIRST[0], { dv: 'admitted', compelled: 'yes', inCare: 'no' }]]);
  for (const x of c.charges) delete x.facts.familyApart;
  const stored = JSON.parse(
      JSON.stringify({
        ...Saved.pack(c),
        law: { app: '0.4.1', engine: 'another engine', rules: 'other rules', checked: '2026-12-01' },
        shown,
      }),
    ),
    kept = structuredClone(stored),
    opened = Saved.opened(stored, BLANK);
  assert.deepEqual(stored, kept, 'opening rewrites nothing');
  assert.deepEqual(opened.charges[0].facts, c.charges[0].facts, 'no answer is changed or added');
  assert.ok(!('familyApart' in opened.charges[0].facts));
  assert.deepEqual(scores(M.caseView(opened).views[0]), [NINE, ELEVEN]);
  assert.ok(opened.before, 'the case waits for a look at what changed');
  const [side] = Saved.differences(opened.before, BLANK).sides,
    range = side.counts[0].figures.find(f => /range/i.test(f.label));
  assert.match(flat(range.before), /8 to 11 months/);
  assert.match(flat(range.now), /4 to 7 months/);
  const window = flat(app.screen('Waiting', opened, { waiting: 'review' }, {}).seen.join(' '));
  assert.match(window, /Before 8 to 11 months.{0,80}Now 4 to 7 months/);
  /* With both grounds and a finding, the missing answer reads as not answered: 9 in front, and the question is asked. */
  const both = promo([[FIRST[0], { dv: 'found', compelled: 'yes', inCare: 'yes' }]]);
  delete both.charges[0].facts.familyApart;
  const [v] = M.caseView(Saved.opened(JSON.parse(JSON.stringify(Saved.pack(both))), BLANK)).views;
  assert.deepEqual(scores(v), [NINE, ELEVEN]);
  assert.ok(asksApart(v));
});
