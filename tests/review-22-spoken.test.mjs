/* Item 22, screens: the words of the four figures and what a screen reader is given to say [C07, C08]. The names on the real page and the one live region are tested in two browsers, in review-ui/22-screens.mjs. Nobody has heard VoiceOver or TalkBack here.
   Expected values: the matrix of 204 Pa. Code § 303a.14 as typed from its picture (fixtures/matrix-303a.14.txt), and the statutes named beside each value. */
import fs from 'node:fs';
import { test, assert, server, M, list, charge, caseOf, flat, done } from './review/kit.mjs';
const S = await server.ssrLoadModule('/src/app/spoken.js'),
  F = await server.ssrLoadModule('/src/app/figures.jsx'),
  { find } = await server.ssrLoadModule('/src/app/find.js'),
  { narrow } = await server.ssrLoadModule('/src/app/narrow.js');

/* OGS, then the five cells as printed, without the level and the hours of community service. */
const PRINTED = new Map(
  fs
    .readFileSync('tests/fixtures/matrix-303a.14.txt', 'utf8')
    .split('\n')
    .filter(l => /^\S+\s*\|/.test(l))
    .map(l => l.split('|').map(x => x.trim()))
    .map(([ogs, ...cells]) => [ogs, cells.map(c => c.replace(/\s*~.$/, '').replace(/ \(\d+-\d+\)$/, ''))]),
);
const DUI = 2034, // § 3802(c), highest rate, second offense, M-1
  THEFT = 430, // § 3921(a), more than $2,000 to $25,000, F-3
  RETAIL = 595, // § 3929(a)(1), F-3
  AGG = 98; // § 2702(a)(1), F-1
const view = (charges, o) => M.caseView(caseOf(charges, o)),
  one = (id, prs, facts) => view([charge(id, facts)], { prs }).views[0],
  conditions = v => flat(F.figuresOf(v)[2][1]),
  /* A charge that is known by its gravity score alone, so nothing but the matrix speaks. */
  bare = (ogs, prs) => view([charge(0, {}, { spec: { ogs } })], { prs }).views[0];

test('restrictive conditions: the label says what the printed cell says, at every gravity score from 1 to 16 and every prior record score', () => {
  const wrong = [];
  let cells = 0,
    inside = 0;
  for (let ogs = 1; ogs <= 16; ogs++)
    for (let p = 0; p < 5; p++) {
      const cell = PRINTED.get(String(ogs))[p],
        months = /\/ ([\d-]+) RC/.exec(cell)?.[1],
        want = months
          ? `${months.replace('-', '–')} ${months === '1' ? 'month' : 'months'} with the probation, if eligible`
          : /\(RC\)/.test(cell)
          ? 'If eligible'
          : 'Not in this range',
        v = bare(String(ogs), String(p));
      cells++;
      if (months) inside++;
      if (conditions(v) !== want) wrong.push(`OGS ${ogs}, PRS ${p}, “${cell}”: ${conditions(v)}, not ${want}`);
    }
  assert.equal(cells, 80);
  /* Counted by hand in the picture: one cell with such months for OGS 5, two for 4, three for 3, two for 2 and one for 1. */
  assert.equal(inside, 9);
  assert.deepEqual(wrong, []);
});
test('restrictive conditions that a conviction here closes are not offered beside the probation either', () => {
  /* Theft by extortion is on the exclusion list of 42 Pa.C.S. § 9802. M-2, gravity score 5: 24 P / 1-3 RC at a score of 2. */
  const e = list.find(x => x.cite === '18 Pa.C.S. § 3923(a)(1)' && x.cls === 'M-2' && x.ogs === '5'),
    v = one(e.id, '2');
  assert.equal(PRINTED.get('5')[2], '24 P / 1-3 RC');
  assert.equal(conditions(v), '1–3 months with the probation, barred unless waived');
  assert.match(S.sayAnswer(v), /Restrictive conditions 1 to 3 months with the probation, barred unless waived\./);
});
test('a charge in an offer is said with its side, its original count, its score and every figure in whole words', () => {
  const c = caseOf([charge(AGG, { dw: 'used' }), charge(DUI), charge(RETAIL)], {
      side: 'offer',
      offer: [
        { ...charge(DUI), uid: 'b1', count: '2' },
        { ...charge(THEFT), uid: 'b2', count: '3' },
      ],
    }),
    row = side => {
      const s = { ...c, side };
      return M.caseView(s).views.map(v => S.sayRow(v, s));
    };
  /* These cases have no day of the offense. Changed by hand on December 30, 2026: what the figures assume without it is said before the first of them, here and in the tests below. */
  /* OGS 9 and OGS 8 at a score of 1: 4–7 (RC) and 2–5 (RC). 90 days: 75 Pa.C.S. § 3804(c)(2)(i). 5 and 7 years: 18 Pa.C.S. §§ 1104(1), 1103(3). Nobody has entered whether the earlier DUI was a conviction under § 3802(h)(1), which would make this one an F-3 with 7 years, 75 Pa.C.S. § 3803(b)(4.1)(i.1), and at least 1 year, § 3804(c)(3)(i). Act 58 of 2025 brought both on December 22, 2025, so without a day of the offense the sentence says from which day on they are there. The words for them were changed by hand on December 30, 2026. */
  assert.deepEqual(row('offer'), [
    'Offer, original count 2, DUI, Highest rate of alcohol: BAC at least .16 (2nd offense). Prior record score 1, shared score. Assumes an offense on or after January 1, 2024. Standard range for the minimum 4 to 7 months, unless an open fact applies. Restrictive conditions if eligible. Mandatory minimum 90 days, or 1 year under §§ 3803, 3804 for an offense on or after December 22, 2025. Maximum 5 years, or 7 under §§ 3803, 3804 for an offense on or after December 22, 2025.',
    'Offer, original count 3, Theft by unlawful taking, Movable property (more than $2,000 to $25,000). Prior record score 1, shared score. Assumes an offense on or after January 1, 2024. Standard range for the minimum 2 to 5 months. Restrictive conditions if eligible. No mandatory minimum found. Maximum 7 years.',
  ]);
  const filed = row('charged');
  /* OGS 18 and 3 more for a deadly weapon used, 204 Pa. Code § 303a.3(b)(5)(i): OGS 21 at a score of 1, 66–78. An F-1: 20 years, 18 Pa.C.S. § 1103(1), and 50 for a third crime of violence, 42 Pa.C.S. § 9714(a)(2), as the app words it. */
  assert.match(
    filed[0],
    /^As charged, charge 1, Aggravated assault, .*Standard range for the minimum 66 to 78 months\. /,
  );
  /* Corrected by hand on December 27, 2026, for accepted decision A02: 50 years is only the pair of the 25-year minimum and no limit, so it is said with “or more”. */
  assert.match(
    filed[0],
    /Restrictive conditions are not in this range\..*Maximum 20 years, or 50 years or more under § 9714\.$/,
  );
  /* An aggravated assault in the same case closes restrictive conditions for all of it: 42 Pa.C.S. §§ 9802, 9804. */
  for (const t of filed.slice(1)) assert.match(t, /Restrictive conditions barred unless waived\./);
});
test('a case without an offer has no side, and a score that is not chosen is asked for once', () => {
  const c = caseOf([charge(THEFT)], { prs: null }),
    v = M.caseView(c).views[0],
    t = S.sayRow(v, c);
  assert.equal(
    t,
    'Charge 1, Theft by unlawful taking, Movable property (more than $2,000 to $25,000). Assumes an offense on or after January 1, 2024. Choose a prior record score. No mandatory minimum found. Maximum 7 years.',
  );
  assert.equal(S.sayTab(c, 1), 'Case, 1 charge');
  assert.equal(S.sayTab({ ...c, offer: [charge(THEFT)], side: 'offer' }, 1), 'Case, offer, 1 charge');
  assert.equal(S.sayTab({ ...c, offer: [charge(THEFT)] }, 1), 'Case, as charged, 1 charge');
});
test('a score of its own is named as that, and an upper end below 12 months is not said as 12', () => {
  /* OGS 12 at a score of 0: 9 - <12 (RC). */
  assert.equal(PRINTED.get('12')[0], '9 - <12 (RC)');
  assert.match(
    S.sayAnswer(bare('12', '0')),
    /^Assumes an offense on or after January 1, 2024\. Standard range for the minimum 9 to less than 12 months\. /,
  );
  const c = caseOf([{ ...charge(THEFT), own: '3' }, charge(DUI)]),
    x = M.caseView(c).views[0];
  /* OGS 8 at a score of 3: 4–7 (RC). */
  assert.match(
    S.sayRow(x, c),
    /Prior record score 3, for this charge only\. Assumes an offense on or after January 1, 2024\. Standard range for the minimum 4 to 7 months\./,
  );
});
test('the totals are said in the order of the screen, and with one charge there is no sum', () => {
  /* 5 and 7 years: together at most 7, one after the other 12. 4–7 and 2–5 months: 4 to 7, or 6 to 12. */
  const offer = view([charge(DUI), charge(THEFT)]),
    t = S.sayTotals(offer);
  /* Court view begins with the range since December 31, 2026, as Case does. */
  assert.match(
    t,
    /^Total exposure\. Assumes an offense on or after January 1, 2024\. Guideline range for the minimum 4 to 7 months concurrent, 6 to 12 months consecutive, unless an open fact applies\. Charges 1 and 2: probation with restrictive conditions \(RC\) may be allowed instead, if eligible\. Ordinary maximum 7 years concurrent, 12 years consecutive, unless an open fact applies\. /,
  );
  assert.match(t, /Mandatory minimum 90 days, unless an open fact applies\./);
  const single = S.sayTotals(view([charge(THEFT)]));
  assert.match(
    single,
    /^Exposure\. Assumes an offense on or after January 1, 2024\. Guideline range for the minimum 2 to 5 months\. Probation with restrictive conditions \(RC\) may be allowed instead, if eligible\. Maximum 7 years\./,
  );
  assert.doesNotMatch(single, /concurrent|consecutive|Total/);
  assert.equal(S.sayTotals(view([])), '');
});
test('a line of the results says what its button adds and to which side', () => {
  const e = id => list.find(x => x.id === id),
    c = caseOf([charge(AGG)]);
  assert.equal(
    S.sayAdd(e(DUI), { ...c, offer: [], side: 'offer' }),
    'Add § 3802(c), DUI: highest rate of alcohol: BAC at least .16 (2nd offense), M1, to the offer',
  );
  assert.equal(
    S.sayAdd(e(THEFT), c),
    'Add § 3921(a), Theft by unlawful taking: movable property (more than $2,000 to $25,000), F3, to the case',
  );
});
test('words that belong together stay together, and on a phone in double type a date breaks before its year only', () => {
  const S = '\u00a0', // a space that does not break
    now = t => M.nb(t).replaceAll(S, '~').replaceAll('\u2060', '');
  try {
    M.ties.loose = false;
    assert.equal(now('Closed until December 23, 2026, § 9122.'), 'Closed until December~23,~2026, §~9122.');
    assert.equal(now('A minimum of 20 to 26 months.'), 'A minimum of 20~to~26~months.');
    M.ties.loose = true;
    assert.equal(now('Closed until December 23, 2026, § 9122.'), 'Closed until December~23, 2026, §~9122.');
    assert.equal(now(`Closed until January${S}2027, §${S}9122.`), 'Closed until January 2027, §~9122.');
    /* Since the repair of December 27 a range and a list of charges may break there too, before “to” and before “and”: tied, they were wider than the line, and the word at the end was split. */
    assert.equal(now('A minimum of 20 to 26 months.'), 'A minimum of 20 to~26~months.');
    assert.equal(now('Not entered (charges 1, 2 and 4).'), 'Not entered (charges~1, 2 and~4).');
    assert.equal(now('18 Pa.C.S. §§ 9122 to 9122.5'), '18~Pa.C.S. §§~9122 to~9122.5');
  } finally {
    M.ties.loose = false;
  }
});
test('a day in the line of a charge stands by itself, with its mark and without its ties', () => {
  const parts = t => M.byDays(t).map(x => x.replaceAll('\u00a0', '~').replaceAll('\u2060', ''));
  assert.deepEqual(parts('5 years, or 7 under § 3804 for an offense on or after December 22, 2025'), [
    '5~years, or 7 under §~3804 for an offense on or after ',
    'December 22, 2025',
    '',
  ]);
  /* The comma goes with the day, so that no line begins with it. */
  assert.deepEqual(parts('From January 1, 2024 through June 1, 2025, or later'), [
    'From ',
    'January 1, 2024',
    ' through ',
    'June 1, 2025,',
    ' or later',
  ]);
  assert.deepEqual(parts('90 days, or 1 year'), ['90~days, or 1~year']);
  assert.deepEqual(parts(undefined), ['']);
});
test('the head of Court view counts the pages and keeps the number of a charge', () => {
  assert.equal(S.placeOf(1, 1, 2), 'Charge 1 of 2');
  assert.equal(S.placeOf(2, 2, 2), 'Charge 2 of 2');
  /* An offer without charge 1, and one with a charge that was added later. Never “Charge 4 of 2”. */
  assert.equal(S.placeOf(2, 1, 2), 'Charge 2 (1\u00a0of\u00a02)');
  assert.equal(S.placeOf(4, 2, 2), 'Charge 4 (2\u00a0of\u00a02)');
});
test('no line of the offense list is said with signs, holes or broken sentences', () => {
  const bad = [];
  list.forEach((e, i) => {
    const c = caseOf([charge(e.id)], { prs: String(i % 5) }),
      v = M.caseView(c),
      said = { row: S.sayRow(v.views[0], c), totals: S.sayTotals(v), add: S.sayAdd(e, c) };
    for (const [k, t] of Object.entries(said)) {
      /* “BAC at least .16” and “(35 P.S. § 780-114)” are words of the list itself. */
      const x = t.replace(/ \.\d+/g, ' n').replace(/\d+ (?:Pa\.C\.S\.|P\.S\.)/g, '');
      if (
        /undefined|null|NaN|\[object/.test(x) ||
        /\.\.|,,| [,.]|[:,]\./.test(x) ||
        /\d–\d/.test(x) ||
        /(?:^|[^(])\b(?:RC|RS|SL)\b|\d P\b/.test(x) ||
        /[\u00a0\u2060\u200b]/.test(x) ||
        /(?:Maximum|Mandatory minimum|Fines) [A-Z]/.test(x) ||
        (/months? of restrictive conditions/.test(x) && /are not in this range/.test(x))
      )
        bad.push(`${e.id} ${k}: ${t}`);
    }
  });
  assert.deepEqual(bad.slice(0, 6), [], bad.length + ' of ' + list.length);
});
test('what a search found is said without a hole, for every section of the offense list and for searches in words', () => {
  const said = q => flat(S.sayFound(narrow(find(q), {}), '6 lines', 0)),
    asked = [...new Set(list.map(e => e.cite.replace(/^.*§ /, '')))],
    all = [...asked, 'retail theft', 'theft', 'dui second', 'cocaine', 'assault'].map(q => [q, said(q)]);
  assert.match(said('3929(a)(1)'), /First offense, under \$150\? 6 lines\.$/);
  assert.deepEqual(
    all.filter(([, t]) => /undefined|null|NaN|\[object|\?\.|\.\./.test(t)),
    [],
  );
});
test.after(done);
