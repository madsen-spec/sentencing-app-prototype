/* Item 12 [K1.3, K1.4, K1.5, R05, E03, E06, U04]. DUI assessment, ARD, license restoration and commercial driving.
   75 Pa.C.S. § 3814(2): a full assessment after a DUI sentence in the ten years before this offense, a need shown by the evaluation, or an alcohol level of at least .16% at the time of the offense.
   75 Pa.C.S. § 3804(d); Commonwealth v. Prince, 320 A.3d 698 (Pa. Super. 2024): the judge finds whether more treatment is needed, and only that finding makes the longest maximum compulsory.
   75 Pa.C.S. § 3807(a)(2): no ARD after a guilty finding or an ARD acceptance on a § 3802 charge within ten years of the present offense, unless that was a first § 3802 offense and an ungraded § 3802(a)(2);
   none where the accident killed or seriously injured someone else; none with a passenger under 14. Otherwise the prosecutor, the defendant and the judge decide: Pa.R.Crim.P. 313.
   75 Pa.C.S. § 3805(a.1): through November 19, 2027 the exception needs all of its conditions. From November 20, 2027 any one on a changed list is enough: Act 36 of 2026, §§ 8, 12.
   75 Pa.C.S. § 1611(a), (c): one year for a first incident, life for two or more separate ones. 75 Pa.C.S. § 1603: ARD counts as a conviction there.
   The days were checked by hand: May 12, 2016 was a Thursday, May 13, 2016 a Friday, and May 13, 2026 is a Wednesday. */
import { test, assert, M, list, charge, caseOf, everywhere, nowhere, byCite, flat, done } from './review/kit.mjs';
test.after(done);
const FIRST = 1927, // § 3802(a)(1), general impairment, first offense, ungraded
  LOW = 1997, // § 3802(a)(2), .08 to under .10, first offense, ungraded
  GRADED = 1928, // the same as FIRST with a passenger under 18, M-1
  HIGHEST = 2031, // § 3802(c), first offense, ungraded
  SECOND = 1930, // § 3802(a)(1), general impairment, second offense, ungraded
  SECOND_HIGHEST = 2034, // § 3802(c), second offense, M-1
  DIVERTED = 2725, // § 3802(h)(1), DUI after diversion, high rate, first offense, ungraded
  LEFT_SCENE = 2675, // § 3742(a), leaving the scene of an accident with injury, M-1
  D = '2026-05-13',
  DAY_AFTER = '2016-05-12', // ten years later is the day before D
  TEN_YEARS = '2016-05-13', // ten years later is D
  dates = { offense: D };
let n = 0;
const matter = (what, more = {}) => ({ id: 'd' + ++n, kind: 'dui', what, state: 'pa', seen: 'yes', ...more }),
  some = (...l) => ({ dui: 'some', list: l }),
  NONE = { dui: 'none', list: [] },
  view = (id, facts = {}, history = {}, o = {}) => M.caseView(caseOf([charge(id, facts)], { dates, history, ...o })),
  of = (v, id) => v.consequences.find(m => m.rule.id === id),
  status = (v, id) =>
    (of(v, id) || {}).status || (v.views[0].leftOut.some(x => x.rule.id === id) ? 'left out' : 'silent'),
  needs = (v, id) => of(v, id).needs || of(v, id).rule.needs || '',
  why = (v, id) => (v.views[0].leftOut.find(x => x.rule.id === id) || {}).why || '',
  /* A first-offense line beside a conviction that counts is a contradiction, and what follows then waits for the lawyer (review-26.test.mjs). What the statute does with a prior offense is still tested here, on the line as it stands. */
  asPrinted = (id, facts, history) => {
    const s = caseOf([charge(id, facts)], { dates, history }),
      x = M.charge(s.charges[0], s.prs, 1, { ...M.aboutOf(s), reading: true });
    return { views: [x], consequences: x.consequences };
  };

/* ---- assessment ---- */
const CLEAR = { evaluation: 'no' };
const full = (v, id = 'dui-full-assessment') => status(v, id);
test('a level of .160 at the time of the offense brings the full assessment, and .159 does not', () => {
  assert.equal(full(view(HIGHEST, { bac: '.160', bacAt: 'driving' }), 'dui-full-assessment-high'), 'yes');
  assert.equal(full(view(FIRST, { bac: '.16', bacAt: 'driving' })), 'yes');
  assert.equal(full(view(FIRST, { bac: '0.160', bacAt: 'driving' })), 'yes');
  for (const bac of ['.159', '0.159', '.1599']) {
    const v = view(FIRST, { bac, bacAt: 'driving', ...CLEAR }, NONE);
    assert.equal(full(v), 'left out', bac);
    assert.match(why(v, 'dui-full-assessment'), /below 0\.16%/);
  }
});
test('.159 at the offense settles only one of the three grounds', () => {
  assert.equal(full(view(FIRST, { bac: '.159', bacAt: 'driving' })), 'depends');
  assert.equal(full(view(FIRST, { bac: '.159', bacAt: 'driving', ...CLEAR })), 'depends');
  assert.equal(full(view(FIRST, { bac: '.159', bacAt: 'driving' }, NONE)), 'depends');
});
test('a later sample does not settle the level at the time of the offense, high or low', () => {
  for (const bac of ['.160', '.159', '.210']) {
    const v = view(HIGHEST, { bac, bacAt: 'later', ...CLEAR }, NONE);
    assert.equal(full(v, 'dui-full-assessment-high'), 'depends', bac);
    assert.match(needs(v, 'dui-full-assessment-high'), /at the time of the offense/, bac);
  }
  /* A level with no word on when it was measured is no better. */
  assert.equal(full(view(HIGHEST, { bac: '.210', ...CLEAR }, NONE), 'dui-full-assessment-high'), 'depends');
});
test('a DUI sentence in the ten years before this offense brings it, and an ARD alone does not', () => {
  const past = (what, day) => some(matter(what, { convicted: day, sentenced: day, accepted: day, completed: day }));
  assert.equal(full(view(SECOND, {}, past('dui', TEN_YEARS))), 'yes');
  const early = view(SECOND, { bac: '.120', bacAt: 'driving', ...CLEAR }, past('dui', DAY_AFTER));
  assert.equal(full(early), 'left out');
  const ard = view(FIRST, { bac: '.120', bacAt: 'driving', ...CLEAR }, past('completed', '2021-05-13'));
  assert.equal(full(ard), 'left out');
});
test('an adjudication or a sentence under another state’s law does not settle “sentenced” by itself', () => {
  for (const x of [
    matter('juvenile', { convicted: '2021-05-13' }),
    matter('dui', { convicted: '2021-05-13', sentenced: '2021-05-13', state: 'nj' }),
    matter('dui', { convicted: '2021-05-13', sentenced: '2021-05-13', state: '' }),
  ])
    assert.equal(full(view(SECOND, { bac: '.120', bacAt: 'driving', ...CLEAR }, some(x))), 'depends');
});
test('an evaluation that shows a need brings the assessment by itself', () => {
  assert.equal(full(view(FIRST, { evaluation: 'yes', bac: '.090', bacAt: 'driving' }, NONE)), 'yes');
});
test('the finding belongs to the judge, and only that finding makes the longest maximum compulsory', async () => {
  const trigger = { bac: '.210', bacAt: 'driving', evaluation: 'yes' };
  assert.equal(status(view(SECOND_HIGHEST, trigger), 'place-dui'), 'depends');
  assert.match(needs(view(SECOND_HIGHEST, trigger), 'place-dui'), /the judge finds, after the assessment/);
  assert.equal(status(view(SECOND_HIGHEST, { ...trigger, treatment: 'yes' }), 'place-dui'), 'yes');
  const none = view(SECOND_HIGHEST, { ...trigger, treatment: 'no' });
  assert.equal(status(none, 'place-dui'), 'left out');
  assert.match(why(none, 'place-dui'), /judge found no need/);
  /* The assessment itself does not depend on what the judge then finds. */
  assert.equal(status(none, 'dui-full-assessment-high'), 'yes');
  for (const id of [SECOND_HIGHEST, HIGHEST, SECOND]) {
    const said = await everywhere(caseOf([charge(id)], { dates }));
    nowhere(
      said,
      /if the assessment finds|when the assessment shows|if it finds (?:that )?you need/i,
      'the assessment decides',
    );
    nowhere(said, /5 years (?:in (?:jail|prison)|to serve)/i, 'five years to serve');
    for (const w of ['rules', 'full']) {
      assert.match(said[w], /The judge, not the evaluator, decides whether more treatment is needed/, w + ' ' + id);
      assert.match(said[w], /not the time to be served/, w + ' ' + id);
    }
    assert.match(said.client, /The judge decides whether you need more treatment/, 'client ' + id);
    assert.match(said.client, /does not mean you will spend all of it in jail/, 'client ' + id);
  }
});
test('the rule says that the level counts at the time of the offense, and cites Prince', () => {
  for (const [id, line] of [
    ['dui-full-assessment-high', HIGHEST],
    ['dui-full-assessment', FIRST],
  ]) {
    const r = of(view(line), id).rule;
    assert.match(r.text, /BAC at the time of the offense was at least 0\.16%/, id);
    assert.ok(
      r.authority.some(a => /Prince, 320 A\.3d 698 \(Pa\. Super\. 2024\)/.test(a.cite)),
      id,
    );
  }
});

/* ---- ARD ---- */
const OPEN_ARD = { hurt: 'no', passenger: 'none' },
  ard = (facts, history, id = FIRST) => {
    const v = view(id, facts, history);
    return [status(v, 'ard-dui'), status(v, 'ard-dui-open')].join(' ');
  },
  BARRED = 'yes silent',
  CHOICE = 'left out depends',
  UNKNOWN = 'depends silent';
test('ARD: a guilty finding within ten years bars it, on the day itself too, and not a day later', () => {
  const found = day => some(matter('dui', { convicted: day, lowest: 'no' }));
  assert.equal(ard(OPEN_ARD, found('2020-01-15'), SECOND), BARRED);
  assert.equal(ard(OPEN_ARD, found(TEN_YEARS), SECOND), BARRED);
  assert.equal(ard(OPEN_ARD, found(DAY_AFTER), SECOND), CHOICE);
  assert.equal(ard(OPEN_ARD, found(''), SECOND), UNKNOWN);
});
test('ARD: the earlier acceptance is what counts, not the completion', () => {
  const took = (accepted, completed) => some(matter('completed', { accepted, completed, lowest: 'no' }));
  assert.equal(ard(OPEN_ARD, took(TEN_YEARS, '2017-05-15')), BARRED);
  assert.equal(ard(OPEN_ARD, took(DAY_AFTER, '2017-05-15')), CHOICE);
  assert.equal(ard(OPEN_ARD, some(matter('accepted', { accepted: '2025-11-03', lowest: 'no' }))), BARRED);
  /* An acceptance after the present offense is not settled by “within ten years of the date of the current offense.” */
  assert.equal(ard(OPEN_ARD, some(matter('accepted', { accepted: '2026-06-01', lowest: 'no' }))), UNKNOWN);
});
test('ARD: the one exception is a first § 3802 offense that was an ungraded § 3802(a)(2)', () => {
  const past = lowest => some(matter('dui', { convicted: '2020-01-15', lowest }));
  assert.equal(ard(OPEN_ARD, past('yes'), SECOND), CHOICE);
  assert.equal(ard(OPEN_ARD, past('no'), SECOND), BARRED);
  assert.equal(ard(OPEN_ARD, past(''), SECOND), UNKNOWN);
});
/* 1 Pa.C.S. § 1908 leaves a Saturday or Sunday out at the end of a period. Ten years back from Thursday, May 14, 2026 is Saturday, May 14, 2016. No decision was found that applies § 1908 to a period counted back. */
test('ARD: where the ten years end on a weekend day, the day before it stays open', () => {
  const at = accepted => {
    const v = view(FIRST, OPEN_ARD, some(matter('accepted', { accepted, lowest: 'no' })), {
      dates: { offense: '2026-05-14' },
    });
    return [status(v, 'ard-dui'), status(v, 'ard-dui-open')].join(' ');
  };
  assert.equal(at('2016-05-14'), BARRED);
  assert.equal(at('2016-05-13'), UNKNOWN);
  assert.equal(at('2016-05-12'), CHOICE);
});
test('ARD: a conviction for DUI after diversion bars it, a juvenile adjudication is a question, and another state’s case does not count', () => {
  const with_ = (what, more) => ard(OPEN_ARD, some(matter(what, { convicted: '2026-02-03', ...more })), SECOND);
  assert.equal(with_('h1'), BARRED);
  assert.equal(with_('juvenile'), UNKNOWN);
  assert.equal(with_('juvenile', { convicted: DAY_AFTER }), CHOICE);
  assert.equal(with_('dui', { state: 'nj', lowest: 'no' }), CHOICE, '“a charge brought under section 3802”');
});
test('ARD: serious injury or death to another person, and a passenger of 13 but not of 14', () => {
  assert.equal(ard({ hurt: 'yes', passenger: 'none' }, NONE), BARRED);
  assert.equal(ard({ hurt: 'no', passenger: '13' }, NONE), BARRED);
  assert.equal(ard({ hurt: 'no', passenger: '14' }, NONE), CHOICE);
  assert.equal(ard({ hurt: 'no', passenger: 'none' }, NONE), CHOICE);
  for (const facts of [{}, { hurt: 'no' }, { passenger: 'none' }]) assert.equal(ard(facts, NONE), UNKNOWN);
  assert.equal(ard(OPEN_ARD, {}), UNKNOWN);
});
test('ARD: where no bar fits, the prosecutor, the defendant and the judge still decide', async () => {
  const state = caseOf([charge(FIRST, OPEN_ARD)], { dates, history: NONE }),
    v = M.caseView(state),
    m = of(v, 'ard-dui-open'),
    said = await everywhere(state);
  assert.match(m.rule.needs, /attorney for the Commonwealth/);
  assert.match(m.rule.needs, /defendant agrees/);
  assert.match(m.rule.needs, /judge/);
  assert.ok(m.rule.authority.some(a => /Pa\.R\.Crim\.P\. 313/.test(a.cite)));
  nowhere(said, /entitled to ARD|qualif(?:y|ies) for ARD|will (?:get|receive) ARD/i, 'ARD as a right');
  const bar = flat(of(view(SECOND), 'ard-dui').rule.text);
  for (const re of [
    /guilty finding or (?:an )?ARD acceptance/,
    /first § 3802 offense and an ungraded § 3802\(a\)\(2\)/,
    /killed or seriously injured someone else/,
    /passenger under 14/,
    /the defendant must agree/,
    /the judge may refuse/,
  ])
    assert.match(bar, re);
  assert.doesNotMatch(bar, /up to the prosecutor/);
});
test('ARD for boating has the bar of its own statute', () => {
  const boat = list.find(e => /^30 Pa\.C\.S\. § 5502\(/.test(e.cite) && !e.removed),
    v = view(boat.id),
    m = v.consequences.filter(m => m.rule.subject === 'ard').map(m => m.rule);
  assert.equal(m.length, 1);
  assert.match(flat(m[0].text), /§ 5502/);
  assert.ok(m[0].authority.some(a => /30 Pa\.C\.S\. § 5502\(b\.2\)/.test(flat(a.cite))));
  assert.ok(!m[0].authority.some(a => /§ 3807/.test(flat(a.cite))));
});

/* ---- restoration ---- */
const text = (v, id) => {
  const r = of(v, id).rule;
  return [r.text, r.relief, r.needs].filter(Boolean).join(' ');
};
test('a graded first offense and an ordinary second one keep their own suspension terms', () => {
  const months = id => {
    const l = view(id).consequences.filter(m => /^lic-dui-(?:18|12)/.test(m.rule.id) && m.status === 'yes');
    assert.equal(l.length, 1, String(id));
    return l[0].rule.duration;
  };
  assert.equal(months(GRADED), '18 months');
  assert.equal(months(SECOND), '12 months');
  assert.equal(months(SECOND_HIGHEST), '18 months');
});
test('the 18 months: prison time gives no credit, nine credited months open a limited license, and never a commercial one', async () => {
  const t = text(view(SECOND_HIGHEST), 'lic-dui-18');
  assert.match(t, /Time in prison does not count/);
  assert.match(t, /after nine months that count/);
  assert.match(t, /Neither covers commercial vehicles/);
  const said = await everywhere(caseOf([charge(SECOND_HIGHEST)], { dates }));
  assert.match(said.full, /after nine months that count/);
  assert.match(said.client, /Time in jail or prison does not count/);
  assert.match(said.client, /does not cover commercial vehicles/);
});
test('the interlock year: every vehicle, vendor, same-incident credit, hardship and the employer’s vehicle with its limits', async () => {
  const v = view(SECOND_HIGHEST),
    t = text(v, 'interlock-required');
  for (const re of [
    /own, register or drive/,
    /two months in a row/,
    /same incident counts/,
    /hardship/i,
    /no vehicle without the device may be driven/,
    /DL-3805/,
    /telephone number and notarized signature/,
    /personal use/,
    /owns or controls, even in part/,
    /school bus/,
    /16 or more people/,
    /Nothing here restores a commercial license/,
    /one year or 18 months/,
    /does not say who gets which/,
  ])
    assert.match(t, re);
  const said = await everywhere(caseOf([charge(SECOND_HIGHEST)], { dates }));
  assert.match(said.full, /DL-3805/);
  /* The sentence before it now speaks of a license, so “without one” became “without the device.” */
  assert.match(said.client, /may not own, register or drive a vehicle without the device/);
  assert.match(said.client, /vehicle your employer owns/);
  for (const [id, line] of [
    ['interlock-first-graded', GRADED],
    ['interlock-companion', byCite('75 Pa.C.S. § 3735.1(a)')],
  ])
    assert.match(text(view(line), id), /own, register or drive/, id);
});
const exception = (day, history, id = FIRST, read = view) => {
  const v = read(id, day ? { restoration: day } : {}, history);
  return [
    status(v, id === LOW ? 'interlock-first-bac' : 'interlock-first-general'),
    status(v, 'interlock-first-required'),
  ].join(' ');
};
/* The device is a condition of getting a suspended license back: § 3805(a). A prior offense brings a suspension on these lines, § 3804(e)(2)(i), and a completed ARD alone does not, § 3804(e)(2)(iii). So with an ARD alone the exception is lost while the requirement still waits for a suspension. */
const FITS = 'yes silent',
  FAILS = 'left out yes',
  LOST = 'left out depends',
  ASKED = 'depends silent',
  LAST = '2027-11-19',
  NEW = '2027-11-20',
  finished = some(matter('completed', { accepted: '2019-01-15', completed: '2020-01-15' })),
  begun = some(matter('accepted', { accepted: '2025-01-15' })),
  convicted = some(matter('dui', { convicted: '2020-01-15', sentenced: '2020-01-15' })),
  bothOfThem = some(
    matter('completed', { accepted: '2017-01-17', completed: '2018-01-17' }),
    matter('dui', { convicted: '2020-01-15', sentenced: '2020-01-15' }),
  );
test('the first-offense exception: all conditions through November 19, 2027', () => {
  for (const id of [FIRST, LOW]) {
    assert.equal(exception(LAST, finished, id), LOST, 'completed ARD, last day of the old text');
    assert.equal(exception(LAST, begun, id), FITS, 'ARD entered and not completed');
    assert.equal(exception(LAST, NONE, id), FITS);
    assert.equal(exception(LAST, convicted, id, asPrinted), FAILS);
    assert.equal(exception(LAST, convicted, id), ASKED, 'the line and the conviction contradict each other');
    assert.equal(exception(LAST, {}, id), ASKED);
  }
});
/* Act 36 of 2026, § 12, gives the day and says nothing about offenses, convictions or suspensions from before it. */
test('from November 20, 2027 any one condition is enough, and an offense from before that day keeps both readings', () => {
  for (const id of [FIRST, LOW]) {
    const name = id === LOW ? 'interlock-first-bac' : 'interlock-first-general';
    assert.equal(exception(NEW, begun, id), FITS, 'both texts agree');
    assert.equal(exception(NEW, NONE, id), FITS, 'both texts agree');
    /* The device is required under both texts. The later one makes the term one year or 18 months, § 3805(a)(1), and does not say who gets which, so the one year is not stated as settled. */
    assert.equal(exception(NEW, bothOfThem, id, asPrinted), 'left out review', 'neither text helps');
    /* Here the two texts part. */
    assert.equal(exception(NEW, finished, id), ASKED, 'completed ARD, first day of the new text');
    assert.equal(exception(NEW, convicted, id), ASKED);
    for (const history of [finished, convicted]) {
      const t = needs(asPrinted(id, { restoration: NEW }, history), name);
      assert.match(t, /the text in force from November 20, 2027 governs this case/);
      assert.match(t, /does not say whether that text reaches an offense from before that day/);
    }
    assert.match(
      needs(asPrinted(id, { restoration: NEW }, convicted), name),
      /§ 3805\(a\.1\)\(3\).*no decision reads them/,
    );
  }
});
test('an offense on or after November 20, 2027 has the later text alone', () => {
  const on = (offense, history) => {
    /* A day that is still to come is no day of an offense, so today stands after both days here. */
    const v = view(FIRST, {}, history, { dates: { offense }, now: '2027-11-21T09:00' });
    return [status(v, 'interlock-first-general'), status(v, 'interlock-first-required')].join(' ');
  };
  assert.equal(on(NEW, finished), FITS, 'no prior offense is enough');
  assert.equal(on(LAST, finished), ASKED);
  assert.equal(on(NEW, NONE), FITS);
  /* After a prior offense only the ARD condition is left. Its words would free a repeat offender, so that stays a question. */
  assert.equal(on(NEW, convicted), ASKED);
});
test('without the day of the license step only an answer that both texts share is given', () => {
  assert.equal(exception('', NONE), FITS);
  assert.equal(exception('', finished), ASKED);
  /* With a conviction and a completed ARD the later text could still fit, once the ten years since the ARD have run. */
  assert.equal(exception('', bothOfThem), ASKED);
  assert.match(needs(view(FIRST, {}, finished), 'interlock-first-general'), /November 20, 2027/);
});
test('no single date switches everything: the sentencing date decides nothing here, and the parking and online-service dates stay out', async () => {
  const at = sentencing =>
    status(view(FIRST, {}, finished, { dates: { ...dates, sentencing } }), 'interlock-first-general');
  assert.equal(at('2027-11-19'), 'depends');
  assert.equal(at('2027-11-20'), 'depends');
  for (const id of [FIRST, GRADED, SECOND, SECOND_HIGHEST]) {
    const said = await everywhere(caseOf([charge(id)], { dates }));
    nowhere(
      said,
      /April 20, 2028|Apr\. 20, 2028|September 20, 2029|Sept\. 20, 2029|3805\.2|§ 3356/,
      'a date that changes nothing here',
    );
  }
  for (const [id, line] of [
    ['interlock-first-general', FIRST],
    ['interlock-first-bac', LOW],
  ]) {
    const t = text(view(line), id);
    assert.match(t, /All three are required/);
    assert.match(t, /through November 19, 2027/);
    assert.match(t, /From November 20, 2027 any one condition on a changed list is enough/);
    assert.match(t, /Act 36 counts 16 months from July 20, 2026/);
    assert.match(t, /confirm the day with PennDOT/);
    assert.doesNotMatch(t, /looks at the day of the license step/);
  }
});
test('completed is the word wherever an earlier ARD counts against the interlock exception or the limited license', () => {
  assert.match(text(view(GRADED), 'interlock-first-graded'), /has not completed ARD for DUI in the prior 10 years/);
  assert.match(text(view(HIGHEST), 'lic-dui-12-first'), /no DUI ARD completed in the prior 10 years/);
});
/* § 1556(f)(2) lists (i) no prior offense, (i.1) no completed ARD in the prior ten years, (ii) six months served, “or” (iii) nine months served. */
test('a limited license after a repeat offense: six months that count, or at once if the word “or” is read as it stands', () => {
  const t = text(view(SECOND), 'lic-dui-12-repeat');
  assert.match(t, /after six months that count/);
  assert.match(t, /no DUI ARD in the prior 10 years may be eligible at once/);
  assert.match(t, /joins its conditions with “or”/);
  assert.match(t, /ask PennDOT/);
});
/* § 1541(a.1): credit “shall not commence until the date of the person's release from prison”; §§ 1540(b)(3), 1541(a): the period starts on a date set by the department. */
test('release from prison is the earliest day for credit, not always the first', () => {
  for (const [id, line] of [
    ['lic-dui-18', SECOND_HIGHEST],
    ['lic-dui-12-first', HIGHEST],
    ['lic-dui-12-repeat', SECOND],
    ['lic-dui-following-diversion-12', DIVERTED],
  ]) {
    const r = of(view(line), id).rule;
    assert.match(r.text, /Time in prison does not count/, id);
    assert.match(r.text, /no earlier than release/, id);
    assert.match(r.text, /the date PennDOT sets/, id);
    assert.ok(
      r.authority.some(a => /§§? 1540/.test(flat(a.cite))),
      id,
    );
  }
});
/* § 3815(b)(1): parole after the mandatory minimum. (d)(2)(ii): none before the maximum for one who fails or leaves ordered treatment, unless readmitted. */
test('a long maximum is no term to be served: parole after the minimum, and what puts it at risk', async () => {
  for (const [id, line] of [
    ['dui-full-assessment-high', HIGHEST],
    ['dui-full-assessment', FIRST],
  ]) {
    const relief = flat(of(view(line), id).rule.relief);
    assert.match(relief, /eligible for parole after the mandatory minimum\. § 3815\(b\)\(1\)/, id);
    assert.match(relief, /until the maximum ends, unless readmitted/, id);
    assert.match(relief, /ARD has an assessment rule of its own/, id);
  }
  const said = await everywhere(caseOf([charge(SECOND_HIGHEST)], { dates }));
  assert.match(said.client, /leave the treatment that the court orders/);
});

/* ---- commercial driving ---- */
const cdl = (facts, history, id = SECOND_HIGHEST, o = {}) => {
  const v = view(id, facts, history, o);
  return [status(v, 'cdl-dui'), status(v, 'cdl-dui-life')].join(' ');
};
const earlier = (what, commercial, more = {}) =>
  some(
    matter(what, {
      offense: '2010-06-01',
      accepted: '2010-09-01',
      convicted: '2010-09-01',
      sentenced: '2010-09-01',
      commercial,
      ...more,
    }),
  );
test('one incident as a commercial driver costs a year, and no more', () => {
  assert.equal(cdl({ commercial: 'yes' }, NONE, FIRST), 'yes silent');
  assert.equal(cdl({ commercial: 'yes' }, earlier('dui', 'no')), 'yes silent');
  const own = flat(of(view(FIRST), 'cdl-dui').rule.relief);
  assert.match(own, /three-year term names commercial vehicles only. § 1611\(b\)/);
  assert.match(own, /one after another. § 1611\(n\)/);
  const v = view(FIRST, { commercial: 'no' }, NONE);
  assert.equal(status(v, 'cdl-dui'), 'left out');
  assert.match(why(v, 'cdl-dui'), /at the time/);
});
test('two separate incidents as a commercial driver mean life, whatever ended the earlier one and however old it is', async () => {
  for (const what of ['dui', 'accepted', 'completed', 'refusal'])
    assert.equal(cdl({ commercial: 'yes' }, earlier(what, 'yes')), 'silent yes', what);
  const state = caseOf([charge(SECOND_HIGHEST, { commercial: 'yes' })], {
      dates,
      history: earlier('completed', 'yes'),
    }),
    said = await everywhere(state),
    r = of(M.caseView(state), 'cdl-dui-life').rule;
  assert.match(r.text, /commercial and school vehicles for life/);
  assert.match(r.text, /two separate incidents/);
  assert.match([r.text, r.relief].join(' '), /no 10-year limit/);
  assert.match([r.text, r.relief].join(' '), /interlock\b.*does not restore/i);
  assert.match(said.full, /for life/);
  assert.match(said.client, /for life/);
  nowhere(said, /back after 10 years|return after 10 years/i, 'a promised return');
});
test('an unknown at one event leaves the lifetime question open, and never answers it with no', () => {
  assert.equal(cdl({ commercial: 'yes' }, earlier('dui', '')), 'yes depends');
  /* This line expected “depends silent” until December 26, 2026. After an earlier incident that counts, § 1611(c) brings the lifetime loss or nothing, so a year may not stand here as the result (finding K1-1). */
  assert.equal(cdl({}, earlier('dui', 'yes')), 'silent depends');
  assert.equal(cdl({}, {}), 'depends silent');
  assert.equal(cdl({ commercial: 'yes' }, {}), 'yes silent');
  /* § 1603 defines “conviction” and does not name a juvenile adjudication. */
  assert.equal(cdl({ commercial: 'yes' }, earlier('juvenile', 'yes')), 'yes depends');
});
test('two counts or two reports from one drive are one incident', () => {
  assert.notEqual(cdl({ commercial: 'yes' }, earlier('refusal', 'yes', { offense: D })), 'silent yes');
  const v = M.caseView(
    caseOf([charge(2031, { commercial: 'yes', event: 'A' }), charge(1927, { commercial: 'yes', event: 'A' })], {
      dates,
      history: NONE,
    }),
  );
  assert.ok(!v.consequences.some(m => m.rule.id === 'cdl-dui-life'));
});
/* Two DUI counts from separate drives in one case. § 1611(a)(1), (c) with § 1603: each conviction counts if the person was a commercial driver at that incident, so the answer on each count decides. */
const drives = (a, b, history = NONE, more = {}) =>
    M.caseView(
      caseOf([charge(FIRST, { event: 'A', commercial: a }), charge(FIRST, { event: 'B', commercial: b }, more)], {
        dates,
        history,
      }),
    ),
  three = v => ['cdl-dui', 'cdl-dui-life', 'cdl-dui-two-drives'].map(id => status(v, id)).join(' ');
test('two drives in one case: a commercial driver at both loses it for life, at one for a year, and an open answer keeps the year', async () => {
  assert.equal(three(drives('yes', 'yes')), 'silent silent yes');
  assert.equal(M.whose(of(drives('yes', 'yes'), 'cdl-dui-two-drives')), 'Charges 1 and 2, together');
  assert.equal(three(drives('yes', 'no')), 'yes silent silent');
  assert.equal(three(drives('no', 'yes')), 'yes silent silent');
  assert.equal(three(drives('no', 'no')), 'left out silent silent');
  assert.equal(three(drives('yes', '')), 'yes silent depends');
  assert.equal(three(drives('', '')), 'silent silent depends');
  /* Lines for a second and a third offense cannot come from one drive, so no letter is needed. */
  assert.equal(
    three(
      M.caseView(
        caseOf([charge(SECOND_HIGHEST, { commercial: 'yes' }), charge(2038, { commercial: 'yes' })], {
          dates,
          history: {},
        }),
      ),
    ),
    'silent silent yes',
  );
  const both = { event: 'A', commercial: 'yes' },
    said = await everywhere(
      caseOf([charge(FIRST, both), charge(FIRST, { ...both, event: 'B' })], { dates, history: NONE }),
    );
  assert.match(said.short, /Lifetime loss of commercial and school-vehicle driving/i);
  for (const k of ['full', 'client']) assert.match(said[k], /school vehicles for life/, k);
  const one = await everywhere(
    caseOf([charge(FIRST, both), charge(FIRST, { event: 'B', commercial: 'no' })], { dates, history: NONE }),
  );
  assert.match(one.client, /at least 1 year/);
  nowhere(
    { client: one.client },
    /school vehicles for life/,
    'a lifetime loss after one incident as a commercial driver',
  );
});
test('an earlier matter and two drives name the lifetime loss once, and only an open one is called open', () => {
  /* Nobody has answered for the second drive. After the earlier incident it can bring only the same lifetime loss, so the year, which stood here as open until December 26, 2026, is gone (finding K1-1). */
  assert.equal(three(drives('yes', '', earlier('dui', 'yes'))), 'silent yes silent');
  assert.equal(three(drives('yes', 'yes', earlier('dui', ''))), 'silent silent yes');
  assert.equal(three(drives('yes', 'no', earlier('dui', 'no'))), 'yes silent silent');
  assert.equal(three(drives('yes', '', earlier('dui', ''))), 'yes depends depends');
  const l = three(drives('yes', 'yes', earlier('dui', 'yes'))).split(' ');
  assert.equal(l.filter(s => s === 'yes').length, 1);
  assert.equal(l.filter(s => s === 'silent').length, 2);
});
/* The overview of the Case page and the short report have one line for driving. What a commercial driver surely loses stands in it, because it can outlast the suspension of the ordinary license. */
test('the line for driving names what a commercial driver surely loses', async () => {
  const line = v => flat(M.byArea(v.consequences, {}).find(a => a.id === 'driving').headline),
    LIFE = /Lifetime loss of commercial and school-vehicle driving$/,
    at = (commercial, history) => view(SECOND_HIGHEST, { commercial }, history),
    /* Within ten years, so that it is the earlier offense that a second-offense line asks for. */
    recent = commercial =>
      earlier('dui', commercial, { offense: '2020-06-01', convicted: '2020-09-01', sentenced: '2020-09-01' });
  assert.match(line(at('yes', recent('yes'))), LIFE);
  assert.match(line(at('yes', recent('yes'))), /^18-month license suspension\. /);
  assert.match(line(drives('yes', 'yes')), LIFE);
  /* A second-offense line without an earlier matter is a contradiction, so the length of the suspension waits for the number. The commercial year does not. */
  assert.match(
    line(at('yes', NONE)),
    /18-month license suspension, if this is a second offense\. 1-year loss of commercial driving privileges/,
  );
  assert.match(
    line(view(HIGHEST, { commercial: 'yes' }, NONE)),
    /^12-month license suspension\. 1-year loss of commercial driving privileges/,
  );
  /* The lifetime loss is still open here, so the line keeps to the sure year. */
  assert.doesNotMatch(line(at('yes', recent(''))), /Lifetime/);
  for (const said of ['', 'no']) assert.doesNotMatch(line(at(said, recent('yes'))), /commercial/i, said);
  const short = (
    await everywhere(caseOf([charge(SECOND_HIGHEST, { commercial: 'yes' })], { dates, history: recent('yes') }))
  ).short;
  assert.match(short, /18-month license suspension\. Lifetime loss of commercial and school-vehicle driving/);
});
test('a fact that was answered is no condition any more when only the conviction is missing', () => {
  const v = view(FIRST, { commercial: 'yes' }, NONE),
    open = M.caseView(caseOf([charge(FIRST, { commercial: 'yes' }, { outcome: 'unknown' })], { dates, history: NONE })),
    asked = M.caseView(caseOf([charge(FIRST, {}, { outcome: 'unknown' })], { dates, history: NONE }));
  assert.equal(status(v, 'cdl-dui'), 'yes');
  assert.equal(status(open, 'cdl-dui'), 'depends');
  assert.equal(flat(M.needsOf(of(open, 'cdl-dui'))), 'there is a conviction on charge 1');
  assert.match(
    flat(M.needsOf(of(asked, 'cdl-dui'))),
    /conviction on charge 1, and the person held a commercial license/,
  );
});
test('a count whose outcome is not known leaves the lifetime loss waiting for its conviction alone', () => {
  const v = drives('yes', 'yes', NONE, { outcome: 'unknown' }),
    x = of(v, 'cdl-dui-two-drives');
  assert.equal(three(v), 'yes silent depends');
  assert.match(flat(x.needs), /conviction on charge 2/);
  for (const m of v.consequences.filter(m => m.rule.id === 'cdl-dui-two-drives'))
    assert.equal(flat(M.needsOf(m)), 'there is a conviction on charge 2');
  assert.equal(three(drives('yes', 'no', NONE, { outcome: 'unknown' })), 'yes silent silent');
});
test('an interlock answer never changes the commercial one', () => {
  for (const restoration of ['', LAST, NEW]) {
    assert.equal(cdl({ commercial: 'yes', restoration }, NONE, FIRST), 'yes silent');
    assert.equal(cdl({ commercial: 'yes', restoration }, earlier('dui', 'yes'), FIRST), 'silent yes');
  }
  assert.match(of(view(FIRST), 'cdl-dui').rule.relief, /interlock .*does not restore/i);
});
test('the client is told about the past, not about today’s license', async () => {
  const said = await everywhere(caseOf([charge(SECOND_HIGHEST, { commercial: 'yes' })], { dates }));
  assert.match(said.client, /at the time/);
  assert.match(said.client, /commercial or school vehicles/);
  assert.match(said.client, /ignition interlock does not change this/);
  assert.doesNotMatch(said.client, /If you have a commercial license/);
  /* Leaving the scene, § 3742, is judged by the same words of § 1611(a). */
  const left = await everywhere(caseOf([charge(LEFT_SCENE)], { dates }));
  assert.match(left.client, /If you had a commercial license or drove a commercial vehicle at the time/);
  assert.doesNotMatch(left.client, /If you have a commercial license/);
});

/* ---- the questions ---- */
test('the facts are asked where they decide something, each starts unknown, and none is asked on other charges', () => {
  const asks = id => M.asksOf(view(id).views[0]);
  for (const q of ['bac', 'bacAt', 'evaluation', 'treatment', 'hurt', 'passenger', 'commercial', 'dui'])
    assert.ok(asks(SECOND_HIGHEST).includes(q), q);
  assert.ok(asks(FIRST).includes('restoration'));
  assert.ok(!asks(SECOND_HIGHEST).includes('restoration'));
  for (const id of [595, 98, 430])
    for (const q of asks(id)) assert.ok(!/^(?:bac|dui|treat|hurt|pass|comm|rest|eval)/.test(q), q);
  assert.deepEqual(M.earlierKinds(caseOf([charge(SECOND_HIGHEST)])), ['dui']);
  assert.deepEqual(M.earlierKinds(caseOf([charge(595)])), []);
});
test('an older saved case, which knows none of these answers, still opens and claims nothing', () => {
  const v = M.caseView(
    caseOf([charge(SECOND_HIGHEST)], { history: { violent: '', sexual: '', list: [], notice: {}, ruling: {} } }),
  );
  assert.equal(status(v, 'dui-full-assessment-high'), 'depends');
  assert.equal(status(v, 'place-dui'), 'depends');
  assert.equal(status(v, 'ard-dui'), 'depends');
  assert.equal(status(v, 'cdl-dui'), 'depends');
});
