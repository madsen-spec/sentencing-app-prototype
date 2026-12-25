/* The notices that can be due now, in words for the screen, the reports and the client. The engine decides which are due and when (engine/duties.mjs). rules/duties.json and content/plain.json hold the sentences.
   Nothing here is a clearance: where no notice is shown, the app has found none for the answers given. */
import data from '../../rules/duties.json';
import plain from '../../content/plain.json';
import { dutiesOf } from '../engine/duties.mjs';
import { askVictim, byUrgency } from '../engine/risks.mjs';
import { dayOf, dayWords, hourWords, isTime, isWeekend, nowHere, spanWords, timeWords } from '../engine/calendar.mjs';
import { namesOf } from './model.js';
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
  ['conviction', 'Plea or verdict'],
  ['sentence', 'Sentence'],
  ['listing', 'Told of a founded or indicated child abuse listing'],
];
const WHAT = {
  arrest: 'the arrest',
  summons: 'the summons',
  conviction: 'the plea or verdict',
  sentence: 'the sentence',
  listing: 'word of the listing',
};
const YOURS = {
  arrest: 'your arrest',
  summons: 'your summons',
  conviction: 'your plea or the verdict',
  sentence: 'your sentence',
  listing: 'word of the listing',
};
/* “9:15 a.m. on December 21, 2026”, or the day alone. */
const at = t => (isTime(t) ? `${hourWords(t)} on ${dayWords(dayOf(t))}` : dayWords(t));
/* What is not settled about a notice. Each is a question for the attorney, and the app takes the reading that gives notice. */
const OPEN = {
  summons: 'Whether a summons counts as an arrest here is not settled. Give the notice as if it does.',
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
};
/* One sentence on where the notice stands. On paper nothing counts down. */
function standing(r, paper) {
  const e = r.event && WHAT[r.event.kind],
    end = r.due && timeWords(r.due);
  switch (r.status) {
    case 'due':
      return `Due by ${end}.${paper ? '' : ` ${spanWords(r.left)} left.`}`;
    case 'overdue':
      return paper
        ? `The 72 hours ended at ${end}. If the notice was not given, give it now.`
        : `The 72 hours ended at ${end}. Give the notice now anyway.`;
    case 'open':
      return `The day of ${e} is not entered. The notice may already be due.`;
    case 'ahead':
      return `Due by ${end}, 72 hours after ${e}.`;
    case 'given':
      return r.due
        ? `Given at ${at(r.given)}, in time.`.replace(/^Given at (?=[A-Z])/, 'Given on ')
        : `Given on ${at(r.given)}. The day of ${e} is not entered, so the app cannot say if it was in time.`;
    case 'late':
      return `Given ${isTime(r.given) ? 'at' : 'on'} ${at(r.given)}, after the 72 hours had ended at ${end}.`;
    case 'check':
      return `Given on the last day. The time ended at ${end}. Enter the hour it was given.`;
    case 'counsel':
      return 'This role may be covered. The lawyer decides today whether notice is due, to whom, and in what words.';
    default:
      return r.which
        ? 'Ask in private which role it is. Written notice may be due within 72 hours of the arrest.'
        : 'Ask in private about paid or volunteer work with children. Written notice may be due within 72 hours of the arrest.';
  }
}
const pointsOf = r =>
  [
    r.by === 'parent' && OPEN.parent,
    r.hourUnknown && !r.given && OPEN.hour,
    r.event && OPEN[r.event.kind],
    r.due && !r.given && isWeekend(dayOf(r.due)) && OPEN.weekend,
    r.five && OPEN.five,
    r.age18 && OPEN.eighteen,
    ...r.why.map(w => OPEN[w] || w),
    r.unnamed &&
      `This is due if the ${r.event.kind === 'sentence' ? 'sentence' : 'plea or verdict'} was for ${namesOf(
        r.counts,
      )}.`,
  ].filter(Boolean);
/* The client is told what to do and by when, in the words of content/plain.json. */
function clientOf(r) {
  const p = plain.duties[r.rule],
    known = !['ask', 'counsel'].includes(r.status),
    e = r.event && YOURS[r.event.kind],
    end = r.due && timeWords(r.due),
    when = {
      due: `The 72 hours after ${e} end at ${end}.`,
      ahead: `The 72 hours after ${e} end at ${end}.`,
      overdue: `The 72 hours after ${e} ended at ${end}. Call your lawyer today. Give the notice now, even though it is late.`,
      open: `The date of ${e} is not on this page. The notice may already be due. Call your lawyer today.`,
      late: 'The notice was late. Talk to your lawyer about it.',
      check: 'Ask your lawyer whether the notice was in time.',
      given: 'The notice was given. Keep the proof.',
    }[r.status];
  return {
    title: p.title,
    first: [...(known ? (r.fact && p.fact) || p.yes : p.ask), when].filter(Boolean).join(' '),
    more: p.more,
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
    { rows, left } = dutiesOf({ list: CHILDREN, person: state.profile, hits, events: state.events || [], now }),
    risks = riskView(state, hits, now, RISKS);
  return {
    duties: [
      ...rows.map(r => ({
        ...r,
        key: r.rule + ':' + (r.event ? r.event.id : r.status),
        /* now: something to do or to ask today. later: done, or not yet begun. */
        now: ['overdue', 'due', 'open', 'counsel', 'ask', 'check'].includes(r.status),
        title: r.status === 'ask' ? 'Work with children' : r.duty.title,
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
