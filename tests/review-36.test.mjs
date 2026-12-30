/* Findings D14 and D15 of the December 26, 2026 review, and accepted decision B04: “A shared incident alone does not decide merger. Confirm the surviving counts and how the sentences must run.”
   42 Pa.C.S. § 9765: "No crimes shall merge for sentencing purposes unless the crimes arise from a single criminal act and all of the statutory elements of one offense are included in the statutory elements of the other offense." So a sentence on each count comes first, and one sentence only where the counts came from one event and a decision, or the elements, give it.
     § 3802(a)(1), second offense: ungraded, 6 months, at least 5 days, $300 to $2,500
     § 3802(d)(2), second offense: M-1, 5 years, at least 90 days, $1,500 to $10,000
     together 90 days and 5 years, one after the other 95 days and 5 years 6 months, fines $1,800 to $12,500
     § 3802(c) with (d)(1)(i), second offenses, M-1 each: 5 or 10 years, 90 or 180 days, $3,000 to $20,000
     third offenses, § 3804(c.2), each runs after any other: § 3802(a)(1), M-2, 2 years, 10 days, and (d)(2), F-3, 7 years, 1 year
   § 9774.1(i) looks to the offense for which probation was imposed. A count that merged carries none. */
import {
  test,
  assert,
  M,
  charge,
  caseOf as plainCase,
  everywhere,
  nowhere,
  pages,
  flat,
  row,
  done,
} from './review/kit.mjs';
test.after(done);
const A1 = 1930, // § 3802(a)(1), second offense
  D2 = 2110, // § 3802(d)(2), second offense
  D3 = 2129, // § 3802(d)(3), second offense
  C2 = 2034, // § 3802(c), second offense
  D1 = 2053, // § 3802(d)(1)(i), second offense
  A1_3 = 1934, // the two of the first pair as third offenses
  D2_3 = 2114,
  CRASH = 1775, // § 3735.1(a), F-2, 10 years
  LEFT = 1778, // § 3742(a), F-3, 7 years
  BOAT = [1787, 1862], // 30 Pa.C.S. § 5502(a)(1) and (a.3)(1)(i), second offenses: 6 months and 5 years
  SIMPLE = 85, // § 2701(a)(1), M-2
  STALKING = 2302, // § 2709.1(a)(1), M-1
  THEFT = 430; // § 3921(a), F-3
/* One earlier DUI, an ordinary conviction whose record was seen, so nothing else about the record is open. */
const ORDINARY = {
    dui: 'some',
    list: [
      {
        id: 'd1',
        kind: 'dui',
        what: 'dui',
        state: 'pa',
        seen: 'yes',
        offense: '2019-03-02',
        convicted: '2019-09-10',
        sentenced: '2019-09-10',
      },
    ],
  },
  caseOf = (l, o = {}) => plainCase(l, { dates: { offense: '2026-08-12' }, history: ORDINARY, prs: '0', ...o }),
  at = event => ({ event }),
  view = (l, o) => M.caseView(caseOf(l, o)),
  words = r => flat([r.both || r.together, r.both || r.apart].join(' / ')),
  all = (v, key) => [words(row(v, key)), ...(row(v, key).alts || []).map(words)],
  one = (a, b) => view([charge(a, at('A')), charge(b, at('A'))]),
  open = (a, b) => view([charge(a), charge(b)]),
  gaps = v => flat(row(v, 'maximum').gaps.join(' ')),
  both = (v, re) => v.views.map(x => x.twin && flat(x.twin.text)).filter(t => t && re.test(t));

/* ---- D14: two counts from one drive ---- */
test('§ 3802(a)(1) with (d)(2) from one drive: a sentence on each comes first, and one sentence only if they merge', () => {
  const v = one(A1, D2);
  assert.deepEqual(v.totals.counted, [1, 2]);
  assert.deepEqual(all(v, 'maximum'), ['5 years / 5 years and 6 months', '5 years / 5 years']);
  assert.deepEqual(all(v, 'minimum'), ['90 days / 95 days', '90 days / 90 days']);
  assert.deepEqual(all(v, 'fine'), ['$1,800 to $12,500 / $1,800 to $12,500', '$1,500 to $10,000 / $1,500 to $10,000']);
  const alt = row(v, 'maximum').alts[0];
  assert.equal(alt.named, 'With one sentence for charges 1 and 2');
  assert.equal(alt.if, 'charges 1 and 2 merge');
  assert.match(
    gaps(v),
    /Counts a separate sentence on each of charges 1 and 2, from one drive\. Whether they merge is not settled\./,
  );
  /* The accepted words, and the decision for this pair, which is persuasive only. */
  assert.equal(
    both(
      v,
      /A shared incident alone does not decide merger\. Confirm the surviving counts and how the sentences must run\./,
    ).length,
    1,
  );
  const t = v.views.map(x => x.twin).find(Boolean);
  assert.match(t.brief + t.more + t.cite, /Pascoe/);
  assert.match(t.cite, /non-?precedential/);
});
test('every other pair with different elements and no decision for one sentence starts the same way', () => {
  for (const [a, b, first, merged] of [
    [C2, D1, '5 years / 10 years', '5 years / 5 years'],
    [D2, D3, '5 years / 10 years', '5 years / 5 years'],
    [D1, D2, '5 years / 10 years', '5 years / 5 years'],
    [...BOAT, '5 years / 5 years and 6 months', '5 years / 5 years'],
  ])
    for (const pair of [
      [a, b],
      [b, a],
    ]) {
      const v = one(...pair);
      assert.deepEqual(all(v, 'maximum').slice(0, 2), [first, merged], pair.join(' with '));
      assert.deepEqual(v.totals.counted, [1, 2], pair.join(' with '));
    }
});
test('two counts under one subsection for one act bring one sentence, and nothing says otherwise', () => {
  const v = one(A1, A1);
  assert.deepEqual(all(v, 'maximum'), ['6 months / 6 months']);
  assert.deepEqual(all(v, 'minimum'), ['5 days / 5 days']);
  assert.match(v.views[1].twin.cite, /Hill, 238 A\.3d 399/);
  /* A conviction stands behind the count that brings no sentence. */
  assert.ok(v.consequences.some(m => m.each.some(e => e.id === 2)));
});
test('a published decision for the pair keeps one sentence first, with the other result beside it', () => {
  const v = one(A1, C2); // McCoy
  assert.deepEqual(all(v, 'maximum'), ['5 years / 5 years', '5 years / 5 years and 6 months']);
  assert.match(row(v, 'maximum').alts[0].if, /do not merge/);
});
test('third offenses from one drive: each sentence runs after the other, and a merger takes one away', () => {
  const prior = [1, 2].map(n => ({
      ...ORDINARY.list[0],
      id: 'd' + n,
      offense: `20${18 + n}-03-02`,
      convicted: `20${18 + n}-09-10`,
      sentenced: `20${18 + n}-09-10`,
    })),
    v = view([charge(A1_3, at('A')), charge(D2_3, at('A'))], { history: { dui: 'some', list: prior } });
  assert.deepEqual(all(v, 'maximum'), ['9 years / 9 years', '7 years / 7 years']);
  assert.match(all(v, 'minimum')[0], /^1 year(?: and| plus)? 10 days \/ 1 year(?: and| plus)? 10 days$/);
  assert.equal(all(v, 'minimum')[1], '1 year / 1 year');
});

/* ---- D14: nobody has entered whether it was one drive ---- */
test('an unknown event is asked first, and the totals do not take one sentence for granted', () => {
  for (const [a, b, first, merged, cond] of [
    [A1, D2, '5 years / 5 years and 6 months', '5 years / 5 years', 'charges 1 and 2 came from one drive and merge'],
    [C2, D1, '5 years / 10 years', '5 years / 5 years', 'charges 1 and 2 came from one drive and merge'],
    [A1, C2, '5 years / 5 years and 6 months', '5 years / 5 years', 'charges 1 and 2 came from one drive and merge'],
    [A1, A1, '6 months / 12 months', '6 months / 6 months', 'charges 1 and 2 came from one drive'],
    [CRASH, C2, '10 years / 15 years', '10 years / 10 years', 'charges 1 and 2 came from one crash'],
    [LEFT, LEFT, '7 years / 14 years', '7 years / 7 years', 'charges 1 and 2 came from one crash'],
  ]) {
    const v = open(a, b),
      why = a + ' with ' + b,
      alt = row(v, 'maximum').alts.find(x => x.family === 'event');
    assert.equal(all(v, 'maximum')[0], first, why);
    assert.equal(words(alt), merged, why);
    assert.equal(alt.if, cond, why);
    assert.equal(alt.named, 'With one sentence for charges 1 and 2', why);
    assert.equal(v.events.length, 1, why + ': the question');
    assert.match(
      gaps(v),
      /Counts a separate sentence on each of charges 1 and 2, because nobody has entered whether they came from one (?:drive|crash)\./,
      why,
    );
    assert.equal(both(v, /was not entered/).length, 1, why);
  }
});
test('what the event decides is the same on every surface, and one sentence is nowhere the first word', async () => {
  const s = caseOf([charge(C2), charge(D1)]),
    said = await everywhere(s);
  for (const k of ['short', 'full', 'client', 'plea', 'totals']) {
    assert.match(said[k], /\b10 years\b/, k);
    assert.match(said[k], /\b5 years\b/, k);
  }
  nowhere(
    said,
    /counted as one drive|Counts charges 1 and 2 as one drive|The totals count one sentence/i,
    'one drive is taken for granted',
  );
  assert.match(
    said.client,
    /Charges 1 and 2 are both counted here\. If they came from one drive, a judge may be able to give only one sentence\. Ask your lawyer\./,
  );
  const known = await everywhere(caseOf([charge(A1, at('A')), charge(D2, at('A'))]));
  assert.match(
    known.client,
    /Charges 1 and 2 came from one drive\. That alone does not make them one sentence, so both are counted here\./,
  );
  for (const k of ['short', 'full']) assert.match(known[k], /A shared incident alone does not decide merger\./, k);
  /* The first page of the client's sheet shows the sum, not one sentence. */
  const [first] = await pages('client', caseOf([charge(A1, at('A')), charge(D2, at('A'))]));
  assert.match(first, /5 years and 6 months/);
  assert.match(first, /95 days/);
});
test('three counts from one drive: each pair is read by itself', () => {
  /* (a)(1) falls into (c) under McCoy. No decision puts (d)(1)(i) into either. */
  const v = view([charge(A1, at('A')), charge(C2, at('A')), charge(D1, at('A'))]);
  assert.deepEqual(v.totals.counted, [2, 3]);
  const seen = all(v, 'maximum');
  assert.equal(seen[0], '5 years / 10 years');
  assert.ok(seen.includes('5 years / 5 years'), 'all three merge');
  assert.ok(seen.includes('5 years / 10 years and 6 months'), 'none merges: ' + seen.join(' ; '));
});
test('what the lawyer entered about a count still decides', () => {
  /* Merged on a ruling: one sentence, and no doubt beside it. */
  const v = view([{ ...charge(A1, at('A')), outcome: 'merged' }, charge(D2, at('A'))]);
  assert.deepEqual(all(v, 'maximum'), ['5 years / 5 years']);
  assert.deepEqual(all(v, 'minimum'), ['90 days / 90 days']);
  const own = view([charge(A1, at('A')), { ...charge(A1, at('A')), outcome: 'own' }]);
  assert.equal(all(own, 'maximum')[0], '6 months / 12 months');
  /* Separate drives: two sentences, and no result with one. */
  const two = view([charge(A1, at('A')), charge(D2, at('B'))]);
  assert.equal(all(two, 'maximum')[0], '5 years / 5 years and 6 months');
  assert.ok(!row(two, 'maximum').alts.some(a => a.family === 'event'));
});

/* ---- D15: probation review beside a merged count ---- */
const review = (v, id) =>
  v.consequences
    .filter(m => m.rule.subject === 'probation-review' && m.each.some(e => e.id === id))
    .map(m => m.rule.id)
    .sort();
test('a merged count carries no probation, so the ordinary review date of the other count stays', async () => {
  for (const [id, facts] of [
    [SIMPLE, { dv: 'yes' }],
    [STALKING, {}],
  ]) {
    const s = outcome => caseOf([charge(D2), { ...charge(id, facts), outcome }]),
      v = M.caseView(s('merged'));
    assert.deepEqual(review(v, 1), ['pr-misd'], id + ' merged');
    /* No separate probation on the merged count, so no review of it either. */
    assert.deepEqual(review(v, 2), [], id + ' merged: its own');
    assert.deepEqual(review(M.caseView(s('withdrawn')), 1), ['pr-misd'], id + ' withdrawn');
    /* With a sentence of its own the question is real. */
    for (const how of [undefined, 'own'])
      assert.ok(review(M.caseView(s(how)), 1).includes('pr-other-excluded'), id + ' ' + how);
    const said = await everywhere(s('merged'));
    nowhere(
      said,
      /Early probation review is unclear|may be unclear beside another count|does not say whether this count can still be reviewed/,
      id + ' merged',
    );
    assert.match(said.full, /Early probation review at 2 years or halfway/);
  }
});
test('a merged count keeps every consequence of the conviction', () => {
  const ids = outcome =>
      M.caseView(caseOf([charge(THEFT), { ...charge(SIMPLE, { dv: 'yes' }), outcome }]))
        /* A rule that adds up the terms of every sentence (total) has one term less. Whether two charges merge is no consequence of a conviction, and it is no open question any more once the only other charge is marked as merged (changed by hand on December 29, 2026). */
        .consequences.filter(
          m =>
            m.rule.subject !== 'probation-review' &&
            m.rule.id !== 'merger-general' &&
            !m.rule.total &&
            m.each.some(e => e.id === 2),
        )
        .map(m => m.rule.id),
    kept = ids('merged');
  assert.deepEqual(kept, ids(undefined));
  assert.ok(
    kept.some(id => /^fa-/.test(id)),
    'the firearm rules of a family assault',
  );
});
test('while it is not known how the excluded count ends, the question waits for a conviction on it', () => {
  const v = M.caseView(caseOf([charge(D2), { ...charge(STALKING), outcome: 'unknown' }])),
    l = v.consequences.filter(m => m.rule.subject === 'probation-review' && m.each.some(e => e.id === 1));
  assert.ok(l.some(m => m.rule.id === 'pr-misd'));
  const other = l.find(m => m.rule.id === 'pr-other-excluded');
  assert.ok(other);
  assert.match(JSON.stringify(other), /there is a conviction on charge 2/);
});
test('a count that merges on one drive or crash by settled law has no review of probation either, and an open pair keeps both', () => {
  const reviews = v =>
    v.live.map(x =>
      v.consequences
        .filter(m => m.rule.subject === 'probation-review' && m.each.some(e => e.id === x.id))
        .map(m => m.rule.id)
        .sort(),
    );
  /* Homicide by vehicle while DUI after an earlier DUI, with the DUI behind it, Commonwealth v. Tanner: one sentence, for the felony. */
  const crash = view([charge(1774, at('A')), charge(2034, at('A'))]);
  assert.deepEqual(crash.totals.counted, [1]);
  assert.deepEqual(reviews(crash), [['pr-felony'], []]);
  /* Two counts under § 3802(a)(1) from one drive, Commonwealth v. Hill. */
  assert.deepEqual(reviews(view([charge(A1, at('A')), charge(A1, at('A'))])), [['pr-misd'], []]);
  /* Whether these merge is open, so both counts can carry probation. */
  assert.ok(reviews(view([charge(A1, at('A')), charge(D2, at('A'))])).every(l => l.length));
  assert.ok(
    reviews(view([charge(1774), charge(2034)])).every(l => l.length),
    'nobody has entered one crash',
  );
});
