/* What stands beside the figures of a charge while a choice is open: the notes, the warnings, the name of the line, the ruling of the court and the day that the figures take for granted. Two windows gave one thing two values, and no page may state one of them as if it were settled, whichever window saved first. What both versions say stays.
   Every expected figure was worked out by hand from the statute or the printed matrix. All cases here are made up. */
import { M, assert, done, server, test } from './setup.mjs';
import { reader } from '../tools/words.mjs';
const app = await reader(server),
  { blankHistory } = await server.ssrLoadModule('/src/engine/history.mjs'),
  load = p => server.ssrLoadModule('/src/app/' + p),
  [Merge, Saved, Spoken, Currency, Store] = await Promise.all(
    ['merge.js', 'saved.js', 'spoken.js', 'currency.js', 'store.js'].map(load),
  );
test.after(done);

const AGG = 98,
  CHILD = 86,
  RETAIL = 595,
  MURDER = 22,
  CUSTODY = 201,
  PROMO = 2733,
  PROMO3 = 2734,
  DUI = 1927,
  SECOND = 2034,
  REFUSED = 1944,
  charge = (uid, id, facts, more) => ({
    uid,
    n: +uid.slice(1),
    spec: { offense: id },
    facts: M.blankFactsOf(facts),
    own: null,
    ...more,
  }),
  blank = structuredClone(Store.state.current),
  NOW = '2026-12-30T10:00',
  /* A case with the offense on August 12, 2026, unless o says something else. */
  caseOf = (charges, { offense = '2026-08-12', ...o } = {}) => ({
    ...blank,
    id: 'demo1',
    label: 'DEMO ONLY',
    prs: '2',
    prsBasis: 'record',
    now: NOW,
    dates: { ...blank.dates, offense },
    charges,
    ...o,
  }),
  change = (c, fn) => {
    const x = structuredClone(c);
    fn(x);
    return x;
  },
  both = (c, f, g) => {
    const x = Saved.unpack(
      Merge.mergeCase(Saved.pack(c), Saved.pack(change(c, f)), Saved.pack(change(c, g)), 'me').value,
      blank,
    );
    assert.ok(Merge.openSplits(x).length, 'the two versions are not in conflict');
    return { ...x, now: c.now };
  },
  /* Both orders: whichever window saved first. */
  orders = (c, f, g) => [both(c, f, g), both(c, g, f)],
  fact = (k, x) => c => (c.charges[0].facts[k] = x),
  WEAPON = [fact('dw', 'used'), fact('dw', 'possessed')],
  plain = t =>
    String(t)
      .replace(/[\u200b\u2060]/g, '')
      .replace(/[\u00a0\s]+/g, ' ')
      .trim(),
  /* The words of one page as someone reads them, line by line. */
  screen = (name, c, patch = { tab: 'case' }, props = {}) => app.screen(name, c, patch, props).seen.map(plain),
  casePage = c => screen('Case', c),
  detail = (c, uid = 'a1') => screen('Detail', c, { tab: 'case', open: { uid } }, { onBack() {}, backLabel: 'Case' }),
  row = (l, start) => l.find(t => t.startsWith(start)) || '',
  none = (l, re, why) => assert.deepEqual(l.filter(t => re.test(t)).slice(0, 3), [], why);

/* ---- no version has the law ---- */
test('where no version has the law for the day of a charge, no page says that no rule was found or that a choice brings figures', () => {
  /* The guidelines in the app cover offenses from January 1, 2024 on, 204 Pa. Code § 303a.2(a)(3). A first-degree felony brings at least the federal firearm bar, 18 U.S.C. § 922(g)(1), so “No rule found” would be false. */
  const two = [charge('a1', AGG), charge('a2', RETAIL)];
  for (const [name, c, f, g, why] of [
    [
      'two days in 2023',
      caseOf(two),
      x => (x.dates.offense = '2023-05-01'),
      x => (x.dates.offense = '2023-06-01'),
      'Choose the day of the offense to see why this charge is not calculated.',
    ],
    [
      'two plea hearings before the offense',
      caseOf(two),
      x => (x.dates.hearing = '2026-05-01'),
      x => (x.dates.hearing = '2026-06-01'),
      'Choose one answer for “Day of the plea hearing” to see why this charge is not calculated.',
    ],
  ])
    for (const held of orders(c, f, g)) {
      const l = detail(held),
        all = casePage(held);
      assert.ok(l.includes(why), name);
      assert.ok(row(all, '1 Aggravated assault').includes(why), name);
      assert.ok(plain(Spoken.sayAnswer(M.caseView(held).views[0])).includes(why.slice(0, -1)), name);
      none(l, /No rule found|None found|to see these figures|No list of consequences/, name);
      none(all, /to see these figures|^If convicted|No charge here could bring a sentence|8th Edition/, name);
      assert.ok(all.includes('No totals'), name);
      /* No choice gives the charge a place in the matrix. */
      none(screen('Matrix', held, { tab: 'matrix' }), /to see where/, name);
    }
  const [days] = orders(
    caseOf(two),
    x => (x.dates.hearing = '2026-05-01'),
    x => (x.dates.hearing = '2026-06-01'),
  );
  assert.ok(
    casePage(days).includes('Choose one answer for “Day of the plea hearing” to see why there are no totals.'),
    'the two versions have two reasons',
  );
});
test('the reason that every version gives for a charge without its law stands, and the lists speak for the other charge', () => {
  /* The weapon is open, and the day of charge 1 is not. Retail theft, F-3: gravity 7, at score 2 the matrix has 2 to 5 months. */
  const c = caseOf([charge('a1', AGG, { offenseDate: '2023-05-01' }), charge('a2', RETAIL)]);
  for (const held of orders(c, ...WEAPON)) {
    const l = detail(held),
      all = casePage(held),
      x = M.caseView(held).views[0];
    assert.ok(Currency.lacksLaw(x));
    assert.match(l.join('\n'), /^The offense is from May 1, 2023\. The Eighth Edition covers offenses from January 1/m);
    none(l, /to see |No rule found/);
    assert.match(row(all, '1 Aggravated assault'), /Outside this app/);
    assert.doesNotMatch(row(all, '1 Aggravated assault'), /Deadly weapon/, 'neither of the two answers');
    assert.match(row(all, '2 Retail theft'), /Minimum 2 to 5 months/);
    for (const t of [
      'If convicted on charge 2',
      'Not in the totals: charge 1 (not calculated for the day of the offense).',
      'These numbers cover charge 2 only. Charge 1 needs a separate review. We cannot give a total for both charges.',
    ])
      assert.ok(all.includes(t), t);
    assert.ok(!all.includes('If convicted on every charge'));
  }
});

/* ---- the ruling of the court ---- */
test('the page of a charge names neither of two rulings on the earlier convictions', () => {
  /* 42 Pa.C.S. § 9714(a)(1): at least 10 years. (a)(2): at least 25. */
  const crime = (id, year, event, more) => ({
      id,
      kind: 'violent',
      how: 'conviction',
      listed: 'yes',
      offense: `${year - 1}-06-01`,
      convicted: `${year}-04-01`,
      sentenced: `${year}-04-28`,
      confined: 'yes',
      released: `${year + 2}-06-01`,
      event,
      ...more,
    }),
    c = caseOf([charge('a1', AGG)], {
      history: {
        ...blankHistory(),
        violent: 'some',
        sexual: 'none',
        dui: 'none',
        older: 'none',
        list: [crime('p1', 2008, 'A'), crime('p2', 2016, 'B', { strike: 'yes' })],
        notice: { violent: 'yes', sexual: '' },
      },
    }),
    ruled = x => y => (y.history.ruling = { ...y.history.ruling, violent: x }),
    asked = l => row(l, 'Earlier convictions: crimes of violence');
  assert.match(asked(detail(change(c, ruled('one')))), /One counts: at least 10 years, as ruled$/);
  for (const held of orders(c, ruled('one'), ruled('two')))
    assert.equal(asked(detail(held)), 'Earlier convictions: crimes of violence Two entries, not chosen');
  /* An open score is no ruling. */
  for (const held of orders(
    change(c, ruled('one')),
    x => (x.prs = '1'),
    x => (x.prs = '3'),
  ))
    assert.match(asked(detail(held)), /One counts: at least 10 years, as ruled$/);
});

/* ---- the notes on a line ---- */
test('a note that only one version brings stands on no page, and a sentence says that it waits', () => {
  /* A first DUI, and a first one with a refused test: up to 6 months, 75 Pa.C.S. § 3803(a)(1), (b)(2). A passenger under 18 and an accident each belong to another line, §§ 3803(b)(5), 3804(b), (c.1). */
  const WRONG = /passenger under 18 is entered|with a death or a serious injury is entered|If one injured anyone/;
  for (const [id, k, a, b, asks] of [
    [REFUSED, 'passenger', 'none', '14', 'Was there a young passenger?'],
    [DUI, 'hurt', 'no', 'yes', 'Did an accident kill or seriously injure someone else?'],
  ]) {
    const c = caseOf([charge('a1', id)], { prs: '0' }),
      says = `Choose one answer for “${asks}” on charge 1 to see every note on this charge.`;
    assert.match(detail(change(c, fact(k, b))).join('\n'), WRONG, 'one version says that the line is the wrong one');
    const drawn = orders(c, fact(k, a), fact(k, b)).map(held => {
      const l = detail(held);
      assert.ok(l.includes(says), says);
      assert.ok(row(casePage(held), '1 DUI').includes(says), says);
      none(l, WRONG);
      assert.match(l.join('\n'), /\nMaximum\n6 months\n/, 'the figures are the same, so they stand');
      return M.notesFor(M.caseView(held).views[0], true).map(n => n.text);
    });
    assert.deepEqual(drawn[0], drawn[1], 'which window saved first changes nothing');
    assert.ok(drawn[0].length > 0, 'the notes of both versions stay');
    /* The score is open as well. It holds the range, and the answer holds the note. */
    for (const held of orders(
      c,
      x => ((x.prs = '1'), fact(k, a)(x)),
      x => ((x.prs = '3'), fact(k, b)(x)),
    )) {
      const l = detail(held);
      assert.ok(l.includes('Choose the prior record score to see this range.'));
      assert.ok(l.includes(says), says);
      none(l, WRONG);
    }
  }
  /* The score alone has its own sentence, and no second one names it again. */
  for (const held of orders(
    caseOf([charge('a1', DUI)]),
    x => (x.prs = '1'),
    x => (x.prs = '3'),
  ))
    none(detail(held), /every note on this charge/);
});
test('a notice about days that only one version brings waits, and the figures that both versions bring stand', () => {
  /* Aggravated assault, § 2702(a)(1), at score 0: 36 to 48 months, 204 Pa. Code § 303a.14, and up to 20 years, 18 Pa.C.S. § 1103(1). No figure rests on whether a plea came after sentencing. */
  const LATE = /is after sentencing on November 10, 2026/,
    RANGE = /36 to 48 months/,
    days = (hearing, sentencing, plea) =>
      caseOf([charge('a1', AGG), charge('a2', RETAIL)], {
        prs: '0',
        dates: { ...blank.dates, offense: '2026-08-12', hearing, sentencing },
        events: [{ id: 'e1', kind: 'conviction', at: plea }],
      }),
    c = days('', '2026-11-10', '2026-10-01'),
    plea = at => x => (x.events[0].at = at),
    court = x => [0, 1, 2].flatMap(page => screen('Court', { ...x, page })).filter(t => !/^Next|^Back/.test(t));
  assert.match(detail(change(c, plea('2026-12-01'))).join('\n'), LATE, 'one version has the notice');
  for (const held of orders(c, plea('2026-10-05'), plea('2026-12-01'))) {
    const v = M.caseView(held),
      all = casePage(held);
    assert.deepEqual(
      v.views.map(x => [x.wait, !!x.range]),
      [
        [undefined, true],
        [undefined, true],
      ],
    );
    none([...all, ...court(held)], LATE, 'a notice of one version stands on no page');
    none([...all, ...court(held)], /to see (?:these figures|this range|this figure)/);
    assert.match(row(all, '1 Aggravated assault'), RANGE);
    assert.ok(all.includes('Choose one time for “Plea or verdict” to see every note on these totals.'));
    for (const uid of ['a1', 'a2']) {
      const l = detail(held, uid);
      none(l, LATE);
      assert.ok(l.includes('Choose one time for “Plea or verdict” to see every note on this charge.'), uid);
    }
    assert.match(detail(held).join('\n'), /\nMaximum\n20 years\b/);
  }
  /* The score is open as well. It holds the range, and the notice still stands nowhere. */
  for (const held of orders(
    c,
    x => ((x.prs = '1'), plea('2026-10-05')(x)),
    x => ((x.prs = '2'), plea('2026-12-01')(x)),
  )) {
    const l = detail(held);
    none([...l, ...casePage(held)], /is after sentencing|36 to 48 months/);
    assert.ok(l.includes('Choose the prior record score to see this range.'));
    assert.ok(l.includes('Choose one time for “Plea or verdict” to see every note on this charge.'));
  }
  /* The hearing is late in both versions, so its notice stands once, beside the figures. */
  for (const held of orders(days('2026-12-15', '2026-11-10', '2026-10-01'), ...WEAPON))
    assert.equal(detail(held).filter(t => LATE.test(t)).length, 1);
  /* A charge whose law is not in the app has no figure in either version. Its page still says that a note waits. */
  const old = { ...c, dates: { ...c.dates, offense: '2023-05-01' } };
  assert.match(detail(change(old, plea('2026-11-31'))).join('\n'), /2026-11-31, is not on the calendar/);
  for (const held of orders(old, plea('2026-10-05'), plea('2026-11-31'))) {
    const l = detail(held);
    assert.match(l.join('\n'), /^The offense is from May 1, 2023\./m);
    none(l, /is not on the calendar|to see (?:these figures|this range)/);
    assert.ok(l.includes('Choose one time for “Plea or verdict” to see every note on this charge.'));
  }
  /* One version took the charge out, so there are no two pages to compare. */
  assert.ok(
    detail(
      both(
        old,
        x => x.charges.pop(),
        x => (x.charges[1].facts.dw = 'used'),
      ),
      'a2',
    ).includes('Choose whether charge 2 stays in the case to see the rest of this charge.'),
  );
  /* A sentencing before the offense holds the figures of one version, so they wait. */
  for (const held of orders(
    c,
    x => (x.dates.sentencing = '2026-08-01'),
    x => (x.dates.sentencing = '2026-11-15'),
  )) {
    const l = detail(held);
    assert.ok(l.includes('Choose one answer for “Day of sentencing” to see these figures.'));
    none([...l, ...casePage(held)], RANGE);
  }
});
test('a case without totals says that no charge could bring a sentence only where that is so in every version', () => {
  const NONE = 'No charge here could bring a sentence, so there are no totals.',
    ODD = [{ id: 'e1', kind: 'conviction', at: '2026-11-31' }],
    one = (outcome, dates, events = ODD) =>
      caseOf([charge('a1', AGG, {}, { outcome })], { dates: { ...blank.dates, ...dates }, events }),
    offense = day => x => (x.dates.offense = day),
    ended = outcome => x => (x.charges[0].outcome = outcome);
  /* A plea on a day that is none on the calendar holds no charge. */
  assert.ok(casePage(one('withdrawn', { offense: '2026-08-12' })).includes(NONE));
  for (const [c, f, g, why] of [
    /* The offense is on no day of the calendar, or after sentencing. */
    [
      one('', { offense: '2026-08-12', sentencing: '2026-09-01' }),
      offense('2026-02-30'),
      offense('2026-10-10'),
      'Choose the day of the offense to see why there are no totals.',
    ],
    [
      one('acquitted', { offense: '2026-10-10', sentencing: '2026-09-01' }),
      ended(''),
      ended('withdrawn'),
      'Choose how charge 1 ended to see why there are no totals.',
    ],
  ])
    for (const held of orders(c, f, g)) {
      const l = casePage(held);
      assert.ok(l.includes('No totals') && l.includes(why), why);
      assert.ok(!l.includes(NONE), why);
    }
  for (const held of orders(
    one('withdrawn', { offense: '2026-08-12' }),
    x => (x.events[0].at = '2026-09-31'),
    x => (x.events[0].at = '2026-02-30'),
  )) {
    const l = casePage(held);
    assert.ok(l.includes(NONE));
    assert.ok(l.includes('Choose one time for “Plea or verdict” to see every note on these totals.'));
  }
  /* The offer is gone in one version, and in the other one its charge is held for the days. */
  const offered = caseOf([charge('a1', AGG)], {
      dates: { ...blank.dates, offense: '2026-10-10', sentencing: '2026-09-01' },
      offer: [charge('b1', RETAIL)],
    }),
    l = casePage({
      ...both(
        offered,
        x => (x.offer = null),
        x => (x.offer[0].facts.dw = 'used'),
      ),
      side: 'offer',
    });
  assert.ok(l.includes('No totals with the offer'));
  assert.ok(l.includes('Choose one version of the offer to see why there are no totals.'));
  assert.ok(!l.includes(NONE));
});
test('what each reading of a line that does not fit would bring waits for the choice of its score', () => {
  /* DUI, § 3802(c), second offense, beside the answer that there is no earlier matter. Gravity score 9 as filed: 3 to 6 months at score 0 and 12 to 18 months at score 4, 204 Pa. Code § 303a.14. */
  const c = caseOf([charge('a1', SECOND)], { history: { ...blankHistory(), dui: 'none' } }),
    score = x => y => (y.prs = x),
    READS = 'What each reading would bring',
    WAITS = 'Choose the prior record score to see what each reading would bring.',
    one = detail(change(c, score('4')));
  assert.ok(one.includes(READS));
  assert.match(one.join('\n'), /Guideline range at score 4\nMinimum 12 to 18 months/);
  for (const held of orders(c, score('0'), score('4'))) {
    const l = detail(held);
    none(l, /at score \d|3 to 6 months|12 to 18 months/);
    assert.ok(!l.includes(READS));
    assert.ok(l.includes(WAITS));
    assert.match(l.join('\n'), /^Stop\. This line is for a second offense\./m);
  }
  /* Another choice moves nothing there. */
  for (const held of orders(
    change(c, score('4')),
    x => (x.dates.sentencing = '2027-01-20'),
    x => (x.dates.sentencing = '2027-02-20'),
  )) {
    const l = detail(held);
    assert.ok(l.includes(READS) && l.includes('Guideline range at score 4'));
    assert.ok(!l.includes(WAITS));
  }
});
test('of two scores that bring the same range neither is named', () => {
  /* First-degree murder: life without parole, or death, at every score, 18 Pa.C.S. § 1102(a)(1). */
  const c = caseOf([charge('a1', MURDER)]);
  for (const [f, g] of [
    [x => (x.prs = '1'), x => (x.prs = '3')],
    [x => (x.charges[0].own = '1'), x => (x.charges[0].own = '3')],
  ])
    for (const held of orders(c, f, g)) {
      const l = detail(held),
        all = casePage(held);
      assert.ok(row(l, 'At each open score: Life without parole, or death'), l.join('\n'));
      none(l, /\bnull\b|Score [13]\b/);
      none(all, /\bnull\b|Scored at|Score [13] for this charge/);
      assert.match(row(all, '1 Murder'), /Life without parole, or death/);
    }
  assert.ok(row(detail(change(c, x => (x.prs = '3'))), 'Score 3: Life without parole, or death'));
});

/* ---- the grade that an answer rules out ---- */
test('an answer that is open has ruled no grade out, and the line keeps the name under which it was filed', () => {
  /* 18 Pa.C.S. § 2904(c): a second-degree felony, and a third-degree one for a parent. § 3027(c)(1)(i)(B): compulsion makes a third-degree felony of a misdemeanor. */
  const RULED = /rule out|These figures are for/,
    heads = l =>
      l.slice(
        l.findIndex(t => / Charge 1$/.test(t)) + 1,
        l.findIndex(t => /^(?:Choose|The answers) /.test(t)),
      );
  for (const [id, k, a, b] of [
    [CUSTODY, 'custodian', 'parent', 'custodian'],
    [CUSTODY, 'custodian', 'parent', 'none'],
    [PROMO, 'compelled', 'yes', 'no'],
  ]) {
    const c = caseOf([charge('a1', id)], { offense: '2026-10-10' }),
      name = `${id} ${k} ${b}`;
    assert.match(detail(change(c, fact(k, a))).join('\n'), RULED, name);
    const said = orders(c, fact(k, a), fact(k, b)).map(held => {
      const l = detail(held);
      none(l, RULED, name);
      assert.match(l.join('\n'), /^Choose one answer for .+ on charge 1 to see these figures\.$/m, name);
      /* The name at the head of the page and on the row of the charge. The other lines are listed further down. */
      const names = [...heads(l), row(casePage(held), '1 ')];
      assert.ok(names.length > 1, name);
      none(names, /by a parent or guardian|\(compulsion\)/, name);
      return names;
    });
    assert.deepEqual(said[0], said[1], name);
  }
});
test('a warning that every version brings stands once beside the figures that stand', () => {
  /* The defendant is a parent in both versions: a third-degree felony, up to 7 years, or a second-degree misdemeanor, up to 2, 18 Pa.C.S. §§ 1103(3), 1104(2), 2904(c). Only the weapon is open. */
  const c = caseOf([charge('a1', CUSTODY, { custodian: 'parent' })], { offense: '2026-10-10' });
  for (const held of orders(c, ...WEAPON)) {
    const l = detail(held);
    assert.equal(l.filter(t => /^The answers rule out a second-degree felony/.test(t)).length, 1);
    assert.match(l.join('\n'), /\nMaximum\n7 years, or 2 under § 2904\(c\)\n/);
    assert.ok(l.includes('Choose one answer for “Deadly weapon” on charge 1 to see this range.'));
  }
});
test('a warning about the day of the offense waits with the day', () => {
  /* Both days are after the arrest of August 10, 2026, and the page would name one of them. */
  const c = caseOf([charge('a1', AGG)], { events: [{ id: 'e1', kind: 'arrest', at: '2026-08-10T10:00' }] }),
    day = d => x => (x.dates.offense = d);
  assert.match(detail(change(c, day('2026-08-14'))).join('\n'), /August 14, 2026, is after the arrest/);
  for (const held of orders(c, day('2026-08-13'), day('2026-08-14'))) none(detail(held), /August 1[34], 2026/);
  /* With one day and an open weapon the warning is the same in both. */
  for (const held of orders(c, ...WEAPON))
    assert.match(detail(held).join('\n'), /August 12, 2026, is after the arrest/);
});

/* ---- the day that is taken for granted ---- */
test('without a day of the offense the totals say what they assume also while a charge waits', () => {
  /* Aggravated assault, F-1: 20 years, 18 Pa.C.S. § 1103(1). A third offense of promoting prostitution, F-3: 7 years, § 1103(3), on a listing that starts on September 18, 2026. One after the other 27 years. */
  const first = 'assumes an offense on or after January 1, 2024.',
    [one, two] = [[], [charge('a2', PROMO3)]].map(more =>
      caseOf([charge('a1', AGG), ...more], { offense: '', prs: '2' }),
    ),
    totals = c => {
      const l = casePage(c),
        i = l.findIndex(t => /^(?:Total exposure|Exposure)$/.test(t));
      return l.slice(i, i + l.slice(i).findIndex(t => /^Charges$/.test(t)));
    };
  for (const [c, says, most] of [
    [one, 'A' + first.slice(1), 'Ordinary maximum 20 years'],
    [
      two,
      `Charge 1: ${first} Charge 2: assumes an offense on or after September 18, 2026.`,
      'Ordinary maximum Concurrent 20 years Consecutive 27 years',
    ],
  ]) {
    assert.ok(totals(change(c, WEAPON[0])).includes(says), 'settled');
    for (const held of orders(c, ...WEAPON)) {
      const l = totals(held);
      assert.ok(l.includes(says) && l.indexOf(says) < l.indexOf(most), l.slice(0, 40).join('\n'));
      assert.ok(plain(Spoken.sayTotals(M.caseView(held))).includes(says.slice(0, -1)), 'read aloud');
    }
  }
});

/* ---- what is due ---- */
test('a question that two rules ask in the same words stands, whichever offense is chosen', () => {
  /* An arrest at 10:00 a.m. on December 29, 2026. Nobody has said whether the person works with children. */
  const ASK =
      'Work with children Ask now Ask in private about paid or volunteer work with children. Written notice may be due within 72 hours of the arrest. Charge 1',
    c = caseOf([charge('a1', RETAIL)], { events: [{ id: 'e1', kind: 'arrest', at: '2026-12-29T10:00' }] }),
    line = id => x => (x.charges[0].spec = { offense: id }),
    asks = x => casePage(x).filter(t => t.startsWith('Work with children'));
  for (const id of [AGG, CHILD]) assert.deepEqual(asks(change(c, line(id))), [ASK], 'settled');
  assert.notEqual(
    ...[AGG, CHILD].map(id => M.caseView(change(c, line(id))).duties.find(d => d.title === 'Work with children').rule),
    'two rules ask it',
  );
  for (const held of orders(c, line(AGG), line(CHILD))) assert.deepEqual(asks(held), [ASK]);
});
