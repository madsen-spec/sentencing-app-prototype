/* The questions that a rule about work, a license, a health care program, a drug charge or immigration waits for, and for whom they matter. questions.js takes the questions in, and model.js puts them on the charge. The answers are read in src/engine/work.mjs, src/engine/diversion.mjs, src/engine/removal.mjs and src/engine/qualifying.mjs. */
import { HEALTH } from './areas.js';
import { subjectOf } from '../engine/consequences.mjs';
import { VERDICT_ASKS, conductAsked } from '../engine/diversion.mjs';

const UNKNOWN = ['', 'Not known'],
  YESNO = [['yes', 'Yes'], ['no', 'No'], UNKNOWN];
export const WORK_COUNT = {
  bankConsent: {
    kind: 'choice',
    options: YESNO,
    label: 'Has the FDIC given prior written consent?',
    why: 'Written consent, given before the work starts, lifts the bar on bank work.',
    cite: '12 U.S.C. § 1829(a)(1)',
  },
  released: {
    kind: 'date',
    label: 'Day of release from jail or prison for this offense',
    why: 'Five years after release ends the bank bar if that comes before seven years after the offense. Whether time held before trial counts is not settled. If there was no other time in custody, leave this blank.',
    cite: '12 U.S.C. § 1829(c)(1)(A)(ii)',
  },
  licenseTerm: {
    kind: 'choice',
    options: [['in', 'Yes'], ['out', 'No'], UNKNOWN],
    label: 'Does the conviction come during the auctioneer’s license term?',
    why: 'Revocation or suspension under § 26(a) needs a conviction during the term. A term ends on the last day of February of each odd-numbered year. Check the day of the plea or verdict and the day of sentencing.',
    cite: '63 P.S. §§ 734.5(e), 734.26(a)',
  },
  certified: {
    kind: 'choice',
    options: YESNO,
    label: 'Is a certified record of the conviction filed with the Auctioneer Board?',
    why: 'Section 26(a) needs a certified or exemplified copy of the record. One can be filed later.',
    cite: '63 P.S. § 734.26(a)',
  },
  attempted: {
    kind: 'choice',
    options: [['attempt', 'Attempt'], ['solicitation', 'Solicitation'], ['conspiracy', 'Conspiracy'], UNKNOWN],
    label: 'Is this an attempt, a solicitation or a conspiracy?',
    why: 'Some rules name one of them and not the others. Immigration law names attempt and conspiracy for an aggravated felony, and not solicitation. The Auctioneer Act names criminal conspiracy to defraud. For federal grants and licenses an attempted drug transfer counts as a delivery.',
    cite: '8 U.S.C. § 1101(a)(43)(U); 63 P.S. § 734.26(a); 21 U.S.C. § 802(8)',
  },
  careLink: {
    kind: 'choice',
    options: YESNO,
    label: 'Did it involve neglect or abuse of a patient in the delivery of health care?',
    why: 'This ground for exclusion needs that link, whatever the grade. Care is read widely: any service for a person’s physical, mental or emotional needs, in a facility, a program or a home, whoever pays. If that is unclear, leave it open.',
    cite: '42 U.S.C. § 1320a-7(a)(2); 42 C.F.R. § 1001.101(b)',
  },
  earlierExclusions: {
    kind: 'choice',
    options: [['none', 'None'], ['one', 'One earlier occasion'], ['more', 'Two or more earlier occasions'], UNKNOWN],
    label: 'Earlier convictions for a mandatory-exclusion offense',
    why: 'They set the length of an exclusion from Medicare and Medicaid. Count occasions, not counts, on any mandatory ground: a program-related crime, patient abuse or neglect, a felony of health care fraud or a felony of making, prescribing or distributing drugs. The charges in this case are not earlier ones.',
    cite: '42 U.S.C. § 1320a-7(a), (c)(3)(B), (G)',
  },
};
const WITHOUT = '35 P.S. § 780-117';
/* person: the answer is about the person, so it counts on every charge that waits for it (diversion.mjs). */
export const DRUG_COUNT = {
  drugAct: {
    kind: 'choice',
    options: [
      ['deliver', 'Delivery'],
      ['intent', 'Possession with intent to deliver'],
      ['make', 'Manufacture'],
      ['intent-make', 'Possession with intent to manufacture'],
      ['counterfeit', 'A counterfeit substance'],
      ['possess', 'Possession only, of a designer drug'],
      ['other', 'Something else, such as administering or dispensing'],
      UNKNOWN,
    ],
    label: 'What does the conviction rest on?',
    why: 'The federal limits on grants, contracts, loans and licenses differ for a transfer and for possession. The line in the listing does not show which it is. Read the charge, the plea and the record.',
    cite: '21 U.S.C. § 862(a), (b)',
  },
  /* Both limits of § 9102 have to hold, so each term is asked by itself. Neither one is the statute's maximum or a guideline figure. */
  drugMin: {
    kind: 'months',
    label: 'Minimum sentence on this count, in months',
    why: 'Enter a sentence that is agreed or ordered, never a guideline figure. A minimum of 30 months or more takes the conviction out of sealing after 10 years. Enter 0 if no confinement is ordered. After a revocation it is not settled which sentence counts, so leave this blank.',
    cite: '18 Pa.C.S. § 9102 (“qualifying offense”)',
  },
  drugMax: {
    kind: 'months',
    label: 'Maximum sentence on this count, in months',
    why: 'Enter a sentence that is agreed or ordered, never the most the law allows. A maximum of 60 months or more takes the conviction out of sealing after 10 years, however short the minimum is. Enter 0 if no confinement is ordered.',
    cite: '18 Pa.C.S. § 9102 (“qualifying offense”)',
  },
  pwv: {
    kind: 'choice',
    options: YESNO,
    label: 'Is probation without verdict being considered?',
    why: 'It is for a person who is dependent on drugs and pleads guilty or no contest to a nonviolent Drug Act offense. Yes opens a question for each condition.',
    cite: WITHOUT,
  },
  pwvPlea: {
    kind: 'choice',
    options: [['plea', 'By plea'], ['trial', 'After a trial'], UNKNOWN],
    label: 'How is this charge decided?',
    why: 'The statute asks for a guilty or no contest plea. A verdict after a trial does not open this route.',
    cite: WITHOUT + '; Commonwealth v. Severns, 663 A.2d 210 (Pa. Super. 1995)',
  },
  pwvProof: {
    person: true,
    kind: 'choice',
    options: [
      ['testimony', 'Yes, from a trained physician or psychologist'],
      ['report', 'Only a written report'],
      ['none', 'No'],
      UNKNOWN,
    ],
    label: 'Is there testimony to prove drug dependency?',
    why: 'The person has to prove dependency through a physician or psychologist trained in drug abuse. A person who is not a U.S. citizen needs immigration advice before giving any such proof.',
    cite: WITHOUT + '; 8 U.S.C. § 1227(a)(2)(B)(ii)',
  },
  pwvConviction: {
    person: true,
    kind: 'choice',
    options: [
      ['none', 'None'],
      ['summary', 'Summary offenses only'],
      ['drug', 'A drug conviction, state or federal'],
      ['crime', 'Another misdemeanor or felony, here or in another state'],
      ['federal', 'A federal conviction for something else'],
      UNKNOWN,
    ],
    label: 'Earlier convictions, however old',
    why: 'Any earlier drug conviction closes the route. So does a Pennsylvania misdemeanor or felony, or its equivalent in another state. There is no time limit.',
    cite: WITHOUT + '(1)(i), (ii)',
  },
  pwvArd: {
    person: true,
    kind: 'choice',
    options: [
      ['none', 'None'],
      ['yes', 'ARD on a drug, misdemeanor or felony charge'],
      ['unclear', 'Expunged, or in another state'],
      UNKNOWN,
    ],
    label: 'Earlier ARD or another diversion',
    why: 'An ARD placement closes the route at any time, even if it was completed. A misdemeanor DUI counts.',
    cite: WITHOUT + '(1)(iii)',
  },
  pwvEpisodes: {
    person: true,
    kind: 'choice',
    options: [['one', 'No'], ['several', 'Yes'], UNKNOWN],
    label: 'Are there offenses from separate episodes that could be tried separately?',
    why: 'Several charges or pleas close the route only if the offenses come from separate conduct or episodes and could be tried separately. Counts from one episode do not.',
    cite: WITHOUT + '(1)(iv); 18 Pa.C.S. § 110',
  },
  pwvJuvenile: {
    person: true,
    kind: 'choice',
    options: [
      ['none', 'None'],
      ['listed', 'For conduct under clause (30) or (37)'],
      ['other', 'Only for other conduct'],
      ['unclear', 'Expunged, or as a “dangerous juvenile offender”'],
      UNKNOWN,
    ],
    label: 'Juvenile adjudications',
    why: 'Only one for conduct under clause (30), such as delivery or possession with intent to deliver, or clause (37) is listed. The statute also names a “dangerous juvenile offender,” a term that § 6302 no longer defines.',
    cite: WITHOUT + '(1)(v); 42 Pa.C.S. § 6302',
  },
  pwvPending: {
    person: true,
    kind: 'choice',
    options: [
      ['none', 'No, and none was filed'],
      ['open', 'Yes'],
      ['gone', 'One was filed and is now withdrawn, dismissed or amended'],
      UNKNOWN,
    ],
    label: 'Is a charge under clause (14), (30) or (37) pending, here or in another case?',
    why: 'A person who is charged under one of these clauses is barred, whatever the plea is to. The app counts one that is in this case by itself.',
    cite: WITHOUT + '(1)(vi)',
  },
  pwvUsed: {
    person: true,
    kind: 'choice',
    options: YESNO,
    label: 'Has the person had probation without verdict before?',
    why: 'It is available once.',
    cite: WITHOUT + '(3)',
  },
};
/* The two figures that immigration law reads on a count. Neither is the most the law allows, and neither is a guideline figure. */
export const REMOVAL_COUNT = {
  imposedMax: {
    kind: 'months',
    label: 'Longest term the judge orders on this count, in months',
    why: 'The one-year test counts all confinement ordered, with suspended time, house arrest with electronic monitoring and confinement served on probation. For 6 to 12 months enter 12. For 6 to 11 months or 364 days enter 11. Enter 0 if no confinement is ordered. The most the law allows and the guideline range are other numbers.',
    cite: '8 U.S.C. § 1101(a)(48)(B)',
  },
  loss: {
    kind: 'money',
    label: 'Loss of all victims on this count, in dollars',
    why: 'The fraud ground needs more than $10,000. Enter the actual loss tied to this count, all victims together, before any repayment. Leave out dismissed and uncharged conduct. For an attempt or a conspiracy, or a scheme that failed, enter the loss the person intended. A case total, a retail value and a guideline loss figure are other numbers. If the loss is not split by count, leave this blank.',
    cite: '8 U.S.C. § 1101(a)(43)(M)(i), (U)',
  },
};
/* The answers each rule waits for (metBy), and the person it matters to. asks may turn on the charge. */
const /* A count that carries less than 5 years can never reach either limit, so there the terms are not a question. */
  termsAsked = v => (subjectOf(v.row, v.info).maxMost >= 60 ? ['drugMin', 'drugMax'] : []),
  named = key => p => !!p.licensed && (p.boards || []).includes(key),
  care = p => !!p.elder || (!!p.licensed && (p.boards || []).some(x => HEALTH.has(x))),
  abroad = p => !!p.noncitizen,
  WAITS = {
    bank: { of: named('job:banking'), asks: ['bankConsent', 'released', 'defendantAge'] },
    'bank-program': { of: named('job:banking'), asks: ['bankConsent'] },
    auction: { of: named('auctioneers'), asks: ['licenseTerm', 'certified'], tried: ['attempted'] },
    care: { of: care, asks: ['careLink', 'earlierExclusions'] },
    exclusion: { of: care, asks: ['earlierExclusions'] },
    'without-verdict': { asks: v => ['pwv', ...((v.charge.facts || {}).pwv === 'yes' ? VERDICT_ASKS : [])] },
    'drug-act': { asks: v => (conductAsked(v.row.entry) ? ['drugAct'] : []), tried: ['attempted'] },
    'drug-sentence': { asks: termsAsked },
    'drug-sentence-over': { asks: termsAsked },
    /* Where the law itself requires more than a year, the term is not a question. */
    'one-year': {
      of: abroad,
      asks: v => (subjectOf(v.row, v.info).least >= 12 ? [] : ['imposedMax']),
      tried: ['attempted'],
    },
    loss: { of: abroad, asks: ['loss'], tried: ['attempted'] },
    device: { of: abroad, asks: ['imposedMax', 'loss'], tried: ['attempted'] },
    petty: { of: abroad, asks: ['imposedMax'] },
  };
/* The questions that the rules on this charge raise, with the ones an answer has already left out, so that the answer can be corrected. */
export const asksFor = v =>
  [...v.consequences, ...v.leftOut].flatMap(({ rule }) => {
    const w = WAITS[rule.metBy];
    return !w || (w.of && !w.of(v.about.person || {}))
      ? []
      : [
          ...[].concat(typeof w.asks === 'function' ? w.asks(v) : w.asks),
          ...((v.charge.facts || {}).inchoate ? w.tried || [] : []),
        ];
  });
