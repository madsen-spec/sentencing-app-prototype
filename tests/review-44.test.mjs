/* The client summary, read one page at a time [accepted decisions A01, A02, A03, A07, A08, A09, B06 and B11 of December 26, 2026; findings P01 and P02; §§ 1 to 3 of the readers brief].
   A reader who stops at the bottom of page one, or who holds only page two, has to know what every number counts and what it assumes.
   The figures were worked out by hand. The reports' example, prior record score 1: aggravated assault, OGS 18, 48 to 60 months, 20 years, up to $25,000; second DUI at the highest rate, OGS 9, 4 to 7 months, 5 years, 90 days, $1,500 to $10,000; retail theft over $1,000, OGS 7, 1 to 4 months, 7 years, up to $15,000. At the same time that is 48 to 60 months and 20 years; one after another 53 to 71 months and 32 years; the fines are $1,500 to $50,000.
   Court view's example, score 2: assault 60 to 72 months, firearm possession 60 to 72 months and 20 years with up to $25,000, DUI 5 to 8 months. At the same time 60 to 72 months and 20 years; one after another 125 to 152 months and 45 years; $1,500 to $60,000. Its offer leaves the firearm out: 65 to 80 months, 25 years, $1,500 to $35,000. The two examples are never mixed. */
import { mock } from 'node:test';
import { M, R, assert, byCite, charge, caseOf, done, flat, pages, server, test } from './review/kit.mjs';
test.after(done);

const { clientCharges } = await server.ssrLoadModule('/src/app/plain.js'),
  AGG = byCite('2702(a)(1)', /cause SBI$/),
  GUN = byCite('6105(a)(1)', /loaded\/ammo available\) \(\(a\.1\)\(1\)\) \(possession/),
  DUI2 = byCite('3802(c)', /2nd off\)$/),
  DUI1 = byCite('3802(c)', /1st off\)$/),
  GENERAL2 = byCite('3802(a)(1)', /2nd off\)$/),
  DRUGS2 = byCite('3802(d)(2)', /2nd off\)$/),
  RETAIL = byCite('3929(a)(1)', />\$1,000/),
  SIMPLE = byCite('2701(a)(1)', /attempt\/cause BI$/),
  THEFT = byCite('3921(a)', /movable property \(>\$2,000-\$25,000\)/),
  SUMMARY = () => charge(0, {}, { spec: { own: 'retail-theft-summary' } }),
  /* Three clients: nobody has asked anything, everything was reported, everything was answered with no. */
  UNKNOWN = {},
  REPORTED = { gun: true, noncitizen: true, licensed: true, boards: ['nursing'] },
  NONE = {
    gun: false,
    noncitizen: false,
    licensed: false,
    children: false,
    elder: false,
    family: false,
    order: false,
    cdl: false,
    housing: false,
    military: false,
    publicjob: false,
  },
  report = (profile = REPORTED, more = {}) =>
    caseOf([charge(AGG), charge(DUI2), charge(RETAIL)], { prs: '1', profile, ...more }),
  court = (profile = UNKNOWN, more = {}) =>
    caseOf([charge(AGG, {}, { n: 1 }), charge(GUN, {}, { n: 2 }), charge(DUI2, {}, { n: 3 })], {
      prs: '2',
      profile,
      ...more,
    }),
  offered = (profile = UNKNOWN) =>
    court(profile, {
      offer: [charge(AGG, {}, { n: 1, uid: 'o1' }), charge(DUI2, {}, { n: 3, uid: 'o3' })],
      side: 'offer',
    }),
  /* An order, its deadline, a contempt case and a custody form, each with a day that is running. */
  heavy = (profile = {}, more = {}) =>
    caseOf([charge(AGG), charge(SIMPLE)], {
      ...more,
      profile: { gun: true, order: true, family: true, ...profile },
      now: '2027-03-04T12:00',
      risks: {
        paper: 'information',
        carry: 'yes',
        orders: [{ id: 'p1', kind: 'final', surrender: 'yes', served: '2027-03-03T10:00' }],
        contempts: [{ id: 'k1', order: 'Northampton', route: 'private' }],
        custody: { met: 'yes', change: '2027-03-03', set: 'no' },
      },
    }),
  many = () =>
    caseOf(
      [AGG, SIMPLE, GUN, DUI2, RETAIL, THEFT, GENERAL2].map(id => charge(id)),
      { prs: '3', profile: REPORTED },
    ),
  /* The sheet as it is printed on a day. A law change that has taken effect by then adds a notice and moves every line under it. */
  on = async (day, state, kind = 'client') => {
    mock.timers.enable({ apis: ['Date'], now: new Date(day + 'T17:00:00Z') });
    try {
      return await pages(kind, state);
    } finally {
      mock.timers.reset();
    }
  },
  DAYS = ['2026-12-25', '2026-12-27'],
  has = (page, words, where) => assert.ok(page.includes(words), `${where} lacks “${words}”`),
  NUMBERS = 'The numbers in short',
  /* The accepted wording. */
  A01 = 'These figures assume the charges and history shown.',
  FLOOR = 'The DUI minimum applies to that charge.',
  HOME = 'These figures do not say whether you will go to jail, or for how long.', // “No figure tells you when you will go home.” until December 31, 2026
  A02 =
    'With two qualifying priors, 25 to 50 years illustrates one term. A longer sentence may be possible. Life requires a separate decision.',
  A07 =
    'Speak privately with your lawyer about immigration before any plea, program or travel. Detention may be possible even before conviction.',
  A08 =
    'Follow court orders now. Show your lawyer all notices immediately. Do not arrange to move or transfer guns on your own. Ask about ammunition and carry permits.',
  A09 =
    'Some work with children may require written notice within 72 hours of a qualifying event. Call your lawyer now with any notices and proof of delivery.',
  B06 =
    'These are possible fines. The amount owed depends on the court’s order. Gain, restitution and costs require separate review.',
  B11 =
    'Speak with your lawyer now about work, professional licenses and any reporting obligations. Bring any notices.';

/* ---- page one alone ---- */
test('page one alone holds the charges, the urgent steps, what the figures assume, every figure and what is still open, on both print dates and for every client', async () => {
  for (const day of DAYS)
    for (const [who, profile] of Object.entries({ UNKNOWN, REPORTED, NONE }))
      for (const [name, state, figures] of [
        [
          'the reports’ example',
          report(profile),
          {
            charges: [
              '1. Aggravated assault (first-degree felony)',
              /* No case here answers the questions about earlier DUI cases, so since December 31, 2026 the number reads as open. */
              '2. DUI, treated as a second offense, not confirmed yet (first-degree misdemeanor)',
              '3. Retail theft (third-degree felony)',
            ],
            score: 'a prior record score of 1 for each charge',
            table: [
              /* “the law allows” until December 30, 2026: a higher term stays possible, so the row does not call this one the limit [A02]. */
              'Ordinary longest sentence 20 years 32 years Could be longer if earlier convictions for violence count, or if an earlier DUI case counts.',
              'Shortest sentence the law requires 90 days 90 days',
              'guideline range for the minimum 48 to 60 months 53 to 71 months',
              'fine $1,500 to $50,000 $1,500 to $50,000',
            ],
            dui: 'charge 2',
          },
        ],
        [
          'Court view’s example',
          court(profile),
          {
            charges: [
              '1. Aggravated assault (first-degree felony)',
              '2. Firearms: persons not to possess (first-degree felony)',
              '3. DUI, treated as a second offense, not confirmed yet (first-degree misdemeanor)',
            ],
            score: 'a prior record score of 2 for each charge',
            table: [
              'Ordinary longest sentence 20 years 45 years',
              'Shortest sentence the law requires 90 days 90 days',
              'guideline range for the minimum 60 to 72 months 125 to 152 months',
              'fine $1,500 to $60,000 $1,500 to $60,000',
            ],
            dui: 'charge 3',
          },
        ],
        [
          'its offer',
          offered(profile),
          {
            charges: [
              '1. Aggravated assault (first-degree felony)',
              '3. DUI, treated as a second offense, not confirmed yet (first-degree misdemeanor)',
            ],
            score: 'a prior record score of 2 for each charge',
            table: [
              'Ordinary longest sentence 20 years 25 years',
              'Shortest sentence the law requires 90 days 90 days',
              'guideline range for the minimum 60 to 72 months 65 to 80 months',
              'fine $1,500 to $35,000 $1,500 to $35,000',
            ],
            dui: 'charge 3',
          },
        ],
      ]) {
        const p = await on(day, state),
          one = p[0],
          where = `${name}, ${who}, ${day}`,
          at = one.indexOf(NUMBERS);
        assert.ok(at > 0, where + ': the numbers are not on page one');
        for (const c of figures.charges) has(one.slice(0, at), c, where);
        const numbers = one.slice(at);
        /* What they assume stands before the first of them. */
        const table = numbers.indexOf('Sentences at the same time One after another');
        assert.ok(table > 0, where + ': the columns have no names');
        for (const w of [A01, figures.score, 'No offense date is entered.', FLOOR, HOME])
          has(numbers.slice(0, table), w, where);
        for (const w of figures.table) has(numbers.slice(table), w, where);
        /* 42 Pa.C.S. § 9718(a)(2): 5 years where the victim of this aggravated assault is under 13. Nobody has said so, and nobody has said that it is not so. */
        has(numbers.slice(table), 'If the victim’s age counts 5 years 5 years plus 90 days', where);
        /* One prior and two priors are told apart, and 50 years is an example of a term, never the longest one. */
        has(numbers, 'the law requires a minimum of at least 10 years for charge 1. ' + A02, where);
        assert.doesNotMatch(numbers, /\b(?:62|75|70) years|50 years (?:5|6|7)\d years/, where);
        has(numbers, `the sentence for ${figures.dui} is at least 1 year and up to 7 years`, where);
        has(numbers, B06, where);
        assert.match(numbers, /Your lawyer still has to check: .*Each can change a number above\./, where);
        for (const w of ['Do this first', A07, B11, 'Before you sign anything']) has(one.slice(0, at), w, where);
        /* Nothing of the table is left for the next page. */
        assert.doesNotMatch(p.slice(1).join(' '), /The numbers in short/, where);
        assert.match(one, /1 of \d+$/, where);
      }
});
test('without an offer the sheet says so, and a sheet for the offer never does', async () => {
  has((await pages('client', report()))[0], 'As charged: charges 1, 2 and 3. No offer is shown.', 'as charged');
  const o = (await pages('client', offered()))[0];
  has(o, 'The offer: charges 1 and 3. A later page shows what the offer changes.', 'the offer');
  assert.doesNotMatch(o, /No offer is shown/);
});

/* ---- the reminders ---- */
test('page one is the same whatever was answered about citizenship, and never tells the answer', async () => {
  for (const state of [court, report]) {
    const [a, b, c] = await Promise.all(
      [undefined, true, false].map(async noncitizen => (await pages('client', state({ gun: true, noncitizen })))[0]),
    );
    const plain = t => t.replace(/\d+ of \d+$/, '');
    assert.equal(plain(b), plain(a), 'reported against not asked');
    assert.equal(plain(c), plain(a), 'a citizen against not asked');
    has(a, A07, 'page one');
    assert.doesNotMatch(a, /not a U\.S\. citizen|not a citizen|You told us that you are/i);
  }
});
test('the reminder about immigration says the rest behind page one: detention, deportation, return, citizenship, a short or suspended sentence, and a call when officers come', async () => {
  for (const profile of [UNKNOWN, REPORTED, NONE]) {
    const t = (await pages('client', report(profile))).join(' ');
    for (const w of [
      'Ask about detention, deportation, return to the United States and citizenship.',
      'Even a short or suspended sentence or a program can matter.',
      'Tell your lawyer immediately if immigration officers contact you.',
    ])
      assert.equal(t.split(w).length, 2, w);
  }
});
test('a short page keeps the accepted words for work and guns once, and every task stands in full behind it', async () => {
  const p = await pages('client', report()),
    all = p.join(' ');
  has(p[0], A09, 'page one');
  has(p[0], A08, 'page one');
  assert.equal(all.split(A08).length, 2);
  assert.equal(all.split(A09).length, 2);
  /* The short words name each clock. */
  assert.match(p[0], /five days of the sheriff’s notice/);
  assert.match(p[0], /72 hours/);
  const W = await server.ssrLoadModule('/src/app/risks.js'),
    blocks = W.clientBlocks(M.caseView(report()).duties);
  assert.ok(blocks.length >= 4);
  for (const b of blocks)
    for (const s of [b.title, b.first, ...b.lines, ...b.more])
      assert.equal(all.split(flat(s)).length, 2, `said ${all.split(flat(s)).length - 1} times: ${s}`);
});
test('a step whose time is running is never shortened: its end stands on page one, however full the page is', async () => {
  const p = await pages('client', heavy()),
    one = p[0];
  assert.match(one, /Your license to carry/);
  assert.match(one, /10:00 a\.m\. on Thursday, March 4, 2027/);
  assert.match(one, /The protection order tells you to turn in your guns and any gun license within 24 hours/);
  assert.match(one, /Get it to the other side: by the end of Monday, March 8, 2027/);
  assert.match(one, /File it with the court: by the end of Wednesday, March 17, 2027/);
  has(one, A08, 'page one');
  has(one, 'Before you sign anything', 'page one');
});

/* ---- the questions ---- */
test('each question that nobody has answered stands once with a box, on page one or right behind it, and page one names the ones with a time limit', async () => {
  for (const state of [report(UNKNOWN), court(), caseOf([charge(THEFT)], { prs: '0' })]) {
    const p = await pages('client', state),
      two = p[0] + ' ' + p[1],
      all = p.join(' ');
    for (const w of [
      'You have a gun, ammunition or a license to carry.',
      'You have a custody case or a custody order.',
      'There is a protection order against you, or someone says that you broke one.',
      'You have bail conditions or another court order, or someone says that you broke one.',
      'You drive for work or have a commercial license.',
      'You have an earlier conviction or plea in any state, or you were in a program such as ARD.',
    ]) {
      has(two, w, 'the first two pages');
      assert.equal(all.split(w).length, 2, w);
    }
    assert.match(p[0], /Tell your lawyer today/);
    assert.match(p[0], /protection order/);
    assert.match(p[0], /bail conditions/);
    assert.match(p[0], /24 hours/);
  }
});

/* ---- page two alone, and no table in two pieces ---- */
test('numbers that find no room on page one stand whole on the next page, with what they assume, and page one says where they are', async () => {
  for (const [state, count, score, at, pointer] of [
    /* Eight steps in short words leave the first page to the steps alone. */
    [
      many(),
      7,
      'a prior record score of 3 for each charge',
      1,
      'The numbers are on the next page, together with what they assume.',
    ],
    /* Clocks that are running stand in full and still find room. */
    [
      heavy(),
      2,
      'a prior record score of 1 for each charge',
      1,
      'The numbers are on the next page, together with what they assume.',
    ],
    /* With the notices after an arrest they run over the page. Then the page says so at its top. */
    [
      heavy(
        { children: true, childRole: ['employee', 'school'], licensed: true, boards: ['nursing'] },
        { events: [{ id: 'e1', kind: 'arrest', at: '2027-03-03T09:00' }] },
      ),
      2,
      'a prior record score of 1 for each charge',
      1,
      'The numbers come after these steps, together with what they assume.',
    ],
  ]) {
    const p = await pages('client', state),
      n = p.findIndex(t => t.includes(NUMBERS));
    assert.equal(n, at);
    has(p[0], pointer, 'page one');
    assert.equal(p.join(' ').match(/The numbers (?:are on|come after)/g).length, 1);
    const t = p[n].slice(p[n].indexOf(NUMBERS));
    for (const w of [
      'Your sentence is still being checked. Do not decide whether to plead from these figures.',
      A01,
      score,
      'No offense date is entered.',
      HOME,
      'Sentences at the same time One after another',
      /* Both have an open fact that could bring a longer one. */
      'Ordinary longest sentence',
      'Could be longer if ',
      'Shortest sentence the law requires',
      'uideline range for the minimum',
      'ine',
      B06,
      'Each can change a number above.',
    ])
      has(t, w, 'the page of the numbers');
    /* The foot of a page repeats the name of its last part, so the table is counted by its own words. */
    for (const w of [A01, B06, 'The numbers in short Your sentence is still being checked.'])
      assert.equal(p.join(' ').split(w).length, 2, w);
    assert.doesNotMatch(p.join(' '), /in short, continued/);
    assert.equal(M.caseView(state).live.length, count);
  }
});
test('no figure of the short table ever stands on another page than its heading, in any of these cases on either print date', async () => {
  for (const day of DAYS)
    for (const profile of [UNKNOWN, REPORTED, NONE])
      for (const state of [
        report(profile),
        court(profile),
        offered(profile),
        caseOf([charge(THEFT)], { prs: '0', profile }),
        caseOf([charge(SIMPLE)], { prs: '0', profile }),
        caseOf([charge(DUI1)], { prs: '0', profile }),
        caseOf([charge(AGG), charge(DUI2)], { prs: null, profile }),
        caseOf([SUMMARY()], { prs: '0', profile }),
        caseOf([charge(AGG), SUMMARY()], { prs: '5', profile }),
      ]) {
        const p = await on(day, state);
        assert.doesNotMatch(p.join(' '), /in short, continued/);
        const page = p.find(t => t.includes(NUMBERS)),
          t = page.slice(page.indexOf(NUMBERS));
        for (const w of [A01, HOME, 'ongest sentence', 'Shortest sentence the law requires', B06]) has(t, w, day);
        assert.match(t, /[Ff]ine (?:Up to )?\$/);
      }
});

/* ---- what the figures assume ---- */
test('the assumptions follow the case: who confirmed the score, a count with its own score, the days that are missing, and the charge of each minimum', async () => {
  const numbers = async state => {
      const p = (await pages('client', state)).find(t => t.includes(NUMBERS));
      return p.slice(p.indexOf(NUMBERS));
    },
    two = (more, facts = [{}, {}], own = {}) =>
      caseOf([charge(AGG, facts[0]), charge(DUI2, facts[1], own)], { prs: '2', ...more });
  let t = await numbers(two({ prsBasis: 'record' }));
  has(t, 'The guideline range uses a prior record score of 2 for each charge.', 'a confirmed score');
  t = await numbers(two({}));
  has(t, 'The guideline range assumes a prior record score of 2 for each charge.', 'an assumed score');
  t = await numbers(two({}, [{}, {}], { own: '0' }));
  has(t, 'a prior record score of 2 for each charge, but 0 for charge 2.', 'a score of its own');
  t = await numbers(two({ prs: null }));
  has(t, 'No prior record score is entered, so no guideline range is shown.', 'no score');
  assert.doesNotMatch(t, /January 1, 2024/);
  /* A day that is entered is not called missing, and one that is missing is named by its charge. */
  t = await numbers(two({}, [{ offenseDate: '2026-08-12' }, {}]));
  has(t, 'No offense date is entered for charge 2.', 'one day missing');
  t = await numbers(two({ dates: { offense: '2026-08-12' } }));
  assert.doesNotMatch(t, /No offense date/);
  /* The minimum belongs to one charge, and with one charge there is nothing to tell apart. */
  has(t, FLOOR, 'a DUI minimum');
  t = await numbers(caseOf([charge(DUI2)], { prs: '0' }));
  assert.doesNotMatch(t, /applies to that charge/);
  has(t, HOME, 'one charge');
  /* A summary offense has no guideline range, so nothing about a score or an edition stands there. */
  t = await numbers(caseOf([SUMMARY()], { prs: '0' }));
  assert.doesNotMatch(t, /prior record score of|January 1, 2024/);
});
test('a required minimum names its charge, and one that a judge has to set for a murder is never hidden behind the number of another charge', async () => {
  const numbers = async (...ids) => {
    const p = (
      await pages(
        'client',
        caseOf(
          ids.map(id => charge(id)),
          { prs: '0' },
        ),
      )
    ).find(t => t.includes(NUMBERS));
    return p.slice(p.indexOf(NUMBERS));
  };
  /* § 3804(c)(2)(i) and (a)(2)(i): 90 days and 5 days. The restrictive probation beside them is another sentence. */
  let t = await numbers(DUI2, GENERAL2);
  has(t, 'The minimum of 90 days applies to charge 1. The minimum of 5 days applies to charge 2.', 'two minimums');
  has(t, 'Shortest sentence the law requires 90 days 95 days', 'two minimums');
  /* Commonwealth v. Lee: no automatic life without parole for second-degree murder, so the court sets that minimum. */
  t = await numbers(byCite('2502(b)', /./), DUI2);
  has(
    t,
    'Shortest sentence the law requires 90 days 90 days Not counted: charge 1 The judge must decide this for each person.',
    'a murder beside a DUI',
  );
  t = await numbers(byCite('2502(b)', /./));
  has(t, 'Shortest sentence the law requires The judge must decide this for each person.', 'the murder alone');
  assert.doesNotMatch(t, /Not counted/);
});
test('where the guidelines suggest probation, page one says how much', async () => {
  /* Simple assault, a second-degree misdemeanor, at score 0. */
  const p = (await pages('client', caseOf([charge(SIMPLE)], { prs: '0' })))[0];
  assert.match(p, /Probation in the guidelines 24 months/);
  assert.match(p, /a prior record score of 0\./);
});

/* ---- the charges in plain words ---- */
test('a charge is named with the number of the offense its line stands for, its grade in words, and its variant only where two would read alike', () => {
  const names = (...l) => clientCharges(M.caseView(caseOf(l, { prs: '0' })).views).map(x => x.text),
    of = id => names(charge(id))[0];
  assert.equal(of(DUI1), 'DUI, treated as a first offense (misdemeanor)');
  /* Nobody has answered here whether there was an earlier DUI case, so the number of a second offense is not confirmed. */
  assert.equal(of(DUI2), 'DUI, treated as a second offense, not confirmed yet (first-degree misdemeanor)');
  assert.equal(
    of(byCite('3929(a)(1)', /3rd\/subsq/)),
    'Retail theft, treated as a third or later offense (third-degree felony)',
  );
  /* A line for a first or a second offense says neither. */
  assert.equal(of(byCite('3929(a)(1)', /1st\/2nd off/)), 'Retail theft (first-degree misdemeanor)');
  assert.equal(names(SUMMARY())[0], 'Retail theft (summary offense)');
  /* Two counts with one name, one number and one grade say what sets them apart. With another grade they already differ. */
  assert.deepEqual(names(charge(DUI2), charge(DRUGS2)), [
    'DUI: highest rate of alcohol, treated as a second offense, not confirmed yet (first-degree misdemeanor)',
    'DUI: controlled substances and incapable of safe driving, treated as a second offense, not confirmed yet (first-degree misdemeanor)',
  ]);
  assert.deepEqual(names(charge(DUI2), charge(GENERAL2)), [
    'DUI, treated as a second offense, not confirmed yet (first-degree misdemeanor)',
    'DUI, treated as a second offense, not confirmed yet (misdemeanor)',
  ]);
  assert.match(of(byCite('2502(b)', /./)), /^Murder: 2nd degree$/);
  /* A charge entered by its grade only has no offense to name. */
  assert.equal(names(charge(0, {}, { spec: { ogs: '14' } }))[0], 'An offense with a gravity score of 14');
});
