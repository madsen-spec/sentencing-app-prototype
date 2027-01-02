/* Item 7 [D04]. A new DUI after an earlier conviction for DUI after diversion, 75 Pa.C.S. § 3802(h)(1).
   75 Pa.C.S. § 3803(b)(4): a refusal, highest-rate or drug DUI with one prior offense is a first-degree misdemeanor. (b)(4.1)(i.1): a third-degree felony if that one is under § 3802(h)(1). (b)(4.1)(iii): a second-degree
   felony with two, one of them under (h)(1). The other levels: (a)(2), (a)(4), (b)(3). With a passenger under 18: (b)(5)(ii).
   § 3804(a)(3), (b)(3), (b)(4), (c)(3): 10 days and $500 to $5,000; 90 days, then one year, and $1,500 to $10,000; one year and at least $2,500 “following a conviction for violating section 3802(h)(1).”
   18 Pa.C.S. §§ 1101(2) to (4), 1103, 1104: $25,000 and 10 years, $15,000 and 7 years, $10,000 and 5 years, 2 years.
   § 3804(c.2): after one such conviction the sentence runs after every other one, except one with which it must merge.
   § 3806(a), (b)(1): a prior offense is a conviction with a judgment of sentence, in the ten years before this offense or after it. (b)(4): once the diversion program ended more than ten years before this offense, the (h)(1)
   conviction is an ordinary prior offense. Commonwealth v. Shifflett, 335 A.3d 1158 (Pa. 2025): accepting ARD is not a prior offense for sentence.
   Act 58 of 2025, § 10: all of this reaches offenses on or after December 22, 2025.
   204 Pa. Code §§ 303a.3(a)(4)(iii)(B), 303a.11(c): 7 for a minimum under 30 days, 9 from 90 days, 13 from one year, one more for a later offense, and never under the score of the grade (F-3: 9).
   § 303a.14 at a prior record score of 0: 3 to 6 months at 9, 12 to 18 at 13, 16 to 22 at 14.
   42 Pa.C.S. § 9763(c): for a first, second or third offense restrictive DUI probation can stand in place of the jail term, so every one of these minimums carries the same words as the ordinary one.
   Days checked by hand: May 12, 2016 was a Thursday, May 13 a Friday, May 14 a Saturday, May 16 a Monday, May 18 a Wednesday. May 13, 2026 is a Wednesday, May 14 a Thursday, May 16 a Saturday, May 18 a Monday. */
import { test, assert, server, M, charge, caseOf, everywhere, nowhere, row, flat, done } from './review/kit.mjs';
const { outcome } = await server.ssrLoadModule('/src/app/outcome.js');
test.after(done);
const D = '2026-08-12',
  SECOND = 2034, // § 3802(c), second offense, M-1
  THIRD = 2038, // § 3802(c), third offense, F-3
  FIRST = 2031, // § 3802(c), first offense, ungraded
  THEFT = 430, // § 3921(a), F-3, 7 years, $15,000
  SUSPENDED = 1759, // § 1543(b)(1)(iii), M-3, 1 year, at least six months
  HOMICIDE = 1773, // § 3735(a)(1)(i), F-2, 10 years
  /* The lines for refused testing. Their figures come from § 3804(c), which covers a refused breath test and a refused blood test under a valid search warrant. A blank answer prints them with that condition now, so the
     answers are entered here: this file is about what an earlier conviction adds. The other answers are in legal-1-refused.test.mjs. */
  REFUSED = [1947, 1951, 1956, 2726, 2728],
  TESTED = { refusedTest: 'breath', refusedProof: 'admitted' },
  printed = id => charge(id, REFUSED.includes(id) ? TESTED : {});
let n = 0;
const matter = (what, more = {}) => ({ id: 'd' + ++n, kind: 'dui', what, state: 'pa', seen: 'yes', ...more }),
  some = (...l) => ({ dui: 'some', list: l }),
  NONE = { dui: 'none', list: [] },
  /* The program ended on June 15, 2021. The DUI of January 5, 2026 then led to a conviction under § 3802(h)(1). */
  AFTER = { offense: '2026-01-05', completed: '2021-06-15', convicted: '2026-04-14', sentenced: '2026-04-14' },
  h1 = (more = {}) => some(matter('h1', { ...AFTER, ...more })),
  /* A conviction from the years before § 3802(h)(1). */
  OLD = { offense: '2019-03-02', convicted: '2019-09-10', sentenced: '2019-09-10' },
  ordinary = (more = {}) => some(matter('dui', { ...OLD, ...more })),
  view = (ids, history = {}, o = {}) =>
    M.caseView(
      caseOf(
        [].concat(ids).map(id => (typeof id === 'number' ? printed(id) : id)),
        { prs: '0', dates: { offense: D }, history, ...o },
      ),
    ),
  one = (id, history, o) => view(id, history, o).views[0],
  /* A line and entries that contradict each other bring no figures until the lawyer settles which of the two is right (review-26.test.mjs). What the statute makes of the entries is still tested here, on the line as it is printed. */
  asPrinted = (id, history = {}, o = {}) => {
    const s = caseOf([printed(id)], { prs: '0', dates: { offense: D }, history, ...o });
    return M.charge(s.charges[0], s.prs, 1, { ...M.aboutOf(s), reading: true });
  },
  held = x => !!(x.row.none && x.row.none.held),
  on = day => ({ dates: { offense: day } }),
  H1 = /earlier § 3802\(h\)\(1\) conviction/i,
  raised = x => x.info.branches.filter(b => H1.test(b.short)),
  words = a => [a.both || a.together, a.both || a.apart],
  /* The other results of one total, as [concurrent, consecutive]. */
  beside = (v, key) => (row(v, key).alts || []).filter(a => H1.test(a.label)).map(words),
  out = v => M.leftOutOf(v.live).map(x => `${x.title}: ${x.why} ${x.cite}`),
  notes = x => M.notesFor(x).map(k => flat(k.text + ' ' + (k.cite || '')));
/* The result that an earlier (h)(1) conviction brings: grade, score, maximum, minimum, fine, range. What stays as it is in the ordinary result reads “same.” */
const result = (x, i = 0) => {
  const b = raised(x)[i];
  if (!b) return null;
  const at = key => {
      const a = M.altsOf(x.solo, key).find(a => a.id === b.id);
      return a ? a.both || a.together : 'same';
    },
    r = x.ranges.find(r => r.id === b.id);
  return [
    b.grade || x.row.grade,
    b.ogsElse ? [b.ogs, b.ogsElse].sort().join(' or ') : b.ogs || x.row.ogs,
    at('maximum'),
    at('minimum'),
    at('fine'),
    r ? flat(r.range.words) : 'same',
  ];
};
const usual = x => [x.row.grade, x.row.ogs, x.max, flat(x.min.text), x.fine, flat(x.range.words)];
/* Corrected by hand on December 27, 2026, for accepted decision A04: the score of a result with a one-year minimum is 13, or 14 with the point for a later offense. Each stands with its own range, and neither is adopted. The figures of each score are the ones that stood here before. */
const BOTH = '12 to 18 months with OGS 13, or 16 to 22 months with OGS 14',
  RP = ', or restrictive probation',
  M1 = ['M-1', '9', '5 years', '90 days' + RP, '$1,500 to $10,000', '3 to 6 months'],
  F3 = ['F-3', '13 or 14', '7 years', '1 year' + RP, '$2,500 to $15,000', BOTH];

/* ---- the two results ---- */
test('an ordinary second highest-rate DUI is a first-degree misdemeanor: 5 years, 90 days, $1,500 to $10,000', () => {
  for (const history of [
    ordinary(),
    ordinary({ offense: '2026-01-05', convicted: '2026-04-14', sentenced: '2026-04-14' }),
  ]) {
    const v = view(SECOND, history);
    assert.deepEqual(usual(v.views[0]), M1);
    assert.equal(raised(v.views[0]).length, 0, 'the record settles it');
    assert.equal(out(v).filter(t => /^The higher grade or minimum for an earlier DUI matter/.test(t)).length, 1);
  }
});
test('after a conviction under § 3802(h)(1) the same offense is a third-degree felony: 7 years, at least 1 year, $2,500 to $15,000', () => {
  const x = one(SECOND, h1());
  assert.equal(raised(x).length, 1);
  assert.deepEqual(result(x), F3);
  assert.equal(raised(x)[0].status, 'fits');
  /* The result that fits is read first, and the ordinary one stays beside it with its own figures. */
  const lines = M.linesOf(row(view(SECOND, h1()), 'maximum'));
  assert.match(lines[0].name, H1);
  assert.match(lines[0].name, /as entered/);
  assert.equal(lines[1].name, 'Ordinary maximum');
  assert.deepEqual(usual(x), M1);
});
test('refusal, the highest rate and drugs are raised alike', () => {
  for (const id of [1947, 2034, 2053, 2110]) assert.deepEqual(result(one(id, h1())), F3, String(id));
});

/* ---- the order of the sentences ---- */
test('beside a theft of 7 years both maximum columns show 14 after an (h)(1) conviction, and 7 or 12 without one', () => {
  assert.deepEqual(words(row(view([SECOND, THEFT], ordinary()), 'maximum')), ['7 years', '12 years']);
  const v = view([SECOND, THEFT], h1());
  assert.deepEqual(beside(v, 'maximum'), [['14 years', '14 years']]);
  /* The other way round it is the same. */
  assert.deepEqual(beside(view([THEFT, SECOND], h1()), 'maximum'), [['14 years', '14 years']]);
  /* The theft has a range of 1 to 4 months: 12 to 18 and 1 to 4 make 13 to 22 in both columns, and 16 to 22 and 1 to 4 make 17 to 26. */
  const sum = '13 to 22 months with OGS 13, or 17 to 26 months (1 year 5 months to 2 years 2 months) with OGS 14';
  assert.deepEqual(
    beside(v, 'range').map(l => l.map(flat)),
    [[sum, sum]],
  );
});
test('the two minimums are added in both columns too', () => {
  const v = view([SECOND, SUSPENDED], h1());
  assert.deepEqual(beside(v, 'minimum'), [['1 year and 6 months', '1 year and 6 months']]);
  assert.deepEqual(beside(v, 'maximum'), [['8 years', '8 years']]);
  const plain = words(row(view([SECOND, SUSPENDED], ordinary()), 'minimum')).map(flat);
  assert.match(plain[0], /^6 months/);
  assert.doesNotMatch(plain[0], /90 days/);
  assert.match(plain[1], /90 days/);
});
test('a third offense runs after the others with or without an (h)(1) conviction', () => {
  assert.deepEqual(words(row(view([THIRD, THEFT]), 'maximum')), ['14 years', '14 years']);
  assert.deepEqual(beside(view([THIRD, THEFT]), 'maximum'), [['17 years', '17 years']]);
});
test('a count that has to merge adds nothing', () => {
  /* Changed December 27, 2026, finding D14: the crash is entered here. Before, two lines that nobody had tied to one crash were taken as one. */
  const crash = id => charge(id, { event: 'A' });
  /* Homicide by vehicle while DUI takes in the DUI behind it, so the DUI is not counted a second time. After an earlier DUI matter the death is § 3735(a)(1)(ii), a first-degree felony. */
  const death = view([crash(1774), crash(SECOND)], h1());
  assert.deepEqual(words(row(death, 'maximum')), ['20 years', '20 years']);
  assert.deepEqual(beside(death, 'maximum'), []);
  /* With nothing entered it is § 3735(a)(1)(i), a second-degree felony. That line and an earlier conviction contradict each other. */
  assert.deepEqual(words(row(view([crash(HOMICIDE), crash(SECOND)]), 'maximum')), ['10 years', '10 years']);
  assert.ok(held(view([crash(HOMICIDE), crash(SECOND)], h1()).views[0]));
  /* Two DUI counts from one drive: one sentence, 7 years at most. */
  const same = view([charge(SECOND, { event: 'A' }), charge(1930, { event: 'A' })], h1());
  assert.deepEqual(beside(same, 'maximum'), [['7 years', '7 years']]);
});
/* No decision was found on § 3802(h)(1) with the DUI behind it. 42 Pa.C.S. § 9765 asks whether one offense holds every element of the other.
   Changed December 27, 2026, finding D14 and decision B04: with no decision for one sentence, a sentence on each comes first. 5 years, and 6 months more if they run one after the other. */
test('a count under § 3802(h)(1) and another DUI count from one drive: a sentence on each, one sentence beside it, and the note says when both could be sentenced', () => {
  const v = view([charge(2727, { event: 'A' }), charge(FIRST, { event: 'A' })]),
    twin = v.views[1].twin;
  assert.deepEqual(words(row(v, 'maximum')), ['5 years', '5 years and 6 months']);
  assert.deepEqual(
    row(v, 'maximum')
      .alts.filter(a => /merge/.test(a.if))
      .map(a => [flat(a.if), ...words(a)]),
    [['charges 1 and 2 merge', '5 years', '5 years']],
  );
  assert.equal(twin.with, 1);
  assert.equal(twin.open, true);
  assert.match(
    flat(twin.more),
    /No decision was found on this pair\..*If that is the violation in the other count, the two may merge\./,
  );
  assert.match(flat(twin.more), /both could be sentenced\. 42 Pa\.C\.S\. § 9765/);
});
test('the note says why the order is forced, and that a count that merges is left out', () => {
  const said = notes(one(SECOND)).join(' | ');
  assert.match(said, /runs after any other, unless the two merge by law/);
  assert.match(said, /3804\(c\)\(3\), \(c\.2\)/);
  assert.match(said, /3806\(b\)\(4\)/);
});

/* ---- what is not a conviction under (h)(1) ---- */
test('accepting diversion, or completing it, is not a conviction and raises nothing here', () => {
  for (const [what, days] of [
    ['accepted', { accepted: '2022-03-01' }],
    ['completed', { accepted: '2020-03-02', completed: '2021-06-15' }],
  ]) {
    const history = some(matter(what, days)),
      line = asPrinted(SECOND, history);
    assert.equal(raised(line).length, 0, what);
    assert.ok(
      out({ live: [line] }).some(t => /ARD is not a conviction under § 3802\(h\)\(1\)/.test(t)),
      what,
    );
    /* And without a conviction this is no second offense either, so the count has no figures. */
    const x = one(SECOND, history),
      said = notes(x).join(' | ');
    assert.ok(held(x), what);
    assert.match(said, /An ARD alone is not a prior offense/, what);
    assert.match(said, /Shifflett, 335 A\.3d 1158/, what);
  }
});
test('one ARD answers three questions in three ways: the penalty, a new ARD, and commercial driving', () => {
  const v = view(
      [charge(SECOND, { commercial: 'yes', hurt: 'no', passenger: 'none' })],
      some(matter('accepted', { offense: '2021-11-20', accepted: '2022-03-01', lowest: 'no', commercial: 'yes' })),
    ),
    status = id => (v.consequences.find(m => m.rule.id === id) || {}).status;
  assert.equal(raised(v.views[0]).length, 0);
  assert.equal(status('ard-dui'), 'yes');
  assert.equal(status('cdl-dui-life'), 'yes');
});

/* ---- missing facts ---- */
const OPEN = [
  ['nothing entered', {}, /whether the earlier conviction is under § 3802\(h\)\(1\)/],
  [
    'matters said to exist, none entered',
    { dui: 'some', list: [] },
    /whether the earlier conviction is under § 3802\(h\)\(1\)/,
  ],
  ['a conviction of unknown subsection', some(matter('unsure', { ...AFTER, completed: '' })), /subsection/],
  ['an entry without a kind', some(matter('', AFTER)), /what the earlier matter was/],
  ['no day for the end of the program', h1({ completed: '' }), /day that diversion program ended/],
  ['no day of conviction', h1({ convicted: '' }), /day of the earlier conviction/],
  ['no day of sentence', h1({ sentenced: '' }), /day of sentence/],
  ['a record nobody has seen', h1({ seen: '' }), /record of the conviction under § 3802\(h\)\(1\)/],
  ['a record that was asked for and not found', h1({ seen: 'no' }), /record of the conviction under § 3802\(h\)\(1\)/],
  [
    'an ordinary conviction nobody has checked, from 2026',
    ordinary({ ...AFTER, seen: '' }),
    /record of the earlier conviction/,
  ],
];
test('a missing fact never makes 90 days final: both results stand side by side, and what is missing is named', () => {
  for (const [why, history, missing] of OPEN) {
    const x = one(SECOND, history);
    assert.deepEqual(usual(x), M1, why);
    assert.deepEqual(result(x), F3, why);
    assert.equal(raised(x)[0].status, 'open', why);
    assert.match(raised(x)[0].needs.join('; '), missing, why);
    assert.deepEqual(beside(view([SECOND, THEFT], history), 'maximum'), [['14 years', '14 years']], why);
  }
  /* Without the day of the present offense the ten years cannot be counted. */
  const undated = one(SECOND, h1(), on(''));
  assert.equal(raised(undated)[0].status, 'open');
  assert.match(raised(undated)[0].needs.join('; '), /date of the present offense/);
});
test('with nothing known, both results print on every surface', async () => {
  const said = await everywhere(caseOf([charge(SECOND), charge(THEFT)], { prs: '0', dates: { offense: D } }));
  for (const w of ['short', 'full', 'client']) {
    for (const re of [
      /5 years/,
      /7 years/,
      /14 years/,
      /90 days/,
      /1 year\b/,
      /\$1,500 to \$10,000/,
      /\$2,500 to \$15,000/,
      /* The open range is for the lawyer. The client reads that it is not settled [A04]. */
      w === 'client' ? /it is not settled which guideline range applies to this DUI/ : /12 to 18 months/,
    ])
      assert.match(said[w], re, w);
  }
  for (const w of ['short', 'full']) assert.match(said[w], /With an earlier § 3802\(h\)\(1\) conviction/, w);
  assert.match(said.plea, /7 years if the earlier conviction is under § 3802\(h\)\(1\)/);
  assert.match(
    flat(said.plea),
    /12 to 18 months with OGS 13, or 16 to 22 months with OGS 14 if the earlier conviction is under § 3802\(h\)\(1\)/,
  );
  assert.match(said.totals, /Ordinary maximum/);
});
test('the row on Case and the plea page name both minimums while the record is open, and only 90 days once it is known', async () => {
  const at = async history => {
    const s = caseOf([charge(SECOND), charge(THEFT)], { prs: '0', dates: { offense: D }, history });
    return [flat(M.minLine(M.caseView(s).views[0])), (await everywhere(s)).plea];
  };
  const [open, plea] = await at({});
  assert.equal(open, '90 days' + RP + ', or 1 year under §§ 3803, 3804');
  assert.match(plea, /90 days/);
  assert.match(plea, /Charge 1: 1 year, or restrictive probation, if the earlier conviction is under § 3802\(h\)\(1\)/);
  const [known, settled] = await at(ordinary());
  assert.equal(known, '90 days' + RP);
  assert.match(settled, /90 days/);
  assert.doesNotMatch(settled, /1 year if/);
});
test('a second offense with an unseen record is open, and a record that shows another subsection closes it', () => {
  const closed = view(SECOND, ordinary());
  assert.match(out(closed).join(' '), /before December 22, 2025, the day § 3802\(h\)\(1\) took effect/);
  const elsewhere = view(
    SECOND,
    ordinary({ state: 'other', offense: '2026-01-05', convicted: '2026-04-14', sentenced: '2026-04-14' }),
  );
  assert.equal(raised(elsewhere.views[0]).length, 0);
  assert.match(out(elsewhere).join(' '), /under the law of another state, not under § 3802\(h\)\(1\)/);
  /* A conviction from before that day cannot be one under (h)(1), whatever the entry says. */
  const odd = one(SECOND, h1({ offense: '2025-06-01', convicted: '2025-11-03', sentenced: '2025-11-03' }));
  assert.equal(raised(odd)[0].status, 'open');
  assert.match(raised(odd)[0].needs.join('; '), /before December 22, 2025/);
});

/* ---- ten years ---- */
const since = (completed, offense, o) => {
  const l = raised(
    one(SECOND, h1({ completed, convicted: '2026-04-14', sentenced: '2026-04-14' }), { ...on(offense), ...o }),
  );
  return l.length ? l[0].status : 'none';
};
test('the ten years run from the end of the diversion program: inside, on the day, and one day later', () => {
  assert.equal(since('2016-05-14', '2026-05-13'), 'fits');
  assert.equal(since('2016-05-13', '2026-05-13'), 'fits', 'the tenth anniversary itself is not “more than” ten years');
  assert.equal(since('2016-05-12', '2026-05-13'), 'none');
  assert.equal(since('2006-05-12', '2026-05-13'), 'none');
});
test('past ten years the (h)(1) conviction counts as an ordinary prior offense, and the reason is given', () => {
  const v = view([SECOND, THEFT], h1({ completed: '2016-05-12' }), on('2026-05-13'));
  assert.deepEqual(usual(v.views[0]), M1);
  assert.deepEqual(words(row(v, 'maximum')), ['7 years', '12 years']);
  assert.deepEqual(beside(v, 'maximum'), []);
  assert.match(
    out(v).join(' '),
    /more than 10 years before this offense, so it counts as an ordinary prior offense\. 75 Pa\.C\.S\. § 3806\(b\)\(4\)/,
  );
  /* It is still one prior offense, so nothing says that the line is wrong. */
  assert.doesNotMatch(notes(v.views[0]).join(' | '), /comes to/);
});
test('the ten years are counted back from the offense, and where their last day is a weekend day or February 29 the day before stays open', () => {
  /* § 3806(b)(4) looks back from the offense. Whether 1 Pa.C.S. § 1908 moves the end of such a period is not settled. */
  assert.equal(since('2016-05-14', '2026-05-14'), 'fits');
  assert.equal(since('2016-05-13', '2026-05-14'), 'open');
  assert.equal(since('2016-05-12', '2026-05-14'), 'none');
  assert.equal(since('2016-05-16', '2026-05-16'), 'fits');
  assert.equal(since('2016-05-16', '2026-05-18'), 'none');
  /* This offense is of February 2028. A day that is still to come is no day of an offense, so today stands after it here. */
  const then = { now: '2028-03-01T09:00' };
  assert.equal(since('2018-03-01', '2028-02-29', then), 'fits');
  assert.equal(since('2018-02-28', '2028-02-29', then), 'open');
  assert.equal(since('2018-02-27', '2028-02-29', then), 'none');
});

/* ---- Act 58 ---- */
test('the higher sentence reaches offenses from December 22, 2025, and none before', () => {
  /* The earlier conviction came after this offense, so it counts only if its sentence came before the one here: § 3806(a), (b)(1)(ii). */
  const from = sentencing => raised(one(SECOND, h1(), { dates: { offense: '2025-12-22', sentencing } }));
  /* On the day itself the higher sentence is there at all. A date that is one day late takes it away. */
  assert.equal(from('2026-09-15').length, 1);
  assert.equal(from('2026-09-15')[0].status, 'fits');
  assert.equal(from('')[0].status, 'open');
  assert.match(from('')[0].needs.join('; '), /day of sentencing here/);
  assert.equal(from('2026-04-14')[0].status, 'open');
  assert.match(from('2026-04-14')[0].needs.join('; '), /sentenced on the same day/);
  assert.equal(from('2026-03-02').length, 0);
  for (const history of [h1(), {}, some(matter('unsure'))]) {
    const v = view([SECOND, THEFT], history, on('2025-12-21'));
    assert.equal(raised(v.views[0]).length, 0);
    assert.deepEqual(usual(v.views[0]), M1);
    assert.match(out(v).join(' '), /offense before December 22, 2025, the day § 3802\(h\)\(1\)/);
  }
});

/* ---- the other levels ---- */
test('general impairment: the second offense is a second-degree misdemeanor, the third a third-degree felony', () => {
  assert.deepEqual(result(one(1930)), ['M-2', '7', '2 years', '10 days' + RP, '$500 to $5,000', 'At least 10 days']);
  assert.deepEqual(result(one(2000)), ['M-2', '7', '2 years', '10 days' + RP, '$500 to $5,000', 'At least 10 days']);
  assert.deepEqual(result(one(1934)), ['F-3', '9', '7 years', 'same', 'same', '3 to 6 months']);
  assert.deepEqual(beside(view([1930, THEFT]), 'maximum'), [['9 years', '9 years']]);
});
test('the high rate or an accident: a first-degree misdemeanor with 90 days, and for a third offense two grades that both fit', () => {
  for (const id of [2017, 1966, 1983])
    assert.deepEqual(
      result(one(id)),
      ['M-1', '9', '5 years', '90 days' + RP, '$1,500 to $10,000', '3 to 6 months'],
      String(id),
    );
  for (const id of [2021, 1970, 1987]) {
    const x = one(id);
    assert.equal(raised(x).length, 2, String(id));
    assert.deepEqual(result(x, 0), ['M-1', '13 or 14', 'same', '1 year' + RP, 'same', BOTH], String(id));
    assert.deepEqual(result(x, 1).slice(0, 3), ['F-3', '13 or 14', '7 years'], String(id));
    assert.match(notes(x).join(' | '), /§§ 3803\(b\)\(3\) and \(a\)\(4\) both fit/, String(id));
  }
  /* One earlier conviction raises every DUI count of the case at once: 5 or 7 years here with the 10 of the other count, both after everything else. */
  const two = view([charge(2021, { event: 'A' }, { counted: true }), charge(THIRD, { event: 'B' }, { counted: true })]);
  assert.deepEqual(beside(two, 'maximum'), [
    ['15 years', '15 years'],
    ['17 years', '17 years'],
  ]);
});
test('a third highest-rate offense is a second-degree felony: 10 years, $25,000, a score of 13 or 14', () => {
  for (const id of [THIRD, 1951, 2057, 2114])
    assert.deepEqual(result(one(id)), ['F-2', '13 or 14', '10 years', 'same', '$2,500 to $25,000', BOTH], String(id));
  /* Two earlier matters: with one of them entered, the other can still be the one. */
  const half = asPrinted(THIRD, ordinary());
  assert.ok(held(one(THIRD, ordinary())), 'until the other one is entered');
  assert.equal(raised(half)[0].status, 'open');
  assert.match(raised(half)[0].needs.join('; '), /other earlier conviction/);
  assert.equal(raised(one(THIRD, some(matter('dui', OLD), matter('h1', AFTER))))[0].status, 'fits');
  assert.equal(
    raised(
      one(
        THIRD,
        some(
          matter('dui', OLD),
          matter('dui', { ...OLD, offense: '2021-02-01', convicted: '2021-07-06', sentenced: '2021-07-06' }),
        ),
      ),
    ).length,
    0,
  );
});
test('a passenger under 18 makes it a third-degree felony at every level, and keeps what the line adds for the passenger', () => {
  const more = ', plus at least $1,000 for the passenger under 18';
  assert.deepEqual(result(one(1931)), [
    'F-3',
    '9',
    '7 years',
    '10 days' + RP,
    '$500 to $5,000' + more,
    '3 to 6 months',
  ]);
  assert.deepEqual(result(one(2018)), [
    'F-3',
    '9',
    '7 years',
    '90 days' + RP,
    '$1,500 to $10,000' + more,
    '3 to 6 months',
  ]);
  assert.deepEqual(result(one(2035)), ['F-3', '13 or 14', '7 years', '1 year' + RP, '$2,500 to $15,000' + more, BOTH]);
  /* A second violation with a passenger adds one month: § 3804(c.1)(2)(ii). */
  const again = result(one(2036));
  assert.equal(again[3], '1 year and 1 month' + RP);
  assert.equal(again[5], '13 to 18 months with OGS 13, or 16 to 22 months with OGS 14');
  /* Whether § 3804(c.1)(3) adds six months to two years here is said, not counted. */
  assert.match(notes(one(2035)).join(' | '), /6 months to 2 years more/);
  /* A third general-impairment offense with a passenger is that felony either way. */
  for (const id of [1935, 1936, 1937]) assert.equal(raised(one(id)).length, 0, String(id));
});
test('a line graded by an earlier homicide by vehicle keeps its felony, and the higher minimum is still shown', () => {
  assert.deepEqual(result(one(2037)), ['F-3', '13 or 14', 'same', '1 year' + RP, '$2,500 to $15,000', BOTH]);
  assert.deepEqual(result(one(1933)).slice(0, 5), ['F-3', '9', 'same', '10 days' + RP, '$500 to $5,000']);
  assert.equal(raised(one(1938)).length, 0);
});
test('first offenses, fourth and later ones, and other crimes get no such result', () => {
  for (const id of [1927, FIRST, 1939, 1956, 2026, 2043, 2048, THEFT, HOMICIDE, SUSPENDED])
    assert.equal(raised(one(id)).length, 0, String(id));
});

/* ---- a charge under § 3802(h)(1) itself ---- */
test('a first offense under § 3802(h)(1) keeps its own figures, and does not force the order', () => {
  const rows = {
    2722: ['M', '7', '6 months', '5 days' + RP, '$300 to $2,500'],
    2725: ['M', '8', '6 months', '30 days' + RP, '$750 to $5,000'],
    2727: ['M-1', '9', '5 years', '90 days' + RP, '$1,500 to $10,000'],
    2728: ['M-1', '9', '5 years', '90 days' + RP, '$1,500 to $10,000'],
  };
  const program = some(matter('completed', { accepted: '2020-03-02', completed: '2021-06-15' }));
  for (const [id, want] of Object.entries(rows)) {
    const x = one(+id, program);
    assert.deepEqual(usual(x).slice(0, 5), want, id);
    assert.equal(raised(x).length, 0, id);
  }
  assert.deepEqual(words(row(view([2727, THEFT], program), 'maximum')), ['7 years', '12 years']);
});
test('a second one has the next minimum and runs after the others, and its grade is shown both ways', () => {
  const x = one(2727);
  assert.deepEqual(result(x, 0), ['M-1', '13 or 14', 'same', '1 year' + RP, '$2,500 to $10,000', BOTH]);
  assert.deepEqual(result(x, 1).slice(0, 3), ['F-3', '13 or 14', '7 years']);
  assert.deepEqual(beside(view([2727, THEFT]), 'maximum'), [
    ['12 years', '12 years'],
    ['14 years', '14 years'],
  ]);
  assert.deepEqual(result(one(2722), 0).slice(2, 5), ['same', '10 days' + RP, '$500 to $5,000']);
  assert.deepEqual(result(one(2722), 1).slice(0, 3), ['M-2', '7', '2 years']);
  assert.deepEqual(result(one(2725), 0).slice(1, 5), ['9', 'same', '90 days' + RP, '$1,500 to $10,000']);
  assert.deepEqual(result(one(2725), 1).slice(0, 3), ['M-1', '9', '5 years']);
  assert.match(notes(x).join(' | '), /No decision was found on (?:the|which) grade/);
  /* The six months of the older refusal line cannot hold a minimum of one year. */
  const older = one(2726, {}, on('2026-06-10'));
  assert.equal(raised(older).length, 1);
  assert.deepEqual(result(older).slice(0, 5), F3.slice(0, 5));
});
test('a charge under § 3802(h)(1) needs a program that was completed no more than ten years before, and says so when none fits', () => {
  const said = (history, day = D, id = 2727) => {
      const t = notes(asPrinted(id, history, on(day))).join(' | ');
      assert.equal(!!one(id, history, on(day)).row.none, WRONG.test(t), 'no figures where the line does not fit');
      return t;
    },
    ended = completed => some(matter('completed', { accepted: '2015-03-02', completed })),
    WRONG = /This line does not fit what you entered/;
  assert.doesNotMatch(said({}), WRONG);
  assert.doesNotMatch(said(ended('2016-05-13'), '2026-05-13'), WRONG);
  assert.match(said(ended('2016-05-12'), '2026-05-13'), WRONG);
  assert.match(said(some(matter('accepted', { accepted: '2022-03-01' }))), WRONG);
  assert.match(said(NONE), WRONG);
  /* Forward from the completion, § 3802(h)(1): a tenth anniversary on a Saturday may run to the Monday. */
  assert.doesNotMatch(said(ended('2016-05-16'), '2026-05-18'), WRONG);
  assert.match(said(ended('2016-05-16'), '2026-05-19'), WRONG);
  assert.match(said(ended('2021-06-15'), '2025-12-21'), WRONG);
  assert.doesNotMatch(said(ended('2021-06-15'), '2025-12-22'), WRONG);
  /* The two lines for a refusal: the grade changed on July 20, 2026. */
  assert.match(said(ended('2021-06-15'), '2026-07-19', 2728), WRONG);
  assert.doesNotMatch(said(ended('2021-06-15'), '2026-07-20', 2728), WRONG);
});
test('a completed program and a new DUI: the note says that § 3802(h)(1) can be charged, and what is open about older programs', () => {
  const said = (what, days, day = D, id = FIRST) => notes(one(id, some(matter(what, days)), on(day))).join(' | '),
    CAN = /can also be charged under § 3802\(h\)\(1\)/,
    ended = { accepted: '2020-03-02', completed: '2021-06-15' };
  assert.match(said('completed', ended), CAN);
  assert.match(said('completed', ended), /completed before December 22, 2025/);
  assert.doesNotMatch(said('completed', ended, '2025-12-21'), CAN);
  assert.doesNotMatch(said('accepted', { accepted: '2020-03-02' }), CAN);
  assert.doesNotMatch(said('completed', { accepted: '2015-03-02', completed: '2016-05-12' }, '2026-05-13'), CAN);
  assert.doesNotMatch(notes(one(FIRST)).join(' | '), CAN);
});

/* ---- does the line fit what was entered? ---- */
test('the entered matters are counted against the number the line prints', () => {
  const said = (id, history) => {
      const t = notes(asPrinted(id, history)).join(' | ');
      assert.equal(held(one(id, history)), /comes to/.test(t), 'no figures where the number does not fit');
      return t;
    },
    two = some(
      matter('dui', OLD),
      matter('dui', { ...OLD, offense: '2021-02-01', convicted: '2021-07-06', sentenced: '2021-07-06' }),
    );
  assert.doesNotMatch(said(SECOND, ordinary()), /comes to/);
  assert.doesNotMatch(said(SECOND, h1()), /comes to/);
  assert.doesNotMatch(said(SECOND, {}), /comes to/);
  assert.match(said(SECOND, NONE), /comes to no prior offense, so this is not a second offense/);
  assert.match(said(SECOND, two), /comes to two prior offenses, so this is a third offense/);
  assert.match(said(FIRST, ordinary()), /comes to one prior offense, so this is a second offense/);
  /* § 3806(a), (b)(3); Vellon, 292 A.3d 882: whether the DUI of another drive counts, once it is sentenced first, is not settled. So a line with a higher number is not called wrong for that reason alone. */
  const third = view([charge(SECOND, { event: 'A' }), charge(THIRD, { event: 'B' })], ordinary()).views[1];
  assert.match(
    notes(third).join(' | '),
    /comes to one prior offense, so this is a second offense, unless another DUI in this case counts too\./,
  );
  assert.match(said(SECOND, NONE), /so this is not a second offense, unless another DUI in this case counts too\./);
  /* More matters than the line counts stay too many, whatever else the case holds. */
  assert.doesNotMatch(said(SECOND, two), /unless another DUI/);
  assert.doesNotMatch(said(FIRST, ordinary()), /unless another DUI/);
  /* Commonwealth v. Molnar, 2026 PA Super 256: New Jersey’s DUI law and New York’s aggravated DWI law are not close enough to § 3802. No other part of New York’s section was decided. */
  assert.match(
    said(SECOND, ordinary({ state: 'nj' })),
    /New Jersey’s DUI law.*comes to no prior offense|comes to no prior offense.*New Jersey’s DUI law/,
  );
  assert.match(said(SECOND, ordinary({ state: 'nya' })), /comes to no prior offense.*New York’s aggravated DWI law/);
  assert.match(said(SECOND, ordinary({ state: 'nya' })), /Molnar, 2026 PA Super 256/);
  /* An adjudication as a juvenile is a prior offense, § 3806(a). */
  assert.doesNotMatch(said(SECOND, some(matter('juvenile', { convicted: '2019-09-10' }))), /comes to/);
  assert.match(said(FIRST, some(matter('juvenile', { convicted: '2019-09-10' }))), /comes to one prior offense/);
  /* An open matter settles nothing. */
  assert.doesNotMatch(said(SECOND, ordinary({ convicted: '' })), /comes to/);
  for (const state of ['ny', 'other', '']) assert.doesNotMatch(said(SECOND, ordinary({ state })), /comes to/, state);
  /* A line for a fourth or later offense holds any number from three up. */
  assert.match(said(1939, two), /comes to two prior offenses, so this is a third offense/);
  const four = some(
    ...[2018, 2019, 2020, 2021].map(y =>
      matter('dui', { offense: y + '-02-01', convicted: y + '-07-06', sentenced: y + '-07-06' }),
    ),
  );
  assert.doesNotMatch(said(1939, four), /comes to/);
});
test('where an entry leaves the number open, the line says that its own figures rest on it, and what is missing', () => {
  const said = (id, history, day = D) => notes(one(id, history, on(day))).join(' | '),
    OPEN = /leaves open whether this is/;
  /* Found guilty on August 1, 2016 and sentenced on September 1. Ten years before August 12, 2026 lies between the two. */
  const astride = ordinary({ offense: '2015-01-02', convicted: '2016-08-01', sentenced: '2016-09-01' });
  assert.match(
    said(SECOND, astride),
    /leaves open whether this is a second offense\. Still missing: whether the day of conviction or the day of sentence counts\. 75 Pa\.C\.S\. § 3806\(a\), \(b\)/,
  );
  assert.match(said(FIRST, astride), /leaves open whether this is a first offense/);
  assert.match(
    said(SECOND, ordinary({ state: 'other' })),
    /leaves open whether this is a second offense\. Still missing: whether that state’s law is substantially similar to § 3802/,
  );
  assert.match(said(SECOND, ordinary({ convicted: '' })), /Still missing: the day of the earlier conviction/);
  assert.match(said(1939, ordinary({ convicted: '' })), /comes to at most one prior offense/);
  /* Settled, or not asked: nothing is open. */
  assert.doesNotMatch(said(SECOND, ordinary()), OPEN);
  assert.doesNotMatch(said(SECOND, {}), OPEN);
  assert.doesNotMatch(said(SECOND, NONE), OPEN);
  assert.doesNotMatch(said(SECOND, astride, '2026-07-30'), OPEN, 'both days inside');
  assert.doesNotMatch(said(SECOND, astride, '2026-09-02'), OPEN, 'both days outside');
});

/* Item 6, question 6-5. § 3806(a) counts “any conviction” with a judgment of sentence. Whether two from one drive are one prior offense or two is open, so the number stays open. */
test('two earlier convictions from one drive are one prior offense for sure, and two only perhaps', () => {
  const said = (id, history) => notes(asPrinted(id, history)).join(' | '),
    pair = (more = {}) => some(matter('dui', OLD), matter('dui', { ...OLD, ...more })),
    WHICH = /Still missing: whether two convictions with the same offense date count as one prior offense or as two\./;
  for (const id of [SECOND, THIRD]) {
    assert.match(said(id, pair()), WHICH);
    assert.doesNotMatch(said(id, pair()), /comes to/);
  }
  assert.match(said(FIRST, pair()), /comes to at least one prior offense, so this is not a first offense/);
  assert.deepEqual(
    [FIRST, SECOND, THIRD].map(id => held(one(id, pair()))),
    [true, false, false],
  );
  /* Another day, or a day nobody entered: two matters. */
  assert.match(
    said(SECOND, pair({ offense: '2019-03-03' })),
    /comes to two prior offenses, so this is a third offense/,
  );
  assert.match(said(SECOND, pair({ offense: '' })), /comes to two prior offenses/);
  /* § 3735(a)(3) asks for two earlier matters, and one drive does not settle that either: seven years stay beside five, open. */
  assert.deepEqual(sevens(one(DEATH, pair())), [['dui-two', 'open', '7 years']]);
  assert.match(said(DEATH, pair()), /two convictions with the same offense date/);
  assert.deepEqual(sevens(one(DEATH, pair({ offense: '2019-03-03' }))), [['dui-two', 'fits', '7 years']]);
});

/* ---- words ---- */
test('the higher result keeps the choice of restrictive DUI probation, and never says “in prison” for it', () => {
  const t = flat(JSON.stringify(one(SECOND).info.branches));
  assert.match(t, /probation with restrictive DUI conditions/);
  assert.doesNotMatch(t, /1 year in prison/);
});
test('the source of the score is named, and the range is not called final', () => {
  const said = notes(one(SECOND)).join(' | ');
  /* Corrected by hand on December 27, 2026, for accepted decision A04: both scores are named, and neither is adopted. */
  assert.match(said, /Guideline score needs confirmation\. The two ranges illustrate different assumptions\./);
  assert.match(
    said,
    /OGS 13 is the DUI omnibus score for a one-year minimum\. OGS 14 adds the point for a later offense\./,
  );
  assert.match(said, /204 Pa\. Code §§ 303a\.3\(a\)\(4\), 303a\.11\(c\)/);
  assert.match(said, /Neither is an adopted score\. .*The Commission has not listed this offense\./);
  assert.match(notes(one(THIRD)).join(' | '), /OGS 14 adds the point/);
  assert.doesNotMatch(notes(one(1930)).join(' | '), /omnibus (?:table|score) for a one-year minimum/);
});
test('the DUI result borrows no words from the rules on repeat offenders', async () => {
  for (const [history, prs] of [
    [{}, '1'],
    [h1(), '0'],
    [ordinary(), '1'],
  ]) {
    const said = await everywhere(caseOf([charge(SECOND), charge(THEFT)], { prs, dates: { offense: D }, history }));
    nowhere(said, /Where two mandatory minimums reach one conviction/, 'the note on § 9716');
    nowhere(said, /So this minimum is left out/, 'a minimum left out');
    nowhere(said, /the prosecutor must give notice, and a judge or jury/, 'notice for a DUI');
    nowhere(
      said,
      /this line does not fit\. The offense is then a third-degree felony.*fine of at least \$2,500,/,
      'a fine without its ceiling',
    );
  }
});
test('the client reads the condition in plain words, with both results', async () => {
  const said = await everywhere(caseOf([charge(SECOND)], { prs: '0', dates: { offense: D } }));
  assert.match(
    said.client,
    /If your earlier conviction is for a DUI that came after you finished a program such as ARD/,
  );
  assert.match(said.client, /: 7 years\./);
  assert.match(said.client, /: 1 year, or probation with strict conditions such as house arrest, if you qualify\./);
  assert.doesNotMatch(said.client, /3802\(h\)/);
  assert.doesNotMatch(said.client, /if the earlier conviction is/i);
  const fits = await everywhere(caseOf([charge(SECOND)], { prs: '0', dates: { offense: D }, history: h1() }));
  assert.match(fits.client, /This fits what your lawyer entered/);
  assert.match(fits.client, /The judge counts earlier cases at sentencing/);
});
test('the offer and the comparison carry their own two results', () => {
  const state = caseOf([charge(SECOND), charge(THEFT)], {
      prs: '0',
      dates: { offense: D },
      offer: [{ ...charge(1930), uid: 'o1' }],
    }),
    offer = M.caseView(state, 'offer'),
    f = Object.fromEntries(M.compareView(state).figures.map(x => [x.key, x])),
    gaps = x => (x.gaps || []).map(flat).join(' ');
  assert.deepEqual(beside(offer, 'maximum'), [['2 years', '2 years']]);
  assert.match(gaps(f.maximum.a), /With an earlier § 3802\(h\)\(1\) conviction.*14 years/);
  assert.match(gaps(f.maximum.b), /With an earlier § 3802\(h\)\(1\) conviction.*2 years/);
  assert.match(gaps(f.minimum.a), /1 year/);
  assert.match(gaps(f.minimum.b), /10 days/);
});
test('what a felony grade brings turns on the same open fact', () => {
  const x = one(SECOND),
    felony = x.consequences.filter(m => m.branch);
  assert.ok(felony.length > 0);
  felony.forEach(m => assert.match(M.needsOf(m), /^the earlier conviction is under § 3802\(h\)\(1\)/, m.rule.id));
  /* A second high-rate DUI is ungraded, with a 12-month suspension. As a first-degree misdemeanor it brings 18. */
  const high = one(2017),
    of = id => high.consequences.find(m => m.rule.id === id);
  assert.equal(of('lic-dui-18').status, 'depends');
  assert.equal(of('lic-dui-12-repeat').status, 'depends');
  /* Once the record rules it out, the ordinary term stands alone. */
  const settled = one(2017, ordinary()).consequences.filter(m => /^lic-dui-1[28]/.test(m.rule.id));
  assert.deepEqual(
    settled.map(m => [m.rule.id, m.status]),
    [['lic-dui-12-repeat', 'yes']],
  );
});

/* ---- the same result, as data and in few words ---- */
test('the second result is data as well: its grade, score, limits, range, fine and order', () => {
  const of = (id, history) => outcome(one(id, history)),
    raise = o => o.conditional.filter(c => /^dui-h1/.test(c.id));
  for (const [history, status] of [
    [{}, 'open'],
    [h1(), 'fits'],
  ]) {
    const o = of(SECOND, history),
      [c, ...more] = raise(o);
    /* The ordinary result is as it was. */
    assert.deepEqual(
      [o.grade, o.score.gravity, o.maximum.n, o.minimum.n, o.fine.from, o.fine.to],
      ['M-1', '9', 5, 90, 1500, 10000],
    );
    assert.equal(more.length, 0);
    assert.equal(c.status, status);
    assert.equal(c.grade, 'F-3');
    /* Corrected by hand on December 27, 2026, for accepted decision A04: the score of this result is 13 or 14, each with its own range, and neither is adopted. */
    assert.equal(c.score, undefined);
    assert.deepEqual(
      c.either.map(e => [e.score.gravity, e.score.prior, e.range.from.n, e.range.to.n, e.range.from.unit]),
      [
        ['13', '0', 12, 18, 'months'],
        ['14', '0', 16, 22, 'months'],
      ],
    );
    assert.deepEqual(c.maximum, { n: 7, unit: 'years' });
    assert.deepEqual(c.minimum, { n: 1, unit: 'years' });
    assert.deepEqual(c.fine, { from: 2500, to: 15000 });
    assert.match(c.order.source, /3804\(c\.2\)/);
    assert.equal(c.order.after, 'all');
  }
  assert.equal(raise(of(SECOND, ordinary())).length, 0);
  /* A second charge under § 3802(h)(1): six months or two years, § 3803(c)(1) or (a)(2). A maximum under a year stays in months. */
  assert.deepEqual(
    raise(of(2722)).map(c => [c.id, c.grade, c.maximum]),
    [
      ['dui-h1', 'M', { n: 6, unit: 'months' }],
      ['dui-h1-up', 'M-2', { n: 2, unit: 'years' }],
    ],
  );
});
test('the short lines name both minimums, and only one where the record settles it', () => {
  assert.equal(flat(M.minLine(one(SECOND))), '90 days, or restrictive probation, or 1 year under §§ 3803, 3804');
  assert.match(flat(M.beneath(one(SECOND))), /90 days, or restrictive probation, or 1 year under §§ 3803, 3804\.$/);
  assert.equal(flat(M.minLine(one(SECOND, ordinary()))), '90 days, or restrictive probation');
});
test('once the record fits, the notes begin with the result it brings', () => {
  const keys = M.notesFor(one(SECOND, h1()), true)
    .filter(k => k.key)
    .map(k => flat(k.text));
  assert.match(keys[0], /^What you entered shows a conviction for DUI after diversion/);
  assert.ok(keys.findIndex(t => /can also be charged under § 3802\(h\)\(1\)/.test(t)) > 0);
});
test('the note on restrictive DUI probation says which result it means', () => {
  const said = notes(one(SECOND)).join(' | ');
  assert.match(
    said,
    /With an earlier § 3802\(h\)\(1\) conviction, restrictive DUI probation can still take the place of the jail term/,
  );
  assert.doesNotMatch(said, /in this result too/);
});

/* ---- homicide by vehicle while DUI ---- */
/* 75 Pa.C.S. § 3735(a)(3), read on December 25, 2026: at least five years for each death after one earlier “conviction, adjudication of delinquency or other form[] of preliminary disposition” for a DUI, and at least seven after two, or after one “conviction for
   violating section 3802(h)(1).” It counts what came “before sentencing on the present violation” and sets no limit in time. The offense is a first-degree felony in both, (a)(1)(ii): 20 years, $25,000.
   § 303a.14 at 18 and a score of 0: 36 to 48 months, below either minimum. */
const DEATH = 1774, // § 3735(a)(1)(ii)
  LATER = { offense: '2021-02-01', convicted: '2021-07-06', sentenced: '2021-07-06' },
  twice = (more = {}) => some(matter('dui', { ...OLD, ...more }), matter('dui', LATER)),
  /* The other minimums of a charge: [what brings it, status, figure]. */
  sevens = x =>
    M.altsOf(x.solo, 'minimum').map(a => [
      a.id,
      x.info.branches.find(b => b.id === a.id).status,
      flat(a.both || a.together),
    ]);
test('homicide by vehicle after an earlier DUI: seven years stand beside five until the record is known, in the totals too', () => {
  const v = view(DEATH),
    x = v.views[0];
  assert.equal(flat(x.min.text), '5 years');
  assert.deepEqual(sevens(x), [
    ['dui-h1', 'open', '7 years'],
    ['dui-two', 'open', '7 years'],
  ]);
  const min = row(v, 'minimum');
  assert.deepEqual(words(min).map(flat), ['5 years', '5 years']);
  assert.deepEqual(
    min.alts.map(a => words(a).map(flat)),
    [
      ['7 years', '7 years'],
      ['7 years', '7 years'],
    ],
  );
  assert.ok(row(v, 'range').alts.every(a => /^84 months \(7 years\) or more/.test(flat(a.both || a.together))));
  assert.equal(row(v, 'maximum').alts.length, 0);
  assert.equal(flat(x.maxFull), '20 years');
  assert.ok(M.asksOf(x).includes('dui'), 'the earlier DUI matters are asked');
});
test('two earlier matters, or one conviction under § 3802(h)(1), bring the seven years, however old they are', () => {
  const at = (history, o) => sevens(one(DEATH, history, o));
  assert.deepEqual(at(twice()), [['dui-two', 'fits', '7 years']]);
  /* Convictions of 2005 and 2010 count: this section names no period. */
  assert.deepEqual(
    at(
      some(
        matter('dui', { offense: '2004-05-01', convicted: '2005-02-01', sentenced: '2005-02-01' }),
        matter('dui', { offense: '2009-05-01', convicted: '2010-02-01', sentenced: '2010-02-01' }),
      ),
    ),
    [['dui-two', 'fits', '7 years']],
  );
  assert.deepEqual(at(h1()), [['dui-h1', 'fits', '7 years']]);
  /* The ten years of § 3806(b)(4) are for the DUI, not for this. */
  assert.deepEqual(at(h1({ completed: '2012-06-15' })), [['dui-h1', 'fits', '7 years']]);
  /* A juvenile adjudication is named beside a conviction. */
  assert.deepEqual(at(some(matter('juvenile', { convicted: '2012-03-01' }), matter('dui', OLD))), [
    ['dui-two', 'fits', '7 years'],
  ]);
});
test('one ordinary conviction leaves five years, and the reason is given', () => {
  const v = view(DEATH, ordinary());
  assert.deepEqual(sevens(v.views[0]), []);
  assert.equal(row(v, 'minimum').alts.length, 0);
  assert.match(out(v).join(' | '), /You entered one earlier matter.*§ 3735\(a\)\(3\)/);
});
test('an unseen record, an ARD, a missing date or a later conviction leaves the seven years open, and says what is missing', () => {
  const need = (history, id, o) =>
    one(DEATH, history, o)
      .info.branches.filter(b => b.id === id)
      .map(b => [b.status, b.needs.join('; ')])[0];
  const [ard, why] = need(
    some(matter('completed', { accepted: '2018-02-01', completed: '2019-02-01' }), matter('dui', LATER)),
    'dui-two',
  );
  assert.equal(ard, 'open');
  assert.match(why, /whether an ARD still counts.*Shifflett/);
  assert.match(need(twice({ convicted: '' }), 'dui-two')[1], /the day of the earlier conviction/);
  assert.equal(need(h1({ seen: '' }), 'dui-h1')[0], 'open');
  assert.match(need(h1({ seen: '' }), 'dui-h1')[1], /the record of the conviction under § 3802\(h\)\(1\)/);
  /* A conviction after this offense counts if it comes before this sentence. */
  const after = { offense: '2026-07-01', convicted: '2026-10-01', sentenced: '2026-10-01' },
    dated = day => ({ dates: { offense: D, sentencing: day } });
  assert.match(need(twice(after), 'dui-two')[1], /the day of sentencing here/);
  assert.equal(need(twice(after), 'dui-two', dated('2026-12-01'))[0], 'fits');
  assert.equal(need(twice(after), 'dui-two', dated('2026-09-01')), undefined);
});
test('before December 22, 2025 only two earlier matters bring seven years', () => {
  assert.deepEqual(sevens(one(DEATH, {}, on('2025-12-21'))), [['dui-two', 'open', '7 years']]);
  assert.deepEqual(sevens(one(DEATH, {}, on('2025-12-22'))).length, 2);
});
test('one fact reaches both counts: after an (h)(1) conviction the death is at least seven years, and a DUI from another drive is one more after it', () => {
  /* The DUI that caused the death is part of that crime and merges, 42 Pa.C.S. § 9765, so it adds nothing. The crash is entered here since December 27, 2026, finding D14. */
  const same = view([charge(SECOND, { event: 'A' }), charge(DEATH, { event: 'A' })], h1());
  assert.deepEqual(beside(same, 'minimum'), [['7 years', '7 years']]);
  assert.deepEqual(words(row(same, 'maximum')), ['20 years', '20 years']);
  /* A DUI from another drive has a sentence of its own: seven years and one, 20 years and seven, § 3804(c.2). Without the (h)(1) conviction it can run at the same time. */
  const apart = [{ ...charge(SECOND), counted: true }, charge(DEATH)],
    v = view(apart, h1());
  assert.deepEqual(beside(v, 'minimum'), [['8 years', '8 years']]);
  assert.deepEqual(beside(v, 'maximum'), [['27 years', '27 years']]);
  assert.deepEqual(words(row(v, 'maximum')), ['20 years', '25 years']);
  for (const l of [v, view([...apart].reverse(), h1())]) {
    const a = row(l, 'minimum').alts.find(a => a.id === 'dui-h1');
    assert.match(a.section, /3735/);
    assert.match(a.section, /3803, 3804/);
    assert.match(a.if, /no more than 10 years before this offense/, 'the DUI has a condition of its own');
  }
  /* A third offense runs after everything else anyway, § 3804(c.2). Two earlier convictions: seven years, then one. */
  const third = view([{ ...charge(THIRD), counted: true }, charge(DEATH)], twice());
  assert.deepEqual(
    row(third, 'minimum').alts.map(a => [a.id, ...words(a)]),
    [['dui-two', '8 years', '8 years']],
  );
});
test('a homicide line that does not fit the entered matters says so', () => {
  const said = (id, history) => notes(asPrinted(id, history)).join(' | ');
  assert.deepEqual(
    [one(HOMICIDE, ordinary()), one(DEATH, NONE), one(HOMICIDE, NONE), one(DEATH, ordinary())].map(held),
    [true, true, false, false],
  );
  assert.match(
    said(HOMICIDE, ordinary()),
    /first-degree felony with up to 20 years, and at least 5 years for each death/,
  );
  assert.match(said(HOMICIDE, ordinary()), /Use the line marked “prior DUI\.”/);
  assert.match(said(HOMICIDE, some(matter('accepted', { accepted: '2018-02-01' }))), /whether an ARD still counts/);
  assert.match(said(DEATH, NONE), /you entered none/);
  for (const [id, history] of [
    [HOMICIDE, {}],
    [HOMICIDE, NONE],
    [DEATH, {}],
    [DEATH, ordinary()],
  ])
    assert.doesNotMatch(
      said(id, history),
      /Use the line marked “prior DUI|you entered none/,
      id + JSON.stringify(history).slice(0, 20),
    );
});
/* § 3735(a)(1)(i) is for a person without an earlier matter, and the Commission prints that line without saying so. */
test('the homicide line without “prior DUI” asks for earlier matters, and says what one would change until that is known', () => {
  const x = one(HOMICIDE),
    said = notes(x).join(' | ');
  assert.ok(M.asksOf(x).includes('dui'));
  assert.match(
    said,
    /If an earlier DUI matter came before this sentence, the offense is a first-degree felony with up to 20 years, and at least 5 years for each death/,
  );
  assert.match(said, /75 Pa\.C\.S\. § 3735\(a\)\(1\)\(ii\), \(a\)\(3\)/);
  assert.ok(M.notesFor(x).some(k => k.key && /earlier DUI matter came before/.test(flat(k.text))));
  assert.doesNotMatch(notes(one(HOMICIDE, NONE)).join(' | '), /earlier DUI matter came before/);
});
test('the note on cases sentenced on one day says it in one direction at a time', () => {
  const said = notes(one(SECOND)).join(' | ');
  assert.match(said, /Two DUI cases sentenced on the same day cannot each count as a prior offense of the other/);
  assert.match(said, /Whether the one sentenced first counts for the other is not settled/);
});
test('the reports and the client sheet print both minimums for the death', async () => {
  const said = await everywhere(caseOf([charge(DEATH)], { prs: '0', dates: { offense: D } }));
  for (const w of ['short', 'full', 'client']) {
    assert.match(said[w], /5 years/, w);
    assert.match(said[w], /7 years/, w);
  }
  assert.match(said.client, /two or more earlier DUI cases/);
  nowhere(said, /5 or 7 years/, 'two figures in one');
  nowhere(said, /\(\)/, 'empty brackets');
  /* Each with its own range, minimum and maximum on one line. */
  assert.match(said.short, /PRS 0 At least 5 years 5 years 20 years/);
  assert.match(
    said.short,
    /With an earlier § 3802\(h\)\(1\) conviction \(§ 3735\(a\)\(3\)\) At least 7 years 7 years 20 years/,
  );
});
