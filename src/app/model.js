/* Turns the engine's output into what the screens and reports show. No legal figure is defined here. */
import {
  Logic,
  Limits,
  Totals,
  entry,
  matrixRow,
  rankOf,
  blankFacts,
  blankLaw,
  makeRow,
  analyze,
  getIndex,
  endsOf,
  familyIsElement,
  isOwn,
  lineNotesOf,
  offered,
  ownHits,
  ownKnown,
  specOf,
} from '../engine/index.mjs';
import { convicted, matchRules, ofSentence, together } from '../engine/consequences.mjs';
import { anyGrade, gradeWords } from '../engine/grading.mjs';
import {
  lineNotes,
  phoneToo,
  scoredBy,
  crashNote,
  childNote,
  weaponNote,
  fineNote,
  drivenNotes,
} from '../engine/notes.mjs';
import { measureNote } from '../engine/fines.mjs';
import {
  STEPS,
  unanswered,
  findingNotes,
  generalAnswers,
  limitNotes,
  noPoints,
  openFindings,
  questionsOf,
  unansweredNote,
  weaponOn,
  weaponSaid,
} from '../engine/findings.mjs';
import { ANOTHER, finish, reword } from '../engine/sums.mjs';
import { SAYS } from '../engine/accepted.mjs';
import { after } from '../engine/after.mjs';
import {
  scenarios,
  beside,
  linesOf,
  altName,
  altText,
  other,
  bothScores,
  scoreName,
  shareTerm,
  eitherWords,
  eitherOf,
  cautionOf,
  sinceOf,
  eachOnce,
  stillCounts,
  sourced,
} from '../engine/scenarios.mjs';
import {
  CODE,
  CORRECTION,
  NEITHER,
  OTHERS,
  RANGES_USE,
  SAME,
  codeScore,
  hasTwoScores,
  scoreText,
  scoresText,
} from '../engine/sources.mjs';
import { arrange, eventsOf, laterLine } from '../engine/events.mjs';
import { eventWord, kindOf, relation } from '../engine/same-event.mjs';
import { entered, numberRuled, priors } from '../engine/history.mjs';
import { DUI_ASKS, mattersOf, priorCount } from '../engine/dui-priors.mjs';
import { asksEarlier, matterShort, matterUnasked, mattersOpen, offLevel } from '../engine/dui-after.mjs';
import { lineWords, readingOf } from '../engine/dui-lines.mjs';
import { FAMILY, movesOf } from '../engine/branches.mjs';
import { duiRaised } from '../engine/raised.mjs';
import {
  asGeneral,
  conditionOf,
  conditional,
  eitherIf,
  inShort,
  isOpen,
  onFigure,
  refusalsIn,
  refusedBeside,
  splitIf,
  withIf,
} from '../engine/refusal.mjs';
import { GLOSS, daysOf, exact, span } from '../engine/spans.mjs';
import { idOf } from '../engine/registry.mjs';
import { departs, departure, unlistedNotes } from '../engine/omnibus.mjs';
import { filedUnder } from '../engine/diversion.mjs';
import { COUNT, DUI_ORDER, EARLIER, reasonOf } from './questions.js';
import { COUNTS_BAN, EXCLUDED, RULE as SCORING, isDoubled, outOf } from '../engine/prior.mjs';
import { pleaOf } from './hearing.js';
import { countWords, idsOf, isOut, noSentence, outcomeOf, stateOf } from './counts.js';
import { asksFor } from './asks.js';
import { dutyView } from './duties.js';
import { promptsFor } from './immigration.js';
import { sideOf } from './side.js';
import { apartOf } from './risks.js';
import { dayWords, noDay, nowHere, realDay } from '../engine/calendar.mjs';
import { assumedDays } from '../engine/assumed.mjs';
import { rules, boards, covered } from './data.js';
import {
  closedBy,
  closedNotes,
  datesFor,
  endWords,
  figureMarks,
  isClosed,
  isOdd,
  lacksLaw,
  lateResultNote,
  latestDay,
  markRule,
  markRules,
  marksOf,
  noDayFits,
  oddDayNote,
  crossedDayNote,
  badDays,
  orderOf,
  passedNote,
  uncompared,
  uncomparedBy,
  untiedFor,
  untiedNote,
  waitingBy,
  wrongDay,
} from './currency.js';
import { caseHeld, chargeHeld, choicesOf, comparisonHeld, dutiesHeld } from './choice.js';
import { drivesOf, isHeld, misfitBy, misfitNote } from './misfit.js';
import { acquittalNote } from './remaining.js';
import { AREAS, ASK, FLAGS, SUBJECTS, JOBS, HEALTH, STATUS, areaOf, subjectOf, subjectsFor, RANK } from './areas.js';
import { FOOTNOTES, TOPIC_TEXT } from '../data/text.js';
import plain from '../../content/plain.json';

export const plainText = s =>
  String(s || '')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
const dash = s => String(s).replace(/(\d)-(?=[<\d]|SL)/g, '$1–');
export const cellText = t =>
  dash(String(t || '').replace(/\s*\(\d[\d-]*\)/, '')).replace(/\b(\d)–(?=\d\b)/g, '$1–\u2060');
export const gradeText = g =>
  String(g || '')
    .replace(/\^\d/, '')
    .replace(/^Summary$/, 'Summary offense')
    .replace(/^Contempt$/, 'Contempt, no grade')
    .replace(/^18 Pa.*$/, 'By statute')
    .replace(/^Same as.*$/, 'Same as the underlying crime');
export const shortCite = c =>
  String(c || '')
    .replace(' Pa.C.S. § ', ' § ')
    .replace(' P.S. § ', ' P.S. § ');
/* At the end of a line a section sign never parts from its number, a title number from its code, a charge from its number, a tier from its number, an hour from its a.m., a number from its years, months or days, a day from its month or year, one end of a range from the other, or the two halves of a grade such as F-1 or a docket number. */
const MONTH =
    'January|February|March|April|May|June|July|August|September|October|November|December|(?:Jan|Feb|Mar|Apr|Aug|Sept|Oct|Nov|Dec)\\.',
  DATE = new RegExp(`\\b(${MONTH}) (\\d{1,2}), (?=\\d{4}\\b)`, 'g'),
  /* “closed until January 2027” */
  MONTH_YEAR = new RegExp(`\\b(${MONTH}) (?=\\d{4}\\b)`, 'g');
export const whole = s =>
  s
    .replace(/(§§?) /g, '$1\u00a0')
    .replace(/(\d) (?=(?:Pa\.C\.S|U\.S\.C|C\.F\.R|P\.S)\.|Pa\. Code)/g, '$1\u00a0')
    .replace(/(\u00a0Pa\.) (?=Code)/g, '$1\u00a0')
    .replace(/\b([Cc]harges?|[Cc]ount) (?=\d)/g, '$1\u00a0')
    .replace(/\bTier (?=[IVX]+\b)/g, 'Tier\u00a0')
    .replace(/([Cc]harges\u00a0\d+(?:, \d+)*) and (?=\d)/g, '$1\u00a0and\u00a0')
    .replace(/(\d) (?=(?:year|month|day|hour)s?\b)/g, '$1\u00a0')
    .replace(/(:\d\d) (?=[ap]\.m\.)/g, '$1\u00a0')
    .replace(/(\d) to (?=\d)/g, '$1\u00a0to\u00a0')
    .replace(/\b(plus|and) (?=\d+ more\b)/g, '$1\u00a0')
    .replace(/(\d) (?=more\b)/g, '$1\u00a0')
    .replace(/(\d) (?=(?:g|kg|mg|lbs?)\b)/g, '$1\u00a0')
    .replace(/\bRule (?=\d)/g, 'Rule\u00a0')
    .replace(DATE, '$1\u00a0$2,\u00a0')
    .replace(MONTH_YEAR, '$1\u00a0');
const tied = s =>
  whole(s)
    .replace(/\)\(/g, ')\u2060(')
    .replace(/(\d|\b[A-Z])-(?=\d)/g, '$1-\u2060')
    .replace(/(\d)-(?=(?:year|month|day|hour)\b)/g, '$1-\u2060')
    .replace(/(\d)–(?=\d)/g, '$1–\u2060');
/* On a phone in twice the usual type a date, a range, a list of charges or a long citation is wider than its column. There it breaks before the year, before “to” or “and”, between two sections or between two parentheses, and so never inside a number or a word. room.js sets this. */
export const ties = { loose: false };
const MONTH_YEAR_TIED = new RegExp(`\\b(${MONTH})\u00a0(?=\\d{4}\\b)`, 'g');
const loosen = s =>
  s
    .replace(/(\d,)\u00a0(?=\d{4}\b)/g, '$1 ')
    .replace(MONTH_YEAR_TIED, '$1 ')
    .replace(/(§§\u00a0[\w.]+)\u00a0to\u00a0/g, '$1 to\u00a0')
    .replace(/(\d)\u00a0to\u00a0(?=\d)/g, '$1 to\u00a0')
    .replace(/([Cc]harges\u00a0\d+(?:, \d+)*)\u00a0and\u00a0(?=\d)/g, '$1 and\u00a0')
    .replace(/\)\u2060\(/g, ')(');
export const nb = s => (typeof s !== 'string' ? s : ties.loose ? loosen(tied(s)) : tied(s));
/* What the papers call a charge (counts.js, countWords): “Complaint offense 1, count 1 of 2”. A line never ends before a number. */
export const countName = c =>
  countWords(c)
    .join(', ')
    .replace(/ (?=\d|of \d)/g, '\u00a0');
/* The same words with every day by itself: the odd parts are the days, each with the mark that follows it and with its ties off, for a line that can be narrower than a day in any type (Dated, Case.jsx). */
const DAY_TIED = new RegExp(`((?:${MONTH})\\s\\d{1,2},\\s\\d{4}[.,;:)]*)`);
export const byDays = s =>
  String(nb(s || ''))
    .split(DAY_TIED)
    .map((x, i) => (i % 2 ? x.replace(/\u00a0/g, ' ') : x));
/* The search notes, except where they name a button the app does not have. */
const OWN_NOTE = {
  weapon:
    'The deadly weapon enhancement is set on the charge, under Facts that change the score. 204 Pa. Code § 303a.3(b)(5)(i).',
  domestic:
    'Domestic violence is not a separate line in the listing, so choose the charge itself. Certain offenses against a family or household member score 2 points higher. Set it on the charge, under Facts that change the score. 204 Pa. Code § 303a.3(b)(5)(iv).',
  summary:
    'The guidelines do not cover summary offenses. This app has a few of them, with their fines, jail terms and consequences and no range: harassment, disorderly conduct, a first retail theft under $150, underage drinking, careless and reckless driving, an open container, and driving while suspended.',
  retail:
    'A first retail theft under $150 is a summary offense. It is here too, with its fine, jail term and consequences and no guideline range.',
  dus: 'Most charges of driving while suspended are summary offenses, which the guidelines do not cover. They are here too, with their fines, jail terms and consequences and no guideline range.',
  pfa: 'The guidelines do not cover contempt of a protection from abuse order. It is here with its fine, jail or supervised probation and consequences, and no guideline range. The order itself is entered under About the defendant. 204 Pa. Code § 303a.2(a)(2).',
  contempt:
    'The guidelines do not cover contempt of court. This app has one kind, contempt of a protection from abuse order, with its fine, jail or supervised probation and consequences, and no guideline range. 204 Pa. Code § 303a.2(a)(2).',
  inchoateOne:
    'This line is added as an attempt, solicitation or conspiracy. Change it under Facts that change the score. 204 Pa. Code § 303a.3(a)(3)(i).',
};
export const topicText = t =>
  nb(OWN_NOTE[t] || plainText((TOPIC_TEXT[t] || ['', ''])[1]));
export const boardName = key =>
  key.startsWith('job:') ? SUBJECTS[subjectOf(key)] || key : (boards.find(b => b.slug === key) || {}).short || key;

/* ---- how a saved charge finds its line again ---- */
let names = null;
const nameParts = e => [e.cite, e.parent ? e.parent.desc : '', e.desc, e.cls, e.ogs];
function lineNames() {
  if (names) return names;
  const byId = new Map(),
    byName = new Map(),
    loose = new Map();
  getIndex().list.forEach(e => {
    const p = nameParts(e),
      base = p.join('|');
    let k = base,
      n = 2;
    while (byName.has(k)) k = base + '~' + n++;
    byName.set(k, e.id);
    byId.set(e.id, k);
    if (!e.removed) {
      const l = p.slice(0, 3).join('|');
      loose.set(l, loose.has(l) ? null : e.id);
    }
  });
  return (names = { byId, byName, loose });
}
/* A line of the app's own keeps its key as its name (unlisted.mjs). */
export const lineName = id => (isOwn(id) ? id : lineNames().byId.get(id) || null);
/* The same words first. If only the grade or score changed in an update, the line with the same statute and description, when there is just one. */
export function lineId(name) {
  if (isOwn(name)) return ownKnown(name) ? name : null;
  const n = lineNames(),
    hit = n.byName.get(name);
  return hit !== undefined ? hit : n.loose.get(String(name).split('|').slice(0, 3).join('|')) ?? null;
}

/* ---- charges ---- */
let serial = 0;
/* Two windows can make one in the same millisecond, so it ends with a number drawn at random. */
export const newUid = () =>
  'c' + Date.now().toString(36) + (serial++).toString(36) + Math.floor(Math.random() * 1e6).toString(36);
export const newCharge = (spec, facts) => ({
  uid: newUid(),
  spec,
  facts: { ...blankFacts(), ...(facts || {}) },
  own: null,
});
/* A case can hold two lists: the charges as filed and an offer. One of them is on screen at a time. */
export const listOf = (c, side = c.side) => (side === 'offer' && c.offer ? c.offer : c.charges);
export const findCharge = (c, uid) => [...c.charges, ...(c.offer || [])].find(x => x.uid === uid) || null;
export const chargesOf = ids =>
  (ids.length === 1 ? 'charge ' : 'charges ') +
  (ids.length < 3 ? ids.join(' and ') : ids.slice(0, -1).join(', ') + ' and ' + ids[ids.length - 1]);
export const scoreKind = e => Logic.parseOgs(e.ogs).kind;

export function nameOf(row) {
  if (row.sourceKind === 'offense') return row.entry.cite.replace(/\s*[—–]\s*/g, '–');
  return row.sourceKind === 'omni' ? 'Unlisted offense' : 'Offense gravity score only';
}
/* A line in the words this app shows: the clearer ones where the Commission's shorthand says something else (unlisted.mjs), or its own. */
export const wordsOf = e =>
  e.clear ||
  (e.parentDescription || (e.parent && e.parent.desc) ? (e.parentDescription || e.parent.desc) + ': ' : '') + e.desc;
export function describe(row) {
  const e = row.entry;
  if (e) return tidyDesc(wordsOf(e));
  return row.sourceKind === 'omni' ? row.grade + ', omnibus score' : 'Gravity score ' + row.ogs;
}
/* ---- a line for which two official sources print a different score (engine/sources.mjs) ---- */
export { CODE, CORRECTION, NEITHER, RANGES_USE, SAME, scoreText, scoresText };
export const twoScores = v => hasTwoScores(v.row);
/* The other result that has the score of the printed Code. */
export const isSource = b => b.family === 'source';
/* The score in the head of a charge. The second one has a line of its own as soon as its range differs. Until then both stand here. */
export const gravity = v => (v.ranges.some(isSource) ? scoreText : scoresText)(v.row);
/* The score of a line that is only looked at in a list, or both scores. scoresOfLine: a line of words for the 36 lines that have two, because the score beside them has room for one. */
export const lineScores = e => scoresText({ ogs: e.ogs, codeOgs: codeScore(e) });
export const scoresOfLine = e => (codeScore(e) ? `Gravity score ${lineScores(e)}` : '');
/* “, Commission correction”, to stand after the name of a range that rests on that score. */
export const sourceOf = v => (twoScores(v) ? ', ' + CORRECTION : '');
/* Both ranges in one sentence: “4 to 7 months (Commission correction) or 90 days to 4 months (printed Code)”. */
export const rangeWordsOf = v => {
  const second = v.ranges.find(isSource);
  return !twoScores(v)
    ? v.range.words
    : second
    ? `${v.range.words} (${CORRECTION}) or ${second.range.words} (${CODE})`
    : `${v.range.words} (${CORRECTION} and ${CODE})`;
};
/* What stands under the first range of such a charge: that both scores come to the same, where they do, and that the other results have one score only. The words for two ranges that differ stand with the second one (figures.jsx). sourceWords: all of it, for a place where the second range has no block of its own. */
export const sourceNote = v =>
  !twoScores(v) || !v.range
    ? ''
    : [!v.ranges.some(isSource) && SAME, v.ranges.some(b => !isSource(b)) && OTHERS].filter(Boolean).join(' ');
export const sourceWords = v => [v.ranges.some(isSource) && NEITHER, sourceNote(v)].filter(Boolean).join(' ');
/* The offense and its variant in one line, saying so when the crime was attempted, solicited or planned. */
export const started = v => !!(v.row.adjustments && v.row.adjustments.inchoate);
export const fullName = v =>
  v.title.filter(Boolean).join(': ') + (started(v) ? ' (attempt, solicitation or conspiracy)' : '');
/* The Commission's shorthand, opened up so it can be read aloud. The printed text stays on the charge screen. */
const OPEN = [
  /* Real compound words keep their hyphen. Every other one is the Commission's dash between an offense and its variant. */
  [
    /\b(?:bucket-shop|computer-assisted|care-dependent|non-profit|out-of-state|drug- ?free|under- ?rings)\b/gi,
    m => m.replace(/- ?/g, '\u2011'),
  ],
  /* The first sign on the § 3922.1 F-3 line is printed backward. The lines on either side of it fix the amount. */
  [/\(<\$2,000-<\$100,000\)/, '(more than $2,000, under $100,000)'],
  [/^—\s*/, ''],
  [/\bpre-release\b/g, 'prerelease'],
  [/\bwork-release\b/g, 'work release'],
  [/\bfailure-req\. disposition funds/g, 'failure to make required disposition of funds'],
  [/\bprop\/intent\/reckless\/neglig\./g, 'property/intentional/reckless/negligent'],
  [/\bSBI\b/g, 'serious bodily injury'],
  [/\bBI\b/g, 'bodily injury'],
  [/\bw\/o\b/g, 'without'],
  [/\bw\/ ?(?=\w)/g, 'with '],
  [/(\d)(st|nd|rd|th)\/subsq off\b/g, '$1$2 or later offense'],
  [/(\d)(st|nd|rd|th) off\b/g, '$1$2 offense'],
  [
    /(\d)(nd|rd|th)\/(?:sub|later)\b(?: off\b)?/g,
    (m, a, b) => a + b + ' or later' + (/ off$/.test(m) ? ' offense' : ''),
  ],
  [/\bsubsq\b/g, 'later'],
  [/\bSubsq\b/g, 'Later'],
  [/\bprincipal off is F-1\/F-2/g, 'principal offense is F-1 or F-2'],
  [/\bor later offenseense\b/g, 'or later offense'],
  [/([a-z])-(?=[a-z]+[/ ])/i, '$1: '],
  [/([<>]) rep\. quantity/g, (_, x) => (x === '<' ? 'less' : 'more') + ' than the represented quantity'],
  [/<\s?F-/g, 'below F-'],
  [/=>|>=/g, '≥'],
  [/=<|<=/g, '≤'],
  [/(^|[^<\d$,.])(?:≥\s?)?(\$?[\d,.]*\d)\s?-\s?<\s?(?=[$.\d])/g, '$1$2 to under '],
  [/≥\s?/g, 'at least '],
  [/≤\s?/g, 'up to '],
  [/(^|[^<\w])<\s?(?=[$\d.])/g, '$1under '],
  [/(\w)<(?=\d)/g, '$1 under '],
  [/>\s?(?=[$\d])/g, 'more than '],
  [/\/or firearm\/motor vehicle/g, ', or a firearm or motor vehicle'],
  [/\/or under influence/g, ' or under influence'],
  [/\/no threat/g, ', no threat'],
  [/\/amt\. unk\b/g, ' or amount unknown'],
  [/\(loaded\/ammo available\)/g, '(loaded, or ammunition available)'],
  [/\(unloaded\/no ammo available\)/g, '(unloaded, no ammunition available)'],
  [/\byrs?\.?(?= or later| registration)/g, 'year'],
  [/\byrs\.?/g, 'years'],
  [/\bhrs\.?/g, 'hours'],
  [/\blbs\./g, 'pounds'],
  [/\blb\./g, 'pound'],
  [/\bamt\./g, 'amount'],
  [/\bOper\. /g, 'Operating '],
  [/\bSched I\/II\/III\b/g, 'Schedule I, II or III'],
  [/\bSched II\/III\b/g, 'Schedule II or III'],
  [/\bSched I & II\b/g, 'Schedules I and II'],
  [/\bSched (?=[IV]+\b)/g, 'Schedule '],
  [/\bAgg\. /g, 'Aggravated '],
  [/\bsusp\. lic\./g, 'suspended license'],
  [/\bsubst\./g, 'substance'],
  [/\bprev conv\b/g, 'previous conviction'],
  [/\binvol\. /g, 'involuntary '],
  [/\bvol\. /g, 'voluntary '],
  [/\(prior conviction 75-3735\)/g, '(prior conviction under 75 Pa.C.S. § 3735)'],
  [/\bviolates (?=\d{4})/g, 'violates § '],
  [/ items-under /g, ' to under '],
  [/ offense = F-/g, ' offense F-'],
  [/\/from indiv\.\/by threat\/breach/g, ', from an individual, by threat or breach'],
  [/\bprior conv\b\.?/g, 'prior conviction'],
  [/\bconsp\./g, 'conspiracy'],
  [/\bthru\b/g, 'through'],
  [/\binfo\b\.?/g, 'information'],
  [/\bcertif\./g, 'certification'],
  [/\bgovt\.? docs?\b/g, 'government documents'],
  [/\bmotion pict\./g, 'motion pictures'],
  [/-unlaw\. /g, ': unlawful '],
  [/\btransmis\./g, 'transmission of'],
  [/\bpub\. /g, 'public '],
  [/\belec\. comm\./g, 'electronic communication'],
  [/\bmisd\./g, 'misdemeanor'],
  [/\bprev\. /g, 'previous '],
  [/\bag\. police/g, 'against police'],
  [/\b(?:gvt|govt)\./g, 'government'],
  [/\bins\. /g, 'insurance '],
  [/\badmin\.(?= of )/g, 'administration'],
  [/\badmin\./g, 'administrative'],
  [/\blegis\./g, 'legislative'],
  [/\bdoc\. /g, 'document '],
  [/\bofc\./g, 'officer'],
  [/\bctr\./g, 'center'],
  [/\bwith in (?=\d)/g, 'within '],
  [/\bft\. /g, 'feet '],
  [/\btelecom\. /g, 'telecommunications '],
  [/\belec\. comm\b/g, 'electronic communication'],
  [/\batt\. evade prosec\./g, 'attempt to evade prosecution'],
  [/\bcommunication attempt to evade/g, 'communication: attempt to evade'],
  [/\buniv\. /g, 'university '],
  [/\bUnlaw\. /g, 'Unlawful '],
  [/\bUnauth\. /g, 'Unauthorized '],
  [/(\w)- (?=[a-z])/g, '$1: '],
  [/\breq\.(?= |$)/g, 'requirement'],
  [/\b18 (?=§)/g, '18 Pa.C.S. '],
  [/\b75-(\d{4}(?:\.\d)?)(?: (?=\())?/g, '§ $1'],
  [/\bManufacture\/etc\.-device/, 'Manufacture/etc. device'],
  [/(\$[\d,]+)-(?=\$)/g, '$1 to '],
  [/\b1000\+/g, '1,000+'],
  [/\(\s+/g, '('],
  [/\s+\)/g, ')'],
  [/\(\((\w[\w.]*)\)((?:\(\w+\))*)\)/g, '($1)$2'],
  [/\(No /g, '(no '],
  [/'/g, '’'],
  [/ & /g, ' and '],
  [/\s+/g, ' '],
  [/\u2011/g, '-'],
  [
    /^(Aggravated assault by vehicle|Trafficking in individuals|Sexual extortion) (?=with one|recruits|solicit)/,
    '$1: ',
  ],
  [/^(Drive with suspended license) and (?=BAC)/, '$1: '],
  [/^(Cyber harassment of a child); /, '$1: '],
  [/^(Use or operate device to capture, record, etc\.) (?=photograph)/, '$1: '],
  [/\bsubject other (?=physical contact)/, 'subject other to '],
];
/* A few printed lines drop or add a parenthesis. */
const even = t => {
  const q = t.replace(/\b[A-C]\) /g, ''),
    n = c => q.split(c).length,
    gap = n('(') - n(')');
  return gap > 0 ? t + ')'.repeat(gap) : gap < 0 && t.endsWith(')') ? t.slice(0, gap) : t;
};
export const tidyDesc = d => even(OPEN.reduce((t, [a, b]) => t.replace(a, b), String(d)).trim());
export const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
/* The Commission's dash: the first hyphen that is not part of a word such as “care-dependent.” Written without looking behind, which older iPhones cannot read. */
const dashAt = t => {
  for (const { index: i } of t.matchAll(/-(?=[a-z0-9])/gi)) {
    const a = t.slice(0, i);
    if (i > 61 || /[:(]/.test(a)) break;
    if (i > 3 && !/(?:bucket|care|computer|non|out|of|drug|under)$/i.test(a)) return i;
  }
  return -1;
};
/* A short name and the rest: what follows the first colon, the Commission's dash, or the parentheses. “Firearms” alone names no offense, so that heading keeps its second part.
   A long pair joined by a slash may break after it, and “(a)(1)” never breaks. */
export const splitDesc = d => {
  const t = nb(tidyDesc(d).replace(/([a-z])\/(?=[a-z]{4})/gi, '$1/\u200b')),
    two = /^Firearms: [^:]{3,40}: /.exec(t),
    colon = two ? two[0].length - 2 : t.indexOf(': '),
    open = t.indexOf(' (');
  const cut = [
    [colon, 2],
    [dashAt(t), 1],
  ]
    .filter(([i]) => i > 0 && i < 80 && (open < 0 || i < open))
    .sort((a, b) => a[0] - b[0])[0];
  if (cut) return [cap(t.slice(0, cut[0])), cap(t.slice(cut[0] + cut[1]))];
  return open > 0 && t.endsWith(')')
    ? [cap(t.slice(0, open)), cap(t.slice(open + 2, -1).replace(/\) \(/g, '; '))]
    : [cap(t), ''];
};
export const pogText = p =>
  String(p || '')
    .replace(/^POG/, '')
    .replace('/POG', ' or ')
    .replace(/^Same as.*$/, 'Same as the underlying offense');

const cache = new Map(),
  rows = new Map();
const keep = (map, key, make) => {
  let hit = map.get(key);
  if (!hit) {
    hit = make();
    if (map.size > 2000) map.clear();
    map.set(key, hit);
  }
  return hit;
};
/* What the case says that reaches every charge: earlier convictions, and the day of the offense where a charge does not give its own. */
const ALONE = { history: null, offense: '', person: null };
export const aboutOf = (s, side = s.side) => {
  const about = {
      history: s.history || null,
      offense: (s.dates && s.dates.offense) || '',
      sentencing: realDay((s.dates && s.dates.sentencing) || ''),
      /* The drug charges as filed: some of them close probation without verdict while they stand (diversion.mjs). */
      filed: filedUnder(
        (s.charges || []).map(c => ({
          cite: (entry(c.spec.offense) || {}).cite,
          inchoate: !!(c.facts || {}).inchoate,
        })),
      ),
      person: s.profile || null,
      ...datesFor(s),
      ...scopesFor(s),
    },
    on = listOf(s, side).filter(c => !isOut(c) && c.spec.offense !== undefined),
    /* Nothing that looks at the other charges counts one whose day cannot be right (closedNotes), so it is no other drive for them either. A drive whose day the guidelines here do not reach was a drive all the same. */
    drives = drivesOf(on.filter(c => !wrongDay(s, c)));
  if (drives.length) about.drives = drives;
  /* A refusal stays with the drive whatever the plea is to, so both sides are read, and a charge that has ended too. */
  const refusals = refusalsIn([...(s.charges || []), ...(s.offer || [])], entry);
  if (refusals.length) about.refusals = refusals;
  /* The convictions entered on the score sheet, while the score of the case is known by them. */
  if (s.prsBasis === 'worked' && sheetOf(s)) about.behind = s.counts;
  const raised = on.length ? raisedOn(s, side, about) : [];
  if (raised.length) about.raised = raised;
  const beside = besideOf(s, side, about),
    base = beside ? { ...about, beside } : about,
    /* What the counts of this side tell the page of one charge (side.js). */
    told = l => ({ ...base, ...sideOf(l.map(c => rowAt(c, own(c) ?? s.prs, about)).filter(x => !x.row.none)) }),
    all = told(on);
  /* A charge that ended without a conviction, or is only looked up, is read as one more count. */
  return {
    ...all,
    forOne: c => (c.spec.offense === undefined || on.some(x => x.uid === c.uid) ? all : told([...on, c])),
  };
};
/* The days that name no charge and would leave one of these without figures if they were for it, each with that charge. A later day counts for it in the meantime (currency.js, untiedFor). */
const untiedIn = live =>
  live.flatMap(v =>
    v.row.none
      ? []
      : untiedFor(v.about.last, v.uid)
          .filter(x => {
            const { none } = rowAt(v.charge, v.prs, { ...v.about, last: [{ ...x, counts: [v.uid] }] }).row;
            return none && (none.after || none.end);
          })
          .map(x => ({ ...x, id: v.id, uid: v.uid })),
  );
/* The days of a plea or a sentence that hold a charge without a day of the offense, or that a notice asks about, for the form that asks which charges such a day was for (currency.js, resultDays). The case is read as it stands, and once more as if no entry named its charges, so that the question is still there after it has been answered. */
export function daysThatHold(s) {
  if (!datesFor(s).last) return [];
  const bare = { ...s, events: (s.events || []).map(({ counts, ...e }) => e) };
  return [s, bare].flatMap(x =>
    sidesOf(x).flatMap(([side]) => {
      const { views, notes } = caseView(x, side);
      return [...views.flatMap(v => (v.row.none && v.row.none.end) || []), ...notes.flatMap(n => n.asks || [])];
    }),
  );
}
/* The counts of a case by their numbers. The same count as filed and in the offer is one count here. */
const countsOf = s => {
  const counts = new Map();
  for (const l of [s.charges, s.offer]) {
    const ids = idsOf(l);
    (l || []).forEach((c, i) => counts.set(ids[i], [...(counts.get(ids[i]) || []), c]));
  }
  return [...counts];
};
/* The counts that a repeat-offender statute could reach, whatever is known about earlier convictions: [{ n, uid, charge, on }], where on holds the count as filed and in the offer. */
export function carriersOf(s, kind) {
  const bare = { ...ALONE, offense: (s.dates && s.dates.offense) || '', person: s.profile || null, ...datesFor(s) },
    carries = c =>
      !isOut(c) &&
      c.spec.offense !== undefined &&
      rowAt(c, own(c) ?? s.prs, bare).info.branches.some(b => b.family === kind);
  return countsOf(s)
    .map(([n, l]) => ({ n, on: l.filter(carries) }))
    .filter(x => x.on.length)
    .map(x => ({ ...x, uid: x.on[0].uid, charge: x.on[0] }));
}
/* Which counts a ruling on earlier convictions speaks for. It was made on a count, so it never reaches another one by itself.
   → one entry for each statute with a ruling: counts, the ones that could carry it; tied, the numbers of the ones it was made on; open, whether that still has to be answered; at, the scope of each count as engine/history.mjs reads it, by uid; other, the scope of a charge that is only looked up. */
export function rulingsOf(s) {
  const h = s.history || {},
    kinds = ['violent', 'sexual'].filter(k => numberRuled((h.ruling || {})[k]) !== null);
  if (!kinds.length) return {};
  const offense = (s.dates && s.dates.offense) || '',
    counts = countsOf(s);
  return Object.fromEntries(
    kinds.map(kind => {
      const covers = (h.covers || {})[kind] || [],
        most = c => Math.max(...entered(h, kind, (c.facts || {}).offenseDate || offense).can),
        can = carriersOf(s, kind),
        tied = counts.filter(([, l]) => l.some(c => covers.includes(c.uid))).map(([n]) => n),
        fits = can.filter(x => x.on.some(c => most(c) >= numberRuled(h.ruling[kind]))).map(x => x.n),
        /* One count that could carry it needs no answer, unless the count that was named is gone. */
        open = !tied.length && (can.length > 1 || covers.length > 0),
        speaks = n =>
          tied.length
            ? tied.includes(n)
              ? 'yes'
              : 'no'
            : !open
            ? 'yes'
            : !fits.length
            ? 'none'
            : fits.includes(n)
            ? 'open'
            : 'no',
        at = Object.fromEntries(counts.flatMap(([n, l]) => l.map(c => [c.uid, speaks(n)])));
      return [
        kind,
        {
          counts: can,
          tied,
          open,
          at,
          /* A charge that is only looked up is not the one the court ruled on. */
          other: tied.length ? 'no' : can.length || covers.length ? 'open' : 'yes',
        },
      ];
    }),
  );
}
const scopesFor = s => {
  const r = Object.entries(rulingsOf(s));
  return r.length ? { rulings: Object.fromEntries(r.map(([k, x]) => [k, { at: x.at, other: x.other }])) } : {};
};
const scopeOf = (c, about) =>
  about.rulings
    ? Object.fromEntries(Object.entries(about.rulings).map(([k, x]) => [k, x.at[c.uid] || x.other]))
    : undefined;
/* An earlier DUI conviction among the convictions entered for the case score, where an earlier DUI raised one count of this side. Whether it has to be left out on the other counts too is an open question (engine/prior.mjs).
   A lower score that somebody gave one count proves neither a conviction nor why that score is lower, so nothing is read into it [D10]. */
function besideOf(s, side, about) {
  if (!(+s.prs > 0) || s.prsBasis !== 'worked') return null;
  const without = prsWithout(s.counts);
  if (!(+without < +s.prs)) return null;
  const l = listOf(s, side),
    ids = idsOf(l);
  for (const [i, c] of l.entries()) {
    if (isOut(c) || c.spec.offense === undefined) continue;
    const { row, info } = rowAt(c, own(c) ?? s.prs, about);
    if (row.entry && duiRaised(row.entry, info.limit.months)) return { name: 'charge ' + ids[i], prs: without };
  }
  return null;
}
/* The counts of one side whose grade or maximum an earlier conviction raised, with their numbers. Whether that conviction is left out of the score of the other counts too is an open question, and those counts say so (besideNote). The sheet says which convictions are DUIs. With it, a count that an earlier DUI raised puts a figure on the others instead (besideOf). */
function raisedOn(s, side, about) {
  const l = listOf(s, side),
    ids = idsOf(l);
  return l.flatMap((c, i) => {
    if (isOut(c) || c.spec.offense === undefined) return [];
    const { row, info } = rowAt(c, own(c) ?? s.prs, about),
      dui = !row.none && !about.behind && duiRaised(row.entry, info.limit.months);
    return dui || (!row.none && priorRaised(row))
      ? [{ uid: c.uid, id: ids[i], ...(dui && { dui }), ...(isDoubled(row) && { doubled: true }) }]
      : [];
  });
}
/* The score a charge has for itself, or null where it takes the score of the case. */
export const own = c => (c.own === undefined ? null : c.own);
/* The score of the convictions entered for the case, and the score without the DUI convictions among them. */
export const prsOf = n => String(Logic.prsFromCounts(n || {}).prs);
export const prsWithout = n =>
  String(
    Logic.prsFromCounts({
      ...n,
      ...Object.fromEntries(
        [1, 2, 3].map(k => ['pog' + k, Math.max(0, ((n || {})['pog' + k] || 0) - ((n || {})['dui' + k] || 0))]),
      ),
    }).prs,
  );
/* The convictions entered on the score sheet, while the score of the case is the one they give, or null. */
const sheetOf = s => (s.counts && prsOf(s.counts) === s.prs ? s.counts : null);
/* A charge with what the sheet gives it: a DUI charge has the score without the earlier DUI convictions for itself, and every other charge the score of the case. Without a sheet that gives this score nothing is worked out. A charge that someone scored by itself keeps its score. It goes by what the case holds, so the order in which score, sheet and charge were entered decides nothing. */
export function bySheet(s, c, dui = isDuiLine(c)) {
  const n = sheetOf(s);
  if (c.ownBy !== 'worked' && (own(c) !== null || !n)) return c;
  const { ownBy, ...rest } = c,
    without = n && dui ? prsWithout(n) : s.prs;
  return without === s.prs ? { ...rest, own: null } : { ...rest, own: without, ownBy: 'worked' };
}
/* Why one charge has a score of its own. Leaving a conviction out needs a reason [A05]. The three questions about this score are reasons too, so an answered one is the reason. → { id, said, cite } or null */
const outsOf = row => (row.entry ? outOf(Limits.identify(row), row) : []);
export const outAsked = v => outsOf(v.row);
/* An earlier conviction raised this charge, § 303a.4(b)(4)(i). */
const priorRaised = row => outsOf(row).includes('outRaiser');
export function whyOwn(v) {
  const c = v.charge,
    said = outAsked(v).filter(q => (c.facts || {})[q] === 'yes');
  if (own(c) === null) return null;
  return reasonOf(
    c.ownBy === 'worked' ? 'outDui' : said.length > 1 ? 'outBoth' : said[0] || c.ownWhy,
    isDoubled(v.row),
  );
}
const withoutDuis = n => ({
  taken: true,
  ...Object.fromEntries([1, 2, 3, 4].map(k => ['pog' + k, Math.max(0, (n['pog' + k] || 0) - (n['dui' + k] || 0))])),
});
/* How a score is known. Nothing here turns an assumption into a fact: the reports print the words. */
export const BASIS = [
  ['', 'Assumed for now'],
  ['record', 'Checked against the record'],
  ['agreed', 'Agreed by the parties'],
];
export const basisOf = s =>
  s.prs === null
    ? ''
    : { record: 'checked against the record', agreed: 'agreed by the parties', worked: 'from the convictions entered' }[
        s.prsBasis
      ] || 'assumed';
/* The two marks on the convictions behind a score (questions.js, PRS_SEEN). A case holds them only once one is set, so a case without them stays as it was saved. */
const NOT_SEEN = { juvenile: '', lapse: '' };
export const seenOf = s => ({ ...NOT_SEEN, ...(s && s.prsSeen) });
export const withSeen = (s, seen) => {
  const { prsSeen, ...rest } = s,
    next = { ...NOT_SEEN, ...seen };
  return next.juvenile || next.lapse ? { ...rest, prsSeen: next } : rest;
};
/* A new count of convictions was looked up by nobody yet, so both marks go. */
export const sameCounts = (a, b) =>
  [...new Set([...Object.keys(a || {}), ...Object.keys(b || {})])].every(
    k => ((a || {})[k] || 0) === ((b || {})[k] || 0),
  );
/* The other DUI counts of the side, for a count that asks for an earlier offense. */
const besides = (c, about) =>
  (about.drives || []).filter(d => d.uid !== c.uid).map(({ nth, event }) => ({ nth, event }));
/* The last day that the offense of a charge without a day can have (latestDay), or null for a charge that has one. A line that is only looked up stands in no case, so nothing is assumed for it. */
const lastFor = (c, about) =>
  noOffenseDay({ uid: c.uid, row: { facts: { offenseDate: (c.facts || {}).offenseDate || about.offense } } })
    ? latestDay(about, c.uid)
    : null;
const rowAt = (c, p, about = ALONE) => {
  const scope = scopeOf(c, about),
    drives = besides(c, about),
    order = orderOf(c.facts, about, c.uid),
    last = lastFor(c, about),
    key = JSON.stringify([c.spec, c.facts, p, about, scope, drives, order, last]);
  return keep(rows, key, () => {
    const facts = {
        ...c.facts,
        ...Object.fromEntries(['released', 'restoration'].filter(k => noDay((c.facts || {})[k])).map(k => [k, ''])),
        offenseDate: (c.facts && c.facts.offenseDate) || about.offense,
        sentencingDate: about.sentencing || '',
        pwvFiled: about.filed || '',
        losses: about.losses || null,
        pwvCase: about.program || null,
        coveredDays: about.days || null,
      },
      row = makeRow(
        {
          ...c.spec,
          prs: p,
          facts,
          history: scope ? { ...about.history, scope } : about.history,
          person: about.person,
          beside: about.beside,
          behind: about.behind,
          whole: about.whole,
          refusedToo: refusedBeside(about.refusals, c.facts),
          uid: key,
        },
        1,
      ),
      list = getIndex().list,
      /* No day is entered: the days on which these figures would be right (assumes). */
      assumed = last
        ? assumedDays(row, { list, others: drives, last: last.day, today: about.today, end: endWords(last) })
        : null,
      /* reading: the line is read as if it were the right one (readingsOf). */
      shut =
        waitingBy(about) ||
        closedBy(row, about, order) ||
        (assumed && assumed.from ? noDayFits(row, last, assumed.from) : null) ||
        (about.reading ? null : misfitBy(row, list, drives, assumed && assumed.misfit));
    if (assumed && assumed.spans.length) row.days = assumed.spans;
    /* A charge whose figures turn on an open choice gets none (choice.js). An offense before 2024, after its own plea or sentence, or on a day for which this listing or this copy holds no law, gets no figure (currency.js). Neither does one without a day whose plea or sentence comes before every day that the figures are for (noDayFits). Nor does a DUI line that the entered history contradicts (misfit.js). */
    if (shut) Object.assign(row, { none: shut, grade: '', ogs: '', codeOgs: '' });
    /* The plea or the sentence that leaves a charge without a day none (daysThatHold). */
    if (shut && shut.never && assumed.by) row.none.end = last;
    const info = analyze(row);
    return { row, info, range: rangeView(row, info) };
  });
};
/* The range beside a minimum that the court has ruled on. Where it does not count the ruling, it is the ordinary one and is called that, as the maximum is. */
const besideRuled = t => {
  const [range, least] = ['range', 'minimum'].map(k => t.rows.find(r => r.key === k));
  if (range && least && ruledIn(linesOf(least)) && !ruledIn(linesOf(range)))
    range.label = sourced(ORDINARY_RANGE, range.from);
  return t;
};
/* A count whose refusal is still open (engine/refusal.mjs), as it would be if § 3804(c) did not cover the refusal. */
const lessRefusal = x => (isOpen(x.row) ? asGeneral(x) : x);
/* The condition of the figures that rest on § 3804(c). t: the totals with every other result beside them. sum: adds the same counts up again. */
const conditioned = (t, items, sum) => {
  const iff = conditionOf(
    items.filter(x => x.can !== false),
    items.length > 1,
  );
  return iff ? conditional(t, sum(items.map(lessRefusal)), iff) : t;
};
/* One charge as a case of its own: its figures, and every other result the facts leave open. noRc: a conviction closes restrictive probation. */
const solo = (row, info, noRc) => {
  const items = [{ id: 1, row, info, choice: true, noRc }],
    sum = l => besideRuled(beside(finish(Totals.total(l), l), scenarios(l))),
    t = conditioned(sum(items), items, sum),
    say = (a, words) => Object.assign(a, { both: words, together: words, apart: words });
  /* Alone, another result words its minimum and its fine as the ordinary one does: “1 year, or restrictive probation,” “$500 to $5,000, plus at least $1,000 for the passenger under 18.” */
  altsOf(t, 'minimum').forEach(a => {
    if (a.gaps.some(g => /^Restrictive probation may be allowed/.test(g)))
      say(
        a,
        onFigure(a.both || a.together, t => t + ', or restrictive probation'),
      );
  });
  altsOf(t, 'fine').forEach(a => {
    const { fine } = info.branches.find(b => b.id === a.id) || {};
    if (/ plus /.test(fine || ''))
      say(
        a,
        onFigure(a.both || a.together, () => fine),
      );
  });
  return t;
};
/* The other results for one figure of a charge, or of a case: 'maximum', 'minimum', 'range', 'probation' or 'fine'. */
export const altsOf = (t, key) => ((t && t.rows.find(r => r.key === key)) || {}).alts || [];
/* “25 years plus 90 days” → months, only to tell which of two terms is longer. */
export const length = t =>
  /life/i.test(t || '')
    ? Infinity
    : [...String(t || '').matchAll(/(\d+)\s(year|month|day|hour)/g)].reduce(
        (s, [, n, u]) => s + n * { year: 12, month: 1, day: 1 / 30, hour: 1 / 720 }[u],
        0,
      );
/* What could still make the longest sentence longer than the figure that stands for it. While there is anything, that figure is no limit, and no page of the client calls it one [A02].
   t: the totals, views: the charges in them, counts: the result whose figure stands there, where it is not the ordinary one.
   results: what is still open and longer, the examples of a term for earlier convictions among them. held: a ruling that conflicts with an answer holds a result back. causes: why a charge itself has a longer term, for a fact about the crime (fact) or for a point of law that no court has settled (law). */
export function stillLonger(t, views, counts = null) {
  const row = ((t && t.rows) || []).find(r => r.key === 'maximum');
  if (!row) return { results: [], held: false, causes: [], any: false };
  const size = (r, side) => length(r.both || r[side]),
    base = counts || row,
    over = a => ['together', 'apart'].some(side => size(a, side) > size(base, side)),
    life = size(base, 'together') === Infinity,
    alts = altsOf(t, 'maximum'),
    results = alts.filter(a => !a.held && !a.settled && over(a)),
    held = !life && alts.some(a => a.held),
    causes = life
      ? []
      : [
          ...new Set(
            views.flatMap(({ info: { limit } }) => (limit && limit.other ? [limit.other.law ? 'law' : 'fact'] : [])),
          ),
        ];
  return { results, held, causes, any: results.length > 0 || held || causes.length > 0 };
}
/* Whether another result stands beside a figure that keeps this one from being the last word. What a refusal proves is told in the words of the figure itself (refusal.mjs). */
export const besideOrdinary = (t, key) => altsOf(t, key).some(a => a.family !== 'refusal');
/* The minimums that turn on an earlier conviction or on an age are told one by one, with what each needs (branchNotes, minimums). The other results of a minimum stand beside the ordinary one. */
const TOLD = new Set(['violent', 'sexual', 'murder', 'child', 'elder']);
/* The section that brings a figure beside the ordinary one of a charge. A result on top of what is established is named by its own section alone. */
export const broughtBy = a => (!a.whole && a.parts.length > 1 ? a.parts[0].section : a.section);
/* The first day of an offense that a result is for, while the day is missing: “ for an offense on or after December 22, 2025”. A figure in a few words has no name beside it that says so (altName), and “assumes an offense on or after January 1, 2024” would be false for it. A fact that was already found has that day as its condition. */
const laterFor = a => {
  const [day] = [a, ...a.parts].flatMap(
    p => sinceOf(p) || (/^an (offense on or after .*)$/i.exec(p.label) || [])[1] || [],
  );
  return day ? ` for an ${day}` : '';
};
export const underOf = a => `under ${broughtBy(a)}${laterFor(a)}`;
/* A result that the court has ruled on and that stands by itself. */
export const ruledOn = a => !!a.settled && a.status === 'found';
export const floorsBeside = t => altsOf(t, 'minimum').filter(a => !TOLD.has(a.family) || a.parts.length > 1);
/* What stands in place of a range for an offense the guidelines do not cover: 204 Pa. Code § 303a.2(a)(1). */
export const NO_RANGE = 'No guideline range';
export const isSummary = v => v.row.grade === 'Summary';
/* Contempt of a protection order, 23 Pa.C.S. § 6114. The guidelines leave it out too: 204 Pa. Code § 303a.2(a)(2). */
export const isContempt = v => v.row.grade === 'Contempt';
/* Whether two of the charges that are added up could still count as one, 42 Pa.C.S. § 9765. Not where the entries name separate events, and never a contempt case, which this app takes for one of its own. */
export function mayMerge(v) {
  const l = v.live.filter(x => x.counted && !x.row.none && !isContempt(x));
  return l.some((a, i) => l.slice(i + 1).some(b => relation(a.row, b.row) !== 'apart'));
}
/* A line of the app's own without a gravity score: a summary offense, contempt, or one that the app does not grade. A prior record score does nothing for it. */
export const outside = v => !!(v.row.entry && v.row.entry.own && !v.row.ogs);
/* A line of the app's own with the default score for its grade. It is marked wherever it prints. */
export const provisional = v => !!(v.row.entry && v.row.entry.own && v.row.ogs);
/* Two scores for one result, and nobody has settled which one applies: both ranges in one line, each with its score. low: the range of the lower one alone, and high the other one where the client reads that too (plain.js, clientRangeAlt). rcAt: the only one of the two scores at which restrictive conditions are printed. */
const eitherRange = (two, ends, top) => {
  const [low, high] = two.map(x => rangeView(x.row, x.info)),
    names = ends.map(e => scoreName(e));
  return low && high && low.words !== high.words
    ? {
        ...low,
        words: eitherWords(low.words, high.words, names),
        either: ends[0].ogs ? 'ogs' : 'prs',
        low: { words: low.words, rc: !!low.rc },
        ...(top && { high: { words: high.words, rc: !!high.rc } }),
        rc: low.rc || high.rc,
        rcAt: !low.rc === !high.rc ? '' : names[low.rc ? 0 : 1],
      }
    : low;
};
/* The guideline range of one charge under each result that has a score or a grade of its own, in the same words as the ordinary range. */
const rangesOf = (row, info, range) =>
  !range && row.grade !== 'Summary'
    ? []
    : info.branches
        .filter(b => movesOf(b).includes('range'))
        .map(b => {
          const x = other({ row, info }, b),
            ends = bothScores(b),
            r = ends
              ? eitherRange(
                  ends.map(e => other({ row, info }, { ...b, ...e })),
                  ends,
                  b.id === COUNTS_BAN,
                )
              : rangeView(x.row, x.info) || (x.row.grade === 'Summary' ? { words: NO_RANGE } : null);
          return { ...b, label: cap(b.short), ogs: x.row.ogs, grade: x.row.grade, prs: x.row.prs, ends, range: r };
        })
        .filter(b => b.range && b.range.words !== (range ? range.words : NO_RANGE))
        /* The other printed score of the line stands right beside the first one. */
        .sort((p, q) => isSource(q) - isSource(p))
        .filter((b, i, l) => !l.some(t => t.id === b.like && t.range.words === b.range.words));
/* What a page says about the range of one charge: the range in front, every other one beside it, the bar and the ranges on both sides of it.
   Where the lawyer says that the score as entered still counts the conviction that raised a firearm charge, that conviction is excluded (prior.mjs, EXCLUDED). The result without it then leads on every page, and the range at the score as entered stands beside it under a name that says so.
   lead: that result, or null. Its words name the score of each range, because the charge itself still shows the score as entered. No bar is drawn to it, because it can be two ranges. */
export const AS_ENTERED = 'asEntered';
function rangesInView(row, info, range) {
  const ranges = rangesOf(row, info, range),
    lead = ranges.find(b => b.id === EXCLUDED),
    bar = barView(row, info);
  if (!lead || !range) return { range, ranges, bar, ...sides(info), lead: null };
  const at = (lead.ends || [{ prs: lead.prs }]).map(e => {
      const x = other({ row, info }, { ...lead, ...e });
      return { name: scoreName(e), range: rangeView(x.row, x.info), bar: barView(x.row, x.info), ...sides(x.info) };
    }),
    two = !!lead.range.either,
    ends = two ? at : at.slice(0, 1),
    each = f => [...new Set(ends.map(f))],
    beside = k =>
      two
        ? eitherWords(
            ...ends.map((e, i) => (i ? lower(e[k] || 'None') : e[k] || 'None')),
            ends.map(e => e.name),
          )
        : ends[0][k];
  return {
    lead,
    range: {
      ...lead.range,
      ...(two && {
        big: ends.map(e => e.range.big).join(' or '),
        unit: each(e => e.range.unit).length < 2 ? ends[0].range.unit : '',
        sub: cap(ends.map(e => 'with ' + e.name).join(', or ')),
      }),
      level: each(e => e.range.level).join(' or '),
      why: { text: lead.say, cite: lead.cite, url: lead.url },
    },
    ranges: [
      {
        id: AS_ENTERED,
        family: 'prior',
        status: 'open',
        label: 'The score as entered',
        if: 'the score is used as entered',
        unsure: stillCounts(),
        cite: lead.cite,
        url: lead.url,
        ogs: row.ogs,
        grade: row.grade,
        prs: row.prs,
        ends: null,
        range,
      },
      ...ranges.filter(b => b !== lead),
    ],
    bar: bar && {
      ...bar,
      ...(bar.lo !== undefined && ends[0].bar && { lo: ends[0].bar.lo }),
      hi: undefined,
      mit: null,
      agg: null,
    },
    agg: beside('agg'),
    mit: beside('mit'),
  };
}
/* The other ranges of a charge that a fact would bring. The range at the score as entered is none of them. */
export const factRanges = v => v.ranges.filter(b => b.id !== AS_ENTERED);
/* What nobody has answered and what would bring another range, for the line right under the range: each in the words of the engine for what is missing, with the question that asks for it. Which convictions the score counts comes first. → [{ ask, text, family }] */
export function openOnRange(v) {
  const said = v.charge.facts || {},
    asks = asksOf(v),
    seen = new Set();
  return factRanges(v)
    .filter(b => b.status === 'open' && !isSource(b) && b.asks.length > 0)
    .sort((a, b) => (b.family === 'prior') - (a.family === 'prior'))
    .map(b => {
      const text = b.needs[0],
        l = b.asks.map(a => (a === 'history' ? b.family : a)).filter(a => asks.includes(a));
      return { text, family: b.family, ask: l.find(a => ABOUT[a]?.test(text)) || l.find(a => !said[a]) || l[0] };
    })
    .filter(x => !seen.has(x.text) && seen.add(x.text));
}
/* The grades of § 2904(c) and § 5503(b) turn on several questions, and what is named first can be about any of them. */
const ABOUT = {
  custodian: /the child’s parent/,
  alarm: /serious alarm/,
  custodyHours: /how many hours/,
  goodCause: /good cause/,
  paOrder: /valid custody order/,
  paCustody: /partial custody/,
  paResident: /lives in Pennsylvania/,
  leftPa: /out of Pennsylvania/,
  harmIntent: /substantial harm/,
  persisted: /kept going/,
};
/* A range that § 3804(c) moves, with its condition in its words, and alone in rest for a place that shows the range as a large number or in signs. less: the range without § 3804(c). */
const restOn = (range, less, iff) =>
  range && range.words !== ((less && less.words) || '')
    ? {
        ...range,
        words: withIf(range.words, iff),
        rest: iff,
        /* The sentence that the minimum controls the range rests on that minimum too. */
        why: range.why && {
          ...range.why,
          text: range.why.text.replace(
            'This charge’s mandatory minimum',
            'If § 3804(c) applies, this charge’s mandatory minimum',
          ),
        },
      }
    : range;
const withRest = r => {
  const iff = conditionOf([r]),
    g = iff && lessRefusal(r);
  return iff ? { ...r, range: restOn(r.range, rangeView(g.row, g.info), iff) } : r;
};
/* What stands under the ranges of all scores, which have room for signs alone. */
export const stripNote = strip => {
  const on = (strip || []).filter(c => c.rest).map(c => c.prs);
  return on.length
    ? `The range${on.length > 1 ? 's' : ''} at ${
        on.length > 4 ? 'every score' : `score${on.length > 1 ? 's' : ''} ${chargesOf(on).replace(/^charges? /, '')}`
      } hold${on.length > 1 ? '' : 's'} only ${strip.find(c => c.rest).rest}.`
    : '';
};
/* The figures of one charge that rest on § 3804(c) carry their condition in their own words while the refusal is open, so no page can print one without it. A figure that is the same without § 3804(c) stands as it is. */
function withCondition(v, noRc) {
  const iff = conditionOf([v]);
  if (!iff) return v;
  const g = lessRefusal(v),
    range = rangeView(g.row, g.info),
    beside = rangesOf(g.row, g.info, range),
    ends = sides(g.info),
    /* “None. The mandatory minimum is higher.” rests on that minimum as a figure does. */
    put = (words, less) =>
      words === less ? words : /^None\. /.test(words) ? words.replace('None.', `None ${iff}.`) : withIf(words, iff);
  return {
    ...v,
    fine: put(v.fine, g.info.short.fine),
    min: {
      ...v.min,
      text: put(v.min.text, closed(minView(g.info, g.row), [], noRc).min.text),
      /* “The mandatory minimum is 72 consecutive hours. Instead of jail …” “At least 1 year in jail.” */
      notes: v.min.notes.map(n => ({
        ...n,
        text: n.text.replace(/^((?:At least |[^.]*mandatory minimum)[^.]*)\./, (all, t) =>
          /\d/.test(t) ? withIf(t, iff) + '.' : all,
        ),
      })),
    },
    range: restOn(v.range, range, iff),
    ranges: v.ranges.map(b =>
      b.id === 'refusal' ? b : { ...b, range: restOn(b.range, beside.find(q => q.id === b.id)?.range || range, iff) },
    ),
    agg: put(v.agg, ends.agg),
    mit: put(v.mit, ends.mit),
  };
}
/* Everything about one charge. */
export function charge(c, prs, id = 1, about = ALONE) {
  if (about.forOne) about = { ...about.forOne(c), ...(about.reading && { reading: true }) };
  const p = own(c) ?? prs;
  if (about.beside && own(c) !== null) about = { ...about, beside: undefined };
  /* A score that somebody set by hand rests on something else than the convictions entered. One that the sheet gave this charge rests on them without the DUIs, however the score of the case is known by now. */
  if (own(c) !== null && (about.behind || c.ownBy === 'worked'))
    about = { ...about, behind: c.ownBy === 'worked' ? withoutDuis(about.behind || {}) : undefined };
  /* A score that leaves out the conviction behind a firearm ban is read beside the score of the case, which counts it (prior.mjs, countedOf). */
  if (own(c) !== null && prs !== null && own(c) !== prs && (c.facts || {}).outBan === 'yes')
    about = { ...about, whole: prs };
  const kept = [
    c.spec,
    c.facts,
    p,
    about,
    scopeOf(c, about),
    besides(c, about),
    orderOf(c.facts, about, c.uid),
    lastFor(c, about),
  ];
  const hit = keep(cache, JSON.stringify(kept), () => {
    const { row, info, range } = rowAt(c, p, about),
      readings = isHeld({ row }) ? readingsOf(c, p, about, row.none) : [],
      leftOut = [],
      list = readings.length
        ? whichever(readings)
        : markRules(eitherWay(consequences(row, info, leftOut), row, info), row, about, leftOut),
      short = info.short.maximum;
    /* What an answer rules out in one reading is off the list only if no other reading brings it. */
    if (readings.length)
      leftOut.push(...readings[0].view.leftOut.filter(x => !list.some(m => m.rule.id === x.rule.id)));
    const v = {
      row,
      info,
      ...rangesInView(row, info, range),
      readings,
      max: maxView(info),
      maxFull: /^Up to \d/.test(short) ? short.slice(6) : short,
      fine: info.short.fine,
      ...(row.none && row.none.closed
        ? { min: { text: 'Not shown', tone: 'none', notes: [] }, noRc: false }
        : closed(minView(info, row), list)),
      strip: stripView(c, row, about, list.some(SHUT)),
      solo: solo(row, info, list.some(SHUT)),
      consequences: list,
      leftOut,
      alerts: alertsFor(row, info),
      changes: figureMarks(row, about),
      gap: gapOf(info),
      title: row.entry ? splitDesc(wordsOf(row.entry)) : [describe(row), ''],
      applied: applied(row),
      assumed: assumedIn(c, p, about, row, range),
      ...unanswered(row),
    };
    return withCondition(v, list.some(SHUT));
  });
  return {
    ...hit,
    id,
    uid: c.uid,
    charge: c,
    prs: p,
    about,
    outcome: outcomeOf(c),
    /* A day after the arrest (currency.js). */
    passed: passedNote(c.facts, about, c.uid, !hit.row.none),
    filed: c.filed && c.filed.offense !== c.spec.offense ? entry(c.filed.offense) : null,
  };
}
/* A count whose figures the lawyer has worked out for another line than the one it was filed under, because the entered history fits that one (Readings.jsx). The filing itself has not changed. */
export const filedAs = v => (v.filed ? `Filed as ${lineWords(v.filed)}.` : '');
export const filedText = v =>
  !v.filed || v.row.none
    ? filedAs(v)
    : `${filedAs(v)} The figures are for ${lineWords(v.row.entry)}, the line chosen to match the entered history.`;
export const filedForClient = v =>
  v.filed && !v.row.none
    ? plain.figures.number.filed.replace('{0}', lineWords(v.filed)).replace('{1}', lineWords(v.row.entry))
    : '';
/* A count whose line and history do not fit, read once for each line it could stand on: [{ by, only, view, list }]. only: what has to be true for that line. view: the charge as it would be. list: what follows from it.
   If the chosen line is right, the entries are not, and nobody has said what the right ones are. So what no other line could bring is read with the entries left open. A rule on the entries themselves, such as the bar to ARD after a conviction, does not turn on the line and stays as it was entered. */
function readingsOf(c, p, about, { lines, level, passenger, history, days }) {
  const h = about.history,
    open = { history: h && { ...h, dui: '', list: (h.list || []).filter(x => x.kind !== 'dui') } },
    read = (id, more) => charge({ ...c, spec: { ...c.spec, offense: id } }, p, 1, { ...about, ...more, reading: true }),
    /* Neither an alcohol level nor the answer about a passenger has a second reading here. What the charge as filed brings then waits for whether the record supports the line. */
    all = lines.map(({ id, by }) => ({
      id,
      by,
      days,
      only: level || passenger ? 'the record supports this line' : readingOf(entry(id)),
      view: read(id),
    })),
    others = all.filter(r => r.by === 'entries'),
    said = l => new Set(l.flatMap(v => v.consequences.map(saysOf))),
    could = said(others.flatMap(r => [r.view, read(r.id, open)]));
  return all.map(({ id, ...r }) => ({
    ...r,
    list:
      r.by === 'entries' || !history
        ? r.view.consequences
        : [r.view, read(id, open)].flatMap((v, i) => v.consequences.filter(m => could.has(saysOf(m)) === !i)),
  }));
}
/* What follows from such a count: a rule that every reading brings, as the least certain of them has it, and one that only some bring, with what decides it. With no other line to compare, the fit of this one decides them all.
   reading: what decides it, for a line that names the rule without its conditions. only: marks a rule that the charge as filed does not bring. A duty of the charge as filed does not wait for the answer (hitsOf). */
function whichever(readings) {
  const seen = new Map();
  readings.forEach((r, i) => r.list.forEach(m => seen.set(saysOf(m), [...(seen.get(saysOf(m)) || []), { m, i }])));
  return [...seen.values()]
    .map(l => {
      const { m } = [...l].sort((a, b) => RANK[a.m.status] - RANK[b.m.status])[0];
      if (readings.length > 1 && new Set(l.map(x => x.i)).size === readings.length) return m;
      const only = [...new Set(l.map(x => readings[x.i].only))].join(', or ');
      return {
        ...m,
        status: m.status === 'yes' ? 'depends' : m.status,
        needs: [only, (m.status === 'depends' || alongside(m)) && needsOf(m).replace(/\.$/, '')]
          .filter(Boolean)
          .join(', and '),
        reading: only,
        ...(!l.some(x => readings[x.i].by === 'line') && { only }),
      };
    })
    .sort((a, b) => RANK[b.status] - RANK[a.status]);
}
/* A conviction on the exclusion list, or one that requires registration, closes probation with restrictive conditions for the whole sentence. The range and the minimum then stop offering it, and a note says why. */
const SHUT = m => m.status === 'yes' && /^rp-(listed|sex)$/.test(m.rule.id);
export const RC_CLOSED = {
  key: true,
  text: 'Probation with restrictive conditions (RC) is barred by a conviction here, unless the prosecutor waives eligibility and the court accepts it.',
  cite: '42 Pa.C.S. §§ 9802, 9804',
  url: Limits.link('42', '9802'),
};
const closed = (min, list, shut = list.some(SHUT)) =>
  !shut
    ? { min, noRc: false }
    : {
        noRc: true,
        min: / or restrictive probation$/.test(splitIf(min.text)[0])
          ? {
              ...min,
              text: onFigure(min.text, t => t.replace(/, or restrictive probation$/, '')),
              notes: [...min.notes, RC_CLOSED],
            }
          : min,
      };
/* Beside another count the alternative is open only as far as that count lets it be [B05]. */
const RC_BESIDE = {
  key: true,
  text: `Probation with restrictive conditions (RC) is open only to an eligible person. ${SAYS.B05}`,
  cite: '42 Pa.C.S. §§ 9802, 9804',
  url: Limits.link('42', '9802'),
};
/* The note prints only where the matrix or the statute would have allowed the alternative. rcBy: the charges beside this one that close it (onItsPage). among: other counts of this side can still bring a sentence. */
export const rcNote = v =>
  v.noRc
    ? !((v.range && v.range.rc) || (v.min.notes || []).includes(RC_CLOSED))
      ? null
      : v.rcBy
      ? { ...RC_CLOSED, text: RC_CLOSED.text.replace('a conviction here', 'a conviction on ' + v.rcBy) }
      : RC_CLOSED
    : v.among && ((v.range && v.range.rc) || / or restrictive probation$/.test(splitIf(v.min.text)[0]))
    ? RC_BESIDE
    : null;
export const rcBarred = v => !!v.noRc && !!rcNote(v);
/* What must be read before any figure: the listing has ended, or the statute gives a different grade than the one printed. */
function alertsFor(row, info) {
  const out = [],
    x = info.raw.ends,
    e = row.entry;
  /* An answer that ends the charge, or that moves it to a line of another grade (grading.mjs). */
  if (row.none) out.push(row.none.history ? { ...row.none, settle: 'dui' } : row.none);
  if (row.moved) out.push(row.moved);
  /* A saved ruling that the answers contradict. The figures below it leave a result out (history.mjs). */
  info.held.forEach(h => out.push({ text: h.text, cite: h.cite, url: h.url, settle: 'history' }));
  /* A line that only an answer leads to stands beside a listed paragraph on purpose, and its own note says why. */
  if (e && e.own && !e.answered && row.ogs && !standing().has(e.id))
    out.push({
      text: 'The Commission now lists this offense. Use the listed line, which controls over a default score.',
      cite: '204 Pa. Code § 303a.3(a)(4)',
    });
  /* With the day of the offense entered, the listing either fits it or gives no figure (currency.js). */
  if (x && !row.none && !row.facts.offenseDate)
    out.push({ text: `For offenses through ${x.through} only. ${x.next}`, cite: x.cite });
  if (e && /^30 Pa\.C\.S\. § 5507\([abc]\)/.test(e.cite) && e.cls === 'F-3')
    out.push({
      text: 'The Commission lists a third-degree felony when someone dies. The statute does that only under subsection (d), the duty to stay at the scene. Under this subsection the offense is a first-degree misdemeanor, up to 5 years. The score and range here are the Commission’s, for the listed felony.',
      cite: '30 Pa.C.S. §§ 923(a)(7), 5507(e)',
    });
  /* The search finds this line first, and it is the lower of the two grades. */
  if (e && /^18 Pa\.C\.S\. § 6105\(a\)\(1\)$/.test(e.cite) && e.cls === 'F-2')
    out.push({
      text: 'This is a first-degree felony, up to 20 years, if the person had the gun in hand, under their control or within reach, or has an earlier conviction under § 6105(a). Use that line instead if it fits.',
      cite: '18 Pa.C.S. § 6105(a.1)(1.1)(i)',
    });
  return out;
}
/* The app's own lines that the Commission's list has not overtaken. */
let still = null;
const standing = () => (still ||= new Set(offered(getIndex().list).map(x => x.id)));
/* The warning that the grading law leaves out a first offense at one DUI level. */
const gapOf = info => {
  const m = info.raw.maximum || {};
  return m.gap ? { text: m.gap.replace('This lookup', 'This app'), cite: m.gapCite, url: m.gapUrl } : null;
};
const GRADE = {
  'F-1': 'first-degree felony',
  'F-2': 'second-degree felony',
  'F-3': 'third-degree felony',
  'M-1': 'first-degree misdemeanor',
  'M-2': 'second-degree misdemeanor',
  'M-3': 'third-degree misdemeanor',
};
/* The findings that moved this charge's score, with what each really added. */
const STEP = {
  inchoate: 'Attempt, solicitation or conspiracy',
  'dw-possessed': 'Deadly weapon possessed',
  'dw-used': 'Deadly weapon used',
  dv: 'Family or household member',
  school: 'School zone',
  gang: 'Criminal gang',
  ...STEPS, // the findings of engine/findings.mjs
};
const applied = row =>
  row.scoreSteps
    .filter(x => STEP[x.id])
    .map(
      x =>
        STEP[x.id] +
        (x.fixed
          ? ', set at ' + x.to
          : x.to === x.from
          ? ''
          : (x.to > x.from ? ', +' : ', −') + Math.abs(x.to - x.from)) +
        (sourceless(row).some(g => g.id === x.id.replace(/^dw-.*/, 'dw')) ? IF_SHOWN : ''),
    );
/* A weapon, a school zone, a gang or a relationship that counts in the score although nobody has entered how it is known. The figures keep it. Every page that shows the charge says that it still has to be established, and what the range is without it. */
const IF_SHOWN = ', if established',
  NAMES = { dw: 'the weapon', dv: 'the relationship', school: 'the school zone', gang: 'the gang' },
  sourceless = row => (row.general || []).filter(g => g.state === 'yes' && !g.basis);
function assumedIn(c, p, about, row, range) {
  const l = sourceless(row);
  if (!l.length) return null;
  const facts = { ...c.facts };
  l.forEach(g => (facts[g.id === 'dw' ? 'dwBasis' : g.id] = 'alleged'));
  const { range: r } = rowAt({ ...c, facts }, p, about);
  return {
    facts: l.map(g => ({ label: g.label, name: NAMES[g.id] })),
    steps: applied(row).filter(t => t.endsWith(IF_SHOWN)),
    range: r && range && r.words !== range.words ? r : null,
  };
}
/* “Without the weapon: 2 to 5 months or RC”. Nothing where the range is the same either way. */
export const withoutLine = v =>
  v.assumed && v.assumed.range
    ? `Without ${v.assumed.facts.map(f => f.name).join(' and ')}: ${v.assumed.range.words.replace(
        /^[A-Z](?=[a-z])/,
        t => t.toLowerCase(),
      )}${v.assumed.range.rc && !v.noRc ? ' or RC' : ''}`
    : '';
/* The general questions that nobody has answered on a charge, and what was entered without being counted. The figures are the ones without them, and every page that shows the charge says so. */
export const unansweredText = v => {
  const low = l => l.map(x => x.charAt(0).toLowerCase() + x.slice(1)).join(', '),
    n = v.unanswered.length + v.uncounted.length;
  return [
    v.unanswered.length && `Not answered: ${low(v.unanswered)}.`,
    v.uncounted.length && `Entered but not counted: ${low(v.uncounted)}.`,
    n && `The figures here are without ${n === 1 ? 'it' : 'them'}.`,
  ]
    .filter(Boolean)
    .join(' ');
};
/* The question behind its first words. A weapon that was used in a theft counts only once it is known what was taken. */
export const unansweredAt = v => {
  const open = (v.row.general || []).filter(g => g.state === 'open'),
    g = open.find(x => !x.alleged && !x.waits) || open[0];
  return g.theft && g.waits ? 'retailKind' : g.id;
};
/* The range each answer to the deadly weapon question would give. None stands on an answer that adds nothing before it is known what was taken. A weapon that is only alleged adds nothing yet, so its range is the one that a finding would bring. A conviction that closes restrictive probation closes it for each answer. */
export const weaponRanges = (v, how = mini) =>
  Object.fromEntries(
    ['none', 'possessed', 'used'].map(dw => {
      const facts = { ...v.charge.facts, dw },
        r = rowAt(
          { ...v.charge, facts: dw !== 'none' && facts.dwBasis === 'alleged' ? { ...facts, dwBasis: 'found' } : facts },
          v.prs,
          v.about,
        ),
        waits = (r.row.general || []).some(g => g.id === 'dw' && g.waits);
      return [dw, r.range && !waits ? how(r, v.noRc) : ''];
    }),
  );
/* The hours printed in the lowest cells of the matrix, § 303a.14. The comparable fine, § 303a.5, is the hours times the person's hourly wage, or the minimum wage. */
export const HOURS = '204 Pa. Code §§ 303a.14, 303a.5(c)(3)(i)(B)(II)';
export const hoursOf = cell => {
  const m = /\((\d+)-(\d+)\)/.exec(cell ? cell.text : '');
  return m ? `Community service guideline: ${m[1]} to ${m[2]} hours, or a comparable fine.` : '';
};
/* Two printed scores can have hours of their own even where a required minimum brings both to one range. */
export const hoursNote = v => {
  if (!v.range) return null;
  const here = v.range.hours || '',
    code = twoScores(v) && v.prs !== null ? hoursOf((matrixRow(v.row.codeOgs) || {})[v.prs]) : here,
    say = t => t.replace(/^[^:]+: |\.$/g, '') || 'none';
  if (here === code) return here ? { text: here, cite: HOURS } : null;
  return {
    text: `Community service guideline, ${CORRECTION}: ${say(here)}. ${cap(CODE)}: ${say(code)}.`,
    cite: HOURS,
  };
};
/* Second-degree murder by an adult. Commonwealth v. Lee ended automatic life without parole, and Commonwealth v. Collado applies it since its stay of 120 days ran out. The matrix still prints LWOP in row H5.
   So wherever the answer is given, what the court has to decide comes first, and the printed entry after it. */
const LEE = {
  is: info => /individual culpability/.test(info.minimum.note || ''),
  who: 'second-degree murder by an adult',
  name: 'Second-degree murder, adult',
  says: 'The court must assess individual culpability. Life without parole remains possible, but it is not automatic. If parole is permitted, the court sets the minimum. No release date is calculated.',
  printed:
    'The historical matrix entry is LWOP. Confirm governing law and procedural posture, particularly for an older judgment.',
  cite: 'Commonwealth v. Lee, 357 A.3d 356, 395–97 & nn.18, 20 (Pa. 2026); Commonwealth v. Collado, 2026 PA Super 269, slip op. 14–16',
};
/* Whether a decision of the court stands where the matrix still prints a sentence, and the name of that charge: what comes first of all, before a figure or a printed entry [B07]. */
export const courtSets = v => (v.row.ogs === 'H5' && LEE.is(v.info) ? LEE.who : '');
function rangeView(row, info) {
  const r = info.range;
  if (!r) return null;
  const s = r.sum,
    cell = row.cell,
    K = Limits,
    base = {
      printed: dash(r.printed),
      level: cell.level,
      held: r.changed,
      hours: hoursOf(cell),
      why:
        (r.changed || s.alone) && r.notes[0]
          ? {
              ...r.notes[0],
              /* The cell belongs to one of the two printed scores. */
              text: dash(plainText(r.notes[0].text)).replace(
                /^The matrix prints/,
                hasTwoScores(row) ? `With the ${CORRECTION} the matrix prints` : '$&',
              ),
            }
          : null,
    };
  if (s.alone) return { big: 'Life', unit: 'without parole', sub: '', words: 'Life without parole', ...base };
  if (s.life && LEE.is(info))
    return {
      big: 'Life',
      unit: 'maximum',
      name: LEE.name,
      sub: LEE.says,
      words: 'Set by the court after it assesses individual culpability (historical matrix entry: LWOP)',
      say: `Life maximum. ${LEE.says} The historical matrix entry is life without parole.`,
      ...base,
    };
  if (s.life)
    return {
      big: 'Life',
      unit: /Death/.test(r.printed) ? 'or death' : 'without parole',
      sub: /Death/.test(r.printed)
        ? 'The matrix prints life without parole, or death.'
        : 'The matrix prints life without parole. Current law must be checked: see the notes below.',
      words: /Death/.test(r.printed) ? 'Life without parole, or death' : 'Life without parole as printed',
      ...base,
    };
  if (s.atLeast)
    return {
      big: K.termText(s.lo),
      unit: 'or more',
      sub: '',
      words: 'At least ' + K.termText(s.lo),
      min: true,
      ...base,
    };
  if (s.lo) {
    base.min = true;
    const lo = K.term(s.lo),
      hi = s.hi && K.term(s.hi),
      whole = t => !t.d && !t.h,
      n = t => t.y * 12 + t.m;
    const words = !hi
      ? K.termText(s.lo) + ' or more'
      : Totals.rangeWords({ y: 0, m: n(lo), d: lo.d, h: lo.h }, hi, s.less);
    if (!hi)
      return {
        big: whole(lo) ? n(lo) + '+' : K.termText(s.lo),
        unit: whole(lo) ? 'months' : 'or more',
        sub: '',
        words,
        ...base,
      };
    if (whole(lo) && whole(hi))
      return {
        big: n(lo) === n(hi) ? String(n(lo)) : n(lo) + (s.less ? ' to under ' : '–') + n(hi),
        unit: 'months',
        sub: n(hi) >= 24 ? span(n(lo), n(hi), s.less) : '',
        words,
        ...base,
        rc: /\(RC\)/.test(r.big),
      };
    return {
      big:
        K.termText(s.lo) +
        (n(lo) === n(hi) && lo.d === hi.d ? '' : ' to ' + (s.less ? 'less than ' : '') + K.termText(s.hi)),
      small: true,
      unit: '',
      sub: '',
      words,
      ...base,
      rc: /\(RC\)/.test(r.big),
    };
  }
  /* Probation that ends at a maximum in days is counted in days. */
  const most = r.days || s.probation,
    unit = (r.days ? 'day' : 'month') + (most === 1 ? '' : 's') + ' of probation',
    long = r.days ? r.days + ' ' + unit : K.monthsText(s.probation) + ' of probation';
  if (s.probation && !s.sanctions) {
    const rc = r.rcWords ? 'with ' + r.rcWords + ' of restrictive conditions' : '';
    return { big: String(most), unit, sub: rc, words: long + (rc && ', ' + rc), ...base };
  }
  if (s.probation)
    return {
      big: 'RS to ' + most,
      unit,
      sub: 'Restorative sanctions, up to probation',
      words: 'Restorative sanctions up to ' + long,
      ...base,
    };
  return {
    big: 'RS',
    unit: 'restorative sanctions',
    sub: 'Such as a fine, restitution or community service',
    words: 'Restorative sanctions, such as a fine or community service',
    ...base,
  };
}
function maxView(i) {
  const x = i.limit;
  if (x.life) return 'Life';
  if (!x.term || x.none) return i.short.maximum;
  if (!x.other) return Limits.termText(x.term);
  const a = x.other.least / 12;
  return (
    (Number.isInteger(a) && / years$/.test(x.other.mostWords) ? a : Limits.termText(x.term)) +
    ' or ' +
    x.other.mostWords
  );
}
/* Minimums that a court may not be able to use as they stand. The caution is kept apart from the figure and prints wherever the figure does. § 9717 for theft by deception is left out: the court decides whether to impose that one at all. */
const FLOOR = [
  [
    /^42 Pa\.C\.S\. § 9714\(a\)/,
    'The maximum is then twice that minimum. Needs timely notice and proof of the earlier convictions. § 9714(a.1), (d).',
  ],
  [
    /^42 Pa\.C\.S\. § 9718\.2\(a\)/,
    'With a minimum of 25 years the maximum is 50, but § 9718.2(d) does not rule out a longer sentence. Needs timely notice and proof of the earlier convictions. § 9718.2(b), (c).',
  ],
  [/^42 Pa\.C\.S\. § 9717\(a\)$/, 'Unsettled: no decision was found on whether § 9717 can still be enforced.'],
  [/^42 Pa\.C\.S\. § 9718\(a\)\(3\)/, 'The Commonwealth must give notice before conviction. § 9718(c.1).'],
  [
    /^42 Pa\.C\.S\. § 9718\(a\)/,
    'Needs notice before conviction, and the age proved at trial beyond a reasonable doubt. § 9718(c), (c.1).',
  ],
];
/* Section 9714(a.1) sets a maximum of twice its minimum, and some crimes carry more by themselves. Whether that stays open is not settled, so the first is never told as the whole answer there. */
const longest = ({ limit: l }) => (l.life ? Infinity : Math.max(l.months || 0, l.other ? l.other.most : 0)),
  carriesMore = (i, b) => b.family === 'violent' && !!b.ceiling && longest(i) > b.ceiling,
  /* The same for one figure, where the ruling has settled which minimum it is. */
  staysOpen = i =>
    `Whether the ${
      i.limit.life
        ? 'ordinary maximum of life stays'
        : i.limit.other
        ? `longer maximum of ${longest(i) / 12} years stays`
        : `ordinary ${longest(i) / 12} years stay`
    } open under § 9714(e) is not settled.`,
  EITHER_MAX =
    'Section 9714(a.1) sets a maximum of twice that minimum. Whether a longer ordinary maximum stays open under § 9714(e) is not settled. Needs timely notice and proof of the earlier convictions. § 9714(d).';
/* One criminal episode brings the 25-year term once, § 9714(a)(2). A charge that another one can share an episode with says so beside that term. shares: what is open about the others (scenarios.mjs, shareTerm). A minimum of its own is never open, only what § 9714 adds to it. */
const SHARES = {
    open: ' Only one charge of an episode can carry the 25-year term. On the others the minimum is open.',
    adds: ' Only one charge of an episode can carry the 25-year term. What § 9714 adds on the others is open.',
  },
  leftOn = of => (of.some(i => i.shares === 'adds') ? 'adds' : of.some(i => i.shares) ? 'open' : '');
/* of: the charges that the minimum reaches. */
const warned = (k, of = []) => {
  const hit = FLOOR.find(([re]) => re.test(k.cite || ''));
  if (!hit) return k;
  const first = hit === FLOOR[0];
  return {
    ...k,
    caution:
      (first && of.some(i => i.branches.some(b => carriesMore(i, b))) ? EITHER_MAX : hit[1]) +
      ((first && /\b25 years\b/.test(k.text) && SHARES[leftOn(of)]) || ''),
  };
};
export const floorText = k => (k.caution ? k.text.replace(/\.?$/, '. ') + k.caution : k.text);
/* The phrase for § 2704, in words that say what to check. */
const NOTE = {
  'Depends on the special murder-equivalent sentencing rule.':
    'The same as for second degree murder. Commonwealth v. Lee may change it.',
};
/* What an answer took away, where it is more than a minimum. A prior record score says nothing about a minimum, so its reason stands with the range. */
const ENDED = { dui: ' So the higher grade or minimum is left out.' };
/* What stands behind the minimums that turn on earlier convictions: each result as a whole, who has to show what, and when. */
function branchNotes(i, history) {
  const out = [];
  for (const family of ['violent', 'sexual']) {
    const l = i.branches.filter(b => b.family === family);
    l.forEach(b => {
      out.push({
        text: `${b.status === 'found' ? 'The court ruled that' : 'If'} ${b.if}: ${
          b.life
            ? 'life imprisonment'
            : `at least ${b.floor.y} years${
                carriesMore(i, b)
                  ? ''
                  : b.also
                  ? `, and a maximum of twice the minimum, which is ${b.ceiling / 12} years at ${b.floor.y}`
                  : `, and a maximum of ${b.ceiling / 12} years`
              }`
        }.`,
        cite: b.cite,
        url: b.url,
      });
      /* A sentence of life that the crime itself requires leaves no such question. */
      if (carriesMore(i, b) && (i.minimum.fixed || {}).kind !== 'life')
        out.push({
          text: `This crime ${i.limit.other ? 'can carry' : 'carries'} up to ${
            i.limit.life ? 'life' : longest(i) / 12 + ' years'
          }. Section 9714(a.1) sets ${b.ceiling / 12} years with the ${
            b.floor.y
          }-year minimum, but § 9714(e) allows a greater sentence. No decision was found on which controls.`,
          cite: '42 Pa.C.S. § 9714(a.1), (e)',
          url: b.url,
        });
      if (b.also) out.push(b.also, ...(family === 'violent' ? [LANE] : []));
    });
    if (l.length) {
      out.push({
        text: NOTICE,
        cite:
          l[0].shown.replace(/\(a\).*/, family === 'violent' ? '(d)' : '(c)') +
          '; ' +
          BROADEN +
          (family === 'violent' ? '' : ' (§ 9714(d))'),
        url: l[0].url,
      });
      out.push(NO_NOTICE, { text: NOTICED[(history && history.notice && history.notice[family]) || ''], notice: true });
      /* What the person says to each earlier conviction, and what is then left to prove. It stands in the lawyer's own pages only. */
      l[0].admitted.forEach(n => out.push({ text: n.text, cite: n.cite, url: l[0].url, admitted: true }));
      out.push(SCORE[family]);
    }
    if (l.some(b => b.rank === 2)) {
      out.push({ ...SEQUENCE[family], url: l[0].url });
      out.push(SEPARATE[family]);
    }
  }
  /* Two sections that set a minimum for the same conviction: the greater one controls. */
  const apart = i.branches.map(b => b.family).filter(k => TOLD.has(k)),
    /* Two statutes on repeat offenders reach it, and which of them controls is for counsel. The Short report has it too [B02]. */
    both = ['violent', 'sexual'].every(k => apart.includes(k));
  if (apart.length && new Set([...apart, ...(i.minimum.fixed ? ['fixed'] : [])]).size > 1)
    out.push({
      both,
      text: `Where two mandatory minimums reach one conviction, the greater one controls. They are not added together.${
        both ? ' ' + SAYS.B02 : ''
      }`,
      cite: '42 Pa.C.S. § 9716',
      url: Limits.link('42', '9716'),
    });
  i.ruled
    .filter(r => ENDED[r.family] || TOLD.has(r.family))
    .forEach(r => out.push({ text: r.why + (ENDED[r.family] || ' So this minimum is left out.'), cite: r.cite }));
  return out;
}
const NOTICE =
    'The Commonwealth must give notice. After a verdict it is due before sentencing. With a guilty plea it is due before the plea is entered. The court needs the complete record of earlier convictions. The judge decides whether they qualify, by a preponderance of the evidence.',
  BROADEN = 'Commonwealth v. Broaden, 980 A.2d 124, 129–31 (Pa. Super. 2009)',
  /* Pittman read the same words in § 9712(b); Broaden read them in § 9714(d). For § 9718.2 a non-precedential decision says the same: Commonwealth v. Shaulis, Nos. 290 & 291 WDA 2023 (Pa. Super. Dec. 7, 2023), slip op. 21–22 n.13. */
  NO_NOTICE = {
    text: 'The minimum may not be imposed without that notice. The Supreme Court said so on the same words in a companion statute. What late notice leads to is open.',
    cite: 'Commonwealth v. Pittman, 528 A.2d 138 (Pa. 1987) (42 Pa.C.S. § 9712)',
  },
  SCORE = {
    violent: {
      text: 'The prior record score does not decide it. That score also counts juvenile adjudications, other felonies and convictions from one event, and it drops a conviction after a 25-year crime-free period since release.',
      cite: '42 Pa.C.S. § 9714(d); 204 Pa. Code § 303a.4',
    },
    sexual: {
      text: 'The prior record score does not decide it. That score also counts juvenile adjudications and other crimes, and it drops some convictions with time.',
      cite: '42 Pa.C.S. § 9718.2(c); 204 Pa. Code § 303a.4',
    },
  },
  LANE = {
    text: 'The Superior Court has read § 9714(a)(2) as any term of 25 years or more, up to life without parole, and has held that no jury finding is needed for life. The Pennsylvania Supreme Court has not decided it.',
    cite: 'Commonwealth v. Lane, 941 A.2d 34, ¶¶ 6–10 (Pa. Super. 2008) (en banc), as described in Commonwealth v. Lane, No. 1051 EDA 2019, slip op. 4 n.5 (Pa. Super. May 21, 2021) (non-precedential)',
  },
  SEQUENCE = {
    violent: {
      text: 'For the 25-year minimum the strikes must come in sequence: a sentence for the first, a chance to reform, and only then the next offense. The decisions describe that chance as confinement and then release. Earlier crimes that were sentenced together are one strike. Whether the second strike must itself have been sentenced under § 9714(a)(1) is not settled.',
      cite: 'Commonwealth v. Shiffler, 879 A.2d 185, 194–95 (Pa. 2005); Commonwealth v. McClintic, 909 A.2d 1241, 1250–52 (Pa. 2006); Commonwealth v. Fields, 107 A.3d 738 (Pa. 2014); compare Commonwealth v. Armstrong, 74 A.3d 228, 239–42 (Pa. Super. 2013), aff’d, No. 2 EAP 2014 (Pa. Dec. 30, 2014), with Commonwealth v. Ford, 947 A.2d 1251 (Pa. Super. 2008)',
    },
    sexual: {
      text: 'For life the same order is required: the second earlier offense must have come after the sentence for the first and a chance to reform.',
      cite: '42 Pa.C.S. § 9718.2(a)(2); Commonwealth v. Helsel, 53 A.3d 906, 915–17 (Pa. Super. 2012)',
    },
  },
  QUESTION =
    'Whether the earlier crimes came from separate criminal transactions is a different question from whether the convictions exist. In Pennsylvania the judge has decided it. In 2024 the U.S. Supreme Court required a jury finding, or an admission in the plea, on the like question under a federal law',
  DATES = ' The same doubt reaches the dates that prove the order of events.',
  SEPARATE = {
    violent: {
      text:
        QUESTION +
        ', and the dissent named § 9714(a)(2) as a law the rule would reach.' +
        DATES +
        ' No published Pennsylvania decision applying it to § 9714 was found. The 10-year minimum does not turn on this question.',
      cite: 'Commonwealth v. Gordon, 942 A.2d 174 (Pa. 2007); Erlinger v. United States, 602 U.S. 821 (2024)',
      url: 'https://www.supremecourt.gov/opinions/23pdf/23-370_i4dj.pdf',
    },
    sexual: {
      text:
        QUESTION +
        '.' +
        DATES +
        ' No Pennsylvania appellate decision applying it to § 9718.2 was found. The 25-year minimum for one earlier conviction does not turn on this question.',
      cite: 'Commonwealth v. Gordon, 942 A.2d 174 (Pa. 2007); Erlinger v. United States, 602 U.S. 821 (2024); Commonwealth v. Jennings, 2026 PA Super 8 (en banc)',
      url: 'https://www.supremecourt.gov/opinions/23pdf/23-370_i4dj.pdf',
    },
  };
/* How the two repeat-offender statutes work on several counts of one case. */
const EACH = {
  violent: {
    text: 'With one earlier strike, the 10-year minimum applies to each crime of violence here, including a conspiracy and the crime it aimed at. With two or more, only one 25-year term can be imposed for crimes from one criminal episode, and the minimum on the others is open.',
    /* Where one of them has a minimum of its own. */
    adds: 'With one earlier strike, the 10-year minimum applies to each crime of violence here, including a conspiracy and the crime it aimed at. With two or more, only one 25-year term can be imposed for crimes from one criminal episode, and what § 9714 adds to the minimum on the others is open.',
    cite: 'Commonwealth v. Fields, 107 A.3d 738 (Pa. 2014); Commonwealth v. Griffin, 207 A.3d 827 (Pa. 2019); Commonwealth v. McClintic, 909 A.2d 1241 (Pa. 2006)',
  },
  sexual: {
    text: 'With one earlier conviction, the 25-year minimum applies to each listed offense here. Whether several counts from one episode each carry a life term after two or more is not settled.',
    cite: 'Commonwealth v. Fields, 107 A.3d 738 (Pa. 2014); Commonwealth v. Buchanan, 2026 PA Super 200 (Sept. 11, 2026)',
  },
};
const WHICH = {
  lawyer: true,
  text: SAYS.B02,
  cite: '42 Pa.C.S. §§ 9714, 9716, 9718.2',
  url: Limits.link('42', '9716'),
};
/* What a ruling on earlier convictions sets for this count. It is no open fact any more, so it stands as the minimum itself, and says whose word it is.
   Two such rulings, or one beside a fixed minimum: the greater one is shown, 42 Pa.C.S. § 9716. once: one criminal episode brings one such term, § 9714(a)(2), so with several counts it depends on which one carries it (oneTerm). Of two that are equal, the one that stands on every count is shown. */
const AS_RULED = {
  violent: 'As the court ruled. The maximum is then twice that minimum. § 9714(a.1).',
  sexual:
    'As the court ruled. With a minimum of 25 years the maximum is 50, but § 9718.2(d) does not rule out a longer sentence. § 9718.2(b).',
  life: 'As the court ruled. § 9718.2(a)(2).',
};
/* Without notice the minimum may not be imposed (NO_NOTICE), so a figure that was ruled on says when none was given, or when nobody has entered it. */
const UNNOTICED = {
  no: ' Notice is entered as not given, and without it this minimum may not be imposed.',
  '': ' Whether notice was given is not entered, and without it this minimum may not be imposed.',
};
function ruledFloor(i, history) {
  const months = b => (b.life ? Infinity : b.floor.y * 12),
    [b] = i.branches
      .filter(b => AS_RULED[b.family] && b.status === 'found' && (b.life || b.floor))
      .sort((p, q) => months(q) - months(p) || !!p.once - !!q.once),
    f = i.minimum.fixed;
  if (!b || (f && (f.kind === 'life' || (f.term && Limits.inMonths(f.term) >= months(b))))) return null;
  const late = (history && history.notice && UNNOTICED[history.notice[b.family] || '']) || '',
    open = carriesMore(i, b)
      ? `Section 9714(a.1) sets a maximum of twice that minimum, ${b.ceiling / 12} years. ${staysOpen(i)}`
      : '';
  return {
    id: b.id,
    text: b.life ? 'Life' : Limits.termText(b.floor),
    months: months(b),
    late,
    open,
    caution: (open ? 'As the court ruled. ' + open : AS_RULED[b.life ? 'life' : b.family]) + late,
    cite: b.shown || b.cite,
    section: b.section,
    url: b.url,
    once: b.family === 'violent' && !!b.once,
  };
}
/* What has to end before a result that is held back returns: a ruling that conflicts with the answers, a dispute that the court has to decide, or both. l: the results that are held back. */
export const untilOf = l => {
  const both = [l.some(h => !h.dispute) && 'a conflict', l.some(h => h.dispute) && 'a dispute'].filter(Boolean);
  return `until ${both.join(' and ')} ${both.length > 1 ? 'are' : 'is'} resolved`;
};
/* The answer about notice, in words. It moves no figure: without notice the minimum may not be imposed (NO_NOTICE). */
const NOTICED = {
  yes: 'Entered: the Commonwealth has given notice.',
  no: 'Entered: the Commonwealth has not given notice. It can still give it before a plea is entered or, after a verdict, before sentencing.',
  '': 'Not entered: whether the Commonwealth has given notice.',
};
function minView(i, row) {
  const f = i.minimum.fixed,
    ruled = ruledFloor(i, row.history),
    more = i.minimum.when.length,
    held = i.held.length > 0;
  let text,
    tone = 'none';
  if (!f && !more && row.entry && ANOTHER.test(row.entry.cite)) {
    text = 'Depends on the underlying crime';
    tone = 'depends';
  } else if (!f && held) {
    text = 'Held back';
    tone = 'depends';
  } else if (!f) {
    text = NOTE[i.minimum.note] || i.minimum.note || (more ? 'Depends' : row.entry ? 'None found' : 'Not checked');
    tone = more || i.minimum.note ? 'depends' : 'none';
  } else {
    tone = 'yes';
    text =
      f.kind === 'life'
        ? f.text.replace(/ imprisonment/, '').replace(/\.$/, '')
        : f.kind === 'years-to-life'
        ? Limits.termText(f.term) + ' to life'
        : f.kind === 'probation'
        ? Limits.termText(f.term) + ' of probation'
        : Limits.termText(f.term) + (/restrictive/.test(f.text) ? ', or restrictive probation' : '');
  }
  /* own: the minimum without the ruling. It belongs to the ordinary range and the ordinary maximum, and the ruled one never does. */
  const own = ruled && {
    text,
    tone,
    cite: f ? f.cite : '',
    url: f ? f.url : '',
    caution: (f && warned(f).caution) || '',
  };
  if (ruled) {
    text = ruled.text;
    tone = 'yes';
  }
  const notes = [];
  if (ruled) notes.push({ text: `${ruled.text}. ${ruled.caution}`, cite: ruled.cite, url: ruled.url });
  if (f)
    notes.push(
      {
        /* The figure is short, “72 hours”. The sentence under it has the word of the statute as well. */
        text: floorText(warned(f)).replace(
          /^(\d+)-hour mandatory minimum\./,
          'The mandatory minimum is $1 consecutive hours.',
        ),
        cite: f.cite,
        url: f.url,
      },
      ...(f.more || []).map(m => (typeof m === 'string' ? { text: m } : m)),
    );
  /* § 6121 sets a minimum longer than half of its own maximum, and so did § 1543(b)(1)(i) before Act 58 of 2025. A flat term has no such half. */
  if (f && f.kind === 'jail' && f.term && !f.flat && !i.limit.life && Limits.inMonths(f.term) > i.limit.months / 2)
    notes.push({
      text: `This mandatory minimum is longer than half of the ${i.limit.adjective} maximum, the usual limit on a minimum sentence.`,
      cite: '42 Pa.C.S. § 9756(b)(1)',
      url: Limits.link('42', '9756'),
    });
  i.minimum.when.forEach(w => notes.push({ ...w, text: floorText(warned(w, [i])) }));
  notes.push(...branchNotes(i, row.history));
  if (i.minimum.after && i.minimum.after.text) notes.push(i.minimum.after);
  /* A Tier III conviction brings probation and no prison term. The two answers stand together, so neither is read as the other. */
  if (i.raw.tier && i.raw.tier.answer === 'yes' && i.raw.tier.tier === 3)
    notes.push({
      text: `${
        text === 'None found' ? 'No mandatory prison term was identified on these facts. ' : ''
      }The court must add three years of consecutive probation, even past the maximum sentence.`,
      cite: '42 Pa.C.S. § 9718.5',
      url: Limits.link('42', '9718.5'),
    });
  return {
    text,
    tone,
    notes,
    held,
    ...(held && { until: untilOf(i.held) }),
    ...(ruled && { ruled, own }),
    caution: [
      ruled ? ruled.caution : f && warned(f).caution,
      (f || ruled) &&
        held &&
        `Another minimum, under ${i.held.map(h => h.section).join(' and ')}, is held back ${untilOf(i.held)}.`,
    ]
      .filter(Boolean)
      .join(' '),
    cite: ruled ? ruled.cite : f ? f.cite : '',
    url: ruled ? ruled.url : f ? f.url : '',
  };
}
/* Several counts of one side with the 25-year term of § 9714(a)(2) as ruled. Only one of the counts of an episode can carry it, so none of them shows it as its own unless every one of them is named as an episode by itself.
   A count without a letter can come from any of the episodes, so it stands with all of them, and there are as many terms as named episodes (scenarios.mjs, termsIn). A minimum that the count carries in any case stands first. */
function oneTerm(views) {
  const l = views.filter(v => v.counted && v.info.branches.some(b => b.status === 'found' && b.once && !b.life)),
    eventOf = v => (v.row.facts && v.row.facts.event) || '',
    loose = l.some(v => !eventOf(v));
  l.filter(v => v.min.ruled && v.min.ruled.once).forEach(v => {
    const same = l.filter(q => loose || eventOf(q) === eventOf(v)),
      terms = new Set(same.map(eventOf).filter(Boolean)).size || 1;
    if (same.length < 2) return;
    const { ruled, own } = v.min,
      text = `${ruled.text} on ${TERMS[terms] || terms} of ${chargesOf(same.map(q => q.id).sort((p, q) => p - q))}`,
      /* A minimum that one of them carries in any case is not open. */
      kept = same.some(q => (q.min.ruled ? q.min.own : q.min).tone === 'yes'),
      caution = ONE_TERM[kept ? 'adds' : 'open'] + ruled.late,
      sure = own.tone === 'yes',
      rest = sure ? '' : kept ? ', otherwise open' : `, open on the other${same.length - terms > 1 ? 's' : ''}`;
    v.min = {
      ...v.min,
      ruled: { ...ruled, text: text + rest, caution },
      text: sure ? `${own.text}, or ${text}` : text + rest,
      tone: sure ? 'yes' : 'depends',
      shared: true,
      notes: v.min.notes.map((x, k) => (k ? x : { ...x, text: `${text + rest}. ${caution}` })),
      caution: v.min.caution.replace(ruled.caution, caution),
    };
  });
}
/* What a ruled minimum still needs to be read with it, once for the counts that say the same. It is no open fact, so it stands with the notes of the totals and not with their conditions. */
function ruledNotes(views) {
  const by = new Map();
  views
    .filter(v => v.counted && v.min.ruled)
    .forEach(v => {
      const key = `${v.min.ruled.text}. ${v.min.ruled.caution}`;
      by.set(key, [...(by.get(key) || []), v]);
    });
  return [...by].map(([text, l]) => ({
    lawyer: true,
    text: `${cap(chargesOf(l.map(v => v.id)))}: ${text}`,
    cite: l[0].min.cite,
    url: l[0].min.url,
  }));
}
const TERMS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const ONE_TERM = {
  open: 'As the court ruled. One criminal episode brings only one such term. The minimum on the other charges is open. § 9714(a)(2).',
  adds: 'As the court ruled. One criminal episode brings only one such term. What § 9714 adds to the minimum on the other charges is open. § 9714(a)(2).',
};
/* The range at each prior record score, held to this charge's legal limits, short enough for a button. Days, hours and years are never shortened to a letter. noRc: a conviction bars restrictive conditions, so they are not offered. */
const mini = (r, noRc) => {
  const x = r.info.range,
    rc = !noRc && / \(RC\)/.test(x.big);
  if (x.days)
    return `${x.sum.sanctions ? 'RS–' : ''}${x.days} days P${
      x.rcWords && !noRc ? ` / ${x.rcWords.replace(/ months?$/, '')} RC` : ''
    }`;
  const t = x.big
    .replace(GLOSS, '')
    .replace(' (RC)', '')
    .replace(/^(\d+) months$/, '$1')
    .replace('RS - ', 'RS–')
    .replace(/^At least (.+)$/, '$1+')
    .replace(/ plus /g, ' + ')
    .replace(', up to ', ' to ');
  return dash(t) + (rc ? ' RC' : '');
};
/* A cell of the matrix in words. */
export const cellWords = text => exact(Logic.describeCell(text).plain);
/* The same for a screen reader: whole words, without what stands in brackets, and “to” where the eye reads a dash. */
const spoken = t =>
  lower(
    t
      .replace(/ \((?!missing: )[^()]*\)/g, '')
      .replace(' / ', ', with ')
      .replace(/(\d)[–-](?=\d)/g, '$1 to '),
  );
export const aloud = (r, noRc) =>
  r.range.name
    ? 'life maximum'
    : onFigure(
        spoken(r.range.words),
        t => t + (r.range.rc && !noRc ? ', or probation with restrictive conditions' : ''),
      );
function stripView(c, row, about, noRc) {
  const cells = matrixRow(row.ogs);
  if (!cells) return null;
  return [0, 1, 2, 3, 4].map(p => {
    const r = withRest(rowAt(c, String(p), about)),
      /* No score brings a sentence of its own there: the court decides (LEE). */
      same = r.range && r.range.name;
    return {
      prs: String(p),
      text: same ? 'Life' : r.range ? mini(r, noRc) : cellText(cells[p].text),
      say: r.range ? aloud(r, noRc) : spoken(cellWords(cells[p].text)),
      ...(r.range && r.range.rest && { rest: r.range.rest }),
      printed: r.range && r.range.held ? spoken(cellWords(cells[p].text)) : '',
      level: cells[p].level,
    };
  });
}
/* Aggravated and mitigated ranges as months that can be read out, not sums left to do in court. */
function sides(i) {
  const r = i.range;
  if (!r) return { agg: '', mit: '' };
  const s = r.sum,
    n = t => (t ? (t.y || 0) * 12 + (t.m || 0) : 0);
  let agg = cap(r.aggravated || ''),
    mit = cap(r.mitigated || ''),
    m;
  if ((m = agg.match(/^Up to (\d+) months above the top of the standard range\.$/)) && s.hi)
    agg = (s.less ? n(s.hi) : 'More than ' + n(s.hi)) + ' up to ' + (n(s.hi) + +m[1]) + ' months';
  if ((m = mit.match(/^Up to (\d+) months below the bottom of the standard range\.$/)) && s.lo)
    mit = n(s.lo) - m[1] + ' months or more but less than ' + n(s.lo) + ' months';
  /* Six months of probation is the least the law allows on a first DUI, so restorative sanctions alone are not open: 204 Pa. Code §§ 303a.3(c)(1), 303a.6(d)(5). */
  const f = i.minimum.fixed;
  if (f && f.kind === 'probation' && /^RS\b/.test(mit))
    mit = 'From ' + Limits.termText(f.term) + ' of probation, the mandatory minimum';
  /* “51 months or more but less than 60 months” is “51 to under 60 months”. The limits are the same. */
  mit = mit
    .replace(/^(\d+) months? or more but less than (\d+ months?)\b/, '$1 to under $2')
    .replace(/^(\d+ days?|\d+ hours?) or more but less than (\d+ months?)\b/, '$1 to under $2');
  return { agg, mit };
}
const endOf = (s, side, base, cap) => {
  if (!s || /^None/.test(s)) return null;
  let m;
  if (side === 'hi') {
    if ((m = s.match(/up to ([\d.]+) months?/)) && !/above/.test(s)) return Math.min(+m[1], cap);
    if ((m = s.match(/Up to (\d+) months above/))) return Math.min(base + +m[1], cap);
  } else {
    if (/^RS|restorative sanctions/i.test(s)) return 0;
    if ((m = s.match(/^([\d.]+) months? or more/))) return +m[1];
    if ((m = s.match(/^([\d.]+) days? or more/))) return +m[1] / 30;
    if ((m = s.match(/Up to (\d+) months below/))) return Math.max(0, base - +m[1]);
    if ((m = s.match(/less than/))) return 0;
  }
  return null;
};
/* The two ends that the bar names: in years where they come out whole, otherwise in months, as the ranges do. A maximum in days stays in days, and so does its half. */
const ends = n =>
  n >= 12 && n % 12 === 0 ? n / 12 + (n === 12 ? ' year' : ' years') : n + (n === 1 ? ' month' : ' months');
/* Numbers for the exposure bar: everything drawn against the statutory maximum. */
function barView(row, info) {
  const r = info.range,
    lim = info.limit,
    inM = Limits.inMonths;
  if (lim.life) return { life: true };
  const max = lim.months;
  /* A bar that stops at 20 years would hide the life term. A summary offense and contempt have no range to place on one, and a summary jail term can be flat. */
  if (!max || lim.orLife || ['Summary', 'Contempt'].includes(row.grade)) return null;
  const f = info.minimum.fixed,
    days = daysOf(lim),
    out = {
      max,
      half: max / 2,
      floor: f && f.term && f.kind === 'jail' ? inM(f.term) : null,
      kind: null,
      say: days ? { max: days + ' days', half: days / 2 + ' days' } : { max: ends(max), half: ends(max / 2) },
    };
  if (!r) return out;
  const s = r.sum;
  if (s.probation !== undefined && !s.lo) {
    out.kind = 'probation';
    out.lo = 0;
    out.hi = Math.min(s.probation, max);
    out.agg = endOf(r.aggravated, 'hi', out.hi, max);
    return out;
  }
  if (s.lo) {
    out.kind = 'confinement';
    out.lo = inM(s.lo);
    out.hi = s.hi ? inM(s.hi) : max / 2;
    out.mit = endOf(r.mitigated, 'lo', out.lo, max / 2);
    out.agg = endOf(r.aggravated, 'hi', out.hi, max / 2);
    if (out.mit !== null && out.mit >= out.lo) out.mit = null;
    if (out.agg !== null && out.agg <= out.hi) out.agg = null;
  } else out.kind = 'sanctions';
  return out;
}

/* ---- consequences ---- */
/* Background: true of nearly every charge, or a cost. It never speaks for an area while a rule about this charge applies. */
const QUIET = new Set(['imm-ard', 'imm-protection-order']),
  quiet = r => QUIET.has(r.id) || r.subject === 'costs';
const FIRST = { 'imm-advice': 2, 'imm-travel': 1 }, // read before the immigration flags, and leads them when nothing specific applies
  early = r => FIRST[r.id] || 0;
/* Among rules about this charge, the gravest go first whatever order the charges were added in. Grounds that reach many kinds of offense come after a rule about this one. */
const BROAD = /^imm-(custody|cimt-long|cimt-short|cov-general|dv$)/;
const LEADS = [
    'imm-murder-rape',
    'imm-3126-a7',
    'imm-3126-a8',
    'imm-sex-minor-af',
    'imm-child-porn-af',
    'imm-trafficking',
    'imm-drug-traffic',
    'imm-mj-traffic',
    'imm-firearm-ground',
    'imm-6105-af',
    'imm-weapon-af',
  ],
  place = r => {
    const i = LEADS.indexOf(r.id);
    return i >= 0 ? i : BROAD.test(r.id) ? 100 : 99;
  };
const general = r => (!r.beside && r.match.some(c => c.all)) || quiet(r),
  fileOrder = new Map(rules.map((r, i) => [r.id, i]));
const lead = list =>
  [...list].sort(
    (a, b) =>
      a.general - b.general ||
      quiet(a.rule) - quiet(b.rule) ||
      early(b.rule) - early(a.rule) ||
      place(a.rule) - place(b.rule) ||
      RANK[b.status] - RANK[a.status] ||
      fileOrder.get(a.rule.id) - fileOrder.get(b.rule.id),
  )[0] || null;
/* A review card that reaches every charge speaks of this one once an answer about it settles the question. */
const placed = m => ({
  ...m,
  area: areaOf(m.rule),
  general: general(m.rule) && !(m.rule.status === 'review' && m.status === 'yes'),
});
function consequences(row, info, left) {
  return matchRules(rules, row, info, left).map(placed);
}
/* Where an open fact would change the grade, a rule that only some of the possible grades bring turns on that fact. One that several other grades bring names those grades, because the fact behind the first of them would be too narrow.
   Two rules with the same words, such as the DNA sample for a felony and for a misdemeanor, are one rule here. */
const NAMES_GRADE = /\b(?:is|as) a (?:felony|misdemeanor)\b|\bgraded\b/;
const saysOf = ({ rule: r }) => JSON.stringify([r.subject, r.title, r.text, r.needs, r.bars, r.duration, r.relief]);
/* A rule of the grade that the facts entered meet stands before one that waits for something else. */
const fitsFirst = (a, b) => !!b.fits - !!a.fits;
function eitherWay(list, row, info) {
  const grades = [];
  /* Two grounds that bring one grade with different scores are one condition for a rule that goes by the grade. A finding on top of one of them adds no condition for the grade (onTop). */
  for (const b of info.branches.filter(b => b.grade && b.grade !== row.grade && !b.onTop)) {
    const same = b.family === 'grade' && grades.find(g => g.family === 'grade' && g.grade === b.grade);
    if (same) same.if += ', or ' + b.if;
    else grades.push({ ...b });
  }
  const others = grades.map(b => {
      const x = other({ row, info }, b);
      return { b, then: consequences(x.row, x.info, []) };
    }),
    says = saysOf,
    has = (l, m) => l.some(q => says(q) === says(m)),
    more = new Map();
  if (!others.length) return list;
  others.forEach(({ b, then }) =>
    then
      .filter(m => !has(list, m))
      .forEach(m => {
        const old = more.get(says(m));
        more.set(says(m), {
          m: old && RANK[old.m.status] >= RANK[m.status] ? old.m : m,
          from: [...(old ? old.from : []), b],
        });
      }),
  );
  return [
    ...list.map(m => {
      const not = m.status !== 'review' && others.find(o => !has(o.then, m));
      if (!not) return m;
      /* The grades that bring this rule: the printed one, and any other possible one that has it too. */
      const printed = [row.grade, ...others.filter(o => has(o.then, m)).map(o => o.b.grade)];
      if (m.status === 'yes') return { ...m, status: 'depends', needs: not.b.unless, printed };
      /* A rule that already waits for a fact waits for the grade as well. */
      const own = needsOf(m);
      return {
        ...m,
        printed,
        ...(!NAMES_GRADE.test(own) &&
          printed.every(gradeWords) && {
            needs: [`the offense is ${anyGrade(printed)}`, own].filter(Boolean).join(', and '),
          }),
      };
    }),
    ...[...more.values()].map(({ m, from }) => {
      const only =
        from.length < 2
          ? from[0].if
          : from.length === others.length && row.grade === 'Summary'
          ? 'the offense is graded above a summary offense'
          : 'the offense is ' + anyGrade(from.map(b => b.grade));
      return {
        ...m,
        status: m.status === 'yes' ? 'depends' : m.status,
        needs: [only, (m.status === 'depends' || alongside(m)) && needsOf(m).replace(/\.$/, '')]
          .filter(Boolean)
          .join(', and '),
        branch: from[0].id,
        only,
        /* The facts entered so far meet the condition of one of these grades. */
        fits: from.some(b => b.status !== 'open'),
        grades: from.map(b => b.grade),
        /* How many grades above a summary offense are possible, where the ordinary result is one. */
        among: row.grade === 'Summary' ? others.length : 0,
      };
    }),
  ].sort((a, b) => RANK[b.status] - RANK[a.status] || fitsFirst(a, b)); // what is sure first, what needs review last, as without another grade
}
/* Some suspensions come once for each conviction, even from one crash (stacks), so two counts bring two terms. DUI counts bring one for each drive: whether a second conviction from one drive adds a term is not settled, and a rule of its own says so (lic-dui-second-count). Rules under one heading are counted together. */
const DUI_TERM = /^lic-dui-/;
const sureOnes = (list, fits, of) =>
  new Set(list.filter(m => fits(m.rule)).flatMap(m => (m.each || [m]).filter(x => x.status === 'yes').map(of)));
const drivesIn = (list, title) =>
  sureOnes(
    list,
    r => DUI_TERM.test(r.id) && (!title || r.title === title),
    x => x.drive || 'charge ' + x.id,
  );
const times = (list, r) =>
  DUI_TERM.test(r.id)
    ? Math.max(1, drivesIn(list, r.title).size)
    : !r.stacks
    ? 1
    : Math.max(
        1,
        sureOnes(
          list,
          q => q.stacks && q.title === r.title,
          x => x.id,
        ).size,
      );
/* The line for a suspension names the gravest one, how many convictions bring it, and how many more are sure. It is not settled whether a DUI adds its own term to the one for homicide by vehicle while DUI, so there it is not counted. */
function suspensionLine(all, m) {
  const n = times(all, m.rule),
    sure =
      m.status === 'yes'
        ? [
            ...new Map(
              all
                .filter(x => x.rule.subject === 'license' && x.status === 'yes' && x.rule.title !== m.rule.title)
                .map(x => [x.rule.title, x.rule]),
            ).values(),
          ]
        : [];
  const named = DUI_TERM.test(m.rule.id) ? drivesIn(all, m.rule.title) : new Set(),
    more =
      sure.filter(r => r.stacks).reduce((s, r) => s + times(all, r), 0) +
      (m.status === 'yes' && !all.some(x => /^lic-dui-(companion|beside)-homicide$/.test(x.rule.id))
        ? [...drivesIn(all)].filter(d => !named.has(d)).length
        : 0);
  return (
    m.rule.title +
    (n > 1 ? `, for each of ${n} convictions` : '') +
    (more ? `, plus ${more} more suspension${more > 1 ? 's' : ''}` : '')
  );
}
/* The suspension that a DUI brings by itself, one entry for each drive, while its length is open, or while nobody knows whether a first offense is spared. By its title alone it would look settled, and beside a suspension that is sure nothing would be said of it.
   A drive that surely has 18 months needs no entry. A term that turns on which line is the right one (reading) and the DUI beside a homicide by vehicle while DUI keep their own words. sure: the 12 months stand already, and only the 18 are open. turns: what decides it. A long condition stays on the card of the rule, because the line has to be short enough for a phone. */
const OWN_TERM = /^lic-dui-(?:12-first|12-repeat|18|following-diversion-12)$/;
function openTerms(all) {
  const by = new Map();
  if (!all.some(m => /^lic-dui-(companion|beside)-homicide$/.test(m.rule.id)))
    all
      .filter(m => OWN_TERM.test(m.rule.id))
      .forEach(m =>
        (m.each || [m]).forEach(x => {
          const k = x.drive || 'charge ' + x.id;
          by.set(k, [...(by.get(k) || []), { m, x, long: m.rule.id === 'lic-dui-18' }]);
        }),
      );
  return [...by.values()].flatMap(l => {
    const sure = l.filter(({ x }) => x.status === 'yes'),
      open = l.filter(({ x }) => x.status !== 'yes' && !x.met),
      long = open.filter(o => o.long),
      brief = open.filter(o => !o.long);
    if (!open.length || l.some(({ m }) => m.reading) || sure.some(o => o.long) || (sure.length && !long.length))
      return [];
    const both = long.length && (sure.length || brief.length),
      spared = !sure.length && brief.length && brief.every(({ m }) => m.rule.refused),
      why = [...new Set(long.map(({ m }) => needsOf(m)))].join(', or '),
      EXEMPT = ', unless the first-offense exemption fits';
    return {
      rules: [...new Set(open.map(o => o.m))],
      sure: sure.length > 0,
      months: both ? '12 or 18' : long.length ? '18' : '12',
      turns: both
        ? why.length < 40 && !spared
          ? `, 18 if ${why}`
          : ', depending on what is still open' + (spared ? EXEMPT : '')
        : spared
        ? EXEMPT
        : `, if ${needsOf(open[0].m)}`,
      /* The charges that need a conviction first, where nobody has said how one of them ended. */
      waits: open.every(({ x }) => x.maybe) ? [...new Set(open.map(({ x }) => x.id))] : [],
    };
  });
}
/* What the line for Driving says about the license, and the rules behind it. The gravest suspension that is sure goes first. Without one it is what a DUI brings by itself, before a suspension that turns on something else, such as the use of a vehicle. Only one of another count that waits for nothing but its conviction still goes first. What is open for another drive follows. other: the rule that stands before it in the line. Under one that applies, a suspension that waits for a conviction says so. */
function licenseLine(all, other) {
  const first = lead(all.filter(m => m.rule.subject === 'license'));
  if (!first) return null;
  const open = openTerms(all),
    applies = (other || first).status === 'yes',
    unless = ids => (applies && ids.length ? ', if ' + convicted(ids) : ''),
    named = o => `${o.months}-month license suspension${o.turns}`,
    met = !!first.each && first.each.some(x => x.met),
    own =
      first.status !== 'yes' && !(met && !OWN_TERM.test(first.rule.id)) && (open.find(o => !o.waits.length) || open[0]),
    raised = /^lic-dui-(?:12|following)/.test(first.rule.id) && open.find(o => o.sure),
    line = suspensionLine(all, first),
    more = open.filter(o => o !== own && !o.sure && !(applies && o.waits.length)),
    /* Those of other drives that read the same are counted together. */
    like = o => more.filter(q => q.months + q.turns === o.months + o.turns),
    twin = own ? like(own) : [];
  return {
    text:
      (own
        ? named(own) + (twin.length ? `, for each of ${twin.length + 1} convictions` : unless(own.waits))
        : raised
        ? named(raised) + line.slice(first.rule.title.length)
        : line + (other && first.reading ? ', if ' + first.reading : met ? unless(waits(first)) : '')) +
      more
        .filter(o => !twin.includes(o) && like(o)[0] === o)
        .map(o => {
          const n = like(o).length;
          return `, plus ${n} more suspension${n > 1 ? 's' : ''} of ${o.months} months${o.turns}`;
        })
        .join(''),
    named: [
      ...new Set([...(own ? own.rules : [first, ...(raised ? raised.rules : [])]), ...more.flatMap(o => o.rules)]),
    ],
  };
}
/* Rules for one line of work or one kind of tie to an employer. For a job nobody named they depend on what the person does, so the line for the area does not say that they apply. */
const SOME_JOBS = new Set([...JOBS, 'educator', 'health-exclusion', 'police', 'pension']);
const jobsNamed = p =>
  new Set([
    ...(p.licensed ? p.boards || [] : []).map(subjectOf),
    ...FLAGS.filter(f => p[f.id]).flatMap(f => f.subjects || []),
  ]);
/* The label of these areas is their strongest one, so the rule named beside it has that label too. */
const strongest = l => lead(l.filter(m => m.status === best(l)));
export function byArea(whole, profile) {
  const jobs = jobsNamed(profile || {}),
    unnamed = m => m.area === 'work' && SOME_JOBS.has(m.rule.subject) && !jobs.has(m.rule.subject);
  return AREAS.map(a => {
    /* The multistate nursing license turns on any felony, and the murder entries say that the lists leave the crime out. Neither is a sign that a board lists the charge. */
    const full = whole.filter(m => m.area === a.id),
      all = full.map(m => (m.status === 'yes' && unnamed(m) ? { ...m, status: 'depends' } : m)),
      telling = all.filter(m => !/^lic-nursing-multistate$|-violence-murder$/.test(m.rule.id)),
      specific = telling.filter(m => !m.general),
      top = a.id === 'immigration' && specific.length ? strongest(specific) : lead(telling);
    let headline = top ? top.rule.title : '',
      named = top ? [top] : [];
    const guns = a.id === 'firearms' && top ? gunView(all) : null;
    if (guns) ({ headline, named } = guns);
    /* Whoever opens Driving asks about the license. When the strongest rule is about something else, such as an evaluation before sentencing, the license answer stands beside it. */
    const other = top && top.rule.subject !== 'license' ? top : null,
      license = a.id === 'driving' ? licenseLine(telling, other) : null;
    if (license) {
      headline = (other ? other.rule.title + '. ' : '') + license.text;
      named = [...(other ? [other] : []), ...license.named];
    }
    /* What a commercial driver surely loses stands in the line too, because it can outlast the suspension. */
    const trade = a.id === 'driving' ? all.filter(m => m.rule.subject === 'cdl' && m.status === 'yes') : [],
      loss = trade.find(m => m.rule.duration === 'Life') || trade[0];
    if (loss && !named.includes(loss)) {
      headline += `. ${loss.rule.title}`;
      named = [...named, loss];
    }
    let nurse = null;
    if (a.id === 'licensing' && all.length) {
      const n = new Set(specific.map(m => m.rule.subject).filter(isBoard)).size,
        wide = specific.find(m => m.rule.subject === 'health-license' && m.status === best(specific));
      nurse = (!n && !wide && all.find(m => m.rule.id === 'lic-nursing-multistate')) || null;
      headline =
        [wide && wide.rule.title, n && `Listed by ${n} of ${boards.length} state boards`].filter(Boolean).join('. ') ||
        (nurse
          ? jobs.has('lic:nursing')
            ? 'Nursing: a felony bars a multistate license. Not on another board’s list'
            : 'A felony bars a multistate nursing license. Not on a board’s list'
          : 'Not on a board’s list; still reviewed');
      named = nurse ? [nurse] : wide ? [wide] : n ? [] : all.filter(m => m.rule.subject === 'licensing');
    }
    /* These areas answer several questions at once, so the line names the strongest subjects instead of one rule. */
    if (a.id === 'immigration' && top) headline = plusMore(top, specific);
    /* The line names the gravest answer. Another record of the case, or another path for the same one, can have its own. */
    if (a.id === 'record' && top)
      headline = plusMore(
        top,
        specific.filter((m, i) => specific.findIndex(q => q.rule.title === m.rule.title) === i),
      );
    if (a.id === 'sentencing' && top && top.status === 'yes') {
      const n = all.filter(m => m.status === top.status && m.general === top.general).length - 1;
      if (n > 0) headline = `${top.rule.title}, plus ${n} more`;
    }
    if (top && (['work', 'civic'].includes(a.id) || (a.id === 'sentencing' && top.status !== 'yes'))) {
      const g = bySubject(all).filter(s => s.items.some(q => q.general === top.general && q.status === top.status)),
        more = g.length - 3;
      if (g.length > 1)
        named = g.slice(0, 3).map(s => s.items.find(q => q.general === top.general && q.status === top.status));
      if (g.length > 1)
        headline =
          cap(
            g
              .slice(0, 3)
              .map((s, i) => (i ? lower(s.label) : s.label))
              .join(', '),
          ) + (more > 0 ? ` and ${more} more` : '');
      if (a.id === 'work' && named.every(unnamed)) headline = 'Rules for some jobs: ' + lower(headline);
    }
    return {
      ...a,
      list: full,
      top,
      named,
      status: !covered.has(a.id)
        ? 'off'
        : nurse
        ? nurse.status
        : top
        ? ['licensing', 'immigration'].includes(a.id) && specific.length
          ? best(specific)
          : a.id === 'licensing'
          ? 'review'
          : guns
          ? guns.status
          : top.status
        : 'none',
      headline: !covered.has(a.id)
        ? 'Not covered in this version'
        : headline || (['work', 'licensing'].includes(a.id) ? NO_RULE : 'No rule found'),
    };
  });
}
const plusMore = (top, specific) => top.rule.title + (specific.length > 1 ? `, plus ${specific.length - 1} more` : '');
/* Rules that turn on something other than the conviction: a court order, an open charge, drug use, how property was used, or what was done. A plea to another charge does not end them. */
export const NOT_BY_CONVICTION = new Set(rules.filter(r => r.turnsOn).map(r => r.id));
/* Firearms asks three questions, so the line answers all three. Rules that turn on a court order, an open charge or drug use wait inside. */
const gunRules = all => {
  const own = byConviction(all);
  return ['pa-firearms', 'fed-firearms', 'ltcf']
    .map(k => {
      const l = own.filter(m => m.rule.subject === k),
        s = best(l);
      return l.find(m => m.status === s);
    })
    .filter(Boolean)
    .sort((a, b) => RANK[b.status] - RANK[a.status]);
};
/* The line, the label beside it and the rules behind it always speak for the same questions. When no ban on firearms applies, the strongest rule speaks for the area under its own title, such as the federal ban on having explosives. It also goes first when it is more certain than any ban on firearms, so adding a charge never makes the label weaker. */
const gunView = all => {
  const line = gunLine(all),
    own = byConviction(all),
    guns = gunRules(all),
    top = lead(own),
    first = lead(own.filter(m => RANK[m.status] > RANK[best(guns)]));
  return !line
    ? { headline: top.rule.title, status: top.status, named: [top] }
    : first
    ? { headline: `${first.rule.title}. ${line}`, status: first.status, named: [first, ...guns] }
    : { headline: line, status: best(guns), named: guns };
};
const isBoard = subject => subject.startsWith('lic:');
const byConviction = all => {
  const own = all.filter(m => !NOT_BY_CONVICTION.has(m.rule.id));
  return own.length ? own : all;
};
function gunLine(all) {
  const by = k => best(all.filter(m => m.rule.subject === k && !NOT_BY_CONVICTION.has(m.rule.id))),
    pa = by('pa-firearms'),
    fed = by('fed-firearms'),
    carry = by('ltcf');
  const bans = st =>
    pa === st && fed === st
      ? 'Pennsylvania and federal bans'
      : pa === st
      ? 'Pennsylvania ban'
      : fed === st
      ? 'Federal ban'
      : '';
  const sure = [bans('yes'), carry === 'yes' && 'no license to carry'].filter(Boolean).join('; '),
    may = bans('depends'),
    ask = bans('review');
  return [
    cap(sure),
    may && may + (may.endsWith('s') ? ' depend' : ' depends') + ' on the facts',
    !sure && !may && carry === 'depends' && 'License to carry depends on the facts',
    !may && ask && ask + (ask.endsWith('s') ? ' need' : ' needs') + ' review',
  ]
    .filter(Boolean)
    .join('. ');
}
const lower = s =>
  /^(RRRI|ARD|DNA|EMS|State|Medicare|Pennsylvania)/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1);
const best = l => l.reduce((s, m) => (RANK[m.status] > RANK[s] ? m.status : s), 'none');
/* Rules gathered under their subjects: rules on this charge before general ones, strongest first. */
export function bySubject(list) {
  const g = new Map();
  list.forEach(m => {
    const k = m.rule.subject;
    if (!g.has(k)) g.set(k, []);
    g.get(k).push(m);
  });
  return [...g]
    .map(([subject, items]) => ({
      subject,
      label: subject.startsWith('lic:')
        ? items[0].rule.board || boardName(subject.slice(4))
        : SUBJECTS[subject] || subject,
      items: items.sort(
        (a, b) => early(b.rule) - early(a.rule) || a.general - b.general || RANK[b.status] - RANK[a.status],
      ),
      status: best(items),
      general: items.every(m => m.general),
    }))
    .sort((a, b) => a.general - b.general || RANK[b.status] - RANK[a.status]);
}
/* A license, a job or a role with no rule. It must never read as good news, so the same words stand on every surface. */
export const NO_RULE = 'No rule found. That is not a clearance.';
const isWork = id => /^job:|^(?:cdl|children|elder|health|military|publicjob)$/.test(id);
/* The line of a row about the defendant names its gravest rule and counts the others, so that one heading never stands for a separate ground. The grounds for one exclusion from Medicare and Medicaid are named together when they have the same label: “for health fraud, or for patient abuse”. */
function rowOf(top, specific) {
  const each = specific.filter(
      (m, i) => m.rule.title !== top.rule.title && specific.findIndex(q => q.rule.title === m.rule.title) === i,
    ),
    ban = top.rule.subject === 'health-exclusion' && top.rule.title.slice(0, top.rule.title.indexOf(' for ') + 1),
    same = ban ? each.filter(m => m.status === top.status && m.rule.title.startsWith(ban + 'for ')) : [],
    more = each.length - same.length;
  return {
    named: [top, ...same],
    headline:
      [top.rule.title, ...same.map(m => m.rule.title.slice(ban.length))].join(', or ') +
      (more ? `, plus ${more} more` : ''),
  };
}
/* Every licensee of a state board has to report, whether or not the board lists the charge. That has a time limit, so it stands first in the row of each of these boards. A license or job outside them has a rule of its own. */
/* A summary offense need not be reported, and the grade can still be open, so the row names the grades as the rule does. */
const REPORT = 'Report a felony or misdemeanor conviction, plea or ARD to the board in writing within 30 days',
  OWN_LIST = `This board’s own list: ${NO_RULE}`;
/* What matters for this person. A health board brings the Medicare and Medicaid rules with it. */
const boardRow = (list, slug) => {
  const own = list.filter(m => m.rule.subject === 'lic:' + slug),
    wide = list.filter(
      m => m.rule.subject === 'licensing' || (m.rule.subject === 'health-license' && HEALTH.has(slug)),
    ),
    top = lead(own) || wide.find(m => !m.general) || null,
    report = wide.find(m => m.rule.id === 'licensing-general'),
    all = [...own, ...wide],
    found = top
      ? rowOf(
          top,
          all.filter(m => !m.general),
        )
      : { named: wide, headline: report ? OWN_LIST : NO_RULE + ' The board can still weigh the offense' };
  return {
    id: 'lic:' + slug,
    label: boardName(slug),
    list: all,
    top,
    status: (top || report || { status: 'review' }).status,
    named: [...new Set([report, ...found.named].filter(Boolean))],
    headline: [report && REPORT, found.headline].filter(Boolean).join('. '),
  };
};
/* The private questions that nobody has answered and that a rule here turns on, the ones with a deadline first. Work with children has a notice of its own (duties.js). */
/* unsure: with what was asked and is still not known, for the row that says what to ask in private. */
export const unasked = (list, profile, unsure = false) =>
  ASK.filter(id => id !== 'children' && (v => v === undefined || (unsure && v === 'unsure'))((profile || {})[id]))
    .map(id => FLAGS.find(f => f.id === id))
    .filter(
      f =>
        f.apart ||
        (f.subjects.length
          ? list.some(m => f.subjects.includes(m.rule.subject))
          : list.some(m => m.area === 'licensing' || JOBS.includes(m.rule.subject))),
    );
export function forClient(list, profile) {
  const chosen = profile.boards || [];
  return FLAGS.filter(f => profile[f.id] && !f.apart).flatMap(f =>
    f.id !== 'licensed'
      ? [pick(list, f.subjects, f.row, f.id)]
      : !chosen.length
      ? [
          {
            id: 'licensed',
            label: 'License or job',
            status: 'review',
            headline: 'Choose a license or job under About the defendant',
            list: list.filter(m => m.area === 'licensing'),
          },
        ]
      : [
          ...chosen.map(key =>
            key.startsWith('job:') ? pick(list, [subjectOf(key)], boardName(key), key) : boardRow(list, key),
          ),
          ...(!profile.elder && chosen.some(x => HEALTH.has(x))
            ? [pick(list, ['health-exclusion'], 'Medicare and Medicaid', 'health')]
            : []),
        ],
  );
}
function pick(list, subjects, label, id) {
  const all = list.filter(m => subjects.includes(m.rule.subject)),
    specific = all.filter(m => !m.general),
    top = id === 'noncitizen' && specific.length ? strongest(specific) : lead(all);
  if (!top && !rules.some(r => subjects.includes(r.subject)))
    return { id, label, list: all, top, status: 'off', headline: 'Not covered in this version' };
  if (top && id === 'gun') return { id, label, list: all, top, ...gunView(all) };
  /* What cannot wait goes first: advice, travel and detention, then the gravest ground. */
  if (top && id === 'noncitizen') {
    const { text, named } = promptsFor(all),
      own = specific.length > 0;
    return {
      id,
      label,
      list: all,
      top,
      named: [...new Set([...named, top])],
      status: own ? best(specific) : top.status,
      headline: [...text, own && plusMore(top, specific)].filter(Boolean).join('. ') || top.rule.title,
    };
  }
  return {
    id,
    label,
    list: all,
    top,
    status: top ? top.status : 'none',
    ...(top ? rowOf(top, specific) : { named: [], headline: isWork(id) ? NO_RULE : 'No rule found' }),
  };
}
/* One list for the whole case: each rule once, with each charge's own answer, in the same order whatever order the charges were added. */
export function merge(views) {
  /* Two rules that say the same thing, such as the DNA sample for a felony and for a misdemeanor, are one entry. */
  const by = new Map(),
    key = ({ rule: r, needs }) =>
      JSON.stringify([r.subject, r.title, r.text, needs || r.needs, r.bars, r.duration, r.relief]);
  views.forEach(v =>
    v.consequences.forEach(m => {
      const k = key(m),
        old = by.get(k),
        /* A rule that needs a conviction waits for one where nobody has said how the charge ended. One that never needs a conviction does not: “if there is a conviction” would be wrong for an arrest, a program or what was done. */
        maybe = !!v.maybe && !m.rule.turnsOn && !m.rule.unconvicted,
        status = maybe && m.status === 'yes' ? 'depends' : m.status,
        one = {
          id: v.id,
          status,
          byMax: m.byMax,
          by: m.by,
          ...(m.change && { change: m.change }),
          ...(maybe && { maybe, met: m.status === 'yes' }),
          ...(v.out && { out: v.out }),
          ...(v.drive && { drive: v.drive }),
        };
      if (!old) by.set(k, { ...m, status, ids: [v.id], each: [one] });
      else {
        old.ids.push(v.id);
        old.each.push(one);
        old.inchoate = old.inchoate || m.inchoate;
        old.byMax = old.byMax || m.byMax;
        if (RANK[status] > RANK[old.status]) old.status = status;
      }
    }),
  );
  return [...by.values()].sort(
    (a, b) => RANK[b.status] - RANK[a.status] || fitsFirst(a, b) || fileOrder.get(a.rule.id) - fileOrder.get(b.rule.id),
  );
}
/* The rules that an answer took off the list, each once with its reason and its charges. Nothing is dropped without a trace. */
export function leftOutOf(views) {
  const by = new Map();
  views.forEach(v =>
    [
      ...v.leftOut.map(x => ({ title: x.rule.title, why: x.why, cite: x.cite })),
      ...(v.info.ruled || []).map(x => ({
        title: x.title || FAMILY[x.family].out,
        why: x.why,
        check: x.check,
        cite: x.cite,
      })),
    ].forEach(x => {
      const k = JSON.stringify([x.title, x.why]);
      if (!by.has(k)) by.set(k, { ...x, ids: [] });
      if (!by.get(k).ids.includes(v.id)) by.get(k).ids.push(v.id);
    }),
  );
  return [...by.values()];
}
/* The two ends of a score that is not settled: “OGS 13 or 14”, “PRS 0 or 1”, and “PRS 0 to 2” where another lies between them. */
export const scoreSpan = (b, k) =>
  b.ends && b.ends[0][k]
    ? `${k.toUpperCase()} ${b.ends[0][k]} ${k === 'prs' && b.between ? 'to' : 'or'} ${b.ends[1][k]}`
    : '';
/* Another range of one charge, named by what brings it: “With harm to a listed animal (OGS 9)”. Where only a longer minimum moves the range, its section stands there. Where only the maximum is longer, and lets the range reach further, that is named. A result that fits what was entered says so. */
export const rangeAltName = (b, v) =>
  b.id === AS_ENTERED
    ? `With the score as entered (PRS ${b.prs})`
    : `With ${b.label.charAt(0).toLowerCase() + b.label.slice(1)}${b.status === 'fits' ? ', as entered' : ''} (${
        [
          b.grade !== v.row.grade && gradeText(b.grade),
          scoreSpan(b, 'ogs') || (b.ogs && b.ogs !== v.row.ogs && 'OGS ' + b.ogs),
          scoreSpan(b, 'prs') || (b.prs !== v.row.prs && 'PRS ' + b.prs),
        ]
          .filter(Boolean)
          .join(', ') ||
        ((b.maximum > (v.info.limit?.months || 0) || b.most?.life) && !b.floor ? 'longer maximum' : b.section)
      }${sinceOf(b) && ', ' + sinceOf(b)})`;
export const rangeAltText = (b, v) =>
  onFigure(
    b.range.words,
    t =>
      t +
      (b.range.rc && !v.noRc
        ? `, or ${b.range.rcAt ? `with ${b.range.rcAt} ` : ''}probation with restrictive conditions (RC), if eligible`
        : ''),
  );
/* “Charge 1”, or “Applies: charge 1. Depends: charge 2.” when one label would overstate the weaker charge. A rule that another count brought names that count. */
export function whose(m) {
  if (!m.each) return '';
  const plain = waits(m).length > 0;
  if (m.each.every(x => x.status === m.each[0].status)) {
    const by = [...new Set(m.each.flatMap(x => x.by || []))].sort((a, b) => a - b),
      /* Two counts that bring a rule for each other bring it together. */
      both = m.each.length > 1 && m.each.every(x => x.by && x.by.length) && by.every(n => m.ids.includes(n));
    return cap(called(m.each, plain)) + (both ? ', together' : by.length ? ', because of ' + chargesOf(by) : '');
  }
  return ['yes', 'depends', 'review']
    .map(k => [k, m.each.filter(x => x.status === k)])
    .filter(x => x[1].length)
    .map(([k, l]) => `${STATUS[k]}: ${called(l, plain && k === m.status)}.`)
    .join(' ');
}
/* The charges of a rule, and how one ended where that is not a conviction. plain: the condition already says that a conviction is needed. */
const MARK = { withdrawn: 'withdrawn', acquitted: 'acquitted' };
function called(l, plain) {
  const mark = x => MARK[x.out] || (x.maybe && !plain ? 'if convicted' : ''),
    marked = l.filter(mark);
  return (
    chargesOf(l.map(x => x.id)) +
    (!marked.length
      ? ''
      : marked.length === l.length && marked.every(x => mark(x) === mark(marked[0]))
      ? ` (${mark(marked[0])})`
      : ` (${marked.map(x => `charge ${x.id}: ${mark(x)}`).join(', ')})`)
  );
}
/* The charges whose conviction is not known, where nothing surer brings the rule. */
const waits = m => {
  const top = (m.each || []).filter(x => x.status === m.status);
  return top.length && top.every(x => x.maybe) ? top.map(x => x.id) : [];
};
/* Why a rule that turns on the maximum sentence could not be settled, naming the charge in a case with several. */
const TURNS = {
  fact: 'This rule turns on the maximum sentence, which depends on a fact here. Confirm it.',
  law: 'This rule turns on the maximum sentence. No decision was found that settles the maximum for an attempt, solicitation or conspiracy to commit this offense. Confirm it.',
  inchoate:
    'This rule turns on the maximum sentence, which is not stated for an attempt, solicitation or conspiracy to commit this offense. Confirm it.',
};
/* A rule about an open question of law can also have conditions of its own. They stay needed whichever way the question is answered, so its card prints them too. */
const alongside = m => m.status === 'review' && m.rule.status === 'review' && !!m.rule.needs;
/* The condition a rule waits for. An answer that settled a part of it leaves its own words in m.needs. Where the answers met all of it, only the conviction is missing. */
export function needsOf(m) {
  const met = (m.each || []).some(x => x.met) && m.each.every(x => x.met || x.status !== m.status),
    own =
      !met &&
      (m.branch ||
        alongside(m) ||
        (m.status === 'depends' && (m.needs || m.rule.status === 'depends' || !waits(m).length)))
        ? m.needs || m.rule.needs || ''
        : '',
    ids = waits(m);
  return [ids.length && convicted(ids), own].filter(Boolean).join(', and ');
}
/* How that condition opens. “Applies if” would say that an open question is settled once the conditions are met. */
export const needsLead = m =>
  alongside(m) && !m.branch && !m.only && !waits(m).length && !/^there is a conviction on /.test(m.needs || '')
    ? 'Also needed'
    : 'Applies if';
export function maxNote(m) {
  if (!m.byMax) return '';
  const each = (m.each || [{ byMax: m.byMax }]).filter(x => x.byMax),
    many = m.each && m.each.length > 1;
  return Object.keys(TURNS)
    .map(k => [k, each.filter(x => x.byMax === k).map(x => x.id)])
    .filter(x => x[1].length)
    .map(([k, ids]) => (many ? cap(chargesOf(ids)) + ': ' : '') + TURNS[k])
    .join(' ');
}

/* ---- the whole case ---- */
/* The totals add every charge that carries a sentence. Which others merge depends on facts the app does not ask for. */
export const MERGES = {
  text: 'Counts a separate sentence on each charge in the totals. Charges that arise from a single criminal act merge into one sentence if all elements of one are included in the other. Mark a charge that merges as merged.',
  cite: '42 Pa.C.S. § 9765',
  url: Limits.link('42', '9765'),
};
/* Whether one grade is higher than another, as far as the two say it themselves. Equal grades are not. Nor is one that cannot be placed: an ungraded felony beside one with a degree, or a grade that a statute sets by itself. */
const placeOf = g => {
  const murder = /^Murder of (\d)/.exec(g),
    crime = /^([FM])(?:-(\d))?(?:\^\d)?$/.exec(g);
  return murder
    ? { kind: 4, degree: murder[1] }
    : crime
    ? { kind: crime[1] === 'F' ? 3 : 2, degree: crime[2] }
    : { kind: g === 'Summary' ? 1 : 0 };
};
export function isHigher(a, b) {
  const [x, y] = [placeOf(a), placeOf(b)];
  return !!x.kind && !!y.kind && (x.kind === y.kind ? x.degree < y.degree : x.kind > y.kind);
}
/* A count that somebody marked as merged stays out of every total. Where its grade or its gravity score is higher, or its maximum or its certain minimum longer, than that of every count in them, the totals can be too low, or have the range of the other count. No figure changes. Among several counts nobody has said which one it merged with, so a count that is higher than only some of them is not named. DUI counts that the app keeps to one sentence are ranked before this (engine/events.mjs).
   merged: which of them it is. of: the count. client: the same without a score, where the numbers can be too low. */
const RANGE_RULE = {
  cite: '204 Pa. Code § 303a.2(a)(1)',
  url: 'https://www.pacodeandbulletin.gov/Display/pacode?file=/secure/pacode/data/204/chapter303a/s303a.2.html',
};
/* What a count carries whatever is still open, in months: its maximum without a further fact, and its mandatory jail term, the fixed one or a longer one that the court has ruled on. */
const mostOf = v => (v.info.limit.life ? Infinity : v.info.limit.months || 0),
  leastOf = v => {
    /* While the refusal is open, only the minimum of the penalty without § 3804(c) is certain. */
    const { fixed: f } = (isOpen(v.row) ? lessRefusal(v) : v).info.minimum;
    return Math.max(
      v.min.ruled ? v.min.ruled.months : 0,
      !f || f.kind === 'probation' ? 0 : f.kind === 'life' ? Infinity : f.term ? Limits.inMonths(f.term) : 0,
    );
  },
  leastWords = v =>
    !leastOf(v) ? 'none that is certain' : v.min.ruled ? `${v.min.ruled.text}, as the court ruled` : v.min.text;
function mergedNotes(views) {
  const one = v => chargesOf([v.id]),
    ogs = v => rankOf(v.row.ogs),
    /* The same with the printed Code, for a line that has two scores (engine/sources.mjs). */
    inCode = v => rankOf(v.row.codeOgs || v.row.ogs),
    /* Contempt never merges, 23 Pa.C.S. § 6114(d), so nothing is measured against it. */
    stay = views.filter(v => v.counted && !v.row.none && !isContempt(v)),
    scored = stay.filter(v => v.row.ogs),
    topBy = size => scored.filter(v => size(v) === Math.max(...scored.map(size))),
    says = v =>
      `${cap(one(v))}: gravity score ${scoresText(v.row)}${provisional(v) ? ' (provisional)' : ''}, ${
        v.lead
          ? 'range with the raising conviction left out, as entered, ' + v.range.words
          : v.range
          ? 'standard range ' + rangeWordsOf(v)
          : 'no range without a prior record score'
      }.`,
    /* The client reads about a range only where the other one starts higher. */
    longer = (v, x) => v.range && x.range && v.range.words !== x.range.words && (v.bar?.lo ?? 0) >= (x.bar?.lo ?? 0),
    note = (v, merged, text, { cite, url }, client) => ({
      stop: true,
      key: true,
      closed: true,
      lawyer: true,
      merged,
      of: v.id,
      text: `${cap(one(v))} is marked as merged, but its ${text}`,
      ...(client && {
        client: client === true ? `${plain.figures.merged.here[merged]} ${plain.figures.merged[merged]}` : client,
        either: client !== true,
      }),
      cite,
      url,
    });
  /* A held count has no figures to measure against. A merged one that can belong to it, such as a second DUI count from the same drive, is not measured against the others in its place. A crash crime is graver than the driving in it, so it never belongs to a held DUI. */
  const waits = v =>
    !(kindOf(v.row) || {}).whole &&
    views.some(
      x =>
        isHeld(x) &&
        x.outcome !== 'merged' &&
        (kindOf(v.row) || {}).kind === kindOf(x.row).kind &&
        relation(v.row, x.row) !== 'apart',
    );
  if (!stay.length) return [];
  return views
    .filter(v => v.outcome === 'merged' && !v.row.none && !waits(v))
    .flatMap(v => {
      const grade = stay.every(x => isHigher(v.row.grade, x.row.grade)),
        /* A line can have a higher score in one source and not in the other. The note then says in which. */
        [byList, byCode] = [ogs, inCode].map(size => scored.length > 0 && scored.every(x => size(v) > size(x))),
        score = byList || byCode,
        top = topBy(byList ? ogs : inCode),
        double = [v, ...scored].some(twoScores),
        than = l => (l.length > 1 ? 'every charge in the totals' : one(l[0])),
        /* A longer term that a sentence on this count could bring and the totals do not have. A higher grade says it already, and beside a count of a higher grade the rule says which of them carries the sentence. */
        terms =
          grade || stay.some(x => isHigher(x.row.grade, v.row.grade))
            ? []
            : [
                ['maximum', mostOf(v), x => (x.info.limit.unknown ? Infinity : longest(x.info)), x => x.max],
                ['mandatory minimum', leastOf(v), leastOf, leastWords],
              ]
                .filter(([, own, size]) => own > Math.max(...stay.map(size)))
                .map(
                  ([name, , , words]) =>
                    `${name} (${words(v)}) is longer than that of ${than(stay)}${
                      stay.length > 1 ? '' : ` (${words(stay[0])})`
                    }`,
                );
      return [
        terms.length > 0 &&
          note(
            v,
            'term',
            `${terms.join(
              ', and its ',
            )}. When charges merge, the court sentences only on the higher graded offense. The totals leave ${one(
              v,
            )} out, so they may be too low. Check which charge should be marked.`,
            MERGES,
            true,
          ),
        grade &&
          note(
            v,
            'grade',
            `grade (${gradeText(v.row.grade)}) is higher than the grade of ${than(stay)}${
              stay.length > 1 ? '' : ` (${gradeText(stay[0].row.grade)})`
            }. When charges merge, the court sentences only on the higher graded offense. The totals leave ${one(
              v,
            )} out, so they may be too low. Check which charge should be marked.`,
            MERGES,
            true,
          ),
        score &&
          note(
            v,
            'score',
            `gravity score is higher than that of ${than(scored)}${
              byList === byCode
                ? ''
                : ` with the ${byList ? CORRECTION : CODE}, and not with the ${byList ? CODE : CORRECTION}`
            }. ${says(v)} ${
              scored.length > 1
                ? `The highest score in the totals is on ${chargesOf(top.map(x => x.id))}${
                    String(topBy(ogs).map(x => x.id)) === String(topBy(inCode).map(x => x.id))
                      ? ''
                      : ` with the ${byList ? CORRECTION : CODE}`
                  }. `
                : ''
            }${[...top.map(says), assumes([v, ...top])]
              .filter(Boolean)
              .join(' ')} The totals do not use the range of ${one(
              v,
            )}. Which range applies after the merger is open and for an attorney.`,
            RANGE_RULE,
            /* The client's sheet has no range where a score is not settled, so no range on it is called too low. */
            !grade && !terms.length && (double ? plain.figures.merged.either : top.every(x => longer(v, x))),
          ),
      ].filter(Boolean);
    });
}
/* Pa.R.Crim.P. 590(a)(3)(iii)(C), from January 1, 2027: does any charged offense carry more than six months? Exactly six months does not. */
const overSix = views => {
  const most = views.map(v => {
    const l = v.info.limit,
      m = l.life ? Infinity : l.unknown || isClosed(v) ? null : l.other ? l.other.most : l.months;
    return m <= 6 && altsOf(v.solo, 'maximum').length ? null : m;
  });
  return most.some(m => m > 6) ? 'yes' : most.some(m => m === null || m === undefined) ? 'unknown' : 'no';
};
/* What is left of a charge that ended without a conviction: what turns on an order, a refused test, a petition, the property or what was done. After an acquittal none of these is certain. A report of how the charge ended is still owed where a rule says so, whatever the end was. */
const REMAINS = new Set(['order', 'property', 'conduct', 'petition', 'killing', 'use', 'refusal', 'refusal-boat']);
const ending = v =>
  v.consequences
    .filter(m => REMAINS.has(m.rule.turnsOn) || m.rule.afterwards)
    .map(m =>
      v.outcome === 'acquitted' && m.status === 'yes' && !m.rule.afterwards
        ? { ...m, status: 'depends', needs: AFTER_NOT_GUILTY }
        : m,
    );
const AFTER_NOT_GUILTY = 'the law still reaches the case after an acquittal';
/* The rest of what a withdrawal or an acquittal does not end, in the words of the offer comparison. Restitution and exclusion from Medicare need a conviction. */
const OPEN_AFTER = ['family', 'housing', 'educator', 'sheriff', 'admission'];
const PRESUMED = {
  id: 'property',
  title: 'Property forfeiture',
  text: 'After an acquittal of every crime that allows the forfeiture, the property is presumed to have been lawfully used or possessed. The owner is entitled to a hearing. The Commonwealth can rebut the presumption.',
  cite: '42 Pa.C.S. § 5805(m)',
};
/* found: every rule of the case, profile: what the lawyer said about the client. Discipline of an educator is for one, and the sheriff's judgment adds nothing where another count bars the license to carry. */
const endedView = (v, found, profile) => ({
  id: v.id,
  outcome: v.outcome,
  title: fullName(v),
  /* What is still listed for this charge, without the duties that every charge brings. */
  listed: found.filter(m => !m.general && m.each.some(e => e.out && e.id === v.id)).map(m => m.rule.title),
  stays: [
    ...(v.outcome === 'acquitted' && v.consequences.some(m => m.rule.turnsOn === 'property') ? [PRESUMED] : []),
    ...OPEN_AFTER.filter(
      k =>
        v.consequences.some(m => [m.rule.outlasts, m.rule.partly].includes(k)) &&
        (k !== 'educator' || subjectsFor(profile || {}).has('educator')) &&
        (k !== 'sheriff' || !found.some(m => m.status === 'yes' && topicOf(m.rule).topic === 'carry')),
    ).map(k => ({ id: k, ...STAYS[k] })),
  ],
});
/* A DUI that counts as a later offense on the same day can have another grade, and then more than the totals changes. */
function dayNotes(l, views) {
  const grade = id => views.find(v => v.id === id).row.grade,
    /* ways: the counts with another grade in each order that is told together. Whichever drive was entered first, they are the same. */
    hit = l
      .filter(s => s.family === 'sameday')
      .map(s => ({
        ...s,
        ways: (s.alike ? s.each : [s.raised])
          .map(k => k.filter(x => x.row.grade !== grade(x.id)).sort((p, q) => p.id - q.id))
          .filter(k => k.length)
          .sort((p, q) => p[0].id - q[0].id),
      }))
      .filter(s => s.ways.length);
  if (!hit.length) return [];
  const of = l => GRADE[l[0].row.grade] || 'crime of another grade',
    graded = l => [...new Set(l.map(x => x.row.grade))].map(g => l.filter(x => x.row.grade === g)),
    /* The lower grade first, whichever drive was entered first. */
    rising = l => graded(l).sort((p, q) => (isHigher(p[0].row.grade, q[0].row.grade) ? 1 : -1)),
    named = l =>
      graded(l)
        .map(l =>
          l.length > 1
            ? `${chargesOf(l.map(x => x.id))} are then ${of(l).replace(/(felony|misdemeanor)$/, m =>
                m === 'felony' ? 'felonies' : 'misdemeanors',
              )}`
            : `charge ${l[0].id} is then a ${of(l)}`,
        )
        .join(' and '),
    which = [
      ...new Set(
        hit.flatMap(s =>
          !s.alike || (s.drives === 2 && s.ids.length > 2)
            ? s.ways.map(named)
            : s.ids.length > s.drives
            ? `every count of a later drive is then a ${rising(s.ways.flat()).map(of).join(' or a ')}`
            : rising(s.ways[0])
                .flat()
                .map((x, i) => `${i ? 'another one' : `one of ${chargesOf(s.ids)}`} is then a ${of([x])}`)
                .join(' and '),
        ),
      ),
    ];
  return [
    {
      lawyer: true,
      text: `If the DUI sentenced first counts as an earlier offense, ${
        hit.some(s => s.some) ? 'in the orders shown ' : ''
      }${which.join(
        ', or ',
      )}. Its other consequences change with the grade, and they are not listed here. Look up the line for the later offense to see them.`,
      cite: hit[0].cite,
      url: hit[0].url,
    },
  ];
}
/* A saved ruling that the answers contradict, said once for the whole case. closed: it stands with what may not be relied on, ahead of the totals and at the head of a report's preview. client: what the client's first page says instead. */
const conflictNotes = (views, live) =>
  ['violent', 'sexual'].flatMap(family => {
    const mine = h => h.family === family && !h.dispute,
      on = live.filter(v => v.info.held.some(mine));
    if (!on.length) return [];
    const h = on[0].info.held.find(mine);
    return {
      stop: true,
      key: true,
      closed: true,
      settle: 'history',
      text:
        views.length < 2
          ? h.text
          : `Conflicting history on ${chargesOf(on.map(v => v.id))}. ${SAYS.B01} The saved ruling under ${
              h.section
            } counts more earlier convictions than the answers here allow. No repeat-offender figure or total under ${
              h.section
            } is available for ${
              on.length > 1 ? 'them' : 'it'
            } until you resolve the conflict. The totals here leave that result out. If the ruling stands, they may be too low.`,
      client: plain.figures.conflict,
      cite: h.cite,
      url: h.url,
    };
  });
/* A dispute on which the number of earlier convictions that count turns (history.mjs). It stands in the same places. The days of two charges can give it two endings, and then each has a notice. */
const disputeNotes = (views, live) => {
  const by = new Map();
  live.forEach(v =>
    v.info.held
      .filter(h => h.dispute)
      .forEach(h => by.set(h.text, { ...h, ids: [...((by.get(h.text) || {}).ids || []), v.id] })),
  );
  return [...by.values()].map(h => ({
    stop: true,
    key: true,
    closed: true,
    settle: 'history',
    text: views.length < 2 ? h.text : h.text.replace(/^Held\./, `Held on ${chargesOf(h.ids)}.`),
    client: plain.figures.dispute,
    cite: h.cite,
    url: h.url,
  }));
};
const notMerger = m => m.rule.subject !== 'merger';
/* Two DUIs from separate incidents bring a commercial driver the loss for life, whatever alcohol level each one proves. So a count that is held back for its level or its passenger alone can still be one of the two, and the rule waits for the record on it. read: the counts with figures. → the rule as it stands on each count, by the number of the count */
function lossForLife(read, live) {
  const level = live.filter(v => isHeld(v) && !v.row.none.history),
    all = [...read, ...level],
    lists = level.length
      ? together(
          rules.filter(r => r.metBy === 'cdl-drives'),
          all,
          [],
        )
      : [],
    held = new Set(level.map(v => v.id)),
    /* The rule on each count, with the counts it stands beside. A count with figures that has it beside another one of those does not wait for any record. */
    on = lists.flatMap((l, i) =>
      l
        .filter(m => m.rule.metBy === 'cdl-drives')
        .map(m => ({ m, id: all[i].id, by: m.by || [] }))
        .filter(({ id, by }) => held.has(id) || by.some(x => held.has(x))),
    ),
    /* Two counts that have figures bring it without any other. */
    sure = on.some(({ m, id, by }) => m.status === 'yes' && !held.has(id) && by.some(x => !held.has(x))),
    /* Beside one that has figures a single line is enough. */
    one = [...held].filter(h =>
      on.some(({ id, by }) => (id === h ? by.some(x => !held.has(x)) : !held.has(id) && by.includes(h))),
    ),
    two = [...held].filter(h => on.some(({ id }) => id === h)),
    record = `the record supports the ${
      one.length
        ? `line for ${one.map(id => chargesOf([id])).join(' or ')}`
        : `lines for ${two.length > 2 ? 'two of ' : ''}${chargesOf(two)}`
    }`;
  return new Map(
    (sure ? [] : on).map(({ m, id }) => [
      id,
      [
        {
          ...m,
          status: 'depends',
          needs: [record, m.status === 'depends' && needsOf(m).replace(/\.$/, '')].filter(Boolean).join(', and '),
        },
      ],
    ]),
  );
}
export function caseView(state, side = state.side) {
  /* Two values wait for a choice, so nothing is shown that turns on it (choice.js). */
  const waiting = state.split && caseHeld(state, side);
  if (waiting) return waiting;
  const about = aboutOf(state, side),
    list = listOf(state, side),
    ids = idsOf(list),
    views = list.map((c, i) => charge(c, state.prs, ids[i], about));

  const items = views.map(v => ({
    id: v.id,
    row: { ...v.row, uid: v.uid, id: v.id },
    info: v.info,
    outcome: v.outcome,
    /* No sentence follows a charge that merged or ended without a conviction, or one that is no crime on the answers entered. */
    can: !v.row.none && !noSentence(v.charge),
    held: isHeld(v) && !noSentence(v.charge),
  }));
  /* Which counts carry a sentence is settled here, not by the calculator, which only guesses from the offense number (engine/events.mjs). */
  const plan = arrange(items, x => laterLine(getIndex().list, x.row.entry, 1));
  items.forEach(x => (x.choice = plan.base.has(x.id)));
  const totals = items.length ? Totals.total(items) : null;
  /* What is open about the other counts of an episode stands beside the 25-year term of each count that shares one. */
  shareTerm(items.filter(x => x.choice)).forEach(({ x, left }) => {
    if (!left) return;
    const v = views[items.indexOf(x)];
    v.info = x.info = { ...x.info, shares: left };
    Object.assign(v, closed(minView(v.info, v.row), v.consequences));
  });
  /* Contempt never merges into another charge, 23 Pa.C.S. § 6114(d), so no note on merging names it. */
  const notes = items.length
      ? reword(
          Totals.rules(
            items.filter(x => x.row.grade !== 'Contempt'),
            totals,
          ),
          items,
        )
      : [],
    conditions = items.length
      ? Totals.conditions(items).map(k =>
          warned(
            k,
            items.filter(x => k.ids.includes(x.id)).map(x => x.info),
          ),
        )
      : [];
  views.forEach((v, i) => {
    v.twin = plan.twins.get(v.id) || plan.held.get(v.id) || null;
    v.counted = totals ? totals.counted.includes(v.id) : true;
    v.can = items[i].can;
    /* A count that merged carries no sentence, and so no review of one. One that is only held back can still bring a sentence. */
    v.consequences = v.consequences.filter(m => items[i].held || ofSentence(m.rule, v));
    v.maybe = v.outcome === 'unknown';
    v.event = kindOf(v.row) ? eventWord(v.row) : (v.info.branches || []).some(b => b.once) ? 'incident' : '';
  });
  /* With all the others marked as merged, nothing is left that the last one could merge with. */
  const mergerDone =
    views.some(v => v.outcome === 'merged') && views.filter(v => !isOut(v.charge) && v.outcome !== 'merged').length < 2;
  if (mergerDone) views.forEach(v => (v.consequences = v.consequences.filter(notMerger)));
  /* A charge that ended without a conviction leaves the figures and every rule that needs one. A merged count, or a second DUI count from one drive, keeps its consequences. */
  const live = views.filter(v => !isOut(v.charge)),
    left = views.filter(v => isOut(v.charge)),
    bare = live.filter(v => !v.row.entry).map(v => v.id),
    /* A charge without figures says nothing about the others. */
    on = live.filter(v => !v.row.none),
    drives = eventsOf(items.filter((_, i) => !isOut(views[i].charge)));
  if (live.length > 1) live.forEach(v => (v.among = true));
  notes.push(...plan.notes.map(n => ({ ...n, lawyer: true })));
  notes.unshift(
    ...conflictNotes(views, live),
    ...disputeNotes(views, live),
    ...[
      misfitNote(live, chargesOf),
      ...closedNotes(live, chargesOf),
      oddDayNote(
        state,
        live.map(v => [v.id, v.charge]),
      ),
      crossedDayNote(
        state,
        live.some(v => isHeld(v) && v.row.none.history),
      ),
      untiedNote(untiedIn(live), chargesOf),
      lateResultNote(state),
      ...mergedNotes(live),
      acquittalNote(views, chargesOf),
      crashNote(on, chargesOf),
      childNote(on, chargesOf),
    ].filter(Boolean),
  );
  live.forEach(v => (v.alerts = [...v.alerts, ...badDays(notes, v)]));
  if (totals && totals.counted.length > 1) notes.unshift(MERGES);
  /* “Served in county” is true of a short count alone, so it does not speak for a case that also holds a longer one. */
  const long = on.some(v => {
      const l = v.info.limit;
      return l.life || l.unknown || (l.other ? l.other.most : l.months) >= 24;
    }),
    read = on.filter(v => v.row.entry),
    loss = lossForLife(read, live),
    /* A rule between counts that comes to one of them gets its area and its marks there. */
    withArea = (v, l) => {
      const fresh = l.filter(m => !v.consequences.includes(m)),
        marks = fresh.length
          ? marksOf(
              v.row,
              about,
              fresh.map(m => m.rule.id),
            )
          : [];
      return l.map(m => (fresh.includes(m) ? markRule(m, marks) : m)).map(m => (m.area ? m : placed(m)));
    },
    rulesOf = together(mergerDone ? rules.filter(r => notMerger({ rule: r })) : rules, read, on).map((own, i) =>
      withArea(read[i], [...own, ...(loss.get(read[i].id) || []).filter(m => !own.some(q => q.rule.id === m.rule.id))]),
    ),
    found = merge(
      [
        ...read.map((v, i) => ({
          id: v.id,
          maybe: v.maybe,
          drive: drives.get(v.id),
          consequences: rulesOf[i],
        })),
        /* No rule between counts can use one without figures, but for the one that does not turn on them (lossForLife). Its own rules stand. */
        ...live.filter(isHeld).map(v => ({
          id: v.id,
          maybe: v.maybe,
          drive: drives.get(v.id),
          consequences: withArea(v, [...v.consequences, ...(loss.get(v.id) || [])]),
        })),
        ...left.filter(v => v.row.entry).map(v => ({ id: v.id, out: v.outcome, consequences: ending(v) })),
      ].sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)),
    );
  /* A conviction that is not certain bars them for its own charge all the same, because the range of that charge is the one after a conviction. */
  views.forEach((v, i) => !isOut(v.charge) && v.noRc && (items[i].noRc = true));
  if (found.some(SHUT))
    views.forEach((v, i) => {
      if (isOut(v.charge)) return;
      items[i].noRc = true;
      Object.assign(
        v,
        closed(v.min, found),
        !v.noRc && { solo: solo(v.row, v.info, true), strip: stripView(v.charge, v.row, v.about, true) },
      );
    });
  if (totals) {
    /* The same charge with more earlier offenses, for DUIs sentenced on one day. */
    const later = (x, steps) => {
      const v = views.find(q => q.id === x.id),
        line = laterLine(getIndex().list, v.row.entry, steps);
      if (!line || line === v.row.entry) return line ? x : null;
      const { row, info } = rowAt({ ...v.charge, spec: { ...v.charge.spec, offense: line.id } }, v.prs, v.about);
      return { ...x, row: { ...row, uid: v.uid, id: v.id }, info };
    };
    besideRuled(beside(finish(totals, items), [...scenarios(items, plan.refused), ...plan.results(later)]));
    /* Without § 3804(c) another DUI count can be the one that is sentenced, so the counts are arranged again. */
    conditioned(totals, items, l => {
      const line = x => laterLine(getIndex().list, x.row.entry, 1),
        again = arrange(l, line);
      l.forEach(x => (x.choice = again.base.has(x.id)));
      const next = (x, steps) => {
        const y = later(x, steps);
        return y && lessRefusal(y);
      };
      const t = beside(finish(Totals.total(l), l), [...scenarios(l), ...again.results(next)]);
      return { ...t, byOrder: again.byOrder };
    });
    /* Whether a total without this charge stands beside the one with it (engine/events.mjs). */
    views.forEach(v => (v.both = totals.scenarios.some(s => s.family === 'outcome' && s.ids.includes(v.id))));
    notes.push(...dayNotes(totals.scenarios, views));
    /* A result that a dispute holds back has both of its outcomes in the notice above. */
    const each = Object.keys(EACH).filter(k =>
      totals.scenarios.some(x => x.family === k && x.ids.length > 1 && !x.dispute),
    );
    const kept = items.some(x => x.choice && x.info.minimum.fixed && x.info.branches.some(b => b.family === 'violent'));
    notes.push(
      ...each.map(k => {
        const { adds, ...note } = EACH[k];
        return adds && (kept || leftOn(items.map(x => x.info)) === 'adds') ? { ...note, text: adds } : note;
      }),
    );
    /* More than one count can carry the longer minimum. What that leaves to be looked at is said once, for the lawyer [B02]. */
    if (each.length) notes.push(WHICH);
    oneTerm(views);
  }
  notes.push(...ruledNotes(live));
  notes.push(
    ...[weaponNote(on, chargesOf), unansweredNote(on, chargesOf), ...limitNotes(on, chargesOf)].filter(Boolean),
  );
  return {
    views,
    live,
    left: left.map(v => v.id),
    out: left,
    ended: left.map(v => endedView(v, found, state.profile)),
    merged: live.filter(v => v.outcome === 'merged').map(v => v.id),
    maybe: live.filter(v => v.maybe).map(v => v.id),
    events: plan.asks,
    bare,
    items,
    totals,
    notes: totals ? after(notes, totals, items) : notes,
    conditions,
    side: side === 'offer' && state.offer ? 'offer' : 'charged',
    hearing: (state.dates || {}).hearing || '',
    plea: pleaOf(state, side === 'offer' && state.offer ? 'offer' : 'charged'),
    jury: overSix(
      side === 'offer' && state.offer
        ? [...views, ...listOf(state, 'charged').map((c, i) => charge(c, state.prs, i, aboutOf(state, 'charged')))]
        : views,
    ),
    consequences: long ? found.map(m => (m.rule.id === 'place-county' ? { ...m, general: true } : m)) : found,
    leftOut: leftOutOf(live),
    ...dutyView(state, hitsOf(state)),
    unasked: unasked(found, state.profile),
    toAsk: unasked(found, state.profile, true),
  };
}
/* Every charge as filed, whatever became of it later, and the offer's, each with the rules it matches. A notice that an arrest started does not end with the charge (duties.js).
   maybe: the rules that only a higher grade of the charge would bring, with the fact that decides the grade. A charge filed with the higher grade carries it until a court finds otherwise, so nothing is taken away for a lower one. */
export function hitsOf(state) {
  const about = aboutOf(state, 'charged'),
    filed = idsOf(state.charges),
    held = idsOf(state.offer);
  let undated = null;
  const one = (c, n, more) => {
    let v = charge(c, state.prs, n, about),
      free = null;
    /* The entry for its day cannot be right, so no notice goes by it. */
    const wrong = isOdd(v);
    /* A notice that an arrest starts now does not wait for the figures of the charge. */
    if (lacksLaw(v)) {
      undated = undated || aboutOf({ ...state, dates: { ...state.dates, offense: '' } }, 'charged');
      const bare = { ...c, facts: { ...c.facts, offenseDate: '' } };
      v = charge(bare, state.prs, n, undated);
      /* Nor for a plea or a sentence that comes before every day of its figures (currency.js, noDayFits). */
      if (lacksLaw(v)) {
        free = { ...undated.forOne(c), last: undefined };
        v = charge(bare, state.prs, n, free);
      }
    }
    const day = realDay((c.facts || {}).offenseDate || about.offense);
    /* What an arrest on the charge as filed started does not turn on the line that its figures were worked out for since. */
    const filed =
      c.filed && !more?.offer
        ? charge(
            {
              ...c,
              spec: { ...c.spec, ...c.filed },
              filed: undefined,
              ...(wrong && { facts: { ...c.facts, offenseDate: '' } }),
            },
            state.prs,
            n,
            { ...(free || (wrong ? undated : about)), reading: true },
          )
        : { consequences: [] };
    return {
      uid: c.uid,
      n,
      name: nameOf(v.row),
      rules: [...new Set([...v.consequences, ...filed.consequences].map(x => x.rule.id))],
      maybe: Object.fromEntries(v.consequences.filter(x => x.only && !x.fits).map(x => [x.rule.id, x.only])),
      dv: !!(v.row.adjustments?.dv || v.row.kin),
      contempt: isContempt(v),
      /* Whether it involved neglect or abuse of a patient, where somebody has answered. */
      care: (c.facts || {}).careLink || '',
      offenseDate: wrong ? '' : day,
      out: isOut(c) ? stateOf(outcomeOf(c)) : '',
      beside: !!state.offer,
      ...more,
    };
  };
  return [
    ...state.charges.map((c, i) => one(c, filed[i])),
    ...(state.was || []).map(c => one(c, 0, { gone: true })),
    ...(state.offer || []).map((c, i) => one(c, held[i], { offer: true })),
  ];
}
/* “charge 1 and charge 3 (withdrawn or dismissed)”. With an offer in the case “charge 1” alone would not say which list it is on. */
export function namesOf(l) {
  const uniq = f => [...new Set(l.filter(f).map(h => h.n))],
    on = uniq(h => !h.gone && !h.offer && !h.out),
    offered = uniq(h => h.offer && !h.out),
    ended = l.filter(h => h.out && !h.gone),
    off = [...new Set(l.filter(h => h.gone).map(h => h.name))],
    filed = l.some(h => h.beside) ? ' as filed' : '';
  return [
    on.length && chargesOf(on) + filed,
    ...ended.map(h => `${chargesOf([h.n])}${h.offer ? ' of the offer' : filed} (${h.out})`),
    offered.length && chargesOf(offered) + ' of the offer',
    off.length && `${off.join(' and ')}, no longer on the list`,
  ]
    .filter(Boolean)
    .join(' and ');
}
/* What is due in the case, for the pages that show nothing else of it. */
const dueNow = state => dutyView(state, hitsOf(state));
export const dueIn = state => (state.split && dutiesHeld(state, dueNow)) || dueNow(state);
/* The same for one charge, whether it is in the case or only looked up. An order and a contempt case do not turn on a charge, so they stand on Case and not here. */
export function urgentFor(state, c, list) {
  const mine = !!findCharge(state, c.uid),
    /* While a choice is open the charge can be another one, or none, in the other version. */
    due = s => {
      const x = mine ? findCharge(s, c.uid) : c,
        v = dutyView(s, hitsOf({ ...s, charges: x ? [x] : [], was: [], offer: null })),
        ask = unsure => unasked(list, s.profile, unsure).filter(f => f.soon && !f.apart);
      return {
        ...v,
        duties: v.duties.filter(d => d.area !== 'orders' || d.counts.length),
        dutiesOut: v.dutiesOut.filter(d => !d.apart),
        unasked: ask(false),
        toAsk: ask(true),
      };
    };
  return (state.split && dutiesHeld(state, due)) || due(state);
}
/* ---- a new prior record score, before anyone says yes ---- */
/* The two sides of a case with the charges each holds. */
export const sidesOf = s =>
  [
    ['charged', 'As charged', s.charges],
    ['offer', 'Offer', s.offer],
  ].filter(x => x[2] && x[2].length);
export const isDuiLine = c => c.spec.offense !== undefined && /^75 Pa\.C\.S\. § 3802/.test(entry(c.spec.offense).cite);
/* An answer about what a score leaves out, and the reason for a separate score, belong to the number they were given for. With another number both are asked again [A05]. */
const LEAVES = ['outDui', 'outRaiser', 'outBan'],
  /* The reason that answers two of them (questions.js). */
  answersOf = id => (id === 'outBoth' ? ['outRaiser', 'outBan'] : LEAVES.includes(id) ? [id] : []),
  toldOf = c => LEAVES.filter(k => (c.facts || {})[k]);
function unsaid(c) {
  const { ownWhy, ...rest } = c,
    said = toldOf(c);
  return said.length ? { ...rest, facts: { ...c.facts, ...Object.fromEntries(said.map(k => [k, ''])) } } : rest;
}
/* A charge that is only looked up, as the case would take it. at: the score that its answers about a score were given for. With another number they are asked again here too. */
export function lookedUp(s, look, at) {
  const c = bySheet(s, look);
  return (own(c) ?? s.prs) === at ? c : unsaid(c);
}
/* The answers of a charge about what its score leaves out, and its facts without them. */
export const toldIn = facts => Object.fromEntries(toldOf({ facts }).map(k => [k, facts[k]]));
export const untold = facts => unsaid({ facts }).facts;
const giveWhy = (c, id, q) => {
  const { ownWhy, ...rest } = c,
    f = c.facts || {},
    answers = answersOf(id),
    /* A question about this score is a reason too. Picking it answers the question, and another reason takes that answer back. */
    back = [].concat(q || []).filter(k => f[k] === 'yes' && !answers.includes(k)),
    set = (l, x) => Object.fromEntries(l.map(k => [k, x]));
  return {
    ...rest,
    ...((back.length || answers.length) && { facts: { ...f, ...set(back, ''), ...set(answers, 'yes') } }),
    ...(id && !answers.length && { ownWhy: id }),
  };
};
const onOne = (s, uid, fn) => {
  const l = x => x && x.map(c => (c.uid === uid ? fn(c) : c));
  return { ...s, charges: l(s.charges), offer: l(s.offer) };
};
/* The case with a score of its own for one charge, or, with p null, with the case score for it again, as the sheet gives it. why: the reason, where the app itself knows it. */
export const withOwn = (s, uid, p, why = '') =>
  onOne(s, uid, c => {
    const { ownBy, ...rest } = c,
      { ownWhy, ...bare } = rest,
      next = p === null ? bySheet(s, { ...bare, own: null }) : { ...rest, own: p },
      then = (own(c) ?? s.prs) === (own(next) ?? s.prs) ? next : unsaid(next);
    return why ? giveWhy(then, why) : then;
  });
/* The reason somebody picks for it. q: the questions about its score that belong to the charge (prior.mjs), if it has any. */
export const withWhy = (s, uid, id, q) => onOne(s, uid, c => giveWhy(c, id, q));
/* What one charge gets out of ask = { to, duiTo }: a DUI charge the score without the earlier DUI convictions, where the sheet worked one out. */
export const scoreFor = (ask, c) =>
  ask.duiTo !== undefined && ask.duiTo !== null && isDuiLine(c) ? ask.duiTo : ask.to;
/* The case as it would be with another score. ask = { to, basis, counts, seen, duiTo }. seen: the marks that were set on the sheet for these counts. A charge that someone scored by itself keeps its score. With the convictions entered, each DUI charge gets the score without the earlier DUI convictions, and says so. */
export function withScore(s, { to, basis = '', counts, seen }) {
  const marks = seen || (counts && !sameCounts(counts, s.counts) ? null : s.prsSeen),
    next = withSeen({ ...s, prs: to, prsBasis: basis, ...(counts && { counts }) }, marks),
    one = c => {
      const then = bySheet(next, c);
      return (own(c) ?? s.prs) === (own(then) ?? to) ? then : unsaid(then);
    };
  return { ...next, charges: s.charges.map(one), offer: s.offer ? s.offer.map(one) : s.offer };
}
/* “66–78” for “66 to 78 months (5 years 6 months to 6 years 6 months)”. The sheet says once that it counts in months. */
const brief = t =>
  eitherOf(t)
    ? eitherOf(t)
        .map(([words, ogs]) => `${brief(words)} with ${ogs}`)
        .join(', or ')
    : inShort(t).replace(/^(\d+) to (\d+) months$/, '$1–$2');
/* Every other figure of one side that a score can move: the total range and the total probation, concurrent and consecutive, then each result that a fact still open would bring, for the total and for a charge. The range of each charge stands in a list of its own. */
function scoredOf(v) {
  const out = new Map(),
    /* With another score the answer about it is taken back, and the same conviction is then only asked about. Both are one line here. */
    idIn = b => (b.id === EXCLUDED ? 'outRaiser' : b.id),
    several = v.totals && v.totals.counted.length > 1,
    With = t => 'with ' + t.charAt(0).toLowerCase() + t.slice(1);
  /* A total goes by what it counts beside an excluded conviction, and that conviction is a word of its own (out). So the total without it stands in the first place, as on every page and in the row of its charge, and the total at the score as entered gives way to it.
     The other score asks about that conviction again. What the total without it becomes then stands with the open results, so it is filed there too (again), unless the same is still open for another charge. */
  for (const r of several ? v.totals.rows.filter(r => ['range', 'probation'].includes(r.key)) : []) {
    const again = r.key + '|outRaiser';
    let lead = null;
    for (const l of linesOf(r)) {
      const parts = (l.alt && l.parts) || [],
        without = parts.find(p => p.id === EXCLUDED),
        rest = parts.filter(p => p !== without),
        id = !l.alt || (l.settled && !rest.length) ? '' : l.settled && without && rest.length < 2 ? rest[0].id : l.id,
        first = !id,
        line = {
          what: r.key === 'probation' ? 'Probation' : '',
          of: first ? '' : l.name.replace(/^With/, 'with'),
          from: first ? l.from : '',
          source: isSource(l),
          out: without && altName({ parts: [without] }),
          texts: [l.both || l.together, l.both || l.apart],
          caution: isSource(l) ? NEITHER : cautionOf(l),
        };
      if (!out.has(r.key + '|' + id)) out.set(r.key + '|' + id, line);
      if (first && without) lead = { ...line, of: l.name.replace(/^With/, 'with'), from: '', again: true };
    }
    if (lead && !out.has(again)) out.set(again, lead);
  }
  v.live.forEach(x =>
    [...(x.lead ? [x.lead] : []), ...factRanges(x)].forEach(b =>
      out.set(['charge', x.id, idIn(b)].join('|'), {
        what: v.live.length > 1 ? `Charge ${x.id}` : 'This charge',
        of: With(b.label),
        source: isSource(b),
        texts: [b.range.words],
        caution: isSource(b) ? NEITHER : cautionOf({ either: b.range.either, unsure: b.unsure }),
      }),
    ),
  );
  return out;
}
/* The figures of one side that differ: [{ name, from, to, say, alt, caution }], the totals first. alt: a result that turns on a fact still open. caution: what goes with two ranges for one result, before the change and after it, each sentence once. A total that moves alike whether the sentences run together or in sequence is one entry. */
function movesBetween(a, b) {
  const [was, then] = [scoredOf(a), scoredOf(b)],
    shown = t => (t === undefined ? 'not shown' : t === '—' ? 'no score' : t),
    name = (z, way) => {
      const t = [z.what, way].filter(Boolean).join(', ');
      return (
        cap(t.charAt(0) + t.slice(1).replace(/, C/, ', c')) +
        (z.from ? ', ' + z.from : '') +
        (z.of && (way ? ', ' : ' ') + z.of)
      );
    };
  return [...new Set([...was.keys(), ...then.keys()])]
    .filter(k => (was.has(k) && then.has(k)) || !(was.get(k) || then.get(k)).again)
    .flatMap(k => {
      const [x, y] = [was.get(k), then.get(k)],
        z = y || x,
        pair = z.texts.map((_, i) => [x, y].map(q => shown(q && q.texts[i]))),
        same = pair.length > 1 && pair[0].join() === pair[1].join(),
        /* Where one of the two figures counts a conviction that the other one leaves out, it is said which. */
        left = x && y && !/\|outRaiser$/.test(k) && (x.out || y.out),
        caution = eachOnce([
          left && `${x.out && y.out ? '' : x.out ? 'Now ' : 'Then '}${x.out && y.out ? left : lower(left)}.`,
          ...[x, y].map(q => q && q.caution),
        ]).join(' '),
        one = ([from, to], way) => ({
          name: name(z, way),
          /* The other printed score is no open fact, so its figures stand with the first ones. */
          alt: !!z.of && !z.source,
          from: brief(from),
          to: brief(to),
          say: [spoken(from), spoken(to)],
          ...(caution && { caution }),
          moves: from !== to,
        });
      return pair.length < 2
        ? [one(pair[0], '')]
        : same
        ? [one(pair[0], 'Concurrent or consecutive')]
        : [one(pair[0], 'Concurrent'), one(pair[1], 'Consecutive')];
    })
    .filter(x => x.moves)
    .sort((x, y) => x.alt - y.alt);
}
/* The charges of one side with a conviction that bars restrictive conditions for the whole sentence, and those with one that may. */
function barsRc(v) {
  const l = v.consequences.filter(m => /^rp-(?:listed|sex|listed-facts)$/.test(m.rule.id)),
    from = sure => new Set(l.flatMap(m => m.each.filter(x => (SHUT(m) && x.status === 'yes') === sure).map(x => x.id))),
    [by, may] = [from(true), from(false)],
    ids = v.live.map(x => x.id);
  return { by: ids.filter(id => by.has(id)), may: ids.filter(id => may.has(id) && !by.has(id)) };
}
/* The page of one charge reads it by itself. A conviction beside it can still bar restrictive conditions, and that holds for the whole sentence, so the page takes it from the side the charge stands on [D11]. */
export function onItsPage(v, state) {
  const side = v.noRc && !v.min.ruled && !v.info.branches.some(b => b.once && !b.life) ? null : caseView(state),
    x = side && side.views.find(y => y.uid === v.uid);
  /* A term that only one of several counts can carry (shareTerm, oneTerm). */
  if (x && (x.min.shared || x.info.shares)) v = { ...v, info: x.info, min: x.min };
  /* A day that has to be corrected stands with the notice in place of the figures (badDays). One that does not fit another day stands beside them. */
  if (x && v.row.none) v = { ...v, alerts: x.alerts };
  else if (datesFor(state).last)
    v = { ...v, alerts: [...v.alerts, ...caseView(state).notes.filter(n => n.on && n.on.includes(v.uid))] };
  if (x && !x.consequences.some(m => !notMerger(m))) v = { ...v, consequences: v.consequences.filter(notMerger) };
  return x && x.noRc && !v.noRc
    ? { ...v, noRc: true, rcBy: chargesOf(barsRc(side).by), min: x.min, solo: x.solo, strip: x.strip }
    : x && x.among
    ? { ...v, among: true }
    : v;
}
/* Everything about one charge for its own page, in the case or only looked up. pick(state): the charge as that case has it. */
export function chargePage(state, n, pick) {
  const read = (s, c) => {
    const v = charge(c, s.prs, n, aboutOf(s));
    return listOf(s).includes(c) ? onItsPage(v, s) : v;
  };
  return (state.split && chargeHeld(state, pick, read)) || read(state, pick(state));
}
/* Whether restrictive conditions can be offered on one side: the conviction that bars them for the whole sentence, one that may, or what they depend on. Nothing is said where the matrix prints them for no range of the side, before the change or after it. */
function restrictiveOn(v, then) {
  const printed = ({ info: { range: r } }) => r && (/ \(RC\)/.test(r.big) || r.rcWords);
  if (![v, then].some(x => x.live.some(printed))) return null;
  const { by, may } = barsRc(v),
    WAIVED =
      'unless the prosecutor waives the bar, after the victim has notice and can be heard, and the court accepts the waiver';
  return by.length
    ? {
        barred: true,
        text: `Probation with restrictive conditions (RC) is barred on this side by a conviction on ${chargesOf(
          by,
        )}, ${WAIVED}.`,
        cite: '42 Pa.C.S. §§ 9802, 9804(b)(1)',
      }
    : {
        barred: false,
        text: `Probation with restrictive conditions (RC) is open only to an eligible person.${
          may.length ? ` A conviction on ${chargesOf(may)} may bar them on this side, ${WAIVED}.` : ''
        }${v.live.some(x => isDuiLine(x.charge)) ? ' A DUI has conditions of its own.' : ''}`,
        cite: '42 Pa.C.S. §§ 9763(c), 9802, 9804(b)(1)',
      };
}
/* What that would change on both sides: the range of each charge, and then every other figure that moves with it. ask.uid: the charge whose score was being changed, if it was one. Each side is read with all its charges, so a conviction on one bars what it bars on the others [D11]. */
export function scoreChange(s, ask) {
  const next = withScore(s, ask),
    at = (v, as = 'text') =>
      v.strip
        ? v.prs === null
          ? 'no score'
          : v.lead
          ? /* The range that leads its page, not the one at the score as entered. */
            (as === 'text' ? brief : spoken)(v.range.words)
          : v.strip[+v.prs][as]
        : outside(v)
        ? NO_RANGE.toLowerCase()
        : 'no range yet',
    /* The charge with a score of its own, and nothing else changed. */
    aloneTo = c => scoreFor(ask, c),
    alone = (side, c) => caseView(withOwn(s, ask.uid, aloneTo(c)), side),
    sides = sidesOf(s).map(([side, label, list]) => {
      const was = caseView(s, side),
        then = caseView(next, side),
        now = listOf(next, side);
      return {
        side,
        label,
        follows: movesBetween(was, then),
        /* What the ranges of the charges and the totals take for granted without a day of the offense. A new score changes no day. */
        rests: { rows: assumes(was.views), totals: assumes(countedIn(was)) },
        rc: restrictiveOn(was, then),
        rows: list.map((c, i) => {
          const a = was.views[i],
            b = then.views[i],
            asked = c.uid === ask.uid && alone(side, c),
            one = asked && asked.views[i];
          return {
            uid: c.uid,
            id: a.id,
            title: a.title[0],
            name: nameOf(a.row) + sourceOf(b),
            filed: countName(c),
            prs: [a.prs, b.prs],
            from: at(a),
            to: at(b),
            ...(one && {
              alone: {
                prs: one.prs,
                /* The sheet worked this number out without the earlier DUI convictions, and that is its reason. */
                why: aloneTo(c) !== ask.to ? 'outDui' : '',
                to: at(one),
                say: at(one, 'say'),
                follows: movesBetween(was, asked),
                rests: { rows: assumes(a), totals: assumes(countedIn(was)) },
              },
            }),
            say: [at(a, 'say'), at(b, 'say')],
            kept: own(c) !== null && own(now[i]) === own(c),
            outside: outside(b),
            leaves: now[i].ownBy === 'worked',
            /* What was said about the old number is asked again. */
            again: toldOf(c).some(k => !(now[i].facts || {})[k]),
          };
        }),
      };
    }),
    rows = sides.flatMap(x => x.rows.map(r => ({ ...r, side: x.side, sideLabel: x.label })));
  return {
    sides,
    rows,
    hit: rows.filter(r => !r.kept && !r.outside),
    kept: rows.filter(r => r.kept),
    one: rows.find(r => r.uid === ask.uid) || null,
  };
}
/* An offense chosen by grade or score has no statute, so nothing can be said about its consequences. */
export const bareNote = v =>
  !v.bare.length
    ? ''
    : v.views.length === 1
    ? 'Consequences depend on the statute, so none are listed for an offense chosen by grade or score.'
    : `${cap(chargesOf(v.bare))} ${v.bare.length === 1 ? 'was' : 'were'} chosen by grade or score. ${
        v.bare.length === 1 ? 'Its' : 'Their'
      } consequences depend on the statute and are not listed.`;

/* ---- the charges beside an offer ---- */
/* What a plea to a different charge does not end by itself, one entry for each kind. The marks on a rule (turnsOn, outlasts, partly) say which kind it belongs to. */
export const STAYS_HEAD = 'A plea to a different charge does not by itself end these';
export const APART_HEAD = 'Separate cases that the offer does not end';
export const STAYS = {
  harm: {
    title: 'Restitution',
    text: 'Owed when the crime of conviction directly caused the injury or loss.',
    cite: '18 Pa.C.S. § 1106(a); 42 Pa.C.S. § 9721(c)',
  },
  refusal: {
    title: 'Refusing a chemical test',
    text: 'The suspension or commercial disqualification follows the officer’s report, and so does any ignition interlock that comes with the suspension. A pilot must report the suspension to the FAA within 60 days.',
    cite: '75 Pa.C.S. §§ 1547(b), (b.1), 1613(d.1), 3805(a); 14 C.F.R. § 61.15(c)(2), (e)',
  },
  'refusal-boat': {
    title: 'Refusing a chemical test on a boat',
    text: 'The boating suspension follows the officer’s report.',
    cite: '30 Pa.C.S. § 5125(b)',
  },
  order: {
    title: 'Protection order and its firearm ban',
    text: 'A ban under a protection from abuse order, or under an order that triggers 18 U.S.C. § 922(g)(8), lasts until the order, or its part on giving up firearms, ends. The order is a case of its own, and so is contempt of it.',
    cite: '18 Pa.C.S. § 6105(c)(6); 23 Pa.C.S. §§ 6108, 6114(d)',
  },
  use: {
    title: 'Federal firearm ban on drug users',
    text: 'It reaches an unlawful user of a controlled substance, or a person addicted to one, and turns on use, not on a conviction.',
    cite: '18 U.S.C. § 922(g)(3)',
  },
  sheriff: {
    title: 'License to carry',
    text: 'The sheriff can still refuse or revoke it on character and reputation.',
    cite: '18 Pa.C.S. § 6109(e)(1)(i), (i)',
  },
  petition: {
    title: 'Protection orders',
    text: 'The victim may still ask for one: under 23 Pa.C.S. ch. 61 when the victim is a family or household member, which includes a current or former sexual or intimate partner, and otherwise under 42 Pa.C.S. ch. 62A, which covers sexual offenses, endangering children if it involved sexual contact, and stalking or some harassment of a minor by an adult.',
    cite: '23 Pa.C.S. § 6102; 42 Pa.C.S. §§ 62A03, 62A06(a)',
  },
  family: {
    title: 'Family court',
    text: 'Findings can rest on the conduct, such as abuse in a custody or dependency case. A child abuse report can become founded on a guilty or no contest plea to another charge, if it rests on a finding that the child was abused and involves the same facts.',
    cite: '23 Pa.C.S. §§ 2511(a)(7), (10), 5328(a)(2), (2.2), 6303(a); 42 Pa.C.S. § 6302',
  },
  housing: {
    title: 'Federally assisted housing',
    text: 'Denial or loss can rest on the conduct, without an arrest or a conviction.',
    cite: '42 U.S.C. § 13661(c); 24 C.F.R. §§ 5.861, 966.4(l)(5)(iii)(A), 982.553(a)(2)(ii), (c)',
  },
  educator: {
    title: 'Educator discipline',
    text: 'Discipline can rest on the conduct itself, even after an acquittal, a diversion program, or a withdrawn or dismissed charge. A suspension ordered while a listed charge was pending ends when certified court papers show that the charge was dismissed or removed. Notice of an arrest for a listed offense is due within 72 hours of the arrest, whatever the plea.',
    cite: '24 P.S. §§ 1-111(j)(4), 2070.9b(a)(1)(iii), (b), 2070.9c(a)',
  },
  property: {
    title: 'Property forfeiture',
    text: 'Some forfeitures need no conviction. They turn on what was done or how the property was used. Where 42 Pa.C.S. ch. 58 governs, a plea agreement is not an acquittal.',
    cite: '42 Pa.C.S. § 5805(m)(4)',
  },
  conduct: {
    title: 'Civil suits',
    text: 'A suit over the original charge turns on what was done, not on the conviction.',
    cite: '',
  },
  killing: {
    title: 'Inheritance',
    text: 'If the victim died, the bar on inheriting turns on a willful and unlawful killing, whatever the title of the conviction.',
    cite: '20 Pa.C.S. §§ 8801, 8802',
  },
  admission: {
    title: 'Immigration',
    text: 'Some grounds turn on what the person did or admitted, or on an arrest, and not on a conviction.',
    cite: '8 U.S.C. §§ 1182(a)(2), 1226(c)(1)(E)',
  },
  health: {
    title: 'Medicare and Medicaid',
    text: 'Exclusion follows when the offense of conviction relates to a Medicare or Medicaid item or service, or to neglect or abuse of a patient in connection with delivery of a health care item or service. A plea to a lesser charge counts if the facts fit, and so can a program that withholds judgment.',
    cite: '42 U.S.C. § 1320a-7(a)(1), (2), (i)',
  },
};
/* A firearm ban that rests on an order or on drug use outlasts any firearm rule that a plea takes away. */
const OWN_BAN = new Set(['order', 'use']);
const APART = new Set(['refusal', 'refusal-boat', 'petition', 'property', 'conduct', 'killing']); // a ban under an order, or on a drug user, stays in the firearms list, where gunView already sets it aside
/* Rules that the client is never told an offer takes away. */
export const LASTING = new Set(rules.filter(r => r.outlasts || r.partly || r.explains).map(r => r.id)),
  INTERLOCK = new Set([
    ...rules.filter(r => r.subject === 'interlock').map(r => r.id),
    'pilot-dui',
    'pilot-alcohol-driving',
  ]); // both can follow a refused test without a conviction
export const FORFEITURE = new Set(rules.filter(r => r.subject === 'forfeiture').map(r => r.id));
/* Rules that answer the same question share a topic, so what the offer still brings in other words is never shown as ended. The topics are the client summary's, with a few for the lawyer alone.
   Sealing is compared title by title, because a bar on this record and a bar that another conviction brings are different answers. A petition after seven years is one answer however its title reads, and it is open too where the record can seal by itself.
   So is a one-year suspension, because each conviction carries its own. A bar on RRRI that comes from this charge outweighs one that turns on the person’s history. */
const BARS = [
  [/^rrri-(?!available$)/, 'rrri'],
  [/^tp-(?!available$)/, 'program'],
  [/^rp-(?!(?:available|dui)$)/, 'restrictive'],
  [/^short-parole-/, 'short-parole'],
  [/^pr-(?:excluded|assault|facts)/, 'review'],
  [/^rc-(?:felony|misd)-never/, 'sealed'],
  [/^rc-(?:automatic|misd-petition|petition-only)$/, 'petition'],
  [/^ard-(?:dui|dui-open|dui-crash|boat|general)$/, 'ard'],
  [/^place-state(?:-sure)?$/, 'place'],
  [/^rp-(?:dui|available)$/, 'restrictive-possible'],
  [/^sexprob-/, 'sexprob'],
  [/^cost-dna/, 'cost-dna'],
  [/^cost-high-bac/, 'cost-bac'],
  [/^eldercare-(?:list|two-thefts)-unconstitutional$/, 'eldercare-list'],
  [/^imm-cimt-(?:long|short)$/, 'cimt'],
  [/^imm-(?:child-abuse|child-abuse-review|ewoc)$/, 'child-ground'],
  [/^imm-(?:drug-ground|mj-small|mj-small-dist|paraphernalia|dui-drug)$/, 'drug-ground'],
  [/^imm-(?:firearm-ground|6108)$/, 'gun-ground'],
  [/^imm-(?:drug|mj)-traffic$/, 'drug-felony'],
  [/^imm-dv$/, 'partner-ground'],
  [/^imm-cov-general$/, 'violence'],
  [/^imm-agg-cimt$/, 'assault-cimt'],
  [/^imm-sex-cimt$/, 'sex-cimt'],
  [/^imm-sex-minor-af$/, 'minor-felony'],
  [/^imm-(?:theft|retail)-cimt$/, 'theft-cimt'],
  [/^imm-(?:fraud|mark)-cimt$/, 'fraud-cimt'],
  [/^imm-theft-(?:af|land)$/, 'theft-felony'],
  [/^imm-(?:fraud-af|forgery-fraud|mark-fraud)$/, 'fraud-felony'],
  [/^imm-forgery-af$/, 'forgery-felony'],
  [/^lic-dui-first-(?:general|bac)$/, 'first-dui-license'],
  [/^interlock-first-(?:general|bac)$/, 'first-dui-interlock'],
  [/^reg-older-/, 'older-register'],
  [/^cost-enhancement/, 'cost-enhancement'],
  [/^ard-(?:child-)?sex$/, 'ard-minor'],
  [/^pwv-/, 'without-verdict'],
  [/^pension-/, 'pension'],
];
/* A rule about one offense can raise, in its own text, a ground that another rule names in its heading. The ground has not ended while such a rule stands in the offer, and it is not new when the charges as filed already held one.
   Left out where the rule reports a ruling that favors the person on that ground, as simple assault under (a)(1) and reckless endangerment do on the crime of violence question. */
const RAISES = {
  'imm-simple-a3': ['partner-ground', 'violence', 'assault-cimt'],
  'imm-simple-a4': ['violence', 'assault-cimt'],
  'imm-simple-a1': ['partner-ground', 'child-ground'],
  'imm-harassment': ['partner-ground', 'child-ground'],
  'imm-stalking': ['partner-ground', 'child-ground', 'violence'],
  'imm-agg-force': ['violence'],
  'imm-agg-reckless': ['violence'],
  'imm-robbery-af': ['violence', 'theft-felony'],
  'imm-unauth-use': ['theft-felony'],
  'imm-access-device': ['theft-felony', 'fraud-felony', 'forgery-felony'],
  'imm-access-card': ['theft-felony', 'fraud-felony'],
  'imm-device-making': ['fraud-felony', 'forgery-felony'],
  'imm-threats-a1': ['violence'],
  'imm-threats-other': ['violence'],
  'imm-3126-other': ['violence', 'sex-cimt'],
  'imm-3126-a7': ['minor-felony', 'sex-cimt'],
  'imm-3126-a8': ['minor-felony', 'sex-cimt'],
  'imm-unlawful-contact': ['sex-cimt'],
  'imm-child-porn-af': ['sex-cimt'],
  'imm-reap': ['child-ground'],
  'imm-corruption': ['child-ground'],
  'imm-pic': ['gun-ground'],
};
const BY_TITLE = /^(?:rc-|lic-(?:aa-dui-leaving-scene|aggravated-assault-vehicle|felony-vehicle|felony-drug)$)/,
  HEAVIER = new Set([
    'rrri-violent',
    'rrri-ch61',
    'rrri-sex',
    'rrri-trafficking',
    'rrri-trafficking-amount',
    'rrri-fentanyl-over',
    'rrri-dui',
    'rrri-weapon',
    'rrri-listed-facts',
    'rc-automatic',
    'ard-dui',
    'ard-dui-crash',
    'ard-boat',
    'place-state-sure',
    'rp-dui',
    'eldercare-list-unconstitutional',
    'imm-cimt-long',
    'imm-drug-ground',
    'imm-drug-traffic',
    'reg-older-life',
    'reg-older-incest',
    'pension-forfeiture',
  ]);
/* These say in their own words that a question stays open: a petition to seal, or whether a first DUI itself brings a suspension or an interlock. A rule that asks the same question has not ended while one of them stands in the offer. */
const LEFT_OPEN = {
    'rc-other-petition': 'petition',
    'rc-other-beside-drug': 'petition',
    'rc-other-drug-automatic': 'petition',
    'rc-other-drug-sentence': 'petition',
    'rc-other-drug-same-case': 'petition',
    'rc-drug-ungraded-petition': 'petition',
    'lic-dui-first-general': 'dui-suspension',
    'lic-dui-first-bac': 'dui-suspension',
    'interlock-first-general': 'dui-interlock',
    'interlock-first-bac': 'dui-interlock',
  },
  ASKS = {
    'lic-dui-companion': 'dui-suspension',
    'lic-dui-companion-homicide': 'dui-suspension',
    'lic-dui-beside-homicide': 'dui-suspension',
    'interlock-companion': 'dui-interlock',
  };
/* The client's sentence for a rule. While a conflict or a dispute holds its figure back, or once the sentence on a Drug Act count is entered, the rule has another one (engine/answers.mjs, engine/qualifying.mjs). So has one whose exception is open after a refused test (engine/refusal.mjs). */
export const sentenceOf = r =>
  (r.held && (r.dispute ? plain.disputed : plain.held)[r.id]) ||
  (r.refused && plain.refused[r.id]) ||
  (r.terms && plain.terms[r.id]) ||
  plain.rules[r.id];
export function topicOf(r) {
  const raises = RAISES[r.id] || [],
    bar = BARS.find(([re]) => re.test(r.id));
  if (bar) return { topic: bar[1], weight: HEAVIER.has(r.id) ? 1 : 0, raises };
  const board = isBoard(r.subject),
    e = board || r.subject === 'licensing' || r.subject === 'health-license' ? plain.boards[r.title] : sentenceOf(r);
  if (!e || !e.topic || BY_TITLE.test(r.id)) return { topic: '', weight: 0, raises };
  return {
    topic: (board ? r.subject + ' ' : '') + e.topic,
    weight: HEAVIER.has(r.id) ? 1 : e.topic === 'carry' ? Math.min(e.weight || 0, 2) : e.weight || 0,
    raises,
  };
}
/* A side whose every charge was chosen by grade or score was not checked for consequences. */
export const unread = v => v.live.length > 0 && v.live.every(x => !x.row.entry);
const FIGURES = [
    ['maximum', 'Maximum'],
    ['range', 'Guideline range for the minimum'],
    ['probation', 'Probation in the guideline ranges'],
    ['minimum', 'Mandatory minimum'],
    ['fine', 'Fines'],
  ],
  ORDINARY_RANGE = 'Ordinary guideline range for the minimum',
  ordinaryOf = row => linesOf(row).find(a => !a.alt).name,
  CAUTION = 'A rule that is not listed is not a promise that nothing follows.';
/* The notices on merged counts for a page that shows both sides. The same notice on both stands once. → [{ side, text, cite, url, client }] */
function mergedSides(a, b) {
  const at = v => v.notes.filter(n => n.merged),
    [x, y] = [at(a), at(b)],
    has = (l, n) => l.some(m => m.text === n.text),
    words = (n, k) => ({
      text: n.text,
      cite: n.cite,
      url: n.url,
      side: { filed: 'As charged.', offer: 'Offer.' }[k] || '',
      client: n.either
        ? n.client
        : n.client && `${plain.figures.merged[k][n.merged]} ${plain.figures.merged[n.merged]}`,
    });
  return [
    ...x.map(n => words(n, has(y, n) ? 'here' : 'filed')),
    ...y.filter(n => !has(x, n)).map(n => words(n, 'offer')),
  ];
}
/* What the page would say about the merger of one count, if it were marked as merged now. The form that asks how a charge ended says it before Save (screens/Outcome.jsx). */
export function ifMerged(c, uid) {
  const side = c.side === 'offer' && c.offer ? 'offer' : 'charges',
    then = { ...c, [side]: c[side].map(q => (q.uid === uid ? { ...q, outcome: 'merged' } : q)) },
    v = caseView(then),
    at = v.views.find(x => x.uid === uid);
  return at ? v.notes.filter(n => n.merged && n.of === at.id) : [];
}
/* Of the lines of one total (linesOf), the first one that counts what a court has ruled on. It is no open fact, so it leads wherever a page has room for one figure, and the ordinary one is then called that. */
export const ruledIn = lines => lines.find(a => a.alt && a.settled && a.parts.some(p => p.status === 'found'));
const LED = new Set(['maximum', 'minimum']);
/* The line of a total that leaves out a conviction which the score as entered still counts (rangesInView). It leads wherever a page has room for one range. */
export const recounted = lines => lines.find(a => a.alt && a.settled && a.parts.some(p => p.id === EXCLUDED));
/* The one that counts nothing else besides, where there is one. In the comparison it stands with a maximum and a minimum that do not count the rest either. */
const onlyRecounted = lines =>
  lines.find(a => a.alt && a.settled && a.parts.every(p => p.id === EXCLUDED)) || recounted(lines);
/* read: how the client's sheet reads a side (asClient, plain.js). One reading of the two sides for the screen and the three reports. Where a side holds a charge that was not checked, nothing is said to end because of the offer, or to be new with it. */
export function compareView(c, read = v => v) {
  const waiting = c.split && comparisonHeld(c, x => compareView(x, read));
  if (waiting) return waiting;
  const a = read(caseView(c, 'charged')),
    b = read(caseView(c, 'offer')),
    out = {
      a,
      b,
      figures: [],
      moved: [],
      held: [],
      same: [],
      kinds: [],
      stays: [],
      lasting: [],
      limits: [],
      heads: ['As charged', 'Offer'],
      gaps: [false, false],
      /* A count marked as merged whose grade or score is higher than what is left in the totals of its side (mergedNotes). */
      merged: mergedSides(a, b),
      empty: '',
      blind: '',
      close: '',
      /* The protection orders and contempt cases that no offer changes. They stand there whatever else can be compared. */
      apart: apartOf(c, hitsOf(c), c.now || nowHere()),
    };
  out.empty = [
    !a.live.length && 'Every charge as filed ended without a conviction.',
    !b.live.length &&
      ((c.offer || []).length ? 'No charge in the offer would bring a conviction.' : 'The offer has no charge yet.'),
  ]
    .filter(Boolean)
    .join(' ');
  if (!out.empty && (out.empty = uncompared(a, b, chargesOf))) out.closed = uncomparedBy(a, b);
  if (out.empty) return out;
  const get = (v, k) => v.totals && v.totals.rows.find(r => r.key === k),
    say = (v, k) => {
      const sidesOf = r =>
          r.both || v.totals.counted.length === 1 || r.together === r.apart
            ? { one: r.both || r.together }
            : { concurrent: r.together, consecutive: r.apart },
        row = get(v, k),
        lead = row && LED.has(k) ? ruledIn(linesOf(row)) : null,
        /* The range that leaves out an excluded conviction stands in front too, but no court ruled on it. */
        front = lead || (row && k === 'range' ? onlyRecounted(linesOf(row)) : null),
        r = front || (row && row.none ? null : row),
        alts = (row && row.alts) || [],
        /* Two ranges for one result never stand without the words that belong to them [A04, A05]. */
        others = row
          ? [
              ...(front
                ? [
                    [`${front.name}: ${altText(front)}.`, cautionOf(front)].filter(Boolean).join(' '),
                    `${ordinaryOf(row)}: ${altText(row)}.`,
                  ]
                : []),
              ...row.gaps,
              ...alts
                .filter(a => !isSource(a) && (!front || altName(a) !== front.name))
                .map(a => [`${altName(a)}: ${altText(a)}.`, cautionOf(a)].filter(Boolean).join(' ')),
            ]
          : [],
        /* The same figure with the other printed score of a line (engine/sources.mjs). It has a row of its own. */
        code = alts.find(isSource),
        /* gaps: what stands under a figure for the lawyer. notes, alts: the same for the client, who reads it in other words (report.js). lead: the result in front, which is the ruled one that the figure counts or the range without an excluded conviction, and plain the ordinary figure beside it. two: the side counts a line with two printed scores. second: its figure with the other one, where that differs. */
        under = {
          two: !!(row && row.from),
          second: code ? { ...sidesOf(code), gaps: [...code.gaps, code.unsure].filter(Boolean) } : null,
          gaps: others,
          notes: row ? row.gaps : [],
          alts: front ? alts.filter(a => altName(a) !== front.name) : alts,
          /* Whether the figure is no limit, so that the client’s table does not call it one. Nor is it one where a result that fits what was entered allows more, as under the totals of the same sheet (clientTotals). */
          ...(k === 'maximum' && {
            longer:
              stillLonger(
                v.totals,
                v.views.filter(x => v.totals.counted.includes(x.id)),
                lead,
              ).any ||
              (!lead && alts.some(a => a.settled)),
          }),
          ...(front && { lead: front, plain: sidesOf(row) }),
        };
      if (!v.totals || !v.totals.counted.length) return { one: 'No charge counted' };
      if (!r && k === 'probation') {
        /* “None” can rest on § 3804(c) too, and then the row says so (engine/refusal.mjs). */
        const none = (row && row.both) || 'None',
          on = v.views.filter(x => v.totals.counted.includes(x.id)),
          known = on.filter(x => x.info.range);
        if (known.length < on.length)
          return {
            one: known.length ? onFigure(none, () => 'None for ' + chargesOf(known.map(x => x.id))) : '—',
            ...under,
          };
        return { one: none, ...under };
      }
      if (!r) {
        const p = k === 'range' && get(v, 'probation');
        return {
          one: !p ? 'None' : /^0 /.test(p.both || p.together) ? 'Probation or less' : 'Probation',
          ...under,
        };
      }
      return { ...sidesOf(r), ...under };
    };
  /* The maximum and the minimum stand here without a result that waits for its proof or that a dispute holds back. On the pages of one side such a result comes first and the figure is called ordinary, so it has the same name here. Not where a side counts a ruling: that figure is no ordinary one, and the sentence under the figures says what it counts. */
  const nameOf = (k, label) => {
      const rows = LED.has(k) ? [a, b].map(v => get(v, k)).filter(Boolean) : [];
      return rows.some(r => ruledIn(linesOf(r))) ? label : rows.map(ordinaryOf).find(n => n !== label) || label;
    },
    /* Those results of one side, each with the figures it moves, so that nobody reads the figures above without them. */
    ahead = v => {
      const by = new Map();
      for (const [k, label] of FIGURES.filter(([k]) => LED.has(k))) {
        const first = get(v, k) ? linesOf(get(v, k)).filter(l => l.alt && l.fits) : [],
          open = first.filter(l => !l.held);
        if (ruledIn(first)) continue;
        for (const l of [...first.filter(l => l.held), ...open.slice(0, 1)])
          by.set(l.name, [...(by.get(l.name) || []), l.held ? lower(altText(l)) : `${lower(label)} ${altText(l)}`]);
      }
      return [...by].map(([name, l]) => `${name}: ${[...new Set(l)].join('; ')}.`);
    };
  out.figures = FIGURES.filter(([k]) => get(a, k) || get(b, k)).flatMap(([k, label]) => {
    const f = { key: k, label: nameOf(k, label), a: say(a, k), b: say(b, k) };
    if (!f.a.two && !f.b.two) return [f];
    /* Two rows, each under the name of its source. A side that has one figure for both, or no such line, has it in both rows. */
    const same = ({ one, concurrent, consecutive, notes }) => ({
      ...(one !== undefined ? { one } : { concurrent, consecutive }),
      gaps: notes || [],
    });
    return [
      { ...f, label: sourced(label, CORRECTION) },
      { key: k, label: sourced(label, CODE), source: true, a: f.a.second || same(f.a), b: f.b.second || same(f.b) },
    ];
  });
  /* What the ruled figures count, told once for both sides where it is the same. The range beside such figures is the ordinary one, and is called that. */
  const led = ['a', 'b'].map(k => {
    /* The range that leaves out an excluded conviction counts nothing more, and it names itself. */
    const l = out.figures.filter(f => f[k].lead && f.key !== 'range'),
      /* The figure that counts the most gives the order of the names. */
      long = [...l].sort((p, q) => q[k].lead.parts.length - p[k].lead.parts.length),
      parts = [...new Map(long.flatMap(f => f[k].lead.parts.map(p => [p.id, p]))).values()],
      /* Two answers about one kind of earlier crime hold for different charges, so those are named. */
      apart = new Set(parts.map(p => p.family)).size < parts.length;
    return l.length
      ? `${cap(l.map(f => 'the ' + lower(f.label)).join(' and '))}{0} count${l.length > 1 ? '' : 's'} ${altName({
          alone: parts.length < 2 && l.every(f => f[k].lead.alone),
          parts: apart ? parts : parts.map(p => ({ ...p, charges: '' })),
        }).replace(/^With |, together$/g, '')}.`
      : '';
  });
  out.counts =
    led[0] === led[1]
      ? led.slice(0, 1).map(t => t.replace('{0}', ''))
      : led.map((t, i) => t.replace('{0}', i ? ' with the offer' : ' as charged'));
  /* What such a minimum still needs, and what is not settled about the maximum beside it, each once with the charges and the side it is true of. */
  const beside = new Map();
  [a, b].forEach((v, i) =>
    v.views
      .filter(x => led[i] && x.counted && x.min.ruled)
      .forEach(({ id, min: { ruled } }) => {
        if (ruled.open) beside.set(ruled.open, [...(beside.get(ruled.open) || []), [id, i]]);
        if (ruled.late) beside.set(ruled.late.trim(), []);
      }),
  );
  out.counts.push(
    ...[...beside].map(([t, on]) => {
      const ids = [...new Set(on.map(([id]) => id))].sort((p, q) => p - q),
        sides = new Set(on.map(([, i]) => i));
      return ids.length && (sides.size < 2 || a.views.length + b.views.length > 2)
        ? `${cap(chargesOf(ids))}${sides.size > 1 ? '' : sides.has(1) ? ' with the offer' : ' as charged'}: ${t}`
        : t;
    }),
  );
  const [filed, offered] = [ahead(a), ahead(b)];
  out.counts.push(
    ...filed.map(t => (offered.includes(t) ? t : `As charged, ${lower(t)}`)),
    ...offered.filter(t => !filed.includes(t)).map(t => `With the offer, ${lower(t)}`),
  );
  /* Said once for all the ranges of both sides. */
  if (out.figures.some(f => f.source)) out.counts.push(NEITHER);
  out.counts = out.counts.filter(Boolean);
  out.figures
    .filter(f => f.key === 'range' && led.some(Boolean))
    .forEach(f => {
      f.label = f.label.replace(/^Guideline range for the minimum/, ORDINARY_RANGE);
      f.a.ordinary = !!led[0];
      f.b.ordinary = !!led[1];
    });
  if (unread(a) || unread(b))
    return {
      ...out,
      blind:
        unread(a) && unread(b)
          ? 'Both sides were chosen by grade or score, so consequences were not checked and are not compared here.'
          : unread(b)
          ? 'The offer was chosen by grade or score, so its consequences were not checked and the two are not compared here.'
          : `The ${a.live.length > 1 ? 'charges as filed were' : 'charge as filed was'} chosen by grade or score, so ${
              a.live.length > 1 ? 'their' : 'its'
            } consequences were not checked and the two are not compared here.`,
    };
  /* A side with some charges from the listing and some by grade or score. */
  const [gapA, gapB] = (out.gaps = [a.bare.length > 0, b.bare.length > 0]),
    by = v => `${chargesOf(v.bare)} ${v.bare.length > 1 ? 'were' : 'was'} chosen by grade or score and not checked`,
    only = v => {
      const l = v.live.filter(x => x.row.entry).map(x => x.id);
      return l.length > 3 ? ', listed offenses only' : `, ${chargesOf(l)} only`;
    };
  if (gapB) out.limits.push(`In the offer, ${by(b)}, so nothing can be shown as ended.`);
  if (gapA) out.limits.push(`As charged, ${by(a)}, so a rule or label listed only for the offer may not be new.`);
  out.heads = [a, b].map((v, i) => out.heads[i] + (out.gaps[i] ? only(v) : ''));
  /* What the lawyer said about the client comes first. */
  const p = c.profile || {},
    chosen = p.licensed ? p.boards || [] : [],
    mine = subjectsFor(p),
    first = l => [...l].sort((x, y) => mine.has(y.rule.subject) - mine.has(x.rule.subject));
  const turns = l => l.filter(m => !NOT_BY_CONVICTION.has(m.rule.id)),
    kept = new Set(b.consequences.map(m => m.rule.id)),
    lost = a.consequences.filter(m => !kept.has(m.rule.id)),
    health = mine.has('health-exclusion');
  /* A line prints when the charge as filed brings a rule of its kind that the offer does not list. The ones on a protection order and on drug use print when the charge as filed brings one and any firearm rule drops away, because they outlast it, and the one on drug use also when only the offer raises it. The one on the sheriff's judgment is left out where the offer itself bars the license. */
  const brings = (v, k) => v.consequences.some(m => m.rule.turnsOn === k);
  /* Conduct review of an educator reaches every charge, so its rule is on both lists. It still speaks for the conduct behind a charge that the offer drops. */
  const dropped = a.live.some(x => !b.live.some(z => z.row.entry === x.row.entry)) ? ['educator'] : [];
  const entered = out.apart.some(x => x.order);
  const kinds = Object.keys(STAYS).filter(k =>
    OWN_BAN.has(k)
      ? !(k === 'order' && entered) &&
        ((k === 'use' && brings(b, k) && !brings(a, k)) || (brings(a, k) && lost.some(m => m.rule.area === 'firearms')))
      : (dropped.includes(k) || lost.some(({ rule: r }) => [r.turnsOn, r.outlasts, r.partly].includes(k))) &&
        (k !== 'health' || health) &&
        (k !== 'educator' || mine.has('educator')) &&
        (k !== 'sheriff' || !b.consequences.some(m => m.status === 'yes' && topicOf(m.rule).topic === 'carry')),
  );
  /* What a plea to another offense on the same facts can bring too, and a rule that only states a limit, are never listed as ended. A rule that rests on a tie to health care is held back only for a client who has one. */
  const held = r => !!r.explains || (!!r.outlasts && (r.outlasts !== 'health' || health));
  const sign = l =>
    [
      ...new Set(
        turns(l).map(m => (isBoard(m.rule.subject) ? m.rule.subject : '') + m.rule.title + m.status + times(l, m.rule)),
      ),
    ]
      .sort()
      .join();
  /* Each side's rules by title. Every board is its own question, so it keeps its own entry here, and the boards are gathered again when a list is printed. */
  const rowsOf = l => {
    const g = new Map();
    turns(first(l)).forEach(m => {
      const board = isBoard(m.rule.subject),
        slug = board ? m.rule.subject.slice(4) : '',
        key = slug + '|' + m.rule.title,
        t = topicOf(m.rule),
        power = RANK[m.status] * 10 + t.weight,
        old = g.get(key);
      if (!old)
        return g.set(key, {
          key,
          title: m.rule.title,
          board,
          slug,
          own: board && chosen.includes(slug),
          status: m.status,
          general: m.general,
          topic: t.topic,
          raises: t.raises,
          weight: t.weight,
          open: LEFT_OPEN[m.rule.id],
          asks: ASKS[m.rule.id] || (t.topic === 'petition' && !t.weight ? 'petition' : ''),
          power,
          times: times(l, m.rule),
          ids: [...(m.ids || [])],
          cites: [m.rule.authority[0].cite],
        });
      old.ids = [...new Set([...old.ids, ...(m.ids || [])])].sort((x, y) => x - y);
      if (!old.cites.includes(m.rule.authority[0].cite)) old.cites.push(m.rule.authority[0].cite);
      if (RANK[m.status] > RANK[old.status]) old.status = m.status;
      if (power > old.power) {
        old.power = power;
        old.weight = t.weight;
      }
      old.general = old.general && m.general;
      if (old.topic !== t.topic) old.topic = '';
      old.raises = [...new Set([...old.raises, ...t.raises])];
    });
    return g;
  };
  /* The rules that speak to one subject, strongest first. One answers for another when it is at least as sure and weighs at least as much. One adds nothing beside a sure rule that weighs as much, and of two such rules the one already charged is kept, or else the first. */
  const on = (g, topic) =>
      topic
        ? [...g.values()].filter(e => e.topic === topic || e.raises.includes(topic)).sort((x, y) => y.power - x.power)
        : [],
    leader = (g, topic) => on(g, topic)[0];
  const several = a.live.length > 1 || b.live.length > 1,
    sections = e => e.cites.map(t => t.split('(')[0].trim()),
    about = (q, e) =>
      !!e.topic &&
      (q.topic === e.topic || q.raises.includes(e.topic) || e.raises.includes(q.topic)) &&
      sections(e).some(t => sections(q).includes(t));
  const answers = (q, e) => q.key !== e.key && RANK[q.status] >= RANK[e.status] && q.weight >= e.weight,
    moot = (e, l, old) =>
      l.some(
        (q, i) =>
          q.key !== e.key &&
          q.topic === e.topic &&
          q.status === 'yes' &&
          q.weight >= e.weight &&
          (q.weight > e.weight ||
            e.status !== 'yes' ||
            (old.has(q.key) !== old.has(e.key) ? old.has(q.key) : i < l.indexOf(e))),
      );
  /* A board the client is licensed by is named, and the others add nothing beside it. Without one, the title speaks for the boards when it is true of all of them, and the boards are named when it is not. */
  const few = names => {
    const l = [...names].sort((x, y) => x.includes(',') - y.includes(','));
    return l.length > 3
      ? `${l.slice(0, 2).join(', ')} and ${l.length - 2} more`
      : l.length > 1
      ? `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`
      : l[0];
  };
  const speak = (l, every) => [
    ...new Set(
      l.flatMap(e => {
        const tail = e.tail || '',
          twins = l.filter(q => q.board && q.title === e.title && (q.tail || '') === tail);
        return e.own
          ? `${boardName(e.slug)}: ${lower(e.title)}${tail}`
          : !e.board
          ? e.title + tail
          : twins.some(q => q.own)
          ? []
          : every(e)
          ? e.title + tail
          : `${few(twins.map(q => boardName(q.slug)))}: ${lower(e.title)}${tail}`;
      }),
    ),
  ];
  const areasOf = (v, keep = () => false) =>
      byArea(
        v.consequences.filter(
          m => !APART.has(m.rule.turnsOn) && (v === b || kept.has(m.rule.id) || !held(m.rule) || keep(m.rule)),
        ),
        p,
      ),
    right = areasOf(b);
  /* The line for the charges as filed reads as it does on the Case page, unless it would name a rule that has its own entry among those a plea does not end. */
  const whole = areasOf(a, () => true),
    told = areasOf(a, r => !!r.explains),
    stem = h => h.replace(/(?:, plus| and) \d+ more$/, ''),
    lineOf = (x, i) =>
      !turns(x.list).length || stem(whole[i].headline) === stem(told[i].headline) ? whole[i] : told[i];
  /* What ends, what is new, what changes its label or its number of convictions, and what the offer still brings on a subject where the rule as charged is gone. A rule as charged has not ended when another rule of the offer answers for it. A rule in the offer is not new when one as charged answered for it and is gone: it is what the offer still brings, and when it is lighter the area is shown as changed. Beside one that stays, or a charge that was not checked, it is listed only for the offer.
     full is everything the charges as filed bring, and x leaves out what is never said to end. Where the offer holds a charge that was not checked, nothing is said to end or to grow weaker; less only notes that something would have been. */
  function diff(full, x, z, all, deep) {
    const L = rowsOf(full.list),
      S = rowsOf(x.list),
      R = rowsOf(z.list),
      shown = e => all || !e.general,
      step = (e, to) => ({ ...e, tail: ` (${STATUS[e.status]} to ${STATUS[to.status]})` }),
      gone = [],
      added = [],
      turned = [],
      counted = [],
      rest = new Map(),
      openIn = (g, k) => !!k && [...g.values()].some(q => q.open === k);
    let less = false,
      lighter = false;
    L.forEach((had, k) => {
      const to = R.get(k),
        e = S.get(k),
        now = on(R, had.topic).filter(q => q !== to);
      if (!(shown(had) || (to && shown(to)))) return;
      if (to && to.times !== had.times && !(to.times < had.times ? gapB : gapA))
        counted.push(`${had.title} (${had.times} as charged, ${to.times} with the offer)`);
      if (to && to.times < had.times && gapB) less = true;
      if (to && RANK[to.status] > RANK[had.status])
        return !on(L, had.topic).some(q => answers(q, to)) && turned.push(step(had, to));
      if (!e || (to && RANK[to.status] >= RANK[e.status])) return;
      less = true;
      if (gapB) return;
      const ended = !now.some(q => answers(q, e)) && !openIn(R, had.asks);
      if (ended) (to ? turned : gone).push(to ? step(e, to) : e);
      now
        .filter((q, i) => !i || (shown(q) && !moot(q, now, L)))
        .filter((q, i) => ended || !L.has(q.key) || (deep && !i))
        .forEach(q => rest.set(q.key, q));
      if (ended)
        had.raises.forEach(t => {
          const q = leader(R, t);
          if (q && q !== to && !L.has(q.key)) rest.set(q.key, q);
        });
    });
    R.forEach((e, k) => {
      const by = on(L, e.topic).filter(q => answers(q, e));
      if (L.has(k) || !shown(e) || (by.length && moot(e, on(R, e.topic), L))) return;
      if (gapB || (by.length && RANK[R.get(by[0].key)?.status] >= RANK[by[0].status])) return added.push(e);
      if (by.length) {
        lighter = lighter || by[0].power > e.power;
        return rest.set(k, e);
      }
      if (
        (e.asks === 'petition' && openIn(L, e.asks)) ||
        e.raises.some(t => (leader(L, t) || { power: 0 }).power >= e.power)
      )
        rest.set(k, e);
      else added.push(e);
    });
    [...added, ...turned].forEach(e => rest.delete(e.key));
    /* With several charges, a rule that ends beside one that stays under the same section can read as a contradiction. So both say which charge and which rule brings them. */
    const brings = (l, others) =>
      l.map(e =>
        !several || e.board || e.tail || !e.ids.length || !others.some(q => !q.board && about(q, e))
          ? e
          : { ...e, tail: ` (${chargesOf(e.ids)}, ${e.cites.join('; ')})` },
      );
    const same = (e, q) => q.board && q.title === e.title,
      only = g => e => ![...g.values()].some(q => same(e, q)),
      still = brings([...rest.values()], gone),
      ends = brings(gone, [...rest.values()]),
      sayRest = l => speak(l, e => [...R.values()].every(q => !same(e, q) || rest.has(q.key)));
    return {
      gone: speak(ends, only(R)),
      added: speak(added, only(L)),
      turned: speak(turned, e =>
        [...L.values(), ...R.values()].every(
          q => !same(e, q) || turned.some(t => t.key === q.key && t.tail === e.tail),
        ),
      ),
      still: sayRest(still.filter(e => e.status === 'yes')),
      may: sayRest(still.filter(e => e.status !== 'yes')),
      counted,
      less,
      lighter,
    };
  }
  /* Rules that reach nearly every charge are named only when nothing about these charges explains the change. An area where only the count in its line differs is not shown as changed. */
  const near = (p, q) => p.status === q.status && stem(p.headline) === stem(q.headline),
    named = d => d.lighter || d.gone.length + d.added.length + d.turned.length + d.counted.length > 0,
    anything = d => named(d) || d.still.length + d.may.length > 0;
  const areas = areasOf(a).map((x, i) => {
    const z = right[i],
      t = lineOf(x, i),
      differs = sign(x.list) !== sign(z.list),
      alike = near(t, z);
    let d = diff(whole[i], x, z);
    if (differs && !anything(d)) d = diff(whole[i], x, z, true);
    if (differs && !anything(d) && !alike && !gapB) d = diff(whole[i], x, z, true, true);
    const moved = differs && (named(d) || (!alike && !gapB));
    return {
      id: x.id,
      label: x.label,
      icon: x.icon,
      a: { ...x, status: t.status, headline: t.headline },
      b: z,
      moved,
      held: !moved && gapB && d.less,
      swap: differs && !moved,
      ...d,
    };
  });
  /* The areas that touch what the lawyer said about the client come first. */
  const theirs = x => [...x.a.list, ...x.b.list].some(m => mine.has(m.rule.subject));
  const moved = areas.filter(x => x.moved).sort((x, z) => theirs(z) - theirs(x)),
    back = areas.filter(x => x.held).map(x => x.label),
    same = areas.filter(x => !x.moved && !x.held).map(x => x.label),
    even = areas.filter(x => x.swap && !x.held).map(x => x.label),
    flat = same.filter(l => !even.includes(l)),
    part = gapA || gapB,
    areaNames = l => l.join('; ').toLowerCase();
  const close = [
    back.length &&
      `Fewer or weaker rules are listed for the checked part of the offer in ${areaNames(back)}. But ${chargesOf(
        b.bare,
      )} ${b.bare.length > 1 ? 'were' : 'was'} not checked, so nothing there is shown as ended.`,
    !moved.length && !back.length && !even.length
      ? part
        ? 'Each area shows the same result in what was checked.'
        : kinds.length
        ? 'No other listed consequence changes.'
        : 'No listed consequence changes.'
      : flat.length &&
        (part ? `Same result in what was checked: ${areaNames(flat)}.` : `No change: ${areaNames(flat)}.`),
    even.length && `Same subjects, but not all the same rules: ${areaNames(even)}.`,
    CAUTION,
  ]
    .filter(Boolean)
    .join(' ');
  return {
    ...out,
    moved,
    held: back,
    same,
    kinds,
    stays: kinds.map(k => ({ id: k, ...STAYS[k] })),
    lasting: [
      ...LASTING,
      ...(kinds.includes('refusal') ? INTERLOCK : []),
      ...(kinds.includes('property') ? FORFEITURE : []),
    ],
    close,
  };
}

/* ---- facts that can move the score ---- */
export function factsFor(row) {
  if (!row.entry) return [];
  const e = entry(row.entry.id),
    p = Logic.parseOgs(e.ogs),
    a = Logic.adjustability(e),
    out = [],
    started = !!row.adjustments.inchoate,
    strangle = /^18 Pa\.C\.S\. § 2718/.test(e.cite) ? e.cls : '',
    /* What was taken decides whether a weapon can add points to a theft. */
    item = weaponOn(e, row.facts),
    warn = item.known ? '' : (a.dw && a.dw.caveat) || item.warn || '',
    answers = (id, sets) => generalAnswers(id, row.said || {}, sets);
  if (p.kind === 'murder' || p.kind === 'unknown') return out;
  if (['plus', 'maxOf', 'same'].includes(p.kind))
    out.push({
      id: 'underlying',
      kind: 'number',
      label: 'Score of the underlying offense',
      why:
        p.kind === 'plus'
          ? 'This line scores two points above the underlying offense, up to 30.'
          : p.kind === 'maxOf'
          ? `This line takes the underlying offense’s score, or ${p.n}, whichever is greater.`
          : 'This line takes the underlying offense’s score.',
      cite: '204 Pa. Code § 303a.3(a)(3)(ii)',
    });
  if (a.inchoate)
    out.push({
      id: 'inchoate',
      kind: 'switch',
      label: 'Attempt, solicitation or conspiracy',
      why:
        a.inchoate.rule === 'A'
          ? 'F-1 offense: one point less.'
          : a.inchoate.rule === 'C'
          ? 'Drug Act offense: same score.'
          : 'Not an F-1 offense: same score.',
      cite: `204 Pa. Code § 303a.3(a)(3)(i)(${a.inchoate.rule})`,
    });
  if (a.dw && (a.dw.excluded || item.out))
    out.push({
      id: 'dw',
      kind: 'none',
      label: 'Deadly weapon',
      why: `Not added for this offense: ${a.dw.excluded || item.out}.`,
      kept: weaponSaid(row.said),
      /* An answer that would have raised the score, and a rule that leaves it out [B07]. */
      check: weaponSaid(row.said) && SAYS.B07,
      cite: item.cite || '204 Pa. Code § 303a.3(b)(5)(i)',
    });
  else if (a.dw)
    out.push({
      id: 'dw',
      kind: 'choice',
      label: 'Deadly weapon',
      ...answers('dw', strangle === 'F-1' || (!!a.dw.caveat && !item.known)),
      disabled: a.dw.disabled,
      why:
        'Possessed adds 2 points. Used adds 3. ' +
        (item.waits
          ? 'Never for the theft of a firearm, so nothing is added before “What was taken?” is answered.'
          : 'Not when a weapon is an element of the offense.') +
        (warn && !item.waits ? ' ' + warn : '') +
        (strangle === 'F-1'
          ? ' One ground for this first-degree felony is the use of an instrument of crime. If that is the ground here, the points are not added again.'
          : ''),
      cite:
        strangle === 'F-1'
          ? '204 Pa. Code § 303a.3(b)(3), (b)(5)(i); 18 Pa.C.S. § 2718(d)(3)(ii)'
          : '204 Pa. Code § 303a.3(b)(5)(i)',
    });
  /* Where the relationship makes the grade of § 3027, the answer still speaks for the result with compulsion (grading.mjs). */
  const promoting = /^own:promoting-/.test(e.id),
    beside = promoting && familyIsElement(e) && row.facts.compelled !== 'no';
  if (a.dv && (beside || !familyIsElement(e)))
    out.push({
      id: 'dv',
      kind: 'answer',
      ...answers('dv', strangle === 'F-2'),
      label: 'Family or household member',
      why:
        'Adds 2 points for offenses in 18 Pa.C.S. Chapters 25, 27, 29, 30, 31 and 49.' +
        (strangle === 'F-2'
          ? ' One ground for this second-degree felony is that the victim is a family or household member. If that is the ground here, the points are not added again.'
          : beside
          ? ' Nothing is added to the relationship that makes this grade. The points count only if compulsion is proved too and the court makes a separate finding.'
          : promoting
          ? ' On this felony they are added only on a separate court finding that did not already set the grade. An admission or an agreement alone does not add them.'
          : ''),
      cite:
        strangle === 'F-2'
          ? '204 Pa. Code § 303a.3(b)(3), (b)(5)(iv); 18 Pa.C.S. § 2718(d)(2)(i)'
          : '204 Pa. Code § 303a.3(b)(5)(iv)',
    });
  if (a.school)
    out.push({
      id: 'school',
      kind: 'answer',
      ...answers('school'),
      label: 'School zone',
      disabled: started,
      why: started
        ? 'Not added for an attempt, solicitation or conspiracy. The rule covers only the crimes it names.'
        : 'Adds 1 point for drug manufacture, delivery or possession with intent to deliver within 250 feet of the property of an elementary or secondary school.',
      cite: started
        ? '204 Pa. Code § 303a.3(b)(5)(ii)(B); Commonwealth v. Adams, 760 A.2d 33, 39–40 (Pa. Super. 2000)'
        : '204 Pa. Code § 303a.3(b)(5)(ii)',
    });
  if (a.gang && !a.gang.disabled) {
    if (a.gang.confirmation)
      out.push({ id: 'gangConfirmed', kind: 'switch', label: a.gang.confirmation, why: '', cite: '' });
    out.push({
      id: 'gang',
      kind: 'answer',
      ...answers('gang'),
      label: 'Criminal gang',
      why:
        'Adds 2 points when the offense was knowingly committed for a criminal gang.' +
        (started && /^35 P\.S\. § 780-113/.test(e.cite)
          ? ' The rule names § 780-113(a)(30) itself. No decision was found on an attempt, solicitation or conspiracy.'
          : ''),
      cite: '204 Pa. Code § 303a.3(b)(5)(iii)',
    });
  }
  return out;
}
/* ---- facts that decide which rule reaches a charge (questions.js) ---- */
/* The DUI counts of one side that the entered history contradicts, by the reason: what the form says before the entries are saved. */
export function misfitsOf(state, side = state.side) {
  const l = listOf(state, side),
    ids = idsOf(l),
    about = aboutOf(state, side),
    by = new Map();
  l.forEach((c, i) => {
    if (isOut(c)) return;
    const v = charge(c, state.prs, ids[i], about);
    if (isHeld(v) && v.row.none.history) by.set(v.row.none.why, [...(by.get(v.row.none.why) || []), ids[i]]);
  });
  return [...by].map(([why, ids]) => ({ why, ids }));
}
const LAW = Object.keys(blankLaw()),
  TIER_ASK = { custodian: 'custodian', servitude: 'servitude', date: 'offenseDate' };
/* The answer that the record supports a line speaks of one alcohol level. With another level it is asked again. */
export const withAnswers = (was, f) => ({
  ...was,
  ...f,
  ...('bac' in f && was && was.bacLine && f.bac !== was.bac && { bacLine: '' }),
  /* An admission or a finding is about one test, so it goes with the test it was given for (refusal.mjs). */
  ...('refusedTest' in f &&
    !('refusedProof' in f) &&
    was &&
    was.refusedProof &&
    f.refusedTest !== was.refusedTest && { refusedProof: '' }),
});
/* The questions this charge raises, whatever has been answered: an answered question stays on the page, so it can be corrected. Earlier convictions and DUI matters are asked once for the case, so those come back as 'violent', 'sexual' or 'dui'. */
export function asksOf(v) {
  if (!v.row.entry) return [];
  if (lacksLaw(v)) return ['offenseDate'];
  const facts = Object.fromEntries(Object.entries(v.charge.facts || {}).filter(([k]) => !LAW.includes(k))),
    { behind, history } = v.about || {},
    { row, info } = rowAt({ ...v.charge, facts }, v.prs, behind ? { ...ALONE, behind } : ALONE),
    t = info.raw.tier,
    dui = new Set(matchRules(rules, row, info).flatMap(m => DUI_ASKS[m.rule.metBy] || []));
  return [
    ...new Set([
      ...info.asks,
      ...(t && t.answer === 'need' && TIER_ASK[t.ask] ? [TIER_ASK[t.ask]] : []),
      ...info.branches.flatMap(b => b.asks.map(a => (a === 'history' ? b.family : a))),
      ...asksEarlier(v.row.entry),
      ...DUI_ORDER.filter(a => (a === 'bacLine' ? offLevel(v.row) : dui.has(a))),
      ...asksFor(v),
      ...((v.charge.facts || {}).offenseDate ? ['offenseDate'] : []),
    ]),
  ].filter(
    a =>
      (!COUNT[a] || !COUNT[a].after || COUNT[a].after(v.charge.facts || {})) &&
      /* Without an earlier DUI matter there is no DUI conviction to leave out, unless the score sheet counts one. */
      !(a === 'outDui' && history && history.dui === 'none' && !(behind && prsWithout(behind) !== prsOf(behind))),
  );
}
/* Which kinds of earlier conviction matter to any charge of the case, on either side. */
export const earlierKinds = state => {
  const about = aboutOf(state),
    l = [...state.charges, ...(state.offer || [])].flatMap(c => asksOf(charge(c, state.prs, 1, about))),
    h = state.history || {};
  return ['violent', 'sexual', 'dui'].filter(k => l.includes(k) || h[k]);
};
/* The days of the present offense that earlier convictions of one kind are read against, one for each charge of this side that they can change: its own day, or the one for the whole case. '' for a charge without a day, or with one that cannot be right. Where they can change none of them, every charge counts, and without a charge the day of the case. → [{ id, day }] */
function presentDays(state, kind, about) {
  const l = listOf(state),
    ids = idsOf(l),
    live = l.flatMap((c, i) => (isOut(c) ? [] : [{ c, id: ids[i] }])),
    on = live.filter(x => asksOf(charge(x.c, state.prs, x.id, about)).includes(kind)),
    days = (on.length ? on : live).map(({ c, id }) => ({
      id,
      day: wrongDay(state, c) ? '' : (c.facts || {}).offenseDate || about.offense,
    }));
  return days.length ? days : [{ id: 0, day: about.offense }];
}
/* What an entry comes to on each of these days: once where it is the same for all of these charges, and otherwise by charge. say: the words for one day. */
function byDay(days, say) {
  const by = new Map();
  days.forEach(x => by.set(say(x.day), [...(by.get(say(x.day)) || []), x.id]));
  return by.size < 2
    ? [...by.keys()][0]
    : [...by]
        .filter(([t]) => t)
        .map(([t, ids]) => `For ${chargesOf(ids)}, ${t.charAt(0).toLowerCase() + t.slice(1)}`)
        .join('. ');
}
const stillOpen = l => (l.length ? 'Still open: ' + l.join('; ') : '');
function duiText(state, about) {
  const h = state.history || {},
    n = mattersOf(h).length;
  if (h.dui === 'none') return 'None';
  if (h.dui !== 'some') return 'Not known';
  if (!n) return 'Yes, none entered yet';
  return `${n} entered. ${byDay(presentDays(state, 'dui', about), day => {
    const c = priorCount(h, day, about.sentencing);
    return (
      stillOpen(c.missing) ||
      (c.most
        ? c.most + (c.most > 1 ? ' count as prior offenses' : ' counts as a prior offense')
        : 'None counts as a prior offense')
    );
  })}`;
}
/* Whether the earlier DUI matters of the case are still open: nobody has answered, or an entry lacks something that decides if it counts for a charge. */
export function duiOpen(state) {
  const h = state.history || {},
    about = aboutOf(state);
  return h.dui === 'some'
    ? !mattersOf(h).length ||
        presentDays(state, 'dui', about).some(x => priorCount(h, x.day, about.sentencing).missing.length > 0)
    : h.dui !== 'none';
}
/* “None”, “2 entered, 1 date missing”: what the case says about one kind, in a few words. */
export function earlierText(state, kind) {
  const h = state.history || {},
    about = aboutOf(state);
  if (kind === 'dui') return duiText(state, about);
  const n = (h.list || []).filter(x => x.kind === kind).length,
    no = (h.list || []).filter(x => x.kind === kind && x.admitted === 'no').length,
    ruling = rulingsOf(state)[kind],
    open = () => byDay(presentDays(state, kind, about), day => stillOpen(entered(h, kind, day).missing)),
    said =
      h[kind] === 'none'
        ? 'None'
        : h[kind] !== 'some'
        ? 'Not known'
        : !n
        ? 'Yes, none entered yet'
        : [`${n} entered${no ? `, ${no} denied` : ''}`, open()].filter(Boolean).join('. ');
  if (!ruling) return said;
  /* The ruling without its sentence, because a sentence is only right for the count it was made on and only while nothing contradicts it. */
  const words = EARLIER[kind].ruling.find(o => o[0] === h.ruling[kind])[1],
    against = conflictedCounts(state, kind);
  if (against.length)
    return `A conflict. The saved ruling, “${words.replace(/:.*$/, '')},” does not fit the ${
      h[kind] === 'none' ? 'answer “No”' : n > 1 ? 'convictions entered' : 'conviction entered'
    }`;
  if (ruling.open)
    return `${words.replace(/:.*$/, '')}, as ruled. Still open: which charge the court’s ruling covers. ${said}`;
  return words + ', as ruled' + (ruling.counts.length > 1 ? ' for ' + chargesOf(ruling.tied) : '');
}
/* The counts on which a saved ruling and the answers contradict each other, by their numbers. */
export const conflictedCounts = (state, kind) => {
  const about = aboutOf(state),
    at = l =>
      idsOf(l).filter((_, i) => {
        const c = l[i];
        return (
          !isOut(c) &&
          c.spec.offense !== undefined &&
          rowAt(c, own(c) ?? state.prs, about).info.held.some(x => x.family === kind && !x.dispute)
        );
      });
  return [...new Set([...at(state.charges || []), ...at(state.offer || [])])];
};
/* A charge that is only looked up, and a cell of the matrix, stand in no case that could have a day. */
const IN_NO_CASE = new Set(['look', 'cell']);
export const noOffenseDay = v => !IN_NO_CASE.has(v.uid) && !(v.row.facts || {}).offenseDate;
/* What the figures of one row (makeRow) take for granted while the day of the offense is missing: “assumes an offense on or after January 1, 2024,” or the days on which they are right, where they are not right on all of these (engine/assumed.mjs): “assumes an offense from January 1, 2024 through June 1, 2025”. */
export const assumedWords = row =>
  `assumes an offense ${(row.days || assumedDays(row).spans)
    .map(({ from, to }) =>
      !to
        ? `on or after ${dayWords(from)}`
        : from === to
        ? `on ${dayWords(from)}`
        : `from ${dayWords(from)} through ${dayWords(to)}`,
    )
    .join(', or ')}`;
/* The same beside the figures in every block, on the screen, read aloud and on paper. With a day, and where a charge has no figures, there is nothing to say: ''.
   x: one charge → those words
   x: the charges that one block of figures adds up or lists → whole sentences, which name the charges where the same is not true of all of them: “Charge 2: assumes an offense on or after January 1, 2024.” */
export function assumes(x) {
  if (!Array.isArray(x)) return x.row.none || !noOffenseDay(x) ? '' : assumedWords(x.row);
  /* Of a charge that waits for a choice some figures can stand, and they take the same for granted in every version (choice.js). */
  const l = x
      .map(v => (v.stands ? v.stands.of : v))
      .filter(v => !v.row.none)
      .map(v => ({ id: v.id, words: assumes(v) })),
    each = [...new Set(l.map(v => v.words))];
  if (each.length < 2) return each[0] ? cap(each[0]) + '.' : '';
  return each
    .filter(Boolean)
    .map(words => {
      const ids = l.filter(v => v.words === words).map(v => v.id);
      return `${cap(chargesOf(ids))}: ${ids.length > 1 ? 'each ' : ''}${words}.`;
    })
    .join(' ');
}
/* The charges that the totals of one side add up, which are the ones that their figures rest on. */
export const countedIn = v => v.views.filter(x => x.counted);
/* The same for the two sides of a comparison, which stand beside each other: once where it is true of both, and otherwise for each side by its name. → [[side, words]] */
export function assumedBeside(a, b) {
  const [x, y] = [a, b].map(v => assumes(countedIn(v)));
  return (
    x === y
      ? [['', x]]
      : [
          ['As charged', x],
          ['Offer', y],
        ]
  ).filter(l => l[1]);
}
/* That the statute, or this subsection, has other lines whose facts may fit better. Nothing in a case asks which one is right, so it stands wherever the figures of the charge are read. page: the page of the charge itself, which lists the lines of the subsection. said: the notes that are there already. */
export function lineChoice(v, page, said = []) {
  const e = v.row.entry;
  if (!e || v.row.none) return [];
  if (e.star)
    return [
      {
        text: 'This statute has more than one line. The score depends on facts the court finds at sentencing, or on a mandatory-minimum provision. Use the line whose facts match.',
        cite: '204 Pa. Code § 303a.3(a)(2)',
      },
    ];
  const grades = page
    ? []
    : [
        ...new Set(
          siblings(v.row)
            .filter(x => x.cite === e.cite)
            .map(x => gradeText(x.cls)),
        ),
      ].filter(g => g !== gradeText(e.cls));
  /* Where a question decides the grade (grading.mjs), the other grade stands beside this one until it is answered. */
  return grades.length && !(v.row.asks || []).length && !said.some(n => /The same subsection is/.test(n.text))
    ? [
        {
          text: `This subsection also has ${
            grades.length > 1 ? 'lines of other grades' : 'a line of another grade'
          } (${grades.join(', ')}). Use the line whose facts match.`,
        },
      ]
    : [];
}
/* The notes of one charge as its page places them: first what stops a figure or changes one, each at the top, then the cautions beside the figures, then the rest further down. Nothing is said in two places. → { top, marks, keys, rest } */
export function notesOnPage(v) {
  const all = notesFor(v, true),
    top = v.alerts,
    marks = all.filter(n => (n.change && n.stop) || n.clash),
    keys = all.filter(n => n.key && !n.stop);
  return {
    top,
    marks,
    keys,
    rest: all.filter(n => !keys.includes(n) && !marks.includes(n) && !top.some(t => t.text === n.text)),
  };
}
/* What has to be true for there to be a crime at all, where the answers leave it open. */
export const onlyIf = v =>
  v.info.only ? `These figures apply only if ${v.info.only}. Otherwise there is no crime here.` : '';
/* Notes the Commission's listing attaches to a line, and the ones this app adds. */
export function notesFor(v, forScreen) {
  /* unsure: the notes that only one version of an open choice brings (choice.js). They wait for the choice. */
  if (v.unsure) return notesFor({ ...v, unsure: null }, forScreen).filter(n => !v.unsure.includes(n.text));
  const e = v.row.entry,
    out = [],
    i = v.info;
  v.alerts.forEach(x => out.push({ stop: true, key: true, ...x }));
  if (v.passed) out.push({ stop: true, key: true, change: true, text: v.passed.text });
  if (v.row.none) {
    /* The loss of the commercial license stays listed on a held charge too, so the answer that speaks against it is named there as well. */
    if (e && isHeld(v)) out.push(...drivenNotes(v.row).filter(n => n.clash));
    return out.map(n => ({ ...n, text: plainText(n.text) }));
  }
  /* A change in the law that reaches the figures on the day of the offense (currency.js). */
  v.changes.forEach(n =>
    out.push({
      key: true,
      change: true,
      stop: n.state !== 'soon' && n.state !== 'date',
      text: n.text,
      cite: n.cite,
      url: n.url,
    }),
  );
  if (v.row.sourceKind === 'omni') out.push(...unlistedNotes());
  if (i.only) out.push({ key: true, text: onlyIf(v) });
  lineNotesOf(v.row).forEach(n => out.push(n));
  const offenseDay = v.row.facts.offenseDate || (v.about && v.about.offense) || '',
    own = lineNotes(v.row);
  own.filter(n => !n.last).forEach(n => out.push(n));
  if (measureNote(i.short.fine)) out.push(measureNote(i.short.fine));
  if (!forScreen && v.gap) out.push({ key: true, ...v.gap });
  if (i.range)
    (forScreen && v.range && v.range.why && !v.lead ? i.range.notes.slice(1) : i.range.notes).forEach(n => out.push(n)); // the first one is already printed under the range
  (i.attempt || []).forEach(n => out.push({ ...n, key: !n.settled }));
  if (courtSets(v))
    out.push({
      stop: true,
      key: true,
      lee: true,
      /* On the screen the answer itself says the first part (rangeView). */
      text: forScreen ? LEE.printed : `${LEE.name}. Life maximum. ${LEE.says} ${LEE.printed}`,
      cite: LEE.cite,
    });
  else if (v.row.ogs === 'H5')
    out.push({
      stop: true,
      key: true,
      lee: true,
      text: 'The published matrix prints LWOP in row H5. Pennsylvania’s Supreme Court has since rejected automatic life without parole for every second-degree murder conviction without an individual assessment of culpability. The court may still impose life without parole after that assessment. This tool does not calculate a sentence under that decision.',
      cite: 'Commonwealth v. Lee, 357 A.3d 356, 395–97 & nn.18, 20 (Pa. 2026)',
    });
  /* What another grade or score rests on. The ones that turn on an earlier conviction or on an age stand with the mandatory minimum. */
  i.branches.forEach(b => {
    if (b.family === 'prior') {
      /* Two results about one score have one note. */
      if (!forScreen && b === priorIn(v)) out.push({ key: true, ...priorNote(v) });
    } else if (b.say)
      /* One that changes the fine alone already stands beside the fine with its condition. */
      out.push({ key: String(b.moves) !== 'fine', text: b.say, cite: b.cite, url: b.url });
    (b.more || []).forEach(n => out.push(n));
  });
  if (besideNote(v)) out.push({ key: true, ...besideNote(v) });
  own.filter(n => n.last).forEach(n => out.push(n)); // after the results it goes with
  if ((i.limit.unknown || i.limit.orLife) && i.limit.why && !out.some(n => n.text === i.limit.why))
    out.push({ text: i.limit.why });
  if (i.limit.other && !i.limit.other.law)
    out.push({ key: true, text: 'The maximum depends on a fact. ' + i.short.maximum + '.' });
  if (!e) return out;
  /* On the page of the charge the other lines are listed further down. */
  out.push(...lineChoice(v, forScreen, out));
  if (!v.row.none) out.push(...[fineNote(v.row)].filter(Boolean), ...drivenNotes(v.row));
  /* The petition after 10 years and the automatic path need a minimum under 30 months, so a range that starts above it leaves them only for a sentence below the guidelines. */
  if (
    v.bar &&
    v.bar.kind === 'confinement' &&
    Math.min(v.bar.lo, v.bar.mit ?? v.bar.lo) >= 30 &&
    v.consequences.some(m => /^rc-drug-(?:felony|ten-unsettled)$/.test(m.rule.id))
  )
    out.push({
      text: 'Sealing this record after 10 years needs a minimum sentence under 30 months and a maximum under 60 months. Every guideline range shown here is above that, so only a sentence below the guidelines could use that path.',
      cite: '18 Pa.C.S. § 9102 (“qualifying offense”)',
      url: Limits.link('18', '9102'),
    });
  /* What a finding adds, or would add, to this score (engine/findings.mjs), and the lines that look as if they took such points. */
  out.push(...findingNotes(v.row, sameRange(v)), ...[noPoints(e)].filter(Boolean));
  if (/M/.test(e.me))
    out.push({
      text: 'The Commission marks this offense as subject to a mandatory penalty. A mandatory minimum above the guideline range controls. The mark does not decide whether a valid mandatory provision applies.',
      cite: '204 Pa. Code § 303a.3(c)',
    });
  if (e.note !== null && e.note !== undefined && e.note !== '')
    out.push({ text: getIndex().notes[e.note], cite: 'Note printed in 204 Pa. Code § 303a.10' });
  if (/^75 Pa\.C\.S\. § 3802/.test(e.cite))
    out.push({
      text: 'Whether this is a first, second or later offense is decided under 75 Pa.C.S. § 3806, amended effective December 22, 2025. A past ARD cannot simply be counted as a prior offense to raise a DUI sentence. Prior DUI convictions are left out of the prior record score for a DUI sentence.',
      cite: 'Commonwealth v. Shifflett, 335 A.3d 1158 (Pa. 2025); 204 Pa. Code § 303a.4(b)(4)(ii)',
    });
  const fn = (e.cls.match(/\^(\d)/) || [])[1];
  if (fn && FOOTNOTES[e.cite + '^' + fn]) {
    /* Act 18 of 2024 added § 3316.1 to the list after the footnote was printed. */
    const phone = /^75 Pa\.C\.S\. § 3732/.test(e.cite) && phoneToo(offenseDay);
    out.push({
      text: FOOTNOTES[e.cite + '^' + fn] + (phone || ''),
      cite:
        `Footnote ${fn} in 204 Pa. Code § 303a.9` +
        (phone ? '; 75 Pa.C.S. §§ 3316.1(g), ' + (/3732\.1/.test(e.cite) ? '3732.1(b)(2)' : '3732(b)(1.1)') : ''),
    });
  }
  /* A line whose printed score or group is not the one the Commission's own rule gives. */
  const odd = departs(e, idOf);
  if (odd) out.push(departure(odd, e, GRADE[e.cls]));
  if (e.src === 'unpub') {
    out.push({
      key: true,
      text: 'From the Commission’s reference list of offenses with an omnibus score. The Commission says that list “should not be used in official court communications.”',
    });
    /* Where the score and the group really come from. */
    const kind = GRADE[e.cls],
      serious =
        e.pog === 'POG3' && /^(M-1|F-3)$/.test(e.cls) && /^18 Pa\.C\.S\. § (2[5-9]|3[0-2])\d\d(?!\d)/.test(e.cite);
    if (scoredBy(e)) out.push(scoredBy(e));
    else if (kind && !odd?.score)
      out.push({
        text: `The score of ${e.ogs} comes from the omnibus table, for a ${kind} that § 303a.9 does not list.${
          serious
            ? ` Prior offense group 3 does not come from the table. It covers each ${kind} in 18 Pa.C.S. chapters 25 to 32, as a serious crime.`
            : ''
        }`,
        cite: '204 Pa. Code § 303a.11(a)' + (serious ? '; § 303a.4(a)(3)(iii)(B)(I)' : ''),
        url: 'https://www.pacodeandbulletin.gov/Display/pacode?file=/secure/pacode/data/204/chapter303a/s303a.11.html',
      });
  }
  if (e.src === 'new')
    out.push({
      key: true,
      text: `From the Commission’s list of newly enacted offenses (${
        /through/.test(e.eff) ? 'offenses from ' : 'effective '
      }${eff(e)}; ${e.act}). The Commission says that list “should not be used in official court communications.”`,
    });
  return out.map(n => ({ ...n, text: plainText(n.text) }));
}
/* Points that leave the range as it is, because the maximum cuts both results to the same term. The hours of the matrix still differ. */
function sameRange(v) {
  const b = v.info.branches.find(
    x => x.family === 'score' && x.ogs && !x.maximum && !x.most && !v.ranges.some(r => r.id === x.id),
  );
  if (!b || !v.range) return '';
  const [from, to] = [v.row.ogs, b.ogs].map(n => /\((\d+)-(\d+)\)/.exec((matrixRow(n) || {})[v.row.prs]?.text || ''));
  return `The range is ${v.range.words} either way${
    v.range.held ? `, because the maximum is ${Limits.termText(v.info.limit.term)}` : ''
  }.${
    from && to && from[0] !== to[0]
      ? ` The community service guideline goes from ${from[1]} to ${from[2]} hours to ${to[1]} to ${to[2]} hours.`
      : ''
  }`;
}
/* What the page asks about the findings that can raise this score, and the ones still open with what each would change. */
export { openFindings, questionsOf };
/* The other lines of the same subsection: the listed ones, then the app's own. An own line also shows the listed lines of its subsection, and the own ones of its whole section. */
export function siblings(row) {
  if (!row.entry) return [];
  const list = getIndex().list,
    e = entry(row.entry.id),
    base = e.parent || e,
    part = x => (/^75 Pa\.C\.S\. § 1543\(/.test(x.cite) ? 'suspended' : x.cite);
  return [
    ...list.filter(
      x =>
        !x.removed &&
        (x === e || !repeats().has(x.id)) &&
        (x.cite === e.cite || x === base || x.parent === base || (e.own && part(x) === part(e))),
    ),
    ...offered(list).filter(x => x.id !== e.id && x.cite && part(x) === part(e)),
    ...(e.own && !e.lost ? [e] : []),
  ];
}
/* Lines on the Commission's reference list that repeat a line of the official listing. They stay in the data, so a saved case still opens, but are not offered twice. */
let twice = null;
export function repeats() {
  if (twice) return twice;
  const key = e =>
      [e.cite, e.cls, e.ogs, (e.parent ? e.parent.desc : '') + e.desc].join('|').replace(/\s+/g, '').toLowerCase(),
    live = getIndex().list.filter(e => !e.removed),
    first = new Set(live.filter(e => e.src !== 'unpub').map(key));
  return (twice = new Set(live.filter(e => e.src === 'unpub' && first.has(key(e))).map(e => e.id)));
}
export const sourceText = e =>
  !e
    ? ''
    : e.src === 'own'
    ? e.cls === 'Summary'
      ? 'Not in the Commission’s listing, which leaves out summary offenses'
      : e.cls === 'Contempt'
      ? 'Not in the Commission’s listing. The guidelines do not cover contempt'
      : 'Not in the Commission’s listing'
    : e.src === 'new'
    ? 'Commission’s list of new offenses, September 22, 2026'
    : e.src === 'unpub'
    ? 'Commission’s reference list of unlisted offenses'
    : `204 Pa. Code § ${e.src}${e.page ? ', page ' + e.page + ' of the Commission’s listing' : ''}`;
export {
  Logic,
  Limits,
  Totals,
  entry,
  matrixRow,
  getIndex,
  boards,
  areaOf,
  linesOf,
  altName,
  altText,
  specOf,
  offered,
  ownHits,
  FIGURES,
};
/* The kinds of rule that only a detail about the person brings up. */
export const FLAG_SUBJECTS = new Set([...FLAGS.flatMap(f => f.subjects || []), ...JOBS, 'health-exclusion']);
export const blankFactsOf = f => ({ ...blankFacts(), ...(f || {}) });
/* Every mandatory minimum on a charge: the fixed one, then each that turns on a fact. */
export function minimums(v) {
  const when = conditionsOf(v).map(k => ({
    text: k.text,
    cite: k.cite,
    url: k.url,
    caution: k.caution || '',
    status: 'depends',
  }));
  /* What the court has ruled. A result that a conflict holds back stands with the conditions, so it is not named here too.
     The one term of an episode may fall on this charge or on another. What the charge carries in any case is then a line of its own. */
  const { ruled, own, shared } = v.min;
  if (ruled)
    return [
      ...(shared && own.tone === 'yes' ? [{ ...own, status: 'yes' }] : []),
      {
        text: ruled.text,
        cite: ruled.cite,
        url: ruled.url,
        caution: ruled.caution,
        status: shared ? 'depends' : 'yes',
      },
      ...when,
    ];
  if (v.min.tone === 'yes')
    return [
      {
        text: v.min.text,
        cite: v.min.cite,
        url: v.min.url,
        caution: v.min.caution || '',
        status: isOpen(v.row) ? 'depends' : 'yes',
      },
      ...when,
    ];
  return v.info.minimum.note
    ? [{ text: v.min.text, status: 'depends' }, ...when]
    : when.length
    ? when
    : [{ text: v.min.text, status: v.min.tone }];
}
/* Court view runs charge by charge, then the totals when there are two or more, then the plea. */
export const pleaPage = v => v.live.length + (v.live.length > 1 && v.totals && v.totals.counted.length > 0 ? 1 : 0);
export const needs = v =>
  v.range
    ? ''
    : v.wait
    ? v.wait
    : v.row.none
    ? v.row.none.closed
      ? v.row.none.stop
      : 'No crime on the facts entered'
    : isSummary(v)
    ? NO_RANGE + ' for a summary offense'
    : isContempt(v)
    ? NO_RANGE + ' for contempt'
    : outside(v)
    ? NO_RANGE + '. This app does not grade this offense'
    : v.strip
    ? 'Choose a prior record score'
    : ANOTHER.test(v.row.entry ? v.row.entry.cite : '')
    ? 'Scored from the crime attempted, solicited or agreed on'
    : 'Needs the score of the underlying offense';
/* The range on one line. RC stays with it, and a range for the minimum is never left to sound like the sentence. One that leaves out a conviction which the score as entered counts says so. */
const orRc = v => (v.range.rc && !v.noRc ? ' or RC' : '');
export const rangeLine = v =>
  !v.range
    ? needs(v)
    : v.lead
    ? `${rangeAltName(v.lead, v)}: ${v.range.min ? 'minimum ' : ''}${v.range.words}${orRc(v)}`
    : onFigure(
        v.range.min ? 'Minimum ' + v.range.words.replace(/^At least/, 'at least') : v.range.words,
        t => t + orRc(v),
      );
/* The range with the other printed score, on one line. '' for every other charge. */
export const codeLine = v =>
  twoScores(v) && v.range ? rangeLine({ ...v, range: (v.ranges.find(isSource) || v).range }) : '';
/* Both of them where a charge has one line in a list: “Minimum 4 to 7 months or RC (Commission correction), or 90 days to 4 months (printed Code)”. */
export const rangesLine = v => {
  const [a, b] = [rangeLine(v), codeLine(v)];
  return !b
    ? a
    : a === b
    ? `${a} (${CORRECTION} and ${CODE})`
    : `${a} (${CORRECTION}), or ${b.replace(/^M/, 'm')} (${CODE})`;
};
/* The longest sentence in a few words, with the longest other one that an open or entered fact would bring: “20 years, or 50 under § 9714”. */
/* skip: results that are told in a block of their own (figures.jsx). */
export function maxLine(v, skip) {
  const all = altsOf(v.solo, 'maximum').filter(a => !(skip && skip.has(a.id))),
    held = all.filter(a => a.held),
    alts = all.filter(a => !a.held),
    /* A result that is held back has no figure to put beside this one. Its name keeps this one from reading as the last word. */
    back = held.length ? `, with the ${held.map(a => a.section).join(' and ')} result held back` : '',
    UNIT = { y: 12, m: 1, d: 1 / 30 },
    size = a => {
      const t = a.both || a.together,
        m = /^([\d.]+) ([ymd])/.exec(t);
      return /^Life/.test(t) ? Infinity : m ? m[1] * UNIT[m[2]] : 0;
    },
    /* What goes with a minimum that the court has ruled on is named in any case, and before a longer one that is only open. In a block of another result (skip) that minimum stands too, so its maximum does. */
    own =
      v.min.ruled &&
      altsOf(v.solo, 'maximum').find(a => !a.held && a.settled && a.parts.some(p => p.id === v.min.ruled.id)),
    /* Of two that are as long, the one that needs no later day. */
    top = [own, ...alts].filter(Boolean).sort((a, b) => size(b) - size(a) || !!laterFor(a) - !!laterFor(b))[0],
    said = a => {
      const t = a.both || a.together;
      return `${/years$/.test(v.max) ? t.replace(/ years$/, '') : t} ${underOf(a)}`.replace(/^Life/, 'life');
    };
  return [v.max, ...new Set([own, top].filter(Boolean).map(said))].join(', or ') + back;
}
/* Every other mandatory minimum that an open or entered fact would bring, each in a few words. Two facts can bring the same one under the same section. It stands once then, and without a day where one of them needs none. skip: as in maxLine. */
export const minimumsBeside = (v, skip) => {
  const l = floorsBeside(v.solo)
    .filter(a => !(skip && skip.has(a.id)))
    .map(a => {
      const say = under => onFigure(altText(a), t => `${t.replace(/, or restrictive probation$/, '')} ${under}`);
      return { words: say(underOf(a)), always: say('under ' + broughtBy(a)) };
    });
  return [...new Set(l.filter(x => x.words === x.always || !l.some(y => y.words === x.always)).map(x => x.words))];
};
/* The mandatory minimum in a few words, with every other one: “90 days, or restrictive probation, or 1 year under §§ 3803, 3804”. */
export const minLine = v => eitherIf([v.min.text.replace(/\.$/, ''), ...minimumsBeside(v)]);
/* Whether the bar of a charge shows the ordinary maximum alone: a longer minimum that the court has ruled on comes with a maximum of its own (own, maxLine). */
export const pastBar = v => !!(v.min.ruled && !(v.min.ruled.months <= v.bar.half));
/* The result that the court has ruled on, with the maximum that goes with it. It stands beside the ordinary figures of a charge and is never mixed into them. Short, because every charge has its own on the first page of a report. */
export function ruledLine(v) {
  const { ruled } = v.min,
    most = altsOf(v.solo, 'maximum').find(a => a.settled && a.parts.some(p => p.id === ruled.id));
  return `As the court ruled (${ruled.section}): ${ruled.text === 'Life' ? 'life' : 'at least ' + ruled.text}${
    most && !/^Life/.test(altText(most)) ? `, maximum ${altText(most)}` : ''
  }.`;
}
/* What is still open about one charge, in two words for the head of its page. The earlier record comes first, because the grade, the minimum and the score can all turn on it. A question that moves only the fine is told beside the fine. That two sources print a different score is no fact, so it has words of its own. */
const RECORD = new Set(['violent', 'sexual', 'murder', 'prior']),
  movingOpen = v =>
    (v.info.branches || []).filter(b => b.status === 'open' && !isSource(b) && movesOf(b).some(k => k !== 'fine'));
/* Whether it is open which offense a DUI is. The entries on earlier matters can leave it open without another result, and so do a question that nobody has answered and another DUI of this case that may count. Which prior record score counts is a question of its own. */
export const nthOpen = v =>
  (!v.row.none && (mattersOpen(v.row) || matterUnasked(v.row) || matterShort(v.row))) ||
  movingOpen(v).some(b => b.family === 'dui');
export function openWords(v) {
  const l = movingOpen(v),
    /* What is only alleged moves the score as soon as the court finds it. */
    alleged = (v.row.general || []).some(g => g.state === 'open' && g.alleged);
  return nthOpen(v) || l.some(b => RECORD.has(b.family))
    ? 'History open'
    : l.length || alleged
    ? 'A fact is open'
    : twoScores(v)
    ? 'Two scores'
    : '';
}
/* What is said when a charge joins the case: whether the totals count it, and what its figures still wait for. n: the number it keeps in the case. */
export function addedWords(state, uid, n) {
  const { views, totals } = caseView(state),
    v = views.find(x => x.uid === uid),
    said = `Added${state.side === 'offer' && state.offer ? ' to the offer' : ''} as charge ${n}`;
  /* While two entries wait for a choice, one of them can count the charge and the other can leave it out. */
  if (!v || choicesOf(state)) return said;
  /* Two printed scores wait for no answer about this charge. */
  const open = { 'History open': ' · history needed', 'A fact is open': ' · a fact is needed' }[openWords(v)] || '';
  return said + (totals && totals.counted.includes(v.id) ? ' and counted' : ', not in the totals') + open;
}
/* The other two figures a judge asks for, in one line that fits under the range. */
export const beneath = v => {
  if (isClosed(v)) return 'No figures for this charge.';
  const low = t => t.charAt(0).toLowerCase() + t.slice(1);
  return (
    (/^(?:Life|\d)/.test(v.max) ? 'Maximum ' : 'Maximum: ') +
    low(maxLine(v)).replace(/\.$/, '') +
    '. ' +
    (v.min.tone === 'yes'
      ? 'Mandatory minimum ' + low(minLine(v))
      : v.min.held
      ? 'Mandatory minimum held back ' + v.min.until
      : v.min.shared
      ? 'Mandatory minimum ' + low(v.min.text)
      : v.min.tone === 'depends'
      ? 'Mandatory minimum depends on the facts'
      : v.row.entry
      ? 'No mandatory minimum found'
      : 'Mandatory minimum not checked') +
    '.'
  );
};
/* Earlier convictions that stay out of the score for this charge. */

export const isDui = v => !!v.row.entry && /^75 Pa\.C\.S\. § 3802/.test(v.row.entry.cite);
export const isRaised = v => priorRaised(v.row);
/* 35 P.S. § 780-115: whether the score of this charge itself leaves the raising conviction out is open too. */
export const raisedOpen = v => isRaised(v) && isDoubled(v.row);
/* Said on the counts beside one that an earlier conviction raised. The app does not know whether that conviction is in their score at all, so it has no figure for them [A05]. A DUI charge leaves every earlier DUI out in any case. */
function besideNote(v) {
  const c = v.charge,
    all = ((v.about && v.about.raised) || []).filter(x => x.uid !== v.uid && !(x.dui && isDui(v))),
    [l, doubled] = [all.filter(x => !x.doubled), all.filter(x => x.doubled)].map(k => k.map(x => x.id));
  if (!all.length || !(+v.prs > 0) || outside(v) || isRaised(v) || (own(c) !== null && c.ownBy !== 'worked'))
    return null;
  return {
    text: [
      l.length &&
        `A prior that raised the grade or maximum of ${chargesOf(l)} is not scored on ${
          l.length > 1 ? 'them' : 'it'
        }. Whether it also drops out of the score for this charge is an open question for the attorney.`,
      doubled.length &&
        `Whether the prior that doubled the maximum of ${chargesOf(
          doubled,
        )} is scored there, or on this charge, is an open question for the attorney.`,
    ]
      .filter(Boolean)
      .join(' '),
    cite: '204 Pa. Code § 303a.4(b)(4)(i)',
    url: SCORING,
  };
}
const struck = v => (v.info.branches || []).some(b => b.family === 'violent' && b.status !== 'open');
export const scoreNote = v =>
  struck(v) && v.prs !== null && +v.prs < 3
    ? {
        text: 'Check this score. One earlier crime of violence that still counts gives a score of 3, and two or more give 4.',
        cite: '204 Pa. Code § 303a.4(c)(3)(iii), (d)(3)',
      }
    : /* A score of 0 has nothing left to leave out, but the conviction behind a firearm ban can have been left out of it already. */
    !(+v.prs > 0) && !priorIn(v)
    ? null
    : priorNote(v);
const priorIn = v => (v.info.branches || []).find(b => b.family === 'prior');
/* What this score may have to leave out (engine/prior.mjs), said where the score is chosen. */
const priorNote = v => {
  /* A charge entered by its grade alone has no statute. */
  const e = v.row.entry,
    gun = e && /^18 Pa\.C\.S\. § 6105\(a\)\(1\)/.test(e.cite) && gunNote(e);
  if (gun) return gun;
  const b = priorIn(v);
  if (!b) return null;
  if (b.id === 'outDui' && /prior conviction 75-3735/.test(e.desc))
    return {
      text: 'Leave out the homicide by vehicle conviction that raised this grade too. ' + b.say,
      cite: '204 Pa. Code § 303a.4(b)(4)(i), (ii)',
      url: b.url,
    };
  return { text: b.say, cite: b.cite, url: b.url };
};
/* A charge of having a firearm while banned from it: what raised its grade, and what only established the ban [A05]. 18 Pa.C.S. § 6105(a.1)(1) and (1.1)(i)(A), (B), read December 27, 2026. */
const LEFT = 'Whether it has to be left out of this score is an open question.';
function gunNote(e) {
  const again = /previous conviction/i.test(e.desc),
    felony = /^F/.test(e.cls);
  if (!felony)
    return /\bconvicted of\b/i.test(e.desc)
      ? {
          text: 'The conviction behind the ban only establishes the ban. It did not raise the grade of this misdemeanor, so the rule on raised grades does not name it.',
          cite: '204 Pa. Code § 303a.4(b)(4)(i)',
          url: Limits.link('18', '6105'),
        }
      : null;
  return {
    text: `Confirm which prior changed the grade or maximum. ${
      again
        ? 'The earlier § 6105 conviction raised this charge to a first-degree felony, § 6105(a.1)(1.1)(i)(A), so it is left out of this score. The felony behind the ban establishes the ban. Whether that one has to be left out too is an open question.'
        : /^F-1/.test(e.cls)
        ? `The first-degree grade rests on possession, control or reach, § 6105(a.1)(1.1)(i)(B), not on an earlier § 6105 conviction. The felony behind the ban establishes the ban and, by itself, a second-degree felony, (a.1)(1). ${LEFT}`
        : `The felony behind the ban makes this charge a second-degree felony, § 6105(a.1)(1). ${LEFT}`
    } Under the older wording the Superior Court let it be counted: Keiper (2005) and Myers (2024, full court, with no majority opinion). A panel followed Myers on December 9, 2026 in Bush, which is not precedential. The Supreme Court agreed to review Myers on April 7, 2025. No decision was found as of December 27, 2026.`,
    cite: '204 Pa. Code § 303a.4(b)(4)(i); Commonwealth v. Keiper, 887 A.2d 317 (Pa. Super. 2005); Commonwealth v. Myers, 324 A.3d 528 (Pa. Super. 2024) (en banc), appeal granted, 336 A.3d 256 (Pa. 2025); Commonwealth v. Bush, No. 2231 EDA 2025 (Pa. Super. Dec. 9, 2026) (non-precedential)',
    url: 'https://static.case.law/a2d/887/html/0317-01.html',
  };
}
export const EDITION = whole('8th Edition, offenses from January 1, 2024');
/* Immigration is told as one warning, in court and to the client. The flags behind it are for the lawyer. */
export const IMMIGRATION =
  'If you are not a U.S. citizen, a plea or conviction can lead to deportation, detention, or loss of the right to stay, return or become a citizen.';
export const conditionsOf = v =>
  Totals.conditions([{ id: v.id, row: { ...v.row, uid: v.uid, id: v.id }, info: v.info, counted: true }]).map(k =>
    warned(k, [v.info]),
  );

/* How a listing is dated, for search results: older ones end, newer ones begin. */
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
function eff(e, as = d => d) {
  return e.eff.replace(/(\d+)\/(\d+)\/(\d{4})/g, (_, m, d, y) => as(`${MONTHS[m - 1]} ${d}, ${y}`));
}
const short = d =>
  d.replace(
    /^(January|February|August|September|October|November|December)\b/,
    w =>
      ({
        January: 'Jan.',
        February: 'Feb.',
        August: 'Aug.',
        September: 'Sept.',
        October: 'Oct.',
        November: 'Nov.',
        December: 'Dec.',
      }[w]),
  );
export const datedText = e => {
  const x = endsOf(e);
  return x
    ? 'Through ' + short(x.through)
    : e.src === 'new'
    ? /through/.test(e.eff)
      ? eff(e, short).replace(' through ', ' to ')
      : 'From ' + eff(e, short)
    : '';
};
