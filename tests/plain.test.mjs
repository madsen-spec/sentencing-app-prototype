/* The client summary's own sentences, kept in content/plain.json: one for every rule that can reach that sheet, and no figure the rule does not state. */
import { test, assert, server, M, rules, list, mk, fs, done, RANK } from './setup.mjs';
import { ownLines } from '../src/engine/unlisted.mjs';
test.after(done);
const plain = JSON.parse(fs.readFileSync('content/plain.json')),
  T = await server.ssrLoadModule('/src/app/plain.js'),
  { WORK_FOR_ALL } = T;
const board = T.isBoard,
  entry = T.entryOf;
/* Rules on two areas never print on the sheet: immigration is told as one warning, and the programs belong to the lawyer. */
const reaches = rules.filter(
  r =>
    !['immigration'].includes(r.area) &&
    M.areaOf(r) !== 'sentencing' &&
    (r.area !== 'work' || WORK_FOR_ALL.has(r.subject) || M.FLAG_SUBJECTS.has(r.subject)),
);
/* The three answers about earlier occasions of an exclusion (engine/work.mjs, period). */
const EARLIER = ['none', 'one', 'more'];
const say = e => (typeof e === 'string' ? e : [e.say || '', ...(e.more || [])].join(' ').trim());
/* An entry may add sentences under its first one. Each is held to the same rules. */
const each = l =>
  l.flatMap(([k, e]) => (e && e.more ? [[k, { ...e, more: undefined }], ...e.more.map(t => [k, t])] : [[k, e]]));
const all = [
  ...Object.entries(plain.rules),
  ...Object.entries(plain.boards),
  ...plain.variants.map(v => [v.rules, v.say]),
  ...plain.words.map(([k, t]) => ['word ' + k, t]),
  ...Object.entries(plain.stays).map(([k, t]) => ['stays ' + k, t]),
  ...Object.entries(plain.held).map(([k, e]) => ['held ' + k, e]),
  ...Object.entries(plain.refused).map(([k, e]) => ['refused ' + k, e]),
  ...EARLIER.map(k => ['periods ' + k, plain.periods[k].say]),
];
test('every rule that can reach the client has its sentence, and no sentence is left over', () => {
  assert.deepEqual(
    reaches.filter(r => !entry(r)).map(r => r.id),
    [],
  );
  const ids = new Set(rules.map(r => r.id)),
    titles = new Set(rules.filter(board).map(r => r.title));
  assert.deepEqual(
    Object.keys(plain.rules).filter(id => !ids.has(id)),
    [],
  );
  assert.deepEqual(
    Object.keys(plain.boards).filter(t => !titles.has(t)),
    [],
  );
  all.forEach(([k, e]) => assert.ok(say(e) || e.skip, k + ' says nothing and gives no reason'));
  /* Every variant is the first match for some board rule, and a commission is never called a board. */
  const used = new Set(rules.filter(board).map(T.variantOf));
  plain.variants.forEach((v, i) => assert.ok(used.has(i), 'no rule uses ' + v.rules));
  for (const r of rules.filter(r => /^lic:(navigation|real-estate)$/.test(r.subject)))
    assert.doesNotMatch(entry(r).say, /[Tt]he Board/, r.id);
});
test('each thing a plea does not end has its sentence for the client', () => {
  const own = Object.keys(plain.stays).filter(k => !M.STAYS[k]);
  own.forEach(k => assert.ok(k.endsWith('-pilot') && M.STAYS[k.replace(/-pilot$/, '')], k));
  assert.deepEqual(
    Object.keys(M.STAYS).filter(k => !plain.stays[k]),
    [],
  );
});
test('an answer about earlier occasions takes the place of sentences that the entries really have', () => {
  const { any, apply, none } = plain.periods,
    waits = rules.filter(r => ['care', 'exclusion'].includes(r.metBy)).map(r => [r, entry(r)]);
  assert.ok(waits.length >= 5);
  for (const [r, e] of waits) {
    assert.ok(e.say.includes(none.for), r.id);
    for (const t of [...any, apply]) assert.ok(e.more.includes(t), `${r.id}: ${t}`);
    for (const k of EARLIER) {
      const now = entry({ ...r, earlier: k });
      assert.ok(now.say.includes(plain.periods[k].for), `${r.id}, ${k}`);
      assert.equal(now.more[0], plain.periods[k].say);
      any.forEach(t => assert.ok(!now.more.includes(t), `${r.id}, ${k}: ${t}`));
      assert.equal(now.more.includes(apply), k !== 'more', `${r.id}, ${k}: a ban for life has no day on which to ask`);
    }
  }
});
test('the sentences speak to the client in plain words', () => {
  for (const [k, e] of each(all)) {
    const s = say(e);
    if (!s) continue;
    assert.ok(s.length <= 280, `${k}: ${s.length} characters`);
    assert.match(s, /[.”]$/, k);
    assert.doesNotMatch(
      s,
      /\bthe person\b(?! killed)|\bthe defendant\b|§|Pa\.C\.S|pursuant|inchoate|adjudicat|\bOGS\b|\bPRS\b|\bCRN\b|moral turpitude|infamous|["']/i,
      k,
    );
    assert.ok(!/ARD/.test(s) || /\bARD\b/.test(s), k);
    assert.ok(typeof e === 'string' || !e.weight || e.topic, k + ' has a weight and no topic');
  }
});
const WORDS = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  nine: 9,
  ten: 10,
  twelve: 12,
  fifteen: 15,
  once: 1,
  twice: 2,
};
/* “Triple damages” is three times, and a juvenile is under 18. */
const numbers = s =>
  new Set(
    [
      ...s
        .toLowerCase()
        .replace(/(\d),(\d{3})/g, '$1$2')
        .replace(/\btriple\b/g, 'three')
        .replace(/\bjuvenile\b/g, 'juvenile 18')
        .matchAll(/\b(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|nine|ten|twelve|fifteen|once|twice)\b/g),
    ].map(m => String(WORDS[m[1]] ?? +m[1])),
  );
test('no sentence gives a figure its rule does not state', () => {
  const bad = [];
  for (const r of rules.filter(entry)) {
    const s = say(entry(r));
    if (!s) continue;
    const there = numbers(
      [r.title, r.text, r.needs, ...r.bars.flat(), r.duration, r.relief, r.inchoateNote].filter(Boolean).join(' '),
    );
    /* “one” is also an ordinary word, 36 months are three years, and a year is twelve months. */
    const same = n =>
      there.has(n) || n === '1' || there.has(String(n * 12)) || (n % 12 === 0 && there.has(String(n / 12)));
    const miss = [...numbers(s)].filter(n => !same(n));
    if (miss.length) bad.push(`${r.id}: ${miss.join(', ')} in “${s}”`);
  }
  assert.deepEqual([...new Set(bad)], []);
});

/* Every figure and caution the app can print, read back in the client's words. Terms of art, app directions and statute cites are for the lawyer. */
const FORBIDDEN =
  /Choose|\bthe person\b|defendant|underlying|restrictive|\(RC\)|\bRC\b|\bRS\b|[Rr]estorative|§|Pa\.C\.S|Commonwealth v|Details|uncheck|[Ll]eave out|[Tt]urn on|\btotals\b|Same as|Depends|concurrent|consecutive|undefined|null|NaN|\.\.|\{\d\}/;
const plainly = (said, from) => {
  if (FORBIDDEN.test(said)) throw Error('“' + said + '” from “' + from + '”');
};
test('every figure on every line reads plainly', () => {
  for (const e of list)
    for (const inchoate of [false, true]) {
      const prs = e.id % 3 ? '1' : null,
        x = M.charge(mk(e.id, { inchoate }), prs),
        /* As the sheet gets it: a figure that turns on what a refused test proves has its condition for the lawyer, and “not settled yet” for the client (plain.js, asClient). */
        [v] = T.asClient({ views: [x], live: [x], out: [], totals: null }).views;
      plainly(T.ended(T.tell(v.maxFull)), v.maxFull);
      plainly(T.ended(T.tell(v.fine)), v.fine);
      plainly(T.ended(T.clientRange(v)), v.range ? v.range.words : 'no range, line ' + e.id);
      T.clientMinimum(v).forEach(t => plainly(t, v.min.text));
      if (v.range && v.range.hours) plainly(T.tell(v.range.hours), v.range.hours);
    }
});
let seed = 11;
const rnd = n => {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return (seed >> 8) % n;
};
test('every total, caution and note on 900 random cases reads plainly, and the lists stay whole', () => {
  for (let i = 0; i < 900; i++) {
    const n = 2 + rnd(3),
      v = T.asClient(
        M.caseView({
          prs: rnd(12) ? String(rnd(5)) : null,
          profile: {},
          charges: Array.from({ length: n }, (_, j) => ({
            ...mk(list[rnd(list.length)].id, { inchoate: rnd(5) === 0 }),
            uid: 'a' + j,
          })),
        }),
      );
    if (!v.totals) continue;
    for (const r of v.totals.rows) {
      for (const k of ['both', 'together', 'apart']) if (r[k] && r[k] !== '—') plainly(T.tell(r[k]), r[k]);
      r.gaps.forEach(g => plainly(T.tell(g), g));
    }
    T.clientNotes(v).forEach(t => plainly(t, t));
    const profile =
        i % 3
          ? {}
          : Object.fromEntries([
              ...['gun', 'cdl', 'licensed', 'children', 'elder', 'family', 'publicjob', 'military', 'housing'].map(
                k => [k, true],
              ),
              [
                'boards',
                i % 2
                  ? ['nursing', 'medicine']
                  : ['nursing', 'job:transport', 'job:rideshare', 'job:ems', 'job:banking'],
              ],
            ]),
      { groups, help } = T.clientLines(v, profile),
      all = groups.flatMap(g => g.rows.map(r => g.board + '|' + r.text));
    assert.equal(new Set(all).size, all.length, 'a sentence is printed twice');
    groups.forEach(g => g.rows.forEach(r => assert.ok(['yes', 'depends', 'review'].includes(r.status) && r.text)));
    /* Nothing that reaches the client is lost: every rule on the case is in a group, under what may help, covered by a stronger line, or skipped with a reason. */
    const shown = new Set([...groups.flatMap(g => g.rows), ...help].flatMap(r => r.rules));
    for (const m of v.consequences) {
      const e = T.entryOf(m.rule);
      if (!e || !e.say || shown.has(m.rule.id)) continue;
      if (
        e.topic ||
        (m.area === 'work' && !WORK_FOR_ALL.has(m.rule.subject)) ||
        M.NOT_BY_CONVICTION.has(m.rule.id) ||
        board(m.rule) ||
        M.areaOf(m.rule) === 'sentencing'
      )
        continue;
      assert.fail('left off without a reason: ' + m.rule.id);
    }
  }
});
/* The page is read here from the two whole sheets, line by line and subject by subject, without the app's own comparison. */
test('on random offers every line of the client’s page is true of both sides, and nothing the offer brings is left out', () => {
  const RANKS = ['yes', 'depends', 'review'],
    opens = s => (s.match(/.+?\.”?(?= [A-Z“]|$)/) || [s])[0],
    /* A line that waits for a grade opens with it. It is still known by its own sentence. */
    GRADED =
      /if this is graded (?:above a summary offense|as a (?:summary offense|\w+-degree (?:misdemeanor|felony))(?:(?:, | or )a \w+-degree (?:misdemeanor|felony))*)(, | and )/g,
    strip = s =>
      s
        .replace(/^Charges? [^:]*(?:as filed|of the offer): /, '')
        .toLowerCase()
        .replace(GRADED, (_, j) => (j === ' and ' ? 'if ' : '')),
    one = () => (rnd(10) ? pick(list) : pick(ownLines())).id, // one in ten is an offense the Commission does not list
    pick = l => l[rnd(l.length)],
    power = r => RANK[r.status] * 10 + r.weight,
    seen = { gone: 0, added: 0, other: 0, kept: 0, gapped: 0 };
  for (let i = 0; i < 500; i++) {
    const a = Array.from({ length: 1 + rnd(3) }, one),
      b = rnd(3) ? Array.from({ length: 1 + rnd(2) }, one) : [pick(a), ...(rnd(2) ? [one()] : [])],
      gap = !rnd(8),
      profile = pick([
        {},
        {},
        { children: true, housing: true, family: true },
        { licensed: true, boards: ['nursing'] },
        { gun: true, cdl: true, military: true },
      ]);
    const put = l =>
        l.map((id, j) =>
          id === null
            ? { uid: 'x' + j, spec: { omni: 3 }, facts: M.blankFactsOf(), own: null }
            : { ...mk(id), spec: M.specOf(id), uid: 'c' + j },
        ),
      x = M.compareView({ charges: put(a), offer: put(gap ? [...b, null] : b), prs: '0', side: 'charged', profile }),
      o = T.clientOffer(x, profile),
      what = JSON.stringify([a, b, gap]),
      lasts = new Set(x.lasting);
    const [A, B] = [x.a, x.b].map(v =>
        T.clientLines(v, profile)
          .groups.flatMap(g =>
            g.rows.map(r => ({
              ...r,
              on: (r.own ? g.board : '') + '|' + (r.topic || r.text),
              opens: opens(r.base).toLowerCase(),
            })),
          )
          .filter(r => r.topic !== 'lawsuit' && !r.rules.every(id => M.NOT_BY_CONVICTION.has(id))),
      ),
      record = r => /^(?:rc-(?:felony|misd|other)-never|school-promoting)/.test(r.rules[0]);
    const covered = (r, l) => l.some(q => q.on === r.on && q.status === 'yes' && q.weight > r.weight),
      at = (l, r) => l.filter(q => q.on === r.on && q.opens === r.opens),
      best = l => [...l].sort((p, q) => power(q) - power(p)),
      of = (l, t) => l.filter(r => t.rules.some(id => r.rules.includes(id)) && strip(t.text).includes(r.opens));
    if (gap) {
      seen.gapped++;
      assert.deepEqual(o.gone, [], what);
    }
    /* What is said to end is not in the offer, does not outlast a plea, and weighs more than the strongest line the offer brings on its subject. */
    for (const t of o.gone) {
      const [r] = of(A, t);
      assert.ok(r, what + ' not as filed: ' + t.text);
      seen.gone++;
      assert.ok(!at(B, r).length || at(B, r).every(q => covered(q, B)), what + ' still there: ' + t.text);
      assert.ok(!r.rules.some(id => lasts.has(id)), what + ' outlasts a plea: ' + t.text);
      const top = best(B.filter(q => q.on === r.on && !covered(q, B)))[0];
      assert.ok(!top || top.weight < r.weight, what + ' not gone: ' + t.text);
    }
    /* What is said to be new was not there as filed, at least not as surely, and takes the place of nothing as strong that ended or grew less certain. */
    for (const t of o.added) {
      const [r] = of(B, t);
      assert.ok(r, what + ' not in the offer: ' + t.text);
      seen.added++;
      assert.ok(
        at(A, r).every(q => RANK[q.status] < RANK[r.status]),
        what + ' not new: ' + t.text,
      );
      assert.ok(
        !A.some(
          z =>
            z.on === r.on &&
            !covered(z, A) &&
            power(z) >= power(r) &&
            !at(B, z).some(q => !covered(q, B) && RANK[q.status] >= RANK[z.status]),
        ),
        what + ' takes the place of another: ' + t.text,
      );
    }
    /* What is said to be the same with or without the offer stands on both sides with one label. */
    for (const [k, status] of [
      ['sure', 'yes'],
      ['maybe', 'depends'],
    ])
      for (const t of o[k]) {
        const [r] = of(B, t);
        assert.ok(
          r && r.status === status && at(A, r).some(q => q.status === status),
          what + ' not the same on both sides: ' + t.text,
        );
        seen.kept++;
      }
    /* What applies only without the offer is a line as filed that the offer does not bring, and it is said once. */
    const tails = new Set();
    for (const t of o.other) {
      seen.other++;
      const m = t.text.match(/Without the offer, this (?:would apply|could apply|is an open question)( too)?: (.+)$/);
      if (/This could still apply too: /.test(t.text)) assert.ok(gap, what + ' nothing was left unchecked: ' + t.text);
      if (!m) continue;
      const s = strip(opens(m[2])),
        z = best(A.filter(r => r.opens === s && of(B, t).some(q => q.on === r.on)))[0];
      assert.ok(z, what + ' not as filed: ' + t.text);
      assert.ok(
        !B.some(q => q.on === z.on && q.opens === z.opens && !covered(q, B) && RANK[q.status] >= RANK[z.status]),
        what + ' the offer brings it: ' + t.text,
      );
      const key = z.on + s + t.status;
      assert.ok(!tails.has(key), what + ' said twice: ' + t.text);
      tails.add(key);
    }
    /* Every line of the offer is said, except one that a sure and heavier line covers, one beside a rule of the offer that brings the same thing more surely, a bar on a record that the other side has too, and one that stands on both sides with the same label. That one is said where the strongest line as filed has ended, unless a charge that was not checked could still bring it. */
    const all = [...o.added, ...o.other, ...o.sure, ...o.maybe],
      told = r => all.some(t => t.rules.some(id => r.rules.includes(id)) && strip(t.text).includes(r.opens));
    for (const r of B) {
      if (
        !at(A, r).length &&
        B.some(q => q.on === r.on && q.rules.some(id => (T.SURER[r.rules[0]] || []).includes(id)))
      )
        continue;
      if (
        covered(r, B) ||
        record(r) ||
        told(r) ||
        B.some(q => q !== r && q.on === r.on && q.opens === r.opens && power(q) >= power(r))
      )
        continue;
      const old = at(A, r).filter(q => q.status === r.status),
        was = best(A.filter(q => q.on === r.on))[0];
      assert.ok(old.length, what + ' unsaid: ' + r.text);
      assert.ok(
        at(B, was).some(q => !covered(q, B)) ||
          A.some(q => q.on === r.on && power(q) === power(was) && at(B, q).some(z => !covered(z, B))),
        what + ' unsaid though the strongest line ended: ' + r.text,
      );
    }
  }
  for (const [k, n] of Object.entries(seen)) assert.ok(n > 40, k + ' ' + n);
});
test('an open risk that only the offer brings is said beside what it replaces, and a heavier one that ends is said to end', () => {
  const at = (a, b) =>
      T.clientOffer(
        M.compareView({
          charges: a.map((id, i) => ({ ...line(id), uid: 'a' + i })),
          offer: b.map((id, i) => ({ ...line(id), uid: 'b' + i })),
          prs: '0',
          side: 'charged',
          profile: {},
        }),
        {},
      ),
    /* § 3802(a)(1) with a refused test, a second offense, is a first-degree misdemeanor for certain once the test and the refusal are settled (legal-1-refused.test.mjs). While they are open, so is the grade. */
    line = id => mk(id, id === 1947 ? { refusedTest: 'breath', refusedProof: 'admitted' } : {}),
    of = (l, re) => l.filter(r => re.test(r.text)).map(r => r.text);
  let o = at([1947], [1930]);
  assert.deepEqual(of(o.other, /sheriff could refuse/), [
    'If this is your third or later DUI conviction in five years, you cannot have a license to carry a gun. Because of this conviction, the sheriff could refuse you a license to carry a gun or take back one you have. Without the offer, this would apply: You cannot have a license to carry a gun. Being charged is enough, even before any conviction.',
  ]);
  /* The longer bar stays, so nothing is said to replace it, and the shorter one is new. Distribution to minors is a transfer by its own words. Another line under clause (30) does not show the conduct, so it has no length of its own (21 U.S.C. §§ 802(8), (11), 862(a), (b)). */
  o = at([1528, 1540, 1543], [1334, 1494]);
  assert.equal(of(o.other, /federal grants/).length, 0);
  assert.deepEqual(
    [o.added, o.maybe].map(l => of(l, /federal grants/).map(s => s.match(/up to \d years?/)[0])),
    [['up to 1 year'], ['up to 5 years']],
  );
  o = at([1729, 1670, 162], [1729, 1670]);
  assert.equal(of(o.gone, /you cannot enlist or have a gun/).length, 1);
  assert.equal(of(o.gone, /unless you are given a waiver/).length, 0);
  /* Beside a line that is not sure, no tail names one that the offer brings for certain. */
  for (const [a, b] of [
    [
      [1584, 1596, 1671],
      [1334, 1494],
    ],
    [[1947], [1930]],
    [[2302], [129]],
    [[1083, 635], [1966]],
    [[1712], [2747, 843]],
    [
      [1745, 512, 1089],
      [297, 587],
    ],
  ]) {
    const x = M.compareView({
        charges: a.map((id, i) => ({ ...mk(id), uid: 'a' + i })),
        offer: b.map((id, i) => ({ ...mk(id), uid: 'b' + i })),
        prs: '0',
        side: 'charged',
        profile: {},
      }),
      now = T.clientLines(x.b, {})
        .groups.flatMap(g => g.rows)
        .filter(r => r.status === 'yes')
        .map(r => r.text);
    for (const r of T.clientOffer(x, {}).other.filter(r => r.status !== 'yes')) {
      const tail = (r.text.match(/Without the offer, this \w+ apply: (.+)$/) || [])[1];
      if (tail) assert.ok(!now.some(s => s.startsWith(tail)), a + ' to ' + b + ': ' + r.text);
    }
  }
  o = at([2593], [2170, 1864]);
  assert.equal(o.added.filter(r => /^Under federal law you cannot have a gun/.test(r.text)).length, 1);
});
test('the client reads how many convictions still bring a suspension', () => {
  const at = (a, b) => {
      const put = l =>
        l.map((c, i) => ({
          ...(typeof c === 'number' ? mk(c) : { spec: { omni: c.omni }, facts: M.blankFactsOf(), own: null }),
          uid: 'c' + i,
        }));
      return T.clientOffer(
        M.compareView({ charges: put(a), offer: put(b), prs: '0', side: 'charged', profile: {} }),
        {},
      );
    },
    of = (o, k) => o[k].filter(r => /^Your license is suspended/.test(r.text)).map(r => r.text);
  for (const id of rules.filter(r => r.stacks).map(r => r.id))
    assert.match(say(plain.rules[id]), /for each conviction/i, id);
  let o = at([1775, 1776], [1775]);
  assert.equal(of(o, 'other').length, 1);
  assert.match(of(o, 'other')[0], /With the offer, that is 1 conviction instead of 2\.$/);
  assert.deepEqual([...of(o, 'gone'), ...of(o, 'added'), ...of(o, 'sure')], []);
  o = at([1775], [1775, 1776]);
  assert.match(of(o, 'other')[0], /With the offer, that is 2 convictions instead of 1\.$/);
  o = at([1775, 1776], [1776, 1777]);
  assert.deepEqual(of(o, 'other'), []);
  assert.equal(of(o, 'sure').length, 1);
  o = at([1775, 1776], [1775, { omni: 3 }]);
  assert.deepEqual([...of(o, 'other'), ...of(o, 'gone')], []);
  o = at([1775, { omni: 3 }], [1775, 1776]);
  assert.deepEqual([...of(o, 'other'), ...of(o, 'added')], []);
});
test('the offer page gives a dealer, a school job and a gun ban one answer each', () => {
  const at = (a, b) => {
      const put = l => l.map((id, i) => ({ ...mk(id), uid: 'c' + i }));
      return T.clientOffer(
        M.compareView({ charges: put(a), offer: put(b), prs: '0', side: 'charged', profile: {} }),
        {},
      );
    },
    find = (l, re) => l.filter(r => re.test(r.text)).map(r => r.text);
  let o = at([1149], [1145]);
  assert.deepEqual(find(o.other, /license to sell guns/), [
    'If you have a license to sell guns, you can lose it. Without the offer, if that is true, you can lose it for three years or longer.',
  ]);
  assert.deepEqual([...find(o.gone, /sell guns/), ...find(o.added, /sell guns/)], []);
  o = at([2574, 1067], [2424, 265, 596]);
  assert.deepEqual([...find(o.gone, /at a school|at any school/), ...find(o.added, /at a school|at any school/)], []);
  assert.deepEqual(find(o.sure, /any school/), [
    'You cannot work with children at any school, public or private. There is no end date.',
  ]);
  o = at([1773], [1767, 1947]);
  assert.equal(find(o.sure, /^Under federal law you cannot have a gun or ammunition/).length, 1);
  assert.ok(find(o.added, /gun/).every(t => /^If this is your third or later DUI/.test(t)));
});
test('the offers read by hand keep their answers on the client’s page', () => {
  const put = (l, s) =>
      l.map((c, i) => ({
        ...(typeof c === 'number'
          ? mk(c)
          : c.omni
          ? { spec: { omni: c.omni }, facts: M.blankFactsOf(), own: null }
          : mk(c.id, { inchoate: true })),
        uid: s + i,
      })),
    at = (a, b, profile = {}) => {
      const o = T.clientOffer(
        M.compareView({ charges: put(a, 'a'), offer: put(b, 'b'), prs: '0', side: 'charged', profile }),
        profile,
      );
      return (k, re) => o[k].filter(r => re.test(r.text)).map(r => r.text);
    },
    one = (l, re) => {
      assert.equal(l.length, 1, l.join(' | '));
      assert.match(l[0], re);
    };
  let o = at([201], [211]);
  one(
    o('other', /at any school/),
    /* “Could”: the facts of § 2904(c)(2) make it a second-degree misdemeanor, and the ten-year ban is for felonies. */
    /^You cannot work with children at any school, public or private\. There is no end date\. Without the offer, this could apply: .* until ten years after your whole sentence ends\.$/,
  );
  one(o('added', /register as a sex offender with/), /for 15 years/);
  o = at([105], [163], { children: true });
  one(
    o('other', /at any school/),
    /until ten years after your whole sentence ends\. Without the offer, this would apply: .*There is no end date\.$/,
  );
  one(o('gone', /fostering or adopting/), /^State law bars you for life/);
  one(o('added', /child day-care center/), /no end date/);
  o = at([184], [193], { housing: true });
  one(o('added', /housing voucher/), /^Because you would register for life/);
  one(o('maybe', /housing voucher/), /could be turned down/);
  o = at([272], [2574], { housing: true });
  one(o('gone', /housing voucher/), /^Because you would register for life/);
  assert.deepEqual([...o('maybe', /housing voucher/), ...o('other', /housing voucher/)], []);
  o = at([79], [1445, 1402]);
  one(
    o('other', /buy or sell a gun in Pennsylvania/),
    /Without the offer, this is an open question: Pennsylvania’s gun ban may reach this charge\./,
  );
  /* Clause (14) also covers administering and dispensing, which are not distribution (21 U.S.C. § 802(11)), so only the charge about a minor names the longer limits. */
  one(o('added', /federal grants.*up to 5 years/), /up to 10 after a second/);
  one(o('added', /federal grants.*what your plea says you did/), /it is likely up to 1 year the first time/);
  o = at([99], [85], { children: true });
  one(o('gone', /at any school/), /no end date/);
  one(
    o('other', /buy a gun in Pennsylvania/),
    /^If the victim was .* Without the offer, this would apply: You cannot have, use, buy or sell a gun in Pennsylvania\./,
  );
  o = at([244, 286], [286]);
  one(
    o('other', /^You must register as a sex offender/),
    /^You must register as a sex offender with the State Police for 15 years .* Without the offer, this would apply: You must register as a sex offender for life/,
  );
  o = at([272], [286, { omni: 3 }]);
  one(
    o('other', /^You must register as a sex offender/),
    /This could still apply too: You must register as a sex offender for life/,
  );
  assert.deepEqual(o('gone', /./), []);
  o = at([2302, 103], [103], { children: true });
  one(
    o('other', /foster/),
    /Without the offer, this would apply: You cannot be hired or approved for work or volunteering that needs child clearances\./,
  );
  o = at([184, 414], [{ id: 184 }, 414], { children: true });
  one(o('other', /at any school/), /There is no end date\. Without the offer, it would apply\.$/);
  one(o('sure', /at any school/), /until ten years/);
  o = at([394], [430, 85]);
  one(o('gone', /cannot be sealed/), /^This conviction cannot be sealed/);
  one(
    o('other', /buy or sell a gun in Pennsylvania/),
    /^If this is your second felony conviction .* Without the offer, this would apply: You cannot have, use, buy or sell a gun in Pennsylvania\./,
  );
  o = at([85], [102]);
  one(o('other', /^Under federal law you cannot have a gun/), /Without the offer, this could apply: If the victim was/);
  /* Two first-offense DUI charges say the same thing about a license, so neither is new and neither ends. */
  for (const [a, b] of [
    [[1927], [1997]],
    [[1997], [1927]],
    [[1927, 1997], [1997]],
  ]) {
    o = at(a, b);
    one(
      o('other', /^If the law counts this as your first DUI/),
      /does not suspend your license\. Otherwise it is suspended for 12 months\. Without the offer, this could apply/,
    );
    assert.deepEqual([...o('gone', /suspend|interlock/), ...o('added', /suspend|interlock/)], []);
    one(o('maybe', /interlock/), /^You may need an ignition interlock/);
  }
  /* A nurse reads once that any crime against a patient can end work in health care. */
  o = at([143], [143, 752], { licensed: true, boards: ['nursing'] });
  one(
    ['gone', 'added', 'other', 'maybe'].flatMap(k => o(k, /receiving care/)),
    /^If the victim was someone receiving care/,
  );
  o = at([85], [985], { licensed: true, boards: ['nursing'] });
  one(
    o('other', /receiving care/),
    /^If this had to do with neglect or abuse of someone receiving care, .* Without the offer, this could apply: If the victim was someone receiving care/,
  );
});
test('a further line of the offer is new only where nothing as strong was there before', () => {
  const put = (l, s, facts) =>
      l.map((c, i) => ({
        ...(typeof c === 'number' ? mk(c, facts) : { spec: { omni: c.omni }, facts: M.blankFactsOf(), own: null }),
        uid: s + i,
      })),
    at = (a, b, profile = {}, facts = {}) => {
      const o = T.clientOffer(
        M.compareView({ charges: put(a, 'a', facts), offer: put(b, 'b', facts), prs: '0', side: 'charged', profile }),
        profile,
      );
      return (k, re) => o[k].filter(r => re.test(r.text) || r.rules.some(id => re.test(id))).map(r => r.text);
    },
    one = (l, re) => {
      assert.equal(l.length, 1, l.join(' | '));
      assert.match(l[0], re);
    };
  /* What a DUI would add to a crash charge is not said beside a DUI charge, which says it itself. */
  let o;
  const also = /If you are also convicted of DUI/;
  for (const [a, b] of [
    [
      [2674, 1927],
      [2673, 1927],
    ],
    [
      [1773, 1927],
      [1775, 1927],
    ],
  ]) {
    o = at(a, b);
    for (const k of ['gone', 'added', 'other', 'sure', 'maybe']) assert.deepEqual(o(k, also), []);
  }
  o = at([1775, 1927], [1772]);
  one(o('added', /^lic-aggravated-assault-vehicle$/), /a vehicle played a key part/);
  one(o('gone', /^lic-aa-dui-leaving-scene$/), /for 1 year for each conviction/);
  assert.deepEqual(o('added', also), []);
  o = at([1775, 1927], [1775]);
  assert.equal(o('other', also).length, 3);
  assert.ok(o('other', also).every(t => /Without the offer, this (?:could|would) apply/.test(t)));
  o = at([2673], [2673, 1927]);
  assert.deepEqual(o('gone', also), []);
  /* A review question is not new beside the rule that answers it, and stays new where no rule does. */
  for (const [a, b] of [
    [
      [85, 123],
      [85, 92],
    ],
    [
      [85, 124],
      [85, 129],
    ],
    [
      [163, 85],
      [85, 129],
    ],
  ])
    assert.deepEqual(at(a, b, { gun: true })('added', /\bgun\b/), []);
  o = at([1930, 123], [1930, 92], { gun: true, military: true });
  for (const id of [
    'fa-pa-dv-review',
    'fa-ltcf-dv-review',
    'fa-fed-g9-review',
    'fa-stun-review',
    'civ-military-dv-review',
  ])
    assert.equal(o('added', new RegExp('^' + id + '$')).length, 1, id);
  o = at([275, 2302], [275, 2715], { housing: true });
  assert.deepEqual(o('added', /housing/), []);
  o = at([593, 164, 2362], [593, 164, 237], { children: true });
  assert.deepEqual(o('added', /^childcare-daycare-registry$/), []);
  /* Three ways to lose commercial driving for a year are one answer, and the sentences both sides share are all kept.
     December 26, 2026, finding K1-1: § 1611(a)(1) looks to the day of the violation, so the answer for that day makes the line sure. A commercial license in the profile, which this test used before, leaves it open. */
  for (const [a, b] of [
    [[2031, 2675], [2031]],
    [[2675], [2031]],
    [[2031], [2031, 2675]],
    [[2675], [1772, 2675]],
    [
      [1775, 2675],
      [1772, 2675],
    ],
  ]) {
    for (const [facts, kind] of [
      [{ commercial: 'yes' }, 'sure'],
      [{}, 'maybe'],
    ]) {
      o = at(a, b, { cdl: true }, facts);
      one(
        o(kind, /^If you had a commercial license/),
        /for at least 1 year\. .*A second major offense from a separate event means a ban for life\.$/,
      );
      assert.deepEqual([...o('gone', /commercial license/), ...o('added', /commercial license/)], []);
    }
  }
  /* A longer possible ban that ends is told beside the shorter one that stays or comes. */
  o = at([1607, 21], [423, 21]);
  one(
    o('other', /until ten years after your whole sentence ends/),
    /Without the offer, this would apply: .*There is no end date\.$/,
  );
  one(
    o('other', /^You cannot work with children at any school, public or private\. There/),
    /Without the offer, it would apply\.$/,
  );
  assert.deepEqual(o('added', /school/), []);
  o = at([2734], [2329], { military: true });
  one(o('gone', /^civ-military-sexual-depends$/), /No waiver is allowed\.$/);
  one(at([214], [241])('gone', /^reg-trafficking-minor$/), /register/);
  o = at([228], [217], { licensed: true, boards: ['job:rideshare'] });
  one(
    o('other', /ride-share/),
    /for ten years after this conviction\. Without the offer, this could apply: .*for life/,
  );
  /* An unclear bar has not ended where the offer brings the same bar more surely. */
  o = at([2306, 300, { omni: 3 }], [2342, 709, 162], { military: true });
  assert.deepEqual(o('gone', /^civ-military-dv-review$/), []);
  one(o('added', /^civ-military-dv$/), /you cannot enlist or have a gun/);
  /* Each health care ban is told once, and where one took the place of another both are read. */
  const nurse = { licensed: true, boards: ['nursing'] };
  one(
    at([430, 147], [432, 147], nurse)('other', /^health-fraud-misdemeanor$/),
    /Without the offer, this could apply: If this was tied to health care/,
  );
  one(at([85, 1542], [934, 1542], nurse)('other', /^health-any-offense$/), /Without the offer, this could apply/);
  o = at([1739, 744], [2709, 2306, { omni: 3 }], nurse);
  assert.ok(o('other', /federal health program/).some(t => /This could still apply too/.test(t)));
});
test('no diversion is offered where the crash killed or seriously hurt someone, and a record with three felonies and a port worker’s bar are told', () => {
  const lines = (l, profile = {}) =>
      T.clientLines(
        M.caseView({
          charges: l.map((id, i) => ({ ...mk(id), uid: 'c' + i })),
          offer: null,
          prs: '0',
          side: 'charged',
          profile,
        }),
        profile,
      ),
    flat = x => x.groups.flatMap(g => g.rows);
  /* ARD is not offered as help where the crash killed someone, or caused a serious injury as this crime requires. */
  const ard = l => lines(l).help.some(r => r.rules.includes('lic-dui-ard'));
  assert.ok(ard([2031]));
  for (const id of [1763, 1767, 1772, 1773, 1774]) assert.ok(!ard([id, 2031]), id);
  for (const l of [
    [1503, 1530, 1536, 1593],
    [601, 1530, 1536, 1593],
  ]) {
    const x = lines(l);
    assert.ok(
      [...flat(x), ...x.help].some(r => /\bthree or more felonies\b/i.test(r.text)),
      l.join(),
    );
  }
  assert.ok(
    flat(lines([15], { licensed: true, boards: ['job:transport'] })).some(r =>
      /barred for good from holding a port worker card \(TWIC\)/.test(r.text),
    ),
  );
});
test('each rule told more surely by another has its pair, and rules that share a sentence share its weight', () => {
  const topic = id => plain.rules[id]?.topic;
  for (const [id, l] of Object.entries(T.SURER)) {
    assert.ok(
      rules.some(r => r.id === id),
      id,
    );
    for (const k of l) {
      assert.ok(
        rules.some(r => r.id === k),
        k,
      );
      assert.ok(topic(id) && topic(id) === topic(k), id + ' and ' + k);
    }
  }
  const by = new Map();
  for (const [id, e] of Object.entries(plain.rules))
    if (e.say && e.topic) {
      const k = e.topic + '|' + e.say;
      if (!by.has(k)) by.set(k, []);
      by.get(k).push([id, e.weight || 0]);
    }
  for (const [k, l] of by) assert.equal(new Set(l.map(([, w]) => w)).size, 1, k + ': ' + l.join(' / '));
});
