/* Item 8, the questions held open for counsel [R23, R28 to R30, F4-05]: sealing a Drug Act record, custody and drug charges, and a score that an example only states.
   The expected values come from the statutes, read at the General Assembly's site on December 27, 2026, never from the app:
   - 18 Pa.C.S. § 9102: a “qualifying offense” leaves out one with a sentence of 30 months or more of imprisonment at the minimum, or 60 months or more at the maximum. Either end is enough.
   - § 9122.1(a): a petition after 7 years for a qualifying misdemeanor or an “ungraded offense which carries a maximum penalty of no more than five years.” (a.1)(6): a qualifying offense after 10. (b), (b.1): bars and counting.
   - § 9122.2(a)(1.1): automatic after 10 years, “subject to the exceptions under section 9122.3.” (b)(1): the monthly list names (a)(1) records. § 9122.3(a) names § 9122.2(a)(1). (b): the same case, “shall not apply to a qualifying offense.”
   - § 106(b)(5), (e): a felony with no stated degree. 23 Pa.C.S. § 5329(a) and Pa.R.Civ.P. 1915.3-2(c): the list the judge reviews, and the form.
   The lines: 1361 is § 780-113(a)(12) with 5 or 10 years, 1362 with 5, 1373 with 3, 1498 with 6, 1527 (a)(30) with 15, 1503 simple possession, 1297 a misdemeanor of 3 years, 543 theft of the first degree of misdemeanor with 5 years, 982 a summary or M-3 offense, 430 an F-3 theft. */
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
  done,
  flat,
  strings,
  everywhere,
} from './review/kit.mjs';
test.after(done);
const C = await server.ssrLoadModule('/src/engine/clearing.mjs'),
  Q = await server.ssrLoadModule('/src/engine/qualifying.mjs'),
  Plain = await server.ssrLoadModule('/src/app/plain.js'),
  Asks = await server.ssrLoadModule('/src/app/questions.js');
const QUALIFYING = 1361, // a felony with no stated degree and 5 years, or 10 by weight
  HEROIN = 1527,
  THEFT = 543,
  POSSESSION = 1503,
  LOW = 982;
const term = (min, max) => ({ drugMin: min, drugMax: max }),
  sheet = (...l) => caseOf(l),
  rcOf = (v, id) => v.consequences.filter(m => m.ids.includes(id) && m.rule.subject === 'record-clearing'),
  ids = (v, id) => rcOf(v, id).map(m => m.rule.id),
  find = (v, id) => v.consequences.find(m => m.rule.id === id),
  words = m =>
    flat([m.rule.title, m.rule.text, M.needsOf(m), ...m.rule.bars.flat(), m.rule.duration || ''].join(' | ')),
  one = (id, facts = {}) => M.caseView(sheet(charge(id, facts))),
  TERMS = {
    '29 to 59': [term('29', '59'), true],
    '30 to 59': [term('30', '59'), false],
    '29 to 60': [term('29', '60'), false],
    '30 to 60': [term('30', '60'), false],
    unknown: [term('', ''), null],
    'minimum 29 only': [term('29', ''), null],
    'maximum 59 only': [term('', '59'), null],
    'minimum 30 only': [term('30', ''), false],
    'maximum 60 only': [term('', '60'), false],
    'no confinement': [term('0', '0'), true],
  };

/* ---- the two limits of § 9102 ---- */
for (const [name, [facts, passes]] of Object.entries(TERMS))
  test(`B14: a sentence of ${name} months on a drug felony ${
    passes === true
      ? 'meets the limits and nothing more'
      : passes === false
      ? 'closes the 10-year paths'
      : 'leaves both limits open'
  }`, () => {
    for (const id of [QUALIFYING, HEROIN]) {
      const v = one(id, facts),
        m = find(v, 'rc-drug-felony'),
        over = find(v, 'rc-drug-over');
      assert.equal(!!over, passes === false, `${id}: the entry for a long sentence`);
      assert.equal(!!m, passes !== false, `${id}: the 10-year entry`);
      if (passes === false) {
        assert.equal(over.status, 'yes');
        assert.match(words(over), /minimum of 30 months or more, or a maximum of 60 months or more/);
        assert.match(
          words(over),
          /9122\.3\(a\)\(2\)\(i\)/,
          'as a felony it also ends automatic sealing of other records',
        );
        continue;
      }
      assert.equal(m.status, 'depends', 'a short sentence alone establishes nothing');
      const t = words(m);
      /* Every other condition stays, whatever was entered. */
      for (const re of [
        /no conviction in the waiting period/,
        /restitution is paid/,
        /\$132 fee/,
        /vacated/,
        /tracking number/,
        /not settled/,
      ])
        assert.match(t, re, `${id} ${re}`);
      if (passes) assert.match(t, /the sentence ordered on this count is the one you entered/);
      else assert.match(t, /under 30 months minimum and under 60 months maximum/);
    }
  });
test('B14: the entered terms are named, and a half entry says which term is missing', () => {
  assert.match(
    words(find(one(HEROIN, term('29', '59')), 'rc-drug-felony')),
    /you entered, 29 to 59 months, which is under both limits/,
  );
  assert.match(
    words(find(one(HEROIN, term('29', '')), 'rc-drug-felony')),
    /you entered a minimum of 29 months and not the other term/,
  );
  assert.match(
    words(find(one(HEROIN, term('', '59')), 'rc-drug-felony')),
    /you entered a maximum of 59 months and not the other term/,
  );
  assert.match(
    words(find(one(HEROIN, term('30', '59')), 'rc-drug-over')),
    /you entered for this count, 30 to 59 months, reaches a limit/,
  );
  assert.match(words(find(one(HEROIN, term('', '60')), 'rc-drug-over')), /a maximum of 60 months, reaches a limit/);
});
test('B14: an entry that cannot be right is named and not used', () => {
  /* 1373 carries 3 years, 1362 carries 5, and no minimum is longer than its maximum. */
  assert.equal(Q.termsOf(term('30', '61'), 60).state, 'odd');
  assert.equal(Q.termsOf(term('40', '30'), 180).state, 'odd');
  assert.equal(Q.termsOf(term('12', '60'), 60).state, 'over', 'exactly the most the law allows');
  const v = one(1362, term('24', '72')),
    m = find(v, 'rc-drug-felony');
  assert.equal(m.status, 'depends');
  assert.match(
    words(m),
    /24 to 72 months, which is not used because the law allows no more than 5 years on this count/,
  );
  assert.ok(!find(v, 'rc-drug-over'));
  const turned = one(HEROIN, term('59', '29'));
  assert.match(words(find(turned, 'rc-drug-felony')), /not used because the minimum is longer than the maximum/);
});
test('B14: the app and the second reading of the statute agree on the sentence', () => {
  for (const id of [QUALIFYING, HEROIN, 1362, 1498])
    for (const [name, [facts, passes]] of Object.entries(TERMS)) {
      const x = M.charge(mk(id, facts), null),
        r = {
          ...C.recordOf(x),
          convicted: '2026-03-01',
          docket: 'A',
          otn: '1',
          minimum: facts.drugMin === '' ? null : +facts.drugMin,
          maximum: facts.drugMax === '' ? null : +facts.drugMax,
        },
        got = C.routes(r, [], {
          on: '2037-03-01',
          later: [],
          restitution: 0,
          fee: true,
          vacated: false,
          pardon: 'none',
          age: 40,
          released: '2030-03-01',
          supervision: 'ended',
          arrests: [],
          prosecutions: [],
        }).find(w => w.id === 'automatic-10');
      assert.equal(
        got.answer,
        passes === false ? 'barred' : passes ? 'may be possible' : 'cannot tell',
        `${id} ${name}`,
      );
      assert.equal(
        x.consequences.some(m => m.rule.id === 'rc-drug-over'),
        got.answer === 'barred',
        `${id} ${name}: the app`,
      );
    }
});
test('B14: the two questions stand on a count that can reach a limit, and stay there once answered', () => {
  const asks = (id, facts = {}) => M.asksOf(M.charge(mk(id, facts), null)).filter(k => /^drugM/.test(k));
  for (const id of [QUALIFYING, 1362, 1498, HEROIN, 1729, 1730]) assert.deepEqual(asks(id), ['drugMin', 'drugMax'], id);
  /* Three years at the most, a misdemeanor, and an offense outside § 13. */
  for (const id of [1373, 1297, POSSESSION, THEFT, 430]) assert.deepEqual(asks(id), [], id);
  for (const [facts] of Object.values(TERMS)) assert.deepEqual(asks(HEROIN, facts), ['drugMin', 'drugMax']);
  for (const k of ['drugMin', 'drugMax']) {
    assert.equal(Asks.COUNT[k].kind, 'months');
    assert.match(Asks.COUNT[k].why, /agreed or ordered/, 'never the guideline figure');
  }
  /* The most the law allows and the guideline range never stand in for the sentence. */
  assert.equal(one(HEROIN).consequences.find(m => m.rule.id === 'rc-drug-felony').status, 'depends');
});
for (const [name, [facts, passes]] of Object.entries(TERMS).filter(([k]) =>
  /^(29 to 59|30 to 59|29 to 60|unknown)$/.test(k),
))
  test(`B14: the client PDF and the full report with a sentence of ${name} months`, async () => {
    const said = await everywhere(sheet(charge(QUALIFYING, facts))),
      sealed = /could be sealed automatically after 10 years/,
      closed = /cannot be sealed after 10 years/;
    if (passes === false) {
      assert.match(said.client, closed);
      assert.doesNotMatch(said.client, sealed);
      assert.match(said.client, new RegExp(`your lawyer entered, ${name} months`));
      assert.match(said.full, /This drug sentence is too long for sealing after 10 years/);
      assert.doesNotMatch(said.full, /Drug Act record may seal automatically after 10 years/);
    } else {
      assert.match(said.client, sealed);
      assert.doesNotMatch(said.client, closed);
      assert.match(said.client, /Ten years alone does not seal it/);
      assert.match(said.full, /A ten-year period alone does not establish limited access/);
      if (passes)
        assert.match(said.client, /With the sentence your lawyer entered, 29 to 59 months, this record could be/);
      else assert.match(said.client, /if your minimum sentence is under 30 months and your maximum is under 60 months/);
    }
    /* The court view never shows what the lawyer entered. */
    assert.doesNotMatch(said.court || '', /29 to 5\d months|30 to 59 months|29 to 60 months/);
  });

/* ---- a companion conviction ---- */
test('R30: beside a theft of 5 years the 10-year card keeps every condition, in both orders', () => {
  for (const drugId of [QUALIFYING, HEROIN])
    for (const order of [0, 1]) {
      const l = [charge(drugId), charge(THEFT)],
        v = M.caseView(caseOf(order ? [...l].reverse() : l)),
        m = find(v, 'rc-drug-ten-unsettled');
      assert.ok(m, `${drugId}, order ${order}`);
      assert.equal(m.status, 'review');
      const t = words(m);
      for (const re of [
        /under 30 months minimum and under 60 months maximum/,
        /no conviction in the 10 years for an offense punishable by a year or more/,
        /restitution is paid/,
        /\$132 fee/,
        /first-degree felony or an offense punishable by 20 years or more/,
        /second-degree felony is outside the petition/,
        /bars? a petition for 15 years/i,
        /one offense tracking number/,
        /vacated under § 9122\.4/,
        /9122\.2\(b\)\(1\)/,
        /[Nn]o date can be given/,
        /Confirm both ends of the sentence and the complete record/,
      ])
        assert.match(t, re, `${drugId} ${re}`);
      assert.doesNotMatch(t, /Applies if/);
    }
});
test('R30: the card beside a companion follows the sentence too, and goes when the companion goes', () => {
  const beside = facts => M.caseView(sheet(charge(HEROIN, facts), charge(THEFT)));
  assert.match(
    words(find(beside(term('29', '59')), 'rc-drug-ten-unsettled')),
    /you entered, 29 to 59 months, which is under both limits/,
  );
  for (const t of [term('30', '59'), term('29', '60')]) {
    const v = beside(t);
    assert.ok(!find(v, 'rc-drug-ten-unsettled'), 'a sentence over a limit settles it');
    assert.equal(find(v, 'rc-drug-over').status, 'yes');
  }
  const alone = one(HEROIN);
  assert.ok(find(alone, 'rc-drug-felony') && !find(alone, 'rc-drug-ten-unsettled'));
  /* A companion that ended without a conviction takes nothing away. */
  const gone = caseOf([charge(HEROIN), charge(THEFT, {}, { outcome: 'withdrawn' })]);
  assert.ok(find(M.caseView(gone), 'rc-drug-felony'));
});
test('R30: the review card prints its conditions on screen, in the full report and beside a count whose outcome is open', async () => {
  const s = sheet(charge(HEROIN), charge(THEFT)),
    m = find(M.caseView(s), 'rc-drug-ten-unsettled');
  assert.equal(M.needsLead(m), 'Also needed', 'an open question is not settled by meeting the conditions');
  const said = await everywhere(s);
  assert.match(said.full, /Also needed The sentence on this count was under 30 months minimum/);
  assert.match(
    said.client,
    /A minimum sentence of 30 months or more, or a maximum of 60 or more, closes that path anyway/,
  );
});
test('a drug felony with a long sentence counts as a felony for the records beside it, and a short or unknown one does not', () => {
  const beside = (id, facts) => ids(M.caseView(sheet(charge(id), charge(HEROIN, facts))), 1);
  /* § 9122.3(a)(2)(i): a felony, except a qualifying offense, ends the 7-year automatic path. The 15-year maximum alone leaves the last sentence of § 9122.3(b) open. */
  for (const t of [{}, term('29', '59')]) {
    assert.ok(beside(LOW, t).includes('rc-other-beside-drug'), JSON.stringify(t));
    assert.ok(beside(POSSESSION, t).includes('rc-other-drug-sentence'), JSON.stringify(t));
  }
  for (const t of [term('30', '59'), term('29', '60'), term('', '60')]) {
    const low = beside(LOW, t),
      own = beside(POSSESSION, t);
    assert.ok(low.includes('rc-other-petition') && !low.includes('rc-other-beside-drug'), low.join());
    assert.ok(own.includes('rc-other-drug-automatic') && !own.includes('rc-other-drug-sentence'), own.join());
  }
  /* The same for two drug felonies. */
  const two = M.caseView(sheet(charge(QUALIFYING), charge(HEROIN, term('60', '120'))));
  assert.ok(ids(two, 1).includes('rc-drug-ten-unsettled'), ids(two, 1).join());
  assert.ok(ids(two, 2).includes('rc-drug-over'));
  const r = m => flat(rules.find(x => x.id === m).text);
  assert.match(r('rc-other-petition'), /§ 780-113 felony only with a sentence at or over a limit in § 9102/);
  assert.doesNotMatch(r('rc-other-drug-automatic'), /non-drug felony/);
});

/* ---- R28 ---- */
test('R28: the maximum comes first, and above five years there is no seven-year petition', () => {
  for (const id of [QUALIFYING, 1362, 1373]) {
    const m = find(one(id), 'rc-drug-ungraded-petition');
    assert.equal(m.status, 'review', id);
    const t = words(m);
    assert.match(
      t,
      /^[^|]*\| Confirm the statutory maximum and legal classification before relying on a petition period\./,
    );
    assert.match(t, /Above 5 years, § 9122\.1\(a\) cannot apply/);
    assert.match(t, /9122\.1\(a\.1\)\(6\)/);
    assert.match(t, /106\(b\)\(5\)/);
    assert.match(t, /not settled/);
    assert.match(t, /Not settled: 7 or 10 years/);
  }
  /* Six years, a stated degree, and fifteen years. */
  for (const id of [1498, 1729, 1730, HEROIN]) assert.ok(!find(one(id), 'rc-drug-ungraded-petition'), id);
  assert.match(
    flat(M.maxNote(find(one(QUALIFYING), 'rc-drug-ungraded-petition'))),
    /maximum sentence, which depends on a fact/,
  );
});
test('R28: a sentence over a limit closes the ten-year petition, so no sheet offers one', async () => {
  const v = one(1362, term('30', '60')),
    m = find(v, 'rc-drug-ungraded-over');
  assert.equal(m.status, 'review');
  assert.match(words(m), /Not settled: 7 years or no petition/);
  assert.doesNotMatch(words(m), /7 or 10 years/);
  assert.ok(!find(v, 'rc-drug-ungraded-petition'));
  const said = await everywhere(sheet(charge(1362, term('30', '60'))));
  assert.doesNotMatch(said.client, /only after 10/);
  assert.match(
    said.client,
    /not clear on whether you could ask the court to seal this record after 7 years, or could not ask at all/,
  );
});

/* ---- R29 ---- */
test('R29: a drug misdemeanor beside a companion keeps its own conditions, and promises nothing for either record', async () => {
  for (const order of [0, 1]) {
    const l = [charge(POSSESSION), charge(THEFT)],
      s = caseOf(order ? [...l].reverse() : l),
      m = find(M.caseView(s), 'rc-other-drug-same-case');
    assert.equal(m.status, 'review');
    const t = words(m);
    for (const re of [
      /A companion conviction may affect this record\. Review the linked dispositions before giving a date\./,
      /no conviction in the 7 years for an offense punishable by a year or more/,
      /restitution is paid/,
      /\$132 fee/,
      /docket and its offense tracking number/,
      /9122\.3\(b\)/,
      /protects this Drug Act record, or only stops a drug conviction from blocking others, is not settled/,
      /A petition is separate/,
      /9122\.2\(a\)\(1\.1\)/,
    ])
      assert.match(t, re, String(re));
    assert.doesNotMatch(t, /ends automatic sealing for other records here/);
  }
  const said = await everywhere(sheet(charge(POSSESSION), charge(THEFT)));
  assert.match(said.full, /Also needed There is no conviction in the 7 years/);
});
test('R29: the other direction, a low misdemeanor beside a drug felony, keeps its conditions too', () => {
  const m = find(M.caseView(sheet(charge(LOW), charge(HEROIN))), 'rc-other-beside-drug');
  assert.equal(m.status, 'review');
  assert.match(
    words(m),
    /waiting period has passed \(7 years free of conviction[^)]*5 years after the judgment for a summary record\)/,
  );
  assert.match(words(m), /restitution is paid/);
  assert.match(words(m), /Bars a petition for 15 years/);
});
test('R29: a companion in another case, or one that carries less than five years and is on no list, raises nothing', () => {
  const v = M.caseView(sheet(charge(POSSESSION), charge(LOW)));
  assert.ok(ids(v, 1).includes('rc-automatic'), ids(v, 1).join());
});

/* ---- R23, B09 ---- */
test('R23: the custody form reaches a drug charge, and whether the judge must review it is a separate open question', async () => {
  for (const id of [POSSESSION, HEROIN, QUALIFYING]) {
    const v = M.caseView(caseOf([charge(id)], { profile: { family: true } })),
      form = find(v, 'civ-custody-form'),
      review = find(v, 'civ-custody-drug');
    assert.equal(form && form.status, 'depends', `${id}: the form`);
    assert.match(words(form), /serve[^.]*fifth day[^.]*one day before a proceeding/);
    assert.match(words(form), /[Ff]ile it within 14 days/);
    assert.equal(review && review.status, 'review', `${id}: the review`);
    const t = words(review);
    assert.match(t, /adulterated or misbranded/);
    assert.match(t, /Whether it reaches this subsection is not settled/);
    assert.match(t, /own service and filing dates/);
    assert.match(
      t,
      /consider the conduct, find that the party does not pose a threat of harm to the child, and weigh all the circumstances/,
    );
    assert.equal(M.needsLead(review), 'Also needed');
  }
  /* A theft is on neither list. */
  assert.ok(!find(M.caseView(caseOf([charge(THEFT)], { profile: { family: true } })), 'civ-custody-form'));
  const said = await everywhere(caseOf([charge(POSSESSION)], { profile: { family: true } }));
  assert.match(said.client, /one deadline for the other parent and another for the court/);
  assert.match(said.client, /the judge may have to look at this drug conviction\. The law is not clear/);
});
test('B09: the notice about the form tells a drug charge apart from the review', () => {
  const v = M.caseView(caseOf([charge(POSSESSION)], { profile: { family: true } })),
    t = flat(strings(v.duties).join(' '));
  assert.match(
    t,
    /The form asks about making, selling, delivering, holding, offering or possessing any controlled substance, so report it\./,
  );
  assert.match(t, /Whether § 5329 makes the judge review this subsection is not settled/);
});

/* ---- F4-05 ---- */
test('F4-05: a worked example says when its score is only stated', async () => {
  const load = f => server.ssrLoadModule(f),
    cases = (await load('/web/site/cases.mjs')).default,
    { makeCases } = await load('/tools/site/cases.mjs'),
    out = makeCases({
      M,
      N: await load('/src/engine/notes.mjs'),
      A: await load('/src/app/areas.js'),
      E: await load('/src/app/ended.js'),
      find: (await load('/src/app/find.js')).find,
      cases,
      ruleUrl: id => '#' + id,
    });
  const page = id => flat(out.pages.find(p => p.id === id).md);
  assert.match(
    page('fentanyl-school'),
    /Prior record score used \| 2, given for this example, not worked out from a record/,
  );
  assert.match(
    page('fentanyl-school'),
    /No earlier drug conviction, which does not by itself make the prior record score 2/,
  );
  assert.match(page('fentanyl-school'), /54 to 66 months/, 'the range for that stated score');
  for (const c of cases) {
    const given = +c.prs > 0;
    assert.equal(/given for this example/.test(page(c.id)), given, c.id);
  }
});
test('F4-05: the range follows the score that was entered, so another score has another range', () => {
  const id = list.find(e => /780-113\(a\)\(30\)/.test(e.cite) && /entanyl.*\(1-<10 g\)$/.test(e.desc)).id,
    at = prs => M.charge(mk(id, { school: 'admitted' }), prs).range.words;
  assert.match(at('2'), /^54 to 66 months/);
  assert.notEqual(at('0'), at('2'));
});
