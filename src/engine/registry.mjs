/* The permanent register of the lines in the Commission's lists.
 *
 * A line's number in src/data/offenses.json is only its place, and a new edition of the lists moves it. So each line has an ID that never changes and is never used for another line.
 * src/data/registry.json holds the IDs, each with the words, grade, score, group and dates the line had when it was last reviewed. tools/registry.mjs keeps that file.
 *
 * A saved case stores recordOf(entryId). Later findLine(record) finds the line again and says what has changed:
 *   'same'       nothing that a reader would see
 *   'reworded'   the statute number or the words are different. Grade, score, group and dates are not
 *   'rescored'   the grade, score, group, mark or date is different
 *   'ambiguous'  more than one line could be the saved one, or the ID and the words name two lines. Nothing is chosen
 *   'gone'       the line is no longer listed
 * It returns { status, id, entry, before, now, changes: [{ field, label, before, now }], choices: [{ id, entry, cite, … }] }. entry is the line's place in the list today, and null unless the line is certain.
 * A case saved before there were IDs has only the line's name (lineName in model.js), and findLine takes that too.
 */
const WORDS = ['cite', 'of', 'desc'],
  SCORE = ['cls', 'ogs', 'pog', 'me', 'eff'];
export const FIELDS = ['src', ...WORDS, ...SCORE];
export const LABELS = {
  src: 'Source list',
  cite: 'Statute',
  of: 'Words of the main line',
  desc: 'Words',
  cls: 'Grade',
  ogs: 'Offense gravity score',
  pog: 'Prior offense group',
  me: 'Mandatory or enhancement mark',
  eff: 'Effective date',
};
const by = (x, fields) => fields.map(f => x[f]).join('|');
/* The lines of the list as it is now. of: the words of the main line, for a line that is a variant of it. A variant with no grade of its own has the main line's. */
export function linesOf(data) {
  const at = Object.fromEntries(data.fields.map((k, i) => [k, i]));
  return data.rows.map((r, entry) => {
    const v = r[at.variantOf],
      main = v === null || v === undefined ? null : data.rows[v],
      x = { entry, removed: !!r[at.removed] };
    for (const f of FIELDS) x[f] = f === 'of' ? (main ? main[at.desc] : '') : r[at[f]] || '';
    if (!x.cls && main) x.cls = main[at.cls];
    return x;
  });
}
const unpack = (fields, r) => Object.fromEntries(fields.map((f, i) => [f, r[i]]));
export const rowsOf = registry => registry.rows.map(r => unpack(registry.fields, r));
/* Half of the words or more are the same. */
const parts = t => new Set(t.toLowerCase().match(/[a-z0-9]+/g) || []);
function alike(a, b) {
  const x = parts(a.of + ' ' + a.desc),
    y = parts(b.of + ' ' + b.desc),
    both = [...x].filter(w => y.has(w)).length;
  return both * 2 >= Math.max(x.size, y.size);
}
/* From the surest sign to the weakest. Each joins one row with one line, and only where the sign points at one of each. */
const SIGNS = [
  { fields: FIELDS },
  { fields: [...WORDS, ...SCORE] },
  { fields: [...WORDS, 'cls', 'ogs'] },
  { fields: [...WORDS, 'cls'] },
  { fields: [...WORDS, 'ogs'] },
  { fields: WORDS },
  { fields: ['cite', 'cls', 'ogs', 'pog'], fits: alike },
  /* A statute with a new number */
  { fields: ['of', 'desc', 'cls', 'ogs', 'pog'] },
];
const group = (l, fields) => {
  const m = new Map();
  l.forEach(x => {
    const k = by(x, fields);
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(x);
  });
  return m;
};
export const changesOf = (before, now) =>
  FIELDS.filter(f => before[f] !== undefined && before[f] !== now[f]).map(f => ({
    field: f,
    label: LABELS[f],
    before: before[f],
    now: now[f],
  }));
const kindOf = changes =>
  changes.some(c => SCORE.includes(c.field))
    ? 'rescored'
    : changes.some(c => WORDS.includes(c.field))
    ? 'reworded'
    : 'same';
/* Which line each row of the registry is now, and which lines are new. could: the rows that a new line may be, in other words. */
export function compare(registry, data) {
  const gone = registry.gone || {},
    joined = new Map(),
    taken = new Map();
  const every = rowsOf(registry),
    all = linesOf(data);
  let rows = every.filter(r => !gone[r.id]),
    lines = all.filter(l => !l.removed);
  const join = (r, l) => {
      joined.set(r.id, l);
      taken.set(l.entry, r.id);
    },
    placeOf = r => all[Number(r.id.slice(1))],
    still = r => !placeOf(r)?.removed && FIELDS.every(f => r[f] === placeOf(r)?.[f]);
  /* In a released app every line stands where it stood, as it was. Then there is nothing to search. */
  if (rows.length === lines.length && rows.every(still)) {
    rows.forEach(r => join(r, placeOf(r)));
    rows = lines = [];
  }
  for (const { fields, fits } of SIGNS) {
    const a = group(rows, fields),
      b = group(lines, fields);
    a.forEach((r, k) => {
      const l = b.get(k);
      if (!l || r.length !== 1 || l.length !== 1 || (fits && !fits(r[0], l[0]))) return;
      join(r[0], l[0]);
    });
    rows = rows.filter(r => !joined.has(r.id));
    lines = lines.filter(l => !taken.has(l.entry));
    if (!rows.length) break;
  }
  const near = (r, l) => l.cite === r.cite || (l.desc === r.desc && l.of === r.of),
    could = new Map(lines.map(l => [l.entry, []])),
    open = new Map(
      rows.map(r => {
        const l = lines.filter(x => near(r, x));
        l.forEach(x => could.get(x.entry).push(r.id));
        return [r.id, l];
      }),
    ),
    back = every.filter(r => gone[r.id]);
  /* A line that was taken out and stands in the list again is a question too. */
  lines.forEach(l => back.filter(r => by(r, WORDS) === by(l, WORDS)).forEach(r => could.get(l.entry).push(r.id)));
  return {
    list: every.map(r => {
      const line = joined.get(r.id) || null,
        changes = line ? changesOf(r, line) : [];
      return {
        id: r.id,
        row: r,
        line,
        changes,
        choices: open.get(r.id) || [],
        known: !!gone[r.id],
        status: gone[r.id] ? 'gone' : line ? kindOf(changes) : open.get(r.id).length ? 'ambiguous' : 'gone',
      };
    }),
    fresh: lines.map(line => ({ line, could: could.get(line.entry) })),
  };
}
/* The name a case kept before there were IDs: “statute|main line|words|grade|score”, and “~2” for the second line with the same name. */
const nameOf = r => by(r, [...WORDS, 'cls', 'ogs']);
function readName(name) {
  const p = name.replace(/~\d+$/, '').split('|');
  return { cite: p[0] || '', of: p[1] || '', desc: p[2] || '', cls: p[3] || '', ogs: p[4] || '' };
}
export function openRegistry(registry, data) {
  const now = compare(registry, data),
    lines = linesOf(data),
    byId = new Map(now.list.map(x => [x.id, x])),
    ids = new Map(now.list.filter(x => x.line).map(x => [x.line.entry, x.id])),
    was = id => (registry.was?.[id] || []).map(r => unpack(registry.fields.slice(1), r));
  /* A line that is marked as taken out keeps its place and its ID. */
  lines
    .filter(l => l.removed)
    .forEach(l => {
      const r = now.list.find(x => x.known && by(x.row, FIELDS) === by(l, FIELDS) && !ids.has(l.entry));
      if (r) ids.set(l.entry, r.id);
    });
  const idOf = entry => ids.get(entry) || null,
    record = l => ({ id: idOf(l.entry), ...Object.fromEntries(FIELDS.map(f => [f, l[f]])) }),
    choice = l => ({ entry: l.entry, ...record(l) }),
    live = lines.filter(l => !l.removed),
    under = cite => live.filter(l => l.cite === cite).map(choice);
  let names = null;
  /* The names as this app gave them when the registry was made: in the order of the lines, with “~2” where a name stood twice. */
  function named(name) {
    if (!names) {
      names = new Map();
      registry.rows.slice(0, registry.first || registry.rows.length).forEach(r => {
        const row = unpack(registry.fields, r),
          then = { ...row, ...was(row.id)[0] },
          k = nameOf(then);
        let one = k;
        for (let n = 2; names.has(one); n++) one = k + '~' + n;
        names.set(one, { id: row.id, before: then });
      });
    }
    return names.get(name) || null;
  }
  const answer = (status, id, before, o = {}) => ({
    status,
    id,
    entry: null,
    before,
    now: null,
    changes: [],
    choices: [],
    ...o,
  });
  function follow(id, before) {
    const x = byId.get(id);
    if (x.status === 'ambiguous') return answer('ambiguous', id, before, { choices: x.choices.map(choice) });
    if (!x.line) return answer('gone', id, before, { choices: under(before.cite) });
    const changes = changesOf(before, x.line);
    return answer(kindOf(changes), id, before, { entry: x.line.entry, now: record(x.line), changes });
  }
  /* The lines that fit words alone. More than one, or a word that is not the same, and nothing is chosen. */
  function byWords(before) {
    const l = now.list.filter(x => [x.row, ...was(x.id)].some(r => by(r, WORDS) === by(before, WORDS)));
    if (l.length === 1) return follow(l[0].id, before);
    return l.length
      ? answer('ambiguous', null, before, { choices: l.filter(x => x.line).map(x => choice(x.line)) })
      : answer('gone', null, before, { choices: under(before.cite) });
  }
  function findLine(saved) {
    if (!saved) return null;
    if (typeof saved === 'string') {
      const hit = named(saved);
      return hit ? follow(hit.id, hit.before) : byWords(readName(saved));
    }
    const { id = null, ...rest } = saved,
      before = Object.fromEntries(FIELDS.filter(f => rest[f] !== undefined).map(f => [f, rest[f]])),
      x = id && byId.get(id);
    if (!x) {
      const hit = byWords(before);
      return hit.entry === null
        ? { ...hit, id }
        : answer('ambiguous', id, before, { choices: [choice(lines[hit.entry])] });
    }
    /* The ID counts only with words that its line has or once had. */
    const own = [x.row, ...was(id)].some(r => Object.keys(before).every(f => before[f] === r[f]));
    if (own) return follow(id, before);
    const others = live.filter(l => by(l, WORDS) === by(before, WORDS) && l.entry !== x.line?.entry);
    return answer('ambiguous', id, before, { choices: [...(x.line ? [x.line] : []), ...others].map(choice) });
  }
  return { idOf, findLine, recordOf: entry => (lines[entry] ? record(lines[entry]) : null) };
}
/* The registry of the running app. data.js names the two files, and they are read when the first ID is asked for. */
let files = null,
  open = null;
const app = () => (open ||= openRegistry(...files));
export function useRegistry(registry, data) {
  files = [registry, data];
  open = null;
}
export const idOf = entry => app().idOf(entry),
  recordOf = entry => app().recordOf(entry),
  findLine = saved => app().findLine(saved);
