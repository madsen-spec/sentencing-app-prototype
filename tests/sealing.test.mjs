/* A second reading of the record sealing statutes, 18 Pa.C.S. §§ 9102 and 9122.1 to 9122.3, written apart from the rules and held against what the app says about each record in a case. */
import { test, assert, M, mk, list, rules, server, done } from './setup.mjs';
test.after(done);
const C = await server.ssrLoadModule('/src/engine/consequences.mjs'),
  n = x => (x === Infinity ? 1e9 : x ?? -1),
  T = (x, t) => x.title === t,
  on = (x, re) => T(x, '18') && re.test(x.key),
  num = x => parseFloat(x.section);
/* Every line of the listing twice, as charged and as an attempt, with the sealing entries it brings alone. */
const counts = [false, true].flatMap(inchoate =>
  list.map(e => {
    const v = M.charge(mk(e.id, inchoate ? { inchoate } : {}), null),
      s = C.subjectOf(v.row, v.info);
    return {
      name: e.id + (inchoate ? ' attempt' : ''),
      v,
      title: s.title,
      key: s.key,
      section: s.section,
      grade: s.grade,
      max: n(s.max),
      most: n(s.maxMost),
      alone: v.consequences.map(m => m.rule.id).filter(id => id.startsWith('rc-')),
    };
  }),
);
/* The words of the statutes. § 2704 has the penalty for second-degree murder, § 6318(b) sets a floor of a third-degree felony, and some lines of the listing print no grade. */
const drug = x => T(x, '35') && /^780-113(\(|$)/.test(x.key),
  felony = x =>
    ['f-1', 'f-2', 'f-3', 'f', 'murder'].includes(x.grade) ||
    (!x.grade && on(x, /^(2502|2507|2604|2704|6318)/)) ||
    (!x.grade && drug(x) && x.most > 24);
const TIERS = [
  '2901(a.1)',
  '2902(b)',
  '2903(b)',
  '2904',
  '2910',
  '3011(a)(1)',
  '3011(a)(2)',
  '3011(b)',
  '3012',
  '3013',
  '3027(b)',
  '3121',
  '3122.1(a)(2)',
  '3122.1(b)',
  '3123',
  '3124.1',
  '3124.2',
  '3124.3',
  '3125',
  '3126',
  '4302(b)',
  '5902(b.1)',
  '5903(a)(3)(ii)',
  '5903(a)(4)(ii)',
  '5903(a)(5)(ii)',
  '5903(a)(6)',
  '6301(a)(1)(ii)',
  '6312',
  '6318',
  '6320',
  '7507.1',
];
const listed = x =>
  T(x, '18') &&
  ((num(x) >= 2301 && num(x) < 3300) ||
    (num(x) >= 4301 && num(x) < 4400) ||
    (num(x) >= 6101 && num(x) < 6200) ||
    TIERS.some(k => x.key === k || x.key.startsWith(k + '(') || x.key.startsWith(k + 'I')));
const six = x => on(x, /^(3127|3129|4915\.1|4915\.2|5122|5510|5515)(\(|I|$)/),
  never = x => ['f-1', 'murder'].includes(x.grade) || on(x, /^(2502|2704)/) || x.max >= 240,
  fifteen = x => ((felony(x) || x.max >= 84) && listed(x)) || six(x);
const person = x => (felony(x) && !drug(x)) || six(x),
  ends = x => !drug(x) && (x.max >= 60 || person(x) || listed(x) || on(x, /^(5533|6301)(\(|I|$)/)),
  five = x => drug(x) && x.max >= 60;
/* What they say about one record beside the others: whether it can seal automatically, and by petition. Null where the record already has its own bar, or an attempt whose maximum is not settled shows both answers. For a Drug Act record a count of another kind leaves the automatic answer open: § 9122.3(a) names only § 9122.2(a)(1) records, and the last sentence of § 9122.3(b) “shall not apply to a qualifying offense.” */
const PETITION = [
  'rc-felony-petition',
  'rc-misd-petition',
  'rc-petition-only',
  'rc-fifteen',
  'rc-drug-ungraded-petition',
];
function law(r, others) {
  const auto = r.alone.includes('rc-automatic'),
    some = f => others.some(f),
    bar = some(never) ? 'never' : some(fifteen) || r.alone.includes('rc-fifteen') ? '15 years' : 'open';
  if (r.alone.includes('rc-unknown'))
    return ['unknown', others.some(x => never(x) && !drug(x)) && !/^90[123]$/.test(r.key) ? 'never' : 'unknown'];
  if ((!auto && !PETITION.some(id => r.alone.includes(id))) || (auto && r.alone.includes('rc-misd-petition')))
    return null;
  return [
    drug(r)
      ? some(ends)
        ? 'unsettled'
        : !auto
        ? '10 years'
        : some(five)
        ? 'by sentence'
        : 'open'
      : !auto || some(ends)
      ? 'none'
      : some(five)
      ? 'unsettled'
      : 'open',
    bar,
  ];
}
const SAYS = {
  automatic: ['open', 'open'],
  fifteen: ['none', '15 years'],
  unknown: ['unknown', 'unknown'],
  'felony-petition': ['none', 'open'],
  'misd-petition': ['none, 10 years, unsettled', 'open'],
  'petition-only': ['none', 'open'],
  'drug-ungraded-petition': ['10 years, unsettled', 'open'],
  'other-never': ['none', 'never'],
  'other-never-automatic': ['none, unknown', 'never'],
  'other-never-both': ['none', 'never'],
  'other-drug-petition': ['10 years, unsettled', 'never'],
  'other-drug-petition-both': ['unsettled', 'never'],
  'other-drug-twenty': ['unsettled', 'never'],
  'other-drug-twenty-drug': ['by sentence, unsettled', 'never'],
  'other-drug-sentence': ['by sentence', 'open'],
  'other-fifteen': ['none, unsettled', '15 years'],
  'other-fifteen-automatic': ['none', '15 years'],
  'other-petition': ['none', 'open'],
  'other-beside-drug': ['unsettled', 'open'],
  'other-drug-automatic': ['unsettled', 'open, 15 years'],
  'other-drug-same-case': ['unsettled', 'open'],
};
/* A listed misdemeanor can also be a summary offense, 18 Pa.C.S. §§ 2709(c)(1) and 5503(b), and then the app shows the answer for each grade with its condition. The second grade is read here too, since the line for ordinary harassment came (M01). A summary record seals after five years, § 9122.2(a)(3). Another conviction in the same case for an offense punishable by five years or more, or for one that § 9122.3(a) lists, ends that, § 9122.3(b), and beside a Drug Act offense of five years or more it is not settled. */
const SUMMARY = {
    'summary-offense': 'open',
    'other-summary': 'none',
    'other-drug-twenty': 'unsettled',
    'other-beside-drug': 'unsettled',
  },
  summary = others => (others.some(ends) ? 'none' : others.some(five) ? 'unsettled' : 'open');
/* One kind of count is as likely as another, so rare combinations turn up often. */
const kinds = new Map();
for (const x of counts) {
  const k = [x.alone, x.grade, drug, never, fifteen, six, ends, five, person]
    .map(f => (typeof f === 'function' ? f(x) : f))
    .join('|');
  kinds.set(k, [...(kinds.get(k) || []), x]);
}
const K = [...kinds.values()];
let seed = 4242;
const rnd = k => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff), (seed >> 8) % k),
  pick = () => {
    const l = K[rnd(K.length)];
    return l[rnd(l.length)];
  };
test('what a case says about sealing each record agrees with a second reading of the statutes', () => {
  const seen = new Set();
  const lows = new Set();
  let read = 0,
    opened = 0;
  for (let i = 0; i < 4000; i++) {
    const cs = Array.from({ length: 2 + rnd(3) }, pick),
      said = C.together(
        rules,
        cs.map((x, k) => ({ ...x.v, id: k + 1 })),
      );
    cs.forEach((r, k) => {
      const at = cs.map(x => x.name).join(' + ') + ', count ' + (k + 1);
      /* The 10-year automatic path of a Drug Act record has its own entry: a condition alone, and open as soon as a count of another kind that § 9122.3 names stands beside it. */
      const ten = said[k].filter(m => /^rc-drug-(?:felony|ten-unsettled)$/.test(m.rule.id));
      assert.deepEqual(
        ten.map(m => m.rule.id),
        !r.alone.includes('rc-drug-felony')
          ? []
          : [cs.some((x, j) => j !== k && ends(x)) ? 'rc-drug-ten-unsettled' : 'rc-drug-felony'],
        at + ': the 10-year path',
      );
      for (const m of ten.filter(m => m.rule.beside)) {
        opened++;
        assert.ok(m.by.length && m.by.every(q => ends(cs[q - 1])), at + ': the 10-year entry names another count');
      }
      const others = cs.filter((_, j) => j !== k),
        want = law(r, others),
        low = r.alone.includes('rc-summary-offense');
      if (low) {
        const l = said[k].map(m => m.rule.id.slice(3)).filter(id => SUMMARY[id]);
        lows.add(r.name);
        assert.deepEqual(
          l.map(id => SUMMARY[id]),
          l.length ? [summary(others)] : [],
          `${at}: as a summary offense`,
        );
        assert.ok(l.length, at + ' has no answer for the summary offense');
      }
      if (!want) return;
      /* A card for the summary offense alone is not one for the grade on the line. */
      const l = said[k].filter(
        m => SAYS[m.rule.id.slice(3)] && !(low && !r.alone.includes('rc-automatic') && SUMMARY[m.rule.id.slice(3)]),
      );
      read++;
      assert.ok(l.length, at + ' has no answer');
      for (const m of l) {
        const id = m.rule.id.slice(3),
          [auto, bar] = SAYS[id].map(s => s.split(', '));
        seen.add(id);
        assert.ok(
          auto.includes(want[0]) && bar.includes(want[1]),
          `${at}: ${id}, but the statutes give automatic ${want[0]}, petition ${want[1]}`,
        );
        if (!m.rule.beside) continue;
        const by = (m.by || []).map(q => cs[q - 1]);
        /* It names the count that bars a petition, and every count that it names changes something. */
        assert.ok(
          by.length && by.every(x => never(x) || fifteen(x) || ends(x) || five(x) || person(x)),
          `${at}: ${id} names a count that changes nothing`,
        );
        if (want[1] === 'never') assert.ok(by.some(never), `${at}: ${id} does not name the count that bars a petition`);
        if (/both$/.test(id))
          assert.ok(
            by.some(x => ends(x) || person(x)),
            `${at}: ${id} does not name the count that ends automatic sealing`,
          );
      }
    });
  }
  assert.ok(read > 5000, 'only ' + read + ' records read');
  assert.ok(opened > 500, 'only ' + opened + ' records with an open 10-year path');
  assert.ok(lows.size > 4, 'only ' + [...lows].join(', ') + ' read as a summary offense');
  assert.deepEqual(
    Object.keys(SAYS).filter(id => !seen.has(id)),
    [],
    'entries the cases never reached',
  );
});
