/* Repeat-offender counts and two DUI counts of one drive.
   One earlier strike brings 10 years on every listed count, 42 Pa.C.S. § 9714(a)(1). Two or more bring one 25-year term for each criminal episode, § 9714(a)(2), and what the other counts of that episode then need is open: their minimum reads “open”, and the total one after another is a figure “or more”. A count with a minimum of its own keeps it, and only what § 9714 adds there is open.
   Where it is disputed whether an earlier conviction came from a separate criminal transaction, and the number of strikes turns on it, the result is held: no figure under § 9714 or § 9718.2 stands anywhere, and the lawyer reads both outcomes in words.
   Every figure was added up by hand. § 9714(a)(1): 10 years, (a)(2): 25 years, (a.1): a maximum of twice the minimum. § 9718.2(a)(1): 25 years, (a)(2): life. § 9718(a)(1): 10 years for § 3123(a)(7). A first-degree felony has 20 years, a third-degree one 7, 18 Pa.C.S. § 1103. All facts are made up. */
import { test, assert, M, R, server, done, flat, charge, caseOf, everywhere, nowhere, row } from './review/kit.mjs';
import { reader } from '../tools/words.mjs';
const { blankHistory, entered, priors } = await server.ssrLoadModule('/src/engine/history.mjs'),
  { tell } = await server.ssrLoadModule('/src/app/plain.js'),
  { mergeCase } = await server.ssrLoadModule('/src/app/merge.js'),
  Saved = await server.ssrLoadModule('/src/app/saved.js');
test.after(done);
const app = await reader(server);

const crime = (id, convicted, event, more = {}) => ({
    id,
    kind: 'violent',
    how: 'conviction',
    listed: 'yes',
    offense: +convicted.slice(0, 4) - 1 + '-06-01',
    convicted,
    sentenced: convicted.replace(/-01$/, '-28'),
    confined: 'yes',
    released: +convicted.slice(0, 4) + 2 + '-06-01',
    event,
    ...more,
  }),
  FIRST = crime('p1', '2008-04-01', 'A'),
  SECOND = crime('p2', '2016-04-01', 'B', { strike: 'yes' }),
  TWO = [FIRST, SECOND],
  /* The same two with a dispute about the second one. */
  DISPUTED = [FIRST, { ...SECOND, disputed: 'yes' }],
  /* The same two as listed sexual offenses, § 9718.2. */
  sexual = l => l.map(x => ({ ...x, id: x.id + 's', kind: 'sexual' })),
  history = (list, more = {}) => {
    const h = blankHistory(),
      has = k => (list.some(x => x.kind === k) ? 'some' : 'none');
    return {
      ...h,
      violent: has('violent'),
      sexual: has('sexual'),
      dui: 'none',
      older: 'none',
      list,
      notice: { violent: 'yes', sexual: 'yes' },
      ...more,
    };
  },
  ruling = (kind, words, on) => ({
    ruling: { violent: '', sexual: '', [kind]: words },
    covers: { [kind]: on.map(n => 'c' + n) },
  });
const GROWN = { victimAge: '30', defendantAge: '30' },
  /* Every general question is answered, so that nothing else is open. */
  CLOSED = { dw: 'no', gang: 'no', dv: 'no', gainStatus: 'none' },
  counts = {
    robbery: e => charge(412, { ...CLOSED, event: e }), // § 3701(a)(1)(i), F-1: 20 years, no minimum of its own
    threat: e => charge(414, { ...CLOSED, event: e }), // § 3701(a)(1)(ii), F-1: the same
    assault: e => charge(98, { ...CLOSED, ...GROWN, event: e }), // § 2702(a)(1), F-1: the same
    /* The answer to “attempt, solicitation or conspiracy” is a fact of the count. It was once put into spec.adj here, which nothing reads, so the count was a second completed robbery. */
    plan: e => charge(412, { ...CLOSED, event: e, inchoate: true }), // a conspiracy to commit that robbery, F-1: 20 years
    child: e => charge(262, { ...CLOSED, event: e }), // § 3123(a)(7), F-1: 20 years, 10 years under § 9718(a)(1)
    rape: e => charge(244, { ...CLOSED, ...GROWN, event: e }), // § 3121(a)(1), F-1: in § 9714(g) and in § 9799.14
    theft: () => charge(595, CLOSED), // § 3929(a)(1), F-3: 7 years, no crime of violence
    dui: () => charge(2034), // § 3802(c), second offense: 90 days, 5 years
  },
  state = (names, list, more = {}, o = {}) =>
    caseOf(
      names.map(n => {
        const [k, e = ''] = n.split(' ');
        return counts[k](e);
      }),
      {
        prs: '3',
        prsBasis: 'record',
        dates: { offense: '2026-08-10', hearing: '', sentencing: '2026-09-30' },
        history: Array.isArray(list) ? history(list, more) : list,
        ...o,
      },
    ),
  view = (...x) => M.caseView(state(...x)),
  scenario = (v, id) => v.totals.scenarios.find(s => s.id === id),
  ends = r => [r.together, r.apart].map(flat),
  /* The other results of one total, by the start of their names. */
  line = (v, key, re) => M.linesOf(row(v, key)).find(a => re.test(flat(a.name))),
  read = async s => {
    const { surfaces } = app,
      all = await surfaces(s);
    return Object.fromEntries(Object.entries(all).map(([k, x]) => [k, flat(x.seen.join(' '))]));
  };
const LEFT = 'The minimum on the other crimes of violence is open.',
  ADDS = 'What § 9714 adds to the minimum on the other crimes of violence is open.',
  ONE_COUNT = 'Only one charge of an episode can carry the 25-year term. On the others the minimum is open.',
  RANGED = 'This counts the ordinary ranges of the other crimes of violence. Their minimum is open.';

/* ---- one earlier strike ---- */
test('one earlier strike: 10 years on every listed count, also on a conspiracy and the crime it aimed at', () => {
  const v = view(['robbery A', 'plan A', 'threat A', 'theft'], [FIRST]),
    one = scenario(v, 'violent-one');
  /* 10 years on each of three counts: 10 at the same time, 30 one after another. The theft has none. A maximum of 20 for each, and 7 for the theft. */
  assert.deepEqual(one.ids, [1, 2, 3]);
  /* The second count is the conspiracy: one point under the completed first-degree felony, 204 Pa. Code § 303a.3(a)(3)(i)(A). Robbery has 20, so 19, and at score 3 that row is 78 to 90 months. Row 20 has 84 to 96. */
  assert.deepEqual(
    v.views.slice(0, 2).map(x => [x.row.ogs, !!x.row.adjustments.inchoate]),
    [
      ['20', false],
      ['19', true],
    ],
  );
  assert.match(flat(v.views[1].range.words), /^78 to 90 months/);
  assert.deepEqual(ends(one.minimum), ['10 years', '30 years']);
  assert.deepEqual(ends(one.maximum), ['20 years', '67 years']);
  /* Every one of them has its minimum, so nothing is open and no figure is “or more”. */
  assert.ok(!one.minimum.once && !one.minimum.left);
  for (const x of v.views.slice(0, 3)) {
    assert.deepEqual(
      M.altsOf(x.solo, 'minimum').map(a => flat(M.altText(a))),
      ['10 years'],
    );
    assert.ok(!x.min.notes.some(n => /minimum is open|adds on the others/.test(n.text)));
  }
});

/* ---- two earlier strikes ---- */
test('two earlier strikes, three counts of one episode: one 25-year term, and the minimum on the others is open', () => {
  const v = view(['robbery A', 'assault A', 'threat A'], TWO),
    two = scenario(v, 'violent-two');
  /* One term of 25 to 50 years. One after another the two others add none that is known, and 20 years each to the maximum: 50 + 20 + 20. */
  assert.deepEqual(ends(two.minimum), ['25 years', '25 years or more']);
  assert.deepEqual(ends(two.maximum), ['50 years or more', '90 years or more']);
  assert.equal(two.minimum.once, `One criminal episode brings only one such term, so it is counted once. ${LEFT}`);
  assert.equal(two.minimum.left, 'open');
  /* The range beside it adds the ordinary ranges of the others, and says that it does. */
  assert.equal(two.range.ranged, RANGED);
  assert.doesNotMatch(two.range.once, /is open/);
  /* The ordinary figures stay as they were: 20 at the same time, 60 one after another. */
  assert.deepEqual(ends(line(v, 'maximum', /^Ordinary maximum/)), ['20 years', '60 years']);
  /* Each count says it beside the 25-year term, on the case and on its own page. */
  const s = state(['robbery A', 'assault A', 'threat A'], TWO);
  for (const x of v.views) {
    const own = M.charge(s.charges[x.id - 1], s.prs, x.id, x.about),
      page = M.onItsPage(own, s);
    for (const y of [x, page]) {
      assert.ok(y.min.notes.some(n => n.text.endsWith(ONE_COUNT)));
      assert.ok(M.minimums(y).some(k => (k.caution || '').endsWith(ONE_COUNT)));
    }
  }
  assert.ok(v.conditions.some(k => (k.caution || '').endsWith(ONE_COUNT)));
  /* A charge that is read by itself shares its episode with nobody. */
  assert.ok(!M.charge(s.charges[0], s.prs).min.notes.some(n => /can carry the 25-year term/.test(n.text)));
  assert.ok(!view(['robbery A', 'theft'], TWO).views[0].min.notes.some(n => /can carry the 25-year/.test(n.text)));
});
test('another jail term beside it keeps the words with the years', () => {
  /* The DUI has 90 days of its own, § 3804(c)(2). One after another: 25 years, which is open at the top, and 90 days. */
  const two = scenario(view(['robbery A', 'assault A', 'dui'], TWO, { dui: '' }), 'violent-two');
  assert.deepEqual(ends(two.minimum), ['25 years', '25 years or more, plus 90 days']);
});
test('a count with a minimum of its own is never called open', () => {
  /* The count under § 3123(a)(7) has 10 years in any case. With the term on the assault: 25 + 10. With the term on that count itself: 25 + 0, because it takes the place of the 10. */
  const s = state(['assault A', 'child A'], TWO),
    v = M.caseView(s),
    two = scenario(v, 'violent-two');
  assert.deepEqual(ends(two.minimum), ['25 years', '25 or 35 years or more']);
  assert.deepEqual(ends(two.maximum), ['50 years or more', '70 years or more']);
  assert.ok(two.minimum.once.endsWith(ADDS));
  assert.equal(
    two.range.ranged,
    'This counts the ordinary ranges of the other crimes of violence. What § 9714 adds to their minimum is open.',
  );
  assert.deepEqual([v.views[1].min.text, v.views[1].min.tone], ['10 years', 'yes']);
  const words = JSON.stringify([
    v.totals.scenarios,
    v.notes,
    v.conditions,
    v.views.map(x => [x.min, M.minimums(x), M.conditionsOf(x)]),
  ]);
  assert.doesNotMatch(
    words,
    /(?<!adds to )the minimum (?:on|of) the others?(?: [a-z ]+)? is open|On the others the minimum is open/i,
  );
  assert.match(words, /What § 9714 adds on the others is open\./);
  assert.match(words, /and what § 9714 adds to the minimum on the others is open\./);
});
test('two episodes with one count each have a term each, and nothing is open', () => {
  /* 25 + 25 and 50 + 50. */
  const v = view(['robbery A', 'assault B'], TWO),
    two = scenario(v, 'violent-two');
  assert.deepEqual(ends(two.minimum), ['25 years', '50 years']);
  assert.deepEqual(ends(two.maximum), ['50 years or more', '100 years or more']);
  assert.ok(!two.minimum.once && !two.minimum.left);
  assert.ok(!v.views.some(x => x.min.notes.some(n => /can carry the 25-year term/.test(n.text))));
  /* A third count in one of the two episodes: two terms, and its own minimum is open. */
  const three = scenario(view(['robbery A', 'assault B', 'threat A'], TWO), 'violent-two');
  assert.deepEqual(ends(three.minimum), ['25 years', '50 years or more']);
  assert.match(
    three.minimum.once,
    /^One criminal episode brings only one such term, so it is counted once for each episode\./,
  );
});
test('without letters the counts read as one episode, and what separate episodes would bring stands beside it', () => {
  /* Three episodes would be 25 + 25 + 25. That figure is complete, so it is no “or more”. */
  const two = scenario(view(['robbery', 'assault', 'threat'], TWO), 'violent-two');
  assert.deepEqual(ends(two.minimum), ['25 years', '25 years or more']);
  assert.equal(
    two.minimum.once,
    `One criminal episode brings only one such term, so it is counted once. ${LEFT} If the charges came from separate episodes, each can carry its own: 75 years consecutive.`,
  );
});
test('counts that each have as much by themselves leave nothing open', () => {
  /* Both are listed sexual offenses, so one earlier one brings 25 to 50 years on each, § 9718.2(a)(1), (b). The term of § 9714(a)(2) is not added to them, 42 Pa.C.S. § 9716. */
  const v = view(['rape A', 'child A'], [...TWO, ...sexual([FIRST])]),
    all = scenario(v, 'together');
  assert.deepEqual(ends(all.minimum), ['25 years', '50 years']);
  assert.ok(!all.minimum.left);
  assert.ok(!v.views.some(x => x.min.notes.some(n => /can carry the 25-year term/.test(n.text))));
});
test('as the court ruled: the minimum of a count that may not carry the term reads “open”', async () => {
  const at = names =>
    view(
      names,
      TWO,
      ruling(
        'violent',
        'two',
        names.map((_, i) => i + 1),
      ),
    ).views.map(x => x.min.text);
  assert.deepEqual(at(['robbery A', 'assault A', 'threat A']), [
    '25 years on one of charges 1, 2 and 3, open on the others',
    '25 years on one of charges 1, 2 and 3, open on the others',
    '25 years on one of charges 1, 2 and 3, open on the others',
  ]);
  /* A count without a minimum of its own reads “open” for the case that the other one carries the term. The other one keeps its 10 years. */
  assert.deepEqual(at(['assault A', 'child A']), [
    '25 years on one of charges 1 and 2, otherwise open',
    '10 years, or 25 years on one of charges 1 and 2',
  ]);
  assert.deepEqual(at(['robbery A', 'assault B']), ['25 years', '25 years']);
  const said = await everywhere(state(['robbery A', 'assault A'], TWO, ruling('violent', 'two', [1, 2])));
  assert.match(
    said.client,
    /25 years on one of charges 1 and 2, still open on the other\. The judge has ruled that this applies\. One event can bring only one sentence like this\. The shortest sentence for the other charges is still open\. Ask your lawyer\./,
  );
  /* The later page of the client has the total in both orders. */
  assert.match(
    said.client,
    /25 years if the sentences run at the same time\. 25 years or more if they run one after another\. The judge has ruled that this applies\./,
  );
  nowhere(said, /then carry is not settled|then bring is not settled/, 'the words of the earlier version');
});
test('every page of the lawyer has the figure “or more” and says what is open, and the client reads it in plain words', async () => {
  const s = state(['robbery A', 'assault A', 'threat A'], TWO),
    on = await read(s),
    said = await everywhere(s);
  for (const k of ['Case', 'Court view', 'Short report', 'Full report']) assert.match(on[k], /25 years or more/, k);
  for (const k of ['Case', 'Court view']) assert.ok(on[k].includes(LEFT), k);
  /* The page breaks its lines, and the test reads them joined. */
  for (const k of ['short', 'full']) {
    assert.ok(said[k].includes(LEFT), k);
    assert.ok(said[k].includes(RANGED), k);
  }
  /* A complete 25 one after another stands nowhere. */
  nowhere(said, /25 years consecutive|25 years if they run one after another/, 'a closed total');
  /* Page one of the client: the number, and under it that the rest is open. */
  const [first] = await (async () => {
    const { pages } = await import('./review/kit.mjs');
    return pages('client', s);
  })();
  assert.match(
    first,
    /Shortest sentence the law requires 25 years 25 years or more The other charges for violence Still open Still open In the ordinary calculation/,
  );
  assert.match(
    said.client,
    /One event can bring only one sentence like this, so it is counted once\. The shortest sentence for the other charges for violence is still open\. Ask your lawyer\./,
  );
  assert.match(
    said.client,
    /Only one charge from one event can bring the 25-year sentence\. The shortest sentence for the others is still open\./,
  );
  nowhere({ client: said.client }, /criminal episode|crimes of violence is open|§ 9714 adds/, 'words for the lawyer');
});
test('an offer that drops a count of the episode closes what was open', () => {
  /* As charged two counts share the term: 25 and “25 or more”. With the offer one count is left: 25 either way. */
  const s = state(['robbery A', 'assault A'], TWO, {}, { offer: [{ ...counts.robbery('A'), uid: 'c1' }] }),
    [was, now] = ['charged', 'offer'].map(side => M.caseView(s, side));
  assert.deepEqual(ends(scenario(was, 'violent-two').minimum), ['25 years', '25 years or more']);
  assert.equal(flat(M.altText(line(now, 'minimum', /^With two or more/))), '25 years');
  assert.ok(!now.views[0].min.notes.some(n => /can carry the 25-year term/.test(n.text)));
});
test('every sentence on what is open has words for the client', () => {
  for (const [t, words] of [
    [` ${LEFT}`.trim(), 'The shortest sentence for the other charges for violence is still open. Ask your lawyer.'],
    [
      ADDS,
      'What this law adds to the shortest sentence for the other charges for violence is still open. Ask your lawyer.',
    ],
    [RANGED, 'This counts the usual ranges for the other charges for violence. Their shortest sentence is still open.'],
    [
      'This counts the ordinary ranges of the other crimes of violence. What § 9714 adds to their minimum is open.',
      'This counts the usual ranges for the other charges for violence. What this law adds to their shortest sentence is still open.',
    ],
    [
      'If the charges came from separate episodes, each can carry its own: 75 years consecutive.',
      'If the charges came from separate events, each could bring its own: 75 years if they run one after another.',
    ],
  ])
    assert.equal(tell(t), words);
});

/* ---- a dispute about separate transactions ---- */
const BOTH =
    'Whether earlier conviction 2 (April 1, 2016) came from a separate criminal transaction is disputed. If it did, § 9714 sets one 25-year term for each criminal episode charged here. If it did not, § 9714 sets 10 years on each crime of violence charged here. No figure uses either until the court decides. The figures shown here leave both out and may be too low.',
  UNTIL = 'Held back until the dispute is resolved',
  /* The figures of a case without the name of its history: the ordinary ones, as if no earlier conviction had been entered. */
  ordinary = v =>
    v.totals.rows.map(r => {
      const a = M.linesOf(r).find(x => !x.alt);
      return [r.key, flat(a.together || ''), flat(a.apart || ''), flat(a.both || '')];
    });
test('a disputed transaction on which the strikes turn holds the result, and all other figures stay', () => {
  const names = ['robbery A', 'assault A', 'theft'],
    v = view(names, DISPUTED),
    held = v.totals.scenarios.filter(s => s.family === 'violent');
  assert.deepEqual(
    held.map(s => [s.id, s.held, s.ids, s.minimum.both, s.maximum.both]),
    [['violent-disputed', true, [1, 2], UNTIL, UNTIL]],
  );
  /* No count has a result under § 9714, and no total has one of its figures. */
  assert.ok(!v.views.some(x => x.info.branches.some(b => b.family === 'violent')));
  assert.deepEqual(ordinary(v), ordinary(view(names, { ...history([]), violent: 'none' })));
  assert.deepEqual(ends(line(v, 'maximum', /^Ordinary maximum/)), ['20 years', '47 years']);
  assert.equal(v.views[0].min.text, 'Held back');
  assert.equal(v.views[2].min.text, 'None found');
  /* The lawyer reads both outcomes in words, first of all. */
  const [first] = v.notes.filter(n => n.stop);
  assert.equal(first.text, `Held on charges 1 and 2. ${BOTH}`);
  assert.ok(first.closed);
  assert.ok(v.views[0].alerts.some(a => a.text === `Held. ${BOTH}`));
  /* The general sentence on the two terms would name them a second time. */
  assert.ok(!v.notes.some(n => /^With one earlier strike/.test(n.text)));
});
test('every page says that the result is held, and none has a figure from it', async () => {
  const s = state(['robbery A', 'assault A', 'theft'], DISPUTED),
    on = await read(s),
    said = await everywhere(s);
  for (const k of ['Case', 'Court view', 'Charge detail 1']) {
    assert.ok(on[k].includes(BOTH), k);
    assert.match(on[k], /Held back until (?:the|a) dispute is resolved/, k);
  }
  for (const k of ['short', 'full']) assert.ok(said[k].includes(BOTH), k);
  assert.match(on['Charge detail 1'], /Mandatory minimum Held back until a dispute is resolved/);
  assert.match(on['Charge detail 1'], /20 years, with the § 9714 result held back/);
  /* The words name 25 and 10 years once, as two outcomes. No total and no charge has either as its figure, or a maximum of 50. */
  for (const [k, t] of Object.entries({ ...on, ...said })) {
    assert.doesNotMatch(t, /With (?:one|two or more) earlier crimes? of violence/, k);
    assert.doesNotMatch(t, /(?:minimum|Minimum) (?:of )?(?:10|25) years/, k);
    assert.doesNotMatch(t, /50 years/, k);
    assert.doesNotMatch(t, /until (?:the|a) conflict is resolved/, k);
  }
  const { client } = said;
  assert.match(
    client,
    /Your sentence is still being checked\. It could be much longer than these figures say\. That depends on facts about your earlier convictions that are disputed\. Do not decide whether to plead from these figures\./,
  );
  assert.match(
    client,
    /A much longer sentence could apply\. It depends on facts about your earlier convictions that are disputed\. The court must decide that first\. Ask your lawyer/,
  );
  assert.match(client, /Your lawyer still has to check: whether your earlier convictions came from separate events/);
  /* No number under this law reaches the client. */
  nowhere(
    { client },
    /\b25[- ]year|10-year|\b50 years|§ 9714|criminal transaction|dispute is resolved/,
    'the held result',
  );
});
test('nothing is held where the strikes are the same however the dispute ends', () => {
  const text = list => {
    const v = view(['robbery A'], list);
    assert.ok(!v.views[0].info.held.length);
    assert.ok(!v.notes.some(n => n.stop));
    return M.altsOf(v.views[0].solo, 'minimum').map(a => flat(M.altText(a)));
  };
  /* The second offense came before the conviction for the first, so the two are one strike either way: 10 years. */
  const EARLY = { ...SECOND, offense: '2007-09-01', disputed: 'yes' };
  assert.deepEqual(text([FIRST, EARLY]), ['10 years']);
  /* Two others are surely separate and in order: 25 years either way. */
  const THIRD = crime('p3', '2022-04-01', 'C', { strike: 'yes' });
  assert.deepEqual(text([FIRST, SECOND, { ...THIRD, disputed: 'yes' }]), ['25 years']);
  /* One conviction alone, and one that does not count, have nothing to be separate from. */
  assert.deepEqual(text([{ ...FIRST, disputed: 'yes' }]), ['10 years']);
  assert.deepEqual(text([FIRST, { ...SECOND, disputed: 'yes', how: 'vacated' }]), ['10 years']);
  /* A third one can be one transaction with the first or with the second, and not with both, because their letters differ. So it makes two strikes with one of them however it ends, though the first two alone are one. */
  const BESIDE = crime('p2', '2009-04-01', 'B', { offense: '2008-01-05', strike: 'yes' });
  assert.deepEqual(text([FIRST, BESIDE]), ['10 years']);
  assert.deepEqual(text([FIRST, BESIDE, { ...THIRD, disputed: 'yes' }]), ['25 years']);
  /* The same three with one letter for the first two: now it can be one transaction with both. */
  const v = view(['robbery A'], [FIRST, { ...BESIDE, event: 'A' }, { ...THIRD, disputed: 'yes' }]);
  assert.match(v.views[0].info.held[0].text, /^Held\. Whether earlier conviction 3 \(April 1, 2022\)/);
});
test('the mark goes before the letter, and a blank or a “no” is no mark', () => {
  const read = (event, disputed) => {
    const h = history([FIRST, { ...SECOND, event, disputed }]),
      { can, dispute } = entered(h, 'violent', '2026-08-10');
    return [can, dispute ? [dispute.apart, dispute.joined] : null, priors(h, 'violent', '2026-08-10').can];
  };
  for (const event of ['B', 'A', '']) assert.deepEqual(read(event, 'yes'), [[1, 2], [[2], [1]], []], event);
  /* Without a mark the letters decide, as they did: two transactions, one, or not known. */
  for (const none of [undefined, '', 'no']) {
    assert.deepEqual(read('B', none), [[2], null, [2]]);
    assert.deepEqual(read('A', none), [[1], null, [1]]);
    assert.deepEqual(read('', none), [[1, 2], null, [1, 2]]);
  }
});
test('an old case has no such answer, and all of it stays', () => {
  const old = state(['robbery A', 'assault A', 'theft'], TWO),
    blank = state(
      ['robbery A', 'assault A', 'theft'],
      TWO.map(x => ({ ...x, disputed: '' })),
    ),
    says = s => {
      const v = M.caseView(s);
      return JSON.stringify([v.totals.rows.map(r => M.linesOf(r).map(a => [a.name, M.altText(a), a.gaps])), v.notes]);
    };
  assert.equal(says(old), says(blank));
  assert.ok(!old.history.list.some(x => 'disputed' in x));
});
test('a stored case whose total turned into a floor, or was one and is complete now, says so when it opens', () => {
  const blank = () => ({ ...state([], [], {}, {}), id: 'blank', updated: 0 }),
    /* The case as an earlier version stored it. was: how that version read one total, given the way this one reads it. */
    opened = (s, name, was = t => t) => {
      const p = JSON.parse(
        JSON.stringify(Saved.stamp(Saved.pack({ ...s, id: 'old', updated: 1766600000000, law: Saved.LAW }), blank())),
      );
      p.law = { ...p.law, engine: 'an older one' };
      const r = p.shown.charged.totals.find(x => name.test(flat(x[0])));
      r[1] = was(flat(r[1]));
      const c = Saved.opened(p, blank());
      return !c.before
        ? 'no notice'
        : Saved.differences(c.before, blank()).sides.flatMap(k => k.totals.map(x => [x.before, x.now].map(flat)));
    };
  /* 25 years on the assault and the 10 of § 3123(a)(7), or 25 on that count alone. What § 9714 adds to the other one is open, so the total is a floor, and it read as complete before. */
  const strikes = state(['assault A', 'child A'], TWO),
    TERM = /^With two or more earlier crimes of violence/,
    now = '25 years concurrent, 25 or 35 years or more consecutive';
  assert.deepEqual(
    opened(strikes, TERM, t => t.replace(' or more', '')),
    [['25 years concurrent, 25 or 35 years consecutive', now]],
  );
  /* The other way around. 340: § 3301(a)(1)(i), gravity score 19, 42 to 54 months at a prior record score of 0. 2107: a first offense under § 3802(d)(2), 72 hours or more. At the same time the 72 hours cannot pass the longer range, so “or more” is gone there. */
  const s = caseOf([charge(340, CLOSED), charge(2107, CLOSED)], {
      prs: '0',
      dates: { offense: '2026-08-10', hearing: '', sentencing: '2026-09-30' },
    }),
    RANGE = /^Guideline range for the minimum/,
    MONTHS = '42 to 54 months (3 years 6 months to 4 years 6 months)',
    AFTER = '42 months and 72 hours to 54 months and 72 hours or more consecutive';
  assert.deepEqual(
    opened(s, RANGE, t => t.replace(' concurrent', ' or more concurrent')),
    [[`${MONTHS} or more concurrent, ${AFTER}`, `${MONTHS} concurrent, ${AFTER}`]],
  );
  /* The same figures, and other words for them, are no news. */
  for (const [c, name] of [
    [strikes, TERM],
    [s, RANGE],
  ]) {
    assert.equal(opened(c, name), 'no notice');
    assert.equal(
      opened(c, name, t => t.replace(' concurrent, ', ' at the same time, ')),
      'no notice',
    );
  }
});
test('a ruling ends the hold on the counts it was made on, and on no other', () => {
  const v = view(['robbery A', 'assault B'], DISPUTED, ruling('violent', 'two', [1]));
  assert.equal(v.views[0].min.text, '25 years');
  assert.ok(!v.views[0].info.held.length);
  assert.equal(v.views[1].min.text, 'Held back');
  assert.deepEqual(scenario(v, 'violent-disputed').ids, [2]);
  assert.match(v.notes.find(n => n.stop).text, /^Held on charge 2\. /);
  /* The court can find one strike as well: 10 years. */
  assert.equal(view(['robbery A'], DISPUTED, ruling('violent', 'one', [1])).views[0].min.text, '10 years');
  /* A ruling that no longer fits the answers is a conflict and no dispute. */
  const against = view(['robbery A'], [{ ...FIRST, disputed: 'yes' }], ruling('violent', 'two', [1]));
  assert.match(against.notes.find(n => n.stop).text, /^Conflicting history\./);
});
test('where another fact is open too, the words say what each outcome can bring', () => {
  /* Nobody has entered whether the second case was itself sentenced as a second strike. Then even separate transactions leave 10 or 25 years open. */
  const v = view(['robbery A'], [FIRST, { ...SECOND, strike: '', disputed: 'yes' }]);
  assert.match(
    v.views[0].info.held[0].text,
    /If it did, § 9714 can set 10 years on each crime of violence charged here or one 25-year term for each criminal episode charged here\. If it did not, § 9714 sets 10 years on each crime of violence charged here\./,
  );
});
test('the same for a second listed sexual offense: neither life nor 25 years stands as a figure', async () => {
  const s = state(['rape A'], sexual(DISPUTED)),
    v = M.caseView(s),
    said = await everywhere(s);
  assert.equal(v.views[0].min.text, 'Held back');
  assert.match(
    v.views[0].info.held[0].text,
    /^Held\. Whether earlier conviction 2 \(April 1, 2016\) came from a separate criminal transaction is disputed\. If it did, § 9718\.2 sets life in prison\. If it did not, § 9718\.2 sets a minimum of 25 years on each listed offense charged here\./,
  );
  const rule = v.consequences.find(m => /^sexrepeat/.test(m.rule.id));
  assert.equal(rule.rule.title, 'Repeat sexual offender: held back until a dispute is resolved');
  assert.match(
    said.client,
    /An earlier conviction could bring a much longer sentence here\. It depends on facts about your earlier convictions that are disputed\. The court must decide that first\. Ask your lawyer\./,
  );
  assert.doesNotMatch(said.client, /court finding about your earlier convictions does not match/);
  /* Without the dispute the same two bring life. */
  assert.ok(view(['rape A'], sexual(TWO)).views[0].info.branches.some(b => b.id === 'sexual-two' && b.life));
  /* A dispute under one statute leaves the result of the other one alone: 10 years under § 9714. */
  const both = view(['rape A'], [FIRST, ...sexual(DISPUTED)]);
  assert.equal(flat(M.altText(line(both, 'minimum', /^With one earlier crime of violence/))), '10 years');
  assert.ok(scenario(both, 'sexual-disputed'));
});
/* The count under § 3123(a)(7) has 10 years of its own, with a caution. The caution on the minimum that is held back stands behind it, and the client read both in the lawyer's words. */
test('a charge with a minimum of its own tells the client both cautions in plain words', async () => {
  const own =
      /The prosecutor must tell you before you are convicted that this law will be used, and must prove the victim’s age\./,
    dispute =
      /A longer required sentence could apply\. It depends on facts about your earlier convictions that are disputed\./,
    checked = /A longer required sentence is still being checked\./,
    lawyers = /Another minimum, under|is held back|Needs notice|§ 97\d\d/;
  for (const [past, second, held] of [
    [sexual(DISPUTED), dispute, '§ 9718.2, is held back until a dispute is resolved.'],
    [DISPUTED, dispute, '§ 9714, is held back until a dispute is resolved.'],
  ]) {
    const s = state(['child A'], past),
      said = await everywhere(s);
    assert.ok(M.caseView(s).views[0].min.caution.endsWith(held), held);
    assert.match(said.client, own);
    assert.match(said.client, second);
    assert.doesNotMatch(said.client, lawyers);
  }
  /* A ruling that does not fit the answers, beside the dispute. */
  const s = state(['child A'], [FIRST, ...sexual(DISPUTED)], ruling('violent', 'two', [1])),
    said = await everywhere(s);
  assert.match(M.caseView(s).views[0].min.caution, /until a conflict and a dispute are resolved\.$/);
  assert.match(said.client, own);
  assert.match(said.client, checked);
  assert.doesNotMatch(said.client, lawyers);
});
test('the day of a charge of its own can end the dispute for that charge', () => {
  /* One charge is from 2015, before the second conviction. Only the first strike counts there, so nothing turns on the dispute: 10 years. */
  const s = state(['robbery A', 'assault B'], DISPUTED);
  s.charges[1].facts = { ...s.charges[1].facts, offenseDate: '2026-08-10' };
  s.charges[0].facts = { ...s.charges[0].facts, offenseDate: '2024-02-01' };
  s.history.list[1] = {
    ...s.history.list[1],
    convicted: '2024-05-01',
    sentenced: '2024-05-28',
    released: '2025-06-01',
  };
  const v = M.caseView(s);
  assert.ok(!v.views[0].info.held.length);
  assert.deepEqual(
    v.views[1].info.held.map(h => h.dispute),
    [true],
  );
});
test('two copies of a case that differ in the mark are asked about it, and the question is in words', async () => {
  const base = state(['robbery A'], TWO),
    change = disputed => {
      const c = structuredClone(base);
      c.history.list[1].disputed = disputed;
      return c;
    },
    one = mergeCase(base, change('yes'), structuredClone(base));
  /* A mark made in one copy alone is kept. Two different answers wait for a choice. */
  assert.equal(one.value.history.list[1].disputed, 'yes');
  assert.ok(!one.open);
  assert.equal(mergeCase(change(''), change('yes'), change('no')).open, 1);
  const on = await read(state(['robbery A'], DISPUTED));
  assert.match(
    on['Case: Dates and earlier convictions'],
    /Is it disputed whether this was a separate criminal transaction\?/,
  );
});

/* ---- two DUI counts of one drive ---- */
const drive = ids =>
  caseOf(
    ids.map(id => charge(id, { ...CLOSED, event: 'A' })),
    {
      prs: '0',
      prsBasis: 'record',
      dates: { offense: '2026-08-10', hearing: '', sentencing: '2026-09-30' },
      history: { ...blankHistory(), dui: 'some' },
    },
  );
test('§ 3802(a)(1) with (c): one sentence stands first, marked “confirm”, and separate ones stand beside it', async () => {
  /* Second offenses. § 3802(a)(1), line 1930: 5 days and 6 months, §§ 3804(a)(2), 3803(a)(1). § 3802(c), line 2034: 90 days and 5 years, §§ 3804(c)(2), 3803(b)(4). One sentence: 90 days and 5 years. Two: 95 days and 5 years 6 months one after another. */
  const s = drive([1930, 2034]),
    v = M.caseView(s),
    said = await everywhere(s),
    SURE = 'Counts one sentence for charges 1 and 2, from one drive. Confirm that they merge.';
  for (const [key, first, beside] of [
    ['minimum', '90 days', ['90 days', '95 days']],
    ['maximum', '5 years', ['5 years', '5 years and 6 months']],
  ]) {
    const r = row(v, key);
    assert.equal(flat(M.altText(r)), first, key);
    assert.ok(r.gaps.includes(SURE), key);
    assert.deepEqual(ends(line(v, key, /^With separate sentences on charges 1 and 2/)), beside, key);
  }
  for (const k of ['totals', 'short', 'full']) assert.ok(said[k].includes(SURE), k);
  /* The decision that sent the same question back is cited with its page. */
  for (const k of ['short', 'full'])
    assert.match(
      said[k],
      /Commonwealth v\. Davis, No\. 1113 WDA 2025, slip op\. at 13 n\.5 \(Pa\. Super\. July 30, 2026\) \(non-precedential\)/,
      k,
    );
  assert.match(
    said.client,
    /This counts one sentence for charges 1 and 2, because they came from one drive\. Your lawyer still has to confirm this\./,
  );
  nowhere({ client: said.client }, /Confirm that they merge/, 'words for the lawyer');
});
test('§ 3802(a)(1) with (d)(2): separate sentences stand first, and nothing there is marked “confirm”', () => {
  /* Commonwealth v. Pascoe, line 2110: 90 days and 5 years, as § 3802(c). One after another: 95 days, and 5 years and 6 months. */
  const v = M.caseView(drive([1930, 2110]));
  assert.deepEqual(ends(row(v, 'minimum')), ['90 days', '95 days']);
  assert.deepEqual(ends(row(v, 'maximum')), ['5 years', '5 years and 6 months']);
  assert.equal(flat(M.altText(line(v, 'maximum', /^With one sentence for charges 1 and 2/))), '5 years');
  assert.doesNotMatch(JSON.stringify([v.totals.rows, v.notes]), /Confirm that they merge|Confirm that the two merge/);
});
test('(a)(1), (c) and (d)(2) together stay “not settled” in the totals', () => {
  /* One open pair of the three is not one to confirm, so the total does not say that it only needs a check. */
  const v = M.caseView(drive([1930, 2034, 2110])),
    gaps = JSON.stringify(v.totals.rows.map(r => r.gaps));
  assert.match(gaps, /Whether they merge is not settled/);
  assert.doesNotMatch(gaps, /Confirm that they merge/);
});
