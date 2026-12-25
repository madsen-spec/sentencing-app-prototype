/* Written notices that can be due before any conviction. rules/duties.json holds the words, the offenses and the authority. This file decides which event starts which notice, when the time ends, and what is still unknown.
 *
 * Three rules keep a duty from disappearing:
 *   Each event has a clock of its own. A later event adds a notice and never replaces one.
 *   A count that is withdrawn, reduced, left out of an offer or taken off the list still belongs to the arrest.
 *   An answer nobody gave is a question, not a no. An unknown hour counts from the start of the day. An unknown day means the notice may already be due.
 */
import { isDay, isTime, dayOf, instant, plusHours } from './calendar.mjs';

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
/* The time a notice is due and where it stands. A notice given at the last minute of the 72 hours is on time; one minute later is not. */
export function clockOf(event, hours, now, given = '') {
  const at = event.at || '',
    day = isDay(at),
    start = isTime(at) ? at : day ? at + 'T00:00' : '',
    due = start ? plusHours(start, hours) : '',
    when = isTime(given) ? given : '',
    on = !when && isDay(given) ? given : '';
  let state;
  if (when || on)
    state = !due
      ? 'given'
      : when
      ? instant(when) <= instant(due)
        ? 'given'
        : 'late'
      : on < dayOf(due)
      ? 'given'
      : on > dayOf(due) || due.slice(11, 16) === '00:00'
      ? 'late'
      : 'check';
  else
    state = !due ? 'open' : instant(now) > instant(due) ? 'overdue' : instant(now) < instant(start) ? 'ahead' : 'due';
  return { due, state, left: due ? instant(due) - instant(now) : null, hourUnknown: day };
}
const ORDER = ['overdue', 'due', 'open', 'counsel', 'ask', 'check', 'ahead', 'late', 'given'];
/* list     the duties of rules/duties.json
 * person   the private answers
 * hits     every charge as filed, every charge that was filed and later left the list (gone), and the charges of an offer (offer): { uid, n, name, rules, offenseDate, out }. out: withdrawn, or not guilty
 * events   { id, kind, at, counts: [uids of the counts a plea, verdict or sentence was for], given: { rule: time }, proof: { rule: true } }
 * Returns the notices, the most urgent first, and what an answer left out. */
export function dutiesOf({ list, person, hits, events = [], now }) {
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
    const mine = roles.filter(r => OWES[r] === duty.id);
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
    for (const e of all) {
      if (extra ? e.kind !== 'listing' : !duty.events.includes(e.kind)) continue;
      const chosen =
          (e.counts || []).length && !OPENING.includes(e.kind)
            ? hits.filter(h => e.counts.includes(h.uid))
            : filed.filter(h => OPENING.includes(e.kind) || (!h.gone && !h.out)),
        c = e.kind === 'listing' ? { answer: 'yes', hits: [], why: [] } : covered(duty, chosen, mine, dayOf(e.at));
      if (c.answer === 'no') {
        if (c.old) left.push({ why: 'old', duties: [duty] });
        continue;
      }
      const t = clockOf(e, duty.hours, now, (e.given || {})[duty.id]);
      push(duty, t.state, {
        event: e,
        due: t.due,
        left: t.left,
        hourUnknown: t.hourUnknown,
        counts: c.hits,
        five: !!c.five,
        fact: !!c.fact,
        /* A conviction event that names no counts: the notice is due if one of these is among them. */
        unnamed: RESULT.includes(e.kind) && !(e.counts || []).length && filed.length > 1,
        why: [...c.why, ...(extra ? ['school-listing'] : [])],
        given: (e.given || {})[duty.id] || '',
        proof: !!(e.proof || {})[duty.id],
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
