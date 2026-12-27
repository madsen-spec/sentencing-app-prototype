/* Item 16 [K2.1, R16, R19, R21, D06]. Work, licensing and program exclusions. Every expected value was worked out by hand from the authority named with it.
   Bank: 12 U.S.C. § 1829(a)(1), (c), (g); 12 C.F.R. §§ 303.222 to 303.227. No work at an insured bank after a conviction for an offense involving dishonesty, or after a covered diversion program, without prior written
     consent. The bar ends on the seventh anniversary of the offense, or on the fifth anniversary of release if the person was incarcerated for it, or, for a person aged 21 or younger at the offense, once MORE than
     30 months have passed since sentencing. The first of these controls.
   Auctioneers: 63 P.S. §§ 734.20(a)(4), 734.26, 734.28; 63 Pa.C.S. § 3113; 18 Pa.C.S. § 9124(a.1)(3). § 26(a) needs a listed conviction during the license term and a certified record filed with the Board. Of the
     inchoate crimes it names only conspiracy to defraud.
   Health programs: 42 U.S.C. § 1320a-7(a)(2), (c)(3)(B), (G), (g), (i); 42 C.F.R. §§ 1001.101, 1001.102, 1001.3001, 1001.3002. The tie to delivery of health care is an element. 5 years, 10 with one earlier occasion,
     permanent with two. Counts on one occasion are one occasion.
   Educators: 24 P.S. §§ 2070.9b, 2070.9c, 2070.9d; 22 Pa. Code § 237.9. The certified-conviction path and the conduct path are separate. */
import { test, assert, M, list, server, charge, caseOf, everywhere, nowhere, flat, done } from './review/kit.mjs';
test.after(done);
const Work = await server.ssrLoadModule('/src/engine/work.mjs').catch(() => ({})),
  Asks = await server.ssrLoadModule('/src/app/questions.js'),
  line = id => list.find(e => e.id === id);
const BANK = { licensed: true, boards: ['job:banking'] },
  AUCTION = { licensed: true, boards: ['auctioneers'] },
  CARE = { elder: true },
  TEACHER = { children: true };
/* One charge or several under one profile: the whole case, one rule by its id, and what was left out. */
const view = (charges, profile, dates = {}) =>
    M.caseView(caseOf(charges, { profile, dates: { offense: '', hearing: '', sentencing: '', ...dates } })),
  rule = (v, id) => v.consequences.find(m => m.rule.id === id),
  words = m =>
    m &&
    flat(
      [
        m.rule.title,
        m.rule.text,
        M.needsOf(m),
        ...m.rule.bars.flat(),
        m.rule.duration,
        m.rule.relief,
        m.inchoate && m.rule.inchoateNote,
      ]
        .filter(Boolean)
        .join(' '),
    ),
  out = v => flat(v.leftOut.map(x => `${x.title}. ${x.why} ${x.cite}`).join(' | '));

test('the lines used here are the ones the tests name', () => {
  assert.match(line(428).cite + ' ' + line(428).cls, /§ 3921\(a\) F-3/);
  assert.match(line(432).cite + ' ' + line(432).cls, /§ 3921\(a\) M-2/);
  assert.match(line(643).cite, /§ 4101\(a\)\(1\)/);
  assert.match(line(656).cite, /§ 4106\(a\)\(1\)\(i\)/);
  assert.match(line(982).cite + ' ' + line(982).cls, /§ 5503.* M-3/);
  assert.match(line(132).cite + ' ' + line(132).cls, /§ 2709\(a\)\(4\) M-3/);
});

/* ---- a job at an insured bank ---- */
test('the three ends of the bank bar, each on its own boundary', () => {
  const ends = Work.bankEnds,
    day = (l, by) => l.find(x => x.by === by)?.day;
  /* Seven years: the anniversary itself is free. */
  assert.equal(day(ends({ offense: '2024-01-15' }), 'conduct'), '2031-01-15');
  /* Five years after release: the anniversary itself is free. */
  const jailed = ends({ offense: '2024-01-15', released: '2025-03-01' });
  assert.equal(day(jailed, 'release'), '2030-03-01');
  assert.equal(jailed[0].by, 'release', 'the earlier end controls');
  assert.equal(
    ends({ offense: '2024-01-15', released: '2027-06-01' })[0].by,
    'conduct',
    'a late release does not lengthen the bar',
  );
  /* More than 30 months: sentenced June 25, 2024, exactly 30 months is December 25, 2026, still barred. December 26 is free. */
  const young = ends({ offense: '2024-01-15', sentenced: '2024-06-25', age: '21' });
  assert.equal(day(young, 'youth'), '2026-12-26');
  assert.equal(young[0].by, 'youth');
  /* Age 22 at the offense, or an age nobody entered, never brings the youth rule. */
  assert.equal(day(ends({ offense: '2024-01-15', sentenced: '2024-06-25', age: '22' }), 'youth'), undefined);
  assert.equal(day(ends({ offense: '2024-01-15', sentenced: '2024-06-25', age: '' }), 'youth'), undefined);
  assert.equal(day(ends({ offense: '2024-01-15', age: '21' }), 'youth'), undefined, 'no sentence, no youth date');
  /* A month without that day ends on the later side. */
  assert.equal(day(ends({ offense: '2024-02-29' }), 'conduct'), '2031-03-01');
  assert.deepEqual(ends({}), []);
});
test('a felony theft bars the bank job, with the dates that were entered', () => {
  const plain = rule(view([charge(428)], BANK), 'banking-dishonesty-felony');
  assert.equal(plain.status, 'yes');
  assert.match(words(plain), /prior written consent/);
  assert.match(words(plain), /if the person was incarcerated for it, five years after release/);
  const at = (facts, dates) => words(rule(view([charge(428, facts)], BANK, dates), 'banking-dishonesty-felony'));
  const conduct = at({}, { offense: '2024-01-15' });
  assert.match(conduct, /January 15, 2031/);
  assert.match(conduct, /21 or younger/, 'the age is still open, so the youth rule is named');
  const release = at({ released: '2025-03-01' }, { offense: '2024-01-15' });
  assert.match(release, /ends on March 1, 2030/i);
  assert.match(release, /January 15, 2031/, 'the later date is shown beside it');
  const late = at({ released: '2027-06-01' }, { offense: '2024-01-15' });
  assert.match(late, /ends on January 15, 2031/i);
  const young = at({ defendantAge: '21' }, { offense: '2024-01-15', sentencing: '2024-06-25' });
  assert.match(young, /ends on December 26, 2026/i);
  assert.match(young, /more than 30 months/);
  const older = at({ defendantAge: '22' }, { offense: '2024-01-15', sentencing: '2024-06-25' });
  assert.match(older, /ends on January 15, 2031/i);
  assert.doesNotMatch(older, /December 26, 2026/);
});
test('with several covered offenses, the seven years run from the last one', () => {
  /* 12 C.F.R. § 303.222(c)(1)(iii): the last date of any of the underlying offenses. January 15, 2024 and March 1, 2025 give March 1, 2032. */
  const both = (a, b) =>
      view([charge(428, { offenseDate: a }), charge(428, { offenseDate: b })], BANK).consequences.filter(
        m => m.rule.id === 'banking-dishonesty-felony',
      ),
    two = both('2024-01-15', '2025-03-01');
  assert.equal(two.length, 1, 'one answer for the case');
  assert.match(two[0].rule.duration, /ends on March 1, 2032, seven years after the last offense in this case/);
  assert.doesNotMatch(two[0].rule.duration, /2031/);
  /* A release date still belongs to its own offense. */
  const v = view(
      [charge(428, { offenseDate: '2024-01-15', released: '2024-06-01' }), charge(428, { offenseDate: '2025-03-01' })],
      BANK,
    ),
    each = v.consequences.filter(m => m.rule.id === 'banking-dishonesty-felony').map(m => m.rule.duration);
  assert.equal(each.length, 2);
  assert.ok(
    each.some(
      t => /ends on June 1, 2029, five years after release/.test(t) && /stays until every covered offense/.test(t),
    ),
  );
  assert.ok(each.some(t => /ends on March 1, 2032/.test(t)));
  /* One day missing: no end date is given for the case. */
  const open = both('2024-01-15', '');
  open.forEach(m => assert.doesNotMatch(m.rule.duration, /ends on [A-Z]/));
  assert.match(open[0].rule.duration, /The day of one offense is not entered/);
  /* A charge the rule does not reach does not move the date. */
  const other = view([charge(428, { offenseDate: '2024-01-15' }), charge(132, { offenseDate: '2025-03-01' })], BANK);
  assert.match(rule(other, 'banking-dishonesty-felony').rule.duration, /ends on January 15, 2031/);
});
test('the page of one charge gives the end of the bank bar that the case gives', () => {
  const day = offenseDate => ({ offenseDate }),
    /* What the bank rules say on the page of each charge, and what they say about that charge in the case. */
    both = charges => {
      const s = caseOf(charges, { profile: BANK, dates: { offense: '', hearing: '', sentencing: '' } }),
        bank = l => l.filter(m => /^banking-/.test(m.rule.id)),
        inCase = bank(M.caseView(s).consequences);
      return s.charges.map((c, i) => ({
        page: bank(M.charge(c, s.prs, i + 1, M.aboutOf(s)).consequences).map(m => m.rule.id + ': ' + m.rule.duration),
        case: inCase.filter(m => m.ids.includes(i + 1)).map(m => m.rule.id + ': ' + m.rule.duration),
      }));
    },
    same = l => l.forEach((x, i) => assert.deepEqual(x.page.sort(), x.case.sort(), 'charge ' + (i + 1)));
  /* January 15, 2024 and March 1, 2025: the later day gives March 1, 2032 for both. */
  const two = both([charge(428, day('2024-01-15')), charge(432, day('2025-03-01'))]);
  same(two);
  for (const { page } of two) {
    assert.ok(page.length > 1, 'the conviction and the program');
    for (const t of page) {
      assert.match(t, /ends on March 1, 2032, seven years after the last offense in this case/);
      assert.match(t, /stays until every covered offense in this case is past its own end/);
      assert.doesNotMatch(t, /2031/);
    }
  }
  /* One day is missing: no page gives an end date. */
  const open = both([charge(428, day('2024-01-15')), charge(432)]);
  same(open);
  for (const { page } of open) for (const t of page) assert.match(t, /no end date is given/);
  /* A charge that the rule does not reach, one that was set aside, and one with written consent do not move the date. */
  for (const other of [
    charge(132, day('2025-03-01')),
    { ...charge(432, day('2025-03-01')), outcome: 'withdrawn' },
    charge(432, { ...day('2025-03-01'), bankConsent: 'yes' }),
  ]) {
    const [first] = both([charge(428, day('2024-01-15')), other]);
    assert.deepEqual(first.page.sort(), first.case.sort());
    for (const t of first.page) assert.match(t, /ends on January 15, 2031, seven years after the offense/);
  }
  /* On its own page a charge that was set aside, or that is only looked up, is read as one more offense. */
  const s = caseOf([charge(428, day('2024-01-15')), { ...charge(432, day('2025-03-01')), outcome: 'withdrawn' }], {
      profile: BANK,
      dates: { offense: '', hearing: '', sentencing: '' },
    }),
    page = c =>
      M.charge(c, s.prs, 1, M.aboutOf(s)).consequences.find(m => m.rule.id === 'banking-dishonesty-misdemeanor').rule
        .duration;
  assert.match(page(s.charges[1]), /ends on March 1, 2032, seven years after the last offense/);
  assert.match(page(charge(432, day('2024-01-05'), { uid: 'look' })), /ends on January 15, 2031, .*the last offense/);
  assert.match(page(charge(432, {}, { uid: 'look' })), /no end date is given/);
  /* Two offenses on one day have one end. */
  same(both([charge(428, day('2024-01-15')), charge(432, day('2024-01-15'))]));
});
test('written consent takes the bank bar away, and nothing else does', () => {
  const has = (facts, id = 428) =>
    !!rule(
      view([charge(id, facts)], BANK),
      id === 428 ? 'banking-dishonesty-felony' : 'banking-dishonesty-misdemeanor',
    );
  assert.ok(has({}), 'a blank is not consent');
  assert.ok(has({ bankConsent: 'no' }));
  assert.ok(!has({ bankConsent: 'yes' }));
  assert.ok(!has({ bankConsent: 'yes' }, 432));
  assert.match(out(view([charge(428, { bankConsent: 'yes' })], BANK)), /consent.*§ 1829\(a\)\(1\)/i);
});
test('a covered diversion program, and what sealing really does, on every surface', async () => {
  const said = await everywhere(caseOf([charge(428)], { profile: BANK, dates: { offense: '2024-01-15' } }));
  nowhere(
    said,
    /Entry into a pretrial diversion program for the offense has the same effect/i,
    'not every program counts',
  );
  nowhere(said, /ends 30 months after sentencing/i, 'exactly 30 months is not enough');
  nowhere(said, /Expunged and sealed records are excluded/i, 'sealing alone does not lift the bar');
  assert.match(said.full, /restitution, drug or alcohol rehabilitation, anger management or community service/);
  assert.match(said.full, /Finishing the program does not by itself end the bar\. An expungement order may\./);
  /* Pa.R.Crim.P. 320(A), (B): dismissal after ARD comes with an expungement order unless the Commonwealth objects within 30 days. 12 C.F.R. § 303.224(c) treats that like the expungement of a conviction. */
  assert.match(said.full, /expungement unless the Commonwealth objects within 30 days/);
  assert.match(said.client, /Finishing it does not lift the ban by itself\. Getting the record erased may\./);
  assert.match(said.full, /only if the order, or the law behind it, is meant to destroy or seal the record/);
  assert.match(said.full, /limited access is enough is unsettled/);
  assert.match(said.client, /unless the FDIC agrees in writing first/);
  assert.match(said.client, /diversion program such as ARD can bring the same ban/i);
  assert.match(said.client, /more than 30 months/);
});
test('a small theft may fit an exception, but not a theft from the bank itself', () => {
  const m = rule(view([charge(432)], BANK), 'banking-dishonesty-misdemeanor');
  assert.equal(m.status, 'depends');
  assert.match(words(m), /\$1,225 or less that was not from an insured bank or credit union/);
  assert.match(words(m), /not counting time in jail/);
  /* § 303.222(a)(1)(iii)(A) narrows only the term “criminal offense involving dishonesty.” */
  assert.match(words(m), /unless the offense is a breach of trust or money laundering/);
  /* § 303.227(a)(2): a maximum of three years or less and/or a fine of $3,500 or less, and three days or less served. 18 Pa.C.S. §§ 1101, 1104: M-3 is one year and $2,500, M-2 two years and $5,000. */
  assert.match(words(m), /third degree misdemeanor, .* three days or less served in jail/);
  assert.match(words(m), /second degree misdemeanor is an open point, because its maximum fine is over \$3,500/);
  assert.match(
    words(rule(view([charge(432)], BANK, { offense: '2024-01-15' }), 'banking-dishonesty-misdemeanor')),
    /January 15, 2031/,
  );
});

test('what the conviction is for decides, not what was charged', () => {
  /* 12 C.F.R. § 303.223(b); § 303.224(b) keeps the bar where a program reduced the charge. */
  for (const id of [428, 432]) {
    const m = view([charge(id)], BANK).consequences.find(x => /^banking-dishonesty/.test(x.rule.id));
    assert.match(
      words(m),
      /conviction for an offense that is not covered is outside the rule even if the charge was covered, unless a program reduced it/,
    );
  }
});

/* ---- an auctioneer's license ---- */
const MUST = 'lic-auctioneers-mandatory';
test('§ 26(a) of the Auctioneer Act needs a listed conviction, the license term and the filed record', () => {
  const at = facts => view([charge(643, facts)], AUCTION);
  const blank = rule(at({}), MUST);
  assert.equal(blank.status, 'depends', 'never an automatic result');
  assert.match(M.needsOf(blank), /during the license term/);
  assert.match(M.needsOf(blank), /certified or exemplified copy of the record is filed with the Board/);
  /* All met: the Act says shall, and § 3113 may still require an individual assessment. */
  const met = rule(at({ licenseTerm: 'in', certified: 'yes' }), MUST);
  assert.equal(met.status, 'depends');
  assert.match(flat(M.needsOf(met)), /3113/);
  assert.doesNotMatch(M.needsOf(met), /during the license term/);
  /* Not filed yet is not safe. */
  const early = rule(at({ licenseTerm: 'in', certified: 'no' }), MUST);
  assert.match(M.needsOf(early), /can still be filed/);
  /* Outside the term § 26(a) falls away, and the separate power of the Board stays. */
  const outside = at({ licenseTerm: 'out', certified: 'yes' });
  assert.equal(rule(outside, MUST), undefined);
  assert.match(out(outside), /outside the license term/);
  assert.match(
    words(rule(outside, 'lic-auctioneers-discretion')),
    /within five years before the current license was issued/,
  );
});
test('discipline, issuance, revocation and § 3113 qualification stay apart', () => {
  const v = view([charge(643)], AUCTION),
    must = words(rule(v, MUST)),
    may = words(rule(v, 'lic-auctioneers-discretion'));
  assert.match(must, /revoke or suspend/);
  assert.doesNotMatch(
    must,
    /shall not issue a new one for 5 years/i,
    '§ 28(b) is not an automatic bar on a new license',
  );
  assert.match(may, /may refuse, suspend or revoke/);
  assert.match(may, /\$10,000/);
  assert.match(may, /After a revocation, .*at least five years/);
  assert.match(may, /individual assessment/);
  /* § 26(b) is wider than the named crimes: “or other offense or offenses.” */
  assert.match(may, /While a charge for one of these or another offense is pending, it may suspend/);
  /* The Board’s own schedule says a listed conviction “may” be a ground. Bunch was reversed on another ground, and Pook did not rest on § 26(a). */
  assert.ok(rule(v, MUST).rule.authority.some(a => /43b\.425\(a\)/.test(a.cite)));
  const like = rule(view([charge(656)], AUCTION), 'lic-auctioneers-like').rule;
  assert.doesNotMatch(like.note, /Pook accepted|and Pook/);
  assert.match(like.note, /reversed on another ground/);
});
test('among inchoate crimes the Act names only conspiracy to defraud', () => {
  const at = kind =>
    rule(view([charge(643, { inchoate: true, attempted: kind, licenseTerm: 'in', certified: 'yes' })], AUCTION), MUST);
  assert.equal(at('conspiracy').status, 'depends');
  for (const kind of ['attempt', 'solicitation']) {
    assert.equal(at(kind).status, 'review', kind);
    assert.match(words(at(kind)), /only if the Board finds a like offense/, kind);
  }
  assert.match(M.needsOf(at('')), /conspiracy to defraud/, 'nobody said which one it is');
  /* Card fraud is not named. It counts only as a like offense. */
  const like = view([charge(656)], AUCTION);
  assert.equal(rule(like, MUST), undefined);
  assert.equal(rule(like, 'lic-auctioneers-like').status, 'review');
});

/* ---- Medicare and Medicaid ---- */
test('exclusion for neglect or abuse needs the tie to health care, whatever the grade', () => {
  const at = (id, facts) => view([charge(id, facts)], CARE);
  for (const [id, key] of [
    [85, 'health-patient-abuse'],
    [982, 'health-any-offense'],
  ]) {
    assert.notEqual(rule(at(id, {}), key).status, 'yes', id + ' unknown');
    assert.equal(rule(at(id, { careLink: 'yes' }), key).status, 'yes', id + ' with the tie');
    const none = at(id, { careLink: 'no' });
    assert.equal(rule(none, key), undefined, id + ' without the tie');
    assert.match(out(none), /§ 1320a-7\(a\)\(2\)/);
  }
  /* 42 C.F.R. § 1001.101(b): care is any item or service for a person’s physical, mental or emotional needs, whether or not a federal program pays. A narrow question would bring a false “no.” */
  for (const [id, key] of [
    [85, 'health-patient-abuse'],
    [982, 'health-any-offense'],
  ])
    assert.match(words(rule(at(id, {}), key)), /any service for physical, mental or emotional needs, whoever pays/);
  assert.match(Asks.COUNT.careLink.why, /physical, mental or emotional needs, .* whoever pays/);
  assert.match(Asks.COUNT.careLink.why, /unclear, leave it open/);
  /* The other grounds do not fall with it. */
  assert.ok(rule(at(428, { careLink: 'no' }), 'health-fraud-felony'));
});
test('the length of an exclusion goes by earlier occasions, never by counts', () => {
  const long = (l, facts, key) =>
    flat(
      rule(
        view(
          l.map(id => charge(id, facts)),
          CARE,
        ),
        key,
      ).rule.duration,
    );
  for (const key of ['health-patient-abuse', 'health-fraud-felony', 'health-drug-felony']) {
    const id = { 'health-patient-abuse': 85, 'health-fraud-felony': 428, 'health-drug-felony': 1542 }[key];
    assert.match(long([id], { earlierExclusions: 'none' }, key), /^At least 5 years\b/);
    assert.doesNotMatch(long([id], { earlierExclusions: 'none' }, key), /At least 10|Permanent/);
    assert.match(long([id], { earlierExclusions: 'one' }, key), /^At least 10 years\b/);
    assert.match(long([id], { earlierExclusions: 'more' }, key), /^Permanent\b/);
    const open = long([id], {}, key);
    assert.match(open, /At least 5 years\. At least 10 with one earlier occasion/);
    assert.match(open, /Several counts on one occasion count once/);
    assert.doesNotMatch(open, /with one prior/);
  }
  /* Three counts convicted on one occasion are still no earlier occasion. */
  assert.match(long([85, 85, 85], { earlierExclusions: 'none' }, 'health-patient-abuse'), /^At least 5 years\b/);
});
test('withheld judgment counts, expungement does not undo it, and reinstatement is a separate step', async () => {
  const said = await everywhere(caseOf([charge(85), charge(428)], { profile: CARE }));
  for (const where of ['rules', 'full']) {
    assert.match(said[where], /withholds judgment counts as a conviction/, where);
    assert.match(said[where], /expungement does not undo it/, where);
  }
  /* The request follows the date in the notice, and OIG takes it from 90 days before that date, so “after the period” is no longer said (review-40). */
  /* “Never automatic” could be read beside a record that seals by itself, so the card says that it is a step of its own (review-41). */
  assert.match(said.full, /Reinstatement is a separate step and does not happen by itself/);
  assert.match(said.full, /must ask the Inspector General in writing after the date in the notice/);
  nowhere(said, /10 with one prior|permanent with two\b(?! or more)/i, 'the old shorthand');
  assert.match(said.client, /at least 5 years\..*at least 10 years\..*for life/i);
  assert.match(said.client, /You must apply to be let back in/);
});

/* ---- educators ---- */
test('conduct review is open for every charge, whatever its grade or its end', () => {
  for (const id of [982, 1503, 1716, 428, 85, 643]) {
    const m = rule(view([charge(id)], TEACHER), 'educator-other-discipline');
    assert.ok(m, 'line ' + id);
    assert.equal(m.status, 'review', 'line ' + id);
    /* Discipline can follow, but the Commission has to find a listed ground first, so the card no longer says that it must (review-40). */
    assert.match(
      words(m),
      /Conduct alone can support discipline, whatever the grade, if the Commission finds a listed ground/,
    );
    assert.match(words(m), /even after acquittal, diversion, dismissal or withdrawal/);
    assert.doesNotMatch(words(m), /not on the mandatory revocation list/i, 'the two paths are separate');
  }
});
test('the certified path covers a no contest plea, an attempt, a conspiracy and a solicitation', () => {
  const at = facts => rule(view([charge(286, facts)], TEACHER), 'educator-revocation');
  for (const facts of [{}, { inchoate: true }]) {
    assert.equal(at(facts).status, 'yes');
    const w = words(at(facts));
    assert.match(w, /certified copy/i);
    assert.match(w, /no contest/);
    assert.match(w, /attempt, solicitation or conspiracy/);
  }
  /* A theft is on that path only as a crime of moral turpitude, and it is on the conduct path beside it. */
  const theft = view([charge(428)], TEACHER);
  assert.equal(rule(theft, 'educator-revocation'), undefined);
  assert.equal(rule(theft, 'educator-moral-turpitude').status, 'depends');
  assert.match(words(rule(theft, 'educator-moral-turpitude')), /certified copy/i);
  /* Disorderly conduct is on the conduct path alone. */
  const low = view([charge(982)], TEACHER);
  assert.deepEqual(
    low.consequences.filter(m => m.rule.subject === 'educator').map(m => m.rule.id),
    ['educator-other-discipline'],
  );
});
test('a founded child abuse report has its own path, which ARD can open', () => {
  const m = rule(view([charge(286)], TEACHER), 'educator-founded-report');
  assert.equal(m.status, 'depends');
  assert.match(words(m), /must then direct revocation/);
  /* 24 P.S. § 2070.9d(a)(1) against § 2070.9b(a)(1)(iv), (b): no decision was found, so ARD is not printed as a sure route. */
  assert.match(
    words(m),
    /ARD on the same facts makes a report founded too, but whether revocation must follow is not settled/,
  );
  assert.match(words(m), /final protection-from-abuse order can also make a report founded/);
  assert.match(M.needsOf(m), /names the educator as the perpetrator/);
});
test('a plea to a lesser charge leaves the conduct path standing', async () => {
  const said = await everywhere(caseOf([charge(286)], { profile: TEACHER, offer: [{ ...charge(982), uid: 'o1' }] }));
  for (const where of ['short', 'full'])
    assert.match(said[where], /diversion program, or a withdrawn or dismissed charge/, where);
  const v = M.caseView(caseOf([charge(982)], { profile: TEACHER }));
  assert.ok(rule(v, 'educator-other-discipline'));
  assert.match(said.client, /even if the charge is minor/i);
});

/* ---- work with children: whom the list reaches ---- */
test('the child-protection list names the roles, the dismissal, and no cure after five years', () => {
  const w = words(rule(view([charge(286)], TEACHER), 'childcare-permanent-list'));
  /* § 6344(c.1) says “applicant.” The rule for people already on staff is a warning, not a quotation. */
  assert.match(
    w,
    /applicant whose clearance shows it must be dismissed immediately\. Expect the same for current staff/,
  );
  assert.match(w, /volunteer/);
  assert.match(w, /program, activity or service/);
  assert.match(w, /Nixon/);
  assert.match(w, /Do not treat five years as a cure/);
  assert.match(
    words(rule(view([charge(98)], TEACHER), 'childcare-aggravated-assault')),
    /Do not treat five years as a cure/,
  );
  const drug = words(rule(view([charge(1542)], TEACHER), 'childcare-drug-felony'));
  assert.match(drug, /volunteer/);
  assert.match(drug, /from the offense, not from the sentence/);
});

/* ---- a job or a board with no match ---- */
const CLEAR = /No rule found\. That is not a clearance\./;
test('a named job, board or role with no match is never shown as cleared', async () => {
  const profile = { licensed: true, boards: ['auctioneers', 'job:notary'], military: true, publicjob: true },
    state = caseOf([charge(132)], { profile }),
    v = M.caseView(state),
    rows = M.forClient(v.consequences, profile),
    said = await everywhere(state);
  for (const id of ['lic:auctioneers', 'job:notary', 'military', 'publicjob']) {
    const r = rows.find(k => k.id === id);
    assert.ok(r, id);
    assert.match(r.headline, CLEAR, id);
    assert.notEqual(r.status, 'yes', id);
  }
  for (const where of ['short', 'full']) {
    const n = (said[where].match(new RegExp(CLEAR.source, 'g')) || []).length;
    assert.ok(n >= 4, `${where}: ${n} of 4 rows say it`);
  }
  assert.match(
    said.client,
    /Notary public No rule was found that ties this charge to your job\. That is not a clearance\./,
  );
  assert.match(said.client, /Your license: auctioneers.*That is not a clearance\./i);
  assert.match(said.client, /Military service No rule was found.*That is not a clearance\./);
  assert.match(said.client, /Public employment No rule was found.*That is not a clearance\./);
  nowhere(said, /you are clear|no effect on your (job|license)|safe to work/i, 'a missing rule read as good news');
});
test('a named job with a rule does not carry the no-match words', async () => {
  const said = await everywhere(caseOf([charge(428)], { profile: BANK }));
  nowhere(said, /not a clearance/i, 'a rule was found');
});

/* ---- the questions a charge asks ---- */
test('each question shows only where its answer matters, and stays once answered', () => {
  const asks = (id, profile, facts = {}) => M.asksOf(view([charge(id, facts)], profile).views[0]);
  for (const k of ['bankConsent', 'released', 'defendantAge']) {
    assert.ok(asks(428, BANK).includes(k), k);
    assert.ok(!asks(428, {}).includes(k), k + ' without the job');
    assert.ok(!asks(982, BANK).includes(k), k + ' on a charge the rule does not reach');
  }
  assert.ok(asks(428, BANK, { bankConsent: 'yes' }).includes('bankConsent'), 'an answered question can be corrected');
  for (const k of ['licenseTerm', 'certified']) assert.ok(asks(643, AUCTION).includes(k), k);
  assert.ok(asks(643, AUCTION, { licenseTerm: 'out' }).includes('licenseTerm'));
  assert.ok(!asks(643, AUCTION).includes('attempted'));
  assert.ok(asks(643, AUCTION, { inchoate: true }).includes('attempted'));
  for (const k of ['careLink', 'earlierExclusions']) {
    assert.ok(asks(85, CARE).includes(k), k);
    assert.ok(asks(85, { licensed: true, boards: ['nursing'] }).includes(k), k + ' for a nurse');
    assert.ok(!asks(85, {}).includes(k), k + ' for nobody in health care');
  }
});
