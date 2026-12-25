/* The “Immigration test” of item 10 [E07, R14]. Every expected value was worked out by hand from the authority named with it.
   An aggravated felony, 8 U.S.C. § 1101(a)(43):
     (G) a theft offense, including receiving, and (R) an offense relating to counterfeiting or forgery, need a term of imprisonment of at least one year. So do (F) and (S).
     (M)(i) an offense that involves fraud or deceit needs a loss to the victim or victims of more than $10,000, and no term.
     (U) an attempt or a conspiracy counts. A solicitation is not named.
   The term is the confinement that a court ordered, “regardless of any suspension,” § 1101(a)(48)(B), and a Pennsylvania term is measured by its maximum, Bovkun v. Ashcroft, 283 F.3d 166, 170–71 (3d Cir. 2002).
     So 6 to 12 months is one year, and 6 to 11 months is not. The most the law allows and the guideline range answer other questions.
   The loss is tied to the counts of conviction, Nijhawan v. Holder, 557 U.S. 29, 42 (2009). For an attempt or a conspiracy the intended loss counts, Rad v. Att’y Gen., 983 F.3d 651 (3d Cir. 2020).
   The elements decide if an offense fits a category, and the facts do not. Moral turpitude has a test of its own: the maximum the law allows for the deportation ground, 8 U.S.C. § 1227(a)(2)(A)(i), and for the petty
     offense exception a maximum of one year or less and a sentence of six months or less, § 1182(a)(2)(A)(ii)(II). */
import {
  test,
  assert,
  M,
  list,
  rules,
  server,
  charge,
  caseOf,
  everywhere,
  nowhere,
  pages,
  flat,
  done,
} from './review/kit.mjs';
test.after(done);
const Removal = await server.ssrLoadModule('/src/engine/removal.mjs').catch(() => ({})),
  Asks = await server.ssrLoadModule('/src/app/questions.js'),
  line = id => list.find(e => e.id === id);
const THEFT = 427, // § 3921(a), F-2
  THEFT_M3 = 2368, // § 3921(a), M-3, where the law allows one year
  LAND = 440, // § 3921(b), F-3
  DECEPTION = 449, // § 3922(a)(1), F-3, graded on more than $2,000 up to $25,000
  RECEIVING = 553, // § 3925(a), F-3
  RETAIL = 595, // § 3929(a)(1), F-3
  FORGERY = 643, // § 4101(a)(1), F-2
  CARD = 656, // § 4106(a)(1)(i), F-3, a counterfeit or altered device
  CARD_OTHERS = [658, 660, 662], // (ii) to (iv), a real card used without authority
  CARD_MADE = 664, // (a)(2)
  CARD_HELD = 665, // (a)(3)
  MAKER = 2431, // § 4106.1(a)(1), F-3
  MAKER_HELD = 2432, // § 4106.1(a)(2), M-1
  MARK = 738; // § 4119(a)(1), F-3
const ALIEN = { profile: { noncitizen: true } },
  view = (charges, o = {}) => M.caseView(caseOf(charges, { ...ALIEN, ...o })),
  one = (id, facts = {}, o) => view([charge(id, facts)], o),
  rule = (v, id) => v.consequences.find(m => m.rule.id === id),
  has = (v, id) => !!rule(v, id),
  words = m =>
    m
      ? flat(
          [
            m.rule.title,
            m.rule.text,
            M.needsOf(m),
            ...(M.needsOf(m) ? m.rule.bars.flat() : []),
            m.rule.relief,
            m.inchoate && m.rule.inchoateNote,
          ]
            .filter(Boolean)
            .join(' '),
        )
      : '',
  out = v => flat(v.leftOut.map(x => `${x.title}. ${x.why} ${x.cite}`).join(' | ')),
  bars = m => (m ? m.rule.bars.map(b => b[0]) : []),
  bar = (m, k) => flat((m.rule.bars.find(b => b[0] === k) || ['', ''])[1]);
const imm = v => v.consequences.filter(m => m.area === 'immigration');

test('the lines used here are the ones the tests name', () => {
  for (const [id, re] of [
    [THEFT, /§ 3921\(a\) F-2/],
    [THEFT_M3, /§ 3921\(a\) M-3/],
    [LAND, /§ 3921\(b\) F-3/],
    [DECEPTION, /§ 3922\(a\)\(1\) F-3/],
    [446, /§ 3922\(a\)\(1\) F-2/],
    [450, /§ 3922\(a\)\(1\) M-1/],
    [RECEIVING, /§ 3925\(a\) /],
    [RETAIL, /§ 3929\(a\)\(1\) F-3/],
    [FORGERY, /§ 4101\(a\)\(1\) F-2/],
    [CARD, /§ 4106\(a\)\(1\)\(i\) F-3/],
    [658, /§ 4106\(a\)\(1\)\(ii\) F-3/],
    [660, /§ 4106\(a\)\(1\)\(iii\) F-3/],
    [662, /§ 4106\(a\)\(1\)\(iv\) F-3/],
    [CARD_MADE, /§ 4106\(a\)\(2\) F-3/],
    [CARD_HELD, /§ 4106\(a\)\(3\) M-3/],
    [MAKER, /§ 4106\.1\(a\)\(1\) F-3/],
    [MAKER_HELD, /§ 4106\.1\(a\)\(2\) M-1/],
    [MARK, /§ 4119\(a\)\(1\) F-3/],
    [739, /§ 4119\(a\)\(1\) F-2/],
  ])
    assert.match(line(id).cite + ' ' + line(id).cls, re);
  assert.match(line(446).desc, /\(\$100,000-<\$500,000\)/);
  assert.match(line(450).desc, /\(\$200-\$2,000/);
  assert.match(line(739).desc, />\$10,000 value/);
});

/* ---- the two figures, at each exact boundary ---- */
test('one year: 12 months meets it, anything under 12 does not, and a blank settles nothing', () => {
  for (const [t, want] of [
    ['', 'open'],
    [undefined, 'open'],
    ['0', 'no'],
    ['6', 'no'],
    ['11', 'no'],
    ['11.97', 'no'], // 364 days
    ['12', 'yes'],
    ['12.5', 'yes'],
    ['23', 'yes'], // 11 1/2 to 23 months, Bovkun
    ['240', 'yes'],
    ['about a year', 'open'],
  ])
    assert.equal(Removal.yearTest(t), want, `${t} months`);
});
test('loss: exactly $10,000 is not more than $10,000, one cent more is, and a blank settles nothing', () => {
  for (const [t, want] of [
    ['', 'open'],
    [undefined, 'open'],
    ['0', 'no'],
    ['9999.99', 'no'],
    ['10000', 'no'],
    ['$10,000.00', 'no'],
    ['10000.01', 'yes'],
    ['$10,000.01', 'yes'],
    ['12,500', 'yes'],
    ['a lot', 'open'],
  ])
    assert.equal(Removal.lossTest(t), want, `${t} dollars`);
});

/* ---- theft, § 1101(a)(43)(G) ---- */
test('theft: 6 to 12 months keeps the ground, even suspended, and 6 to 11 months takes it off the list with its reason', () => {
  for (const id of [THEFT, THEFT_M3, 431, DECEPTION, RECEIVING, RETAIL]) {
    const open = rule(one(id), 'imm-theft-af');
    assert.equal(open.status, 'depends', `line ${id}, nothing entered`);
    assert.match(
      M.needsOf(open),
      /^the judge orders confinement on this count with a maximum of one year or more, counting suspended time/,
    );
    assert.match(
      M.needsOf(open),
      /fits the federal definition of theft/,
      'and the elements stay a question of their own',
    );

    const year = rule(one(id, { imposedMax: '12' }), 'imm-theft-af');
    assert.equal(year.status, 'depends', `line ${id}, 6 to 12 months: the elements are still open`);
    assert.match(M.needsOf(year), /fits the federal definition of theft/);
    assert.match(M.needsOf(year), /12 months that you entered meets the one-year test/);
    assert.doesNotMatch(M.needsOf(year), /the judge orders confinement/, 'that part is answered');

    const less = one(id, { imposedMax: '11' });
    assert.ok(!has(less, 'imm-theft-af'), `line ${id}, 6 to 11 months`);
    assert.match(
      out(less),
      /Theft with a one-year sentence[^|]* You entered a maximum of 11 months on this count\. This ground needs at least one year/,
    );
    assert.match(out(less), /8 U\.S\.C\. § 1101\(a\)\(43\), \(48\)\(B\)/);
    assert.match(out(less), /other immigration grounds have tests of their own/i, 'and nothing else is cleared');
  }
  /* 11 1/2 to 23 months is more than one year, Bovkun. No confinement is none. */
  assert.match(M.needsOf(rule(one(THEFT, { imposedMax: '23' }), 'imm-theft-af')), /23 months that you entered/);
  assert.match(out(one(THEFT, { imposedMax: '0' })), /You entered that no confinement is ordered on this count/);
});
test('with 6 to 11 months the moral turpitude and detention grounds stay', () => {
  const v = one(THEFT, { imposedMax: '11' });
  for (const id of ['imm-theft-cimt', 'imm-cimt-long', 'imm-custody-act', 'imm-custody-general', 'imm-advice'])
    assert.ok(has(v, id), id);
  assert.match(words(rule(v, 'imm-theft-cimt')), /moral turpitude/);
});
test('the most the law allows and the guideline range never answer the one-year test', async () => {
  /* Ten years allowed, and a range of 5 to 8 months for the minimum. Neither is the sentence. */
  const v = one(THEFT, {}, { prs: '0' });
  assert.match(v.views[0].maxFull, /10 years/);
  assert.equal(rule(v, 'imm-theft-af').status, 'depends');
  assert.ok(!out(v).includes('Theft with a one-year'));
  /* One year allowed is not one year ordered. */
  assert.match(M.needsOf(rule(one(THEFT_M3), 'imm-theft-af')), /the judge orders confinement on this count/);
  /* The old words could be read as either figure. */
  for (const r of rules.filter(r => r.area === 'immigration'))
    assert.doesNotMatch(r.needs || '', /the sentence on this count has a maximum/, r.id);
  /* One rule tells the three figures apart. */
  const s = words(rule(v, 'imm-sentence'));
  assert.match(s, /6 to 12 months is one year, and 6 to 11 months is not/);
  assert.match(s, /most the law allows and the guideline range are other numbers/);
  assert.match(s, /even if suspended/);
  const said = await everywhere(caseOf([charge(THEFT)], ALIEN));
  assert.match(said.full, /6 to 12 months is one year, and 6 to 11 months is not/);
  nowhere(said, /the sentence on this count has a maximum/i, 'the old condition');
});
test('a term longer than the law allows on this count is questioned and not followed', () => {
  /* A third-degree misdemeanor allows one year, 18 Pa.C.S. § 1104(3). 24 months is likely the total of several counts. */
  const m = rule(one(THEFT_M3, { imposedMax: '24' }), 'imm-theft-af');
  assert.equal(m.status, 'depends');
  assert.match(M.needsOf(m), /24 months that you entered is more than the maximum shown for this count/);
  assert.match(M.needsOf(m), /the judge orders confinement on this count/, 'so the test is still open');
  assert.match(M.needsOf(rule(one(THEFT_M3, { imposedMax: '12' }), 'imm-theft-af')), /meets the one-year test/);
});
test('every ground that needs one year opens with the same words, and every ground on loss ends with the same words', () => {
  const year = rules.filter(r => r.metBy === 'one-year'),
    loss = rules.filter(r => r.metBy === 'loss');
  assert.deepEqual(year.map(r => r.id).sort(), [
    'imm-agg-force',
    'imm-agg-reckless',
    'imm-burglary-af',
    'imm-cov-general',
    'imm-forgery-af',
    'imm-obstruction-af',
    'imm-robbery-af',
    'imm-theft-af',
    'imm-theft-land',
  ]);
  for (const r of year) assert.ok(r.needs.startsWith(Removal.ONE_YEAR + ', and '), r.id);
  assert.deepEqual(loss.map(r => r.id).sort(), ['imm-forgery-fraud', 'imm-fraud-af', 'imm-mark-fraud']);
  for (const r of loss) assert.ok(r.needs.endsWith(', and ' + Removal.LOSS), r.id);
  /* The same figure is read for each of them. */
  for (const [id, k] of [
    [FORGERY, 'imm-forgery-af'],
    [MARK, 'imm-forgery-af'],
    [LAND, 'imm-theft-land'],
  ]) {
    assert.ok(has(one(id, { imposedMax: '12' }), k), `${k} at 12`);
    assert.ok(!has(one(id, { imposedMax: '11' }), k), `${k} at 11`);
  }
  /* No listed charge has a maximum under one year, so the ground is never shown where the law rules it out. */
  for (const e of list.filter(e => !e.removed)) {
    const v = M.caseView(caseOf([charge(e.id)], ALIEN));
    if (!v.consequences.some(m => m.rule.metBy === 'one-year')) continue;
    const l = v.views[0].info.limit;
    assert.ok(l.life || l.unknown || (l.other ? l.other.most : l.months) >= 12, `line ${e.id}`);
  }
});

/* ---- fraud or deceit, § 1101(a)(43)(M)(i) ---- */
test('fraud: exactly $10,000 on the count takes the ground off with its reason, and one cent more keeps it', () => {
  const open = rule(one(DECEPTION), 'imm-fraud-af');
  assert.equal(open.status, 'depends');
  assert.match(
    M.needsOf(open),
    /involves fraud or deceit, and the victim loss tied to this count is more than \$10,000$/,
  );
  const at = one(DECEPTION, { loss: '10000' });
  assert.ok(!has(at, 'imm-fraud-af'));
  assert.match(
    out(at),
    /Fraud with a loss over \$10,000[^|]* You entered a loss of \$10,000 on this count\. This ground needs more than \$10,000/,
  );
  assert.match(out(at), /\(M\)\(i\)/);
  const over = rule(one(DECEPTION, { loss: '10000.01' }), 'imm-fraud-af');
  assert.equal(over.status, 'depends', 'the elements and the proof are still open');
  assert.match(M.needsOf(over), /\$10,000\.01 that you entered/);
  assert.match(M.needsOf(over), /clear and convincing evidence/);
  assert.match(words(open), /Exactly \$10,000 is not enough/);
  assert.match(words(open), /No minimum sentence is needed/);
});
test('theft by deception raises two grounds, and each figure answers only its own', () => {
  for (const [imposedMax, loss, theft, fraud] of [
    ['12', '10000.01', true, true],
    ['12', '10000', true, false],
    ['11', '10000.01', false, true],
    ['11', '10000', false, false],
    ['', '', true, true],
  ]) {
    const v = one(DECEPTION, { imposedMax, loss }),
      at = `${imposedMax || 'blank'} months and ${loss || 'blank'} dollars`;
    assert.equal(has(v, 'imm-theft-af'), theft, `theft at ${at}`);
    assert.equal(has(v, 'imm-fraud-af'), fraud, `fraud at ${at}`);
    assert.ok(has(v, 'imm-theft-cimt') && has(v, 'imm-custody-act'), `moral turpitude and detention at ${at}`);
  }
});
test('completed, attempted, planned, solicited: the loss that counts, § 1101(a)(43)(U)', () => {
  const at = f => one(DECEPTION, { inchoate: true, ...f }),
    m = f => rule(at(f), 'imm-fraud-af');
  /* Rad: an attempt or a conspiracy with an intended loss over $10,000 counts though no money was lost. */
  for (const attempted of ['attempt', 'conspiracy', '']) {
    assert.match(M.needsOf(m({ attempted })), /the loss the person intended/, attempted);
    assert.doesNotMatch(M.needsOf(m({ attempted })), /the victim loss tied to this count/, attempted);
    assert.ok(!rule(at({ attempted, loss: '10000' }), 'imm-fraud-af'), attempted);
    assert.match(out(at({ attempted, loss: '10000' })), /You entered an intended loss of \$10,000/);
    assert.match(M.needsOf(m({ attempted, loss: '10000.01' })), /intended loss of \$10,000\.01 that you entered/);
    assert.equal(m({ attempted, loss: '10000.01' }).status, 'depends');
  }
  assert.match(words(m({})), /Rad v\. Att’y Gen\./);
  assert.doesNotMatch(words(m({})), /Third Circuit has left/i, 'the point is settled there');
  /* A solicitation is not named in the statute, so both grounds wait for review at any figure that could meet them. */
  for (const f of [{}, { imposedMax: '12', loss: '50000' }]) {
    const v = at({ attempted: 'solicitation', ...f });
    for (const id of ['imm-theft-af', 'imm-fraud-af']) {
      assert.equal(rule(v, id).status, 'review', id);
      assert.match(words(rule(v, id)), /does not mention solicitation/);
    }
  }
  /* The one-year test is the same for an attempt. */
  assert.ok(!has(at({ attempted: 'attempt', imposedMax: '11' }), 'imm-theft-af'));
  assert.equal(rule(at({ attempted: 'attempt', imposedMax: '12' }), 'imm-theft-af').status, 'depends');
  /* A completed crime is measured by the actual loss, Singh v. Att’y Gen., 677 F.3d 503 (3d Cir. 2012). */
  assert.match(words(rule(one(DECEPTION), 'imm-fraud-af')), /loss must be actual/);
});
test('the loss belongs to the count of conviction, and an entry that does not fit its grade is questioned', () => {
  const w = words(rule(one(DECEPTION), 'imm-fraud-af'));
  assert.match(w, /tied to the count of conviction/);
  assert.match(w, /Repayment does not reduce it/);
  assert.match(w, /guideline loss figure is a different measure/);
  /* Theft graded on $100,000 or more: an entry of $9,000 cannot take the ground off by itself. */
  const low = rule(one(446, { loss: '9000' }), 'imm-fraud-af');
  assert.ok(low, 'the ground stays');
  assert.match(
    M.needsOf(low),
    /\$9,000 that you entered does not fit the grade of this count, which rests on \$100,000 or more/,
  );
  /* Theft graded on $2,000 at most: a loss of $12,500 may belong to other conduct. */
  const high = rule(one(450, { loss: '12500' }), 'imm-fraud-af');
  assert.match(M.needsOf(high), /graded on no more than \$2,000/);
  assert.match(M.needsOf(high), /tied to this count/);
  /* The grade alone never stands in for the loss. */
  assert.match(M.needsOf(rule(one(446), 'imm-fraud-af')), /the victim loss tied to this count is more than \$10,000/);
});

/* ---- the alternatives, each by its own elements ---- */
test('forgery: one year for the forgery ground, more than $10,000 for fraud, and an intent to injure is not deceit', () => {
  const v = one(FORGERY),
    f = rule(v, 'imm-forgery-fraud');
  assert.ok(f && has(v, 'imm-forgery-af'));
  assert.ok(!has(v, 'imm-fraud-af') && !has(v, 'imm-theft-af'), 'one entry for each ground');
  /* Bobb v. Att’y Gen., 458 F.3d 213 (3d Cir. 2006); Valansi v. Ashcroft, 278 F.3d 203 (3d Cir. 2002). */
  assert.equal(f.status, 'depends');
  assert.match(words(f), /Bobb/);
  assert.match(words(f), /Valansi/);
  assert.match(words(f), /intent to injure/);
  assert.match(
    M.needsOf(f),
    /rests on an intent to defraud, and the victim loss tied to this count is more than \$10,000/,
  );
  for (const [imposedMax, loss, forged, fraud] of [
    ['12', '10000', true, false],
    ['11', '10000.01', false, true],
  ]) {
    const x = one(FORGERY, { imposedMax, loss });
    assert.equal(has(x, 'imm-forgery-af'), forged);
    assert.equal(has(x, 'imm-forgery-fraud'), fraud);
    assert.ok(has(x, 'imm-fraud-cimt'), 'moral turpitude stays');
  }
});
test('counterfeit marks: retail value is not victim loss, and the fraud ground is an open question', () => {
  /* 18 Pa.C.S. § 4119(c) grades by number and retail value. Exactly the same words print for both grades. */
  for (const id of [MARK, 739]) {
    const v = one(id),
      f = rule(v, 'imm-mark-fraud');
    assert.ok(has(v, 'imm-forgery-af'), 'the counterfeiting ground');
    assert.equal(f.status, 'depends');
    assert.match(words(f), /retail value/i);
    assert.match(words(f), /no decision (?:was found|on)/i);
    assert.match(
      M.needsOf(f),
      /the victim loss tied to this count is more than \$10,000/,
      `line ${id}: a value over $10,000 answers nothing`,
    );
    assert.ok(!has(v, 'imm-fraud-af'));
    /* Matter of Kochlani, 24 I&N Dec. 128 (BIA 2007), decided 18 U.S.C. § 2320. */
    const c = rule(v, 'imm-mark-cimt');
    assert.equal(c.status, 'review');
    assert.match(words(c), /18 U\.S\.C\. § 2320/);
    assert.ok(!has(v, 'imm-fraud-cimt'), 'one entry on moral turpitude');
  }
  /* Fofana v. Ridge (3d Cir. 2004), non-precedential, on the former § 4119. */
  assert.ok(
    rule(one(MARK), 'imm-forgery-af').rule.authority.some(
      a => /Fofana/.test(a.cite) && /non-precedential/.test(a.cite),
    ),
  );
});
test('access devices: the convicted paragraph decides which grounds are in play, and each has its own test', () => {
  for (const id of [CARD, CARD_MADE, CARD_HELD])
    assert.deepEqual(
      bars(rule(one(id), 'imm-access-device')),
      ['Theft', 'Fraud or deceit', 'Counterfeiting'],
      `line ${id}`,
    );
  /* (a)(1)(ii) to (iv) name a card of another person, a revoked card and any other unauthorized use, and no false device. */
  for (const id of CARD_OTHERS)
    assert.deepEqual(bars(rule(one(id), 'imm-access-card')), ['Theft', 'Fraud or deceit'], `line ${id}`);
  /* § 4106.1 is about equipment. It takes nothing from anyone. */
  for (const id of [MAKER, MAKER_HELD])
    assert.deepEqual(bars(rule(one(id), 'imm-device-making')), ['Fraud or deceit', 'Counterfeiting'], `line ${id}`);
  for (const [id, k] of [
    [CARD, 'imm-access-device'],
    [658, 'imm-access-card'],
    [MAKER, 'imm-device-making'],
  ]) {
    const v = one(id),
      m = rule(v, k);
    assert.equal(m.status, 'depends');
    assert.match(words(m), /elements/);
    assert.match(bar(m, 'Fraud or deceit'), /loss tied to this count is more than \$10,000/);
    assert.match(
      bar(m, k === 'imm-access-card' ? 'Theft' : 'Counterfeiting'),
      /the judge orders confinement on this count with a maximum of one year or more/,
    );
    assert.ok(
      !has(v, 'imm-fraud-af') && !has(v, 'imm-theft-af') && !has(v, 'imm-forgery-af'),
      'one entry for the three grounds',
    );
  }
  assert.match(words(rule(one(MAKER), 'imm-device-making')), /injure/);
});
test('access devices: 6 to 11 months and exactly $10,000 each close only their own ground', () => {
  const at = f => one(CARD, f),
    m = f => rule(at(f), 'imm-access-device');
  assert.deepEqual(bars(m({ imposedMax: '11' })), ['Fraud or deceit']);
  assert.deepEqual(bars(m({ loss: '10000' })), ['Theft', 'Counterfeiting']);
  assert.deepEqual(bars(m({ imposedMax: '12', loss: '10000.01' })), ['Theft', 'Fraud or deceit', 'Counterfeiting']);
  assert.equal(m({ imposedMax: '12', loss: '10000.01' }).status, 'depends', 'the elements are still open');
  assert.match(bar(m({ imposedMax: '12' }), 'Theft'), /12 months that you entered meets the one-year test/);
  assert.match(bar(m({ imposedMax: '12' }), 'Fraud or deceit'), /is more than \$10,000/);
  const none = at({ imposedMax: '11', loss: '10000' });
  assert.ok(!has(none, 'imm-access-device'));
  assert.match(out(none), /11 months/);
  assert.match(out(none), /\$10,000/);
  for (const id of ['imm-fraud-cimt', 'imm-custody-other', 'imm-advice']) assert.ok(has(none, id), id);
  /* A use that failed is still a completed § 4106(a)(1), so both losses are named. */
  assert.match(words(m({})), /use that failed|failed use/i);
  /* The equipment section has no theft ground to keep. */
  assert.ok(!has(one(MAKER, { imposedMax: '11', loss: '0' }), 'imm-device-making'));
  /* A solicitation waits for review. */
  assert.equal(m({ inchoate: true, attempted: 'solicitation' }).status, 'review');
});
test('the conduct behind the plea never decides the category, on any surface', async () => {
  /* Al-Sharif, 734 F.3d 207; Lanoue, 142 F.4th 121: the elements do. */
  for (const r of rules.filter(r => r.area === 'immigration'))
    assert.doesNotMatch(r.text, /conduct in the plea decides/i, r.id);
  for (const id of [CARD, MAKER]) {
    const said = await everywhere(caseOf([charge(id)], ALIEN));
    nowhere(said, /conduct in the plea decides/i, 'the wrong test');
    assert.match(said.full, /elements/, `line ${id}`);
  }
});
test('land is not movable property: § 3921(b) has an entry of its own that says what is open', () => {
  const v = one(LAND),
    m = rule(v, 'imm-theft-land');
  assert.equal(m.status, 'depends');
  /* K.A. v. Att’y Gen., 997 F.3d 99 (3d Cir. 2021), read a transfer clause. Pennsylvania adds unlawful control. */
  assert.match(words(m), /unlawful control/);
  assert.match(words(m), /K\.A\./);
  assert.ok(!has(v, 'imm-theft-af'), 'the decisions on movable property are not claimed for land');
  assert.ok(!has(one(THEFT), 'imm-theft-land'));
});
test('no ground of immigration law ever says that it applies, whatever is entered', () => {
  for (const id of [
    THEFT,
    LAND,
    DECEPTION,
    RECEIVING,
    RETAIL,
    FORGERY,
    CARD,
    658,
    CARD_MADE,
    CARD_HELD,
    MAKER,
    MAKER_HELD,
    MARK,
  ])
    for (const f of [
      {},
      { imposedMax: '24', loss: '250000' },
      { inchoate: true, attempted: 'conspiracy', imposedMax: '24', loss: '250000' },
    ]) {
      const v = one(id, f);
      assert.ok(
        imm(v).every(m => m.status !== 'yes'),
        `line ${id}`,
      );
    }
});

/* ---- moral turpitude reads two other figures ---- */
test('the petty offense exception: one year allowed at most, and six months ordered at most', () => {
  const at = f => rule(one(THEFT_M3, f), 'imm-cimt-short');
  assert.match(words(at({})), /maximum penalty of one year or less, and a sentence of six months or less/);
  assert.doesNotMatch(words(at({})), /that you entered/);
  assert.match(words(at({ imposedMax: '6' })), /6 months that you entered is within the six-month limit/);
  assert.match(
    words(at({ imposedMax: '6' })),
    /only one such crime|the only such crime/,
    'and that is not the whole test',
  );
  for (const x of ['7', '11', '12'])
    assert.match(words(at({ imposedMax: x })), new RegExp(`${x} months that you entered is over the six-month limit`));
  /* Two years allowed: the exception is out, whatever is ordered. */
  const long = one(432, { imposedMax: '1' });
  assert.ok(has(long, 'imm-cimt-long') && !has(long, 'imm-cimt-short'));
});

/* ---- what cannot wait ---- */
test('advice, travel and detention stand first for a person who is not a citizen', async () => {
  const row = v => M.forClient(v.consequences, { noncitizen: true })[0];
  const t = row(one(THEFT));
  assert.match(
    t.headline,
    /^Before any plea, program or travel: immigration advice\. Detention can start at an arrest or a charge\. Theft with a one-year sentence/,
  );
  /* Not a theft, so no detention at arrest under the 2025 law, but detention after a conviction. */
  const d = row(one(1503));
  assert.match(
    d.headline,
    /^Before any plea, program or travel: immigration advice\. Detention without bond can follow a conviction\./,
  );
  assert.doesNotMatch(d.headline, /at an arrest/);
  /* Nothing specific: the advice still leads. */
  const plain = list.find(e => !e.removed && imm(one(e.id)).every(m => m.general)),
    p = row(one(plain.id));
  assert.match(p.headline, /^Before any plea, program or travel: immigration advice$/);
  /* On the short page and the case page. */
  const said = await everywhere(caseOf([charge(THEFT)], ALIEN));
  assert.match(
    said.short,
    /Before any plea, program or travel: immigration advice\. Detention can start at an arrest or a charge/,
  );
  /* Someone who said nothing about citizenship is not told that they are a noncitizen. */
  const none = await everywhere(caseOf([charge(THEFT)]));
  assert.doesNotMatch(none.short, /Before any plea, program or travel/);
});
test('travel is a risk before any conviction, and the rule says what the Supreme Court left open', () => {
  /* Blanche v. Lau, 609 U.S. 1 (2026): “has committed” is enough at the border, with no clear and convincing evidence there. The burden at the hearing was not decided. */
  for (const id of [THEFT, FORGERY, 1503]) {
    const v = one(id),
      m = rule(v, 'imm-travel');
    assert.equal(m.status, 'depends', `line ${id}`);
    assert.match(words(m), /Blanche v\. Lau/);
    assert.match(words(m), /does not need clear and convincing evidence/);
    assert.match(words(m), /burden at the later hearing/);
  }
  /* Read right after the advice, before the grounds. */
  const l = M.bySubject(one(THEFT).consequences.filter(m => m.rule.subject === 'immigration'))[0].items.map(
    m => m.rule.id,
  );
  assert.deepEqual(l.slice(0, 2), ['imm-advice', 'imm-travel']);
});
test('the 2025 detention law: a theft arrest is enough, the entry ground is asked in private, and the start date is a question', () => {
  const m = rule(one(THEFT), 'imm-custody-act');
  assert.equal(m.status, 'depends');
  assert.match(M.needsOf(m), /Ask this privately the same day/);
  assert.match(M.needsOf(m), /Not knowing is not a no/);
  assert.match(words(m), /A conviction is not required/);
  /* Cibrian Matute v. Jamison, No. 2:25-cv-07093 (E.D. Pa. Feb. 18, 2026): not for a 2006 arrest. One district judge. */
  assert.match(words(m), /January 29, 2025/);
  assert.match(words(m), /does not bind/);
  /* Forgery, cards and counterfeit marks are not named, and no decision was found. That is not a clearance. */
  for (const id of [FORGERY, CARD, 658, MAKER, MARK]) {
    const v = one(id),
      o = rule(v, 'imm-custody-other');
    assert.ok(!has(v, 'imm-custody-act'), `line ${id}`);
    assert.equal(o.status, 'review');
    assert.match(words(o), /no decision was found/i);
    assert.match(words(o), /privately the same day/);
  }
  /* A theft count beside it brings the law in. */
  assert.ok(has(view([charge(CARD), charge(RECEIVING)]), 'imm-custody-act'));
});

/* ---- the client, the court and the questions ---- */
const CLIENT_BLOCK = async (charges, o = {}) => {
  const all = (await pages('client', caseOf(charges, o))).join(' ');
  return flat(
    /Immigration (If you are not a U\.S\. citizen.*?)(?: Firearms | Driving | Work | Licenses and jobs | Your record | Family, housing| What may help| Programs| Sex)/.exec(
      all,
    )[1],
  );
};
test('the client page says what to ask, of whom, and before what', async () => {
  const t = await CLIENT_BLOCK([charge(THEFT)], ALIEN);
  assert.match(t, /a plea, a conviction or even a court program can lead to deportation, detention/);
  assert.match(
    t,
    /Before you agree to a plea or a program, even for a lesser charge, talk to your lawyer and an immigration lawyer/,
  );
  assert.match(t, /what the exact offense and the exact sentence would do/);
  assert.match(t, /detained now, before any conviction/);
  assert.match(t, /Do not leave the country while the charge is open/);
  /* 6 to 12 months counts as a year, for a ground that turns on it. E07. */
  assert.match(t, /6 to 12 months can count as a full year, even if it is suspended/);
  assert.match(t, /low minimum/);
  /* A possession count has no one-year ground, so that sentence stays off its page. */
  const d = await CLIENT_BLOCK([charge(1503)], ALIEN);
  assert.doesNotMatch(d, /6 to 12 months/);
  assert.match(d, /even with no jail time/);
  /* 6 to 11 months entered: the theft ground is off the list, and so is that sentence. */
  assert.doesNotMatch(await CLIENT_BLOCK([charge(THEFT, { imposedMax: '11' })], ALIEN), /6 to 12 months/);
  for (const x of [t, d]) {
    assert.doesNotMatch(x, /moral turpitude|aggravated felony|§|the person|the defendant|[—–]/i);
    assert.doesNotMatch(x, /(?<!If )you are not a U\.S\. citizen/i, 'the sheet never states a status');
    assert.doesNotMatch(x, /\b(?:safe plea|will be deported|guarantee)\b/i);
    for (const s of x.split(/(?<=[.”]) (?=[A-Z])/)) assert.ok(s.length <= 280, s);
  }
  /* It reads the same whether or not the lawyer answered the question about citizenship. */
  assert.equal(await CLIENT_BLOCK([charge(THEFT)]), t);
});
test('in court nothing about status is asked, and no figure entered here is shown', async () => {
  const said = await everywhere(caseOf([charge(DECEPTION, { imposedMax: '12', loss: '12500' })], ALIEN));
  /* The warning goes to everyone, in the words of the app or of Rule 590 as amended for 2027. */
  assert.match(
    said.plea,
    /If (?:you are|the defendant is) not a (?:U\.S\. citizen|citizen of the United States), [^.]*deportation/,
  );
  assert.match(said.plea, /The court does not ask about immigration status/);
  assert.doesNotMatch(said.plea, /12,500|one-year test|that you entered/);
  assert.doesNotMatch(said.client, /12,500|that you entered/);
  assert.match(said.full, /12 months that you entered/);
});
test('the two figures are asked only for a noncitizen, only where a ground turns on them, and stay once answered', () => {
  const asks = (id, f = {}, profile = { noncitizen: true }) => M.asksOf(view([charge(id, f)], { profile }).live[0]);
  assert.ok(asks(THEFT).includes('imposedMax') && !asks(THEFT).includes('loss'));
  assert.ok(asks(DECEPTION).includes('imposedMax') && asks(DECEPTION).includes('loss'));
  assert.ok(asks(CARD).includes('imposedMax') && asks(CARD).includes('loss'));
  assert.ok(asks(FORGERY).includes('imposedMax') && asks(FORGERY).includes('loss'));
  for (const id of [THEFT, DECEPTION, CARD])
    assert.ok(
      !asks(id, {}, {}).some(k => ['imposedMax', 'loss'].includes(k)),
      `line ${id}, nothing said about citizenship`,
    );
  assert.ok(!asks(1503).some(k => ['imposedMax', 'loss'].includes(k)), 'a drug ground needs neither');
  assert.ok(asks(DECEPTION, { imposedMax: '11', loss: '10000' }).includes('imposedMax'), 'an answer can be corrected');
  assert.ok(asks(DECEPTION, { imposedMax: '11', loss: '10000' }).includes('loss'));
  assert.ok(!asks(DECEPTION).includes('attempted') && asks(DECEPTION, { inchoate: true }).includes('attempted'));
  const term = Asks.COUNT.imposedMax,
    loss = Asks.COUNT.loss;
  assert.match(term.label, /judge orders on this count/);
  assert.match(term.why, /6 to 12 months enter 12/);
  assert.match(term.why, /364 days enter 11/);
  assert.match(term.why, /suspended time/);
  assert.match(term.why, /house arrest with electronic monitoring/);
  assert.match(term.why, /most the law allows and the guideline range are other numbers/);
  assert.match(loss.label, /on this count/);
  assert.match(loss.why, /before any repayment/);
  assert.match(loss.why, /dismissed and uncharged conduct/);
  assert.match(loss.why, /attempt or a conspiracy[^.]*intended/);
  assert.match(loss.why, /case total, a retail value and a guideline loss figure are other numbers/);
  assert.match(loss.why, /not split by count, leave this blank/);
  assert.match(Asks.COUNT.attempted.why, /immigration/i);
});
test('an answer on one count says nothing about the next one', () => {
  const v = view([charge(THEFT, { imposedMax: '11' }), charge(RECEIVING)]);
  const l = v.consequences.filter(m => m.rule.id === 'imm-theft-af');
  assert.deepEqual(
    l.map(m => m.ids),
    [[2]],
  );
  assert.match(out(v), /11 months/);
});

/* The loss is tied to “the specific counts covered by the conviction,” Nijhawan, 557 U.S. at 42, and the losses of all victims are taken together, Rad, 983 F.3d at 669.
   Sokpa-Anku v. Lynch, 835 F.3d 793, 795–96 (8th Cir. 2016), added three related counts of one conviction, $9,860, $6,271 and $4,983, and left unrelated counts open. No Third Circuit ruling on several counts was found, so both readings have to be on the page. */
test('several fraud counts: a low loss on one does not end the question while the counts together could pass $10,000', () => {
  const count = l => charge(DECEPTION, l === null ? {} : { loss: l }),
    of = (...l) => view(l.map(count)),
    on = (v, id = 'imm-fraud-af') =>
      v.consequences
        .filter(m => m.rule.id === id)
        .flatMap(m => m.ids)
        .sort();
  assert.deepEqual(on(of('9860', '6271', '4983')), [1, 2, 3]);
  /* Exactly $10,000 together is not more than $10,000. One cent more is. */
  assert.deepEqual(on(of('6000', '4000')), []);
  assert.match(out(of('6000', '4000')), /a loss of \$6,000 on this count and \$10,000 on the fraud counts together/);
  assert.deepEqual(on(of('6000', '4000.01')), [1, 2]);
  assert.deepEqual(on(of('9999.90', '0.10')), [], 'cents add up without a rounding error');
  const sum = words(rule(of('6000', '4000.01'), 'imm-fraud-af'));
  assert.match(sum, /the victim loss tied to this count, alone or with related counts, is more than \$10,000/);
  assert.match(sum, /The \$6,000 that you entered is not over \$10,000 by itself/);
  assert.match(sum, /the fraud counts come to \$10,000\.01 together/);
  assert.match(sum, /No Third Circuit ruling on that was found/);
  assert.equal(rule(of('6000', '4000.01'), 'imm-fraud-af').status, 'depends');
  /* Another fraud count with nothing entered leaves the sum unknown. */
  assert.deepEqual(on(of('6000', null)), [1, 2]);
  assert.match(words(rule(of('6000', null), 'imm-fraud-af')), /another fraud count has no loss entered/);
  /* One count over the limit settles the figure for that count alone. */
  const big = of('12500', '1000').consequences.filter(m => m.rule.id === 'imm-fraud-af');
  assert.match(M.needsOf(big.find(m => m.ids.includes(1))), /The \$12,500 that you entered is over \$10,000/);
  assert.match(M.needsOf(big.find(m => m.ids.includes(2))), /\$1,000 that you entered is not over \$10,000 by itself/);
  /* The other kinds of fraud count are added too, and each ground of an access device count keeps its own test. */
  const mixed = view([charge(DECEPTION, { loss: '6000' }), charge(CARD, { loss: '5000', imposedMax: '11' })]);
  assert.deepEqual(on(mixed), [1]);
  assert.deepEqual(bars(rule(mixed, 'imm-access-device')), ['Fraud or deceit']);
  assert.match(bar(rule(mixed, 'imm-access-device'), 'Fraud or deceit'), /come to \$11,000 together/);
  /* A withdrawn count is not a count of the conviction. A theft count has no ground on loss. */
  assert.deepEqual(on(view([count('6000'), charge(DECEPTION, { loss: '6000' }, { outcome: 'withdrawn' })])), []);
  assert.deepEqual(on(view([count('6000'), charge(THEFT, { loss: '6000' })])), []);
});
test('several fraud counts: the offer is measured by its own counts, and one count alone reads as before', () => {
  const s = caseOf([charge(DECEPTION, { loss: '6000' }), charge(DECEPTION, { loss: '6000' })], {
    ...ALIEN,
    offer: [charge(DECEPTION, { loss: '6000' }, { uid: 'o1' })],
    side: 'offer',
  });
  assert.ok(!has(M.caseView(s, 'offer'), 'imm-fraud-af'), 'one count of $6,000');
  assert.ok(has(M.caseView(s, 'charged'), 'imm-fraud-af'), 'two counts of $6,000');
  const off = M.compareView(s).moved.find(x => x.id === 'immigration');
  assert.ok(
    off.gone.some(t => /Fraud with a loss/.test(t)),
    JSON.stringify(off),
  );
  /* The term is measured on each count by itself. The sum of two terms matters only for the bar on admission at five years. */
  const terms = view([charge(THEFT, { imposedMax: '6' }), charge(THEFT, { imposedMax: '6' })]);
  assert.ok(!has(terms, 'imm-theft-af'));
  assert.match(
    M.needsOf(rule(one(DECEPTION), 'imm-fraud-af')),
    /the victim loss tied to this count is more than \$10,000$/,
  );
  /* Where the losses of related counts can matter, the reason for one count says so. */
  assert.match(out(one(DECEPTION, { loss: '6000' })), /losses of related counts can be added/);
  assert.match(words(rule(one(DECEPTION), 'imm-fraud-af')), /the victims together lost more than \$10,000/);
  assert.match(Asks.COUNT.loss.why, /all victims together/);
});
test('several fraud counts: a charge that ended or is only looked up is read as one more count', () => {
  const s = caseOf(
      [
        charge(DECEPTION, { loss: '4000' }),
        charge(DECEPTION, { loss: '4000' }),
        charge(DECEPTION, { loss: '4000' }, { outcome: 'withdrawn' }),
      ],
      ALIEN,
    ),
    page = c => M.charge(c, s.prs, 1, M.aboutOf(s));
  /* The two that count come to $8,000. With the third the sum is $12,000. */
  assert.ok(!has(M.caseView(s), 'imm-fraud-af'));
  assert.ok(!has(page(s.charges[0]), 'imm-fraud-af'));
  assert.match(M.needsOf(rule(page(s.charges[2]), 'imm-fraud-af')), /come to \$12,000 together/);
  const look = loss => page(charge(DECEPTION, { loss }, { uid: 'look' }));
  assert.match(M.needsOf(rule(look('2000.01'), 'imm-fraud-af')), /come to \$10,000\.01 together/);
  assert.ok(!has(look('2000'), 'imm-fraud-af'));
  assert.match(out(look('2000')), /a loss of \$2,000 on this count and \$10,000 on the fraud counts together/);
});

/* ---- the offer ---- */
test('an offer to a charge with the same grounds under another name does not read as if they were gone', () => {
  const state = (a, b, f = {}) =>
      caseOf([charge(a)], { ...ALIEN, offer: [charge(b, f, { uid: 'o1' })], side: 'offer' }),
    of = (a, b, f) => M.compareView(state(a, b, f)).moved.find(x => x.id === 'immigration');
  /* Theft to a card offense: theft and detention can still follow. */
  const x = of(THEFT, CARD);
  assert.ok(!x || !x.gone.some(t => /Theft with a one-year/.test(t)), JSON.stringify(x && x.gone));
  assert.ok(x.may.some(t => /Access device/.test(t)));
  /* Deception to forgery: the fraud ground stays, the theft ground ends, the forgery ground is new. */
  const y = of(DECEPTION, FORGERY);
  assert.ok(!y.gone.some(t => /Fraud with a loss/.test(t)), JSON.stringify(y.gone));
  assert.ok(y.gone.some(t => /Theft with a one-year/.test(t)));
  assert.ok(y.added.some(t => /Forgery-type/.test(t)));
  /* An arrest for theft was enough for detention, whatever the plea. */
  const c = M.compareView(state(THEFT, FORGERY));
  assert.ok(!c.moved.some(m => m.gone.some(t => /Mandatory immigration custody/.test(t))));
  assert.ok(c.stays.some(s => s.id === 'admission'));
});
