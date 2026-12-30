/* Item 9 [D01, D02, U04]. A finding that changes the offense gravity score is a fact of the count, with an answer and a basis. It is no longer only a note.
   The rule: 204 Pa. Code § 303a.3(b)(1) (the court decides at sentencing, by a preponderance of the evidence), (b)(3) (not for an element, not for a factor already in the assignment, not twice; the cap is 30; nothing at Levels G and H),
   (b)(4) (one point for a new enhancement that the guidelines do not provide for), (b)(5) to (7) and § 303a.12 (the points).
   Every range below is read from the hand copy of the printed matrix, tests/fixtures/matrix-303a.14.txt. Scores were added by hand from the printed list. No figure comes from the app. */
import fs from 'node:fs';
import {
  test,
  assert,
  server,
  M,
  list,
  mk,
  charge,
  caseOf,
  everywhere,
  nowhere,
  pages,
  row,
  flat,
  strings,
  done,
} from './review/kit.mjs';
/* Loaded before the first test: the runner starts at the next await, and closes the server when the tests it knows are over. */
const Findings = await server.ssrLoadModule('/src/engine/findings.mjs').catch(() => ({}));
test.after(done);

/* ---- the printed matrix ---- */
const CELLS = Object.fromEntries(
  fs
    .readFileSync('tests/fixtures/matrix-303a.14.txt', 'utf8')
    .split(/\r?\n/)
    .filter(l => l && l[0] !== '#')
    .map(l => l.split('|').map(x => x.trim()))
    .map(([ogs, ...c]) => [ogs, c.map(x => x.replace(/\s*~[A-H]$/, ''))]),
);
const plainCell = t =>
    flat(t)
      .replace(/\s*[-–]\s*/g, '-')
      .replace(/\s*\(\d+-\d+\)/, ''),
  cell = (ogs, prs = 0) => plainCell(CELLS[ogs][prs]),
  hours = ogs => /\((\d+)-(\d+)\)/.exec(CELLS[ogs][0]).slice(1).join(' to ');
test('the hand copy of the matrix holds the cells this item names', () => {
  assert.deepEqual(
    [cell(5), cell(6), cell(7), cell(8), cell(9), cell(9, 1), cell(27), cell(30)],
    ['12 P', '18 P', '24 P', '1-4 (RC)', '3-6 (RC)', '4-7 (RC)', '90-114', '162-186'],
  );
  assert.deepEqual([hours(5), hours(6)], ['125 to 150', '150 to 175']);
});

/* ---- how a count is read ---- */
const open = v => (Findings.openFindings ? Findings.openFindings(v.row) : []);
const YES = ['admitted', 'agreed', 'found'],
  at = (id, facts = {}, prs = '0') => M.charge(mk(id, facts), prs, 1),
  own = v => [v.row.ogs, v.range && plainCell(v.range.printed)],
  /* the other scores that stand beside the printed one, for the count's own grade */
  others = v => v.ranges.filter(b => b.family === 'score').map(b => [b.ogs, plainCell(b.range.printed)]),
  score = (n, prs = 0) => [String(n), cell(n, prs)],
  left = v =>
    flat(
      M.leftOutOf([v])
        .map(x => x.why + ' ' + x.cite)
        .join(' | '),
    ),
  notes = v =>
    flat(
      M.notesFor(v)
        .map(n => n.text)
        .join(' | '),
    ),
  said = v => flat(v.applied.join(' | ')),
  asked = v => M.asksOf(v);
const is = (v, n, more = [], why = '') => {
  assert.deepEqual(own(v), score(n), why + ' printed');
  assert.deepEqual(
    others(v),
    more.map(x => score(x)),
    why + ' beside it',
  );
};

/* ---- 18 Pa.C.S. § 3502(d.1): an animal harmed in a burglary ---- */
const BURGLARY = 397; // § 3502(a)(4), not a home, no person present, F-2, OGS 8
test('ordinary burglary, § 3502(a)(4), F-2, at score 0: 8 and 1 to 4 months, and with the finding 9 and 3 to 6', () => {
  const e = list.find(x => x.id === BURGLARY);
  assert.deepEqual([e.cite, e.cls, e.ogs, e.me], ['18 Pa.C.S. § 3502(a)(4)', 'F-2', '8', 'E']);
  /* not known: both */
  for (const answer of ['', 'alleged']) {
    const v = at(BURGLARY, { animal: answer });
    is(v, 8, [9], 'answer “' + answer + '”');
    assert.match(flat(v.range.words), /^1 to 4 months/);
    assert.match(flat(v.ranges[0].range.words), /^3 to 6 months/);
    assert.equal(left(v), '');
    assert.equal(said(v), '');
  }
  /* no: the ordinary one alone, with the reason */
  const no = at(BURGLARY, { animal: 'no' });
  is(no, 8);
  assert.match(left(no), /no domestic animal was harmed or killed/);
  /* yes, however it is known: the higher one alone, as a step of its own */
  for (const basis of YES) {
    const v = at(BURGLARY, { animal: basis });
    is(v, 9, [], basis);
    assert.match(flat(v.range.words), /^3 to 6 months/);
    assert.match(said(v), /Domestic animal harmed or killed, \+1/);
    assert.match(notes(v), /court decides .*at sentencing, by a preponderance of the evidence/);
    assert.equal(left(v), '');
  }
  /* the maximum of the crime does not move */
  for (const a of ['', 'no', 'found']) assert.equal(flat(at(BURGLARY, { animal: a }).max), '10 years');
});
test('the basis is kept and told', () => {
  assert.match(notes(at(BURGLARY, { animal: 'admitted' })), /as admitted/);
  assert.match(notes(at(BURGLARY, { animal: 'agreed' })), /as the parties agreed/);
  assert.match(notes(at(BURGLARY, { animal: 'found' })), /as the court found/);
  assert.match(notes(at(BURGLARY, { animal: 'alleged' })), /only alleged/);
});
test('harm that was already counted is not added twice, § 303a.3(b)(3)', () => {
  const v = at(BURGLARY, { animal: 'counted' });
  is(v, 8);
  assert.match(left(v), /already counted/);
  assert.match(left(v), /303a\.3\(b\)\(3\)/);
  assert.equal(said(v), '');
});
test('every burglary and trespass line with the mark takes one point for a harmed animal, and no more', () => {
  const LINES = [
    [393, 15],
    [394, 13],
    [395, 10],
    [396, 9],
    [397, 8],
    [398, 10],
    [399, 7],
    [400, 8],
    [405, 7],
    [407, 7],
    [409, 7],
    [410, 7],
  ];
  for (const [id, n] of LINES) {
    const e = list.find(x => x.id === id);
    assert.match(e.cite, /^18 Pa\.C\.S\. § 350[23]\(/);
    assert.equal(+e.ogs, n, e.cite);
    is(at(id), n, [n + 1], e.cite + ' not known');
    is(at(id, { animal: 'found' }), n + 1, [], e.cite + ' found');
    is(at(id, { animal: 'no' }), n, [], e.cite + ' no');
  }
  /* 2 and 3 are both restorative sanctions, so the range reads the same and only the hours differ: 50 to 75, and 75 to 100. */
  for (const id of [406, 408]) {
    assert.equal(+list.find(x => x.id === id).ogs, 2);
    is(at(id), 2, [], id + ' not known');
    assert.match(notes(at(id)), /2 without this finding and 3 with it/);
    assert.match(notes(at(id)), new RegExp(`from ${hours(2)} hours to ${hours(3)} hours`));
    is(at(id, { animal: 'found' }), 3, [], id + ' found');
    is(at(id, { animal: 'no' }), 2, [], id + ' no');
  }
});
/* 42 Pa.C.S. § 9754(a): probation cannot be longer than the maximum, which is one year for a third-degree misdemeanor, 18 Pa.C.S. § 1104(3). So OGS 5 and OGS 6 both bring 12 months of probation, and only the hours differ. */
test('defiant trespass, M-3: 12 months of probation either way, and the hours go from 125–150 to 150–175', () => {
  for (const id of [401, 402, 403, 404]) {
    const v = at(id),
      yes = at(id, { animal: 'found' });
    assert.equal(v.row.ogs, '5');
    assert.equal(yes.row.ogs, '6');
    assert.match(flat(v.range.words), /^12 months .*probation/);
    assert.match(flat(yes.range.words), /^12 months .*probation/);
    assert.match(flat(v.range.hours), /125 to 150 hours/);
    assert.match(flat(yes.range.hours), /150 to 175 hours/);
    assert.match(notes(v), /5 without this finding and 6 with it/);
    assert.match(notes(v), /12 months of probation either way/);
    assert.match(notes(v), /150 to 175 hours/);
    assert.ok(
      open(v).some(q => q.id === 'animal'),
      'the open question is listed although the range is the same',
    );
  }
});
test('where damage to an animal sets the grade, the question is about other harm: § 3503(b.3)(3)(iii)', () => {
  for (const id of [409, 410]) {
    const q = open(at(id)).find(x => x.id === 'animal');
    assert.match(flat(q.question), /[Aa]part from the damage that sets this grade/);
  }
  assert.doesNotMatch(flat(open(at(405)).find(x => x.id === 'animal').question), /apart from/i);
});

/* ---- 18 Pa.C.S. § 2706: the grade and the target are two questions ---- */
const M1 = [2295, 2296, 2297], // (a)(1), (2), (3), M-1, OGS 7
  F3 = [124, 125, 126]; // the same, F-3, occupants diverted, OGS 8
const grades = v => v.info.branches.filter(b => b.family === 'grade').map(b => [b.grade, String(b.ogs)]);
test('a threat, M-1, at score 0: December 20 and December 21, 2026, with a covered target', () => {
  for (const id of M1) {
    const e = list.find(x => x.id === id);
    assert.deepEqual([e.cls, e.ogs], ['M-1', '7'], e.cite);
    const f = (d, t) => at(id, { offenseDate: d, schoolTarget: t, diverted: 'no' });
    /* the day before: 24 months of probation, whatever the target was */
    for (const t of ['', 'found', 'no']) {
      const v = f('2026-12-20', t);
      is(v, 7, [], 'December 20, target “' + t + '”');
      assert.match(flat(v.range.words), /^24 months .*probation/);
      if (t !== 'no') assert.match(left(v), /December 21, 2026/);
    }
    /* the day itself */
    const yes = f('2026-12-21', 'found');
    is(yes, 8);
    assert.match(flat(yes.range.words), /^1 to 4 months/);
    assert.equal(yes.range.rc, true, 'restrictive conditions are open at OGS 8');
    assert.match(said(yes), /\+1/);
    is(f('2026-12-21', ''), 7, [8], 'December 21, target not known');
    is(f('2026-12-21', 'alleged'), 7, [8], 'December 21, target only alleged');
    is(f('2027-02-01', 'agreed'), 8);
    /* no day entered: both, and the day is what is missing */
    const undated = f('', 'found');
    is(undated, 7, [8], 'no day');
    assert.match(strings(undated.info.branches.map(b => b.needs)).join(' '), /day of the offense/);
  }
});
test('a target that is not covered triggers nothing, on any date', () => {
  for (const d of ['', '2026-12-20', '2026-12-21', '2027-06-01'])
    for (const id of [...M1, ...F3]) {
      const v = at(id, { offenseDate: d, schoolTarget: 'no' });
      assert.deepEqual(others(v), [], id + ' ' + d);
      assert.equal(v.row.ogs, M1.includes(id) ? '7' : '8');
      assert.match(left(v), /not against a school entity or an institution of higher education/);
    }
});
test('diversion of operations is a separate question. It decides the grade and never adds the point', () => {
  for (const [i, id] of M1.entries()) {
    const day = { offenseDate: '2026-12-21', schoolTarget: 'no' };
    /* not known: the chosen misdemeanor, with the felony beside it: 7 years, OGS 8 */
    const v = at(id, day);
    assert.equal(v.row.grade, 'M-1');
    assert.deepEqual(grades(v), [['F-3', '8']]);
    assert.ok(asked(v).includes('diverted'));
    /* yes: the felony line, 8, and no extra point */
    const yes = at(id, { ...day, diverted: 'yes' });
    assert.deepEqual([yes.row.grade, ...own(yes)], ['F-3', ...score(8)]);
    assert.equal(yes.row.entry.id, F3[i]);
    assert.deepEqual(others(yes), []);
    assert.equal(flat(yes.max), '7 years');
    assert.equal(said(yes), '');
    /* no: the misdemeanor alone */
    const no = at(id, { ...day, diverted: 'no' });
    assert.deepEqual([no.row.grade, ...own(no), grades(no).length], ['M-1', ...score(7), 0]);
    assert.equal(flat(no.max), '5 years');
  }
});
test('where a question decides the grade, no note sends the reader to look for another line', () => {
  for (const id of [...M1, ...F3])
    for (const diverted of ['', 'yes', 'no'])
      assert.doesNotMatch(
        notes(at(id, { diverted })),
        /line of another grade|Use the line whose facts match/,
        id + ' ' + diverted,
      );
  /* a subsection whose grade the app does not ask about keeps the note: § 3502(a)(4) is an F-1 when the person meant to take a drug */
  assert.match(
    notes(at(BURGLARY)),
    /This subsection also has a line of another grade \(F-1\)\. Use the line whose facts match\./,
  );
});
test('the F-3 branch: 8, and with a covered target from December 21, 2026, 9', () => {
  for (const [i, id] of F3.entries()) {
    const e = list.find(x => x.id === id),
      f = (d, t) => at(id, { offenseDate: d, schoolTarget: t, diverted: 'yes' });
    assert.deepEqual([e.cls, e.ogs], ['F-3', '8'], e.cite);
    is(f('2026-12-20', 'found'), 8);
    is(f('2026-12-21', 'found'), 9);
    assert.match(flat(f('2026-12-21', 'found').range.words), /^3 to 6 months/);
    is(f('2026-12-21', ''), 8, [9]);
    is(f('2026-12-21', 'no'), 8);
    /* the answer that nobody was diverted moves the count to the misdemeanor */
    const m = at(id, { offenseDate: '2026-12-21', schoolTarget: 'found', diverted: 'no' });
    assert.deepEqual([m.row.grade, m.row.entry.id, ...own(m)], ['M-1', M1[i], ...score(8)]);
  }
});
test('the other grade carries what was found about this count: the target and a weapon', () => {
  const v = at(2295, { offenseDate: '2026-12-21', schoolTarget: 'found' });
  is(v, 8);
  assert.deepEqual(grades(v), [['F-3', '9']], 'the felony counts the same finding');
  /* a deadly weapon used adds 3, § 303a.12: 7 + 3 and 8 + 3 */
  const w = at(2295, { offenseDate: '2026-12-01', dw: 'used' });
  assert.equal(w.row.ogs, '10');
  assert.deepEqual(grades(w), [['F-3', '11']]);
  /* the same in the other files that settle a grade: § 2904, F-3 8 and M-2 5, with a family or household member, +2 */
  const c = list.find(x => x.cite === '18 Pa.C.S. § 2904(a)' && x.cls === 'F-3'),
    k = at(c.id, { dv: true });
  assert.equal(+k.row.ogs, +c.ogs + 2);
  for (const b of k.info.branches.filter(b => b.family === 'grade')) assert.equal(+b.ogs, +b.entry.ogs + 2, b.grade);
});
test('the point for a threat is marked provisional, says where it comes from, and gives no date for the Commission', () => {
  const v = at(2295, { offenseDate: '2026-12-21', schoolTarget: 'found' });
  assert.match(
    notes(v),
    /Commission has not adopted a rule of its own for this point\. It comes from the general rule for new enhancements/,
  );
  assert.match(said(v), /provisional/);
  assert.match(
    M.notesFor(v)
      .map(n => n.cite)
      .join(' '),
    /2706\(d\.1\), \(e\).*303a\.3\(b\)\(4\)/,
  );
  assert.doesNotMatch(notes(v), /March|Barthalow/);
});

/* ---- 18 Pa.C.S. § 6301(e): a mandated reporter ---- */
test('corruption of minors by a mandated reporter: 10, and 11 from August 26, 2025', () => {
  const id = 1189;
  assert.deepEqual(
    [list.find(e => e.id === id).cite, list.find(e => e.id === id).ogs],
    ['18 Pa.C.S. § 6301(a)(1)(ii)', '10'],
  );
  const f = (d, r) => at(id, { offenseDate: d, reporter: r });
  is(f('2025-08-25', 'found'), 10);
  assert.match(left(f('2025-08-25', 'found')), /August 26, 2025/);
  is(f('2025-08-26', 'found'), 11);
  is(f('2025-08-26', ''), 10, [11]);
  is(f('2025-08-26', 'no'), 10);
  is(f('', ''), 10, [11]);
  is(f('', 'found'), 10, [11]);
  /* the subsection names (a)(1)(ii) alone */
  for (const other of [2574, 2575]) {
    assert.match(list.find(e => e.id === other).cite, /^18 Pa\.C\.S\. § 6301/);
    assert.ok(!asked(at(other)).includes('reporter'));
    assert.deepEqual(others(at(other, { offenseDate: '2026-01-01', reporter: 'found' })), []);
    assert.equal(
      at(other, { offenseDate: '2026-01-01', reporter: 'found' }).row.ogs,
      list.find(e => e.id === other).ogs,
    );
  }
});

/* ---- 75 Pa.C.S. §§ 3732 and 3732.1 with a conviction under § 3316.1 ----
   Act 18 of 2024 was signed on June 5, 2024 and took effect in 12 months. For the first 12 months after that a driver could only be given a written warning, § 3316.1(g). An offense on June 6, 2026 is past it on every count. June 5, 2026 is disputed. */
test('homicide and aggravated assault by vehicle with a handheld-device conviction: 12 to 13 and 11 to 12, from June 6, 2026', () => {
  for (const [id, n, most] of [
    [1767, 12, '12 years'],
    [1772, 11, '9 years'],
  ]) {
    assert.equal(+list.find(e => e.id === id).ogs, n);
    const f = (d, p) => at(id, { offenseDate: d, phone: p });
    is(f('2026-06-04', 'found'), n);
    assert.match(left(f('2026-06-04', 'found')), /June 6, 2026/);
    is(f('2026-06-06', 'found'), n + 1);
    is(f('2026-06-06', ''), n, [n + 1]);
    is(f('2026-06-06', 'no'), n);
    is(f('', 'found'), n, [n + 1]);
    /* the disputed day: both, even with the conviction */
    is(f('2026-06-05', 'found'), n, [n + 1]);
    assert.match(flat(strings(f('2026-06-05', 'found').info.branches.map(b => b.needs)).join(' ')), /June 5, 2026/);
    /* the longer maximum needs the notice of § 3732(b)(2) or § 3732.1(b)(3), so it stands beside the ordinary seven years */
    const v = f('2026-06-06', 'found');
    assert.equal(flat(v.max), '7 years');
    assert.deepEqual(
      M.altsOf(v.solo, 'maximum').map(a => flat(a.both || a.together)),
      [most],
    );
    assert.match(flat(strings(M.altsOf(v.solo, 'maximum')).join(' ')), /indictment or information/);
    assert.deepEqual(M.altsOf(f('2026-06-06', 'no').solo, 'maximum'), []);
    assert.deepEqual(M.altsOf(f('2026-06-04', 'found').solo, 'maximum'), []);
  }
});
test('a line that already counts a category factor takes no such point as decided', () => {
  for (const [id, n] of [
    [1763, 16],
    [1764, 16],
    [1765, 14],
    [1766, 14],
    [1768, 15],
    [1769, 15],
    [1770, 13],
    [1771, 13],
  ]) {
    const v = at(id, { offenseDate: '2026-07-01', phone: 'found' });
    is(v, n, [n + 1], String(id));
    assert.match(
      flat(strings(v.info.branches.filter(b => b.family === 'score').map(b => b.needs)).join(' ')),
      /already counts/,
    );
    is(at(id, { offenseDate: '2026-07-01', phone: 'no' }), n);
  }
});

/* ---- 18 Pa.C.S. § 3301 and 42 Pa.C.S. § 9720.6: arson ---- */
const ARSON = [
    [333, 15],
    [334, 13],
    [337, 15],
    [338, 13],
    [343, 15],
    [345, 18],
    [347, 18],
    [349, 15],
  ],
  FIRES = ['arsonPeople', 'arsonDamage', 'arsonDevice'],
  no3 = { arsonPeople: 'no', arsonDamage: 'no', arsonDevice: 'no' };
test('arson, F-1: each finding alone adds two points, once', () => {
  for (const [id, n] of ARSON) {
    const e = list.find(x => x.id === id);
    assert.match(e.cite, /^18 Pa\.C\.S\. § 3301\(a(\.1)?\)\(1\)/);
    assert.deepEqual([e.cls, +e.ogs, /E/.test(e.me)], ['F-1', n, true], e.cite);
    is(at(id), n, [n + 2], id + ' not known');
    is(at(id, no3), n, [], id + ' no');
    for (const k of FIRES) is(at(id, { ...no3, [k]: 'found' }), n + 2, [], id + ' ' + k);
  }
});
test('two or three arson findings: two points are settled, and adding each of them is shown as an open question', () => {
  /* § 303a.3(b)(6)(v)(B) says “one or more of the following factors”; § 303a.12 prints each on a line of its own. */
  is(at(333, { ...no3, arsonPeople: 'found', arsonDamage: 'found' }), 17, [19]);
  is(at(333, { arsonPeople: 'found', arsonDamage: 'agreed', arsonDevice: 'admitted' }), 17, [21]);
  const v = at(333, { ...no3, arsonPeople: 'found', arsonDamage: 'found' });
  assert.match(notes(v), /[Ww]hether two findings add up is an open question/);
});
test('a device that is already the deadly weapon is not counted again as an incendiary device', () => {
  const w = { ...no3, dw: 'used' }; // 15 + 3
  is(at(333, w), 18);
  const v = at(333, { ...w, arsonDevice: 'found' });
  is(v, 18, [20], 'the same object would count twice');
  assert.match(
    notes(v),
    /It is not known whether the deadly weapon counted here is the explosive or incendiary device itself, so both results are shown/,
  );
  assert.doesNotMatch(notes(v), /counts 2 points/, 'no note claims points that the score does not hold');
  assert.match(notes(v), /This score counts 3 points because the person used a deadly weapon/);
  assert.deepEqual(
    open(v).map(x => [x.id, x.answered, x.from, x.to]),
    [
      ['arsonDevice', true, 18, 20],
      ['gang', false, 18, 20],
    ],
  );
  is(at(333, { ...w, arsonDevice: 'found', arsonPeople: 'found' }), 20, [22], 'people inside is another fact');
});
test('a lower grade of arson takes nothing, because the list marks no such line, and the note says so', () => {
  for (const id of [351, 352, 353, 354, 355, 356, 357, 358, 2349, 2350, 2351]) {
    const e = list.find(x => x.id === id);
    assert.match(e.cite, /^18 Pa\.C\.S\. § 3301/);
    assert.doesNotMatch(e.cls, /^F-1/);
    const v = at(id, { arsonPeople: 'found', arsonDamage: 'found', arsonDevice: 'found' });
    assert.equal(v.row.ogs, e.ogs, e.cite);
    assert.deepEqual(others(v), []);
    assert.ok(!asked(v).some(a => FIRES.includes(a)));
    assert.match(notes(v), /marks no lower-grade arson line/);
  }
});
test('murder by arson is at Level H and takes no points', () => {
  for (const id of [341, 342, 350]) {
    const e = list.find(x => x.id === id),
      v = at(id, { arsonPeople: 'found' });
    assert.match(e.ogs, /^H/);
    assert.equal(v.row.ogs, e.ogs);
    assert.deepEqual(others(v), []);
    assert.ok(!asked(v).some(a => FIRES.includes(a)));
  }
});
test('the arson questions give their exact limits', () => {
  const q = Object.fromEntries(open(at(333)).map(x => [x.id, flat(x.question + ' ' + x.why)]));
  assert.match(q.arsonPeople, /[Mm]ore than three people/);
  assert.match(q.arsonPeople, /[Ee]xactly three is not enough/);
  assert.match(q.arsonDamage, /more than \$1 million/);
  assert.match(q.arsonDamage, /[Ee]xactly \$1,000,000 is not enough/);
  assert.match(q.arsonDevice, /5515\(a\)/);
});

/* ---- 18 Pa.C.S. § 3133(e)(2): sexual extortion ---- */
test('sexual extortion with a suicide or an attempt within 90 days: one point on each score', () => {
  const l = list.filter(e => /^18 Pa\.C\.S\. § 3133\(/.test(e.cite));
  assert.equal(l.length, 24);
  assert.deepEqual([...new Set(l.map(e => e.ogs))].sort(), ['10', '7', '9']);
  for (const e of l) {
    is(at(e.id), +e.ogs, [+e.ogs + 1], e.cite);
    is(at(e.id, { suicide: 'found' }), +e.ogs + 1, [], e.cite);
    is(at(e.id, { suicide: 'no' }), +e.ogs, [], e.cite);
  }
  const q = flat(strings(open(at(l[0].id)).find(x => x.id === 'suicide')).join(' '));
  assert.match(q, /within 90 days/i);
  assert.match(q, /[Dd]ay 90 still counts/);
  assert.match(q, /without serious bodily injury does not/);
});

/* ---- 18 Pa.C.S. § 6312 and 42 Pa.C.S. § 9720.5: images ---- */
const HELD = 1211, // § 6312(d), 13 to under 18, first offense, F-3, OGS 9
  rest = { nature: 'no', childKnown: 'no' };
test('the number of images: a picture counts one and a video fifty, with every limit', () => {
  assert.equal(list.find(e => e.id === HELD).ogs, '9');
  for (const [pictures, videos, add] of [
    ['0', '0', 0],
    ['50', '0', 0],
    ['51', '0', 1],
    ['200', '0', 1],
    ['201', '0', 2],
    ['500', '0', 2],
    ['501', '0', 3],
    ['0', '1', 0],
    ['1', '1', 1],
    ['0', '4', 1],
    ['1', '4', 2],
    ['0', '10', 2],
    ['1', '10', 3],
    ['0', '11', 3],
  ])
    is(at(HELD, { ...rest, pictures, videos, images: 'found' }), 9 + add, [], `${pictures} pictures, ${videos} videos`);
});
test('an unknown number shows each step once, and a number that is only alleged stands beside the ordinary score', () => {
  is(at(HELD, rest), 9, [10, 11, 12]);
  is(at(HELD, { ...rest, pictures: '300', videos: '0' }), 9, [11]);
  is(at(HELD, { ...rest, pictures: '300', videos: '0', images: 'alleged' }), 9, [11]);
  is(at(HELD, { ...rest, pictures: '300', videos: '0', images: 'counted' }), 9);
  is(at(HELD, { ...rest, pictures: '50', videos: '0' }), 9, []);
  /* 60 pictures are proved and nobody has counted the videos: more than 50 is certain, more is open */
  is(at(HELD, { ...rest, pictures: '60', images: 'found' }), 10, [11, 12]);
});
test('the totals of a case keep every step of the number of images', () => {
  const e = list.find(x => x.id === 1204);
  assert.deepEqual([e.cite, e.ogs], ['18 Pa.C.S. § 6312(c)', '15']);
  const view = M.caseView(caseOf([charge(1204, rest)], { prs: '0' }), 'charged'),
    alts = row(view, 'range').alts.map(a =>
      plainCell(
        (a.both || a.together)
          .replace(/ to less than /, '-<')
          .replace(/ to /, '-')
          .replace(/ months.*/, ''),
      ),
    );
  for (const n of [16, 17, 18]) assert.ok(alts.includes(cell(n)), n + ': ' + cell(n) + ' in ' + alts.join(', '));
});
test('the nature of the images and a known child: one point each, and one question at a time', () => {
  const n0 = { pictures: '10', videos: '0', images: 'found' };
  is(at(HELD, { ...n0, nature: 'found', childKnown: 'no' }), 10);
  is(at(HELD, { ...n0, nature: 'no', childKnown: 'agreed' }), 10);
  is(at(HELD, { ...n0, nature: 'found', childKnown: 'found' }), 11);
  is(at(HELD, n0), 9, [10], 'both open: one line for the same score');
  is(at(HELD), 9, [10, 11, 12], 'three open: never every combination');
  is(at(HELD, { pictures: '501', videos: '0', images: 'found', nature: 'found', childKnown: 'found' }), 14);
  assert.deepEqual(
    open(at(HELD))
      .filter(q => q.kind === 'finding')
      .map(q => q.id),
    ['images', 'nature', 'childKnown'],
  );
});
test('every line of § 6312 with the mark takes these points', () => {
  const l = list.filter(e => /^18 Pa\.C\.S\. § 6312\([bcd]\)/.test(e.cite));
  assert.equal(l.length, 30);
  for (const e of l) {
    assert.ok(/E/.test(e.me), e.cite);
    const f = { ...rest, prepubescent: 'no', pictures: '51', videos: '0', images: 'found' };
    is(at(e.id, f), +e.ogs + 1, [], e.id);
  }
});
test('indecent contact that the line already counts is not counted again as the nature of the images', () => {
  for (const id of [1196, 1205, 1217]) {
    assert.match(list.find(e => e.id === id).desc, /when indecent contact depicted/);
    assert.match(
      flat(open(at(id)).find(q => q.id === 'nature').question),
      /^Apart from the indecent contact this line already counts/,
    );
  }
  assert.doesNotMatch(flat(open(at(1193)).find(q => q.id === 'nature').question), /[Aa]part from/);
});
test('a prepubescent child on the 10 to 12 line of § 6312(c): the list prints two scores, so both stand', () => {
  const f = { ...rest, pictures: '1', videos: '0', images: 'found' };
  for (const [id, n] of [
    [1207, 14],
    [1208, 15],
  ]) {
    assert.match(list.find(e => e.id === id).desc, /10-<13 yrs\. or determination of prepubescence/);
    is(at(id, { ...f, prepubescent: 'found' }), n, [n + 1]);
    is(at(id, f), n, [n + 1]);
    is(at(id, { ...f, prepubescent: 'no' }), n);
  }
});

/* ---- 18 Pa.C.S. §§ 3011, 3012, 3024: trafficking and servitude ---- */
const FORCE = 218, // § 3012(b)(1), caused serious harm, F-1, OGS 15
  none3 = { servitude: 'labor', victimTeen: 'no', victimChild: 'no', gravest: 'no' };
test('involuntary servitude: sexual servitude +2, a victim of 13 to 17 +2, a victim under 13 +4', () => {
  assert.deepEqual(
    [list.find(e => e.id === FORCE).cite, list.find(e => e.id === FORCE).ogs],
    ['18 Pa.C.S. § 3012(b)(1)', '15'],
  );
  is(at(FORCE, none3), 15);
  is(at(FORCE, { ...none3, servitude: 'found' }), 17);
  is(at(FORCE, { ...none3, victimTeen: 'found' }), 17);
  is(at(FORCE, { ...none3, victimChild: 'found' }), 19);
  is(at(FORCE, { ...none3, servitude: 'found', victimTeen: 'found' }), 19);
  is(at(FORCE, { ...none3, servitude: 'found', victimChild: 'found' }), 21);
  /* one victim cannot be both, so the two ages are never added together */
  is(at(FORCE, { ...none3, victimTeen: 'found', victimChild: 'found' }), 19);
  is(at(FORCE, { ...none3, servitude: '', victimTeen: '', victimChild: '' }), 15, [17, 19]);
});
test('kidnapping, rape or involuntary deviate sexual intercourse in the course of it: a score of 27, and up to life, 42 Pa.C.S. § 9720.2', () => {
  const v = at(FORCE, { ...none3, gravest: 'found' });
  is(v, 27);
  assert.match(flat(v.range.words), /^90 to 114 months/);
  assert.equal(flat(v.max), '20 years');
  assert.deepEqual(
    M.altsOf(v.solo, 'maximum').map(a => flat(a.both || a.together)),
    ['Life'],
  );
  assert.match(flat(strings(M.altsOf(v.solo, 'maximum')).join(' ')), /jury/);
  is(at(FORCE, { ...none3, gravest: '' }), 15, [27]);
  /* whether other points go on top of 27 is open: 27 + 4 would be 31, and the cap is 30 */
  is(at(FORCE, { ...none3, gravest: 'found', victimChild: 'found' }), 27, [30]);
  /* once the score is set, what is not known does not move it, and it can still be answered */
  const set = at(FORCE, { servitude: '', victimTeen: '', victimChild: '', gravest: 'found' });
  is(set, 27);
  assert.deepEqual(
    M.questionsOf(set.row).map(q => q.id),
    ['servitude', 'victimTeen', 'victimChild', 'gravest'],
  );
  /* a weapon is not added on top either, and the note says that this is open */
  const w = at(FORCE, { ...none3, gravest: 'found', dw: 'used', dwBasis: 'found' });
  is(w, 27, [30]);
  assert.match(
    flat(notes(w)),
    /not added on top of it: the person used a deadly weapon\. Whether they go on top of 27 is an open question/,
  );
});
test('points that already pass 27 are not cut back to it: the three results stand side by side', () => {
  /* § 3012(b)(3), kidnapping as the means, OGS 18. Sexual servitude 2, a victim under 13 4, a weapon used 3, a household member 2: 29. The table prints “OGS 27” for a rape in the course of it, and does not say what that does to the other points. */
  const e = list.find(x => x.id === 222);
  assert.deepEqual([e.cite, e.ogs], ['18 Pa.C.S. § 3012(b)(3)', '18']);
  const all = {
      servitude: 'found',
      victimTeen: 'no',
      victimChild: 'found',
      gravest: 'found',
      dw: 'used',
      dwBasis: 'found',
      dv: 'admitted',
    },
    v = at(222, all);
  /* The range at 29 is 138 to 162. A first-degree felony has a maximum of 20 years, so the longest minimum is 120 months, 42 Pa.C.S. § 9756(b)(1). With the maximum of life in § 9720.2 the whole range is open. */
  assert.equal(flat(v.range.words), '120 months (10 years)');
  is(v, 29, [27, 30, 29]);
  assert.equal(
    flat(M.rangeAltName(v.ranges[2], v)),
    'With kidnapping, rape or involuntary deviate sexual intercourse in the course of it, as entered (longer maximum)',
  );
  assert.match(
    notes(v),
    /For that the table sets a score of 27, and the points already give 29\. Whether 27 takes their place, or they go on top of it, is an open question\./,
  );
  assert.doesNotMatch(notes(v), /This score is set at 27/);
  assert.match(
    notes(v),
    /This score counts 2 points because the violation involved sexual servitude, as the court found,? and 4 points because the victim was under 13, as the court found\./,
  );
  /* the age is not known yet: 25 without it, so the score is 27, and 29 if the victim was under 13 */
  const w = at(222, { ...all, victimChild: '' });
  assert.equal(w.row.ogs, '27');
  assert.ok(others(w).some(([n]) => n === '29'));
  assert.deepEqual(
    open(w)
      .filter(x => x.kind === 'finding')
      .map(x => [x.id, x.from, x.to]),
    [['victimChild', 27, 29]],
  );
});
test('how the points are counted beside 27 never decides the maximum: life is told once, for the crime that brings it', () => {
  const all = {
      servitude: 'found',
      victimTeen: 'no',
      victimChild: 'found',
      gravest: 'found',
      dw: 'used',
      dwBasis: 'found',
      dv: 'admitted',
    },
    life = v =>
      M.altsOf(v.solo, 'maximum')
        .filter(a => /^finding-/.test(a.id))
        .map(a => a.id);
  assert.deepEqual(life(at(222, all)), ['finding-gravest-maximum']);
  assert.deepEqual(life(at(FORCE, { ...none3, gravest: 'found', victimChild: 'found' })), ['finding-gravest-maximum']);
  assert.deepEqual(life(at(FORCE, { ...none3, gravest: '' })), ['finding-gravest']);
});
test('sexual servitude is an element of § 3011(a)(1) and (2), and the lines at 27 already hold every factor', () => {
  for (const id of [212, 214, 2688]) {
    const v = at(id, { ...none3, servitude: 'found' });
    assert.match(list.find(e => e.id === id).cite, /^18 Pa\.C\.S\. § 3011\(a\)\([12]\)$/);
    is(v, 15, [], String(id));
    assert.ok(!asked(v).includes('servitude'), id + ' does not ask what is an element');
    is(at(id, { ...none3, victimTeen: 'found' }), 17);
  }
  for (const id of [213, 215, 2687]) {
    const v = at(id, { servitude: 'found', victimTeen: 'found', victimChild: 'found', gravest: 'found' });
    is(v, 27, [], String(id));
    for (const a of ['servitude', 'victimTeen', 'victimChild', 'gravest'])
      assert.ok(!asked(v).includes(a), id + ' ' + a);
  }
  for (const id of [216, 217]) is(at(id, { ...none3, servitude: 'found' }), 15, [], String(id)); // labor servitude, 13 + 2
});
test('the 40 years of § 3011(b) need a minor: an adult victim leaves the 20 years, and one open answer leaves both', async () => {
  /* § 3011(b): not more than 40 years if the violation “results in a minor being subjected to sexual servitude” in a course of conduct. § 1103(1): 20 years for any other first-degree felony. */
  for (const id of [212, 214, 2688]) {
    const max = f => flat(at(id, { ...none3, ...f }).max);
    assert.equal(max({}), '20 years', id + ' adult');
    for (const f of [
      { victimTeen: '' },
      { victimChild: '' },
      { victimTeen: 'found' },
      { victimChild: 'admitted' },
      { victimTeen: 'alleged' },
      { victimChild: 'counted' },
    ])
      assert.equal(max(f), '20 or 40 years', id + ' ' + JSON.stringify(f));
    /* an attempt follows the completed crime */
    const tried = at(id, { ...none3, inchoate: true });
    assert.equal(flat(tried.max), '20 years');
    assert.doesNotMatch(flat(notes(tried)), /40 years/);
    assert.equal(flat(at(id, { ...none3, victimTeen: '', inchoate: true }).max), '20 or 40 years');
  }
  for (const id of [213, 215]) assert.equal(flat(at(id, none3).max), '40 years', 'the line already counts a minor');
  const adult = at(212, none3);
  assert.deepEqual(
    M.leftOutOf([adult])
      .filter(x => /40-year/.test(x.title))
      .map(x => [x.title, x.why, x.cite]),
    [
      [
        'The 40-year maximum for trafficking in minors',
        'It needs a minor. You answered that the victim was neither 13 to 17 nor under 13.',
        '18 Pa.C.S. § 3011(b)',
      ],
    ],
  );
  assert.equal(M.leftOutOf([at(212, { ...none3, victimTeen: '' })]).filter(x => /40-year/.test(x.title)).length, 0);
});
test('the kidnapping that is the means of § 3012(b)(3) does not raise its own line', () => {
  for (const id of [222, 223])
    assert.match(
      flat(open(at(id)).find(q => q.id === 'gravest').question),
      /^Apart from the kidnapping this line already counts/,
    );
  assert.doesNotMatch(flat(open(at(FORCE)).find(q => q.id === 'gravest').question), /[Aa]part from/);
});
test('one answer about sexual servitude serves the score and the registration rule, 42 Pa.C.S. § 9799.14(c)(1.4)', () => {
  const tier = f => at(FORCE, f).info.raw.tier.answer;
  assert.deepEqual([tier({}), tier({ servitude: 'alleged' }), tier({ servitude: 'labor' })], ['need', 'need', 'no']);
  for (const b of YES) assert.equal(tier({ servitude: b }), 'yes', b);
  assert.equal(asked(at(FORCE)).filter(a => a === 'servitude').length, 1);
});

/* ---- the cap, Levels G and H, attempts ---- */
test('no finding takes a score past 30', () => {
  /* § 3301(a.1)(1), OGS 20 on the list, with a deadly weapon used (+3) and a criminal gang (+2): 25. With three findings settled as +2: 27. If each counted: 31, so 30. */
  const e = list.find(x => x.id === 346);
  assert.deepEqual([e.cls, e.ogs, e.pog], ['F-1', '20', 'POG4']);
  const v = at(346, { arsonPeople: 'found', arsonDamage: 'found', arsonDevice: 'no', dw: 'used', gang: true });
  is(v, 27, [29]);
  const t = at(222, {
    servitude: 'found',
    victimTeen: 'no',
    victimChild: 'found',
    gravest: 'no',
    dw: 'used',
    dv: true,
  }); // 18 + 2 + 4 + 3 + 2 = 29
  is(t, 29);
  const top = at(346, {
    arsonPeople: 'found',
    arsonDamage: 'found',
    arsonDevice: 'found',
    dw: 'possessed',
    gang: true,
  }); // 20 + 2 + 2 + 2 = 26; the device apart, + 4 = 30
  assert.equal(top.row.ogs, '26');
  for (const [n] of others(top)) assert.ok(+n <= 30, n);
  /* § 3011(a)(1), a minor in sexual servitude, OGS 27: 3 and 2 and 2 more would be 34. § 303a.3(b)(3) stops at 30, and the note says so. */
  const most = at(213, { dw: 'used', dwBasis: 'admitted', dv: 'found', gang: 'agreed' });
  is(most, 30);
  assert.match(notes(most), /No score goes above 30, so these points are not all counted\./);
  assert.doesNotMatch(
    notes(at(213, { dw: 'used', dv: 'no', gang: 'no' })),
    /No score goes above 30/,
    '27 and 3 are 30, so all of them count',
  );
});
/* The listings that the Commission ended before December 31, 2026, with the last day each one covers. A count under one of them is read on that day, because the app gives no figures for a day outside the listing. */
const ENDED = { 212: '2024-02-11', 213: '2024-02-11', 305: '2024-12-27', 2335: '2024-12-27', 1762: '2025-09-15' };
test('the points that the notes name are the points in the score, on every line that asks for a finding', () => {
  let n = 0;
  for (const e of list) {
    const all = Object.fromEntries(M.questionsOf(at(e.id).row).map(q => [q.id, 'found']));
    if (!Object.keys(all).length) continue;
    for (const facts of [
      ...Object.keys(all).map(k => ({ [k]: 'found' })),
      all,
      { ...all, dw: 'used', gang: 'found', dv: 'admitted' },
    ]) {
      const v = at(e.id, { offenseDate: ENDED[e.id] || '2026-12-31', ...facts }),
        told = notes(v)
          .split(' | ')
          .filter(t => /^This score (counts|is set)/.test(t));
      n++;
      const ids = v.info.branches.map(b => b.id);
      assert.equal(
        new Set(ids).size,
        ids.length,
        e.cite + ' ' + ids.join() + ': the totals tell the results apart by their names',
      );
      for (const b of v.ranges) {
        assert.doesNotMatch(M.rangeAltName(b, v), /\(\)/, e.cite);
        assert.match(b.if, /\w/, e.cite + ' ' + b.id + ': a result says when it comes');
        assert.ok(b.needs.length, e.cite + ' ' + b.id + ': and what is missing');
      }
      if (told.some(t => /set at 27/.test(t))) assert.equal(v.row.ogs, '27', e.cite);
      else {
        const named = told
          .flatMap(t => [...t.matchAll(/(\d+) points? because/g)].map(m => +m[1]))
          .reduce((a, b) => a + b, 0);
        assert.equal(
          +v.row.ogs,
          Math.min(30, +e.ogs + named),
          e.id + ' ' + e.cite + ' ' + JSON.stringify(facts) + ' ' + told.join(' '),
        );
      }
    }
  }
  assert.ok(n > 500, n + ' counts');
});
test('an attempt: whether an offense-specific finding reaches it is unsettled, so the point is never printed as decided', () => {
  /* Commonwealth v. Adams, 760 A.2d 33, 39–40 (Pa. Super. 2000), read the school zone rule strictly. */
  is(at(BURGLARY, { inchoate: true, animal: 'found' }), 8, [9]);
  is(at(394, { inchoate: true, animal: 'found' }), 12, [13]); // F-1: one point less, § 303a.3(a)(3)(i)(A)
  is(at(BURGLARY, { inchoate: true, animal: 'no' }), 8);
  const b = at(BURGLARY, { inchoate: true, animal: 'found' }).info.branches.find(x => x.family === 'score');
  assert.match(flat(b.needs.join(' ')), /attempt, solicitation or conspiracy/);
});

/* ---- the general enhancements: “not answered” is its own state ---- */
const names = v => (v.unanswered || []).map(flat);
test('a deadly weapon, the school zone, a gang and a household member start as not answered, and a no is another answer', () => {
  const HEROIN = list.find(e => /780-113\(a\)\(30\)/.test(e.cite) && /heroin/i.test(e.desc)).id,
    AGG = 98; // § 2702(a)(1), F-1, OGS 18, a crime of violence
  assert.deepEqual(names(at(AGG)).sort(), ['Criminal gang', 'Deadly weapon', 'Family or household member']);
  assert.ok(names(at(HEROIN)).includes('School zone'));
  const no = at(AGG, { dw: 'no', gang: 'no', dv: 'no' });
  assert.deepEqual(names(no), []);
  assert.deepEqual(own(no), own(at(AGG)), 'a no and a blank print the same figure');
  assert.equal(said(no), '');
  assert.equal(at(HEROIN, { school: 'no' }).row.ogs, at(HEROIN).row.ogs, 'the word “no” is never read as a yes');
  assert.ok(!names(at(HEROIN, { school: 'no' })).includes('School zone'));
  /* what a saved case already holds keeps its meaning */
  assert.equal(at(AGG, { dw: 'used' }).row.ogs, '21');
  assert.equal(at(AGG, { dw: 'possessed', gang: true, dv: true }).row.ogs, '24');
  assert.equal(+at(HEROIN, { school: true }).row.ogs, +at(HEROIN).row.ogs + 1);
  /* an allegation is named as one, and nothing is counted for it */
  const a = at(AGG, { dw: 'used', dwBasis: 'alleged', gang: 'no', dv: 'agreed' });
  assert.equal(a.row.ogs, '20'); // 18, and 2 for the household member
  assert.deepEqual([names(a), a.uncounted.map(flat)], [[], ['Deadly weapon (only alleged)']]);
  assert.equal(
    flat(M.unansweredText(a)),
    'Entered but not counted: deadly weapon (only alleged). The figures here are without it.',
  );
  assert.match(
    flat(notes(a)),
    /This score counts 2 points because the victim was a family or household member, as the parties agreed\. The court decides that at sentencing, by a preponderance of the evidence\./,
  );
  assert.match(
    flat(notes(at(HEROIN, { school: 'found' }))),
    /This score counts 1 point because it was within 250 feet of the property of an elementary or secondary school, as the court found\./,
  );
  assert.match(
    flat(notes(at(AGG, { dw: 'used', dwBasis: 'admitted' }))),
    /This score counts 3 points because the person used a deadly weapon, as admitted\./,
  );
  assert.match(
    flat(notes(at(AGG, { dw: 'possessed', gang: 'found' }))),
    /This score counts 2 points because the person possessed a deadly weapon,? and 2 points because .* as the court found\. It was not entered how it is known that the person possessed a deadly weapon\./,
  );
  /* no second full result for any of them */
  for (const v of [at(AGG), at(HEROIN)]) assert.deepEqual(others(v), []);
});
test('control: simple assault on a household member, § 2701(a)(1), M-2: 7 to 9, 3 to 6 months, at most 2 years', () => {
  const id = 85;
  assert.deepEqual(
    [list.find(e => e.id === id).cite, list.find(e => e.id === id).cls, list.find(e => e.id === id).ogs],
    ['18 Pa.C.S. § 2701(a)(1)', 'M-2', '7'],
  );
  assert.deepEqual(own(at(id, { dv: true })), score(9));
  assert.equal(flat(at(id, { dv: true }).max), '2 years');
  assert.deepEqual(own(at(id, { dv: 'no' })), score(7));
});
test('strangulation: the ground of the grade is not added again, 18 Pa.C.S. § 2718(d)(2)(i), (3)(ii)', () => {
  for (const id of [163, 166]) {
    assert.equal(at(id, { dv: 'counted' }).row.ogs, '13');
    assert.match(left(at(id, { dv: 'counted' })), /sets this grade|already counted/);
    assert.equal(at(id, { dv: true }).row.ogs, '15');
  }
  for (const id of [164, 167]) {
    assert.equal(at(id, { dw: 'counted' }).row.ogs, '16');
    assert.match(left(at(id, { dw: 'counted' })), /sets this grade|already counted/);
    assert.equal(at(id, { dw: 'used' }).row.ogs, '19');
  }
});
test('a fact that makes the crime what it is, or a weapon the line is about, is not asked for', () => {
  for (const e of list.filter(e => /^18 Pa\.C\.S\. § (2902\(c\)|2903\(c\))/.test(e.cite)))
    assert.ok(!names(at(e.id)).includes('Family or household member'), e.cite);
  for (const c of ['18 Pa.C.S. § 907(a)', '18 Pa.C.S. § 2702(a)(4)', '18 Pa.C.S. § 6106(a)(1)']) {
    const e = list.find(x => x.cite === c);
    assert.ok(e && !names(at(e.id)).includes('Deadly weapon'), c);
  }
});

/* ---- the list for the page that collects open facts ---- */
test('openFindings lists what is still open on a count, each with what it would change', () => {
  const l = open(at(BURGLARY)),
    a = l.find(q => q.id === 'animal');
  assert.deepEqual([a.kind, a.points, String(a.from), String(a.to)], ['finding', 1, '8', '9']);
  assert.match(a.question, /^Was a domestic animal harmed or killed/);
  assert.match(a.cite, /3502\(d\.1\)/);
  assert.equal(a.provisional, false);
  assert.deepEqual(
    l.filter(q => q.kind === 'general').map(q => q.id),
    ['dw'],
  );
  assert.ok(!open(at(BURGLARY, { animal: 'found' })).some(q => q.id === 'animal'));
  assert.ok(!open(at(BURGLARY, { animal: 'no' })).some(q => q.id === 'animal'));
  assert.ok(open(at(BURGLARY, { animal: 'alleged' })).some(q => q.id === 'animal'));
  assert.deepEqual(open(at(BURGLARY, { animal: 'no', dw: 'no' })), []);
  const t = open(at(2295)).find(q => q.id === 'schoolTarget');
  assert.equal(t.provisional, true);
  assert.ok(!open(at(2295, { offenseDate: '2026-12-20' })).some(q => q.id === 'schoolTarget'), 'the day rules it out');
});

/* ---- every surface ---- */
const night = (facts, o = {}) =>
  caseOf([charge(BURGLARY, facts)], { prs: '0', dates: { offense: '2026-12-21', sentencing: '', hearing: '' }, ...o });
const BOTH = [/1 to 4 months/, /3 to 6 months/];
test('an unknown finding shows both ranges on every surface', async () => {
  const s = night({}),
    out = await everywhere(s);
  for (const where of ['totals', 'plea', 'short', 'full', 'client'])
    for (const re of BOTH) assert.match(out[where], re, where);
  assert.match(out.short, /domestic animal/);
  assert.match(out.full, /domestic animal/);
  assert.match(out.client, /if the judge finds that a domestic animal was harmed or killed/i);
  assert.match(out.plea, /if the court finds that a domestic animal was harmed or killed/);
  nowhere(out, /not calculated here/, 'the point is calculated');
});
test('a finding that was made shows its range alone on every surface, and a no shows the ordinary one alone', async () => {
  const yes = await everywhere(night({ animal: 'found' })),
    no = await everywhere(night({ animal: 'no' }));
  for (const where of ['totals', 'plea', 'short', 'full', 'client']) {
    assert.match(yes[where], BOTH[1], where);
    assert.doesNotMatch(yes[where], BOTH[0], where);
    assert.match(no[where], BOTH[0], where);
    assert.doesNotMatch(no[where], BOTH[1], where);
  }
  assert.match(yes.short, /Domestic animal harmed or killed, \+1/);
  assert.match(yes.full, /Domestic animal harmed or killed, \+1/);
  assert.match(yes.full, /preponderance of the evidence/);
});
test('the charges as filed and the offer keep their own answers', () => {
  const s = night({ animal: 'found' }, { offer: [charge(BURGLARY, { animal: 'no' }, { uid: 'o1' })] }),
    r = side => flat(M.caseView(s, side).views[0].range.words);
  assert.match(r('charged'), BOTH[1]);
  assert.match(r('offer'), BOTH[0]);
});
test('the case says which general questions nobody has answered, in every report, and stops when they are answered', async () => {
  const open2 = await everywhere(caseOf([charge(98), charge(BURGLARY, { animal: 'no' })], { prs: '0' })),
    done2 = await everywhere(
      caseOf([charge(98, { dw: 'no', gang: 'no', dv: 'no' }), charge(BURGLARY, { animal: 'no', dw: 'no' })], {
        prs: '0',
      }),
    );
  for (const where of ['totals', 'short', 'full']) {
    assert.match(open2[where], /[Nn]obody has answered/, where);
    assert.match(open2[where], /deadly weapon \(charges 1 and 2\)/, where);
    assert.match(open2[where], /household member \(charge 1\)/, where);
  }
  assert.match(open2.client, /Still open: deadly weapon \(charges 1 and 2\)/);
  /* What is still open besides these questions, such as the prior record score, stays on page one. */
  nowhere(
    done2,
    /[Nn]obody has answered|Still open:[^.]*(?:deadly weapon|household|gang)|whether (?:there was a weapon|a gang was)/,
    'every question has an answer',
  );
  assert.match(open2.client, /whether there was a weapon/);
  /* one count is not named, and what is only alleged is told apart from what nobody answered */
  const one = await everywhere(caseOf([charge(BURGLARY, { animal: 'no' })], { prs: '0' })),
    claim = await everywhere(
      caseOf([charge(BURGLARY, { animal: 'no', dw: 'used', dwBasis: 'alleged' })], { prs: '0' }),
    );
  for (const where of ['totals', 'short', 'full']) {
    assert.match(one[where], /Nobody has answered yet: deadly weapon\. The figures here leave that out\./, where);
    assert.match(
      claim[where],
      /Entered but not counted, because it is only alleged or a condition is still open: deadly weapon\./,
      where,
    );
    assert.doesNotMatch(claim[where], /Nobody has answered/, where);
    assert.match(claim[where], BOTH[0], where + ': an allegation adds nothing');
  }
  assert.match(claim.client, /only alleged so far/);
  assert.match(
    claim.full,
    /Entered but not counted: deadly weapon \(only alleged\)\. The figures here are without it\./,
  );
  /* the full report also says it beside the charge */
  assert.match(open2.full, /Not answered: /);
  assert.doesNotMatch(done2.full, /Not answered: /);
});
test('the note about a weapon in another charge stops when the weapon question was answered no', () => {
  const s = f => caseOf([charge(2266), charge(98, f)], { prs: '0' }),
    e = list.find(x => x.id === 2266),
    re = /no weapon finding/;
  if (!e || !/§ 907/.test(e.cite))
    return assert.fail('line 2266 is not possessing an instrument of crime: ' + (e && e.cite));
  assert.match(
    flat(
      M.caseView(s({}))
        .notes.map(n => n.text)
        .join(' '),
    ),
    re,
  );
  assert.doesNotMatch(
    flat(
      M.caseView(s({ dw: 'no' }))
        .notes.map(n => n.text)
        .join(' '),
    ),
    re,
  );
});

/* ---- the words that were wrong or stood only in a note ---- */
test('no line says any more that a point is not calculated here', () => {
  for (const id of [124, 2295, 1189, 1767, 1772, 212, 218, 309, 333, 397, 399, 1193, 1211])
    assert.doesNotMatch(notes(at(id)), /[Tt]hat is not calculated here/, String(id));
});
test('the words that replaced the old notes', () => {
  const arson = notes(at(333));
  assert.match(arson, /more than three people were inside/);
  assert.match(arson, /more than \$1 million in property damage/);
  const image = notes(at(HELD));
  assert.match(image, /penetration or attempted penetration of a child/);
  assert.match(image, /51 to 200 images \+1, 201 to 500 \+2, more than 500 \+3/);
  assert.match(image, /a video as 50/);
  assert.match(notes(at(BURGLARY)), /dog, cat, horse or other equine animal, bovine animal, sheep, goat or pig/);
  for (const id of [333, HELD, BURGLARY])
    assert.match(
      notes(at(id)),
      /Do not add points for a fact that is an element of the crime, is already in this line or was already added another way/,
    );
  assert.match(
    notes(at(1767)),
    /For the first 12 months, through June 5, 2026, a driver could only be given a written warning/,
  );
  /* § 2505(c)(1) says “or”, and the errata list of June 12, 2025 corrects the guideline text to it */
  const aid = list.find(e => /^18 Pa\.C\.S\. § 2505\(b\)/.test(e.cite));
  assert.match(notes(at(aid.id)), /The statute, 18 Pa\.C\.S\. § 2505\(c\)\(1\), says “or”/);
  /* the printed footnote names five statutes; Act 18 of 2024 added § 3316.1 */
  assert.match(notes(at(1763)), /on or after June 6, 2026/);
  for (const id of [1763, 1767, 1772]) assert.doesNotMatch(notes(at(id)), /since June 5, 2026/);
});
test('a note says each open point once', () => {
  const crash = notes(at(1763, { offenseDate: '2026-07-01', phone: 'admitted' })),
    june5 = notes(at(1767, { offenseDate: '2026-06-05', phone: 'admitted' })),
    child = notes(at(1207));
  assert.match(crash, /This line already counts another conviction\./);
  assert.match(
    crash,
    /It is not settled whether a line that already counts another conviction takes one more point, so both results are shown\./,
  );
  assert.doesNotMatch(crash, /is an open question/);
  /* the disputed day is not first told as settled */
  assert.match(
    june5,
    /It is not settled whether June 5, 2026 was still one of the first 12 months, in which a driver could only be given a written warning/,
  );
  assert.doesNotMatch(june5, /through June 5, 2026/);
  assert.match(child, /A prepubescent child of 10, 11 or 12 fits both\./);
  assert.match(
    child,
    /It is not settled which of the two scores the list prints for a prepubescent child applies, so both results are shown\./,
  );
  assert.doesNotMatch(child, /both scores are shown/);
});
test('a reason that is not about a minimum is not told as one', () => {
  const v = at(BURGLARY, { animal: 'no' });
  assert.doesNotMatch(flat(strings(v.min.notes).join(' ')), /animal/);
});
test('the guide, the key of the matrix and the open questions say what the rule says', () => {
  const read = f => flat(fs.readFileSync(f, 'utf8')),
    guide = read('content/guide.json'),
    unlisted = read('src/engine/omnibus.mjs'),
    /* The public copy has no list of open questions. */
    questions = fs.existsSync('review/questions.json') && read('review/questions.json');
  assert.match(
    guide,
    /Prior DUI convictions are not scored on a DUI charge\. They can still count on the other charges\./,
  );
  /* In other words since December 30, 2026: the sentence before it now names a second open question, on 35 P.S. § 780-115. */
  assert.match(
    guide,
    /is not scored on that conviction\. Whether that holds for a repeat drug offense under 35 P\.S\. § 780-115 is an open question\. So is whether such a prior also drops out of the other charges\./,
  );
  assert.doesNotMatch(guide, /prior DUIs are not scored at a DUI sentencing/);
  assert.match(guide, /A fact that is only alleged is not counted/);
  if (questions) {
    assert.match(
      questions,
      /Bush \(No\. 2231 EDA 2025, Dec\. 9, 2026, non-precedential\) says the appeal is still pending/,
    );
    assert.doesNotMatch(questions, /names in a note but does not add to the score/);
  }
  /* the scores for an offense that is not listed: item 23 put them on the matrix page and above the grades to choose from */
  assert.match(unlisted, /A listed score always controls\./);
  assert.match(
    unlisted,
    /chapters 25 to 32 of Title 18 or in the Uniform Firearms Act, or is listed in 42 Pa\.C\.S\. § 9799\.14/,
  );
});
test('the table of findings names, for each one, everything the count needs', () => {
  const T = Findings.FINDINGS;
  assert.ok(Array.isArray(T) && T.length >= 17, 'the table');
  const ids = T.map(f => f.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const k of [
    'animal',
    'schoolTarget',
    'reporter',
    'phone',
    ...FIRES,
    'suicide',
    'images',
    'nature',
    'childKnown',
    'prepubescent',
    'servitude',
    'victimTeen',
    'victimChild',
    'gravest',
    'dw',
    'school',
    'gang',
    'dv',
  ])
    assert.ok(ids.includes(k), k);
  for (const f of T) {
    for (const k of ['label', 'question', 'why', 'cite', 'event', 'lines']) assert.ok(f[k], `${f.id} has no ${k}`);
    assert.ok(f.points || f.fixed, f.id + ' has no points');
    assert.equal(typeof f.provisional, 'boolean', f.id);
    assert.ok(Array.isArray(f.notWith), f.id + ' does not say what it may not be combined with');
    assert.ok('from' in f && 'to' in f, f.id + ' has no dates');
  }
  assert.deepEqual(
    T.filter(f => f.provisional).map(f => [f.id, f.from]),
    [
      ['schoolTarget', '2026-12-21'],
      ['reporter', '2025-08-26'],
      ['phone', '2026-06-06'],
    ],
  );
});
