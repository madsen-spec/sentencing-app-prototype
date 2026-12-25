/* Runs the calculator's modules (see PROVENANCE.json) without a page around them.
 * The only figures defined in this file are in OWN and WHEN, below. Attempts are finished in attempt.mjs. */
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

const S = globalThis.self;
export const Logic = S.SGLogic,
  Limits = S.SGChargeLimits,
  Totals = S.SGChargeTotals;
let index = null,
  matrix = {};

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
/* The relationship already makes these crimes what they are, so it cannot raise the score as well: 204 Pa. Code § 303a.3(b)(3). */
export const familyIsElement = e =>
  /^18 Pa\.C\.S\. § (2902\(c\)|2903\(c\)|3131\(a\)(\(1\))?$|3132\(a\)\(2\))/.test(e.cite);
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
const base = S.SGStatuteCorrections.apply;
S.SGStatuteCorrections.apply = (row, r) => {
  base(row, r);
  if (!r.ends && replaced(row)) r.ends = replaced(row);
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
export function load(offenses, matrixData) {
  index = Logic.buildIndex(offenses);
  /* The list prints no grade on 188 lines for a sale to a minor or a second drug offense. Each has the grade of the drug line it belongs to. */
  for (const e of index.list)
    if (!e.cls && e.parent) {
      e.cls = e.parent.cls;
      e.grade = Logic.gradeOf(e.cls);
    }
  matrix = Object.fromEntries(matrixData.rows.map(r => [r.ogs, r.cells]));
  return index;
}
export const getIndex = () => index;
export const entry = id => index.list[id];
export const matrixRow = ogs => matrix[ogs] || null;
export const cellAt = (ogs, prs) => (prs === null || prs === undefined || !matrix[ogs] ? null : matrix[ogs][prs]);
export const blankFacts = () => ({
  inchoate: false,
  dw: 'none',
  school: false,
  gang: false,
  gangConfirmed: false,
  dv: false,
  underlying: '',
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
  ])
    if (e[k] !== undefined) x[k] = e[k];
  if (e.parent) x.parentDescription = e.parent.desc;
  return x;
}
/* One row, from spec = {offense: id} or {omni: n} or {ogs: 'n'} */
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
    adjustments: { ...blankFacts(), ...(spec.facts || {}) },
    scoreSteps: [],
    penaltyFacts: {},
  };
  if (spec.offense !== undefined && spec.offense !== null) {
    const e = index.list[spec.offense];
    row.sourceKind = 'offense';
    row.entry = plain(e);
    row.grade = e.cls;
    row.ogs = e.ogs;
    row.removedAdjustment = Logic.removeUnavailableAdjustments(e, row.adjustments);
    /* The school zone rule reaches only the crimes it names, not an attempt or a conspiracy: 204 Pa. Code § 303a.3(b)(5)(ii)(B); Commonwealth v. Adams, 760 A.2d 33, 39–40 (Pa. Super. 2000). */
    if (row.adjustments.inchoate) row.adjustments.school = false;
    if (familyIsElement(e)) row.adjustments.dv = false;
    const r = Logic.adjustOgs(e, row.adjustments);
    if (r.final) row.ogs = r.final;
    row.scoreSteps = r.steps || [];
    row.needsUnderlying = r.needsUnderlying || null;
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
const keepRc = info => {
  const r = info.range;
  if (r && r.limit === 'all' && r.floor !== 'all' && / \(RC\)$/.test(r.printed) && !/RC/.test(r.big))
    info.range = { ...r, big: r.big + ' (RC)' };
  return info;
};
export const analyze = row => {
  const cell = cellAt(row.ogs, row.prs);
  return sometimes(row, unborn(row, keepRc(attempt(row, S.SGChargeLimits.charge(row, cell), cell))));
};
