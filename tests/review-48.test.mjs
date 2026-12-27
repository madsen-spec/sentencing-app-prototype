/* A05 of the accepted decisions of December 26, 2026: prior scores by count.
   An earlier conviction is left out of a count's score only with a reason. The page says which earlier conviction raised a grade or a maximum and which one only established a status, and each count is scored again by itself. Where § 6105 leaves it open which one is left out, both scores stand.
   204 Pa. Code § 303a.13(b): only the most serious group that remains is counted. 4 is two or more crimes of violence. 3 is one crime of violence, two or more serious crimes, or three or more other felonies. 2 is one serious crime, one or two other felonies, or three or more misdemeanors. 1 is one or two misdemeanors.
   Worked out by hand on the printed matrix. The assault and the firearm charge are OGS 18: 36-48, 48-60, 60-72, 72-84 and 84-120 for the scores 0 to 4. The DUI is OGS 9: 3-6, 4-7, 5-8, 6-9 and 12-18.
   At a score of 2 on every charge: 60 + 60 + 5 = 125 and 72 + 72 + 8 = 152. With the firearm charge at 0: 60 + 36 + 5 = 101 and 72 + 48 + 8 = 128. At 1: 60 + 48 + 5 = 113 and 72 + 60 + 8 = 140. With the DUI at 0: 60 + 60 + 3 = 123 and 72 + 72 + 6 = 150. At 1: 60 + 60 + 4 = 124 and 72 + 72 + 7 = 151. */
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
  nowhere,
  pages,
  server,
  strings,
  test,
} from './review/kit.mjs';
test.after(done);
const { leftOf } = await import('../src/engine/prior.mjs'),
  Paper = await server.ssrLoadModule('/src/app/paper.js');

const AGG = 98, // 18 Pa.C.S. § 2702(a)(1), F-1, OGS 18
  DUI = 2034, // 75 Pa.C.S. § 3802(c), second offense, M-1, OGS 9
  RETAIL = 595, // 18 Pa.C.S. § 3929(a)(1), over $1,000, F-3, OGS 7
  GUN2 = 1102, // § 6105(a)(1), listed felony or drug felony, loaded, F-2, OGS 15
  AGAIN = 1103, // the same after an earlier § 6105 conviction, F-1, OGS 18
  GUN1 = 1104, // the same with the firearm in possession, control or reach, F-1, OGS 18
  DRUGMISD = 1117, // § 6105(a)(1), drug misdemeanor, loaded, M-1
  SECONDTHEFT = 596, // § 3929(a)(1), second offense, under $150, M-2
  ACCEPTED = 'Prior record score assumed. Confirm what still counts for each charge before using the combined figure.',
  WHICH = 'Confirm which prior changed the grade or maximum.',
  three = (o = {}) =>
    caseOf([charge(AGG), charge(GUN1), charge(DUI)], { prs: '2', dates: { offense: '2026-03-02' }, ...o }),
  one = (id, prs, facts, more) =>
    M.caseView(caseOf([charge(id, facts, more)], { prs, dates: { offense: '2026-03-02' } })).views[0],
  prior = v => v.ranges.filter(r => r.family === 'prior'),
  short = t => flat(t).replace(/ \([^()]*\)/g, ''),
  rangeAlts = v => v.totals.rows.find(r => r.key === 'range').alts.filter(a => a.family === 'prior'),
  /* The convictions entered on the score sheet. */
  entered = n => ({ pog4: 0, pog3: 0, pog2: 0, pog1: 0, dui3: 0, dui2: 0, dui1: 0, ...n }),
  worked = (state, n) => {
    const counts = entered(n),
      to = M.prsOf(counts),
      any = counts.dui1 + counts.dui2 + counts.dui3 > 0;
    return M.withScore(state, { to, duiTo: any ? M.prsWithout(counts) : null, counts, basis: 'worked' });
  };

/* ---- what can be left of a score ---- */
test('A05: once a conviction is left out, the most serious group that remains sets the score', () => {
  const dui = [[0], [0, 1], [0, 1, 2], []],
    /* A listed felony or a drug felony is in group 2 or above, so it is never behind a score of 1. */
    ban = [[], [0, 1], [0, 1, 2], [0, 1, 2, 3]];
  dui.forEach((l, i) => assert.deepEqual(leftOf('outDui', i + 1), l, `DUI at ${i + 1}`));
  dui.forEach((l, i) => assert.deepEqual(leftOf('outRaiser', i + 1), l, `raised charge at ${i + 1}`));
  ban.forEach((l, i) => assert.deepEqual(leftOf('outBan', i + 1), l, `ban at ${i + 1}`));
  assert.deepEqual(leftOf('outDui', 0), []);
});
test('A05: with the convictions entered only what they leave is possible', () => {
  /* One serious crime and one misdemeanor are a 2. Without the serious crime one misdemeanor is left. */
  assert.deepEqual(leftOf('outBan', 2, entered({ pog3: 1, pog1: 1 })), [1]);
  /* Two other felonies and nothing else are a 2. One of them left out leaves a 2, both leave a 0. */
  assert.deepEqual(leftOf('outBan', 2, entered({ pog2: 2 })), [0]);
  /* Three misdemeanors are a 2, and none of them is the felony that creates the ban. */
  assert.deepEqual(leftOf('outBan', 2, entered({ pog1: 3 })), []);
});

/* ---- both ends of the open score ---- */
test('A05: on the firearm charge both alternatives stand, each with its score', () => {
  const v = one(GUN1, '2'),
    [b] = prior(v);
  assert.equal(
    flat(M.rangeAltText(b, v)),
    '36 to 48 months (3 to 4 years) with PRS 0, or 48 to 60 months (4 to 5 years) with PRS 1',
  );
  assert.equal(flat(M.rangeAltName(b, v)), 'With the disqualifying conviction left out (PRS 0 or 1)');
});
test('A05: the totals carry both ends through, and never two exclusions at once', async () => {
  const s = three(),
    v = M.caseView(s),
    r = v.totals.rows.find(x => x.key === 'range'),
    said = id => rangeAlts(v).find(a => a.id === id);
  assert.equal(short(r.apart), '125 to 152 months');
  assert.equal(short(said('outBan').apart), '101 to 128 months with PRS 0, or 113 to 140 months with PRS 1');
  assert.equal(short(said('outDui').apart), '123 to 150 months with PRS 0, or 124 to 151 months with PRS 1');
  nowhere(await everywhere(s), /\b99 to 126\b|\b112 to 139\b/, 'two exclusions are not added up by the app');
});
test('A05: each end says what has to be left for it, in the totals and beside the charge', () => {
  const v = M.caseView(three()),
    ban = M.linesOf(v.totals.rows.find(r => r.key === 'range')).find(l => l.id === 'outBan'),
    note = 'PRS 0 if no other conviction counts. PRS 1 if one or two misdemeanors do.';
  assert.ok(flat(ban.gaps.join(' ')).includes(note), ban.gaps.join(' '));
  assert.ok(flat(ban.gaps.join(' ')).includes('If the conviction that creates the ban has to be left out.'));
  assert.ok(flat(prior(v.views[1])[0].unsure).includes(note));
});
test('A05: a score of 1 has one lower end and 3 has a middle, which is named', () => {
  assert.equal(short(prior(one(DUI, '1'))[0].range.words), '3 to 6 months');
  assert.match(flat(M.rangeAltName(prior(one(DUI, '1'))[0], one(DUI, '1'))), /\(PRS 0\)$/);
  const v = one(DUI, '3'),
    [b] = prior(v);
  assert.equal(short(b.range.words), '3 to 6 months with PRS 0, or 5 to 8 months with PRS 2');
  assert.match(flat(M.rangeAltName(b, v)), /\(PRS 0 to 2\)$/);
  assert.match(
    flat(b.unsure),
    /PRS 1 if one or two misdemeanors do\. PRS 2 if one serious crime, one or two other felonies, or three or more misdemeanors do\./,
  );
});
test('A05: a score of 4 is crimes of violence alone, so an earlier DUI changes nothing and nobody is asked', () => {
  const v = one(DUI, '4');
  assert.deepEqual(prior(v), []);
  assert.ok(!M.asksOf(v).includes('outDui'));
  assert.match(
    flat(JSON.stringify(M.leftOutOf([v]))),
    /A score of 4 comes from crimes of violence alone, and no DUI is one\./,
  );
});
test('A05: a score of 1 is misdemeanors alone, so the felony behind the ban is not in it', () => {
  const v = one(GUN1, '1');
  assert.deepEqual(prior(v), []);
  assert.ok(!M.asksOf(v).includes('outBan'));
  assert.match(
    flat(JSON.stringify(M.leftOutOf([v]))),
    /A score of 1 comes from misdemeanors alone, so the felony that creates the ban is not in it\./,
  );
});

/* ---- the recount from the convictions entered ---- */
test('A05: the reviewer’s example: one other felony and one DUI misdemeanor give 2 on the assault, 1 on the firearm charge and 2 on the DUI', async () => {
  const s = worked(three(), { pog2: 1, pog1: 1, dui1: 1 }),
    v = M.caseView(s);
  assert.deepEqual(
    v.views.map(x => x.prs),
    ['2', '2', '2'],
  );
  /* The DUI is out of the DUI charge, and the felony that is left still gives 2 there. */
  assert.deepEqual(prior(v.views[2]), []);
  const [b] = prior(v.views[1]);
  assert.equal(short(M.rangeAltText(b, v.views[1])), '48 to 60 months');
  assert.equal(b.prs, '1');
  assert.deepEqual(
    rangeAlts(v).map(a => [a.id, short(a.apart)]),
    [['outBan', '113 to 140 months']],
  );
  nowhere(await everywhere(s), /\b101 to 128\b|\b99 to 126\b|\b123 to 150\b/, 'a score of 0 is not possible here');
});
test('A05: a DUI charge that the sheet already scored without its DUIs has no such question left', () => {
  const s = worked(three(), { pog1: 1, dui1: 1 }),
    v = M.caseView(s);
  assert.deepEqual(
    v.views.map(x => x.prs),
    ['1', '1', '0'],
  );
  assert.deepEqual(prior(v.views[2]), []);
  assert.ok(!M.asksOf(v.views[2]).includes('outDui'));
});
test('A05: somebody with no earlier DUI matter has none to leave out', () => {
  /* § 3802(c), first offense: a second-offense line and this history would contradict each other, and then no figure is shown at all. */
  const at = history => M.caseView(caseOf([charge(2031), charge(GUN1)], { prs: '2', history })).views,
    [none, ban] = at({ dui: 'none', list: [] }),
    [open] = at(null);
  assert.equal(prior(open).length, 1);
  assert.deepEqual(prior(none), []);
  assert.ok(!M.asksOf(none).includes('outDui'));
  assert.equal(prior(ban).length, 1, 'the ban is another question');
});

/* ---- which prior did what ---- */
test('A05: “Confirm which prior changed the grade or maximum” stands where the grade or the ban rests on one', async () => {
  for (const id of [GUN2, AGAIN, GUN1, SECONDTHEFT]) {
    const v = one(id, '2');
    assert.ok(flat(M.scoreNote(v).text).startsWith(WHICH), id + ': ' + M.scoreNote(v).text);
  }
  assert.ok(!flat(M.scoreNote(one(DUI, '2')).text).includes(WHICH), 'on a DUI the rule names the convictions itself');
  const said = await everywhere(three());
  for (const k of ['short', 'full']) assert.ok(said[k].includes(WHICH), k);
});
test('A05: a § 6105 charge says what raised its grade and what only established the ban', () => {
  const says = id => flat(M.scoreNote(one(id, '2')).text);
  assert.match(
    says(GUN1),
    /first-degree grade rests on possession, control or reach, § 6105\(a\.1\)\(1\.1\)\(i\)\(B\), not on an earlier § 6105 conviction/,
  );
  assert.match(
    says(AGAIN),
    /earlier § 6105 conviction raised this charge to a first-degree felony, § 6105\(a\.1\)\(1\.1\)\(i\)\(A\)/,
  );
  assert.match(says(GUN2), /felony behind the ban makes this charge a second-degree felony, § 6105\(a\.1\)\(1\)/);
  for (const id of [GUN2, AGAIN, GUN1]) assert.match(says(id), /is an open question/);
  assert.match(says(DRUGMISD), /only establishes the ban\. It did not raise the grade/);
});
test('A05: the later history of Myers is told, with the decision that is not precedent named as such', () => {
  const n = M.scoreNote(one(GUN1, '2'));
  assert.match(flat(n.text), /Myers/);
  assert.match(flat(n.text), /December 9, 2026[^.]*Bush|Bush[^.]*December 9, 2026/);
  assert.match(flat(n.text), /not precedential/);
  assert.match(flat(n.cite), /No\. 2231 EDA 2025/);
});

/* ---- a reason for each separate score ---- */
test('A05: a score of its own without a reason says so before the figures', async () => {
  const s = three();
  s.charges[1].own = '0';
  const t =
    'Charge 2: score 0 for this charge only, no reason entered. Enter which conviction was left out before using the figures.';
  assert.deepEqual(
    Paper.ownScores(s, M.caseView(s)).map(k => [k.ids, k.given]),
    [[[2], false]],
  );
  for (const kind of ['short', 'full']) assert.ok((await pages(kind, s))[0].includes(t), kind);
});
test('A05: the reason is printed with its section', async () => {
  for (const [id, at, facts, more, words] of [
    [DUI, 2, { outDui: 'yes' }, {}, 'earlier DUI convictions left out, 204 Pa. Code § 303a.4(b)(4)(ii)'],
    [DUI, 2, {}, { ownBy: 'worked' }, 'earlier DUI convictions left out, 204 Pa. Code § 303a.4(b)(4)(ii)'],
    [
      AGAIN,
      1,
      { outRaiser: 'yes' },
      {},
      'the conviction that raised this charge left out, 204 Pa. Code § 303a.4(b)(4)(i)',
    ],
    [
      GUN1,
      1,
      { outBan: 'yes' },
      {},
      'the conviction behind the ban left out, an open question under 204 Pa. Code § 303a.4(b)(4)(i)',
    ],
    [AGG, 0, {}, { ownWhy: 'lapsed' }, 'a lapsed conviction left out, 204 Pa. Code § 303a.4(b)(4)(iii), (c)'],
    [
      AGG,
      0,
      {},
      { ownWhy: 'later' },
      'a conviction that did not come before this offense left out, 204 Pa. Code § 303a.4(b)(1)',
    ],
    [AGG, 0, {}, { ownWhy: 'compare' }, 'entered only to compare'],
  ]) {
    const s = three();
    s.charges[at] = charge(id, facts, { uid: 'c' + (at + 1), own: '0', ...more });
    const page = (await pages('short', s)).join(' ');
    assert.ok(
      page.includes(`Charge ${at + 1}: score 0 for this charge only, ${words}`),
      words + ' … ' + page.slice(0, 1500),
    );
    assert.doesNotMatch(page, /no reason entered/);
  }
});
test('A05: taking the case score again takes the reason with it', () => {
  const s = three();
  Object.assign(s.charges[1], { own: '1', ownWhy: 'lapsed' });
  const next = worked(s, { pog2: 1, pog1: 1 });
  /* A score that somebody set by hand keeps its reason when the case score changes. */
  assert.equal(next.charges[1].ownWhy, 'lapsed');
  const back = worked(
    { ...s, charges: s.charges.map((c, i) => (i === 1 ? { ...c, ownBy: 'worked', ownWhy: undefined } : c)) },
    { pog2: 1 },
  );
  assert.equal(back.charges[1].own, null);
  assert.equal(back.charges[1].ownWhy, undefined);
});

/* ---- the accepted words, and who reads what ---- */
test('A05: the accepted sentence stands with the figures of the case, and in fewer words with one charge', () => {
  const s = three();
  assert.equal(flat(Paper.scoreCheck(s, M.caseView(s))), ACCEPTED);
  const alone = caseOf([charge(AGG)], { prs: '2' });
  assert.equal(
    flat(Paper.scoreCheck(alone, M.caseView(alone))),
    'Prior record score assumed. Confirm what still counts before using the figures.',
  );
});
test('A05: the plea screen, both reports of the lawyer and the totals show both ends', async () => {
  const said = await everywhere(caseOf([charge(GUN1)], { prs: '2' }));
  for (const k of ['totals', 'plea', 'short', 'full']) {
    assert.match(short(said[k]), /36 to 48 months\W+with PRS 0,?\W+(?:or )?48 to 60 months\W+with PRS 1/, k);
    assert.match(said[k], /PRS 0 if no other conviction counts\. PRS 1 if one or two misdemeanors do\./, k);
  }
});
test('A05: the client reads one condition with one range, and no score', async () => {
  const s = caseOf([charge(DUI)], { prs: '2', dates: { offense: '2026-03-02' } }),
    said = (await everywhere(s)).client;
  assert.match(said, /If every conviction behind this score is an earlier DUI: a minimum of 3 to 6 months/);
  assert.doesNotMatch(said, /PRS|4 to 7 months/);
});
test('A05: the structured data has both ends and adopts neither', async () => {
  const O = await server.ssrLoadModule('/src/app/outcome.js'),
    v = one(GUN1, '2'),
    said = JSON.stringify(O.outcome ? O.outcome(v) : O.default(v));
  assert.match(
    said,
    /"either":\[\{"score":\{"gravity":"18","prior":"0"\}.*?\},\{"score":\{"gravity":"18","prior":"1"\}/,
  );
});
test('A05: with two scores open at once the note says that a total can be lower too', () => {
  const v = M.caseView(three()),
    words = strings(v.totals.rows).map(flat).join(' ');
  assert.match(words, /If more than one applies, a total can be higher or lower than any shown here\./);
  /* One open score lowers one charge, and the figure for that is shown. */
  const alone = strings(M.caseView(caseOf([charge(GUN1), charge(RETAIL)], { prs: '2' })).totals.rows)
    .map(flat)
    .join(' ');
  assert.doesNotMatch(alone, /higher or lower/);
});
test('A05: a raised DUI on which an earlier DUI may be counted shows the lowest and the highest of the four', () => {
  /* OGS 13 is 12-18 at 0 and 16-22 at 1, OGS 14 is 16-22 and 20-26. */
  const AFTER = {
      dui: 'some',
      list: [
        {
          id: 'd1',
          kind: 'dui',
          what: 'h1',
          state: 'pa',
          seen: 'yes',
          offense: '2026-01-05',
          completed: '2021-06-15',
          convicted: '2026-04-14',
          sentenced: '2026-04-14',
        },
      ],
    },
    v = M.caseView(caseOf([charge(DUI)], { prs: '2', dates: { offense: '2026-06-20' }, history: AFTER })),
    a = rangeAlts(v).find(x => x.id === 'outDui');
  assert.equal(
    short(a.both || a.together),
    '12 to 18 months with OGS 13 and PRS 0, or 20 to 26 months with OGS 14 and PRS 1',
  );
});
test('A05: what was said about one score is asked again for another, on every charge that takes it', () => {
  const at = (facts, more = {}) => caseOf([charge(DUI, facts, more), charge(RETAIL)], { prs: '2' }),
    dui = s => s.charges[0];
  /* “This score counts an earlier DUI” was said of a score of 2. */
  assert.equal(dui(M.withScore(at({ outDui: 'no' }), { to: '1' })).facts.outDui, '');
  assert.equal(dui(M.withScore(at({ outDui: 'yes' }), { to: '3' })).facts.outDui, '');
  /* The same number again changes nothing, and neither does another case score for a charge that has its own. */
  assert.equal(dui(M.withScore(at({ outDui: 'no' }), { to: '2', basis: 'record' })).facts.outDui, 'no');
  const own = at({ outDui: 'yes' }, { own: '1' });
  assert.deepEqual(
    [dui(M.withScore(own, { to: '3' })).own, dui(M.withScore(own, { to: '3' })).facts.outDui],
    ['1', 'yes'],
  );
  /* The sheet that lists what would change says which answers go. */
  const told = M.scoreChange(at({ outDui: 'no' }), { to: '1' }).rows.map(r => r.again);
  assert.deepEqual(told, [true, false]);
  /* Everything else that was entered on the charge stays. */
  assert.equal(dui(M.withScore(at({ outDui: 'no', dw: 'none', school: true }), { to: '1' })).facts.school, true);
});
test('A05: a separate score starts without a reason, and the reason goes when the number changes', () => {
  const s = three(),
    uid = s.charges[1].uid,
    gun = c => c.charges[1],
    own = M.withOwn(s, uid, '0'),
    told = M.withWhy(own, uid, 'lapsed', 'outBan'),
    open = M.withWhy(told, uid, 'outBan', 'outBan');
  assert.deepEqual([gun(own).own, gun(own).ownWhy], ['0', undefined]);
  assert.equal(gun(told).ownWhy, 'lapsed');
  /* The question about this score is a reason too. Picking it answers it, and another reason takes the answer back. */
  assert.deepEqual([gun(open).ownWhy, gun(open).facts.outBan], [undefined, 'yes']);
  assert.deepEqual([gun(M.withWhy(open, uid, 'compare', 'outBan')).facts.outBan], ['']);
  assert.deepEqual(
    [gun(M.withWhy(open, uid, '', 'outBan')).facts.outBan, gun(M.withWhy(told, uid, '')).ownWhy],
    ['', undefined],
  );
  for (const c of [told, open]) {
    const next = M.withOwn(c, uid, '1');
    assert.deepEqual([gun(next).own, gun(next).ownWhy, gun(next).facts.outBan || ''], ['1', undefined, '']);
    const back = M.withOwn(c, uid, null);
    assert.deepEqual([gun(back).own, gun(back).ownWhy, gun(back).facts.outBan || ''], [null, undefined, '']);
  }
  /* No other charge is touched. */
  assert.deepEqual(M.withOwn(told, uid, '1').charges[0], s.charges[0]);
});
test('A05: a score that the sheet worked out for one DUI charge brings its reason along', () => {
  const s = three(),
    uid = s.charges[2].uid,
    d = M.scoreChange(s, { to: '2', counts: { pog1: 0, pog2: 1, pog3: 0, pog4: 0, dui1: 0 }, duiTo: '1', uid });
  assert.deepEqual([d.one.alone.prs, d.one.alone.why], ['1', 'outDui']);
  const c = M.withOwn(s, uid, '1', 'outDui');
  assert.equal(M.whyOwn(M.caseView(c).views[2]).id, 'outDui');
  assert.deepEqual(
    Paper.ownScores(c, M.caseView(c)).map(k => k.text),
    ['score 1 for this charge only, earlier DUI convictions left out, 204 Pa. Code § 303a.4(b)(4)(ii).'],
  );
});
test('A05: a screen that others can read names a missing reason, and keeps one that is there with its charge', () => {
  const s = three(),
    uid = s.charges[1].uid,
    bare = M.withOwn(s, uid, '0'),
    told = M.withWhy(bare, uid, 'lapsed', 'outBan'),
    said = (c, o) => Paper.firstChecks(c, M.caseView(c), o).join(' ');
  assert.match(said(bare, { open: true }), /Charge 2: score 0 for this charge only, no reason entered/);
  assert.match(said(told), /a lapsed conviction left out/);
  assert.doesNotMatch(said(told, { open: true }), /lapsed|left out/);
  assert.match(said(told, { open: true }), /^Prior record score assumed\./);
});
test('A05: a charge entered by its grade alone has no statute to name, and every page of it can still be made', async () => {
  const byGrade = { ...charge(AGG), uid: 'g1', spec: { omni: 5 } },
    s = caseOf([byGrade, charge(GUN1)], { prs: '2' }),
    v = M.caseView(s);
  assert.equal(v.views[0].row.entry, null);
  assert.equal(M.scoreNote(v.views[0]), null);
  const said = strings(await everywhere(s))
    .map(flat)
    .join(' ');
  assert.match(said, /Confirm which prior changed the grade or maximum/);
});
test('A03: the sentence says whether the number of the offense was filed, offered or only looked up', () => {
  const FIRST = 2031,
    filed = caseOf([charge(DUI)], { prs: '0' }),
    text = (s, v = M.caseView(s)) => Paper.filedCheck(s, v).map(k => k.text);
  assert.deepEqual(text(filed), [
    'Second offense is the filed description. Confirm the prior record before relying on this grade, minimum or fine.',
  ]);
  /* An offer can keep a filed charge as it is, change its line, or add one that was never filed. */
  const offered = (...l) => ({ ...filed, side: 'offer', offer: l }),
    first = n => charge(FIRST, {}, { n, uid: 'o' + n });
  assert.match(
    text(offered(charge(DUI, {}, { n: 1, uid: 'o1' }))).join(' '),
    /^Second offense is the filed description\./,
  );
  assert.match(text(offered(first(1))).join(' '), /^First offense is the offered description\./);
  assert.match(text(offered(first(2))).join(' '), /^First offense is the offered description\./);
  assert.deepEqual(Paper.chargeChecks(filed, M.caseView(filed).views[0], false), [
    'Second offense is what this line stands for. Confirm the prior record before relying on this grade, minimum or fine.',
  ]);
  /* An entered history that agrees with the line ends it. */
  const none = caseOf([charge(FIRST)], { prs: '0', history: { dui: 'none', list: [] } });
  assert.deepEqual(text(none), []);
});
void [Plea, R];
