/* What was left of three accepted decisions of December 26, 2026: the records to ask for before a filed DUI is relied on and the separate check of the license [A03], the private questions on detention and removal that follow from the charges [A07],
   and who received a notice, whether it was in writing and what shows it [A09]. The dates and hours were worked out by hand. 8 U.S.C. §§ 1101(a)(43), (48)(B), 1226(c)(1), 1227(a)(2). 23 Pa.C.S. § 6344.3(g), (h). */
import {
  test,
  assert,
  M,
  rules,
  list,
  server,
  charge,
  caseOf,
  everywhere,
  nowhere,
  pages,
  flat,
  done,
} from './review/kit.mjs';
test.after(done);
const Imm = await server.ssrLoadModule('/src/app/immigration.js'),
  Checks = await server.ssrLoadModule('/src/app/checks.js'),
  Settle = await server.ssrLoadModule('/src/app/settle.js'),
  Merge = await server.ssrLoadModule('/src/app/merge.js');
const AGG = 98, // § 2702(a)(1)
  THEFT = 430, // § 3921(a), F-3
  DUI = 2034, // § 3802(c), second offense
  FIRST = 2031, // § 3802(c), first offense
  GUN = 1104, // § 6105(a)(1)
  DRUG = 1296, // possession, a misdemeanor
  INDECENT = 286; // § 3126(a)(1), M-2
const asks = state => Imm.asksOn(M.caseView(state)),
  named = (state, name) => asks(state).filter(q => q.name === name);

/* ---- A03: the records behind a filed DUI ---- */
const RECORDS =
  'Ask for each earlier statute and its version, the dates of the conduct and the judgment, any diversion and when it was completed, the disposition now proposed, and the PennDOT record.';
test('A03: while the earlier DUI matters are open, the lawyer’s reports list the records to ask for, once', async () => {
  for (const id of [DUI, FIRST]) {
    const said = await everywhere(caseOf([charge(id), charge(THEFT)]));
    for (const k of ['short', 'full']) {
      const t = flat(said[k]);
      assert.equal(t.split(RECORDS).length - 1, 1, `${id}, ${k}`);
      assert.match(t, /Records to ask for/, k);
    }
    for (const k of ['client', 'plea']) assert.doesNotMatch(flat(said[k]), /Records to ask for|PennDOT record/, k);
  }
  /* A case without a DUI has nothing to ask for here. */
  const other = await everywhere(caseOf([charge(THEFT)]));
  for (const k of ['short', 'full']) assert.doesNotMatch(flat(other[k]), /Records to ask for/);
});
test('A03: the list goes once the earlier matters are entered and nothing about them is open', async () => {
  const history = {
    dui: 'some',
    list: [
      {
        id: 'd1',
        kind: 'dui',
        what: 'dui',
        state: 'pa',
        seen: 'yes',
        offense: '2021-03-01',
        convicted: '2021-09-01',
        sentenced: '2021-10-01',
      },
    ],
  };
  const c = caseOf([charge(DUI)], { history, dates: { offense: '2026-10-03' } });
  assert.equal(M.duiOpen(c), false, 'the history of this example is complete');
  for (const k of ['short', 'full']) assert.doesNotMatch(flat((await pages(k, c)).join(' ')), /Records to ask for/);
});
test('A03: the lawyer reads that license, interlock and commercial license are checks of their own', async () => {
  const LEAD =
    'License suspension, ignition interlock and the commercial license are separate checks. The grade of the charge does not settle them.';
  const said = await everywhere(caseOf([charge(DUI)]));
  for (const k of ['short', 'full']) assert.ok(flat(said[k]).includes(LEAD), k);
  for (const k of ['client', 'plea']) assert.ok(!flat(said[k]).includes(LEAD), k);
});

/* ---- A07: private questions on detention and removal ---- */
test('A07: a theft asks for the ground behind detention, the section, and the term that would be ordered', () => {
  const c = caseOf([charge(THEFT), charge(AGG)]),
    [now] = named(c, 'Detention now');
  assert.deepEqual(now.ids, [1, 2], 'the theft, and the assault that can end in serious bodily injury');
  assert.match(now.text, /§ 1182\(a\)\(6\)\(A\), \(6\)\(C\) or \(7\)/);
  assert.match(now.text, /Only with one of them/);
  assert.match(now.text, /dates of the arrest, the charge and any custody/);
  const [theft] = named(c, 'The theft section');
  assert.deepEqual(theft.ids, [1]);
  assert.match(theft.text, /§ 3921\(a\)/, 'the section that is filed');
  assert.match(flat(theft.cites.map(x => x.cite).join('; ')), /§ 1101\(a\)\(43\)\(G\).*Baghdad/);
  const [term] = named(c, 'The term');
  assert.deepEqual(term.ids, [1, 2]);
  assert.match(term.text, /with any suspended part/);
  assert.match(term.text, /6 to 12 months/);
  assert.match(term.text, /The legal maximum and the guideline range are other numbers\./);
});
test('A07: each kind of charge has its own questions, and none that belongs to another', () => {
  const names = ids => asks(caseOf(ids.map(x => charge(x)))).map(q => q.name);
  const theft = names([THEFT]),
    dui = names([DUI]),
    drug = names([DRUG]),
    gun = names([GUN]);
  assert.ok(theft.includes('The theft section') && !theft.includes('The drug') && !theft.includes('The weapon'));
  assert.ok(dui.includes('The DUI record'));
  for (const n of ['Detention now', 'The theft section', 'The drug', 'The weapon', 'The term'])
    assert.ok(!dui.includes(n), n);
  assert.ok(drug.includes('The drug') && !drug.includes('The theft section'));
  assert.ok(gun.includes('The weapon'));
  /* Detention is asked about before removal. */
  const all = asks(caseOf([THEFT, DUI, GUN].map(x => charge(x))));
  assert.ok(all.findLastIndex(q => q.kind === 'Detention') < all.findIndex(q => q.kind === 'Removal'));
});
test('A07: every rule of removal or custody that turns on a fact brings a question, with an authority of that rule', () => {
  const open = rules.filter(r => r.area === 'immigration' && r.status === 'depends' && r.id !== 'imm-travel'),
    left = new Map(open.map(r => [r.id, r]));
  let seen = 0;
  for (const e of list) {
    if (!left.size) break;
    const v = M.charge(charge(e.id), '0'),
      mine = v.consequences.filter(m => left.has(m.rule.id));
    if (!mine.length) continue;
    const c = caseOf([charge(e.id)]),
      on = M.caseView(c).consequences.filter(m => m.area === 'immigration'),
      l = asks(c),
      cites = on.flatMap(m => m.rule.authority.map(a => a.cite));
    for (const q of l) for (const x of q.cites) assert.ok(cites.includes(x.cite), `${e.id}, ${q.name}: ${x.cite}`);
    for (const m of mine) {
      assert.ok(
        l.some(q => q.rules.includes(m.rule.id)),
        `${m.rule.id} on line ${e.id} brings no question`,
      );
      left.delete(m.rule.id);
      seen++;
    }
  }
  assert.ok(seen > 25, seen + ' rules were read');
  assert.deepEqual([...left.keys()], [], 'rules that no line brings');
});
test('A07: the questions are the same whatever is known about the person, and stay with the lawyer', async () => {
  const of = noncitizen =>
      caseOf([charge(THEFT), charge(DUI)], { profile: noncitizen === undefined ? {} : { noncitizen } }),
    l = [undefined, true, false].map(x => asks(of(x)));
  assert.ok(l[0].length > 3);
  assert.deepEqual(l[1], l[0]);
  assert.deepEqual(l[2], l[0]);
  for (const x of [undefined, true, false]) {
    const said = await everywhere(of(x)),
      full = flat(said.full);
    assert.match(full, /Ask in private about these charges/);
    for (const q of l[0]) assert.ok(full.includes(flat(q.text)), q.name);
    for (const k of ['client', 'plea', 'short'])
      assert.doesNotMatch(flat(said[k]), /Ask in private about these charges|how and when the person entered/, k);
    /* Nothing says what was answered. */
    nowhere(
      { full: said.full },
      /(?:person|client|defendant) is (?:not )?a (?:U\.S\. )?citizen\b(?! and leaves)/,
      'an answer in print',
    );
  }
});

/* ---- A09: who received the notice, in writing, and what shows it ---- */
const arrest = more => ({ id: 'e1', kind: 'arrest', at: '2026-12-20T14:00', ...more }),
  worker = (event, role = 'employee', now = '2026-12-22T12:00') =>
    caseOf([charge(INDECENT)], { profile: { children: true, childRole: [role] }, events: [].concat(event), now }),
  AT = '2026-12-22T09:00',
  row = (event, role, rule = 'cps-notice', now) =>
    M.caseView(worker(event, role, now)).duties.filter(x => x.rule === rule && x.event)[0],
  gave = (more = {}, rule = 'cps-notice') =>
    arrest({
      given: { [rule]: AT },
      ...Object.fromEntries(Object.entries(more).map(([k, x]) => [k, { [rule]: x }])),
    });
test('A09: a notice that was not in writing, or went to somebody else, closes nothing', async () => {
  for (const [more, says] of [
    [
      { written: 'no', got: 'yes', proof: 'yes' },
      /Notice not confirmed: the one given at 9:00 a\.m\. on December 22, 2026, was not in writing\./,
    ],
    [
      { written: 'yes', got: 'no', proof: 'yes' },
      /Notice not confirmed: the one given at 9:00 a\.m\. on December 22, 2026, did not go to the administrator or designee of each employer and program\./,
    ],
  ]) {
    const x = row(gave(more));
    assert.equal(x.status, 'due', JSON.stringify(more));
    assert.ok(x.now);
    assert.match(flat(x.when), says);
    assert.match(flat(x.when), /Due by 2:00 p\.m\. on Wednesday, December 23, 2026/);
    /* The time runs out as if nothing had been given. */
    assert.equal(row(gave(more), 'employee', 'cps-notice', '2026-12-24T09:00').status, 'overdue');
    const said = await everywhere(worker(gave(more)));
    assert.match(flat(said.full), says);
    assert.match(
      flat(said.client),
      /The 72 hours after your arrest end at 2:00 p\.m\. on Wednesday, December 23, 2026/,
    );
  }
});
test('A09: a delivery is a claim until recipient, writing and proof are entered, and the row says what is missing', () => {
  const full = row(gave({ written: 'yes', got: 'yes', proof: 'yes' }));
  assert.equal(full.status, 'given');
  assert.equal(full.loose, false);
  assert.match(flat(full.when), /^Given at 9:00 a\.m\. on December 22, 2026, in time\.$/);
  for (const [more, miss] of [
    [{}, /No proof of delivery is entered\. Enter whether it was in writing and who received it\./],
    [{ proof: 'yes' }, /in time\. Enter whether it was in writing and who received it\./],
    [{ proof: 'yes', written: 'yes' }, /in time\. Enter who received it\./],
    [{ proof: 'yes', got: 'yes' }, /in time\. Enter whether it was in writing\./],
    [{ proof: 'yes', got: 'unknown', written: 'yes' }, /in time\. Enter who received it\./],
    [{ written: 'yes', got: 'yes' }, /in time\. No proof of delivery is entered\.$/],
  ]) {
    const x = row(gave(more));
    assert.equal(x.status, 'given', JSON.stringify(more));
    assert.equal(x.loose, true, JSON.stringify(more));
    assert.match(flat(x.when), miss, JSON.stringify(more));
    assert.match(flat(x.client.first), /Show your lawyer/);
  }
});
test('A09: a report whose section asks for no writing is not undone by that answer, and is still advised in writing', () => {
  const rule = 'educator-notice',
    e = { ...gave({ written: 'no', got: 'yes', proof: 'yes' }, rule), kind: 'complaint' },
    c = caseOf([charge(INDECENT)], {
      profile: { children: true, childRole: ['school'], educator: 'yes' },
      events: [e],
      now: '2026-12-22T12:00',
    }),
    x = M.caseView(c).duties.find(d => d.rule === rule && d.event && d.event.id === 'e1');
  assert.equal(x.status, 'given');
  assert.match(flat(x.points.join(' ')), /does not say that it must be in writing\. Put it in writing/);
});
test('A09: what is recorded about a delivery is no fact the plea advice rests on, and two windows name what differs', () => {
  const a = worker(gave()),
    b = worker(gave({ written: 'yes', got: 'yes', proof: 'yes' })),
    other = worker(gave({ written: 'no', got: 'no', proof: 'yes' }));
  assert.deepEqual(Checks.signOf(b, 'charged'), Checks.signOf(a, 'charged'));
  const x = Merge.mergeCase(a, b, other);
  assert.equal(x.open, 2);
  const l = Settle.conflictsOf(x.value).sort((p, q) => p.label.localeCompare(q.label));
  assert.deepEqual(
    l.map(q => [q.where, q.label, q.values.map(v => v.words).sort()]),
    [
      ['Arrest', 'Did the notice go to the right person?', ['No', 'Yes']],
      ['Arrest', 'Was the notice in writing?', ['No', 'Yes']],
    ],
  );
});
test('A09, control: withdrawal of the charge leaves the task and what was recorded about it', () => {
  const c = worker(gave({ written: 'yes', got: 'yes', proof: 'yes' }));
  c.charges = c.charges.map(x => ({ ...x, outcome: 'withdrawn' }));
  const x = M.caseView(c).duties.find(d => d.rule === 'cps-notice' && d.event && d.event.id === 'e1');
  assert.equal(x.status, 'given');
  assert.match(flat(x.when), /^Given at 9:00 a\.m\. on December 22, 2026, in time\.$/);
});
