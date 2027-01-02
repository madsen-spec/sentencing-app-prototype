/* Repair item 7, last group [Z01, Z02, Z03, Z05, R18, R19, R20, R27]. What an answer on one count settles, and what no other count may take back.
   Exclusion from federal health care programs: 42 U.S.C. § 1320a-7(a)(2), (c)(3)(B), (G), (g), (i); 42 C.F.R. §§ 1001.101, 1001.102(a), (d), 1001.3001(a), 1001.3002, 1001.3005(a). Five years, ten after one earlier
     occasion, permanent after two. Occasions count, not counts, on any mandatory ground. OIG takes a request for reinstatement from 90 days before a set term ends.
   Promotion of prostitution: 18 Pa.C.S. § 3027(c)(1)(i)(B), (C), (D), (ii), (iii), from September 18, 2026. Compulsion, or a spouse, child, ward or someone in the actor's care, makes a first offense F-3.
     Printed matrix, score 1: OGS 4 is 12 months of probation, OGS 6 is 24 months of probation, OGS 7 is 1 to 4 months or RC, OGS 9 is 4 to 7 months or RC. 18 Pa.C.S. §§ 1101, 1103, 1104: F-3 7 years and $15,000, M-1 5 years and $10,000, M-2 2 years and $5,000.
     A fact that makes the grade adds no points: 204 Pa. Code § 303a.3(b)(3).
   Auctioneers: 63 P.S. § 734.26(a). Massage: 49 Pa. Code §§ 43b.404(a), 43b.435(a)(3), 43b.452. Educators: 24 P.S. §§ 2070.1b, 2070.9a(a)(2), 2070.9b, 2070.9c. A fourth DUI: 42 Pa.C.S. §§ 9721(a.1)(1)–(3), 9763(c). */
import {
  test,
  assert,
  M,
  Engine,
  rules,
  list,
  charge,
  caseOf,
  pages,
  everywhere,
  nowhere,
  flat,
  strings,
  done,
  server,
} from './review/kit.mjs';
import fs from 'node:fs';
test.after(done);
const Plain = await server.ssrLoadModule('/src/app/plain.js');
const plain = JSON.parse(fs.readFileSync('content/plain.json', 'utf8')),
  rule = id => rules.find(r => r.id === id),
  said = r => flat(strings([r.title, r.text, r.needs, r.duration, r.relief].filter(Boolean)).join(' ')),
  client = id => {
    const p = plain.rules[id];
    return typeof p === 'string' ? p : [p.say, ...(p.more || [])].join(' ');
  };

/* ---- Z01: one count's answer, and an open rule on another count ---- */
const CARE = { elder: true },
  /* § 5503(a)(1) M-3 and § 2701(a)(1) M-2. */
  FIGHT = 982,
  ASSAULT = 85,
  FOUND = { careLink: 'yes', earlierExclusions: 'more' },
  EXCLUDED = /^health-(?:any-offense|patient-abuse)$/,
  lines = v =>
    v.consequences
      .filter(m => EXCLUDED.test(m.rule.id))
      .flatMap(m =>
        (m.each || m.ids.map(id => ({ id, status: m.status }))).map(x => [
          x.id,
          m.rule.id,
          x.status,
          flat(m.rule.duration),
        ]),
      ),
  PERMANENT = /^Permanent, because of two or more earlier occasions/;
test('the lines used here are the ones the tests name', () => {
  const at = id => list.find(e => e.id === id);
  assert.match(at(FIGHT).cite + ' ' + at(FIGHT).cls, /§ 5503\(a\)\(1\) M-3/);
  assert.match(at(ASSAULT).cite + ' ' + at(ASSAULT).cls, /§ 2701\(a\)\(1\) M-2/);
  assert.match(at(428).cite, /§ 3921\(a\)/);
  for (const [n, cls] of [
    [2732, 'M-2'],
    [2733, 'M-1'],
    [2734, 'F-3'],
  ])
    assert.match(at(n).cite + ' ' + at(n).cls, new RegExp('§ 3027\\(a\\)\\(5\\) ' + cls));
});
const SECOND = [
  ['not known', {}, ['health-patient-abuse', 'depends', /^At least 5 years\. At least 10/]],
  ['yes', FOUND, ['health-patient-abuse', 'yes', PERMANENT]],
  [
    'yes, with the earlier occasions not known',
    { careLink: 'yes' },
    ['health-patient-abuse', 'yes', /^At least 5 years\. At least 10/],
  ],
  ['no', { careLink: 'no' }, null],
];
test('an exclusion that the answers establish on one count is never taken back by another count, in either order', () => {
  for (const [name, facts, want] of SECOND)
    for (const first of [true, false]) {
      const a = charge(FIGHT, FOUND),
        b = charge(ASSAULT, facts),
        v = M.caseView(caseOf(first ? [a, b] : [b, a], { profile: CARE })),
        [mine, other] = first ? [1, 2] : [2, 1],
        got = lines(v),
        own = got.filter(x => x[0] === mine),
        why = `charge ${other} ${name}, established count ${first ? 'first' : 'second'}`;
      assert.equal(own.length, 1, why);
      assert.deepEqual(own[0].slice(1, 3), ['health-any-offense', 'yes'], why);
      assert.match(own[0][3], PERMANENT, why);
      const theirs = got.filter(x => x[0] === other);
      assert.equal(theirs.length, want ? 1 : 0, why);
      if (want) {
        assert.deepEqual(theirs[0].slice(1, 3), want.slice(0, 2), why);
        assert.match(theirs[0][3], want[2], why);
      }
    }
});
test('the reports carry the established exclusion with its own charge and period', async () => {
  for (const [name, facts] of SECOND.map(x => x.slice(0, 2)))
    for (const first of [true, false]) {
      const a = charge(FIGHT, FOUND),
        b = charge(ASSAULT, facts),
        s = caseOf(first ? [a, b] : [b, a], { profile: CARE }),
        full = (await pages('full', s)).join(' '),
        sheet = (await pages('client', s)).join(' '),
        n = first ? 1 : 2,
        why = `${name}, ${first ? 'first' : 'second'}`;
      assert.match(full, /Mandatory exclusion from Medicare and Medicaid for patient abuse Applies/, why);
      assert.match(full, /Permanent, because of two or more earlier occasions/, why);
      /* The client hears it as sure, for life, and on the right charge. */
      const at = sheet.search(/If this had to do with neglect or abuse of someone receiving care/);
      assert.ok(at > 0, why);
      assert.match(sheet.slice(at, at + 420), new RegExp(`for life .*\\(charge ${n}\\)`), why);
      assert.doesNotMatch(sheet.slice(at, at + 420), /at least 5 years/, why);
    }
});
test('while nothing is answered, the rule named for the other count still speaks for both', () => {
  const v = M.caseView(caseOf([charge(FIGHT), charge(ASSAULT)], { profile: CARE }));
  assert.deepEqual(
    lines(v).map(x => x.slice(0, 3)),
    [[2, 'health-patient-abuse', 'depends']],
  );
  /* Its question stays on its own charge, so the answer can still be given there. */
  assert.ok(M.asksOf(v.live.find(x => x.id === 1)).includes('careLink'));
});
test('a summary offense with the tie answered keeps its own open question beside another count', () => {
  const v = M.caseView(
    caseOf(
      [
        charge(
          0,
          { publicIntent: 'yes', harmIntent: 'no', persisted: 'no', ...FOUND },
          { spec: { own: 'disorderly-fighting' } },
        ),
        charge(ASSAULT, FOUND),
      ],
      {
        profile: CARE,
      },
    ),
  );
  const mine = lines(v).find(x => x[0] === 1);
  assert.ok(mine, 'the summary count keeps its line');
  assert.equal(mine[2], 'depends');
  assert.match(mine[3], PERMANENT);
});
/* The exclusion in an offer: what the lawyer's comparison lists for it, and which list of the client's page carries it. */
const EXCLUSION = 'Mandatory exclusion from Medicare and Medicaid for patient abuse',
  numbered = l => l.map(([id, facts], i) => ({ ...charge(id, facts), uid: 'c' + (i + 1) })),
  offered = (filed, offer) => {
    const x = M.compareView({ ...caseOf(numbered(filed), { profile: CARE }), offer: numbered(offer) }),
      page = Plain.clientOffer(x, CARE),
      mine = l => l.filter(e => e.rules.some(id => EXCLUDED.test(id)));
    return {
      lawyer: ['gone', 'added', 'turned', 'still', 'may'].flatMap(k =>
        x.moved.flatMap(a => (a[k] || []).filter(t => /exclusion/i.test(t)).map(t => `${k}: ${t}`)),
      ),
      stays: x.stays.some(k => k.id === 'health'),
      client: ['gone', 'added', 'other', 'sure', 'maybe'].flatMap(k =>
        mine(page[k]).map(e => [k, e.status, flat(e.text)]),
      ),
    };
  };
test('an offer that drops only the open count ends no exclusion that the other count brings', () => {
  const o = offered(
    [
      [FIGHT, FOUND],
      [ASSAULT, {}],
    ],
    [[FIGHT, FOUND]],
  );
  assert.deepEqual(o.lawyer, []);
  assert.ok(o.stays, 'the comparison says that the exclusion turns on the facts of the offense');
  assert.equal(o.client.length, 1);
  assert.deepEqual(o.client[0].slice(0, 2), ['sure', 'yes']);
  assert.match(o.client[0][2], /you are barred for life/);
});
test('an offer that makes the exclusion sure says so on both sides of the table', () => {
  const o = offered([[ASSAULT, {}]], [[FIGHT, FOUND]]);
  assert.deepEqual(o.lawyer, [`turned: ${EXCLUSION} (Depends to Applies)`]);
  assert.equal(o.client.length, 1);
  assert.deepEqual(o.client[0].slice(0, 2), ['other', 'yes']);
  assert.match(o.client[0][2], /you are barred for life .* Without the offer, this could apply: .* at least 5 years/);
});
test('an offer to a charge whose tie to care is still open never says that the exclusion ends', () => {
  for (const [filed, offer, period] of [
    [FIGHT, ASSAULT, /at least 5 years/],
    [ASSAULT, FIGHT, /at least 5 years/],
  ]) {
    const o = offered([[filed, FOUND]], [[offer, {}]]);
    assert.deepEqual(o.lawyer, []);
    assert.ok(o.stays);
    assert.deepEqual(
      o.client.map(e => e[0]),
      ['other'],
    );
    assert.notEqual(o.client[0][1], 'yes');
    const [now, before] = o.client[0][2].split('Without the offer, this would apply: ');
    assert.match(now, period);
    assert.match(before, /you are barred for life/);
  }
});
test('the same exclusion goes by one name on every charge that an answer ties to care', () => {
  for (const id of [FIGHT, ASSAULT, 428]) {
    const m = M.charge(charge(id, FOUND), '0', { person: CARE }).consequences.filter(x => EXCLUDED.test(x.rule.id));
    assert.deepEqual(
      m.map(x => [x.rule.title, x.status]),
      [[EXCLUSION, 'yes']],
    );
  }
  /* Until then a charge that no rule names keeps the review card. */
  const open = M.charge(charge(FIGHT), '0', { person: CARE }).consequences.filter(x => EXCLUDED.test(x.rule.id));
  assert.deepEqual(
    open.map(x => [x.rule.title, x.status]),
    [['Any offense tied to patient neglect or abuse can bring exclusion', 'review']],
  );
});

/* ---- Z02: occasions, in the client's words ---- */
const MANDATORY = [
  'health-any-offense',
  'health-patient-abuse',
  'health-fraud-felony',
  'health-drug-felony',
  'mcare-federal-exclusion',
];
test('the client counts earlier times in court, not convictions, and hears that other grounds count', async () => {
  for (const id of MANDATORY) {
    const t = client(id);
    assert.doesNotMatch(t, /With one earlier conviction of this kind|With two, it is for life/, id);
    assert.match(t, /at least 5 years/, id);
    assert.match(t, /one earlier time.* at least 10 years/i, id);
    assert.match(t, /two or more earlier times.* for life/i, id);
    assert.match(t, /[Ss]everal charges .*(?:once|one time)/, id);
    assert.match(t, /other (?:kinds of )?crimes .*count/i, id);
    assert.match(t, /Ask your lawyer to check your earlier cases before you plead/, id);
    assert.match(t, /which (?:of these|period) (?:fits|applies)/, id);
  }
});
test('once the earlier occasions are answered, the client hears only the period that follows', async () => {
  const at = async earlier =>
      (
        await pages(
          'client',
          caseOf([charge(ASSAULT, { careLink: 'yes', earlierExclusions: earlier })], { profile: CARE }),
        )
      ).join(' '),
    part = t => {
      const i = t.search(/If the victim was someone receiving care/);
      return t.slice(i, i + 900);
    };
  const [none, one, more] = [part(await at('none')), part(await at('one')), part(await at('more'))];
  assert.match(none, /you are barred for at least 5 years/);
  assert.doesNotMatch(none, /at least 10 years|for life/);
  assert.match(one, /you are barred for at least 10 years/);
  assert.doesNotMatch(one, /at least 5 years|for life/);
  assert.match(more, /you are barred for life/);
  assert.doesNotMatch(more, /at least 5 years|at least 10 years/);
  /* Each says which earlier cases it counts, so a wrong entry can be caught, and none calls the entry checked. */
  assert.match(none, /This length assumes no earlier conviction that would make it longer/);
  assert.match(one, /This length counts one earlier time when you were convicted/);
  assert.match(more, /This counts two or more earlier times when you were convicted/);
  for (const t of [none, one, more]) assert.match(t, /Check that with your lawyer before you plead/);
  /* A permanent exclusion has no end at which to apply. */
  assert.doesNotMatch(more, /You must apply to be let back in/);
  for (const t of [none, one]) assert.match(t, /You must apply to be let back in/);
});

/* ---- R19: what counts as a conviction, and reinstatement ---- */
test('the federal exclusion says what counts as a conviction, and that reinstatement is a separate step', () => {
  const any = said(rule('health-any-offense'));
  assert.match(
    any,
    /judgment, a finding of guilt, an accepted guilty or no contest plea, or a program that withholds judgment/,
  );
  assert.match(any, /summary offense or a diversion/);
  assert.match(any, /any service for physical, mental or emotional needs, whoever pays/);
  for (const id of MANDATORY) {
    const r = rule(id),
      t = said(r);
    assert.match(flat(r.duration), /any mandatory ground/, id);
    assert.match(t, /separate step and does not happen by itself/, id);
    assert.match(t, /date in the notice/, id);
    assert.match(t, /90 days before/, id);
    assert.match(t, /reversed or vacated on appeal.*must be withdrawn, back to its first day/, id);
    assert.doesNotMatch(t, /is a ground for withdrawing/, id);
    assert.ok(
      r.authority.some(a => /1001\.3005/.test(a.cite)),
      id,
    );
  }
  /* No date to apply on after a permanent one. */
  const v = M.caseView(caseOf([charge(FIGHT, FOUND)], { profile: CARE })),
    m = v.consequences.find(x => x.rule.id === 'health-any-offense');
  assert.match(flat(m.rule.relief), /^A permanent exclusion has no end date/);
  assert.match(flat(m.rule.relief), /reversed or vacated on appeal/);
  assert.doesNotMatch(flat(m.rule.relief), /90 days before/);
});

/* ---- Z05: the auctioneer's filing answer ---- */
const AUCTION = { licensed: true, boards: ['auctioneers'] },
  FILING = {
    no: /No filing reported\. The § 26\(a\) record-filing condition remains open\. Check again for a certified or exemplified record\./,
    yes: /Filing reported\. Verify the record and date\. Review the offense analogy and Act 53 before advising on suspension or revocation\./,
    '': /Confirm whether the Board received a certified or exemplified copy\./,
  };
test('the auctioneer’s filing answer shows on the review card and in the reports, with the license term held the same', async () => {
  for (const licenseTerm of ['in', ''])
    for (const certified of ['no', 'yes', '']) {
      const s = caseOf([charge(428, { licenseTerm, certified })], { profile: AUCTION }),
        m = M.caseView(s).consequences.find(x => x.rule.id === 'lic-auctioneers-like'),
        full = (await pages('full', s)).join(' '),
        why = `term ${licenseTerm || 'unknown'}, filed ${certified || 'unknown'}`;
      assert.equal(m.status, 'review', why + ': the like offense and Act 53 stay a question');
      for (const [k, re] of Object.entries(FILING))
        for (const [where, t] of [
          ['card', flat(m.rule.text)],
          ['full report', full],
        ])
          assert.equal(re.test(t), k === certified, `${why}: ${where}, words for ${k || 'unknown'}`);
    }
  /* Outside the term the warning is left out, with its reason, whatever was filed. */
  const out = M.caseView(caseOf([charge(428, { licenseTerm: 'out', certified: 'yes' })], { profile: AUCTION }));
  assert.equal(
    out.consequences.find(x => x.rule.id === 'lic-auctioneers-like'),
    undefined,
  );
});

/* ---- R18, R20, R27: rule texts ---- */
test('massage therapy: the possible presumption for § 3027 needs a like offense and ends at five years', () => {
  const r = rule('lic-massage-schedule-3027'),
    t = said(r);
  assert.equal(r.status, 'review');
  assert.match(t, /compare the elements/i);
  assert.match(t, /former § 5902\(b\) and \(b\.1\)/);
  assert.match(t, /rebuttable presumption/);
  assert.match(flat(r.duration), /5 years after conviction/);
  assert.match(t, /After 5 years the offense is no longer treated as directly related/);
  assert.match(t, /individual/);
  assert.ok(r.authority.some(a => /43b\.452/.test(a.cite)));
  assert.ok(r.authority.some(a => /43b\.404/.test(a.cite)));
});
test('educators: the school’s report covers a charging paper and a plea, and conduct alone can bring discipline', () => {
  const t = said(rule('educator-other-discipline'));
  assert.match(t, /acquittal, diversion, dismissal or withdrawal/);
  assert.match(t, /arrest, indictment/);
  assert.match(t, /police criminal complaint/);
  assert.match(t, /criminal information/);
  assert.match(t, /guilty or no contest plea/);
  assert.match(t, /in writing/);
  assert.match(t, /within 15 days of discovery/);
  assert.match(t, /72-hour/);
  assert.ok(rule('educator-other-discipline').authority.some(a => /2070\.1b/.test(a.cite)));
});
test('a fourth DUI: no substitute for the jail minimum is promised, and three programs are tested on their own', () => {
  const r = rule('rp-dui-fourth'),
    t = said(r);
  assert.match(t, /number of earlier offenses/);
  assert.match(t, /first, second or third/);
  assert.match(t, /[Dd]o not promise/);
  for (const re of [/State Drug Treatment Program/, /State Motivational Boot Camp/, /RRRI minimum/])
    assert.match(t, re);
  assert.match(t, /§ 9721\(a\.1\)\(2\), \(3\)/);
  assert.doesNotMatch(t, /sentencing alternatives are allowed only if that statute permits them/);
  assert.match(r.note, /earlier/);
});

/* ---- Z03: a first or second promotion charge that is a third-degree felony ---- */
const DAY = { offense: '2026-12-23' },
  see = (id, facts = {}, prs = '1') => M.caseView(caseOf([charge(id, facts)], { prs, dates: DAY })).views[0],
  figures = v => ({
    grade: v.row.grade,
    ogs: v.row.ogs,
    range: v.range ? flat(v.range.words) : null,
    max: flat(v.max),
    fine: flat(v.fine),
  }),
  others = v => (v.info.branches || []).filter(b => b.family === 'grade').map(b => b.grade),
  M2 = { grade: 'M-2', ogs: '4', max: '2 years', fine: 'Up to $5,000' },
  M1 = { grade: 'M-1', ogs: '7', max: '5 years', fine: 'Up to $10,000' },
  F3 = { grade: 'F-3', ogs: '9', max: '7 years', fine: 'Up to $15,000' },
  bare = v => {
    const { range, ...rest } = figures(v);
    return rest;
  };
const PARAS = [2732, 2735, 2738, 2741, 2744].map(n => [n, M2]).concat([2733, 2736, 2739, 2742, 2745].map(n => [n, M1]));
test('§ 3027(a)(5) to (9): with nothing answered the filed grade leads, and the felony stands beside it', () => {
  for (const [id, want] of PARAS) {
    const v = see(id);
    assert.deepEqual(bare(v), want, String(id));
    assert.deepEqual(others(v), ['F-3'], String(id));
    assert.deepEqual(
      M.asksOf(v).filter(k => ['compelled', 'inCare'].includes(k)),
      ['compelled', 'inCare'],
      String(id),
    );
  }
  const v = see(2732),
    felony = v.info.branches.find(b => b.family === 'grade');
  assert.match(flat(strings(felony).join(' ')), /compelled/);
  assert.match(flat(strings(felony).join(' ')), /spouse, child or ward/);
});
test('either ground makes a first or second offense F-3, at score 9, and only both answers of no rule it out', () => {
  for (const [id, want] of PARAS) {
    for (const facts of [
      { compelled: 'yes' },
      { inCare: 'yes' },
      { compelled: 'yes', inCare: 'no' },
      { compelled: 'no', inCare: 'yes' },
      { compelled: 'yes', inCare: 'yes' },
    ]) {
      const v = see(id, facts);
      assert.deepEqual(bare(v), F3, id + ' ' + JSON.stringify(facts));
      assert.deepEqual(others(v), [], id + ' ' + JSON.stringify(facts));
      assert.match(flat(v.range.words), /^4 to 7 months/, id + ' at score 1');
    }
    for (const facts of [{ compelled: 'no' }, { inCare: 'no' }]) {
      const v = see(id, facts);
      assert.deepEqual(bare(v), want, id + ' one ground still open');
      assert.deepEqual(others(v), ['F-3'], id + ' one ground still open');
    }
    const no = see(id, { compelled: 'no', inCare: 'no' });
    assert.deepEqual(bare(no), want);
    assert.deepEqual(others(no), []);
  }
});
test('the felony on these grounds never borrows the third-offense line or its question about earlier offenses', async () => {
  const s = caseOf([charge(2732, { compelled: 'yes' })], { dates: DAY }),
    v = M.caseView(s).views[0],
    all = await everywhere(s);
  assert.doesNotMatch(v.row.entry.desc, /3rd|subsq/);
  nowhere(all, /3rd\/subsq off|third or (?:later|subsequent) offense/i, 'an earlier history that nobody entered');
  /* The score is the default for a line the Commission does not list, and says so. */
  assert.match(all.full, /[Pp]rovisional/);
  assert.match(all.full, /303a\.11\(a\)/);
  assert.match(all.full, /§ 3027\(c\)\(1\)\(i\)/);
  /* Nobody is sent back to the listed line, because the list has none for this ground. */
  nowhere(all, /Commission now lists this offense/, 'a line to use instead that does not exist');
  assert.ok(!v.alerts.some(x => /now lists/.test(x.text)));
  /* An own line that only an answer reaches is never offered in a search. */
  const { offered, ownLines, getIndex } = Engine,
    reached = ownLines().filter(e => e.answered);
  assert.equal(reached.length, 10);
  assert.deepEqual(
    offered(getIndex().list).filter(e => e.answered),
    [],
  );
  assert.deepEqual(
    offered([]).filter(e => e.answered),
    [],
    'even if the Commission’s list lost the section',
  );
});
test('the family points and the relationship that makes the grade are two questions, and one fact is never counted twice', () => {
  /* M-2 with an admitted family member: 4 + 2 = 6, as before. */
  assert.equal(see(2732, { dv: 'admitted', compelled: 'no', inCare: 'no' }).row.ogs, '6');
  /* A family answer alone settles neither ground. Either ground is one result at 9, and compulsion with a separate court finding is another at 11. */
  assert.deepEqual(others(see(2732, { dv: 'admitted' })), ['F-3', 'F-3']);
  /* The grade rests on the relationship: 9, with no points for the same fact. */
  assert.equal(see(2732, { dv: 'admitted', compelled: 'no', inCare: 'yes' }).row.ogs, '9');
  assert.equal(see(2732, { dv: 'admitted', inCare: 'yes' }).row.ogs, '9');
  /* It rests on compulsion. These two had 11 on an admission. The app adds the points on this ground only on a separate court finding (tests/legal-3-promoting.test.mjs), so an admission leaves 9, and a finding with no relationship that could set the grade has 9 + 2. */
  assert.equal(see(2732, { dv: 'admitted', compelled: 'yes' }).row.ogs, '9');
  assert.equal(see(2732, { dv: 'admitted', compelled: 'yes', inCare: 'yes' }).row.ogs, '9');
  assert.equal(see(2732, { dv: 'found', compelled: 'yes', inCare: 'no' }).row.ogs, '11');
});
test('the third-offense line, the paragraphs that are always felonies and the lines on minors ask nothing new', () => {
  for (const id of [2734, 2729, 2730, 2731, 2747, 2751]) {
    const v = see(id);
    assert.deepEqual(
      M.asksOf(v).filter(k => ['compelled', 'inCare'].includes(k)),
      [],
      String(id),
    );
    assert.deepEqual(others(v), [], String(id));
  }
});
test('an attempt or a conspiracy to promote keeps the same two grounds', () => {
  const v = see(2732, { inchoate: true, compelled: 'yes' });
  assert.equal(v.row.grade, 'F-3');
});
