/* The day of the offense: an order of days that cannot be right holds the figures of the charge, the client's summary waits until each charge has a day, and two acts start on a weekend.
   Every expected figure was worked out by hand. The charges and what they bring at a prior record score of 0:
     Robbery, § 3701(a)(1)(v): F-1, up to 20 years and $25,000, 18 Pa.C.S. §§ 1101(1), 1103(1). Gravity score 9, 3 to 6 months in row 9 of the matrix, 204 Pa. Code § 303a.14.
     Theft of a firearm, § 3921(a): F-2, up to 10 years and $25,000, §§ 1101(2), 1103(2). Gravity score 12, 9 to less than 12 months in row 12.
     Theft of $2,000 to $25,000, § 3921(a): F-3, up to 7 years and $15,000, §§ 1101(3), 1103(3). Gravity score 8. */
import { test, assert, server, M, done, flat, charge, caseOf, everywhere, pages, nowhere, row } from './review/kit.mjs';
import { reader } from '../tools/words.mjs';

const Law = await server.ssrLoadModule('/src/app/currency.js'),
  Output = await server.ssrLoadModule('/src/app/output.js'),
  Paper = await server.ssrLoadModule('/src/app/paper.js'),
  Plain = await server.ssrLoadModule('/src/app/plain.js'),
  Ended = await server.ssrLoadModule('/src/app/ended.js'),
  Changed = await server.ssrLoadModule('/src/app/changed.js'),
  Saved = await server.ssrLoadModule('/src/app/saved.js'),
  Settle = await server.ssrLoadModule('/src/app/settle.js'),
  Days = await server.ssrLoadModule('/src/app/screens/Days.jsx'),
  app = await reader(server);
test.after(done);

const ROBBERY = 420,
  THEFT = 425,
  THEFT_3 = 430,
  ANIMAL = 1010, // § 5548, hurting a police animal
  DUI = 2034, // § 3802(a)(1), second offense
  NOW = '2026-12-29T12:00',
  /* The clock stands on one day in every case, so “still to come” means the same on every day this test runs. */
  given = (charges, o = {}) => caseOf(charges, { prs: '0', prsBasis: 'known', now: NOW, ...o }),
  on = (id, day, more) => charge(id, day ? { offenseDate: day } : {}, more),
  event = (kind, at, o = {}) => ({ id: kind + at, kind, at, ...o }),
  /* An offense on the day after sentencing. */
  LATE = '2026-10-01',
  SENTENCED = '2026-09-30',
  FIRST = '2026-06-01',
  bad = (o = {}, more = {}) => given([on(ROBBERY, LATE)], { dates: { sentencing: SENTENCED }, ...o, ...more }),
  figure = (s, key, side) => {
    const r = row(M.caseView(s, side), key);
    return r ? flat(r.together) : undefined;
  },
  none = (s, i = 0, side) => M.caseView(s, side).views[i].row.none,
  held = (s, side) => M.caseView(s, side).views.map(v => !!v.row.none),
  /* A length of time or an amount that a page could print for the robbery. */
  OF_ROBBERY = /3 to 6 months|20 years|\$25,000/,
  /* All that the screens show and read aloud, and the previews. */
  screens = async s =>
    Object.fromEntries(
      Object.entries(await app.surfaces(s))
        .map(([k, x]) => [k, flat([...x.seen, ...x.said].join(' '))])
        /* The matrix is the printed table, whatever case is open. */
        .filter(([k]) => !/^Matrix/.test(k)),
    ),
  REST = 'No range or total that depends on this date is available until one of the days is corrected.',
  CHECK = 'Check the days on the court papers.';

/* ---- an order of days that cannot be right ---- */
test('after sentencing: no range, maximum, minimum, fine or total, on any screen, in any preview or on any page', async () => {
  const s = bad(),
    v = M.caseView(s),
    [x] = v.views,
    /* The same case with the right day has the figures, so the search below looks for the right ones. */
    right = await everywhere(given([on(ROBBERY, FIRST)], { dates: { sentencing: SENTENCED } }));
  for (const k of ['detail', 'totals', 'plea', 'short', 'full', 'client']) assert.match(right[k], OF_ROBBERY, k);
  assert.equal(x.row.none.stop, 'Offense date after sentencing');
  assert.equal(
    flat(x.row.none.text),
    `The day of the offense, October 1, 2026, is after sentencing on September 30, 2026. ${CHECK} ${REST}`,
  );
  assert.deepEqual([x.max, x.fine, x.min.text, x.range], ['Not shown', 'Not shown', 'Not shown', null]);
  assert.ok(!v.totals || v.totals.counted.length === 0);
  assert.deepEqual(v.consequences, []);
  /* The calculator still names the limit of the grade in its own list of sources, which no page prints. */
  const { detail, ...said } = await everywhere(s);
  nowhere(said, OF_ROBBERY, 'a figure of a held charge');
  nowhere(await screens(s), OF_ROBBERY, 'a figure of a held charge');
  /* A cell of the matrix is a range, so a held charge has no mark there, and no button that leads to one. */
  const marks = c =>
    app
      .screen('Matrix', c, { tab: 'matrix' })
      .said.map(flat)
      .filter(t => /^Charge 1,/.test(t));
  assert.equal(marks(given([on(ROBBERY, FIRST)], { dates: { sentencing: SENTENCED } })).length, 1);
  assert.deepEqual(marks(s), []);
  nowhere(
    { client: said.client },
    /September 30, 2026\. Check|No range or total/,
    'the client reads the words for the lawyer',
  );
  assert.ok(
    said.client.includes(
      'There are no numbers here, because the dates entered for this charge cannot all be right. Your lawyer has to check the date on the court papers.',
    ),
  );
  assert.ok(
    said.client.includes(
      'The dates entered for this charge cannot all be right. No figure is given for it, and it is not counted anywhere on this sheet. Your lawyer has to check the dates on the court papers.',
    ),
  );
});
test('after the plea hearing, the plea or verdict or the sentence: each of them holds, and the words name the day', () => {
  const at = (dates, events = []) => {
    const n = none(given([on(ROBBERY, FIRST)], { dates, events }));
    return n && [flat(n.stop), flat(n.text)];
  };
  const said = (what, day) => [
    `Offense date after ${what}`,
    `The day of the offense, June 1, 2026, is after ${what} on ${day}. ${CHECK} ${REST}`,
  ];
  assert.deepEqual(at({ hearing: '2026-05-01' }), said('the plea hearing', 'May 1, 2026'));
  assert.deepEqual(at({ sentencing: '2026-05-05' }), said('sentencing', 'May 5, 2026'));
  assert.deepEqual(at({}, [event('conviction', '2026-05-02')]), said('the plea or verdict', 'May 2, 2026'));
  assert.deepEqual(at({}, [event('sentence', '2026-05-05T09:30')]), said('sentencing', 'May 5, 2026'));
  /* Several days stand in one order, the arrest too. The short words name the last one. */
  assert.deepEqual(at({ hearing: '2026-05-01', sentencing: '2026-05-05' }, [event('arrest', '2026-03-01')]), [
    'Offense date after sentencing',
    `The day of the offense, June 1, 2026, is after the arrest on March 1, 2026; the plea hearing on May 1, 2026; and sentencing on May 5, 2026. ${CHECK} ${REST}`,
  ]);
  /* An offense on the day of sentencing comes after nothing. Nor does a charge without a day. */
  assert.equal(at({ sentencing: FIRST }), undefined);
  assert.ok(!none(given([on(ROBBERY)], { dates: { sentencing: '2026-05-05' } })));
  /* A day of sentencing that is not on the calendar counts as not entered, as before. */
  assert.ok(!none(given([on(ROBBERY, FIRST)], { dates: { sentencing: '2026-02-30' } })));
});
test('after an arrest alone: the figures stay and the warning stands beside them', () => {
  const s = given([on(ROBBERY, FIRST)], { events: [event('arrest', '2026-03-01')] }),
    [v] = M.caseView(s).views;
  assert.ok(!v.row.none);
  assert.equal(figure(s, 'maximum'), '20 years');
  assert.equal(figure(s, 'range'), '3 to 6 months');
  assert.equal(
    flat(v.passed.text),
    'The day of the offense, June 1, 2026, is after the arrest on March 1, 2026. Check both on the charging papers. The figures use the day as it was entered.',
  );
  /* A held charge says it once, in the words in place of its figures. */
  assert.equal(M.caseView(bad()).views[0].passed, null);
});
test('the day for the whole case holds every charge that has no day of its own, and either day brings the figures back', () => {
  const s = given([on(ROBBERY), on(THEFT, FIRST)], { dates: { offense: LATE, sentencing: SENTENCED } });
  assert.deepEqual(held(s), [true, false]);
  /* 3 to 6 months of the robbery and 9 to less than 12 months of the theft: the robbery has the longer maximum, the theft the higher range. */
  for (const dates of [
    { offense: FIRST, sentencing: SENTENCED },
    { offense: LATE, sentencing: '2026-11-30' },
    { offense: LATE, sentencing: '' },
  ]) {
    const back = { ...s, dates };
    assert.deepEqual(held(back), [false, false], JSON.stringify(dates));
    assert.equal(flat(M.caseView(back).views[0].range.words), '3 to 6 months');
    assert.equal(flat(M.caseView(back).views[0].max), '20 years');
  }
});
test('one held charge beside a good one: the good one keeps its figures, and every sentence names the held one', async () => {
  const s = given([on(ROBBERY, LATE), on(THEFT, FIRST)], { dates: { sentencing: SENTENCED } }),
    v = M.caseView(s),
    WAY =
      ' If sentencing on September 30, 2026 was for another charge, name that charge under “Dates and earlier convictions.”';
  assert.deepEqual(held(s), [true, false]);
  /* The theft alone. */
  assert.deepEqual(
    [...['maximum', 'range'].map(k => figure(s, k)), flat(v.views[1].fine)],
    ['10 years', '9 to less than 12 months', 'Up to $25,000'],
  );
  assert.equal(
    flat(v.notes.find(n => n.closed).text),
    `Charge 1 has an offense date that is after sentencing on September 30, 2026. ${CHECK} No range or total that depends on this date is available. The totals and the lists leave it out. No rule that looks at the other charges counts it.${WAY}`,
  );
  assert.ok(flat(v.views[0].row.none.text).endsWith(REST + WAY));
  assert.equal(Ended.notInTotals(v), 'Not in the totals: charge 1 (offense date after sentencing).');
  assert.ok(
    Paper.openFacts(s, v).list.includes('the day of the offense, because the entry is after sentencing (charge 1)'),
    Paper.openFacts(s, v).list.join(' | '),
  );
  assert.ok(
    Paper.caseLines(s, v).includes(
      'Charge 1 has an offense date that is after sentencing on September 30, 2026. Check the days on the court papers. Until one of them is corrected, no change in the law is compared for it.',
    ),
  );
  const { detail, ...said } = await everywhere(s);
  nowhere(said, /3 to 6 months|20 years/, 'a figure of the held charge');
  nowhere(await screens(s), /3 to 6 months|20 years/, 'a figure of the held charge');
  for (const k of ['short', 'full', 'client']) assert.match(said[k], /9 to less than 12 months/, k);
  assert.ok(
    said.client.includes(
      'Charge 1 is not counted on this sheet, because the dates entered for it cannot all be right.',
    ),
  );
  nowhere(
    { client: said.client },
    /Dates and earlier convictions|totals and the lists/,
    'the client reads the words for the lawyer',
  );
  /* Page one of the short report has the charge, its reason, and no figure of it. */
  const [first] = await pages('short', s);
  assert.match(first, /Offense date after sentencing – – –/);
  assert.match(first, /These numbers cover charge 2 only\. Charge 1 needs a separate review\./);
});
test('one held charge among four: the table of figures keeps its place on page one of both reports', async () => {
  /* Arrest, plea hearing and sentencing are entered, so the page is as full as it gets. Retail theft of more than $1,000 is F-3, gravity score 7: 24 months of probation and no range. */
  const s = given([on(ROBBERY, LATE), on(THEFT_3, FIRST), on(THEFT, FIRST), on(595, FIRST)], {
    prsBasis: 'record',
    dates: { hearing: '2026-09-15', sentencing: '2026-09-20' },
    events: [event('arrest', '2026-09-01')],
  });
  for (const kind of ['short', 'full']) {
    const [first] = await pages(kind, s);
    assert.match(first, /Charge Guideline range for the minimum Mandatory minimum Maximum Fine/, kind);
    assert.doesNotMatch(first, /The figures are on page 2/, kind);
    assert.match(first, /Not in the totals: offense date after sentencing\. Offense date after sentencing – – –/, kind);
    assert.match(first, /These numbers cover charges 2, 3 and 4 only\./, kind);
    /* 7, 10 and 7 years: 10 at the same time and 24 one after the other. The robbery would make it 20 and 44. */
    assert.match(first, /10 years/, kind);
    assert.match(first, /24 years/, kind);
    assert.doesNotMatch(first, /20 years|44 years|3 to 6 months/, kind);
  }
});
test('two charges after different days: one sentence for each day, and one for two charges with the same day', () => {
  const two = given([on(ROBBERY, LATE), on(THEFT, LATE)], { dates: { sentencing: SENTENCED } }),
    [n] = M.caseView(two).notes.filter(x => x.closed);
  assert.ok(
    flat(n.text).startsWith(
      `Charges 1 and 2 have offense dates that are after sentencing on September 30, 2026. ${CHECK} No range or total that depends on this date is available. If sentencing`,
    ),
    n.text,
  );
  assert.equal(
    flat(Plain.tell(n.text)),
    'Charges 1 and 2 have no figures on this sheet, because the dates entered for them cannot all be right.',
  );
  /* The plea came on September 1. The theft of September 15 lies after the plea alone, the robbery after both. */
  const apart = given([on(ROBBERY, LATE), on(THEFT, '2026-09-15'), on(THEFT_3, FIRST)], {
    dates: { sentencing: SENTENCED, hearing: '2026-09-01' },
  });
  assert.deepEqual(held(apart), [true, true, false]);
  assert.deepEqual(
    M.caseView(apart)
      .notes.filter(x => x.closed)
      .map(x => flat(x.text).split('. ')[0]),
    [
      'Charge 1 has an offense date that is after the plea hearing on September 1, 2026 and sentencing on September 30, 2026',
      'Charge 2 has an offense date that is after the plea hearing on September 1, 2026',
    ],
  );
  /* Every sentence for the lawyer has one for the client. */
  for (const s of [
    two,
    apart,
    given([on(ROBBERY, LATE), on(THEFT, FIRST)], { dates: { sentencing: SENTENCED } }),
    bad(),
  ])
    for (const x of M.caseView(s).notes.filter(k => k.closed)) {
      assert.ok(Plain.known(x.text), x.text);
      assert.match(Plain.tell(x.text), /cannot all be right\.$/);
    }
});
test('a plea or a sentence with charges of its own holds those and not their twin with the same line and the same answers', () => {
  const twins = o => given([on(ROBBERY, LATE), on(ROBBERY, LATE)], o),
    one = twins({ events: [event('sentence', SENTENCED, { counts: ['c1'] })] });
  /* Read in both orders, because a result is kept once it is worked out. */
  for (const s of [one, twins({ events: [event('sentence', SENTENCED, { counts: ['c2'] })] })]) {
    const [i, j] = s === one ? [0, 1] : [1, 0],
      v = M.caseView(s);
    assert.equal(v.views[i].row.none.stop, 'Offense date after sentencing');
    assert.ok(!v.views[j].row.none);
    assert.equal(flat(v.views[j].max), '20 years');
    /* The words offer no way out: somebody has said which charge the day was for. */
    assert.ok(!/was for another charge/.test(v.views[i].row.none.text));
  }
  /* The charge has one number as filed and in the offer, so the offer is held with it. */
  const offer = {
    ...one,
    offer: [
      { ...on(ROBBERY, LATE), uid: 'o1' },
      { ...on(ROBBERY, LATE), uid: 'o2' },
    ],
  };
  assert.deepEqual(held(offer, 'offer'), [true, false]);
});
test('the way out: the day of sentencing for the whole case stops holding a charge once the sentence names another one', () => {
  const s = given([on(THEFT, FIRST), on(ROBBERY, LATE)], { dates: { sentencing: SENTENCED, hearing: '2026-09-01' } }),
    rows = Law.resultDays(s);
  assert.deepEqual(held(s), [false, true]);
  assert.deepEqual(
    rows.map(x => [x.kind, x.what, x.day, x.marked]),
    [
      ['conviction', 'the plea hearing', '2026-09-01', []],
      ['sentence', 'sentencing', SENTENCED, []],
    ],
  );
  /* One of the two days still holds it. */
  let events = Days.nameCharges([], rows[1], ['c1']);
  assert.deepEqual(held({ ...s, events }), [false, true]);
  assert.equal(none({ ...s, events }, 1).stop, 'Offense date after the plea hearing');
  events = Days.nameCharges(events, rows[0], ['c1']);
  assert.deepEqual(
    events.map(({ kind, at, counts }) => ({ kind, at, counts })),
    [
      { kind: 'sentence', at: SENTENCED, counts: ['c1'] },
      { kind: 'conviction', at: '2026-09-01', counts: ['c1'] },
    ],
  );
  const out = { ...s, events };
  assert.deepEqual(held(out), [false, false]);
  /* 20 years for the robbery and 10 for the theft. */
  assert.equal(flat(M.caseView(out).views[1].max), '20 years');
  /* The form still asks, with the answer in it, and a charge that is taken off again leaves the case as it was. */
  assert.deepEqual(
    Law.resultDays(out).map(x => x.marked),
    [[1], [1]],
  );
  assert.deepEqual(Days.nameCharges([event('sentence', SENTENCED, { id: 'new', counts: ['c1'] })], rows[1], []), []);
  /* A sentence that was in the case before stays, with its day. */
  const old = event('sentence', SENTENCED, { given: { 'school-notice': SENTENCED } });
  assert.equal(Days.nameCharges([structuredClone(old)], rows[1], [], [old]).length, 1);
  /* With one charge there is nobody else the day could be for, and nothing to ask where no offense comes after it. */
  assert.deepEqual(Law.resultDays(bad()), []);
  assert.deepEqual(
    Law.resultDays(given([on(ROBBERY, FIRST), on(THEFT, FIRST)], { dates: { sentencing: SENTENCED } })),
    [],
  );
  const form = flat(app.screen('HistorySheet', s, {}, { onClose() {} }).seen.join(' '));
  assert.match(form, /Which charges was the plea hearing on September 1, 2026 for\?/);
  assert.match(form, /Which charges was sentencing on September 30, 2026 for\? Charge 1/);
});
test('a sentence or a plea that names the charge holds it by itself, whatever comes later', () => {
  const NAMED = '2026-01-10',
    LATER = '2026-09-10',
    c = [on(ROBBERY, FIRST), on(THEFT, '2025-05-05')],
    at = (charges, events, dates = {}) => held(given(charges, { events, dates })),
    whole = { sentencing: '2027-01-20' };
  /* The robbery of June 1, 2026 cannot come after the sentence of January 10, 2026 for that very charge. */
  for (const [events, dates] of [
    [[event('sentence', NAMED, { counts: ['c1'] })], {}],
    [[event('sentence', NAMED, { counts: ['c1'] })], whole],
    [[event('sentence', NAMED, { counts: ['c1'] }), event('sentence', LATER, { counts: ['c1', 'c2'] })], {}],
    [[event('conviction', NAMED, { counts: ['c1'] }), event('conviction', LATER)], {}],
  ]) {
    assert.deepEqual(at(c, events, dates), [true, false], JSON.stringify([events, dates]));
    assert.deepEqual(at([c[0]], events, dates), [true], 'alone in the case');
    /* The words name that day and not the later one. */
    const text = flat(none(given(c, { events, dates })).text);
    assert.match(
      text,
      /^The day of the offense, June 1, 2026, is after (?:sentencing|the plea or verdict) on January 10, 2026\./,
    );
    assert.ok(!/2027|September/.test(text), text);
  }
  /* A sentence that names the other charge says nothing about this one. */
  assert.deepEqual(at(c, [event('sentence', NAMED, { counts: ['c2'] })], whole), [false, false]);
  /* Of two days that name nobody the last one counts, because the offense can belong to it. An arrest never holds. */
  assert.deepEqual(at(c, [event('sentence', NAMED), event('sentence', LATER)]), [false, false]);
  assert.deepEqual(at(c, [event('arrest', NAMED), event('arrest', LATER)]), [false, false]);
});
test('a DUI whose day cannot be right is no other offense for another DUI line', async () => {
  /* Line 2034 is a second offense at the highest rate: 90 days, up to 5 years, 3 to 6 months at score 9, 75 Pa.C.S. §§ 3803(b)(4), 3804(c)(2). Without an earlier matter only another DUI of the case can make it one. Line 2038 is a third offense: at least 1 year, § 3804(c)(3). */
  const FIRST_DUI = 1927,
    SECOND_DUI = 1930,
    THIRD = 2038,
    OF_SECOND = /3 to 6 months|90 days, or restrictive|requires 90 days|(?:allows|Max|up to) 5 years|\$10,000/,
    one = {
      dui: 'some',
      list: [{ id: 'd1', kind: 'dui', what: 'dui', state: 'pa', offense: '2021-01-10', convicted: '2021-03-10' }].map(
        x => ({ ...x, sentenced: '2021-03-10', seen: 'yes', lowest: 'no', commercial: 'no' }),
      ),
    },
    of = (first, second, day, history = { dui: 'none' }) =>
      given([on(first), on(second, day)], { history, dates: { offense: '2026-08-12', sentencing: '2026-12-01' } });
  for (const day of ['2026-12-05', '2027-02-05', '2026-02-31'])
    for (const s of [of(DUI, FIRST_DUI, day), of(THIRD, SECOND_DUI, day, one)]) {
      assert.deepEqual(held(s), [true, true], day);
      assert.match(flat(none(s).text), /^Stop\. This line is for a (?:second|third) offense\./);
      assert.deepEqual(none(s).why, none({ ...s, charges: [s.charges[0]] }).why, 'the same words as alone in the case');
    }
  /* The charge page and the appendix of the full report print what each reading would bring, under its name. */
  const { totals, plea, short, client } = await everywhere(of(DUI, FIRST_DUI, '2026-12-05'));
  nowhere({ totals, plea, short, client }, OF_SECOND, 'a figure of the second offense');
  /* With a good day it can be the earlier offense, and so can a drive from before the guidelines of this app. */
  assert.deepEqual(held(of(DUI, FIRST_DUI, '2026-08-01')), [false, false]);
  assert.equal(flat(M.caseView(of(DUI, FIRST_DUI, '2026-08-01')).views[0].max), '5 years');
  assert.deepEqual(held(of(DUI, FIRST_DUI, '2023-10-05')), [false, true]);
});
test('the bar that says what an answer changed prints no figure of a charge that it holds back', () => {
  const at = (day, id = ROBBERY, o = {}) =>
      Changed.answerOf(M.caseView(given([on(id, day)], { dates: { sentencing: SENTENCED }, ...o })).views[0]),
    HELD = what => [`No figure of this charge is shown until ${what}`];
  for (const day of [LATE, '2027-05-05', '2026-02-30'])
    assert.deepEqual(Changed.moved(at(FIRST), at(day)), HELD('its days are right'), day);
  /* A line that does not fit the entered history is held for another reason. */
  const FIRST_DUI = 1927,
    none = at(FIRST, FIRST_DUI, { history: { dui: 'none' } }),
    one = at(FIRST, FIRST_DUI, {
      history: {
        dui: 'some',
        list: [
          {
            id: 'd1',
            kind: 'dui',
            what: 'dui',
            state: 'pa',
            convicted: '2021-03-10',
            sentenced: '2021-03-10',
            seen: 'yes',
          },
        ],
      },
    });
  assert.deepEqual(Changed.moved(none, one), HELD('its line and the entries fit each other'));
  /* With the day corrected the bar has the figures again, and the day alone moves none. */
  assert.ok(Changed.moved(at(LATE), at(FIRST)).some(t => /20 years/.test(t)));
  assert.deepEqual(Changed.moved(at(FIRST), at('2026-06-02')), ['No figure changed']);
});
test('the field for the day says that no figure is shown', () => {
  const s = bad();
  assert.deepEqual(
    [Law.dayCheck(LATE, s, 'c1'), Law.dayCheck(LATE, { ...s, charges: [on(ROBBERY)] })].map(x => flat(x.text)),
    Array(2).fill(
      `This day is after sentencing on September 30, 2026. ${CHECK} No figure is shown until one of them is corrected.`,
    ),
  );
  assert.equal(Law.dayCheck(SENTENCED, s, 'c1'), null);
});
test('comparison: a held charge on one side and no figure is set against the other', async () => {
  const s = bad({ offer: [{ ...on(THEFT_3, FIRST), uid: 'o1' }] }),
    x = M.compareView(s),
    all = await screens(s);
  assert.equal(
    flat(x.empty),
    'As charged, charge 1 is not calculated, because its offense date is after sentencing. The figures would leave that out, so the two sides are not compared.',
  );
  assert.deepEqual(x.figures, []);
  /* 7 years and $15,000 belong to the offer. The comparison prints neither. */
  nowhere({ Comparison: all.Comparison }, /7 years|\$15,000|20 years|\$25,000/, 'a figure in the comparison');
  const client = (await pages('client', s)).join(' ');
  assert.ok(
    client.includes(
      'This sheet does not compare the offer with the charges as filed, because the dates entered for a charge cannot all be right.',
    ),
  );
});
test('urgent tasks do not wait for the figures of a held charge', () => {
  /* Work with children asks for a notice within 72 hours of an arrest for a first-degree felony, 24 P.S. § 1-111(j). It goes by the charge as filed. */
  const with_ = o =>
      M.caseView(
        bad({ profile: { children: 'yes', childRole: 'school' }, events: [event('arrest', '2026-12-28T09:00')], ...o }),
      )
        .duties.map(d => d.rule)
        .sort(),
    right = with_({ dates: {} }),
    late = with_({});
  assert.ok(right.length > 0);
  assert.deepEqual(late, right);
});

/* ---- no day is entered, and the plea or the sentence leaves none ---- */
/* The guidelines in this app are for offenses from January 1, 2024 on, 204 Pa. Code § 303a.2(a)(3). Act 58 of 2025 brought its lines on December 22, 2025 and Act 36 of 2026 on July 20, 2026. A plea on November 15, 2023 was for an offense before each of these days. */
const EARLY = '2023-11-15',
  NOTHING = 'This app shows no score, range, maximum or consequences for this charge.',
  ENTER = 'Check the days on the court papers, and enter the day of the offense.',
  noneFits = (what, from) =>
    `No day is entered for this offense. It cannot come after ${what}, and the figures here are for offenses from ${from} on. ${NOTHING} ${ENTER}`,
  PLEA = 'the plea or verdict on November 15, 2023',
  WAY_OUT = `If ${PLEA} was for another charge, name that charge under “Dates and earlier convictions.”`,
  pleaded = (charges, o = {}, more = {}) => given(charges, { events: [event('conviction', EARLY, more)], ...o }),
  /* One program that was completed, for the lines of a DUI after diversion. */
  PROGRAM = {
    history: {
      dui: 'some',
      list: [
        {
          id: 'm1',
          kind: 'dui',
          what: 'completed',
          state: 'pa',
          accepted: '2024-02-01',
          completed: '2025-02-01',
          seen: 'yes',
        },
      ],
    },
  };
test('without a day, a plea or a sentence before the first day of the figures leaves none: no figure, and the reason names both', () => {
  for (const [what, id, o, words] of [
    ['plea', ROBBERY, { events: [event('conviction', EARLY)] }, [PLEA, 'January 1, 2024']],
    ['sentence', ROBBERY, { dates: { sentencing: '2023-06-01' } }, ['sentencing on June 1, 2023', 'January 1, 2024']],
    ['hearing', ROBBERY, { dates: { hearing: '2023-06-01' } }, ['the plea hearing on June 1, 2023', 'January 1, 2024']],
    /* The earlier of the two ends the days. */
    [
      'both',
      ROBBERY,
      { events: [event('conviction', EARLY)], dates: { sentencing: '2024-02-01' } },
      [PLEA, 'January 1, 2024'],
    ],
    /* A line that began later than the plea has its own first day. */
    [
      'the act of 2025',
      2722,
      { ...PROGRAM, events: [event('conviction', '2025-06-01')] },
      ['the plea or verdict on June 1, 2025', 'December 22, 2025'],
    ],
    [
      'the act of 2026',
      2728,
      { ...PROGRAM, events: [event('conviction', '2026-06-01')] },
      ['the plea or verdict on June 1, 2026', 'July 20, 2026'],
    ],
  ]) {
    const [v] = M.caseView(given([on(id)], o)).views;
    assert.ok(v.row.none, what);
    assert.deepEqual([flat(v.row.none.stop), flat(v.row.none.text)], ['Offense date not entered', noneFits(...words)]);
    assert.deepEqual(
      [v.max, v.fine, v.min.text, v.range, M.assumes(v)],
      ['Not shown', 'Not shown', 'Not shown', null, ''],
    );
  }
  /* The last day before the guidelines leaves none. Their first day leaves one, and so does every later one. */
  const sentenced = day => !!none(given([on(ROBBERY)], { dates: { sentencing: day } }));
  assert.deepEqual(['2023-12-31', '2024-01-01', '2024-01-02', '2027-03-01'].map(sentenced), [
    true,
    false,
    false,
    false,
  ]);
  /* An arrest alone holds nothing, because it can have been for another offense. */
  assert.ok(!none(given([on(ROBBERY)], { events: [event('arrest', EARLY)] })));
});
test('a charge that no day fits has no figure on any page, and the client summary waits for its day', async () => {
  const s = pleaded([on(ROBBERY)]),
    { detail, ...said } = await everywhere(s),
    all = await screens(s);
  nowhere(said, OF_ROBBERY, 'a figure of a charge that no day fits');
  nowhere(all, OF_ROBBERY, 'a figure of a charge that no day fits');
  const SAY = `It cannot come after ${PLEA}, and the figures here are for offenses from January 1, 2024 on.`;
  for (const k of ['short', 'full']) assert.ok(said[k].includes(SAY), k);
  for (const k of ['Case', 'Court view', 'Charge detail 1']) assert.ok(all[k].includes(SAY), k);
  assert.equal(
    waits(s),
    'The client summary waits for the date of the offense. No date is entered. Enter it, then open the summary again.',
  );
});
test('several charges: the plea can have been for another one, so the way out stands beside the reason', () => {
  const both = more => pleaded([on(ROBBERY), on(THEFT, FIRST)], {}, more);
  /* The dated charge comes after the plea as well, and each of the two has its own reason. */
  const open_ = M.caseView(both()).views.map(v => flat(v.row.none.text));
  assert.equal(open_[0], `${noneFits(PLEA, 'January 1, 2024')} ${WAY_OUT}`);
  assert.match(open_[1], /^The day of the offense, June 1, 2026, is after the plea or verdict on November 15, 2023\./);
  /* Named for the theft, the plea holds the theft alone. The robbery at 0 is 3 to 6 months and 20 years. */
  const other = both({ counts: ['c2'] });
  assert.deepEqual(held(other), [false, true]);
  assert.deepEqual([figure(other, 'range'), figure(other, 'maximum')], ['3 to 6 months', '20 years']);
  /* Named for the robbery, nothing is open and there is no way out. The theft at 0 is 9 to less than 12 months and 10 years. */
  const own = both({ counts: ['c1'] });
  assert.equal(flat(none(own).text), noneFits(PLEA, 'January 1, 2024'));
  assert.deepEqual(held(own), [true, false]);
  assert.deepEqual([figure(own, 'range'), figure(own, 'maximum')], ['9 to less than 12 months', '10 years']);
  assert.deepEqual(
    M.caseView(own)
      .notes.filter(n => n.closed)
      .map(n => flat(n.text)),
    [
      `Charge 1 has no offense date. It cannot come after ${PLEA}, and the figures here are for offenses from January 1, 2024 on. The totals and the lists leave it out. No rule that looks at the other charges counts it.`,
    ],
  );
  assert.equal(
    flat(Ended.scopeLine(M.caseView(own))),
    'These numbers cover charge 2 only. Charge 1 needs a separate review. We cannot give a total for both charges.',
  );
  assert.equal(
    flat(Ended.notInTotals(M.caseView(own))),
    'Not in the totals: charge 1 (no offense date fits its figures).',
  );
});
test('the form asks which charges the plea was for where it holds a charge without a day, before and after the answer', () => {
  const two = (more = {}) => pleaded([on(ROBBERY), on(THEFT_3)], {}, more),
    asked = s => Law.resultDays(s, M.daysThatHold(s)).map(x => [x.kind, x.day, x.marked, x.dated]);
  assert.deepEqual(asked(two()), [['conviction', EARLY, [], false]]);
  assert.deepEqual(asked(two({ counts: ['c2'] })), [['conviction', EARLY, [2], false]]);
  const form = s =>
    flat(app.screen('Case', s, { tab: 'case', held: { case: 'history', changes: false } }, {}, true).seen.join(' '));
  assert.match(
    form(two()),
    /Which charges was the plea or verdict on November 15, 2023 for\? .*A charge without an offense date has no figure if that day was for it\. Until a charge is marked, the day counts for every charge\./,
  );
  /* One charge, or a plea that leaves days enough: nothing to ask. */
  assert.deepEqual(asked(pleaded([on(ROBBERY)])), []);
  assert.deepEqual(asked(given([on(ROBBERY), on(THEFT_3)], { events: [event('conviction', FIRST)] })), []);
});
test('beside such a charge: the bar, the comparison and the urgent tasks', () => {
  const s = pleaded([on(ROBBERY)]),
    bar = x => Changed.answerOf(M.caseView(x).views[0]);
  assert.deepEqual(Changed.moved(bar(given([on(ROBBERY)])), bar(s)), [
    'No figure of this charge is shown until its days are right',
  ]);
  const x = M.compareView(pleaded([on(ROBBERY)], { offer: [{ ...on(THEFT_3), uid: 'o1' }] }, { counts: ['c1'] }));
  assert.deepEqual(x.figures, []);
  assert.match(
    flat(x.empty),
    /because no offense date is entered for .*, and the plea or the sentence came before the days that the figures are for\./,
  );
  /* The notice that an arrest starts does not wait for the figures, 24 P.S. § 1-111(j). */
  const duties = events =>
    M.caseView(given([on(ROBBERY)], { profile: { children: 'yes', childRole: 'school' }, events }))
      .duties.map(d => d.rule)
      .sort();
  const arrest = event('arrest', '2026-12-28T09:00');
  assert.ok(duties([arrest]).length > 0);
  /* A conviction asks for a notice of its own, on whatever day it came. */
  assert.deepEqual(duties([arrest, event('conviction', EARLY)]), duties([arrest, event('conviction', '2026-12-01')]));
});

/* ---- the client's summary waits ---- */
const waits = (s, side = s.side) => {
  const x = Output.clientWaits({ ...s, side });
  return x && flat(x.text);
};
test('the client summary waits until each charge that it prints has a day', () => {
  const SAY = 'The client summary waits for the date of the offense. No date is entered',
    THEN = ', then open the summary again.';
  assert.equal(waits(given([on(ROBBERY)])), `${SAY}. Enter it${THEN}`);
  assert.equal(waits(given([on(ROBBERY, FIRST), on(THEFT)])), `${SAY} for charge 2. Enter it${THEN}`);
  assert.equal(
    waits(given([on(ROBBERY), on(THEFT, FIRST), on(THEFT_3)])),
    `${SAY} for charges 1 and 3. Enter the dates${THEN}`,
  );
  /* A day for the whole case, or one for each charge. */
  assert.equal(waits(given([on(ROBBERY), on(THEFT)], { dates: { offense: FIRST } })), null);
  assert.equal(waits(given([on(ROBBERY, FIRST), on(THEFT, FIRST)])), null);
  /* A charge that was withdrawn has no figure on the sheet. */
  assert.equal(waits(given([on(ROBBERY, FIRST), on(THEFT, '', { outcome: 'withdrawn' })])), null);
  /* The sheet for either side sets the two beside each other. */
  const offer = (o, filed = on(ROBBERY, FIRST)) => given([filed], { offer: [{ ...o, uid: 'o1' }] });
  for (const side of ['charged', 'offer']) {
    /* Changed by hand on December 30, 2026: the charge as filed has its day here, so “No date is entered” alone was not true. The words name the side that lacks it. */
    assert.equal(waits(offer(on(THEFT_3)), side), `${SAY} for charge 1 in the offer. Enter it${THEN}`, side);
    assert.equal(
      waits(offer(on(THEFT_3, FIRST), on(ROBBERY)), side),
      `${SAY} for charge 1 as filed. Enter it${THEN}`,
      side,
    );
    assert.equal(waits(offer(on(THEFT_3), on(ROBBERY)), side), `${SAY}. Enter it${THEN}`, side);
    assert.equal(waits(offer(on(THEFT_3, FIRST)), side), null, side);
  }
  /* An entry that cannot be right is an entry. The sheet is made and says that the charge has no figure. */
  assert.equal(waits(bad()), null);
  assert.equal(waits(given([on(ROBBERY, '2026-02-30')])), null);
});
test('the client summary: the row on Case says that it waits, and neither the preview nor the file is made', () => {
  const at = s => flat(app.screen('Case', s, { tab: 'case' }).seen.join(' ')),
    sheet = (s, kind) =>
      flat(app.screen('Case', s, { tab: 'case', held: { case: { report: kind } } }, {}, true).seen.join(' '));
  assert.match(at(given([on(ROBBERY)])), /Client summary Waits for the date of the offense/);
  assert.match(at(given([on(ROBBERY, FIRST)])), /Client summary PDF in plain language/);
  const shut = sheet(given([on(ROBBERY)]), 'client');
  assert.match(
    shut,
    /The client summary waits for the date of the offense\. No date is entered\. Enter it, then open the summary again\./,
  );
  assert.match(shut, /Enter the date/);
  assert.ok(!/Check the PDF first|Save test PDF|Share test PDF/.test(shut), shut);
  /* The lawyer's reports do not wait, and neither does the summary of a case with a day. */
  for (const [s, kind] of [
    [given([on(ROBBERY)]), 'short'],
    [given([on(ROBBERY)]), 'full'],
    [given([on(ROBBERY, FIRST)]), 'client'],
  ])
    assert.match(sheet(s, kind), /Check the PDF first/, kind);
});

test('a merged charge whose day cannot be right: no page says that its other effects stay', async () => {
  const merged = (day, more = []) =>
      given([on(THEFT, '2025-05-05'), on(ROBBERY, day, { outcome: 'merged' }), ...more], {
        dates: { sentencing: SENTENCED },
      }),
    said = s => {
      const v = M.caseView(s);
      return [Ended.endedLines(v).map(x => flat(x.text)), Ended.endedForClient(v).map(flat)];
    },
    CLIENT_OUT =
      'Charge 2 is marked as part of another charge for the sentence. This sheet leaves it out until your lawyer has checked its date.',
    STAYS = /other (?:consequences|effects) stay/;
  let [lawyer, client] = said(merged(LATE));
  assert.equal(lawyer.length, 1);
  assert.match(lawyer[0], /It adds no sentence\. Its other consequences are not listed until its day is corrected\.$/);
  assert.deepEqual(client, [CLIENT_OUT]);
  const sheet = await pages('client', merged(LATE));
  assert.ok(sheet[0].includes(CLIENT_OUT), sheet[0]);
  nowhere(
    { client: sheet.join(' '), short: (await pages('short', merged(LATE))).join(' ') },
    STAYS,
    'the sentence on its effects',
  );
  /* A good day: its consequences are listed, and the sheet says so. */
  [lawyer, client] = said(merged(FIRST));
  assert.match(lawyer[0], /It adds no sentence\. Its other consequences stay\.$/);
  assert.deepEqual(client, [
    'Charge 2 is part of another charge for the sentence. It adds no time, but its other effects stay.',
  ]);
  /* One of each. */
  [lawyer, client] = said(merged(LATE, [on(THEFT_3, FIRST, { outcome: 'merged' })]));
  assert.equal(lawyer.filter(t => STAYS.test(t)).length, 1);
  assert.match(
    lawyer.find(t => STAYS.test(t)),
    /charge 3/,
  );
  assert.deepEqual(client, [
    'Charge 3 is part of another charge for the sentence. It adds no time, but its other effects stay.',
    CLIENT_OUT,
  ]);
  /* An offense from before the guidelines of this app is no mistake, and nothing is listed for it either. */
  [lawyer] = said(merged('2023-06-01'));
  assert.match(lawyer[0], /Its other consequences are not listed, because of the day of the offense\.$/);
});

/* ---- a case that an earlier version saved ---- */
const BLANK = () => ({ ...caseOf([]), charges: [], events: [], id: 'blank', dates: {} }),
  /* The case as an earlier version would have stored it, with the figures it showed: 20 years and 3 to 6 months. The figures are put in by hand, because this version works none out for such a day. */
  kept = (s, fix = x => x) => {
    const stored = Saved.pack(
      JSON.parse(JSON.stringify({ ...BLANK(), id: 'k1', updated: Date.parse('2026-12-20T12:00:00Z'), ...s })),
    );
    stored.law = { app: '0.4.0', engine: 'earlier', rules: 'earlier', checked: '2026-12-01' };
    stored.shown = fix(
      Saved.shownBy(
        given(
          s.charges.map(c => ({ ...c, facts: { ...c.facts, offenseDate: FIRST } })),
          {
            ...s,
            dates: {},
            events: [],
            charges: undefined,
          },
        ),
      ),
    );
    return stored;
  },
  open = stored => Saved.opened(JSON.parse(JSON.stringify(stored)), BLANK),
  seen = (c, waiting) => flat(app.screen('Waiting', c, { waiting }, {}).seen.join(' ')),
  STAY = 'The earlier figures stay with the case. They are not shown while the date cannot be right.';
test('kept case: the notice comes, and no earlier figure or total of the held charge is printed', () => {
  for (const [name, s, why] of [
    ['order', bad(), 'October 1, 2026, is after sentencing on September 30, 2026.'],
    ['still to come', given([on(ROBBERY, '2030-01-01')]), 'has an offense date that is still to come.'],
    ['no day', given([on(ROBBERY, '2026-02-30')]), 'has an invalid offense date.'],
  ]) {
    const stored = kept(s);
    assert.match(JSON.stringify(stored.shown), /20 years/, 'the stored case has the figure');
    const c = open(stored);
    assert.ok(c.before, name);
    const t = seen(c, 'review');
    assert.ok(t.includes(why), `${name}: ${t}`);
    assert.ok(t.includes(STAY), `${name}: ${t}`);
    assert.ok(
      t.includes(
        'The earlier totals count charge 1. They stay with the case and are not shown while the date cannot be right.',
      ),
      `${name}: ${t}`,
    );
    nowhere({ review: t }, OF_ROBBERY, name);
    Saved.accept(c);
    const later = seen(c, 'earlier');
    nowhere({ earlier: later }, OF_ROBBERY, name);
    assert.ok(later.includes(STAY), `${name}: ${later}`);
    /* The figures are still in the case. */
    assert.match(JSON.stringify(c.earlier), /20 years/);
    /* Corrected since. The old figures rest on the wrong day all the same. */
    c.charges = structuredClone(c.charges);
    c.charges[0].facts.offenseDate = FIRST;
    const right = seen(c, 'earlier');
    nowhere({ earlier: right }, OF_ROBBERY, name);
    assert.match(
      right,
      /that these results rest on cannot (?:all )?be right\. The earlier figures stay with the case\. They are not shown\./,
    );
  }
});
test('kept case: a good charge beside the held one keeps its earlier figures', () => {
  const s = given([on(ROBBERY, LATE), on(THEFT, FIRST)], { dates: { sentencing: SENTENCED } }),
    c = open(kept(s));
  Saved.accept(c);
  const t = seen(c, 'earlier');
  /* The theft: 10 years, 9 to less than 12 months. */
  assert.match(t, /10 years/);
  assert.match(t, /9 to less than 12 months/);
  nowhere({ earlier: t }, /20 years|3 to 6 months/, 'a figure of the held charge');
});
test('kept case: earlier figures of a charge without a day say what they assume', () => {
  const ASSUMES = /Assumes an offense on or after January 1, 2024\./,
    /* An earlier version had another maximum, so the case opens with the notice. */
    other = x => JSON.parse(JSON.stringify(x).replaceAll('20 years', '15 years')),
    prints = x => {
      const y = other(x);
      y.charged.counts[0].prints.maximum = 'earlier';
      return y;
    },
    undated = open(kept(given([on(ROBBERY)]), prints)),
    dated = open(kept(given([on(ROBBERY, FIRST)]), prints));
  assert.match(seen(undated, 'review'), /15 years/);
  assert.match(seen(undated, 'review'), ASSUMES);
  assert.doesNotMatch(seen(dated, 'review'), ASSUMES);
  for (const c of [undated, dated]) Saved.accept(c);
  assert.match(seen(undated, 'earlier'), /Assumes an offense on or after January 1, 2024\. .*15 years/);
  assert.doesNotMatch(seen(dated, 'earlier'), ASSUMES);
});
test('kept case: earlier figures of a charge that no day fits say so', () => {
  const c = open(
    kept(pleaded([on(ROBBERY)]), x => {
      const y = JSON.parse(JSON.stringify(x).replaceAll('20 years', '15 years'));
      y.charged.counts[0].prints.maximum = 'earlier';
      return y;
    }),
  );
  const t = seen(c, 'review');
  assert.match(t, /15 years/);
  assert.match(t, /No offense through November 15, 2023 fits these figures\./);
  assert.doesNotMatch(t, /Assumes an offense|20 years/);
});
test('a case without an impossible day opens as it was stored', () => {
  /* Nothing is written into the case: the new checks read what is there. */
  const s = { ...BLANK(), ...given([on(ROBBERY, '', { n: 1 }), on(THEFT, FIRST, { n: 2 })]), id: 'k2', law: Saved.LAW },
    stored = Saved.stamp(Saved.pack(s), BLANK),
    c = open(stored);
  assert.ok(!c.before);
  assert.deepEqual(Saved.pack(c).charges, stored.charges);
  assert.deepEqual(c.events, []);
});

/* ---- two starts on a weekend ---- */
test('interlock: the later law starts on Saturday, November 20, 2027, and no day after it is in doubt', () => {
  const change = id => Law.changeOf(id);
  for (const id of ['act-36-2026-interlock', 'act-36-2026-license', 'act-36-2026-3808']) {
    const c = change(id);
    assert.deepEqual([c.date, c.until, c.or], ['2027-11-20', undefined, undefined], id);
    assert.match(c.why, /^November 20, 2027 is a Saturday, and the start stays on that day\./, id);
    assert.ok(
      c.authority.some(a => a.cite === '1 Pa.C.S. §§ 1908, 1910'),
      id,
    );
  }
  /* A DUI of August 1, 2026, with the license step on each of the four days. */
  const at = restoration => {
    const [x] = M.caseView(given([charge(DUI, { offenseDate: '2026-08-01', restoration })])).views;
    return Law.marksOf(x.row, x.about, ['interlock-required']).find(k => k.change.id === 'act-36-2026-interlock');
  };
  assert.equal(at('2027-11-19').side, 'before');
  for (const d of ['2027-11-20', '2027-11-21', '2027-11-22']) {
    const m = at(d);
    /* What the act leaves open about who gets which term stays open, for the same reason on each day. */
    assert.deepEqual([m.side, m.state, m.why], ['after', 'review', 'always'], d);
  }
});
test('police animals: both possible first days stand wherever the start is printed, and only an offense between them is open', async () => {
  const BOTH = 'December 26 or December 28, 2026',
    /* One day alone, printed as the start. */
    alone = /(?:changed|changes|from|General[:,]) (?:on )?(?:December|Dec\.) 26, 2026/,
    c = Law.changeOf('act-18-2026'),
    line = M.caseView(given([charge(ANIMAL, {})])).views[0],
    mark = day =>
      Law.marksOf({ ...line.row, facts: { ...line.row.facts, offenseDate: day } }, line.about, [
        'civ-restitution-police-animal',
      ]).find(k => k.change.id === 'act-18-2026');
  assert.equal(Law.startOf(c), BOTH);
  assert.equal(Law.startOf(c, Law.shortDay), 'Dec. 26 or Dec. 28, 2026');
  assert.equal(Law.startOf(Law.changeOf('act-36-2026-license')), 'November 20, 2027');
  /* 180 days after June 29, 2026: 1 day of June, 31 of July, 31 of August, 30 of September, 31 of October, 30 of November and 26 of December. December 26, 2026 is a Saturday. */
  assert.equal(1 + 31 + 31 + 30 + 31 + 30 + 26, 180);
  assert.deepEqual(
    ['2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28'].map(d => [mark(d).side, mark(d).state, mark(d).why]),
    [
      ['before', 'good', undefined],
      ['open', 'review', 'start'],
      ['open', 'review', 'start'],
      ['after', 'ahead', undefined],
    ],
  );
  for (const day of ['2026-12-26', '2026-12-28', '']) {
    const s = given([charge(ANIMAL, day ? { offenseDate: day } : {})]),
      said = await everywhere(s);
    for (const k of ['short', 'full', 'client']) assert.ok(said[k].includes(BOTH), `${day} ${k}`);
    nowhere(said, alone, day);
  }
  const s = given([charge(ANIMAL, { offenseDate: '2026-12-26' })]),
    all = await screens(s);
  nowhere(all, alone, 'a screen');
  assert.ok(all['Dates and changes in the law'].includes(BOTH));
  assert.ok(
    (await everywhere(s)).client.includes(
      `Part of this law changed on ${BOTH}. Ask your lawyer before you rely on it.`,
    ),
  );
  assert.match(
    c.why,
    /^The act starts 180 days after June 29, 2026\. .* Which day counts is not settled\. It matters only for an offense on December 26 or 27, 2026\.$/,
  );
});
