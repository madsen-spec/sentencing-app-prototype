/* The subsection in a search. A docket sheet can print “18 § 3124.2 §§ A.1”, and that can be read as § 3124.2(a.1) or as § 3124.2(a)(1). In some sections these are two offenses, with another score and another registration tier, so the app says what was typed, names each reading that has a line, and waits for someone who has read the original page.
   Read in the statutes and the Commission's listing:
     18 Pa.C.S. § 3124.2(a.1), F-3, OGS 10, is Tier III under 42 Pa.C.S. § 9799.14(d)(6). § 3124.2(a), F-3, OGS 9, is Tier I under (b)(5).
     18 Pa.C.S. § 2709(a.1)(1)(i) and (ii) are cyber harassment of a child, M-3, OGS 2. § 2709(a)(1) is physical contact, a listed line only after an order under 23 Pa.C.S. § 6108.
     30 Pa.C.S. § 5502(a.1) is the high rate for boats. § 5502(a)(1) is general impairment. */
import { test, assert, server, M, Engine, charge, caseOf, flat, list, done } from './review/kit.mjs';
import { tierOf } from '../src/engine/tiers.mjs';
test.after(done);
const { find } = await server.ssrLoadModule('/src/app/find.js'),
  { offered, getIndex } = await server.ssrLoadModule('/src/app/model.js'),
  look = (q, o = {}) => find(q, o),
  ids = r => r.results.map(x => x.e.id),
  cites = r => [...new Set(r.results.map(x => flat(x.e.cite)))],
  offers = r => r.which.listed.map(x => x.cite),
  all = [...getIndex().list.filter(e => !e.removed), ...offered(getIndex().list)];

/* ---- two readings ---- */
test('a subsection typed with a point is not read for anyone: no line, and each reading that has one by its full citation', () => {
  for (const [q, typed, reads, want] of [
    ['18 § 3124.2 §§ A.1', 'A.1', ['(a.1)', '(a)(1)'], ['18 Pa.C.S. § 3124.2(a.1)']],
    ['18 § 2709 §§ A.1', 'A.1', ['(a.1)', '(a)(1)'], ['18 Pa.C.S. § 2709(a.1)', '18 Pa.C.S. § 2709(a)(1)']],
    ['18 § 3124.2 §§ A.6.1', 'A.6.1', ['(a.6)(1)', '(a)(6.1)', '(a)(6)(1)'], ['18 Pa.C.S. § 3124.2(a.6)(1)']],
    ['30 § 5502 §§ A.1', 'A.1', ['(a.1)', '(a)(1)'], ['30 Pa.C.S. § 5502(a.1)', '30 Pa.C.S. § 5502(a)(1)']],
    ['2709 a.1', 'a.1', ['(a.1)', '(a)(1)'], ['18 Pa.C.S. § 2709(a.1)', '18 Pa.C.S. § 2709(a)(1)']],
    ['18 Pa.C.S. § 2709 A.1 M3', 'A.1', ['(a.1)', '(a)(1)'], ['18 Pa.C.S. § 2709(a.1)', '18 Pa.C.S. § 2709(a)(1)']],
    ['18-2709 a .1', 'a .1', ['(a.1)', '(a)(1)'], ['18 Pa.C.S. § 2709(a.1)', '18 Pa.C.S. § 2709(a)(1)']],
    ['Title 18, Section 2709 a. 1', 'a. 1', ['(a.1)', '(a)(1)'], ['18 Pa.C.S. § 2709(a.1)', '18 Pa.C.S. § 2709(a)(1)']],
    /* One reading has a line. It is still a reading, and the page of the original decides. */
    ['18 § 2702 §§ A.1', 'A.1', ['(a.1)', '(a)(1)'], ['18 Pa.C.S. § 2702(a)(1)']],
    ['75 § 3802 §§ D.1.I', 'D.1.I', ['(d.1)(i)', '(d)(1)(i)'], ['75 Pa.C.S. § 3802(d)(1)(i)']],
    ['35 § 780-113 §§ A.30', 'A.30', ['(a.30)', '(a)(30)'], ['35 P.S. § 780-113(a)(30)']],
    /* The app's own line for an offense that the Commission does not list. */
    [
      '75 § 1543 §§ B.1.1.I',
      'B.1.1.I',
      ['(b.1)(1)(i)', '(b)(1.1)(i)', '(b)(1)(1)(i)'],
      ['75 Pa.C.S. § 1543(b)(1.1)(i)'],
    ],
  ]) {
    const r = look(q);
    assert.ok(r.which, q);
    assert.deepEqual([r.results, r.groups, r.topics], [[], [], []], q);
    assert.ok(!r.under && !r.close && !r.citeNoMatch && !r.correction, q);
    assert.equal(r.which.typed, typed, q);
    assert.deepEqual(r.which.reads, reads, q);
    assert.deepEqual(offers(r), want, q);
    assert.deepEqual(
      r.which.none,
      reads.filter(x => !want.some(c => c.endsWith(x))),
      q,
    );
  }
});
test('a section number that two titles share: the readings of both, each by its title', () => {
  const r = look('5502 A.1');
  assert.deepEqual(offers(r), ['30 Pa.C.S. § 5502(a.1)', '30 Pa.C.S. § 5502(a)(1)']);
  for (const x of r.which.listed) assert.ok(cites(look('5502 A.1', { read: x.read })).every(c => c.startsWith(x.cite)));
});
test('the reading that was chosen brings its own lines and no others, with the words that were typed', () => {
  for (const [q, read, want] of [
    ['18 § 3124.2 §§ A.1', '(a.1)', [266]],
    ['18 § 2709 §§ A.1', '(a.1)', [2300, 2301]],
    /* The ordinary grade of § 2709(a)(1) is a summary offense, which the list does not have. It has its own line now and stands first (M01, review-42). Line 129 is the M-3 after an order under 23 Pa.C.S. § 6108. */
    ['18 § 2709 §§ A.1', '(a)(1)', ['own:harassment-contact', 129]],
    ['18 § 3124.2 §§ A.6.1', '(a.6)(1)', [271]],
  ]) {
    const r = look(q, { read });
    assert.deepEqual(ids(r), want, q + ' ' + read);
    assert.ok(!r.which && !r.under, q);
    assert.equal(r.chose.read, read);
    assert.equal(r.chose.typed, q.split('§§ ')[1]);
  }
  /* The rest of the search still narrows it. */
  const cocaine = look('35 § 780-113 A.30 cocaine', { read: '(a)(30)' });
  assert.ok(cocaine.results.length > 0 && cocaine.results.length < 60);
  assert.ok(cocaine.results.every(r => /cocaine/i.test((r.e.parent ? r.e.parent.desc : '') + r.e.desc)));
  /* A reading of another search is no reading of this one. */
  assert.ok(look('18 § 2709 §§ A.1', { read: '(z)(9)' }).which);
});
test('why it matters: the two rows of § 3124.2 differ in score, tier and added probation, and only the exact subsection leads to each', () => {
  const at = id => list.find(e => e.id === id);
  assert.deepEqual([at(2332).cite, at(2332).cls, at(2332).ogs], ['18 Pa.C.S. § 3124.2(a)', 'F-3', '9']);
  assert.deepEqual([at(266).cite, at(266).cls, at(266).ogs], ['18 Pa.C.S. § 3124.2(a.1)', 'F-3', '10']);
  assert.deepEqual(
    [2332, 266].map(id => tierOf(at(id)).tier),
    [1, 3],
  );
  assert.deepEqual(ids(look('18 § 3124.2(a)')).includes(2332), true);
  assert.deepEqual(ids(look('18 § 3124.2(a.1)')), [266]);
  for (const q of ['18 § 3124.2 §§ A.1', '18 § 3124.2 §§ A.6.1'])
    for (const read of look(q).which.reads)
      assert.ok(!ids(look(q, { read })).includes(2332) || look(q, { read }).under, q);
});
test('every subsection in the list: its docket shorthand with points never brings a line, and one of the readings offered is the line itself', () => {
  const bare = key =>
    [...key.matchAll(/\(([^()]*)\)/g)]
      .map(m => m[1])
      .join('.')
      .toUpperCase();
  let n = 0;
  for (const key of new Set(all.map(e => e.title + ' ' + e.key))) {
    const [title, rest] = key.split(' '),
      base = rest.split('(')[0],
      marks = rest.slice(base.length);
    if (!/^\(.*\)\(|\.\d/.test(marks) || !/\d/.test(bare(rest))) continue;
    const q = `${title} § ${base} §§ ${bare(rest)}`,
      r = look(q);
    if (!/[A-Z\d]\.\d/.test(bare(rest))) continue;
    n++;
    assert.ok(r.which, q);
    assert.equal(r.results.length, 0, q);
    assert.ok(
      r.which.listed.some(x => x.read === marks),
      `${q}: ${JSON.stringify(r.which.reads)}`,
    );
    /* Chosen, it is the search for the full citation, and what stands first is that subsection. */
    for (const x of r.which.listed) {
      const got = look(q, { read: x.read }),
        /* Changed by hand on December 27, 2026: the summary offense of retail theft covers every act under § 3929(a), so it leads each of them as a question [C01]. The first line after it is still the subsection itself. */
        lead = got.results.find(r => r.e.id !== 'own:retail-theft-summary');
      assert.deepEqual(ids(got), ids(look(`${title} § ${base}${x.read}`)), q + ' ' + x.read);
      assert.ok(lead.e.key.startsWith(base + x.read), `${q} read as ${x.read}: ${cites(got).slice(0, 4)}`);
    }
  }
  assert.ok(n > 300, String(n));
});

/* ---- what is exact stays exact ---- */
test('parentheses are read as they stand, and the shorthand of every day still finds its line', () => {
  for (const [q, start] of [
    ['18 § 3124.2(a.1)', '18 Pa.C.S. § 3124.2(a.1)'],
    ['18 § 3124.2(a.6)(1)', '18 Pa.C.S. § 3124.2(a.6)(1)'],
    ['18 § 2709(a.1)', '18 Pa.C.S. § 2709(a.1)'],
    ['18 § 2709(a)(1)', '18 Pa.C.S. § 2709(a)(1)'],
    ['18 § 2709 §§ A1', '18 Pa.C.S. § 2709(a)(1)'],
    ['18 2709 a 1', '18 Pa.C.S. § 2709(a)(1)'],
    ['18 2709 a1.', '18 Pa.C.S. § 2709(a)(1)'],
    ['35 § 780-113 §§ A30', '35 P.S. § 780-113(a)(30)'],
    ['75 § 3802 §§ D1I', '75 Pa.C.S. § 3802(d)(1)(i)'],
    ['75 § 3802 §§ A1*', '75 Pa.C.S. § 3802(a)(1)'],
    ['3802c', '75 Pa.C.S. § 3802(c)'],
    ['2702a4', '18 Pa.C.S. § 2702(a)(4)'],
    ['6110.2', '18 Pa.C.S. § 6110.2'],
    ['REAP', '18 Pa.C.S. § 2705'],
  ]) {
    const r = look(q);
    assert.ok(!r.which && !r.under && r.results.length > 0, q);
    assert.ok(
      cites(r).every(c => c.startsWith(start)),
      `${q}: ${cites(r).slice(0, 4)}`,
    );
  }
  /* A rate, a price and a year are no subsection. */
  for (const q of ['3802 .16', 'dui .16', 'bac 0.16', 'theft $1000.50', 'theft 1000.50', 'retail theft $149.99'])
    assert.ok(!look(q).which, q);
});

/* ---- no exact match ---- */
test('a subsection that no line has: what was asked for is kept, and the lines above it are only related', () => {
  const r = look('18 § 2702(a)(99)');
  assert.deepEqual(r.under, { asked: '2702(a)(99)', shown: '2702(a)' });
  assert.ok(r.results.length > 0 && r.results.every(x => !M.Logic.keyMatches(x.e.key, r.under.asked)));
  /* Neither reading has a line. The nearer family may be the wrong one, so the whole section is shown. */
  for (const [q, typed, base, n] of [
    ['18 § 2709 §§ A.9', 'A.9', '2709', 1],
    ['18 § 3124.2 §§ A.9', 'A.9', '3124.2', 1],
  ]) {
    const x = look(q);
    assert.ok(!x.which, q);
    assert.deepEqual(x.under, { asked: base + ' ' + typed, shown: base }, q);
    assert.ok(cites(x).length > n && cites(x).every(c => c.includes('§ ' + base)), q);
  }
});
