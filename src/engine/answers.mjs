/* What an answer in the app does to a rule that waits for it. A rule names its question in metBy, and the entry here reads the answer from the charge, the case or the person.
 *
 * Each entry returns { answer, why, cite, needs }:
 *   'yes'   the condition is met, so a rule that said “depends” now applies
 *   'no'    the condition is not met, so the rule is left out. why says so in words, and the app keeps that reason with the charge.
 *   'open'  nobody has answered, or the answer settles only part of it. needs may then say what is still missing.
 * A 'yes' with waits: true is met as far as the answers go, while someone still has to act or another fact is open. The rule stays on “depends,” with its own needs.
 * It may also return status, where the answer calls for a label of its own, and say: { title, text, needs, bars, duration, relief }, the rule's own words with the answer worked in, such as the day on which a bar ends.
 * An entry can carry across(row, rows, s), for words that turn on every count in the case that waits for the same answer. It returns those words, and status and needs where they change. consequences.mjs asks it in together().
 * An 'open' with instead: true takes the place of the rules named in insteadOf, where the answers leave only this one or nothing.
 * A blank is never a “no.”
 *
 * s: the subject of consequences.mjs (subjectOf). row: the charge, with row.facts, row.history and row.person. r: the rule that asks.
 */
import { DUI_ANSWERS } from './dui-priors.mjs';
import { convictionsOf, dated, priors } from './history.mjs';
import { WORK } from './work.mjs';
import { childAnswer, homeBar, rolesOf } from './duties.mjs';
import { DIVERSION } from './diversion.mjs';
import { REMOVAL } from './removal.mjs';
import { QUALIFYING } from './qualifying.mjs';
const OPEN = { answer: 'open' },
  YES = { answer: 'yes' };
const NONE_LISTED = 'You answered that there is no earlier conviction for an offense listed in § 9799.14.',
  NONE_OLDER = 'You answered that there is none under the older registration law.',
  listed = row => priors(row.history, 'sexual', (row.facts || {}).offenseDate),
  LATER_LISTED = 'No earlier conviction that you entered came before this offense.',
  /* Every conviction that was entered came after the day of this offense. A day that is missing or the same leaves it open. */
  allLater = row => {
    const h = row.history || {},
      on = (row.facts || {}).offenseDate,
      list = convictionsOf(h, 'sexual').map(dated);
    return h.sexual === 'some' && !!on && list.length > 0 && list.every(x => x.convicted && x.convicted > on);
  },
  /* Why no earlier listed conviction stands against this charge, or nothing. It is taken only while no saved ruling says otherwise. */
  noneListed = row =>
    listed(row).conflict ? '' : (row.history || {}).sexual === 'none' ? NONE_LISTED : allLater(row) ? LATER_LISTED : '';
export const ANSWERS = {
  /* The charge says that the victim is a family or household member. The switch is about a completed crime. */
  family: s => (s.family && !s.inchoate ? YES : OPEN),
  /* DUI, ARD, the interlock and commercial driving. */
  ...DUI_ANSWERS,
  /* The fact that decides whether § 9799.14 lists this very offense. When it says no, the rule never matches. */
  tier: s => (s.tier.answer === 'yes' ? YES : OPEN),
  /* An earlier conviction for an offense listed in 42 Pa.C.S. § 9799.14. Entered convictions are not proof, so they never turn the rule into “applies.” */
  'prior-sexual': (s, row) => {
    const h = listed(row);
    if (h.conflict)
      return {
        answer: 'open',
        status: 'review',
        needs: 'the court’s ruling on earlier convictions stands',
        say: {
          title: 'Repeat sexual offender: held back until a conflict is resolved',
          text: 'A saved court ruling counts more earlier convictions than the answers entered here allow. Until someone settles which is right, no result under § 9718.2 is shown.',
          duration: 'Held back',
          held: true,
        },
      };
    /* The same while it is disputed whether an earlier conviction came from a separate criminal transaction. */
    if (h.dispute && !h.can.length)
      return {
        answer: 'open',
        status: 'review',
        needs: 'the court decides which earlier convictions came from separate criminal transactions',
        say: {
          title: 'Repeat sexual offender: held back until a dispute is resolved',
          text: 'It is disputed whether an earlier conviction came from a separate criminal transaction. Until the court decides that, no result under § 9718.2 is shown.',
          duration: 'Held back',
          held: true,
          dispute: true,
        },
      };
    return h.can.length === 1 && !h.can[0]
      ? {
          answer: 'no',
          why: h.ruled
            ? 'You entered that the court ruled out § 9718.2.'
            : h.said === 'none'
            ? 'You answered that there is no earlier conviction for an offense listed in § 9799.14.'
            : 'No earlier conviction that you entered came before this offense and counts under § 9799.14.',
          cite: '42 Pa.C.S. § 9718.2(a)',
        }
      : OPEN;
  },
  /* The two-conviction rules. § 9799.14(d)(16): a Tier I or II offense becomes Tier III after an earlier listed conviction. A ruling on § 9718.2 says nothing about it, and for
     §§ 901 to 903 the crime that was aimed at can put the count on Tier III by itself. */
  'prior-registrable': (s, row) =>
    s.tier.ask !== 'object' && noneListed(row)
      ? { answer: 'no', why: noneListed(row), cite: '42 Pa.C.S. § 9799.14(d)(16)' }
      : OPEN,
  /* § 9799.14(d)(17): one present conviction and one under the older law, § 9799.55, whose list is not the list of § 9799.14. */
  'prior-older': (s, row) =>
    s.tier.ask !== 'object' && (row.history || {}).older === 'none'
      ? { answer: 'no', why: NONE_OLDER, cite: '42 Pa.C.S. § 9799.14(d)(17)' }
      : OPEN,
  /* Either of the two. */
  'prior-either': (s, row) =>
    s.tier.ask !== 'object' && noneListed(row) && (row.history || {}).older === 'none'
      ? { answer: 'no', why: noneListed(row) + ' ' + NONE_OLDER, cite: '42 Pa.C.S. § 9799.14(d)(16), (17)' }
      : OPEN,
  /* Approval of a foster or adoptive home. The applicant is barred at any age. A person who lives there counts from the age of 18 and from 30 days in one calendar year. */
  home: (s, row) => {
    const p = row.person || {},
      roles = rolesOf(p),
      cite = '23 Pa.C.S. § 6344(o), (p)';
    if (childAnswer(p) === 'no')
      return { answer: 'no', why: 'You answered that there is no work, volunteering or home with children.', cite };
    if (roles.includes('foster')) return { answer: 'yes', needs: '' };
    if (!roles.includes('resident')) return OPEN;
    const b = homeBar({ who: 'resident', age: p.homeAge, days: p.homeDays });
    return b.answer === 'no'
      ? {
          answer: 'no',
          why:
            b.why === 'age'
              ? 'You answered that the person who lives in the foster or adoptive home is under 18.'
              : 'You answered that the person lives in the foster or adoptive home fewer than 30 days in any calendar year.',
          cite,
        }
      : b.answer === 'yes'
      ? YES
      : {
          answer: 'open',
          needs: b.needs
            .map(k =>
              k === 'age'
                ? 'the person is 18 or older'
                : 'the person lives there at least 30 days in one calendar year',
            )
            .join(', and '),
        };
  },
  ...WORK,
  ...DIVERSION,
  ...REMOVAL,
  /* The sentence that keeps a Drug Act conviction inside “qualifying offense.” */
  ...QUALIFYING,
};
