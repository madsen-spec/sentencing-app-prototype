/* Item 9, missing charges and changed effective dates [M01 to M06, U03, U06, U07]: ordinary summary harassment, underage alcohol, careless driving, open containers and unlawful towing; the wider duty of a mandated reporter from January 20, 2027; the Child Victim Recovery Fee; and the records rule of December 26, 2026.
   The expected values come from the statutes and acts, read at the General Assembly's site on December 27, 2026, never from the app:
   - 18 Pa.C.S. § 2709(c)(1): harassment under (a)(1) to (3) is a summary offense, under (a)(4) to (7) a third-degree misdemeanor. (c)(3): one degree higher if the person “has previously violated an order issued under 23 Pa.C.S. § 6108” involving the same victim, family or household member. § 1105: 90 days. § 1101(7): $300.
   - 18 Pa.C.S. § 6308(b): $500 for the first violation, $1,000 for each later one. (c): one disposition before judgment, which counts as a violation. § 6308.1: immunity. § 6310.4 was repealed. § 9122(a)(3): expungement at 21.
   - 75 Pa.C.S. § 3714(a) to (c); § 6502(a): $25 where no other penalty is set, with no jail term. § 3714(b): $500, (c): $250. § 1535(a): 3 points for § 3714(a). § 1532(b)(1): six months for (b), (b)(5): three months for (c). § 1603: a serious traffic violation where an accident brings a death.
   - 75 Pa.C.S. § 3809: a summary offense that § 1542(b)(1.1) leaves out of the habitual-offender list.
   - 18 Pa.C.S. § 7332(d): $750 and $1,500 for (a), $2,500 and $5,000 for (b) and (c), impoundment on a third violation of (b) or (c). Act 46 of 2026, approved July 20, 2026, takes effect in 150 days: December 17, 2026.
   - Act 87 of 2026, approved October 22, 2026, takes effect in 90 days: January 20, 2027. It adds 23 Pa.C.S. § 6311(e) and does not touch §§ 6344 and 6344.3. Act 84 of 2026, §§ 2, 3. */
import { readFileSync } from 'node:fs';
import {
  test,
  assert,
  server,
  M,
  rules,
  charge,
  caseOf,
  done,
  flat,
  strings,
  everywhere,
  nowhere,
} from './review/kit.mjs';
test.after(done);
const Find = await server.ssrLoadModule('/src/app/find.js'),
  Cur = await server.ssrLoadModule('/src/engine/currency.mjs'),
  App = await server.ssrLoadModule('/src/app/currency.js'),
  Paper = await server.ssrLoadModule('/src/app/paper.js'),
  Asks = await server.ssrLoadModule('/src/app/questions.js');
const json = p => JSON.parse(readFileSync(new URL('../' + p, import.meta.url), 'utf8')),
  own = (key, facts = {}) => charge(0, facts, { spec: { own: key } }),
  search = q => Find.find(q),
  found = q => search(q).results.map(r => r.e.id),
  groups = q => search(q).groups.map(g => [g.cite, g.items.map(e => e.id)]),
  one = (c, o = {}) => M.caseView(caseOf([c], o)),
  first = (c, o) => one(c, o).views[0],
  ids = (c, o) => first(c, o).consequences.map(m => m.rule.id),
  rule = (c, id, o) => first(c, o).consequences.find(m => m.rule.id === id),
  by = id => rules.find(r => r.id === id),
  notes = c => flat(strings(M.notesFor(first(c))).join(' ')),
  needs = m => flat(M.needsOf(m)),
  words = r => flat([r.title, r.text, r.needs, r.relief, r.duration].filter(Boolean).join(' | '));
const CONTACT = 129, // the listed line of § 2709(a)(1), for a person who violated an order before
  ORDINARY = ['harassment-contact', 'harassment-following', 'harassment-conduct'],
  TOWING = ['terms', 'scene', 'keeping'].flatMap(k => ['first', 'repeat'].map(s => `towing-${k}-${s}`));

/* ---- M01: harassment ---- */
test('M01: a search for § 2709(a)(1), (2) or (3) names the ordinary summary offense before the raised misdemeanor', () => {
  for (const [n, line] of [
    [1, 129],
    [2, 130],
    [3, 131],
  ]) {
    const [g, ...more] = groups(`2709(a)(${n})`);
    assert.deepEqual(more, []);
    assert.deepEqual(g, [`18 Pa.C.S. § 2709(a)(${n})`, ['own:' + ORDINARY[n - 1], line]]);
  }
  for (const q of ['2709', 'harassment'])
    for (const [cite, items] of groups(q).slice(0, 3))
      assert.match(String(items[0]), /^own:harassment-/, `${q}: ${cite} opens with the raised line`);
});
test('M01: “harassment summary” finds the three ordinary lines, and a listed paragraph is not mixed with them', () => {
  for (const q of ['harassment summary', 'summary harassment'])
    assert.deepEqual(
      found(q),
      ORDINARY.map(k => 'own:' + k),
      q,
    );
  assert.deepEqual(found('2709(a)(4)'), [132], '§ 2709(c)(2) makes (a)(4) a misdemeanor');
  assert.ok(!found('cyber harassment').some(id => /^own:/.test(id)));
  assert.ok(!found('harassment m3').some(id => /^own:/.test(id)), 'a search with a grade keeps to it');
});
test('M01: ordinary harassment is a summary offense: up to 90 days and $300, with no score and no range', async () => {
  for (const key of ORDINARY) {
    const v = first(own(key, { priorOrder: 'no' }));
    assert.deepEqual([v.row.grade, v.max, v.fine, v.row.ogs], ['Summary', '90 days', 'Up to $300', ''], key);
    assert.equal(v.range, null, key);
  }
  const said = await everywhere(caseOf([own('harassment-contact', { priorOrder: 'no' })]));
  nowhere(said, /third-degree misdemeanor is up to|1 year/, 'the raised grade is ruled out');
});
test('M01: only an earlier violation of a § 6108 order raises it, and a blank keeps both grades open', () => {
  const raised = first(own('harassment-contact', { priorOrder: 'yes' })),
    listed = first(charge(CONTACT, { priorOrder: 'yes' }));
  for (const v of [raised, listed]) {
    assert.deepEqual([v.row.grade, v.row.ogs, v.max], ['M-3', '5', '1 year']);
    assert.ok(v.range);
  }
  const down = first(charge(CONTACT, { priorOrder: 'no' }));
  assert.deepEqual(
    [down.row.grade, down.max, down.range],
    ['Summary', '90 days', null],
    'the listed line needs the fact',
  );
  for (const [c, shown, other] of [
    [own('harassment-contact'), '90 days', '1 year'],
    [charge(CONTACT), '1 year', '90 days'],
  ]) {
    const x = first(c),
      also = M.altsOf(x.solo, 'maximum').map(M.altText).join(' | ');
    assert.equal(x.max, shown);
    assert.match(flat(also), new RegExp(other), 'the other grade stands beside it');
    assert.match(
      flat(strings([M.conditionsOf(x), x.min.notes, M.altsOf(x.solo, 'maximum')]).join(' | ')),
      /previously violated an order issued under 23 Pa\.C\.S\. § 6108/,
    );
  }
});
test('M01: the question asks for an earlier violation, not for an order in force', () => {
  const q = Asks.COUNT.priorOrder;
  assert.match(q.label, /already violated a § 6108 protection order/);
  assert.match(q.why, /An order that is only in force does not count\./);
  assert.match(notes(charge(CONTACT)), /ordinarily a summary offense/);
});
test('M01: the client reads both grades of harassment in plain words', async () => {
  const said = (await everywhere(caseOf([own('harassment-contact')]))).client;
  assert.match(said, /you had already broken a protection order/);
  assert.doesNotMatch(said, /§ 6108/);
});
test('M01: a gun ban after a summary harassment conviction is an open question, never a settled one', () => {
  const m = rule(own('harassment-contact', { priorOrder: 'no' }), 'fa-fed-g9-summary');
  assert.equal(m.status, 'review');
  assert.match(m.rule.text, /not as a misdemeanor/);
  assert.match(m.rule.text, /No decision was found/);
  assert.ok(
    !ids(own('harassment-following', { priorOrder: 'no' })).includes('fa-fed-g9-summary'),
    '(a)(2) has no force',
  );
  const guns = first(own('harassment-contact', { priorOrder: 'no' })).consequences.filter(
    x => x.rule.area === 'firearms',
  );
  assert.deepEqual(
    guns.map(x => x.status),
    ['review'],
  );
  /* The raised misdemeanor keeps the rule it had. */
  assert.equal(rule(charge(CONTACT, { priorOrder: 'yes' }), 'fa-fed-g9-review').status, 'review');
});

/* ---- M02, M03: underage alcohol ---- */
test('M02: the bare number 6308 shows both titles and says so, Title 18 first', () => {
  const r = search('6308');
  assert.deepEqual(r.titles, ['18', '75']);
  assert.deepEqual(
    r.groups.map(g => g.cite),
    ['18 Pa.C.S. § 6308(a)', '75 Pa.C.S. § 6308(d)'],
  );
  assert.ok(r.groups[1].items.every(e => e.id === 2679));
  /* The other two numbers that two titles share. */
  for (const n of ['5502', '5507']) assert.deepEqual(search(n).titles, ['18', '30'], n);
  assert.equal(search('5503').titles, undefined);
});
test('M02: with the title typed only that title is shown', () => {
  for (const q of ['18 Pa.C.S. § 6308', '18 6308', 'title 18 section 6308(a)'])
    assert.deepEqual(found(q), ['own:underage-alcohol-first', 'own:underage-alcohol-repeat'], q);
  assert.deepEqual(found('75 Pa.C.S. § 6308(d)'), [2679]);
  assert.equal(search('75 Pa.C.S. § 6308').titles, undefined);
});
test('M02: underage alcohol is a summary offense: $500 the first time, $1,000 after that, 90 days, no score', () => {
  for (const [step, fine] of [
    ['first', 'Up to $500'],
    ['repeat', 'Up to $1,000'],
  ]) {
    const v = first(own('underage-alcohol-' + step));
    assert.deepEqual([v.row.grade, v.max, v.fine, v.row.ogs, v.range], ['Summary', '90 days', fine, '', null]);
  }
  for (const q of ['underage drinking', 'minor in possession', 'underage possession of alcohol'])
    assert.ok(found(q).includes('own:underage-alcohol-first'), q);
  for (const q of ['furnishing alcohol to minors', 'dui under 21', 'false id'])
    assert.ok(!found(q).includes('own:underage-alcohol-first'), q + ' is another offense');
});
test('M03: before a plea: immunity for a call for help, a disposition before judgment, and a petition at 21', () => {
  const v = first(own('underage-alcohol-first')),
    m = id => v.consequences.find(x => x.rule.id === id);
  for (const id of ['underage-safe-harbor', 'underage-alternative', 'rc-underage-expunge'])
    assert.equal(m(id).status, 'depends', id);
  /* § 6308.1(b): reasonable belief, first to report, a name, and staying. (c): the police knew independently. */
  assert.match(needs(m('underage-safe-harbor')), /reasonably believed.*first to report.*gave a name.*stayed/);
  assert.match(m('underage-safe-harbor').rule.text, /The person who needed the help is covered too/);
  assert.match(m('underage-safe-harbor').rule.text, /already knew from another source/);
  /* § 6308(c): once, and it counts. */
  assert.match(m('underage-alternative').rule.text, /open once/);
  assert.match(m('underage-alternative').rule.text, /counts as a violation if there is a later one/);
  /* § 9122(a)(3): 18 or older then, 21 or older now, every term met, by petition to Common Pleas in the county of conviction. */
  assert.match(needs(m('rc-underage-expunge')), /at least 18 on the day of the violation, is now at least 21/);
  assert.match(m('rc-underage-expunge').rule.text, /court of common pleas in the county of the conviction/);
  assert.match(m('rc-underage-expunge').rule.text, /does not happen by itself/);
});
test('M03: no license suspension comes with underage alcohol, because § 6310.4 was repealed', async () => {
  const c = own('underage-alcohol-repeat');
  assert.deepEqual(
    first(c).consequences.filter(m => m.rule.area === 'driving'),
    [],
  );
  assert.match(notes(c), /No license suspension comes with it\. Section 6310\.4/);
  nowhere(
    { client: (await everywhere(caseOf([c]))).client },
    /license is suspended/,
    'the client hears of no suspension',
  );
});

/* ---- M04: careless driving ---- */
test('M04: careless driving has three branches with fines of $25, $500 and $250, and no jail term', () => {
  assert.deepEqual(found('3714'), [
    'own:careless-driving',
    'own:careless-driving-death',
    'own:careless-driving-injury',
  ]);
  assert.deepEqual(found('careless driving'), found('3714'));
  for (const [key, fine] of [
    ['careless-driving', '$25'],
    ['careless-driving-death', '$500'],
    ['careless-driving-injury', '$250'],
  ]) {
    const v = first(own(key));
    assert.deepEqual(
      [v.row.grade, v.max, v.fine, v.row.ogs, v.range],
      ['Summary', 'No jail term', fine, '', null],
      key,
    );
  }
});
test('M04: 3 points for the ordinary offense, 6 months for a death, 3 months for a serious injury, and never two of them', () => {
  const has = key => ids(own(key)).filter(id => /^(?:lic|cdl)-/.test(id));
  assert.deepEqual(has('careless-driving'), ['lic-careless-points']);
  assert.deepEqual(has('careless-driving-death').sort(), ['cdl-serious-fatal', 'lic-careless-death']);
  assert.deepEqual(has('careless-driving-injury'), ['lic-careless-injury']);
  /* § 1535(b): none if another conviction from the same time and place is assigned points. */
  const m = rule(own('careless-driving'), 'lic-careless-points');
  assert.equal(m.status, 'depends');
  assert.match(needs(m), /no other conviction from the same time and place is assigned points/);
  assert.match(rule(own('careless-driving-death'), 'lic-careless-death').rule.duration, /^6 months$/);
  assert.match(rule(own('careless-driving-injury'), 'lic-careless-injury').rule.duration, /^3 months$/);
});
test('M04: two convictions for careless driving with a death bring two terms', () => {
  const v = one(own('careless-driving-death')),
    two = M.caseView(caseOf([own('careless-driving-death'), own('careless-driving-death')])),
    at = x => x.consequences.find(m => m.rule.id === 'lic-careless-death');
  assert.equal(at(v).ids.length, 1);
  assert.equal(at(two).ids.length, 2);
  assert.ok(by('lic-careless-death').stacks, '§ 1532(b): the suspension follows each certified conviction');
});

/* ---- M05: open containers ---- */
test('M05: 3809 finds the summary offense, and it is no DUI', async () => {
  assert.deepEqual(found('3809'), ['own:open-container']);
  assert.deepEqual(found('open container'), ['own:open-container']);
  const v = first(own('open-container'));
  assert.deepEqual([v.row.grade, v.max, v.fine, v.row.ogs, v.range], ['Summary', 'No jail term', '$25', '', null]);
  assert.deepEqual(
    v.consequences.filter(m => m.rule.area === 'driving').map(m => m.rule.id),
    [],
  );
  assert.match(notes(own('open-container')), /habitual offenders leaves § 3809 out by name/);
  nowhere(
    await everywhere(caseOf([own('open-container')])),
    /interlock|drug and alcohol assessment/,
    '§ 3809 is no DUI',
  );
});
test('M05: the omnibus table says that a summary offense gets no score', async () => {
  const { NO_SCORE } = await server.ssrLoadModule('/src/engine/omnibus.mjs');
  assert.match(NO_SCORE.text, /do not choose a score for one/);
  const r = search('3111');
  assert.ok(r.citeNoMatch && !r.results.length, 'a number that is in no list still finds nothing');
});

/* ---- M06: towing ---- */
test('M06: unlawful towing has its fines and nothing that the statute leaves out', async () => {
  assert.deepEqual(
    found('7332'),
    TOWING.map(k => 'own:' + k),
  );
  assert.deepEqual(found('towing'), found('7332'));
  for (const [key, fine] of [
    ['towing-terms-first', 'Up to $750 for each violation'],
    ['towing-terms-repeat', 'Up to $1,500'],
    ['towing-scene-first', 'Up to $2,500'],
    ['towing-scene-repeat', 'Up to $5,000'],
    ['towing-keeping-first', 'Up to $2,500'],
    ['towing-keeping-repeat', 'Up to $5,000'],
  ]) {
    const v = first(own(key));
    assert.deepEqual([v.row.grade, v.fine, v.row.ogs, v.range], ['', fine, '', null], key);
    assert.match(v.max, /names no jail term/, key);
  }
  const said = await everywhere(caseOf([own('towing-scene-first')]));
  nowhere(said, /\b(?:up to|maximum of) (?:90 days|2 years|1 year)\b/i, 'no jail term is invented');
  assert.match(notes(own('towing-scene-first')), /names no grade and no jail term/);
});
test('M06: only the rules that name § 7332 reach it, each with its own condition', () => {
  assert.deepEqual(ids(own('towing-terms-repeat')), ['imm-advice']);
  assert.deepEqual(ids(own('towing-scene-first')), ['imm-advice'], 'a first violation brings no impoundment');
  for (const key of ['towing-scene-repeat', 'towing-keeping-repeat']) {
    assert.deepEqual(ids(own(key)).sort(), ['imm-advice', 'towing-impound'], key);
    const m = rule(own(key), 'towing-impound');
    assert.equal(m.status, 'depends');
    assert.match(needs(m), /third or later violation of § 7332\(b\) or \(c\)/);
  }
});
test('a towing offense from before December 17, 2026 has no figures', () => {
  const at = d => first(own('towing-scene-first', { offenseDate: d }));
  assert.equal(at('2026-12-17').fine, 'Up to $2,500');
  const v = at('2026-12-16');
  assert.ok(v.row.none && v.row.none.closed);
  assert.match(
    flat(v.row.none.text),
    /The offense is from December 16, 2026, and the section is for offenses from December 17, 2026 on\. The section is new/,
  );
  assert.deepEqual(v.consequences, []);
  /* Approved July 20, 2026, and 150 days. */
  assert.equal(
    new Date(Date.parse('2026-07-20') + 150 * 864e5).toISOString().slice(0, 10),
    Cur.changeOf('act-46-2026').date,
  );
  /* The other new lines have no first day. */
  assert.equal(first(own('careless-driving', { offenseDate: '2025-05-01' })).fine, '$25');
});

/* ---- U06: Act 87 of 2026 ---- */
const REPORT = 'childcare-mandated-report',
  SUSPECT = [177, 178, 305, 1193];
test('U06: the card for a mandated reporter stands on hazing, intimate images and the sexual abuse of children', () => {
  for (const id of SUSPECT) {
    const m = rule(charge(id), REPORT);
    assert.ok(m, 'line ' + id);
    assert.equal(m.status, 'review');
  }
  for (const id of [1189, 98, 287]) assert.ok(!ids(charge(id)).includes(REPORT), 'line ' + id);
  const said = words(by(REPORT));
  for (const re of [
    /real or artificially generated, even if a minor made or showed it/,
    /hazing/,
    /at once/,
    /within 48 hours/,
    /tell the person in charge/,
    /Check privilege before anything is disclosed, § 6311\.1\(b\)\(2\)/,
    /not the 72-hour written notice/,
    /no founded report/,
  ])
    assert.match(said, re);
});
test('the wider duty to report goes by the day of the suspicion', () => {
  const c = Cur.changeOf('act-87-2026');
  assert.equal(c.event, 'suspicion');
  assert.equal(new Date(Date.parse('2026-10-22') + 90 * 864e5).toISOString().slice(0, 10), c.date);
  /* The engine: a blank is unknown, whatever the offense date is. */
  assert.equal(Cur.judge(c, { offense: '2027-03-01' }).state, 'date');
  assert.equal(Cur.judge(c, { offense: '2027-03-01', suspicion: '2027-01-19' }).state, 'review');
  assert.equal(Cur.judge(c, { offense: '2026-03-01', suspicion: '2027-01-20' }).state, 'ahead');
  /* The case. */
  const at = suspicion =>
    rule(charge(1193, { offenseDate: '2026-11-02' }), REPORT, { dates: { ...(suspicion && { suspicion }) } });
  assert.equal(at('').change, undefined, 'the card states both sides by itself');
  assert.match(
    flat(at('2027-01-19').change.text),
    /changes on January 20, 2027, by the day of the suspicion\. The act does not say what applies to a suspicion that goes on after that day/,
  );
  assert.match(flat(at('2027-01-20').change.text), /This is the text for a suspicion from January 20, 2027 on/);
});
test('U06: Act 87 changes nothing for a founded report or for corruption of minors', () => {
  const c = Cur.changeOf('act-87-2026');
  assert.deepEqual(c.lines, []);
  assert.deepEqual(c.rules, [REPORT]);
  /* These offenses are of January 2027. A day that is still to come is no day of an offense, so today stands after them here. */
  const since = { now: '2027-01-21T09:00' };
  for (const id of ['civ-custody-founded-report', 'childcare-founded-report', 'educator-founded-report'])
    for (const d of ['2027-01-19', '2027-01-20']) {
      const m = one(charge(1189, { offenseDate: d }), since).consequences.find(x => x.rule.id === id);
      if (m) assert.equal(m.change, undefined, `${id} on ${d}`);
    }
  /* The figures of the line no longer close on that day. */
  const v = first(charge(1189, { offenseDate: '2027-01-20' }), since);
  assert.ok(!v.row.none);
  assert.ok(v.range);
});
test('U06: the day of the suspicion is asked only of a person who works with children', () => {
  const asked = profile => {
    const s = caseOf([charge(1193, { offenseDate: '2026-11-02' })], { profile });
    return Paper.openDays(s, M.caseView(s)).map(k => k.event);
  };
  assert.ok(asked({ children: true }).includes('suspicion'));
  assert.ok(!asked({}).includes('suspicion'));
  assert.ok(!asked({ children: false }).includes('suspicion'));
  assert.match(Asks.SUSPICION.why, /The day of the offense, of the charge or of a report does not\./);
  const s = caseOf([charge(1193)], { profile: { children: true }, dates: { suspicion: '2027-02-30' } });
  assert.match(flat(App.oddDayNote(s, []).text), /The day of the suspicion, 2027-02-30, is not on the calendar/);
});

/* ---- U03, U07 ---- */
test('U07: the Child Victim Recovery Fee: Common Pleas, each offense, apart from a fine and behind restitution', () => {
  const said = words(by('cost-child-victim'));
  for (const re of [
    /court of common pleas/,
    /for each offense listed in § 9799\.14/,
    /\$1,000 for a felony, \$400 for a misdemeanor/,
    /\$250 each, set at acceptance, and must be paid to finish the program/,
    /apart from any fine and may not reduce restitution/,
    /April 20, 2027/,
  ])
    assert.match(said, re);
});
test('U03: treatment records need an authorization of their own, and the records rule moves no figure', () => {
  const RECORDS = /A sentencing proceeding alone is not authorization to release records\./;
  for (const id of ['dui-full-assessment', 'dui-full-assessment-high', 'tp-available'])
    assert.match(by(id).relief, RECORDS, id);
  const c = Cur.changeOf('dhs-records-2026');
  assert.match(c.what, RECORDS);
  assert.match(c.what, /was not opened/);
  assert.deepEqual([c.lines, c.rules, c.outputs], [[], [], []]);
  /* A change that no statement turns on is listed and brings no warning of its own. */
  assert.deepEqual(Cur.passedSince('2026-12-23', '2026-12-26'), ['act-18-2026']);
  assert.ok(json('rules/changes.json').changes.some(x => x.id === 'dhs-records-2026'));
});
test('the notes on what the app covers name the new charges and what towing lacks', () => {
  assert.match(
    json('rules/sentencing.json').coverage,
    /Unlawful towing, 18 Pa\.C\.S\. § 7332, in effect since December 17, 2026, is here with its fines/,
  );
  assert.match(json('rules/driving.json').coverage, /careless driving \(§ 3714\), open containers \(§ 3809\)/);
  assert.match(
    M.topicText('summary'),
    /harassment, disorderly conduct.*underage drinking, careless and reckless driving, an open container/,
  );
});
