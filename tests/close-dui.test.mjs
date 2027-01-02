/* What a DUI count says while an answer does not fit its line, or while an earlier DUI matter is open. December 31, 2026.
   The figures were worked out by hand. 75 Pa.C.S. § 3803(b)(4.1), (5): with a passenger under 18 a third DUI is an F-3, up to 7 years, and without one an M-2, up to 2 years. § 3804(a)(1), (c.1): a first offense for general impairment has no minimum. § 3804(b)(1): 48 hours, § 3804(c)(2): 90 days. While an entry contradicts the chosen line, the charge as filed stays and no figure stands. */
import { test, assert, M, list, server, done, flat, charge, caseOf } from './review/kit.mjs';
import { reader } from '../tools/words.mjs';
test.after(done);
const app = await reader(server),
  load = f => server.ssrLoadModule('/src/app/' + f),
  { clientCharges } = await load('plain.js'),
  { heldBy } = await load('misfit.js'),
  GENERAL1 = 1927, // § 3802(a)(1), first offense, M
  CHILD2 = 1932, // the same, second one with a minor occupant, M-1
  GENERAL3 = 1934, // § 3802(a)(1), third offense, M-2: up to 2 years
  CHILD3 = 1935, // the same with a minor occupant, F-3: up to 7 years
  GENERAL4 = 1939, // § 3802(a)(1), fourth or later offense, F-3
  LEVEL1 = 2014, // § 3802(b), first offense: 48 hours
  C2 = 2034, // § 3802(c), second offense, M-1: 90 days
  CC2 = 2036, // the same, second one with a minor occupant
  C5 = 2048, // the same, fifth or later offense, F-2
  TRUCK1 = 2181, // § 3802(f)(1)(i), a commercial vehicle, first offense
  MIXED1 = 2215, // § 3802(f)(2), a commercial or a school vehicle, first offense
  BOAT = 1784, // 30 Pa.C.S. § 5502, no question about a passenger
  THEFT = 430, // § 3921(a), F-3: up to 7 years
  CHILDREN = list.filter(e => /^75 Pa\.C\.S\. § 3802/.test(e.cite) && !e.removed && /minor occupant/i.test(e.desc)),
  SAID = 'This line is for a DUI with a passenger under 18, and you answered that there was none.',
  WAY = 'Correct the answer about the passenger, or choose the line without a minor occupant.',
  RAISES = 'A passenger under 18 can raise the numbers above. Your lawyer still has to check that.';
let n = 0;
const matter = (year, o) => ({
    id: 'm' + ++n,
    kind: 'dui',
    what: 'dui',
    state: 'pa',
    offense: `${year}-01-10`,
    accepted: '',
    completed: '',
    convicted: `${year}-03-10`,
    sentenced: `${year}-04-10`,
    lowest: 'no',
    commercial: 'no',
    seen: 'yes',
    ...o,
  }),
  ONE = [matter(2021)],
  TWO = [matter(2021), matter(2019)],
  dui = (id, facts, more) => charge(id, { passenger: 'none', commercial: 'no', hurt: 'no', ...facts }, more),
  theft = () => charge(THEFT, { dw: 'no', gang: 'no', dv: 'no' }),
  made = (charges, earlier, o = {}) =>
    caseOf(charges, {
      prs: '0',
      prsBasis: 'record',
      dates: { offense: '2026-08-10', hearing: '', sentencing: '2026-09-30' },
      history: {
        violent: 'none',
        sexual: 'none',
        older: 'none',
        dui: earlier === null ? '' : earlier.length ? 'some' : 'none',
        list: earlier || [],
        notice: { violent: '', sexual: '' },
        ruling: { violent: '', sexual: '' },
      },
      ...o,
      ...(o.offer && { offer: o.offer.map((c, i) => ({ ...c, uid: 'o' + (i + 1) })) }),
    }),
  first = s => M.caseView(s).views[0],
  figures = v => flat([v.row.grade, v.row.ogs, v.range && v.range.words, v.maxFull, v.min && v.min.text, v.fine]),
  /* One page of the app or of a report, drawn when it is asked for. The rest come from the list of all pages. */
  DRAWN = {
    Case: s => app.screen('Case', s, { tab: 'case' }).seen,
    'Court view': s => app.screen('Court', s, { tab: 'case' }).seen,
    'Charge detail 1': s =>
      app.screen(
        'Detail',
        s,
        { tab: 'case', open: { uid: s.side === 'offer' ? 'o1' : 'c1' } },
        { onBack() {}, backLabel: 'Case' },
      ).seen,
    'Short report': async s => (await app.report('short', s)).flat(),
    'Full report': async s => (await app.report('full', s)).flat(),
    'Client report': async s => (await app.report('client', s)).flat(),
  },
  read = s => {
    const kept = {};
    let all;
    return async name => {
      const [page, side] = name.split(', '),
        now = side ? { ...s, side: side === 'offer' ? 'offer' : 'charged' } : s;
      if (!DRAWN[page]) all ??= await app.surfaces(s);
      return (kept[name] ??= flat((DRAWN[page] ? await DRAWN[page](now) : all[name].seen).join(' ')));
    };
  },
  heading = s => clientCharges(M.caseView(s).live).map(x => x.text),
  LAWYER = ['Case', 'Court view', 'Charge detail 1', 'Short report', 'Full report'],
  times = (t, words) => t.split(words).length - 1;

/* ---- a line for a minor occupant, and the answer that nobody was under 18 ---- */
test('no line for a minor occupant has a figure while the answer is that no passenger was under 18, and every other answer brings the figures back', () => {
  assert.equal(CHILDREN.length, 171);
  for (const { id, desc } of CHILDREN) {
    const of = passenger => first(made([dui(id, { passenger })], null)),
      v = of('none');
    assert.ok(v.row.none?.held, `${id} ${desc}`);
    assert.equal(heldBy(v), 'passenger', `${id}`);
    assert.equal(v.range, null, `${id}`);
    assert.ok(v.row.none.text.includes(SAID) && v.row.none.text.includes(WAY), `${id}`);
    for (const passenger of ['', 'unknown', '13', '14']) assert.ok(!of(passenger).row.none, `${id} ${passenger}`);
  }
});
test('the lines that do not speak of a minor occupant keep their figures with that answer', () => {
  for (const e of list.filter(x => /^(?:75 Pa\.C\.S\. § 3802|30 Pa\.C\.S\. § 5502)/.test(x.cite) && !x.removed)) {
    if (CHILDREN.includes(e)) continue;
    const [no, blank] = ['none', ''].map(passenger => first(made([charge(e.id, { passenger })], null)));
    assert.equal(figures(no), figures(blank), `${e.id}`);
    assert.equal(no.row.none?.text, blank.row.none?.text, `${e.id}`);
  }
});
test('every page of the lawyer names the contradiction and the way out, and none gives a figure', async () => {
  const s = made([dui(CHILD3)], TWO),
    on = read(s);
  for (const k of LAWYER) {
    assert.ok((await on(k)).includes(SAID), k);
    assert.ok((await on(k)).includes(WAY), k);
    /* The figures of the line. */
    assert.doesNotMatch(await on(k), /3 to 6 months|Max(?:imum)? \|? ?7 years|3 years 6 months|42 months/, k);
  }
  /* Nobody is sent to an alcohol level or to the earlier matters, which are not in question. */
  assert.doesNotMatch(first(s).row.none.text, /alcohol|laboratory|earlier|two agree/i);
  assert.doesNotMatch(await on('Charge detail 1'), /Does the record support this line at the level entered/);
  assert.match(await on('Short report'), /whether the DUI line or the answer about a passenger under 18 is right/);
  /* The answer can be corrected where it was given. */
  assert.match(await on('Charge detail 1'), /No passenger under 18 Youngest was 14 to 17/);
  for (const k of ['Before the short report', 'Before the full report', 'Before the client report'])
    assert.match(await on(k), /held back, because its line and the answer about a passenger under 18 do not match/, k);
});
test('the client reads that the lawyer is checking the passenger, and neither a figure nor another reason', async () => {
  const on = read(made([dui(CHILD3)], TWO)),
    t = await on('Client report');
  assert.match(
    t,
    /Do not decide whether to plead yet\. Your lawyer must first check whether a passenger was under 18\./,
  );
  assert.match(t, /How serious a DUI is depends on whether a passenger was under 18\./);
  assert.doesNotMatch(t, /whether your alcohol level fits|7 years|3 to 6 months|wrong charge|choose the line/);
});
test('the answer of an offer holds the offer, and each side of a comparison is held for its own line', async () => {
  const side = (a, b, side) => M.caseView(made([dui(a)], TWO, { offer: [dui(b)], side }));
  assert.ok(!side(GENERAL3, CHILD3, 'charged').views[0].row.none);
  assert.ok(side(GENERAL3, CHILD3, 'offer').views[0].row.none?.held);
  assert.ok(side(CHILD3, GENERAL3, 'charged').views[0].row.none?.held);
  assert.ok(!side(CHILD3, GENERAL3, 'offer').views[0].row.none);
  for (const [a, b, who] of [
    [
      GENERAL3,
      CHILD3,
      /In the offer, charge 1 is not calculated, because its line and the answer about a passenger under 18 do not match\./,
    ],
    [
      CHILD3,
      GENERAL3,
      /charge 1 is not calculated, because its line and the answer about a passenger under 18 do not match\./,
    ],
  ]) {
    const on = read(made([dui(a)], TWO, { offer: [dui(b)] }));
    assert.match(await on('Short report, as charged'), who);
    assert.match(
      await on('Client report, as charged'),
      /This sheet does not compare the offer with the charges as filed, because your lawyer must first check whether a passenger was under 18\./,
    );
    assert.doesNotMatch(await on('Client report, as charged'), /instead of (?:2|7) years/);
  }
});
test('the totals leave such a count out, in either order, and say so', async () => {
  for (const at of [0, 1]) {
    const counts = at ? [theft(), dui(CHILD3)] : [dui(CHILD3), theft()],
      s = made(counts, TWO),
      v = M.caseView(s),
      max = v.totals.rows.find(r => r.key === 'maximum'),
      on = read(s);
    /* The theft alone: up to 7 years. With the DUI it would be 14. */
    assert.match(max.both || max.together, /^7 years/, `${at}`);
    assert.match(await on('Case'), new RegExp(`Conflicting answer about a passenger on charge ${at + 1}\\.`));
    assert.match(await on('Case'), /The totals leave it out, so they are too low\./);
    assert.match(
      await on('Client report'),
      /They leave out [^.]*, because your lawyer must first check whether a passenger was under 18\./,
    );
    /* The figures that stand are those of the theft, and no passenger raises them. */
    assert.match(await on('Client report'), /Your lawyer still has to check: [^.]*whether a passenger was under 18/);
    assert.ok(!(await on('Client report')).includes(RAISES));
  }
});
test('two DUI counts from one drive: the one whose line fits keeps its figures, and with both lines contradicted no total stands', async () => {
  const pair = (a, b) =>
      made([dui(CHILD2, { passenger: a }, { event: 'A' }), dui(CC2, { passenger: b }, { event: 'A' })], ONE),
    held = s => M.caseView(s).views.map(v => !!v.row.none);
  assert.deepEqual(held(pair('13', '13')), [false, false]);
  assert.deepEqual(held(pair('none', '13')), [true, false]);
  assert.deepEqual(held(pair('13', 'none')), [false, true]);
  assert.deepEqual(held(pair('none', 'none')), [true, true]);
  const on = read(pair('none', 'none'));
  for (const k of ['Case', 'Court view', 'Short report', 'Client report'])
    assert.doesNotMatch(await on(k), /90 days, or restrictive|requires 90 days|5 years/, k);
});
test('beside earlier matters or an alcohol level that do not fit, each contradiction is named, and the client reads one sentence for all', async () => {
  for (const [s, more] of [
    [made([dui(CHILD3)], ONE), /This line is for a third offense/],
    [made([dui(CC2, { bac: '.12', bacAt: 'driving' })], ONE), /alcohol level/],
  ]) {
    const v = first(s),
      on = read(s);
    assert.equal(heldBy(v), 'several');
    assert.ok(v.row.none.text.includes(SAID) && v.row.none.text.includes(WAY));
    assert.match(v.row.none.text, more);
    assert.match(v.row.none.text, /No range, minimum, maximum or fine is shown for it until both are settled\./);
    assert.match(await on('Client report'), /Some of what was entered here does not match the charge/);
    assert.doesNotMatch(await on('Client report'), /must first check whether a passenger|alcohol level fits/);
  }
  const both = read(made([dui(CHILD3)], ONE, { offer: [dui(GENERAL1)] }));
  assert.match(
    await both('Before the short report, as charged'),
    /held back, because its line and more than one of the entries do not match/,
  );
  assert.match(
    await both('Short report, as charged'),
    /charge 1 is not calculated, because its line and more than one of the entries do not match\./,
  );
});

/* ---- a passenger under 18 beside a line that counts none ---- */
test('the sheet of the earlier matters asks there for them alone, and leads to the page of the charge for the rest', () => {
  const sheet = s =>
      flat(app.screen('Case', s, { tab: 'case', held: { case: 'history', changes: false } }, {}, true).seen.join(' ')),
    says = n =>
      `Nothing was changed. Earlier matters are corrected here. The line and its other answers are on the charge page. Until they agree, no figure is shown for charge ${n}.`,
    /* A second offense by the line, and a third one by the entries. */
    both = sheet(made([dui(CHILD2), dui(C2)], TWO));
  assert.ok(both.includes(`${SAID} ${says(1)}`));
  assert.ok(both.includes(`which makes this a third offense. ${says(2)}`));
  assert.doesNotMatch(both, /Correct the entries here|Was there a young passenger/);
  /* The earlier matter fits the line, so nothing is wrong on this sheet. */
  assert.doesNotMatch(sheet(made([dui(CHILD2)], ONE)), /Nothing was changed/);
});
test('with a passenger under 18 on a line without one the figures stand, and Case and the client say what is open', async () => {
  for (const passenger of ['13', '14']) {
    const s = made([dui(GENERAL3, { passenger })], TWO),
      on = read(s);
    assert.equal(figures(first(s)), figures(first(made([dui(GENERAL3)], TWO))));
    assert.match(await on('Client report'), /2 years/);
    assert.ok((await on('Client report')).includes(RAISES), passenger);
    for (const k of ['Case', 'Short report', 'Full report'])
      assert.match(await on(k), /Still open: [^.]*whether the DUI line fits the passenger under 18 who is entered/, k);
  }
  for (const s of [
    made([dui(GENERAL3)], TWO),
    made([dui(GENERAL3, { passenger: '' })], TWO),
    made([dui(CHILD3, { passenger: '13' })], TWO),
    made([charge(BOAT, { passenger: '13' })], []),
  ]) {
    const on = read(s);
    assert.ok(!(await on('Client report')).includes(RAISES));
    assert.doesNotMatch(await on('Case'), /fits the passenger/);
  }
});
test('an offer for a line without the passenger keeps its figures on both sides, and each sheet carries the words of its own side', async () => {
  const s = made([dui(CHILD3, { passenger: '14' })], TWO, { offer: [dui(GENERAL3, { passenger: '14' })] }),
    on = read(s);
  assert.match(await on('Client report, as charged'), /7 years/);
  assert.match(await on('Client report, offer'), /2 years/);
  assert.ok((await on('Client report, offer')).includes(RAISES));
  assert.ok(!(await on('Client report, as charged')).includes(RAISES));
  assert.match(await on('Case, offer'), /Still open: [^.]*whether the DUI line fits the passenger under 18/);
  for (const k of ['Short report, as charged', 'Client report, as charged'])
    assert.doesNotMatch(await on(k), /not compared|does not compare/, k);
});

/* ---- a line for a commercial vehicle, and the answer that the person was no commercial driver ---- */
test('a line for a commercial vehicle keeps the loss of the commercial license while the answer says no, and Charge detail names the conflict', async () => {
  const WORDS =
      'This line is for a commercial vehicle, and you answered that the person was not a commercial driver. The two do not fit together.',
    rules = s => M.caseView(s).consequences.map(m => m.rule.id),
    of = (id, commercial) => made([dui(id, { commercial })], []);
  for (const commercial of ['no', '', 'yes']) assert.ok(rules(of(TRUCK1, commercial)).includes('cdl-dui'), commercial);
  assert.equal(figures(first(of(TRUCK1, 'no'))), figures(first(of(TRUCK1, ''))));
  const on = read(of(TRUCK1, 'no'));
  assert.ok((await on('Charge detail 1')).includes(WORDS));
  assert.match(await on('Driving'), /1-year loss of commercial driving privileges/);
  for (const s of [of(TRUCK1, ''), of(TRUCK1, 'yes'), of(MIXED1, 'no'), of(GENERAL1, 'no')])
    assert.ok(!(await read(s)('Charge detail 1')).includes(WORDS));
  /* These lines do not say which vehicle it was, so the answer settles it. */
  for (const id of [MIXED1, GENERAL1]) assert.ok(!rules(of(id, 'no')).includes('cdl-dui'), `${id}`);
});

/* ---- the words beside the figures while an earlier matter is open ---- */
const UNDATED = () => [matter(2021, { convicted: '' })],
  /* Sentenced on the day of the present sentence: whether it counts is not settled. */
  SAME_DAY = () => [matter(2021, { sentenced: '2026-09-30' })];
test('Court view says “History open” beside the first figure and beside the totals while an earlier DUI matter is open', async () => {
  const court = async (...x) => read(made(...x))('Court view');
  for (const [name, x] of Object.entries({
    'a day is missing': [[dui(C2)], UNDATED()],
    'nobody has answered': [[dui(C2)], null],
    'sentenced on the same day': [[dui(LEVEL1)], SAME_DAY()],
  }))
    assert.ok(times(await court(...x), 'History open') >= 1, name);
  /* Two charges bring the block with the totals. */
  const two = await court([dui(C2), theft()], UNDATED());
  assert.ok(times(two, 'History open') >= 2);
  assert.match(two, /in the totals.{0,200}History open.{0,60}Total exposure/);
  for (const x of [
    [[dui(C2)], ONE],
    [[dui(LEVEL1)], []],
    [[dui(C2), theft()], ONE],
    [[theft()], UNDATED()],
  ])
    assert.doesNotMatch(await court(...x), /History open/);
  /* A held count has no figure to stand beside. */
  assert.doesNotMatch(await court([dui(C2)], []), /History open/);
});
test('the heading for the client gives the number of a DUI as not confirmed while an earlier DUI matter is open, and no figure moves', async () => {
  const second = 'DUI, treated as a second offense, not confirmed yet (first-degree misdemeanor)';
  assert.deepEqual(heading(made([dui(C2)], UNDATED())), [second]);
  assert.deepEqual(heading(made([dui(C2)], null)), [second]);
  assert.deepEqual(heading(made([dui(LEVEL1)], SAME_DAY())), [
    'DUI, treated as a first offense, not confirmed yet (misdemeanor)',
  ]);
  /* The other charge of the case keeps its words. */
  assert.deepEqual(heading(made([dui(C2), theft()], UNDATED())).slice(1), [
    'Theft by unlawful taking (third-degree felony)',
  ]);
  /* Settled entries, and entries that bring no earlier offense. */
  assert.deepEqual(heading(made([dui(C2)], ONE)), ['DUI, treated as a second offense (first-degree misdemeanor)']);
  assert.deepEqual(heading(made([dui(LEVEL1)], [])), ['DUI, treated as a first offense (misdemeanor)']);
  for (const [s, min] of [
    [made([dui(C2)], UNDATED()), /90 days/],
    [made([dui(LEVEL1)], SAME_DAY()), /48 hours/],
  ]) {
    const t = await read(s)('Client report');
    assert.match(t, min);
    assert.match(t, /not confirmed yet/);
    assert.match(t, /Your lawyer still has to check: [^.]*earlier DUI cases/);
  }
});

test('while nobody has answered about earlier DUI matters, a third and a fourth offense say so like a second one', async () => {
  const CHILD = { passenger: '14' },
    s = made([dui(C2), dui(CHILD3, CHILD), dui(GENERAL4)], null);
  assert.deepEqual(heading(s), [
    'DUI, treated as a second offense, not confirmed yet (first-degree misdemeanor)',
    'DUI, treated as a third offense, not confirmed yet (third-degree felony)',
    'DUI, treated as a fourth or later offense, not confirmed yet (third-degree felony)',
  ]);
  for (const id of [CHILD3, GENERAL4]) {
    const alone = made([dui(id, CHILD)], null);
    assert.ok(times(await read(alone)('Court view'), 'History open') >= 1, String(id));
    /* The words are all that changes with the answer. */
    const settled = made([dui(id, CHILD)], id === CHILD3 ? TWO : [...TWO, matter(2018)]);
    assert.deepEqual(figures(first(alone)), figures(first(settled)));
    assert.equal(M.openWords(first(settled)), '');
    assert.doesNotMatch(heading(settled)[0], /not confirmed yet/);
  }
  /* The highest number that the list prints. */
  const fifth = 'DUI, treated as a fifth or later offense';
  assert.deepEqual(heading(made([dui(C5)], null)), [`${fifth}, not confirmed yet (second-degree felony)`]);
  assert.deepEqual(heading(made([dui(C5)], [...TWO, matter(2018), matter(2017)])), [`${fifth} (second-degree felony)`]);
  /* Another offense does not ask. */
  assert.equal(M.openWords(first(made([theft()], null))), '');
});

/* ---- the words over the table of readings ---- */
test('a page that lists what each reading would bring does not say that no figure is shown', async () => {
  const NO = /No range, minimum, maximum or fine is shown/,
    YES = 'No result stands for it until the two agree. What each reading would bring is listed below.',
    crossed = () => [matter(2021, { convicted: '2021-05-10' })];
  for (const l of [[], crossed(), [matter(2021, { what: 'refusal' })]]) {
    const s = made([dui(C2)], l),
      on = read(s);
    assert.ok(first(s).readings.length > 1);
    for (const k of ['Charge detail 1', 'Full report']) {
      assert.ok((await on(k)).includes(YES), k);
      assert.doesNotMatch(await on(k), NO, k);
      assert.match(await on(k), /What each reading would bring/, k);
    }
    /* These pages print no table. */
    for (const k of ['Case', 'Court view', 'Short report']) {
      assert.match(await on(k), NO, k);
      assert.ok(!(await on(k)).includes(YES), k);
    }
  }
  /* An alcohol level or a passenger has no second reading, so nothing is listed. */
  for (const s of [made([dui(C2, { bac: '.12', bacAt: 'driving' })], ONE), made([dui(CHILD3)], TWO)]) {
    const on = read(s);
    for (const k of ['Charge detail 1', 'Full report']) {
      assert.match(await on(k), NO, k);
      assert.doesNotMatch(await on(k), /What each reading would bring/, k);
    }
  }
});

/* ---- the same rules in less usual cases ---- */
test('a count that is held for its passenger or its alcohol level gives its number as not confirmed too while an earlier DUI matter is open', () => {
  const second = 'DUI, treated as a second offense',
    LEVEL = { bac: '.12', bacAt: 'driving' };
  for (const [id, facts, why] of [
    [CHILD2, {}, 'passenger'],
    [C2, LEVEL, 'level'],
  ]) {
    for (const l of [UNDATED(), SAME_DAY(), null]) {
      const s = made([dui(id, facts)], l);
      assert.equal(heldBy(first(s)), why);
      assert.deepEqual(heading(s), [second + ', not confirmed yet'], why);
    }
    assert.deepEqual(heading(made([dui(id, facts)], ONE)), [second], why);
  }
});
test('a DUI after diversion reads as not confirmed while its earlier case is open, and names every subsection where the line needs them', () => {
  const AFTER = 2727, // § 3802(h)(1), underlying violation of § 3802(c), (d), M-1
    diverted = o => [
      matter(2021, { what: 'completed', accepted: '', completed: '', convicted: '', sentenced: '', ...o }),
    ],
    name = 'DUI following diversion';
  for (const l of [diverted(), null])
    assert.deepEqual(heading(made([dui(AFTER)], l)), [name + ', not confirmed yet (first-degree misdemeanor)']);
  assert.deepEqual(heading(made([dui(AFTER)], diverted({ accepted: '2021-03-10', completed: '2021-09-10' }))), [
    name + ' (first-degree misdemeanor)',
  ]);
  /* Without an earlier case the line does not fit, and the client reads which one it is. */
  assert.deepEqual(heading(made([dui(AFTER)], [])).map(flat), [name + ': underlying violation of § 3802(c), (d)']);
});
test('beside other charges Case names the way out too, and says it once for several counts', async () => {
  const one = await read(made([dui(CHILD3), theft()], TWO))('Case'),
    two = await read(made([dui(CHILD2), dui(CC2), theft()], ONE))('Case');
  assert.match(one, /Conflicting answer about a passenger on charge 1\./);
  for (const t of [one, two]) assert.equal(times(t, WAY), 1);
  assert.match(two, /Conflicting answer about a passenger on charges 1 and 2\./);
  /* An alcohol level that does not fit has no such way out. */
  const level = await read(made([dui(C2, { bac: '.12', bacAt: 'driving' }), theft()], ONE))('Case');
  assert.ok(level.includes('Conflicting alcohol level') && !level.includes(WAY));
});
test('Case names the passenger beside the line first, however much else is open', async () => {
  const s = made([dui(GENERAL3, { passenger: '14' }), charge(98)], null, { prs: null, prsBasis: '' });
  assert.match(
    await read(s)('Case'),
    /Still open: whether the DUI line fits the passenger under 18 who is entered \(charge 1\);[^.]* and \d+ more\./,
  );
});
test('on an offer the passenger alone does not tell the client to wait, and on the charges as filed it does', async () => {
  const WAIT = /Do not decide whether to plead from these figures/,
    sure = (id, passenger) => dui(id, { passenger, dw: 'no' }),
    on = read(made([sure(GENERAL3, '14')], TWO, { offer: [sure(GENERAL3, '14')] }));
  for (const [k, waits] of [
    ['Client report, as charged', true],
    ['Client report, offer', false],
  ]) {
    assert.ok((await on(k)).includes(RAISES), k);
    assert.equal(WAIT.test(await on(k)), waits, k);
  }
  /* Another open fact still does. */
  const open = read(made([sure(GENERAL3, '14')], TWO, { offer: [dui(GENERAL3, { passenger: '14' })] }));
  assert.match(await open('Client report, offer'), WAIT);
});
test('the page of the charge shows the conflict with a commercial vehicle above the figures, and Court view does not', async () => {
  const s = made([dui(TRUCK1, { commercial: 'no' })], []),
    { marks, keys, rest } = M.notesOnPage(first(s)),
    has = l => l.some(n => /^This line is for a commercial vehicle, and you answered/.test(n.text));
  assert.deepEqual([marks, keys, rest].map(has), [true, false, false]);
  assert.doesNotMatch(await read(s)('Court view'), /not a commercial driver/);
});
test('without a day of the offense the answer about this charge is said once, after what the days decide', () => {
  /* The first matter counts through June 1, 2025, the second from March 1 or 2, 2024 on, so a first offense fits on no day, for three reasons in turn. */
  const day = d => matter(2021, { offense: d, convicted: d, sentenced: d }),
    dates = { offense: '', hearing: '', sentencing: '' },
    why = (id, facts, ...l) => first(made([dui(id, facts)], l.map(day), { dates })).row.none.text;
  for (const [id, facts, words] of [
    [1928, {}, SAID],
    [LEVEL1, { bac: '.20', bacAt: 'driving' }, 'You entered a level outside that for the time of the offense.'],
  ]) {
    const several = why(id, facts, '2015-06-01', '2024-03-01'),
      one = why(id, facts, '2019-06-01');
    assert.match(several, /this line fits on no day/);
    assert.equal(times(several, words), 1, `${id}`);
    assert.ok(several.lastIndexOf('From June 2, 2025') < several.indexOf(words), `${id}`);
    assert.match(one, /makes this a second offense\. No day is entered for this offense, but this is so on every day/);
    assert.equal(times(one, words), 1, `${id}`);
  }
});

/* ---- a score that two readings leave open ---- */
test('a score that is still open does not make the number of a DUI uncertain, and Court view goes on to name it', async () => {
  /* At a score of 1, 2 or 3 an earlier DUI is on record, and how it counts there is a question of the score. */
  const second = 'DUI, treated as a second offense',
    grade = '(first-degree misdemeanor)',
    OLD = () => [matter(2010)];
  for (const prs of ['0', '1', '2', '3', '4']) {
    const at = (charges, l) => made(charges, l, { prs }),
      open = ['1', '2', '3'].includes(prs) ? 'History open' : '';
    assert.deepEqual(heading(at([dui(C2)], ONE)), [`${second} ${grade}`], prs);
    /* More than ten years ago, so this is a first offense again. */
    assert.deepEqual(heading(at([dui(LEVEL1)], OLD())), ['DUI, treated as a first offense (misdemeanor)'], prs);
    /* A matter that is itself open still makes the number uncertain, whatever the score. */
    for (const l of [UNDATED(), null])
      assert.deepEqual(heading(at([dui(C2)], l)), [`${second}, not confirmed yet ${grade}`], prs);
    for (const s of [at([dui(C2)], ONE), at([dui(LEVEL1)], OLD())]) assert.equal(M.openWords(first(s)), open, prs);
  }
  const s = made([dui(C2)], ONE, { prs: '2' }),
    on = read(s);
  assert.ok(times(await on('Court view'), 'History open') >= 1);
  assert.doesNotMatch(await on('Client report'), /not confirmed yet/);
});
test('a second offense that can only rest on another DUI of the same case is not confirmed either, at any score', async () => {
  /* Nothing earlier is entered, or one matter for a third offense. Whether the other drive counts is open. */
  const drives = (id, l, prs) => made([dui(id, {}, { event: 'A' }), dui(LEVEL1, {}, { event: 'B' })], l, { prs });
  for (const prs of ['0', '2']) {
    const s = drives(C2, [], prs);
    assert.ok(!first(s).row.none);
    assert.deepEqual(heading(s), [
      'DUI, treated as a second offense, not confirmed yet (first-degree misdemeanor)',
      'DUI, treated as a first offense (misdemeanor)',
    ]);
    assert.ok(times(await read(s)('Court view'), 'History open') >= 1, prs);
    assert.deepEqual(heading(drives(GENERAL3, ONE, prs)).slice(0, 1), [
      'DUI, treated as a third offense, not confirmed yet (second-degree misdemeanor)',
    ]);
  }
  /* With the earlier matter entered nothing rests on the other drive. */
  assert.deepEqual(heading(drives(C2, ONE, '0')).slice(0, 1), [
    'DUI, treated as a second offense (first-degree misdemeanor)',
  ]);
});

/* ---- a held count beside its other answers and beside other counts ---- */
test('a line for a commercial vehicle that is held back still names the answer that nobody was a commercial driver', async () => {
  const WORDS =
      'This line is for a commercial vehicle, and you answered that the person was not a commercial driver. The two do not fit together.',
    TRUCK2 = 2184, // § 3802(f)(1)(i), second offense
    CHILD_TRUCK1 = 2182; // the same, first offense with a minor occupant
  for (const [id, l, why] of [
    [CHILD_TRUCK1, [], 'passenger'],
    [TRUCK2, [], 'number'],
  ]) {
    const s = made([dui(id)], l),
      on = read(s);
    assert.equal(heldBy(first(s)), why);
    assert.ok(M.caseView(s).consequences.some(m => m.rule.id === 'cdl-dui'));
    for (const k of ['Charge detail 1', 'Full report']) assert.equal(times(await on(k), WORDS), 1, `${why}, ${k}`);
    /* It moves no figure, so the short report leaves it out here as for a charge with figures. */
    for (const k of ['Case', 'Court view', 'Short report', 'Client report'])
      assert.ok(!(await on(k)).includes(WORDS), `${why}, ${k}`);
    for (const commercial of ['yes', ''])
      assert.ok(!(await read(made([dui(id, { commercial })], l))('Charge detail 1')).includes(WORDS));
  }
  /* Without a day that stands for one, no loss is listed that the answer could speak against. */
  const odd = made([dui(TRUCK1, { offenseDate: '2026-02-30' })], []);
  assert.ok(first(odd).row.none);
  assert.ok(!(await read(odd)('Charge detail 1')).includes(WORDS));
});
test('page one of the client names the passenger once where one count is held for it and another can go up for it', async () => {
  const s = made([dui(CHILD3), dui(GENERAL3, { passenger: '14' })], TWO),
    [page] = (await app.report('client', s)).map(p => flat(p.join(' '))),
    LIST = /Your lawyer still has to check: ([^.]*)\. /;
  assert.ok(page.includes(RAISES));
  assert.doesNotMatch((page.match(LIST) || [''])[0], /passenger/);
  assert.equal(times(page, RAISES), 1);
  /* The count that is left out keeps its reason. */
  assert.match(
    page,
    /They leave out charge 1, because your lawyer must first check whether a passenger was under 18\./,
  );
  /* Without the sentence of its own the list names it. */
  const [other] = (await app.report('client', made([dui(CHILD3), dui(GENERAL3)], TWO))).map(p => flat(p.join(' ')));
  assert.ok(!other.includes(RAISES));
  assert.match(other.match(LIST)[1], /whether a passenger was under 18/);
});
test('two like counts keep the words that tell them apart while one of them is held back', () => {
  const names = (a, b, l = ONE) => heading(made([a, b], l)).map(flat),
    HIGH = 'DUI: highest rate of alcohol, treated as a second offense',
    UNSAFE = 'DUI: general impairment/incapable of safe driving, treated as a second offense',
    M1 = ' (first-degree misdemeanor)';
  /* For the passenger, for the alcohol level, both, and neither. */
  assert.deepEqual(names(dui(CC2), dui(CHILD2, { passenger: '14' })), [HIGH, UNSAFE + M1]);
  assert.deepEqual(names(dui(CHILD2, { passenger: '14' }), dui(CC2)), [UNSAFE + M1, HIGH]);
  assert.deepEqual(names(dui(C2, { bac: '.12', bacAt: 'driving' }), dui(CHILD2, { passenger: '14' })), [
    HIGH,
    UNSAFE + M1,
  ]);
  assert.deepEqual(names(dui(CC2), dui(CHILD2)), [HIGH, UNSAFE]);
  assert.deepEqual(names(dui(CC2, { passenger: '14' }), dui(CHILD2, { passenger: '14' })), [HIGH + M1, UNSAFE + M1]);
  /* Another number or another grade tells them apart already. Only one earlier case is entered,
     so the third offense can only rest on the other count. */
  assert.deepEqual(names(dui(CHILD3), dui(C2)), [
    'DUI, treated as a third offense, not confirmed yet',
    'DUI, treated as a second offense' + M1,
  ]);
});
test('the client sheet speaks of its figures only while a charge has some', async () => {
  const ODD = { offenseDate: '2026-02-30' },
    client = async (...x) => flat((await app.report('client', made(...x))).flat().join(' ')),
    ALL = /Do not decide whether to plead yet\. Your lawyer must first (?:check|settle) /,
    SOME = /Do not decide whether to plead from these figures\. They leave out charge 1, because /,
    NONE = 'There are no numbers here, because the date entered for charge 2 is not a real day.';
  /* Held for the passenger, for the earlier matters and for the alcohol level. */
  for (const [held, l] of [
    [dui(CHILD2), ONE],
    [dui(C2), []],
    [dui(C2, { bac: '.12', bacAt: 'driving' }), ONE],
  ]) {
    const alone = await client([held, dui(GENERAL1, ODD)], l);
    assert.match(alone, ALL);
    assert.doesNotMatch(alone, /these figures/);
    assert.ok(alone.includes(NONE));
    /* A charge that is part of another one has figures of its own on a later page. The first page has no number all the same. */
    const part = { ...theft(), outcome: 'merged' };
    for (const x of [
      [held, part],
      [held, dui(GENERAL1, ODD), part],
    ]) {
      const [page] = (await app.report('client', made(x, l))).map(p => flat(p.join(' ')));
      assert.match(page, ALL);
      assert.doesNotMatch(page, /these figures|Longest sentence the law allows/);
    }
    /* A third charge that has figures brings the other words back. */
    const beside = await client([held, dui(GENERAL1, ODD), theft()], l);
    assert.match(beside, SOME);
    assert.doesNotMatch(beside, ALL);
  }
});
