/* Worked examples for a reviewer. Every fact is made up. tools/site.mjs runs each one through the app's own code and prints what the app says.
   find: the words typed in the app's search. The first result has to be the line that cite and desc describe, or the build stops.
   facts, on a charge: the answers set in the app for that charge.
   history: the answers about earlier convictions. An example that says “no record” has to answer them with no, or the app leaves every repeat-offender result open.
   dates: the day of the offense, where the answer turns on it. An earlier DUI matter is entered as the app stores it, and the page tells the reader each answer.
   oneEvent: every charge came from one drive or crash, as the facts say.
   look: where a reader can check the answer. It is not a claim that the answer is right. The build stops if the app names none of these sections for the case.
   unnamed: sections in look that the app leaves out for the case, listed here so that a slip is still caught.
   more: a further line of Markdown for the top of the page. */
const nurse = { licensed: true, boards: ['nursing'] },
  clean = { violent: 'none', sexual: 'none', older: 'none', dui: 'none' };
/* Two sections that change in November 2027. The builders add this wherever one of them is named. */
export const ACT36 = {
  names: /\b(1556|3805)\b/,
  text: '**Law that changes in 2027:** use 75 Pa.C.S. §§ 1556 and 3805 as they stand until November 20, 2027. The General Assembly’s pages may already show the later law: § 1556 repealed, and an interlock term of one year or 18 months in § 3805(e.1). The text in force is printed in [Act 36 of 2026](https://www.legis.state.pa.us/WU01/LI/LI/US/HTM/2026/0/0036..HTM), in § 5 for § 1556 and in § 8 for § 3805, with the old words in brackets. § 12 sets the dates.',
};
export default [
  {
    id: 'dui-first',
    title: 'First DUI, general impairment',
    facts: 'A driver with no record. No crash, no child in the car, no refusal of a test.',
    prs: '0',
    history: clean,
    charges: [{ find: 'dui 1st offense general impairment', cite: '3802(a)(1)', desc: /^DUI-general.*\(1st off\)$/ }],
    look: '75 Pa.C.S. §§ 3803 and 3804(a)(1) for the grade, the six months of probation and the fine. 204 Pa. Code § 303a.14 for the range. 75 Pa.C.S. § 3804(e)(2) for the license.',
  },
  {
    id: 'dui-second',
    title: 'Second DUI, highest rate, commercial driver',
    facts:
      'A second offense within ten years, with a blood alcohol level of 0.16 or more: March 2, 2019, with a conviction and a sentence on September 10, 2019, and now August 12, 2026. The driver held a commercial license at the time of both offenses and was in a private car each time.',
    prs: '0',
    profile: { cdl: true },
    dates: { offense: '2026-08-12' },
    history: {
      dui: 'some',
      list: [
        {
          id: 'first',
          kind: 'dui',
          what: 'dui',
          state: 'pa',
          offense: '2019-03-02',
          convicted: '2019-09-10',
          sentenced: '2019-09-10',
          lowest: 'no',
          commercial: 'yes',
          seen: 'yes',
        },
      ],
    },
    charges: [{ find: 'dui 2nd offense highest', cite: '3802(c)', desc: /2nd off\)$/, facts: { commercial: 'yes' } }],
    look: '75 Pa.C.S. §§ 3803(b)(4) and 3804(c)(2) for the grade, the 90 days and the fine. 75 Pa.C.S. §§ 3804(e) and 3805 for the license and the interlock. 75 Pa.C.S. § 1611(a) and (c) for the lifetime loss of commercial and school-vehicle driving after two separate incidents, each as a commercial driver. 204 Pa. Code § 303a.4(b)(4) for leaving the first DUI out of the prior record score.',
    more: 'Confirm the license, the permit or the vehicle on each of the two days, that the incidents were separate, and what PennDOT recorded for each. If only the second one qualifies, the loss is one year on these facts. An ARD can count, and an older offense in a private car needs its own check. No return date is promised.',
  },
  {
    id: 'marijuana',
    title: 'A small amount of marijuana, noncitizen',
    facts: 'Under 30 grams for personal use. The defendant is not a U.S. citizen and has no record.',
    prs: '0',
    history: clean,
    profile: { noncitizen: true },
    charges: [{ find: 'marijuana personal use', cite: '780-113(a)(31)(i)', desc: /personal use/ }],
    look: '35 P.S. § 780-113(g) for the 30 days and the fine. 8 U.S.C. § 1227(a)(2)(B)(i) for the one-time 30-gram exception. 75 Pa.C.S. § 1532(c) for the driver’s license: is the app right that this offense no longer suspends it?',
    unnamed: ['1532'],
  },
  {
    id: 'retail-theft',
    title: 'Third retail theft, licensed nurse',
    facts:
      'A third retail theft, graded a third-degree felony whatever the value. The defendant is a registered nurse with a prior record score of 1.',
    prs: '1',
    profile: nurse,
    charges: [{ find: 'retail theft 3rd offense', cite: '3929(a)(1)', desc: /3rd/ }],
    look: '18 Pa.C.S. § 3929(b)(1)(iv) for the grade, and (b.1) for which earlier cases count toward a third. 49 Pa. Code § 43b.438 for the State Board of Nursing’s schedule. 42 U.S.C. § 1320a-7 for exclusion from Medicare and Medicaid.',
  },
  {
    id: 'theft-noncitizen',
    title: 'Theft of $8,000, noncitizen bank employee',
    facts:
      'Theft by unlawful taking of $8,000 from an employer. The defendant is not a U.S. citizen, works in a bank and has no record.',
    prs: '0',
    history: clean,
    profile: { noncitizen: true, licensed: true, boards: ['job:banking'] },
    charges: [{ find: 'theft $8,000', cite: '3921(a)', desc: /2,000-\$25,000/ }],
    look: '18 Pa.C.S. § 3903 for the grade. 8 U.S.C. § 1101(a)(43)(G) for immigration, where the sentence imposed decides. 12 U.S.C. § 1829 for the bank.',
    unnamed: ['3903'],
  },
  {
    id: 'domestic-assault',
    title: 'Simple assault on a spouse, gun owner in a custody case',
    facts: 'Bodily injury to a spouse, with no weapon. The defendant owns guns, has a custody case and has no record.',
    prs: '0',
    history: clean,
    profile: { gun: true, family: true },
    charges: [{ find: 'simple assault', cite: '2701(a)(1)', desc: /attempt\/cause BI$/, facts: { dv: 'admitted' } }],
    look: '204 Pa. Code § 303a.3(b)(5)(iv) for the two added points. 18 U.S.C. §§ 921(a)(33) and 922(g)(9) and 18 Pa.C.S. § 6105(c)(9) for the gun bans. 23 Pa.C.S. § 5329 for custody. The score counts any family or household member, and that covers relatives who are not on the federal list. So the app does not take that answer for the gun bans. It leaves both at Depends and says which relationships count. Here the victim is a spouse, so both bans would apply, if the federal conditions on counsel and jury trial were met.',
  },
  {
    id: 'threats-teacher',
    title: 'Terroristic threats, public school teacher',
    facts:
      'A threat to one person, not aimed at a school, that diverted no one in a building from normal operations, so it is a first-degree misdemeanor (18 Pa.C.S. § 2706(d)). The defendant teaches in a public school and has no record.',
    prs: '0',
    history: clean,
    profile: { children: true },
    charges: [
      {
        find: 'terroristic threats m1',
        cite: '2706(a)(1)',
        desc: /intent to terrorize$/,
        facts: { diverted: 'no', schoolTarget: 'no' },
      },
    ],
    look: '204 Pa. Code § 303a.11(a) for score 7, which is the omnibus score for this grade, and § 303a.4(a)(3)(iii)(B)(I) for prior offense group 3. 24 P.S. § 1-111(f.1) for the bar on school work, and (j)(4) for the written notice a school employee owes within 72 hours of an arrest or conviction. 24 P.S. § 2070.9b for the teaching certificate. Then whether each school and child care rule names section 2706.',
  },
  {
    id: 'fentanyl-school',
    title: 'Fentanyl with intent to deliver, in a school zone',
    facts:
      'Five grams of fentanyl, weighed as the whole mixture, within 250 feet of a school. No earlier drug conviction, which does not by itself make the prior record score 2. That score is given. The defendant is not a U.S. citizen.',
    prs: '2',
    profile: { noncitizen: true },
    charges: [
      {
        find: 'pwid fentanyl 5 grams',
        cite: '780-113(a)(30)',
        desc: /fentanyl.*\(1-<10 g\)$/,
        facts: { school: 'admitted' },
      },
    ],
    look: '204 Pa. Code § 303a.3(b)(5)(ii) for the added point. 35 P.S. § 780-113(f)(1) for the maximum. 18 Pa.C.S. §§ 6317 and 7508 still print mandatory minimums: is the app right that none applies after Commonwealth v. Hopkins, 117 A.3d 247 (Pa. 2015), and Commonwealth v. Vargas, 108 A.3d 858 (Pa. Super. 2014) (en banc)? 8 U.S.C. § 1101(a)(43)(B) for immigration. 61 Pa.C.S. § 4103 for the drug and the weight behind RRRI and the State Drug Treatment Program.',
    unnamed: ['6317'],
    more: 'Five grams is under the 10 grams at which fentanyl is a trafficking bar for an RRRI minimum and the State Drug Treatment Program. For carfentanil the bar starts at 1 gram, so check the lab report. This settles only the amount. Every other condition of either program is a separate question.',
  },
  {
    id: 'cocaine',
    title: 'Cocaine with intent to deliver, public housing',
    facts:
      'Three grams of cocaine. No earlier drug conviction. The defendant lives in public housing, receives benefits and has a prior record score of 1.',
    prs: '1',
    profile: { housing: true },
    charges: [{ find: 'pwid cocaine 3 grams', cite: '780-113(a)(30)', desc: /cocaine \(2-<5 g\)$/ }],
    look: '35 P.S. § 780-113(f)(1.1) for the maximum and the fine. 18 Pa.C.S. § 7508 still prints a mandatory minimum: is the app right that it no longer applies after Commonwealth v. Vargas, 108 A.3d 858 (Pa. Super. 2014) (en banc)? 42 U.S.C. § 13661 and 24 CFR § 982.553 for housing, and 21 U.S.C. § 862a for benefits.',
  },
  {
    id: 'carry',
    title: 'Carrying a loaded firearm without a license',
    facts:
      'A loaded pistol in a car. The defendant could not have been issued a license, owns other guns and has no record.',
    prs: '0',
    history: clean,
    profile: { gun: true },
    charges: [{ find: 'firearm without a license', cite: '6106(a)(1)', desc: /ineligible \(loaded/ }],
    look: '18 Pa.C.S. § 6106(a)(1) for the grade. 204 Pa. Code § 303a.9 for score 13. 18 Pa.C.S. §§ 6105(b) and 6109 and 18 U.S.C. § 922(g)(1) for the gun bans and the license to carry.',
  },
  {
    id: 'burglary-attempt',
    title: 'Attempted burglary of an occupied home',
    facts: 'An attempt, with a prior record score of 3.',
    prs: '3',
    charges: [
      {
        find: '3502(a)(1)(ii)',
        cite: '3502(a)(1)(ii)',
        desc: /person present$/,
        facts: { inchoate: true },
      },
    ],
    look: '18 Pa.C.S. § 905(a) and 204 Pa. Code § 303a.3(a)(3)(i)(A) for one point less. 42 Pa.C.S. § 9714 for a second strike.',
  },
  {
    id: 'indecent-assault',
    title: 'Indecent assault, complainant under 13',
    facts:
      'A first offense with none of the facts in 18 Pa.C.S. § 3126(b)(3) that make it a felony, so it is a first-degree misdemeanor. The defendant works with children and has no record.',
    prs: '0',
    history: clean,
    profile: { children: true },
    charges: [{ find: 'indecent assault under 13', cite: '3126(a)(7)', desc: /victim <13 yrs\.$/ }],
    look: '18 Pa.C.S. § 3126(b)(3) for the grade. 42 Pa.C.S. §§ 9799.14(d) and 9799.15 for the tier and the length of registration, § 9718.5 for added probation and § 9799.24 for the assessment.',
  },
  {
    id: 'homicide-by-vehicle',
    title: 'Homicide by vehicle while DUI',
    facts: 'A death in a crash, no earlier DUI and no record. The DUI is charged too, at the highest rate.',
    prs: '0',
    history: clean,
    oneEvent: true,
    charges: [
      { find: 'homicide by vehicle while dui', cite: '3735(a)(1)(i)', desc: /while DUI$/ },
      { find: 'dui 1st offense highest', cite: '3802(c)', desc: /1st off\)$/ },
    ],
    look: '75 Pa.C.S. § 3735(a)(2) for the three-year minimum. Commonwealth v. Tanner, 61 A.3d 1043 (Pa. Super. 2013), for the merger of the DUI. 75 Pa.C.S. §§ 1532(a.1) and 3804(e) for the suspensions and how they add up. 75 Pa.C.S. § 1556(d)(7) for the bar on a limited license.',
  },
  {
    id: 'three-counts',
    title: 'Three counts, licensed nurse who owns firearms',
    facts:
      'Aggravated assault with a deadly weapon used, a loaded firearm carried by a person barred from having one because of an earlier listed felony, and a second DUI at the highest rate. The prior record score is 2.',
    prs: '2',
    profile: { ...nurse, gun: true },
    charges: [
      { find: '2702(a)(1)', cite: '2702(a)(1)', desc: /cause SBI$/, facts: { dw: 'used', dwBasis: 'admitted' } },
      {
        find: 'persons not to possess within reach',
        cite: '6105(a)(1)',
        desc: /\(loaded\/ammo available\) \(\(a\.1\)\(1\)\) \(possession\/control of firearm or within reach\)$/,
      },
      { find: 'dui 2nd offense highest', cite: '3802(c)', desc: /2nd off\)$/ },
    ],
    look: '204 Pa. Code § 303a.3(b)(5)(i) for the three added points. 18 Pa.C.S. § 6105(a.1)(1.1) for the grade of charge 2. 75 Pa.C.S. §§ 3803 and 3804(c)(2) for charge 3. 18 Pa.C.S. § 6105(b) and 18 U.S.C. § 922(g)(1) for the gun bans. 63 Pa.C.S. § 3113(e) and 49 Pa. Code § 43b.404(c) for the nursing license. Then add up the totals both ways.',
    more: '**The same charges elsewhere:** [the screens page](@/review/screens/#case) follows these three charges with no weapon used on charge 1, so its figures are lower.',
  },
  {
    id: 'murder',
    title: 'Third-degree murder, no record',
    facts: 'Third-degree murder of an adult, not in the course of another felony.',
    prs: '0',
    history: clean,
    charges: [{ find: 'third degree murder', cite: '2502(c)', desc: /^Murder-3rd degree$/ }],
    look: '18 Pa.C.S. § 1102(d) for the 40 years and 204 Pa. Code § 303a.14 for the range at score G1.',
  },
  {
    id: 'offer',
    title: 'As charged against an offer',
    facts:
      'Charged with aggravated assault with a deadly weapon and with reckless endangerment, from one attack in which the weapon was used. The offer is one count of simple assault, and the court still finds that the weapon was used. The defendant is a noncitizen nurse who owns guns, with a prior record score of 1.',
    prs: '1',
    profile: { ...nurse, noncitizen: true, gun: true },
    charges: [
      { find: '2702(a)(4)', cite: '2702(a)(4)', desc: /cause BI w\/deadly weapon$/ },
      { find: 'reap', cite: '2705', desc: /Recklessly endangering/, facts: { dw: 'used', dwBasis: 'admitted' } },
    ],
    offer: [
      {
        find: 'simple assault',
        cite: '2701(a)(1)',
        desc: /attempt\/cause BI$/,
        facts: { dw: 'used', dwBasis: 'admitted' },
      },
    ],
    look: '204 Pa. Code § 303a.3(b)(5)(i) for the weapon points: they are added on §§ 2705 and 2701(a)(1), and not on § 2702(a)(4). 18 Pa.C.S. § 6105(b) and (c) and 18 U.S.C. § 922(g)(1) for the gun bans. 8 U.S.C. §§ 1101(a)(43)(F) and 1227(a)(2) for immigration. 18 Pa.C.S. §§ 9122.1 and 9122.3 for sealing. Then judge whether the app is right about what the offer ends, what it only makes less likely, and what a plea to a different charge does not end.',
  },
];
