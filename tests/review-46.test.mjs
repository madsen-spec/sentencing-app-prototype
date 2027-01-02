/* The first page of the lawyer's Short and Full reports, read alone, and page two read alone [accepted decisions A02, A03, A04, A05, B04, B05 and A07 of December 26, 2026; findings P01 and P02; §§ 1 to 4 of the readers brief].
   Page one is a bench sheet: what cannot wait, what has to be checked before a figure is used, every charge with its figures, both ordinary totals, and what the open facts would change.
   The figures were worked out by hand. The reports' example, prior record score 1: assault 48 to 60 months, 20 years, up to $25,000; second DUI 4 to 7 months, 5 years, 90 days, $1,500 to $10,000; retail theft 1 to 4 months, 7 years, up to $15,000. Concurrent 48 to 60 months and 20 years, consecutive 53 to 71 months and 32 years, fines $1,500 to $50,000.
   One earlier crime of violence: 10 years for the assault, and the 90 days on top in sequence. Two: 25 years, with 50 years as the pair, and 50 + 5 + 7 = 62 in sequence. A victim under 13: 5 years, § 9718(a)(2). A victim of 13 to 15, or over 60: 2 years.
   The DUI and the theft without the assault: 4 to 7 months and 7 years, or 5 to 11 months and 12 years, fines $1,500 to $25,000. After an earlier § 3802(h)(1) conviction the DUI has 7 years, runs after the theft and has $2,500 to $15,000: 1 year, 14 years, $2,500 to $30,000. Without earlier DUIs its score is 0: 3 to 6 months, and 4 to 10 in sequence. */
import { mock } from 'node:test';
import { M, R, assert, byCite, charge, caseOf, done, flat, pages, test } from './review/kit.mjs';
test.after(done);

const AGG = byCite('2702(a)(1)', /cause SBI$/),
  GUN = byCite('6105(a)(1)', /loaded\/ammo available\) \(\(a\.1\)\(1\)\) \(possession/),
  DUI1 = byCite('3802(c)', /1st off\)$/),
  DUI2 = byCite('3802(c)', /2nd off\)$/),
  DUI3 = byCite('3802(c)', /3rd\/subsq off\)$|3rd off\)$/),
  RETAIL = byCite('3929(a)(1)', />\$1,000/),
  SIMPLE = byCite('2701(a)(1)', /attempt\/cause BI$/),
  THEFT = byCite('3921(a)', /movable property \(>\$2,000-\$25,000\)/),
  LAWYER = ['short', 'full'],
  REPORTED = { gun: true, noncitizen: true, licensed: true, boards: ['nursing'] },
  NONE = {
    gun: false,
    noncitizen: false,
    licensed: false,
    children: false,
    elder: false,
    family: false,
    order: false,
    cdl: false,
    housing: false,
    military: false,
    publicjob: false,
  },
  all = (ids, o) =>
    caseOf(
      ids.map(id => charge(id)),
      o,
    ),
  report = (profile = REPORTED, more = {}) => all([AGG, DUI2, RETAIL], { prs: '1', profile, ...more }),
  court = (more = {}) =>
    caseOf([charge(AGG, {}, { n: 1 }), charge(GUN, {}, { n: 2 }), charge(DUI2, {}, { n: 3 })], {
      prs: '2',
      profile: { gun: true },
      ...more,
    }),
  offered = () =>
    court({
      offer: [charge(AGG, {}, { n: 1, uid: 'o1' }), charge(DUI2, {}, { n: 3, uid: 'o3' })],
      side: 'offer',
    }),
  theft = (more = {}) => all([THEFT], { prs: '0', profile: {}, ...more }),
  heavy = () =>
    all([AGG, SIMPLE], {
      profile: { gun: true, order: true, family: true },
      now: '2027-03-04T12:00',
      risks: {
        paper: 'information',
        carry: 'yes',
        orders: [{ id: 'p1', kind: 'final', surrender: 'yes', served: '2027-03-03T10:00' }],
        contempts: [{ id: 'k1', order: 'Northampton', route: 'private' }],
        custody: { met: 'yes', change: '2027-03-03', set: 'no' },
      },
    }),
  /* Too long for page one, and not for a page of its own. */
  five = () => all([AGG, SIMPLE, DUI2, RETAIL, THEFT], { prs: '3', profile: REPORTED }),
  /* Longer than a page: eight charges with a murder of the second degree among them, and twenty. */
  many = () => all([AGG, SIMPLE, GUN, DUI2, RETAIL, 1586, 25, 129], { prs: '3', profile: REPORTED }),
  /* The refused test of line 1944 is answered here: a breath test, admitted. Without the answers § 3804(c) is one more open fact, and its line on page one would push the sentence about page two onto a page of its own. */
  twenty = () =>
    caseOf(
      [98, 430, 595, 2034, 85, 202, 262, 962, 1318, 1378, 1730, 2302, 1504, 114, 1761, 1944, 98, 430, 85, 595].map(id =>
        charge(id, id === 1944 ? { refusedTest: 'breath', refusedProof: 'admitted' } : {}),
      ),
      { prs: '2', profile: {} },
    ),
  /* Nothing left to check: a recorded score, every question answered. */
  known = () =>
    caseOf([charge(RETAIL, { dw: 'no', dv: 'no', school: 'no', gang: 'no', gainStatus: 'none' })], {
      prsBasis: 'record',
      dates: { offense: '2026-08-12', hearing: '2026-12-30', sentencing: '2027-03-01' },
    }),
  FIXTURES = { report, court, offered, theft, heavy, five };
const at = (page, re) => {
    const i = page.search(re);
    assert.ok(i >= 0, `${re} is not there: ${page.slice(0, 1500)}`);
    return i;
  },
  build = (kind, s) => R.buildReport(kind, s, M.caseView(s)),
  every = (l, tag, out = []) => (l.forEach(n => (n.tag === tag && out.push(n), every(n.kids || [], tag, out))), out),
  words = n => flat([n.text, ...(n.kids || []).map(words)].filter(Boolean).join(' ')),
  onDay = async (day, fn) => {
    mock.timers.enable({ apis: ['Date'], now: new Date(day) });
    try {
      return await fn();
    } finally {
      mock.timers.reset();
    }
  },
  HEADS = /Guideline range for the minimum Mandatory minimum Maximum Fine/,
  FIRST = /No final (?:total|figure) until the records below are checked\./;

/* ---- P01 ---- */
test('P01: page one of both reports has the same step on immigration in every case, before a plea or a diversion program, whatever was answered', async () => {
  const re =
    /Private immigration review before plea or diversion\. Verify offense, admissions, custody and proposed sentence\./g;
  for (const kind of LAWYER)
    for (const s of [
      report({}),
      report(REPORTED),
      report(NONE),
      court(),
      offered(),
      theft(),
      theft({ profile: NONE }),
      many(),
    ]) {
      const [one, ...rest] = await pages(kind, s);
      assert.equal((one.match(re) || []).length, 1, kind + ': ' + one.slice(0, 1200));
      assert.equal((rest.join(' ').match(re) || []).length, 0);
      /* It stands before every figure. */
      assert.ok(at(one, re) < at(one, /Guideline range for the minimum|The figures are on page 2/));
    }
});

/* ---- P02 ---- */
test('P02: before the first figure page one says that no total is final, and what the score and the DUI line take for granted', async () => {
  for (const kind of LAWYER) {
    const [one] = await pages(kind, report());
    [
      /As charged: charges 1, 2 and 3/,
      /Do first/,
      FIRST,
      /Prior record score assumed\. Confirm what still counts for each charge before using the combined figure\./,
      /Charge 2: Second offense is the filed description\. Confirm the prior record before relying on this grade, minimum or fine\./,
      /Guideline range for the minimum/,
      /1\. Aggravated assault/,
      /Consecutive, ordinary/,
      /Do not quote a single total/,
    ]
      .map(re => at(one, re))
      .reduce((a, b, i) => (assert.ok(a < b, `${kind}: part ${i} comes too early`), b));
    /* With nothing left to check, nothing of this is said. */
    const [settled] = await pages(kind, known());
    assert.doesNotMatch(settled, /No final|Conditional only|Do not quote|Prior record score assumed/);
  }
});
test('P02: page one alone has every charge with its grade and score, both ordinary totals, every open fact by name, and the page and the highest of the results they can bring', async () => {
  for (const kind of LAWYER) {
    const [one] = await pages(kind, report());
    for (const re of [
      /1\. Aggravated assault.*F-1, OGS 18, PRS 1.*2\. DUI.*M-1, OGS 9, PRS 1.*3\. Retail theft.*F-3, OGS 7, PRS 1/,
      /Concurrent, ordinary 48 to 60 months .*90 days 20 years \$1,500 to \$50,000/,
      /Consecutive, ordinary 53 to 71 months .*90 days 32 years \$1,500 to \$50,000/,
      /Still open: earlier convictions for a crime of violence \(charge 1\); the victim’s age \(charge 1\); earlier DUI matters \(charge 2\); what the person gained \(charge 3\);/,
      /deadly weapon \(charges 1, 2 and 3\); family or household member \(charge 1\); criminal gang \(charge 1\)\. Each can change a figure\./,
      /A higher minimum also needs the notice and the proof that its statute asks for/,
      /The figures with each open fact are on page 2\. The highest there: minimum 25 years \(consecutive: 25 years plus 90 days\), maximum 50 years or more \(consecutive: 62 years or more\)\./,
      /With one earlier crime of violence \(charge 1, § 9714\): minimum 10 years \(consecutive: 10 years plus 90 days\)\./,
    ])
      at(one, re);
  }
});
test('P02: where there is room, page one has a line for each open fact with only the figures that it changes', async () => {
  const pair = all([DUI2, RETAIL], { prs: '1', profile: {} }),
    alone = all([AGG], { prs: '1', profile: {} });
  for (const kind of LAWYER)
    for (const [s, facts, still, open] of [
      [
        pair,
        [
          [
            /an earlier § 3802\(h\)\(1\) conviction \(charge 1/,
            [/Minimum 1 year\./, /Maximum 14 years\./, /Fine \$2,500 to \$30,000\./],
          ],
          [
            /a proven gain of more than \$7,500 \(charge 2, § 1101\(8\)\)/,
            [/^Fine \$1,500 to \$10,000, plus up to twice the gain on charge 2\.$/],
          ],
          [
            /earlier DUIs left out \(charge 1, § 303a\.4\(b\)\(4\)\)/,
            [/^PRS 0\. Range 3 to 6 months \(consecutive: 4 to 10 months\)\.$/],
          ],
        ],
        /5 to 11 months|12 years|\$25,000/,
        /Also open: deadly weapon \(charges 1 and 2\)/,
      ],
      [
        alone,
        [
          [/one earlier crime of violence \(§ 9714\)/, [/^Minimum 10 years\.$/]],
          [
            /two or more earlier crimes of violence \(§ 9714\)/,
            [/^Minimum 25 years\. Maximum 50 years or more\. With two qualifying priors/],
          ],
          [/a victim under 13 \(§ 9718\)/, [/^Minimum 5 years\.$/]],
          [/a victim of 13 to 15 \(§ 9718\)/, [/^Minimum 2 years\.$/]],
          [/a victim over 60 \(§ 9717\)/, [/^Minimum 2 years\.$/]],
        ],
        /\$25,000|48 to 60/,
        /Also open: deadly weapon; family or household member; criminal gang\. Each can change a figure\./,
      ],
    ]) {
      const doc = await build(kind, s),
        [one] = await pages(kind, s),
        rows = every(doc.reading, 'tr').map(r => r.kids.map(words));
      for (const [name, says] of facts) {
        at(one, name);
        /* The first row about a fact is the one on page one. */
        const line = rows
          .find(r => name.test(r[0]))
          .slice(1)
          .join(' ');
        says.forEach(re => assert.match(line, re, `${kind}: ${name}`));
        assert.doesNotMatch(line, still, 'a figure that stays as it is has no second place');
      }
      at(one, /If more than one applies, a total can be higher than any shown here/);
      at(one, open);
    }
});
test('A02 on the lawyer’s page one: two qualifying priors are an example of a term, and life is a separate decision', async () => {
  for (const kind of LAWYER)
    for (const s of [report(), court(), offered()]) {
      const [one] = await pages(kind, s);
      at(
        one,
        /With two qualifying priors, 25 to 50 years illustrates one term\. A longer sentence may be possible\. Life requires a separate decision\./,
      );
      assert.doesNotMatch(one, /\b(?:50|62|75) years(?! or more| illustrates)/);
    }
});
test('B04 and B05 on the lawyer’s page one: merger is open, and a conviction here can rule out restrictive probation', async () => {
  for (const kind of LAWYER) {
    const [one, ...rest] = await pages(kind, report());
    at(
      one,
      /A shared incident alone does not decide merger\. Confirm the surviving counts and how the sentences must run\./,
    );
    /* In one line here, and as a whole behind the page. */
    at(
      one,
      /Charges 2 and 3: a conviction here bars restrictive probation unless it is waived\. 42 Pa\.C\.S\. §§ 9802, 9804\./,
    );
    at(
      rest.join(' '),
      /barred by a conviction here, unless the prosecutor waives eligibility and the court accepts it/,
    );
  }
});
test('P02: the figures are never cut by the end of a page, on either print date: the charges, both totals and the warning stand on one page', async () => {
  const moved = new Set();
  for (const day of ['2026-12-25T17:00:00Z', '2026-12-27T17:00:00Z'])
    await onDay(day, async () => {
      for (const [name, make] of Object.entries(FIXTURES))
        for (const kind of LAWYER) {
          const s = make(),
            l = await pages(kind, s),
            where = `${name}, ${kind}, ${day.slice(0, 10)}`,
            home = l.findIndex(t => /Guideline range for the minimum/.test(t)),
            page = l[home],
            view = M.caseView(s);
          assert.ok(home <= 1, where);
          for (const x of view.live)
            at(page, new RegExp(`${view.views.length > 1 ? x.id + '\\. ' : ''}${x.title[0].slice(0, 18)}`));
          if (view.live.length > 1)
            at(page, /Concurrent, ordinary.*Consecutive, ordinary.*Do not quote a single total/);
          at(page, FIRST);
          /* If they do not fit on page one, page one says where they are and what is open, and gives no total. */
          if (home) {
            moved.add(name);
            at(l[0], /No final total until the records below are checked/);
            at(l[0], /Still open: /);
            at(l[0], /The figures are on page 2, together with what they assume\./);
            assert.doesNotMatch(l[0], /ordinary \d|\d+ to \d+ months/);
            at(page, /charges 1, 2.*Conditional only\./);
          }
        }
    });
  assert.deepEqual([...moved], ['five']);
});
test('P02: a list of charges longer than a page names the side, the condition and the columns again on each page, and the totals never part from their warning', async () => {
  for (const kind of LAWYER)
    for (const s of [many(), twenty()]) {
      const l = await pages(kind, s),
        from = l.findIndex(t => /Guideline range for the minimum/.test(t)),
        to = l.findIndex(t => /Consecutive, ordinary/.test(t));
      assert.equal(from, 1, 'the figures start on page two');
      assert.ok(to > from, 'the list fits on one page, so this shows nothing');
      for (let i = from; i <= to; i++) {
        at(l[i], /As charged: charges 1, 2.* and (?:8|20)\. Conditional only\./);
        at(l[i], HEADS);
      }
      at(l[to], /Concurrent, ordinary.*Consecutive, ordinary.*Unresolved\. Do not quote a single total\./);
    }
});
test('no cell of the answer breaks a word: a long answer has its figure first and the rest in small type under it', async () => {
  for (const kind of LAWYER) {
    const drawn = (await build(kind, many())).said.map(t => flat(t.s));
    for (const whole of ['Set by the court', 'Up to $500,000']) assert.ok(drawn.includes(whole), whole);
    for (const piece of ['onment', 'ommonwealt', 'h v. Lee)']) assert.ok(!drawn.some(t => t.startsWith(piece)), piece);
  }
});

/* ---- the appendix ---- */
test('P02: the Short report is one page and an appendix that nobody has to read, and page two says so at its top', async () => {
  for (const s of [report(), court(), offered(), theft()]) {
    const l = await pages('short', s);
    assert.doesNotMatch(
      l[0],
      /What can change the totals|At a glance|Do first: the rules(?!”)|Dates and changes in the law/,
    );
    at(l[0], /Page 1 stands on its own\. The appendix/);
    assert.match(l[1].slice(0, 420), /Appendix/);
    at(l[1], /Page 1 stands on its own\./);
  }
  const l = await pages('short', five());
  at(l[1], /Pages 1 and 2 stand on their own\. The appendix/);
  at(l[2], /Appendix Pages 1 and 2 stand on their own\./);
  /* The Full report has no appendix. */
  assert.doesNotMatch((await pages('full', report())).join(' '), /Appendix|stands on its own/);
});
test('P02: page two read alone names the side, the condition and the columns above the other results, and what qualifies them stands on the same page', async () => {
  for (const kind of LAWYER) {
    const two = (await pages(kind, report()))[1];
    at(two, /As charged: charges 1, 2 and 3\. Conditional only\./);
    at(two, HEADS);
    /* All four figures in both orders, as they stood before. */
    at(
      two,
      /With two or more earlier crimes of violence \(charge 1, § 9714\) Concurrent At least 25 years 25 years 50 years or more \$1,500 to \$50,000 Consecutive 305 to 311 months or more 25 years plus 90 days 62 years or more/,
    );
    at(two, /With earlier DUIs left out/);
    at(
      two,
      /Each of these results changes one fact\. If more than one applies, a total can be higher than any shown here\./,
    );
  }
});

/* ---- A03 and A05 ---- */
test('A03: a DUI line with a number is called the filed description until the prior record is entered, for a first offense too', async () => {
  const say = nth =>
    new RegExp(
      `${nth} offense is the filed description\\. Confirm the prior record before relying on this grade, minimum or fine\\.`,
    );
  for (const kind of LAWYER) {
    for (const [id, nth] of [
      [DUI1, 'First'],
      [DUI2, 'Second'],
      [DUI3, 'Third'],
    ])
      at((await pages(kind, all([id], { prs: '0', profile: {} })))[0], say(nth));
    /* No earlier DUI, on a line for a first offense: the entries and the line agree. */
    assert.doesNotMatch(
      (await pages(kind, all([DUI1], { prs: '0', profile: {}, history: { dui: 'none', list: [] } })))[0],
      /filed description/,
    );
    /* An earlier DUI without its days settles nothing. */
    at(
      (
        await pages(
          kind,
          all([DUI2], { prs: '0', profile: {}, history: { dui: 'some', list: [{ uid: 'h1', kind: 'dui' }] } }),
        )
      )[0],
      say('Second'),
    );
    /* A charge that is no DUI has no such sentence. */
    assert.doesNotMatch((await pages(kind, theft()))[0], /filed description/);
  }
});
test('A05: the sentence on the score follows how the score is known, and one charge has no combined figure', async () => {
  for (const kind of LAWYER) {
    const said = async s => (await pages(kind, s))[0];
    assert.match(
      await said(report()),
      /Prior record score assumed\. Confirm what still counts for each charge before using the combined figure\./,
    );
    assert.doesNotMatch(await said(report(REPORTED, { prsBasis: 'record' })), /Prior record score assumed/);
    assert.match(
      await said(report(REPORTED, { prsBasis: 'worked' })),
      /Prior record score worked out from the convictions entered, not checked\. Confirm what still counts for each charge before using the combined figure\./,
    );
    /* One charge. */
    const alone = await said(theft());
    assert.match(alone, /Prior record score assumed\. Confirm what still counts before using the figures\./);
    assert.doesNotMatch(alone, /combined figure/);
    /* One charge of three with a score of its own. */
    const own = report();
    own.charges[1] = { ...own.charges[1], own: '0' };
    const l = await said(own);
    assert.match(l, /charge 2 scored at 0/);
    assert.match(l, /(?:Also|Still) open: .*the separate score \(charge 2\)/);
  }
});

/* ---- how it is read out ---- */
test('page one is read out as a list of steps and one table: every open fact with a line is a row with its own header', async () => {
  for (const kind of LAWYER) {
    const doc = await build(kind, all([AGG], { prs: '1', profile: {} })),
      heads = every([every(doc.reading, 'table')[0]], 'th')
        .filter(n => n.scope === 'row')
        .map(words);
    for (const re of [/^Aggravated assault/, /^With one earlier crime of violence/, /^With a victim over 60/])
      assert.ok(
        heads.some(t => re.test(t)),
        heads.join(' / '),
      );
    const steps = every(doc.reading, 'ul')[0].kids.map(words);
    for (const re of [/^Private immigration review before plea or diversion\./, /^Not asked yet\./])
      assert.ok(
        steps.some(t => re.test(t)),
        steps.join(' / '),
      );
  }
});
