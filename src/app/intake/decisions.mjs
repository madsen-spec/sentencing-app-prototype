// The reader finds printed rows. Only a human picks a Colloquy catalog entry.
// No scoring or legal equivalence here. Keys are scoped to the source, group and physical page.
import { changedBy } from './review.mjs';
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

const COMPLAINT = /^complaint:[1-9][0-9]*$/,
  BY_HAND = /^manual:[1-9][0-9]*$/;
/* What keeps a whole document out, whatever a person enters. It is known as soon as the document was read, so it is said then. */
export function documentIssue(x) {
  if (x.schema !== 'pa-charge-reader/1' || x.human_verified !== false || x.version !== VERSION)
    return 'The source document needs attention.';
  if (x.status === 'unreadable')
    return 'Nothing could be read on these pages. Go back and take them again, or add the charges by hand in the case.';
  if (x.groups.length > 1)
    return 'There is more than one list of charges here. Use one complaint for one person. If a page was taken twice, go back and remove one of the two.';
  if (x.groups.length && !COMPLAINT.test(x.groups[0].group))
    return 'This is not read as a criminal complaint. Only the charges of a complaint can be added this way. Add these by hand in the case.';
  return '';
}
/* A document in which no list was found can still be entered by hand from its pages. Each such charge then belongs to its page (reviewed.py of the reader). */
const oneList = (p, original) =>
  original.groups.length
    ? p.groups.length === 1 &&
      p.groups[0].group === original.groups[0].group &&
      p.charges.every(r => r.kind === 'complaint' && r.group === p.groups[0].group)
    : !original.charges.length &&
      p.groups.every(g => BY_HAND.test(g.group)) &&
      p.charges.every(
        r => r.kind === 'manual' && r.group === `manual:${r.evidence.page}` && r.quantity_basis === 'reviewer_entered',
      );
const QUANTITY = ['printed_quantity', 'reviewer_entered', 'numbered_range'];
/* Why a row cannot go into a case as it stands. hand: entering it anew by hand solves it, because the quantity is then the person's own. */
export function rowIssue(r) {
  if (r.provisional)
    return {
      text: 'The reader is not sure that this is a charge. If the page shows one, enter it by hand.',
      hand: true,
    };
  if (text(r.inchoate) || text(r.disposition))
    return {
      text: `${
        text(r.inchoate) ? 'An attempt, a solicitation or a conspiracy' : 'A charge with a disposition'
      } cannot be added this way. Leave the row out with a reason, and add the charge by hand in the case.`,
    };
  if (r.counts != null && !QUANTITY.includes(r.quantity_basis))
    return {
      text: 'The page prints no quantity for this charge. The 1 comes from its number alone. Enter the charge by hand to give the quantity yourself.',
      hand: true,
    };
  return null;
}
export function packetIssue(p, original) {
  const all = documentIssue(original);
  if (all) return all;
  if (original.source_sha256 !== p.source_sha256 || original.page_count !== p.page_count)
    return 'The source document needs attention.';
  if (!oneList(p, original)) return 'The charges do not all belong to the one list of this complaint.';
  if (p.charges.some(r => !Number.isSafeInteger(r.counts) || r.counts <= 0))
    return 'The quantity of a row is not known. Go back and enter it from the page. Nothing is added until every row is settled.';
  const held = p.charges.find(rowIssue);
  if (held) return `Page ${held.evidence.page}, offense ${text(held.number) || '?'}: ${rowIssue(held).text}`;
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
  // must agree with its own quantity and must never overlap a second printed label.
  const used = new Set();
  for (const row of p.charges) {
    const m = /^([0-9]{1,6})(?:[-–]([0-9]{1,6}))?$/.exec(text(row.number));
    if (!m || Number(m[1]) < 1) return 'Confirm the printed offense numbers on the original.';
    const first = Number(m[1]),
      last = m[2] ? Number(m[2]) : first;
    if (m[2] && last - first + 1 !== row.counts) return 'The printed number range and quantity disagree.';
    for (let n = first; n <= last; n++) {
      if (used.has(n)) return 'Two printed offense numbers overlap. Check for a duplicated page or row.';
      used.add(n);
    }
  }
  return '';
}

// Do not drop a suffix, turn (a)(1) into (a)(11), or substitute a more serious grade.
// A text match supplies options only. A missing field never means the first option.
const norm = s => text(s).replace(/\s+/g, '');
/* The listing marks some grades with the number of a footnote, such as F-3^1. A complaint prints S for a summary offense. */
const grade = s => {
  const g = text(s)
    .replace(/\^\d+$/, '')
    .toUpperCase()
    .replace(/[\s-]/g, '');
  return /^S(UMMARY(OFFENSE)?)?$/.test(g) ? 'SUMMARY' : g;
};
function parts(value) {
  const m = norm(value).match(/^(\d+)(?:Pa\.C\.S\.|P\.S\.)§([0-9][0-9a-zA-Z.-]*)((?:\([a-zA-Z0-9.-]+\))*)$/);
  return m && [m[1], m[2], m[3]];
}
export function optionsFor(row, list) {
  const t = norm(row.title),
    s = norm(row.section),
    x = norm(row.subsection),
    g = grade(row.grade);
  if (!t || !s || !g || text(row.inchoate) || text(row.disposition) || !text(row.description)) return [];
  return list.filter(e => {
    const c = parts(e.cite);
    return !e.removed && c && t === c[0] && s === c[1] && x === c[2] && grade(e.cls) === g;
  });
}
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
const bare = s => norm(s).replace(/[()]/g, '').toUpperCase();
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
export function readyRow(row, pick, options) {
  return !!(
    pick?.ok === true &&
    validDate(pick.date) &&
    (!text(row.offense_date) || sourceDate(row.offense_date) === pick.date) &&
    options.some(e => String(e.id) === pick.choice)
  );
}
/* runtime: how the reader was run (src/reader/about.mjs), so a count never claims more than what read it. */
/* origins: { entered: read }, the rows that were entered by hand in the place of one that was read. */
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
  const batch = [];
  for (const row of p.charges) {
    const pick = choices[keyOf(row)],
      options = optionsFor(row, catalog);
    if (!readyRow(row, pick, options))
      problem('Every row requires a supported line, verified date and count confirmation.');
    const selected = options.find(e => String(e.id) === pick.choice),
      origin = origins[row.id],
      read = original.charges.find(r => r.id === (origin || row.id)),
      /* The reader calls every field of a row entered by hand a change. Only those that differ from its own reading are. */
      edits = origin && read ? changedBy(read, { values: row }) : p.review.decisions[row.id].changed_fields || [],
      from =
        manifest?.length === p.page_count ? manifest[row.evidence.page - 1] : manifest?.length === 1 && manifest[0];
    for (let i = 1; i <= row.counts; i++) {
      batch.push({
        id: selected.id,
        date: pick.date,
        source: {
          reader: VERSION,
          sha256: digest,
          group: row.group,
          page: row.evidence.page,
          row: row.id,
          number: row.number,
          unit: i,
          quantity: row.counts,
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
  return batch;
}
