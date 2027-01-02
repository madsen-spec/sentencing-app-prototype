/* What a reading of the last change found, December 30, 2026: a crash, figures that still stood on days that cannot all be right, and sentences that were not true of the case.
   The figures were worked out by hand. 75 Pa.C.S. § 3804(c): 72 hours, 90 days and one year for a first, second and third offense at the highest rate. § 3735(a)(2): three and five years. 42 Pa.C.S. § 9718.2(a)(1): 25 years. */
import { test, assert, M, list, server, done, flat, charge, caseOf, everywhere, pages } from './review/kit.mjs';
import { reader } from '../tools/words.mjs';
test.after(done);
const app = await reader(server),
  load = f => server.ssrLoadModule('/src/app/' + f),
  { clientCharges } = await load('plain.js'),
  Store = await load('store.js'),
  { readAs } = await load('misfit.js'),
  Engine = await server.ssrLoadModule('/src/engine/index.mjs'),
  GENERAL1 = 1927, // § 3802(a)(1), first offense
  GENERAL2 = 1930, // § 3802(a)(1), second offense
  C1 = 2031, // § 3802(c), first offense
  C2 = 2034, // § 3802(c), second offense
  C3 = 2038, // § 3802(c), third offense
  C4 = 2043, // § 3802(c), fourth offense
  CHILD4 = 2044, // § 3802(c), fourth offense, a passenger under 18
  KILLED3 = 2042, // § 3802(c), third offense after a conviction under § 3735
  DEATH1 = 1773, // § 3735(a)(1)(i)
  DEATH2 = 1774, // § 3735(a)(1)(ii)
  THEFT = 423,
  AGG = 98, // § 2702(a)(1)
  PLAIN = { passenger: 'none', commercial: 'no', hurt: 'no', bac: '.18', bacAt: 'driving' },
  CROSS = 'the sentence on April 10, 2021 comes before the conviction on May 10, 2021';
let n = 0;
const matter = o => ({
    id: 'm' + ++n,
    kind: 'dui',
    what: 'dui',
    state: 'pa',
    offense: '2021-01-10',
    accepted: '',
    completed: '',
    convicted: '2021-03-10',
    sentenced: '2021-04-10',
    lowest: 'no',
    commercial: 'no',
    seen: 'yes',
    ...o,
  }),
  bad = () => matter({ convicted: '2021-05-10' }),
  sound = y => matter({ offense: `${y}-01-10`, convicted: `${y}-03-10`, sentenced: `${y}-04-10` }),
  conviction = o => ({
    id: 'm' + ++n,
    kind: 'violent',
    how: 'conviction',
    listed: 'yes',
    offense: '2012-01-10',
    convicted: '2012-05-10',
    sentenced: '2012-07-10',
    confined: 'yes',
    released: '2015-01-10',
    strike: '',
    event: 'A',
    admitted: '',
    ...o,
  }),
  on = (l, kind) => (l.some(x => x.kind === kind) ? 'some' : 'none'),
  make = (counts, l, { said = {}, ...o } = {}) =>
    caseOf(
      [].concat(counts).map(x => (typeof x === 'number' ? charge(x, PLAIN) : x)),
      {
        prs: '0',
        prsBasis: 'record',
        dates: { offense: '2026-08-10', hearing: '', sentencing: '2026-09-30' },
        history: {
          violent: on(l, 'violent'),
          sexual: on(l, 'sexual'),
          dui: on(l, 'dui'),
          older: 'none',
          list: l,
          notice: { violent: '', sexual: '' },
          ruling: { violent: '', sexual: '' },
          ...said,
        },
        ...o,
      },
    ),
  views = s => M.caseView(s).views,
  held = v => (v.row.none && v.row.none.held ? flat(v.row.none.why) : ''),
  screen = (name, s, props) =>
    flat(app.screen(name, s, { tab: 'case', open: name === 'Detail' ? { uid: 'c1' } : null }, props).seen.join(' ')),
  shown = async s => {
    const { short, full, client } = await everywhere(s);
    return {
      short,
      full,
      client,
      detail: screen('Detail', s, { onBack: () => {}, backLabel: 'Case' }),
      case: screen('Case', s),
      court: screen('Court', s),
    };
  };

test('“Yes” to earlier DUI matters without an entry opens every DUI line and both lines for a death', () => {
  const lines = list.filter(e => /^75 Pa\.C\.S\. § (?:3802|3735)/.test(e.cite) && !e.removed);
  assert.ok(lines.length > 100);
  for (const { id } of lines)
    for (const dui of ['some', 'none', ''])
      for (const l of [[], [conviction()], [matter({ what: '' })]])
        assert.ok(M.caseView(make(id, l, { said: { dui } })).views[0].row, `${id} ${dui}`);
  /* As in version 0.4.1: the ordinary minimum stands, and the page says what is missing. */
  for (const [id, years] of [
    [DEATH1, /^3 years/],
    [DEATH2, /^5 years/],
  ]) {
    const s = make(id, [], { said: { dui: 'some' } });
    assert.match(flat(views(s)[0].min.text), years);
    assert.match(screen('Case', s), /earlier DUI matters/);
    assert.match(screen('HistorySheet', s, { onClose: () => {} }), /earlier DUI/);
  }
});
test('another drive in the case does not make up for a matter whose days cannot all be right', async () => {
  const s = make([C2, C3], [bad()]),
    [second, third] = views(s).map(held);
  assert.match(second, /Whether this is a second offense turns on that matter\.$/);
  assert.equal(
    third,
    `The days entered for an earlier DUI matter cannot all be right: ${CROSS}. Whether this is a third offense turns on that matter.`,
  );
  const { client, court } = await shown(s);
  assert.doesNotMatch(client + court, /12 to 18 months|requires 1 year|treated as a third/);
  /* With days that fit, or with enough sound matters, the other drive can be the one that is missing, as before. */
  for (const l of [[sound(2021)], [sound(2021), matter({ state: 'nj', convicted: '2021-05-10' })]]) {
    const [, v] = views(make([C2, C3], l));
    assert.equal(held(v), '');
    assert.match(flat(v.min.text), /^1 year/);
  }
  /* A fourth offense needs three: a sound matter, the other drive and the one with crossed days. */
  assert.match(held(views(make([C2, C4], [sound(2020), bad()]))[1]), /Whether this is a fourth offense turns/);
});
test('page one of the lawyer’s reports names the days that it asks somebody to check', async () => {
  const ard = matter({ what: 'accepted', convicted: '', sentenced: '', accepted: '2021-01-09' });
  for (const s of [make(C2, [matter(), ard]), make(THEFT, [ard]), make([C2, THEFT], [matter(), ard])])
    for (const kind of ['short', 'full']) {
      const [first] = await pages(kind, s);
      assert.match(first, /until the records below are checked/);
      assert.match(first, /the acceptance into the program on January 9, 2021 comes before the offense on January 10/);
    }
});
test('a single charge without figures still names the days on every page of the lawyer', async () => {
  const old = { dates: { offense: '2023-08-10', hearing: '', sentencing: '2026-09-30' } },
    crime = conviction({ sentenced: '2012-04-10' });
  for (const [s, words] of [
    [make(C3, [bad()]), CROSS],
    [make(C1, [sound(2019), bad()]), CROSS],
    [make(C2, [crime], { said: { dui: 'none' } }), 'the sentence on April 10, 2012 comes before the conviction on'],
    [make(C2, [bad()], old), CROSS],
    [make(THEFT, [bad()], old), CROSS],
    /* A day that is not on the calendar was missing on the same pages. */
    [make(THEFT, [matter({ convicted: '2021-02-30' })], old), '2021-02-30, is not on the calendar'],
  ]) {
    const { client, ...lawyer } = await shown(s);
    for (const [page, text] of Object.entries(lawyer)) assert.ok(text.includes(words), `${page}: ${words}`);
    assert.doesNotMatch(client, /comes before the|not on the calendar\. It counts/);
  }
});
test('the words beside a held DUI line are true of the entries', () => {
  const lines = s => views(s)[0].row.none;
  /* The list has a line for one of the two readings, and it is the one that was filed. */
  assert.doesNotMatch(lines(make(CHILD4, [sound(2018), sound(2019), sound(2020), bad()])).text, /has no line for/);
  /* The number and the crossed days are both named, and no reading is called possible on entries that cannot be right. */
  for (const s of [make(C3, [bad()]), make(C1, [sound(2019), bad()])]) {
    assert.ok(lines(s).why.includes(CROSS));
    const page = screen('Detail', s, { onBack: () => {}, backLabel: 'Case' });
    assert.match(page, /possible once the days are corrected/);
    assert.doesNotMatch(page, /possible on the entries|if the entries are right/);
  }
  assert.match(views(make(C3, [])).map(held)[0], /You answered that there is no earlier DUI matter/);
  /* A third offense at the highest rate is a felony of the third degree either way, so that is not what the days decide. */
  const death = matter({ what: '3735', offense: '2010-06-11', convicted: '2010-06-10', sentenced: '2010-08-10' }),
    why = held(views(make(KILLED3, [sound(2018), sound(2019), death]))[0]);
  assert.match(why, /Whether there is one turns on that matter\.$/);
  assert.doesNotMatch(why, /third-degree felony/);
});
test('the comparison gives the days as the reason, not the line', () => {
  const s = make(C2, [bad()], { offer: [{ ...charge(THEFT), uid: 'o1' }] }),
    said = flat(M.compare ? JSON.stringify(M.compare(s)) : screen('Compare', s, { c: s, onClose: () => {} }));
  assert.match(said, /not calculated, because the days entered for an earlier DUI matter cannot all be right/);
  assert.doesNotMatch(said, /its line and the entered history do not match/);
});
test('confinement and release behind a single sexual conviction are not read, because the form no longer asks', () => {
  const [rape] = list.filter(e => e.cite === '18 Pa.C.S. § 3121(a)(1)' && !e.removed),
    one = o => conviction({ kind: 'sexual', ...o }),
    say = s =>
      flat(
        M.caseView(s)
          .notes.map(x => x.text)
          .join(' ') + JSON.stringify(views(s)[0].solo),
      );
  const left = make(rape.id, [one({ released: '2011-01-09' })]),
    clean = make(rape.id, [one({ confined: '', released: '' })]);
  assert.doesNotMatch(say(left), /Check the dates/);
  assert.equal(say(left), say(clean));
  assert.doesNotMatch(screen('HistorySheet', left, { onClose: () => {} }), /cannot all be right/);
  assert.doesNotMatch(say(make(rape.id, [one({ released: '2011-02-30' })])), /not on the calendar/);
  /* Beside a second one both are asked, and there the days have to fit. */
  assert.match(
    say(
      make(rape.id, [
        one({ released: '2011-01-09' }),
        one({
          offense: '2016-01-10',
          convicted: '2016-05-10',
          sentenced: '2016-07-10',
          released: '2018-01-10',
          event: 'B',
        }),
      ]),
    ),
    /the release on January 9, 2011 comes before the offense/,
  );
});
test('the first page of the client gives no number to any charge without figures, in the words of the list either', () => {
  const before = { dates: { offense: '2020-08-10', hearing: '', sentencing: '' } };
  for (const id of [1032, 620, 8, 728]) {
    const [{ text }] = clientCharges(M.caseView(make(id, [], before)).live);
    assert.doesNotMatch(text, /\d(?:st|nd|rd|th)|offense|second|third/, text);
    assert.match(clientCharges(M.caseView(make(id, [])).live)[0].text, /treated as a (?:second|third)/);
  }
});
test('the preview of a PDF does not speak of entries behind the answer “No”', async () => {
  const left = matter({ what: '3735', offense: '2010-01-10', convicted: '2010-06-10', sentenced: '2010-08-10' }),
    preview = async s =>
      (await app.surfaces(s))['Before the full report'].seen.map(flat).find(t => /learn or guess/.test(t));
  for (const dui of ['none', ''])
    assert.doesNotMatch(await preview(make(C1, [left], { said: { dui } })), /earlier convictions/);
  assert.match(await preview(make(C1, [left])), /earlier convictions/);
});
test('a saved case is named as a copy only where every charge is filed in it, with the day and the form', () => {
  const DAY = '2026-07-15',
    empty = structuredClone(Store.state.current),
    count = (id, facts = {}, more = {}) => ({
      uid: 'u' + ++n,
      spec: Engine.specOf(id),
      facts: { ...Engine.blankFacts(), offenseDate: DAY, ...facts },
      own: null,
      ...more,
    }),
    open = (label, charges, more = {}) =>
      (Store.state.current = { ...structuredClone(empty), label, charges, ...more }),
    pick = (id, more) => ({ id, date: DAY, ...more }),
    ASSAULT = 85,
    REAP = 123;
  open('DEMO', [count(ASSAULT), count(REAP)]);
  assert.equal(Store.alreadyIn([pick(REAP), pick(ASSAULT)]), 'DEMO');
  assert.equal(Store.alreadyIn([pick(ASSAULT), pick(ASSAULT)]), '');
  assert.equal(Store.alreadyIn([pick(ASSAULT, { date: '2026-07-16' })]), '');
  assert.equal(Store.alreadyIn([pick(ASSAULT), { id: undefined, date: DAY }]), '');
  /* The offer begins as a copy of the filed charges. It is no second count, and a charge that stands only there was not filed. */
  open('DEMO', [count(ASSAULT)], { offer: [count(ASSAULT), count(REAP)] });
  assert.equal(Store.alreadyIn([pick(ASSAULT), pick(ASSAULT)]), '');
  assert.equal(Store.alreadyIn([pick(REAP)]), '');
  assert.equal(Store.alreadyIn([pick(ASSAULT)]), 'DEMO');
  /* An attempt is another charge than the completed offense. */
  open('DEMO', [count(AGG)]);
  assert.equal(Store.alreadyIn([pick(AGG, { begun: true })]), '');
  assert.equal(Store.alreadyIn([pick(AGG)]), 'DEMO');
  open('DEMO', [count(AGG, { inchoate: true })]);
  assert.equal(Store.alreadyIn([pick(AGG)]), '');
  assert.equal(Store.alreadyIn([pick(AGG, { begun: true })]), 'DEMO');
  /* A day that was entered once for the whole case. */
  open('DEMO', [count(ASSAULT, { offenseDate: '' })], { dates: { offense: DAY, hearing: '', sentencing: '' } });
  assert.equal(Store.alreadyIn([pick(ASSAULT)]), 'DEMO');
  /* The paper still prints the line that was filed. */
  const read = count(C2);
  readAs(read, C1);
  open('DEMO', [read]);
  assert.equal(Store.alreadyIn([pick(C2)]), 'DEMO');
  assert.equal(Store.alreadyIn([pick(C1)]), '');
  Store.state.current = empty;
});
/* From here on: what the reading of these repairs found on the same day. */
test('beside a matter with crossed days, two counts that may be one drive fill one place, with or without letters', () => {
  const A = 'A',
    count = (id, event = '') => charge(id, { ...PLAIN, event }),
    last = (counts, l = [bad()]) => held(views(make(counts, l)).at(-1));
  /* § 3802(a)(1) and (c) from one drive, and a third offense from another. */
  for (const [a, b] of [
    ['', ''],
    [A, ''],
    ['', A],
    [A, A],
  ])
    assert.match(
      last([count(GENERAL2, a), count(C2, b), count(C3, a || b ? 'B' : '')]),
      /Whether this is a third offense turns on that matter/,
      `letters “${a}” and “${b}”`,
    );
  assert.match(last([GENERAL1, C1, C3]), /Whether this is a third offense turns on that matter/);
  /* Two drives with lower numbers are two earlier offenses. */
  for (const counts of [
    [C1, C2, C3],
    [count(C2, 'A'), count(GENERAL2, 'B'), count(C3, 'C')],
    [count(C1, 'A'), count(C2), count(C3, 'C')],
  ])
    assert.equal(last(counts), '');
});
test('the preview speaks of earlier convictions where the PDF prints a ruling on them', async () => {
  for (const violent of ['', 'none'])
    assert.match(
      (await app.surfaces(make(AGG, [conviction()], { said: { violent, ruling: { violent: 'one', sexual: '' } } })))[
        'Before the full report'
      ].seen
        .map(flat)
        .find(t => /learn or guess/.test(t)),
      /earlier convictions/,
    );
});
test('the short report prints the notice on crossed days once on the page that has it whole', async () => {
  for (const l of [[bad()], [conviction({ sentenced: '2012-04-10' })]]) {
    const p = await pages(
        'short',
        make(
          [85, 244].map(id => charge(id, { ...PLAIN, dw: 'no', gang: 'no', dv: 'no' })),
          l,
          { prsBasis: 'assumed' },
        ),
      ),
      at = p.findIndex(t => /Notices in full/.test(t));
    assert.match(p[0], /See page 2\./);
    assert.equal(at, 1);
    assert.equal(p[at].split('Check the dates. In an earlier').length, 2);
  }
});
test('page one names the page where the figures and the whole notice really stand', async () => {
  const count = (id, event = '', outcome = '', offenseDate = '') =>
      charge(id, { ...PLAIN, event, offenseDate }, { outcome }),
    of = async s => {
      const p = await pages('short', s),
        [, figures] = /The figures are on page (\d+), together/.exec(p.join(' ')),
        [, notice] = /See page (\d+)\./.exec(p.join(' '));
      assert.match(p[figures - 1], /Guideline range for the minimum/);
      assert.match(p[notice - 1], /Check the dates\. In an earlier/);
      return [figures, notice].join();
    };
  assert.equal(
    await of(
      make(
        [
          count(2035, 'A', 'unknown'),
          count(123, 'B', '', '2026-11-01'),
          count(DEATH1, 'A', '', '2026-05-01'),
          count(C2, 'A'),
          count(C4, 'A', 'unknown'),
          count(2035, 'A'),
          count(244, 'A'),
        ],
        [bad()],
        { prs: null, offer: [{ ...count(THEFT), uid: 'o1' }] },
      ),
    ),
    '2,2',
  );
  /* With ten charges page one itself runs onto a second page. */
  assert.equal(
    await of(
      make(
        [
          count(THEFT, 'A', 'withdrawn', '2026-11-01'),
          count(C2, 'B', 'unknown', '2026-05-01'),
          count(C2, 'A', '', '2026-05-01'),
          count(286, 'B', 'withdrawn'),
          count(286, '', 'unknown'),
          count(244, '', 'withdrawn', '2026-05-01'),
          count(AGG, 'A', '', '2026-11-01'),
          count(123, '', 'unknown'),
          count(AGG, 'A', 'withdrawn', '2026-11-01'),
          count(GENERAL1, 'A', 'unknown'),
        ],
        [bad()],
        /* The sentence is after every offense here. An offense after its own sentence has no figure, and then page one is short enough for one page. */
        { dates: { offense: '2026-08-10', hearing: '', sentencing: '2026-11-30' } },
      ),
    ),
    '3,3',
  );
});
test('two lines without figures that differ in more than the number still read apart on the client’s page', () => {
  const before = { dates: { offense: '2020-08-10', hearing: '', sentencing: '' } },
    words = clientCharges(M.caseView(make([756, 760, 2690, 2413], [], before)).live).map(c => flat(c.text));
  assert.match(words[0], /victim at least 60 years/);
  assert.match(words[1], /victim under 18 years/);
  assert.match(words[2], /engage in commercial sex act/);
  for (const t of words) assert.doesNotMatch(t, /\d(?:st|nd|rd|th)|offense|later/, t);
});
