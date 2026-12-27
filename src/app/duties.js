/* The notices that can be due now, in words for the screen, the reports and the client. The engine decides which are due and when (engine/duties.mjs). rules/duties.json and content/plain.json hold the sentences.
   Nothing here is a clearance: where no notice is shown, the app has found none for the answers given. */
import data from '../../rules/duties.json';
import plain from '../../content/plain.json';
import { dutiesOf } from '../engine/duties.mjs';
import { askVictim, byUrgency, risksOf } from '../engine/risks.mjs';
import { dayOf, dayWords, hourWords, isTime, isWeekend, nowHere, spanWords, timeWords } from '../engine/calendar.mjs';
import { cap, namesOf } from './model.js';
import { byWords, riskView } from './risks.js';

export const DUTIES = data.duties;
/* The notices about work with children are worked out here, and the rest in risks.js. */
const CHILDREN = DUTIES.filter(d => d.area === 'children'),
  RISKS = DUTIES.filter(d => d.area !== 'children');
/* The charges for which the 24 hours after a domestic conviction turn on who the victim was. */
export const victimsOf = hits =>
  askVictim(
    RISKS.find(d => d.id === 'gun-domestic'),
    hits,
  ).map(h => ({
    uid: h.uid,
    label: (h.offer ? 'Offer, charge ' : 'Charge ') + h.n + ': who was the victim?',
    name: h.name,
  }));
/* What can start a clock. The first is the one every case has. */
export const EVENTS = [
  ['arrest', 'Arrest'],
  ['summons', 'Summons, without an arrest'],
  ['complaint', 'Criminal complaint'],
  ['information', 'Information'],
  ['indictment', 'Indictment'],
  ['conviction', 'Plea or verdict'],
  ['sentence', 'Sentence'],
  ['listing', 'Told of a founded or indicated child abuse listing'],
];
const WHAT = {
  arrest: 'the arrest',
  summons: 'the summons',
  complaint: 'the criminal complaint',
  information: 'the information',
  indictment: 'the indictment',
  conviction: 'the plea or verdict',
  sentence: 'the sentence',
  listing: 'word of the listing',
};
/* For the client: what the notice is about, and from when the time runs where that is not the same. */
const YOURS = {
  arrest: 'your arrest',
  summons: 'your summons',
  complaint: 'the criminal complaint against you',
  information: 'the information filed against you',
  indictment: 'the indictment against you',
  conviction: 'your plea or the verdict',
  sentence: 'your sentence',
  listing: 'a founded or indicated child abuse report that lists you as a perpetrator',
};
const FROM = { listing: 'you were told of it' };
/* “9:15 a.m. on December 21, 2026”, or the day alone. */
const at = t => (isTime(t) ? `${hourWords(t)} on ${dayWords(dayOf(t))}` : dayWords(t)),
  given = t => `Given ${isTime(t) ? 'at' : 'on'} ${at(t)}`,
  /* “the hour of the arrest, which is not entered”, or which of two alike it was. */
  hourOf = r =>
    r.twice
      ? `which ${hourWords(r.event.at)} it was, because the clock showed that hour twice`
      : `the hour of ${WHAT[r.event.kind]}, which is not entered`,
  /* Both ends, where an hour decides between them. */
  between = r => `between ${timeWords(r.due)} and ${timeWords(r.until)}`;
/* What is not settled about a notice. Each is a question for the attorney, and the app takes the reading that gives notice. */
const OPEN = {
  summons:
    'A summons alone does not establish that the time runs: the rule speaks of an arrest, and no decision on a summons was found. Give the notice as if it does.',
  sentence:
    'Whether the 72 hours start at the plea or verdict or at the sentence is not settled. Give the notice after each.',
  weekend: 'The time ends on a weekend. Do not count on more time. Whether 1 Pa.C.S. § 1908 gives any is not settled.',
  daycare:
    'This offense is listed only for child day-care centers, group day-care homes and family child-care homes. Ask where the person works.',
  'school-listing':
    'Whether a school employee must report a listing under this rule is not settled. Advise the notice.',
  hour: 'The hour is not entered, so the time runs from the start of that day.',
  five: 'A drug felony counts here only if it was committed within the five years before the check. Enter the offense date.',
  parent: 'The foster or adoptive parent gives this notice, not the person charged.',
  eighteen: 'The rule says “over 18.” Exactly 18 is treated as covered until an attorney decides.',
  late: 'A late notice is not by itself a willful failure. Ask why it came late, and keep what shows when it was given.',
};
/* Why the delivery that was entered does not count. The notice then stands as if none had been. */
const oddWords = r =>
  r.odd
    ? `Notice not confirmed: ${
        r.odd === 'spoken' || r.odd === 'else'
          ? `the one given ${isTime(r.given) ? 'at' : 'on'} ${at(r.given)}, ${
              r.odd === 'else' ? `did not go to ${r.duty.to}` : 'was not in writing'
            }`
          : r.odd === 'gap'
          ? `there was no ${at(r.given)}, because the clocks went forward`
          : `the time entered for it, ${at(r.given)}, ${
              r.odd === 'future' ? 'is still to come' : `comes before ${WHAT[r.event.kind]}`
            }`
      }. `
    : r.planned && !r.given
    ? `Planned for ${at(r.planned)}. Enter when it was given. `
    : '';
/* One sentence on where the notice stands. On paper nothing counts down. */
function standing(r, paper) {
  const e = r.event && WHAT[r.event.kind],
    end = r.due && timeWords(r.due),
    /* The last moment at which the time can have ended. */
    last = r.until ? timeWords(r.until) + ' at the latest' : end,
    /* What is still missing before a delivery is more than a claim. */
    ask = [
      !['yes', 'no'].includes(r.written) && 'whether it was in writing',
      r.got !== 'yes' && 'who received it',
    ].filter(Boolean),
    proof =
      (r.proof === 'yes' ? '' : ' No proof of delivery is entered.') +
      (ask.length ? ` Enter ${ask.join(' and ')}.` : '');
  switch (r.status) {
    case 'due':
      return `${oddWords(r)}${
        r.left === 0 && !paper
          ? `Due now: the 72 hours end at ${end}.`
          : `Due by ${end}, 72 hours after ${r.hourUnknown ? 'the start of the day of ' : ''}${e}.${
              paper ? '' : ` ${spanWords(r.left)} left.`
            }`
      }`;
    case 'maybe':
      return `${oddWords(r)}The 72 hours after ${e} may have ended. They end ${between(r)}, and that turns on ${hourOf(
        r,
      )}. Give the notice now.`;
    case 'overdue':
      return `${oddWords(r)}The 72 hours after ${e} ended at ${last}. ${
        paper ? 'If the notice was not given, give it now.' : 'Give the notice now anyway.'
      }`;
    case 'open':
      return `${oddWords(r)}${
        r.early
          ? `The day entered for ${e}, ${dayWords(dayOf(r.event.at))}, is still to come. Check it.`
          : `The day of ${e} is not entered.`
      } The notice may already be due.`;
    case 'ahead':
      return `Due by ${end}, 72 hours after ${e}.`;
    case 'given':
      return (
        (!r.due
          ? `${given(r.given)}. The day of ${e} is not entered, so the app cannot say if it was in time.`
          : r.exact
          ? `${given(r.given)}, exactly when the 72 hours ended.`
          : `${given(r.given)}, in time.`) + proof
      );
    case 'late':
      return `${given(r.given)}, after the 72 hours had ended at ${last}.${proof}`;
    case 'check':
      return r.until
        ? `${given(r.given)}. Whether that was in time turns on ${hourOf(r)}. The 72 hours end ${between(r)}.${
            isTime(r.given) ? '' : ' Enter the hour of the notice too.'
          }`
        : `Given on the last day. The time ended at ${end}. Enter the hour it was given.`;
    case 'counsel':
      return 'This role may be covered. The lawyer decides today whether notice is due, to whom, and in what words.';
    default:
      return r.rule === 'educator-notice'
        ? 'Ask today whether the person is an educator. If so, a criminal complaint, an information or an indictment starts 72 hours to report it to the school, even without an arrest.'
        : r.which
        ? 'Ask in private which role it is. Written notice may be due within 72 hours of the arrest.'
        : 'Ask in private about paid or volunteer work with children. Written notice may be due within 72 hours of the arrest.';
  }
}
const pointsOf = r =>
  [
    r.by === 'parent' && OPEN.parent,
    r.gap &&
      `There was no ${at(
        r.event.at,
      )}: the clocks went from 2:00 to 3:00 a.m. Ask for the right hour. Until then the whole day counts.`,
    r.hourUnknown && !r.gap && (!r.given || r.odd) && `${OPEN.hour} It can end as late as ${timeWords(r.until)}.`,
    r.twice &&
      `${hourWords(r.event.at)} came twice on ${dayWords(
        dayOf(r.event.at),
      )}, because the clocks went back. Ask which one it was. Counted from the second one, the time ends at ${timeWords(
        r.until,
      )}.`,
    r.event && OPEN[r.event.kind],
    r.status === 'late' && OPEN.late,
    /* Where the section asks for no writing, its own words say what to do. */
    r.given && r.written === 'no' && !r.duty.writing && r.duty.how,
    r.due && (!r.given || r.odd) && isWeekend(dayOf(r.due)) && OPEN.weekend,
    r.five && OPEN.five,
    r.age18 && OPEN.eighteen,
    ...r.why.map(w => OPEN[w] || w),
    r.unnamed &&
      `This is due if the ${r.event.kind === 'sentence' ? 'sentence' : 'plea or verdict'} was for ${namesOf(
        r.counts,
      )}.`,
  ].filter(Boolean);
/* The client is told what to do and by when, in the words of content/plain.json. line: the same for one of several events in one task (clientBlocks). */
function clientOf(r) {
  const p = plain.duties[r.rule],
    known = !['ask', 'counsel'].includes(r.status),
    e = r.event && YOURS[r.event.kind],
    after = r.event && (FROM[r.event.kind] || e),
    end = r.due && timeWords(r.due),
    last = r.until ? timeWords(r.until) + ' at the latest' : end,
    NOW = 'Call your lawyer today. Give the notice now, even though it is late.',
    MAYBE = 'may already have ended. Call your lawyer today, and give the notice now.',
    say = {
      due: ['end at', end],
      ahead: ['end at', end],
      overdue: ['ended at', last],
    }[r.status],
    when = say
      ? `The 72 hours after ${after} ${say.join(' ')}.${r.status === 'overdue' ? ' ' + NOW : ''}`
      : {
          maybe: `The 72 hours after ${after} ${MAYBE}`,
          open: `The 72 hours run from the day ${
            FROM[r.event && r.event.kind] || 'of ' + e
          }, and that day is not on this page. The notice may already be due. Call your lawyer today.`,
          late: 'The notice was late. Talk to your lawyer about it.',
          check: 'Ask your lawyer whether the notice was given within the 72 hours.',
          given: r.loose
            ? 'Show your lawyer the notice that was given and any proof of delivery.'
            : 'The notice was given. Keep the proof.',
        }[r.status];
  return {
    title: p.title,
    first: [...(known ? (r.fact && p.fact) || p.yes : p.ask).map(t => t.replace('{0}', e)), when]
      .filter(Boolean)
      .join(' '),
    more: p.more,
    line:
      e &&
      `${cap(FROM[r.event.kind] ? 'word of ' + e : e)}: ${
        say
          ? `the 72 hours ${say.join(' ')}.${r.status === 'overdue' ? ' ' + NOW : ''}`
          : r.status === 'maybe'
          ? `the 72 hours ${MAYBE}`
          : r.status === 'open'
          ? 'its day is not on this page. The 72 hours may already have ended. Call your lawyer today.'
          : 'ask your lawyer whether the notice was given within the 72 hours.'
      }`,
  };
}
const LEFT = {
  none: 'You answered that there is no work or volunteering with children.',
  young: 'You answered that the resident is under 18.',
  old: 'The offense date is more than five years before the event.',
};
/* hits: every charge as filed, with the ids of the rules it matches (model.js). */
export function dutyView(state, hits) {
  const now = state.now || nowHere(),
    { rows, left } = dutiesOf({
      list: CHILDREN,
      person: state.profile,
      hits,
      events: state.events || [],
      now,
      paper: risksOf(state).paper,
    }),
    risks = riskView(state, hits, now, RISKS);
  return {
    duties: [
      ...rows.map(r => ({
        ...r,
        key: r.rule + ':' + (r.event ? r.event.id : r.status),
        /* now: something to do or to ask today. later: done, or not yet begun. */
        now: ['overdue', 'maybe', 'due', 'open', 'counsel', 'ask', 'check'].includes(r.status),
        title: r.status === 'ask' && r.rule !== 'educator-notice' ? 'Work with children' : r.duty.title,
        when: standing(r),
        paper: standing(r, true),
        because: r.counts.length ? namesOf(r.counts) : '',
        points: pointsOf(r),
        client: clientOf(r),
      })),
      ...risks.rows,
    ]
      .map(r => ({ ...r, by: r.due ? byWords(r.due) : '' }))
      .sort(byUrgency),
    dutiesOut: [
      ...left.map(x => ({
        title: x.duties.map(d => d.title).join('; '),
        why: LEFT[x.why],
        cite: x.duties[0].cite,
      })),
      ...risks.out,
    ],
  };
}
