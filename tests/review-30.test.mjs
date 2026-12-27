/* Item 4 of the repair list of December 26, 2026 [D10, D11]. A score that is changed for one count changes that count and what is added up from it, and nothing is inferred about anybody's record. Before a change is made, every figure that would move is named, and no side is offered a sentence that a conviction on it bars.
   The cells were read in the printed matrix, 204 Pa. Code § 303a.14: OGS 21 (18 and 3 for a weapon used) is 54–66 at score 0 and 66–78 at 1; OGS 9 is 3–6 and 4–7; OGS 8 is 1–4 and 2–5; OGS 13 is 12–18 and 16–22. In sequence at score 1: 66 + 4 + 2 = 72 and 78 + 7 + 5 = 90. In the offer without the assault, with the DUI at 0: 3 + 2 = 5 and 6 + 5 = 11.
   204 Pa. Code § 303a.4(b)(4)(i), (ii). 42 Pa.C.S. §§ 9802 (eligible offender), 9804(b)(1). */
import { test, assert, M, charge, caseOf, everywhere, nowhere, pages, flat, done } from './review/kit.mjs';
test.after(done);
const AGG = 98, // § 2702(a)(1), F-1, OGS 18
  DUI = 2034, // 75 § 3802(c), second offense, M-1, OGS 9
  THEFT = 430, // § 3921(a), F-3, OGS 8
  SEX = 286, // § 3126(a)(1), M-2, OGS 7: registration, so it bars restrictive conditions by itself
  uid = (c, u, more) => ({ ...c, uid: u, ...more });
const weapon = (o = {}) =>
    caseOf([uid(charge(AGG, { dw: 'used' }), 'a1'), uid(charge(DUI), 'a2'), uid(charge(THEFT), 'a3')], {
      offer: [uid(charge(DUI), 'b1'), uid(charge(THEFT), 'b2')],
      ...o,
    }),
  change = (s, u, p) => {
    const t = structuredClone(s);
    [...t.charges, ...(t.offer || [])].find(c => c.uid === u).own = p;
    return t;
  },
  bare = t => flat(t).replace(/ \(\d.*/, ''),
  months = v => v.views.map(x => bare(x.range.words)),
  ranges = v => v.totals.rows.find(r => r.key === 'range'),
  sums = v => [ranges(v).together, ranges(v).apart].map(bare),
  /* The other results for the total range that rest on a score with something left out. */
  priors = v =>
    (ranges(v).alts || []).filter(a => a.family === 'prior').map(a => [a.id, bare(a.together), bare(a.apart)]);
/* One earlier misdemeanor DUI and nothing else: score 1, and 0 without it. */
const COUNTS = { pog4: 0, pog3: 0, pog2: 0, pog1: 1, dui3: 0, dui2: 0, dui1: 1 },
  worked = (counts, to, duiTo, o) =>
    M.withScore(weapon({ prs: null, ...o }), { to, duiTo, counts: { ...COUNTS, ...counts }, basis: 'worked' });

/* ---- one count, and nothing else [D10] ---- */
test('D10: a lower score for one count of the offer moves that count and its totals, whatever the case score rests on', async () => {
  for (const prsBasis of ['', 'agreed', 'record']) {
    const s = weapon({ prsBasis }),
      t = change(s, 'b1', '0');
    assert.deepEqual(months(M.caseView(s, 'charged')), ['66 to 78 months', '4 to 7 months', '2 to 5 months']);
    assert.deepEqual(sums(M.caseView(s, 'charged')), ['66 to 78 months', '72 to 90 months']);
    assert.deepEqual(sums(M.caseView(s, 'offer')), ['4 to 7 months', '6 to 12 months']);
    const offer = M.caseView(t, 'offer');
    assert.deepEqual(months(offer), ['3 to 6 months', '2 to 5 months']);
    assert.deepEqual(sums(offer), ['3 to 6 months', '5 to 11 months']);
    /* No reading of the theft, and none of the total, comes from the edit. */
    assert.deepEqual(offer.views[1].ranges, []);
    assert.deepEqual(priors(offer), []);
    /* The other side is as it was, down to the last figure. */
    const figures = v => JSON.stringify([months(v), v.views.map(x => x.ranges.map(r => r.range.words)), v.totals.rows]);
    assert.equal(figures(M.caseView(t, 'charged')), figures(M.caseView(s, 'charged')));
    const said = await everywhere({ ...t, side: 'offer' });
    nowhere(
      said,
      /left out here too|4 to 10 months|An earlier DUI conviction raised/,
      'a conviction was inferred from the edit',
    );
    for (const k of ['short', 'full']) {
      assert.match(said[k], /5 to 11 months/, k);
      assert.match(said[k], /charge 1 scored at 0/, k);
    }
  }
});
test('D10: the same edit on the side as filed infers nothing there either', () => {
  const v = M.caseView(change(weapon(), 'a2', '0'), 'charged');
  assert.deepEqual(months(v), ['66 to 78 months', '3 to 6 months', '2 to 5 months']);
  assert.deepEqual(sums(v), ['66 to 78 months', '71 to 89 months']);
  assert.deepEqual(
    [v.views[0], v.views[2]].map(x => x.ranges),
    [[], []],
  );
  assert.deepEqual(priors(v), []);
});
test('D10: with the convictions entered, a DUI that the score counts keeps the open question on the other counts, and says where it comes from', async () => {
  const s = worked({}, '1', '0'),
    v = M.caseView(s, 'offer');
  assert.deepEqual(months(v), ['3 to 6 months', '2 to 5 months']);
  const [r] = v.views[1].ranges;
  assert.equal(bare(r.range.words), '1 to 4 months');
  assert.match(flat(r.say), /The convictions entered for this score include an earlier DUI/);
  assert.match(flat(r.say), /open question/);
  assert.deepEqual(
    priors(v).map(x => x.slice(1)),
    [['3 to 6 months', '4 to 10 months']],
  );
  for (const kind of ['short', 'full'])
    assert.match((await pages(kind, { ...s, side: 'offer' })).map(flat).join(' '), /open question/, kind);
  /* It does not hang on the score that the DUI count has for itself. */
  assert.equal(M.caseView(change(s, 'b1', '1'), 'offer').views[1].ranges.length, 1);
});
test('D10: no DUI among the convictions, a DUI that moves no score, or a score that is no longer worked out leaves no question', () => {
  for (const [what, s] of [
    ['a theft and no DUI', worked({ dui1: 0 }, '1', null)],
    ['two misdemeanors, one a DUI: 1 with or without it', worked({ pog1: 2 }, '1', null)],
    ['an agreed score after the convictions were entered', { ...worked({}, '1', '0'), prsBasis: 'agreed' }],
  ])
    for (const side of ['charged', 'offer'])
      assert.deepEqual(
        M.caseView(change(s, 'b1', '0'), side).views.flatMap(x => x.ranges.filter(r => /^raiser/.test(r.id))),
        [],
        `${what}, ${side}`,
      );
});

/* ---- what a change would move ---- */
/* Every figure of one side by name, read from the case itself and not from the preview. */
const all = v =>
    new Map([
      ...v.views.flatMap(x => [
        [`${x.id}`, bare(x.range.words)],
        ...x.ranges.map(r => [`${x.id} ${flat(r.label)}`, bare(r.range.words)]),
      ]),
      ...v.totals.rows.flatMap(r =>
        M.linesOf(r).flatMap(l => [
          [`${r.key} ${flat(l.name)} together`, bare(l.both || l.together)],
          [`${r.key} ${flat(l.name)} apart`, bare(l.both || l.apart)],
        ]),
      ),
    ]),
  /* A total that moves alike whether the sentences run together or in sequence is one figure. */
  moved = (a, b) => [
    ...new Set(
      [...new Set([...a.keys(), ...b.keys()])]
        .filter(k => a.get(k) !== b.get(k))
        .map(k => `${k.replace(/ (?:together|apart)$/, '')}: ${a.get(k)} > ${b.get(k)}`),
    ),
  ];
const said = l => l.map(x => [flat(x.name), flat(x.from), flat(x.to)]);
test('D10: the preview of a score for one count names every figure that moves with it, and none that stays', () => {
  const s = weapon({ side: 'offer' }),
    d = M.scoreChange(s, { to: '0', uid: 'b1' });
  assert.deepEqual([flat(d.one.from), flat(d.one.alone.to)], ['4–7 RC', '3–6 RC']);
  const l = said(d.one.alone.follows);
  assert.deepEqual(l.slice(0, 2), [
    ['Concurrent', '4–7', '3–6'],
    ['Consecutive', '6–12', '5–11'],
  ]);
  /* Corrected by hand on December 27, 2026, for accepted decision A04: this result is told with each of its two possible scores. */
  assert.ok(
    l.some(
      ([n, a, b]) =>
        /earlier § 3802\(h\)\(1\) conviction/.test(n) &&
        a === '16–22 with OGS 13, or 20–26 with OGS 14' &&
        b === '12–18 with OGS 13, or 16–22 with OGS 14',
    ),
  );
  assert.ok(
    l.some(
      ([n, a, b]) =>
        /^Concurrent or consecutive, with an earlier § 3802\(h\)\(1\) conviction/.test(n) &&
        a === '18–27 with OGS 13, or 22–31 with OGS 14' &&
        b === '14–23 with OGS 13, or 18–27 with OGS 14',
    ),
  );
  assert.ok(
    l.some(([n, a, b]) => /Earlier DUIs left out/i.test(n) && a === '3–6' && b === 'not shown'),
    'the reading that ends is not named',
  );
  /* As many figures as the case itself says will move: the count, and what follows from it. */
  const t = change(s, 'b1', '0'),
    n = moved(all(M.caseView(s, 'offer')), all(M.caseView(t, 'offer')));
  assert.equal(l.length + 1, n.length, n.join('\n') + '\n\n' + l.map(x => x.join(' | ')).join('\n'));
  assert.deepEqual(moved(all(M.caseView(s, 'charged')), all(M.caseView(t, 'charged'))), []);
  /* Nothing is made by listing it. */
  assert.deepEqual([s.prs, s.offer[0].own ?? null], ['1', null]);
});
test('D10: the preview of a shared score gives the totals of both sides too', () => {
  const d = M.scoreChange(weapon(), { to: '0' }),
    [filed, offer] = d.sides;
  assert.deepEqual(said(filed.follows).slice(0, 2), [
    ['Concurrent', '66–78', '54–66'],
    ['Consecutive', '72–90', '58–76'],
  ]);
  assert.deepEqual(said(offer.follows).slice(0, 2), [
    ['Concurrent', '4–7', '3–6'],
    ['Consecutive', '6–12', '4–10'],
  ]);
});
test('D10: a worked-out score that leaves an open question on other counts says so before it is used', () => {
  const s = weapon({ prs: null }),
    d = M.scoreChange(s, { to: '1', duiTo: '0', counts: COUNTS, basis: 'worked' }),
    l = said(d.sides.find(x => x.side === 'offer').follows);
  assert.ok(
    l.some(([n, a, b]) => /earlier DUI left out here too/i.test(n) && a === 'not shown' && b === '1–4'),
    l.map(x => x.join(' | ')).join('\n'),
  );
});

/* ---- a sentence that a conviction bars [D11] ---- */
const side = (d, x) => d.sides.find(y => y.side === x),
  texts = x => x.rows.map(r => [flat(r.from), flat(r.to)]);
test('D11: with the assault on the list, no count of that side is offered restrictive conditions, before or after', () => {
  const d = M.scoreChange(weapon(), { to: '0' }),
    filed = side(d, 'charged'),
    offer = side(d, 'offer');
  assert.deepEqual(texts(filed), [
    ['66–78', '54–66'],
    ['4–7', '3–6'],
    ['2–5', '1–4'],
  ]);
  assert.doesNotMatch(JSON.stringify(filed.rows), /restrictive/);
  /* Who bars it, and what could lift it: the prosecutor's waiver, the victim's say, the court. */
  assert.match(flat(filed.rc.text), /charge 1/);
  assert.match(flat(filed.rc.text), /barred/);
  assert.match(flat(filed.rc.text), /prosecutor waives/);
  assert.match(flat(filed.rc.text), /victim/);
  assert.match(flat(filed.rc.text), /court accepts/);
  assert.match(filed.rc.cite, /9802.*9804/);
  assert.deepEqual(texts(offer), [
    ['4–7 RC', '3–6 RC'],
    ['2–5 RC', '1–4 RC'],
  ]);
  assert.match(flat(offer.rc.text), /is open only to an eligible person/);
  assert.match(flat(offer.rc.text), /DUI/);
});
test('D11: without the conviction that bars them the conditions come back, and a merged count still bars them', () => {
  const at = more => {
      const s = weapon();
      s.charges[0] = { ...s.charges[0], ...more };
      return side(M.scoreChange(s, { to: '0' }), 'charged');
    },
    gone = side(M.scoreChange({ ...weapon(), charges: weapon().charges.slice(1) }, { to: '0' }), 'charged');
  assert.deepEqual(texts(gone), [
    ['4–7 RC', '3–6 RC'],
    ['2–5 RC', '1–4 RC'],
  ]);
  for (const outcome of ['withdrawn', 'acquitted']) assert.equal(texts(at({ outcome }))[1][0], '4–7 RC', outcome);
  assert.equal(texts(at({ outcome: 'merged' }))[1][0], '4–7');
  /* Nobody knows yet how the count ended: nothing is offered as if it were gone. */
  const open = at({ outcome: 'unknown' });
  assert.match(flat(open.rc.text), /charge 1/);
});
test('D11: the row of ranges on the charge itself, in court view too, follows the side it stands on', () => {
  const s = weapon(),
    strip = (x, i) => M.caseView(s, x).views[i].strip;
  assert.doesNotMatch(JSON.stringify(strip('charged', 1).map(c => [c.text, c.say])), /RC|restrictive/);
  assert.match(strip('offer', 0)[1].text, /RC/);
  assert.match(strip('offer', 0)[1].say, /restrictive conditions/);
  /* The page of the charge reads it by itself, and takes from its side what a conviction there bars. */
  const page = (x, i) => {
    const t = { ...s, side: x };
    return M.onItsPage(M.charge(M.listOf(t)[i], t.prs, 1, M.aboutOf(t)), t);
  };
  for (const i of [1, 2]) {
    const v = page('charged', i);
    assert.equal(v.noRc, true);
    assert.doesNotMatch(JSON.stringify(v.strip.map(c => [c.text, c.say])), /RC|restrictive/);
    assert.match(flat(M.rcNote(v).text), /barred by a conviction on charge 1, unless the prosecutor waives/);
  }
  assert.match(flat(M.rcNote(page('charged', 0))?.text || ''), /^$|barred by a conviction here/);
  assert.equal(page('offer', 0).noRc, false);
  assert.match(page('offer', 0).strip[1].text, /RC/);
  s.charges[0].outcome = 'withdrawn';
  assert.equal(page('charged', 1).noRc, false);
  /* A count that bars them by itself. */
  const v = M.caseView(caseOf([charge(SEX)])).views[0];
  assert.equal(v.noRc, true);
  assert.equal(v.range.rc, true, 'the matrix prints them for this cell');
  assert.doesNotMatch(JSON.stringify(v.strip.map(c => [c.text, c.say])), /RC|restrictive/);
});
