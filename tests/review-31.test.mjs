/* Item 5 of the repair list of December 26, 2026 [D07, U05]. A check on the plea page rests on every fact that the advice rests on. An answer about the person, an arrest, a listing, a custody case, a gun or an order takes the checks off both sides, as a term or a count already did. The court view says that a fact changed and never which. */
import { test, assert, server, M, Plea, charge, caseOf, strings, flat, done } from './review/kit.mjs';
const at = f => server.ssrLoadModule('/src/app/' + f),
  Checks = await at('checks.js'),
  H = await at('hearing.js'),
  S = await at('saved.js'),
  Merge = await at('merge.js'),
  { risksOf, blankOrder, blankContempt } = await server.ssrLoadModule('/src/engine/risks.mjs');
test.after(done);

const AGG = 98, // § 2702(a)(1), F-1
  DUI = 2034, // 75 Pa.C.S. § 3802(c), second offense, M-1
  RETAIL = 595; // § 3929(a)(1), F-3
const LINES = [
  ['plea|basis', 'A factual basis for the plea'],
  ['plea|terms', 'The terms of the agreement'],
  ['plea|accepts', 'Voluntarily accepts the terms'],
];
const uid = (c, u) => ({ ...c, uid: u });
/* Three checks on each side, the way the review made them. */
const checked = (hearing = '2026-12-31', more = {}) => {
  const s = caseOf([uid(charge(AGG), 'c1'), uid(charge(DUI), 'c2'), uid(charge(RETAIL), 'c3')], {
    prs: '1',
    offer: [uid(charge(DUI), 'o1'), uid(charge(RETAIL), 'o2')],
    dates: { offense: '2026-03-01', hearing, sentencing: '' },
    plea: { ...H.blankPlea(), charged: { ...H.blankSide(), agreement: 'yes', terms: 'As filed.' } },
    profile: {},
    events: [],
    risks: risksOf(null),
    checks: {},
    past: [],
    ...more,
  });
  for (const side of ['charged', 'offer']) for (const [k, l] of LINES) Checks.mark(s, side, k, l);
  return s;
};
const on = s => ['charged', 'offer'].map(side => Object.keys(Checks.marksOf(s, side)).length),
  /* As the store makes a change: a copy, the change, then the checks are looked at again. */
  change = (s, fn) => {
    const c = structuredClone(s);
    fn(c);
    Checks.renew(c, s);
    return c;
  },
  /* Saved on the device and opened again. */
  opened = s => {
    const c = S.unpack(JSON.parse(JSON.stringify(S.pack(s))), caseOf([]));
    Checks.renew(c);
    return c;
  };

/* ---- what the review changed one at a time, and what else belongs to it ---- */
const FACTS = {
  citizenship: c => (c.profile.noncitizen = true),
  'citizenship, answered with no': c => (c.profile.noncitizen = false),
  'commercial driving': c => (c.profile.cdl = true),
  guns: c => (c.profile.gun = true),
  'a license to carry': c => (c.risks.carry = 'yes'),
  'a custody case': c => (c.profile.family = true),
  'the custody papers': c => (c.risks.custody.served = '2026-12-20'),
  'work with children': c => Object.assign(c.profile, { children: true, childRole: ['school'] }),
  'whether the person is an educator': c => (c.profile.educator = 'yes'),
  'a license or a job': c => Object.assign(c.profile, { licensed: true, boards: ['nursing'] }),
  'an arrest': c => c.events.push({ id: 'e1', kind: 'arrest', at: '2026-12-20T10:00' }),
  'a listing': c => c.events.push({ id: 'e2', kind: 'listing', at: '2027-01-08T09:00' }),
  'a protection order': c => {
    c.profile.order = true;
    c.risks.orders.push({ ...blankOrder('p1'), kind: 'final' });
  },
  'a contempt case': c => c.risks.contempts.push({ ...blankContempt('k1'), how: 'police' }),
  'who the victim was': c => (c.risks.victim = { c1: 'family' }),
};
for (const [what, fn] of Object.entries(FACTS))
  test('D07: every check on both sides goes when this changes, and stays off after a reload: ' + what, () => {
    const before = checked(),
      s = change(before, fn);
    assert.deepEqual(on(before), [3, 3], 'the case before is not touched');
    assert.deepEqual(on(s), [0, 0]);
    for (const c of [s, opened(s)]) {
      assert.deepEqual(on(c), [0, 0]);
      for (const side of ['charged', 'offer']) {
        const t = Checks.lastTaken(c, side);
        assert.deepEqual(
          t.marks,
          LINES.map(l => l[1]),
          side,
        );
        assert.equal(t.hearing, '2026-12-31', 'the hearing they were made for');
      }
      assert.equal(c.past.length, 2, 'one earlier set for each side, and no more after opening it again');
    }
  });
test('D07: an answer that is changed back does not bring a check back', () => {
  const s = change(checked(), c => (c.profile.cdl = true)),
    back = change(s, c => delete c.profile.cdl);
  assert.deepEqual(on(back), [0, 0]);
  assert.equal(back.past.length, 2);
});
test('D07: an arrest at another hour, and one that is taken out, are changes too', () => {
  const s = checked('2026-12-31', { events: [{ id: 'e1', kind: 'arrest', at: '2026-12-20T10:00' }] });
  assert.deepEqual(on(s), [3, 3]);
  assert.deepEqual(on(change(s, c => (c.events[0].at = '2026-12-20T14:00'))), [0, 0]);
  assert.deepEqual(on(change(s, c => c.events.pop())), [0, 0]);
});

/* ---- what is no fact of the plea ---- */
test('D07: a record that a notice was given or a step was taken is no such fact, and neither is a form saved as it was', () => {
  const s = checked('2026-12-31', {
    profile: { children: true, childRole: ['school', 'employee'], noncitizen: false },
    events: [{ id: 'e1', kind: 'arrest', at: '2026-12-20T10:00' }],
  });
  for (const [what, fn] of Object.entries({
    'a notice given': c => (c.events[0].given = { 'educator-notice': '2026-12-21T09:00' }),
    'a delivery planned': c => (c.events[0].planned = { 'educator-notice': '2026-12-28T09:00' }),
    'proof of it': c => (c.events[0].proof = { 'educator-notice': 'yes' }),
    'a step taken': c => (c.risks.done = { 'custody-first': '2026-12-22' }),
    'a delivery under an event nobody has dated': c =>
      c.events.push({ id: 'e9', kind: 'plea', at: '', given: { 'educator-notice': '2026-12-21' } }),
    'the same roles in another order': c => (c.profile.childRole = ['employee', 'school']),
    'a form opened and saved': c => {
      c.profile = { ...c.profile, homeAge: '', homeDays: '' };
      c.risks = risksOf({ risks: { ...c.risks, orders: [{ id: 'new' }] } });
    },
    'the fields in another order': c => (c.profile = Object.fromEntries(Object.entries(c.profile).reverse())),
    'the name and the page': c => Object.assign(c, { label: 'DEMO TWO', page: 3, updated: 99 }),
  }))
    assert.deepEqual(on(change(s, fn)), [3, 3], what);
  assert.deepEqual(on(opened(s)), [3, 3], 'saving and opening alone changes nothing');
});
test('D07: a change on one side alone still leaves the other side’s checks', () => {
  const s = checked();
  assert.deepEqual(on(change(s, c => (c.offer[0].facts.accident = true))), [3, 0]);
  assert.deepEqual(on(change(s, c => (c.plea.offer = { ...c.plea.offer, terms: 'New.', rev: 1 }))), [3, 0]);
  assert.deepEqual(on(change(s, c => (c.charges[0].facts.dw = 'used'))), [0, 3]);
});

/* ---- the hearing ---- */
test('U05: under either version of the rule, and with no hearing date, the same answers take the checks off', () => {
  for (const day of ['2026-12-31', '2027-01-01', '']) {
    const s = checked(day);
    assert.deepEqual(on(s), [3, 3], day);
    for (const what of [
      'citizenship',
      'commercial driving',
      'guns',
      'work with children',
      'an arrest',
      'a custody case',
    ])
      assert.deepEqual(on(change(s, FACTS[what])), [0, 0], `${day || 'no date'}: ${what}`);
  }
  /* December 31 to January 1, and a date taken away, each end the checks as before. */
  assert.deepEqual(on(change(checked('2026-12-31'), c => (c.dates.hearing = '2027-01-01'))), [0, 0]);
  assert.deepEqual(on(change(checked('2027-01-01'), c => (c.dates.hearing = ''))), [0, 0]);
});
test('U05: the list never asks about status, and no answer about the person changes a word of it', () => {
  const all = c => Object.values(FACTS).forEach(fn => fn(c));
  for (const day of ['2026-12-31', '2027-01-01']) {
    const s = checked(day),
      t = change(s, all),
      list = c => Plea.plea(M.caseView(c, 'charged')).groups.map(g => g.items.map(i => [i.id, i.label]));
    assert.deepEqual(list(t), list(s), day);
    const words = flat(strings(Plea.plea(M.caseView(t, 'charged'))).join(' | '));
    assert.equal(words.match(/Immigration warning, given to every defendant/g).length, 1, day);
    assert.doesNotMatch(words, /are you a citizen|citizenship status\?|noncitizen|not sure/i, day);
  }
});

/* ---- what the court view says ---- */
test('D07: the reason that others can read on the screen names no subject', () => {
  const s = change(checked(), c => Object.values(FACTS).forEach(fn => fn(c))),
    why = Checks.lastTaken(s, 'charged').why.map(k => Checks.WHY[k]);
  assert.ok(why.length > 0 && why.every(Boolean), why.join());
  assert.match(why.join(' '), /a fact of the case changed/);
  for (const t of Object.values(Checks.WHY))
    assert.doesNotMatch(
      t,
      /citizen|immigra|licens|driv|gun|firearm|custody|arrest|order|famil|child|person|defendant/i,
      t,
    );
});
test('D07: the lawyer’s own page says that something private changed, on the side whose checks went', () => {
  const s = change(checked(), FACTS.citizenship);
  for (const side of ['charged', 'offer']) assert.equal(Checks.isPrivate(Checks.lastTaken(s, side)), true, side);
  const t = change(checked(), c => (c.plea.charged = { ...c.plea.charged, terms: 'New.', rev: 1 }));
  assert.equal(Checks.isPrivate(Checks.lastTaken(t, 'charged')), false);
  assert.equal(Checks.isPrivate(Checks.lastTaken(t, 'offer')), false);
});

/* ---- checks of 0.2.0 ---- */
test('D07: checks that an earlier version made did not say all they rested on: they go, and the reason is that and no change of a fact', () => {
  const s = checked();
  for (const side of ['charged', 'offer']) {
    const { charges, facts, score, terms, hearing, version } = s.checks[side].sign;
    s.checks[side].sign = { charges, facts, score, terms, hearing, version };
  }
  Checks.renew(s);
  assert.deepEqual(on(s), [0, 0]);
  for (const side of ['charged', 'offer']) assert.deepEqual(Checks.lastTaken(s, side).why, ['older'], side);
});
test('D07: two windows that each changed something: the joined case keeps no check made before the other’s change', () => {
  const base = checked(),
    mine = change(base, c => (c.label = 'DEMO MINE')),
    theirs = change(base, c => (c.profile.noncitizen = true)),
    { value } = Merge.mergeCase(base, mine, theirs, 'me');
  Checks.renew(value, mine);
  assert.equal(value.profile.noncitizen, true);
  assert.deepEqual(on(value), [0, 0]);
});
