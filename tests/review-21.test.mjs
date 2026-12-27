/* Item 21 [B01, D10, C01, C02, C03, C06]. A search says what it still has to know, and it never chooses a line by itself. The screens are followed in tests/review-ui/21-search.mjs.
   The figures below come from the statutes and the Commission's printed table, not from the app:
   75 Pa.C.S. § 3803(a)(1), (b)(1), (b)(4), (b)(5)(i): a second offense is an ungraded misdemeanor for general impairment and a first-degree misdemeanor for the highest rate, for drugs and for a refusal, and a passenger under 18 makes a first or second one a first-degree misdemeanor.
   75 Pa.C.S. § 3806(a), as Act 58 of 2025 wrote it, with Commonwealth v. Shifflett, 335 A.3d 1158 (Pa. 2025): ARD alone is no prior offense. § 3802(h)(1): a DUI within ten years after a completed diversion program.
   204 Pa. Code § 303a.10: § 3802(c), second offense, 9. § 3802(a)(1), second offense, 7. Cocaine, 5 to under 10 g, 10. 10 to under 50 g, 12. 50 to under 100 g, 16. Theft of movable property over $2,000 and up to $25,000, F-3, 8.
   18 Pa.C.S. § 3903(a.1), (b): over $2,000 is a felony of the third degree, and $200 to $2,000 is a first-degree misdemeanor. § 3929(b)(1)(i): a first retail theft under $150 is a summary offense. */
import { test, assert, server, M, done } from './review/kit.mjs';
test.after(done);
const { find } = await server.ssrLoadModule('/src/app/find.js'),
  Narrow = await server.ssrLoadModule('/src/app/narrow.js').catch(() => ({}));
const narrow = (q, said) => {
    assert.ok(Narrow.narrow, 'the search has no questions to ask yet');
    return Narrow.narrow(find(q), said);
  },
  words = e => (e.parent ? e.parent.desc + ' ' : '') + e.desc,
  lines = n => n.parts.flatMap(p => p.groups.flatMap(g => g.items)),
  /* “(c) M-1 9”: the subsection, the grade and the score. */
  brief = e => `${e.cite.replace(/^.*§ \d[\d.-]*/, '')} ${e.cls} ${e.ogs}`,
  asked = n => n.asks.map(a => a.key),
  minor = e => /minor occupant/.test(words(e)),
  homicide = e => /75-3735/.test(words(e)),
  text = n =>
    n.parts
      .map(p => [p.when, p.note && p.note.text, p.note && p.note.cite].filter(Boolean).join(' '))
      .join(' | ')
      .replace(/[\u2060\u200b]/g, '')
      .replace(/\u00a0/g, ' ');

test('“dui second” offers five tiers, asks nothing yet and hides nothing', () => {
  const n = narrow('dui second');
  assert.equal(n.head, 'Second DUI: choose the tier');
  assert.deepEqual(n.kinds, ['General', 'High', 'Highest', 'Drugs', 'Refusal']);
  assert.equal(n.kind, null);
  assert.deepEqual(asked(n), []);
  assert.equal(lines(n).length, find('dui second').results.length);
});
test('with a tier, the search asks about a passenger under 18 and about an earlier diversion, and keeps every line that could fit', () => {
  for (const kind of ['General', 'High', 'Highest', 'Drugs', 'Refusal']) {
    const n = narrow('dui second', { kind });
    assert.deepEqual(asked(n), ['child', 'past'], kind);
    assert.match(n.asks[0].label, /passenger under 18/, kind);
    assert.match(n.asks[1].label, /earlier DUI/, kind);
    /* Not known is the answer until someone gives another one. */
    for (const a of n.asks) {
      assert.equal(a.value, '', kind);
      assert.ok(
        a.options.some(o => o[0] === '' && o[1] === 'Not known'),
        kind,
      );
    }
    const l = lines(n);
    assert.ok(l.some(minor) && l.some(e => !minor(e)), kind + ': lines with and without a passenger');
    assert.ok(
      l.some(e => /2nd off/.test(words(e))) && l.some(e => /§ 3802\(h\)\(1\)$/.test(e.cite)),
      kind + ': lines for a conviction and for a diversion',
    );
  }
});
test('the highest rate, second offense: each answer leaves the lines the statute leaves', () => {
  const at = (child, past) => {
    const n = narrow('dui second', { kind: 'Highest', child, past });
    return [lines(n).filter(e => !homicide(e)), n];
  };
  /* No passenger, and the earlier case ended in a conviction: one line, first-degree misdemeanor, score 9. */
  const [plain] = at('no', 'conviction');
  assert.deepEqual(plain.map(brief), ['(c) M-1 9']);
  assert.match(words(plain[0]), /2nd off/);
  /* A passenger under 18: the lines that name one, the first and the second time. */
  const [child] = at('yes', 'conviction');
  assert.deepEqual(child.map(brief), ['(c) M-1 9', '(c) M-1 9']);
  assert.ok(child.every(minor));
  /* ARD alone is no prior offense. The line for a DUI after diversion fits (M-1, 9), or the first offense (ungraded, 7), and no second offense. */
  const [ard, n] = at('no', 'diversion');
  assert.deepEqual(ard.map(brief), ['(h)(1) M-1 9', '(c) M 7']);
  assert.ok(!ard.some(e => /2nd off/.test(words(e))));
  assert.match(text(n), /ARD alone is not a prior offense at sentencing/);
  assert.match(text(n), /3802\(h\)\(1\)/);
  assert.match(text(n), /3806\(a\)/);
  assert.match(text(n), /Shifflett, 335 A\.3d 1158 \(Pa\. 2025\)/);
  /* A passenger under 18 with a first offense: M-1, 7. */
  assert.deepEqual(at('yes', 'diversion')[0].map(brief), ['(h)(1) M-1 9', '(c) M-1 7']);
});
test('general impairment and a refusal, second offense', () => {
  const at = (kind, past) =>
    lines(narrow('dui second', { kind, child: 'no', past }))
      .filter(e => !homicide(e) && !/accident|damage/.test(words(e)))
      .map(brief);
  assert.deepEqual(
    at('General', 'conviction').filter(x => /^\(a\)/.test(x)),
    ['(a)(1) M 7', '(a)(2) M 7'],
  );
  assert.deepEqual(
    at('General', 'diversion').filter(x => /^\((?:a|h)\)/.test(x)),
    /* (h)(1): general impairment 7, (a)(2) 7, and 8 for a minor driver and commercial or school vehicles. */
    ['(h)(1) M 7', '(h)(1) M 7', '(h)(1) M 8', '(a)(1) M 4', '(a)(2) M 4'],
  );
  assert.deepEqual(at('Refusal', 'conviction'), ['(a)(1) M-1 9']);
  /* A refusal after a diversion was ungraded until July 19, 2026 and is a first-degree misdemeanor since. The two dates stand on the lines. */
  assert.deepEqual(at('Refusal', 'diversion'), ['(h)(1) M 9', '(h)(1) M-1 9', '(a)(1) M 7']);
});
test('an earlier conviction for homicide by vehicle while DUI has lines of its own, and they say when they fit', () => {
  const n = narrow('dui second', { kind: 'Highest', child: 'no', past: 'conviction' }),
    last = n.parts.at(-1);
  assert.match(last.when, /homicide by vehicle/i);
  assert.match(last.when, /3735/);
  assert.deepEqual(last.groups.flatMap(g => g.items).map(brief), ['(c) F-3 9']);
  assert.ok(!n.parts.slice(0, -1).some(p => p.groups.some(g => g.items.some(homicide))));
});
test('the same questions for a first and a third offense, and none where they change nothing', () => {
  const first = narrow('dui 1st offense', { kind: 'Highest', child: 'no', past: 'conviction' });
  assert.equal(narrow('dui first offense').head, 'First DUI: choose the tier');
  assert.deepEqual(asked(first), ['child', 'past']);
  assert.match(first.asks[1].label, /diversion/);
  assert.deepEqual(
    lines(first)
      .filter(e => !homicide(e))
      .map(brief),
    ['(c) M 7'],
  );
  assert.deepEqual(
    lines(narrow('dui 1st offense', { kind: 'Highest', child: 'no', past: 'diversion' }))
      .filter(e => !homicide(e))
      .map(brief),
    ['(h)(1) M-1 9', '(c) M 7'],
  );
  /* Third offense, one of the two earlier cases an ARD: a second offense, F-3 13 becomes M-1 9. */
  assert.deepEqual(
    lines(narrow('dui 3rd offense', { kind: 'Highest', child: 'no', past: 'conviction' }))
      .filter(e => !homicide(e))
      .map(brief),
    ['(c) F-3 13'],
  );
  assert.deepEqual(
    lines(narrow('dui 3rd offense', { kind: 'Highest', child: 'no', past: 'diversion' }))
      .filter(e => !homicide(e))
      .map(brief),
    ['(h)(1) M-1 9', '(c) M-1 9'],
  );
  /* The search named the passenger, so that is not asked again. */
  assert.deepEqual(asked(narrow('dui second child in car', { kind: 'High' })), ['past']);
  /* The search named the tier, so the questions stand there at once. */
  assert.deepEqual(asked(narrow('dui 2nd offense highest')), ['child', 'past']);
  /* No offense number, another crime, or lines that are already for a DUI after diversion: nothing to ask. */
  for (const q of ['dui', '3802(c)', 'dui after ard', 'burglary', 'pwid cocaine 12 grams'])
    assert.deepEqual(asked(narrow(q)), [], q);
  /* Changed by hand on December 27, 2026: “3929” used to ask nothing. The December 26 review asks for the history and for what was taken before a line of retail theft is used [C01]. */
  assert.deepEqual(asked(narrow('3929')), ['taken', 'nth']);
});
test('without an answer no line stands alone, whatever tier is chosen', () => {
  for (const q of ['dui 1st offense', 'dui second', 'dui 3rd offense', 'dui 4th offense'])
    for (const kind of ['General', 'High', 'Highest', 'Drugs', 'Refusal'])
      for (const [child, past] of [
        ['', ''],
        ['no', ''],
        ['yes', ''],
        ['', 'conviction'],
        ['', 'diversion'],
      ])
        assert.ok(lines(narrow(q, { kind, child, past })).length > 1, [q, kind, child, past].join(' '));
});
test('a line comes back with the answer that chose it, so the charge does not ask again', () => {
  const said = child => narrow('dui second', { kind: 'Highest', child, past: 'conviction' }).facts;
  assert.deepEqual(said('no'), { passenger: 'none' });
  /* Under 18 is not yet under 14, which is what the charge asks for the ARD bar. */
  assert.deepEqual(said('yes'), {});
  assert.deepEqual(said(''), {});
  assert.deepEqual(narrow('burglary').facts, {});
});
test('“pwid cocaine 12 grams” puts 10 to under 50 grams first, and the limits fall on the right side', () => {
  for (const [q, range, ogs] of [
    ['pwid cocaine 12 grams', '10-<50 g', '12'],
    ['pwid cocaine 9.99 grams', '5-<10 g', '10'],
    ['pwid cocaine 10 grams', '10-<50 g', '12'],
    ['pwid cocaine 49.99 grams', '10-<50 g', '12'],
    ['pwid cocaine 50 grams', '50-<100 g', '16'],
  ]) {
    const e = Narrow.narrow ? lines(narrow(q))[0] : find(q).results[0].e;
    assert.ok(words(e).includes(`cocaine (${range})`), `${q}: ${words(e)}`);
    assert.equal(e.ogs, ogs, q);
    assert.equal(e.cite, '35 P.S. § 780-113(a)(30)', q);
  }
});
test('“3929” shows the way to the summary offense at the top, not below 25 felony and misdemeanor lines', () => {
  for (const q of ['3929', 'retail theft', 'shoplifting']) {
    const n = narrow(q),
      own = n.own;
    assert.ok(own, q + ': no way to the summary offense');
    assert.equal(own.cls, 'Summary', q);
    assert.equal(own.cite, '18 Pa.C.S. § 3929(a)(1)', q);
    assert.match(words(own), /under \$150/, q);
    /* Changed by hand on December 27, 2026: it stood after the listed lines of its subsection. It now leads the list, once and as a question, “First offense, under $150?” [C01]. */
    assert.equal(lines(n)[0].id, own.id, q);
    assert.equal(n.parts[0].ask, true, q);
    assert.equal(lines(n).filter(e => e.id === own.id).length, 1, q);
  }
  /* § 3929(b)(1)(i) covers every act under (a), so the way is shown under another subsection as well. */
  assert.equal(narrow('3929(a)(2)').own.cls, 'Summary');
  for (const q of ['burglary', 'theft $8,000', '3921']) assert.equal(narrow(q).own, null, q);
});
test('“theft $8,000” suggests movable property, F-3, score 8, as a question', () => {
  const n = narrow('theft $8,000'),
    [maybe, rest] = n.parts;
  assert.equal(maybe.when, 'Movable property?');
  assert.deepEqual(
    maybe.groups.flatMap(g => g.items).map(e => [e.cite, e.cls, e.ogs]),
    [['18 Pa.C.S. § 3921(a)', 'F-3', '8']],
  );
  assert.match(maybe.note.text, /If movable property was taken/);
  assert.equal(rest.when, 'Other theft offenses');
  /* Nothing is lost: the suggestion and the rest are the whole result, and no line stands twice. */
  const l = lines(n).map(e => e.id);
  assert.equal(new Set(l).size, l.length);
  assert.equal(l.length, find('theft $8,000').results.length);
});
test('the suggestion follows the amount at its exact limits', () => {
  for (const [q, want] of [
    ['theft $2,000', ['M-1 6', 'M-1 7']], // $200 to $2,000, and up to $2,000 from a person or by threat
    ['theft $2,000.01', ['F-3 8']],
    ['theft $25,000', ['F-3 8']],
    ['theft $25,000.01', ['F-3 9']],
    ['theft $199.99', ['M-2 5', 'M-1 7']],
    ['stole $8000', ['F-3 8']],
  ]) {
    const [maybe] = narrow(q).parts;
    assert.equal(maybe.when, 'Movable property?', q);
    assert.deepEqual(
      maybe.groups.flatMap(g => g.items).map(e => `${e.cls} ${e.ogs}`),
      want,
      q,
    );
  }
});
test('no suggestion where the search already says what was taken or how, or names no amount', () => {
  for (const q of [
    'theft',
    'theft by deception $8,000',
    'theft of services $8,000',
    'theft of car $8,000',
    '3921(a) $8,000',
    'burglary',
  ])
    assert.ok(!narrow(q).parts.some(p => p.when), q);
  /* Changed by hand on December 27, 2026: a search for retail theft now has parts of its own, by price, number of the offense and what was taken [C01]. It still suggests no movable property. */
  assert.ok(!narrow('retail theft $8,000').parts.some(p => /Movable/.test(p.when)));
});
test('a grade chosen from the list keeps the suggestion only where it has that grade', () => {
  const at = kind => narrow('theft $8,000', { kind });
  assert.equal(at('f-3').parts[0].when, 'Movable property?');
  assert.ok(!at('f-2').parts.some(p => p.when));
  assert.ok(lines(at('f-2')).every(e => (e.grade || e.parent?.grade) === 'f-2'));
});
test('every search still shows every line that it found, once', () => {
  for (const q of [
    'dui',
    'dui second',
    '3929',
    'theft',
    'theft $8,000',
    'pwid',
    'assault',
    '1543',
    'murder',
    '30 5502',
  ]) {
    const l = lines(narrow(q)).map(e => e.id),
      want = find(q).results.map(r => r.e.id);
    assert.deepEqual([...l].sort(), [...want].sort(), q);
    assert.equal(new Set(l).size, l.length, q);
  }
});
