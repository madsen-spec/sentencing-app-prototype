/* Item 15 [A08, K4.2]. Drug diversion and federal benefits. Every expected value was worked out by hand from the authority named with it.
   Probation without verdict, 35 P.S. § 780-117: a guilty or no contest plea to a nonviolent offense under the Drug Act, dependency proved by the testimony of a trained physician or psychologist, and none of the
     six bars in (1). Bar (vi) reaches a person who “is charged with violating clause (14), (30) or (37).” The probation cannot be longer than the maximum for the offense. It is available once, (3).
   Maximums: clause (16) one year, or three after a final prior, § 780-113(b); clause (31) 30 days, (g); clause (32) one year, (i); GHB 15 years, (n); clause (36) 15 years, (l).
   Federal benefits, 21 U.S.C. § 862: (a) distribution, up to 5 years, up to 10, then permanent. (b) possession, up to 1 year, treatment, community service or a combination, then up to 5 years. (c) suspension,
     (d) what a federal benefit is, (e) cooperation. An actual or attempted transfer is delivery, § 802(8), and administering or dispensing is not distribution, § 802(11).
   Persuasive only: Williams, 541 F.3d 1087 (11th Cir. 2008); Jacobs, 579 F.3d 1198 (10th Cir. 2009); Silva-De Hoyos, 702 F.3d 843 (5th Cir. 2012); Gardner, 32 F.4th 504 (6th Cir. 2022). */
import { test, assert, M, list, server, charge, caseOf, everywhere, nowhere, flat, done } from './review/kit.mjs';
test.after(done);
const Verdict = await server.ssrLoadModule('/src/engine/diversion.mjs').catch(() => ({})),
  Asks = await server.ssrLoadModule('/src/app/questions.js'),
  line = id => list.find(e => e.id === id);
const PWID = 1542,
  POSSESSION = 1503,
  PARAPHERNALIA = 2657;
const view = (charges, o = {}) => M.caseView(caseOf(charges, o)),
  rule = (v, id) => v.consequences.find(m => m.rule.id === id),
  has = (v, id) => !!rule(v, id),
  words = m =>
    m &&
    flat(
      [
        m.rule.title,
        m.rule.text,
        M.needsOf(m),
        ...(M.needsOf(m) ? m.rule.bars.flat() : []),
        m.rule.duration,
        m.rule.relief,
        m.inchoate && m.rule.inchoateNote,
      ]
        .filter(Boolean)
        .join(' '),
    ),
  out = v => flat(v.leftOut.map(x => `${x.title}. ${x.why} ${x.cite}`).join(' | '));
/* Every answer that keeps the route open. */
const CLEAN = {
  pwv: 'yes',
  pwvPlea: 'plea',
  pwvProof: 'testimony',
  pwvConviction: 'none',
  pwvArd: 'none',
  pwvEpisodes: 'one',
  pwvJuvenile: 'none',
  pwvUsed: 'no',
  pwvPending: 'none',
};
const route = (facts, id = POSSESSION, o = {}) => rule(view([charge(id, facts)], { prs: '0', ...o }), 'pwv-route');
/* Words that would promise the program. The review conference of 42 Pa.C.S. § 9774.1 is about probation already imposed. */
const PROMISE =
  /\b(?:is|are) eligible\b(?! for a review conference)|qualif(?:y|ies) for probation without|will be dismissed|safe plea/i;

test('the lines used here are the ones the tests name', () => {
  for (const [id, re] of [
    [PWID, /§ 780-113\(a\)\(30\) F/],
    [1557, /§ 780-113\(a\)\(30\) F/],
    [1377, /§ 780-113\(a\)\(14\) F/],
    [1727, /§ 780-113\(a\)\(37\) M/],
    [POSSESSION, /§ 780-113\(a\)\(16\) M/],
    [1504, /§ 780-113\(a\)\(16\) M/],
    [1505, /§ 780-113\(a\)\(16\) F/],
    [1716, /§ 780-113\(a\)\(31\)\(i\) M/],
    [1717, /§ 780-113\(a\)\(31\)\(ii\) M/],
    [1718, /§ 780-113\(a\)\(31\)\(iii\) M/],
    [PARAPHERNALIA, /§ 780-113\(a\)\(32\) M/],
    [1726, /§ 780-113\(a\)\(36\) F/],
  ])
    assert.match(line(id).cite + ' ' + line(id).cls, re);
  assert.match(line(1504).desc, /2nd/);
  assert.match(line(1505).desc, /GHB/);
  assert.match(line(1540).desc, /Distribution to minors/);
});

/* ---- probation without verdict ---- */
test('no probation without verdict is offered on a PWID charge, on any surface', async () => {
  for (const id of [PWID, 1557, 1377, 1727, 1540, 1544]) {
    const v = view([charge(id)]),
      m = rule(v, 'pwv-charge');
    assert.ok(m, `line ${id} says that the route is closed`);
    assert.equal(m.status, 'yes');
    assert.match(words(m), /No probation without verdict/);
    assert.match(words(m), /clause \(14\), \(30\) or \(37\)/);
    /* § 780-117(1)(vi) is about the person: a plea to something else does not help while the charge is open. */
    assert.match(words(m), /plea to simple possession does not open/);
    /* § 780-118 is another route, before trial, with the prosecutor’s agreement. Its bars do not name clause (30). */
    assert.match(words(m), /780-118/);
    assert.ok(!has(v, 'pwv-route'), `line ${id} does not offer the route`);
  }
  const said = await everywhere(caseOf([charge(PWID)]));
  for (const k of ['short', 'full']) assert.match(said[k], /No probation without verdict/, `the ${k} report says so`);
  nowhere(said, /Probation without verdict (?:may|is possible|possible)/, 'the route is not offered');
  nowhere(said, PROMISE, 'nothing is promised');
  assert.doesNotMatch(said.client, /without verdict/i, 'the client is not told of a route that is closed');
});
test('clauses (16), (31), (32) and (36) are not on that list', () => {
  for (const id of [POSSESSION, 1716, 1717, 1718, PARAPHERNALIA, 1726]) {
    const v = view([charge(id)]);
    assert.ok(!has(v, 'pwv-charge'), `line ${id}`);
    assert.equal(rule(v, 'pwv-route').status, 'depends', `line ${id}`);
  }
  /* A charge outside the Drug Act has neither answer. */
  for (const id of [428, 85])
    assert.ok(
      !/pwv/.test(
        view([charge(id)])
          .consequences.map(m => m.rule.id)
          .join(' '),
      ),
    );
});
test('an attempt or a conspiracy to deliver is an open point, not a sure bar', () => {
  const m = rule(view([charge(PWID, { inchoate: true })]), 'pwv-charge');
  assert.equal(m.status, 'depends');
  assert.match(words(m), /Crimes Code/);
});
test('a pending PWID charge closes the route for the possession count beside it', () => {
  const v = view([charge(PWID), charge(POSSESSION, CLEAN)]),
    two = v.live[1].uid;
  assert.ok(!has(v, 'pwv-route'), 'even with every other answer in favor');
  const m = rule(v, 'pwv-beside');
  assert.equal(m.status, 'yes');
  assert.deepEqual(m.ids, [2], two);
  assert.match(words(m), /While (?:it|that charge) is (?:open|pending)/);
});
test('a plea to possession instead: whether the route opens once the PWID charge is gone stays a question', async () => {
  const state = caseOf([charge(PWID)], { offer: [charge(POSSESSION, CLEAN, { uid: 'o1' })], side: 'offer', prs: '0' }),
    v = M.caseView(state, 'offer'),
    m = rule(v, 'pwv-route');
  assert.equal(m.status, 'depends');
  /* Berryman, 437 Pa. Super. 258 (1994) (en banc), read the former words “was charged.” No decision on “is charged” was found. */
  assert.match(words(m), /withdrawn, dismissed or amended/);
  assert.match(words(m), /not settled/);
  assert.doesNotMatch(m.rule.title, /may be considered/, 'with that question open the screen is not passed');
  /* Saying that no such charge was filed does not remove the one that is in the case. */
  assert.match(words(m), /as filed/);
  /* The comparison does not present the bar as lifted. */
  const said = await everywhere(state);
  nowhere(said, PROMISE, 'nothing is promised');
  const c = M.compareView(state);
  assert.ok(!JSON.stringify(c.moved).match(/No probation without verdict[^"]*ends/));
});

const CLOSES = [
  ['pwvPlea', 'trial', /trial/i, 'the first sentence of § 780-117 asks for a plea; Severns, 444 Pa. Super. 47 (1995)'],
  ['pwvProof', 'none', /testimony/i, 'dependency has to be proved'],
  ['pwvConviction', 'drug', /drug/i, '(1)(i)'],
  ['pwvConviction', 'crime', /misdemeanor or felony/i, '(1)(ii)'],
  ['pwvArd', 'yes', /ARD/, '(1)(iii)'],
  ['pwvEpisodes', 'several', /separate/i, '(1)(iv)'],
  ['pwvJuvenile', 'listed', /juvenile|delinquent/i, '(1)(v)'],
  ['pwvPending', 'open', /clause \(14\), \(30\) or \(37\)/, '(1)(vi)'],
  ['pwvUsed', 'yes', /once/i, '(3)'],
];
test('each disqualifier closes the route by itself and names its reason', () => {
  for (const [k, x, re, why] of CLOSES) {
    const m = route({ ...CLEAN, [k]: x });
    assert.equal(m.status, 'yes', `${k} ${x}: the bar applies, ${why}`);
    assert.match(m.rule.title, /^No probation without verdict/, `${k} ${x}`);
    assert.match(words(m), re, `${k} ${x}: ${why}`);
    assert.doesNotMatch(words(m), /may be considered/, `${k} ${x}`);
  }
});
test('what the statute does not name does not close it', () => {
  /* A summary conviction is not in (1)(ii). Juvenile history other than clause (30) or (37) conduct is not in (1)(v). */
  for (const f of [{ pwvConviction: 'summary' }, { pwvJuvenile: 'other' }]) {
    const m = route({ ...CLEAN, ...f });
    assert.equal(m.status, 'depends');
    assert.match(m.rule.title, /may be considered/);
  }
});
test('points for the attorney stay open, with their reason', () => {
  for (const [k, x, re] of [
    ['pwvProof', 'report', /asks for testimony/],
    ['pwvConviction', 'federal', /federal/],
    ['pwvArd', 'unclear', /expunged|another state/],
    ['pwvJuvenile', 'unclear', /dangerous juvenile offender|expunged/],
    ['pwvPending', 'gone', /not settled/],
  ]) {
    const m = route({ ...CLEAN, [k]: x });
    assert.equal(m.status, 'depends', `${k} ${x}`);
    assert.doesNotMatch(m.rule.title, /may be considered|^No /, `${k} ${x} is neither a pass nor a bar`);
    assert.match(words(m), re, `${k} ${x}`);
  }
  /* Cappellini, 456 Pa. Super. 498, 503–06 (1997), shows the disposition used for solicitation and attempt without deciding that it may be. */
  const tried = route({ ...CLEAN, inchoate: true });
  assert.equal(tried.status, 'depends');
  assert.match(words(tried), /attempt, solicitation or conspiracy/i);
  assert.doesNotMatch(tried.rule.title, /may be considered/);
});
test('a blank answer is never a pass and never a bar', () => {
  /* Nothing answered: every condition is listed. */
  const bare = route({});
  assert.equal(bare.status, 'depends');
  assert.match(words(bare), /nonviolent/);
  for (const re of [
    /guilty or no contest/,
    /testimony of a physician or psychologist/,
    /drug conviction/,
    /misdemeanor or felony conviction/,
    /ARD/,
    /separate/,
    /clause \(30\) or \(37\)/,
    /clause \(14\), \(30\) or \(37\)/,
    /once|earlier probation without verdict/,
  ])
    assert.match(words(bare), re, String(re));
  assert.doesNotMatch(bare.rule.title, /may be considered|^No /);
  /* One blank among good answers keeps its own condition on the list, and only that one. */
  for (const k of Object.keys(CLEAN).filter(x => x !== 'pwv')) {
    const m = route({ ...CLEAN, [k]: '' });
    assert.equal(m.status, 'depends', k);
    assert.equal(m.rule.bars.length, 1, `${k}: one condition is left`);
    assert.doesNotMatch(m.rule.title, /may be considered|^No /, k);
  }
});
test('with every answer in favor the court still decides', async () => {
  const m = route(CLEAN);
  assert.equal(m.status, 'depends', 'never “Applies”');
  assert.match(m.rule.title, /may be considered/);
  assert.match(M.needsOf(m), /court agrees/);
  assert.match(words(m), /may refuse/);
  assert.equal(m.rule.bars.length, 0);
  const said = await everywhere(caseOf([charge(POSSESSION, CLEAN)], { prs: '0' }));
  nowhere(said, PROMISE, 'nothing is promised');
  assert.match(said.full, /may refuse/);
});
test('the probation is no longer than the maximum for this offense', () => {
  for (const [id, time] of [
    [POSSESSION, '1 year'],
    [1716, '30 days'],
    [PARAPHERNALIA, '1 year'],
    [1505, '15 years'],
    [1726, '15 years'],
  ])
    assert.match(
      route({}, id).rule.duration,
      new RegExp(`maximum for (?:this|the) offense, ${time} here`),
      `line ${id}`,
    );
  /* The three-year line needs a final prior conviction under the act, and that conviction closes the route under (1)(i). */
  const later = route({}, 1504);
  assert.equal(later.status, 'yes');
  assert.match(later.rule.title, /^No probation without verdict/);
});
test('an earlier score points to an earlier record, but proves nothing', () => {
  const m = route({}, POSSESSION, { prs: '2' });
  assert.equal(m.status, 'depends');
  assert.match(words(m), /score of 2/);
  assert.doesNotMatch(words(route({}, POSSESSION, { prs: '0' })), /score of/);
  assert.doesNotMatch(words(route({}, POSSESSION, { prs: null })), /score of/);
});
test('after the program: discharge, violation and expungement, and what federal immigration law does with it', async () => {
  const w = words(route({}));
  /* § 780-117(3), (2). */
  assert.match(w, /discharge and dismissal/);
  assert.match(w, /not a conviction under state law/);
  assert.match(w, /After a violation the court may enter judgment and sentence, or continue the probation/);
  /* 8 U.S.C. § 1101(a)(48)(A); Acosta v. Ashcroft, 341 F.3d 218 (3d Cir. 2003). A sentence of its own. */
  assert.match(w, /immigration law still treats (?:it|the plea and the probation) as a conviction/);
  /* 8 U.S.C. § 1227(a)(2)(B)(ii) needs no conviction, so the testimony itself matters. */
  assert.match(w, /before any plea, admission or testimony about drug dependency/);
  /* § 780-119(a), (c); Iacino, 270 Pa. Super. 350 (1979). */
  assert.match(w, /expunge/);
  assert.match(w, /charged under clause \(30\)[^.]* no such right/);
  assert.match(w, /petition/);
  const said = await everywhere(caseOf([charge(POSSESSION)], { profile: { noncitizen: true }, prs: '0' }));
  assert.match(said.full, /Probation without verdict counts as a conviction/, 'the immigration rule stands apart');
});
test('the questions show only where they matter, behind one gate, and stay once answered', () => {
  const asks = (facts, id = POSSESSION, o = {}) => M.asksOf(view([charge(id, facts)], o).live[0]),
    all = Object.keys(CLEAN).filter(k => k !== 'pwv');
  assert.ok(asks({}).includes('pwv'));
  assert.ok(!all.some(k => asks({}).includes(k)), 'the eight wait for the gate');
  assert.ok(all.every(k => asks({ pwv: 'yes' }).includes(k)));
  assert.ok(
    all.every(k => asks({ ...CLEAN, pwvArd: 'yes' }).includes(k)),
    'an answer can be corrected',
  );
  assert.ok(!asks({}, PWID).includes('pwv'), 'the closed charge asks nothing');
  assert.ok(!asks({}, 428).includes('pwv'));
  /* Not considered: the rule is left out with its reason. */
  const v = view([charge(POSSESSION, { pwv: 'no' })]);
  assert.ok(!has(v, 'pwv-route'));
  assert.match(out(v), /You answered that probation without verdict is not being considered/);
  for (const k of ['pwv', ...all]) {
    const q = Asks.COUNT[k];
    assert.ok(q && q.label, k);
    assert.ok(
      q.options.some(o => o[0] === ''),
      `${k} can stay not known`,
    );
  }
});
test('an answer on one possession count speaks for the person on the next one', () => {
  const v = view([charge(POSSESSION, { ...CLEAN, pwvArd: 'yes' }), charge(PARAPHERNALIA, { pwv: 'yes' })], {
      prs: '0',
    }),
    l = v.consequences.filter(m => m.rule.id === 'pwv-route');
  assert.ok(
    l.every(m => m.status === 'yes' && /ARD/.test(words(m))),
    'an earlier ARD placement closes the route for both',
  );
  assert.deepEqual([...new Set(l.flatMap(m => m.ids))].sort(), [1, 2]);
  /* Each count keeps its own maximum, and its own answer on how it is decided: a plea to one says nothing about the other. */
  const pair = f =>
      view([charge(POSSESSION, CLEAN), charge(1716, f)], { prs: '0' }).consequences.filter(
        m => m.rule.id === 'pwv-route',
      ),
    of = (l, id) => l.find(m => m.ids.includes(id)),
    two = pair({ pwvPlea: 'plea' });
  assert.deepEqual(two.map(m => /(1 year|30 days) here/.exec(m.rule.duration)[1]).sort(), ['1 year', '30 days']);
  assert.ok(two.every(m => /may be considered/.test(m.rule.title)));
  assert.deepEqual(
    of(pair({}), 2).rule.bars.map(b => b[0]),
    ['Plea'],
  );
  const tried = pair({ pwvPlea: 'trial' });
  assert.match(of(tried, 1).rule.title, /may be considered/);
  assert.match(of(tried, 2).rule.title, /^No probation without verdict/);
  /* Of two answers about the person, the one that closes the route is used. */
  assert.ok(pair({ pwvPlea: 'plea', pwvUsed: 'yes' }).every(m => /^No probation without verdict/.test(m.rule.title)));
  /* A charge for a later offense rests on an earlier Drug Act conviction, and that is a fact about the person too. */
  assert.ok(
    view([charge(POSSESSION, CLEAN), charge(1504)], { prs: '0' })
      .consequences.filter(m => m.rule.id === 'pwv-route')
      .every(m => m.status === 'yes' && /earlier conviction under the Drug Act/.test(words(m))),
  );
  /* “Not considered” on one count leaves out that count alone. */
  const one = view([charge(POSSESSION, CLEAN), charge(1716, { pwv: 'no' })], { prs: '0' });
  assert.deepEqual(rule(one, 'pwv-route').ids, [1]);
  assert.match(out(one), /not being considered/);
});
test('the page of one charge says what the case says', () => {
  const page = (s, i, side = s.side) => {
      const c = (side === 'offer' ? s.offer : s.charges)[i];
      return rule(M.charge(c, s.prs, i + 1, M.aboutOf(s, side)), 'pwv-route');
    },
    two = (a, b) => caseOf([a, b], { prs: '0' }),
    first = [charge(PWID), charge(POSSESSION, CLEAN)],
    /* § 780-117(1)(vi): the PWID charge stands beside it, so the route is closed now. */
    shut = page(two(...first), 1);
  assert.equal(shut.status, 'yes');
  assert.match(shut.rule.title, /^No probation without verdict/);
  assert.match(words(shut), /Another charge in this case is under clause \(14\), \(30\) or \(37\)/);
  assert.match(words(shut), /withdrawn, dismissed or amended is not settled/);
  /* Set aside by the user it was still filed, and what that means stays a question. */
  const aside = page(two({ ...first[0], outcome: 'withdrawn' }, first[1]), 1);
  assert.equal(aside.status, 'depends');
  assert.deepEqual(
    aside.rule.bars.map(b => b[0]),
    ['Pending charges'],
  );
  /* An attempt or a conspiracy is no sure bar here either. */
  assert.equal(page(two(charge(PWID, { inchoate: true }), first[1]), 1).status, 'depends');
  /* An offer that keeps the PWID count closes the route. One without it leaves the question. */
  const offer = l => caseOf([charge(PWID)], { offer: l, side: 'offer', prs: '0' }),
    kept = offer([charge(PWID, {}, { uid: 'o1' }), charge(POSSESSION, CLEAN, { uid: 'o2' })]),
    gone = offer([charge(POSSESSION, CLEAN, { uid: 'o1' })]);
  assert.equal(page(kept, 1).status, 'yes');
  assert.equal(page(gone, 0).status, 'depends');
  /* What was answered about the person on one count is not missing on the page of the next one. */
  const ard = { ...CLEAN, pwvArd: 'yes' },
    other = { pwv: 'yes', pwvPlea: 'plea' };
  assert.match(words(page(two(charge(POSSESSION, ard), charge(1716, other)), 1)), /earlier ARD placement/);
  assert.match(page(two(charge(POSSESSION, CLEAN), charge(1716, other)), 1).rule.title, /may be considered/);
  assert.match(words(page(two(charge(POSSESSION, CLEAN), charge(1504)), 0)), /earlier conviction under the Drug Act/);
  /* A count on which the program is not considered says nothing about the others. */
  assert.equal(page(two(charge(POSSESSION, { ...ard, pwv: 'no' }), charge(1716, other)), 1).status, 'depends');
  /* The label never differs from the one in the case. */
  for (const [a, b] of [
    first,
    [charge(POSSESSION, ard), charge(1716, other)],
    [charge(POSSESSION, CLEAN), charge(1716, other)],
    [charge(POSSESSION, CLEAN), charge(1504)],
    [charge(PWID, { inchoate: true }), charge(POSSESSION, CLEAN)],
    [charge(428), charge(POSSESSION, {})],
  ]) {
    const s = two(a, b),
      l = M.caseView(s).consequences.filter(m => /^pwv-(?:route|beside)$/.test(m.rule.id));
    for (const i of [0, 1]) {
      const m = page(s, i),
        w = l.find(m => m.ids.includes(i + 1));
      assert.equal(m && m.status, w && w.status, [a, b].map(c => c.spec.offense).join(' and ') + ', page ' + (i + 1));
    }
  }
});
test('an attempt or a conspiracy to deliver, as filed, is a point for the attorney', () => {
  const m = rule(
    M.caseView(
      caseOf([charge(PWID, { inchoate: true })], {
        offer: [charge(POSSESSION, CLEAN, { uid: 'o1' })],
        side: 'offer',
        prs: '0',
      }),
      'offer',
    ),
    'pwv-route',
  );
  assert.equal(m.status, 'depends');
  assert.deepEqual(
    m.rule.bars.map(b => b[0]),
    ['Pending charges'],
  );
  assert.match(words(m), /attempt, solicitation or conspiracy to violate clause \(14\), \(30\) or \(37\) is charged/);
  assert.match(words(m), /closes the route is not settled/);
});
test('the screen itself, without the app around it', () => {
  const run = Verdict.withoutVerdict;
  assert.equal(typeof run, 'function');
  assert.deepEqual(run(CLEAN).closed, []);
  assert.deepEqual(run(CLEAN).open, []);
  assert.equal(run({}).open.length, 8);
  assert.equal(run({}).closed.length, 0);
  assert.equal(run({ ...CLEAN, pwvArd: 'yes', pwvUsed: 'yes' }).closed.length, 2, 'every reason is given');
  /* A charge in the case is there, whatever was answered. */
  assert.equal(run({ ...CLEAN, pwvFiled: true }).open.length, 1);
});

/* ---- federal grants, contracts, loans and licenses ---- */
const FED = v => v.consequences.filter(m => /^civ-benefits-federal/.test(m.rule.id)),
  fed = (id, facts = {}, o = {}) => {
    const l = FED(view([charge(id, facts)], o));
    assert.equal(l.length, 1, `line ${id}: one answer on federal benefits, not ${l.map(m => m.rule.id)}`);
    return l[0];
  };
test('possession with intent is not read as distribution', () => {
  for (const id of [PWID, 1557, 1726]) {
    const m = fed(id, { drugAct: 'intent' });
    assert.equal(m.rule.id, 'civ-benefits-federal-intent');
    /* Likely, not settled: no Third Circuit or Pennsylvania decision. */
    assert.match(words(m), /likely/);
    assert.match(words(m), /No Third Circuit or Pennsylvania decision was found/);
    assert.match(words(m), /up to one year/);
    assert.match(words(m), /treatment/);
    assert.match(words(m), /community service/);
    assert.match(words(m), /combine/);
    assert.match(words(m), /up to five years|five years/);
    assert.doesNotMatch(words(m), /\bten\b|permanent|\b10\b/, 'nothing of the distribution schedule');
    assert.notEqual(m.status, 'yes');
  }
  /* Clause (31)(ii) is possession with intent too, by its own words. */
  assert.equal(fed(1717).rule.id, 'civ-benefits-federal-intent');
});
test('an actual or attempted transfer is distribution', () => {
  for (const [id, f] of [
    [PWID, { drugAct: 'deliver' }],
    [1718, {}],
    [1540, {}],
    [1523, {}],
  ]) {
    const m = fed(id, f);
    assert.equal(m.rule.id, 'civ-benefits-federal-distribution', `line ${id}`);
    assert.equal(m.status, 'depends', 'the court decides a first and a second denial');
    assert.match(words(m), /up to five years/);
    assert.match(words(m), /up to ten/);
    assert.match(words(m), /permanent/);
  }
});
test('manufacture, a counterfeit substance and a conspiracy bring no schedule', () => {
  /* McCormick, 603 F. App’x 194 (4th Cir. 2015); Gardner, 32 F.4th at 532–34 & nn.3–4. § 862(b) is open for each of them. */
  for (const f of [
    { drugAct: 'make' },
    { drugAct: 'intent-make' },
    { drugAct: 'counterfeit' },
    { drugAct: 'other' },
    { drugAct: 'deliver', inchoate: true, attempted: 'conspiracy' },
    { drugAct: 'intent', inchoate: true, attempted: 'conspiracy' },
    { drugAct: 'deliver', inchoate: true, attempted: 'solicitation' },
  ]) {
    const m = fed(PWID, f);
    assert.equal(m.rule.id, 'civ-benefits-federal-make', JSON.stringify(f));
    assert.equal(m.status, 'review');
    assert.doesNotMatch(words(m), /year|permanent|\d+ (?:years|months)/, 'no length is given');
    assert.match(words(m), /not settled|open/);
  }
  /* 21 U.S.C. § 802(8): an attempted transfer is delivery. */
  assert.equal(
    fed(PWID, { drugAct: 'deliver', inchoate: true, attempted: 'attempt' }).rule.id,
    'civ-benefits-federal-distribution',
  );
});
test('no line under clause (30) brings the distribution limits by itself, unless it is about a minor', () => {
  const l = list.filter(e => e.cite === '35 P.S. § 780-113(a)(30)' && !e.removed);
  assert.ok(l.length > 150);
  for (const e of l)
    assert.equal(
      fed(e.id).rule.id,
      /Distribution to minors/.test(e.desc) ? 'civ-benefits-federal-distribution' : 'civ-benefits-federal-ask',
      `line ${e.id} ${e.desc}`,
    );
  /* Clause (36) covers possession alone too. Clause (30) does not, so that answer settles nothing there. */
  assert.equal(fed(1726, { drugAct: 'possess' }).rule.id, 'civ-benefits-federal-possession');
  assert.equal(fed(PWID, { drugAct: 'possess' }).rule.id, 'civ-benefits-federal-ask');
  /* An attempt, a solicitation or a conspiracy, with nobody saying which. */
  assert.equal(fed(PWID, { drugAct: 'deliver', inchoate: true }).rule.id, 'civ-benefits-federal-ask');
  /* The state’s rule on cash aid is another rule, and it stays. */
  assert.ok(has(view([charge(PWID)]), 'civ-benefits-drug'));
});
test('with the conduct unknown the alternatives stand side by side and none is applied', async () => {
  for (const id of [PWID, 1557, 1377, 1726, 58]) {
    const m = fed(id);
    assert.equal(m.rule.id, 'civ-benefits-federal-ask', `line ${id}`);
    assert.notEqual(m.status, 'yes');
    assert.match(m.rule.title, /conduct/);
    const [deliver] = m.rule.bars.filter(b => /^Delivery/.test(b[0])),
      [intent] = m.rule.bars.filter(b => /intent to deliver/.test(b[0]));
    assert.match(deliver[1], /5 years.*10.*permanent/);
    assert.match(intent[1], /likely/);
    assert.match(intent[1], /1 year/);
    assert.ok(m.rule.bars.some(b => /anufacture/.test(b[0]) && /no limit/i.test(b[1])));
  }
  const said = await everywhere(caseOf([charge(PWID)], { profile: { housing: true } }));
  assert.match(said.full, /Possession with intent to deliver: likely/);
  assert.match(said.client, /what your plea says you did/);
  assert.doesNotMatch(
    said.client,
    /10 after a second|bars you permanently/,
    'the client is not told the wrong schedule',
  );
});
test('the first-possession route, the later one, and the ways out', () => {
  const m = fed(POSSESSION),
    w = words(m);
  assert.equal(m.rule.id, 'civ-benefits-federal-possession');
  assert.match(w, /up to one year/);
  assert.match(w, /approved treatment/);
  assert.match(w, /testing/);
  assert.match(w, /community service/);
  assert.match(w, /combine/);
  assert.match(w, /up to five years/);
  /* § 862(b)(1)(B): treatment and service stay available, and benefits can wait for them. */
  assert.match(w, /completed before benefits/);
  /* § 862(b)(2): waiver, for possession alone. */
  assert.match(w, /waived/);
  assert.match(w, /long-term treatment/);
});
test('rehabilitation and cooperation reach every schedule', () => {
  for (const [id, f] of [
    [POSSESSION, {}],
    [PWID, { drugAct: 'intent' }],
    [PWID, { drugAct: 'deliver' }],
    [PWID, {}],
  ]) {
    const w = words(fed(id, f));
    /* § 862(c). */
    assert.match(w, /suspended/);
    assert.match(w, /rehabilitat/);
    assert.match(w, /good faith/);
    /* § 862(e). */
    assert.match(w, /cooperates or testifies/);
    assert.match(w, /witness protection/);
  }
  /* The waiver of (b)(2) is not in the distribution schedule. */
  assert.doesNotMatch(words(fed(PWID, { drugAct: 'deliver' })), /waived/);
});
test('welfare, Social Security, health and public housing are named as outside the rule', async () => {
  for (const [id, f] of [
    [POSSESSION, {}],
    [PWID, {}],
    [PWID, { drugAct: 'intent' }],
    [PWID, { drugAct: 'deliver' }],
    [PWID, { drugAct: 'make' }],
  ]) {
    const w = words(fed(id, f));
    for (const re of [/[Ww]elfare/, /Social Security/, /health/, /public housing/]) assert.match(w, re, `${id} ${re}`);
    assert.match(w, /not covered/);
    /* § 862a has its own rule for TANF and SNAP, so the two are not mixed. */
    assert.doesNotMatch(w, /TANF|SNAP/);
  }
  for (const f of [{}, { drugAct: 'intent' }, { drugAct: 'deliver' }, { drugAct: 'make' }]) {
    const said = await everywhere(caseOf([charge(PWID, f)], { profile: { housing: true } }));
    assert.match(said.client, /Welfare, Social Security, health care and public housing are not part of this rule/);
  }
});
test('the client reads the right length and that the point is open', async () => {
  const say = async f => (await everywhere(caseOf([charge(PWID, f)], { profile: { housing: true } }))).client;
  const intent = await say({ drugAct: 'intent' });
  assert.match(intent, /up to 1 year/);
  assert.match(intent, /not settled\. No Pennsylvania court decision on it was found/);
  assert.doesNotMatch(intent, /up to 10|permanently/);
  const deliver = await say({ drugAct: 'deliver' });
  assert.match(deliver, /up to 5 years/);
  assert.match(deliver, /10/);
  assert.match(deliver, /permanently/);
});
test('the question on conduct shows on the charges that can rest on several kinds', () => {
  const asks = (id, f = {}) => M.asksOf(view([charge(id, f)]).live[0]);
  for (const id of [PWID, 1377, 1726, 58]) assert.ok(asks(id).includes('drugAct'), `line ${id}`);
  assert.ok(asks(PWID, { drugAct: 'intent' }).includes('drugAct'), 'it stays, so it can be corrected');
  for (const id of [POSSESSION, 1716, 1718, 1540, 428]) assert.ok(!asks(id).includes('drugAct'), `line ${id}`);
  assert.ok(asks(PWID, { inchoate: true }).includes('attempted'));
  assert.ok(!asks(PWID).includes('attempted'));
  const q = Asks.COUNT.drugAct;
  assert.deepEqual(
    ['deliver', 'intent', 'make', 'intent-make', 'counterfeit', ''].filter(k => !q.options.some(o => o[0] === k)),
    [],
  );
});
