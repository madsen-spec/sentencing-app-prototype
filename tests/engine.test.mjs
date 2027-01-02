import {
  test,
  assert,
  fs,
  crypto,
  server,
  P,
  M,
  rules,
  boards,
  AREAS,
  SUBJECTS,
  STATUS,
  RANK,
  areaOf,
  list,
  mk,
  byCite,
  done,
} from './setup.mjs';
import { ownLines } from '../src/engine/unlisted.mjs';
test.after(done);
test('the calculator’s modules have not changed', () => {
  for (const [n, m] of Object.entries(P.modules))
    assert.equal(
      crypto
        .createHash('sha256')
        .update(fs.readFileSync(`src/engine/${n}.js`))
        .digest('hex'),
      m.sha256,
      n,
    );
});
test('figures worked out by hand', () => {
  const a = M.charge(mk(byCite('2702(a)(1)', /cause/)), '2');
  assert.equal(a.range.big, '60–72');
  assert.equal(a.max, '20 years');
  assert.deepEqual([a.bar.mit, a.bar.lo, a.bar.hi, a.bar.agg], [51, 60, 72, 81]);
  const w = M.charge(mk(byCite('2702(a)(1)', /cause/), { dw: 'used' }), '0');
  assert.equal(w.row.ogs, '21');
  assert.equal(w.range.big, '54–66');
  const d = M.charge(mk(byCite('75 Pa.C.S. § 3802(c)', /2nd off/)), '0');
  assert.match(d.min.text, /^90 days/);
  assert.equal(d.max, '5 years');
  const s = M.charge(mk(byCite('3701(a)(1)(i)')), '4');
  assert.equal(s.range.big, '96–120');
  assert.equal(s.range.printed, '96–SL');
  const t = M.charge(mk(byCite('2701(a)(1)')), '0');
  assert.equal(t.bar.kind, 'probation');
  assert.equal(t.max, '2 years');
});
test('case totals', () => {
  const v = M.caseView({
    prs: '1',
    profile: {},
    charges: [mk(byCite('3701(a)(1)(i)')), mk(byCite('3929(a)(1)', />\$1,000/))].map((c, i) => ({
      ...c,
      uid: 'u' + i,
    })),
  });
  const get = k => v.totals.rows.find(r => r.key === k);
  assert.equal(get('maximum').together, '20 years');
  assert.equal(get('maximum').apart, '27 years');
  assert.match(get('range').apart, /^61 to 76 months/);
});
test('search finds what a lawyer types', () => {
  for (const [q, cite] of [
    ['simple assault', '2701'],
    ['6105', '6105'],
    ['reap', '2705'],
    ['rsp', '3925'],
    ['pwid fentanyl', '780-113(a)(30)'],
    ['dui 2nd offense', '3802'],
    ['ewoc', '4304'],
    ['retail theft', '3929'],
    ['agg assault', '2702'],
    ['burglary', '3502'],
    ['dui refusal', '3802'],
    ['stalking', '2709.1'],
    ['philadelphia 6108', '6108'],
  ]) {
    const r = M.Logic.search(M.getIndex(), q, {});
    assert.ok(r.results.length, q);
    assert.ok(r.results[0].e.cite.includes(cite), `${q} → ${r.results[0].e.cite}`);
  }
});
test('every shortcut on the first screen finds something', () => {
  const src = fs.readFileSync('src/app/screens/Charges.jsx', 'utf8'),
    block = src.slice(src.indexOf('const COMMON'), src.indexOf('];', src.indexOf('const COMMON')));
  const qs = [...block.matchAll(/\['[^']+', '([^']+)'\]/g)].map(m => m[1]);
  assert.ok(qs.length > 30);
  for (const q of qs) {
    const r = M.Logic.search(M.getIndex(), q, {});
    assert.ok(r.results.length && !r.close, q + ' ' + r.results.length);
  }
});
test('rules are well formed and reach the screen', () => {
  const ids = new Set();
  for (const r of rules) {
    assert.ok(!ids.has(r.id), 'twice: ' + r.id);
    ids.add(r.id);
    assert.ok(
      AREAS.some(a => a.id === areaOf(r)),
      r.id + ' area ' + r.area,
    );
    assert.ok(
      r.subject.startsWith('lic:') ? boards.some(b => 'lic:' + b.slug === r.subject) : SUBJECTS[r.subject],
      r.id + ' subject ' + r.subject,
    );
    assert.match(r.status, /^(yes|depends|review)$/);
    assert.ok(r.title.length <= 70, r.id);
    if (r.status === 'depends') assert.ok(r.needs, r.id);
    assert.ok(r.authority?.length, r.id);
    assert.ok(r.area !== 'immigration' || r.status !== 'yes', r.id);
    assert.doesNotMatch(r.title + r.text + (r.needs || '') + r.bars.flat().join(' '), /—|you should|guarantee/i, r.id);
  }
});
test('every rule catches at least one line, but for those that speak only beside another count or after an answer', () => {
  const used = new Set();
  for (const e of list)
    for (const f of [{}, { inchoate: true }])
      M.charge(mk(e.id, f), null).consequences.forEach(m => used.add(m.rule.id));
  /* A rule for an offense the Commission does not list reaches one of the app's own entries. */
  for (const e of ownLines())
    M.charge({ ...mk(0), spec: M.specOf(e.id) }, null).consequences.forEach(m => used.add(m.rule.id));
  const idle = rules.filter(r => !used.has(r.id)).map(r => r.id);
  assert.deepEqual(
    idle,
    rules.filter(r => r.insteadOf).map(r => r.id),
  );
  /* tests/review-12.test.mjs gives the answers that bring the first three, and tests/review-41.test.mjs the sentence that brings the last two. */
  assert.deepEqual(
    rules.filter(r => r.insteadOf && !r.beside).map(r => r.id),
    ['interlock-first-required', 'cdl-dui-life', 'ard-dui-open', 'rc-drug-over', 'rc-drug-ungraded-over'],
  );
});
test('an attempt that keeps the crime’s own mandatory minimum says so, wherever the app offers one', () => {
  let n = 0;
  for (const e of list.filter(e => !/^(18|42) Pa/.test(e.cite) && globalThis.self.SGLogic.adjustability(e).inchoate)) {
    const v = M.charge(mk(e.id, { inchoate: true }), '1'),
      told = M.notesFor(v).some(x => /^The minimum shown is the one for the crime itself/.test(x.text)),
      shown = !/^None/.test(v.min.text);
    assert.equal(told, shown, e.cite + ' ' + e.id + ': ' + v.min.text);
    n += told;
  }
  assert.ok(n > 400);
  assert.ok(!M.notesFor(M.charge(mk(1784), '1')).some(x => /for the crime itself/.test(x.text)));
});
test('attempt and conspiracy: a maximum no court has settled gives Depends, never silence or Applies', () => {
  const pwid = byCite('780-113(a)(30)', /heroin/i),
    plain = M.charge(mk(pwid), '0').consequences,
    con = M.charge(mk(pwid, { inchoate: true }), '0').consequences;
  assert.equal(plain.find(m => m.rule.id === 'fa-pa-drug').status, 'yes');
  const c = con.find(m => m.rule.id === 'fa-pa-drug');
  assert.equal(c.status, 'depends');
  assert.ok(c.inchoate && !c.byMax, 'the maximum is settled here; the rule’s own reach is not');
  /* A Drug Act misdemeanor with a prior conviction: one year or three for an attempt, so every rule that turns on more than one year depends. */
  const two = M.charge(mk(byCite('780-113(a)(1)', /subsq|2nd|prior|subsequent/i), { inchoate: true }), '0'),
    open = two.consequences.filter(m => m.byMax);
  assert.equal(two.max, '1 or 3 years');
  assert.ok(open.length > 8);
  assert.ok(open.every(m => m.byMax === 'law' && m.status === 'depends'));
  assert.ok(open.some(m => m.rule.id === 'fa-pa-drug'));
  const listed = list.find(e => /2502 Inchoate/.test(e.cite)),
    got = M.charge(mk(listed.id), '0').consequences.map(m => m.rule.id);
  assert.ok(got.includes('lic-nursing-violence'));
  assert.ok(!got.includes('lic-nursing-violence-murder'));
  assert.ok(con.some(m => m.rule.subject === 'fed-firearms' && m.status === 'depends'));
});
test('an attempt that may carry 20 years or life is over every line the rules draw, and its range says it was not cut', () => {
  for (const cite of ['18 Pa.C.S. § 3121(d)', '18 Pa.C.S. § 3123(c)']) {
    const v = M.charge(mk(byCite(cite), { inchoate: true }), '2'),
      on = id => (v.consequences.find(m => m.rule.id === id) || {}).status;
    assert.equal(v.info.short.maximum, '20 years or life');
    assert.deepEqual(
      v.consequences.filter(m => m.byMax).map(m => m.rule.id),
      [],
    );
    for (const id of ['fa-fed-g1', 'fa-ltcf-year', 'fa-ex-g1']) assert.equal(on(id), 'yes', cite + ' ' + id);
    assert.ok(v.info.range.notes.some(n => /cannot be more than 10 years \(120 months\)/.test(n.text)));
  }
});
test('every line answers on clearing the record, and an attempt at a listed school offense keeps the bar its grade brings', () => {
  let n = 0;
  for (const e of list) {
    const ids = f => M.charge(mk(e.id, f), '1').consequences.map(m => m.rule.id);
    assert.ok(
      ids({}).some(x => /^rc-/.test(x)),
      'nothing on the record: ' + e.cite + ' ' + e.id,
    );
    if (!/^(F-[123]|M-1)$/.test(e.cls) || !globalThis.self.SGLogic.adjustability(e).inchoate) continue;
    const a = ids({ inchoate: true });
    if (a.includes('school-lifetime')) {
      n++;
      assert.ok(
        a.some(x => /^school-(ten|five)-year$/.test(x)),
        'no school bar: ' + e.cite + ' ' + e.id,
      );
    }
  }
  assert.ok(n > 150);
});
test('all nine areas have rules, and an area without rules says so', () => {
  const v = M.charge(mk(byCite('2702(a)(1)', /cause/)), '0'),
    areas = M.byArea(v.consequences);
  assert.equal(areas.length, 9);
  assert.deepEqual(
    areas.filter(a => a.status === 'off').map(a => a.id),
    [],
  );
  for (const a of AREAS)
    assert.ok(
      rules.some(r => areaOf(r) === a.id),
      a.id,
    );
  for (const a of areas) assert.ok(a.headline && a.headline.length < 90, a.id + ': ' + a.headline);
});
test('the firearm line answers Pennsylvania, federal and license to carry together', () => {
  const line = (id, f) => M.byArea(M.charge(mk(id, f), '0').consequences).find(a => a.id === 'firearms');
  const f1 = line(byCite('2702(a)(1)', /cause/));
  assert.equal(f1.headline, 'Pennsylvania and federal bans; no license to carry');
  assert.equal(f1.status, 'yes');
  const sa = line(byCite('2701(a)(1)'));
  assert.equal(sa.headline, 'Pennsylvania and federal bans depend on the facts');
  assert.equal(sa.status, 'depends'); // the domestic relationship, 18 Pa.C.S. § 6105(c)(9) and 18 U.S.C. § 922(g)(9)
  const seen = new Set();
  for (const e of list) {
    const g = line(e.id);
    seen.add(g.headline);
    assert.doesNotMatch(g.headline, /undefined|\.\s*$|;\s*$|^\s|  /, e.cite);
    if (
      /^(Pennsylvania|Federal)[^.]*ban/.test(g.headline) &&
      !/depend|review|while a protection order| if /.test(g.headline.split('.')[0])
    )
      assert.equal(g.status, 'yes', e.cite + ' ' + g.headline);
  }
  assert.ok(seen.size >= 5);
  /* A straw purchase as a second degree misdemeanor brings no ban on firearms, so the ban on explosives speaks for the area, with its own label. A felony keeps the usual line. */
  const straw = line(list.find(e => /^18 Pa\.C\.S\. § 6161\(a\)/.test(e.cite)).id);
  assert.equal(straw.headline, 'Federal ban on having explosives');
  assert.equal(straw.status, 'yes');
  assert.ok(f1.list.some(m => m.rule.subject === 'other-weapons'));
  assert.ok(f1.named.every(m => m.rule.subject !== 'other-weapons'));
});
test('a rule that needs a court order or an open charge never sets the firearm status', () => {
  for (const id of M.NOT_BY_CONVICTION)
    assert.ok(
      rules.some(r => r.id === id),
      id,
    );
});
test('older listings show their last day, newer ones their first', () => {
  const dated = list.map(e => [e, M.datedText(e)]).filter(x => x[1]);
  assert.ok(dated.length > 5);
  for (const [e, t] of dated)
    assert.match(t, /^(Through [A-Z][a-z]+\.? \d+, \d{4}|From \S+|\d.* to .*\d)/, e.cite + ' ' + t);
});
test('a saved charge names its line by its words, and every name leads back to the same line', () => {
  const all = M.getIndex().list,
    names = new Set();
  for (const e of all) {
    const n = M.lineName(e.id);
    assert.ok(n && !names.has(n), n);
    names.add(n);
    assert.equal(M.lineId(n), e.id, n);
  }
  const id = byCite('2702(a)(1)', /cause/),
    moved = M.lineName(id).replace(/\|[^|]*$/, '|99');
  assert.equal(M.lineId(moved), id, 'a changed score still finds the line');
  assert.equal(M.lineId('18 Pa.C.S. § 9999||Not a crime|F-1|1'), null);
});
test('consequences and totals follow the charges that can bring a sentence', () => {
  const mk2 = on =>
      M.caseView({
        prs: '0',
        profile: {},
        charges: [
          { ...mk(byCite('75 Pa.C.S. § 3802(c)', /2nd off/)), uid: 'a' },
          { ...mk(byCite('2701(a)(1)')), uid: 'b', outcome: on ? '' : 'withdrawn' },
        ],
      }),
    both = mk2(true),
    one = mk2(false);
  assert.deepEqual(one.left, [2]);
  assert.equal(one.views.length, 2);
  assert.ok(both.consequences.some(m => m.ids.includes(2)));
  /* A withdrawn charge keeps only what needs no conviction. */
  const of2 = v => v.consequences.filter(m => m.ids.includes(2));
  assert.ok(one.consequences.length && of2(one).every(m => m.rule.turnsOn));
  assert.ok(of2(one).length < of2(both).length / 2);
});
test('long offense names split into a name and the rest, in plain words', () => {
  const split = (cite, d) =>
    M.splitDesc(list.find(e => e.cite.includes(cite) && d.test(e.desc)).desc).map(x =>
      x.replace(/[\u2060\u200b]/g, ''),
    );
  assert.deepEqual(split('2713(a)(1)', /cause SBI/), [
    'Neglect of care-dependent person',
    'No treatment (cause serious bodily injury)',
  ]);
  assert.deepEqual(split('75 Pa.C.S. § 3733', /DUI/), [
    'Fleeing or eluding police officer',
    'With DUI/cross state line/high-speed chase',
  ]);
  assert.deepEqual(split('4107(a)(1)', /<\$200/), [
    'Deceptive business practices',
    'False weight/measure (under $200 or amount unknown)',
  ]);
  assert.equal(split('75 Pa.C.S. § 3732.1', /Category A and Category B/)[0], 'Aggravated assault by vehicle');
  const bad = [];
  for (const e of list) {
    const [a, b] = M.splitDesc(e.desc),
      t = a + ' ' + b,
      rest = t.replace(/(^|[ :])[A-D]\) /g, ' '),
      n = ch => rest.split(ch).length;
    if (
      !a.trim() ||
      a.length > 78 ||
      /^[a-z]/.test(a) ||
      /^[a-z]/.test(b) ||
      n('(') !== n(')') ||
      /\bw\/|\bSBI\b|\bBI\b|\bLEO\b|\breq\.|\bamt\b|\bunk\b|\byrs\b|[<>]=?/.test(t)
    )
      bad.push(e.id + ' ' + t);
  }
  assert.deepEqual(bad.slice(0, 5), []);
});
test('a maximum that turns on a fact shows both figures and the fact', () => {
  for (const [cite, d, short, long] of [
    ['3121(a)(1)', /./, '20 or 30 years', /up to 30 if a substance was given secretly/],
    ['75 Pa.C.S. § 3732.1', /or Category/, '7 or 9 years', /up to 9 if the crash was in an active work zone/],
    ['3301(a.1)(1)', /cause BI to civilian/, '20 or 40 years', /up to 40 if the fire injured a firefighter/],
  ]) {
    const e = list.find(x => x.cite.includes(cite) && d.test(x.desc)),
      v = M.charge(mk(e.id), 1);
    assert.equal(v.max, short, e.desc);
    assert.match(v.maxFull, long);
  }
});
const sheet = (ids, o = {}) => ({
  label: '',
  prs: '1',
  profile: {},
  side: 'charged',
  offer: null,
  ...o,
  charges: ids.map((id, i) => ({ ...mk(id), uid: 'u' + i })),
});
test('one charge scored separately changes that charge and the totals, not the others', () => {
  const c = sheet([byCite('2702(a)(1)', /cause/), byCite('3502(a)(1)')]),
    one = M.caseView(c);
  c.charges[0].own = '4';
  const two = M.caseView(c);
  assert.equal(two.views[0].range.words, '84 to 120 months (7 to 10 years)');
  assert.equal(two.views[1].range.words, one.views[1].range.words);
  assert.notDeepEqual(two.totals, one.totals);
});
test('an offer is compared figure by figure, and what drops away is named', () => {
  const c = sheet([byCite('2702(a)(1)', /cause/)]);
  c.offer = [{ ...mk(byCite('2701(a)(1)')), uid: 'o' }];
  const x = M.compareView(c),
    fig = k => x.figures.find(f => f.key === k),
    arms = x.moved.find(m => m.label === 'Firearms');
  assert.equal(fig('maximum').a.one, '20 years');
  assert.equal(fig('maximum').b.one, '2 years');
  assert.ok(arms.gone.length > 0);
  for (const m of x.moved) for (const t of m.gone) assert.ok(!m.added.includes(t), 'nothing is both gone and new');
  c.offer = structuredClone(c.charges).map(k => ({ ...k, uid: 'o' }));
  assert.equal(M.compareView(c).moved.length, 0);
});
test('limits and fines the app sets for itself, each read in the statute', () => {
  const on = (cite, desc, f) => M.charge(mk(byCite(cite, desc), f), '0'),
    third = 'or up to $55,000 for a third or later offense';
  for (const [cite, desc, max, fine] of [
    ['18 Pa.C.S. § 7107(a)(1)', /./, '1 year', /^Up to \$10,000$/],
    ['18 Pa.C.S. § 7107(a)(2)', /./, '1 year', /^Up to \$10,000, or up to three times the amount given/],
    ['18 Pa.C.S. § 7107(a)(3)', /./, '1 year', /^Up to \$10,000, or up to three times the value of the agreement/],
    ['75 Pa.C.S. § 3367', /2nd|later|subsequent/i, '6 months', /^\$200 to \$1,000$/],
    ['18 Pa.C.S. § 2704', /./, 'Life', /./],
    [
      '18 Pa.C.S. § 3013(a)(1)',
      /^(?!.*minor)/,
      '20 years',
      new RegExp('^\\$6,000 to \\$30,000, ' + third.replace('$', '\\$')),
    ],
    [
      '18 Pa.C.S. § 3013(a)(2)(ii)',
      /^(?!.*minor)/,
      '20 years',
      new RegExp('^\\$10,000 to \\$30,000, ' + third.replace('$', '\\$')),
    ],
    ['18 Pa.C.S. § 6310.1(a)', /./, '1 year', /^\$1,000 to \$2,500 \(/],
    ['18 Pa.C.S. § 6310.2(a)', /./, '2 years', /^\$1,000 to \$5,000 \(/],
  ]) {
    const c = on(cite, desc);
    assert.equal(c.max, max, cite);
    assert.match(c.fine, fine, cite);
  }
  for (const [cite, desc, max] of [
    ['18 Pa.C.S. § 901', /./, 'Same as the underlying crime, except murder'],
    ['18 Pa.C.S. § 902', /./, 'Same as the underlying crime, except murder'],
    ['18 Pa.C.S. § 903', /./, 'Same as the underlying crime, except murder'],
    ['18 Pa.C.S. § 2710', /./, 'One grade above the underlying crime'],
    ['18 Pa.C.S. § 3016', /./, 'Same as the charge under Chapter 30'],
    [
      '18 Pa.C.S. § 6318',
      /underlying offense = F-3 or greater/,
      'Set by the grade of the underlying crime, at least 7 years',
    ],
  ])
    assert.equal(on(cite, desc).max, max, cite);
  for (const e of list)
    for (const f of [{}, { inchoate: true }]) {
      const c = M.charge(mk(e.id, f), '0');
      assert.doesNotMatch(c.min.text + c.max + c.fine, /murder-equivalent|undefined|NaN/, e.cite);
    }
  const v = M.caseView({
    prs: '0',
    profile: {},
    charges: [byCite('18 Pa.C.S. § 7107(a)'), byCite('18 Pa.C.S. § 6310.1(a)')].map((id, i) => ({
      ...mk(id),
      uid: 'u' + i,
    })),
  });
  assert.equal(v.totals.rows.find(r => r.key === 'maximum').apart, '2 years');
});
test('the same words are one entry, and it names each charge once', () => {
  const key = r => JSON.stringify([r.subject, r.title, r.text, r.needs, r.bars, r.duration, r.relief]);
  for (const e of list)
    for (const f of [{}, { inchoate: true }]) {
      const c = M.charge(mk(e.id, f), null).consequences.map(m => key(m.rule));
      assert.equal(new Set(c).size, c.length, e.cite + ' ' + e.desc);
    }
  const ids = [
      byCite('2702(a)(1)', /cause/),
      byCite('3929(a)(1)', />\$1,000/),
      list.find(e => e.cls === 'M-1' && M.charge(mk(e.id), null).consequences.some(m => m.rule.id === 'civ-dna-m1')).id,
    ],
    v = M.caseView({ prs: '0', profile: {}, charges: ids.map((id, i) => ({ ...mk(id), uid: 'u' + i })) }),
    dna = v.consequences.filter(m => m.rule.subject === 'dna');
  assert.equal(dna.length, 1);
  assert.deepEqual(dna[0].ids, [1, 2, 3]);
  assert.equal(new Set(v.consequences.map(m => key(m.rule))).size, v.consequences.length);
});
test('a rule that follows any felony is not counted as a board’s list', () => {
  const felony = list.filter(e => {
    const l = M.charge(mk(e.id), null).consequences.filter(m => /^lic:/.test(m.rule.subject));
    return l.length === 1 && l[0].rule.id === 'lic-nursing-multistate';
  });
  assert.ok(felony.length > 0);
  for (const e of felony.slice(0, 20))
    assert.equal(
      M.byArea(M.charge(mk(e.id), null).consequences).find(a => a.id === 'licensing').headline,
      'A felony bars a multistate nursing license. Not on a board’s list',
      e.cite,
    );
  /* a misdemeanor on no list brings neither */
  const m = byCite('18 Pa.C.S. § 5503(a)(1)');
  assert.equal(
    M.byArea(M.charge(mk(m), null).consequences).find(a => a.id === 'licensing').headline,
    'Not on a board’s list; still reviewed',
  );
});
test('the prosecutor’s report to the board leads the licensing line', () => {
  const l = M.byArea(M.charge(mk(byCite('18 Pa.C.S. § 4117(b)(2)')), '0').consequences).find(a => a.id === 'licensing');
  assert.equal(
    l.headline,
    'The prosecutor must report this conviction to the licensing board. Listed by 2 of 29 state boards',
  );
  assert.equal(l.status, 'yes');
  /* Beside another charge the count of boards still shows. On an attempt the statute is silent, so its rule does not speak for the line. */
  const area = v => M.byArea(v.consequences).find(a => a.id === 'licensing'),
    id = byCite('18 Pa.C.S. § 4117(b)(2)');
  assert.match(
    area(M.caseView(sheet([byCite('2702(a)(1)', /cause/), id]))).headline,
    /licensing board\. Listed by 29 of 29 state boards$/,
  );
  assert.match(area(M.charge(mk(id, { inchoate: true }), '0')).headline, /^Listed by \d+ of 29 state boards$/);
  assert.ok(
    !M.charge(mk(byCite('18 Pa.C.S. § 4117(b)(1)')), '0').consequences.some(m => m.rule.id === 'licensing-4117'),
  );
});
test('every kind of work in the rules can be chosen, and a job answers under its own name', async () => {
  const { JOBS, FLAGS } = await server.ssrLoadModule('/src/app/areas.js'),
    { WORK_FOR_ALL } = await server.ssrLoadModule('/src/app/plain.js'),
    flagged = new Set(FLAGS.flatMap(f => f.subjects || []));
  for (const s of new Set(rules.filter(r => r.area === 'work').map(r => r.subject)))
    assert.ok(JOBS.includes(s) || flagged.has(s) || WORK_FOR_ALL.has(s), s + ' cannot be chosen');
  const views = list.map(e => M.charge(mk(e.id), '0').consequences);
  for (const j of JOBS) {
    assert.equal(M.boardName('job:' + j), SUBJECTS[j]);
    const c = views.find(l => l.some(m => m.rule.subject === j));
    assert.ok(c, 'no line reaches ' + j);
    const [k] = M.forClient(c, { licensed: true, boards: ['job:' + j] });
    assert.equal(k.label, SUBJECTS[j]);
    assert.ok(['yes', 'depends', 'review'].includes(k.status));
    assert.ok(k.list.length && k.list.every(m => m.rule.subject === j));
  }
  /* An ambulance worker is paid by the health programs too. A board and a job can both be named. */
  const c = M.charge(mk(1527), '0').consequences;
  assert.deepEqual(
    M.forClient(c, { licensed: true, boards: ['nursing', 'job:transport'] }).map(k => k.id),
    ['lic:nursing', 'job:transport', 'health'],
  );
  assert.deepEqual(
    M.forClient(c, { licensed: true, boards: ['job:ems'] }).map(k => k.id),
    ['job:ems', 'health'],
  );
  assert.deepEqual(
    M.forClient(c, { licensed: true, boards: ['job:notary'] }).map(k => k.id),
    ['job:notary'],
  );
  assert.match(M.forClient(c, { licensed: true, boards: [] })[0].headline, /^Choose a license or job/);
});
test('name change: barred for the listed offenses, delayed for every other felony, nothing for a misdemeanor', () => {
  const got = (id, f) =>
    M.charge(mk(id, f), null)
      .consequences.filter(m => m.rule.subject === 'name')
      .map(m => m.rule.id);
  for (const c of [['2702(a)(1)', /cause/], ['3701(a)(1)(i)'], ['3121(a)(1)'], ['3301(a)(1)(i)'], ['3702(a)']])
    for (const f of [{}, { inchoate: true }]) assert.deepEqual(got(byCite(...c), f), ['civ-name-barred'], c[0]);
  for (const c of [['3701(a)(1)(ii)'], ['3502(a)(1)'], ['2702(a)(4)']])
    assert.deepEqual(got(byCite(...c)), ['civ-name-felony'], c[0]);
  assert.deepEqual(got(byCite('2701(a)(1)')), []);
});
test('boating crimes carry Title 30’s fines, and boating DUI keeps its own', () => {
  const FINE = { 'F-2': '$5,000 to $25,000', 'F-3': '$2,500 to $15,000', 'M-1': '$1,500 to $10,000' },
    on = list.filter(e => !e.removed && /^30 Pa\.C\.S\. § 55(02\.[1-4]|07)/.test(e.cite));
  assert.equal(on.length, 13);
  /* The list calls a death a felony under all four duties. The statute does that only under (d), so the other three carry a misdemeanor's limits, and what a misdemeanor brings. */
  const listed = e => (/5507\([abc]\)/.test(e.cite) && e.cls === 'F-3' ? 'M-1' : e.cls);
  for (const e of on) assert.equal(M.charge(mk(e.id), '0').fine, FINE[listed(e)], e.cite + ' ' + e.cls);
  const death = on.filter(e => /5507/.test(e.cite) && e.cls === 'F-3');
  assert.equal(death.length, 4);
  for (const e of death) {
    const v = M.charge(mk(e.id), '0'),
      felony = /\(d\)/.test(e.cite),
      ids = v.consequences.map(m => m.rule.id);
    assert.equal(v.max, felony ? '7 years' : '5 years', e.cite);
    assert.equal(v.row.grade, 'F-3');
    assert.equal(v.row.ogs, '9');
    assert.equal(v.range.words, '3 to 6 months');
    for (const id of ['civ-voting-felony', 'civ-dna-felony', 'rc-felony-never', 'gaming-felony'])
      assert.equal(ids.includes(id), felony, e.cite + ' ' + id);
    assert.equal(ids.includes('rc-misd-petition'), !felony, e.cite);
    assert.ok(ids.includes('fa-fed-g1'), e.cite);
    assert.equal(/for the listed felony\.$/.test(v.alerts[0]?.text || ''), !felony, e.cite);
  }
  for (const [desc, fine] of [
    [/safe operation \(1st off\)$/, '$300'],
    [/safe operation \(3rd\/subsq off\)$/, '$500 to $5,000'],
    [/refused testing \(1st off\)$/, '$1,000 to $5,000'],
    [/refused testing \(3rd\/subsq off\)$/, '$2,500 to $10,000'],
  ])
    assert.equal(M.charge(mk(byCite('30 Pa.C.S. § 5502(a)(1)', desc)), '0').fine, fine, String(desc));
});
test('a warning leads wherever the listing has ended or the statute grades the offense differently', () => {
  const warned = list.filter(e => !e.removed && M.charge(mk(e.id), '0').alerts.length),
    ended = warned.filter(e => /through/i.test(M.charge(mk(e.id), '0').alerts[0].text)),
    boat = warned.filter(e => /^30 Pa\.C\.S\. § 5507\([abc]\)/.test(e.cite)),
    gun = warned.filter(e => /^18 Pa\.C\.S\. § 6105\(a\)\(1\)$/.test(e.cite));
  assert.equal(boat.length, 3);
  assert.ok(boat.every(e => e.cls === 'F-3'));
  /* A barred person with a gun in hand or within reach commits the higher grade, so the two lower lines say so. */
  assert.deepEqual(
    gun.map(e => [e.id, e.cls]),
    [
      [1102, 'F-2'],
      [1105, 'F-2'],
    ],
  );
  assert.equal(ended.length + boat.length + gun.length, warned.length);
  assert.ok(ended.length > 50);
  const refusal = list.filter(e => /3802\(h\)\(1\)/.test(e.cite) && /refus/i.test(e.desc) && !e.removed);
  assert.deepEqual(
    refusal.map(e => [e.cls, M.charge(mk(e.id), '0').alerts.length]).sort(),
    [
      ['M', 1],
      ['M-1', 0],
    ].sort(),
  );
  assert.match(M.charge(mk(refusal.find(e => e.cls === 'M').id), '0').alerts[0].text, /July 19, 2026/);
  for (const e of warned) {
    const v = M.charge(mk(e.id), '0'),
      n = M.notesFor(v);
    assert.ok(n[0].stop, e.cite);
    assert.equal(n[0].text, M.notesFor(v, true)[0].text);
  }
});
test('the DUI lines the grading law leaves out say so', () => {
  const g = list
    .filter(e => !e.removed)
    .map(e => [e, M.charge(mk(e.id), '0')])
    .filter(([, v]) => v.gap);
  assert.equal(g.length, 7);
  for (const [e, v] of g) {
    assert.match(e.cite, /^75 Pa\.C\.S\. § 3802/);
    assert.doesNotMatch(v.gap.text, /This lookup/);
    assert.ok(
      M.notesFor(v).some(n => n.text === v.gap.text),
      'full report',
    );
    assert.ok(!M.notesFor(v, true).some(n => n.text === v.gap.text), 'shown under the figures instead');
  }
});
test('a line the Commission printed twice is offered once, and a saved case that holds it still opens', () => {
  const twice = [...M.repeats()];
  assert.equal(twice.length, 8);
  for (const id of twice) {
    const e = list.find(x => x.id === id),
      row = M.charge(mk(id), '0').row;
    assert.equal(e.src, 'unpub');
    assert.ok(
      M.siblings(row).some(x => x.id === id),
      'its own page still lists it',
    );
    const other = list.find(
      x => x.id !== id && x.cite === e.cite && x.cls === e.cls && x.ogs === e.ogs && x.src !== 'unpub',
    );
    assert.ok(other, e.cite);
    assert.ok(!M.siblings(M.charge(mk(other.id), '0').row).some(x => x.id === id), e.cite);
  }
});
test('courthouse shorthand leads with the right charge', async () => {
  const { find, spoken } = await server.ssrLoadModule('/src/app/find.js'),
    first = q => {
      const e = find(q, {}).results[0]?.e;
      return e ? e.cite + ' ' + (e.parent ? e.parent.desc + ' ' : '') + e.desc : 'nothing';
    };
  for (const [q, want] of Object.entries({
    uuv: /§ 3928/,
    uua: /§ 3928/,
    tt: /§ 2706\(a\)\(1\)/,
    ddrd: /§ 2506/,
    drd: /§ 2506/,
    tbut: /§ 3921/,
    tut: /§ 3921/,
    ia: /§ 3126/,
    aa: /§ 2702\(a\)\(1\)/,
    aabv: /§ 3732\.1/,
    'aabv dui': /§ 3735\.1/,
    hbv: /§ 3732\(a\)/,
    hbvdui: /§ 3735\(a\)/,
    aidpi: /§ 3742/,
    ftr: /§ 4915/,
    ccw: /§ 6106/,
    dc: /§ 5503/,
    ssa: /§ 3122\.1/,
    cuf: /§ 7512/,
    'stat rape': /§ 3122\.1/,
    'statutory rape': /§ 3122\.1/,
    reap: /§ 2705/,
    pic: /§ 907/,
    rsp: /§ 3925/,
    ewoc: /§ 4304/,
    idsi: /§ 3123/,
    pwid: /780-113\(a\)\(30\)/,
    vufa: /§ 6105/,
    cucf: /§ 7512/,
    csam: /§ 6312/,
  }))
    assert.match(first(q), want, q);
  for (const [q, want] of Object.entries({
    'dui 1': /\(a\)\(1\).*1st off/,
    'dui 2': /\(a\)\(1\).*2nd off/,
    'DUI 3': /\(a\)\(1\).*3rd off/,
    'dui 4': /\(a\)\(1\).*4th/,
    dui2: /2nd off/,
    'dui #2': /2nd off/,
    'dwi 2': /2nd off/,
    'dui 1 prior': /2nd off/,
    'dui 2 priors': /3rd off/,
    'dui 2 highest': /3802\(c\).*2nd off/,
    'dui 3 refusal': /refused testing.*3rd off/,
    'dui tier 2': /3802\(b\)/,
  }))
    assert.match(first(q), want, q);
  for (const q of [
    'dui 3802',
    'dui 2 counts',
    'dui 2nd offense',
    '2702a1',
    'theft f3',
    '75 3802(d)(2)',
    'dui 2-4 years',
    'burglary',
  ])
    assert.equal(spoken(q), q, 'left as typed');
});
test('every drug line has a grade, and a line without one of its own takes it from the crime it raises', () => {
  const raised = list.filter(e => /^35 P\.S\. § 780-113/.test(e.cite) && /780-11[45]/.test(e.desc) && e.parent);
  assert.equal(raised.length, 188);
  const count = {};
  for (const e of raised) {
    count[e.cls] = (count[e.cls] || 0) + 1;
    assert.equal(e.cls, e.parent.cls);
    assert.equal(e.grade, e.parent.grade);
    const has = x => M.charge(mk(x.id), '0').consequences.some(m => m.rule.id === 'civ-voting-felony');
    assert.equal(has(e), has(e.parent), e.cite + ' ' + e.parent.desc);
  }
  assert.deepEqual(count, { F: 185, M: 3 });
  assert.equal(list.filter(e => !e.cls).length, 0);
});
test('homicide by vehicle while DUI says what the list leaves out', () => {
  const on = list.filter(e => /^75 Pa\.C\.S\. § 3735\(a\)\(1\)/.test(e.cite));
  assert.equal(on.length, 2);
  for (const e of on)
    assert.ok(
      M.notesFor(M.charge(mk(e.id), '0'), true).some(
        n =>
          /at least 5 years in prison for each victim/.test(n.text) &&
          n.cite === '75 Pa.C.S. § 3735(a)(1)(iii), (a)(4)',
      ),
      e.cite,
    );
});
test('a section the list names only inside other lines, or a subsection it does not have, still leads somewhere', async () => {
  const { find } = await server.ssrLoadModule('/src/app/find.js'),
    lines = q => find(q, {}).results.map(r => r.e);
  for (const n of ['4', '5']) {
    const all = list.filter(e => e.desc.includes('780-11' + n));
    for (const q of ['780-11' + n, '35 P.S. § 780-11' + n]) assert.equal(lines(q).length, all.length, q);
    const some = lines('780-11' + n + ' cocaine');
    assert.ok(some.length > 0 && some.length < all.length);
    assert.ok(some.every(e => /cocaine/i.test(e.parent.desc) && e.desc.includes('780-11' + n)));
  }
  for (const q of ['691.1', '691.602(b)', '35 P.S. § 691.602']) assert.match(lines(q)[0].cite, /§§ 691/, q);
  const r = find('75 3735(a)(1)(iii)', {});
  assert.deepEqual(r.under, { asked: '3735(a)(1)(iii)', shown: '3735(a)(1)' });
  assert.equal(r.results.length, 2);
  assert.ok(!r.topics.includes('vehicle') && !r.citeNoMatch);
  assert.deepEqual(find('18 Pa.C.S. § 2702(z)', {}).under, { asked: '2702(z)', shown: '2702' });
  /* A subsection that is listed, and a section that is not, are answered as before. */
  assert.equal(find('2702(a)(1)', {}).under, undefined);
  /* § 3714(a), careless driving, stood here until it got a line of its own (M03). § 3310(a), following too closely, has none. */
  assert.ok(find('75 3310(a)', {}).topics.includes('vehicle'));
  assert.ok(find('18 9999(a)', {}).citeNoMatch);
});
test('a long list is narrowed by what the case turns on', async () => {
  const { find, filterOf } = await server.ssrLoadModule('/src/app/find.js'),
    by = q => {
      const l = find(q).results.map(r => r.e),
        f = filterOf(l);
      return { ...f, l, of: k => l.filter(e => f.of(e) === k) };
    };
  const p = by('pwid');
  assert.equal(p.name, 'drug');
  assert.deepEqual(p.all, [
    'Fentanyl',
    'Heroin',
    'Cocaine',
    'Meth',
    'Marijuana',
    'Other narcotics',
    'MDMA',
    'PCP',
    'Other',
  ]);
  /* Each line stands under one drug, and under the right one. */
  assert.equal(
    p.all.reduce((n, k) => n + p.of(k).length, 0),
    p.l.length,
  );
  const words = {
      Meth: /methamphetamine/i,
      'Other narcotics': /other narcotics, Sched I & II/i,
      Other: /deliver-Sched (I|II|III|IV|V)\b/,
    },
    said = e => (e.parent ? e.parent.desc + ' ' : '') + e.desc;
  for (const k of p.all) {
    const lines = p.of(k).filter(e => e.cite === '35 P.S. § 780-113(a)(30)');
    assert.ok(lines.length >= 6, k);
    for (const e of lines) assert.match(said(e), words[k] || new RegExp(k, 'i'));
    /* A line of another section may stand here too. No drug that has a chip is left under “Other.” */
    if (k === 'Other')
      for (const e of p.of(k)) assert.doesNotMatch(said(e), /fentanyl|heroin|cocaine|methamph|marijuana|MDMA|\bPCP\b/i);
  }
  for (const q of ['drug delivery', 'possession with intent', '780-113(a)(30)']) assert.equal(by(q).name, 'drug', q);
  assert.equal(by('dui second').name, 'kind of DUI');
  assert.deepEqual(by('dui second').all, ['General', 'High', 'Highest', 'Drugs', 'Refusal']);
  /* With one drug there is nothing to choose, so the grades stand there again. */
  for (const q of ['heroin', 'theft', 'aggravated assault']) assert.equal(by(q).name, 'grade', q);
});
test('a citation is found however it is written, and a number alone means the plain offense', async () => {
  const { find } = await server.ssrLoadModule('/src/app/find.js'),
    ways = {
      '18 Pa.C.S. § 3929(a)(1)': [
        '3929',
        '18 3929',
        '3929.',
        '“3929,”',
        'section 3929',
        'title 18 section 3929',
        'title 18, § 3929',
        '18-3929',
        '18:3929',
        '18 pa. cons. stat. § 3929',
        '18 Pa.C.S.A. § 3929(a)(1).',
        'crimes code 3929',
      ],
      '75 Pa.C.S. § 3802(c)': [
        '3802(c)',
        '75 3802(c)',
        'title 75 section 3802(c)',
        'vehicle code 3802(c),',
        '75-3802(c)',
      ],
      '35 P.S. § 780-113(a)(30)': [
        '780-113(a)(30)',
        '35 P.S. § 780-113(a)(30)',
        'title 35 section 780-113(a)(30)',
        '780-113a30',
        'a30',
        'section 13(a)(30)',
        'act 64 section 13(a)(30)',
        'cs 13 a 30',
      ],
    };
  for (const [cite, all] of Object.entries(ways))
    for (const q of all) {
      const e = find(q, {}).results[0]?.e;
      assert.equal(e?.cite, cite, q);
      if (/^35/.test(cite)) assert.match(e.desc, /^Possession with intent to deliver/, q);
    }
  /* A sale to a minor still leads when it is what was typed. */
  assert.match(find('780-113(a)(30) distribution to minors', {}).results[0].e.desc, /780-114/);
  assert.equal(find('washing vehicle titles', {}).results[0].e.cite, '18 Pa.C.S. § 4118');
});
test('every phrase the search was taught leads with its charge', async () => {
  const { find, SAID, FIRST, SHORT } = await server.ssrLoadModule('/src/app/find.js'),
    first = q => {
      const e = find(q, {}).results[0]?.e;
      return e ? e.cite + ' ' + (e.parent ? e.parent.desc + ' ' : '') + e.desc : 'nothing';
    };
  const WANT = {
    'attempted murder 1': /§ 2502 Inchoate/,
    'murder 1': /§ 2502\(a\)/,
    'murder 2': /§ 2502\(b\)/,
    'murder 3': /§ 2502\(c\)/,
    'felony murder': /§ 2502\(b\)/,
    homicide: /§ 2502\(a\)/,
    'criminal homicide': /§ 2502\(a\)/,
    'drug-induced homicide': /§ 2506/,
    'overdose death': /§ 2506/,
    'physical menace': /§ 2701\(a\)\(3\)/,
    'simple assault by physical menace': /§ 2701\(a\)\(3\)/,
    cyberstalking: /§ 2709\.1/,
    'hate crime': /§ 2710/,
    'statutory rape': /§ 3122\.1/,
    'indecent assault under 13': /§ 3126\(a\)\(7\)/,
    'public masturbation': /§ 3127/,
    'hidden camera': /§ 7507\.1/,
    upskirting: /§ 7507\.1/,
    'stun gun': /§ 908\.1/,
    taser: /§ 908\.1/,
    'unlawful possession of a firearm': /§ 6105/,
    'prohibited person': /§ 6105/,
    'carrying concealed': /§ 6106/,
    'weapon in prison': /§ 5122/,
    'weapon in jail': /§ 5122/,
    'strong-arm robbery': /§ 3701/,
    blackmail: /§ 3923/,
    'cable theft': /§ 3926/,
    'utility theft': /§ 3926/,
    'fare evasion': /§ 3926/,
    'failure to return rental car': /§ 3932/,
    'counterfeit goods': /§ 4119/,
    'elder financial abuse': /§ 3922\.1/,
    'money laundering': /§ 5111/,
    racketeering: /§ 911/,
    hacking: /§ 7611/,
    wiretapping: /§ 5703/,
    'secret recording': /§ 5703/,
    'leaving scene': /§ 3742/,
    'fled the scene': /§ 3742/,
    'failure to stop for police': /§ 3733/,
    'fled from police': /§ 3733/,
    'drag racing': /§ 3367/,
    'street racing': /§ 3367/,
    'fake license plate': /§ 7122/,
    'fake registration': /§ 7122/,
    'fake inspection sticker': /§ 7122/,
    'unlicensed driver': /^nothing$/,
    'DUI with a child': /§ 3802\(a\)\(1\).*minor/,
    'DUI kid passenger': /§ 3802\(a\)\(1\).*minor/,
    'furnishing alcohol': /§ 6310\.1/,
    'obtaining drugs by fraud': /780-113\(a\)\(12\)/,
    'PWID second offense': /780-113\(a\)\(30\).*Second or subsequent/,
    'PWID cocaine 2nd': /780-113\(a\)\(30\).*cocaine.*Second or subsequent/,
    'marijuana grow': /780-113\(a\)\(30\).*plants/,
    delivery: /780-113\(a\)\(30\)/,
    691.602: /§§ 691\.1/,
    'possession cocaine': /780-113\(a\)\(16\)/,
    'possession marijuana': /780-113\(a\)\(31\)/,
    'aggravated assault': /§ 2702\(a\)\(1\)/,
    'assault with a deadly weapon': /§ 2702\(a\)\(4\)/,
    'corruption of minors': /§ 6301/,
    extortion: /§ 3923/,
    'false ID to police': /§ 4914/,
    'instrument of crime': /§ 907/,
    'possession of stolen property': /§ 3925/,
    'possession of marijuana with intent': /780-113\(a\)\(30\)/,
  };
  const taught = [...SAID, ...FIRST].flatMap(x => x[0].split(', '));
  assert.deepEqual(Object.keys(WANT).sort(), [...taught].sort());
  for (const [q, want] of Object.entries(WANT)) assert.match(first(q), want, q);
  /* A blood alcohol number names its subsection, after a count of offenses or without one, on the road or on the water. */
  for (const [q, want] of Object.entries({
    'dui .18': /3802\(c\).*1st off/,
    'dui .09': /3802\(a\)\(2\)/,
    'dui 0.12%': /3802\(b\)/,
    'bac .12': /3802\(b\)/,
    'dui 2 .16': /3802\(c\).*2nd off/,
    'dui 3 .09': /3802\(a\)\(2\).*3rd off/,
    'bui .17': /5502\(a\.2\)/,
    'boating bac .12': /5502\(a\.1\)/,
  }))
    assert.match(first(q), want, q);
  /* Possession alone is simple possession, whatever the drug, and paraphernalia keeps its own lines. */
  for (const [q, want] of Object.entries({
    'possession of a controlled substance': /\(a\)\(16\)/,
    'poss cds': /\(a\)\(16\)/,
    'simple possession fentanyl': /\(a\)\(16\)/,
    'possession of heroin': /\(a\)\(16\)/,
    'possession with intent to deliver paraphernalia': /\(a\)\(33\)/,
    'possession paraphernalia': /\(a\)\(32\)/,
    'delivery heroin': /\(a\)\(30\).*heroin/,
    'corruption of minors under 18': /§ 6301/,
    'false id cop': /§ 4914/,
    'aggravated assault by vehicle': /§ 3732\.1/,
    gta: /§ 3921/,
    rico: /§ 911/,
  }))
    assert.match(first(q), want, q);
  for (const k of Object.keys(SHORT)) assert.notEqual(first(k), 'nothing', k);
});
test('the rule on health care licenses speaks only for the boards that license health care', async () => {
  const { HEALTH } = await server.ssrLoadModule('/src/app/areas.js'),
    c = M.charge(mk(byCite('18 Pa.C.S. § 4117(b)(2)')), '0').consequences,
    row = b => M.forClient(c, { licensed: true, boards: [b] })[0];
  let health = 0;
  for (const b of boards) {
    if (HEALTH.has(b.slug)) {
      health++;
      /* Since December 30, 2026 the licensee’s own report, which has a time limit, stands first in the row of every board. */
      assert.match(row(b.slug).headline, /^Report a .* within 30 days\. The prosecutor must report/, b.slug);
    } else {
      assert.doesNotMatch(row(b.slug).headline, /prosecutor/, b.slug);
      assert.ok(
        row(b.slug).list.every(m => m.rule.id !== 'licensing-4117'),
        b.slug,
      );
    }
  }
  assert.ok(health > 10 && health < boards.length);
});
const RANKS = { yes: 3, depends: 2, review: 1, none: 0 },
  top = l => l.reduce((s, m) => (RANKS[m.status] > RANKS[s] ? m.status : s), 'none');
test('a stun gun is barred exactly where the Pennsylvania gun ban is, with the same label', () => {
  for (const e of list)
    for (const inchoate of [false, true]) {
      const c = M.charge(mk(e.id, { inchoate }), null).consequences,
        has = id => c.some(m => m.rule.id === id),
        at = e.id + ' ' + e.cite + (inchoate ? ' attempt' : '');
      /* A third DUI bars buying a gun, not having one, so § 908.1 does not follow it. The ban that comes from a protection order has a stun-gun rule of its own. */
      const gun = top(
          c.filter(m => m.rule.subject === 'pa-firearms' && !['fa-pa-pfa', 'fa-pa-dui3'].includes(m.rule.id)),
        ),
        stun = top(c.filter(m => /^fa-stun/.test(m.rule.id) && m.rule.id !== 'fa-stun-order'));
      assert.equal(stun, gun, at);
      assert.equal(has('fa-stun-order'), has('fa-pa-pfa') && gun !== 'yes', at);
    }
});
test('adding a charge never makes the firearms label weaker', () => {
  const area = ids => M.byArea(M.caseView(sheet(ids)).consequences).find(a => a.id === 'firearms'),
    bomb = list.map(e => e.id).filter(id => area([id]).headline === 'Federal ban on having explosives');
  assert.ok(bomb.length > 5);
  for (const x of bomb)
    for (const y of [85, 36, 473, 39, 982, 2031, 98])
      assert.ok(
        RANKS[area([x, y]).status] >= Math.max(RANKS[area([x]).status], RANKS[area([y]).status]),
        x + ' with ' + y,
      );
  assert.equal(
    area([bomb[0], byCite('2701(a)(1)')]).headline,
    'Federal ban on having explosives. Pennsylvania and federal bans depend on the facts',
  );
});
test('an offer never seems to end what does not turn on the conviction', () => {
  const x = (a, b, o) => {
      const c = sheet([a], o);
      c.offer = [{ ...mk(b), uid: 'o' }];
      return M.compareView(c);
    },
    told = v => v.moved.flatMap(m => [...m.gone, ...m.added, ...m.turned, m.a.headline, m.b.headline]).join(' | '),
    quiet = byCite('5503(a)(1)'),
    entry = (v, id) => v.stays.find(t => t.id === id)?.text || '';
  const aside = rules
      .filter(r => ['property', 'conduct', 'petition', 'killing', 'refusal', 'refusal-boat'].includes(r.turnsOn))
      .map(r => r.title),
    clean = v => aside.forEach(t => assert.ok(!told(v).includes(t), t));
  const drug = x(1527, quiet);
  clean(drug);
  assert.deepEqual(drug.kinds, ['use', 'housing', 'property', 'admission']);
  assert.deepEqual(
    drug.stays.map(t => t.id),
    drug.kinds,
  );
  assert.match(entry(drug, 'property'), /^Some forfeitures need no conviction\./);
  const card = x(byCite('4120(a)', /F-3|/), quiet);
  clean(card);
  assert.ok(card.kinds.includes('conduct'));
  const blow = x(byCite('2702(a)(1)', /cause/), quiet);
  assert.doesNotMatch(told(blow), /protection order/);
  assert.match(entry(blow, 'order'), /^A ban under a protection from abuse order, .* lasts until the order/);
  const touch = x(byCite('3126(a)(1)'), quiet);
  clean(touch);
  assert.match(entry(touch, 'petition'), /^The victim may still ask for one: /);
  const death = x(byCite('2503(a)'), byCite('2504(a)'));
  clean(death);
  assert.match(entry(death, 'killing'), /willful and unlawful killing, whatever the title of the conviction/);
  assert.deepEqual(x(1527, 1527).stays, []);
  for (const r of rules.filter(r => /^civ-forfeit|^civ-seize/.test(r.id)))
    assert.ok(r.turnsOn === 'property' || /convict|sentence|court may direct/i.test(r.text + r.needs), r.id);
});
const omni = n => ({ uid: 'omni' + n, spec: { omni: n }, facts: M.blankFactsOf(), own: null });
const beside = (a, b, o) => {
  const put = l => l.map((c, i) => (typeof c === 'number' ? { ...mk(c), uid: 'c' + i } : { ...c, uid: 'c' + i }));
  return M.compareView({ ...sheet([], o), charges: put(a), offer: put(b) });
};
/* December 27, 2026: with several charges, a rule that ends beside one that stays under the same section also says which charge and which section bring it (review-51.test.mjs). The tests that compare a title with the title of a rule read it without that. */
const titles = m =>
  m && {
    ...m,
    ...Object.fromEntries(
      ['gone', 'added', 'still', 'may'].map(k => [k, m[k].map(t => t.replace(/ \(charges? \d.*\)$/, ''))]),
    ),
  };
const quietOf = x => [...x.moved, ...x.same, ...x.stays, ...x.limits];
test('a charge chosen by grade or score never lets the comparison say that a consequence ends or is new', () => {
  let x = beside([600], [omni(3), 986]); // § 5506 is always M-3. The grade of 982 is open under § 5503(b), so it would list the rules for a summary offense too
  assert.deepEqual(x.limits, [
    'In the offer, charge 1 was chosen by grade or score and not checked, so nothing can be shown as ended.',
  ]);
  assert.deepEqual(x.heads, ['As charged', 'Offer, charge 2 only']);
  assert.ok(x.held.length > 2);
  assert.deepEqual(
    x.moved.flatMap(m => [...m.gone, ...m.still, ...m.may]),
    [],
  );
  assert.ok(x.moved.every(m => m.added.length));
  assert.match(
    x.close,
    /^Fewer or weaker rules are listed for the checked part of the offer in .*\. But charge 1 was not checked, so nothing there is shown as ended\. Same result in what was checked: /,
  );
  x = beside([1527, omni(6)], [1503]);
  assert.deepEqual(x.limits, [
    'As charged, charge 2 was chosen by grade or score and not checked, so a rule or label listed only for the offer may not be new.',
  ]);
  assert.deepEqual(x.heads, ['As charged, charge 1 only', 'Offer']);
  assert.ok(x.moved.some(m => m.gone.length));
  x = beside([449, omni(3), omni(4)], [omni(3), 985]);
  assert.equal(x.limits.length, 2);
  assert.match(x.limits[1], /charges 2 and 3 were chosen/);
  assert.deepEqual(
    x.moved.flatMap(m => [...m.gone, ...m.still, ...m.may]),
    [],
  );
  x = beside([98, 1539], [98, omni(3)]);
  assert.deepEqual(x.moved, []);
  assert.deepEqual(x.same, ['Sex-offense registration']);
  assert.match(x.close, /But charge 2 was not checked, so nothing there is shown as ended\./);
  assert.doesNotMatch(x.close, /^(Same|Each)/);
  /* A weaker label is left out when an unchecked charge in the offer could carry the stronger one. A stronger label is always shown. */
  const low = Object.fromEntries(Object.entries(STATUS).map(([k, v]) => [v, RANK[k]])),
    stronger = l =>
      l.map(s => {
        const w = / \((\w+) to (\w+)\)$/.exec(s);
        return low[w[2]] > low[w[1]];
      }),
    labels = y => y.moved.flatMap(m => m.turned);
  assert.deepEqual(stronger(labels(beside([71], [1485]))).sort(), [false, true]);
  assert.deepEqual(stronger(labels(beside([71], [1485, omni(2)]))), [true]);
  for (const [a, b, re] of [
    [[1503], [omni(3)], /^The offer was chosen by grade or score/],
    [[omni(5)], [1503], /^The charge as filed was chosen by grade or score, so its/],
    [[omni(5), omni(2)], [1503], /^The charges as filed were chosen by grade or score, so their/],
    [[omni(5)], [omni(3)], /^Both sides were chosen by grade or score/],
  ]) {
    const y = beside(a, b);
    assert.match(y.blind, re);
    assert.deepEqual(quietOf(y), []);
    assert.ok(y.figures.length > 2);
  }
});
test('each kind of rule that outlasts a plea has its entry, and only where the charge as filed brings one', () => {
  const kinds = (a, b, profile = {}) => beside([].concat(a), [].concat(b), { profile }).kinds,
    has = (l, ...k) => k.forEach(x => assert.ok(l.includes(x), x + ' of ' + l)),
    lacks = (l, ...k) => k.forEach(x => assert.ok(!l.includes(x), x + ' of ' + l));
  assert.deepEqual(kinds(1944, 1927, { cdl: true }), ['refusal']);
  has(kinds(1944, 982), 'refusal', 'harm', 'family', 'conduct');
  assert.deepEqual(kinds(85, 982), ['harm', 'order', 'family', 'housing', 'conduct']);
  has(kinds(1794, 982), 'refusal-boat');
  assert.deepEqual(kinds([1927, 2031], 1927), []);
  assert.deepEqual(kinds(20, 98), ['killing']);
  has(kinds(1139, 982, { children: true }), 'educator');
  lacks(kinds(1139, 982), 'educator');
  has(kinds(600, 1503), 'use');
  has(kinds(1762, 1503), 'use');
  lacks(kinds(600, 982), 'use');
  for (const id of [1503, 1927, 85, 212]) assert.deepEqual(kinds(id, id), []);
  assert.match(M.STAYS.refusal.text, /so does any ignition interlock/);
  for (const [k, t] of Object.entries(M.STAYS)) assert.ok(t.title && /^[A-Z][^]*\.$/.test(t.text), k);
});
test('what the offer brings in other words is not listed as ended or new', () => {
  const at = (a, b, area, o) => titles(beside([].concat(a), [].concat(b), o).moved.find(m => m.id === area)),
    none = (l, re) => assert.ok(!l.some(t => re.test(t)), l.join('; '));
  /* The same title on both sides says nothing. Another title on the same question is named, never listed as ended or new. */
  for (const a of [1527, 1378]) {
    const g = at(a, 1503, 'firearms');
    assert.ok(g.gone.length);
    none([...g.gone, ...g.added, ...g.still], /^No license to carry/);
  }
  assert.deepEqual(at(1503, 430, 'firearms').still, ['No license to carry (maximum over one year)']);
  none(at(1503, 430, 'firearms').added, /^No license to carry/);
  assert.ok(beside([1527], [982]).moved.every(m => !m.still.length));
  /* A weaker answer to the same question ends the stronger one, and is named. */
  const g = at(98, 430, 'firearms');
  assert.ok(g.gone.includes('Pennsylvania firearm ban (listed offense)'));
  assert.ok(g.may.includes('Pennsylvania firearm ban on a second felony theft conviction'));
  none(g.gone, /^Federal firearm and ammunition ban/);
  const w = at([98, 430], 430, 'work');
  assert.ok(w.gone.includes('Barred from school employment, no time limit'));
  assert.deepEqual(w.still, [
    'Barred from school employment for ten years after the sentence',
    'No ride-share driving for seven years after a felony theft',
  ]);
  assert.ok(w.may.includes('Act 235 weapons certificate may be denied'));
  assert.deepEqual(w.added, []);
  const twic = at([45, 244], 244, 'work');
  assert.deepEqual(
    [twic.gone, twic.still],
    [['Permanent bar to a TWIC card and hazmat endorsement'], ['Seven-year bar to a TWIC card and hazmat endorsement']],
  );
  /* A shorter list is not a change when each rule on it has its answer in the offer. */
  assert.deepEqual(
    beside([163, 265], [265]).moved.map(m => m.id),
    ['immigration'],
  );
  /* A rule that reaches nearly every charge is not new when it was already there. */
  none(at([100, 88], 88, 'sentencing').added, /served in county/);
  /* No row stands in two lists. */
  for (const [a, b] of [
    [98, 430],
    [[98, 430], 430],
    [244, [287, 430]],
    [100, 140],
    [140, 982],
  ])
    for (const m of beside([].concat(a), [].concat(b)).moved) {
      const l = [...m.gone, ...m.added, ...m.still, ...m.may, ...m.turned.map(t => t.replace(/ \(\w+ to \w+\)$/, ''))];
      assert.equal(new Set(l).size, l.length, l.join('; '));
    }
});
test('an offer names the lighter answer that stays, and calls nothing new that the charge as filed already brought', () => {
  const at = (a, b, area, profile = {}) =>
      titles(beside([].concat(a), [].concat(b), { profile }).moved.find(m => m.id === area)),
    kinds = (a, b) => beside([a], [b]).kinds,
    only = (m, l) => assert.deepEqual([m.gone, m.added, m.still, m.may], l);
  only(at(431, 2368, 'immigration', { noncitizen: true }), [
    ['If it is a crime involving moral turpitude, no petty offense exception'],
    [],
    [],
    ['A short maximum does not end the moral turpitude question'],
  ]);
  assert.deepEqual(at([1692, 1716], 1716, 'immigration', { noncitizen: true }).may, [
    'Small amount of marijuana: a deportation exception, not a safe plea',
  ]);
  only(at(1149, 1145, 'firearms'), [
    [
      'Federal firearm and ammunition ban',
      'No license to carry (maximum over one year)',
      'License to sell firearms revoked for three years',
    ],
    [],
    [],
    [
      'License to carry may be denied on character and reputation',
      'License to sell firearms forfeited for breaking a condition',
    ],
  ]);
  only(at([2031, 2674], 2031, 'driving'), [['12-month license suspension for fleeing'], [], [], []]);
  only(at([1945, 2484], [1927, 2484], 'record'), [
    [],
    ['Another conviction here leaves only a petition to seal this record'],
    [],
    [],
  ]);
  /* 18 Pa.C.S. § 2706(d): a threat that diverts people from their normal operations is a third-degree felony. So this line is a misdemeanor for certain once that was answered with no. */
  only(at(123, mk(2295, { diverted: 'no' }), 'record'), [
    [],
    [],
    [],
    ['Record can be sealed by petition after 7 years'],
  ]);
  only(at(123, 2295, 'record'), [
    [],
    ['Felony record cannot be sealed by waiting'],
    [],
    ['Record can be sealed by petition after 7 years'],
  ]);
  only(at(431, 2368, 'record'), [[], ['Record can seal automatically after 7 years'], [], []]);
  {
    const m = at(730, 2471, 'work', { licensed: true, boards: ['job:insurance'] });
    assert.ok(m.gone.includes('Grounds to deny or revoke a Pennsylvania insurance license'));
    assert.ok(m.may.includes('Insurance license at risk if the offense was dishonest or coercive'));
    assert.ok(!m.added.some(t => /insurance/i.test(t)));
  }
  assert.deepEqual(at([1760, 2031], 2031, 'work', { licensed: true, boards: ['job:ems', 'job:pilot'] }).gone, [
    'EMS vehicle operator certification suspended for two years',
  ]);
  assert.deepEqual(at(2302, 129, 'work', { elder: true }).added, []);
  /* The sheriff's own judgment is not mentioned where the offer itself bars the license to carry. */
  assert.ok(kinds(123, 2352).includes('sheriff'));
  assert.ok(!kinds(123, 2295).includes('sheriff'));
});
test('suspensions that come once for each conviction are counted, on the Case page and in the offer', () => {
  const put = l =>
      l.map((c, i) =>
        Array.isArray(c)
          ? { ...mk(c[0], c[1]), uid: 'u' + i, ...c[2] }
          : { ...(typeof c === 'number' ? mk(c) : c), uid: 'u' + i },
      ),
    line = (...l) =>
      M.byArea(M.caseView({ ...sheet([]), charges: put(l) }).consequences).find(a => a.id === 'driving').headline,
    move = (a, b) => beside(a, b).moved.find(m => m.id === 'driving');
  /* By hand, from 75 Pa.C.S. §§ 1532(a), (a.1), (b) and 1543(c): the term that one conviction on each line brings, in months. */
  const T = {
    three: ['3-year license suspension', 36],
    year: ['1-year license suspension', 12],
    flee: ['12-month license suspension for fleeing', 12],
    half: ['6-month license suspension', 6],
    more: ['Added 1-year suspension, or 2-year revocation if already revoked', 12],
  };
  const TERM = {
      1763: 'three',
      1767: 'three',
      1773: 'three',
      1775: 'year',
      1776: 'year',
      1777: 'year',
      2675: 'year',
      1780: 'year',
      1782: 'year',
      2681: 'year',
      2683: 'year',
      2684: 'year',
      2673: 'flee',
      2674: 'flee',
      1762: 'half',
      2720: 'half',
      2721: 'half',
      2677: 'half',
      1759: 'more',
      1761: 'more',
    },
    ids = Object.keys(TERM).map(Number);
  let same = 0;
  assert.deepEqual(
    [
      ...new Set(
        list
          .filter(e => M.charge(mk(e.id), '0').consequences.some(m => m.rule.stacks))
          .map(e => e.cite.match(/§ ([\d.]+)/)[1]),
      ),
    ].sort(),
    ['1543', '3367', '3732', '3733', '3735', '3735.1', '3742', '3742.1', '3743', '7111', '7121', '7122'],
  );
  for (const a of ids)
    for (const b of ids) {
      if (a === b) continue;
      const [x, y] = [T[TERM[a]], T[TERM[b]]],
        what = a + ' ' + b,
        h = line(a, b),
        one = move([a, b], [a]),
        two = move([a], [a, b]);
      if (x === y) {
        same++;
        assert.equal(h, x[0] + ', for each of 2 convictions', what);
        assert.deepEqual(one.counted, [x[0] + ' (2 as charged, 1 with the offer)'], what);
        assert.deepEqual(two.counted, [x[0] + ' (1 as charged, 2 with the offer)'], what);
        assert.ok(!one.gone.includes(x[0]) && !two.added.includes(x[0]), what);
        assert.equal(one.b.headline, x[0], what);
      } else {
        const top = x[1] === y[1] ? [x[0], y[0]] : [(x[1] > y[1] ? x : y)[0]];
        assert.ok(
          top.some(t => h === t + ', plus 1 more suspension'),
          what + ' ' + h,
        );
        assert.ok(one.gone.includes(y[0]) && two.added.includes(y[0]), what);
        assert.deepEqual([...one.counted, ...two.counted], [], what);
      }
    }
  assert.ok(same > 60, String(same));
  /* The same line twice is two convictions. A withdrawn count or an attempt is none. */
  assert.equal(line(1775, 1775), T.year[0] + ', for each of 2 convictions');
  assert.equal(line(1763, 1764, 1775), T.three[0] + ', for each of 2 convictions, plus 1 more suspension');
  assert.equal(line(1775, [1776, {}, { outcome: 'withdrawn' }]), T.year[0]);
  assert.equal(line(1775, [1776, { inchoate: true }]), T.year[0]);
  assert.equal(line(1762, 2677, 2673), T.flee[0] + ', plus 2 more suspensions');
  /* Two DUI counts from one drive bring one suspension, and an exempt first DUI brings none. Whether a DUI adds its own to the one for homicide by vehicle while DUI is not settled, and only there it is not counted. */
  assert.equal(line(1944, 2031), '12-month license suspension');
  assert.equal(line(1777, 1927), T.year[0]);
  /* A first refusal has no exemption once the test and the admission are entered, § 3804(c), (e)(2)(iii). While they are missing, or after a blood test without a warrant, it is not settled whether the exemption covers it, so
     its suspension is not one that is sure. It is counted apart, with that condition: a line with the year alone read as if the DUI brought none, and as if a plea to general impairment changed nothing for the license. These two expected the year alone before. */
  const refused = [1944, { refusedTest: 'breath', refusedProof: 'admitted' }];
  assert.equal(line(1775, refused), '12-month license suspension, plus 1 more suspension');
  const OPEN = ', plus 1 more suspension of 12 months, unless the first-offense exemption fits';
  assert.equal(line(1775, 1944), T.year[0] + OPEN);
  assert.equal(line(1775, [1944, { refusedTest: 'none' }]), T.year[0] + OPEN);
  assert.equal(line(1763, 2031), T.three[0] + ', plus 1 more suspension');
  assert.equal(line(1773, 2031), T.three[0]);
  assert.equal(line(1773, 1763, 2031), T.three[0] + ', for each of 2 convictions');
  assert.equal(line(1773, 1775, 2031), T.three[0] + ', plus 1 more suspension');
  for (const e of list) {
    const l = M.charge(mk(e.id), '0').consequences.map(m => m.rule.id);
    assert.equal(l.includes('lic-dui-companion-homicide'), /§ 3735\(/.test(e.cite), e.cite);
    assert.ok(!(l.includes('lic-dui-companion') && l.includes('lic-dui-companion-homicide')), e.cite);
  }
  assert.equal(line(1777, 2034), '18-month license suspension, plus 1 more suspension');
  assert.equal(line(refused, 2673), '12-month license suspension, plus 1 more suspension');
  /* A charge that was not looked up may bring one of its own, so the number is not said to fall because of the offer, or to rise from the charges as filed. */
  assert.equal(move([1775, 1776], [1775, omni(3)]), undefined);
  assert.deepEqual(move([1775, omni(3)], [1775, 1776]).counted, []);
  assert.deepEqual(move([1775, 1776, 1780], [1775, 1776]).counted, [T.year[0] + ' (3 as charged, 2 with the offer)']);
  assert.equal(move([2681, 2683], [2683, 2684]), undefined);
  assert.deepEqual(move([1775, 1776], [1777, 1780]).counted, []);
});
test('headings that answer one question are not listed as ended or new', () => {
  const at = (a, b, area, profile = {}) =>
      titles(beside([].concat(a), [].concat(b), { profile }).moved.find(m => m.id === area)),
    title = id => rules.find(r => r.id === id).title;
  assert.equal(at([272, 295], 272, 'registration'), undefined);
  {
    const m = at(279, 288, 'registration');
    assert.ok(m.gone.includes(title('reg-older-life')));
    assert.ok(m.may.some(t => /^Older offense: 10-year/.test(t)));
    assert.ok(!m.added.length);
  }
  {
    const m = at(288, 279, 'registration');
    assert.ok(m.added.includes(title('reg-older-life')));
    assert.ok(!m.gone.some(t => /^Older offense/.test(t)));
  }
  for (const m of [at(1341, 1505, 'sentencing'), at(1505, 1341, 'sentencing')])
    assert.ok(
      (m && !m.gone.concat(m.added).some(t => /enhancement cost if the case ends/i.test(t))) || !m,
      JSON.stringify(m),
    );
  assert.equal(at([279, 288], 279, 'work'), undefined);
  assert.ok(at(279, 288, 'work').may.includes(title('pension-school-sexual-offense')));
  assert.ok(!at([431, 600], 600, 'immigration'));
  assert.deepEqual(at([395, 2031], 395, 'driving', { cdl: true }).may, [title('cdl-felony-vehicle')]);
  assert.ok(at(395, [395, 2031], 'driving', { cdl: true }).added.includes(title('cdl-dui')));
});
test('a ground of removal has not ended while a rule in the offer raises it', () => {
  const at = (a, b) =>
      beside([].concat(a), [].concat(b), { profile: { noncitizen: true } }).moved.find(m => m.id === 'immigration'),
    title = id => rules.find(r => r.id === id).title,
    lines = (m, k) => m[k].join(' | '),
    menace = title('imm-simple-a3'),
    pic = title('imm-pic');
  assert.equal(lines(at(98, 92), 'gone'), title('imm-agg-reckless'));
  assert.equal(lines(at(98, 92), 'may'), menace);
  assert.equal(lines(at(163, 92), 'gone'), '');
  assert.equal(lines(at(163, 92), 'may'), menace);
  assert.equal(lines(at(92, 163), 'gone'), menace);
  assert.equal(lines(at(92, 163), 'may'), ['imm-dv', 'imm-cov-general', 'imm-agg-cimt'].map(title).join(' | '));
  assert.ok(at(85, 92).added.includes(menace), 'menace is the heavier of the two simple assaults');
  assert.equal(lines(at(1134, 1140), 'gone'), '');
  assert.equal(lines(at(1134, 1140), 'may'), title('imm-6108'));
  assert.equal(lines(at(1140, 1134), 'added'), '');
  assert.equal(lines(at(1134, 2266), 'gone'), title('imm-firearm-ground'));
  assert.equal(lines(at(1134, 2266), 'may'), pic);
  assert.equal(lines(at(1527, 1692), 'may'), title('imm-mj-traffic'));
  assert.equal(lines(at(1692, 1527), 'added'), title('imm-drug-traffic'));
  /* Read from the rules’ own words, for every kind of charge that carries the heading and every kind of offer whose rule is labeled no weaker. */
  const GROUND = {
      'imm-dv': /domestic violence ground/i,
      'imm-cov-general': /crimes? of violence/i,
      'imm-sex-minor-af': /is categorically sexual abuse of a minor|is sexual abuse of a minor/i,
    },
    RULED_OUT = new Set(['imm-dv']),
    seen = new Map(); // the domestic violence rule itself asks for a crime of violence first
  for (const e of list) {
    const l = M.charge(mk(e.id), '0').consequences.filter(m => m.rule.area === 'immigration'),
      k = l
        .map(m => m.rule.id)
        .sort()
        .join();
    if (!seen.has(k)) seen.set(k, { id: e.id, l });
  }
  let pairs = 0;
  for (const [head, re] of Object.entries(GROUND)) {
    const own = [...seen.values()].filter(v => v.l.some(m => m.rule.id === head)),
      rank = RANK[rules.find(r => r.id === head).status];
    const offers = [...seen.values()].filter(
      v =>
        !v.l.some(m => m.rule.id === head) &&
        v.l.some(m => !RULED_OUT.has(m.rule.id) && RANK[m.status] >= rank && re.test(m.rule.title + ' ' + m.rule.text)),
    );
    assert.ok(own.length && offers.length, head);
    for (const a of own)
      for (const b of offers) {
        pairs++;
        const m = at(a.id, b.id);
        assert.ok(!m || !m.gone.includes(title(head)), head + ' ' + a.id + ' to ' + b.id);
      }
  }
  assert.ok(pairs > 500, String(pairs));
});
test('a lesser plea is not said to add a risk that the graver crime already had', () => {
  const FAMILY = [
    [
      'imm-dv',
      'immigration',
      [
        [20, 98],
        [32, 98],
        [412, 124],
        [853, 124],
      ],
    ],
    [
      'eldercare-federal-nursing-facility',
      'work',
      [
        [182, 198],
        [182, 2315],
        [414, 430],
        [419, 431],
        [1223, 1189],
        [272, 85],
      ],
    ],
    [
      'health-patient-abuse',
      'work',
      [
        [182, 198],
        [182, 2315],
        [412, 86],
        [1223, 1189],
      ],
    ],
    [
      'educator-moral-turpitude',
      'work',
      [
        [956, 929],
        [102, 85],
      ],
    ],
    [
      'health-fraud-felony',
      'work',
      [
        [393, 426],
        [412, 426],
        [421, 547],
      ],
    ],
  ];
  for (const [id, area, pairs] of FAMILY)
    for (const [a, b] of pairs) {
      const title = rules.find(r => r.id === id).title,
        on = x => M.charge(mk(x), '0').consequences.some(m => m.rule.id === id),
        m = beside([a], [b], { profile: { noncitizen: true } }).moved.find(m => m.id === area);
      assert.ok(on(b), id + ' does not reach ' + b);
      assert.ok(on(a) || id === 'educator-moral-turpitude', id + ' does not reach ' + a);
      assert.ok(!m || !m.added.includes(title), id + ': ' + a + ' to ' + b);
    }
  /* Robbery by slight force has no element of violent force, so the partner ground stays off it. */
  for (const e of list.filter(e => /^3701\(a\)\(1\)\((?:v|vi)\)/.test(e.key)))
    assert.ok(!M.charge(mk(e.id), '0').consequences.some(m => m.rule.id === 'imm-dv'), e.cite);
});
test('longer supervision follows all the terms added together, and never stands beside a life or Tier III term', () => {
  const says = (...ids) => M.caseView(sheet(ids)).consequences.some(m => m.rule.id === 'reentry-supervision'),
    after = (a, b) => beside(a, b).moved.find(m => m.id === 'sentencing') || { gone: [], added: [] },
    extra = l => l.some(t => /^Extra 12 months of supervision/.test(t));
  assert.ok(says(393));
  assert.ok(!says(430));
  assert.ok(says(430, 553));
  assert.ok(!says(22, 393));
  assert.ok(!says(163, 265));
  assert.ok(says(163));
  for (const a of [[393], [393, 430]]) assert.ok(!extra(after(a, [430, 553]).gone));
  assert.ok(extra(after([393], [430]).gone));
  assert.ok(extra(after([22, 393], [393]).added));
});
test('no title is shared by rules on two subjects', () => {
  const seen = new Map();
  for (const r of rules) {
    const k = (r.subject.startsWith('lic:') ? r.subject : '') + '|' + r.title,
      { topic } = M.topicOf(r);
    if (!seen.has(k)) seen.set(k, topic);
    assert.equal(topic, seen.get(k), r.id + ': ' + r.title);
  }
});
test('probation reads “None” only where every counted charge has a range', () => {
  const cell = (a, b, side) => beside([].concat(a), [].concat(b)).figures.find(f => f.key === 'probation')?.[side].one;
  assert.equal(cell(442, 2, 'b'), '—');
  assert.equal(cell(140, 982, 'a'), '—');
  assert.equal(cell(98, 982, 'a'), 'None');
  assert.equal(cell([98, 140], 982, 'a'), 'None for charge 1');
});
test('the line for the charges as filed is the one on the Case page', () => {
  const at = (a, b) => beside([a], [b]).moved.find(m => m.id === 'firearms').a,
    page = id => M.byArea(M.caseView(sheet([id])).consequences).find(a => a.id === 'firearms');
  assert.equal(at(20, 982).headline, 'Federal ban; no license to carry. Pennsylvania ban needs review');
  assert.equal(at(127, 1503).headline, 'License to carry may be denied on character and reputation');
  assert.equal(at(2050, 1503).headline, at(127, 1503).headline);
  for (let i = 0; i < list.length; i += 7) {
    const id = list[i].id,
      x = beside([id], [i % 2 ? 1503 : 982]),
      g = x.moved.find(m => m.id === 'firearms'),
      p = page(id);
    if (g) assert.deepEqual([g.a.status, g.a.headline], [p.status, p.headline], String(id));
    x.moved.forEach(m => assert.ok(m.a.headline !== 'No rule found' || !m.a.list.length, id + ' ' + m.label));
  }
});
test('probation says how much of it is restrictive, and “or less” only where the range starts at none', () => {
  const row = (a, b, key, prs) => beside([a], [b], { prs }).figures.find(f => f.key === key),
    x = row(1944, 1927, 'probation', '3');
  assert.equal(x.b.one, '6 months');
  assert.deepEqual(x.b.gaps, ['With 1–3 months of restrictive conditions.']);
  assert.equal(row(1944, 1762, 'range', '2').b.one, 'Probation or less');
  assert.equal(row(1944, 1927, 'range', '3').b.one, 'Probation');
  const two = M.caseView(sheet([85, 1927], { prs: '3' })).totals.rows.find(r => r.key === 'probation');
  assert.ok(
    two.gaps.some(g => /^Charge 2: with 1–3 months of restrictive conditions\.$/.test(g)),
    JSON.stringify(two.gaps),
  );
});
test('an offer that brings no conviction is not compared', () => {
  const off = { ...mk(1503), outcome: 'withdrawn' };
  let x = beside([1503], [off]);
  assert.equal(x.empty, 'No charge in the offer would bring a conviction.');
  assert.deepEqual([...x.figures, ...quietOf(x), x.close].filter(Boolean), []);
  assert.equal(beside([1503], []).empty, 'The offer has no charge yet.');
  assert.equal(beside([off], [1503]).empty, 'Every charge as filed ended without a conviction.');
});
test('a change on another board is not laid to the client’s own', () => {
  const lic = (a, b, boards) =>
    beside([a], [b], { profile: { licensed: true, boards } }).moved.find(m => m.id === 'licensing');
  const nurse = lic(1374, 789, ['nursing']);
  assert.deepEqual(nurse.gone, ['Nursing: on the Board’s schedule: presumption against a license']);
  assert.deepEqual(nurse.added, [
    'Accountancy and Real estate appraisers: on the Board’s schedule: presumption against a license',
  ]);
  const none = lic(1374, 789, []);
  assert.match(none.gone[0], /^[A-Z][^:]*, [^:]* and \d more: on the Board’s schedule: presumption against a license$/);
  assert.deepEqual(none.added, [
    'Accountancy and Real estate appraisers: on the Board’s schedule: presumption against a license',
  ]);
  const other = lic(392, 536, []);
  assert.equal(other.a.headline, other.b.headline);
  assert.deepEqual(
    [other.gone, other.added],
    [
      ['Pharmacy: on the Board’s schedule: presumption against a license'],
      ['Auctioneers: on the Board’s schedule: presumption against a license'],
    ],
  );
  /* A title that some boards keep is never shown as ended for all of them, and a list of boards stays readable beside a name that has commas of its own. */
  const some = beside([543, 643], [643]).moved.find(m => m.id === 'licensing');
  assert.deepEqual(some.gone, ['Auctioneers: on the Board’s schedule: presumption against a license']);
  for (const [a, b] of [
    [[45, 244], 244],
    [[163, 265], 163],
  ])
    for (const t of ['gone', 'still'])
      for (const s of beside(a, [b]).moved.find(m => m.id === 'licensing')[t])
        assert.doesNotMatch(s, /geologists, /, s);
});
test('every area shown as changed says what changed, on random pairs', () => {
  let seed = 41,
    named = 0;
  const rnd = n => {
      seed = (seed + 0x6d2b79f5) | 0;
      let z = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z;
      return ((z ^ (z >>> 14)) >>> 0) % n;
    },
    pick = () => (rnd(9) ? { ...mk(list[rnd(list.length)].id, { inchoate: !rnd(9) }) } : omni(1 + rnd(8))),
    some = () => Array.from({ length: 1 + rnd(2) }, pick);
  for (let i = 0; i < 700; i++) {
    const boards = [[], ['nursing'], ['pharmacy', 'job:ems']][rnd(3)],
      a = some(),
      b = some(),
      x = beside(a, b, { profile: boards.length ? { licensed: true, boards } : {} }),
      what = JSON.stringify([a, b].map(l => l.map(c => c.spec)));
    if (x.empty || x.blind) {
      assert.deepEqual(quietOf(x), [], what);
      continue;
    }
    const written = x.moved;
    x.moved = written.map(titles);
    x.moved.forEach(m =>
      assert.ok(
        m.a.status !== m.b.status ||
          m.a.headline !== m.b.headline ||
          m.gone.length ||
          m.added.length ||
          m.turned.length ||
          m.counted.length ||
          m.may.length ||
          m.still.length,
        what + m.label,
      ),
    );
    if (x.gaps[1])
      assert.deepEqual(
        x.moved.flatMap(m => m.gone),
        [],
        what,
      );
    assert.equal(x.moved.length + x.same.length + x.held.length, AREAS.length, what);
    /* Read back against the two rule lists, rule by rule. One rule answers for another on its subject when it is at least as sure and weighs at least as much. Nothing is said to end that the offer answers, nothing that ended goes unsaid, nothing is new that the charges as filed answered until the offer, and nothing new goes unsaid unless a sure rule of the offer covers it, or it is an even exchange in an area where nothing else changes. */
    const rows = v =>
        v.consequences
          .filter(m => !M.NOT_BY_CONVICTION.has(m.rule.id))
          .map(m => ({
            title: m.rule.title,
            area: m.area,
            general: m.general,
            status: m.status,
            lasts: !!(m.rule.outlasts || m.rule.explains || m.rule.turnsOn),
            board: m.rule.subject.startsWith('lic:'),
            ids: m.ids,
            ...M.topicOf(m.rule),
          })),
      L = rows(x.a),
      R = rows(x.b),
      by = (l, r) =>
        !r.topic
          ? []
          : l.filter(
              q =>
                q.title !== r.title &&
                (q.topic === r.topic || q.raises.includes(r.topic)) &&
                RANK[q.status] >= RANK[r.status] &&
                q.weight >= r.weight,
            ),
      titled = (l, r) => l.filter(q => q.title === r.title && !q.board),
      stays = q => titled(R, q).some(z => RANK[z.status] >= RANK[q.status]);
    /* A charge named behind a title brings the rule of that title, on its own side. */
    written.forEach((m, i) => {
      for (const [k, side] of [
        ['gone', L],
        ['still', R],
        ['may', R],
      ])
        m[k].forEach((t, j) => {
          const said = / \(charges? (\d+(?:(?:, | and )\d+)*), /.exec(t);
          if (!said) return assert.equal(t, x.moved[i][k][j], what);
          named++;
          for (const n of said[1].match(/\d+/g))
            assert.ok(
              side.some(r => r.title === x.moved[i][k][j] && r.ids.includes(+n)),
              what + 'not brought by charge ' + n + ': ' + t,
            );
        });
    });
    for (const m of x.moved) {
      for (const t of m.gone) {
        const mine = L.filter(r => r.title === t && !r.board);
        assert.ok(!R.some(r => r.title === t && !r.board), what + t);
        assert.ok(!mine.length || mine.some(r => !by(R, r).length), what + 'has not ended: ' + t);
      }
      for (const t of m.added) assert.ok(!L.some(r => r.title === t && !r.board), what + 'not new: ' + t);
      if (!x.gaps[1])
        for (const r of R.filter(r => m.added.includes(r.title) && !r.board))
          assert.ok(!by(L, r).length || by(L, r).some(stays), what + 'takes the place of one that ended: ' + r.title);
      for (const [l, sure] of [
        [m.still, true],
        [m.may, false],
      ])
        for (const r of R.filter(r => l.includes(r.title) && !r.board))
          assert.ok(titled(R, r).some(q => q.status === 'yes') === sure, what + 'label: ' + r.title);
      assert.deepEqual(
        [...m.still, ...m.may].filter(
          t => !R.some(r => r.title === t || (r.board && t.toLowerCase().endsWith(r.title.toLowerCase()))),
        ),
        [],
        what,
      );
    }
    for (const r of R.filter(r => !r.board && !r.general && !L.some(q => q.title === r.title)))
      if (
        !(
          by(L, r).length &&
          R.some(q => q.title !== r.title && q.topic === r.topic && q.status === 'yes' && q.weight >= r.weight)
        )
      ) {
        const m = x.moved.find(m => m.id === r.area);
        assert.ok(
          m
            ? [...m.added, ...m.still, ...m.may].includes(r.title)
            : by(L, r).some(q => q.status === r.status && q.weight === r.weight),
          what + 'unsaid: ' + r.title,
        );
      }
    if (!x.gaps[1])
      for (const r of L.filter(
        r =>
          !r.board &&
          !r.general &&
          !r.lasts &&
          r.title &&
          !R.some(q => q.title === r.title) &&
          !titled(L, r).some(q => q.lasts),
      ))
        if (!by(R, r).length && !(/companion DUI|DUI conviction may add/.test(r.title) || r.topic === 'petition'))
          assert.ok(
            x.moved.some(m => m.id === r.area && m.gone.includes(r.title)),
            what + 'ended and unsaid: ' + r.title,
          );
  }
  assert.ok(named > 20, 'charges named: ' + named);
});
/* ---- two counts in one case ---- */
const together = (...ids) => {
    const c = M.caseView(sheet(ids));
    return ids.map((_, i) => c.consequences.filter(m => m.each.some(e => e.id === i + 1)).map(m => m.rule.id));
  },
  only = (l, re) => l.map(x => x.filter(id => re.test(id)));
test('a serious conviction changes what can be sealed on the other counts', () => {
  const seal = (...ids) => only(together(...ids), /^rc-/),
    pair = (a, b, x, y) => {
      const l = [[].concat(x), [].concat(y)];
      assert.deepEqual(seal(a, b), l, a + ' with ' + b);
      assert.deepEqual(seal(b, a), l.reverse(), b + ' with ' + a);
    },
    F1 = 98,
    F2 = 102,
    F3 = 430,
    M1 = 543,
    M2 = 85,
    M3 = 986, // loitering at night, § 5506: always a third-degree misdemeanor
    drugM = 1503,
    drugF = 1527,
    drugFive = 1361,
    minors = 1378,
    exposure = 298;
  /* Murder, a first-degree felony or 20 years: never, except what a Drug Act record may keep. Whether its 10-year automatic path stays open beside one is not settled, §§ 9122.2(a)(1.1), 9122.3(a), (b). */
  for (const top of [F1, 20, 22]) {
    for (const low of [F3, M1, M2]) pair(top, low, 'rc-felony-never', 'rc-other-never');
    pair(top, M3, 'rc-felony-never', 'rc-other-never-automatic');
    pair(top, drugFive, 'rc-felony-never', ['rc-other-drug-petition', 'rc-drug-ten-unsettled']);
    pair(top, drugM, 'rc-felony-never', 'rc-other-drug-petition-both');
    for (const low of [1504, 1297])
      pair(top, low, 'rc-felony-never', ['rc-other-drug-petition', 'rc-drug-ten-unsettled']);
    pair(top, exposure, 'rc-felony-never', 'rc-other-never');
    pair(top, drugF, 'rc-felony-never', 'rc-drug-ten-unsettled');
  }
  /* Disorderly conduct is a summary offense unless § 5503(b) raises it, so with those facts open the line names both records. Beside such a conviction the summary record is not sealed automatically either, § 9122.3(b). */
  pair(F1, 982, 'rc-felony-never', ['rc-other-never-automatic', 'rc-other-summary']);
  /* A felony on the listed groups, or a special offense: 15 years. */
  for (const low of [F3, M1, M2]) {
    pair(F2, low, 'rc-felony-never', 'rc-other-fifteen');
    pair(exposure, low, 'rc-fifteen', 'rc-other-fifteen');
  }
  pair(F2, M3, 'rc-felony-never', 'rc-other-fifteen-automatic');
  pair(exposure, M3, 'rc-fifteen', 'rc-other-fifteen-automatic');
  pair(exposure, drugM, 'rc-fifteen', 'rc-other-drug-automatic');
  pair(F2, exposure, 'rc-felony-never', 'rc-fifteen');
  /* Unlawful contact with a minor is a felony of the third degree at least, though the listing prints no grade on some of its lines. */
  for (const contact of [1223, 1224, 2706]) {
    for (const low of [F3, M1, M2]) pair(contact, low, 'rc-felony-never', 'rc-other-fifteen');
    pair(contact, M3, 'rc-felony-never', 'rc-other-fifteen-automatic');
    pair(contact, drugM, 'rc-felony-never', 'rc-other-drug-automatic');
  }
  /* Two records with the same delay share one entry on the Case page. */
  assert.equal(
    M.caseView(sheet([F2, F3, M3])).consequences.filter(m => /delays a petition/.test(m.rule.title)).length,
    1,
  );
  /* Any other felony, 5 years, or a listed misdemeanor in the same case: by petition only. */
  pair(F3, M3, 'rc-felony-petition', 'rc-other-petition');
  pair(M1, M3, 'rc-misd-petition', 'rc-other-petition');
  pair(M2, M3, 'rc-petition-only', 'rc-other-petition');
  pair(F3, M1, 'rc-felony-petition', 'rc-misd-petition');
  pair(F3, M2, 'rc-felony-petition', 'rc-petition-only');
  /* The last sentence of § 9122.3(b), “shall not apply to a qualifying offense,” may protect the drug record itself or only the records beside it. */
  pair(M1, drugM, 'rc-misd-petition', 'rc-other-drug-same-case');
  pair(M2, drugM, 'rc-petition-only', 'rc-other-drug-same-case');
  /* Beside a drug conviction. */
  pair(drugF, M3, 'rc-drug-felony', 'rc-other-beside-drug');
  pair(drugF, drugM, 'rc-drug-felony', 'rc-other-drug-sentence');
  pair(1373, drugM, ['rc-drug-felony', 'rc-drug-ungraded-petition'], 'rc-automatic');
  pair(drugF, F3, 'rc-drug-ten-unsettled', 'rc-felony-petition');
  pair(drugFive, M3, ['rc-drug-felony', 'rc-drug-ungraded-petition'], 'rc-other-beside-drug');
  pair(1373, M3, ['rc-drug-felony', 'rc-drug-ungraded-petition'], 'rc-automatic');
  pair(F2, drugFive, 'rc-felony-never', ['rc-other-fifteen', 'rc-drug-ten-unsettled']);
  pair(minors, F3, 'rc-drug-ten-unsettled', 'rc-other-never');
  for (const twenty of [minors, 1529, 1595]) {
    pair(twenty, M3, 'rc-drug-felony', 'rc-other-drug-twenty');
    pair(twenty, 934, 'rc-drug-felony', 'rc-other-drug-twenty');
    for (const low of [drugM, 2657]) pair(twenty, low, 'rc-drug-felony', 'rc-other-drug-twenty-drug');
    for (const low of [1504, 1297]) pair(twenty, low, 'rc-drug-felony', ['rc-other-drug-petition', 'rc-drug-felony']);
  }
  /* A grade that follows another crime, and the general sections, whose target may be a drug offense. */
  for (const low of [140, 161, 243, 390]) pair(F1, low, 'rc-felony-never', 'rc-other-never-automatic');
  pair(F1, 2, 'rc-felony-never', 'rc-unknown');
  pair(minors, 140, 'rc-drug-ten-unsettled', 'rc-unknown');
  assert.deepEqual(seal(M3, M3), [['rc-automatic'], ['rc-automatic']]);
  /* The strongest of three wins, whichever comes first. */
  for (const l of [
    [M3, F1, F3],
    [M3, F3, F1],
  ])
    assert.deepEqual(seal(...l)[0], ['rc-other-never-automatic']);
  assert.deepEqual(seal(M3, F3, F2)[0], ['rc-other-fifteen-automatic']);
  assert.deepEqual(seal(M3, drugF, F3)[0], ['rc-other-petition']);
  /* Where one count bars the petition and another ends automatic sealing, nothing is left, in every order. */
  const orders = ([a, b, c]) => [
    [a, b, c],
    [a, c, b],
    [b, a, c],
    [b, c, a],
    [c, a, b],
    [c, b, a],
  ];
  for (const l of [
    [1529, M1, M3],
    [1529, F3, M3],
    [1529, F2, M3],
    [1529, exposure, M3],
    [1595, 1262, 934],
  ])
    for (const o of orders(l)) assert.deepEqual(seal(...o)[o.indexOf(l[2])], ['rc-other-never-both'], o.join());
  for (const o of orders([1529, M1, drugM]))
    assert.deepEqual(seal(...o)[o.indexOf(drugM)], ['rc-other-drug-twenty-drug'], o.join());
  for (const o of orders([1595, exposure, drugM]))
    assert.deepEqual(seal(...o)[o.indexOf(drugM)], ['rc-other-drug-petition-both'], o.join());
});
test('with two charges, the gravest rule speaks for the area whichever charge came first', () => {
  const says = (ids, area) =>
      M.byArea(
        M.caseView({ charges: ids.map(i => mk(i)), offer: null, prs: '0', side: 'charged', profile: {} }).consequences,
      ).find(a => a.id === area),
    both = (a, b, area, re) => {
      for (const l of [
        [a, b],
        [b, a],
      ])
        assert.match(says(l, area).headline, re, JSON.stringify(l));
    };
  both(265, 298, 'registration', /life \(Tier III\)/);
  both(265, 287, 'registration', /life \(Tier III\)/);
  both(1773, 2034, 'driving', /^3-year license suspension/);
  both(1927, 2034, 'driving', /^18-month license suspension/);
  /* So the files list the rules of one kind from the longest to the shortest. */
  const months = r => {
      const m = r.title.match(/(\d+)-(month|year)/);
      return +m[1] * (m[2] === 'year' ? 12 : 1);
    },
    falls = l => l.every((x, i) => !i || l[i - 1] >= x),
    sure = s => rules.filter(r => r.subject === s && r.status === 'yes');
  assert.ok(sure('license').length > 8);
  assert.ok(
    falls(sure('license').map(months)),
    'license: ' +
      sure('license')
        .map(r => r.id + ' ' + months(r))
        .join(', '),
  );
  const years = r => (/for life/.test(r.title) ? 99 : +r.title.match(/for (\d+) years/)[1]);
  for (const st of ['yes'])
    assert.ok(falls(rules.filter(r => r.subject === 'registration' && r.status === st).map(years)));
  assert.deepEqual(
    rules.filter(r => r.subject === 'military' && r.status === 'yes').map(r => r.id),
    ['civ-military-sexual', 'civ-military-felony'],
  );
});
test('the driving line always answers the license question', () => {
  for (const [id, re] of [
    [
      1927,
      /^CRN alcohol and drug evaluation before sentencing\. No conviction suspension for a true first general-impairment DUI$/,
    ],
    [2722, /\. 12-month license suspension, unless/],
    [1784, /\. 1-year suspension for a second interlock violation$/],
    [2034, /^18-month license suspension$/],
  ]) {
    const d = M.byArea(M.charge(mk(id), '0').consequences).find(a => a.id === 'driving');
    assert.match(d.headline, re);
    assert.equal(d.status, 'yes');
  }
  /* Each rule behind the line stands in it by its title. Two lengths of one suspension, 12 months or 18, are one phrase there since the line no longer gives the longer one as settled, so the title of the shorter one is read in it. */
  const both = '12 or 18-month license suspension',
    says = (h, m) => h.includes(m.rule.title) || (m.rule.title === '12-month license suspension' && h.includes(both));
  for (const e of list) {
    const v = M.charge(mk(e.id), '0'),
      d = M.byArea(v.consequences).find(a => a.id === 'driving');
    if (d.list.some(m => m.rule.subject === 'license'))
      assert.ok(
        d.named.some(m => m.rule.subject === 'license') && d.named.every(m => says(d.headline, m)),
        e.id + ' ' + d.headline,
      );
  }
});
test('only a counted conviction from the listing changes another count, and the rule names it', () => {
  const at = l =>
      M.caseView({
        ...sheet([]),
        charges: l.map((c, i) => ({ ...(typeof c === 'number' ? mk(c) : c), uid: 'u' + i })),
      }).consequences.filter(m => /^rc-/.test(m.rule.id)),
    ids = l => at(l).map(m => m.rule.id);
  assert.deepEqual(ids([{ ...mk(98), outcome: 'withdrawn' }, 986]), ['rc-automatic']);
  assert.deepEqual(ids([omni(8), 986]), ['rc-automatic']);
  assert.equal(
    M.whose(at([98, 982]).find(m => m.rule.id === 'rc-other-never-automatic')),
    'Charge 2, because of charge 1',
  );
  assert.equal(
    M.whose(at([982, 98, 414, 982]).find(m => m.rule.id === 'rc-other-never-automatic')),
    'Charges 1 and 4, because of charges 2 and 3',
  );
  assert.equal(
    M.whose(at([1595, 1262, 934]).find(m => m.rule.id === 'rc-other-never-both')),
    'Charge 3, because of charges 1 and 2',
  );
  assert.equal(
    M.whose(at([1595, 1503, 298]).find(m => m.rule.id === 'rc-other-drug-petition-both')),
    'Charge 2, because of charges 1 and 3',
  );
  assert.equal(M.whose(at([98, 414]).find(m => m.rule.id === 'rc-felony-never')), 'Charges 1 and 2');
  /* A single charge's own page never speaks of another count. */
  for (const e of list) assert.ok(!M.charge(mk(e.id), null).consequences.some(m => m.rule.beside), String(e.id));
});
test('a bar on a program that comes with one count is not beside an offer of the program on another', () => {
  const has = (l, id) => l.includes(id),
    [a, b] = together(98, 430);
  for (const id of ['rrri-available', 'tp-available']) {
    assert.ok(!has([...a, ...b], id), id);
    assert.ok(has(together(430)[0], id), id);
  }
  const [c, d] = together(85, 430);
  assert.ok(!has([...c, ...d], 'rrri-available'));
  assert.ok(has(d, 'tp-available'));
  assert.ok(has(together(1944)[0], 'rp-dui'));
  assert.ok(!has(together(1944, 244)[0], 'rp-dui'));
  assert.ok(has(together(1944, 430)[0], 'rp-dui'));
  /* The companion rules leave once the DUI itself is in the case. */
  assert.ok(has(together(1773, 1927)[0], 'interlock-companion'));
  assert.ok(!has(together(1773, 1963).flat(), 'interlock-companion'));
  for (const id of ['interlock-companion', 'dui-assessment-companion']) {
    assert.ok(has(together(2674)[0], id));
    assert.ok(has(together(2674, 430)[0], id));
    assert.ok(!has(together(2674, 2034).flat(), id));
  }
  for (const id of [1775, 2674]) {
    assert.ok(has(together(id)[0], 'lic-dui-companion'));
    assert.ok(has(together(id, 1927)[0], 'lic-dui-companion'));
    assert.ok(!has(together(id, 2034).flat(), 'lic-dui-companion'));
  }
  assert.ok(has(together(2680, 1944)[0], 'lic-habitual-driving'));
  assert.ok(!has(together(2680, 1759).flat(), 'lic-habitual-driving'));
  assert.ok(has(together(37)[0], 'boating-companion'));
  assert.ok(!has(together(37, 1794).flat(), 'boating-companion'));
  /* Early probation review beside an excluded count is an open question, and the dates stay in view. */
  const pr = (...ids) => only(together(...ids), /^pr-(misd|felony|other|excluded)/);
  assert.deepEqual(pr(98, 982), [['pr-excluded'], ['pr-other-excluded']]);
  assert.deepEqual(pr(430, 98), [['pr-other-excluded'], ['pr-excluded']]);
  assert.deepEqual(pr(430, 982), [['pr-felony'], ['pr-misd']]);
});
test('no charge line carries both a rule and the one that takes its place or shuts it out', () => {
  for (const e of list)
    for (const f of [{}, { inchoate: true }]) {
      const l = M.charge(mk(e.id, f), null).consequences,
        ids = new Set(l.map(m => m.rule.id)),
        sure = new Set(l.filter(m => m.status === 'yes').map(m => m.rule.id));
      for (const r of rules.filter(r => r.yieldsTo && ids.has(r.id)))
        assert.ok(!r.yieldsTo.some(id => sure.has(id)), e.id + ' ' + r.id);
    }
  /* A record has one answer on sealing, so no two of the rules that can be replaced stand on one line, but for the thirteen attempts whose maximum is not settled. Where a fact decides between a summary offense and a misdemeanor (§ 5503(b)), each grade has its own answer, and the one for the other grade carries its branch and the fact it needs. */
  const base = [...new Set(rules.filter(r => /^rc-other/.test(r.id)).flatMap(r => r.insteadOf))];
  for (const e of list)
    assert.ok(
      M.charge(mk(e.id), null).consequences.filter(m => base.includes(m.rule.id) && !(m.branch && m.only)).length < 2,
      String(e.id),
    );
});
test('a jury rule that turns on the maximum prints only where the maximum is unknown', () => {
  const at = f =>
    list
      .filter(e => M.charge(mk(e.id, f), null).consequences.some(m => m.rule.id === 'civ-jury-pa-depends'))
      .map(e => e.id);
  assert.deepEqual(at({}), [0, 1, 2, 140, 243, 390]);
  assert.ok(
    at({ inchoate: true }).every(id => list.find(e => e.id === id)) &&
      !at({ inchoate: true }).some(id =>
        M.charge(mk(id, { inchoate: true }), null).consequences.some(m => m.rule.id === 'civ-jury-pa'),
      ),
  );
});

test('an attempt that may carry 20 years or life is added as 20 years, and the total says it could be life', () => {
  const v = sheet([85]);
  v.charges = [
    { ...mk(255, { inchoate: true }), uid: 'a' },
    { ...mk(85), uid: 'b' },
  ];
  const c = M.caseView(v),
    max = c.totals.rows.find(r => r.key === 'maximum');
  assert.equal(max.together, '20 years');
  assert.equal(max.apart, '22 years');
  assert.ok(
    max.gaps.some(g =>
      /^Charge 1 counts as 20 years\. It is life if the longer term for the completed crime applies\.$/.test(g),
    ),
    max.gaps.join(' | '),
  );
  const one = c.live[0];
  assert.equal(one.info.short.maximum, '20 years or life');
  assert.equal(one.bar, null);
  assert.ok(M.notesFor(one).some(n => n.text === one.info.limit.why));
});
test('two DUI counts name the authority for their own two subsections, on both sides where the point is open', () => {
  const twin = (a, b) => {
      const c = M.caseView(sheet([a, b]));
      return c.views.map(v => v.twin).find(Boolean);
    },
    at = (sub, re = /1st off/) => byCite('75 Pa.C.S. § 3802' + sub, re);
  const general = at('(a)(1)'),
    say = (a, b, re, open) => {
      for (const t of [twin(a, b), twin(b, a)]) {
        assert.match(t.cite + ' ' + t.more, re);
        assert.equal(t.open, open);
        /* An open pair says that it is open. A settled one gives the rule. Both print both totals, and neither guesses at the drive. Changed December 27, 2026, finding D14: until somebody enters one drive, each count keeps its sentence. */
        assert.match(
          t.text,
          open
            ? /^Whether charges \d and \d came from one drive was not entered, so the totals count a sentence on each and also show one sentence for both\. Even then, whether two such counts merge is not settled\.$/
            : /^Whether charges \d and \d came from one drive was not entered, so the totals count a sentence on each and also show one sentence for both\. One drive normally brings one sentence for driving under the influence\.$/,
        );
        assert.equal(!!t.brief, open);
        if (open) assert.match(t.cite + ' ' + t.more, /42 Pa\.C\.S\. § 9765/, 'the elements test is named');
        assert.match(t.url, /^https:\/\/(www\.courtlistener\.com\/opinion\/\d+\/|www\.legis\.state\.pa\.us\/)/);
      }
    };
  say(general, general, /^Commonwealth v\. Hill, 238 A\.3d 399 \(Pa\. 2020\) $/, false);
  say(general, at('(a)(2)'), /^Commonwealth v\. Burton, .*non-precedential.*did not apply the elements test/, true);
  say(general, at('(b)'), /^see Commonwealth v\. McCoy.*as an elements case \(Commonwealth v\. Farrow.*Schmohl/, true);
  say(at('(a)(2)'), at('(b)'), /alcohol ranges that do not overlap.*each has an element the other lacks/, true);
  say(at('(b)'), at('(c)'), /alcohol ranges that do not overlap/, true);
  say(general, at('(c)'), /^Commonwealth v\. McCoy, 895 A\.2d 18, .*Cianci.*Farrow.*Williams.*Davis/, true);
  say(
    at('(d)(1)(i)'),
    at('(d)(1)(iii)'),
    /^Commonwealth v\. Given, .*Westlake.*Beauchamps.*two different drugs/,
    false,
  );
  say(general, at('(d)(2)'), /Pascoe/, true);
  say(at('(d)(2)'), at('(d)(3)'), /Pascoe/, true);
  say(at('(d)(1)(ii)'), at('(d)(2)'), /No published decision was found/, true);
  say(general, at('(d)(1)(i)'), /No decision was found on these two subsections.*Edwards.*McCurdy/, true);
  say(at('(c)'), at('(d)(1)(i)'), /No decision was found on these two subsections.*Edwards.*McCurdy.*Pesikan/, true);
  say(general, at('(f)(2)'), /should merge/, false);
  say(at('(c)'), at('(c)'), /^see Commonwealth v\. Hill, .* \(two counts under.*single criminal act.*Given/, false);
  say(general, at('(h)(1)', /./), /requires a violation of another subsection.*both could be sentenced/, true);
  /* The count and the other reasons stay as they are. */
  const drive = (...ids) => {
    const s = sheet(ids);
    s.charges.forEach(c => (c.facts.event = 'A'));
    return M.caseView(s).views.filter(v => v.counted).length;
  };
  assert.equal(M.caseView(sheet([general, general])).views.filter(v => v.counted).length, 2);
  assert.equal(drive(general, general), 1);
  assert.equal(drive(general, at('(d)(2)')), 2);
  const crash = M.caseView(sheet([general, byCite('75 Pa.C.S. § 3735(a)')]))
    .views.map(v => v.twin)
    .find(Boolean);
  if (crash) {
    assert.match(crash.cite, /Tanner/);
    assert.equal(crash.open, false);
  }
});
test('a plain DUI line beside a count for a crash is flagged for the lawyer', () => {
  const at = (ids, o = {}) =>
      M.caseView({
        ...sheet([]),
        charges: ids.map((id, i) => ({
          ...mk(id, o[i] === 'attempt' ? { inchoate: true } : {}),
          uid: 'u' + i,
          ...(o[i] === 'off' && { outcome: 'withdrawn' }),
        })),
      }).notes.filter(n => /for a crash/.test(n.text)),
    text = (...a) => {
      const l = at(...a);
      assert.equal(l.length, 1, JSON.stringify(a));
      assert.equal(l[0].lawyer, true);
      assert.match(l[0].cite, /3804\(b\)/);
      return l[0].text;
    };
  for (const id of [1773, 1777, 1768, 1763, 2677]) {
    assert.match(
      text([id, 1927]),
      /^Charge 1 is for a crash\. If that crash was part of the DUI in charge 2, § 3804\(b\) sets a higher penalty than the line chosen, and the first-offense exemptions/,
    );
    assert.match(text([1927, id]), /^Charge 2 is for a crash\. .* the DUI in charge 1,/);
  }
  assert.doesNotMatch(text([36, 1930]), /first-offense/);
  assert.doesNotMatch(text([1773, 2722]), /first-offense/);
  assert.match(text([1773, 1777, 1927]), /^Charges 1 and 2 are for a crash/);
  /* Not beside the line that already names the accident, § 3802(a)(2), a refusal or fleeing, and not for an attempt or a charge left out. */
  for (const [ids, o] of [
    [[1773, 1963]],
    [[1773, 1980]],
    [[1773, 1997]],
    [[1773, 1944]],
    [[2674, 1927]],
    [[1927, 1927]],
    [[1773, 1927], { 0: 'attempt' }],
    [[1773, 1927], { 0: 'off' }],
    [[1773, 1927], { 1: 'off' }],
  ])
    assert.equal(at(ids, o).length, 0, JSON.stringify([ids, o]));
});
test('a DUI line that names no minor is flagged for the lawyer beside a count for endangering a child', () => {
  const words = e => (e.parent ? e.parent.desc + ': ' : '') + e.desc,
    dui = list.filter(e => /^75 Pa\.C\.S\. § 3802\(/.test(e.cite)),
    sister = new Set(
      dui
        .filter(e => /minor occupant/.test(words(e)))
        .map(
          e =>
            e.cite +
            words(e)
              .replace(/;?\s*\d+(st|nd|rd|th)(\/subsq)? violation involving minor occupant.*/, '')
              .trim(),
        ),
    );
  const at = (...ids) => M.caseView(sheet(ids)).notes.filter(n => /for endangering a child/.test(n.text));
  let flagged = 0;
  /* Exactly the lines that have a version for a minor in the car. */
  for (const e of dui) {
    const l = at(2484, e.id),
      has = !/minor occupant/.test(words(e)) && sister.has(e.cite + words(e).trim());
    assert.equal(l.length, +has, e.id + ' ' + words(e));
    if (has) {
      flagged++;
      assert.equal(l[0].lawyer, true);
      assert.match(
        l[0].text,
        /^Charge 1 is for endangering a child\. If someone under 18 was in the car during the DUI in charge 2,/,
      );
      assert.equal(/first-offense exemption/.test(l[0].text), /general impairment.*\(1st off\)/.test(words(e)));
    }
  }
  assert.equal(flagged, sister.size);
  assert.equal(at(2485, 1927).length, 0);
  assert.equal(at(1927, 1930).length, 0);
  assert.match(at(1927, 771, 2484)[0].text, /^Charges 2 and 3 are for .* the DUI in charge 1,/);
});
test('the offer comparison names the client’s own work first', () => {
  const c = sheet([byCite('2702(a)(1)', /cause/)], { profile: { licensed: true, boards: ['job:rideshare'] } });
  c.offer = [{ ...mk(byCite('2701(a)(1)')), uid: 'o' }];
  const work = () => M.compareView(c).moved.find(m => m.label === 'Work and public office');
  assert.match(work().gone[0], /ride-share/);
  assert.ok(work().gone.length > 4);
  c.profile.licensed = false;
  assert.doesNotMatch(work().gone[0], /ride-share/);
});
test('a first DUI under 0.10% keeps the first-offense exemption with a crash or a refusal, and one for general impairment does not', () => {
  /* § 3804(b) and (c) name § 3802(a)(1) with an accident or a refusal. They do not name (a)(2). */
  const ids = id => M.charge(mk(id), null).consequences.map(m => m.rule.id),
    both = (l, end) => ['lic-dui-first-', 'interlock-first-'].filter(s => l.includes(s + end)).length;
  let n = { bac: 0, general: 0, other: 0 };
  for (const e of list) {
    const l = ids(e.id),
      first = /\(1st off\)$/.test(e.desc) && !/prior conviction/.test(e.desc),
      bac = first && /3802\(a\)\(2\)$/.test(e.cite),
      general = first && /3802\(a\)\(1\)$/.test(e.cite) && !/refused|accident|damage/.test(e.desc);
    assert.equal(both(l, 'bac'), bac ? 2 : 0, String(e.id));
    assert.equal(both(l, 'general'), general ? 2 : 0, String(e.id));
    if (bac || general) assert.ok(!l.includes('lic-dui-12-first') && !l.includes('interlock-required'), String(e.id));
    n[bac ? 'bac' : general ? 'general' : 'other']++;
    if (first && /3802\(a\)\(1\)$/.test(e.cite) && !general)
      assert.ok(l.includes('lic-dui-12-first') && l.includes('interlock-required'), String(e.id));
  }
  assert.ok(n.bac && n.general, JSON.stringify(n));
  const move = (a, b) => beside(a, b).moved.find(m => m.id === 'driving');
  assert.equal(move([1927, 1997], [1927]), undefined);
  for (const [a, b, end] of [
    [[1927], 1997, 'under 0.10%'],
    [[1997], 1927, 'general-impairment DUIs?'],
    [[1927, 1997], 1997, 'under 0.10%'],
  ]) {
    const m = move(a, [b]);
    assert.deepEqual([m.gone, m.added, m.still], [[], [], []]);
    assert.equal(m.may.length, 2);
    m.may.forEach(t => assert.match(t, new RegExp(end + '$')));
  }
});
/* Revocation on a certified conviction, 24 P.S. § 2070.9b(a)(2), and discipline for the conduct itself, § 2070.9c(a), are separate paths. The conduct path has no grade limit, so it reaches every charge. */
test('a charge gives an educator one answer on the conviction and one on the conduct, and patient abuse is one answer for the whole case', () => {
  for (const e of list)
    for (const f of [{}, { inchoate: true }]) {
      const l = M.charge(mk(e.id, f), null).consequences;
      const n = (...ids) => l.filter(m => ids.includes(m.rule.id)).length;
      assert.ok(n('educator-revocation', 'educator-moral-turpitude') < 2, String(e.id));
      assert.equal(n('educator-other-discipline'), 1, String(e.id));
      /* Harassment under § 2709(a)(1) to (3) is a summary offense unless the person had violated an order before. The misdemeanor has the one answer and the summary offense the other, each with its condition (M01). */
      const care = l.filter(m => ['health-any-offense', 'health-patient-abuse'].includes(m.rule.id)),
        either = /^18 Pa\.C\.S\. § 2709\(a\)\([123]\)$/.test(e.cite) && !f.inchoate;
      assert.equal(care.length, either ? 2 : 1, String(e.id));
      if (either)
        assert.deepEqual(
          care.map(m => /is a third-degree misdemeanor|has not previously violated/.exec(M.needsOf(m))?.[0]).sort(),
          ['has not previously violated', 'is a third-degree misdemeanor'],
          String(e.id),
        );
    }
  const of = (...ids) => only(together(...ids), /^health-(any-offense|patient-abuse)$/);
  assert.deepEqual(of(985), [['health-any-offense']]);
  assert.deepEqual(of(985, 1503), [['health-any-offense'], ['health-any-offense']]);
  assert.deepEqual(of(85, 985), [['health-patient-abuse'], []]);
});
test('crimes that a list reaches by its words are on it', () => {
  const at = re => list.filter(e => re.test(e.cite)),
    has = (l, id, yes = true) => {
      assert.ok(l.length, id);
      l.forEach(e =>
        assert.equal(
          M.charge(mk(e.id), null).consequences.some(m => m.rule.id === id),
          yes,
          e.id + ' ' + id,
        ),
      );
    };
  has(at(/^18 .*§ 2712/), 'police-private-detective');
  for (const re of [
    /^18 .*§ 2712/,
    /^18 .*§ 3929\.2/,
    /^18 .*§ 5125/,
    /^30 .*§ 5502\.4/,
    /^75 .*§ 3732\(/,
    /^75 .*§ 3732\.1/,
    /^75 .*§ 3733/,
  ])
    has(at(re), 'educator-moral-turpitude');
  has(at(/780-113\(a\)\(3[2-5]\)/), 'cannabis-caregiver-depends');
  for (const id of ['notary-dishonesty', 'insurance-license-pa-fraud']) has(at(/^18 .*§ 3929\.2/), id);
  has(at(/^18 .*§ 4107\(/), 'eldercare-federal-nursing-facility');
  const got = at(/780-113\(a\)\(12\)/),
    felony = e => /^F/.test(M.charge(mk(e.id), null).row.grade);
  has(got.filter(felony), 'health-fraud-felony');
  has(
    got.filter(e => !felony(e)),
    'health-fraud-felony',
    false,
  );
  has(
    got.filter(e => !felony(e)),
    'health-fraud-misdemeanor',
  );
});
test('the offers read by hand keep their answers in the lawyer’s table', () => {
  const at = (a, b, area) => titles(beside([].concat(a), [].concat(b)).moved.find(m => m.id === area)),
    has = (l, ...t) => t.forEach(t => assert.ok(l.includes(t), t + ' not in ' + l.join(' | ')));
  let m = at(244, 286, 'registration');
  has(m.gone, 'Sex offender registration for life (Tier III)');
  has(m.still, 'Sex offender registration for 15 years (Tier I)');
  m = at(244, 286, 'record');
  assert.deepEqual(
    [m.gone, m.added],
    [['Felony record cannot be sealed by waiting'], ['Record can be sealed after 7 years, but only by petition']],
  );
  m = at(244, 286, 'firearms');
  has(m.gone, 'Pennsylvania firearm ban (listed offense)', 'Federal firearm and ammunition ban');
  /* The title used to say “if the victim was family.” 18 Pa.C.S. § 6105(c)(9) reaches only the ties of 18 U.S.C. § 921(a)(33)(A)(ii), and a parent, a brother or a sister of the person charged is not among them. */
  has(
    m.may,
    'Possible Pennsylvania firearm ban, depending on who the victim was',
    'Possible federal domestic violence firearm ban',
  );
  m = at(85, 102, 'firearms');
  assert.deepEqual([m.gone, m.may, m.still], [[], [], []]);
  has(m.added, 'Pennsylvania firearm ban (listed offense)', 'Federal firearm and ammunition ban');
  m = at(394, [430, 85], 'firearms');
  has(m.gone, 'Pennsylvania firearm ban (listed offense)');
  has(m.may, 'Pennsylvania firearm ban on a second felony theft conviction');
  m = at([394, 85], 394, 'civic');
  has(m.gone, 'Custody court must weigh this conviction');
  assert.deepEqual(m.added, []);
  m = at(99, 85, 'work');
  has(
    m.gone,
    'Barred from school employment, no time limit',
    'Child-care lifetime bar: held invalid for aggravated assault',
  );
  has(m.may, 'Certificate revoked if this is a crime of moral turpitude');
  /* A lighter crash charge beside the same DUI changes nothing about driving. Without the DUI, what the companion rules said is over. */
  assert.equal(at([1773, 1927], [1767, 1927], 'driving'), undefined);
  assert.equal(at([2674, 1927], [2673, 1927], 'driving'), undefined);
  has(
    at([1773, 1927], 1767, 'driving').gone,
    '1 year of ignition interlock through the companion DUI',
    'The DUI conviction may add its own suspension',
  );
});
test('a rule that ends is named, and the closing line says where only the rules differ', () => {
  const at = (a, b, profile = {}) => {
      const x = beside(a, b, { profile });
      return { x, of: (label, k) => (x.moved.find(m => m.label === label) || { [k]: [] })[k] };
    },
    job = j => ({ licensed: true, boards: ['job:' + j] }),
    has = (l, re) =>
      assert.ok(
        l.some(s => re.test(s)),
        l.join(' | '),
      );
  let v = at([3], [934]);
  has(v.of('Programs and supervision', 'gone'), /^Weapon involved: may disqualify from an RRRI minimum/);
  v = at([358], [356], job('transport'));
  has(v.of('Work and public office', 'gone'), /^Possible permanent bar to a TWIC card/);
  has(v.of('Work and public office', 'may'), /^Possible seven-year bar to a TWIC card/);
  v = at([1780], [1782], { cdl: true });
  has(v.of('Driving', 'gone'), /^1-year loss of commercial privileges if a vehicle was used/);
  has(v.of('Driving', 'may'), /for driving while suspended/);
  assert.match(
    at([1288], [1290], job('rideshare')).x.close,
    /Same subjects, but not all the same rules: work and public office\./,
  );
  assert.match(at([1775, 1927], [1775]).x.close, /Same subjects, but not all the same rules: /);
  assert.doesNotMatch(at([934], [934]).x.close, /not all the same rules/);
  assert.match(at([934], [934]).x.close, /No listed consequence changes\./);
  /* Two convictions for one: the driving rules are the same, so the area reads unchanged. */
  assert.doesNotMatch(at([1772, 1772], [1772]).x.close, /not all the same rules: [^.]*driving/);
});
test('a dollar amount puts the line graded by that value first', async () => {
  const { find } = await server.ssrLoadModule('/src/app/find.js');
  for (const [q, cite, desc] of [
    ['theft $8,000', '3921(a)', />\$2,000-\$25,000/],
    ['theft $500', '3921(a)', /\$200-\$2,000/],
    ['retail theft $200', '3929(a)(1)', />=\$150/],
    ['receiving stolen property $3,000', '3925(a)', />\$2,000-\$25,000/],
    ['bad checks $300', '4105(a)(1)', /\$200-<\$500/],
  ]) {
    const [{ e }] = find(q, {}).results;
    assert.ok(e.cite.includes(cite) && desc.test(e.desc), q + ' gave ' + e.cite + ' ' + e.desc);
  }
  const all = find('theft by unlawful taking $8,000', {}).results;
  assert.equal(new Set(all.map(r => r.e.id)).size, all.length);
});
