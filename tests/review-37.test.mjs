/* Findings K5-1, K5-2 and F5-10 of December 26, 2026. What a person has to do first after a conviction that brings registration, what a finding of “sexually violent predator” adds, and a worked example whose answers fit its facts.
   Read December 27, 2026 at the General Assembly’s pages: 42 Pa.C.S. §§ 9799.15(e), (g), (h), (i), 9799.19(l), (p), 9799.23(a), (b), 9799.24, 9799.25(a.1), (b), (d), 9799.27(b), (c)(1), 9799.36(a); 18 Pa.C.S. § 4915.1(a), (d). */
import { test, assert, M, rules, charge, caseOf, everywhere, pages, flat, server, done } from './review/kit.mjs';
test.after(done);
const TIER3 = 292, // § 3126(a)(7), a complainant under 13, M-1, Tier III
  TIER2 = 287, // § 3126(a)(2), Tier II
  TIER1 = 286, // § 3126(a)(1), Tier I
  FORMER = 1057, // § 5902(b.1)(1), Tier II under former law
  TRAFFIC = 236, // § 3013(a)(1), Tier I since 2023
  DEPENDS = 218, // § 3012(b)(1), a tier only for sexual servitude
  THEFT = 430;
const NONE = { violent: 'none', sexual: 'none', older: 'none', dui: 'none', list: [] },
  of = id => M.charge(charge(id), '0').consequences,
  byId = (id, rule) => of(id).find(m => m.rule.id === rule),
  /* Everything one report says about the person’s registration, as one line. */
  sheet = async (kind, id, o) => flat((await pages(kind, caseOf([charge(id)], o))).join(' '));

/* ---- the first step ---- */
test('every tiered line says where and when registration starts, by the sentence', () => {
  for (const id of [TIER3, TIER2, TIER1, FORMER, TRAFFIC]) {
    const m = byId(id, 'reg-start');
    assert.ok(m, String(id));
    assert.equal(m.status, 'yes');
    const t = flat(m.rule.text);
    /* § 9799.19(l): at sentencing, to the county probation and parole office. § 9799.19(p)(1): that office registers a county probationer within 48 hours. */
    assert.match(
      t,
      /state or county (?:prison|facility|jail)[^.]*at sentencing[^.]*at once to the county probation and parole office/i,
    );
    assert.match(t, /county probation[^.]*within 48 hours/i);
    /* § 9799.25(b)(1) and (d). */
    assert.match(t, /within the 10 days before/);
    assert.match(t, /notice[^.]*no defense|no excuse/i);
    for (const c of ['9799.19', '9799.25', '4915.1'])
      assert.ok(
        m.rule.authority.some(a => a.cite.includes(c)),
        c,
      );
  }
  const maybe = of(DEPENDS).filter(m => /^reg-start/.test(m.rule.id));
  assert.deepEqual(
    maybe.map(m => m.status),
    ['depends'],
    'where the tier itself turns on a fact, so does the first step',
  );
  assert.ok(!of(THEFT).some(m => /^reg-start/.test(m.rule.id)));
});
test('the first step stands among the consequences, in the full report and on the client sheet', async () => {
  const said = await everywhere(caseOf([charge(TIER3)], { history: NONE }));
  for (const k of ['rules', 'full']) {
    assert.match(said[k], /county probation and parole office/, k);
    assert.match(said[k], /48 hours/, k);
  }
  assert.match(said.client, /report at once to the county probation and parole office/);
  assert.match(said.client, /within 48 hours/);
  assert.match(said.client, /within the 10 days before/);
  assert.match(said.client, /written instructions/);
  assert.match(said.client, /Do not wait for mail/);
  assert.match(said.client, /proof/);
});

/* ---- beginnings, changes and endings ---- */
test('losing a job, a phone or a home is reported too, for every tier', async () => {
  for (const [id, rule] of [
    [TIER3, 'reg-tier3'],
    [TIER2, 'reg-tier2'],
    [TIER1, 'reg-tier1'],
    [TRAFFIC, 'reg-tier1-trafficking'],
    [FORMER, 'reg-tier2-former-5902'],
  ]) {
    const t = flat(byId(id, rule).rule.text);
    /* § 9799.15(g): commencement, change, termination. */
    assert.match(t, /\bends?\b|\bended\b/, rule);
    assert.match(t, /in person within three business days/, rule);
    assert.match(t, /21 days/, rule + ': § 9799.15(i) reaches every tier');
    assert.ok(t.length <= 420);
    const c = await sheet('client', id);
    assert.match(c, /(?:changed or ended|changes or ends|or lost)/, rule + ' for the client');
  }
});
test('the telephone checks: only after three clean years, only for Tier II and III, each call within three business days', async () => {
  for (const [id, rule] of [
    [TIER3, 'reg-tier3'],
    [TIER2, 'reg-tier2'],
  ])
    assert.match(flat(byId(id, rule).rule.relief), /within three business days of (?:the|each) date/, rule);
  assert.ok(!/telephone|phone checks/i.test(byId(TIER1, 'reg-tier1').rule.relief || ''));
});

/* ---- the predator finding ---- */
test('a predator finding: counseling outside custody, a court decides on the fees, neighbors are told ordinarily in writing, and no telephone checks are promised', async () => {
  const r = rules.find(x => x.id === 'svp-designation'),
    t = flat(r.text);
  assert.match(t, /not incarcerated[^.]*(?:approved )?counseling at least monthly/i);
  assert.match(t, /court finds/i);
  assert.match(t, /ordinarily in writing/);
  assert.match(t, /monthly with no residence|monthly without a residence/);
  assert.doesNotMatch(t, /give written notice/);
  assert.match(flat(t + ' ' + r.note), /telephone/i);
  assert.ok(t.length <= 420);
  const c = await sheet('client', TIER3);
  assert.match(c, /not locked up/);
  assert.match(c, /even if you cannot pay/);
  assert.match(c, /by phone[^.]*(?:may not|might not)|(?:may not|might not)[^.]*by phone/i);
});

/* ---- a worked example whose answers fit its facts ---- */
test('indecent assault of a child under 13 with no earlier record: no mandatory prison term, and three years of probation after it', async () => {
  const v = M.caseView(caseOf([charge(TIER3)], { prs: '0', history: NONE })),
    x = v.views[0];
  assert.equal(flat(x.min.text), 'None found');
  assert.ok(byId(TIER3, 'sexprob-tier3'));
  assert.match(
    await sheet('client', TIER3, { prs: '0', history: NONE }),
    /adds three years of probation after the rest of the sentence/,
  );
  /* With nothing entered the question stays open. */
  assert.equal(flat(M.caseView(caseOf([charge(TIER3)], { prs: '0' })).views[0].min.text), 'Depends');
});
test('a worked example that says “no record” enters that answer, and two charges from one crash are entered as one crash', async () => {
  const cases = (await server.ssrLoadModule('/web/site/cases.mjs')).default,
    clean = cases.filter(c => /\bno record\b|no earlier (?:record|conviction)s?\b/i.test(c.facts + ' ' + c.title));
  assert.ok(clean.length >= 8, String(clean.length));
  for (const c of clean) {
    assert.equal(c.history?.sexual, 'none', c.id);
    assert.equal(c.history?.violent, 'none', c.id);
    assert.equal(c.history?.dui, 'none', c.id);
  }
  assert.equal(cases.find(c => c.id === 'homicide-by-vehicle').oneEvent, true);
  /* And the page says so to whoever repeats it in the app. */
  const load = f => server.ssrLoadModule(f),
    { makeCases } = await load('/tools/site/cases.mjs'),
    { find } = await load('/src/app/find.js'),
    out = makeCases({
      M,
      N: await load('/src/engine/notes.mjs'),
      A: await load('/src/app/areas.js'),
      E: await load('/src/app/ended.js'),
      find,
      cases: cases.filter(c => ['indecent-assault', 'homicide-by-vehicle'].includes(c.id)),
      ruleUrl: id => '#' + id,
    }).pages,
    [assault, crash] = ['indecent-assault', 'homicide-by-vehicle'].map(id => flat(out.find(p => p.id === id).md));
  assert.match(assault, /\| Mandatory minimum \| None found/);
  assert.match(assault, /answer No to every question about earlier convictions/);
  assert.match(crash, /One crash/);
  assert.match(crash, /In the totals: charge 1\./);
});
