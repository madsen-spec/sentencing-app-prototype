// The reader finds printed rows. A line of the catalog goes in only with the box that a human ticks for its row.
// No scoring or legal equivalence here. Keys are scoped to the source, group and physical page.
import { FIELDS, changedBy } from './review.mjs';
import { gradeOf, givesNumbers, isListed, isNumbered, kindIn, ownNumbers, paperName, twoIn } from './papers.mjs';
import { ended, outcomeIn } from './outcomes.mjs';
import { outcomeOf, outcomeWords } from './printed.mjs';
import { pagesText } from './words.mjs';

export { ended } from './outcomes.mjs';
export const VERSION = '1.8.1';
export const MAX_COUNTS = 40; // Pilot resource limit. Never truncate or approximate.
export const keyOf = r => [r.group, r.evidence.page, r.id].join('/');
const text = v => (typeof v === 'string' ? v.trim() : '');
const series = (value, size, first) =>
  Array.isArray(value) &&
  value.length === size &&
  new Set(value).size === size &&
  value.every(x => Number.isInteger(x) && x >= first && x < size + first);
const problem = message => {
  throw new Error(message);
};

export function confirmProjection(p, digest) {
  if (
    !p ||
    p.schema !== 'pa-charge-reader/1' ||
    p.version !== VERSION ||
    p.human_verified !== false ||
    !/^[a-f0-9]{64}$/.test(digest) ||
    p.source_sha256 !== digest ||
    p.review?.steps_complete !== true ||
    p.review.extraction_version !== VERSION ||
    !['review_required', 'extracted'].includes(p.status)
  )
    problem('The reader did not return a completed review of this source.');
  if (
    !Number.isSafeInteger(p.page_count) ||
    p.page_count < 1 ||
    p.page_count > 20 ||
    !Array.isArray(p.pages) ||
    p.pages.length !== p.page_count ||
    !p.pages.every((v, i) => v.page === i + 1 && Array.isArray(v.row_ids)) ||
    !series(p.review.checked_pages, p.page_count, 1) ||
    !Array.isArray(p.candidates) ||
    !series(p.review.checked_candidates, p.candidates.length, 0)
  )
    problem('Every physical page and marked area needs review.');
  if (!Array.isArray(p.charges) || p.row_count !== p.charges.length || !p.row_count)
    problem('No row is left to add. If the complaint has charges, add each one that was missed.');
  if (!Array.isArray(p.groups) || !Array.isArray(p.review.excluded_ids)) problem('Incomplete source information.');
  const seen = new Set();
  const sourceRows = p.pages.flatMap(page => page.row_ids);
  if (sourceRows.length !== p.row_count || new Set(sourceRows).size !== p.row_count)
    problem('The page and source rows do not reconcile.');
  for (const r of p.charges) {
    const n = r?.evidence?.page;
    if (
      !/^[a-zA-Z0-9_-]{1,80}$/.test(text(r.id)) ||
      seen.has(r.id) ||
      !Number.isInteger(n) ||
      !p.pages[n - 1]?.row_ids.includes(r.id) ||
      p.review.decisions?.[r.id]?.status !== 'checked' ||
      p.review.excluded_ids.includes(r.id)
    )
      problem('A source row is duplicated, unchecked or missing its page.');
    seen.add(r.id);
  }
  return p;
}

const BY_HAND = /^manual:[1-9][0-9]*$/;
/* What keeps a whole document out, whatever a person enters. It is known as soon as the document was read, so it is said then.
   Until December 28, 2026, a PDF with a second list, or with a docket sheet alone, was refused here. Since then a complaint, a hearing notice and a docket sheet can stand in one PDF, with each charge offered once (papers.mjs). Whether the pages belong to one person and one case is still for a person to say, on the last page. */
export function documentIssue(x) {
  if (x.schema !== 'pa-charge-reader/1' || x.human_verified !== false || x.version !== VERSION)
    return 'The source document needs attention.';
  if (x.status === 'unreadable')
    return 'Nothing could be read on these pages. Go back and take them again, or add the charges by hand in the case.';
  return '';
}
/* Every charge belongs to a list that the reader found, or to its page where a person entered it from a page without a list (reviewed.py of the reader). A document with one list has no other place for a charge. */
const knownLists = (p, original) => {
  const lists = new Set(original.groups.map(g => g.group)),
    byHand = r =>
      lists.size !== 1 &&
      r.kind === 'manual' &&
      r.group === `manual:${r.evidence.page}` &&
      r.quantity_basis === 'reviewer_entered';
  return (
    p.groups.every(g => lists.has(g.group) || (lists.size !== 1 && BY_HAND.test(g.group))) &&
    p.charges.every(r => (lists.has(r.group) && r.kind === kindIn(r.group)) || byHand(r))
  );
};
const QUANTITY = ['printed_quantity', 'reviewer_entered', 'numbered_range'],
  /* A docket sheet and an information print each count on a line of its own. */
  oneEach = r => isListed(r.group) && ['one_listed_row', 'numbered_count'].includes(r.quantity_basis);
const BEGUN = [
  ['attempt', /\battempt/i],
  ['solicitation', /\bsolicit/i],
  ['conspiracy', /\bconspir/i],
];
/* What the field for an attempt, a solicitation or a conspiracy says: one of the three, or nothing where it names none or more than one. */
export const formOf = row => {
  const l = BEGUN.filter(([, x]) => x.test(text(row.inchoate)));
  return l.length === 1 ? l[0][0] : '';
};
/* The words of the charge name one of the three, and no mark for it was read. “Solicitation of” is an offense of its own name. */
export const unmarked = row => {
  const m = /^\W*(?:criminal\s+)?(attempt|solicitation|conspiracy)(?:ed)?\b(?!\s+of\b)/i.exec(text(row.description));
  return !text(row.inchoate) && m ? m[1].toLowerCase() : '';
};
/* The outcome that the reading left at the end of the description, as it does with the last column of a docket sheet of the Court of Common Pleas. → { text, description: the words without it } or null */
export const endingOf = r => {
  const o = !text(r.disposition) && r.evidence && outcomeOf(r);
  return o && o.description !== r.description ? o : null;
};
/* The reader takes only the first line of a wrapped cell: “Held for” of “Held for Court.” */
export const endOf = r =>
  (text(r.disposition) && r.evidence ? outcomeOf(r).text : text(r.disposition)) || endingOf(r)?.text || '';
/* who: the page, or the row where a person wrote these words. */
export const endedAs = (words, who = 'page') => ({
  text: `The ${who} says how this charge ended: “${words}.” Skip it, or add it as an open charge.`,
  open: true,
});
const plain = v =>
  text(v)
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[.\s]+$/, '');
/* “Withdrawn” and “withdrawn.” are one word. */
export const alike = (a, b) => plain(a) === plain(b);
/* “… as condition of ARD/conviction for DUI” is the end of a name, and no outcome. */
const NAMED = /^ard\s*\/\s*conviction/i;
/* The outcome at the end of the words of a charge, where they are not the words that were read. read: the row as it was read. */
const lastWords = (row, read) => {
  const l = text(row.description).split(/\s+/).slice(-5);
  return text(row.description) === text(read?.description)
    ? ''
    : l.map((_, i) => outcomeIn(l.slice(i).join(' '))).find(w => w && !NAMED.test(w)) || '';
};
/* Whole words with one blank around each, so that a part of a word is never found. */
const spaced = v => ` ${text(v).toLowerCase().replace(/\W+/g, ' ').trim()} `;
/* The outcome at the end of a charge is still a word of the page: only the end of what was read is gone, the printed outcome still stands there whole, or the word was read and is no other outcome than the printed one. “Guilty Plea” is what is left of “Guilty Plea - Negotiated,” and “Withdrawn” of “Charge Withdrawn.” “Guilty” is not what is left of “Not Guilty.” */
const stillPrinted = (row, read, printed, last) => {
  const [now, was, end, word] = [row.description, read?.description, printed, last].map(spaced);
  return (
    was.startsWith(now) ||
    (now.endsWith(end) && end.endsWith(word)) ||
    (was.includes(word) && (!end.includes(word) || end.replace(/^ (case|charge) /, ' ').startsWith(word)))
  );
};
/* What a person wrote over the outcome that was read, in the field for it or at the end of the words of the charge. printed: the outcome that was read. '' where they wrote no other one. The field can hold only the first line of what is printed, and that is no word of theirs. */
export const writtenOver = (row, read, printed) => {
  const own = text(row.disposition),
    last = own ? '' : lastWords(row, read),
    end = own || (stillPrinted(row, read, printed, last) ? '' : last);
  /* A stroke that was read with it (“| Withdrawn”) and that they took away makes no other word. */
  return spaced(end) === spaced(printed) || (own && own === text(read?.disposition)) ? '' : end.replace(/[.\s]+$/, '');
};
/* The words of a charge without the outcome at their end, the one that was read and the one that a person wrote there. A word like that in the charge itself stays, if it was read there. */
export const withoutEnding = (row, read) => {
  const rest = d => endingOf({ ...row, description: d, disposition: null })?.description.replace(/\s+\.$/, ''),
    left = rest(row.description),
    now = left ?? row.description,
    end = lastWords({ description: now }, read),
    was = spaced(rest(read?.description) ?? read?.description);
  return end && (left === undefined || !was.includes(spaced(end)))
    ? text(now).replace(/\s+/g, ' ').slice(0, -end.length).trim()
    : now;
};
/* Why a row cannot go into a case as it stands. hand: entering it anew by hand solves it, because the quantity is then the person's own. one: the quantity is one by the number of the row alone. open: the row says how the charge ended. printed: the outcome that was read on the page. What a person wrote is no word of the page. */
export function rowIssue(r, printed = endOf(r)) {
  if (r.provisional)
    return {
      text: 'The reader is not sure that this is a charge. If the page shows one, enter it by hand.',
      hand: true,
    };
  if (text(r.inchoate) && !formOf(r))
    return {
      text: 'Write one word in the field for an attempt, a solicitation or a conspiracy, or skip this charge.',
    };
  if (ended(endOf(r))) return alike(endOf(r), printed) ? endedAs(printed) : endedAs(endOf(r), 'row');
  if (r.counts != null && !QUANTITY.includes(r.quantity_basis) && !oneEach(r))
    return {
      text: 'The page prints no quantity for this charge. The 1 comes from its number alone.',
      hand: true,
      one: true,
    };
  return null;
}
export function packetIssue(p, original) {
  const all = documentIssue(original);
  if (all) return all;
  if (original.source_sha256 !== p.source_sha256 || original.page_count !== p.page_count)
    return 'The source document needs attention.';
  if (!knownLists(p, original)) return 'The charges do not all belong to the lists that were read.';
  if (p.charges.some(r => !Number.isSafeInteger(r.counts) || r.counts <= 0))
    return 'The quantity of a charge is not known. Go back and enter it from the page. Nothing is added until every charge is settled.';
  const issueOf = r => rowIssue(r, endOf(original.charges.find(c => c.id === r.id) || {})),
    held = p.charges.find(r => issueOf(r));
  if (held)
    return `Page ${held.evidence.page}, ${
      text(held.number) ? 'offense ' + text(held.number) : text(held.description) || 'a charge'
    }: ${issueOf(held).text}`;
  const total = p.charges.reduce((n, c) => n + c.counts, 0),
    sum = f => p.groups.reduce((n, g) => n + g[f], 0);
  if (
    sum('unknown_quantity_rows') !== 0 ||
    sum('row_count') !== p.charges.length ||
    sum('represented_quantity') !== total ||
    sum('known_quantity_subtotal') !== total
  )
    return 'The quantities do not add up. Go back and compare each one with the page.';
  if (total > MAX_COUNTS) return 'More than 40 counts cannot be added at once. Nothing was added.';
  // A printed offense label can itself represent multiple units. An explicit range
  // must agree with its own quantity and must never overlap a second printed label of the same paper.
  for (const row of p.charges) {
    if (!text(row.number) && !isNumbered(row.group)) continue;
    const m = spanOf(row);
    if (!m) return 'Confirm the printed offense numbers on the original.';
    if (m.range && m.last - m.first + 1 !== row.counts) return 'The printed number range and quantity disagree.';
  }
  const [clash] = clashes(p.charges);
  if (clash)
    return `Two charges on the ${paperName(clash[0].group)} have the number ${text(
      clash[1].number,
    )}. Skip one of them, or correct its number.`;
  return '';
}
/* Why the charges do not go into one case as they stand: their papers are of two cases, or may be, and nobody has said that they are of one. The last step shows it and buildBatch holds to it. x: the reading with what a person said about its papers (review.mjs, viewOf).
   → { text, page: where it can be said that it is the same case, keep: a person can keep them together } or null */
export function caseIssue(p, x) {
  const o = twoIn(x, p.charges);
  if (!o) return null;
  if (o.torn) {
    const [page] = o.torn.pages;
    return { text: `Go back to page ${page} and say which case it is of.`, page };
  }
  const at = q => `the ${q.name} on ${pagesText(q.pages)}`,
    { first, later, what, here, there, same } = o;
  return {
    text: [
      `These charges ${o.sure ? 'are' : 'may be'} of two cases.`,
      what
        ? `The ${at(first).slice(4)} has the ${what} ${there}, and ${at(later)} has ${here}.`
        : `Some come from ${at(first)}, and some from ${at(later)}.`,
      same && `Both have the ${same.what} ${same.value}.`,
      o.ask
        ? `Skip those of one case, keep them together in this case, or go back to page ${o.ask} and say that it is the same case.`
        : 'Skip those of one case, or keep them together in this case.',
    ]
      .filter(Boolean)
      .join(' '),
    page: o.ask,
    keep: true,
  };
}
/* What the answer “Keep them together in this case” was given to: the file, the charges as they stood, and what a person had said about the case of each paper. It holds for exactly this. */
export const togetherAs = (p, digest, said = {}) =>
  JSON.stringify([
    digest,
    p.charges.map(r => [keyOf(r), ...FIELDS.map(f => r[f] ?? null)]),
    Object.entries(said).sort(([a], [b]) => (a < b ? -1 : 1)),
  ]);
const spanOf = row => {
  const m = /^([0-9]{1,6})(?:[-–]([0-9]{1,6}))?$/.exec(text(row.number));
  if (!m || Number(m[1]) < 1) return null;
  return { first: Number(m[1]), last: m[2] ? Number(m[2]) : Number(m[1]), range: !!m[2] };
};
/* The charges of one paper that share a number: [[one, the other], …]. rows: { group, number }. Charges that repeat another are not among them (papers.mjs). */
export function clashes(rows) {
  const used = new Map(),
    out = [];
  for (const row of rows) {
    const m = spanOf(row);
    if (!m || m.last - m.first > MAX_COUNTS) continue;
    for (let n = m.first; n <= m.last; n++) {
      const k = row.group + '/' + n;
      if (used.has(k)) {
        out.push([used.get(k), row]);
        break;
      }
      used.set(k, row);
    }
  }
  return out;
}

// Do not drop a suffix, turn (a)(1) into (a)(11), or substitute a more serious grade.
// A text match supplies options only. A missing field never means the first option.
const norm = s => text(s).replace(/\s+/g, '');
/* The listing marks some grades with the number of a footnote, such as F-3^1. A complaint prints S for a summary offense. */
const grade = s => {
  /* “Felony of the First Degree,” as an information writes it, is F1 (papers.mjs). */
  const said = gradeOf(s),
    g = text(s)
      .replace(/\^\d+$/, '')
      .toUpperCase()
      .replace(/[\s-]/g, '');
  return /^S(UMMARY(OFFENSE)?)?$/.test(g) ? 'SUMMARY' : /^[FM][123]?$/.test(said) ? said : g;
};
function parts(value) {
  const m = norm(value).match(/^(\d+)(?:Pa\.C\.S\.|P\.S\.)§([0-9][0-9a-zA-Z.-]*)((?:\([a-zA-Z0-9.-]+\))*)$/);
  return m && [m[1], m[2], m[3]];
}
/* A docket sheet and a hearing notice print A1 where the list has (a)(1). They never print the parentheses, so there the letters and figures alone find the lines. On a complaint the parentheses count (writtenOtherwise). Either way a person sees how the list writes the line before they confirm it. */
const unwritten = row => !!row.group && !isNumbered(row.group) && !/[()]/.test(text(row.subsection));
/* begins(line): whether the list has figures for an attempt, a solicitation or a conspiracy on this line (lines.js). Without it no such charge finds a line. The few lines that are for nothing else have their own citation, such as “§ 2502 Inchoate”. */
const ONLY = /\s+Inchoate$/;
export const onlyBegun = e => ONLY.test(e.cite);
export function optionsFor(row, list, begins = null) {
  const t = norm(row.title),
    s = norm(row.section),
    x = norm(row.subsection),
    g = grade(row.grade),
    loose = unwritten(row),
    begun = !!text(row.inchoate);
  if (!t || !s || !g || (begun && (!begins || !formOf(row))) || ended(endOf(row)) || !text(row.description)) return [];
  return list.filter(e => {
    if (begun && onlyBegun(e)) {
      const only = parts(e.cite.replace(ONLY, ''));
      return !e.removed && !!only && t === only[0] && s === only[1];
    }
    const c = parts(e.cite);
    return (
      !e.removed &&
      c &&
      t === c[0] &&
      s === c[1] &&
      (loose ? bare(x) === bare(c[2]) : x === c[2]) &&
      grade(e.cls) === g &&
      (!begun || begins(e))
    );
  });
}
/* What a row has so far. Where one line alone fits and nobody chose another, that line stands chosen. It is written down with the box, and nothing goes in without it (readyRow). doubt: something that was read speaks for another line, so a person chooses. */
export const withLine = (pick, options, doubt = false) =>
  pick?.choice || doubt || options.length !== 1 ? pick : { ...pick, choice: String(options[0].id) };
const sameSection = (row, list) => {
  const t = norm(row.title),
    s = norm(row.section);
  if (!t || !s) return [];
  return list.filter(e => {
    const c = parts(e.cite);
    return !e.removed && c && t === c[0] && s === c[1];
  });
};
/* The same letters and numbers written another way: A1, (A)(1) and (a)(1). The reader compares subsections like this too (compare.py). Such a line is never taken for the printed one. A person writes the subsection as the list does and checks the row again. */
const bare = s => norm(s).replace(/[()*]/g, '').toUpperCase();
export function writtenOtherwise(row, list) {
  const x = norm(row.subsection),
    g = grade(row.grade);
  if (!x || !g) return [];
  return [
    ...new Set(
      sameSection(row, list)
        .filter(e => grade(e.cls) === g)
        .map(e => parts(e.cite)[2])
        .filter(y => y !== x && bare(y) === bare(x)),
    ),
  ];
}
/* Every subsection and grade that the list has under the section of a row, those of the same grade first. Only to be read: they show what may have been misread. */
export function linesNear(row, list) {
  const g = grade(row.grade),
    seen = new Map();
  for (const e of sameSection(row, list)) {
    const k = norm(e.cite) + '|' + grade(e.cls);
    if (!seen.has(k)) seen.set(k, e);
  }
  const all = [...seen.values()],
    same = e => grade(e.cls) === g;
  return [...all.filter(same), ...all.filter(e => !same(e))];
}
const WORDS = ['description', 'disposition'];
/* Today where the device is. An offense that is still to come is a misread or mistyped day. */
export const dayNow = (d = new Date()) =>
  [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
export function validDate(v, today = dayNow()) {
  if (!/^\d{4}-\d\d-\d\d$/.test(v) || v < '2024-01-01' || v > today) return false;
  const d = new Date(v + 'T00:00:00Z');
  return Number.isFinite(d.valueOf()) && d.toISOString().slice(0, 10) === v;
}
/* One full day as a complaint prints it: 7/15/2026, 07/15/26, 07-15-2026, July 15, 2026 or 15 Jul. 2026. The month comes first in figures, as on the forms of the courts. Anything else, such as two days or a month alone, is no day. */
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'],
  FULL = [
    'january',
    'february',
    'march',
    'april',
    'may',
    'june',
    'july',
    'august',
    'september',
    'october',
    'november',
    'december',
  ],
  monthOf = w => {
    const m = w.toLowerCase().replace(/\.$/, ''),
      n = FULL.indexOf(m);
    return n >= 0 ? n + 1 : MONTHS.indexOf(m === 'sept' ? 'sep' : m) + 1;
  };
export function sourceDate(s) {
  const value = text(s),
    figures = /^(\d{1,2})([/.-])(\d{1,2})\2(\d{4}|\d{2})$/.exec(value),
    first = /^([a-z]+\.?) (\d{1,2})(?:st|nd|rd|th)?,? (\d{4})$/i.exec(value),
    last = /^(\d{1,2})(?:st|nd|rd|th)? ([a-z]+\.?),? (\d{4})$/i.exec(value),
    [y, m, d] = figures
      ? [figures[4], figures[1], figures[3]]
      : first
      ? [first[3], monthOf(first[1]), first[2]]
      : last
      ? [last[3], monthOf(last[2]), last[1]]
      : [],
    two = n => String(n).padStart(2, '0'),
    iso = y ? `${y.length === 2 ? '20' + y : y}-${two(m)}-${two(d)}` : value;
  return validDate(iso) ? iso : '';
}
/* Which counts of a charge a line of another paper stands for, from 1 on. The numbers of a range, “1-2”, show it. A charge with one number and a quantity shows it where that paper has one line for each count: they go in their order. null: the papers do not show it, so the line is about the whole charge. []: about a count that a person took out of the range.
   own: the numbers of the charge as they stand, was: as they were read, n: its quantity. line: the numbers of the line, all: those of every line that the paper has for this charge. */
export function countsOf({ own, was = own, n }, line, all) {
  if (own.length === n && was.length > 1) {
    const hit = line.filter(k => own.includes(k)).map(k => own.indexOf(k) + 1);
    return hit.length ? hit : line.length && line.every(k => was.includes(k)) ? [] : null;
  }
  const order = [...new Set(all)].sort((a, b) => a - b);
  return n > 1 && order.length === n && line.length ? line.map(k => order.indexOf(k) + 1) : null;
}
const each = n => Array.from({ length: n }, (_, i) => i + 1);
/* The counts that no other paper calls ended, where the papers show that some of the others ended. [] where all of them did, or none, or where it is not shown. */
export const openCounts = (contrary, n) => {
  const gone = (contrary?.by || []).flatMap(l => l.units || each(n)),
    left = each(n).filter(i => !gone.includes(i));
  return left.length < n ? left : [];
};
/* The counts of a charge that go into the case: all, or only those that no paper calls ended, where the person chose that. */
export const takenOf = (row, pick) => (pick?.open === true && pick.only) || each(row.counts || 0);
/* What the answer “It is still open” was given to, as one value: the file, the line of the charge with everything it says, and each line of another paper that says it ended, with its page and its words. The answer holds for exactly this and for nothing that was read or corrected since. contrary: job.js, contrary. */
export const boundTo = (row, digest, contrary) =>
  contrary ? JSON.stringify([digest, keyOf(row), FIELDS.map(f => row[f] ?? null), contrary]) : '';
/* Each contrary line has to be one that was read, on its page and with its words. An answer does not take the place of a source that is missing or that nobody could read. A sentence about a count can stand on another page than the line of that count. */
const areRead = (lines, x) =>
  Array.isArray(lines) &&
  lines.length > 0 &&
  lines.every(
    o =>
      ended(o.outcome) &&
      x.charges.some(
        r =>
          r.id === o.row &&
          (o.spoken
            ? x.groups.some(g => g.group === o.group) && o.page >= 1 && o.page <= x.page_count
            : r.group === o.group && r.evidence.page === o.page),
      ),
  );
/* bound: what the answer has to rest on (boundTo), where another paper says that this charge ended. A person says that it is still open, or it does not go in. */
export function readyRow(row, pick, options, bound = '') {
  return !!(
    pick?.ok === true &&
    (!bound || (pick.open === true && pick.to === bound)) &&
    validDate(pick.date) &&
    (!text(row.offense_date) || sourceDate(row.offense_date) === pick.date) &&
    options.some(e => String(e.id) === pick.choice)
  );
}
/* The first thing that a charge still needs: 'ends' (the answer whether it is still open), 'none' (the list has no line for it), 'line', 'day' or 'box'. '' exactly where readyRow is true. */
export function lackOf(row, pick, options, bound = '') {
  if (bound && !(pick?.open === true && pick.to === bound)) return 'ends';
  if (!options.length) return 'none';
  if (!options.some(e => String(e.id) === pick?.choice)) return 'line';
  if (!validDate(text(row.offense_date) ? sourceDate(row.offense_date) : pick.date)) return 'day';
  return readyRow(row, pick, options, bound) ? '' : 'box';
}
/* What stays with a charge that goes in as an open one although a page says that it ended: where the page says so, its words for it, the answer of the person and the day. The words are those of the page, and none where a person said that they were misread or wrote others. Nothing here says that a paper is an older version of another: that is another matter than what a court did with a charge. either: the line can stand for another charge just as well. */
const traceOf = ({ group, page, row, outcome, either, misread }, on) => ({
  group,
  page,
  row,
  words: misread ? '' : outcomeWords(outcome),
  ...(either && { either }),
  answer: 'open',
  on,
});
const sameAs = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null),
  AT = ['page', 'line_start', 'line_end', 'box'];
/* Whether what comes back from the reader is what a person checked, row by row, and what was read, page by page. Its lists are only those that still have a charge, so each is compared with the one of the same name. places: the other lines for each charge, as printedOn gives them. */
const agrees = (p, { extraction: x, entries, checked_pages: pages }, places) => {
  const entry = id => entries.find(e => e.id === id);
  return (
    (!pages || series(pages, p.page_count, 1)) &&
    (!entries || entries.filter(e => e.status === 'checked').length === p.charges.length) &&
    p.charges.every(r => {
      const read = x.charges.find(y => y.id === r.id),
        e = entries && entry(r.id);
      return (
        (!read || AT.every(k => sameAs(read.evidence[k], r.evidence[k]))) &&
        (!entries ||
          (e?.status === 'checked' &&
            !read === !!e.added &&
            e.group === r.group &&
            e.page === r.evidence.page &&
            FIELDS.every(f => sameAs(e.values[f], r[f])))) &&
        (places[r.id]?.also || []).every(o =>
          x.charges.some(
            q =>
              q.id === o.row &&
              q.group === o.group &&
              q.evidence.page === o.page &&
              entries &&
              entry(q.id)?.status === 'excluded',
          ),
        )
      );
    }) &&
    p.pages.every((v, i) => v.references === undefined || sameAs(v.references, x.pages[i].references)) &&
    p.groups.every(g => {
      const read = x.groups.find(y => y.group === g.group);
      return !read || g.references === undefined || sameAs(g.references, read.references);
    })
  );
};
/* runtime: how the reader was run (src/reader/about.mjs), so a count never claims more than what read it. */
/* ends: { row: what other papers print as its end, as job.contrary() gives it }. An answer to them is in choices: open, to (boundTo) and on, the day it was given. only: the open counts, where the person leaves the others out (openCounts). */
/* opened: { row: { group, page, row, outcome, on } }, the charges whose own line prints an outcome and that a person added as open ones, with the day (job.js, openedBy). */
/* places: { row: { also, days } }, where else the same charge is printed and which pages print a day for it, each with the counts that it is about (job.js, printedOn). The case keeps the places without a docket number, a tracking number or a name. */
/* noted: { page: the numbers of another case that it only mentions } (printed.mjs, notedIn). The check and the last step do not count them, so they do not count here either. */
/* said: what a person said about the case of each paper. together: { to, on }, the answer that charges of two cases stay together, what it was given to (togetherAs) and the day. */
/* origins: { entered: read }, the rows that were entered by hand in the place of one that was read. */
/* numbered: the rows of a later paper that took the place of a count of the paper that gives the numbers, and keep their own number (papers.mjs, keepsNumber). */
/* manifest: which photo or file each page came from (queue.js), so a second import of the same photos is known even when they were cut or turned otherwise. */
export function buildBatch({
  projection: p,
  review,
  digest,
  choices,
  identity,
  counsel,
  catalog,
  runtime,
  manifest,
  origins = {},
  ends = {},
  opened = {},
  begins = null,
  places = {},
  said = {},
  noted = {},
  together = null,
  numbered = [],
}) {
  confirmProjection(p, digest);
  const original = review?.extraction;
  if (
    !original ||
    review.schema !== 'pa-charge-review/1' ||
    review.source_sha256 !== digest ||
    review.reader_version !== VERSION ||
    review.review_steps_complete !== true ||
    identity !== true ||
    counsel !== true
  )
    problem('Confirm the person, the case and the attorney’s review first.');
  const issue = packetIssue(p, original);
  if (issue) problem(issue);
  const two = caseIssue(p, { ...ownNumbers(original, noted), said }),
    kept = !!two?.keep && !!together && together.to === togetherAs(p, digest, said) && validDate(together.on);
  if (two && !kept) problem(two.text);
  const batch = [],
    first = givesNumbers(original, p.charges);
  for (const row of p.charges) {
    const pick = choices[keyOf(row)],
      options = optionsFor(row, catalog, begins),
      contrary = ends[row.id],
      bound = boundTo(row, digest, contrary),
      own = opened[row.id];
    if (bound && pick?.open !== true)
      problem('Another page says how a charge ended. Say that it is still open, or skip it.');
    /* Also where nothing says so any more: then the answer was given to something that has changed. */
    if (pick?.open === true && (pick.to !== bound || !validDate(pick.on)))
      problem(
        'What the pages say about a charge has changed since you answered that it is still open. Read it and answer again.',
      );
    if (pick?.open && pick.only && pick.only.join() !== openCounts(contrary, row.counts).join())
      problem('The counts of a charge that are still open have changed. Read what the pages say and answer again.');
    if ((bound && !areRead(contrary.by, original)) || (own && !(areRead([own], original) && validDate(own.on))))
      problem('The page that says how a charge ended was not read. Nothing was added.');
    if (!readyRow(row, pick, options, bound))
      problem('Every charge requires a supported line, verified date and count confirmation.');
    const selected = options.find(e => String(e.id) === pick.choice),
      origin = origins[row.id],
      read = original.charges.find(r => r.id === (origin || row.id)),
      /* The reader calls every field of a row entered by hand a change. Only those that differ from its own reading are. */
      edits = origin && read ? changedBy(read, { values: row }) : p.review.decisions[row.id].changed_fields || [],
      from =
        manifest?.length === p.page_count ? manifest[row.evidence.page - 1] : manifest?.length === 1 && manifest[0],
      { also = [], days = [] } = places[row.id] || {};
    for (const i of takenOf(row, pick)) {
      /* Each count keeps only the lines that are about it. */
      const mine = l => l.filter(o => !o.units || o.units.includes(i)),
        said = bound ? mine(contrary.by) : [],
        lines = mine(also),
        /* A day that no page prints for this count was entered by a person, in the last step or in the field of the row, and then no page is named. */
        dayPage = mine(days).find(d => d.day === pick.date)?.page;
      batch.push({
        id: selected.id,
        date: pick.date,
        /* The figures of the line step down for it. A line that is for nothing else needs no step. */
        ...(formOf(row) && !onlyBegun(selected) && { begun: true }),
        source: {
          reader: VERSION,
          sha256: digest,
          group: row.group,
          page: row.evidence.page,
          row: row.id,
          number: row.number,
          unit: i,
          quantity: row.counts,
          /* Found on another paper than the one that gives the numbers, so its own number is no number of the case. Not so a count that took the place of one there. */
          ...(first && row.group !== first && !numbered.includes(row.id) && { apart: true }),
          ...(formOf(row) && { form: formOf(row) }),
          ...(lines.length && {
            also: lines.map(({ group, page, row, number, either }) => ({
              group,
              page,
              row,
              number,
              ...(either && { either }),
            })),
          }),
          ...(dayPage && { dayFrom: { page: dayPage } }),
          ...(kept && { cases: { answer: 'kept together', on: together.on } }),
          ...((own || said.length > 0) && {
            contrary: [...(own ? [traceOf(own, own.on)] : []), ...said.map(o => traceOf(o, pick.on))],
          }),
          ...(runtime && { runtime }),
          ...(from && {
            from: from.from,
            ...(from.sha256 !== digest && { original: from.sha256 }),
          }),
          /* What a person changed, with the first reading beside it. Free text stays out: it could name somebody. */
          ...(origin && read && { given: true }),
          ...(!read
            ? { byHand: true }
            : edits.length && {
                edited: Object.fromEntries(edits.map(f => [f, WORDS.includes(f) ? true : read[f] ?? null])),
              }),
        },
      });
    }
  }
  if (!agrees(p, review, places))
    problem('What was checked and what was read do not fit together. Nothing was added. Read the pages again.');
  return batch;
}
