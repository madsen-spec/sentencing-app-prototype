/* Runs the calculator's modules (see PROVENANCE.json) without a page around them.
 * The only figures defined in this file are in OWN and WHEN, below. Attempts are finished in attempt.mjs. Offenses the list does not have are in unlisted.mjs, and a grade that turns on an answer is settled in grading.mjs. */
import './self.js';
import './logic.js';
import './enhancements.js';
import './drug.js';
import './dui.js';
import './specific.js';
import './penalties.js';
import './copy.js';
import './short.js';
import './limits.js';
import './corrections.js';
import './totals.js';
import { attempt } from './attempt.mjs';
import { tierOf } from './tiers.mjs';
import { blankHistory } from './history.mjs';
import { branchesOf } from './branches.mjs';
import { clearOf, figuresOf, idOf, isOwn, limitFor, mostWords, ownEntry } from './unlisted.mjs';
import { apartNeeds, familyApart, fixedOf, settle } from './grading.mjs';
import { blankWork } from './work.mjs';
import { exact, rangeWords, totalWords } from './spans.mjs';
import { blankDiversion } from './diversion.mjs';
import { fullFine } from './fines.mjs';
import { blankRemoval } from './removal.mjs';
import { blankTerms } from './qualifying.mjs';
import { codeScore, usePrints } from './sources.mjs';
import { isWhole, penaltyOf, refusalOf } from './refusal.mjs';
import {
  adultVictim,
  blankFindings,
  findingsOn,
  generalOn,
  heard,
  itemAsked,
  lineAbove,
  servitudeOf,
} from './findings.mjs';
export { isOwn, offered, ownHits, ownKnown, ownLines, specOf } from './unlisted.mjs';

const S = globalThis.self;
export const Logic = S.SGLogic,
  Limits = S.SGChargeLimits,
  Totals = S.SGChargeTotals;
let index = null,
  matrix = {},
  ranks = [];
/* The calculator's figures come in through these doors. Its rounded years, and a maximum in days that it counts in months, are put into exact words there: see spans.mjs. */
const own = {
  charge: Limits.charge,
  fit: Limits.fit,
  months: Limits.monthsText,
  words: Totals.rangeWords,
  total: Totals.total,
};
Limits.charge = (row, cell) => {
  const info = own.charge(row, cell);
  info.range = rangeWords(info.range, info.limit);
  return info;
};
Limits.fit = (cell, limit, minimum) => rangeWords(own.fit(cell, limit, minimum), limit);
Limits.monthsText = n => exact(own.months(n));
Totals.rangeWords = (lo, hi, less) => exact(own.words(lo, hi, less));
Totals.total = items => totalWords(own.total(items), items, Limits);

/* Limits and fines that a statute sets for itself.
 * Each was read in the official statute on December 23, 2026. The charge names its statute.
 * years, months, life or say (the words for a limit that follows another crime); a fine keeps the forms that totals.js reads. */
const BOATS = /^(5502\.[1-4]|5507)/; // Title 30 sets its own fines by grade, and Title 18's do not apply. 30 Pa.C.S. § 923(a), (e)
const law = (title, section) => S.SGChargeLimits.link(title, section),
  same = 'Same as the underlying crime';
const ATHLETE = { title: '18', years: 1, cite: '18 Pa.C.S. § 7107(b)', at: '7107' };
export const OWN = [
  { ...ATHLETE, key: /^7107\(a\)\(1\)/, fine: 'Up to $10,000' },
  {
    ...ATHLETE,
    key: /^7107\(a\)\(2\)/,
    fine: 'Up to $10,000, or up to three times the amount given, offered or promised if that is more',
  },
  {
    ...ATHLETE,
    key: /^7107\(a\)\(3\)/,
    fine: 'Up to $10,000, or up to three times the value of the agreement if that is more',
  },
  {
    title: '75',
    key: /^3367$/,
    months: 6,
    fine: '$200 to $1,000',
    cite: '75 Pa.C.S. § 6503(a), before Act 103 of 2024',
    url: 'https://www.legis.state.pa.us/WU01/LI/LI/US/HTM/2024/0/0103..HTM',
  },
  { title: '18', key: /^2704$/, life: true, cite: '18 Pa.C.S. § 2704', at: '2704' },
  { title: '18', key: /^90[123]$/, say: same + ', except murder', cite: '18 Pa.C.S. §§ 905(a), 1102(c)', at: '905' },
  { title: '18', key: /^2710$/, say: 'One grade above the underlying crime', cite: '18 Pa.C.S. § 2710(b)', at: '2710' },
  { title: '18', key: /^3016/, say: 'Same as the charge under Chapter 30', cite: '18 Pa.C.S. § 3016', at: '3016' },
  {
    title: '18',
    key: /^6318/,
    desc: /underlying offense = F-3 or greater/,
    say: 'Set by the grade of the underlying crime, at least 7 years',
    cite: '18 Pa.C.S. §§ 1103(3), 6318(b)',
    at: '6318',
  },
  {
    title: '18',
    key: /^3013\(a\)\(1\)/,
    desc: /^(?!.*minor)/,
    fine: '$6,000 to $30,000, or up to $55,000 for a third or later offense',
    cite: '18 Pa.C.S. §§ 1101(2), 3013(c), 3064(b)(1)',
    at: '3013',
  },
  {
    title: '18',
    key: /^3013\(a\)\(2\)\(ii\)/,
    desc: /^(?!.*minor)/,
    fine: '$10,000 to $30,000, or up to $55,000 for a third or later offense',
    cite: '18 Pa.C.S. §§ 3013(c), 3064(b)(1)',
    at: '3013',
  },
  {
    title: '18',
    key: /^6310\.1\(a\)/,
    fine: '$1,000 to $2,500 ($2,500 for a later offense)',
    cite: '18 Pa.C.S. §§ 1101(6), 6310.1(c)',
    at: '6310.1',
  },
  {
    title: '18',
    key: /^6310\.2\(a\)/,
    fine: '$1,000 to $5,000 ($2,500 to $5,000 for a later offense)',
    cite: '18 Pa.C.S. §§ 1101(5), 6310.2(b)',
    at: '6310.2',
  },
  /* The statute's limits, chosen for these lines on December 24, 2026. The listed grade, score and range stay, and the charge says why the two differ. */
  {
    title: '30',
    key: /^5507\([abc]\)/,
    grade: 'F-3',
    years: 5,
    fine: '$1,500 to $10,000',
    cite: '30 Pa.C.S. §§ 923(a)(7), 5507(e)',
    at: '923',
  },
  { title: '30', key: BOATS, grade: 'F-2', fine: '$5,000 to $25,000', cite: '30 Pa.C.S. § 923(a)(9)', at: '923' },
  { title: '30', key: BOATS, grade: 'F-3', fine: '$2,500 to $15,000', cite: '30 Pa.C.S. § 923(a)(8)', at: '923' },
  { title: '30', key: BOATS, grade: 'M-1', fine: '$1,500 to $10,000', cite: '30 Pa.C.S. § 923(a)(7)', at: '923' },
];
/* Mandatory minimums that turn on a fact or on a point of law. Each names the crime itself, so none is added to an attempt.
 * Read in the official statutes on December 23, 2026. Littlehales is the published reading of the words on theft by deception. McAllister, 2026 PA Super 172, calls it binding on how the claim is reviewed, and does not reach the merits. */
const ELDER = 'if the person is under 60 and the victim is over 60 and not a police officer.';
export const WHEN = [
  {
    title: '18',
    key: /^2702\(a\)\([14]\)$/,
    text: 'At least 2 years ' + ELDER,
    cite: '42 Pa.C.S. § 9717(a)',
    url: law('42', '9717'),
  },
  {
    title: '18',
    key: /^(3121\(a\)|3123\(a\)\([1-5]\)$)/,
    text: 'At least 5 years ' + ELDER,
    cite: '42 Pa.C.S. § 9717(a)',
    url: law('42', '9717'),
  },
  {
    title: '18',
    key: /^3922\(/,
    text: `At least 12 months is possible, but not automatic, ${ELDER} The court must find justifiable cause to impose it. The statute wants that finding “written in the opinion.” Stating it on the record at sentencing, with the facts behind it, is enough.`,
    cite: '42 Pa.C.S. § 9717(a); Commonwealth v. Littlehales, 915 A.2d 662, 665–66 (Pa. Super. 2007)',
    url: 'https://www.courtlistener.com/opinion/2091847/commonwealth-v-littlehales/',
  },
  {
    title: '35',
    key: /^780-113\(a\)\((14|30)\)/,
    desc: /780-114/,
    text: 'At least 1 year for delivery, or intent to deliver, to someone under 18. At least 2 years more within 1,000 feet of a school or college, on a school bus or within 500 feet of its stop, or with intent to promote habitual use or draw the minor into trafficking. The statute has the judge decide these facts. The Supreme Court struck down § 6317, which has the same clause. No later decision on § 6314 was found.',
    cite: '18 Pa.C.S. § 6314(a)–(c); Commonwealth v. Hopkins, 117 A.3d 247 (Pa. 2015)',
    url: law('18', '6314'),
  },
];
/* The relationship already makes these crimes what they are, or gives them their grade, so it cannot raise the score as well: 204 Pa. Code § 303a.3(b)(3). */
export const familyIsElement = e =>
  /^18 Pa\.C\.S\. § (2902\(c\)|2903\(c\)|3131\(a\)(\(1\))?$|3132\(a\)\(2\))/.test(e.cite) ||
  /^own:promoting-\d-in-care$/.test(e.id);
/* The felony of § 3027 by compulsion. There the family points wait for a finding of their own (grading.mjs, familyApart). */
const byCompulsion = e => /^own:promoting-\d-compelled$/.test(e.id);
/* Lines the statute grades differently than the Commission's list does. The list's grade is shown, with a note. What a conviction brings goes by the statute. */
const REGRADED = [
  [/^30 Pa\.C\.S\. § 5507\([abc]\)/, 'F-3', 'M-1'], // a felony only under subsection (d): § 5507(e)
  [/^35 P\.S\. §§ 691/, 'M-3', 'M-2'], // a negligent violation, since Act 123 of 2006: § 691.602(b)
];
export const statuteGrade = row => {
  const x = row.entry && REGRADED.find(([cite, listed]) => cite.test(row.entry.cite) && row.entry.cls === listed);
  return x ? x[2] : row.grade || '';
};
/* A listing the legislature has replaced. Act 36 made this a first-degree misdemeanor on July 20, 2026. */
const replaced = row =>
  row.entry && row.entry.cite === '75 Pa.C.S. § 3802(h)(1)' && /through 7\/19\/2026$/.test(row.entry.eff || '')
    ? {
        through: 'July 19, 2026',
        next: 'For a later offense, use the first-degree misdemeanor listing.',
        cite: 'Act 36 of 2026',
      }
    : null;
const fits = (x, p) =>
  x.title === p.title && x.key.test(p.key) && (!x.desc || x.desc.test(p.desc)) && (!x.grade || x.grade === p.grade);
const ownOf = row => {
  const p = S.SGChargeLimits.identify(row);
  return OWN.find(x => fits(x, p));
};
/* The lines an entry of OWN or WHEN reaches. */
export const reachOf = x =>
  index.list.filter(e => {
    if (e.removed) return false;
    const p = S.SGChargeLimits.identify(makeRow({ offense: e.id }));
    return fits(x, WHEN.includes(x) ? { ...p, desc: (e.parent ? e.parent.desc : '') + ' ' + p.desc } : p);
  });
/* What OWN sets on this charge, and the statute it comes from. */
export const setBy = row => {
  const x = ownOf(row);
  return x
    ? {
        what: [(x.years || x.months || x.life || x.say) && 'maximum', x.fine && 'fine'].filter(Boolean).join(' and '),
        cite: x.cite,
        url: x.url || law(x.title, x.at),
      }
    : null;
};
const baseEnds = S.SGStatuteCorrections.ends;
S.SGStatuteCorrections.ends = row => baseEnds(row) || replaced(row);
/* Is this charge itself on the tier list of 42 Pa.C.S. § 9799.14? See tiers.mjs. Registration, § 9718.2 and § 9718.5 all ask the same question, so they all read this one answer. */
export const tier = row =>
  tierOf(
    S.SGChargeLimits.identify(row),
    row.facts || {},
    !!(row.adjustments && row.adjustments.inchoate) || /Inchoate/.test(row.entry ? row.entry.cite : ''),
  );
/* penalties.js goes by whole sections when it brings up § 9718.2. Where the exact paragraph leaves the charge out, every trace of that rule goes, from the figures to the sources. */
const SEX = /§§? ?9718\.(?:2|1, 9718\.5, 9799\.14)/;
function listed(row, r) {
  const t = tier(row);
  r.tier = t;
  if (t.answer !== 'no') return;
  for (const k of ['mandatory', 'overrides', 'sources']) if (r[k]) r[k] = r[k].filter(x => !SEX.test(x.cite || ''));
  if (r.questions) r.questions = r.questions.filter(q => q.key !== 'sexualPriors');
  if (r.mandatorySummary === 'Check qualifying prior sexual offenses')
    r.mandatorySummary = 'No minimum identified in the checked rules';
}
/* § 9717(a) names § 2702(a)(1) and (a)(4) and no other paragraph of that section. penalties.js brings it up for five more. */
function named(row, r) {
  const p = S.SGChargeLimits.identify(row);
  if (p.title !== '18' || p.section !== '2702' || /^2702\(a\)\([14]\)$/.test(p.key)) return;
  for (const k of ['mandatory', 'overrides', 'sources'])
    if (r[k]) r[k] = r[k].filter(x => !/§ 9717\b/.test(x.cite || ''));
}
const base = S.SGStatuteCorrections.apply;
S.SGStatuteCorrections.apply = (row, r) => {
  base(row, r);
  if (row.sourceKind === 'offense') {
    listed(row, r);
    named(row, r);
    fullFine(row, r);
  }
  if (!r.ends && replaced(row)) r.ends = replaced(row);
  /* What an own line sets for itself (unlisted.mjs). An attempt keeps the ordinary figures of the grade. */
  const l = row.entry && isOwn(row.entry.id) && figuresOf(row.entry.id, row.facts);
  if (l && !(row.adjustments && row.adjustments.inchoate)) {
    const most = limitFor(l.most),
      words = mostWords(l.most);
    r.maximum = {
      text: words,
      note: '',
      short: words,
      ...(most.months ? { months: most.months, adjective: most.adjective } : {}),
    };
    Object.assign(r.fine, { short: l.fine, minimum: l.fine, maximum: l.fine });
    r.sources = (r.sources || []).concat([{ cite: l.cite, url: l.url }]);
    return r;
  }
  const x = ownOf(row);
  if (!x) return r;
  const n = x.years || x.months,
    unit = x.years ? 'year' : 'month',
    words = n ? `Up to ${n} ${unit}${n === 1 ? '' : 's'}` : x.life ? 'Life imprisonment' : x.say;
  if (words)
    r.maximum = {
      text: words,
      note: '',
      short: words,
      ...(n ? { months: x.years ? n * 12 : n, adjective: n + '-' + unit } : x.life ? { life: true } : {}),
    };
  if (x.fine && !(row.adjustments && row.adjustments.inchoate))
    Object.assign(r.fine, { short: x.fine, minimum: x.fine, maximum: x.fine });
  r.sources = (r.sources || []).concat([{ cite: x.cite, url: x.url || law(x.title, x.at) }]);
  return r;
};
/* codePrints: the lines that the Pennsylvania Code prints in another way than the Commission's corrected list does (sources.mjs). */
export function load(offenses, matrixData, codePrints) {
  index = Logic.buildIndex(offenses);
  usePrints(codePrints);
  /* The list prints no grade on 188 lines for a sale to a minor or a second drug offense. Each has the grade of the drug line it belongs to. */
  for (const e of index.list)
    if (!e.cls && e.parent) {
      e.cls = e.parent.cls;
      e.grade = Logic.gradeOf(e.cls);
    }
  /* The clearer words of unlisted.mjs are shown and searched beside the printed ones. */
  for (const e of index.list) {
    const clear = !e.removed && clearOf(e);
    if (clear) {
      e.clear = clear;
      e.descWords = e.descWords.concat(Logic.words(clear));
    }
  }
  matrix = Object.fromEntries(matrixData.rows.map(r => [r.ogs, r.cells]));
  ranks = matrixData.rows.map(r => r.ogs).reverse();
  return index;
}
export const getIndex = () => index;
/* A line by its number on the list, or one of the app's own by its key: 'own:reckless-driving'. */
export const entry = id => (isOwn(id) ? ownEntry(id) : index.list[id]);
export const matrixRow = ogs => matrix[ogs] || null;
/* Where a gravity score stands in the matrix, from the lowest row up. The rows for murder have letters, so a score cannot be read as a number. NaN: it has no row. */
export const rankOf = ogs => (matrix[ogs] ? ranks.indexOf(ogs) : NaN);
export const cellAt = (ogs, prs) => (prs === null || prs === undefined || !matrix[ogs] ? null : matrix[ogs][prs]);
/* Facts that move the score. A general enhancement is '' | false | 'none' while nobody has answered it, 'no' for a no, and otherwise how it is known (findings.mjs). */
export const blankFacts = () => ({
  inchoate: false,
  dw: 'none',
  school: false,
  gang: false,
  gangConfirmed: false,
  dv: false,
  underlying: '',
});
/* Facts about the charge that do not move its score but decide which rule reaches it. Each is blank until someone answers it: a blank is never read as “no.”
 * custodian: '' | 'parent' | 'other' | 'none'   servitude: '' | 'labor' | how sexual servitude is known (findings.mjs)   offenseDate: '' | 'YYYY-MM-DD'
 * victimAge, defendantAge: '' | whole years on the day of the offense   victimOfficer: '' | 'yes' | 'no'
 * event: '' | 'A' | 'B' …   the criminal episode, drive or crash this count came from. The same letter on two counts means the same one
 * For DUI (dui-priors.mjs):
 * bac: '' | '.159'   bacAt: '' | 'driving' | 'later'      the alcohol level, and whether it is the level at the time of the offense or a later sample
 * bacLine: '' | 'yes' | 'no'   whether the record supports a line whose levels the entered one is outside of. Without a yes the count has no figure (dui-after.mjs, levelNote)
 * evaluation: '' | 'yes' | 'no'   does the evaluation show a need for counseling or treatment?   treatment: '' | 'yes' | 'no'   the judge's own finding
 * hurt: '' | 'yes' | 'no'   someone other than the defendant was killed or seriously injured   passenger: '' | '13' | '14' | 'none'   the youngest passenger
 * refusedTest: '' | 'breath' | 'warrant' | 'none' | 'other'   which test was refused, and for a blood test on what authority   refusedProof: '' | 'admitted' | 'found' | 'disputed'   the refusal of that test (refusal.mjs)
 * commercial: '' | 'yes' | 'no'   a commercial driver at the time   restoration: '' | 'YYYY-MM-DD'   the day of the license step
 * outDui, outRaiser, outBan: '' | 'yes' | 'no'   whether this count's prior record score leaves out what § 303a.4(b)(4) leaves out (prior.mjs)
 * The rest decide a grade, or whether there is a crime at all (grading.mjs): '' | 'yes' | 'no', except custodyHours and retailValue, a figure as it was typed, retailOffense: '1' | '2' | 'ard' | '3', and retailKind: 'ordinary' | 'firearm' | 'vehicle'
 * gainStatus, gain, gainOther, arsonPay, arsonPaid: what a fine can be measured by (fines.mjs) */
export const blankLaw = () => ({
  ...blankWork(), // a bank job, an auctioneer's license, health care work (work.mjs)
  ...blankDiversion(), // probation without verdict, and what a drug charge rests on (diversion.mjs)
  ...blankRemoval(), // the term ordered and the victim loss, for immigration law (removal.mjs)
  ...blankTerms(), // the sentence on a Drug Act count, for clearing the record (qualifying.mjs)
  ...blankFindings(), // what raises the score of a line (findings.mjs)
  custodian: '',
  servitude: '',
  offenseDate: '',
  victimAge: '',
  defendantAge: '',
  victimOfficer: '',
  event: '',
  bac: '',
  bacAt: '',
  bacLine: '',
  evaluation: '',
  treatment: '',
  refusedTest: '',
  refusedProof: '',
  hurt: '',
  passenger: '',
  commercial: '',
  restoration: '',
  outDui: '',
  outRaiser: '',
  outBan: '',
  alarm: '',
  custodyHours: '',
  goodCause: '',
  paOrder: '',
  paCustody: '',
  paResident: '',
  leftPa: '',
  publicIntent: '',
  harmIntent: '',
  persisted: '',
  priorOrder: '',
  retailValue: '',
  retailOffense: '',
  retailKind: '',
  willful: '',
  noticeTimely: '',
  mcarePrior: '',
  compelled: '',
  inCare: '',
  familyApart: '',
  gainStatus: '',
  gain: '',
  gainOther: '',
  arsonPay: '',
  arsonPaid: '',
});

function plain(e) {
  const x = {};
  for (const k of [
    'id',
    'cite',
    'desc',
    'cls',
    'ogs',
    'pog',
    'src',
    'page',
    'me',
    'star',
    'eff',
    'act',
    'note',
    'errata',
    'own',
    'answered',
    'ordinary',
    'fineOnly',
    'clear',
    'lost',
  ])
    if (e[k] !== undefined) x[k] = e[k];
  if (e.parent) x.parentDescription = e.parent.desc;
  return x;
}
/* The known keys of a set of facts, with what was answered. */
const pick = (blank, given) => {
  for (const k of Object.keys(blank)) if (given && given[k] !== undefined && given[k] !== null) blank[k] = given[k];
  return blank;
};
/* The score of one line with everything that was entered: the general enhancements, which the calculator adds, and then the findings that reach the line (findings.mjs).
 * It also works for a line of another grade, so a result that a fact would bring counts the same findings. */
function score(e, given, facts) {
  const adjustments = heard(given, facts, e),
    removed = Logic.removeUnavailableAdjustments(e, adjustments);
  /* The school zone rule reaches only the crimes it names, not an attempt or a conspiracy: 204 Pa. Code § 303a.3(b)(5)(ii)(B); Commonwealth v. Adams, 760 A.2d 33, 39–40 (Pa. Super. 2000). */
  if (adjustments.inchoate) adjustments.school = false;
  if (familyIsElement(e)) adjustments.dv = false;
  /* kin: a relationship that was entered while its points do not count. The rules and the duties that ask about family still know of it (consequences.mjs; hitsOf in model.js). */
  const apart = byCompulsion(e) ? { is: familyApart(given.dv, facts), needs: apartNeeds(given.dv) } : null,
    kin = !!apart && adjustments.dv && apart.is !== true;
  if (kin) adjustments.dv = false;
  const r = Logic.adjustOgs(e, adjustments),
    now = r.final || e.ogs,
    first = (r.steps || []).find(s => s.id === 'inchoate'),
    found = findingsOn(e, /^\d+$/.test(now) ? +now : null, first ? +first.to : +e.ogs, facts, adjustments);
  return {
    adjustments,
    removed,
    found,
    ogs: found.items.length ? String(found.ogs) : now,
    steps: found.steps.some(s => s.fixed) ? found.steps : [...(r.steps || []), ...found.steps],
    needsUnderlying: r.needsUnderlying || null,
    kin,
    general: generalOn(e, given, facts, adjustments, familyIsElement(e), apart),
  };
}
/* One row, from spec = {offense: id} or {own: key} or {omni: n} or {ogs: 'n'}
 * The answers about the count can change its line (grading.mjs). Then the row holds: asks, the questions that decide it; open, the lines of the other grades still possible; moved, the reason
 * its line is not the one that was chosen; none, the reason there is no crime on these answers; only, a condition the figures rest on; gradeNotes, what the statute says about the grades. */
export function makeRow(spec, id = 1) {
  const row = {
    uid: spec.uid ?? id,
    id,
    entry: null,
    sourceKind: 'ogs',
    omni: null,
    grade: null,
    ogs: spec.ogs || '',
    prs: spec.prs === null || spec.prs === undefined ? null : String(spec.prs),
    adjustments: pick(blankFacts(), spec.facts),
    facts: pick(blankLaw(), spec.facts),
    history: spec.history || blankHistory(),
    person: spec.person || {},
    beside: spec.beside || null,
    /* The convictions entered on the score sheet, where the score of this count rests on them (prior.mjs). */
    behind: spec.behind || null,
    /* The score of the case, where this count has another one of its own and the question what it leaves out turns on both (prior.mjs). */
    whole: spec.whole ?? null,
    /* The case also has a line for refused testing that can be from the drive of this count (refusal.mjs, afterRefusal). */
    ...(spec.refusedToo && { refusedToo: true }),
    scoreSteps: [],
    penaltyFacts: {},
  };
  const chosen = idOf(spec);
  if (chosen !== null) {
    let e = entry(chosen),
      waiting = null;
    const g = settle(e, row.facts, index.list, !!row.adjustments.inchoate, row.adjustments.dv);
    if (g) {
      e = g.entry;
      Object.assign(row, { asks: g.asks, gradeNotes: g.notes, moved: g.moved || null, none: g.none, only: g.only });
      row.open = g.open.map(o => {
        const r = score(o.entry, { ...row.adjustments, ...o.with }, { ...row.facts, ...o.facts }),
          /* A weapon that adds nothing to that line before it is known what was taken (findings.mjs). */
          item = r.general.find(x => x.theft && x.waits);
        waiting ||= item;
        return {
          ...o,
          entry: plain(o.entry),
          ogs: r.ogs,
          ...(item && {
            needs: o.needs.map(n =>
              n === 'what was taken' ? n + ', which also decides whether the weapon adds points' : n,
            ),
          }),
        };
      });
    }
    row.sourceKind = 'offense';
    /* What a refused test proves decides the penalty, and on a first offense the score too (refusal.mjs). The count keeps its name. */
    row.refusal = refusalOf(e, row.facts, index.list);
    if (isWhole(row.refusal)) e = { ...e, ogs: row.refusal.line.ogs, pog: row.refusal.line.pog };
    row.penaltyFacts = penaltyOf(row.refusal);
    row.entry = plain(e);
    row.grade = e.cls;
    row.ogs = e.ogs;
    const r = score(e, row.adjustments, row.facts),
      code = codeScore(e),
      above = lineAbove(e, index.list);
    /* The same count with the score that the printed Code has for its line: what was found for it adds the same points there. */
    if (code) row.codeOgs = score({ ...e, ogs: code }, row.adjustments, row.facts).ogs;
    /* said: what was answered, word for word. adjustments and facts hold only what counts, so every rule that reads them goes by the same answer. */
    row.said = { ...row.adjustments, dwBasis: row.facts.dwBasis };
    row.adjustments = r.adjustments;
    if (r.kin) row.kin = true;
    row.facts.servitude = servitudeOf(row.facts.servitude);
    row.removedAdjustment = r.removed;
    row.ogs = r.ogs;
    row.scoreSteps = r.steps;
    row.needsUnderlying = r.needsUnderlying;
    row.findings = r.found;
    /* A summary offense has no score, so what was entered about a weapon stands for the felony that it could still be. */
    row.general = !r.general.length && waiting ? [waiting] : r.general;
    /* Why no points for a weapon can ever be added on this line, where the rule leaves it out. */
    row.weaponRule = (Logic.adjustability(e).dw || {}).excluded || '';
    if (above) row.lineAbove = plain(above);
    if (row.refusal && row.refusal.line) row.refusal.other = resultOf({ ...spec, offense: row.refusal.line.id }, id);
    if (row.none) Object.assign(row, { grade: '', ogs: '', codeOgs: '', general: [], findings: null });
  } else if (spec.omni !== undefined && spec.omni !== null) {
    row.sourceKind = 'omni';
    row.omni = spec.omni;
    row.grade = Logic.OMNIBUS[spec.omni].cls;
    row.ogs = String(Logic.OMNIBUS[spec.omni].ogs);
    row.adjustments = {};
  } else row.adjustments = {};
  row.cell = cellAt(row.ogs, row.prs);
  return row;
}
const past = new Map();
/* The last day an older listing applied, or null. Read from the table of replaced listings. */
export function endsOf(e) {
  if (!past.has(e.id))
    past.set(
      e.id,
      S.SGStatuteCorrections.ends({
        entry: plain(e),
        grade: e.cls,
        ogs: e.ogs,
        adjustments: {},
        sourceKind: 'offense',
      }) || null,
    );
  return past.get(e.id);
}
/* The matrix prints death for every first-degree murder. The law does not allow it when the victim is an unborn child. */
const unborn = (row, info) => {
  if (row.ogs === 'H6' && info.range && /^18 Pa\.C\.S\. § 2604/.test(row.entry ? row.entry.cite : ''))
    info.range = {
      ...info.range,
      sum: { life: true, alone: true },
      notes: [
        {
          text: 'The matrix also prints death. The law does not allow it for this offense.',
          cite: '18 Pa.C.S. § 1102(a)(2)',
          url: law('18', '1102'),
        },
      ],
    };
  return info;
};
/* limits.js words a crime to a sale to a minor in the parent line, so both descriptions are read. */
const sometimes = (row, info) => {
  if (row.entry && !row.adjustments.inchoate) {
    const p = S.SGChargeLimits.identify(row),
      x = { ...p, desc: (row.entry.parentDescription || '') + ' ' + p.desc };
    WHEN.filter(w => fits(w, x)).forEach(({ text, cite, url }) => info.minimum.when.push({ text, cite, url }));
  }
  return info;
};
/* limits.js drops the “(RC)” when the legal limit cuts a whole range to one figure. The limit is on confinement, so the alternative the matrix prints is still there. */
export const keepRc = info => {
  const r = info.range;
  if (r && r.limit === 'all' && r.floor !== 'all' && / \(RC\)$/.test(r.printed) && !/RC/.test(r.big))
    info.range = { ...r, big: r.big + ' (RC)' };
  return info;
};
/* The minimums that turn on an earlier conviction or on someone's age, each as a whole result of its own (branches.mjs). Their sentences take the place of the ones the calculator gives, so an answered fact changes the words as well as the figures. */
const BRANCHED = /^42 Pa\.C\.S\. § 97(?:14|15|17|18|18\.2)\(a\)/;
const RULED = new Set(['violent', 'sexual']);
const branched = (row, info) => {
  info.cov = !!info.short.violentPriorNote;
  if (row.sourceKind !== 'offense' || row.none) return { ...info, branches: [], ruled: [], held: [] };
  const { list, ruled, held } = branchesOf(S.SGChargeLimits, row, info, info.cov, info.raw.tier),
    said = new Map();
  /* What the court has ruled is no longer a condition, so it is left out of the conditions and stands as the minimum itself (model.js, ruledFloor). */
  list
    .filter(b => b.when && !(b.status === 'found' && RULED.has(b.family)))
    .forEach(b => said.has(b.when) || said.set(b.when, { text: b.when, cite: b.shown || b.cite, url: b.url }));
  return {
    ...info,
    branches: list,
    ruled,
    held,
    short: { ...info.short, violentPriorNote: '' },
    minimum: {
      ...info.minimum,
      when: [
        ...info.minimum.when.filter(w => !BRANCHED.test(w.cite)),
        ...said.values(),
        ...held.map(h => ({ text: h.short, cite: h.cite, url: h.url, held: true })),
      ],
    },
  };
};
/* What limits.js cannot say in its own terms: a count that is no crime on the answers, a statute that sets a fine and no jail, a flat term, and a summary offense, which has no minimum of its own but the one its statute names. */
const NONE = {
  months: 0,
  term: { y: 0, m: 0, d: 0, h: 0 },
  plain: 'no sentence',
  adjective: '',
  other: null,
  none: true,
};
const settled = (row, info) => {
  const blank = { ...info.minimum, fixed: null, when: [], stack: null, after: null, note: '' };
  info = {
    ...info,
    asks: [...new Set([...(row.asks || []), ...(itemAsked(row.entry) ? ['retailKind'] : [])])],
    only: row.only || '',
  };
  /* closed: the law of that day is not in this copy (currency.mjs). Then nothing is known, which is not the same as no sentence. */
  if (row.none) {
    const say = row.none.closed ? 'Not shown' : 'None';
    return {
      ...info,
      limit: row.none.closed ? { ...NONE, plain: 'not shown' } : NONE,
      minimum: blank,
      range: null,
      short: { ...info.short, maximum: say, fine: say, violentPriorNote: '' },
    };
  }
  const l = row.entry && isOwn(row.entry.id) && figuresOf(row.entry.id, row.facts);
  if (!l || row.adjustments.inchoate) return info;
  const minimum =
    ['Summary', 'Contempt'].includes(row.grade) || l.least ? { ...blank, fixed: fixedOf(l.least) } : info.minimum;
  return {
    ...info,
    limit: limitFor(l.most),
    minimum,
    asks: [...new Set([...info.asks, ...(row.entry.lost ? [] : entry(row.entry.id).asks)])],
  };
};
/* The whole result of the general impairment line, for the one that stands beside a refusal (refusal.mjs). It is worked out when somebody first asks for it. */
const resultOf = (spec, id) => {
  const row = makeRow(spec, id);
  let info = null;
  return {
    row,
    get info() {
      return (info ||= analyze(row));
    },
  };
};
export const analyze = row => {
  const cell = cellAt(row.ogs, row.prs);
  return branched(
    row,
    settled(
      row,
      sometimes(
        row,
        unborn(
          row,
          keepRc(adultVictim(row, attempt(row, S.SGChargeLimits.charge(row, cell), cell), cell, S.SGChargeLimits.fit)),
        ),
      ),
    ),
  );
};
/* The notes that go with a line of unlisted.mjs, and with a grade that turns on an answer. */
export const lineNotesOf = row => {
  if (!row.entry) return [];
  const l = isOwn(row.entry.id) && figuresOf(row.entry.id, row.facts);
  return [...(l ? l.notes : row.entry.lost ? entry(row.entry.id).notes : []), ...(row.gradeNotes || [])];
};
