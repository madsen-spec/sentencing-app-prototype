/* Offenses that the Commission's list does not have, and summary offenses, which the guidelines do not cover.
 *
 * A charge names one of these lines by its key: { own: 'reckless-driving' } or { offense: 'own:reckless-driving' }. A key never changes, so a saved case finds its line again.
 * Each line takes the shape of a listed one (logic.js, buildIndex), so the same code reads both. What the statute sets for it stands here:
 *   cls       the grade: 'Summary' for a summary offense, 'Contempt' for contempt of court, which has no grade, '' where this app does not grade it
 *   ogs, pog  the default for an offense the Commission does not list, 204 Pa. Code § 303a.11(a). Blank where there is no guideline score
 *   most      the longest sentence: { years } | { months } | { days } | { none: true } where the statute sets a fine and no jail term | { words } where nothing is set
 *   fine      in the forms that totals.js reads
 *   least     a mandatory jail term: { days, flat, text, more }. flat: the minimum and the maximum are the same
 *   was       { until, … }: the same keys for an offense before that day, with the note that goes with them
 *   asks      the questions that decide this line (questions.js). grading.mjs reads the answers.
 *   notes     what has to be read beside the figures: { text, cite, url, key }. key: it prints on every report
 * and for a search (ownHits):
 *   find      words that mean this line. It comes after the listed lines that share them
 *   named     words that mean this line and no listed one, so it comes first
 *   closer    words that put it before the others of its kind. Otherwise they stand in the order of this file
 *   nth       the offenses it covers, first to last, for a search that says “second offense”
 *   under     a value it stays under, for a search with an amount
 *   within    the subsection whose grade it is, where that is wider than its citation
 *   answered  only the answers on a charge lead to it (grading.mjs), so it is never offered beside a list. The Commission lists the paragraph, but not for the fact that sets this grade
 *   ordinary  the ordinary grade of its paragraph. The Commission lists that paragraph only with a fact that raises it, so this line stands before the listed ones (find.js)
 * and two more:
 *   from      the first day of a new offense, as a date in the Commission's own form. An offense before that day has no figures (currency.js)
 *   fineOnly  the statute sets a fine and names no grade and no jail term. Only a rule that names its section reaches it, as with contempt (consequences.mjs)
 *
 * A listed line always comes first. A line with a score of its own is left out as soon as the Commission lists its section: see offered().
 * Read in the official statutes on December 25, 2026. Harassment, underage alcohol, careless driving, open containers and towing on December 27, 2026.
 */
const pad = n => String(n).padStart(3, '0'),
  at = (title, section) => {
    const [n, d] = String(section).split('.');
    return `https://www.legis.state.pa.us/WU01/LI/LI/CT/HTM/${title}/00.${pad(Math.floor(n / 100))}.${pad(
      n % 100,
    )}.${pad(d || 0)}..HTM`;
  },
  code = s => `https://www.pacodeandbulletin.gov/secure/pacode/data/204/chapter303a/s${s}.html`,
  act = (year, n) => `https://www.legis.state.pa.us/WU01/LI/LI/US/HTM/${year}/0/${String(n).padStart(4, '0')}..HTM`,
  opinion = s => `https://www.pacourts.us/assets/opinions/${s}`;
const WELFARE = act(1967, 21),
  ACT58 = act(2025, 58);

/* The day the present terms of § 1543(b) began, and the ones for summary traffic offenses that a court may impose flat: Act 58 of 2025. */
export const FLAT_FROM = '2025-12-22';
const FLAT_DAY = 'December 22, 2025';

const provisional = (ogs, pog) => ({
    key: true,
    provisional: true,
    text: `Provisional: gravity score ${ogs} and prior offense group ${pog} are the default for an unlisted offense, not listed by the Commission. An attorney must confirm them.`,
    cite: '204 Pa. Code §§ 303a.3(a)(4), 303a.11(a)',
    url: code('303a.11'),
  }),
  OUTSIDE = {
    key: true,
    text: 'This is a summary offense. The guidelines do not cover it, so it has no gravity score and no guideline range, and it never counts in a prior record score. Its fine, any jail term and its consequences still count. This app lists only the consequences it has checked for a summary offense.',
    cite: '204 Pa. Code §§ 303a.2(a)(1), 303a.4(e)(7)',
    url: code('303a.2'),
  },
  NO_JAIL = {
    text: 'The statute sets a fine and no jail term. The general jail terms and fines of Title 18 for summary offenses do not reach the Vehicle Code.',
    cite: '75 Pa.C.S. § 6502(c)',
    url: at('75', '6502'),
  },
  CRIMES_SUMMARY = {
    text: 'A summary offense in the Crimes Code carries up to 90 days and a fine of up to $300.',
    cite: '18 Pa.C.S. §§ 1101(7), 1105',
    url: at('18', '1105'),
  },
  /* Contempt of a protection order. The Protection From Abuse Act sets the sentence itself, and every other charge leaves it standing. */
  CONTEMPT = [
    {
      key: true,
      text: 'The sentencing guidelines do not cover contempt, so it has no gravity score and no guideline range, and it never counts in a prior record score. Its fine, jail or supervised probation and its consequences still count.',
      cite: '204 Pa. Code §§ 303a.2(a)(2), 303a.4(e)(7)(i)',
      url: code('303a.2'),
    },
    {
      key: true,
      text: 'The sentence is a fine of $300 to $1,000 with up to six months in jail, or the same fine with up to six months of supervised probation. It is one or the other. There is no jury. The person has a right to a lawyer.',
      cite: '23 Pa.C.S. § 6114(b)(1), (3)',
      url: at('23', '6114'),
    },
    {
      key: true,
      text: 'This is a case of its own. Dropping, reducing or settling another charge does not end it, and a sentence here does not end the other charge.',
      cite: '23 Pa.C.S. § 6114(d)',
      url: at('23', '6114'),
    },
    {
      text: 'After a conviction the court must extend the protection order if the plaintiff asks.',
      cite: '23 Pa.C.S. § 6114(b)(4)',
      url: at('23', '6114'),
    },
    {
      text: 'A civil contempt petition is a different case, in the court that issued the order. It can mean jail until the person complies or shows the intent to comply, never more than six months, and it has no $300 to $1,000 fine.',
      cite: '23 Pa.C.S. § 6114.1',
      url: 'https://www.legis.state.pa.us/WU01/LI/LI/CT/HTM/23/00.061.014.001..HTM',
    },
  ],
  /* A protection order in the words of a charging paper or of a client. */
  AN_ORDER = String.raw`(?:pfas?(?: orders?)?|protection from abuse(?: orders?)?|(?:protecti(?:on|ve)|restraining|no[ -]contact) orders?)`;

/* ---- the lines ---- */
const PROVIDER =
    'Provider fraud in Medical Assistance: false Medicaid claims, kickbacks and other acts in § 1407(a), except (a)(11)',
  MEDICAID = {
    find: /medicaid|medical assistance|provider fraud|kickback|false claims?\b|health ?care fraud/,
    named: /medicaid|medical assistance|provider fraud/,
  },
  PROVIDER_NOTES = [
    {
      text: 'This line is for a provider. A false statement to get Medical Assistance benefits falls under 62 P.S. § 1408, which this app does not have. A provider violates paragraph (a)(1) by knowingly or intentionally presenting a false or fraudulent claim or cost report, a claim for services that were not medically necessary, or false information to get more money or an authorization. The other paragraphs cover kickbacks, duplicate claims and more.',
      cite: '62 P.S. § 1407(a)',
      url: WELFARE,
    },
    {
      key: true,
      text: 'The grade and the fine are for each violation, so enter each one charged. An earlier conviction, in any state or federal court, for conduct that § 1407(a) prohibits makes the offense a second-degree felony. A guilty verdict, a guilty plea and a plea of nolo contendere all count.',
      cite: '62 P.S. § 1407(b)(1), (5)',
      url: WELFARE,
    },
  ],
  DISORDERLY = {
    text: 'It is a third-degree misdemeanor, up to 1 year and $2,500, if the person meant to cause substantial harm or serious inconvenience, or kept going after a reasonable warning or request to stop.',
    cite: '18 Pa.C.S. § 5503(b)',
    url: at('18', '5503'),
  },
  DUS = {
    /* “License suspension” alone is a consequence of other charges, so it is not enough. */
    find: /\bdus\b|^suspended$|\b(?:driv|operat)\w*\b.*\b(?:suspen[ds]|revo[ck])|\blicen[cs]\w*\b.*\b(?:suspended|revoked)\b|\b(?:suspended|revoked)\b.*\blicen[cs]/,
  },
  DUS_DUI = { ...DUS, closer: /\b(?:dui|dwi|drunk|alcohol|refus\w+)\b/ },
  ONE_A = {
    text: 'This is driving while the license is suspended, revoked or canceled for a reason other than the ones in § 1543(b). A habitual offender who drives while the license is suspended, revoked or canceled commits a second-degree misdemeanor.',
    cite: '75 Pa.C.S. §§ 1543(a), 6503.1',
    url: at('75', '1543'),
  },
  FIFTY = {
    text: 'Since April 30, 2026 the fine is $50 if the license was suspended under § 1532(b)(2) or § 1533 and the underlying offense was driving without a license, § 1501(a). After a second or later suspension under § 1532(b)(2), with no other violation, it is $200 or an agreement to pay in installments.',
    cite: '75 Pa.C.S. § 1543.1',
    url: at('75', '1543.1'),
  },
  ONE_B = {
    text: 'Subsection (b) applies while the suspension comes from a DUI, from ARD for a DUI, from a refused chemical test or from a like offense in another state, and until the license is restored.',
    cite: '75 Pa.C.S. § 1543(b)(1), (2)',
    url: at('75', '1543'),
  },
  /* ---- harassment, 18 Pa.C.S. § 2709(a)(1) to (3) ---- */
  HARASSED = [
    {
      key: true,
      text: 'It becomes a third-degree misdemeanor, one degree higher, if the person has previously violated an order issued under 23 Pa.C.S. § 6108 that involves the same victim, family or household member. An order that is only in force does not show that. The statute does not say how the earlier violation has to be shown, so an attorney must check it.',
      cite: '18 Pa.C.S. § 2709(c)(1), (3)',
      url: at('18', '2709'),
    },
    {
      text: 'Every form of this offense needs the intent to harass, annoy or alarm the other person. Lewd, threatening, anonymous, late-night and other repeated messages, § 2709(a)(4) to (7), and the cyber harassment of a child, (a.1), are third-degree misdemeanors on lines of their own.',
      cite: '18 Pa.C.S. § 2709(a), (a.1), (c)(2)',
      url: at('18', '2709'),
    },
  ],
  /* ---- a person under 21 and alcohol, 18 Pa.C.S. § 6308 ---- */
  UNDERAGE = [
    {
      key: true,
      text: 'The fine is up to $500 for a first violation and up to $1,000 for each later one. Section 6308(b) names only the fine. The jail term of up to 90 days comes from the general rule for summary offenses in the Crimes Code.',
      cite: '18 Pa.C.S. §§ 1105, 6308(b)',
      url: at('18', '6308'),
    },
    {
      key: true,
      text: 'A program or another disposition before judgment counts as a violation when the next one is counted, though it is no conviction.',
      cite: '18 Pa.C.S. § 6308(c)(2); 42 Pa.C.S. § 1520(a)',
      url: at('18', '6308'),
    },
    {
      text: 'It covers a person under 21 who buys or tries to buy, drinks or has liquor, a malt beverage or a brewed beverage, or carries it knowing that and meaning to. That it was drunk in another place is no defense.',
      cite: '18 Pa.C.S. § 6308(a)',
      url: at('18', '6308'),
    },
    {
      text: 'No license suspension comes with it. Section 6310.4, which required one, was repealed, and the repeal took effect on April 22, 2019.',
      cite: 'Act 95 of 2018; former 18 Pa.C.S. § 6310.4',
      url: 'https://www.legis.state.pa.us/WU01/LI/LI/CT/HTM/18/00.063.010.004..HTM',
    },
    {
      text: 'The police must tell the parents or the guardian of a minor who is arrested. That is a duty of the police and not of the person charged.',
      cite: '18 Pa.C.S. § 6308(d)',
      url: at('18', '6308'),
    },
    {
      text: 'Title 75 has a § 6308 too. Its subsection (d) is a third-degree misdemeanor about records that the police may inspect, and has nothing to do with alcohol.',
      cite: '75 Pa.C.S. § 6308(d)',
      url: at('75', '6308'),
    },
  ],
  /* ---- careless driving, 75 Pa.C.S. § 3714 ---- */
  CARELESS = {
    text: 'Careless driving is driving in careless disregard for the safety of persons or property. Willful or wanton disregard is reckless driving, § 3736, which is a different offense with a six-month suspension.',
    cite: '75 Pa.C.S. §§ 3714(a), 3736(a)',
    url: at('75', '3714'),
  },
  /* ---- towing, 18 Pa.C.S. § 7332 ---- */
  TOWED = [
    {
      key: true,
      text: 'The section says “commits an offense” and sets fines. It names no grade and no jail term. Section 106(d) makes an offense declared a crime with no class a second-degree misdemeanor, and § 106(c) has the marks of a summary offense. Which one fits, and so whether a jail term or a gravity score applies, is for an attorney to settle. This app shows neither.',
      cite: '18 Pa.C.S. §§ 106(c), (d), 7332(a) to (d)',
      url: at('18', '7332'),
    },
    {
      key: true,
      text: 'The section is new. It applies to an offense on or after December 17, 2026.',
      cite: 'Act 46 of 2026',
      url: act(2026, 46),
    },
    {
      text: 'It speaks of a “second or subsequent” violation and does not say how earlier ones are counted, or how far back. Only paragraph (d)(1) says “per violation.”',
      cite: '18 Pa.C.S. § 7332(d)',
      url: at('18', '7332'),
    },
  ],
  IMPOUND = {
    key: true,
    text: 'For a third or later violation of subsection (b) or (c), an officer may also impound a tow truck that the operator owns, until the penalties are paid and a court finds that the operator complies.',
    cite: '18 Pa.C.S. § 7332(d)(5)',
    url: at('18', '7332'),
  },
  FLAT = {
    text: `For a summary traffic offense with a maximum of 90 days or less, a court may impose a flat term since ${FLAT_DAY}. The rule does not rule out work release, or probation in place of jail, including probation with restrictive conditions.`,
    cite: '42 Pa.C.S. § 9756(c.2)',
    url: ACT58,
  };
/* The figures of § 1543(b) for an offense before Act 58, as the courts left them. */
const LEE =
    'Commonwealth v. Lee, 2026 PA Super 85 (en banc), as followed in Commonwealth v. Isadore, 2026 PA Super 120',
  ISADORE = opinion('Superior/out/J-S24040-25o%20-%20106812897361920928.pdf?cb=1'),
  EID = opinion('Supreme/out/J-85-2020mo%20-%20104761640133983085.pdf?cb=1');
const dated = (now, then, cite, url) => ({
  key: true,
  dated: true,
  text: `These figures apply to an offense on or after ${FLAT_DAY}: ${now}. Before that day: ${then} An attorney must check the earlier figures.`,
  cite,
  url,
});
const earlier = (then, cite, url) => ({
  key: true,
  text: `These figures are for an offense before ${FLAT_DAY}, when Act 58 of 2025 changed this subsection. ${then} An attorney must check them.`,
  cite,
  url,
});
/* “Underage” alone means alcohol here. Selling or giving it to a minor, a false ID and a DUI under 21 are other offenses, with lines of their own. */
const DRINKING =
    /^(?!.*\b(?:furnish|sell|sale|sold|giv|induc|false|fake|dui|dwi|driv|operat|sex|girl|boy))(?:.*\bunder[ -]?age\b\s*(?:$|(?:drink|alcohol|possess|consum|purchas|liquor|beer))|.*\bunder[ -]?21\b.*(?:drink|alcohol|liquor|beer)|.*\bminors? in possession\b|\s*mip\s*$|.*(?:purchase|consum|possess|transport)\w*.*(?:alcohol|liquor|beer|beverage).*\bminors?\b)/,
  CARELESSLY = /careless/,
  OPENED =
    /\bopen(?:ed)?\s+(?:alcohol\w*\s+)?(?:containers?|alcohol|bottles?|beers?|liquor|cans?)\b|\bdrinking\s+(?:in|while)\b.*\b(?:car|vehicle|driving|truck)\b/,
  TOWING = /\btow(?:ing|ed|s)?\b|\bimpound/;
const summary = { cls: 'Summary', ogs: '', pog: '' },
  crimes = { ...summary, most: { days: 90 }, fine: 'Up to $300' };
const LINES = [
  {
    key: 'clearance-notice',
    cite: '23 Pa.C.S. § 6344.3(h)',
    desc: 'Willful failure to report an arrest, conviction or child abuse listing',
    cls: 'M-3',
    ogs: '2',
    pog: 'POG1',
    most: { years: 1 },
    fine: 'Up to $2,500',
    url: at('23', '6344.3'),
    asks: ['willful', 'noticeTimely'],
    notes: [
      provisional(2, 1),
      {
        key: true,
        text: 'An employee or volunteer covered by § 6344 or § 6344.2 must give written notice within 72 hours of a disqualifying arrest or conviction, or of notice of a founded or indicated report. Only a willful failure is a crime. A failure that was not willful is not a crime under this subsection.',
        cite: '23 Pa.C.S. § 6344.3(g)(1), (h)',
        url: at('23', '6344.3'),
      },
      {
        text: 'The employer or program may also discipline or dismiss the person, or refuse the position.',
        cite: '23 Pa.C.S. § 6344.3(h)',
        url: at('23', '6344.3'),
      },
    ],
    find: /clearances?\b|child abuse listing|(?:disclos|report|notice|notify)\w* (?:of )?(?:an? )?(?:arrest|conviction)/,
  },
  {
    key: 'mcare-fraud-first',
    cite: '62 P.S. § 1407(a)',
    desc: PROVIDER,
    cls: 'F-3',
    ogs: '9',
    pog: 'POG2',
    most: { years: 7 },
    fine: 'Up to $15,000 for each violation',
    url: WELFARE,
    asks: ['mcarePrior'],
    notes: [provisional(9, 2), ...PROVIDER_NOTES],
    ...MEDICAID,
  },
  {
    key: 'mcare-fraud-repeat',
    cite: '62 P.S. § 1407(a)',
    desc: PROVIDER + ' (prior conviction)',
    cls: 'F-2',
    ogs: '11',
    pog: 'POG3',
    most: { years: 10 },
    fine: 'Up to $25,000 for each violation',
    url: WELFARE,
    asks: ['mcarePrior'],
    notes: [provisional(11, 3), ...PROVIDER_NOTES],
    ...MEDICAID,
  },
  {
    key: 'mcare-eligibility',
    cite: '62 P.S. § 1407(a)(11)',
    desc: 'Provider in Medical Assistance: failure to check the eligibility card',
    cls: '',
    ogs: '',
    pog: '',
    most: { words: 'Not graded in this app' },
    fine: 'Not graded in this app',
    url: WELFARE,
    asks: [],
    notes: [
      {
        key: true,
        text: 'Paragraph (11), on checking eligibility by card, is left out of the felony sentence in § 1407(b)(1). This app does not grade it. An attorney must review it.',
        cite: '62 P.S. § 1407(a)(11), (b)(1)',
        url: WELFARE,
      },
    ],
    find: /eligibility card|medicaid|medical assistance/,
  },
  ...[
    ['(a)(5)', 'solicit to patronize'],
    ['(a)(6)', 'procure for patron'],
    ['(a)(7)', 'transport, procure or pay for transportation'],
    ['(a)(8)', 'lease or permit a place for prostitution'],
    ['(a)(9)', 'solicit or receive any benefit'],
  ].flatMap(([para, words]) =>
    [
      ['compelled', 'compulsion'],
      ['in-care', 'spouse, child, ward or someone in the actor’s care'],
    ].map(([ground, what]) => ({
      key: `promoting-${para[4]}-${ground}`,
      cite: '18 Pa.C.S. § 3027' + para,
      desc: `Promoting prostitution: ${words} (${what})`,
      cls: 'F-3',
      ogs: '9',
      /* The general rule on groups goes before the default table, which prints group 2 for the grade: § 303a.4(a)(3)(iii)(B)(I) puts an unlisted third-degree felony of chapters 25 to 32 of Title 18 in group 3. */
      pog: 'POG3',
      most: { years: 7 },
      fine: 'Up to $15,000',
      url: at('18', '3027'),
      asks: ['compelled', 'inCare'],
      answered: true,
      from: '09/18/2026',
      notes: [
        {
          key: true,
          provisional: true,
          text: 'Provisional: the Commission lists this paragraph by the number of the offense and not for this ground. Gravity score 9 is the default for a third-degree felony, § 303a.11(a). Prior offense group 3 comes from § 303a.4(a)(3)(iii)(B)(I), which covers third-degree felonies and first-degree misdemeanors in chapters 25 to 32 of Title 18. Section 3027 is in chapter 30. The Commission gives score 9 and group 3 to every other third-degree felony of § 3027. An attorney must confirm the score and the group.',
          cite: '204 Pa. Code §§ 303a.3(a)(4), 303a.4(a)(3)(iii)(B)(I), 303a.11(a)',
          url: code('303a.11'),
        },
        {
          key: true,
          text: 'Two grounds make this a third-degree felony even on a first or second offense: the actor compels another to engage in or promote prostitution, or promotes the prostitution of the actor’s spouse, child or ward, or of anyone for whose care, protection or support the actor is responsible. No earlier offense is needed.',
          cite: '18 Pa.C.S. § 3027(c)(1)(i)(B)–(C)',
          url: at('18', '3027'),
        },
        {
          key: true,
          text:
            ground === 'in-care'
              ? 'The relationship already sets the grade, so the family points are not added for the same fact. If compulsion is proved too, they are added only on a separate court finding that did not already set the grade.'
              : 'The 2 family points are added only on a separate court finding that the victim was a family or household member and that did not already set the grade. Without that finding the score is 9.',
          cite: '204 Pa. Code § 303a.3(b)(3), (5)(iv)',
          url: code('303a.3'),
        },
      ],
      find: /(?!)/,
    })),
  ),
  ...[
    ['harassment-contact', '(a)(1)', 'physical contact, or an attempt or threat of it'],
    ['harassment-following', '(a)(2)', 'following the person in or about a public place'],
    ['harassment-conduct', '(a)(3)', 'a course of conduct or repeated acts with no legitimate purpose'],
  ].map(([key, para, words]) => ({
    ...crimes,
    key,
    cite: '18 Pa.C.S. § 2709' + para,
    desc: `Harassment: ${words} (summary offense)`,
    url: at('18', '2709'),
    asks: ['priorOrder'],
    notes: [OUTSIDE, CRIMES_SUMMARY, ...HARASSED],
    ordinary: true,
    /* Cyber harassment has lines of its own in the listing, and sexual harassment is no offense under this section. */
    find: /^(?!.*\b(?:cyber|sexual)).*\bharass/,
  })),
  ...[
    ['disorderly-fighting', '(a)(1)', 'fighting, threatening, or violent or tumultuous behavior'],
    ['disorderly-noise', '(a)(2)', 'unreasonable noise'],
    ['disorderly-language', '(a)(3)', 'obscene language or an obscene gesture'],
    ['disorderly-condition', '(a)(4)', 'a hazardous or physically offensive condition with no legitimate purpose'],
  ].map(([key, para, words], i) => ({
    ...crimes,
    key,
    cite: '18 Pa.C.S. § 5503' + para,
    desc: `Disorderly conduct: ${words} (summary offense)`,
    url: at('18', '5503'),
    asks: ['publicIntent', 'harmIntent', 'persisted'],
    notes: [OUTSIDE, CRIMES_SUMMARY, DISORDERLY],
    find: [
      /disorderly|^(?!.*\b(?:animal|dog|cock|rooster)s?[ -]?fight).*fight|tumult|threatening behavior/,
      /disorderly|noise/,
      /disorderly|obscene (?:lang|gest)/,
      /disorderly|(?:hazardous|offensive) condition/,
    ][i],
  })),
  {
    ...crimes,
    key: 'retail-theft-summary',
    cite: '18 Pa.C.S. § 3929(a)(1)',
    desc: 'Retail theft: first offense, under $150 (summary offense)',
    url: at('18', '3929'),
    asks: ['retailValue', 'retailOffense', 'retailKind'],
    notes: [
      OUTSIDE,
      CRIMES_SUMMARY,
      {
        key: true,
        text: 'First offense, under $150: a summary offense. Second offense, under $150: a second-degree misdemeanor. First or second offense, $150 to $1,000: a first-degree misdemeanor. A third or later offense, more than $1,000, a firearm or a motor vehicle: a third-degree felony.',
        cite: '18 Pa.C.S. § 3929(b)(1)',
        url: at('18', '3929'),
      },
      {
        text: 'It is a second-degree felony if it was committed during a manmade, natural or war-caused disaster.',
        cite: '18 Pa.C.S. § 3903(a)(1)',
        url: at('18', '3903'),
      },
      {
        text: 'Amounts taken in one scheme or course of conduct may be added together.',
        cite: '18 Pa.C.S. § 3929(b)(2)',
        url: at('18', '3929'),
      },
      {
        text: 'The count of earlier offenses takes in convictions, ARD and other preliminary dispositions before sentencing on this charge, and similar offenses in other states. Whether ARD can still raise the grade is unsettled after Shifflett, so this app shows the result with and without it. A similar offense elsewhere is judged by its elements.',
        cite: '18 Pa.C.S. § 3929(b.1); Commonwealth v. Shifflett, 335 A.3d 1158 (Pa. 2025); Commonwealth v. Vandyke, 2017 PA Super 54',
        url: at('18', '3929'),
      },
      {
        text: 'For motor fuel the court may add a fine of $100 to $250 for a first offense, $250 to $500 for a second, and at least $500 for a third or later one, or a 30-day license suspension in its place.',
        cite: '18 Pa.C.S. § 3929(b)(1.1)',
        url: at('18', '3929'),
      },
    ],
    find: /retail|shoplift/,
    nth: [1, 1],
    under: 150,
    within: '3929(a)',
  },
  ...[
    ['first', 'first violation', 'Up to $500', [1, 1]],
    ['repeat', 'second or later violation', 'Up to $1,000', [2, Infinity]],
  ].map(([step, which, fine, nth]) => ({
    ...crimes,
    key: 'underage-alcohol-' + step,
    cite: '18 Pa.C.S. § 6308(a)',
    desc: `Underage alcohol: a person under 21 who buys, tries to buy, drinks, has or knowingly carries it, ${which} (summary offense)`,
    fine,
    url: at('18', '6308'),
    asks: [],
    notes: [OUTSIDE, ...UNDERAGE],
    find: DRINKING,
    named: DRINKING,
    nth,
  })),
  {
    ...summary,
    key: 'suspended-first',
    cite: '75 Pa.C.S. § 1543(a)',
    desc: 'Driving while suspended or revoked: first offense (summary offense)',
    most: { none: true },
    fine: '$200',
    url: at('75', '1543'),
    asks: [],
    notes: [OUTSIDE, { ...NO_JAIL, key: true }, { ...FIFTY, key: true }, ONE_A],
    ...DUS,
    nth: [1, 1],
  },
  {
    ...summary,
    key: 'suspended-repeat',
    cite: '75 Pa.C.S. § 1543(a)',
    desc: 'Driving while suspended or revoked: second to fifth offense (summary offense)',
    most: { months: 6 },
    fine: '$200 to $1,000',
    url: at('75', '6503'),
    asks: [],
    notes: [
      OUTSIDE,
      {
        key: true,
        text: 'For a second to fifth offense the sentence is a fine of $200 to $1,000, up to 6 months in jail, or both.',
        cite: '75 Pa.C.S. § 6503(a)',
        url: at('75', '6503'),
      },
      ONE_A,
    ],
    ...DUS,
    nth: [2, 5],
  },
  {
    ...summary,
    key: 'suspended-sixth',
    cite: '75 Pa.C.S. § 1543(a)',
    desc: 'Driving while suspended or revoked: sixth or later offense (summary offense)',
    most: { months: 6 },
    fine: 'At least $1,000',
    least: {
      days: 30,
      text: 'At least 30 days in jail, and a fine of at least $1,000.',
      cite: '75 Pa.C.S. § 6503(a.1)',
      url: at('75', '6503'),
    },
    url: at('75', '6503'),
    asks: [],
    notes: [OUTSIDE, ONE_A],
    ...DUS,
    nth: [6, Infinity],
  },
  {
    ...summary,
    key: 'suspended-dui-first',
    cite: '75 Pa.C.S. § 1543(b)(1)(i)',
    desc: 'Driving while suspended for DUI: first offense (summary offense)',
    most: { days: 60 },
    fine: '$500',
    least: {
      days: 60,
      flat: true,
      text: 'A $500 fine and 60 days in jail.',
      cite: '75 Pa.C.S. § 1543(b)(1)(i)',
      url: at('75', '1543'),
      more: [FLAT],
    },
    url: at('75', '1543'),
    asks: ['offenseDate'],
    notes: [
      OUTSIDE,
      dated(
        'a $500 fine and a flat 60 days',
        'a $500 fine, a minimum of at least 60 days and a maximum of 90 days.',
        `75 Pa.C.S. § 1543(b)(1)(i); ${LEE}`,
        ISADORE,
      ),
      ONE_B,
      {
        text: 'A second offense under (b)(1) is a summary offense with a $1,000 fine and 90 days. A third or later one is a third-degree misdemeanor.',
        cite: '75 Pa.C.S. § 1543(b)(1)(ii), (iii)',
        url: at('75', '1543'),
      },
    ],
    was: {
      until: FLAT_FROM,
      most: { days: 90 },
      least: {
        days: 60,
        text: 'A $500 fine, a minimum of at least 60 days in jail and a maximum of 90 days.',
        cite: `75 Pa.C.S. § 1543(b)(1)(i) (before Act 58 of 2025); ${LEE}`,
        url: ISADORE,
      },
      note: earlier(
        'The Superior Court read it to require a minimum of at least 60 days with a maximum of 90, as an exception to the rule that a minimum is at most half of the maximum.',
        LEE,
        ISADORE,
      ),
    },
    ...DUS_DUI,
    nth: [1, 1],
  },
  {
    ...summary,
    key: 'suspended-dui-second',
    cite: '75 Pa.C.S. § 1543(b)(1)(ii)',
    desc: 'Driving while suspended for DUI: second offense (summary offense)',
    most: { days: 90 },
    fine: '$1,000',
    least: {
      days: 90,
      flat: true,
      text: 'A $1,000 fine and 90 days in jail.',
      cite: '75 Pa.C.S. § 1543(b)(1)(ii)',
      url: at('75', '1543'),
      more: [FLAT],
    },
    url: at('75', '1543'),
    asks: ['offenseDate'],
    notes: [
      OUTSIDE,
      dated(
        'a $1,000 fine and a flat 90 days',
        'a $1,000 fine. The Superior Court held the jail term invalid because it had no maximum.',
        '75 Pa.C.S. § 1543(b)(1)(ii); Commonwealth v. Jackson, 271 A.3d 1286 (Pa. Super. 2022)',
        at('75', '1543'),
      ),
      ONE_B,
    ],
    was: {
      until: FLAT_FROM,
      most: { none: true },
      least: null,
      note: earlier(
        'The Superior Court held the jail term invalid because it had no maximum. That the fine stands alone follows from Eid, a decision on the next paragraph.',
        'Commonwealth v. Jackson, 271 A.3d 1286 (Pa. Super. 2022); Commonwealth v. Eid, 249 A.3d 1030 (Pa. 2021)',
        EID,
      ),
    },
    ...DUS_DUI,
    nth: [2, 2],
  },
  {
    ...summary,
    key: 'suspended-alcohol-first',
    cite: '75 Pa.C.S. § 1543(b)(1.1)(i)',
    desc: 'Driving while suspended for DUI: with alcohol of at least .02%, a controlled substance or a refused test, first offense (summary offense)',
    most: { days: 90 },
    fine: '$1,000',
    least: {
      days: 90,
      flat: true,
      text: 'A $1,000 fine and 90 days in jail.',
      cite: '75 Pa.C.S. § 1543(b)(1.1)(i)',
      url: at('75', '1543'),
      more: [FLAT],
    },
    url: at('75', '1543'),
    asks: ['offenseDate'],
    notes: [
      OUTSIDE,
      dated(
        'a $1,000 fine and a flat 90 days',
        'a $1,000 fine. The Supreme Court held the jail term invalid because it had no maximum.',
        '75 Pa.C.S. § 1543(b)(1.1)(i); Commonwealth v. Eid, 249 A.3d 1030 (Pa. 2021)',
        EID,
      ),
      ONE_B,
      {
        text: 'A second offense under (b)(1.1) is a third-degree misdemeanor, and a third or later one a first-degree misdemeanor.',
        cite: '75 Pa.C.S. § 1543(b)(1.1)(ii), (iii)',
        url: at('75', '1543'),
      },
    ],
    was: {
      until: FLAT_FROM,
      most: { none: true },
      least: null,
      note: earlier(
        'The Supreme Court held the jail term invalid because it had no maximum. The $1,000 fine remains.',
        'Commonwealth v. Eid, 249 A.3d 1030 (Pa. 2021)',
        EID,
      ),
    },
    ...DUS_DUI,
    nth: [1, 1],
  },
  {
    ...summary,
    key: 'reckless-driving',
    cite: '75 Pa.C.S. § 3736',
    desc: 'Reckless driving: willful or wanton disregard for safety (summary offense)',
    most: { none: true },
    fine: '$200',
    url: at('75', '3736'),
    asks: [],
    notes: [
      OUTSIDE,
      { ...NO_JAIL, key: true },
      {
        text: 'Reckless driving is driving in willful or wanton disregard for the safety of persons or property.',
        cite: '75 Pa.C.S. § 3736(a)',
        url: at('75', '3736'),
      },
    ],
    find: /reckless driv/,
  },
  {
    ...summary,
    key: 'careless-driving',
    cite: '75 Pa.C.S. § 3714(a)',
    desc: 'Careless driving: careless disregard for the safety of persons or property (summary offense)',
    most: { none: true },
    fine: '$25',
    url: at('75', '3714'),
    asks: [],
    notes: [
      OUTSIDE,
      { ...NO_JAIL, key: true },
      {
        key: true,
        text: 'If the violation unintentionally caused a death, the fine is $500 and the license is suspended for six months. If it unintentionally caused serious bodily injury, the fine is $250 and the suspension is three months. Each has a line of its own here.',
        cite: '75 Pa.C.S. §§ 1532(b)(1), (5), 3714(b), (c)',
        url: at('75', '3714'),
      },
      {
        text: 'The $25 is the fine for a violation of the Vehicle Code that has no other penalty. Costs come on top of it.',
        cite: '75 Pa.C.S. § 6502(a)',
        url: at('75', '6502'),
      },
      CARELESS,
    ],
    find: CARELESSLY,
  },
  ...[
    ['death', '(b)', 'a death', '$500', 'homicide by vehicle, § 3732, needs recklessness or gross negligence'],
    [
      'injury',
      '(c)',
      'serious bodily injury',
      '$250',
      'aggravated assault by vehicle, § 3732.1, needs recklessness or gross negligence',
    ],
  ].map(([key, para, what, fine, other]) => ({
    ...summary,
    key: 'careless-driving-' + key,
    cite: '75 Pa.C.S. § 3714' + para,
    desc: `Careless driving: unintentionally caused ${what} (summary offense)`,
    most: { none: true },
    fine,
    url: at('75', '3714'),
    asks: [],
    notes: [
      OUTSIDE,
      { ...NO_JAIL, key: true },
      CARELESS,
      {
        text: `The harm has to be a result of the violation and unintended. A charge of ${other}.`,
        cite: `75 Pa.C.S. §§ 3714${para}, ${key === 'death' ? '3732' : '3732.1'}(a)`,
        url: at('75', key === 'death' ? '3732' : '3732.1'),
      },
    ],
    find: CARELESSLY,
  })),
  {
    ...summary,
    key: 'open-container',
    cite: '75 Pa.C.S. § 3809(a)',
    desc: 'Open container: an open alcoholic drink, or drinking alcohol or using a controlled substance, in a vehicle on a highway (summary offense)',
    most: { none: true },
    fine: '$25',
    url: at('75', '3809'),
    asks: [],
    notes: [
      OUTSIDE,
      { ...NO_JAIL, key: true },
      {
        key: true,
        text: 'It reaches the driver and any occupant. It leaves out a passenger in the passenger area of a vehicle used mainly to carry people for pay, such as a bus, taxi or limousine, and a person in the living quarters of a house coach or house trailer.',
        cite: '75 Pa.C.S. § 3809(a), (b)',
        url: at('75', '3809'),
      },
      {
        text: 'It stands in the chapter on DUI, but it is no DUI. The list for habitual offenders leaves § 3809 out by name, and the schedule of points does not name it. Check a DUI charge from the same stop on its own.',
        cite: '75 Pa.C.S. §§ 1535(a), 1542(b)(1.1), 3806(a)',
        url: at('75', '1542'),
      },
      {
        text: 'The $25 is the fine for a violation of the Vehicle Code that has no other penalty. Costs come on top of it.',
        cite: '75 Pa.C.S. § 6502(a)',
        url: at('75', '6502'),
      },
    ],
    find: OPENED,
    named: OPENED,
  },
  ...[
    [
      'terms',
      '(a)',
      'Unlawful towing: no public address, registration, or posted name, fees and hours',
      'Up to $750 for each violation',
      'Up to $1,500',
    ],
    [
      'scene',
      '(b)',
      'Unlawful towing: at a crash, with no written notice, without being summoned, or with a signature as a condition',
      'Up to $2,500',
      'Up to $5,000',
    ],
    [
      'keeping',
      '(c)',
      'Unlawful towing: refusing release, an itemized bill, a form of payment or an inspection, or fees not posted',
      'Up to $2,500',
      'Up to $5,000',
    ],
  ].flatMap(([key, para, words, once, again]) =>
    [
      ['first', 'first violation', once, [1, 1]],
      ['repeat', 'second or later violation', again, [2, Infinity]],
    ].map(([step, which, fine, nth]) => ({
      key: `towing-${key}-${step}`,
      cite: '18 Pa.C.S. § 7332' + para,
      desc: `${words} (${which})`,
      cls: '',
      ogs: '',
      pog: '',
      most: { words: 'The statute names no jail term' },
      fine,
      url: at('18', '7332'),
      asks: [],
      from: '12/17/2026',
      fineOnly: true,
      notes: [...TOWED, ...(para !== '(a)' && step === 'repeat' ? [IMPOUND] : [])],
      find: TOWING,
      named: TOWING,
      nth,
    })),
  ),
  {
    key: 'pfa-contempt',
    cite: '23 Pa.C.S. § 6114',
    desc: 'Indirect criminal contempt: violation of a protection from abuse order',
    cls: 'Contempt',
    ogs: '',
    pog: '',
    most: { months: 6 },
    fine: '$300 to $1,000',
    url: at('23', '6114'),
    asks: [],
    notes: CONTEMPT,
    find: new RegExp(
      String.raw`\bcontempt\b|\bicc\b|\b(?:violat|br[eo]ak|broke|breach)\w*\b.*\b${AN_ORDER}\b|\b${AN_ORDER}\b.*\b(?:violat|breach)\w*|^\s*(?:an? |the )?${AN_ORDER}\s*$`,
    ),
    named: new RegExp(
      String.raw`\bcontempt\b|\bicc\b|\bviolat\w* (?:of )?(?:an? |the )?${AN_ORDER}\b|\b${AN_ORDER} violat\w*`,
    ),
  },
];

/* ---- as entries of the index ---- */
const PREFIX = 'own:',
  split = cite => {
    const m = /^(\d+)\s.*?§§?\s*(\S+)/.exec(cite);
    return { title: m[1], key: m[2] };
  };
const entryOf = l => ({
  id: PREFIX + l.key,
  own: l.key,
  src: 'own',
  page: 0,
  cite: l.cite,
  star: 0,
  desc: l.desc,
  cls: l.cls,
  ogs: l.ogs,
  pog: l.pog,
  me: '',
  errata: 0,
  eff: l.from || '',
  act: '',
  note: null,
  group: '',
  parent: null,
  removed: 0,
  ...split(l.cite),
  grade: l.cls === 'Summary' ? 'summary' : l.cls.toLowerCase(),
  asks: l.asks,
  notes: l.notes,
  ...(l.answered && { answered: true }),
  ...(l.ordinary && { ordinary: true }),
  ...(l.fineOnly && { fineOnly: true }),
});
const BY = new Map(LINES.map(l => [PREFIX + l.key, l])),
  ENTRY = new Map(LINES.map(l => [PREFIX + l.key, entryOf(l)]));
export const isOwn = id => typeof id === 'string' && id.startsWith(PREFIX);
export const ownId = key => PREFIX + key;
/* Every line of this file. */
export const ownLines = () => [...ENTRY.values()];
/* A key that no line has: a case saved by another version of the app. It opens, shows no figure and says why. */
const lost = id => ({
  ...entryOf({
    key: id.slice(PREFIX.length),
    cite: '0 § 0',
    desc: 'Offense not in this version of the app',
    cls: '',
    ogs: '',
    pog: '',
  }),
  cite: 'Unknown offense',
  title: '',
  key: '',
  asks: [],
  notes: [
    {
      key: true,
      text: 'This case was saved with an offense that this version of the app does not have. Choose the offense again.',
      cite: '',
    },
  ],
  lost: true,
});
export const ownEntry = id => ENTRY.get(id) || lost(id);
export const ownKnown = id => ENTRY.has(id);
/* The way a charge names a line, listed or own. */
export const specOf = id => (isOwn(id) ? { own: id.slice(PREFIX.length) } : { offense: id });
export const idOf = spec =>
  spec.own !== undefined && spec.own !== null
    ? PREFIX + spec.own
    : spec.offense !== undefined && spec.offense !== null
    ? spec.offense
    : null;
/* The lines to offer beside a list: a line with a score of its own gives way once the Commission lists its section. A summary offense has no guideline line to give way to. */
const sectionOf = cite => String(cite).replace(/(§§?\s*[\d.-]*\d).*$/, '$1');
export const offered = list => {
  const listed = new Set(list.filter(x => !x.removed).map(x => sectionOf(x.cite)));
  return ownLines().filter(e => !e.answered && (e.cls === 'Summary' || !listed.has(sectionOf(e.cite))));
};

/* ---- in a search ---- */
const parts = key => [key.split('(')[0], ...(key.match(/\([^()]*\)/g) || [])],
  begins = (long, short) => short.every((p, i) => long[i] === p),
  ORDINAL = [
    /\b(?:1st|first)\b(?!\s+degree)/,
    /\b(?:2nd|second)\b(?!\s+degree)/,
    /\b(?:3rd|third)\b(?!\s+degree)/,
    /\b(?:4th|fourth)\b/,
    /\b(?:5th|fifth)\b/,
    /\b(?:6th|sixth)\b/,
  ],
  /* “Under $200” can still be under $150, so only an amount that is not “under” rules a line out. */
  AMOUNT = /(\bunder|\bbelow|\bless than|<)?\s*\$\s*(\d[\d,]*(?:\.\d+)?)/;
/* The own lines that a search means.
 *   said: the search in lower case, each way it was read
 *   cite: { title, key } where it names a section
 *   grade: { grade, prefix } where it names a grade
 * Returns { list, first, whole }. first: they belong before any listed line. whole: the search named a subsection that no line has, so these are the lines of its section. */
export function ownHits(said, cite, grade, list = ownLines()) {
  const n = ORDINAL.findIndex(re => said.some(s => re.test(s))) + 1,
    later = said.some(s => /\b(?:subsequent|repeat|later)\b/.test(s)),
    typed = said.map(s => AMOUNT.exec(s)).find(Boolean),
    amount = typed && !typed[1] ? Number(typed[2].replace(/,/g, '')) : null,
    named = said.some(s => /\bsummar(?:y|ies)\b/.test(s));
  const fits = e => {
    const l = BY.get(e.id);
    return (
      !(l.nth && n && (n < l.nth[0] || n > l.nth[1])) &&
      !(l.nth && !n && later && l.nth[1] < 2) &&
      !(l.under && amount !== null && amount >= l.under) &&
      !(named && e.cls !== 'Summary') &&
      !(grade && (grade.grade ? e.grade !== grade.grade : e.grade[0] !== grade.prefix))
    );
  };
  const rank = e => {
      const l = BY.get(e.id);
      return (l.closer && said.some(s => l.closer.test(s)) ? 0 : LINES.length) + LINES.indexOf(l);
    },
    out = (l, more) => ({
      list: l.filter(fits).sort((a, b) => rank(a) - rank(b)),
      first: false,
      whole: false,
      ...more,
    });
  if (cite) {
    const asked = parts(cite.key),
      here = list.filter(e => (!cite.title || e.title === cite.title) && parts(e.key)[0] === asked[0]),
      at = here.filter(e => begins(parts(e.key), asked)),
      over = here.filter(e => begins(asked, parts(e.key))),
      wide = here.filter(e => BY.get(e.id).within && begins(asked, parts(BY.get(e.id).within)));
    return at.length || over.length
      ? out(at.length ? at : over, { first: asked.length > 1 })
      : wide.length
      ? out(wide)
      : out(here, { whole: true });
  }
  const only = named && said.some(s => /^summar(?:y|ies)(?:\s+(?:offen[cs]es?|charges?|citations?))?$/.test(s.trim()));
  return out(
    list.filter(e => only || said.some(s => BY.get(e.id).find.test(s))),
    { first: list.some(e => BY.get(e.id).named && said.some(s => BY.get(e.id).named.test(s))) },
  );
}

/* ---- its figures ---- */
export const NO_JAIL_TERM = 'No jail term';
const plural = (n, u) => `${n} ${u}${n === 1 ? '' : 's'}`;
/* A maximum in the words of limits.js. */
export function limitFor(most) {
  if (most.none)
    return {
      months: 0,
      term: { y: 0, m: 0, d: 0, h: 0 },
      plain: 'no jail term',
      adjective: '',
      other: null,
      none: true,
    };
  if (most.life) return { life: true, months: null, plain: 'life' };
  if (most.words)
    return { months: null, unknown: true, why: 'This app does not grade this offense, so no maximum is shown.' };
  const [n, unit] = most.years ? [most.years, 'year'] : most.months ? [most.months, 'month'] : [most.days, 'day'],
    term = { y: 0, m: 0, d: 0, h: 0, [unit[0]]: n };
  return {
    months: { year: n * 12, month: n, day: n / 30 }[unit],
    term,
    plain: plural(n, unit),
    adjective: `${n}-${unit}`,
    other: null,
  };
}
export const mostWords = most =>
  most.words || (most.none ? NO_JAIL_TERM : most.life ? 'Life imprisonment' : 'Up to ' + limitFor(most).plain);
export const termOf = days => ({ y: 0, m: 0, d: days, h: 0 });
/* The day a charge's own date falls on: before the change, on or after it, or not known. */
const sideOf = (l, date) => (!l.was || !date ? '' : date < l.was.until ? 'before' : 'after');
/* What one of these lines sets for a charge, by the day of the offense: { most, fine, least, notes, side, was }. was: the figures that would apply instead if the day, still blank, was before the change. */
export function figuresOf(id, facts) {
  const l = BY.get(id);
  if (!l) return null;
  const side = sideOf(l, facts && facts.offenseDate),
    now = { most: l.most, fine: l.fine, least: l.least || null },
    was = l.was && { most: l.was.most, fine: l.was.fine || l.fine, least: l.was.least };
  return {
    ...(side === 'before' ? was : now),
    side,
    was: l.was && !side ? was : null,
    until: l.was ? FLAT_DAY : '',
    cite: l.cite,
    url: l.url,
    notes: [...l.notes.filter(n => !n.dated || !side), ...(side === 'before' ? [l.was.note] : [])],
  };
}

/* ---- clearer words for listed lines ---- */
/* The Commission shortens some descriptions until they say something else. Its words stay in the listing and on the charge, under “Printed there as.” These are shown and searched instead. Each names the line by its citation and its printed words, so a changed list never gets the wrong ones. */
const ORDER =
    '24 hours or less, with good cause, under a valid Pennsylvania custody order that gives the person partial custody or visitation, by a Pennsylvania resident who does not take the child out of Pennsylvania',
  HARM = ' (meant to cause substantial harm or serious inconvenience, or continued after a warning or request to stop)';
export const CLEAR = [
  {
    cite: '18 Pa.C.S. § 2904(a)',
    printed: /reckless disregard$/,
    words:
      'Interference with custody of children: by someone who is not a parent or in a parent’s place, and who knew of or recklessly disregarded serious alarm for the child’s safety',
  },
  {
    cite: '18 Pa.C.S. § 2904(a)',
    printed: /custody of children \(parent\/guardian\)$/,
    words: 'Interference with custody of children by a parent or guardian',
  },
  {
    cite: '18 Pa.C.S. § 2904(a)',
    printed: /custody of children$/,
    words: 'Interference with custody of children',
  },
  {
    cite: '18 Pa.C.S. § 2904(a)',
    printed: /good cause\/time <24 hrs\. \(parent\/guardian\)$/,
    words: `Interference with custody of children by a parent or guardian: ${ORDER}`,
  },
  {
    cite: '18 Pa.C.S. § 2904(a)',
    printed: /good cause\/time <24 hrs\.$/,
    words: `Interference with custody of children: ${ORDER}`,
  },
  {
    cite: '18 Pa.C.S. § 5503(a)(1)',
    printed: /frightening\/threatening/,
    words: 'Disorderly conduct: fighting, threatening, or violent or tumultuous behavior' + HARM,
  },
  {
    cite: '18 Pa.C.S. § 5503(a)(2)',
    printed: /unreasonable noise/,
    words: 'Disorderly conduct: unreasonable noise' + HARM,
  },
  {
    cite: '18 Pa.C.S. § 5503(a)(3)',
    printed: /obscene language/,
    words: 'Disorderly conduct: obscene language or an obscene gesture' + HARM,
  },
  {
    cite: '18 Pa.C.S. § 5503(a)(4)',
    printed: /hazardous condition/,
    words: 'Disorderly conduct: a hazardous or physically offensive condition with no legitimate purpose' + HARM,
  },
];
export const clearOf = e => (CLEAR.find(c => c.cite === e.cite && c.printed.test(e.desc)) || {}).words || '';
