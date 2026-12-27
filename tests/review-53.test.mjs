/* Item 11 of the repair list of December 26, 2026 [Z04]. A reviewer put two wrong statements into the rules, a felony conviction as a condition for discipline of a teacher and limits of 40 and 80 months for a drug record, and every test still passed. These read each sentence that the app, the Full report and the client’s sheet print on the two subjects, and compare it with the statute.
   The expected values stand here as they were worked out from the text of the act, never from the app. tools/mistakes.mjs puts each wrong statement into a copy of the project and shows that a test fails for it. */
import fs from 'node:fs';
import {
  test,
  assert,
  server,
  M,
  rules,
  list,
  done,
  flat,
  strings,
  charge,
  caseOf,
  everywhere,
  pages,
  nowhere,
} from './review/kit.mjs';
const { DRUG_COUNT } = await server.ssrLoadModule('/src/app/asks.js'),
  { noticesFor } = await server.ssrLoadModule('/src/app/currency.js'),
  { updateNotice } = await server.ssrLoadModule('/src/app/update.js'),
  PLAIN = JSON.parse(fs.readFileSync('content/plain.json', 'utf8')),
  GUIDE = JSON.parse(fs.readFileSync('content/guide.json', 'utf8'));
test.after(done);
const sentences = t => flat(t).match(/[^.!?]+(?:\.(?=\d)[^.!?]*)*[.!?]*/g) || [];

/* ---- the conduct of a teacher ---- */
/* 24 P.S. §§ 2070.9b(a)(1)(iii), (b) and 2070.9c(a): the Commission may discipline for what an educator did, once it finds one of the grounds that the act lists. How the criminal case ended, and the grade of the charge, are no part of that. */
const TEACHER = { children: true, childRole: ['school'], educator: 'yes' },
  CONDUCT = 'educator-other-discipline',
  /* No sentence about discipline has a reason to name a conviction, a finding of guilt or a grade: each of them would read as a condition. */
  DEMANDS = /\b(?:convict\w*|guilty|felon\w+|misdemeanors?)\b/i,
  /* The one other subject on the card: which papers a school administrator has to report. */
  REPORTS = /^\s*(?:The chief school administrator must report|A police criminal complaint, a criminal information)/;
const MISDEMEANOR = 982, // § 5503(a)(1), a third-degree misdemeanor
  FELONY = 430; // § 3921, a third-degree felony
const about = t => sentences(t).filter(s => !REPORTS.test(s));
const card = (v, id) => v.consequences.find(m => m.rule.id === id);

test('Z04: discipline of a teacher for conduct has no conviction and no grade as a condition, on a misdemeanor and on a felony', () => {
  for (const id of [MISDEMEANOR, FELONY])
    for (const outcome of ['', 'own', 'merged', 'unknown']) {
      const v = M.caseView(caseOf([charge(id, {}, { outcome })], { profile: TEACHER })),
        m = card(v, CONDUCT),
        at = `line ${id}, ${outcome || 'open'}`;
      assert.ok(m, at + ': the card is gone');
      assert.equal(m.status, 'review', at);
      assert.equal(M.needsOf(m), '', at + ': the card names a condition');
      assert.equal(m.rule.needs, undefined, at);
      const said = about(m.rule.title + '. ' + m.rule.text);
      for (const s of said) assert.doesNotMatch(s, DEMANDS, at);
      /* What the act does ask for, and what it does not. */
      const all = said.join(' ');
      assert.match(all, /[Cc]onduct alone/, at);
      assert.match(all, /whatever the grade/, at);
      assert.match(all, /the Commission finds a listed ground/, at);
      for (const end of ['acquittal', 'diversion', 'dismissal', 'withdrawal']) assert.match(all, new RegExp(end), at);
    }
});
test('Z04: the same card in the Full report and on the client’s sheet asks for no conviction either', async () => {
  const said = await everywhere(caseOf([charge(MISDEMEANOR)], { profile: TEACHER })),
    title = flat(rules.find(r => r.id === CONDUCT).title),
    /* The title also stands in the list on the first pages. The card is the place where its text follows. */
    at = said.full.search(new RegExp(title + '.{0,120}?Conduct alone'));
  assert.ok(at >= 0, 'the Full report does not print the card');
  const printed = said.full.slice(at, said.full.indexOf('24 P.S.', at));
  assert.match(printed, /Conduct alone can support discipline, whatever the grade/);
  for (const s of about(printed)) assert.doesNotMatch(s, DEMANDS, 'Full report');
  const own = sentences(said.client).filter(s => /disciplin/i.test(s) && /teach/i.test(s));
  assert.ok(own.length, 'the client’s sheet says nothing about it');
  for (const s of own) assert.doesNotMatch(s, DEMANDS, 'client’s sheet');
  assert.match(own.join(' '), /even if the charge is minor, the case is dropped or you finish a diversion program/);
});
test('Z04: when a third-degree misdemeanor is withdrawn, or ends in an acquittal, the warning stays on every report and says that no conviction is needed', async () => {
  for (const outcome of ['withdrawn', 'acquitted'])
    for (const others of [[], [charge(FELONY)]]) {
      const s = caseOf([charge(MISDEMEANOR, {}, { outcome }), ...others], { profile: TEACHER }),
        v = M.caseView(s),
        at = `${outcome}, ${others.length} other`,
        ended = v.ended.find(e => e.id === 1),
        left = ended.stays.find(x => x.id === 'educator');
      assert.ok(left, at + ': nothing is left of the teacher’s case');
      assert.match(
        flat(left.text),
        /^Discipline can rest on the conduct itself, even after an acquittal, a diversion program, or a withdrawn or dismissed charge\./,
      );
      assert.doesNotMatch(sentences(left.text)[0], DEMANDS, at);
      const said = await everywhere(s);
      assert.match(said.short, /What was done can still matter for educator discipline/, at);
      assert.match(said.full, /Charge 1: what can follow without a conviction Educator discipline/, at);
      assert.match(said.full, /Discipline can rest on the conduct itself, even after an acquittal/, at);
      assert.match(said.client, /the state can still discipline you for what happened, even without a conviction/, at);
      /* The other charge keeps its own card, on its own number. */
      const own = card(v, CONDUCT);
      if (others.length) assert.deepEqual(own.ids, [2], at);
      else assert.equal(own, undefined, at);
    }
});
test('Z04: someone who is no teacher gets none of this', async () => {
  const s = caseOf([charge(MISDEMEANOR, {}, { outcome: 'withdrawn' })], {
    profile: { children: false, educator: 'no' },
  });
  assert.ok(!M.caseView(s).ended[0].stays.some(x => x.id === 'educator'));
  assert.doesNotMatch((await pages('client', s)).join(' '), /discipline you for what happened/);
});

/* ---- what needs no conviction ---- */
/* One line that brings each card, the client it speaks of, and why a conviction is no condition. The reasons stand in the sources that the card itself names, except § 2511(a)(7), which was read at the General Assembly’s site on December 27, 2026: “The parent is the father of a child conceived as a result of a rape or incest.” */
const ANY = {
    children: true,
    childRole: ['school', 'employee'],
    educator: 'yes',
    noncitizen: true,
    gun: true,
    housing: true,
    family: true,
  },
  NEVER = [
    [430, 'imm-advice', 'the advice is owed before a plea, Padilla v. Kentucky'],
    [430, 'imm-travel', 'the risk is a trip while the case is open'],
    [
      430,
      'imm-custody-act',
      '8 U.S.C. § 1226(c)(1)(E)(ii): “is charged with, is arrested for, is convicted of, admits”',
    ],
    [430, 'imm-ard', 'ARD takes the place of a conviction'],
    [430, 'ard-general', 'ARD takes the place of a conviction'],
    [244, 'ard-sex', 'the bar is on ARD'],
    [2034, 'ard-dui', 'the bar is on ARD'],
    [1927, 'ard-dui-license', 'the suspension that comes with ARD'],
    [1927, 'lic-dui-ard', 'the suspension that comes with ARD'],
    [1927, 'cost-ems-ard', 'the cost that comes with ARD'],
    [88, 'cost-enhancement-ard', 'the cost that comes with ARD'],
    [1503, 'pwv-route', 'probation without verdict takes the place of a conviction'],
    [1527, 'pwv-charge', '35 P.S. § 780-117: the bar is a charge that is pending'],
    [1527, 'civ-housing-drug', '42 U.S.C. § 13661(c): drug-related criminal activity'],
    [98, 'civ-housing-violent', '42 U.S.C. § 13661(c): violent criminal activity'],
    [
      98,
      'civ-custody-founded-report',
      '23 Pa.C.S. § 6303: ARD, a consent decree or a final protection order make a report founded too',
    ],
    [98, 'childcare-founded-report', 'the same'],
    [98, 'educator-founded-report', 'the same'],
    [244, 'civ-termination-conceived', '23 Pa.C.S. § 2511(a)(7)'],
    [982, CONDUCT, '24 P.S. §§ 2070.9b, 2070.9c'],
  ];
const unknown = id => caseOf([charge(id, {}, { outcome: 'unknown' })], { profile: ANY });
for (const [id, rule, why] of NEVER)
  test(`Z04: ${rule} never waits for a conviction while nobody knows how the charge ended`, () => {
    const m = card(M.caseView(unknown(id)), rule);
    assert.ok(m, 'the card is gone');
    assert.doesNotMatch(M.needsOf(m), /there is a conviction on/, why);
    assert.ok(
      m.each.every(x => !x.maybe),
      why,
    );
    /* The answer is the one that the same charge has while it is open. */
    const open = card(M.caseView(caseOf([charge(id)], { profile: ANY })), rule);
    assert.equal(m.status, open.status);
    assert.equal(M.needsOf(m), M.needsOf(open));
  });
test('Z04: what does need a conviction still waits for one, and no other card gives up its condition', () => {
  for (const [id, rule] of [
    [98, 'civ-restitution'],
    [430, 'imm-theft-cimt'],
    [430, 'civ-jury-pa-depends'],
    [1527, 'fa-pa-drug'],
    [98, 'fa-pa-enumerated'],
    [98, 'civ-dna-felony'],
    [286, 'reg-tier1'],
    [98, 'civ-termination-victim'],
    [430, 'health-any-offense'],
  ]) {
    const m = card(M.caseView(unknown(id)), rule);
    if (!m) continue;
    assert.match(M.needsOf(m), /there is a conviction on charge 1/, rule);
  }
  /* The mark is for the cards above and their kin, never for one whose own words ask for a conviction, a sentence or a record. */
  for (const r of rules.filter(r => r.unconvicted))
    assert.doesNotMatch(r.needs || '', /\bconvicted person\b|the conviction\b/, r.id);
});
test('Z04: a program in place of a conviction never says “if there is a conviction” on a report', async () => {
  for (const id of [1927, 430, 1503]) {
    const said = await everywhere(unknown(id));
    for (const k of ['full', 'short', 'client'])
      assert.doesNotMatch(
        said[k],
        /there is a conviction on charge 1, and (?:the case ends in ARD|the person is accepted into ARD|the district attorney agrees)/,
        `line ${id}, ${k}`,
      );
  }
});

/* ---- the limits of a “qualifying offense” ---- */
/* 18 Pa.C.S. § 9102: an offense under section 13 of the Drug Act is none if the sentence is “30 months or more of imprisonment” at the minimum or “60 months or more” at the maximum. */
const LIMIT = { minimum: 30, maximum: 60 };
/* Each way in which a page can name a limit in months, with the end it speaks of. */
const NAMES = [
  ['minimum', /under (\d+) months minimum/g],
  ['maximum', /under (\d+) months maximum/g],
  ['minimum', /minimum(?: sentence)?(?: is| of| was)? under (\d+) months/g],
  ['maximum', /maximum(?: is| of| was)? under (\d+) months/g],
  ['minimum', /minimum(?: sentence)? of (\d+) months or more/g],
  ['maximum', /maximum of (\d+)(?: months)? or more/g],
  ['minimum', /(\d+) months or more minimum/g],
  ['maximum', /(\d+) or more maximum/g],
];
const named = t =>
  NAMES.flatMap(([end, re]) => [...flat(t).matchAll(re)].map(m => ({ end, months: +m[1], said: m[0] })));
function limits(where, t, { both = true } = {}) {
  const l = named(t);
  for (const x of l) assert.equal(x.months, LIMIT[x.end], `${where}: “${x.said}”`);
  if (both)
    for (const end of ['minimum', 'maximum'])
      assert.ok(
        l.some(x => x.end === end),
        `${where}: no limit for the ${end}`,
      );
  return l.length;
}
const DRUG = [1361, 1527], // two felonies under § 780-113(a)(30)
  THEFT = 543, // § 3921, up to 5 years
  SENTENCE = {
    '29 to 59': ['29', '59', 'under'],
    '30 to 59': ['30', '59', 'over'],
    '29 to 60': ['29', '60', 'over'],
    unknown: ['', '', 'open'],
  };
/* § 9122.2(a)(1.1) and (b), § 9122.1(a.1)(6), (b) and (b.1): what else has to hold, whatever the sentence was. */
const ALSO = {
  'years without a conviction':
    /no conviction in the (?:waiting period|10 years) for an offense punishable by a year or more/,
  restitution: /restitution is paid/,
  fee: /\$132 fee/,
  'other convictions':
    /based on the person’s other convictions|first-degree felony or an offense punishable by 20 years or more/,
  doubt: /not settled/,
};
test('Z04: every limit in months that a rule, the client’s sentence for it, a question, the guide or a note names is 30 at the minimum and 60 at the maximum', () => {
  let n = 0;
  for (const r of rules.filter(r => r.subject === 'record-clearing'))
    n += limits(r.id, [r.title, r.text, r.needs, r.duration, r.relief, r.note].filter(Boolean).join(' '), {
      both: false,
    });
  assert.ok(n >= 20, `only ${n} places in the rules name a limit`);
  /* what the client reads for those rules */
  const client = [PLAIN.rules, PLAIN.held, PLAIN.terms].flatMap(Object.entries).filter(([id]) => /^rc-/.test(id)),
    told = client.map(([id, x]) => limits(`${id}, for the client`, JSON.stringify(x), { both: false }));
  assert.ok(told.filter(Boolean).length >= 6, `only ${told.filter(Boolean).length} of the client’s sentences name one`);
  /* the two questions, one for each end */
  assert.equal(limits('the question about the minimum', DRUG_COUNT.drugMin.why, { both: false }), 1);
  assert.equal(limits('the question about the maximum', DRUG_COUNT.drugMax.why, { both: false }), 1);
  /* the guide: the rule, and an example on each side of it */
  const guide = strings(GUIDE).map(flat),
    rule = guide.filter(t => /A Drug Act offense sentenced to under/.test(t)),
    fits = guide.filter(t => /months minimum and \d+ months maximum fits/.test(t));
  assert.equal(rule.length, 1);
  limits('the guide', rule[0]);
  assert.equal(fits.length, 1);
  const [low, high] = fits[0]
    .match(/(\d+) months minimum and (\d+) months maximum fits/)
    .slice(1)
    .map(Number);
  assert.deepEqual([low, high], [LIMIT.minimum - 1, LIMIT.maximum - 1]);
  assert.match(
    fits[0],
    new RegExp(`A minimum of ${LIMIT.minimum} months does not, and a maximum of ${LIMIT.maximum} months does not`),
  );
  /* the note under a range that starts at the limit or above it */
  const notes = list
    .filter(r => /780-113/.test(r.cite))
    .flatMap(r => {
      const v = M.caseView(caseOf([charge(r.id)])).views[0];
      return M.notesFor(v)
        .filter(x => /^Sealing this record after 10 years needs/.test(x.text))
        .map(x => [r.id, v.bar.lo, x.text]);
    });
  assert.ok(notes.length > 0, 'no line has the note');
  for (const [id, lo, t] of notes) {
    limits(`the note on line ${id}`, t);
    assert.ok(lo >= LIMIT.minimum, `line ${id} has the note with a range from ${lo} months`);
  }
});
for (const [name, [drugMin, drugMax, side]] of Object.entries(SENTENCE))
  test(`Z04: a drug sentence of ${name} months, alone and beside a theft of the same case, on every report and in both orders`, async () => {
    for (const id of DRUG)
      for (const order of ['alone', 'first', 'second']) {
        const drug = charge(id, { drugMin, drugMax }),
          l = { alone: [drug], first: [drug, charge(THEFT)], second: [charge(THEFT), drug] }[order],
          own = l.indexOf(drug) + 1,
          s = caseOf(l),
          v = M.caseView(s),
          at = `line ${id}, ${order}`,
          over = card(v, 'rc-drug-over'),
          path = card(v, order === 'alone' ? 'rc-drug-felony' : 'rc-drug-ten-unsettled');
        /* Either limit alone closes the path. A blank closes nothing and opens nothing. */
        assert.equal(!!over, side === 'over', at + ': the card for a long sentence');
        assert.equal(!!path, side !== 'over', at + ': the card for the ten years');
        assert.deepEqual((over || path).ids, [own], at + ': the card stands on the wrong charge');
        const words = flat(
          [(over || path).rule.text, M.needsOf(over || path), (over || path).rule.bars.flat().join(' ')].join(' '),
        );
        limits(at, words, { both: side !== 'under' });
        if (side !== 'over') for (const [what, re] of Object.entries(ALSO)) assert.match(words, re, `${at}: ${what}`);
        const said = await everywhere(s);
        for (const k of ['full', 'client']) limits(`${at}, ${k}`, said[k], { both: side !== 'under' });
        const closed = /cannot be sealed after 10 years/,
          open = /could be sealed automatically after 10 years|can be sealed automatically after 10 years/;
        if (side === 'over') {
          assert.match(said.client, closed, at);
          assert.doesNotMatch(said.client, open, at);
        } else {
          assert.doesNotMatch(said.client, closed, at);
          assert.match(said.client, open, at);
          assert.match(
            said.client,
            order === 'alone' ? /Ten years alone does not seal it/ : /the law is not clear on whether/,
            at,
          );
          for (const [what, re] of Object.entries(ALSO)) assert.match(said.full, re, `${at}, Full report: ${what}`);
        }
        nowhere(said, /\b(?:40|80) months\b/, 'a limit that the statute does not have');
      }
  });
test('Z04: adding the theft and taking it off again leaves the drug record exactly as it was', async () => {
  const drug = charge(1361, { drugMin: '29', drugMax: '59' }),
    alone = caseOf([drug]),
    before = await everywhere(alone),
    beside = M.caseView(caseOf([drug, charge(THEFT)]));
  assert.ok(!card(beside, 'rc-drug-felony') && card(beside, 'rc-drug-ten-unsettled'));
  const back = await everywhere(caseOf([drug]));
  assert.deepEqual(back, before);
  /* A theft that was withdrawn takes nothing from the drug record. */
  const gone = M.caseView(caseOf([drug, charge(THEFT, {}, { outcome: 'withdrawn' })]));
  assert.ok(card(gone, 'rc-drug-felony') && !card(gone, 'rc-drug-ten-unsettled'));
});

/* ---- where this copy cannot give the answer [E04] ---- */
/* The sentence is the reviewer's own, typed from the finding. */
const NO_ANSWER = 'Current law needs review for this issue. No final answer here.',
  NO_COPY = 'Current law needs review. No final answer here.';
test('E04: a later text that this copy does not hold leads with “no final answer here,” on the rule and in every report, from its first day', async () => {
  /* 12 C.F.R. § 314.1(b)(2): the amounts for bank work are adjusted on October 1, 2027, by the day of the plea or verdict, and this copy does not have the later ones. */
  const at = d =>
      caseOf([charge(595)], { dates: { hearing: d }, profile: { licensed: true, boards: ['job:banking'] } }),
    bank = d =>
      card(M.caseView(at(d)).views[0], 'banking-dishonesty-misdemeanor') ||
      card(M.caseView(at(d)), 'banking-dishonesty-misdemeanor');
  assert.equal(bank('2027-09-30').change, undefined);
  const after = bank('2027-10-01');
  assert.equal(after.status, 'review');
  assert.match(
    flat(after.change.text),
    new RegExp(`by the day of the plea or verdict\\. ${NO_ANSWER.replace(/\./g, '\\.')} This copy was checked on`),
  );
  const early = await everywhere(at('2027-09-30')),
    late = await everywhere(at('2027-10-01'));
  for (const k of ['short', 'full']) {
    assert.ok(!early[k].includes(NO_ANSWER), k + ', the day before');
    assert.ok(late[k].includes(NO_ANSWER), k + ', from that day');
  }
  /* The client is sent to the lawyer, as before. */
  assert.ok(!late.client.includes(NO_ANSWER));
  assert.match(late.client, /Ask your lawyer before you rely on it/);
});
test('E04: a copy that is too old and a look for updates that failed say it for the whole copy, and a fresh copy does not', () => {
  const said = now => noticesFor({ now, dates: {} }).map(n => n.text);
  assert.ok(!said('2027-02-21T23:59').join(' ').includes(NO_COPY), '60 days after the check');
  assert.ok(said('2027-02-22T00:00').join(' ').includes(NO_COPY), '61 days after the check');
  for (const state of ['offline', 'timeout', 'server'])
    assert.ok(updateNotice({ state, last: '' }).text.includes(NO_COPY), state);
  assert.equal(updateNotice({ state: 'ok' }), null);
});
