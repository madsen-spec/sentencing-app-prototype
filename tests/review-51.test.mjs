/* Two findings of the readers' review: a row about the defendant let one heading stand for a separate ground, and the comparison put a rule that ends beside the same rule that stays without saying which charge brings each. */
import { M, R, assert, caseOf, charge, done, flat, test } from './review/kit.mjs';
test.after(done);

const NURSE = { licensed: true, boards: ['nursing'] },
  three = profile => caseOf([charge(98), charge(2034), charge(595)], { prs: '1', profile }),
  rows = (c, side = 'charged') => M.forClient(M.caseView(c, side).consequences, c.profile),
  walk = (l, f) => l.forEach(n => (f(n), walk(n.kids || [], f))),
  words = n => {
    let t = '';
    walk([n], k => (t += ' ' + (k.text || '')));
    return flat(t);
  },
  printed = async (kind, c, re) => {
    const doc = await R.buildReport(kind, c, M.caseView(c)),
      out = [];
    walk(doc.reading, n => n.tag === 'tr' && re.test(words(n)) && out.push(words(n)));
    return out;
  };

test('a nurse with an assault and a theft: the row names both grounds for exclusion, on the Case page and in both reports', async () => {
  const c = three(NURSE),
    row = rows(c).find(r => r.label === 'Medicare and Medicaid');
  assert.match(row.headline, /health fraud/);
  assert.match(row.headline, /patient abuse/);
  assert.equal(row.status, 'depends');
  for (const kind of ['short', 'full']) {
    const [t] = await printed(kind, c, /^Medicare and Medicaid/);
    assert.match(t, /health fraud/, kind);
    assert.match(t, /patient abuse/, kind);
  }
  /* The Short report names the authority of each. */
  const [short] = await printed('short', c, /^Medicare and Medicaid/);
  assert.match(short, /§ 1320a-7\(a\)\(1\), \(3\)/);
  assert.match(short, /§ 1320a-7\(a\)\(2\)/);
});
test('control: one ground alone is named alone', () => {
  const of = ids =>
    rows(
      caseOf(
        ids.map(i => charge(i)),
        { profile: NURSE },
      ),
    ).find(r => r.label === 'Medicare and Medicaid');
  assert.equal(of([98]).headline, 'Mandatory exclusion from Medicare and Medicaid for patient abuse');
  assert.equal(of([595]).headline, 'Mandatory exclusion from Medicare and Medicaid for health fraud');
});
test('two different exclusions: the mandatory one leads, and the possible one is counted, never called mandatory', () => {
  /* A theft and a drug misdemeanor. */
  const row = rows(caseOf([charge(595), charge(1296)], { profile: NURSE })).find(
      r => r.label === 'Medicare and Medicaid',
    ),
    titles = new Set(row.list.filter(m => !m.general).map(m => m.rule.title));
  assert.ok([...titles].some(t => /^Possible exclusion/.test(t)));
  assert.equal(
    row.headline,
    `Mandatory exclusion from Medicare and Medicaid for health fraud, plus ${titles.size - 1} more`,
  );
});

const PEOPLE = {
    elder: { elder: true },
    children: { children: true, childRole: ['school'] },
    publicjob: { publicjob: true },
    military: { military: true },
    housing: { housing: true },
    family: { family: true },
    cdl: { cdl: true },
    jobs: { licensed: true, boards: ['job:banking', 'job:insurance', 'job:transport', 'job:security', 'nursing'] },
  },
  CASES = { three: [98, 2034, 595], drugs: [1545, 1104], indecent: [286], assault: [85], theft: [430] };
test('every other row counts what else is listed for that person, so no row reads as the whole answer', () => {
  let counted = 0,
    alone = 0;
  for (const [name, ids] of Object.entries(CASES))
    for (const [who, profile] of Object.entries(PEOPLE))
      for (const r of rows(
        caseOf(
          ids.map(i => charge(i)),
          { prs: '1', profile },
        ),
      )) {
        if (!r.top) continue;
        const titles = new Set(r.list.filter(m => !m.general).map(m => m.rule.title)),
          /* The grounds for one exclusion stand in one line. */
          named = [...titles].filter(
            t =>
              r.headline.includes(t) ||
              (/^Mandatory exclusion/.test(t) && r.headline.includes(t.slice(t.indexOf('for ')))),
          ),
          more = +(/, plus (\d+) more$/.exec(r.headline) || [0, 0])[1];
        assert.equal(
          named.length + more,
          Math.max(titles.size, named.length),
          `${name}, ${who}, ${r.label}: ${r.headline}`,
        );
        more ? counted++ : alone++;
      }
  assert.ok(counted > 15 && alone > 3, `${counted} counted, ${alone} alone`);
});

const offer = () =>
  caseOf([charge(98, {}, { n: 1 }), charge(1104, {}, { n: 2 }), charge(2034, {}, { n: 3 })], {
    prs: '2',
    profile: {},
    offer: [charge(98, {}, { n: 1, uid: 'o1' }), charge(2034, {}, { n: 3, uid: 'o3' })],
    side: 'offer',
  });
test('a rule that ends beside one that stays: each names the charge and the rule that bring it', async () => {
  const c = offer(),
    x = M.compareView(c),
    work = x.moved.find(m => m.id === 'work');
  assert.deepEqual(work.gone.map(flat), [
    'Seven-year bar to a TWIC card and hazmat endorsement (charge 2, 49 C.F.R. § 1572.103)',
  ]);
  assert.deepEqual(work.may.map(flat), [
    'Possible seven-year bar to a TWIC card and hazmat endorsement (charge 1, 49 C.F.R. § 1572.103)',
  ]);
  for (const kind of ['short', 'full']) {
    const doc = await R.buildReport(kind, c, M.caseView(c));
    let t = '';
    walk(doc.reading, n => (t += ' ' + (n.text || '')));
    t = flat(t);
    assert.match(
      t,
      /Not listed with the offer: Seven-year bar to a TWIC card and hazmat endorsement \(charge 2, 49 C\.F\.R\. § 1572\.103\)\./,
      kind,
    );
    assert.match(
      t,
      /Can still apply with the offer: Possible seven-year bar to a TWIC card and hazmat endorsement \(charge 1, 49 C\.F\.R\. § 1572\.103\)\./,
      kind,
    );
  }
});
test('control: a rule that ends with nothing like it on the other side keeps its plain name', () => {
  const x = M.compareView(offer()),
    im = x.moved.find(m => m.id === 'immigration');
  assert.ok(
    im.gone.some(t => flat(t) === 'Firearm or explosive device: deportation ground at any sentence'),
    im.gone.join(' | '),
  );
});
test('the numbers are those that the charges have on both sides, also where the offer leaves out the first one', () => {
  const c = caseOf([charge(1104, {}, { n: 1 }), charge(98, {}, { n: 2 })], {
      prs: '2',
      profile: {},
      offer: [charge(98, {}, { n: 2, uid: 'o2' })],
      side: 'offer',
    }),
    work = M.compareView(c).moved.find(m => m.id === 'work');
  assert.match(flat(work.gone[0]), /\(charge 1, /);
  assert.match(flat(work.may[0]), /\(charge 2, /);
});
