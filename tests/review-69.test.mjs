/* Days of one earlier case that cannot all be right: a sentence before its conviction, a conviction before its offense, the end of a program before the person was accepted.
   With such days, version 0.4.1 gave the 90 days of a second DUI on the client's page. An accepted decision says that a result driven by facts in conflict is not shown.
   None of these tests decides which day is wrong, or how an earlier case counts once its days fit.
   The figures were worked out by hand. 75 Pa.C.S. § 3804(c): 72 hours, 90 days and one year for a first, second and third offense at the highest rate. § 3735(a)(2): three and five years. 42 Pa.C.S. § 9714(a)(1): ten years. */
import { test, assert, M, list, server, done, flat, charge, caseOf, everywhere, nowhere } from './review/kit.mjs';
import { reader } from '../tools/words.mjs';
test.after(done);
const app = await reader(server),
  { clientCharges } = await server.ssrLoadModule('/src/app/plain.js'),
  C1 = 2031, // § 3802(c), first offense
  C2 = 2034, // § 3802(c), second offense
  C3 = 2038, // § 3802(c), third offense
  KILLED1 = 2033, // § 3802(c), first offense after a conviction under § 3735
  AFTER = 2727, // § 3802(h)(1) at the highest rate
  DEATH1 = 1773, // § 3735(a)(1)(i)
  DEATH2 = 1774, // § 3735(a)(1)(ii)
  PLAIN = {
    dw: 'no',
    gang: 'no',
    dv: 'no',
    passenger: 'none',
    commercial: 'no',
    hurt: 'no',
    bac: '.18',
    bacAt: 'driving',
  };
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
  make = (id, l, { said = {}, ...o } = {}) =>
    caseOf(
      [].concat(id).map(x => charge(x, PLAIN)),
      {
        prs: '0',
        prsBasis: 'record',
        dates: { offense: '2026-08-10', hearing: '', sentencing: '2026-09-30' },
        history: {
          violent: l.some(x => x.kind === 'violent') ? 'some' : 'none',
          sexual: l.some(x => x.kind === 'sexual') ? 'some' : 'none',
          dui: l.some(x => x.kind === 'dui') ? 'some' : 'none',
          older: 'none',
          list: l,
          notice: { violent: '', sexual: '' },
          ruling: { violent: '', sexual: '' },
          ...said,
        },
        ...o,
      },
    ),
  view = s => M.caseView(s).views[0],
  heldFor = s => (view(s).row.none && view(s).row.none.held ? flat(view(s).row.none.why) : ''),
  notes = s =>
    flat(
      M.caseView(s)
        .notes.map(x => x.text)
        .join(' '),
    ),
  /* The charge, the case and Court view as they are drawn, with the three reports. */
  shown = async s => {
    const seen = (name, props) =>
        flat(
          app.screen(name, s, { tab: 'case', open: name === 'Detail' ? { uid: 'c1' } : null }, props).seen.join(' '),
        ),
      { short, full, client, totals } = await everywhere(s);
    return {
      short,
      full,
      client,
      totals,
      detail: seen('Detail', { onBack: () => {}, backLabel: 'Case' }),
      case: seen('Case'),
      court: seen('Court'),
    };
  },
  form = s => flat(app.screen('HistorySheet', s, { tab: 'case', held: {} }, { onClose: () => {} }).seen.join(' '));

/* The minimum, the range and the fine of a second offense at the highest rate. A license suspension of 90 days is another thing. */
const FIGURES = /requires 90 days|90 days, or restrictive|90-day mandatory|3 to 6 months|\$1,500/;
const WRONG = [
  [{ convicted: '2021-05-10' }, 'the sentence on April 10, 2021 comes before the conviction on May 10, 2021'],
  [{ offense: '2021-03-11' }, 'the conviction on March 10, 2021 comes before the offense on March 11, 2021'],
  [
    { offense: '2021-04-11', convicted: '' },
    'the sentence on April 10, 2021 comes before the offense on April 11, 2021',
  ],
  [
    { what: 'juvenile', offense: '2021-03-11', sentenced: '' },
    'the adjudication on March 10, 2021 comes before the offense on March 11, 2021',
  ],
];
test('a second DUI has no figure on any page while the days of the earlier case cannot all be right', async () => {
  for (const [x, words] of WRONG) {
    const s = make(C2, [matter(x)]);
    assert.equal(
      heldFor(s),
      `The days entered for an earlier DUI matter cannot all be right: ${words}. Whether this is a second offense turns on that matter.`,
    );
    const said = await shown(s);
    const { full, detail, ...rest } = said;
    nowhere(rest, FIGURES, words);
    /* There the lawyer reads what each line would bring, each under its own condition. */
    for (const page of [full, detail]) {
      assert.match(page, /First offense, possible once the days are corrected.*Second offense, if the line is right/);
      nowhere(
        { page: page.replace(/What each reading would bring.*?Second offense, if the line is right.{0,300}/, '') },
        FIGURES,
        words,
      );
    }
    /* The client reads that the lawyer has to settle it, and no number of the offense. */
    assert.match(said.client, /Your lawyer must first settle which earlier DUI cases count\./);
    assert.doesNotMatch(said.client, /treated as a|cannot all be right/);
    for (const page of ['short', 'full']) assert.ok(said[page].includes(words), page);
    assert.match(notes(s), new RegExp(`Check the dates\\. In an earlier DUI matter, ${words}\\.`));
  }
});
test('the same case with days that fit has its figures, also where two of them fell on one day', () => {
  for (const x of [{}, { convicted: '2021-04-10' }, { offense: '2021-03-10' }, { offense: '' }]) {
    const s = make(C2, [matter(x)]);
    assert.equal(heldFor(s), '', JSON.stringify(x));
    assert.match(flat(view(s).min.text), /^90 days/);
    assert.doesNotMatch(notes(s), /Check the dates/);
  }
});
test('correcting the entry brings the figures back, and a new mistake takes them away again', () => {
  const s = make(C2, [matter({ convicted: '2021-05-10' })]);
  assert.ok(heldFor(s));
  s.history.list[0].sentenced = '2021-06-10';
  assert.equal(heldFor(s), '');
  assert.match(flat(view(s).min.text), /^90 days/);
  s.history.list[0].offense = '2021-05-11';
  assert.ok(heldFor(s));
  assert.equal(view(s).range, null);
});
test('a first offense is held back too, because the earlier case could make it a second one', () => {
  assert.match(heldFor(make(C1, [matter({ convicted: '2021-05-10' })])), /Whether this is a first offense turns on/);
});
test('a line that does not rest on the matter keeps its figures, and the days are still named', () => {
  const bad = matter({ convicted: '2021-05-10' }),
    ard = matter({ what: 'accepted', convicted: '', sentenced: '', accepted: '2021-01-09' }),
    third = [2019, 2022].map(y => matter({ offense: `${y}-01-10`, convicted: `${y}-03-10`, sentenced: `${y}-04-10` }));
  /* An ARD alone is no prior offense, whatever its days. */
  const s = make(C2, [matter(), ard]);
  assert.equal(heldFor(s), '');
  assert.match(flat(view(s).min.text), /^90 days/);
  assert.match(
    notes(s),
    /the acceptance into the program on January 9, 2021 comes before the offense on January 10, 2021/,
  );
  /* Two that count make a third offense. A further one could make it the fourth, and that is another line. */
  assert.equal(heldFor(make(C3, third)), '');
  assert.match(heldFor(make(C3, [...third, bad])), /Whether this is a third offense/);
  /* New Jersey’s DUI law is not similar enough, so that case counts on no day at all. */
  assert.equal(heldFor(make(C1, [matter({ state: 'nj', convicted: '2021-05-10' })])), '');
});
test('DUI after diversion waits for the days of the program, and one sound program is enough', () => {
  const program = o =>
      matter({
        what: 'completed',
        convicted: '',
        sentenced: '',
        offense: '2022-01-10',
        accepted: '2022-03-10',
        completed: '2023-03-10',
        ...o,
      }),
    bad = program({ completed: '2022-03-09' });
  assert.equal(heldFor(make(AFTER, [program()])), '');
  assert.match(
    heldFor(make(AFTER, [bad])),
    /the end of the program on March 9, 2022 comes before the acceptance into the program on March 10, 2022\. Whether a completed diversion program supports this line/,
  );
  assert.equal(heldFor(make(AFTER, [program(), bad])), '');
  /* The program behind an earlier conviction under § 3802(h)(1) ended before that offense, and that is how it should be. */
  const h1 = matter({
    what: 'h1',
    completed: '2024-05-10',
    offense: '2026-01-10',
    convicted: '2026-03-10',
    sentenced: '2026-04-10',
  });
  assert.equal(heldFor(make(C2, [h1])), '');
});
test('homicide by vehicle while DUI waits where its grade rests on such a matter', () => {
  const bad = matter({ convicted: '2021-05-10' });
  for (const id of [DEATH1, DEATH2]) {
    assert.match(heldFor(make(id, [bad])), /Whether an earlier DUI matter came before this sentence/);
    assert.equal(view(make(id, [bad])).range, null);
  }
  /* With a sound one beside it the earlier matter is there in any case. */
  assert.equal(heldFor(make(DEATH2, [matter(), bad])), '');
});
test('a conviction under § 3735 with days in the wrong order settles neither line', () => {
  const death = o =>
      matter({ what: '3735', offense: '2010-01-10', convicted: '2010-06-10', sentenced: '2010-08-10', ...o }),
    bad = death({ offense: '2010-06-11' });
  assert.match(
    heldFor(make(C1, [bad])),
    /Whether a conviction for homicide by vehicle while DUI makes this a third-degree felony/,
  );
  /* The line for a person with such a conviction said the same until December 30, 2026. A fourth offense there is a felony of the second degree either way, so the words now speak of the line. */
  assert.match(
    heldFor(make(KILLED1, [bad])),
    /This line is for a person with an earlier conviction for homicide by vehicle while DUI\. Whether there is one turns on that matter\.$/,
  );
  assert.equal(heldFor(make(KILLED1, [death()])), '');
  assert.equal(heldFor(make(KILLED1, [bad, death()])), '');
  /* The list has a line for either reading, so nobody is told that it has none. */
  const none = view(make(C1, [bad])).row.none;
  assert.doesNotMatch(none.text, /has no line for/);
  assert.deepEqual(
    none.lines.map(l => l.id),
    [KILLED1, C1],
  );
});
test('an earlier crime of violence with such days is open and never “as entered”', async () => {
  const [hurt] = list.filter(e => e.cite === '18 Pa.C.S. § 2702(a)(1)'),
    good = await everywhere(make(hurt.id, [conviction()]));
  assert.match(good.short, /With one earlier crime of violence, as entered \(§ 9714\)/);
  for (const [x, words] of [
    [{ sentenced: '2012-04-10' }, 'the sentence on April 10, 2012 comes before the conviction on May 10, 2012'],
    [{ offense: '2012-05-11' }, 'the conviction on May 10, 2012 comes before the offense on May 11, 2012'],
    [{ released: '2012-01-09' }, 'the release on January 9, 2012 comes before the offense on January 10, 2012'],
  ]) {
    const s = make(hurt.id, [conviction(x)]),
      said = await shown(s);
    nowhere(said, /as entered \(§ 9714\)|count earlier convictions for violence, as entered/, words);
    assert.ok(said.full.includes(words) && said.short.includes(words), words);
    assert.match(
      said.client,
      /Some dates entered for an earlier case cannot all be right\. Your lawyer has to check them on the court papers\./,
    );
  }
  /* A day of release is asked only where there was confinement, and a person can be let out before the trial. */
  for (const x of [{ confined: 'no', released: '2012-01-09' }, { released: '2012-02-10' }])
    assert.doesNotMatch(notes(make(hurt.id, [conviction(x)])), /Check the dates/);
});
test('the form says it under the entry, before anything is saved', () => {
  const says =
    'These days cannot all be right: the sentence on April 10, 2021 comes before the conviction on May 10, 2021. They count as not entered until they are corrected from the original document.';
  assert.ok(form(make(C2, [matter({ convicted: '2021-05-10' })])).includes(says));
  assert.doesNotMatch(form(make(C2, [matter()])), /cannot all be right/);
});
test('entries behind an answer that was changed to “No” or “Not known” are not read', () => {
  const left = matter({ what: '3735', offense: '2010-01-10', convicted: '2010-06-10', sentenced: '2010-08-10' });
  assert.match(heldFor(make(C1, [left])), /You entered a conviction for homicide by vehicle while DUI/);
  for (const dui of ['none', '']) {
    const s = make(C1, [left, matter({ offense: '2021-03-11' }), matter({ convicted: '2021-02-30' })], {
      said: { dui },
    });
    assert.equal(heldFor(s), '', dui);
    assert.match(flat(view(s).min.text), /^72/);
    assert.doesNotMatch(notes(s), /Check (?:the dates|a date)/);
  }
});
test('the first page of the client gives no number of the offense to a charge without figures', () => {
  /* Before 2024 the Eighth Edition does not apply, so this app has no figure. The earlier case is later than this one. */
  const s = make(C2, [matter()], { dates: { offense: '2020-08-10', hearing: '', sentencing: '2020-09-30' } }),
    says = clientCharges(M.caseView(s).live).map(x => x.text);
  assert.deepEqual(says, ['DUI: highest rate of alcohol']);
  assert.match(clientCharges(M.caseView(make(C2, [matter()])).live)[0].text, /treated as a second offense/);
});
