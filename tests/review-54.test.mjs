/* The one 25-year term that a criminal episode brings after two earlier crimes of violence, 42 Pa.C.S. § 9714(a)(2); Commonwealth v. McClintic, 909 A.2d 1241 (Pa. 2006). The totals gave it to the count with the shortest maximum and, where two were equal, to the one that was typed first. So the same facts came to 26 or 31 years, and to a maximum of 100 or 70, by the order of typing.
   Which count carries the term is a question for the attorney. The totals now show what the lowest and the highest way come to and pick none.
   Every figure here was added up by hand from the statutes: a term under § 9714(a)(2) is 25 to 50 years, and it replaces the count's own shorter minimum and its own maximum. */
import { test, assert, M, server, done, flat, charge, caseOf, everywhere } from './review/kit.mjs';
const { blankHistory } = await server.ssrLoadModule('/src/engine/history.mjs');
test.after(done);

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
  TWO = [crime('p1', '2008-04-01', 'A'), crime('p2', '2016-04-01', 'B', { strike: 'yes' })],
  /* The second one is a listed sexual offense too, § 9718.2. */
  SEXUAL = [...TWO, { ...crime('p2', '2016-04-01', 'B', { strike: 'yes' }), id: 'p3', kind: 'sexual' }],
  H1 = {
    id: 'd1',
    kind: 'dui',
    what: 'h1',
    state: 'pa',
    offense: '2024-01-05',
    completed: '2021-06-15',
    convicted: '2024-04-14',
    sentenced: '2024-04-14',
    seen: 'yes',
  },
  history = list => {
    const h = blankHistory(),
      has = k => (list.some(x => x.kind === k) ? 'some' : 'none');
    return {
      ...h,
      violent: has('violent'),
      sexual: has('sexual'),
      dui: has('dui'),
      list,
      notice: { ...h.notice, violent: 'yes', sexual: 'yes' },
    };
  };
/* The counts, each with its own maximum and its own mandatory minimum. */
const COUNTS = {
    assault: e => charge(98, { victimAge: '30', defendantAge: '30', event: e }), // § 2702(a)(1), F-1: 20 years, none
    child: e => charge(98, { victimAge: '12', defendantAge: '30', event: e }), // the same against a child of 12: 20 years, 5 years under § 9718(a)(2)
    burglary: e => charge(393, { event: e }), // § 3502(a)(1)(i), F-1: 20 years, none
    idsi: e => charge(262, { event: e }), // § 3123(a)(7), F-1: 20 years, 10 years under § 9718(a)(1)
    touching: e => charge(284, { event: e }), // § 3125(a)(7), F-2: 10 years, 5 years under § 9718(a)(1)
    dui: () => charge(2034), // § 3802(c), second offense
  },
  DATES = { offense: '2026-08-12', hearing: '', sentencing: '' },
  /* “assault A” is a count with a letter for its event. */
  view = (names, list) =>
    M.caseView(
      caseOf(
        names.map(n => {
          const [k, e = ''] = n.split(' ');
          return COUNTS[k](e);
        }),
        { prs: '3', dates: DATES, history: history(list) },
      ),
    ),
  orders = l =>
    l.length < 2 ? [l] : l.flatMap((x, i) => orders([...l.slice(0, i), ...l.slice(i + 1)]).map(p => [x, ...p])),
  scenario = (v, id) => v.totals.scenarios.find(s => s.id === id),
  both = r => [r.both || r.together, r.both || r.apart].map(flat),
  /* Every figure of the totals, without the numbers of the charges, which follow the order of typing. */
  figures = v =>
    v.totals.rows
      .flatMap(r =>
        M.linesOf(r).map(a =>
          (r.key + ' | ' + flat(a.name) + ' | ' + flat(M.altText(a))).replace(
            /charges? \d+(?:(?:, | and | or )\d+)*/g,
            'charge',
          ),
        ),
      )
      .sort();

test('the lines these tests stand on are the ones they name', () => {
  const v = view(
    ['assault', 'burglary', 'idsi', 'touching', 'dui'],
    [{ ...H1, what: 'dui', offense: '2018-03-02', convicted: '2018-09-10', sentenced: '2018-09-10', completed: '' }],
  );
  assert.deepEqual(
    v.views.map(x => [x.row.entry.cite.replace(/^\d+ Pa\.C\.S\. § /, ''), x.row.grade, x.info.limit.months]),
    [
      ['2702(a)(1)', 'F-1', 240],
      ['3502(a)(1)(i)', 'F-1', 240],
      ['3123(a)(7)', 'F-1', 240],
      ['3125(a)(7)', 'F-2', 120],
      ['3802(c)', 'M-1', 60],
    ],
  );
});
test('assault on a child of 12, burglary and a DUI after a § 3802(h)(1) conviction: 26 or 31 years in each of the six orders', () => {
  /* The DUI term runs after the others, § 3804(c.2). The line is a second offense: 90 days and up to 5 years, § 3804(c)(2). With the conviction under § 3802(h)(1) it is a third one: 1 year and up to 7 years, § 3804(c)(3).
     With the 25 on the assault its own 5 is inside: 25 + 0 + 1. With the 25 on the burglary the assault keeps its 5: 25 + 5 + 1. Together the longest controls and the DUI follows: 25 + 1.
     The count of the episode without the 25 has an open minimum, § 9714(a)(2), so the total one after another is a figure “or more”.
     The maximum is 50 + 20 + 7 either way. */
  const all = orders(['child', 'burglary', 'dui']).map(l => view(l, [...TWO, H1]));
  for (const v of all) {
    const of = key => v.totals.rows.find(r => r.key === key),
      first = key => M.linesOf(of(key)).find(a => /3802\(h\)\(1\)/.test(flat(a.name)));
    assert.equal(flat(M.altText(first('minimum'))), '26 years concurrent, 26 or 31 years or more consecutive');
    assert.equal(flat(M.altText(first('maximum'))), '57 years or more concurrent, 77 years or more consecutive');
    const s = scenario(v, 'together');
    assert.equal(both(s.minimum)[1], '25 or 30 years or more, plus 90 days');
    assert.deepEqual(both(s.maximum), ['50 years or more', '75 years or more']);
    /* And nothing else in the totals follows the order of typing. */
    assert.deepEqual(figures(v), figures(all[0]));
  }
});
test('assault and § 3123(a)(7): 25 or 35 years one after another, whichever was typed first', () => {
  /* The term on the assault leaves the other count its own 10: 25 + 10. On the other count it takes the place of the 10: 25 + 0. What § 9714 adds on the count without the term is open, so both are figures “or more”. The maximum is 50 + 20 both ways. */
  for (const l of orders(['assault', 'idsi'])) {
    const s = scenario(view(l, TWO), 'violent-two'),
      at = k => 1 + l.indexOf(k);
    assert.deepEqual(both(s.minimum), ['25 years', '25 or 35 years or more']);
    assert.deepEqual(both(s.maximum), ['50 years or more', '70 years or more']);
    /* It is said which count brings which figure, under the number the count has on the page. */
    assert.equal(
      s.minimum.turn,
      `The lower figure has the 25-year term on charge ${at('idsi')}, and the higher one has it on charge ${at(
        'assault',
      )}.`,
    );
    /* A figure that is the same both ways needs no such sentence. */
    assert.ok(!s.maximum.turn);
  }
});
test('a count that § 9718.2 reaches beside one that it does not: a maximum of 70 or 100 years in both orders', () => {
  /* One earlier conviction is also a listed sexual offense, so § 3123(a)(7) carries 25 to 50 under § 9718.2 in any case. The § 9714 term on the assault: 25 + 25 and 50 + 50. On the same count as the other one, not added, § 9716: 25 + 0 and 50 + 20.
     Only the lower minimum is open at the top. There the assault has no term. In the other one each count has its 25 already. */
  for (const e of ['', ' A'])
    for (const l of orders(['assault' + e, 'idsi' + e])) {
      const s = scenario(view(l, SEXUAL), 'together');
      assert.deepEqual(both(s.minimum), ['25 years', '25 years or more, or 50 years']);
      assert.deepEqual(both(s.maximum), ['50 years or more', '70 years or more, or 100 years or more']);
    }
});
test('counts with unequal maximums: the figure of the other count is shown as well', () => {
  /* § 3125(a)(7) has 10 years and a minimum of 5, the burglary 20 and none. The term on the first: 25 + 0 and 50 + 20. On the burglary: 25 + 5 and 50 + 10. The lower minimum goes with the higher maximum. What § 9714 adds on the other count is open, so the minimum is a figure “or more”. */
  for (const l of orders(['touching', 'burglary'])) {
    const s = scenario(view(l, TWO), 'violent-two'),
      at = k => 1 + l.indexOf(k);
    assert.deepEqual(both(s.minimum), ['25 years', '25 or 30 years or more']);
    assert.deepEqual(both(s.maximum), ['50 years or more', '60 years or more, or 70 years or more']);
    assert.match(
      s.minimum.turn,
      new RegExp(`on charge ${at('touching')}, and the higher one has it on charge ${at('burglary')}`),
    );
    assert.match(
      s.maximum.turn,
      new RegExp(`on charge ${at('burglary')}, and the higher one has it on charge ${at('touching')}`),
    );
  }
});
test('a letter for the event on one count alone decides nothing about the other', () => {
  /* Without a letter the two may be one episode, so the lower reading is the same as with one letter for both. Two different letters are two episodes with a term each: 25 + 25 and 50 + 50. */
  for (const [a, b] of [
    ['', ''],
    [' A', ''],
    ['', ' A'],
    [' A', ' A'],
  ])
    for (const l of orders(['touching' + a, 'burglary' + b])) {
      const s = scenario(view(l, TWO), 'violent-two');
      assert.deepEqual(both(s.minimum), ['25 years', '25 or 30 years or more'], a + '/' + b);
      assert.deepEqual(both(s.maximum), ['50 years or more', '60 years or more, or 70 years or more'], a + '/' + b);
      /* What separate episodes would bring stands beside it wherever a letter is missing. */
      assert.equal(
        /separate episodes, each can carry its own: 50 years consecutive/.test(s.minimum.once),
        !(a && b),
        a + '/' + b,
      );
    }
  const apart = scenario(view(['touching A', 'burglary B'], TWO), 'violent-two');
  assert.deepEqual(both(apart.minimum), ['25 years', '50 years']);
  assert.deepEqual(both(apart.maximum), ['50 years or more', '100 years or more']);
});
test('three results are told by the lowest and the highest', () => {
  /* Two episodes, each with an assault (none of its own) and § 3123(a)(7) (10 of its own). 25 + 25, and 10 for each § 3123 count that does not carry the term: 50, 60 or 70, and what § 9714 adds on the two counts without a term is open. Each maximum is 50 + 20 for one episode, 140 for both. */
  const s = scenario(view(['assault A', 'idsi A', 'assault B', 'idsi B'], TWO), 'violent-two');
  assert.deepEqual(both(s.minimum), ['25 years', '50 up to 70 years or more']);
  assert.deepEqual(both(s.maximum), ['50 years or more', '140 years or more']);
  assert.equal(
    s.minimum.turn,
    'The lower figure has the 25-year term on charges 2 and 4, and the higher one has it on charges 1 and 3.',
  );
});
test('very many episodes still give the lowest and the highest total', () => {
  /* Six episodes, each with four counts that differ: none, 5 years (a child of 12), 10 and 5 of their own. 6 times 25, and the minimums of the three counts without the term: 5 + 10 + 5 less the one that carries it. Lowest: the term on § 3123(a)(7) each time, 25 + 5 + 5 = 35, so 210. Highest: on the assault without a minimum, 25 + 20 = 45, so 270. What § 9714 adds on the 18 counts without a term is open.
     Maximum: 50 and the other three, of 20, 20, 20 and 10. The term on § 3125(a)(7) leaves 60, so 660. On another one 50, so 600. */
  const s = scenario(
    view(
      [...'ABCDEF'].flatMap(e => ['assault', 'child', 'idsi', 'touching'].map(k => k + ' ' + e)),
      TWO,
    ),
    'together',
  );
  assert.deepEqual(both(s.minimum), ['25 years', '210 up to 270 years or more']);
  assert.deepEqual(both(s.maximum), ['50 years or more', '600 years or more up to 660 years or more']);
});
test('what has one answer keeps it: two like counts, one strike, one count', () => {
  /* Two assaults without a minimum: 25 + 0 and 50 + 20 whichever carries the term. The minimum of the other one is open, so 25 is a figure “or more”. */
  const like = scenario(view(['assault', 'assault'], TWO), 'violent-two');
  assert.deepEqual(both(like.minimum), ['25 years', '25 years or more']);
  assert.deepEqual(both(like.maximum), ['50 years or more', '70 years or more']);
  assert.ok(!like.minimum.turn && !like.maximum.turn);
  /* One earlier crime of violence reaches each count, § 9714(a)(1); Commonwealth v. Fields, 107 A.3d 738 (Pa. 2014): 10 and 10. */
  const one = scenario(view(['assault', 'idsi'], [TWO[0]]), 'violent-one');
  assert.deepEqual(both(one.minimum), ['10 years', '20 years']);
  assert.ok(!one.minimum.turn);
  const alone = scenario(view(['idsi'], TWO), 'violent-two');
  assert.deepEqual(both(alone.minimum), ['25 years', '25 years']);
});
test('both figures and what they turn on stand on every surface, and the client reads it in plain words', async () => {
  for (const l of orders(['assault A', 'idsi A'])) {
    const said = await everywhere(
        caseOf(
          l.map(n => COUNTS[n.split(' ')[0]]('A')),
          { prs: '3', dates: DATES, history: history(TWO) },
        ),
      ),
      at = k => 1 + l.findIndex(n => n.startsWith(k));
    for (const where of ['totals', 'short', 'full', 'client']) assert.match(said[where], /25 or 35 years/, where);
    for (const where of ['totals', 'short', 'full'])
      assert.match(
        said[where],
        new RegExp(
          `The lower figure has the 25-year term on charge ${at('idsi')}, and the higher one has it on charge ${at(
            'assault',
          )}\\.`,
        ),
        where,
      );
    assert.match(
      said.client,
      /Where two numbers stand in one place, it depends on which charge gets the 25-year sentence\. Ask your lawyer\./,
    );
    assert.doesNotMatch(said.client, /25-year term/);
  }
  /* The judge names the longest total at a plea: 50 + 10 or 50 + 20. */
  for (const l of orders(['touching', 'burglary'])) {
    const said = await everywhere(
      caseOf(
        l.map(k => COUNTS[k]('')),
        { prs: '3', dates: DATES, history: history(TWO) },
      ),
    );
    for (const where of ['totals', 'plea', 'short', 'full', 'client'])
      assert.match(said[where], /60 years or more, or 70 years or more/, where);
  }
});
