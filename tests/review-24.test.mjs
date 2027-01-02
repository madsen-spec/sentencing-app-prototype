/* Item 24 [C09]. Numbers read one way everywhere. 53 to 71 months is 4 years 5 months to 5 years 11 months, never 4.4 to 5.9 years. Ninety days stay ninety days.
   Every expected value was worked out by hand.
   The sample: 48 + 4 + 1 = 53 and 60 + 7 + 4 = 71 months. 53 = 4 × 12 + 5. 71 = 5 × 12 + 11.
   Half of a 5-year maximum is 30 months, 2 years 6 months. Half of 7 years is 42 months, 3 years 6 months. Half of 15 years is 90 months, 7 years 6 months. Half of 90 days is 45 days.
   42 Pa.C.S. § 9754(a): probation may not run longer than the maximum term of confinement, so on a 90-day offense it ends at 90 days, and on a 30-day offense at 30 days. */
import {
  test,
  assert,
  server,
  M,
  R,
  Engine,
  list,
  charge,
  caseOf,
  everywhere,
  nowhere,
  pages,
  row,
  flat,
  strings,
  done,
} from './review/kit.mjs';
import { jsPDF } from 'jspdf';
test.after(done);
const AGG = 98, // 18 Pa.C.S. § 2702(a)(1), caused serious bodily injury, F-1, OGS 18
  DUI = 2034, // 75 Pa.C.S. § 3802(c), second offense, M-1, OGS 9: at least 90 days
  RETAIL = 595, // 18 Pa.C.S. § 3929(a)(1), over $1,000, F-3, OGS 7
  THEFT = 430, // 18 Pa.C.S. § 3921(a), over $2,000 to $25,000, F-3, OGS 8
  LOCK = 1783, // 75 Pa.C.S. § 3808(a)(1), no interlock, OGS 2: at most 90 days
  LEAF = 1716; // 35 P.S. § 780-113(a)(31)(i), a small amount of marijuana, OGS 2: at most 30 days
const sample = (o = {}) => caseOf([charge(AGG), charge(DUI), charge(RETAIL)], o),
  both = r => [r.both || r.together, r.both || r.apart].map(flat),
  view = (id, prs, facts) => M.charge(charge(id, facts, { own: String(prs) }), null);
/* A decimal number of years, months or days, alone or in a range. */
const DECIMAL =
  /(?<![§\w.,]\s?)\d+\.\d+ (?:to (?:less than )?[\d.]+ )?(?:years?|months?|days?)\b|\bto (?:less than )?\d+\.\d+ (?:years?|months?|days?)\b/;

test('53 to 71 months reads 4 years 5 months to 5 years 11 months in the totals, the comparison and all three reports', async () => {
  const state = sample({ offer: [charge(AGG, {}, { uid: 'o1' }), charge(DUI, {}, { uid: 'o2' })] }),
    v = M.caseView(state);
  assert.deepEqual(both(row(v, 'range')), [
    '48 to 60 months (4 to 5 years)',
    '53 to 71 months (4 years 5 months to 5 years 11 months)',
  ]);
  /* The offer leaves the theft out: 48 + 4 = 52 = 4 × 12 + 4, and 60 + 7 = 67 = 5 × 12 + 7. */
  const f = M.compareView(state).figures.find(x => x.key === 'range');
  assert.equal(flat(f.a.consecutive), '53 to 71 months (4 years 5 months to 5 years 11 months)');
  assert.equal(flat(f.b.consecutive), '52 to 67 months (4 years 4 months to 5 years 7 months)');
  const said = await everywhere(state);
  for (const w of ['totals', 'short', 'full', 'client'])
    assert.match(said[w], /53 to 71 months \(4 years 5 months to 5 years 11 months\)/, w);
  nowhere(said, /4\.4|5\.9 years|4\.3 to|5\.6 years/, 'a decimal year');
  nowhere(said, DECIMAL, 'a decimal term');
});
test('whole years stay as they were: 48 to 60 months (4 to 5 years)', async () => {
  const v = view(AGG, 1);
  assert.equal(v.range.words, '48 to 60 months (4 to 5 years)');
  assert.equal(v.range.sub, '4 to 5 years');
  assert.equal(view(AGG, 4).range.words, '84 to 120 months (7 to 10 years)');
  /* One end in whole years and one not: the two are written out alike. OGS 16 at 1: 30 to 42. OGS 17 at 0 the same. OGS 21 at 0: 54 to 66. */
  assert.equal(
    M.charge({ uid: 't', spec: { ogs: '15' }, facts: M.blankFactsOf(), own: '3' }, null).range.sub,
    '3 to 4 years',
  );
  assert.equal(
    M.charge({ uid: 't', spec: { ogs: '16' }, facts: M.blankFactsOf(), own: '1' }, null).range.sub,
    '2 years 6 months to 3 years 6 months',
  );
});
test('a term is spelled out exactly, and a range too', async () => {
  const S = await server.ssrLoadModule('/src/engine/spans.mjs');
  for (const [n, words] of [
    [1, '1 month'],
    [9, '9 months'],
    [12, '1 year'],
    [13, '1 year 1 month'],
    [18, '1 year 6 months'],
    [24, '2 years'],
    [25, '2 years 1 month'],
    [30, '2 years 6 months'],
    [42, '3 years 6 months'],
    [53, '4 years 5 months'],
    [71, '5 years 11 months'],
    [90, '7 years 6 months'],
    [210, '17 years 6 months'],
    [240, '20 years'],
  ])
    assert.equal(S.spell(n), words, String(n));
  for (const [lo, hi, less, words] of [
    [48, 60, false, '4 to 5 years'],
    [53, 71, false, '4 years 5 months to 5 years 11 months'],
    [48, 66, false, '4 years to 5 years 6 months'],
    [54, 60, false, '4 years 6 months to 5 years'],
    [20, 26, false, '1 year 8 months to 2 years 2 months'],
    [24, 30, true, '2 years to less than 2 years 6 months'],
    [12, 24, false, '1 to 2 years'],
    [9, 24, false, '9 months to 2 years'],
    [24, 36, true, '2 to less than 3 years'],
    [0, 24, false, 'up to 2 years'],
    [0, 30, false, 'up to 2 years 6 months'],
    [30, 30, false, '2 years 6 months'],
  ])
    assert.equal(S.span(lo, hi, less), words, lo + ' to ' + hi);
  /* The words are worked out from the months that stand before them, never from the rounded years. */
  for (const [was, now] of [
    ['53 to 71 months (4.4 to 5.9 years)', '53 to 71 months (4 years 5 months to 5 years 11 months)'],
    ['48 to 60 months (4 to 5 years)', '48 to 60 months (4 to 5 years)'],
    [
      '24 to less than 30 months (2 to less than 2.5 years)',
      '24 to less than 30 months (2 years to less than 2 years 6 months)',
    ],
    ['42 months (3.5 years), the legal limit', '42 months (3 years 6 months), the legal limit'],
    ['210 months (17.5 years) or more', '210 months (17 years 6 months) or more'],
    ['30 to 30 months (2.5 to 2.5 years)', '30 months (2 years 6 months)'],
    ['0 to 30 months (0 to 2.5 years)', '0 to 30 months (up to 2 years 6 months)'],
    ['24 months (2 years) of probation', '24 months (2 years) of probation'],
    [
      'the maximum is 9 years and that limit is 54 months (4.5 years).',
      'the maximum is 9 years and that limit is 54 months (4 years 6 months).',
    ],
    ['90 days', '90 days'],
    ['3 to 6 months (RC)', '3 to 6 months (RC)'],
  ])
    assert.equal(S.exact(was), now);
});
test('the legal limit in the notes, the aggravated and the mitigated range is exact too', () => {
  /* § 3125(a)(1) and other lines with a 7-year maximum: half is 42 months. A line with a 5-year maximum: half is 30 months. */
  const seven = list.find(e => {
      const v = view(e.id, 4);
      return v.maxFull === '7 years' && v.range && v.range.words.includes('42 months');
    }),
    five = list.find(e => {
      const v = view(e.id, 4);
      return v.maxFull === '5 years' && v.range && v.range.words.includes('30 months');
    });
  const say = v =>
    flat(
      [
        v.range.words,
        v.range.sub,
        v.agg,
        v.mit,
        v.range.why && v.range.why.text,
        ...M.notesFor(v).map(n => n.text),
      ].join(' | '),
    );
  assert.match(say(view(seven.id, 4)), /42 months \(3 years 6 months\)/);
  assert.match(say(view(five.id, 4)), /30 months \(2 years 6 months\)/);
  assert.doesNotMatch(say(view(seven.id, 4)), DECIMAL);
  assert.doesNotMatch(say(view(five.id, 4)), DECIMAL);
});
/* “4 years 5 months” read back into months. */
const back = t => {
  const m = /^(?:(\d+) years?)?(?: ?(\d+) months?)?$/.exec(t.trim());
  assert.ok(m && (m[1] || m[2]), 'cannot be read back: ' + t);
  return (+m[1] || 0) * 12 + (+m[2] || 0);
};
test('on every active line no figure has a decimal term, and each term in brackets is the months before it', () => {
  let ranges = 0,
    single = 0;
  for (const e of list)
    for (const prs of [1, 4]) {
      const v = view(e.id, prs),
        said = flat(
          strings([
            v.max,
            v.maxFull,
            v.fine,
            v.min,
            v.range,
            v.agg,
            v.mit,
            v.strip,
            v.solo && v.solo.rows,
            v.info.range,
            v.info.short,
          ]).join(' | '),
        ),
        hit = DECIMAL.exec(said);
      assert.ok(!hit, `${e.id} at ${prs}: …${hit && said.slice(Math.max(0, hit.index - 40), hit.index + 60)}…`);
      for (const m of said.matchAll(/(\d+) to (less than )?(\d+) months \(([^()]*years?[^()]*)\)/g)) {
        ranges++;
        const [a, b] = m[4].replace('less than ', '').split(' to ');
        assert.equal(back(/^\d+$/.test(a) ? a + ' years' : a), +m[1], m[0]);
        assert.equal(back(b), +m[3], m[0]);
        assert.equal(/less than/.test(m[4]), !!m[2], m[0]);
      }
      for (const m of said.matchAll(/(?<!to (?:less than )?)\b(\d+) months \(([^()]*years?[^()]*)\)/g)) {
        single++;
        assert.equal(back(m[2]), +m[1], m[0]);
      }
    }
  assert.ok(ranges > 3000 && single > 300, `only ${ranges} ranges and ${single} single terms were read`);
});
test('the sheet for a matrix cell writes its years out', () => {
  let n = 0;
  for (const ogs of ['14', '15', '16', '17', '21', '24', 'H1'])
    for (const p of [0, 1, 2, 3, 4]) {
      const say = flat(M.cellWords(Engine.matrixRow(ogs)[p].text));
      assert.doesNotMatch(say, DECIMAL, ogs + '/' + p);
      n++;
    }
  assert.equal(n, 35);
  assert.equal(flat(M.cellWords('20-26')), '20 to 26 months (1 year 8 months to 2 years 2 months)');
  assert.equal(flat(M.cellWords('48-60')), '48 to 60 months (4 to 5 years)');
  assert.equal(flat(M.cellWords('42-SL')), '42 months (3 years 6 months) up to the statutory limit (SL)');
  assert.equal(flat(M.cellWords('24-<30')), '24 months up to, but less than, 30 months');
  assert.equal(flat(M.cellWords('24 P (175-200)')), '24 months of probation');
});

test('90 days stay 90 days: the minimum on a second highest-rate DUI', async () => {
  const state = caseOf([charge(DUI)]),
    v = M.caseView(state),
    x = v.views[0];
  assert.match(x.min.text, /^90 days\b/);
  assert.match(x.mit, /^90 days to under 4 months$/);
  assert.match(both(row(v, 'minimum'))[0], /^90 days\b/);
  const said = await everywhere(state);
  for (const w of ['totals', 'plea', 'short', 'full', 'client']) assert.match(said[w], /90 days/, w);
  nowhere(said, /\b(?:at least|minimum:?|mandatory minimum:?) (?:3|three) months\b/i, 'ninety days turned into months');
  /* Two from separate drives, one after the other: 90 + 90 = 180 days. */
  const two = M.caseView(caseOf([charge(DUI, { event: 'A' }), charge(DUI, { event: 'B' })]));
  assert.equal(both(row(two, 'minimum'))[1], '180 days');
});
test('the row of scores says days and hours in full, to the eye and to a screen reader', () => {
  const short = /\d ?(?:d|mo|h|y)\b/;
  let days = 0;
  for (const e of list) {
    const v = view(e.id, 0);
    if (!v.strip) continue;
    for (const c of v.strip) {
      assert.doesNotMatch(c.text, short, `${e.id}: “${c.text}”`);
      assert.ok(c.say, e.id + ' has no words for a screen reader');
      assert.doesNotMatch(c.say, short, `${e.id}: “${c.say}”`);
      assert.doesNotMatch(c.say, /\bRC\b|\bRS\b|\d P\b|\+/, `${e.id}: “${c.say}”`);
      if (/\b90 days\b/.test(c.say)) days++;
    }
  }
  assert.ok(days > 50, 'only ' + days + ' cells say 90 days');
  /* 75 Pa.C.S. § 3802(c), first offense: at least 72 hours; a second one: at least 90 days. */
  assert.equal(view(DUI, 1).strip[1].say, '4 to 7 months, or probation with restrictive conditions');
  assert.equal(view(AGG, 1).strip[1].say, '48 to 60 months');
  const open = list.find(e => view(e.id, 0).strip?.[0].text === '72 hours+');
  assert.equal(view(open.id, 0).strip[0].say, 'at least 72 hours');
});
test('a 90-day maximum is 90 days on the bar and in the range, and its half is 45 days', async () => {
  const at = p => view(LOCK, p);
  assert.equal(at(4).maxFull, '90 days');
  assert.deepEqual(at(4).bar.say, { max: '90 days', half: '45 days' });
  assert.deepEqual(view(LEAF, 4).bar.say, { max: '30 days', half: '15 days' });
  assert.deepEqual(view(AGG, 4).bar.say, { max: '20 years', half: '10 years' });
  assert.deepEqual(view(RETAIL, 4).bar.say, { max: '7 years', half: '42 months' });
  /* The matrix prints 18 P / 1-2 RC at 4, 12 P / 1 RC at 3 and RS - 6 P at 2. */
  assert.equal(at(4).range.words, '90 days of probation, with 1–2 months of restrictive conditions');
  assert.equal(at(4).range.big + ' ' + at(4).range.unit, '90 days of probation');
  assert.equal(at(2).range.words, 'Restorative sanctions up to 90 days of probation');
  assert.equal(at(0).agg, 'Up to 90 days of general probation, this charge’s maximum');
  assert.equal(view(LEAF, 4).range.words, '30 days of probation, with 30 days of restrictive conditions');
  assert.equal(view(LEAF, 3).range.words, '30 days of probation, with 30 days of restrictive conditions');
  assert.equal(view(LEAF, 1).agg, 'Up to 30 days of general probation, this charge’s maximum');
  for (const id of [LOCK, LEAF])
    for (const prs of ['0', '2', '4']) {
      const said = await everywhere(caseOf([charge(id)], { prs })),
        n = id === LOCK ? '90 days' : '30 days';
      for (const w of ['detail', 'totals', 'plea', 'short', 'full', 'client'])
        assert.ok(said[w].includes(n), `${id} at ${prs}: ${w}`);
      nowhere(
        said,
        id === LOCK
          ? /\b3 months (?:of (?:general )?probation|maximum)|\b1\.5 months/
          : /\b1 month (?:of (?:general )?probation|maximum)/,
        `${id} at ${prs}: days turned into months`,
      );
    }
});
test('the deadly weapon choices show days as days and are read out in words', () => {
  /* OGS 2, 4 and 5 at a prior record score of 4 print 18 P / 1-2 RC, 1 - 4 (RC) and 2 - 5 (RC). Half of 90 days is 45 days. */
  const v = view(LOCK, 4),
    eye = M.weaponRanges(v),
    ear = M.weaponRanges(v, M.aloud);
  assert.deepEqual(Object.values(eye).map(flat), ['90 days P / 1–2 RC', '1 month to 45 days RC', '45 days RC']);
  assert.deepEqual(Object.values(ear).map(flat), [
    '90 days of probation, with 1 to 2 months of restrictive conditions',
    '1 month to 45 days, or probation with restrictive conditions',
    '45 days, or probation with restrictive conditions',
  ]);
  const tried = (id, prs, dw) => M.charge(charge(id, { dw }, { own: String(prs) }), null, 1),
    big = x => flat(`${x.range.big} ${x.range.unit}`).trim();
  assert.equal(big(tried(LOCK, 4, 'possessed')), '1 month to 45 days');
  assert.equal(big(tried(LOCK, 4, 'used')), '45 days');
  /* Half of 30 days is 15 days. */
  assert.equal(big(tried(LEAF, 4, 'possessed')), '15 days');
  /* OGS 4 at 0 prints 6 P. Below it the matrix would allow less than six months, but this charge ends at 90 or at 30 days. */
  assert.equal(tried(LOCK, 0, 'possessed').mit, 'Restorative sanctions or less than 90 days of general probation');
  assert.equal(tried(LEAF, 0, 'possessed').mit, 'Restorative sanctions or less than 30 days of general probation');
  /* A second-degree misdemeanor with OGS 4 and two years has room for the six months, and keeps them. */
  const roomy = list.find(e => e.cls === 'M-2' && e.ogs === '4' && view(e.id, 0).maxFull === '2 years');
  assert.equal(view(roomy.id, 0).mit, 'Restorative sanctions or less than 6 months of general probation');
});
test('no figure of any charge counts in parts of a month', () => {
  let read = 0,
    shown = 0;
  for (const e of list)
    for (const dw of ['none', 'possessed', 'used'])
      for (const prs of ['0', '1', '2', '3', '4']) {
        const who = `${e.id} at ${prs}, weapon ${dw}`,
          info = Engine.analyze(Engine.makeRow({ offense: e.id, prs, facts: M.blankFactsOf({ dw }), uid: 't' }, 1)),
          r = info.range;
        if (!r) continue;
        read++;
        for (const t of [r.sum.lo, r.sum.hi]) if (t) assert.equal((t.m || 0) % 1, 0, who + ': ' + JSON.stringify(t));
        assert.doesNotMatch([r.big, r.plain, r.aggravated, r.mitigated].join(' | '), /\d\.\d/, who);
        /* The offenses with a maximum in days, all the way to the screen. */
        if (!info.limit.term || !info.limit.term.d) continue;
        shown++;
        const x = M.charge(charge(e.id, { dw }, { own: prs }), null, 1);
        assert.doesNotMatch(
          flat([x.range.big, x.range.unit, x.range.words, x.range.sub, x.agg, x.mit].join(' | ')),
          /\d\.\d|1 month and 15 days/,
          who,
        );
      }
  assert.ok(read > 30000, 'only ' + read + ' ranges were read');
  assert.equal(shown, 75, 'five lines, three weapon answers and five scores');
});
test('a total keeps the 90 days of one charge beside the months of another', () => {
  /* At 3: 12 months on OGS 2, held to 90 days. At 1: OGS 6 prints 24 P. */
  const v = M.caseView(caseOf([charge(LOCK, {}, { own: '4' }), charge(LOCK, {}, { own: '4' })]));
  assert.deepEqual(both(row(v, 'probation')), ['90 days', '180 days']);
  const six = list.find(e => {
      const x = view(e.id, 0);
      return x.range && x.range.words === '18 months of probation' && x.maxFull === '2 years';
    }),
    w = M.caseView(caseOf([charge(LOCK, {}, { own: '4' }), charge(six.id, {}, { own: '0' })]));
  assert.deepEqual(both(row(w, 'probation')), ['18 months', '18 months plus 90 days']);
  const alone = M.caseView(caseOf([charge(LOCK, {}, { own: '2' })]));
  assert.deepEqual(both(row(alone, 'probation')), ['0 to 90 days', '0 to 90 days']);
});

/* ---- on paper ---- */
const drawn = [];
jsPDF.API.events.push([
  'initialized',
  function () {
    const doc = this,
      real = doc.text,
      own = (doc.drawn = []);
    drawn.push(own);
    doc.text = function (s, x, y, o) {
      for (const line of [].concat(s)) {
        const w = doc.getTextWidth(line),
          left = o?.align === 'right' ? x - w : o?.align === 'center' ? x - w / 2 : x;
        own.push({ page: doc.getCurrentPageInfo().pageNumber, s: flat(line), x: left, w, y, h: doc.getFontSize() });
      }
      return real.apply(doc, arguments);
    };
  },
]);
const print = async (kind, state) => {
  const doc = await R.buildReport(kind, state, M.caseView(state));
  return { n: doc.getNumberOfPages(), drawn: doc.drawn };
};
const tested = side =>
  sample({
    label: 'DEMO ONLY',
    side,
    offer: [charge(DUI, {}, { uid: 'o1' }), charge(THEFT, {}, { uid: 'o2' }), charge(AGG, {}, { uid: 'o3' })],
    profile: {
      noncitizen: true,
      gun: true,
      cdl: true,
      family: true,
      licensed: true,
      boards: ['nursing', 'job:transport'],
    },
  });
test('every page of a report says which side it is about', async () => {
  for (const kind of ['short', 'full', 'client'])
    for (const [side, name, other] of [
      ['charged', 'As charged', 'The offer'],
      ['offer', 'The offer', 'As charged'],
    ]) {
      const { n, drawn } = await print(kind, tested(side));
      assert.ok(n > 1, kind + ' is one page, so this shows nothing');
      /* The first line of every page ends with the side and the version. */
      for (let p = 1; p <= n; p++) {
        const band = drawn.filter(t => t.page === p && t.y === 30).map(t => t.s);
        assert.match(
          band[1],
          side === 'offer' ? /^Offer \| version [0-9a-f]{8}$/ : /^As charged \| version [0-9a-f]{8}$/,
          `${kind}, ${side}, page ${p}: “${band.join(' … ')}”`,
        );
      }
      for (let p = 2; p <= n; p++) {
        const head = drawn.filter(t => t.page === p && t.y === 47).map(t => t.s);
        assert.ok(head[0].split(' | ').includes(name), `${kind}, ${side}, page ${p}: “${head.join(' … ')}”`);
        assert.ok(!head[0].includes(other), `${kind}, ${side}, page ${p}: “${head.join(' … ')}”`);
      }
      assert.ok(
        drawn.some(t => t.page === 1 && t.s.startsWith(name + ': charge')),
        kind + ', page 1',
      );
    }
  /* With one side there is no offer to tell apart, and each page still says that it is about the charges as filed. */
  const { n, drawn } = await print('full', sample());
  assert.ok(!drawn.some(t => /The offer/.test(t.s)));
  assert.equal(new Set(drawn.filter(t => t.y === 30 && /^As charged \|/.test(t.s)).map(t => t.page)).size, n);
});
test('the line at the top of a page keeps the case, the side and the section whole, however long the name is', async () => {
  const state = {
    ...tested('charged'),
    label: 'DEMO ONLY with a long made-up name for a case that has several parts and dates',
  };
  for (const kind of ['short', 'full', 'client']) {
    const { n, drawn } = await print(kind, state);
    for (let p = 2; p <= n; p++) {
      const l = drawn.filter(t => t.page === p && t.y === 47);
      assert.ok(l[0].s.startsWith(state.label + ' | As charged'), l[0].s);
      for (const t of l) assert.ok(t.x > 53 && t.x + t.w < 560, 'outside the margin: ' + t.s);
      if (l[1]) assert.ok(l[0].x + l[0].w < l[1].x - 6, `page ${p}: “${l[0].s}” runs into “${l[1].s}”`);
    }
  }
});
test('a table that runs onto the next page names its columns again there', async () => {
  /* Sixteen charges against one: the table of what changes is longer than a page. */
  const ids = [98, 430, 595, 2034, 85, 202, 262, 962, 1318, 1378, 1730, 2302, 1504, 114, 1761, 1944],
    state = caseOf(
      ids.map(i => charge(i)),
      { offer: [charge(85, {}, { uid: 'o1' })], profile: tested('charged').profile },
    );
  let turned = 0;
  for (const kind of ['short', 'full']) {
    const { n, drawn } = await print(kind, state),
      start = drawn.findIndex(t => t.s === 'What the offer changes' && t.h === 14),
      stop = drawn.findIndex((t, i) => i > start && t.h === 14),
      part = drawn.slice(start, stop < 0 ? undefined : stop),
      X3 = 54 + 327;
    for (let p = drawn[start].page + 1; p <= n; p++) {
      const here = part.filter(t => t.page === p),
        cells = here.filter(t => Math.abs(t.x - X3) < 0.6);
      if (!cells.length) continue;
      turned++;
      /* Changed by hand on December 30, 2026: these charges have no day of the offense, so under each name the head says what its figures assume, in two lines. */
      const first = here
        .filter(t => !/^(?:Assumes an offense on or after|January 1, 2024\.)$/.test(t.s))
        .slice(0, 2)
        .map(t => t.s);
      assert.match(
        first.join(' / '),
        /^As charged.* \/ (?:The )?[Oo]ffer/,
        `${kind}, page ${p}: the table goes on without its columns: ${first.join(' / ')}`,
      );
    }
  }
  assert.ok(turned > 0, 'no table ran onto a next page, so this shows nothing');
});
test('the figures of a table stand in two straight columns and nothing is cut off', async () => {
  for (const kind of ['short', 'full', 'client'])
    for (const side of ['charged', 'offer']) {
      const { drawn } = await print(kind, tested(side));
      for (const t of drawn) {
        assert.ok(t.x >= 53 && t.x + t.w <= 560, `${kind}: outside the margin: ${t.s}`);
        assert.ok(t.y <= 762, `${kind}: off the page: ${t.s}`);
      }
      /* “53 to 71 months (4 years 5 months to 5 years 11 months)” takes more than one line. Each line starts where its column starts. */
      const parts = drawn.filter(t => /5 years 11 months|^53 to 71 months/.test(t.s));
      if (kind !== 'client') assert.ok(parts.length > 1, kind + ': the long range is not there');
    }
  /* With this many urgent steps the whole table stands on the next page, never cut in two [P01, P02]. The page that has it is read. */
  const { drawn } = await print('short', tested('charged')),
    head0 = drawn.find(t => /^Guideline range for$/.test(t.s));
  assert.ok(head0 && head0.page <= 2, 'the figures do not stand on one of the first two pages');
  const one = drawn.filter(t => t.page === head0.page);
  /* Each figure of that table stands under the name of its own column. */
  for (const [column, figures] of [
    [/^Guideline range for$/, /^(?:48 to 60|53 to 71) months$/],
    [/^Maximum$/, /^(?:20|32) years$/],
  ]) {
    const head = one.filter(t => column.test(t.s)).map(t => t.x),
      cells = one.filter(t => figures.test(t.s) && t.h === 10).map(t => t.x);
    assert.equal(head.length, 1, String(column));
    assert.ok(cells.length >= 3, String(figures));
    for (const x of cells)
      assert.ok(Math.abs(head[0] - x) < 0.1, 'a figure stands at ' + x + ', its column at ' + head[0]);
  }
});
test('the bar of a report keeps days as days', async () => {
  const say = async (id, prs) => flat((await pages('short', caseOf([charge(id)], { prs }))).join(' '));
  assert.match(await say(DUI, '1'), /Why the minimum cannot exceed 30 months .* 0 30 months 5 years maximum/);
  const lock = await say(LOCK, '4');
  assert.match(lock, /90 days maximum/);
  assert.doesNotMatch(lock, /3 months maximum|1\.5 months/);
});
test('no page has a decimal term: every screen, sheet and report of the fictional cases, the search, the matrix with each kind of open cell, and the guide', async () => {
  const { reader } = await import('../tools/words.mjs'),
    { takeSnapshot } = await import('../tools/impact.mjs'),
    { cases, alone } = await takeSnapshot(await reader(server), { lines: [], about: false });
  assert.ok(Object.keys(alone).length >= 34, 'pages without a case: ' + Object.keys(alone).length);
  assert.ok(Object.keys(cases).length >= 15, 'cases: ' + Object.keys(cases).length);
  for (const [name, pages] of [...Object.entries(cases), ['No case', alone]])
    for (const [page, lines] of Object.entries(pages))
      for (const line of lines) assert.doesNotMatch(flat(line), DECIMAL, name + ', ' + page);
  assert.match(
    alone['Matrix: an open cell'].map(flat).join(' '),
    /20 to 26 months \(1 year 8 months to 2 years 2 months\)/,
  );
});
