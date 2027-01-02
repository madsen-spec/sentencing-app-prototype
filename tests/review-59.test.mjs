/* The days of a case and the counts that merge. Every expected figure was worked out by hand from the statute, the printed matrix (204 Pa. Code § 303a.6) or a rule that the app itself prints. How it comes out stands beside it. */
import {
  test,
  assert,
  server,
  M,
  rules,
  done,
  flat,
  strings,
  charge,
  caseOf,
  everywhere,
  pages,
  nowhere,
  row,
} from './review/kit.mjs';
const { dayCheck } = await server.ssrLoadModule('/src/app/currency.js'),
  { firstChecks } = await server.ssrLoadModule('/src/app/paper.js'),
  { outputOf } = await server.ssrLoadModule('/src/app/output.js'),
  { notInTotals } = await server.ssrLoadModule('/src/app/ended.js');
test.after(done);

/* ---- a conviction that came after the act ---- */
/* 42 Pa.C.S. § 9799.14(d)(16) as the app states it (rules/registration.json): “There must be an act, a conviction and then a later act.” The act here is of August 12, 2026. A conviction of October 1, 2026 came after it, so by that rule it cannot be the earlier one. A conviction of April 1, 2016 can be. */
const INDECENT = 286, // § 3126(a)(1), Tier I
  ACT = '2026-08-12',
  prior = (id, convicted, o = {}) => ({
    id,
    kind: 'sexual',
    how: 'conviction',
    listed: 'yes',
    offense: '2015-06-01',
    convicted,
    sentenced: convicted,
    confined: 'yes',
    released: '',
    strike: '',
    event: 'A',
    admitted: '',
    ...o,
  }),
  history = (list, o = {}) => ({
    violent: 'none',
    sexual: 'some',
    dui: 'none',
    older: 'none',
    list,
    notice: { violent: '', sexual: '' },
    ruling: { violent: '', sexual: '' },
    ...o,
  }),
  /* The day of the act stands with the charge or for the whole case. Both have to read the same. */
  indecent = (list, o, own = true) =>
    caseOf([charge(INDECENT, own ? { offenseDate: ACT } : {})], {
      dates: own ? {} : { offense: ACT },
      history: history(list, o),
    }),
  LIFE = 'reg-prior-lifetime',
  THREE = 'sexprob-prior',
  REPEAT = 'sexrepeat',
  shown = s => M.caseView(s).consequences.map(m => m.rule.id),
  LATER = '2026-10-01',
  EARLIER = '2016-04-01';

test('later conviction: an entered conviction that came after the act leaves out registration for life and the added probation, as it does § 9718.2', async () => {
  for (const own of [true, false]) {
    const s = indecent([prior('a', LATER)], {}, own),
      ids = shown(s);
    for (const id of [LIFE, THREE, REPEAT]) assert.ok(!ids.includes(id), `${id} is still open`);
    /* What does not turn on an earlier conviction stays: a Tier I offense and the assessment. */
    assert.ok(ids.includes('svp-designation'), 'the assessment is gone');
    const said = await everywhere(s);
    /* The Full report keeps the rule with the reason that left it out, and its citation. */
    assert.match(
      said.full,
      /Registration for life if there is an earlier Tier I or II conviction\. No earlier conviction that you entered came before this offense\. 42 Pa\.C\.S\. § 9799\.14\(d\)\(16\)\./,
    );
    assert.match(
      said.full,
      /Three added years of consecutive probation if Tier III applies\. No earlier conviction that you entered came before this offense\. You answered that there is none under the older registration law\. 42 Pa\.C\.S\. § 9799\.14\(d\)\(16\), \(17\)\./,
    );
    nowhere({ client: said.client }, /another crime that required registration/, 'a rule that is ruled out');
  }
});
test('later conviction: an earlier one, one of the same day, one without a day and a court ruling keep the question open', () => {
  const open = (list, o, why) => {
    const ids = shown(indecent(list, o));
    for (const id of [LIFE, THREE]) assert.ok(ids.includes(id), `${why}: ${id} is gone`);
  };
  open([prior('a', EARLIER)], {}, 'an earlier conviction');
  open([prior('a', ACT)], {}, 'which came first on one day is not known');
  open([prior('a', '')], {}, 'no day of conviction');
  open([prior('a', LATER)], { ruling: { violent: '', sexual: 'one' } }, 'the ruling counts one');
  /* One of two is enough, and which one was entered first says nothing. */
  open([prior('a', LATER), prior('b', EARLIER)], {}, 'the later one first');
  open([prior('b', EARLIER), prior('a', LATER)], {}, 'the earlier one first');
  /* Without the day of the act nothing can be set against it. */
  const s = caseOf([charge(INDECENT)], { dates: {}, history: history([prior('a', LATER)]) });
  assert.ok(shown(s).includes(LIFE), 'no day of the act');
});
test('later conviction: the older registration law is a question of its own', () => {
  /* § 9799.14(d)(17) names one conviction under § 9799.55. The list of listed convictions says nothing about it, so it stays open, and so does the probation that rests on either. */
  const ids = shown(indecent([prior('a', LATER)], { older: '' }));
  assert.ok(!ids.includes(LIFE));
  assert.ok(ids.includes('reg-prior-older'));
  assert.ok(ids.includes(THREE));
});

/* ---- the day of the offense ---- */
/* Robbery § 3701(a)(1)(v), drug-related, is a first-degree felony with gravity score 9: up to 20 years, 18 Pa.C.S. § 1103(1), and 3 to 6 months at a prior record score of 0. Theft of a firearm, § 3921(a), is a second-degree felony with gravity score 12: up to 10 years, § 1103(2), and 9 to less than 12 months. Both ranges are read off the printed matrix, 204 Pa. Code § 303a.6, rows 9 and 12, first column. */
const ROBBERY = 420,
  THEFT = 425,
  NOW = '2026-12-24T09:00',
  TOMORROW = '2026-12-25',
  LAWYER = ['short', 'full'],
  given = (charges, o = {}) => caseOf(charges, { prs: '0', prsBasis: 'record', now: NOW, ...o }),
  on = (id, day, more) => charge(id, day ? { offenseDate: day } : {}, more),
  figure = (s, key, side) => {
    const r = row(M.caseView(s, side), key);
    return r && flat(r.both || r.together);
  },
  counted = (s, side) => M.caseView(s, side).totals.counted,
  ASK = 'Check the original document. No range or total that depends on this date is available.';

test('future day: a day of offense after today withholds every figure of the charge, whether it stands with the charge or for the whole case', async () => {
  for (const own of [true, false]) {
    const s = own ? given([on(ROBBERY, '2027-03-01')]) : given([on(ROBBERY)], { dates: { offense: '2027-03-01' } }),
      v = M.caseView(s),
      x = v.views[0],
      said = await everywhere(s),
      why = `This charge has an offense date that is still to come. ${ASK} The entry${
        own ? '' : ' for the whole case'
      } is March 1, 2027.`;
    assert.equal(x.range, null);
    assert.deepEqual(v.totals.counted, []);
    assert.equal(flat(x.row.none.text), why);
    assert.equal(x.row.none.stop, 'Offense date still to come');
    /* Charge detail, Court view and the reports have the reason, and none of them the maximum of a first-degree felony. */
    for (const k of ['detail', ...LAWYER]) assert.ok(said[k].includes(why), k);
    for (const k of LAWYER) assert.doesNotMatch(said[k], /20 years/, k);
    assert.equal(x.max, 'Not shown');
    /* The notice ahead of the totals on Case and Court view. */
    assert.ok(
      v.notes.some(n => n.closed && flat(n.text).startsWith('Charge 1 has an offense date that is still to come.')),
    );
    assert.match(
      said.client,
      /The date entered for this charge has not come yet, so it cannot be right\. No figure is given for it, and it is not counted anywhere on this sheet\. Your lawyer has to check the date on the court papers\./,
    );
    nowhere({ client: said.client }, /20 years|Check the original document|3 to 6 months/, 'the client reads');
  }
});
test('future day: beside another charge the totals leave it out, in either order, and say so to the lawyer and to the client', async () => {
  for (const first of [true, false]) {
    const late = on(ROBBERY, '2027-03-01'),
      sure = on(THEFT, '2026-06-01'),
      s = given(first ? [late, sure] : [sure, late]),
      n = first ? 1 : 2,
      said = await everywhere(s);
    /* Only the theft is left: 10 years, not the 20 of the robbery or 30 for both. */
    assert.deepEqual(counted(s), [3 - n]);
    assert.equal(figure(s, 'maximum'), '10 years');
    assert.equal(figure(s, 'range'), '9 to less than 12 months');
    const why = `Charge ${n} has an offense date that is still to come. ${ASK} The totals and the lists leave it out.`;
    for (const k of ['totals', ...LAWYER]) assert.ok(said[k].includes(why), k);
    assert.equal(
      flat(notInTotals(M.caseView(s))),
      `Not in the totals: charge ${n} (its offense date is still to come).`,
    );
    assert.match(
      said.client,
      new RegExp(`Charge ${n} is not counted on this sheet, because the date entered for it has not come yet\\.`),
    );
  }
});
test('future day: an offer with such a day is not compared with the charges as filed', async () => {
  const s = given([on(THEFT, '2026-06-01')], { offer: [{ ...on(ROBBERY, '2027-03-01'), uid: 'o1' }] });
  assert.equal(
    flat(M.compareView(s).empty),
    'In the offer, charge 1 is not calculated, because its offense date is still to come. The figures would leave that out, so the two sides are not compared.',
  );
  assert.match(
    (await everywhere(s)).client,
    /This sheet does not compare the offer with the charges as filed, because the date entered for a charge has not come yet\./,
  );
  assert.deepEqual(counted(s, 'offer'), []);
  assert.equal(figure(s, 'maximum', 'charged'), '10 years');
});
test('future day: today is a day an offense can have, and a case that is opened later has its figures', () => {
  assert.equal(figure(given([on(ROBBERY, '2026-12-24')]), 'maximum'), '20 years');
  /* The same saved case, one minute before midnight and right after it, by the clock in Pennsylvania. At 11:59 p.m. it is already the 25th in universal time. */
  assert.deepEqual(counted(given([on(ROBBERY, TOMORROW)], { now: '2026-12-24T23:59' })), []);
  const s = given([on(ROBBERY, TOMORROW)], { now: '2026-12-25T00:00' });
  assert.equal(figure(s, 'maximum'), '20 years');
  assert.equal(figure(s, 'range'), '3 to 6 months');
});
test('future day: without a fixed day the clock in Pennsylvania decides, not the zone of the device', t => {
  /* 4:30 a.m. on December 30 in universal time is 11:30 p.m. on December 29 in Pennsylvania, five hours behind in winter. */
  t.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 11, 30, 4, 30) });
  const s = day => given([on(ROBBERY, day)], { now: undefined });
  assert.equal(figure(s('2026-12-29'), 'maximum'), '20 years');
  assert.deepEqual(counted(s('2026-12-30')), []);
});
test('future day: a device whose clock stands before the check of this copy takes no figures from an offense before that check', () => {
  /* The copy was checked on December 23, 2026, so an offense of June 2026 is past whatever the device says. */
  assert.equal(figure(given([on(ROBBERY, '2026-06-01')], { now: '2025-01-05T09:00' }), 'maximum'), '20 years');
});
test('future day: a hearing and a sentencing that are still to come are no fault', async () => {
  const s = given([on(ROBBERY, '2026-06-01')], { dates: { hearing: '2027-02-01', sentencing: '2027-04-01' } }),
    v = M.caseView(s);
  assert.equal(figure(s, 'maximum'), '20 years');
  assert.ok(!v.notes.some(n => n.closed));
  nowhere(await everywhere(s), /still to come|is after the|after sentencing on/, 'a hearing ahead');
});
test('future day: the field stops at the entry, and a notice that an arrest started does not wait for it', () => {
  const s = given([on(ROBBERY)]),
    words =
      'March 1, 2027 is still to come, so it cannot be the day of the offense. Check the original document, then enter the day.';
  for (const uid of [undefined, 'c1', '']) {
    const n = dayCheck('2027-03-01', s, uid);
    assert.equal(flat(n.text), words);
    assert.equal(n.stop, true);
    assert.equal(dayCheck('2026-12-24', s, uid), null);
    assert.equal(dayCheck('', s, uid), null);
  }
  const ids = day => M.hitsOf(given([on(ROBBERY, day)])).flatMap(h => h.rules);
  assert.deepEqual(ids('2027-03-01'), ids(''));
  assert.equal(M.hitsOf(given([on(ROBBERY, '2027-03-01')]))[0].offenseDate, '');
});

const event = (kind, at, o = {}) => ({ id: kind + at, kind, at, ...o }),
  passed = s => M.caseView(s).views.map(v => (v.passed ? flat(v.passed.text) : '')),
  KEPT = ' The figures use the day as it was entered.',
  ARREST = event('arrest', '2026-03-01T10:15');
test('after the arrest: the lawyer is told to check the day, and no figure changes', async () => {
  const s = given([on(ROBBERY, '2026-06-01')], { events: [ARREST] }),
    without = given([on(ROBBERY, '2026-06-01')]),
    v = M.caseView(s),
    why = `day of the offense, June 1, 2026, is after the arrest on March 1, 2026. Check both on the charging papers.${KEPT}`;
  assert.equal(figure(s, 'maximum'), '20 years');
  assert.equal(figure(s, 'range'), '3 to 6 months');
  assert.deepEqual(M.caseView(s).totals.rows, M.caseView(without).totals.rows);
  assert.deepEqual(passed(s), ['The ' + why]);
  /* Case and the totals of Court view, then Charge detail and the page of the charge in Court view, which print the same marks. */
  for (const open of [true, false])
    assert.ok(
      firstChecks(s, v, { open })
        .map(flat)
        .includes('The ' + why),
    );
  assert.ok(M.notesOnPage(v.views[0]).marks.some(n => flat(n.text) === 'The ' + why));
  assert.ok(
    outputOf('full', s, v)
      .pressing.map(flat)
      .includes('The ' + why),
    'the preview of a report',
  );
  const said = await everywhere(s);
  for (const k of ['detail', ...LAWYER]) assert.ok(said[k].includes('The ' + why), k);
  nowhere({ client: said.client }, /after the arrest/, 'the client reads');
  assert.match(said.client, /Your lawyer still has to check: [^.]*the date of the offense/);
});
test('after the arrest: an earlier day, the day itself and an entry that is no day bring nothing', () => {
  for (const [day, at] of [
    ['2026-02-28', '2026-03-01T10:15'],
    ['2026-03-01', '2026-03-01T00:05'],
    ['2026-06-01', '2026-02-30'],
    ['2026-06-01', ''],
  ])
    assert.deepEqual(passed(given([on(ROBBERY, day)], { events: [event('arrest', at)] })), [''], `${day}, ${at}`);
  assert.deepEqual(passed(given([on(ROBBERY)], { events: [ARREST] })), [''], 'no day of offense');
  /* A complaint or a summons can come first, so the app compares only the days that end a case or start it with an arrest. */
  assert.deepEqual(passed(given([on(ROBBERY, '2026-06-01')], { events: [event('complaint', '2026-03-01')] })), ['']);
});
test('after the arrest: of two arrests the last one counts, in either order', () => {
  const two = [ARREST, event('arrest', '2026-07-01T10:00')];
  for (const events of [two, [...two].reverse()]) {
    assert.deepEqual(passed(given([on(ROBBERY, '2026-06-01')], { events })), [''], 'it can belong to the second');
    assert.match(
      passed(given([on(ROBBERY, '2026-08-01')], { events }))[0],
      /is after the arrest on July 1, 2026\. Check both/,
    );
  }
});
/* No offense comes after its own plea or sentence, so the words stand in place of the figures now and no longer beside them (tests/legal-2-impossible-day.test.mjs). An arrest alone still brings the warning above. */
const held = (s, side) => M.caseView(s, side).views.map(v => (v.row.none ? flat(v.row.none.text) : ''));
test('after the plea or the sentence: each day that was entered for the case is named, in one order', async () => {
  const at = (dates, events) => held(given([on(ROBBERY, '2026-06-01')], { dates, events }))[0],
    LEAD = 'The day of the offense, June 1, 2026, is after ',
    TAIL =
      ' Check the days on the court papers. No range or total that depends on this date is available until one of the days is corrected.';
  assert.equal(at({ hearing: '2026-05-01' }), `${LEAD}the plea hearing on May 1, 2026.${TAIL}`);
  assert.equal(at({ sentencing: '2026-05-05' }), `${LEAD}sentencing on May 5, 2026.${TAIL}`);
  assert.equal(at({}, [event('sentence', '2026-05-05')]), `${LEAD}sentencing on May 5, 2026.${TAIL}`);
  assert.equal(at({}, [event('conviction', '2026-05-02')]), `${LEAD}the plea or verdict on May 2, 2026.${TAIL}`);
  const all = [event('sentence', '2026-05-05'), event('conviction', '2026-05-02'), ARREST];
  for (const events of [all, [...all].reverse()])
    assert.equal(
      at({}, events),
      `${LEAD}the arrest on March 1, 2026; the plea or verdict on May 2, 2026; and sentencing on May 5, 2026.${TAIL}`,
    );
  assert.equal(at({ hearing: '2026-07-01', sentencing: '2026-06-01' }), '', 'a later day and the same day');
});
test('after the plea or the sentence: a result that was entered for one charge says nothing about another', () => {
  /* The plea was on charge 1 alone, as filed. The offer holds the same charge under the same number. */
  const s = given([on(ROBBERY, '2026-06-01'), on(THEFT, '2026-06-01')], {
    events: [event('conviction', '2026-05-02', { counts: ['c1'] })],
    offer: [
      { ...on(ROBBERY, '2026-06-01'), uid: 'o1' },
      { ...on(THEFT, '2026-06-01'), uid: 'o2' },
    ],
  });
  for (const side of ['charged', 'offer']) assert.deepEqual(held(s, side).map(Boolean), [true, false], side);
});
test('after the arrest: charges with one day are told together, and one with another day apart', () => {
  const s = given([on(ROBBERY), on(THEFT), on(ROBBERY, '2026-01-05')], {
    dates: { offense: '2026-06-01' },
    events: [ARREST],
  });
  assert.ok(
    firstChecks(s, M.caseView(s))
      .map(flat)
      .includes(
        `Charges 1 and 2: the day of the offense, June 1, 2026, is after the arrest on March 1, 2026. Check both on the charging papers.${KEPT}`,
      ),
  );
});
test('after the arrest: the field says it for the charge and for the whole case', () => {
  const s = given([on(ROBBERY), on(THEFT)], { events: [ARREST] });
  for (const uid of ['c1', undefined])
    assert.deepEqual(dayCheck('2026-06-01', s, uid), {
      text: 'This day is after the arrest on March 1, 2026. Check both on the charging papers.',
    });
  assert.equal(dayCheck('2026-03-01', s, 'c1'), null);
});

/* ---- a count that merged although it is the higher one ---- */
/* 42 Pa.C.S. § 9765, as the app prints it (rules/sentencing.json, merger-general): “When they merge, the court sentences only on the higher graded offense.” The robbery is F-1 and the theft F-2, so a sentence on the theft alone does not fit that rule. The robbery has the lower score, 9 against 12, and which of the two ranges then counts is left to counsel. */
const MERGED = { outcome: 'merged' },
  ROBBERY_2 = 2365, // § 3701(a)(1)(iv), F-2, OGS 11: 7 to 10 months at a score of 0, row 11 of the matrix
  THEFT_3 = 430, // § 3921(a), over $2,000 to $25,000, F-3, OGS 8
  DAY = '2026-06-01',
  pair = (a, b, turned) => (turned ? given([b, a]) : given([a, b])),
  merged = (s, side) => M.caseView(s, side).notes.filter(n => n.merged),
  GRADE = (n, rest) =>
    `Charge ${n} is marked as merged, but its grade (F-1) is higher than the grade of ${rest}. When charges merge, the court sentences only on the higher graded offense. The totals leave charge ${n} out, so they may be too low. Check which charge should be marked.`,
  SCORE = (n, m) =>
    `Charge ${n} is marked as merged, but its gravity score is higher than that of charge ${m}. Charge ${n}: gravity score 12, standard range 9 to less than 12 months. Charge ${m}: gravity score 9, standard range 3 to 6 months. The totals do not use the range of charge ${n}. Which range applies after the merger is open and for an attorney.`,
  PART = 'One of your charges was marked as part of another charge for the sentence, ';

test('merged, higher grade: the totals keep their figures, and every page for the lawyer says that they may be too low', async () => {
  for (const turned of [false, true]) {
    const s = pair(on(ROBBERY, DAY, MERGED), on(THEFT, DAY), turned),
      [n, m] = turned ? [2, 1] : [1, 2],
      v = M.caseView(s),
      why = GRADE(n, `charge ${m} (F-2)`),
      said = await everywhere(s);
    /* The theft alone, as before. */
    assert.deepEqual(counted(s), [m]);
    assert.equal(figure(s, 'maximum'), '10 years');
    assert.equal(figure(s, 'range'), '9 to less than 12 months');
    assert.deepEqual(
      merged(s).map(x => [flat(x.text), x.cite, x.closed]),
      [[why, '42 Pa.C.S. § 9765', true]],
    );
    /* Page one of each report has it above the figures, once. */
    for (const kind of LAWYER) {
      const [first] = await pages(kind, s),
        at = first.indexOf(why + ' 42 Pa.C.S. § 9765.');
      assert.ok(at > 0 && at < first.indexOf('9 to less than 12 months'), kind);
      assert.equal(said[kind].split(why).length, 2, kind);
    }
    assert.ok(outputOf('full', s, v).pressing.map(flat).includes(why));
    const [sheet] = [said.client];
    assert.ok(
      sheet.includes(
        `The numbers on this sheet may be too low. ${PART}but it is the more serious one. Your lawyer has to check that.`,
      ),
    );
    nowhere({ client: sheet }, /higher graded|§ 9765|marked as merged/, 'the client reads');
  }
});
test('merged, higher score: both scores and both ranges stand beside the total, and none of them is chosen', async () => {
  for (const turned of [false, true]) {
    const s = pair(on(ROBBERY, DAY), on(THEFT, DAY, MERGED), turned),
      [n, m] = turned ? [1, 2] : [2, 1],
      why = SCORE(n, m),
      said = await everywhere(s);
    /* The robbery alone, as before. */
    assert.deepEqual(counted(s), [m]);
    assert.equal(figure(s, 'maximum'), '20 years');
    assert.equal(figure(s, 'range'), '3 to 6 months');
    assert.deepEqual(
      merged(s).map(x => [flat(x.text), x.cite, x.closed]),
      [[why, '204 Pa. Code § 303a.2(a)(1)', true]],
    );
    for (const kind of LAWYER) {
      const [first] = await pages(kind, s),
        at = first.indexOf(why + ' 204 Pa. Code § 303a.2(a)(1).');
      assert.ok(at > 0 && at < first.indexOf('20 years'), kind);
    }
    assert.ok(
      said.client.includes(
        `The guideline range on this sheet may be too low. ${PART}and by itself it has a higher guideline range. Ask your lawyer which range counts.`,
      ),
    );
    nowhere({ client: said.client }, /gravity score (?:9|12)|§ 303a\.2|for an attorney/, 'the client reads');
  }
});
test('merged, higher score: without a prior record score there are two scores and no range, and the client reads nothing about one', () => {
  const s = given([on(ROBBERY, DAY), on(THEFT, DAY, MERGED)], { prs: null, prsBasis: '' }),
    [n] = merged(s);
  assert.match(
    flat(n.text),
    /Charge 2: gravity score 12, no range without a prior record score\. Charge 1: gravity score 9, no range without a prior record score\./,
  );
  assert.equal(n.client, undefined);
});
test('merged: the ordinary entry and two equal grades bring no notice on grade', () => {
  /* The lower grade with the lower score merges: F-3 with OGS 8 into F-2 with OGS 12. */
  assert.deepEqual(merged(given([on(THEFT, DAY), on(THEFT_3, DAY, MERGED)])), []);
  /* Two second-degree felonies. The one with the lower score is marked, then the one with the higher. */
  assert.deepEqual(merged(given([on(ROBBERY_2, DAY, MERGED), on(THEFT, DAY)])), []);
  const l = merged(given([on(ROBBERY_2, DAY), on(THEFT, DAY, MERGED)]));
  assert.deepEqual(
    l.map(n => n.merged),
    ['score'],
  );
  assert.match(flat(l[0].text), /gravity score 11, standard range 7 to 10 months/);
  /* A withdrawn count carries no sentence, so nothing is set against it. */
  assert.deepEqual(merged(given([on(ROBBERY, DAY, MERGED), on(THEFT, DAY, { outcome: 'withdrawn' })])), []);
});
test('merged beside several counts: a notice only where the count is higher than each of them, in any order', () => {
  const three = [on(ROBBERY, DAY, MERGED), on(THEFT, DAY), on(THEFT_3, DAY)],
    at = l => merged(given(l)).map(n => flat(n.text));
  assert.deepEqual(at(three), [GRADE(1, 'every charge in the totals')]);
  assert.deepEqual(at([...three].reverse()), [GRADE(3, 'every charge in the totals')]);
  /* It can have merged with the other first-degree felony, and nobody has said which count it was. */
  assert.deepEqual(at([on(ROBBERY, DAY, MERGED), on(THEFT, DAY), on(ROBBERY, DAY)]), []);
});
test('merged: DUI counts that the app keeps to one sentence bring no notice', () => {
  /* § 3802(c), second offense, M-1, and § 3802(a)(1), second offense, ungraded, from one drive. Nobody marked either as merged. */
  const s = given([on(1930, DAY, {}), on(2034, DAY, {})].map(c => ({ ...c, facts: { ...c.facts, event: 'A' } }))),
    v = M.caseView(s);
  assert.equal(v.totals.counted.length, 1, 'the app counts one of them');
  assert.deepEqual(merged(s), []);
});
test('merged: one grade is higher than another only where the two say so', () => {
  for (const [a, b, higher] of [
    ['F-1', 'F-2', true],
    ['F-2', 'F-1', false],
    ['F-2', 'F-2', false],
    ['F-3', 'M-1', true],
    ['M', 'Summary', true],
    ['F', 'M-1', true],
    ['Murder of 1st Degree', 'F-1', true],
    /* An ungraded felony has no place among the degrees. A footnote changes no grade. A maximum that a statute sets by itself is no grade. */
    ['F', 'F-2', false],
    ['F-1', 'F', false],
    ['F-3^1', 'F-3', false],
    ['18 Pa.C.S. § 1102(c)', 'F-2', false],
    ['F-1', 'Contempt', false],
  ])
    assert.equal(M.isHigher(a, b), higher, `${a} and ${b}`);
});
test('merged: the form that asks how a charge ended says it before Save', () => {
  const s = given([on(ROBBERY, DAY), on(THEFT, DAY)]),
    at = (uid, o) => M.ifMerged({ ...s, ...o }, uid).map(n => flat(n.text));
  assert.deepEqual(at('c1'), [GRADE(1, 'charge 2 (F-2)')]);
  assert.deepEqual(at('c2'), [SCORE(2, 1)]);
  assert.deepEqual(merged(s), [], 'nothing was changed');
  /* On the offer the form is about the charge of the offer. */
  const offer = [
    { ...on(ROBBERY, DAY), uid: 'o1' },
    { ...on(THEFT_3, DAY), uid: 'o2' },
  ];
  const [grade, score] = at('o1', { offer, side: 'offer' });
  assert.equal(grade, GRADE(1, 'charge 2 (F-3)'));
  /* Its score is higher as well, 9 against 8. */
  assert.match(score, /Charge 1: gravity score 9, .*Charge 2: gravity score 8, /);
});
test('merged: beside an offer each side has its own notice, and the client reads which numbers it is about', async () => {
  const s = given([on(ROBBERY, DAY), on(THEFT, DAY, MERGED)], {
      offer: [
        { ...on(ROBBERY, DAY, MERGED), uid: 'o1' },
        { ...on(THEFT, DAY), uid: 'o2' },
      ],
    }),
    x = M.compareView(s),
    said = await everywhere(s);
  assert.deepEqual(
    x.merged.map(n => [n.side, flat(n.text)]),
    [
      ['As charged.', SCORE(2, 1)],
      ['Offer.', GRADE(1, 'charge 2 (F-2)')],
    ],
  );
  for (const k of LAWYER) assert.ok(said[k].includes('Offer. ' + GRADE(1, 'charge 2 (F-2)')), k);
  assert.match(said.client, /The guideline range for the charges as filed may be too low\./);
  assert.match(said.client, /The numbers for the offer may be too low\./);
  /* The same notice on both sides stands once, without the name of a side. */
  const both = M.compareView({ ...s, offer: s.charges.map((c, i) => ({ ...c, uid: 'o' + i })) }).merged;
  assert.deepEqual(
    both.map(n => n.side),
    [''],
  );
});
