/* The days of a case against each other: a second plea or sentence does not hide that the first one came before the offense, a plea after sentencing is named, a time that runs from such a day says so to the client, and every PDF is made from the case as it stands.
   Every expected figure was worked out by hand, at a prior record score of 0:
     Robbery, § 3701(a)(1)(v): F-1, up to 20 years and $25,000, 18 Pa.C.S. §§ 1101(1), 1103(1). Gravity score 9, 3 to 6 months in row 9 of the matrix, 204 Pa. Code § 303a.14.
     Theft of a firearm, § 3921(a): F-2, up to 10 years and $25,000, §§ 1101(2), 1103(2). Gravity score 12, 9 to less than 12 months in row 12.
   The times: 72 hours after a plea at 10:00 a.m. on December 28, 2026 is 10:00 a.m. on December 31, 23 Pa.C.S. § 6344.3(g), (h). 24 hours after it is 10:00 a.m. on December 29, 18 Pa.C.S. § 6105.2, and 60 days after it is February 26, 2027, § 6105(a)(2). Five days after an arrest on December 27 is January 1, 2027, Pa.R.Civ.P. 1915.3-2(a)(4)(i). */
import fs from 'node:fs';
import { test, assert, server, M, R, done, flat, charge, caseOf, pages, nowhere, row } from './review/kit.mjs';
import { reader } from '../tools/words.mjs';

const Law = await server.ssrLoadModule('/src/app/currency.js'),
  Output = await server.ssrLoadModule('/src/app/output.js'),
  Days = await server.ssrLoadModule('/src/app/screens/Days.jsx'),
  { blankHistory } = await server.ssrLoadModule('/src/engine/history.mjs'),
  app = await reader(server);
test.after(done);

const ROBBERY = 420,
  THEFT = 425,
  SIMPLE = 85, // § 2701(a)(1)
  AGG = 98, // § 2702(a)(1), listed in § 6105(b)
  CARRY = 1134, // § 6106(a)(1), the person could not have had a license
  PHILA = 1141, // § 6108
  INDECENT = 286, // § 3126, one of the offenses that a worker with children has to report
  given = (charges, o = {}) => caseOf(charges, { prs: '0', prsBasis: 'known', now: '2026-12-29T09:00', ...o }),
  on = (id, day, more) => charge(id, day ? { offenseDate: day } : {}, more),
  event = (kind, at, counts) => ({ id: kind + at, kind, at, ...(counts && { counts }) }),
  /* The first sentence, the offense, the second sentence, and an offense before all of them. */
  FIRST = '2026-07-01',
  OFFENSE = '2026-08-10',
  SECOND = '2026-12-10',
  BEFORE = '2026-05-01',
  figure = (s, key = 'range') => {
    const r = row(M.caseView(s), key);
    return r ? flat(r.together) : undefined;
  },
  held = s => M.caseView(s).views.map(v => !!v.row.none),
  why = s => flat(M.caseView(s).views[0].row.none?.text),
  closed = s =>
    M.caseView(s)
      .notes.filter(n => n.closed)
      .map(n => flat(n.text)),
  screens = async s =>
    Object.fromEntries(
      Object.entries(await app.surfaces(s))
        .map(([k, x]) => [k, flat([...x.seen, ...x.said].join(' '))])
        .filter(([k]) => !/^Matrix/.test(k)),
    ),
  firstPage = async s => (await pages('client', s))[0],
  form = s =>
    flat(app.screen('Case', s, { tab: 'case', held: { case: 'history', changes: false } }, {}, true).seen.join(' ')),
  /* The surfaces on which the lawyer reads that something about the days is open. */
  ALL = [
    'Case',
    'Court view',
    'Charge detail 1',
    'Short report',
    'Full report',
    'Before the short report',
    'Before the full report',
    'Before the client report',
  ],
  carried = (all, say, where = ALL) => where.forEach(k => assert.ok(all[k].includes(say), `${k} does not say: ${say}`)),
  OF_ROBBERY = /3 to 6 months|20 years|\$25,000/;

/* ---- a second day of the same kind ---- */
test('one charge: a second sentence or verdict does not bring back the figures of an offense that came after the first', async () => {
  const one = (events, dates = {}, day = OFFENSE) => given([on(ROBBERY, day)], { events, dates });
  assert.equal(figure(one([], { sentencing: SECOND })), '3 to 6 months');
  for (const [events, dates, what, day] of [
    [[event('sentence', FIRST)], { sentencing: SECOND }, 'sentencing', 'July 1, 2026'],
    [[event('sentence', FIRST), event('sentence', SECOND)], {}, 'sentencing', 'July 1, 2026'],
    [[event('conviction', '2026-05-04'), event('conviction', '2026-09-01')], {}, 'the plea or verdict', 'May 4, 2026'],
    /* The one charge of the case is the only one that the first day can have been for, though the second names it. */
    [[event('sentence', FIRST), event('sentence', SECOND, ['c1'])], {}, 'sentencing', 'July 1, 2026'],
  ]) {
    const s = one(events, dates);
    assert.deepEqual(held(s), [true], JSON.stringify([events, dates]));
    assert.ok(why(s).startsWith(`The day of the offense, August 10, 2026, is after ${what} on ${day}.`), why(s));
  }
  const s = one([event('sentence', FIRST)], { sentencing: SECOND }),
    all = await screens(s);
  nowhere(all, OF_ROBBERY, 'a figure from days that cannot all be right');
  carried(all, 'after sentencing on July 1, 2026');
  assert.ok(
    all['Client report'].includes(
      'There are no numbers here, because the dates entered for this charge cannot all be right.',
    ),
  );
  /* Two days that both come after the offense contradict nothing, and an arrest never holds. */
  assert.equal(figure(one([event('sentence', FIRST)], { sentencing: SECOND }, BEFORE)), '3 to 6 months');
  assert.equal(figure(one([event('arrest', FIRST), event('arrest', SECOND)])), '3 to 6 months');
});
test('one charge without a day: the first of two sentences is the last day that its offense can have', () => {
  /* The figures are for offenses from January 1, 2024 on, 204 Pa. Code § 303a.1. */
  const s = given([on(ROBBERY)], { events: [event('sentence', '2023-11-15')], dates: { sentencing: SECOND } });
  assert.deepEqual(held(s), [true]);
  assert.match(why(s), /^No day is entered for this offense\. It cannot come after sentencing on November 15, 2023,/);
});
test('several charges: a day that names none holds those it can have been for, once the offense of each comes after it', () => {
  const two = (events, more = {}) =>
    given([on(ROBBERY, OFFENSE), on(THEFT, '2026-08-20', more)], { events, dates: { sentencing: SECOND } });
  assert.deepEqual(held(two([event('sentence', FIRST)])), [true, true]);
  /* It was for the theft, so the robbery goes by the later day again. */
  assert.deepEqual(held(two([event('sentence', FIRST, ['c2'])])), [false, true]);
  /* Nobody was sentenced on a charge that was withdrawn, so the day was for the robbery, whatever the day of the theft. */
  const out = given([on(ROBBERY, OFFENSE), on(THEFT, BEFORE, { outcome: 'withdrawn' })], {
    events: [event('sentence', FIRST)],
    dates: { sentencing: SECOND },
  });
  assert.equal(held(out)[0], true);
  /* A verdict can be an acquittal, so that charge can be the one. */
  const acquitted = given([on(ROBBERY, OFFENSE), on(THEFT, BEFORE, { outcome: 'acquitted' })], {
    events: [event('conviction', FIRST), event('conviction', SECOND)],
  });
  assert.equal(held(acquitted)[0], false);
});
const UNTIED =
  'Check which charge a day was for. Sentencing on July 1, 2026 names no charge. If it was for charge 1, the figures of that charge cannot be used. Name the charge under “Dates and earlier convictions.”';
test('several charges: where the day can belong to one of them the figures stay, and the case asks for which it was', async () => {
  const two = counts =>
      given([on(ROBBERY, OFFENSE), on(THEFT, BEFORE)], {
        events: [event('sentence', FIRST, counts)],
        dates: { sentencing: SECOND },
      }),
    s = two(),
    all = await screens(s);
  assert.deepEqual(held(s), [false, false]);
  /* The longer maximum is the one of the robbery, the higher range the one of the theft. */
  assert.deepEqual([figure(s), figure(s, 'maximum')], [figure(two(['c2'])), figure(two(['c2']), 'maximum')]);
  assert.deepEqual(closed(s), [UNTIED]);
  carried(all, UNTIED);
  /* It speaks of the figures of the robbery, so the page of the theft leaves it out. The client reads nothing of it. */
  assert.ok(!all['Charge detail 2'].includes(UNTIED));
  assert.doesNotMatch(all['Client report'], /names no charge|Check which charge/);
  /* It stands above the figures on the first page of both reports. */
  for (const kind of ['short', 'full']) {
    const [first] = await pages(kind, s);
    assert.ok(first.includes(UNTIED), kind);
    assert.ok(first.indexOf(UNTIED) < first.indexOf('Guideline range for the minimum'), kind);
  }
  /* The question it leads to, with what happens until it is answered. */
  assert.match(
    form(s),
    /Which charges was sentencing on July 1, 2026 for\? .*An offense date in this case is after that day\. Until a charge is marked, the figures go by the later day\./,
  );
  assert.deepEqual(closed(two(['c2'])), []);
  assert.deepEqual(held(two(['c1'])), [true, false]);
});
test('the same without a day of the offense, where the figures of the charge begin only after the first sentence', () => {
  const EARLY = '2023-11-15',
    two = counts =>
      given([on(ROBBERY), on(THEFT)], {
        events: [event('sentence', EARLY, counts)],
        dates: { sentencing: SECOND },
      }),
    s = two();
  assert.deepEqual(held(s), [false, false]);
  assert.deepEqual(closed(s), [
    'Check which charge a day was for. Sentencing on November 15, 2023 names no charge. If it was for one of charges 1 and 2, the figures of that charge cannot be used. Name the charge under “Dates and earlier convictions.”',
  ]);
  /* The form asks before and after the answer. */
  for (const [counts, marked] of [
    [undefined, []],
    [['c2'], [2]],
  ]) {
    const x = two(counts);
    assert.deepEqual(
      Law.resultDays(x, M.daysThatHold(x)).map(y => [y.kind, y.day, y.marked]),
      [['sentence', EARLY, marked]],
    );
  }
  assert.deepEqual(held(two(['c2'])), [false, true]);
});

/* ---- a plea or a verdict after sentencing ---- */
test('a plea, a verdict or a plea hearing after sentencing is named wherever the lawyer reads, and holds no figure', async () => {
  const one = (dates, events = []) => given([on(ROBBERY, BEFORE)], { dates, events }),
    SAY = (what, day) =>
      `Check the dates. ${what} on ${day} is after sentencing on September 30, 2026. Correct the wrong day from the court papers.`,
    SENTENCED = '2026-09-30';
  for (const [s, say] of [
    [
      one({ sentencing: SENTENCED }, [event('conviction', '2026-10-15')]),
      SAY('The plea or verdict', 'October 15, 2026'),
    ],
    [one({ sentencing: SENTENCED, hearing: '2026-12-01' }), SAY('The plea hearing', 'December 1, 2026')],
  ]) {
    assert.equal(figure(s), '3 to 6 months');
    assert.deepEqual(closed(s), [say]);
    const all = await screens(s);
    /* Court view has it in short, so that the figure stays in sight. */
    carried(
      all,
      say,
      ALL.filter(k => k !== 'Court view'),
    );
    carried(all, 'Two days of this case do not fit each other. Review the dates', ['Court view']);
    assert.ok(!all['Court view'].includes(say));
    assert.doesNotMatch(all['Client report'], /Check the dates|after sentencing|do not fit each other/);
    for (const kind of ['short', 'full']) {
      const [first] = await pages(kind, s);
      assert.ok(first.includes(say), kind);
      assert.ok(first.indexOf(say) < first.indexOf('Guideline range for the minimum'), kind);
    }
  }
  /* Whichever was entered first. */
  assert.deepEqual(closed(one({}, [event('sentence', SENTENCED), event('conviction', '2026-10-15')])), [
    SAY('The plea or verdict', 'October 15, 2026'),
  ]);
  /* A plea and a sentence on one day, or in their order, say nothing. */
  for (const day of [SENTENCED, '2026-09-01'])
    assert.deepEqual(closed(one({ sentencing: SENTENCED, hearing: day }, [event('conviction', day + 'T09:00')])), []);
});
test('several charges: a sentence on one and a later verdict on another are both right once each names its charge', () => {
  const two = (s, r) =>
      given([on(ROBBERY, BEFORE), on(THEFT, BEFORE)], {
        events: [event('sentence', '2026-09-30', s), event('conviction', '2026-10-15', r)],
      }),
    asked = s => Law.resultDays(s, M.daysThatHold(s)).map(x => [x.kind, x.day, x.marked]),
    BASE = 'Check the dates. The plea or verdict on October 15, 2026 is after sentencing on September 30, 2026.';
  assert.deepEqual(closed(two()), [
    `${BASE} Correct the wrong day from the court papers, or name the charge that each day was for under “Dates and earlier convictions.”`,
  ]);
  assert.deepEqual(asked(two()), [
    ['sentence', '2026-09-30', []],
    ['conviction', '2026-10-15', []],
  ]);
  assert.match(
    form(two()),
    /Which charges was the plea or verdict on October 15, 2026 for\? .*No charge is sentenced before its plea or verdict\./,
  );
  assert.deepEqual(closed(two(['c1'], ['c2'])), []);
  assert.deepEqual(asked(two(['c1'], ['c2'])), [
    ['sentence', '2026-09-30', [1]],
    ['conviction', '2026-10-15', [2]],
  ]);
  /* Both named, and one charge has them the wrong way round: only a day can be wrong, and only the page of that charge says so. */
  const s = two(['c1', 'c2'], ['c1']);
  assert.deepEqual(closed(s), [`${BASE} Correct the wrong day from the court papers.`]);
  assert.deepEqual(
    M.listOf(s).map((_, i) =>
      M.chargePage(s, i + 1, x => M.listOf(x)[i]).alerts.some(n => flat(n.text).startsWith(BASE)),
    ),
    [true, false],
  );
  assert.deepEqual(held(s), [false, false]);
});

test('page one of both reports says it also where nothing else in the case is open, and once', async () => {
  /* A gun charge asks for no other fact, and a score from the record is not open. */
  const settled = (charges, o) => given(charges, { prsBasis: 'record', ...o }),
    late = { dates: { sentencing: '2026-09-30' }, events: [event('conviction', '2026-10-15')] };
  for (const s of [
    settled([on(CARRY, BEFORE)], late),
    settled([on(CARRY, BEFORE), on(PHILA, BEFORE)], late),
    settled([on(CARRY, BEFORE), on(PHILA, OFFENSE)], {
      dates: { sentencing: SECOND },
      events: [event('sentence', FIRST)],
    }),
    /* One charge without a figure, whose own part of the report has room for the notice too. */
    settled([on(CARRY, OFFENSE)], { events: [event('sentence', FIRST), event('conviction', '2026-09-01')] }),
  ]) {
    const { text } = M.caseView(s).notes.find(n => n.on);
    for (const kind of ['short', 'full']) {
      const l = await pages(kind, s);
      assert.ok(l[0].includes(flat(text)), `${kind}: ${flat(text)}`);
      assert.equal(l.join(' ').split(flat(text)).length, 2, kind + ' says it once');
    }
  }
});
test('Court view says in one short notice what is open about the days, and in full where a charge has no figure', async () => {
  const FIT = 'Two days of this case do not fit each other.',
    TIE = 'A day of this case has to be tied to its charge.',
    late = { dates: { sentencing: '2026-09-30' }, events: [event('conviction', '2026-10-15')] },
    court = s => flat(app.screen('Court', s, { tab: 'case' }).seen.join(' ')),
    times = (t, words) => t.split(words).length - 1,
    /* The first sentence can have been for either charge, and the plea came after the second one. */
    both = given([on(ROBBERY, OFFENSE), on(THEFT, BEFORE)], {
      dates: { sentencing: SECOND },
      events: [event('sentence', FIRST), event('conviction', '2026-12-20')],
    }),
    [tie, fit] = M.caseView(both).notes.filter(n => n.on);
  assert.deepEqual([tie, fit].map(n => flat(n.first)).sort(), [TIE, FIT]);
  const one = court(given([on(ROBBERY, BEFORE)], late));
  assert.equal(times(one, FIT + ' Review the dates'), 1);
  assert.equal(times(one, 'Review the dates'), 1);
  assert.match(one, /3 to 6/);
  /* Both on the page of the robbery, with one way to the days. */
  const robbery = court({ ...both, page: 0 }).split(/Charge 2 of 2/)[0];
  assert.ok(robbery.includes(`${tie.first} ${fit.first} Review the dates`), robbery.slice(0, 600));
  /* Without a figure nothing has to stay in sight, so the whole sentence stands there. */
  const held = court(
    given([on(ROBBERY, OFFENSE)], { events: [event('sentence', FIRST), event('conviction', '2026-09-01')] }),
  );
  assert.ok(held.includes('The plea or verdict on September 1, 2026 is after sentencing on July 1, 2026.'));
  assert.ok(!held.includes(FIT));
});
test('a plea hearing is not named beside the plea of the same day', () => {
  const s = given([on(ROBBERY, BEFORE)], {
    dates: { hearing: '2026-12-01', sentencing: '2026-09-30' },
    events: [event('conviction', '2026-12-01T10:00')],
  });
  assert.deepEqual(closed(s), [
    'Check the dates. The plea or verdict on December 1, 2026 is after sentencing on September 30, 2026. Correct the wrong day from the court papers.',
  ]);
});
test('a plea hearing that is still to come is never kept as a plea: the charge that was sentenced settles it', () => {
  const two = counts =>
      given([on(ROBBERY, BEFORE), on(AGG, BEFORE)], {
        dates: { hearing: '2027-01-15', sentencing: '2026-09-30' },
        events: counts ? [event('sentence', '2026-09-30', counts)] : [],
      }),
    asked = s => Law.resultDays(s, M.daysThatHold(s)).map(x => [x.kind, x.day, x.marked]);
  assert.deepEqual(closed(two()), [
    'Check the dates. The plea hearing on January 15, 2027 is after sentencing on September 30, 2026. Correct the wrong day from the court papers, or name the charge that sentencing was for under “Dates and earlier convictions.”',
  ]);
  assert.deepEqual(asked(two()), [['sentence', '2026-09-30', []]]);
  /* The hearing is then for the other charge, and the answer can still be changed. */
  assert.deepEqual(closed(two(['c1'])), []);
  assert.deepEqual(asked(two(['c1'])), [['sentence', '2026-09-30', [1]]]);
  assert.deepEqual(closed(two(['c1', 'c2'])), [
    'Check the dates. The plea hearing on January 15, 2027 is after sentencing on September 30, 2026. Correct the wrong day from the court papers.',
  ]);
});
test('the form says that a later day counts only where no day of the same row still holds a charge', () => {
  /* The plea hearing is the only one of its kind, so it holds the robbery, whatever plea came later. */
  const s = hearing =>
      given([on(ROBBERY, OFFENSE), on(THEFT, BEFORE)], {
        dates: { hearing },
        events: [event('conviction', FIRST), event('conviction', SECOND)],
      }),
    SAY = 'Until a charge is marked, the figures go by the later day.';
  assert.deepEqual(held(s(FIRST)), [true, false]);
  assert.ok(!form(s(FIRST)).includes(SAY));
  assert.deepEqual(held(s('')), [false, false]);
  assert.ok(form(s('')).includes(SAY));
});

/* ---- a time that runs from such a day ---- */
const CHECK = what => ` Your lawyer still has to check the day of ${what}.`;
test('the client keeps the 72 hours, and beside them stands that the lawyer has to check the day they run from', async () => {
  const work = (dates, events, day = OFFENSE) =>
      given([on(INDECENT, day)], { dates, events, profile: { children: true, childRole: ['employee'] } }),
    says = s => M.caseView(s).duties.map(d => flat(d.client.first)),
    points = s => M.caseView(s).duties.flatMap(d => d.points.map(flat)),
    ENDS = '10:00 a.m. on Thursday, December 31, 2026.',
    PLEA = event('conviction', '2026-12-28T10:00'),
    late = work({ sentencing: SECOND }, [PLEA]),
    /* Days that fit each other leave the time alone. */
    right = work({}, [PLEA]);
  assert.ok(
    says(late).some(t =>
      t.endsWith(`The 72 hours after your plea or the verdict end at ${ENDS}${CHECK('your plea or the verdict')}`),
    ),
  );
  assert.ok(says(right).some(t => t.endsWith(`The 72 hours after your plea or the verdict end at ${ENDS}`)));
  /* The arrest has no day here, so the sheet has a line for each of the two. */
  const LINE = `Your plea or the verdict: the 72 hours end at ${ENDS}`;
  assert.ok((await firstPage(late)).includes(LINE + CHECK('your plea or the verdict')));
  assert.ok((await firstPage(right)).includes(LINE));
  assert.doesNotMatch(await firstPage(right), /still has to check the day/);
  /* The lawyer reads it with the notice too. */
  const POINT =
    'The day of the plea or verdict does not fit another day of this case. Check it before you rely on this time.';
  assert.ok(points(late).includes(POINT));
  assert.ok(!points(right).includes(POINT));
  /* Only the event whose day is open has it. */
  assert.doesNotMatch(
    await firstPage(work({ sentencing: SECOND }, [event('arrest', '2026-12-28T08:00'), PLEA])),
    /check the day of your arrest/,
  );
  /* An offense after the arrest, and one after its sentence. The time that has ended keeps what has to be done now. */
  assert.ok(
    (await firstPage(work({}, [event('arrest', '2026-12-27T08:00')], '2026-12-28'))).includes(
      `The 72 hours after your arrest end at 8:00 a.m. on Wednesday, December 30, 2026.${CHECK('your arrest')}`,
    ),
  );
  assert.ok(
    (await firstPage(work({}, [event('sentence', '2026-07-01T10:00')]))).includes(
      `Your sentence: the 72 hours ended at 10:00 a.m. on Saturday, July 4, 2026.${CHECK(
        'your sentence',
      )} Call your lawyer today.`,
    ),
  );
});
test('the other times of the client that run from an event say the same: guns after a plea, custody after an arrest', async () => {
  const of = (dates, events, more) =>
      given([on(SIMPLE, OFFENSE), on(AGG, OFFENSE)], {
        dates,
        events,
        profile: { gun: true, family: false, order: false, children: false },
        ...more,
      }),
    PLEA = event('conviction', '2026-12-28T10:00'),
    says = s =>
      M.caseView(s)
        .duties.map(d => [d.rule, flat(d.client.first)])
        .filter(([, t]) => /still has to check the day/.test(t)),
    guns = { risks: { victim: { c1: 'spouse' }, carry: 'yes' } },
    late = says(of({ sentencing: SECOND }, [PLEA], guns));
  for (const [rule, time] of [
    ['gun-domestic', 'Do this by 10:00 a.m. on Tuesday, December 29, 2026.'],
    ['gun-license', 'Do this by 10:00 a.m. on Tuesday, December 29, 2026.'],
    ['gun-plea', 'This has been so since December 28, 2026.'],
  ]) {
    const [, t] = late.find(([r]) => r === rule) || [];
    assert.ok(t && t.includes(time + CHECK('your plea or the verdict')), rule);
  }
  /* Aggravated assault alone brings no 24 hours, so the state's 60 days run. */
  const [sold] = says({ ...of({ sentencing: SECOND }, [PLEA]), charges: [{ ...on(AGG, OFFENSE), uid: 'c1' }] }).filter(
    ([r]) => r === 'gun-transfer',
  );
  assert.ok(
    sold[1].includes(`Do this by the end of Friday, February 26, 2027.${CHECK('your plea or the verdict')}`),
    sold[1],
  );
  assert.deepEqual(says(of({}, [PLEA], guns)), []);
  /* The form for the custody case counts from the arrest while nobody has entered another day. */
  const custody = (day, risks = {}) =>
    given([on(SIMPLE, day)], {
      events: [event('arrest', '2026-12-27T08:00')],
      profile: { family: true, gun: false, order: false, children: false },
      risks,
    });
  assert.deepEqual(
    says(custody('2026-12-28')).map(([r]) => r),
    ['custody-serve', 'custody-file'],
  );
  assert.ok(
    (await firstPage(custody('2026-12-28'))).includes(
      `Get it to the other side: by the end of Friday, January 1, 2027.${CHECK('your arrest')}`,
    ),
  );
  assert.deepEqual(says(custody('2026-12-27')), []);
  assert.deepEqual(says(custody('2026-12-28', { custody: { change: '2026-12-28' } })), []);
});

test('a day that fits one of the charges leaves the time of the client alone, though the lawyer still has to name it', async () => {
  const s = given([on(INDECENT, OFFENSE), on(THEFT, BEFORE)], {
    events: [event('conviction', FIRST + 'T10:00'), event('conviction', '2026-12-28T10:00')],
    profile: { children: true, childRole: ['employee'] },
  });
  assert.match(
    closed(s)[0],
    /^Check which charge a day was for\. The plea or verdict on July 1, 2026 names no charge\./,
  );
  const [first] = await pages('client', s);
  assert.ok(first.includes('the 72 hours ended at 10:00 a.m. on Saturday, July 4, 2026. Call your lawyer today.'));
  assert.doesNotMatch(first, /still has to check the day/);
  assert.ok(!M.caseView(s).duties.some(d => d.points.some(t => /does not fit another day/.test(t))));
});

test('an arrest that fits one of the charges behind a time is not in doubt there, and one that fits none of them is', async () => {
  const PROFILE = { children: true, childRole: ['employee'], family: true, gun: false, order: false },
    doubts = async (charges, events) => {
      const s = given(charges, { events, profile: PROFILE });
      return [
        M.caseView(s).duties.filter(d => flat(d.client.first).includes(CHECK('your arrest'))).length,
        M.caseView(s)
          .duties.flatMap(d => d.points.map(flat))
          .filter(t => t.startsWith('The day of the arrest does not fit another day of this case.')).length,
        (await firstPage(s)).split(CHECK('your arrest')).length - 1,
      ];
    },
    ARREST = event('arrest', '2026-08-10T22:00'),
    LATER = on(THEFT, '2026-09-05');
  /* The second charge came by summons. The arrest was for the first, on the day of its offense. */
  assert.deepEqual(await doubts([on(INDECENT, OFFENSE), LATER], [ARREST]), [0, 0, 0]);
  /* What became of the first charge does not change what the arrest was for. */
  assert.deepEqual(
    await doubts([on(INDECENT, OFFENSE, { outcome: 'withdrawn' }), on(INDECENT, '2026-09-05')], [ARREST]),
    [0, 0, 0],
  );
  /* The day of the first is not entered, and the later day of the theft says nothing about its arrest. */
  assert.deepEqual((await doubts([on(INDECENT), LATER], [ARREST])).slice(0, 2), [0, 0]);
  /* No charge that starts these times has an offense by that day. So the arrest or an offense date is wrong, or the arrest was for the theft alone. */
  for (const charges of [
    [on(INDECENT, '2026-09-05')],
    [on(INDECENT, '2026-09-05'), LATER],
    [on(INDECENT, '2026-09-05'), on(THEFT)],
    [on(THEFT, OFFENSE), on(INDECENT, '2026-09-05')],
    [on(THEFT, OFFENSE, { outcome: 'withdrawn' }), on(INDECENT, '2026-09-05')],
  ])
    for (const n of await doubts(charges, [ARREST])) assert.ok(n > 0, JSON.stringify(charges));
  /* The page of the later charge still says that its offense comes after an arrest. */
  const two = given([on(INDECENT, OFFENSE), LATER], { events: [ARREST] });
  assert.match(flat(M.caseView(two).views[1].passed.text), /is after the arrest on August 10, 2026\./);
});
test('what still has to be done today stands right after its time, and what the lawyer has to check after both', async () => {
  const lines = async s => [await firstPage(s), ...M.caseView(s).duties.map(d => flat(d.client.first))].join(' '),
    PLEA = CHECK('your plea or the verdict'),
    NOW = ' Call your lawyer now. It still has to be done today.',
    guns = (at, dates) =>
      given([on(SIMPLE, OFFENSE), on(AGG, OFFENSE)], {
        dates,
        events: [event('conviction', at)],
        profile: { gun: true, family: false, order: false, children: false },
        risks: { victim: { c1: 'spouse' }, carry: 'yes' },
      });
  /* 24 hours after the plea is October 2, 2026, a Friday. Where the victim was no family the 60 days run, to November 30, a Monday. */
  const past = guns('2026-10-01T10:00', { sentencing: '2026-09-10' }),
    day = await lines(past),
    sold = await lines({ ...past, charges: [{ ...on(AGG, OFFENSE), uid: 'c1' }], risks: { victim: {}, carry: 'no' } });
  assert.ok(day.includes('The time ended at 10:00 a.m. on Friday, October 2, 2026.' + NOW + PLEA));
  assert.ok(sold.includes('The last day was Monday, November 30, 2026.' + NOW + PLEA));
  /* A plea of yesterday without its hour. */
  const perhaps = await lines(guns('2026-12-28', { sentencing: SECOND }));
  assert.ok(perhaps.includes('The time may already have ended.' + NOW + PLEA));
  /* The two steps of the custody form, five days after an arrest that came before the offense. */
  const custody = await lines(
    given([on(SIMPLE, '2026-12-22')], {
      events: [event('arrest', '2026-12-21T08:00')],
      profile: { family: true, gun: false, order: false, children: false },
    }),
  );
  assert.match(
    custody,
    /Get it to the other side: the last day was [^.]*\. Call your lawyer now\. It still has to be done today\. Your lawyer still has to check the day of your arrest\./,
  );
  /* Nowhere does the check come between the time and what has to be done. */
  for (const t of [day, sold, perhaps, custody])
    assert.doesNotMatch(t, /has to check the day of [^.]*\. Call your lawyer now\. It still/);
});

/* ---- a day of an entry on the dates sheet ---- */
test('the day of a plea or a sentence that does not fit can be corrected on the dates sheet, whatever became of its notice', () => {
  const FIELD = 'Sentence Entered with a notice, or for certain charges. If the day is wrong, correct it or clear it.',
    one = (events, dates, profile = { children: false }) => given([on(ROBBERY, OFFENSE)], { events, dates, profile }),
    first = event('sentence', FIRST);
  assert.ok(form(one([first], { sentencing: SECOND })).includes(FIELD));
  assert.ok(
    form(one([event('conviction', '2026-12-28')], { sentencing: SECOND })).includes(
      FIELD.replace('Sentence', 'Plea or verdict'),
    ),
  );
  /* The day of the whole case has a field of its own, and the entry of the same day has to be put right too. */
  assert.ok(form(one([first], { sentencing: FIRST })).includes(FIELD));
  /* A day that can have been for the other charge is named by the notice, so it can be corrected as well. */
  assert.ok(
    form(given([on(ROBBERY, OFFENSE), on(THEFT, BEFORE)], { events: [first], dates: { sentencing: SECOND } })).includes(
      FIELD,
    ),
  );
  /* Not where every day fits. */
  for (const s of [one([event('sentence', SECOND)], {}), one([], {})]) assert.ok(!form(s).includes(FIELD));
  /* Cleared, the entry goes, unless it keeps when a notice was given. */
  const reported = { ...first, given: { 'cps-notice': '2026-07-02' } };
  assert.deepEqual(Days.putDay([first], first, ''), []);
  assert.deepEqual(Days.putDay([reported], reported, ''), [{ ...reported, at: '' }]);
  assert.deepEqual(Days.putDay([first], first, SECOND), [{ ...first, at: SECOND }]);
  assert.deepEqual(Days.putDay([], first, SECOND), [{ ...first, at: SECOND }]);
});
test('an entry on the dates sheet names the charges that it was for, so that two of one kind are told apart', () => {
  const s = given([on(ROBBERY, OFFENSE), on(THEFT, OFFENSE), on(CARRY, OFFENSE)], {
      events: [
        event('sentence', FIRST, ['c1']),
        event('sentence', '2026-07-15', ['c3', 'c2']),
        event('conviction', '2026-06-15', ['c1']),
        event('conviction', '2026-07-10'),
      ],
      profile: { children: false },
    }),
    { seen, said } = app.screen('Case', s, { tab: 'case', held: { case: 'history', changes: false } }, {}, true),
    read = flat(seen.join(' ')),
    HELP = ' Entered with a notice, or for certain charges.';
  for (const name of [
    'Sentence, charge 1',
    'Sentence, charges 2 and 3',
    'Plea or verdict, charge 1',
    'Plea or verdict',
  ]) {
    assert.equal(read.split(name + HELP).length, 2, name);
    assert.ok(said.map(flat).includes(name + ': day'), name);
  }
});
test('the plea hearing, which is asked with the plea, stands on the dates sheet too while its day does not fit', () => {
  const FIELD = 'Day of the plea hearing Decides which version of Rule 590 applies.',
    one = (day, dates, events = []) => form(given([on(ROBBERY, day)], { dates, events }));
  /* After sentencing, before the offense, and with a plea entered for the same day. */
  assert.ok(one(BEFORE, { hearing: '2026-12-01', sentencing: '2026-09-30' }).includes(FIELD));
  assert.ok(one(OFFENSE, { hearing: FIRST }).includes(FIELD));
  assert.ok(one(OFFENSE, { hearing: FIRST }, [event('conviction', FIRST)]).includes(FIELD));
  assert.ok(!one(BEFORE, { hearing: FIRST, sentencing: SECOND }).includes(FIELD));
  assert.ok(!one(OFFENSE, { hearing: '' }).includes(FIELD));
});

/* ---- a day that is not on the calendar ---- */
test('a day of an event that is not on the calendar is named, and the client reads it in plain words on the first page', async () => {
  const s = (dates, events = []) => given([on(ROBBERY, BEFORE)], { dates, events }),
    ONE = 'A date entered for your case is not a real day. Your lawyer has to check it on the court papers.';
  const NAMED = '. The day of sentencing, 2026-09-31, is not on the calendar.';
  for (const x of [
    s({ sentencing: '2026-09-31' }),
    s({}, [event('sentence', '2026-09-31T10:00')]),
    /* The same day in both places is named once. */
    s({ sentencing: '2026-09-31' }, [event('sentence', '2026-09-31')]),
  ]) {
    assert.deepEqual(closed(x), [
      `Check a date${NAMED} It counts as not entered until it is corrected from the original document.`,
    ]);
    const client = await pages('client', x);
    assert.ok(client[0].includes(ONE), client[0].slice(0, 400));
    assert.ok(client[0].indexOf(ONE) < client[0].indexOf('3 to 6 months'), 'before the first number');
    /* In court, “on the calendar” means that a hearing is scheduled. */
    assert.doesNotMatch(client.join(' '), /Check a date|counts as not entered|on the calendar/);
    /* Whether it should hold the figures is open. They stay as they were. */
    assert.equal(figure(x), '3 to 6 months');
    assert.equal(Output.clientWaits(x), null);
  }
  const two = s({ sentencing: '2026-09-31' }, [event('arrest', '2026-02-30T08:00')]);
  assert.match(closed(two)[0], /^Check these dates\. .*The day of the arrest, 2026-02-30, is not on the calendar\./);
  assert.ok(
    (await firstPage(two)).includes(
      'Some dates entered for your case are not real days. Your lawyer has to check them on the court papers.',
    ),
  );
  assert.deepEqual(closed(s({ sentencing: '2026-09-30' }, [event('sentence', '2026-09-30T10:00')])), []);
});

test('the notice about a day that is not on the calendar leads to the entry, whatever was entered on it', () => {
  const BAD = '2026-11-31',
    HELD = `The entry “${BAD}” is not a day on the calendar. Check the original document, then enter the day. Clear the entry`,
    WAY = 'corrected from the original document. Review the dates',
    of = (o, facts = {}) =>
      given([charge(ROBBERY, { offenseDate: BEFORE, ...facts })], {
        ...o,
        dates: { offense: '', hearing: '', sentencing: '', ...o.dates },
      }),
    read = (s, patch = { tab: 'case' }, name = 'Case', props = {}) =>
      flat(app.screen(name, s, patch, props).seen.join(' ')),
    times = (t, words) => t.split(words).length - 1,
    past = x => ({ history: { ...blankHistory(), [x.kind]: 'some', list: [{ id: 'd1', ...x }] } }),
    kinds = ['arrest', 'summons', 'complaint', 'information', 'indictment', 'conviction', 'sentence', 'listing'];
  for (const [what, o] of [
    ...[...kinds, 'unheard-of'].map(kind => [kind, { events: [event(kind, BAD)] }]),
    ...['hearing', 'sentencing', 'program', 'filing', 'suspicion'].map(k => [k, { dates: { [k]: BAD } }]),
    ...[
      { kind: 'dui', what: 'dui', convicted: BAD },
      { kind: 'dui', what: 'accepted', accepted: BAD },
      { kind: 'violent', how: 'conviction', sentenced: BAD },
      { kind: 'violent', how: 'conviction', confined: 'yes', released: BAD },
    ].map(x => ['an earlier matter ' + Object.keys(x).pop(), past(x)]),
  ]) {
    assert.ok(read(of(o)).includes(WAY), what);
    assert.equal(times(form(of(o)), HELD), 1, what);
  }
  /* A day that the form no longer asks for, because the earlier matter is now of another kind, counts nowhere and is not named. */
  for (const x of [
    { kind: 'dui', what: 'dui', accepted: BAD },
    { kind: 'dui', what: '', convicted: BAD },
    { kind: 'violent', how: 'merged', sentenced: BAD },
    { kind: 'violent', how: 'conviction', confined: 'no', released: BAD },
  ]) {
    assert.ok(!form(of(past(x))).includes(BAD), JSON.stringify(x));
    assert.doesNotMatch(read(of(past(x))), /on the calendar|Review the dates/, JSON.stringify(x));
  }
  /* The hour goes with its day. */
  assert.ok(form(of({ events: [event('arrest', BAD + 'T10:00')] })).includes(`The entry “${BAD}T10:00” is not a day`));
  /* An arrest or a paper on a real day is no question of this sheet. */
  for (const kind of kinds.slice(0, 5)) {
    const s = of({ events: [event(kind, '2026-11-13')] });
    assert.doesNotMatch(form(s), /Entered with a notice/, kind);
    assert.doesNotMatch(read(s), /Review the dates/, kind);
  }
  assert.doesNotMatch(form(of({ dates: { filing: '2026-11-13' } })), /Day of the filing/);
  /* A day on the charge is corrected on the page of the charge, which the notice names, also where no rule asks for it any more. */
  for (const [k, words] of [
    ['released', 'The day of release on charge 1'],
    ['restoration', 'The day of the license step on charge 1'],
  ]) {
    const s = of({}, { [k]: BAD }),
      open = { tab: 'case', open: { uid: 'c1' } },
      back = { onBack() {}, backLabel: 'Case' };
    assert.ok(read(s).includes(`${words}, ${BAD}, is not on the calendar.`), k);
    assert.doesNotMatch(read(s), /Review the dates/, k);
    assert.ok(!form(s).includes(BAD), k);
    assert.equal(times(read(s, open, 'Detail', back), HELD), 1, k);
    assert.doesNotMatch(read(of({}, { [k]: '2026-11-13' }), open, 'Detail', back), /Day of (?:release|the license)/, k);
  }
});
test('a day that has to be checked is never the reason why a case without a sentence has no totals', () => {
  const NONE = 'No charge here could bring a sentence, so there are no totals.',
    read = s => flat(app.screen('Case', s, { tab: 'case' }).seen.join(' ')),
    of = (dates, events, outcome = 'withdrawn') =>
      given([charge(ROBBERY, {}, { outcome })], { dates: { offense: BEFORE, ...dates }, events });
  for (const s of [of({}, [event('conviction', '2026-11-31')]), of({ sentencing: '2026-09-31' }, []), of({}, [])])
    assert.ok(read(s).includes(NONE));
  /* Here the charge is held, and a second day has to be checked. */
  for (const s of [
    of({ offense: '2026-02-30', sentencing: '2026-09-31' }, [], ''),
    of({ offense: OFFENSE, sentencing: FIRST }, [event('conviction', '2026-11-31')], ''),
  ]) {
    assert.ok(read(s).includes('No totals'));
    assert.ok(!read(s).includes(NONE));
  }
});

test('no time runs from a plea, an arrest or a hearing whose day is not on the calendar, and the case can be drawn', async () => {
  const PROFILE = { gun: true, licensed: true, family: true, order: false, children: true, childRole: ['employee'] },
    of = (events, dates = {}) =>
      given([on(AGG, OFFENSE), on(SIMPLE, OFFENSE)], {
        events,
        dates,
        profile: PROFILE,
        risks: { victim: { c2: 'spouse' }, carry: 'yes' },
      }),
    /* Everything that a time could stand in. */
    times = s =>
      M.caseView(s).duties.map(d => [
        d.rule,
        d.status,
        flat(d.when),
        d.points.map(flat),
        flat(d.client.first),
        d.client.line,
      ]);
  /* The second day stands for none in any browser, the first and the third for a later one in some. */
  for (const at of ['2026-11-31', '2026-11-45', '2026-02-30T08:00'])
    for (const kind of ['conviction', 'arrest']) {
      const s = of([event(kind, at)]),
        none = of([{ ...event(kind, at), at: '' }]);
      assert.deepEqual(times(s), times(none), kind + at);
      assert.match(
        closed(s)[0],
        new RegExp(`^Check a date\\. .*${at.slice(0, 10)}, is not on the calendar\\. It counts as not entered`),
      );
      const sheet = (await pages('client', s)).join(' ');
      assert.ok(sheet.includes('A date entered for your case is not a real day.'), kind + at);
      assert.ok(!sheet.includes(at.slice(0, 10)), kind + at);
    }
  assert.deepEqual(times(of([], { hearing: '2026-11-45' })), times(of([])));
  /* A real day still starts them: where the victim was no family, 60 days after November 13, 2026 is January 12, 2027. */
  const sold = at =>
    JSON.stringify(
      times({
        ...of([event('conviction', at)]),
        charges: [{ ...on(AGG, OFFENSE), uid: 'c1' }],
        risks: { victim: {}, carry: 'no' },
      }),
    );
  assert.match(sold('2026-11-13'), /January 12, 2027/);
  assert.doesNotMatch(sold('2026-11-31'), /January \d+, 2027/);
  /* A sentence that goes on after the words for such a day has its comma. 140 is § 2710, ethnic intimidation. */
  for (const [id, words] of [
    [SIMPLE, 'the 24 hours after the plea or verdict, whose day is not entered, may be running now.'],
    [140, 'Whether the plea or verdict, whose day is not entered, bars guns is open.'],
  ]) {
    const s = given([on(id, OFFENSE)], { events: [event('conviction', '2026-11-31')], profile: { gun: true } });
    assert.ok(M.caseView(s).duties.some(d => flat(d.when).includes(words)));
  }
});

/* ---- the day beside the figures on Case ---- */
test('the cell for the day on Case names the day that the charges go by', () => {
  const cell = (charges, o = {}) =>
      flat(app.screen('Case', given(charges, o), { tab: 'case' }).seen.join(' ')).match(
        /Offense date (Not entered|Entered by charge|[A-Z][a-z]{2} \d+, \d{4})/,
      )?.[1],
    whole = { dates: { offense: OFFENSE } };
  assert.equal(cell([on(ROBBERY)], whole), 'Aug 10, 2026');
  assert.equal(cell([on(ROBBERY, '2026-03-11')], whole), 'Mar 11, 2026');
  assert.equal(cell([on(ROBBERY, '2026-03-11'), on(THEFT, '2026-04-20')], whole), 'Entered by charge');
  assert.equal(cell([on(ROBBERY, '2026-03-11'), on(THEFT, '2026-03-11')]), 'Mar 11, 2026');
  assert.equal(cell([on(ROBBERY, '2026-03-11'), on(THEFT)], whole), 'Entered by charge');
  /* One charge without a day is what the figures rest on, so it comes first. A charge that was withdrawn has none. */
  assert.equal(cell([on(ROBBERY, '2026-03-11'), on(THEFT)]), 'Not entered');
  assert.equal(cell([on(ROBBERY, '2026-03-11'), on(THEFT, '', { outcome: 'withdrawn' })]), 'Mar 11, 2026');
  assert.equal(cell([on(ROBBERY)]), 'Not entered');
  /* Every charge was withdrawn. Their days are the only ones left to name. */
  const gone = { outcome: 'withdrawn' };
  assert.equal(cell([on(ROBBERY, '2026-03-11', gone)]), 'Mar 11, 2026');
  assert.equal(cell([on(ROBBERY, '2026-03-11', gone), on(THEFT, '2026-03-11', gone)]), 'Mar 11, 2026');
  assert.equal(cell([on(ROBBERY, '2026-03-11', gone), on(THEFT, '2026-04-20', gone)]), 'Entered by charge');
  assert.equal(cell([on(ROBBERY, '', gone)], whole), 'Aug 10, 2026');
  assert.equal(cell([on(ROBBERY, '', gone)]), 'Not entered');
  /* The side that is open. */
  const offer = { ...whole, offer: [{ ...on(THEFT, '2026-10-01'), uid: 'o1' }] };
  assert.equal(cell([on(ROBBERY)], offer), 'Aug 10, 2026');
  assert.equal(cell([on(ROBBERY)], { ...offer, side: 'offer' }), 'Oct 1, 2026');
});

/* ---- one way to a PDF ---- */
test('a PDF is made from the case alone: no older view can reach it, and the client summary is not made while it waits', async () => {
  const right = given([on(ROBBERY, BEFORE)], { dates: { sentencing: SECOND } }),
    wrong = { ...right, dates: { sentencing: '2026-01-10' } },
    /* In the order of the pages, as pages() reads them. */
    words = doc =>
      flat(
        [...doc.said]
          .sort((a, b) => a.page - b.page)
          .map(t => t.s)
          .join(' '),
      );
  assert.equal(R.reportOf.length, 3, 'the kind, the case and the moment, and no view');
  for (const kind of ['client', 'short', 'full']) {
    /* The view of the case before the change is there, as after a change in another window. */
    M.caseView(right);
    const made = R.reportOf(kind, wrong);
    assert.doesNotMatch(words(await made.pdf()), OF_ROBBERY, kind);
    assert.doesNotMatch(flat(JSON.stringify(made.view)), OF_ROBBERY, kind);
    const fits = R.reportOf(kind, right);
    assert.equal(words(await fits.pdf()), (await pages(kind, right)).join(' '), kind);
    assert.match(flat(JSON.stringify(fits.view.figures)), OF_ROBBERY, kind);
  }
  const undated = given([on(ROBBERY)]),
    waits = R.reportOf('client', undated);
  assert.deepEqual(waits, { waits: Output.clientWaits(undated) });
  assert.match(waits.waits.text, /^The client summary waits for the date of the offense\./);
  /* The lawyer's reports do not wait. */
  for (const kind of ['short', 'full']) assert.ok(R.reportOf(kind, undated).pdf, kind);
  assert.equal(R.reportOf('client', given([on(ROBBERY, BEFORE, { outcome: 'withdrawn' })])), null);
});
test('no screen takes the maker of a PDF or of its preview, which both ask for a view', () => {
  const files = fs
    .readdirSync('src/app', { recursive: true })
    .filter(f => /\.(?:jsx?|mjs)$/.test(f))
    .filter(f => /import[^;]*\b(?:buildReport|outputOf)\b/.test(fs.readFileSync('src/app/' + f, 'utf8')));
  assert.deepEqual(files, ['report.js']);
});
