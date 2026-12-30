/* Two ranges for one result where an offer stands beside the charges as filed [A04, A05], and a notice that was given late or at a time nobody knows.
   The ranges are from the matrix, 204 Pa. Code § 303a.6, read by hand. At prior record score 0 an offense gravity score of 9 has 3 to 6 months, 13 has 12 to 18 and 14 has 16 to 22. The theft has 1 to 4 months at score 0 and 4 to 7 at score 3. At score 2 the DUI has 5 to 8.
   The notices are from 23 Pa.C.S. § 6344.3(g), and the hours were counted on a calendar: December 20, 2026 is a Sunday. */
import {
  test,
  assert,
  M,
  server,
  list,
  byCite,
  charge,
  caseOf,
  everywhere,
  nowhere,
  pages,
  flat,
  done,
} from './review/kit.mjs';
import { reader } from '../tools/words.mjs';
test.after(done);
const Saved = await server.ssrLoadModule('/src/app/saved.js'),
  app = await reader(server),
  seen = (...a) => flat(app.screen(...a).seen.join(' '));
const SECOND = 2034, // 75 Pa.C.S. § 3802(c), second offense, M-1, OGS 9
  THEFT = 430, // 18 Pa.C.S. § 3921(a), F-3
  INDECENT = 286, // 18 Pa.C.S. § 3126(a)(1)
  AGG = 98; // 18 Pa.C.S. § 2702(a)(1)
const count = (t, s) => t.split(s).length - 1;

/* ---- an offer beside a DUI whose score is open ---- */
/* The words that were accepted for the pair, for the lawyer and for the client. */
const NEITHER =
    'Guideline score needs confirmation. The two ranges illustrate different assumptions. Neither is an adopted score.',
  REMAINS = 'PRS 0 if no other conviction counts.',
  OPEN = 'it is not settled which guideline range applies to this DUI. Ask your lawyer about it.',
  /* The offer keeps the DUI alone. With the theft the raised DUI runs after it, § 3804(c.2), so 1 to 4 months are added to each end. */
  OFFERED = '12 to 18 months with OGS 13, or 16 to 22 months with OGS 14',
  FILED = '13 to 22 months with OGS 13, or 17 to 26 months (1 year 5 months to 2 years 2 months) with OGS 14';
const past = (what, days) => ({
    dui: 'some',
    list: [{ id: 'd1', kind: 'dui', what, state: 'pa', seen: 'yes', ...days }],
  }),
  /* A DUI after a completed program, less than ten years before the offense. */
  RAISES = past('h1', {
    offense: '2026-01-05',
    completed: '2021-06-15',
    convicted: '2026-04-14',
    sentenced: '2026-04-14',
  }),
  ORDINARY = past('dui', { offense: '2018-03-02', convicted: '2018-09-10', sentenced: '2018-09-10' });
const kase = (o = {}, ids = [SECOND, THEFT]) =>
  caseOf(
    ids.map(id => charge(id)),
    { prs: '0', dates: { offense: '2026-08-12' }, offer: [charge(SECOND, {}, { uid: 'o1' })], ...o },
  );
const CASES = [
  ['nothing entered about earlier DUIs', kase()],
  ['the earlier conviction entered', kase({ history: RAISES })],
  ['its completion day left blank', kase({ history: past('h1', { ...RAISES.list[0], completed: '' }) })],
  ['read from the side of the offer', kase({ side: 'offer' })],
  ['the counts the other way round', kase({}, [THEFT, SECOND])],
];
/* The row of the guideline range in the table “What the offer changes”. */
const rangeRow = t => {
  const from = t.indexOf('What the offer changes'),
    m = /What the guidelines suggest (.*?) Shortest sentence the law requires/.exec(t.slice(from));
  assert.ok(from >= 0 && m, 'the table has a row for the guidelines');
  return m[1];
};

test('A04: with an offer the client’s pages show no number for the raised DUI, on either side of the table', async () => {
  for (const [name, c] of CASES) {
    const t = flat((await pages('client', c)).join(' '));
    assert.doesNotMatch(t, /\bOGS\b/, name);
    assert.doesNotMatch(t, /1[23] to (?:18|22) months|1[67] to (?:22|26) months/, name);
    /* Once under the charges as filed and once under the offer. */
    assert.equal(count(rangeRow(t), OPEN), 2, name);
    /* The ordinary second offense stands: OGS 9 alone, and with the theft 3 + 1 to 6 + 4 one after another. */
    if (!c.history) {
      assert.match(rangeRow(t), /a minimum of 4 to 10 months if one after another/i, name);
      assert.match(rangeRow(t), /minimum of 3 to 6 months/i, name);
    }
    /* What does not turn on the score stays: a year at least, § 3804(c)(3), and seven years at most, 18 Pa.C.S. § 1103(3). */
    assert.match(t, /: 1 year\./, name);
    assert.match(t, /: 7 years\./, name);
  }
});
test('A04: the lawyer’s table and the Comparison screen never show the pair without the accepted words', async () => {
  for (const [name, c] of CASES) {
    const said = await everywhere(c);
    for (const k of ['short', 'full'])
      for (const pair of [OFFERED, FILED]) assert.ok(said[k].includes(`${pair}. ${NEITHER}`), `${name}: ${k}, ${pair}`);
    const x = seen('Compare', c, { tab: 'case' }, { c });
    for (const pair of [OFFERED, FILED]) assert.ok(x.includes(`${pair}. ${NEITHER}`), `${name}: Comparison, ${pair}`);
  }
});
test('A05: with an offer the client reads the lower end of an open prior record score, with its one condition', async () => {
  /* Score 3 with one ordinary DUI. § 303a.4(b)(4) leaves that DUI out, for the DUI count alone. Score 0 remains if nothing else counts, and up to 2 if something does.
     The offer: 3 to 6 months at score 0, 5 to 8 at score 2. As filed the theft keeps score 3 and its 4 to 7 months: 4 to 7 together and 3 + 4 to 6 + 7 one after another. With score 2 it would be 5 to 8, and 9 to 15. */
  const c = kase({ prs: '3', history: ORDINARY }),
    said = await everywhere(c),
    ONE = 'If every conviction behind this score is an earlier DUI: a minimum of ',
    r = rangeRow(said.client);
  assert.doesNotMatch(said.client, /\b(?:PRS|OGS)\b/);
  assert.doesNotMatch(said.client, /\b5 to 8 months|\b9 to 15 months/);
  assert.ok(
    r.includes(
      `${ONE}4 to 7 months if the sentences run at the same time. A minimum of 7 to 13 months if they run one after another.`,
    ),
    r,
  );
  assert.ok(r.includes(`${ONE}3 to 6 months.`), r);
  const PAIR = `3 to 6 months with PRS 0, or 5 to 8 months with PRS 2. ${REMAINS}`;
  for (const k of ['short', 'full']) assert.ok(said[k].includes(PAIR), k);
  assert.ok(seen('Compare', c, { tab: 'case' }, { c }).includes(PAIR), 'Comparison');
});
test('A04 and A05: where no range is open, the table says nothing of the kind', async () => {
  /* One ordinary DUI rules the raised offense out. */
  const c = kase({ history: ORDINARY }),
    said = await everywhere(c);
  for (const k of ['client', 'short', 'full']) assert.doesNotMatch(said[k], /not settled which guideline range/i, k);
  for (const t of [said.short, said.full, seen('Compare', c, { tab: 'case' }, { c })]) {
    assert.ok(!t.includes(NEITHER) && !t.includes(REMAINS));
    assert.doesNotMatch(t, /with OGS 1[34]/);
  }
  assert.match(rangeRow(said.client), /a minimum of 4 to 10 months if one after another/i);
  /* A result of another kind keeps its figure. The offer drops the theft, and with it the fine of twice the gain, 18 Pa.C.S. § 1101(8). */
  assert.match(said.client, /gained more than \$7,500 from the offense: \$1,500 to \$10,000, plus up to twice/);
});
test('A04 and A05: the window “Change the score” shows the words beside each pair', () => {
  const window = (c, to) => seen('ScoreChange', c, { held: { 'score-ask': { to } } }, {}, true),
    /* A row: its name, the words, then the figures before and after. */
    row = (name, words, now) => `${name} ${words} ${now}`;
  for (const ids of [
    [SECOND, THEFT],
    [THEFT, SECOND],
  ]) {
    const t = window(kase({ offer: null }, ids), '3'),
      n = ids.indexOf(SECOND) + 1;
    assert.ok(
      t.includes(
        row(`Charge ${n} with an earlier § 3802(h)(1) conviction`, NEITHER, '12–18 with OGS 13, or 16–22 with OGS 14'),
      ),
      t,
    );
    assert.ok(t.includes(row(`(charge ${n}, §§ 3803, 3804)`, NEITHER, '13–22 with OGS 13, or 17–26 with OGS 14')), t);
    /* At score 3 up to 2 can remain, and at 0 nothing is left open: the words come with the score after the change. */
    assert.match(
      t,
      /Charge \d with earlier DUIs left out PRS 0 if no other conviction counts\. [^–]*not shown 3–6 with PRS 0, or 5–8 with PRS 2/,
    );
  }
  /* A row with one figure on each side has no such words. */
  const plain = window(kase({ offer: null, history: ORDINARY }), '1');
  assert.ok(!plain.includes(NEITHER), plain);
});
test('A04: the window on what a later version changed shows the words with the pair', () => {
  const c = kase({ offer: null }, [SECOND]),
    shown = Saved.shownBy(c),
    row = shown.charged.totals.find(([, t]) => flat(t) === OFFERED);
  assert.ok(row, 'the figures that are kept have the pair');
  assert.equal(flat(row[2]), NEITHER);
  /* As if an earlier version had shown one end alone. */
  row.splice(1, 2, '16 to 22 months', '');
  const old = {
      ...Saved.pack(c),
      law: { app: '0.3.0', engine: 'another engine', rules: 'other rules', checked: '2026-12-01' },
      shown,
    },
    blank = () => caseOf([]),
    opened = Saved.opened(JSON.parse(JSON.stringify(old)), blank),
    { totals } = Saved.differences(opened.before, blank).sides[0];
  const moved = totals.find(x => x.before === '16 to 22 months');
  assert.deepEqual([flat(moved.now), flat(moved.note)], [OFFERED, NEITHER]);
  const t = seen('Waiting', opened, { waiting: 'review' }, {}, true);
  assert.ok(t.includes(`${OFFERED} ${NEITHER}`), t);
});

test('the window on what a later version changed compares each result with the same figure of before', () => {
  /* Line 2034, § 3802(c), second offense. One earlier § 3802(h)(1) conviction moves the range, the minimum, the maximum and the fine, so four rows have the same name. */
  const c = kase({ offer: null }, [SECOND]),
    blank = () => caseOf([]),
    now = Saved.shownBy(c),
    names = now.charged.totals.map(([name]) => flat(name)),
    twin = names.find((n, i) => names.indexOf(n) !== i),
    /* What the window lists for a case that an older version stored with these rows. */
    moved = change => {
      const shown = JSON.parse(JSON.stringify(now));
      shown.charged.totals = change(shown.charged.totals);
      const stored = {
        ...Saved.pack(c),
        law: { app: '0.4.1', engine: 'another engine', rules: 'other rules', checked: '2026-12-01' },
        shown,
      };
      return Saved.differences(
        Saved.opened(JSON.parse(JSON.stringify(stored)), blank).before,
        blank,
      ).sides[0].totals.map(t => [flat(t.label), flat(t.before), flat(t.now)]);
    },
    bare = l => l.map(x => x.slice(0, 2)),
    big = now.charged.totals.findIndex(x => flat(x[0]) === twin && x[3] === 'maximum+'),
    max = flat(now.charged.totals[big][1]),
    other = l => l.map((x, i) => (i === big ? [x[0], '9 years', ...x.slice(2)] : x));
  assert.equal(names.filter(n => n === twin).length, 4, names.join(' | '));
  /* Only the maximum was another one. With the figure stored beside the row, and as 0.4.1 stored it. */
  assert.deepEqual(moved(other), [[`Maximum: ${twin}`, '9 years', max]]);
  assert.deepEqual(
    moved(l => bare(other(l))),
    [[`Maximum: ${twin}`, '9 years', max]],
  );
  /* The older version had no such row, or one more, or another name for the figure itself. */
  assert.deepEqual(
    moved(l => l.filter((x, i) => i !== big)),
    [[`Maximum: ${twin}`, 'Not shown', max]],
  );
  assert.deepEqual(
    moved(l => bare(l.filter((x, i) => i !== big))),
    [[`Maximum: ${twin}`, 'Not shown', max]],
  );
  assert.deepEqual(
    moved(l => [...l, ['With a fact of before', '3 years', '', 'maximum+']]),
    [['Maximum: With a fact of before', '3 years', 'Not shown']],
  );
  assert.deepEqual(
    moved(l => bare(l).map(x => (x[0] === 'Ordinary maximum' ? ['Maximum', '2 years'] : x))),
    [['Ordinary maximum', '2 years', '5 years']],
  );
});

/* ---- a notice that was given late, or at a time nobody knows ---- */
const SURE = { got: 'yes', written: 'yes', proof: 'yes' },
  /* how: what is known about the delivery. */
  event = (id, kind, at, given, how = SURE, rule = 'cps-notice') => ({
    id,
    kind,
    at,
    ...(given && {
      given: { [rule]: given },
      ...Object.fromEntries(Object.entries(how).map(([k, v]) => [k, { [rule]: v }])),
    }),
  }),
  worker = (events, role = 'employee', ids = [INDECENT], more = {}) =>
    caseOf(
      ids.map(id => charge(id)),
      {
        prs: '0',
        prsBasis: 'record',
        profile: { children: true, childRole: [role], ...more },
        now: '2026-12-29T09:00',
        events,
      },
    ),
  client = async c => flat((await pages('client', c)).join(' ')),
  GAVE = 'Your notice to your employer or program',
  TELL = 'Tell your employer or program in writing',
  /* 72 hours after 9:00 a.m. on Sunday, December 20 is 9:00 a.m. on Wednesday, December 23. */
  LATE = event('e1', 'arrest', '2026-12-20T09:00', '2026-12-24T09:00'),
  IN_TIME = event('e1', 'arrest', '2026-12-20T09:00', '2026-12-22T09:00');
test('a notice that was given late stays on the client’s pages, and nobody is told to give it again', async () => {
  const c = worker([LATE]),
    t = await client(c);
  /* Since the design reviews of December 29, 2026 the client carries no page that calls the notice late: that word is for the lawyer’s pages. */
  assert.ok(t.includes(`${GAVE} Go over the notice about your arrest with your lawyer. Keep the proof.`), t);
  assert.doesNotMatch(t, /was late/);
  assert.ok(!t.includes(TELL));
  assert.doesNotMatch(t, /You must tell the administrator|Give the notice now|third-degree misdemeanor/);
  /* A conviction would be another event, § 6344.3(g). */
  assert.equal(count(t, 'A conviction starts another 72 hours.'), 1);
  /* What was entered without proof is shown to the lawyer. */
  const loose = await client(worker([event('e1', 'arrest', '2026-12-20T09:00', '2026-12-24T09:00', {})]));
  assert.ok(
    loose.includes(
      'Go over the notice about your arrest with your lawyer. Show your lawyer the notice that was given and any proof of delivery.',
    ),
    loose,
  );
});
test('a notice whose time nobody knows stays there too, with the day or the hour that is missing', async () => {
  const ASK = 'Ask your lawyer whether the notice about your arrest was given within the 72 hours.',
    day = await client(worker([event('e1', 'arrest', '', '2026-12-24T09:00')]));
  assert.ok(
    day.includes(
      `${GAVE} ${ASK} The 72 hours run from the day of your arrest, and that day is not on this page. Keep the proof.`,
    ),
    day,
  );
  /* The arrest on December 20 without an hour: the time ended on December 23 at the hour of the arrest, whichever that was. */
  const hour = await client(worker([event('e1', 'arrest', '2026-12-20', '2026-12-23')]));
  assert.ok(hour.includes(`${GAVE} ${ASK} Keep the proof.`), hour);
  for (const t of [day, hour]) {
    assert.ok(!t.includes(TELL));
    assert.doesNotMatch(t, /was late|You must tell the administrator/);
  }
});
test('a notice that was given in time stays away from the client’s pages, and one still due keeps its words', async () => {
  const given = await client(worker([IN_TIME]));
  assert.ok(!given.includes(GAVE) && !given.includes(TELL), given);
  assert.doesNotMatch(given, /The notice about/);
  const due = await client(worker([event('e1', 'arrest', '2026-12-28T09:00')]));
  assert.ok(due.includes(TELL));
  assert.match(due, /The 72 hours after your arrest end at 9:00 a\.m\. on Thursday, December 31, 2026\./);
  assert.ok(!due.includes(GAVE));
});
test('a late notice stands beside one that is due, and each says its own, in either order of entry', async () => {
  const plea = event('e2', 'conviction', '2026-12-28T09:00'),
    [a, b] = [await client(worker([LATE, plea])), await client(worker([plea, LATE]))];
  assert.equal(a, b);
  assert.match(
    a,
    /in writing about your plea or the verdict\. The 72 hours after your plea or the verdict end at 9:00 a\.m\./,
  );
  assert.ok(a.indexOf(TELL) < a.indexOf(GAVE), 'what is due comes first');
  assert.ok(a.includes(`${GAVE} Go over the notice about your arrest with your lawyer.`));
  /* The conviction has happened, so nobody is told that one would start another time. */
  assert.equal(count(a, 'A conviction starts another 72 hours.'), 0);
  /* Two late notices have a line each. The arrest of December 10 has the earlier end. */
  const two = [
      event('e1', 'arrest', '2026-12-10T09:00', '2026-12-24T09:00'),
      event('e2', 'conviction', '2026-12-20T09:00', '2026-12-24T09:00'),
    ],
    [x, y] = [await client(worker(two)), await client(worker([...two].reverse()))];
  assert.equal(x, y);
  assert.equal(count(x, GAVE), 1);
  assert.match(
    x,
    /Your arrest: go over this notice with your lawyer\. Keep the proof\.\W+Your plea or the verdict: go over this notice with your lawyer\./,
  );
});
test('each of the four notices has a title for one that was given', async () => {
  for (const [rule, role, title, kind, more] of [
    ['cps-notice', 'volunteer', GAVE, 'arrest'],
    ['school-notice', 'school', 'Your report to the school', 'arrest', { educator: 'no' }],
    ['educator-notice', 'school', 'Your report to your school as an educator', 'complaint', { educator: 'yes' }],
    ['home-notice', 'foster', 'The notice to the agency', 'arrest'],
  ]) {
    const c = worker([event('e1', kind, '2026-12-20T09:00', '2026-12-24T09:00', SURE, rule)], role, [AGG], more),
      [d] = M.caseView(c).duties.filter(x => x.rule === rule && x.event && x.event.kind === kind);
    assert.equal(d.status, 'late', rule);
    const t = await client(c);
    assert.match(
      t.slice(t.indexOf(title)),
      new RegExp(
        `^${title}[^.]* Go over the notice about (?:your arrest|the criminal complaint against you) with your lawyer\\.`,
      ),
      rule,
    );
  }
});
test('the lawyer reads a late notice as done, and it is counted nowhere among what is still to do', async () => {
  const c = worker([LATE]),
    v = M.caseView(c),
    [d] = v.duties.filter(x => x.rule === 'cps-notice'),
    SAID =
      'Given at 9:00 a.m. on December 24, 2026, after the 72 hours had ended at 9:00 a.m. on Wednesday, December 23, 2026.';
  assert.equal(d.status, 'late');
  assert.equal(d.now, false);
  for (const kind of ['short', 'full']) {
    const p = (await pages(kind, c)).map(flat),
      all = p.join(' ');
    /* Once, after the figures and not among the steps before them. */
    assert.equal(count(all, SAID), 1, kind);
    assert.ok(!p[0].includes(SAID), kind);
  }
  /* On Case and with the charge it stands behind the row of what is done. */
  for (const [name, state] of [
    ['Case', { tab: 'case' }],
    ['Detail', { tab: 'case', open: { uid: 'c1' } }],
  ]) {
    const t = seen(name, c, state, name === 'Detail' ? { onBack: () => {}, backLabel: 'Case' } : {});
    assert.match(t, /Done or ended 1 /, name);
    assert.ok(t.indexOf('Done or ended 1') < t.indexOf(SAID), name);
    assert.match(t, /Given late/, name);
  }
  /* Court view names what is still running. It says the same as after a notice in time. */
  const court = x => seen('Court', x, { tab: 'case' });
  assert.equal(court(c), court(worker([IN_TIME])));
  assert.notEqual(court(c), court(worker([event('e1', 'arrest', '2026-12-20T09:00')])));
});
test('a step of the custody form that was taken late does not vanish either, and the one that is due keeps its own words', async () => {
  /* Pa.R.Civ.P. 1915.3-2: five days after the change of March 3, 2027 is March 8, and fourteen days is March 17. */
  const c = caseOf([charge(85)], {
      profile: { family: true },
      now: '2027-03-10T09:00',
      risks: { custody: { met: 'yes', change: '2027-03-03', set: 'no' }, done: { 'custody-serve': '2027-03-09' } },
    }),
    t = await client(c),
    SERVE = 'Custody case: get the updated form to the other side',
    status = r => M.caseView(c).duties.find(d => d.rule === r).status;
  assert.deepEqual([status('custody-serve'), status('custody-file')], ['late', 'due']);
  assert.ok(t.includes(`${SERVE} This was done after the time had ended. Talk to your lawyer about it.`), t);
  assert.match(
    t,
    /Custody case: file the updated form with the court .*Do this by the end of Wednesday, March 17, 2027\./,
  );
  /* In time, on the last day: nothing about that step. */
  c.risks.done['custody-serve'] = '2027-03-08';
  assert.ok(!(await client(c)).includes(SERVE));
});
