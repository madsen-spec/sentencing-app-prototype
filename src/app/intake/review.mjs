/* The attorney's check of what was read, page by page. The reading stays as it came. What a person changes, checks, leaves out or adds stands beside it, in the form that the reader itself verifies (pa-charge-review/1). No screen here. */
export const FIELDS = [
  'number',
  'counts',
  'grade',
  'title',
  'section',
  'subsection',
  'description',
  'original_number',
  'inchoate',
  'offense_date',
  'disposition',
];
/* A row can go into a case only with these. The reader never fills one in by itself, and neither does the app. */
export const NEEDED = ['number', 'counts', 'title', 'section', 'grade', 'description'];
const EMPTY = Object.fromEntries(FIELDS.map(f => [f, null]));

export const begin = extraction => ({
  pages: [],
  areas: [],
  entries: extraction.charges.map(r => ({
    id: r.id,
    page: r.evidence.page,
    group: r.group,
    kind: r.kind,
    added: false,
    status: 'pending',
    note: '',
    values: Object.fromEntries(FIELDS.map(f => [f, r[f] ?? null])),
  })),
});
export const rowOf = (x, id) => x.charges.find(r => r.id === id) || null;
export const entriesOn = (review, page) => review.entries.filter(e => e.page === page);
export const areasOn = (x, page) =>
  x.candidates.map((value, index) => ({ value, index })).filter(c => c.value.evidence.page === page);
export const lacks = e => NEEDED.filter(f => e.values[f] === null || e.values[f] === '');
/* A row that a person added and has not filled in. */
export const blank = e => FIELDS.every(f => e.values[f] === null || e.values[f] === '');
/* The fields of one row that no longer say what was read. */
export const changed = (x, e) => {
  const r = e.added ? EMPTY : rowOf(x, e.id) || EMPTY;
  return FIELDS.filter(f => (r[f] ?? null) !== e.values[f]);
};

/* The same for a row that was entered by hand in the place of one that was read. Its quantity is the person's own, so it is no correction. */
export const changedBy = (read, e) => FIELDS.filter(f => f !== 'counts' && (read[f] ?? null) !== (e.values[f] ?? null));

/* The row as the reader will hand it on: a quantity that a person entered is theirs, not a printed one (reviewed.py). */
export const asItStands = (x, e) => {
  const r = (!e.added && rowOf(x, e.id)) || EMPTY,
    own = (r.counts ?? null) !== e.values.counts;
  return {
    ...e.values,
    provisional: !!r.provisional,
    quantity_basis: e.values.counts === null ? null : own ? 'reviewer_entered' : r.quantity_basis,
  };
};

/* A page that was finished opens again as soon as something on it changes. */
const reopen = (review, page) => ({ ...review, pages: review.pages.filter(p => p !== page) });
const withRow = (review, id, fn) => {
  const old = review.entries.find(e => e.id === id);
  if (!old) return review;
  return { ...reopen(review, old.page), entries: review.entries.map(e => (e === old ? { ...e, ...fn(e) } : e)) };
};
/* What was typed, or nothing at all. A quantity is a whole number from 1, or not known. */
export function valueOf(field, text) {
  const s = String(text ?? '').trim();
  if (!s) return null;
  if (field !== 'counts') return s.slice(0, 5000);
  return /^[1-9]\d{0,4}$/.test(s) ? Number(s) : null;
}
export const change = (review, id, field, text) =>
  withRow(review, id, e => ({ status: 'pending', values: { ...e.values, [field]: valueOf(field, text) } }));
/* The fields of a row as they were read. */
export const reset = (review, x, id) =>
  withRow(review, id, e => {
    const r = rowOf(x, id);
    return r ? { status: 'pending', values: Object.fromEntries(FIELDS.map(f => [f, r[f] ?? null])) } : e;
  });
export const check = (review, id) => withRow(review, id, e => (lacks(e).length ? {} : { status: 'checked', note: '' }));
export const reopenRow = (review, id) => withRow(review, id, () => ({ status: 'pending' }));
/* A row that was read can only be left out with a reason, and it stays in the record. One that a person added is simply taken away. */
export function leaveOut(review, id, reason) {
  const e = review.entries.find(x => x.id === id),
    note = String(reason || '')
      .trim()
      .slice(0, 1500);
  if (!e) return review;
  if (e.added) return { ...reopen(review, e.page), entries: review.entries.filter(x => x !== e) };
  return note ? withRow(review, id, () => ({ status: 'excluded', note })) : review;
}
/* A charge that the reader missed. It joins the one list of the document, if there is one. */
export function add(review, extraction, page) {
  const n = review.entries.reduce((m, e) => Math.max(m, +(/^added-(\d+)$/.exec(e.id) || [])[1] || 0), 0) + 1,
    groups = extraction.groups.map(g => g.group),
    group = groups.length === 1 ? groups[0] : `manual:${page}`,
    entry = {
      id: `added-${n}`,
      page,
      group,
      kind: group.split(':')[0],
      added: true,
      status: 'pending',
      note: '',
      values: { ...EMPTY },
    };
  return [{ ...reopen(review, page), entries: [...review.entries, entry] }, entry.id];
}
/* A row whose quantity or whose very place in the list the reader does not vouch for: it is left out, and a new one takes its place with the same fields. The quantity stays open, so it is a person who gives it. Which one stands for which is kept beside the review (job.js), because the reader's own form has no place for it. */
export const INSTEAD = 'Entered by hand instead';
export function byHand(review, extraction, id) {
  const e = review.entries.find(x => x.id === id);
  if (!e || e.added) return [review, id];
  const [next, made] = add(leaveOut(review, id, INSTEAD), extraction, e.page);
  const own = { ...next.entries.find(x => x.id === made), values: { ...e.values, counts: null } };
  /* It stands right after the row it takes the place of, so the charges keep the order of the page. */
  return [
    { ...next, entries: next.entries.filter(x => x.id !== made).flatMap(x => (x.id === id ? [x, own] : [x])) },
    made,
  ];
}
/* What the document holds so far, without what was left out. */
export function sumOf(review) {
  const l = review.entries.filter(e => e.status !== 'excluded'),
    open = l.filter(e => e.values.counts === null);
  return { rows: l.length, counts: l.reduce((n, e) => n + (e.values.counts || 0), 0), open: open.length };
}
export function seeArea(review, extraction, index, yes) {
  const page = extraction.candidates[index].evidence.page,
    rest = review.areas.filter(i => i !== index);
  return { ...reopen(review, page), areas: yes ? [...rest, index].sort((a, b) => a - b) : rest };
}
/* What still has to be looked at before a page is done. */
export const openOn = (review, extraction, page) => ({
  rows: entriesOn(review, page).filter(e => e.status === 'pending').length,
  areas: areasOn(extraction, page).filter(a => !review.areas.includes(a.index)).length,
});
export function finishPage(review, extraction, page) {
  const { rows, areas } = openOn(review, extraction, page);
  return rows || areas || review.pages.includes(page)
    ? review
    : { ...review, pages: [...review.pages, page].sort((a, b) => a - b) };
}
export const isDone = (review, extraction) =>
  review.pages.length === extraction.page_count &&
  review.areas.length === extraction.candidates.length &&
  review.entries.every(e => e.status !== 'pending');
/* What the reader is asked to verify. */
export const finished = (review, extraction, at) => ({
  schema: 'pa-charge-review/1',
  reader_version: extraction.version,
  source_sha256: extraction.source_sha256,
  saved_at: at,
  checked_pages: review.pages,
  checked_candidates: review.areas,
  entries: review.entries,
  review_steps_complete: isDone(review, extraction),
  extraction,
});
