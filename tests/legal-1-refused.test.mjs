/* What a refused test proves, 75 Pa.C.S. § 3804(c). The lines of § 3802 for refused testing do not say which test it was, on what authority, or whether the refusal is admitted or found, so the app asks (src/engine/refusal.mjs).
   Every figure was worked out by hand:
   § 3804(c)(1) to (3): at least 72 consecutive hours and $1,000 to $5,000; 90 days and at least $1,500; one year and at least $2,500. They cover a refused breath test, and a refused blood test under a valid search warrant.
   § 3804(a)(1) to (3): 6 months of probation and $300; 5 days and $300 to $2,500; 10 days and $500 to $5,000. § 3804(b)(1), after an accident that hurt somebody: 48 consecutive hours and $500 to $5,000. § 3804(b)(2): 30 days and $750 to $5,000.
   § 3804(b)(5) and (c.1): a passenger under 18 adds at least $1,000 the first time.
   18 Pa.C.S. §§ 1101 and 1104: $10,000 and 5 years for an M-1, $15,000 and 7 years for an F-3, $25,000 and 10 years for an F-2, 2 years for an M-2. An ungraded DUI has a maximum of 6 months, § 3803.
   204 Pa. Code § 303a.14, prior record score 1: 12 months of probation at gravity score 4, 1 to 4 months at 7, 2 to 5 at 8, 4 to 7 at 9, 16 to 22 at 13, 20 to 26 at 14, 24 to under 30 at 15. Score 0: 6 months of probation at 4, 24 months of probation at 7, 3 to 6 months at 9, 1 to 4 months at 8.
   42 Pa.C.S. § 9756(b)(1): a minimum is no more than half of the maximum, so a maximum of 6 months cuts 1 to 4 months to 1 to 3, and 4 to 7 months to 3. Probation is no longer than the maximum. 42 Pa.C.S. § 9763(c): restrictive DUI probation can stand in place of the jail term of a first, second or third offense.
   All facts are made up. */
import fs from 'node:fs';
import {
  test,
  assert,
  server,
  M,
  rules,
  list,
  done,
  flat,
  charge,
  caseOf,
  everywhere,
  nowhere,
  pages,
  row,
} from './review/kit.mjs';
import { reader } from '../tools/words.mjs';
test.after(done);
const app = await reader(server),
  at = f => server.ssrLoadModule('/src/app/' + f),
  Checks = await at('checks.js'),
  Saved = await at('saved.js'),
  Changed = await at('changed.js'),
  { outcome } = await at('outcome.js'),
  { blankHistory } = await server.ssrLoadModule('/src/engine/history.mjs'),
  { COUNT } = await at('questions.js'),
  plain = JSON.parse(fs.readFileSync('content/plain.json', 'utf8'));

const DAY = '2026-08-12',
  BREATH = { refusedTest: 'breath', refusedProof: 'admitted' },
  NONE = { refusedTest: 'none' },
  THEFT = 430, // 18 Pa.C.S. § 3921(a), F-3, 7 years, $15,000, gravity score 8
  RP = ', or restrictive probation',
  CHILD = ', plus at least $1,000 for the passenger under 18',
  IF = ' if § 3804(c) applies (missing: which test, proof of refusal)';
const make = (l, o = {}) =>
    caseOf(
      l.map(([id, facts = {}, more = {}]) => charge(id, { dw: 'no', ...facts }, more)),
      { prs: '1', dates: { offense: DAY }, ...o },
    ),
  one = (id, facts, o) => M.caseView(make([[id, facts]], o)).views[0],
  months = v => (v.range ? flat(v.range.words).replace(/ \((?!missing)[^()]*\)/g, '') : ''),
  /* grade, gravity score, maximum, minimum, fine, range */
  figures = v => [v.row.grade, v.row.ogs, v.maxFull, flat(v.min.text), flat(v.fine), months(v)],
  /* The other result of what the refusal proves, whole. */
  beside = v => {
    const b = v.info.branches.find(b => b.family === 'refusal');
    if (!b) return null;
    const of = key => {
      const a = M.altsOf(v.solo, key).find(a => a.id === b.id);
      return a ? flat(a.both || a.together).replace(/ \((?!missing)[^()]*\)/g, '') : 'same';
    };
    return [b.grade, b.ogs, of('maximum'), of('minimum'), of('fine'), of('range'), of('probation')];
  },
  notes = v =>
    M.notesFor(v)
      .map(n => flat(n.text + ' ' + (n.cite || '')))
      .join(' | '),
  read = async s =>
    Object.fromEntries(
      Object.entries(await app.surfaces(s)).map(([k, x]) => [
        k,
        { seen: flat(x.seen.join(' ')), said: flat(x.said.join(' ')) },
      ]),
    ),
  CLIENT = /client/i;
/* Where a figure stands without its condition. The condition follows the figure, or stands in front of it in the same sentence. Beside the answers about a weapon and in the row of scores the ranges have room for signs alone, and one sentence under them all has it. */
const bare = (text, figure) =>
  [...text.matchAll(new RegExp(figure, 'g'))]
    .filter(
      m =>
        !/if § 3804\(c\) applies/.test(text.slice(m.index, m.index + 150)) &&
        !/If § 3804\(c\) applies|only if § 3804\(c\) applies/.test(text.slice(Math.max(0, m.index - 110), m.index)) &&
        !/^.{0,420}ranges (?:at [^.]{1,30} )?hold only if § 3804\(c\) applies/.test(text.slice(m.index, m.index + 520)),
    )
    .map(m => text.slice(Math.max(0, m.index - 70), m.index + 90));

/* ---- the questions ---- */
/* The line, and the general impairment line and the accident line with the same number and the same marks, matched by hand from the printed list. */
const LINES = {
  1944: [1927, 1963],
  1945: [1928, 1964],
  1946: [1929, 1965],
  1947: [1930, 1966],
  1948: [1931, 1967],
  1949: [1932, 1968],
  1950: [1933, 1969],
  1951: [1934, 1970],
  1952: [1935, 1971],
  1953: [1936, 1972],
  1954: [1937, 1973],
  1955: [1938, 1974],
  1956: [1939, 1975],
  1957: [1940, 1976],
  1958: [1941, 1977],
  1959: [1942, 1978],
  1960: [1943, 1979],
  /* The general lines and the accident lines stop at “4th/subsq off”. */
  1961: [1939, 1975],
  1962: [1943, 1979],
  2726: [2722, 2724],
  2728: [2722, 2724],
};
const dayFor = id => (+id === 2726 ? '2026-07-19' : DAY);
test('the 21 lines of § 3802 for refused testing ask which test was refused and whether that is admitted, found or disputed, and no other line does', () => {
  const asked = list
    .filter(e => !e.removed)
    .filter(e => M.asksOf(M.charge(charge(e.id), '0')).some(q => /^refused/.test(q)))
    .map(e => String(e.id));
  assert.deepEqual(asked, Object.keys(LINES));
  for (const id of asked) {
    const ids = facts => M.asksOf(one(+id, facts, { dates: { offense: dayFor(id) } })).filter(q => /^refused/.test(q));
    for (const test of ['', 'breath', 'warrant', 'other'])
      assert.deepEqual(ids({ refusedTest: test }), ['refusedTest', 'refusedProof'], id + ' ' + test);
    /* The answer would change nothing after a blood test without a warrant. */
    assert.deepEqual(ids(NONE), ['refusedTest'], id);
  }
  const options = k => COUNT[k].options.map(o => o[0]);
  assert.deepEqual(options('refusedTest'), ['breath', 'warrant', 'none', 'other', '']);
  assert.deepEqual(options('refusedProof'), ['admitted', 'found', 'disputed', '']);
});
test('every one of these lines has its general impairment line and its accident line, so no figure can stand without the other result', () => {
  for (const [id, [general, crash]] of Object.entries(LINES)) {
    const on = facts => one(+id, facts, { dates: { offense: dayFor(id) } }).row.refusal;
    assert.equal(on({}).line.id, general, id);
    assert.equal(on({ hurt: 'yes' }).line.id, crash, id + ' accident');
    assert.equal(on({ ...NONE, hurt: 'no' }).line.id, general, id);
  }
});

/* ---- a test that § 3804(c) names, admitted or found ---- */
test('a breath test, or a blood test under a valid search warrant, that is admitted or found: the figures of the line stand without a condition', () => {
  const rows = {
    1944: ['M', '7', '6 months', '72 hours' + RP, '$1,000 to $5,000', '1 to 3 months'],
    1945: ['M-1', '7', '5 years', '72 hours' + RP, '$1,000 to $5,000' + CHILD, '1 to 4 months'],
    1947: ['M-1', '9', '5 years', '90 days' + RP, '$1,500 to $10,000', '4 to 7 months'],
    1951: ['F-3', '13', '7 years', '1 year' + RP, '$2,500 to $15,000', '16 to 22 months'],
    1956: ['F-2', '14', '10 years', '1 year', '$2,500 to $25,000', '20 to 26 months'],
    1961: ['F-2', '15', '10 years', '1 year', '$2,500 to $25,000', '24 to less than 30 months'],
    2728: ['M-1', '9', '5 years', '90 days' + RP, '$1,500 to $10,000', '4 to 7 months'],
  };
  for (const [id, want] of Object.entries(rows))
    for (const refusedTest of ['breath', 'warrant'])
      for (const refusedProof of ['admitted', 'found']) {
        const v = one(+id, { refusedTest, refusedProof }),
          what = [id, refusedTest, refusedProof].join(' ');
        assert.deepEqual(figures(v), want, what);
        assert.equal(beside(v), null, what);
        assert.doesNotMatch(notes(v), /if § 3804\(c\) applies|proof of refusal/i, what);
      }
  assert.match(
    notes(one(1944, BREATH)),
    /You answered that the refusal of a breath test is admitted\. Section 3804\(c\)\(1\) then sets at least 72 consecutive hours\./,
  );
  assert.match(
    notes(one(1947, { refusedTest: 'warrant', refusedProof: 'found' })),
    /You answered that the refusal of a blood test under a valid search warrant was found\. Section 3804\(c\)\(2\) then sets at least 90 days\./,
  );
});

/* ---- a missing, disputed or other basis ---- */
test('while something is missing, disputed or not settled, each figure of § 3804(c) says so in the same words, and names what is missing', () => {
  for (const [facts, missing] of [
    [{}, 'which test, proof of refusal'],
    [{ refusedProof: 'found' }, 'which test'],
    [{ refusedTest: 'breath' }, 'proof of refusal'],
    [{ refusedTest: 'breath', refusedProof: 'disputed' }, 'proof of refusal'],
    [{ refusedTest: 'warrant', refusedProof: 'disputed' }, 'proof of refusal'],
    [{ refusedTest: 'other', refusedProof: 'admitted' }, 'whether it covers that legal basis'],
    [{ refusedTest: 'other' }, 'whether it covers that legal basis, proof of refusal'],
  ]) {
    const iff = ` if § 3804(c) applies (missing: ${missing})`;
    for (const [id, want] of [
      [1944, ['M', '7', '6 months', '72 hours' + RP + ',' + iff, '$1,000 to $5,000' + iff, '1 to 3 months' + iff]],
      [1947, ['M-1', '9', '5 years', '90 days' + RP + ',' + iff, '$1,500 to $10,000' + iff, '4 to 7 months' + iff]],
      [1951, ['F-3', '13', '7 years', '1 year' + RP + ',' + iff, '$2,500 to $15,000' + iff, '16 to 22 months' + iff]],
    ])
      assert.deepEqual(figures(one(id, facts)), want, id + ' ' + missing);
  }
});
test('beside them stands the whole result of the general impairment line of the same number, and the two never mix', () => {
  for (const [id, want] of [
    /* Probation of 12 months is cut to the maximum of 6. */
    [1944, ['M', '4', 'same', '6 months of probation', '$300', 'Probation only', '6 months']],
    [1945, ['M-1', '7', 'same', '6 months of probation', '$300' + CHILD, 'same', 'same']],
    [1946, ['F-3', '9', 'same', '6 months of probation', '$300', 'same', 'same']],
    [1947, ['M', '7', '6 months', '5 days' + RP, '$300 to $2,500', '1 to 3 months', 'same']],
    [1951, ['M-2', '7', '2 years', '10 days' + RP, '$500 to $5,000', '1 to 4 months', 'same']],
    [1956, ['F-3', '9', '7 years', '10 days', '$500 to $5,000', '4 to 7 months', 'same']],
    [1962, ['F-3', '9', '7 years', '10 days', '$500 to $5,000', '4 to 7 months', 'same']],
    [2728, ['M', '7', '6 months', '5 days' + RP, '$300 to $2,500', '1 to 3 months', 'same']],
  ]) {
    const got = beside(one(id));
    /* Where a figure is the same with both results it stands once and has no condition. */
    assert.deepEqual(got, want, String(id));
    assert.doesNotMatch(got.join(' '), /if § 3804\(c\) applies/, String(id));
  }
  /* An accident that hurt somebody: § 3804(b), 48 hours and 30 days. */
  assert.deepEqual(beside(one(1944, { hurt: 'yes' })).slice(0, 5), [
    'M',
    '7',
    'same',
    '48 hours' + RP,
    '$500 to $5,000',
  ]);
  assert.deepEqual(beside(one(1947, { hurt: 'yes' })).slice(0, 5), [
    'M',
    '8',
    '6 months',
    '30 days' + RP,
    '$750 to $5,000',
  ]);
});
test('on every page for the lawyer 72 hours, the fine and the range stand with the condition only, page one of the short report alone too', async () => {
  for (const [prs, figure] of [
    ['0', '72 hours|\\$1,000 to \\$5,000'],
    ['1', '72 hours|\\$1,000 to \\$5,000|1 to 3 months|1–3 RC'],
  ]) {
    const s = make([[1944]], { prs }),
      all = await read(s);
    let seen = 0;
    for (const [name, x] of Object.entries(all))
      for (const kind of ['seen', 'said']) {
        if (CLIENT.test(name)) {
          assert.doesNotMatch(x[kind], /72 hours|\$1,000 to \$5,000|1 to 3 months/, name);
          continue;
        }
        assert.deepEqual(bare(x[kind], figure), [], `${name}, ${kind}, score ${prs}`);
        seen += (x[kind].match(new RegExp(figure, 'g')) || []).length;
      }
    assert.ok(seen > 40, String(seen));
    for (const name of ['Case', 'Court view', 'Charge detail 1', 'Short report', 'Full report'])
      assert.match(
        all[name].seen,
        /72 hours[^.]{0,40} if § 3804\(c\) applies \(missing: which test, proof of refusal\)/,
        name,
      );
    for (const kind of ['short', 'full']) {
      const [first] = await pages(kind, s);
      assert.match(
        first,
        /72 hours, or restrictive probation if § 3804\(c\) applies \(missing: which test, proof of refusal\)/,
        kind,
      );
      assert.match(
        first,
        /With a refusal that § 3804\(c\) does not cover \(§ 3804\(a\)\) OGS 4\. Minimum 6 months of probation\. Fine \$300\./,
        kind,
      );
    }
  }
});
test('the totals of two charges name the charge in the condition, and the other result stands beside each of them', async () => {
  const s = make([[1944], [THEFT]], { prs: '0' }),
    v = M.caseView(s),
    iff = ' if § 3804(c) applies to charge 1 (missing: which test, proof of refusal)',
    said = key => {
      const r = row(v, key);
      return [r.together || r.both, r.apart || r.both].map(flat);
    },
    other = key => {
      const a = (row(v, key).alts || []).find(a => a.id === 'refusal');
      return a && [a.both || a.together, a.both || a.apart].map(flat);
    };
  assert.deepEqual(said('minimum'), ['72 hours' + iff, '72 hours' + iff]);
  assert.deepEqual(other('minimum'), ['6 months of probation', '6 months of probation']);
  /* $5,000 and $15,000, and $300 and $15,000. The theft has no lowest fine. */
  assert.deepEqual(said('fine'), ['$1,000 to $20,000' + iff, '$1,000 to $20,000' + iff]);
  assert.deepEqual(other('fine'), ['$300 to $15,300', '$300 to $15,300']);
  assert.deepEqual(said('maximum'), ['7 years', '7 years and 6 months']);
  assert.equal(other('maximum'), undefined);
  const all = await read(s);
  for (const [name, x] of Object.entries(all))
    if (!CLIENT.test(name))
      /* Written notice of an arrest within 72 hours is another matter. */
      assert.deepEqual(
        bare(x.seen, '(?<!within |not later than )72 hours|\\$1,000 to \\$20,000|\\$1,000 to \\$5,000'),
        [],
        name,
      );
  /* Page one has room for all of it, with the other result. */
  const [first] = await pages('short', s);
  assert.match(first, /Concurrent, ordinary .{0,140}72 hours if § 3804\(c\) applies to charge 1/);
  assert.match(
    first,
    /With a refusal that § 3804\(c\) does not cover \(charge 1, § 3804\(a\)\):? OGS 4\. Minimum 6 months of probation\. Fine \$300 to \$15,300\./,
  );
});
test('a longer minimum on another charge stands without the condition, because it does not rest on the refusal', () => {
  /* § 3804(c)(2)(i) for the highest rate, a second offense: 90 days, from another drive. After an accident the other result of the first charge is jail too, 48 hours, so together the 90 days hold with both. */
  const v = M.caseView(
    make([
      [1944, { event: 'A', hurt: 'yes' }],
      [2034, { event: 'B' }],
    ]),
  );
  assert.match(flat(row(v, 'minimum').together), /^90 days/);
  assert.doesNotMatch(flat(row(v, 'minimum').together), /if § 3804\(c\) applies/);
  assert.match(
    flat(row(v, 'minimum').apart),
    /^90 days and 72 hours.* if § 3804\(c\) applies to charge 1 \(missing: which test, proof of refusal\)/,
  );
});

/* ---- a blood test without a warrant ---- */
test('a blood test without a warrant on a first offense: the whole general impairment line, under the name of the filed count', async () => {
  for (const [id, general, want] of [
    [1944, 1927, ['M', '4', '6 months', '6 months of probation', '$300', '6 months of probation']],
    [1945, 1928, ['M-1', '7', '5 years', '6 months of probation', '$300' + CHILD, '1 to 4 months']],
    [1946, 1929, ['F-3', '9', '7 years', '6 months of probation', '$300', '4 to 7 months']],
  ]) {
    const v = one(id, NONE);
    assert.deepEqual(figures(v), want, String(id));
    assert.deepEqual(figures(v), figures(one(general)), String(id));
    assert.match(v.row.entry.desc, /refused testing/, String(id));
    assert.equal(v.row.pog, one(general).row.pog);
    assert.equal(beside(v), null, String(id));
    assert.match(v.min.cite, /3804\(a\)\(1\)/, String(id));
  }
  const s = make([[1944, NONE]], { prs: '0' }),
    all = await read(s);
  for (const [name, x] of Object.entries(all)) {
    assert.doesNotMatch(x.seen + x.said, /(?<!within )72 hours|\$1,000 to \$5,000|if § 3804\(c\) applies/, name);
    if (/^(Case|Court view|Charge detail 1|Short report|Full report)$/.test(name)) {
      assert.match(x.seen, /refused testing \(1st offense\)/, name);
      assert.match(x.seen, /6 months of probation/, name);
    }
  }
  /* Why the figures are not those of the line, and what an accident would bring. */
  for (const name of ['Court view', 'Charge detail 1', 'Full report'])
    assert.match(
      all[name].seen,
      /You answered that the blood test had no warrant\. Section 3804\(c\) does not cover that refusal, so the general impairment penalty is used: 6 months of probation and a fine of \$300\. The gravity score is 4, from the line for general impairment\. The charge keeps its name\. If an accident injured or killed anyone, or damaged property, § 3804\(b\) sets a higher minimum and fine\./,
      name,
    );
  assert.match(all['Client report'].seen, /Shortest sentence the law requires 6 months of probation/);
});
test('after an accident that hurt somebody no page leads with probation: § 3804(b)(1) sets 48 hours', async () => {
  const v = one(1944, { ...NONE, hurt: 'yes' });
  assert.deepEqual(figures(v).slice(0, 5), ['M', '7', '6 months', '48 hours' + RP, '$500 to $5,000']);
  const said = await everywhere(make([[1944, { ...NONE, hurt: 'yes' }]], { prs: '0' }));
  nowhere(said, /6 months of probation|(?<!within )72 hours|\$1,000 to \$5,000/, 'an accident that hurt somebody');
  for (const k of ['short', 'full', 'client']) assert.match(said[k], /48 hours/, k);
});
test('from the second offense on, only the minimum and the fine change; the grade, the maximum and the score stay as filed, and the whole general line stands beside them', () => {
  for (const [id, want, other] of [
    [
      1947,
      ['M-1', '9', '5 years', '5 days' + RP, '$300 to $2,500', '4 to 7 months'],
      ['M', '7', '6 months', '1 to 3 months'],
    ],
    [
      1948,
      ['M-1', '9', '5 years', '5 days' + RP, '$300 to $2,500' + CHILD, '4 to 7 months'],
      ['M-1', '7', 'same', '1 to 4 months'],
    ],
    /* This row once asked for “2 to 5 months” alone. The general line, 1932, is one of those with two printed scores, and neither is adopted, so the result has both ranges: 2 to 5 months at 8 and 4 to 7 at 9. */
    [1949, ['M-1', '9', '5 years'], ['M-1', '8', 'same', '2 to 5 months with OGS 8, or 4 to 7 months with OGS 9']],
    /* The same grade and the same score on both lines, so nothing is open. */
    [1950, ['F-3', '9', '7 years', '5 days' + RP, '$300 to $2,500', '4 to 7 months'], null],
    [
      1951,
      ['F-3', '13', '7 years', '10 days' + RP, '$500 to $5,000', '16 to 22 months'],
      ['M-2', '7', '2 years', '1 to 4 months'],
    ],
    [
      1952,
      ['F-3', '13', '7 years', '10 days' + RP, '$500 to $5,000' + CHILD, '16 to 22 months'],
      ['F-3', '9', 'same', '4 to 7 months'],
    ],
    [
      1955,
      ['F-3', '13', '7 years', '10 days' + RP, '$500 to $5,000', '16 to 22 months'],
      ['F-3', '9', 'same', '4 to 7 months'],
    ],
    [
      1956,
      ['F-2', '14', '10 years', '10 days', '$500 to $5,000', '20 to 26 months'],
      ['F-3', '9', '7 years', '4 to 7 months'],
    ],
    [
      1961,
      ['F-2', '15', '10 years', '10 days', '$500 to $5,000', '24 to less than 30 months'],
      ['F-3', '9', '7 years', '4 to 7 months'],
    ],
    [
      2728,
      ['M-1', '9', '5 years', '5 days' + RP, '$300 to $2,500', '4 to 7 months'],
      ['M', '7', '6 months', '1 to 3 months'],
    ],
  ]) {
    const v = one(id, NONE);
    assert.deepEqual(figures(v).slice(0, want.length), want, String(id));
    const b = beside(v);
    assert.deepEqual(b && [b[0], b[1], b[2], b[5]], other, String(id));
    /* The minimum and the fine are the general ones already. */
    if (b) assert.deepEqual([b[3], b[4]], ['same', 'same'], String(id));
    assert.doesNotMatch(figures(v).join(' '), /if § 3804\(c\)/, String(id));
    /* This test once asked every one of these lines for the words on a grade that may fall. On 1948, 1949, 1952 and 1955 the general line has the grade of the filed one: the passenger under 18, or an earlier § 3735 conviction, sets it by itself. Only the score is open there. */
    if (other)
      assert.match(
        notes(v),
        other[0] === want[0]
          ? /The gravity score stays as filed\. Counsel must decide whether it falls too\. The grade is the same either way\./
          : /The grade, the maximum and the gravity score stay as filed\. Counsel must decide whether they fall too, § 3803\./,
        String(id),
      );
  }
  /* § 3804(b)(2) after an accident that hurt somebody. */
  assert.deepEqual(figures(one(1947, { ...NONE, hurt: 'yes' })).slice(0, 5), [
    'M-1',
    '9',
    '5 years',
    '30 days' + RP,
    '$750 to $5,000',
  ]);
});
test('a second offense without a warrant: no page has the 90 days or the fine of § 3804(c)(2), and each page for the lawyer has both scores', async () => {
  const said = await everywhere(make([[1947, NONE]]));
  nowhere(
    Object.fromEntries(Object.entries(said).filter(([k]) => k !== 'rules')),
    /(?:minimum|at least|requires) 90 days|\$1,500 to \$10,000/i,
    'the penalty of § 3804(c)(2)',
  );
  for (const k of ['short', 'full']) {
    assert.match(said[k], /5 days/, k);
    assert.match(said[k], /With a grade and a score that fall with the penalty \(§ 3804\(a\)\) M, OGS 7/, k);
  }
});
test('the two lines for a refusal after a diversion: July 19 and July 20, 2026', () => {
  /* Act 36 of 2026, § 12(2): ungraded with 6 months through July 19, a first-degree misdemeanor from July 20. A score of 9 has 4 to 7 months, and half of 6 months is 3. */
  const old = { dates: { offense: '2026-07-19' } },
    now = { dates: { offense: '2026-07-20' } };
  assert.deepEqual(figures(one(2726, NONE, old)), ['M', '9', '6 months', '5 days' + RP, '$300 to $2,500', '3 months']);
  assert.deepEqual(figures(one(2728, NONE, now)), [
    'M-1',
    '9',
    '5 years',
    '5 days' + RP,
    '$300 to $2,500',
    '4 to 7 months',
  ]);
  /* No statute names a highest fine for an ungraded DUI, so § 3804(c)(2)(ii) has the lowest one alone. */
  assert.deepEqual(figures(one(2726, BREATH, old)).slice(2, 5), ['6 months', '90 days' + RP, 'At least $1,500']);
  assert.deepEqual(figures(one(2726, {}, old)).slice(2, 5), [
    '6 months',
    '90 days' + RP + ',' + IF,
    'At least $1,500' + IF,
  ]);
  for (const v of [one(2726, NONE, old), one(2728, NONE, now)]) assert.deepEqual(beside(v).slice(0, 2), ['M', '7']);
});

/* ---- the client ---- */
test('the client sheet has no floor, no fine and no range while it is open, and says what it depends on; the maximum stays', async () => {
  const WHY =
      'Not settled yet. It depends on the test you are said to have refused and on what is proved. Your lawyer is checking this.',
    LATER = 'Not settled yet. Your lawyer is checking this.';
  assert.deepEqual([plain.figures.refused.why, plain.figures.refused.short], [WHY, LATER]);
  for (const [id, max, never] of [
    [1944, '6 months', /72 hours|\$1,000 to \$5,000|\$300|1 to 3 months|6 months of probation/],
    [1947, '5 years', /90 days|\$1,500 to \$10,000|\$300|4 to 7 months|1 to 3 months/],
    [1951, '7 years', /requires 1 year|\$2,500 to \$15,000|\$500 to \$5,000|16 to 22 months|1 to 4 months/],
  ]) {
    const l = await pages('client', make([[id]])),
      t = l.join(' ');
    assert.doesNotMatch(l[0], never, String(id));
    assert.doesNotMatch(t.replace(/within 72 hours/g, ''), never, String(id));
    assert.ok(l[0].includes('Shortest sentence the law requires ' + WHY), String(id));
    assert.ok(l[0].includes('Guideline range for the minimum ' + LATER), String(id));
    assert.ok(l[0].includes('Fine ' + LATER), String(id));
    assert.match(l[0], new RegExp(`ongest sentence(?: the law allows)? ${max}`), String(id));
  }
});
test('the client sheet without a warrant: the general figures on a first offense; the general minimum and fine, the filed maximum and no range on a later one', async () => {
  const [first] = await pages('client', make([[1944, NONE]], { prs: '0' }));
  assert.match(
    first,
    /Longest sentence the law allows 6 months Shortest sentence the law requires 6 months of probation Probation in the guidelines 6 months Fine \$300/,
  );
  assert.doesNotMatch(first, /Not settled yet/);
  /* An earlier DUI that came after a diversion program would raise the maximum to 7 years, § 3803, so the 5 years carry the name of the ordinary one. */
  const [later] = await pages('client', make([[1947, NONE]]));
  assert.match(
    later,
    /Ordinary longest sentence 5 years Could be longer if an earlier DUI case counts\. Shortest sentence the law requires 5 days Guideline range for the minimum Not settled yet\. Your lawyer is checking this\. (?:Ordinary f|F)ine \$300 to \$2,500/,
  );
  assert.doesNotMatch(later, /4 to 7 months|1 to 3 months|90 days/);
});
test('an offer with the answers beside a charge without them: each side has its own words, for the lawyer and for the client', async () => {
  const s = make([[1944]], { prs: '0', offer: [{ ...charge(1944, { dw: 'no', ...BREATH }), uid: 'o1' }] }),
    f = Object.fromEntries(M.compareView(s).figures.map(f => [f.key, f])),
    text = x => flat([x.one || x.both || [x.together, x.apart].join(' ')].join(' '));
  assert.match(text(f.minimum.a), /^72 hours.* if § 3804\(c\) applies \(missing: which test, proof of refusal\)/);
  assert.match(text(f.minimum.b), /^72 hours/);
  assert.doesNotMatch(text(f.minimum.b), /if § 3804/);
  const said = await everywhere({ ...s, side: 'offer' });
  assert.match(said.client, /Not settled yet\. It depends on the test you are said to have refused/);
  for (const k of ['short', 'full']) assert.match(said[k], /72 hours if § 3804\(c\) applies/, k);
});

/* ---- the license ---- */
test('what a refusal does to the license stays in every state, and the first-offense exceptions are never said to fit a person who refused', async () => {
  const STAY = ['lic-dui-refusal', 'cdl-refusal', 'lic-dui-12-first', 'interlock-required'],
    of = v => Object.fromEntries(v.consequences.map(m => [m.rule.id, m]));
  for (const facts of [BREATH, {}, { refusedTest: 'other', refusedProof: 'found' }, NONE]) {
    const state = make([[1944, facts]], { profile: { cdl: true } }),
      on = of(M.caseView(state)),
      what = JSON.stringify(facts);
    for (const id of STAY) assert.ok(on[id], `${id} ${what}`);
    for (const id of ['lic-dui-first-general', 'interlock-first-general']) assert.ok(!on[id], `${id} ${what}`);
    const said = await everywhere(state);
    nowhere(said, /with no test refusal|does not suspend your license|no interlock/i, what);
    if (facts === BREATH) continue;
    for (const id of ['lic-dui-12-first', 'interlock-required'])
      assert.equal(on[id].status, 'depends', `${id} ${what}`);
    assert.match(said.full, /Whether it covers a refusal that § 3804\(c\) does not cover is not settled\./, what);
    assert.ok(said.client.includes(flat(plain.refused['lic-dui-12-first'].say)), what);
    /* What it says is open, too: the first sentence after it names the exception. */
    const { say, more } = plain.refused['interlock-required'];
    assert.match(more[0], /not settled whether it covers someone who is said to have refused a test/);
    for (const t of [say, more[0]]) assert.ok(said.client.includes(flat(t)), what);
  }
});

/* ---- answers, checks at the plea and stored cases ---- */
test('a changed answer about the test or the refusal opens the checks at the plea again', () => {
  const s = make([[1944, BREATH]], {
    dates: { offense: DAY, hearing: '2026-12-31', sentencing: '' },
    checks: {},
    past: [],
    events: [],
  });
  Checks.mark(s, 'charged', 'plea|basis', 'A factual basis for the plea');
  const count = c => Object.keys(Checks.marksOf(c, 'charged')).length;
  assert.equal(count(s), 1);
  for (const f of [
    { refusedTest: 'none' },
    { refusedTest: 'warrant' },
    { refusedProof: 'disputed' },
    { refusedProof: 'found' },
  ]) {
    const c = structuredClone(s);
    c.charges[0].facts = M.withAnswers(c.charges[0].facts, f);
    Checks.renew(c, s);
    assert.equal(count(c), 0, JSON.stringify(f));
    assert.deepEqual(
      c.past.map(x => x.why),
      [['facts']],
    );
  }
  const same = structuredClone(s);
  Checks.renew(same, s);
  assert.equal(count(same), 1);
  /* An admission is about one test. It does not go over to another one. */
  assert.equal(M.withAnswers(BREATH, { refusedTest: 'warrant' }).refusedProof, '');
  assert.equal(M.withAnswers(BREATH, { refusedTest: 'breath' }).refusedProof, 'admitted');
});
test('the line under a new answer has the old and the new figures, each with its own condition', () => {
  const HALF = ' if § 3804(c) applies (missing: proof of refusal)',
    line = (from, to) => Changed.moved(Changed.answerOf(one(1944, from)), Changed.answerOf(one(1944, to))).map(flat),
    BY = { refusedTest: 'breath' };
  /* The test is known, the proof is not: the same figures, and one fact less is missing. */
  let l = line({}, BY);
  assert.ok(l.includes(`1–3 months${IF} → 1–3 months${HALF}`), l.join(' | '));
  assert.ok(l.includes(`Fine: $1,000 to $5,000${IF} → $1,000 to $5,000${HALF}`), l.join(' | '));
  /* No warrant: gravity score 7 to 4, and the general figures. */
  l = line(BY, NONE);
  for (const t of [
    'OGS 7 → 4',
    `1–3 months${HALF} → 6 months of probation`,
    `Mandatory minimum: 72 hours${HALF}, or 6 months of probation under § 3804(a) → 6 months of probation`,
    `Fine: $1,000 to $5,000${HALF} → $300`,
  ])
    assert.ok(l.includes(t), `${t}: ${l.join(' | ')}`);
});
test('a stored case without the answers opens as it was stored, and its figures read as open', () => {
  const s = make([[1944]], { id: 'old', label: 'A made-up case', updated: 5 });
  for (const k of ['refusedTest', 'refusedProof']) delete s.charges[0].facts[k];
  const kept = structuredClone(s.charges[0].facts),
    c = Saved.unpack(JSON.parse(JSON.stringify(Saved.pack(s))), caseOf([])),
    v = M.caseView(c);
  for (const [k, x] of Object.entries(kept)) assert.deepEqual(c.charges[0].facts[k], x, k);
  assert.ok(!c.charges[0].facts.refusedTest && !c.charges[0].facts.refusedProof, 'nothing is answered for the lawyer');
  assert.equal(flat(v.views[0].min.text), '72 hours' + RP + ',' + IF);
  assert.equal(v.views[0].row.refusal.state, 'open');
});
test('what a reader of the figures gets names the condition as its own field', () => {
  const o = outcome(one(1944)),
    f = o.ordinary || o;
  assert.equal(JSON.stringify(o).includes('if § 3804(c) applies (missing: which test, proof of refusal)'), true);
  assert.ok(f);
  assert.equal(JSON.stringify(outcome(one(1944, BREATH))).includes('if § 3804(c) applies'), false);
});

/* ---- what is left as it was ---- */
test('the nine boating lines for refused testing are as before: no question, no condition', () => {
  /* 30 Pa.C.S. § 5502(c.3), as the app had it: 72 hours, 90 days, one year. */
  for (const [ids, floor] of [
    [[1794, 1795], '72 hours'],
    [[1796, 1797, 1798], '90 days'],
    [[1799, 1800, 1801, 1802], '1 year'],
  ])
    for (const id of ids)
      for (const facts of [{}, NONE]) {
        const v = one(id, facts);
        assert.ok(flat(v.min.text).startsWith(floor), `${id} ${v.min.text}`);
        assert.doesNotMatch(figures(v).join(' '), /if § 3804/, String(id));
        assert.ok(!v.row.refusal, String(id));
        assert.ok(!v.info.branches.some(b => b.family === 'refusal'), String(id));
      }
});
test('a general impairment line is not touched by an answer that was left on it', () => {
  for (const facts of [{}, BREATH, NONE])
    assert.deepEqual(figures(one(1927, facts)), [
      'M',
      '4',
      '6 months',
      '6 months of probation',
      '$300',
      '6 months of probation',
    ]);
});
test('the client words for a refusal stand beside the rules they belong to', () => {
  const ids = new Set(rules.map(r => r.id));
  for (const [id, e] of Object.entries(plain.refused)) {
    assert.ok(ids.has(id), id);
    assert.ok(e.say.length > 20 && e.topic, id);
  }
});

/* ---- beside other charges ---- */
const crime = (id, convicted, event, more) => ({
    id,
    kind: 'violent',
    how: 'conviction',
    listed: 'yes',
    offense: `${+convicted.slice(0, 4) - 1}-06-01`,
    convicted,
    sentenced: convicted.replace(/-01$/, '-28'),
    confined: 'yes',
    released: `${+convicted.slice(0, 4) + 2}-06-01`,
    event,
    ...more,
  }),
  STRIKES = [crime('p1', '2008-04-01', 'A'), crime('p2', '2016-04-01', 'B', { strike: 'yes' })],
  EARLIER_DUI = { id: 'd1', kind: 'dui', what: 'dui', state: 'pa', offense: '2021-01-10', convicted: '2021-03-10' },
  history = (l, more) => ({
    ...blankHistory(),
    violent: l.some(x => x.kind === 'violent') ? 'some' : 'none',
    sexual: 'none',
    older: 'none',
    dui: l.some(x => x.kind === 'dui') ? 'some' : 'none',
    list: l.map(x => ({ ...x, seen: 'yes' })),
    notice: { violent: 'yes', sexual: 'yes' },
    ...more,
  }),
  onCharge = n => ` if § 3804(c) applies to charge ${n} (missing: which test, proof of refusal)`,
  WHY = n =>
    `Not settled yet. It depends on the test you are said to have refused (charge ${n}) and on what is proved. Your lawyer is checking this.`,
  totals = (v, key) => {
    const r = row(v, key);
    return r && [flat(r.both || r.together), flat(r.both || r.apart)];
  },
  /* The results that stand beside the totals for a refusal that is not covered. */
  others = v =>
    v.totals.rows
      .flatMap(r => M.altsOf(v.totals, r.key).filter(a => a.family === 'refusal'))
      .map(a => flat(M.altName(a)));
/* The minimum at the same time comes from the other charge alone:
   2107, § 3802(d)(2), a first offense: 72 hours, § 3804(c)(1). 262, § 3123(a)(7): 10 years, § 9718(a)(1). 2034, § 3802(c), a second offense: 90 days, § 3804(c)(2). 2031, § 3802(c), a first offense: 72 hours.
   The refused charge adds its 72 hours to the sum alone, and only if § 3804(c) covers the refusal. Without it 6 months of probation are added, § 3804(a)(1), and that is no other jail term. */
const FIRM = [
  [
    'another count of the same drive',
    [
      [1944, { event: 'A' }],
      [2107, { event: 'A' }],
    ],
    '1',
    '72 hours',
    '144 hours',
  ],
  ['a crime against a child', [[1944], [262]], '0', '10 years', '10 years and 72 hours'],
  [
    'a second offense, another drive',
    [
      [1944, { event: 'A' }],
      [2034, { event: 'B' }],
    ],
    '0',
    '90 days',
    '90 days and 72 hours',
  ],
  [
    'a first offense, another drive',
    [
      [1944, { event: 'A' }],
      [2031, { event: 'B' }],
    ],
    '1',
    '72 hours',
    '144 hours',
  ],
];
test('a minimum of another charge is firm although the other result of the refusal adds probation to it, on the client sheet too', async () => {
  for (const [what, l, prs, together, apart] of FIRM) {
    const s = make(l, { prs });
    assert.deepEqual(totals(M.caseView(s), 'minimum'), [together, apart + onCharge(1)], what);
    const [first] = await pages('client', s);
    assert.ok(first.includes(`Shortest sentence the law requires ${together} ${WHY(1)}`), `${what}: ${first}`);
  }
  /* § 9714(a)(2) and § 9718.2(a)(1) bring 25 years on the crime against a child, whatever the refusal proves. */
  const v = M.caseView(make(FIRM[1][1], { prs: '0' })),
    more = M.altsOf(v.totals, 'minimum').filter(a => /^25 years/.test(flat(a.together || '')));
  assert.equal(more.length, 2);
  for (const a of more)
    assert.deepEqual([flat(a.together), flat(a.apart)], ['25 years', '25 years and 72 hours' + onCharge(1)], a.id);
  const said = await everywhere(make(FIRM[1][1], { prs: '0' }));
  nowhere(
    Object.fromEntries(Object.entries(said).filter(([k]) => k !== 'rules')),
    /(?:10|25) years if § 3804\(c\)/,
    'a minimum that does not rest on the refusal',
  );
});
test('the 25 years of a third strike stay on every page of the client, and only the sum is open', async () => {
  /* Robbery and aggravated assault of one event with two earlier crimes of violence, § 9714(a)(2): one term of 25 years. The refused DUI is another event. */
  const COUNTS = [
      [412, { gainStatus: 'none', event: 'E' }],
      [98, { victimAge: '30', defendantAge: '30', event: 'E' }],
      [1944, { event: 'F' }],
    ],
    SHORT = 'Not settled yet. Your lawyer is checking this.';
  for (const [what, more] of [
    ['entered', {}],
    ['ruled', { ruling: { violent: 'two', sexual: '' }, covers: { violent: ['c1', 'c2'] } }],
  ]) {
    const s = make(COUNTS, {
        prs: '4',
        history: history(STRIKES, more),
        offer: [
          { ...charge(98, { dw: 'no', victimAge: '30', defendantAge: '30', event: 'E' }), uid: 'o1' },
          { ...charge(1944, { dw: 'no', event: 'F', ...NONE }), uid: 'o2' },
        ],
      }),
      a = M.altsOf(M.caseView(s).totals, 'minimum').find(a => a.id === 'violent-two');
    assert.equal(flat(a.together), '25 years', what);
    assert.match(flat(a.apart), / if § 3804\(c\) applies to charge 3 /, what);
    const l = await pages('client', s),
      sheet = l.join(' ');
    assert.ok(l[0].includes(`Shortest sentence the law requires 25 years ${SHORT}`), `${what}: ${l[0]}`);
    assert.match(l[0], /25 years is the least the law requires, not the time you would serve\./, what);
    /* The table with the offer: the 25 years stand on both sides, so they do not look like something that the offer brings. */
    const table = sheet.slice(sheet.indexOf('What the offer changes'));
    if (what === 'entered')
      assert.ok(
        table.includes(
          `25 years if the sentences run at the same time. If they run one after another: ${SHORT.replace('N', 'n')}`,
        ),
        table.slice(0, 3000),
      );
    else assert.match(table, /Shortest sentence the law requires 25 years if they run at the same time\. If they run/);
  }
  /* § 9714(a)(1): one strike, 10 years, with the refused DUI beside it. */
  const one = M.caseView(
      make(
        COUNTS.filter((_, i) => i !== 1),
        { prs: '3', history: history(STRIKES.slice(0, 1)) },
      ),
    ),
    a = M.altsOf(one.totals, 'minimum').find(a => a.id === 'violent-one');
  assert.deepEqual([flat(a.together), flat(a.apart)], ['10 years', '10 years and 72 hours' + onCharge(2)]);
});
test('two counts of one drive: a refused § 3802(a)(1) count and one that stands whatever the refusal proves come to the same in both orders', async () => {
  /* § 3802(c): 90 days, $1,500 to $10,000 and 5 years for a second offense, 4 to 7 months at gravity score 9. 72 hours, $1,000 to $5,000 and 6 months for a first one, 1 to 4 months at 7, cut to 1 to 3. */
  for (const [refused, highest, want, o] of [
    [1947, 2034, ['90 days', '5 years', '$1,500 to $10,000', '4 to 7 months'], { history: history([EARLIER_DUI]) }],
    [1944, 2031, ['72 hours', '6 months', '$1,000 to $5,000', '1 to 3 months'], { history: history([]) }],
  ])
    for (const ids of [
      [refused, highest],
      [highest, refused],
    ]) {
      const s = make(
          ids.map(id => [id, { event: 'A' }]),
          o,
        ),
        v = M.caseView(s),
        what = ids.join(' and ');
      assert.deepEqual(
        ['minimum', 'maximum', 'fine', 'range'].map(k => totals(v, k)[0]),
        want,
        what,
      );
      assert.deepEqual(others(v), [], what);
      /* The client reads the figures of that count, and that the refusal is still open for the other one. */
      const [first] = await pages('client', s);
      assert.ok(first.includes(`Shortest sentence the law requires ${want[0]}`), `${what}: ${first}`);
      assert.ok(first.includes(`what it means for charge ${ids.indexOf(refused) + 1}`), what);
      if (refused === 1947) continue;
      const said = await everywhere(s);
      for (const k of ['short', 'full']) assert.match(said[k], /what the refused test proves/, `${k} ${what}`);
    }
});
test('where the refused count is the graver one of the drive, the result for a refusal that is not covered asks again which count then leads', async () => {
  /* 2014, § 3802(b), a first offense: 48 hours and $500 to $5,000, § 3804(b)(1). It gives way to 72 hours, and it is graver than 6 months of probation and $300. */
  for (const ids of [
    [1944, 2014],
    [2014, 1944],
  ]) {
    const n = ids.indexOf(1944) + 1,
      s = make(
        ids.map(id => [id, { event: 'A' }]),
        { history: history([]) },
      ),
      v = M.caseView(s),
      name = `With a refusal that § 3804(c) does not cover (charge ${n}, § 3804(a)), and charge ${
        3 - n
      } counted instead`,
      of = key => {
        const a = M.altsOf(v.totals, key).find(a => a.family === 'refusal');
        return a && [flat(M.altName(a)), flat(a.both || a.together)];
      };
    assert.deepEqual(totals(v, 'minimum')[0], '72 hours' + onCharge(n), name);
    assert.deepEqual(of('minimum'), [name, '48 hours'], name);
    assert.deepEqual(of('fine'), [name, '$500 to $5,000'], name);
    /* 6 months and 1 to 3 months either way. */
    assert.deepEqual([of('maximum'), of('range'), of('probation')], [undefined, undefined, undefined], name);
  }
  const said = await everywhere(
    make(
      [1944, 2014].map(id => [id, { event: 'A' }]),
      { history: history([]) },
    ),
  );
  for (const k of ['short', 'full']) {
    assert.match(said[k], /and charge 2 counted instead:? Minimum 48 hours\. Fine \$500 to \$5,000\./, k);
    assert.doesNotMatch(said[k], /counted instead[^.]{0,40}(?:6 months of probation|\$300)/, k);
  }
});

/* A result by its name: [at the same time, one after another], without the same time in years. */
const otherResult = (v, key, name) => {
  const a = M.altsOf(v.totals, key).find(a => flat(M.altName(a)).startsWith(name));
  return a && [a.both || a.together, a.both || a.apart].map(t => flat(t).replace(/ \((?!missing)[^()]*\)/g, ''));
};
test('one result for two orders of sentencing has its condition whichever charge was entered first', async () => {
  /* § 3802(a)(1) with a refused test and § 3802(c), two first offenses. Whichever is sentenced second counts the first one: 90 days, § 3804(c)(2), an M-1, and gravity score 9, so 4 to 7 months at 1 and 3 to 6 at 0. The first one adds 72 hours, and 1 to 3 months at 1. The figures are the same in both orders, but in one of them the 90 days are those of the refused charge, which has 5 days and score 7 where § 3804(c) does not cover the refusal. */
  const NAME = 'With one of charges 1 and 2 as an earlier offense for the other';
  for (const highest of [2031, 2050])
    for (const ids of [
      [1944, highest],
      [highest, 1944],
    ]) {
      const n = ids.indexOf(1944) + 1,
        what = ids.join(' and '),
        of = (prs, key) =>
          otherResult(
            M.caseView(
              make(
                ids.map(id => [id]),
                { prs },
              ),
            ),
            key,
            NAME,
          );
      assert.deepEqual(
        of('1', 'minimum'),
        ['90 days', '90 days and 72 hours'].map(t => t + onCharge(n)),
        what,
      );
      assert.deepEqual(
        of('1', 'range'),
        ['4 to 7 months', '5 to 10 months'].map(t => t + onCharge(n)),
        what,
      );
      assert.deepEqual(
        of('0', 'range'),
        ['3 to 6 months', '3 months and 72 hours to 6 months and 72 hours or more'].map(t => t + onCharge(n)),
        what,
      );
      /* The maximum goes by the number of offenses, § 3803, so it has no condition. */
      assert.deepEqual(of('1', 'maximum'), ['5 years', '5 years and 6 months'], what);
    }
  const said = await everywhere(make([[2031], [1944]]));
  for (const k of ['short', 'full'])
    assert.ok(
      said[k].includes(
        `${NAME} Concurrent 4 to 7 months${onCharge(2)} 90 days${onCharge(2)} 5 years $2,500 to $15,000${onCharge(2)}`,
      ),
      k,
    );
});
test('an order in which the refused charge comes first keeps the minimum of the other one without a condition', () => {
  /* § 3802(a)(1), general impairment, as the second offense: 5 days, § 3804(a)(2), an M-2 at gravity score 7, so 1 to 3 months at 1. The refused first offense adds 72 hours and 1 to 3 months. The other way round the refused charge has the 90 days and 4 to 7 months, and the general one 6 months of probation. */
  for (const ids of [
    [1927, 1944],
    [1944, 1927],
  ]) {
    const n = ids.indexOf(1944) + 1,
      v = M.caseView(make(ids.map(id => [id]))),
      of = (key, first) => otherResult(v, key, `With charge ${first} as an earlier offense for charge ${3 - first}`);
    assert.deepEqual(of('minimum', n), ['5 days', '5 days and 72 hours' + onCharge(n)]);
    assert.deepEqual(of('range', n), ['1 to 3 months', '2 to 6 months' + onCharge(n)]);
    assert.deepEqual(
      of('minimum', 3 - n),
      ['90 days, and 6 months of probation', '90 days, and 6 months of probation'].map(t => t + onCharge(n)),
    );
    assert.deepEqual(
      of('range', 3 - n),
      ['4 to 7 months', '4 to 7 months'].map(t => t + onCharge(n)),
    );
  }
});
test('beside an offer no probation has the condition too, where it rests on § 3804(c)', async () => {
  /* At 0 the refused first offense is 72 hours or more. Without § 3804(c) it is gravity score 4: 6 months of probation, as the charge of the offer is. */
  const against = facts => make([[1944, facts]], { prs: '0', offer: [{ ...charge(1927, { dw: 'no' }), uid: 'o1' }] }),
    of = s => M.compareView(s).figures.find(f => f.key === 'probation'),
    PLACE = 'Probation in the guideline ranges ';
  assert.deepEqual([of(against({})).a.one, of(against({})).b.one], ['None' + IF, '6 months']);
  assert.deepEqual([of(against(BREATH)).a.one, of(against(BREATH)).b.one], ['None', '6 months']);
  const [open, settled] = [await everywhere(against({})), await everywhere(against(BREATH))];
  for (const k of ['short', 'full']) {
    assert.ok(open[k].includes(PLACE + 'None' + IF), k);
    assert.ok(settled[k].includes(PLACE + 'None 6 months'), k);
  }
  const shown = s => flat(app.screen('Compare', s, { tab: 'case' }, { c: s, onClose() {} }).seen.join(' '));
  assert.ok(shown(against({})).includes('None' + IF));
  assert.ok(!shown(against(BREATH)).includes('None if'));
});

/* ---- the words of the other result ---- */
test('a general line with two printed scores gives the other result both ranges, and no page for the lawyer adopts one of them', async () => {
  /* The general line of 1949 is 1932: gravity score 8 as the Commission corrected it, 9 in the printed Code. Score 1: 2 to 5 months and 4 to 7 months. */
  const BOTH = '2 to 5 months with OGS 8, or 4 to 7 months with OGS 9',
    NOTE =
      'Two gravity scores are printed for the line for general impairment. OGS 8 is the Commission correction, and OGS 9 is the printed Code. Neither is adopted here.';
  for (const facts of [{}, NONE]) {
    const what = JSON.stringify(facts),
      v = one(1949, facts),
      a = M.altsOf(v.solo, 'range').find(a => a.family === 'refusal');
    assert.equal(flat(a.both || a.together).replace(/ \((?!missing)[^()]*\)/g, ''), BOTH, what);
    const said = await read(make([[1949, facts]]));
    for (const k of ['Case', 'Court view', 'Short report', 'Full report']) {
      assert.ok(said[k].seen.includes(NOTE), `${k} ${what}`);
      assert.doesNotMatch(said[k].seen, /2 to 5 months(?! with OGS 8)/, `${k} ${what}`);
    }
  }
  /* After an accident the line beside it has one score. */
  assert.equal(beside(one(1949, { ...NONE, hurt: 'yes' }))[5].includes('OGS'), false);
});
test('the note without a warrant is one whole sentence, and its minimum is the one of the charge', () => {
  for (const id of Object.keys(LINES))
    for (const hurt of ['no', 'yes']) {
      const v = one(+id, { ...NONE, hurt }, { dates: { offense: dayFor(id) } }),
        t = notes(v),
        what = `${id} accident ${hurt}`;
      assert.doesNotMatch(t, /at least At least|\. and a fine|jail[^.]*\. and/i, what);
      const least = flat(v.min.text).replace(RP, '');
      if (!/probation/.test(least))
        assert.ok(
          new RegExp(`penalty[^.]* is used: at least ${least}(?:, including [^,]*,)? and a fine of`).test(t),
          `${what}: ${t}`,
        );
    }
  /* § 3804(a)(2)(i) and (3)(i) with § 3804(c.1)(2) and (3): 5 days and 1 month, 10 days and 6 months. § 3804(b)(4)(i): one year for a fourth offense after an accident. */
  for (const [id, hurt, want] of [
    [
      1949,
      'no',
      'at least 1 month and 5 days, including 1 month for the passenger under 18, and a fine of $300 to $2,500',
    ],
    [
      1954,
      'no',
      'at least 6 months and 10 days, including 6 months for the passenger under 18, and a fine of $500 to $5,000',
    ],
    [1956, 'no', 'at least 10 days and a fine of $500 to $5,000'],
    [1956, 'yes', 'at least 1 year and a fine of'],
  ])
    assert.ok(notes(one(id, { ...NONE, hurt })).includes(want), `${id} ${hurt}: ${notes(one(id, { ...NONE, hurt }))}`);
  /* § 3804(c)(2)(i) with § 3804(c.1)(2): 90 days, and 1 month more. */
  assert.match(
    notes(one(1949, BREATH)),
    /Section 3804\(c\)\(2\) then sets at least 90 days, and § 3804\(c\.1\) adds at least 1 month for the passenger under 18\./,
  );
});
test('no page speaks of a grade that may fall where the grade is the same either way', async () => {
  /* The grades and scores as the list prints them, of the filed line and of the general line. */
  const at = id => list.find(e => +e.id === id),
    ONLY_SCORE = /a score that falls with the penalty|the gravity score falls with the penalty/,
    GRADE = /(?:a grade and a score that|the grade and the gravity score) fall with the penalty|whether they fall too/;
  for (const [id, [general]] of Object.entries(LINES)) {
    const v = one(+id, NONE, { dates: { offense: dayFor(id) } }),
      b = v.info.branches.find(b => b.family === 'refusal');
    if (v.row.refusal.first) continue;
    const [f, g] = [at(+id), at(general)],
      words = [notes(v), b && [b.if, b.unless, b.short, ...(b.needs || [])].join(' ')].join(' ');
    if (f.cls === g.cls) assert.doesNotMatch(words, GRADE, id);
    if (f.cls !== g.cls) assert.match(words, GRADE, id);
    else if (String(f.ogs) !== String(g.ogs)) assert.match(words, ONLY_SCORE, id);
  }
  /* 1948: M-1 both ways, because a passenger under 18 makes it one, § 3803(b)(4.1). Score 9 or 7. */
  const said = await everywhere(make([[1948, NONE]]));
  nowhere(said, GRADE, 'a grade that cannot fall');
  for (const k of ['short', 'full'])
    assert.match(said[k], /With a score that falls with the penalty \(§ 3804\(a\)\)/, k);
});
test('a range of jail alone says on what condition there is no probation beside it', async () => {
  /* Without § 3804(c) the same charge has 6 months of probation at gravity score 4. */
  const v = M.caseView(make([[1944]], { prs: '0' }));
  assert.deepEqual(totals(v, 'probation'), ['None' + IF, 'None' + IF]);
  const said = await read(make([[1944]], { prs: '0' }));
  for (const k of ['Case', 'Court view', 'Before the short report', 'Before the full report'])
    assert.doesNotMatch(said[k].seen, /Probation in the guideline ranges:? None(?! if § 3804\(c\) applies)/, k);
  assert.equal(totals(M.caseView(make([[1944, BREATH]], { prs: '0' })), 'probation'), undefined);
});

/* ---- the license, in the text of the rules ---- */
test('each of the three rules says that the exception is open, and none says beside it that it cannot fit', () => {
  const text = (id, facts, rule) => {
      const m = one(id, facts).consequences.find(m => m.rule.id === rule);
      return m && [flat(m.rule.text), flat(M.needsOf(m))];
    },
    OPEN = 'Whether it covers a refusal that § 3804(c) does not cover is not settled.';
  for (const facts of [{}, NONE])
    for (const [id, rule, says, never] of [
      [
        1944,
        'interlock-required',
        'The first-offense exception covers a person penalized under § 3804(a)(1).',
        'does not fit this line',
      ],
      [
        1944,
        'lic-dui-12-first',
        'The first-offense exemption covers only § 3802(a) cases penalized under § 3804(a).',
        'It does not cover this line',
      ],
      [
        2728,
        'lic-dui-following-diversion-12',
        'The first-offense exemption covers a person penalized under § 3804(a).',
        'cannot apply',
      ],
    ]) {
      const [t, needs] = text(id, facts, rule),
        what = `${rule} ${JSON.stringify(facts)}`;
      assert.ok(t.includes(`${says} ${OPEN}`), `${what}: ${t}`);
      assert.ok(!t.includes(never), what);
      /* One condition cannot ask for both answers. */
      assert.ok(
        !(needs.includes('does not cover the refusal') && needs.includes('§ 3804(c) covers the refusal')),
        needs,
      );
    }
  assert.match(
    text(1944, BREATH, 'interlock-required')[0],
    /does not fit this line because § 3804\(a\)\(1\) does not set the penalty/,
  );
});
test('a plea to a general impairment line does not settle the first-offense exceptions for a person who is said to have refused', async () => {
  const OPEN =
      'The law has an exception for some first DUIs, but it is not settled whether it covers someone who is said to have refused a test.',
    RULES = ['lic-dui-first-general', 'interlock-first-general', 'lic-dui-first-bac', 'interlock-first-bac'],
    on = (s, side) => M.caseView(s, side).consequences.filter(m => RULES.includes(m.rule.id)),
    offer = (id, facts) => [{ ...charge(id, { dw: 'no', ...facts }), uid: 'o1' }];
  /* 1927: general impairment. 1997: a level of 0.08% to under 0.10%. Both are § 3802(a), first offense, § 3804(a)(1). */
  for (const [id, facts] of [
    [1927, {}],
    [1927, BREATH],
    [1927, NONE],
    [1997, {}],
  ]) {
    const s = { ...make([[1944, facts]], { prs: '0' }), offer: offer(id) },
      l = on(s, 'offer'),
      what = `${id} ${JSON.stringify(facts)}`;
    assert.equal(l.length, 2, what);
    for (const m of l) {
      assert.equal(m.status, 'depends', what);
      assert.match(flat(m.rule.text), /Whether the exe?m?c?e?ption then fits is not settled\.$/, what);
      assert.match(
        flat(M.needsOf(m)),
        /also covers a person who is said to have refused a test, which is not settled$/,
        what,
      );
      assert.doesNotMatch(flat(m.rule.title), /^No /, what);
    }
  }
  const s = { ...make([[1944]], { prs: '0' }), offer: offer(1927) },
    said = await everywhere(s),
    offered = await everywhere({ ...s, side: 'offer' });
  for (const [k, x] of [
    ['charged', said],
    ['offer', offered],
  ]) {
    nowhere(x, /with no test refusal|does not suspend your license|if there was no test refusal/i, k);
    nowhere(x, /No interlock for most first|No conviction suspension for a true first/, k);
    /* The whole sentence stands in the table with the offer, too. Cut after “first DUIs” it would read as if the exception fits. */
    assert.ok(x.client.includes(OPEN), k);
    assert.doesNotMatch(x.client, /exception for some first DUIs\.(?! It is not settled)/, k);
  }
  /* 2014, § 3802(b), has a suspension without an exception. What would apply without that offer keeps the open part of its sentence. */
  const high = (await pages('client', { ...s, offer: offer(2014) })).join(' ');
  assert.match(
    high,
    /[Ww]ithout the offer, this could apply: Your license could be suspended for 12 months\. The law has an exception for some first DUIs, but it is not settled/,
  );
  /* Another drive, or no refused test in the case: the rules stay as they are. */
  const apart = { ...make([[1944, { event: 'A' }]], { prs: '0' }), offer: offer(1927, { event: 'B' }) };
  for (const c of [apart, make([[1927]], { prs: '0' })])
    for (const m of on(c, c.offer && c.offer.length ? 'offer' : 'charged'))
      assert.equal(flat(m.rule.title), flat(rules.find(r => r.id === m.rule.id).title));
});

/* ---- the client sheet with several charges ---- */
test('the client reads which charge is open and whole sentences, on the page for all charges and beside an offer', async () => {
  /* 1796 is a boating line for a refused test, 30 Pa.C.S. § 5502(c.3): 90 days, settled. The DUI is the open one. */
  const boat = [1796, { hurt: 'no', passenger: 'none' }],
    dui = [1947, { hurt: 'no', passenger: 'none' }],
    o = { history: history([EARLIER_DUI]) },
    OPEN = `90 days if the sentences run at the same time. If they run one after another: ${WHY(2).replace('N', 'n')}`,
    s = { ...make([boat, dui], o), offer: [{ ...charge(1947, { dw: 'no', ...NONE }), uid: 'o1' }] },
    l = await pages('client', s),
    sheet = l.join(' ');
  assert.ok(l[0].includes(`Shortest sentence the law requires 90 days ${WHY(2)}`), l[0]);
  assert.ok(l[0].includes('the test you are said to have refused and what it means for charge 2'), l[0]);
  assert.ok(sheet.includes('Shortest sentence the law requires ' + OPEN), sheet);
  assert.ok(sheet.includes('Shortest sentence the law requires ' + OPEN.replace('the sentences', 'they')), sheet);
  assert.doesNotMatch(sheet, /checking this\. if|\{0\}/);
  const preview =
    (await read(s))['Before the client report, as charged'] || (await read(s))['Before the client report'];
  assert.ok(preview, 'the preview of the client sheet');
  assert.doesNotMatch(preview.seen, /checking this\. consecutive/);
  assert.match(preview.seen, /90 days concurrent\. Consecutive: not settled yet\./);
  /* One charge alone needs no number. */
  const [alone] = await pages('client', make([dui], o));
  assert.ok(alone.includes('what it means for this charge'), alone);
  assert.ok(alone.includes(WHY(1).replace(' (charge 1)', '')), alone);
});
test('no probation in place of jail stands under a minimum that is not settled, and the note of another charge stays', async () => {
  const NOTE = n =>
      `Charge ${n}: probation with strict conditions, such as house arrest, may be allowed instead of jail, if you qualify.`,
    sheet = async (l, o) => (await pages('client', make(l, o))).join(' ');
  /* 595 has no minimum, and the refused DUI has an open one. */
  assert.ok(!(await sheet([[1944], [595]], { prs: '0' })).includes('may be allowed instead of jail'));
  /* The 72 hours of charge 2 are settled, and § 9763(c) allows restrictive probation in their place. */
  const both = await sheet(FIRM[3][1], { prs: '1' });
  assert.ok(both.includes(NOTE(2)), both);
  assert.ok(!both.includes(NOTE(1)) && !both.includes('Charges 1 and 2: probation with strict'), both);
});
test('a total range that is open for two reasons gives the client the one about the prior record score as well', async () => {
  /* 1103, § 6105, where the score as entered still counts the conviction that raised the grade. */
  const gun = [1103, { outRaiser: 'no' }],
    AGAIN = 'Your lawyer must first work out the prior record score for charge 1 again.',
    sheet = (await pages('client', make([gun, [1947]], { prs: '3', history: history([EARLIER_DUI]) }))).join(' '),
    all = sheet.slice(sheet.indexOf('All charges together'));
  assert.ok(all.includes(`What the guidelines suggest Not settled yet. ${AGAIN}`), all.slice(0, 2500));
});
test('the window about changed results names the refusal as a condition and not as a finding', () => {
  const says = facts => flat(Saved.shownBy(make([[1944, facts]], { prs: '0' })).charged.counts[0].says.depends);
  assert.equal(says({}), 'If § 3804(c) does not cover the refusal: at most 6 months');
  assert.equal(says({ hurt: 'yes' }), 'If § 3804(c) does not cover the refusal: at least 48 hours, at most 6 months');
});

/* ---- the line for Driving ---- */
/* Worked out by hand from 75 Pa.C.S. § 3804(e)(2): 18 months where the DUI is a first-degree misdemeanor or a felony (ii), 12 months where it is ungraded or a second-degree misdemeanor (i), and none for an exempt first offense, which has to be penalized under § 3804(a) (iii).
   As filed, a second refusal is an M-1 and a third one an F-3. As general impairment they are an ungraded M and an M-2, § 3803. So a second or a third offense brings 12 or 18 months whatever the refusal proves, and a first one 12 months or none.
   Fleeing, § 3733, brings 12 months of its own, § 1532(b)(3). */
const FLEEING = 2673, // § 3733(a), M-2
  FLEEING_DUI = 2674, // § 3733(a), F-3, while driving under the influence
  INTERLOCK = '1 year of ignition interlock before full license restoration. ',
  EVALUATION = 'CRN alcohol and drug evaluation before sentencing. ',
  COVERED = ', 18 if § 3804(c) covers the refusal',
  STILL = ', depending on what is still open',
  SPARED = ', unless the first-offense exemption fits',
  TERM = '12 or 18-month license suspension',
  AND = (n = '12 or 18') => `, plus 1 more suspension of ${n} months`,
  areaOf = list => M.byArea(list, {}).find(a => a.id === 'driving'),
  driving = (s, side) => flat(areaOf(M.caseView(s, side).consequences).headline);
test('beside the suspension of another count the line for Driving still names the one that the refused DUI brings', async () => {
  const FLED = '12-month license suspension for fleeing';
  for (const [l, prs, says] of [
    [[[1947], [FLEEING]], '1', FLED + AND() + COVERED],
    [[[FLEEING], [1947]], '1', FLED + AND() + COVERED],
    [[[1951], [FLEEING_DUI]], '2', FLED + AND() + COVERED],
    /* Without a warrant nothing settles whether the grade falls with the penalty. */
    [[[1947, NONE], [FLEEING]], '1', FLED + AND() + STILL],
    [[[1944], [FLEEING]], '0', FLED + AND('12') + SPARED],
    [[[1944, NONE], [FLEEING]], '0', FLED + AND('12') + SPARED],
    /* Once the test and the admission are entered, both are sure, and nothing is open. */
    [[[1947, BREATH], [FLEEING]], '1', '18-month license suspension, plus 1 more suspension'],
    [[[1944, BREATH], [FLEEING]], '0', '12-month license suspension, plus 1 more suspension'],
    /* Two drives that are both open, with and without another count. */
    [
      [
        [1947, { event: 'A' }],
        [1947, { event: 'B' }],
      ],
      '1',
      INTERLOCK + TERM + COVERED + ', for each of 2 convictions',
    ],
    [
      [[1947, { event: 'A' }], [1947, { event: 'B' }], [FLEEING]],
      '1',
      `${FLED}, plus 2 more suspensions of 12 or 18 months${COVERED}`,
    ],
    /* § 1532(a)(1), a felony in which a vehicle was essentially involved, turns on that fact. The term of the DUI does not. 1535: 35 P.S. § 780-113(a)(30). 340: 18 Pa.C.S. § 3301. */
    [[[1947], [1535]], '1', INTERLOCK + TERM + COVERED],
    [[[1944], [340]], '0', EVALUATION + '12-month license suspension' + SPARED],
    /* 1763, § 3732: 3 years, § 1532(a.1). Nobody has said how that charge ended. */
    [
      [[1947], [1763, {}, { outcome: 'unknown' }]],
      '1',
      `${INTERLOCK}3-year license suspension, if there is a conviction on charge 2${AND()}${COVERED}`,
    ],
  ])
    assert.equal(driving(make(l, { prs })), says, JSON.stringify(l));
  /* The offer to plead to general impairment, second offense (1930), has 12 months and 12 months. As charged there are 12 or 18 and 12. So the offer adds no suspension, and no page may read as if it did. */
  const s = {
    ...make([[1947], [FLEEING]]),
    offer: make([[1930], [FLEEING]]).charges.map((c, i) => ({ ...c, uid: 'o' + i })),
  };
  assert.equal(driving(s, 'offer'), '12-month license suspension, plus 1 more suspension');
  for (const kind of ['short', 'full']) {
    const t = (await pages(kind, s)).join(' ');
    assert.ok(t.includes(`Driving Applies ${FLED}${AND()}${COVERED}`), kind);
    assert.ok(
      t.includes(
        `Driving Applies. ${FLED}${AND()}${COVERED} Applies. 12-month license suspension, plus 1 more suspension`,
      ),
      kind,
    );
  }
  /* A stored case puts this line in its notice. */
  assert.deepEqual(
    Saved.shownBy(s)
      .charged.areas.find(a => a[0] === 'Driving')
      .slice(1)
      .map(flat),
    ['yes', FLED + AND() + COVERED],
  );
});
test('alone the suspension has both lengths, or its condition, and never stands as settled under “Applies”', async () => {
  for (const [id, prs, facts, says] of [
    [1947, '1', {}, INTERLOCK + TERM + COVERED],
    [1951, '2', {}, INTERLOCK + TERM + COVERED],
    [1947, '1', NONE, INTERLOCK + TERM + STILL],
    [1947, '1', { refusedTest: 'breath', refusedProof: 'disputed' }, INTERLOCK + TERM + COVERED],
    [1944, '0', {}, EVALUATION + '12-month license suspension' + SPARED],
    [1944, '0', NONE, EVALUATION + '12-month license suspension' + SPARED],
    [1947, '1', BREATH, '18-month license suspension'],
    [1944, '0', BREATH, '12-month license suspension'],
    /* After a diversion, § 3802(h)(1): both points are open. */
    [2728, '1', {}, INTERLOCK + TERM + STILL + SPARED],
    /* No refusal: a second offense of § 3802(b), an ungraded M, and an M-1 after a conviction under § 3802(h)(1), § 3803. Nobody has entered the earlier one. */
    [2017, '1', {}, INTERLOCK + TERM + STILL],
  ]) {
    const s = make([[id, facts]], { prs }),
      what = `${id} ${JSON.stringify(facts)}`;
    assert.equal(driving(s), says, what);
    /* The page of the charge and Court view read the rules of the one charge. */
    assert.equal(flat(areaOf(M.caseView(s).views[0].consequences).headline), says, what);
  }
  /* Two counts of one drive: general impairment is sure of its 12 months, and the refused count can still bring 18. */
  for (const l of [
    [[1947], [1930]],
    [[1930], [1947]],
  ]) {
    assert.equal(driving(make(l)), TERM + COVERED, JSON.stringify(l));
    assert.equal(driving(make([...l, [FLEEING]])), TERM + COVERED + ', plus 1 more suspension', JSON.stringify(l));
  }
  const s = make([[1947]]),
    all = await read(s);
  for (const kind of ['short', 'full'])
    assert.ok((await pages(kind, s)).join(' ').includes(`Driving Applies ${INTERLOCK}${TERM}${COVERED}`), kind);
  for (const k of ['Case', 'Court view', 'Charge detail 1'])
    for (const t of [all[k].seen, all[k].said]) assert.ok(t.includes(INTERLOCK + TERM + COVERED), k);
  for (const [k, x] of Object.entries(all))
    for (const t of [x.seen, x.said])
      assert.doesNotMatch(t, /full license restoration\. (?:12|18)-month license suspension/, k);
});
test('the card on a second suspension from one drive does not turn on which count was entered first', () => {
  const card = (l, facts = {}) =>
    M.caseView(make(l.map(id => [id, { event: 'A', ...facts }])))
      .consequences.filter(m => m.rule.id === 'lic-dui-second-count')
      .map(m => [m.status, ...m.each.map(x => `${x.id} because of ${x.by}`)]);
  /* 2110, 2114 and 2107: § 3802(d)(2), a second, a third and a first offense. 1966: a second offense with an accident, whose grade waits for the earlier conviction. */
  for (const [a, b] of [
    [1947, 2110],
    [1947, 1930],
    [1951, 2114],
    [1944, 2107],
    [1966, 2110],
  ])
    for (const facts of [{}, NONE, BREATH])
      for (const l of [
        [a, b],
        [b, a],
      ])
        assert.deepEqual(card(l, facts), [['review', '2 because of 1']], `${l} ${JSON.stringify(facts)}`);
  /* Two drives have a suspension each, and there is no such question. An exempt first offense brings none, so there is nothing to add to. */
  assert.deepEqual(card([1947, 2110], {}).length, 1);
  assert.ok(
    !M.caseView(
      make([
        [1947, { event: 'A' }],
        [2110, { event: 'B' }],
      ]),
    ).consequences.some(m => m.rule.id === 'lic-dui-second-count'),
  );
  assert.deepEqual(card([1927, 2107]), []);
});

test('the other range is not said to rest on a longer maximum where the maximum is the same', () => {
  /* Line 1945, a passenger under 18: M-1 and 5 years with § 3804(c) and without it, 75 Pa.C.S. §§ 3803(b)(5), 3804(c.1), so only the section names the difference. At a score of 0 nothing else differs. */
  const made = make([[1945]], { prs: '0' }),
    v = M.caseView(made).views[0],
    b = v.ranges.find(b => b.family === 'refusal');
  assert.equal(b.maximum, v.info.limit.months);
  assert.equal(flat(M.rangeAltName(b, v)), 'With a refusal that § 3804(c) does not cover (§ 3804(a))');
  assert.match(M.rangeAltName({ ...b, maximum: 84 }, v), /\(longer maximum\)/);
});
