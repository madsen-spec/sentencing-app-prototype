/* Repeat offenders, the totals and a merger, December 29, 2026. A floor of one result stood beside the ceiling of another, the page for the plea dropped a minimum that the court had ruled on, and with many counts the totals followed the order of typing.
   The figures are worked out by hand. The most a crime carries is 40 years for third-degree murder (18 Pa.C.S. § 1102(d)), 20 years for a first-degree felony and 7 for one of the third (§ 1103). 42 Pa.C.S. § 9714: 10 years for one earlier crime of violence and 25 for two or more, with a maximum of twice that. § 9718.2: 25 years and 50. § 9718: 10 years for rape or IDSI with a victim under 16; for aggravated assault 5 years below 13 and 2 years at 13 to 15; for third-degree murder 15 years below 13. § 9717: for aggravated assault 2 years, and for rape 5, with a victim over 60. Of two minimums on one count the greater one stands, § 9716. */
import { test, assert, M, server, done, flat, charge, caseOf, everywhere, pages, row } from './review/kit.mjs';
import { reader } from '../tools/words.mjs';
test.after(done);
const app = await reader(server),
  MURDER = 28, // third degree: 40 years, no minimum of its own
  WEAPON = 157, // § 2716(b)(1), a death by a weapon of mass destruction, with a sentence of life that the statute requires
  HARM = 47, // an F-1 whose gravity score is above that of the robbery
  ASSAULT = 98, // § 2702(a)(1), F-1
  RAPE = 244, // § 3121(a)(1), F-1, also a listed sexual offense
  IDSI = 262, // § 3123(a)(7), F-1, a victim under 16, also a listed sexual offense
  RAPED_CHILD = 255, // § 3121(d), F-1 with life, also a listed sexual offense
  CHILD = 284, // § 3125(a)(7), F-2, 10 years, also a listed sexual offense
  ROBBERY = 412, // § 3701(a)(1)(i), F-1
  THREATENS = 414, // § 3701(a)(1)(ii), F-1
  THEFT = 595, // F-3, 7 years
  DUI = 2034, // a second offense, a misdemeanor that is a felony of the third degree as a later one
  GROWN = { victimAge: '30', defendantAge: '30' },
  prior = (id, kind, more = {}) => ({
    id,
    kind,
    how: 'conviction',
    listed: 'yes',
    offense: '',
    convicted: '',
    sentenced: '',
    confined: '',
    released: '',
    strike: '',
    event: '',
    admitted: '',
    ...more,
  }),
  /* Two crimes of violence in order, each sentenced and served before the next, and the second also a listed sexual offense. */
  TWO = [
    prior('p1', 'violent', {
      offense: '2007-04-01',
      convicted: '2008-04-01',
      sentenced: '2008-05-01',
      confined: 'yes',
      released: '2012-05-01',
      strike: 'no',
      event: 'A',
    }),
    prior('p2', 'violent', {
      offense: '2015-04-01',
      convicted: '2016-04-01',
      sentenced: '2016-05-01',
      confined: 'yes',
      released: '2020-05-01',
      strike: 'yes',
      event: 'B',
    }),
  ],
  LISTED = prior('s1', 'sexual', {
    offense: '2015-04-01',
    convicted: '2016-04-01',
    sentenced: '2016-05-01',
    confined: 'yes',
    released: '2020-05-01',
    event: 'B',
  }),
  /* l: [line, facts, more]. ruled: { violent: 'two' }, on: the charges that each ruling covers, all of them if it is left out. */
  put = (
    l,
    { prs = '2', ruled = {}, on = {}, violent = 'none', sexual = 'none', list = [], given = 'yes', offer } = {},
  ) => {
    const as = k => (x, i) => ({
        ...charge(x[0], { dw: 'no', gang: 'no', dv: 'no', gainStatus: 'proven', ...x[1] }, x[2]),
        uid: k + (i + 1),
      }),
      charges = l.map(as('c')),
      second = offer ? offer.map(as('o')) : null;
    return caseOf(charges, {
      prs,
      offer: second,
      dates: { offense: '2026-08-12', hearing: '', sentencing: '' },
      history: {
        violent: ruled.violent || list.length ? 'some' : violent,
        sexual: list.includes(LISTED) ? 'some' : sexual,
        dui: '',
        older: '',
        list,
        notice: { violent: given, sexual: given },
        ruling: { violent: '', sexual: '', ...ruled },
        covers: Object.fromEntries(
          Object.keys(ruled).map(k => [k, on[k] || [...charges, ...(second || [])].map(x => x.uid)]),
        ),
      },
    });
  },
  views = state => M.caseView(state).views,
  lines = (state, key) => M.linesOf(row(M.caseView(state), key)),
  /* Both ends of a line: together, and one after another. */
  ends = r => [r.both || r.together, r.both || r.apart],
  line = (state, key, re) => {
    const l = lines(state, key).filter(r => re.test(r.name));
    assert.equal(l.length, 1, `one line ${re} for the ${key}: ${l.map(r => r.name).join(' + ')}`);
    return l[0];
  },
  read = async state => {
    const s = await app.surfaces(state);
    return Object.fromEntries(Object.entries(s).map(([k, t]) => [k, flat(t.seen.join(' | ')).replace(/ \| /g, ' ')]));
  },
  /* Every order of a short list. */
  orders = l =>
    l.length < 2 ? [l] : l.flatMap((x, i) => orders([...l.slice(0, i), ...l.slice(i + 1)]).map(r => [x, ...r]));

test('a ruling on crimes of violence stands on every page, also where a conflict holds back the one on sexual offenses', async () => {
  const state = put([[RAPE]], { ruled: { violent: 'two', sexual: 'one' } }),
    [v] = views(state),
    on = await read(state),
    said = await everywhere(state);
  /* Nothing but § 9718.2 is in conflict: no earlier sexual offense is entered. § 9714(a)(2) has 25 years by itself. */
  assert.deepEqual([v.min.text, v.min.tone], ['25 years', 'yes']);
  assert.match(
    said.plea,
    /25 years\. 42 Pa\.C\.S\. § 9714\(a\)\. As the court ruled\. The maximum is then twice that minimum\. § 9714\(a\.1\)\./,
  );
  assert.match(said.plea, /Held back\. A saved court ruling conflicts[^.]*, so no § 9718\.2 minimum is shown\./);
  assert.ok(M.minimums(v).some(k => k.text === '25 years' && k.status === 'yes'));
  for (const k of ['Case', 'Court view', 'Charge detail 1', 'Short report', 'Full report']) {
    assert.match(on[k], /25 years/, k);
    assert.match(on[k], /[Hh]eld back/, k);
  }
  assert.match(said.client, /As the judge ruled, 25 years is the least the law requires/);
  /* Without the ruling on crimes of violence nothing but the conflict is left. */
  const [w] = views(put([[RAPE]], { ruled: { sexual: 'one' } }));
  assert.equal(w.min.tone === 'yes' || /25/.test(w.min.text), false);
});

test('a comparison leads with what the court ruled on each side, with the maximum of the same result', async () => {
  const state = put([[ROBBERY], [THEFT]], {
      ruled: { violent: 'two' },
      on: { violent: ['c1', 'o1'] },
      offer: [[ROBBERY]],
    }),
    c = M.compareView(state),
    of = k => c.figures.find(f => f.key === k),
    on = await read(state);
  /* 25 years on the robbery on both sides. The maximum is 50 or more, with the 7 of the theft after it 57 or more. */
  assert.equal(of('minimum').a.one, '25 years');
  assert.equal(of('minimum').b.one, '25 years');
  assert.deepEqual(
    [of('maximum').a.concurrent, of('maximum').a.consecutive, of('maximum').b.one],
    ['50 years or more', '57 years or more', '50 years or more'],
  );
  assert.match(
    c.counts.join(' '),
    /^The maximum and the mandatory minimum count two or more earlier crimes of violence, as the court ruled \(§ 9714\)\.$/,
  );
  /* The ordinary figures stay in sight and are called that. 72 to 84 months is the cell at 20 and 2. */
  assert.match(of('minimum').a.gaps.join(' '), /Mandatory minimum otherwise: None/);
  assert.match(of('maximum').b.gaps.join(' '), /Ordinary maximum: 20 years\./);
  assert.equal(of('range').label, 'Ordinary guideline range for the minimum');
  /* The client reads it with the offer, and also with the totals, where the ordinary answer is that none was found. */
  const client = (await everywhere(state)).client,
    at = ['All charges together', 'What the offer changes'].map(h => client.indexOf(h)),
    [totals, offer] = [client.slice(...at), client.slice(at[1])];
  assert.doesNotMatch(offer, /If you were already convicted/);
  assert.match(
    totals,
    /None found for these charges If you were already convicted[^:]*: 25 years\. The judge has ruled that this applies\./,
  );
  /* Without a ruling the ordinary figures lead, as before. */
  const plain = M.compareView(put([[ROBBERY], [THEFT]], { offer: [[ROBBERY]] }));
  assert.equal(plain.figures.find(f => f.key === 'maximum').b.one, '20 years');
  assert.equal(plain.figures.find(f => f.key === 'range').label, 'Guideline range for the minimum');
  assert.deepEqual(plain.counts, []);
});

test('the one 25-year term of an episode never takes the place of a minimum that the charge has in any case', async () => {
  const l = [
    [ASSAULT, GROWN],
    [IDSI, {}],
  ];
  for (const order of orders(l)) {
    const state = put(order, { ruled: { violent: 'two' } }),
      child = order[0][0] === IDSI ? 0 : 1,
      v = views(state),
      on = await read(state),
      said = await everywhere(state);
    /* IDSI with a child has 10 years by itself, § 9718(a)(1). The assault on a grown person has none, so without the term its minimum is open. */
    assert.deepEqual(
      [v[child].min.text, v[child].min.tone],
      ['10 years, or 25 years on one of charges 1 and 2', 'yes'],
    );
    assert.deepEqual(
      [v[1 - child].min.text, v[1 - child].min.tone],
      ['25 years on one of charges 1 and 2, otherwise open', 'depends'],
    );
    assert.deepEqual(
      M.minimums(v[child])
        .slice(0, 2)
        .map(k => [k.text, k.status, /§ (\d+)/.exec(k.cite)[1]]),
      [
        ['10 years', 'yes', '9718'],
        ['25 years on one of charges 1 and 2', 'depends', '9714'],
      ],
    );
    assert.match(on.Case, /Mandatory 10 years, or 25 years on one of charges 1 and 2/);
    assert.match(said.client, RegExp(`The minimum of 10 years applies to charge ${child + 1}\\.`));
  }
  /* Two equal minimums on each count: the one that stands on every count is told, § 9718.2(a)(1). */
  const both = put(
    [
      [IDSI, {}],
      [RAPE, GROWN],
    ],
    { ruled: { violent: 'two', sexual: 'one' }, sexual: 'some' },
  );
  for (const v of views(both)) {
    assert.deepEqual([v.min.text, v.min.tone], ['25 years', 'yes']);
    assert.match(v.min.cite, /§ 9718\.2/);
  }
  assert.doesNotMatch((await everywhere(both)).plea, /25 years on one of charges/);
  assert.deepEqual(ends(line(both, 'minimum', /^With one earlier listed sexual offense, as the court ruled/)), [
    '25 years',
    '50 years',
  ]);
});

test('an open age beside two established results never brings a figure below them', async () => {
  const l = [
    [ASSAULT, GROWN],
    [RAPE, {}],
  ];
  for (const order of orders(l))
    for (const o of [{ list: [...TWO, LISTED] }, { ruled: { violent: 'two', sexual: 'one' }, sexual: 'some' }]) {
      const state = put(order, { prs: '3', ...o }),
        said = await everywhere(state);
      /* The assault carries the 25 years of § 9714 where the open age replaces nothing it has. With a victim under 16 the rape has 10 years, with one over 60 it has 5. */
      if (o.list) {
        assert.deepEqual(ends(line(state, 'minimum', /victim under 16/)), ['25 years', '35 years']);
        assert.deepEqual(ends(line(state, 'minimum', /victim over 60/)), ['25 years', '30 years']);
      } else {
        /* A ruling does not fail, so the rape keeps its own 25 years and an age brings nothing more. */
        assert.deepEqual(
          lines(state, 'minimum').filter(r => /victim/.test(r.name)),
          [],
        );
      }
      for (const [k, words] of Object.entries(said))
        assert.doesNotMatch(words, /10 or 25 years|charges , |or undefined/, k);
    }
});

test('the row of a charge in a report never sets a ruled minimum beside the ordinary range and the ordinary maximum', async () => {
  const state = put([[ROBBERY]], { ruled: { violent: 'two' } });
  for (const kind of ['short', 'full']) {
    const all = (await pages(kind, state)).join(' ');
    /* 72 to 84 months is the cell at 20 and 2, and 20 years the ordinary maximum of a first-degree felony. The next row has 25 years with 50 or more. */
    assert.doesNotMatch(all, /72 to 84 months \(6 to 7 years\) 25 years/, kind);
    assert.match(all, /72 to 84 months \(6 to 7 years\).{0,20}None.{0,40}20 years/, kind);
    /* The box is right for the ordinary maximum alone: half of 20 years. */
    if (/Why the minimum cannot exceed/.test(all))
      assert.match(all, /Why the minimum cannot exceed 10 years under the ordinary maximum/, kind);
  }
  /* With several charges the ruled result has a line of its own under the name, short enough for the first page. */
  const two = put([[ROBBERY], [THEFT]], { ruled: { violent: 'two' }, on: { violent: ['c1'] } });
  for (const kind of ['short', 'full'])
    assert.match(
      (await pages(kind, two)).join(' '),
      /As the court ruled \(§ 9714\): at least 25 years, maximum 50 years or more\./,
      kind,
    );
  const on = await read(state);
  assert.match(on.Case, /Ordinary range 72 to 84 months/);
  /* Without a ruling the row and the box are as they were. */
  const bare = (await pages('short', put([[ROBBERY]]))).join(' ');
  assert.doesNotMatch(bare, /under the ordinary maximum|As the court ruled/);
});

test('a ruled minimum does not say that the maximum is twice as long where the crime carries more by itself', async () => {
  for (const [ruled, least, most] of [
    ['one', '10 years', 20],
    ['two', '25 years', 50],
  ]) {
    const state = put([[MURDER, GROWN]], { prs: '3', ruled: { violent: ruled } }),
      said = await everywhere(state),
      on = await read(state);
    /* 40 years is more than twice 10 and less than twice 25. */
    const open = `As the court ruled. Section 9714(a.1) sets a maximum of twice that minimum, ${most} years. Whether the ordinary 40 years stay open under § 9714(e) is not settled.`,
      settled = 'As the court ruled. The maximum is then twice that minimum.',
      [yes, no] = most < 40 ? [open, settled] : [settled, open];
    assert.equal(views(state)[0].min.text, least);
    for (const k of ['plea', 'short', 'full', 'totals'].filter(k => said[k].includes('As the court ruled.'))) {
      assert.ok(said[k].includes(yes), `${ruled} ${k}`);
      assert.ok(!said[k].includes(no), `${ruled} ${k}`);
    }
    assert.ok(said.plea.includes(yes));
    for (const k of ['Case', 'Court view', 'Charge detail 1']) assert.ok(on[k].includes(yes), `${ruled} ${k}`);
    (most < 40 ? assert.doesNotMatch : assert.match)(said.client, /The longest sentence is then twice as long/);
  }
});

test('a merged charge with more than the charge that stays brings a notice on every page', async () => {
  const merged = { outcome: 'merged' },
    of = (l, o) => M.caseView(put(l, o)).notes.filter(n => n.merged),
    names = l => l.map(n => `${n.merged} ${n.of}`);
  /* G1 and G2 stand above the numbered rows of the matrix, and 40 years are more than 20. */
  for (const [l, at] of [
    [
      [
        [MURDER, GROWN, merged],
        [ASSAULT, GROWN],
      ],
      1,
    ],
    [
      [
        [ASSAULT, GROWN],
        [MURDER, GROWN, merged],
      ],
      2,
    ],
  ]) {
    assert.deepEqual(names(of(l)).sort(), [`score ${at}`, `term ${at}`]);
    const [term] = of(l).filter(n => n.merged === 'term');
    assert.equal(
      term.text,
      `Charge ${at} is marked as merged, but its maximum (40 years) is longer than that of charge ${
        3 - at
      } (20 years). When charges merge, the court sentences only on the higher graded offense. The totals leave charge ${at} out, so they may be too low. Check which charge should be marked.`,
    );
    assert.match(term.cite, /9765/);
    const said = await everywhere(put(l));
    for (const k of ['totals', 'short', 'full']) assert.match(said[k], /its maximum \(40 years\) is longer/, k);
    assert.doesNotMatch(said.client, /9765|gravity|graded/);
    assert.match(
      said.client,
      /marked as part of another charge for the sentence, but by itself it can bring a longer sentence\./,
    );
  }
  /* The other way round nothing is lost. Neither is it with the same crime twice. */
  assert.deepEqual(
    of([
      [ASSAULT, GROWN, merged],
      [MURDER, GROWN],
    ]),
    [],
  );
  assert.deepEqual(
    of([
      [ASSAULT, GROWN, merged],
      [ASSAULT, GROWN],
    ]),
    [],
  );
  /* A ruled minimum that leaves the totals: 25 years beside a charge of the same grade and a higher score. */
  const l = of(
    [
      [THREATENS, GROWN, merged],
      [HARM, GROWN],
    ],
    { ruled: { violent: 'two' }, on: { violent: ['c1'] } },
  );
  assert.deepEqual(names(l), ['term 1']);
  assert.match(l[0].text, /its mandatory minimum \(25 years, as the court ruled\) is longer than that of charge 2 \(/);
});

/* What one count carries by itself, in years, from the statutes at the top: the most, and the least. */
const MOST = { [MURDER]: 40, [ASSAULT]: 20, [RAPE]: 20, [IDSI]: 20, [ROBBERY]: 20, [THREATENS]: 20, [THEFT]: 7 },
  CHILDS = { [MURDER]: 15, [ASSAULT]: 5, [RAPE]: 10, [IDSI]: 10 },
  leastFor = ([line, facts]) => (line === IDSI || facts.victimAge === '12' ? CHILDS[line] || 0 : 0),
  /* Every way in which each named episode brings one term, and a count without a letter stands for any of them. The term makes 25 years of a lower minimum and 50 of a lower maximum. → the totals, the lowest first */
  everyWay = (l, of, term, how) => {
    const can = l.flatMap(([line], i) => (line === THEFT ? [] : [i])),
      letter = i => l[i][1].event || '',
      terms = new Set(can.map(letter).filter(Boolean)).size || 1,
      out = new Set();
    for (let set = 0; set < 1 << can.length; set++) {
      const on = can.filter((_, k) => (set >> k) & 1),
        named = on.map(letter).filter(Boolean);
      if (on.length !== terms || new Set(named).size !== named.length) continue;
      const each = l.map((x, i) => (on.includes(i) ? Math.max(of(x), term) : of(x)));
      out.add(how === 'apart' ? each.reduce((a, b) => a + b, 0) : Math.max(...each));
    }
    return [...out].sort((a, b) => a - b);
  },
  /* “110 up to 210 years” → [110, 210]. “up to” says that there are figures between the two. */
  said = t => ({ ends: [...t.matchAll(/\d+/g)].map(m => +m[0]), between: / up to /.test(t) }),
  expected = l => ({ ends: l.length > 1 ? [l[0], l[l.length - 1]] : l, between: l.length > 2 });
test('the lowest and the highest total are exact for ten charges from four episodes, in any order', () => {
  /* Four listed sexual offenses at 50 years each (§ 9718.2, as entered), two murders at 40 and four assaults at 20 come to 360. The four terms add nothing on the four sexual offenses and 30 each on the four assaults, which is 480.
     The minimum: four times 25, and 5 for each of the two assaults on a child of 12, come to 110. The terms add nothing on the sexual offenses, and 25 each on the murders and on the assaults on a grown person, which is 210. */
  const l = [
      [IDSI, { event: 'C' }],
      [ASSAULT, { ...GROWN, event: 'A' }],
      [CHILD, { event: '' }],
      [CHILD, { event: 'B' }],
      [IDSI, { event: 'D' }],
      [MURDER, { event: 'C' }],
      [MURDER, { event: '' }],
      [ASSAULT, { victimAge: '12', defendantAge: '30', event: 'B' }],
      [ASSAULT, { victimAge: '12', defendantAge: '30', event: '' }],
      [ASSAULT, { ...GROWN, event: '' }],
    ],
    sorted = [...l].sort((p, q) => p[0] - q[0]),
    back = [...l].reverse();
  for (const order of [l, sorted, back]) {
    const state = put(order, { list: [...TWO, LISTED] }),
      at = key => line(state, key, /two or more earlier crimes of violence.*together$/).apart;
    assert.deepEqual(said(at('minimum')), { ends: [110, 210], between: true });
    assert.deepEqual(said(at('maximum')), { ends: [360, 480], between: true });
  }
});
test('the ends of the totals agree with every way counted out by hand, for random lists', () => {
  /* Every number stays below 2^32, so nothing is rounded and the lists do not repeat after a few. */
  let seed = 64;
  const next = n => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) % 65521) % n,
    pick = l => l[next(l.length)];
  let several = 0;
  for (let i = 0; i < 72; i++) {
    /* The last ones are long: ten to twelve charges. */
    const l = Array.from({ length: i < 60 ? 2 + next(6) : 10 + next(3) }, () => [
      pick([MURDER, ASSAULT, ASSAULT, RAPE, IDSI, ROBBERY, THREATENS, THEFT]),
      { victimAge: pick(['30', '12']), defendantAge: '30', event: pick(['', 'A', 'B', 'C', 'D']) },
    ]).map(x => (x[0] === IDSI ? [IDSI, { ...x[1], victimAge: '12' }] : x));
    if (!l.some(([line]) => line !== THEFT)) continue;
    const state = put(l, { list: TWO });
    for (const [key, of, term] of [
      ['maximum', ([line]) => MOST[line], 50],
      ['minimum', leastFor, 25],
    ]) {
      const r = line(state, key, /^With two or more earlier crimes of violence, as entered/);
      for (const how of ['together', 'apart']) {
        const want = expected(everyWay(l, of, term, how));
        if (want.between) several++;
        assert.deepEqual(said(r.both || r[how]), want, `${key} ${how} ${JSON.stringify(l)}`);
      }
    }
  }
  assert.ok(several > 10, 'lists with more than two totals were among them');
});
test('of several ways to one total each is named, or one of them as an example', () => {
  /* Two episodes bring two terms. Murder goes from 40 to 50 and each of the others from 20 to 50, so 80 becomes 120 with murder among the two and 140 without it. */
  const l = [
    [MURDER, { ...GROWN }],
    [IDSI, { event: 'A' }],
    [ROBBERY, { event: 'B' }],
  ];
  for (const order of orders(l)) {
    const r = line(put(order, { list: TWO }), 'maximum', /^With two or more earlier crimes of violence/),
      no = x => order.findIndex(([line]) => line === x) + 1,
      pair = (...x) => 'charges ' + x.map(no).sort().join(' and '),
      low = [pair(MURDER, IDSI), pair(MURDER, ROBBERY)].sort();
    assert.deepEqual(said(r.apart), { ends: [120, 140], between: false });
    assert.ok(
      r.turn.includes(
        `The lower figure has the 25-year term on ${low[0]}, or on ${low[1]}, and the higher one has it on ${pair(
          IDSI,
          ROBBERY,
        )}.`,
      ),
      r.turn,
    );
    /* Two terms are counted, one for each episode. */
    assert.match(r.once, /it is counted once for each episode\./);
  }
  /* More than two ways to one figure: one of them stands for all, and it says so. */
  const four = put(
    [
      [ROBBERY, { event: 'A' }],
      [ROBBERY, { event: 'A' }],
      [THREATENS, { event: 'B' }],
      [THREATENS, { event: 'B' }],
      [MURDER, { event: 'B' }],
    ],
    { list: TWO },
  );
  assert.match(line(four, 'maximum', /^With two or more/).turn, /for example on charges/);
});

test('a ruling that covers a charge does not fail when the victim’s age is open', async () => {
  const l = [
    [ASSAULT, {}],
    [ROBBERY, {}],
  ];
  for (const order of orders(l)) {
    const state = put(order, { ruled: { violent: 'one' } });
    /* 10 years on each. The 5 or 2 years for a child are less than the 10 of the ruling on the same count, § 9716. */
    assert.deepEqual(ends(line(state, 'minimum', /one earlier crime of violence, as the court ruled/)), [
      '10 years',
      '20 years',
    ]);
    assert.deepEqual(
      lines(state, 'minimum').filter(r => /victim (?:under|of)/.test(r.name)),
      [],
    );
    assert.doesNotMatch((await everywhere(state)).client, /1[25] years/);
  }
  /* What was only entered can still fail there, so its lines stay: 5 or 2 years with the 10 of the robbery. */
  const [one] = TWO;
  const entered = put(l, { list: [one] });
  assert.deepEqual(ends(line(entered, 'minimum', /victim under 13/)), ['10 years', '15 years']);
});
test('of two conditions for one result the narrower one is told in every order', () => {
  for (const order of orders([
    [ASSAULT, {}],
    [RAPE, {}],
  ])) {
    const state = put(order);
    /* 2 years for the assault at 13 to 15 and 10 for the rape under 16. Below 13 the assault has 5, and that line names the assault alone. */
    assert.deepEqual(ends(line(state, 'minimum', /victim of 13 to 15/)), ['10 years', '12 years']);
    assert.deepEqual(ends(line(state, 'minimum', /victim under 13 \(charge/)), ['5 years', '5 years']);
    assert.deepEqual(
      lines(state, 'minimum').filter(r => /victim under 16/.test(r.name)),
      [],
    );
  }
  /* With an age of 12 for the rape and of 14 for the assault, “under 16” is what is true of both. */
  for (const order of orders([
    [ASSAULT, { victimAge: '14', defendantAge: '30' }],
    [RAPE, { victimAge: '12', defendantAge: '30' }],
  ]))
    assert.deepEqual(ends(line(put(order), 'minimum', /^With a victim under 16, as entered \(§ 9718\)$/)), [
      '10 years',
      '12 years',
    ]);
});
test('the note on a later DUI is the same for each order of the drives', () => {
  const note = events =>
    M.caseView(put([...events].map(event => [DUI, { event }])))
      .notes.map(n => n.text)
      .filter(t => /third-degree felon/.test(t));
  /* One drive has charge n alone, and the other has two. Whichever is sentenced later is a third offense or more, 75 Pa.C.S. § 3803(b)(4). */
  for (const [events, alone, pair] of [
    ['ABA', 2, '1 and 3'],
    ['BAB', 2, '1 and 3'],
    ['BAA', 1, '2 and 3'],
    ['ABB', 1, '2 and 3'],
    ['AAB', 3, '1 and 2'],
  ]) {
    const l = note(events);
    assert.equal(l.length, 1, events);
    assert.ok(l[0].includes(`charge ${alone} is then a third-degree felony`), l[0]);
    assert.ok(l[0].includes(`charges ${pair} are then third-degree felonies`), l[0]);
    assert.doesNotMatch(l[0], /one of charges|another one/);
  }
  /* From three drives, with two charges from one of them, no list of charges is right for every order of sentencing. */
  for (const events of ['ABCA', 'AABC', 'BCAA'])
    assert.match(note(events)[0], /every count of a later drive is then a third-degree felony/, events);
  /* One charge for each drive: the sentence is the old one. */
  assert.match(note('AB')[0], /one of charges 1 and 2 is then a third-degree felony/);
  assert.equal(note('AB')[0], note('BA')[0]);
});

test('a ruled minimum says so where nobody entered whether notice was given', async () => {
  const BLANK = /Whether notice was given is not entered, and without it this minimum may not be imposed\./;
  for (const [given, re] of [
    ['', assert.match],
    ['yes', assert.doesNotMatch],
    ['no', assert.doesNotMatch],
  ]) {
    const state = put([[ROBBERY]], { ruled: { violent: 'two' }, given }),
      on = await read(state),
      all = await everywhere(state);
    for (const k of ['Case', 'Court view', 'Charge detail 1', 'Short report', 'Full report'])
      re(on[k], BLANK, `${k} ${given}`);
    re(all.plea, BLANK, given);
    re(all.client, /Ask your lawyer whether that happened/, given);
  }
});
test('the sheet before a report gives the ruled figures among its figures', async () => {
  const state = put([[ROBBERY]], { ruled: { violent: 'two' } }),
    on = await read(state),
    sheets = Object.keys(on).filter(k => /^Before/.test(k) && /25 years/.test(on[k]));
  assert.ok(sheets.length, Object.keys(on).join(', '));
  for (const k of sheets) {
    assert.match(on[k], /as the court ruled \(§ 9714\).{0,20}50 years or more/, k);
    assert.doesNotMatch(on[k], /A fact can bring other figures[^.]*as the court ruled/, k);
  }
});
test('the sentence on one term for an episode counts the episodes that are named', () => {
  const l = [
    [ASSAULT, { ...GROWN, event: 'A' }],
    [ROBBERY, {}],
    [THREATENS, { event: 'B' }],
  ];
  /* Two episodes are named, and the charge without a letter can belong to either. Two of the three carry a term. The minimum of the one without it is open, § 9714(a)(2), so the total one after another is a figure “or more”. */
  for (const order of orders(l)) {
    const state = put(order, { ruled: { violent: 'two' } });
    for (const v of views(state)) assert.equal(v.min.text, '25 years on two of charges 1, 2 and 3, open on the other');
    const r = line(state, 'minimum', /as the court ruled/);
    assert.deepEqual(ends(r), ['25 years', '50 years or more']);
    assert.match(r.once, /it is counted once for each episode\./);
  }
});
test('a charge names only the section that brings its figure', async () => {
  const on = await read(put([[MURDER, GROWN]], { prs: '3', ruled: { violent: 'one' } }));
  /* Life comes from § 9715 alone. Section 9714 has 10 years here. */
  assert.match(on.Case, /Mandatory 10 years, or Life under § 9715 /);
  assert.doesNotMatch(on.Case, /[Ll]ife under § 9715; § 9714/);
});
test('the window on what a newer version changed keeps the ordinary minimum beside the ruled one', async () => {
  const { shownBy } = await server.ssrLoadModule('/src/app/saved.js'),
    says = (id, o) => shownBy(put([[id, GROWN]], o)).charged.counts[0].says.minimum;
  /* The window compares the ordinary minimum of the two versions, which is none for a robbery and 10 years for IDSI with a child. */
  assert.equal(says(ROBBERY, { ruled: { violent: 'two' } }), 'None found, or 25 years as the court ruled');
  assert.equal(says(IDSI, { ruled: { violent: 'two' } }), '10 years, or 25 years as the court ruled');
  assert.equal(says(IDSI), '10 years');
});

/* ---- the second reading ---- */
test('a comparison names each ruling once for each side, and what its minimum still needs', async () => {
  /* IDSI has 25 years and 50 under § 9718.2. The assault adds 10 years under § 9714 and keeps its maximum of 20. So as charged the minimum counts both rulings and the maximum counts one of them. */
  const SEXUAL = 'one earlier listed sexual offense, as the court ruled (§ 9718.2)',
    VIOLENT = 'one earlier crime of violence, as the court ruled (§ 9714)',
    of = given =>
      put([[IDSI], [ASSAULT, GROWN]], {
        ruled: { violent: 'one', sexual: 'one' },
        sexual: 'some',
        given,
        offer: [[IDSI]],
      }),
    c = M.compareView(of('yes'));
  assert.deepEqual(c.counts, [
    `The maximum and the mandatory minimum as charged count ${VIOLENT}, and ${SEXUAL}.`,
    `The maximum and the mandatory minimum with the offer count ${SEXUAL}.`,
  ]);
  /* The minimum leads on this page, so the page says when notice is missing. */
  for (const [given, last] of [
    ['', 'Whether notice was given is not entered, and without it this minimum may not be imposed.'],
    ['no', 'Notice is entered as not given, and without it this minimum may not be imposed.'],
  ]) {
    assert.equal(M.compareView(of(given)).counts.at(-1), last);
  }
  const [, sheet] = Object.entries(await read(of('no'))).find(([k]) => k === 'Comparison');
  assert.match(sheet, /Notice is entered as not given, and without it this minimum may not be imposed\./);
  /* Murder of the third degree has 40 years by itself, and twice the 10 years of § 9714 is 20. Which of the two holds is open, on this page as on the others. */
  const OPEN =
      'Section 9714(a.1) sets a maximum of twice that minimum, 20 years. Whether the ordinary 40 years stay open under § 9714(e) is not settled.',
    beside = (l, offer) =>
      M.compareView(put(l, { ruled: { violent: 'one' }, offer })).counts.filter(t => /9714\(a\.1\)/.test(t));
  assert.deepEqual(beside([[MURDER, GROWN], [ROBBERY]], [[MURDER, GROWN]]), ['Charge 1: ' + OPEN]);
  assert.deepEqual(beside([[ROBBERY], [MURDER, GROWN]], [[ROBBERY]]), ['Charge 2 as charged: ' + OPEN]);
  assert.deepEqual(beside([[ROBBERY], [ASSAULT, GROWN]], [[ROBBERY]]), []);
  /* A ruling for one charge and an entered record for another are two answers, so each is told with its charge. */
  const two = M.compareView(
    put([[ROBBERY], [ASSAULT, GROWN]], {
      ruled: { violent: 'one' },
      on: { violent: ['c1', 'o1'] },
      list: TWO,
      offer: [[ROBBERY]],
    }),
  ).counts.join(' ');
  assert.match(two, /as the court ruled \(charge 1, § 9714\), and two or more .*, as entered \(charge 2, § 9714\)/);
});
test('the maximum that goes with a ruled minimum is named beside a longer one that is only open', async () => {
  const most = (id, ruled) => M.maxLine(views(put([[id, GROWN]], { ruled }))[0]);
  /* Murder of the third degree: 40 years, 50 or more with two strikes, and life under § 9715 for an earlier murder, which nobody has entered. */
  assert.equal(most(MURDER, { violent: 'two' }), '40 years, or 50 years or more under § 9714, or life under § 9715');
  assert.match(
    (await read(put([[MURDER, GROWN]], { ruled: { violent: 'two' } }))).Case,
    /Max 40 years, or 50 years or more under § 9714, or life under § 9715/,
  );
  /* With one strike the 20 years are within the 40. */
  assert.equal(most(MURDER, { violent: 'one' }), '40 years, or life under § 9715');
  /* Two rulings with the same 25 and 50 years: the minimum and the maximum name one section. */
  const [v] = views(put([[IDSI]], { ruled: { violent: 'two', sexual: 'one' }, sexual: 'some' }));
  assert.match(v.min.cite, /§ 9718\.2/);
  assert.equal(M.maxLine(v), '20 years, or 50 years or more under § 9718.2');
  assert.equal(most(ROBBERY, { violent: 'two' }), '20 years, or 50 years or more under § 9714');
});
test('a term that only one of several charges can carry stands once on the first page of a report, which keeps the figures', async () => {
  for (const l of orders([[ASSAULT, GROWN], [IDSI]])) {
    const [first] = await pages('short', put(l, { ruled: { violent: 'two' } }));
    assert.doesNotMatch(first, /The figures are on page 2/);
    assert.match(first, /With two or more earlier crimes of violence, as the court ruled \(§ 9714\)/);
    assert.equal(first.split('as the court ruled').length - 1, 1);
    /* What each charge has by itself is called that: none for the assault, and 10 years for a victim under 16. */
    assert.match(first, /None found otherwise/);
    assert.match(first, /10 years otherwise/);
  }
});
test('the 50 years of § 9718.2(b) are never told as the longest sentence, and a required life sentence leaves no doubt', async () => {
  const LIMIT = 'With a minimum of 25 years the maximum is 50',
    /* The app has always said it with the maximum: § 9718.2(d) does not rule out a longer sentence. The minimum says the same. */
    OPEN = LIMIT + ', but § 9718.2(d) does not rule out a longer sentence.';
  /* Rape of a child with serious injury has life by itself, and rape of a grown person has 20 years. */
  const RULED = { ruled: { sexual: 'one' }, sexual: 'some' };
  for (const [id, facts, o] of [
    [RAPED_CHILD, {}, RULED],
    [RAPED_CHILD, {}, { sexual: '' }],
    [RAPE, GROWN, RULED],
  ]) {
    const state = put([[id, facts]], o),
      on = await read(state),
      all = await everywhere(state);
    for (const k of ['Case', 'Court view', 'Charge detail 1', 'Short report', 'Full report']) {
      assert.ok(on[k].includes(OPEN), k);
      assert.ok(!on[k].includes(LIMIT + '.'), k);
    }
    assert.ok(all.plea.includes(OPEN));
    assert.doesNotMatch(all.client, /the longest sentence is 50/);
    assert.match(all.client, o.ruled ? /25 years\. The judge has ruled that this applies\./ : /must prove the earlier/);
  }
  /* § 9714 keeps its own words. */
  const other = await everywhere(put([[ROBBERY]], { ruled: { violent: 'two' } }));
  assert.match(other.client, /The judge has ruled that this applies\. The longest sentence is then twice as long\./);
  /* Life is required for the death, so no second maximum competes with it. For murder of the third degree the 20 years beside 40 leave the question open. */
  const doubt = (id, violent) =>
    views(put([[id, GROWN]], { ruled: { violent } }))[0].min.notes.some(n =>
      /No decision was found on which controls/.test(n.text),
    );
  assert.equal(doubt(WEAPON, 'one'), false);
  assert.equal(doubt(WEAPON, 'two'), false);
  assert.equal(doubt(MURDER, 'one'), true);
});
test('the range beside a ruled minimum is called the ordinary one in the totals too', async () => {
  const ORDINARY = 'Ordinary guideline range for the minimum',
    label = o => row(M.caseView(put([[ROBBERY], [THEFT]], o)), 'range').label,
    ruled = { ruled: { violent: 'two' }, on: { violent: ['c1'] } },
    on = await read(put([[ROBBERY], [THEFT]], ruled));
  /* 72 to 84 months is the cell of the robbery at 20 and 2. It counts no ruling, and the 25 years beside it do. */
  assert.equal(label(ruled), ORDINARY);
  for (const k of Object.keys(on).filter(k => /^(Case|Court view|Before the (short|full) report)$/.test(k)))
    assert.match(on[k], /Ordinary guideline range for the minimum (?:Concurrent )?72 to 84 months/, k);
  /* Without a ruling, and where the charge has the same 10 years in any case, it keeps its name. */
  assert.equal(label({}), 'Guideline range for the minimum');
  assert.equal(
    row(M.caseView(put([[IDSI]], { ruled: { violent: 'one' } })), 'range').label,
    'Guideline range for the minimum',
  );
});
test('a conflict speaks for its own section and not for a ruling under the other one', () => {
  const told = (l, ruled) =>
      M.caseView(put(l, { ruled }))
        .notes.concat(views(put(l, { ruled })).flatMap(v => v.alerts || []))
        .map(n => n.text)
        .filter(t => /^Conflicting history/.test(t)),
    both = { violent: 'two', sexual: 'one' };
  /* No earlier sexual offense is entered, so the ruling under § 9718.2 is held back. The 25 years and the 50 or more of § 9714 stand. */
  for (const l of [[[RAPE, GROWN]], [[RAPE, GROWN], [ROBBERY]], [[ROBBERY], [RAPE, GROWN]]]) {
    const texts = told(l, both);
    assert.ok(texts.length);
    for (const t of texts) {
      assert.match(t, /No repeat-offender figure or total under § 9718\.2 is available for /);
      assert.match(t, /If the ruling stands, .* may be too low\./);
    }
    assert.ok(views(put(l, { ruled: both })).some(v => /25 years/.test(v.min.text)));
  }
});
test('two charges with the same figures are told apart by their facts, so an example does not follow the typing', () => {
  /* Assaults on three people in one episode and on two in another have the same figures. The example has to name the same people each time. */
  const A = age => [ASSAULT, { victimAge: age, defendantAge: '30', event: 'A' }],
    B = age => [ASSAULT, { victimAge: age, defendantAge: '30', event: 'B' }],
    l = [A('30'), A('40'), A('50'), B('30'), B('40'), [IDSI, { event: 'B' }]],
    people = order =>
      line(put(order, { ruled: { violent: 'two' } }), 'minimum', /as the court ruled/)
        .turn.match(/charges \d+ and \d+/g)
        .map(t =>
          t
            .match(/\d+/g)
            .map(n => `${order[n - 1][0]} ${order[n - 1][1].victimAge || ''} ${order[n - 1][1].event}`)
            .sort()
            .join(' and '),
        );
  const want = people(l);
  assert.equal(want.length, 2);
  for (const order of [[...l].reverse(), [l[1], l[2], l[0], l[4], l[3], l[5]], [l[5], l[2], l[4], l[0], l[3], l[1]]])
    assert.deepEqual(people(order), want);
});
test('of three drives the lower grade of a later one is told first, whichever drive was entered first', () => {
  /* A second offense that comes after one more is a third, a felony of the third degree. After two more it is a fourth, a felony of the second degree. 75 Pa.C.S. § 3803(b)(4). */
  for (const events of orders(['A', 'B', 'C'])) {
    const l = M.caseView(put(events.map(event => [DUI, { event }])))
      .notes.map(n => n.text)
      .filter(t => /sentenced first counts/.test(t));
    assert.equal(l.length, 1);
    assert.match(
      l[0],
      /one of charges 1, 2 and 3 is then a third-degree felony and another one is then a second-degree felony\./,
      events.join(''),
    );
  }
});
