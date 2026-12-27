/* Finding D12 and transition U03 of the December 26, 2026 review: a civil petition about a protection order goes to the court that issued the order, and nothing of the criminal case comes with it.
   23 Pa.C.S. § 6114.1(a): "A plaintiff may file a petition for civil contempt with the issuing court." (c): jail lasts until the person complies or shows the intent to comply, "in no case shall a term of imprisonment under this section exceed a period of six months." (d): no jury, and a right to counsel.
   § 6113(f), the hearing within ten days of filing, § 6113.1, the private complaint, § 6114(a.1), the two counties, and § 6114(b), the fine, each speak of indirect criminal contempt.
   Northampton County Administrative Order 2026-13, 56 Pa.B. 8203, is a local order of one county. February 5, 2027 is a Friday, and ten days on is Monday, February 15. */
import {
  test,
  assert,
  M,
  server,
  charge,
  caseOf,
  everywhere,
  nowhere,
  pages,
  flat,
  strings,
  done,
} from './review/kit.mjs';
import fs from 'node:fs';
test.after(done);
const S = await server.ssrLoadModule('/src/engine/risks.mjs'),
  Q = await server.ssrLoadModule('/src/app/questions.js'),
  Saved = await server.ssrLoadModule('/src/app/saved.js'),
  SIMPLE = 85, // § 2701(a)(1), M2
  json = f => JSON.parse(fs.readFileSync(f, 'utf8')),
  ORDER = { id: 'p1', kind: 'final', county: 'Berks', until: '2029-06-01' },
  PETITION = { id: 'k1', how: 'civil', kind: 'final', order: 'Berks', violation: 'Northampton', filed: '2027-02-05' },
  COMPLAINT = { ...PETITION, id: 'k2', how: 'private', economic: 'no' },
  kase = (l, o = {}) =>
    caseOf([charge(SIMPLE)], {
      profile: { order: true },
      risks: { orders: [ORDER], contempts: l },
      now: '2027-02-06T09:00',
      ...o,
    }),
  rowsOf = (s, id) => M.caseView(s).duties.filter(d => d.rule === id),
  one = (o, id = 'contempt-case', more) => rowsOf(kase([{ ...PETITION, ...o }], more), id)[0],
  words = d =>
    flat(
      strings([
        d.title,
        d.when,
        d.paper,
        d.points,
        d.client,
        ...'title starts last who to how text after short cite'.split(' ').map(k => d.duty[k]),
      ]).join(' '),
    ),
  /* What belongs to the criminal case only: its clock, its review and its fine as something that can follow here. */
  TENTH = /February 15|Feb\. 15|2027-02-15/,
  FINE = /(?<!fine of )\$300 to \$1,000(?! belongs)|A fine of \$300/;

/* ---- D12: the civil petition ---- */
test('a civil petition goes to the court that issued the order, wherever it was broken', () => {
  const d = one({});
  assert.match(d.when, /Filed on February 5, 2027 as a civil petition\./);
  assert.match(d.when, /Berks County/);
  assert.match(d.when, /court that issued the order/);
  assert.match(words(d), /23 Pa\.C\.S\. § 6114\.1/);
  /* The county of the violation is no place for this petition, so its local order is not reached and nothing asks for that county. */
  assert.equal(one({}, 'contempt-local'), undefined);
  assert.doesNotMatch(words(d), /Northampton|PFA Office/);
  assert.doesNotMatch(words(one({ violation: '' })), /Not entered: the county of the violation/);
  /* The county of the order is what has to be known. */
  assert.match(words(one({ order: '' })), /the county that entered the order/);
  assert.doesNotMatch(words(one({ order: '' })), /and the county of the violation/);
});
test('a civil petition has no day of its own from the statute on criminal contempt', async () => {
  for (const o of [
    {},
    { violation: 'Berks' },
    { order: 'Northampton' },
    { order: 'Northampton', violation: 'Berks' },
  ]) {
    const s = kase([{ ...PETITION, ...o }]),
      [d] = rowsOf(s, 'contempt-case'),
      why = JSON.stringify(o);
    assert.equal(d.due, '', why);
    assert.equal(d.status, 'open', why);
    assert.doesNotMatch(d.when, TENTH, why);
    nowhere(await everywhere(s), TENTH, why + ': the tenth day after filing');
  }
  /* A day that the court has set is the day, on every side. */
  assert.match(one({ heard: '2027-02-24' }).when, /The hearing is on Wednesday, February 24, 2027/);
});
test('a civil petition brings no review by the District Attorney, no warrant and no criminal fine', async () => {
  for (const o of [
    {},
    { violation: 'Berks' },
    { order: 'Northampton', violation: 'Northampton' },
    /* What was answered for a private complaint stays in the case and plays no part here. */
    { order: 'Northampton', violation: 'Northampton', approval: 'approved', decided: '2027-02-09' },
    { approval: 'disapproved', decided: '2027-02-09' },
  ]) {
    const s = kase([{ ...PETITION, ...o }]),
      why = JSON.stringify(o),
      l = M.caseView(s).duties.filter(d => /^contempt/.test(d.rule));
    assert.equal(rowsOf(s, 'contempt-approval').length, 0, why);
    for (const d of l) {
      const t = words(d);
      assert.doesNotMatch(
        t,
        /District Attorney (?:approves|must approve|disapproved)|If approved|warrant|February 19/,
        why,
      );
      assert.doesNotMatch(t, FINE, why);
      assert.doesNotMatch(t, /supervised probation/, why);
    }
    /* On paper too. The order itself still says what a violation can bring, so only the rows of the petition are read here. */
    for (const kind of ['short', 'full']) {
      const t = (await pages(kind, s)).join(' ');
      assert.doesNotMatch(
        t,
        /Contempt of a protection order is a case of its own, 23 Pa\.C\.S\. § 6114\./,
        why + ' ' + kind,
      );
      assert.doesNotMatch(t, /A fine of \$300 to \$1,000 with up to six months/, why + ' ' + kind);
    }
  }
});
test('civil jail ends when the person complies or shows the intent to, and a lawyer is a right', async () => {
  const d = one({}),
    said = flat(strings(d.client).join(' '));
  assert.match(words(d), /until the person complies or shows (?:the|an) intent to comply/);
  assert.match(words(d), /never (?:for )?more than six months/);
  assert.match(d.duty.text, /right to a lawyer/);
  assert.match(said, /until you do what the order says, or show that you mean to/);
  assert.match(said, /never (?:for )?more than six months/);
  assert.match(said, /You have a right to a lawyer/);
  assert.match(said, /Follow the order now/);
  assert.doesNotMatch(said, /\$300|§/);
  const t = (await pages('client', kase([PETITION]))).join(' ');
  assert.match(t, /or show that you mean to/);
  /* The line that is found when somebody looks up contempt says the same. */
  const line = { uid: 't', spec: { own: 'pfa-contempt' }, facts: M.blankFactsOf(), own: null },
    listed = await everywhere(caseOf([line]));
  assert.match(listed.detail, /until the person complies or shows the intent to comply/);
  nowhere(listed, /until the person complies, never/, 'the intent to comply is left out');
});
test('Northampton: a civil petition follows the local order only where the order comes from there', () => {
  const ask = o => S.localRule({ ...PETITION, ...o });
  assert.equal(ask({}).answer, 'no'); // Berks order, broken in Northampton
  assert.equal(ask({ violation: 'Berks' }).answer, 'no');
  assert.deepEqual([ask({ order: 'Northampton' }).answer, ask({ order: 'Northampton' }).branch], ['yes', 'civil']);
  assert.equal(ask({ order: 'Northampton', violation: 'Berks' }).answer, 'yes');
  assert.deepEqual(ask({ order: '' }), { answer: 'ask', ask: ['county'] });
  /* While nobody knows the route, a violation in Northampton can still matter to a private complaint. */
  assert.deepEqual(ask({ how: '', economic: 'no' }), { answer: 'ask', ask: ['how'] });
  /* A criminal complaint keeps both counties, § 6114(a.1). */
  assert.equal(S.localRule(COMPLAINT).answer, 'yes');
  const d = one({ order: 'Northampton', violation: 'Northampton' }, 'contempt-local'),
    t = words(d);
  for (const re of [
    /PFA Office/,
    /Motions Judge/,
    /rule to show cause/,
    /hearing within ten days/,
    /sheriff serves/i,
    /no review by the District Attorney/i,
  ])
    assert.match(t, re);
  assert.match(t, /Northampton County only/);
  assert.doesNotMatch(d.duty.text, /approves or disapproves|private complaint/i);
});
test('while the route is not known the early day stays, and it is said to belong to a criminal case', () => {
  const d = one({ how: '', economic: 'no' });
  assert.equal(d.due, '2027-02-15');
  assert.match(d.when, /February 15, 2027/);
  assert.match(d.when, /If this is (?:a )?criminal contempt/);
  assert.match(d.when, /A civil petition has no such day/);
  assert.match(
    d.points.join(' '),
    /Confirm the issuing court and type of proceeding before filing or relying on a hearing date\./,
  );
  /* A known criminal route says it without a condition. */
  for (const how of ['private', 'police']) {
    const x = one({ how, economic: 'no' });
    assert.equal(x.due, '2027-02-15', how);
    assert.doesNotMatch(x.when, /If this is/, how);
  }
});
test('a criminal complaint about the same event is a case of its own beside the petition', () => {
  const s = kase([PETITION, { ...COMPLAINT, violation: 'Berks', filed: '2027-02-04' }]),
    [a, b] = ['k1', 'k2'].map(id => rowsOf(s, 'contempt-case').find(d => d.id === id));
  assert.equal(a.due, '');
  assert.equal(b.due, '2027-02-14');
  assert.deepEqual(
    rowsOf(s, 'contempt-approval').map(d => d.id),
    ['k2'],
  );
  assert.match(words(a), /separate criminal (?:complaint|case)/i);
  /* The petition turns into a complaint and back, and the day comes and goes with it. */
  assert.equal(one({ how: 'police' }).due, '2027-02-15');
  assert.equal(one({ how: 'civil' }).due, '');
  /* The same after the case is saved and opened again. */
  const kept = Saved.unpack(JSON.parse(JSON.stringify(Saved.pack({ ...s, id: 'x1', updated: 1 }))), {}),
    again = M.caseView({ ...s, ...kept, now: s.now }).duties.filter(d => d.rule === 'contempt-case');
  assert.deepEqual(again.map(d => [d.id, d.due]).sort(), [
    ['k1', ''],
    ['k2', '2027-02-14'],
  ]);
});
test('a finding of civil contempt does not promise the extension that a criminal conviction brings', () => {
  const after = how => one({ how, result: 'guilty' }).points.join(' ');
  assert.match(after('private'), /6114\(b\)\(4\)/);
  assert.match(after('police'), /6114\(b\)\(4\)/);
  assert.doesNotMatch(after('civil'), /6114\(b\)\(4\)|must extend/);
  assert.match(after('civil'), /what (?:would|will) end the jail/i);
});
test('the questions that only a criminal case needs are not asked about a civil petition', () => {
  const asked = k => Q.RISK.contempts.filter(([, , o]) => !o.if || o.if(k)).map(([id]) => id);
  for (const id of ['economic', 'violation', 'approval']) {
    assert.ok(!asked({ how: 'civil' }).includes(id), id);
    assert.ok(asked({ how: 'private' }).includes(id), id);
    assert.ok(asked({ how: '' }).includes(id), id);
  }
  for (const id of ['how', 'kind', 'order', 'filed', 'heard', 'result'])
    assert.ok(asked({ how: 'civil' }).includes(id), id);
});

/* ---- the criminal case: one clock, from the filing ---- */
test('an approval by the District Attorney starts no new ten days', async () => {
  const s = o => ({ order: 'Northampton', violation: 'Northampton', how: 'private', economic: 'no', ...o }),
    yes = { approval: 'approved', decided: '2027-02-09' },
    d = one(s(yes));
  assert.equal(d.due, '2027-02-15');
  assert.match(d.points.join(' '), /approval (?:does not start|starts no) (?:a )?new ten days/i);
  nowhere(await everywhere(kase([{ ...PETITION, ...s(yes) }])), /February 19|Feb\. 19/, 'ten days from the approval');
  /* With no day of filing there is no date to rely on. It was filed before it was approved, so the ten days end no later than this. */
  const open = one(s({ ...yes, filed: '' }));
  assert.equal(open.due, '');
  assert.equal(open.status, 'open');
  assert.match(open.when, /no later than Friday, February 19, 2027/);
  assert.match(open.when, /not entered/);
});

/* ---- U03: one county, and its force is confirmed with the court ---- */
test('the Northampton order is confirmed with the court on both sides of January 25, 2027', () => {
  const said = filed => {
    const d = one({ order: 'Northampton', violation: 'Northampton', filed }, 'contempt-local', {
      now: '2027-02-06T09:00',
    });
    return flat(d.points.join(' '));
  };
  for (const filed of ['2026-12-14', '2027-01-24', '2027-01-25', '2027-02-05'])
    assert.match(
      said(filed),
      /Confirm the current filing instructions and (?:the order’s )?effective authority with the court/,
      filed,
    );
  assert.match(said('2027-01-24'), /December 14/);
  assert.match(said('2027-01-24'), /103\(d\)\(8\)/);
  const c = json('rules/changes.json').changes.find(x => x.id === 'northampton-pfa-2026');
  assert.match(c.what, /civil contempt petition about an order of that county/);
  assert.match(c.why, /Confirm/);
});
