/* Item 10 [A01, A04, U03, R01, B03, E05]. What can be due now because of guns, a custody case, a protection order or a contempt case about one. The immigration part of the item has tests of its own.
   Guns: 18 U.S.C. §§ 921(a)(14), (a)(20), 922(g)(1), (g)(8), (n); 18 Pa.C.S. §§ 6102, 6105, 6105.2, 6109; 23 Pa.C.S. §§ 6108 to 6108.3.
   Custody: Pa.R.Civ.P. 1915.3-2 as in force since July 1, 2025.
   Contempt: 23 Pa.C.S. §§ 6108(e), 6113, 6113.1, 6114; 204 Pa. Code §§ 303a.2(a)(2), 303a.4(e)(7)(i); Pa.R.Crim.P. 506; Northampton County Administrative Order 2026-13, 56 Pa.B. 8203.
   March 3, 2027 is a Wednesday. Every date below was counted on a calendar, not taken from the app. */
import {
  test,
  assert,
  M,
  rules,
  list,
  charge,
  caseOf,
  everywhere,
  nowhere,
  pages,
  flat,
  strings,
  row,
  server,
  done,
} from './review/kit.mjs';
import fs from 'node:fs';
test.after(done);
const load = p => server.ssrLoadModule(p).catch(e => ({ missing: String(e.message) })),
  S = await load('/src/engine/risks.mjs'),
  H = await load('/src/engine/holidays.mjs'),
  F = await load('/src/app/find.js'),
  json = f => JSON.parse(fs.readFileSync(f, 'utf8')),
  DUTIES = json('rules/duties.json').duties,
  plain = json('content/plain.json');
const SIMPLE = 85, // § 2701(a)(1), M-2, up to 2 years
  AGG = 98, // § 2702(a)(1), F-1, listed in § 6105(b)
  THEFT = 430, // § 3921(a), F-3, up to 7 years, listed in § 6105(b) only on the second felony
  RETAIL = 595, // § 3929(a)(1), F-3, on no gun list and no custody list
  DUI2 = 2034, // 75 Pa.C.S. § 3802(c), M-1, up to 5 years
  FENTANYL = 1554, // § 780-113(a)(30), a felony under the Drug Act
  at = (section, cls) => list.find(e => e.cite.startsWith('18 Pa.C.S. § ' + section) && e.cls === cls).id,
  CONTEMPT = { uid: 't', spec: { own: 'pfa-contempt' }, facts: M.blankFactsOf(), own: null },
  one = x => (typeof x === 'number' ? charge(x) : Array.isArray(x) ? charge(...x) : { ...x }),
  kase = (charges, profile = {}, risks = {}, o = {}) =>
    caseOf(charges.map(one), { profile, risks, now: '2027-03-03T09:00', ...o }),
  offer = (...l) => l.map((x, i) => ({ ...one(x), uid: 'o' + (i + 1) })),
  rowsOf = (s, id) => M.caseView(s).duties.filter(d => d.rule === id),
  words = d => flat(strings([d.title, d.when, d.paper, d.points, d.duty.text, d.duty.penalty, d.duty.after]).join(' ')),
  convicted = (day, counts) => ({ events: [{ id: 'e1', kind: 'conviction', at: day, ...(counts && { counts }) }] });
/* A final order that has every part of § 922(g)(8), and a temporary one entered without a hearing. */
const FINAL = {
    id: 'p1',
    kind: 'final',
    county: 'Berks',
    entered: '2027-03-03T10:00',
    served: '2027-03-03T15:00',
    until: '2030-03-03',
    surrender: 'yes',
    hearing: 'yes',
    partner: 'yes',
    restrains: 'yes',
    threat: 'yes',
  },
  TEMPORARY = {
    id: 'p2',
    kind: 'temporary',
    county: 'Berks',
    entered: '2027-03-02T11:00',
    served: '2027-03-03T15:00',
    until: '',
    surrender: 'yes',
    hearing: 'no',
    partner: 'yes',
    restrains: 'yes',
    threat: 'yes',
  },
  CASE = {
    id: 'k1',
    how: 'private',
    economic: 'no',
    kind: 'final',
    order: 'Berks',
    violation: 'Berks',
    filed: '2027-03-03',
  };

/* ---- guns ---- */
test('guns: a complaint alone, an information and an indictment are different answers, and a blank is a question', () => {
  for (const [paper, status, said] of [
    ['', 'ask', /which paper/i],
    ['complaint', 'ahead', /complaint alone does not/i],
    ['information', 'force', /information/i],
    ['indictment', 'force', /indictment/i],
  ]) {
    const [d] = rowsOf(kase([THEFT], { gun: true }, { paper }), 'gun-pending');
    assert.ok(d, paper + ': no row');
    assert.equal(d.status, status, paper);
    assert.match(d.when, said, paper);
    /* § 922(n) names shipping, transporting and receiving. It never names possession. */
    const t = words(d);
    for (const re of [/922\(n\)/, /ship/i, /transport/i, /receiv/i, /does not name possession/i]) assert.match(t, re);
    assert.doesNotMatch(t, /922\(n\)[^.]*(?:bars?|may not|cannot) possess/i);
  }
});
test('guns: a state misdemeanor at 24 months is outside, one at 60 months is inside', () => {
  for (const paper of ['', 'complaint', 'information']) {
    const s = kase([SIMPLE], { gun: true }, { paper, carry: 'yes' });
    assert.deepEqual(rowsOf(s, 'gun-pending'), [], paper);
    assert.deepEqual(rowsOf(s, 'gun-license'), [], paper);
  }
  assert.equal(rowsOf(kase([DUI2], { gun: true }, { paper: 'information' }), 'gun-pending')[0].status, 'force');
  assert.equal(rowsOf(kase([DUI2], { gun: true }, { carry: 'yes' }), 'gun-license')[0].status, 'open');
});
/* 75 Pa.C.S. § 3803(b)(1): a second DUI at .10 to .159 is an ungraded misdemeanor of up to six months. § 3803(b)(3): after a conviction under § 3802(h)(1) it is a first-degree misdemeanor, up to five years (18 Pa.C.S. § 1104(1)).
   Six months is outside 18 U.S.C. § 922(n) and (g)(1) and outside 18 Pa.C.S. § 6109(e)(1)(viii). Five years is inside each of them. */
const HIGH2 = 2017,
  dui = (what, more = {}) => ({
    history: { dui: 'some', list: [{ id: 'd1', kind: 'dui', what, state: 'pa', seen: 'yes', ...more }] },
    dates: { offense: '2026-08-12' },
  }),
  /* The program ended on June 15, 2021, and the DUI of January 5, 2026 then led to a conviction under § 3802(h)(1). */
  AFTER = dui('h1', {
    offense: '2026-01-05',
    completed: '2021-06-15',
    convicted: '2026-04-14',
    sentenced: '2026-04-14',
  }),
  ORDINARY = dui('dui', { offense: '2019-03-02', convicted: '2019-09-10', sentenced: '2019-09-10' });
test('guns: a ban that only a fact about the record would bring is said with that fact, and never as certain', async () => {
  const s = (o = {}, ids = [HIGH2]) => kase(ids, { gun: true }, { paper: 'information', carry: 'yes' }, o),
    status = (x, id) => (rowsOf(x, id)[0] || {}).status,
    RULES = ['gun-pending', 'gun-plea', 'gun-license'],
    FACT = /This applies only if the earlier conviction is under § 3802\(h\)\(1\)/;
  /* Nobody has said which earlier conviction it is. */
  for (const id of RULES) {
    const [d] = rowsOf(s(), id);
    assert.equal(d.status, 'counsel', id);
    assert.match(d.points.join(' '), FACT, id);
    assert.doesNotMatch(flat(d.when), /The person may not|This charge alone bars|starts with the plea/, id);
  }
  const [after] = rowsOf(s(convicted('2027-03-03T09:00')), 'gun-plea');
  assert.equal(after.status, 'counsel');
  assert.match(after.points.join(' '), FACT);
  assert.doesNotMatch(flat(after.when), /In force since/);
  /* The client is told that a fact decides it, and is not told that the law is unclear. */
  for (const d of [rowsOf(s(), 'gun-pending')[0], after]) {
    assert.match(d.client.first, /depends on a fact that your lawyer still has to check/, d.rule);
    assert.doesNotMatch(d.client.first, /law is not clear|Formal charges are on file in county court\. Until/, d.rule);
  }
  nowhere(
    await everywhere(s()),
    /The person may not ship, transport or receive a gun or ammunition until the case ends|This charge alone bars a license/,
    'a ban on a second DUI of six months',
  );
  /* The record settles it, one way and the other. */
  for (const id of RULES) assert.deepEqual(rowsOf(s(ORDINARY), id), [], id + ', an ordinary earlier conviction');
  assert.deepEqual(
    RULES.map(id => status(s(AFTER), id)),
    ['force', 'plea', 'open'],
  );
  assert.equal(status(s({ ...AFTER, ...convicted('2027-03-03T09:00') }), 'gun-plea'), 'force');
  /* A charge that brings the ban whatever else is found keeps it certain, and only that charge is named. */
  const [both] = rowsOf(s({}, [HIGH2, THEFT]), 'gun-pending');
  assert.equal(both.status, 'force');
  assert.match(flat(both.because), /charge 2/i);
  assert.doesNotMatch(flat(both.because), /charge 1/i);
});
/* 18 Pa.C.S. § 2904(b), (c): a third-degree felony, up to seven years, or a second-degree misdemeanor of up to two years where every condition for the lower grade is met. A charge filed as the felony carries seven years until a court finds otherwise. */
test('guns: a charge filed as a felony brings the ban, though a lower grade may be shown later', () => {
  const s = id => kase([id], { gun: true }, { paper: 'information', carry: 'yes' }),
    felony = at('2904(a)', 'F-3'),
    lower = at('2904(a)', 'M-2');
  assert.deepEqual(
    ['gun-pending', 'gun-plea', 'gun-license'].map(id => rowsOf(s(felony), id)[0].status),
    ['force', 'plea', 'open'],
  );
  for (const id of ['gun-pending', 'gun-plea', 'gun-license']) {
    const [d] = rowsOf(s(lower), id);
    assert.equal(d.status, 'counsel', id);
    assert.match(d.points.join(' '), /This applies only if any condition for the lower grade is missing/, id);
  }
});
/* 35 P.S. §§ 780-114, 780-115 double a one-year misdemeanor to two years and state no grade. 18 U.S.C. § 921(a)(20)(B) and 18 Pa.C.S. § 6102 leave out only what the state classifies as a misdemeanor, up to two years. */
test('guns: a drug offense of two years with no stated grade is an open question while it is pending too', () => {
  const doubled = list.filter(
    e => /^35 P\.S\. § 780-113/.test(e.cite) && /780-11[45]/.test(e.desc) && [1500, 1714, 1715].includes(e.id),
  );
  assert.equal(doubled.length, 3);
  for (const { id } of doubled)
    for (const rule of ['gun-pending', 'gun-plea', 'gun-license']) {
      const [d] = rowsOf(kase([id], { gun: true }, { paper: 'information', carry: 'yes' }), rule);
      assert.ok(d, id + ', ' + rule + ': no row');
      assert.equal(d.status, 'counsel', id + ', ' + rule);
      assert.match(d.points.join(' '), /maximum of two years and no stated grade/, id + ', ' + rule);
    }
});
test('guns: possession is barred from the plea or verdict, whatever the sentence, and federal law gives no time', () => {
  const s = kase([THEFT], { gun: true }, { paper: 'information' }),
    [before] = rowsOf(s, 'gun-plea');
  assert.equal(before.status, 'plea');
  assert.match(before.when, /before the plea/i);
  const [after] = rowsOf({ ...s, ...convicted('2027-03-03T09:00') }, 'gun-plea');
  assert.equal(after.status, 'force');
  assert.match(after.when, /March 3, 2027/);
  assert.match(words(after), /922\(g\)\(1\)/);
  assert.match(words(after), /possess/i);
  assert.match(words(after), /no transfer period|gives no time/i);
  /* The day of the sentence changes nothing: a plea or a verdict is enough. */
  const later = {
    ...s,
    events: [...convicted('2027-03-03T09:00').events, { id: 'e2', kind: 'sentence', at: '2027-04-20' }],
  };
  assert.equal(rowsOf(later, 'gun-plea')[0].when, after.when);
  /* A plea to the other count leaves the theft pending. */
  const other = {
    ...kase([SIMPLE, THEFT], { gun: true }, { paper: 'information' }),
    ...convicted('2027-03-03', ['c1']),
  };
  assert.equal(rowsOf(other, 'gun-pending')[0].status, 'force');
  assert.equal(rowsOf(other, 'gun-plea')[0].status, 'plea');
});
test('guns: the business-practices exclusion stays open at every stage, and other fraud never raises it', () => {
  for (const id of [at('4107(a)', 'F-3'), at('4119', 'F-3'), at('7309', 'M-1')]) {
    const s = kase([id], { gun: true }, { paper: 'information' });
    for (const [state, rule] of [
      [s, 'gun-pending'],
      [s, 'gun-plea'],
      [{ ...s, ...convicted('2027-03-03') }, 'gun-plea'],
    ]) {
      const [d] = rowsOf(state, rule);
      assert.equal(d.status, 'counsel', `${list.find(e => e.id === id).cite}, ${rule}`);
      assert.match(d.points.join(' '), /§ 921\(a\)\(20\)\(A\)/);
      assert.match(d.points.join(' '), /competition or consumers/);
      assert.match(d.points.join(' '), /only the lawyer decides/i);
    }
  }
  const [card] = rowsOf(kase([at('4106', 'F-3')], { gun: true }, { paper: 'information' }), 'gun-pending');
  assert.equal(card.status, 'force');
  assert.doesNotMatch(card.points.join(' '), /921\(a\)\(20\)\(A\)/);
});
test('guns: the corrected rules say what each statute bars', () => {
  const t = id => flat(rules.find(r => r.id === id).text);
  /* Finding R01: § 922(n) is about guns and ammunition in commerce, and a complaint alone does not start it. That it does not name possession stands with the bail terms, which can bar it. */
  assert.match(
    t('fa-fed-g1-business'),
    /information or indictment, not a complaint alone, would bar shipping or transporting either .* and receiving any that moved in it, § 922\(n\)/,
  );
  assert.match(
    flat(rules.find(r => r.id === 'fa-fed-g1-business').relief),
    /Section 922\(n\) does not name possession/,
  );
  assert.match(t('fa-fed-922n'), /information/);
  assert.match(t('fa-fed-922n'), /A criminal complaint alone does not trigger it/);
  for (const id of ['fa-pa-enumerated', 'fa-pa-drug'])
    assert.match(t(id), /It is not permission to keep or use them/, id);
  assert.match(t('fa-pa-pfa'), /within 24 hours/);
  assert.match(t('fa-pa-dv'), /within 24 hours of conviction/);
  assert.match(t('fa-pa-dv'), /goes to the sheriff/);
});
test('guns: the ban under a protection order needs every part, and an unknown part is a question', () => {
  const day = '2027-03-04T09:00',
    ban = (o, more) => S.federalOrderBan({ ...FINAL, ...o }, day, more).answer;
  assert.equal(ban({}), 'yes');
  for (const part of ['hearing', 'partner', 'restrains', 'threat']) {
    assert.equal(ban({ [part]: 'no' }), 'no', part + ' no');
    assert.equal(ban({ [part]: '' }), 'ask', part + ' unknown');
  }
  assert.equal(ban({ until: '2027-03-03' }), 'no'); // it ended the day before
  assert.equal(ban({ until: '2027-03-04' }), 'yes'); // its last day
  /* A temporary order without a hearing is outside this clause. The state ban and the 24 hours still run. */
  assert.equal(S.federalOrderBan(TEMPORARY, day).answer, 'no');
  assert.equal(S.stateOrderBan(TEMPORARY, day).answer, 'yes');
  assert.equal(S.stateOrderBan({ ...TEMPORARY, surrender: 'no' }, day).answer, 'no');
  assert.equal(S.stateOrderBan({ ...TEMPORARY, surrender: '' }, day).answer, 'ask');
  /* A final order that says nothing on guns, perhaps agreed: open, and treated as in force. */
  assert.equal(S.stateOrderBan({ ...FINAL, surrender: 'no' }, day).answer, 'yes');
  assert.equal(S.stateOrderBan({ ...FINAL, surrender: 'no', hearing: '', threat: '' }, day).answer, 'open');
});
test('guns: an order runs 24 hours from service, or from entry of a final order if that is earlier', () => {
  const due = o => rowsOf(kase([SIMPLE], { gun: true, order: true }, { orders: [o] }), 'order-surrender')[0];
  assert.equal(due(TEMPORARY).due, '2027-03-04T15:00');
  assert.equal(due(FINAL).due, '2027-03-04T10:00');
  assert.equal(due({ ...FINAL, entered: '' }).due, '2027-03-04T15:00');
  assert.equal(due(FINAL).status, 'due');
  /* Nobody knows when it was served, or what it says: due now, and ask for the order. */
  for (const o of [
    { ...TEMPORARY, served: '' },
    { ...FINAL, entered: '', served: '' },
    { ...FINAL, surrender: '' },
  ]) {
    const d = due(o);
    assert.equal(d.status, 'open');
    assert.match(d.when, /ask for the order|read the order/i);
  }
  /* 60 days is never offered beside an order. */
  assert.doesNotMatch(due(FINAL).when, /60/);
  assert.match(words(due(FINAL)), /60-day period does not apply/);
  assert.match(words(due(FINAL)), /close of the next business day/);
  assert.match(words(due(TEMPORARY)), /sworn list/);
  /* The safe routes, and the one that is a crime. */
  for (const re of [
    /sheriff/i,
    /attorney/i,
    /permit/i,
    /signed agreement/i,
    /friend or relative/i,
    /6105\(a\.1\)\(3\)/,
  ])
    assert.match(words(due(FINAL)), re);
  /* No guns and no license: nothing to hand in, and the order itself stays. */
  const none = kase([SIMPLE], { gun: false, order: true }, { orders: [FINAL] });
  assert.deepEqual(rowsOf(none, 'order-surrender'), []);
  assert.equal(rowsOf(none, 'order-force').length, 1);
});
test('guns: the last day to sell or transfer is day 60, on a weekend too, and never for an order or a domestic conviction', () => {
  const s = more => ({ ...kase([AGG], { gun: true }, {}), ...convicted('2027-03-03T14:30'), ...more }),
    [d] = rowsOf(s(), 'gun-transfer');
  assert.equal(d.due, '2027-05-02'); // a Sunday, and it is not moved
  assert.match(d.when, /Sunday, May 2, 2027/);
  assert.match(d.when, /not permission to keep or use/i);
  assert.match(words(d), /federal law has no such period/i);
  assert.match(words(d), /reasonable time may be shorter/i);
  assert.match(words(d), /outside the (?:home|household)/i);
  /* The ban on having a gun is read before the days to sell, on the screen, in the short report and by the client. */
  const v = M.caseView(s());
  assert.equal(v.duties[0].rule, 'gun-plea');
  assert.equal(v.duties[0].status, 'force');
  assert.equal(S.isLater(v.duties[0]), false);
  assert.match(v.duties[0].client.first, /You may not have a gun or ammunition now/);
  /* A theft that § 6105(b) does not list on a first conviction has no state period at all. */
  assert.deepEqual(rowsOf({ ...kase([RETAIL], { gun: true }), ...convicted('2027-03-03') }, 'gun-transfer'), []);
  /* An active order controls: 24 hours, not 60 days. */
  assert.deepEqual(rowsOf(s({ profile: { gun: true, order: true }, risks: { orders: [FINAL] } }), 'gun-transfer'), []);
  /* Finding K3-1: the answer behind the score takes in a sibling or a former intimate partner. Only a tie that § 921(a)(33) names starts the 24 hours. */
  const [home] = rowsOf(
    { ...kase([SIMPLE], { gun: true }, { victim: { c1: 'spouse' } }), ...convicted('2027-03-03T14:30') },
    'gun-domestic',
  );
  assert.equal(home.due, '2027-03-04T14:30');
  assert.match(words(home), /police/i);
  assert.match(words(home), /licensed dealer/i);
  assert.match(words(home), /sheriff/i);
  assert.match(words(home), /shorter time/i);
  assert.deepEqual(
    rowsOf({ ...kase([[SIMPLE, { dv: true }]], { gun: true }), ...convicted('2027-03-03T14:30') }, 'gun-transfer'),
    [],
  );
});
test('guns: who the victim was decides the 24 hours after a conviction, and a blank is a question', () => {
  const s = (victim, o = {}) => ({
      ...kase([SIMPLE], { gun: true }, victim ? { victim: { c1: victim } } : {}),
      ...convicted('2027-03-03T14:30'),
      ...o,
    }),
    one = x => rowsOf(x, 'gun-domestic')[0];
  /* Nobody knows: ask today, with the hour at which the time would end. */
  assert.equal(one(s()).status, 'ask');
  assert.match(one(s()).when, /2:30 p\.m\. on Thursday, March 4, 2027/);
  /* Finding K3-1: “family” was one answer for several ties and for some that do not count. It is asked again now, and the exact tie starts the hours. */
  assert.equal(one(s('family')).status, 'ask');
  assert.equal(one(s('spouse')).status, 'due');
  assert.equal(one(s('spouse')).due, '2027-03-04T14:30');
  /* The 24 hours are the time to turn guns in. They are no more a permission than the 60 days are. */
  assert.match(one(s('spouse')).when, /The ban on having a gun has already begun/);
  assert.match(one(s('spouse')).client.first, /You may not have a gun or ammunition now/);
  /* “Do not arrange to move or transfer guns on your own” stands beside the first alert now (accepted choice A08, review-39). */
  assert.match(one(s('spouse')).client.more.join(' '), /Your lawyer can arrange a lawful way to turn each gun in/);
  assert.match(one(s('dating')).when, /The federal ban on having a gun has already begun/);
  /* Disorderly conduct has no sure element of force. The hours are shown, the ban is treated as in force, and nothing is said to be settled. */
  const [open] = rowsOf(
    {
      ...kase([at('5503(a)(1)', 'M-3')], { gun: true }, { victim: { c1: 'spouse' } }),
      ...convicted('2027-03-03T14:30'),
    },
    'gun-domestic',
  );
  assert.equal(open.due, '2027-03-04T14:30');
  assert.match(open.when, /Treat the ban on having a gun as in force/);
  assert.match(open.client.first, /The law is not clear here/);
  assert.doesNotMatch(open.client.first, /You may not have a gun or ammunition now/);
  /* A dating partner: the federal ban yes, the state clause open, 1 Pa.C.S. § 1937(a). The hours are treated as running. */
  assert.equal(one(s('dating')).status, 'due');
  assert.match(one(s('dating')).points.join(' '), /dating partner.*not settled/);
  /* A stranger: no row, and the reason is kept. */
  assert.equal(one(s('none')), undefined);
  assert.match(
    M.caseView(s('none'))
      .dutiesOut.map(d => d.why)
      .join(' '),
    /victim was not family/,
  );
  /* The answer about the victim goes before the fact that raises the score. */
  assert.equal(
    rowsOf(kase([[SIMPLE, { dv: true }]], { gun: true }, { victim: { c1: 'none' } }), 'gun-domestic').length,
    0,
  );
  /* Finding K3-1: that fact alone raises the question, because it takes in more than the ties that count. */
  assert.equal(rowsOf(kase([[SIMPLE, { dv: true }]], { gun: true }), 'gun-domestic')[0].status, 'ask');
  /* Theft has no force in it, so nobody asks who the victim was. */
  assert.equal(rowsOf(kase([THEFT], { gun: true }), 'gun-domestic').length, 0);
});
test('guns: the license is due five days after the sheriff’s notice, or in 24 hours where an order says so', () => {
  const s = (risks, more) => kase([THEFT], { gun: true, ...more }, { carry: 'yes', ...risks }),
    of = x => rowsOf(x, 'gun-license')[0];
  assert.equal(of(s({ notice: '2027-03-01' })).due, '2027-03-06');
  assert.equal(of(s({ notice: '2027-03-01' })).status, 'due');
  assert.equal(of(s({ notice: '2027-02-25' })).status, 'overdue'); // March 2
  assert.equal(of(s({})).status, 'open');
  assert.equal(of(s({ carry: '' })).status, 'ask');
  assert.deepEqual(rowsOf(s({ carry: 'no' }), 'gun-license'), []);
  const both = of(s({ notice: '2027-03-03', orders: [FINAL] }, { order: true }));
  assert.equal(both.due, '2027-03-04T10:00');
  assert.match(both.points.join(' '), /earlier/);
});
/* 18 Pa.C.S. § 6109(e)(1)(ii), (iii): a conviction under the Drug Act, whatever its grade, or of an offense listed in § 6105 bars a license, though a charge with a maximum of two years or less does not. § 6109(i): five days from the notice, whatever the reason in it. */
test('guns: a conviction can end the license where the charge does not, and a notice from the sheriff always starts its days', async () => {
  const POSSESSION = 1503, // § 780-113(a)(16), up to one year
    WITNESS = at('4952(a)(1)', 'M-2'), // listed in § 6105(b), up to two years
    s = (id, risks = {}, o = {}) => kase([id], { gun: true }, { paper: 'information', carry: 'yes', ...risks }, o),
    of = (...x) => rowsOf(s(...x), 'gun-license')[0];
  for (const id of [POSSESSION, WITNESS]) {
    const name = list.find(e => e.id === id).cite,
      before = of(id),
      after = of(id, {}, convicted('2027-03-02'));
    assert.equal(before.status, 'plea', name);
    assert.match(flat(before.when), /before the plea/i, name);
    assert.doesNotMatch(flat(before.when), /This charge alone bars/, name);
    assert.doesNotMatch(before.client.first, /even before any plea/, name);
    assert.equal(of(id, { carry: '' }).status, 'ask', name);
    assert.equal(rowsOf(s(id, { carry: 'no' }), 'gun-license').length, 0, name);
    assert.equal(after.status, 'open', name);
    assert.match(flat(after.when), /The plea or verdict bars a license to carry/, name);
    assert.match(after.client.first, /five days/, name);
    /* March 1 and five days is March 6. */
    const due = of(id, { notice: '2027-03-01' }, convicted('2027-02-26'));
    assert.equal(due.due, '2027-03-06', name);
    assert.equal(due.status, 'due', name);
  }
  assert.match(words(of(POSSESSION)), /Drug Act/);
  /* A plea to the other count changes nothing for this one. */
  const two = { ...kase([POSSESSION, SIMPLE], { gun: true }, { carry: 'yes' }), ...convicted('2027-03-02', ['c2']) };
  assert.equal(rowsOf(two, 'gun-license')[0].status, 'plea');
  /* A simple assault bars no license by itself. A notice that was entered still has its last day, on the screen and in each report. */
  assert.deepEqual(rowsOf(s(SIMPLE), 'gun-license'), []);
  const sent = s(SIMPLE, { notice: '2027-03-01' }),
    [d] = rowsOf(sent, 'gun-license');
  assert.equal(d.due, '2027-03-06');
  assert.equal(d.status, 'due');
  assert.match(d.points.join(' '), /Read the notice for its reason/);
  assert.doesNotMatch(d.client.first, /Being charged with this offense/);
  /* What is open about the charge does not make the five days open. */
  for (const id of [HIGH2, 1714, at('3923(a)(1)', 'M-2')]) {
    const [n] = rowsOf(s(id, { notice: '2027-03-01' }), 'gun-license');
    assert.equal(n.due, '2027-03-06', id);
    assert.match(
      n.points.join(' '),
      /Nothing entered so far is sure to bar a license.*The five days run all the same/,
      id,
    );
    assert.doesNotMatch(n.points.join(' '), /This applies only if|is open/, id);
  }
  /* § 6109(e)(1)(ii): a conviction under the Drug Act would end the license, whatever the notice says. A second DUI or an extortion would not for sure. */
  const later = id => rowsOf(s(id, { notice: '2027-03-01' }), 'gun-license')[0].points.join(' ');
  for (const id of [1714, 1503])
    assert.match(later(id), /A conviction on charge 1 would end the license in any case/, id);
  for (const id of [HIGH2, SIMPLE, at('3923(a)(1)', 'M-2')]) assert.doesNotMatch(later(id), /in any case/, id);
  /* § 6105(b): theft by extortion counts only with threats of violence, and the row names that fact. */
  const [x] = rowsOf(s(at('3923(a)(1)', 'M-2')), 'gun-license');
  assert.equal(x.status, 'plea');
  assert.match(x.points.join(' '), /This applies only if [^.]*threats of violence/);
  assert.match(flat(x.when), /can bar a license/);
  const said = await everywhere(sent);
  for (const k of ['short', 'full', 'client']) assert.match(said[k], /March 6, 2027/, k);
});
/* 18 Pa.C.S. § 6105(c)(1), (4), (5), (7), (8): a fugitive, a person committed for mental health or found incompetent, a person in the country unlawfully, and some juvenile adjudications. None of them needs this charge. */
test('guns: the bans that come from the person and not from the charge are asked about in private', () => {
  const [d] = rowsOf(kase([THEFT], { gun: true }), 'gun-plea'),
    t = d.points.join(' ');
  for (const re of [
    /6105\(c\)\(1\), \(4\), \(5\), \(7\), \(8\)/,
    /fugitive from justice/i, // “flight from justice” until December 28, 2026, when plainer words were asked for
    /stay even if this charge is dismissed/i,
    /mental health/i,
    /juvenile/i,
    /lawful status/i,
    /in private/i,
  ])
    assert.match(t, re);
});
test('guns: no surface turns the 60 days into permission, and none sends a gun to the family', async () => {
  const cases = [
    kase([AGG], { gun: true }),
    { ...kase([AGG], { gun: true }), ...convicted('2027-03-03') },
    { ...kase([FENTANYL, THEFT], { gun: true }), ...convicted('2027-03-03') },
    kase([SIMPLE, AGG], { gun: true, order: true }, { orders: [FINAL], contempts: [CASE] }),
    kase([AGG], {}),
    kase([at('6105(a)(1)', 'F-1')], { gun: true }),
  ];
  /* Every screen and sheet as well, with the comparison, the page for court and the matrix words, for a case after the plea and one with an offer and an order. */
  const { reader } = await import('../tools/words.mjs'),
    { surfaces } = await reader(server),
    drawn = new Map(
      [
        { ...cases[1], events: convicted('2027-03-03T14:30').events, offer: offer(FENTANYL) },
        { ...cases[3], offer: offer(AGG), side: 'offer' },
      ].map(s => [s, null]),
    );
  for (const s of drawn.keys())
    drawn.set(
      s,
      Object.fromEntries(
        Object.entries(await surfaces(s)).map(([k, p]) => [k, flat([...p.seen, ...p.said].join(' '))]),
      ),
    );
  let seen = 0;
  for (const s of [...cases, ...drawn.keys()]) {
    const said = drawn.get(s) || {
      ...(await everywhere(s)),
      first: flat(strings(M.caseView(s).duties.map(d => [words(d), d.client])).join(' ')),
    };
    for (const [where, t] of Object.entries(said))
      for (const m of t.matchAll(/60[ -]days?/g)) {
        const near = t.slice(Math.max(0, m.index - 170), m.index + 170);
        if (!/gun|firearm/i.test(near)) continue;
        seen++;
        assert.match(
          t.slice(Math.max(0, m.index - 420), m.index + 420),
          /not permission|does not apply/i,
          `${where}: “…${near}…”`,
        );
      }
    nowhere(
      said,
      /60 days to (?:keep|have|possess|use|give up)|(?:keep|have|possess|use) (?:\w+ ){0,4}(?:for|up to) (?:at most )?60 days/i,
      '60 days as permission',
    );
    nowhere(
      said,
      /(?:give|hand|leave|take) (?:\w+ ){0,4}(?:guns?|firearms?|weapons?|them) (?:\w+ ){0,3}(?:to|with) (?:a |your |the )?(?:family|relative|friend|spouse|parent|brother|sister)/i,
      'guns to the family',
    );
  }
  assert.ok(seen > 40, 'the period was read ' + seen + ' times only');
  for (const said of drawn.values())
    for (const page of ['Comparison', 'Court view, as charged', 'Case, offer', 'Firearms, as charged'])
      assert.ok(said[page], page + ' was not read');
});

/* ---- custody: Pa.R.Civ.P. 1915.3-2 ---- */
const custody = (c, o = {}) =>
    kase([o.id || SIMPLE], { family: true }, { custody: c }, { now: '2027-03-03T09:00', ...o }),
  both = (c, o) => {
    const v = M.caseView(custody(c, o)).duties.filter(d => d.area === 'custody');
    return { serve: v.find(d => /serve$/.test(d.rule)), file: v.find(d => /file$/.test(d.rule)), all: v };
  };
test('custody: after the first in-person contact, serving and filing have separate dates, each the earlier of two', () => {
  for (const [proceeding, serve, file, late] of [
    ['', '2027-03-08', '2027-03-17'],
    ['2027-03-22', '2027-03-08', '2027-03-17'], // 19 days: both ways of counting the filing agree
    ['2027-03-15', '2027-03-08', '2027-03-10'],
    ['2027-03-09', '2027-03-08', '2027-03-04'],
    ['2027-03-05', '2027-03-04', '2027-02-28', true], // five days before it is over already
  ]) {
    const c = { met: 'yes', change: '2027-03-03', set: proceeding ? 'yes' : 'no', proceeding },
      x = both(c);
    assert.equal(x.serve.rule, 'custody-serve');
    assert.equal(x.file.rule, 'custody-file');
    assert.equal(x.serve.exact || x.serve.due, serve, 'serve before ' + proceeding);
    assert.equal(x.file.exact || x.file.due, file, 'file before ' + proceeding);
    assert.equal(x.serve.status, 'due');
    assert.equal(x.file.status, late ? 'overdue' : 'due');
    if (late) {
      assert.match(x.file.when, /came before the change/); // nobody could have filed in time
      assert.match(x.file.when, /today/i);
      assert.doesNotMatch(words(x.file), /too late|nothing (?:more )?(?:can|to) be done|lost/i);
    }
  }
});
test('custody: before the first in-person contact, the responding party has other dates', () => {
  for (const [contact, serve, file] of [
    ['2027-03-24', '2027-03-23', '2027-03-24'],
    ['2027-04-20', '2027-04-02', '2027-04-02'],
    ['2027-04-02', '2027-04-01', '2027-04-02'],
    ['', '2027-04-02', '2027-04-02'],
  ]) {
    const x = both({ met: 'no', served: '2027-03-03', contact });
    assert.equal(x.serve.rule, 'custody-first-serve');
    assert.equal(x.file.rule, 'custody-first-file');
    assert.equal(x.serve.due, serve, contact);
    assert.equal(x.file.due, file, contact);
    if (!contact) assert.match(x.serve.points.join(' '), /ask today/i);
  }
  /* A contact that is already past is a contact, whatever the box says. */
  assert.equal(both({ met: '', contact: '2027-02-10', change: '2027-03-03', set: 'no' }).serve.rule, 'custody-serve');
  /* The first form is in, and the first contact is still to come: a corrected form at once. */
  const mid = both({ met: 'no', first: 'yes', change: '2027-03-03', contact: '2027-03-24' });
  assert.equal(mid.serve.status, 'counsel');
  assert.match(mid.serve.when, /corrected form/i);
});
test('custody: a date counted back to a weekend or a holiday moves to the business day before, and says so', () => {
  /* The proceeding is Monday, March 15. One day before is a Sunday. The change was on Thursday, March 11. */
  const x = both(
    { met: 'yes', change: '2027-03-11', set: 'yes', proceeding: '2027-03-15' },
    { now: '2027-03-11T09:00' },
  );
  assert.equal(x.serve.due, '2027-03-12');
  assert.equal(x.serve.exact, '2027-03-14');
  assert.match(x.serve.points.join(' '), /Sunday, March 14, 2027/);
  assert.match(x.serve.points.join(' '), /107/);
  assert.equal(x.file.status, 'overdue'); // March 10
  /* Tuesday, June 1, follows Memorial Day, May 31. */
  const m = both(
    { met: 'yes', change: '2027-05-26', set: 'yes', proceeding: '2027-06-01' },
    { now: '2027-05-26T09:00' },
  );
  assert.equal(m.serve.due, '2027-05-28');
  assert.equal(m.file.due, '2027-05-27');
  /* July 4, 2027 is a Sunday. The Monday after it is treated as closed. */
  const j = both(
    { met: 'yes', change: '2027-06-30', set: 'yes', proceeding: '2027-07-06' },
    { now: '2027-06-30T09:00' },
  );
  assert.equal(j.serve.due, '2027-07-02');
  /* A date counted forward stays on the calendar day, which is the safe one. */
  const f = both({ met: 'yes', change: '2027-03-01', set: 'no' });
  assert.equal(f.serve.due, '2027-03-06'); // a Saturday
  assert.match(f.serve.points.join(' '), /weekend/i);
});
test('holidays: the days that federal law names, and the business day before', () => {
  for (const [day, name] of [
    ['2027-01-01', /New Year/],
    ['2027-01-18', /King/],
    ['2027-02-15', /Washington/],
    ['2027-05-31', /Memorial/],
    ['2027-06-19', /Juneteenth/],
    ['2027-07-04', /Independence/],
    ['2027-09-06', /Labor/],
    ['2027-10-11', /Columbus/],
    ['2027-11-11', /Veterans/],
    ['2027-11-25', /Thanksgiving/],
    ['2027-12-25', /Christmas/],
  ])
    assert.match(H.holidayOf(day), name, day);
  assert.equal(H.holidayOf('2027-03-03'), '');
  assert.equal(H.courtDayBefore('2027-03-03'), '2027-03-03');
  assert.equal(H.courtDayBefore('2027-09-06'), '2027-09-03');
  assert.equal(H.courtDayBefore('2027-12-27'), '2027-12-27');
  /* And the business day after: never the day itself. */
  assert.equal(H.courtDayAfter('2027-03-03'), '2027-03-04');
  assert.equal(H.courtDayAfter('2027-03-05'), '2027-03-08'); // a Friday
  assert.equal(H.courtDayAfter('2026-12-24'), '2026-12-28'); // Christmas is a Friday
  assert.equal(H.courtDayAfter('2027-07-02'), '2027-07-06'); // July 4 is a Sunday, and the Monday is treated as closed
});
test('custody: what nobody knows is a question for today, never a no', () => {
  const none = both({});
  assert.ok(none.serve && none.file);
  assert.equal(none.serve.status, 'open');
  assert.match(none.serve.when, /today/i);
  assert.match(none.serve.points.join(' '), /in-person contact/i);
  /* The arrest is entered and the day of the change is not: the count starts with the arrest and says so. */
  const from = both({ met: 'yes', set: 'no' }, { events: [{ id: 'e1', kind: 'arrest', at: '2027-03-03T08:00' }] });
  assert.equal(from.serve.due, '2027-03-08');
  assert.match(from.serve.points.join(' '), /arrest/i);
  /* A hearing is set and its day is not entered: the dates can be sooner. */
  assert.match(both({ met: 'yes', change: '2027-03-03', set: 'yes' }).serve.points.join(' '), /sooner/i);
  assert.match(both({ met: 'yes', change: '2027-03-03' }).serve.points.join(' '), /conference or hearing/i);
});
test('custody: an overdue date says act today, and a done step keeps its own date', () => {
  const c = { met: 'yes', change: '2027-03-03', set: 'no' },
    late = both(c, { now: '2027-03-20T09:00' });
  assert.equal(late.serve.status, 'overdue');
  assert.equal(late.file.status, 'overdue');
  assert.match(late.serve.when, /today/i);
  const s = custody(c, { now: '2027-03-20T09:00' });
  s.risks.done = { 'custody-serve': '2027-03-08' };
  const v = M.caseView(s).duties;
  assert.equal(v.find(d => d.rule === 'custody-serve').status, 'given');
  assert.equal(v.find(d => d.rule === 'custody-file').status, 'overdue');
  s.risks.done = { 'custody-serve': '2027-03-09' };
  assert.equal(M.caseView(s).duties.find(d => d.rule === 'custody-serve').status, 'late');
});
test('custody: no case, no duty; an offense that is not on the form goes to the lawyer; members of the household count', () => {
  const no = M.caseView(kase([SIMPLE], { family: false }, { custody: { met: 'yes', change: '2027-03-03' } }));
  assert.deepEqual(
    no.duties.filter(d => d.area === 'custody'),
    [],
  );
  assert.ok(no.dutiesOut.some(x => /custody/i.test(x.why)));
  const theft = both({ met: 'yes', change: '2027-03-03', set: 'no' }, { id: RETAIL });
  assert.equal(theft.serve.status, 'counsel');
  assert.doesNotMatch(words(theft.serve), /no custody effect/i);
  assert.match(words(both({ met: 'yes', change: '2027-03-03', set: 'no' }).serve), /household/i);
  const r = rules.find(x => x.id === 'civ-custody-form');
  assert.ok(r, 'the custody form has no rule of its own');
  assert.match(r.text, /Household members and pending listed charges count/);
  assert.ok(r.authority.some(a => /1915\.3-2/.test(a.cite)));
});

/* ---- orders ---- */
const ORDERED = { gun: true, order: true },
  WAYS = {
    'the charge is withdrawn': s => ({
      ...s,
      charges: s.charges.map((c, i) => (i ? c : { ...c, outcome: 'withdrawn' })),
    }),
    'the verdict is not guilty': s => ({
      ...s,
      charges: s.charges.map((c, i) => (i ? c : { ...c, outcome: 'acquitted' })),
    }),
    'the charge is taken off the list': s => ({ ...s, was: [s.charges[0]], charges: s.charges.slice(1) }),
    'the offer reduces it': s => ({ ...s, side: 'offer', offer: offer(RETAIL) }),
    'the offer has no charge': s => ({ ...s, side: 'offer', offer: [] }),
    'the offer is known by its grade only': s => ({
      ...s,
      side: 'offer',
      offer: [{ uid: 'o1', spec: { omni: 6 }, facts: M.blankFactsOf(), own: null }],
    }),
    'every charge is withdrawn': s => ({ ...s, charges: s.charges.map(c => ({ ...c, outcome: 'withdrawn' })) }),
  };
test('a count that was withdrawn, or ended in an acquittal, is no longer pending, and what the arrest or an order started stays', () => {
  for (const [outcome, words] of [
    ['withdrawn', 'withdrawn or dismissed'],
    ['acquitted', 'acquitted'],
  ]) {
    const ended = { ...charge(AGG), outcome };
    /* § 922(n) runs while the case is pending. The only charge over the line has ended. */
    const s = kase(
      [ended, RETAIL],
      { gun: true, order: true, family: true },
      {
        paper: 'information',
        carry: 'yes',
        orders: [FINAL],
        contempts: [CASE],
        custody: { met: 'yes', change: '2027-03-03' },
      },
    );
    const pending = rowsOf(s, 'gun-pending');
    assert.equal(pending.length, 1, outcome);
    assert.deepEqual(
      pending[0].counts.map(h => h.n),
      [2],
      outcome + ': only the retail theft is still pending',
    );
    assert.deepEqual(
      rowsOf(s, 'gun-plea')[0].counts.map(h => h.n),
      [2],
      outcome,
    );
    for (const id of ['order-force', 'order-surrender', 'contempt-case'])
      assert.equal(rowsOf(s, id).length, 1, outcome + ': ' + id);
    /* The custody form asks about charges, and says what became of this one. */
    const form = rowsOf(s, 'custody-serve')[0];
    assert.deepEqual(
      form.counts.map(h => h.n),
      [1],
      outcome,
    );
    assert.equal(form.because, `charge 1 (${words})`);
    /* With nothing else in the case no gun row for a pending or a coming case is left. */
    const alone = kase([ended], { gun: true }, { paper: 'information', carry: 'yes' });
    for (const id of ['gun-pending', 'gun-plea', 'gun-license', 'gun-transfer', 'gun-domestic'])
      assert.equal(rowsOf(alone, id).length, 0, `${outcome}: ${id}`);
    /* A plea or verdict without a named count cannot have been for this one. */
    const later = kase([ended, SIMPLE], { gun: true }, {}, convicted('2027-03-01'));
    assert.ok(!rowsOf(later, 'gun-transfer').length, outcome + ': no 60 days for a count that ended');
  }
});
test('orders: nothing done to a charge removes an order or a contempt case, on any surface', async () => {
  const base = kase([SIMPLE, RETAIL], ORDERED, { orders: [FINAL], contempts: [CASE] });
  for (const [how, change] of Object.entries(WAYS)) {
    const s = change(base),
      v = M.caseView(s);
    for (const id of ['order-force', 'order-surrender', 'contempt-case'])
      assert.equal(v.duties.filter(d => d.rule === id).length, 1, `${how}: ${id}`);
    for (const kind of ['short', 'full', 'client']) {
      const t = (await pages(kind, s)).join(' ');
      assert.match(t, /protection order/i, `${how}, ${kind}`);
      assert.match(t, /contempt|broke|breaking/i, `${how}, ${kind}`);
      if (kind !== 'client') assert.match(t, /Berks County/, `${how}, ${kind}`);
    }
    if (s.offer) {
      const x = M.compareView(s);
      assert.ok(
        x.apart.some(t => /protection order/i.test(t.title)),
        how + ': the comparison drops the order',
      );
      assert.ok(
        x.apart.some(t => /contempt/i.test(t.title)),
        how + ': the comparison drops the contempt case',
      );
    }
  }
});
test('two windows: different facts of one order are both kept, and one fact said in two ways waits for a person', async () => {
  const { mergeCase } = await load('/src/app/merge.js'),
    { conflictsOf } = await load('/src/app/settle.js'),
    base = kase([SIMPLE], ORDERED, { orders: [{ ...FINAL, until: '', hearing: '' }], contempts: [CASE] }),
    as = change => {
      const c = structuredClone(base);
      change(c.risks);
      return c;
    },
    both = (a, b) => mergeCase(base, as(a), as(b));
  let x = both(
    r => (r.orders[0].until = FINAL.until),
    r => (r.orders[0].hearing = FINAL.hearing),
  );
  assert.equal(x.open, 0);
  assert.deepEqual(x.value.risks.orders, [FINAL]);
  x = both(
    r => r.orders.push(TEMPORARY),
    r => (r.contempts[0].approval = 'yes'),
  );
  assert.equal(x.open, 0);
  assert.deepEqual(
    x.value.risks.orders.map(o => o.id),
    ['p1', 'p2'],
  );
  assert.equal(x.value.risks.contempts[0].approval, 'yes');
  x = both(
    r => (r.orders[0].hearing = 'yes'),
    r => (r.orders[0].hearing = 'no'),
  );
  assert.equal(x.open, 1);
  const [q] = conflictsOf(x.value);
  assert.equal(q.where, 'Protection order 1');
  assert.match(q.label, /hearing/i);
  assert.deepEqual(q.values.map(v => v.words).sort(), ['No', 'Yes']);
});
/* 204 Pa. Code § 303a.2(a)(3): the guidelines in this app are for offenses from January 1, 2024. A gun ban, the custody form, an order and a contempt case ask for no such day. */
test('an offense before 2024 closes the figures of its charge and takes away none of these rows', async () => {
  const s = kase(
      [AGG, SIMPLE],
      { ...ORDERED, family: true },
      {
        paper: 'information',
        orders: [FINAL],
        contempts: [CASE],
        custody: { met: 'yes', change: '2027-03-03', set: 'yes', proceeding: '2027-03-22' },
      },
    ),
    old = { ...s, dates: { ...s.dates, offense: '2023-06-01' } },
    v = M.caseView(old),
    rows = x => x.duties.map(d => [d.rule, d.status, d.due, d.when]);
  assert.ok(v.views.length === 2 && v.views.every(x => x.row.none && x.row.none.closed));
  assert.deepEqual(rows(v), rows(M.caseView(s)));
  for (const id of ['gun-pending', 'gun-plea', 'order-force', 'contempt-case', 'custody-serve', 'custody-file'])
    assert.ok(
      v.duties.some(d => d.rule === id),
      id,
    );
  for (const kind of ['short', 'full', 'client']) {
    const t = (await pages(kind, old)).join(' ');
    for (const k of [/protection order/i, /custody/i, /\bguns?\b/i]) assert.match(t, k, kind);
  }
});
test('orders: on paper the consequences that change have a heading of their own, and never stand under the separate cases', async () => {
  const s = kase([AGG], ORDERED, { orders: [FINAL], contempts: [CASE] }),
    x = { ...s, offer: offer(SIMPLE) },
    moved = M.compareView(x).moved.map(m => m.label);
  assert.ok(moved.includes('Firearms'));
  for (const kind of ['short', 'full']) {
    const t = flat((await pages(kind, x)).join(' ')),
      from = t.indexOf(M.APART_HEAD),
      own = t.indexOf('Consequences that change', from),
      first = Math.min(...moved.map(l => t.indexOf(l + ' ', from)).filter(i => i > 0));
    assert.ok(from > 0, kind + ': the separate cases are not on paper');
    assert.ok(own > from && own < first, `${kind}: ${t.slice(from, first + 40)}`);
    assert.equal(t.split('Consequences that change').length, 2, kind + ': one heading');
  }
  /* With no separate case the columns say enough, and nothing is added. */
  const alone = flat((await pages('short', { ...kase([AGG], ORDERED), offer: offer(SIMPLE) })).join(' '));
  assert.ok(!alone.includes(M.APART_HEAD));
});
test('orders: only its last day or a court ends an order, and an open contempt case carries it on', () => {
  const s = (o, more = {}) =>
      kase([SIMPLE], ORDERED, { orders: [{ ...FINAL, ...o }], ...more }, { now: '2027-06-01T09:00' }),
    one = x => rowsOf(x, 'order-force')[0];
  assert.equal(one(s({})).status, 'force');
  assert.match(one(s({})).when, /March 3, 2030/);
  assert.equal(one(s({ until: '' })).status, 'force');
  assert.match(one(s({ until: '' })).when, /last day is not entered/i);
  assert.equal(one(s({ until: '2027-05-31' })).status, 'over');
  assert.equal(one(s({ until: '2027-06-01' })).status, 'force');
  /* 23 Pa.C.S. § 6108(e)(1)(ii): a petition filed before the last day and not heard extends the order. */
  const open = s({ until: '2027-05-31' }, { contempts: [{ ...CASE, filed: '2027-05-20' }] });
  assert.equal(one(open).status, 'force');
  assert.match(one(open).points.join(' '), /§ 6108\(e\)\(1\)\(ii\)/);
  assert.equal(
    one(s({ until: '2027-05-31' }, { contempts: [{ ...CASE, filed: '2027-05-31', result: 'over' }] })).status,
    'over',
  );
});
/* 23 Pa.C.S. § 6110: it ends at the close of the next business day on which the court is open, and its relief is limited to § 6108(a)(1), (2) and (6), or (1) and (9.1). So it has no term on guns. */
test('orders: an emergency order runs to the close of the next business day, and then the question is what followed it', () => {
  const s = (entered, now, o = {}) =>
      kase(
        [SIMPLE],
        ORDERED,
        { orders: [{ ...FINAL, kind: 'emergency', until: '', surrender: '', served: '', entered, ...o }] },
        { now },
      ),
    one = x => rowsOf(x, 'order-force')[0];
  for (const [entered, last, next] of [
    ['2027-03-02T22:00', 'Wednesday, March 3, 2027', '2027-03-04T08:00'], // a Tuesday night
    ['2027-03-05T20:00', 'Monday, March 8, 2027', '2027-03-09T08:00'], // a Friday night
    ['2027-02-12T20:00', 'Tuesday, February 16, 2027', '2027-02-17T08:00'], // the Monday is Washington's Birthday
  ]) {
    const during = one(s(entered, entered)),
      after = one(s(entered, next));
    assert.equal(during.status, 'force', entered);
    assert.ok(flat(during.when).includes(last), during.when);
    /* The court may have been closed longer, and another order may have followed. So it is a question and never an end. */
    assert.equal(after.status, 'open', entered);
    assert.ok(flat(after.when).includes(last), after.when);
    assert.match(after.when, /Ask today whether (?:a temporary|another) order/);
    assert.match(flat(strings([after.client]).join(' ')), /Obey/);
    assert.match(flat(strings([after.client]).join(' ')), /ask|find out/i);
  }
  const e = s('2027-03-02T22:00', '2027-03-03T09:00');
  assert.match(one(e).points.join(' '), /§ 6110/);
  assert.match(one(e).points.join(' '), /no term on guns/);
  assert.deepEqual(rowsOf(e, 'order-surrender'), []);
  /* A paper that has such a term is perhaps another kind of order. The 24 hours lead until that is clear, and they are not called those of a final order. */
  const [odd] = rowsOf(s('2027-03-02T22:00', '2027-03-03T09:00', { surrender: 'yes' }), 'order-surrender');
  assert.equal(odd.due, '2027-03-03T22:00');
  assert.doesNotMatch(odd.when, /final order/);
  assert.match(odd.points.join(' '), /what kind of order/);
  /* Without the day of entry there is no date, and nothing is said to have ended. */
  assert.equal(one(s('', '2027-03-20T09:00')).status, 'open');
});
/* 18 Pa.C.S. § 6105(c)(6): an active final order under 23 Pa.C.S. § 6108, an active order under § 6107(b) that requires guns to be given up, or a ban under 18 U.S.C. § 922(g)(8). */
test('orders: the state ban reaches a final order of this state, a temporary one with a term on guns, and what federal law bars', () => {
  const none = { hearing: 'no', partner: '', restrains: '', threat: '' },
    ask = { hearing: '', partner: '', restrains: '', threat: '' },
    all = { hearing: 'yes', partner: 'yes', restrains: 'yes', threat: 'yes' },
    said = o => {
      const [d] = rowsOf(
        kase([SIMPLE], ORDERED, { orders: [{ ...FINAL, ...o }] }, { now: '2027-03-03T16:00' }),
        'order-force',
      );
      return { answer: d.state.answer, text: flat(d.points.join(' ')) };
    },
    elsewhere = { county: S.ELSEWHERE };
  for (const [o, answer] of [
    [{ surrender: 'yes', ...none }, 'yes'],
    [{ surrender: '', ...none }, 'yes'], // the statute names every active final order
    [{ surrender: 'no', ...none }, 'open'], // an agreed order without the term, § 6108(a.1)
    [{ surrender: 'no', ...all }, 'yes'],
    [{ kind: 'temporary', surrender: 'yes', ...none }, 'yes'],
    [{ kind: 'temporary', surrender: 'no', ...none }, 'no'],
    [{ kind: 'temporary', surrender: '', ...none }, 'ask'],
    [{ kind: 'emergency', surrender: '', ...none }, 'no'],
    [{ kind: 'emergency', surrender: '', ...ask }, 'ask'],
    [{ kind: '', surrender: '', ...none }, 'ask'],
    [{ ...elsewhere, surrender: 'yes', ...none }, 'no'],
    [{ ...elsewhere, surrender: 'yes', ...ask }, 'ask'],
    [{ ...elsewhere, surrender: 'no', ...all }, 'yes'],
  ])
    assert.equal(said(o).answer, answer, JSON.stringify(o));
  assert.match(said({ surrender: 'no', ...none }).text, /not settled\. Treat the ban as in force/);
  assert.match(said({ surrender: '', ...none }).text, /§ 6105\(c\)\(6\) bars guns while a final order is active/);
  /* An order of another state has its own terms and its own times. */
  assert.match(
    said({ ...elsewhere, ...ask }).text,
    /an order of another state only if it meets 18 U\.S\.C\. § 922\(g\)\(8\)/,
  );
  const [turn] = rowsOf(
    kase([SIMPLE], ORDERED, { orders: [{ ...FINAL, ...elsewhere }] }, { now: '2027-03-03T16:00' }),
    'order-surrender',
  );
  assert.match(turn.points.join(' '), /own terms/);
  /* The 60 days never run for a ban under an order, § 6105(a)(2)(ii). An order that cannot bar guns does not hide the last day that a conviction set. */
  const sell = o =>
    rowsOf(
      { ...kase([AGG], ORDERED, { orders: [{ ...FINAL, ...o }], victim: { c1: 'none' } }), ...convicted('2027-03-03') },
      'gun-transfer',
    ).map(d => d.due);
  assert.deepEqual(sell({}), []);
  assert.deepEqual(sell({ surrender: '' }), []);
  assert.deepEqual(sell({ surrender: 'no', ...none }), []);
  assert.deepEqual(sell({ kind: 'temporary', ...none }), []);
  assert.deepEqual(sell({ kind: 'temporary', surrender: '', ...none }), []);
  assert.deepEqual(sell({ kind: 'temporary', surrender: 'no', ...none }), ['2027-05-02']);
  assert.deepEqual(sell({ kind: 'emergency', surrender: '', until: '', ...none }), ['2027-05-02']);
});
test('orders: with a yes and nothing entered the app asks for the order, and it asks everybody', () => {
  const [d] = rowsOf(kase([SIMPLE], { order: true }), 'order-force');
  assert.equal(d.status, 'ask');
  assert.match(d.when, /served/i);
  for (const id of [SIMPLE, RETAIL, DUI2])
    assert.ok(
      M.caseView(kase([id], {})).unasked.some(f => f.id === 'order' && f.soon),
      'not asked',
    );
  const no = M.caseView(kase([SIMPLE], { order: false }, { orders: [FINAL] }));
  assert.deepEqual(
    no.duties.filter(x => /^(?:order|contempt)/.test(x.rule)),
    [],
  );
  assert.ok(no.dutiesOut.some(x => /protection order/i.test(x.why)));
});

/* ---- contempt, 23 Pa.C.S. § 6114 ---- */
test('contempt: $300 to $1,000 and up to six months, no guideline cell and no score', async () => {
  for (const prs of ['0', '3', 'REVOC', null]) {
    const s = { ...kase([CONTEMPT]), prs },
      v = M.caseView(s).views[0];
    assert.equal(v.max, '6 months');
    assert.equal(v.fine, '$300 to $1,000');
    assert.equal(v.range, null);
    assert.equal(v.strip, null);
    assert.equal(v.row.ogs, '');
    assert.equal(v.row.entry.pog, '');
    assert.equal(v.min.tone, 'none');
    assert.match(M.needs(v), /No guideline range.*contempt/i);
    assert.doesNotMatch(M.needs(v), /does not grade/);
  }
  const v = M.caseView(kase([CONTEMPT])).views[0],
    t = flat(
      M.notesFor(v)
        .map(n => [n.text, n.cite].join(' '))
        .join(' '),
    );
  assert.match(t, /303a\.2\(a\)\(2\)/);
  assert.match(t, /303a\.4\(e\)\(7\)/);
  /* Jail or supervised probation, with the same fine. Not both. */
  assert.match(t, /or (?:the same fine with )?(?:up to six months of )?supervised probation/);
  assert.match(t, /extend/);
  assert.match(t, /§ 6114\(d\)/);
  assert.match(t, /no (?:right to a )?jury/i);
  /* Its own statute sets the figures. The sections on graded crimes have no part in them. */
  const { figureSources } = await server.ssrLoadModule('/src/engine/notes.mjs');
  assert.deepEqual(
    figureSources(v.row, v.info).map(x => flat(x.cite)),
    ['23 Pa.C.S. § 6114'],
  );
});
test('contempt: the totals count it, and the boundary of six months gives no jury', () => {
  const s = kase([SIMPLE, CONTEMPT]),
    v = M.caseView(s);
  /* M-2: up to 2 years and $5,000. Contempt: up to 6 months, and $300 to $1,000. */
  assert.equal(row(v, 'maximum').together, '2 years');
  assert.equal(row(v, 'maximum').apart, '2 years and 6 months');
  assert.equal(row(v, 'fine').both, '$300 to $6,000');
  assert.doesNotMatch(flat(strings(v.totals.rows).join(' ')), /does not grade it/);
  assert.match(row(v, 'range').gaps.join(' '), /Charge 2: .*contempt.*no guideline range/i);
  assert.equal(M.caseView(kase([CONTEMPT])).jury, 'no');
  assert.equal(M.caseView(s).jury, 'yes');
});
test('contempt: it stands in the case, the offer, the plea page and every report', async () => {
  for (const s of [
    kase([CONTEMPT]),
    kase([SIMPLE, CONTEMPT]),
    { ...kase([SIMPLE, CONTEMPT]), offer: offer(CONTEMPT), side: 'offer' },
  ]) {
    const said = await everywhere(s);
    for (const k of ['short', 'full', 'client']) {
      assert.match(said[k], /contempt/i, k);
      assert.match(said[k], /\$300 to \$1,000/, k);
      assert.match(said[k], /6 months/, k);
    }
    assert.match(said.plea, /6 months/);
    assert.match(said.plea, /\$1,000|\$6,000/);
    nowhere(
      said,
      /contempt[^.|]*(?:summary offense|misdemeanor|felony)|This app does not grade/i,
      'a grade for contempt',
    );
    nowhere(said, /not counted\. This app/i, 'contempt left out of a total');
  }
});
test('contempt: a rule about crimes in general never reaches it, and the ones that name it do', () => {
  const ids = M.caseView(kase([CONTEMPT])).consequences.map(m => m.rule.id);
  for (const id of ['civ-custody-listed', 'fa-pa-pfa', 'imm-protection-order']) assert.ok(ids.includes(id), id);
  for (const id of ['imm-cimt-short', 'rc-summary-offense', 'dna-sample', 'fa-fed-g1', 'fa-ltcf-year'])
    assert.ok(!ids.includes(id), id);
  for (const m of M.caseView(kase([CONTEMPT])).consequences)
    assert.ok(
      m.rule.match.some(c => (c.cite || []).some(x => /^23:6114/.test(x))),
      m.rule.id + ' does not name § 6114',
    );
});
test('contempt: an offer that leaves the count out does not end it', async () => {
  const s = { ...kase([SIMPLE, CONTEMPT], {}), offer: offer(SIMPLE), side: 'offer' },
    x = M.compareView(s);
  assert.ok(x.apart.some(t => /contempt/i.test(t.title)));
  for (const k of ['short', 'full', 'client'])
    assert.match((await pages(k, s)).join(' '), /contempt|broke a protection order/i, k);
  /* A contempt count that left the list is still asked about. */
  const gone = { ...kase([SIMPLE]), was: [{ ...CONTEMPT, uid: 'w1' }] };
  assert.equal(rowsOf(gone, 'contempt-case').length, 1);
  assert.equal(rowsOf(gone, 'contempt-case')[0].status, 'ask');
});
test('contempt: the statute counts ten days from filing in every county, and the earlier date leads', () => {
  const s = (o, now = '2027-03-03T09:00') =>
      kase([SIMPLE], { order: true }, { contempts: [{ ...CASE, ...o }] }, { now }),
    one = x => rowsOf(x, 'contempt-case')[0];
  assert.equal(one(s({})).due, '2027-03-13');
  assert.equal(one(s({ how: 'police' })).due, '2027-03-13');
  assert.match(words(one(s({}))), /§ 6113\(f\)/);
  /* March 13, 2027 is a Saturday, and 1 Pa.C.S. § 1908 leaves out a last day on a weekend. The calendar day stays the one to plan for. March 15 is a Monday. */
  assert.match(one(s({})).points.join(' '), /weekend or a holiday\. 1 Pa\.C\.S\. § 1908 .*Plan for the calendar day/);
  assert.equal(one(s({ filed: '2027-03-05' })).due, '2027-03-15');
  assert.doesNotMatch(one(s({ filed: '2027-03-05' })).points.join(' '), /1908/);
  assert.equal(one(s({ filed: '' })).status, 'open');
  assert.equal(one(s({}, '2027-03-14T09:00')).status, 'counsel');
  /* Corrected on December 27, 2026, finding D12: this test used to expect a second ten days in Northampton, counted from the approval. § 6113(f) counts from the filing, and the local order promises no new ten days. A complaint is filed before it is approved, so an approval gives only the last day on which the ten days can end. */
  const n = { order: 'Northampton', violation: 'Northampton', approval: 'approved', decided: '2027-03-09' };
  assert.equal(one(s(n)).due, '2027-03-13');
  assert.doesNotMatch(words(one(s(n))), /March 19, 2027/);
  assert.match(one(s(n)).points.join(' '), /approval starts no new ten days/);
  assert.equal(one(s({ ...n, filed: '' })).due, '');
  assert.match(one(s({ ...n, filed: '' })).when, /no later than Friday, March 19, 2027/);
  assert.equal(one(s({ ...n, filed: '' }, '2027-03-20T09:00')).status, 'counsel');
  /* A hearing that is over is never announced to the client as the next one. */
  const set = d => flat(strings([one(s({ heard: d })).client]).join(' '));
  assert.match(set('2027-03-10'), /Your hearing is on Wednesday, March 10, 2027/);
  assert.match(set('2027-03-02'), /Your hearing was set for Tuesday, March 2, 2027\. Tell your lawyer today/);
});
/* 23 Pa.C.S. § 6113.1(a): the court, the District Attorney or a magisterial district judge under the local rules, but in a city of the first class only the family division or the District Attorney. */
test('contempt: in Philadelphia the statute itself names the places to file', () => {
  const said = o =>
    rowsOf(kase([SIMPLE], { order: true }, { contempts: [{ ...CASE, ...o }] }), 'contempt-case')[0].points.join(' ');
  for (const o of [{ order: 'Philadelphia', violation: 'Philadelphia' }, { violation: 'Philadelphia' }]) {
    assert.match(said(o), /family division/);
    assert.match(said(o), /§ 6113\.1\(a\)/);
  }
  assert.doesNotMatch(said({}), /family division/);
  assert.doesNotMatch(said({ order: 'Philadelphia', violation: 'Philadelphia', how: 'police' }), /family division/);
  /* Another state is no county with rules to look up. */
  assert.doesNotMatch(said({ order: S.ELSEWHERE }), /for another state/);
  assert.match(said({ order: S.ELSEWHERE }), /No local rule is in the app for Berks County/);
});
test('contempt: a private complaint needs the District Attorney in every county', () => {
  const s = (o, now = '2027-03-03T09:00') =>
      kase([SIMPLE], { order: true }, { contempts: [{ ...CASE, ...o }] }, { now }),
    one = x => rowsOf(x, 'contempt-approval')[0];
  assert.equal(one(s({})).status, 'open');
  assert.match(words(one(s({}))), /506/);
  assert.match(words(one(s({}))), /Fleissner/);
  assert.match(words(one(s({}))), /only the Commonwealth/i);
  assert.equal(one(s({ approval: 'disapproved' })).status, 'counsel');
  assert.match(one(s({ approval: 'disapproved' })).when, /Common Pleas/);
  assert.equal(one(s({ approval: 'approved' })), undefined);
  assert.equal(one(s({ how: 'police' })), undefined);
  assert.equal(one(s({ how: 'civil' })), undefined);
  /* Still with the District Attorney on the tenth day. */
  assert.match(one(s({}, '2027-03-13T09:00')).when, /ten days/i);
});
test('Northampton: the local order by county, date, kind of order and kind of filing, and no default', () => {
  const base = { ...CASE, order: 'Northampton', violation: 'Northampton', filed: '2027-02-01' },
    ask = o => S.localRule({ ...base, ...o });
  for (const [o, answer, branch] of [
    [{}, 'yes', 'criminal'],
    [{ violation: 'Berks' }, 'yes', 'criminal'], // either county is enough, § 6114(a.1)
    [{ order: 'Berks' }, 'yes', 'criminal'],
    [{ order: 'Berks', violation: 'Berks' }, 'no'],
    [{ order: 'Berks', violation: '' }, 'ask'],
    [{ order: '', violation: '' }, 'ask'],
    [{ kind: 'temporary' }, 'yes', 'criminal'],
    [{ kind: 'emergency' }, 'no'],
    [{ kind: '' }, 'ask'],
    [{ how: 'police' }, 'no'],
    [{ how: 'civil' }, 'yes', 'civil'],
    [{ how: 'civil', economic: 'yes' }, 'yes', 'civil'],
    [{ how: 'civil', economic: '' }, 'yes', 'civil'],
    [{ how: 'private', economic: 'yes' }, 'no'],
    [{ how: 'private', economic: '' }, 'ask'],
    [{ how: '' }, 'ask'],
    [{ filed: '2026-12-13' }, 'no'],
    [{ filed: '2026-12-14' }, 'yes', 'criminal'],
    [{ filed: '' }, 'ask'],
  ]) {
    const r = ask(o);
    assert.equal(r.answer, answer, JSON.stringify(o));
    if (branch) assert.equal(r.branch, branch, JSON.stringify(o));
  }
  /* 30 days after publication on December 26, 2026 is January 25, 2027. Pa.R.J.A. 103(d)(5)(iii). */
  assert.equal(ask({ filed: '2027-01-24' }).early, true);
  assert.equal(ask({ filed: '2027-01-25' }).early, false);
});
test('Northampton: the list of known changes in the law and the row name the same days', () => {
  const c = json('rules/changes.json').changes.find(x => x.id === 'northampton-pfa-2026'),
    said = filed =>
      rowsOf(
        kase(
          [SIMPLE],
          { order: true },
          { contempts: [{ ...CASE, order: 'Northampton', violation: 'Northampton', filed }] },
        ),
        'contempt-local',
      )[0];
  assert.deepEqual([c.date, c.until, c.place], ['2026-12-14', '2027-01-24', 'Northampton County']);
  /* From the first day with the open question, and without it once the start is sure. */
  for (const filed of [c.date, c.until])
    assert.match(said(filed).points.join(' '), /December 14, 2026.*January 25, 2027/, filed);
  assert.doesNotMatch(said('2027-01-25').points.join(' '), /January 25, 2027/);
});
test('Northampton: the steps of each branch, and what other counties are told', () => {
  const s = o =>
      kase(
        [SIMPLE],
        { order: true },
        { contempts: [{ ...CASE, order: 'Northampton', violation: 'Northampton', ...o }] },
      ),
    local = o => rowsOf(s(o), 'contempt-local')[0],
    said = o => words(local(o));
  for (const re of [/Northampton County only/, /2026-13/, /56 Pa\.B\. 8203/, /PFA Office/, /District Attorney/])
    assert.match(said({}), re);
  assert.match(said({ approval: 'approved', decided: '2027-03-09' }), /Motions Judge/);
  assert.match(said({ approval: 'approved', decided: '2027-03-09' }), /sheriff serves/i);
  assert.match(local({ approval: 'disapproved' }).when, /506\(B\)\(2\)|Common Pleas/);
  assert.match(local({ approval: 'disapproved' }).when, /civil/i);
  assert.match(local({ how: 'civil' }).when, /rule to show cause/i);
  assert.match(local({ how: 'civil' }).when, /no review by the District Attorney/i);
  assert.match(local({ filed: '2027-01-10' }).points.join(' '), /January 25, 2027/);
  assert.match(local({ filed: '2027-01-10' }).points.join(' '), /103\(d\)\(8\)/);
  /* Nowhere else. */
  for (const o of [{ order: 'Berks', violation: 'Bucks' }, { how: 'police' }, { filed: '2026-12-01' }]) {
    assert.equal(local(o), undefined, JSON.stringify(o));
    assert.doesNotMatch(flat(strings(M.caseView(s(o)).duties.map(d => d.when)).join(' ')), /PFA Office/);
  }
  const berks = rowsOf(s({ order: 'Berks', violation: 'Bucks' }), 'contempt-case')[0];
  assert.match(berks.points.join(' '), /No local rule is in the app for Berks County or Bucks County/);
  const unknown = rowsOf(s({ order: '', violation: '' }), 'contempt-case')[0];
  assert.match(unknown.points.join(' '), /county/i);
  assert.match(unknown.points.join(' '), /assume/i);
});
test('civil contempt has no $300 to $1,000 fine', () => {
  const [d] = rowsOf(kase([SIMPLE], { order: true }, { contempts: [{ ...CASE, how: 'civil' }] }), 'contempt-case');
  assert.match(d.points.join(' '), /§ 6114\.1/);
  assert.match(d.points.join(' '), /until the person complies/i);
  assert.doesNotMatch(flat(strings([d.client]).join(' ')), /\$300/);
});

/* ---- the client, search, saving ---- */
test('client: each risk has its own sentence on the first page, with no section and no promise', async () => {
  const s = kase(
      [SIMPLE],
      { gun: true, order: true, family: true },
      {
        paper: 'information',
        carry: 'yes',
        orders: [FINAL],
        contempts: [{ ...CASE, order: 'Northampton' }],
        custody: { met: 'yes', change: '2027-03-03', set: 'no' },
      },
    ),
    v = M.caseView(s);
  assert.ok(v.duties.filter(d => d.now).length >= 5);
  for (const d of v.duties) {
    const t = flat([d.client.title, d.client.first, ...d.client.more].join(' '));
    assert.doesNotMatch(t, /§|Pa\.C\.S|U\.S\.C|Pa\.R\./, d.rule);
    assert.doesNotMatch(t, /too late|guarantee|will not happen/i, d.rule);
    assert.ok(t.length > 60, d.rule);
  }
  const p = await pages('client', s);
  assert.match(p[0], /24 hours/);
  assert.match(p[0], /protection order/i);
  /* The two custody dates are never merged. */
  const t = p.join(' ');
  assert.match(t, /Monday, March 8, 2027/);
  assert.match(t, /Wednesday, March 17, 2027/);
  /* Nobody has asked: the client is asked, with the reason it cannot wait. */
  const q = (await pages('client', kase([AGG], {}))).join(' ');
  assert.match(q, /protection order against you/i);
  assert.match(q, /custody/i);
  assert.match(q, /gun/i);
  assert.match(q, /today/i);
});
test('client: what belongs to one case stands in one block, and every step keeps its own day', async () => {
  const W = await server.ssrLoadModule('/src/app/risks.js'),
    s = kase(
      [AGG, SIMPLE],
      { gun: true, order: true, family: true },
      {
        paper: 'information',
        carry: 'yes',
        orders: [FINAL],
        contempts: [{ ...CASE, order: 'Northampton' }],
        custody: { met: 'yes', change: '2027-03-03', set: 'no' },
      },
    ),
    rows = M.caseView(s).duties.filter(d => d.now || d.status === 'ahead'),
    /* Whether the person goes into a child-care center is one of the questions with a box to check on the first page, so it has no block of its own (K5-3 in review-29). */
    door = rows.find(d => d.rule === 'childcare-entry'),
    open = rows.filter(d => d !== door),
    blocks = W.clientBlocks(M.caseView(s).duties),
    text = b => flat([b.title, b.first, ...b.lines, ...b.more].join(' ')),
    /* A row with a block of its own is said in full. One that shares a block has a line there with its day (review-29). */
    said = d => [d.client.first, d.client.line].filter(Boolean).map(flat);
  /* The second date of the form, the District Attorney and the county each go under another row. */
  assert.ok(open.length > 8);
  assert.equal(blocks.length, open.length - 3);
  /* No sentence is lost: each row is said once. */
  for (const d of open)
    assert.equal(blocks.filter(b => said(d).some(t => text(b).includes(t))).length, 1, d.key + ' is not said once');
  assert.equal(
    (await pages('client', s)).join(' ').split(flat(door.client.first)).length,
    2,
    'the box is not there once',
  );
  const form = blocks.filter(b => /custody/i.test(b.title));
  assert.equal(form.length, 1);
  /* Two steps, two days, the earlier one first, each on a line of its own. */
  assert.equal(form[0].lines.length, 2);
  assert.match(form[0].lines[0], /other side: .*Monday, March 8, 2027/);
  assert.doesNotMatch(form[0].lines[0], /March 17/);
  assert.match(form[0].lines[1], /with the court: .*Wednesday, March 17, 2027/);
  const contempt = blocks.filter(b => /contempt/i.test(b.title));
  assert.equal(contempt.length, 1);
  assert.match(text(contempt[0]), /District Attorney must approve/);
  assert.match(text(contempt[0]), /Northampton County/);
  /* The order, the contempt case and the bans on guns stay apart. */
  assert.ok(blocks.some(b => /protection order against you/i.test(b.title)));
  assert.ok(blocks.some(b => /while your case is open/i.test(b.title)));
  assert.ok(blocks.some(b => /before you plead/i.test(b.title)));
  /* A short list keeps all of its advice. */
  const few = W.clientBlocks(M.caseView(kase([AGG], { gun: true }, { paper: 'information', carry: 'no' })).duties);
  assert.ok(few.find(b => /before you plead/i.test(b.title)).more.length === 3);
  /* The attorney's short report names every row and its section, however long the list is. */
  const p = (await pages('short', s)).join(' ');
  for (const d of rows) {
    assert.ok(p.includes(flat(d.title)), d.title);
    assert.ok(p.includes(flat(d.duty.cite)), d.duty.cite);
  }
});
test('search finds the contempt line by its section and by its names', () => {
  for (const q of [
    '23 pa.c.s. 6114',
    '6114',
    'pfa contempt',
    'indirect criminal contempt',
    'violation of a pfa',
    'violating a protection order',
    'violated a restraining order',
    'pfa',
  ]) {
    const r = F.find(q);
    assert.equal((r.results[0] || { e: {} }).e.id, 'own:pfa-contempt', q + ' does not find it');
  }
});
test('saved facts of any shape open as a case, and what is missing is unknown', () => {
  for (const risks of [
    undefined,
    null,
    7,
    [],
    { orders: 3 },
    { orders: [null, 4, {}], contempts: 'x', custody: [], done: 1 },
  ]) {
    const r = S.risksOf({ risks });
    assert.ok(Array.isArray(r.orders) && Array.isArray(r.contempts));
    assert.equal(typeof r.custody.met, 'string');
    assert.equal(r.paper, '');
    M.caseView(kase([SIMPLE], { order: true, gun: true, family: true }, risks));
  }
  assert.equal(S.COUNTIES.length, 67);
  assert.ok(S.COUNTIES.includes('Northampton'));
  assert.deepEqual([...S.COUNTIES].sort(), S.COUNTIES);
});

/* ---- the file itself, and the two tools ---- */
test('duties: each has what a lawyer needs, short enough to read, and a sentence for the client', async () => {
  const T = await import('../tools/duties.mjs');
  assert.deepEqual(T.problemsOf(DUTIES, plain.duties), []);
  assert.ok(DUTIES.length > 12);
  for (const id of [
    'gun-pending',
    'gun-plea',
    'gun-domestic',
    'gun-transfer',
    'gun-license',
    'order-surrender',
    'order-force',
    'contempt-case',
    'contempt-approval',
    'contempt-local',
    'custody-first-serve',
    'custody-first-file',
    'custody-serve',
    'custody-file',
  ])
    assert.ok(
      DUTIES.some(d => d.id === id),
      id,
    );
  /* What the check has to catch. */
  const good = DUTIES[0],
    bad = (more, words = plain.duties) => T.problemsOf([{ ...good, ...more }], words).join(' ');
  assert.match(T.problemsOf([good, good], plain.duties).join(' '), /twice/);
  assert.match(bad({ title: 'x'.repeat(71) }), /title/);
  assert.equal(bad({ title: 'x'.repeat(70) }), '');
  assert.match(bad({ text: 'x'.repeat(421) }), /text/);
  assert.equal(bad({ text: 'x'.repeat(420) }), '');
  assert.match(bad({ authority: [] }), /authority/);
  assert.match(bad({ authority: [{ url: 'https://example.org' }] }), /authority/);
  assert.match(bad({}, {}), /client/);
  assert.match(bad({}, { [good.id]: { title: 'A', yes: ['See § 6105.'], ask: ['B'], more: [] } }), /client/);
  assert.match(bad({ how: '' }), /how/);
  /* The sheet for the attorney prints every one of them, with its client words. */
  const page = T.dutiesHtml(DUTIES, plain.duties);
  for (const d of DUTIES) {
    assert.ok(page.includes(T.esc(d.title)), d.id);
    assert.ok(page.includes(T.esc(d.text)), d.id);
    assert.ok(page.includes(T.esc(plain.duties[d.id].title)), d.id + ', client words');
  }
  assert.doesNotMatch(page, /approved by|has been approved|verified as law/i);
});
/* tools/impact.mjs shows what a change to the law or to a sentence reaches. It has to read these rows as the app opens them. */
test('the tool that shows what a change reaches reads each of these rows on its own sheet', async () => {
  const { reader } = await import('../tools/words.mjs'),
    { takeSnapshot, CASES } = await import('../tools/impact.mjs'),
    name = 'Assault and contempt, with an order, guns and a custody case',
    set = { lines: [], cases: { [name]: CASES[name] }, alone: false, about: false },
    pages = (await takeSnapshot(await reader(server), set)).cases[name],
    said = (id, side) => flat((pages[`Case: ${id}, ${side}`] || []).join(' '));
  for (const side of ['as charged', 'offer'])
    for (const [id, words] of [
      ['gun-pending', /An information is pending/],
      ['gun-plea', /Plan this before the plea/],
      ['gun-license', /Due by 10:00 a\.m\. on Thursday, March 4, 2027, 24 hours under the protection order/],
      ['order-surrender', /Due by 10:00 a\.m\. on Thursday, March 4, 2027/],
      ['order-force', /In force until the end of March 3, 2030/],
      ['contempt-case', /The hearing is to be scheduled by Saturday, March 13, 2027/],
      ['contempt-approval', /District Attorney approved the complaint/],
      ['contempt-local', /starts at the PFA Office/],
      ['custody-serve', /Serve it by the end of Monday, March 8, 2027/],
      ['custody-file', /File it by the end of Wednesday, March 17, 2027/],
    ])
      assert.match(said(id, side), words, id + ', ' + side);
  /* The contempt line is read as a charge, and in the three reports. */
  assert.match(flat(pages['Charge detail 2, as charged'].join(' ')), /No guideline range/);
  for (const kind of ['Short', 'Full', 'Client'])
    for (const side of ['as charged', 'offer'])
      assert.match(flat(pages[`${kind} report, ${side}`].join(' ')), /protection order/i, kind + ', ' + side);
});
