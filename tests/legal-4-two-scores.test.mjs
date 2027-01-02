/* The 58 lines that the published Pennsylvania Code and the Commission's corrections of June 12, 2025 print in different ways.
   On 36 of them only the gravity score differs. There the lawyer reads both ranges, each under the name of its source, and neither is adopted. The client reads no range.
   On the other 22 the statute sets the grade, 75 Pa.C.S. § 3803(b)(5)(ii). They keep one range, and the note says where the grade comes from.
   Both scores of every line are written out here, as src/data/offenses.json and src/data/code-prints.json hold them, so that a change to either one fails here. Every range was worked out by hand from the cells of the matrix, 204 Pa. Code § 303a.14, with the mandatory minimum and the maximum of the line. No expected figure was copied from what the app shows. */
import {
  test,
  assert,
  M,
  list,
  server,
  mk,
  done,
  flat,
  charge,
  caseOf,
  everywhere,
  pages,
  row,
  Plea,
} from './review/kit.mjs';
import { reader } from '../tools/words.mjs';
const Saved = await server.ssrLoadModule('/src/app/saved.js'),
  Spoken = await server.ssrLoadModule('/src/app/spoken.js'),
  Output = await server.ssrLoadModule('/src/app/output.js'),
  Plain = await server.ssrLoadModule('/src/app/plain.js'),
  Sources = await server.ssrLoadModule('/src/engine/sources.mjs'),
  Lines = await server.ssrLoadModule('/src/engine/scenarios.mjs'),
  app = await reader(server);
test.after(done);

/* line: [the Commission's score, the score of the printed Code] */
const TWO = {
  1316: ['7', '8'],
  1512: ['7', '8'],
  1786: ['7', '4'],
  1795: ['7', '4'],
  1796: ['9', '7'],
  1797: ['9', '7'],
  1798: ['9', '8'],
  1799: ['13', '7'],
  1800: ['13', '7'],
  1801: ['13', '8'],
  1802: ['13', '9'],
  1803: ['7', '4'],
  1804: ['7', '4'],
  1805: ['8', '7'],
  1806: ['8', '7'],
  1808: ['9', '7'],
  1809: ['9', '7'],
  1810: ['9', '8'],
  1812: ['13', '7'],
  1813: ['13', '7'],
  1814: ['13', '8'],
  1815: ['13', '9'],
  1816: ['7', '4'],
  1817: ['7', '4'],
  1818: ['8', '7'],
  1819: ['8', '7'],
  1821: ['9', '7'],
  1822: ['9', '7'],
  1823: ['9', '8'],
  1825: ['13', '7'],
  1826: ['13', '7'],
  1827: ['13', '8'],
  1828: ['13', '9'],
  1830: ['7', '4'],
  1842: ['8', '9'],
  1932: ['8', '9'],
};
/* The 22 DUI lines, with what the Code prints as their score. */
const GRADED = {
  1935: '7',
  1936: '8',
  1971: '9',
  1972: '9',
  1988: '9',
  1989: '9',
  2005: '7',
  2006: '8',
  2022: '9',
  2023: '9',
  2172: '9',
  2173: '9',
  2189: '9',
  2190: '9',
  2206: '9',
  2207: '9',
  2223: '9',
  2224: '9',
  2240: '9',
  2241: '9',
  2257: '9',
  2258: '9',
};
const REFUSED2 = 1796, // 30 Pa.C.S. § 5502(a)(1), refused testing, second offense: M-1, at least 90 days
  REFUSED3 = 1799, // the same, third offense: M-1, at least 1 year
  PHARMACY = 1316, // 35 P.S. § 780-113(a)(11), first offense: up to 1 year
  ADVERT = 1300, // 35 P.S. § 780-113(a)(3), first offense: up to 1 year, score 7 in both sources
  DUI2 = 1932; // 75 Pa.C.S. § 3802(a)(1), second offense, second one with a minor occupant: M-1
const NONE = {
    violent: 'none',
    sexual: 'none',
    dui: 'none',
    older: 'none',
    list: [],
    notice: { violent: '', sexual: '' },
    ruling: { violent: '', sexual: '' },
  },
  dui = (id, offense, convicted) => ({
    id,
    kind: 'dui',
    what: 'dui',
    state: 'pa',
    offense,
    accepted: '',
    completed: '',
    convicted,
    sentenced: convicted,
    lowest: 'no',
    commercial: 'no',
    seen: 'yes',
  }),
  ONE = [dui('m1', '2021-01-10', '2021-03-10')],
  BOTH = [...ONE, dui('m2', '2020-01-10', '2020-03-10')],
  FACTS = { dw: 'no', gang: 'no', dv: 'no', commercial: 'no', hurt: 'no' },
  at = (id, facts = {}, more = {}) =>
    charge(
      id,
      {
        ...FACTS,
        /* The number of the line can come as a word. Compared without +, line 1932 for a minor occupant got the answer that no passenger was under 18, which contradicts it. */
        passenger: +id === DUI2 || GRADED[id] ? '13' : 'none',
        ...(id === DUI2 && { bac: '.09', bacAt: 'driving' }),
        ...facts,
      },
      more,
    ),
  made = (charges, prs = '0', { earlier = [], ...o } = {}) =>
    caseOf(charges, {
      prs,
      prsBasis: 'record',
      dates: { offense: '2026-08-10', hearing: '', sentencing: '2026-09-30' },
      history: { ...NONE, dui: earlier.length ? 'some' : 'none', list: earlier },
      ...o,
    }),
  /* A case of one line. The DUI line needs the one earlier DUI that it stands for. */
  alone = (id, prs = '0', facts = {}, o = {}) =>
    made([at(id, facts)], prs, { ...(+id === DUI2 && { earlier: ONE }), ...o }),
  view = (...x) => M.caseView(alone(...x)).views[0],
  second = v => v.ranges.find(b => b.family === 'source'),
  /* Both ranges of a charge in words, and one range where both come to the same. */
  both = v => [v.range.words, second(v) ? second(v).range.words : v.range.words].map(flat);
const NEITHER = 'The printed Code and the Commission correction give different scores. Neither is adopted here.',
  SAME = 'The printed Code and the Commission correction give different scores. Both give the same range here.',
  OPEN =
    'Not settled. Two official sources give different scores for this charge, so this sheet shows no guideline range for it. Ask your lawyer.';
/* What a screen says, in one run of words. */
const seen = (name, state, props = {}, patch = {}) =>
    flat(
      app
        .screen(name, state, { tab: 'case', open: name === 'Detail' ? { uid: 'c1' } : null, ...patch }, props)
        .seen.join(' '),
    ),
  screens = state => ({
    case: seen('Case', state),
    detail: seen('Detail', state, { onBack: () => {}, backLabel: 'Case' }),
    court: seen('Court', state),
    matrix: seen('Matrix', state, {}, { tab: 'matrix' }),
  }),
  between = (t, from, to) => {
    const i = t.indexOf(from);
    assert.ok(i >= 0, `“${from}” is there`);
    const j = t.indexOf(to, i + from.length);
    return t.slice(i + from.length, j < 0 ? undefined : j).trim();
  };

test('exactly these 36 lines have a second score, and it changes nothing but the range', () => {
  const found = list.filter(e => Sources.codeScore(e)).map(e => String(e.id));
  assert.deepEqual(found, Object.keys(TWO));
  assert.equal(found.length, 36);
  for (const [id, [here, code]] of Object.entries(TWO)) {
    const v = view(id, '0');
    assert.deepEqual([v.row.ogs, v.row.codeOgs], [here, code], id);
    const b = v.info.branches.find(x => x.family === 'source');
    assert.deepEqual([b.ogs, b.moves, b.grade], [code, ['range', 'probation'], undefined], id);
    /* The maximum, the minimum and the fine have no result of that kind. */
    for (const k of ['maximum', 'minimum', 'fine'])
      assert.ok(!M.altsOf(v.solo, k).some(a => a.family === 'source'), `${id}: ${k}`);
    assert.match(
      M.notesFor(v)
        .map(n => flat(n.text))
        .join(' '),
      new RegExp(
        `Two gravity scores are printed for this line\\. Printed Code: ${code}\\. Commission correction of June 12, 2025: ${here}\\. .*Which score a court must use is not settled, so the app shows both ranges and adopts neither\\. The mitigated and aggravated ranges and the other results use the Commission correction\\.`,
      ),
      id,
    );
  }
  /* No other line has one, and a line with one score keeps its words. */
  const plain = view(ADVERT, '1');
  assert.ok(!plain.row.codeOgs && !second(plain));
  assert.doesNotMatch(
    M.notesFor(plain)
      .map(n => n.text)
      .join(' '),
    /printed Code|Commission correction/,
  );
});

test('the 22 DUI lines stay third-degree felonies in group 2 with score 9, now with the statute', async () => {
  assert.equal(Object.keys(GRADED).length, 22);
  for (const [id, code] of Object.entries(GRADED)) {
    const e = list.find(x => x.id === +id),
      v = M.charge(mk(+id), '0'),
      n = M.notesFor(v).find(x => /^The statute sets the grade\./.test(flat(x.text)));
    assert.deepEqual([e.cls, e.ogs, e.pog, v.row.grade, v.row.ogs], ['F-3', '9', 'POG2', 'F-3', '9'], id);
    /* Row 9 at a prior record score of 0 is 3 to 6 months, and a third-degree felony has a maximum of 7 years. On nine of the lines the mandatory minimum cuts the lower end. */
    assert.match(v.range.words, /^(3|90 days plus 1 month, up) to 6 months$/, id);
    assert.equal(v.maxFull, '7 years', id);
    /* One range, and no second score. */
    assert.ok(!v.row.codeOgs && !second(v) && !Sources.codeScore(e), id);
    assert.match(
      flat(n.text),
      /With two or more prior offenses and a minor occupant, this DUI is a third-degree felony, and that puts it in prior offense group 2\. The printed Code still shows M-1 and group 1\./,
      id,
    );
    assert.match(
      flat(n.cite),
      /^75 Pa\.C\.S\. § 3803\(b\)\(5\)\(ii\); 204 Pa\. Code §§ 303a\.4\(a\)\(3\)\(ii\), 303a\.10; /,
      id,
    );
    /* Four of them have another score in the Code too, and there the 9 is not told as if it were certain. */
    assert.ok(
      flat(n.text).includes(
        code === '9'
          ? 'Both sources print gravity score 9.'
          : `The printed Code shows gravity score ${code}. The Commission correction shows 9, and the app uses 9. That score is less certain than the grade.`,
      ),
      id,
    );
    assert.doesNotMatch(flat(n.text), /Confirm which one the court will use|follows the corrected list/, id);
  }
  /* The lawyer's PDF has the statute. The client reads the one range. */
  const state = made([at(1935, { bac: '.09', bacAt: 'driving' })], '0', { earlier: BOTH }),
    said = await everywhere(state);
  for (const k of ['detail', 'full']) assert.match(said[k], /3803\(b\)\(5\)\(ii\)/, k);
  assert.match(said.client, /What the guidelines suggest A minimum of 3 to 6 months/);
  assert.doesNotMatch(said.client, /Two official sources/);
});

/* [line, prior record score, with the Commission's score, with the Code's score]. Mandatory minimum and maximum of each line: see above. */
const RANGES = [
  /* Rows 9 and 7. Row 7 at 0 is 24 months of probation, so the 90 days stand alone. At 1 it is 1 to 4 months and at 2 it is 2 to 5, and the 90 days cut the lower end. */
  [REFUSED2, '0', '3 to 6 months', 'At least 90 days'],
  [REFUSED2, '1', '4 to 7 months', '90 days to 4 months'],
  [REFUSED2, '2', '5 to 8 months', '90 days to 5 months'],
  [REFUSED2, '3', '6 to 9 months', '3 to 6 months'],
  [REFUSED2, '4', '12 to 18 months', '4 to 7 months'],
  /* Rows 13 and 7, with at least 1 year. */
  [REFUSED3, '0', '12 to 18 months', 'At least 1 year'],
  /* Rows 7 and 8, the higher score in the Code. The maximum of 1 year cuts the 24 months of probation to 12. */
  [PHARMACY, '0', '12 months of probation', '1 to 4 months'],
  [1512, '0', '24 months (2 years) of probation', '1 to 4 months'],
  /* Rows 7 and 4: 24 and 6 months of probation. */
  [1786, '0', '24 months (2 years) of probation', '6 months of probation'],
  [1830, '0', '24 months (2 years) of probation', '6 months of probation'],
  /* Rows 8 and 9, with at least one month and 30 days. */
  [1842, '0', '1 month plus 30 days, up to 4 months', '3 to 6 months'],
  [1842, '4', '5 to 8 months', '12 to 18 months'],
  /* Rows 8 and 9, a second DUI. At 1 they are 2 to 5 and 4 to 7 months. */
  [DUI2, '1', '2 to 5 months', '4 to 7 months'],
];
test('both ranges come from the matrix, each with its own row', () => {
  for (const [id, prs, here, code] of RANGES) {
    const v = view(id, prs);
    assert.deepEqual(both(v), [here, code], `${id} at ${prs}`);
    /* The first figure, the second one and the sentence that neither is adopted. */
    assert.equal(flat(M.rangesLine(v)).includes('(Commission correction)'), true);
    assert.equal(flat(M.rangesLine(v)).includes('(printed Code)'), true);
    const r = M.altsOf(v.solo, 'range')
      .concat(M.altsOf(v.solo, 'probation'))
      .filter(a => a.family === 'source');
    assert.ok(
      r.some(a => flat(a.unsure).startsWith(NEITHER)),
      `${id} at ${prs}`,
    );
  }
});
test('a fact that was found adds the same points to both scores', () => {
  /* A deadly weapon that was used adds 3 points: 12 and 10 on one line, 10 and 11 on the other. Row 12 at 0 is 9 to less than 12 months and row 10 is 5 to 8. Rows 10 and 11 are 5 to 8 and 7 to 10, and a maximum of 1 year allows no minimum over 6 months. */
  for (const [id, scores, ranges] of [
    [REFUSED2, ['12', '10'], ['9 to less than 12 months', '5 to 8 months']],
    [PHARMACY, ['10', '11'], ['5 to 6 months', '6 months']],
  ]) {
    const v = view(id, '0', { dw: 'used', dwBasis: 'found' });
    assert.deepEqual([v.row.ogs, v.row.codeOgs], scores, id);
    assert.deepEqual(both(v), ranges, id);
  }
  /* An attempt of a crime that is no first-degree felony keeps its score, § 303a.3(a)(3)(i)(B). */
  const v = view(REFUSED2, '1', { inchoate: true });
  assert.deepEqual([v.row.ogs, v.row.codeOgs], ['9', '7']);
});

test('every page for the lawyer has both ranges, both names and the words that neither is adopted', async () => {
  const state = alone(REFUSED2, '1'),
    v = M.caseView(state),
    said = await everywhere(state),
    /* What the eye finds and what is read aloud. */
    texts = {
      ...screens(state),
      short: said.short,
      full: said.full,
      'page one of the short report': (await pages('short', state))[0],
      'page one of the full report': (await pages('full', state))[0],
      plea: said.plea,
      'a charge read aloud': flat(Spoken.sayAnswer(v.views[0])),
      'the totals read aloud': flat(Spoken.sayTotals(v)),
      preview: flat(JSON.stringify(Output.outputOf('short', state, v))),
    };
  for (const [where, t] of Object.entries(texts)) {
    assert.match(t, /Commission correction/, `${where}: the first name`);
    assert.match(t, /[Pp]rinted Code/, `${where}: the second name`);
    assert.match(t, /Neither is adopted here|adopts neither/, `${where}: neither`);
    /* Row 9 at 1 is 4 to 7 months, row 7 is 1 to 4, and the 90 days cut its lower end. The matrix prints its own cells. */
    if (where !== 'matrix') {
      assert.match(t, /4(?: to |–)7/, `${where}: the first range`);
      assert.match(t, /90 days to 4 months/, `${where}: the second range`);
    }
  }
  /* The matrix has a mark for each of them, and opens on the first, row 9. */
  assert.match(texts.matrix, /Charge 1 \(Commission correction\) OGS 9 PRS 1/);
  assert.match(texts.matrix, /Charge 1, Commission correction Charge 1, printed Code/);
  /* The other results have one score, and the page says which. */
  for (const k of ['case', 'detail', 'court', 'short', 'full'])
    assert.match(texts[k], /[Tt]he other results (?:are worked out with|use) the Commission correction/, k);
  /* The ranges around the standard one too. */
  assert.match(texts.detail, /mitigated and aggravated ranges and the other results use the Commission correction/);
  assert.match(texts.full, /mitigated and aggravated ranges and the other results use the Commission correction/);
  /* Nothing calls the second score an open fact. */
  assert.ok(!Output.outputOf('short', state, v).risks.some(t => /A fact can bring.*printed Code/.test(t)));
  assert.equal(M.openWords(view(1786, '0')), 'Two scores');
  /* A list of lines has both scores where nothing else names the second one. */
  assert.equal(M.lineScores(list.find(e => e.id === REFUSED2)), '9 (Commission correction) or 7 (printed Code)');
});
test('ranges of probation stand under both names too', async () => {
  const state = alone(1786, '0'),
    said = await everywhere(state);
  for (const [where, t] of Object.entries({ ...screens(state), short: said.short, full: said.full, plea: said.plea }))
    if (where !== 'matrix') {
      assert.match(t, /24 months/, where);
      assert.match(t, /6 months of probation/, where);
      assert.match(t, /Commission correction/, where);
      assert.match(t, /[Pp]rinted Code/, where);
    }
});
test('where a minimum or the maximum brings both scores to one range, that is said, and the hours stay apart', async () => {
  /* The 12 pairs among these lines at the five scores: at least 48 or 72 hours at 0 where rows 7 and 4 are probation alone, at least 1 year and 6 months at 0 over row 9 and up to the end of row 13, and half of a maximum of 6 months at 3 and 4. */
  const same = [];
  for (const id of Object.keys(TWO))
    for (const prs of ['0', '1', '2', '3', '4']) if (!second(view(id, prs))) same.push(`${id} ${prs}`);
  assert.deepEqual(same, [
    '1795 0',
    '1802 0',
    '1803 0',
    '1804 0',
    '1805 3',
    '1805 4',
    '1815 0',
    '1816 0',
    '1817 0',
    '1818 3',
    '1818 4',
    '1828 0',
  ]);
  const state = alone(1795, '0'),
    v = M.caseView(state).views[0],
    said = await everywhere(state),
    /* Row 7 prints 175 to 200 hours at 0, and row 4 prints 100 to 125. */
    HOURS =
      /Community service guideline, Commission correction: 175 to 200 hours, or a comparable fine\. Printed Code: 100 to 125 hours, or a comparable fine\./;
  for (const [where, t] of Object.entries({ ...screens(state), short: said.short, full: said.full, plea: said.plea }))
    if (where !== 'matrix') assert.ok(t.includes(SAME), where);
  assert.match(M.hoursNote(v).text, HOURS);
  assert.match(screens(state).detail, HOURS);
  assert.match(said.full, HOURS);
  /* A line with one score has the hours as before. */
  assert.equal(
    M.hoursNote(view(ADVERT, '0')).text,
    'Community service guideline: 175 to 200 hours, or a comparable fine.',
  );
});
test('without a prior record score there is no range, so none is called the same in both sources', async () => {
  /* One line with two printed scores, alone and with a theft of the third degree. */
  for (const l of [[at(REFUSED2)], [at(REFUSED2), charge(430, FACTS)]]) {
    const s = made(l, null),
      r = row(M.caseView(s), 'range');
    assert.equal(flat(r.together), '—');
    assert.doesNotMatch(r.gaps.join(' '), /same range/);
    for (const [where, t] of Object.entries({ ...screens(s), ...(await everywhere(s)) }))
      if (!['rules', 'matrix'].includes(where)) assert.doesNotMatch(flat(JSON.stringify(t)), /same range here/, where);
  }
});
test('of two lower ends that are the same time the whole months are printed, whichever line was entered first', () => {
  /* At 1 with the printed Code: row 8 is 2 to 5 months, and the least here is 90 days plus one month for the passenger, § 5502(c.1), so 90 days plus 1 month to 5 months. Row 9 is 4 to 7 months. Thirty days to the month make both lower ends four months. The Commission has the same two rows the other way round. */
  for (const refused of ['1798', '1810', '1823'])
    for (const ids of [
      [refused, '1842'],
      ['1842', refused],
    ]) {
      const l = ids.map(id => at(id)),
        r = row(M.caseView(made(l, '1')), 'range'),
        b = r.alts.find(a => a.family === 'source');
      assert.deepEqual([r.together, b.together].map(flat), ['4 to 7 months', '4 to 7 months'], ids.join(' and '));
    }
});

test('the totals have both ranges, also with an ordinary charge or with two of these lines', () => {
  const totals = (...ids) => {
    const r = row(
        M.caseView(
          made(
            ids.map(id => at(id)),
            '1',
          ),
        ),
        'range',
      ),
      b = r.alts.find(a => a.family === 'source');
    return [r.label, r.together, r.apart, b.together, b.apart].map(flat);
  };
  /* The ordinary line has row 7 in both sources: 1 to 4 months at 1. */
  assert.deepEqual(totals(REFUSED2, ADVERT), [
    'Guideline range for the minimum, Commission correction',
    '4 to 7 months',
    '5 to 11 months',
    '90 days to 4 months',
    '90 days plus 1 month, up to 8 months',
  ]);
  /* Two of the 36: rows 9 and 7 with the corrections, and rows 7 and 8 with the Code. Row 8 at 1 is 2 to 5 months. One source at a time, never a mix of the two. */
  assert.deepEqual(totals(REFUSED2, PHARMACY).slice(1), [
    '4 to 7 months',
    '5 to 11 months',
    '90 days to 5 months',
    '90 days plus 2 months, up to 9 months',
  ]);
  /* A total without such a line has no source in its name. */
  assert.equal(row(M.caseView(made([at(ADVERT), at(ADVERT)], '1')), 'range').label, 'Guideline range for the minimum');
});
test('one result that alone counts such a line names its source', async () => {
  /* A second DUI at the highest rate and this line, from one drive. One sentence is counted, for the charge with the longer minimum. With separate sentences the ranges of rows 9 and 8 at 1 are added: 4 to 7 and 2 to 5 months. */
  const state = made([at(DUI2, { event: 'A' }), at(2036, { event: 'A', passenger: '13' })], '1', { earlier: ONE }),
    v = M.caseView(state),
    r = row(v, 'range'),
    a = r.alts.find(x => x.family === 'event');
  assert.deepEqual([v.totals.counted, r.label, r.from], [[2], 'Guideline range for the minimum', undefined]);
  assert.deepEqual([a.together, a.apart], ['4 to 7 months', '6 to 12 months']);
  assert.match(M.altName(a), /^With separate sentences on charges 1 and 2, Commission correction$/);
  assert.match(
    a.unsure,
    /give different scores\. The range uses the Commission correction, and neither is adopted here\./,
  );
  /* The client reads no number for that total. */
  assert.deepEqual(Plain.clientAlt(a, 'range'), ['If charges 1 and 2 do not merge: not settled. Ask your lawyer.']);
  /* The first range has one score, so it stays. */
  assert.match((await pages('client', state)).join(' '), /guideline range for the minimum 4 to 7 months/);
});

/* The numbers that would give one of the ranges away. */
const noRange = (t, why) => {
  assert.doesNotMatch(t, /What the guidelines suggest (?!Not settled\.)/, why);
  assert.doesNotMatch(t, /[Gg]uideline range for the minimum (?!Not settled\. Ask your lawyer\.)/, why);
  assert.doesNotMatch(t, /Probation in the guidelines|community service is|printed Code|Commission correction/, why);
};
test('the client sheet has no range on any of the 36 lines, and keeps the other figures', async () => {
  for (const id of Object.keys(TWO)) {
    for (const prs of ['0', '1', '2', '3', '4'])
      assert.equal(Plain.clientRange(view(id, prs)), OPEN, `${id} at ${prs}`);
    noRange((await pages('client', alone(id, '1'))).join(' '), id);
  }
  /* M-1: 5 years. Refused testing, second offense: 90 days, and a fine of $1,500 to $10,000. */
  const [one, ...rest] = await pages('client', alone(REFUSED2, '1')),
    short = between(one, 'The numbers in short', 'Colloquy');
  assert.match(
    short,
    /Longest sentence the law allows 5 years .*Shortest sentence the law requires 90 days Guideline range for the minimum Not settled\. Ask your lawyer\. Fine \$1,500 to \$10,000/,
  );
  /* Without a range there is nothing that a prior record score or a day could stand for. */
  assert.doesNotMatch(short, /prior record score|The range is for offenses/);
  assert.doesNotMatch(short, /4 to 7|3 to 6|90 days to 4/);
  assert.ok(rest.join(' ').includes(`What the guidelines suggest ${OPEN} Shortest sentence the law requires 90 days`));
  assert.doesNotMatch(rest.join(' '), /This sheet uses a score of|The ranges are for offenses/);
  /* Also where the ranges are of probation alone, and where both sources come to the same one. */
  for (const id of [1786, 1795])
    assert.match(
      (await pages('client', alone(id, '0')))[0],
      /Guideline range for the minimum Not settled\. Ask your lawyer\. Fine/,
      id,
    );
});
test('a client total that counts such a line has no range either, and the other charge keeps its own', async () => {
  const both = await pages('client', made([at(REFUSED2), at(ADVERT)], '1')),
    all = both.join(' ');
  assert.match(
    both[0],
    /Guideline range for the minimum Not settled\. Ask your lawyer\. Not settled\. Ask your lawyer\. Fine \$1,500 to \$15,000/,
  );
  assert.ok(
    all.includes(
      'Not settled. For charge 1, two official sources give different scores, so this sheet shows no total range. Ask your lawyer.',
    ),
  );
  /* Row 7 at 1 for the other charge. Its score stands on the sheet because that range is shown. */
  assert.match(all, /What the guidelines suggest A minimum of 1 to 4 months/);
  assert.match(all, /This sheet uses a score of 1\./);
  assert.doesNotMatch(all, /5 to 11 months|90 days to 4 months|4 to 7 months/);
  /* A charge that merged is not in the total, so the total keeps its range. */
  const merged = await pages('client', made([at(ADVERT), at(REFUSED2, {}, { outcome: 'merged' })], '1'));
  assert.match(merged[0], /[Gg]uideline range for the minimum 1 to 4 months/);
  assert.ok(merged.join(' ').includes(OPEN));
});

test('a line that waits for the history shows both ranges in what each reading would bring', async () => {
  /* Two earlier DUIs, and the line is for a second offense. Nothing is worked out for the charge, and each reading stands by itself. */
  const state = alone(DUI2, '1', {}, { earlier: BOTH }),
    v = M.caseView(state).views[0],
    detail = screens(state).detail,
    full = (await pages('full', state)).join(' ');
  assert.ok(v.row.none && !v.range);
  assert.match(detail, /Gravity score 8 \(Commission correction\) or 9 \(printed Code\)/);
  assert.match(
    detail,
    /Guideline range at score 1, Commission correction Minimum 2 to 5 months or RC Guideline range at score 1, printed Code Minimum 4 to 7 months or RC/,
  );
  assert.ok(detail.includes(NEITHER));
  assert.match(full, /OGS 8 \(Commission correction\) or 9 \(printed Code\)/);
  assert.match(full, /Commission correction: 2 to 5 months .*or, printed Code: 4 to 7 months/);
  /* With the one earlier DUI that the line stands for, the charge has its figures. */
  assert.deepEqual(both(view(DUI2, '1')), ['2 to 5 months', '4 to 7 months']);
});

test('an offer that drops or adds such a line is compared under both names', async () => {
  const offer = (filed, then) => ({
      ...made(
        filed.map(id => at(id)),
        '1',
      ),
      offer: then.map((id, i) => ({ ...at(id), uid: 'o' + (i + 1) })),
    }),
    figures = c => M.compareView(c).figures.filter(f => f.key === 'range');
  const drops = offer([REFUSED2], [ADVERT]),
    [here, code, ...more] = figures(drops);
  assert.equal(more.length, 0);
  assert.deepEqual(
    [here.label, here.a.one, here.b.one],
    ['Guideline range for the minimum, Commission correction', '4 to 7 months', '1 to 4 months'],
  );
  assert.deepEqual(
    [code.label, code.a.one, code.b.one],
    ['Guideline range for the minimum, printed Code', '90 days to 4 months', '1 to 4 months'],
  );
  const adds = figures(offer([ADVERT], [REFUSED2]));
  assert.deepEqual(
    adds.map(f => [f.a.one, f.b.one]),
    [
      ['1 to 4 months', '4 to 7 months'],
      ['1 to 4 months', '90 days to 4 months'],
    ],
  );
  /* An offer without such a line on either side has one row and no source. */
  assert.deepEqual(
    figures(offer([ADVERT], [ADVERT])).map(f => f.label),
    ['Guideline range for the minimum'],
  );
  const text = seen('Compare', drops, { c: drops, onClose: () => {} });
  assert.ok(text.includes(NEITHER));
  for (const kind of ['short', 'full']) assert.ok((await pages(kind, drops)).join(' ').includes(NEITHER), kind);
  const client = (await pages('client', drops)).join(' ');
  assert.match(client, /What the guidelines suggest Not settled\. Ask your lawyer\. A minimum of 1 to 4 months/);
  assert.doesNotMatch(client, /4 to 7 months|90 days to 4 months|printed Code/);
});

/* An earlier crime of violence brings 10 years on a robbery, 42 Pa.C.S. § 9714(a)(1). The range with the printed Code is a guideline range alone, as the one with the corrections beside it, and the 10 years stand under their own name.
   Robbery, § 3701(a)(1)(i): F-1, score 20. Row 20 at 3 is 84 to 96 months. Rows 9 and 7 at 3 are 6 to 9 and 3 to 6 months. */
const ROBBERY = 412,
  STRIKE = {
    ...NONE,
    violent: 'some',
    list: [
      {
        id: 'v1',
        kind: 'violent',
        how: 'conviction',
        listed: 'yes',
        offense: '2007-06-01',
        convicted: '2008-04-01',
        sentenced: '2008-04-01',
        released: '2010-06-01',
        confined: 'yes',
        event: 'A',
      },
    ],
    notice: { violent: 'yes', sexual: 'yes' },
  },
  struck = (o = {}, first = []) =>
    made([...first, at(ROBBERY, { gainStatus: 'none' }), at(REFUSED2, { event: 'B' })], '3', { history: STRIKE, ...o }),
  /* Without the same time in years behind the months. */
  months = t => flat(t).replace(/ \([^()]*years?[^()]*\)/g, '');
test('with an earlier crime of violence the printed Code has its guideline range alone, as the corrections have beside it', async () => {
  const s = struck(),
    r = row(M.caseView(s), 'range'),
    code = r.alts.find(a => a.family === 'source');
  /* 84 to 96 and 6 to 9 months with the corrections, 84 to 96 and 3 to 6 with the Code. */
  assert.deepEqual([r.together, r.apart].map(months), ['84 to 96 months', '90 to 105 months']);
  assert.deepEqual([code.together, code.apart].map(months), ['84 to 96 months', '87 to 102 months']);
  assert.equal(flat(M.altName(code)), 'With the printed Code (charge 2, § 303a.10)');
  /* The 10 years stand in the row of the minimum, by their own name. */
  const [term] = row(M.caseView(s), 'minimum').alts;
  assert.match(flat(M.altName(term)), /^With one earlier crime of violence, as entered \(charge 1, § 9714\)$/);
  assert.deepEqual([term.together, term.apart].map(flat), ['10 years', '10 years plus 90 days']);
  /* The comparison sets like against like: the robbery alone is 84 to 96 months in both sources. */
  const offer = { ...s, offer: [{ ...at(ROBBERY, { gainStatus: 'none' }), uid: 'o1' }] },
    [here, printed, ...more] = M.compareView(offer).figures.filter(f => f.key === 'range');
  assert.equal(more.length, 0);
  assert.deepEqual(
    [here, printed].map(f => [f.a.concurrent, f.a.consecutive, f.b.one].map(months)),
    [
      ['84 to 96 months', '90 to 105 months', '84 to 96 months'],
      ['84 to 96 months', '87 to 102 months', '84 to 96 months'],
    ],
  );
  /* What each preview says of the two sources. */
  for (const kind of ['short', 'full'])
    assert.deepEqual(
      Output.outputOf(kind, { ...s, id: 'x', updated: 0, events: [] }, M.caseView(s), new Date(2026, 11, 30))
        .figures.filter(f =>
          /^Guideline range for the minimum, (?:Commission correction|printed Code)$/.test(flat(f.name)),
        )
        .map(f => months(f.value)),
      [
        '84 to 96 months concurrent, 90 to 105 months consecutive',
        '84 to 96 months concurrent, 87 to 102 months consecutive',
      ],
      kind,
    );
  /* The block in the reports that has the 10 years as well names both, and says the range alone under it. */
  for (const kind of ['short', 'full']) {
    const t = months((await pages(kind, s)).join(' '));
    assert.match(
      t,
      /With the printed Code \(charge 2, § 303a\.10\), and one earlier crime of violence, as entered \(charge 1, § 9714\), together/,
      kind,
    );
    assert.ok(
      t.includes(
        'The guideline range with the printed Code alone: 84 to 96 months concurrent, 87 to 102 months consecutive.',
      ),
      kind,
    );
  }
});
test('a conviction that is left out stays in the range with the printed Code, and the 10 years of another charge do not', () => {
  /* A gun in the hands of a person who may not have one, § 6105(a)(1): F-1, score 18. The conviction that raises its grade does not count in its prior record score of 3, so that is anything from 0 to 2 or stays at 3. Row 18 at 0 is 36 to 48 months, at 2 it is 60 to 72. */
  const s = struck({}, [at(1103, { outRaiser: 'no' })]),
    r = row(M.caseView(s), 'range'),
    printed = r.alts.find(a => a.family === 'source'),
    corrected = r.alts.find(a => a.id === 'excluded');
  assert.match(
    flat(M.altName(printed)),
    /^With the printed Code \(charge 3, § 303a\.10\), and the raising conviction left out, as entered \(charge 1, § 303a\.4\(b\)\(4\)\), together$/,
  );
  /* 84 + 36 + 3 = 123 and 96 + 48 + 6 = 150. 84 + 60 + 3 = 147 and 96 + 72 + 6 = 174. With the corrections the last charge brings 6 to 9 in place of 3 to 6. */
  assert.equal(months(printed.together), '84 to 96 months');
  assert.equal(months(printed.apart), '123 to 150 months with PRS 0, or 147 to 174 months with PRS 2');
  assert.equal(months(corrected.apart), '126 to 153 months with PRS 0, or 150 to 177 months with PRS 2');
});
test('where both sources come to one range, an earlier crime of violence does not make them two', () => {
  /* A first offense of the same kind has scores 7 and 4 and a minimum of 72 hours. Rows 7 and 4 at 0 are both probation, and the minimum is above that, so either source gives the same range. */
  const s = made([at(ROBBERY, { gainStatus: 'none' }), at(1795, { event: 'B' })], '0', { history: STRIKE }),
    r = row(M.caseView(s), 'range');
  assert.ok(!r.alts.some(a => a.family === 'source'));
  assert.ok(flat(r.gaps.join(' ')).includes(SAME));
});

test('a notice on merged charges says in which source the score is higher', () => {
  const note = (stays, merges) =>
    M.caseView(made([at(stays), at(merges, {}, { outcome: 'merged' })], '1')).notes.find(n => n.merged === 'score');
  /* 13 and 8 with the corrections, 7 and 7 with the Code. */
  const n = flat(note(1805, REFUSED3).text);
  assert.match(
    n,
    /its gravity score is higher than that of charge 1 with the Commission correction, and not with the printed Code\./,
  );
  assert.match(n, /Charge 2: gravity score 13 \(Commission correction\) or 7 \(printed Code\)/);
  assert.match(n, /Charge 1: gravity score 8 \(Commission correction\) or 7 \(printed Code\)/);
  /* 7 against 7 with the corrections, and 8 against 7 with the Code. */
  assert.match(
    flat(note(ADVERT, PHARMACY).text),
    /its gravity score is higher than that of charge 1 with the printed Code, and not with the Commission correction\./,
  );
  /* The client is not told that a range is too low, because it is not settled which one counts. */
  assert.match(
    note(ADVERT, PHARMACY).client,
    /Two official sources give different scores here, so it is not settled which guideline range counts\./,
  );
  /* 8 and 9 against 7 in both sources: nothing to choose between them. */
  assert.doesNotMatch(flat(note(ADVERT, 1842).text), /and not with the/);
});

test('an old case opens unchanged and is told only of the range that is new', () => {
  const blank = () => ({ ...made([], null), id: 'blank', updated: 0 }),
    /* What version 0.4.2 stored for one charge at a prior record score of 1. */
    was = (id, words) => {
      const c = { ...made([at(id, {}, { n: 1 })], '1'), id: 'old', updated: 1766600000000, law: Saved.LAW },
        now = JSON.parse(JSON.stringify(Saved.stamp(Saved.pack(c), blank())));
      now.law = { ...now.law, engine: 'an older one' };
      const side = now.shown.charged;
      side.totals = side.totals
        .filter(x => !/printed Code/.test(x[0]))
        .map(x => [x[0].replace(', Commission correction', ''), ...x.slice(1)]);
      side.counts[0].says.range = words;
      /* The print of one range alone is another one than the print of two. */
      if (TWO[id]) side.counts[0].prints.range = 'one range';
      return now;
    };
  const stored = was(REFUSED2, 'Minimum 4 to 7 months or RC'),
    kept = JSON.stringify(stored.charges),
    c = Saved.opened(JSON.parse(JSON.stringify(stored)), blank());
  assert.ok(c.before, 'the new range is told');
  const [side] = Saved.differences(c.before, blank()).sides;
  assert.deepEqual(
    side.totals.map(x => [x.label, x.before, x.now, x.note].map(flat)),
    [['Guideline range: With the printed Code (§ 303a.10)', 'Not shown', '90 days to 4 months', NEITHER]],
  );
  assert.deepEqual(
    side.counts[0].figures.map(x => [x.label, x.before, x.now].map(flat)),
    [
      [
        'Standard range',
        'Minimum 4 to 7 months or RC',
        'Minimum 4 to 7 months or RC (Commission correction), or minimum 90 days to 4 months or RC (printed Code)',
      ],
    ],
  );
  /* Nothing in the stored charge is rewritten. */
  assert.equal(JSON.stringify(Saved.pack(c).charges), kept);
  /* A case of a line with one score has nothing new. */
  assert.ok(!Saved.opened(was(ADVERT, 'Minimum 1 to 4 months or RC'), blank()).before);
  /* An earlier crime of violence does not stand in that range either. */
  const strike = { ...struck(), id: 'old', updated: 1766600000000, law: Saved.LAW };
  strike.charges = strike.charges.map((x, i) => ({ ...x, n: i + 1 }));
  const older = JSON.parse(JSON.stringify(Saved.stamp(Saved.pack(strike), blank())));
  older.law = { ...older.law, engine: 'an older one' };
  older.shown.charged.totals = older.shown.charged.totals.filter(x => !/printed Code/.test(x[0]));
  older.shown.charged.counts[1].prints.range = 'one range';
  const told = Saved.differences(Saved.opened(older, blank()).before, blank()).sides[0].totals.filter(x =>
    /printed Code/.test(x.label),
  );
  assert.deepEqual(
    told.map(x => [x.label, x.before, x.now].map(months)),
    [
      [
        'Guideline range: With the printed Code (charge 2, § 303a.10)',
        'Not shown',
        '84 to 96 months concurrent, 87 to 102 months consecutive',
      ],
    ],
  );
});
