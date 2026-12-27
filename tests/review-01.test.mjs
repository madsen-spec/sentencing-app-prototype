/* Item 1 [P01, D06, R09]. 42 Pa.C.S. § 9718.2 reaches only an offense that § 9799.14 itself lists, with that paragraph's exceptions.
   § 9799.14(b)(3) leaves out a parent, guardian or other lawful custodian, and § 3124.2(a.6)(1) is on no tier.
   § 9718.2(a)(1): at least 25 years when, at the time of the offense, the person had already been convicted of a listed or equivalent offense. (a)(2): life for two or more from separate criminal
   transactions; Commonwealth v. Helsel, 53 A.3d 906, 915–17 (Pa. Super. 2012), wants the second after the sentence for the first and a chance to reform. (b): a maximum of twice the minimum, so 50 years.
   (c): notice after conviction and before sentencing, the complete record, and a finding by a preponderance of the evidence. With a plea the notice is due before the plea is entered:
   Commonwealth v. Broaden, 980 A.2d 124, 129–31 (Pa. Super. 2009), on the same words in § 9714(d). Without any notice the minimum may not be imposed: Commonwealth v. Pittman, 528 A.2d 138 (Pa. 1987), on the same words in § 9712(b). */
import { test, assert, M, list, charge, caseOf, everywhere, nowhere, row, flat, done } from './review/kit.mjs';
test.after(done);
/* “Listed sexual offense” alone is also what the health-care licensing law says about this line (63 Pa.C.S. § 3113), so the client's sentence is matched with its second half. */
const REPEAT =
  /9718\.2|sexrepeat|sexual offense that requires registration|listed sexual offenses?, or (?:an )?equivalent|25-year (?:minimum|mandatory)/i;
const cite = id => list.find(e => e.id === id);
test('the reviewed lines are the ones the review names', () => {
  assert.match(cite(202).cite + cite(202).desc, /§ 2904\(a\).*parent\/guardian/);
  assert.match(cite(204).cite + cite(204).desc, /§ 2904\(a\).*parent\/guardian/);
  assert.equal(cite(271).cite, '18 Pa.C.S. § 3124.2(a.6)(1)');
  assert.equal(cite(266).cite, '18 Pa.C.S. § 3124.2(a.1)');
  for (const id of [201, 203, 205]) assert.doesNotMatch(cite(id).desc, /parent\/guardian/i, 'line ' + id);
});
const OFFENSE = '2026-03-01',
  /* released: half a year after the sentence, unless a test says otherwise */
  prior = (id, offense, convicted, sentenced, event, more = {}) => ({
    id,
    kind: 'sexual',
    how: 'conviction',
    listed: 'yes',
    offense,
    convicted,
    sentenced,
    confined: 'yes',
    released: sentenced && new Date(Date.parse(sentenced) + 180 * 864e5).toISOString().slice(0, 10),
    event,
    ...more,
  }),
  some = (...l) => ({ sexual: 'some', list: l }),
  first = prior('p1', '2014-01-10', '2015-05-01', '2015-08-01', 'A');
const HISTORY = {
  none: { sexual: 'none', list: [] },
  one: some(first),
  two: some(first, prior('p2', '2016-03-01', '2018-05-01', '2018-08-01', 'B')),
};
for (const id of [202, 204, 271])
  for (const [n, history] of [['unknown', undefined], ...Object.entries(HISTORY)])
    test(`line ${id} with ${n} earlier qualifying convictions carries no § 9718.2 exposure anywhere`, async () => {
      const said = await everywhere(caseOf([charge(id)], { history, dates: { offense: OFFENSE } }));
      nowhere(said, REPEAT, `line ${id}`);
    });
/* What the app says about one charge under one history: which results are open or fit, with their figures. */
const results = (id, history, facts = {}, dates = { offense: OFFENSE }) => {
  const v = M.caseView(caseOf([charge(id, facts)], { history, dates })),
    one = k => v.totals.scenarios.find(s => s.id === k),
    y = r => r && flat(r.both || r.together),
    needs = s => s && { ...s, needs: [].concat(s.needs || []).join('; ') };
  return {
    v,
    ids: v.totals.scenarios
      .filter(s => /^sexual/.test(s.id))
      .map(s => s.id + ':' + s.status)
      .sort(),
    min: k => one(k) && y(one(k).minimum),
    max: k => one(k) && y(one(k).maximum),
    get: k => needs(one(k)),
    ordinary: y(row(v, 'maximum')),
    rule: v.consequences.find(m => /^sexrepeat/.test(m.rule.id)),
  };
};
test('§ 3124.2(a.1), line 266: no history, one, two, one transaction, two transactions and a late conviction each differ', () => {
  const none = results(266, HISTORY.none);
  assert.deepEqual(none.ids, []);
  assert.equal(none.rule, undefined, 'the rule stays although the person has no earlier conviction');
  const one = results(266, HISTORY.one);
  assert.deepEqual(one.ids, ['sexual-one:fits']);
  /* Corrected by hand on December 27, 2026, for accepted decision A02: the figures are the same, and a maximum that is only the pair of a mandatory minimum now reads “or more”, because it is no limit. */
  assert.deepEqual([one.min('sexual-one'), one.max('sexual-one')], ['25 years', '50 years or more']);
  const together = results(266, some(first, prior('p2', '2014-01-10', '2015-05-01', '2015-08-01', 'A')));
  assert.deepEqual(together.ids, ['sexual-one:fits'], 'two from one transaction');
  const two = results(266, HISTORY.two);
  assert.deepEqual(two.ids, ['sexual-two:fits']);
  assert.match(two.max('sexual-two'), /^Life/);
  const late = results(266, some(prior('p1', '2026-01-10', '2026-05-01', '2026-08-01', 'A')));
  assert.deepEqual(late.ids, [], 'a conviction entered after this offense');
  const unknown = results(266, undefined);
  assert.deepEqual(unknown.ids, ['sexual-one:open', 'sexual-two:open']);
  /* The ordinary maximum of a third-degree felony stays beside them: 7 years, 18 Pa.C.S. § 1103(3). */
  for (const r of [one, two, unknown]) assert.equal(r.ordinary, '7 years');
});
test('two docket numbers never bring life by themselves', () => {
  /* Two offenses in different months, two transactions, but one day of conviction and one day of sentence: the second did not follow the first sentence (the Helsel pattern). */
  const helsel = results(
    266,
    some(
      prior('p1', '2014-01-10', '2015-05-01', '2015-08-01', 'A'),
      prior('p2', '2014-03-10', '2015-05-01', '2015-08-01', 'B'),
    ),
  );
  assert.deepEqual(helsel.ids, ['sexual-one:fits']);
  /* Two entries whose transaction nobody has named stay open. */
  const unnamed = results(
    266,
    some({ ...first, event: '' }, prior('p2', '2016-03-01', '2018-05-01', '2018-08-01', '')),
  );
  assert.deepEqual(unnamed.ids, ['sexual-one:open', 'sexual-two:open']);
  assert.match(unnamed.get('sexual-two').needs, /separate criminal transactions/);
});
test('the dates at the edge stay open, and a missing one is asked for', () => {
  const day = results(266, some(prior('p1', '2014-01-10', OFFENSE, OFFENSE, 'A')));
  assert.deepEqual(day.ids, ['sexual-one:open'], 'convicted on the day of the present offense');
  const between = results(266, some(prior('p1', '2014-01-10', '2026-02-01', '2026-04-01', 'A')));
  assert.deepEqual(between.ids, ['sexual-one:open'], 'convicted before, sentenced after the present offense');
  assert.match(between.get('sexual-one').needs, /sentence did not come before/);
  const noSentence = results(266, some(prior('p1', '2014-01-10', '2015-05-01', '', 'A')));
  assert.match(noSentence.get('sexual-one').needs, /day of sentence/);
  const noOffense = results(266, HISTORY.one, {}, {});
  assert.match(noOffense.get('sexual-one').needs, /date of the present offense/);
  const maybe = results(266, some({ ...first, listed: '' }));
  assert.deepEqual(maybe.ids, ['sexual-one:open']);
  assert.match(maybe.get('sexual-one').needs, /equivalent to a listed one/);
});
test('interference with custody: who the person is to the child decides, and a blank is not a “no”', () => {
  for (const id of [201, 203, 205]) {
    for (const custodian of ['parent', 'other']) {
      const r = results(id, HISTORY.one, { custodian });
      assert.deepEqual(r.ids, [], `line ${id}, ${custodian}`);
      assert.equal(r.rule, undefined);
      assert.ok(
        !r.v.consequences.some(m => /^(reg-|svp-|sexprob)/.test(m.rule.id)),
        `line ${id}, ${custodian}: registration`,
      );
    }
    const none = results(id, HISTORY.one, { custodian: 'none' });
    assert.deepEqual(none.ids, ['sexual-one:fits'], `line ${id}, neither parent nor custodian`);
    assert.equal(none.max('sexual-one'), '50 years or more');
    const unknown = results(id, HISTORY.one);
    assert.deepEqual(unknown.ids, ['sexual-one:open'], `line ${id}, not known`);
    assert.match(unknown.get('sexual-one').needs, /parent, guardian or other lawful custodian/);
  }
});
test('in a mixed case only the listed count carries the minimum, and the other keeps its own maximum', async () => {
  /* Line 202: F-3, 7 years. Line 266: F-3, 7 years, or 25 to 50 with one earlier conviction. Together 50, in sequence 57. */
  const state = caseOf([charge(202), charge(266)], { history: HISTORY.one, dates: { offense: OFFENSE } }),
    v = M.caseView(state),
    s = v.totals.scenarios.find(x => x.id === 'sexual-one');
  assert.deepEqual(
    v.views.map(x => x.info.branches.filter(b => b.family === 'sexual').map(b => b.id)),
    [[], ['sexual-one']],
  );
  assert.deepEqual([flat(s.maximum.together), flat(s.maximum.apart)], ['50 years or more', '57 years or more']);
  assert.deepEqual([flat(row(v, 'maximum').together), flat(row(v, 'maximum').apart)], ['7 years', '14 years']);
  const rule = v.consequences.find(m => m.rule.id === 'sexrepeat');
  assert.deepEqual(rule.ids, [2], 'the rule names the listed count alone');
});
test('notice: after conviction and before sentencing, and a prosecutor who has not given it still can', () => {
  const asked = results(266, HISTORY.one).get('sexual-one').needs,
    no = results(266, { ...HISTORY.one, notice: { sexual: 'no' } }).get('sexual-one').needs,
    yes = results(266, { ...HISTORY.one, notice: { sexual: 'yes' } }).get('sexual-one').needs;
  assert.match(asked, /whether the Commonwealth has given notice/);
  assert.match(no, /can still give, before a plea is entered or, after a verdict, before sentencing/);
  assert.doesNotMatch(yes || '', /notice/);
  const notes = flat(JSON.stringify(results(266, HISTORY.one).v.views[0].min.notes));
  assert.match(notes, /After a verdict it is due before sentencing/);
  assert.match(notes, /With a guilty plea it is due before the plea is entered/);
  assert.match(notes, /Broaden, 980 A\.2d 124/);
  assert.match(notes, /may not be imposed without that notice/);
  assert.match(notes, /Pittman, 528 A\.2d 138/);
  assert.match(notes, /preponderance of the evidence/);
});
test('proof that a conviction exists is kept apart from proof of separate transactions', () => {
  const notes = flat(JSON.stringify(results(266, HISTORY.two).v.views[0].min.notes));
  assert.match(notes, /separate criminal transactions is a different question from whether the convictions exist/);
  assert.match(notes, /Erlinger/);
  assert.match(notes, /Helsel, 53 A\.3d 906/);
  const s = results(266, HISTORY.two).get('sexual-two');
  assert.match(flat(JSON.stringify(s)), /Whether a jury must decide that is not settled/);
  /* An admission is noted, and changes nothing by itself. */
  const admitted = some(
    { ...first, event: '', admitted: 'yes' },
    prior('p2', '2016-03-01', '2018-05-01', '2018-08-01', '', { admitted: 'yes' }),
  );
  assert.deepEqual(results(266, admitted).ids, ['sexual-one:open', 'sexual-two:open']);
});
test('life needs a chance to reform between the offenses: confinement and then release', () => {
  /* Helsel takes the order of events from the § 9714 decisions. Commonwealth v. Fields, 107 A.3d 738 (Pa. 2014), slip op. 10 & n.5: the person serves a term of confinement and is then released. */
  const second = prior('p2', '2016-03-01', '2018-05-01', '2018-08-01', 'B');
  const late = results(266, some({ ...first, released: '2016-04-01' }, second));
  assert.deepEqual(late.ids, ['sexual-one:open', 'sexual-two:open']);
  assert.match(late.get('sexual-two').needs, /came before release/);
  assert.deepEqual(results(266, some({ ...first, released: '' }, second)).ids, ['sexual-one:open', 'sexual-two:open']);
  assert.match(results(266, some({ ...first, released: '' }, second)).get('sexual-two').needs, /day of release/);
  const none = results(266, some({ ...first, confined: 'no', released: '' }, second));
  assert.match(none.get('sexual-two').needs, /no confinement/);
  /* One earlier conviction is enough for 25 years, whatever became of the sentence. */
  assert.deepEqual(results(266, some({ ...first, confined: '', released: '' })).ids, ['sexual-one:fits']);
});
test('an earlier count that merged and carried no sentence of its own stays open', () => {
  /* Raised and left undecided in Commonwealth v. Lowmiller, 2021 PA Super 149. */
  const r = results(266, some({ ...first, how: 'merged', sentenced: '', confined: '', released: '' }));
  assert.deepEqual(r.ids, ['sexual-one:open']);
  assert.match(r.get('sexual-one').needs, /merged with another count/);
});
test('a ruling by the court settles it, in either direction', () => {
  const out = results(266, { ...HISTORY.two, ruling: { sexual: 'none' } });
  assert.deepEqual(out.ids, []);
  assert.ok(out.v.views[0].leftOut.some(x => x.rule.id === 'sexrepeat' && /court ruled out/.test(x.why)));
  assert.deepEqual(results(266, { ...HISTORY.one, ruling: { sexual: 'one' } }).ids, ['sexual-one:found']);
});
test('an attempt takes the tier of the completed offense, from the day the list named it', () => {
  /* § 3011(b) attempts were on the list before Act 16 of 2024; attempts on § 3011(a), § 3012 and § 3013 joined on May 8, 2024. */
  const tierOf = (id, offenseDate) => M.charge(charge(id, { inchoate: true, offenseDate }), '1').info.raw.tier;
  for (const id of [213, 215, 2687])
    for (const d of ['', '2024-03-01', '2026-03-01'])
      assert.deepEqual([tierOf(id, d).answer, tierOf(id, d).tier], ['yes', 2], `line ${id}, ${d || 'no date'}`);
  for (const id of [212, 236]) {
    assert.equal(tierOf(id, '').answer, 'need', 'line ' + id);
    assert.equal(tierOf(id, '2024-05-07').answer, 'need', 'line ' + id);
    assert.deepEqual([tierOf(id, '2024-05-08').answer, tierOf(id, '2024-05-08').tier], ['yes', 1], 'line ' + id);
  }
  /* Line 212 is for offenses through February 11, 2024. For these days the list has line 2688 in its place (Act 39 of 2023). */
  const speaks = (id, d) => results(id, undefined, { inchoate: true }, { offense: d }).rule?.rule.id;
  assert.deepEqual(
    [speaks(2688, '2024-05-08'), speaks(2688, '2024-05-07'), speaks(213, '')],
    ['sexrepeat', 'sexrepeat-conditional', 'sexrepeat'],
  );
});
test('§ 3012 counts only as sexual servitude, and § 3124.3 only from June 30, 2025', () => {
  assert.deepEqual(results(218, HISTORY.one, { servitude: 'labor' }).ids, []);
  assert.deepEqual(results(218, HISTORY.one, { servitude: 'sexual' }).ids, ['sexual-one:fits']);
  assert.deepEqual(results(218, HISTORY.one).ids, ['sexual-one:open']);
  assert.deepEqual(results(2333, HISTORY.one, {}, { offense: '2025-06-29' }).ids, ['sexual-one:open']);
  assert.deepEqual(results(2333, HISTORY.one, {}, { offense: '2025-06-30' }).ids, ['sexual-one:fits']);
});
test('the two-conviction rule for Tier III waits for the same answer, except where the crime aimed at can decide it', () => {
  /* 42 Pa.C.S. § 9799.14(d)(16), (17). Line 85 is no listed offense; line 286, § 3126(a)(1), is Tier I; line 2 is § 903, which names no crime. */
  const ids = (id, history) => results(id, history).v.consequences.map(m => m.rule.id);
  /* (d)(17) pairs a present offense with a conviction under the older law, § 9799.55, whose list is not the list of § 9799.14. So sexprob-prior waits for both answers. */
  const TWO = ['sexprob-prior', 'reg-prior-lifetime'],
    BOTH = { ...HISTORY.none, older: 'none' };
  assert.ok(ids(286, HISTORY.none).includes('sexprob-prior'), 'an older registration conviction was not asked about');
  assert.ok(ids(286, HISTORY.none).includes('reg-prior-older'));
  assert.ok(!ids(286, BOTH).includes('reg-prior-older'));
  for (const r of TWO) {
    assert.ok(ids(286, undefined).includes(r), r + ' is gone although nobody answered');
    assert.ok(!ids(286, BOTH).includes(r), r + ' stays after “no earlier conviction”');
    assert.ok(ids(286, HISTORY.one).includes(r), r + ' is gone although there is an earlier conviction');
    assert.ok(ids(2, HISTORY.none).includes(r), r + ' is gone although the crime aimed at is not known');
    assert.ok(!ids(85, undefined).includes(r));
  }
  const left = results(286, BOTH).v.leftOut.find(x => /consecutive probation if Tier III/.test(x.title));
  assert.match(left.why, /no earlier conviction for an offense listed in § 9799\.14/);
  assert.match(left.why, /older registration law/);
});
test('the calculator’s own questions about earlier convictions cannot bring the old warning back', async () => {
  /* penalties.js still reads sexualPriors and violentPriors. The app never hands them over, whatever a saved case holds. */
  for (const id of [202, 204, 271])
    for (const n of ['1', '2']) {
      const said = await everywhere(
        caseOf([charge(id, { sexualPriors: n, violentPriors: n })], { dates: { offense: OFFENSE } }),
      );
      nowhere(said, REPEAT, `line ${id} with a stray answer`);
    }
});
