/* The search asks and never decides [C01, and the search table of the UX brief of December 26, 2026].
   Expected from 18 Pa.C.S. § 3929(b)(1), read at the General Assembly's site on December 27, 2026: a first offense under $150 is a summary offense; a second one under $150 is a misdemeanor of the second degree; a first or second one at $150 or more is a misdemeanor of the first degree; a third or later one is a felony of the third degree at any value; and so is one of more than $1,000, or of a firearm or a motor vehicle. § 3903(a)(1): a theft during a disaster is a felony of the second degree. */
import { M, assert, byCite, charge, caseOf, done, flat, server, test } from './review/kit.mjs';
test.after(done);

const { find } = await server.ssrLoadModule('/src/app/find.js'),
  { narrow, goesAlong } = await server.ssrLoadModule('/src/app/narrow.js'),
  see = (q, view = {}) => narrow(find(q), view),
  lines = n => n.parts.flatMap(p => p.groups.flatMap(g => g.items)),
  heads = n => n.parts.map(p => p.when),
  part = (n, re) => n.parts.find(p => re.test(p.when)),
  of = p => p.groups.flatMap(g => g.items),
  SHELF = /^18 Pa\.C\.S\. § 3929\(a\)\(\d\)$/,
  /* The five steps of the listing and the app's own line for the summary offense, each under (a)(1). */
  SUMMARY = 'own:retail-theft-summary',
  SECOND = byCite('3929(a)(1)', /2nd off & <\$150/),
  MIDDLE = byCite('3929(a)(1)', /1st\/2nd off/),
  FELONY = byCite('3929(a)(1)', />\$1,000/),
  THIRD = byCite('3929(a)(1)', /3rd\/subsq/),
  DISASTER = byCite('3929(a)(1)', /disaster/),
  ALL = [SUMMARY, SECOND, MIDDLE, FELONY, THIRD, DISASTER],
  /* What the list holds of the six, in its order. */
  steps = n =>
    lines(n)
      .map(e => e.id)
      .filter(id => ALL.includes(id));

test('the ids stand for the steps they are named for', () => {
  const e = id => M.entry(id);
  assert.deepEqual(
    [SECOND, MIDDLE, FELONY, THIRD, DISASTER].map(id => e(id).cls),
    ['M-2', 'M-1', 'F-3', 'F-3', 'F-2'],
  );
});

test('“retail theft $140” asks first: the ordinary summary offense leads the list as a question', () => {
  const n = see('retail theft $140');
  assert.equal(n.lead, 'First, repeat or special property? Confirm history and what was taken.');
  assert.deepEqual(steps(n), [SUMMARY, SECOND, FELONY, THIRD, DISASTER]);
  assert.equal(lines(n)[0].id, SUMMARY);
  assert.equal(n.parts[0].ask, true);
  assert.match(n.parts[0].when, /^First offense, under \$150\?$/);
  /* Under $150 the felony line fits only for special property, and its heading says so. */
  assert.match(part(n, /firearm/).when, /^If a firearm or a motor vehicle was taken$/);
  assert.match(part(n, /^Second/).when, /under \$150/);
  assert.match(part(n, /^Third/).when, /any price/);
  assert.match(part(n, /disaster/i).note.cite, /3903\(a\)\(1\)/);
});

test('the three facts are asked, none is answered by the search, and nothing goes along before an answer', () => {
  for (const q of ['retail theft $140', 'retail theft firearm $100', '3929', 'retail theft 1st offense $100']) {
    const n = see(q);
    assert.deepEqual(
      n.asks.map(a => [a.key, a.value]).filter(([k]) => k !== 'price'),
      [
        ['taken', ''],
        ['nth', ''],
      ],
      q,
    );
    assert.deepEqual(n.facts, {}, q);
    for (const e of lines(n)) assert.deepEqual(goesAlong(n.facts, e), {}, q);
  }
  /* The amount that was typed is asked about as well. Without one there is nothing to confirm. */
  const price = q => see(q).asks.find(a => a.key === 'price');
  assert.match(price('retail theft $140').label, /^Is \$140 the total price\?$/);
  assert.match(price('shoplifting 120').label, /\$120/);
  assert.match(price('retail theft $1,000.01').label, /\$1,000\.01/);
  for (const q of ['3929', 'retail theft', 'retail theft under $150', 'retail theft $100 to $200'])
    assert.equal(price(q), undefined, q);
});

test('$149.99, $150, $1,000 and $1,000.01 fall on the right side, and the boundary is explained', () => {
  const at = q => steps(see(q));
  assert.deepEqual(at('retail theft $149.99'), [SUMMARY, SECOND, FELONY, THIRD, DISASTER]);
  assert.deepEqual(at('retail theft $150'), [MIDDLE, FELONY, THIRD, DISASTER]);
  assert.deepEqual(at('retail theft $1000'), [MIDDLE, FELONY, THIRD, DISASTER]);
  assert.deepEqual(at('retail theft $1000.01'), [FELONY, THIRD, DISASTER]);
  /* Exactly $1,000 stays on the lower side, and the page says why. */
  const even = see('retail theft $1000');
  assert.match(even.parts[0].when, /^First or second offense, \$150 to \$1,000$/);
  assert.match(even.parts[0].note.text, /Exactly \$1,000 is not more than \$1,000/);
  assert.match(part(even, /firearm/).when, /^If a firearm or a motor vehicle was taken$/);
  /* One cent more: the misdemeanor lines are out, and the page says that and why. */
  const more = see('retail theft $1000.01').parts[0];
  assert.match(more.when, /^More than \$1,000$/);
  assert.match(more.note.text, /third-degree felony/);
  assert.match(more.note.text, /first-degree misdemeanor/);
  assert.match(more.note.cite, /3929\(b\)\(1\)/);
});

test('a typed firearm or vehicle only orders the list: both readings stay, and what was taken is asked', () => {
  for (const [q, thing, rest] of [
    ['retail theft firearm $500', 'a firearm', [MIDDLE, THIRD, DISASTER]],
    ['retail theft motor vehicle $800', 'a motor vehicle', [MIDDLE, THIRD, DISASTER]],
    ['retail theft firearm $100', 'a firearm', [SUMMARY, SECOND, THIRD, DISASTER]],
    ['retail theft firearm', 'a firearm', [SUMMARY, SECOND, MIDDLE, THIRD, DISASTER]],
    ['shoplifting gun', 'a firearm', [SUMMARY, SECOND, MIDDLE, THIRD, DISASTER]],
    ['3929 firearm', 'a firearm', [SUMMARY, SECOND, MIDDLE, THIRD, DISASTER]],
  ]) {
    const n = see(q);
    assert.deepEqual(steps(n), [FELONY, ...rest], q);
    assert.match(n.parts[0].when, new RegExp('^If ' + thing + ' was taken'), q);
    assert.equal(n.parts[0].ask, true, q);
    assert.match(n.parts[1].when, /^Other merchandise: /, q);
    assert.equal(n.asks.find(a => a.key === 'taken').value, '', q);
    assert.deepEqual(n.facts, {}, q);
  }
  /* With no price the same line also covers more than $1,000, and its heading says both. */
  assert.match(
    see('retail theft firearm').parts[0].when,
    /^If a firearm was taken, or the price is more than \$1,000$/,
  );
});

test('an answer leaves the lines it fits, and goes along only to a line that asks for it', () => {
  const gun = see('retail theft firearm $100', { taken: 'firearm' });
  assert.deepEqual(steps(gun), [FELONY, THIRD, DISASTER]);
  assert.deepEqual(gun.facts, { retailKind: 'firearm' });
  assert.deepEqual(goesAlong(gun.facts, M.entry(FELONY)), { retailKind: 'firearm' });
  const plain = see('retail theft $140', { taken: 'ordinary', nth: '1' });
  assert.deepEqual(steps(plain), [SUMMARY, DISASTER]);
  assert.equal(plain.lead, '', 'the history and the merchandise have their answers');
  const own = lines(plain)[0];
  assert.deepEqual(goesAlong(plain.facts, own), { retailKind: 'ordinary', retailOffense: '1' });
  /* The price goes along once someone says that it is the price. */
  const sure = see('retail theft $140', { taken: 'ordinary', nth: '1', price: 'yes' });
  assert.deepEqual(goesAlong(sure.facts, own), { retailKind: 'ordinary', retailOffense: '1', retailValue: '140' });
  assert.equal(part(sure, /^First/).when, 'First offense, under $150');
  assert.ok(!part(sure, /^First/).ask);
  /* The listed second offense asks neither for the price nor for the number. */
  assert.deepEqual(goesAlong(see('retail theft $140', { nth: '2', price: 'yes' }).facts, M.entry(SECOND)), {});
  /* “It is not the price”: every step is open again. */
  assert.deepEqual(steps(see('retail theft $140', { price: 'no' })), ALL);
  assert.deepEqual(see('retail theft $140', { price: 'no' }).facts, {});
});

test('the words of the search give way to an answer, and no answer empties the list', () => {
  assert.deepEqual(steps(see('retail theft 2nd $100')), [SECOND, FELONY, DISASTER]);
  assert.deepEqual(steps(see('retail theft 1st offense $100')), [SUMMARY, FELONY, DISASTER]);
  /* A third offense leads with the line that names it, unless the price or the property makes it a felony anyway. */
  assert.deepEqual(steps(see('retail theft third')), [THIRD, FELONY, DISASTER]);
  assert.deepEqual(steps(see('retail theft third offense $8,000')), [FELONY, THIRD, DISASTER]);
  assert.deepEqual(steps(see('retail theft third offense gun')), [FELONY, THIRD, DISASTER]);
  assert.deepEqual(steps(see('retail theft third', { taken: 'vehicle' })), [FELONY, THIRD, DISASTER]);
  assert.deepEqual(steps(see('retail theft 1st offense $100', { taken: 'firearm' })), [FELONY, DISASTER]);
  assert.deepEqual(steps(see('retail theft 1st offense $100', { nth: '3' })), [THIRD, FELONY, DISASTER]);
  for (const q of ['retail theft', '3929', 'retail theft $140', 'retail theft firearm $500', 'retail theft m1 $100'])
    for (const taken of ['', 'ordinary', 'firearm', 'vehicle'])
      for (const nth of ['', '1', '2', 'ard', '3'])
        for (const price of ['', 'yes', 'no'])
          assert.ok(
            lines(see(q, { taken, nth, price })).some(e => SHELF.test(e.cite)),
            [q, taken, nth, price].join(' '),
          );
});

test('the list offers exactly the grades that the charge itself would work out from the same answers', () => {
  const CLS = { [SUMMARY]: 'Summary', [SECOND]: 'M-2', [MIDDLE]: 'M-1', [FELONY]: 'F-3', [THIRD]: 'F-3' };
  for (const cents of ['', '140', '149.99', '150', '1000', '1000.01'])
    for (const taken of ['', 'ordinary', 'firearm', 'vehicle'])
      for (const nth of ['', '1', '2', 'ard', '3']) {
        const n = see('retail theft' + (cents && ' $' + cents), { taken, nth, price: cents && 'yes' }),
          offered = [...new Set(steps(n).flatMap(id => CLS[id] || []))].sort(),
          facts = { retailValue: cents, retailOffense: nth, retailKind: taken },
          v = M.caseView(caseOf([charge(0, facts, { spec: { own: 'retail-theft-summary' } })]), 'charged').views[0],
          grade = b => b.row?.grade || b.grade,
          worked = [
            ...new Set([v.row.grade, ...(v.info.branches || []).filter(b => b.family === 'grade').map(grade)]),
          ].sort();
        assert.deepEqual(offered, worked, JSON.stringify(facts));
      }
});

test('every act under (a) keeps its lines, each once, and the rest of the statute stands last', () => {
  const n = see('retail theft'),
    l = lines(n);
  assert.equal(new Set(l.map(e => e.id)).size, l.length);
  assert.equal(l.filter(e => SHELF.test(e.cite) && !e.own).length, 25, 'five acts with five lines each');
  const last = n.parts.at(-1);
  assert.equal(last.when, 'Other retail theft offenses');
  assert.deepEqual([...new Set(of(last).map(e => e.cite))].sort(), [
    '18 Pa.C.S. § 3929.2(a)',
    '18 Pa.C.S. § 3929.3(a)',
  ]);
  /* A search that names one act shows that act, with the summary offense, which covers every act. */
  const act = see('3929(a)(2)');
  assert.deepEqual(
    [
      ...new Set(
        lines(act)
          .filter(e => !e.own)
          .map(e => e.cite),
      ),
    ],
    ['18 Pa.C.S. § 3929(a)(2)'],
  );
  assert.equal(lines(act)[0].id, SUMMARY);
  assert.match(act.parts[0].note.text, /every act under § 3929\(a\)/);
});

test('searches for other thefts are left as they were', () => {
  for (const q of [
    'theft of firearm',
    'organized retail theft',
    'library theft',
    '3929.3',
    'theft',
    'burglary',
    '3921',
  ]) {
    const n = see(q);
    assert.equal(n.lead, '', q);
    assert.ok(!n.asks.some(a => ['taken', 'nth', 'price'].includes(a.key)), q);
  }
});

test('a DUI search says that a line is only a candidate until the earlier record and the passenger are known', () => {
  const LEAD = 'Select a candidate. Confirm the prior and passenger facts before using a sentence.';
  assert.equal(see('dui second').lead, LEAD);
  assert.equal(see('dui second', { kind: 'Highest' }).lead, LEAD);
  assert.equal(see('dui second', { kind: 'Highest', child: 'no', past: 'conviction' }).lead, '');
  assert.equal(see('dui 1st offense').lead, LEAD);
  for (const q of ['dui', '3802(c)', 'dui refusal']) assert.equal(see(q).lead, LEAD, q);
  for (const q of ['burglary', '1543', 'pwid', 'homicide by vehicle while dui']) assert.equal(see(q).lead, '', q);
});

test('nothing in the words of the search is a legal conclusion', () => {
  for (const q of ['retail theft', 'retail theft $1000', 'retail theft $1000.01', 'retail theft firearm $500'])
    for (const p of see(q).parts) {
      const said = flat([p.when, p.note?.text].filter(Boolean).join(' '));
      assert.doesNotMatch(said, /you should|guarantee|—/i, q);
      assert.ok(said.length < 420, q + ': ' + said);
    }
});
