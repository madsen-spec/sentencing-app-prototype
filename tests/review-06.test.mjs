/* Item 6 [D03, D08, B07]. A count keeps its number, says how it ended, and says which drive it came from. Whether two DUI counts bring one sentence turns on the drive and on the statutes, never on two lines that both say “second.”
   Changed December 27, 2026 for finding D14 and the accepted decision B04: these tests expected one sentence first wherever the drive was unknown or the pair unsettled. A shared drive alone does not decide merger, 42 Pa.C.S. § 9765, so a sentence on each now comes first there and one sentence stands beside it. No figure of either result changed. tests/review-36.test.mjs has the new cases.
   Worked out by hand from 75 Pa.C.S. §§ 3803 and 3804 and the printed matrix, 204 Pa. Code § 303a.14, at a prior record score of 1:
     § 3802(c) or (d)(1)(i), second offense: M-1, 5 years, at least 90 days, $1,500 to $10,000, OGS 9, 4 to 7 months
     the same as a third offense: F-3, 7 years, at least 1 year, $2,500 to $15,000, OGS 13, 16 to 22 months, consecutive by § 3804(c.2)
     § 3802(a)(1), second offense: ungraded, 6 months, at least 5 days, $300 to $2,500
     the same as a third offense: M-2, 2 years, at least 10 days, $500 to $5,000, consecutive by § 3804(c.2) */
import {
  test,
  assert,
  M,
  rules,
  charge,
  caseOf as plainCase,
  everywhere,
  nowhere,
  pages,
  flat,
  row,
  done,
} from './review/kit.mjs';
test.after(done);
const AGG = 98, // § 2702(a)(1), caused serious bodily injury, F-1
  THEFT = 430, // § 3921(a), over $2,000 to $25,000, F-3, 7 years
  RETAIL = 595, // § 3929(a)(1), over $1,000, F-3, 7 years
  C2 = 2034, // 75 Pa.C.S. § 3802(c), second offense
  D1 = 2053, // § 3802(d)(1)(i), second offense
  D1C = 2091, // § 3802(d)(1)(iii), a metabolite, second offense
  A1 = 1930, // § 3802(a)(1), second offense
  D2 = 2110, // § 3802(d)(2), second offense
  REFUSED = 1947, // § 3802(a)(1) with a refused test, second offense, M-1
  CRASH = 1775, // § 3735.1(a), aggravated assault by vehicle while DUI, F-2, 10 years
  LEFT = 1778; // § 3742(a), leaving the scene, serious bodily injury, F-3, 7 years
/* The two ordinary lines are held fixed: the one earlier DUI is an ordinary conviction whose record was seen, so § 3802(h)(1) plays no part (item 7). The scores are set by hand. */
const ORDINARY = {
    dui: 'some',
    list: [
      {
        id: 'd1',
        kind: 'dui',
        what: 'dui',
        state: 'pa',
        seen: 'yes',
        offense: '2019-03-02',
        convicted: '2019-09-10',
        sentenced: '2019-09-10',
      },
    ],
  },
  caseOf = (l, o = {}) => plainCase(l, { dates: { offense: '2026-08-12' }, history: ORDINARY, ...o });
const at = event => ({ event }),
  ended = outcome => ({ outcome }),
  view = (l, o) => M.caseView(caseOf(l, o)),
  words = r => flat([r.both || r.together, r.both || r.apart].join(' / ')),
  /* Every result a total prints, the ordinary one first. */
  all = (v, key) => {
    const r = row(v, key);
    return [words(r), ...(r.alts || []).map(words)];
  },
  years = v => all(v, 'maximum'),
  floors = v => all(v, 'minimum');

/* ---- which drive ---- */
test('§ 3802(c) with (d)(1)(i), drive unknown: one sentence and two stand side by side, and neither is the answer', () => {
  const v = view([charge(C2), charge(D1)]);
  assert.equal(years(v)[0], '5 years / 10 years', 'nothing merges on two lines that look alike');
  assert.ok(years(v).includes('5 years / 5 years'), years(v).join(' ; '));
  assert.ok(years(v).includes('5 years / 10 years'), years(v).join(' ; '));
  assert.ok(floors(v).includes('90 days / 90 days'), floors(v).join(' ; '));
  assert.ok(floors(v).includes('90 days / 180 days'), floors(v).join(' ; '));
  assert.ok(all(v, 'fine').includes('$1,500 to $10,000 / $1,500 to $10,000'));
  assert.ok(all(v, 'fine').includes('$3,000 to $20,000 / $3,000 to $20,000'));
  /* The first figure names what nobody has entered, right beside it. */
  assert.match(
    flat(row(v, 'maximum').gaps.join(' ')),
    /a separate sentence on each of charges 1 and 2, because nobody has entered whether they came from one drive/i,
  );
});
test('the same two counts from one drive: whether they merge is an open question, so both results stay', () => {
  const v = view([charge(C2, at('A')), charge(D1, at('A'))]);
  assert.ok(years(v).includes('5 years / 5 years'));
  assert.ok(years(v).includes('5 years / 10 years'));
  assert.ok(floors(v).includes('90 days / 180 days'));
  assert.match(flat(row(v, 'maximum').gaps.join(' ')), /merge/i);
  /* Two DUIs from one drive are not earlier offenses of each other. */
  assert.ok(!years(v).some(t => /12 years/.test(t)), years(v).join(' ; '));
});
test('the same two counts from separate drives: two sentences, and no result with only one', () => {
  const v = view([charge(C2, at('A')), charge(D1, at('B'))]);
  assert.equal(years(v)[0], '5 years / 10 years');
  assert.equal(floors(v)[0], '90 days / 180 days');
  assert.deepEqual(v.totals.counted, [1, 2]);
  assert.ok(!years(v).includes('5 years / 5 years'), years(v).join(' ; '));
  assert.ok(!v.views.some(x => x.twin), 'nothing pairs counts from separate drives');
});
test('separate drives sentenced on one day: if the first counts as an earlier offense, the other is a third offense', () => {
  const v = view([charge(C2, at('A')), charge(D1, at('B'))]);
  assert.ok(years(v).includes('12 years / 12 years'), years(v).join(' ; '));
  assert.ok(
    floors(v).some(t => /^1 year(?: and| plus)? 90 days \/ 1 year(?: and| plus)? 90 days$/.test(t)),
    floors(v).join(' ; '),
  );
  assert.ok(all(v, 'fine').includes('$4,000 to $25,000 / $4,000 to $25,000'), all(v, 'fine').join(' ; '));
  assert.ok(
    all(v, 'range').some(t => /^20 to 29 months/.test(t)),
    all(v, 'range').join(' ; '),
  );
  const s = v.totals.scenarios.find(x => /Vellon/.test(x.cite));
  assert.ok(s, 'no result rests on Vellon');
  assert.equal(s.status, 'open');
});
/* The earlier record and the drive can both be open. A sentence on each: 5 and 5. After a conviction under § 3802(h)(1) each is 7 years and runs after the other, § 3804(c.2): 14. One drive and a merger: 5. The first of two drives as an earlier offense for the second: 5 and 7. */
test('where two facts are open, no total reads as the highest one', async () => {
  const open = { ...caseOf([charge(C2), charge(D1)]), history: {} },
    v = M.caseView(open);
  assert.deepEqual(years(v), ['5 years / 10 years', '14 years / 14 years', '5 years / 5 years', '12 years / 12 years']);
  assert.deepEqual(
    years(M.caseView({ ...open, charges: caseOf([charge(C2, at('A')), charge(D1, at('B'))]).charges })).slice(0, 2),
    ['5 years / 10 years', '14 years / 14 years'],
  );
  const said = await everywhere(open);
  for (const k of ['short', 'full'])
    assert.match(said[k], /If more than one applies, a total can be higher than any shown here\./, k);
  assert.match(said.client, /If more than one is true for you, a total can be higher than any shown here\./);
  /* Corrected by hand on December 27, 2026, for finding P02: page one says it, and so does the table behind it that has every other result in full, because each is read alone. */
  assert.equal(said.short.match(/If more than one applies/g).length, 2);
  /* With the earlier record settled only the drive is open, and the sentence is gone. */
  nowhere(await everywhere(caseOf([charge(C2), charge(D1)], { prs: '0' })), /If more than one/, 'one open fact');
});
test('every surface keeps both totals while the drive is unknown', async () => {
  const said = await everywhere(caseOf([charge(C2), charge(D1)]));
  for (const k of ['totals', 'plea', 'short', 'full', 'client']) {
    assert.match(said[k], /\b5 years\b/, k);
    assert.match(said[k], /\b10 years\b/, k);
  }
  for (const k of ['totals', 'short', 'full']) assert.match(said[k], /\b180 days\b/, k);
  for (const k of ['short', 'full', 'client']) assert.match(said[k], /one drive|same drive/i, k);
});
test('two counts under § 3802(a)(1): one drive brings one sentence, separate drives bring two, and an unknown drive shows both', () => {
  const one = view([charge(A1, at('A')), charge(A1, at('A'))]),
    two = view([charge(A1, at('A')), charge(A1, at('B'))]),
    open = view([charge(A1), charge(A1)]);
  assert.deepEqual(years(one), ['6 months / 6 months']);
  assert.deepEqual(floors(one), ['5 days / 5 days']);
  assert.match(one.views[1].twin.cite, /Hill, 238 A\.3d 399/);
  assert.match(years(two)[0], /^6 months \/ (?:12 months|1 year)$/);
  assert.equal(floors(two)[0], '5 days / 10 days');
  assert.match(years(two).join(' ; '), /2 years and 6 months \/ 2 years and 6 months/);
  assert.ok(floors(two).includes('15 days / 15 days'), floors(two).join(' ; '));
  assert.ok(years(open).includes('6 months / 6 months'));
  assert.ok(years(open).some(t => /^6 months \/ (?:12 months|1 year)$/.test(t)));
});
test('§ 3802(a)(1) with (d)(2) from one drive: Pascoe and the older cases disagree, so both results stay', () => {
  const v = view([charge(A1, at('A')), charge(D2, at('A'))]);
  assert.ok(years(v).includes('5 years / 5 years'));
  assert.ok(years(v).includes('5 years / 5 years and 6 months'), years(v).join(' ; '));
  assert.ok(floors(v).includes('90 days / 95 days'), floors(v).join(' ; '));
  assert.match(v.views[0].twin.more + v.views[0].twin.brief, /Pascoe/);
});
test('one drug and its metabolite from one drive bring one sentence', () => {
  const v = view([charge(D1, at('A')), charge(D1C, at('A'))]);
  assert.deepEqual(years(v), ['5 years / 5 years']);
  assert.match(v.views[1].twin.cite, /Given|Westlake/);
});
test('three counts, two from one drive: the third brings its own sentence', () => {
  const v = view([charge(A1, at('A')), charge(A1, at('A')), charge(A1, at('B'))]);
  assert.deepEqual(v.totals.counted, [1, 3]);
  assert.equal(floors(v)[0], '5 days / 10 days');
});
test('one letter with lines for different offense numbers is a contradiction, and the case says so', () => {
  const v = view([charge(C2, at('A')), charge(2038, at('A'))]); // 2038: the same subsection as a third offense
  assert.match(
    flat(v.notes.map(n => n.text).join(' ')),
    /charges 1 and 2.*same drive.*(?:different|not the same) number/i,
  );
});
test('a DUI beside aggravated assault by vehicle while DUI is part of it only when both came from one drive', () => {
  const one = view([charge(CRASH, at('A')), charge(C2, at('A'))]),
    two = view([charge(CRASH, at('A')), charge(C2, at('B'))]),
    open = view([charge(CRASH), charge(C2)]);
  assert.deepEqual(years(one), ['10 years / 10 years']);
  assert.match(one.views[1].twin.cite, /Tanner/);
  assert.equal(years(two)[0], '10 years / 15 years');
  assert.ok(years(open).includes('10 years / 10 years'));
  assert.ok(years(open).includes('10 years / 15 years'));
});
test('two counts of leaving the scene: one crash brings one sentence, two crashes bring two', () => {
  assert.deepEqual(years(view([charge(LEFT, at('A')), charge(LEFT, at('A'))])), ['7 years / 7 years']);
  assert.deepEqual(years(view([charge(LEFT, at('A')), charge(LEFT, at('B'))])), ['7 years / 14 years']);
  assert.deepEqual(years(view([charge(LEFT), charge(LEFT)])), ['7 years / 14 years', '7 years / 7 years']);
});

/* ---- the license ---- */
const driving = v => flat(M.byArea(v.consequences, {}).find(a => a.id === 'driving').headline);
test('separate drives bring a suspension each; one drive brings one for sure and a second only as a possibility', () => {
  assert.match(driving(view([charge(C2, at('A')), charge(D1, at('B'))])), /18-month license suspension, for each of 2/);
  for (const l of [
    [charge(C2, at('A')), charge(D1, at('A'))],
    [charge(C2), charge(D1)],
  ]) {
    const v = view(l);
    assert.doesNotMatch(driving(v), /for each of 2/);
    assert.match(
      flat(v.consequences.map(m => m.rule.title + ' ' + m.rule.text).join(' ')),
      /second DUI conviction[^.]*suspension|suspension[^.]*second DUI conviction/i,
    );
  }
});

/* ---- how a count ended ---- */
const byCharge = (v, id) => v.consequences.filter(m => m.each.some(e => e.id === id)),
  STAY = new Set(['order', 'conduct', 'petition', 'property', 'killing', 'use', 'refusal', 'refusal-boat']),
  /* An insurance producer reports the charge and then its final disposition, whatever that is: 40 P.S. § 310.78(b)(3). */
  REPORT = 'insurance-report-charges',
  stays = m => STAY.has(m.rule.turnsOn) || m.rule.id === REPORT;
test('merged for sentence only: one sentence, and every consequence of the conviction stays', async () => {
  const s = caseOf([charge(C2), charge(D1, {}, ended('merged')), charge(THEFT)]),
    v = M.caseView(s),
    full = M.caseView(caseOf([charge(C2), charge(D1), charge(THEFT)]));
  assert.deepEqual(v.totals.counted, [1, 3]);
  assert.deepEqual(years(v), ['7 years / 12 years']);
  /* One thing goes, and it is about the sentence: a review of probation, 42 Pa.C.S. § 9774.1(i), needs an offense for which probation was imposed. Changed December 27, 2026, finding D15. */
  const review = m => m.rule.subject === 'probation-review';
  assert.deepEqual(
    byCharge(v, 2).map(m => m.rule.id),
    byCharge(full, 2)
      .filter(m => !review(m))
      .map(m => m.rule.id),
  );
  assert.ok(byCharge(full, 2).some(review));
  assert.ok(byCharge(v, 2).some(m => m.rule.id === 'lic-dui-18' && m.status === 'yes'));
  for (const kind of ['short', 'full', 'client']) {
    const t = (await pages(kind, s)).join(' ');
    assert.match(
      t,
      kind === 'client' ? /charge 2 is part of another charge/i : /charge 2[^.]*merged|merged[^.]*charge 2/i,
      kind,
    );
  }
});
test('withdrawn: no conviction rule is left, and the refused test still brings its own suspension', async () => {
  const s = caseOf([charge(REFUSED, {}, ended('withdrawn')), charge(THEFT)]),
    v = M.caseView(s),
    ids = byCharge(v, 1).map(m => m.rule.id);
  assert.deepEqual(v.totals.counted, [2]);
  assert.ok(ids.includes('lic-dui-refusal'), ids.join());
  assert.ok(ids.includes('cdl-refusal'), ids.join());
  assert.ok(!ids.includes('lic-dui-18'));
  for (const m of byCharge(v, 1)) assert.ok(stays(m), m.rule.id + ' needs a conviction');
  const said = await everywhere(s);
  nowhere(
    { rules: said.rules, short: said.short, full: said.full, client: said.client },
    /18-month license suspension(?! for ref)/i,
    'a withdrawn DUI brings no conviction suspension',
  );
  for (const k of ['short', 'full', 'client']) assert.match(said[k], /refus/i, k);
  for (const k of ['short', 'full', 'client'])
    assert.match(said[k], /charge 1[^.]*withdrawn|withdrawn[^.]*charge 1/i, k);
});
test('withdrawn: a protection order and what the person can still be sued for stay on the list', () => {
  const before = byCharge(view([charge(85, { dv: true }), charge(THEFT)]), 1).filter(stays),
    v = view([charge(85, { dv: true }, ended('withdrawn')), charge(THEFT)]);
  assert.ok(before.some(m => m.rule.turnsOn === 'order'));
  assert.deepEqual(
    byCharge(v, 1)
      .map(m => m.rule.id)
      .sort(),
    before.map(m => m.rule.id).sort(),
  );
  /* The open charge is gone, and with it what rested on the charge alone. An insurance producer still has to report how it ended: 40 P.S. § 310.78. */
  assert.deepEqual(
    v.consequences.filter(m => m.rule.turnsOn === 'case' && m.each.some(e => e.id === 1)).map(m => m.rule.id),
    ['insurance-report-charges'],
  );
});
test('acquitted: nothing that needs a conviction is left for that count, on any line of the list', () => {
  for (const id of [REFUSED, 85, 98, 1554, 292, 2034, 1102]) {
    const v = view([charge(id, {}, ended('acquitted')), charge(THEFT)]);
    assert.deepEqual(v.totals.counted, [2], String(id));
    for (const m of byCharge(v, 1))
      assert.ok(
        m.rule.id === REPORT || (STAY.has(m.rule.turnsOn) && m.status !== 'yes'),
        id + ' ' + m.rule.id + ' after an acquittal',
      );
    /* What one count does to another needs a conviction too. */
    assert.deepEqual(
      byCharge(v, 2).map(m => [m.rule.id, m.status]),
      byCharge(view([charge(THEFT)]), 1).map(m => [m.rule.id, m.status]),
      String(id),
    );
  }
});
/* Corrected on December 27, 2026: a rule that needs no conviction (ARD, immigration custody at an arrest, discipline for conduct) no longer waits for one, see review-53.test.mjs. Every other rule still does. */
test('outcome not known: the totals show the case with the count and without it, and its rules wait for a conviction', async () => {
  const s = caseOf([charge(C2, {}, ended('unknown')), charge(THEFT)]),
    v = M.caseView(s);
  assert.deepEqual(years(v), ['7 years / 12 years', '7 years / 7 years']);
  const l = byCharge(v, 1).filter(m => !m.rule.turnsOn);
  assert.ok(l.length > 5);
  for (const m of l) {
    const e = m.each.find(x => x.id === 1);
    assert.notEqual(e.status, 'yes', m.rule.id);
    if (m.each.length === 1 && e.status === 'depends')
      assert[m.rule.unconvicted ? 'doesNotMatch' : 'match'](M.needsOf(m), /conviction on charge 1/, m.rule.id);
  }
  for (const kind of ['short', 'full', 'client'])
    assert.match((await pages(kind, s)).join(' '), /charge 1[^.]*(?:not known|unknown)/i, kind);
});
test('a graver count whose outcome is not known leaves the other record open, never settled', () => {
  const v = view([charge(AGG, {}, ended('unknown')), charge(986)]), // § 5506, M-3: seals by itself unless a graver conviction stands beside it
    ids = byCharge(v, 2).filter(m => /^rc-/.test(m.rule.id));
  assert.ok(
    ids.some(m => m.rule.id === 'rc-automatic'),
    ids.map(m => m.rule.id).join(),
  );
  assert.ok(!ids.some(m => m.rule.id === 'rc-other-never-automatic' && m.status === 'yes'));
  assert.ok(ids.some(m => m.rule.id === 'rc-other-never-automatic' && m.status === 'depends'));
});
test('a case saved with an unchecked box did not say how the count ended, so it opens as not known', () => {
  const v = view([charge(C2, {}, { counted: false }), charge(THEFT)]);
  assert.equal(v.views[0].outcome, 'unknown');
  assert.deepEqual(years(v), ['7 years / 12 years', '7 years / 7 years']);
});
test('a sentence of its own, once entered, is counted whatever the lines have in common', () => {
  const v = view([charge(C2, {}, ended('own')), charge(D1, {}, ended('own'))]);
  assert.equal(years(v)[0], '5 years / 10 years');
  assert.deepEqual(v.totals.counted, [1, 2]);
});
test('no result ever mixes the floor of one arrangement with the ceiling of another', () => {
  for (const l of [
    [charge(C2), charge(D1)],
    [charge(C2, at('A')), charge(D1, at('B'))],
    [charge(A1), charge(D2)],
    [charge(CRASH), charge(C2)],
    [charge(C2, {}, ended('unknown')), charge(THEFT)],
  ]) {
    const v = view(l);
    for (const s of v.totals.scenarios) {
      const months = t => {
        const n = re => +((re.exec(t) || [0, 0])[1] || 0);
        return 12 * n(/(\d+) years?/) + n(/(\d+) months?/) + n(/(\d+) days?/) / 30;
      };
      if (!s.minimum || !s.maximum || /None/.test(s.minimum.both || s.minimum.together)) continue;
      const lo = months(flat(s.minimum.both || s.minimum.apart)),
        hi = months(flat(s.maximum.both || s.maximum.apart));
      assert.ok(lo <= hi, s.id + ': ' + lo + ' over ' + hi);
    }
  }
});

/* ---- the number of a count ---- */
const three = [
  { ...charge(AGG), n: 1 },
  { ...charge(C2), n: 2 },
  { ...charge(RETAIL), n: 3 },
];
test('an offer without count 1 keeps the numbers 2 and 3, and the charges as filed stay as they are', async () => {
  const s = caseOf(three, {
      offer: [
        { ...charge(C2), n: 2, uid: 'o2' },
        { ...charge(RETAIL), n: 3, uid: 'o3' },
      ],
      side: 'offer',
    }),
    v = M.caseView(s);
  assert.deepEqual(
    v.views.map(x => x.id),
    [2, 3],
  );
  assert.deepEqual(v.totals.counted, [2, 3]);
  assert.deepEqual(
    M.caseView(s, 'charged').views.map(x => x.id),
    [1, 2, 3],
  );
  const ids = new Set(v.consequences.flatMap(m => m.each.map(e => e.id)));
  assert.deepEqual([...ids].sort(), [2, 3]);
  for (const kind of ['short', 'full', 'client']) {
    const t = (await pages(kind, s)).join(' ');
    assert.match(t, /\b2\. DUI: Highest rate/, kind);
    assert.match(t, /\b3\. Retail theft/, kind);
    assert.doesNotMatch(t, /\b1\. (?:DUI|Retail theft)/, kind);
    /* The notice that the arrest started belongs to a charge that only the filed list has, and it says so. */
    if (kind !== 'client') assert.match(t, /Because of charge 1 as filed\./, kind);
  }
  /* The score sheet and the plea page name the same numbers. */
  assert.deepEqual(
    M.scoreChange(s, { to: '2' }).rows.map(r => `${r.side} ${r.id}`),
    ['charged 1', 'charged 2', 'charged 3', 'offer 2', 'offer 3'],
  );
});
test('the numbers survive a save, a new count gets the next free one, and only an unshared list is numbered again', async () => {
  const { server } = await import('./review/kit.mjs'),
    { number, idsOf } = await server.ssrLoadModule('/src/app/counts.js');
  const uid = (c, u) => ({ ...c, uid: u }),
    filed = three.map((c, i) => uid(c, 'c' + i)),
    s = { charges: structuredClone(filed), offer: null };
  /* Without an offer the list is numbered from 1, also after a charge is taken off. */
  /* The store changes a copy of the case each time (store.js), so the list before keeps its numbers. */
  const less = structuredClone({ ...s, charges: s.charges.slice(1) });
  number(less, s);
  assert.deepEqual(idsOf(less.charges), [1, 2]);
  /* With an offer nothing is numbered again. */
  const offer = { ...s, offer: s.charges.map((c, i) => uid(c, 'o' + i)) };
  number(offer, s);
  const cut = { ...offer, offer: offer.offer.slice(1) };
  number(cut, offer);
  assert.deepEqual(idsOf(cut.offer), [2, 3]);
  assert.deepEqual(idsOf(cut.charges), [1, 2, 3]);
  const more = { ...cut, offer: [...cut.offer, uid(charge(THEFT), 'x')] };
  number(more, cut);
  assert.deepEqual(idsOf(more.offer), [2, 3, 4]);
  /* A case saved before counts had numbers: the same offense keeps its place, and another one gets a new number. */
  const old = { charges: filed.map(({ n, ...c }) => c), offer: [uid(charge(C2), 'p'), uid(charge(THEFT), 'q')] };
  number(old, old);
  assert.deepEqual(idsOf(old.charges), [1, 2, 3]);
  assert.deepEqual(idsOf(old.offer), [2, 4]);
});
test('the rules know every mark that outlives a conviction', () => {
  for (const r of rules.filter(r => r.turnsOn)) assert.ok(STAY.has(r.turnsOn) || r.turnsOn === 'case', r.id);
});
