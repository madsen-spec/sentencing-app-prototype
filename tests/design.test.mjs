/* The first ten fixes from the two design reviews of December 29, 2026, as far as they stand in the model and in the reports. The sheets and the scores of a looked-up charge are in tests/review-ui/70-design.mjs.
   The figures were worked out by hand from the printed matrix. Prior record score 1: aggravated assault, OGS 18, 48 to 60 months, 20 years; second DUI at the highest rate, OGS 9, 5 years; retail theft over $1,000, 7 years. Simple assault, M-2, 2 years, at score 2: OGS 7 gives 2 to 5 months, OGS 10 gives 7 to 10. */
import { M, assert, byCite, charge, caseOf, done, pages, server, test } from './review/kit.mjs';
import { isBlank, sameEntries } from '../src/app/draft.js';
test.after(done);

const { openFacts } = await server.ssrLoadModule('/src/app/paper.js'),
  AGG = byCite('2702(a)(1)', /cause SBI$/),
  DUI2 = byCite('3802(c)', /2nd off\)$/),
  RETAIL = byCite('3929(a)(1)', />\$1,000/),
  SIMPLE = byCite('2701(a)(1)', /attempt\/cause BI$/),
  INDECENT = byCite('3126(a)(1)', /./),
  DRUG = byCite('780-113(a)(30)', /./),
  has = (t, w, where = '') => assert.ok(t.includes(w), `${where}: “${w}” is missing in: ${t.slice(0, 900)}`),
  lacks = (t, w, where = '') => assert.ok(!t.includes(w), `${where}: “${w}” stands in: ${t.slice(0, 900)}`),
  numbers = p => {
    const t = p.find(x => x.includes('The numbers in short'));
    return t.slice(t.indexOf('The numbers in short'));
  };

/* ---- 1. what counts as an entry ---- */
test('design 1: an empty answer is no entry, and No, 0 and a day are', () => {
  for (const [a, b] of [
    [{}, { gun: '' }],
    [{ gun: undefined }, { gun: null, boards: [], done: {} }],
    [{ boards: ['nursing', 'barbers'] }, { boards: ['barbers', 'nursing'] }],
    [{ events: [] }, {}],
  ])
    assert.ok(sameEntries(a, b), JSON.stringify([a, b]));
  for (const [a, b] of [
    [{}, { gun: false }],
    [{ counts: {} }, { counts: { pog1: 0 } }],
    [{ day: '2026-12-01' }, { day: '2026-12-02' }],
    [{ boards: ['nursing'] }, { boards: ['nursing', 'barbers'] }],
    [{ gun: true }, {}],
  ])
    assert.ok(!sameEntries(a, b), JSON.stringify([a, b]));
  /* “Yes” opens a record by itself. It is empty until something stands in it. */
  assert.ok(isBlank({ id: 'a', kind: 'dui', convicted: '', seen: '' }));
  assert.ok(!isBlank({ id: 'b', kind: 'dui', convicted: '2020-01-02' }));
});

/* ---- 2. the score that a sheet hands on ---- */
test('design 2: a DUI gets the score without the earlier DUIs, and every other charge the one of the case', () => {
  const ask = { to: '1', duiTo: '0', basis: 'worked' };
  assert.equal(M.scoreFor(ask, charge(DUI2)), '0');
  assert.equal(M.scoreFor(ask, charge(SIMPLE)), '1');
  for (const duiTo of [undefined, null]) assert.equal(M.scoreFor({ to: '1', duiTo }, charge(DUI2)), '1');
});

/* ---- 4 and 5. the 72-hour notice ---- */
const NOW = '2026-12-29T12:00',
  worker = (events, { filed = [charge(INDECENT)], ...more } = {}) =>
    caseOf(filed, {
      profile: { children: true, childRole: ['employee'] },
      events,
      now: NOW,
      ...more,
    }),
  yes = { got: { 'cps-notice': 'yes' }, written: { 'cps-notice': 'yes' }, proof: { 'cps-notice': 'yes' } },
  arrest = (given, more) => ({
    id: 'e1',
    kind: 'arrest',
    at: '2026-12-23T15:00',
    given: given ? { 'cps-notice': given } : {},
    ...more,
  }),
  /* 72 hours after 3 p.m. on December 23 end at 3 p.m. on December 26. */
  LATE = '2026-12-28T15:00',
  SOON = '2026-12-24T09:00',
  notice = s => M.caseView(s).duties.find(d => d.rule === 'cps-notice'),
  KEPT = 'Show your lawyer the notice that was given and any proof of delivery.',
  /* With an open notice the sentence stands under it, and afterwards alone. */
  NEXT = 'A conviction starts another 72 hours.',
  MAY = 'A conviction can start another 72 hours.';
test('design 4: late or in time, a notice is a task until it is shown who received it, in writing and with proof', () => {
  for (const at of [LATE, SOON]) {
    for (const more of [
      {},
      { got: yes.got, written: yes.written },
      { ...yes, proof: { 'cps-notice': 'no' } },
      { ...yes, proof: { 'cps-notice': 'unsure' } },
    ]) {
      const d = notice(worker([arrest(at, more)]));
      assert.ok(d.claim && d.now && d.doubt, at + JSON.stringify(more));
    }
    const d = notice(worker([arrest(at, yes)]));
    assert.equal(d.status, at === LATE ? 'late' : 'given');
    assert.ok(!d.claim && !d.now, at);
  }
});
test('design 4: the client reads about such a notice, and never that it was late', async () => {
  for (const at of [LATE, SOON]) {
    const t = (await pages('client', worker([arrest(at)]))).join(' ');
    has(t, KEPT, at);
    assert.doesNotMatch(t, /\bwas (?:given )?late\b|\boverdue\b/i, at);
  }
});
test('design 4: both reports of the lawyer name it on page one', async () => {
  for (const kind of ['short', 'full']) {
    const p = await pages(kind, worker([arrest(LATE)]));
    has(p[0], 'No proof of delivery is entered', kind);
  }
});
test('design 5: the next 72 hours stay after the first notice is done, on every page that had them, until a plea is entered', async () => {
  for (const events of [[], [arrest()], [arrest(SOON)], [arrest(SOON, yes)], [arrest(LATE, yes)]]) {
    const s = worker(events),
      v = M.caseView(s),
      where = JSON.stringify(events);
    assert.equal(v.again.length, 1, where);
    assert.match(v.again[0].text, /^A plea or verdict (?:starts|can start) another 72 hours for the /, where);
    const client = await pages('client', s);
    assert.equal(client.join(' ').split(NEXT).length - 1, 1, where);
    has(client[0], NEXT, where);
    for (const kind of ['short', 'full'])
      has((await pages(kind, s))[0], 'Another 72 hours after a plea or verdict', kind);
  }
  const s = worker([arrest(SOON, yes), { id: 'e2', kind: 'conviction', at: '2026-12-29T10:00', counts: ['c1'] }]);
  assert.deepEqual(M.caseView(s).again, []);
  lacks((await pages('client', s)).join(' '), NEXT);
});
test('design 5: a case that starts no such notice says nothing about it', async () => {
  for (const s of [
    caseOf([charge(INDECENT)], { now: NOW }),
    caseOf([charge(RETAIL)], { now: NOW, profile: { children: true, childRole: ['employee'] } }),
  ]) {
    assert.deepEqual(M.caseView(s).again, []);
    lacks((await pages('client', s)).join(' '), NEXT);
  }
});

test('design 5: an old drug felony that starts no notice brings no reminder, and without its day the time only can start', async () => {
  const drug = (day, more = {}) =>
    caseOf([charge(DRUG, day ? { offenseDate: day } : {})], {
      profile: { children: true, childRole: ['employee'] },
      events: [arrest()],
      now: NOW,
      ...more,
    });
  /* A drug felony counts for five years, 23 Pa.C.S. § 6344(c)(3), and those of December 10, 2021 were over before December 29, 2026. */
  for (const day of ['2015-03-01', '2021-12-10']) {
    assert.deepEqual(M.caseView(drug(day)).again, [], day);
    lacks((await pages('client', drug(day))).join(' '), 'Call your lawyer on the day of a plea', day);
  }
  assert.match(M.caseView(drug('2026-12-01')).again[0].text, /^A plea or verdict starts another 72 hours/);
  assert.match(M.caseView(drug('')).again[0].text, /^A plea or verdict can start another 72 hours/);
  has((await pages('client', drug('')))[0], MAY);
});
test('design 5: a plea on another charge leaves the reminder, and a plea on this one or to the offer ends it', async () => {
  const plea = (...counts) => ({ id: 'e2', kind: 'conviction', at: '2026-12-29T10:00', counts }),
    two = events => worker(events, { filed: [charge(INDECENT), charge(RETAIL)] }),
    text = s =>
      M.caseView(s)
        .again.map(x => x.text)
        .join();
  assert.match(text(two([arrest(SOON, yes)])), /^A plea or verdict on charge 1 starts another 72 hours/);
  const s = two([arrest(SOON, yes), plea('c2')]);
  assert.match(text(s), /^A plea or verdict on charge 1 starts another 72 hours/);
  has((await pages('client', s))[0], NEXT);
  for (const kind of ['short', 'full']) has((await pages(kind, s))[0], 'A plea or verdict on charge 1 starts', kind);
  for (const l of [[plea('c1')], [plea('c1', 'c2')], [plea()]])
    assert.equal(text(two([arrest(SOON, yes), ...l])), '', JSON.stringify(l));
  const offered = events =>
    worker(events, { offer: [charge(RETAIL, {}, { uid: 'o1' }), charge(SIMPLE, {}, { uid: 'o2' })], side: 'offer' });
  assert.match(text(offered([arrest(SOON, yes)])), /on charge 1 as filed/);
  assert.equal(text(offered([arrest(SOON, yes), plea('o1')])), '', 'a plea to the offer ends the charge as filed');
});
test('design 5: the client reads “can start” where not every charge that is open would start it', async () => {
  const mixed = { filed: [charge(INDECENT), charge(RETAIL)] },
    offer = (had, offered, side) => ({
      filed: [charge(had)],
      offer: [charge(offered, {}, { uid: 'o1' })],
      side,
    });
  for (const more of [mixed, offer(INDECENT, RETAIL, 'offer'), offer(INDECENT, RETAIL, 'charged')]) {
    const s = worker([arrest(SOON, yes)], more),
      where = JSON.stringify(more).slice(0, 200);
    has((await pages('client', s))[0], MAY, where);
    assert.equal(M.caseView(s).again[0].court, 'A plea or verdict can start a time limit.', where);
  }
  /* Only the offer brings a charge that starts it, so there was no first time. */
  const s = worker([arrest()], offer(RETAIL, INDECENT, 'charged'));
  assert.match(
    M.caseView(s).again[0].text,
    /^A plea or verdict on charge 1 (?:of|in) the offer starts a limit of 72 hours for the /,
  );
  has((await pages('client', s))[0], 'A conviction can start a limit of 72 hours.');
});
test('design 5: once the only covered charge was withdrawn or ended in an acquittal, no page speaks of a conviction', async () => {
  for (const outcome of ['withdrawn', 'acquitted'])
    for (const given of [undefined, SOON]) {
      const s = worker([arrest(given)], { filed: [{ ...charge(INDECENT), outcome }, charge(RETAIL)] });
      assert.deepEqual(M.caseView(s).again, [], outcome);
      assert.doesNotMatch((await pages('client', s)).join(' '), /A conviction (?:can )?starts? another/, outcome);
    }
});
test('design 4: a notice that still has to be shown stands before the ones that have not begun, on both reports too', async () => {
  const s = worker(
      [
        arrest(LATE, { given: { 'cps-notice': LATE, 'school-notice': LATE } }),
        { id: 'e2', kind: 'conviction', at: '2027-01-20', counts: [] },
      ],
      {
        filed: [charge(AGG), charge(INDECENT)],
        profile: { children: true, childRole: ['employee', 'school'], educator: false, gun: true },
      },
    ),
    l = M.caseView(s).duties;
  assert.ok(l.filter(d => d.claim).length >= 2);
  assert.ok(
    Math.max(...l.map((d, i) => (d.claim ? i : -1))) < l.findIndex(d => d.status === 'ahead'),
    l.map(d => `${d.rule} ${d.status}`).join(', '),
  );
  for (const kind of ['short', 'full']) has((await pages(kind, s))[0], 'No proof of delivery is entered', kind);
});

/* ---- 6. an offer beside a second DUI ---- */
test('design 6: beside an offer the client reads no range whose gravity score is open', async () => {
  const s = caseOf([charge(AGG), charge(DUI2), charge(RETAIL)], {
    offer: [charge(DUI2, {}, { uid: 'o1' }), charge(SIMPLE, {}, { uid: 'o2' })],
    side: 'offer',
  });
  for (const side of ['charged', 'offer']) {
    const t = (await pages('client', { ...s, side })).join(' ');
    assert.doesNotMatch(t, /OGS 1[34]|1[34] or 1[34]|16 to 22 months|20 to 26 months/, side);
    has(t, 'What the offer changes', side);
  }
});

/* ---- 7. the longest sentence ---- */
test('design 7: the longest sentence is not called the limit while an open fact could raise it, and the row says which', async () => {
  const s = caseOf([charge(AGG), charge(DUI2), charge(RETAIL)]),
    t = numbers(await pages('client', s));
  has(t, 'Ordinary longest sentence 20 years 32 years');
  lacks(t, 'Longest sentence the law allows');
  /* The cause, and no number. */
  assert.match(t, /Could be longer if [^.\d]*earlier convictions for violence[^.\d]*\./);
});
test('design 7: with nothing open it is still the longest the law allows', async () => {
  const t = numbers(await pages('client', caseOf([charge(RETAIL)])));
  has(t, 'Longest sentence the law allows 7 years');
  lacks(t, 'Could be longer');
});
test('design 7: the comparison with the offer uses the same name', async () => {
  const s = caseOf([charge(AGG), charge(RETAIL)], { offer: [charge(RETAIL, {}, { uid: 'o1' })], side: 'offer' }),
    t = (await pages('client', s)).find(x => x.includes('What the offer changes'));
  has(t, 'Ordinary longest sentence');
  lacks(t.slice(t.indexOf('What the offer changes')), 'Longest sentence the law allows');
});

/* No answer about an earlier conviction is open in these. */
const NONE = { violent: 'none', sexual: 'none', dui: 'none' },
  CRASH = byCite('3732(a)', /one additional factor present/),
  CHILD = byCite('3121(c)', /./),
  LIMIT = /(Longest sentence the law allows|Ordinary longest sentence|Longest sentence worked out here) (.{0,60})/,
  offer = t => t.slice(t.indexOf('What the offer changes'));
test('design 7: a maximum that turns on a fact about the crime is not called the limit either', async () => {
  /* 7 years, or 12 in an active work zone: 75 Pa.C.S. § 3732(b). */
  const s = caseOf([charge(CRASH), charge(SIMPLE)], { offer: [charge(SIMPLE, {}, { uid: 'o1' })], history: NONE }),
    p = await pages('client', s);
  has(numbers(p), 'Ordinary longest sentence 7 years 9 years Could be longer if another fact is proven.');
  assert.match(offer(p.join(' ')), /Offer Ordinary longest sentence 7 years if they run at the same time/);
  assert.match(p.join(' '), /All charges together Ordinary longest sentence 7 years if/);
});
test('design 7: a longer term that only a court could decide on is named as that', async () => {
  const t = numbers(await pages('client', caseOf([charge(CHILD, { inchoate: true })], { history: NONE })));
  has(t, 'Ordinary longest sentence 20 years Could be longer if a court applies a longer term.');
});
test('design 7: a ruling that conflicts with an answer keeps the figure from being called the limit, and is no cause', async () => {
  const s = caseOf([charge(AGG), charge(RETAIL)], {
      history: { violent: 'none', ruling: { violent: 'two' } },
      offer: [charge(RETAIL, {}, { uid: 'o1' })],
    }),
    p = await pages('client', s);
  assert.equal(LIMIT.exec(numbers(p))[1], 'Ordinary longest sentence');
  has(numbers(p), 'Still being checked');
  lacks(numbers(p), 'Could be longer');
  assert.equal(LIMIT.exec(offer(p.join(' ')))[1], 'Ordinary longest sentence');
});
test('design 7: a result that could only make it shorter does not take the name of the limit away', async () => {
  const s = caseOf([charge(RETAIL), charge(SIMPLE, {}, { outcome: 'unknown' })], {
      offer: [charge(SIMPLE, {}, { uid: 'o1' })],
      history: NONE,
    }),
    p = await pages('client', s);
  has(offer(p.join(' ')), 'If charge 2 does not end in a conviction: 7 years.');
  for (const t of [numbers(p), offer(p.join(' '))]) assert.equal(LIMIT.exec(t)[1], 'Longest sentence the law allows');
});
test('design 7: the page with all charges together uses the same name as page one', async () => {
  /* Two DUIs of one day in court: the second one could count as a second offense, up to 5 years. */
  const s = caseOf(
      [
        charge(byCite('3802(a)(1)', /refused testing \(1st off\)$/), { event: 'A' }),
        charge(byCite('3802(d)(1)(i)', /1st off\)$/), { event: 'B' }),
      ],
      { history: NONE, dates: { offense: '2026-08-12' } },
    ),
    t = (await pages('client', s)).join(' ');
  has(t, 'Ordinary longest sentence 6 months 12 months');
  has(t, 'All charges together Ordinary longest sentence 6 months if');
});
test('design 7: on a full page one the causes give way before the numbers do', async () => {
  /* One charge, work with children and no arrest entered: the longest page one of the 432 cases tried. */
  const s = caseOf([charge(AGG)], {
      profile: { children: true, childRole: ['employee'] },
      now: '2026-12-29T12:00',
      dates: { offense: '2026-12-20', hearing: '2027-01-20' },
    }),
    [one] = await pages('client', s);
  has(one, 'The numbers in short');
  has(one, 'Ordinary longest sentence 20 years');
  has(one, 'Each can change a number above.');
});

/* ---- 8. a weapon without a source ---- */
const armed = (facts, more = {}) =>
  caseOf([charge(SIMPLE, facts), ...(more.and || [])], { prs: '2', prsBasis: 'record', ...more });
test('design 8: a weapon without a source is marked with the range without it, and no figure moves', async () => {
  const s = armed({ dw: 'used' }),
    v = M.caseView(s),
    x = v.views[0],
    sure = M.caseView(armed({ dw: 'used', dwBasis: 'found' })).views[0];
  assert.equal(x.range.words, '7 to 10 months');
  for (const k of ['range', 'max', 'min', 'fine', 'mit', 'agg']) assert.deepEqual(x[k], sure[k], k);
  assert.deepEqual(x.applied, ['Deadly weapon used, +3, if established']);
  assert.equal(M.withoutLine(x), 'Without the weapon: 2 to 5 months or RC');
  assert.ok(openFacts(s, v).list.includes('the source for the weapon'));
  for (const kind of ['short', 'full']) {
    const p = await pages(kind, s);
    has(p[0], 'Deadly weapon used, +3, if established. Without the weapon: 2 to 5 months or RC', kind);
    assert.match(p.join(' '), /Still open: [^.]*the source for the weapon/, kind);
  }
  const p = await pages('client', s);
  assert.match(p[0], /Your lawyer still has to check: [^.]*whether there was a weapon/);
  has(
    p.join(' '),
    'This counts using a deadly weapon. That is not confirmed yet. Without it: a minimum of 2 to 5 months, or probation with strict conditions.',
  );
});
test('design 8: a source, a mere claim and a No read as before', async () => {
  for (const [facts, step] of [
    [{ dw: 'used', dwBasis: 'admitted' }, ['Deadly weapon used, +3']],
    [{ dw: 'used', dwBasis: 'agreed' }, ['Deadly weapon used, +3']],
    [{ dw: 'used', dwBasis: 'found' }, ['Deadly weapon used, +3']],
    [{ dw: 'used', dwBasis: 'alleged' }, []],
    [{ dw: 'no' }, []],
    [{}, []],
  ]) {
    const s = armed(facts),
      x = M.caseView(s).views[0];
    assert.deepEqual(x.applied, step);
    assert.equal(x.assumed, null);
    assert.equal(M.withoutLine(x), '');
    assert.ok(!openFacts(s, M.caseView(s)).list.includes('the source for the weapon'));
    lacks((await pages('client', s)).join(' '), 'not confirmed yet');
  }
});
test('design 8: beside a finding that has a source only the other one is marked', async () => {
  const s = armed({ dw: 'used', dv: 'admitted' }),
    x = M.caseView(s).views[0];
  assert.deepEqual(x.applied, ['Deadly weapon used, +3, if established', 'Family or household member, +2']);
  /* OGS 9 at score 2. */
  assert.equal(M.withoutLine(x), 'Without the weapon: 5 to 8 months or RC');
  has(
    (await pages('client', s)).join(' '),
    'Not confirmed yet: using a deadly weapon. Without it: a minimum of 5 to 8 months',
  );
});
test('design 8: where another charge bars restrictive conditions, the range without the weapon does not offer them', () => {
  const s = armed({ dw: 'used' }, { and: [charge(INDECENT)] }),
    x = M.caseView(s).views[0];
  assert.ok(x.noRc);
  assert.equal(M.withoutLine(x), 'Without the weapon: 2 to 5 months');
});

/* ---- 9. the report to a licensing board ---- */
const DAYS = 'Report a felony or misdemeanor conviction, plea or ARD to the board in writing within 30 days. ',
  rowsOf = s => M.forClient(M.caseView(s).consequences, s.profile),
  licensed = (charges, boards) => caseOf(charges, { profile: { licensed: true, boards } });
test('design 9: each of the 29 state boards has the 30 days first, and no other license has them', async () => {
  const { BOARDS } = await server.ssrLoadModule('/src/app/data.js').then(d => ({ BOARDS: d.boards }));
  assert.equal(BOARDS.length, 29);
  const jobs = ['attorney', 'insurance', 'security', 'notary'].map(j => 'job:' + j),
    rows = rowsOf(licensed([charge(RETAIL), charge(AGG), charge(SIMPLE)], [...BOARDS.map(b => b.slug), ...jobs]));
  for (const b of BOARDS) {
    const r = rows.find(x => x.id === 'lic:' + b.slug);
    assert.ok(r.headline.startsWith(DAYS), b.slug + ': ' + r.headline);
    assert.equal(r.named[0].rule.id, 'licensing-general', b.slug);
  }
  for (const j of jobs)
    assert.doesNotMatch(rows.find(x => x.id === j).headline, /to the board in writing within 30 days/, j);
});
test('design 9: a board without the charge on its list says so after the 30 days, and that this is no clearance', () => {
  const [r] = rowsOf(licensed([charge(SIMPLE)], ['nursing']));
  assert.equal(r.headline, DAYS + 'This board’s own list: No rule found. That is not a clearance.');
  assert.equal(r.status, 'depends');
});
test('design 9: a board that lists the charge keeps its gravest rule in the row', () => {
  const [r] = rowsOf(licensed([charge(AGG)], ['nursing']));
  assert.match(r.headline, /30 days\. Crime of violence: 3-year wait before a license may issue/);
  assert.equal(r.status, 'yes');
});
test('design 9: the row names the grades that have to be reported, also where the grade of a summary offense is open', () => {
  for (const own of ['retail-theft-summary', 'harassment-contact', 'disorderly-fighting']) {
    const [r] = rowsOf(licensed([charge(0, {}, { spec: { own } })], ['nursing']));
    assert.ok(r.headline.startsWith(DAYS), own + ': ' + r.headline);
  }
});
test('design 9: both reports of the lawyer say it, and page one of the client summary stays the same for everyone', async () => {
  const s = licensed([charge(SIMPLE), charge(RETAIL)], ['nursing']),
    none = caseOf([charge(SIMPLE), charge(RETAIL)], {});
  for (const kind of ['short', 'full']) has((await pages(kind, s)).join(' '), DAYS.trim(), kind);
  const [one] = await pages('client', s),
    [two] = await pages('client', none),
    work = t => /Work and licenses\.? [^|]*?Bring any notices\./.exec(t)[0];
  assert.equal(work(one), work(two));
  lacks(one, '30 days');
});
