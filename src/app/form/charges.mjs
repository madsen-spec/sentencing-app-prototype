/* From the checked answers of the intake form to a case. A written citation only finds lines of the app's list. A person picks one for each count, says whether it was an attempt, a solicitation or a conspiracy, and looks again wherever the paper and the line differ. No law is applied here. */
import { COUNTIES } from '../../engine/risks.mjs';
import { Logic } from '../model.js';
import { dayNow } from '../intake/decisions.mjs';
import { charges, dayOf, momentOf, offenseDay } from './answers.mjs';

/* “18 Pa.C.S. § 2702(a)(1)”, “18 2702 (A)(1)” and “18-2702a1” are written the same way here. (a.1) is another subsection than (a)(1), so its period stays, as “~”. */
const written = new Map(),
  bare = s => {
    if (!written.has(s)) written.set(s, plain(s));
    return written.get(s);
  },
  plain = s =>
    String(s || '')
      .toLowerCase()
      .replace(/pa\.?\s*c\.?\s*s\.?(?:\s*a\.?)?|p\.?\s*s\.?|\bsec(?:tions?|s)?\b\.?/g, ' ')
      .replace(/([a-z])\.(\d)/g, '$1~$2')
      .replace(/[^a-z0-9~]/g, ''),
  /* A line for the attempt itself has this word after its section. */
  sectionOf = cite => bare(cite.replace(/\s+Inchoate\b/i, '').split('(')[0]),
  gradeOf = s => {
    const g = bare(String(s || '').split('^')[0]);
    return /^s(ummary(offense)?)?$/.test(g) ? 'summary' : g;
  };
export const FORMS = [
  ['listed', 'As the offense itself'],
  ['attempt', 'As an attempt'],
  ['solicitation', 'As a solicitation'],
  ['conspiracy', 'As a conspiracy'],
];
export const rowIn = (r, row) => ({
  row,
  ...Object.fromEntries(
    ['n', 'date', 'cite', 'grade', 'event', 'desc'].map(p => [p, (r.values[`${row}_${p}`] || '').trim()]),
  ),
});
/* The lines that the written citation can stand for: the very subsection first, then the rest of its section. In both the written grade comes first. */
export function linesFor(x, list) {
  const cite = bare(x.cite),
    section = sectionOf(x.cite),
    g = gradeOf(x.grade);
  if (!/^\d+[ .-]*\D*\d/.test(x.cite) || section.length < 4) return [];
  const rank = e => {
    const c = bare(e.cite),
      same = g && gradeOf(e.cls) === g ? 0 : 1;
    if (c === cite) return same;
    return sectionOf(e.cite) === section ? 2 + same : 9;
  };
  return list
    .map((e, i) => [rank(e), i, e])
    .filter(l => l[0] < 9)
    .sort((a, b) => a[0] - b[0] || a[1] - b[1])
    .map(l => l[2]);
}
/* “3307 a1” can stand for (a)(1) and for (a.1). Where the list has both, it is neither. */
const twoWays = (x, list) => {
  if (!/[a-z]\d/i.test(x.cite)) return false;
  const flat = c => bare(c).replace(/~/g, ''),
    own = flat(x.cite);
  return new Set(list.map(e => e.cite).filter(c => flat(c) === own)).size > 1;
};
export const exactly = (x, e, list = []) =>
  bare(e.cite) === bare(x.cite) && !!gradeOf(x.grade) && gradeOf(e.cls) === gradeOf(x.grade) && !twoWays(x, list);

/* Whether the list has a step down for an attempt, a solicitation or a conspiracy on this line, and whether the line is for nothing else. */
const steps = line => !!Logic.adjustability(line).inchoate,
  begun = line => /\bInchoate\b/.test(line.cite);
/* Why a line cannot be charged in the way that was picked. Without this the figures of the finished offense would stand there, and nothing would say so. */
export function formIssue(line, form) {
  if (!line || !form) return '';
  if (begun(line))
    return form === 'listed'
      ? 'This line is only for an attempt, a solicitation or a conspiracy. Pick which one, or another line.'
      : '';
  return form === 'listed' || steps(line)
    ? ''
    : 'The list has no figures for an attempt, a solicitation or a conspiracy on this line. Pick another line of this section that names it, or leave this count out and look it up by hand.';
}

/* What keeps the charges as a whole out of a case. */
export function listIssue(r) {
  const l = charges(r).map(row => rowIn(r, row)),
    total = (r.values.total || '').trim();
  /* A form without a charge can open a case. The last page then names the total (CasePage.jsx). */
  if (!l.length) return '';
  if (l.some(x => !/^\d{1,3}$/.test(x.n) || +x.n < 1)) return 'Every charge needs its filed count number.';
  if (new Set(l.map(x => +x.n)).size !== l.length) return 'Two charges have the same count number.';
  if (!/^\d{1,3}$/.test(total)) return 'The count total is open. Enter how many counts were filed.';
  if (+total !== l.length)
    return `The count total is ${+total}, and ${
      l.length === 1 ? '1 charge is' : l.length + ' charges are'
    } filled in. Add the missing counts or correct the total.`;
  return '';
}
/* What keeps one charge out of a case. pick: { choice, form, differs, ok, out }. closed(e, day): why the line has no figures for that day, in the words of the engine. */
export function rowIssue(x, pick, line, closed = () => '') {
  if (!x.date) return 'The offense date is blank. The figures depend on it.';
  const day = dayOf(x.date);
  if (!day) return `“${x.date}” is not a full day such as 07/15/2026.`;
  if (day > dayNow()) return 'The offense date is still to come. Check it on the paper.';
  if (!offenseDay(x.date)) return 'The app covers offenses from January 1, 2024.';
  if (x.event && !/^[a-f]$/i.test(x.event)) return `The event is one letter from A to F, not “${x.event}”.`;
  return line ? closed(line, day) : '';
}
/* The day of the arrest, where the offense is dated after it. One of the two days is wrong, or the count is about something later. */
export function arrestBefore(r, x) {
  const day = dayOf((r.values.arrest || '').trim().split(/\s+/)[0]),
    offense = offenseDay(x.date);
  return day && offense && offense > day ? day : '';
}
export const ready = (x, pick, line, closed, list) =>
  !!line &&
  FORMS.some(f => f[0] === pick?.form) &&
  !formIssue(line, pick.form) &&
  !rowIssue(x, pick, line, closed) &&
  (exactly(x, line, list) || !!pick.differs);

/* ---- everything else that a case has a place for ---- */
export const PAPERS = [
  ['complaint', 'Complaint'],
  ['information', 'Information'],
  ['indictment', 'Indictment'],
];
export const PRIORS = [
  ['dui', 'Earlier DUI or DUI diversion'],
  ['violent', 'Earlier violent conviction'],
  ['sexual', 'Earlier sexual offense conviction'],
];
const FLAGS = ['cdl', 'order', 'children', 'family', 'licensed', 'elder', 'publicjob', 'military', 'housing'],
  yes = v => v === 'yes',
  told = v => v === 'yes' || v === 'no';
/* The answers about the person that the case asks for too. Unknown and blank stay open there. */
export function personOf(v) {
  const p = {};
  for (const k of FLAGS) if (told(v[k])) p[k] = yes(v[k]);
  if (told(v.citizen)) p.noncitizen = v.citizen === 'no' && 'not a citizen'; // the answers of areas.js, CITIZEN
  /* The case has one question for guns and a license to carry. One yes answers it. No needs both. */
  if (yes(v.firearm) || yes(v.permit)) p.gun = true;
  else if (v.firearm === 'no' && v.permit === 'no') p.gun = false;
  return p;
}
export const arrestOf = r => {
  const at = momentOf(r.values.arrest);
  return at && at.slice(0, 10) <= dayNow() ? at : '';
};
/* more: { paper, county, arrest, dui, violent, sexual }, each chosen by a person on the last page. Nothing there is taken over by itself. */
export function caseOf(r, picks, list, more) {
  const v = r.values,
    rows = charges(r)
      .map(row => rowIn(r, row))
      .filter(x => !picks[x.row]?.out),
    days = rows.map(x => offenseDay(x.date));
  return {
    charges: rows.map(x => {
      const line = list.find(e => String(e.id) === picks[x.row].choice);
      return {
        offense: line.id,
        count: String(+x.n),
        facts: {
          offenseDate: offenseDay(x.date),
          ...(x.event && { event: x.event.toUpperCase() }),
          ...(picks[x.row].form !== 'listed' && steps(line) && { inchoate: true }),
        },
      };
    }),
    prs: /^[0-4]$/.test(v.prs) ? v.prs : null,
    dates: {
      offense: days.length && days.every(d => d === days[0]) ? days[0] : '',
      hearing: dayOf(v.hearing),
      sentencing: dayOf(v.sentence),
    },
    profile: personOf(v),
    risks: {
      ...(told(v.permit) && { carry: v.permit }),
      ...(v.filing.trim() && PAPERS.some(p => p[0] === more.paper) && { paper: more.paper }),
      ...(v.county.trim() && COUNTIES.includes(more.county) && { county: more.county }),
    },
    arrest: more.arrest ? arrestOf(r) : '',
    history: Object.fromEntries(
      PRIORS.map(([k]) => [
        k,
        more[k] === 'some' && yes(v[k]) ? 'some' : more[k] === 'none' && v[k] === 'no' ? 'none' : '',
      ]).filter(x => x[1]),
    ),
  };
}
