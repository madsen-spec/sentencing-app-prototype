/* Item 2 of the repair list of December 26, 2026 [D03, D04, D05, D19, F2-11]. Results that the answers or a ruling already establish apply together, and every figure of one result rests on the same facts.
   The case: aggravated assault with serious bodily injury, a second DUI at the highest rate, and a retail theft, all sentenced together, with no merger. Worked out by hand from the statutes:
     assault, 18 Pa.C.S. §§ 1101(1.1) or (2), 1103(1): up to 20 years, up to $25,000. After two or more earlier crimes of violence, 42 Pa.C.S. § 9714(a)(2), (a.1): at least 25 years and a maximum of twice that, 50 years
     DUI, second offense, 75 Pa.C.S. §§ 3803(b)(4), 3804(c)(2), 18 Pa.C.S. §§ 1101(4), 1104(1): at least 90 days, up to 5 years, $1,500 to $10,000
       after a conviction under § 3802(h)(1), DUI after diversion, 75 Pa.C.S. §§ 3803(b)(4.1)(i.1), 3804(c)(3), 3806(b)(4), 18 Pa.C.S. §§ 1101(3), 1103(3): at least 1 year, up to 7 years, $2,500 to $15,000
       either way the DUI runs after every other sentence, § 3804(c.2)
     theft, 18 Pa.C.S. §§ 1101(3), (8), 1103(3): up to 7 years, up to $15,000, or twice what the person gained if that is more
   So with both increases the least is 25 + 1 = 26 years, whichever way the other two run. The most is 50 + 7 = 57 years with the theft inside the assault and 50 + 7 + 7 = 64 years in sequence.
   The fines add up to 25,000 + 15,000 + 15,000 = $55,000, or with a proven gain of $8,000 to 25,000 + 15,000 + 16,000 = $56,000.
   The 50 years go with a minimum of 25. A court may impose more, § 9714(e), Commonwealth v. Lane, 941 A.2d 34 (Pa. Super. 2008) (en banc), so neither 50 nor any total that holds it is a ceiling. */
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
  done,
} from './review/kit.mjs';
test.after(done);
const Spoken = await server.ssrLoadModule('/src/app/spoken.js'),
  { blankHistory } = await server.ssrLoadModule('/src/engine/history.mjs'),
  ASSAULT = 98,
  DUI = 2034,
  THEFT = 595,
  RAPE = 244,
  BURGLARY = 393,
  OFFENSE = '2026-08-12';
const cite = id => list.find(e => e.id === id);
test('the lines these tests stand on are the ones they name', () => {
  for (const [id, section, cls] of [
    [ASSAULT, '18 Pa.C.S. § 2702(a)(1)', 'F-1'],
    [DUI, '75 Pa.C.S. § 3802(c)', 'M-1'],
    [THEFT, '18 Pa.C.S. § 3929(a)(1)', 'F-3'],
    [RAPE, '18 Pa.C.S. § 3121(a)(1)', 'F-1'],
    [BURGLARY, '18 Pa.C.S. § 3502(a)(1)(i)', 'F-1'],
  ]) {
    assert.equal(cite(id).cite, section);
    assert.equal(cite(id).cls, cls);
  }
  assert.match(cite(DUI).desc, /2nd off/);
});

/* The earlier DUI after diversion: its program was completed on June 15, 2021, less than ten years before the new offense. */
const AFTER = {
    id: 'd1',
    kind: 'dui',
    what: 'h1',
    state: 'pa',
    offense: '2026-01-05',
    completed: '2021-06-15',
    convicted: '2026-04-14',
    sentenced: '2026-04-14',
    seen: 'yes',
  },
  /* An ordinary earlier DUI conviction inside ten years. */
  PLAIN = {
    id: 'd1',
    kind: 'dui',
    what: 'dui',
    state: 'pa',
    offense: '2019-03-02',
    convicted: '2019-09-10',
    sentenced: '2019-11-05',
    seen: 'yes',
  },
  THREE = { a: [ASSAULT], d: [DUI], t: [THEFT] },
  /* ruling: what the court ruled on crimes of violence. violent: the answer. earlier: the entered DUI matters. gain: the proven gain, or { gain, gainStatus }. order: the charges, by letter. */
  combined = ({
    ruling = 'two',
    violent = 'some',
    earlier = [AFTER],
    gain,
    order = 'adt',
    facts = {},
    ...more
  } = {}) => {
    const h = blankHistory(),
      g = gain === undefined ? {} : typeof gain === 'string' ? { gain, gainStatus: 'proven' } : gain;
    return caseOf(
      [...order].map(k => charge(THREE[k][0], { ...(k === 't' && g), ...(k === 'a' && facts) })),
      {
        dates: { offense: OFFENSE },
        history: {
          ...h,
          violent,
          dui: earlier ? (earlier.length ? 'some' : 'none') : '',
          list: earlier || [],
          ruling: { ...h.ruling, violent: ruling },
          notice: { ...h.notice, violent: 'yes' },
        },
        ...more,
      },
    );
  },
  view = o => M.caseView(o && o.charges ? o : combined(o));
/* The lines of one total, as they are read: [name, figure]. */
const linesFor = (v, key) => {
    const r = row(v, key);
    return r ? M.linesOf(r).map(a => ({ name: flat(a.name), says: flat(M.altText(a)), a })) : [];
  },
  /* The lines whose name holds every one of these words, and none of those after “not”. */
  named = (v, key, has, not = []) =>
    linesFor(v, key).filter(l => has.every(t => l.name.includes(t)) && !not.some(t => l.name.includes(t))),
  says = (v, key, has, not) => named(v, key, has, not).map(l => l.says),
  STRIKES = 'crimes of violence',
  H1 = '§ 3802(h)(1)',
  GAIN = 'proven gain';

/* ---- D03: the two increases together ---- */
test('a two-strike ruling and a DUI after diversion, both established: 26 years at least, 57 or 64 years at most, whatever the order of the charges', () => {
  for (const order of ['adt', 'atd', 'dat', 'dta', 'tad', 'tda']) {
    const v = view({ order });
    assert.deepEqual(says(v, 'minimum', [STRIKES, H1]), ['26 years'], order);
    /* Corrected by hand on December 27, 2026, for accepted decision A02: the figures are the same, and a maximum that is only the pair of a mandatory minimum now reads “or more”, because it is no limit. */
    assert.deepEqual(
      says(v, 'maximum', [STRIKES, H1]),
      ['57 years or more concurrent, 64 years or more consecutive'],
      order,
    );
    /* The one that applies everything established is read first. */
    for (const key of ['minimum', 'maximum'])
      assert.match(linesFor(v, key)[0].name, /crimes of violence.*§ 3802\(h\)\(1\)/);
  }
});
test('each increase by itself keeps its own figures and says that it stands alone, and the ordinary ones stay the ordinary ones', () => {
  const v = view();
  assert.deepEqual(says(v, 'minimum', [STRIKES], [H1]), ['25 years concurrent, 25 years plus 90 days consecutive']);
  assert.deepEqual(says(v, 'maximum', [STRIKES], [H1]), ['50 years or more concurrent, 62 years or more consecutive']);
  assert.deepEqual(says(v, 'minimum', [H1], [STRIKES, 'victim']), ['1 year']);
  assert.deepEqual(says(v, 'maximum', [H1], [STRIKES]), ['27 years concurrent, 34 years consecutive']);
  for (const key of ['minimum', 'maximum'])
    for (const [has, not] of [
      [STRIKES, H1],
      [H1, STRIKES],
    ])
      assert.match(named(v, key, [has], [not, 'victim'])[0].name, / alone/, key + ', ' + has);
  assert.deepEqual(says(v, 'maximum', ['Ordinary maximum']), ['20 years concurrent, 32 years consecutive']);
  assert.deepEqual(says(v, 'minimum', ['Mandatory minimum otherwise']), ['90 days']);
});
test('with an ordinary earlier DUI in place of the one after diversion nothing is added to the DUI', () => {
  const v = view({ earlier: [PLAIN] });
  assert.deepEqual(says(v, 'minimum', [STRIKES], ['victim']), [
    '25 years concurrent, 25 years plus 90 days consecutive',
  ]);
  assert.deepEqual(says(v, 'maximum', [STRIKES]), ['50 years or more concurrent, 62 years or more consecutive']);
  for (const key of ['minimum', 'maximum', 'fine', 'range']) assert.deepEqual(named(v, key, [H1]), [], key);
  assert.ok(!/ alone/.test(named(v, 'maximum', [STRIKES])[0].name), 'only one result is established');
  assert.doesNotMatch(JSON.stringify(v.totals.rows), /26 years|57 years|64 years/);
});
test('the guideline range of the combined result rests on the same two facts as its minimum', () => {
  const v = view(),
    [l, ...rest] = named(v, 'range', [STRIKES, H1], ['victim']);
  assert.ok(l && !rest.length, 'one combined range');
  /* 25 years on the assault, and on the DUI 16 to 22 months at score 13 and record score 1, which has to follow. */
  assert.match(l.says, /^316 to 322 months .*with OGS 13, or 320 to 326 months .*with OGS 14/);
  assert.ok(!/^(?:48|64) to/.test(l.says));
  /* Which gravity score the raised DUI has is an open question (13 or 14), so its range is never the last word. The first line that rests on it says so. */
  for (const o of [{}, { ruling: '', violent: 'none' }]) {
    const { a } = named(view(o), 'range', [H1])[0];
    /* Corrected by hand on December 27, 2026, for accepted decision A04. */
    assert.match(
      a.gaps.join(' '),
      /Neither is an adopted score\. OGS 13 is .*\. OGS 14 adds the point for a later offense\./,
    );
  }
});
test('no figure of the ordinary second offense stands beside the raised DUI', () => {
  for (const o of [{}, { ruling: '', violent: 'none' }, { gain: '8000' }, { ruling: '', violent: '' }]) {
    const v = view(o);
    for (const key of ['minimum', 'maximum', 'fine'])
      for (const l of named(v, key, [H1])) {
        assert.doesNotMatch(l.says, /90 days/, l.name);
        assert.doesNotMatch(l.says, /\$1,500/, l.name);
      }
  }
});

/* ---- D19: the fines ---- */
test('the fines: every established increase is in the total, to the cent', () => {
  for (const [gain, both, gainOnly] of [
    ['8000', '$2,500 to $56,000', '$1,500 to $51,000'],
    ['7500', '$2,500 to $55,000', null],
    ['7500.01', '$2,500 to $55,000.02', '$1,500 to $50,000.02'],
    [undefined, '$2,500 to $55,000', null],
  ]) {
    const v = view({ gain });
    assert.equal(linesFor(v, 'fine')[0].says, '$1,500 to $50,000', 'the ordinary fine with a gain of ' + gain);
    if (gainOnly) {
      assert.deepEqual(says(v, 'fine', [H1, GAIN]), [both], gain);
      assert.deepEqual(says(v, 'fine', [H1], [GAIN]), ['$2,500 to $55,000'], gain);
      assert.deepEqual(says(v, 'fine', [GAIN], [H1]), [gainOnly], gain);
    } else {
      assert.deepEqual(says(v, 'fine', [H1], ['gain of more']), [both], String(gain));
      assert.deepEqual(named(v, 'fine', [GAIN], ['gain of more']), [], String(gain));
    }
    /* The ruling on crimes of violence changes no fine, so it is in no name there. */
    assert.deepEqual(named(v, 'fine', [STRIKES]), []);
  }
  const plain = view({ earlier: [PLAIN], gain: '8000' });
  assert.deepEqual(says(plain, 'fine', [GAIN]), ['$1,500 to $51,000']);
});
test('a claimed gain and the value of the goods raise nothing that is called established', () => {
  const v = view({ gain: { gain: '8000', gainStatus: 'claimed' } });
  for (const l of linesFor(v, 'fine').filter(l => /\$56,000/.test(l.says))) assert.match(l.name, /if it is proven/);
  assert.ok(linesFor(v, 'fine').some(l => l.says === '$2,500 to $55,000'));
  for (const l of linesFor(view(), 'fine')) assert.doesNotMatch(l.says, /\$56,000/);
});

/* ---- D05: a fact that is still open stands on what is established ---- */
test('an open age of the victim is worked out with the DUI that was entered, not with the ordinary one', () => {
  const v = view({ ruling: '', violent: 'none' });
  /* 42 Pa.C.S. § 9718(a): 5 years for a victim under 13, 2 years under 16. § 9717(a): 2 years for a victim over 60. The DUI year follows each of them. */
  for (const [who, sum] of [
    ['under 13', '6 years'],
    ['13 to 15', '3 years'],
    ['over 60', '3 years'],
  ])
    assert.deepEqual(says(v, 'minimum', [who, H1]), [sum], who);
  assert.deepEqual(says(v, 'minimum', ['victim'], [H1]), [], 'no age is added to the ordinary DUI');
  assert.deepEqual(says(v, 'minimum', [H1], ['victim']), ['1 year']);
});
test('a fact that is open is never called established: without the day of the sentence the raised DUI stays a question beside the ruling', () => {
  const v = view({ earlier: [{ ...AFTER, sentenced: '' }] }),
    lines = linesFor(v, 'minimum');
  assert.match(lines[0].name, /crimes of violence/);
  assert.doesNotMatch(lines[0].name, /3802\(h\)\(1\)/);
  assert.equal(lines[0].says, '25 years concurrent, 25 years plus 90 days consecutive');
  const open = named(v, 'minimum', [H1, STRIKES]);
  assert.equal(open.length, 1);
  assert.equal(open[0].says, '26 years');
  assert.equal(open[0].a.status, 'open');
  assert.ok(lines.indexOf(lines.find(l => l.name === open[0].name)) > lines.findIndex(l => /otherwise/.test(l.name)));
  assert.doesNotMatch(open[0].name, /3802\(h\)\(1\) conviction, as entered/);
});
test('two minimums on one count are not added, and one that reaches a second count is', () => {
  /* One earlier conviction under each statute, rape and burglary in one episode. Rape: the longer of 10 years, § 9714(a)(1), and 25 years, § 9718.2(a)(1). Burglary: 10 years, Commonwealth v. Fields, 107 A.3d 738 (Pa. 2014). So 25 years together, 35 in sequence, and 50 or 70 at most. */
  const h = blankHistory(),
    earlier = (kind, id) => ({
      id,
      kind,
      how: 'conviction',
      listed: 'yes',
      offense: '2018-01-02',
      convicted: '2019-02-02',
      sentenced: '2019-03-05',
      confined: 'yes',
      released: '2024-01-10',
      event: 'B',
    }),
    of = ids =>
      M.caseView(
        caseOf(
          ids.map(id => charge(id, { event: 'A' })),
          {
            prs: '0',
            dates: { offense: '2025-03-15' },
            history: {
              ...h,
              violent: 'some',
              sexual: 'some',
              dui: 'none',
              list: [earlier('violent', 'v1'), earlier('sexual', 's1')],
              ruling: { ...h.ruling, violent: 'one', sexual: 'one' },
              notice: { ...h.notice, violent: 'yes', sexual: 'yes' },
            },
          },
        ),
      );
  for (const ids of [
    [RAPE, BURGLARY],
    [BURGLARY, RAPE],
  ]) {
    const v = of(ids),
      SEX = 'listed sexual offense',
      ONE = 'earlier crime of violence';
    assert.deepEqual(says(v, 'minimum', [ONE, SEX]), ['25 years concurrent, 35 years consecutive']);
    /* 20 years is the ordinary maximum of the burglary too, so only the earlier sexual offense moves this row. */
    assert.deepEqual(says(v, 'maximum', [SEX]), ['50 years or more concurrent, 70 years or more consecutive']);
    assert.deepEqual(named(v, 'maximum', [ONE]), []);
  }
  const alone = of([RAPE]);
  assert.ok(!linesFor(alone, 'minimum').some(l => /35 years/.test(l.says)));
  assert.equal(linesFor(alone, 'minimum')[0].says, '25 years');
});
test('the one 25-year term of an episode is counted once in the combined result too', () => {
  const two = event =>
    M.caseView({
      ...combined(),
      charges: [charge(ASSAULT, { event: 'A' }), charge(ASSAULT, { event }), charge(DUI)].map((c, i) => ({
        ...c,
        uid: 'c' + i,
      })),
    });
  /* One episode: 25 + 1 years, and 50 + 7 with the other assault inside, or 50 + 20 + 7. Commonwealth v. McClintic, 909 A.2d 1241 (Pa. 2006). The minimum of the assault without the term is open, so 26 one after another is a figure “or more”. */
  assert.deepEqual(says(two('A'), 'minimum', [STRIKES, H1]), ['26 years concurrent, 26 years or more consecutive']);
  assert.deepEqual(says(two('A'), 'maximum', [STRIKES, H1]), [
    '57 years or more concurrent, 77 years or more consecutive',
  ]);
  /* Two episodes: each has its own term. */
  assert.deepEqual(says(two('B'), 'minimum', [STRIKES, H1]), ['26 years concurrent, 51 years consecutive']);
  assert.deepEqual(says(two('B'), 'maximum', [STRIKES, H1]), [
    '57 years or more concurrent, 107 years or more consecutive',
  ]);
});
/* Changed December 27, 2026, finding D14: nobody entered one drive, so a sentence on each comes first, and one sentence is the other result. */
test('separate sentences for two DUI counts are worked out with the raised DUI as well', () => {
  const v = M.caseView({
    ...combined({ ruling: '', violent: 'none' }),
    charges: [charge(DUI), charge(DUI)].map((c, i) => ({ ...c, uid: 'c' + i })),
  });
  /* 75 Pa.C.S. § 3804(c.2): the second one follows the first, so 7 + 7 and 1 + 1 either way. */
  assert.deepEqual(says(v, 'maximum', [H1], ['one sentence', 'as an earlier offense']), ['14 years']);
  assert.deepEqual(says(v, 'minimum', [H1], ['one sentence', 'as an earlier offense']), ['2 years']);
  assert.deepEqual(says(v, 'maximum', ['one sentence', H1]), ['7 years']);
});
test('an answer taken back takes the combined result with it', () => {
  const v = view(),
    print = s => JSON.stringify(M.caseView(s).totals.rows);
  assert.match(JSON.stringify(v.totals.rows), /57 years/);
  for (const o of [{ ruling: '', violent: 'none' }, { earlier: [PLAIN] }]) {
    const c = combined(o);
    assert.doesNotMatch(print(c), /57 years|64 years|26 years"/, JSON.stringify(o));
  }
  assert.equal(print(combined()), print(combined()));
});

/* ---- every surface ---- */
test('the combined figures are on every page that carries the totals, and none adds up the wrong pair', async () => {
  const c = combined({ gain: '8000' }),
    said = await everywhere(c);
  for (const w of ['totals', 'plea', 'short', 'full', 'client']) {
    assert.match(said[w], /64 years/, `${w}: 64 years`);
    if (w !== 'plea') assert.match(said[w], /57 years/, `${w}: 57 years`);
    if (w !== 'plea') assert.match(said[w], /26 years/, `${w}: 26 years`);
    if (w !== 'plea') assert.match(said[w], /\$56,000/, `${w}: $56,000`);
  }
  const speech = flat(Spoken.sayTotals(M.caseView(c)));
  assert.match(speech, /57 years or more concurrent, 64 years or more consecutive/);
  assert.match(speech, /26 years/);
  /* 25 years plus 90 days is right only without the raised DUI, and 62 years only with the ordinary one. */
  for (const [w, words] of Object.entries(said))
    for (const m of words.matchAll(/26 years (?:plus|and) 90 days|\b(?:69|71) years/g))
      assert.fail(`${w} says ${m[0]}`);
});
test('the lawyer reports print the combined result first, whole and in both orders', async () => {
  for (const kind of ['short', 'full']) {
    const p = (await pages(kind, combined({ gain: '8000' }))).join(' ').replace(/\s+/g, ' '),
      from = p.search(/With two or more earlier crimes of violence[^.]*? and an earlier § 3802\(h\)\(1\) conviction/);
    assert.ok(from > 0, kind + ' names the combined result');
    const block = p.slice(from, from + 700);
    assert.match(
      block,
      /Concurrent .*?26 years 57 years or more \$2,500 to \$56,000 Consecutive .*?64 years or more/,
      kind,
    );
    assert.ok(from < p.search(/Otherwise concurrent/), kind + ': before the ordinary figures');
    assert.ok(from < p.search(/crimes of violence alone/), kind + ': before the results that stand alone');
  }
});
test('the plea page has the combined total, and says of every other one what it leaves out', () => {
  const v = M.caseView(combined({ dates: { offense: OFFENSE, hearing: '2027-01-20' } })),
    words = flat(JSON.stringify(Plea.plea(v)));
  assert.match(words, /64 years or more if [^"]*crimes of violence[^"]*§ 3802\(h\)\(1\)/);
  assert.match(words, /62 years or more if only this is so/);
  assert.match(words, /34 years if only this is so/);
});

/* ---- D04: 50 years goes with a minimum of 25 ---- */
test('50 years is the maximum that goes with a minimum of 25, never the longest that the law allows', async () => {
  const v = view(),
    s = v.totals.scenarios.find(x => x.id === 'violent-two');
  /* Corrected by hand on December 27, 2026: the words of accepted decision A02 say the same. */
  assert.match(
    flat(s.also.text),
    /^With two qualifying priors, 25 to 50 years illustrates one term\. A longer sentence may be possible\. Life requires a separate decision\./,
  );
  assert.match(flat(s.also.text), /life .*without parole/i);
  assert.match(flat(s.also.text), /public safety|protect the public/i);
  for (const l of linesFor(v, 'maximum')
    .filter(l => /\b(?:50|57|62|64) years/.test(l.says))
    .slice(0, 1))
    assert.match(flat(l.a.gaps.join(' ')), /longer sentence may be possible/i, l.name);
  const said = await everywhere(combined({ earlier: [PLAIN] }));
  for (const w of ['totals', 'plea', 'short', 'full']) assert.match(said[w], /longer sentence may be possible/i, w);
  assert.match(said.client, /only one example of such a sentence\. A longer sentence may be possible/i);
  nowhere(said, /(?:never|no) (?:more|longer) than 50 years|50 years is the (?:most|limit)/i, '50 years as a cap');
});
test('a listed sexual offense after one: the same pair, its own section, and no life option from the other statute', () => {
  const h = blankHistory(),
    v = M.caseView(
      caseOf([charge(RAPE)], {
        prs: '0',
        dates: { offense: OFFENSE },
        history: { ...h, violent: 'none', sexual: 'some', dui: 'none', ruling: { ...h.ruling, sexual: 'one' } },
      }),
    ),
    s = v.totals.scenarios.find(x => x.id === 'sexual-one');
  assert.match(flat(s.also.text), /25 to 50 years illustrates one term\. A longer sentence may be possible\./);
  assert.match(flat(s.also.text), /9718\.2\(d\)/);
  assert.doesNotMatch(flat(s.also.text), /life|Lane|9714/i);
});

/* ---- D05: the first page of the client summary ---- */
const front = async c => {
  const p = (await pages('client', c))[0],
    at = p.indexOf('The numbers in short');
  assert.ok(at > 0, 'the numbers are on the first page');
  assert.match(p.slice(0, at), /Before you sign anything .*what every minimum and maximum could be/);
  return p.slice(at);
};
test('the client’s first page works from one set of facts: the entered DUI is in every figure beside the ordinary ones', async () => {
  const p = await front(combined({ ruling: '', violent: 'none' }));
  assert.match(p, /27 years/);
  assert.match(p, /34 years/);
  assert.match(p, /\b1 year\b/, 'the year that the raised DUI requires');
  assert.match(p, /\b6 years\b/, 'with a victim under 13: 5 years and the year after it');
  assert.doesNotMatch(p, /5 years plus 90 days/);
});
test('the client’s first page with both increases: 26 years, 57 and 64 years, and 90 days only where the ordinary DUI is meant', async () => {
  const p = await front(combined());
  for (const re of [/26 years/, /57 years/, /64 years/]) assert.match(p, re);
  /* No figure of a result that leaves the other one out. */
  assert.doesNotMatch(p, /25 years plus 90 days|\b62 years|\b34 years|\b27 years/);
  /* The ordinary second-offense floor is on the page once, in the line that says so, and never as what the law requires here. */
  assert.match(p, /26 years 26 years In the ordinary calculation 90 days 90 days/);
  assert.equal(p.match(/90 days/g).length, 2);
  assert.match(p, /26 years is the least the law requires, not the time/);
});
test('the client’s first page says that nothing is settled before it gives a number, and what the raised DUI would bring', async () => {
  for (const c of [
    combined(),
    combined({ ruling: '', violent: '', earlier: null }),
    combined({ ruling: '', violent: 'none' }),
  ]) {
    const p = await front(c),
      first = p.search(/\d+ (?:years?|days)/),
      stop = p.search(/still being checked/);
    assert.ok(stop > 0 && stop < first, 'the warning comes before the first number');
    assert.match(p, /[Dd]o not decide whether to plead/);
    assert.match(p, /at least (?:1|one) year/i);
    assert.match(p, /up to (?:7|seven) years/i);
    assert.match(p, /merge/i);
    assert.match(p, /Your lawyer still has to check: .*Each can change a number above/);
  }
  /* No DUI after diversion to speak of: no sentence about one. */
  assert.doesNotMatch(await front(combined({ earlier: [PLAIN] })), /diversion/);
});
test('the client’s first page never calls 50 years the longest that the law allows', async () => {
  const p = await front(combined({ earlier: [PLAIN] }));
  assert.match(p, /50 years/);
  assert.match(p, /25-year minimum|minimum of 25 years/);
  assert.match(p, /life/i);
  assert.match(p, /not a limit|not the limit|could give (?:you )?more/i);
});
