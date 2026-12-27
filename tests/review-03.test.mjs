/* Item 3 [P03, K5.3, B06, E12]. A duty that starts with an arrest is said before anything a conviction would bring, and on the client's first page.
   23 Pa.C.S. § 6344.3(g): written notice to the administrator or a designee within 72 hours of an arrest, a conviction, or notice of a founded or indicated listing. § 6344.3(h): a willful failure is a third-degree misdemeanor.
   24 P.S. § 1-111(j)(4), (6): the school employee's own notice, with a form and a penalty of its own. 23 Pa.C.S. § 6344(d)(4.1), (d.3): the household's. § 6344(o), (p): approval of the home. */
import {
  test,
  assert,
  M,
  rules,
  charge,
  caseOf,
  everywhere,
  nowhere,
  pages,
  flat,
  server,
  done,
} from './review/kit.mjs';
test.after(done);
const D = await server.ssrLoadModule('/src/engine/duties.mjs');
const INDECENT = 286, // § 3126(a)(1), M-2
  SIMPLE = 85, // § 2701(a)(1), M-2, on neither list
  THEFT = 595, // § 3929(a)(1), F-3
  PETTY = 596, // § 3929(a)(1), second offense under $150, M-2
  AGG = 98, // § 2702(a)(1)
  FENTANYL = 1554, // § 780-113(a)(30), a felony
  PROSTITUTION = 2747, // § 3027(b)
  ARREST = { id: 'e1', kind: 'arrest', at: '2026-12-20T10:00' };
const worker = (more = {}, ids = [INDECENT]) =>
    caseOf(
      ids.map(x => (Array.isArray(x) ? charge(...x) : charge(x))),
      { profile: { children: true, childRole: 'employee' }, now: '2026-12-21T09:00', ...more },
    ),
  role = r => ({ profile: { children: true, childRole: r } }),
  duties = (state, rule = 'cps-notice') => M.caseView(state).duties.filter(x => x.rule === rule),
  /* The door of a child-care center is a rule about every person, whatever their work [K5-3 in review-29]. */
  byRole = v => v.duties.filter(x => x.rule !== 'childcare-entry');

test('the client’s first page tells a covered employee about the 72 hours before anything else', async () => {
  const p = await pages('client', worker()),
    at = p[0].search(/72 hours/),
    general = p[0].search(
      /What else a conviction could change|Longest sentence|The longest sentence|This sheet lists/i,
    );
  assert.ok(at >= 0, 'page 1 does not mention 72 hours');
  assert.ok(general < 0 || at < general, 'the notice comes after the general consequences');
  assert.match(p[0], /in writing/i);
  assert.match(p[0], /third-degree misdemeanor/);
  assert.match(p[0], /If the charge is dropped later, you may still owe the notice/);
});
test('the case, court view and both attorney reports name the recipient, the clock and the offense of a willful failure', async () => {
  const said = await everywhere(worker({ events: [ARREST] }));
  for (const k of ['short', 'full']) {
    assert.match(said[k], /6344\.3\(g\)/, k);
    assert.match(said[k], /administrator or designee/i, k);
    assert.match(said[k], /72 hours/, k);
    assert.match(said[k], /willful failure is a third-degree misdemeanor/i, k);
    assert.match(said[k], /Due by 10:00 a\.m\. on Wednesday, December 23, 2026/, k);
    /* It stands before every figure. */
    assert.ok(said[k].indexOf('Do first') < said[k].search(/Ordinary maximum|Maximum/), k);
    assert.doesNotMatch(said[k], /hours left|minutes left/, k + ': a printed page cannot count down');
  }
});
test('one duty for each qualifying event, each with its own end', () => {
  const d = duties(
    worker({
      events: [ARREST, { id: 'e2', kind: 'conviction', at: '2026-12-29T15:30' }],
    }),
  );
  assert.deepEqual(
    d.map(x => x.due),
    ['2026-12-23T10:00', '2027-01-01T15:30'],
  );
  assert.deepEqual(
    d.map(x => x.status),
    ['due', 'ahead'],
  );
});
test('a volunteer owes the same notice as an employee', () => {
  const [d] = duties(worker({ events: [ARREST], ...role('volunteer') }));
  assert.equal(d.due, '2026-12-23T10:00');
  assert.match(d.duty.to, /administrator or designee/);
});
test('just before, at and just after 72 hours', () => {
  const at = now => duties(worker({ events: [ARREST], now }))[0].status;
  assert.equal(at('2026-12-23T09:59'), 'due');
  assert.equal(at('2026-12-23T10:00'), 'due');
  assert.equal(at('2026-12-23T10:01'), 'overdue');
  const given = t =>
    duties(worker({ events: [{ ...ARREST, given: { 'cps-notice': t } }], now: '2026-12-26T12:00' }))[0];
  assert.equal(given('2026-12-23T09:59').status, 'given');
  assert.equal(given('2026-12-23T10:00').status, 'given');
  assert.equal(given('2026-12-23T10:01').status, 'late');
  assert.equal(given('2026-12-22').status, 'given');
  assert.equal(given('2026-12-23').status, 'check'); // the last day, without an hour
  assert.equal(given('2026-12-24').status, 'late');
  assert.match(given('2026-12-23T10:01').when, /after the 72 hours had ended/);
  const late = duties(worker({ events: [ARREST], now: '2026-12-23T10:01' }))[0];
  assert.match(late.when, /Give the notice now anyway/);
});
test('an unknown hour counts from the start of the day, and an unknown day is never “not due”', () => {
  const [day] = duties(worker({ events: [{ ...ARREST, at: '2026-12-20' }] }));
  assert.equal(day.due, '2026-12-23T00:00');
  assert.match(day.when, /midnight at the end of Tuesday, December 22, 2026/);
  assert.ok(day.points.some(t => /hour is not entered/.test(t)));
  for (const events of [[], [{ ...ARREST, at: '' }]]) {
    const [d] = duties(worker({ events }));
    assert.equal(d.status, 'open');
    assert.equal(d.due, '');
    assert.match(d.when, /may already be due/);
    assert.ok(d.now);
  }
});
test('a last day on a weekend gives no extra time, and says that is a question', () => {
  const [d] = duties(worker({ events: [{ ...ARREST, at: '2026-12-24T18:30' }], now: '2026-12-25T08:00' }));
  assert.equal(d.due, '2026-12-27T18:30'); // a Sunday
  assert.ok(d.points.some(t => /weekend/.test(t) && /§ 1908/.test(t)));
});
test('no role with children: no notice, with the reason kept. Not asked: a question, not silence', async () => {
  for (const profile of [{ children: false }, { children: true, childRole: 'none' }]) {
    const v = M.caseView(worker({ profile, events: [ARREST] }));
    assert.deepEqual(byRole(v), []);
    assert.match(v.dutiesOut[0].why, /no work or volunteering with children/);
  }
  for (const [profile, words] of [
    [{}, /Ask in private about paid or volunteer work/],
    [{ children: true }, /Ask in private which role/],
  ]) {
    const [d] = duties(worker({ profile }));
    assert.equal(d.status, 'ask');
    assert.match(d.when, words);
    assert.match(d.when, /may be due within 72 hours/);
  }
  const p = await pages('client', worker({ profile: {} }));
  /* Corrected by hand on December 27, 2026: page one has the words of accepted decision A09, so that the figures and what they assume fit beside them. The question itself stands right behind it. */
  assert.match(
    p[0],
    /Some work with children may require written notice within 72 hours of a qualifying event\. Call your lawyer now/,
  );
  assert.match(p[0] + p[1], /Do you work or volunteer with children/);
});
test('a role that may be covered goes to counsel at once', () => {
  const [d] = duties(worker({ ...role('edge'), events: [ARREST] }));
  assert.equal(d.status, 'counsel');
  assert.match(d.when, /lawyer decides today whether notice is due, to whom/);
});
test('word of a founded or indicated listing starts a clock of its own, whatever the charge is', () => {
  /* The clock stands after the listing: word of one that is still to come starts nothing [D17 in review-29]. */
  const listing = { id: 'e9', kind: 'listing', at: '2026-12-22T09:00' },
    now = '2026-12-22T12:00',
    d = duties(worker({ events: [ARREST, listing], now }, [THEFT]));
  assert.deepEqual(
    d.map(x => [x.event.kind, x.due]),
    [['listing', '2026-12-25T09:00']],
  ); // retail theft bars no position
  assert.deepEqual(
    duties(worker({ events: [ARREST, listing], now })).map(x => x.due),
    ['2026-12-23T10:00', '2026-12-25T09:00'],
  );
});
test('a charge that is withdrawn, left out of an offer or taken off the list does not end the notice', () => {
  const due = s => duties(s).map(x => x.due),
    base = worker({ events: [ARREST] }, [INDECENT, SIMPLE]);
  assert.deepEqual(due(base), ['2026-12-23T10:00']);
  assert.deepEqual(due({ ...base, charges: base.charges.map((c, i) => (i ? c : { ...c, outcome: 'withdrawn' })) }), [
    '2026-12-23T10:00',
  ]);
  const offer = { ...base, offer: [{ ...charge(SIMPLE), uid: 'o1' }], side: 'offer' };
  assert.deepEqual(due(offer), ['2026-12-23T10:00']);
  const gone = { ...base, charges: base.charges.slice(1), was: [base.charges[0]] };
  assert.deepEqual(due(gone), ['2026-12-23T10:00']);
  assert.match(duties(gone)[0].because, /3126\(a\)\(1\), no longer on the list/);
});
test('a plea to an offense that bars no position starts no new clock', () => {
  const s = worker({ events: [ARREST, { id: 'e2', kind: 'conviction', at: '2027-01-15T10:00', counts: ['o1'] }] });
  s.offer = [{ ...charge(SIMPLE), uid: 'o1' }];
  assert.deepEqual(
    duties(s).map(x => x.event.kind),
    ['arrest'],
  );
  s.offer = [{ ...charge(INDECENT), uid: 'o1' }];
  assert.deepEqual(
    duties(s).map(x => x.event.kind),
    ['arrest', 'conviction'],
  );
  assert.match(duties(s)[1].because, /charge 1 of the offer/);
});
test('the school notice is a rule of its own: a form, another penalty, and every F-1 to M-1', async () => {
  const s = worker({ events: [ARREST], ...role('school') }),
    [d] = duties(s, 'school-notice');
  assert.equal(d.due, '2026-12-23T10:00');
  assert.deepEqual(duties(s), []);
  assert.match(d.duty.how, /PDE-6004/);
  assert.match(d.duty.penalty, /§ 4904/);
  assert.doesNotMatch(
    JSON.stringify([d.duty.text, d.duty.penalty, d.duty.short, d.client]),
    /third-degree misdemeanor/,
  );
  /* A felony theft bars school work for years, so its arrest is covered. A second-degree misdemeanor on no list is not. */
  assert.equal(duties(worker({ events: [ARREST], ...role('school') }, [THEFT]), 'school-notice').length, 1);
  for (const id of [SIMPLE, PETTY])
    assert.equal(duties(worker({ events: [ARREST], ...role('school') }, [id]), 'school-notice').length, 0);
  const both = worker({ events: [ARREST], ...role(['school', 'volunteer']) });
  assert.equal(duties(both).length + duties(both, 'school-notice').length, 2);
});
/* 24 P.S. § 1-111(f.1)(3): a DUI counts where it is graded as a first-degree misdemeanor. A second DUI at .10 to .159 has no grade and six months at most, and is a first-degree misdemeanor only after a conviction under § 3802(h)(1), 75 Pa.C.S. § 3803(b)(1), (3). */
test('a notice that only a fact about the record would bring names that fact, and keeps its date', () => {
  const s = (more = {}) =>
      worker({ events: [ARREST], ...role('school'), dates: { offense: '2026-08-12' }, ...more }, [2017]),
    earlier = (what, more) => ({
      history: { dui: 'some', list: [{ id: 'd1', kind: 'dui', what, state: 'pa', seen: 'yes', ...more }] },
    }),
    [d] = duties(s(), 'school-notice');
  assert.equal(d.due, '2026-12-23T10:00');
  assert.match(d.points.join(' '), /only if the earlier conviction is under § 3802\(h\)\(1\)/);
  assert.match(d.client.first, /depends on a fact that your lawyer still has to check/);
  assert.doesNotMatch(d.client.first, /You must report/);
  /* The record settles it. */
  assert.deepEqual(
    duties(
      s(earlier('dui', { offense: '2019-03-02', convicted: '2019-09-10', sentenced: '2019-09-10' })),
      'school-notice',
    ),
    [],
  );
  const [sure] = duties(
    s(
      earlier('h1', {
        offense: '2026-01-05',
        completed: '2021-06-15',
        convicted: '2026-04-14',
        sentenced: '2026-04-14',
      }),
    ),
    'school-notice',
  );
  assert.equal(sure.due, '2026-12-23T10:00');
  assert.doesNotMatch(sure.points.join(' '), /only if/);
  assert.match(sure.client.first, /You must report/);
});
test('a school employee is told to report a listing, as an open question', () => {
  const [d] = duties(
    worker({
      events: [{ id: 'e9', kind: 'listing', at: '2026-12-22T09:00' }],
      now: '2026-12-22T12:00',
      ...role('school'),
    }),
  );
  assert.equal(d.due, '2026-12-25T09:00');
  assert.ok(d.points.some(t => /not settled/.test(t)));
});
test('foster and adoptive homes: who is counted, at 17 and 18 and at 29 and 30 days', () => {
  assert.equal(D.homeBar({ who: 'applicant' }).answer, 'yes');
  for (const [age, days, answer] of [
    [17, 30, 'no'],
    [18, 30, 'yes'],
    [18, 29, 'no'],
    [17, 29, 'no'],
    [45, 365, 'yes'],
    ['', 30, 'open'],
    [18, '', 'open'],
    [17, '', 'no'],
    ['', 29, 'no'],
  ])
    assert.equal(D.homeBar({ who: 'resident', age, days }).answer, answer, `${age} years, ${days} days`);
  /* On the case: the rule applies, is left out with its reason, or stays open. */
  const home = more => {
    const v = M.caseView(worker({ profile: { children: true, childRole: 'resident', ...more } }));
    return [
      (v.consequences.find(m => m.rule.id === 'childcare-home-approval') || {}).status || 'out',
      v.leftOut.filter(x => /foster or adoptive home/.test(x.title)).map(x => x.why)[0] || '',
    ];
  };
  assert.deepEqual(home({ homeAge: '18', homeDays: '30' }), ['yes', '']);
  assert.match(home({ homeAge: '17', homeDays: '30' })[1], /under 18/);
  assert.match(home({ homeAge: '18', homeDays: '29' })[1], /fewer than 30 days/);
  assert.equal(home({})[0], 'depends');
  const parent = M.caseView(worker(role('foster')));
  assert.equal(parent.consequences.find(m => m.rule.id === 'childcare-home-approval').status, 'yes');
});
test('the household notice has no test of days, leaves out a person under 18, and is given by the parent', () => {
  const h = more => worker({ events: [ARREST], profile: { children: true, childRole: 'resident', ...more } });
  assert.equal(duties(h({ homeAge: '30', homeDays: '2' }), 'home-notice')[0].due, '2026-12-23T10:00');
  const eighteen = duties(h({ homeAge: '18' }), 'home-notice')[0];
  assert.ok(eighteen.points.some(t => /over 18/.test(t)));
  assert.ok(eighteen.points.some(t => /parent gives this notice/.test(t)));
  const young = M.caseView(h({ homeAge: '17' }));
  assert.deepEqual(byRole(young), []);
  assert.match(young.dutiesOut[0].why, /under 18/);
  const text = duties(h({}), 'home-notice')[0].duty;
  assert.match(text.text, /within 30 days/);
  assert.match(text.penalty, /not written for this notice/);
});
test('a drug felony counts only inside five years, and an unknown date does not clear it', () => {
  const one = offense => worker({ events: [ARREST], dates: { offense } }, [FENTANYL]);
  assert.equal(duties(one('2026-06-01')).length, 1);
  assert.equal(duties(one('2021-12-20')).length, 1); // the anniversary itself
  assert.equal(duties(one('2021-12-19')).length, 0);
  assert.match(M.caseView(one('2021-12-19')).dutiesOut[0].why, /more than five years/);
  const [d] = duties(one(''));
  assert.ok(d.points.some(t => /within the five years/.test(t)));
});
test('an offense listed only for day care, and one whose place on the list is open, are shown as questions', () => {
  const [d] = duties(worker({ events: [ARREST] }, [PROSTITUTION]));
  assert.ok(d.points.some(t => /§ 3027 is not settled/.test(t)));
  assert.equal(duties(worker({ events: [ARREST] }, [AGG])).length, 1); // aggravated assault is still on the list
});
test('§ 3126 bars hiring and volunteering, ends current work, and no five-year cure is promised anywhere', async () => {
  const s = worker({ events: [ARREST] }),
    r = rules.find(x => x.id === 'childcare-permanent-list'),
    m = M.caseView(s).consequences.find(x => x.rule.id === r.id);
  assert.equal(m.status, 'yes');
  assert.match(r.text, /child-care work/);
  assert.match(r.text, /volunteer work/);
  assert.match(r.text, /must be dismissed immediately/);
  assert.match(r.duration, /No time limit/);
  assert.match(r.relief, /Do not treat five years as a cure/);
  nowhere(
    await everywhere(s),
    /(?:ends?|cured?|eligible|hired) (?:again )?(?:after|in|within) five years|five years (?:later )?(?:ends|cures|lifts)/i,
    'a five-year cure',
  );
});
test('the case names what was not asked, and an answer takes the question away', () => {
  const v = M.caseView(worker({ profile: {} }));
  assert.ok(v.unasked.some(f => f.id === 'gun'));
  assert.ok(v.unasked.some(f => f.id === 'noncitizen'));
  assert.ok(!M.caseView(worker({ profile: { gun: false } })).unasked.some(f => f.id === 'gun'));
  assert.ok(!M.caseView(worker({ profile: { gun: true } })).unasked.some(f => f.id === 'gun'));
});
test('a client sentence never says the notice is not due, and names no charge', () => {
  for (const s of [
    worker(),
    worker({ events: [ARREST] }),
    worker({ events: [ARREST], now: '2026-12-26T09:00' }),
    worker({ profile: {} }),
  ])
    for (const d of duties(s)) {
      const t = flat([d.client.title, d.client.first, ...d.client.more].join(' '));
      assert.doesNotMatch(t, /not due|no notice|§|3126|indecent/i);
      assert.match(t, /72 hours/);
    }
  assert.match(duties(worker({ events: [ARREST], now: '2026-12-26T09:00' }))[0].client.first, /even though it is late/);
});
