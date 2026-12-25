/* Notes on single lines of the listing.
 * key marks a note that changes a figure or a grade, so the short report prints it too. whole marks one that says nothing about an attempt. */
import { Limits, Logic, analyze, entry, getIndex, makeRow, setBy } from './index.mjs';
import prints from '../data/code-prints.json';

const law = (t, s) => Limits.link(t.padStart(2, '0'), s),
  /* the addresses of the official statutes give Title 5 two digits */ CODE = n =>
    'https://www.pacodeandbulletin.gov/Display/pacode?file=/secure/pacode/data/204/chapter303a/s' + n + '.html';
export const wordsOf = e => ((e.parentDescription || e.parent?.desc || '') + ' ' + e.desc).trim();
const POINT = '204 Pa. Code § 303a.3(b)(4)',
  PHONE = years =>
    `For an offense since June 5, 2026, if the person is also convicted under 75 Pa.C.S. § 3316.1, on handheld devices, the score goes up 1 point and the maximum can rise by ${years} years. That is not calculated here. Before that date a driver could only be given a written warning.`;
export const LINES = [
  [
    /^18 Pa\.C\.S\. § 6108$/,
    /./,
    {
      text: 'In 2025 the Superior Court held this section unconstitutional as applied to a person who carried openly without a license. In 2026 it rejected an equal protection claim where the gun was concealed. No ruling by the Pennsylvania Supreme Court was found.',
      cite: 'Commonwealth v. Sumpter, 340 A.3d 977 (Pa. Super. 2025); Commonwealth v. Caruso, 2026 PA Super 112',
      url: 'https://www.pacourts.us/assets/opinions/Superior/out/J-A14011-24o%20-%20106412769315932961.pdf',
    },
  ],
  [
    /^75 Pa\.C\.S\. § 3367$/,
    /./,
    {
      text: 'The guidelines list a repeat offense as a misdemeanor. The Vehicle Code makes racing a summary offense, so confirm how the court graded it.',
      cite: '75 Pa.C.S. §§ 3367(d), 6502(a)',
      url: law('75', '3367'),
    },
  ],
  [
    /^18 Pa\.C\.S\. § 3923/,
    /no threat/,
    {
      text: 'Extortion is defined by a threat, and a theft by threat is at least a first-degree misdemeanor. The line marked “by threat” may be the one that fits.',
      cite: '18 Pa.C.S. §§ 3903(b), 3923(a)',
      url: law('18', '3923'),
    },
  ],
  [
    /^35 P\.S\. §§ 691/,
    /^Violation of Act/,
    {
      key: true,
      text: 'The Commission lists a third-degree misdemeanor. Act 123 of 2006 made a negligent violation a second-degree misdemeanor, and the maximum and the fine shown here are for that. The score and range here are the Commission’s, for the listed third-degree misdemeanor. An intentional or knowing violation is a third-degree felony with up to 7 years. A negligent violation within two years after a misdemeanor conviction is a first-degree misdemeanor with up to 5 years. Both of those carry a fine of $5,000 to $50,000 for each offense.',
      cite: '35 P.S. § 691.602(b), (b.1), (c)',
      url: 'https://www.legis.state.pa.us/WU01/LI/LI/US/HTM/1937/0/0394..HTM',
    },
  ],
  [
    /^18 Pa\.C\.S\. § 90[123]$/,
    /./,
    {
      text: 'An attempt, solicitation or conspiracy to commit murder has a maximum of its own: 40 years if serious bodily injury results, or 20 years if it does not.',
      cite: '18 Pa.C.S. § 1102(c)',
      url: law('18', '1102'),
    },
  ],
  [
    /^18 Pa\.C\.S\. § 7107\(a\)/,
    /./,
    {
      key: true,
      text: 'A 2022 act repealed this section where the two conflict. That act regulates athlete agents in Title 5 and makes a prohibited act a third-degree misdemeanor. Check which law fits the conduct.',
      cite: 'Act 139 of 2022, § 4(2); 5 Pa.C.S. §§ 3514, 3515',
      url: law('5', '3515'),
    },
  ],
  /* Alleyne reaches the ages in § 9717. Russell rejected the view that a victim's age falls outside it, but that sentence did not rest on § 9717, so the court went no further. */
  [
    /^18 Pa\.C\.S\. § (2702\(a\)\([14]\)$|3121\(a\)|3123\(a\)\([1-5]\)$)/,
    /./,
    {
      key: true,
      whole: true,
      text: 'Under Alleyne, the facts that trigger the minimum for a victim over 60, both ages and that the victim was not a police officer, must be proved to a jury beyond a reasonable doubt, not found by a judge at sentencing. No decision was found that settles whether § 9717 can still be enforced.',
      cite: '42 Pa.C.S. § 9717(a); Alleyne v. United States, 570 U.S. 99, 103 (2013); Commonwealth v. Russell, 209 A.3d 419, 424–25 & n.8 (Pa. Super. 2019)',
      url: 'https://www.courtlistener.com/opinion/4616631/commonwealth-v-russell/',
    },
  ],
  [
    /^18 Pa\.C\.S\. § 2702\(a\)\([1-7]\)/,
    /./,
    {
      whole: true,
      text: 'If the person is serving a sentence and the victim was an employee of a jail, prison or other detention facility, this sentence must run after the current one.',
      cite: '18 Pa.C.S. § 2703(b)',
      url: law('18', '2703'),
    },
  ],
  [
    /^18 Pa\.C\.S\. § 6121/,
    /./,
    {
      key: true,
      whole: true,
      text: 'The court cannot suspend the sentence or impose probation, and a person sentenced under this section is not eligible for parole. The offense requires a “crime of violence as defined in section 6102,” but § 6102 now has no such definition.',
      cite: '18 Pa.C.S. §§ 6102, 6121(a), (c)',
      url: law('18', '6121'),
    },
  ],
  /* § 9717 dates from 1982 and § 9756(b) from 1974. Ramos let a later, specific minimum prevail over the rule that a minimum is at most half of the maximum. */
  [
    /^18 Pa\.C\.S\. § 3922\(/,
    /\(<\$50\//,
    {
      key: true,
      whole: true,
      text: 'This grade carries at most one year, so a 12-month minimum would be the whole sentence. A minimum normally cannot be more than half of the maximum, but the Supreme Court has let a later, more specific minimum override that rule. No decision was found on whether § 9717 does.',
      cite: '42 Pa.C.S. § 9756(b)(1); Commonwealth v. Ramos, 83 A.3d 86, 92–94 (Pa. 2013)',
      url: 'https://static.case.law/a3d/83/html/0086-02.html',
    },
  ],
  /* The omnibus enhancement: one point for each enhancement the legislature has added since the guidelines were written. */
  [
    /^18 Pa\.C\.S\. § 6301\(a\)\(1\)\(ii\)/,
    /./,
    {
      text: 'The score goes up 1 point if the court finds that the person is a mandated reporter of child abuse, for an offense on or after August 26, 2025. That is not calculated here.',
      cite: '18 Pa.C.S. § 6301(e); ' + POINT,
      url: law('18', '6301'),
    },
  ],
  [
    /^18 Pa\.C\.S\. § 2706\(a\)/,
    /./,
    {
      text: 'The score goes up 1 point if the court finds a threat against a school entity or an institution of higher education, for an offense on or after December 21, 2026. That is not calculated here.',
      cite: '18 Pa.C.S. § 2706(d.1), (e); ' + POINT,
      url: law('18', '2706'),
    },
  ],
  [
    /^75 Pa\.C\.S\. § 3732\(a\)/,
    /^Homicide by vehicle$/,
    { text: PHONE(5), cite: '75 Pa.C.S. §§ 3316.1(g), 3732(b)(1.1), (3); ' + POINT, url: law('75', '3732') },
  ],
  [
    /^75 Pa\.C\.S\. § 3732\.1\(a\)/,
    /^Aggravated assault by vehicle$/,
    { text: PHONE(2), cite: '75 Pa.C.S. §§ 3316.1(g), 3732.1(b)(2), (4); ' + POINT, url: law('75', '3732.1') },
  ],
  [
    /^75 Pa\.C\.S\. § 3735\(a\)\(1\)/,
    /./,
    {
      key: true,
      text: 'Since December 22, 2025, homicide by vehicle while DUI is a first-degree felony, with at least 5 years in prison for each victim, if the person is also convicted of DUI after diversion, § 3802(h)(1). The Commission’s list has no line for that, so no score for it is shown here.',
      cite: '75 Pa.C.S. § 3735(a)(1)(iii), (a)(4)',
      url: law('75', '3735'),
    },
  ],
  [
    /^35 P\.S\. § 780-113\(a\)\((14|30)\)/,
    /^(?!.*780-114)/,
    {
      whole: true,
      text: 'If a person over 18 delivered the drug to someone under 18, or meant to, another statute sets a minimum of at least 1 year, plus at least 2 more within 1,000 feet of a school. It is not counted here. The Supreme Court struck down a similar law in 2015, and no later decision on this one was found. The line marked “Distribution to minors” has the details.',
      cite: '18 Pa.C.S. § 6314(a)–(c); Commonwealth v. Hopkins, 117 A.3d 247 (Pa. 2015)',
      url: law('18', '6314'),
    },
  ],
  /* A lawyer who opens the statute book finds these minimums still printed, so the app says why it counts none of them. */
  [
    /^35 P\.S\. § 780-113\(a\)\((14|30)\)/,
    /./,
    {
      whole: true,
      text: 'The statute books still print mandatory minimums by drug weight (18 Pa.C.S. § 7508), near a school (§ 6317) and with a firearm (42 Pa.C.S. § 9712.1). The courts struck them down, so none is counted here.',
      cite: 'Commonwealth v. Hopkins, 117 A.3d 247 (Pa. 2015) (§ 6317); Commonwealth v. Vargas, 108 A.3d 858, 876–77 (Pa. Super. 2014) (en banc) (§ 7508); Commonwealth v. Newman, 99 A.3d 86, 98, 101–03 (Pa. Super. 2014) (en banc) (§ 9712.1)',
      url: 'https://www.pacourts.us/assets/opinions/Superior/out/J-E01004-14o%20-%201020595552966808.pdf',
    },
  ],
  [
    /^18 Pa\.C\.S\. § 3126\(a\)\(7\)$/,
    /^(?!.*(2nd|course of conduct|touching))/,
    {
      key: true,
      text: 'This is the line for a first-degree misdemeanor. The same subsection is a third-degree felony, up to 7 years and $15,000, for a second or later offense, for a course of conduct, or when sexual or intimate parts touched as § 3126(b)(3)(iii) or (iv) describes. Use a felony line if one of those fits.',
      cite: '18 Pa.C.S. § 3126(b)(3)',
      url: law('18', '3126'),
    },
  ],
  [
    /^18 Pa\.C\.S\. § 6105\(a\)\(1\)/,
    /^(?!.*PFA)/,
    {
      text: 'This charge means that the person was already barred from having a firearm. The time to transfer firearms, at most 60 days, runs from the date that ban was imposed.',
      cite: '18 Pa.C.S. § 6105(a)(2)(i)',
      url: law('18', '6105'),
    },
  ],
];
/* A second drug sale doubles both limits. The list has a line of its own for it, and the figures here are that line's. */
function repeated(e, row) {
  if (!/^35 P\.S\. § 780-113\(a\)\(30\)/.test(e.cite) || /780-11[45]/.test(wordsOf(e)) || row.adjustments?.inchoate)
    return null;
  const at = getIndex().list,
    own = at.find(x => x.id === e.id),
    twin = at.find(x => x.parent === own && !x.removed && /780-115/.test(x.desc));
  if (!twin) return null;
  const { limit, short } = analyze(makeRow({ offense: twin.id, prs: null, facts: {} }));
  return {
    key: true,
    text: `If the person already has a conviction for possession with intent to deliver, or for a similar federal or state offense, the maximum is up to ${Limits.termText(
      limit.term,
    )} and the fine is ${short.fine.replace(/^U/, 'u')}. Use the line marked “Second or subsequent offense.”`,
    cite: '35 P.S. § 780-115',
    url: 'https://www.legis.state.pa.us/WU01/LI/LI/US/HTM/1972/0/0064..HTM',
  };
}
/* A new DUI after a conviction for DUI after diversion. Act 58 of 2025 and Act 36 of 2026 grade and punish it above the ordinary second or third offense. The Commission's list has no line for it. */
export const AFTER = {
  2: {
    A: [
      'a second-degree misdemeanor with up to 2 years',
      'at least 10 days in jail',
      '$500 to $5,000',
      '3803(a)(2), 3804(a)(3)',
    ],
    B: [
      'a first-degree misdemeanor with up to 5 years',
      'at least 90 days in jail',
      '$1,500 to $10,000',
      '3803(b)(3), 3804(b)(3)',
    ],
    C: [
      'a third-degree felony with up to 7 years',
      'at least 1 year in jail',
      'at least $2,500',
      '3803(b)(4.1)(i.1), 3804(c)(3)',
    ],
  },
  3: {
    A: [
      'a third-degree felony with up to 7 years',
      'at least 10 days in jail',
      '$500 to $5,000',
      '3803(a)(4), 3804(a)(3)',
    ] /* Both clauses fit, and (a) yields to (b): dui.js leaves the ceiling open too. “and” keeps the pair together where the passenger branch cuts the cite at its first comma. */,
    B: [
      'either a first-degree misdemeanor with up to 5 years or a third-degree felony with up to 7, because §§ 3803(b)(3) and (a)(4) both fit',
      'at least 1 year in jail',
      '$1,500 to $10,000',
      '3803(a)(4) and (b)(3), 3804(b)(4)',
    ],
    C: [
      'a second-degree felony with up to 10 years',
      'at least 1 year in jail',
      'at least $2,500',
      '3803(b)(4.1)(iii), 3804(c)(3)',
    ],
  },
};
function diversion(e) {
  const m = /^75 Pa\.C\.S\. § 3802\((\w)/.exec(e.cite),
    d = wordsOf(e);
  if (!m) return null;
  const url = law('75', '3803');
  if (m[1] === 'h')
    return {
      text: 'If a later DUI comes within 10 years after the diversion program was completed, this conviction raises it to a second-degree misdemeanor for general impairment, a first-degree misdemeanor for the high rate, an accident, a minor driver or a commercial or school vehicle, and a third-degree felony for a refusal, the highest rate, drugs or a passenger under 18. After that it counts as an ordinary prior offense.',
      cite: '75 Pa.C.S. §§ 3803(a)(2), (b)(3), (b)(4.1)(i.1), (b)(5)(ii), 3806(b)(4)',
      url,
    };
  const n = (/\(([23])(?:nd|rd) off\)/.exec(d) || [])[1];
  if (!n || /prior conviction 75-3735/.test(d)) return null;
  const level =
      /refused testing/.test(d) || /[cd]/.test(m[1])
        ? 'C'
        : /accident|damage to/.test(d) || /[bef]/.test(m[1])
        ? 'B'
        : 'A',
    child = /minor occupant/.test(d);
  let [grade, jail, fine, cite] = AFTER[n][level];
  if (child && level === 'A' && n === '3') return null; // the same felony, ten days and fine either way: §§ 3803(b)(5)(ii), 3804(a)(3)
  if (child && level !== 'C') {
    grade = 'a third-degree felony with up to 7 years';
    cite = '3803(b)(5)(ii)' + cite.slice(cite.indexOf(','));
  }
  return {
    key: true,
    text: `${
      n === '2' ? 'If the earlier conviction is' : 'If either earlier conviction is'
    } for DUI after diversion, § 3802(h)(1), and that diversion program was completed 10 years or less before this offense, this line does not fit. The offense is then ${grade}. The sentence is ${jail}${
      child ? ', 6 months to 2 years more for the passenger under 18 if § 3804(c.1) counts every earlier DUI,' : ''
    } and a fine of ${fine}, and it runs after any other, unless the two merge by law.`,
    cite: `75 Pa.C.S. §§ ${cite}${child ? ', (c.1)(3)' : ''}, (c.2), 3806(b)(4)`,
    url,
  };
}
/* Two DUI counts from one drive. The totals count one and cite Hill, where both counts were under § 3802(a)(1). Each pair of subsections here names the decision found for it, or says that none was found.
 * open marks a pair that may bring two sentences, and brief is what the Case screen says about it. The reports print more. Read on CourtListener and the General Assembly's site on December 23 and 24, 2026. No citator was run. */
const OPINION = 'https://www.courtlistener.com/opinion/',
  HILL = 'Commonwealth v. Hill, 238 A.3d 399 (Pa. 2020)',
  HILL_AT = OPINION + '4791144/commonwealth-v-hill-b-aplt/',
  SEE_HILL = { cite: `see ${HILL} (two counts under § 3802(a)(1))`, url: HILL_AT },
  MCCOY_AT = OPINION + '2058071/commonwealth-v-mccoy/';
/* Three alcohol ranges that do not overlap. */
const LEVELS = {
  pair: '§ 3802(a)(2), (b) and (c), any two',
  ...SEE_HILL,
  open: true,
  brief:
    'Both could be sentenced: no decision was found on these two subsections. One test result falls in only one of the two alcohol ranges.',
  more: 'These two subsections cover alcohol ranges that do not overlap, so one test result falls in only one of them. No decision was found on this pair. If both were proved, as with two test results, each has an element the other lacks, so both could be sentenced. 42 Pa.C.S. § 9765.',
};
const FARROW =
    'A later published decision describes McCoy as an elements case (Commonwealth v. Farrow, 168 A.3d 207, 217 (Pa. Super. 2017), disapproved on other grounds by Commonwealth v. Hill, 238 A.3d 399, 409 n.10 (Pa. 2020)).',
  FARROW_AT = 'https://static.case.law/a3d/168/html/0207-01.html',
  GIVEN = 'Commonwealth v. Given, 244 A.3d 508, 511–12 (Pa. Super. 2020)',
  GIVEN_AT = OPINION + '10315723/com-v-given-s/';
const PASCOE = {
  ...SEE_HILL,
  open: true,
  brief: 'Both could be sentenced: an unpublished 2025 decision, Pascoe, says these two subsections do not merge.',
  more: 'An unpublished 2025 decision holds that these two subsections do not merge, so both could be sentenced. Commonwealth v. Pascoe, No. 773 WDA 2024, slip op. at 10–11 (Pa. Super. Oct. 1, 2025).',
  also: [{ cite: 'Pascoe', url: OPINION + '10685272/com-v-pascoe-n/' }],
};
export const DUI_PAIRS = {
  'a1 a1': { pair: 'Two counts under § 3802(a)(1)', cite: HILL, url: HILL_AT },
  'a1 a2': {
    pair: '§ 3802(a)(1) with (a)(2)',
    cite: 'Commonwealth v. Burton, No. 1468 WDA 2017, slip op. at 12–15 (Pa. Super. July 12, 2019) (non-precedential)',
    url: OPINION + '4639203/com-v-burton-j/',
    more: `Burton did not apply the elements test of 42 Pa.C.S. § 9765. A later published decision relied on Burton for two counts under § 3802(d)(1) (${GIVEN}).`,
    also: [{ cite: 'Given', url: GIVEN_AT }],
  },
  'a1 b': {
    pair: '§ 3802(a)(1) with (b)',
    cite: 'see Commonwealth v. McCoy, 895 A.2d 18, 25–27 (Pa. Super. 2006) (counts under § 3802(a)(1) and (c))',
    url: MCCOY_AT,
    more: `McCoy did not apply the elements test of 42 Pa.C.S. § 9765. ${FARROW} A published 2009 decision with counts under § 3802(a)(1) and (b) says that general impairment merges with the counts set by alcohol level, but the merger it decided was of the § 3802(b) count into aggravated assault by vehicle while driving under the influence (Commonwealth v. Schmohl, 975 A.2d 1144, 1150 (Pa. Super. 2009)).`,
    also: [
      { cite: 'Farrow', url: FARROW_AT },
      { cite: 'Hill', url: HILL_AT },
      { cite: 'Schmohl', url: 'https://static.case.law/a2d/975/html/1144-01.html' },
    ],
  },
  'a1 c': {
    pair: '§ 3802(a)(1) with (c)',
    cite: 'Commonwealth v. McCoy, 895 A.2d 18, 25–27 (Pa. Super. 2006), aff’d on other grounds, 975 A.2d 586 (Pa. 2009)',
    url: MCCOY_AT,
    more:
      'McCoy did not apply the elements test of 42 Pa.C.S. § 9765. ' +
      FARROW +
      ' An unpublished 2020 decision follows McCoy (Commonwealth v. Williams, No. 1432 WDA 2019). An unpublished 2026 decision left the question to the trial court (Commonwealth v. Davis, No. 1113 WDA 2025).',
    also: [
      { cite: 'Farrow', url: FARROW_AT },
      { cite: 'Hill', url: HILL_AT },
      { cite: 'Williams', url: OPINION + '4777430/com-v-williams-m/' },
      { cite: 'Davis', url: OPINION + '10936753/com-v-davis-r/' },
    ],
  },
  'd1 d1': {
    pair: 'Two counts under § 3802(d)(1)',
    cite: GIVEN + '; Commonwealth v. Westlake, 295 A.3d 1281, 1289 (Pa. Super. 2023)',
    url: GIVEN_AT,
    more: 'Both decisions involved one drug and its own metabolite, and neither applied the elements test of 42 Pa.C.S. § 9765. A later published decision, on failure to register as a sex offender, declined to extend Given, partly for that reason (Commonwealth v. Beauchamps, 320 A.3d 717 (Pa. Super. 2024)). No published decision was found on two different drugs.',
    also: [
      { cite: 'Westlake', url: OPINION + '10317117/com-v-westlake-c/' },
      { cite: 'Beauchamps', url: OPINION + '10023900/com-v-beauchamps-n/' },
    ],
  },
  'a2 b': LEVELS,
  'a2 c': LEVELS,
  'b c': LEVELS,
  'a1 d2': { pair: '§ 3802(a)(1) with (d)(2)', ...PASCOE },
  'd2 d3': { pair: '§ 3802(d)(2) with (d)(3)', ...PASCOE },
  'd1 d2': {
    pair: '§ 3802(d)(1) with (d)(2)',
    ...SEE_HILL,
    open: true,
    brief:
      'Both could be sentenced: no published decision was found, and each of these two subsections has an element the other lacks.',
    more: 'No published decision was found on these two subsections. Sentences merge only when every element of one offense is in the other, 42 Pa.C.S. § 9765. Each of these has an element the other lacks, so both could be sentenced.',
  },
  'a1 f2': {
    pair: '§ 3802(a)(1) with (f)(2)',
    ...SEE_HILL,
    more: 'No decision was found on this pair. Every element of a count under § 3802(a)(1) is also an element under § 3802(f)(2), so the two should merge. 42 Pa.C.S. § 9765.',
  },
  same: {
    pair: 'Two counts under any other single subsection',
    ...SEE_HILL,
    more: `A published 2020 decision says that a single criminal act should bring no more than one sentence when it results in several convictions under the same subsection (${GIVEN}).`,
    also: [{ cite: 'Given', url: GIVEN_AT }],
  },
  h: {
    pair: '§ 3802(h)(1) with any other subsection',
    ...SEE_HILL,
    open: true,
    brief: 'Both could be sentenced: no decision was found on § 3802(h)(1) with another subsection.',
    more: 'No decision was found on this pair. A count under § 3802(h)(1) requires a violation of another subsection. If that is the violation in the other count, the two may merge. If it is a different one, the § 3802(h)(1) count need not include every element of the other count, so both could be sentenced. 42 Pa.C.S. § 9765.',
  },
  other: {
    pair: 'Any other pair of subsections',
    ...SEE_HILL,
    open: true,
    brief: 'Both could be sentenced: no decision was found on these two subsections.',
    more: 'No decision was found on these two subsections. Sentences merge only when every element of one offense is in the other, 42 Pa.C.S. § 9765, so both could be sentenced.',
  },
};
const duiPart = e => {
  const m = /^75 Pa\.C\.S\. § 3802\((\w)\)(?:\((\d)\))?/.exec(e.cite);
  return m && m[1] + (m[2] || '');
};
export function duiPair(a, b) {
  const p = duiPart(a),
    q = duiPart(b);
  if (!p || !q) return null;
  return (
    DUI_PAIRS[[p, q].sort().join(' ')] || DUI_PAIRS[p === q ? 'same' : p[0] === 'h' || q[0] === 'h' ? 'h' : 'other']
  );
}
/* A crash that was part of a § 3802(a)(1) violation moves its penalty to § 3804(b), and the list has lines of its own for that. So the plain line beside a count for a crash is worth a second look. § 3804(b) does not name § 3802(a)(2), and a refusal is under § 3804(c). This note is for the lawyer, not the client. */
const crash = e =>
    /^75 Pa\.C\.S\. § 37(32|35|42|43)(\.1)?\(/.test(e.cite) ||
    (/^18 Pa\.C\.S\. § 2504/.test(e.cite) && /with DUI/.test(wordsOf(e))),
  plainDui = e => /^75 Pa\.C\.S\. § 3802\((a\)\(1|h)\)/.test(e.cite) && /general impairment/.test(wordsOf(e));
export function crashNote(views, names) {
  const of = f => views.filter(v => v.row.entry && !v.row.adjustments?.inchoate && f(v.row.entry)),
    a = of(crash).map(v => v.id),
    d = of(plainDui),
    first = d.some(v => /\(1st off\)/.test(wordsOf(v.row.entry)));
  if (!a.length || !d.length) return null;
  return {
    lawyer: true,
    text: `${names(a).replace(/^c/, 'C')} ${
      a.length === 1 ? 'is' : 'are'
    } for a crash. If that crash was part of the DUI in ${names(
      d.map(v => v.id),
    )}, § 3804(b) sets a higher penalty than the line chosen${
      first ? ', and the first-offense exemptions from a suspension and an interlock do not fit' : ''
    }. Use the line that names an accident or damage.`,
    cite: '75 Pa.C.S. §§ 3804(b), (e)(2)(iii), 3805(a.1)(1)',
    url: law('75', '3804'),
  };
}
/* The same for a minor in the car, under § 3803(b)(5), beside a count for endangering a child. A line for a driver with a § 3735 conviction, or for a fifth DUI, has no version that names a minor. */
export function childNote(views, names) {
  const of = f => views.filter(v => v.row.entry && !v.row.adjustments?.inchoate && f(v.row.entry)),
    a = of(e => /^18 Pa\.C\.S\. § 4304\(a\)\(1\)/.test(e.cite)).map(v => v.id),
    d = of(
      e =>
        /^75 Pa\.C\.S\. § 3802\([a-f]\)/.test(e.cite) &&
        !/minor occupant|prior conviction 75-3735|5th\/subsq/.test(wordsOf(e)),
    ),
    first = d.some(v => /general impairment.*\(1st off\)/.test(wordsOf(v.row.entry)));
  if (!a.length || !d.length) return null;
  return {
    lawyer: true,
    text: `${names(a).replace(/^c/, 'C')} ${
      a.length === 1 ? 'is' : 'are'
    } for endangering a child. If someone under 18 was in the car during the DUI in ${names(
      d.map(v => v.id),
    )}, § 3803(b)(5) makes that DUI at least a first-degree misdemeanor, and § 3804(c.1) adds to the penalty${
      first ? '. The first-offense exemption from a suspension then does not fit' : ''
    }. Use the line that names a minor occupant.`,
    cite: '75 Pa.C.S. §§ 3803(b)(5), 3804(c.1), (e)(2)',
    url: law('75', '3803'),
  };
}
/* A weapon that belongs to one charge can raise the score of another. The score moves only when the weapon question on that other charge is answered, so the case says which charges against a person or a home still have no answer. */
const ARMED =
  /^18 Pa\.C\.S\. § (907|908|912|913|2701\(a\)\(2\)|2702\(a\)\(4\)|2702\.1|2707\.1|2716|6105\(a\)\(1\)|6106|6106\.1|6108|6121)(?![\d.])/;
export function weaponNote(views, names) {
  const ids = f => views.filter(v => v.row.entry && f(v)).map(v => v.id),
    a = ids(v => ARMED.test(v.row.entry.cite)),
    b = ids(v => {
      const d =
        /^18 Pa\.C\.S\. § (2[5-9]|3[0-7])\d\d(?!\d)/.test(v.row.entry.cite) &&
        Logic.adjustability(entry(v.row.entry.id)).dw;
      return d && !d.excluded && !d.disabled && (v.row.adjustments?.dw || 'none') === 'none';
    });
  if (!a.length || !b.length) return null;
  return {
    lawyer: true,
    text: `${names(a).replace(/^c/, 'C')} ${a.length === 1 ? 'involves' : 'involve'} a weapon, and ${names(b)} ${
      b.length === 1 ? 'has' : 'have'
    } no weapon finding. If the court finds that the person used a deadly weapon in ${
      b.length === 1 ? 'that charge' : 'one of those charges'
    }, its score goes up 3 points, or 2 if the weapon was only possessed.`,
    cite: '204 Pa. Code § 303a.3(b)(5)(i)',
    url: CODE('303a.3'),
  };
}
/* The Commission has corrected some lines since the Code was published, and the published Code still prints the earlier grade or score. */
function corrected(e) {
  const x = prints[e.id];
  if (!x) return null;
  const [sec, grade, score, group] = x;
  return {
    key: true,
    text: `The published Pennsylvania Code prints this line as ${grade}, gravity score ${score}, prior offense group ${group}. The Commission’s corrected list has ${e.cls.replace(
      /\^\d/,
      '',
    )}, gravity score ${e.ogs}, prior offense group ${e.pog.replace(
      /^POG/,
      '',
    )}. The app follows the corrected list. Confirm which one the court will use.`,
    cite: `204 Pa. Code § ${sec}; Pa. Comm’n on Sentencing, 8th Edition, “Errata – Complete” (June 12, 2025)`,
    url: 'https://pcs.la.psu.edu/guidelines-statutes/sentencing/8th-edition-sentencing-guidelines/',
  };
}
export const correctedLines = Object.keys(prints).length;
/* The statutes and decisions the figures come from, each once, in the form Pennsylvania courts use. One that this app adds for a line goes first. */
const plain = c =>
  c
    .replace(/Pa\. Cons\. Stat\./g, 'Pa.C.S.')
    .replace(/ \(binding(?: statutes)?\)/, '')
    .replace(/Pa\. Super\. Ct\./g, 'Pa. Super.');
/* The calculator names two decisions beside whole groups of lines. Lee concerns second-degree murder (row H5), and McAllister theft by deception, so each is named only there. The links already go to the statutes. */
const LEE = /; Commonwealth v\. Lee, 357 A\.3d 356, 395–97 \(Pa\. 2026\)$/,
  MCALLISTER = /; Commonwealth v\. McAllister, 2026 PA Super 172, slip op\. at 28–34$/;
/* A third retail theft is a felony under (b)(1)(iv), and (b.1) says which earlier cases count. The calculator names the paragraph on motor fuel. */
const onPoint = (cite, row) =>
  cite
    .replace(/^18 Pa\.C\.S\. § 3929\(b\)\(1\.1\)$/, '18 Pa.C.S. § 3929(b)(1)(iv), (b.1)')
    .replace(LEE, m => (row.ogs === 'H5' ? m : ''))
    .replace(MCALLISTER, m =>
      /^18 Pa\.C\.S\. § 3922\(/.test(row.entry ? row.entry.cite : '')
        ? m.replace('; ', '; see ') + ' (following Littlehales on how the claim is reviewed; claim waived)'
        : '',
    );
/* The penalty engine names only the general sections for third-degree murder. The 40 years are in § 1102(d). */
const thirdDegree = row =>
  !row.adjustments?.inchoate &&
  !!row.entry &&
  (/^18 Pa\.C\.S\. § (2502|2604)\(c\)/.test(row.entry.cite) ||
    (/^18 Pa\.C\.S\. § 2505\(a\)/.test(row.entry.cite) && /murder 3/.test(wordsOf(row.entry))));
/* Thefts graded by what was taken and how: the grade, and so the maximum, comes from section 3903. */
const BY_VALUE = /^18 Pa\.C\.S\. § 392[1-7](?![\d.])/;
export function figureSources(row, info) {
  const own = row.adjustments?.inchoate ? null : setBy(row),
    seen = new Map();
  for (const x of [
    ...(own ? [own] : []),
    ...(thirdDegree(row) ? [{ cite: '18 Pa.C.S. § 1102(d)', url: law('18', '1102') }] : []),
    ...(BY_VALUE.test(row.entry?.cite) ? [{ cite: '18 Pa.C.S. § 3903', url: law('18', '3903') }] : []),
    ...(info.raw.sources || []),
  ]) {
    const cite = onPoint(plain(x.cite || ''), row);
    if (cite && !seen.has(cite)) seen.set(cite, { cite, url: x.url });
  }
  return [...seen.values()];
}
export function lineNotes(row) {
  const e = row.entry;
  if (!e) return [];
  const d = wordsOf(e);
  return [
    corrected(e),
    diversion(e),
    repeated(e, row),
    ...LINES.filter(([c, w, n]) => c.test(e.cite) && w.test(d) && !(n.whole && row.adjustments?.inchoate)).map(
      x => x[2],
    ),
  ].filter(Boolean);
}
