/* Notes on single lines of the listing.
 * key marks a note that changes a figure or a grade, so the short report prints it too. clash marks one on an answer that does not fit the line though no figure turns on it: the page of the charge shows it above the figures. whole marks one that says nothing about an attempt. */
import { Limits, Logic, analyze, entry, getIndex, makeRow, setBy } from './index.mjs';
import { lineOf, matterNotes } from './dui-after.mjs';
import { saysCommercial } from './dui-priors.mjs';
import { codeScore } from './sources.mjs';
import prints from '../data/code-prints.json';
export { afterTable } from './dui-after.mjs';

const law = (t, s) => Limits.link(t.padStart(2, '0'), s),
  /* the addresses of the official statutes give Title 5 two digits */ CODE = n =>
    'https://www.pacodeandbulletin.gov/Display/pacode?file=/secure/pacode/data/204/chapter303a/s' + n + '.html';
export const wordsOf = e => ((e.parentDescription || e.parent?.desc || '') + ' ' + e.desc).trim();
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
  [
    /^18 Pa\.C\.S\. § 2505/,
    /./,
    {
      text: 'A victim under 18, or with an intellectual disability or autism spectrum disorder, has a higher listed score. No points are added. The statute, 18 Pa.C.S. § 2505(c)(1), says “or”. The text of § 303a.3(b)(6)(ii) says “and”. The Commission’s errata list of June 12, 2025 corrects that word to “or”.',
      cite: '18 Pa.C.S. § 2505(c)(1); 204 Pa. Code §§ 303a.3(b)(6)(ii), 303a.9, 303a.12; Pa. Comm’n on Sentencing, 8th Edition, “Errata – Complete” (June 12, 2025)',
      url: law('18', '2505'),
    },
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
      text: 'This is the line for a first-degree misdemeanor. The same subsection is a third-degree felony, up to 7 years and $15,000, for a second or later offense, for a course of conduct, or when sexual or intimate parts touched as § 3126(b)(3)(iii) or (iv) describes. Use a felony line if one of those fits. Ask about any earlier indecent assault. That is its own question, apart from the one about listed sexual offenses under 42 Pa.C.S. § 9718.2.',
      cite: '18 Pa.C.S. § 3126(b)(3)',
      url: law('18', '3126'),
    },
  ],
  [
    /^18 Pa\.C\.S\. § 6105\(a\)\(1\)/,
    /^(?!.*PFA)/,
    {
      text: 'This charge means that the person was already barred from having a firearm. The state’s time to sell or transfer firearms, at most 60 days, ran from the date that ban was imposed. It was not permission to keep or use them.',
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
/* What a conviction under § 3802(h)(1) does to a later DUI. What it does to this one, on a numbered line, is a result of its own: dui-after.mjs. */
const after = e =>
  /^75 Pa\.C\.S\. § 3802\(h/.test(e.cite) && {
    text: 'If a later DUI comes within 10 years after the diversion program was completed, this conviction raises it to a second-degree misdemeanor for general impairment, a first-degree misdemeanor for the high rate, an accident, a minor driver or a commercial or school vehicle, and a third-degree felony for a refusal, the highest rate, drugs or a passenger under 18. After that it counts as an ordinary prior offense.',
    cite: '75 Pa.C.S. §§ 3803(a)(2), (b)(3), (b)(4.1)(i.1), (b)(5)(ii), 3806(b)(4)',
    url: law('75', '3803'),
  };
/* § 3804(c)(2)(ii) and (c)(3)(ii) say “not less than” and stop there, while every other clause on a DUI fine names both ends. The highest amount is then the one 18 Pa.C.S. § 1101 sets for the grade. */
const GENERAL = {
  'M-1': ['first-degree misdemeanor', '$10,000', 4],
  'F-3': ['third-degree felony', '$15,000', 3],
  'F-2': ['second-degree felony', '$25,000', 2],
};
export function fineNote(row) {
  const e = row.entry,
    l = lineOf(e),
    top = GENERAL[e.cls.slice(0, 3)],
    { state = 'tier' } = row.refusal || {};
  /* A refusal that § 3804(c) does not cover has the fine of another clause, which names both ends (refusal.mjs). */
  if (!l || l.level !== 'C' || l.n === 1 || !top || state === 'general') return null;
  const [clause, least] = l.n === 'h' || l.n === 2 ? ['(c)(2)(ii)', '$1,500'] : ['(c)(3)(ii)', '$2,500'];
  return {
    key: true,
    text: `${
      state === 'open' ? 'If § 3804(c) applies, the' : 'The'
    } DUI penalty section sets a fine of at least ${least} here and names no highest amount. The ${
      top[1]
    } is the general limit for a ${top[0]}.`,
    cite: `75 Pa.C.S. § 3804${clause}; 18 Pa.C.S. § 1101(${top[2]})`,
    url: law('75', '3804'),
  };
}
const young = row => /^1[34]$/.test((row.facts || {}).passenger || '');
/* A passenger under 18 is entered, and the figures of this DUI line count none. They stand all the same, because the line can be the one of an offer. */
export const leavesChild = row => {
  const l = lineOf(row.entry);
  return !!l && !l.child && !row.adjustments?.inchoate && young(row);
};
/* A passenger under 18 and an accident each have lines of their own. A line without them says nothing about either, so the page says what they would change until the answer is there, and says that the line does not fit once the answer goes against it.
   The accident counts only under § 3802(a)(1), § 3804(b), and any injury or damage is enough. The question on the charge is about ARD and asks for a death or a serious injury, so “no” there does not settle this. */
export function drivenNotes(row) {
  const e = row.entry,
    l = lineOf(e),
    f = row.facts || {};
  if (!l || l.n === 'h' || row.adjustments?.inchoate) return [];
  const own = wordsOf(e),
    twin = l.child ? null : getIndex().list.find(x => x.cite === e.cite && wordsOf(x).startsWith(own + ';')),
    out = [];
  if (!l.child && f.passenger !== 'none') {
    const adds = `${
      twin && twin.cls !== e.cls ? 'a higher grade and ' : ''
    }a further penalty: a fine of at least $1,000 the first time, and jail after an earlier one`;
    out.push({
      key: true,
      text: !young(row)
        ? `Not entered: whether a passenger was under 18. That would bring ${adds}.`
        : twin
        ? `A passenger under 18 is entered, and this line is for a DUI without one. Use the line for a minor occupant. It brings ${adds}.`
        : `A passenger under 18 is entered, and this line is for a DUI without one. The list has no line for this offense with a minor occupant. The law adds ${adds}.`,
      cite: '75 Pa.C.S. §§ 3803(b)(5), 3804(c.1)',
      url: law('75', '3804'),
    });
  }
  if (l.level === 'A' && /\(a\)\(1\)$/.test(e.cite))
    out.push({
      key: true,
      text:
        f.hurt === 'yes'
          ? 'An accident with a death or a serious injury is entered, and this line is for a DUI without an accident. Use the line that names the accident. It brings the penalties for the high rate.'
          : 'This line is for a DUI without an accident. If one injured anyone or damaged a vehicle or other property, the penalties for the high rate apply. Use the line that names the accident.',
      cite: '75 Pa.C.S. § 3804(b)',
      url: law('75', '3804'),
    });
  if (saysCommercial(row) && f.commercial === 'no')
    out.push({
      clash: true,
      text: 'This line is for a commercial vehicle, and you answered that the person was not a commercial driver. The two do not fit together. Check which one is right. Until then the loss of the commercial license stays listed.',
      cite: '75 Pa.C.S. §§ 102, 1611(a), 3802(f)(1)(i)',
      url: law('75', '1611'),
    });
  return out;
}
/* Two DUI counts from one drive. The totals count one and cite Hill, where both counts were under § 3802(a)(1). Each pair of subsections here names the decision found for it, or says that none was found.
 * open marks a pair that no controlling decision settles, and brief is what the Case screen says about it. Both results then stand in the totals. one marks an open pair for which a decision gives one sentence, on that pair or on the one next to it, so that result comes first there. For every other open pair a sentence on each comes first, because § 9765 merges nothing unless the elements do. The reports print more, with the authority on each side. Read on CourtListener, the courts' and the General Assembly's sites on December 23 to 25, 2026. No citator was run. */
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
/* The two sides of the question for every pair that no controlling decision settles. */
const ONE_HARM =
    'For one sentence: Commonwealth v. McCurdy, 735 A.2d 681 (Pa. 1999), on former § 3731, reads one episode of impaired driving as one harm, and Given and Pesikan v. Attorney General, Nos. 20-3307 & 21-1262, slip op. at 6–7 n.4 (3d Cir. Sept. 26, 2023) (persuasive), read it that way for § 3802.',
  ELEMENTS =
    'For two: 42 Pa.C.S. § 9765 merges sentences only when every element of one offense is in the other, and Commonwealth v. Edwards, 256 A.3d 1130 (Pa. 2021), compares the elements and not the facts.',
  SIDES = [
    { cite: 'Given', url: GIVEN_AT },
    { cite: 'Pesikan', url: 'https://www2.ca3.uscourts.gov/opinarch/203307p.pdf' },
    {
      cite: 'Edwards',
      url: 'https://www.pacourts.us/assets/opinions/Supreme/out/J-11-2021mo%20-%20104866433143170704.pdf?cb=1',
    },
  ];
const PASCOE = {
  cite: '42 Pa.C.S. § 9765; Commonwealth v. Pascoe, No. 773 WDA 2024, slip op. at 10–11 (Pa. Super. Oct. 1, 2025) (non-precedential)',
  url: OPINION + '10685272/com-v-pascoe-n/',
  open: true,
  brief:
    'Pascoe, a non-precedential 2025 decision, says these two do not merge. Older published decisions point to one sentence.',
  more: `${ELEMENTS} Pascoe applied that test to these two subsections and found no merger, but it is persuasive only. ${ONE_HARM}`,
  also: [{ cite: 'Pascoe', url: OPINION + '10685272/com-v-pascoe-n/' }, ...SIDES],
};
export const DUI_PAIRS = {
  'a1 a1': { pair: 'Two counts under § 3802(a)(1)', cite: HILL, url: HILL_AT },
  'a1 a2': {
    pair: '§ 3802(a)(1) with (a)(2)',
    cite: 'Commonwealth v. Burton, No. 1468 WDA 2017, slip op. at 12–15 (Pa. Super. July 12, 2019) (non-precedential)',
    url: OPINION + '4639203/com-v-burton-j/',
    open: true,
    one: true,
    brief: 'Burton, a non-precedential 2019 decision, gives one sentence, but it did not compare the elements.',
    more: `Burton did not apply the elements test of 42 Pa.C.S. § 9765, so two sentences are possible. A later published decision relied on Burton for two counts under § 3802(d)(1) (${GIVEN}).`,
    also: [{ cite: 'Given', url: GIVEN_AT }],
  },
  'a1 b': {
    pair: '§ 3802(a)(1) with (b)',
    cite: 'see Commonwealth v. McCoy, 895 A.2d 18, 25–27 (Pa. Super. 2006) (counts under § 3802(a)(1) and (c))',
    url: MCCOY_AT,
    open: true,
    one: true,
    brief: 'No decision was found on these two. McCoy merges (a)(1) with (c), but it did not compare the elements.',
    more: `McCoy did not apply the elements test of 42 Pa.C.S. § 9765, so two sentences are possible. ${FARROW} A published 2009 decision with counts under § 3802(a)(1) and (b) says that general impairment merges with the counts set by alcohol level, but the merger it decided was of the § 3802(b) count into aggravated assault by vehicle while driving under the influence (Commonwealth v. Schmohl, 975 A.2d 1144, 1150 (Pa. Super. 2009)).`,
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
    open: true,
    one: true,
    /* One sentence leads here on a precedential decision, and every page asks the lawyer to confirm it. The other pairs with one sentence rest on less and say that the point is not settled. */
    confirm: true,
    brief:
      'McCoy gives one sentence, but it did not compare the elements, and a later decision disapproves the cases it rests on.',
    more:
      'McCoy did not apply the elements test of 42 Pa.C.S. § 9765, so two sentences are possible. The affirmance decided only a question about the right to counsel. Commonwealth v. Cianci, 130 A.3d 780, 783 n.2 (Pa. Super. 2015), disapproves the line of cases that McCoy rests on. ' +
      FARROW +
      ' An unpublished 2020 decision follows McCoy (Commonwealth v. Williams, No. 1432 WDA 2019). A 2026 panel sent the same question back to the trial court (Commonwealth v. Davis, No. 1113 WDA 2025, slip op. at 13 n.5 (Pa. Super. July 30, 2026) (non-precedential)).',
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
    cite: '42 Pa.C.S. § 9765',
    url: law('42', '9765'),
    open: true,
    brief: 'No decision was found on these two. The elements point to two sentences, older decisions to one.',
    more: `No decision was found on these two subsections. ${ELEMENTS} ${ONE_HARM}`,
    also: SIDES,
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
      /* A no is an answer. Only a question that nobody has answered, or a weapon that is only alleged, is still open. */
      return d && (v.row.general || []).some(g => g.id === 'dw' && g.state === 'open');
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
/* The Commission has corrected some lines since the Code was published, and the published Code still prints the earlier grade or score.
   Where only the score differs, neither source is adopted and both ranges are shown (sources.mjs).
   Where the grade differs too, the statute decides it. These are the lines for a DUI with two or more prior offenses and a minor occupant: a third-degree felony, and so prior offense group 2. On four of them the Code also prints another score. Those keep the corrected one, and the note says that it is less certain. */
const MEMO = 'Pa. Comm’n on Sentencing, 8th Edition, “Errata – Complete” (June 12, 2025)',
  MEMO_URL = 'https://pcs.la.psu.edu/guidelines-statutes/sentencing/8th-edition-sentencing-guidelines/';
function corrected(e, row) {
  const x = prints[e.id];
  if (!x) return null;
  const [sec, grade, score, group] = x;
  if (codeScore(e))
    return {
      key: true,
      text: `Two gravity scores are printed for this line. Printed Code: ${score}. Commission correction of June 12, 2025: ${
        e.ogs
      }. The grade (${grade}) and the prior offense group (${group}) are the same in both. Which score a court must use is not settled, so the app shows both ranges and adopts neither. The mitigated and aggravated ranges and the other results use the Commission correction.${
        +row.prs > 0
          ? ' To see the printed Code with a conviction left out, choose a prior record score for this charge alone.'
          : ''
      }`,
      cite: `204 Pa. Code § ${sec}; ${MEMO}; 42 Pa.C.S. § 2155(a)(2), (c)(1)`,
      url: MEMO_URL,
    };
  return {
    key: true,
    text: `The statute sets the grade. With two or more prior offenses and a minor occupant, this DUI is a third-degree felony, and that puts it in prior offense group ${e.pog.replace(
      /^POG/,
      '',
    )}. The printed Code still shows ${grade} and group ${group}. ${
      score === e.ogs
        ? `Both sources print gravity score ${score}.`
        : `The printed Code shows gravity score ${score}. The Commission correction shows ${e.ogs}, and the app uses ${e.ogs}. That score is less certain than the grade.`
    }`,
    cite: `75 Pa.C.S. § 3803(b)(5)(ii); 204 Pa. Code §§ 303a.4(a)(3)(ii), ${sec}; ${MEMO}`,
    url: law('75', '3803'),
  };
}
export const correctedLines = Object.keys(prints).length;
/* How many of them differ in the score alone. */
export const twoScoreLines = () => Object.keys(prints).filter(id => codeScore(entry(+id))).length;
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
    /* Contempt has a sentence of its own. The sections on graded crimes have no part in it. */
    ...(info.raw.sources || []).filter(x => row.grade !== 'Contempt' || x.cite === row.entry.cite),
  ]) {
    const cite = onPoint(plain(x.cite || ''), row);
    if (cite && !seen.has(cite)) seen.set(cite, { cite, url: x.url });
  }
  return [...seen.values()];
}
/* A line on the reference list whose score needs more said than that it is the default for its grade. A line that prints another score or group than the Commission's own rule gives is in omnibus.mjs, DEPARTS. */
const TABLE = 'https://www.pacodeandbulletin.gov/secure/pacode/data/204/chapter303a/s303a.11.html';
export function scoredBy(e) {
  if (e.src !== 'unpub' || e.cls !== 'M-1') return null;
  return /^18 Pa\.C\.S\. § 3929\(a\)\(1\)$/.test(e.cite) && e.ogs === '7'
    ? {
        key: true,
        text: 'Section 303a.9 does not list this grade for § 3929(a)(1). The score of 7 is the default for an unlisted first-degree misdemeanor. The same grade is listed at 5 for § 3929(a)(2) to (5). Which one applies is an open question.',
        cite: '204 Pa. Code §§ 303a.3(a)(4), 303a.11(a)',
        url: TABLE,
      }
    : null;
}
/* A footnote of the Commission names the older companions only. This one joined them after the year of warnings. */
export const phoneToo = day =>
  day && day < '2026-06-05'
    ? ''
    : day === '2026-06-05'
    ? '. Whether a conviction under 75 Pa.C.S. § 3316.1, on handheld devices, can count for an offense on June 5, 2026 is not settled.'
    : '. For offenses on or after June 6, 2026, a conviction under 75 Pa.C.S. § 3316.1, on handheld devices, counts too.';
export function lineNotes(row) {
  const e = row.entry;
  if (!e) return [];
  const d = wordsOf(e);
  return [
    corrected(e, row),
    ...matterNotes(row),
    after(e),
    repeated(e, row),
    ...LINES.filter(([c, w, n]) => c.test(e.cite) && w.test(d) && !(n.whole && row.adjustments?.inchoate)).map(
      x => x[2],
    ),
  ].filter(Boolean);
}
