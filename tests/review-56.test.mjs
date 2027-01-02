/* The prior record score: what the score sheet gives a DUI charge, whichever was entered first, what is left out of the score of a charge that an earlier conviction raised, and what the score sheet does not count.
   The matrix of 204 Pa. Code § 303a.14, copied by hand, minimum range in months for the scores 0, 1 and 2:
     OGS 18   36 to 48        48 to 60   60 to 72
     OGS 13   12 to 18        16 to 22   20 to 26
     OGS 12   9 to under 12   12 to 18   16 to 22
     OGS 9    3 to 6          4 to 7     5 to 8
     OGS 8    1 to 4          2 to 5     3 to 6
     OGS 5    12 months of probation   18 months of probation
   The lines: 2034 a second DUI at the highest rate, OGS 9. 2038 a third one, OGS 13. 2031 a first one. 430 theft, OGS 8. 595 retail theft that is no later offense. 596 retail theft, second offense, OGS 5. 1103 and 1104 firearms after a felony, F-1, OGS 18. 1541 heroin, second or subsequent offense, OGS 12. */
import fs from 'node:fs';
import {
  test,
  assert,
  server,
  M,
  list,
  done,
  flat,
  strings,
  charge,
  caseOf,
  everywhere,
  nowhere,
  row,
} from './review/kit.mjs';
const S = await server.ssrLoadModule('/src/app/store.js'),
  { mergeCase } = await server.ssrLoadModule('/src/app/merge.js'),
  { pack, unpack } = await server.ssrLoadModule('/src/app/saved.js'),
  { reader } = await import('../tools/words.mjs'),
  GUIDE = JSON.parse(fs.readFileSync('content/guide.json', 'utf8'));
test.after(done);
const read = await reader(server),
  EMPTY = structuredClone(S.state.current),
  WAY = { onBack() {}, backLabel: 'Case' };
const DUI2 = 2034,
  DUI3 = 2038,
  FIRST = 2031,
  THEFT = 430,
  RETAIL = 595,
  AGAIN = 596;
const sheet = o => ({ pog4: 0, pog3: 0, pog2: 0, pog1: 0, dui3: 0, dui2: 0, dui1: 0, ...o });
/* § 303a.13(b), as the Guide prints it: only the most serious group that remains is counted. */
const scoreBy = ({ pog4, pog3, pog2, pog1 }) =>
  String(
    pog4 ? (pog4 > 1 ? 4 : 3) : pog3 ? (pog3 > 1 ? 3 : 2) : pog2 ? (pog2 > 2 ? 3 : 2) : pog1 ? (pog1 > 2 ? 2 : 1) : 0,
  );
const lessDuis = n => ({ ...n, pog3: n.pog3 - n.dui3, pog2: n.pog2 - n.dui2, pog1: n.pog1 - n.dui1 });

/* ---- what a person does in the app, step by step ---- */
/* “Use this score” on the score sheet, and yes to the window that lists the changes. */
const useSheet = n => () => {
    const ask = { to: scoreBy(n), duiTo: scoreBy(lessDuis(n)), counts: n, basis: 'worked' };
    S.askScore(ask);
    if (S.state.held['score-ask']) S.useScore(ask);
    S.state.held = {};
  },
  add = id => () => S.addCharge({ offense: id }, {}, { quiet: true }),
  side = to => () => S.setSide(to),
  byHand = to => () => S.useScore({ to }),
  basis = b => () => S.setBasis(b);
let made = 0;
function after(...steps) {
  S.state.current = { ...structuredClone(EMPTY), id: 'case-' + ++made, label: 'DEMO ONLY' };
  steps.forEach(f => f());
  return S.state.current;
}
/* Every order of a list. */
const orders = l =>
  l.length < 2 ? [l] : l.flatMap((x, i) => orders([...l.slice(0, i), ...l.slice(i + 1)]).map(r => [x, ...r]));
const owns = (s, where = 'charges') => s[where].map(c => [c.spec.offense, c.own ?? null, c.ownBy || '']),
  ranges = s => Object.fromEntries(M.caseView(s).views.map(v => [v.charge.spec.offense, v.range.words])),
  others = v => v.ranges.map(b => b.range.words),
  totals = s => {
    const r = row(M.caseView(s), 'range');
    return [r.together, r.apart];
  },
  wordsOn = x => [...x.seen, ...x.said].map(flat).join(' ');
/* The internal name of a charge differs from one run to the next, so its place stands for it. */
const words = async s => {
  const ids = s.charges.map(c => c.uid);
  return Object.fromEntries(
    Object.entries(await everywhere(s)).map(([k, t]) => [k, ids.reduce((x, id, i) => x.replaceAll(id, 'id' + i), t)]),
  );
};

/* ---- 1. the sheet, the count and the offer count, in every order ---- */
/* The sheet: one conviction of group 1, a DUI. One or two misdemeanors are a score of 1. Without the DUI nothing is left, 0. The DUI charge therefore has 0, 3 to 6 months, and the theft 1, 2 to 5 months. Together the longer range, 3 to 6. One after the other 3 + 2 to 6 + 5, 5 to 11. */
const ONE = sheet({ pog1: 1, dui1: 1 });
test('a DUI charge has the score without the earlier DUIs whichever of sheet and charges came first, and every surface says the same', async () => {
  const said = {};
  for (const steps of orders(['sheet', 'dui', 'theft'])) {
    const s = after(...steps.map(k => ({ sheet: useSheet(ONE), dui: add(DUI2), theft: add(THEFT) }[k]))),
      at = steps.join(', ');
    assert.equal(s.prs, '1', at);
    assert.deepEqual(
      owns(s).sort(),
      [
        [DUI2, '0', 'worked'],
        [THEFT, null, ''],
      ].sort(),
      at,
    );
    assert.deepEqual(ranges(s), { [DUI2]: '3 to 6 months', [THEFT]: '2 to 5 months' }, at);
    assert.deepEqual(totals(s), ['3 to 6 months', '5 to 11 months'], at);
    /* The number of a charge follows its place, so the two orders of the charges are two sets of words. */
    const all = await words(s),
      key = steps.filter(k => k !== 'sheet').join();
    nowhere(all, /stays at 1\b/, at);
    nowhere(all, /4 to 7 months/, at);
    if (said[key]) assert.deepEqual(all, said[key], at);
    said[key] = all;
  }
  assert.equal(Object.keys(said).length, 2);
});
/* One other felony and one misdemeanor are 2. Without the felony DUI the misdemeanor is left, 1: 16 to 22 months for the DUI charge, and never the 20 to 26 of a 2. */
test('a third DUI after a felony DUI has the lower score in both orders', async () => {
  const n = sheet({ pog2: 1, pog1: 1, dui2: 1 });
  for (const steps of [
    [useSheet(n), add(DUI3)],
    [add(DUI3), useSheet(n)],
  ]) {
    const s = after(...steps);
    assert.equal(s.prs, '2');
    assert.deepEqual(owns(s), [[DUI3, '1', 'worked']]);
    assert.match(ranges(s)[DUI3], /^16 to 22 months/);
    nowhere(
      await words(s),
      /20 to 26 months \(1 year 8 months to 2 years 2 months\)(?! with OGS)|stays at 2\b/,
      'third DUI',
    );
  }
});
test('two like DUI charges, one added before the sheet and one after it, have one score', () => {
  const s = after(add(DUI2), useSheet(ONE), add(DUI2)),
    v = M.caseView(s);
  assert.deepEqual(
    v.views.map(x => [x.prs, x.range.words]),
    [
      ['0', '3 to 6 months'],
      ['0', '3 to 6 months'],
    ],
  );
});
test('a DUI charge of the offer has the same score, whether the offer or the sheet came first', () => {
  for (const steps of [
    [useSheet(ONE), add(THEFT), side('offer'), add(DUI2)],
    [add(THEFT), side('offer'), add(DUI2), useSheet(ONE)],
    [add(THEFT), side('offer'), useSheet(ONE), add(DUI2)],
  ]) {
    const s = after(...steps);
    assert.deepEqual(owns(s), [[THEFT, null, '']]);
    assert.deepEqual(owns(s, 'offer'), [
      [THEFT, null, ''],
      [DUI2, '0', 'worked'],
    ]);
    assert.deepEqual(totals(s), ['3 to 6 months', '5 to 11 months']);
  }
});
/* How the score is known, and a score picked by hand, are entered before or after the charge as well. At a score of 2 that nobody took from the sheet nothing is worked out for the DUI charge. */
test('the basis of the score and a score picked by hand decide nothing by their order either', () => {
  const every = l => new Set(orders(l).map(o => JSON.stringify(owns(after(useSheet(ONE), ...o)))));
  assert.deepEqual([...every([basis('record'), add(DUI2)])], [JSON.stringify([[DUI2, '0', 'worked']])]);
  assert.deepEqual([...every([byHand('2'), add(DUI2)])], [JSON.stringify([[DUI2, null, '']])]);
  /* A score that somebody gave the charge itself stays. */
  const s = after(add(DUI2), add(THEFT), () => S.useOwnScore(S.state.current.charges[0].uid, '3'), useSheet(ONE));
  assert.deepEqual(owns(s), [
    [DUI2, '3', ''],
    [THEFT, null, ''],
  ]);
});
test('a DUI charge that is put back on the case score has the one without the earlier DUIs, and another charge has the case score', async () => {
  const s = after(useSheet(ONE), add(DUI2), add(THEFT)),
    [dui, theft] = s.charges.map(c => c.uid);
  for (const uid of [dui, theft]) {
    S.useOwnScore(uid, '4');
    S.useOwnScore(uid, null);
  }
  assert.deepEqual(owns(S.state.current), [
    [DUI2, '0', 'worked'],
    [THEFT, null, ''],
  ]);
  nowhere(await words(S.state.current), /stays at 1\b/, 'put back');
  /* The way back on the page of the charge says what it brings, and it is not there where it would change nothing. */
  const page = (state, uid) => wordsOn(read.screen('Detail', state, { tab: 'case', open: { uid } }, WAY));
  assert.doesNotMatch(page(S.state.current, dui), /Use the case score|Use the score from the convictions entered/);
  S.useOwnScore(dui, '4');
  S.useOwnScore(theft, '4');
  assert.match(page(S.state.current, dui), /Use the score from the convictions entered/);
  assert.doesNotMatch(page(S.state.current, dui), /Use the case score/);
  assert.match(page(S.state.current, theft), /Use the case score/);
});
test('a charge that is taken out and put back after the sheet was used has the score of the sheet', () => {
  let undo;
  after(add(DUI2), add(THEFT));
  S.removeCharge(S.state.current.charges[0].uid, { say: (t, f) => (undo = f) });
  useSheet(ONE)();
  undo();
  assert.deepEqual(owns(S.state.current), [
    [DUI2, '0', 'worked'],
    [THEFT, null, ''],
  ]);
});
test('a DUI charge that is only looked up shows the score that it gets when it is added', () => {
  const s = after(useSheet(ONE), add(THEFT)),
    look = offense =>
      read
        .screen('Detail', s, { tab: 'charges', open: { spec: { offense }, facts: {} } }, WAY)
        .seen.map(flat)
        .join(' ');
  assert.match(look(DUI2), /3 to 6 months/);
  assert.match(look(DUI2), /Worked out from the convictions entered, without the earlier DUI convictions\./);
  assert.doesNotMatch(look(DUI2), /4.7 months|4 to 7 months|stays at 1\b/);
  /* Another charge is looked up at the case score as before: retail theft, OGS 7, at 1. */
  assert.match(look(RETAIL), /1 to 4 months/);
  assert.doesNotMatch(look(RETAIL), /without the earlier DUI convictions/);
});
/* One window used the sheet, and the other added the DUI charge. */
test('the sheet from one window and the DUI charge from another come together as in one', () => {
  const base = pack(after(add(THEFT))),
    turn = fn => {
      S.state.current = structuredClone({ ...unpack(base, EMPTY), rev: 1 });
      fn();
      return pack(S.state.current);
    },
    one = turn(useSheet(ONE)),
    two = turn(add(DUI2));
  for (const [mine, theirs] of [
    [one, two],
    [two, one],
  ]) {
    const { value, open } = mergeCase(base, mine, theirs, 'A');
    assert.equal(open, 0);
    assert.deepEqual(owns(unpack(value, EMPTY)), [
      [THEFT, null, ''],
      [DUI2, '0', 'worked'],
    ]);
  }
});

/* ---- a case that an older version saved ---- */
const saved = (n, id = DUI2) => caseOf([charge(id), charge(THEFT)], { prs: scoreBy(n), prsBasis: 'worked', counts: n });
test('a saved case with the DUI charge at the case score opens as it was, and shows the score without the DUI beside it', async () => {
  const old = saved(ONE),
    s = unpack(pack({ ...structuredClone(EMPTY), ...old }), EMPTY);
  assert.deepEqual(owns(s), [
    [DUI2, null, ''],
    [THEFT, null, ''],
  ]);
  assert.deepEqual(ranges(s), { [DUI2]: '4 to 7 months', [THEFT]: '2 to 5 months' });
  const v = M.caseView(s),
    left = v.views[0].ranges.filter(b => b.family === 'prior');
  assert.deepEqual(
    left.map(b => b.range.words),
    ['3 to 6 months'],
  );
  const all = await words(old);
  nowhere(all, /stays at 1\b/, 'saved case');
  for (const k of ['detail', 'full'])
    assert.match(all[k], /With the convictions entered, the score without the earlier DUI convictions is 0\./, k);
});
test('“stays at” stands only where the score is the same without the DUIs, for every sheet up to three convictions in a group', () => {
  let same = 0,
    lower = 0;
  for (const pog1 of [0, 1, 2, 3])
    for (const pog2 of [0, 1, 2, 3])
      for (const pog3 of [0, 1, 2])
        for (let dui1 = 0; dui1 <= pog1; dui1++)
          for (let dui2 = 0; dui2 <= pog2; dui2++) {
            const n = sheet({ pog1, pog2, pog3, dui1, dui2 }),
              [to, without] = [scoreBy(n), scoreBy(lessDuis(n))];
            if (to === '0' || !(dui1 + dui2)) continue;
            const v = M.caseView(saved(n)).views[0],
              said = flat(strings([v.info.ruledOut, v.ranges, M.notesFor(v), v.info.raw]).join(' ')),
              prior = v.ranges.filter(b => b.family === 'prior').length,
              at = JSON.stringify(n);
            if (to === without) {
              same++;
              assert.equal(prior, 0, at);
            } else {
              lower++;
              assert.equal(prior, 1, at);
              assert.doesNotMatch(said, /stays at/, at);
              assert.match(said, new RegExp(`the score without the earlier DUI convictions is ${without}\\.`), at);
            }
          }
  assert.ok(same > 20 && lower > 20);
});
/* A felony that is no DUI stays, so the score is 2 with the DUI and without it. */
test('where the score does stay, the report says so as before', async () => {
  const all = await words(saved(sheet({ pog2: 1, pog1: 1, dui1: 1 })));
  assert.match(all.full, /Without the earlier DUI convictions entered, this score stays at 2\./);
});

/* ---- 2. firearms after an earlier § 6105 conviction ---- */
/* The earlier § 6105 conviction is left out and 2 remains. The felony behind the ban can be in that 2. Without it 0, 1 or still 2 is left: 36 to 48 months at 0 and 48 to 60 at 1, as line 1104 has shown them all along. */
const BAN = ['36 to 48 months (3 to 4 years) with PRS 0, or 48 to 60 months (4 to 5 years) with PRS 1'];
const gun = (id, facts = {}, own = null) => caseOf([charge(id, facts, { own })], { prs: own === null ? '2' : '3' });
test('once the earlier § 6105 conviction is left out, the page still asks about the felony behind the ban and shows both ranges', async () => {
  const answered = gun(1103, { outRaiser: 'yes' }, '2'),
    v = M.caseView(answered).views[0];
  assert.equal(v.range.words, '60 to 72 months (5 to 6 years)');
  assert.deepEqual(others(v), BAN);
  assert.ok(M.asksOf(v).includes('outBan'));
  const all = await words(answered);
  for (const k of ['totals', 'short', 'full']) {
    assert.match(all[k], /36 to 48 months/, k);
    assert.match(all[k], /48 to 60 months/, k);
  }
  assert.match(all.full, /Whether that one has to be left out too is an open question\./);
  assert.match(all.client, /which earlier convictions count/);
  /* Line 1106 is the same charge without ammunition, OGS 16. */
  assert.equal(M.caseView(gun(1106, { outRaiser: 'yes' }, '2')).views[0].ranges.length, 1);
});
test('both questions stand on the page from the start, and an answer to one leaves the other open', () => {
  const open = M.caseView(gun(1103)).views[0];
  for (const q of ['outRaiser', 'outBan']) assert.ok(M.asksOf(open).includes(q), q);
  assert.deepEqual(others(open), BAN);
  /* Whether the conviction behind the ban is left out stays open after that answer too, so the range with it counted stands beside the others. The case has a score of 3 and this charge 2 without that conviction. With it the charge has 3, 72 to 84 months at OGS 18, or still 2. */
  const other = M.caseView(gun(1103, { outBan: 'yes' }, '2')).views[0];
  assert.deepEqual(others(other), [...BAN, '72 to 84 months (6 to 7 years)']);
  /* With both left out the earlier § 6105 conviction is settled, and the reason names both. The one behind the ban can still be counted: a felony beside one or two misdemeanors gives 2 or, for a crime of violence, 3. Two serious crimes give the case its 3 as well, and one of them here 2. */
  const both = gun(1103, { outRaiser: 'yes', outBan: 'yes' }, '1'),
    v = M.caseView(both).views[0];
  assert.equal(v.range.words, '48 to 60 months (4 to 5 years)');
  assert.deepEqual(others(v), [
    '60 to 72 months (5 to 6 years) with PRS 2, or 72 to 84 months (6 to 7 years) with PRS 3',
  ]);
  assert.match(M.whyOwn(v).said, /raised this charge and the conviction behind the ban left out, the second an open/);
});
test('the same charge by possession asks only about the ban, as before', () => {
  const v = M.caseView(gun(1104)).views[0],
    asks = M.asksOf(v);
  assert.ok(asks.includes('outBan') && !asks.includes('outRaiser'));
  assert.deepEqual(others(v), BAN);
  /* Left out, it stays an open question. Misdemeanors alone give the charge its 1, and with one more conviction the case has 3, so that one is a crime of violence. Counted here it gives 3 too. */
  assert.deepEqual(others(M.caseView(gun(1104, { outBan: 'yes' }, '1')).views[0]), ['72 to 84 months (6 to 7 years)']);
});

/* ---- 3. the other counts beside one that an earlier conviction raised ---- */
const BESIDE = n =>
  new RegExp(
    `A prior that raised the grade or maximum of charge ${n} is not scored on it\\. Whether it also drops out of the score for this charge is an open question for the attorney\\.`,
  );
test('a theft beside a repeat retail theft says on its page and in the reports that its own score is open too', async () => {
  for (const [ids, raised, other] of [
    [[AGAIN, THEFT], 1, 1],
    [[THEFT, AGAIN], 2, 0],
  ]) {
    const s = caseOf(ids.map(id => charge(id))),
      v = M.caseView(s),
      all = await words(s);
    for (const k of ['detail', 'short', 'full']) assert.match(all[k], BESIDE(raised), k);
    assert.doesNotMatch(all.client, /raised the grade|open question for the attorney/);
    /* No figure changes and none is added: the theft stays at 1, 2 to 5 months, and has no second range. */
    assert.equal(v.views[other].range.words, '2 to 5 months');
    assert.deepEqual(others(v.views[other]), []);
    assert.doesNotMatch(flat(strings(M.notesFor(v.views[1 - other])).join(' ')), /drops out of the score for this/);
    assert.match(wordsOn(read.screen('Court', s, { tab: 'case' })), BESIDE(raised));
  }
});
test('beside a second DUI the sentence stands where nobody entered the convictions, and with the sheet the figure without the DUI stands in its place', () => {
  const said = v => flat(strings(M.notesFor(v)).join(' ')),
    bare = M.caseView(caseOf([charge(DUI2), charge(THEFT)])).views,
    known = M.caseView(after(useSheet(ONE), add(DUI2), add(THEFT))).views;
  assert.match(said(bare[1]), BESIDE(1));
  assert.deepEqual(others(bare[1]), []);
  /* Without the DUI nothing is behind the score of the theft: 0, 1 to 4 months. */
  assert.doesNotMatch(said(known[1]), BESIDE(1));
  assert.deepEqual(others(known[1]), ['1 to 4 months']);
  for (const v of [bare[0], known[0]]) assert.doesNotMatch(said(v), /drops out of the score for this/);
});
test('nothing is said where no earlier conviction raised the other charge, where the score is 0, or where somebody scored the charge itself', () => {
  const says = s =>
    M.caseView(s).views.some(v => /drops out of the score for this/.test(flat(strings(M.notesFor(v)).join(' '))));
  assert.ok(says(caseOf([charge(AGAIN), charge(THEFT)])));
  assert.ok(!says(caseOf([charge(RETAIL), charge(THEFT)])));
  assert.ok(!says(caseOf([charge(AGAIN), charge(THEFT)], { prs: '0' })));
  assert.ok(!says(caseOf([charge(AGAIN), charge(THEFT, {}, { own: '1' })], { prs: '2' })));
  assert.ok(!says(caseOf([charge(AGAIN, {}, { outcome: 'withdrawn' }), charge(THEFT)])));
});

/* ---- 4. what the score sheet leaves out ---- */
test('the score sheet and the Guide say which juvenile adjudications count and how a conviction from elsewhere is classed', async () => {
  const s = after(add(THEFT)),
    all = read
      .screen('Case', s, { tab: 'case', held: { case: 'score' } }, {}, true)
      .seen.map(flat)
      .join(' '),
    page = all.slice(all.indexOf('What not to count')),
    guide = flat(GUIDE.find(g => g.id === 'pog').body.join(' '));
  for (const [where, t] of [
    ['score sheet', page],
    ['Guide', guide],
  ]) {
    assert.match(t, /only with an express finding by the juvenile court/, where);
    assert.match(t, /age 14 or 15, only group 4 counts\. At age 16 or older, groups 2 to 4 count\./, where);
    assert.match(t, /Of the adjudications at one hearing, only the most serious counts\./, where);
    assert.match(
      t,
      /out-of-state, federal or foreign conviction takes the class of its current Pennsylvania equivalent\. If there is none, its authorized maximum decides\. If that is not known, the class is open for the attorney\./,
      where,
    );
    assert.match(t, /court-martial for a criminal offense counts as a federal conviction/, where);
    assert.match(t, /[Nn]onjudicial/, where);
    assert.doesNotMatch(t, /\bF-3\b|\bM-3\b|unknown grade/, where);
  }
  /* These are words. The sheet counts what is typed, as before. */
  assert.equal(M.prsOf(sheet({ pog2: 1 })), '2');
});

/* ---- 5. an answer that there is no earlier DUI, beside a sheet that counts one ---- */
const NONE = { history: { dui: 'none', list: [] } },
  CLASH =
    /The entries on earlier DUI matters do not fit each other\. “Dates and earlier convictions” says there is none, and the convictions entered for the prior record score include 1 DUI conviction\. Correct the wrong entry before using the figures\./,
  no = () => S.edit(c => Object.assign(c.history, { dui: 'none' }));
test('the two entries are named together on every page that shows figures, in every order, and no figure changes', async () => {
  let first;
  for (const steps of orders(['no', 'sheet', 'counts'])) {
    const go = { no: [no], sheet: [useSheet(ONE)], counts: [add(FIRST), add(THEFT)] },
      s = after(...steps.flatMap(k => go[k])),
      all = await words(s),
      at = steps.join(', ');
    for (const k of ['short', 'full']) assert.match(all[k], CLASH, at + ': ' + k);
    /* The client reads it as something the lawyer still has to check. */
    assert.match(all.client, /Your lawyer still has to check: [^.]*earlier DUI cases/, at);
    assert.doesNotMatch(all.client, /do not fit each other/, at);
    nowhere(all, /no earlier DUI matter, so this score has none to leave out/, at);
    assert.deepEqual(owns(s)[0], [FIRST, '0', 'worked'], at);
    assert.equal(ranges(s)[THEFT], '2 to 5 months', at);
    if (first) assert.deepEqual(all, first, at);
    first = all;
  }
  const s = S.state.current,
    without = { ...s, history: { ...s.history, dui: '' } },
    said = await read.surfaces(s);
  assert.deepEqual(ranges(s), ranges(without));
  assert.deepEqual(totals(s), totals(without));
  for (const k of ['Case', 'Charge detail 1', 'Charge detail 2', 'Before the short report'])
    assert.match(wordsOn(said[k]), CLASH, k);
  /* Another person can read this screen, so it does not say what the entries are. */
  const court = wordsOn(said['Court view']);
  assert.match(court, /Two entries on earlier convictions do not fit each other\. See Case before using the figures\./);
  assert.doesNotMatch(court, CLASH);
});
test('a DUI charge alone, still at the case score in a saved case, names the two entries instead of leaning on the answer', async () => {
  const s = caseOf([charge(FIRST)], { prs: '1', prsBasis: 'worked', counts: ONE, ...NONE }),
    all = await words(s);
  nowhere(all, /no earlier DUI matter, so this score has none to leave out/, 'saved case');
  for (const k of ['short', 'full']) assert.match(all[k], CLASH, k);
  assert.match(wordsOn(read.screen('Court', s, { tab: 'case' })), /Two entries on earlier convictions do not fit/);
});
test('entries that fit each other bring no such sentence', async () => {
  for (const o of [
    { prsBasis: 'worked', counts: ONE },
    { prsBasis: 'worked', counts: sheet({ pog1: 1 }), ...NONE },
    { ...NONE },
  ])
    nowhere(await words(caseOf([charge(FIRST), charge(THEFT)], o)), /do not fit each other/, JSON.stringify(o));
  /* Without a sheet the answer still settles the question, as before. */
  assert.match(
    (await words(caseOf([charge(FIRST)], NONE))).full,
    /You answered that there is no earlier DUI matter, so this score has none to leave out\./,
  );
});

/* ---- 6. a second or subsequent drug offense, 35 P.S. § 780-115 ---- */
const LATER = list.filter(e => /\(35 P\.S\. § 780-115\)/.test(e.desc));
/* 15 years for heroin, § 780-113(f)(1), and twice that for a second or subsequent offense, § 780-115(a): 30. */
test('a second or subsequent heroin charge shows the range at its score and the ranges without the conviction that raised it', async () => {
  const s = caseOf([charge(1541)], { prs: '2' }),
    v = M.caseView(s).views[0];
  assert.match(v.range.words, /^16 to 22 months/);
  assert.match(flat(v.maxFull), /30 years/);
  assert.deepEqual(others(v), ['9 to less than 12 months with PRS 0, or 12 to 18 months with PRS 1']);
  assert.ok(M.asksOf(v).includes('outRaiser'));
  const all = await words(s);
  for (const k of ['totals', 'short', 'full']) {
    assert.match(all[k], /9 to less than 12 months/, k);
    assert.match(all[k], /12 to 18 months/, k);
  }
  assert.match(all.client, /which earlier convictions count/);
  /* At a score of 1 the raising conviction leaves nothing. */
  assert.deepEqual(others(M.caseView(caseOf([charge(1541)])).views[0]), ['9 to less than 12 months']);
});
test('all 63 lines under § 780-115 ask about the raising conviction and show a lower score, and the first-offense line beside them does not', () => {
  assert.equal(LATER.length, 63);
  for (const e of LATER) {
    const v = M.caseView(caseOf([charge(e.id)], { prs: '2' })).views[0];
    assert.ok(M.asksOf(v).includes('outRaiser'), 'line ' + e.id);
    assert.equal(v.ranges.filter(b => b.family === 'prior').length, 1, 'line ' + e.id);
  }
  const v = M.caseView(caseOf([charge(1539)], { prs: '2' })).views[0];
  assert.ok(!M.asksOf(v).includes('outRaiser'));
  assert.deepEqual(v.ranges, []);
});
/* Whether § 303a.4(b)(4)(i) takes the conviction behind § 780-115 out of the score of the same charge is an open question for an attorney. The range at the score that was entered stands, and no page says that the conviction is not scored. */
test('the pages call it open whether the conviction that doubled a drug maximum counts in the score, and adopt neither side', async () => {
  const s = caseOf([charge(1541), charge(THEFT)], { prs: '2' }),
    all = await words(s),
    OPEN =
      /Whether the conviction that doubled this maximum under 35 P\.S\. § 780-115 can be counted in the score for this charge is an open question/,
    FLAT = /(?:raised|doubled)[^.]{0,60}(?:is not scored on (?:it|this)|is left out of that charge’s score\.)/;
  for (const k of ['detail', 'short', 'full']) assert.match(all[k], OPEN, k);
  for (const [k, t] of Object.entries(all)) assert.doesNotMatch(t, FLAT, k);
  const [v, theft] = M.caseView(s).views;
  assert.match(flat(M.scoreNote(v).text), OPEN);
  assert.match(
    flat(strings(M.notesFor(theft)).join(' ')),
    /Whether the prior that doubled the maximum of charge 1 is scored there, or on this charge, is an open question for the attorney\./,
  );
  /* The answer that this score counts it settles no law: the other range stays open beside it. */
  const counted = M.caseView(caseOf([charge(1541, { outRaiser: 'no' })], { prs: '2' })).views[0],
    b = counted.info.branches.find(x => x.id === 'outRaiser');
  assert.equal(b.status, 'open');
  assert.doesNotMatch(b.say, /has to be left out, so/);
});
/* Commonwealth v. Young, 922 A.2d 913 (Pa. Super. 2007), as the app cites it: the doubling does not reach a conspiracy, so the maximum stays at 15 years and no prior raised it. */
test('a conspiracy to a second or subsequent drug offense keeps the single maximum, and nothing is said of a prior that raised it', () => {
  const s = caseOf([charge(1541, { inchoate: true }), charge(THEFT)], { prs: '2' }),
    [v, theft] = M.caseView(s).views;
  assert.match(flat(v.maxFull), /^15 years/);
  assert.deepEqual(v.ranges, []);
  assert.ok(!M.asksOf(v).includes('outRaiser'));
  assert.doesNotMatch(flat(strings(M.notesFor(theft)).join(' ')), BESIDE(1));
});
/* Beside another charge that a prior raised, 1103 (18 Pa.C.S. § 6105(a.1)(1.1)(i)(A)) or 596 (a second retail theft, § 3929(b)(1)(ii)), the totals have one line for both. The rule leaves that conviction out of the other charge, and only for the drug charge is it open, so neither condition may speak for the other. */
test('the totals of a repeat drug charge and another raised charge put neither one’s range under the condition of the other', async () => {
  for (const id of [1103, AGAIN])
    for (const l of [
      [1541, id],
      [id, 1541],
    ])
      for (const prs of ['1', '2', '3']) {
        const v = M.caseView(
            caseOf(
              l.map(x => charge(x)),
              { prs },
            ),
          ),
          both = v.totals.rows.flatMap(r => r.alts || []).filter(a => a.id === 'outRaiser');
        assert.ok(both.length, `${l} at ${prs}`);
        for (const a of both) {
          assert.match(a.if, /^the conviction that raised each of charges 1 and 2 has to be left out of its score/);
          assert.doesNotMatch(a.label + a.if + (a.ifLow || ''), /drug|doubled/);
        }
        /* On its own page each charge keeps its own words. */
        for (const x of v.views) {
          const [b] = x.ranges.filter(r => r.id === 'outRaiser');
          assert.equal(/doubled this maximum/.test(b.if), x.charge.spec.offense === 1541);
        }
      }
  /* The gun charge at a score of 0, 36 to 48 months, is the longer range of the two. */
  const { client } = await words(caseOf([charge(1541), charge(1103)], { prs: '2' }));
  assert.match(
    client,
    /raised each of charges 1 and 2 has to be left out of its score[^:]*: a minimum of 36 to 48 months/,
  );
  assert.doesNotMatch(client, /doubled this maximum has to be left out[^:]*: a minimum of 36 to 48 months/);
  /* Beside a charge that nothing raised, the two are named. */
  const three = await words(caseOf([charge(1541), charge(1103), charge(430)], { prs: '2' }));
  for (const k of ['client', 'full'])
    assert.match(
      flat(three[k]),
      /the conviction that raised each of charges 1 and 2 has to be left out of its score/,
      k,
    );
  assert.doesNotMatch(flat(three.client), /raised each of these charges/);
  /* The same where that one has no sentence of its own, and so is not in the totals. */
  for (const outcome of ['merged', 'withdrawn']) {
    const { short } = await words(caseOf([{ ...charge(430), outcome }, charge(1541), charge(1103)], { prs: '2' }));
    assert.match(flat(short), /the conviction that raised each of charges 2 and 3 has to be left out/, outcome);
    assert.doesNotMatch(flat(short), /raised each of these charges/, outcome);
  }
  /* Two reasons for a score of its own are two lines, also where the score is the same. */
  const reasons = await words(
    caseOf(
      [
        { ...charge(1541, { outRaiser: 'yes' }), own: '0' },
        { ...charge(1103, { outRaiser: 'yes' }), own: '0' },
      ],
      { prs: '2' },
    ),
  );
  assert.match(flat(reasons.short), /Charge 1: score 0 for this charge only, the conviction that doubled this maximum/);
  assert.match(flat(reasons.short), /Charge 2: score 0 for this charge only, the conviction that raised this charge/);
  /* Two that the same rule reaches keep the words that they had. */
  const same = M.caseView(caseOf([charge(1103), charge(AGAIN)], { prs: '1' })).totals.rows.flatMap(r => r.alts || []);
  assert.match(same.find(a => a.id === 'outRaiser').if, /^the conviction that raised this charge is the only one/);
});
test('what an attorney reads about the score of a repeat drug charge always says that the point is open', async () => {
  const at = (id, facts, prs, more = {}) => caseOf([{ ...charge(id, facts), ...more }], { prs }),
    detail = s => {
      const { seen, said } = read.screen('Detail', s, { tab: 'case', open: { uid: s.charges[0].uid } }, WAY);
      return [...seen, ...said].map(flat).join(' ');
    };
  /* A score of its own, with the reason chosen. */
  const own = at(1541, { outRaiser: 'yes' }, '2', { own: '0' }),
    SAID =
      /the conviction that doubled this maximum left out, an open question under 204 Pa\. Code § 303a\.4\(b\)\(4\)\(i\)/;
  for (const k of ['short', 'full']) assert.match(flat((await words(own))[k]), SAID, k);
  assert.match(detail(own), /The conviction that doubled this maximum left out \(open question\)/);
  const gun = at(1103, { outRaiser: 'yes' }, '1', { own: '0' });
  assert.match(
    flat((await words(gun)).short),
    /the conviction that raised this charge left out, 204 Pa\. Code § 303a\.4\(b\)\(4\)\(i\)/,
  );
  /* The way to the lower score is a condition too. */
  const say = M.caseView(at(1541, {}, '2')).views[0].info.branches.find(b => b.id === 'outRaiser').say;
  assert.match(
    say,
    /is an open question\. If it has to be left out, work the score out again for this charge\. PRS 0 if/,
  );
  /* The question names § 780-115 on the drug charge alone. */
  const OPEN = /Whether that holds for a repeat drug offense under 35 P\.S\. § 780-115 is an open question/;
  assert.match(detail(at(1541, {}, '2')), OPEN);
  for (const id of [1103, AGAIN]) assert.doesNotMatch(detail(at(id, {}, '2')), /780-115/, String(id));
  /* The sheet on which the convictions are counted, and the Guide. */
  const sheetText = read
    .screen('Case', at(1541, {}, '2'), { tab: 'case', held: { case: 'score' } }, {}, true)
    .seen.map(flat)
    .join(' ');
  for (const t of [
    sheetText.slice(sheetText.indexOf('What not to count')),
    flat(GUIDE.find(g => g.id === 'prs').body.join(' ')),
  ])
    assert.match(t, OPEN);
});
test('beside a first DUI the score of the case names the open point as the exception to the rule', () => {
  const on = l =>
    read
      .screen(
        'Case',
        caseOf(
          l.map(x => charge(x)),
          { prs: '2' },
        ),
        { tab: 'case', held: { 'case-score': true } },
      )
      .seen.map(flat)
      .join(' ');
  const t = on([1541, FIRST]);
  assert.match(
    t,
    /is left out of that charge’s score\. Whether that holds for the prior that doubled the maximum of a drug charge/,
  );
  assert.equal(t.split('that doubled the maximum of a drug charge').length, 2, 'said once');
  assert.match(
    on([FIRST]),
    /is left out of that charge’s score\. Whether it also drops out of the other charges is an open question/,
  );
});
test('a result that turns on a condition is stored with its “if”', async () => {
  const { shownBy } = await server.ssrLoadModule('/src/app/saved.js'),
    of = (id, prs) => shownBy(caseOf([charge(id)], { prs })).charged.counts[0].says.depends;
  assert.match(of(1541, '2'), /^If the conviction that doubled this maximum has to be left out: another result/);
  for (const e of list.filter((_, i) => i % 40 === 0)) assert.doesNotMatch(of(e.id, '2'), /\bIf [A-Z]/, String(e.id));
  /* What the court has ruled is no condition. */
  const robbery = list.find(e => e.cite === '18 Pa.C.S. § 3701(a)(1)(i)').id,
    ruled = caseOf([charge(robbery)], {
      prs: '3',
      history: { violent: 'some', dui: 'none', ruling: { violent: 'two' } },
    });
  assert.match(
    shownBy(ruled).charged.counts[0].says.depends,
    /^The court ruled that the person had already been convicted/,
  );
});
