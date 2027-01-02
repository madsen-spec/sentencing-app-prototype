/* Item 11 [F5.10, K5.1, E04, A07, A09, R27]. First offense, registration and supervision results.
   The expected values were worked out by hand from the statutes, never copied from the app:
   - 18 Pa.C.S. § 3126(a)(7), (b)(3): a first-degree misdemeanor, up to 5 years (§ 1104(1)). A third-degree felony, up to 7 years (§ 1103(3)), for a second or subsequent offense, a course of
     conduct, or touching with sexual or intimate parts.
   - 42 Pa.C.S. § 9718.2(a)(1): at least 25 years with one earlier conviction for a listed offense. § 9718.5: three years of probation, consecutive, outside the maximum.
   - 42 Pa.C.S. § 9799.15(a)(3), (a.2), (c), (e)(3), (g), (h)(1), (i); § 9799.25(a.1): registration for a Tier III offense.
   - 61 Pa.C.S. § 6137.2: an aggregate minimum of 4 years or more, 12 months after the whole sentence, satisfied by any parole the Board grants in the same incarceration.
   - 61 Pa.C.S. § 6137.1: the aggregate minimum, or the RRRI minimum if shorter, of 2 years or less. 61 Pa.C.S. § 4505(c)(2): three-fourths of a minimum up to 3 years, five-sixths above.
   - 42 Pa.C.S. § 9774.1: 2 years or half (misdemeanor), 4 years or half (felony), never before 12 months, and a conference within 60 days. § 9771 is a separate power.
   - 42 Pa.C.S. § 9760; Commonwealth v. Phillips, 344 A.3d 360 (Pa. 2025); Gaito v. Pa. Bd. of Prob. & Parole, 412 A.2d 568 (Pa. 1980). */
import {
  test,
  assert,
  server,
  M,
  rules,
  list,
  charge,
  caseOf,
  pages,
  everywhere,
  nowhere,
  row,
  flat,
  done,
} from './review/kit.mjs';
import fs from 'node:fs';
test.after(done);
const load = f => server.ssrLoadModule('/src/engine/' + f).catch(() => ({}));
const S = await load('supervision.mjs'),
  G = await load('registration.mjs');
const OFFENSE = '2026-03-01',
  dates = { offense: OFFENSE },
  NONE = { sexual: 'none', list: [] },
  ONE = {
    sexual: 'some',
    list: [
      {
        id: 'p1',
        kind: 'sexual',
        how: 'conviction',
        listed: 'yes',
        offense: '2014-01-10',
        convicted: '2015-05-01',
        sentenced: '2015-08-01',
        event: 'A',
      },
    ],
  },
  rule = id => rules.find(r => r.id === id),
  words = r =>
    flat(
      [r.title, r.text, r.duration, r.needs, r.relief, ...(r.bars || []).flat(), r.inchoateNote]
        .filter(Boolean)
        .join(' | '),
    ),
  /* The ids of one subject that a charge of the case carries. */
  subject = (v, id, s) =>
    v.consequences
      .filter(m => m.ids.includes(id) && m.rule.subject === s)
      .map(m => m.rule.id)
      .sort();

/* ---- a first § 3126(a)(7) with no record ---- */
const first = (id, history, o = {}) => caseOf([charge(id)], { prs: '0', history, dates, ...o });
test('the reviewed lines are the ones the review names', () => {
  const e = id => list.find(x => x.id === id);
  assert.match(e(292).cite + ' ' + e(292).cls, /§ 3126\(a\)\(7\) M-1/);
  assert.match(e(85).cite + ' ' + e(85).cls, /§ 2701\(a\)\(1\) M-2/);
  assert.match(e(1504).cite + e(1504).desc, /§ 780-113\(a\)\(16\).*2nd/);
  assert.match(e(2302).cite, /§ 2709\.1/);
});
test('a first § 3126(a)(7) with no record: no mandatory prison term, and three years of consecutive probation beside it', async () => {
  const s = first(292, NONE),
    v = M.caseView(s),
    x = v.views[0],
    said = await everywhere(s);
  assert.equal(x.min.text, 'None found');
  assert.deepEqual(
    M.minimums(x).map(k => k.status),
    ['none'],
  );
  assert.deepEqual([row(v, 'minimum').together, row(v, 'minimum').apart], ['None found', 'None found']);
  assert.deepEqual(v.totals.scenarios, []);
  /* 5 years for a first-degree misdemeanor. The three years of probation are never added to it. */
  assert.deepEqual([row(v, 'maximum').together, row(v, 'maximum').apart], ['5 years', '5 years']);
  nowhere(said, /\b8 years\b/, 'three years were added to the maximum');
  /* Beside the answer to the question about a minimum, not only among the notes on the totals. */
  const beside = x.min.notes.map(n => flat(n.text + ' ' + (n.cite || ''))).join(' | ');
  assert.match(beside, /three years of (?:consecutive )?probation/i);
  assert.match(beside, /42 Pa\.C\.S\. § 9718\.5/);
  for (const k of ['detail', 'totals', 'short', 'full', 'client'])
    assert.match(said[k], /three years of (?:consecutive )?probation/i, k);
  nowhere(
    said,
    /9718\.2\(a\)\(1\)|at least 25 years (?:if|in prison)|25-year (?:minimum|mandatory)|mandatory minimum[^.|]{0,30}depends/i,
    'a 25-year minimum for a first offense',
  );
});
test('registration for that first offense stays apart from the sentence', async () => {
  const v = M.caseView(first(292, NONE));
  const sentence = [
    ...v.totals.rows.flatMap(r => [r.label, r.both, r.together, r.apart, ...(r.gaps || [])]),
    ...v.notes.map(n => n.text),
  ]
    .filter(Boolean)
    .join(' | ');
  assert.doesNotMatch(sentence, /regist|\blife\b/i);
  const r = v.consequences.find(m => m.rule.id === 'reg-tier3');
  assert.equal(r.status, 'yes');
  assert.match(words(r.rule), /register with the State Police for life/);
});
test('an unknown record reopens the 25-year question and the grade, each asked by itself', async () => {
  const s = first(292, undefined),
    v = M.caseView(s),
    x = v.views[0],
    said = await everywhere(s);
  assert.deepEqual(
    v.totals.scenarios.map(q => q.id + ':' + q.status),
    ['sexual-one:open', 'sexual-two:open'],
  );
  assert.notEqual(x.min.text, 'None found');
  const grade = M.notesFor(x).find(n => /3126\(b\)\(3\)/.test(n.cite || ''));
  assert.ok(grade && grade.key, 'the note on the grade is gone or no longer prints in the short report');
  /* § 3126(b)(3)(i) asks for an earlier offense under this section. § 9718.2 asks for any listed one. An answer to one never fills the other. */
  assert.match(flat(grade.text), /earlier (?:conviction for )?indecent assault/i);
  assert.match(flat(grade.text), /own question|separate question|asked by itself/i);
  assert.match(flat(grade.text), /third-degree felony, up to 7 years/);
  for (const k of ['detail', 'short', 'full'])
    assert.match(said[k], /earlier (?:conviction for )?indecent assault/i, k);
});
test('an answer about listed offenses never answers the question about the grade', () => {
  const note = h =>
    flat(M.notesFor(M.caseView(first(292, h)).views[0]).find(n => /3126\(b\)\(3\)/.test(n.cite || '')).text);
  for (const [k, h] of [
    ['none', NONE],
    ['one', ONE],
  ])
    assert.match(note(h), /earlier (?:conviction for )?indecent assault/i, k);
  const one = M.caseView(first(292, ONE));
  assert.deepEqual(
    one.totals.scenarios.map(q => q.id + ':' + q.status),
    ['sexual-one:fits'],
  );
});

/* ---- registration, Tier III ---- */
test('the Tier III rule states every duty the statute gives, and only a petition, never an automatic end', async () => {
  const r = rule('reg-tier3'),
    t = words(r);
  for (const [what, re] of [
    ['life', /for life/],
    ['quarterly', /four times a year/],
    ['transient', /(?:no residence|transient)[^.]*monthly|monthly[^.]*(?:no residence|transient)/i],
    ['three business days', /in person within three business days/],
    ['name', /\bname\b/],
    ['residence', /address/],
    ['employment', /\bjob\b/],
    ['student status', /school/],
    ['telephone', /phone/],
    ['vehicle', /vehicle/],
    ['temporary lodging', /temporary lodging/],
    ['internet names', /internet name/],
    ['professional license', /professional license/],
    ['travel abroad', /abroad[^.]*21 days|21 days[^.]*abroad/],
    ['first three years', /first three years/],
    ['one visit a year', /in person once a year/],
    ['the other checks by phone', /other checks by telephone/],
    ['changes stay in person', /[Cc]hanges[^.]*(?:still|always)[^.]*in person/],
    ['at least 25 years', /at least 25 years/],
    ['custody is tolled', /not counting time in custody/],
    ['disqualifying conviction', /no conviction[^.]*punishable by more than one year/],
    ['later release', /latest release|last release|most recent (?:release|conviction)/],
    ['petition', /may petition/],
    ['the court may refuse', /may refuse/],
  ])
    assert.match(t, re, what);
  assert.doesNotMatch(t, /automatic|ends after|removed after|exempt after/i);
  const full = (await pages('full', first(292, NONE))).join(' ');
  assert.match(full, /may petition the sentencing court/);
  assert.match(full, /may refuse/);
});
for (const id of ['reg-prior-lifetime', 'reg-prior-older', 'svp-designation', 'reg-older-life'])
  test(`${id}: the 25-year petition is stated with its limits`, () => {
    const t = flat(rule(id).relief);
    assert.match(t, /at least 25 years/);
    assert.match(t, /may petition/);
    assert.match(t, /may refuse/);
    assert.match(t, /punishable by more than one year/);
    if (id !== 'reg-older-life') assert.match(t, /not counting time in custody/);
  });
test('the client hears that a petition is not automatic, for every lifetime rule', async () => {
  const plain = JSON.parse(fs.readFileSync('content/plain.json', 'utf8')).rules;
  for (const id of ['reg-tier3', 'reg-prior-lifetime', 'reg-prior-older', 'svp-designation']) {
    const e = plain[id],
      t = [e.say || e, ...(e.more || [])].join(' ');
    assert.match(t, /At least 25 years|at least 25 years/, id);
    assert.match(t, /[Tt]ime in custody does not count/, id);
    assert.match(t, /(?:can|may) (?:say no|refuse)/, id);
    assert.doesNotMatch(t, /automatic(?:ally)? (?:end|remov)|will be (?:removed|excused)/i, id);
  }
});
test('appearances: four a year for a Tier III registrant, twelve for a transient one', () => {
  assert.equal(G.appearances({ tier: 3, transient: false }).perYear, 4);
  assert.equal(G.appearances({ tier: 3, transient: true }).perYear, 12);
  assert.equal(G.appearances({ tier: 2, transient: false }).perYear, 2);
  assert.equal(G.appearances({ tier: 1, transient: false }).perYear, 1);
  assert.equal(G.appearances({ tier: 1, transient: true }).perYear, 12);
  const blank = G.appearances({ tier: 3 });
  assert.equal(blank.perYear, null);
  assert.match(blank.needs.join(' '), /residence/);
  assert.equal(G.appearances({ tier: 3, transient: false, confined: true }).suspended, true);
  /* A community corrections center is not a correctional institution, § 9799.15(e), (c). */
  assert.equal(G.appearances({ tier: 3, transient: false, confined: true, center: true }).suspended, false);
});
test('nine kinds of change are due in person within three business days, and never by phone', () => {
  assert.equal(G.CHANGES.length, 9);
  assert.equal(G.CHANGE_DAYS, 3);
  const r = words(rule('reg-tier3'));
  for (const c of G.CHANGES) assert.ok(r.includes(c), `the rule does not name “${c}”`);
});
test('telephone checks: only after the first three compliant years', () => {
  const ok = { tier: 3, years: 3, compliant: true, convictedMax: 0, transient: false, svp: false, failed: false };
  const a = x => G.phoneChecks({ ...ok, ...x }).answer;
  assert.equal(a({}), 'may');
  const r = G.phoneChecks(ok);
  assert.deepEqual([r.inPerson, r.byPhone], [1, 3]);
  assert.match(r.needs.join(' '), /State Police/);
  assert.equal(a({ years: 2.99 }), 'no');
  assert.equal(a({ compliant: false }), 'no');
  /* Months of the longest sentence for a conviction in those three years: one year exactly does not disqualify, more does. */
  assert.equal(a({ convictedMax: 12 }), 'may');
  assert.equal(a({ convictedMax: 13 }), 'no');
  assert.equal(a({ convictedMax: 24 }), 'no');
  assert.equal(a({ failed: true }), 'no', 'a conviction for failing to comply ends it');
  assert.equal(a({ transient: true }), 'review');
  assert.equal(a({ svp: true }), 'review');
  for (const k of ['years', 'compliant', 'convictedMax', 'transient', 'svp'])
    assert.equal(a({ [k]: null }), 'open', k + ' blank');
});
test('time in custody does not count, and time in a community center does', () => {
  /* 25 years from March 1, 2026 is March 1, 2051. 100 days in prison, both ends counted, move it to June 9, 2051. */
  const at = c => G.twentyFive({ from: '2026-03-01', confined: c }).on;
  assert.equal(at([]), '2051-03-01');
  assert.equal(at([{ from: '2030-01-01', to: '2030-04-10' }]), '2051-06-09');
  assert.equal(at([{ from: '2030-01-01', to: '2030-04-10', center: true }]), '2051-03-01');
  assert.equal(G.twentyFive({ from: '2026-03-01', confined: null }).on, null);
});
test('the 25-year petition: the day before, the day, a later release, a conviction, a refusal', () => {
  const ok = { tier: 3, from: '2001-03-01', released: '', convictions: [], confined: [], on: '2026-03-01' },
    a = x => G.exemption({ ...ok, ...x }).answer;
  assert.equal(a({}), 'may ask');
  assert.equal(a({ on: '2026-02-28' }), 'not yet');
  assert.equal(a({ tier: 2 }), 'no');
  assert.equal(a({ tier: 1 }), 'no');
  /* § 9799.15(a.2)(1): punishable by more than one year. A third-degree misdemeanor is punishable by exactly one. */
  assert.equal(a({ convictions: [{ date: '2015-06-01', max: 12 }] }), 'may ask');
  assert.equal(a({ convictions: [{ date: '2015-06-01', max: 24 }] }), 'not yet');
  assert.equal(a({ convictions: [{ date: '2015-06-01', max: null }] }), 'open');
  /* The later of the two dates counts: release after the most recent conviction for any offense. */
  assert.equal(a({ released: '2010-07-01' }), 'not yet');
  assert.equal(G.exemption({ ...ok, released: '2010-07-01' }).on, '2035-07-01');
  assert.equal(a({ released: null }), 'open');
  assert.equal(a({ confined: null }), 'open');
  /* Five more years after a refusal becomes final. */
  assert.equal(a({ refused: '2024-01-01' }), 'not yet');
  assert.equal(G.exemption({ ...ok, refused: '2024-01-01' }).on, '2029-01-01');
  for (const x of [G.exemption(ok), G.exemption({ ...ok, on: '2060-01-01' })])
    assert.match(x.why, /court (?:decides|may refuse)/);
});

/* ---- reentry supervision ---- */
test('§ 6137.2: just below, at and above a 4-year aggregate minimum', () => {
  const ok = { state: true, minimum: 48, life: false, death: false, ineligible: false, tier3: false },
    r = x => S.reentry({ ...ok, ...x });
  assert.equal(r({}).answer, 'yes');
  assert.equal(r({}).months, 12);
  assert.equal(r({ minimum: { y: 3, m: 11, d: 29 } }).answer, 'no', '47 months and 29 days');
  assert.equal(r({ minimum: 47 }).answer, 'no');
  assert.equal(r({ minimum: { y: 4 } }).answer, 'yes');
  assert.equal(r({ minimum: 49 }).answer, 'yes');
  assert.equal(r({ minimum: 49 }).months, 12, 'one term, however long the minimum');
  assert.equal(r({ minimum: 36, upTo: 60 }).answer, 'if', 'a range that crosses 4 years');
  assert.equal(r({ minimum: 36, upTo: 48 }).answer, 'if');
  assert.equal(r({ minimum: 36, upTo: 47 }).answer, 'no');
  assert.equal(r({ minimum: null }).answer, 'open');
  assert.equal(r({ state: false }).answer, 'no');
  assert.equal(r({ state: null }).answer, 'open');
  /* The RRRI minimum plays no part: an ordinary minimum of 48 months has an RRRI minimum of 40. */
  assert.equal(r({ rrri: 40 }).answer, 'yes');
});
test('§ 6137.2: life, death, no parole eligibility and § 9718.5 each end it, and a blank stays open', () => {
  const ok = { state: true, minimum: 60, life: false, death: false, ineligible: false, tier3: false };
  for (const k of ['life', 'death', 'ineligible', 'tier3']) {
    assert.equal(S.reentry({ ...ok, [k]: true }).answer, 'no', k);
    assert.equal(S.reentry({ ...ok, [k]: null }).answer, 'open', k + ' blank');
  }
});
test('§ 6137.2(c): parole from the Board during the same incarceration satisfies the 12 months', () => {
  const a = p => S.reentryServed(p).answer;
  assert.equal(a('board'), 'yes');
  assert.equal(a('none'), 'no');
  assert.equal(a(''), 'open');
  assert.match(S.reentryServed('').why, /if the (?:Parole )?Board grants parole/);
  assert.equal(a('judge'), 'review');
  assert.equal(a('earlier'), 'review');
});
/* Lines by the matrix, 204 Pa. Code § 303a.16: gravity score 18 with a prior record score of 0 is 36 to 48 months, 17 is 30 to 42, 14 is 16 to 22, 15 is 20 to 26. */
const CLEAR = { violent: 'none', sexual: 'none', list: [] },
  line = ogs =>
    list.find(e => {
      if (String(e.ogs) !== ogs || !/^(?:18|35)/.test(e.cite)) return false;
      /* The matrix alone decides these cases: an empty record, no other result and no § 9718.5. */
      const v = M.caseView(caseOf([charge(e.id)], { prs: '0', dates, history: CLEAR }));
      return !v.totals.scenarios.length && v.consequences.every(m => m.rule.id !== 'sexprob-tier3');
    }).id,
  reentryNote = v => v.notes.filter(n => /reentry supervision/.test(n.text));
test('the note beside the totals appears at a 4-year total minimum and not below it', () => {
  const top = (...ogs) =>
    reentryNote(
      M.caseView(
        caseOf(
          ogs.map(o => charge(line(o))),
          { prs: '0', dates, history: CLEAR },
        ),
      ),
    ).length;
  assert.equal(top('18'), 1, 'a range that ends at 48 months');
  assert.equal(top('17'), 0, 'a range that ends at 42 months');
  assert.equal(top('14', '15'), 1, '22 and 26 months one after the other make exactly 48');
  assert.equal(top('14', '14'), 0, '22 and 22 months make 44');
  /* 24 to less than 30 and 12 to 18 months: less than 48 in all. */
  assert.equal(top('16', '13'), 0, 'a total that stays under 48 months');
});
test('the note says what satisfies the 12 months and who is left out, on every surface', async () => {
  const s = caseOf([charge(98)], { prs: '0', dates }),
    v = M.caseView(s),
    said = await everywhere(s),
    [n] = reentryNote(v);
  assert.match(n.text, /If the total minimum in state prison is four years or more/);
  assert.match(n.text, /12 months of reentry supervision/);
  assert.match(
    n.text,
    /parole[^.]*Parole Board[^.]*same incarceration[^.]*satisf|Parole Board[^.]*parole[^.]*same incarceration[^.]*satisf|parole the Parole Board grants during the same incarceration satisfies/,
  );
  assert.match(n.text, /life/);
  assert.match(n.text, /ineligible for parole/);
  assert.match(n.text, /§ 9718\.5/);
  assert.match(n.text, /not in the totals/);
  assert.equal(n.cite, '61 Pa.C.S. § 6137.2');
  for (const k of ['totals', 'short', 'full']) assert.match(said[k], /same incarceration/, k);
  /* The client reads the same limits without section numbers. */
  assert.match(said.client, /four years or more/);
  assert.match(said.client, /12 months of supervision/);
  assert.match(said.client, /Parole Board grants you parole[^.]*counts as served/);
  assert.match(said.client, /life sentence/);
  nowhere(
    said,
    /the law adds 12 months|12 months of reentry supervision (?:comes after it|follows the whole sentence)\. (?:That|It) is not in the totals/i,
    'the extra year without its condition',
  );
});
test('a longer minimum that an earlier conviction could bring also raises the 12 months', () => {
  /* § 2718, 16 to 22 months under the guidelines, at least 10 years under § 9714(a)(1). */
  const known = {
      violent: 'some',
      list: [
        {
          id: 'p1',
          kind: 'violent',
          how: 'conviction',
          listed: 'yes',
          offense: '2014-01-10',
          convicted: '2015-05-01',
          sentenced: '2015-08-01',
          event: 'A',
        },
      ],
    },
    at = history => reentryNote(M.caseView(caseOf([charge(163)], { prs: '1', dates, history }))).length;
  assert.equal(at(known), 1);
  assert.equal(at({ violent: 'none', list: [] }), 0, 'no earlier conviction, and the range ends at 22 months');
});
test('never beside a Tier III count or a life sentence', () => {
  const v = l =>
    M.caseView(
      caseOf(
        l.map(id => charge(id)),
        { prs: '0', dates, history: NONE },
      ),
    );
  assert.equal(reentryNote(v([265])).length, 0);
  assert.equal(reentryNote(v([98, 265])).length, 0);
  assert.ok(v([98, 265]).consequences.every(m => m.rule.id !== 'reentry-supervision'));
  const murder =
    list.find(e => /^18 Pa\.C\.S\. § 2502\(a\)/.test(e.cite) && /^H/.test(String(e.ogs))) ||
    list.find(e => /^Murder/.test(e.cls));
  assert.equal(reentryNote(v([murder.id, 98])).length, 0);
  assert.ok(v([murder.id, 98]).consequences.every(m => m.rule.id !== 'reentry-supervision'));
});
/* Kramer, 2025 PA Super 282, slip op. 11–13, called a separate term for each Tier III count warranted and not expressly required. One term of three years is sure, and more is possible. */
test('two Tier III counts: three years are sure, and whether each count adds its own is left open on every surface', async () => {
  const notes = l =>
      M.caseView(caseOf(l, { prs: '0', dates, history: NONE })).notes.filter(n => /§ 9718\.5/.test(n.cite)),
    open = /whether each of these charges adds three years of its own is not settled/i,
    two = [charge(292), charge(292)],
    said = await everywhere(caseOf(two, { prs: '0', dates, history: NONE }));
  assert.equal(notes(two).length, 1);
  assert.match(flat(notes(two)[0].text), /adds three years of probation/);
  assert.match(flat(notes(two)[0].text), open);
  assert.match(flat(notes(two)[0].cite), /^42 Pa\.C\.S\. § 9718\.5; Commonwealth v\. Kramer, 2025 PA Super 282$/);
  for (const k of ['totals', 'short', 'full']) assert.match(said[k], open, k);
  assert.match(said.client, /could be more than three years/i);
  nowhere(said, /\b(?:6|six) years of probation|three years for each/i, 'a second term stated as sure');
  /* One such count, one beside another offense, and one that is not counted: nothing is left open. */
  for (const l of [
    [charge(292)],
    [charge(292), charge(85)],
    [charge(292), charge(292, {}, { outcome: 'withdrawn' })],
  ]) {
    assert.equal(notes(l).length, 1);
    assert.doesNotMatch(flat(notes(l)[0].text), open);
    assert.equal(flat(notes(l)[0].cite), '42 Pa.C.S. § 9718.5');
  }
});
/* § 9718.5(c): “no authority in a court to impose … a lesser period of probation.” § 9771(a): inherent power to end supervision at any time, kept by § 9774.1(j). No decision joins the two. */
test('whether a court can end the three years early is left open, and never stated as a power or a bar', async () => {
  for (const id of ['sexprob-tier3', 'sexprob-prior']) {
    const t = flat(rule(id).relief);
    assert.match(t, /not settled whether a court can later end these three years early/, id);
    assert.match(t, /Section 9718\.5\(c\)/, id);
    assert.match(t, /§ 9771\(a\)/, id);
    assert.ok(
      rule(id).authority.some(a => flat(a.cite) === '42 Pa.C.S. § 9771(a)'),
      id,
    );
  }
  const s = first(292, NONE);
  assert.match((await pages('full', s)).join(' '), /not settled whether a court can later end these three years early/);
  nowhere(
    await everywhere(s),
    /three years (?:can|may) be ended|no court can end|cannot be ended early/i,
    'an open question stated as settled',
  );
});
test('months of probation are never read as time in custody', async () => {
  const { monthsIn } = await server.ssrLoadModule('/src/engine/after.mjs');
  /* 25 years are 300 months. The 6 months of probation of a first DUI, 75 Pa.C.S. § 3804(a)(1)(i), add nothing to them. */
  for (const [say, months] of [
    ['6 months of probation', 0],
    ['1 month of probation', 0],
    ['4 to 7 months', 7],
    ['12 years and 6 months', 150],
    ['90 days', 0],
    ['25 years, and 6 months of probation', 300],
    ['12 months, and 6 months of probation', 12],
    ['12 years and 6 months', 150],
    ['1 month', 1],
  ])
    assert.equal(monthsIn(say), months, say);
});
test('the reentry rule states the duty, the exceptions, what satisfies it and which minimum counts', () => {
  const r = rule('reentry-supervision'),
    t = words(r);
  assert.equal(r.status, 'depends');
  assert.match(t, /The court must impose it/);
  assert.match(t, /parole[^.]*same incarceration satisfies it/i);
  assert.match(t, /ordinary minimum[^.]*not the RRRI minimum/);
  assert.match(t, /death or life sentence/);
  assert.match(t, /ineligible for parole/);
  assert.match(t, /§ 9718\.5/);
  assert.ok(r.authority.some(a => /Mumford, 2026 PA Super 31/.test(a.cite)));
});

/* ---- short sentence parole ---- */
test('the RRRI minimum: three-fourths up to three years, five-sixths above', () => {
  for (const [m, r] of [
    [24, 18],
    [32, 24],
    [36, 27],
    [48, 40],
    [60, 50],
  ])
    assert.equal(S.rrriMinimum(m), r, m + ' months');
  assert.ok(Math.abs(S.rrriMinimum(37) - 30.8333) < 0.001);
});
const SHORT = {
  state: true,
  minimum: 24,
  rrri: false,
  excluded: 'no',
  weapon: 'no',
  pending: 'none',
  hold: 'none',
  misconduct: 'none',
};
test('§ 6137.1: at and just over 2 years, by the shorter of the two minimums', () => {
  const a = x => S.shortSentence({ ...SHORT, ...x }).answer;
  assert.equal(a({}), 'may');
  assert.equal(a({ minimum: { y: 2, d: 1 } }), 'no', '24 months and a day');
  assert.equal(a({ minimum: 12 }), 'may');
  assert.equal(a({ minimum: 32, rrri: 24 }), 'may');
  assert.equal(a({ minimum: { m: 32, d: 1 }, rrri: { m: 24, d: 1 } }), 'no');
  assert.equal(a({ minimum: 36, rrri: 27 }), 'no');
  assert.equal(a({ minimum: 32, rrri: false }), 'no', 'no RRRI minimum was imposed');
  assert.equal(a({ minimum: 32, rrri: null }), 'open', 'nobody said whether there is one');
  assert.equal(a({ minimum: 12, rrri: null }), 'may', 'the ordinary minimum already fits');
  assert.equal(a({ minimum: null }), 'open');
  assert.equal(a({ state: false }), 'no');
  assert.equal(a({ state: null }), 'open');
});
test('§ 6137.1: exclusions, a pending charge, a hold and misconduct', () => {
  const r = x => S.shortSentence({ ...SHORT, ...x }),
    a = x => r(x).answer;
  assert.equal(a({ excluded: 'yes' }), 'no');
  assert.equal(a({ excluded: '' }), 'open');
  /* (a)(3) also reaches an earlier finding of guilt for an offense with a deadly weapon or under chapter 61, once the prosecutor demonstrates it. */
  assert.equal(a({ weapon: 'yes' }), 'review');
  assert.match(r({ weapon: 'yes' }).why, /prosecutor/);
  assert.equal(a({ weapon: '' }), 'open');
  /* (a)(6): only a charge whose conviction would itself shut the person out. (b.1)(2): “a pending felony charge or outstanding felony arrest warrant or detainer”. Whether “felony” limits “detainer” is not settled, so any other detainer needs review. */
  assert.equal(a({ pending: 'excluding' }), 'no');
  assert.equal(a({ pending: 'felony' }), 'no');
  assert.equal(a({ pending: 'misdemeanor' }), 'may');
  assert.equal(a({ pending: '' }), 'open');
  assert.equal(a({ hold: 'felony' }), 'no');
  assert.equal(a({ hold: 'to that detainer' }), 'may', 'parole to a detainer on an underlying felony charge');
  for (const hold of ['misdemeanor', 'other']) {
    assert.equal(a({ hold }), 'review', hold + ': a misdemeanor, probation, parole or immigration detainer');
    assert.match(r({ hold }).why, /not settled/, hold);
  }
  assert.equal(a({ hold: '' }), 'open');
  assert.equal(a({ misconduct: 'major' }), 'no');
  assert.equal(a({ misconduct: 'minor' }), 'may');
  assert.equal(a({ misconduct: 'pending' }), 'open');
  assert.equal(a({ misconduct: '' }), 'open');
  /* A bar that is known decides, whatever else is still blank. */
  assert.equal(a({ excluded: 'yes', hold: '', misconduct: '' }), 'no');
});
test('§ 6137.1(b): at the minimum date, or within 30 days of a commitment after it, and never a promise', () => {
  const on = S.shortSentence({ ...SHORT, minimumDate: '2027-05-10', committed: '2026-06-01' });
  assert.deepEqual([on.by, on.from], ['2027-05-10', 'minimum']);
  const late = S.shortSentence({ ...SHORT, minimumDate: '2026-05-10', committed: '2026-06-01' });
  assert.deepEqual([late.by, late.from], ['2026-07-01', 'commitment']);
  assert.equal(S.shortSentence({ ...SHORT }).by, '');
  /* 32 months with an RRRI minimum of 24. The approval falls due at the earlier date. The 30-day sentence names only the ordinary minimum date, so a commitment between the two dates needs review. */
  const two = committed =>
    S.shortSentence({ ...SHORT, minimum: 32, rrri: 24, minimumDate: '2027-05-10', rrriDate: '2026-09-10', committed });
  assert.deepEqual([two('2026-06-01').by, two('2026-06-01').from], ['2026-09-10', 'minimum']);
  assert.deepEqual([two('2027-05-11').by, two('2027-05-11').from], ['2027-06-10', 'commitment']);
  assert.equal(two('2026-09-10').by, '2026-09-10', 'committed on the RRRI date itself');
  assert.deepEqual([two('2026-09-11').answer, two('2026-09-11').by], ['review', '']);
  assert.deepEqual([two('2027-05-10').answer, two('2027-05-10').by], ['review', '']);
  for (const x of [on, late]) {
    assert.match(x.why, /Board/);
    assert.doesNotMatch(x.why, /will be released|release date is|must be released/);
  }
});
test('the app states short sentence parole, its exclusions and its limits', async () => {
  const v = M.caseView(caseOf([charge(1504)], { prs: '1', dates })),
    m = v.consequences.find(x => x.rule.id === 'short-parole');
  assert.ok(m, 'a Drug Act misdemeanor of up to 3 years can bring a short state sentence');
  assert.equal(m.status, 'depends');
  const t = words(m.rule);
  for (const re of [
    /2 years or less/,
    /RRRI minimum/,
    /without an interview/,
    /personal injury crime/,
    /[Ff]irearms/,
    /deadly weapon/,
    /regist/,
    /drug amount/,
    /pending felony|felony charge/,
    /detainer/,
    /misconduct/,
    /not a promised release date/,
    /found guilty[^.]*deadly weapon/,
    /other detainer[^.]*not settled/,
    /30 days of a commitment after the minimum date/,
  ])
    assert.match(t, re);
  assert.ok(m.rule.authority.some(a => flat(a.cite) === '61 Pa.C.S. § 6137.1'));
  const full = (await pages('full', caseOf([charge(1504)], { prs: '1', dates }))).join(' ');
  assert.match(full, /not a promised release date/);
});
/* 18 P.S. § 11.103 makes every offense under 18 Pa.C.S. chapters 25, 27, 29, 31 and 37 a personal injury crime, a third-degree misdemeanor included. § 4503 of Title 61 spares that one for RRRI. § 6137.1 does not. */
test('§ 6137.1(a): the listed offenses are shut out, and so is a count beside one', () => {
  const at = l => {
    const v = M.caseView(
      caseOf(
        l.map(id => charge(id)),
        { prs: '1', dates },
      ),
    );
    return l.map((_, i) => subject(v, i + 1, 'short-parole'));
  };
  const m3 = list.find(e => /^18 Pa\.C\.S\. § 2701\(/.test(e.cite) && e.cls === 'M-3').id,
    gun = list.find(e => /^18 Pa\.C\.S\. § 6106\(a\)\(1\)/.test(e.cite) && e.cls === 'F-3').id,
    robbery = list.find(e => /^18 Pa\.C\.S\. § 3701\(a\)\(1\)\(v\)/.test(e.cite)).id;
  assert.deepEqual(at([85]), [['short-parole-excluded']]);
  assert.deepEqual(at([gun]), [['short-parole-excluded']]);
  assert.deepEqual(at([robbery]), [['short-parole-excluded']]);
  assert.deepEqual(at([430]), [['short-parole']], 'felony theft is not on the list');
  assert.deepEqual(at([85, 1504])[1], ['short-parole-beside']);
  assert.deepEqual(at([m3, 1504])[1], ['short-parole-beside'], 'a third-degree misdemeanor assault counts too');
  assert.deepEqual(at([982, 1504])[1], ['short-parole']);
  assert.deepEqual(at([982]), [[]], 'one count of up to a year is never a state sentence');
});
test('the coverage note no longer says that short sentence parole is left out', () => {
  assert.doesNotMatch(JSON.parse(fs.readFileSync('rules/sentencing.json', 'utf8')).coverage, /short sentence parole/);
});

/* ---- § 9774.1 ---- */
const review = (l, i, more = {}) => {
  const v = M.caseView(caseOf(l, { prs: '1', dates, ...more }));
  return {
    v,
    ids: subject(v, i, 'probation-review'),
    get: id => v.consequences.find(m => m.rule.id === id && m.ids.includes(i)),
  };
};
for (const [n, ex] of [
  ['simple assault with the family flag', () => charge(85, { dv: true })],
  ['stalking', () => charge(2302)],
])
  for (const first of [true, false])
    test(`repeat possession on probation ${
      first ? 'after' : 'before'
    } ${n}: whether it can be reviewed is open`, async () => {
      const l = first ? [ex(), charge(1504)] : [charge(1504), ex()],
        [i, by] = first ? [2, 1] : [1, 2],
        r = review(l, i);
      assert.deepEqual(r.ids, ['pr-other-excluded']);
      const m = r.get('pr-other-excluded');
      assert.equal(m.status, 'review');
      assert.match(M.whose(m), new RegExp(`Charge ${i}, because of charge ${by}`));
      const t = words(m.rule);
      assert.match(t, /9774\.1/);
      assert.match(t, /9771/);
      assert.match(t, /separate conduct in separate episodes|separate episodes/);
      const full = (await pages('full', caseOf(l, { prs: '1', dates }))).join(' ');
      assert.match(full, /because of charge/);
    });
test('without the family flag the assault may still be excluded, so both readings show, each with its condition', () => {
  const r = review([charge(85), charge(1504)], 2);
  assert.deepEqual(r.ids, ['pr-misd', 'pr-other-may']);
  const m = r.get('pr-other-may');
  assert.equal(m.status, 'depends');
  assert.match(M.needsOf(m), /family or household member/);
  assert.match(M.needsOf(m), /probation is imposed/);
  assert.deepEqual(m.each.find(x => x.id === 2).by, [1]);
});
test('the question ends when the excluded count is dropped, and the ordinary rule is back', () => {
  for (const c of [charge(85, { dv: true }), charge(2302)]) {
    const v = M.caseView(caseOf([{ ...c, outcome: 'withdrawn' }, charge(1504)], { prs: '1', dates }));
    assert.deepEqual(subject(v, 2, 'probation-review'), ['pr-misd']);
  }
  assert.deepEqual(review([charge(982), charge(1504)], 2).ids, ['pr-misd']);
});
test('an exclusion counts only where probation is imposed on that count', () => {
  const ask = (probation, excluded) =>
    S.companion([
      { id: 1, probation, excluded },
      { id: 2, probation: true, excluded: 'no' },
    ])[1];
  assert.equal(ask(true, 'yes').answer, 'unclear');
  assert.equal(ask(false, 'yes').answer, 'ordinary', 'jail alone on the excluded count');
  assert.equal(ask(null, 'yes').answer, 'unclear if');
  assert.match(ask(null, 'yes').needs.join(' '), /probation is imposed on charge 1/);
  assert.equal(ask(true, 'open').answer, 'unclear if');
  assert.match(ask(true, 'open').needs.join(' '), /charge 1 is excluded/);
  assert.equal(ask(false, 'open').answer, 'ordinary');
  assert.equal(ask(true, 'no').answer, 'ordinary');
  const own = p => S.companion([{ id: 1, probation: p, excluded: 'yes' }])[0].answer;
  assert.deepEqual([own(true), own(null), own(false)], ['excluded', 'excluded', 'no probation']);
});
test('the rule says that the exclusion turns on probation for that count', () => {
  for (const id of ['pr-other-excluded', 'pr-other-may'])
    assert.match(words(rule(id)), /probation (?:is|was) imposed/, id);
});
test('half of the term or 2 and 4 years, and never before 12 months', () => {
  const at = (felony, l) => l.map(m => S.reviewMonths({ months: m, felony }));
  assert.deepEqual(at(false, [12, 18, 24, 36, 48, 60, 120]), [12, 12, 12, 18, 24, 24, 24]);
  assert.deepEqual(at(true, [24, 60, 84, 96, 120, 240]), [12, 30, 42, 48, 48, 48]);
  assert.equal(S.reviewMonths({ months: null, felony: true }), null);
  assert.equal(S.reviewMonths({ months: 36, felony: null }), null);
});
test('consecutive terms: half of the total, 2 years for misdemeanors from one episode, 4 for a felony or separate episodes', () => {
  const three = [24, 24, 24].map(months => ({ months, felony: false })),
    at = (terms, episodes) => S.reviewTogether({ terms, episodes });
  assert.equal(at(three, 'one').months, 24);
  assert.equal(at(three, 'separate').months, 36);
  const open = at(three, '');
  assert.equal(open.months, null);
  assert.deepEqual(open.either, [24, 36]);
  assert.match(open.needs.join(' '), /episode/);
  const mixed = [
    { months: 24, felony: false },
    { months: 60, felony: true },
  ];
  assert.equal(at(mixed, 'one').months, 42);
  assert.equal(at(mixed, '').months, 42, 'a felony settles the 4 years, so the episodes do not matter');
  assert.equal(
    at(
      [
        { months: 84, felony: true },
        { months: 36, felony: false },
      ],
      'separate',
    ).months,
    48,
  );
  /* 12 and 12 months: half is 12 under either reading, so nothing is open. */
  assert.equal(
    at(
      [
        { months: 12, felony: false },
        { months: 12, felony: false },
      ],
      '',
    ).months,
    12,
  );
  assert.equal(S.reviewTogether({ terms: three, episodes: 'one', concurrent: true }).answer, 'review');
});
test('an earlier conference: 12 months after state parole, 6 for one achievement, 6 more on a felony, never under 12', () => {
  const at = x => S.earlier(x);
  assert.equal(at({ from: 30, felony: true, items: 1 }), 24);
  assert.equal(at({ from: 30, felony: true, items: 2 }), 18);
  assert.equal(at({ from: 24, felony: false, items: 1 }), 18);
  assert.equal(at({ from: 24, felony: false, items: 2 }), 18, 'a second one helps only on a felony');
  assert.equal(at({ from: 48, felony: true, stateParole: 12, clean: true }), 36);
  assert.equal(at({ from: 48, felony: true, stateParole: 11, clean: true }), 48);
  assert.equal(at({ from: 48, felony: true, stateParole: 24, clean: false }), 48);
  assert.equal(at({ from: 48, felony: true, stateParole: 12, clean: true, items: 2 }), 24);
  assert.equal(at({ from: 18, felony: false, items: 1 }), 12);
  assert.equal(at({ from: 12, felony: false, items: 1 }), 12);
});
test('the dates around the conference: the report 30 days before, the conference within 60 days after', () => {
  /* Sentenced January 15, 2026 to 24 months on a misdemeanor: 12 months is January 15, 2027. Thirty days before is December 16, 2026. Sixty days after is March 16, 2027. */
  assert.deepEqual(S.conference('2026-01-15', 12), { eligible: '2027-01-15', report: '2026-12-16', by: '2027-03-16' });
  assert.equal(S.conference('', 12), null);
  assert.equal(S.conference('2026-01-15', null), null);
});
test('the review rules state the 60 days, the waiver, the original sentencing date and § 9771', () => {
  for (const [id, years, more] of [
    ['pr-misd', /2 years or half/, /separate conduct in separate episodes/],
    ['pr-felony', /4 years or half/, /half of the total/],
  ]) {
    const t = words(rule(id));
    assert.match(t, years, id);
    assert.match(t, /60 days/, id);
    assert.match(t, /12 months from the original sentencing date|12 months from sentencing/, id);
    assert.match(t, /June 11, 2024/, id);
    assert.match(t, more, id);
    assert.match(t, /12 months earlier/, id);
    assert.match(t, /6 months earlier/, id);
    /* § 9774.1(e)(2): the waiver also needs proof that the report was sent to everyone entitled to it. */
    assert.match(t, /no one objects[^.]*30 days[^.]*sent to everyone entitled/, id);
    assert.match(t, /9771/, id);
    assert.doesNotMatch(t, /Early termination is presumed/, id);
  }
  /* The exclusion for simple assault does not mention an attempt, so the app does not decide it. */
  assert.equal(rule('pr-assault').inchoate, 'depends');
  for (const id of ['pr-excluded', 'pr-excluded-homicide', 'pr-assault', 'pr-other-excluded'])
    assert.match(words(rule(id)), /separate power[^.]*end probation|end probation early/, id);
});

/* ---- § 9771, credit, backtime, who decides ---- */
test('§ 9771(c)(2): 14 days, 30 days, no cap, counted by earlier findings', () => {
  assert.equal(S.technicalCap(0).days, 14);
  assert.equal(S.technicalCap(1).days, 30);
  assert.equal(S.technicalCap(2).days, null);
  for (const n of [2, 3]) {
    assert.equal(S.technicalCap(n).answer, 'no day cap');
    assert.match(S.technicalCap(n).why, /statutory maximum/, 'the sentence is still limited');
  }
  /* Commonwealth v. Yarnish, 2026 PA Super 213 (Sept. 24, 2026), slip op. 12-15. */
  assert.match(S.technicalCap(1).why, /whatever sentence followed/);
  assert.equal(S.technicalCap(null).answer, 'open');
  assert.equal(S.technicalCap(0).treatment, 30);
  for (const n of [0, 1, 2]) assert.match(S.technicalCap(n).why, /under review/);
});
test('a violation supports revocation only inside the probation term', () => {
  /* Rosario, 294 A.3d 338 (Pa. 2023): not before the term begins. Hitchner, No. 69 MAP 2024 (Pa. July 21, 2026): not after it ends. */
  const at = (on, x = {}) => S.inTerm({ starts: '2026-02-01', ends: '2027-01-31', on, ...x }).answer;
  assert.equal(at('2026-01-31'), 'no', 'on state parole, the day before probation begins');
  assert.equal(at('2026-02-01'), 'possible');
  assert.equal(at('2027-01-31'), 'possible', 'the last day');
  assert.equal(at('2027-02-01'), 'no');
  assert.equal(at('2026-06-01', { starts: '' }), 'review', 'the start is in doubt');
  assert.equal(at('2026-06-01', { ends: '' }), 'open');
  assert.equal(at(''), 'open');
});
test('§ 9760: one day in custody goes to one sentence, by the reason for the custody', () => {
  const get = x =>
      S.creditDay({
        credited: false,
        serving: false,
        newCharge: false,
        detainer: 'none',
        same: false,
        ended: 'prison',
        older: 'probation',
        ...x,
      }),
    day = x => get(x).to;
  assert.equal(day({ newCharge: true }), 'new', 'bail unmet');
  assert.equal(day({ newCharge: true, detainer: 'parole' }), 'new', 'bail unmet and a Board detainer');
  assert.equal(day({ newCharge: true, detainer: 'probation', same: true }), 'new');
  assert.equal(
    day({ detainer: 'probation', same: true }),
    'new',
    'Phillips: bail posted, the detainer rests on the same conduct, and the older case ended only in probation',
  );
  assert.equal(
    day({ detainer: 'probation', same: true, older: 'confinement' }),
    'review',
    'Phillips did not decide a case in which the older case ended in confinement',
  );
  assert.equal(day({ detainer: 'probation', same: true, older: '' }), 'open');
  assert.equal(day({ detainer: 'parole' }), 'old', 'Gaito: held on the Board’s detainer alone');
  assert.equal(
    day({ detainer: 'parole', same: true }),
    'review',
    'the same conduct under a Board detainer is not settled',
  );
  assert.equal(day({ detainer: 'probation', same: false }), 'review');
  assert.match(get({ detainer: 'probation', same: false }).why, /revocation[^.]*under review|under review/);
  assert.equal(
    day({ newCharge: true, detainer: 'parole', ended: 'none' }),
    'old',
    'the new charge ended without a prison term',
  );
  assert.equal(
    day({ newCharge: true, detainer: 'parole', beyond: true }),
    'old',
    'a day beyond a shorter new sentence',
  );
  assert.equal(day({ credited: true, newCharge: true }), 'none', 'already credited to a separate sentence');
  /* Ellsworth, 97 A.3d 1255, 1257 (Pa. Super. 2014), and Merigris, 681 A.2d 194, 195 (Pa. Super. 1996). */
  assert.equal(day({ serving: true, newCharge: true }), 'none', 'already serving another sentence that day');
  assert.match(get({ serving: true, newCharge: true }).cite, /Ellsworth/);
  assert.equal(day({ detainer: 'other' }), 'open');
  for (const k of ['credited', 'serving', 'newCharge', 'same'])
    assert.equal(day({ detainer: 'probation', [k]: null }), 'open', k + ' blank');
  assert.equal(day({ detainer: '' }), 'open');
  assert.equal(day({ newCharge: true, ended: 'none' }), 'review', 'no sentence followed, § 9760(4)');
  assert.equal(day({ newCharge: true, detainer: 'parole', ended: '' }), 'open');
});
test('§ 9760(4): overlapping custody, prior credit and a duplicate day', () => {
  /* January 1 through 31 is 31 days, February 1 through 10 is 10. */
  const custody = [
    { from: '2026-01-01', to: '2026-01-31' },
    { from: '2026-01-20', to: '2026-02-10' },
  ];
  assert.equal(S.daysIn(custody), 41, 'the overlap counts once');
  const ok = S.creditLedger(custody, [
    { sentence: 'A', from: '2026-01-01', to: '2026-01-31' },
    { sentence: 'B', from: '2026-02-01', to: '2026-02-10' },
  ]);
  assert.deepEqual([ok.custody, ok.credited, ok.twice, ok.outside, ok.answer], [41, 41, 0, 0, 'yes']);
  const twice = S.creditLedger(custody, [
    { sentence: 'A', from: '2026-01-01', to: '2026-01-31' },
    { sentence: 'B', from: '2026-01-25', to: '2026-02-10' },
  ]);
  assert.deepEqual([twice.credited, twice.twice, twice.answer], [41, 7, 'no'], 'January 25 through 31 is given twice');
  /* Whether one day may stand against two sentences that run together has no authority here, so it is for review. */
  const together = S.creditLedger(custody, [
    { sentence: 'A', from: '2026-01-01', to: '2026-01-31' },
    { sentence: 'B', from: '2026-01-01', to: '2026-01-31', concurrentWith: 'A' },
  ]);
  assert.deepEqual([together.credited, together.twice, together.shared, together.answer], [31, 0, 31, 'review']);
  const outside = S.creditLedger(custody, [{ sentence: 'A', from: '2026-01-01', to: '2026-02-12' }]);
  assert.deepEqual([outside.outside, outside.answer], [2, 'no'], 'two days on the street');
});
test('backtime is what is left of the old sentence, and it is not credit', () => {
  /* The figures of Herman v. Pa. Parole Bd., No. 735 C.D. 2026 (Pa. Cmwlth. Dec. 24, 2026): 2,155 days less 1,747 is 408, less 50 is 358, and 358 days from March 6, 2026 is February 27, 2027. */
  assert.equal(S.backtime({ sentence: 2155, served: 1747 }).days, 408);
  assert.deepEqual(S.backtime({ sentence: 2155, served: 1747, credit: 50, from: '2026-03-06' }), {
    days: 358,
    ends: '2027-02-27',
  });
  assert.equal(S.backtime({ sentence: null, served: 1747 }).days, null);
  /* 61 Pa.C.S. § 6138(a)(5), (5.1): the old term first before a new state, federal or out-of-state one, the new one first where it is a county term. */
  assert.equal(S.servedFirst({ paroledFrom: 'state', next: 'state' }), 'old');
  assert.equal(S.servedFirst({ paroledFrom: 'state', next: 'elsewhere' }), 'old');
  assert.equal(S.servedFirst({ paroledFrom: 'state', next: 'county' }), 'new');
  /* (a)(5)(ii): paroled from a county prison with the new term in that same prison, the old balance comes first. (iii): in all other cases the new term does. */
  assert.equal(S.servedFirst({ paroledFrom: 'county', next: 'same county' }), 'old');
  assert.equal(S.servedFirst({ paroledFrom: 'county', next: 'county' }), 'new');
  assert.equal(S.servedFirst({ paroledFrom: 'county', next: 'state' }), 'new');
  assert.equal(S.servedFirst({ paroledFrom: '', next: 'state' }), 'open');
  assert.equal(S.servedFirst({ paroledFrom: 'state', next: '' }), 'open');
  /* In Herman the days ran from the parole from the new county term, not from the return to a prison he had never left. */
  assert.match(S.backtimeFrom({ paroledFrom: 'state', next: 'county' }), /parole or release from the new term/);
  assert.match(S.backtimeFrom({ paroledFrom: 'state', next: 'elsewhere' }), /available to the Parole Board/);
  assert.match(S.backtimeFrom({ paroledFrom: 'state', next: 'state' }), /return to custody/);
});
test('who decides release: the judge under 2 years in county, the Parole Board from state prison', () => {
  const who = (maximum, place) => S.whoDecides({ maximum, place }).by;
  assert.equal(who({ y: 1, m: 11, d: 29 }, 'county'), 'judge');
  assert.equal(who(24, 'state'), 'Parole Board');
  /* A term of 2 to under 5 years served in county custody under § 9762(b)(2) stays under the court: 61 Pa.C.S. § 6132(a)(2)(ii), (b); 42 Pa.C.S. § 9776(a). */
  assert.equal(who(24, 'county'), 'judge');
  assert.equal(who({ y: 4, m: 11, d: 29 }, 'county'), 'judge');
  assert.match(S.whoDecides({ maximum: 24, place: 'county' }).why, /consent/);
  assert.equal(who(60, 'county'), 'review', 'five years or more belongs in state prison');
  assert.equal(who(60, 'state'), 'Parole Board');
  assert.equal(who(23, 'state'), 'review');
  assert.equal(who(24, ''), 'open');
  assert.equal(who(null, 'state'), 'open');
});
test('no surface gives a release date, and each one says what the figures leave out', async () => {
  for (const s of [
    caseOf([charge(98)], { prs: '1', dates }),
    caseOf([charge(85, { dv: true }), charge(1504)], { prs: '1', dates }),
    caseOf([charge(98)], { prs: '1', dates, offer: [{ ...charge(102), uid: 'o1' }], side: 'offer' }),
  ]) {
    const said = await everywhere(s);
    nowhere(
      said,
      /will be released|(?<!promised |[Nn]o )release date is (?!not)|is released (?:on|after)|gets? out (?:on|after)|(?<!no )(?<!not )guaranteed (?:parole|release)/i,
      'a promised release',
    );
    /* Since December 27, 2026 all four say it in the accepted words of A06. Before that the lawyer read “No release date is calculated. Credit for time in custody, another sentence, backtime or a detainer can change it.” */
    for (const k of ['totals', 'short', 'full', 'client'])
      assert.match(
        said[k],
        /The judge’s sentence, custody credit, other holds and parole decisions can affect release\. This page does not give a release date\./,
        k,
      );
  }
});
test('the note on release stands wherever custody is in question, and not beside probation alone', () => {
  const has = (ids, prs) =>
    M.caseView(
      caseOf(
        ids.map(id => (Array.isArray(id) ? charge(...id) : charge(id))),
        { prs, dates },
      ),
      /* The note is known by its accepted words, A06, since December 27, 2026. */
    ).notes.some(n => /This page does not give a release date/.test(n.text));
  /* § 5503(a)(1), a misdemeanor of the third degree, has a range of 12 months of probation at a score of 0. */
  assert.equal(has([982], '0'), false, 'probation alone');
  assert.equal(has([982, 1927], '0'), false, 'two counts of probation');
  assert.equal(has([430], '0'), true, 'a range of 1 to 4 months');
  assert.equal(has([982, 430], '0'), true, 'probation beside confinement');
  assert.equal(has([982], null), true, 'no prior record score, so no range');
  /* A first DUI with refused testing: at least 72 consecutive hours, 75 Pa.C.S. § 3804(c)(1)(i), once the test and the admission are entered. Custody stays in question while they are missing. A blood test without a
     warrant leaves the 6 months of probation of § 3804(a)(1)(i). */
  assert.equal(
    has([[1944, { refusedTest: 'breath', refusedProof: 'admitted' }]], '0'),
    true,
    'a mandatory minimum in custody',
  );
  assert.equal(has([1944], '0'), true, 'a mandatory minimum that rests on a condition');
  assert.equal(has([[1944, { refusedTest: 'none' }]], '0'), false, 'probation alone, § 3804(a)(1)');
});

/* ---- the guide ---- */
test('the guide keeps the review conference, § 9771, credit and revocation apart', () => {
  const guide = JSON.parse(fs.readFileSync('content/guide.json', 'utf8')),
    t = id => {
      const e = guide.find(x => x.id === id);
      return e ? flat([...e.body, ...(e.bullets || []), ...e.authority.map(a => a.cite)].join(' ')) : '';
    };
  assert.match(t('probation'), /June 11, 2024/);
  assert.match(t('probation'), /within 60 days/);
  assert.match(t('probation'), /12 months from the original sentencing date/);
  assert.match(t('probation'), /not settled whether another count/);
  /* § 9774.1(g)(1) stops the court from ending probation under that section. It does not cancel the conference. */
  assert.match(t('probation'), /conference is still held/);
  assert.match(t('probation'), /defendant must ask|defendant’s own motion/);
  assert.match(t('probation'), /simple assault against a family or household member/);
  assert.match(t('probation'), /§ 9771[^.]*at any time|at any time[^.]*§ 9771/);
  assert.match(t('credit'), /If the older case ends only in probation[^.]*Phillips|ends only in probation/);
  assert.match(t('credit'), /Phillips, 344 A\.3d 360/);
  assert.match(t('credit'), /Ellsworth, 97 A\.3d 1255/);
  assert.match(t('credit'), /Gaito/);
  assert.match(t('credit'), /same day is never credited to two separate sentences/);
  assert.match(t('credit'), /not settled/);
  assert.match(t('credit'), /[Bb]acktime/);
  assert.match(t('revocation'), /judge found/);
  assert.match(t('revocation'), /under review/);
  assert.match(t('revocation'), /Hitchner/);
  assert.match(t('revocation'), /three separate failures/);
  assert.match(t('revocation'), /Rosario/);
  assert.match(t('revocation'), /before the term began or after it ended/);
  assert.match(t('revocation'), /statutory maximum/);
  assert.match(t('parole'), /§ 6137\.1/);
  assert.match(t('parole'), /§ 6137\.2/);
  assert.match(t('parole'), /earliest possible parole date/);
  /* 42 Pa.C.S. § 9756(b)(3). */
  assert.match(t('parole'), /reentry plan/);
});
test('the dates the guide prints as examples are the ones the statute gives', () => {
  const guide = JSON.parse(fs.readFileSync('content/guide.json', 'utf8')).find(x => x.id === 'probation'),
    said = (guide.bullets || []).map(flat);
  /* Half of 24 is 12, half of 36 is 18, 60 on a misdemeanor stops at 24. Half of 60 is 30 on a felony, 120 stops at 48. */
  for (const [t, m, felony] of [
    [24, 12, false],
    [36, 18, false],
    [60, 24, false],
    [60, 30, true],
    [120, 48, true],
  ]) {
    assert.ok(
      said.some(b =>
        new RegExp(`${felony ? 'felony' : 'misdemeanor'}[^.]*\\b${t} months[^.]*\\b${m} months`, 'i').test(b),
      ),
      `${t} months on a ${felony ? 'felony' : 'misdemeanor'}`,
    );
    assert.equal(S.reviewMonths({ months: t, felony }), m);
  }
});

/* ---- as charged beside an offer ---- */
test('a plea that takes the excluded count away ends the question for the other one', async () => {
  const s = caseOf([charge(2302), charge(1504)], {
      prs: '1',
      dates,
      offer: [{ ...charge(1504), uid: 'o1' }],
      side: 'charged',
    }),
    x = M.compareView(s),
    ids = v =>
      v.consequences
        .filter(m => m.rule.subject === 'probation-review')
        .map(m => m.rule.id)
        .sort();
  assert.deepEqual(ids(x.a), ['pr-excluded-homicide', 'pr-other-excluded']);
  assert.deepEqual(ids(x.b), ['pr-misd']);
  const said = (await pages('full', s)).join(' ');
  assert.match(said, /What the offer changes/);
});
