/* The attorney's check of what was read, page by page. The reading stays as it came. What a person changes, checks, skips or adds stands beside it, in the form that the reader itself verifies (pa-charge-review/1). No screen here. */
import {
  foldsOf,
  kindIn,
  isNumbered,
  oneCase,
  orNow,
  ownNumbers,
  otherCase,
  overIn,
  sameCharge,
  sameNow,
  sameOffense,
  stillSame,
  toldOf,
  twinNow,
  twoCases,
} from './papers.mjs';
import { flat } from './outcomes.mjs';
import { factsOf } from './printed.mjs';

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
   own: the rows that a person listed on their own. open: those that a person adds as an open charge although the page prints an outcome beside them. misread: { row: what a person wrote in the place of an outcome that they say was misread }. said: what a person said about the case of a paper. instead: { read: entered }, the rows that were entered by hand in the place of one that was read.
   strange: a repeat that tells of something else than its charge (papers.mjs, foldsOf).
   looked: the charges with something on the paper that the reader cannot take, which a person has looked at (doubtsOn). facts: what the pages print around each charge (printed.mjs). first: the repeats as the reading alone gives them, for a row that says again what was read. The reader's own form has no place for any of these, so they stay beside it. */
export function begin(extraction, printed = null) {
  const facts = factsOf(extraction, printed),
    same = foldsOf(viewOf({ facts }, extraction)),
    ends = repeatsNow({ same });
  return {
    pages: [],
    areas: [],
    facts,
    first: same,
    looked: [],
    same,
    own: [],
    said: {},
    open: [],
    misread: {},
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

/* The outcome that the page prints on the lines below a charge, where nobody has said that it is open. In a column of its own, or at the end of the row, it is in the reading (decisions.mjs, rowIssue). */
export const outcomeBelow = (review, e) =>
  e.values.disposition || review.open.includes(placeOf(review, e.id))
    ? ''
    : review.facts.rows[placeOf(review, e.id)]?.outcome || '';
/* day: when a person said so. It goes into the case with the charge. misread: they had said that the outcome was misread, and that still holds. */
export const asOpen = (review, id, day = '', misread = false) =>
  withRow(
    {
      ...review,
      open: [...review.open, placeOf(review, id)],
      openOn: { ...review.openOn, [placeOf(review, id)]: day },
      misread: misread ? review.misread : without(review.misread, placeOf(review, id)),
    },
    id,
    () => ({}),
  );
/* The other answer to an outcome that a person wrote over: it was misread. word: what they wrote. The answer holds for this word alone (job.js, wasMisread). */
export const asMisread = (review, id, word) => ({
  ...review,
  open: review.open.filter(p => p !== placeOf(review, id)),
  misread: { ...review.misread, [placeOf(review, id)]: word },
});
/* The row as the reader will hand it on: a quantity that a person entered is theirs, not a printed one (reviewed.py). */
export const asItStands = (x, e) => {
  const r = (!e.added && rowOf(x, e.id)) || EMPTY,
    own = (r.counts ?? null) !== e.values.counts;
  return {
    ...e.values,
    evidence: r.evidence,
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
  const all = l => [...new Set(l.flatMap(t => ends(t)))];
  return Object.fromEntries(
    Object.entries(review.same).map(([id, { or, ...s }]) => {
      const to = all(s.to),
        rest = all(or || []).filter(t => !to.includes(t));
      return [id, { ...s, to, ...(rest.length && { or: rest }) }];
    }),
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
export const viewOf = (review, x) => ({ ...ownNumbers(x, review.facts.noted), said: review.said, facts: review.facts });
/* The lines that a person took out of a charge because they tell of something else. The papers after them are compared with them too. */
const lone = review => review.own.filter(id => review.first[id]?.strange);
/* What the page prints around one row. A row entered by hand stands where the one that was read stood. */
export const factOf = (review, id) => review.facts.rows[placeOf(review, id)] || null;
/* The same with the rows that a person checked, and those that a correction or a person made a repeat, as they stand now. What was misread there says nothing about the paper any more. */
export const nowOf = (review, x) => ({
  ...viewOf(review, x),
  charges: x.charges.map(r => {
    const e = liveOf(review, r.id);
    return e && (review.same[r.id]?.by || e.status === 'checked') ? { ...r, ...e.values } : r;
  }),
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
function fold(review, id, to, by, { copy = false, strange = false } = {}) {
  const [r, place] = giveBack(review, id),
    /* A line that a person skipped is skipped again when it is let go (release). */
    out = by === 'check' && review.entries.find(e => e.id === id).status === 'excluded';
  return patch(
    {
      ...r,
      same: {
        ...r.same,
        [place]: { to: [to], by, ...(copy && { copy }), ...(strange && !out && { strange }), ...(out && { out }) },
      },
    },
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
/* After every decision the repeats are looked at again. One whose charge no longer says the same waits for a person once more. A row that now says the same as a charge of an earlier paper is a repeat of it, as if it had been read right from the start, so that a charge does not come twice. A row that a person listed on its own stays there. stay: decided rows that keep their place, because the question was about another one. */
export function settle(review, x, touched = null, stay = []) {
  if (!x) return review;
  let r = review;
  const freed = new Set(),
    asRead = e => !!rowOf(x, e.id) && !changed(x, e).some(f => CITE.includes(f)),
    whole = e => asRead(e) && rowOf(x, e.id).counts === e.values.counts,
    /* The charge that a line stood for from the start says again what was read, and so does the line. Then the two are one again, without another decision, also where a correction had given the line to another charge or a person had skipped it. */
    atFirst = e => {
      const s = r.first[e.id],
        now = r.same[e.id];
      return !!s &&
        (!now || now.by === 'check') &&
        !r.own.includes(e.id) &&
        !stay.includes(e.id) &&
        asRead(e) &&
        s.to.every(t => !r.same[t] && !r.instead[t] && asRead(liveOf(r, t))) &&
        /* A charge that a person wants in the case does not go into one that they skipped. */
        (e.status !== 'checked' || s.to.some(t => liveOf(r, t).status !== 'excluded'))
        ? { ...s, ...((now ? now.out : e.status === 'excluded') && { out: true }) }
        : null;
    },
    /* Not one that a person is writing in. */
    decided = e => e.status !== 'pending' || e.id === touched || asRead(e),
    /* The other charges that a line can stand for, as they stand now (papers.mjs, foldsOf). */
    orOf = e => {
      const s = r.same[e.id],
        w = asRow(r, x, e),
        was = s.by ? [] : r.first[e.id]?.or || [],
        /* As long as nobody corrected a row that the line fits, the reading alone has said it. */
        fixed =
          s.by ||
          !asRead(liveOf(r, s.to[0])) ||
          listedIn(r, true).some(p => !asRead(p) && sameOffense(p.values, w.values)),
        found = !fixed
          ? []
          : orNow(
              nowOf(r, x),
              repeatsNow(r),
              w,
              s.to[0],
              listedIn(r, true)
                .filter(p => decided(p) || [...s.to, ...(s.or || [])].includes(placeOf(r, p.id)))
                .map(p => asRow(r, x, p)),
            );
      return listedIn(r, true)
        .map(p => [placeOf(r, p.id), p])
        .filter(([id, p]) =>
          was.includes(id)
            ? !decided(p) || asRead(p) || sameOffense(p.values, w.values)
            : found.includes(id) && (s.by || !asRead(p) || !asRead(liveOf(r, s.to[0]))),
        )
        .map(([id]) => id);
    };
  /* A row that is let go can be the one that another row repeats, so this goes on until nothing changes. */
  for (let i = 0; i < 20; i++) {
    const was = r,
      gone = Object.entries(r.same)
        .filter(([id, s]) => !holds(r, x, id, s, touched))
        .map(([id]) => id),
      /* A quantity that was put back has no count for a line that a correction had brought. */
      over = listedIn(r, true)
        .filter(decided)
        .flatMap(e => overIn(x, repeatsNow(r), placeOf(r, e.id), e.values))
        .filter(id => !gone.includes(id));
    gone.push(...new Set(over));
    if (gone.length) r = release(r, gone);
    gone.forEach(id => freed.add(id));
    for (const e of r.entries) {
      const s = !e.added && !r.instead[e.id] && atFirst(e);
      if (s) r = patch({ ...r, same: { ...r.same, [e.id]: s } }, e.id, { status: 'excluded' });
    }
    /* A line that a person skipped too: it can be the docket sheet's word on a charge that is corrected later. */
    for (const e of listedIn(r, true).sort((p, q) => (p.status === 'excluded') - (q.status === 'excluded'))) {
      const w = asRow(r, x, e);
      if (r.own.includes(w.id) || stay.includes(e.id) || !rowOf(x, w.id)) continue;
      const rows = listedIn(r)
          /* Lines that one correction let go are one charge again if they were one before, so only the first of them waits. */
          .filter(
            p =>
              p.id !== e.id &&
              /* Two that the reading alone had listed side by side stay so, as long as nobody corrected one of them. */
              (freed.has(e.id) || !whole(p) || !whole(e) || !!r.first[e.id] || !!r.first[p.id]) &&
              (p.status === 'checked' || e.status === 'checked' || (freed.has(e.id) && asRead(p) && asRead(e))),
          )
          .map(p => asRow(r, x, p)),
        to = sameNow(nowOf(r, x), repeatsNow(r), w, rows),
        copy = !to && twinNow(x, w, rows);
      /* One that tells of something else, and that a person already took as its own, stays. The row offers to join the two. */
      if (copy || (to && !(to.strange && e.status === 'checked')))
        r = fold(r, e.id, copy || to.id, 'check', { copy: !!copy, strange: !!to?.strange });
    }
    if (r === was) break;
  }
  for (const [id, s] of Object.entries(r.same)) {
    if (s.copy || (s.to.length > 1 && !s.or && !r.first[id]?.or)) continue;
    const or = orOf(r.entries.find(e => e.id === id));
    if (or.join() !== (s.or || []).join()) {
      const { or: _, ...rest } = s;
      r = { ...r, same: { ...r.same, [id]: { ...rest, ...(or.length && { or }) } } };
    }
  }
  /* The note beside each repeat names the charge that is listed. */
  const now = repeatsNow(r),
    noteOf = e => (now[e.id] ? REPEATS + now[e.id].to.join(', ') : e.note);
  if (r.entries.some(e => noteOf(e) !== e.note))
    r = { ...r, entries: r.entries.map(e => (noteOf(e) === e.note ? e : { ...e, note: noteOf(e) })) };
  /* A page that was finished opens again where something new has to be looked at. */
  const open = r.pages.filter(n => (({ rows, areas }) => rows || areas)(openOn(r, x, n)));
  return open.length ? { ...r, pages: r.pages.filter(n => !open.includes(n)) } : r;
}

/* ---- what a person decides. x: the reading. With it the repeats are looked at again. ---- */
/* The fields of a row as they were read. */
export const reset = (review, x, id) =>
  settle(
    withRow(
      {
        ...review,
        open: review.open.filter(p => p !== placeOf(review, id)),
        misread: without(review.misread, placeOf(review, id)),
      },
      id,
      e => {
        const r = rowOf(x, id);
        return r ? { status: 'pending', values: Object.fromEntries(FIELDS.map(f => [f, r[f] ?? null])) } : e;
      },
    ),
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
/* A row that was taken for a repeat is a charge of its own after all. own: a person said so, and it is not taken for a repeat again. Where it told of something else, the papers after it may speak of this one, so they are matched once more. */
export function split(review, id, x) {
  if (!review.same[id]) return review;
  const next = release({ ...review, own: [...new Set([...review.own, id])] }, [id]);
  const stay = decidedOn(next);
  return x && isStrange(review, id) ? settle(rematch(next, x, [], stay), x, null, stay) : next;
}
/* The charge that a line repeated before a person listed it on its own, as long as the line says what was read and only one charge was named. What a person did to that charge changes nothing about it as long as it is the same section of the law: a missing grade filled in, a misread number put right, or the quantity entered by hand. → its place, or null */
export function cameFrom(review, x, id) {
  const e = review.entries.find(y => y.id === id),
    asRead = y => !!y && !y.added && !changed(x, y).length,
    LAW = ['title', 'section', 'subsection', 'inchoate'],
    still = (y, read) => !!y && !!read && LAW.every(f => (read[f] ?? null) === null || read[f] === y.values[f]);
  if (!review.own.includes(id) || !review.first[id] || review.first[id].or || !asRead(e)) return null;
  const { to } = repeatsNow({ ...review, same: review.first })[id];
  return to.length === 1 && still(liveOf(review, to[0]), rowOf(x, to[0])) ? to[0] : null;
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
  const own = review.own.filter(o => o !== place),
    /* What the reading had said about the line holds again, with everything else that it said. */
    was = { ...review, own },
    back = lone(review).includes(place),
    stay = back ? decidedOn(was).filter(o => o !== place) : [],
    again = back ? rematch(was, x, [], stay) : was,
    first = again.first[place],
    /* The person has just compared the two. */
    before = settle(
      first?.strange && !first.or
        ? { ...again, looked: [...again.looked, place, `${place}>${first.to.join('+')}`] }
        : again,
      x,
      null,
      stay,
    );
  return before.same[place]?.to.includes(to) ? before : settle(fold(was, id, to, 'join'), x, null, stay);
}
/* The listed lines that a person checked or skipped. */
const decidedOn = review => review.entries.filter(e => !review.same[e.id] && e.status !== 'pending').map(e => e.id);
/* What the reading alone had matched, or not, worked out once more with what a person has said since. stay: lines that keep their place, because a person decided on them and the question was about another one. What a person or a correction joined stays, as long as the two papers are still of one case. */
function rematch(review, x, leave = [], stay = []) {
  let r = review;
  const view = viewOf(r, x),
    alone = foldsOf(view),
    own = lone(r),
    fresh = own.length ? foldsOf({ ...view, own }) : alone;
  /* What the reading had said about a line that a person listed on its own stays known: it can go back (cameFrom). */
  const first = { ...fresh, ...Object.fromEntries(own.filter(id => alone[id]).map(id => [id, alone[id]])) };
  stay.forEach(id => (review.first[id] ? (first[id] = review.first[id]) : delete first[id]));
  r = { ...r, first };
  for (const e of review.entries) {
    if (e.added || r.own.includes(e.id) || r.instead[e.id] || leave.includes(e.id) || stay.includes(e.id)) continue;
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
  return r;
}
/* A person says whether a paper is of the same case as those before it ('same') or of another one ('other'). Skipped rows are matched once more too: a line that was skipped because it seemed to be of another case is then the charge that the complaint has. */
export function sayCase(review, x, group, word, leave = []) {
  const next = settle(rematch({ ...review, said: { ...review.said, [group]: word } }, x, leave), x),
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
/* What one decision changed about other rows. joined: rows that are now taken for repeats, without the one that the person named. passed: those of them whose charge was skipped. moved: rows that stood for one charge and now stand for another. back: rows that wait again. */
export function newsOf(old, now) {
  const both = now.entries.filter(e => old.entries.some(o => o.id === placeOf(old, e.id) || o.id === e.id)),
    ends = repeatsNow(now),
    was = repeatsNow(old),
    /* Where a charge itself became the repeat of another, its lines go with it, and that is said of the charge. */
    before = id => [...was[id].to, ...(was[id].or || [])].flatMap(t => ends[t]?.to || [t]),
    folded = both.filter(e => ends[e.id] && ends[e.id].by !== 'join' && !old.same[e.id]),
    skipped = e => ends[e.id].to.every(t => liveOf(now, t)?.status === 'excluded');
  return {
    joined: folded.filter(e => !skipped(e)),
    passed: folded.filter(skipped),
    moved: both.filter(
      e => was[e.id] && ends[e.id] && ends[e.id].by !== 'join' && !ends[e.id].to.some(t => before(e.id).includes(t)),
    ),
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
/* A line that repeats a charge, as the reading alone has it, and has another act, another day or another person (papers.mjs, foldsOf). It can be the same count in other words, or a new one under the number of another. */
export const isStrange = (review, id) => !!review.same[id]?.strange && review.same[id].by !== 'join';
/* What stands in looked for one charge: itself, and where it is such a line, the charge that it was compared with. */
const seenAs = (review, id) => [id, ...(isStrange(review, id) ? [`${id}>${review.same[id].to.join('+')}`] : [])];
export const sawDoubt = (review, id) => seenAs(review, id).every(k => review.looked.includes(k));
/* The charges on a page at which something is drawn by hand, or whose subsection is printed with a question mark. The reader takes only the print, also in a line that repeats another, so a person looks at the place itself. And the repeats that tell of something else. */
export const doubtsOn = (review, page) =>
  entriesOn(review, page).filter(
    e => !e.added && (review.facts.rows[e.id]?.drawn || review.facts.rows[e.id]?.odd || isStrange(review, e.id)),
  );
export function seeDoubt(review, id, yes) {
  const page = review.entries.find(e => e.id === id).page,
    rest = review.looked.filter(i => i !== id && !i.startsWith(id + '>'));
  return { ...reopen(review, page), looked: yes ? [...rest, ...seenAs(review, id)] : rest };
}
/* The lines of a list that something is drawn over and that are no charge here (printed.mjs, loose). A person looks at them once for the page. */
export const looseOn = (review, page) => review.facts.loose?.[page] || [];
const LOOSE = 'page:',
  unseen = (review, page) => looseOn(review, page).length > 0 && !review.looked.includes(LOOSE + page);
export const sawLoose = (review, page) => looseOn(review, page).length > 0 && !unseen(review, page);
export function seeLoose(review, page, yes) {
  const rest = review.looked.filter(i => i !== LOOSE + page);
  return { ...reopen(review, page), looked: yes ? [...rest, LOOSE + page] : rest };
}
/* The outcomes that a page prints and that belong to no charge for certain: words on a line of their own (printed.mjs, free), and sentences about a count that no line has, or more than one (papers.mjs, toldOf). A person looks at them once for the page. Those that the reader itself shows stand at its place (inArea). → [{ text, box }] */
const lostOn = (review, x, page) => [
  ...(review.facts.free?.[page] || []),
  ...(toldOf(viewOf(review, x), repeatsNow(review)).lost[page] || []).map(text => ({ text })),
];
const inArea = (value, o) => flat(value.evidence.excerpt).includes(o.text);
export const lostIn = (review, x, page, value) => lostOn(review, x, page).some(o => inArea(value, o));
export const freeOn = (review, x, page) =>
  lostOn(review, x, page).filter(o => !areasOn(x, page).some(a => inArea(a.value, o)));
const freeKey = l => 'free:' + l.map(o => o.text).join('/'),
  unplaced = (review, x, page) =>
    (l => l.length > 0 && !review.looked.includes(page + freeKey(l)))(freeOn(review, x, page));
export const sawFree = (review, x, page) => freeOn(review, x, page).length > 0 && !unplaced(review, x, page);
export function seeFree(review, x, page, yes) {
  const key = page + freeKey(freeOn(review, x, page)),
    rest = review.looked.filter(i => i !== key);
  return { ...reopen(review, page), looked: yes ? [...rest, key] : rest };
}
/* Where pages may be missing. The reader only says so of the whole document. The numbers that the pages print show the place: “1 of 2” with no “2 of 2” in the same paper. Two papers can print the same total, so the pages of each paper are counted by themselves. A page that the reader gave to no paper goes with the one that it follows, or that lacks its number.
   → { page: { has: the number on that page, of, lacks: the numbers that are missing } } */
export function gapsIn(extraction) {
  const out = {};
  if (!extraction.flags?.includes('possible_missing_pages')) return out;
  /* Two scans of one sheet. The second can lack a subsection or a grade, and two different ones are two sheets. */
  const listOn = n => extraction.charges.filter(r => r.evidence.page === n),
    alike = (a, b) =>
      a.length === b.length &&
      a.every(
        (r, i) =>
          r.number === b[i].number &&
          r.section === b[i].section &&
          ['subsection', 'grade'].every(f => !r[f] || !b[i][f] || r[f] === b[i][f]),
      );
  /* The reader takes a sheet that is out of order for a paper of its own, and every sheet of a notice. */
  const goes = (g, h) => g === h || (kindIn(g) === kindIn(h) && !twoCases(extraction, g, h)),
    fits = (p, q) => p.of === q.of && p.groups.every(g => q.groups.every(h => goes(g, h))),
    add = (p, q) => {
      p.groups.push(...q.groups.filter(g => !p.groups.includes(g)));
      p.sheets.push(...q.sheets);
    },
    runs = [];
  for (const { page, group, printed_page: at, printed_total: of } of extraction.pages) {
    if (!(at > 0 && of > 1 && at <= of)) continue;
    const last = runs.at(-1),
      end = last?.sheets.at(-1),
      now = { of, groups: group ? [group] : [], sheets: [{ page, at }] };
    /* The same sheet twice, one after the other, in what the reader takes for one paper. An amended one has other charges. */
    const twice = last && end.at === at && last.groups.includes(group) && alike(listOn(end.page), listOn(page));
    if (last && end.page === page - 1 && (end.at === at - 1 || twice) && fits(last, now)) add(last, now);
    else runs.push(now);
  }
  const papers = [],
    ats = p => p.sheets.map(q => q.at),
    far = (p, q) => Math.min(...p.sheets.flatMap(a => q.sheets.map(b => Math.abs(a.page - b.page))));
  for (const run of runs.sort((p, q) => !p.groups.length - !q.groups.length)) {
    const own = p => run.groups.some(g => p.groups.includes(g)),
      to = papers
        .filter(p => fits(p, run) && !ats(p).some(n => ats(run).includes(n)))
        .sort((p, q) => own(q) - own(p) || far(p, run) - far(q, run))[0];
    if (to) add(to, run);
    else papers.push(run);
  }
  for (const { of, sheets } of papers) {
    const l = sheets.sort((p, q) => p.at - q.at);
    for (let n = 1; n <= of; n++) {
      if (l.some(q => q.at === n)) continue;
      const { page, at } = l.filter(q => q.at < n).at(-1) || l[0];
      (out[page] ||= { has: at, of, lacks: [] }).lacks.push(n);
    }
  }
  return out;
}
export const gapOn = (extraction, page) => gapsIn(extraction)[page] || null;
const GAP = 'gap:',
  unmet = (review, extraction, page) => !!gapOn(extraction, page) && !review.looked.includes(GAP + page);
export const sawGap = (review, extraction, page) => !!gapOn(extraction, page) && !unmet(review, extraction, page);
export function seeGap(review, page, yes) {
  const rest = review.looked.filter(i => i !== GAP + page);
  return { ...reopen(review, page), looked: yes ? [...rest, GAP + page] : rest };
}
/* What still has to be looked at before a page is done. */
export const openOn = (review, extraction, page) => ({
  rows: entriesOn(review, page).filter(e => e.status === 'pending').length,
  areas:
    areasOn(extraction, page).filter(a => !review.areas.includes(a.index)).length +
    doubtsOn(review, page).filter(e => !sawDoubt(review, e.id)).length +
    unseen(review, page) +
    unplaced(review, extraction, page) +
    unmet(review, extraction, page),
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
  doubtsOn(review, page).reduce(
    (r, e) => seeDoubt(r, e.id, true),
    areasOn(extraction, page).reduce(
      (r, a) => seeArea(r, extraction, a.index, true),
      (r => (gapOn(extraction, page) ? seeGap(r, page, true) : r))(
        (r => (freeOn(review, extraction, page).length ? seeFree(r, extraction, page, true) : r))(
          looseOn(review, page).length ? seeLoose(review, page, true) : review,
        ),
      ),
    ),
  );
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
  extraction.pages.every(
    p =>
      !unseen(review, p.page) &&
      !unplaced(review, extraction, p.page) &&
      !unmet(review, extraction, p.page) &&
      doubtsOn(review, p.page).every(e => sawDoubt(review, e.id)),
  ) &&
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
