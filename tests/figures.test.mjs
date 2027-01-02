/* Attempts, minimums that turn on a fact, notes on single lines, and totals that say what they leave out. */
import { test, assert, fs, server, M, list, mk, byCite, done } from './setup.mjs';
const N = await server.ssrLoadModule('/src/engine/notes.mjs'),
  E = await server.ssrLoadModule('/src/engine/index.mjs');
test.after(done);
const words = e => N.wordsOf(e),
  line = (cite, d = /./) => list.find(e => e.cite === cite && d.test(words(e))).id,
  one = (id, f, prs = '0') => M.charge(mk(id, f), prs),
  notes = (v, s) =>
    M.notesFor(v, s)
      .map(n => n.text)
      .join('\n');
const sheet = (ids, prs = '1', facts = []) =>
    M.caseView({
      prs,
      profile: {},
      charges: ids.map((id, i) => ({
        ...(typeof id === 'object' ? { spec: id, facts: {}, own: null } : mk(id, facts[i])),
        uid: 'u' + i,
      })),
    }),
  row = (v, k) => v.totals.rows.find(r => r.key === k),
  say = r => r.both || (r.together === r.apart ? r.together : r.together + ' | ' + r.apart);
const PWID = '35 P.S. § 780-113(a)(30)';

test('an attempt has the crime’s own maximum: Hoke, Young, Helsel', () => {
  const heroin = d => line(PWID, new RegExp('heroin \\(>1,000 g\\)' + d)),
    tried = { inchoate: true };
  assert.equal(one(heroin('$')).max, '15 years');
  assert.equal(one(heroin('$'), tried).max, '15 years');
  assert.match(notes(one(heroin('$'), tried)), /same maximum as the crime itself/);
  assert.equal(one(heroin('.*780-115')).max, '30 years');
  const again = one(heroin('.*780-115'), tried);
  assert.equal(again.max, '15 years', 'the doubling for a repeat offense does not reach a conspiracy');
  assert.match(notes(again), /doubled term and fine for a repeat offense are left out/);
  const minor = one(heroin('.*780-114'), tried);
  assert.equal(minor.max, '15 or 30 years');
  assert.match(minor.maxFull, /if the increase for distribution to a minor applies/);
  assert.match(notes(minor), /No decision was found/);
  const child = line('18 Pa.C.S. § 3121(c)');
  assert.equal(one(child).max, '40 years');
  assert.equal(one(child, tried).max, '20 or 40 years');
  assert.equal(one(line('18 Pa.C.S. § 3121(d)'), tried).max, '20 years or life');
  assert.equal(one(line('18 Pa.C.S. § 7107(a)(1)'), tried).max, '1 or 5 years');
  /* Nothing is left unsaid: every attempt has a maximum, or takes it from another crime. */
  for (const e of list) {
    const v = one(e.id, tried);
    if (v.row.adjustments.inchoate) assert.doesNotMatch(v.max, /^Depends|undefined|NaN/, e.id + ' ' + e.cite);
  }
});
test('a minimum that turns on a fact is printed as Depends, with the fact and the statute', () => {
  const elder = {
    '18 Pa.C.S. § 2702(a)(1)': '2 years',
    '18 Pa.C.S. § 2702(a)(4)': '2 years',
    '18 Pa.C.S. § 3121(a)(1)': '5 years',
    '18 Pa.C.S. § 3123(a)(5)': '5 years',
  };
  for (const [cite, term] of Object.entries(elder)) {
    const v = one(line(cite));
    assert.equal(v.min.text, 'Depends', cite);
    assert.ok(
      M.minimums(v).some(
        k =>
          k.text === `At least ${term} if the person is under 60 and the victim is over 60 and not a police officer.` &&
          /§ 9717\(a\)/.test(k.cite),
      ),
      cite,
    );
  }
  const theft = M.minimums(one(line('18 Pa.C.S. § 3922(a)(1)')));
  assert.equal(theft.length, 1);
  assert.match(theft[0].text, /possible, but not automatic/);
  assert.match(theft[0].cite, /Littlehales, 915 A\.2d 662/);
  const found = { old: 0, theft: 0, minor: 0, ask: 0 };
  for (const e of list)
    for (const inchoate of [false, true]) {
      const v = one(e.id, { inchoate }),
        w = v.info.minimum.when.map(x => x.cite).join();
      if (inchoate && v.row.adjustments.inchoate)
        assert.doesNotMatch(w + notes(v), /§ 9717|§ 6314/, 'not on an attempt: ' + e.cite);
      if (!inchoate) {
        if (/Littlehales/.test(w)) found.theft++;
        else if (/9717/.test(w)) found.old++;
        if (/6314/.test(w)) found.minor++;
        else if (
          /6314/.test(
            M.notesFor(v)
              .map(n => n.cite)
              .join(),
          )
        ) {
          found.ask++;
          assert.ok(
            v.min.text === 'None found' || v.info.minimum.when.length,
            'the note alone does not make a minimum: ' + e.cite,
          );
        }
      }
    }
  assert.deepEqual(found, { old: 19, theft: 33, minor: 125, ask: 188 });
  /* The Alleyne note goes with every § 9717 minimum that is a requirement, in both reports, and with nothing else. */
  for (const e of list)
    for (const inchoate of [false, true]) {
      const v = one(e.id, { inchoate }),
        must = v.info.minimum.when.some(x => /9717/.test(x.cite) && !/Littlehales/.test(x.cite));
      for (const short of [false, true])
        assert.equal(/Under Alleyne, .{90,130}, must be proved to a jury/.test(notes(v, short)), must, e.cite);
    }
  const v = sheet([line('18 Pa.C.S. § 3922(a)(1)'), byCite('2701(a)(1)')]);
  assert.equal(say(row(v, 'minimum')), 'Depends on the facts of charge 1');
});
test('attempted trafficking joined the registration list on May 8, 2024, and every rule that borrows the list says so', () => {
  const lines = list.filter(
    e => /^18 Pa\.C\.S\. § (3013|3011\(a\)\([12]\))/.test(e.cite) && !/3011\(b\)/.test(words(e)),
  );
  assert.ok(lines.length >= 11);
  for (const e of lines)
    for (const inchoate of [false, true]) {
      const got = Object.fromEntries(one(e.id, { inchoate }).consequences.map(m => [m.rule.id, m.status]));
      assert.deepEqual(
        [got['reg-tier1-trafficking'], got['rp-sex'], got['pr-excluded'], got['rp-listed-facts'], got['pr-facts']],
        !inchoate
          ? ['yes', 'yes', 'yes', undefined, undefined]
          : /3011/.test(e.cite)
          ? ['depends', undefined, 'yes', 'depends', undefined] /* a crime of violence whatever the date: § 9714(g) */
          : ['depends', undefined, undefined, 'depends', 'depends'],
        e.cite + (inchoate ? ' attempt' : ''),
      );
    }
});
test('a fact that already makes the crime what it is cannot raise the score too', () => {
  const eight = list.filter(E.familyIsElement);
  assert.equal(eight.length, 8);
  for (const e of eight) {
    const plain = one(e.id),
      saved = one(e.id, { dv: true });
    assert.ok(!M.factsFor(plain.row).some(f => f.id === 'dv'), e.cite);
    assert.equal(saved.row.ogs, plain.row.ogs, 'an older saved case is corrected: ' + e.cite);
  }
  const zone = one(byCite('780-113(a)(30)', /heroin/i), { inchoate: true, school: true });
  assert.equal(zone.row.adjustments.school, false);
  assert.ok(M.factsFor(zone.row).find(f => f.id === 'school').disabled);
  const choke = list.find(e => e.cite === '18 Pa.C.S. § 2718(a)(1)' && e.cls === 'F-2');
  assert.match(
    M.factsFor(one(choke.id).row).find(f => f.id === 'dv').why,
    /If that is the ground here, the points are not added again/,
  );
});
test('scores and terms the app does not calculate are pointed out on the right lines', () => {
  const read = list.map(e => [e.id, notes(one(e.id))]),
    on = re => read.filter(([, t]) => re.test(t)).map(([id]) => id);
  /* A finding that can still raise a score is asked for, and the note gives both scores (tests/review-09.test.mjs). Counted here from the printed list: the lines with a numbered score and the mark E, 204 Pa. Code § 303a.3(b)(2)(ii),
     less three whose score already holds the finding (75 Pa.C.S. § 3742 with a death, and the two marked lines of 18 Pa.C.S. § 3011 at 27),
     plus ten that the mark does not reach: 18 Pa.C.S. § 3011(a)(1) on the list of new offenses, six lines of § 2706, § 6301(a)(1)(ii), and the plain lines of 75 Pa.C.S. §§ 3732 and 3732.1. */
  const marked = list.filter(e => /E/.test(e.me || '') && /^\d+$/.test(e.ogs));
  assert.equal(marked.length, 120);
  assert.equal(on(/^The score is \d+ without /m).length, 120 - 3 + 10);
  assert.equal(
    on(/The score goes up if the court finds a factor listed for this offense|not calculated here/).length,
    0,
  );
  assert.equal(on(/counts too\.$/m).length, 8);
  assert.equal(on(/mandated reporter of child abuse/).length, 1);
  assert.equal(on(/against a school entity or an institution of higher education/).length, 6);
  /* The point for a handheld-device conviction: the plain line of each crash offense, and the four of each that already count another conviction, where it is an open question. */
  assert.equal(on(/on handheld devices/).length, 10);
  assert.equal(on(/not settled whether a line that already counts another conviction takes one more point/).length, 8);
  /* All 58 lines said that the app follows the corrected list. Now 36 of them show the range of each source and adopt neither, and on the other 22 the statute sets the grade. */
  assert.equal(
    on(/^Two gravity scores are printed for this line\. .* shows both ranges and adopts neither\./m).length,
    36,
  );
  assert.equal(on(/^The statute sets the grade\. With two or more prior offenses and a minor occupant/m).length, 22);
  assert.equal(on(/Confirm which one the court will use/).length, 0);
  assert.equal(N.correctedLines, 58);
  assert.equal(
    on(
      /for DUI after diversion, § 3802\(h\)\(1\), and that diversion program was completed 10 years or less before this offense, this line does not fit/,
    ).length,
    on(/for DUI after diversion/).length,
  );
  assert.ok(on(/for DUI after diversion/).length > 100);
  /* § 3806(b)(4) ends that treatment, and two grading clauses fit a third offense at the middle level unless a passenger under 18 settles it. */
  assert.ok(
    M.notesFor(one(on(/for DUI after diversion/)[0]))
      .filter(n => /for DUI after diversion/.test(n.text))
      .every(n => /3806\(b\)\(4\)$/.test(n.cite)),
  );
  const both = on(/§§ 3803\(b\)\(3\) and \(a\)\(4\) both fit/);
  assert.ok(both.length >= 9);
  for (const id of both) {
    const w = words(list.find(e => e.id === id));
    assert.match(w, /3rd off/);
    assert.doesNotMatch(w, /minor occupant/);
  }
  assert.equal(on(/June 5, 2025/).length, 0);
  assert.equal(
    on(/an employee of a jail, prison or other detention facility/).filter(id =>
      /2702\(a\)\([89]\)/.test(list.find(e => e.id === id).cite),
    ).length,
    0,
  );
});
test('the hours in the matrix reach the charge', () => {
  assert.equal(
    one(byCite('2701(a)(1)')).range.hours,
    'Community service guideline: 175 to 200 hours, or a comparable fine.',
  );
  assert.equal(one(byCite('2702(a)(1)', /cause/)).range.hours, '');
});
test('every line names the statutes its figures come from, each once', () => {
  for (const e of list)
    for (const f of [{}, { inchoate: true }]) {
      const v = one(e.id, f),
        s = N.figureSources(v.row, v.info);
      assert.ok(s.length, e.cite);
      assert.equal(new Set(s.map(x => x.cite)).size, s.length, e.cite);
      for (const x of s) {
        assert.doesNotMatch(x.cite, /Pa\. Cons\. Stat\.|binding|undefined/, e.cite);
        assert.match(x.url || '', /^https:/, e.cite + ' ' + x.cite);
      }
    }
});
test('third-degree murder names the section that sets its 40 years', () => {
  const third = list.filter(e => /^18 Pa\.C\.S\. § (2502|2604)\(c\)/.test(e.cite));
  assert.ok(third.length >= 5);
  for (const e of third) {
    const v = one(e.id);
    assert.equal(v.info.limit.months, 480, e.cite);
    assert.equal(N.figureSources(v.row, v.info)[0].cite, '18 Pa.C.S. § 1102(d)', e.cite);
  }
});
test('every address is whole, and in the form the General Assembly’s site answers to', () => {
  const seen = new Set(),
    look = x =>
      JSON.stringify(x, (k, v) => {
        if (k === 'url' && v) seen.add(v);
        return v;
      });
  look([N.LINES, N.afterTable(), N.SHORT, E.OWN, E.WHEN]);
  for (const f of fs.readdirSync('rules')) look(JSON.parse(fs.readFileSync('rules/' + f, 'utf8')));
  look(JSON.parse(fs.readFileSync('content/guide.json', 'utf8')));
  for (const e of list) look(N.figureSources(one(e.id).row, one(e.id).info));
  assert.ok(seen.size > 600, seen.size + ' addresses');
  for (const u of seen) {
    assert.match(u, /^https:\/\/[a-z0-9.-]+\.[a-z]+\/\S*$/, u);
    assert.doesNotMatch(u, /undefined|null|NaN|HTM\/\d\//, u);
  }
});

test('totals: death, floors, alternatives to jail, and what is left out', () => {
  const kill = line('18 Pa.C.S. § 2502(a)'),
    dui = line('75 Pa.C.S. § 3802(c)', /1st off/),
    hit = byCite('2701(a)(1)'),
    theft = byCite('3929(a)(1)', />\$1,000/),
    tried = line('18 Pa.C.S. § 901');
  let v = sheet([kill, hit]);
  assert.equal(say(row(v, 'maximum')), 'Life, or death in a qualifying case');
  assert.equal(say(row(v, 'range')), 'Life without parole, or death');
  v = sheet([line('18 Pa.C.S. § 2604(a)(1)')]);
  assert.equal(say(row(v, 'maximum')), 'Life');
  assert.equal(say(row(v, 'range')), 'Life without parole', 'no death sentence for the murder of an unborn child');
  assert.match(notes(sheet([line('18 Pa.C.S. § 2604(a)(1)')]).views[0]), /The matrix also prints death/);
  v = sheet([tried, theft]);
  assert.match(say(row(v, 'maximum')), /^7 years or more$/);
  assert.ok(row(v, 'range').gaps.some(g => /^Charge 1: the score comes from the crime attempted/.test(g)));
  assert.equal(say(row(v, 'minimum')), 'Depends on the underlying crime of charge 1');
  v = sheet([dui], '0');
  assert.ok(row(v, 'minimum').gaps.includes('Restrictive probation may be allowed instead of jail.'));
  assert.equal(say(row(v, 'range')), '72 hours or more');
  v = sheet([theft, hit], null);
  assert.deepEqual(row(v, 'range').gaps, ['Choose a prior record score for charges 1 and 2.']);
  v = sheet([{ omni: 3 }]);
  assert.equal(say(row(v, 'minimum')), 'Not checked');
  v = sheet([{ omni: 3 }, hit], '0');
  assert.ok(row(v, 'minimum').gaps.some(g => /which was not checked/.test(g)));
  v = sheet([line('18 Pa.C.S. § 2502(b)')]);
  assert.equal(say(row(v, 'minimum')), 'Depends on the court’s assessment');
  /* This asked for the printed label with "current law differs" after it. The court's own assessment now comes first [D13, December 26, 2026]. */
  assert.match(say(row(v, 'range')), /^Set by the court after it assesses individual culpability/);
  assert.match(say(row(v, 'range')), /Commonwealth v\. Lee; historical matrix entry: LWOP/);
  /* No row is left with a bare “Depends on the facts” when there is one charge, and nothing is said twice. */
  for (const e of list) {
    const s = sheet([e.id]);
    for (const r of s.totals.rows) {
      assert.equal(new Set(r.gaps).size, r.gaps.length, e.cite + ' ' + r.gaps.join(' '));
      assert.doesNotMatch(
        say(r) + r.gaps.join(),
        /undefined|NaN|Its details|both columns|charge 1\b/i,
        e.id + ' ' + e.cite + ' ' + r.key + ' ' + say(r) + r.gaps.join(),
      );
    }
  }
});
