/* Two findings of the engineering review of December 26, 2026.
   [E-C] A day that is not on the calendar, such as February 30, brings no range, maximum or total. The entry stays exactly as it was made, no other day takes its place, and every notice that an arrest starts stands.
   [E-B] Where a charge has no figure, the numbers say which charges they cover before the first one is shown, on every page that carries them.
   Theft graded as a third-degree felony, 18 Pa.C.S. § 3921, gravity score 7 by value, at prior record score 0: 1 to 4 months, up to seven years, 18 Pa.C.S. § 1103(3).
   The Eighth Edition covers offenses from January 1, 2024 on, 204 Pa. Code § 303a.2(a)(3). */
import {
  test,
  assert,
  M,
  Plea,
  server,
  list,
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
test.after(done);
const Spoken = await server.ssrLoadModule('/src/app/spoken.js'),
  Output = await server.ssrLoadModule('/src/app/output.js'),
  Saved = await server.ssrLoadModule('/src/app/saved.js'),
  Ended = await server.ssrLoadModule('/src/app/ended.js'),
  Calendar = await server.ssrLoadModule('/src/engine/calendar.mjs'),
  THEFT = 430, // § 3921(a), more than $2,000 to $25,000, F3
  RETAIL = 595, // § 3929(a)(1), more than $1,000, F3
  ASSAULT = 98, // § 2702(a)(1), F1, serious bodily injury
  DUI1 = 2031, // § 3802(c), first offense
  FEB30 = '2024-02-30',
  BAD = [FEB30, '2023-02-29', '2024-00-10', '2024-13-01', '2024-04-31', '2/30/2024', 'unknown'],
  INVALID =
    /Charge 1 has an invalid offense date\. Check the original document\. No range or total that depends on this date is available\./,
  ONLY2 =
    'These numbers cover charge 2 only. Charge 1 needs a separate review. We cannot give a total for both charges.';
test('the lines these tests stand on are the ones they name', () => {
  for (const [id, section, grade] of [
    [THEFT, /^18 Pa\.C\.S\. § 3921/, 'F-3'],
    [RETAIL, /^18 Pa\.C\.S\. § 3929\(a\)\(1\)/, 'F-3'],
    [ASSAULT, /^18 Pa\.C\.S\. § 2702\(a\)\(1\)/, 'F-1'],
  ]) {
    const e = list.find(x => x.id === id);
    assert.match(e.cite, section);
    assert.equal(e.cls, grade);
  }
});
const one = (day, o = {}) => caseOf([charge(THEFT, { offenseDate: day })], { prs: '0', ...o }),
  two = (a, b, o = {}) =>
    caseOf([charge(THEFT, { offenseDate: a }), charge(RETAIL, { offenseDate: b })], { prs: '0', ...o }),
  view = s => M.caseView(s).views[0];

/* What a person can read. The kit's text of a charge also holds the raw entry of the engine, which no page shows for a charge without figures. */
const printed = ({ detail, ...said }) => said;

/* ---- E-C: a day that is not on the calendar ---- */
test('a real day brings the figures, and leap day is one', () => {
  for (const day of ['2024-01-01', '2024-02-29', '2026-08-12', '']) {
    const v = view(one(day));
    assert.equal(v.range.words, '1 to 4 months', day);
    assert.equal(v.max, '7 years', day);
  }
});
test('a day that does not exist brings no figure, and says what to do', () => {
  for (const day of BAD) {
    const v = view(one(day));
    assert.ok(v.row.none && v.row.none.closed, day);
    assert.equal(v.range, null, day);
    assert.ok(!/\d/.test([v.max, v.maxFull, v.fine, v.min.text].join('')), 'no figure of its own: ' + day);
    assert.equal(v.row.none.stop, 'Invalid offense date', day);
    assert.ok(
      v.row.none.text.startsWith(
        'This charge has an invalid offense date. Check the original document. No range or total that depends on this date is available.',
      ),
      v.row.none.text,
    );
    assert.ok(v.row.none.text.includes(day), 'the entry itself is shown: ' + v.row.none.text);
    assert.ok(v.row.none.cite, 'the source that makes the day decide');
  }
});
test('the calendar refuses to move the day, and prints the entry as it is', () => {
  for (const day of BAD) {
    assert.ok(Calendar.noDay(day), day);
    assert.equal(Calendar.dayWords(day), `${day} (not a day on the calendar)`);
  }
  for (const day of ['', '2024-02-29', '2024-02-29T10:00']) assert.ok(!Calendar.noDay(day), day);
  assert.equal(Calendar.dayWords('2024-02-29'), 'February 29, 2024');
});
test('a good day for the case never takes the place of a bad day on the charge', () => {
  const s = two(FEB30, '2024-03-01', { dates: { offense: '2024-03-01' } }),
    v = M.caseView(s);
  assert.equal(v.views[0].range, null);
  assert.equal(v.views[1].range.words, '24 months (2 years) of probation');
  assert.equal(s.charges[0].facts.offenseDate, FEB30, 'the entry stays');
});
test('a bad day for the case reaches every charge without a day of its own, and no other', () => {
  const s = caseOf([charge(THEFT), charge(RETAIL, { offenseDate: '2024-03-01' }), charge(ASSAULT)], {
      prs: '0',
      dates: { offense: FEB30 },
    }),
    v = M.caseView(s);
  assert.deepEqual(
    v.views.map(x => !!x.range),
    [false, true, false],
  );
  assert.match(
    v.notes.map(n => n.text).join(' '),
    /Charges 1 and 3 have an invalid offense date\. Check the original document\./,
  );
  assert.match(v.views[0].row.none.text, /for the whole case/);
});
test('no surface shows a range, a maximum or the day in words for it', async () => {
  const said = printed(await everywhere(one(FEB30)));
  nowhere(said, /February 30/, 'the day is not written as if it existed');
  nowhere(said, /1 to 4 months|7 years|\$15,000/, 'no figure that depends on the day');
  for (const k of ['short', 'full']) {
    assert.match(said[k], /Offense: 2024-02-30 \(not a day on the calendar\)/, k);
    assert.match(said[k], /invalid offense date/i, k);
  }
  assert.match(said.client, /not a real day/);
  assert.match(said.totals, INVALID);
});
test('beside a charge that can be worked out, the totals name what is missing and why', async () => {
  const s = two(FEB30, '2024-03-01'),
    v = M.caseView(s),
    said = await everywhere(s);
  assert.match(said.totals, INVALID);
  assert.match(Ended.notInTotals(v), /charge 1 \(its offense date is not a day on the calendar\)/);
  for (const k of ['short', 'full', 'client']) assert.ok(said[k].includes(ONLY2), k);
  nowhere(said, /February 30/, 'the day is not written as if it existed');
});
test('the corrected day brings the figures back, and nothing of the notice stays', async () => {
  const s = one(FEB30);
  assert.equal(view(s).range, null);
  s.charges[0].facts.offenseDate = '2024-02-29';
  assert.equal(view(s).range.words, '1 to 4 months');
  nowhere(await everywhere(s), /invalid offense date|not a day on the calendar/, 'after the correction');
});
test('saved and opened again, the entry is the same to the letter', () => {
  const s = one(FEB30),
    back = Saved.unpack(JSON.parse(JSON.stringify(Saved.pack({ ...s, id: 'x', updated: 0 }))), {});
  assert.equal(back.charges[0].facts.offenseDate, FEB30);
  assert.equal(view(back).range, null);
});
test('a notice that an arrest starts does not wait for the day of the offense', () => {
  const on = day =>
      caseOf([charge(ASSAULT, { offenseDate: day })], {
        prs: '0',
        profile: { school: true },
        roles: ['school'],
        now: '2026-12-23T10:30',
      }),
    ids = s =>
      M.caseView(s)
        .duties.map(d => d.id)
        .sort();
  const good = ids(on('2026-12-20'));
  assert.ok(good.length > 0, 'the case has a duty to keep');
  assert.deepEqual(ids(on(FEB30)), good);
});
test('an offer that has the bad day is not compared, and the reason is the day', () => {
  const s = one(FEB30, { offer: [charge(RETAIL, { offenseDate: '2024-03-01' }, { uid: 'o1' })] }),
    x = M.compareView(s);
  assert.match(
    x.empty,
    /As charged, charge 1 is not calculated, because its offense date is not a day on the calendar\./,
  );
  assert.deepEqual(x.closed, ['bad']);
  assert.equal(x.figures.length, 0);
});

/* ---- the other days of a case ---- */
test('a hearing on a day that does not exist picks no version of Rule 590 and is shown as it was entered', async () => {
  const s = one('2024-03-01', { dates: { hearing: '2027-02-29' } }),
    v = M.caseView(s),
    said = { short: (await pages('short', s)).join(' '), full: (await pages('full', s)).join(' ') };
  assert.equal(Plea.versionOf('2027-02-29'), null);
  assert.match(said.short, /Plea hearing: 2027-02-29 \(not a day on the calendar\)/);
  nowhere(said, /February 29, 2027|March 1, 2027/, 'the hearing is not moved');
  const note = v.notes.map(n => n.text).find(t => /plea hearing/.test(t) && /2027-02-29/.test(t));
  assert.ok(note, 'the case says so');
  assert.equal(
    note,
    'Check a date. The day of the plea hearing, 2027-02-29, is not on the calendar. It counts as not entered until it is corrected from the original document.',
  );
  assert.equal(v.views[0].range.words, '1 to 4 months', 'the figures do not turn on that day');
});
test('a bad day of an earlier conviction counts as not entered, and the case says which one it is', () => {
  const prior = {
      id: 'v1',
      kind: 'violent',
      how: 'conviction',
      listed: 'yes',
      offense: '2007-06-01',
      convicted: '2008-04-01',
      sentenced: '2008-04-28',
      confined: 'yes',
      released: '2010-06-01',
      event: 'A',
    },
    of = more =>
      caseOf([charge(ASSAULT, { offenseDate: '2024-03-01' })], {
        prs: '0',
        history: { violent: 'some', list: [{ ...prior, ...more }], notice: {}, ruling: {} },
      }),
    states = s =>
      view(s)
        .info.branches.filter(b => b.family === 'violent')
        .map(b => b.status);
  assert.deepEqual(states(of({})), ['fits'], 'with real days the one-prior result fits');
  const s = of({ convicted: '2008-02-30' }),
    v = M.caseView(s);
  assert.ok(!states(s).includes('fits'), 'without a day of conviction it stays open');
  assert.match(
    v.notes.map(n => n.text).join(' '),
    /Check a date\. The day of conviction of an earlier conviction, 2008-02-30, is not on the calendar\./,
  );
});
test('a bad day of an earlier DUI is not read as if it were real', () => {
  const dui = {
      id: 'd1',
      kind: 'dui',
      what: 'dui',
      state: 'pa',
      offense: '2019-03-02',
      convicted: '2019-09-10',
      sentenced: '2019-09-10',
    },
    of = more => ({
      ...caseOf([charge(2034, { offenseDate: '2026-08-12' })], {
        prs: '0',
        history: { dui: 'some', list: [{ ...dui, ...more }] },
      }),
    });
  assert.equal(M.caseView(of({})).views[0].max, '5 years');
  const v = M.caseView(of({ convicted: '2019-02-30', sentenced: '2019-02-30' }));
  assert.match(v.notes.map(n => n.text).join(' '), /2019-02-30, is not on the calendar/);
});

/* ---- E-B: which charges the numbers cover ---- */
const before = (words, sentence, figure) => {
    const at = words.indexOf(sentence),
      num = words.search(figure);
    assert.ok(at >= 0, `“${sentence}” is missing in: ${words.slice(0, 400)}`);
    assert.ok(
      num < 0 || at < num,
      `the sentence comes after the first figure: ${words.slice(Math.max(0, num - 200), num + 40)}`,
    );
  },
  FIGURE = /\b7 years\b|24 months|\$15,000/;
test('the first page of every report says which charge the numbers cover before the first number', async () => {
  const s = two('2023-12-31', '2024-01-01');
  for (const kind of ['client', 'short', 'full']) {
    const p = await pages(kind, s);
    before(p[0], ONLY2, FIGURE);
  }
});
test('the client’s numbers carry it again on every page they run on to', async () => {
  const p = await pages('client', two('2023-12-31', '2024-01-01'));
  p.forEach((t, i) => {
    if (/Longest sentence the law allows/.test(t) && /Charge 2 only/.test(t))
      assert.ok(t.includes('These numbers cover charge 2 only.'), 'page ' + (i + 1));
  });
  assert.ok(!/This charge Longest sentence/.test(p[0]), 'one of two charges is not called “this charge”');
});
test('with the days the other way round it names the other charge', async () => {
  const s = two('2024-01-01', '2023-12-31');
  const words =
    'These numbers cover charge 1 only. Charge 2 needs a separate review. We cannot give a total for both charges.';
  assert.equal(Ended.scopeLine(M.caseView(s)), words);
  before((await pages('client', s))[0], words, FIGURE);
});
test('with one more charge that can be worked out it names both of them', () => {
  const s = caseOf(
    [
      charge(THEFT, { offenseDate: '2023-12-31' }),
      charge(RETAIL, { offenseDate: '2024-01-01' }),
      charge(ASSAULT, { offenseDate: '2024-01-01' }),
    ],
    { prs: '0' },
  );
  assert.equal(
    Ended.scopeLine(M.caseView(s)),
    'These numbers cover charges 2 and 3 only. Charge 1 needs a separate review. We cannot give a total for all three charges.',
  );
});
test('with no charge that can be worked out there is no number and no such sentence', async () => {
  const s = two('2023-12-31', '2023-12-31'),
    v = M.caseView(s),
    said = printed(await everywhere(s));
  assert.equal(Ended.scopeLine(v), '');
  nowhere(said, FIGURE, 'no number is left');
});
test('with every charge worked out there is no such sentence', async () => {
  const s = two('2024-01-01', '2024-01-01');
  assert.equal(Ended.scopeLine(M.caseView(s)), '');
  nowhere(await everywhere(s), /These numbers cover/, 'nothing is left out');
});
test('the offer without the older charge covers all it holds, and the filed side still says what it leaves out', async () => {
  const s = two('2023-12-31', '2024-01-01', {
      offer: [charge(RETAIL, { offenseDate: '2024-01-01' }, { uid: 'c2' })],
    }),
    a = M.caseView(s, 'charged'),
    b = M.caseView({ ...s, side: 'offer' }, 'offer');
  assert.equal(Ended.scopeLine(a), ONLY2);
  assert.equal(Ended.scopeLine(b), '');
  assert.match(M.compareView(s).empty, /As charged, charge 1 is not calculated, because of the day of the offense/);
});
test('one shared day closes or opens both charges', () => {
  const s = day => caseOf([charge(THEFT), charge(RETAIL)], { prs: '0', dates: { offense: day } });
  assert.equal(Ended.scopeLine(M.caseView(s('2024-01-01'))), '');
  assert.equal(M.caseView(s('2023-12-31')).totals.counted.length, 0);
});
test('a DUI count that its history contradicts is named in the same way', async () => {
  const s = caseOf([charge(2034, { offenseDate: '2026-08-12' }), charge(RETAIL, { offenseDate: '2026-08-12' })], {
    prs: '0',
    history: { dui: 'none', list: [] },
  });
  assert.equal(Ended.scopeLine(M.caseView(s)), ONLY2);
  before((await pages('client', s))[0], ONLY2, FIGURE);
});
test('it is said aloud before the figures, and it stands in the preview of a report', () => {
  const s = two('2023-12-31', '2024-01-01'),
    v = M.caseView(s),
    said = flat(Spoken.sayTotals(v));
  before(said, ONLY2, /7 years/);
  assert.equal(Output.outputOf('client', s, v).scope, ONLY2);
});
