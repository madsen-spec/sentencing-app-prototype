/* The dates that an intake form names go into the case as reminders that nobody has confirmed: which ones they are, what is stored, where their row stands, what an answer does, and that nothing is counted from them. Nobody in here is real. */
import { test, assert, server, M, byCite, charge, caseOf, done, everywhere, flat } from './review/kit.mjs';
import { reader } from '../tools/words.mjs';
const load = f => server.ssrLoadModule('/src/app/' + f),
  A = await load('form/answers.mjs'),
  F = await load('form/charges.mjs'),
  S = await load('store.js'),
  R = await load('reminders.js'),
  Merge = await load('merge.js'),
  Saved = await load('saved.js'),
  Settle = await load('settle.js'),
  Output = await load('output.js'),
  Review = await load('review.js'),
  app = await reader(server);
test.after(done);

const THEFT = 430,
  INDECENT = byCite('3126(a)(1)', /./),
  BLANK = structuredClone(S.state.current),
  NOW = '2026-12-31T10:00-05:00',
  form = o => ({ ...A.begin(), values: { ...A.begin().values, ...o } }),
  found = (o, more) => F.remindersOf(form(o), more).map(x => [x.from, x.at]),
  one = (from, at, answer, id = from + at) => ({ id, from, at, ...(answer && { answer }) }),
  of = (reminders, o = {}) => caseOf([charge(THEFT, { offenseDate: '2026-02-03' })], { reminders, ...o });

test('days are found as people write them, with their hour, and nothing else is taken for one', () => {
  for (const [note, want] of [
    ['CHECK NOTICE DATE 12/30/2026', ['2026-12-30']],
    ['PFA hearing 1/12/27 at 9:30 am, proof due 12-30-2026.', ['2027-01-12T09:30', '2026-12-30']],
    ['Status 01/06/2027 13:45', ['2027-01-06T13:45']],
    ['Status 01/06/2027 @ 9 AM; again 02/03/2027', ['2027-01-06T09:00', '2027-02-03']],
    ['Dec. 30, 2026 and January 12th, 2027, 1:30 p.m.', ['2026-12-30', '2027-01-12T13:30']],
    /* It can be the afternoon, so the day stands alone. */
    ['Hearing 01/12/2027 1:30', ['2027-01-12']],
    ['Served 12/01/2026, 2 counts', ['2026-12-01']],
    /* Named twice, once with its hour. */
    ['Hearing 1/12/27 9:30. Bring the order on 01/12/2027', ['2027-01-12T09:30']],
    ['No such day 02/30/2026', []],
    ['No year 12/30, nor in december', []],
    ['CP-09-12-0001234-2026, MJ-07-01-02-2026, 717-55-0199, decision 12, 2026', []],
    ['', []],
    [undefined, []],
  ])
    assert.deepEqual(F.daysIn(note), want, note);
});
test('which dates are carried: those that the case has no field for, and one without a day where the form names none', () => {
  assert.deepEqual(found({ urgent: 'Order of 12/30/2026', next: 'STATUS 01/06/2027' }), [
    ['urgent', '2026-12-30'],
    ['next', '2027-01-06'],
  ]);
  assert.deepEqual(found({ urgent: 'CHECK NOTICE DATE' }), [['urgent', '']]);
  assert.deepEqual(found({ urgent: 'Answer by 02/30/2026' }), [['urgent', '']]);
  assert.deepEqual(found({ next: 'STATUS 1/6 9 AM' }), [['next', '']]);
  for (const o of [{}, { urgent: ' ' }, { urgent: 'None' }, { urgent: 'N/A' }, { next: 'to be set' }])
    assert.deepEqual(found(o), [], JSON.stringify(o));
  /* The plea hearing and the sentencing go in as dates of the case. */
  assert.deepEqual(
    found({ next: 'PLEA 2/11/27 9:30 am', urgent: '03/12/2027', hearing: '02/11/2027', sentence: '03/12/2027' }),
    [],
  );
  /* An arrest whose box is not ticked, also without an hour, and never one that is still to come. */
  assert.deepEqual(found({ arrest: '11/09/2026 16:20' }), [['arrest', '2026-11-09T16:20']]);
  assert.deepEqual(found({ arrest: '11/09/2026' }), [['arrest', '2026-11-09']]);
  assert.deepEqual(found({ arrest: '11/09/2026 16:20' }, { arrest: true }), []);
  for (const arrest of ['11/09/2099', 'in November', '02/30/2026']) assert.deepEqual(found({ arrest }), [], arrest);
});
test('what goes into the case is a day and where it stood, and no word of the form', () => {
  const r = form({
      urgent: 'JORDAN SAMPLE served 12/30/2026, see 01/04/2027',
      next: 'STATUS 01/06/2027',
      arrest: '11/09/2026',
    }),
    into = more => F.caseOf(r, {}, [], more).reminders;
  assert.deepEqual(into({}), [
    { from: 'urgent', at: '2026-12-30' },
    { from: 'urgent', at: '2027-01-04' },
    { from: 'next', at: '2027-01-06' },
    { from: 'arrest', at: '2026-11-09' },
  ]);
  /* Left out on the last page. */
  assert.deepEqual(into({ out: { urgent: ['2026-12-30'], next: ['2027-01-06'], arrest: ['2026-11-09'] } }), [
    { from: 'urgent', at: '2027-01-04' },
  ]);
  S.state.ready = true;
  S.openInterview(S.intakeTarget(), F.caseOf(r, {}, [], {}), { sections: [] });
  const c = S.state.current;
  assert.equal(c.reminders.length, 4);
  for (const x of c.reminders) assert.deepEqual(Object.keys(x), ['id', 'from', 'at']);
  assert.equal(new Set(c.reminders.map(x => x.id)).size, 4);
  assert.deepEqual(c.events, []);
  assert.doesNotMatch(JSON.stringify(Saved.pack(c)), /JORDAN|SAMPLE|STATUS/);
  S.state.toast.undo();
  assert.ok(!('reminders' in S.state.current), 'Undo of the import takes them along');
});
test('a case with nothing but reminders is no empty case, and an old one without them opens as before', () => {
  const empty = BLANK,
    opened = c => Saved.opened(JSON.parse(JSON.stringify(Saved.pack(c))), empty),
    c = { ...empty, id: 'only', reminders: [one('next', '2027-01-06')] };
  assert.deepEqual(opened(c).reminders, c.reminders);
  assert.ok(!Merge.same(Saved.pack({ ...c, id: empty.id }), Saved.pack(empty)));
  assert.equal(opened({ ...empty, id: 'old' }).reminders, undefined);
  assert.equal(R.reminderRow(opened({ ...empty, id: 'old' })), null);
});

const row = (l, o) => R.reminderRow(of(l, o), NOW);
test('the one row: the next date to come, how many are open, and when it stands above the figures', () => {
  for (const [l, now, open, text] of [
    /* What nobody was asked about yet stands above them, whenever it is. There the row says no more than it has to. */
    [[one('urgent', '2027-01-04')], true, 1, 'Order, notice or deadline: January 4, 2027.'],
    [
      [one('urgent', '2027-01-20'), one('next', '2027-01-12T09:30')],
      true,
      2,
      'Next event: January 12, 2027, 9:30 a.m.',
    ],
    [
      [one('urgent', '2027-01-20', 'unknown'), one('next', '2027-01-12T09:30', 'unknown')],
      false,
      2,
      'Next event: January 12, 2027, 9:30 a.m. Check each against its paper.',
    ],
    /* Today and tomorrow, whatever was answered. */
    [[one('next', '2027-01-01', 'yes')], true, 0, 'Next event: tomorrow, January 1, 2027. The app sets no alarm.'],
    [
      [one('arrest', '2026-11-09T16:20'), one('urgent', ''), one('urgent', '2026-12-31', 'unknown')],
      true,
      3,
      'Order, notice or deadline: today, December 31, 2026.',
    ],
    /* What is still to come is named before a day that has passed and before an arrest. */
    [
      [
        one('urgent', '2026-12-30'),
        one('urgent', '2027-01-04T16:00'),
        one('next', '2027-01-12T09:30'),
        one('arrest', '2026-11-09T16:20'),
      ],
      true,
      4,
      'Order, notice or deadline: January 4, 2027, 4:00 p.m.',
    ],
    /* Also once it is confirmed. Then the row says so, and the mark counts only what is open. */
    [
      [
        one('urgent', '2026-12-30', 'yes'),
        one('urgent', '2027-01-04T16:00', 'yes'),
        one('next', '2027-01-12T09:30', 'yes'),
        one('arrest', '2026-11-09T16:20'),
      ],
      true,
      1,
      'Order, notice or deadline: January 4, 2027, 4:00 p.m. Confirmed.',
    ],
    [
      [one('urgent', '2026-12-30', 'unknown'), one('next', '2027-01-12', 'yes')],
      false,
      1,
      'Next event: January 12, 2027. Confirmed.',
    ],
    /* A date that is wrong is not named as the next one. */
    [[one('urgent', '2027-01-04', 'no'), one('next', '2027-01-12')], true, 2, 'Next event: January 12, 2027.'],
    /* Past, or without a day: above the figures only until somebody was asked. */
    [[one('urgent', '2026-12-30')], true, 1, 'Order, notice or deadline: December 30, 2026.'],
    [
      [one('urgent', '2026-12-30', 'unknown')],
      false,
      1,
      'Order, notice or deadline: December 30, 2026. Check it against its paper.',
    ],
    [[one('urgent', '')], true, 1, 'An order, a notice or a deadline without a full date.'],
    [
      [one('urgent', '', 'unknown')],
      false,
      1,
      'An order, a notice or a deadline without a full date. Check it against its paper.',
    ],
    [
      [one('urgent', '', 'no')],
      false,
      0,
      'An order, a notice or a deadline without a full date. The app sets no alarm.',
    ],
    /* A wrong date presses nothing, also on its day. */
    [
      [one('next', '2026-12-31', 'no')],
      false,
      1,
      'Next event: the date on the paper is not entered. Check it against its paper.',
    ],
    [
      [one('next', '2026-12-30', 'yes')],
      false,
      0,
      'Next event: December 30, 2026. The day has passed. Remove it when nothing is left to do.',
    ],
    [[one('arrest', '2026-11-09T16:20')], true, 1, 'Arrest: November 9, 2026, 4:20 p.m.'],
  ]) {
    const x = row(l);
    assert.deepEqual([x.now, x.open], [now, open], text);
    assert.equal(flat(x.text), text);
  }
  assert.equal(row([]), null);
  assert.equal(row(undefined), null);
  /* The case has its arrest, so nothing is left to ask about it. */
  assert.equal(row([one('arrest', '2026-11-09')], { events: [{ id: 'e', kind: 'arrest', at: '2026-11-08' }] }), null);
});

const save = (c, list) => {
  const x = structuredClone(c);
  R.keepReminders(x, list);
  return x;
};
test('an answer, a date from the paper, and an entry that comes off the list', () => {
  const c = of([one('urgent', '', '', 'a'), one('next', '2027-01-06', '', 'b')]),
    [a, b] = c.reminders;
  assert.deepEqual(save(c, [a, { ...b, answer: 'yes' }]).reminders, [a, { ...b, answer: 'yes' }]);
  /* The date on the paper takes the place of the wrong one, and counts as confirmed. */
  assert.deepEqual(
    save(c, [
      { ...a, answer: 'yes', right: '2027-01-04' },
      { ...b, answer: 'no', right: '2027-01-07T09:30' },
    ]).reminders,
    [
      { ...a, answer: 'yes', at: '2027-01-04' },
      { ...b, answer: 'yes', at: '2027-01-07T09:30' },
    ],
  );
  assert.deepEqual(save(c, [a, { ...b, off: true }]).reminders, [a]);
  assert.equal(
    R.reminderRow(
      save(c, [
        { ...a, off: true },
        { ...b, off: true },
      ]),
    ),
    null,
  );
  /* One that another window added meanwhile stays. */
  assert.deepEqual(save(c, [{ ...a, off: true }]).reminders, [b]);
});
test('Yes to the arrest adds it once and starts its deadlines, and Undo takes both back', () => {
  const start = caseOf([charge(INDECENT)], {
    reminders: [one('arrest', '2026-11-09T16:20', '', 'x')],
    profile: { children: true, childRole: ['employee'] },
    events: [],
  });
  S.state.current = { ...structuredClone(S.state.current), ...start };
  const before = S.state.current,
    answered = [{ ...before.reminders[0], answer: 'yes' }];
  assert.equal(S.saveReminders(answered), 'Arrest entered');
  assert.deepEqual(S.state.current.events, [{ id: 'x', kind: 'arrest', at: '2026-11-09T16:20' }]);
  assert.deepEqual(S.state.current.reminders, []);
  S.state.toast.undo();
  assert.deepEqual(S.state.current.events, []);
  assert.deepEqual(S.state.current.reminders, before.reminders);
  S.saveReminders(answered);
  const due = c => M.caseView(c).duties.filter(d => d.event?.at);
  assert.equal(due(before).length, 0);
  assert.ok(due(S.state.current).length > 0);
  /* Two windows that both confirm it add one arrest. */
  const [mine, theirs] = [save(start, answered), save(start, answered)],
    { value, open } = Merge.mergeCase(start, mine, theirs);
  assert.equal(open, 0);
  assert.equal(value.events.length, 1);
  assert.deepEqual(value.reminders || [], []);
  /* A corrected arrest goes in as corrected. */
  assert.equal(
    save(start, [{ ...answered[0], answer: 'no', right: '2026-11-08T10:00' }]).events[0].at,
    '2026-11-08T10:00',
  );
  assert.deepEqual(save(start, [{ ...answered[0], answer: 'no' }]).events, []);
});
test('two windows: a day and its answer stay together, and the choice is asked in words', () => {
  const base = of([one('urgent', '2026-12-30', '', 'a')]),
    was = base.reminders[0],
    asked = (x, y) =>
      Settle.conflictsOf(Merge.mergeCase(base, x, y).value).map(q => [
        q.where,
        q.label,
        q.values.map(v => flat(v.words)).sort(),
      ]),
    yes = save(base, [{ ...was, answer: 'yes' }]);
  assert.deepEqual(asked(yes, save(base, [{ ...was, answer: 'no', right: '2027-01-04' }])), [
    [
      'Dates from the interview',
      'Order, notice or deadline',
      ['December 30, 2026, confirmed', 'January 4, 2027, confirmed'],
    ],
  ]);
  assert.deepEqual(asked(yes, save(base, [{ ...was, off: true }])), [
    [
      'Dates from the interview',
      'Is this entry still there?',
      ['Order, notice or deadline: December 30, 2026, confirmed', 'Taken out'],
    ],
  ]);
});

test('nothing is counted from a reminder: no figure, duty, report, client page, check or word in Court view changes', async () => {
  const o = {
      profile: { children: true, licensed: true, boards: ['nursing'] },
      dates: { offense: '2026-02-03', hearing: '', sentencing: '' },
      events: [],
    },
    bare = of(undefined, o),
    full = of(
      [one('urgent', '2026-12-30'), one('urgent', ''), one('next', '2027-01-06', 'yes'), one('arrest', '2026-11-09')],
      o,
    );
  assert.deepEqual(await everywhere(full), await everywhere(bare));
  const [a, b] = [bare, full].map(c => M.caseView(c));
  assert.deepEqual(b.duties, a.duties);
  /* The note that the facts were checked stays as it is. */
  const checked = structuredClone(bare);
  Review.checkFacts(checked);
  assert.equal(Review.factsState({ ...checked, reminders: full.reminders }), 'checked');
  const court = c => app.screen('Court', c, { tab: 'case' });
  assert.deepEqual(court(full), court(bare));
  assert.doesNotMatch(JSON.stringify(court(full)), /interview/i);
  /* The preview of a report says what the file does not have. */
  const said = c =>
    ['short', 'full', 'client'].map(k => Output.outputOf(k, c, M.caseView(c)).risks.filter(t => /interview/.test(t)));
  assert.deepEqual(said(bare), [[], [], []]);
  assert.deepEqual(
    said(full),
    Array(3).fill(['3 dates from the interview are not confirmed. They are on Case and not in this file.']),
  );
  /* That point opens with a tap, and the closed row names it first. */
  for (const k of ['short', 'full', 'client']) {
    const about = c => Output.outputOf(k, c, M.caseView(c)).about;
    assert.match(about(full), /^Dates from the interview(?:,| and) /, k);
    assert.doesNotMatch(about(bare), /interview/, k);
  }
});
test('on Case: one row and its sheet, also in a case without a charge', () => {
  const l = [one('urgent', '2027-01-20'), one('arrest', '2026-11-09T16:20')];
  for (const c of [of(l), caseOf([], { reminders: l })]) {
    const text = app.screen('Case', c, { tab: 'case' }).seen.join('\n');
    assert.equal(text.split('Dates from the interview').length, 2);
    assert.match(text, /Dates from the interview\s+2 to check/);
    const sheet = app.screen('Case', c, { tab: 'case', held: { 'first-case': 'reminders' } }, {}, true).seen.join('\n');
    assert.match(sheet, /The app sets no alarm\. Only an arrest starts deadlines, once you confirm it\./);
    assert.match(
      sheet,
      /January 20, 2027[^]*Is this date right\?[^]*November 9, 2026, 4:20 p\.m\.[^]*Is this the day and the hour of the arrest\?/,
    );
  }
  assert.doesNotMatch(app.screen('Case', of(undefined), { tab: 'case' }).seen.join('\n'), /from the interview/);
  /* What waits to be confirmed stands before the questions, and after them once nothing is left to confirm. */
  const place = answer => {
    const seen = app.screen('Case', of([one('next', '2027-01-20', answer)]), { tab: 'case' }).seen.join('\n');
    return [seen.indexOf('Dates from the interview'), seen.indexOf('Private review before a plea')];
  };
  for (const [answer, first] of [
    [undefined, true],
    ['no', true],
    ['yes', false],
  ]) {
    const [dates, review] = place(answer);
    assert.ok(dates > 0 && review > 0);
    assert.equal(dates < review, first, answer);
  }
});
test('the task that counts from the arrest names the day on the form, until the case has one', () => {
  const sheet = (reminders, events = []) =>
      flat(
        app
          .screen(
            'Case',
            caseOf([charge(INDECENT)], { reminders, events, profile: { children: true, childRole: ['employee'] } }),
            {
              tab: 'case',
              held: { 'first-case': 'cps-notice' },
            },
            {},
            true,
          )
          .seen.join(' '),
      ),
    SAYS = 'The interview form says November 9, 2026, 4:20 p.m., not confirmed. Use this day';
  for (const answer of ['', 'unknown']) assert.ok(sheet([one('arrest', '2026-11-09T16:20', answer)]).includes(SAYS));
  for (const [l, events] of [
    [[]],
    [[one('urgent', '2026-11-09')]],
    /* Somebody said that this day is wrong. */
    [[one('arrest', '2026-11-09T16:20', 'no')]],
    [[one('arrest', '2026-11-09T16:20')], [{ id: 'e', kind: 'arrest', at: '2026-11-08' }]],
  ])
    assert.doesNotMatch(sheet(l, events), /The interview form says/);
});
