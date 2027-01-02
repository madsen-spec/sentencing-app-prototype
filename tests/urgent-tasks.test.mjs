/* What has to be done now: a time whose hour is missing says so wherever it stands, and every page names the same day.
   The times were worked out by hand. 72 hours, 23 Pa.C.S. § 6344.3(g): an arrest at some hour of December 23, 2026 gives until some moment between midnight at the end of December 25 and midnight at the end of December 26. 24 hours, 18 Pa.C.S. § 6105.2 and 23 Pa.C.S. § 6108(a)(7): a verdict or a service on that day gives until some moment between the midnights that end December 23 and December 24. */
import { test, assert, server, M, charge, caseOf, flat, pages, done } from './review/kit.mjs';
import { reader } from '../tools/words.mjs';
const app = await reader(server),
  { opens, inShort } = await server.ssrLoadModule('/src/app/screens/DoFirst.jsx'),
  { broughtBy, newSince } = await server.ssrLoadModule('/src/app/screens/Saved.jsx'),
  { EVENTS, pressingOf } = await server.ssrLoadModule('/src/app/duties.js'),
  { outputOf } = await server.ssrLoadModule('/src/app/output.js'),
  Checks = await server.ssrLoadModule('/src/app/checks.js'),
  { mergeCase } = await server.ssrLoadModule('/src/app/merge.js'),
  { conflictsOf } = await server.ssrLoadModule('/src/app/settle.js'),
  Store = await server.ssrLoadModule('/src/app/store.js');
test.after(done);

const INDECENT = 286, // § 3126(a)(1), M-2
  SIMPLE = 85, // § 2701(a)(1)
  AGG = 98, // § 2702(a)(1), listed in § 6105(b)
  WORKER = { children: true, childRole: ['employee'] },
  ORDER = { id: 'o1', kind: 'temporary', county: 'Berks', served: '2026-12-23', until: '2027-06-01', surrender: 'yes' },
  arrest = at => [{ id: 'e1', kind: 'arrest', at }],
  worker = (at, now, more) => caseOf([charge(INDECENT)], { profile: WORKER, events: arrest(at), now, ...more }),
  ordered = (now, served = ORDER.served, more) =>
    caseOf([charge(SIMPLE)], {
      profile: { order: true, gun: true },
      risks: { orders: [{ ...ORDER, served }], carry: 'yes', ...more },
      now,
    }),
  convicted = (now, risks, ...more) =>
    caseOf([charge(SIMPLE), ...more.map(id => charge(id))], {
      profile: { gun: true, children: false },
      risks: { victim: { c1: 'spouse' }, ...risks },
      events: [{ id: 'e2', kind: 'conviction', at: '2026-12-23' }],
      now,
    }),
  dutiesOf = (s, rule) => M.caseView(s).duties.filter(d => d.rule === rule),
  /* The first words of the case, the sheet of one task, Court view and the three reports. */
  read = async (s, d) => {
    const words = x => flat([...x.seen, ...x.said].join(' '));
    return {
      Case: words(app.screen('Case', s, { tab: 'case' })),
      sheet: words(app.screen('Case', s, { tab: 'case', held: { 'first-case': opens(d) } }, {}, true)),
      court: words(app.screen('Court', s, { tab: 'case' })),
      ...Object.fromEntries(
        await Promise.all(
          ['short', 'full', 'client'].map(async k => [k, flat((await app.report(k, s)).flat().join(' '))]),
        ),
      ),
    };
  },
  NOTE = / \((?:the )?hour [^)]*\)/g;

/* ---- the hour is not entered ---- */
test('a time that runs from a day without an hour names the same day on every page, and says that the hour is missing', async () => {
  const [FIRST, SECOND, THIRD, FOURTH] = [
      'Wednesday, December 23, 2026',
      'Thursday, December 24, 2026',
      'Friday, December 25, 2026',
      'Saturday, December 26, 2026',
    ],
    /* the case, the task, how it stands, the end that a page may name alone */
    rows = [
      [worker('2026-12-23', '2026-12-24T09:00'), 'cps-notice', 'due', THIRD],
      [worker('2026-12-23', '2026-12-26T09:00'), 'cps-notice', 'maybe', THIRD],
      [worker('2026-12-23', '2026-12-29T09:00'), 'cps-notice', 'overdue', FOURTH],
      [convicted('2026-12-23T18:00'), 'gun-domestic', 'due', FIRST],
      [convicted('2026-12-24T09:00'), 'gun-domestic', 'maybe', FIRST],
      [convicted('2026-12-29T09:00'), 'gun-domestic', 'overdue', SECOND],
      [convicted('2026-12-29T09:00', { carry: 'yes' }, AGG), 'gun-license', 'overdue', SECOND],
      [ordered('2026-12-23T18:00'), 'order-surrender', 'due', FIRST],
      [ordered('2026-12-24T09:00'), 'order-surrender', 'maybe', FIRST],
      [ordered('2026-12-29T09:00'), 'order-surrender', 'overdue', SECOND],
    ];
  for (const [s, rule, status, day] of rows) {
    const [d] = dutiesOf(s, rule),
      late = status === 'overdue' ? ' at the latest' : '',
      all = await read(s, d),
      why = `${rule}, ${status}`;
    assert.equal(d.status, status, why);
    assert.equal(d.by, `the end of ${day}${late} (hour not entered)`, why);
    assert.ok(all.court.includes(`due by ${d.by}. `), why + ': ' + all.court.slice(0, 200));
    /* Between the two ends the sentence names both and says itself that the hour is missing. */
    if (status === 'maybe') {
      for (const t of [d.when, d.paper, d.client.first]) assert.doesNotMatch(t, NOTE, why);
      assert.match(d.when, /not entered/, why);
      assert.doesNotMatch(d.client.first, /December/, why);
      continue;
    }
    const end = `midnight at the end of ${day}${late}`;
    for (const k of ['Case', 'sheet', 'short', 'full'])
      assert.ok(all[k].includes(end + ' (hour not entered)'), `${why}: ${k}`);
    assert.ok(all.client.includes(end + ' (the hour is not on this page)'), why + ': client');
    /* Once in a sentence, and never in the words of the other reader. */
    for (const t of [d.when, d.paper, d.client.first, d.by]) assert.equal(t.match(NOTE).length, 1, `${why}: ${t}`);
    assert.doesNotMatch(d.client.first, /not entered/, why);
    assert.doesNotMatch(all.client, /\(hour/, why);
  }
});
test('an order says it where the end of the time stands behind a question, and so does the question who the victim was', () => {
  const [asked] = dutiesOf(
    ordered('2026-12-23T18:00', '2026-12-23', { orders: [{ ...ORDER, surrender: '' }] }),
    'order-surrender',
  );
  assert.match(asked.when, /If it does, the time ends at midnight at the end of .+, 2026 \(hour not entered\)\./);
  assert.match(
    asked.client.first,
    /the time ends at midnight at the end of .+, 2026 \(the hour is not on this page\)\./,
  );
  const [who] = dutiesOf(convicted('2026-12-23T18:00', { victim: { c1: 'family' } }), 'gun-domestic');
  assert.match(who.when, /end at midnight at the end of .+, 2026 \(hour not entered\)\./);
});
test('nothing is said of the hour where one is entered, where it came twice, or where days are counted', async () => {
  const none = async (s, rule) => {
    const [d] = dutiesOf(s, rule);
    assert.ok(d && d.due, rule);
    for (const [k, t] of Object.entries(await read(s, d))) assert.doesNotMatch(t, NOTE, `${rule}: ${k}`);
    return d;
  };
  await none(worker('2026-12-23T10:00', '2026-12-24T09:00'), 'cps-notice');
  await none(worker('2026-12-23T10:00', '2026-12-29T09:00'), 'cps-notice');
  /* 1:30 a.m. came twice on November 1, 2026. */
  const twice = await none(worker('2026-11-01T01:30', '2026-11-20T09:00'), 'cps-notice');
  assert.match(twice.when, /at the latest\./);
  for (const now of ['2026-11-01T09:00', '2026-11-02T00:45', '2026-11-20T09:00'])
    assert.doesNotMatch((await none(ordered(now, '2026-11-01T01:30'), 'order-surrender')).when, /not entered/);
  /* The custody form counts five and 14 days from the change. */
  await none(
    caseOf([charge(SIMPLE)], {
      profile: { family: true },
      risks: { custody: { met: 'yes', change: '2026-12-24', set: 'no' } },
      now: '2026-12-26T09:00',
    }),
    'custody-serve',
  );
});
test('an hour that never was has to be checked', () => {
  /* The clocks went from 2:00 to 3:00 a.m. on March 8, 2026. */
  const [d] = dutiesOf(worker('2026-03-08T02:30', '2026-03-09T09:00'), 'cps-notice'),
    [o] = dutiesOf(ordered('2026-03-08T09:00', '2026-03-08T02:30'), 'order-surrender');
  for (const x of [d, o]) {
    assert.match(x.when, /, 2026 \(hour to be checked\), \d\d hours after/);
    assert.match(x.client.first, /, 2026 \(the hour has to be checked\)\./);
    assert.match(x.by, / \(hour to be checked\)$/);
  }
  const [open] = dutiesOf(worker('2026-03-08T02:30', '2026-03-11T09:00'), 'cps-notice');
  assert.match(open.when, /turns on the hour of the arrest, which has to be checked/);
});

/* ---- two events of one kind ---- */
test('two arrests in one case: each time says from which one it runs, and with one arrest nothing is added', async () => {
  const two = (...days) => ({
      ...worker('', '2026-12-31T12:00'),
      events: days.map((at, i) => ({ id: 'e' + (i + 1), kind: 'arrest', at })),
    }),
    s = two('2026-12-20', '2026-12-30T10:00'),
    [late, due] = dutiesOf(s, 'cps-notice'),
    all = await read(s, late);
  assert.match(late.paper, /^The 72 hours after the arrest on December 20, 2026 ended at /);
  assert.match(
    due.paper,
    /^Due by 10:00 a\.m\. on Saturday, January 2, 2027, 72 hours after the arrest on December 30, 2026\.$/,
  );
  for (const k of ['Case', 'short', 'full'])
    for (const day of ['20', '30'])
      assert.ok(all[k].includes(`after the arrest on December ${day}, 2026`), `${k}: ${day}`);
  assert.match(all.client, /Your arrest on December 20, 2026: the 72 hours ended at /);
  assert.match(all.client, /Your arrest on December 30, 2026: the 72 hours end at /);
  /* The check before a PDF names both too. */
  const open = outputOf('client', s, M.caseView(s)).risks.join(' ');
  for (const day of ['20', '30']) assert.ok(open.includes(`the arrest on December ${day}, 2026`), open);
  /* One of them without a day, and one that is still to come, are named without it. */
  const [x, y] = ['', '2027-01-05'].map(at =>
    dutiesOf(two('2026-12-20', at), 'cps-notice').find(d => d.status === 'open'),
  );
  assert.match(x.paper, /^The day of the arrest is not entered\./);
  assert.match(y.paper, /^The day entered for the arrest, January 5, 2027, is still to come\./);
  for (const d of [x, y]) assert.match(d.client.first, /from the day of your arrest, and that day is not on this page/);
  /* The day is that of the word, and not of the listing. */
  const told = { ...s, events: s.events.map(e => ({ ...e, kind: 'listing' })) };
  assert.ok(
    (await read(told, late)).client.includes('Word on December 20, 2026 of a founded or indicated child abuse report'),
  );
  /* One arrest. */
  const one = await read(two('2026-12-20'), late);
  for (const [k, t] of Object.entries(one)) assert.doesNotMatch(t, /arrest on December/, k);
});

test('two arrests: the day beside each gives way before the figures leave page one', async () => {
  const twice = (charges, now, role = ['employee']) =>
      caseOf(charges, {
        label: '',
        dates: { offense: '2026-03-01' },
        profile: { children: true, childRole: role },
        now,
        events: ['2026-12-29', '2026-12-30'].map((at, i) => ({ id: 'e' + (i + 1), kind: 'arrest', at })),
      }),
    first = async (kind, s) => flat((await pages(kind, s))[0]);
  for (const id of [AGG, INDECENT]) {
    const one = await first('client', twice([charge(id)], '2027-01-02T12:00'));
    assert.doesNotMatch(one, /The numbers are on the next page/);
    assert.match(one, /72 hours/);
  }
});

/* ---- the field for the day ---- */
test('the field for the day of an event names the event, in its sheet and where two windows disagree', () => {
  const names = {
      arrest: 'Day and time of the arrest',
      summons: 'Day and time of the summons',
      complaint: 'Day and time of the criminal complaint',
      information: 'Day and time of the information',
      indictment: 'Day and time of the indictment',
      conviction: 'Day and time of the plea or verdict',
      sentence: 'Day and time of the sentence',
      listing: 'Day and time the person was told of the listing',
    },
    at = (kind, at) => [{ id: 'e1', kind, at }];
  assert.deepEqual(
    Object.keys(names),
    EVENTS.map(x => x[0]),
  );
  for (const [kind, words] of Object.entries(names)) {
    const paper = ['complaint', 'information', 'indictment'].includes(kind),
      s = caseOf([charge(INDECENT)], {
        profile: paper ? { children: true, childRole: ['school'], educator: 'yes' } : WORKER,
        events: at(kind, '2026-12-23'),
        now: '2026-12-24T09:00',
      }),
      sheet = app.screen(
        'Case',
        s,
        { tab: 'case', held: { 'first-case': paper ? 'educator-notice' : 'cps-notice' } },
        {},
        true,
      ),
      said = flat([...sheet.seen, ...sheet.said].join(' | '));
    assert.ok(said.includes(words), `${kind}: ${said}`);
    assert.ok(said.includes(words + ': day') && said.includes(words + ': hour'), kind);
    assert.doesNotMatch(said, /When it happened/);
    const kept = { ...s, id: 'demo' },
      [a, b] = ['2026-12-21', '2026-12-22'].map(day => ({ ...kept, events: at(kind, day) }));
    assert.deepEqual(
      conflictsOf(mergeCase(kept, a, b).value).map(q => q.label),
      [words],
    );
  }
});

/* ---- what the private answers brought ---- */
test('an urgent task is new after the private answers only if it was not there before with this deadline', () => {
  const now = '2026-12-24T09:00',
    since = (a, b) => newSince(broughtBy(a), broughtBy(b)),
    before = caseOf([charge(AGG)], { now }),
    after = { ...before, profile: WORKER };
  /* The day of the arrest is not entered, so the notice may be due already. */
  const x = since(before, after);
  assert.deepEqual([x.urgent, x.mine], [['cps-notice:first'], true]);
  /* What can wait is counted apart. */
  const asked = since(before, { ...before, profile: { gun: true } });
  assert.deepEqual(asked.urgent, []);
  assert.ok(asked.tasks.length > 0);
  /* A minute that has passed brings nothing, and neither does a save without a change. */
  const running = { ...after, events: arrest('2026-12-23T10:00') };
  assert.notEqual(
    dutiesOf(running, 'cps-notice')[0].when,
    dutiesOf({ ...running, now: '2026-12-24T10:01' }, 'cps-notice')[0].when,
  );
  assert.deepEqual(since(running, { ...running, now: '2026-12-24T10:01' }), { urgent: [], tasks: [], mine: false });
  /* What stood there before is not new. */
  const own = { order: true, gun: false },
    order = { ...before, profile: own, risks: { orders: [{ ...ORDER, surrender: 'no' }] } };
  assert.deepEqual(since(before, order).urgent, ['order-force:o1']);
  assert.deepEqual(since(order, { ...order, profile: { ...own, ...WORKER } }).urgent, ['cps-notice:first']);
  /* Other words on the same task are a change to read, and another deadline is a new task. */
  const elsewhere = since(order, { ...order, risks: { orders: [{ ...ORDER, surrender: 'no', county: 'Bucks' }] } });
  assert.deepEqual([elsewhere.urgent, elsewhere.tasks], [[], ['order-force:o1']]);
  const armed = ordered(now),
    moved = { ...armed, risks: { ...armed.risks, orders: [{ ...ORDER, served: '2026-12-24' }] } };
  assert.ok(since(armed, moved).urgent.includes('order-surrender:o1'));
  /* An order brings urgent tasks without any charge. */
  assert.deepEqual(since(caseOf([], { now }), { ...order, charges: [] }).urgent, ['order-force:o1']);
});

/* ---- the short rows above the figures ---- */
test('above the figures a notice leaves out what its title says, and its sheet keeps the whole sentence', () => {
  const rowsOf = s =>
      app
        .screen('Case', s, { tab: 'case' })
        .seen.map(t => (/ notice: 72 hours (?:Due|Overdue) (.*)$/.exec(flat(t)) || [])[1])
        .filter(Boolean),
    sheetOf = (s, rule) =>
      flat(app.screen('Case', s, { tab: 'case', held: { 'first-case': rule } }, {}, true).seen.join(' ')),
    now = '2026-12-24T09:00';
  for (const [at, whole, short] of [
    [
      '2026-12-23T10:20',
      'Due by 10:20 a.m. on Saturday, December 26, 2026, 72 hours after the arrest. 2 days 1 hour left.',
      'Due by 10:20 a.m. on Saturday, December 26, 2026. 2 days 1 hour left.',
    ],
    [
      '2026-12-23',
      'Due by midnight at the end of Friday, December 25, 2026 (hour not entered), 72 hours after the start of the day of the arrest. 1 day 15 hours left.',
      'Due by midnight at the end of Friday, December 25, 2026 (hour not entered). 1 day 15 hours left.',
    ],
  ]) {
    const s = worker(at, now);
    assert.deepEqual(rowsOf(s), [short]);
    assert.ok(sheetOf(s, 'cps-notice').includes(whole));
  }
  /* What is overdue keeps its words. */
  const late = worker('2026-12-20T10:00', now);
  assert.deepEqual(rowsOf(late), [flat(dutiesOf(late, 'cps-notice')[0].when)]);
  /* Two notices of one rule, each with what it is counted from. */
  const two = worker('2026-12-23T10:20', now);
  two.events.push({ id: 'e2', kind: 'conviction', at: '2026-12-24T08:00' });
  const l = rowsOf(two);
  assert.equal(l.length, 2);
  assert.match(l[0], /, 72 hours after the arrest\. /);
  assert.match(l[1], /, 72 hours after the plea or verdict\. /);
});
test('with two arrests and one notice given, the row above the figures is as short as with one arrest', () => {
  const s = worker('2026-12-20', '2026-12-31T12:00');
  s.events.push({ id: 'e2', kind: 'arrest', at: '2026-12-30' });
  const d = dutiesOf(s, 'cps-notice').find(d => /December 30, 2026/.test(d.when));
  assert.match(flat(d.when), /, 72 hours after the start of the day of the arrest on December 30, 2026\./);
  const short = flat(inShort(d, 0, [d]));
  assert.doesNotMatch(short, /72 hours after/);
  assert.match(short, /^Due by midnight at the end of Friday, January 1, 2027 \(hour not entered\)\./);
});
test('from the third row on, a task above the figures keeps the sentence with its day', () => {
  const [d] = dutiesOf(worker('2026-12-23', '2026-12-24T09:00'), 'cps-notice');
  assert.equal(flat(inShort(d, 2)), 'Due by midnight at the end of Friday, December 25, 2026 (hour not entered).');
});

/* ---- whether the person goes into a child-care center ---- */
const NOW = '2026-12-24T09:00',
  going = (profile, more) => caseOf([charge(AGG)], { profile, now: NOW, ...more }),
  door = s => dutiesOf(s, 'childcare-entry')[0],
  YES = 'The person goes into a child-care center or home.',
  NO = 'The person does not go into a child-care center or home.';
test('a yes on the child-care question is a task for today, a no is answered, and without an answer it is asked', async () => {
  for (const [entry, status, tag, above, words] of [
    [undefined, 'ask', 'Ask now', false, 'Ask today whether the person goes into a child-care center or home'],
    [true, 'open', 'Check today', true, YES],
    [false, 'given', 'Answered', false, NO],
  ]) {
    const s = going(entry === undefined ? {} : { entry }),
      d = door(s),
      t = await read(s, d);
    assert.equal(d.status, status);
    assert.ok(d.when.startsWith(words), d.when);
    assert.equal(
      pressingOf(M.caseView(s)).some(x => x.key === d.key),
      above,
    );
    assert.ok(t.Case.includes(`${d.title} ${tag} ${words}`), `${entry}: ${t.Case}`);
    /* The sheet begins with the question, and the day of advice stands under it. */
    assert.match(t.sheet, /Does the person go into a child-care center or home\?.* Yes No Not known .*Advised/);
    assert.doesNotMatch(t.sheet, /Change the facts behind this/);
    /* The lawyer's reports: asked, a step, or a line behind the steps. */
    for (const k of ['short', 'full']) {
      assert.equal(/entry to a child-care center\. A blank is not a no\./.test(t[k]), entry === undefined, k);
      assert.equal(t[k].includes(YES), entry === true, k);
      assert.equal(t[k].includes(NO), entry === false, k);
    }
    /* Other people can read Court view. */
    assert.doesNotMatch(t.court, /child-care center|pick up a child|goes? into/i);
    /* The preview names the question and not the answer. */
    const said = outputOf('client', s, M.caseView(s)).answers;
    assert.equal(said.includes('entry to a child-care center or home'), entry !== undefined);
  }
});
test('the client reads the same after a yes and after a no: no box to check, and the advice until it was given', async () => {
  const box = 'You go into day care, even to pick up a child.',
    advice = 'While your case is open, a child-care center or a day care home may have to keep you out.',
    advised = { risks: { done: { 'childcare-entry': '2026-12-23T10:00' } } },
    client = async s => flat((await app.report('client', s)).flat().join(' '));
  for (const more of [{}, { children: true, childRole: ['parent'] }, { children: false, gun: true }]) {
    const [asked, yes, no] = await Promise.all(
      [{}, { entry: true }, { entry: false }].map(x => client(going({ ...more, ...x }))),
    );
    assert.equal(yes, no);
    assert.ok(asked.includes(box) && asked.includes(advice));
    assert.ok(!yes.includes(box) && yes.includes(advice));
  }
  /* The day of the advice closes the row, whatever the answer was. */
  for (const entry of [undefined, true, false]) {
    const s = going(entry === undefined ? {} : { entry }, advised),
      t = await client(s);
    assert.equal(door(s).status, 'given');
    assert.match(door(s).when, /^Advised at 10:00 a\.m\. on December 23, 2026/);
    assert.ok(!t.includes(box) && !t.includes(advice), String(entry));
  }
});
test('two windows that disagree on the child-care question ask by its name, and until then nothing counts as answered', async () => {
  const kept = { ...going({}), id: 'demo' },
    [a, b] = [true, false].map(entry => ({ ...kept, profile: { entry } }));
  for (const [first, second] of [
    [a, b],
    [b, a],
  ]) {
    const both = { ...mergeCase(kept, first, second).value, now: NOW },
      [q] = conflictsOf(both),
      d = door(both),
      t = await read(both, d);
    assert.deepEqual(
      [q.where, q.label, q.values.map(v => v.words).sort()],
      ['About the defendant', 'Does the person go into a child-care center or home?', ['No', 'Yes']],
    );
    /* Whichever came first, the row waits for the choice, and the client is still asked. */
    assert.ok(
      t.Case.includes(`${d.title} Check today Choose one of the private answers to see what is due here.`),
      t.Case,
    );
    assert.ok(t.client.includes('You go into day care, even to pick up a child.'));
  }
});
test('an answer saved here does not replace another one that came from a second window meanwhile', () => {
  const EMPTY = structuredClone(Store.state.current),
    open = { ...structuredClone(EMPTY), ...going({}), id: 'case-door', updated: 1 },
    /* The other window saved while this sheet was open. */
    later = { ...open, profile: { entry: false }, updated: 2 },
    save = (held, fn) => {
      Object.assign(Store.state, { current: later, held });
      Store.saveDraft(['risk-draft', 'risk-profile'], () => Store.edit(fn));
      return conflictsOf(Store.state.current).map(q => q.label);
    },
    answer = x => {
      x.profile.entry = true;
    },
    label = 'Does the person go into a child-care center or home?';
  assert.deepEqual(save({ from: { 'risk-profile': open } }, answer), [label]);
  /* The day of the advice was entered after the other answer had come. */
  assert.deepEqual(save({ from: { 'risk-draft': later, 'risk-profile': open } }, answer), [label]);
  Object.assign(Store.state, { current: EMPTY, held: {} });
});
test('the child-care answer takes the checks before a plea off, and the reason names nothing private', () => {
  const was = going({}),
    now = going({ entry: false });
  Checks.mark(was, 'charged', 'key', 'A point');
  now.checks = structuredClone(was.checks);
  Checks.renew(now, was);
  assert.deepEqual(Checks.marksOf(now, 'charged'), {});
  assert.deepEqual(
    Checks.lastTaken(now, 'charged').why.map(k => Checks.WHY[k]),
    ['a fact of the case changed'],
  );
});
