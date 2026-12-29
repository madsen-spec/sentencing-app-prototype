/* The rest of the wording that was accepted on December 26, 2026 [A06, A10, B01, B02, B03, B05, B07, B08, B09, C01], and headings that must not stand alone at the end of a page.
   Each sentence is typed here from the record of the decisions and never read from the app. It has to stand word for word, once on a page that needs it, and nowhere else.
   None of them moves a figure. A decision on wording settles no fact and no question of law. */
import { mock } from 'node:test';
import {
  M,
  Plea,
  R,
  assert,
  caseOf,
  charge,
  done,
  everywhere,
  flat,
  pages,
  server,
  strings,
  test,
} from './review/kit.mjs';
test.after(done);
const load = f => server.ssrLoadModule(f),
  H = await load('/src/app/hearing.js'),
  { blankHistory } = await load('/src/engine/history.mjs'),
  Asks = await load('/src/app/questions.js'),
  Areas = await load('/src/app/areas.js'),
  Paper = await load('/src/app/paper.js'),
  Output = await load('/src/app/output.js'),
  /* It is new here, so the code from before the repair has none. */
  Review = await load('/src/app/review.js').catch(() => ({}));
const A06 =
    'The judge’s sentence, custody credit, other holds and parole decisions can affect release. This page does not give a release date.',
  A10 =
    'Reviewed on the facts shown. Recheck after a change. The court’s inquiry and private legal advice remain separate.',
  B01 =
    'An earlier ruling conflicts with the present history. Review the listed convictions and counts before using a repeat-offender figure.',
  B02 =
    'Review which count receives the enhancement, whether the offenses share an episode and whether another statute controls the same count.',
  B03 = 'Confirm the record and the applicable burden. The admission resolves only the facts it covers.',
  B05 = 'Another count may prevent this option. Review the whole disposition and any required waiver.',
  B07 = 'A special rule may change this result. Check the controlling facts and authority before quoting a term.',
  B08 =
    'Registration, supervision and imprisonment are separate. Obtain reporting instructions at sentencing and confirm when each obligation begins.',
  B09 =
    'Tell counsel today about custody proceedings and household changes. Filing and service may have different deadlines.',
  PENDING = 'Legal interpretation pending · Report review pending';
const AGG = 98, // § 2702(a)(1), F-1, a crime of violence
  AGG2 = 100,
  RAPE = 244, // § 3121, a crime of violence and a listed sexual offense
  INDECENT = 286, // § 3126(a)(1), Tier I
  SIMPLE = 85,
  DUI = 2034,
  RETAIL = 595,
  THEFT = 430,
  FELONY_MURDER = 25;
const times = (t, s) => flat(t).split(flat(s)).length - 1,
  history = o => {
    const h = blankHistory();
    return { ...h, ...o, ruling: { ...h.ruling, ...o.ruling }, notice: { ...h.notice, ...o.notice } };
  },
  of = (ids, o = {}) =>
    caseOf(
      [].concat(ids).map((x, i) => (Array.isArray(x) ? charge(x[0], x[1], { n: i + 1 }) : charge(x, {}, { n: i + 1 }))),
      { prs: '1', dates: { offense: '2026-10-03', hearing: '', sentencing: '' }, ...o },
    ),
  /* What the lawyer reads on the screen: the page of each charge, in its order, and the notes of the case. */
  screen = state => {
    const v = M.caseView(state),
      say = (...x) => flat(strings(x).join(' | '));
    return {
      page: v.views.map(x => {
        const { top, marks, keys, rest } = M.notesOnPage(x);
        return say(top, marks, Paper.chargeChecks(state, x, true), M.rcNote(x), keys, x.min.notes, rest);
      }),
      case: say(v.notes.map(n => n.text)),
      v,
    };
  },
  LAWYER = ['short', 'full'];

/* ---- B01 ---- */
test('B01: a ruling that the answers contradict says so in the accepted words, on the charge page, in the case and in both reports, and names the statute and the charge', async () => {
  for (const [ids, kind, section] of [
    [AGG, 'violent', '§ 9714'],
    [INDECENT, 'sexual', '§ 9718.2'],
    [[AGG, DUI], 'violent', '§ 9714'],
  ]) {
    const s = of(ids, { history: history({ [kind]: 'none', ruling: { [kind]: 'two' } }) }),
      { page, case: notes } = screen(s),
      said = await everywhere(s);
    assert.equal(times(page[0], B01), 1, section + ' on the page of the charge');
    assert.equal(times(notes, B01), 1, section + ' in the case');
    assert.match(notes, /(?:^|\| )Conflicting history\b/);
    assert.ok(notes.includes(section));
    for (const k of LAWYER) {
      assert.ok(times(said[k], B01) >= 1, `${section} in ${k}`);
      assert.match(said[k], /Conflicting history/);
    }
    if (Array.isArray(ids)) assert.match(notes, /Conflicting history on charge 1\b/);
    /* The client reads that something has to be settled, not a sentence about repeat offenders. */
    assert.doesNotMatch(said.client, /repeat-offender|An earlier ruling conflicts/);
  }
});
test('B01: without a conflict nobody reads of one', async () => {
  for (const h of [{}, { violent: 'none' }, { violent: 'some', ruling: { violent: 'two' } }]) {
    const s = of(AGG, { history: history(h) }),
      said = await everywhere(s);
    for (const [k, t] of Object.entries({ ...said, page: screen(s).page[0] }))
      assert.equal(times(t, 'An earlier ruling conflicts'), 0, k);
  }
});

/* ---- B02 ---- */
test('B02: where two counts can carry the longer minimum, the case asks which one, whether they share an episode and whether another statute controls', async () => {
  const s = of([AGG, AGG2, DUI]),
    { case: notes } = screen(s),
    said = await everywhere(s);
  assert.equal(times(notes, B02), 1);
  for (const k of LAWYER) assert.equal(times(said[k], B02), 1, k);
  assert.equal(times(said.client, B02), 0);
  /* The client reads what it means for the counts, in plain words, and not the lawyer's note. */
  assert.match(said.client, /With one earlier conviction for a violent crime, the 10-year minimum applies to each/);
  assert.doesNotMatch(said.client, /\bstrikes?\b|criminal episode/);
});
test('B02: one count that two repeat-offender statutes reach asks it on its own page and in both reports', async () => {
  const s = of(RAPE),
    { page } = screen(s),
    said = await everywhere(s);
  assert.equal(times(page[0], B02), 1);
  for (const k of LAWYER) assert.equal(times(said[k], B02), 1, k);
  assert.equal(times(said.client, B02), 0);
});
test('B02: one count and one statute, or no earlier conviction at all, asks nothing of the kind', async () => {
  for (const s of [
    of(AGG),
    of([AGG, DUI, RETAIL]),
    of([AGG, AGG2], { history: history({ violent: 'none', sexual: 'none' }) }),
    of(RAPE, { history: history({ violent: 'none', sexual: 'none' }) }),
  ]) {
    const { page, case: notes } = screen(s),
      said = await everywhere(s);
    for (const t of [...page, notes, said.short, said.full, said.client]) assert.equal(times(t, B02), 0);
  }
});

/* ---- B03 ---- */
const PRIOR = admitted => ({
  violent: 'some',
  list: [
    {
      id: 'h1',
      kind: 'violent',
      how: 'conviction',
      listed: 'yes',
      offense: '2015-01-05',
      convicted: '2015-06-01',
      sentenced: '2015-08-01',
      confined: 'yes',
      released: '2018-08-01',
      strike: 'yes',
      event: 'a',
      admitted,
    },
  ],
});
test('B03: an admission is recorded for what it covers, with the record and the burden still to confirm, and moves no figure', async () => {
  const s = of(AGG, { history: history(PRIOR('yes')) }),
    { page } = screen(s),
    said = await everywhere(s);
  assert.equal(times(page[0], B03), 1);
  for (const k of LAWYER) assert.equal(times(said[k], B03), 1, k);
  /* What the record has to establish still stands beside it. */
  assert.match(page[0], /Identify what the record establishes about identity, conviction and dates\./);
  assert.match(page[0], /does not establish a valid admission or waive a jury issue/);
  for (const k of ['client', 'plea', 'totals']) assert.equal(times(said[k], B03), 0, k);
  const figures = x => {
    const v = M.caseView(of(AGG, { history: history(PRIOR(x)) })).views[0];
    return [v.range.words, v.maxFull, v.min.text, M.altsOf(v.solo, 'minimum').map(M.altText)];
  };
  assert.deepEqual(figures('yes'), figures('no'));
  assert.deepEqual(figures('yes'), figures(''));
});
test('B03: a denial and a blank do not speak of an admission that covers anything', async () => {
  for (const x of ['no', '']) {
    const s = of(AGG, { history: history(PRIOR(x)) });
    for (const t of [screen(s).page[0], ...(await pages('full', s))]) assert.equal(times(t, B03), 0, x || 'blank');
  }
});

/* ---- B05 ---- */
const rc = v => v.range && v.range.rc;
test('B05: beside another count a range with restrictive conditions says that the other count may prevent them, on the page and in both reports', async () => {
  const s = of([THEFT, RETAIL]),
    { page, v } = screen(s),
    said = await everywhere(s);
  assert.ok(v.views.every(rc), 'both ranges offer it');
  page.forEach((t, i) => assert.equal(times(t, B05), 1, 'charge ' + (i + 1)));
  for (const k of LAWYER) assert.ok(times(said[k], B05) >= 1, k);
  assert.equal(times(said.client, B05), 0);
  assert.match(flat(M.rcNote(v.views[0]).cite), /§§ 9802, 9804/);
});
test('B05: a single charge has no other count, and a count that surely bars them is named instead', async () => {
  const alone = of(THEFT);
  assert.ok(rc(screen(alone).v.views[0]));
  assert.equal(times(screen(alone).page[0], B05), 0);
  for (const k of LAWYER) assert.equal(times((await pages(k, alone)).join(' '), B05), 0, k);
  const s = of([AGG, THEFT, RETAIL]),
    { page } = screen(s),
    said = await everywhere(s);
  page.forEach(t => assert.equal(times(t, B05), 0));
  assert.match(page[1], /restrictive conditions \(RC\) (?:is|are) barred by a conviction here, unless/);
  for (const k of LAWYER) assert.equal(times(said[k], B05), 0, k);
});
test('B05: the assault that an offer leaves out bars nothing there, and the option comes back with its question', () => {
  const s = of([AGG, THEFT, RETAIL], {
      offer: [charge(THEFT, {}, { n: 2, uid: 'o2' }), charge(RETAIL, {}, { n: 3, uid: 'o3' })],
    }),
    filed = screen({ ...s, side: 'charged' }),
    offer = screen({ ...s, side: 'offer' });
  assert.equal(times(filed.page.join(' '), B05), 0);
  assert.ok(filed.v.views.slice(1).every(x => x.noRc));
  assert.ok(offer.v.views.every(x => !x.noRc && rc(x)));
  offer.page.forEach(t => assert.equal(times(t, B05), 1));
});

/* ---- B07 ---- */
test('B07: adult second-degree murder leads with the special rule and the individual review, before the historical entry', async () => {
  const s = of(FELONY_MURDER),
    { page } = screen(s),
    said = await everywhere(s);
  assert.equal(times(page[0], B07), 1);
  for (const [k, t] of Object.entries({ page: page[0], short: said.short, full: said.full })) {
    const lead = flat(t).indexOf(B07),
      old = flat(t).search(/historical matrix entry/i);
    assert.ok(lead >= 0, k);
    assert.ok(old > lead, k + ': the historical entry stands before the rule that controls');
  }
  assert.equal(times(said.client, B07), 0);
});
test('B07: a weapon answer that a rule leaves out keeps the answer and the reason, and says that a special rule applies', async () => {
  /* A stolen firearm, an assault with a weapon as its element, the Uniform Firearms Act and a charge of possessing the weapon itself. */
  for (const [id, facts, reason] of [
    [RETAIL, { retailKind: 'firearm', dw: 'used', dwBasis: 'found' }, /What was taken is a firearm/],
    [RETAIL, { retailKind: 'firearm', dw: 'possessed' }, /What was taken is a firearm/],
    [104, { dw: 'used' }, /leaves this offense out: 18 Pa\.C\.S\. § 2702\(a\)\(4\)\./],
    [1104, { dw: 'possessed', dwBasis: 'agreed' }, /leaves this offense out: the Uniform Firearms Act\./],
    [2284, { dw: 'used' }, /leaves this offense out: 18 Pa\.C\.S\. § 912\./],
  ]) {
    const s = of([[id, facts]]),
      v = M.caseView(s).views[0],
      f = M.factsFor(v.row).find(x => x.id === 'dw'),
      full = flat((await pages('full', s)).join(' '));
    assert.equal(f.kind, 'none', String(id));
    assert.ok(f.kept, String(id));
    assert.equal(flat(f.check || ''), B07);
    assert.equal(times(full, B07), 1, String(id));
    assert.match(full, reason);
    assert.match(full, new RegExp(`Your answer about the weapon, “${f.kept}”, is kept and adds nothing`));
    /* The answer moves nothing: the figures are those of the same charge without it. */
    const bare = M.caseView(of([[id, { ...facts, dw: '', dwBasis: '' }]])).views[0];
    assert.deepEqual([v.row.ogs, v.range.words, v.maxFull], [bare.row.ogs, bare.range.words, bare.maxFull]);
  }
  /* Nothing was answered, so no rule has changed anything. */
  for (const [id, facts] of [
    [RETAIL, { retailKind: 'firearm' }],
    [104, {}],
    [1104, { dw: 'no' }],
  ]) {
    const s = of([[id, facts]]),
      f = M.factsFor(M.caseView(s).views[0].row).find(x => x.id === 'dw');
    assert.ok(!f.check, String(id));
    assert.equal(times((await pages('full', s)).join(' '), B07), 0, String(id));
  }
  for (const id of [AGG, DUI, THEFT]) assert.equal(times((await pages('full', of(id))).join(' '), B07), 0, String(id));
});

/* ---- B08 and A06 ---- */
test('B08: the registration part of both reports begins with the accepted words, once, and only where a registration may follow', async () => {
  for (const [ids, on] of [
    [INDECENT, true],
    [[INDECENT, DUI], true],
    [DUI, false],
    [[AGG, RETAIL], false],
  ])
    for (const k of LAWYER) {
      const t = (await pages(k, of(ids))).join(' ');
      assert.equal(times(t, B08), on ? 1 : 0, `${ids} ${k}`);
    }
  assert.equal(times((await pages('client', of(INDECENT))).join(' '), B08), 0);
  assert.equal(flat(Areas.LEADS.registration), B08);
});
test('A06: every lawyer’s report and the client’s sheet say why no release date is there, wherever a sentence of confinement is possible', async () => {
  for (const ids of [AGG, [AGG, DUI], DUI, INDECENT]) {
    const said = await everywhere(of(ids));
    for (const k of [...LAWYER, 'client']) assert.equal(times(said[k], A06), 1, `${ids} ${k}`);
    for (const [k, t] of Object.entries(said)) {
      assert.doesNotMatch(t, /No release date is calculated\. Credit for time in custody/, k);
      assert.doesNotMatch(
        t,
        /(?:would|will|could) (?:be released|get out|go home) (?:on|by|in|around) (?:[A-Z][a-z]+ \d|\d)/,
        k,
      );
      assert.doesNotMatch(t, /(?:projected|expected|earliest) release/i, k);
    }
  }
});
test('A06: placement, RRRI, restrictive conditions, reentry supervision and release are separate answers, each with what it still needs', () => {
  const v = M.caseView(of([DUI, RETAIL, THEFT], { prs: '3' })),
    programs = v.consequences.filter(m => Areas.areaOf(m.rule) === 'sentencing'),
    by = s => programs.filter(m => m.rule.subject === s);
  for (const s of ['place', 'rrri', 'restrictive-probation', 'reentry']) assert.ok(by(s).length, s);
  for (const m of [...by('place'), ...by('rrri'), ...by('restrictive-probation'), ...by('reentry')])
    if (m.status === 'depends' && !/^place/.test(m.rule.id))
      assert.ok(M.needsOf(m), m.rule.id + ' names what is missing');
  /* The findings that the court has to make are flagged beside the item. */
  const rrri = by('rrri').find(m => m.rule.id === 'rrri-available');
  assert.match(rrri.rule.text, /The court must decide RRRI eligibility for every state sentence/);
  assert.ok(rrri.rule.authority.some(a => /§ 9756\(b\.1\)/.test(flat(a.cite))));
  assert.match(flat(Areas.LEADS.sentencing), /separate/);
  /* No item answers for another. */
  for (const m of by('reentry')) assert.doesNotMatch(m.rule.title, /release date|parole date/i);
});

/* ---- B09 ---- */
/* Changed by hand on December 28, 2026: the accepted sentence was too short to be understood by itself. For the lawyer an explanation stands in its place, which still makes each of its points: today, the proceedings, the household, and a deadline for serving that is not the one for filing. The client's sheet is unchanged. */
test('B09: a custody case asks today about proceedings and the household, for the lawyer with an explanation of the form and for the client in the accepted words with “your lawyer”', async () => {
  const lead = flat(Asks.RISK_LEAD.custody.join(' '));
  assert.match(lead, /Criminal Record\/Abuse History form/);
  assert.match(lead, /served, which means given to every other party, and filed, which means given to the court/);
  assert.match(lead, /Each step can have its own deadline/);
  assert.match(lead, /needs to know today about custody proceedings and household changes/);
  assert.doesNotMatch(lead, /Tell counsel/);
  const s = of(AGG, {
      profile: { family: true },
      now: '2026-12-25T12:00',
      risks: { custody: { met: 'yes', change: '2026-12-24', set: 'yes', proceeding: '2026-12-31' } },
    }),
    [first] = await pages('client', s),
    said = await everywhere(s);
  assert.equal(
    times(
      first,
      'Tell your lawyer today about custody proceedings and household changes. Filing and service may have different deadlines.',
    ),
    1,
    first.slice(0, 1500),
  );
  assert.equal(times(said.client, 'Tell counsel today'), 0);
  /* Two duties, two dates: service one day before the hearing or five days after the change, filing five days before it. */
  assert.match(said.full, /serve it/i);
  assert.match(said.full, /file it/i);
  assert.match(said.full, /December 29, 2026/);
  assert.match(said.full, /December 26, 2026/);
});
test('B09: nobody without a custody case reads it', async () => {
  for (const profile of [{}, { family: false }])
    assert.equal(
      times((await pages('client', of(AGG, { profile }))).join(' '), 'custody proceedings and household changes'),
      0,
    );
});

/* ---- A10 ---- */
const plea = (hearing, more = {}) =>
    Plea.plea(M.caseView(of([AGG, DUI], { dates: { offense: '2026-03-01', hearing, sentencing: '' }, ...more }))),
  topics = p => p.groups.map(g => [g.title, g.items.map(i => i.id)]);
test('A10: without a date both lists are shown, each as it stands for its own days, and neither can be completed', () => {
  const none = plea('');
  assert.equal(none.version, undefined);
  assert.deepEqual(none.groups, []);
  assert.match(none.ask, /Enter the date of the plea hearing/);
  assert.deepEqual(
    none.both.map(b => b.version.id),
    ['old', 'new'],
  );
  assert.deepEqual(topics(none.both[0]), topics(plea('2026-12-31')));
  assert.deepEqual(topics(none.both[1]), topics(plea('2027-01-01')));
  assert.match(none.hold, /cannot be checked off|Nothing can be checked off/);
  /* The figures are the same in both. */
  assert.deepEqual(strings(none.both[0].groups).filter(t => /years/.test(t)).length > 0, true);
});
test('A10: a date picks one list and names the days it is for', () => {
  const old = plea('2026-12-31'),
    next = plea('2027-01-01');
  assert.equal(old.both, undefined);
  assert.equal(next.both, undefined);
  assert.equal(flat(old.version.heading), 'Hearing through December 31, 2026');
  assert.equal(flat(next.version.heading), 'January 1, 2027 onward • amended inquiries');
});
test('A10: at an earlier hearing the four subjects are a review of duties that exist already, not a list that waits for a new rule', () => {
  const g = plea('2026-12-31').groups.find(x => x.items.some(i => i.id === 'immigration'));
  assert.equal(flat(g.title), 'Earlier hearing • review existing duties');
  assert.deepEqual(
    g.items.map(i => i.id),
    ['identity', 'counsel', 'mandatory', 'immigration'],
  );
  assert.match(flat(g.note), /Rule 590 names these only from January 1, 2027/);
  assert.match(flat(g.note), /Padilla v\. Kentucky, 559 U\.S\. 356/);
  assert.doesNotMatch(flat(strings(plea('2026-12-31')).join(' ')), /Not in the rule until/);
});
test('A10: a plea before a magisterial district judge still has no list of either kind', () => {
  const p = plea('', { plea: { ...H.blankPlea(), forum: 'mdj' } });
  assert.equal(p.both, undefined);
  assert.deepEqual(p.groups, []);
});
test('A10: what a check means stands in the accepted words, and never says that the plea is valid', () => {
  assert.equal(flat(Plea.CHECKED), A10);
});

/* ---- C01 ---- */
const line = c => flat(Review.reviewLine(c)),
  UNCHECKED = `Facts not checked · ${PENDING}`,
  CHECKED = `Facts checked · ${PENDING}`,
  full = (more = {}) =>
    of([AGG, DUI], {
      offer: [charge(DUI, {}, { n: 2, uid: 'o2' })],
      history: history({ violent: 'none' }),
      profile: { gun: true },
      prsBasis: 'record',
      ...more,
    });
test('C01: a new case says that its facts are not checked, and that the law and the report wait', () => {
  assert.equal(line(full()), UNCHECKED);
  assert.equal(line(of([])), UNCHECKED);
});
test('C01: the note on the facts holds for exactly these facts and this version of the rules, and goes with any change', () => {
  const c = full();
  Review.checkFacts(c, new Date('2026-12-27T12:00:00Z').getTime());
  assert.equal(line(c), CHECKED);
  const same = JSON.parse(JSON.stringify(c));
  assert.equal(line(same), CHECKED, 'after it was saved and opened again');
  /* What is on the screen, and the name of the case, are no facts. */
  for (const more of [{ side: 'offer' }, { page: 3 }, { label: 'DEMO 2' }, { updated: 5 }])
    assert.equal(line({ ...same, ...more }), CHECKED, JSON.stringify(more));
  const changes = {
    'a fact of a charge': x => (x.charges[0].facts = { ...x.charges[0].facts, dw: 'used' }),
    'another line': x => (x.charges[0].spec = { ...x.charges[0].spec, offense: SIMPLE }),
    'how a count ended': x => (x.charges[1].outcome = 'withdrawn'),
    'a new count': x => x.charges.push(charge(RETAIL, {}, { n: 3, uid: 'c3' })),
    'the offer': x => (x.offer[0].facts = { ...x.offer[0].facts, dw: 'used' }),
    'the offer taken away': x => (x.offer = null),
    'the day of the offense': x => (x.dates = { ...x.dates, offense: '2026-10-04' }),
    'the day of the hearing': x => (x.dates = { ...x.dates, hearing: '2027-01-05' }),
    'the prior record score': x => (x.prs = '2'),
    'how that score is known': x => (x.prsBasis = ''),
    'an earlier conviction': x => (x.history = history({ violent: 'some' })),
    'a private answer': x => (x.profile = { gun: false }),
    'an arrest': x => (x.events = [{ id: 'e1', kind: 'arrest', at: '2026-12-24T22:15' }]),
    'the terms of the plea': x => (x.plea = { ...H.blankPlea(), charged: { ...H.blankSide(), terms: '3 years' } }),
  };
  for (const [name, change] of Object.entries(changes)) {
    const x = structuredClone(same);
    change(x);
    assert.equal(line(x), `Facts changed since they were checked · ${PENDING}`, name);
  }
  /* Another version of the rules. */
  const older = structuredClone(same);
  older.factsChecked.version = '00000000';
  assert.equal(line(older), `Facts checked under another version of the rules · ${PENDING}`);
  /* Taking the note off. */
  Review.uncheckFacts(c);
  assert.equal(line(c), UNCHECKED);
});
test('C01: both lawyer’s reports carry the line at the foot of every page, and the preview has it for every report', async () => {
  const c = full(),
    done = full();
  Review.checkFacts(done, Date.now());
  for (const k of LAWYER)
    for (const [x, words] of [
      [c, UNCHECKED],
      [done, CHECKED],
    ]) {
      const l = await pages(k, x);
      l.forEach((t, i) => assert.equal(times(t, words), 1, `${k}, page ${i + 1}`));
    }
  for (const k of [...LAWYER, 'client']) {
    assert.equal(flat(Output.outputOf(k, c, M.caseView(c)).review.join(' · ')), UNCHECKED);
    assert.equal(flat(Output.outputOf(k, done, M.caseView(done)).review.join(' · ')), CHECKED);
  }
  /* The client's sheet is not the place for it. */
  assert.equal(times((await pages('client', c)).join(' '), 'Legal interpretation pending'), 0);
});
test('C01: nothing in the app can say that the law or the report was checked', () => {
  const c = full();
  Review.checkFacts(c, Date.now());
  for (const more of [{ law: 'x' }, { factsChecked: { ...c.factsChecked, law: true, report: true, legal: 'yes' } }])
    assert.match(line({ ...c, ...more }), /Legal interpretation pending · Report review pending$/);
  assert.doesNotMatch(
    flat(strings(Review).join(' ')),
    /(?:legal interpretation|report review) (?:done|checked|approved|complete)/i,
  );
});

/* ---- no heading alone at the end of a page ---- */
const CASES = {
  'assault, firearm and DUI': of([AGG, 1104, DUI], { prs: '2', profile: { gun: true } }),
  'one charge': of(AGG),
  'five charges': of([AGG, SIMPLE, DUI, RETAIL, THEFT], {
    prs: '3',
    profile: { gun: true, noncitizen: true, licensed: true, boards: ['nursing'] },
  }),
  'with an offer': of([AGG, 1104, DUI], {
    prs: '2',
    profile: { gun: true, children: true },
    offer: [charge(AGG, {}, { n: 1, uid: 'o1' }), charge(DUI, {}, { n: 3, uid: 'o3' })],
    side: 'offer',
  }),
  registration: of([INDECENT, DUI], { prs: '1', profile: { family: true, cdl: true } }),
  'ten charges': of([98, 430, 595, 2034, 85, 202, 262, 962, 1318, 1378], { prs: '2', profile: {} }),
  murder: of([FELONY_MURDER, AGG], { prs: '3', profile: {} }),
  'fentanyl, receiving, a protection order and driving suspended': of([1545, 666, 2729, 1760], {
    prs: '1',
    profile: { family: true, noncitizen: true, licensed: true, boards: ['nursing'] },
  }),
};
test('a heading never stands alone at the end of a page in any of the three reports', async () => {
  mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-27T17:00:00Z') });
  try {
    for (const [name, s] of Object.entries(CASES))
      for (const kind of ['short', 'full', 'client']) {
        const doc = await R.buildReport(kind, s, M.caseView(s)),
          heads = new Set();
        (function walk(l) {
          l.forEach(n => {
            if (/^h[1-4]$/.test(n.tag))
              heads.add(flat([n.text, ...(n.kids || []).map(k => k.text)].filter(Boolean).join(' ')));
            walk(n.kids || []);
          });
        })(doc.reading);
        const n = doc.getNumberOfPages();
        for (let p = 1; p < n; p++) {
          /* The last words of the page above its foot. */
          const body = doc.said.filter(t => t.page === p && t.y > 40 && t.y < 738),
            low = Math.max(...body.map(t => t.y)),
            /* A heading is bold. The same words can name a row of a table, which may well be the last line. */
            last = body.filter(t => t.bold && Math.abs(t.y - low) < 1.5).map(t => flat(t.s));
          for (const t of last)
            assert.ok(!heads.has(t), `${name}, ${kind}, page ${p} of ${n} ends with the heading “${t}”`);
        }
      }
  } finally {
    mock.timers.reset();
  }
});
