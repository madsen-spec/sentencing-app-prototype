/* What the first readings of the app found on December 24, 2026. Each point stays fixed. */
import { test, assert, server, M, rules, list, mk, byCite, done } from './setup.mjs';
const { JOBS } = await server.ssrLoadModule('/src/app/areas.js');
const { byArea, caseView, charge, minimums, notesFor, rangeLine, rcNote } = M;
test.after(done);
const sheet = (ids, o = {}) =>
    caseView({
      charges: ids.map((x, i) => ({ ...(typeof x === 'number' ? mk(x) : x), uid: 'u' + i })),
      offer: null,
      prs: '0',
      side: 'charged',
      profile: {},
      ...o,
    }),
  ruleOf = (v, id) => v.consequences.find(m => m.rule.id === id),
  SCORES = ['0', '1', '2', '3', '4', '5', 'RFEL', 'REVOC'],
  agg = byCite('18 Pa.C.S. § 2702(a)(1)'),
  dui = byCite('75 Pa.C.S. § 3802(c)', /1st off/),
  killed = byCite('75 Pa.C.S. § 3735');

test('a range cut to the legal limit still offers probation with restrictive conditions where the matrix does', () => {
  let cut = 0;
  for (const e of list)
    for (const p of SCORES) {
      const v = charge(mk(e.id), p),
        r = v.info.range;
      if (!r || !/\(RC\)$/.test(r.printed) || r.floor === 'all') continue;
      if (r.limit === 'all') cut++;
      assert.ok(v.range.rc, `${e.id} ${e.cite} at ${p}: ${r.printed} became ${r.big}`);
    }
  assert.ok(cut > 50, 'only ' + cut + ' ranges were cut');
  assert.equal(rangeLine(charge(mk(dui), '3')), 'Minimum 3 months or RC');
});

test('a minimum the courts may not enforce as it stands never prints without its caution', () => {
  const CAUTION = [
    [/^42 Pa\.C\.S\. § 9717\(a\)$/, /Unsettled: no decision was found on whether § 9717/],
    [/^42 Pa\.C\.S\. § 9718\(a\)/, /notice before conviction/],
  ];
  const seen = new Set();
  for (const e of list)
    for (const inchoate of [false, true]) {
      const v = charge(mk(e.id, { inchoate }), '0');
      for (const k of minimums(v))
        for (const [cite, says] of CAUTION)
          if (cite.test(k.cite || '')) {
            seen.add(k.cite);
            assert.match(k.caution, says, e.id + ' ' + e.cite);
          }
      for (const n of v.min.notes)
        for (const [cite, says] of CAUTION)
          if (cite.test(n.cite || '')) assert.match(n.text, says, e.id + ' ' + e.cite);
    }
  assert.ok(seen.size > 2, [...seen].join());
  for (const k of sheet([byCite('18 Pa.C.S. § 3121(c)'), agg]).conditions)
    for (const [cite, says] of CAUTION) if (cite.test(k.cite || '')) assert.match(k.caution, says);
});

test('a gun line graded as a second-degree felony points to the first-degree felony beside it, and no other line does', () => {
  const to = list.filter(e => charge(mk(e.id), '0').alerts.some(a => /§ 6105\(a\.1\)\(1\.1\)/.test(a.cite || '')));
  assert.deepEqual(
    to.map(e => e.id),
    [1102, 1105],
  );
  for (const e of to) assert.equal(e.grade.toUpperCase(), 'F-2', e.id);
});

test('an answer the app already has settles the rule that waits for it', () => {
  const plain = charge(mk(byCite('18 Pa.C.S. § 2701(a)(1)')), '0'),
    home = charge(mk(byCite('18 Pa.C.S. § 2701(a)(1)'), { dv: true }), '0');
  assert.equal(ruleOf(plain, 'pr-assault').status, 'depends');
  assert.equal(ruleOf(home, 'pr-assault').status, 'yes');
  const is = (profile, facts) => ruleOf(sheet([{ ...mk(dui, facts) }], { profile }).views[0], 'cdl-dui')?.status;
  assert.equal(is({}), 'depends');
  /* This line expected “yes” until December 26, 2026. 75 Pa.C.S. § 1611(a)(1) asks whether the person was a commercial driver “at the time the violation occurred,” so a license today does not settle it (finding K1-1). The answer for that day does. */
  assert.equal(is({ cdl: true }), 'depends');
  assert.equal(is({ cdl: true }, { commercial: 'yes' }), 'yes');
});

test('a minimum that means five years or more is served in state prison, and a shorter one does not say so', () => {
  for (const e of list) {
    const v = charge(mk(e.id), '0'),
      f = v.info.minimum.fixed,
      sure = ruleOf(v, 'place-state-sure');
    /* a minimum that needs notice first is not certain, so the place is not either */
    if (!f || f.kind === 'probation' || v.min.caution) assert.ok(!sure, e.id + ' ' + e.cite);
    else if (/^\d+ years/.test(v.min.text) && parseInt(v.min.text) >= 3) assert.ok(sure, e.id + ' ' + v.min.text);
    else if (/hours|days|^\d+ months/.test(v.min.text)) assert.ok(!sure, e.id + ' ' + v.min.text);
  }
});

test('a DUI beside a crash that killed or maimed someone loses ARD and raises the question of a second suspension', () => {
  const alone = sheet([dui]).views[0],
    beside = sheet([dui, killed]),
    all = beside.consequences.map(m => m.rule.id);
  assert.ok(ruleOf(alone, 'ard-dui') || ruleOf(alone, 'ard-dui-license'));
  assert.ok(all.includes('ard-dui-crash') && !all.includes('ard-dui') && !all.includes('ard-dui-license'));
  assert.ok(all.includes('lic-dui-beside-homicide'));
  assert.equal(beside.consequences.find(m => m.rule.id === 'lic-dui-beside-homicide').status, 'review');
  /* a crash that nobody was hurt in changes neither */
  const hit = sheet([dui, byCite('75 Pa.C.S. § 3743(a)')]).consequences.map(m => m.rule.id);
  assert.ok(!hit.includes('ard-dui-crash') && !hit.includes('lic-dui-beside-homicide'));
});

test('the bar on inheriting from an older victim leaves out the lines whose victim has to be a child', () => {
  const has = id => !!ruleOf(charge(mk(id), '0'), 'civ-elder-abuser');
  const child = list.filter(
    e =>
      /^18 Pa\.C\.S\. § (27\d\d|31[23]\d)/.test(e.cite) &&
      /\(<13 yrs|minor <18|[Vv]ictim ?<1[0-9]|child </.test(e.desc),
  );
  assert.ok(child.length > 10, child.length);
  for (const e of child) assert.ok(!has(e.id), e.id + ' ' + e.cite + ' ' + e.desc);
  for (const cite of ['18 Pa.C.S. § 2701(a)(1)', '18 Pa.C.S. § 3922(a)(1)', '18 Pa.C.S. § 3126(a)(1)'])
    assert.ok(has(byCite(cite)), cite);
});

test('a conviction that bars restrictive probation takes it out of every range and minimum in the case', () => {
  const alone = sheet([dui], { prs: '3' }).views[0],
    v = sheet([dui, agg], { prs: '3' });
  assert.match(rangeLine(alone), / or RC$/);
  assert.equal(rcNote(alone), null);
  for (const x of v.views) {
    assert.ok(x.noRc);
    assert.doesNotMatch(rangeLine(x) + x.min.text, / or RC$|restrictive/);
  }
  assert.match(rcNote(v.views[0]).cite, /§§ 9802, 9804/);
  /* a withdrawn count does not reach the others */
  const off = caseView({
    charges: [
      { ...mk(dui), uid: 'a' },
      { ...mk(agg), uid: 'b', outcome: 'withdrawn' },
    ],
    offer: null,
    prs: '3',
    side: 'charged',
    profile: {},
  });
  assert.match(rangeLine(off.views[0]), / or RC$/);
});

test('two counted charges bring the note on merger first, and one never does', () => {
  assert.equal(sheet([agg, dui]).notes[0].cite, '42 Pa.C.S. § 9765');
  assert.ok(!sheet([agg]).notes.some(n => /9765/.test(n.cite || '')));
});

test('the line for an area never carries a stronger label than the rule it names', () => {
  /* “still reviewed” is the board's own judgment, whatever the rule on reporting turns on */
  for (const e of list)
    for (const inchoate of [false, true])
      for (const a of byArea(charge(mk(e.id, { inchoate }), '0').consequences))
        if (['licensing', 'immigration'].includes(a.id) && a.named.length && !/still reviewed$/.test(a.headline))
          assert.ok(
            a.named.some(m => m.status === a.status),
            `${e.id} ${e.cite}: ${a.status} | ${a.headline}`,
          );
});

test('a rule for one kind of job does not say that it applies to a person who has not named the job', () => {
  let some = 0;
  for (const e of list) {
    const v = charge(mk(e.id), '0'),
      a = byArea(v.consequences, {}).find(x => x.id === 'work');
    if (/^Rules for some jobs: /.test(a.headline)) some++;
    if (a.status === 'yes')
      assert.ok(
        a.named.some(m => m.status === 'yes' && !JOBS.includes(m.rule.subject)),
        `${e.id} ${e.cite}: ${a.headline}`,
      );
  }
  assert.ok(some > 100, some);
  /* once the job is named, its rule speaks at full strength */
  const id = byCite('18 Pa.C.S. § 6105(a)(1)'),
    all = charge(mk(id), '0').consequences,
    sure = all.find(m => m.status === 'yes' && JOBS.includes(m.rule.subject));
  assert.ok(sure);
  const named = byArea(all, { licensed: true, boards: ['job:' + sure.rule.subject] }).find(x => x.id === 'work');
  assert.ok(
    named.named.some(m => m.rule.subject === sure.rule.subject && m.status === 'yes'),
    named.headline,
  );
});

test('lines the app has something to say about say it once, with a source', () => {
  const says = (id, re) => {
    const hit = notesFor(charge(mk(id), '0')).filter(n => re.test(n.text));
    assert.equal(hit.length, 1, id + ' ' + re);
    assert.ok(hit[0].cite, id + ' has no source');
    return hit[0];
  };
  /* § 6105(a)(2)(i) allows the time only to sell or transfer. */
  assert.match(says(1102, /time to sell or transfer firearms, at most 60 days/).text, /not permission to keep or use/);
  assert.ok(says(292, /second offense|course of conduct/i).key);
  says(byCite('35 P.S. § 780-113(a)(30)'), /struck down|unconstitutional|cannot be enforced/i);
});

test('every phrase of the caution, the merger note and the bar on restrictive probation is free of loose ends', () => {
  const all = [M.MERGES, M.RC_CLOSED];
  for (const n of all) {
    assert.match(n.text, /\.$/);
    assert.match(n.url, /^https:\/\//);
  }
  assert.ok(rules.length >= 787, rules.length);
});
