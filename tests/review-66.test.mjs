/* Points that the review of the joined repairs confirmed on December 29, 2026: a score from the sheet that lost its DUI twice, the family question of § 3027 that vanished with the order of the answers, the bar to restrictive probation that two pages kept to themselves, and an alcohol level outside the line, which left the figures standing.
   The figures were read by hand. 204 Pa. Code § 303a.9, the DUI matrix and the matrix for offenses that are not DUIs. Prior record points: § 303a.13(b), one or two convictions in group 1 are a score of 1, three are a score of 2.
   Alcohol level: 75 Pa.C.S. § 3802(a)(2), (b), (c) each speak of the level within two hours after driving, and (g) is the exception. The accepted decision A03 withholds a result while the record contradicts the chosen tier. */
import { test, assert, M, server, done, flat, charge, caseOf } from './review/kit.mjs';
import { reader } from '../tools/words.mjs';
test.after(done);
const S = await server.ssrLoadModule('/src/app/store.js'),
  { levelOpen, offLevel } = await server.ssrLoadModule('/src/engine/dui-after.mjs'),
  app = await reader(server),
  DATES = { offense: '2026-08-10', hearing: '', sentencing: '' },
  NONE = { dui: 'none', list: [] },
  THEFT = 430, // § 3921(a), F-3, more than $2,000 to $25,000
  ASSAULT = 98, // § 2702(a)(1), F-1
  C1 = 2031, // § 3802(c), first offense, M, at least .16
  C2 = 2034, // § 3802(c), second offense, M-1
  C3 = 2040, // § 3802(c), third offense, second with a passenger under 18, F-3
  B1 = 2014, // § 3802(b), first offense, .10 to less than .16
  LOW = 1997, // § 3802(a)(2), first offense, .08 to less than .10
  at = (charges, o = {}) => caseOf(charges, { dates: DATES, prs: '0', prsBasis: 'record', history: NONE, ...o }),
  read = async state => {
    const s = await app.surfaces(state);
    return k => flat(s[k].seen.join(' '));
  },
  PAPERS = ['Short report', 'Full report', 'Client report'],
  LOOKS = ['Before the short report', 'Before the full report', 'Before the client report'];

/* ---- a score of the sheet and the earlier DUIs ---- */
test('a score from the score sheet leaves the earlier DUI out once, however the score is known by now', () => {
  const EMPTY = structuredClone(S.state.current),
    SHEET = { pog4: 0, pog3: 0, pog2: 0, pog1: 3, dui3: 0, dui2: 0, dui1: 1 };
  for (const order of [
    [C2, THEFT],
    [THEFT, C2],
  ])
    for (const basis of ['worked', 'record', 'agreed', '']) {
      /* Three convictions in group 1, one of them a DUI: a score of 2, and 1 for the DUI count. */
      S.state.current = { ...structuredClone(EMPTY), id: 'case-66', label: 'DEMO ONLY' };
      order.forEach(id => S.addCharge({ offense: id }, {}, { quiet: true }));
      S.useScore({ to: '2', duiTo: '1', counts: SHEET, basis: 'worked' });
      S.setBasis(basis);
      const v = M.caseView(S.state.current),
        dui = v.views.find(x => x.row.entry.cite.includes('3802')),
        at = `${order}, known ${basis || 'as assumed'}`;
      assert.equal(dui.prs, '1', at);
      assert.equal(dui.range.words, '4 to 7 months', at);
      /* Two convictions stay behind the score, so 0 and its 3 to 6 months are impossible. */
      assert.doesNotMatch(
        JSON.stringify([v.totals.rows, v.conditions, dui.ranges, M.notesFor(dui)]),
        /PRS 0|3 to 6 months/,
        at,
      );
    }
});

/* ---- § 3027: the answers in either order ---- */
test('promoting prostitution of someone in their care: compulsion stays open, and the family question with it', async () => {
  /* 2732: § 3027(a)(5), first offense. F-3 with the relationship: score 9 at PRS 1, 4 to 7 months. With compulsion and a separate court finding on the family member: 11, 8 to 11 months. */
  const of = facts =>
      at([charge(2732, { dw: 'no', gang: 'no', ...facts })], { prs: '1', dates: { ...DATES, offense: '2026-10-01' } }),
    first = of({ inCare: 'yes' }),
    then = of({ dv: 'yes', dvBasis: 'admitted', inCare: 'yes' });
  for (const [name, state] of Object.entries({ first, then })) {
    const [v] = M.caseView(state).views;
    assert.equal(v.row.grade, 'F-3', name);
    assert.equal(v.range.words, '4 to 7 months', name);
    assert.ok(
      M.factsFor(v.row).some(f => f.id === 'dv'),
      `${name}: the family question is on the page`,
    );
    const on = await read(state);
    for (const k of ['Case', 'Court view', 'Charge detail 1', 'Short report', 'Client report'])
      assert.match(on(k), /8 to 11 months/, `${name}: ${k}`);
  }
  /* The result has new words since the points need a separate court finding. The former ones would find nothing here. */
  for (const no of [{ dv: 'no' }, { compelled: 'no' }]) {
    const on = await read(of({ inCare: 'yes', ...no }));
    for (const k of ['Case', 'Court view', 'Short report', 'Full report', 'Client report'])
      assert.doesNotMatch(on(k), /compulsion and a separate family finding|OGS 11/i, JSON.stringify(no) + k);
  }
});

/* ---- the bar to restrictive probation beside a DUI minimum ---- */
test('a conviction that bars restrictive probation is named beside the DUI minimum on the Case page and to the client', async () => {
  const BAR = /barred by a conviction here, unless the prosecutor waives eligibility and the court accepts it/;
  for (const ids of [
    [C1, ASSAULT],
    [ASSAULT, C1],
  ]) {
    const on = await read(at(ids.map(id => charge(id, { dw: 'no', gang: 'no', dv: 'no' })))),
      n = ids.indexOf(C1) + 1;
    assert.match(on('Case'), BAR, `${ids}`);
    assert.match(on('Case'), new RegExp(`Charge ${n}: probation with restrictive conditions \\(RC\\) is barred`));
    assert.match(
      on('Client report'),
      new RegExp(`Charge ${n}: probation with strict conditions[^.]*is not open because of a conviction here`),
    );
  }
  const alone = await read(at([charge(C1)]));
  assert.doesNotMatch(alone('Case'), BAR);
  assert.match(alone('Case'), /72 hours, or restrictive probation|Restrictive probation may be allowed/);
});

/* ---- an alcohol level outside the line ---- */
test('while an entered level lies outside the line, no page and no paper gives a figure for the count', async () => {
  const on = await read(at([charge(C1, { bac: '.12' })]));
  for (const k of ['Case', 'Court view', 'Charge detail 1', ...LOOKS, ...PAPERS]) {
    /* The words of § 3802(c), first offense: 72 hours, 6 months, $1,000 to $5,000. */
    assert.doesNotMatch(
      on(k),
      /at least 72 hours|72 hours, or restrictive|Maximum \|? ?6 months|\$1,000 to \$5,000/,
      k,
    );
  }
  assert.match(on('Charge detail 1'), /Does the record support this line at the level entered\?/);
  assert.match(on('Case'), /answer that the record supports this line/);
  assert.match(on('Client report'), /Your lawyer must first check whether your alcohol level fits the charge\./);
  /* The client reads neither the level nor a suggestion that the charge is wrong. */
  assert.doesNotMatch(on('Client report'), /\.12\b|wrong charge/);
  /* The earlier matters are not in question, so nothing sends the lawyer to them. */
  assert.doesNotMatch(on('Case'), /Review earlier DUI matters|two agree/);
  assert.doesNotMatch(on('Charge detail 1'), /Correct the entries|What each reading would bring/);
});
test('the totals leave such a count out, in either order, and say so', async () => {
  for (const ids of [
    [C1, THEFT],
    [THEFT, C1],
  ]) {
    const state = at(ids.map(id => charge(id, id === C1 ? { bac: '.12', bacAt: 'driving' } : { dw: 'no' }))),
      n = ids.indexOf(C1) + 1,
      t = M.caseView(state).totals,
      max = t.rows.find(r => r.key === 'maximum'),
      on = await read(state);
    assert.match(max.both || max.together, /^7 years/, `${ids}`);
    assert.match(on('Case'), new RegExp(`Conflicting alcohol level on charge ${n}\\.`));
    assert.match(on('Case'), /The totals leave it out, so they are too low\./);
    for (const k of LOOKS)
      assert.match(on(k), /held back, because its line and the alcohol level entered do not match/, k);
    assert.match(on('Short report'), /whether the alcohol level fits the DUI line/);
    assert.match(
      on('Client report'),
      new RegExp(`They leave out charge ${n}, because your lawyer must first check whether your alcohol level fits\\.`),
    );
  }
});
test('what follows from the charge as filed waits for the answer, and nothing drops off the list', () => {
  const ids = v => v.consequences.map(m => m.rule.id).sort();
  for (const id of [C1, C2, C3, B1]) {
    const with_ = f => M.caseView(at([charge(id, f)], { history: { dui: '', list: [] } })).views[0],
      yes = with_({ bac: '.05', bacLine: 'yes' }),
      open = with_({ bac: '.05' });
    assert.ok(open.row.none && !yes.row.none, `${id}`);
    assert.deepEqual(ids(open), ids(yes), `${id}`);
    /* A felony line keeps its firearm and voting rules, each under the condition. */
    for (const m of open.consequences) {
      assert.notEqual(m.status, 'yes', `${id} ${m.rule.id}`);
      if (m.status === 'depends') assert.match(m.needs, /^the record supports this line/, `${id} ${m.rule.id}`);
    }
  }
});
test('the levels at the edges: .100 on (a)(2), .160 on (b), .159 on (c), and those that fit', () => {
  const held = (id, bac, more) => !!M.caseView(at([charge(id, { bac, ...more })])).views[0].row.none;
  for (const [id, bac, out] of [
    [LOW, '.100', true],
    [LOW, '.099', false],
    [LOW, '.079', true],
    [B1, '.160', true],
    [B1, '.159', false],
    [B1, '.10', false],
    [B1, '.099', true],
    [C1, '.159', true],
    [C1, '.16', false],
    [C1, '0.24', false],
  ])
    for (const bacAt of ['', 'driving', 'later'])
      assert.equal(held(id, bac, { bacAt }), out, `${id} at ${bac} ${bacAt}`);
});
test('No keeps the count held back, and Yes speaks of one level and one line only', async () => {
  const no = M.caseView(at([charge(C1, { bac: '.12', bacLine: 'no' })])).views[0];
  assert.match(no.row.none.why, /You answered that the record does not support the line\./);
  const yes = { bac: '.12', bacLine: 'yes' };
  assert.equal(M.withAnswers(yes, { bac: '.13' }).bacLine, '');
  assert.equal(M.withAnswers(yes, { bac: '.12' }).bacLine, 'yes');
  assert.equal(M.withAnswers(yes, { bacAt: 'later' }).bacLine, 'yes');
  /* With a level that fits, the question is gone, and an old answer moves nothing. */
  const fits = M.caseView(at([charge(C1, { bac: '.18', bacLine: 'no' })])).views[0];
  assert.ok(!fits.row.none);
  assert.ok(!M.asksOf(fits).includes('bacLine'));
  assert.ok(M.asksOf(no).includes('bacLine'));
  assert.ok(offLevel(no.row) && levelOpen(no.row));
  assert.ok(!offLevel(fits.row));
});
test('a fitting level from a later sample keeps its figures and names the two hours', async () => {
  const on = await read(at([charge(C1, { bac: '.18', bacAt: 'later' })]));
  assert.match(on('Case'), /72 hours/);
  assert.match(
    on('Charge detail 1'),
    /You entered a later sample\. The app does not ask whether it was taken within the two hours\./,
  );
  assert.match(on('Full report'), /If it was not, check the exception in § 3802\(g\)\./);
});
test('a history that does not fit and a level that does not fit are both named, and answering one leaves the other', () => {
  /* A second offense with no earlier matter entered, and a level below the line. */
  const v = f => M.caseView(at([charge(C2, f)])).views[0].row.none,
    both = v({ bac: '.12' }),
    past = v({ bac: '.12', bacLine: 'yes' });
  assert.ok(both.history && both.level);
  assert.match(both.text, /This line is for a second offense\./);
  assert.match(both.text, /This line is for an alcohol level of at least \.16/);
  assert.ok(past.history && !past.level);
  /* Another drive in the case can be the first offense. The level is then still in question. */
  const two = M.caseView(at([charge(C1, { event: 'A' }), charge(C2, { event: 'B', bac: '.12' })])).views;
  assert.ok(!two[0].row.none);
  assert.ok(two[1].row.none.level && !two[1].row.none.history);
});
test('the app asks again after another level is typed', () => {
  S.state.current = { ...at([charge(C1, { bac: '.12', bacLine: 'yes' })]), id: 'case-66' };
  const facts = () => S.state.current.charges[0].facts;
  S.answerFacts('c1', { bacAt: 'later' });
  assert.equal(facts().bacLine, 'yes');
  S.answerFacts('c1', { bac: '.13' });
  assert.equal(facts().bacLine, '');
  assert.ok(M.caseView(S.state.current).views[0].row.none.level);
});
test('an offer beside such a count is not compared with the charges as filed', async () => {
  const state = at([charge(C1, { bac: '.12' })], {
      offer: [{ ...charge(B1, { bac: '.12' }), uid: 'c1' }],
    }),
    on = await read(state);
  assert.match(
    on('Client report, offer'),
    /This sheet does not compare the offer with the charges as filed, because your lawyer must first check whether your alcohol level fits the charge\./,
  );
});
