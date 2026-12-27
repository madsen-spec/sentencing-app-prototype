/* Item 17 [K2.5, R28, R29, R30, E09]. Four separate ways to clear a record, each with its bars, its missing facts and its own clock.
   The expected values were worked out by hand from the statutes, never copied from the app:
   - 18 Pa.C.S. § 9122.1(a), (a.1): a petition after 7 or 10 years free of conviction for an offense punishable by one year or more. (b)(1), (b)(2): records and people shut out. (b.1): counting.
   - 18 Pa.C.S. § 9122.2(a)(1), (1.1), (4): automatic after 7 years, a qualifying Drug Act offense after 10, and a conditional pardon with no period stated.
   - 18 Pa.C.S. § 9122.3(a), (a.1), (b), (c). § 9102: a qualifying offense has an imposed minimum of less than 30 months and an imposed maximum of less than 60 months.
   - 18 Pa.C.S. § 9122(a)(2.1): an unconditional pardon. (b)(1): age 70 and ten years free of arrest or prosecution following final release from confinement or supervision.
   R28, R29 and R30 have no decision. Each test runs both readings and wants neither one stated as the answer. */
import {
  test,
  assert,
  server,
  M,
  rules,
  list,
  mk,
  charge,
  caseOf,
  pages,
  everywhere,
  nowhere,
  flat,
  done,
} from './review/kit.mjs';
import fs from 'node:fs';
test.after(done);
const C = await server.ssrLoadModule('/src/engine/clearing.mjs').catch(() => ({})),
  rule = id => rules.find(r => r.id === id),
  words = r =>
    flat([r.title, r.text, r.duration, r.needs, r.relief, ...(r.bars || []).flat()].filter(Boolean).join(' | ')),
  dates = { offense: '2026-03-01' },
  sheet = (l, o = {}) =>
    caseOf(
      l.map(x => (typeof x === 'number' ? charge(x) : x)),
      { prs: '1', dates, ...o },
    ),
  /* The entries on clearing the record that one charge of a case carries. */
  clearing = (v, id) => v.consequences.filter(m => m.ids.includes(id) && m.rule.subject === 'record-clearing'),
  ids = (v, id) => clearing(v, id).map(m => m.rule.id);
/* The lines the review names. 430: F-3 theft, 7 years. 543: M-1 theft, 5 years. 982: M-3, 1 year. 98: F-1, 20 years. 1503: first possession, 1 year. 1361: Drug Act felony with no degree, 5 years. 1373: the same with 3 years.
   1527: Drug Act felony, 15 years. 298 and 299: indecent exposure, M-2 and M-1. */
const DAY = '2026-03-01',
  rec = (id, more = {}) => ({
    ...C.recordOf(M.charge(mk(id), null)),
    convicted: DAY,
    docket: 'A',
    otn: '1',
    minimum: 0,
    maximum: 0,
    ...more,
  }),
  FACTS = {
    on: '2036-03-01',
    later: [],
    restitution: 0,
    fee: true,
    pardon: 'none',
    age: 40,
    released: '2027-03-01',
    supervision: 'ended',
    arrests: [],
    prosecutions: [],
    vacated: false,
  },
  routes = (r, facts = {}, others = []) => C.routes(r, others, { ...FACTS, ...facts }),
  way = (l, id) => l.find(x => x.id === id),
  ask = (id, r, facts, others) => way(routes(r, facts, others), id).answer;

/* ---- the predicates and their boundaries ---- */
test('the ways to clear a record are separate, and each has its own clock', () => {
  const l = routes(rec(430));
  assert.deepEqual(
    l.map(x => x.id),
    [
      'automatic-7',
      'automatic-10',
      'petition-7',
      'petition-10',
      'conditional-pardon',
      'unconditional-pardon',
      'age-70',
    ],
  );
  const clock = id => way(l, id).clock;
  assert.match(clock('automatic-7'), /^7 years/);
  assert.match(clock('automatic-10'), /^10 years/);
  assert.match(clock('petition-7'), /^7 years/);
  assert.match(clock('petition-10'), /^10 years/);
  assert.match(clock('conditional-pardon'), /^No waiting period/);
  assert.match(clock('unconditional-pardon'), /^No waiting period/);
  assert.match(clock('age-70'), /final release from confinement or supervision/);
  for (const x of l) assert.ok(x.cite, x.id + ' has no section');
});
test('no way ever answers with a date, a yes, a never or a promise', () => {
  const seen = new Set();
  for (const id of [430, 543, 982, 98, 1503, 1361, 1373, 1527, 298, 299])
    for (const f of [
      {},
      { on: '2030-01-01' },
      { restitution: null, later: null, fee: null },
      { pardon: 'conditional' },
      { pardon: 'unconditional' },
    ])
      for (const others of [[], [rec(298)], [rec(98)], [rec(543)], [rec(1527, { minimum: null })]])
        for (const x of routes(rec(id), f, others)) {
          seen.add(x.answer);
          assert.doesNotMatch(
            JSON.stringify(x),
            /\d{4}-\d\d-\d\d|\b20[3-9]\d\b|guarantee|will be sealed|\b(?:yes|never)\b/i,
            id + ' ' + x.id,
          );
        }
  assert.deepEqual(
    [...seen].sort(),
    ['barred', 'cannot tell', 'may be possible', 'not settled', 'not yet', 'applies'].sort(),
  );
});
test('F-3 theft: a petition at ten years, and not the day before', () => {
  const at = (facts, r = rec(430)) => ask('petition-10', r, facts);
  assert.equal(at({}), 'may be possible');
  /* 2036 is a leap year, so the day before March 1 is February 29. */
  assert.equal(at({ on: '2036-02-29' }), 'not yet');
  assert.match(way(routes(rec(430)), 'petition-10').why, /court (?:decides|may refuse)/);
  /* A maximum of 7 years is above the 5-year limit in § 9122.1(a), and time alone never seals a theft felony. */
  for (const id of ['petition-7', 'automatic-7', 'automatic-10']) assert.equal(ask(id, rec(430), {}), 'barred', id);
});
test('F-3 theft: a later conviction restarts the ten years only if its maximum is one year or more', () => {
  const at = (max, on = '2036-03-01') => ask('petition-10', rec(430), { on, later: [{ date: '2031-06-01', max }] });
  assert.equal(at(11), 'may be possible');
  assert.equal(at(1), 'may be possible', 'a 30-day offense or a summary');
  assert.equal(at(12), 'not yet', 'exactly one year');
  assert.equal(at(24), 'not yet');
  assert.equal(at(null), 'cannot tell');
  /* Ten years after the later conviction: June 1, 2041. */
  assert.equal(at(12, '2041-05-31'), 'not yet');
  assert.equal(at(12, '2041-06-01'), 'may be possible');
  assert.equal(ask('petition-10', rec(430), { later: null }), 'cannot tell', 'nobody asked about later convictions');
});
/* Section 9122.1(a.1) says “free from conviction for a period of 10 years” and does not say which 10. Giulian, 141 A.3d 1262 (Pa. 2016), read like words for summary offenses to allow any full period. No decision on this section was found, so the app does not choose. */
test('F-3 theft: a full period that ended before a later conviction is not settled, and a period cut short is not enough', () => {
  /* 23 months: long enough to break a period, and too short for any list that asks what the offense was. */
  const at = (date, on, id = 'petition-10', r = rec(430)) => way(routes(r, { on, later: [{ date, max: 23 }] }), id);
  assert.equal(at('2036-03-01', '2040-01-01').answer, 'not settled', 'ten full years came first');
  assert.match(at('2036-03-01', '2040-01-01').why, /ended before a later conviction/);
  assert.equal(at('2036-02-29', '2040-01-01').answer, 'not yet', 'one day short');
  assert.equal(at('2036-03-01', '2046-02-28').answer, 'not settled');
  assert.equal(at('2036-03-01', '2046-03-01').answer, 'may be possible', 'ten more years, on every reading');
  assert.equal(at('2033-03-01', '2035-01-01', 'automatic-7', rec(982)).answer, 'not settled');
  assert.equal(at('2033-02-28', '2035-01-01', 'automatic-7', rec(982)).answer, 'not yet');
});
test('F-3 theft: restitution, the fee and a missing fact', () => {
  const x = facts => way(routes(rec(430), facts), 'petition-10');
  assert.equal(x({ restitution: 1 }).answer, 'not yet');
  assert.match(x({ restitution: 1 }).missing.join(' '), /restitution/);
  assert.equal(x({ restitution: null }).answer, 'cannot tell');
  assert.match(x({ restitution: null }).missing.join(' '), /restitution/);
  assert.equal(x({ fee: false }).answer, 'not yet');
  assert.match(x({ fee: false }).missing.join(' '), /\$132/);
  assert.equal(x({ fee: null }).answer, 'cannot tell');
  assert.equal(way(routes(rec(430, { convicted: '' })), 'petition-10').answer, 'cannot tell');
  assert.match(way(routes(rec(430, { convicted: '' })), 'petition-10').missing.join(' '), /date of the conviction/);
});
test('a pardon has no waiting period, and the two kinds do different things', () => {
  /* One year after the conviction, restitution still open. */
  const early = { on: '2027-03-01', restitution: 500 },
    at = (id, pardon) => way(routes(rec(430), { ...early, pardon }), id);
  assert.equal(at('conditional-pardon', 'conditional').answer, 'applies');
  assert.match(at('conditional-pardon', 'conditional').why, /limited access/);
  assert.match(at('conditional-pardon', 'conditional').why, /order/);
  assert.equal(at('unconditional-pardon', 'conditional').answer, 'not yet');
  assert.equal(at('unconditional-pardon', 'unconditional').answer, 'applies');
  assert.match(at('unconditional-pardon', 'unconditional').why, /expung/);
  assert.equal(at('conditional-pardon', 'unconditional').answer, 'not yet');
  for (const id of ['conditional-pardon', 'unconditional-pardon']) {
    assert.equal(at(id, 'asked').answer, 'not yet');
    assert.equal(at(id, 'none').answer, 'not yet');
    assert.equal(at(id, 'granted').answer, 'cannot tell', 'the kind is not known');
    assert.match(at(id, 'granted').missing.join(' '), /conditional or unconditional/);
    assert.equal(at(id, '').answer, 'cannot tell');
  }
  /* It reaches a first-degree felony too, which no petition does. */
  assert.equal(way(routes(rec(98), { ...early, pardon: 'conditional' }), 'conditional-pardon').answer, 'applies');
  assert.equal(ask('petition-10', rec(98), { on: '2090-01-01' }), 'barred');
});
test('age 70: 69 fails, 70 with ten full years passes, and nine years and 364 days fails', () => {
  const ok = { on: '2026-03-01', age: 70, released: '2016-03-01' },
    a = x => ask('age-70', rec(98), { ...ok, ...x });
  assert.equal(a({}), 'may be possible');
  assert.equal(a({ age: 69 }), 'not yet');
  assert.equal(a({ age: null }), 'cannot tell');
  assert.equal(a({ on: '2026-02-28' }), 'not yet');
  assert.match(way(routes(rec(98), ok), 'age-70').why, /court (?:decides|may refuse)/);
});
test('age 70: a prosecution without an arrest breaks the ten years, and open supervision means they have not begun', () => {
  const ok = { on: '2026-03-01', age: 71, released: '2016-03-01' },
    a = x => ask('age-70', rec(98), { ...ok, ...x });
  assert.equal(a({ prosecutions: ['2020-05-01'] }), 'not yet');
  assert.equal(a({ arrests: ['2020-05-01'] }), 'not yet');
  assert.equal(a({ prosecutions: null }), 'cannot tell');
  assert.equal(a({ arrests: null }), 'cannot tell');
  assert.equal(a({ supervision: 'open' }), 'not yet');
  assert.equal(a({ supervision: '' }), 'cannot tell');
  assert.equal(a({ released: null }), 'cannot tell');
  /* Ten clean years right after the release and ten up to the day count on every reading. Where only one of the two is clean, Giulian, 141 A.3d 1262, 1268-70 (Pa. 2016), read like words for summary offenses to allow any five years.
     Torres, slip op. 5-8 & n.7 (Pa. Super. Aug. 5, 2025) (non-precedential), called it inapposite to § 9122(b)(1) while it answered an argument about the factors that a court weighs. It says nothing on which ten years count. */
  assert.equal(a({ released: '2000-03-01', prosecutions: ['2012-05-01'] }), 'may be possible');
  assert.equal(a({ released: '2000-03-01', prosecutions: ['2020-05-01'] }), 'not settled');
  assert.equal(a({ released: '2000-03-01', prosecutions: ['2005-05-01'] }), 'not settled');
  const open = way(routes(rec(98), { ...ok, released: '2000-03-01', prosecutions: ['2020-05-01'] }), 'age-70').why;
  for (const t of [flat(open), flat(rule('record-age-70').note)]) {
    assert.match(t, /Giulian, 141 A\.3d 1262/);
    assert.match(t, /Torres[^|]*non-precedential[^|]*factors that a court weighs[^|]*which 10 years count/);
  }
  assert.equal(
    a({ supervision: 'none', released: null }),
    'not settled',
    'a person who was never confined or supervised has no final release',
  );
});

/* ---- R28 ---- */
test('R28: the seven-year petition for a Drug Act felony with no degree stays disputed, whatever the sentence', () => {
  for (const id of [1361, 1373])
    for (const on of ['2030-01-01', '2033-02-28', '2033-03-01', '2036-03-01', '2050-01-01'])
      for (const [minimum, maximum] of [
        [0, 0],
        [29, 59],
        [30, 60],
      ])
        assert.equal(
          ask('petition-7', rec(id, { minimum, maximum }), { on }),
          'not settled',
          [id, on, minimum, maximum].join(' '),
        );
  const x = way(routes(rec(1361)), 'petition-7');
  assert.match(x.why, /9122\.1\(a\) /);
  assert.match(x.why, /9122\.1\(a\.1\)/);
  assert.match(x.why, /7[^.]*10|10[^.]*7/);
});
test('R28: the ten-year petition is a separate test, and either sentence limit defeats it', () => {
  const at = (minimum, maximum, on = '2036-03-01') => ask('petition-10', rec(1361, { minimum, maximum }), { on });
  assert.equal(at(29, 59), 'may be possible');
  assert.equal(at(30, 59), 'barred');
  assert.equal(at(29, 60), 'barred');
  assert.equal(at(30, 60), 'barred');
  assert.equal(at(0, 0), 'may be possible', 'probation alone');
  assert.equal(at(null, 59), 'cannot tell');
  assert.equal(at(29, null), 'cannot tell');
  assert.equal(at(30, null), 'barred', 'one limit alone defeats it');
  assert.equal(at(29, 59, '2036-02-29'), 'not yet');
  /* The same two limits close the ten-year automatic path. */
  const auto = (minimum, maximum) => ask('automatic-10', rec(1361, { minimum, maximum }), {});
  assert.deepEqual(
    [auto(29, 59), auto(30, 59), auto(29, 60), auto(null, null)],
    ['may be possible', 'barred', 'barred', 'cannot tell'],
  );
  assert.deepEqual(
    [
      C.qualifying({ drug: true, minimum: 29, maximum: 59 }),
      C.qualifying({ drug: true, minimum: 30, maximum: 59 }),
      C.qualifying({ drug: true, minimum: 29, maximum: 60 }),
      C.qualifying({ drug: false, minimum: 0, maximum: 0 }),
      C.qualifying({ drug: true, minimum: 29 }),
      C.qualifying({ drug: true, minimum: 29, maximum: 59, revoked: true }),
    ],
    ['yes', 'no', 'no', 'no', 'open', 'review'],
  );
});
/* 18 Pa.C.S. § 106(b)(2) to (4) grades a felony by its maximum: over 10 years the first degree, 10 the second, up to 7 the third. § 106(b)(5) and Bell, 645 A.2d 211 (Pa. 1994), say third degree where no degree is given. The Drug Act gives none, so a longer drug felony has two readings, and § 9122.1(a.1) leaves out the first two degrees. */
test('a Drug Act felony over 7 years with no degree: whether a petition reaches it is open, and the automatic path is not touched', () => {
  const short = { minimum: 6, maximum: 23 };
  assert.equal(ask('petition-10', rec(1527, short)), 'not settled', '15 years');
  assert.match(way(routes(rec(1527, short)), 'petition-10').why, /106\(b\)/);
  assert.equal(ask('petition-10', rec(1527, { ...short, max: 84, most: 84 })), 'may be possible', 'exactly 7 years');
  assert.equal(ask('petition-10', rec(1527, { ...short, max: 85, most: 85 })), 'not settled');
  assert.equal(ask('automatic-10', rec(1527, short)), 'may be possible', '§ 9122.2(a)(1.1) names no degree');
  assert.equal(ask('petition-10', rec(1527, { minimum: 30, maximum: 60 })), 'barred', 'the sentence decides first');
  /* As another conviction it would bar every petition only if it is a first-degree felony, so only over 10 years. */
  const beside = max => ask('petition-7', rec(982), {}, [rec(1527, { ...short, docket: 'B', max, most: max })]);
  assert.equal(beside(120), 'may be possible');
  assert.equal(beside(121), 'not settled');
  assert.equal(beside(239), 'not settled');
  assert.equal(beside(240), 'barred', '20 years or more bars it whatever the degree');
});
test('an earlier order that a court vacated takes a person out of automatic sealing, and a blank about it is named', () => {
  for (const [id, r] of [
    ['automatic-7', rec(982)],
    ['automatic-10', rec(1503)],
  ]) {
    assert.equal(ask(id, r, { vacated: true }), 'not settled', id);
    assert.match(way(routes(r, { vacated: true }), id).why, /attorney/);
    assert.equal(ask(id, r, { vacated: null }), 'cannot tell', id);
    assert.match(way(routes(r, { vacated: null }), id).missing.join(' '), /vacated/);
  }
  /* § 9122.1 has no such words. */
  assert.equal(ask('petition-7', rec(982), { vacated: true }), 'may be possible');
});
test('an attempt counts like the offense where the statute says so, and is left open where it does not', () => {
  const attempt = (id, more = {}) => ({
      ...rec(id),
      ...C.recordOf(M.charge(mk(id, { inchoate: true }), null)),
      ...more,
    }),
    corpse = list.find(e => /^18 Pa\.C\.S\. § 5510/.test(e.cite) && /^M-/.test(e.cls)).id;
  /* §§ 9122.1(b)(1) and 9122.3(a)(1) name an attempt, conspiracy or solicitation. An attempted M-1 indecent exposure stays punishable by more than 2 years. */
  assert.equal(ask('petition-7', attempt(299)), 'barred');
  assert.equal(ask('automatic-7', attempt(85)), 'barred');
  /* The short lists in §§ 9122.1(b)(2)(ii)(C) and 9122.3(a)(2)(iv) do not. */
  for (const on of ['2033-03-01', '2041-02-28']) {
    assert.equal(ask('petition-7', attempt(corpse), { on }), 'not settled', on);
    assert.equal(ask('petition-7', rec(corpse), { on }), 'not yet', on);
  }
  assert.equal(ask('petition-7', attempt(corpse), { on: '2041-03-01' }), 'may be possible', 'both readings end here');
  assert.equal(ask('automatic-7', rec(982), {}, [attempt(corpse, { docket: 'B' })]), 'not settled');
  assert.equal(ask('automatic-7', rec(982), {}, [rec(corpse, { docket: 'B' })]), 'barred');
});
test('a later conviction that comes with its date and maximum alone is asked about once its kind can matter', () => {
  const at = max => way(routes(rec(982), { on: '2041-06-01', later: [{ date: '2033-06-01', max }] }), 'petition-7');
  /* Under two years no list in § 9122.1(b)(2) can hold it. */
  assert.equal(at(23).answer, 'may be possible');
  assert.equal(at(24).answer, 'cannot tell');
  assert.match(at(24).missing.join(' '), /offense, grade and maximum/);
  assert.equal(at(240).answer, 'barred', '20 years or more');
});
test('R28: the app prints both readings and no seven-year date', async () => {
  for (const id of [1361, 1373]) {
    const v = M.caseView(sheet([id])),
      m = v.consequences.find(x => x.rule.id === 'rc-drug-ungraded-petition');
    assert.equal(m.status, 'review', id);
    const t = words(m.rule);
    assert.match(t, /9122\.1\(a\)/);
    assert.match(t, /9122\.1\(a\.1\)/);
    assert.match(t, /not settled/i);
    assert.match(m.rule.duration, /7 or 10 years/);
    assert.doesNotMatch(t, /appears to qualify|[Dd]o not rely on the 10/);
    const said = await everywhere(sheet([id]));
    nowhere(
      said,
      /can be sealed by petition after 7 years|may be sealed by petition after 7 years|so it appears to qualify/i,
      'a seven-year petition as the answer',
    );
    assert.match(said.full, /Not settled: 7 or 10 years/);
    assert.match(said.client, /not clear[^.]*7 years[^.]*10/);
  }
});

/* ---- R29 ---- */
test('R29: a listed offense, or one punishable by 5 years or more, in the same case', () => {
  const at = (other, more = {}) => ask('automatic-7', rec(982), {}, [rec(other, more)]);
  assert.equal(at(543), 'barred', '60 months');
  assert.equal(at(543, { max: 59, most: 59 }), 'may be possible', '59 months');
  assert.equal(at(85), 'barred', 'an assault of the second degree is on the list at any grade');
  assert.equal(at(543, { docket: 'B' }), 'may be possible', 'another case');
  assert.equal(at(543, { otn: '2' }), 'not settled', 'one docket, two tracking numbers');
  assert.equal(at(543, { docket: 'B', related: true }), 'not settled', 'a related docket');
  assert.equal(at(543, { docket: '' }), 'cannot tell');
  /* The petition is its own path, and one other conviction over 2 years does not close it. */
  assert.equal(ask('petition-7', rec(982), {}, [rec(543)]), 'may be possible');
});
test('R29: the non-drug record beside a drug offense of 5 years or more does not inherit the exception', () => {
  const at = more => ask('automatic-7', rec(982), {}, [rec(1527, more)]);
  assert.equal(at({ minimum: 29, maximum: 59 }), 'not settled', 'a short drug sentence leaves the question open');
  assert.equal(at({ minimum: 30, maximum: 60 }), 'barred', 'a longer one makes it a felony outside the exception');
  assert.equal(at({ minimum: 12, maximum: 60 }), 'barred');
  assert.equal(at({ minimum: null, maximum: null }), 'cannot tell');
  assert.equal(at({ minimum: 29, maximum: 59, docket: 'B' }), 'may be possible');
  assert.equal(at({ minimum: 30, maximum: 60, docket: 'B' }), 'barred', 'a bar on the person reaches every case');
  /* A drug offense of 3 years raises no question about the same case. */
  assert.equal(ask('automatic-7', rec(982), {}, [rec(1373, { minimum: 6, maximum: 23 })]), 'may be possible');
  const x = way(routes(rec(982), {}, [rec(1527, { minimum: 29, maximum: 59 })]), 'automatic-7');
  assert.match(x.why, /9122\.3\(b\)/);
});
test('R29: the drug record beside a non-drug offense of 5 years or more is not settled either', () => {
  assert.equal(ask('automatic-7', rec(1503), {}, [rec(543)]), 'not settled');
  assert.equal(ask('automatic-10', rec(1503), {}, [rec(543)]), 'not settled');
  assert.equal(ask('automatic-10', rec(1361, { minimum: 12, maximum: 24 }), {}, [rec(543)]), 'not settled');
  assert.equal(ask('petition-7', rec(1503), {}, [rec(543)]), 'may be possible');
  assert.equal(ask('automatic-7', rec(1503), {}, [rec(543, { docket: 'B' })]), 'may be possible');
  assert.equal(
    ask('automatic-7', rec(1503), {}, [rec(982)]),
    'may be possible',
    'a short offense outside the lists raises nothing',
  );
});
test('R29: two felonies on one docket and tracking number are one conviction for the count, and three are not', () => {
  const short = { minimum: 6, maximum: 23 },
    drug = (docket, otn) => rec(1361, { ...short, docket, otn }),
    auto = others => ask('automatic-7', rec(982), {}, others),
    ten = others => ask('petition-7', rec(982), { on: '2034-01-01' }, others);
  /* Another case, so the same-case bar is out of the way and only the count is left. § 9122.3(a)(2)(ii): two or more offenses punishable by more than two years. */
  assert.equal(auto([drug('B', '2'), drug('B', '2')]), 'may be possible', 'two felonies, one docket and number');
  assert.equal(auto([drug('B', '2'), drug('B', '3')]), 'barred', 'two tracking numbers');
  assert.equal(auto([drug('B', '2'), drug('C', '2')]), 'barred', 'two dockets');
  assert.equal(
    auto([drug('B', '2'), drug('B', '2'), drug('B', '2')]),
    'barred',
    'three felonies are never one conviction',
  );
  assert.equal(auto([drug('B', '2'), drug('B', '')]), 'cannot tell');
  /* § 9122.1(b.1) has no such limit, so three on one docket and number leave the petition open, and two numbers bar it for ten years. */
  assert.equal(ten([drug('B', '2'), drug('B', '2'), drug('B', '2')]), 'may be possible');
  assert.equal(ten([drug('B', '2'), drug('B', '3')]), 'not yet');
  assert.equal(
    ask('petition-7', rec(982), { on: '2036-03-01' }, [drug('B', '2'), drug('B', '3')]),
    'may be possible',
    'the ten years are over',
  );
});
test('R29: the thresholds of two and four convictions', () => {
  const at = (n, max, id = 'automatic-7') =>
    ask(
      id,
      rec(982),
      { on: '2034-01-01' },
      Array.from({ length: n }, (_, i) => rec(543, { docket: 'D' + i, max, most: max })),
    );
  /* Automatic: two over 24 months, or four of 12 months or more, at any time. The record itself, up to one year, is one of the four. */
  assert.equal(at(1, 25), 'may be possible');
  assert.equal(at(2, 25), 'barred');
  assert.equal(at(2, 24), 'may be possible', 'exactly two years is not more than two');
  assert.equal(at(3, 12), 'barred', 'with the record itself they are four');
  assert.equal(at(2, 12), 'may be possible');
  assert.equal(at(3, 11), 'may be possible');
  /* Petition: two over 24 months bar it for 10 years, four of 24 months or more for 15. */
  assert.equal(at(2, 25, 'petition-7'), 'not yet');
  assert.equal(at(2, 24, 'petition-7'), 'may be possible');
  assert.equal(at(4, 24, 'petition-7'), 'not yet');
  assert.equal(at(3, 24, 'petition-7'), 'may be possible');
});
test('R29: the app marks both records as unsettled and lets neither inherit the exception', async () => {
  const both = M.caseView(sheet([1503, 543]));
  assert.deepEqual(
    ids(both, 1).filter(id => /^rc-/.test(id)),
    ['rc-other-drug-same-case'],
  );
  const m = both.consequences.find(x => x.rule.id === 'rc-other-drug-same-case');
  assert.equal(m.status, 'review');
  assert.match(M.whose(m), /Charge 1, because of charge 2/);
  assert.match(words(m.rule), /9122\.3\(b\)/);
  assert.match(words(m.rule), /not settled/);
  assert.match(words(m.rule), /petition is separate/i);
  const other = M.caseView(sheet([982, 1527]));
  assert.deepEqual(
    ids(other, 1).filter(id => /^rc-/.test(id)),
    ['rc-other-beside-drug'],
  );
  const b = rule('rc-other-beside-drug');
  assert.equal(b.status, 'review');
  assert.match(words(b), /does not inherit/);
  assert.match(words(b), /tracking numbers/);
  assert.match(words(b), /three or more felonies/);
  /* A drug felony beside a non-drug offense of 5 years: its own ten-year path is part of the same question. */
  const ten = M.caseView(sheet([1361, 543]));
  assert.ok(ids(ten, 1).includes('rc-drug-ten-unsettled'));
  assert.ok(!ids(ten, 1).includes('rc-drug-felony'));
  assert.equal(rule('rc-drug-ten-unsettled').status, 'review');
  assert.ok(
    ids(M.caseView(sheet([1361, 982])), 1).includes('rc-drug-felony'),
    'a short offense outside the lists raises nothing',
  );
  for (const s of [sheet([1503, 543]), sheet([982, 1527]), sheet([1361, 543])]) {
    const said = await everywhere(s);
    nowhere(said, /the same-case bar does not apply to it/, 'the drug exception as settled');
    assert.match(said.full, /not settled/);
    assert.match(said.client, /law is not clear on whether this record can be sealed automatically/);
  }
  /* The list of bars under a misdemeanor states the same doubt. */
  assert.match(words(rule('rc-automatic')), /whether the same-case bar reaches it is not settled/);
});

/* ---- R30 ---- */
test('R30: first possession beside indecent exposure, path by path', () => {
  const at = (id, on) => way(routes(rec(1503), { on }, [rec(298)]), id);
  assert.equal(at('automatic-7', '2060-01-01').answer, 'barred');
  assert.match(at('automatic-7', '2060-01-01').why, /9122\.3\(a\)\(2\)/);
  for (const on of ['2030-01-01', '2036-02-29', '2036-03-01', '2060-01-01'])
    assert.equal(at('automatic-10', on).answer, 'not settled', on);
  assert.match(at('automatic-10', '2036-03-01').why, /9122\.2\(a\)\(1\.1\)/);
  /* 15 years from the indecent exposure conviction bar every petition by the person. */
  assert.equal(at('petition-7', '2033-03-01').answer, 'not yet');
  assert.equal(at('petition-7', '2041-02-28').answer, 'not yet');
  assert.equal(at('petition-7', '2041-03-01').answer, 'may be possible');
  assert.match(at('petition-7', '2036-03-01').why, /15 years/);
  assert.match(at('petition-7', '2036-03-01').why, /9122\.3\(c\)/);
  /* In another case too: the bar is on the person. */
  assert.equal(ask('automatic-7', rec(1503), { on: '2060-01-01' }, [rec(298, { docket: 'Z' })]), 'barred');
});
test('R30: the indecent exposure record itself, by grade', () => {
  assert.equal(ask('automatic-7', rec(298), { on: '2060-01-01' }), 'barred');
  assert.equal(ask('petition-7', rec(298), { on: '2041-02-28' }), 'not yet');
  assert.equal(ask('petition-7', rec(298), { on: '2041-03-01' }), 'may be possible');
  assert.equal(ask('petition-7', rec(299), { on: '2060-01-01' }), 'barred');
});
test('R30: the app keeps the four points apart and gives no date for the ten-year path', async () => {
  const s = sheet([1503, 298]),
    v = M.caseView(s);
  assert.deepEqual(
    ids(v, 1).filter(id => /^rc-/.test(id)),
    ['rc-other-drug-automatic'],
  );
  assert.deepEqual(
    ids(v, 2).filter(id => /^rc-/.test(id)),
    ['rc-fifteen'],
  );
  const r = rule('rc-other-drug-automatic'),
    t = words(r);
  assert.equal(r.status, 'review');
  assert.ok(!r.duration);
  assert.match(t, /7-year[^.]*for good/);
  assert.match(t, /10-year[^.]*not settled/);
  assert.match(t, /15 years/);
  assert.match(t, /9122\.3\(c\)/);
  const said = await everywhere(s);
  assert.match(said.full, /10-year[^.]*not settled/);
  assert.match(said.client, /Charge 1: (?:.(?!Charge 2:))*not clear/);
});

/* ---- what the app says ---- */
test('four separate paths stand beside every record, each with its clock and its missing facts', async () => {
  for (const l of [[430], [98], [982], [1503, 298], [1361]]) {
    const s = sheet(l),
      v = M.caseView(s);
    l.forEach((_, i) => {
      for (const id of ['record-pardon', 'record-age-70']) assert.ok(ids(v, i + 1).includes(id), l + ' ' + id);
      assert.ok(
        ids(v, i + 1).some(id => /^rc-/.test(id)),
        l + ' has no answer on sealing',
      );
    });
    const full = (await pages('full', s)).join(' ');
    assert.match(full, /conditional pardon[^.]*limited access/i, l + ': a conditional pardon');
    assert.match(full, /unconditional pardon[^.]*expung/i, l + ': an unconditional pardon');
    assert.match(full, /free of arrest or prosecution|no arrest and no prosecution/, l + ': arrest or prosecution');
    assert.match(full, /final release from confinement or supervision/, l + ': final release');
    assert.match(full, /does not erase/, l + ': limited access is not erasure');
  }
  const pardon = rule('record-pardon'),
    old = rule('record-age-70');
  assert.equal(pardon.status, 'depends');
  assert.match(pardon.duration, /No waiting period/);
  assert.match(pardon.needs, /type|conditional or unconditional/);
  assert.ok(
    pardon.authority.some(a => /9122\.2\(a\)\(4\)/.test(a.cite)) &&
      pardon.authority.some(a => /9122\(a\)\(2\.1\)/.test(a.cite)),
  );
  assert.equal(old.status, 'depends');
  assert.match(old.needs, /70/);
  assert.match(old.needs, /10 full years/);
  assert.match(words(old), /even without an arrest/);
  assert.match(words(old), /court (?:decides|may refuse)/);
  assert.ok(old.authority.some(a => flat(a.cite) === '18 Pa.C.S. § 9122(b)(1)'));
});
test('the one line for the record says when another record, or another path, has its own answer', async () => {
  const line = l => M.byArea(M.caseView(sheet(l)).consequences, {}).find(a => a.id === 'record').headline;
  assert.equal(line([430]), 'Felony record can be sealed by petition after 10 years');
  assert.equal(line([1503, 298]), 'Record can be sealed only by petition, after 15 years, plus 1 more');
  assert.equal(line([1361]), 'Drug Act record may seal automatically after 10 years, plus 1 more');
  /* The same answer on two records is one answer. */
  assert.equal(line([98, 430, 88]), 'Felony record cannot be sealed by waiting, plus 1 more');
  /* Disorderly conduct can turn out to be a summary offense, and that record has an answer of its own. */
  assert.equal(line([98, 430, 982]), 'Felony record cannot be sealed by waiting, plus 2 more');
  assert.match((await pages('short', sheet([1503, 298]))).join(' '), /after 15 years, plus 1 more/);
});
test('the client is told that a sealed record is not erased', async () => {
  for (const l of [[430], [98], [982], [1503, 298]])
    assert.match(
      (await pages('client', sheet(l))).join(' '),
      /“Sealed” means that most people can no longer see a record\. It is not erased, and courts and police can still see it\./,
      String(l),
    );
});
test('F-3 theft on every surface: a petition, its conditions and the other paths, and no claim that it can never seal', async () => {
  const said = await everywhere(sheet([430]));
  nowhere(said, /never automatic|Sealing is never/i, 'never automatic');
  const r = rule('rc-felony-petition'),
    t = words(r);
  assert.equal(r.status, 'depends');
  assert.match(t, /Time alone never seals/);
  assert.match(t, /conditional pardon/);
  assert.match(t, /\$132/);
  assert.match(t, /restitution/);
  assert.match(t, /court may refuse/);
  assert.match(t, /punishable by a year or more|punishable by one year or more/);
  assert.match(said.client, /ask the court to seal/);
  assert.match(said.client, /pardon/);
  assert.match(said.client, /can say no|may say no|may refuse/);
});
test('a record that waiting cannot open is described that way, and never as permanent', async () => {
  for (const l of [[98], [299], [98, 430], [98, 982], [1595, 1262, 934]]) {
    const said = await everywhere(sheet(l));
    nowhere(
      said,
      /Permanent unless pardoned|arrest-free|free of arrest,|cannot be sealed(?! by waiting)|can never be (?:sealed|cleared)|years free of arrest(?! or prosecution)/i,
      l + ': a record closed for good',
    );
    assert.match(said.full, /by waiting|No waiting period/, String(l));
    assert.match(said.client, /cannot be sealed by waiting|from being sealed by waiting/, String(l));
    assert.match(said.client, /arrest(?:ed)? or prosecut/, String(l));
  }
  const plain = JSON.parse(fs.readFileSync('content/plain.json', 'utf8')).rules;
  assert.match(
    [].concat(plain['rc-summary'].say || plain['rc-summary'], plain['rc-summary'].more || []).join(' '),
    /no arrest or prosecution|arrest or prosecution/,
  );
});
test('no surface gives a clearing date or turns an open question into an answer', async () => {
  for (const l of [[1361], [1373], [1503, 543], [982, 1527], [1503, 298], [1361, 543], [1527, 298]]) {
    const said = await everywhere(sheet(l));
    nowhere(
      said,
      /seals automatically after|will be sealed|will seal|is sealed automatically after 10|(?:sealed|cleared|erased|expunged) (?:on|by) (?:January|February|March|April|May|June|July|August|September|October|November|December|\d)/i,
      l + ': a promised sealing',
    );
    const v = M.caseView(sheet(l));
    for (const m of v.consequences)
      if (
        [
          'rc-drug-ungraded-petition',
          'rc-other-drug-same-case',
          'rc-other-beside-drug',
          'rc-other-drug-automatic',
          'rc-drug-ten-unsettled',
        ].includes(m.rule.id)
      )
        assert.equal(m.status, 'review', l + ' ' + m.rule.id);
  }
});
test('§ 9122.3(b): a summary record beside another conviction of the same case', async () => {
  /* A first retail theft under $150, an ordinary summary offense, beside one other conviction. The grade or the list of § 9122.3(a) decides, not the words of the app. */
  const summary = {
      ...charge(0, { retailKind: 'ordinary', retailOffense: '1', retailValue: '100' }),
      spec: { own: 'retail-theft-summary' },
    },
    beside = id => {
      const v = M.caseView(caseOf([summary, charge(id)], { prs: '0' }));
      assert.equal(v.live[0].row.grade, 'Summary');
      return ids(v, 1).filter(x => /^rc-/.test(x));
    };
  assert.deepEqual(beside(596), ['rc-summary-offense']); // § 3929, second offense, M-2: 2 years, on no list
  assert.deepEqual(beside(595), ['rc-other-summary']); // § 3929, F-3: 7 years
  assert.deepEqual(beside(98), ['rc-other-summary']); // § 2702(a)(1), F-1
  assert.deepEqual(beside(85), ['rc-other-summary']); // § 2701, M-2: chapter 27, § 9122.3(a)(1)(i)
  assert.deepEqual(beside(298), ['rc-other-summary']); // § 3127, § 9122.3(a)(2)(iv)(A)
  assert.deepEqual(beside(1527), ['rc-other-beside-drug']); // a drug felony: the scope of the exception is open
  const said = await pages('client', caseOf([summary, charge(98)], { prs: '0' }));
  assert.match(said.join(' '), /another conviction here keeps it from being sealed automatically/);
  assert.doesNotMatch(said.join(' '), /This record could be sealed automatically/);
});
test('the module and the app agree on what each record of the listing can use', () => {
  /* With everything met at 40 years and no other conviction, the paths that are not barred are the ones the app names for the line. */
  const late = { on: '2066-03-01' };
  let read = 0;
  for (const e of list) {
    const v = M.charge(mk(e.id), null),
      /* The rules of the line as charged, without those of another grade that an open fact could bring. */
      own = v.consequences
        .filter(m => !m.branch)
        .map(m => m.rule.id)
        .filter(id => /^rc-/.test(id));
    if (own.includes('rc-unknown') || own.includes('rc-summary') || v.info.limit.other || v.info.limit.orLife) continue;
    const l = routes({ ...rec(e.id), minimum: 0, maximum: 0 }, late),
      open = l
        .filter(x => x.id.startsWith('petition') || x.id.startsWith('automatic'))
        .filter(x => x.answer !== 'barred');
    const says = open.map(x => x.id + (x.answer === 'not settled' ? '?' : '')).sort(),
      drug = /^35 .*§ 780-113(?![.\d])/.test(e.cite),
      want = [];
    if (own.includes('rc-automatic')) want.push('automatic-7', 'petition-7', ...(drug ? ['automatic-10'] : []));
    if (own.includes('rc-misd-petition') || own.includes('rc-petition-only') || own.includes('rc-fifteen'))
      want.push('petition-7');
    if (own.includes('rc-felony-petition')) want.push('petition-10');
    if (own.includes('rc-drug-ungraded-petition')) want.push('petition-7?');
    if (own.includes('rc-drug-felony'))
      want.push(
        'automatic-10',
        /* Over 7 years with no stated degree, § 106(b) leaves the petition open. */
        ...(/^F-[12]$/.test(e.cls) || v.info.limit.months >= 240 || e.cls.startsWith('M')
          ? []
          : [v.info.limit.months > 84 && e.cls !== 'F-3' ? 'petition-10?' : 'petition-10']),
      );
    read++;
    assert.deepEqual(says, [...new Set(want)].sort(), `${e.id} ${e.cite} ${e.cls}: ${own}`);
  }
  assert.ok(read > 1500, 'only ' + read + ' lines read');
});
test('Act 41 of 2026: the new sections on prostitution stand in Article B, the old one does not, and the sheet for the attorney says so', () => {
  /* The act took promoting and patronizing prostitution out of § 5902, in Article F, and put them into §§ 3027 and 3028, in Article B, for offenses from September 18, 2026.
     § 9122.3(a)(1) shuts an Article B offense out of automatic sealing at any grade. § 9122.1(b)(1) shuts it out of a petition only above 2 years.
     2732: § 3027(a)(5), M-2. 2733: the same as a second offense, M-1. 1037: former § 5902(b)(4), M-2. */
  /* The new sections cover offenses from September 18, 2026 on, the old one offenses through September 17, 2026. */
  const own = (id, offense, facts = {}) =>
      ids(M.caseView(sheet([charge(id, facts)], { dates: { offense } })), 1).filter(x => /^rc-/.test(x)),
    plain = { compelled: 'no', inCare: 'no' };
  assert.deepEqual(
    [own(2732, '2026-09-18', plain), own(2733, '2026-09-18', plain), own(1037, '2026-09-17')],
    [['rc-petition-only'], ['rc-misd-never'], ['rc-automatic']],
  );
  /* § 3027(c)(1)(i)(B), (C): compulsion, or a person in the defendant's care, makes it a third-degree felony. Until both are answered, that felony stands beside the misdemeanor [Z03]. */
  assert.deepEqual(own(2732, '2026-09-18'), ['rc-felony-never', 'rc-petition-only']);
  assert.deepEqual(
    [2732, 2733, 1037].map(id => rec(id).person),
    [true, true, false],
  );
  for (const id of ['rc-petition-only', 'rc-misd-never']) {
    assert.match(flat(rule(id).note), /Act 41 of 2026/, id);
    assert.match(flat(rule(id).note), /No decision/, id);
  }
});

/* ---- the note on the ten-year path, the guide and the comparison ---- */
test('the note about a long drug sentence speaks of the ten-year path only', () => {
  /* Minimum ranges at or above 30 months cannot meet the limit in § 9102. */
  const notes = M.caseView(sheet([1361], { prs: '3' })).views.flatMap(v => M.notesFor(v).map(n => flat(n.text)));
  const n = notes.find(t => /30 months/.test(t) && /seal/.test(t));
  if (n) assert.match(n, /10 years/);
  assert.ok(!notes.some(t => /never|cannot be sealed/.test(t) && /30 months/.test(t)));
});
test('the guide sets out the four paths, their bars, their facts and their clocks', () => {
  const g = JSON.parse(fs.readFileSync('content/guide.json', 'utf8')).find(x => x.id === 'records');
  assert.ok(g, 'no guide entry on clearing a record');
  const t = flat([...g.body, ...(g.bullets || [])].join(' '));
  for (const re of [
    /automatic limited access/i,
    /petition/i,
    /conditional pardon/i,
    /unconditional pardon/i,
    /age 70|70 or older/,
    /restitution/,
    /\$132/,
    /15 years/,
    /29 months|less than 30 months|under 30 months/,
    /under 60 months|less than 60 months/,
    /docket/,
    /offense tracking number/,
    /final release from confinement or supervision/,
    /not settled/,
    /does not erase/,
    /undo|vacate/,
    /not settled from which day the years run: the plea or verdict, the sentence, or the last disposition/,
  ])
    assert.match(t, re);
  assert.doesNotMatch(t, /will be sealed|guarantee|approved by/i);
  for (const c of ['§ 9102', '§ 9122.1', '§ 9122.2', '§ 9122.3', '§ 9122.4'])
    assert.ok(
      g.authority.some(a => a.cite.includes(c)),
      c,
    );
});
test('an offer that takes away the count that blocks a record gives its path back as a condition, not as a promise', async () => {
  const s = sheet([98, 982], { offer: [{ ...charge(982), uid: 'o1' }] }),
    x = M.compareView(s);
  assert.ok(ids(x.a, 2).includes('rc-other-never-automatic'));
  assert.ok(ids(x.b, 1).includes('rc-automatic'));
  assert.equal(x.b.consequences.find(m => m.rule.id === 'rc-automatic').status, 'depends');
  const said = await everywhere(s);
  nowhere(
    said,
    /seals automatically after|will be sealed|cannot be sealed(?! by waiting)/i,
    'a promised or a final answer',
  );
});
