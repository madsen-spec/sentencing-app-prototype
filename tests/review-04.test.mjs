/* Item 4 [P04, B04, B08, D09, F4.05]. A prior record score belongs to a count, 204 Pa. Code § 303a.2(b)(1). What one count leaves out of it stays on that count, § 303a.4(b)(4).
   The cells were read in the printed matrix, 204 Pa. Code § 303a.14: OGS 21 is 54–66 at score 0 and 66–78 at 1; OGS 9 is 3–6 and 4–7; OGS 8 is 1–4 and 2–5; OGS 18 is 36–48 at 0; OGS 20 is 48–60 at 0; OGS 17 is 54–66 at 2; OGS 16 is 36–48 at 2; OGS 7 is 24 months of probation at 0. */
import { test, assert, M, list, charge, caseOf, everywhere, pages, flat, done } from './review/kit.mjs';
test.after(done);
const AGG = 98, // § 2702(a)(1), caused serious bodily injury, F-1, OGS 18
  DUI = 2034, // 75 Pa.C.S. § 3802(c), second offense, M-1 because of the earlier DUI, OGS 9
  MINOR = 2035, // the same second offense with a passenger under 18
  FIRST = 2032, // a first offense with a passenger under 18, M-1 by itself, OGS 7
  RETAIL = 595, // § 3929(a)(1), over $1,000, F-3, OGS 7
  THEFT = 430, // § 3921(a), over $2,000 to $25,000, F-3, OGS 8
  FENTANYL = 1554; // 35 P.S. § 780-113(a)(30), 1 to under 10 g, OGS 16
const own = (c, p) => ({ ...c, own: p }),
  uid = (c, u) => ({ ...c, uid: u });
const weapon = (o = {}) =>
  caseOf([uid(charge(AGG, { dw: 'used' }), 'a1'), uid(charge(DUI), 'a2'), uid(charge(RETAIL), 'a3')], {
    offer: [uid(charge(DUI), 'b1'), uid(charge(THEFT), 'b2')],
    ...o,
  });
const months = v => v.views.map(x => flat(x.range.words).replace(/ \(.*/, ''));
const change = (s, u, p) => {
  const t = structuredClone(s);
  [...t.charges, ...t.offer].find(c => c.uid === u).own = p;
  return t;
};
/* One earlier misdemeanor DUI and nothing else, entered as the convictions behind the score: group 1, one conviction, score 1, and 0 without it. Only convictions that were entered say that the score counts a DUI. A lower score on one count says nothing about the record (D10 in review-30). */
const ONE_DUI = { pog4: 0, pog3: 0, pog2: 0, pog1: 1, dui3: 0, dui2: 0, dui1: 1 },
  worked = o => M.withScore(weapon({ prs: null, ...o }), { to: '1', duiTo: '0', counts: ONE_DUI, basis: 'worked' });

test('the weapon fixture at a shared score of 1', () => {
  const s = weapon();
  assert.equal(M.caseView(s, 'charged').views[0].row.ogs, '21');
  assert.deepEqual(months(M.caseView(s, 'charged')), ['66 to 78 months', '4 to 7 months', '1 to 4 months']);
  assert.deepEqual(months(M.caseView(s, 'offer')), ['4 to 7 months', '2 to 5 months']);
});
test('a score for the offer’s DUI alone changes that count and nothing else, also after saving and in every report', async () => {
  const s = JSON.parse(JSON.stringify(change(weapon(), 'b1', '0')));
  assert.equal(s.prs, '1');
  assert.deepEqual(months(M.caseView(s, 'offer')), ['3 to 6 months', '2 to 5 months']);
  assert.deepEqual(months(M.caseView(s, 'charged')), ['66 to 78 months', '4 to 7 months', '1 to 4 months']);
  for (const kind of ['short', 'full']) {
    const offer = (await pages(kind, { ...s, side: 'offer' })).join(' '),
      filed = (await pages(kind, { ...s, side: 'charged' })).join(' ');
    assert.match(offer, /3 to 6 months/, kind);
    assert.match(offer, /2 to 5 months/, kind);
    assert.match(offer, /charge 1 scored at 0/, kind);
    assert.match(filed, /66 to 78 months/, kind);
    assert.match(filed, /4 to 7 months/, kind);
    assert.doesNotMatch(filed, /scored at/, kind);
  }
});
test('a shared change is listed before it is made: every count of both sides, before and after', () => {
  const s = weapon(),
    d = M.scoreChange(s, { to: '0' }),
    say = x => `${x.side} ${x.id}: ${flat(x.from)} > ${flat(x.to)}`;
  /* The assault bars restrictive conditions on the side as filed, 42 Pa.C.S. § 9802, so none are offered there (D11 in review-30). */
  assert.deepEqual(d.rows.map(say), [
    'charged 1: 66–78 > 54–66',
    'charged 2: 4–7 > 3–6',
    'charged 3: 1–4 > 24 P',
    'offer 1: 4–7 RC > 3–6 RC',
    'offer 2: 2–5 RC > 1–4 RC',
  ]);
  assert.equal(d.hit.length, 5);
  assert.equal(s.prs, '1', 'listing the change made it');
});
test('a shared change keeps the score that one count has for itself', () => {
  const s = change(weapon(), 'b1', '0'),
    d = M.scoreChange(s, { to: '2' });
  assert.equal(d.hit.length, 4);
  assert.deepEqual(
    d.kept.map(x => [x.side, x.id, x.prs[1]]),
    [['offer', 1, '0']],
  );
  const after = M.withScore(s, { to: '2' });
  assert.equal(after.offer[0].own, '0');
  assert.deepEqual(months(M.caseView(after, 'offer')), ['3 to 6 months', '3 to 6 months']);
});
test('the convictions entered: an earlier DUI is left out on the DUI count and still counts on the others', () => {
  /* One earlier misdemeanor DUI and nothing else: group 1, one conviction, score 1. Without it the score is 0. */
  const n = { pog4: 0, pog3: 0, pog2: 0, pog1: 1, dui3: 0, dui2: 0, dui1: 1 };
  assert.equal(M.prsOf(n), '1');
  assert.equal(M.prsWithout(n), '0');
  const s = M.withScore(weapon({ prs: null }), { to: '1', duiTo: '0', counts: n, basis: 'worked' });
  assert.deepEqual(months(M.caseView(s, 'charged')), ['66 to 78 months', '3 to 6 months', '1 to 4 months']);
  assert.deepEqual(months(M.caseView(s, 'offer')), ['3 to 6 months', '2 to 5 months']);
  /* A theft beside the DUI: two misdemeanors make the score 1 with or without the DUI. */
  const two = { ...n, pog1: 2 };
  assert.deepEqual([M.prsOf(two), M.prsWithout(two)], ['1', '1']);
  /* Three in group 1 give 2. Without one DUI there are two left, which give 1. */
  const three = { ...n, pog1: 3 };
  assert.deepEqual([M.prsOf(three), M.prsWithout(three)], ['2', '1']);
  /* Homicide by vehicle while DUI and other convictions are not taken out: only what was marked as a DUI is. */
  assert.equal(M.prsWithout({ ...n, dui1: 0 }), '1');
});
test('whether the DUI that raised one count is left out on the others too stays open, and both results are shown', async () => {
  const s = worked();
  for (const [side, at, ordinary, other] of [
    ['charged', 0, '66 to 78 months', '54 to 66 months'],
    ['charged', 2, '1 to 4 months', '24 months'],
    ['offer', 1, '2 to 5 months', '1 to 4 months'],
  ]) {
    const x = M.caseView(s, side).views[at];
    assert.equal(flat(x.range.words).replace(/ \(.*/, ''), ordinary);
    assert.deepEqual(
      x.ranges.map(r => flat(r.range.words).replace(/ \(.*/, '')),
      [other],
      `${side} ${at + 1}`,
    );
    assert.match(flat(x.ranges[0].say), /open question/);
  }
  const said = await everywhere({ ...s, side: 'offer' });
  for (const k of ['short', 'full']) {
    assert.match(said[k], /1 to 4 months/, k);
    assert.match(said[k], /open question/, k);
  }
});
test('the settled control: a first DUI and one ignition-interlock conviction, which raises nothing, leaves no open result on the other counts', () => {
  /* 75 Pa.C.S. § 3808 is a DUI for the score, 204 Pa. Code § 303a.1(d), and is not a prior offense for grading, 75 Pa.C.S. § 3806(a). OGS 7 is 1–4 at 1 and 24 months of probation at 0. */
  const s = worked({ offer: [uid(charge(FIRST), 'b1'), uid(charge(THEFT), 'b2')] }),
    v = M.caseView(s, 'offer');
  assert.equal(v.views[0].range.printed, '24 P');
  assert.match(flat(v.views[0].range.words), /72 hours/);
  assert.match(months(v)[1], /^2 to 5 months$/);
  assert.deepEqual(
    v.views.map(x => x.ranges.length),
    [0, 0],
  );
});
test('a second DUI with a passenger under 18 stays conditional, because the earlier DUI adds jail of its own', () => {
  /* 75 Pa.C.S. § 3804(c.1)(2)(ii): one to six months more on a second offense. Whether that raises the maximum penalty is open. */
  const s = worked({ offer: [uid(charge(MINOR), 'b1'), uid(charge(THEFT), 'b2')] }),
    v = M.caseView(s, 'offer');
  assert.deepEqual(months(v), ['3 to 6 months', '2 to 5 months']);
  assert.deepEqual(
    v.views[1].ranges.map(r => flat(r.range.words).replace(/ \(.*/, '')),
    ['1 to 4 months'],
  );
});
test('a score of 1 on a DUI count may count the DUI itself: the range without it stands beside it until the question is answered', async () => {
  const at = f => M.caseView(caseOf([charge(DUI, f)])).views[0],
    /* An earlier § 3802(h)(1) conviction brings a range of its own to this line (review-07). It says nothing about the score. */
    lower = v => v.ranges.filter(r => r.family === 'prior').map(r => [r.prs, flat(r.range.words)]),
    open = at({}),
    out = at({ outDui: 'yes' }),
    counted = at({ outDui: 'no' });
  assert.deepEqual(lower(open), [['0', '3 to 6 months']]);
  assert.ok(open.ranges.every(r => r.prs === '0' || r.family === 'dui'));
  assert.ok(M.asksOf(open).includes('outDui'));
  assert.deepEqual(lower(out), []);
  assert.match(JSON.stringify(M.leftOutOf([out])), /already leaves out every earlier DUI/);
  assert.ok(M.asksOf(out).includes('outDui'), 'an answered question has to stay on the page');
  assert.match(M.scoreNote(counted).text, /has to be left out, so work the score out again/);
  /* At a score of 0 there is nothing to leave out. */
  assert.deepEqual(lower(M.caseView(caseOf([charge(DUI)], { prs: '0' })).views[0]), []);
});
test('a charge that is not a DUI does not leave an earlier DUI out', () => {
  const v = M.caseView(caseOf([charge(THEFT)])).views[0];
  assert.equal(v.ranges.length, 0);
  assert.equal(M.scoreNote(v), null);
});
test('a count that an earlier conviction raised, and a gun charge that rests on one, show the range without it', () => {
  const at = (id, prs = '1') => M.caseView(caseOf([charge(id)], { prs })).views[0],
    /* § 6105(a)(1), listed felony, loaded, F-2. At a score of 1, which is misdemeanors alone, that felony is not in the score (review-48, A05). So the charge is read at 2, and both scores that can be left stand there. */
    g = at(1102, '2'),
    again = at(1103), // the same after an earlier § 6105 conviction, F-1
    r = at(596), // § 3929(a)(1), second offense, under $150, M-2
    other = at(1117); // § 6105(a)(1), drug misdemeanor, M-1: the ban raised no grade
  assert.deepEqual([g.ranges[0].prs, g.ranges[0].prsElse], ['0', '1']);
  assert.equal(at(1102).ranges.length, 0);
  assert.equal(again.info.branches.find(b => b.id === 'outRaiser').prs, '0');
  /* The words now name the paragraph that raises the grade [A05]. */
  assert.match(
    M.scoreNote(again).text,
    /to a first-degree felony, § 6105\(a\.1\)\(1\.1\)\(i\)\(A\), so it is left out of this score/,
  );
  assert.equal(other.ranges.length, 0);
  assert.match(M.scoreNote(other).text, /only establishes the ban/);
  assert.match(M.scoreNote(g).text, /Myers/);
  assert.match(M.scoreNote(g).text, /No decision was found/);
  assert.equal(r.info.branches.find(b => b.id === 'outRaiser').prs, '0');
});
test('a weapon used at a score of 0 moves OGS 18 to 21 and 36–48 to 54–66', () => {
  const at = dw => M.caseView(caseOf([charge(AGG, { dw })], { prs: '0' })).views[0];
  for (const [dw, ogs, words] of [
    ['none', '18', '36 to 48 months'],
    ['possessed', '20', '48 to 60 months'],
    ['used', '21', '54 to 66 months'],
  ]) {
    assert.equal(at(dw).row.ogs, ogs, dw);
    assert.equal(flat(at(dw).range.words).replace(/ \(.*/, ''), words, dw);
  }
});
test('5 g of fentanyl at an agreed score of 2: 54–66 months with the school zone finding, 36–48 without it, and the score is called what it is', async () => {
  const s = (f, o) => caseOf([charge(FENTANYL, f)], { prs: '2', ...o }),
    zone = M.caseView(s({ school: true })).views[0],
    none = M.caseView(s({})).views[0];
  assert.deepEqual([zone.row.ogs, none.row.ogs], ['17', '16']);
  assert.equal(flat(zone.range.words).replace(/ \(.*/, ''), '54 to 66 months');
  /* The printed row 16 at score 2. */
  assert.equal(flat(none.range.words).replace(/ \(.*/, ''), '36 to 48 months');
  for (const [basis, words] of [
    ['', 'assumed'],
    ['agreed', 'agreed by the parties'],
    ['record', 'checked against the record'],
  ]) {
    const t = (await pages('short', s({ school: true }, { prsBasis: basis })))[0];
    assert.ok(t.includes('Prior record score 2, ' + words), `${basis}: ${t.slice(0, 200)}`);
  }
});
test('no prior history entered: no score, no range, and never a 0 or a 2', async () => {
  const s = caseOf([charge(FENTANYL, { school: true })], { prs: null }),
    v = M.caseView(s).views[0];
  assert.equal(v.prs, null);
  assert.equal(v.range, null);
  const said = await everywhere(s);
  for (const k of ['short', 'full', 'client']) {
    assert.doesNotMatch(said[k], /Prior record score [0-4]/, k);
    assert.doesNotMatch(said[k], /54 to 66 months/, k);
  }
});
