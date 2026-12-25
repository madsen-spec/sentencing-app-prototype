/* Turns the engine's output into what the screens and reports show. No legal figure is defined here. */
import {
  Logic,
  Limits,
  Totals,
  entry,
  matrixRow,
  blankFacts,
  makeRow,
  analyze,
  getIndex,
  endsOf,
  familyIsElement,
} from '../engine/index.mjs';
import { matchRules, together } from '../engine/consequences.mjs';
import { lineNotes, duiPair, crashNote, childNote, weaponNote } from '../engine/notes.mjs';
import { ANOTHER, finish, reword } from '../engine/sums.mjs';
import { rules, boards, covered } from './data.js';
import { AREAS, FLAGS, SUBJECTS, JOBS, HEALTH, STATUS, areaOf, subjectOf, RANK } from './areas.js';
import { E_DETAILS, FOOTNOTES, TOPIC_TEXT } from '../data/text.js';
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
    .replace(/^18 Pa.*$/, 'By statute')
    .replace(/^Same as.*$/, 'Same as the underlying crime');
export const shortCite = c =>
  String(c || '')
    .replace(' Pa.C.S. § ', ' § ')
    .replace(' P.S. § ', ' P.S. § ');
/* At the end of a line a section sign never parts from its number, a title number from its code, a charge from its number, a tier from its number, a number from its years, months or days, a day from its month or year, one end of a range from the other, or the two halves of a grade such as F-1 or a docket number. */
const DATE =
  /\b(January|February|March|April|May|June|July|August|September|October|November|December) (\d{1,2}), (?=\d{4}\b)/g;
export const whole = s =>
  s
    .replace(/(§§?) /g, '$1\u00a0')
    .replace(/(\d) (?=(?:Pa\.C\.S|U\.S\.C|C\.F\.R|P\.S)\.|Pa\. Code)/g, '$1\u00a0')
    .replace(/(\u00a0Pa\.) (?=Code)/g, '$1\u00a0')
    .replace(/\b([Cc]harges?|[Cc]ount) (?=\d)/g, '$1\u00a0')
    .replace(/\bTier (?=[IVX]+\b)/g, 'Tier\u00a0')
    .replace(/([Cc]harges\u00a0\d+(?:, \d+)*) and (?=\d)/g, '$1\u00a0and\u00a0')
    .replace(/(\d) (?=(?:year|month|day|hour)s?\b)/g, '$1\u00a0')
    .replace(/(\d) to (?=\d)/g, '$1\u00a0to\u00a0')
    .replace(/\b(plus|and) (?=\d+ more\b)/g, '$1\u00a0')
    .replace(/(\d) (?=more\b)/g, '$1\u00a0')
    .replace(/(\d) (?=(?:g|kg|mg|lbs?)\b)/g, '$1\u00a0')
    .replace(/\bRule (?=\d)/g, 'Rule\u00a0')
    .replace(DATE, '$1\u00a0$2,\u00a0');
export const nb = s =>
  typeof s === 'string'
    ? whole(s)
        .replace(/\)\(/g, ')\u2060(')
        .replace(/(\d|\b[A-Z])-(?=\d)/g, '$1-\u2060')
        .replace(/(\d)-(?=(?:year|month|day|hour)\b)/g, '$1-\u2060')
        .replace(/(\d)–(?=\d)/g, '$1–\u2060')
    : s;
/* The search notes, except where they name a button the app does not have. */
const OWN_NOTE = {
  weapon:
    'The deadly weapon enhancement is set on the charge, under Facts that change the score. 204 Pa. Code § 303a.3(b)(5)(i).',
  domestic:
    'Domestic violence is not a separate line in the listing, so choose the charge itself. Certain offenses against a family or household member score 2 points higher. Set it on the charge, under Facts that change the score. 204 Pa. Code § 303a.3(b)(5)(iv).',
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
export const lineName = id => lineNames().byId.get(id) || null;
/* The same words first. If only the grade or score changed in an update, the line with the same statute and description, when there is just one. */
export function lineId(name) {
  const n = lineNames(),
    hit = n.byName.get(name);
  return hit !== undefined ? hit : n.loose.get(String(name).split('|').slice(0, 3).join('|')) ?? null;
}

/* ---- charges ---- */
let serial = 0;
export const newUid = () => 'c' + Date.now().toString(36) + (serial++).toString(36);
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
export function describe(row) {
  const e = row.entry;
  if (e) return tidyDesc((e.parentDescription ? e.parentDescription + ': ' : '') + e.desc);
  return row.sourceKind === 'omni' ? row.grade + ', omnibus score' : 'Gravity score ' + row.ogs;
}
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
const rowAt = (c, p) => {
  const key = JSON.stringify([c.spec, c.facts, p]);
  return keep(rows, key, () => {
    const row = makeRow({ ...c.spec, prs: p, facts: c.facts, uid: key }, 1),
      info = analyze(row);
    return { row, info, range: rangeView(row, info) };
  });
};
/* Everything about one charge. */
export function charge(c, prs, id = 1) {
  const p = c.own !== null && c.own !== undefined ? c.own : prs;
  const hit = keep(cache, JSON.stringify([c.spec, c.facts, p]), () => {
    const { row, info, range } = rowAt(c, p),
      list = consequences(row, info),
      short = info.short.maximum;
    return {
      row,
      info,
      range,
      max: maxView(info),
      maxFull: /^Up to \d/.test(short) ? short.slice(6) : short,
      fine: info.short.fine,
      ...closed(minView(info, row), list),
      bar: barView(row, info),
      ...sides(info),
      strip: stripView(c, row),
      consequences: list,
      alerts: alertsFor(row, info),
      gap: gapOf(info),
      title: row.entry
        ? splitDesc((row.entry.parentDescription ? row.entry.parentDescription + ': ' : '') + row.entry.desc)
        : [describe(row), ''],
      applied: applied(row),
    };
  });
  return { ...hit, id, uid: c.uid, charge: c, prs: p };
}
/* A conviction on the exclusion list, or one that requires registration, closes probation with restrictive conditions for the whole sentence. The range and the minimum then stop offering it, and a note says why. */
const SHUT = m => m.status === 'yes' && /^rp-(listed|sex)$/.test(m.rule.id);
export const RC_CLOSED = {
  key: true,
  text: 'Probation with restrictive conditions (RC) is barred by a conviction here, unless the prosecutor waives eligibility and the court accepts it.',
  cite: '42 Pa.C.S. §§ 9802, 9804',
  url: Limits.link('42', '9802'),
};
const closed = (min, list) =>
  !list.some(SHUT)
    ? { min, noRc: false }
    : {
        noRc: true,
        min: / or restrictive probation$/.test(min.text)
          ? { ...min, text: min.text.replace(/, or restrictive probation$/, ''), notes: [...min.notes, RC_CLOSED] }
          : min,
      };
/* The note prints only where the matrix or the statute would have allowed the alternative. */
export const rcNote = v =>
  v.noRc && ((v.range && v.range.rc) || (v.min.notes || []).includes(RC_CLOSED)) ? RC_CLOSED : null;
/* What must be read before any figure: the listing has ended, or the statute gives a different grade than the one printed. */
function alertsFor(row, info) {
  const out = [],
    x = info.raw.ends,
    e = row.entry;
  if (x) out.push({ text: `For offenses through ${x.through} only. ${x.next}`, cite: x.cite });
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
};
const applied = row =>
  row.scoreSteps
    .filter(x => STEP[x.id])
    .map(x => STEP[x.id] + (x.to === x.from ? '' : (x.to > x.from ? ', +' : ', −') + Math.abs(x.to - x.from)));
/* The range each answer to the deadly weapon question would give. */
export const weaponRanges = v =>
  Object.fromEntries(
    ['none', 'possessed', 'used'].map(dw => {
      const r = rowAt({ ...v.charge, facts: { ...v.charge.facts, dw } }, v.prs);
      return [dw, r.range ? mini(r) : ''];
    }),
  );
const y = n => String(Math.round((n / 12) * 10) / 10);
/* The hours printed in the lowest cells of the matrix, § 303a.14. The comparable fine, § 303a.5, is the hours times the person's hourly wage, or the minimum wage. */
export const HOURS = '204 Pa. Code §§ 303a.14, 303a.5(c)(3)(i)(B)(II)';
export const hoursNote = v => (v.range && v.range.hours ? { text: v.range.hours, cite: HOURS } : null);
export const hoursOf = cell => {
  const m = /\((\d+)-(\d+)\)/.exec(cell ? cell.text : '');
  return m ? `Community service guideline: ${m[1]} to ${m[2]} hours, or a comparable fine.` : '';
};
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
      why: (r.changed || s.alone) && r.notes[0] ? { ...r.notes[0], text: dash(plainText(r.notes[0].text)) } : null,
    };
  if (s.alone) return { big: 'Life', unit: 'without parole', sub: '', words: 'Life without parole', ...base };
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
        sub:
          n(hi) >= 24
            ? n(lo) === n(hi)
              ? y(n(lo)) + ' years'
              : y(n(lo)) + ' to ' + (s.less ? 'less than ' : '') + y(n(hi)) + ' years'
            : '',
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
  if (s.probation && !s.sanctions) {
    const rc = K.read(r.big).rc;
    const m = String(r.big).match(/([\d-]+) RC/);
    return {
      big: String(s.probation),
      unit: (s.probation === 1 ? 'month' : 'months') + ' of probation',
      sub: rc && m ? 'with ' + dash(m[1]) + (m[1] === '1' ? ' month' : ' months') + ' of restrictive conditions' : '',
      words:
        K.monthsText(s.probation) +
        ' of probation' +
        (rc && m ? ', with ' + dash(m[1]) + (m[1] === '1' ? ' month' : ' months') + ' of restrictive conditions' : ''),
      ...base,
    };
  }
  if (s.probation)
    return {
      big: 'RS to ' + s.probation,
      unit: (s.probation === 1 ? 'month' : 'months') + ' of probation',
      sub: 'Restorative sanctions, up to probation',
      words: 'Restorative sanctions up to ' + K.monthsText(s.probation) + ' of probation',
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
  if (!x.term) return i.short.maximum;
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
  [/^42 Pa\.C\.S\. § 9717\(a\)$/, 'Unsettled: no decision was found on whether § 9717 can still be enforced.'],
  [/^42 Pa\.C\.S\. § 9718\(a\)\(3\)/, 'The Commonwealth must give notice before conviction. § 9718(c.1).'],
  [
    /^42 Pa\.C\.S\. § 9718\(a\)/,
    'Needs notice before conviction, and the age proved at trial beyond a reasonable doubt. § 9718(c), (c.1).',
  ],
];
const warned = k => {
  const hit = FLOOR.find(([re]) => re.test(k.cite || ''));
  return hit ? { ...k, caution: hit[1] } : k;
};
export const floorText = k => (k.caution ? k.text.replace(/\.?$/, '. ') + k.caution : k.text);
/* The phrase for § 2704, in words that say what to check. */
const NOTE = {
  'Depends on the special murder-equivalent sentencing rule.':
    'The same as for second degree murder. Commonwealth v. Lee may change it.',
};
function minView(i, row) {
  const f = i.minimum.fixed,
    more = i.minimum.when.length || i.short.violentPriorNote;
  let text,
    tone = 'none';
  if (!f && !more && row.entry && ANOTHER.test(row.entry.cite)) {
    text = 'Depends on the underlying crime';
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
        : (/3735\(a\)\(3\)/.test(f.cite) ? '5 or 7 years' : Limits.termText(f.term)) +
          (/restrictive/.test(f.text) ? ', or restrictive probation' : '');
  }
  const notes = [];
  if (f)
    notes.push(
      { text: floorText(warned(f)), cite: f.cite, url: f.url },
      ...(f.more || []).map(m => (typeof m === 'string' ? { text: m } : m)),
    );
  /* Only § 6121 sets a minimum longer than half of its own maximum. */
  if (f && f.kind === 'jail' && f.term && !i.limit.life && Limits.inMonths(f.term) > i.limit.months / 2)
    notes.push({
      text: `This mandatory minimum is longer than half of the ${i.limit.adjective} maximum, the usual limit on a minimum sentence.`,
      cite: '42 Pa.C.S. § 9756(b)(1)',
      url: Limits.link('42', '9756'),
    });
  i.minimum.when.forEach(w => notes.push({ ...w, text: floorText(warned(w)) }));
  if (i.short.violentPriorNote)
    notes.push(
      { text: i.short.violentPriorNote, cite: '42 Pa.C.S. § 9714', url: Limits.link('42', '9714') },
      {
        text: 'Whether the earlier crimes came from separate criminal transactions has been a question for the judge. In 2024 the U.S. Supreme Court gave a jury the like question under a federal law. No decision was found that applies it to § 9714.',
        cite: 'Commonwealth v. Gordon, 942 A.2d 174 (Pa. 2007); Erlinger v. United States, 602 U.S. 821 (2024)',
        url: 'https://www.supremecourt.gov/opinions/23pdf/23-370_i4dj.pdf',
      },
    );
  if (i.minimum.after && i.minimum.after.text) notes.push(i.minimum.after);
  return { text, tone, notes, caution: (f && warned(f).caution) || '', cite: f ? f.cite : '', url: f ? f.url : '' };
}
/* The range at each prior record score, held to this charge's legal limits, short enough for a button. */
const brief = t =>
  t
    .replace(/ and /g, ' ')
    .replace(/ plus /g, ' + ')
    .replace(/, up to /, ' to ')
    .replace(/ (month|year|day|hour)s?/g, (_, u) => ' ' + { month: 'mo', year: 'y', day: 'd', hour: 'h' }[u]);
const mini = r => {
  let t = r.info.range.big.replace(/ \([\d.]+ years\)/, '');
  const rc = / \(RC\)/.test(t);
  t = t
    .replace(' (RC)', '')
    .replace(/^(\d+) months$/, '$1')
    .replace('RS - ', 'RS–');
  if (/^At least /.test(t)) t = brief(t.slice(9)) + '+';
  else if (/month|year|day|hour/.test(t)) t = brief(t);
  return dash(t) + (rc ? ' RC' : '');
};
function stripView(c, row) {
  const cells = matrixRow(row.ogs);
  if (!cells) return null;
  return [0, 1, 2, 3, 4].map(p => {
    const r = rowAt(c, String(p));
    return {
      prs: String(p),
      text: r.range ? mini(r) : cellText(cells[p].text),
      printed: cellText(cells[p].text),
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
/* Numbers for the exposure bar: everything drawn against the statutory maximum. */
function barView(row, info) {
  const r = info.range,
    lim = info.limit,
    inM = Limits.inMonths;
  if (lim.life) return { life: true };
  const max = lim.months;
  if (!max || lim.orLife) return null; // a bar that stops at 20 years would hide the life term
  const f = info.minimum.fixed,
    out = { max, half: max / 2, floor: f && f.term && f.kind === 'jail' ? inM(f.term) : null, kind: null };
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
const FIRST = new Set(['imm-advice']); // read before the immigration flags, and leads them when nothing specific applies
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
      FIRST.has(b.rule.id) - FIRST.has(a.rule.id) ||
      place(a.rule) - place(b.rule) ||
      RANK[b.status] - RANK[a.status] ||
      fileOrder.get(a.rule.id) - fileOrder.get(b.rule.id),
  )[0] || null;
const placed = m => ({ ...m, area: areaOf(m.rule), general: general(m.rule) });
function consequences(row, info) {
  return matchRules(rules, row, info).map(placed);
}
/* Some suspensions come once for each conviction, even from one crash (stacks), so two counts bring two terms. Rules under one heading are counted together. */
const times = (list, r) =>
  !r.stacks
    ? 1
    : Math.max(
        1,
        new Set(
          list
            .filter(m => m.rule.stacks && m.rule.title === r.title)
            .flatMap(m => (m.each || [m]).filter(x => x.status === 'yes').map(x => x.id)),
        ).size,
      );
/* The line for a suspension names the gravest one, how many convictions bring it, and how many more are sure. DUI counts from one drive bring one between them. It is not settled whether a DUI adds its own term to the one for homicide by vehicle while DUI, so there it is not counted. */
const DUI_TERM = /^lic-dui-/;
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
  const more =
    sure.filter(r => r.stacks).reduce((s, r) => s + times(all, r), 0) +
    (sure.some(r => DUI_TERM.test(r.id)) &&
    !DUI_TERM.test(m.rule.id) &&
    !all.some(x => /^lic-dui-(companion|beside)-homicide$/.test(x.rule.id))
      ? 1
      : 0);
  return (
    m.rule.title +
    (n > 1 ? `, for each of ${n} convictions` : '') +
    (more ? `, plus ${more} more suspension${more > 1 ? 's' : ''}` : '')
  );
}
/* The person has said something that a rule waits for, so the rule is settled. metBy on the rule names what that is. */
export const settled = (list, profile) =>
  profile && profile.cdl
    ? list.map(m =>
        m.rule.metBy === 'cdl' && m.status === 'depends' && !m.byMax && !m.inchoate ? { ...m, status: 'yes' } : m,
      )
    : list;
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
    const license =
      a.id === 'driving' && top && top.rule.subject !== 'license'
        ? lead(telling.filter(m => m.rule.subject === 'license'))
        : null;
    if (license) {
      headline = `${top.rule.title}. ${suspensionLine(all, license)}`;
      named = [top, license];
    } else if (top && top.rule.subject === 'license') headline = suspensionLine(all, top);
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
      headline: !covered.has(a.id) ? 'Not covered in this version' : headline || 'No rule found',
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
        (a, b) =>
          FIRST.has(b.rule.id) - FIRST.has(a.rule.id) || a.general - b.general || RANK[b.status] - RANK[a.status],
      ),
      status: best(items),
      general: items.every(m => m.general),
    }))
    .sort((a, b) => a.general - b.general || RANK[b.status] - RANK[a.status]);
}
/* What matters for this person. A health board brings the Medicare and Medicaid rules with it. */
const boardRow = (list, slug) => {
  const own = list.filter(m => m.rule.subject === 'lic:' + slug),
    wide = list.filter(
      m => m.rule.subject === 'licensing' || (m.rule.subject === 'health-license' && HEALTH.has(slug)),
    ),
    top = lead(own) || wide.find(m => !m.general) || null;
  return {
    id: 'lic:' + slug,
    label: boardName(slug),
    list: [...own, ...wide],
    top,
    named: top ? [top] : wide,
    status: top ? top.status : 'review',
    headline: top ? top.rule.title : 'Not on this board’s list; still reviewed',
  };
};
export function forClient(list, profile) {
  const chosen = profile.boards || [];
  return FLAGS.filter(f => profile[f.id]).flatMap(f =>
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
  return {
    id,
    label,
    list: all,
    top,
    named: top ? [top] : [],
    status: !top ? 'none' : id === 'noncitizen' && specific.length ? best(specific) : top.status,
    headline: !top ? 'No rule found' : id === 'noncitizen' ? plusMore(top, specific) : top.rule.title,
  };
}
/* One list for the whole case: each rule once, with each charge's own answer, in the same order whatever order the charges were added. */
export function merge(views) {
  /* Two rules that say the same thing, such as the DNA sample for a felony and for a misdemeanor, are one entry. */
  const by = new Map(),
    key = r => JSON.stringify([r.subject, r.title, r.text, r.needs, r.bars, r.duration, r.relief]);
  views.forEach(v =>
    v.consequences.forEach(m => {
      const k = key(m.rule),
        old = by.get(k),
        one = { id: v.id, status: m.status, byMax: m.byMax, by: m.by };
      if (!old) by.set(k, { ...m, ids: [v.id], each: [one] });
      else {
        old.ids.push(v.id);
        old.each.push(one);
        old.inchoate = old.inchoate || m.inchoate;
        old.byMax = old.byMax || m.byMax;
        if (RANK[m.status] > RANK[old.status]) old.status = m.status;
      }
    }),
  );
  return [...by.values()].sort(
    (a, b) => RANK[b.status] - RANK[a.status] || fileOrder.get(a.rule.id) - fileOrder.get(b.rule.id),
  );
}
/* “Charge 1”, or “Applies: charge 1. Depends: charge 2.” when one label would overstate the weaker charge. A rule that another count brought names that count. */
export function whose(m) {
  if (!m.each) return '';
  if (m.each.every(x => x.status === m.each[0].status)) {
    const by = [...new Set(m.each.flatMap(x => x.by || []))].sort((a, b) => a - b);
    return cap(chargesOf(m.ids)) + (by.length ? ', because of ' + chargesOf(by) : '');
  }
  return ['yes', 'depends', 'review']
    .map(k => [k, m.each.filter(x => x.status === k).map(x => x.id)])
    .filter(x => x[1].length)
    .map(([k, ids]) => `${STATUS[k]}: ${chargesOf(ids)}.`)
    .join(' ');
}
/* Why a rule that turns on the maximum sentence could not be settled, naming the charge in a case with several. */
const TURNS = {
  fact: 'This rule turns on the maximum sentence, which depends on a fact here. Confirm it.',
  law: 'This rule turns on the maximum sentence. No decision was found that settles the maximum for an attempt, solicitation or conspiracy to commit this offense. Confirm it.',
  inchoate:
    'This rule turns on the maximum sentence, which is not stated for an attempt, solicitation or conspiracy to commit this offense. Confirm it.',
};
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
/* The totals add every checked charge. Which ones merge depends on facts the app does not ask for. */
export const MERGES = {
  text: 'Counts every checked charge as a separate sentence. Charges that arise from a single criminal act merge into one sentence if all elements of one are included in the other.',
  cite: '42 Pa.C.S. § 9765',
  url: Limits.link('42', '9765'),
};
export function caseView(state, side = state.side) {
  const views = listOf(state, side).map((c, i) => charge(c, state.prs, i + 1));
  views.forEach(v => {
    v.consequences = settled(v.consequences, state.profile);
  });
  const items = views.map(v => ({
    id: v.id,
    row: { ...v.row, uid: v.uid, id: v.id },
    info: v.info,
    choice: v.charge.counted,
  }));
  const totals = items.length ? Totals.total(items) : null;
  const notes = items.length ? reword(Totals.rules(items, totals), items) : [],
    conditions = items.length ? Totals.conditions(items).map(warned) : [];
  views.forEach((v, i) => {
    v.twin = Totals.twinNote(items[i]);
    if (v.twin) v.twin.with = items[i].twin;
    v.counted = totals ? totals.counted.includes(v.id) : true;
  });
  /* The totals cite one decision for every pair of DUI counts. The app names the one for these two subsections, and says when both could be sentenced. The count stays the same. */
  views.forEach((v, i) => {
    const t = items[i],
      p = v.twin && !t.part && /^dui-/.test(t.group) && duiPair(v.row.entry, views[t.twin - 1].row.entry);
    if (p)
      v.twin = {
        ...v.twin,
        text: p.open ? v.twin.text.replace(/a separate drive\.$/, 'a separate drive, or to count both.') : v.twin.text,
        cite: p.cite,
        url: p.url,
        more: p.more || '',
        brief: p.brief || '',
        open: !!p.open,
      };
  });
  /* A charge the user left out drops from the consequences and the reports too, so an offer shows what it would change. A second DUI line that only the app left out of the totals stays. */
  const live = views.filter(v => v.charge.counted !== false),
    left = views.filter(v => v.charge.counted === false),
    bare = live.filter(v => !v.row.entry).map(v => v.id);
  notes.unshift(...[crashNote(live, chargesOf), childNote(live, chargesOf)].filter(Boolean));
  if (totals && totals.counted.length > 1) notes.unshift(MERGES);
  /* “Served in county” is true of a short count alone, so it does not speak for a case that also holds a longer one. */
  const long = live.some(v => {
      const l = v.info.limit;
      return l.life || l.unknown || (l.other ? l.other.most : l.months) >= 24;
    }),
    read = live.filter(v => v.row.entry),
    rulesOf = together(rules, read, live),
    found = merge(read.map((v, i) => ({ id: v.id, consequences: rulesOf[i].map(m => (m.area ? m : placed(m))) })));
  if (found.some(SHUT))
    views.forEach((v, i) => {
      if (v.charge.counted === false) return;
      items[i].noRc = true;
      Object.assign(v, closed(v.min, found));
    });
  if (totals) finish(totals, items);
  const armed = weaponNote(live, chargesOf);
  if (armed) notes.push(armed);
  return {
    views,
    live,
    left: left.map(v => v.id),
    out: left,
    bare,
    items,
    totals,
    notes,
    conditions,
    side: side === 'offer' && state.offer ? 'offer' : 'charged',
    consequences: long ? found.map(m => (m.rule.id === 'place-county' ? { ...m, general: true } : m)) : found,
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
    title: 'Firearm ban under a protection order',
    text: 'A ban under a protection from abuse order, or under an order that triggers 18 U.S.C. § 922(g)(8), lasts until the order, or its part on giving up firearms, ends.',
    cite: '18 Pa.C.S. § 6105(c)(6)',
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
    text: 'Discipline can rest on the conduct itself, even after an acquittal or a withdrawn charge. Notice of an arrest for a listed offense is due within 72 hours of the arrest, whatever the plea.',
    cite: '24 P.S. §§ 1-111(j)(4), 2070.9b(b), 2070.9c(a)',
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
    text: 'Exclusion follows when the offense of conviction relates to a Medicare or Medicaid item or service, or to neglect or abuse of a patient.',
    cite: '42 U.S.C. § 1320a-7(a)(1), (2)',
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
  [/^pr-(?:excluded|assault|facts)/, 'review'],
  [/^rc-(?:felony|misd)-never/, 'sealed'],
  [/^rc-(?:automatic|misd-petition|petition-only|drug-ungraded-petition)$/, 'petition'],
  [/^ard-(?:dui|dui-crash|general)$/, 'ard'],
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
  [/^lic-dui-first-(?:general|bac)$/, 'first-dui-license'],
  [/^interlock-first-(?:general|bac)$/, 'first-dui-interlock'],
  [/^reg-older-/, 'older-register'],
  [/^cost-enhancement/, 'cost-enhancement'],
  [/^ard-(?:child-)?sex$/, 'ard-minor'],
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
  'imm-robbery-af': ['violence'],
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
    'rrri-dui',
    'rrri-weapon',
    'rrri-listed-facts',
    'rc-automatic',
    'ard-dui',
    'ard-dui-crash',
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
export function topicOf(r) {
  const raises = RAISES[r.id] || [],
    bar = BARS.find(([re]) => re.test(r.id));
  if (bar) return { topic: bar[1], weight: HEAVIER.has(r.id) ? 1 : 0, raises };
  const board = isBoard(r.subject),
    e =
      board || r.subject === 'licensing' || r.subject === 'health-license' ? plain.boards[r.title] : plain.rules[r.id];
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
  CAUTION = 'A rule that is not listed is not a promise that nothing follows.';
/* One reading of the two sides for the screen and the three reports. Where a side holds a charge that was not checked, nothing is said to end because of the offer, or to be new with it. */
export function compareView(c) {
  const a = caseView(c, 'charged'),
    b = caseView(c, 'offer'),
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
      empty: '',
      blind: '',
      close: '',
    };
  out.empty = [
    !a.live.length && 'No charge is checked as charged.',
    !b.live.length && ((c.offer || []).length ? 'No charge is checked in the offer.' : 'The offer has no charge yet.'),
  ]
    .filter(Boolean)
    .join(' ');
  if (out.empty) return out;
  const get = (v, k) => v.totals && v.totals.rows.find(r => r.key === k),
    say = (v, k) => {
      const r = get(v, k);
      if (!v.totals || !v.totals.counted.length) return { one: 'No charge counted' };
      if (!r && k === 'probation') {
        const on = v.views.filter(x => v.totals.counted.includes(x.id)),
          known = on.filter(x => x.info.range);
        if (known.length < on.length)
          return { one: known.length ? 'None for ' + chargesOf(known.map(x => x.id)) : '—' };
      }
      if (!r) {
        const p = k === 'range' && get(v, 'probation');
        return { one: !p ? 'None' : /^0 /.test(p.both || p.together) ? 'Probation or less' : 'Probation' };
      }
      return {
        ...(r.both || v.totals.counted.length === 1 || r.together === r.apart
          ? { one: r.both || r.together }
          : { concurrent: r.together, consecutive: r.apart }),
        gaps: r.gaps,
      };
    };
  out.figures = FIGURES.filter(([k]) => get(a, k) || get(b, k)).map(([k, label]) => ({
    key: k,
    label,
    a: say(a, k),
    b: say(b, k),
  }));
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
    mine = new Set([
      ...chosen.map(subjectOf),
      ...(chosen.some(x => HEALTH.has(x)) ? ['health-license', 'health-exclusion'] : []),
      ...FLAGS.filter(f => p[f.id]).flatMap(f => f.subjects),
    ]),
    first = l => [...l].sort((x, y) => mine.has(y.rule.subject) - mine.has(x.rule.subject));
  const turns = l => l.filter(m => !NOT_BY_CONVICTION.has(m.rule.id)),
    kept = new Set(b.consequences.map(m => m.rule.id)),
    lost = a.consequences.filter(m => !kept.has(m.rule.id)),
    health = mine.has('health-exclusion');
  /* A line prints when the charge as filed brings a rule of its kind that the offer does not list. The ones on a protection order and on drug use print when the charge as filed brings one and any firearm rule drops away, because they outlast it, and the one on drug use also when only the offer raises it. The one on the sheriff's judgment is left out where the offer itself bars the license. */
  const brings = (v, k) => v.consequences.some(m => m.rule.turnsOn === k);
  const kinds = Object.keys(STAYS).filter(k =>
    OWN_BAN.has(k)
      ? (k === 'use' && brings(b, k) && !brings(a, k)) || (brings(a, k) && lost.some(m => m.rule.area === 'firearms'))
      : lost.some(({ rule: r }) => [r.turnsOn, r.outlasts, r.partly].includes(k)) &&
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
        });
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
    const same = (e, q) => q.board && q.title === e.title,
      only = g => e => ![...g.values()].some(q => same(e, q)),
      still = [...rest.values()],
      sayRest = l => speak(l, e => [...R.values()].every(q => !same(e, q) || rest.has(q.key)));
    return {
      gone: speak(gone, only(R)),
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
    strangle = /^18 Pa\.C\.S\. § 2718/.test(e.cite) ? e.cls : '';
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
  if (a.dw && a.dw.excluded)
    out.push({
      id: 'dw',
      kind: 'none',
      label: 'Deadly weapon',
      why: `Not added for this offense: ${a.dw.excluded}.`,
      cite: '204 Pa. Code § 303a.3(b)(5)(i)',
    });
  else if (a.dw)
    out.push({
      id: 'dw',
      kind: 'choice',
      label: 'Deadly weapon',
      options: [
        ['none', 'No'],
        ['possessed', 'Possessed'],
        ['used', 'Used'],
      ],
      disabled: a.dw.disabled,
      why:
        'Possessed adds 2 points. Used adds 3. Not when a weapon is an element of the offense.' +
        (a.dw.caveat ? ' ' + a.dw.caveat : '') +
        (strangle === 'F-1'
          ? ' One ground for this first-degree felony is the use of an instrument of crime. If that is the ground here, the points are not added again.'
          : ''),
      cite:
        strangle === 'F-1'
          ? '204 Pa. Code § 303a.3(b)(3), (b)(5)(i); 18 Pa.C.S. § 2718(d)(3)(ii)'
          : '204 Pa. Code § 303a.3(b)(5)(i)',
    });
  if (a.dv && !familyIsElement(e))
    out.push({
      id: 'dv',
      kind: 'switch',
      label: 'Family or household member',
      why:
        'Adds 2 points for offenses in 18 Pa.C.S. Chapters 25, 27, 29, 30, 31 and 49.' +
        (strangle === 'F-2'
          ? ' One ground for this second-degree felony is that the victim is a family or household member. If that is the ground here, the points are not added again.'
          : ''),
      cite:
        strangle === 'F-2'
          ? '204 Pa. Code § 303a.3(b)(3), (b)(5)(iv); 18 Pa.C.S. § 2718(d)(2)(i)'
          : '204 Pa. Code § 303a.3(b)(5)(iv)',
    });
  if (a.school)
    out.push({
      id: 'school',
      kind: 'switch',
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
      kind: 'switch',
      label: 'Criminal gang',
      disabled: !Logic.eligibleGang(a, row.adjustments),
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
/* Notes the Commission's listing attaches to a line, and the ones this app adds. */
export function notesFor(v, forScreen) {
  const e = v.row.entry,
    out = [],
    i = v.info;
  v.alerts.forEach(x => out.push({ stop: true, key: true, ...x }));
  lineNotes(v.row).forEach(n => out.push(n));
  if (!forScreen && v.gap) out.push({ key: true, ...v.gap });
  if (i.range) (forScreen && v.range && v.range.why ? i.range.notes.slice(1) : i.range.notes).forEach(n => out.push(n)); // the first one is already printed under the range
  (i.attempt || []).forEach(n => out.push({ ...n, key: !n.settled }));
  if (v.row.ogs === 'H5')
    out.push({
      stop: true,
      key: true,
      text: 'The published matrix prints LWOP in row H5. Pennsylvania’s Supreme Court has since rejected automatic life without parole for every second-degree murder conviction without an individual assessment of culpability. The court may still impose life without parole after that assessment. This tool does not calculate a sentence under that decision.',
      cite: 'Commonwealth v. Lee, 357 A.3d 356, 395–97 & nn.18, 20 (Pa. 2026)',
    });
  if ((i.limit.unknown || i.limit.orLife) && i.limit.why && !out.some(n => n.text === i.limit.why))
    out.push({ text: i.limit.why });
  if (i.limit.other && !i.limit.other.law)
    out.push({ key: true, text: 'The maximum depends on a fact. ' + i.short.maximum + '.' });
  if (!e) return out;
  if (e.star)
    out.push({
      text: 'This statute has more than one line. The score depends on facts the court finds at sentencing, or on a mandatory-minimum provision. Use the line whose facts match.',
      cite: '204 Pa. Code § 303a.3(a)(2)',
    });
  /* On screen the other lines are listed further down the page. Paper has no such list. */
  const grades = forScreen
    ? []
    : [
        ...new Set(
          siblings(v.row)
            .filter(x => x.cite === e.cite)
            .map(x => gradeText(x.cls)),
        ),
      ].filter(g => g !== gradeText(e.cls));
  if (grades.length && !e.star && !out.some(n => /The same subsection is/.test(n.text)))
    out.push({
      text: `This subsection also has ${
        grades.length > 1 ? 'lines of other grades' : 'a line of another grade'
      } (${grades.join(', ')}). Use the line whose facts match.`,
    });
  /* The petition and the automatic path need a minimum under 30 months, so a range that starts above it leaves them only for a sentence below the guidelines. */
  if (
    v.bar &&
    v.bar.kind === 'confinement' &&
    Math.min(v.bar.lo, v.bar.mit ?? v.bar.lo) >= 30 &&
    v.consequences.some(m => m.rule.id === 'rc-drug-felony' && m.status !== 'review')
  )
    out.push({
      text: 'Sealing this record after 10 years needs a minimum sentence under 30 months. Every guideline range shown here is above that, so only a sentence below the guidelines could use that path.',
      cite: '18 Pa.C.S. § 9102 (“qualifying offense”)',
      url: Limits.link('18', '9102'),
    });
  /* Not where the factor is already in the line's score, and not at Level H, where no adjustment applies. */
  if (/E/.test(e.me)) {
    const d = E_DETAILS.find(x => x[0].test(e.cite));
    if (d && Logic.parseOgs(e.ogs).kind !== 'murder')
      out.push({
        text: `The score goes up if the court finds a factor listed for this offense. ${d[1]} That is not calculated here.`,
        cite: '204 Pa. Code §§ 303a.3(b)(2)(ii), (3), 303a.12',
      });
  }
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
    const phone = /^75 Pa\.C\.S\. § 3732/.test(
      e.cite,
    ); /* Act 18 of 2024 added § 3316.1 to the list after the footnote was printed. */
    out.push({
      text:
        FOOTNOTES[e.cite + '^' + fn] +
        (phone
          ? '. For offenses since June 5, 2026, a conviction under 75 Pa.C.S. § 3316.1, on handheld devices, counts too.'
          : ''),
      cite:
        `Footnote ${fn} in 204 Pa. Code § 303a.9` +
        (phone ? '; 75 Pa.C.S. §§ 3316.1(g), ' + (/3732\.1/.test(e.cite) ? '3732.1(b)(2)' : '3732(b)(1.1)') : ''),
    });
  }
  if (e.src === 'unpub') {
    out.push({
      key: true,
      text: 'From the Commission’s reference list of offenses with an omnibus score. The Commission says that list “should not be used in official court communications.”',
    });
    /* Where the score and the group really come from. One line on the list, § 3723(a), does not follow the table. */
    const kind = GRADE[e.cls],
      serious =
        e.pog === 'POG3' && /^(M-1|F-3)$/.test(e.cls) && /^18 Pa\.C\.S\. § (2[5-9]|3[0-2])\d\d(?!\d)/.test(e.cite);
    if (kind && !/^75 Pa\.C\.S\. § 3723\(a\)/.test(e.cite))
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
export function siblings(row) {
  if (!row.entry) return [];
  const list = getIndex().list,
    e = list[row.entry.id],
    base = e.parent || e;
  return list.filter(
    x => !x.removed && (x === e || !repeats().has(x.id)) && (x.cite === e.cite || x === base || x.parent === base),
  );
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
    : e.src === 'new'
    ? 'Commission’s list of new offenses, September 22, 2026'
    : e.src === 'unpub'
    ? 'Commission’s reference list of unlisted offenses'
    : `204 Pa. Code § ${e.src}${e.page ? ', page ' + e.page + ' of the Commission’s listing' : ''}`;
export { Logic, Limits, Totals, entry, matrixRow, getIndex, boards, areaOf };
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
    })),
    f = v.info.minimum.fixed;
  if (v.min.tone === 'yes')
    return [
      { text: v.min.text, cite: f && f.cite, url: f && f.url, caution: v.min.caution || '', status: 'yes' },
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
    : v.strip
    ? 'Choose a prior record score'
    : ANOTHER.test(v.row.entry ? v.row.entry.cite : '')
    ? 'Scored from the crime attempted, solicited or agreed on'
    : 'Needs the score of the underlying offense';
/* The range on one line. RC stays with it, and a range for the minimum is never left to sound like the sentence. */
export const rangeLine = v =>
  !v.range
    ? needs(v)
    : (v.range.min ? 'Minimum ' + v.range.words.replace(/^At least/, 'at least') : v.range.words) +
      (v.range.rc && !v.noRc ? ' or RC' : '');
/* The other two figures a judge asks for, in one line that fits under the range. */
export const beneath = v => {
  const low = t => t.charAt(0).toLowerCase() + t.slice(1);
  return (
    (/^(?:Life|\d)/.test(v.max) ? 'Maximum ' : 'Maximum: ') +
    low(v.max).replace(/\.$/, '') +
    '. ' +
    (v.min.tone === 'yes'
      ? 'Mandatory minimum ' + low(v.min.text).replace(/\.$/, '')
      : v.min.tone === 'depends'
      ? 'Mandatory minimum depends on the facts'
      : v.row.entry
      ? 'No mandatory minimum found'
      : 'Mandatory minimum not checked') +
    '.'
  );
};
/* Earlier convictions that stay out of the score for this charge. */
const RAISED = /(^|[^/])\b([2-5](nd|rd|th))(\/subs?q?)?\b(?! degree)|\bsubsq\b|\bprior (conv|crime|DUI)|\bprev\. viol/i;
export const isDui = v => !!v.row.entry && /^75 Pa\.C\.S\. § 3802/.test(v.row.entry.cite);
/* Having a gun after a conviction that bars it is graded by that conviction. */
const isBarred = v =>
  !!v.row.entry && /^18 Pa\.C\.S\. § 6105\(a\)\(1\)$/.test(v.row.entry.cite) && /^F/.test(v.row.entry.cls);
export const isRaised = v => !!v.row.entry && !isDui(v) && RAISED.test(v.row.entry.desc);
export const scoreNote = v =>
  !(+v.prs > 0)
    ? null
    : isDui(v)
    ? /prior conviction 75-3735/.test(v.row.entry.desc)
      ? {
          text: 'Leave prior DUI convictions, and the homicide by vehicle conviction that raised this grade, out of this score.',
          cite: '204 Pa. Code § 303a.4(b)(4)(i), (ii)',
        }
      : { text: 'Leave prior DUI convictions out of this score.', cite: '204 Pa. Code § 303a.4(b)(4)(ii)' }
    : isBarred(v)
    ? {
        text: 'The conviction that creates the ban may have to be left out of this score, because it raises the grade and the maximum. Courts allowed it to be counted under older wording.',
        cite: '204 Pa. Code § 303a.4(b)(4)(i); Commonwealth v. Keiper, 887 A.2d 317 (Pa. Super. 2005)',
        url: 'https://static.case.law/a2d/887/html/0317-01.html',
      }
    : isRaised(v)
    ? {
        text: 'Leave out an earlier offense that raised this charge’s grade or maximum.',
        cite: '204 Pa. Code § 303a.4(b)(4)',
      }
    : null;
export const EDITION = whole('8th Edition, offenses from January 1, 2024');
/* Immigration is told as one warning, in court and to the client. The flags behind it are for the lawyer. */
export const IMMIGRATION =
  'If you are not a U.S. citizen, a plea or conviction can lead to deportation, detention, or loss of the right to stay, return or become a citizen.';
export const conditionsOf = v =>
  Totals.conditions([{ id: v.id, row: { ...v.row, uid: v.uid, id: v.id }, info: v.info, counted: true }]).map(warned);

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
