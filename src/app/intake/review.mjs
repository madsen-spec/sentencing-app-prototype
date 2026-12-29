/* The attorney's check of what was read, page by page. The reading stays as it came. What a person changes, checks, skips or adds stands beside it, in the form that the reader itself verifies (pa-charge-review/1). No screen here. */
import { foldsOf, isNumbered, oneCase, otherCase, sameCharge, sameNow, stillSame, twinNow } from './papers.mjs';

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
/* A hearing notice and a docket sheet give a charge no number of the charging paper, so none is asked for there. */
export const neededIn = group => (isNumbered(group) ? NEEDED : NEEDED.filter(f => f !== 'number'));
/* The reader's own form asks for a note beside every row that stays out. Nobody is asked for one: these say who decided. */
export const SKIPPED = 'Skipped by the person who checked the pages',
  REPEATS = 'The same charge as ';
const EMPTY = Object.fromEntries(FIELDS.map(f => [f, null]));

/* same: the rows that repeat a charge of another paper or page (papers.mjs). They wait for nobody, and each can be listed on its own. { row: { to, copy, by } }, by: 'check' where a correction showed it, 'join' where a person said it.
   own: the rows that a person listed on their own. said: what a person said about the case of a paper. instead: { read: entered }, the rows that were entered by hand in the place of one that was read. The reader's own form has no place for any of these, so they stay beside it. */
export function begin(extraction) {
  const same = foldsOf(extraction),
    ends = repeatsNow({ same });
  return {
    pages: [],
    areas: [],
    same,
    own: [],
    said: {},
    instead: {},
    made: 0,
    entries: extraction.charges.map(r => ({
      id: r.id,
      page: r.evidence.page,
      group: r.group,
      kind: r.kind,
      added: false,
      status: same[r.id] ? 'excluded' : 'pending',
      note: same[r.id] ? REPEATS + ends[r.id].to.join(', ') : '',
      values: Object.fromEntries(FIELDS.map(f => [f, r[f] ?? null])),
    })),
  };
}
export const isRepeat = (review, id) => !!review.same[id];
export const rowOf = (x, id) => x.charges.find(r => r.id === id) || null;
export const entriesOn = (review, page) => review.entries.filter(e => e.page === page);
export const areasOn = (x, page) =>
  x.candidates.map((value, index) => ({ value, index })).filter(c => c.value.evidence.page === page);
export const lacks = e => neededIn(e.group).filter(f => e.values[f] === null || e.values[f] === '');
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
    kind: e.kind,
    group: e.group,
    provisional: !!r.provisional,
    quantity_basis: e.values.counts === null ? null : own ? 'reviewer_entered' : r.quantity_basis,
  };
};

/* A page that was finished opens again as soon as something on it waits for a decision. */
const reopen = (review, page) => ({ ...review, pages: review.pages.filter(p => p !== page) });
const withRow = (review, id, fn) => {
  const old = review.entries.find(e => e.id === id);
  if (!old) return review;
  const now = { ...old, ...fn(old) };
  return {
    ...(now.status === 'pending' ? reopen(review, old.page) : review),
    entries: review.entries.map(e => (e === old ? now : e)),
  };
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
/* ---- which row stands where ---- */
/* The row that was read, also for one that was entered by hand in its place. */
export const originOf = (review, id) => Object.keys(review.instead).find(k => review.instead[k] === id) || null;
export const placeOf = (review, id) => originOf(review, id) || id;
/* The row that stands in a place now. */
export const liveOf = (review, id) => review.entries.find(e => e.id === (review.instead[id] || id)) || null;
const without = (o, ...ids) => Object.fromEntries(Object.entries(o).filter(([k]) => !ids.includes(k)));
/* The repeats as they stand now. A row can repeat one that turned out to be a repeat itself: then both stand for the same listed charge. */
export function repeatsNow(review) {
  const ends = (id, seen = []) =>
    review.same[id] && !seen.includes(id) ? review.same[id].to.flatMap(t => ends(t, [...seen, id])) : [id];
  return Object.fromEntries(
    Object.entries(review.same).map(([id, s]) => [id, { ...s, to: [...new Set(s.to.flatMap(t => ends(t)))] }]),
  );
}
/* A row for the comparison: its place, its paper, whether it was skipped, and what it says now, with the marks of the reading. */
export const asRow = (review, x, e) => {
  const id = placeOf(review, e.id);
  return {
    id,
    group: e.group,
    out: e.status === 'excluded',
    values: { ...e.values, flags: rowOf(x, id)?.flags || [] },
  };
};
/* The charges that are listed: no repeat, and none that gave its place away. skipped: with those that a person skipped. */
export const listedIn = (review, skipped = false) =>
  review.entries.filter(
    e =>
      !review.instead[e.id] &&
      !isRepeat(review, e.id) &&
      (skipped || e.status !== 'excluded') &&
      !(e.added && blank(e)),
  );
export const viewOf = (review, x) => ({ ...x, said: review.said });
/* The same with the rows that a correction or a person made a repeat as they stand now. What was misread there says nothing about the paper any more. */
export const nowOf = (review, x) => ({
  ...viewOf(review, x),
  charges: x.charges.map(r =>
    review.same[r.id]?.by ? { ...r, ...review.entries.find(e => e.id === r.id).values } : r,
  ),
});

const patch = (review, id, more) => ({
  ...review,
  entries: review.entries.map(e => (e.id === id ? { ...e, ...more } : e)),
});
/* A row entered by hand goes, and the one that was read stands in its place again. It keeps what the person wrote, but not the quantity, which the page does not vouch for. */
function giveBack(review, id) {
  const from = originOf(review, id);
  if (!from) return [review, id];
  const made = review.entries.find(e => e.id === id),
    read = review.entries.find(e => e.id === from);
  return [
    patch(
      { ...review, instead: without(review.instead, from), entries: review.entries.filter(e => e !== made) },
      from,
      { values: { ...made.values, counts: read.values.counts } },
    ),
    from,
  ];
}
/* A row becomes the repeat of a listed one. */
function fold(review, id, to, by, copy = false) {
  const [r, place] = giveBack(review, id),
    /* A line that a person skipped is skipped again when it is let go (release). */
    out = by === 'check' && review.entries.find(e => e.id === id).status === 'excluded';
  return patch(
    { ...r, same: { ...r.same, [place]: { to: [to], by, ...(copy && { copy }), ...(out && { out }) } } },
    place,
    {
      status: 'excluded',
    },
  );
}
/* And back: it waits for a decision again. */
const release = (review, ids) =>
  ids.reduce(
    (r, id) =>
      withRow({ ...r, same: without(r.same, id) }, id, () =>
        r.same[id].out && !r.own.includes(id) ? { status: 'excluded', note: SKIPPED } : { status: 'pending', note: '' },
      ),
    review,
  );
const CITE = ['title', 'section', 'subsection', 'grade', 'description', 'inchoate'];
/* Whether a repeat still is one. While a person is writing in the listed row, nothing is decided. touched: a row whose writing was just taken back. */
function holds(review, x, id, s, touched) {
  if (s.copy && !s.by) return true;
  /* What a person said holds as long as the other charge is there. One that was added by hand can be taken away again. */
  if (s.by === 'join') return s.to.some(t => liveOf(review, t));
  const w = asRow(
    review,
    x,
    review.entries.find(e => e.id === id),
  );
  return s.to.some(t => {
    const now = liveOf(review, t),
      read = rowOf(x, t);
    if (!now) return false;
    if (now.status === 'pending' && t !== touched) return true;
    if (s.by !== 'check' && CITE.every(f => (read?.[f] ?? null) === now.values[f])) return true;
    const beside = Object.entries(review.same)
      .filter(([k, o]) => k !== id && o.to.includes(t) && o.by !== 'check')
      .map(([k]) => review.entries.find(e => e.id === k).values);
    return stillSame(asRow(review, x, now).values, read, w, s.by === 'check' ? [] : beside);
  });
}
/* After every decision the repeats are looked at again. One whose charge no longer says the same waits for a person once more. A row that now says the same as a charge of an earlier paper is a repeat of it, as if it had been read right from the start (asked for on December 28, 2026: a charge must not come twice). A row that a person listed on its own stays there. */
export function settle(review, x, touched = null) {
  if (!x) return review;
  let r = review;
  const freed = new Set(),
    asRead = e => !!rowOf(x, e.id) && !changed(x, e).some(f => CITE.includes(f));
  /* A row that is let go can be the one that another row repeats, so this goes on until nothing changes. */
  for (let i = 0; i < 20; i++) {
    const was = r,
      gone = Object.entries(r.same)
        .filter(([id, s]) => !holds(r, x, id, s, touched))
        .map(([id]) => id);
    if (gone.length) r = release(r, gone);
    gone.forEach(id => freed.add(id));
    /* A line that a person skipped too: it can be the docket sheet's word on a charge that is corrected later. */
    for (const e of listedIn(r, true).sort((p, q) => (p.status === 'excluded') - (q.status === 'excluded'))) {
      const w = asRow(r, x, e);
      if (r.own.includes(w.id) || !rowOf(x, w.id)) continue;
      const rows = listedIn(r)
          /* Lines that one correction let go are one charge again if they were one before, so only the first of them waits. */
          .filter(
            p =>
              p.id !== e.id &&
              (p.status === 'checked' || e.status === 'checked' || (freed.has(e.id) && asRead(p) && asRead(e))),
          )
          .map(p => asRow(r, x, p)),
        to = sameNow(nowOf(r, x), repeatsNow(r), w, rows),
        twin = !to && twinNow(x, w, rows);
      if (to || twin) r = fold(r, e.id, to || twin, 'check', !!twin);
    }
    if (r === was) break;
  }
  /* The note beside each repeat names the charge that is listed. */
  const now = repeatsNow(r),
    noteOf = e => (now[e.id] ? REPEATS + now[e.id].to.join(', ') : e.note);
  return r.entries.every(e => noteOf(e) === e.note)
    ? r
    : { ...r, entries: r.entries.map(e => (noteOf(e) === e.note ? e : { ...e, note: noteOf(e) })) };
}

/* ---- what a person decides. x: the reading. With it the repeats are looked at again. ---- */
/* The fields of a row as they were read. */
export const reset = (review, x, id) =>
  settle(
    withRow(review, id, e => {
      const r = rowOf(x, id);
      return r ? { status: 'pending', values: Object.fromEntries(FIELDS.map(f => [f, r[f] ?? null])) } : e;
    }),
    x,
    id,
  );
export const check = (review, id, x) =>
  settle(
    withRow(review, id, e => (lacks(e).length ? {} : { status: 'checked', note: '' })),
    x,
  );
/* A decision on one row is taken back. A row that was replaced takes its own place again, and the one entered by hand goes. */
export function reopenRow(review, id, x) {
  const made = review.instead[id];
  if (!made) return withRow(review, id, () => ({ status: 'pending' }));
  const next = {
    ...review,
    instead: without(review.instead, id),
    entries: review.entries.filter(e => e.id !== made),
  };
  return settle(
    withRow(next, id, () => ({ status: 'pending' })),
    x,
    id,
  );
}
/* A charge that a person does not want in the case. Nobody is asked why (since December 28, 2026). It stays on its page and can come back. One that a person added and that holds nothing yet is only taken away. */
export function skip(review, id, x) {
  const e = review.entries.find(y => y.id === id);
  if (!e) return review;
  if (e.added && blank(e) && !originOf(review, id))
    return settle({ ...review, entries: review.entries.filter(y => y !== e) }, x);
  const [next, place] = giveBack(review, id);
  return settle(
    withRow(next, place, () => ({ status: 'excluded', note: SKIPPED })),
    x,
  );
}
/* A row that was taken for a repeat is a charge of its own after all. own: a person said so, and it is not taken for a repeat again. */
export function split(review, id) {
  if (!review.same[id]) return review;
  return release({ ...review, own: [...new Set([...review.own, id])] }, [id]);
}
/* The other way round: a person says that a row is the same charge as another one. to: the place of that one. */
export function join(review, id, to, x) {
  const e = review.entries.find(y => y.id === id),
    place = placeOf(review, id);
  if (e.added && place === id) {
    /* One that a person added was never read, so nothing of it has to stay. What repeats it repeats the other one. */
    const same = Object.fromEntries(
      Object.entries(review.same).map(([k, s]) => [k, { ...s, to: s.to.map(t => (t === id ? to : t)) }]),
    );
    return settle({ ...review, same, entries: review.entries.filter(y => y !== e) }, x);
  }
  return settle(fold({ ...review, own: review.own.filter(o => o !== place) }, id, to, 'join'), x);
}
/* A person says whether a paper is of the same case as those before it ('same') or of another one ('other'). What the reading alone had matched, or not, is worked out once more with that. Skipped rows too: a line that was skipped because it seemed to be of another case is then the charge that the complaint has. What a person or a correction joined stays, as long as the two papers are still of one case. */
export function sayCase(review, x, group, word, leave = []) {
  let r = { ...review, said: { ...review.said, [group]: word } };
  const view = viewOf(r, x),
    fresh = foldsOf(view);
  for (const e of review.entries) {
    if (e.added || r.own.includes(e.id) || r.instead[e.id] || leave.includes(e.id)) continue;
    const s = r.same[e.id],
      f = fresh[e.id],
      listed = t => liveOf(r, t);
    if (s?.by) {
      if (!s.to.some(t => listed(t) && oneCase(view, e.group, listed(t).group))) r = release(r, [e.id]);
      continue;
    }
    /* A charge that a person wants in the case does not go into one that they skipped. */
    if (e.status === 'checked' && f?.to.every(t => !r.same[t] && listed(t)?.status === 'excluded')) continue;
    /* Nor does one that a person decided on go into a charge that says something else by now. */
    if (
      !s &&
      e.status !== 'pending' &&
      f?.to.every(
        t =>
          !listed(t) ||
          (CITE.some(k => (rowOf(x, t)?.[k] ?? null) !== listed(t).values[k]) &&
            !sameCharge(asRow(r, x, listed(t)).values, asRow(r, x, e).values)),
      )
    )
      continue;
    if (s && !f) r = release(r, [e.id]);
    else if (f && (s || !changed(x, e).length))
      r = patch({ ...r, same: { ...r.same, [e.id]: f } }, e.id, {
        status: 'excluded',
        note: REPEATS + f.to.join(', '),
      });
  }
  const next = settle(r, x),
    /* The charge it was matched with was corrected since, so it is none. What a person had decided about the row stays. */
    lost = review.entries
      .filter(e => e.status !== 'pending' && !isRepeat(review, e.id) && !leave.includes(e.id))
      .map(e => e.id)
      .filter(id => !next.same[id] && next.entries.find(e => e.id === id)?.status === 'pending');
  return lost.length ? sayCase(review, x, group, word, [...leave, ...lost]) : next;
}
/* A charge that the reader missed. It joins the list of its own page, or the one list of the document, if there is only one. A number is never given twice, because something may still point to the first one. */
export function add(review, extraction, page, into) {
  const n = review.made + 1,
    groups = extraction.groups.map(g => g.group),
    here = into || extraction.pages.find(p => p.page === page)?.group,
    group = groups.includes(here) ? here : groups.length === 1 ? groups[0] : `manual:${page}`,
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
  return [{ ...reopen(review, page), made: n, entries: [...review.entries, entry] }, entry.id];
}
/* A row whose quantity or whose very place in the list the reader does not vouch for: it stays out, and a new one takes its place with the same fields. The quantity stays open unless the person gives it in the same step. */
export const INSTEAD = 'Entered by hand instead';
export function byHand(review, extraction, id, counts = null) {
  const e = review.entries.find(x => x.id === id);
  if (!e || e.added) return [review, id];
  const [next, made] = add(patch(review, id, { status: 'excluded', note: INSTEAD }), extraction, e.page, e.group),
    own = { ...next.entries.find(x => x.id === made), values: { ...e.values, counts } };
  /* It stands right after the row it takes the place of, so the charges keep the order of the page. */
  return [
    {
      ...next,
      instead: { ...next.instead, [id]: made },
      entries: next.entries.filter(x => x.id !== made).flatMap(x => (x.id === id ? [x, own] : [x])),
    },
    made,
  ];
}
/* The charges that a person skipped. One that was entered anew by hand is still in, and one that repeats another is no other charge. */
export const leftOut = review => listedIn(review, true).filter(e => e.status === 'excluded');
/* What one decision changed about other rows. joined: rows that are now taken for repeats, without the one that the person named. passed: those of them whose charge was skipped. back: rows that wait again. */
export function newsOf(old, now) {
  const both = now.entries.filter(e => old.entries.some(o => o.id === placeOf(old, e.id) || o.id === e.id)),
    ends = repeatsNow(now),
    folded = both.filter(e => ends[e.id] && ends[e.id].by !== 'join' && !old.same[e.id]),
    skipped = e => ends[e.id].to.every(t => liveOf(now, t)?.status === 'excluded');
  return {
    joined: folded.filter(e => !skipped(e)),
    passed: folded.filter(skipped),
    back: both.filter(e => old.same[e.id] && !now.same[e.id] && e.status === 'pending' && !now.own.includes(e.id)),
  };
}
/* What the document holds so far, without what was skipped and what is said twice. */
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
/* A page whose numbers may mean another case, while its rows count as repeats: a person has to see it. */
export const asks = (review, extraction, page) => {
  const { group } = extraction.pages[page - 1],
    o = group && !review.said[group] && otherCase(viewOf(review, extraction), group);
  return !!o && !o.sure && entriesOn(review, page).some(e => isRepeat(review, e.id));
};
/* The pages that are still to be looked at and have nothing that waits for a decision. All of them can be finished in one step, once a person has seen them. */
export const quiet = (review, extraction) =>
  extraction.pages
    .map(p => p.page)
    .filter(
      n =>
        !review.pages.includes(n) &&
        !asks(review, extraction, n) &&
        (({ rows, areas }) => !rows && !areas)(openOn(review, extraction, n)),
    );
export const seeAreas = (review, extraction, page) =>
  areasOn(extraction, page).reduce((r, a) => seeArea(r, extraction, a.index, true), review);
/* The next page to look at: one with a charge to decide on first. */
export function nextPage(review, extraction) {
  const open = extraction.pages.map(p => p.page).filter(n => !review.pages.includes(n));
  return open.find(n => openOn(review, extraction, n).rows > 0) || open[0] || null;
}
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
  /* A row that a person added and then skipped is no row of the document. */
  entries: review.entries.filter(e => !e.added || e.status !== 'excluded'),
  review_steps_complete: isDone(review, extraction),
  extraction,
});
