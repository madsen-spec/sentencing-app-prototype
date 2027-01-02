/* Four small points: both ranges on a gun charge while its score leaves a conviction out, what the score sheet says about a juvenile finding and about lapse, what a check mark on the plea lists means, and the local order of Northampton County on contempt cases.
   The matrix of 204 Pa. Code § 303a.14, copied by hand, minimum range in months for the scores 0 to 4. SL is half the maximum:
     OGS 18   36 to 48       48 to 60       60 to 72       72 to 84   84 to SL
     OGS 16   24 to <30      30 to 42       36 to 48       48 to 60   60 to SL
     OGS 15   20 to 26       24 to <30      30 to 42       36 to 48   48 to SL
     OGS 14   16 to 22       20 to 26       24 to <30      30 to 42   42 to SL
     OGS 8    1 to 4         2 to 5         3 to 6         4 to 7     5 to 8
   The score, § 303a.13(b), comes from the most serious group alone: 4 from two crimes of violence, 3 from one, or from two serious crimes, or from three other felonies, 2 from one serious crime, from one or two other felonies, or from three misdemeanors, 1 from one or two misdemeanors.
   The lines of 18 Pa.C.S. § 6105(a)(1): 1102 a second-degree felony, OGS 15. 1103 a first-degree one after an earlier § 6105 conviction and 1104 one by possession, both OGS 18. 1105, 1106 and 1107 are the same without ammunition, OGS 14, 16 and 16. 430 is a theft, OGS 8.
   The felony behind the ban is listed in § 6105(b) or is a drug felony, so it is never a misdemeanor: with it a score is at least 2.
   The order of Northampton County is dated December 14, 2026 and was published on December 26, 2026. 30 days from there is January 25, 2027, Pa.R.J.A. 103(d)(5)(iii). */
import fs from 'node:fs';
import { h, render } from 'preact';
import { test, assert, server, M, done, flat, charge, caseOf, pages, nowhere } from './review/kit.mjs';
import { reader } from '../tools/words.mjs';
const S = await server.ssrLoadModule('/src/app/store.js'),
  Saved = await server.ssrLoadModule('/src/app/saved.js'),
  Checks = await server.ssrLoadModule('/src/app/checks.js'),
  Settle = await server.ssrLoadModule('/src/app/settle.js'),
  Guide = await server.ssrLoadModule('/src/app/screens/Guide.jsx'),
  { Detail } = await server.ssrLoadModule('/src/app/screens/Detail.jsx'),
  Q = await server.ssrLoadModule('/src/app/questions.js'),
  Risk = await server.ssrLoadModule('/src/engine/risks.mjs'),
  { mergeCase } = await server.ssrLoadModule('/src/app/merge.js'),
  { clientBlocks } = await server.ssrLoadModule('/src/app/risks.js');
const read = await reader(server),
  EMPTY = structuredClone(S.state.current);
test.after(done);
const THEFT = 430,
  DUI = 2034, // a second DUI at the highest rate
  DAY = { dates: { offense: '2026-03-02' } };
/* How the page of a charge is left again. */
const BACK = { onBack() {}, backLabel: 'Case' };
const text = x => flat([...x.seen, ...(x.said || [])].join(' ')),
  /* Every page of a case by its name, each as one run of text, with the Matrix and what is read aloud. */
  everyPage = async state => {
    const s = { ...DAY, ...state },
      all = await read.surfaces(s);
    all.Matrix = read.screen('Matrix', s, { tab: 'matrix' });
    /* The court view turns pages: the charges, the totals of several, and the plea lists at the end. */
    all['Court view, plea lists'] = read.screen('Court', { ...s, page: 99 }, { tab: 'case' });
    return Object.fromEntries(Object.entries(all).map(([k, x]) => [k, text(x)]));
  },
  sheet = o => ({ pog4: 0, pog3: 0, pog2: 0, pog1: 0, dui3: 0, dui2: 0, dui1: 0, ...o }),
  /* One gun charge. own: the score of this charge alone. */
  gun = (id, prs, facts = {}, own = null, o = {}) => caseOf([charge(id, facts, { own })], { prs, ...o }),
  first = s => M.caseView({ ...DAY, ...s }).views[0],
  /* Without the years in brackets, and with “<30” as the matrix has it. */
  short = t => flat(t).replace(/ \([^()]*\)/g, ''),
  beside = v => v.ranges.map(b => [flat(M.rangeAltName(b, v)), short(M.rangeAltText(b, v))]),
  LAWYER = ['Case', 'Charge detail 1', 'Court view', 'Court view, plea lists', 'Short report', 'Full report', 'Matrix'];

/* ---- 1. the range with the conviction behind the ban, and the one without it ---- */
test('the ordinary open question stands as before: both ranges on every line of § 6105(a)(1) that asks it', () => {
  for (const [id, entered, out] of [
    [1102, '30 to 42 months', '20 to 26 months with PRS 0, or 24 to less than 30 months with PRS 1'],
    [1104, '60 to 72 months', '36 to 48 months with PRS 0, or 48 to 60 months with PRS 1'],
    [1105, '24 to less than 30 months', '16 to 22 months with PRS 0, or 20 to 26 months with PRS 1'],
    [1107, '36 to 48 months', '24 to less than 30 months with PRS 0, or 30 to 42 months with PRS 1'],
  ]) {
    const v = first(gun(id, '2'));
    assert.equal(short(v.range.words), entered, id);
    assert.deepEqual(beside(v), [['With the disqualifying conviction left out (PRS 0 or 1)', out]], id);
  }
  /* Myers waits for the Supreme Court, and the page says so. */
  assert.match(
    text(read.screen('Detail', { ...DAY, ...gun(1102, '2') }, { tab: 'case', open: { uid: 'c1' } }, BACK)),
    /Supreme Court agreed to review Myers/,
  );
});
test('a score that leaves the conviction behind the ban out keeps the range that counts it beside it', () => {
  const YES = { outBan: 'yes' };
  for (const [id, prs, own, front, other] of [
    /* The case has 2. Nothing is left once the felony is out, so with it the charge has the 2 of the case. */
    [1102, '2', '0', '20 to 26 months', [['With the disqualifying conviction counted (PRS 2)', '30 to 42 months']]],
    [
      1105,
      '2',
      '0',
      '16 to 22 months',
      [['With the disqualifying conviction counted (PRS 2)', '24 to less than 30 months']],
    ],
    [
      1107,
      '2',
      '0',
      '24 to less than 30 months',
      [['With the disqualifying conviction counted (PRS 2)', '36 to 48 months']],
    ],
    /* The case has 3 and misdemeanors alone are left, so the felony is a crime of violence. It gives 3 here too. */
    [1104, '3', '1', '48 to 60 months', [['With the disqualifying conviction counted (PRS 3)', '72 to 84 months']]],
    /* The case itself was scored without it. With one or two misdemeanors beside it the felony gives 2, 3 or 4. */
    [
      1104,
      '1',
      null,
      '48 to 60 months',
      [
        [
          'With the disqualifying conviction counted (PRS 2 to 4)',
          '60 to 72 months with PRS 2, or 84 to 120 months with PRS 4',
        ],
      ],
    ],
  ]) {
    const v = first(gun(id, prs, YES, own));
    assert.equal(short(v.range.words), front, `${id}, ${prs}, ${own}`);
    assert.deepEqual(beside(v), other, `${id}, ${prs}, ${own}`);
  }
  /* Two crimes of violence without it are a 4 already, and nothing is higher. */
  const top = first(gun(1102, '4', YES));
  assert.deepEqual(beside(top), []);
  /* No answer to the question, and nothing new is said. */
  assert.deepEqual(
    beside(first(gun(1102, '2', {}, '0'))).map(b => b[0]),
    [],
  );
});
test('with the convictions entered only the scores stand that they can give', () => {
  /* One other felony gives 2. Without it nothing is left, with it 2. */
  const s = caseOf([charge(1102, { outBan: 'yes' }, { own: '0' })], {
    ...DAY,
    prs: '2',
    prsBasis: 'worked',
    counts: sheet({ pog2: 1 }),
  });
  assert.deepEqual(beside(M.caseView(s).views[0]), [
    ['With the disqualifying conviction counted (PRS 2)', '30 to 42 months'],
  ]);
});
test('both ranges are on every page of the lawyer, on page one of each report and in the words for the ear', async () => {
  const s = { ...DAY, ...gun(1102, '2', { outBan: 'yes' }, '0') },
    all = await everyPage(s);
  for (const k of LAWYER) {
    assert.match(all[k], /20 to 26 months/, k);
    assert.match(all[k], /30 to 42 months/, k);
  }
  for (const k of ['Case', 'Charge detail 1', 'Court view'])
    assert.match(
      flat(
        read
          .screen(
            k.split(' ')[0].replace('Charge', 'Detail'),
            s,
            { tab: 'case', ...(/detail/.test(k) && { open: { uid: 'c1' } }) },
            BACK,
          )
          .said.join(' '),
      ),
      /With the disqualifying conviction counted.*30 to 42 months/,
      k,
    );
  for (const kind of ['short', 'full']) {
    const [one] = await pages(kind, s);
    assert.match(one, /20 to 26 months/, kind);
    assert.match(one, /30 to 42 months/, kind);
  }
  assert.match(all['Before the short report'], /with the disqualifying conviction counted/);
  /* The client reads both, with the condition, and that the sentence is still being checked. */
  assert.match(all['Client report'], /Your sentence is still being checked/);
  assert.match(all['Client report'], /which earlier convictions count/);
  assert.match(
    all['Client report'],
    /If the conviction that creates the ban can be counted in this score: a minimum of 30 to 42 months/,
  );
  assert.doesNotMatch(all['Client report'], /Myers|303a|PRS/);
});
test('the totals carry the other range, and both sides of an offer have it', async () => {
  /* The theft has 3 to 6 months at score 2. One after the other: 20 + 3 to 26 + 6, and with the felony counted 30 + 3 to 42 + 6. */
  const s = caseOf([charge(1102, { outBan: 'yes' }, { own: '0' }), charge(THEFT)], { ...DAY, prs: '2' }),
    r = M.caseView(s).totals.rows.find(x => x.key === 'range'),
    alt = r.alts.find(a => /counted/.test(M.altName(a)));
  assert.deepEqual([short(r.together), short(r.apart)], ['20 to 26 months', '23 to 32 months']);
  assert.deepEqual([short(alt.together), short(alt.apart)], ['30 to 42 months', '33 to 48 months']);
  const two = {
      ...DAY,
      ...caseOf([charge(1102, { outBan: 'yes' }, { own: '0' })], {
        prs: '2',
        offer: [charge(1105, { outBan: 'yes' }, { own: '0', uid: 'o1' })],
      }),
    },
    t = text(read.screen('Compare', two, { tab: 'case' }, { c: two, onClose() {} }));
  /* As charged at OGS 15, with the offer at OGS 14. */
  for (const re of [/20 to 26 months/, /30 to 42 months/, /16 to 22 months/, /24 to less than 30 months/])
    assert.match(t, re);
});
test('the client reads the lowest and the highest range where the felony can give several scores', async () => {
  /* 1103 with both convictions left out of its 1, in a case with 3. The felony counted gives 2, or 3 for a crime of violence. */
  const s = { ...DAY, ...gun(1103, '3', { outRaiser: 'yes', outBan: 'yes' }, '1') },
    v = M.caseView(s).views[0];
  assert.equal(short(v.range.words), '48 to 60 months');
  assert.deepEqual(beside(v), [
    [
      'With the disqualifying conviction counted (PRS 2 or 3)',
      '60 to 72 months with PRS 2, or 72 to 84 months with PRS 3',
    ],
  ]);
  const t = (await pages('client', s)).join(' ');
  assert.match(
    t,
    /a minimum of 60 to 72 months[^.]*\. It can also be higher\. The highest range is a minimum of 72 to 84/,
  );
});

/* ---- 2. the conviction that raised the charge is excluded, § 6105(a.1)(1.1)(i)(A) ---- */
const RAISED = 'With the raising conviction left out, as entered (PRS 0 or 1)',
  LOW = '36 to 48 months with PRS 0, or 48 to 60 months with PRS 1';
test('a score that still counts the raising conviction no longer leads any page', async () => {
  const s = { ...DAY, ...gun(1103, '2', { outRaiser: 'no' }) },
    v = M.caseView(s).views[0];
  assert.equal(short(v.range.words), LOW);
  assert.equal(flat(M.rangeAltName(v.lead, v)), RAISED);
  assert.deepEqual(beside(v), [['With the score as entered (PRS 2)', '60 to 72 months']]);
  /* Without ammunition the same at OGS 16. */
  assert.equal(
    short(first(gun(1106, '2', { outRaiser: 'no' })).range.words),
    '24 to less than 30 months with PRS 0, or 30 to 42 months with PRS 1',
  );
  const all = await everyPage(s);
  for (const k of LAWYER) {
    const low = all[k].search(/36 to 48 months|36–48/),
      high = all[k].search(/60 to 72 months/);
    assert.ok(low >= 0 && high >= 0, k);
    /* The Matrix marks the cell of the score as entered and names the other range with it. */
    if (k !== 'Matrix') assert.ok(low < high, k + ' leads with the higher range');
    assert.match(all[k], /raising\s+conviction left out/i, k);
  }
  assert.match(all['Before the short report'], /36 to 48 months.*60 to 72 months/);
  /* The row of the five scores in the Court view still marks the score that was entered, and does not call it the one in use. */
  assert.match(all['Court view'], /60 to 72 months, the score as entered/);
  assert.doesNotMatch(all['Court view'], /the score in use/);
  /* The note names the subsection. */
  assert.match(all['Charge detail 1'], /§ 6105\(a\.1\)\(1\.1\)\(i\)\(A\)/);
  /* The client gets no range until the score is right, and the maximum stays. */
  assert.doesNotMatch(all['Client report'], /(?:36 to 48|48 to 60|60 to 72) months/);
  assert.match(
    all['Client report'],
    /Not settled yet\. Your lawyer must first work out the prior record score for this charge again\./,
  );
  assert.match(all['Client report'], /20 years/);
  assert.doesNotMatch(all['Client report'], /uses a score of/);
  assert.match(all['Before the client report'], /Not on this sheet until the prior record score is corrected/);
  assert.doesNotMatch(all['Before the client report'], /60 to 72 months/);
});
test('with the convictions entered the range in front goes by what they leave', () => {
  const at = n => first(gun(1103, '2', { outRaiser: 'no' }, null, { prsBasis: 'worked', counts: sheet(n) }));
  /* One serious crime is a 2, and nothing is left without it. */
  assert.equal(short(at({ pog3: 1 }).range.words), '36 to 48 months');
  /* With a misdemeanor beside it the sheet does not say which of them is the § 6105 conviction. Without both nothing is left, 0. Without the misdemeanor alone the serious crime still gives 2. */
  assert.equal(
    short(at({ pog3: 1, pog1: 1 }).range.words),
    '36 to 48 months with PRS 0, or 60 to 72 months with PRS 2',
  );
});
test('the totals start from the range without it, and the entered one is named', () => {
  /* The theft has 3 to 6 months at score 2: 36 + 3 to 48 + 6 and 48 + 3 to 60 + 6. As entered 60 + 3 to 72 + 6. */
  const s = caseOf([charge(1103, { outRaiser: 'no' }), charge(THEFT)], { ...DAY, prs: '2' }),
    v = M.caseView(s),
    l = M.linesOf(v.totals.rows.find(x => x.key === 'range'));
  assert.equal(short(l[0].apart), '39 to 54 months with PRS 0, or 51 to 66 months with PRS 1');
  assert.ok(l.slice(1).some(x => short(x.apart) === '63 to 78 months'));
  /* The comparison leads with it as well. */
  const two = { ...s, offer: [charge(1103, { outRaiser: 'no' }, { uid: 'o1' })] },
    t = text(read.screen('Compare', two, { tab: 'case' }, { c: two, onClose() {} }));
  assert.ok(t.search(/36 to 48 months/) >= 0 && t.search(/36 to 48 months/) < t.search(/60 to 72 months/));
});
test('a case stored by an older version says that the range in front is another one, and nothing in it is rewritten', () => {
  const s = {
      ...structuredClone(EMPTY),
      ...DAY,
      ...gun(1103, '2', { outRaiser: 'no' }),
      id: 'k1',
      history: EMPTY.history,
    },
    shown = JSON.parse(JSON.stringify(Saved.shownBy(s))),
    count = shown.charged.counts[0];
  /* As it was stored: the entered range in front. */
  count.says.range = 'Minimum 60 to 72 months (5 to 6 years)';
  count.prints.range = 'other';
  const stored = JSON.parse(
      JSON.stringify({
        ...Saved.pack(s),
        law: { app: '0.4.1', engine: 'another engine', rules: 'other rules', checked: '2026-12-01' },
        shown,
      }),
    ),
    given = JSON.stringify(stored),
    c = Saved.opened(stored, EMPTY);
  assert.equal(JSON.stringify(stored), given);
  assert.ok(c.before, 'the notice is there');
  const t = flat(JSON.stringify(Saved.differences(c.before, EMPTY)));
  assert.match(t, /Minimum 60 to 72 months/);
  assert.match(t, /With the raising conviction left out, as entered \(PRS 0 or 1\): minimum 36 to 48 months/);
  assert.deepEqual([c.charges[0].facts.outRaiser, c.prs, c.charges[0].own, 'prsSeen' in c], ['no', '2', null, false]);
});

/* ---- 3. the reasons, and what nobody has verified ---- */
const FINDING = 'Express finding for juvenile adjudications: not verified.',
  LAPSE = 'Lapse of earlier convictions: not verified.',
  WORKED =
    'Prior record score worked out from the convictions entered, not checked. Confirm what still counts before using the figures.';
const worked = (n, o = {}, id = THEFT) =>
  caseOf([charge(id)], { ...DAY, prs: M.prsOf(sheet(n)), prsBasis: 'worked', counts: sheet(n), ...o });
test('the list has the seven reasons, and one entry that joins two of them on the two charges both belong to', () => {
  assert.deepEqual(
    Q.OWN_WHY.filter(r => !Array.isArray(r.of)).map(r => r.id),
    ['outDui', 'outRaiser', 'outBan', 'lapsed', 'later', 'compare', 'other'],
  );
  const label =
      'The conviction that raised this charge and the conviction behind the ban left out (the second is an open question)',
    asked = id =>
      text(read.screen('Detail', { ...DAY, ...gun(id, '3', {}, '1') }, { tab: 'case', open: { uid: 'c1' } }, BACK));
  for (const id of [1102, 1103, 1104, 1105, 1106, 1107])
    assert.equal(asked(id).includes(label), id === 1103 || id === 1106, String(id));
  /* It stores the two ordinary answers and no reason of its own. */
  const [c] = M.withWhy(gun(1103, '3', {}, '1'), 'c1', 'outBoth', ['outRaiser', 'outBan']).charges;
  assert.deepEqual([c.facts.outRaiser, c.facts.outBan, c.ownWhy], ['yes', 'yes', undefined]);
});
test('a blank finding and a blank lapse read “not verified” on Case and in the lawyer’s reports, and no figure moves', async () => {
  /* One misdemeanor: score 1, and a theft at OGS 8 has 2 to 5 months. */
  const s = worked({ pog1: 1 }),
    all = await everyPage(s);
  for (const k of ['Case', 'Short report', 'Full report']) {
    /* The sentence about the prior record score stays word for word, and these two follow it. */
    assert.ok(all[k].includes(`${WORKED} ${FINDING} ${LAPSE}`), k);
    assert.match(all[k], /2 to 5 months/, k);
  }
  for (const kind of ['short', 'full']) assert.ok((await pages(kind, s))[0].includes(`${FINDING} ${LAPSE}`), kind);
  /* Another person can read the court view, and the client has a sentence of their own. */
  for (const k of ['Court view', 'Client report', 'Before the client report'])
    assert.doesNotMatch(all[k], /not verified|express finding/i, k);
  assert.match(all['Client report'], /Your lawyer still has to check: your prior record score/);
  /* Each half goes with its own mark. No range, no total and no score changes. */
  const say = o => text(read.screen('Case', { ...s, ...o }, { tab: 'case' })),
    figures = o => JSON.stringify(Saved.shownBy({ ...s, ...o }));
  for (const [seen, finding, lapse] of [
    [{ juvenile: 'seen', lapse: '' }, false, true],
    [{ juvenile: 'none', lapse: '' }, false, true],
    [{ juvenile: '', lapse: 'checked' }, true, false],
    [{ juvenile: 'seen', lapse: 'checked' }, false, false],
    [{}, true, true],
  ]) {
    const t = say({ prsSeen: seen });
    assert.deepEqual([t.includes(FINDING), t.includes(LAPSE)], [finding, lapse], JSON.stringify(seen));
    assert.ok(t.includes(WORKED));
    assert.equal(figures({ prsSeen: seen }), figures({}));
  }
  /* The offer and the comparison are read with the same sentence on each side. */
  const two = { ...s, offer: [charge(THEFT, {}, { uid: 'o1' })], side: 'offer' };
  assert.ok(text(read.screen('Case', two, { tab: 'case' })).includes(`${FINDING} ${LAPSE}`));
});
test('it is said only of a score that was worked out from convictions', () => {
  const say = o => text(read.screen('Case', o, { tab: 'case' }));
  for (const [why, o] of [
    ['no conviction is entered', worked({})],
    ['a typed score', worked({ pog1: 1 }, { prsBasis: '' })],
    ['a score from the record', worked({ pog1: 1 }, { prsBasis: 'record' })],
    ['an agreed score', worked({ pog1: 1 }, { prsBasis: 'agreed' })],
  ])
    assert.doesNotMatch(say(o), /not verified/, why);
  /* A DUI charge takes its score from the sheet as well. Without the earlier DUI another felony is left there, or nothing at all. */
  const dui = n => {
    const s = worked(n, {}, DUI);
    return say(M.withScore(s, { to: M.prsOf(sheet(n)), counts: sheet(n), basis: 'worked' }));
  };
  assert.match(dui({ pog2: 1, pog1: 1, dui1: 1 }), /not verified/);
  assert.doesNotMatch(dui({ pog1: 1, dui1: 1 }), /not verified/);
});
test('the reason “A lapsed conviction left out” says that nobody has verified the lapse, until it is marked', async () => {
  const s = {
      ...DAY,
      ...caseOf([charge(THEFT), charge(THEFT, {}, { own: '0', ownWhy: 'lapsed' })], { prs: '1' }),
    },
    SAID = 'a lapsed conviction left out, 204 Pa. Code § 303a.4(b)(4)(iii), (c).',
    all = await everyPage(s);
  for (const k of ['Case', 'Charge detail 2', 'Short report', 'Full report'])
    assert.ok(all[k].includes(`${SAID} The lapse is not verified.`), k);
  for (const k of ['Court view', 'Client report']) assert.doesNotMatch(all[k], /lapse/i, k);
  /* The mark stands beside the reason, and only beside this one. */
  const LABEL = Q.PRS_SEEN.lapse.label,
    detail = (c, uid) => text(read.screen('Detail', c, { tab: 'case', open: { uid } }, BACK));
  assert.ok(all['Charge detail 2'].includes(LABEL));
  assert.ok(!all['Charge detail 1'].includes(LABEL));
  const later = structuredClone(s);
  later.charges[1].ownWhy = 'later';
  assert.ok(!detail(later, 'c2').includes(LABEL));
  assert.doesNotMatch(detail(later, 'c2'), /The lapse is not verified/);
  const marked = { ...s, prsSeen: { juvenile: '', lapse: 'checked' } };
  assert.ok(detail(marked, 'c2').includes(SAID));
  assert.doesNotMatch(detail(marked, 'c2'), /The lapse is not verified/);
});

/* ---- the marks in the hands of a person ---- */
const nodes = (n, fits, out = []) => {
    if (fits(n)) out.push(n);
    n.childNodes.forEach(x => nodes(x, fits, out));
    return out;
  },
  /* The score sheet, drawn once and used like on a device. */
  openSheet = () => {
    const root = document.createElement('div');
    document.body.childNodes = [];
    render(h(Guide.PrsHelper, { onClose() {} }), root);
    const find = fits => [root, document.body].flatMap(r => nodes(r, fits))[0],
      fire = (n, type, e = {}) => {
        for (const f of n.on[type] || [])
          f.call(n, { type, target: n, currentTarget: n, preventDefault() {}, stopPropagation() {}, ...e });
      },
      mark = k => find(n => n.attrs?.['data-id'] === 'seen-' + k);
    return {
      mark,
      press: name =>
        fire(
          find(n => (n.attrs?.['aria-label'] || flat(n.childNodes.map(x => x.data).join(''))) === name),
          'click',
        ),
      set: (k, value) => {
        const n = mark(k);
        n.value = value;
        fire(n, 'change');
      },
      async leave() {
        await new Promise(r => setTimeout(r, 300));
        render(null, root);
        document.body.childNodes = [];
      },
    };
  };
test('on the score sheet the marks appear with the first conviction, stay with the case, and go when a count changes', async () => {
  Object.assign(S.state, { current: structuredClone(EMPTY), held: {}, ready: true });
  S.addCharge({ offense: THEFT }, {}, { quiet: true });
  let x = openSheet();
  assert.equal(x.mark('juvenile'), undefined, 'there is nothing to verify yet');
  x.press('One more, Group 1: misdemeanors');
  assert.ok(x.mark('juvenile') && x.mark('lapse'));
  x.set('juvenile', 'none');
  x.set('lapse', 'checked');
  x.press('Use this score');
  await x.leave();
  assert.deepEqual([S.state.current.prs, S.state.current.prsBasis], ['1', 'worked']);
  assert.deepEqual(S.state.current.prsSeen, { juvenile: 'none', lapse: 'checked' });
  /* A second conviction in the same group leaves the score at 1, and both marks go. */
  x = openSheet();
  x.press('One more, Group 1: misdemeanors');
  x.press('Use this score');
  await x.leave();
  assert.deepEqual([S.state.current.prs, S.state.current.counts.pog1], ['1', 2]);
  assert.ok(!('prsSeen' in S.state.current));
  /* A mark alone goes into the case at once, also where a change of the score would be asked about first. */
  S.addCharge({ offense: THEFT }, {}, { quiet: true });
  x = openSheet();
  x.set('lapse', 'checked');
  x.press('Use this score');
  await x.leave();
  assert.ok(!S.state.held['score-ask']);
  assert.deepEqual(S.state.current.prsSeen, { juvenile: '', lapse: 'checked' });
  /* A typed score leaves the convictions and their marks alone, and taking the mark back leaves no trace. */
  S.useScore({ to: '3' });
  assert.deepEqual(S.state.current.prsSeen, { juvenile: '', lapse: 'checked' });
  S.setSeen({ lapse: '' });
  assert.ok(!('prsSeen' in S.state.current));
  Object.assign(S.state, { current: structuredClone(EMPTY), held: {} });
});
test('a case from before the marks opens unchanged, keeps its checks, and reads as not verified', () => {
  const old = { ...structuredClone(EMPTY), ...worked({ pog1: 1 }), id: 'k2', history: EMPTY.history },
    stored = JSON.parse(JSON.stringify(Saved.stamp(Saved.pack(old), EMPTY))),
    c = Saved.opened(stored, EMPTY);
  assert.ok(!('prsSeen' in stored) && !('prsSeen' in c));
  assert.ok(!('prsSeen' in Saved.pack(c)));
  assert.deepEqual(M.seenOf(c), { juvenile: '', lapse: '' });
  /* The print that the plea checks rest on is the one from before, until a mark is set. */
  assert.equal(
    Checks.signOf(c, 'charged').score,
    Checks.print([c.prs, c.prsBasis, c.counts, c.charges.map(x => x.own ?? null)]),
  );
  const marked = { ...c, prsSeen: { juvenile: '', lapse: 'checked' } };
  assert.notEqual(Checks.signOf(marked, 'charged').score, Checks.signOf(c, 'charged').score);
  /* Saved and opened again they are still there. */
  const again = Saved.opened(JSON.parse(JSON.stringify(Saved.stamp(Saved.pack(marked), EMPTY))), EMPTY);
  assert.deepEqual(again.prsSeen, marked.prsSeen);
});
test('two windows that mark the convictions in two ways are asked which one stands', () => {
  const base = Saved.pack({ ...structuredClone(EMPTY), ...worked({ pog1: 1 }), id: 'k3', history: EMPTY.history }),
    one = o => ({ ...structuredClone(base), ...o }),
    mine = one({ prsSeen: { juvenile: '', lapse: 'checked' }, updated: 2 }),
    theirs = { ...one({ prsSeen: { juvenile: 'none', lapse: '' }, updated: 1 }), by: 'other' },
    { value, open } = mergeCase(base, mine, theirs, 'me');
  assert.equal(open, 1);
  const [x] = Settle.conflictsOf(Saved.unpack(value, EMPTY));
  assert.equal(x.label, 'Prior record score');
  assert.deepEqual(
    x.values.map(v => flat(v.words)),
    [
      'Score 1, from the convictions entered; express finding for juvenile adjudications: no juvenile adjudication is counted; lapse: not verified',
      'Score 1, from the convictions entered; express finding for juvenile adjudications: not verified; lapse: checked for each one',
    ],
  );
  /* A mark here and a new label there are no conflict. */
  assert.equal(mergeCase(base, mine, { ...one({ label: 'TEST B' }), by: 'other' }, 'me').open, 0);
});

/* One page, drawn again after each step and used like on a device. */
const onPage = (what, props) => {
    let root = null;
    const draw = () => {
        if (root) render(null, root);
        document.body.childNodes = [];
        root = document.createElement('div');
        render(h(what, props), root);
      },
      find = fits => [root, document.body].flatMap(r => nodes(r, fits)),
      words = n =>
        flat(
          nodes(n, x => x.nodeType === 3)
            .map(x => x.data)
            .join(' '),
        ),
      fire = (n, type) => {
        for (const f of [...(n.on[type] || [])])
          f.call(n, { type, target: n, currentTarget: n, preventDefault() {}, stopPropagation() {} });
      },
      mark = k => find(n => n.attrs?.['data-id'] === 'seen-' + k)[0];
    draw();
    return {
      set(k, value) {
        const n = mark(k);
        n.value = value;
        fire(n, 'change');
        draw();
      },
      press(name) {
        const n = find(n => n.localName === 'button' && (n.attrs['aria-label'] || words(n)) === name)[0];
        assert.ok(n, `a button “${name}”`);
        fire(n, 'click');
        draw();
      },
      /* A sheet hands its entries over once it has slid away. */
      async use() {
        this.press('Use this score');
        await new Promise(r => setTimeout(r, 450));
        draw();
      },
      marks: () => ['juvenile', 'lapse'].map(k => mark(k).value ?? mark(k).attrs.value ?? ''),
      close() {
        render(null, root);
        document.body.childNodes = [];
      },
    };
  },
  /* A case in the hands of the app, with the page of its first charge or of a line that is only looked up. */
  opened = (current, open) => {
    Object.assign(S.state, {
      current: { ...structuredClone(EMPTY), ...current },
      held: {},
      opened: {},
      toast: null,
      tried: undefined,
      tab: open.uid ? 'case' : 'charges',
      open,
      ready: true,
    });
    return onPage(Detail, BACK);
  },
  empty = () =>
    Object.assign(S.state, { current: structuredClone(EMPTY), held: {}, opened: {}, open: null, toast: null });
test('on a charge that is only looked up, the marks stand again when the score sheet is opened again', async () => {
  const x = opened({ id: 'k3' }, { spec: { offense: THEFT }, facts: {} }),
    kept = () => S.state.open.ask.seen;
  x.press('Work it out');
  x.press('One more, Group 1: misdemeanors');
  x.set('juvenile', 'seen');
  x.set('lapse', 'checked');
  await x.use();
  assert.deepEqual(kept(), { juvenile: 'seen', lapse: 'checked' });
  /* The convictions are the same, so what was looked up about them is too. */
  x.press('Work it out');
  assert.deepEqual(x.marks(), ['seen', 'checked']);
  await x.use();
  assert.deepEqual(kept(), { juvenile: 'seen', lapse: 'checked' });
  /* Another count of convictions has been looked up by nobody. */
  x.press('Work it out');
  x.press('One more, Group 1: misdemeanors');
  assert.deepEqual(x.marks(), ['', '']);
  x.close();
  empty();
});
test('the marks are about the person, so they are kept from a charge that has its own score', async () => {
  const MARKS = { juvenile: 'seen', lapse: 'checked' },
    /* One misdemeanor is a 1. Charge 1 has a score of its own. */
    two = own =>
      caseOf([charge(THEFT, {}, { own, ownWhy: 'other' }), charge(DUI)], {
        ...DAY,
        id: 'k4',
        prs: '1',
        prsBasis: 'worked',
        counts: sheet({ pog1: 1 }),
      });
  for (const [own, told] of [
    ['3', /^Score 1 for this charge only$/],
    /* The same number as before: nothing moves, and the marks are kept all the same. Without a store to write to, the app may say here that the case was not saved. */
    ['1', /^(?:|This browser did not save the case\..*)$/],
  ]) {
    const x = opened(two(own), { uid: 'c1' });
    x.press('Work it out');
    x.set('juvenile', 'seen');
    x.set('lapse', 'checked');
    await x.use();
    assert.deepEqual(S.state.current.prsSeen, MARKS, own);
    assert.deepEqual([S.state.current.prs, S.state.current.charges[0].own], ['1', '1'], own);
    assert.match(S.state.toast?.text || '', told, own);
    x.close();
  }
  /* Two misdemeanors are a 1 as well, but they are not the convictions of the case. One charge alone does not bring them in, and the app says that they are not kept. */
  for (const [own, told] of [
    ['3', 'Score 1 for this charge only. The convictions entered and what was verified were not kept'],
    ['1', 'This charge keeps its score of 1. The convictions entered and what was verified were not kept'],
  ]) {
    const x = opened(two(own), { uid: 'c1' });
    x.press('Work it out');
    x.press('One more, Group 1: misdemeanors');
    x.set('lapse', 'checked');
    await x.use();
    assert.equal(S.state.toast.text, told);
    assert.ok(!('prsSeen' in S.state.current));
    assert.equal(S.state.current.counts.pog1, 1);
    x.close();
  }
  /* “Change only this charge” in the window that asks first is the same step. */
  empty();
  S.state.current = { ...structuredClone(EMPTY), ...two(null) };
  S.useOwnScore('c1', '2', '', { to: '2', counts: sheet({ pog2: 1 }), seen: MARKS });
  assert.equal(
    S.state.toast.text,
    'Score 2 for this charge only. The convictions entered and what was verified were not kept',
  );
  assert.match(
    fs.readFileSync('src/app/screens/Score.jsx', 'utf8'),
    /useOwnScore\(one\.uid, one\.alone\.prs, one\.alone\.why, ask\)/,
  );
  /* A score that was only tapped has no convictions with it. */
  S.useOwnScore('c1', '4', '', { to: '4' });
  assert.equal(S.state.toast.text, 'Score 4 for this charge only');
  empty();
});
test('checks made at the plea that go off for a mark name a reason that is true', () => {
  const s = { ...structuredClone(EMPTY), ...worked({ pog1: 1 }), id: 'k5', history: EMPTY.history };
  Checks.mark(s, 'charged', 'x', 'An item');
  assert.equal(Object.keys(Checks.marksOf(s, 'charged')).length, 1);
  const was = structuredClone(s);
  s.prsSeen = { juvenile: '', lapse: 'checked' };
  Checks.renew(s, was, 0);
  const [taken] = s.past;
  assert.deepEqual([s.prs, taken.why], [was.prs, ['score']]);
  /* The score is 1 before and after. What it rests on is what changed. */
  const court = text(read.screen('Court', { ...s, page: 99 }, { tab: 'case' }));
  assert.match(court, /has changed: a prior record score or what it rests on changed\./);
  assert.doesNotMatch(court, /a prior record score changed/);
});

/* ---- 4. the plea lists ---- */
test('the key to the check marks says that a mark means only a review, on the list that the hearing date picks', () => {
  const page = hearing =>
    text(
      read.screen(
        'Court',
        { ...caseOf([charge(THEFT)], { prs: '0', page: 99 }), dates: { offense: '2026-03-02', hearing } },
        { tab: 'case' },
      ),
    );
  const KEY =
    'Reviewed on the facts shown. Recheck after a change. The court’s inquiry and private legal advice remain separate. It means only that you reviewed the item. It does not show that the plea is valid.';
  for (const [day, heading] of [
    ['2026-12-31', 'Hearing through December 31, 2026'],
    ['2027-01-01', 'January 1, 2027 onward • amended inquiries'],
  ]) {
    const t = page(day);
    assert.ok(t.includes(KEY), day);
    assert.ok(t.includes(heading), day);
  }
  /* Without a day nothing can be checked off, so there is no key to a mark. */
  assert.doesNotMatch(page(''), /It means only that you reviewed the item/);
});

/* ---- 5. Northampton ---- */
const CONTEMPT = {
    id: 'k1',
    how: 'private',
    kind: 'final',
    order: 'Northampton',
    violation: 'Northampton',
    economic: 'no',
    filed: '',
  },
  county = o => ({
    ...caseOf([charge(THEFT)], { ...DAY, prs: '0', profile: { order: true } }),
    risks: { ...Risk.blankRisks(), contempts: [{ ...CONTEMPT, ...o }] },
  }),
  row = o => M.caseView(county(o)).duties.find(d => d.rule === 'contempt-local'),
  NOTE = 'A statewide rule points to January 25, 2027, so confirm the date with the court.';
test('a filing from December 14, 2026 through January 24, 2027 reads as in use now, with the note', async () => {
  for (const filed of ['2026-12-14', '2027-01-24']) {
    const d = row({ filed });
    assert.match(flat(d.when), /^In use now by its own words\. A private complaint starts at the PFA Office/, filed);
    assert.ok(flat(d.when).endsWith(NOTE), filed);
    const points = flat(d.points.join(' '));
    assert.match(
      points,
      /The local order is in use now\. It is dated December 14, 2026 and says that it takes effect at once\. .*to January 25, 2027\. Whether it already governs a filing before that day is open\. Confirm the date with the court\./,
    );
    assert.match(points, /Confirm the current filing instructions and effective authority with the court/);
  }
  const all = await everyPage(county({ filed: '2026-12-14' }));
  for (const k of ['Case', 'Short report', 'Full report']) {
    assert.match(all[k], /In use now by its own words\./, k);
    assert.ok(all[k].includes(NOTE), k);
  }
  /* The client has nothing to do about the date. */
  assert.match(all['Client report'], /In Northampton County this case starts at the PFA Office/);
  assert.doesNotMatch(all['Client report'], /January 25|in use now/i);
  assert.match(
    flat(row({ filed: '2026-12-14', how: 'civil' }).when),
    /^In use now by its own words\. A civil petition/,
  );
});
test('with only the day of filing missing the same row stands, and says that the day is missing', async () => {
  const s = county({}),
    d = row({});
  assert.match(
    flat(d.when),
    /^In use now by its own words, for filings from December 14, 2026\. The day of filing is not entered\. A private complaint starts at the PFA Office/,
  );
  assert.ok(flat(d.when).endsWith(NOTE));
  const all = await everyPage(s);
  for (const k of ['Case', 'Short report', 'Full report']) assert.ok(all[k].includes(NOTE), k);
  assert.match(all['Full report'], /applies depends on the day of filing\. Ask\./);
  /* A filing from before the order can still be behind the blank, so the client is told nothing of it. */
  assert.ok(!clientBlocks(M.caseView(s).duties).some(b => b.rules.includes('contempt-local')));
  assert.doesNotMatch(all['Client report'], /Northampton|PFA Office|January 25/);
  /* Approved or heard before the order was made, it was filed before it too. */
  assert.equal(row({ approval: 'approved', decided: '2026-12-10' }), undefined);
  /* Where more is missing no row can stand, and the note goes with the question. */
  const more = M.caseView(county({ how: '' })).duties;
  assert.ok(!more.some(x => x.rule === 'contempt-local'));
  const said = flat(more.find(x => x.rule === 'contempt-case').points.join(' '));
  assert.match(
    said,
    /who filed the case.*the day of filing.*Ask\. The order is in use now by its own words, for filings/,
  );
  assert.ok(said.includes(NOTE));
});
test('from January 25, 2027 the note is gone, and what the order does not reach has none', () => {
  for (const filed of ['2027-01-25', '2027-03-01'])
    assert.doesNotMatch(
      flat([row({ filed }).when, ...row({ filed }).points].join(' ')),
      /in use now|January 25/i,
      filed,
    );
  assert.match(flat(row({ filed: '2027-01-25' }).when), /^A private complaint starts at the PFA Office/);
  for (const o of [
    { filed: '2026-12-13' },
    { filed: '2026-12-20', order: 'Berks', violation: 'Bucks' },
    { order: 'Berks', violation: 'Bucks' },
    { filed: '2026-12-20', how: 'police' },
    { how: 'police' },
  ]) {
    assert.equal(row(o), undefined, JSON.stringify(o));
    nowhere(
      { duties: flat(JSON.stringify(M.caseView(county(o)).duties.map(d => [d.when, d.points]))) },
      /in use now|January 25, 2027/i,
      JSON.stringify(o),
    );
  }
});
test('the list of changes in the law begins with “in use now” and keeps both days', () => {
  const c = JSON.parse(fs.readFileSync('rules/changes.json', 'utf8')).changes.find(
    x => x.id === 'northampton-pfa-2026',
  );
  assert.match(c.why, /^In use now, by its own words since December 14, 2026\. .*January 25, 2027\. Confirm /);
  assert.deepEqual([c.date, c.until], ['2026-12-14', '2027-01-24']);
});
