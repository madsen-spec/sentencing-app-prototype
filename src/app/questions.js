/* The questions whose answers decide which rule reaches a charge, or how far. The score has its own (factsFor in model.js).
 *
 * Every question starts with no answer. A blank is never read as “no”: the results that the answer would decide between stay side by side until it is given.
 * COUNT holds the ones about one charge. The answer is kept with that charge, in its facts, under the same name.
 *   kind: 'choice' with options, 'age' in whole years, 'months', 'date', 'money' in dollars, 'hours', 'level' for an alcohol level such as .159
 */
import { DRUG_COUNT, REMOVAL_COUNT, WORK_COUNT } from './asks.js';
import { apartAsked } from '../engine/grading.mjs';
import { COUNTIES, ELSEWHERE } from '../engine/risks.mjs';
export const UNKNOWN = ['', 'Not known'];
export const YESNO = [['yes', 'Yes'], ['no', 'No'], UNKNOWN];
export const COUNT = {
  ...WORK_COUNT,
  ...DRUG_COUNT,
  ...REMOVAL_COUNT,
  victimAge: {
    kind: 'age',
    label: 'Victim’s age on the day of the offense',
    why: 'Under 13, 13 to 15 and over 60 can each bring a minimum of their own. The statutes do not say on what day age is measured. This app uses the day of the offense.',
    cite: '42 Pa.C.S. §§ 9717(a), 9718(a)',
  },
  defendantAge: {
    kind: 'age',
    label: 'Defendant’s age on the day of the offense',
    why: 'The minimum for an older victim reaches a person under 60. The federal bar on bank work can end sooner for a person who was 21 or younger.',
    cite: '42 Pa.C.S. § 9717(a); 12 U.S.C. § 1829(c)(1)(B)',
  },
  victimOfficer: {
    kind: 'choice',
    options: YESNO,
    label: 'Is the victim a police officer?',
    why: 'The minimum for an older victim leaves police officers out.',
    cite: '42 Pa.C.S. § 9717(a)',
  },
  custodian: {
    kind: 'choice',
    options: [['parent', 'Parent or guardian'], ['other', 'Other lawful custodian'], ['none', 'Neither'], UNKNOWN],
    label: 'What is the defendant to the child?',
    why: 'Registration, and the repeat-offender minimum that rests on it, leave out the child’s parent, guardian or other lawful custodian. For interference with custody it also bears on the grade.',
    cite: '42 Pa.C.S. § 9799.14(b)(3); 18 Pa.C.S. § 2904(c)(1)',
  },
  servitude: {
    kind: 'choice',
    options: [['sexual', 'Yes'], ['labor', 'No'], UNKNOWN],
    label: 'Does the case involve sexual servitude?',
    why: 'This offense is on the registration list only as it relates to sexual servitude.',
    cite: '42 Pa.C.S. § 9799.14(c)(1.4)',
  },
  diverted: {
    kind: 'choice',
    options: YESNO,
    label: 'Did the threat divert people from their normal or customary operations?',
    why: 'If it did so to the people in the building, place of assembly or facility of public transportation, the offense is a third-degree felony. Otherwise it is a first-degree misdemeanor. Whether the target was a school or college is a separate question about the score.',
    cite: '18 Pa.C.S. § 2706(d)',
  },
  /* What this charge's prior record score has to leave out (engine/prior.mjs). */
  outDui: {
    kind: 'choice',
    options: YESNO,
    label: 'Does this score leave out every earlier DUI conviction?',
    why: 'An earlier DUI conviction is not scored on a DUI charge. It can still count on the other charges.',
    cite: '204 Pa. Code § 303a.4(b)(4)(ii)',
  },
  outRaiser: {
    kind: 'choice',
    options: YESNO,
    label: 'Does this score leave out the conviction that raised this charge?',
    why: 'An earlier offense that raised the grade or maximum of a charge is not scored on that charge.',
    /* On a repeat drug offense, whose maximum § 780-115 doubles (prior.mjs, isDoubled). */
    doubled: {
      why: 'An earlier offense that raised the grade or maximum of a charge is not scored on that charge. Whether that holds for a repeat drug offense under 35 P.S. § 780-115 is an open question.',
    },
    cite: '204 Pa. Code § 303a.4(b)(4)(i)',
  },
  outBan: {
    kind: 'choice',
    options: YESNO,
    label: 'Does this score leave out the conviction that creates the firearm ban?',
    why: 'Whether it can be counted on this charge is an open question.',
    cite: '204 Pa. Code § 303a.4(b)(4)(i)',
  },
  offenseDate: {
    kind: 'date',
    label: 'Day of this offense',
    why: 'Only where it differs from the date for the whole case.',
    cite: '',
  },
  alarm: {
    kind: 'choice',
    options: YESNO,
    label: 'Did the person know of, or recklessly disregard, serious alarm for the child’s safety?',
    why: 'With a person who is not in a parent’s place, this makes the offense a second-degree felony.',
    cite: '18 Pa.C.S. § 2904(c)(1)',
  },
  custodyHours: {
    kind: 'hours',
    label: 'Hours the child was kept',
    why: 'Exactly 24 hours still counts for the lower grade. Any longer time does not.',
    cite: '18 Pa.C.S. § 2904(c)(2)',
  },
  goodCause: {
    kind: 'choice',
    options: YESNO,
    label: 'Was there good cause?',
    why: 'One of the conditions for the lower grade.',
    cite: '18 Pa.C.S. § 2904(c)(2)',
  },
  paOrder: {
    kind: 'choice',
    options: YESNO,
    label: 'Did a valid custody order of a Pennsylvania court cover the child?',
    why: 'One of the conditions for the lower grade.',
    cite: '18 Pa.C.S. § 2904(c)(2)',
  },
  paCustody: {
    kind: 'choice',
    options: YESNO,
    label: 'Did that order give the person partial custody or visitation?',
    why: 'One of the conditions for the lower grade.',
    cite: '18 Pa.C.S. § 2904(c)(2)',
  },
  paResident: {
    kind: 'choice',
    options: YESNO,
    label: 'Does the person live in Pennsylvania?',
    why: 'One of the conditions for the lower grade.',
    cite: '18 Pa.C.S. § 2904(c)(2)',
  },
  leftPa: {
    kind: 'choice',
    options: YESNO,
    label: 'Was the child taken out of Pennsylvania?',
    why: 'If so, the lower grade is not open.',
    cite: '18 Pa.C.S. § 2904(c)(2)',
  },
  publicIntent: {
    kind: 'choice',
    options: YESNO,
    label: 'Did the person mean to cause public inconvenience, annoyance or alarm, or recklessly create a risk of it?',
    why: 'Every form of the offense needs this. Without it there is no crime under this section.',
    cite: '18 Pa.C.S. § 5503(a)',
  },
  harmIntent: {
    kind: 'choice',
    options: YESNO,
    label: 'Did the person mean to cause substantial harm or serious inconvenience?',
    why: 'Either this or going on after a warning makes it a third-degree misdemeanor. Without both it is a summary offense.',
    cite: '18 Pa.C.S. § 5503(b)',
  },
  persisted: {
    kind: 'choice',
    options: YESNO,
    label: 'Did the person keep going after a reasonable warning or request to stop?',
    why: 'Either this or an intent to cause substantial harm makes it a third-degree misdemeanor.',
    cite: '18 Pa.C.S. § 5503(b)',
  },
  priorOrder: {
    kind: 'choice',
    options: YESNO,
    label:
      'Had the person already violated a § 6108 protection order that involves the same victim, family or household member?',
    why: 'If so, the offense is one degree higher, a third-degree misdemeanor in place of a summary offense. An order that is only in force does not count.',
    cite: '18 Pa.C.S. § 2709(c)(3)',
  },
  retailValue: {
    kind: 'money',
    label: 'Price of the merchandise',
    why: 'Under $150, $150 to $1,000, and more than $1,000 bring different grades.',
    cite: '18 Pa.C.S. § 3929(b)(1)',
  },
  retailOffense: {
    kind: 'choice',
    options: [
      UNKNOWN,
      ['1', 'First offense'],
      ['2', 'Second offense'],
      ['ard', 'Second only if an earlier ARD or other diversion counts'],
      ['3', 'Third or later offense'],
    ],
    label: 'Which offense is this?',
    why: 'Count what came before sentencing on this charge. Whether an ARD can still raise the grade is unsettled.',
    cite: '18 Pa.C.S. § 3929(b.1); Commonwealth v. Shifflett, 335 A.3d 1158 (Pa. 2025)',
  },
  retailKind: {
    kind: 'choice',
    options: [UNKNOWN, ['ordinary', 'Other merchandise'], ['firearm', 'A firearm'], ['vehicle', 'A motor vehicle']],
    label: 'What was taken?',
    why: 'A firearm or a motor vehicle makes it at least a third-degree felony at any price. In the theft of a firearm no points are added for a deadly weapon.',
    cite: '18 Pa.C.S. § 3929(b)(1)(v); 204 Pa. Code § 303a.3(b)(5)(i)(C)(VIII)',
  },
  /* What a fine can be measured by (engine/fines.mjs). A question with `after` waits until another answer brings it up, and leaves the page when that answer means it is not used. */
  gainStatus: {
    kind: 'choice',
    options: [
      UNKNOWN,
      ['proven', 'Yes, found or admitted'],
      ['claimed', 'Claimed or disputed'],
      ['none', 'Nothing was gained'],
    ],
    label: 'Did the person gain anything from the offense?',
    why: 'The limit of the fine is twice the gain where that is more than the ordinary limit. A gain is proven only if it was found in court or the person admitted it.',
    cite: '18 Pa.C.S. § 1101(8)',
  },
  gain: {
    kind: 'money',
    after: f => (f.gainStatus ? f.gainStatus !== 'none' : !!(f.gain || f.gainOther)),
    label: 'Amount of the gain',
    why: 'What the person got out of the offense. It is not the value of the property, the victim’s loss or the restitution.',
    cite: '18 Pa.C.S. § 1101(8)',
  },
  gainOther: {
    kind: 'money',
    after: f => (f.gainStatus ? f.gainStatus === 'claimed' : !!f.gainOther),
    label: 'Another amount that is claimed',
    why: 'If the two sides claim different gains, enter both. Each gets a result of its own.',
    cite: '18 Pa.C.S. § 1101(8)',
  },
  arsonPay: {
    kind: 'choice',
    options: YESNO,
    label: 'Was anything paid or owed for the arson?',
    why: 'A payment brings a required fine on top of any jail term.',
    cite: '18 Pa.C.S. § 3308(a)',
  },
  arsonPaid: {
    kind: 'money',
    after: f => (f.arsonPay ? f.arsonPay === 'yes' : !!f.arsonPaid),
    label: 'Amount paid or owed for the arson',
    why: 'The required fine is twice this amount where that is more than the ordinary limit.',
    cite: '18 Pa.C.S. § 3308(a)',
  },
  willful: {
    kind: 'choice',
    options: YESNO,
    label: 'Was the failure to give notice willful?',
    why: 'Only a willful failure is a crime.',
    cite: '23 Pa.C.S. § 6344.3(h)',
  },
  noticeTimely: {
    kind: 'choice',
    options: YESNO,
    label: 'Was written notice given within 72 hours?',
    why: 'Notice in the 72nd hour is still in time.',
    cite: '23 Pa.C.S. § 6344.3(g)(1)',
  },
  compelled: {
    kind: 'choice',
    options: YESNO,
    label: 'Did the person compel someone to engage in or promote prostitution?',
    why: 'Compulsion makes this a third-degree felony, even on a first or second offense.',
    cite: '18 Pa.C.S. § 3027(c)(1)(i)(B)',
  },
  inCare: {
    kind: 'choice',
    options: YESNO,
    label: 'Was the one promoted the person’s spouse, child or ward, or someone the person was responsible for?',
    why: 'That makes it a third-degree felony too, even on a first or second offense. It means anyone for whose care, protection or support the person is responsible. The family question for the score is wider and does not answer this.',
    cite: '18 Pa.C.S. § 3027(c)(1)(i)(C)',
  },
  /* Asked only where both grounds are proved and the court has found the relationship. */
  familyApart: {
    kind: 'choice',
    after: f => apartAsked(f.dv, f),
    options: YESNO,
    label: 'Is the court’s family finding separate from what set the grade?',
    why: 'The 2 family points are added only on a separate court finding that did not already set the grade. Answer No if the finding rests on the relationship that makes this a felony.',
    cite: '204 Pa. Code § 303a.3(b)(3), (5)(iv)',
  },
  mcarePrior: {
    kind: 'choice',
    options: YESNO,
    label: 'Is there an earlier conviction for conduct that § 1407(a) prohibits?',
    why: 'In any state or federal court. It raises the grade to a second-degree felony.',
    cite: '62 P.S. § 1407(b)(1), (5)',
  },
  bac: {
    kind: 'level',
    label: 'Alcohol level',
    why: 'As the laboratory gives it, such as .159. The line is 0.16%.',
    cite: '75 Pa.C.S. § 3814(2)(ii)(B)',
  },
  bacAt: {
    kind: 'choice',
    options: [['driving', 'At the offense'], ['later', 'Later sample'], UNKNOWN],
    label: 'Is that the level at the time of the offense?',
    why: 'The full assessment looks at the level at the time of the offense. A sample taken later does not settle it, high or low.',
    cite: '75 Pa.C.S. § 3814(2)(ii)(B)',
  },
  /* Asked only where the level that was entered lies outside the line. */
  bacLine: {
    kind: 'choice',
    options: YESNO,
    label: 'Does the record support this line at the level entered?',
    why: 'The line asks for the level within two hours after driving. Yes keeps the charge as filed and shows its figures.',
    cite: '75 Pa.C.S. § 3802(a)(2), (b), (c), (g)',
  },
  evaluation: {
    kind: 'choice',
    options: YESNO,
    label: 'Does the evaluation show a need for counseling or treatment?',
    why: 'That alone makes the full assessment mandatory. It does not decide the sentence.',
    cite: '75 Pa.C.S. § 3814(2)(ii)(A)',
  },
  treatment: {
    kind: 'choice',
    options: YESNO,
    label: 'Has the judge found a need for more treatment?',
    why: 'Only this finding, made by the judge after the assessment, sets the maximum term at the longest the law allows.',
    cite: '75 Pa.C.S. § 3804(d)',
  },
  /* On every line of § 3802 for refused testing (engine/refusal.mjs). The second question asks about the test of the first one, because a person can refuse both. */
  refusedTest: {
    kind: 'choice',
    options: [
      ['breath', 'Breath test'],
      ['warrant', 'Blood test, valid search warrant'],
      ['none', 'Blood test, no warrant'],
      ['other', 'Blood test, court order or another legal basis'],
      UNKNOWN,
    ],
    label: 'Which test did the person refuse?',
    why: 'The minimum of § 3804(c) covers a breath test, and a blood test under a valid search warrant. If both tests were refused, answer for the breath test.',
    cite: '75 Pa.C.S. §§ 1547, 3804(c); Commonwealth v. Monarch, 200 A.3d 51 (Pa. 2019); Birchfield v. North Dakota, 579 U.S. 438 (2016)',
  },
  refusedProof: {
    kind: 'choice',
    options: [['admitted', 'Admitted'], ['found', 'Found'], ['disputed', 'Disputed'], UNKNOWN],
    label: 'Is the refusal of that test admitted, found or disputed?',
    why: 'The minimum needs an admission or a finding. The charge alone does not show it. If both tests were refused, answer for the breath test.',
    cite: '75 Pa.C.S. § 3804(c); Commonwealth v. Monarch, 200 A.3d 51 (Pa. 2019)',
    after: f => f.refusedTest !== 'none',
  },
  hurt: {
    kind: 'choice',
    options: YESNO,
    label: 'Did an accident kill or seriously injure someone else?',
    why: 'That bars ARD. An injury to the defendant alone does not.',
    cite: '75 Pa.C.S. § 3807(a)(2)(ii)',
  },
  passenger: {
    kind: 'choice',
    options: [
      ['none', 'No passenger under 18'],
      ['14', 'Youngest was 14 to 17'],
      ['13', 'One was 13 or younger'],
      UNKNOWN,
    ],
    label: 'Was there a young passenger?',
    why: 'A passenger under 14 bars ARD. The higher grade for a minor passenger uses another age, under 18.',
    cite: '75 Pa.C.S. § 3807(a)(2)(iii)',
  },
  commercial: {
    kind: 'choice',
    options: YESNO,
    label: 'Was the person a commercial driver at the time?',
    why: 'A person who held a commercial license or learner’s permit, or was driving a commercial vehicle, on that day.',
    cite: '75 Pa.C.S. §§ 102, 1611(a)',
  },
  restoration: {
    kind: 'date',
    label: 'Day of the license step',
    why: 'The day the person asks for the license back. The interlock exception reads differently from November 20, 2027. The day of sentencing does not decide it.',
    cite: '75 Pa.C.S. § 3805(a.1); Act 36 of 2026, § 12',
  },
};
/* The order of the DUI questions on a charge. */
export const DUI_ORDER = [
  'bac',
  'bacAt',
  'bacLine',
  'evaluation',
  'treatment',
  'hurt',
  'passenger',
  'commercial',
  'restoration',
  'dui',
];
/* What an earlier case ended in. */
export const HOW = [
  UNKNOWN,
  ['conviction', 'Adult conviction that still stands'],
  ['merged', 'Conviction that merged, with no sentence of its own'],
  ['juvenile', 'Juvenile adjudication'],
  ['ard', 'ARD or another diversion'],
  ['vacated', 'Conviction vacated or overturned'],
];
/* The reasons for which one charge can have a score of its own [A05]. label: in the list of choices. said: after “score 0 for this charge only,”. of: only a charge that raises this question, or both of them, has the choice. */
const RULE = '204 Pa. Code § 303a.4(b)';
export const OWN_WHY = [
  {
    id: 'outDui',
    of: 'outDui',
    label: 'Earlier DUI convictions left out',
    said: 'earlier DUI convictions left out',
    cite: RULE + '(4)(ii)',
  },
  {
    id: 'outRaiser',
    of: 'outRaiser',
    label: 'The conviction that raised this charge left out',
    said: 'the conviction that raised this charge left out',
    cite: RULE + '(4)(i)',
    /* The same on a repeat drug offense. */
    doubled: {
      label: 'The conviction that doubled this maximum left out (open question)',
      said: 'the conviction that doubled this maximum left out, an open question under',
    },
  },
  {
    id: 'outBan',
    of: 'outBan',
    label: 'The conviction behind the ban left out (open question)',
    said: 'the conviction behind the ban left out, an open question under',
    cite: RULE + '(4)(i)',
  },
  {
    id: 'outBoth',
    of: ['outRaiser', 'outBan'],
    /* Two of the reasons above in one choice, for a charge that both belong to. It is no reason of its own. */
    label:
      'The conviction that raised this charge and the conviction behind the ban left out (the second is an open question)',
    said: 'the conviction that raised this charge and the conviction behind the ban left out, the second an open question under',
    cite: RULE + '(4)(i)',
  },
  {
    id: 'lapsed',
    label: 'A lapsed conviction left out',
    said: 'a lapsed conviction left out',
    cite: RULE + '(4)(iii), (c)',
  },
  {
    id: 'later',
    label: 'A conviction not before this offense left out',
    said: 'a conviction that did not come before this offense left out',
    cite: RULE + '(1)',
  },
  { id: 'compare', label: 'Only to compare another score', said: 'entered only to compare', cite: '' },
  {
    id: 'other',
    label: 'Another reason, kept in the file',
    said: 'for another reason, which belongs in the file',
    cite: '',
  },
];
/* A question or a reason in the words for this charge. doubled: a repeat drug offense, for which the rule on raising convictions is itself open. */
export const wordedFor = (q, doubled) => (doubled && q && q.doubled ? { ...q, ...q.doubled } : q);
export const reasonOf = (id, doubled) => wordedFor(OWN_WHY.find(r => r.id === id) || null, doubled);

/* What somebody has looked up about the earlier convictions behind a score, one mark for the case each. A mark calculates nothing. Left blank it reads “Not verified”, also in a case that was saved before it was asked. */
export const PRS_SEEN = {
  juvenile: {
    label: 'Juvenile adjudications counted: express finding by the juvenile court',
    options: [
      ['', 'Not verified'],
      ['seen', 'Seen in the record for each one'],
      ['none', 'No juvenile adjudication is counted'],
    ],
  },
  /* The reason “A lapsed conviction left out” rests on the same mark, so it speaks of both kinds. */
  lapse: {
    label: 'Convictions and adjudications, counted or left out: lapse',
    options: [
      ['', 'Not verified'],
      ['checked', 'Checked for each one'],
    ],
  },
};

/* What an earlier DUI matter was, and what is asked about each kind (src/engine/dui-priors.mjs). Each fits the closed field on a phone. */
export const DUI_WHY =
  'Section 3802(h)(1) is DUI after a diversion program such as ARD. It took effect on December 22, 2025.';
export const DUI_WHAT = [
  UNKNOWN,
  ['dui', 'DUI conviction, not § 3802(h)(1)'],
  ['h1', 'Conviction under § 3802(h)(1)'],
  ['unsure', 'DUI conviction, subsection not known'],
  ['juvenile', 'Juvenile adjudication for DUI'],
  ['completed', 'ARD or other diversion, completed'],
  ['accepted', 'ARD or other diversion, not completed'],
  ['3735', 'Homicide by vehicle while DUI'],
  ['refusal', 'Test refusal, no conviction or ARD'],
];
export const DUI_STATE = [
  UNKNOWN,
  ['pa', 'Pennsylvania'],
  ['nj', 'New Jersey'],
  ['nya', 'New York, aggravated DWI'],
  ['ny', 'New York, another DWI'],
  ['other', 'Another state'],
];
const CONVICTED = ['dui', 'unsure', '3735', 'h1'],
  ARD = ['completed', 'accepted'],
  ANY = [...CONVICTED, 'juvenile', ...ARD, 'refusal'];
export const DUI_ASKED = [
  { id: 'state', options: DUI_STATE, label: 'Which state’s law?', of: ['dui', 'unsure', 'juvenile', ...ARD] },
  { id: 'offense', label: 'Day of that offense', of: ANY },
  { id: 'accepted', label: 'Day ARD was accepted', why: 'Counts against a new ARD.', of: ARD },
  {
    id: 'completed',
    label: 'Day ARD was completed',
    why: 'Counts for § 3802(h)(1) and for the interlock exception.',
    of: ['completed'],
  },
  {
    id: 'completed',
    label: 'Day the diversion program before it ended',
    why: 'The higher sentence holds for 10 years from that day. After that the conviction counts as an ordinary one. Whether the 10 years also hold for homicide by vehicle while DUI is an open question.',
    cite: '75 Pa.C.S. § 3806(b)(4)',
    of: ['h1'],
  },
  {
    id: 'convicted',
    label: 'Day of conviction',
    why: 'The 10 years for the offense number start here.',
    of: CONVICTED,
  },
  { id: 'convicted', label: 'Day of adjudication', of: ['juvenile'] },
  { id: 'sentenced', label: 'Day of sentence', of: CONVICTED },
  {
    id: 'lowest',
    options: YESNO,
    label: 'Was it a first § 3802 offense, and an ungraded § 3802(a)(2)?',
    why: 'Alcohol from .08 to under .10. Only such a case leaves a new ARD open within 10 years.',
    cite: '75 Pa.C.S. § 3807(a)(2)(i)',
    of: ['dui', 'unsure', ...ARD],
  },
  {
    id: 'commercial',
    options: YESNO,
    label: 'Was the person a commercial driver at that time?',
    why: 'Two separate incidents as a commercial driver end commercial driving for life.',
    cite: '75 Pa.C.S. § 1611(c)',
    of: ANY,
  },
  { id: 'seen', options: YESNO, label: 'Has someone seen the record of it?', of: ANY },
];
/* The dates of the case. The day of the plea hearing is asked with the plea (PLEA). */
export const DATES = [
  ['offense', 'Day of the offense', 'Decides which law applies, and which earlier convictions came first.'],

  ['sentencing', 'Day of sentencing', 'Some rules look at this day, not at the day of the offense.'],
];
/* Asked only where a known change in the law turns on it (screens/Days.jsx). */
export const PROGRAM = {
  kind: 'date',
  label: 'Day of acceptance into ARD or another program',
  why: 'Decides a new fee where a program ends the case without a conviction.',
  cite: 'Act 84 of 2026, §§ 2, 3, 10',
};
/* For a mandated reporter. It is never the day of the offense, of a charge or of a report. */
export const SUSPICION = {
  kind: 'date',
  label: 'Day on which the person, as a mandated reporter, had cause to suspect someone',
  why: 'Decides whether the wider duty to report applies. The day of the offense, of the charge or of a report does not.',
  cite: '23 Pa.C.S. § 6311(e); Act 87 of 2026, § 3',
};
/* The plea hearing. A blank is not a no. */
export const PLEA = {
  hearing: {
    kind: 'date',
    label: 'Day of the plea hearing',
    why: 'Decides which version of Rule 590 applies. It is never taken from this device.',
  },
  forum: {
    kind: 'choice',
    label: 'Where is the plea taken?',
    options: [UNKNOWN, ['cp', 'Common pleas'], ['pmc', 'Philadelphia Municipal Court'], ['mdj', 'District judge']],
  },
  counsel: { kind: 'choice', label: 'Does the defendant have a lawyer?', options: YESNO },
  written: { kind: 'choice', label: 'Is a written colloquy used?', options: YESNO },
  kind: {
    kind: 'choice',
    label: 'What is the plea?',
    options: [UNKNOWN, ['guilty', 'Guilty'], ['nolo', 'No contest']],
  },
  murder: {
    kind: 'choice',
    label: 'Is the plea to murder generally?',
    why: 'Not to a stated degree.',
    options: YESNO,
  },
  agreement: { kind: 'choice', label: 'Is there a plea agreement?', options: YESNO },
  sealed: {
    kind: 'choice',
    label: 'Will any condition be sealed?',
    why: 'Enter only yes or no. Never enter what is sealed.',
    options: YESNO,
  },
};
/* Earlier convictions under one statute, and earlier DUI matters. */
export const EARLIER = {
  violent: {
    label: 'Crimes of violence',
    what: 'crime of violence',
    cite: '42 Pa.C.S. § 9714(g)',
    listed: 'Is it a listed crime of violence, or equivalent to one?',
    ruling: [
      ['', 'No ruling yet'],
      ['none', 'It does not apply'],
      ['one', 'One counts: at least 10 years'],
      ['two', 'Two or more count: at least 25 years'],
    ],
  },
  sexual: {
    label: 'Listed sexual offenses',
    what: 'offense listed in § 9799.14',
    cite: '42 Pa.C.S. §§ 9718.2, 9799.14',
    listed: 'Is it listed in § 9799.14, or equivalent to a listed offense?',
    ruling: [
      ['', 'No ruling yet'],
      ['none', 'It does not apply'],
      ['one', 'One counts: at least 25 years'],
      ['two', 'Two or more count: life'],
    ],
  },
  dui: {
    label: 'Earlier DUI matters',
    row: 'Earlier DUI matters',
    cite: '75 Pa.C.S. §§ 1611, 3802, 3805 to 3807, 3814',
  },
};

/* ---- guns, protection orders, contempt cases and custody (engine/risks.mjs) ----
 * Each entry: the name of the fact, the question, and what goes with it. Not known is an answer of its own, and never a no. */
const KINDS = [['emergency', 'Emergency'], ['temporary', 'Temporary'], ['final', 'Final'], UNKNOWN],
  HOME = [UNKNOWN, ...COUNTIES.map(c => [c, c])],
  PLACES = [...HOME, [ELSEWHERE, ELSEWHERE]];
const ORDER = [
    ['kind', 'Kind of order', { options: KINDS }],
    ['county', 'County that entered it', { options: PLACES }],
    ['entered', 'Entered by the court', { when: true }],
    ['served', 'Served on the person', { when: true, why: 'The day and the hour. The proof of service has both.' }],
    ['until', 'Last day of the order', { day: true, why: 'Or the day on which a court ended it.' }],
    ['surrender', 'It says to turn in guns or gun licenses', { cite: '23 Pa.C.S. § 6108(a)(7)' }],
    [
      'hearing',
      'It followed a hearing with notice and a chance to take part',
      { why: 'This and the next three decide the federal ban.', cite: '18 U.S.C. § 922(g)(8)' },
    ],
    [
      'partner',
      'The protected person is a spouse or former spouse, the parent of the person’s child, or someone who lives or lived with the person',
      { cite: '18 U.S.C. § 921(a)(32)' },
    ],
    ['restrains', 'It bars harassing, stalking or threatening that person or a child', {}],
    ['threat', 'It finds a credible threat, or expressly bars physical force', {}],
  ],
  CONTEMPT = [
    [
      'how',
      'How it was started',
      {
        options: [
          ['private', 'Private complaint'],
          ['police', 'Charge by the police'],
          ['civil', 'Civil petition'],
          UNKNOWN,
        ],
        why: 'This decides which court has the case and which dates run. A private complaint and a charge by the police are criminal contempt.',
        cite: '23 Pa.C.S. §§ 6113, 6113.1, 6114.1',
      },
    ],
    ['kind', 'Kind of order it is about', { options: KINDS }],
    ['economic', 'Only support or other money terms were broken', { if: k => k.how !== 'civil' }],
    ['order', 'County that entered the order', { options: PLACES }],
    ['violation', 'County where it is said to have been broken', { options: PLACES, if: k => k.how !== 'civil' }],
    ['filed', 'Day it was filed', { day: true }],
    [
      'approval',
      'Answer of the District Attorney',
      {
        options: [['approved', 'Approved'], ['disapproved', 'Disapproved'], UNKNOWN],
        cite: 'Pa.R.Crim.P. 506',
        if: k => k.how === 'private' || k.how === '',
      },
    ],
    ['decided', 'Day of that answer', { day: true, if: k => !!k.approval }],
    ['heard', 'Day of the hearing', { day: true }],
    [
      'result',
      'Result',
      {
        options: [
          ['guilty', 'Found in contempt'],
          ['over', 'Ended without a finding'],
          ['', 'Not decided, or not known'],
        ],
        long: true,
      },
    ],
  ],
  CUSTODY = [
    [
      'met',
      'Has the person already appeared in person in the custody case?',
      {
        why: 'At a conference, a hearing or any other appearance before the custody court. Papers that were only filed or mailed do not count. The form has other deadlines before the first appearance than after it.',
        cite: 'Pa.R.Civ.P. 1915.3-2(a)',
      },
    ],
    [
      'contact',
      'Date of the first appearance, if it is scheduled',
      {
        day: true,
        why: 'The first form must be served at least one day before this date, and filed by this date. The 30 days in the next question can end sooner.',
        if: c => c.met !== 'yes',
      },
    ],
    [
      'served',
      'Date the person was served with the custody papers',
      {
        day: true,
        why: 'The day the other side’s custody complaint or petition reached the person. The first form must be served and filed within 30 days of it. A person who started the case files the form with the first papers instead.',
        if: c => c.met !== 'yes',
      },
    ],
    [
      'first',
      'Has the first form been served and filed?',
      {
        why: 'Served means given to every other party. Filed means given to the court. Choose Yes only if both are done.',
        if: c => c.met === 'no',
      },
    ],
    [
      'change',
      'Date of the earliest change that has not been reported yet',
      {
        day: true,
        why: 'Enter the day of the first change that is not on a form yet. If there are several, the earliest one sets the deadline. The rule does not say what counts as a change. Treat these as one: a new charge for an offense that the form lists, from the day it was filed, a plea, a conviction, a diversion program or a contempt case, of the person or of anyone in the household. If someone moved in or out, ask custody counsel whether that day counts too. The updated form must be served within five days of the change and filed within 14 days of it.',
        if: c => c.met !== 'no',
      },
    ],
    [
      'set',
      'Is another custody conference, hearing or trial scheduled?',
      {
        why: 'It can make the updated form due sooner: served at least one day before it, and filed at least five days before it.',
        if: c => c.met !== 'no',
      },
    ],
    [
      'proceeding',
      'Date of the next custody conference, hearing or trial',
      { day: true, if: c => c.met !== 'no' && c.set !== 'no' },
    ],
  ],
  GUN = [
    [
      'paper',
      'Charging paper on file',
      {
        options: [
          ['complaint', 'Criminal complaint only'],
          ['information', 'Information'],
          ['indictment', 'Indictment'],
          UNKNOWN,
        ],
        why: 'An information or an indictment starts a federal ban on buying and receiving guns. A complaint alone does not.',
        cite: '18 U.S.C. § 922(n)',
      },
    ],
    [
      'carry',
      'A license to carry',
      {
        why: 'Some charges end it before any plea. Some convictions end it where the charge did not.',
        cite: '18 Pa.C.S. § 6109(e)(1)(ii), (iii), (viii), (i)',
      },
    ],
    [
      'notice',
      'Date the sheriff’s notice ending the license to carry was received',
      {
        day: true,
        why: 'When a charge or a conviction bars the license to carry, the sheriff revokes it by a written notice sent by certified mail. The person must turn the license in to the sheriff within five days of receiving that notice. Enter the day it arrived. Leave this blank if no notice has come. In Philadelphia the police issue the license, so there the notice comes from the police, and the license goes back to them.',
        cite: '18 Pa.C.S. § 6109(i)',
        if: r => r.carry !== 'no',
      },
    ],
  ];
/* Who the victim was to the person, for the 24 hours after a conviction. The first four are the ties that both laws name (engine/risks.mjs). WIDER_ANSWER is an answer of an earlier version, which took in more than those. It is offered only where it stands. */
const WHO = [
    ['spouse', 'Spouse or former spouse'],
    ['coparent', 'Other parent of the person’s child'],
    ['child', 'The person’s child or ward'],
    ['home', 'Live-in partner or partner’s child'],
    ['dating', 'Serious dating partner only'],
    ['other', 'Another relative, or a housemate'],
    ['none', 'None of these'],
    UNKNOWN,
  ],
  WIDER_ANSWER = ['family', 'Family or household, tie not entered'];
/* What is said before the facts of a private answer are asked. The form of a custody case is about the household too, and serving it and filing it have a date each [B09]. The accepted sentence stood here alone until December 28, 2026. Since then it is explained: what the form is, what serving and filing mean, and why the dates are asked. Each point of that sentence is still made. */
export const RISK_LEAD = {
  custody: [
    'Each party in a custody case has to give a signed form, the Criminal Record/Abuse History form. It asks about certain charges, convictions and abuse cases of the person and of everyone in the household.',
    'A new charge, or a change in the household, can mean that an updated form is due within days. It must be served, which means given to every other party, and filed, which means given to the court. Each step can have its own deadline.',
    'The answers below work out both dates. If another lawyer handles the custody case, that lawyer needs to know today about custody proceedings and household changes.',
  ],
};
/* Asked in the sheet of its task and kept with the private answers. It is about every person and not only about one who works with children, so no answer there settles it. */
export const ENTRY = {
  kind: 'choice',
  options: YESNO,
  label: 'Does the person go into a child-care center or home?',
  why: 'For work, as a volunteer, or only to pick up a child. The operator may have to keep the person out.',
};
/* What is asked under three of the private answers, and who the victim of a charge was. county: the question, its options, and what it is not. */
export const RISK = {
  gun: GUN,
  custody: CUSTODY,
  orders: ORDER,
  contempts: CONTEMPT,
  victim: [...WHO, WIDER_ANSWER],
  victimOf: v => (v === WIDER_ANSWER[0] ? [WIDER_ANSWER, ...WHO] : WHO),
  victimWhy:
    'The score asks about a wider group. Here only these ties count, now or in the past. A sibling, another relative or a housemate alone does not.',
  county: ['County of this criminal case', HOME, 'It is not taken for the county of an order or of a violation.'],
};
