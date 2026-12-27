/* Item 14 of the December 24, 2026 review: charge, grading and summary gaps.
 * Each expected figure was worked out by hand from the statute named beside it, the omnibus table (204 Pa. Code § 303a.11(a)) or the printed matrix (§ 303a.14). None was copied from the app.
 * Matrix cells used, prior record score 0 unless said: 2 RS 50 to 75 hours (score 1: 75 to 100), 5 12 months of probation, 7 24 months of probation, 9 3 to 6 months, 11 7 to 10 months, 12 9 to under 12 months. */
import {
  test,
  assert,
  server,
  M,
  R,
  Engine,
  rules,
  charge,
  caseOf,
  everywhere,
  nowhere,
  flat,
  row,
  done,
} from './review/kit.mjs';
import fs from 'node:fs';
const { find } = await server.ssrLoadModule('/src/app/find.js');

const own = (key, facts = {}, more = {}) => charge(0, facts, { spec: { own: key }, ...more }),
  see = (c, prs = '0') => M.charge(c, prs),
  clean = s => flat(s || ''),
  figures = v => ({
    grade: v.row.grade,
    ogs: v.row.ogs,
    range: v.range ? clean(v.range.words) : null,
    max: clean(v.max),
    fine: clean(v.fine),
  }),
  /* Every other result a charge still shows, by grade. */
  others = v => (v.info.branches || []).filter(b => b.family === 'grade').map(b => b.grade),
  has = (v, id) => v.consequences.some(m => m.rule.id === id),
  words = v => clean([...M.notesFor(v), ...v.min.notes].map(n => n.text + ' ' + (n.cite || '')).join(' | '));
const SUMMARY90 = { grade: 'Summary', ogs: '', range: null, max: '90 days', fine: 'Up to $300' };

/* ---- 23 Pa.C.S. § 6344.3(h) ---- */
test('§ 6344.3(h): a willful failure is M-3, provisional score 2 and group 1, 1 year, $2,500', () => {
  const facts = { willful: 'yes', noticeTimely: 'no' },
    v = see(own('clearance-notice', facts));
  assert.equal(v.row.entry.cite, '23 Pa.C.S. § 6344.3(h)');
  assert.equal(v.row.grade, 'M-3');
  assert.equal(v.row.ogs, '2');
  assert.equal(v.row.entry.pog, 'POG1');
  assert.match(clean(v.range.words), /^Restorative sanctions/);
  assert.match(clean(v.range.hours), /50 to 75 hours/);
  assert.match(clean(see(own('clearance-notice', facts), '1').range.hours), /75 to 100 hours/);
  assert.equal(clean(v.max), '1 year');
  assert.equal(clean(v.fine), 'Up to $2,500');
  assert.match(words(v), /[Pp]rovisional/);
  assert.match(words(v), /default for an unlisted offense/);
  assert.match(words(v), /not listed by the Commission/);
});
test('§ 6344.3(h): a failure that was not willful, or notice within 72 hours, is no crime and brings nothing', () => {
  for (const facts of [
    { willful: 'no' },
    { willful: 'no', noticeTimely: 'no' },
    { willful: 'yes', noticeTimely: 'yes' },
  ]) {
    const c = own('clearance-notice', facts),
      v = see(c),
      s = caseOf([charge(596), c], { prs: '0' }),
      k = M.caseView(s);
    assert.equal(v.range, null, JSON.stringify(facts));
    assert.doesNotMatch(clean(v.max), /year|month|day/);
    assert.doesNotMatch(clean(v.fine), /\$/);
    assert.equal(v.consequences.length, 0);
    assert.ok(v.alerts.some(a => /not a crime|no crime|not an offense/i.test(clean(a.text))));
    /* The M-2 retail theft alone: 2 years, $5,000. */
    assert.deepEqual(k.totals.counted, [1]);
    const alone = r => clean(r.both || r.together);
    assert.equal(alone(row(k, 'maximum')), '2 years');
    assert.equal(alone(row(k, 'fine')), 'Up to $5,000');
  }
});
test('§ 6344.3(h): an unanswered “willful” keeps the result conditional and says what is missing', () => {
  const c = own('clearance-notice'),
    v = see(c),
    t = M.caseView(caseOf([c], { prs: '0' }));
  assert.equal(clean(v.max), '1 year');
  assert.ok(M.asksOf(v).includes('willful'));
  assert.match(words(v), /not willful/);
  assert.match(clean(row(t, 'maximum').gaps.join(' ')), /only if .*willful/i);
});

/* ---- 62 P.S. § 1407 ---- */
test('§ 1407(a): first conviction F-3, 9, group 2, 7 years, $15,000 for each violation', () => {
  const v = see(own('mcare-fraud-first', { mcarePrior: 'no' }));
  assert.match(v.row.entry.cite, /^62 P\.S\. § 1407\(a\)/);
  assert.deepEqual(figures(v), {
    grade: 'F-3',
    ogs: '9',
    range: '3 to 6 months',
    max: '7 years',
    fine: 'Up to $15,000 for each violation',
  });
  assert.equal(v.row.entry.pog, 'POG2');
  assert.deepEqual(others(v), []);
  assert.match(words(v), /[Pp]rovisional/);
});
test('§ 1407(a): with a qualifying earlier conviction F-2, 11, group 3, 10 years, $25,000 for each violation', () => {
  for (const c of [own('mcare-fraud-first', { mcarePrior: 'yes' }), own('mcare-fraud-repeat', { mcarePrior: 'yes' })]) {
    const v = see(c);
    assert.deepEqual(figures(v), {
      grade: 'F-2',
      ogs: '11',
      range: '7 to 10 months',
      max: '10 years',
      fine: 'Up to $25,000 for each violation',
    });
    assert.equal(v.row.entry.pog, 'POG3');
    /* The conviction that raised the grade stays out of this count's score: 204 Pa. Code § 303a.4(b)(4)(i). */
    assert.match(clean(M.scoreNote(see(c, '2')).text), /raised the grade or maximum of this charge/);
  }
});
test('§ 1407(a): with no answer both results stand, each with its own figures', () => {
  const v = see(own('mcare-fraud-first'));
  assert.equal(v.row.grade, 'F-3');
  assert.deepEqual(others(v), ['F-2']);
  const b = v.ranges.find(x => x.grade === 'F-2');
  assert.equal(b.ogs, '11');
  assert.equal(clean(b.range.words), '7 to 10 months');
  const alt = k => v.solo.rows.find(r => r.key === k).alts.map(a => clean(a.both || a.together));
  assert.deepEqual(alt('maximum'), ['10 years']);
  assert.deepEqual(alt('fine'), ['Up to $25,000 for each violation']);
});
test('§ 1407(a)(11) gets no grade, no score and none of the felony figures', async () => {
  const c = own('mcare-eligibility'),
    v = see(c);
  assert.equal(v.row.entry.cite, '62 P.S. § 1407(a)(11)');
  assert.equal(v.row.ogs, '');
  assert.equal(v.range, null);
  assert.doesNotMatch(v.row.grade || '', /^[FM]-/);
  assert.doesNotMatch(clean(v.max), /7 years|10 years/);
  assert.match(words(v) + clean(v.alerts.map(a => a.text).join(' ')), /does not grade/);
  assert.match(words(v) + clean(v.alerts.map(a => a.text).join(' ')), /attorney/);
  nowhere(
    await everywhere(caseOf([c], { prs: '0' })),
    /\$15,000|\$25,000|7 years maximum|F-3 \|/,
    '§ 1407(a)(11) borrows no felony figure',
  );
});
test('§ 1407: repayment with interest, up to three times, five-year state bar, and a separate federal exclusion', () => {
  const v = see(own('mcare-fraud-first', { mcarePrior: 'no' })),
    all = clean(
      v.consequences
        .map(m => m.rule.title + '. ' + m.rule.text + ' ' + m.rule.authority.map(a => a.cite).join('; '))
        .join(' | '),
    );
  assert.match(all, /repay/i);
  assert.match(all, /interest/);
  assert.match(all, /must also order a payment of up to three times/);
  assert.match(all, /1407\(b\)\(2\)/);
  assert.match(all, /five years from the (date of )?conviction|5 years from the (date of )?conviction/);
  assert.match(all, /1407\(b\)\(3\)/);
  assert.match(all, /42 U\.S\.C\. § 1320a-7/);
  const e = see(own('mcare-eligibility'));
  assert.ok(!e.consequences.some(m => /three times/.test(m.rule.text)));
});

test('§ 1407: the thirteen board schedules that name it reach the felony, and stay conditional for (a)(11)', () => {
  /* Read in 49 Pa. Code ch. 43b: the paragraph of each schedule that names 62 P.S. § 1407. */
  const named = [
      '43b.428(b)(3)',
      '43b.431(b)(3)',
      '43b.436(b)(3)',
      '43b.438(b)(3)',
      '43b.439(a)(2)',
      '43b.440(b)(2)',
      '43b.442(b)(3)',
      '43b.443(b)(3)',
      '43b.444(b)(3)',
      '43b.445(b)(3)',
      '43b.446(b)(3)',
      '43b.448(b)(2)',
      '43b.449(b)(2)',
    ].map(x => '49 Pa. Code § ' + x),
    boards = (key, facts) =>
      see(own(key, facts))
        .consequences.filter(m => /^lic-.*-schedule$/.test(m.rule.id))
        .map(m => [clean(m.rule.authority[0].cite), m.status]);
  for (const [key, facts, status] of [
    ['mcare-fraud-first', { mcarePrior: 'no' }, 'yes'],
    ['mcare-fraud-repeat', { mcarePrior: 'yes' }, 'yes'],
    ['mcare-eligibility', {}, 'depends'],
  ])
    assert.deepEqual(
      boards(key, facts).sort(),
      named.map(x => [x, status]),
      key,
    );
});
test('points that no decision settles stay conditional: “welfare fraud,” and a summary offense as a “criminal offense”', () => {
  const rule = (v, id) => v.consequences.find(m => m.rule.id === id);
  /* 49 C.F.R. § 1572.103(b)(2)(iii) excludes welfare fraud. Whether that takes in fraud by a provider is open. */
  const t = rule(see(own('mcare-fraud-first', { mcarePrior: 'no' })), 'transport-twic-interim-depends');
  assert.equal(t.status, 'depends');
  /* 42 U.S.C. § 1320a-7(a)(2) with 42 C.F.R. § 1001.101(b). */
  const summary = { publicIntent: 'yes', harmIntent: 'no', persisted: 'no' },
    at = careLink => rule(see(own('disorderly-fighting', { ...summary, careLink })), 'health-any-offense');
  assert.equal(at('yes').status, 'depends');
  assert.match(
    clean(at('yes').needs),
    /a summary offense is a “criminal offense”.*no decision on a summary offense was checked/,
  );
  assert.equal(at('no'), undefined, 'no tie to patient care, no such exclusion');
  /* The same words on a misdemeanor leave no such doubt. */
  const m3 = rule(see(charge(982, { publicIntent: 'yes', harmIntent: 'yes', careLink: 'yes' })), 'health-any-offense');
  assert.equal(m3.status, 'yes');
});

/* ---- 18 Pa.C.S. § 2904 ---- */
const LOW = {
  custodian: 'parent',
  alarm: 'no',
  custodyHours: '24',
  goodCause: 'yes',
  paOrder: 'yes',
  paCustody: 'yes',
  paResident: 'yes',
  leftPa: 'no',
};
const F3 = { grade: 'F-3', ogs: '9', range: '3 to 6 months', max: '7 years', fine: 'Up to $15,000' },
  M2 = { grade: 'M-2', ogs: '7', range: '24 months (2 years) of probation', max: '2 years', fine: 'Up to $5,000' },
  F2 = { grade: 'F-2', ogs: '12', range: '9 to less than 12 months', max: '10 years', fine: 'Up to $25,000' };
test('§ 2904(c)(2): exactly 24 hours qualifies for M-2, and any longer time does not', () => {
  for (const id of [204, 205]) {
    assert.deepEqual(figures(see(charge(id, LOW))), M2, 'exactly 24.0 hours');
    assert.deepEqual(figures(see(charge(id, { ...LOW, custodyHours: '1' }))), M2);
    assert.deepEqual(figures(see(charge(id, { ...LOW, custodyHours: '24.1' }))), F3, 'over 24 hours');
    assert.deepEqual(figures(see(charge(id, { ...LOW, custodyHours: '25' }))), F3);
    assert.deepEqual(others(see(charge(id, LOW))), []);
  }
});
test('§ 2904(c)(2): without any one condition the offense is F-3', () => {
  for (const [k, no] of [
    ['goodCause', 'no'],
    ['paOrder', 'no'],
    ['paCustody', 'no'],
    ['paResident', 'no'],
    ['leftPa', 'yes'],
  ]) {
    const v = see(charge(204, { ...LOW, [k]: no }));
    assert.deepEqual(figures(v), F3, k);
    assert.deepEqual(others(v), [], k);
    /* An unknown condition leaves both grades. */
    const u = see(charge(204, { ...LOW, [k]: '' }));
    assert.deepEqual([u.row.grade, ...others(u)].sort(), ['F-3', 'M-2'], k + ' unknown');
  }
  const h = see(charge(204, { ...LOW, custodyHours: '' }));
  assert.deepEqual([h.row.grade, ...others(h)].sort(), ['F-3', 'M-2'], 'hours unknown');
});
test('§ 2904(c)(1): F-2 needs a person who is no parent, and serious alarm known or recklessly disregarded', () => {
  const far = { ...LOW, custodian: 'none', alarm: 'yes', custodyHours: '30', goodCause: 'no' };
  for (const id of [201, 203, 205]) assert.deepEqual(figures(see(charge(id, far))), F2, String(id));
  assert.deepEqual(figures(see(charge(203, { ...far, alarm: 'no' }))), F3);
  assert.deepEqual(figures(see(charge(202, { ...far, custodian: 'parent' }))), F3);
  /* “Other lawful custodian” does not say whether the person stood in a parent's place. */
  const o = see(charge(203, { ...far, custodian: 'other' }));
  assert.deepEqual([o.row.grade, ...others(o)].sort(), ['F-2', 'F-3']);
  /* Nothing answered: every grade is still open, and the line that was chosen leads. */
  const u = see(charge(205));
  assert.deepEqual(figures(u), M2);
  assert.deepEqual(others(u).sort(), ['F-2', 'F-3']);
});
test('§ 2904: a defense is told apart from the grade, and registration turns on neither the grade nor the hours', () => {
  const v = see(charge(203, { ...LOW, goodCause: 'no' })),
    t = words(v);
  assert.match(t, /defense/);
  assert.match(t, /§ 2904\(b\)/);
  assert.equal(v.row.grade, 'F-3');
  for (const hours of ['24', '25'])
    for (const [custodian, tier] of [
      ['parent', false],
      ['none', true],
    ]) {
      const x = see(charge(203, { ...LOW, custodyHours: hours, custodian }));
      assert.equal(
        x.consequences.some(m => m.rule.area === 'registration' && m.status === 'yes'),
        tier,
        custodian + ' ' + hours,
      );
    }
});
test('§ 2904: the shown words name every condition, and the printed ones stay for audit', () => {
  const v = see(charge(204));
  assert.match(clean(v.title.join(' ')), /24 hours or less/);
  assert.match(clean(v.title.join(' ')), /Pennsylvania custody order/);
  assert.doesNotMatch(clean(v.title.join(' ')), /under 24 hours/);
  assert.match(v.row.entry.desc, /<24 hrs/);
  assert.equal(
    Engine.getIndex().list[204].desc,
    'Interfere with custody of children-good cause/time <24 hrs. (parent/guardian)',
  );
});

/* ---- 18 Pa.C.S. § 5503 ---- */
test('§ 5503(a)(1) says fighting, and the printed “frightening” is kept as printed', async () => {
  const v = see(charge(982));
  assert.match(clean(v.title.join(' ')), /[Ff]ighting/);
  assert.doesNotMatch(clean(v.title.join(' ')), /frighten/i);
  assert.match(v.row.entry.desc, /frightening/);
  for (const q of ['fighting', 'disorderly conduct fighting', 'disorderly conduct frightening'])
    assert.equal(find(q).results[0].e.id, 982, q);
  const said = await everywhere(caseOf([charge(982)], { prs: '0' }));
  for (const k of ['plea', 'short', 'client']) assert.doesNotMatch(said[k], /[Ff]rightening/, k);
});
test('§ 5503(b): M-3 with intent to cause substantial harm or persistence after a warning, otherwise a summary offense', () => {
  const M3 = { grade: 'M-3', ogs: '5', range: '12 months of probation', max: '1 year', fine: 'Up to $2,500' },
    at = f => see(charge(982, { publicIntent: 'yes', ...f }));
  assert.deepEqual(figures(at({ harmIntent: 'yes', persisted: 'no' })), M3);
  assert.deepEqual(figures(at({ harmIntent: 'no', persisted: 'yes' })), M3);
  assert.deepEqual(others(at({ harmIntent: 'no', persisted: 'yes' })), []);
  const s = at({ harmIntent: 'no', persisted: 'no' });
  assert.deepEqual(figures(s), SUMMARY90);
  assert.deepEqual(others(s), []);
  const u = at({});
  assert.deepEqual(figures(u), M3);
  assert.deepEqual(others(u), ['Summary']);
  const alt = k => u.solo.rows.find(r => r.key === k).alts.map(a => clean(a.both || a.together));
  assert.deepEqual(alt('maximum'), ['90 days']);
  assert.deepEqual(alt('fine'), ['Up to $300']);
  assert.match(clean(u.ranges.map(b => b.range.words).join()), /No guideline range/);
  /* From the summary line the same facts lead back to the listed one. */
  assert.deepEqual(figures(see(own('disorderly-fighting', { publicIntent: 'yes', harmIntent: 'yes' }))), M3);
});
test('§ 5503(a): every branch needs intent to cause, or a reckless risk of, public inconvenience, annoyance or alarm', () => {
  for (const id of [982, 983, 984, 985]) {
    const v = see(charge(id, { publicIntent: 'no', harmIntent: 'yes' }));
    assert.equal(v.range, null);
    assert.equal(v.consequences.length, 0);
    assert.ok(v.alerts.some(a => /public inconvenience, annoyance or alarm/.test(clean(a.text))));
  }
  assert.match(words(see(charge(982))), /public inconvenience, annoyance or alarm/);
});

/* ---- 18 Pa.C.S. § 3929 ---- */
const retail = f => see(own('retail-theft-summary', { retailKind: 'ordinary', retailOffense: '1', ...f }));
test('§ 3929(b)(1): a first retail theft is a summary offense at $149.99 and M-1 at $150', () => {
  assert.deepEqual(figures(retail({ retailValue: '149.99' })), SUMMARY90);
  assert.deepEqual(others(retail({ retailValue: '149.99' })), []);
  const M1 = {
    grade: 'M-1',
    ogs: '7',
    range: '24 months (2 years) of probation',
    max: '5 years',
    fine: 'Up to $10,000',
  };
  assert.deepEqual(figures(retail({ retailValue: '150' })), M1);
  assert.deepEqual(figures(retail({ retailValue: '150.00', retailOffense: '2' })), M1);
  assert.deepEqual(figures(retail({ retailValue: '1000.00' })), M1);
  const F = {
    grade: 'F-3',
    ogs: '7',
    range: '24 months (2 years) of probation',
    max: '7 years',
    fine: 'Up to $15,000',
  };
  assert.deepEqual(figures(retail({ retailValue: '1000.01' })), F);
  assert.deepEqual(figures(retail({ retailValue: '10', retailOffense: '3' })), F);
  assert.deepEqual(figures(retail({ retailValue: '149.99', retailOffense: '2' })), {
    grade: 'M-2',
    ogs: '5',
    range: '12 months of probation',
    max: '2 years',
    fine: 'Up to $5,000',
  });
});
test('§ 3929(b)(1)(v): a firearm or a motor vehicle is F-3 at any price, even the first time', () => {
  for (const retailKind of ['firearm', 'vehicle']) {
    const v = retail({ retailKind, retailValue: '50' });
    assert.equal(v.row.grade, 'F-3', retailKind);
    assert.equal(v.row.ogs, '7');
    assert.equal(clean(v.max), '7 years');
    assert.ok(
      v.alerts.some(a => /answers/i.test(clean(a.text))),
      'the change of line is said',
    );
  }
});
test('§ 3929: an unknown value, count or kind leaves each grade it could bring, and an ARD does not settle the count', () => {
  assert.deepEqual(others(retail({ retailValue: '' })).sort(), ['F-3', 'M-1']);
  assert.deepEqual(others(retail({ retailValue: '149.99', retailOffense: '' })).sort(), ['F-3', 'M-2']);
  assert.deepEqual(others(retail({ retailValue: '149.99', retailKind: '' })), ['F-3']);
  const a = retail({ retailValue: '149.99', retailOffense: 'ard' });
  assert.deepEqual([a.row.grade, ...others(a)].sort(), ['M-2', 'Summary']);
  assert.match(words(a), /Shifflett/);
  /* Nothing answered at all: the summary offense that was chosen, and every other grade beside it. */
  assert.deepEqual(others(see(own('retail-theft-summary'))).sort(), ['F-3', 'M-1', 'M-2']);
  assert.match(words(see(own('retail-theft-summary'))), /disaster/);
});

/* ---- 75 Pa.C.S. §§ 1543, 3736 ---- */
test('§ 1543(a): first $200 and no jail, then the repeat branches of § 6503', () => {
  const a = see(own('suspended-first'));
  assert.equal(a.row.grade, 'Summary');
  assert.equal(clean(a.fine), '$200');
  assert.match(clean(a.max), /^No jail/);
  assert.equal(a.range, null);
  assert.match(words(a), /6502\(c\)/);
  assert.match(words(a), /\$50/);
  assert.match(words(a), /1543\.1/);
  const b = see(own('suspended-repeat'));
  assert.equal(clean(b.fine), '$200 to $1,000');
  assert.equal(clean(b.max), '6 months');
  assert.match(words(b), /fine, .*jail.* or both|or both/);
  const c = see(own('suspended-sixth'));
  assert.equal(clean(c.fine), 'At least $1,000');
  assert.equal(clean(c.max), '6 months');
  assert.equal(clean(c.min.text), '30 days');
});
test('§ 1543(b)(1), (1.1): the figures since December 22, 2025, and the ones before', () => {
  const at = (key, offenseDate) => {
    const v = see(own(key, { offenseDate }));
    return [clean(v.fine), clean(v.max), clean(v.min.text)];
  };
  assert.deepEqual(at('suspended-dui-first', '2025-12-22'), ['$500', '60 days', '60 days']);
  assert.deepEqual(at('suspended-dui-first', '2025-12-21'), ['$500', '90 days', '60 days']);
  assert.deepEqual(at('suspended-dui-second', '2025-12-22'), ['$1,000', '90 days', '90 days']);
  assert.deepEqual(at('suspended-alcohol-first', '2025-12-22'), ['$1,000', '90 days', '90 days']);
  /* Before that day the jail terms of these two were held invalid: Commonwealth v. Eid, 249 A.3d 1030 (Pa. 2021); Commonwealth v. Jackson, 271 A.3d 1286 (Pa. Super. 2022). */
  for (const key of ['suspended-dui-second', 'suspended-alcohol-first']) {
    const v = see(own(key, { offenseDate: '2025-12-21' }));
    assert.equal(clean(v.fine), '$1,000', key);
    assert.match(clean(v.max), /^No jail/, key);
    assert.doesNotMatch(clean(v.min.text), /90 days/, key);
    assert.match(words(v), /attorney/, key);
    assert.match(words(v), key === 'suspended-dui-second' ? /Jackson/ : /Eid/);
  }
  /* A flat term is not called longer than half of its own maximum. Before December 22, 2025 the 60-day minimum was. */
  assert.doesNotMatch(words(see(own('suspended-dui-first', { offenseDate: '2025-12-22' }))), /longer than half/);
  assert.match(words(see(own('suspended-dui-first', { offenseDate: '2025-12-22' }))), /9756\(c\.2\)/);
  assert.match(words(see(own('suspended-dui-first', { offenseDate: '2025-12-21' }))), /longer than half/);
  /* No date: the present figures, and the earlier ones beside them. */
  const u = see(own('suspended-dui-first'));
  assert.equal(clean(u.max), '60 days');
  assert.match(
    clean(
      u.solo.rows
        .find(r => r.key === 'maximum')
        .alts.map(a => a.both || a.together)
        .join(),
    ),
    /90 days/,
  );
  assert.ok(M.asksOf(u).includes('offenseDate'));
  /* The third violation is the Commission's own line, unchanged. */
  assert.equal(see(charge(1759)).row.grade, 'M-3');
});
test('§ 3736: $200, no jail, no range, and a six-month suspension on the certified record', () => {
  const v = see(own('reckless-driving'));
  assert.equal(v.row.grade, 'Summary');
  assert.equal(clean(v.fine), '$200');
  assert.match(clean(v.max), /^No jail/);
  assert.equal(v.range, null);
  const lic = v.consequences.filter(m => m.rule.subject === 'license');
  assert.equal(lic.length, 1);
  assert.equal(lic[0].status, 'yes');
  assert.match(clean(lic[0].rule.title + ' ' + lic[0].rule.text), /six months|6 months|6-month/);
  assert.match(clean(lic[0].rule.text), /certified record/);
  assert.ok(lic[0].rule.authority.some(a => /1532\(b\)\(1\)/.test(a.cite)));
});

/* ---- the case, the offer and the outputs ---- */
test('totals: a summary offense adds its own fine and jail, and nothing to the guideline range', () => {
  /* DUI, second offense, highest rate: 5 years, at least 90 days, $1,500 to $10,000. With § 1543(b)(1), first: 60 days and $500. With reckless driving: $200. */
  const when = { offenseDate: '2026-01-05' },
    v = M.caseView(
      caseOf([charge(2034, when), own('suspended-dui-first', when), own('reckless-driving', when)], { prs: '0' }),
    ),
    get = k => row(v, k);
  assert.equal(clean(get('fine').both), '$2,200 to $10,700');
  assert.equal(clean(get('maximum').together), '5 years');
  assert.match(clean(get('maximum').apart), /^5 years (plus|and) 60 days$/);
  assert.equal(clean(get('minimum').together), '90 days');
  assert.match(clean(get('minimum').apart), /150 days/);
  assert.equal(clean(get('range').together), '3 to 6 months');
  assert.equal(clean(get('range').apart), '3 to 6 months');
  assert.match(clean(get('range').gaps.join(' ')), /[Cc]harges 2 and 3: .*summary offense/);
  assert.doesNotMatch(
    clean(v.totals.rows.flatMap(r => r.gaps).join(' ')),
    /another offense|Set that score|Choose a prior record score/,
  );
});
test('offer: a summary outcome keeps its figures and consequences beside the felony it replaces', () => {
  const s = caseOf([charge(595)], {
      prs: '0',
      offer: [
        {
          ...own('retail-theft-summary', { retailKind: 'ordinary', retailOffense: '1', retailValue: '149.99' }),
          uid: 'o1',
        },
      ],
      side: 'offer',
    }),
    v = M.caseView(s, 'offer'),
    d = M.compareView(s),
    f = k => d.figures.find(x => x.key === k);
  assert.equal(v.live.length, 1);
  assert.ok(v.consequences.length > 0, 'a summary conviction still has consequences');
  assert.ok(!v.consequences.some(m => m.rule.area === 'firearms' && m.status === 'yes'));
  assert.equal(clean(f('maximum').b.one), '90 days');
  assert.equal(clean(f('fine').b.one), 'Up to $300');
  const range = f('range') || f('probation');
  assert.match(clean(range.b.one), /No guideline range/);
});
test('every output says that a summary offense has no guideline range, and prints no empty score', async () => {
  for (const c of [
    own('retail-theft-summary', { retailKind: 'ordinary', retailOffense: '1', retailValue: '149.99' }),
    own('suspended-dui-first', { offenseDate: '2026-01-05' }),
    own('reckless-driving', { offenseDate: '2026-01-05' }),
  ]) {
    const said = await everywhere(caseOf([c], { prs: '0' }));
    for (const k of ['plea', 'short', 'full', 'client'])
      assert.match(said[k], /summary offense/i, c.spec.own + ' ' + k);
    for (const k of ['short', 'full', 'client']) assert.match(said[k], /[Nn]o guideline range/, c.spec.own + ' ' + k);
    nowhere(said, /OGS (?:\||PRS|$)|undefined|null|NaN|Set that score|score of the underlying/, c.spec.own);
    nowhere(said, /0 months/, c.spec.own);
  }
});
test('every output marks an unlisted score as provisional', async () => {
  for (const c of [
    own('clearance-notice', { willful: 'yes', noticeTimely: 'no' }),
    own('mcare-fraud-first', { mcarePrior: 'no' }),
  ]) {
    const said = await everywhere(caseOf([c], { prs: '0' }));
    for (const k of ['detail', 'short', 'full']) assert.match(said[k], /[Pp]rovisional/, c.spec.own + ' ' + k);
    assert.match(
      said.client,
      /stand-in|not (?:on|in) the (?:state’s )?list|does not (?:name|list) this/i,
      c.spec.own + ' client',
    );
  }
});
test('a charge that the answers rule out is not in any total or list of consequences', async () => {
  const s = caseOf([charge(596), own('clearance-notice', { willful: 'no' })], { prs: '0' }),
    said = await everywhere(s);
  nowhere(
    { totals: said.totals, short: said.short, client: said.client },
    /3 years|\$7,500/,
    'the second charge adds nothing',
  );
});

test('a charge that the answers rule out prints no figure anywhere, and the plea page says why', async () => {
  const c = own('clearance-notice', { willful: 'no' }),
    v = see(c),
    { detail, ...said } = await everywhere(caseOf([c], { prs: '0' }));
  assert.deepEqual([clean(v.max), clean(v.fine), v.range], ['None', 'None', null]);
  assert.match(detail, /this is no crime on the facts entered/);
  nowhere(
    said,
    /Maximum is none|Fine: none|Up to \$2,500|\b1 year\b|\bOGS\b|undefined/,
    'a failure that was not willful',
  );
  assert.match(said.plea, /On the facts entered this is no crime, so there is no range to name/);
  for (const k of ['short', 'full']) assert.match(said[k], /this is no crime on the facts entered/, k);
  assert.match(said.client, /On the facts your lawyer entered, this is not a crime/);
});
test('while the answer is open, the condition stands beside the figures', async () => {
  const v = see(own('clearance-notice')),
    only = M.notesFor(v, true).find(n => /^These figures apply only if/.test(n.text));
  assert.ok(only.key && !only.stop, 'a note beside the figures');
  assert.match(clean(only.text), /only if the failure was willful and no written notice was given within 72 hours/);
  const said = await everywhere(caseOf([own('clearance-notice')], { prs: '0' }));
  for (const k of ['detail', 'short', 'full']) assert.match(said[k], /apply only if the failure was willful/, k);
  assert.match(said.client, /only if/i);
});

/* ---- a consequence that only another possible grade brings ---- */
test('a rule that other possible grades bring names every one of them, for the lawyer and for the client', async () => {
  const v = see(own('retail-theft-summary')),
    needs = id => clean(v.consequences.find(m => m.rule.id === id).needs);
  assert.equal(needs('civ-jury-pa'), 'the offense is graded above a summary offense');
  assert.equal(needs('fa-fed-g1'), 'the offense is a first-degree misdemeanor or a third-degree felony');
  assert.match(needs('civ-voting-felony'), /^the amount was more than \$1,000, .* third or later offense, and /);
  const { client } = await everywhere(caseOf([own('retail-theft-summary')], { prs: '0' }));
  assert.match(client, /If this is graded above a summary offense, you cannot serve on a Pennsylvania jury/);
  assert.match(client, /If this is graded as a first-degree misdemeanor or a third-degree felony, under federal law/);
  assert.match(client, /If this is graded as a third-degree felony, you cannot vote while/);
  /* First offense, $149.99, ordinary merchandise: a summary offense and nothing else, so none of them is left. */
  const sure = see(own('retail-theft-summary', { retailKind: 'ordinary', retailOffense: '1', retailValue: '149.99' }));
  for (const id of ['civ-jury-pa', 'fa-fed-g1', 'civ-voting-felony', 'civ-dna-m2', 'cost-dna-m2'])
    assert.ok(!has(sure, id), id);
});
test('DNA sample, 44 Pa.C.S. § 2303: one line however many grades bring it, and certain where every possible grade does', async () => {
  const dna = v => v.consequences.filter(m => m.rule.title === 'Must give a DNA sample');
  /* First offense possible: a summary offense brings no sample, and M-2, M-1 and F-3 each do. */
  const open = dna(see(own('retail-theft-summary')));
  assert.equal(open.length, 1);
  assert.equal(open[0].status, 'depends');
  assert.equal(clean(open[0].needs), 'the offense is graded above a summary offense');
  const { client } = await everywhere(caseOf([own('retail-theft-summary')], { prs: '0' }));
  assert.match(client, /If this is graded above a summary offense, you must give a DNA sample/);
  /* A second offense is M-2, M-1 or F-3 by its price, and every one of those is on the list. */
  const second = dna(see(charge(596, { retailOffense: '2' })));
  assert.deepEqual(
    second.map(m => m.status),
    ['yes'],
  );
});
test('a fine with no jail term reads that way on the plea page', async () => {
  const said = await everywhere(caseOf([own('reckless-driving', { offenseDate: '2026-01-05' })], { prs: '0' }));
  assert.match(said.plea, /No jail term\. Fine: \$200\./);
  nowhere(said, /[Mm]aximum is no jail|0 months/, 'reckless driving');
});
test('sealing a summary record: five years, unless a serious conviction in the same case stops it', () => {
  const m = see(
    own('retail-theft-summary', { retailKind: 'ordinary', retailOffense: '1', retailValue: '149.99' }),
  ).consequences.find(m => m.rule.id === 'rc-summary-offense');
  assert.equal(m.status, 'depends');
  assert.match(clean(m.rule.text), /5 years after the judgment/);
  /* § 9122.3(b), “an otherwise qualifying conviction”. */
  assert.match(
    clean(m.rule.text),
    /punishable by 5 years or more, or for one listed in § 9122\.3\(a\), stops automatic sealing/,
  );
});

/* ---- rules that reach a summary offense ---- */
test('a rule reaches a summary offense only where it says so', () => {
  const v = see(own('reckless-driving')),
    r = see(own('retail-theft-summary', { retailKind: 'ordinary', retailOffense: '1', retailValue: '149.99' }));
  assert.ok(v.consequences.length && r.consequences.length);
  for (const x of [...v.consequences, ...r.consequences])
    assert.ok(
      x.rule.match.some(c => c.summary === true),
      x.rule.id + ' names summary offenses',
    );
  assert.ok(has(r, 'imm-retail-cimt') && has(r, 'civ-retail-theft'));
  assert.ok(has(v, 'habitual-offender'), '§ 3736 counts toward habitual offender status, 75 Pa.C.S. § 1542(b)');
  /* A first § 1543(a) violation: one more year of suspension on the certified record, § 1543(c)(1). */
  const s = see(own('suspended-first')).consequences.filter(m => m.rule.subject === 'license');
  assert.ok(s.length > 0);
  assert.match(clean(s.map(m => m.rule.text).join(' ')), /one-year|1 year|one more year|another year/);
});

/* ---- saved cases, lists and search ---- */
test('an own line survives saving, and one that a later version dropped does not break a case', () => {
  for (const e of Engine.ownLines()) {
    const n = M.lineName(e.id);
    assert.ok(n, e.id);
    assert.equal(M.lineId(n), e.id);
    const a = see({ ...charge(0), spec: { own: e.own } }),
      b = see({ ...charge(0), spec: { offense: e.id } });
    assert.deepEqual(figures(a), figures(b));
    assert.doesNotMatch(clean(a.title.join(' ')), /undefined|null/);
  }
  const lost = see(own('no-such-line'));
  assert.equal(lost.range, null);
  assert.doesNotThrow(() => M.caseView(caseOf([own('no-such-line'), charge(596)], { prs: '0' })));
});
test('search finds the new entries by section and by plain words, after any listed line', () => {
  const ids = q => find(q).results.map(r => r.e.id),
    first = q => ids(q)[0];
  for (const [q, id] of [
    ['23 Pa.C.S. 6344.3', 'own:clearance-notice'],
    ['23 Pa.C.S. § 6344.3(h)', 'own:clearance-notice'],
    ['62 P.S. 1407', 'own:mcare-fraud-first'],
    ['62 P.S. § 1407(a)(1)', 'own:mcare-fraud-first'],
    ['62 P.S. § 1407(a)(11)', 'own:mcare-eligibility'],
    ['medicaid fraud', 'own:mcare-fraud-first'],
    ['medical assistance fraud', 'own:mcare-fraud-first'],
    ['provider fraud', 'own:mcare-fraud-first'],
    ['reckless driving', 'own:reckless-driving'],
    ['75 Pa.C.S. § 3736', 'own:reckless-driving'],
    ['1543(a)', 'own:suspended-first'],
    ['1543(b)(1)(i)', 'own:suspended-dui-first'],
  ])
    assert.equal(first(q), id, q);
  for (const q of ['62 P.S. 1407', 'reckless driving', '1543(a)']) {
    const r = find(q);
    assert.ok(!r.citeNoMatch, q + ' is not called unknown');
    assert.ok(!(r.topics || []).includes('vehicle'), q);
  }
  /* Corrected by hand on December 27, 2026 [C01]: a search for retail theft starts with the first offense under $150, which is a summary offense, and its lines follow in the order of § 3929(b)(1). A felony line in front of it was read as the usual grade. */
  assert.equal(first('retail theft'), 'own:retail-theft-summary');
  /* Elsewhere a listed line comes first, and the summary offense follows. */
  for (const [q, own] of [
    ['disorderly conduct', 'own:disorderly-fighting'],
    ['driving while suspended', 'own:suspended-first'],
    ['1543', 'own:suspended-first'],
  ]) {
    const l = ids(q),
      at = l.indexOf(own);
    assert.equal(typeof l[0], 'number', q);
    assert.ok(at > 0, q);
    assert.ok(
      l.slice(at).every(x => typeof x === 'string'),
      q + ': own lines come last',
    );
  }
});
test('a listed assignment is used first: an own scored line gives way once the Commission lists the offense', () => {
  const listed = [{ id: 1, cite: '62 P.S. § 1407(a)', cls: 'F-3', ogs: '8', removed: 0 }],
    left = Engine.offered(listed).map(e => e.own);
  assert.ok(!left.includes('mcare-fraud-first'));
  assert.ok(left.includes('clearance-notice'));
  assert.ok(Engine.offered(Engine.getIndex().list).some(e => e.own === 'mcare-fraud-first'));
  /* None of the scored own lines stands beside a listed line today. The felony that § 3027(c)(1)(i)(B) and (C) make of a listed first or second offense is not a line to choose: only the answers on that listed line lead to it (review-40). */
  for (const e of Engine.ownLines().filter(e => e.ogs && !e.answered))
    assert.ok(!Engine.getIndex().list.some(x => !x.removed && x.cite === e.cite), e.cite);
  /* § 3929(a)(1), F-3: listed at 7. The default for a third-degree felony would be 9. */
  assert.equal(Engine.getIndex().list[595].ogs, '7');
});
test('omnibus table: F-1 over 20 years 22, other F-1 14, F-2 11, F-3 or unclassified felony 9, M-1 7, M-2 4, M-3 or unclassified misdemeanor 2', () => {
  const t = M.Logic.OMNIBUS.map(o => [o.cls, String(o.ogs)]);
  assert.deepEqual(
    t.map(x => x[1]),
    ['22', '14', '11', '9', '9', '7', '4', '2', '2'],
    JSON.stringify(t),
  );
});
test('the listing’s own departures are named on the charge', () => {
  /* § 303a.4(a)(3) gives §§ 2703.1, 3929.1(a), 30 § 5507(a) and 75 § 3723(a) the groups 3, 1, 2 and 2. */
  for (const [id, printed, rule] of [
    [119, 2, 3],
    [2406, 2, 1],
    [2650, 3, 2],
    [2672, 3, 2],
  ]) {
    const t = words(see(charge(id)));
    assert.match(t, new RegExp(`prior offense group ${printed}`), String(id));
    assert.match(t, new RegExp(`group ${rule}\\b`), String(id));
    assert.match(t, /303a\.4\(a\)\(3\)/, String(id));
    assert.equal(t.split('prior offense group ' + printed).length, 2, id + ': said once');
  }
  /* § 3723(a), M-1: the reference list prints 8 and the table gives 7. One note says so. */
  const notes = M.notesFor(see(charge(2670))).map(n => clean(n.text));
  assert.equal(notes.filter(n => /score (?:of )?8\b/.test(n) && /gives 7\b/.test(n)).length, 1);
  assert.equal(new Set(notes).size, notes.length);
  const m1 = words(see(charge(2405)));
  assert.match(m1, /listed at 5/);
  assert.match(m1, /open question/);
});
test('the matrix key and the grade picker say what a default score is for', () => {
  const read = f => fs.readFileSync(f, 'utf8').replace(/\s+/g, ' '),
    matrix = read('src/app/screens/Matrix.jsx'),
    charges = read('src/app/screens/Charges.jsx'),
    unlisted = read('src/app/screens/Unlisted.jsx'),
    text = read('src/engine/omnibus.mjs');
  assert.match(matrix, /longest minimum sentence the law allows, which is half (?:of )?the maximum/);
  /* Both screens show the same sentence, from one place. */
  assert.match(matrix, /<UnlistedScores \/>/);
  assert.match(charges, /<WhenUnlisted \/>/);
  assert.equal(unlisted.split('<Said n={ONLY_UNLISTED} />').length, 3);
  assert.match(text, /only for an offense that the Commission does not list\. A listed score always controls\./);
  assert.match(text, /303a\.11\(a\)/);
});
test('close', () => done());
