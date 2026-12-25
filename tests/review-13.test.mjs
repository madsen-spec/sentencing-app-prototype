/* Item 13 of the December 24, 2026 review: fines, gain, costs and collection kept apart.
 * Each expected figure was worked out by hand from the statute named beside it. None was copied from the app.
 * Ordinary limits, 18 Pa.C.S. § 1101(1)–(7): murder $50,000, F-1 and F-2 $25,000, F-3 $15,000, M-1 $10,000, M-2 $5,000, M-3 $2,500. Paragraph (8) allows twice the gain where that is more, so a gain matters above half the ordinary limit. */
import {
  test,
  assert,
  server,
  M,
  rules,
  list,
  charge,
  caseOf,
  everywhere,
  nowhere,
  flat,
  row,
  done,
} from './review/kit.mjs';
const { COUNT } = await server.ssrLoadModule('/src/app/questions.js'),
  Plain = await server.ssrLoadModule('/src/app/plain.js');

const clean = s => flat(s || ''),
  own = (key, facts = {}, more = {}) => charge(0, facts, { spec: { own: key }, ...more }),
  see = (c, prs = '0') => M.charge(c, prs),
  one = c => caseOf([c], { prs: '0' }),
  /* The other fines beside the ordinary one: what each says, and whether it fits what was entered. */
  fines = v => M.altsOf(v.solo, 'fine').map(a => [clean(a.both || a.together), a.status]),
  names = v => M.altsOf(v.solo, 'fine').map(a => clean(M.altName(a))),
  words = v => clean([...M.notesFor(v), ...v.min.notes].map(n => n.text + ' ' + (n.cite || '')).join(' | ')),
  rule = id => rules.find(r => r.id === id),
  hit = (v, id) => v.consequences.find(m => m.rule.id === id),
  says = m => clean([m.rule.title, m.rule.text, m.needs || m.rule.needs, m.rule.note].filter(Boolean).join(' | '));
/* Theft by unlawful taking, § 3921(a), one line for each grade. 430 is F-3, more than $2,000 to $25,000, which is where property worth $8,000 falls: § 3903(a.1). */
const F2 = 427,
  F3 = 430,
  M1 = 431,
  M2 = 432,
  M3 = 2368,
  PROVEN = { gainStatus: 'proven', gain: '8000' };

/* ---- 18 Pa.C.S. § 1101(8) ---- */
test('§ 3921(a) F-3: the value of the property never becomes a gain', async () => {
  assert.match(list.find(e => e.id === F3).desc, />\$2,000-\$25,000/);
  const v = see(charge(F3));
  assert.equal(v.row.grade, 'F-3');
  assert.equal(clean(v.fine), 'Up to $15,000');
  /* Not known: no figure for a gain, only the condition and the measure. Half of $15,000 is $7,500. */
  assert.deepEqual(fines(v), [['Up to twice the gain', 'open']]);
  assert.match(names(v)[0], /proven gain of more than \$7,500 \(§ 1101\(8\)\)/);
  assert.match(words(v), /What the property was worth, what the victim lost and what restitution comes to do not show/);
  const said = await everywhere(one(charge(F3)));
  nowhere(said, /\$16,000|\$8,000|\$30,000|\$50,000/, 'a gain nobody entered');
  for (const k of ['detail', 'totals', 'plea', 'short', 'full', 'client']) {
    assert.match(said[k], /[Uu]p to \$15,000/, k);
    assert.match(said[k], /more than \$7,500/, k + ' names the gain that would matter');
    assert.match(said[k], /twice/, k);
  }
  /* A price that was entered to grade a retail theft is the store's price, not the person's gain. */
  const shop = see(charge(595, { retailValue: '8000', retailKind: 'ordinary', retailOffense: '1' }));
  assert.equal(shop.row.grade, 'F-3');
  assert.deepEqual(fines(shop), [['Up to twice the gain', 'open']]);
  nowhere(
    await everywhere(one(charge(595, { retailValue: '8000', retailKind: 'ordinary', retailOffense: '1' }))),
    /\$16,000/,
    'a price is not a gain',
  );
});
test('a proven gain of $8,000 on an F-3: ordinary $15,000, possible $16,000, restitution separate', async () => {
  const v = see(charge(F3, PROVEN)),
    said = await everywhere(one(charge(F3, PROVEN)));
  assert.equal(clean(v.fine), 'Up to $15,000');
  assert.deepEqual(fines(v), [['Up to $16,000', 'fits']]);
  assert.match(names(v)[0], /proven gain of \$8,000, as entered \(§ 1101\(8\)\)/);
  for (const k of ['detail', 'totals', 'plea', 'short', 'full', 'client']) {
    assert.match(said[k], /[Uu]p to \$15,000/, k);
    assert.match(said[k], /[Uu]p to \$16,000/, k);
  }
  /* The two figures are never run together or added up. */
  nowhere(said, /\$31,000|\$15,000 to \$16,000|\$23,000/, 'one fine');
  /* Who finds the gain: Southern Union for the general rule, and no Pennsylvania decision on this paragraph. */
  assert.match(words(v), /Southern Union Co\. v\. United States, 567 U\.S\. 343 \(2012\)/);
  assert.match(words(v), /No Pennsylvania decision on § 1101\(8\) was found/);
  assert.match(words(v), /does not say whether the gain is gross or net/);
  /* Southern Union binds the state courts too, so who finds it is not left open. */
  assert.match(
    words(v),
    /found by a jury beyond a reasonable doubt, or admitted\. This federal rule binds Pennsylvania courts/,
  );
  /* Restitution is its own order, in full: § 1106(a), (c)(1); 42 Pa.C.S. § 9721(c). */
  assert.match(words(v), /[Rr]estitution is separate/);
  assert.ok(hit(v, 'civ-restitution'));
  assert.doesNotMatch(clean(hit(v, 'civ-restitution').rule.text), /\$\d/);
  assert.match(said.full, /Southern Union/);
});
test('the exact boundary of each grade: half the ordinary limit changes nothing, one cent more does', () => {
  for (const [id, cap, half, over, twice] of [
    [F2, 'Up to $25,000', '12500', '12500.01', 'Up to $25,000.02'],
    [F3, 'Up to $15,000', '7500', '7500.01', 'Up to $15,000.02'],
    [M1, 'Up to $10,000', '5000', '5000.01', 'Up to $10,000.02'],
    [M2, 'Up to $5,000', '2500', '2500.01', 'Up to $5,000.02'],
    [M3, 'Up to $2,500', '1250', '1250.01', 'Up to $2,500.02'],
  ])
    for (const gainStatus of ['proven', 'claimed']) {
      const at = gain => see(charge(id, { gainStatus, gain }));
      assert.equal(clean(at(half).fine), cap);
      assert.deepEqual(fines(at(half)), [], id + ' at half the limit');
      assert.deepEqual(fines(at('1')), [], id + ' far below');
      assert.equal(clean(at(over).fine), cap);
      assert.deepEqual(fines(at(over)), [[twice, gainStatus === 'proven' ? 'fits' : 'open']], id + ' a cent above');
    }
  /* Lower than the limit, and nothing at all, on the F-3: $5,000, $7,499.99, $0. */
  for (const gain of ['5000', '7499.99', '7,500', '$7,500.00', '0'])
    assert.deepEqual(fines(see(charge(F3, { gainStatus: 'proven', gain }))), [], gain);
  assert.deepEqual(fines(see(charge(F3, { gainStatus: 'proven', gain: '$8,000' }))), [['Up to $16,000', 'fits']]);
  /* It says why nothing moved. */
  const left = facts => clean(JSON.stringify(M.leftOutOf([see(charge(F3, facts))])));
  assert.match(left({ gainStatus: 'proven', gain: '7500' }), /proven gain of \$7,500 leaves the limit at \$15,000/);
  assert.match(left({ gainStatus: 'claimed', gain: '5000' }), /gain of \$5,000 would leave the limit at \$15,000/);
});
test('a claimed or disputed gain is one result for each figure, and none of them is proven', async () => {
  const v = see(charge(F3, { gainStatus: 'claimed', gain: '9000', gainOther: '8000' }));
  assert.equal(clean(v.fine), 'Up to $15,000');
  assert.deepEqual(fines(v), [
    ['Up to $18,000', 'open'],
    ['Up to $16,000', 'open'],
  ]);
  for (const n of names(v)) {
    assert.match(n, /if it is proven/);
    assert.doesNotMatch(n, /as entered|as the court ruled/);
  }
  /* The lower figure stays below $7,500, so only the higher one can raise the limit. */
  assert.deepEqual(fines(see(charge(F3, { gainStatus: 'claimed', gain: '9000', gainOther: '5000' }))), [
    ['Up to $18,000', 'open'],
  ]);
  assert.deepEqual(fines(see(charge(F3, { gainStatus: 'claimed', gain: '8000', gainOther: '8000' }))), [
    ['Up to $16,000', 'open'],
  ]);
  /* An amount with nothing said about it is not proof. */
  assert.deepEqual(fines(see(charge(F3, { gain: '8000' }))), [['Up to $16,000', 'open']]);
  assert.match(names(see(charge(F3, { gain: '8000' })))[0], /if it is proven/);
  /* Proven, but no amount: the amount is asked for and none is made up. */
  const no = see(charge(F3, { gainStatus: 'proven' }));
  assert.deepEqual(fines(no), [['Up to twice the gain', 'open']]);
  assert.match(words(no), /with no amount/);
  const said = await everywhere(one(charge(F3, { gainStatus: 'claimed', gain: '9000', gainOther: '8000' })));
  for (const k of ['totals', 'plea', 'short', 'full', 'client']) {
    assert.match(said[k], /[Uu]p to \$15,000/, k);
    assert.match(said[k], /[Uu]p to \$18,000/, k);
    assert.match(said[k], /[Uu]p to \$16,000/, k);
  }
  nowhere(said, /gain[^.]{0,60}as entered/, 'a claim is not a finding');
});
test('“nothing gained” takes the higher fine away and says so. A blank never does', () => {
  const none = see(charge(F3, { gainStatus: 'none' }));
  assert.deepEqual(fines(none), []);
  assert.equal(clean(none.fine), 'Up to $15,000');
  assert.match(clean(JSON.stringify(M.leftOutOf([none]))), /gained nothing from the offense/);
  /* It says nothing about a mandatory minimum. */
  assert.doesNotMatch(clean(JSON.stringify(none.min.notes)), /gained nothing/);
  assert.deepEqual(fines(see(charge(F3, { gainStatus: '' }))), [['Up to twice the gain', 'open']]);
});
test('the gain is asked about where a person can take or earn money, and nowhere a statute sets its own measure', () => {
  const asks = c => M.asksOf(see(c));
  for (const id of [F2, F3, M1, M2, M3]) assert.ok(asks(charge(id)).includes('gainStatus'), String(id));
  for (const k of ['gainStatus', 'gain', 'gainOther']) assert.ok(COUNT[k], k);
  assert.match(clean(COUNT.gainStatus.label + COUNT.gain.label), /gain/i);
  assert.match(clean(COUNT.gain.why), /not what the property was worth|not the value/);
  /* The amount is asked for once there is a gain, a second one only where the gain is disputed, and neither where nothing was gained. */
  const amounts = facts => asks(charge(F3, facts)).filter(a => /^gain/.test(a));
  assert.deepEqual(amounts({}), ['gainStatus']);
  assert.deepEqual(amounts(PROVEN), ['gainStatus', 'gain']);
  assert.deepEqual(amounts({ ...PROVEN, gainOther: '9000' }), ['gainStatus', 'gain']);
  assert.deepEqual(amounts({ gainStatus: 'claimed' }), ['gainStatus', 'gain', 'gainOther']);
  assert.deepEqual(amounts({ gainStatus: 'none', gain: '8000' }), ['gainStatus']);
  assert.deepEqual(amounts({ gain: '8000' }), ['gainStatus', 'gain']);
  /* The Drug Act looks to assets and profits, § 780-113(f). DUI fines are fixed by § 3804. Money laundering has twice the value, § 5111(b). An assault brings no gain. */
  for (const id of [1551, 2034, 950, 98]) assert.ok(!asks(charge(id)).includes('gainStatus'), String(id));
  assert.deepEqual(
    fines(see(charge(2034, PROVEN))).filter(([t]) => !/^\$2,500 to \$15,000$/.test(t)), // the fine of the felony after § 3802(h)(1), item 7
    [],
  );
  assert.doesNotMatch(clean(see(charge(1551, PROVEN)).fine + fines(see(charge(1551, PROVEN)))), /\$16,000/);
});
test('three counts: $1,500 to $50,000, and to $51,000 with that gain. The other limits stay fixed', async () => {
  /* F-1 aggravated assault $25,000, a § 3804(c)(2) DUI $1,500 to $10,000, F-3 theft $15,000. */
  /* The earlier DUI is an ordinary conviction whose record was seen, so only the gain is open (item 7). */
  const earlier = {
      id: 'd1',
      kind: 'dui',
      what: 'dui',
      state: 'pa',
      seen: 'yes',
      offense: '2019-03-02',
      convicted: '2019-09-10',
      sentenced: '2019-09-10',
    },
    l = facts =>
      caseOf([charge(98), charge(2034), charge(F3, facts)], {
        prs: '0',
        dates: { offense: '2026-08-12' },
        history: { dui: 'some', list: [earlier] },
      }),
    v = M.caseView(l({})),
    p = M.caseView(l(PROVEN)),
    f = x => clean(x.both || x.together);
  assert.equal(f(row(v, 'fine')), '$1,500 to $50,000');
  const open = row(v, 'fine').alts;
  assert.equal(open.length, 1);
  /* $25,000 + $10,000 = $35,000, and the theft has no figure until the gain has one. */
  assert.match(f(open[0]), /^\$1,500 to \$35,000, plus up to twice the gain on charge 3$/);
  assert.equal(f(row(p, 'fine')), '$1,500 to $50,000');
  assert.deepEqual(
    row(p, 'fine').alts.map(a => [f(a), a.status]),
    [['$1,500 to $51,000', 'fits']],
  );
  const said = await everywhere(l(PROVEN));
  for (const k of ['totals', 'short', 'full', 'client']) {
    assert.match(said[k], /\$1,500 to \$50,000/, k);
    assert.match(said[k], /\$1,500 to \$51,000/, k);
  }
  nowhere(await everywhere(l({})), /\$51,000/, 'no gain was entered');
  /* At $7,500 nothing changes. */
  assert.deepEqual(row(M.caseView(l({ gainStatus: 'proven', gain: '7500' })), 'fine').alts, []);
});
test('two counts with a proven gain each are read together, and cents are kept', () => {
  const f = x => clean(x.both || x.together),
    two = M.caseView(caseOf([charge(F3, PROVEN), charge(M1, { gainStatus: 'proven', gain: '6000' })], { prs: '0' })),
    r = row(two, 'fine');
  assert.equal(f(r), 'Up to $25,000');
  /* $16,000 and $12,000. */
  assert.deepEqual(
    r.alts.map(a => [f(a), a.status]),
    [['Up to $28,000', 'fits']],
  );
  const odd = M.caseView(caseOf([charge(F3, { gainStatus: 'proven', gain: '7500.01' }), charge(M1)], { prs: '0' }));
  assert.ok(
    row(odd, 'fine').alts.some(a => f(a) === 'Up to $25,000.02'),
    JSON.stringify(row(odd, 'fine').alts.map(f)),
  );
});
test('the gain follows a count into the offer and the comparison', async () => {
  const state = caseOf([charge(F3, PROVEN)], {
    prs: '0',
    offer: [{ ...charge(M1, PROVEN), uid: 'o1' }],
    side: 'offer',
  });
  const said = await everywhere(state);
  /* M-1: $10,000 ordinary, $16,000 with the gain. */
  for (const k of ['short', 'full', 'client']) {
    assert.match(said[k], /[Uu]p to \$10,000/, k);
    assert.match(said[k], /[Uu]p to \$16,000/, k);
  }
});

/* ---- 42 Pa.C.S. § 9726 ---- */
test('a fine that no statute requires needs findings, and an agreement does not replace them', async () => {
  for (const id of [F3, 98, 1551, 2034]) assert.ok(hit(see(charge(id)), 'fine-findings'), String(id));
  const m = hit(see(charge(F3)), 'fine-findings'),
    t = clean(m.rule.text);
  assert.match(t, /gain/);
  assert.match(t, /deter/);
  assert.match(t, /able to pay/);
  assert.match(t, /restitution/);
  assert.match(t, /agree/);
  /* A fine the statute requires is left out: Gaither n.1, for the $1,500 of § 3804(c)(2)(ii). */
  assert.match(t, /[Uu]nless a statute requires|does not require/);
  const cites = clean(m.rule.authority.map(a => a.cite).join(' '));
  assert.match(cites, /42 Pa\.C\.S\. § 9726/);
  assert.match(cites, /Commonwealth v\. Ford, 217 A\.3d 824/);
  assert.match(cites, /Gaither, 2026 PA Super 99/);
  const said = await everywhere(one(charge(F3)));
  assert.match(said.full, /able to pay/);
  /* Gaither was a summary offense: two fines of $150 for harassment. A fine of up to $300 is the court's choice too. The fixed fines of the Vehicle Code are not. */
  for (const k of ['disorderly-fighting', 'retail-theft-summary']) assert.ok(hit(see(own(k)), 'fine-findings'), k);
  for (const k of ['reckless-driving', 'suspended-first', 'suspended-dui-first'])
    assert.ok(!hit(see(own(k)), 'fine-findings'), k);
});
test('the result as data keeps the larger amount of a drug fine, the cents, and each fine that waits for a fact', async () => {
  const { outcome } = await server.ssrLoadModule('/src/app/outcome.js'),
    of = c => JSON.parse(clean(JSON.stringify(outcome(see(c)))));
  const drug = of(charge(1551)).fine;
  assert.deepEqual([drug.from, drug.to, drug.orMore], [0, 250000, true]);
  assert.match(drug.words, BOTH);
  const plain = of(charge(98)).fine;
  assert.deepEqual(plain, { from: 0, to: 25000 });
  const open = of(charge(F3)).conditional.find(c => c.fine);
  assert.equal(open.status, 'open');
  assert.equal(open.fine.words, 'Up to twice the gain');
  assert.equal(open.maximum, null);
  assert.deepEqual(open.open, ['what the person gained from the offense']);
  const proven = of(charge(F3, PROVEN)).conditional.find(c => c.fine);
  assert.deepEqual([proven.status, proven.fine], ['fits', { from: 0, to: 16000 }]);
  assert.match(proven.source, /18 Pa\.C\.S\. § 1101\(8\)/);
  const cent = of(charge(F3, { gainStatus: 'proven', gain: '7500.01' })).conditional.find(c => c.fine);
  assert.equal(cent.fine.words, 'Up to $15,000.02');
  assert.equal(of(own('mcare-fraud-first', { mcarePrior: 'no' })).fine.each, 'violation');
});

/* ---- the Drug Act's larger amount ---- */
const BOTH = /or a larger amount sufficient to exhaust the assets used in and the profits from the illegal activity/,
  PLAIN = /property used in the crime and the profits from it/;
test('fentanyl: $250,000 or a larger amount that exhausts the assets used and the profits, on every surface', async () => {
  for (const [id, figure] of [
    [1551, 'Up to $250,000'],
    [1553, 'Up to $500,000'], // a second offense, § 780-115: twice the fine
    [1335, 'Up to $100,000'], // cocaine, § 780-113(f)(1.1)
    [1729, 'Up to $50,000'], // § 780-113(p)(2)
  ]) {
    const v = see(charge(id));
    assert.ok(clean(v.fine).startsWith(figure + ', or a larger amount'), id + ' ' + clean(v.fine));
    assert.match(clean(v.fine), BOTH);
    const said = await everywhere(one(charge(id)));
    nowhere(said, /based on profits/, id + ': the assets were dropped');
    for (const k of ['detail', 'totals', 'plea', 'short', 'full']) assert.match(said[k], BOTH, id + ' ' + k);
    assert.match(said.client, PLAIN, id + ' client');
    /* § 780-113 names no one who sets the larger amount and no way to measure it. */
    assert.match(words(v), /does not say who sets the larger amount, or how the assets and the profits are measured/);
    assert.match(words(v), /No Pennsylvania decision on this clause was found/);
  }
  /* A Schedule IV drug has no such clause: § 780-113(f)(3), $10,000. */
  const four = list.find(
    e => /^35 P\.S\. § 780-113\(a\)\(30\)/.test(e.cite) && /[Ss]ched(ule)? IV\b/.test(e.desc) && !e.parent,
  );
  assert.equal(clean(see(charge(four.id)).fine), 'Up to $10,000');
  assert.doesNotMatch(words(see(charge(four.id))), /larger amount/);
});
test('marijuana of unknown weight: $15,000, or $100,000 with the larger amount above 1,000 pounds', async () => {
  const id = 1361,
    v = see(charge(id));
  assert.match(clean(v.fine), /^Up to \$15,000, or up to \$100,000 or a larger amount sufficient to exhaust/);
  assert.match(clean(v.fine), BOTH);
  assert.match(clean(v.fine), /if the marijuana weighed more than 1,000 pounds$/);
  const said = await everywhere(one(charge(id)));
  for (const k of ['detail', 'plea', 'short', 'full']) assert.match(said[k], BOTH, k);
});
test('a total with a drug count keeps both parts, and says it can be more', async () => {
  /* $250,000 and $15,000. */
  const state = caseOf([charge(1551), charge(F3, { gainStatus: 'none' })], { prs: '0' }),
    r = row(M.caseView(state), 'fine');
  assert.equal(clean(r.both || r.together), 'Up to $265,000, or more');
  assert.match(
    clean(r.gaps.join(' ')),
    /[Cc]harge 1: .*larger amount.*assets used in and the profits from the illegal activity/,
  );
  const said = await everywhere(state);
  for (const k of ['totals', 'short', 'full']) assert.match(said[k], /assets used in and the profits from/, k);
  assert.match(said.client, PLAIN);
  nowhere(said, /based on profits/, 'two counts');
});
test('no line shortens the measure of a fine to “based on profits” or “based on value”', () => {
  for (const e of list)
    for (const f of [{}, { inchoate: true }]) {
      const v = see(charge(e.id, f));
      assert.doesNotMatch(clean(v.fine), /based on/, e.id + ' ' + e.cite);
      if (/exhaust/.test(v.fine)) assert.match(clean(v.fine), BOTH, String(e.id));
    }
  /* § 5111(b): $100,000 or twice the value of the property in the transaction. § 4119(e): the ordinary fine or three times the retail value. */
  assert.match(
    clean(see(charge(950)).fine),
    /^Up to \$100,000, or up to twice the value of the property involved in the transaction if that is more$/,
  );
  assert.match(
    clean(see(charge(738)).fine),
    /^Up to \$15,000, or up to three times the retail value of the counterfeit items or services if that is more$/,
  );
});
test('arson for pay: a required fine of the § 1101 limit or twice the payment, whichever is more', async () => {
  /* § 3308(a). F-1: $25,000. A payment of $12,500 doubles to the same figure, $20,000 to $40,000. */
  const at = facts => fines(see(charge(333, facts)));
  assert.equal(clean(see(charge(333)).fine), 'Up to $25,000');
  assert.deepEqual(at({}), [['$25,000, or more', 'open']]);
  assert.deepEqual(at({ arsonPay: 'no' }), []);
  assert.deepEqual(at({ arsonPay: 'yes' }), [['$25,000, or more', 'fits']]);
  assert.deepEqual(at({ arsonPay: 'yes', arsonPaid: '12500' }), [['$25,000', 'fits']]);
  assert.deepEqual(at({ arsonPay: 'yes', arsonPaid: '12500.01' }), [['$25,000.02', 'fits']]);
  assert.deepEqual(at({ arsonPay: 'yes', arsonPaid: '20000' }), [['$40,000', 'fits']]);
  assert.match(words(see(charge(333))), /18 Pa\.C\.S\. § 3308\(a\)/);
  /* The section names a conviction under § 3301, so not an attempt, and not criminal mischief, § 3304. */
  assert.deepEqual(at({ inchoate: true }), []);
  assert.deepEqual(fines(see(charge(364))), []);
  const said = await everywhere(one(charge(333)));
  nowhere(said, /based on profits/, 'arson');
});

/* ---- 75 Pa.C.S. § 3121, § 3807(b)(1)(ix) ---- */
const ems = v => v.consequences.filter(m => /emergency medical/i.test(m.rule.title));
test('the $20 EMS cost: a nonparking traffic violation under Part III', () => {
  const l = ems(see(own('reckless-driving', { offenseDate: '2026-01-05' })));
  assert.equal(l.length, 1);
  assert.equal(l[0].status, 'yes');
  assert.match(says(l[0]), /\$20/);
  assert.match(says(l[0]), /February 26, 2021/);
  assert.doesNotMatch(says(l[0]), /proposed|would/);
  /* Parking, §§ 3351 to 3354, carries none. The app has no parking line, so the rule itself is read. */
  const out = JSON.stringify(rule('cost-ems').except || []);
  for (const s of ['75:3351', '75:3352', '75:3353', '75:3354']) assert.ok(out.includes(s), s);
  assert.match(says(l[0]), /parking/);
  /* § 1543 is in Part II, so § 3121 says nothing about it. */
  for (const k of ['suspended-first', 'suspended-dui-first']) assert.deepEqual(ems(see(own(k))), [], k);
  assert.deepEqual(ems(see(charge(F3))), []);
});
test('EMS on a DUI: $20 likely and not settled for a conviction, a separate $50 for ARD, never $70', async () => {
  const l = ems(see(charge(2034))),
    twenty = l.find(m => /\$20\b/.test(m.rule.title)),
    fifty = l.find(m => /\$50\b/.test(m.rule.title));
  assert.equal(l.length, 2);
  assert.equal(twenty.status, 'review');
  assert.match(says(twenty), /[Ee]xpect/);
  assert.match(says(twenty), /not settled/);
  /* The weight of Merritt: nonprecedential, the former $10, no one argued coverage. */
  assert.match(says(twenty), /Commonwealth v\. Merritt, No\. 774 EDA 2023/);
  assert.match(says(twenty), /nonprecedential/i);
  assert.match(says(twenty), /former \$10/);
  assert.match(says(twenty), /No party argued/i);
  assert.equal(fifty.status, 'depends');
  assert.match(clean(fifty.needs || fifty.rule.needs), /ARD/);
  assert.match(clean(fifty.rule.authority[0].cite), /§ 3807\(b\)\(1\)\(ix\)/);
  nowhere(await everywhere(one(charge(2034))), /\$70\b/, 'the two are not added');
  /* A crash felony is in Part III too, and the statute does not say whether “traffic violation” reaches a crime. */
  const crash = list.find(e => /^75 Pa\.C\.S\. § 3742\(/.test(e.cite) || /^75 Pa\.C\.S\. § 3732/.test(e.cite));
  const c = ems(see(charge(crash.id)));
  assert.equal(c.length, 1);
  assert.equal(c[0].status, 'review');
});

/* ---- 42 Pa.C.S. § 9728 ---- */
test('judgment: over $1,000 must be sent and docketed, $1,000 or less may be', async () => {
  const m = hit(see(charge(F3)), 'civ-judgment'),
    t = clean(m.rule.text);
  assert.equal(m.status, 'yes');
  assert.match(t, /over \$1,000[^.]*must/);
  assert.match(t, /\$1,000 or less[^.]*may/);
  assert.match(t, /clerk of courts/);
  assert.match(t, /prothonotary/);
  assert.match(t, /judgment in favor of the county probation department/);
  assert.match(clean(m.rule.authority.map(a => a.cite).join(' ')), /§ 9728\(a\)(?:\(1\))?, \(b\)/);
  const said = await everywhere(one(charge(F3)));
  assert.match(said.client, /more than \$1,000, it must be recorded as a judgment/);
  assert.match(said.client, /smaller total can be recorded too/i);
});
test('inmate accounts: at least 25 percent in state prison, no percentage for a county jail', async () => {
  const m = hit(see(charge(F3)), 'civ-account-deductions'),
    t = clean(m.rule.text);
  assert.match(t, /Department of Corrections must deduct at least 25 percent/);
  assert.match(t, /county[^.]*no percentage set by the statute/);
  assert.match(t, /its own fees included/); // (b)(5)(ii)(A)
  assert.match(t, /before it releases/);
  assert.equal(m.status, 'depends');
  /* The 25 percent never stands beside a county jail, and never as an exact share. */
  const county = t
    .split('. ')
    .filter(s => /county/i.test(s))
    .join('. ');
  assert.doesNotMatch(county, /25/);
  const said = await everywhere(one(charge(F3)));
  assert.match(said.client, /State prison must take at least 25%/);
  assert.match(said.client, /county jail can take money too/i);
  nowhere(said, /exactly 25|25 ?(?:%|percent) (?:in|of|by) (?:a|the) county/, 'county practice');
});
test('a summary offense: costs can become a judgment, and an offer of summary offenses does not say the debt is gone', async () => {
  const v = see(own('reckless-driving'));
  assert.ok(!hit(v, 'civ-judgment'));
  const m = hit(v, 'civ-judgment-summary');
  assert.equal(m.status, 'depends');
  assert.match(clean(m.rule.needs), /court of common pleas/);
  /* Reckless driving has no jail term, so nothing is taken from a jail account. A first § 1543(b)(1.1) offense has one. */
  assert.ok(!hit(v, 'civ-account-deductions'));
  assert.ok(hit(see(own('suspended-alcohol-first')), 'civ-account-deductions'));
  const state = caseOf([charge(F3)], {
      prs: '0',
      offer: [{ ...own('reckless-driving'), uid: 'o1' }],
      side: 'offer',
    }),
    said = await everywhere(state),
    client = said.client;
  const i = client.indexOf('Listed now, but not if you take the offer');
  if (i >= 0) assert.doesNotMatch(client.slice(i, i + 1500), /You owe court costs/);
});
test('close', () => done());
