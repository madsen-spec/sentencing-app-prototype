/* Points that stood open and were said in one place only, or nowhere: found when the whole app was read with made-up cases on December 29, 2026. No figure of an earlier version changes here, except that a charge that bars restrictive probation no longer offers it in the totals.
   The authorities were read by hand: 42 Pa.C.S. § 9765 (merger), § 9756(b)(1) (half of the maximum), §§ 9802 and 9804 (restrictive conditions), 204 Pa. Code § 303a.3(a)(2) (more than one line). */
import { test, assert, M, server, done, flat, charge, caseOf, everywhere } from './review/kit.mjs';
import { reader } from '../tools/words.mjs';
test.after(done);
const app = await reader(server),
  ASSAULT = 85, // § 2701(a)(1), M-2, a maximum of 2 years; the same subsection has M-1 and M-3 lines
  AGG = 98, // § 2702(a)(1), a statute with more than one line
  CASH = 419, // § 3701(a)(1)(v), on the list of 42 Pa.C.S. § 9802
  DRIVE = 2034, // § 3802(a)(1), general impairment, a first offense
  DATES = { offense: '2026-08-10', hearing: '', sentencing: '2026-09-30' },
  make = (list, dates = DATES) =>
    caseOf(
      list.map(([id, more = {}]) => charge(id, { dw: 'no', gang: 'no', dv: 'no', gainStatus: 'proven' }, more)),
      { prs: '0', dates },
    ),
  read = async state => {
    const s = await app.surfaces(state);
    return k => (s[k] ? flat(s[k].seen.join(' ')) : '');
  };

test('a charge without a day says so on its own page and in Court view', async () => {
  const none = await read(make([[ASSAULT]], { ...DATES, offense: '' })),
    given = await read(make([[ASSAULT]]));
  assert.match(none('Court view'), /Offense date not entered/);
  for (const k of ['Court view', 'Charge detail 1']) {
    assert.match(none(k), /8th Edition, offenses from January 1, 2024\. The day of the offense is not entered\./, k);
    assert.doesNotMatch(given(k), /day of the offense is not entered/, k);
  }
});
test('where the day of every charge lies before the guidelines, no page puts their name over it', async () => {
  const old = await read(make([[ASSAULT]], { ...DATES, offense: '2023-12-31' })),
    now = await read(make([[ASSAULT]]));
  assert.match(now('Case'), /(?:not kept|this device) 8th Edition/);
  assert.doesNotMatch(old('Case'), /(?:not kept|this device) 8th Edition/);
  for (const k of ['Short report', 'Full report']) {
    assert.match(now(k), /Guidelines, 8th Edition, for offenses on or after January 1, 2024/, k);
    assert.doesNotMatch(old(k), /Guidelines, 8th Edition, for offenses on or after January 1, 2024/, k);
    assert.match(old(k), /Eighth Edition covers offenses from January 1, 2024 on/, k + ': the reason stays');
  }
});
test('totals of two charges name the condition of merger beside them, on the case page and on the client’s first page', async () => {
  const two = await read(make([[ASSAULT], [AGG]])),
    one = await read(make([[ASSAULT]])),
    SAID =
      /Each charge is counted with a sentence of its own\. Charges that merge bring only one\. 42 Pa\.C\.S\. § 9765/,
    /* The sentence names its condition and the lawyer now. It read “Some of these charges may count as one at sentencing.” */
    CLIENT =
      /If some of these charges come from one act, they may count as one at sentencing\. Ask your lawyer\. These figures do not say whether you will go to jail, or for how long\./;
  assert.match(two('Case'), SAID);
  assert.doesNotMatch(one('Case'), SAID);
  assert.match(two('Client report'), CLIENT);
  assert.doesNotMatch(one('Client report'), CLIENT);
});
test('totals of counts that are marked as separate drives do not speak of merger on the case page', async () => {
  const at = async list =>
      (
        await read(
          caseOf(
            list.map(([id, facts]) => charge(id, facts)),
            { prs: '0', dates: DATES },
          ),
        )
      )('Case'),
    SAID = /Charges that merge bring only one/,
    [A, B] = ['A', 'B'].map(event => [DRIVE, { event }]);
  assert.doesNotMatch(await at([A, B]), SAID);
  assert.match(await at([A, [DRIVE, {}]]), SAID);
  /* A third charge that nobody has set apart can still merge. */
  assert.match(await at([A, B, [ASSAULT, {}]]), SAID);
});
test('once all other charges are marked as merged, merger is no open question any more', async () => {
  const OPEN = /May merge with another count for sentencing/,
    at = async list => (await everywhere(make(list))).rules;
  assert.match(await at([[ASSAULT], [AGG]]), OPEN);
  assert.doesNotMatch(await at([[ASSAULT, { outcome: 'merged' }], [AGG]]), OPEN);
  /* A third charge can still merge. */
  assert.match(await at([[ASSAULT, { outcome: 'merged' }], [AGG], [CASH]]), OPEN);
  const page = await read(make([[ASSAULT, { outcome: 'merged' }], [AGG]]));
  for (const k of ['Charge detail 1', 'Charge detail 2', 'Full report']) assert.doesNotMatch(page(k), OPEN, k);
});
test('a line of another grade is named in Court view and in the short report too', async () => {
  const other = await read(make([[ASSAULT]])),
    star = await read(make([[AGG]]));
  for (const k of ['Court view', 'Short report', 'Full report']) {
    assert.match(
      other(k),
      /This subsection also has lines of other grades \(M-1, M-3\)\. Use the line whose facts match\./,
      k,
    );
    assert.match(star(k), /This statute has more than one line\. .*Use the line whose facts match\./, k);
  }
});
test('the half of the maximum is named for a charge whose range has no confinement', async () => {
  /* M-2: 2 years, so 1 year. */
  const page = await read(make([[ASSAULT]]));
  for (const k of ['Court view', 'Charge detail 1', 'Short report', 'Full report'])
    assert.match(
      page(k),
      /If the court imposes confinement, a minimum may be no more than half of the maximum imposed\. Half of 2 years is 1 year\./,
      k,
    );
});
test('restrictive probation that a conviction bars is not offered in the totals while the outcome is not known', async () => {
  const both = make([
      [AGG, { outcome: 'unknown' }],
      [CASH, { outcome: 'unknown' }],
    ]),
    said = await everywhere(both),
    MAY = /Charge 2: probation with restrictive conditions \(RC\) may be allowed instead/;
  assert.ok(M.caseView(both).views[1].noRc);
  for (const k of ['totals', 'short', 'full']) assert.doesNotMatch(said[k], MAY, k);
  assert.match(said.totals, /Charge 2: probation with restrictive conditions \(RC\) is barred by a conviction here/);
});
test('the totals are said to show both outcomes only where they do', async () => {
  const at = async list => (await read(make(list)))('Case'),
    BOTH = /Outcome not known\. The totals show both\./,
    ONE = /Outcome not known\. The figures are for a conviction\./;
  assert.match(await at([[ASSAULT, { outcome: 'unknown' }]]), ONE);
  const all = await at([
    [ASSAULT, { outcome: 'unknown' }],
    [AGG, { outcome: 'unknown' }],
  ]);
  assert.match(all, ONE);
  assert.doesNotMatch(all, BOTH);
  assert.match(await at([[ASSAULT, { outcome: 'unknown' }], [AGG]]), BOTH);
});
/* 75 Pa.C.S. § 3804(c)(2)(ii): “pay a fine of not less than $1,500”; (c)(3)(ii): “not less than $2,500”. (b)(3)(ii) has “not less than $1,500 nor more than $10,000”. */
const drive = (id, facts = {}) => caseOf([charge(id, facts)], { prs: '0', dates: DATES }),
  FINE =
    /The DUI penalty section sets a fine of at least (\$[\d,]+) here and names no highest amount\. The (\$[\d,]+) is the general limit for a ([a-z-]+ (?:misdemeanor|felony))\. 75 Pa\.C\.S\. § 3804(\(c\)\([23]\)\(ii\)); 18 Pa\.C\.S\. § 1101\((\d)\)/;
test('where the DUI clause names no highest fine, the page says where the figure comes from', async () => {
  /* These clauses are for a refused breath test, or a refused blood test under a valid search warrant, that is admitted or found. Both answers are entered, because without them the lines say so with a condition
     (legal-1-refused.test.mjs). */
  const TESTED = { refusedTest: 'breath', refusedProof: 'admitted' };
  for (const [id, ...say] of [
    [1947, '$1,500', '$10,000', 'first-degree misdemeanor', '(c)(2)(ii)', '4'], // refused, second offense, M-1
    [1951, '$2,500', '$15,000', 'third-degree felony', '(c)(3)(ii)', '3'], // refused, third, F-3
    [1956, '$2,500', '$25,000', 'second-degree felony', '(c)(3)(ii)', '2'], // refused, fourth, F-2
  ]) {
    const page = await read(drive(id, TESTED));
    for (const k of ['Charge detail 1', 'Court view', 'Short report', 'Full report']) {
      const m = FINE.exec(page(k));
      assert.ok(m, `${id} ${k}`);
      assert.deepEqual(m.slice(1), say, `${id} ${k}`);
    }
  }
  /* A first offense, § 3804(c)(1)(ii), and the high rate, § 3804(b)(3)(ii), name both ends. */
  for (const [id, facts] of [[1944, TESTED], [1987]])
    assert.doesNotMatch(await read(drive(id, facts)).then(p => p('Full report')), FINE, String(id));
});
test('a DUI line says that a passenger under 18 or an accident would bring more, until the answer is there', async () => {
  const OPEN =
      /Not entered: whether a passenger was under 18\. That would bring a higher grade and a further penalty: a fine of at least \$1,000 the first time, and jail after an earlier one\. 75 Pa\.C\.S\. §§ 3803\(b\)\(5\), 3804\(c\.1\)/,
    WRONG =
      /A passenger under 18 is entered, and this line is for a DUI without one\. Use the line for a minor occupant\./,
    CRASH =
      /This line is for a DUI without an accident\. If one injured anyone or damaged a vehicle or other property, the penalties for the high rate apply\./,
    SURE = /An accident with a death or a serious injury is entered, and this line is for a DUI without an accident\./,
    PAGES = ['Charge detail 1', 'Court view', 'Short report', 'Full report'],
    /* 1927: § 3802(a)(1), first offense. */
    bare = await read(drive(1927)),
    none = await read(drive(1927, { passenger: 'none', hurt: 'no' })),
    both = await read(drive(1927, { passenger: '14', hurt: 'yes' })),
    minor = await read(drive(1928)), // the line for a minor occupant
    crash = await read(drive(1980)); // the line for damage to property
  for (const k of PAGES) {
    assert.match(bare(k), OPEN, k);
    assert.match(bare(k), CRASH, k);
    assert.doesNotMatch(none(k), OPEN, k);
    /* “No” answers only the question about a death or a serious injury. */
    assert.match(none(k), CRASH, k);
    assert.match(both(k), WRONG, k);
    assert.match(both(k), SURE, k);
    assert.doesNotMatch(minor(k), OPEN, k);
    assert.doesNotMatch(crash(k), CRASH, k);
  }
  /* The accident counts only for § 3802(a)(1). 2014: § 3802(b). */
  assert.doesNotMatch((await read(drive(2014)))('Full report'), CRASH);
});
test('the client reads about merger behind the first page where that page has no room for it', async () => {
  const two = (await read(make([[ASSAULT], [AGG]])))('Client report');
  assert.ok(two.split(/may count as one at sentencing\./).length > 2, 'on the first page and with the charges');
});
test('the last look before a report names what is open in the figures under it, for each kind of report', async () => {
  const LOOKS = ['Before the short report', 'Before the full report', 'Before the client report'],
    OPEN = /Open in the figures: deadly weapon\. It can change a figure\./,
    at = facts =>
      read(
        caseOf([charge(ASSAULT, { gang: 'no', dv: 'no', ...facts })], { prs: '0', prsBasis: 'record', dates: DATES }),
      ),
    open = await at({ dw: 'possessed', dwBasis: 'alleged' }),
    none = await at({ dw: 'no' });
  for (const k of LOOKS) {
    assert.match(open(k), OPEN, k);
    assert.doesNotMatch(none(k), /Open in the figures/, k);
  }
  /* A day that lies after the arrest has a sentence of its own there, so it is not named a second time. */
  const late = await read(
    caseOf([charge(ASSAULT, { gang: 'no', dv: 'no', dw: 'no' })], {
      prs: '0',
      prsBasis: 'record',
      dates: DATES,
      events: [{ kind: 'arrest', at: '2026-01-02', id: 'a1' }],
    }),
  );
  for (const k of LOOKS) {
    assert.match(late(k), /The day of the offense, [^.]*, is after the arrest on January 2, 2026\./, k);
    assert.doesNotMatch(late(k), /Open in the figures/, k);
  }
});
test('an entered matter without its day, or a level that the line does not name, is open for the client too', async () => {
  const matter = {
      id: 'm1',
      kind: 'dui',
      what: 'completed',
      state: 'pa',
      offense: '',
      accepted: '',
      completed: '',
      convicted: '',
      sentenced: '',
      lowest: '',
      commercial: '',
      seen: 'yes',
    },
    /* 2031: § 3802(c), first offense, at least .16. */
    dui = async (facts, completed) => {
      const s = drive(2031, facts);
      const history = {
        ...s.history,
        ...(completed === undefined ? { dui: 'none', list: [] } : { dui: 'some', list: [{ ...matter, completed }] }),
      };
      return read({ ...s, prsBasis: 'record', history });
    },
    EARLIER = /Your lawyer still has to check: [^.]*earlier DUI cases/,
    /* Changed by hand on December 29, 2026: such a count is now held back (accepted decision A03), so the sentence stands in place of the figures and not beside them. */
    LEVEL = /Your lawyer must first check whether your alcohol level fits the charge\./;
  const missing = await dui({}, ''),
    day = await dui({}, '2020-05-01'),
    low = await dui({ bac: '.159', bacAt: 'later' }),
    fits = await dui({ bac: '.18', bacAt: 'later' });
  assert.match(missing('Client report'), EARLIER);
  assert.match(missing('Case'), /Still open: [^.]*earlier DUI matters/);
  assert.match(missing('Before the client report'), /Open in the figures: earlier DUI matters/);
  assert.doesNotMatch(day('Client report'), EARLIER);
  assert.match(low('Client report'), LEVEL);
  assert.match(
    low('Case'),
    /Stop\. This line is for an alcohol level of at least \.16 .*answer that the record supports this line/,
  );
  assert.match(low('Before the client report'), /Stop\. This line is for an alcohol level of at least \.16/);
  assert.doesNotMatch(fits('Client report'), LEVEL);
});
