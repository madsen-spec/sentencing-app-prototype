/* Item 3 of the repair list of December 26, 2026: duties that run before any conviction. The clock [D16, D17, D18], one notice for each event [D08], schools and educators [Z06], people in care [Z07], the door of a child-care center [K5-3] and the two dates of the custody form [K3-3].
   The dates and hours were worked out by hand. 23 Pa.C.S. § 6344.3(g), (h). 24 P.S. §§ 1-111(j)(4), 2070.1b, 2070.9a(c). 35 P.S. §§ 10225.701, .704, .706. 55 Pa. Code § 3270.32(c). Pa.R.Civ.P. 1915.3-2(a). */
import { test, assert, M, server, charge, caseOf, everywhere, nowhere, pages, flat, done } from './review/kit.mjs';
test.after(done);
const C = await server.ssrLoadModule('/src/engine/calendar.mjs'),
  Saved = await server.ssrLoadModule('/src/app/saved.js');
const INDECENT = 286, // § 3126(a)(1), M-2
  AGG = 98, // § 2702(a)(1)
  SIMPLE = 85, // § 2701(a)(1)
  THEFT = 595; // § 3929(a)(1), F-3
const role = r => ({ children: true, childRole: [].concat(r) }),
  arrest = (at, more) => ({ id: 'e1', kind: 'arrest', at, ...more }),
  worker = (more = {}, ids = [INDECENT]) =>
    caseOf(
      ids.map(x => (Array.isArray(x) ? charge(...x) : charge(x))),
      { profile: role('employee'), now: '2026-12-21T09:00', ...more },
    ),
  duties = (state, rule = 'cps-notice') => M.caseView(state).duties.filter(x => x.rule === rule),
  given = (at, t, now = '2026-12-26T12:00') =>
    duties(worker({ events: [arrest(at, { given: { 'cps-notice': t } })], now }))[0];

/* ---- the hour is not known [D16] ---- */
test('D16: with only the day of the arrest, a notice on the third day is neither late nor in time', () => {
  const x = given('2026-12-20', '2026-12-23T09:00');
  assert.equal(x.status, 'check');
  assert.ok(x.now, 'it is no longer among what has to be done');
  assert.match(x.when, /turns on the hour of the arrest, which is not entered/);
  assert.match(x.when, /midnight at the end of Tuesday, December 22, 2026/);
  assert.match(x.when, /midnight at the end of Wednesday, December 23, 2026/);
  assert.doesNotMatch(x.when, /\blate\b|in time\.|had ended/);
  assert.doesNotMatch(x.client.first, /was late/);
  /* The hour decides it: one hour late, at the exact end, and five hours early. */
  const [late, exact, early] = ['08:00', '09:00', '14:00'].map(h => given('2026-12-20T' + h, '2026-12-23T09:00'));
  assert.equal(late.status, 'late');
  assert.match(late.when, /after the 72 hours had ended at 8:00 a\.m\. on Wednesday, December 23, 2026/);
  assert.equal(exact.status, 'given');
  assert.match(exact.when, /exactly when the 72 hours ended/);
  assert.equal(early.status, 'given');
  assert.match(early.when, /in time/);
});
test('D16: the day alone settles what no hour could change, on either side', () => {
  assert.equal(given('2026-12-20', '2026-12-22').status, 'given');
  assert.equal(given('2026-12-20', '2026-12-23T00:00').status, 'given');
  assert.equal(given('2026-12-20', '2026-12-23T00:01').status, 'check');
  assert.equal(given('2026-12-20', '2026-12-23').status, 'check');
  assert.equal(given('2026-12-20', '2026-12-23T23:59').status, 'check');
  assert.equal(given('2026-12-20', '2026-12-24').status, 'late');
});
test('D16: with no notice given, the time is said to have ended only when every hour of that day has run out', async () => {
  const at = now => duties(worker({ events: [arrest('2026-12-20')], now }))[0];
  assert.equal(at('2026-12-22T23:00').status, 'due');
  assert.match(at('2026-12-22T23:00').when, /Due by midnight at the end of Tuesday, December 22, 2026/);
  const open = at('2026-12-23T09:00');
  assert.equal(open.status, 'maybe');
  assert.ok(open.now);
  assert.match(open.when, /may have ended/);
  assert.match(open.when, /Give the notice now/);
  assert.equal(at('2026-12-23T23:59').status, 'maybe');
  const over = at('2026-12-24T00:01');
  assert.equal(over.status, 'overdue');
  const s = worker({ events: [arrest('2026-12-20')], now: '2026-12-23T09:00' });
  for (const kind of ['short', 'full', 'client']) {
    const t = flat((await pages(kind, s)).join(' '));
    assert.doesNotMatch(t, /The 72 hours (?:after your arrest )?ended/, kind);
    assert.match(t, /may (?:already )?have ended/, kind);
  }
});
test('D16: a late notice is not called willful, and the screen says that this is another question', () => {
  const late = given('2026-12-20T08:00', '2026-12-23T09:00');
  assert.ok(late.points.some(t => /late notice is not by itself a willful failure/i.test(t)));
});
test('D16: a notice without an entered proof says so', () => {
  const s = proof =>
    duties(
      worker({
        events: [
          arrest('2026-12-20T14:00', { given: { 'cps-notice': '2026-12-22T09:00' }, proof: { 'cps-notice': proof } }),
        ],
        now: '2026-12-26T12:00',
      }),
    )[0];
  assert.doesNotMatch(s('yes').when, /proof/i);
  for (const p of ['', 'no']) assert.match(s(p).when, /No proof of delivery is entered/);
});

/* ---- a delivery that cannot have happened [D17] ---- */
test('D17: a notice dated before the event does not close the task', async () => {
  const s = worker({
      events: [arrest('2026-12-20T14:00', { given: { 'cps-notice': '2026-12-19T09:00' } })],
      now: '2026-12-21T09:00',
    }),
    [x] = duties(s);
  assert.equal(x.status, 'due');
  assert.ok(x.now);
  assert.match(x.when, /^Notice not confirmed/);
  assert.match(x.when, /9:00 a\.m\. on December 19, 2026, comes before the arrest/);
  assert.match(x.when, /Due by 2:00 p\.m\. on Wednesday, December 23, 2026/);
  assert.doesNotMatch(x.when, /in time/);
  const said = await everywhere(s);
  for (const k of ['short', 'full']) {
    assert.match(said[k], /Notice not confirmed/, k);
    /* “In time” stands in other rules of the report too. */
    assert.doesNotMatch(said[k], /Given (?:at|on) [^.]*(?:[ap]\.m\.)?[^.]*in time/, k);
  }
  assert.doesNotMatch(said.client, /notice was given/i);
  assert.match(said.client, /The 72 hours after your arrest end at 2:00 p\.m\./);
  /* The day before, without an hour. The same day can still be right. */
  assert.match(given('2026-12-20T14:00', '2026-12-19').when, /^Notice not confirmed/);
  assert.equal(given('2026-12-20T14:00', '2026-12-20').status, 'given');
});
test('D17: a notice dated in the future does not close the task, and time passing does not close it either', () => {
  const events = [arrest('2026-12-24T14:00', { given: { 'cps-notice': '2026-12-26T09:00' } })],
    at = (now, l = events) => duties(worker({ events: l, now }))[0],
    x = at('2026-12-25T19:48');
  assert.equal(x.status, 'due');
  assert.match(x.when, /9:00 a\.m\. on December 26, 2026, is still to come/);
  assert.match(x.when, /Due by 2:00 p\.m\. on Sunday, December 27, 2026/);
  /* A case that was saved like this in an older version is read as a plan when it is opened. */
  const old = { ...worker({ events }), updated: C.instant('2026-12-25T19:48') };
  delete old.now;
  const open = Saved.unpack(old, {});
  assert.deepEqual(open.events[0].given, {});
  assert.deepEqual(open.events[0].planned, { 'cps-notice': '2026-12-26T09:00' });
  const later = at('2026-12-26T10:00', open.events);
  assert.equal(later.status, 'due');
  assert.match(later.when, /Planned for 9:00 a\.m\. on December 26, 2026/);
  assert.match(later.when, /Enter when it was given/);
  /* What was already past when it was saved stays as it was. */
  const past = { ...old, updated: C.instant('2026-12-26T09:30') };
  assert.deepEqual(Saved.unpack(past, {}).events[0].given, { 'cps-notice': '2026-12-26T09:00' });
});
test('D17: an arrest that is still to come is a mistake to check, and never “later”', () => {
  const [x] = duties(worker({ events: [arrest('2027-12-20T14:00')] }));
  assert.equal(x.status, 'open');
  assert.match(x.when, /December 20, 2027, is still to come/);
  assert.match(x.when, /may already be due/);
  /* A plea that is planned is no mistake. */
  const [, plea] = duties(
    worker({ events: [arrest('2026-12-20T10:00'), { id: 'e2', kind: 'conviction', at: '2027-01-15T10:00' }] }),
  );
  assert.equal(plea.status, 'ahead');
});

/* ---- the nights on which the clocks change [D18] ---- */
test('D18: 72 hours that end in the hour that comes twice end in the second one', async () => {
  const s = now => worker({ events: [arrest('2026-10-29T02:30')], now }),
    at = now => duties(s(now))[0],
    x = at('2026-11-01T00:30');
  assert.match(x.when, /1:30 a\.m\. EST on Sunday, November 1, 2026, the second 1:30 a\.m\. that night/);
  assert.equal(x.left, 2 * 36e5);
  assert.match(x.when, /2 hours left/);
  /* The end as a moment: 72 hours after 2:30 a.m. EDT, which is 6:30 universal time. */
  assert.equal(C.instant(x.due) - C.instant('2026-10-29T02:30'), 72 * 36e5);
  assert.equal(C.instant(x.due), Date.UTC(2026, 10, 1, 6, 30));
  /* The clock of the app itself in that hour, before and at the end, and a minute later. */
  const clock = (h, m) => C.stamp(Date.UTC(2026, 10, 1, h, m));
  assert.equal(at(clock(5, 45)).left, 45 * 6e4); // the first 1:45 a.m.
  assert.equal(at(clock(6, 15)).left, 15 * 6e4); // the second 1:15 a.m.
  assert.equal(at(clock(6, 30)).status, 'due');
  assert.match(at(clock(6, 30)).when, /^Due now/);
  assert.equal(at(clock(6, 31)).status, 'overdue');
  for (const kind of ['short', 'client'])
    assert.match(flat((await pages(kind, s('2026-11-01T00:30'))).join(' ')), /1:30 a\.m\. EST on Sunday, November 1/);
});
test('D18: at the exact end nothing says that time is left', () => {
  const [x] = duties(worker({ events: [arrest('2026-12-20T10:00')], now: '2026-12-23T10:00' }));
  assert.equal(x.status, 'due');
  assert.match(x.when, /^Due now: the 72 hours end at 10:00 a\.m\. on Wednesday, December 23, 2026/);
  assert.doesNotMatch(x.when, /left/);
});
test('D18: an event in the hour that comes twice has two ends, and the first one leads', () => {
  const at = now => duties(worker({ events: [arrest('2026-11-01T01:30')], now }))[0];
  const x = at('2026-11-02T09:00');
  assert.equal(x.due, '2026-11-04T00:30');
  assert.ok(x.points.some(t => /1:30 a\.m\. came twice on November 1, 2026/.test(t)));
  assert.ok(x.points.some(t => /1:30 a\.m\. on Wednesday, November 4, 2026/.test(t)));
  assert.equal(at('2026-11-04T01:00').status, 'maybe');
  assert.equal(at('2026-11-04T01:31').status, 'overdue');
});
test('D18: an hour that was skipped is sent back, and the day counts until it is corrected', () => {
  const [x] = duties(worker({ events: [arrest('2026-03-08T02:30')], now: '2026-03-09T09:00' }));
  assert.ok(x.points.some(t => /There was no 2:30 a\.m\. on March 8, 2026/.test(t)));
  /* From the start of that day: the night has 23 hours, so 72 hours end at 1:00 a.m. */
  assert.equal(x.due, '2026-03-11T01:00');
  assert.ok(x.hourUnknown);
  /* A delivery at an hour that never was is no delivery. */
  const y = duties(
    worker({
      events: [arrest('2026-03-06T10:00', { given: { 'cps-notice': '2026-03-08T02:30' } })],
      now: '2026-03-08T12:00',
    }),
  )[0];
  assert.equal(y.status, 'due');
  assert.match(y.when, /^Notice not confirmed: there was no 2:30 a\.m\. on March 8, 2026/);
});
test('D18, controls: the ordinary hours and the other nights are as they were', () => {
  for (const [from, to] of [
    ['2026-12-20T10:00', '2026-12-23T10:00'],
    ['2027-03-12T10:00', '2027-03-15T11:00'],
    ['2027-11-05T10:00', '2027-11-08T09:00'],
  ])
    assert.equal(C.plusHours(from, 72), to);
  assert.equal(C.timeWords('2026-12-23T10:00'), '10:00 a.m. on Wednesday, December 23, 2026');
  assert.equal(C.isTime('2026-11-01T01:30-05:00'), true);
  assert.equal(C.isTime('2026-11-01T01:30-06:00'), false);
});

/* ---- one notice for each event [D08] ---- */
const THREE = [
    arrest('2026-12-20T10:00'),
    { id: 'e2', kind: 'conviction', at: '2026-12-23T14:00' },
    { id: 'e3', kind: 'listing', at: '2026-12-24T18:00' },
  ],
  three = (more = {}) => worker({ events: THREE, now: '2026-12-24T19:00', ...more });
test('D08: three open events are three notices for the lawyer, each with its event and its own end', async () => {
  const d = duties(three());
  assert.deepEqual(
    d.map(x => [x.event.kind, x.due, x.status]),
    [
      ['arrest', '2026-12-23T10:00', 'overdue'],
      ['conviction', '2026-12-26T14:00', 'due'],
      ['listing', '2026-12-27T18:00', 'due'],
    ],
  );
  assert.match(d[0].when, /72 hours after the arrest/);
  assert.match(d[1].when, /72 hours after the plea or verdict/);
  assert.match(d[2].when, /72 hours after word of the listing/);
  for (const kind of ['short', 'full']) {
    const t = flat((await pages(kind, three())).join(' '));
    /* The rule is printed once, and every date with it. */
    const rule =
      kind === 'short'
        ? /Written notice to the administrator or designee within 72 hours/g
        : /An employee or volunteer covered by/g;
    assert.equal((t.match(rule) || []).length, 1, kind + ': the rule is printed more than once');
    for (const end of [
      '10:00 a.m. on Wednesday, December 23',
      '2:00 p.m. on Saturday, December 26',
      '6:00 p.m. on Sunday, December 27',
    ])
      assert.ok(t.includes(end), kind + ' lacks ' + end);
  }
});
test('D08: the client reads one task with three dated lines, and the arrest is told once', async () => {
  const p = (await pages('client', three())).map(flat),
    one = p[0],
    count = re => (one.match(re) || []).length;
  assert.equal(count(/Tell your employer or program in writing/g), 1);
  assert.match(one, /administrator/);
  assert.match(one, /each employer (?:and|or) program/);
  assert.match(one, /Your arrest: the 72 hours ended at 10:00 a\.m\. on Wednesday, December 23, 2026\./);
  assert.match(one, /Your plea or the verdict: the 72 hours end at 2:00 p\.m\. on Saturday, December 26, 2026\./);
  assert.match(
    one,
    /founded or indicated child abuse report that lists you as a perpetrator: the 72 hours end at 6:00 p\.m\. on Sunday, December 27, 2026\./,
  );
  assert.equal(
    count(/72 hours after your arrest|Your arrest:|about your arrest/g),
    1,
    'the arrest is told more than once',
  );
  /* How to give it, what a failure costs, and that a dropped charge does not end it are on the first page too. */
  assert.match(one, /Keep proof/);
  assert.match(one, /third-degree misdemeanor/);
  assert.match(one, /If the charge is dropped later, you may still owe the notice/);
  assert.ok(one.indexOf('Tell your employer') < p.join(' ').indexOf('The numbers in short'), 'the totals come first');
});
test('D08: a single event has words of its own, and the later ones are named as later', async () => {
  const client = (events, now = '2026-12-24T19:00') => duties(worker({ events, now }))[0].client;
  assert.match(client([THREE[0]]).first, /about your arrest/);
  assert.match(client([arrest('2026-12-01T10:00', { given: { 'cps-notice': '2026-12-02' } }), THREE[1]]).first, /./);
  const listing = duties(worker({ events: THREE.slice(2), now: '2026-12-24T19:00' }, [THEFT]))[0].client;
  assert.match(listing.first, /a founded or indicated child abuse report that lists you as a perpetrator/);
  assert.doesNotMatch(listing.first, /arrest|convict/);
  const plea = duties(three()).find(x => x.event.kind === 'conviction').client;
  assert.match(plea.first, /about your plea or the verdict/);
  assert.doesNotMatch(plea.first, /arrest/);
  /* While only the arrest is known, the two that can follow are still named. */
  const p = flat((await pages('client', worker({ events: [THREE[0]], now: '2026-12-21T09:00' })))[0]);
  assert.match(p, /A conviction starts another 72 hours/);
  assert.match(p, /child abuse report lists you as a perpetrator/);
});
test('D08: a notice that was given leaves the others, and withdrawal of the charge leaves them all', async () => {
  const s = three();
  s.events = s.events.map((e, i) => (i ? e : { ...e, given: { 'cps-notice': '2026-12-22T09:00' } }));
  const p = flat((await pages('client', s))[0]);
  assert.doesNotMatch(p, /Your arrest:/);
  assert.match(p, /Your plea or the verdict: the 72 hours end/);
  const gone = three();
  gone.charges = gone.charges.map(c => ({ ...c, outcome: 'withdrawn' }));
  assert.ok(duties(gone).some(x => x.event.kind === 'arrest' && x.status === 'overdue'));
});

/* ---- schools and educators [Z06] ---- */
const teacher = (more = {}, profile = {}) =>
  worker({ profile: { ...role('school'), ...profile }, now: '2026-12-24T12:00', ...more }, [AGG]);
test('Z06: a school case with a complaint and no arrest asks whether the person is an educator, and says why', async () => {
  const s = teacher({ risks: { paper: 'complaint' } }),
    [x] = duties(s, 'educator-notice');
  assert.equal(x.status, 'ask');
  assert.match(x.when, /educator/);
  assert.match(x.when, /criminal complaint, an information or an indictment/);
  assert.match(x.when, /even without an arrest/);
  const p = flat((await pages('client', s))[0]);
  assert.match(p, /criminal complaint/);
  assert.match(p, /even without an arrest/);
  for (const kind of ['short', 'full']) {
    const t = flat((await pages(kind, s))[0]);
    assert.match(t, /educator/i, kind);
    assert.match(t, /criminal complaint/, kind);
  }
});
test('Z06: for an educator each charging paper has a clock of its own, apart from the arrest, a summons and a conviction', () => {
  const at = {
      complaint: '2026-12-22T09:00',
      information: '2026-12-23T10:00',
      indictment: '2026-12-23T11:00',
      conviction: '2026-12-24T08:00',
    },
    events = Object.entries(at).map(([kind, t], i) => ({ id: 'x' + i, kind, at: t })),
    s = teacher(
      { events: [arrest('2026-12-21T08:00'), { id: 's', kind: 'summons', at: '2026-12-24T09:00' }, ...events] },
      { educator: 'yes' },
    ),
    d = duties(s, 'educator-notice');
  assert.deepEqual(
    d.map(x => [x.event.kind, x.due]),
    [
      ['complaint', '2026-12-25T09:00'],
      ['information', '2026-12-26T10:00'],
      ['indictment', '2026-12-26T11:00'],
      ['conviction', '2026-12-27T08:00'],
    ],
  );
  /* The form of the School Code runs from the arrest and the conviction, and not from a paper. */
  assert.deepEqual(
    duties(s, 'school-notice')
      .map(x => x.event.kind)
      .sort(),
    ['arrest', 'conviction', 'summons'],
  );
  assert.match(d[0].duty.cite, /§ 2070\.9a\(c\)/);
  assert.match(d[0].client.first, /criminal complaint/);
  assert.doesNotMatch(d[0].client.first, /your arrest/);
});
test('Z06: a known complaint without a day is open for an educator, and a no to the question closes it', () => {
  const [x] = duties(teacher({ risks: { paper: 'complaint' } }, { educator: 'yes' }), 'educator-notice');
  assert.equal(x.status, 'open');
  assert.equal(x.event.kind, 'complaint');
  assert.match(x.when, /The day of the criminal complaint is not entered\. The notice may already be due/);
  assert.deepEqual(duties(teacher({ risks: { paper: 'complaint' } }, { educator: 'no' }), 'educator-notice'), []);
  assert.equal(duties(teacher({}, { educator: 'no' }), 'school-notice').length, 1);
  /* An offense on neither list of the School Code starts nothing. */
  const simple = worker({ profile: { ...role('school'), educator: 'yes' } }, [SIMPLE]);
  assert.deepEqual(duties(simple, 'educator-notice'), []);
});
test('Z06: a summons alone is not said to fix the end of the time', () => {
  const [x] = duties(teacher({ events: [{ id: 's', kind: 'summons', at: '2026-12-24T09:00' }] }), 'school-notice');
  assert.equal(x.due, '2026-12-27T09:00');
  assert.ok(x.points.some(t => /A summons alone does not establish that the time runs/.test(t)));
});

/* ---- people in care [Z07] ---- */
const nurse = (link, profile = { elder: true }) =>
  caseOf([{ ...charge(AGG), facts: { ...charge(AGG).facts, ...(link && { careLink: link }) } }], {
    profile,
    now: '2026-12-24T12:00',
  });
test('Z07: an allegation about a person in care goes to counsel today, with the report, the supervision and the access', async () => {
  const s = nurse('yes'),
    [x] = duties(s, 'care-abuse');
  assert.equal(x.status, 'counsel');
  assert.ok(x.now);
  assert.match(x.duty.text, /orally at once and in writing within 48 hours/);
  assert.match(x.duty.text, /supervision/);
  assert.match(x.duty.text, /Once charges are filed/);
  assert.ok(x.points.some(t => /does not show that the facility is covered/.test(t)));
  assert.ok(x.points.some(t => /self-incrimination/.test(t)));
  const said = await everywhere(s);
  for (const k of ['short', 'full']) assert.match(said[k], /10225\.70[14]/, k);
  const p = flat((await pages('client', s))[0]);
  assert.match(p, /health or elder care/);
  assert.match(p, /before you (?:give|make) any (?:report or )?statement/i);
  assert.doesNotMatch(p, /you must report the abuse/i);
});
test('Z07: without the tie it is a question, with a no it is gone, and outside that work it never shows', () => {
  assert.equal(duties(nurse(''), 'care-abuse')[0].status, 'ask');
  assert.deepEqual(duties(nurse('no'), 'care-abuse'), []);
  assert.deepEqual(duties(nurse('yes', {}), 'care-abuse'), []);
  assert.deepEqual(duties(nurse('yes', { elder: false }), 'care-abuse'), []);
});

/* ---- the door of a child-care center [K5-3] ---- */
test('K5-3: a charge can close the door of a child-care center before trial, to a parent as much as to a worker', async () => {
  for (const profile of [{}, { children: false }, role('employee')]) {
    const s = worker({ profile, events: [arrest('2026-12-20T10:00')] }),
      [x] = duties(s, 'childcare-entry');
    assert.ok(x, JSON.stringify(profile));
    assert.equal(x.status, 'ask');
    assert.match(x.when, /even to pick up a child/);
    assert.match(x.duty.text, /awaiting trial/);
  }
  const p = (await pages('client', worker({ profile: { children: false } }))).map(flat);
  assert.match(p[0], /You go into day care, even to pick up a child\./);
  assert.match(
    p.join(' '),
    /While your case is open, a child-care center or a day care home may have to keep you out\./,
  );
  assert.deepEqual(duties(worker({ profile: {} }, [THEFT]), 'childcare-entry'), []);
});
test('K5-3: the row closes on the day the person was advised, and a day still to come does not close it', () => {
  const at = day =>
    duties(worker({ profile: { children: false }, risks: { done: { 'childcare-entry': day } } }), 'childcare-entry')[0];
  assert.equal(at('2026-12-20').status, 'given');
  assert.match(at('2026-12-20').when, /Advised on December 20, 2026/);
  assert.notEqual(at('2027-02-20').status, 'given');
});

/* ---- the two dates of the custody form [K3-3] ---- */
test('K3-3: of the two dates for the custody form the earlier one is read first, on the client’s first page', async () => {
  const s = caseOf([charge(SIMPLE)], {
      profile: { family: true },
      events: [arrest('2026-12-24T10:00')],
      risks: { custody: { met: 'yes', change: '2026-12-24', set: 'yes', proceeding: '2026-12-31' } },
      now: '2026-12-26T09:00',
    }),
    d = M.caseView(s).duties.filter(x => x.area === 'custody');
  /* Five days before the 31st is a Saturday after a holiday, so the business day before, December 24. Service is due on the fifth day after the change. */
  assert.deepEqual(
    d.map(x => [x.rule, x.due, x.status]),
    [
      ['custody-file', '2026-12-24', 'overdue'],
      ['custody-serve', '2026-12-29', 'due'],
    ],
  );
  const p = (await pages('client', s)).map(flat),
    file = p[0].indexOf('File it with the court: the last day was Thursday, December 24, 2026.'),
    serve = p[0].indexOf('Get it to the other side: by the end of Tuesday, December 29, 2026.');
  assert.ok(file > 0, 'the first page lacks the filing date');
  assert.ok(serve > file, 'the service date comes before the filing date');
  /* The accepted words, B09, since December 27, 2026. Before that: “two steps, each with its own date”. */
  assert.match(p[0], /Filing and service may have different deadlines\./);
  /* Where service is due first it still leads. */
  s.risks = { custody: { met: 'yes', change: '2026-12-24' } };
  const q = flat((await pages('client', s))[0]);
  assert.ok(q.indexOf('December 29, 2026') > 0 && q.indexOf('December 29, 2026') < q.indexOf('January 7, 2027'));
});
test('the notices stay out of the plea page, and nothing about them is read aloud', async () => {
  const said = await everywhere(three());
  nowhere({ plea: said.plea }, /72 hours|listing/, 'a private notice is on the plea page');
});
