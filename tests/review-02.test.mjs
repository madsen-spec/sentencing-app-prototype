/* Item 2 [P02, E01, E02, E10, D05, B05]. One conditional sentencing result drives the minimum, the maximum, the range and the totals.
   42 Pa.C.S. § 9714(a)(1), (a)(2), (a.1): 10 years with one earlier conviction for a crime of violence, 25 years with two or more from separate criminal transactions, and a maximum of twice the minimum.
   42 Pa.C.S. § 9718(a)(1), (a)(2), (c), (c.1): 2 years when the victim is under 16, 5 years when under 13, with notice before conviction and proof at trial beyond a reasonable doubt.
   42 Pa.C.S. § 9717(a): a person under 60 and a victim over 60 who is not a police officer.
   The figures below were added by hand: 20 + 5 + 7 = 32 years; 50 + 5 + 7 = 62 years; 48 + 4 + 1 = 53 and 60 + 7 + 4 = 71 months. */
import { test, assert, M, byCite, charge, caseOf, everywhere, nowhere, row, pages, flat, done } from './review/kit.mjs';
test.after(done);
const AGG = 98, // § 2702(a)(1), caused serious bodily injury, F-1, OGS 18
  DUI = 2034, // 75 Pa.C.S. § 3802(c), second offense, M-1, OGS 9
  RETAIL = 595; // § 3929(a)(1), over $1,000, F-3, OGS 7
const sample = (o = {}, facts = {}) => caseOf([charge(AGG, facts), charge(DUI), charge(RETAIL)], o);
const prior = (id, convicted, event, more = {}) => ({
  id,
  kind: 'violent',
  how: 'conviction',
  listed: 'yes',
  convicted,
  sentenced: convicted.replace(/-01$/, '-28'),
  confined: 'yes',
  released: +convicted.slice(0, 4) + 2 + '-06-01',
  event,
  ...more,
});
const some = (...list) => ({ violent: 'some', list }),
  dates = { offense: '2026-03-01' };
const TWO = some(
  prior('p1', '2008-04-01', 'A', { offense: '2007-06-01' }),
  prior('p2', '2016-04-01', 'B', { offense: '2015-06-01', strike: 'yes' }),
);
/* “10 years plus 90 days” is how the app prints ten years and ninety days. */
const both = r => [r.both || r.together, r.both || r.apart].map(t => flat(t).replace(' plus ', ' '));

test('the arithmetic of the three-count sample at a score of 1, held fixed', () => {
  const v = M.caseView(sample({ history: { violent: 'none' }, dates }));
  assert.deepEqual(
    both(row(v, 'range')).map(t => t.replace(/ \(.*/, '')),
    ['48 to 60 months', '53 to 71 months'],
  );
  assert.deepEqual(both(row(v, 'maximum')), ['20 years', '32 years']);
  assert.match(both(row(v, 'minimum'))[0], /^90 days/);
});
test('an unknown history never leaves one final ceiling, and no 25-year floor stands beside a 20-year cap', async () => {
  const said = await everywhere(sample({ dates }));
  for (const [where, words] of Object.entries(said)) {
    if (['detail', 'rules'].includes(where)) continue;
    assert.match(words, /50 years/, `${where} does not say 50 years`);
    assert.match(words, /62 years/, `${where} does not say 62 years`);
    assert.match(words, /ordinar/i, `${where} does not call the 20 and 32 years ordinary`);
  }
  assert.match(said.detail, /50 years/, 'the charge itself does not say 50 years');
});
test('one earlier conviction: 10 years, and a maximum of 20', () => {
  const v = M.caseView(sample({ history: some(prior('p1', '2008-04-01', 'A')), dates })),
    s = v.totals.scenarios.find(x => x.id === 'violent-one');
  assert.deepEqual(both(s.minimum), ['10 years', '10 years 90 days']);
  assert.deepEqual(both(s.maximum), ['20 years', '32 years']);
  assert.ok(
    !v.totals.scenarios.some(x => x.id === 'violent-two' && x.status !== 'out'),
    'two earlier convictions still open',
  );
});
test('two from separate transactions: 25 years, a maximum of 50, 62 in sequence, and life only as a separate decision', async () => {
  const v = M.caseView(sample({ history: TWO, dates })),
    s = v.totals.scenarios.find(x => x.id === 'violent-two');
  assert.deepEqual(both(s.minimum), ['25 years', '25 years 90 days']);
  /* Corrected by hand on December 27, 2026, for accepted decision A02: the figures are the same, and a maximum that is only the pair of a mandatory minimum now reads “or more”, because it is no limit. */
  assert.deepEqual(both(s.maximum), ['50 years or more', '62 years or more']);
  assert.match(flat(s.also.text), /life .*without parole/i);
  assert.match(flat(s.also.text), /public safety/i);
  const said = await everywhere(sample({ history: TWO, dates }));
  for (const w of ['totals', 'plea', 'short', 'full', 'client']) assert.match(said[w], /62 years/, w);
});
test('two from one transaction count as one', () => {
  const v = M.caseView(
    sample({ history: some(prior('p1', '2008-04-01', 'A'), prior('p2', '2008-04-01', 'A')), dates }),
  );
  assert.ok(!v.totals.scenarios.some(x => x.id === 'violent-two' && x.status !== 'out'));
});
/* The order of events. Commonwealth v. Shiffler, 879 A.2d 185, 194–95 (Pa. 2005): a strike is a conviction with its sentence, and the next offense has to follow both. */
const ids = (history, o = dates) =>
  M.caseView(sample({ history, dates: o }))
    .totals.scenarios.filter(x => /^violent/.test(x.id))
    .map(x => x.id + ':' + x.status);
test('two separate earlier crimes that were sentenced together are one strike', () => {
  const together = some(
    prior('p1', '2016-04-01', 'A', { offense: '2014-01-10', sentenced: '2016-06-01' }),
    prior('p2', '2016-04-01', 'B', { offense: '2015-03-10', sentenced: '2016-06-01' }),
  );
  assert.deepEqual(ids(together), ['violent-one:fits']);
});
test('25 years needs a chance to reform before each new offense, and a second strike that was sentenced as one', () => {
  /* Commonwealth v. McClintic, 909 A.2d 1241, 1250–52 (Pa. 2006): sentencing and an opportunity for reform come between the strikes. Commonwealth v. Fields, 107 A.3d 738 (Pa. 2014), slip op. 10 & n.5: confinement and then release.
     Commonwealth v. Armstrong, 74 A.3d 228 (Pa. Super. 2013), aff'd on its reasoning (Pa. Dec. 30, 2014), asks for an earlier sentence as a second-strike offender. § 9714(a)(2) itself does not say so. */
  const A = (more = {}) => prior('p1', '2011-04-01', 'A', { offense: '2010-06-01', released: '2013-01-15', ...more }),
    B = (more = {}) => prior('p2', '2016-04-01', 'B', { offense: '2015-06-01', strike: 'yes', ...more }),
    two = (...l) => {
      const s = M.caseView(sample({ history: some(...l), dates })).totals.scenarios.find(x => x.id === 'violent-two');
      return s && [s.status, s.needs.join('; ')];
    };
  assert.deepEqual(ids(some(A(), B())), ['violent-two:fits']);
  for (const [a, b, why] of [
    [A({ released: '2016-01-01' }), B(), /came before release/],
    [A({ released: '' }), B(), /day of release/],
    [A({ confined: '' }), B(), /whether the person was confined/],
    [A({ confined: 'no', released: '' }), B(), /no confinement/],
    [A(), B({ released: '2026-05-01' }), /came before release/],
    [A(), B({ strike: 'no' }), /not sentenced under § 9714\(a\)\(1\)/],
    [A(), B({ strike: '' }), /whether the second earlier conviction was sentenced under § 9714\(a\)\(1\)/],
  ]) {
    const [status, needs] = two(a, b);
    assert.equal(status, 'open', String(why));
    assert.match(needs, why);
    assert.ok(
      ids(some(a, b)).some(x => /^violent-one/.test(x)),
      'the 10-year result stays beside it: ' + why,
    );
  }
});
test('10 years: a new offense before release from the earlier sentence stays open; no confinement does not matter', () => {
  assert.deepEqual(ids(some(prior('p1', '2016-04-01', 'A', { released: '2026-03-02' }))), ['violent-one:open']);
  assert.deepEqual(ids(some(prior('p1', '2016-04-01', 'A', { released: '2026-02-28' }))), ['violent-one:fits']);
  assert.deepEqual(ids(some(prior('p1', '2016-04-01', 'A', { confined: 'no', released: '' }))), ['violent-one:fits']);
  assert.deepEqual(ids(some(prior('p1', '2016-04-01', 'A', { confined: '', released: '' }))), ['violent-one:open']);
});
test('a second crime between the first conviction and the first sentence stays open', () => {
  const between = some(
    prior('p1', '2015-02-01', 'A', { offense: '2014-01-10', sentenced: '2015-06-01' }),
    prior('p2', '2016-04-01', 'B', { offense: '2015-04-10', sentenced: '2016-06-01' }),
  );
  assert.deepEqual(ids(between), ['violent-one:open', 'violent-two:open']);
});
test('the present crime between an earlier conviction and its sentence stays open', () => {
  assert.deepEqual(ids(some(prior('p1', '2026-02-01', 'A', { offense: '2025-01-10', sentenced: '2026-04-01' }))), [
    'violent-one:open',
  ]);
});
test('a juvenile adjudication and a vacated conviction are no strikes, and an unknown outcome is asked for', () => {
  /* Commonwealth v. Thomas, 743 A.2d 460 (Pa. Super. 1999); 42 Pa.C.S. § 9714(d). */
  for (const how of ['juvenile', 'vacated'])
    assert.deepEqual(ids(some(prior('p1', '2016-04-01', 'A', { how }))), [], how);
  const v = M.caseView(sample({ history: some(prior('p1', '2016-04-01', 'A', { how: '' })), dates })),
    s = v.totals.scenarios.find(x => x.id === 'violent-one');
  assert.equal(s.status, 'open');
  assert.match(s.needs.join('; '), /adult conviction that still stands/);
});
test('a crime with a 40-year maximum of its own keeps it, and the open question is printed', () => {
  /* 18 Pa.C.S. § 1102(d): 40 years for murder of the third degree. § 9714(a.1) sets twice the 10-year minimum, 20 years. § 9714(e) allows more. No decision settles which controls. */
  const v = M.caseView(caseOf([charge(byCite('2502(c)'))], { history: some(prior('p1', '2008-04-01', 'A')), dates })),
    s = v.totals.scenarios.find(x => x.id === 'violent-one');
  assert.deepEqual(both(s.maximum), ['40 years', '40 years']);
  assert.deepEqual(both(s.minimum), ['10 years', '10 years']);
  assert.match(
    flat(JSON.stringify(v.views[0].min.notes)),
    /up to 40 years\. Section 9714\(a\.1\) sets 20 years with the 10-year minimum, but § 9714\(e\) allows a greater sentence\. No decision was found on which controls/,
  );
});
test('two crimes of violence in one episode after two strikes bring one 25-year term, not two', () => {
  /* Commonwealth v. McClintic, 909 A.2d 1241, 1250–51 (Pa. 2006). By hand: 50 and the other count's own 20 are 70 years. From separate episodes, 50 and 50 are 100. */
  const two = event => {
    const v = M.caseView(
      caseOf(
        event.map(e => charge(AGG, { event: e })),
        { history: TWO, dates },
      ),
    );
    return v.totals.scenarios.find(x => x.id === 'violent-two');
  };
  const same = two(['A', 'A']);
  assert.deepEqual(both(same.maximum), ['50 years or more', '70 years or more']);
  /* The minimum of the count without the term is open, § 9714(a)(2), so 25 one after another is a figure “or more”. */
  assert.deepEqual(both(same.minimum), ['25 years', '25 years or more']);
  assert.match(same.maximum.once, /One criminal episode brings only one such term/);
  assert.doesNotMatch(same.maximum.once, /separate episodes/);
  const unknown = two(['', '']);
  assert.deepEqual(both(unknown.maximum), ['50 years or more', '70 years or more']);
  assert.match(unknown.maximum.once, /If the charges came from separate episodes, each can carry its own: 100 years/);
  assert.match(unknown.minimum.once, /each can carry its own: 50 years/);
  const apart = two(['A', 'B']);
  assert.deepEqual(both(apart.maximum), ['50 years or more', '100 years or more']);
  assert.deepEqual(both(apart.minimum), ['25 years', '50 years']);
  assert.equal(apart.maximum.once, '');
});
test('one earlier strike reaches each crime of violence in the case', () => {
  /* Commonwealth v. Fields, 107 A.3d 738 (Pa. 2014). By hand: 10 and 10 in sequence are 20, and 20 and 20 are 40. */
  const v = M.caseView(caseOf([charge(AGG), charge(AGG)], { history: some(prior('p1', '2008-04-01', 'A')), dates })),
    s = v.totals.scenarios.find(x => x.id === 'violent-one');
  assert.deepEqual(both(s.minimum), ['10 years', '20 years']);
  assert.deepEqual(both(s.maximum), ['20 years', '40 years']);
});
test('a strike that fits beside a score of 0 to 2 asks for the score to be checked', () => {
  const at = (prs, history) =>
    flat(JSON.stringify(M.scoreNote(M.caseView(sample({ prs, history, dates })).views[0]) || ''));
  const one = some(prior('p1', '2008-04-01', 'A'));
  for (const prs of ['0', '1', '2']) assert.match(at(prs, one), /Check this score/, prs);
  for (const prs of ['3', '4']) assert.doesNotMatch(at(prs, one), /Check this score/, prs);
  assert.doesNotMatch(at('1', { violent: 'none' }), /Check this score/);
});
test('the prior record score alone settles nothing under § 9714', () => {
  const at = prs =>
    M.caseView(sample({ prs, dates }))
      .totals.scenarios.filter(x => /^violent/.test(x.id))
      .map(x => [x.id, x.status]);
  assert.deepEqual(at('0'), at('4'));
  assert.ok(at('0').some(([id, s]) => id === 'violent-two' && s === 'open'));
});
for (const [age, want, never] of [
  [12, /5 years/, /2 years if the victim|7 years/],
  [13, /2 years/, /5 years if/],
  [15, /2 years/, /5 years if/],
  [16, null, /victim was (?:under|13)/],
])
  test(`victim aged ${age}: the § 9718 minimum on the covered count`, async () => {
    const v = M.caseView(
        sample({ history: { violent: 'none' }, dates }, { victimAge: String(age), defendantAge: '30' }),
      ),
      said = flat(JSON.stringify(v.views[0].min));
    if (want) {
      assert.match(said, want);
      assert.match(said, /before conviction/);
      assert.match(said, /beyond a reasonable doubt/);
      const s = v.totals.scenarios.find(x => /^child/.test(x.id));
      assert.equal(both(s.minimum)[0], age < 13 ? '5 years' : '2 years');
    } else assert.ok(!v.totals.scenarios.some(x => /^child/.test(x.id)));
    assert.ok(!never.test(said), said.slice(0, 400));
  });
test('victim of unknown age: both terms are shown as alternatives, never 7 by addition', async () => {
  const v = M.caseView(sample({ history: { violent: 'none' }, dates })),
    ids = v.totals.scenarios.filter(x => /^child/.test(x.id));
  assert.deepEqual(ids.map(x => both(x.minimum)[0]).sort(), ['2 years', '5 years']);
  nowhere(
    await everywhere(sample({ history: { violent: 'none' }, dates })),
    /(?<![\d-])7 years(?! ?(?:maximum|if))[^.|]{0,40}victim/i,
    'added floors',
  );
});
const elder = (victimAge, defendantAge, victimOfficer) => {
  const v = M.caseView(sample({ history: { violent: 'none' }, dates }, { victimAge, defendantAge, victimOfficer }));
  return v.totals.scenarios.find(x => x.id === 'elder') || null;
};
test('§ 9717 is its own question: a person under 60, a victim over 60, no police officer', () => {
  assert.equal(both(elder('61', '59', 'no').minimum)[0], '2 years');
  assert.equal(elder('61', '60', 'no'), null, 'a person of 60 is not under 60');
  assert.equal(elder('59', '30', 'no'), null);
  assert.equal(elder('61', '30', 'yes'), null, 'the victim is a police officer');
  const exact = elder('60', '30', 'no');
  assert.ok(exact && exact.status === 'open' && /60/.test(exact.needs), 'a victim of exactly 60 is left open');
});
test('§ 9717 names § 2702(a)(1) and (a)(4), and no other paragraph of that section', () => {
  const says = cite => {
    const v = M.charge(charge(byCite(cite)), '1');
    return /9717/.test(
      JSON.stringify([v.min, v.info.branches, v.info.raw.sources, v.info.raw.mandatory, M.notesFor(v)]),
    );
  };
  for (const k of ['2702(a)(1)', '2702(a)(4)']) assert.ok(says(k), k);
  for (const k of ['2702(a)(2)', '2702(a)(3)', '2702(a)(5)', '2702(a)(6)', '2702(a)(7)', '2702(a)(8)', '2702(a)(9)'])
    assert.ok(!says(k), k);
});
test('where two mandatory minimums reach one count the greater one controls, and nothing is added', () => {
  /* 42 Pa.C.S. § 9716. One strike, 10 years, and a victim of 12, 5 years. */
  const v = M.caseView(
    caseOf([charge(AGG, { victimAge: '12', defendantAge: '30' })], {
      history: some(prior('p1', '2008-04-01', 'A')),
      dates,
    }),
  );
  /* Both together and each alone (review-27.test.mjs): together they bring the greater one, not 15 years. */
  assert.deepEqual(
    v.totals.scenarios.map(s => [s.id, both(s.minimum)[0]]),
    [
      ['together', '10 years'],
      ['violent-one', '10 years'],
      ['child-13', '5 years'],
    ],
  );
  assert.deepEqual(
    row(v, 'minimum').alts.map(a => both(a)[0]),
    ['10 years', '5 years'],
  );
  assert.match(flat(JSON.stringify(v.views[0].min.notes)), /the greater one controls\. They are not added together/);
});
test('on paper the alternative stands on the same page as the ordinary total', async () => {
  for (const kind of ['short', 'full', 'client']) {
    const p = await pages(kind, sample({ dates })),
      at = p.findIndex(t => /32 years/.test(t));
    assert.ok(at >= 0, kind + ' has no total');
    /* Corrected by hand on December 27, 2026. The client’s first page had 50 and 62 years in the row of the maximum, where they read as a limit. Accepted decision A02 says instead that 25 to 50 years illustrates one term and that a longer one may be possible, on the same page. */
    if (kind === 'client') {
      assert.match(p[at], /25 to 50 years illustrates one term\. A longer sentence may be possible\./);
      assert.doesNotMatch(p[at], /62 years/);
    } else assert.match(p[at], /62 years/, `${kind}: page ${at + 1} gives 32 years alone`);
  }
});
