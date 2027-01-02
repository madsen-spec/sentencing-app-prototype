/* While the day of the offense is missing, every figure for the lawyer says what it takes for granted: “assumes an offense on or after January 1, 2024”. The guidelines in this app apply to an offense from that day on, 204 Pa. Code § 303a.2(a)(3). A line of the listing that began later or has ended has its own days in place of that one, because the general words would be false for it.
   Worked out by hand, never from the app:
   Printed matrix, 204 Pa. Code § 303a.14, at a prior record score of 1: score 7 is 1 to 4 months, score 8 is 2 to 5, score 9 is 4 to 7. At 3 it is 3 to 6 for score 7 and 4 to 7 for score 8.
   Line 1300, 35 P.S. § 780-113(a)(3), first offense: score 7, up to 1 year and $5,000, § 780-113(b).
   Line 430, 18 Pa.C.S. § 3921(a), an F-3: score 8, up to 7 years and $15,000, 18 Pa.C.S. §§ 1101(3), 1103(3).
   Both together: 2 to 5 months and 7 years if they run at the same time, 1 + 2 to 4 + 5 = 3 to 9 months and 1 + 7 = 8 years one after the other, fines of $20,000.
   The days of the lines are the first days of the acts that brought them: Acts 39 and 41 of 2023, February 12, 2024. Act 42 of 2023, July 1, 2024. Act 125 of 2024, December 28, 2024. Act 5 of 2025, August 26, 2025. Act 35 of 2025, September 5, 2025. Act 103 of 2024, September 16, 2025. Act 58 of 2025, December 22, 2025. Act 36 of 2026, July 20, 2026. Act 41 of 2026, September 18, 2026. Act 46 of 2026, December 17, 2026. An older line ends on the day before.
   The number of a DUI: an earlier matter counts for ten years before the present offense, 75 Pa.C.S. § 3806(b)(1). One of June 1, 2010 counts through June 1, 2020, one of June 1, 2015 through June 1, 2025, one of June 1, 2019 through June 1, 2029.
   Line 1930, general impairment, second offense: 5 days, up to 6 months, $300 to $2,500, 75 Pa.C.S. §§ 3803(a)(1), 3804(a)(2). Line 1927, the first offense: 6 months of probation and $300, § 3804(a)(1).
   Line 2034, the highest rate, second offense: 90 days, up to 5 years, §§ 3803(b)(4), 3804(c)(2).
   Every fact is made up. */
import {
  test,
  assert,
  server,
  M,
  list,
  Plea,
  charge,
  caseOf,
  flat,
  pages,
  everywhere,
  nowhere,
  done,
} from './review/kit.mjs';
import { reader } from '../tools/words.mjs';
const app = await reader(server),
  Spoken = await server.ssrLoadModule('/src/app/spoken.js'),
  Output = await server.ssrLoadModule('/src/app/output.js'),
  Checks = await server.ssrLoadModule('/src/app/checks.js'),
  Saved = await server.ssrLoadModule('/src/app/saved.js'),
  Priors = await server.ssrLoadModule('/src/engine/dui-lines.mjs'),
  { plusDays } = await server.ssrLoadModule('/src/engine/calendar.mjs'),
  { ownLines } = await server.ssrLoadModule('/src/engine/unlisted.mjs');
test.after(done);

const WORDS = 'assumes an offense on or after January 1, 2024',
  SAID = 'Assumes an offense on or after January 1, 2024.',
  ONE = 'Charge 1: assumes an offense on or after January 1, 2024.',
  ADVERT = 1300,
  THEFT = 430,
  /* No weapon and no gain, so nothing but the two lines has a figure. */
  PLAIN = { dw: 'no', gainStatus: 'none' },
  DAY = { offenseDate: '2025-03-04' },
  /* days: the facts of the two charges */
  two = (a = {}, b = {}, o = {}) => caseOf([charge(ADVERT, { ...PLAIN, ...a }), charge(THEFT, { ...PLAIN, ...b })], o),
  BACK = { onBack() {}, backLabel: 'Case' },
  lines = (name, state, patch = {}, props = {}, sheet = false) =>
    app.screen(name, state, { tab: 'case', ...patch }, props, sheet).seen.map(flat),
  seen = (...a) => lines(...a).join(' '),
  detail = (state, uid = 'c1') => seen('Detail', state, { open: { uid } }, BACK),
  /* The matrix opens on the first charge. Its line names the charges that stand in the open cell. */
  matrix = state => seen('Matrix', state, { tab: 'matrix' }),
  compare = state => seen('Compare', state, {}, { c: state, onClose() {} }, true),
  score = (state, to = '3') => seen('ScoreChange', state, { held: { 'score-ask': { to } } }, {}, true),
  preview = (kind, state) =>
    seen('Preview', state, {}, { x: Output.outputOf(kind, state, M.caseView(state)), pages: 1 }),
  offered = (a, b, o = {}) => ({
    ...two(a, {}, o),
    offer: [{ ...charge(THEFT, { ...PLAIN, ...b }), uid: 'o1' }],
  }),
  /* What stands between two marks of a text, so that the words are read in the block of their figure and nowhere else. */
  between = (t, from, to) => {
    const i = t.indexOf(from);
    assert.ok(i >= 0, `“${from}” is there`);
    const j = t.indexOf(to, i + from.length);
    assert.ok(j >= 0, `“${to}” comes after “${from}”`);
    return t.slice(i + from.length, j).trim();
  };
/* Every page for the lawyer, and what is read aloud. */
async function surfaces(state) {
  const v = M.caseView(state),
    out = {
      case: seen('Case', state),
      ...Object.fromEntries(M.listOf(state).map(x => ['charge ' + x.uid, detail(state, x.uid)])),
      court: seen('Court', state),
      matrix: matrix(state),
      score: score(state),
      ...(state.offer && { compare: compare(state) }),
      'read aloud': flat([...v.views.map(x => Spoken.sayRow(x, state)), Spoken.sayTotals(v)].join(' ')),
      preview: preview('short', state) + preview('full', state),
    };
  for (const kind of ['short', 'full']) out[kind] = (await pages(kind, state)).join(' ');
  return out;
}

/* ---- the words themselves ---- */
test('each line of the listing takes for granted only the days on which it was in force', () => {
  const words = {},
    put = (say, ...l) =>
      l.forEach(([a, b = a]) => {
        for (let i = a; i <= b; i++) words[i] = 'assumes an offense ' + say;
      });
  put('from January 1, 2024 through February 11, 2024', [212, 213]);
  put('on or after February 12, 2024', [2687, 2698]);
  put('from January 1, 2024 through June 30, 2024', [621], [2408]);
  put('on or after July 1, 2024', [2699, 2701]);
  put('from January 1, 2024 through December 27, 2024', [305], [2335]);
  put('on or after December 28, 2024', [2702, 2705]);
  put('on or after August 26, 2025', [2706, 2717]);
  put('on or after September 5, 2025', [2718, 2719]);
  put('from January 1, 2024 through September 15, 2025', [1762]);
  put('on or after September 16, 2025', [2720, 2721]);
  put('on or after December 22, 2025', [2722, 2725], [2727]);
  put('from December 22, 2025 through July 19, 2026', [2726]);
  put('on or after July 20, 2026', [2728]);
  put('from January 1, 2024 through September 17, 2026', [1030, 1078], [2544, 2549]);
  put('on or after September 18, 2026', [2729, 2762]);
  /* 76 lines that began later and 62 that ended. */
  assert.equal(Object.keys(words).length, 138);
  const of = e => M.assumes({ uid: 'c1', id: 1, row: { entry: e, facts: {} } }),
    wrong = list.filter(e => of(e) !== (words[e.id] || WORDS));
  assert.deepEqual(
    wrong.map(e => [e.id, of(e)]),
    [],
  );
  /* The app's own lines. On the three for driving while suspended for DUI the figures in front are the ones of Act 58 of 2025. */
  const own = {};
  ownLines().forEach(e => of(e) !== WORDS && (own[of(e)] ||= []).push(e.id));
  assert.deepEqual(
    Object.entries(own)
      .map(([k, l]) => [k, l.length])
      .sort(),
    [
      ['assumes an offense on or after December 17, 2026', 6],
      ['assumes an offense on or after December 22, 2025', 3],
      ['assumes an offense on or after September 18, 2026', 10],
    ],
  );
  assert.ok(own['assumes an offense on or after December 17, 2026'].every(id => id.startsWith('own:towing-')));
  assert.ok(own['assumes an offense on or after September 18, 2026'].every(id => id.startsWith('own:promoting-')));
  assert.deepEqual(own['assumes an offense on or after December 22, 2025'].sort(), [
    'own:suspended-alcohol-first',
    'own:suspended-dui-first',
    'own:suspended-dui-second',
  ]);
});
test('a charge entered by its score alone has the words, and a line that is only looked up has none', () => {
  /* Score 9 at 1 is 4 to 7 months. Nothing else is known of such a charge. */
  const state = caseOf([charge(0, PLAIN, { spec: { ogs: '9' } })]),
    v = M.caseView(state).views[0];
  assert.equal(v.row.entry, null);
  assert.equal(M.assumes(v), WORDS);
  assert.match(detail(state), new RegExp(`Standard range for the minimum[^.]* 4–7 months 4 to 7 months ${SAID}`));
  assert.match(seen('Court', state), /Offense date not entered/);
  /* The page of a line that stands in no case keeps its words as they were. */
  const look = seen(
    'Detail',
    caseOf([]),
    { tab: 'charges', open: { spec: { offense: THEFT }, facts: {}, prs: '1' } },
    BACK,
  );
  assert.match(look, /2–5 months/);
  assert.doesNotMatch(look, /assumes an offense/i);
});

/* ---- every block of figures ---- */
const ADVERT_ROW =
  /1 False\/misleading advertisement .*?Minimum 1 to 4 months or RC Max 1 year Assumes an offense on or after January 1, 2024/;
test('with no day at all the words stand at the figures on every page for the lawyer', async () => {
  const state = two(),
    all = await surfaces(state),
    v = M.caseView(state);
  /* Case: the first line of the table, and each row of a charge. */
  assert.equal(between(all.case, SAID, 'Guideline range for the minimum'), '');
  assert.match(all.case, ADVERT_ROW);
  assert.match(all.case, new RegExp(`Minimum 2 to 5 months or RC Max 7 years ${SAID.slice(0, -1)}`));
  /* The page of a charge: right under the number, at the five scores, and at the figures behind them. */
  assert.match(all['charge c2'], new RegExp(`Standard range for the minimum[^.]* 2–5 months 2 to 5 months ${SAID}`));
  assert.match(
    all['charge c2'],
    new RegExp(`Compare all five scores ${SAID} Range at each|Compare all five scores ${SAID}`),
  );
  assert.match(all['charge c2'], new RegExp(`${SAID} (?:Ordinary maximum|Maximum) 7 years`));
  /* Closed, the row of the five scores has figures too. */
  assert.match(
    app
      .screen('Detail', state, { tab: 'case', open: { uid: 'c2' } }, BACK)
      .seen.map(flat)
      .join(' '),
    /assumes an offense/i,
  );
  /* Court view: the charge, the five scores, the ranges around the standard one, the list to go over, the totals and the plea. */
  for (const re of [
    /Offense date not entered/,
    new RegExp(`Standard range for the minimum[^.]* 1–4 months 1 to 4 months Maximum 1 year ${SAID}`),
    new RegExp(`${SAID} Score 0`),
    new RegExp(`${SAID} Mitigated`),
    new RegExp(`${SAID} Maximum sentence 1 year`),
    new RegExp(`Maximum ${SAID} Concurrent 7 years Consecutive 8 years`),
    new RegExp(`Guideline range for the minimum ${SAID} Concurrent 2 to 5 months Consecutive 3 to 9 months`),
    new RegExp(`Mandatory minimum ${SAID} None on these charges by themselves`),
    new RegExp(`Fines, added together ${SAID} Up to \\$20,000`),
    new RegExp(`for charge 1 Comment \\(5\\) ${SAID} Up to 1 year\\. Fine: up to \\$5,000\\.`),
    new RegExp(`${SAID} Up to 7 years\\. Fine: up to \\$15,000\\.`),
    new RegExp(`656 A\\.2d 463 \\(Pa\\. 1995\\) ${SAID} 8 years`),
  ])
    assert.match(all.court, re);
  /* Matrix: in the line that names what is open about the charge. */
  assert.match(all.matrix, new RegExp(`Charge 1 OGS 7 PRS 1 .{0,60}offense date not entered, ${WORDS}`));
  /* The sheet for another score: 1 to 4 becomes 3 to 6, 2 to 5 becomes 4 to 7, and the totals 4 to 7 and 7 to 13. */
  assert.match(all.score, new RegExp(`${SAID} 1 False/misleading advertisement .*?1–4 RC 3–6 RC`));
  assert.match(all.score, new RegExp(`Totals ${SAID} [^.]*?2–5 4–7`));
  /* Read aloud, before the first figure. */
  assert.match(Spoken.sayAnswer(v.views[0]), new RegExp(`^${SAID} Standard range for the minimum 1 to 4 months`));
  assert.match(Spoken.sayTotals(v), new RegExp(`^Total exposure\\. ${SAID} `));
  /* The preview before a PDF, right above its figures. */
  assert.match(all.preview, new RegExp(`Offense date not entered ${SAID} Maximum`));
  /* The reports. On page one the words are in the head of the first column, so no line is lost for them. */
  for (const kind of ['short', 'full']) {
    const [one] = await pages(kind, state);
    assert.match(
      one,
      new RegExp(`Charge \\(${WORDS}\\) Guideline range for the minimum Mandatory minimum Maximum Fine`),
    );
    assert.match(one, /Offense: not entered/);
    assert.match(one, /2 to 5 months/);
    /* Behind it: the parts of the range of each charge, and the bar. */
    assert.equal(all[kind].split(`${SAID} Standard range (minimum term)`).length - 1, 2, kind);
    assert.match(all[kind], new RegExp(`Why the minimum cannot exceed 42 months ${SAID}`));
  }
});
test('the words are always the same, letter for letter, and never stand in for a day', () => {
  const v = M.caseView(two());
  assert.equal(M.assumes(v.views[0]), 'assumes an offense on or after January 1, 2024');
  assert.equal(M.assumes(v.views), 'Assumes an offense on or after January 1, 2024.');
  /* Nothing is written into the case, and an older case without the field opens as before. */
  const old = two(),
    was = JSON.stringify(old);
  delete old.dates;
  old.charges.forEach(c => delete c.facts.offenseDate);
  const bare = JSON.stringify(old);
  assert.equal(M.assumes(M.caseView(old).views), SAID);
  seen('Case', old);
  assert.equal(JSON.stringify(old), bare);
  assert.ok(!/2024-01-01/.test(was + bare));
});
test('where only one of two charges lacks a day, that charge alone is named', async () => {
  const state = two({}, DAY),
    all = await surfaces(state),
    v = M.caseView(state);
  assert.equal(M.assumes(v.views), ONE);
  assert.equal(between(all.case, ONE, 'Guideline range for the minimum'), '');
  assert.match(all.case, ADVERT_ROW);
  assert.ok(!all.case.includes('Max 7 years Assumes'), 'the theft has its day');
  assert.doesNotMatch(all['charge c2'], /assumes an offense/i);
  assert.match(all['charge c1'], new RegExp(`1–4 months 1 to 4 months ${SAID}`));
  /* Court view names the charge in what the totals rest on, and at each of them. */
  assert.match(all.court, /Offense date not entered for charge 1/);
  assert.match(all.court, new RegExp(`Maximum ${ONE} Concurrent 7 years Consecutive 8 years`));
  assert.match(all.court, new RegExp(`656 A\\.2d 463 \\(Pa\\. 1995\\) ${ONE} 8 years`));
  assert.match(all.court, /for charge 2 Comment \(5\) Up to 7 years\./);
  assert.match(all.score, new RegExp(`${ONE} 1 False`));
  assert.match(Spoken.sayTotals(v), new RegExp(`^Total exposure\\. ${ONE} `));
  assert.doesNotMatch(Spoken.sayAnswer(v.views[1]), /assumes/i);
  assert.match(all.preview, new RegExp(`Offense date not entered ${ONE}`));
  /* The report: in the row of the charge and in both rows of the totals. The other row has no such words. */
  for (const kind of ['short', 'full']) {
    const [one] = await pages(kind, state);
    assert.match(between(one, '1. False/misleading', '2. Theft'), new RegExp(SAID));
    assert.doesNotMatch(between(one, '2. Theft', 'Concurrent'), /[Aa]ssumes an offense/);
    assert.match(between(one, 'Concurrent', 'Consecutive'), new RegExp(ONE));
    assert.match(one, new RegExp(`Consecutive(?:, ordinary)? ${ONE} 3 to 9 months`));
    assert.doesNotMatch(one, /Charge \(assumes/);
  }
});
test('with a day for every charge the words stand nowhere, and the totals in court do not say that a day is missing', async () => {
  for (const [name, state] of Object.entries({
    'a day on each charge': { ...two(DAY, { offenseDate: '2025-04-05' }), dates: { offense: '' } },
    'one day for the case': two({}, {}, { dates: { offense: '2025-03-04' } }),
    'an offer': offered(DAY, DAY, { dates: { offense: '2025-03-04' } }),
  })) {
    const all = await surfaces(state);
    for (const [where, t] of Object.entries(all)) {
      assert.doesNotMatch(t, /assumes? an offense/i, `${name}: ${where}`);
      assert.doesNotMatch(t, /[Oo]ffense date not entered/, `${name}: ${where}`);
    }
    /* The figures themselves are the same as without a day. */
    assert.match(all.court, /2–5/);
  }
});
test('the offer and the charges as filed each say what their own figures assume', async () => {
  const both = offered({}, {});
  /* As charged 2 to 5 or 3 to 9 months, the offer 2 to 5: line 430 alone. Once is enough where it is true of both. */
  let t = compare(both);
  assert.match(t, new RegExp(`${SAID} Maximum, concurrent|${SAID} Guideline range for the minimum, consecutive`));
  assert.doesNotMatch(t, /As charged\. Assumes/);
  assert.match(t, new RegExp(`With every condition and alternative result ${SAID}|side by side ${SAID}`));
  /* Only the offer has a day. */
  t = compare(offered({}, DAY));
  assert.match(t, new RegExp(`As charged\\. ${SAID}`));
  assert.doesNotMatch(t, /Offer\. (?:Charge \d: a|A)ssumes/);
  /* On paper in the head of each column, and with one day only in that column. */
  const paper = async s => (await pages('short', s)).join(' ');
  assert.match(await paper(both), new RegExp(`As charged ${SAID} Offer ${SAID} Maximum`));
  assert.match(await paper(offered({}, DAY)), new RegExp(`As charged ${SAID} Offer Maximum`));
});

/* ---- lines and results of their own ---- */
test('a line that began later or has ended never has the general words on any page', async () => {
  /* 2719: 18 Pa.C.S. § 4101.1, an F-3 with score 9, 4 to 7 months. 621: the older line for organized retail theft, an F-2 with score 10, 6 to 9 months. */
  for (const [id, range, own] of [
    [2719, /4(?:–| to )7/, 'on or after September 5, 2025'],
    [621, /6(?:–| to )9/, 'from January 1, 2024 through June 30, 2024'],
  ]) {
    const all = await surfaces(caseOf([charge(id, PLAIN)]));
    for (const [where, t] of Object.entries(all)) {
      assert.match(t, range, `${id}: ${where}`);
      assert.ok(t.includes(`ssumes an offense ${own}`), `${id}: ${where} has the days of the line`);
      assert.ok(!t.includes('ssumes an offense on or after January 1, 2024'), `${id}: ${where}`);
    }
  }
});
test('two charges with different days are named one by one', () => {
  const v = M.caseView(caseOf([charge(2719, PLAIN), charge(THEFT, PLAIN), charge(ADVERT, PLAIN)]));
  assert.equal(
    M.assumes(v.views),
    'Charge 1: assumes an offense on or after September 5, 2025. Charges 2 and 3: each assumes an offense on or after January 1, 2024.',
  );
});
test('a first suspended-driving offense shows the figures of the later law, and says so', () => {
  /* 75 Pa.C.S. § 1543(b)(1)(i) since Act 58 of 2025: 60 days. Before December 22, 2025: a maximum of 90 days. */
  const t = detail(caseOf([charge('', {}, { spec: { own: 'suspended-dui-first' } })]));
  assert.match(t, /60 days/);
  assert.match(t, /Assumes an offense on or after December 22, 2025\./);
  assert.doesNotMatch(t, /ssumes an offense on or after January 1, 2024/);
});
test('both printed scores, the results of a refused test and a range that leads each have the words in their block', () => {
  /* 1796: 30 Pa.C.S. § 5502(a)(1), score 9 with the corrections and 7 in the printed Code. At 1 that is 4 to 7 months, and 1 to 4 with at least 90 days: 90 days to 4 months. */
  let t = detail(caseOf([charge(1796)]));
  assert.match(
    t,
    new RegExp(`Standard range for the minimum, Commission correction[^.]* 4–7 months 4 to 7 months ${SAID}`),
  );
  assert.ok(
    between(t, 'With the printed Code (OGS 7) 90 days to 4 months', 'The printed Code and').endsWith(SAID),
    'at the range of the printed Code',
  );
  /* 1948: a refused test, 75 Pa.C.S. § 3804(c), 4 to 7 months. If the subsection does not cover the refusal: score 7, 1 to 4 months. */
  t = detail(caseOf([charge(1948)]));
  assert.match(t, new RegExp(`4–7 months 4 to 7 months if § 3804\\(c\\) applies [^.]* ${SAID}`));
  assert.match(t, new RegExp(`does not cover \\(OGS 7\\) 1 to 4 months, .*? Fine \\$300 to [^.]*\\. ${SAID}`));
  /* 1103: a firearm charge at score 18. With 2 entered and the raising conviction in it, the ranges without it lead: 36 to 48 months at 0, 48 to 60 at 1. */
  t = detail(caseOf([charge(1103, { outRaiser: 'no' })], { prs: '2' }));
  assert.match(t, new RegExp(`raising conviction left out[^.]* with PRS 1 ${SAID}`));
});
test('a result that holds only from a later day on has that day in its name, on every page', async () => {
  /* 124: a threat against a school counts one point more from December 21, 2026 on, 18 Pa.C.S. § 2706. Score 9 in place of 8: 4 to 7 months. */
  const x = M.caseView(caseOf([charge(124, PLAIN)])).views[0],
    t = detail(caseOf([charge(124, PLAIN)])),
    school = 'With a threat against a school or college (OGS 9, offense on or after December 21, 2026)';
  assert.ok(x.ranges.some(b => /on or after December 21, 2026/.test(b.if)));
  assert.match(between(t, school, '8th Edition'), /^4 to 7 months/);
  assert.doesNotMatch(between(t, school, '8th Edition'), /[Aa]ssumes an offense/);
  /* The other result of the same line, with nobody diverted, names no day: 1 to 4 months, with the words. */
  assert.ok(between(t, 'With nobody diverted from the building (M-1, OGS 7) 1 to 4 months', school).endsWith(SAID));
  /* 2034: a second DUI at the highest rate. After a conviction for DUI after diversion it has up to 7 years, 75 Pa.C.S. § 3803(b)(4.1), and Act 58 of 2025 brought that on December 22, 2025. The app never gives it for an earlier offense, so January 1, 2024 would be false for it. */
  const state = caseOf([charge(2034, PLAIN)]),
    NAME = 'With an earlier § 3802(h)(1) conviction (',
    LATER = 'offense on or after December 22, 2025)',
    all = await surfaces(state);
  for (const where of ['case', 'charge c1', 'court', 'short', 'full']) {
    const parts = all[where].split(NAME).slice(1);
    assert.ok(parts.length, where);
    parts.forEach(p => assert.ok(p.slice(0, p.indexOf(')') + 1).endsWith(LATER), `${where}: ${p.slice(0, 80)}`));
  }
  /* The plea list reads a condition in place of the name, and says the day before its figures. */
  const plea = Plea.plea(M.caseView({ ...state, dates: { offense: '', hearing: '2027-01-20' } })).groups;
  assert.equal(
    plea.flatMap(g => g.items).find(i => i.id === 'range:c1').rests,
    `${SAID} With an earlier § 3802(h)(1) conviction: offense on or after December 22, 2025.`,
  );
  /* With a day the question is gone: from that day on the name is short again, and before it there is no such result. */
  const on = day => detail({ ...caseOf([charge(2034, { ...PLAIN, offenseDate: day })]) });
  assert.match(on('2026-01-05'), /With an earlier § 3802\(h\)\(1\) conviction \(F-3, OGS 13 or 14\)/);
  assert.ok(!on('2025-12-21').includes(NAME));
});
test('a DUI line that the history contradicts has the words in the block of each reading', async () => {
  /* 1930: a second offense of general impairment, while the entries know of no earlier matter. As a first offense 6 months of probation, 75 Pa.C.S. § 3804(a)(1). As a second one score 6 at 1 would be probation, and at least 5 days. */
  const state = caseOf([charge(1930)], { history: { dui: 'none' } }),
    v = M.caseView(state).views[0],
    t = detail(state);
  assert.equal(v.readings.length, 2);
  assert.equal(M.assumes(v), '', 'the charge itself shows no figure');
  assert.equal(between(t, 'What each reading would bring', 'Using the other line').split(SAID).length - 1, 2);
  assert.equal((await pages('full', state)).join(' ').split(SAID).length - 1, 2);
});

/* ---- figures that are not right on all of these days ---- */
const FIRST_DUI = 1927,
  SECOND_DUI = 1930,
  NOW = '2026-12-30T12:00',
  /* An ordinary earlier DUI in Pennsylvania. Conviction and sentence came on one day. */
  matter = (day, o = {}) => ({
    id: 'd' + day,
    kind: 'dui',
    what: 'dui',
    state: 'pa',
    convicted: day,
    sentenced: day,
    seen: 'yes',
    lowest: 'no',
    commercial: 'no',
    ...o,
  }),
  earlier = (...l) => ({ dui: 'some', list: l.map(d => (typeof d === 'string' ? matter(d) : d)) }),
  dui = (id, day, history, o = {}) =>
    caseOf([charge(id, day ? { offenseDate: day } : {})], { prs: '0', now: NOW, history, ...o }),
  view = s => M.caseView(s).views[0],
  why = s => flat((view(s).row.none || {}).text || ''),
  EVERY = 'No day is entered for this offense, but this is so on every day from January 1, 2024 to today.';
test('a DUI line that fits the entered matters on no day that the offense can have is held, as on each of these days', async () => {
  const COMES_TO_ONE = 'What you entered comes to one prior offense, which makes this a second offense.',
    COMES_TO_NONE =
      'What you entered comes to no prior offense, which makes this a first offense. The earlier conviction came more than 10 years before this offense.';
  for (const [id, day, said, figure] of [
    [FIRST_DUI, '2019-06-01', COMES_TO_ONE, /6 months of probation|\$300\b/],
    [SECOND_DUI, '2010-06-01', COMES_TO_NONE, /at least 5 days|\$2,500/i],
  ]) {
    const s = dui(id, '', earlier(day)),
      v = view(s);
    assert.ok(why(s).includes(`${said} ${EVERY} Check the dates, `), why(s));
    assert.deepEqual(
      [v.max, v.fine, v.min.text, v.range, M.assumes(v)],
      ['Not shown', 'Not shown', 'Not shown', null, ''],
    );
    /* The first of these days, the last one and one between them: held for the same reason, without the sentence about them. */
    for (const at of ['2024-01-01', '2025-06-02', '2026-12-30']) {
      const dated = why(dui(id, at, earlier(day)));
      assert.ok(dated.includes(`${said} Check the dates, `), `${at}: ${dated}`);
      assert.ok(!dated.includes('No day is entered'), at);
    }
    /* No page for the lawyer has a figure of it, except under the names of the readings that would settle it. The matrix is the printed table, whatever case is open. */
    const all = await surfaces(s);
    for (const k of ['case', 'court', 'read aloud', 'short']) nowhere({ [k]: all[k] }, figure, `line ${id}`);
    for (const k of ['case', 'charge c1', 'court', 'short', 'full'])
      assert.ok(all[k].includes('January 1, 2024 to today'), k);
  }
  /* A plea ends the days that the offense can have. */
  const pleaded = { events: [{ id: 'p', kind: 'conviction', at: '2025-05-02' }] };
  assert.ok(
    why(dui(FIRST_DUI, '', earlier('2019-06-01'), pleaded)).includes(
      'this is so on every day from January 1, 2024 through May 2, 2025, the last day it can have.',
    ),
  );
  /* June 1, 2015 counts through June 1, 2025, and March 1, 2024 from the first day on or from the next day after it. So it is one or more on every day, for another reason on some of them, and each reason names its days. */
  const several = why(dui(FIRST_DUI, '', earlier('2015-06-01', '2024-03-01')));
  assert.match(several, /this line fits on no day from January 1, 2024 to today\./);
  assert.match(
    several,
    /From March 2, 2024 through June 1, 2025: [^:]*two prior offenses, which makes this a third offense\./,
  );
  assert.match(several, /From June 2, 2025 to today: [^:]*one prior offense, which makes this a second offense\./);
});
test('where the plea that ends the days names no charge, the reason holds only if it was for this one, and says how to name another', async () => {
  /* The DUI of June 1, 2015 counts through June 1, 2025, so a first offense fits from June 2, 2025 on. A plea on May 2, 2025 leaves none of these days, if it was for this charge. */
  const case_ = plea => ({
      ...caseOf([charge(THEFT, { ...PLAIN, offenseDate: '2025-02-01' }), charge(FIRST_DUI, PLAIN)], {
        prs: '1',
        now: NOW,
        history: earlier('2015-06-01'),
      }),
      events: plea ? [{ id: 'p', kind: 'conviction', at: '2025-05-02', ...plea }] : [],
    }),
    held = s => {
      const n = M.caseView(s).views[1].row.none;
      return n ? flat(n.text) : '';
    },
    DAYS = 'this is so on every day from January 1, 2024 through May 2, 2025, the last day it can have',
    IF = `${DAYS} if the plea or verdict on that day was for this charge.`,
    WAY =
      'If the plea or verdict on May 2, 2025 was for another charge, name that charge under “Dates and earlier convictions.”',
    s = case_({});
  assert.ok(held(s).includes(`${IF} ${WAY} Check the dates, `), held(s));
  /* The same words wherever the reason is printed. */
  const all = await surfaces(s);
  for (const k of ['case', 'charge c2', 'court', 'short', 'full']) {
    assert.ok(all[k].includes(IF), k);
    assert.ok(all[k].includes(WAY), k);
  }
  /* The way out: named for the theft, the plea ends nothing here, and a first offense is right from June 2, 2025 on. */
  const other = case_({ counts: ['c1'] });
  assert.equal(held(other), '');
  assert.equal(M.assumes(M.caseView(other).views[1]), 'assumes an offense on or after June 2, 2025');
  /* Named for the DUI, it is the last day, and nothing else is to be named. */
  const own = held(case_({ counts: ['c2'] }));
  assert.ok(own.includes(`${DAYS}. Check the dates, `), own);
  assert.ok(!own.includes('was for another charge'), own);
  /* The form that the words point to asks for the charges of that plea. */
  assert.match(
    flat(app.screen('Case', s, { tab: 'case', held: { case: 'history', changes: false } }, {}, true).seen.join(' ')),
    /Which charges was the plea or verdict on May 2, 2025 for\?/,
  );
});
test('a line that has ended is held for its own days, and they are not called the last ones that the offense can have', () => {
  /* Line 2726, a DUI after diversion, is for offenses from December 22, 2025 through July 19, 2026. A program that was completed on January 1, 2011 lies more than 10 years before each of these days. */
  const program = matter('', { what: 'completed', accepted: '2010-01-01', completed: '2011-01-01' }),
    text = why(dui(2726, '', earlier(program)));
  assert.ok(!text.includes('the last day it can have'), text);
  assert.match(text, /through July 19, 2026, the last day that the figures of this line are for\./);
});
test('a plea ends the days that decide whether the line fits, and never makes the named days wider', () => {
  /* June 1, 2015 counts through June 1, 2025. The plea came a month before, and the last day on which the line is right is the same. */
  const PART = 'assumes an offense from January 1, 2024 through June 1, 2025',
    case_ = events => ({
      ...caseOf([charge(THEFT, { ...PLAIN, offenseDate: '2025-02-01' }), charge(SECOND_DUI, PLAIN)], {
        prs: '1',
        now: NOW,
        history: earlier('2015-06-01'),
      }),
      events,
    }),
    plea = o => [{ id: 'p', kind: 'conviction', at: '2025-05-02', ...o }];
  for (const events of [[], plea({}), plea({ counts: ['c1'] }), plea({ counts: ['c2'] })])
    assert.equal(M.assumes(M.caseView(case_(events)).views[1]), PART, JSON.stringify(events));
  /* A run of days that begins after the plea is not named: with a matter of March 1, 2024 the second offense is right through that day and again from September 2, 2024 on, and the plea came between. */
  assert.equal(
    M.assumes(
      view(
        dui(SECOND_DUI, '', earlier('2014-09-01', '2024-03-01'), {
          events: [{ id: 'p', kind: 'conviction', at: '2024-06-03' }],
        }),
      ),
    ),
    'assumes an offense from January 1, 2024 through March 1, 2024',
  );
});
test('a DUI line that fits on some of the days alone names those, on every page', async () => {
  const s = dui(SECOND_DUI, '', earlier('2015-06-01')),
    PART = 'ssumes an offense from January 1, 2024 through June 1, 2025';
  assert.equal(M.assumes(view(s)), 'a' + PART);
  /* The figures are those of the days it names, and of no other. */
  assert.equal(view(s).max, view(dui(SECOND_DUI, '2025-06-01', earlier('2015-06-01'))).max);
  assert.match(
    why(dui(SECOND_DUI, '2025-06-02', earlier('2015-06-01'))),
    /^Stop\. This line is for a second offense\./,
  );
  for (const [where, t] of Object.entries(await surfaces(s))) {
    assert.ok(t.includes(PART), where);
    assert.ok(!t.includes('ssumes an offense on or after January 1, 2024'), where);
  }
  /* The first offense is right from the next day on. */
  assert.equal(
    M.assumes(view(dui(FIRST_DUI, '', earlier('2015-06-01')))),
    'assumes an offense on or after June 2, 2025',
  );
  /* February 28, 2026 ends the ten years from February 29, 2016 that nobody disputes. */
  assert.equal(
    M.assumes(view(dui(SECOND_DUI, '', earlier('2016-02-29')))),
    'assumes an offense from January 1, 2024 through February 28, 2026',
  );
  /* One matter that counts through September 1, 2024, and one of March 1, 2024. Between the two the second offense is a third one. */
  assert.equal(
    M.assumes(view(dui(SECOND_DUI, '', earlier('2014-09-01', '2024-03-01')))),
    'assumes an offense from January 1, 2024 through March 1, 2024, or on or after September 2, 2024',
  );
  /* With a day there is nothing to assume. */
  assert.equal(M.assumes(view(dui(SECOND_DUI, '2025-06-01', earlier('2015-06-01')))), '');
});
test('where the entries fit on every day, or cannot be read without their own days, the words stay as they are', () => {
  for (const [id, history] of [
    [SECOND_DUI, earlier('2019-06-01')],
    [FIRST_DUI, earlier('2010-06-01')],
    [FIRST_DUI, earlier(matter('', {}))],
    [SECOND_DUI, earlier(matter('', {}))],
    [SECOND_DUI, {}],
    [FIRST_DUI, { dui: 'some', list: [] }],
  ]) {
    const v = view(dui(id, '', history));
    assert.ok(!v.row.none, JSON.stringify(history));
    assert.equal(M.assumes(v), WORDS, JSON.stringify(history));
  }
  /* A line that is only looked up stands in no case. */
  const look = M.charge({ uid: 'look', spec: { offense: FIRST_DUI, grade: null }, facts: {} }, '0');
  assert.equal(M.assumes(look), '');
});
test('the days that are named are the ones on which the same line stands with that day entered', () => {
  const FROM = '2024-01-01',
    TO = '2026-12-30',
    index = M.getIndex().list;
  /* The first and the second offense, and a third one after diversion, which the law knows only from December 22, 2025 on. */
  for (const history of [
    earlier('2015-07-04', '2016-02-29', '2014-11-27'),
    earlier('2014-09-01', '2024-03-01'),
    earlier(matter('2015-12-25', { what: 'juvenile' })),
    earlier(matter('', { what: 'completed', accepted: '2015-01-01', completed: '2016-01-01' })),
    earlier(matter('2026-02-02', { what: 'h1', completed: '2025-03-01', sentenced: '2026-03-02' })),
  ])
    for (const id of [FIRST_DUI, SECOND_DUI, 2726]) {
      const { row } = M.charge(charge(id), '0', 1, { history }),
        { spans } = Priors.fitDays({ ...row, history }, index, [], FROM, TO, TO),
        fits = day => {
          const m = Priors.misfitOf({ ...row, history, facts: { ...row.facts, offenseDate: day } }, index, []);
          return !(m && m.history);
        };
      for (let day = FROM; day <= TO; day = plusDays(day, 1))
        assert.equal(
          spans.some(x => x.from <= day && day <= x.to),
          fits(day),
          `line ${id}, ${day}, ${JSON.stringify(spans)}`,
        );
    }
});
test('a fact that the court has found and that counts only from a later day on: the range in front names the last day before it', async () => {
  /* Printed matrix at 1: score 10 is 6 to 9 months and 11 is 8 to 11, 8 is 2 to 5 and 9 is 4 to 7, 12 is 12 to 18 and 13 is 16 to 22. Act 5 of 2025 for a mandated reporter, the school point of § 2706, and § 3316.1 of the Vehicle Code. */
  for (const [id, facts, from, to, before, after] of [
    [1189, { reporter: 'found' }, '2025-08-26', 'August 25, 2025', /^6 to 9 months/, /^8 to 11 months/],
    [124, { schoolTarget: 'found' }, '2026-12-21', 'December 20, 2026', /^2 to 5 months/, /^4 to 7 months/],
    [1767, { phone: 'found' }, '2026-06-06', 'June 5, 2026', /^12 to 18 months/, /^16 to 22 months/],
  ]) {
    const at = day =>
        caseOf([charge(id, { ...PLAIN, ...facts, ...(day && { offenseDate: day }) })], { prs: '1', now: NOW }),
      range = s => flat(view(s).range.words),
      said = `ssumes an offense from January 1, 2024 through ${to}`;
    assert.equal(M.assumes(view(at(''))), 'a' + said);
    assert.match(range(at('')), before);
    assert.match(range(at(plusDays(from, -1))), before);
    assert.match(range(at(from)), after);
    for (const [where, t] of Object.entries(await surfaces(at('')))) {
      assert.ok(t.includes(said), `${id}, ${where}`);
      assert.ok(!t.includes('ssumes an offense on or after January 1, 2024'), `${id}, ${where}`);
    }
    /* While the fact is open, the range in front leaves it out on every day. */
    assert.equal(M.assumes(view(caseOf([charge(id, PLAIN)], { prs: '1', now: NOW }))), WORDS);
  }
});
test('a figure of a later law in a few words has its own first day beside it, and none once a day is entered', () => {
  const RP = ', or restrictive probation',
    ACT58 = ' for an offense on or after December 22, 2025',
    one = (id, day) =>
      view(caseOf([charge(id, { ...PLAIN, ...(day && { offenseDate: day }) })], { prs: '0', now: NOW })),
    both = v => [M.maxLine(v), M.minLine(v)].map(flat);
  /* After a conviction under § 3802(h)(1) the second offense is a felony with 1 to 7 years, or a misdemeanor with 10 days to 2 years, 75 Pa.C.S. §§ 3803(b)(4.1), 3804. Homicide by vehicle has 5 years more with § 3316.1. */
  assert.deepEqual(both(one(2034)), [
    `5 years, or 7 under §§ 3803, 3804${ACT58}`,
    `90 days${RP}, or 1 year under §§ 3803, 3804${ACT58}`,
  ]);
  assert.deepEqual(both(one(SECOND_DUI)), [
    `6 months, or 2 years under §§ 3803, 3804${ACT58}`,
    `5 days${RP}, or 10 days under §§ 3803, 3804${ACT58}`,
  ]);
  assert.equal(both(one(1767))[0], '7 years, or 12 under § 3316.1 for an offense on or after June 6, 2026');
  assert.deepEqual(both(one(2034, '2025-12-21')), ['5 years', '90 days' + RP]);
  assert.deepEqual(both(one(2034, '2025-12-22')), [
    '5 years, or 7 under §§ 3803, 3804',
    `90 days${RP}, or 1 year under §§ 3803, 3804`,
  ]);
  /* The row on Case and what is read aloud have the same words. */
  const s = caseOf([charge(2034, PLAIN)], { prs: '0', now: NOW }),
    said = `7 under §§ 3803, 3804${ACT58}`;
  assert.ok(seen('Case', s).includes(`Max 5 years, or ${said}`), seen('Case', s));
  assert.ok(flat(Spoken.sayRow(view(s), s)).includes(`Maximum 5 years, or ${said}.`));
  /* § 3735(a)(3) sets 7 years for two earlier matters and for one conviction under § 3802(h)(1). The words stand once. */
  for (const day of ['', '2026-01-05'])
    assert.equal(both(one(1774, day))[1], '5 years, or 7 years under § 3735(a)(3)', day || 'no day');
});
test('the entered earlier convictions are read against the day of each charge', async () => {
  const HISTORY = earlier(matter('2019-06-01', { offense: '2019-01-01', sentenced: '2019-08-01' })),
    OPEN = 'the date of the present offense',
    of = (charges, o = {}) => caseOf(charges, { prs: '0', now: NOW, history: HISTORY, ...o }),
    on = (id, day, more) => charge(id, day ? { offenseDate: day } : {}, more),
    said = s => flat(M.earlierText(s, 'dui'));
  /* June 1, 2019 lies within ten years before June 1, 2026, whether that day is entered on the charge or for the case. */
  for (const s of [of([on(SECOND_DUI, '2026-06-01')]), of([on(SECOND_DUI)], { dates: { offense: '2026-06-01' } })]) {
    assert.equal(said(s), '1 entered. 1 counts as a prior offense');
    assert.equal(M.duiOpen(s), false);
    const short = (await pages('short', s)).join(' ');
    assert.ok(short.includes('DUI matters, 1 entered. 1 counts as a prior offense.'));
    assert.ok(!short.includes(OPEN));
    assert.ok(!short.includes('Confirm the prior record before relying on this'));
  }
  /* No day, or none that can be right: still open. */
  for (const day of ['', '2027-06-01']) {
    assert.equal(said(of([on(SECOND_DUI, day)])), `1 entered. Still open: ${OPEN}`);
    assert.equal(M.duiOpen(of([on(SECOND_DUI, day)])), true);
  }
  /* A theft has no use for it, so its missing day leaves nothing open. */
  assert.equal(said(of([on(SECOND_DUI, '2026-06-01'), on(THEFT)])), '1 entered. 1 counts as a prior offense');
  /* January 1, 2016 counts for an offense of June 1, 2025 and no more for one of June 1, 2026. */
  const two = { history: earlier('2016-01-01') };
  assert.equal(
    said(of([on(FIRST_DUI, '2026-06-01'), on(SECOND_DUI, '2025-06-01')], two)),
    '1 entered. For charge 1, none counts as a prior offense. For charge 2, 1 counts as a prior offense',
  );
  assert.equal(
    said(of([on(SECOND_DUI, '2025-06-01'), on(FIRST_DUI)], two)),
    `1 entered. For charge 1, 1 counts as a prior offense. For charge 2, still open: ${OPEN}`,
  );
  /* The same for an earlier crime of violence, 42 Pa.C.S. § 9714. */
  const violence = {
      violent: 'some',
      list: [{ id: 'v1', kind: 'violent', what: '', convicted: '2008-04-01', sentenced: '2008-06-01' }],
    },
    words = (day, o) =>
      flat(M.earlierText(caseOf([on(412, day)], { prs: '0', now: NOW, history: violence, ...o }), 'violent'));
  assert.ok(words('').includes(OPEN));
  assert.ok(!words('2026-06-01').includes(OPEN));
  assert.equal(words('2026-06-01'), words('', { dates: { offense: '2026-06-01' } }));
});
test('what an earlier version showed for such a charge has the same days beside it', () => {
  const kept = (s, change) => {
      const stored = Saved.pack({
        ...caseOf([]),
        events: [],
        id: 'k',
        updated: Date.parse('2026-12-20T12:00:00Z'),
        ...s,
      });
      stored.law = { app: '0.4.0', engine: 'earlier', rules: 'earlier', checked: '2026-12-01' };
      const shown = Saved.shownBy(caseOf([charge(s.charges[0].spec.offense, PLAIN)], { prs: '0', now: NOW }));
      change(shown.charged.counts[0]);
      stored.shown = shown;
      const c = Saved.opened(JSON.parse(JSON.stringify(stored)), { ...caseOf([]), events: [], id: 'b' }),
        page = waiting => flat(app.screen('Waiting', c, { waiting }, {}).seen.join(' ')),
        review = page('review');
      Saved.accept(c);
      return [review, page('earlier')];
    },
    /* An earlier version wrote these figures without the day, and this one works out another maximum. */
    plain = x => {
      const cut = t => t.replace(/,? for an offense on or after [A-Z][a-z]+ \d+, \d{4}/g, '');
      x.says.maximum = cut(x.says.maximum);
      x.says.depends = cut(x.says.depends);
      x.prints.maximum = x.prints.depends = 'earlier';
    };
  for (const t of kept(dui(SECOND_DUI, '', earlier('2015-06-01')), plain))
    assert.match(t, /Assumes an offense from January 1, 2024 through June 1, 2025\./);
  for (const t of kept(dui(FIRST_DUI, '', earlier('2019-06-01')), plain)) {
    assert.match(t, /No offense from January 1, 2024 to today fits these figures\./);
    assert.doesNotMatch(t, /Assumes an offense/);
  }
  for (const t of kept(caseOf([charge(2034, PLAIN)], { prs: '0', now: NOW }), plain)) {
    assert.match(
      t,
      /Longest sentence (?:Before )?5 years, or 7 under §§ 3803, 3804 for an offense on or after December 22, 2025/,
    );
    assert.match(t, /at least 1 year, at most 7 years, for an offense on or after December 22, 2025/);
    assert.doesNotMatch(t, /3803, 3804(?! for an offense)/);
  }
  /* The words alone are no change of a figure, so a stored case opens without a notice. */
  const c = { ...caseOf([charge(2034, PLAIN)]), id: 'k3', law: Saved.LAW },
    stored = Saved.stamp(Saved.pack(c), caseOf([]));
  plain({ says: stored.shown.charged.counts[0].says, prints: {} });
  stored.law = { ...stored.law, app: '0.4.0', engine: 'earlier' };
  assert.ok(!Saved.opened(JSON.parse(JSON.stringify(stored)), caseOf([])).before);
});

/* ---- what must not move ---- */
test('a check on the plea list stays on its item, because the words are no part of the figures', () => {
  const items = hearing =>
      Plea.plea(M.caseView(two({}, {}, { dates: { offense: '', hearing } }))).groups.flatMap(g => g.items),
    dated = hearing =>
      Plea.plea(M.caseView(two({}, {}, { dates: { offense: '2025-03-04', hearing } }))).groups.flatMap(g => g.items);
  for (const day of ['2026-12-31', '2027-01-20']) {
    const l = items(day);
    /* Each charge, the longest total and the mandatory sentences. */
    assert.deepEqual(
      l.filter(i => i.rests).map(i => [i.id, i.rests]),
      l.filter(i => /^(?:range:|aggregate$|mandatory$)/.test(i.id)).map(i => [i.id, SAID]),
    );
    assert.equal(l.filter(i => i.rests).length, 4, day);
    assert.ok(!l.some(i => /assumes an offense/i.test(JSON.stringify(i.value || []))));
    /* The key of an item is made from its figures, which are the same with a day (Court.jsx). */
    const key = i => [i.id, ...(i.value || [])].join('|');
    assert.deepEqual(l.map(key), dated(day).map(key));
    assert.ok(!dated(day).some(i => i.rests));
  }
  /* A set of checks made on such a case is still on when it is opened again. */
  const c = { ...two(), checks: {}, past: [] };
  Checks.mark(c, 'charged', 'plea|jury', 'The right to a trial by jury');
  Checks.renew(c);
  assert.deepEqual(Object.keys(Checks.marksOf(c, 'charged')), ['plea|jury']);
});
test('a case that an older version stored finds the row of a later result again, although its name has the day now', () => {
  /* Line 2034 with up to 7 years after a conviction for DUI after diversion. The stored case says 8, so that this one row differs. */
  const c = caseOf([charge(2034, PLAIN)]),
    now = Saved.shownBy(c),
    row = l => l.charged.totals.find(r => r[3] === 'maximum+' && /3802/.test(r[0]));
  assert.equal(row(now)[1], '7 years');
  assert.match(row(now)[0], /\(§§ 3803, 3804, offense on or after December 22, 2025\)$/);
  const shown = JSON.parse(JSON.stringify(now));
  shown.charged.totals.forEach(r => (r[0] = r[0].replace(', offense on or after December 22, 2025', '')));
  /* Other names alone are no difference. */
  const before = { law: {}, saved: 0, inputs: Saved.pack(c) },
    told = s => Saved.differences({ ...before, shown: s }, caseOf([])).sides[0].totals;
  assert.deepEqual(told(shown), []);
  row(shown)[1] = '8 years';
  const [one, ...more] = told(shown);
  assert.deepEqual(more, [], 'one row, and not one that went and one that came');
  assert.deepEqual([one.before, one.now], ['8 years', '7 years']);
});
test('page one of the short report keeps its figures, and without an offer the words cost it no page', async () => {
  /* The numbers of pages were counted on the short report before the words were added: three, three and four. A case with a day can need one less, because what is written about a missing day on the later pages is then gone. */
  for (const [charges, count] of [
    [[charge(ADVERT, PLAIN)], 3],
    [[charge(ADVERT, PLAIN), charge(THEFT, PLAIN)], 3],
    [[charge(ADVERT, PLAIN), charge(THEFT, PLAIN), charge(2719, PLAIN)], 4],
  ]) {
    const all = await pages('short', caseOf(charges));
    assert.equal(all.length, count);
    assert.match(all[0], /1 to 4 months/);
    assert.match(all[0], /ssumes an offense/);
  }
});
test('charges with different days: where the rows have no room for the words, they stand once in the first line of the table, and the figures stay on page one', async () => {
  /* 425, theft of a firearm, an F-2: score 12, 12 to 18 months at 1, up to 10 years and $25,000. 420, robbery, an F-1: up to 20 years and $25,000. */
  const state = l =>
      caseOf(
        l.map(id => charge(id)),
        { prs: '1', now: NOW, history: earlier('2014-09-01', '2024-03-01') },
      ),
    DAYS = 'ssumes an offense from January 1, 2024 through March 1, 2024, or on or after September 2, 2024.',
    [first] = await pages('short', state([SECOND_DUI, THEFT, 425, 420]));
  assert.match(first, /Page 1 stands on its own/);
  assert.match(first, /12 to 18 months.* 10 years Up to \$25,000/);
  assert.equal(first.split(DAYS).length - 1, 1);
  assert.ok(
    first.includes(`Charge 1: a${DAYS} Charges 2, 3 and 4: each ${WORDS}. 1. DUI: General impairment`),
    'after the head of the table and before its first row',
  );
  /* With room the words stand in each row and beside the totals. */
  const [short] = await pages(
    'short',
    caseOf([charge(SECOND_DUI, PLAIN), charge(THEFT, PLAIN)], { prs: '1', now: NOW, history: earlier('2015-06-01') }),
  );
  assert.match(
    short,
    /1\. DUI: General impairment.* Assumes an offense from January 1, 2024 through June 1, 2025\. .*2\. Theft.* Assumes an offense on or after January 1, 2024\. .*Concurrent.* Charge 1: assumes an offense from January 1, 2024 through June 1, 2025\. Charge 2: /,
  );
  assert.match(short, /Page 1 stands on its own/);
});
