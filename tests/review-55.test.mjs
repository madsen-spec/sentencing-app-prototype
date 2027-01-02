/* Ten faults on the lines for driving under the influence, found by reading version 0.4.1 against the statutes on December 29, 2026. In each of them the app said less than it knew, or said something firmer than what was entered.
   None of these tests decides a question of law. They ask that an open point is named, that a sentence is true of what was worked out, and that the order in which something was entered decides nothing.
   Every figure here was added up by hand from 75 Pa.C.S. §§ 3803, 3804 and the matrix of 204 Pa. Code § 303a.14, never copied from the app. */
import {
  test,
  assert,
  server,
  M,
  done,
  flat,
  strings,
  charge,
  caseOf,
  everywhere,
  nowhere,
  row,
} from './review/kit.mjs';
const { resultsOf } = await server.ssrLoadModule('/src/app/figures.jsx'),
  { countsAsPrior } = await server.ssrLoadModule('/src/engine/dui-priors.mjs'),
  { eventsOf } = await server.ssrLoadModule('/src/engine/events.mjs'),
  { EventAsk } = await server.ssrLoadModule('/src/app/screens/Outcome.jsx');
test.after(done);

/* ---- what the cases are made of ---- */
const A1 = 1927, // § 3802(a)(1), first offense
  B1 = 2014, // § 3802(b), first offense
  C1 = 2031, // § 3802(c), first offense
  A2 = 1930, // § 3802(a)(1), second offense
  B2 = 2017, // § 3802(b), second offense
  C2 = 2034, // § 3802(c), second offense
  D2 = 2110, // § 3802(d)(2), second offense
  C3 = 2038, // § 3802(c), third offense
  LOW = 1997, // § 3802(a)(2), first offense
  REFUSED = 1944, // § 3802(a)(1) with a refusal, first offense
  AFTER = 2727, // § 3802(h)(1) for (c) or (d)
  AFTER_REFUSED = 2728, // § 3802(h)(1) with a refusal, July 20, 2026 and later
  AFTER_REFUSED_OLD = 2726, // the same, December 22, 2025 through July 19, 2026
  DEATH = 1773, // § 3735(a)(1)(i)
  DEATH_PRIOR = 1774; // § 3735(a)(1)(ii)
let made = 0;
const matter = o => ({
    id: 'm' + ++made,
    kind: 'dui',
    what: '',
    state: 'pa',
    offense: '',
    accepted: '',
    completed: '',
    convicted: '',
    sentenced: '',
    lowest: '',
    commercial: '',
    seen: 'yes',
    ...o,
  }),
  earlier = (...list) => ({ dui: 'some', list }),
  NONE = { dui: 'none', list: [] },
  on = (day, history) => ({ prs: '0', dates: { offense: day }, ...(history && { history }) }),
  one = (id, day, history, facts = {}) => caseOf([charge(id, facts)], on(day, history)),
  notes = s => M.notesFor(M.caseView(s).views[0]).map(n => ({ ...n, text: flat(n.text) })),
  noteOf = (s, re) => notes(s).find(n => re.test(n.text)),
  /* The figures of one charge, for a repair that moves none of them. */
  figures = s => {
    const v = M.caseView(s).views[0];
    return [v.row.grade, v.row.ogs, v.range && flat(v.range.words), flat(v.min.text), flat(v.max), flat(v.fine)];
  },
  /* The three places where a lawyer reads the notes of a charge. */
  READ = ['detail', 'short', 'full'],
  shown = (said, re, at) => READ.forEach(k => assert.match(said[k], re, `${at}: ${k}`)),
  /* What a note says to a lawyer never reaches the client’s sheet, nor does a score that nobody adopted. */
  plainOnly = said =>
    assert.doesNotMatch(
      said.client,
      /OGS|omnibus|gravity score|Still missing|leaves open whether|Highest-tier|within two hours/i,
    );
/* Every order of a list. */
const orders = l =>
  l.length < 2 ? [l] : l.flatMap((x, i) => orders([...l.slice(0, i), ...l.slice(i + 1)]).map(r => [x, ...r]));

/* ---- 1. a line for DUI after diversion whose program is not settled ---- */
const NO_DAY =
  /This line is for DUI after diversion\. What you entered leaves open whether a completed program supports it\. Still missing: the day the diversion program was completed\./;
test('DUI after diversion: a completed program without its day keeps the figures and names what is missing, on every page', async () => {
  const s = one(AFTER, '2026-03-04', earlier(matter({ what: 'completed' }))),
    n = noteOf(s, NO_DAY),
    said = await everywhere(s);
  assert.ok(n, 'no note');
  assert.ok(n.key && !n.stop, 'Court view shows a note with a key and without a stop');
  assert.equal(n.cite, '75 Pa.C.S. § 3802(h)(1)');
  shown(said, NO_DAY, 'no day');
  /* § 3804(c)(2): 90 days and $1,500. § 3803(b)(4): M-1, five years, $10,000. OGS 9 at PRS 0: 3 to 6 months. */
  assert.deepEqual(figures(s), [
    'M-1',
    '9',
    '3 to 6 months',
    '90 days, or restrictive probation',
    '5 years',
    '$1,500 to $10,000',
  ]);
  /* The filed description is still open, and the first pages say so. */
  for (const k of ['short', 'full']) {
    assert.match(
      said[k],
      /DUI after diversion is the filed description\. Confirm the prior record before relying on this grade, minimum or fine\./,
    );
    assert.match(said[k], /Still open: [^.]*earlier DUI matters/);
  }
  assert.match(said.client, /Your lawyer still has to check: [^.]*earlier DUI cases/);
  plainOnly(said);
});
test('DUI after diversion: a program completed after the act took effect leaves nothing open', async () => {
  const s = one(AFTER, '2026-03-04', earlier(matter({ what: 'completed', completed: '2025-12-29' }))),
    said = await everywhere(s);
  nowhere(
    said,
    /leaves open whether a completed program|is the filed description|took effect\. Whether such a program/,
    'nothing is missing',
  );
  assert.doesNotMatch(said.short, /Still open: [^.]*earlier DUI matters/);
});
test('DUI after diversion: with two programs the missing points are the same in both orders of entry', () => {
  const day = matter({ what: 'completed' }),
    state = matter({ what: 'completed', completed: '2026-01-05', state: '' }),
    told = l => notes(one(AFTER, '2026-03-04', earlier(...l))).map(n => n.text),
    [a, b] = [told([day, state]), told([state, day])];
  assert.deepEqual(a, b);
  assert.ok(
    a.some(t =>
      /Still missing: the day the diversion program was completed; the state of that diversion program\./.test(t),
    ),
  );
});

/* ---- 2. a program from before the act ---- */
const BEFORE =
  /That program was completed before December 22, 2025, when § 3802\(h\) took effect\. Whether such a program can support the charge is open, and no decision was found\./;
test('DUI after diversion: a program completed before the act is named as an open point on the line itself, as it is on the other DUI lines', async () => {
  const old = earlier(matter({ what: 'completed', accepted: '2020-06-01', completed: '2021-03-05' })),
    s = one(AFTER, '2026-03-04', old),
    said = await everywhere(s);
  shown(said, BEFORE, 'line (h)(1)');
  assert.match(
    noteOf(s, BEFORE).cite,
    /^75 Pa\.C\.S\. § 3802\(h\)\(1\); Act 58 of 2025, § 10; see Commonwealth v\. Shifflett/,
  );
  /* The neighbor had it before: a first offense that could be charged that way. */
  assert.match(
    noteOf(one(C1, '2026-03-04', old), BEFORE).text,
    /So this DUI can also be charged under § 3802\(h\)\(1\)/,
  );
  plainOnly(said);
});
test('DUI after diversion: next to a program from after the act, an older one is no open point, whichever was entered first', () => {
  const old = matter({ what: 'completed', completed: '2021-03-05' }),
    late = matter({ what: 'completed', completed: '2025-12-29' });
  for (const id of [AFTER, C1])
    for (const l of [
      [old, late],
      [late, old],
    ])
      assert.equal(
        noteOf(one(id, '2026-03-04', earlier(...l)), /before December 22, 2025, when/),
        undefined,
        String(id),
      );
});

/* ---- 3. homicide by vehicle after an earlier DUI ---- */
test('homicide by vehicle with a prior DUI: an ARD alone leaves the line open, and the app no longer says that no matter counts', async () => {
  const s = one(DEATH_PRIOR, '2026-08-04', earlier(matter({ what: 'accepted', accepted: '2020-06-01' }))),
    said = await everywhere(s),
    OPEN =
      /This line is for a person with an earlier DUI matter\. What you entered leaves open whether one counts\. Still missing: whether an ARD still counts for this offense after Commonwealth v\. Shifflett\./;
  shown(said, OPEN, 'ARD');
  nowhere(said, /no earlier matter that counts/, 'whether the ARD counts is open');
  /* § 3735(a)(3) asks for two matters, and only one was entered. */
  assert.match(said.full, /You entered only one earlier matter that may count\. Seven years need two/);
  /* § 3735(a)(3): five years. § 1103(1): twenty. No figure moves. */
  assert.deepEqual(figures(s).slice(3, 5), ['5 years', '20 years']);
  assert.match(said.short, /Still open: [^.]*earlier DUI matters/);
  assert.match(said.client, /Your lawyer still has to check: [^.]*earlier DUI cases/);
  plainOnly(said);
});
test('homicide by vehicle with a prior DUI: a conviction settles it, and no matter at all still stops the line', () => {
  const dui = earlier(matter({ what: 'dui', offense: '2018-01-02', convicted: '2018-05-01', sentenced: '2018-06-20' }));
  assert.equal(noteOf(one(DEATH_PRIOR, '2026-08-04', dui), /leaves open whether one counts/), undefined);
  const none = notes(one(DEATH_PRIOR, '2026-08-04', NONE)).find(n => n.stop);
  assert.ok(none, 'without an earlier matter the line does not fit');
  assert.doesNotMatch(none.text, /leaves open/);
});

/* ---- 4. the condition for the refusal penalties ---- */
/* The app asks now which test was refused and whether the refusal is admitted or found, so the note no longer says that the figures assume it. Without the answers it says what is missing. */
const CAUTION = clause =>
  `The minimum and the fine of § 3804(c)(${clause}) cover a refused breath test, and a refused blood test under a valid search warrant, once the refusal is admitted or found. Missing: which test was refused, and whether the refusal is admitted or found. Without them the penalty of § 3804(a) is used, and it stands beside these figures.`;
test('refused testing: the caution on § 3804(c) stands with every refusal line, and says what is missing', async () => {
  for (const [id, day, h, clause] of [
    [REFUSED, '2026-08-12', NONE, 1],
    [1947, '2026-08-12', undefined, 2],
    [AFTER_REFUSED, '2026-08-12', undefined, 2],
    [AFTER_REFUSED_OLD, '2026-03-04', undefined, 2],
  ]) {
    const s = one(id, day, h),
      n = notes(s).filter(n => n.text === CAUTION(clause));
    assert.equal(n.length, 1, `line ${id}`);
    assert.ok(n[0].key && !n[0].stop, `line ${id}: Court view`);
    assert.match(n[0].cite, /^75 Pa\.C\.S\. §§ 3803, 3804; Commonwealth v\. Monarch, 200 A\.3d 51 \(Pa\. 2019\)/);
  }
  const said = await everywhere(one(REFUSED, '2026-08-12', NONE));
  for (const k of READ) assert.ok(said[k].includes(CAUTION(1)), k);
  plainOnly(said);
});
test('refused testing: a DUI line without a refusal has no such caution', () => {
  for (const id of [A1, C1, C2, AFTER])
    assert.ok(!notes(one(id, '2026-08-12', NONE)).some(n => /refused breath test/.test(n.text)), String(id));
});

/* ---- 5. a day of sentence that nobody entered ---- */
const DUI = matter({ what: 'dui', convicted: '2016-03-03' }); // ten years and a day before the offense
test('ten years: a blank day of sentence leaves the question open that a known one leaves open', async () => {
  const s = one(C2, '2026-03-04', earlier(DUI)),
    known = one(C2, '2026-03-04', earlier({ ...DUI, sentenced: '2016-05-02' })),
    said = await everywhere(s);
  assert.ok(!M.caseView(s).views[0].row.none, 'the line was withheld');
  /* § 3804(c)(2), § 3803(b)(4) and OGS 9 at PRS 0, as above. */
  const FIGURES = ['M-1', '9', '3 to 6 months', '90 days, or restrictive probation', '5 years', '$1,500 to $10,000'];
  assert.deepEqual(figures(s), FIGURES);
  assert.deepEqual(figures(known), FIGURES);
  shown(
    said,
    /What you entered leaves open whether this is a second offense\. Still missing: the day of sentence for the earlier conviction\./,
    'blank',
  );
  nowhere(said, /came more than 10 years before this offense/, 'nobody knows that');
  assert.match(
    noteOf(known, /leaves open whether this is a second offense/).text,
    /whether the day of conviction or the day of sentence counts/,
  );
  /* On the line for a first offense the same blank is open too. */
  assert.ok(
    noteOf(
      one(C1, '2026-03-04', earlier(DUI)),
      /leaves open whether this is a first offense\. Still missing: the day of sentence/,
    ),
  );
  plainOnly(said);
});
test('ten years: a conviction and a sentence that both came earlier still close the question', () => {
  const s = one(C2, '2026-03-04', earlier({ ...DUI, sentenced: '2016-03-03' }));
  assert.ok(M.caseView(s).views[0].row.none, 'more than ten years by either day');
});
test('ten years: a blank is never firmer than every day that could stand there', () => {
  /* The sentence comes on the day of the conviction or after it, and before this offense in these cases. */
  for (const convicted of ['2014-01-07', '2016-03-03', '2016-06-01', '2020-02-04']) {
    const read = sentenced => countsAsPrior({ ...DUI, convicted, sentenced }, '2026-03-04', '2026-09-01').answer,
      could = [convicted, '2016-05-02', '2019-07-09', '2025-10-14'].filter(d => d >= convicted).map(read),
      blank = read('');
    if (blank !== 'open')
      assert.ok(
        could.every(a => a === blank),
        `${convicted}: ${blank}, but ${could}`,
      );
  }
});

/* ---- 6. several drives sentenced on one day ---- */
/* First offenses for (a)(1), (b) and (c), each from a drive of its own.
             first                        second                      third
   (a)(1)    6 months of probation, 6 mo  5 days, 6 months           10 days, 2 years
   (b)       48 hours, 6 months           30 days, 6 months          90 days, 5 years
   (c)       72 hours, 6 months           90 days, 5 years           1 year, 7 years
   § 3804(a), (b), (c) for the minimum, § 3803(a), (b) for the grade. A third offense runs after the others, § 3804(c.2), so it is added in both columns. */
const L = { [A1]: 'a', [B1]: 'b', [C1]: 'c', [A2]: 'a', [C2]: 'c', [D2]: 'd' },
  FIRST = {
    'c, b, a': ['40 days', '40 days and 72 hours', '2 years and 6 months', '2 years and 12 months'],
    'a, c, b': [
      '180 days, and 6 months of probation',
      '180 days, and 6 months of probation',
      '10 years',
      '10 years and 6 months',
    ],
    'a, b, c': [
      '1 year plus 30 days, and 6 months of probation',
      '1 year plus 30 days, and 6 months of probation',
      '7 years and 6 months',
      '7 years and 12 months',
    ],
  },
  day = '2026-08-12',
  sameDay = s => M.caseView(s).totals.scenarios.filter(x => x.family === 'sameday'),
  events = s => M.caseView(s).totals.scenarios.filter(x => x.family === 'event'),
  parts = x => ['minimum', 'maximum'].flatMap(k => [flat(x[k].together || x[k].both), flat(x[k].apart || x[k].both)]),
  /* “charge 3 first, then charge 2” → “c, b”, by the lines of this case */
  turns = (t, l) => [...flat(t).matchAll(/charge (\d)/g)].map(m => L[l[m[1] - 1][0]]).join(', ');
test('three drives on one day: the lowest and the highest of all orders are shown, each with its own order, however they were entered', () => {
  for (const l of orders([
    [A1, { event: 'A' }],
    [B1, { event: 'B' }],
    [C1, { event: 'C' }],
  ])) {
    const got = sameDay(
      caseOf(
        l.map(x => charge(...x)),
        on(day, NONE),
      ),
    );
    assert.deepEqual(Object.fromEntries(got.map(x => [turns(x.named, l), parts(x)])), FIRST);
    for (const x of got) {
      assert.match(
        flat(x.named),
        /^With charge \d first, then charge \d, then charge \d, each as an earlier offense for the next$/,
      );
      /* The condition names the same order. */
      assert.equal(turns(flat(x.if).replace(/^charges [\d, and]+ are/, ''), l), turns(x.named, l));
      /* The sentence used to leave the guideline range out, because the orders were picked without it. Now they are picked by it too. */
      assert.match(
        flat(x.base),
        /Of all orders, the ones with the lowest and the highest maximum, mandatory jail term and guideline range are shown\. Another order can give other figures\./,
      );
    }
  }
});
test('three drives on one day: no page says “in the order listed”, and the reports print each order with its figures', async () => {
  const said = await everywhere(
    caseOf([charge(C1, { event: 'A' }), charge(B1, { event: 'B' }), charge(A1, { event: 'C' })], on(day, NONE)),
  );
  nowhere(said, /in the order listed/, 'the order has to be named');
  for (const k of ['short', 'full', 'plea', 'totals'])
    assert.match(said[k], /[Cc]harge 1 first, then charge 2, then charge 3/, k);
  assert.match(said.full, /Another order can give other figures/);
  assert.match(said.client, /charge 1 first, then charge 2, then charge 3/);
  plainOnly(said);
});
test('three drives on one day with a letter on one of them: the figures belong to the order that the words name', () => {
  /* Second offenses, so the second drive of the day is a third offense and the third drive a fourth.
     (a)(1): 5 days and 6 months, then 10 days and 2 years, then 10 days and 7 years, § 3803(a)(1), (2), (3).
     (c) and (d)(2): 90 days and 5 years, then 1 year and 7 years, then 1 year and 10 years, § 3803(b)(4), (4.1).
     Everything after the first runs after the others, § 3804(c.2). The two alike lines weigh the same. */
  const BY = {
    'c, d, a': ['1 year plus 100 days', '19 years'],
    'c, a, d': ['1 year plus 100 days', '17 years'],
    'a, c, d': ['2 years and 5 days', '17 years and 6 months'],
  };
  for (const l of orders([[A2], [C2, { event: 'A' }], [D2]])) {
    const got = sameDay(
      caseOf(
        l.map(x => charge(...x)),
        on(day),
      ),
    );
    assert.deepEqual(Object.fromEntries(got.map(x => [turns(flat(x.named), l), [parts(x)[1], parts(x)[3]]])), BY);
    for (const x of got)
      assert.match(flat(x.if), /came from separate drives, are sentenced on one day, charge \d first, then/);
  }
});
test('two drives on one day keep both orders', () => {
  const two = sameDay(caseOf([charge(A1, { event: 'A' }), charge(C1, { event: 'B' })], on(day, NONE)));
  assert.deepEqual(
    two.map(x => [flat(x.named), ...parts(x).slice(0, 1), parts(x)[2]]),
    [
      ['With charge 1 as an earlier offense for charge 2', '90 days, and 6 months of probation', '5 years'],
      ['With charge 2 as an earlier offense for charge 1', '5 days', '6 months'],
    ],
  );
  for (const x of two) assert.equal(flat(x.base), 'Counts none of charges 1 and 2 as an earlier offense for another.');
});
test('three alike lines come to the same in every order, so no order is named', () => {
  /* 72 hours, 90 days and 1 year; 6 months, 5 years and 7 years. */
  const three = sameDay(
    caseOf(
      ['A', 'B', 'C'].map(event => charge(C1, { event })),
      on(day, NONE),
    ),
  );
  assert.equal(three.length, 1);
  assert.equal(flat(three[0].named), 'With each of charges 1, 2 and 3 as an earlier offense for the next');
  assert.doesNotMatch(flat(three[0].if + three[0].base), /order/);
  assert.deepEqual(parts(three[0]), [
    '1 year plus 90 days',
    '1 year plus 90 days and 72 hours',
    '12 years',
    '12 years and 6 months',
  ]);
});
test('five drives on one day: two orders are shown, and the page says that these are not all', () => {
  const s = caseOf(
      [A1, B1, C1, 2107, LOW].map((id, i) => charge(id, { event: 'ABCDE'[i] })),
      on(day, NONE),
    ),
    got = sameDay(s);
  assert.equal(got.length, 2);
  for (const x of got) assert.match(flat(x.base), /Not every order is shown\. Another order can give other figures\./);
});
test('a count without a letter is shown with each drive it could have come from, whichever drive was entered first', () => {
  /* (a)(1) from one drive, (c) from another, (d)(2) from one of the two.
     With (a)(1): one sentence on (d)(2) and one on (c), 90 days and 5 years each. With (c): one on that pair, and 5 days and 6 months for (a)(1). */
  const BY = {
    'a+d': ['90 days', '180 days', '5 years', '10 years'],
    'c+d': ['90 days', '95 days', '5 years', '5 years and 6 months'],
  };
  for (const l of orders([[A2, { event: 'A' }], [C2, { event: 'B' }], [D2]])) {
    const s = caseOf(
        l.map(x => charge(...x)),
        on(day),
      ),
      got = events(s);
    assert.deepEqual(
      Object.fromEntries(
        got.map(x => [
          x.ids
            .map(id => L[l[id - 1][0]])
            .sort()
            .join('+'),
          parts(x),
        ]),
      ),
      BY,
      JSON.stringify(l),
    );
    for (const x of got) assert.match(flat(x.named), /^With one sentence for charges \d and \d$/);
    /* The first figures count all three: 90 + 90 + 5 days. */
    assert.equal(flat(row(M.caseView(s), 'minimum').apart), '185 days');
    const v = M.caseView(s),
      loose = v.views.find(x => x.row.entry.id === D2),
      others = v.views.filter(x => x !== loose).map(x => x.id);
    assert.equal(v.views.filter(x => x.twin).length, 1);
    assert.match(
      flat(loose.twin.text),
      new RegExp(
        `^Which drive charge ${loose.id} came from was not entered, .*with charge ${others[0]} or with charge ${others[1]}\\.`,
      ),
    );
    assert.deepEqual(
      v.events.map(a => [a.ids, a.which]),
      [[[loose.id], true]],
    );
    /* For what one drive brings only once, it goes with the graver of the two, and not with the first. */
    const at = eventsOf(v.items);
    assert.equal(at.get(loose.id), 'dui B');
  }
});
test('a count without a letter: the reports show both pairs, and the client reads plain words', async () => {
  const said = await everywhere(caseOf([charge(A2, { event: 'A' }), charge(C2, { event: 'B' }), charge(D2)], on(day)));
  for (const k of ['short', 'full', 'plea', 'totals'])
    for (const pair of [/charges 1 and 3/, /charges 2 and 3/]) assert.match(said[k], pair, k);
  assert.match(
    said.client,
    /Charge 3 is counted separately here\. If it came from the same drive as another charge, a judge may be able to give only one sentence for those charges\. Tell your lawyer which drive it was\./,
  );
  plainOnly(said);
});
test('a count without a letter that fits two drives: the Case screen asks which one, and offers no “one drive or separate drives” for it', () => {
  const v = M.caseView(caseOf([charge(A2, { event: 'A' }), charge(C2, { event: 'B' }), charge(D2)], on(day))),
    asked = strings(EventAsk({ asks: v.events, onEach() {} })).map(flat);
  assert.ok(
    asked.includes('Which drive did charge 3 come from? Until you say, the totals count a sentence of its own for it.'),
  );
  assert.ok(!asked.some(t => /^Did |^Separate/.test(t)));
});
test('a count without a letter beside one drive only is asked about as before', () => {
  const v = M.caseView(caseOf([charge(A2, { event: 'A' }), charge(C2)], on(day)));
  assert.deepEqual(
    v.events.map(a => [a.ids, a.which]),
    [[[1, 2], undefined]],
  );
  assert.ok(
    v.views.some(x => x.twin && /^Whether charges 1 and 2 came from one drive was not entered/.test(flat(x.twin.text))),
  );
});

/* ---- 7. points that the raised score leaves out ---- */
const H1 = earlier(
    matter({
      what: 'h1',
      offense: '2026-01-10',
      completed: '2023-05-01',
      convicted: '2026-03-01',
      sentenced: '2026-03-20',
    }),
  ),
  OUT = /Neither score includes the points entered for the charge\./;
test('an entered deadly weapon: the page says that neither of the two raised ranges counts it, and no figure moves', async () => {
  const s = one(C2, day, H1, { dw: 'used' }),
    v = M.caseView(s).views[0],
    pair = v.ranges.find(r => r.id === 'dui-h1'),
    said = await everywhere(s);
  /* OGS 9 and three points for a weapon used, § 303a.3(b)(1): 12 at PRS 0, 9 to less than 12 months. OGS 13 and 14 at PRS 0: 12 to 18, 16 to 22. */
  assert.equal(flat(v.range.words), '9 to less than 12 months');
  assert.equal(flat(pair.range.words), '12 to 18 months with OGS 13, or 16 to 22 months with OGS 14');
  for (const k of ['detail', 'totals', 'plea', 'short', 'full']) assert.match(said[k], OUT, k);
  assert.match(resultsOf(v).find(r => r.id === 'dui-h1').note, OUT, 'the block under the figures of the case');
  plainOnly(said);
  /* The third offense, where the raised range reads lower than the ordinary one: OGS 14 and three points make 17. */
  const third = one(
    C3,
    day,
    earlier(
      ...H1.list,
      matter({ what: 'dui', offense: '2018-01-10', convicted: '2018-05-01', sentenced: '2018-06-20' }),
    ),
    { dw: 'used' },
  );
  assert.ok(noteOf(third, OUT));
});
test('an entered deadly weapon: where the raised range is one number, the client is told in plain words that it leaves the weapon out', async () => {
  const s = one(A2, day, H1, { dw: 'used' }),
    said = await everywhere(s);
  shown(said, /That score does not include the points entered for the charge\./, 'one score');
  assert.match(said.client, /That range leaves out other facts entered here, such as a weapon\. They could raise it\./);
  assert.match(said.client, /the guideline range shown for that leaves out other facts entered here/);
  plainOnly(said);
});
test('without points nothing is said about points', async () => {
  for (const id of [A2, C2]) {
    const s = one(id, day, H1);
    nowhere(await everywhere(s), /points entered for the charge|leaves out other facts/, 'nothing was entered');
    assert.doesNotMatch(strings(resultsOf(M.caseView(s).views[0])).join(' '), /points entered/);
  }
  assert.equal(
    flat(M.caseView(one(C2, day, H1)).views[0].ranges.find(r => r.id === 'dui-h1').range.words),
    '12 to 18 months with OGS 13, or 16 to 22 months with OGS 14',
  );
});

/* ---- 8. DUI after diversion that may also be a third offense ---- */
test('DUI after diversion: a second ordinary conviction that lacks its day of sentence leaves a third offense open, and the line says so', async () => {
  const program = matter({ what: 'completed', completed: '2026-01-05' }),
    full = matter({ what: 'dui', offense: '2018-01-10', convicted: '2018-05-01', sentenced: '2018-09-10' }),
    blank = matter({ what: 'dui', offense: '2021-08-10', convicted: '2022-07-06' }),
    OPEN =
      /What you entered leaves open whether this is also a third or later offense\. This line is for a first offense after diversion\. Still missing: the day of sentence for the earlier conviction\./;
  for (const l of [
    [program, full, blank],
    [blank, full, program],
  ]) {
    const s = one(AFTER, day, earlier(...l)),
      n = noteOf(s, OPEN);
    assert.ok(n && n.key && !n.stop);
    assert.equal(figures(s)[2], '3 to 6 months');
  }
  const said = await everywhere(one(AFTER, day, earlier(program, full, blank)));
  shown(said, OPEN, 'third offense');
  plainOnly(said);
  /* One ordinary conviction cannot make it a third offense, § 3806(a). */
  assert.equal(noteOf(one(AFTER, day, earlier(program, blank)), /third or later offense/), undefined);
  /* Two that count for sure still stop the line. */
  const both = notes(one(AFTER, day, earlier(program, full, { ...blank, sentenced: '2022-09-01' })));
  assert.ok(both.some(n => n.stop && /at least two prior offenses|two prior offenses/.test(n.text)));
});

/* ---- 9. an alcohol level that the line does not speak of ---- */
/* Changed by hand on December 29, 2026: the first form of this note left the figures standing. The accepted decision A03 says to withhold them while the record contradicts the line, so the count is now held back until the lawyer answers that the record supports the line. The two hours and § 3802(g) are now named for each of the three levels: § 3802(a)(2), (b) and (c) use the same words. */
test('an alcohol level outside the range of the line: no figure until the lawyer answers that the record supports the line', async () => {
  const OUTSIDE =
    /^This line is for an alcohol level of at least (\.\d+(?: but less than \.\d+)?) within two hours after driving\. You entered a level outside that/;
  for (const [id, bac, limits, cite] of [
    [C1, '.12', '.16', '(c), (g)'],
    [C1, '0.159', '.16', '(c), (g)'],
    [B2, '.21', '.10 but less than .16', '(b), (g)'],
    [B1, '.16', '.10 but less than .16', '(b), (g)'],
    [B1, '.05', '.10 but less than .16', '(b), (g)'],
    [LOW, '.10', '.08 but less than .10', '(a)(2), (g)'],
  ])
    for (const bacAt of ['driving', 'later', '']) {
      const s = one(id, day, undefined, { bac, bacAt }),
        { none } = M.caseView(s).views[0].row;
      assert.ok(none && none.held && none.level && !none.history, `${id} at ${bac}`);
      assert.equal(OUTSIDE.exec(none.why)[1], limits);
      assert.equal(none.cite, '75 Pa.C.S. § 3802' + cite);
      assert.match(
        none.why,
        bacAt === 'driving'
          ? /for the time of the offense\.$/
          : bacAt
          ? /from a later sample\.$/
          : /did not say when it was measured\.$/,
      );
      /* It takes no side: it does not say that the line is wrong. */
      assert.doesNotMatch(none.text, /does not fit|cannot|must|wrong/);
      assert.match(none.text, /The charge as filed was not changed\./);
      /* The answer brings back exactly the figures of the filed line. */
      const yes = one(id, day, undefined, { bac, bacAt, bacLine: 'yes' });
      assert.ok(!M.caseView(yes).views[0].row.none);
      assert.deepEqual(figures(yes), figures(one(id, day)));
      assert.match(
        noteOf(yes, OUTSIDE).text,
        /You answered that the record supports the line, so its figures are shown\.$/,
      );
    }
  const said = await everywhere(one(C1, day, NONE, { bac: '.12', bacAt: 'driving' }));
  shown(
    said,
    /This line is for an alcohol level of at least \.16 within two hours after driving\. You entered a level outside that for the time of the offense\./,
    '.12',
  );
  plainOnly(said);
});
test('an alcohol level inside the range, no level, or a line without one: no such note', () => {
  for (const [id, bac] of [
    [C1, '.16'],
    [C1, '.24'],
    [B1, '.10'],
    [B1, '.159'],
    [LOW, '.08'],
    [C1, ''],
    [A1, '.12'],
    [D2, '.12'],
  ])
    assert.equal(
      noteOf(one(id, day, undefined, { bac, bacAt: 'driving' }), /alcohol level of at least/),
      undefined,
      `${id} at ${bac || 'no level'}`,
    );
});

/* ---- 10. which act a listing rests on ---- */
test('the interim listing for a refusal: before its first day the act that brought it is cited, and after its last day the act that ended it', async () => {
  /* Act 58 of 2025 brought § 3802(h) on December 22, 2025. Act 36 of 2026 changed the grade of this line on July 20, 2026. */
  const early = M.caseView(one(AFTER_REFUSED_OLD, '2025-12-21')).views[0].row.none,
    late = M.caseView(one(AFTER_REFUSED_OLD, '2026-07-20')).views[0].row.none;
  assert.match(early.cite, /^Act 58 of 2025, § 10/);
  assert.doesNotMatch(early.cite, /Act 36/);
  assert.match(early.url, /2025\/0\/0058/);
  assert.equal(late.cite, 'Act 36 of 2026');
  assert.match(late.url, /2026\/0\/0036/);
  /* In force on both ends of its span. */
  for (const d of ['2025-12-22', '2026-07-19']) assert.ok(!M.caseView(one(AFTER_REFUSED_OLD, d)).views[0].row.none, d);
  const said = await everywhere(one(AFTER_REFUSED_OLD, '2025-12-21'));
  for (const k of ['short', 'full']) {
    assert.match(said[k], /for offenses from December 22, 2025 on\./, k);
    assert.doesNotMatch(said[k], /Act 36 of 2026\. ?(?:This app|No)/, k);
  }
});
