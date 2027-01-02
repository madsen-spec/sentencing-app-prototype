/* Repairs on promoting prostitution, on the fine by twice the gain, and on the limit of the points for a weapon. Every surface of a case is read at once: the screens, the sheets, the three reports and the comparison.
   Worked out by hand, never from the app:
   18 Pa.C.S. § 3027, from September 18, 2026. Subsection (a)(5) to (9): first offense M-2, second M-1, third F-3, (c)(1)(i)(D), (ii), (iii). Compulsion, (i)(B), or a spouse, child, ward or someone in the actor's care, (i)(C), makes any of them F-3.
     The Commission lists the first offense at score 4 and group 1, the second at 7 and group 3, the third at 9 and group 3. It lists nothing for the two grounds.
     An unlisted F-3 has score 9 and group 2 in the table of 204 Pa. Code § 303a.11(a), and group 3 under § 303a.4(a)(3)(iii)(B) in chapters 25 to 32 of Title 18. Section 3027 is in chapter 30.
     The points for a family or household member are 2, § 303a.3(b)(5)(iv), and a fact that the offense already counts adds none, § 303a.3(b)(3). So compulsion with them has 9 + 2 = 11, and the relationship 9.
     Since December 29, 2026 the app uses group 3 on these lines, and adds the points to compulsion only on a separate court finding that did not already set the grade (tests/legal-3-promoting.test.mjs). The expectations here follow both.
   Printed matrix, 204 Pa. Code § 303a.14, prior record score 1: 6 is 24 months of probation, 8 is 2 to 5 months, 9 is 4 to 7, 10 is 6 to 9, 11 is 8 to 11, 17 is 42 to 54, 20 is 60 to 72.
   18 Pa.C.S. §§ 1101, 1103, 1104: F-3 7 years and $15,000, M-1 5 years, M-2 2 years. */
import fs from 'node:fs';
import { test, assert, server, M, Engine, rules, list, charge, caseOf, flat, done } from './review/kit.mjs';
import { reader } from '../tools/words.mjs';
test.after(done);

const pages = await reader(server),
  NEW = { offense: '2026-10-01' },
  promo = (charges, o = {}) => caseOf(charges, { dates: NEW, ...o }),
  /* { page: all its words } */
  read = async state =>
    Object.fromEntries(
      Object.entries(await pages.surfaces(state)).map(([k, x]) => [k, flat([...x.seen, ...x.said].join(' '))]),
    ),
  /* The pages that a lawyer reads the figures of a case on, and the client's. */
  LAWYER = ['Case', 'Court view', 'Charge detail 1', 'Short report', 'Full report'],
  CLIENT = 'Client report',
  on = (said, names, re, why = '') =>
    names.forEach(n => assert.match(said[n], re, `${n} does not say it${why && ': ' + why}`)),
  nowhere = (said, re, why) => {
    for (const [n, t] of Object.entries(said)) {
      const hit = re.exec(t);
      assert.ok(!hit, `${why}: ${n} says “${hit && t.slice(Math.max(0, hit.index - 60), hit.index + 140)}”`);
    }
  },
  view = (id, facts = {}, o = {}) => M.caseView(promo([charge(id, facts)], o)).views[0],
  /* Every result for the range of one charge, the first one the app stands on. */
  scores = v => [
    [v.row.grade, v.row.ogs, flat(v.range.words)],
    ...v.ranges.map(r => [r.grade, r.ogs, flat(r.range.words)]),
  ],
  /* The first and the second offense under each of the paragraphs (5) to (9). */
  FIRST = [2732, 2735, 2738, 2741, 2744],
  SECOND = [2733, 2736, 2739, 2742, 2745],
  GROUNDS = [{ compelled: 'yes' }, { inCare: 'yes' }],
  group = v => M.pogText(v.row.entry.pog);

test('the lines used here are the ones that the tests name', () => {
  const at = id => list.find(e => e.id === id);
  for (const [l, cls, ogs, pog] of [
    [FIRST, 'M-2', '4', 'POG1'],
    [SECOND, 'M-1', '7', 'POG3'],
  ])
    l.forEach((id, i) =>
      assert.deepEqual(
        [at(id).cite, at(id).cls, at(id).ogs, at(id).pog, at(id).eff],
        [`18 Pa.C.S. § 3027(a)(${i + 5})`, cls, ogs, pog, '9/18/2026'],
      ),
    );
  assert.deepEqual(
    [at(2734).cite, at(2734).cls, at(2734).ogs, at(2734).pog],
    ['18 Pa.C.S. § 3027(a)(5)', 'F-3', '9', 'POG3'],
  );
});

/* ---- the prior offense group ---- */
/* This test had “2 or 3, open”. Now the app uses group 3, § 303a.4(a)(3)(iii)(B)(I), so the open group is gone and the default table is named for the score alone. */
test('a first or second offense that is F-3 on another ground has prior offense group 3, and the rule for it is named', async () => {
  for (const id of [...FIRST, ...SECOND])
    for (const facts of GROUNDS) assert.equal(group(view(id, facts)), '3', `${id} ${JSON.stringify(facts)}`);
  for (const [id, facts] of [
    [2732, { compelled: 'yes' }],
    [2732, { inCare: 'yes' }],
    [2733, { compelled: 'yes' }],
  ]) {
    const said = await read(promo([charge(id, facts)]));
    on(said, ['Charge detail 1', 'Short report', 'Full report'], /Prior offense group 3(?! or|, open)/);
    on(said, LAWYER.slice(1), /Gravity score 9 is the default for a third-degree felony, § 303a\.11\(a\)\./);
    on(
      said,
      LAWYER.slice(1),
      /Prior offense group 3 comes from § 303a\.4\(a\)\(3\)\(iii\)\(B\)\(I\), which covers third-degree felonies and first-degree misdemeanors in chapters 25 to 32 of Title 18\. Section 3027 is in chapter 30\./,
    );
    on(said, LAWYER.slice(1), /204 Pa\. Code §§ 303a\.3\(a\)\(4\), 303a\.4\(a\)\(3\)\(iii\)\(B\)\(I\), 303a\.11\(a\)/);
    nowhere(said, /prior offense group (?:2|is open)|2 or 3, open/i, 'the former group, or an open one');
    /* The client reads that the score is a default, and nothing of groups. */
    assert.doesNotMatch(said[CLIENT], /offense group|303a/);
  }
});
test('the group of every other line stays as it was: the listed ones of § 3027, and an own felony outside Title 18', () => {
  assert.equal(group(view(2732)), '1');
  assert.equal(group(view(2733)), '3');
  assert.equal(group(view(2734)), '3');
  /* 62 P.S. § 1407 is not in Title 18, so the default table alone speaks to it. */
  const fraud = M.caseView(caseOf([{ ...charge(0), spec: { own: 'mcare-fraud-first' } }])).views[0];
  assert.equal(group(fraud), '2');
});

/* ---- the first day ---- */
test('a felony ground of § 3027 has no figure for a day before September 18, 2026, whatever was answered first', () => {
  for (const id of [...FIRST, ...SECOND])
    for (const ground of GROUNDS)
      for (const [day, open] of [
        ['2025-06-01', false],
        ['2026-09-17', false],
        ['2026-09-18', true],
      ]) {
        const at = `${id} ${JSON.stringify(ground)} ${day}`,
          views = [
            /* The day of the count, before the answer and after it, and the day of the whole case. */
            M.caseView(caseOf([charge(id, { offenseDate: day, ...ground })])).views[0],
            M.caseView(caseOf([charge(id, { ...ground, offenseDate: day })])).views[0],
            M.caseView(caseOf([charge(id, ground)], { dates: { offense: day } })).views[0],
          ];
        for (const v of views) {
          assert.equal(!v.row.none, open, at);
          assert.equal(v.range ? flat(v.range.words) : null, open ? '4 to 7 months' : null, at);
          assert.equal(v.maxFull, open ? '7 years' : 'Not shown', at);
          if (!open) assert.deepEqual(M.asksOf(v), ['offenseDate'], at);
        }
      }
});
test('such a count says on every page that it is too early, as it does with nothing answered', async () => {
  for (const facts of [{}, ...GROUNDS]) {
    const said = await read(caseOf([charge(2732, facts)], { dates: { offense: '2026-09-17' } }));
    on(
      said,
      ['Charge detail 1', 'Full report'],
      /is for offenses from September 18, 2026 on\. Choose the listing for that day\./,
    );
    on(said, ['Case'], /Charge 1 is not calculated, because of the day of the offense\./);
    nowhere(said, /4 to 7 months|Up to \$15,000|Up to 7 years|OGS 9/, 'a figure of the later law for an earlier day');
  }
  /* The former line for that day, § 5902(b)(4), F-3 at score 8, still has its figures: 2 to 5 months at score 1. */
  const old = M.caseView(caseOf([charge(1038)], { dates: { offense: '2026-09-17' } })).views[0];
  assert.deepEqual([old.row.entry.cite, ...scores(old)[0]], ['18 Pa.C.S. § 5902(b)(4)', 'F-3', '8', '2 to 5 months']);
});
test('a line that only an answer reaches begins no earlier than the line that was chosen, and the change that began it names both', () => {
  const act = JSON.parse(fs.readFileSync('rules/changes.json', 'utf8')).changes.find(c => c.id === 'act-41-2026');
  const own = Engine.ownLines().filter(e => e.answered);
  assert.equal(own.length, 10);
  for (const e of own) {
    assert.equal(e.eff, '09/18/2026', e.id);
    assert.ok(act.lines.includes(e.id), e.id);
  }
});

/* ---- a family member and the two grounds ---- */
const FAMILY = { dv: 'admitted' },
  M2 = ['M-2', '6', '24 months (2 years) of probation'],
  /* On these lines only with a separate court finding. An admission leaves 9 in front, so each list below that had 11 first now has it second. */
  ELEVEN = ['F-3', '11', '8 to 11 months'],
  NINE = ['F-3', '9', '4 to 7 months'];
test('with a family member admitted, each ground has its own score, and what is open stands beside the figure', () => {
  for (const [compelled, inCare, want] of [
    ['', '', [M2, NINE, ELEVEN]],
    ['', 'no', [M2, NINE, ELEVEN]],
    ['no', '', [M2, NINE]],
    ['no', 'no', [M2]],
    /* The relationship makes the grade: 9. Compulsion with a separate finding could still bring 11. */
    ['', 'yes', [NINE, ELEVEN]],
    ['no', 'yes', [NINE]],
    /* Compulsion makes the grade: 9. An admission is no court finding, whatever is said of the relationship, so 11 stays open beside it. */
    ['yes', '', [NINE, ELEVEN]],
    ['yes', 'yes', [NINE, ELEVEN]],
    ['yes', 'no', [NINE, ELEVEN]],
  ])
    for (const id of FIRST)
      for (const facts of [
        { ...FAMILY, compelled, inCare },
        { inCare, compelled, ...FAMILY },
      ])
        assert.deepEqual(scores(view(id, facts)), want, `${id} ${JSON.stringify(facts)}`);
});
test('without the family points the two grounds have one score, so they stay one result', () => {
  const PLAIN = ['M-2', '4', '12 months of probation'];
  for (const dv of ['', 'no', 'alleged']) {
    assert.deepEqual(scores(view(2732, { dv })), [PLAIN, NINE], dv);
    const [r] = view(2732, { dv }).ranges;
    assert.match(r.if, /^the person compelled someone .+, or the person promoted the prostitution of a spouse/);
    for (const facts of [{ compelled: 'yes' }, { inCare: 'yes' }, { compelled: 'yes', inCare: 'yes' }])
      assert.deepEqual(
        scores(view(2732, { dv, ...facts })),
        /* With the relationship alone and no answer to the family question, compulsion and the points together stand beside it as open. The review of December 29 found that this result came or went with the order of the answers (tests/review-66.test.mjs). */
        dv !== 'no' && !facts.compelled ? [NINE, ELEVEN] : [NINE],
        dv + JSON.stringify(facts),
      );
  }
});
/* Either ground alone now brings 9, so the two are one result again. The other result is compulsion with a separate court finding. */
test('neither ground answered: every page gives 4 to 7 months to either ground and 8 to 11 to compulsion with a separate finding', async () => {
  const said = await read(promo([charge(2732, FAMILY)])),
    BY = '\\(§ 3027\\(c\\)\\(1\\)\\(i\\)\\)';
  on(said, ['Case'], new RegExp(`With compulsion and a separate family finding ${BY} 8 to 11 months`));
  on(
    said,
    ['Case'],
    new RegExp(`With compulsion, or a spouse, child, ward or someone in the person’s care ${BY} 4 to 7 months`),
  );
  on(
    said,
    ['Court view', 'Charge detail 1'],
    /With compulsion and a separate family finding \(F-3, OGS 11\) 8 to 11 months/,
  );
  on(
    said,
    ['Court view', 'Charge detail 1'],
    /With compulsion, or a spouse, child, ward or someone in the person’s care \(F-3, OGS 9\) 4 to 7 months/,
  );
  on(
    said,
    ['Short report', 'Full report'],
    new RegExp(
      `With compulsion and a separate family finding ${BY} F-3, OGS 11\\.[^F]*Fine Up to \\$15,000\\. Range 8 to 11 months\\.`,
    ),
  );
  on(
    said,
    ['Short report', 'Full report'],
    /F-3, OGS 9\. Maximum 7 years\. Fine Up to \$15,000\. Range 4 to 7 months\./,
  );
  on(
    said,
    [CLIENT],
    /If you forced someone into prostitution or into promoting it, and the judge separately finds that the other person was family or lived with you, and that is not what made the charge more serious: a minimum of 8 to 11 months/,
  );
  on(
    said,
    [CLIENT],
    /If you forced someone into prostitution or into promoting it, or the other person was your spouse or child, someone in your legal care, or anyone you were responsible for: a minimum of 4 to 7 months/,
  );
  nowhere(said, /With compulsion \(/, 'the points on compulsion with no finding');
  /* A rule that only a felony brings waits for either ground, in one sentence, as before. */
  const v = view(2732, FAMILY),
    waits = v.consequences.filter(m => m.branch).map(m => m.only);
  assert.ok(waits.length > 5);
  assert.deepEqual(
    [...new Set(waits)],
    [
      'the person compelled someone to engage in or promote prostitution, or the person promoted the prostitution of a spouse, child or ward, or of someone the person was responsible for',
    ],
  );
});
/* The caution said that an attorney has to settle whether both can count. Now the points count only on a separate court finding, so its place has the condition for the points, in the words of the result or of the note on the line. */
const CONDITION =
  /a separate court finding (?:that the victim was a family or household member(?:, which| and that)|that) did not already set the grade/;
test('both grounds proved: 9 and 11 stand side by side on every page, with the condition for 11', async () => {
  for (const facts of [
    { ...FAMILY, compelled: 'yes', inCare: 'yes' },
    { ...FAMILY, compelled: 'yes' },
  ]) {
    const said = await read(promo([charge(2732, facts)]));
    on(said, [...LAWYER, CLIENT], /8 to 11 months/);
    on(said, LAWYER, /With a separate family finding/);
    on(said, [...LAWYER, CLIENT], /4 to 7 months/);
    on(said, LAWYER.slice(1), CONDITION);
    on(
      said,
      [CLIENT],
      /If the judge separately finds that the other person was family or lived with you, and that is not what made the charge more serious: a minimum of 8 to 11 months/,
    );
    assert.doesNotMatch(said[CLIENT], /family points|OGS/);
  }
  /* A court finding with no relationship that could set the grade leaves nothing open: 11 alone. This was so for an admission. */
  const one = await read(promo([charge(2732, { dv: 'found', compelled: 'yes', inCare: 'no' })]));
  on(one, [...LAWYER, CLIENT], /8 to 11 months/);
  nowhere(one, /With a separate family finding|4 to 7 months, or/, 'an open point that is closed');
});
test('the relationship proved and compulsion open: the higher score is shown as open on every page', async () => {
  const said = await read(promo([charge(2732, { ...FAMILY, inCare: 'yes' })]));
  on(said, [...LAWYER, CLIENT], /4 to 7 months/);
  on(said, LAWYER, /With compulsion and a separate family finding/);
  on(said, [...LAWYER, CLIENT], /8 to 11 months/);
  on(said, LAWYER.slice(1), CONDITION);
  on(
    said,
    [CLIENT],
    /If you forced someone into prostitution or into promoting it, and the judge separately finds that the other person was family or lived with you, and that is not what made the charge more serious: a minimum of 8 to 11 months/,
  );
  assert.doesNotMatch(said[CLIENT], /family points|OGS/);
});
test('two counts: the order in which they were entered changes no name, no condition and no total', () => {
  /* What each result is called, whom it reaches by paragraph, and its totals. */
  const told = charges => {
      const v = M.caseView(promo(charges)),
        para = id => v.views.find(x => x.id === id).row.entry.cite.slice(-3);
      return v.totals.scenarios
        .map(s => [s.label, s.if, s.ids.map(para).sort().join(), s.maximum.both || s.maximum.apart])
        .sort((a, b) => (a.join() < b.join() ? -1 : 1));
    },
    COMPELLED = 'Compulsion',
    CARE = 'A spouse, child, ward or someone in the person’s care',
    EITHER = `${COMPELLED}, or ${CARE.replace('A', 'a')}`,
    /* Compulsion alone has one score with the relationship. The points need a separate court finding, and that result stands by itself. */
    POINTS = 'Compulsion and a separate family finding',
    names = l => l.map(([label, , to, most]) => [label, to, most]);
  for (const [a, b, want] of [
    /* Either ground on both counts: 7 + 7. Only the first count can have the points, and that result says nothing of the second: 7 + 2. */
    [
      FAMILY,
      {},
      [
        [POINTS, '(5)', '9 years'],
        [EITHER, '(5),(9)', '14 years'],
      ],
    ],
    /* The second count waits for the relationship alone, so what says compulsion says nothing of it: 7 + 2. */
    [
      FAMILY,
      { compelled: 'no' },
      [
        [CARE, '(5),(9)', '14 years'],
        [POINTS, '(5)', '9 years'],
        [EITHER, '(5)', '9 years'],
      ],
    ],
    /* Each count waits for another ground. Neither sentence may speak for both. */
    [
      { inCare: 'no' },
      { compelled: 'no' },
      [
        [CARE, '(9)', '9 years'],
        [COMPELLED, '(5)', '9 years'],
      ],
    ],
    /* The same ground open on both, or both grounds: one result. */
    [{}, {}, [[EITHER, '(5),(9)', '14 years']]],
  ]) {
    /* Nothing was gained, so no result but these is left. */
    const one = charge(2732, { ...a, gainStatus: 'none' }),
      two = charge(2744, { ...b, gainStatus: 'none' }),
      x = told([one, two]),
      y = told([two, one]);
    assert.deepEqual(names(x), want, JSON.stringify([a, b]));
    assert.deepEqual(x, y, JSON.stringify([a, b]));
  }
});

/* ---- twice the gain ---- */
/* 18 Pa.C.S. § 1101(8): “any higher amount equal to double the pecuniary gain derived from the offense by the offender.” It names no offense, so it reaches § 3027 as well as a theft. */
test('the card on fines says that twice the gain can be the limit, on a charge that asks for no gain too', async () => {
  /* It stands with the sources of the card. The words of the rule itself are the ones of 0.4.1. */
  const MORE =
      /18 Pa\.C\.S\. § 1101\(8\) \(for any Crimes Code offense the limit is twice the gain where that is more\)/,
    card = rules.find(r => r.id === 'fine-findings');
  assert.ok(card.authority.some(a => MORE.test(flat(a.cite))));
  /* § 3027(a)(9), and § 2701, a simple assault, where the app has no question for a gain. */
  for (const id of [2744, 109]) {
    const said = await read(promo([charge(id)]));
    on(said, ['Programs and supervision', 'Full report'], MORE);
  }
});
test('the gain is asked for on §§ 3027 and 5902, and twice a proven gain is the limit where it is more', async () => {
  const fine = (id, facts) => {
    const v = view(id, facts);
    return [v.fine, ...M.altsOf(v.solo, 'fine').map(a => `${M.altName(a)}: ${M.altText(a)}`)].map(flat);
  };
  for (const [facts, want] of [
    /* The ordinary limit stands first and the result beside it, as for a theft. An F-3 has $15,000. Twice $10,000 is $20,000, and twice $7,500 is no more than the ordinary limit. */
    [
      { gainStatus: 'proven', gain: '10000' },
      ['Up to $15,000', 'With a proven gain of $10,000, as entered (§ 1101(8)): Up to $20,000'],
    ],
    [{ gainStatus: 'proven', gain: '7500' }, ['Up to $15,000']],
    [
      { gainStatus: 'claimed', gain: '10000' },
      ['Up to $15,000', 'With a gain of $10,000, if it is proven (§ 1101(8)): Up to $20,000'],
    ],
    [{ gainStatus: 'none' }, ['Up to $15,000']],
    [{}, ['Up to $15,000', 'With a proven gain of more than $7,500 (§ 1101(8)): Up to twice the gain']],
  ]) {
    /* The third offense of (a)(9), and the first one with compulsion, in both orders of entry. */
    assert.deepEqual(fine(2746, { outRaiser: 'no', ...facts }), want, JSON.stringify(facts));
    assert.deepEqual(fine(2744, { compelled: 'yes', ...facts }), want, JSON.stringify(facts));
    assert.deepEqual(fine(2744, { ...facts, compelled: 'yes' }), want, JSON.stringify(facts));
  }
  /* § 5902(a)(1), M-3, $2,500. Twice $2,000 is $4,000. */
  assert.deepEqual(fine(2761, { gainStatus: 'proven', gain: '2000' }), [
    'Up to $2,500',
    'With a proven gain of $2,000, as entered (§ 1101(8)): Up to $4,000',
  ]);
  const said = await read(promo([charge(2744, { compelled: 'yes', gainStatus: 'proven', gain: '10000' })]));
  on(said, [...LAWYER, CLIENT], /Up to \$20,000/);
  /* A section with a fine of its own keeps it: patronizing, § 5902(e), and the former § 5902(b). */
  for (const id of [2548, 1037]) assert.ok(!M.asksOf(view(id)).includes('gainStatus'), String(id));
});

/* ---- the limit on the points for a weapon ---- */
/* 204 Pa. Code § 303a.3(b)(5)(i)(C)(VIII) leaves out an offense of which the weapon is an element. These twelve lines are about a weapon, and the app has said the limit beside the question alone. */
const ELEMENT = 'if the assault was committed with a deadly weapon; the weapon is then an element of this line.',
  ABOUT = 'to the weapon, device or explosive that the offense is about.',
  ARMED = [
    [117, '18 Pa.C.S. § 2703(a)(1)(ii)', ELEMENT],
    [118, '18 Pa.C.S. § 2703(a)(3)', ELEMENT],
    [4, '18 Pa.C.S. § 908.1(a)(1)', ABOUT],
    [5, '18 Pa.C.S. § 908.1(a)(2)', ABOUT],
    [6, '18 Pa.C.S. § 908.1(a)(2)', ABOUT],
    [2269, '18 Pa.C.S. § 908.1(a)(1)', ABOUT],
    [2270, '18 Pa.C.S. § 908.1(c)', ABOUT],
    [960, '18 Pa.C.S. § 5122(a)(1)', ABOUT],
    [961, '18 Pa.C.S. § 5122(a)(2)', ABOUT],
    [1187, '18 Pa.C.S. § 6161(a)', ABOUT],
    [1188, '18 Pa.C.S. § 6162(a)', ABOUT],
    [2576, '18 Pa.C.S. § 6302(a)', ABOUT],
  ],
  LIMIT = /points for a deadly weapon do not apply/,
  notes = (l, o) => M.caseView(promo(l, o)).notes.map(n => n.text);
test('each line that is about a weapon carries its limit while the points are open and once they are counted', () => {
  for (const [id, cite, words] of ARMED) {
    assert.equal(list.find(e => e.id === id).cite, cite);
    const said = facts => notes([charge(id, facts)]).filter(t => LIMIT.test(t));
    for (const facts of [
      {},
      { dw: 'possessed' },
      { dw: 'used', dwBasis: 'admitted' },
      { dw: 'used', dwBasis: 'found' },
      { dw: 'used', dwBasis: 'alleged' },
    ])
      assert.deepEqual(
        said(facts),
        ['The points for a deadly weapon do not apply ' + words],
        cite + JSON.stringify(facts),
      );
    /* A no, and the answer that the weapon already counts, leave nothing to limit. */
    for (const facts of [{ dw: 'no' }, { dw: 'used', dwBasis: 'counted' }]) assert.deepEqual(said(facts), [], cite);
  }
});
test('the limit stands on every page where the raise is announced or counted, and the figures stay', async () => {
  for (const [id, facts, ogs, range, words, plain] of [
    [
      118,
      {},
      '17',
      '42 to 54 months',
      ELEMENT,
      'A weapon does not raise the range if it is already part of this charge.',
    ],
    [
      118,
      { dw: 'used', dwBasis: 'admitted' },
      '20',
      '60 to 72 months',
      ELEMENT,
      'A weapon does not raise the range if it is already part of this charge.',
    ],
    [
      961,
      {},
      '8',
      '2 to 5 months',
      ABOUT,
      'The weapon, device or explosive that this charge is about does not raise the range.',
    ],
    [
      961,
      { dw: 'possessed', dwBasis: 'admitted' },
      '10',
      '6 to 9 months',
      ABOUT,
      'The weapon, device or explosive that this charge is about does not raise the range.',
    ],
  ]) {
    const v = view(id, facts);
    assert.equal(v.row.ogs, ogs);
    assert.ok(flat(v.range.words).startsWith(range), v.range.words);
    const said = await read(promo([charge(id, facts)]));
    for (const n of [...LAWYER]) assert.ok(said[n].includes(words), `${n}, line ${id} ${JSON.stringify(facts)}`);
    assert.ok(said[CLIENT].includes(plain), 'the client reads it in plain words');
    assert.doesNotMatch(said[CLIENT], /points for a deadly weapon|element of this line/);
  }
});
test('with several charges the limit names its own, in either order, and no other charge gets one', async () => {
  const ASSAULT = 98; // § 2702(a)(1), an assault that needs no weapon
  for (const [l, n] of [
    [[charge(ASSAULT), charge(118)], 2],
    [[charge(118), charge(ASSAULT)], 1],
  ]) {
    const state = promo(l),
      said = notes(l).filter(t => LIMIT.test(t));
    assert.deepEqual(said, [`On charge ${n}, the points for a deadly weapon do not apply ${ELEMENT}`]);
    const all = await read(state);
    on(
      all,
      ['Case', 'Court view', 'Short report', 'Full report'],
      new RegExp(`On charge ${n}, the points for a deadly weapon`),
    );
    on(
      all,
      [CLIENT],
      new RegExp(`On charge ${n}, a weapon does not raise the range if it is already part of the charge\\.`),
    );
  }
  /* An assault with no weapon in it, a theft, a retail theft that waits for what was taken, and a line for which the weapon is left out altogether. */
  for (const id of [ASSAULT, 430, 595, 99])
    for (const facts of [{}, { dw: 'used', dwBasis: 'admitted' }])
      assert.deepEqual(
        notes([charge(id, facts)]).filter(t => LIMIT.test(t)),
        [],
        String(id),
      );
});
