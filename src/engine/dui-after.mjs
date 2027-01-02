/* A new DUI after a conviction for DUI after diversion, 75 Pa.C.S. § 3802(h)(1), and what the entered matters say about a DUI line.
 *
 * Such a conviction raises the next DUI above the ordinary second or third offense: the grade, § 3803, the minimum and the fine, § 3804, and the order of the sentences, § 3804(c.2).
 * The Commission's list has no line for it. So the ordinary line stays the one that is charged, and the raised result stands beside it as a whole (branches.mjs, family 'dui').
 *   Nothing entered, or something missing: both results print, and what is missing is named.
 *   An entry that fits in full: the raised result comes first. The court still counts the earlier offenses itself at sentencing, § 3806(b)(2).
 *   An entry that rules it out: the ordinary result stands alone, and the list of what was left out gives the reason.
 * Where two clauses of § 3803 give two grades, both print. The second one is marked like: the same fact, read the other way (scenarios.mjs).
 *
 * The same conviction, or any second earlier matter, raises the minimum for homicide by vehicle while DUI from five years to seven, § 3735(a)(3). Both results have one id with the DUI's, so one fact moves both counts of a case.
 *
 * Read in the statutes as they stood on December 25, 2026: 75 Pa.C.S. §§ 3735, 3802 to 3806; Act 58 of 2025; Act 36 of 2026; 18 Pa.C.S. §§ 1101, 1103, 1104; 42 Pa.C.S. § 9763(c); 204 Pa. Code §§ 303a.3(a)(4), 303a.11(c).
 */
import './self.js';
import './dui.js';
import { isDay } from './calendar.mjs';
import {
  ACT58,
  LEVEL as MEASURED,
  MOLNAR,
  afterDiversion,
  deathPriors,
  mattersOf,
  priorCount,
  priorH1,
  wrongIn,
} from './dui-priors.mjs';
import { INFLUENCE, influence } from './omnibus.mjs';
import { refusalNote } from './refusal.mjs';

const law = (title, chapter, section) =>
    `https://www.legis.state.pa.us/WU01/LI/LI/CT/HTM/${title}/00.0${chapter}.0${section}.000..HTM`,
  OFFENSE = law(75, 38, '02'),
  GRADING = law(75, 38, '03'),
  PENALTY = law(75, 38, '04'),
  PRIOR = law(75, 38, '06'),
  KILLED = law(75, 37, '35'),
  ACT36 = '2026-07-20'; // the day a refusal after diversion became a first-degree misdemeanor, § 3803(c)(2)
const SHIFFLETT = 'Commonwealth v. Shifflett, 335 A.3d 1158 (Pa. 2025)';

/* Each grade in words, its maximum in months, the ceiling on a fine for which § 3804 names none, and where Title 18 says so. M is a misdemeanor without a grade, and § 3803 itself gives it six months. */
const GRADES = {
  'F-2': { words: 'a second-degree felony', months: 120, most: 25000, fine: '1101(2)', term: '1103(2)' },
  'F-3': { words: 'a third-degree felony', months: 84, most: 15000, fine: '1101(3)', term: '1103(3)' },
  'M-1': { words: 'a first-degree misdemeanor', months: 60, most: 10000, fine: '1101(4)', term: '1104(1)' },
  'M-2': { words: 'a second-degree misdemeanor', months: 24, most: 5000, fine: '1101(5)', term: '1104(2)' },
  M: { words: 'an ungraded misdemeanor', months: 6 },
};
/* By the number of the offense, or h for a charge under § 3802(h)(1) itself, and by level: A general impairment, B the high rate, a minor driver, a commercial or school vehicle or an accident, C a refusal, the highest rate or drugs.
 * R is a refusal charged under § 3802(h)(1) before July 20, 2026. grades: each grade that a clause of § 3803 gives. by: the clause of § 3804. later: one point more, § 303a.11(c). */
const AFTER = {
  2: {
    A: { grades: { 'M-2': '3803(a)(2)' }, floor: { d: 10 }, fine: [500, 5000], by: '3804(a)(3)' },
    B: { grades: { 'M-1': '3803(b)(3)' }, floor: { d: 90 }, fine: [1500, 10000], by: '3804(b)(3)' },
    C: { grades: { 'F-3': '3803(b)(4.1)(i.1)' }, floor: { y: 1 }, fine: [2500], by: '3804(c)(3)' },
  },
  3: {
    A: { grades: { 'F-3': '3803(a)(4)' }, floor: { d: 10 }, fine: [500, 5000], by: '3804(a)(3)' },
    B: {
      grades: { 'M-1': '3803(b)(3)', 'F-3': '3803(a)(4)' },
      floor: { y: 1 },
      fine: [1500, 10000],
      by: '3804(b)(4)',
    },
    C: { grades: { 'F-2': '3803(b)(4.1)(iii)' }, floor: { y: 1 }, fine: [2500], by: '3804(c)(3)', later: 1 },
  },
  h: {
    A: { grades: { M: '3803(c)(1)', 'M-2': '3803(a)(2)' }, floor: { d: 10 }, fine: [500, 5000], by: '3804(a)(3)' },
    B: { grades: { M: '3803(c)(1)', 'M-1': '3803(b)(3)' }, floor: { d: 90 }, fine: [1500, 10000], by: '3804(b)(3)' },
    C: { grades: { 'M-1': '3803(c)(2)', 'F-3': '3803(b)(4.1)(i.1)' }, floor: { y: 1 }, fine: [2500], by: '3804(c)(3)' },
    R: { grades: { 'F-3': '3803(b)(4.1)(i.1)' }, floor: { y: 1 }, fine: [2500], by: '3804(c)(3)' },
  },
};
const LEVEL = {
  A: 'general impairment',
  B: 'high rate, or an accident',
  C: 'refusal, highest rate or drugs',
  R: 'refusal, before July 20, 2026',
};

const money = n => '$' + n.toLocaleString('en-US'),
  upTo = g => `${GRADES[g].words} with up to ${GRADES[g].months < 12 ? '6 months' : GRADES[g].months / 12 + ' years'}`,
  jail = t => (t.y ? 'at least 1 year' : `at least ${t.d} days`) + ' in jail',
  fineOf = (set, g) => `${money(set.fine[0])} to ${money(set.fine[1] || GRADES[g].most)}`;
/* “1101(3), (4), 1103(3)”: a section number is not repeated. */
function pins(list) {
  let last = '';
  return [...new Set(list)]
    .sort()
    .map(x => {
      const [, section, rest] = /^(\d+)(.*)$/.exec(x),
        short = section === last ? rest : x;
      last = section;
      return short;
    })
    .join(', ');
}
function citeOf(grades, set, child) {
  const title18 = Object.keys(grades).flatMap(g => (GRADES[g].term ? [GRADES[g].term] : [])),
    fines = set.fine[1] ? [] : Object.keys(grades).map(g => GRADES[g].fine),
    crimes = [...title18, ...fines];
  return `${crimes.length ? `18 Pa.C.S. §${crimes.length > 1 ? '§' : ''} ${pins(crimes)}; ` : ''}75 Pa.C.S. §§ ${pins(
    Object.values(grades),
  )}, ${set.by}${child ? ', (c.1)(3)' : ''}, (c.2), 3806(b)(4)`;
}

/* ---- one line of the list ---- */
const wordsOf = e => ((e.parentDescription || e.parent?.desc || '') + ' ' + e.desc).trim();
/* n: the printed number, or 'h'. more: that number or a later one. child: which violation with a passenger under 18, 0 for none. killed: the line for a person with an earlier conviction for homicide by vehicle while DUI. */
export function lineOf(e) {
  const m = /^75 Pa\.C\.S\. § 3802\((\w)/.exec((e && e.cite) || '');
  if (!m) return null;
  const d = wordsOf(e),
    refused = /refused testing/.test(d),
    crash = /accident|damage to/.test(d);
  if (m[1] === 'h')
    return {
      n: 'h',
      earlier: 0,
      child: 0,
      killed: false,
      level: refused
        ? /^M-1/.test(e.cls)
          ? 'C'
          : 'R'
        : /\(c\), \(d\)/.test(d)
        ? 'C'
        : crash || /\(b\), \(e\)/.test(d)
        ? 'B'
        : 'A',
      refused,
    };
  const num = /\((\d)(?:st|nd|rd|th)(\/subsq)? off\)/.exec(d);
  if (!num) return null;
  return {
    n: +num[1],
    more: !!num[2],
    refused,
    earlier: num[1] - 1,
    level: refused || /[cd]/.test(m[1]) ? 'C' : crash || /[bef]/.test(m[1]) ? 'B' : 'A',
    child: +(/(\d)(?:st|nd|rd)(?:\/subsq)? violation involving minor/.exec(d) || [0, 0])[1],
    killed: /prior conviction 75-3735/.test(d),
  };
}

/* ---- the raised result ---- */
const NO_DECISION = 'No decision was found on which grade controls.';
/* open: whether § 3804(c) covers the refusal is not known, and the minimum and the fine of the raised result are its own (refusal.mjs). */
function sentence(k, set, grades, needs, fits, open) {
  const names = Object.keys(grades),
    [low, high] = names,
    /* § 3804(c.1) counts offenses with a passenger. Whether an ordinary earlier DUI is one of them is not settled. */
    child = [
      '',
      ', with 6 months to 2 years more for the passenger under 18 if § 3804(c.1) counts every earlier DUI,',
      ', with at least 1 month more for the passenger under 18, or 6 months to 2 years more if § 3804(c.1) counts every earlier DUI,',
      ', with 6 months to 2 years more for the passenger under 18,',
    ][k.child],
    term = `${open ? 'If § 3804(c) applies, the' : 'The'} sentence is ${jail(set.floor)}${child} and a fine of ${fineOf(
      set,
      low,
    )}, and it runs after any other, unless the two merge by law.`,
    missing = needs.length ? ` Still missing: ${needs.join('; ')}.` : '';
  if (k.n === 'h') {
    const start = fits
      ? 'What you entered shows a conviction under § 3802(h)(1) and a diversion program that was completed 10 years or less before this offense. So this is a second offense after diversion'
      : 'If the person already has a conviction under § 3802(h)(1) and that diversion program was completed 10 years or less before this offense, this is a second offense after diversion';
    return `${start}, and these figures do not fit. ${term} ${
      high
        ? `The grade is either ${upTo(low)}, § ${grades[low]}, or ${upTo(high)}${
            set.fine[1] ? '' : ` and a fine of up to ${money(GRADES[high].most)}`
          }, § ${grades[high]}.`
        : `Through July 19, 2026, § 3803(c)(1) gave this charge no more than six months${
            set.floor.y ? ', which cannot hold a minimum of one year' : ''
          }. Section ${grades[low]} makes it ${upTo(low)}.`
    } ${NO_DECISION}${missing}`;
  }
  const start = fits
    ? 'What you entered shows a conviction for DUI after diversion, § 3802(h)(1), and a diversion program that was completed 10 years or less before this offense. So this line does not fit.'
    : `If ${
        k.n === 2 ? 'the' : 'either'
      } earlier conviction is for DUI after diversion, § 3802(h)(1), and that diversion program was completed 10 years or less before this offense, this line does not fit.`;
  return `${start} The offense is then ${
    high
      ? `either ${upTo(low)} or ${upTo(high).replace(/ years$/, '')}, because §§ ${grades[low]} and ${grades[
          high
        ].replace(/^\d+/, '')} both fit. ${NO_DECISION}`
      : upTo(low) + '.'
  } ${term}${missing}`;
}
/* Decision A04: both scores are shown to counsel, and neither is adopted until the Commission lists the offense or says which one applies. */
const NEITHER =
    'Guideline score needs confirmation. The two ranges illustrate different assumptions. Neither is an adopted score.',
  WHICH = (low, high) =>
    `OGS ${low} is the DUI omnibus score for a one-year minimum. OGS ${high} adds the point for a later offense.`;
/* The score of the raised result is the omnibus score alone. Whether the points for a finding, such as a deadly weapon, go on top of it is not settled, so they are left out, and the text beside the range says so. */
const pointsOut = (row, two) =>
  (row.scoreSteps || []).some(s => s.to !== s.from)
    ? ` ${two ? 'Neither score includes' : 'That score does not include'} the points entered for the charge.`
    : '';
/* Where the score of the raised result comes from. */
function scoreNote(ogs, floor, grade, doubt, out) {
  if (doubt)
    return {
      key: true,
      text: `${NEITHER} ${WHICH(
        Math.min(ogs, doubt),
        Math.max(ogs, doubt),
      )} The Commission has not listed this offense.${out}`,
      cite: '204 Pa. Code §§ 303a.3(a)(4), 303a.11(c)',
      url: INFLUENCE.url,
    };
  const plain = influence(75, floor),
    why =
      ogs > plain
        ? GRADES[grade].words
        : floor.y
        ? 'a one-year minimum'
        : ogs === 9
        ? 'a minimum of 90 days or more'
        : ogs === 8
        ? 'a minimum of 30 to 89 days'
        : 'a minimum under 30 days';
  return {
    key: true,
    text: `Score ${ogs} comes from the DUI omnibus table for ${why}. The Commission has not listed this offense. Confirm it before relying on the range.${out}`,
    cite: '204 Pa. Code §§ 303a.3(a)(4), 303a.11(c)',
    url: INFLUENCE.url,
  };
}
const HOME = {
    text: 'With an earlier § 3802(h)(1) conviction, restrictive DUI probation can still take the place of the jail term, if the person is eligible. It must last at least as long.',
    cite: '42 Pa.C.S. § 9763(c)',
    url: law(42, 97, '63'),
  },
  COUNTED = {
    text: 'The range of the raised result uses the prior record score you chose. An earlier DUI conviction is not scored on a DUI charge. If that score counts one, the score here is lower, and so is that range.',
    cite: '204 Pa. Code § 303a.4(b)(4)(ii)',
    url: 'https://www.pacodeandbulletin.gov/Display/pacode?file=/secure/pacode/data/204/chapter303a/s303a.4.html',
  };
const AGO = 'that diversion program ended',
  TEN = '10 years before this offense';
export function duiResults(a, row, info, { f, started, add, rule }) {
  const k = lineOf(row.entry),
    by = k && AFTER[k.n],
    own = by && by[k.level],
    /* Without § 3804(c) the minimum and the fine are those of general impairment, or of an accident. The grade stays as filed (refusal.mjs). */
    less = own && row.refusal && row.refusal.state === 'general' && by[row.refusal.crash ? 'B' : 'A'],
    set = less ? { ...own, floor: less.floor, fine: less.fine, by: less.by } : own;
  if (!set || started) return;
  /* A third general-impairment offense is the same felony with a passenger under 18 or after a § 3735 conviction, with the same ten days, the same fine and the same order: §§ 3803(a)(3), (a)(4), (b)(5)(ii), 3804(a)(3), (c.2). */
  if (k.n === 3 && k.level === 'A' && (k.child || k.killed)) return;
  const r = priorH1(row.history, f.offenseDate, k.earlier, f.sentencingDate);
  if (r.answer === 'no') return rule({ family: 'dui', why: r.why, cite: r.cite });
  const fits = r.answer === 'yes',
    needs = r.missing || [],
    grades =
      k.level === 'C' || !(k.child || k.killed) ? set.grades : { 'F-3': k.child ? '3803(b)(5)(ii)' : '3803(a)(3)' },
    floor = { ...set.floor, ...(k.child > 1 && { m: k.child === 2 ? 1 : 6 }) }, // § 3804(c.1)(2), (3): the term that the line already adds for the passenger
    old = info.minimum.fixed,
    cite = citeOf(grades, set, k.child),
    who =
      k.n === 'h'
        ? 'the person already has a conviction under § 3802(h)(1)'
        : k.n === 2
        ? 'the earlier conviction is under § 3802(h)(1)'
        : 'one of the earlier convictions is under § 3802(h)(1)',
    not =
      k.n === 'h'
        ? 'the person has no earlier conviction under § 3802(h)(1)'
        : k.n === 2
        ? 'the earlier conviction is an ordinary DUI conviction'
        : 'neither earlier conviction is under § 3802(h)(1)';
  Object.keys(grades).forEach((grade, i) => {
    /* The printed score stays if it is the higher one, § 303a.3(a)(4)(iii)(B). */
    const ogs = Math.max(influence(75, floor, grade, set.later), Number(row.entry.ogs) || 0),
      /* The score with that point the other way: whether it belongs to a one-year minimum is not settled. */
      doubt = floor.y ? influence(75, floor, grade, set.later ? 0 : 1) : 0,
      out = pointsOut(row, !!doubt);
    add({
      id: i ? 'dui-h1-up' : 'dui-h1',
      family: 'dui',
      rank: i + 1,
      ...(i && { like: 'dui-h1' }),
      section: '§§ 3803, 3804',
      status: fits && !i ? 'fits' : 'open',
      if: `${who}, DUI after diversion, and ${AGO} no more than ${TEN}${
        i ? ', and the higher of the two grades controls' : ''
      }`,
      unless: `${not}, or ${AGO} more than ${TEN}${i ? ', or the lower of the two grades controls' : ''}`,
      short: 'an earlier § 3802(h)(1) conviction' + (i ? ' and the higher grade' : ''),
      /* An offense before that day never has these figures (priorH1). While the day is missing, the name says so. */
      ...(!isDay(f.offenseDate) && { since: ACT58 }),
      grade,
      ogs: String(ogs),
      maximum: GRADES[grade].months,
      floor,
      fixed: old && {
        ...old,
        term: a.term(floor),
        text: old.text.replace(/^\d+-(?:day|hour|year)/, set.floor.y ? '1-year' : set.floor.d + '-day'),
        cite: `75 Pa.C.S. § ${set.by}${k.child ? `, (c.1)(${k.child})` : ''}`,
        url: PENALTY,
      },
      fine: fineOf(set, grade) + (/, plus .*$/.exec(info.short.fine) || [''])[0],
      stack: { with: 'all', cite: '75 Pa.C.S. § 3804(c.2)', url: PENALTY },
      moves: ['maximum', 'minimum', 'range', 'probation', 'fine'],
      /* The same doubt as in scoreNote(), in short for the range in the totals, where the notes of the charge do not stand. */
      ...(doubt && { ogsElse: String(doubt) }),
      unsure: doubt
        ? `${NEITHER} ${WHICH(Math.min(ogs, doubt), Math.max(ogs, doubt))}${out} 204 Pa. Code § 303a.11(c).`
        : `Gravity score not settled: ${ogs} from the DUI omnibus table.${out} 204 Pa. Code § 303a.11(c).`,
      needs: i ? [...needs, 'which of the two grades the court applies'] : needs,
      /* The client reads this range as a number, so the client is told too that the points are not in it. */
      ...(out && !doubt && { bare: true }),
      asks: ['history'],
      still: 'The judge counts the earlier offenses at sentencing, from the record. § 3806(b)(2).',
      proof: 'The judge counts the earlier offenses at sentencing, from the record. § 3806(b)(2).',
      ...(!i && {
        say: sentence(k, set, grades, needs, fits, !!row.refusal && row.refusal.state === 'open'),
        more: [
          scoreNote(ogs, floor, grade, doubt, out),
          HOME,
          ...(+row.prs > 0 && f.outDui !== 'yes' ? [COUNTED] : []),
        ],
      }),
      cite,
      url: GRADING,
    });
  });
}

/* ---- homicide by vehicle while DUI ---- */
const DEATH = /^75 Pa\.C\.S\. § 3735\(a\)\(1\)\((ii?)\)/,
  deathLine = e => (DEATH.exec((e && e.cite) || '') || [])[1];
export function deathResults(a, row, info, { f, started, add, rule }) {
  const old = info.minimum.fixed;
  if (deathLine(row.entry) !== 'ii' || started || !old) return;
  const { two, h1 } = deathPriors(row.history, f.offenseDate, f.sentencingDate);
  if (two.answer === 'no' && h1.answer === 'no') return rule({ family: 'dui', why: two.why, cite: two.cite });
  const cite = '75 Pa.C.S. § 3735(a)(3)(ii)',
    STILL = 'The court counts what came before its own sentence. § 3735(a)(3).',
    fits = [h1, two].some(r => r.answer === 'yes'),
    say = fits
      ? `What you entered shows ${
          h1.answer === 'yes' ? 'a conviction under § 3802(h)(1)' : 'two or more earlier DUI matters'
        } before this sentence. The minimum is then at least 7 years for each death instead of 5. This section sets no limit in time.`
      : `The minimum is at least 7 years for each death instead of 5 if two or more earlier DUI matters or one conviction under § 3802(h)(1) came before this sentence. This section sets no limit in time. Still missing: ${[
          ...new Set([...(two.missing || []), ...(h1.missing || [])]),
        ].join('; ')}.`,
    result = (id, rank, r, words) => ({
      id,
      family: 'dui',
      rank,
      section: '§ 3735(a)(3)',
      status: r.answer === 'yes' ? 'fits' : 'open',
      floor: { y: 7 },
      fixed: { ...old, term: a.term({ y: 7 }), text: 'At least 7 years in prison for each death.', cite, url: KILLED },
      moves: ['minimum', 'range'],
      needs: r.missing || [],
      asks: ['history'],
      still: STILL,
      proof: STILL,
      cite,
      url: KILLED,
      ...words,
    }),
    list = [
      h1.answer !== 'no' &&
        result('dui-h1', 3, h1, {
          if: 'the person has an earlier conviction under § 3802(h)(1), DUI after diversion',
          short: 'an earlier § 3802(h)(1) conviction',
          ...(!isDay(f.offenseDate) && { since: ACT58 }),
          ...(two.answer === 'yes' && h1.answer !== 'yes' && { like: 'dui-two' }),
        }),
      two.answer !== 'no' &&
        h1.answer !== 'yes' &&
        result('dui-two', 4, two, {
          if: 'the person has two or more earlier DUI matters that came before this sentence',
          short: 'two or more earlier DUI matters',
        }),
    ].filter(Boolean);
  list.forEach((b, i) => add({ ...b, ...(!i && { say }) }));
}
/* Both lines for this crime ask for earlier DUI matters. The Commission prints the first one without saying that it is for a person who has none. */
export const asksEarlier = e => (deathLine(e) ? ['dui'] : []);
function deathNote(row) {
  const f = row.facts || {},
    h = row.history || {},
    then =
      'a first-degree felony with up to 20 years, and at least 5 years for each death, or at least 7 after two such matters or one conviction under § 3802(h)(1)',
    cite = '75 Pa.C.S. § 3735(a)(1)(ii), (a)(3)';
  if (h.dui !== 'some' && h.dui !== 'none')
    return deathLine(row.entry) === 'ii'
      ? {
          key: true,
          asks: ['whether an earlier DUI matter came before this sentence'],
          text: 'This line is for a person with an earlier DUI matter. Without one the offense is a second-degree felony with at least 3 years for each death.',
          cite: '75 Pa.C.S. § 3735(a)(1)(i), (ii), (a)(2)',
          url: KILLED,
        }
      : {
          key: true,
          asks: ['whether an earlier DUI matter came before this sentence'],
          text: `If an earlier DUI matter came before this sentence, the offense is ${then}. The line marked “prior DUI” has its figures.`,
          cite,
          url: KILLED,
        };
  const { one, wrong } = deathPriors(h, f.offenseDate, f.sentencingDate);
  if (one.answer === 'open' && wrong.length)
    return daysNote(
      wrong,
      'Whether an earlier DUI matter came before this sentence, and with it the grade and the minimum, turns on that matter.',
      cite,
      KILLED,
    );
  if (deathLine(row.entry) === 'ii')
    return one.answer === 'yes'
      ? null
      : one.answer === 'open'
      ? {
          key: true,
          still: one.missing,
          text: `This line is for a person with an earlier DUI matter. What you entered leaves open whether one counts. Still missing: ${one.missing.join(
            '; ',
          )}. Without one the offense is a second-degree felony with at least 3 years for each death.`,
          cite: '75 Pa.C.S. § 3735(a)(1)(i), (ii), (a)(2)',
          url: KILLED,
        }
      : {
          stop: true,
          key: true,
          text: `This line is for a person with an earlier DUI matter, and ${
            h.dui === 'none' ? 'you entered none' : 'nothing you entered counts as one'
          }. Without one the offense is a second-degree felony with at least 3 years for each death. Use that line, or correct the entries.`,
          cite: '75 Pa.C.S. § 3735(a)(1)(i), (a)(2)',
          url: KILLED,
          misfit: {
            why: `This line is for a person with an earlier DUI matter, and ${
              h.dui === 'none' ? 'you entered none' : 'nothing you entered counts as one'
            }.`,
            short: 1,
          },
        };
  if (one.answer === 'no') return null;
  return one.answer === 'yes'
    ? {
        stop: true,
        key: true,
        text: `You entered an earlier DUI matter that came before this sentence. The offense is then ${then}. Use the line marked “prior DUI.”`,
        cite,
        url: KILLED,
        misfit: {
          why: 'This line is for a person with no earlier DUI matter, and you entered one that came before this sentence.',
          short: 0,
        },
      }
    : {
        key: true,
        still: one.missing,
        text: `What you entered may make this ${then}. Still missing: ${one.missing.join(
          '; ',
        )}. If it counts, use the line marked “prior DUI.”`,
        cite,
        url: KILLED,
      };
}

/* ---- what the entered matters say about the line ---- */
/* still: the figures of the line rest on something that the entries leave open, and this is what is missing.
   misfit: the line and the entries cannot both be right. why: that, in words for the notice in place of the figures (dui-lines.mjs). short: how many more earlier offenses the line asks for than the entries give. Another drive in the same case could be one of them.
   days: the days of an earlier matter that may count cannot all be right. sound: how many more the line asks for than the other matters give, and what stands in place of the figures where another drive fills only the rest. */
const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'],
  NTH = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'],
  priors = n => `${COUNT[n] || n} prior offense${n > 1 ? 's' : ''}`,
  offense = n => (NTH[n] ? `${n === 8 ? 'an' : 'a'} ${NTH[n]} offense` : `offense number ${n}`);
/* The days of an earlier matter cannot all be right, and the line rests on that matter. rests: what turns on it, in words. The figures wait, as they do where the line and the entries contradict each other: a result that rests on facts in conflict is not shown [A01]. */
const crossed = wrong => `The days entered for an earlier DUI matter cannot all be right: ${wrong.join(', and ')}.`;
const daysNote = (wrong, rests, cite, url = PRIOR) => {
  const why = `${crossed(wrong)} ${rests}`;
  return {
    stop: true,
    key: true,
    text: `${why} No figure is shown for this line until they are corrected from the record.`,
    cite,
    url,
    misfit: { why, short: 0, days: true },
  };
};
/* § 3806: does the number that the line prints fit the matters that count? */
function numberNote(k, row, f) {
  const c = priorCount(row.history, f.offenseDate, f.sentencingDate),
    low = c.least,
    high = c.most;
  if (c.said !== 'none' && c.said !== 'some') return null;
  const why = c.left.length ? ' ' + c.left.join(' ') : '',
    cite = [
      '75 Pa.C.S. § 3806(a), (b)',
      /ARD/.test(why) && SHIFFLETT,
      MOLNAR.test(why) && 'Commonwealth v. Molnar, 2026 PA Super 256',
    ]
      .filter(Boolean)
      .join('; '),
    note = (text, misfit) => ({ stop: true, key: true, text, cite, url: PRIOR, misfit }),
    turns = which => daysNote(c.wrong, `Whether this is ${which} turns on that matter.`, cite),
    /* The number can still be right. The figures of the line then rest on what is missing. */
    open = (which, more = '') =>
      c.wrong.length
        ? turns(which)
        : {
            key: true,
            still: c.missing,
            text: `What you entered leaves open whether this is ${which}.${more} Still missing: ${c.missing.join(
              '; ',
            )}.`,
            cite,
            url: PRIOR,
          };
  /* The Commission prints § 3802(h)(1) for a first offense after diversion only. Two ordinary prior offenses besides make it a third offense as well. */
  if (k.n === 'h')
    return high < 2
      ? null
      : low < 2
      ? open('also a third or later offense', ' This line is for a first offense after diversion.')
      : note(
          `What you entered comes to ${low < high ? 'at least ' : ''}${priors(
            low,
          )}, so this is also a third or later offense. This line is for a first offense after diversion. Sections 3803 and 3804 then set a higher grade and minimum, which are not calculated here.${why}`,
          {
            why: `This line is for a first offense after diversion. What you entered comes to ${
              low < high ? 'at least ' : ''
            }${priors(low)}, so this is also a third or later offense, with a higher grade and minimum.${why}`,
            short: 0,
          },
        );
  const need = k.n - 1,
    less = high < need,
    more = low > need && !k.more,
    known = low === high,
    mine = offense(k.n) + (k.more ? ' or a later one' : '');
  if (!less && !more) return known || (k.more && low >= need) ? null : open(mine);
  const comes = `What you entered comes to ${known ? '' : less ? 'at most ' : 'at least '}${priors(less ? high : low)}`;
  return note(
    `${comes}, so this is ${known && low ? offense(low + 1) : 'not ' + offense(k.n)}${
      less ? ', unless another DUI in this case counts too' : ''
    }.${why} ${
      !known
        ? 'Use the line that fits, or correct the entries.'
        : low
        ? 'Use the line with that number, or correct the entries.'
        : 'Use the line for a first offense, or correct the entries.'
    }`,
    {
      why: `This line is for ${mine}. ${
        c.said === 'none' ? 'You answered that there is no earlier DUI matter' : comes
      }, ${known ? 'which makes this ' + offense(low + 1) : 'so this cannot be ' + offense(k.n)}.${why}${
        c.wrong.length ? ' ' + crossed(c.wrong) : ''
      }`,
      short: less ? need - high : 0,
      ...(c.wrong.length && { days: true, sound: { short: need - c.sound, why: turns(mine).misfit.why } }),
    },
  );
}
/* § 3803(a)(3): an earlier conviction for homicide by vehicle while DUI makes any DUI a third-degree felony, without a limit in time. The list has lines of their own for that. */
const ranBefore = (x, f) => !!(x.convicted && f.offenseDate && x.convicted < f.offenseDate);
function homicideNote(k, row, f) {
  const h = row.history || {},
    l = mattersOf(h),
    of = l.filter(x => x.what === '3735'),
    hit = of.find(x => ranBefore(x, f)) || of[0],
    note = (text, why) => ({
      stop: true,
      key: true,
      text,
      cite: '75 Pa.C.S. § 3803(a)(3)',
      url: GRADING,
      ...(why && { misfit: { why, short: 0 } }),
    });
  if (k.n === 'h') return null;
  const wrong = wrongIn(of);
  /* One such conviction with days that fit is enough for the line that asks for it, and for the ordinary line to be wrong. */
  if (wrong.length && !(k.level === 'C' && k.n > 2 && !k.killed) && !ranBefore(hit, f))
    return daysNote(
      wrong,
      k.killed
        ? 'This line is for a person with an earlier conviction for homicide by vehicle while DUI. Whether there is one turns on that matter.'
        : 'Whether a conviction for homicide by vehicle while DUI makes this a third-degree felony turns on that matter.',
      '75 Pa.C.S. § 3803(a)(3)',
      GRADING,
    );
  if (hit && !k.killed && !(k.level === 'C' && k.n > 2)) {
    const before = ranBefore(hit, f);
    return note(
      `You entered an earlier conviction for homicide by vehicle while DUI. ${
        before ? 'It makes' : 'If it came first, it makes'
      } this a third-degree felony, however long ago it was. Use the line marked “prior conviction 75-3735.”`,
      before &&
        'You entered a conviction for homicide by vehicle while DUI that came before this offense. It makes this a third-degree felony, however long ago it was. This line is for a person without one.',
    );
  }
  if (k.killed && (h.dui === 'none' || (h.dui === 'some' && l.length && !hit && l.every(x => x.what))))
    return note(
      'This line is for a person with an earlier conviction for homicide by vehicle while DUI, and you entered none. Add it, or use the ordinary line.',
      'This line is for a person with an earlier conviction for homicide by vehicle while DUI, and you entered none.',
    );
  return null;
}
/* The programs that can carry a charge under § 3802(h)(1): one that does on every fact entered, or else those that still lack a fact. Which of them was entered first plays no part.
   One from the act or later comes before an older one, because § 3802(h) had taken effect when it was completed. */
function programs(read) {
  const fits = read.filter(r => r.answer === 'yes'),
    l = fits.length ? fits : read.filter(r => r.answer === 'open'),
    old = l.filter(r => r.x.completed && r.x.completed < ACT58),
    all = old.length === l.length;
  return {
    fits: fits.length > 0,
    missing: [...new Set(l.flatMap(r => r.missing || []))].sort(),
    older:
      old.length && (all || !fits.length)
        ? ` ${
            all ? 'That program' : 'One program that you entered'
          } was completed before December 22, 2025, when § 3802(h) took effect. Whether such a program can support the charge is open, and no decision was found.`
        : '',
  };
}
const SHOWN =
    'What you entered shows a diversion program that was completed no more than 10 years before this offense.',
  since = older => (older ? `; Act 58 of 2025, § 10; see ${SHIFFLETT}` : '');
/* § 3802(h)(1): can this DUI be charged as DUI after diversion, or, on a line that is, does it fit? */
function chargeNote(k, row, f) {
  const h = row.history || {},
    D = f.offenseDate,
    read = mattersOf(h).map(x => ({ x, ...afterDiversion(x, D) })),
    H = '75 Pa.C.S. § 3802(h)(1)';
  if (k.n === 'h') {
    const wrong = (why, cite) => ({
      stop: true,
      key: true,
      text: 'This line does not fit what you entered. ' + why,
      cite,
      url: OFFENSE,
      misfit: { why: 'This line is for DUI after diversion. ' + why, short: 0 },
    });
    if (D && D < ACT58)
      return wrong(
        'Section 3802(h) took effect on December 22, 2025, and this offense came before it.',
        `${H}; Act 58 of 2025, § 10`,
      );
    if (D && D < ACT36 && k.refused && k.level === 'C')
      return wrong(
        'It is for offenses on or after July 20, 2026. A refusal after diversion before that day was an ungraded misdemeanor with up to six months, and it has a line of its own.',
        '75 Pa.C.S. § 3803(c); Act 36 of 2026, §§ 8, 12',
      );
    if (h.dui === 'none')
      return wrong(
        'This charge needs a completed diversion program, and you answered that there is no earlier DUI matter.',
        H,
      );
    if (h.dui === 'some' && read.length && read.every(r => r.answer === 'no'))
      return wrong([...new Set(read.map(r => r.why))].join(' '), H);
    if (h.dui !== 'some' || !read.length) return null;
    const { fits, missing, older } = programs(read),
      crossed = wrongIn(read.filter(r => r.answer === 'open').map(r => r.x));
    if (!fits && crossed.length)
      return daysNote(
        crossed,
        'Whether a completed diversion program supports this line turns on that matter.',
        H,
        OFFENSE,
      );
    return fits
      ? older && { key: true, text: SHOWN + older, cite: H + since(older), url: OFFENSE }
      : {
          key: true,
          still: missing,
          text: `This line is for DUI after diversion. What you entered leaves open whether a completed program supports it. Still missing: ${missing.join(
            '; ',
          )}.${older}`,
          cite: H + since(older),
          url: OFFENSE,
        };
  }
  if (h.dui !== 'some') return null;
  const l = read.filter(r => r.answer === 'yes' || (r.answer === 'open' && r.x.what === 'completed'));
  if (!l.length) return null;
  const { fits, missing, older } = programs(l),
    first = !read.some(r => r.x.what === 'h1');
  return {
    key: true,
    last: true,
    ...(!fits && { asks: missing }),
    text: `${
      fits
        ? `${SHOWN} So this DUI can also be charged under § 3802(h)(1), DUI after diversion.${
            first ? ' A first conviction under it brings the minimum and the fine of a second offense.' : ''
          }`
        : `What you entered shows a completed diversion program. Whether this DUI can also be charged under § 3802(h)(1), DUI after diversion, turns on ${missing.join(
            '; ',
          )}.`
    }${older}`,
    cite: `75 Pa.C.S. §§ 3802(h), 3804(a)(2), (b)(2), (c)(2)${since(older)}`,
    url: OFFENSE,
  };
}
/* The level that is entered and the levels of a line, § 3802(a)(2), (b), (c). The line speaks of the level within two hours after driving, and § 3802(g) lets a later test count. Where the two do not match, the filed line is kept, neither is taken to be wrong, and the count has no figure until the lawyer answers that the record supports the line (dui-lines.mjs, misfitOf).
   The text does not repeat the level, because Court view shows it too. */
function levelNote(row, f) {
  const [, section] = /^75 Pa\.C\.S\. § 3802(\(a\)\(2\)|\([bc]\))$/.exec(row.entry.cite) || [],
    [, over, from, to] = /BAC (?:>=(\.\d+)|(\.\d+)-<(\.\d+))/.exec(wordsOf(row.entry)) || [],
    level = MEASURED.test(f.bac || '') && +f.bac;
  if (!section || !(over || from) || (level === false && f.bacAt !== 'later')) return null;
  const line = `This line is for an alcohol level of at least ${
      over || `${from} but less than ${to}`
    } within two hours after driving.`,
    law = { cite: `75 Pa.C.S. § 3802${section}, (g)`, url: OFFENSE };
  if (level === false || (level >= +(over || from) && !(to && level >= +to)))
    /* The level fits or is not entered, and nobody has said when the sample was taken. */
    return f.bacAt === 'later'
      ? {
          later: true,
          text: `${line} You entered a later sample. The app does not ask whether it was taken within the two hours. If it was not, check the exception in § 3802(g).`,
          ...law,
        }
      : null;
  const why = `${line} You entered a level outside that${
    { driving: ' for the time of the offense', later: ' from a later sample' }[f.bacAt] ||
    ' and did not say when it was measured'
  }.`;
  return f.bacLine === 'yes'
    ? { key: true, text: `${why} You answered that the record supports the line, so its figures are shown.`, ...law }
    : {
        key: true,
        stop: true,
        level: true,
        text: why,
        misfit: {
          why: f.bacLine === 'no' ? `${why} You answered that the record does not support the line.` : why,
          short: 0,
          level: true,
        },
        ...law,
      };
}
const COUNTING = {
  text: 'Two DUI cases sentenced on the same day cannot each count as a prior offense of the other. Whether the one sentenced first counts for the other is not settled. A conviction from another state counts only if that state’s law is substantially similar to § 3802. New Jersey’s DUI law and New York’s aggravated DWI law are not, a divided Superior Court panel held in November 2026. Check whether further review was sought.',
  cite: '75 Pa.C.S. § 3806(a)(3), (b)(3); Vellon v. PennDOT, 292 A.3d 882 (Pa. 2023); Commonwealth v. Molnar, 2026 PA Super 256',
  url: PRIOR,
};
/* The Commission's lines for § 3802(h)(1) name no passenger. § 3804(c.1)(2) names a first offense under it. */
const childNote = k => {
  const adds =
      'a fine of at least $2,500 and 1 to 6 months in jail for a passenger under 18, § 3804(c.1)(2). This line includes neither.',
    ungraded = AFTER.h[k.level].grades.M || k.level === 'R';
  return {
    text: ungraded
      ? `With a passenger under 18, § 3803(b)(5)(i) makes this a first-degree misdemeanor with up to 5 years, while § 3803(c)(1) gives it six months and names no passenger. ${NO_DECISION} The sentence also adds ${adds}`
      : `The sentence adds ${adds}`,
    cite: `75 Pa.C.S. §§ ${ungraded ? '3803(b)(5)(i), (c)(1), ' : '3803(b)(5), '}3804(c.1)(2)`,
    url: PENALTY,
  };
};
export function matterNotes(row) {
  if (deathLine(row.entry) && !row.adjustments?.inchoate) return [deathNote(row)].filter(Boolean);
  const k = lineOf(row.entry);
  if (!k || row.adjustments?.inchoate) return [];
  const f = row.facts || {};
  return [
    numberNote(k, row, f),
    homicideNote(k, row, f),
    chargeNote(k, row, f),
    refusalNote(k, row),
    levelNote(row, f),
    k.n === 'h' && childNote(k),
    k.n > 1 && COUNTING,
  ].filter(Boolean);
}
/* Do the entries leave something open that the figures of this line rest on? */
export const lineOpen = row => !!row.entry && matterNotes(row).some(n => n.still);
/* The same, or whether another DUI charge fits the entered matters, which would bring other figures (asks). */
export const mattersOpen = row => !!row.entry && matterNotes(row).some(n => n.still || n.asks);
/* A line that counts on an earlier DUI matter, while nobody has answered whether there is one. */
export const matterUnasked = row => {
  const k = !row.adjustments?.inchoate && lineOf(row.entry);
  return !!k && k.n !== 1 && !['some', 'none'].includes(row.history?.dui);
};
/* The line asks for more earlier offenses than the entries give. Where the count keeps its figures all the same, another DUI of the case has to be one of them, and whether it counts is open. */
export const matterShort = row => !!row.entry && matterNotes(row).some(n => n.misfit && n.misfit.short > 0);
/* An alcohol level is entered that lies outside the levels of this line, whatever was answered about it, and the same while that answer is missing. */
export const offLevel = row => !!row.entry && !!levelNote(row, { ...row.facts, bacLine: '' })?.level;
/* A later sample is entered, and whether the two hours were kept is not known. */
export const laterSample = row => !!row.entry && !!levelNote(row, row.facts || {})?.later;
export const levelOpen = row => !!row.entry && matterNotes(row).some(n => n.level);
/* The table above as sentences, for a printed list. */
export const afterTable = () =>
  Object.entries(AFTER).flatMap(([n, by]) =>
    Object.entries(by).map(([level, set]) => ({
      text: `${{ 2: 'Second offense', 3: 'Third offense', h: 'Second offense under § 3802(h)(1)' }[n]}, ${
        LEVEL[level]
      }: ${Object.keys(set.grades)
        .map(g => `${upTo(g)}, § ${set.grades[g]}`)
        .join(', or ')}, ${jail(set.floor)}, and a fine of ${Object.keys(set.grades)
        .map(g => fineOf(set, g))
        .filter((x, i, l) => l.indexOf(x) === i)
        .join(' or ')}.`,
      cite: { cite: citeOf(set.grades, set, 0), url: GRADING },
    })),
  );
