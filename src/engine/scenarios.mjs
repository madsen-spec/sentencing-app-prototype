/* The totals once more for each result that the facts still leave open.
 * A scenario takes one branch (branches.mjs) on every counted charge it reaches, leaves every other charge as it is, and runs the same calculator again.
 * So its minimum, its maximum and its range always belong together, and an ordinary ceiling is never read beside another result's floor. */
import { Limits, Totals, cellAt, keepRc } from './index.mjs';
import { finish } from './sums.mjs';
import { FAMILY, movesOf, rowUnder, under } from './branches.mjs';

export const KEYS = ['maximum', 'range', 'probation', 'minimum', 'fine'];
const text = r => (r ? [r.both || r.together, r.both || r.apart].join('|') : '');
const same = (a, b) => text(a) === text(b);
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
/* The five rows of a total, as another result keeps them. */
export const figuresOf = t =>
  Object.fromEntries(
    KEYS.map(k => {
      const r = t.rows.find(q => q.key === k);
      return [
        k,
        r && {
          label: r.label,
          together: r.together || r.both,
          apart: r.apart || r.both,
          both: r.both,
          gaps: r.gaps,
          once: '',
        },
      ];
    }),
  );
export const sameFigures = (a, b) => KEYS.every(k => same(a[k], b[k]));

/* With two strikes only one 25-year term can be imposed for crimes from one criminal episode: Commonwealth v. McClintic, 909 A.2d 1241 (Pa. 2006). Whether several counts each carry a life term
   under § 9718.2 is not settled. The count that gives up the shortest maximum of its own takes the term, so the total is the most the law could allow.
   least: the counts that take it if the ones whose event nobody has named came from one episode. most: if each of those was an episode of its own. */
/* One charge as it would stand if a branch applied: its row, with the grade and the score of that result, and its figures. */
export const other = (x, b) => {
  const row = rowUnder(x.row, b, cellAt);
  return { ...x, row, info: keepRc(under(Limits, row, x.info, b, row.cell)) };
};
const eventOf = h => (h.x.row.facts && h.x.row.facts.event) || '';
function onceEach(hits) {
  const own = h => (h.x.info.limit.life ? Infinity : h.x.info.limit.months || 0),
    first = l => [...l].sort((a, b) => own(a) - own(b))[0],
    named = new Map(),
    loose = hits.filter(h => !eventOf(h));
  hits.filter(eventOf).forEach(h => named.set(eventOf(h), [...(named.get(eventOf(h)) || []), h]));
  const sure = [...named.values()].map(first);
  return { least: sure.length ? sure : [first(loose)], most: [...sure, ...loose] };
}
/* items: what Totals.total() was given, after it has decided which ones count. */
export function scenarios(items) {
  const on = items.filter(x => x.counted && (x.info.branches || []).length),
    found = new Map();
  on.forEach(x => x.info.branches.forEach(b => found.set(b.id, [...(found.get(b.id) || []), { x, b }])));
  /* One fact can do different things to two charges, such as a DUI and the death it caused. The result with the lowest rank then speaks for both. */
  const lead = new Map([...found].map(([id, hits]) => [id, hits.reduce((p, q) => (q.b.rank < p.b.rank ? q : p)).b]));
  /* The same fact read the other way (like): a count for which it has only one reading takes that one. The count that has both stays first. */
  for (const [id, hits] of found) {
    const twin = lead.get(id).like,
      has = new Set(hits.map(h => h.x));
    if (twin)
      on.filter(x => !has.has(x)).forEach(x =>
        x.info.branches.filter(b => b.id === twin).forEach(b => hits.push({ x, b })),
      );
  }
  const counted = items.filter(x => x.counted).length;
  return [...found]
    .sort(([p], [q]) => {
      const [a, b] = [lead.get(p), lead.get(q)];
      return FAMILY[a.family].order - FAMILY[b.family].order || a.rank - b.rank;
    })
    .map(([id, hits]) => {
      const b = lead.get(id),
        ids = on.filter(x => hits.some(h => h.x === x)).map(x => x.id),
        /* Counts with figures of their own, such as two gains, share the words for several. */
        shared = (k, several) => (b[several] && hits.some(h => h.b[k] !== b[k]) ? b[several] : b[k]),
        run = l => {
          const own = new Map(l.map(h => [h.x, h.b])),
            set = items.map(x => ({ ...(own.has(x) ? other(x, own.get(x)) : x), choice: x.counted }));
          return finish(Totals.total(set), set);
        },
        one = b.once && hits.length > 1 ? onceEach(hits) : null,
        t = figuresOf(run(one ? one.least : hits)),
        wide = one && one.most.length > one.least.length ? figuresOf(run(one.most)) : null,
        get = k => {
          const r = t[k],
            w = wide && wide[k];
          return (
            r && {
              ...r,
              once:
                !one || one.least.length === hits.length
                  ? ''
                  : b.life
                  ? 'Life is counted once. Whether each of these charges carries its own life term is not settled.'
                  : 'One criminal episode brings only one such term, so it is counted once. What the other crimes of violence then carry is not settled.' +
                    (w && !same(r, w)
                      ? ` If the charges came from separate episodes, each can carry its own: ${
                          w.both || w.apart
                        } consecutive.`
                      : ''),
            }
          );
        };
      return {
        id: b.id,
        family: b.family,
        like: b.like || '',
        ids,
        /* One charge with a fact still open leaves the scenario open. */
        status: hits.every(h => h.b.status === 'found')
          ? 'found'
          : hits.every(h => h.b.status !== 'open')
          ? 'fits'
          : 'open',
        charges: ids.length < counted ? Totals.names(ids) : '',
        label: cap(shared('short', 'several')),
        if: shared('if', 'severalIf'),
        section: [...new Set([b.section, ...hits.map(h => h.b.section)])].join('; '),
        moves: [...new Set(hits.flatMap(h => movesOf(h.b)))],
        ...Object.fromEntries(KEYS.map(k => [k, get(k)])),
        life: b.life,
        chosen: !!b.chosen,
        also: b.also,
        needs: [...new Set(hits.flatMap(h => h.b.needs || []))],
        proof: b.proof,
        still: b.still || '',
        cite: b.cite,
        url: b.url,
      };
    });
}
/* Results that turn on which counts came from one event, on how a count ended, or on which was sentenced first. They change what is counted, not what one charge can bring, and each has a name of its own. */
export const ARRANGED = new Set(['event', 'outcome', 'sameday']);
/* How another result is named beside a figure: “With two or more earlier crimes of violence (charge 1, § 9714)”. A result that fits what was entered says so. */
export const altName = a =>
  a.named ||
  `With ${a.label.charAt(0).toLowerCase() + a.label.slice(1)}${
    { fits: ', as entered', found: ', as the court ruled' }[a.status] || ''
  } (${[a.charges, a.section].filter(Boolean).join(', ')})`;
export const MIXED =
  'Each of these results changes one fact. If more than one applies, a total can be higher than any shown here.';
/* The lines of one total in the order they are read. A result that fits what was entered, or that the court has ruled on, comes before the ordinary one, and says what it still needs. Not for a fine: a gain raises its limit, so the ordinary limit stays in front. */
const OTHERWISE = {
  maximum: 'Ordinary maximum',
  minimum: 'Mandatory minimum otherwise',
  range: 'Guideline range otherwise',
  probation: 'Probation otherwise',
};
export function linesOf(r) {
  const alts = (r.alts || []).map(a => ({
      ...a,
      alt: true,
      fits: a.status !== 'open',
      name: altName(a),
      gaps: [
        a.first && `If ${a.if}.`,
        a.status === 'fits' && a.still,
        a.once,
        a.chosen && 'The court may impose this one or not.',
        a.also && a.also.text,
        a.mixed && MIXED,
      ].filter(Boolean),
    })),
    first = r.key === 'fine' ? [] : alts.filter(a => a.fits);
  return [
    ...first,
    { ...r, alt: false, name: (first.length && OTHERWISE[r.key]) || r.label },
    ...alts.filter(a => !first.includes(a)),
  ];
}
/* The same on one line: “50 years concurrent, 62 years consecutive” */
export const altText = a =>
  a.both || a.together === a.apart ? a.both || a.together : `${a.together} concurrent, ${a.apart} consecutive`;
/* Each total row gets the other results beside it, and the row for the maximum is called ordinary once there is another one. A result the entered facts fit goes first. */
const NONE = { range: 'Probation only', probation: 'None' },
  SHOWN = ['maximum', 'range', 'probation', 'minimum', 'fine'];
export function beside(t, list) {
  t.scenarios = list;
  /* A score can turn a range of probation into a range for a jail term. The totals then have no row for one of the two, so it says that there is none. */
  for (const k of Object.keys(NONE)) {
    const s = list.find(s => s.moves.includes(k) && s[k]);
    if (s && t.rows.length && !t.rows.some(r => r.key === k))
      t.rows.push({
        key: k,
        label: s[k].label,
        both: NONE[k],
        together: NONE[k],
        apart: NONE[k],
        gaps: [],
        none: true,
      });
  }
  const of = (s, r) =>
    s[r.key] ||
    (NONE[r.key] && !r.none ? { both: NONE[r.key], together: NONE[r.key], apart: NONE[r.key], gaps: [] } : null);
  /* A result that reads one fact both ways (like) is left out where the two readings agree. */
  const twin = s => list.find(q => q.id === s.like),
    said = new Set();
  let mixed = false;
  for (const r of SHOWN.map(k => t.rows.find(r => r.key === k)).filter(Boolean)) {
    const others = list
      .filter(s => s.moves.includes(r.key) && of(s, r) && !same(r, of(s, r)))
      .filter(s => !twin(s) || !same(of(s, r), of(twin(s), r)));
    /* The first figure says what it takes for granted, wherever another arrangement would change it. */
    r.gaps = [...new Set([...others.filter(s => s.base).map(s => s.base), ...r.gaps])];
    r.alts = others
      .map(s => ({
        ...of(s, r),
        id: s.id,
        family: s.family,
        status: s.status,
        named: s.named || '',
        label: s.label,
        charges: s.charges,
        section: s.section,
        if: s.if,
        chosen: s.chosen,
        also: r.key === 'maximum' ? s.also : null,
        still: s.still,
        cite: s.cite,
        /* What such a result supposes is told once, with the first figure it changes. Its name says the rest. */
        first: ARRANGED.has(s.family) && !said.has(s.id),
      }))
      .sort((p, q) => (q.status !== 'open') - (p.status !== 'open'));
    others.forEach(s => said.add(s.id));
    /* Each result changes one fact. Where two facts are open they can both hold, and the last result under the first such figure says so. The order of sentencing is part of the question about the event. */
    if (
      !mixed &&
      new Set(r.alts.filter(a => a.status !== 'found').map(a => (a.family === 'sameday' ? 'event' : a.family))).size > 1
    )
      mixed = r.alts[r.alts.length - 1].mixed = true;
    if (r.key === 'maximum' && r.alts.some(a => !ARRANGED.has(a.family))) {
      r.ordinary = true;
      r.label = 'Ordinary maximum';
    }
    if (r.key === 'fine' && r.alts.length) {
      r.ordinary = true;
      r.label = r.label.replace(/^F/, 'Ordinary f');
    }
  }
  return t;
}
