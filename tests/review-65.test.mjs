/* Days, stored cases and the first page of a report, read with whole made-up cases on December 29, 2026: a mandatory minimum that moved without a window, a charge that waits for its date, a table of figures that was pushed off page one, and sentences that did not fit the case they stood in.
   tests/fixtures/stored-0.4.1.json holds what version 0.4.1 stored, so the earlier side of each window is its own. The new side was worked out by hand: 42 Pa.C.S. § 9714(a)(1) (ten years with one earlier crime of violence), § 9718.2(a)(1) (25 years with one earlier listed sexual offense), 18 Pa.C.S. §§ 1101, 1103 and 1104 (fines and maximums by grade), 204 Pa. Code § 303a.14 (matrix). */
import fs from 'node:fs';
import { test, assert, M, server, done, flat, charge, caseOf, pages } from './review/kit.mjs';
import { reader } from '../tools/words.mjs';
test.after(done);
const app = await reader(server),
  Saved = await server.ssrLoadModule('/src/app/saved.js'),
  Law = await server.ssrLoadModule('/src/app/currency.js'),
  stored = JSON.parse(fs.readFileSync('tests/fixtures/stored-0.4.1.json', 'utf8')).cases,
  BLANK = { id: 'blank', label: '', prs: null, profile: {}, offer: null, side: 'charged', charges: [], updated: 0 },
  /* What the window says that opens over a stored case, or nothing where no window opens. older: with a day from before the guidelines in the place of the one to come. That is a real day, so the earlier figures are shown beside the new ones. */
  OLDER = '2023-12-31',
  windowOf = (name, older) => {
    const was = structuredClone(stored[name]);
    if (older)
      was.charges.filter(x => x.facts.offenseDate === '2027-03-01').forEach(x => (x.facts.offenseDate = OLDER));
    const c = Saved.opened(was, BLANK);
    return c.before ? flat(app.screen('Waiting', c, { waiting: 'review' }, {}).seen.join(' ')) : '';
  },
  NOW = '2026-12-29T12:00',
  make = (list, o = {}) =>
    caseOf(
      list.map(([id, facts = {}, more = {}]) =>
        typeof id === 'object'
          ? { ...charge(430, facts), spec: id, own: null, ...more }
          : { ...charge(id, facts), own: null, ...more },
      ),
      { prs: '0', prsBasis: 'record', now: NOW, ...o },
    ),
  times = (t, re) => (t.match(new RegExp(re.source, re.flags + 'g')) || []).length,
  ROBBERY = 420, // § 3701(a)(1)(v), F-1, OGS 9
  THEFT = 430, // § 3921(a), F-3, OGS 8
  FIREARM = 425, // § 3921(a), a firearm, F-2, OGS 12
  ASSAULT = 85, // § 2701(a)(1), M-2
  AGG = 98, // § 2702(a)(1), F-1
  BURGLARY = 393, // § 3502(a)(1), F-1
  POSSESSION = 1503, // 35 P.S. § 780-113(a)(16)
  DELIVERY = 1527; // 35 P.S. § 780-113(a)(30)

/* ---- the window over a stored case ---- */
test('a stored case whose mandatory minimum moved opens the window and names both figures, in either order of the charges', () => {
  /* § 9714(a)(1): one earlier crime of violence, at least ten years. § 9718.2(a)(1): one earlier listed sexual offense, at least 25 years. The earlier figures are § 9718(a)(3), ten years for § 3121(c) and five for § 3125(a)(7), or no figure at all. */
  for (const [name, then, now] of [
    ['robbery, one ruling', 'Depends', 'None found, or 10 years as the court ruled'],
    ['rape and theft, one ruling', 'Depends', 'Depends, or 25 years as the court ruled'],
    ['theft and rape, one ruling', 'Depends', 'Depends, or 25 years as the court ruled'],
    ['rape of a child, one ruling', '10 years', '10 years, or 25 years as the court ruled'],
    ['aggravated indecent assault, one ruling', '5 years', '5 years, or 25 years as the court ruled'],
  ]) {
    const said = windowOf(name);
    assert.match(said, new RegExp(`Mandatory minimum Before ${then} Now ${now}`), name);
    assert.doesNotMatch(said, /No change to any charge/, name);
  }
  assert.match(windowOf('rape and theft, one ruling'), /No change: 2\. Theft by unlawful taking/);
  assert.match(windowOf('theft and rape, one ruling'), /No change: 1\. Theft by unlawful taking/);
});
test('a stored case without any change opens no window, and neither do other words for one figure', () => {
  for (const name of ['robbery', 'theft', 'rape of a child', 'theft and indecent assault', 'February 30'])
    assert.equal(windowOf(name), '', name);
  const same = structuredClone(stored['rape of a child']);
  assert.equal(same.shown.charged.counts[0].says.minimum, '10 years');
  same.shown.charged.counts[0].says.minimum = 'At least 10 years';
  assert.ok(!Saved.opened(same, BLANK).before);
});
test('a range that gains or loses probation with restrictive conditions is a change, although its months stay', () => {
  const was = structuredClone(stored.theft),
    says = was.shown.charged.counts[0].says;
  assert.equal(says.range, 'Minimum 1 to 4 months or RC');
  says.range = 'Minimum 1 to 4 months';
  const c = Saved.opened(was, BLANK);
  assert.ok(c.before, 'no window opens');
  const said = flat(app.screen('Waiting', c, { waiting: 'review' }, {}).seen.join(' '));
  assert.match(said, /Standard range Before Minimum 1 to 4 months Now Minimum 1 to 4 months or RC/);
  assert.doesNotMatch(said, /No change/);
});
test('where a charge only waits for its date, the window does not say that no rule was found', () => {
  const WHY =
    /The consequences are not compared, because this version lists none for a charge that it does not calculate\./;
  for (const name of ['day to come', 'day to come, with an offer']) {
    const said = windowOf(name);
    assert.match(said, /This charge has an offense date that is still to come\./, name);
    /* The earlier figures of a charge whose day cannot be right are not shown again, so “Before 20 years” no longer stands here. */
    assert.match(said, /The earlier totals count charge 1\. They stay with the case and are not shown/, name);
    assert.doesNotMatch(said, /20 years|3 to 6 months|Now Not calculated/, name);
    assert.equal(times(said, WHY), 1, name);
    assert.doesNotMatch(said, /No rule found|now leave out/, name);
  }
});
test('beside a charge that is counted, the window says which charge the totals leave out now', () => {
  /* What is left is the theft of a firearm: F-2, ten years and $25,000, with the robbery 30 years and $50,000. */
  for (const [name, left, stays] of [
    ['day to come, then a theft', 1, 2],
    ['a theft, then day to come', 2, 1],
  ]) {
    /* With the day to come, the earlier totals count a charge whose day cannot be right. So they are not shown, and no figure of the robbery is. */
    const held = windowOf(name);
    assert.match(held, new RegExp(`The totals and the lists now leave out charge ${left}\\.`), name);
    assert.match(
      held,
      new RegExp(`The earlier totals count charge ${left}\\. They stay with the case and are not`),
      name,
    );
    assert.doesNotMatch(held, /20 years|30 years|3 to 6 months|\$50,000|consequences are not compared/, name);
    /* With a real day the two totals stand beside each other. */
    const said = windowOf(name, OLDER);
    assert.match(said, new RegExp(`The totals and the lists now leave out charge ${left}\\.`), name);
    assert.match(said, /Maximum Before 20 years concurrent, 30 years consecutive Now 10 years/, name);
    assert.match(said, /Ordinary fines, added together Before Up to \$50,000 Now Up to \$25,000/, name);
    /* The fine of the charge that stays is one row and not a lost and a new one. */
    assert.match(
      said,
      new RegExp(
        `Fine: With a proven gain of more than \\$12,500 \\(charge ${stays}, § 1101\\(8\\)\\) Before Up to twice the gain on charges 1 and 2 Now Up to twice the gain`,
      ),
      name,
    );
    assert.equal(times(said, /With a proven gain/), 1, name);
    assert.doesNotMatch(said, /Now Not shown|Before Not shown|consequences are not compared/, name);
  }
});
test('a figure that the charge left in the totals does not have is not called “not calculated”', () => {
  /* Simple assault, M-2, score 7 and prior record score 0: the matrix has 24 months of probation and no range for a minimum. The maximum is two years, 18 Pa.C.S. § 1104(2). */
  for (const name of ['day to come, then an assault', 'an assault, then day to come']) {
    /* The earlier totals count the robbery, whose day cannot be right, so they are not shown. With a real day they are. */
    assert.doesNotMatch(windowOf(name), /20 years|22 years|3 to 6 months|Now Not shown/, name);
    const said = windowOf(name, OLDER);
    assert.match(said, /Guideline range for the minimum Before 3 to 6 months Now Not shown/, name);
    assert.match(said, /Maximum Before 20 years concurrent, 22 years consecutive Now 2 years/, name);
  }
});
test('a charge that ended without a conviction does not hide that the only one left waits for its date', () => {
  /* What the school or an insurer still asks about the withdrawn charge stays listed. The theft has no list at all, so nothing is compared. The last case has one charge, a withdrawn one with the day to come. */
  const WHY =
    /The consequences are not compared, because this version lists none for a charge that it does not calculate\./;
  for (const name of [
    'robbery withdrawn, then a theft with a day to come',
    'a theft with a day to come, then robbery withdrawn',
    'withdrawn, with a day to come',
  ]) {
    const said = windowOf(name);
    assert.equal(times(said, WHY), 1, name);
    assert.doesNotMatch(said, /No rule found|leave out/, name);
  }
});
test('the window does not say that the totals leave out a charge that was never in them', () => {
  /* A merged charge was in the lists alone. A withdrawn robbery brings none of the bans of a conviction, so beside a theft nothing in the lists moves. */
  for (const [name, id] of [
    ['robbery with a day to come merged, then a theft', 1],
    ['a theft, then robbery with a day to come merged', 2],
  ]) {
    const said = windowOf(name);
    assert.match(said, new RegExp(`The lists now leave out charge ${id}\\.`), name);
    assert.match(said, /Firearms Before Pennsylvania and federal bans; no license to carry Now Federal ban/, name);
    assert.doesNotMatch(said, /totals and the lists now leave out/, name);
  }
  assert.match(windowOf('robbery with a day to come withdrawn, then a theft'), /1\. Robbery/);
  assert.doesNotMatch(windowOf('robbery with a day to come withdrawn, then a theft'), /leave out/);
});
test('a new notice on a merged charge is named in the window, in either order of the charges', () => {
  /* The robbery is F-1 with score 9, the thefts are F-3 with score 8 and F-2 with score 12. */
  const both = windowOf('robbery merged into theft'),
    grade = windowOf('theft with robbery merged into it');
  assert.match(
    both,
    /New notice\. Charge 1 is marked as merged, but its grade \(F-1\) is higher than the grade of charge 2 \(F-3\)\./,
  );
  assert.match(
    both,
    /New notice\. Charge 1 is marked as merged, but its gravity score is higher than that of charge 2\./,
  );
  assert.match(
    grade,
    /New notice\. Charge 2 is marked as merged, but its grade \(F-1\) is higher than the grade of charge 1 \(F-2\)\./,
  );
  assert.equal(times(both, /New notice\./), 2);
  assert.equal(times(grade, /New notice\./), 1);
  /* The general rule on merger is no longer listed once every other charge is merged. That alone is nothing to look for, and no window. */
  for (const said of [both, grade]) assert.doesNotMatch(said, /rules about consequences changed/);
  assert.equal(windowOf('theft merged into robbery'), '');
});

/* ---- the client’s pages ---- */
const MAY_MERGE = /If some of these charges come from one act, they may count as one at sentencing\. Ask your lawyer\./,
  CONTEMPT = { own: 'pfa-contempt' },
  EARLY = '2026-02-01',
  LATE = '2026-09-01';
/* Which charges can merge at all is open for an attorney, so the client reads the line with its condition in every case with two charges, as in 0.4.1. A version of December 29 took it away for other days, separate events and contempt, which took a side. */
test('the client reads the line on charges that may count as one also for other days, separate events and contempt', async () => {
  for (const [name, list] of Object.entries({
    'two contempt cases': [[CONTEMPT], [CONTEMPT]],
    'a theft and contempt': [[THEFT], [CONTEMPT]],
    'three drives': [
      [1927, { event: 'A' }],
      [2014, { event: 'B' }],
      [2031, { event: 'C' }],
    ],
    'two days': [
      [ROBBERY, { offenseDate: EARLY }],
      [THEFT, { offenseDate: LATE }],
    ],
    'two days, the other way round': [
      [THEFT, { offenseDate: LATE }],
      [ROBBERY, { offenseDate: EARLY }],
    ],
  })) {
    const all = (await pages('client', make(list))).join(' ');
    assert.match(all, MAY_MERGE, name);
    assert.equal(times(all, /count as one/), times(all, MAY_MERGE), name);
  }
  assert.doesNotMatch((await pages('client', make([[THEFT]]))).join(' '), /count as one/, 'one charge');
});
test('where two charges can come from one act the sentence stays, with its condition', async () => {
  for (const [name, list] of Object.entries({
    'no day': [[ASSAULT], [AGG]],
    'one day of two': [[ROBBERY, { offenseDate: EARLY }], [THEFT]],
    'two of three on one day': [
      [ROBBERY, { offenseDate: EARLY }],
      [THEFT, { offenseDate: LATE }],
      [ASSAULT, { offenseDate: LATE }],
    ],
  })) {
    const all = await pages('client', make(list));
    assert.equal(times(all[0], MAY_MERGE), 1, name + ', page one');
    all.forEach((p, i) => assert.equal(times(p, /count as one/), times(p, MAY_MERGE), `${name}, page ${i + 1}`));
  }
});
test('a note for the lawyer on certain charges brings the client the same line, with its condition', async () => {
  /* 18 Pa.C.S. § 3502(d) for a burglary, and possession inside a delivery. The entries say other days or other events, so “Some of these charges may count as one” would promise too much. */
  for (const [name, list] of Object.entries({
    'burglary and a DUI on two days': [
      [BURGLARY, { offenseDate: EARLY }],
      [1927, { offenseDate: LATE }],
    ],
    'the same the other way round': [
      [1927, { offenseDate: LATE }],
      [BURGLARY, { offenseDate: EARLY }],
    ],
    'burglary and a DUI as two events': [
      [BURGLARY, { event: 'A' }],
      [1927, { event: 'B' }],
    ],
    'delivery and possession': [[DELIVERY], [POSSESSION]],
  })) {
    const all = await pages('client', make(list));
    assert.equal(times(all[0], MAY_MERGE), 1, name);
    all.forEach((p, i) => assert.equal(times(p, /count as one/), times(p, MAY_MERGE), `${name}, page ${i + 1}`));
  }
});
test('where every charge waits for its date, the client’s first page says why it has no numbers', async () => {
  const CHECK = 'Your lawyer has to check the date on the court papers.';
  for (const [name, state, why] of [
    [
      'a day to come',
      make([[ROBBERY, { offenseDate: '2027-03-01' }]]),
      `because the date entered for this charge has not come yet. ${CHECK}`,
    ],
    [
      'two charges and one day',
      make([[ROBBERY], [FIREARM]], { dates: { offense: '2027-03-01' } }),
      `because the date entered for charges 1 and 2 has not come yet. ${CHECK}`,
    ],
    [
      'no day on the calendar',
      make([[ROBBERY, { offenseDate: '2026-02-30' }]]),
      `because the date entered for this charge is not a real day. ${CHECK}`,
    ],
    [
      'one of each',
      make([
        [ROBBERY, { offenseDate: '2026-02-30' }],
        [FIREARM, { offenseDate: '2027-03-01' }],
      ]),
      `because the date entered for charge 2 has not come yet, and because the date entered for charge 1 is not a real day. ${CHECK}`,
    ],
    [
      'before the guidelines',
      make([[ROBBERY, { offenseDate: '2023-06-01' }]]),
      'because the day of the offense puts this charge outside this sheet. Ask your lawyer which law applies to that day.',
    ],
    [
      'the only charge of an offer',
      make([[THEFT]], {
        side: 'offer',
        offer: [{ ...charge(ROBBERY, { offenseDate: '2027-03-01' }), own: null, uid: 'o1' }],
      }),
      `has not come yet. ${CHECK}`,
    ],
  ]) {
    const [one] = await pages('client', state);
    assert.match(one, /The numbers in short.*There are no numbers here, because/, name);
    assert.ok(one.includes(why), `${name}: ${one.slice(one.indexOf('The numbers in short'))}`);
    assert.doesNotMatch(one, /numbers below|numbers are on the next page|numbers follow/i, name);
  }
});
test('a first page with numbers points to them as before', async () => {
  for (const list of [[[ROBBERY]], [[ROBBERY, { offenseDate: '2027-03-01' }], [FIREARM]]]) {
    const [one] = await pages('client', make(list));
    assert.match(one, /Others can change the numbers below\./);
    assert.doesNotMatch(one, /There are no numbers here/);
  }
});

/* ---- page one of the lawyer’s reports ---- */
/* Grade, score and maximum of each line. F-1 is 20 years, F-2 ten, F-3 seven, M-1 five and M-2 two (18 Pa.C.S. §§ 1103, 1104). A first general impairment is six months (75 Pa.C.S. § 3803). */
const PRINTS = {
    420: ['F-1', 9, '20 years'],
    430: ['F-3', 8, '7 years'],
    425: ['F-2', 12, '10 years'],
    286: ['M-2', 7, '2 years'],
    85: ['M-2', 7, '2 years'],
    98: ['F-1', 18, '20 years'],
    595: ['F-3', 7, '7 years'],
    1927: ['M', 4, '6 months'],
    2034: ['M-1', 9, '5 years'],
  },
  MERGED = { outcome: 'merged' },
  ARREST = { events: [{ id: 'a1', kind: 'arrest', at: '2026-09-01' }] },
  /* The offense comes after the arrest alone. After its own hearing or sentencing, as it was here before, it has no figure on page one or anywhere else (tests/legal-2-impossible-day.test.mjs). */
  LATER = { ...ARREST, dates: { offense: '2026-10-01', hearing: '2026-10-15', sentencing: '2026-10-20' } },
  /* The charges, the days, and how many notices the merged charge brings: one if its grade is higher than that of a charge that is counted, and one if its score is. */
  CROWDED = [
    [[[420, {}, MERGED], [430], [286]], {}, 2],
    [[[420, {}, MERGED], [430], [286]], { dates: { offense: '2026-08-10' } }, 2],
    [[[420, {}, MERGED], [430], [85], [595]], {}, 2],
    [[[98, {}, MERGED], [425], [430]], { ...ARREST, dates: { offense: '2026-10-01' } }, 2],
    [[[430, {}, MERGED], [425], [286]], LATER, 0],
    [[[420], [1927], [2034], [85]], { ...LATER, prs: '1' }, 0],
  ],
  HEAD = /Charge Guideline range for the minimum Mandatory minimum Maximum Fine/,
  /* Added by hand on December 30, 2026: without a day of the offense the head says what the figures under it assume. */
  HEAD_NO_DAY =
    /Charge \(assumes an offense on or after January 1, 2024\) Guideline range for the minimum Mandatory minimum Maximum Fine/;
for (const kind of ['short', 'full'])
  test(`the ${kind} report keeps the table of figures on page one, and what leaves that page stands whole on page two`, async () => {
    let kept = 0;
    for (const [list, o, told] of CROWDED)
      for (const order of [list, [...list].reverse()]) {
        const state = make(order, o),
          v = M.caseView(state),
          name = order.map(([id, , more]) => id + (more ? ' merged' : '')).join(', '),
          [one, two] = await pages(kind, state);
        assert.match(one, (o.dates || {}).offense ? HEAD : HEAD_NO_DAY, name);
        assert.doesNotMatch(one, /The figures are on page 2/, name);
        order.forEach(([id], i) => {
          const [grade, score, most] = PRINTS[id];
          assert.match(
            one,
            new RegExp(`${grade}, OGS ${score}, PRS ${state.prs} (?:(?!OGS).)*?\\b${most}`),
            `${name}: charge ${i + 1}`,
          );
        });
        kept++;
        /* Each notice stands once in full, and page one names what it is about. */
        const notices = v.notes.filter(n => n.merged).map(n => flat(n.text));
        assert.equal(notices.length, told, name);
        for (const t of notices) assert.equal((one + ' ' + two).split(t).length - 1, 1, `${name}: ${t}`);
        if (notices.length) assert.match(one, /marked as merged,? but/, name);
        if ((o.dates || {}).offense === '2026-10-01') {
          const FULL = /the day of the offense, October 1, 2026, is after the arrest on September 1, 2026/i;
          assert.equal(times(one + ' ' + two, FULL), 1, name);
          assert.equal(
            times(one, /the day of the offense(?:, October 1, 2026,| on charges? [\d, and]+)? is after/i),
            1,
            name,
          );
          assert.doesNotMatch(one, /the day of the offense, which is after/, name + ': the day is told once');
        }
      }
    assert.equal(kept, 12);
  });
test('a first page with room keeps the notice whole and has no second one behind it', async () => {
  const all = await pages('short', make([[ROBBERY, {}, MERGED], [THEFT]]));
  assert.match(
    all[0],
    /Charge 1 is marked as merged, but its grade \(F-1\) is higher than the grade of charge 2 \(F-3\)\./,
  );
  assert.match(all[0], HEAD_NO_DAY);
  assert.doesNotMatch(all.join(' '), /Notices in full/);
  assert.doesNotMatch((await pages('short', make([[ROBBERY], [THEFT]]))).join(' '), /Notices in full/);
});

test('the last look before a report tells the notices on a merged charge once too', async () => {
  const s = await app.surfaces(make([[ROBBERY, {}, MERGED], [THEFT]]));
  for (const k of ['short', 'full', 'client']) {
    const said = flat(s[`Before the ${k} report`].seen.join(' '));
    assert.equal(times(said, /Charge 1 is marked as merged, but its grade/), 1, k);
    assert.equal(times(said, /Charge 1 is marked as merged, but its gravity score/), 1, k);
    assert.doesNotMatch(said, /which (?:charge carries the sentence|range applies) after the merger \(/, k);
    assert.match(said, /Open in the figures: deadly weapon \(charges 1 and 2\)\. It can change a figure\./, k);
  }
});

/* ---- steps and changes that wait for a day ---- */
test('guns that were turned in while the day of the plea or verdict is missing: no page says it was in time or leaves the point out', async () => {
  const at = async (event, given) => {
      const s = await app.surfaces(
        make([[ASSAULT]], {
          profile: { gun: true, victim: 'spouse' },
          events: [{ id: 'e1', kind: 'conviction', at: event }],
          risks: { done: { 'gun-domestic': given } },
        }),
      );
      return k => flat(s[k].seen.join(' '));
    },
    LAWYER = ['Case', 'Case: gun-domestic', 'Charge detail 1', 'Short report', 'Full report'],
    OPEN =
      /Turned in on December 21, 2026\. The day of the plea or verdict is not entered, so the app cannot say whether this was within 24 hours\./,
    CLIENT =
      /This has been done\. The day of your plea or the verdict is not on this page\. Ask your lawyer whether this was done in time\. Keep the proof\./,
    none = await at('', '2026-12-21'),
    late = await at('2026-12-10', '2026-12-21'),
    inTime = await at('2026-12-21T09:00', '2026-12-21T15:00');
  for (const k of LAWYER) assert.match(none(k), OPEN, k);
  assert.match(none('Client report'), CLIENT);
  /* From December 10 the 24 hours ended on December 11 at the latest. */
  for (const k of LAWYER) {
    assert.match(late(k), /Turned in on December 21, 2026, after the time had ended/, k);
    assert.doesNotMatch(late(k), /cannot say whether this was within 24 hours/, k);
  }
  assert.match(late('Client report'), /This was done after the time had ended\. Talk to your lawyer about it\./);
  assert.match(inTime('Case: gun-domestic'), /Turned in at 3:00 p\.m\. on December 21, 2026, in time\./);
  for (const read of [late, inTime]) assert.doesNotMatch(read('Client report'), CLIENT);
});
test('no page says that every change was compared while the offense date is still to come', async () => {
  const sheet = c => flat(app.screen('Currency', c, { tab: 'case' }, { onClose() {} }, true).seen.join(' ')),
    NONE = /Every known change that reaches this case was compared with the days entered\. None is open\./,
    WAITS = (who, it) =>
      new RegExp(
        `${who} an offense date that is still to come\\. Until it is corrected, no change in the law is compared for ${it}\\.`,
      ),
    AHEAD = { offenseDate: '2027-03-01' },
    PAST = { offenseDate: '2026-06-01' };
  for (const [name, state, line] of [
    ['one charge', make([[ROBBERY, AHEAD]]), WAITS('This charge has', 'it')],
    [
      'the day of the case',
      make([[ROBBERY], [FIREARM]], { dates: { offense: '2027-03-01' } }),
      WAITS('Charges 1 and 2 have', 'them'),
    ],
    [
      'the first of two',
      make([
        [ROBBERY, AHEAD],
        [FIREARM, PAST],
      ]),
      WAITS('Charge 1 has', 'it'),
    ],
    [
      'the second of two',
      make([
        [FIREARM, PAST],
        [ROBBERY, AHEAD],
      ]),
      WAITS('Charge 2 has', 'it'),
    ],
    /* Two changes for a DUI go by the day of sentencing and of the offense. */
    [
      'a DUI with the day of sentencing',
      make([[2034, AHEAD]], { dates: { sentencing: '2026-12-22' } }),
      WAITS('This charge has', 'it'),
    ],
  ]) {
    assert.doesNotMatch(sheet(state), NONE, name);
    assert.match(sheet(state), line, name);
    for (const kind of ['short', 'full'])
      assert.equal(times((await pages(kind, state)).join(' '), line), 1, `${name}, ${kind}`);
    /* In the list of changes no charge that waits is said to lie where the app holds the law, by whatever day a change goes. */
    const v = M.caseView(state),
      wait = v.views.filter(Law.isEarly).map(x => x.id),
      on = Law.currencyOf(state, v).touching.flatMap(t => t.at.filter(a => wait.includes(a.id)));
    assert.ok(on.length > 0 && on.every(a => a.state === 'early'), name);
  }
  assert.equal(Law.STANDS.early, 'Not compared, because the offense date is still to come.');
  /* A day that has passed settles them all. A day that is on no calendar stays a day that is not entered. */
  assert.match(sheet(make([[ROBBERY, PAST]])), NONE);
  assert.doesNotMatch(sheet(make([[ROBBERY, PAST]])), /still to come/);
  assert.match(sheet(make([[ROBBERY, { offenseDate: '2026-02-30' }]])), /Not entered: the day of the offense\./);
});
