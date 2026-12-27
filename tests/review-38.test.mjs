/* Findings K1-1 to K1-5 of December 26, 2026, on a second DUI: which day a commercial license has to be shown for, what the interlock asks of a person without a car, which treatment order bars parole, and which grade a school-work or a probation clock belongs to.
   Read December 27, 2026 at the General Assembly’s pages:
   75 Pa.C.S. § 1611(a)(1), (c), (m): a commercial driver “at the time the violation occurred”, two or more separate incidents mean life, and an older violation in another vehicle is left out;
   75 Pa.C.S. § 3805(a)(2), (c), as in force until November 20, 2027 (Act 36 of 2026, § 8): a person with no vehicle owned, registered or to be driven certifies that, and the year runs from the restricted license;
   75 Pa.C.S. § 3815(b)(2)(ii), (d): the bar on release follows from an order of addiction treatment;
   24 P.S. § 1-111(f.1)(1)–(3): ten years for a felony, five for a first-degree misdemeanor, three after more than one § 3802(a)–(d) conviction graded a first-degree misdemeanor;
   42 Pa.C.S. § 9774.1(b): two years for a misdemeanor, four for a felony.
   PennDOT form DL-21SC (4-18), sections C and D, and PennDOT’s interlock answers, question 15, were read the same day. */
import {
  test,
  assert,
  M,
  rules,
  list,
  charge,
  caseOf,
  everywhere,
  pages,
  nowhere,
  flat,
  server,
  done,
} from './review/kit.mjs';
test.after(done);
const FIRST = 1927, // § 3802(a)(1), first offense, ungraded
  HIGHEST = 2031, // § 3802(c), first offense, ungraded
  SECOND = 2034, // § 3802(c), second offense, M-1. An earlier § 3802(h)(1) conviction would make it F-3
  LEFT_SCENE = 2675, // § 3742(a), leaving the scene of an accident with injury
  dates = { offense: '2026-05-13' };
let n = 0;
const matter = (what, more = {}) => ({ id: 'd' + ++n, kind: 'dui', what, state: 'pa', seen: 'yes', ...more }),
  some = (...list) => ({ violent: 'none', sexual: 'none', dui: 'some', list }),
  NONE = { violent: 'none', sexual: 'none', dui: 'none', list: [] },
  earlier = (commercial, more = {}) =>
    some(
      matter('dui', { offense: '2020-06-01', convicted: '2020-09-01', sentenced: '2020-09-01', commercial, ...more }),
    ),
  /* DUI after diversion. § 3802(h)(1) reaches offenses from December 22, 2025, so the earlier one is from January 2026. The diversion before it ended in 2023, less than ten years ago. */
  diverted = () =>
    some(
      matter('h1', {
        offense: '2026-01-10',
        completed: '2023-05-01',
        convicted: '2026-03-20',
        sentenced: '2026-03-20',
      }),
    ),
  stateOf = (id, facts, history, o = {}) => caseOf([charge(id, facts)], { dates, history, ...o }),
  view = (...a) => M.caseView(stateOf(...a)),
  of = (v, id) => v.consequences.find(m => m.rule.id === id),
  status = (v, id) =>
    (of(v, id) || {}).status || (v.views[0].leftOut.some(x => x.rule.id === id) ? 'left out' : 'silent'),
  needs = m => flat(M.needsOf(m)),
  client = async s => flat((await pages('client', s)).join(' '));

/* ---- K1-1: a commercial driver at the time ---- */
const CDL = { profile: { cdl: true } },
  both = v => [status(v, 'cdl-dui'), status(v, 'cdl-dui-life')].join(' ');
test('a commercial license today does not say what the person was on the day of the offense', async () => {
  for (const id of [FIRST, HIGHEST, SECOND])
    assert.equal(status(view(id, {}, NONE, CDL), 'cdl-dui'), 'depends', String(id));
  assert.equal(status(view(LEFT_SCENE, {}, NONE, CDL), 'cdl-leaving-scene'), 'depends');
  /* The question stays open, and it is asked on the charge. */
  const v = view(SECOND, {}, NONE, CDL);
  assert.ok(M.asksOf(v.views[0]).includes('commercial'));
  assert.match(needs(of(v, 'cdl-dui')), /at the time/);
  /* The answer for that day decides, with and without a license today. */
  for (const o of [{}, CDL]) {
    assert.equal(status(view(FIRST, { commercial: 'yes' }, NONE, o), 'cdl-dui'), 'yes');
    assert.equal(status(view(FIRST, { commercial: 'no' }, NONE, o), 'cdl-dui'), 'left out');
  }
});
test('an earlier incident as a commercial driver and a blank for this one: the lifetime loss waits for the answer, and one year is never promised', async () => {
  for (const o of [{}, CDL]) {
    const v = view(SECOND, {}, earlier('yes'), o),
      life = of(v, 'cdl-dui-life');
    assert.equal(both(v), 'silent depends');
    assert.match(needs(life), /commercial driver at (?:the time of )?this (?:incident|offense)/);
    assert.ok(M.asksOf(v.views[0]).includes('commercial'));
    const said = await everywhere(stateOf(SECOND, {}, earlier('yes'), o));
    nowhere({ short: said.short }, /Applies[^|]{0,40}Lifetime loss/, 'a lifetime loss that nobody has established');
    assert.doesNotMatch(said.short, /18-month license suspension\. Lifetime loss/);
  }
  assert.equal(both(view(SECOND, { commercial: 'yes' }, earlier('yes'), CDL)), 'silent yes');
  assert.equal(both(view(SECOND, { commercial: 'no' }, earlier('yes'), CDL)), 'left out silent');
  assert.equal(both(view(SECOND, { commercial: 'yes' }, earlier('no'), CDL)), 'yes silent');
  assert.equal(both(view(SECOND, { commercial: 'yes' }, earlier(''), CDL)), 'yes depends');
});
test('the client learns that an earlier case counts only if the person was a commercial driver then too', async () => {
  for (const history of [NONE, earlier('no'), {}]) {
    const c = await client(stateOf(SECOND, { commercial: 'yes' }, history));
    assert.doesNotMatch(c, /counts toward that ban, however old it is/);
    assert.match(c, /counts toward that ban only if you were a commercial driver then too/);
  }
});
test('an older offense in a private car is checked separately', () => {
  /* § 1611(m). The day the change took effect is not entered in the app, so a matter from before 2006 stays open. */
  for (const id of ['cdl-dui', 'cdl-dui-life']) {
    const r = rules.find(x => x.id === id);
    assert.match(flat(r.text + ' ' + r.relief), /§ 1611\(m\)/, id);
    assert.match(
      flat(r.text + ' ' + r.relief),
      /(?:older|earlier) (?:offense|violation|DUI)[^.]*not (?:in a commercial vehicle|count)/i,
      id,
    );
  }
  const old = { offense: '2004-06-01', convicted: '2004-09-01', sentenced: '2004-09-01' };
  assert.equal(both(view(SECOND, { commercial: 'yes' }, earlier('yes', old))), 'yes depends');
});
test('the worked example with a commercial license at both offenses leads with the lifetime loss', async () => {
  const load = f => server.ssrLoadModule(f),
    cases = (await load('/web/site/cases.mjs')).default,
    c = cases.find(x => x.id === 'dui-second'),
    { makeCases } = await load('/tools/site/cases.mjs'),
    { find } = await load('/src/app/find.js'),
    { pages: out } = makeCases({
      M,
      N: await load('/src/engine/notes.mjs'),
      A: await load('/src/app/areas.js'),
      E: await load('/src/app/ended.js'),
      find,
      cases: [c],
      ruleUrl: id => '#' + id,
    }),
    md = flat(out[0].md),
    v = out[0].v;
  assert.match(c.facts, /commercial license at the time of both offenses/);
  assert.equal(both(v), 'silent yes');
  assert.match(md, /Lifetime loss of commercial and school-vehicle driving/);
  /* Whoever repeats it is told what to enter for both days. */
  assert.match(md, /Was the person a commercial driver at the time\? Yes/);
  assert.match(md, /Was the person a commercial driver at that time\? Yes/);
  assert.doesNotMatch(md, /answer No to every question about earlier convictions/);
});

/* ---- K1-2: the interlock asks for a license, not for driving ---- */
const LOCK = [
  'interlock-required',
  'interlock-first-required',
  'interlock-first-graded',
  'interlock-following-diversion',
  'interlock-companion',
];
test('no line tells the client to drive for a year', async () => {
  const plain = (await server.ssrLoadModule('/src/app/plain.js')).entryOf;
  for (const id of LOCK) {
    const e = plain(rules.find(r => r.id === id));
    assert.doesNotMatch([e.say, ...(e.more || [])].join(' '), /drive for (?:one|a|1) year/, id);
    assert.match(e.say, /ignition interlock license/, id);
  }
  const said = await everywhere(stateOf(SECOND, {}, earlier('')));
  nowhere(said, /(?:must|have to) drive for/i, 'an order to drive');
  assert.match(said.client, /Do not drive until PennDOT (?:says|tells you in writing) (?:that )?you (?:can|may)/);
  assert.match(said.client, /without driving/);
  assert.match(said.client, /DL-21SC/);
  assert.match(said.client, /does not give back a commercial license/);
});
test('the lawyer sees how a person without a car meets it, what time counts, and when the law changes', () => {
  for (const id of LOCK) {
    const r = rules.find(x => x.id === id),
      t = flat(r.relief);
    assert.match(t, /no vehicle (?:owned|registered|that)[^.]*(?:certif|DL-21SC)/i, id);
    assert.match(t, /DL-21SC/, id);
    assert.match(t, /§ 3805\(a\)\(2\)/, id);
    assert.match(t, /limited license from the same incident counts/, id);
    assert.match(t, /November 20, 2027/, id);
    assert.ok(
      r.authority.some(a => /DL-21SC/.test(a.cite) && a.weight === 'agency'),
      id,
    );
  }
});

/* ---- K1-3: which treatment order bars parole ---- */
test('the bar on parole follows an order of addiction treatment, for a violation, and not every change of program', async () => {
  for (const id of ['dui-full-assessment', 'dui-full-assessment-high']) {
    const t = flat(rules.find(r => r.id === id).relief);
    assert.match(t, /found addicted, treatment is a condition of parole\. § 3815\(b\)\(2\)\(ii\)/, id);
    assert.match(t, /refus/i, id);
    assert.match(t, /without (?:approval|authorization)/, id);
    assert.match(t, /work release|other release/, id);
    assert.match(t, /until the maximum ends, unless readmitted/, id);
    assert.match(t, /approved change of program/i, id);
    assert.match(t, /no right to parole/i, id);
    assert.doesNotMatch(t, /One who fails or leaves ordered treatment has no parole/, id);
  }
  const c = await client(stateOf(SECOND, {}, earlier('')));
  assert.match(c, /addict/);
  assert.match(c, /without approval/);
  assert.match(c, /unless a program takes you back/);
});

/* ---- K1-4: school work ---- */
const SCHOOL = { profile: { children: true, licensed: true, boards: ['educator'] } };
test('the three-year school rule names its grade wherever another grade is possible, and its two convictions always', async () => {
  for (const history of [{}, diverted()]) {
    const v = view(SECOND, {}, history, SCHOOL),
      three = needs(of(v, 'school-dui-three-year'));
    assert.match(three, /first-degree misdemeanor, and the person has more than one actual conviction/);
    assert.match(three, /with (?:only )?one conviction[^.]*five-year/);
    const c = await client(stateOf(SECOND, {}, history, SCHOOL));
    assert.match(
      c,
      /If this is graded as a first-degree misdemeanor and (?:this )?is not your first DUI conviction, you cannot work with children at any school until three years/,
    );
    assert.match(
      c,
      /If this is graded as a third-degree felony, you cannot work with children at any school, public or private, until ten years/,
    );
  }
  /* An ordinary earlier DUI leaves no felony here, so nothing is said about another grade. */
  const plain = view(SECOND, {}, earlier(''), SCHOOL);
  assert.doesNotMatch(needs(of(plain, 'school-dui-three-year')), /the offense is a first-degree misdemeanor/);
  assert.equal(of(plain, 'school-ten-year'), undefined);
});
test('where the facts entered fit the felony, its school rule stands before the one for the misdemeanor', async () => {
  const s = stateOf(SECOND, {}, diverted(), SCHOOL),
    ids = M.caseView(s).consequences.map(m => m.rule.id);
  assert.ok(ids.indexOf('school-ten-year') < ids.indexOf('school-dui-three-year'));
  const c = await client(s);
  assert.ok(c.indexOf('until ten years') > -1 && c.indexOf('until ten years') < c.indexOf('until three years'));
  assert.match(flat(of(M.caseView(s), 'school-dui-three-year').rule.text), /within 72 hours/);
});

/* ---- K1-5: the review of probation ---- */
test('each probation clock carries the grade it belongs to', async () => {
  for (const history of [{}, diverted()]) {
    const v = view(SECOND, {}, history);
    assert.match(needs(of(v, 'pr-misd')), /\bmisdemeanor\b[^;]*probation is imposed/);
    assert.match(needs(of(v, 'pr-felony')), /\bfelony\b[^;]*probation is imposed/);
  }
  const ids = view(SECOND, {}, diverted()).consequences.map(m => m.rule.id);
  assert.ok(ids.indexOf('pr-felony') < ids.indexOf('pr-misd'), 'the grade that fits the facts entered comes first');
  assert.equal(of(view(SECOND, {}, earlier('')), 'pr-felony'), undefined);
});
test('a rule that waits for a fact says so where only the printed grade brings it', () => {
  /* On every line that another fact can move to another grade. A rule that is sure for the printed grade already names that fact, so only the rules with a condition of their own are read here. */
  const NAMED = /felony|misdemeanor|graded|summary/i,
    bad = [];
  let read = 0;
  for (const e of list) {
    const v = M.charge(charge(e.id), '1');
    if (!v.info.branches?.some(b => b.grade && b.grade !== v.row.grade)) continue;
    for (const m of v.consequences) {
      if (!m.printed || m.rule.status !== 'depends') continue;
      read++;
      assert.ok(m.printed.includes(v.row.grade));
      if (!NAMED.test(needs(m))) bad.push(`${e.id} ${m.rule.id}`);
    }
  }
  assert.ok(read > 200, String(read));
  assert.deepEqual(bad, []);
});
