/* The findings that change an offense gravity score, each as a fact of the count.
 *
 * The listing gives every line a score. Some facts raise it: 204 Pa. Code § 303a.3(b). The court decides them at sentencing, by a preponderance of the evidence, § 303a.3(b)(1).
 * FINDINGS is the one table of them. Each entry says which lines it reaches, what it adds, what is asked, where it comes from, from which day it applies and what it may not be combined with.
 *
 * What was answered, and what it does:
 *   ''          not known              both results stand, the printed one without it (branches.mjs, family 'score')
 *   'alleged'   only alleged           the same: an allegation is not a finding
 *   'no'        no                     nothing is added, and the reason is kept (info.ruled, “Left out because of an answer”)
 *   'counted'   already counted        nothing is added a second time, § 303a.3(b)(3), and the reason is kept
 *   'admitted', 'agreed', 'found'      the points are added, as a step of its own with its name
 * An offense before the first day of a finding takes nothing, whatever was answered. With no day entered both results stand.
 * Several open findings are shown one at a time, and the ones that lead to the same score in one line. The combinations are never listed.
 *
 * The general enhancements (deadly weapon, school zone, gang, household) are in the table too. The calculator adds them (logic.js). Here they get “not answered” and “no” as two different answers.
 *
 * Never twice, § 303a.3(b)(3): what is an element of the crime, what the listed line already counts, what was already added another way. No line of Level G or H takes points, and no score goes past 30.
 *
 * Read in the official texts on December 25, 2026: 204 Pa. Code §§ 303a.3(b), 303a.12; 18 Pa.C.S. §§ 2706, 2718, 3011, 3012, 3024, 3133, 3301, 3502, 3503, 5515(a), 6301, 6312; 23 Pa.C.S. § 6311;
 * 42 Pa.C.S. §§ 9720.2, 9720.5, 9720.6, 9754(a); 75 Pa.C.S. §§ 3316.1, 3732, 3732.1; 1 Pa.C.S. § 1910.
 */
import './self.js';
import { SAYS } from './accepted.mjs';
import { longDate } from './tiers.mjs';
const S = globalThis.self,
  link = (t, s) => S.SGChargeLimits.link(t, s),
  CODE = n =>
    'https://www.pacodeandbulletin.gov/Display/pacode?file=/secure/pacode/data/204/chapter303a/s' + n + '.html';

/* ---- the words that several findings share ---- */
export const DECIDES = 'The court decides at sentencing, by a preponderance of the evidence.',
  ONCE =
    'Do not add points for a fact that is an element of the crime, is already in this line or was already added another way.',
  OMNIBUS =
    'The Sentencing Commission has not adopted a rule of its own for this point. It comes from the general rule for new enhancements.';
const NEW_POINT = '204 Pa. Code § 303a.3(b)(4)',
  rule = (own, para) => `${own}; 204 Pa. Code §§ 303a.3(b)(2)(ii), (3), ${para}, 303a.12`,
  marked = e => /E/.test(e.me || ''),
  points = n => `${n} point${n === 1 ? '' : 's'}`;
/* “A, B and C”, “A, that B, or that C”. Parts that hold a comma of their own take one before “and” as well. */
const and = l => (l.length < 3 ? l.join(' and ') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]),
  andThen = l => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ', and ' + l[l.length - 1]),
  or = l => (l.length < 3 ? l.join(' or ') : l.slice(0, -1).join(', ') + ' or ' + l[l.length - 1]);

/* ---- which lines ---- */
const burglary = e => /^18 Pa\.C\.S\. § 3502\(/.test(e.cite),
  act = e => (burglary(e) ? 'burglary' : 'trespass'),
  /* § 3503(b.3)(3)(iii) makes the biosecurity trespass a first-degree misdemeanor because it damaged or killed an animal or a plant. */
  damage = e => /damage plant\/animal/.test(e.desc),
  threat = e => /^18 Pa\.C\.S\. § 2706\(a\)/.test(e.cite),
  corruption = e => /^18 Pa\.C\.S\. § 6301\(a\)\(1\)\(ii\)/.test(e.cite),
  crash = e => /^75 Pa\.C\.S\. § 3732(\.1)?\(a\)/.test(e.cite),
  death = e => /^75 Pa\.C\.S\. § 3732\(a\)/.test(e.cite),
  /* The other lines of the two crash offenses already count one or two other convictions, § 303a.3(b)(7)(i), (ii). */
  alone = e => /^(Homicide|Aggravated assault) by vehicle$/.test(e.desc),
  arson = e => /^18 Pa\.C\.S\. § 3301\(/.test(e.cite),
  extortion = e => /^18 Pa\.C\.S\. § 3133\(/.test(e.cite),
  images = e => /^18 Pa\.C\.S\. § 6312\([bcd]\)/.test(e.cite),
  contact = e => images(e) && /when indecent contact depicted/.test(e.desc),
  /* The list prints “or determination of prepubescence” on this line and on the one for a child under 10. */
  overlap = e => contact(e) && /\(10-<13 yrs\. or determination of prepubescence\)/.test(e.desc),
  traffic = e => /^18 Pa\.C\.S\. § 301[12]\(/.test(e.cite),
  /* A line at 27 already holds a minor in sexual servitude. */
  minorLine = e => traffic(e) && /minor being subjected to sexual servitude/.test(e.desc),
  /* § 3011(a)(1) is about sexual servitude itself, and (a)(2) about profiting from it. */
  sexualByDefinition = e => /^18 Pa\.C\.S\. § 3011\(a\)\([12]\)/.test(e.cite),
  kidnap = e => /^18 Pa\.C\.S\. § 3012\(b\)\(3\)/.test(e.cite);
/* The new line for § 3011(a)(1) carries no E, because the Commission's list of new offenses prints the mark nowhere. The factors of § 303a.3(b)(6)(iii) reach it by section. */
const servitudeLine = e => traffic(e) && !minorLine(e) && (marked(e) || e.src === 'new');

/* ---- the table ----
 * id        the name of the answer among the facts of the count
 * on        the lines it reaches, and lines says the same in words
 * points    what it adds, or fixed: the score it sets
 * step      its name among the facts applied        label, question, why    what the page asks
 * that      the finding, to stand after “the court finds that”       not    the same for a no
 * short     in a few words, for the name of the other result         needs  what is missing while it is open
 * factor    the rule, for the note                  cite, section, url      where it comes from
 * from, to  the first and the last day of an offense it reaches, or null      disputed   a day on which two readings differ
 * event     which day decides                       provisional   true where the guidelines have no rule of their own yet
 * notWith   what it is never combined with
 * A word can depend on the line. Then it is a function of the entry. */
const NOT_KNOWN = 'Not known';
export const BASIS = { admitted: 'as admitted', agreed: 'as the parties agreed', found: 'as the court found' };
const ANSWERS = [
  ['', NOT_KNOWN],
  ['no', 'No'],
  ['admitted', 'Yes, admitted'],
  ['agreed', 'Yes, agreed by the parties'],
  ['found', 'Yes, found by the court'],
  ['alleged', 'Only alleged'],
  ['counted', 'Yes, but already counted another way'],
];
const ARSON =
    'Unless already in the line, +2 on a first-degree felony for any of these findings: more than three people were inside the property, the fire caused more than $1 million in property damage, or the person used, tried to use or possessed an explosive or incendiary device. Whether two findings add up is an open question. The table also prints +3 for a lower grade, but the list marks no lower-grade arson line for it.',
  IMAGES =
    'Unless already in the line: +1 if an image shows bondage of a child, a dangerous weapon used in a sexual context, penetration or attempted penetration of a child, or an act that would be a crime under chapter 25, 27 or 31 of the Crimes Code. +1 if the child is known to the person. 51 to 200 images +1, 201 to 500 +2, more than 500 +3. A picture counts as 1 image and a video as 50.',
  TRAFFIC =
    'Unless already in the line: sexual servitude +2, a victim under 18 +2, a victim under 13 +4. If the person also committed kidnapping, rape or involuntary deviate sexual intercourse in the course of it, the score is 27. Whether other points go on top of 27 is an open question.';
export const FINDINGS = [
  {
    id: 'animal',
    lines: '18 Pa.C.S. §§ 3502, 3503: every line that the list marks E',
    on: e => /^18 Pa\.C\.S\. § 350[23]\(/.test(e.cite) && marked(e),
    points: 1,
    step: 'Domestic animal harmed or killed',
    label: 'Harm to a domestic animal',
    question: e =>
      `${
        damage(e) ? 'Apart from the damage that sets this grade, was' : 'Was'
      } a domestic animal harmed or killed in the course of the ${act(e)}?`,
    why: 'A domestic animal is a dog, cat, horse or other equine animal, bovine animal, sheep, goat or pig. The rule does not say what counts as harm. If a separate cruelty charge covers the same harm, whether the point still applies is an open question.',
    that: e =>
      `${
        damage(e) ? 'apart from the damage that sets this grade, ' : ''
      }a domestic animal was harmed or killed in the course of the ${act(e)}`,
    not: e =>
      `no domestic animal was harmed or killed in the course of the ${act(e)}${
        damage(e) ? ' apart from the damage that sets this grade' : ''
      }`,
    needs: e => `whether a domestic animal was harmed or killed in the course of the ${act(e)}`,
    short: 'harm to a domestic animal',
    factor: e =>
      `The score goes up 1 point if the court finds that a domestic animal was harmed or killed in the course of the ${act(
        e,
      )}${
        damage(e) ? ', apart from the damage that sets this grade' : ''
      }. Domestic animal means a dog, cat, horse or other equine animal, bovine animal, sheep, goat or pig.`,
    section: e => (burglary(e) ? '§ 3502(d.1)' : '§ 3503(c.2)'),
    cite: e =>
      burglary(e)
        ? rule('18 Pa.C.S. § 3502(d.1)', '(6)(vi)(B)')
        : rule(`18 Pa.C.S. § 3503(${damage(e) ? 'b.3)(3)(iii), (c.2' : 'c.2'})`, '(6)(vii)(A)'),
    url: e => link('18', burglary(e) ? '3502' : '3503'),
    from: null,
    to: null,
    event: 'offense',
    provisional: false,
    notWith: [
      'the damage to an animal that already sets the grade, 18 Pa.C.S. § 3503(b.3)(3)(iii)',
      'the same harm counted another way, § 303a.3(b)(3)',
    ],
  },
  {
    id: 'schoolTarget',
    lines: '18 Pa.C.S. § 2706(a)(1), (2), (3): the M-1 and the F-3 lines',
    on: threat,
    points: 1,
    step: 'Threat against a school or college (provisional)',
    label: 'A school or college as the target',
    question: 'Was the threat against a school entity or an institution of higher education?',
    why: 'A school entity is a public, charter, cyber charter, private or nonpublic school, an intermediate unit, or an area career and technical school in Pennsylvania. An institution of higher education is a community college, a State System university, Penn State, Pitt, Temple, Lincoln, another State-related institution, an accredited private or independent college or university, or a private licensed school. Whether people were diverted from the building is another question. It decides the grade.',
    that: 'the threat was against a school entity or an institution of higher education',
    not: 'the threat was not against a school entity or an institution of higher education',
    needs: 'whether the threat was against a school entity or an institution of higher education',
    short: 'a threat against a school or college',
    factor: `The score goes up 1 point if the court finds that the threat was against a school entity or an institution of higher education, for an offense on or after December 21, 2026. A first-degree misdemeanor goes from 7 to 8. A third-degree felony goes from 8 to 9. Diverting people from the building raises the grade, but it does not add this point by itself. ${OMNIBUS}`,
    section: '§ 2706(d.1)',
    cite: '18 Pa.C.S. § 2706(d.1), (e); ' + NEW_POINT,
    url: () => link('18', '2706'),
    from: '2026-12-21',
    to: null,
    event: 'offense',
    provisional: true,
    notWith: ['a target that is not covered', 'the diversion of people from the building, which decides the grade'],
  },
  {
    id: 'reporter',
    lines: '18 Pa.C.S. § 6301(a)(1)(ii)',
    on: corruption,
    points: 1,
    step: 'Mandated reporter of child abuse (provisional)',
    label: 'Mandated reporter',
    question: 'Is the person a mandated reporter of child abuse?',
    why: '23 Pa.C.S. § 6311(a) names the adults who must report suspected child abuse. They include school employees, health care and child care workers, clergy, foster parents, peace officers and people who work with children in a program or activity.',
    that: 'the person is a mandated reporter of child abuse',
    not: 'the person is not a mandated reporter of child abuse',
    needs: 'whether the person is a mandated reporter of child abuse',
    short: 'a mandated reporter',
    factor: `The score goes up 1 point, from 10 to 11, if the court finds that the person is a mandated reporter of child abuse, for an offense on or after August 26, 2025. ${OMNIBUS}`,
    section: '§ 6301(e)',
    cite: '18 Pa.C.S. § 6301(e); 23 Pa.C.S. § 6311(a); ' + NEW_POINT,
    url: () => link('18', '6301'),
    from: '2025-08-26',
    to: null,
    event: 'offense',
    provisional: true,
    notWith: ['18 Pa.C.S. § 6301(a)(1)(i) and (a)(2), which subsection (e) does not name'],
  },
  {
    id: 'phone',
    lines:
      '75 Pa.C.S. §§ 3732(a), 3732.1(a): the plain line of each. On the lines that already count another conviction the point is shown as an open question',
    on: crash,
    points: 1,
    step: 'Handheld-device conviction (provisional)',
    label: 'Conviction for using a handheld device',
    question: 'Is the person also convicted of using a handheld device while driving, 75 Pa.C.S. § 3316.1?',
    why: 'It must be a conviction. A written warning does not count. Texting, § 3316, cannot be charged as well for the same time and place.',
    lead: '',
    that: 'the person is also convicted under 75 Pa.C.S. § 3316.1, on handheld devices',
    not: 'the person is not also convicted under 75 Pa.C.S. § 3316.1',
    needs: 'whether the person is also convicted under 75 Pa.C.S. § 3316.1',
    short: 'a handheld-device conviction',
    factor: (e, day) =>
      `For an offense on or after June 6, 2026, the score goes up 1 point, from ${e.ogs} to ${
        +e.ogs + 1
      }, if the person is also convicted under 75 Pa.C.S. § 3316.1, on handheld devices.${
        alone(e)
          ? ` The maximum can also rise by ${death(e) ? 5 : 2} years.`
          : ' This line already counts another conviction.'
      } ${OMNIBUS}${
        day === '2026-06-05'
          ? ''
          : ' For the first 12 months, through June 5, 2026, a driver could only be given a written warning.'
      }`,
    section: '§ 3316.1',
    cite: e => `75 Pa.C.S. §§ 3316.1(g), ${death(e) ? '3732(b)(1.1), (3)' : '3732.1(b)(2), (4)'}; ${NEW_POINT}`,
    url: e => link('75', death(e) ? '3732' : '3732.1'),
    from: '2026-06-06',
    disputed: {
      day: '2026-06-05',
      if: 'a conviction for conduct on June 5, 2026 counts',
      needs:
        'whether June 5, 2026 was still one of the first 12 months, in which a driver could only be given a written warning',
    },
    to: null,
    event: 'offense',
    provisional: true,
    /* What the conviction adds to the maximum, where the line does not have it yet. */
    maximum: e => (alone(e) ? (death(e) ? 144 : 108) : null),
    unsettled: e =>
      alone(e)
        ? null
        : {
            if: 'a line that already counts another conviction takes this point too',
            needs: 'whether a line that already counts another conviction takes one more point',
          },
    notWith: [
      'a line that already counts a category A, B or C conviction, § 303a.3(b)(7)',
      '75 Pa.C.S. § 3316 for the same time and place, § 3316.1(h)',
    ],
  },
  ...[
    {
      id: 'arsonPeople',
      step: 'More than three people inside the property',
      label: 'People inside the property',
      question: 'Were more than three people inside the property at the time of the offense?',
      why: 'More than three means four or more. Exactly three is not enough.',
      that: 'more than three people were inside the property',
      not: 'no more than three people were inside the property',
      needs: 'how many people were inside the property at the time of the offense',
      short: 'more than three people inside',
      cite: rule('42 Pa.C.S. § 9720.6(3)', '(6)(v)(B)(I)'),
    },
    {
      id: 'arsonDamage',
      step: 'More than $1 million in property damage',
      label: 'Property damage',
      question: 'Did the fire cause more than $1 million in property damage?',
      why: 'Exactly $1,000,000 is not enough.',
      that: 'the fire caused more than $1 million in property damage',
      not: 'the fire did not cause more than $1 million in property damage',
      needs: 'the amount of the property damage',
      short: 'more than $1 million in damage',
      cite: rule('42 Pa.C.S. § 9720.6(4)', '(6)(v)(B)(II)'),
    },
    {
      id: 'arsonDevice',
      step: 'Explosive or incendiary device',
      label: 'Explosive or incendiary device',
      question: 'Did the person use, try to use or possess an explosive or incendiary device?',
      why: 'The term has the meaning in 18 Pa.C.S. § 5515(a): dynamite and other high explosives, a bomb, a grenade or a missile, and a fire bomb, such as a bottle of flammable liquid with a wick. A device that is already counted as the deadly weapon is not counted again.',
      that: 'the person used, tried to use or possessed an explosive or incendiary device',
      not: 'the person did not use, try to use or possess an explosive or incendiary device',
      needs: 'whether the person used, tried to use or possessed an explosive or incendiary device',
      short: 'an explosive or incendiary device',
      cite: rule('42 Pa.C.S. § 9720.6(5); 18 Pa.C.S. § 5515(a)', '(6)(v)(B)(III)'),
    },
  ].map(x => ({
    lines: '18 Pa.C.S. § 3301(a)(1), (a.1)(1): the first-degree felony lines. Not murder, and not a lower grade',
    on: e => arson(e) && marked(e) && /^F-1/.test(e.cls),
    group: 'arson',
    points: 2,
    factor: ARSON,
    section: '§ 9720.6',
    url: () => link('42', '9720.6'),
    from: null,
    to: null,
    event: 'offense',
    provisional: false,
    notWith: [
      'the other two arson findings as a second +2 that is settled',
      'an injury, which the listed line already counts, § 303a.3(b)(6)(v)(A)',
      ...(x.id === 'arsonDevice' ? ['a deadly weapon that is the same device'] : []),
    ],
    ...x,
  })),
  {
    id: 'suicide',
    lines: '18 Pa.C.S. § 3133: every line',
    on: e => extortion(e) && marked(e),
    points: 1,
    step: 'Suicide or a serious attempt within 90 days',
    label: 'Suicide or a serious attempt',
    question:
      'Within 90 days of the offense, did the victim die by suicide, or attempt it with serious bodily injury, as a proximate result of its trauma?',
    why: 'Day 90 still counts and day 91 does not. An attempt without serious bodily injury does not count. The trauma can come from the offense or from what followed it.',
    that: 'within 90 days of the offense, and as a proximate result of its trauma, the victim attempted suicide resulting in serious bodily injury or died by suicide',
    not: 'the victim did not die by suicide, or attempt it with serious bodily injury, within 90 days as a result of the trauma',
    needs: 'whether a suicide, or an attempt resulting in serious bodily injury, followed within 90 days',
    short: 'a suicide or a serious attempt within 90 days',
    factor:
      'The score goes up 1 point if the court finds that, within 90 days of the offense and as a proximate result of its trauma, the victim attempted suicide resulting in serious bodily injury or died by suicide.',
    section: '§ 3133(e)(2)',
    cite: rule('18 Pa.C.S. § 3133(e)(2)', '(6)(iv)(B)'),
    url: () => link('18', '3133'),
    from: null,
    to: null,
    event: 'offense',
    provisional: false,
    notWith: ['the victim’s age or disability, or a position of trust, which the listed line already counts'],
  },
  {
    id: 'images',
    lines: '18 Pa.C.S. § 6312(b), (c), (d): every line',
    on: e => images(e) && marked(e),
    points: 1,
    more: [1, 2, 3],
    step: 'More than 50 images',
    label: 'Number of images',
    question: 'Were there more than 50 images?',
    why: 'A picture counts as 1 image and a video as 50. 51 to 200 images add 1 point, 201 to 500 add 2, and more than 500 add 3. Exactly 50 adds nothing, so one video alone adds nothing. If the numbers are known, enter them: they decide how many points.',
    that: 'there were more than 50 images',
    not: 'there were no more than 50 images',
    needs: 'the number of images',
    short: 'more than 50 images',
    factor: IMAGES,
    section: '§ 9720.5',
    cite: rule('42 Pa.C.S. § 9720.5(a)', '(6)(x)(B)'),
    url: () => link('42', '9720.5'),
    from: null,
    to: null,
    event: 'offense',
    provisional: false,
    notWith: ['another step of the same scale'],
  },
  {
    id: 'nature',
    lines:
      '18 Pa.C.S. § 6312(b), (c), (d): every line. On a line that already counts indecent contact, only for something other than that contact',
    on: e => images(e) && marked(e),
    points: 1,
    step: 'Nature of the images',
    label: 'Nature of the images',
    question: e =>
      `${
        contact(e) ? 'Apart from the indecent contact this line already counts, does' : 'Does'
      } an image show bondage of a child, a dangerous weapon used in a sexual context, penetration or attempted penetration of a child, or an act that would be a crime under chapter 25, 27 or 31 of the Crimes Code?`,
    why: e =>
      `One of these is enough, and the point is added once. Chapters 25, 27 and 31 are homicide, assault and sexual offenses. 18 Pa.C.S. § 913 says what a dangerous weapon is.${
        contact(e)
          ? ' Whether the same contact can count both ways is an open question, so it is not counted twice here.'
          : ''
      }`,
    that: e =>
      `${
        contact(e) ? 'apart from the indecent contact this line already counts, ' : ''
      }the images are of the sexual or violent nature that the guidelines list`,
    not: e =>
      `the images are not of the sexual or violent nature that the guidelines list${
        contact(e) ? ', apart from the indecent contact this line already counts' : ''
      }`,
    needs: 'whether an image is of the sexual or violent nature that the guidelines list',
    short: 'the nature of the images',
    factor: IMAGES,
    section: '§ 9720.5',
    cite: rule('42 Pa.C.S. § 9720.5(a)', '(6)(x)(C)'),
    url: () => link('42', '9720.5'),
    from: null,
    to: null,
    event: 'offense',
    provisional: false,
    notWith: ['the indecent contact that the listed line already counts, § 303a.3(b)(6)(x)(A)'],
  },
  {
    id: 'childKnown',
    lines: '18 Pa.C.S. § 6312(b), (c), (d): every line',
    on: e => images(e) && marked(e),
    points: 1,
    step: 'Child known to the person',
    label: 'A child the person knows',
    question: 'Is a child in the images known to the person?',
    why: 'The rule says only that the child is known to the person. The point is added once.',
    that: 'a child in the images is known to the person',
    not: 'no child in the images is known to the person',
    needs: 'whether a child in the images is known to the person',
    short: 'a child known to the person',
    factor: IMAGES,
    section: '§ 9720.5',
    cite: rule('42 Pa.C.S. § 9720.5(a)', '(6)(x)(D)'),
    url: () => link('42', '9720.5'),
    from: null,
    to: null,
    event: 'offense',
    provisional: false,
    notWith: ['the same knowledge counted another way, § 303a.3(b)(3)'],
  },
  {
    id: 'prepubescent',
    lines: '18 Pa.C.S. § 6312(c), indecent contact depicted: the two lines for a child of 10 to 12',
    on: e => overlap(e) && marked(e),
    points: 1,
    step: 'Prepubescent child',
    label: 'A prepubescent child',
    question: 'Is the child in the images prepubescent?',
    why: 'The list prints “or determination of prepubescence” on two lines: this one, and the one for a child under 10, which is 1 point higher. The statute and § 303a.3(b)(6)(x)(A) put a prepubescent child with a child under 10. Which line fits a prepubescent child of 10, 11 or 12 is an open question.',
    that: 'the child is prepubescent',
    not: 'the child is not prepubescent',
    needs: 'whether the child is prepubescent',
    short: 'the line for a child under 10',
    factor:
      'The list prints “or determination of prepubescence” on this line and on the line for a child under 10, which is 1 point higher. A prepubescent child of 10, 11 or 12 fits both.',
    section: '§ 9720.5(b)',
    cite: '42 Pa.C.S. § 9720.5(a), (b); 204 Pa. Code §§ 303a.3(b)(6)(x)(A), 303a.9',
    url: () => link('42', '9720.5'),
    from: null,
    to: null,
    event: 'offense',
    provisional: false,
    unsettled: () => ({
      if: 'the line for a child under 10 is the one for a prepubescent child of 10, 11 or 12',
      needs: 'which of the two scores the list prints for a prepubescent child applies',
    }),
    notWith: ['the line for a child under 10, which already counts it'],
  },
  {
    id: 'servitude',
    lines:
      '18 Pa.C.S. §§ 3011(a)(3), (4), 3012(b): every line. Not § 3011(a)(1), (2), where sexual servitude is an element',
    on: e => servitudeLine(e) && !sexualByDefinition(e),
    points: 2,
    step: 'Sexual servitude',
    label: 'Sexual servitude',
    question: 'Does the case involve sexual servitude?',
    why: e =>
      /§ 3012/.test(e.cite)
        ? 'It decides two things here: 2 more points, and whether the offense is on the registration list, 42 Pa.C.S. § 9799.14(c)(1.4).'
        : 'This paragraph is about labor servitude. If the violation also involved sexual servitude, the score goes up 2 points.',
    that: 'the violation involved sexual servitude',
    not: 'the violation did not involve sexual servitude',
    needs: 'whether the violation involved sexual servitude',
    short: 'sexual servitude',
    factor: TRAFFIC,
    section: '§ 3024',
    cite: rule('18 Pa.C.S. § 3024', '(6)(iii)(A)'),
    url: () => link('18', '3024'),
    no: 'labor',
    from: null,
    to: null,
    event: 'offense',
    provisional: false,
    notWith: ['18 Pa.C.S. § 3011(a)(1), (2), where it is an element', 'the lines at 27, which already count it'],
  },
  {
    id: 'victimTeen',
    lines: '18 Pa.C.S. §§ 3011(a), 3012(b): every line except the ones at 27',
    on: servitudeLine,
    group: 'age',
    points: 2,
    step: 'Victim of 13 to 17',
    label: 'A victim of 13 to 17',
    question: 'Was the victim 13 to 17 years old?',
    why: 'A victim under 18 adds 2 points, and a victim under 13 adds 4 instead. The two are never added together for one victim.',
    that: 'the victim was 13 to 17 years old',
    not: 'the victim was not 13 to 17 years old',
    needs: 'the victim’s age',
    short: 'a victim of 13 to 17',
    factor: TRAFFIC,
    section: '§ 3024',
    cite: rule('18 Pa.C.S. § 3024', '(6)(iii)(B)'),
    url: () => link('18', '3024'),
    from: null,
    to: null,
    event: 'offense',
    provisional: false,
    notWith: ['a victim under 13', 'the lines at 27, which already count a minor'],
  },
  {
    id: 'victimChild',
    lines: '18 Pa.C.S. §§ 3011(a), 3012(b): every line except the ones at 27',
    on: servitudeLine,
    group: 'age',
    points: 4,
    step: 'Victim under 13',
    label: 'A victim under 13',
    question: 'Was the victim under 13?',
    why: 'It adds 4 points, in place of the 2 for a victim under 18.',
    that: 'the victim was under 13',
    not: 'the victim was not under 13',
    needs: 'the victim’s age',
    short: 'a victim under 13',
    factor: TRAFFIC,
    section: '§ 3024',
    cite: rule('18 Pa.C.S. § 3024', '(6)(iii)(C)'),
    url: () => link('18', '3024'),
    from: null,
    to: null,
    event: 'offense',
    provisional: false,
    notWith: ['a victim of 13 to 17', 'the lines at 27, which already count a minor'],
  },
  {
    id: 'gravest',
    lines: '18 Pa.C.S. §§ 3011(a), 3012(b): every line except the ones at 27',
    on: servitudeLine,
    fixed: 27,
    step: 'Kidnapping, rape or involuntary deviate sexual intercourse in the course of it',
    label: 'Kidnapping, rape or involuntary deviate sexual intercourse',
    question: e =>
      `${
        kidnap(e) ? 'Apart from the kidnapping this line already counts, did' : 'Did'
      } the person also commit kidnapping, rape or involuntary deviate sexual intercourse in the course of the violation?`,
    why: 'The score is then set at 27, and the maximum can be life. The three crimes are 18 Pa.C.S. §§ 2901, 3121 and 3123.',
    that: e =>
      `${
        kidnap(e) ? 'apart from the kidnapping this line already counts, ' : ''
      }the person also committed kidnapping, rape or involuntary deviate sexual intercourse in the course of the violation`,
    not: e =>
      `the person did not also commit kidnapping, rape or involuntary deviate sexual intercourse in the course of the violation${
        kidnap(e) ? ', apart from the kidnapping this line already counts' : ''
      }`,
    needs:
      'whether the person also committed kidnapping, rape or involuntary deviate sexual intercourse in the course of the violation',
    short: 'kidnapping, rape or involuntary deviate sexual intercourse in the course of it',
    factor: TRAFFIC,
    section: '§ 9720.2',
    cite: rule('18 Pa.C.S. § 3024; 42 Pa.C.S. § 9720.2', '(6)(iii)(D)'),
    url: () => link('42', '9720.2'),
    from: null,
    to: null,
    event: 'offense',
    provisional: false,
    notWith: [
      'the kidnapping that is the means of 18 Pa.C.S. § 3012(b)(3)',
      'the lines at 27',
      'any other points as settled: whether they go on top of 27 is an open question',
    ],
  },
  /* ---- the general enhancements, § 303a.3(b)(5). The calculator adds them; model.js has the words of each question. ---- */
  {
    id: 'dw',
    general: true,
    lines: 'Every line with a numbered score, except where § 303a.3(b)(5)(i)(C) leaves the offense out',
    points: [2, 3],
    step: 'Deadly weapon possessed, deadly weapon used',
    label: 'Deadly weapon',
    question: 'Did the person possess or use a deadly weapon during the offense?',
    why: 'Possessed adds 2 points. Used adds 3. The two are never added together.',
    short: 'a deadly weapon',
    that: v => `the person ${v === 'used' ? 'used' : 'possessed'} a deadly weapon`,
    adds: '2 points if it was possessed or 3 if it was used',
    cite: '204 Pa. Code §§ 303a.3(b)(5)(i), 303a.12',
    from: null,
    to: null,
    event: 'offense',
    provisional: false,
    notWith: [
      'an offense for which possessing a deadly weapon is an element',
      'the instrument of crime that sets the grade of 18 Pa.C.S. § 2718(d)(3)(ii)',
      'the device that an arson finding already counts',
    ],
  },
  {
    id: 'dv',
    general: true,
    lines:
      '18 Pa.C.S. Chapters 25, 27, 29, 30, 31 and 49, and an attempt, solicitation or conspiracy to commit one of those offenses',
    points: 2,
    step: 'Family or household member',
    label: 'Family or household member',
    question: 'Was the victim a family or household member, 23 Pa.C.S. § 6102?',
    why: 'Adds 2 points.',
    short: 'a family or household member',
    that: () => 'the victim was a family or household member',
    adds: '2 points',
    cite: '204 Pa. Code §§ 303a.3(b)(5)(iv), 303a.12',
    from: null,
    to: null,
    event: 'offense',
    provisional: false,
    notWith: [
      '18 Pa.C.S. §§ 2902(c), 2903(c), 3131(a)(1), 3132(a)(2), where the relationship is an element',
      'the relationship that sets the grade of 18 Pa.C.S. § 2718(d)(2)(i)',
    ],
  },
  {
    id: 'school',
    general: true,
    lines: '35 P.S. § 780-113(a)(14), (a)(30). Not an attempt, solicitation or conspiracy',
    points: 1,
    step: 'School zone',
    label: 'School zone',
    question: 'Was it within 250 feet of the property of an elementary or secondary school?',
    why: 'Adds 1 point.',
    short: 'a school zone',
    that: () => 'it was within 250 feet of the property of an elementary or secondary school',
    adds: '1 point',
    cite: '204 Pa. Code §§ 303a.3(b)(5)(ii), 303a.12',
    from: null,
    to: null,
    event: 'offense',
    provisional: false,
    notWith: ['an attempt, solicitation or conspiracy, Commonwealth v. Adams, 760 A.2d 33 (Pa. Super. 2000)'],
  },
  {
    id: 'gang',
    general: true,
    lines: 'Crimes of violence, 42 Pa.C.S. § 9714(g), and 35 P.S. § 780-113(a)(30)',
    points: 2,
    step: 'Criminal gang',
    label: 'Criminal gang',
    question: 'Was the offense knowingly committed for a criminal gang?',
    why: 'Adds 2 points.',
    short: 'a criminal gang',
    that: () => 'the offense was knowingly committed for a criminal gang',
    adds: '2 points',
    cite: '42 Pa.C.S. § 9720.4; 204 Pa. Code §§ 303a.3(b)(5)(iii), 303a.12',
    from: null,
    to: null,
    event: 'offense',
    provisional: false,
    notWith: ['third-degree murder, which has lines of its own for a gang'],
  },
];
const SPECIFIC = FINDINGS.filter(x => !x.general),
  GENERAL = FINDINGS.filter(x => x.general),
  word = (x, ...of) => (typeof x === 'function' ? x(...of) : x);
/* The names of the steps, for STEP in model.js. Two arson findings are one step. */
export const STEPS = {
  ...Object.fromEntries(SPECIFIC.map(x => ['finding-' + x.id, x.step])),
  'finding-arson': 'Two or more findings about the fire',
};
/* The answers, among the facts of a count (blankLaw in index.mjs). pictures, videos: '' | a whole number as it was typed. dwBasis: how a weapon is known. diverted: whether a threat emptied the place (grading.mjs). */
export const blankFindings = () => ({
  ...Object.fromEntries(SPECIFIC.filter(x => x.id !== 'servitude').map(x => [x.id, ''])),
  pictures: '',
  videos: '',
  dwBasis: '',
  diverted: '',
});

/* Sexual servitude also decides registration (tiers.mjs), which reads 'sexual' | 'labor' | ''. */
export const servitudeOf = v => (v === 'labor' ? v : v === 'sexual' || v === 'counted' || BASIS[v] ? 'sexual' : '');

/* ---- the general enhancements ---- */
export const YES = v => v === true || v === 'yes' || !!BASIS[v];
/* The answers to a general question as the page shows them, and the one that was given. The first is no answer at all, and the figure is then the one without it. sets: the fact can already set the grade of this line. */
export function generalAnswers(id, said, sets) {
  const v = said[id],
    basis = said.dwBasis || '';
  if (id === 'dw')
    return {
      value: /^(no|possessed|used)$/.test(v) ? v : 'none',
      options: [
        ['none', 'Not answered'],
        ['no', 'No'],
        ['possessed', 'Possessed'],
        ['used', 'Used'],
      ],
      basis: {
        value: basis,
        options: [
          ['', 'Not entered'],
          ['admitted', 'Admitted'],
          ['agreed', 'Agreed by the parties'],
          ['found', 'Found by the court'],
          ['alleged', 'Only alleged'],
          ...(sets || basis === 'counted' ? [['counted', 'It already counts in this grade or line']] : []),
        ],
      },
    };
  const value = v === true ? 'yes' : v || '';
  return {
    value,
    options: [
      ['', 'Not answered'],
      ...ANSWERS.filter(([k]) => k && k !== 'counted'),
      ...(sets || value === 'counted' ? [['counted', 'Yes, and it already sets this grade']] : []),
      ...(value === 'yes' ? [['yes', 'Yes, basis not entered']] : []),
    ],
  };
}
/* What was answered about a weapon, in the words of the page: “Used, found by the court”. Nothing for a no, or for no answer. */
export function weaponSaid(said) {
  const { value, options, basis } = generalAnswers('dw', said || {}),
    words = (l, k) => l.find(o => o[0] === k)[1];
  return !/^(possessed|used)$/.test(value)
    ? ''
    : words(options, value) +
        (basis.value ? ', ' + words(basis.options, basis.value).replace(/^./, c => c.toLowerCase()) : '');
}
/* A deadly weapon and a theft. No points are added to “theft when property stolen is a firearm”, 204 Pa. Code § 303a.3(b)(5)(i)(C)(VIII). The calculator reads that off the words of a line (logic.js), and a line can take in a firearm and other property at once. So what was taken decides, here, for every page alike.
 * out    a firearm was taken: no points, whatever was answered about a weapon
 * waits  a felony line of retail theft, and nobody has said what was taken: no points until then. A misdemeanor line cannot be for a firearm, which makes it a felony at any price, 18 Pa.C.S. § 3929(b)(1)(v)
 * warn   a theft that does not name what was taken, where the app has no question for it
 * known  it was something else, so there is nothing to warn of */
const STOLEN = {
    out: 'theft when the property stolen is a firearm',
    cite: '204 Pa. Code § 303a.3(b)(5)(i)(C)(VIII)',
    warn: 'Does not apply if the property stolen was a firearm.',
    waits: 'what was taken',
  },
  SHOP = /^18 Pa\.C\.S\. § 3929\(a\)/,
  THEFT = /^18 Pa\.C\.S\. § 39(?:2[1-57]|29\.3|32|34|36)(?![\d.])/,
  NAMED = /\((?:anhydrous ammonia|motorized vehicle)\)\s*$/i;
export const itemAsked = e => !!e && SHOP.test(e.cite) && /^F-[23]$/.test(e.cls);
const leftOut = item => !!(item.out || item.waits);
export function weaponOn(e, facts) {
  const shop = SHOP.test(e.cite),
    kind = (shop && facts.retailKind) || '';
  if (kind === 'firearm') return { out: STOLEN.out, cite: STOLEN.cite };
  if (kind) return { known: true };
  if (itemAsked(e)) return { waits: STOLEN.waits };
  return shop || (THEFT.test(e.cite) && !NAMED.test(e.desc)) ? { warn: STOLEN.warn } : {};
}
/* What was entered for a line, in the form the calculator reads: nothing is added for what nobody answered, for a no, for an allegation and for what was counted another way, or for a weapon where a firearm was or may have been what was taken. */
export const heard = (given, facts, e) => ({
  ...given,
  dw:
    /^(possessed|used)$/.test(given.dw) && !/^(alleged|counted)$/.test(facts.dwBasis) && !leftOut(weaponOn(e, facts))
      ? given.dw
      : 'none',
  school: YES(given.school),
  gang: YES(given.gang),
  dv: YES(given.dv),
});
/* The general enhancements this line can take, each with what was answered. family: the relationship is an element of the crime.
 * apart: on a line whose family points need a separate finding of the court (grading.mjs, familyApart), is: true | false | null, whether there is one, and needs, what is missing. */
export function generalOn(e, given, facts, adjustments, family, apart) {
  const a = S.SGLogic.adjustability(e),
    item = weaponOn(e, facts),
    /* The ground that already sets the grade of a strangulation: 18 Pa.C.S. § 2718(d)(2)(i), (3)(ii). */
    strangle = /^18 Pa\.C\.S\. § 2718/.test(e.cite) ? e.cls : '',
    can = {
      dw: a.dw && !a.dw.excluded && !a.dw.disabled && !item.out,
      dv: a.dv && !family,
      school: a.school && !adjustments.inchoate,
      gang: a.gang && !a.gang.disabled,
    };
  return GENERAL.filter(x => can[x.id]).map(x => {
    const v = given[x.id],
      yes = x.id === 'dw' ? /^(possessed|used)$/.test(v) : YES(v),
      basis = x.id === 'dw' ? facts.dwBasis : v,
      sets = (x.id === 'dw' && strangle === 'F-1') || (x.id === 'dv' && strangle === 'F-2'),
      /* Terrorism and ecoterrorism are crimes of violence only as § 9714(g) says, so a gang counts there once that is confirmed. A weapon counts in a theft once it is known that no firearm was taken. */
      gang = x.id === 'gang' && yes && !adjustments.gang,
      theft = x.id === 'dw' && !!item.waits,
      own = x.id === 'dv' && apart,
      spent = own && yes && own.is === false,
      unproved = own && yes && own.is === null,
      waits = gang || unproved || (theft && yes && basis !== 'counted'),
      state =
        v === 'counted' || spent || (yes && basis === 'counted')
          ? 'counted'
          : v === 'no'
          ? 'no'
          : yes && basis !== 'alleged' && !waits
          ? 'yes'
          : 'open';
    return {
      id: x.id,
      label: x.label,
      question: x.question,
      cite: x.cite,
      adds: theft && yes ? points(v === 'used' ? 3 : 2) : x.adds,
      points: x.id === 'dw' && (state === 'yes' || waits) ? (v === 'used' ? 3 : 2) : [].concat(x.points),
      state,
      alleged: basis === 'alleged',
      waits: gang
        ? a.gang.confirmation.replace(/^The/, 'whether the').replace(/\.$/, '')
        : unproved
        ? own.needs
        : waits
        ? 'whether a firearm was taken'
        : '',
      /* theft: a yes here adds points only if no firearm was taken, and that is not entered. */
      theft,
      /* apart: a yes here adds points only on a separate finding of the court. */
      ...(own && { apart: true }),
      /* limit: what the calculator says of a line that is about a weapon, such as § 5122: the weapon of the offense itself adds nothing. What was taken in a theft has a question and words of its own (weaponOn). */
      limit: (x.id === 'dw' && /^(?:open|yes)$/.test(state) && !itemAsked(e) && a.dw.caveat) || '',
      basis: BASIS[basis] || '',
      that: x.that(v),
      sets,
      reason:
        state === 'counted'
          ? spent
            ? 'You answered that the court’s family finding is not separate from what set the grade, so its points are not added again.'
            : sets
            ? `You answered that ${
                x.id === 'dw' ? 'a weapon' : 'the family or household relationship'
              } sets this grade, so its points are not added again.`
            : 'You answered that the deadly weapon is already counted in this line, so its points are not added again.'
          : '',
    };
  });
}

/* ---- one count ---- */
const REACH = {
    if: 'a finding made for the crime itself also reaches an attempt, solicitation or conspiracy',
    needs: 'whether a finding that the rule ties to the crime itself reaches an attempt, solicitation or conspiracy',
  },
  BANDS = [null, '51 to 200 images', '201 to 500 images', 'more than 500 images'],
  band = n => (n <= 50 ? 0 : n <= 200 ? 1 : n <= 500 ? 2 : 3),
  whole = t => (/^\d+$/.test(String(t ?? '').trim()) ? +t : null),
  cap = n => Math.min(30, n);
/* What was answered about one finding of a line. */
function read(x, e, f) {
  const said = f[x.id] || '',
    day = f.offenseDate || '',
    odd = x.disputed && day === x.disputed.day,
    early = !!x.from && !!day && day < x.from && !odd,
    undated = !!x.from && !day,
    law = [odd && x.disputed, x.unsettled && x.unsettled(e)].filter(Boolean),
    o = {
      id: x.id,
      group: x.group || '',
      points: x.points || 0,
      fixed: x.fixed || null,
      said,
      basis: BASIS[said] || '',
      provisional: x.provisional,
      from: x.from,
      law,
      reason: '',
      lead: x.lead === undefined ? 'the court finds that ' : x.lead,
    };
  for (const k of [
    'step',
    'label',
    'question',
    'why',
    'that',
    'not',
    'needs',
    'short',
    'factor',
    'section',
    'cite',
    'url',
  ])
    o[k] = word(x[k], e, day);
  o.maximum = x.maximum ? x.maximum(e) : null;
  o.no = x.no || 'no';
  o.answered = !!o.basis;
  o.undated = undated;
  if (said === o.no) {
    o.state = 'no';
    o.reason = `You answered that ${o.not}.`;
  } else if (said === 'counted') {
    o.state = 'counted';
    o.reason = `You answered that this is already counted another way, so it is not added again: ${o.that}.`;
  } else if (early) {
    o.state = 'early';
    o.reason = `The offense was on ${longDate(day)}. The point for ${
      o.short
    } applies to offenses on or after ${longDate(x.from)}.`;
  } else o.state = o.answered && !undated && !law.length ? 'yes' : 'open';
  if (x.id === 'images') count(o, f);
  return o;
}
/* The number of images. The figures decide how many points; the answer says how they are known. A blank is never read as zero: what was entered is then the least there can be. */
function count(o, f) {
  const p = whole(f.pictures),
    v = whole(f.videos),
    known = p !== null && v !== null,
    least = (p || 0) + 50 * (v || 0),
    some = (n, w) => (n === 0 ? `no ${w}s` : `${n.toLocaleString('en-US')} ${w}${n === 1 ? '' : 's'}`);
  o.pictures = f.pictures || '';
  o.videos = f.videos || '';
  o.bands = [];
  o.sure = 0;
  if (o.state === 'no' || o.state === 'counted') return;
  if (known && !band(least)) {
    o.state = 'no';
    o.reason = `You entered ${some(p, 'picture')} and ${some(v, 'video')}. That is ${
      least === 1 ? '1 image' : least + ' images'
    }, and the points start at 51.`;
    return;
  }
  const from = Math.max(1, band(least));
  o.sure = o.answered ? from : 0;
  o.bands = known ? (o.answered ? [] : [from]) : [1, 2, 3].filter(n => (o.answered ? n > from : n >= from));
  o.state = o.sure ? (o.bands.length ? 'part' : 'yes') : 'open';
}
/* One result that a finding would bring: the score, the finding as a phrase, and what else has to be true. */
const piece = (to, items, o = {}) => ({
  to,
  ids: items.map(i => i.id),
  lead: items[0].lead,
  that: items.map(i => i.that),
  short: items.map(i => i.short),
  needs: items.map(i => (i.said === 'alleged' ? `proof that ${i.that}, which is only alleged so far` : i.needs)),
  law: [],
  dates: [],
  asks: items.map(i => i.id),
  section: items[0].section,
  cite: items[0].cite,
  url: items[0].url,
  ...o,
});
/* The same for one finding by itself. What was already answered is not a condition any more: only the date, or the point of law, is left. since: the first day of an offense that this finding counts for, while the day is not entered. It stands in the name of the result (altName, scenarios.mjs), unless the name is that day already. */
function single(to, i) {
  const o = piece(to, [i], { law: i.law });
  if (i.answered) Object.assign(o, { that: [], needs: [] });
  if (i.undated)
    Object.assign(o, {
      since: i.answered ? '' : i.from,
      dates: [`the offense was on or after ${longDate(i.from)}`],
      needs: [...o.needs, 'the day of the offense'],
      asks: [...o.asks, 'offenseDate'],
      ...(i.answered ? { short: [`an offense on or after ${longDate(i.from)}`] } : {}),
    });
  return o;
}
/* The score of one line with what was found, and the other scores that are still possible.
 * e: the listed line. now: its score with the general adjustments, a number. listed: the score the line starts from. f: the facts. adj: the general adjustments that count. */
export function findingsOn(e, now, listed, f, adj) {
  const none = { ogs: now, steps: [], items: [], alts: [], base: now };
  if (now === null || S.SGLogic.parseOgs(e.ogs).kind !== 'num') return none;
  const items = SPECIFIC.filter(x => x.on(e)).map(x => read(x, e, f));
  if (!items.length) return none;
  const r = settle(e, now, listed, items, adj);
  if (!adj.inchoate) return { ...r, items, base: now };
  /* The rule names the crime itself: “the person violated 18 Pa.C.S. § 3502.” So nothing found for it is printed as decided on an attempt. */
  const got = items.filter(i => i.state === 'yes' || i.state === 'part');
  return {
    ogs: now,
    steps: [],
    items: items.map(i => (/^(yes|part|open)$/.test(i.state) ? { ...i, state: 'open', law: [...i.law, REACH] } : i)),
    base: now,
    alts: [
      ...(r.ogs !== now ? [piece(r.ogs, got, { id: 'reach', together: true, that: [], needs: [], law: [REACH] })] : []),
      ...r.alts.map(a => ({ ...a, law: [...a.law, REACH] })),
    ],
  };
}
function settle(e, now, listed, items, adj) {
  let s = now;
  const steps = [],
    alts = [],
    simple = [],
    by = id => items.find(i => i.id === id),
    yes = i => !!i && i.state === 'yes',
    open = i => !!i && i.state === 'open',
    plus = (id, n) => {
      const to = cap(s + n);
      steps.push({ id: 'finding-' + id, from: s, to, add: n, capped: s + n > 30 });
      s = to;
    };
  /* ---- what is settled ---- */
  for (const i of items) if (yes(i) && !i.group && !i.fixed && i.id !== 'images') plus(i.id, i.points);
  const pics = by('images');
  if (pics && pics.sure) plus('images', pics.sure);
  /* A fire: the rule says “one or more of the following factors,” and the points are added once. A device that is the deadly weapon has its points already. */
  const fire = items.filter(i => i.group === 'arson'),
    lit = fire.filter(yes),
    could = fire.filter(open),
    twice = adj.dw && adj.dw !== 'none' ? lit.find(i => i.id === 'arsonDevice') : null,
    sure = lit.filter(i => i !== twice);
  if (sure.length) plus(sure.length > 1 ? 'arson' : sure[0].id, 2);
  /* One victim: under 13, or 13 to 17. */
  const teen = by('victimTeen'),
    child = by('victimChild');
  if (yes(child)) plus('victimChild', 4);
  else if (yes(teen)) plus('victimTeen', 2);
  if (yes(child) && open(teen)) teen.state = 'moot';
  /* Kidnapping, rape or involuntary deviate sexual intercourse in the course of it sets the score at 27. Where the points alone already give more, they stand, and what the 27 does to them is left open. */
  const g = by('gravest'),
    points27 = s,
    set = yes(g);
  if (set && points27 > 27) g.past = true;
  else if (set) {
    steps.length = 0;
    s = 27;
    steps.push({ id: 'finding-gravest', from: listed, to: s, add: s - listed, fixed: true, clears: true });
  }
  const over = set ? cap(27 + points27 - listed) : null, // if the other points went on top of 27
    to = n => (set ? Math.max(27, cap(points27 + n)) : cap(s + n));
  /* Once the score is set, a finding moves it only where the points then pass 27. What was found is named with the open question on top of 27, and the rest is only asked. */
  if (set) for (const i of items) if (open(i) && to(i === child && yes(teen) ? 2 : i.points) === s) i.state = 'set';

  /* ---- what is still open, one finding at a time ---- */
  const put = (n, i, id) => {
    const o = single(to(n), i);
    if (id) o.id = id;
    if (i.maximum) o.maximum = i.maximum;
    (i.law.length || i.undated || i.maximum ? alts : simple).push(o);
  };
  for (const i of items) if (open(i) && !i.group && !i.fixed && i.id !== 'images') put(i.points, i);
  if (pics)
    /* More than 50 may be settled while the number is not, so each higher step keeps its own condition. */
    for (const n of pics.bands)
      put(
        n - pics.sure,
        { ...pics, answered: false, that: `there were ${BANDS[n]}`, short: BANDS[n] },
        ['', '', 'over-200', 'over-500'][n],
      );
  if (!sure.length) for (const i of could) put(2, i);
  if (!yes(child)) {
    if (open(teen)) put(2, teen);
    if (open(child)) put(yes(teen) ? 2 : 4, child);
  }
  /* The second and the third arson finding, if each adds its own two points. */
  const n = sure.length + (twice ? 1 : 0);
  if (twice && !sure.length)
    alts.push(
      piece(to(2), [twice], {
        id: 'device-apart',
        that: [],
        needs: [],
        short: ['a device apart from the deadly weapon'],
        law: [APART],
      }),
    );
  if (sure.length && n > 1)
    alts.push(
      piece(to(2 * (n - 1)), lit, {
        id: 'each',
        that: [],
        needs: [],
        short: [n === 2 ? 'two findings about the fire, each counted' : 'three findings about the fire, each counted'],
        law: [EACH],
      }),
    );
  if (sure.length && could.length)
    alts.push(
      piece(to(2 * n), could, {
        id: 'each-more',
        short: ['one more finding about the fire, each counted'],
        law: [EACH],
      }),
    );
  if (over !== null && over !== s)
    alts.push(
      piece(over, [g], {
        id: 'on-top',
        that: [],
        needs: [],
        short: ['the other points on top of 27'],
        law: [ON_TOP],
        life: true,
        counting: true,
      }),
    );
  if (g && g.past)
    alts.push(
      piece(27, [g], {
        id: 'in-place',
        that: [],
        needs: [],
        short: ['27 in place of the points'],
        law: [IN_PLACE],
        life: true,
        counting: true,
      }),
    );
  if (open(g)) {
    const o = single(Math.max(27, s), g);
    o.life = true;
    alts.push(o);
  }
  /* The device was found, but its points wait for that answer. */
  if (twice) Object.assign(twice, { state: 'open', law: [...twice.law, APART] });
  /* The findings that lead to the same score are one line. */
  const groups = new Map();
  for (const o of simple) groups.set(o.to, [...(groups.get(o.to) || []), o]);
  const joined = [...groups.entries()].map(([, l]) => ({
    ...l[0],
    ids: l.flatMap(o => o.ids),
    that: l.flatMap(o => o.that),
    short: l.flatMap(o => o.short),
    needs: [...new Set(l.flatMap(o => o.needs))],
    asks: l.flatMap(o => o.asks),
    cite: l.length > 1 ? cites(l.map(o => o.cite)) : l[0].cite,
  }));
  return {
    ogs: s,
    steps,
    alts: [...joined, ...alts].filter(a => a.to !== s || a.life || a.maximum).sort((a, b) => a.to - b.to),
  };
}
const APART = {
    fact: true,
    if: 'the deadly weapon was something other than the explosive or incendiary device',
    needs: 'whether the deadly weapon counted here is the explosive or incendiary device itself',
  },
  EACH = {
    if: 'each of the findings adds its own 2 points',
    needs: 'whether two findings about one fire add up',
  },
  IN_PLACE = {
    if: 'the score of 27 takes the place of the other points',
    needs: 'whether the score of 27 takes the place of the other points',
  },
  ON_TOP = {
    if: 'other points go on top of the score of 27',
    needs: 'whether other points go on top of the score of 27',
  };
/* The citations of several findings as one: each statute once with its subsections, and the paragraphs of § 303a.3(b)(6) without what they share. */
function cites(all) {
  const l = [...new Set(all)];
  if (l.length < 2) return l[0];
  const own = new Map(),
    paras = [...new Set(l.flatMap(c => c.match(/\(6\)(?:\([^)]+\))+/g) || []))].sort().map(p => p.match(/\([^)]+\)/g));
  l.flatMap(c => c.split('; '))
    .filter(p => !/^204 /.test(p))
    .forEach(p => {
      const [, at, subs] = /^(.*? §§? [\d.]+)(.*)$/.exec(p);
      own.set(at, [...new Set([...(own.get(at) || []), ...subs.split(', ').filter(Boolean)])]);
    });
  let k = 0;
  while (paras.length > 1 && paras.every(p => p[k] === paras[0][k] && p.length > k + 1)) k++;
  return [
    ...[...own].map(([at, subs]) => at + subs.join(', ')),
    '204 Pa. Code §§ 303a.3(b)(2)(ii), (3), ' +
      paras.map((p, i) => p.slice(i ? k : 0).join('')).join(', ') +
      ', 303a.12',
  ].join('; ');
}

/* ---- the results beside the printed one (makers.mjs) ---- */
const LIFE = {
    needs:
      'the elements of the other crime charged and proved to a jury beyond a reasonable doubt, or admitted, before the maximum can go past 20 years',
    still:
      'The life maximum still needs the elements of the other crime charged and proved to a jury beyond a reasonable doubt, or admitted.',
    cite: '42 Pa.C.S. § 9720.2; Apprendi v. New Jersey, 530 U.S. 466, 490 (2000)',
  },
  NOTICE = {
    needs: 'notice of the longer maximum in the indictment or information',
    still: 'The longer maximum still needs notice in the indictment or information.',
  };
/* “the offense was on or after December 21, 2026, and the court finds that the threat was …” */
const condition = a =>
  [
    ...a.dates,
    a.that.length && a.lead + (a.that.length < 2 ? a.that[0] : or(a.that.map((t, i) => (i ? 'that ' + t : t)))),
    ...a.law.map(l => l.if),
  ]
    .filter(Boolean)
    .join(', and ');
/* The 40 years of 18 Pa.C.S. § 3011(b) need a minor. With both questions about the victim’s age answered no, the 20 years stand alone. An attempt follows the completed crime. */
const MINORS = '18 Pa.C.S. § 3011(b)';
export function adultVictim(row, info, cell, fit) {
  const o = info.limit && info.limit.other;
  if (!o || !/^a minor was subjected to sexual servitude/.test(o.fact)) return info;
  if (row.facts.victimTeen !== 'no' || row.facts.victimChild !== 'no') return info;
  const limit = { ...info.limit, other: null };
  return {
    ...info,
    limit,
    range: fit(cell, limit, info.minimum),
    short: { ...info.short, maximum: 'Up to ' + limit.plain },
    ...(info.attempt
      ? { attempt: info.attempt.filter(n => !/^The crime itself carries up to 40 years/.test(n.text)) }
      : {}),
    adult: true,
  };
}
export function make(a, row, info, { add, rule: out }) {
  const f = row.findings;
  if (info.adult)
    out({
      family: 'score',
      title: 'The 40-year maximum for trafficking in minors',
      why: 'It needs a minor. You answered that the victim was neither 13 to 17 nor under 13.',
      cite: MINORS,
    });
  for (const g of row.general || [])
    if (g.state === 'counted') out({ family: 'score', why: g.reason, cite: '204 Pa. Code § 303a.3(b)(3)' });
  /* An answer about a weapon that a rule leaves out. The points go, and the answer stays with the reason [B07]. */
  const item = weaponOn(row.entry, row.facts),
    kept = weaponSaid(row.said),
    no = row.weaponRule;
  if (kept && (item.out || no))
    out({
      family: 'score',
      title: 'Points for a deadly weapon',
      why: `${
        item.out
          ? 'What was taken is a firearm, and no points are ever added for a weapon in that theft.'
          : `The rule on weapon points leaves this offense out: ${no}.`
      } Your answer about the weapon, “${kept}”, is kept and adds nothing.`,
      check: SAYS.B07,
      cite: item.cite || '204 Pa. Code § 303a.3(b)(5)(i)',
    });
  if (!f) return;
  for (const i of f.items)
    if (i.reason)
      out({
        family: 'score',
        why: i.reason,
        cite: i.state === 'counted' ? '204 Pa. Code § 303a.3(b)(3)' : i.cite,
      });
  f.alts.forEach((x, n) =>
    add({
      id: 'finding-' + [...x.ids, x.id].filter(Boolean).join('-'),
      family: 'score',
      rank: n + 1,
      section: x.section,
      status: 'open',
      if: condition(x),
      short: (x.together ? and : or)(x.short),
      ...(x.since && { since: x.since }),
      ...(x.to !== +row.ogs ? { ogs: String(x.to) } : {}),
      ...(x.maximum ? { maximum: x.maximum } : {}),
      ...(x.life ? { most: { life: true } } : {}),
      ...(x.ids[0] === 'prepubescent' && row.lineAbove ? { entry: row.lineAbove } : {}),
      /* How the points are counted beside 27 changes the range. The maximum of life has a result of its own. */
      moves: [...(x.maximum || (x.life && !x.counting) ? ['maximum'] : []), 'range', 'probation'],
      needs: [
        ...new Set(
          [...x.needs, ...x.law.map(l => l.needs), x.maximum && NOTICE.needs, x.life && LIFE.needs].filter(Boolean),
        ),
      ],
      asks: x.asks,
      proof: DECIDES,
      cite: x.life ? x.cite + '; Apprendi v. New Jersey, 530 U.S. 466, 490 (2000)' : x.cite,
      url: x.url,
    }),
  );
  /* What was found also raises the maximum. The score is settled, and the longer maximum waits for the notice and the proof its statute asks for. */
  const phone = f.items.find(i => i.id === 'phone' && i.state === 'yes' && i.maximum),
    grave = f.items.find(i => i.id === 'gravest' && i.state === 'yes');
  if (phone)
    add({
      id: 'finding-phone-maximum',
      family: 'score',
      section: phone.section,
      status: 'fits',
      if: `${phone.that}, and the indictment or information gave notice of the longer maximum`,
      short: phone.short,
      maximum: phone.maximum,
      moves: ['maximum', 'range', 'probation'],
      needs: [NOTICE.needs],
      asks: ['phone', 'offenseDate'],
      still: NOTICE.still,
      proof: NOTICE.still,
      cite: /3732\.1/.test(row.entry.cite) ? '75 Pa.C.S. § 3732.1(b)(2), (3)' : '75 Pa.C.S. § 3732(b)(1.1), (2)',
      url: phone.url,
    });
  if (grave)
    add({
      id: 'finding-gravest-maximum',
      family: 'score',
      section: '§ 9720.2',
      status: 'fits',
      if: grave.that,
      short: grave.short,
      most: { life: true },
      moves: ['maximum', 'range', 'probation'],
      needs: [LIFE.needs],
      asks: ['gravest'],
      still: LIFE.still,
      proof: LIFE.still,
      cite: LIFE.cite,
      url: grave.url,
    });
}

/* ---- the notes on the charge ---- */
/* What the page of a charge says about its findings: one note while something is open, and one for what was found.
 * same: what the reader has to know where the points leave the range as it is, as with a maximum of one year (model.js). */
export function findingNotes(row, same = '') {
  const f = row.findings,
    e = row.entry,
    out = [];
  if (!e || row.none) return out;
  const usual = (row.general || []).filter(g => g.state === 'yes'),
    /* § 303a.3(b)(3): “The OGS may not exceed OGS 30 based on an enhancement adjustment.” */
    stop = of =>
      (row.scoreSteps || []).some(s => s.capped && of.test(s.id)) &&
      'No score goes above 30, so these points are not all counted.',
    grave = f && f.items.find(i => i.fixed && i.state === 'yes' && !i.past),
    past = f && f.items.find(i => i.past);
  /* The deadly weapon, the household, the school zone and the gang: what counts here, and how it is known. */
  const facts = grave
    ? null
    : usual.length && {
        text: [
          `This score counts ${andThen(
            usual.map(g => `${points([].concat(g.points)[0])} because ${g.that}${g.basis ? ', ' + g.basis : ''}`),
          )}.`,
          usual.some(g => !g.basis) &&
            `It was not entered how it is known that ${and(
              usual.filter(g => !g.basis).map((g, n) => (n ? 'that ' : '') + g.that),
            )}.`,
          stop(/^(?!finding)/),
          'The court decides that at sentencing, by a preponderance of the evidence.',
        ]
          .filter(Boolean)
          .join(' '),
        cite: `204 Pa. Code § 303a.3(b)(1), ${stop(/^(?!finding)/) ? '(3), ' : ''}(5)`,
        url: CODE('303a.3'),
      };
  if (!f) return facts ? [facts] : out;
  const still = f.items.filter(i => i.state === 'open' || i.state === 'part'),
    got = f.items.filter(i => i.state === 'yes' || i.state === 'part'),
    ways = [...new Set(f.alts.map(a => a.to).filter(n => n !== +row.ogs))].sort((a, b) => a - b);
  if (still.length) {
    const one = still.length === 1 && ways.length === 1,
      [without, with_] = one
        ? ['this finding', 'it']
        : got.length
        ? ['another finding', 'one more']
        : ['these findings', 'one of them'],
      alleged = still.filter(i => i.said === 'alleged'),
      say = [
        ways.length && `The score is ${row.ogs} without ${without} and ${or(ways.map(String))} with ${with_}.`,
        ...still.map(i => i.factor),
        same,
        alleged.length && `So far it is only alleged that ${and(alleged.map(i => i.that))}, so both results are shown.`,
        still.some(i => i.undated) && 'The day of the offense is not entered, so both results are shown.',
        ...still
          .flatMap(i => i.law)
          .map(l => `It is not ${l.fact ? 'known' : 'settled'} ${l.needs}, so both results are shown.`),
        DECIDES,
        ONCE,
      ];
    out.push({
      key: true,
      text: [...new Set(say)].filter(Boolean).join(' '),
      cite: cites(still.map(i => i.cite)),
      url: still[0].url,
    });
  }
  if (got.length) {
    const each = got.filter(i => !i.fixed),
      extra = [...usual, ...each].map(i => i.that),
      fire = each.filter(i => i.group === 'arson'),
      because = [
        ...each
          .filter(i => !fire.includes(i) && f.steps.some(s => s.id === 'finding-' + i.id))
          .map(i => [i.sure || i.points, i.that, i.basis]),
        ...(fire.length ? [[2, and(fire.map(i => i.that)), and([...new Set(fire.map(i => i.basis))])]] : []),
      ],
      say = [
        grave && `This score is set at 27 because ${grave.that}, ${grave.basis}.`,
        grave
          ? extra.length &&
            `The points for the other findings are not added on top of it: ${and(
              extra,
            )}. Whether they go on top of 27 is an open question.`
          : because.length &&
            `This score counts ${andThen(
              because.map(([n, that, basis]) => `${points(n)} because ${that}, ${basis}`),
            )}.`,
        stop(/^finding/),
        past &&
          `${past.that.charAt(0).toUpperCase()}${past.that.slice(1)}, ${
            past.basis
          }. For that the table sets a score of 27, and the points already give ${
            row.ogs
          }. Whether 27 takes their place, or they go on top of it, is an open question.`,
        'The court decides that at sentencing, by a preponderance of the evidence.',
        fire.length > 1 && 'Whether two findings add up is an open question, so the points are counted once here.',
        got.some(i => i.provisional) && OMNIBUS,
        got.some(i => i.maximum) &&
          'The longer maximum stands beside the ordinary one, because it needs notice in the indictment or information.',
      ];
    out.push({ key: true, text: say.filter(Boolean).join(' '), cite: cites(got.map(i => i.cite)), url: got[0].url });
  }
  if (facts) out.push(facts);
  return out;
}

/* The general questions of one count that leave the figures as they are: the ones nobody has answered, and what was entered without being counted, with the reason. */
export const unanswered = row => {
  const l = (row.general || []).filter(g => g.state === 'open'),
    held = g => g.alleged || !!g.waits;
  return {
    unanswered: l.filter(g => !held(g)).map(g => g.label),
    uncounted: l
      .filter(held)
      .map(
        g =>
          `${g.label} (${
            g.alleged
              ? 'only alleged'
              : g.theft
              ? 'it is not entered what was taken'
              : g.apart
              ? 'this needs a separate court finding'
              : 'a condition is still open'
          })`,
      ),
  };
};
/* What nobody has answered in a case, beside its totals. No second result is printed for these: the figures are the ones without them, and the note says so. */
export function unansweredNote(views, names) {
  const of = (x, test) =>
      views.filter(v => (v.row.general || []).some(g => g.id === x.id && g.state === 'open' && test(g))).map(v => v.id),
    told = test =>
      GENERAL.map(x => [x, of(x, test)])
        .filter(([, ids]) => ids.length)
        .map(([x, ids]) => [
          x,
          x.label.charAt(0).toLowerCase() + x.label.slice(1) + (views.length > 1 ? ` (${names(ids)})` : ''),
        ]),
    blank = told(g => !g.alleged && !g.waits),
    rest = told(g => g.alleged || !!g.waits),
    alleged = told(g => g.alleged && !g.waits),
    theft = views.filter(v => (v.row.general || []).some(g => g.theft && g.state === 'open')).map(v => v.id),
    /* “a family or household member by 2 points”. Where a yes alone does not add the points, that stands beside them. */
    more = l =>
      andThen(
        l.map(([x]) => {
          const ids = of(x, g => g.apart && !g.waits);
          return `${x.short} by ${x.adds}${
            ids.length
              ? ` (${
                  views.length > 1 ? `on ${names(ids)}, ` : ''
                }only on a separate court finding that did not already set the grade)`
              : ''
          }`;
        }),
      );
  if (!blank.length && !rest.length) return null;
  return {
    text: [
      blank.length &&
        `Nobody has answered yet: ${and(
          blank.map(x => x[1]),
        )}. The figures here leave that out. A yes would raise the gravity score: ${more(blank)}.`,
      rest.length &&
        `Entered but not counted, because it is only alleged or a condition is still open: ${and(
          rest.map(x => x[1]),
        )}.`,
      alleged.length && `A finding by the court would raise the gravity score: ${more(alleged)}.`,
      theft.length &&
        `No points are added for a weapon where a firearm was taken, and it is not entered what was taken on ${
          views.length > 1 ? names(theft) : 'this charge'
        }.`,
      DECIDES,
    ]
      .filter(Boolean)
      .join(' '),
    cite: '204 Pa. Code § 303a.3(b)(1), (5)',
    url: CODE('303a.3'),
  };
}

/* The limit on those points for the charges that are about a weapon. It stands beside the raise wherever one is announced or counted, because only the lawyer can say whether the weapon is the one of the offense. */
export function limitNotes(views, names) {
  const by = new Map();
  for (const v of views)
    for (const g of v.row.general || []) if (g.limit) by.set(g.limit, [...(by.get(g.limit) || []), v.id]);
  return [...by].map(([limit, ids]) => ({
    text: `${views.length > 1 ? `On ${names(ids)}, the` : 'The'} points for a deadly weapon ${limit.replace(
      /^Does/,
      'do',
    )}`,
    cite: '204 Pa. Code § 303a.3(b)(5)(i)',
    url: CODE('303a.3'),
  }));
}

/* ---- lines that look as if they took points, and take none ---- */
export function noPoints(e) {
  if (arson(e) && !/^F-1/.test(e.cls) && S.SGLogic.parseOgs(e.ogs).kind === 'num')
    return {
      text: 'No points are added here for the people inside, the amount of damage or an explosive or incendiary device. The table also prints +3 for a lower grade, but the list marks no lower-grade arson line for it.',
      cite: '42 Pa.C.S. § 9720.6; 204 Pa. Code §§ 303a.3(b)(2)(ii), (6)(v)(B), 303a.12',
      url: CODE('303a.12'),
    };
  if (minorLine(e))
    return {
      text: 'Nothing is added here for sexual servitude or for the victim’s age. This line already counts a minor subjected to sexual servitude.',
      cite: '18 Pa.C.S. §§ 3011(b), 3024; 204 Pa. Code § 303a.3(b)(3), (6)(iii)',
      url: link('18', '3011'),
    };
  if (sexualByDefinition(e))
    return {
      text: 'Sexual servitude adds no points here. It is an element of this offense.',
      cite: '18 Pa.C.S. § 3011(a)(1), (2); 204 Pa. Code § 303a.3(b)(3), (6)(iii)(A)',
      url: link('18', '3011'),
    };
  if (contact(e) && /\(<10 yrs\. or determination of prepubescence\)/.test(e.desc) && /§ 6312\(c\)/.test(e.cite))
    return {
      text: 'The list prints “or determination of prepubescence” on this line and on the line for a child of 10 to 12, which is 1 point lower. For a prepubescent child of 10, 11 or 12, which of the two applies is an open question.',
      cite: '42 Pa.C.S. § 9720.5(b); 204 Pa. Code §§ 303a.3(b)(6)(x)(A), 303a.9',
      url: link('42', '9720.5'),
    };
  return null;
}
/* The line for a child under 10, beside the line for a prepubescent child of 10 to 12. */
export const lineAbove = (e, list) =>
  overlap(e)
    ? list.find(
        x =>
          !x.removed &&
          x.cite === e.cite &&
          x.desc ===
            e.desc.replace(
              '(10-<13 yrs. or determination of prepubescence)',
              '(<10 yrs. or determination of prepubescence)',
            ),
      ) || null
    : null;

/* ---- the questions ---- */
/* What the page of a charge asks about its findings, in order: each with its words, its answers and what was answered. A finding that the day of the offense rules out is not asked. */
export const questionsOf = row =>
  ((row.findings && row.findings.items) || [])
    .filter(i => i.state !== 'early' && i.state !== 'moot')
    .map(i => ({
      id: i.id,
      label: i.label,
      question: i.question,
      why: i.why,
      cite: i.cite,
      value: i.said,
      options: [
        ...ANSWERS.map(([k, w]) => [k === 'no' ? i.no : k, w]),
        ...(i.said && !ANSWERS.some(([k]) => (k === 'no' ? i.no : k) === i.said)
          ? [[i.said, 'Yes, basis not entered']]
          : []),
      ],
      ...(i.id === 'images'
        ? {
            numbers: [
              ['pictures', 'Pictures', i.pictures],
              ['videos', 'Videos', i.videos],
            ],
          }
        : {}),
    }));
/* The questions that are still open on a count, each with what it would change.
 *   id         the name of the answer among the facts of the count
 *   kind       'finding': both results stand on every surface    'general': the printed figure is without it, and no second result is printed
 *   label, question, why, cite          the words
 *   points     what it adds. A list where the amount is open too    from, to   the score without it and with it. to is the highest where there are several
 *   branch     the id of the result that shows it (row.findings → info.branches), or ''
 *   provisional, answered               answered: the fact was found, and only a date or a point of law is open
 *   needs      what is missing, in words        words   “The score is 8 without it and 9 with it.” */
export function openFindings(row) {
  const f = row.findings,
    from = +row.ogs || null,
    out = [];
  if (row.none) return out;
  for (const i of (f && f.items) || []) {
    if (i.state !== 'open' && i.state !== 'part') continue;
    const l = f.alts.filter(a => a.ids.includes(i.id)),
      to = [...new Set(l.map(a => a.to))].filter(n => n !== from).sort((a, b) => a - b);
    if (!l.length) continue;
    out.push({
      id: i.id,
      kind: 'finding',
      label: i.label,
      question: i.question,
      why: i.why,
      cite: i.cite,
      points: i.fixed ? to[0] - from : to.length === 1 ? to[0] - from : to.map(n => n - from),
      from,
      to: to[to.length - 1] ?? from,
      branch: 'finding-' + [...l[0].ids, l[0].id].filter(Boolean).join('-'),
      provisional: i.provisional,
      answered: i.answered,
      needs: [...new Set(l.flatMap(a => [...(a.ids.length > 1 ? [i.needs] : a.needs), ...a.law.map(x => x.needs)]))],
      words: to.length ? `The score is ${from} without it and ${or(to.map(String))} with it.` : '',
    });
  }
  for (const g of row.general || [])
    if (g.state === 'open')
      out.push({
        id: g.id,
        kind: 'general',
        label: g.label,
        question: g.question,
        why: '',
        cite: g.cite,
        points: g.points.length === 1 ? g.points[0] : g.points,
        from,
        to: from === null ? null : cap(from + Math.max(...g.points)),
        branch: '',
        provisional: false,
        answered: false,
        needs: [g.waits || (g.alleged ? 'proof of what is only alleged so far' : 'an answer')],
        words: `It would add ${g.adds}.`,
      });
  return out;
}
