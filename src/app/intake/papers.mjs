/* One PDF often holds several papers of one case: the complaint, the notice of a hearing, the docket sheet. Each prints the same charges again, and a page can be there twice. Here the rows that stand for one charge are found, so that a person is offered each charge once.
   No row is thrown away. One that repeats a charge stays in the record beside the row it repeats, where it differs is said there, and a person can list it on its own. Two counts of the same offense on one paper are two charges and stay two. Nothing here says which paper is right. */

import { FIRST, apart, doubted, evidenceIn, known, order, rival } from './evidence.mjs';
import { factsOf } from './printed.mjs';

/* Which paper gives the list that the others are compared with: the one that charges comes first. */
const RANK = [
    'complaint',
    'private_complaint',
    'information',
    'cp_docket',
    'mdj_docket',
    'charge_list',
    'charge_attachment',
    'summons',
    'warrant',
    'notice',
    'bail_bond',
  ],
  NAMES = {
    complaint: 'complaint',
    private_complaint: 'complaint',
    information: 'information',
    cp_docket: 'docket sheet',
    mdj_docket: 'docket sheet',
    charge_list: 'list of charges',
    charge_attachment: 'attached list',
    summons: 'summons',
    warrant: 'warrant',
    notice: 'hearing notice',
    bail_bond: 'bail bond',
  };
export const kindIn = group => String(group || '').split(':')[0];
export const paperName = group => NAMES[kindIn(group)] || 'paper';
/* Papers that print a number of their own for each charge, as the police form does. A notice prints none. */
export const isNumbered = group => ['complaint', 'private_complaint', 'manual'].includes(kindIn(group));
/* One line of these is one count, because they print each count on a line of its own. */
export const isListed = group =>
  ['cp_docket', 'mdj_docket', 'information', 'charge_list', 'charge_attachment'].includes(kindIn(group));

/* ---- how two rows are compared. The original is never changed: this only makes “18 § 2701 §§ A1” and “18 Pa.C.S. § 2701(a)(1)” the same to look at. ---- */
/* The rows of a reading do not change, and the same question is asked of them many times. */
const once = f => {
  const m = new WeakMap();
  return r => (m.has(r) || m.set(r, f(r)), m.get(r));
};
const tight = s =>
    String(s ?? '')
      .toUpperCase()
      .replace(/\s+/g, ''),
  scan = r => !!r.flags?.includes('ocr'),
  /* The short names that departments write for the Crimes Code and the Vehicle Code. “CS” alone is none of them: title 75 is in the Consolidated Statutes too. */
  TITLES = {
    ...Object.fromEntries(['CC', 'PACC', 'CRIMES', 'PACRIMES', 'CRIMESCODE', 'PACRIMESCODE'].map(t => [t, '18'])),
    ...Object.fromEntries(['VC', 'PAVC', 'VEHICLE', 'VEHICLECODE', 'PAVEHICLECODE'].map(t => [t, '75'])),
    HEALTHSAFETY: '35',
  },
  /* A title that is no number and none of these says nothing. The section and the words decide then. Pennsylvania has no title above 79, so a scan that gives 90 did not read it (VC). */
  unread = r => scan(r) && +tight(r.title) > 79,
  titleOf = once(r => {
    const t = tight(r.title).replace(/[^A-Z0-9]/g, '');
    return TITLES[t] || (/^\d+$/.test(t) && !unread(r) ? t : '');
  }),
  /* 3921A with nothing in the field for the subsection is 3921(a). */
  TAIL = /^(\d{4}(?:\.\d)?)([A-Z]\d*)$/,
  tail = r => (tight(r.subsection) ? null : TAIL.exec(tight(r.section).replace(/[-()]/g, ''))),
  sectionOf = once(
    r =>
      tail(r)?.[1] ||
      tight(r.section)
        .replace(/^(CC|CS|VC)(?=\d)/, '')
        .replace(/^780\./, '780')
        .replace(/-/g, ''),
  ),
  /* A poor scan can read the “§§” between the section and the subsection as one or two figures more: 270285 for 2702. */
  longer = (a, b) =>
    scan(a) &&
    sectionOf(b).length > 2 &&
    sectionOf(a).startsWith(sectionOf(b)) &&
    /^[58S]{1,2}$/.test(sectionOf(a).slice(sectionOf(b).length)),
  sameSection = (a, b) => !!sectionOf(b) && (sectionOf(a) === sectionOf(b) || longer(a, b) || longer(b, a)),
  /* A docket sheet writes A1 for (a)(1) and marks some with a star. Some departments write a-1. */
  subOf = once(r =>
    (tail(r)?.[2] || tight(r.subsection)).replace(/[()*]/g, '').replace(/([A-Z])-(?=\d)|(\d)-(?=[IVX])/g, '$1$2'),
  ),
  pieces = once(r => (tight(r.subsection).match(/\([^()]*\)/g) || []).join(''));
export const gradeOf = v => {
  const g = tight(v)
    .replace(/\^\d+$/, '')
    .replace(/[^A-Z0-9]/g, '');
  /* An information writes “Felony of the First Degree.” */
  const m = /^(FELONY|MISDEMEANOR)(?:(?:OFTHE)?(1|2|3|F|S|T)(?:ST|ND|RD|IRST|ECOND|HIRD)?(?:DEGREE)?)?$/.exec(g);
  if (m) return m[1][0] + ({ F: 1, S: 2, T: 3 }[m[2]] || m[2] || '');
  /* The short marks that the reader lets through as they are printed: an ungraded felony is F, and U alone is no grade. */
  return /^S(UMM?(ARY(OFFENSE)?)?)?$/.test(g) ? 'S' : { FEL: 'F', FU: 'F', MISD: 'M', MU: 'M', U: '' }[g] ?? g;
};
const BEGUN = /^\W*(?:criminal\s+)?(attempt|conspiracy|solicitation)(?:ed)?\b(?!\s+of\b)/i;
/* attempt, solicitation or conspiracy: by its mark, by its words or by its section, 18 Pa.C.S. §§ 901 to 903. */
export const stageOf = once(r => {
  const said = /attempt|solicit|conspir/i.exec(r.inchoate || '') || BEGUN.exec(r.description || ''),
    by = titleOf(r) === '18' && { 901: 'A', 902: 'S', 903: 'C' }[sectionOf(r)];
  return said ? (said[1] || said[0])[0].toUpperCase() : by || (r.inchoate ? '?' : '');
});
const alone = r => titleOf(r) === '18' && ['901', '902', '903'].includes(sectionOf(r)),
  /* A letter and a figure that print alike, and the “§§” of a docket sheet that a scan turned into “5” or “S”. */
  MARKS = /^[5S§$]+[-.]?(?=[A-Z])/,
  alike = s =>
    s
      .replace(MARKS, '')
      .replace(/[IL|!]/g, '1')
      .replace(/O/g, '0'),
  /* What a subsection can look like without its parentheses: A, A1, A1II, A30, D.11. A scan that gives anything else was not read right. */
  READABLE = /^[A-Z]?(\.\d+)?([IVX]+|\d+(\.\d+)?([A-Z]{1,5}\d*)?)?$/,
  garbled = r => scan(r) && !READABLE.test(alike(subOf(r))),
  off = (a, b) => (a.length === b.length ? [...a].filter((x, i) => x !== b[i]).length : Infinity),
  misread = (a, b) => a.length > 2 && off(a, b) === 1,
  SMALL = new Set('and,the,for,with,int,criminal,attempt,attempted,conspiracy,solicitation'.split(',')),
  /* What an officer writes in capitals, and a docket sheet in words. */
  SHORT = {
    pwid: 'manufacture delivery possession intent',
    rsp: 'receiving stolen property',
    reap: 'recklessly endangering another person',
  },
  words = r => [
    ...new Set(
      String(r.description || '')
        .toLowerCase()
        .replace(/[^a-z]+/g, ' ')
        .split(' ')
        .flatMap(w => (Object.hasOwn(SHORT, w) ? SHORT[w].split(' ') : [w]))
        .filter(w => w.length > 2 && !SMALL.has(w))
        .map(w => w.slice(0, 5)),
    ),
  ],
  /* How much of the shorter description the other one has too. A docket sheet cuts its words short. */
  shared = (a, b, of = words) => {
    const [x, y] = [of(a), of(b)].sort((p, q) => p.length - q.length);
    return x.length ? x.filter(w => y.some(v => v.startsWith(w) || w.startsWith(v))).length / x.length : 0;
  },
  /* The offense behind an attempt or a conspiracy, without the words that a paper writes for any of them. */
  ANY = new Set('engag,agree,aid,aidin,commi,condu,crime,offen,subst,step,plann,promo,facil,overt,act'.split(',')),
  behindIn = r =>
    words(r)
      .filter(w => !ANY.has(w))
      .map(w => (w === 'murde' ? 'homic' : w)),
  degree = r => ['first', 'secon', 'third'].find(w => words(r).includes(w)),
  /* §§ 901 to 903 have the same section, subsection and grade whatever stands behind them. So there the words decide. */
  sameBehind = (a, b) =>
    !behindIn(a).length ||
    !behindIn(b).length ||
    (shared(a, b, behindIn) > 0.5 && (!degree(a) || !degree(b) || degree(a) === degree(b)));
const cited = (a, b) =>
    (titleOf(a) === titleOf(b) || unread(a) || unread(b)) &&
    sameSection(a, b) &&
    stageOf(a) === stageOf(b) &&
    (!alone(a) || !alone(b) || sameBehind(a, b)),
  strokes = r => alike(subOf(r)).replace(/1{2,}/g, '11'),
  /* A word that makes another offense of it: aggravated indecent assault, homicide by vehicle while driving under influence, statutory sexual assault. A docket sheet writes “Agg.” and “DUI.” */
  graver = (a, b) =>
    [/^agg/, /^(influ|dui)/, /^statu/].some(w => words(a).some(v => w.test(v)) !== words(b).some(v => w.test(v))),
  /* (a)(11) and (a)(1)(1) are written the same without their parentheses. */
  sameSub = (a, b) => subOf(a) === subOf(b) && (!pieces(a) || !pieces(b) || pieces(a) === pieces(b)),
  openSub = (a, b) =>
    !subOf(a) ||
    !subOf(b) ||
    garbled(a) ||
    garbled(b) ||
    (subOf(a) === subOf(b) ? sameSub(a, b) : alike(subOf(a)) === alike(subOf(b))) ||
    /* A scan reads A1II as “All”: how many strokes stand side by side is then not known. */
    ((scan(a) || scan(b)) && strokes(a) === strokes(b)),
  /* “(a)” says less than “(a)(1)”, or than A1 on a docket sheet, and nothing else. */
  within = (a, b) =>
    !!pieces(a) &&
    (pieces(b) ? pieces(b).startsWith(pieces(a)) : /[A-Z]$/.test(subOf(a)) && subOf(b).startsWith(subOf(a))),
  grades = (a, b) => [gradeOf(a.grade), gradeOf(b.grade)],
  sameGrade = (a, b) => (([x, y]) => x === y)(grades(a, b)),
  openGrade = (a, b) => (([x, y]) => x === y || !x || !y)(grades(a, b));
/* 270141: a scan read “2701(a)(1)” as one number. */
const stuck = (a, b) =>
  scan(a) &&
  /^\d{4}$/.test(sectionOf(b)) &&
  sectionOf(a).startsWith(sectionOf(b)) &&
  /^\d{2,3}$/.test(sectionOf(a).slice(4));
/* The surest first. Each step looks only at what the steps before it left over. */
const exact = (a, b) => cited(a, b) && sameSub(a, b) && sameGrade(a, b),
  /* The form marks an attempt beside the offense itself. The docket sheet gives § 901 and the offense in words. */
  begun = (a, b) =>
    !!stageOf(a) && stageOf(a) === stageOf(b) && (alone(a) || alone(b)) && openGrade(a, b) && sameBehind(a, b),
  STEPS = [
    exact,
    (a, b) => cited(a, b) && sameSub(a, b) && openGrade(a, b),
    (a, b) => cited(a, b) && sameSub(a, b),
    /* One of them prints no subsection, or a letter was read as a figure. */
    (a, b) => cited(a, b) && openGrade(a, b) && openSub(a, b),
    begun,
    /* The same words, and a title or section that is missing or, in a scan, not read right. */
    (a, b) =>
      openGrade(a, b) &&
      stageOf(a) === stageOf(b) &&
      shared(a, b) >= 0.8 &&
      words(a).some(w => w.length > 4) &&
      openSub(a, b) &&
      (!sectionOf(a) ||
        !sectionOf(b) ||
        (sameSection(a, b)
          ? !titleOf(a) || !titleOf(b) || scan(a) || scan(b)
          : (scan(a) || scan(b)) &&
            !graver(a, b) &&
            (titleOf(a) === titleOf(b) || !titleOf(a) || !titleOf(b)) &&
            (misread(sectionOf(a), sectionOf(b)) || stuck(a, b) || stuck(b, a)))),
  ];
const units = r => (Number.isSafeInteger(r.counts) && r.counts > 0 ? r.counts : 1),
  numberOf = r => tight(r.number).replace(/^0+(?=\d)/, '');
export const sameCharge = (a, b) => STEPS.some(f => f(a, b));
/* The very same offense: b may be a line of a paper that prints no grade, as a hearing notice does. */
export const sameOffense = (a, b) => cited(a, b) && sameSub(a, b) && (sameGrade(a, b) || !gradeOf(b.grade));
/* One of two gives § 901, 902 or 903 and the other the offense behind it, and both say which offense that is. */
const named = (a, b) => begun(a, b) && behindIn(a).length > 0 && behindIn(b).length > 0;
/* A full date, however it is written. */
const dayOf = v => {
    const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/.exec(String(v ?? '').trim());
    return m ? `${+m[1]}/${+m[2]}/${m[3].slice(-2)}` : '';
  },
  /* 1: the same day on both. -1: another day. 0: one of them has none. */
  sameDay = (l, r) => {
    const days = l.map(q => dayOf(q.offense_date)).filter(Boolean),
      day = dayOf(r.offense_date);
    return !day || !days.length ? 0 : days.includes(day) ? 1 : -1;
  };

/* ---- which case a paper is of ---- */
/* Two papers can print numbers that name two cases. Then the same offense on both is two charges, and none of them may go as a repeat. An offense tracking number is a letter and seven figures. The two levels of court give one case two docket numbers, so only numbers of one court are compared. The number of a complaint or an incident counts where the first two say nothing.
   → null: nothing says anything. { tied }: they have a number in common, 3 for one of the court, 2 for that of the complaint, 1 for that of the incident, which two defendants can share. odd: beside the number of the court that they share, the other one surely differs. { sure: true, … }: two cases. { sure: false, … }: the numbers differ, and a scan may have misread one, or the papers may mean two different numbers. none: two complaints, and no number that both of them have. */
const plain = l => (l || []).map(v => tight(v).replace(/[^A-Z0-9]/g, '')).filter(Boolean),
  WHOLE = { otn: /^[A-Z]\d{7}$/, docket: /^[A-Z]{2}\d{2,5}[A-Z]{2}\d{7}\d{4}$/ },
  scanned = (x, group) => x.charges.some(r => r.group === group && scan(r)),
  /* The form of a complaint is always read from its picture. A number that a page of printed text gives too was not misread. */
  printed = (x, key, v) => x.pages.some(p => p.method === 'pdf_text' && plain(p.references?.[key]).includes(v)),
  poorIn = (x, g, h) => (key, v, w) => (scanned(x, g) && !printed(x, key, v)) || (scanned(x, h) && !printed(x, key, w)),
  isComplaint = group => ['complaint', 'private_complaint'].includes(kindIn(group));
/* The numbers that a court gives a case, the surest first. */
const COURT = [
  ['otn', 'OTN'],
  ['docket', 'docket number'],
];
/* a, b: the numbers of two papers or pages. poor(key, v, w): whether one of the two numbers may have been misread. both: both are complaints. */
function differ(a = {}, b = {}, poor = () => false, both = false) {
  const found = [],
    pair = key => [plain(a[key]), plain(b[key])],
    said = (key, what, sure) => ({ what, here: a[key].join(', '), there: b[key].join(', '), sure }),
    tied = COURT.find(([key]) => (([l, m]) => l.some(v => m.includes(v)))(pair(key)));
  let odd = null;
  for (const [key, what] of COURT) {
    /* The two levels of court give one case two numbers. Beside a number in common, only two of the very same court differ: a case can go from one district to another. */
    const court = v => (key === 'docket' ? (tied ? /^[A-Z]+\d*/.exec(v)?.[0] : v.slice(0, 2)) : ''),
      [l, m] = pair(key),
      pairs = l
        .filter(v => !l.some(u => court(u) === court(v) && m.includes(u)))
        .flatMap(v => m.filter(w => court(v) === court(w)).map(w => [v, w]));
    if (!pairs.length) continue;
    /* Two figures can be misread in one poor scan. But two tracking numbers given out one after the other also differ in two, the last ones: those are two cases. */
    const follow = (v, w) => key === 'otn' && v.slice(0, -2) === w.slice(0, -2) && off(v.slice(-2), w.slice(-2)) === 2,
      doubt = pairs.some(
        ([v, w]) => !WHOLE[key].test(v) || !WHOLE[key].test(w) || (poor(key, v, w) && off(v, w) < 3 && !follow(v, w)),
      ),
      of = (r, at) => r[key].filter(v => pairs.some(p => p[at] === plain([v])[0]));
    found.push(said(key, what, !doubt));
    if (!doubt)
      odd ||= {
        key,
        values: [of(a, 0), of(b, 1)],
        what,
        here: of(a, 0).join(', '),
        there: of(b, 1).join(', '),
        sure: false,
      };
  }
  if (tied) {
    const [key, what] = tied,
      value = a[key].find(v => plain(b[key]).includes(plain([v])[0]));
    return { tied: 3, ...(odd && { odd: { ...odd, same: { what, value } } }) };
  }
  if (!found.some(f => f.sure)) {
    const own = ['complaint', 'incident'],
      all = r => own.flatMap(k => plain(r[k])),
      unlike = own.filter(k => (([l, m]) => l.length && m.length && !l.some(v => m.includes(v)))(pair(k))),
      shares = all(a).some(v => all(b).includes(v)),
      named = k => (k === 'complaint' ? 'complaint number' : 'incident number'),
      /* A docket sheet may give the number of the incident where the complaint gives its own. Otherwise two complaint numbers are two complaints, also after one incident: that of another defendant, for example. */
      crossed = [
        [a, b],
        [b, a],
      ].some(([r, q]) => plain(r.complaint).some(v => all(q).includes(v)));
    if (plain(a.complaint).some(v => plain(b.complaint).includes(v))) return { tied: 2 };
    if (shares && (!unlike.includes('complaint') || (crossed && !both))) return { tied: 1 };
    if (unlike.length) {
      const [l, m] = pair(unlike[0]),
        /* 2026-4417, 2026-04417 and PA2026-004417 can be one number, typed by three people. */
        bare = v => v.replace(/^[A-Z]+/, '').replace(/^(20\d\d)0+/, '$1'),
        misread =
          l.some(v => m.some(w => poor(unlike[0], v, w))) || all(a).some(v => all(b).some(w => bare(v) === bare(w)));
      found.push(said(unlike[0], named(unlike[0]), !misread && !shares && (both || unlike.length > 1)));
    } else if (both && !found.length) return { what: '', here: '', there: '', sure: false, none: true };
  }
  return found.find(f => f.sure) || found[0] || null;
}
/* The reading without the numbers that a page prints only where it speaks of another case (printed.mjs, notedIn). Such a number does not say that the page is of that case. noted: { page: { docket, otn } } → bared: the papers that have no number of their own then */
export function ownNumbers(x, noted) {
  if (!noted || !Object.keys(noted).length) return x;
  const less = (references, not) =>
      Object.fromEntries(
        Object.entries(references || {}).map(([k, l]) => [k, (l || []).filter(v => !not[k]?.includes(v))]),
      ),
    pages = x.pages.map(p => (noted[p.page] ? { ...p, references: less(p.references, noted[p.page]) } : p)),
    groups = x.groups.map(g => {
      const its = pages.filter(p => p.group === g.group),
        not = its.map(p => noted[p.page]).filter(Boolean),
        gone = k => not.flatMap(o => o[k]).filter(v => !its.some(p => p.references?.[k]?.includes(v)));
      return not.length ? { ...g, references: less(g.references, { docket: gone('docket'), otn: gone('otn') }) } : g;
    });
  return {
    ...x,
    pages,
    groups,
    bared: groups
      .filter((g, i) => g !== x.groups[i] && !Object.values(g.references).some(l => l.length))
      .map(g => g.group),
  };
}
/* only: one kind of number alone, where the others do not count. */
const relate = (x, g, h, only) => {
  const [a, b] = [g, h]
    .map(k => x.groups.find(y => y.group === k)?.references)
    .map(r => (only ? { [only]: r?.[only] } : r));
  return differ(a, b, poorIn(x, g, h), isComplaint(g) && isComplaint(h));
};
/* Whether the numbers of two papers are surely those of two cases. crossed: also where they have one of the two numbers of the court in common, and the other one is another. */
export const twoCases = (x, g, h) => !!relate(x, g, h)?.sure;
const crossed = (x, g, h) => twoCases(x, g, h) || ['otn', 'docket'].some(k => relate(x, g, h, k)?.sure);
/* Which papers are of one case. All papers are looked at together, because a later one can show what two others have to do with each other.
   First those that have a number in common are put together, the numbers of the court before the others, but never two that are surely of two cases. Then each such set goes to one of the cases that nothing shuts it out of: the one that has most of its charges.
   x.said: what a person said about a paper, { group: 'other' | 'same' }: another case, or the same case as the first paper. It goes before the numbers.
   A paper with the docket number of one case and the tracking number of another is of neither until a person says so: an extract can be put together wrongly.
   → { of(g): the number of its case, 0 for that of the first paper. torn(g): for such a paper, and for one without any number in a file that holds two cases, the two papers that show the two cases. one(g, h): whether two papers have a case in common, as a notice has that names two. set(g): the papers that it is put together with. all(g): those of its case. loose(g): its charges fit another case as well, and no number says which one it is of } */
function casesOf(x) {
  const said = x.said || {},
    papers = papersOf(x).map(p => p.group),
    known = papers.map((g, i) => papers.slice(0, i).map(h => relate(x, g, h))),
    between = (i, j) => (i === j ? null : known[Math.max(i, j)][Math.min(i, j)]),
    tieOf = (i, j) => (o => (o?.odd ? 'odd' : o?.tied))(between(i, j)),
    word = i => (i ? said[papers[i]] : ''),
    sets = papers.map((_, i) => [i]),
    setOf = i => sets.find(l => l.includes(i)),
    here = l => l.some(i => !i || word(i) === 'same'),
    away = l => l.some(i => word(i) === 'other'),
    any = (l, m, f) => l.some(i => m.some(j => f(i, j))),
    /* What the papers say without a person's word that one is of the same case, and without any. */
    plainly = Object.values(said).includes('same')
      ? casesOf({ ...x, said: Object.fromEntries(Object.entries(said).filter(([, w]) => w !== 'same')) })
      : null,
    unsaid = Object.keys(said).length ? casesOf({ ...x, said: {} }) : null,
    /* A paper with the numbers of two cases that a person gave to one of them. Its numbers say nothing of the other papers: those stay where they are. */
    split = i => !!word(i) && !!unsaid?.torn(papers[i]),
    given = i => word(i) === 'same' && split(i),
    apart = (i, j) => !split(i) && !split(j) && !!between(i, j)?.sure,
    /* Where a person said that a paper is of the same case, its numbers are numbers of that case too, whatever the first paper prints. */
    vouched = (l, m) =>
      [...l, ...m].some(i => word(i) === 'same' && !given(i)) &&
      any(l, m, (i, j) => !given(i) && !given(j) && between(i, j)?.tied),
    /* A person said that the two are of two cases. */
    parted = (l, m) => (here(l) && away(m)) || (here(m) && away(l)),
    clash = (l, m) => parted(l, m) || (any(l, m, apart) && !vouched(l, m)),
    join = (l, m) => (l.push(...m), sets.splice(sets.indexOf(m), 1)),
    refs = papers.map(g => x.groups.find(y => y.group === g)?.references || {}),
    common = (i, j) =>
      ['docket', 'otn', 'complaint', 'incident'].filter(k =>
        plain(refs[i][k]).some(v => plain(refs[j][k]).includes(v)),
      ),
    /* Printed text without any number: the header may have been cut off. */
    bare = i =>
      !Object.values(refs[i]).some(l => l?.length) &&
      x.pages.some(p => p.group === papers[i]) &&
      x.pages.every(p => p.group !== papers[i] || p.method === 'pdf_text'),
    /* Surely of the first case, because a person said so of it or of one that it goes with. Two such papers do not show two cases any more. */
    settled = i => !i || word(i) === 'same' || (!!plainly && !plainly.of(papers[i])),
    /* { its place: the two papers that show two cases } */
    torn = {};
  for (;;) {
    const found = papers.flatMap((_, i) => {
      if (!i || torn[i] || word(i) === 'same') return [];
      const rest = papers.map((_, j) => j).filter(j => j !== i && !torn[j] && !split(j)),
        [d, o] = ['docket', 'otn'].map(k => rest.filter(j => common(i, j).includes(k)));
      if (d.some(j => o.includes(j))) return [];
      const two = d
        .flatMap(j => o.map(k => [j, k].sort((a, b) => a - b)))
        .find(
          ([j, k]) =>
            apart(j, k) && !(settled(j) && settled(k)) && (word(i) !== 'other' || (apart(0, j) && apart(0, k))),
        );
      return two ? [{ i, two, ties: Math.max(...rest.map(j => common(i, j).length)) }] : [];
    });
    if (!found.length) break;
    /* A sound paper can look torn beside one that is. The one that has the least in common with any other goes first, and the others are looked at without it. */
    const { i, two } = found.sort((a, b) => a.ties - b.ties || b.i - a.i)[0];
    torn[i] = two;
  }
  /* What was of the first case before a person said that another paper is too stays in it, whatever numbers that one brings. */
  if (plainly)
    papers.forEach(
      (g, i) =>
        (word(i) === 'same' || (!word(i) && !plainly.of(g))) && setOf(i) !== setOf(0) && join(setOf(0), setOf(i)),
    );
  /* Two with one number of the court in common and another that differs come after those that have nothing against them. */
  for (const by of [3, 'odd', 2, 1])
    papers.forEach((_, i) => {
      for (let j = 0; j < i; j++) {
        const [l, m] = [setOf(j), setOf(i)];
        if (torn[i] || torn[j] || split(i) || split(j)) continue;
        if (l !== m && tieOf(i, j) === by && !clash(l, m)) join(l, m);
      }
    });
  /* One that a person took out of the first case goes to the other case that its numbers name. Where they name two others, it is of neither until a person says so. */
  papers.forEach((g, i) => {
    if (word(i) !== 'other' || !split(i) || torn[i] || bare(i)) return;
    const two = unsaid.torn(g).map(h => papers.indexOf(h)),
      others = two.filter(j => !here(setOf(j))),
      [only] = others;
    if (others.length > 1) torn[i] = two;
    /* Not one that is itself of neither yet: then its charges say which case it goes to, as below. */
    if (others.length === 1 && !torn[only] && !split(only)) join(setOf(only), setOf(i));
  });
  const cases = [],
    loose = new Set(),
    rowsOf = l => x.charges.filter(r => l.some(i => papers[i] === r.group)),
    fit = (l, m) => rowsOf(m).filter(r => rowsOf(l).some(q => sameCharge(q, r))).length;
  /* Pages without any number come last, and where the file holds two cases, each is of neither until a person says so. */
  const lone = l => l.every(i => i && !word(i) && bare(i));
  for (const l of [...sets].sort((p, q) => lone(p) - lone(q) || Math.min(...p) - Math.min(...q))) {
    const two = lone(l) && cases.filter(m => !torn[m[0]]);
    if (two && two.length > 1) l.forEach(i => (torn[i] = [two[0][0], two[1][0]]));
    if (torn[l[0]]) {
      cases.push([...l]);
      continue;
    }
    const free = cases.filter(m => !torn[m[0]] && !clash(m, l)),
      best = free.reduce((p, m) => (p && fit(p, l) >= fit(m, l) ? p : m), null);
    /* Its charges fit two cases alike, and no number says which one it is of: a question for a person. */
    if (free.some(m => m !== best && fit(m, l) === fit(best, l))) l.forEach(i => loose.add(papers[i]));
    if (best) best.push(...l);
    else cases.push([...l]);
  }
  const of = g =>
      Math.max(
        0,
        cases.findIndex(l => l.includes(papers.indexOf(g))),
      ),
    /* One that is tied to papers of two cases by the numbers of the court is of both. Where another number speaks against that, a person's word goes first. */
    all = g => {
      const i = papers.indexOf(g);
      return cases.flatMap((l, n) =>
        l.includes(i) ||
        (!word(i) &&
          !torn[i] &&
          !torn[l[0]] &&
          l.some(j => !split(j) && between(i, j)?.tied === 3 && !(between(i, j).odd && parted(l, setOf(i)))) &&
          !l.some(j => between(i, j)?.sure))
          ? [n]
          : [],
      );
    },
    kept = Object.fromEntries(papers.map(g => [g, all(g)]));
  return {
    of,
    one: (g, h) => (kept[g] || [0]).some(n => (kept[h] || [0]).includes(n)),
    set: g => (setOf(papers.indexOf(g)) || []).map(i => papers[i]),
    all: g => (cases[of(g)] || []).map(i => papers[i]),
    loose: g => loose.has(g),
    torn: g => torn[papers.indexOf(g)]?.map(i => papers[i]) || null,
    /* For such a paper, the one number that it has in common with each of the two: { what, value, group, page }. Not where that is not clear. */
    by: g => {
      const i = papers.indexOf(g),
        found = (torn[i] || []).map(j => {
          const [key, ...more] = COURT.filter(([k]) => common(i, j).includes(k)),
            value = key && !more.length && refs[i][key[0]].find(v => inBoth([v], refs[j][key[0]])),
            page = value && x.pages.find(p => p.group === papers[j] && inBoth([value], p.references?.[key[0]]))?.page;
          return page ? { what: key[1], value, group: papers[j], page } : null;
        });
      return found.length === 2 && found.every(Boolean) && found[0].what !== found[1].what ? found : null;
    },
    bare: g => bare(papers.indexOf(g)),
  };
}
const inBoth = (l, m) => plain(l).some(v => plain(m).includes(v)),
  bothIn = (p, q) => COURT.every(([k]) => inBoth(p.references[k], q.references[k])),
  /* The papers that have one number of the court in common with one before them, while the other one differs. Each such number is asked about once, and so is each pair of numbers. One that names two cases has a question of its own. sure: the paper is of another case by its numbers, and its page asks about that anyway (otherCase). → [{ paper, first: the paper before it, key, values, what, here, there, same, sure }] */
  oddIn = (x, papers) => {
    const { torn, of, one } = casesOf({ ...x, said: {} }),
      asks = [];
    papers
      .filter(p => !torn(p.group))
      .forEach((paper, i, l) => {
        if (asks.some(a => bothIn(a.paper, paper))) return;
        const main =
            of(paper.group) && l.slice(0, i).find(q => twoCases(x, paper.group, q.group) && !one(q.group, paper.group)),
          other = main && relate(x, paper.group, main.group),
          [key] = (other && COURT.find(([, what]) => what === other.what)) || [];
        if (key) {
          const values = [paper, main].map(p => p.references[key]);
          return void asks.push({ ...other, key, values, first: main, paper });
        }
        for (const first of l.slice(0, i)) {
          /* “The same case” is that of the first paper. A paper of that case is compared with none of another one, which has a question of its own. */
          if (!of(paper.group) && of(first.group)) continue;
          const o = relate(x, paper.group, first.group)?.odd;
          if (o && !asks.some(a => !a.sure && a.key === o.key && inBoth(a.values.flat(), o.values[0])))
            return void asks.push({ ...o, first, paper });
        }
      });
    return asks;
  };
/* A person said already that a paper with this very number is of the first case. Then the number is one of that case, and what it stands on is not asked about again. o: one of oddIn. */
const answered = (x, papers, o) =>
  papers.some(p => x.said?.[p.group] === 'same' && inBoth(p.references[o.key], o.values[0]));
/* A paper that is of another case than the first one, or that may be. → { sure, what, here, there, first: the paper it differs from, via: the paper of the other case that it goes with, odd: they have one number of the court in common, same, and another one differs, torn: a paper of the second case, where this one names both or, bare, none, by: the numbers that tie it to each of the two } or null */
export function otherCase(x, group) {
  const papers = papersOf(x),
    i = papers.findIndex(p => p.group === group);
  if (i < 1) return null;
  const { of, one, set, all, loose, torn, bare, by } = casesOf(x),
    old = papers.slice(0, i).map(q => [q, relate(x, group, q.group)]),
    out = ([q, o]) => ({ what: '', here: '', there: '', ...o, first: q }),
    mates = set(group).filter(g => g !== group),
    two = torn(group)?.map(g => papers.find(p => p.group === g));
  if (two) {
    /* A person can say that it is of neither, and that settles it. */
    const sure = x.said?.[group] === 'other';
    return { what: '', here: '', there: '', sure, first: two[0], torn: two[1], bare: bare(group), by: by(group) };
  }
  if (of(group)) {
    const direct =
        old.find(([q, o]) => o?.sure && !one(q.group, group)) ||
        old.flatMap(([q, o]) => (o?.odd && !one(q.group, group) ? [[q, { ...o.odd, sure: true }]] : []))[0],
      /* The paper it goes with, best one that names another case itself. */
      via = papers.filter(p => mates.includes(p.group)),
      shown = via.find(p => papers.some(q => !one(q.group, group) && relate(x, p.group, q.group)?.sure)) || via[0];
    if (direct) return out(direct);
    /* No number ties it to a paper of that case. Its charges do. */
    const like = !shown && papers.find(p => p.group !== group && all(group).includes(p.group));
    return { ...out([papers[0]]), sure: true, ...(shown && { via: shown }), ...(like && { via: like, like: true }) };
  }
  if (x.said?.[group] === 'same') return null;
  const odd = oddIn(x, papers).find(o => o.paper === papers[i] && !o.sure && !answered(x, papers, o));
  if (odd) return { ...out([odd.first, odd]), odd: true };
  /* Two complaints have a number of the police in common, and so have papers of two cases: perhaps two defendants after one incident. */
  const tie = (g, h) => (g === h ? 0 : relate(x, g, h)?.tied || 0),
    pair =
      isComplaint(group) &&
      old.find(
        ([p]) =>
          isComplaint(p.group) &&
          mates.includes(p.group) &&
          tie(group, p.group) < 3 &&
          papers.some(q =>
            papers.some(
              r => relate(x, q.group, r.group)?.sure && [q, r].every(s => tie(group, s.group) && tie(p.group, s.group)),
            ),
          ),
      );
  if (pair) return { ...out([pair[0]]), sure: false, both: true };
  /* A person said that another paper is of this case, and its numbers name another case than this one. */
  const against = papers.find(
    p => p.group !== group && x.said?.[p.group] === 'same' && relate(x, group, p.group)?.sure,
  );
  if (
    against &&
    !casesOf({ ...x, said: Object.fromEntries(Object.entries(x.said).filter(([, w]) => w !== 'same')) })
      .set(group)
      .includes(papers[0].group)
  )
    return { ...out([against, relate(x, group, against.group)]), sure: false };
  /* A number that ties the paper to one before it answers the question that a missing number leaves open. */
  if (papers.slice(0, i).some(p => mates.includes(p.group))) return null;
  /* Or a page of printed text without any number, in a file where the first paper has one. Or the other way round, where that one only names the number of another filing. */
  const lacks = (g, h) => bare(g) && !bare(h);
  if (
    loose(group) ||
    lacks(group, papers[0].group) ||
    (x.bared?.includes(papers[0].group) && lacks(papers[0].group, group))
  )
    return { ...out([papers[0]]), sure: false, none: true };
  /* A later paper that a number ties to one before this asks nothing itself, so what differs between the two is asked here. */
  const later = papers
      .slice(i + 1)
      .filter(q => papers.slice(0, i).some(p => set(q.group).includes(p.group)))
      .map(q => [q, relate(x, group, q.group)]),
    doubt =
      [...old, ...later].find(([, o]) => o && !o.sure && !o.none && !o.tied) ||
      (old.every(([, o]) => o?.none) ? old[0] : null);
  return doubt ? out(doubt) : null;
}
/* Whether two papers are of one case, with what a person said. */
export const oneCase = (x, g, h) => casesOf(x).one(g, h);
/* Another number of the incident on a paper that has a number of the court in common with one before it, while no number of the court differs. The charges are listed once all the same. It is said once, where the number first stands. → { here, there, first, by: what they have in common } or null */
export function otherIncident(x, group) {
  const papers = papersOf(x),
    i = papers.findIndex(p => p.group === group),
    me = papers[i]?.references || {},
    /* PA26-0791001 and 26-791001 can be one number. */
    bare = v => v.replace(/^[A-Z]+/, '').replace(/^(20)?(\d\d)0*/, '$2'),
    mine = plain(me.incident);
  if (i < 1 || papers.slice(0, i).some(p => inBoth(p.references.incident, me.incident))) return null;
  for (const first of papers.slice(0, i)) {
    const o = relate(x, group, first.group),
      { references: r } = first,
      theirs = plain(r.incident),
      by = COURT.filter(([k]) => inBoth(me[k], r[k])).map(([, what]) => what);
    if (
      o?.tied !== 3 ||
      o.odd ||
      !theirs.length ||
      inBoth(r.complaint, me.incident) ||
      inBoth(r.incident, me.complaint)
    )
      continue;
    if (
      mine.some(v =>
        theirs.some(w => bare(v) === bare(w) || (poorIn(x, group, first.group)('incident', v, w) && off(v, w) < 3)),
      )
    )
      continue;
    return { here: me.incident.join(', '), there: r.incident.join(', '), first, by };
  }
  return null;
}
/* Whether the charges that are to go into one case stand on papers of two cases. What a person said about a paper goes before its numbers. charges: [{ group, evidence }]
   → null, { torn: a paper that names two cases, and nobody has said which one it is of }, or { first, later: the two papers, what, here, there: the number that differs and as the later and the first one have it, same (oddIn), sure: false where one number agrees and nobody has said what the other one means, ask: the page where a person can say that it is the same case } */
export function twoIn(x, charges) {
  const papers = papersOf(x),
    said = x.said || {},
    { one, of } = casesOf(x),
    kept = papers.filter(p => charges.some(r => r.group === p.group)),
    torn = kept.find(p => said[p.group] !== 'other' && otherCase(x, p.group)?.torn),
    asks = oddIn(x, papers).filter(o => said[o.paper.group] !== 'same' && !answered(x, papers, o)),
    found = [];
  if (torn) return { torn };
  kept.forEach((later, i) => {
    for (const first of kept.slice(0, i)) {
      const o = relate(x, later.group, first.group),
        two = !one(later.group, first.group),
        /* Nobody has said yet that it is one case all the same. */
        open =
          o?.odd &&
          asks.find(
            a =>
              [later, first].some(p => p === a.paper || bothIn(p, a.paper)) ||
              (a.key === o.odd.key && inBoth(a.values[0], o.odd.values.flat())),
          )?.paper;
      if (!two && !open) continue;
      const { what = '', here, there, same } = o?.odd || (o?.what && o) || {},
        /* Where a person can say so: on the page of the paper that is compared with the first case. */
        ask = two
          ? [later, first].find((p, n, l) => of(p.group) && !of(l[1 - n].group))
          : (o => o?.odd || o?.sure)(otherCase(x, open.group)) && open;
      found.push({ first, later, what, here, there, same, sure: two, ask: ask ? ask.pages[0] : null });
    }
  });
  /* Two pages that are no two papers here: two complaints that the reader took for one, or a page without a list from which a person entered a charge. */
  const pages = pagesOf(charges).map(n => x.pages[n - 1]),
    listed = g => papers.some(p => p.group === g),
    vouched = p =>
      papers.some(q => said[q.group] === 'same' && COURT.some(([k]) => inBoth(q.references[k], p.references?.[k]))),
    at = p => ({ group: p.group, name: paperName(p.group), pages: [p.page] });
  pages.forEach((later, i) => {
    for (const first of pages.slice(0, i)) {
      if (later.group !== first.group && listed(later.group) && listed(first.group)) continue;
      const o = pagesDiffer(x, later.page, first.page, poorOn(x, later.page, first.page));
      if (o?.sure && !vouched(later) && !vouched(first)) found.push({ ...o, first: at(first), later: at(later) });
    }
  });
  const rank = o => (o.sure ? 0 : 2) + (o.what ? 0 : 1);
  return found.sort((a, b) => rank(a) - rank(b))[0] || null;
}
/* Two complaints can come one after the other without a printed page number. The reader then takes them for one paper, and only the numbers on the pages tell them apart. */
const pagesDiffer = (x, p, q, poor) => {
    const [a, b] = [p, q].map(n => x.pages[n - 1]),
      o = p === q ? null : differ(a.references, b.references, poor, isComplaint(a.group));
    return o?.none || o?.tied ? null : o;
  },
  /* Whether one of two numbers on two pages may have been misread. */
  poorOn = (x, p, q) => (key, v, w) =>
    [
      [p, v],
      [q, w],
    ].some(([n, u]) => x.pages[n - 1].method !== 'pdf_text' && !printed(x, key, u)),
  pagesOf = charges => [...new Set(charges.map(r => r.evidence.page))].sort((a, b) => a - b);
/* The papers that some charges stand on, each with the numbers that it prints. A page that surely names another case than the rest of its paper stands for itself, and so does one that is of no paper: a person can enter a charge there. → [{ group, name, pages, references }] */
export function standOn(x, charges) {
  const papers = papersOf(x),
    at = g => papers.findIndex(p => p.group === g) + 1 || papers.length + 1;
  return [...new Set(charges.map(r => r.group))]
    .sort((g, h) => at(g) - at(h))
    .flatMap(group => {
      const paper = papers.find(p => p.group === group),
        own = pagesOf(charges.filter(r => r.group === group)),
        other = (n, m) => pagesDiffer(x, n, m, poorOn(x, n, m))?.sure;
      return paper && !own.some(n => [...paper.pages, ...own].some(m => other(n, m)))
        ? [paper]
        : own.map(n => {
            const { group: g, references = {} } = x.pages[n - 1];
            return { group, name: paperName(g), pages: [n], references };
          });
    });
}
/* Another printed page of the same total, with other charges on it, is the next sheet and no copy. */
const nextSheet = (x, p, q) => {
  const [a, b] = [p, q].map(n => x.pages[n - 1]),
    numbers = o =>
      x.charges
        .filter(r => r.evidence.page === o.page)
        .map(numberOf)
        .join();
  return (
    !!a.printed_total &&
    a.printed_total === b.printed_total &&
    a.printed_page !== b.printed_page &&
    numbers(a) !== numbers(b)
  );
};
export function otherPage(x, n) {
  const here = x.pages[n - 1],
    poor = x.charges.some(r => r.evidence.page === n && scan(r));
  for (const p of x.pages.slice(0, n - 1)) {
    if (!here.group || p.group !== here.group || !p.row_ids.length) continue;
    const o = pagesDiffer(x, n, p.page);
    if (o) return { ...o, sure: o.sure && !poor, first: { name: paperName(p.group), pages: [p.page] } };
  }
  return null;
}

/* ---- the papers of a document ---- */
/* Where a paper comes in the list of those that are compared. */
function orderOf(x, group) {
  return (RANK.indexOf(kindIn(group)) + 1 || RANK.length + 1) * 1000 + x.groups.findIndex(g => g.group === group);
}
export function papersOf(x) {
  return x.groups
    .map(g => ({
      group: g.group,
      name: paperName(g.group),
      pages: x.pages.filter(p => p.group === g.group && p.row_ids.length).map(p => p.page),
      rows: x.charges.filter(r => r.group === g.group),
      references: g.references || {},
      at: orderOf(x, g.group),
    }))
    .sort((a, b) => a.at - b.at);
}
/* The paper whose numbers the counts keep: the first one that still has a charge. A charge of another paper gets none. */
export const givesNumbers = (x, charges) => papersOf(x).find(p => charges.some(r => r.group === p.group))?.group;
/* Whether one of two lists only says again what the other one says, in any order: a new notice after a charge was withdrawn. A single line more on the next sheet is one more count. */
const again = (a, b) => {
  const [few, many] = a.length < b.length ? [a, [...b]] : [b, [...a]];
  return (
    (few.length > 1 || many.length === 1) &&
    few.every(r => {
      const i = many.findIndex(q => sameCharge(q, r));
      return i >= 0 && many.splice(i, 1).length > 0;
    })
  );
};
/* A notice with a heading of its own whose few lines all stand on the one before it. */
const shorter = (p, q, a, b) =>
  [p, q].every(y => plain(y.references?.docket).length && plain(y.references?.otn).length) &&
  b.length < a.length &&
  b.every(r => a.some(q => sameCharge(q, r)));
/* The reader takes every page of these for a paper of its own. A list that goes on over two sheets is one paper, and two lines on it are two counts. → { group: the group of its first sheet } */
const SHEETS = ['notice', 'summons', 'warrant', 'charge_attachment', 'bail_bond'];
function sheetsOf(x) {
  const lead = {},
    rows = p => x.charges.filter(r => r.evidence.page === p.page && r.group === p.group);
  let last = null;
  for (const p of x.pages) {
    const listed = p.group && p.row_ids.length > 0;
    if (
      listed &&
      last &&
      last.group !== p.group &&
      last.page === p.page - 1 &&
      SHEETS.includes(kindIn(p.group)) &&
      kindIn(last.group) === kindIn(p.group) &&
      !crossed(x, last.group, p.group)
    ) {
      const [a, b] = [rows(last), rows(p)],
        /* The same list once more, not its next sheet. */
        anew = again(a, b) || shorter(last, p, a, b),
        counted = last.printed_page && p.printed_page && last.printed_total === p.printed_total;
      if (counted ? p.printed_page === last.printed_page + 1 : !anew) lead[p.group] = lead[last.group] || last.group;
    }
    last = listed ? p : null;
  }
  /* The sheets of one complaint or information in another order, or with a number that a scan misread: other pages of the same total, and no charge number twice. */
  const has = l => l.every(Boolean),
    none = (l, m) => has(l) && has(m) && !l.some(v => m.includes(v)),
    seen = [];
  for (const { group } of x.groups) {
    if (!isNumbered(group) && kindIn(group) !== 'information') continue;
    const pages = x.pages.filter(p => p.group === group && p.row_ids.length),
      me = {
        group,
        groups: [group],
        at: pages.map(p => p.printed_page),
        total: pages.map(p => p.printed_total || 0),
        numbers: x.charges.filter(r => r.group === group).map(numberOf),
      },
      first = seen.find(
        q =>
          kindIn(q.group) === kindIn(group) &&
          (l => l.some(o => o && (o.tied || (!o.sure && !o.none))) && !l.some(o => o?.sure))(
            q.groups.map(g => relate(x, group, g)),
          ) &&
          has(me.total) &&
          new Set([...q.total, ...me.total]).size === 1 &&
          none(q.at, me.at) &&
          none(q.numbers, me.numbers),
      );
    /* The sheets of one paper are kept together. A page that one of them has already begins another copy. */
    if (first) {
      lead[group] = first.group;
      first.groups.push(group);
      for (const k of ['at', 'total', 'numbers']) first[k].push(...me[k]);
    } else seen.push(me);
  }
  return g => lead[g] || g;
}
/* The first sheet of the paper that a group belongs to. */
export const leadOf = (x, group) => sheetsOf(x)(group);
const wordy = r => words(r).join(),
  /* Whether the words of a line can tell which of several charges it is. Two lines of one paper with the very same words are told apart by their order alone. An attempt or a conspiracy has nothing but its words. */
  telling = (r, lines) => alone(r) || !lines.some(o => o.id !== r.id && wordy(o) === wordy(r));
/* Of several that fit, the one with the same number on the same kind of paper, then the same day, then the closest words, then, where the section and the subsection leave it open, as many of them, then the first. seen(q): the rows that a charge was found in. */
const closest = (l, r, seen = q => [q], tells = true) => {
  const score = q => [
    kindIn(q.group) === kindIn(r.group) && !!numberOf(r) && numberOf(q) === numberOf(r) ? 1 : 0,
    sameDay(seen(q), r),
    Math.max(...seen(q).map(f => shared(f, r))),
    /* “Robbery” is in “Robbery of Motor Vehicle” too. */
    tells && (alone(r) || !sameSection(q, r) || !sameSub(q, r))
      ? -Math.min(...seen(q).map(f => Math.abs(words(f).length - words(r).length)))
      : 0,
  ];
  return l
    .map(q => [q, score(q)])
    .reduce((best, now) => {
      const i = best[1].findIndex((v, k) => v !== now[1][k]);
      return i >= 0 && now[1][i] > best[1][i] ? now : best;
    })[0];
};
/* The rows with the words of the offense alone. The reader can add the outcome to them, as the last column of a docket sheet (printed.mjs, outcomeOf). */
const plainly = (x, facts) => ({
  ...x,
  charges: x.charges.map(r => ({ ...r, description: (facts.rows[r.id] || r).description ?? r.description })),
});
const sameLaw = (a, b) => titleOf(a) === titleOf(b) && sameSection(a, b) && stageOf(a) === stageOf(b),
  /* Two counts of the same offense: not under another subsection, and also where a scan misread the section of one. */
  likeCount = (a, b) => (sameLaw(a, b) && openSub(a, b)) || sameCharge(a, b),
  /* One sign of the subsection differs, and a scan can have misread it. */
  maybeLike = (a, b) => sameLaw(a, b) && (scan(a) || scan(b)) && off(subOf(a), subOf(b)) < 2;
/* → { row: { to: [the rows it repeats], copy, or, strange } }. copy: the same page of the same paper once more. or: the other charges that the line could just as well stand for. strange: the line has another act, another day or another person, so a person looks at it (evidence.mjs). x.facts: what the pages print around each row (printed.mjs); without it, only what the rows themselves say. x.own: lines that a person listed as charges of their own. They stay, and later papers are compared with them too. */
export function foldsOf(given) {
  const facts = given.facts || factsOf(given),
    x = plainly(given, facts),
    lone = new Set(given.own || []),
    same = {},
    pool = [],
    paper = sheetsOf(x),
    { one } = casesOf(x),
    proof = evidenceIn(x.charges, facts, one, units, likeCount, maybeLike),
    /* Every row that a charge was found in. A notice may have the words that a poor scan of the complaint lacks, and the docket sheet is then known by them. */
    seen = new Map(),
    /* Of these, the ones that say something about the charge. A line that could stand for another one just as well does not. */
    kept = new Map(),
    /* not: the paper whose lines are looked at. Two counts that one line of an earlier paper holds are two lines there, and the first of them says nothing against the second. */
    sure = (id, not = null) => {
      const key = id + '/' + (not || '');
      if (!kept.has(key))
        kept.set(
          key,
          seen.get(id).filter(q => !same[q.id]?.or && (!not || paper(q.group) !== not)),
        );
      return kept.get(key);
    },
    /* The same without the lines that tell of something else. What only such a line shares with the charge is no proof that the next one is of it. */
    firm = l => (l.some(q => same[q.id]?.strange) ? l.filter(q => !same[q.id]?.strange) : l),
    joins = (r, to) => {
      to.forEach(id => seen.get(id).push(r));
      kept.clear();
    },
    lists = r => (pool.push(r), seen.set(r.id, [r])),
    /* Whether a line has a number of its own on its paper. */
    counted = (r, rows) =>
      (l =>
        l.length > 0 &&
        !rows.some(q => q !== r && !same[q.id]?.copy && proof.fact(q).numbers.some(n => l.includes(n))))(
        proof.fact(r).numbers,
      ),
    papers = papersOf(x)
      .filter(p => paper(p.group) === p.group)
      .map(p => ({ group: p.group, rows: x.charges.filter(r => paper(r.group) === p.group) }));
  for (const { group, rows } of papers) {
    const own = [];
    for (const r of rows) {
      const twin =
        numberOf(r) &&
        own.find(
          q =>
            q.group === r.group &&
            q.evidence.page !== r.evidence.page &&
            numberOf(q) === numberOf(r) &&
            sameCharge(q, r) &&
            !pagesDiffer(x, q.evidence.page, r.evidence.page)?.sure &&
            !nextSheet(x, q.evidence.page, r.evidence.page),
        );
      if (twin) same[r.id] = { to: [twin.id], copy: true };
      else own.push(r);
    }
    /* What each charge that is already listed can still take in from this paper: one line for each of its counts. */
    const room = new Map(pool.filter(r => one(r.group, group)).map(r => [r, units(r)]));
    let open = own.filter(r => !lone.has(r.id));
    /* The other charges of the case that a line of this offense could stand for. Without a subsection it can be any of the section, and then its words say which. */
    const rivals = (p, r) =>
        [...room.keys()]
          .filter(
            q => q !== p && sameLaw(q, p) && (openSub(q, p) || (openSub(q, r) && openSub(p, r))) && sameSection(q, r),
          )
          .map(q => sure(q.id, group)),
      /* Only what a line was joined to since then has to be worked out again. */
      told = new Map(),
      proofOf = (p, r) => {
        const key = p.id + '/' + r.id;
        if (!told.has(key)) told.set(key, proof.of(sure(p.id, group), r, rivals(p, r)));
        return told.get(key);
      },
      /* The charge waits for another line of this paper: that one has its number, with another grade or no subsection, and this line has another number. Or the act of this line names another charge that is still free. */
      near = (q, o) => sameLaw(q, o) && openSub(q, o),
      held = new Map(),
      holds = p => {
        if (!held.has(p))
          held.set(
            p,
            own.filter(o => near(p, o) && (e => e.label > 0 && e.act >= 0)(proofOf(p, o))),
          );
        return held.get(p);
      },
      /* The number of this charge stands at another line, which tells of something else, and nothing but the day brings this one here. */
      ousted = (p, r) =>
        (e => e.label < 0 && e.act <= 0)(proofOf(p, r)) &&
        own.some(o => o !== r && near(p, o) && (e => e.label > 0 && e.strange)(proofOf(p, o))),
      waits = (p, r) => {
        const e = proofOf(p, r);
        return (
          e.act <= 0 &&
          ((e.label < 0 && holds(p).some(o => o !== r && open.includes(o))) ||
            /* Another line of the paper has the day of this charge, and this one tells of something else that no charge has. */
            (e.strange &&
              ![...room].some(([q, n]) => n > 0 && q !== p && near(q, r) && proofOf(q, r).day > 0) &&
              open.some(o => o !== r && near(p, o) && (a => a.day > 0 && a.act >= 0 && !a.strange)(proofOf(p, o)))) ||
            (e.act < 0 && [...room].some(([q, n]) => n > 0 && q !== p && near(q, r) && proofOf(q, r).act > 0)) ||
            (e.label <= 0 &&
              e.day < 0 &&
              [...room].some(([q, n]) => n > 0 && q !== p && near(q, r) && proofOf(q, r).day > 0)))
        );
      };
    /* What stands in the row itself goes before what only another paper says about it. */
    const vague = new Set();
    for (const [fits, own] of STEPS.flatMap(f => [
      [f, true],
      [f, false],
    ])) {
      /* The line that most speaks for goes first, so one more count does not take the place of another. */
      for (;;) {
        const fit = p => r => own ? fits(p, r) : seen.get(p.id).some(f => fits(f, r)),
          free = (r, not = []) =>
            [...room.keys()]
              .filter(p => room.get(p) > 0 && !not.includes(p.id) && fit(p)(r))
              .map(p => [p, proofOf(p, r)])
              .filter(([p, e]) => !apart(e) && !waits(p, r))
              .sort(([, a], [, b]) => order(a, b)),
          first = open
            .map(r => [r, free(r)])
            .filter(([, l]) => l.length)
            .sort(([, a], [, b]) => order(a[0][1], b[0][1]))[0];
        if (!first) break;
        const [r] = first,
          to = [],
          or = new Set();
        let n = units(r),
          strange = true;
        for (let l = first[1]; n > 0 && l.length; l = free(r, to)) {
          const e = l[0][1],
            even = l.filter(([, o]) => !order(e, o)).map(([p]) => p),
            p = closest(even, r, q => seen.get(q.id), telling(r, rows)),
            take = Math.min(n, room.get(p));
          room.set(p, room.get(p) - take);
          n -= take;
          to.push(p.id);
          strange =
            strange &&
            (ousted(p, r) || proof.of(firm(sure(p.id, group)), r, rivals(p, r).map(firm), sure(p.id, group)).strange);
          if (e.act >= 1 && e.label < 0 && proof.turn(r)) told.clear(), held.clear();
          /* Nothing on the paper says which of them it is, or the number and the day name two. One that another line of this paper took could be it as well. */
          const others = [...room.keys()].filter(
            q =>
              q !== p &&
              fit(q)(r) &&
              (known(e)
                ? doubted(e, proofOf(q, r))
                : (vague.has(q) || l.some(([o]) => o === q)) && rival(e, proofOf(q, r))),
          );
          if (others.length) {
            others.forEach(q => or.add(q.id));
            vague.add(p);
          }
        }
        to.forEach(id => or.delete(id));
        same[r.id] = { to, ...(or.size && { or: [...or] }), ...(strange && { strange }) };
        joins(r, to);
        open = open.filter(q => q !== r);
      }
    }
    /* The same act, with the number or the day beside it: one count, whatever became of its subsection. A person sees that the two papers differ. */
    for (const r of [...open]) {
      const p = [...room.keys()].find(q => {
        const e = proofOf(q, r);
        return (
          room.get(q) > 0 &&
          e.act > 0 &&
          e.label >= 0 &&
          e.label + e.day > 0 &&
          titleOf(q) === titleOf(r) &&
          sameSection(q, r) &&
          (openSub(q, r) || within(q, r) || within(r, q)) &&
          stageOf(q) === stageOf(r)
        );
      });
      if (!p) continue;
      room.set(p, 0);
      same[r.id] = { to: [p.id] };
      joins(r, [p.id]);
      open = open.filter(q => q !== r);
    }
    for (const r of open) {
      /* A line with a number that no other line of this paper has is one more count, and a person decides on it. Without one, more lines of the very same charge than the first paper has counts are one charge, and the quantity is what differs (besideOf). Not where the line has a number of its own, as on a second complaint, or another day than the line before it: that is one more charge, and a person decides on it. */
      const p =
        !isNumbered(group) &&
        !counted(r, rows) &&
        [...room.keys()].findLast(
          q =>
            /* Or the same as a line of this paper that is in it already, as with a second line of another grade. */
            (sameOffense(q, r) || seen.get(q.id).some(f => paper(f.group) === group && sameOffense(f, r))) &&
            /* A second conspiracy on this paper is one more line of the first only if it is to commit the same offense. */
            (!alone(r) || seen.get(q.id).every(f => paper(f.group) !== group || sameBehind(f, r))) &&
            sameDay(
              seen.get(q.id).filter(f => paper(f.group) === group),
              r,
            ) >= 0,
        );
      if (p) {
        same[r.id] = { to: [p.id] };
        joins(r, [p.id]);
      } else lists(r);
    }
    /* Two counts on this paper that nothing before had are two charges. */
    own.filter(r => lone.has(r.id)).forEach(lists);
  }
  /* Once more, now with the words that later papers gave: a poor scan of the complaint may hold a section alone, the docket sheet a misread section with its words, and only the notice both. Two charges that one paper prints beside each other stay two. */
  for (const r of [...pool].reverse()) {
    if (lone.has(r.id)) continue;
    const mine = seen.get(r.id),
      /* As above, the other charges say whether an act speaks for this one. */
      said = q => {
        const others = pool.filter(
          o =>
            o !== q &&
            o !== r &&
            !same[o.id] &&
            one(o.group, r.group) &&
            sameLaw(o, q) &&
            openSub(o, q) &&
            sameSection(o, r),
        );
        return mine.map(b => {
          const [l, more] = [sure(q.id), others.map(o => sure(o.id))];
          return { ...proof.of(l, b, more), strange: proof.of(firm(l), b, more.map(firm), l).strange };
        });
      },
      p = pool.find(
        q =>
          q !== r &&
          !same[q.id] &&
          pool.indexOf(q) < pool.indexOf(r) &&
          paper(q.group) !== paper(r.group) &&
          one(q.group, r.group) &&
          !seen.get(q.id).some(a => mine.some(b => paper(a.group) === paper(b.group))) &&
          STEPS.some(fits => seen.get(q.id).some(a => mine.some(b => fits(a, b)))) &&
          !said(q).some(apart),
      );
    if (!p) continue;
    /* As above (ousted): the number of the charge stands at another line of that paper, and only the day brings this one here. */
    const told = said(p),
      other = pool.some(
        o =>
          o !== r &&
          !same[o.id] &&
          mine.some(b => b.group === o.group) &&
          sameLaw(p, o) &&
          openSub(p, o) &&
          proof.of(sure(p.id), o).label > 0,
      ),
      strange = told.some(e => e.strange) || (other && told.every(e => e.act <= 0 && e.label < 0));
    for (const s of Object.values(same)) if (s.to.includes(r.id)) s.to = s.to.map(t => (t === r.id ? p.id : t));
    same[r.id] = { to: [p.id], ...(strange && { strange }) };
    joins(r, [p.id]);
    mine.filter(b => b !== r).forEach(b => joins(b, [p.id]));
  }
  /* “New count 2 replaces count 1.” Where the two are one charge, the new one is listed, with its number. It can take the place of several: “Counts 1 and 2 are replaced by count 3.” */
  const told = countsTold({ ...x, facts }),
    turns = told.flatMap(({ rows, now }) => rows.flatMap(p => now.map(q => [p, q]))),
    lead = id => paper(x.charges.find(r => r.id === id).group),
    /* A line “1-2” gives way only where the new count took the place of both, and a line “1” with the quantity 2 only where the new paper has no other line for it. Otherwise the other count would go with it. */
    whole = (old, id) =>
      (facts.rows[old]?.numbers || []).every(n =>
        told.some(o => o.number === n && o.rows.includes(old) && o.now.includes(id)),
      ) &&
      !x.charges.some(r => r.id !== id && lead(r.id) === lead(id) && same[r.id]?.to.includes(old) && !same[r.id].copy);
  /* Like lines are paired in their order. “Count 3 is withdrawn. New count 5 replaces count 4” says which of two like counts became count 5. */
  for (const { rows, now } of told) {
    if (rows.length !== 1 || now.length !== 1 || same[rows[0]] || same[now[0]]?.or) continue;
    const [old] = rows,
      as = same[now[0]]?.to[0] || now[0],
      was = x.charges.find(r => r.id === old),
      like = x.charges.find(
        r =>
          r.group === was.group &&
          sameOffense(r, was) &&
          same[r.id]?.to.join() === as &&
          !same[r.id].or &&
          !same[r.id].copy &&
          /* Not where the new one took the place of both. */
          !told.some(o => o.rows.includes(r.id) && o.now.includes(now[0])),
      );
    if (!like) continue;
    same[old] = same[like.id];
    delete same[like.id];
  }
  for (const [old, id] of turns) {
    const s = same[id],
      all = (s?.or || []).every(o => turns.some(([p, q]) => p === o && q === id));
    if (s?.to.join() !== old || !all || s.copy || same[old] || lone.has(old) || !whole(old, id)) continue;
    const turned = l => l && [...new Set(l.map(t => (t === old ? id : t)))];
    delete same[id];
    for (const o of Object.values(same)) Object.assign(o, { to: turned(o.to), ...(o.or && { or: turned(o.or) }) });
    const { or: _, ...rest } = s;
    same[old] = { ...rest, to: [id] };
  }
  /* A page that is there twice repeats the first one, whatever that one repeats (review.mjs, repeatsNow). */
  return same;
}

/* ---- what a sentence says of a count by its number: “Count 1 is withdrawn.” ---- */
/* The paper that a page without charges goes with: the one that has a number of the court in common with it, or the one before it. */
const paperAt = (x, n) => {
  const p = x.pages[n - 1],
    court = ['docket', 'otn'],
    { one } = casesOf(x);
  if (p.group) return p.group;
  if (court.some(k => plain(p.references?.[k]).length))
    return x.groups.find(g => court.some(k => plain(g.references?.[k]).some(v => plain(p.references?.[k]).includes(v))))
      ?.group;
  return x.groups.every(g => one(x.groups[0].group, g.group))
    ? (x.pages.slice(0, n).findLast(q => q.group) || x.groups[0])?.group
    : undefined;
};
/* The lines that such a sentence can speak of. The police and the district court number the offenses, and an information numbers its counts anew, so only papers of one of the two kinds are looked at, and only those of the same case.
   A line of the same paper goes before one of another. Not so where that paper gave the number anew: “Count 1 is withdrawn. Former count 2 is now count 1.” An amended paper often does not say that it did. Where it has a count 1 itself and the paper before it has another one, the name of the offense tells which of them is meant, or nothing does. → [{ page, group, text, number, rows: the lines with that number, now: those with the number that took its place }] */
function countsTold(x) {
  if (!x.facts?.says?.length) return [];
  const paper = sheetsOf(x),
    { one } = casesOf(x),
    early = g => FIRST.includes(kindIn(g)),
    docket = g => /docket/.test(g),
    some = (...l) => l.find(o => o.length) || [];
  return x.facts.says.flatMap(({ page, numbers, by, old, first, text }) => {
    const group = paperAt(x, page),
      anew = n => old || x.facts.notes[page]?.moved.some(([, now]) => now === n),
      amended = x.facts.undoes?.[page]?.some(t => /amend|supersed/i.test(t)),
      /* “New count 3 replaces count 2 of the complaint.” The new one stands on a paper of the kind that says so. */
      having = (n, before = first) =>
        x.charges.filter(
          r =>
            group &&
            early(r.group) === (before || early(group)) &&
            (r.group === group || one(r.group, group)) &&
            x.facts.rows[r.id]?.numbers.includes(n),
        ),
      own = r => paper(r.group) === paper(group),
      like = r => docket(r.group) === docket(group),
      named = r => !!r.description && plain([text])[0].includes(plain([r.description])[0]),
      meant = n => {
        const all = anew(n) ? having(n).filter(r => !own(r)) : having(n),
          l = some(all.filter(named), all);
        return amended ? some(l.filter(like), l) : some(l.filter(own), l.filter(like), l);
      },
      ids = l => l.map(r => r.id);
    return numbers.map(n => {
      const now = by[n] ? having(by[n], false) : [];
      return {
        page,
        group,
        text,
        number: n,
        rows: ids(meant(n)),
        now: ids(some(now.filter(own), now.filter(like), now)),
      };
    });
  });
}
/* The same for the charges as they are listed now. same: the repeats (review.mjs, repeatsNow). → { rows: { a listed charge: [{ group, name, page, row: the line with that number, text, numbers: those of this charge that the sentence names, stays: those of them whose new count is a count of this charge too }] }, lost: { page: [the sentences that are of no charge for certain] } } */
export function toldOf(x, same) {
  const out = { rows: {}, lost: {} },
    all = countsTold(x).map(o => ({
      ...o,
      ends: [...new Set(o.rows.flatMap(id => [...(same[id]?.to || [id]), ...(same[id]?.or || [])]))],
    }));
  for (const { page, group, text, number, rows, now, ends } of all) {
    if (ends.length !== 1) {
      /* A number that no line has, beside one that has its charge, is no charge here. */
      if (!ends.length && all.some(o => o.page === page && o.text === text && o.ends.length)) continue;
      const l = (out.lost[page] ||= []);
      if (!l.includes(text)) l.push(text);
      continue;
    }
    const l = (out.rows[ends[0]] ||= []),
      had = l.find(o => o.page === page && o.text === text),
      stays = now.some(id => (same[id]?.to || [id]).includes(ends[0])) ? [number] : [];
    if (had) had.numbers.push(number), had.stays.push(...stays);
    else l.push({ group, name: paperName(group), page, row: rows[0], text, numbers: [number], stays });
  }
  return out;
}

/* Whether a sentence says that a charge took the place of another count: “New count 4 replaces count 3.” Then it is a count of its own beside every other one. A docket sheet can list it, and the amended paper with the sentence then only repeats that line: with the very same number, or as the only one of the two counts that is of this charge. */
export const isNewCount = (x, same, id) => {
  const at = q => x.charges.find(r => r.id === q),
    early = q => FIRST.includes(kindIn(at(q).group)),
    of = q => x.facts.rows[q]?.numbers || [],
    alike = q => early(q) === early(id) && of(q).some(n => of(id).includes(n)),
    is = q => q === id || !!same[q]?.to.includes(id);
  return countsTold(x).some(
    o => o.rows.length > 0 && o.now.some(q => q === id || (is(q) && (alike(q) || (!same[q].or && !o.rows.some(is))))),
  );
};
/* Whether a charge that is listed on a later paper took the place of a count of the first one, or of another paper that is given. */
export const tookPlace = (x, same, id, first = papersOf(x)[0]?.group) =>
  countsTold(x).some(
    o =>
      o.now.includes(id) &&
      o.rows.some(old => same[old]?.to.includes(id) && leadOf(x, x.charges.find(r => r.id === old).group) === first),
  );
/* Then its own number is the number of the case, unless another charge of that paper has it. first: the paper that gives the numbers (givesNumbers). */
export const keepsNumber = (x, same, id, first) => {
  const of = r => x.facts?.rows[r.id]?.numbers || [],
    own = of({ id });
  return (
    tookPlace(x, same, id, first) &&
    !x.charges.some(r => r.id !== id && !same[r.id] && leadOf(x, r.group) === first && of(r).some(n => own.includes(n)))
  );
};

/* ---- the same question while a person checks ---- */
/* From here on a row is { id, group, values }, with the values as they stand now. same: the repeats as they stand now, each to the row that is listed (review.mjs, repeatsNow). */
const takenOf = (x, paper, same, group, id) =>
  x.charges
    .filter(r => paper(r.group) === paper(group) && same[r.id]?.to.includes(id) && !same[r.id].copy)
    .reduce((n, r) => n + units(r), 0);
/* What the act, the number and the day say about a line and a listed charge (evidence.mjs), as both were read. As in foldsOf, the other lines of the same paper say nothing: they are what is to be told apart. */
const proofNow = (x, same) => {
  const proof = evidenceIn(x.charges, x.facts || factsOf(x), casesOf(x).one, units, likeCount, maybeLike),
    paper = sheetsOf(x),
    row = id => x.charges.find(r => r.id === id),
    /* strict: without the lines that tell of something else (foldsOf, firm). */
    seen = (p, r, strict = false) =>
      [
        row(p.id),
        ...x.charges.filter(
          q =>
            same[q.id]?.to.includes(p.id) &&
            !same[q.id].or &&
            !(strict && same[q.id].strange) &&
            !same[q.id].copy &&
            paper(q.group) !== paper(r.group),
        ),
      ].filter(Boolean),
    ask = (l, r, strict = false) =>
      l.map(p => [
        p,
        proof.of(
          seen(p, r, strict),
          r,
          l.filter(q => q !== p).map(q => seen(q, r, strict)),
          strict ? seen(p, r) : [],
        ),
      ]);
  return (l, w) => {
    const r = row(w.id);
    if (!r) return l.map(p => [p, { act: 0, label: 0, day: 0 }]);
    /* The acts of a paper can say that its numbers are others than before (foldsOf, turn). */
    for (const q of x.charges)
      if (q.id !== r.id && paper(q.group) === paper(r.group) && same[q.id]?.to.length === 1 && !same[q.id].or) {
        const like = l.filter(p => sameLaw(p.values, q));
        for (const [p, e] of like.length > 1 ? ask(like, q) : [])
          if (p.id === same[q.id].to[0] && e.act >= 1 && e.label < 0) proof.turn(q);
      }
    const strict = new Map(ask(l, r, true));
    return ask(l, r)
      .map(([p, e]) => [p, { ...e, strange: strict.get(p).strange }])
      .sort(([, a], [, b]) => order(a, b));
  };
};
/* → whether p stands on an earlier paper of the same case than w */
const beforeIn = (x, paper) => {
  const { one } = casesOf(x);
  return (p, w) =>
    orderOf(x, p.group) < orderOf(x, w.group) && paper(p.group) !== paper(w.group) && one(p.group, w.group);
};
/* The listed rows of the earlier papers of the case that say the same as w. */
const likeNow = (x, w, rows) => {
  const before = beforeIn(x, sheetsOf(x));
  return rows.filter(p => (sameOffense(p.values, w.values) || named(p.values, w.values)) && before(p, w));
};
/* The listed row that a row of a later paper repeats, now that one of the two was corrected. The paper that comes first keeps the charge, and only as many lines go into it as it has counts. → { id, strange } (foldsOf), or null */
export function sameNow(x, same, w, rows) {
  const paper = sheetsOf(x),
    l = proofNow(x, same)(likeNow(x, w, rows), w).filter(
      ([p, e]) => !apart(e) && units(p.values) - takenOf(x, paper, same, w.group, p.id) >= units(w.values),
    );
  if (!l.length) return null;
  const { id } = closest(
    l.filter(([, e]) => !order(l[0][1], e)).map(([p]) => ({ ...p.values, id: p.id, group: p.group })),
    { ...w.values, group: w.group },
    undefined,
    telling(
      { ...w.values, id: w.id },
      x.charges.filter(r => paper(r.group) === paper(w.group)),
    ),
  );
  return { id, strange: !!l.find(([p]) => p.id === id)[1].strange };
}
/* The other listed charges that a line could stand for just as well, as they stand now: the same question as in foldsOf (or). to: the one that it goes to. */
export function orNow(x, same, w, to, rows) {
  const paper = sheetsOf(x),
    proof = proofNow(x, same),
    /* sure: the paper names one, by the act or the number, and the others only stay where the day names them. */
    ties = (v, own) => {
      const l = proof(likeNow(x, v, rows), v),
        e = l.find(([p]) => p.id === own)?.[1];
      if (!e) return { sure: false, others: [] };
      return {
        sure: known(e),
        others: l
          .filter(([p, o]) => p.id !== own && (known(e) ? doubted(e, o) : !apart(o) && rival(e, o)))
          .map(([p]) => p),
      };
    },
    /* The counts of a charge that lines of this paper surely stand for. */
    held = id =>
      x.charges
        .filter(
          r =>
            r.id !== w.id &&
            paper(r.group) === paper(w.group) &&
            same[r.id]?.to.includes(id) &&
            !same[r.id].copy &&
            !ties({ id: r.id, group: r.group, values: r }, id).others.length,
        )
        .reduce((n, r) => n + units(r), 0),
    { sure, others } = ties(w, to);
  return others.filter(p => sure || units(p.values) > held(p.id)).map(p => p.id);
}
/* The lines that a correction gave to a charge and that it has no count for any more. */
export function overIn(x, same, id, values) {
  if (!Object.values(same).some(s => s.by === 'check' && s.to.includes(id))) return [];
  const paper = sheetsOf(x),
    lines = x.charges.filter(r => same[r.id]?.to.includes(id) && !same[r.id].copy),
    out = [];
  for (const g of new Set(lines.map(r => paper(r.group)))) {
    const l = lines.filter(r => paper(r.group) === g);
    let n = l.reduce((m, r) => m + units(r), 0) - units(values);
    for (const r of [...l].reverse())
      if (n > 0 && same[r.id].by === 'check') {
        out.push(r.id);
        n -= units(r);
      }
  }
  return out;
}
/* The same line of a page that is in the file twice, now that one of the two was corrected. → the id of the first one, or null */
export function twinNow(x, w, rows) {
  const pageOf = r => x.charges.find(q => q.id === r.id)?.evidence.page,
    n = numberOf(w.values),
    first =
      n &&
      rows.find(
        p =>
          p.group === w.group &&
          pageOf(p) < pageOf(w) &&
          numberOf(p.values) === n &&
          sameOffense(p.values, w.values) &&
          !pagesDiffer(x, pageOf(p), pageOf(w))?.sure &&
          !nextSheet(x, pageOf(p), pageOf(w)),
      );
  return first ? first.id : null;
}
/* A charge that is listed on its own and is much like one of an earlier paper: another subsection, an attempt at it, a section that a scan may have misread, or one line more of the very same offense. Only a person can say whether the two are one. → { row: the one it is like, others: those that it is like just as much, exact, again: that paper's line for it was already found } or null */
export function nearOf(x, same, w, rows) {
  const paper = sheetsOf(x),
    before = beforeIn(x, paper),
    old = rows.filter(p => p.id !== w.id && before(p, w)),
    free = old.filter(p => !takenOf(x, paper, same, w.group, p.id)),
    proof = proofNow(x, same),
    /* The one that most speaks for, and the others for which as much does. */
    very = l => {
      const all = proof(
        l.filter(p => sameOffense(p.values, w.values)),
        w,
      );
      return all.filter(([, e]) => !order(all[0][1], e)).map(([p]) => p);
    },
    [found, ...others] = [free, old].map(very).find(l => l.length) || [];
  if (found) return { row: found, others, exact: true, again: !free.includes(found) };
  const r = w.values,
    section = (a, b) => titleOf(a) === titleOf(b) && sameSection(a, b) && (!alone(a) || !alone(b) || sameBehind(a, b)),
    /* An attempt or a conspiracy, by its section on one paper and by its mark on the other. Half of the words of the offense behind it are enough to ask. */
    begunLike = (a, b) =>
      !!stageOf(a) && stageOf(a) === stageOf(b) && (alone(a) || alone(b)) && shared(a, b, behindIn) >= 0.5,
    spoken = (a, b) => shared(a, b) >= 0.6 && words(a).some(y => y.length > 4),
    find = f => free.find(p => f(p.values)),
    like =
      find(p => section(p, r) && stageOf(p) === stageOf(r) && openGrade(p, r)) ||
      find(p => section(p, r) && openGrade(p, r)) ||
      find(p => begunLike(p, r) && openGrade(p, r)) ||
      find(p => spoken(p, r) && openGrade(p, r)) ||
      find(p => section(p, r) || spoken(p, r));
  return like ? { row: like, others: [], exact: false, again: false } : null;
}
/* Whether a row that was taken for a repeat still is one after the other row was corrected. first: the listed row now. was: the same row as it was read. w: the repeat. beside: the other rows that repeat the listed one, which may be what ties the two together. */
export function stillSame(first, was, w, beside = []) {
  /* The same line of a second copy of the paper is misread or misprinted the same way. */
  if (
    was &&
    isNumbered(w.group) &&
    numberOf(w.values) &&
    numberOf(w.values) === numberOf(was) &&
    sameCharge(was, w.values)
  )
    return true;
  /* It had said the very same, and a person made another offense of the listed one. To give the offense behind a § 903 is no other offense: the app asks for it. */
  if (
    was &&
    sameOffense(was, w.values) &&
    !(cited(first, w.values) && sameSub(first, w.values)) &&
    !(alone(was) && begun(first, w.values))
  )
    return false;
  const tied = [first],
    rest = [...beside];
  for (let i = 0; i < rest.length; )
    if (tied.some(t => sameCharge(t, rest[i]))) {
      tied.push(...rest.splice(i, 1));
      i = 0;
    } else i++;
  return tied.some(t => sameCharge(t, w.values));
}

/* ---- what the other papers say about one charge ---- */
/* values: the row as it stands now. siblings: the other listed rows of the same offense and the same case, as they stand now, out: skipped. A quantity is compared for all of them together, and said at the last of them on the same paper.
   vague: the lines that can be this charge or another one, because their paper does not say which, each with its day, its outcome and the others.
   → [{ group, name, pages, section, grade, subsection, description, form, dates, dispositions, vague, copies, listed, lines, mine, more }]. Only what differs or says more is given. */
export function besideOf(x, same, id, values, siblings = [], last = true) {
  const at = r => r.evidence.page,
    paper = sheetsOf(x),
    rows = x.charges.filter(r => same[r.id]?.to.includes(id)),
    fact = r => x.facts?.rows[r.id] || {},
    dayIn = r => r.offense_date || fact(r).day,
    /* The reader takes only the first line of an outcome that goes on in the next one. */
    endIn = r =>
      r.disposition && !tight(fact(r).outcome).startsWith(tight(r.disposition)) ? r.disposition : fact(r).outcome,
    wordsIn = r => fact(r).description ?? r.description,
    /* Which of two like charges a line stands for is open. It matters where the lines say different things, or where there are fewer lines than charges. */
    either = r => (same[r.id]?.or ? [...same[r.id].to, ...same[r.id].or] : []),
    openIn = group => x.charges.filter(r => r.group === group && either(r).includes(id)),
    alike = (l, f) => new Set(l.map(f)).size < 2 && l.length >= new Set(l.flatMap(either)).size,
    all = [{ id, values }, ...siblings],
    /* At the last of several counts also the papers that have a line only for one of the others. */
    mineToo = r =>
      either(r).includes(id) || !!same[r.id]?.to.some(t => t === id || (last && all.some(a => a.id === t))),
    groups = [...new Set(x.charges.filter(mineToo).map(r => r.group))],
    sum = l => l.reduce((n, a) => n + (a.values.counts || (a.out ? 1 : 0)), 0),
    unique = l => [...new Set(l.filter(Boolean))];
  /* A scan read one figure differently, and another paper agrees with what stands here. */
  const slip = (r, f, near) =>
    scan(r) &&
    near(tight(r[f]), tight(values[f])) &&
    rows.some(q => q.group !== r.group && tight(q[f]) === tight(values[f]));
  /* The first line before this one that has an act for the same number, where the two differ in one word alone. */
  const otherWord = r => {
    const l = [x.charges.find(q => q.id === id), ...rows],
      q = l
        .slice(0, l.indexOf(r))
        .find(q => q && fact(q).words?.length && fact(q).numbers.some(n => fact(r).numbers.includes(n)));
    if (!q || at(q) === at(r) || same[r.id].strange) return null;
    const less = (a, b) => a.filter(w => !b.includes(w)),
      [here, there] = [less(fact(r).words, fact(q).words), less(fact(q).words, fact(r).words)],
      /* As the paper writes it, with its capitals. */
      asIn = (o, w) => new RegExp(`\\b${w}\\b`, 'i').exec((fact(o).lines || []).join(' '))?.[0] || w;
    return here.length === 1 && there.length === 1 && fact(r).words.length > 2
      ? { word: asIn(r, here[0]), page: at(q), other: asIn(q, there[0]) }
      : null;
  };
  /* The two courts number the charges apart, and a docket sheet numbers its own lines. */
  const early = g => FIRST.includes(kindIn(g)),
    { group: here } = x.charges.find(r => r.id === id) || {},
    taken = x.charges.filter(r => !same[r.id] && early(r.group) === early(here)).flatMap(r => fact(r).numbers || []),
    strays = r => {
      const l = fact(r).numbers || [];
      return (
        !!here &&
        !scan(r) &&
        (isNumbered(r.group) || ['information', 'charge_list'].includes(kindIn(r.group))) &&
        l.length > 0 &&
        early(r.group) === early(here) &&
        !x.facts.notes[at(r)] &&
        !x.facts.says?.some(o => o.numbers.some(n => l.includes(n))) &&
        !l.some(n => taken.includes(n))
      );
    };
  return groups
    .map((group, i) => {
      const l = rows.filter(r => r.group === group),
        open = openIn(group),
        /* What a line says of this charge, and of no other. */
        said = f => unique(l.filter(r => !either(r).length || alike(open, f)).map(f)),
        own = l.filter(r => !same[r.id].copy),
        first = x.charges.find(r => r.id === id),
        /* Every line of this paper for the same offense, also one that a person listed on its own. */
        every = x.charges.filter(
          r =>
            paper(r.group) === paper(group) &&
            !same[r.id]?.copy &&
            all.some(a => a.id === r.id || same[r.id]?.to.includes(a.id)),
        ),
        /* A skipped count can be one that the other paper has as well, or not. Only what differs either way is said, and only what goes in is counted. */
        mine = sum(all.filter(a => !a.out || a.id === id)),
        known = every.every(r => r.counts),
        total = known ? every.reduce((n, r) => n + r.counts, 0) : every.length,
        /* A number is missing in that list. A line that was not read may be the one that seems to lack. */
        gap = x.groups.find(g => g.group === group)?.flags?.includes('sequence_gap'),
        /* A paper without quantities says something only where it has more lines than there are counts. */
        says = known ? !(gap && total < mine) : total > 1 && total > mine,
        differs = total > sum(all) ? total - sum(all) : total < mine ? total - mine : 0,
        once = !groups.slice(i + 1).some(g => paper(g) === paper(group));
      return {
        group,
        name: paperName(group),
        pages: [...new Set((l.length ? l : every).map(at))],
        rows: l,
        /* An attempt has a section of its own on a docket sheet, so there the two cannot be the same. */
        section: unique(
          l
            .filter(r => !alone(r) && !alone(values) && !slip(r, 'section', misread) && !longer(r, values))
            .map(r => r.section),
        ).filter(s => sectionOf({ ...values, section: s }) !== sectionOf(values)),
        grade: unique(l.map(r => r.grade)).filter(g => gradeOf(g) !== gradeOf(values.grade)),
        /* A subsection that a scan left without a meaning helps nobody. */
        subsection: unique(
          l.filter(r => !garbled(r) && alone(r) === alone(values)).map(r => (r.subsection || '').replace(MARKS, '')),
        ).filter(s => subOf({ subsection: s }) !== subOf(values)),
        /* The words of the other paper, where this one has none. */
        description: values.description ? [] : unique(l.map(wordsIn)).slice(0, 1),
        /* An attempt there, and the finished offense here, or the other way round. '' stands for the finished one. */
        form: [...new Set(l.filter(r => !garbled(r)).map(stageOf))]
          .filter(s => s !== '?' && s !== stageOf(values))
          .map(s => FORMS[s] || ''),
        dates: said(dayIn),
        dispositions: said(endIn),
        /* The lines behind these words. */
        ends: l
          .filter(r => endIn(r) && (!either(r).length || alike(open, endIn)))
          .map(r => ({ row: r.id, page: at(r), outcome: endIn(r) })),
        vague: open
          .filter(r => (endIn(r) && !alike(open, endIn)) || (dayIn(r) && !alike(open, dayIn)))
          .map(r => ({
            row: r.id,
            page: at(r),
            outcome: alike(open, endIn) ? null : endIn(r) || null,
            day: alike(open, dayIn) ? null : dayIn(r) || null,
            others: either(r).filter(t => t !== id),
          })),
        /* Two papers print the same act for this count but for one word: “red” and “green.” */
        acts: own.flatMap(r => otherWord(r) || []),
        /* A number of its own that no listed charge has, where no sentence speaks of it. */
        numbers: own.filter(strays).map(r => ({ page: at(r), number: r.number })),
        /* The same page once more, with another quantity on it. */
        copies: unique(l.filter(r => same[r.id].copy).map(r => r.counts)).filter(n => n !== first?.counts),
        listed: total,
        /* One line for each count, or a quantity in one line. */
        lines: isListed(group) || !known,
        mine,
        several: siblings.length > 0,
        more: last && once && (own.length || !l.length) && says ? differs : 0,
      };
    })
    .filter(b => b.rows.length || b.more || b.vague.length);
}
/* The other rows of the same offense in the same case. */
export function siblingsOf(x, a, rows) {
  const { one } = casesOf(x);
  return rows.filter(b => a.id !== b.id && exact(a.values, b.values) && one(a.group, b.group));
}
/* ---- an attempt, a solicitation or a conspiracy that is charged by its own section ---- */
export const FORMS = { A: 'Attempt', S: 'Solicitation', C: 'Conspiracy' };
/* 18 Pa.C.S. §§ 901 to 903 have no figures of their own: they come from the offense behind them, which the page gives in words alone. rows: the other charges of the document as they stand, { id, values }. → { form, behind } or null. behind: the ones whose words the row repeats. A person says which one it is. */
export function behindOf(values, rows) {
  if (!alone(values)) return null;
  const once = new Set(),
    behind = rows.filter(({ values: v }) => {
      const k = [titleOf(v), sectionOf(v), subOf(v)].join('/');
      if (alone(v) || !sectionOf(v) || shared(v, values) < 0.5 || once.has(k)) return false;
      return once.add(k);
    });
  return { form: FORMS[stageOf(values)], behind: behind.slice(0, 3) };
}
