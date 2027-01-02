/* Does the law in this copy cover the day that decides?
 *
 * rules/changes.json names every known change in the law that touches the app: the first day of the later law, the event whose day decides, which text this copy holds, and the lines and rules it reaches.
 * This file compares days and nothing else. It states no law and approves nothing. Days are calendar days, written YYYY-MM-DD, never hours.
 *
 * A blank day stays unknown. The day of the device is never taken for the day of an event: it serves only for the age of the copy, and for a change that has taken effect since the check.
 * The day on which a source printed a change (posted) is not read here. A later posting is not a change in the law.
 *
 * The state of an output:
 *   good     no known change decides it, or the day lies where this copy holds the law
 *   soon     the day is blank and the change lies ahead. The output holds for an event before that day
 *   ahead    the later text applies. This copy was made before it took effect and holds it
 *   date     the output turns on a day that is not entered
 *   review   which law applies on this day is not settled
 *   crosses  the day lies on the far side of a change whose text this copy does not hold. No definitive result
 *   line     the listing was not in force on the day of the offense. No figures
 *   outside  the offense is older than the Eighth Edition. No figures and no consequences
 */
import { dayWords, daysBetween, isDay, plusDays } from './calendar.mjs';

export const FIRST_DAY = '2024-01-01';
export const MAX_AGE = 60;
export const STATES = ['good', 'soon', 'ahead', 'date', 'review', 'crosses', 'line', 'outside'];
const rank = s => STATES.indexOf(s);
export const worse = (a, b) => (rank(b) > rank(a) ? b : a);
/* The outputs that make up a sentence. Where one of them has no law behind it, none of them prints. */
export const FIGURES = ['score', 'range', 'grade', 'maximum', 'minimum', 'fine'];
/* The days that can decide. An offense cannot lie ahead of the work on the case. The others can. */
export const EVENTS = [
  'offense',
  'hearing',
  'plea',
  'sentencing',
  'license',
  'release',
  'filing',
  'program',
  'suspicion',
  'now',
];

let table = { checked: '', read: '', changes: [], authorities: [], sources: [], postings: [] };
const pad = n => String(n).padStart(4, '0');
/* “L2706-L2717” is every line from one to the other. “*” is every count. */
const spread = list =>
  new Set(
    list.flatMap(x => {
      const [, a, b] = /^L(\d{4})-L(\d{4})$/.exec(x) || [];
      return a ? Array.from({ length: +b - +a + 1 }, (_, i) => 'L' + pad(+a + i)) : [x];
    }),
  );
/* checked: the day on which the rules of this copy were last compared with their sources. The table may have been read again since. */
export function useChanges(t, checked = t.checked) {
  table = {
    ...t,
    checked,
    read: t.checked,
    changes: t.changes.map(c => ({ ...c, at: spread(c.lines) })),
  };
}
export const known = () => table;
export const changeOf = id => table.changes.find(c => c.id === id);
/* The first day of the later law as it is printed. Where two days are possible and nobody has settled which one counts, both stand there: “December 26 or December 28, 2026.” say: how one day is written. */
export function startOf(c, say = dayWords) {
  if (!c.or) return say(c.date);
  const year = c.date.slice(0, 4),
    first = say(c.date);
  return `${c.or.startsWith(year) ? first.replace(', ' + year, '') : first} or ${say(c.or)}`;
}

/* ---- the age of the copy ---- */
/* Exactly 60 days after the check the copy is not yet old. A device whose day lies before the check cannot say how old the copy is. */
export function ageOf(checked, today) {
  if (!isDay(checked) || !isDay(today) || today < checked) return { state: 'clock', days: null };
  const days = daysBetween(checked, today);
  return { state: days > MAX_AGE ? 'old' : 'fresh', days };
}
/* The changes that took effect after the check, up to and with today. One is enough to say so, however young the copy is. A change that no statement of this app turns on is listed and brings no warning. */
export const passedSince = (checked, today, list = table.changes) =>
  isDay(checked) && isDay(today)
    ? list.filter(c => c.date > checked && c.date <= today && c.outputs.length).map(c => c.id)
    : [];
export const nextAfter = (today, list = table.changes) =>
  list.filter(c => c.date > today && c.outputs.length).sort((a, b) => (a.date < b.date ? -1 : 1))[0] || null;

/* ---- one change against one day ---- */
/* '' where the day is not known, 'open' on the days on which the start itself is in doubt, such as a start that falls on a weekend. */
export const sideOf = (c, day) =>
  !isDay(day) ? '' : day < c.date ? 'before' : c.until && day <= c.until ? 'open' : 'after';
const holds = (c, side) => c.held === 'both' || c.held === side;
/* days: { offense, hearing, sentencing, license, release, filing, program, suspicion }. A plea is entered on the day of the hearing. The day on which a reporter had cause to suspect something is never taken from the offense. */
const dayFor = (c, days) => (c.event === 'plea' ? days.plea || days.hearing : days[c.event]) || '';
export function judge(c, days, late = []) {
  const passed = late.includes(c.id),
    fresh = c.date <= table.checked;
  /* A law about what a person is, has or asks for today. There is no day to enter. */
  if (c.event === 'now') {
    const on = fresh || passed;
    return {
      day: '',
      side: on ? 'after' : 'before',
      late: passed,
      state: !on ? 'soon' : !holds(c, 'after') ? 'crosses' : passed ? 'ahead' : 'good',
    };
  }
  const day = dayFor(c, days),
    side = sideOf(c, day),
    out = (state, more = {}) => ({ day, side, late: passed && side !== 'before', state, ...more });
  if (!side) return out(!fresh && !passed && c.event === 'offense' ? 'soon' : 'date');
  if (side === 'open') return out('review', { why: 'start' });
  if (side === 'before') {
    /* A state of things, such as a suspicion, can begin before the change and go on after it. */
    if (c.later && c.later.always) return out('review', { why: 'always' });
    /* The day that decides lies before the change, and an event that follows it does not. */
    for (const other of Object.keys(c.later || {})) {
      const d = dayFor({ event: other }, days);
      if (!isDay(d)) return out('date', { why: other });
      if (d >= c.date) return out('review', { why: other });
    }
    return out(holds(c, 'before') ? 'good' : c.scope ? 'outside' : 'crosses');
  }
  if (!holds(c, 'after')) return out('crosses');
  const open = c.open || {};
  if (open.always) return out('review', { why: 'always' });
  /* The act does not say what applies where another event came first. */
  for (const other of Object.keys(open)) {
    const d = dayFor({ event: other }, days);
    if (isDay(d) && d < c.date) return out('review', { why: other });
    if (!isDay(d)) return out('date', { why: other });
  }
  return out(fresh ? 'good' : 'ahead');
}

/* ---- the listing itself ---- */
const NUM = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/,
  MONTHS = 'January February March April May June July August September October November December'.split(' ');
const iso = t => {
  const n = NUM.exec(t || ''),
    w = /^([A-Z][a-z]+) (\d{1,2}), (\d{4})$/.exec(t || '');
  return n
    ? `${n[3]}-${n[1].padStart(2, '0')}-${n[2].padStart(2, '0')}`
    : w && MONTHS.includes(w[1])
    ? `${w[3]}-${String(MONTHS.indexOf(w[1]) + 1).padStart(2, '0')}-${w[2].padStart(2, '0')}`
    : '';
};
/* The first and the last day of a listing. eff is the Commission's own note, ends the table of replaced listings. */
export function spanOf(eff, ends) {
  const [a, b] = String(eff || '').split(' through ');
  return { from: iso(a), to: iso(b) || iso(ends && ends.through) };
}
/* 'early' and 'late': the offense lies before or after the listing. */
export const fitOf = (span, day) =>
  !span || (!span.from && !span.to) || !isDay(day)
    ? ''
    : span.from && day < span.from
    ? 'early'
    : span.to && day > span.to
    ? 'late'
    : '';

/* ---- one count ---- */
/* count: { line: 'L2706' or 'own:…' or '', span, rules: [ids], days }. Every change that reaches the count, with its state, and the state of the listing. */
export function ofCount({ line = '', span = null, rules = [], days = {} }, late = []) {
  let marks = [];
  for (const c of table.changes) {
    if (!c.outputs.length) continue;
    const onLine = c.at.has('*') || c.at.has(line),
      on = c.rules.filter(id => rules.includes(id));
    if (onLine || on.length) marks.push({ change: c, line: onLine, rules: on, ...judge(c, days, late) });
  }
  /* A conviction or a program: once one of the two days is entered, the other is not missing. */
  marks = marks.filter(
    m => !(m.change.either && !m.side && marks.some(o => o.change.id === m.change.either && o.side)),
  );
  const fit = fitOf(span, days.offense),
    /* The change that ended the listing, for a later offense, or that began it, for an earlier one. On a day on which its start is in doubt neither listing is refused. */
    edge = fit === 'late' ? plusDays(span.to, 1) : fit === 'early' ? span.from : '',
    turn = edge && marks.find(m => m.line && m.change.date === edge),
    figures = marks.filter(m => m.line && m.change.outputs.some(o => FIGURES.includes(o)));
  let state = 'good';
  figures.forEach(m => (state = worse(state, m.state)));
  if (fit && !(turn && turn.side === 'open')) state = worse(state, 'line');
  return {
    marks,
    fit: fit && !(turn && turn.side === 'open') ? fit : '',
    turn: turn || null,
    figures: state,
    closed: ['crosses', 'line', 'outside'].includes(state),
  };
}
/* The gravest mark of one rule, or null. */
export const ruleMark = (marks, id) =>
  marks
    .filter(m => m.rules.includes(id))
    .reduce(
      (a, m) => (!a || rank(m.state) > rank(a.state) || (m.state === a.state && m.change.date > a.change.date) ? m : a),
      null,
    );
/* For each output of a count: { score: {state, change, event, day}, …, rules: { id: {…} } }. An output that no change reaches is good, as far as this table goes. */
export function outputsOf(count, late = []) {
  const c = ofCount(count, late),
    say = m => ({ state: m.state, change: m.change.id, event: m.change.event, day: m.day }),
    out = { rules: {} };
  for (const k of FIGURES) {
    const m = c.marks
      .filter(x => x.line && x.change.outputs.includes(k))
      .reduce((a, x) => (!a || rank(x.state) > rank(a.state) ? x : a), null);
    out[k] = m ? say(m) : { state: 'good', change: '', event: '', day: '' };
    if (c.fit)
      out[k] = { state: 'line', change: c.turn ? c.turn.change.id : '', event: 'offense', day: count.days.offense };
  }
  for (const id of count.rules || []) {
    const m = ruleMark(c.marks, id);
    out.rules[id] = m ? say(m) : { state: 'good', change: '', event: '', day: '' };
  }
  return out;
}

/* ---- what the app cites ---- */
/* The label of a decision, act or draft that is not plain law in force, or null. A label the citation already carries is not said twice. */
export const authorityOf = cite => table.authorities.find(a => String(cite || '').includes(a.find)) || null;
const SAYS =
  /effective|as in force|proposed|non-?precedential|unreported|(?:appeal|review|cert\.?) (?:granted|pending)/i;
export const labelOf = cite => {
  const a = authorityOf(cite);
  return a && a.status !== 'in force' && !SAYS.test(cite) ? a.status : '';
};
/* How far a source had been published when it was read. A law signed after that day is not in it. */
export const lagOf = cites => table.sources.filter(s => s.find && cites.some(c => new RegExp(s.find).test(c)));
