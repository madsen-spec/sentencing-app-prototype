/* Written notices that can be due before any conviction. rules/duties.json holds the words, the offenses and the authority. This file decides which event starts which notice, when the time ends, and what is still unknown.
 *
 * Four rules keep a duty from disappearing:
 *   Each event has a clock of its own. A later event adds a notice and never replaces one.
 *   A count that is withdrawn, reduced, left out of an offer or taken off the list still belongs to the arrest.
 *   An answer nobody gave is a question, not a no. An unknown hour counts from the start of the day, and nothing is called late until every hour of that day would make it late. An unknown day means the notice may already be due.
 *   Only a delivery that can have happened closes a notice: one that is dated before the event, or later than now, does not.
 */
import { isDay, isTime, isGap, isTwice, dayOf, instant, span, stamp } from './calendar.mjs';

/* A school employee can also be an educator, with a report of its own. */
const EDUCATOR = 'educator-notice';
/* Which notice belongs to which role with children. “edge” is a role that may be covered: the lawyer decides that, not the app. */
export const OWES = {
  employee: 'cps-notice',
  volunteer: 'cps-notice',
  daycare: 'cps-notice',
  school: 'school-notice',
  foster: 'home-notice',
  resident: 'home-notice',
  host: 'home-notice',
};
export const rolesOf = person => [].concat((person && person.childRole) || []).filter(Boolean);
/* no      the answer rules the duty out
 * known   at least one role was named
 * which   works with children, but nobody said how
 * ask     not asked yet */
export const childAnswer = person => {
  const roles = rolesOf(person);
  return (person && person.children === false) || (roles.length && roles.every(r => r === 'none'))
    ? 'no'
    : roles.some(r => r !== 'none')
    ? 'known'
    : person && person.children
    ? 'which'
    : 'ask';
};

/* The events that open a criminal case. One of them has happened in every case, so without a date the notice may already be due. */
export const OPENING = ['arrest', 'summons'];
/* The charging papers. For an educator each of them counts as an indictment, 24 P.S. § 2070.1b, so the time can run without an arrest. Every case has one of them. */
export const PAPERS = ['complaint', 'information', 'indictment'];
export const RESULT = ['conviction', 'sentence'];

const YEARS = 5;
const addYears = (day, n) => String(+day.slice(0, 4) + n) + day.slice(4);
/* Whether an arrest for this charge, or a conviction of it, would bar the position. hit.rules holds the ids of the rules that match the charge. hit.maybe holds the ones that only a fact would bring, such as one about an earlier conviction, with the words of that fact. */
function fits(duty, hit, roles, day) {
  const has = id => hit.rules.includes(id),
    fact = id => (hit.maybe || {})[id],
    w = duty.when,
    listed = (w.sure || []).filter(has);
  if (listed.some(id => !fact(id))) return { answer: 'yes' };
  const facts = [...new Set(listed.map(fact))],
    why = facts.map(f => `This is due only if ${f}. Settle that today, before the time ends.`);
  let old = false;
  if ((w.five || []).some(has)) {
    /* 23 Pa.C.S. § 6344(c)(3): a drug felony counts only when it was committed within the five years before the check. The anniversary itself is treated as still inside. */
    if (hit.offenseDate && day) {
      if (addYears(hit.offenseDate, YEARS) >= day) return { answer: 'yes' };
      old = true;
    } else return { answer: 'yes', note: 'five' };
  }
  if ((w.daycare || []).some(has)) {
    if (roles.includes('daycare')) return { answer: 'yes' };
    why.push('daycare');
  }
  for (const [id, words] of w.open || []) if (has(id)) why.push(words);
  /* fact: nothing but such a fact is open. */
  return why.length ? { answer: 'open', why, fact: why.length === facts.length } : { answer: 'no', old };
}
/* All charges of one event together. One covered charge is enough. */
function covered(duty, hits, roles, day) {
  const l = hits.map(h => ({ h, f: fits(duty, h, roles, day) })),
    yes = l.filter(x => x.f.answer === 'yes'),
    open = l.filter(x => x.f.answer === 'open'),
    use = yes.length ? yes : open;
  return {
    answer: yes.length ? 'yes' : open.length ? 'open' : 'no',
    hits: use.map(x => x.h),
    five: yes.length > 0 && yes.every(x => x.f.note === 'five'),
    why: yes.length ? [] : [...new Set(open.flatMap(x => x.f.why))],
    fact: use === open && open.length > 0 && open.every(x => x.f.fact),
    old: !use.length && l.some(x => x.f.old),
  };
}
const HOUR = 36e5,
  isAny = t => isDay(t) || isTime(t);
/* What is wrong with the time that was entered for a step.
 * gap     that hour never was
 * future  it is still to come
 * before  it comes before the event, whatever its hour */
export const oddOf = (done, now, event = null) =>
  !isAny(done)
    ? ''
    : isGap(done)
    ? 'gap'
    : span(done)[0] > instant(now)
    ? 'future'
    : event && span(done)[1] < event[0]
    ? 'before'
    : '';
/* The time a notice is due and where it stands. A notice given at the last minute of the 72 hours is on time; one minute later is not.
 * due    the last moment. With an unknown hour the time can end at more than one, and this is the first of them
 * until  the last of them, where there is more than one
 * state  maybe: the time may have ended. check: a notice was given, and whether that was in time turns on an hour
 * odd    why the entered delivery does not count (oddOf). The notice then stands as if nothing had been entered */
export function clockOf(event, hours, now, given = '') {
  const at = event.at || '',
    from = isAny(at) ? span(at) : null,
    ends = from && from.map(ms => ms + hours * HOUR),
    odd = oddOf(given, now, from),
    done = isAny(given) && !odd ? span(given) : null,
    present = instant(now),
    /* An hour that never was says no more than its day. */
    hourUnknown = isDay(at) || isGap(at);
  let state;
  if (done) state = !ends || done[1] <= ends[0] ? 'given' : done[0] > ends[1] ? 'late' : 'check';
  else
    state = !ends
      ? 'open'
      : present > ends[1]
      ? 'overdue'
      : present > ends[0]
      ? 'maybe'
      : present < from[0]
      ? 'ahead'
      : 'due';
  return {
    due: ends ? stamp(ends[0]) : '',
    /* The end of a day is the midnight that ends it. */
    until: ends && ends[1] > ends[0] ? stamp(ends[1] + (hourUnknown ? 6e4 : 0)) : '',
    state,
    left: ends ? ends[0] - present : null,
    /* Given in the very minute in which the time ended. */
    exact: !!done && !!ends && done[0] === done[1] && ends[0] === ends[1] && done[0] === ends[0],
    hourUnknown,
    gap: isGap(at),
    twice: isTwice(at),
    odd,
  };
}
/* A delivery that was still to come when it was written down is a plan, and time passing does not make it a delivery. It is kept apart, under planned, until somebody enters when the notice was given. now: when it was written down. */
export const plansApart = (events, now) =>
  events.map(e => {
    const l = Object.entries((e && e.given) || {}),
      ahead = l.filter(([, t]) => oddOf(t, now) === 'future');
    return ahead.length
      ? {
          ...e,
          given: Object.fromEntries(l.filter(x => !ahead.includes(x))),
          planned: { ...e.planned, ...Object.fromEntries(ahead) },
        }
      : e;
  });
const ORDER = ['overdue', 'maybe', 'due', 'open', 'counsel', 'ask', 'check', 'ahead', 'late', 'given'];
/* list     the duties of rules/duties.json
 * person   the private answers
 * hits     every charge as filed, every charge that was filed and later left the list (gone), and the charges of an offer (offer): { uid, n, name, rules, offenseDate, out }. out: withdrawn, or not guilty
 * events   { id, kind, at, counts: [uids of the counts a plea, verdict or sentence was for], given: { rule: time }, planned: { rule: time }, got, written, proof: { rule: 'yes' or 'no' } }
 *          got: it went to the one the rule names. written: it was in writing. proof: something shows the delivery
 * paper    the charging paper on file, where somebody has entered it
 * Returns the notices, the most urgent first, and what an answer left out. */
export function dutiesOf({ list, person, hits, events = [], now, paper = '' }) {
  const answer = childAnswer(person),
    roles = rolesOf(person).filter(r => r !== 'none'),
    rows = [],
    left = [],
    all = events.some(e => OPENING.includes(e.kind)) ? events : [{ id: 'first', kind: 'arrest', at: '' }, ...events],
    listed = events.filter(e => e.kind === 'listing');
  /* An arrest is for the charges as filed. An offer, or a count dropped later, changes nothing about it. */
  const filed = hits.filter(h => !h.offer),
    touched = list.filter(d => covered(d, filed, ['daycare'], '').answer !== 'no');
  if (answer === 'no') {
    if (touched.length || listed.length) left.push({ why: 'none', duties: touched.length ? touched : list });
    return { rows, left };
  }
  const push = (duty, kind, more) =>
    rows.push({ rule: duty.id, area: duty.area, duty, due: '', counts: [], why: [], ...more, status: kind });
  if (answer !== 'known') {
    if (touched.length || listed.length)
      push(touched.find(d => d.id === 'cps-notice') || touched[0] || list[0], 'ask', {
        which: answer === 'which',
        counts: covered(touched[0] || list[0], filed, ['daycare'], '').hits,
      });
    return { rows, left };
  }
  if (roles.includes('edge') && (touched.length || listed.length)) {
    const d = touched.find(x => x.id === 'cps-notice') || list[0];
    push(d, 'counsel', { counts: covered(d, filed, ['daycare'], '').hits });
  }
  for (const duty of list) {
    const mine = roles.filter(r => OWES[r] === duty.id || (r === 'school' && duty.id === EDUCATOR));
    /* A school employee under the School Code: whether word of a listing must be reported too is open, so the lawyer is told to advise it. */
    const extra = !mine.length && duty.id === 'cps-notice' && roles.includes('school');
    if (!mine.length && !extra) continue;
    /* A resident of a foster or adoptive home counts from the age of 18. The text says “over 18”; exactly 18 is treated as covered. */
    const age = person.homeAge === undefined || person.homeAge === '' ? null : +person.homeAge,
      young = mine.length && mine.every(r => r === 'resident') && age !== null && age < 18;
    if (young) {
      left.push({ why: 'young', duties: [duty] });
      continue;
    }
    /* The report of an educator is for some of the people who work at a school. Until somebody has said whether this is one of them, it is a question. */
    if (duty.id === EDUCATOR && person.educator !== 'yes') {
      const c = covered(duty, filed, mine, '');
      if (person.educator !== 'no' && c.answer !== 'no') push(duty, 'ask', { counts: c.hits, why: c.why, paper });
      continue;
    }
    const papers = duty.events.some(k => PAPERS.includes(k)) && !events.some(e => PAPERS.includes(e.kind));
    for (const e of papers ? [{ id: 'paper', kind: paper || 'complaint', at: '' }, ...events] : all) {
      if (extra ? e.kind !== 'listing' : !duty.events.includes(e.kind)) continue;
      const first = OPENING.includes(e.kind) || PAPERS.includes(e.kind),
        chosen =
          (e.counts || []).length && !first
            ? hits.filter(h => e.counts.includes(h.uid))
            : filed.filter(h => first || (!h.gone && !h.out)),
        c = e.kind === 'listing' ? { answer: 'yes', hits: [], why: [] } : covered(duty, chosen, mine, dayOf(e.at));
      if (c.answer === 'no') {
        if (c.old) left.push({ why: 'old', duties: [duty] });
        continue;
      }
      const said = k => (e[k] || {})[duty.id] || '',
        /* A delivery to somebody else closes nothing, and neither does one by word of mouth where the section asks for writing. */
        fault =
          said('given') && (said('got') === 'no' ? 'else' : duty.writing && said('written') === 'no' ? 'spoken' : ''),
        t = clockOf(e, duty.hours, now, fault ? '' : said('given')),
        /* A plea, a verdict and a sentence can be planned. Any other event that is still to come is a slip. */
        early = t.state === 'ahead' && !RESULT.includes(e.kind),
        { state, ...clock } = early ? { ...t, due: '', until: '', left: null } : t;
      push(duty, early ? 'open' : state, {
        event: e,
        ...clock,
        early,
        counts: c.hits,
        five: !!c.five,
        fact: !!c.fact,
        /* A conviction event that names no counts: the notice is due if one of these is among them. */
        unnamed: RESULT.includes(e.kind) && !(e.counts || []).length && filed.length > 1,
        why: [...c.why, ...(extra ? ['school-listing'] : [])],
        odd: clock.odd || fault || '',
        given: said('given'),
        planned: said('planned'),
        got: said('got'),
        written: said('written'),
        proof: said('proof'),
        /* What was entered is a claim until all of this is there. */
        loose:
          !!said('given') &&
          (said('got') !== 'yes' || said('proof') !== 'yes' || !['yes', 'no'].includes(said('written'))),
        by: mine.includes('resident') && !mine.includes('foster') ? 'parent' : 'self',
        age18: mine.includes('resident') && age === 18,
      });
    }
  }
  rows.sort(
    (a, b) =>
      ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || (a.due && b.due ? instant(a.due) - instant(b.due) : 0),
  );
  return { rows, left };
}

/* Approval of a foster or adoptive home, 23 Pa.C.S. § 6344(o), (p). The applicant has no test of age or days. For a person who lives there both count: 18 or older at the decision, and at least 30 days in one calendar year. Days of two years are not added together, and they need not be in a row. */
export function homeBar({ who, age, days }) {
  if (who === 'applicant') return { answer: 'yes' };
  const a = age === '' || age === undefined ? null : +age,
    d = days === '' || days === undefined ? null : +days;
  if (a !== null && a < 18) return { answer: 'no', why: 'age' };
  if (d !== null && d < 30) return { answer: 'no', why: 'days' };
  return a === null || d === null
    ? { answer: 'open', needs: [a === null && 'age', d === null && 'days'].filter(Boolean) }
    : { answer: 'yes' };
}
