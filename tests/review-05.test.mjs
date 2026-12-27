/* Item 5 [P05, D09, E11, U04]. The plea list follows the day of the hearing, and a check belongs to the case as it stood when it was made.
   The topics below were taken from the text of Order No. 564, 56 Pa.B. 5398, which prints the rule before and after January 1, 2027, and not from the app. */
import { mock } from 'node:test';
import { test, assert, server, M, Plea, charge, caseOf, strings, flat, done } from './review/kit.mjs';
const Checks = await server.ssrLoadModule('/src/app/checks.js'),
  H = await server.ssrLoadModule('/src/app/hearing.js');
test.after(done);

const AGG = 98, // § 2702(a)(1), F-1
  DUI = 2034, // § 3802(c), second offense, M-1
  RETAIL = 595, // § 3929(a)(1), F-3
  FIRST_DUI = 1927; // § 3802(a)(1), first offense, six months at most
const at = (hearing, plea = {}, charges = [charge(AGG), charge(DUI), charge(RETAIL)], more = {}) => {
  const { forum = '', counsel = '', written = '', ...own } = plea;
  return caseOf(charges, {
    dates: { offense: '2026-03-01', hearing, sentencing: '' },
    plea: { forum, counsel, written, charged: { ...H.blankSide(), ...own }, offer: H.blankSide() },
    ...more,
  });
};
const page = (...a) => Plea.plea(M.caseView(at(...a))),
  items = p => p.groups.flatMap(g => g.items.map(i => ({ ...i, group: g.title }))),
  words = p => flat(strings(p).join(' | ')),
  has = (p, re, cite) =>
    items(p).filter(i => re.test(flat(i.label)) && (cite === undefined || flat(i.cite) === cite)).length;

/* ---- which version ---- */
test('the day of the hearing picks the version: December 31, 2026 the old one, January 1, 2027 the new one', () => {
  assert.equal(page('2026-12-31').version.id, 'old');
  assert.equal(page('2027-01-01').version.id, 'new');
});
test('a missing or impossible day picks neither, and the page asks for it', () => {
  for (const day of ['', '2027-02-30', '2027-13-01', '01/01/2027', undefined]) {
    const p = page(day);
    assert.equal(p.version, undefined, String(day));
    assert.equal(p.groups.length, 0, String(day));
    assert.match(p.ask, /Enter the date of the plea hearing/);
  }
});
test('the clock of the device, the offense date and the sentencing date do not matter', () => {
  for (const now of ['2025-01-01', '2026-12-31', '2027-06-01']) {
    mock.timers.enable({ apis: ['Date'], now: new Date(now + 'T12:00:00Z') });
    try {
      assert.equal(page('2026-12-31').version.id, 'old', now);
      assert.equal(page('2027-01-01').version.id, 'new', now);
      assert.equal(page('').version, undefined, now);
    } finally {
      mock.timers.reset();
    }
  }
  const late = at('2026-12-31');
  late.dates.sentencing = '2027-02-01';
  assert.equal(Plea.plea(M.caseView(late)).version.id, 'old');
});
test('each version cites itself: the old rule in the Bulletin that still prints it, the new one in the Code', () => {
  const o = page('2026-12-31').version,
    n = page('2027-01-01').version;
  assert.match(o.cite, /Comment, as in force through December 31, 2026/);
  assert.match(o.url, /56-33\/1155\.html$/);
  assert.match(n.cite, /as amended effective January 1, 2027/);
  assert.match(n.url, /234\/chapter5\/s590\.html$/);
});

/* ---- the rule through December 31, 2026, with its Comment ---- */
test('old rule: each inquiry of the rule and its Comment stands on its own line', () => {
  const p = page('2026-12-31');
  for (const [re, cite, n] of [
    [/voluntary and understanding/, '(A)(3)', 1],
    [/^The nature of charge [123]$/, 'Comment (1)', 3],
    [/factual basis for charge [123]$/, 'Comment (2)', 3],
    [/trial by jury/, 'Comment (3)', 1],
    [/Presumed innocent until found guilty/, 'Comment (4)', 1],
    [/range of sentences and fines/, 'Comment (5)', 3],
    [/not bound by a plea agreement unless the judge accepts/, 'Comment (6)', 1],
    [/state the terms of the agreement on the record in open court/, '(B)(1)', 1],
    [/understands and voluntarily accepts the terms/, '(B)(2)', 1],
    [/written colloquy is read, completed and signed/, 'Comment', 1],
  ])
    assert.equal(has(p, re, cite), n, `${re} under ${cite}`);
  assert.equal(has(p, /murder generally/), 0, 'no § 2502 count, so no question about the degree');
});
test('old rule: what came with the new rule is not laid to the old one', () => {
  const p = page('2026-12-31'),
    /* Since December 27, 2026 the group that the old rule does not name says so in the accepted words, A10. Before that its title was “Not in the rule until January 1, 2027”. */
    rule = p.groups.filter(g => !/case law|review existing duties/.test(g.title)),
    text = flat(strings(rule).join(' | '));
  assert.ok(
    !/Identity|Satisfaction with counsel|deportation|certif|unanimous|cross-examine|ARD/i.test(text),
    text.slice(0, 200),
  );
  const aside = p.groups.find(g => flat(g.title) === 'Earlier hearing • review existing duties');
  assert.match(flat(aside.note), /Rule 590 names these only from January 1, 2027/);
  assert.match(
    flat(strings(aside).join(' ')),
    /deportation, exclusion from admission to the United States, or denial of naturalization/,
  );
  const law = p.groups.find(g => /case law/.test(g.title));
  /* Commonwealth v. Persinger, 615 A.2d 1305 (Pa. 1992): the defendant has to be told that the sentences can run consecutively and what the total can be. Commonwealth v. Carter, 656 A.2d 463 (Pa. 1995): measured by the maximum that was stated. */
  assert.match(flat(strings(law).join(' ')), /Commonwealth v\. Persinger, 615 A\.2d 1305 \(Pa\. 1992\)/);
  assert.match(flat(strings(law).join(' ')), /Commonwealth v\. Carter, 656 A\.2d 463 \(Pa\. 1995\)/);
  assert.match(flat(strings(law).join(' ')), /The sentences can run one after another/);
  assert.match(flat(strings(law).join(' ')), /32 years/, '20 + 5 + 7 years');
});

/* ---- the rule from January 1, 2027 ---- */
test('new rule, (a)(3)(ii): what is asked with the judge present', () => {
  const p = page('2027-01-01'),
    g = p.groups.find(x => /judge present/.test(x.title));
  assert.equal(g.cite, '(a)(3)(ii)');
  const inside = { groups: [g] };
  for (const [re, cite, n] of [
    [/^Identity$/, '(A)', 1],
    [/Capacity to comprehend and communicate/, '(B)', 1],
    [/Satisfaction with counsel/, '(C)', 1],
    [/factual basis for charge [123]$/, '(D)', 3],
    [/nature and elements of charge [123]$/, '(E)(I)', 3],
    [/range of sentences, with fines/, '(E)(I)', 3],
    [/Maximum aggregate sentence/, '(E)(I)', 1],
    [/mandatory sentence/, '(E)(I)', 1],
    [/Immigration warning, given to every defendant/, '(E)(III)', 1],
  ])
    assert.equal(has(inside, re, cite), n, `${re} under ${cite}`);
  const agg = items(inside).find(i => /aggregate/.test(i.label));
  assert.match(flat(agg.value.join(' ')), /32 years/);
});
test('new rule, (a)(3)(iii): every right, the limit on appeal and the loss of diversion each have a line', () => {
  const p = page('2027-01-01'),
    g = { groups: p.groups.filter(x => x.cite === '(a)(3)(iii)') };
  for (const [re, cite] of [
    [/right to counsel/, '(A)'],
    [/right to a trial$/, '(B)'],
    [/file and litigate pretrial motions/, '(B)'],
    [/right to testify/, '(B)'],
    [/cross-examine witnesses/, '(B)'],
    [/call witnesses/, '(B)'],
    [/jury of 12, and a part in choosing it/, '(C)'],
    [/unanimous verdict/, '(D)'],
    [/Presumed innocent unless proven guilty beyond a reasonable doubt/, '(E)'],
    [/legality of the sentence, the voluntariness of the plea and the jurisdiction of the court/, '(F)'],
    [/rules out ARD and may rule out other diversion/, '(G)'],
  ])
    assert.equal(has(g, re, cite), 1, `${re} under ${cite}`);
  assert.match(words(g), /list of rights is not complete/);
  assert.match(words(g), /Commonwealth v\. Harris, 2026 PA Super 24/);
});
test('new rule: the finding, both certifications, the signed paper, the terms and the two separate questions', () => {
  const p = page('2027-01-01');
  for (const [re, cite] of [
    [/finds, on the record, that the plea is knowing, intelligent and voluntary/, '(a)(3)(i)'],
    [/No promise outside the plea agreement and no coercion/, 'Comment'],
    [/certifies the opportunity to discuss the case/, '(iv)'],
    [/certifies that every item under \(ii\)\(E\) and \(iii\) was explained/, '(iv)'],
    [/written colloquy is read, completed and signed by the defendant and made part of the record/, '(v)'],
    [/state the terms of the agreement on the record in open court/, '(b)(1)'],
    [/Asked separately by the judge: the defendant understands and voluntarily accepts/, '(b)(2)'],
    [/Asked separately by the judge: the defendant understands that the judge is not bound/, '(b)(2)'],
  ])
    assert.equal(has(p, re, cite), 1, `${re} under ${cite}`);
});
test('a jury of 12 is for a charged offense over six months: exactly six is not, and a charge the offer drops still counts', () => {
  const six = [charge(FIRST_DUI)],
    twelve = p => has(p, /jury of 12/);
  assert.equal(twelve(page('2027-01-01', {}, six)), 0, 'six months at most');
  assert.equal(twelve(page('2027-01-01', {}, [charge(RETAIL)])), 1, 'seven years at most');
  const s = at('2027-01-01', {}, [charge(RETAIL), charge(FIRST_DUI)]);
  s.offer = [{ ...charge(FIRST_DUI), uid: 'o1' }];
  s.side = 'offer';
  assert.equal(
    twelve(Plea.plea(M.caseView(s))),
    1,
    'the offer keeps only the six-month charge, the information had more',
  );
});

/* ---- what is known about the plea ---- */
test('murder generally: asked with a § 2502 count, shown on yes or unknown, left out on no', () => {
  const murder = [charge(M.getIndex().list.find(e => /^18 Pa\.C\.S\. § 2502/.test(e.cite) && !e.removed).id)];
  for (const day of ['2026-12-31', '2027-01-01']) {
    assert.equal(has(page(day, { murder: 'yes' }, murder), /murder generally/), 1, day);
    assert.equal(has(page(day, {}, murder), /murder generally/), 1, day);
    assert.match(words(page(day, {}, murder)), /Only if the plea is to murder generally/, day);
    assert.equal(has(page(day, { murder: 'no' }, murder), /murder generally/), 0, day);
  }
});
test('the terms are the ones that were entered, and a blank says so', () => {
  for (const day of ['2026-12-31', '2027-01-01']) {
    assert.match(
      words(page(day, { agreement: 'yes', terms: 'Plea to counts 2 and 3, count 1 withdrawn.' })),
      /Plea to counts 2 and 3, count 1 withdrawn\./,
    );
    assert.match(words(page(day, { agreement: 'yes' })), /The terms have not been entered/);
    const none = page(day, { agreement: 'no' });
    assert.equal(has(none, /terms of the agreement|accepts the terms/), 0, day);
    assert.match(words(none), /No plea agreement entered/);
    /* The separate question never stands inside the finding on the plea itself. */
    assert.equal(has(page(day), /voluntarily accepts/), 1, day);
  }
});
test('a sealed condition needs an order, good cause and three consents, and is asked for only when there is one', () => {
  for (const day of ['2026-12-31', '2027-01-01']) {
    assert.equal(has(page(day), /in camera/), 0, day);
    const i = items(page(day, { sealed: 'yes' })).find(x => /in camera/.test(x.label));
    for (const w of [/order of the judge/, /good cause/, /the defendant, defense counsel and the prosecutor/])
      assert.match(flat(i.label), w, day);
  }
});
test('no contest needs the consent of the judge; no lawyer leaves the certificate open; a district judge has another rule', () => {
  assert.equal(has(page('2027-01-01', { kind: 'nolo' }), /judge consents to a plea of nolo contendere/, '(a)(2)'), 1);
  assert.equal(has(page('2026-12-31', { kind: 'nolo' }), /judge consents to a plea of nolo contendere/, '(A)(2)'), 1);
  assert.equal(has(page('2027-01-01'), /nolo/), 0);
  const alone = page('2027-01-01', { counsel: 'no' });
  assert.equal(has(alone, /certifies|Satisfaction with counsel/), 0);
  assert.match(words(alone), /does not say who certifies/);
  const mdj = page('2027-01-01', { forum: 'mdj' });
  assert.equal(mdj.groups.length, 0);
  assert.match(mdj.ask, /Pa\.R\.Crim\.P\. 550/);
  /* Pa.R.Crim.P. 1000(B): the general rules apply in Philadelphia Municipal Court unless Chapter 10 covers the point. */
  const pmc = page('2027-01-01', { forum: 'pmc' });
  assert.ok(pmc.groups.length > 3);
  assert.match(pmc.version.note, /1000\(B\).*Attorney review/);
  assert.doesNotMatch(page('2027-01-01', { forum: 'cp' }).version.note, /1000/);
  const spoken = page('2027-01-01', { written: 'no' });
  assert.equal(has(spoken, /written colloquy/), 0);
  assert.match(words(spoken), /each of these is asked aloud/);
});
test('the immigration warning is the same for every defendant and the page never asks about status', () => {
  const plain = page('2027-01-01'),
    s = at('2027-01-01');
  s.profile = { noncitizen: true };
  assert.deepEqual(Plea.plea(M.caseView(s)).groups, plain.groups);
  assert.match(words(plain), /The court does not ask about immigration status/);
  assert.ok(!/is (?:he|she|the defendant) a citizen|citizenship status\?/i.test(words(plain)));
});
test('a second result that a fact could bring stands beside the ordinary one, never instead of it', () => {
  const p = page('2027-01-01', {}, [charge(AGG)]),
    r = items(p)
      .find(i => /range of sentences/.test(i.label))
      .value.map(flat);
  assert.match(r[0], /Up to 20 years, the ordinary maximum\. Fine: up to \$25,000/);
  assert.ok(
    r.some(t => /50 years/.test(t) && / if /.test(t) && /§ 9714/.test(t)),
    r.join('\n'),
  );
});
test('the page never calls itself complete, and never says that a plea is valid', () => {
  for (const day of ['2026-12-31', '2027-01-01'])
    assert.ok(
      !/\bcomplete\b(?!d)(?<!not complete)|valid plea/i.test(words(page(day)).replace(/not complete/g, '')),
      day,
    );
});

/* ---- the checks ---- */
const LINES = [
  ['plea|basis', 'A factual basis for the plea'],
  ['plea|terms', 'The terms of the agreement'],
  ['plea|accepts', 'Voluntarily accepts the terms'],
];
/* Three checks on the charges as filed, with a two-count offer beside them. */
const checked = () => {
  const s = at('2026-12-31', { agreement: 'yes', terms: 'As filed.' });
  s.offer = [
    { ...charge(DUI), uid: 'o1' },
    { ...charge(RETAIL), uid: 'o2' },
  ];
  s.prs = '1';
  for (const [k, l] of LINES) Checks.mark(s, 'charged', k, l);
  return s;
};
const on = (s, side) => Object.keys(Checks.marksOf(s, side)).length;
/* A change as the store makes it: a copy, the change, then the checks are looked at again. */
const change = (s, fn) => {
  const c = structuredClone(s);
  fn(c);
  Checks.renew(c, s);
  return c;
};
test('nothing is checked until someone checks it, whatever the case holds', () => {
  const s = at('2027-01-01', { agreement: 'yes', terms: 'x' });
  Plea.plea(M.caseView(s));
  Checks.renew(s);
  assert.equal(on(s, 'charged') + on(s, 'offer'), 0);
});
test('three checks on the charges as filed are not on the offer, and are still there on the way back', () => {
  let s = checked();
  assert.equal(on(s, 'charged'), 3);
  s = change(s, c => (c.side = 'offer'));
  assert.equal(on(s, 'offer'), 0);
  s = change(s, c => (c.side = 'charged'));
  assert.equal(on(s, 'charged'), 3, 'turning the page changes nothing the checks rest on');
});
for (const [what, why, fn] of [
  ['a fact of one charge', 'facts', c => (c.charges[0].facts.dw = 'used')],
  ['the terms', 'terms', c => (c.plea.charged = { ...c.plea.charged, terms: 'New terms.', rev: 1 })],
  ['a revision with the same words', 'terms', c => (c.plea.charged = { ...c.plea.charged, rev: 5 })],
  ['a count added', 'charges', c => c.charges.push({ ...charge(DUI), uid: 'x9' })],
  ['a count removed', 'charges', c => c.charges.pop()],
  ['a count withdrawn', 'charges', c => (c.charges[1].outcome = 'withdrawn')],
  ['which drive a count came from', 'facts', c => (c.charges[1].facts.event = 'A')],
  ['another line for a count', 'charges', c => (c.charges[2].spec = { offense: 430 })],
  ['a count under a new id', 'charges', c => (c.charges[2].uid = 'other')],
  ['the hearing date', 'hearing', c => (c.dates.hearing = '2026-12-30')],
  ['the rule version', 'version', c => (c.dates.hearing = '2027-01-01')],
  ['the offense date', 'facts', c => (c.dates.offense = '2026-04-01')],
  ['the score', 'score', c => (c.prs = '2')],
  ['the score of one count', 'score', c => (c.charges[1].own = '0')],
  ['whether there is a lawyer', 'terms', c => (c.plea.counsel = 'no')],
])
  test('a change takes every check off that side, and keeps them apart: ' + what, () => {
    const before = checked(),
      s = change(before, fn);
    assert.equal(on(s, 'charged'), 0);
    const t = Checks.lastTaken(s, 'charged');
    assert.ok(t.why.includes(why), t.why.join());
    assert.deepEqual(
      t.marks,
      LINES.map(l => l[1]),
    );
    assert.equal(t.hearing, '2026-12-31', 'the hearing they were made for');
    assert.equal(on(before, 'charged'), 3, 'the case before is not touched');
    /* Saved and opened again: still off, still apart. */
    const again = JSON.parse(JSON.stringify(s));
    Checks.renew(again);
    assert.equal(on(again, 'charged'), 0);
    assert.equal(again.past.length, 1);
  });
test('what does not touch the plea leaves the checks alone: the name, the page, the terms of the other side', () => {
  for (const fn of [
    c => (c.label = 'DEMO TWO'),
    c => (c.page = 2),
    c => (c.updated = 99),
    c => (c.plea.offer = { ...c.plea.offer, terms: 'Offer terms.', rev: 1 }),
    c => c.offer.pop(),
  ])
    assert.equal(on(change(checked(), fn), 'charged'), 3, String(fn));
});
test('checks saved under one version do not come back under the other when the case is opened', () => {
  const s = checked();
  s.dates.hearing = '2027-01-01';
  Checks.renew(s); // as the store does when it reads a saved case
  assert.equal(on(s, 'charged'), 0);
  assert.ok(Checks.lastTaken(s, 'charged').why.includes('version'));
});
test('checks of the reviewed version, which said nothing about side or date, count for nothing', () => {
  const s = at('2027-01-01');
  s.said = { 'plea|basis': 1, 'plea|terms': 1, 'c1|Fine|Up to $25,000': 1 };
  Checks.renew(s);
  assert.equal(s.said, undefined);
  assert.equal(on(s, 'charged') + on(s, 'offer'), 0);
  assert.equal(s.past[0].marks.length, 3);
  assert.deepEqual(s.past[0].why, ['older']);
});
test('new words in a list take the checks off, and the wording version tells the two apart', () => {
  const s = checked();
  s.checks.charged.sign.version = Checks.print(['old', 'an earlier wording']);
  Checks.renew(s);
  assert.equal(on(s, 'charged'), 0);
});
/* The words of both lists, printed as one value. If they change, WORDING in src/app/hearing.js must change too, and then this value. */
test('the lists still have the words that go with their wording version', () => {
  const same = d =>
    page(d, { agreement: 'yes', sealed: 'yes', kind: 'nolo' }, [charge(RETAIL)]).groups.map(g => [
      g.title,
      g.cite,
      g.note,
      g.items.map(i => [i.id, i.label, i.cite]),
    ]);
  const now = [H.WORDING, Checks.print([same('2026-12-31'), same('2027-01-01')])];
  /* Changed by hand on December 27, 2026 [A10]. In the list for an earlier hearing the group that Rule 590 names only from January 1, 2027 has the accepted title and says that existing duties do not wait. Before: '2026-12-25', '2abj5vcn20v'. No other title, label, note or citation of either list changed. */
  assert.deepEqual(now, ['2026-12-27', '1tt1rsjcbeg']);
});
