/* The totals once more for each other result that the facts bring or still leave open.
 * A scenario is one set of findings. It takes the branches (branches.mjs) of that set on every counted charge they reach, leaves every other charge as it is, and runs the same calculator again.
 * So its minimum, its maximum, its range and its fine always belong together, and an ordinary ceiling is never read beside another result's floor.
 *
 * What the answers or a court's ruling establish holds at the same time, so it makes one set (whole). Each of those results also stands by itself, for the case that the others fail.
 * A result that is still open is one more finding on top of that set. It is never worked out with the ordinary figures of a charge for which another result is established. */
import { Limits, Totals, cellAt, keepRc } from './index.mjs';
import { cash } from './fines.mjs';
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
/* A repeat-offender result that a conflict holds back (history.mjs). It has a name and a place in every total, and no figure, so the ordinary figures beside it are never read as the whole answer. */
export const HELD = 'Held back until the conflict is resolved';
const heldBack = items =>
  ['violent', 'sexual'].flatMap(family => {
    const on = items.filter(x => x.counted && (x.info.held || []).some(h => h.family === family));
    if (!on.length) return [];
    const { section, cite, url } = on[0].info.held.find(h => h.family === family),
      ids = on.map(x => x.id),
      charges = ids.length < items.filter(x => x.counted).length ? Totals.names(ids) : '',
      no = label => ({ label, together: HELD, apart: HELD, both: HELD, gaps: [], once: '' });
    return {
      id: family + '-held',
      family,
      held: true,
      like: '',
      ids,
      status: 'held',
      charges,
      named: `Repeat-offender result (${[charges, section].filter(Boolean).join(', ')})`,
      label: 'Repeat-offender result',
      if: 'the court’s ruling on earlier convictions stands',
      section,
      moves: ['maximum', 'minimum'],
      maximum: no('Maximum'),
      minimum: no('Mandatory minimum'),
      life: false,
      chosen: false,
      also: null,
      needs: ['which is right, the court’s ruling or the earlier convictions entered'],
      proof: '',
      still: '',
      cite,
      url,
    };
  });
/* ---- what is established ---- */
/* A score that may have to leave out a conviction fits only if no other conviction counts (prior.mjs), so it stays a question of its own. */
const isSettled = b => b.status !== 'open' && b.family !== 'prior',
  /* These set the grade, the gravity score or the maximum of a count for themselves. Two of them on one count are two answers to one question. */
  sets = b => !!(b.grade || b.ogs || b.entry || b.maximum || b.most),
  REGRADES = new Set(['grade', 'date']),
  /* Whether an open result (b) can hold on one count together with an established one (e). What a count of another grade would still bring is not known here. */
  goesWith = (b, e) => b.family !== e.family && !REGRADES.has(b.family) && !(sets(b) && sets(e)),
  /* The fine measured by a gain, 18 Pa.C.S. § 1101(8), and the one for a paid arson, § 3308(a). */
  MEASURED = new Set(['gain', 'paid']),
  /* The grade and the score first, then the minimums, then the fine, and life at the end, which leaves nothing to add. */
  turn = b => (b.life ? 3 : sets(b) ? 0 : MEASURED.has(b.family) ? 2 : 1),
  inOrder = (a, b) => FAMILY[a.family].order - FAMILY[b.family].order || a.rank - b.rank;
const AMOUNT = /\$[\d,]+(?:\.\d\d)?/g,
  cents = t => Math.max(0, ...(String(t).match(AMOUNT) || []).map(m => Math.round(+m.replace(/[$,]/g, '') * 100)));
/* Two measures of one fine are never added up. Section 3308(a) asks for the highest fine that § 1101 allows, and § 1101(8) can raise that, so the higher one stands in the words of § 3308(a). */
const oneFine = l => {
  const paid = l.find(b => b.family === 'paid') || l[0];
  /* A gain without an amount has no figure to compare. */
  return (
    l.find(b => !cents(b.fine)) || {
      ...paid,
      fine: paid.fine.replace(AMOUNT, cash(Math.max(...l.map(b => cents(b.fine))))),
    }
  );
};
/* One count with several results. The longer of two minimums and the higher of two maximums control (under, branches.mjs). Nothing on one count is added up. */
const others = (x, l) => {
  const fines = l.filter(b => MEASURED.has(b.family));
  return [...l.filter(b => !fines.includes(b)), ...(fines.length > 1 ? [oneFine(fines)] : fines)]
    .sort((a, b) => turn(a) - turn(b))
    .reduce(other, x);
};
/* How one result is told: its name, its condition and its source, with the counts it reaches. counted: how many counts the totals have. */
function tellOf(b, hits, counted) {
  const ids = hits.map(h => h.x.id),
    /* Counts with figures of their own, such as two gains, share the words for several. */
    shared = (k, several) => (b[several] && hits.some(h => h.b[k] !== b[k]) ? b[several] : b[k]);
  return {
    id: b.id,
    family: b.family,
    ids,
    /* One charge with a fact still open leaves the result open. */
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
    also: b.also,
    /* What an open score rests on. Two counts can have ends of their own. */
    unsure: [...new Set(hits.map(h => h.b.unsure).filter(Boolean))].join(' '),
    /* No figure of this range goes to the client. */
    unsettled: hits.some(h => h.b.ogsElse),
    ifLow: b.ifLow || '',
    needs: [...new Set(hits.flatMap(h => h.b.needs || []))],
    proof: b.proof,
    still: b.still || '',
    cite: b.cite,
    url: b.url,
  };
}
/* → { own: count → its established branches, parts: the results they come from }. most: a term that one episode brings only once is on every count that could be an episode of its own. */
export function settledOf(items, most) {
  const on = items.filter(x => x.counted),
    by = new Map(),
    own = new Map();
  on.forEach(x =>
    (x.info.branches || []).filter(isSettled).forEach(b => by.set(b.id, [...(by.get(b.id) || []), { x, b }])),
  );
  const parts = [...by.values()]
    .map(hits => ({ hits, b: hits.reduce((p, q) => (q.b.rank < p.b.rank ? q : p)).b }))
    .sort((p, q) => inOrder(p.b, q.b))
    .map(({ hits, b }) => {
      const once = b.once && hits.length > 1 && onceEach(hits);
      (once ? once[most ? 'most' : 'least'] : hits).forEach(h => own.set(h.x, [...(own.get(h.x) || []), h.b]));
      return { ...tellOf(b, hits, on.length), b, hits, once };
    });
  return { own, parts };
}
/* A maximum that is only the pair of a mandatory minimum is no limit: the court may impose a longer minimum, and the maximum is then twice that (branches.mjs, also). A figure that holds one is a figure “or more”, and never a ceiling. */
const paired = own => [...own.values()].flat().some(b => b.also && !b.life),
  open = (t, own) => {
    const m = t.maximum,
      more = s => (/^\d/.test(s || '') && !/ or more$/.test(s) ? s + ' or more' : s);
    return m && paired(own)
      ? { ...t, maximum: { ...m, together: more(m.together), apart: more(m.apart), both: more(m.both) } }
      : t;
  };
/* Every count with the results it has in one set of findings. */
export const withResults = (items, own) =>
  items.map(x => ({ ...(own.has(x) ? others(x, own.get(x)) : x), choice: x.counted }));
/* ---- a score that is not settled ---- */
/* A result can stand on one of two gravity scores (ogs and ogsElse, dui-after.mjs) [A04], or on what is left of a prior record score (prs and prsElse, prior.mjs) [A05]. Its range is then told for both ends, the lower first, each with the score it stands on. Neither is chosen. */
const SCORES = [
  ['ogs', 'OGS'],
  ['prs', 'PRS'],
];
/* → the scores of the lower end and of the higher one, [{ ogs: '13' }, { ogs: '14' }], or null where nothing is open. */
export const bothScores = b => {
  const on = SCORES.filter(([k]) => b[k + 'Else']),
    pair = k => [+b[k], +b[k + 'Else']].sort((p, q) => p - q).map(String);
  return on.length ? [0, 1].map(i => Object.fromEntries(on.map(([k]) => [k, pair(k)[i]]))) : null;
};
/* “OGS 13”, “PRS 0” or “OGS 13 and PRS 0”. l: one end of each result in the set. */
export const scoreName = (...l) =>
  SCORES.map(([k, name]) => [name, [...new Set(l.map(e => e[k]).filter(Boolean))].sort((p, q) => p - q)])
    .filter(([, of]) => of.length)
    .map(([name, of]) => `${name} ${of.join(' and ')}`)
    .join(' and ');
export const eitherWords = (a, b, [low, high]) => (a === b ? a : `${a} with ${low}, or ${b} with ${high}`);
/* “12 to 18 months with OGS 13, or 16 to 22 months with OGS 14” → [[“12 to 18 months”, “OGS 13”], [“16 to 22 months”, “OGS 14”]] */
const NAME = '((?:OGS|PRS) \\d+(?: and (?:PRS )?\\d+)*)',
  EITHER = new RegExp(`^(.+?) with ${NAME}, or (.+?) with ${NAME}$`);
export const eitherOf = t => {
  const m = EITHER.exec(t || '');
  return m && [m.slice(1, 3), m.slice(3, 5)];
};
/* What an open score rests on, without the reason for each gravity score, which stands with the notes of the charge (dui-after.mjs). */
export const doubtOf = t => t.replace(/ OGS \d+ is the DUI omnibus score [^.]*\. OGS \d+ adds [^.]*\./g, '');
/* kind: which score is open. A gravity score that nobody has settled gives the client no figure at all (plain.js). For a prior record score the client reads the lower end alone (low), with the condition that belongs to it. */
const twice = (low, high, names, kind) => {
  const out = { ...low };
  for (const k of ['range', 'probation']) {
    const [p, q] = [low[k], high[k]];
    if (!p || !q || same(p, q)) continue;
    const one = p.both && q.both,
      way = side => eitherWords(p.both || p[side], q.both || q[side], names);
    out[k] = {
      ...p,
      both: one ? eitherWords(one, q.both, names) : '',
      together: way('together'),
      apart: way('apart'),
      either: kind,
      low: { both: p.both, together: p.together, apart: p.apart },
    };
  }
  return out;
};
/* The figures of every count with one set of findings. */
function workedOut(items, own) {
  const once = own => {
      const set = withResults(items, own);
      return open(figuresOf(finish(Totals.total(set), set)), own);
    },
    ends = [...own.values()].flat().map(bothScores).filter(Boolean);
  if (!ends.length) return once(own);
  const at = i =>
    new Map([...own].map(([x, l]) => [x, l.map(b => (bothScores(b) ? { ...b, ...bothScores(b)[i] } : b))]));
  return twice(
    once(at(0)),
    once(at(1)),
    [0, 1].map(i => scoreName(...ends.map(e => e[i]))),
    ends.some(([e]) => e.ogs) ? 'ogs' : 'prs',
  );
}
/* The figures of some counts with everything that is established on them, and which results that is (with). choice: whether a count carries a sentence. */
export function established(items) {
  const l = items.map(x => ({ ...x, counted: x.choice })),
    { own, parts } = settledOf(l),
    counted = l.filter(x => x.counted).length;
  return { ...workedOut(l, own), with: partsIn(own, parts, counted) };
}
const holds = (own, h) => (own.get(h.x) || []).includes(h.b);
/* The established results that are in a set of findings, each with the counts on which it is. */
const partsIn = (own, parts, counted) =>
  parts
    .map(p => ({ p, hits: p.hits.filter(h => holds(own, h)) }))
    .filter(({ hits }) => hits.length)
    .map(({ p, hits }) => tellOf(p.b, hits, counted));

/* A term that one criminal episode brings only once is counted once, and the figure says what separate episodes would bring. */
const onceWords = (life, r, wide) =>
  life
    ? 'Life is counted once. Whether each of these charges carries its own life term is not settled.'
    : 'One criminal episode brings only one such term, so it is counted once. What the other crimes of violence then carry is not settled.' +
      (wide && !same(r, wide)
        ? ` If the charges came from separate episodes, each can carry its own: ${wide.both || wide.apart} consecutive.`
        : '');
/* t: the figures of a result. once: what onceEach() said of it. wide: the figures with every episode of its own. */
const figures = (t, once, wide, life) =>
  Object.fromEntries(
    KEYS.map(k => [
      k,
      t[k] && {
        ...t[k],
        once: once && once.least.length < once.all ? onceWords(life, t[k], wide && wide[k]) : '',
      },
    ]),
  );

/* items: what Totals.total() was given, after it has decided which ones count. */
export function scenarios(items) {
  return [...heldBack(items), ...results(items)];
}
function results(items) {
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
  const counted = items.filter(x => x.counted).length,
    run = own => workedOut(items, own),
    sure = settledOf(items),
    base = sure.parts.length ? run(sure.own) : null,
    whole = wholeOf({ ...sure, items, run, base, counted, loose: id => found.get(id).some(h => !isSettled(h.b)) });
  return [
    ...(whole ? [whole] : []),
    ...[...found]
      .sort(([p], [q]) => inOrder(lead.get(p), lead.get(q)))
      .map(([id, l]) => {
        const b = lead.get(id),
          hits = on.flatMap(x => l.filter(h => h.x === x)),
          once = b.once && hits.length > 1 && { ...onceEach(hits), all: hits.length },
          settled = hits.every(h => isSettled(h.b)),
          alone = l => new Map(l.map(h => [h.x, [h.b]])),
          /* An open result with what is established beside it. On its own counts it takes the place of a result of its own kind, and of any other that cannot hold with it. */
          upon = (own, keep) => l => {
            const all = new Map(own);
            hits.forEach(h =>
              all.set(
                h.x,
                (own.get(h.x) || []).filter(e => (l.includes(h) ? keep(h.b, e) : e.family !== h.b.family)),
              ),
            );
            l.forEach(h => all.get(h.x).push(h.b));
            return all;
          };
        let set = settled || !base ? alone : upon(sure.own, goesWith),
          over = settled ? null : base,
          t = run(set(once ? once.least : hits));
        /* What is established on its own counts already goes further. The result is then worked out for the case that this fails there, with what is established on the other counts. */
        if (over && hits.some(h => sure.own.has(h.x)) && movesOf(b).every(k => same(t[k], base[k]))) {
          const rest = new Map([...sure.own].filter(([x]) => !hits.some(h => h.x === x)));
          set = upon(rest, () => false);
          over = rest.size ? run(rest) : null;
          t = run(set(once ? once.least : hits));
        }
        const own = set(once ? once.least : hits),
          wide = once && once.most.length > once.least.length ? run(set(once.most)) : null,
          parts = settled ? [] : partsIn(own, sure.parts, counted);
        return {
          ...tellOf(b, hits, counted),
          like: b.like || '',
          ...figures(t, once, wide, b.life),
          life: [...own.values()].flat().some(e => e.life),
          chosen: !!b.chosen,
          /* over: the figures that this result is one more finding to. with: the established results in it. */
          over,
          with: parts,
          settled,
          /* An established result by itself, where there is more than one. */
          alone: !!whole && settled,
          /* One more finding on top of all of them. */
          upon: !settled && parts.length > 1 && parts.length === sure.parts.length,
          /* What is established on its own counts was left out, because the two may not go together. A total could then be higher still. */
          less:
            !settled &&
            !!base &&
            hits.some(h => (sure.own.get(h.x) || []).some(e => e.family !== h.b.family && !goesWith(h.b, e))),
        };
      }),
  ];
}
/* Every established result at once, which is what the case comes to if all of them hold. One result alone needs no line for all, unless it is still open for a further count (loose), because its own line then speaks for that count too.
   Each part keeps the figures it brings by itself (by) and those that are left without it (without), so that a line names only the parts that move it. */
function wholeOf({ own, parts, items, run, base, counted, loose }) {
  if (parts.length < 2 && !(parts.length && loose(parts[0].id))) return null;
  const several = parts.length > 1,
    keep = f => new Map([...own].map(([x, l]) => [x, l.filter(f)]).filter(([, l]) => l.length)),
    from = p => b => p.hits.some(h => h.b === b),
    once = parts.find(p => p.once),
    more = parts.some(p => p.once && p.once.most.length > p.once.least.length);
  return {
    ...parts[0],
    id: several ? 'together' : parts[0].id + '-entered',
    family: several ? 'together' : parts[0].family,
    like: '',
    whole: true,
    ids: [...new Set(parts.flatMap(p => p.ids))].sort((a, b) => a - b),
    status: parts.every(p => p.status === 'found') ? 'found' : 'fits',
    moves: KEYS.filter(k => parts.some(p => p.moves.includes(k))),
    ...figures(
      base,
      once && { ...once.once, all: once.hits.length },
      more ? run(settledOf(items, true).own) : null,
      once && once.b.life,
    ),
    life: [...own.values()].flat().some(e => e.life),
    chosen: false,
    over: null,
    with: [],
    settled: true,
    alone: false,
    upon: false,
    less: false,
    parts: parts.map(p => ({
      ...tellOf(p.b, p.hits, counted),
      ...(several && { by: run(keep(from(p))), without: run(keep(b => !from(p)(b))) }),
    })),
  };
}
/* Results that turn on which counts came from one event, on how a count ended, or on which was sentenced first. They change what is counted, not what one charge can bring, and each has a name of its own. */
export const ARRANGED = new Set(['event', 'outcome', 'sameday']);
/* How another result is named beside a figure: “With two or more earlier crimes of violence (charge 1, § 9714)”. One that fits what was entered says so, and one that stands without the other established ones says that it stands alone.
   A result with others in it names each: “With … (charge 1, § 9718), and … (charge 2, §§ 3803, 3804), together”. One more finding on top of several is named by itself, because the line for all of them stands first. */
const AS = { fits: ', as entered', found: ', as the court ruled' },
  oneName = (p, alone) =>
    `${p.label.charAt(0).toLowerCase() + p.label.slice(1)}${alone ? ' alone' : ''}${AS[p.status] || ''} (${[
      p.charges,
      p.section,
    ]
      .filter(Boolean)
      .join(', ')})`;
export function altName(a) {
  if (a.held) return a.named;
  const [first, ...rest] = a.parts || [a, ...(a.with || [])],
    start = first.named || 'With ' + oneName(first, a.alone);
  if (!rest.length) return start;
  if (a.upon) return `${start}, on top of the combined result`;
  const more = rest.map(p => oneName(p)).join(', and ');
  return /^Without /.test(start) ? `${start}, with ${more}` : `${start}, and ${more}, together`;
}
/* Its condition, to stand after “if”. */
const ifOf = (parts, alone) => (alone ? 'only this is so: ' : '') + parts.map(p => p.if).join(', and if ');
export const MIXED =
    'Each of these results changes one fact. If more than one applies, a total can be higher than any shown here.',
  MIXED_ON =
    'Each open result adds one fact to what was entered or ruled on. If more than one of them applies, a total can be higher than any shown here.';
/* Two scores that each may have to leave a conviction out lower the total together, and neither is worked out with the other [A05]. */
const lowerToo = t => t.replace('higher than', 'higher or lower than');
export const isMixed = g => [MIXED, MIXED_ON].some(t => g === t || g === lowerToo(t));
/* on: the open facts are added to established ones. lower: a total can also be lower than those shown. */
export const mixedOf = g => ({ on: /^Each open result/.test(g), lower: / or lower /.test(g) });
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
        a.unsure,
        a.mixed,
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
  SHOWN = ['maximum', 'range', 'probation', 'minimum', 'fine'],
  joined = l => [...new Set(l.filter(Boolean))].join('; ');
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
      (NONE[r.key] && !r.none ? { both: NONE[r.key], together: NONE[r.key], apart: NONE[r.key], gaps: [] } : null),
    /* A result that reads one fact both ways (like) is left out where the two readings agree. */
    twin = s => list.find(q => q.id === s.like),
    whole = list.find(s => s.whole),
    said = new Set();
  const scores = new Set(list.filter(s => s.family === 'prior').map(s => s.id)).size > 1;
  let mixed = false;
  for (const r of SHOWN.map(k => t.rows.find(r => r.key === k)).filter(Boolean)) {
    /* The established results that move this row, alone or with the others. */
    const moving =
      whole && whole.parts.length > 1
        ? whole.parts.filter(p => !same(of(p.by, r), r) || !same(of(p.without, r), of(whole, r))).map(p => p.id)
        : null;
    let others = list
      .filter(s => s.moves.includes(r.key) && of(s, r) && !same(s.over ? of(s.over, r) : r, of(s, r)))
      .filter(s => !twin(s) || !same(of(s, r), of(twin(s), r)));
    /* Where one established result by itself comes to the same as all of them, it is the one that is named. */
    const lead = others.includes(whole)
      ? others.find(s => s.alone && same(of(s, r), of(whole, r))) || whole
      : others.find(s => s.alone);
    if (lead && lead !== whole) others = [lead, ...others.filter(s => s !== whole && s !== lead)];
    /* The first figure says what it takes for granted, wherever another arrangement would change it. */
    r.gaps = [...new Set([...others.filter(s => s.base).map(s => s.base), ...r.gaps])];
    const unsure = new Set();
    r.alts = others
      .map(s => {
        const parts = s.held
            ? [s]
            : s.whole
            ? s.parts.filter(p => !moving || moving.length < 2 || moving.includes(p.id))
            : [s, ...s.with.filter(p => (moving ? moving.includes(p.id) : s.over && !same(of(s.over, r), r)))],
          alone = s.alone && s !== lead,
          told = alone && lead === whole,
          doubt = r.key === 'range' ? parts.map(p => p.unsure).filter(u => u && !unsure.has(u)) : [],
          also = r.key === 'maximum' && !told ? (s.whole ? parts : [s]).map(p => p.also).filter(Boolean) : [];
        doubt.forEach(u => unsure.add(u));
        return {
          ...of(s, r),
          id: s.id,
          family: s.family,
          status: s.status,
          held: !!s.held,
          whole: !!s.whole,
          settled: !!s.settled,
          named: s.named || '',
          parts,
          alone,
          /* A row that only one of them moves names that one. */
          upon: !!s.upon && parts.length > 2,
          label: s.label,
          charges: s.charges,
          section: joined(parts.map(p => p.section)),
          if: ifOf(parts, alone),
          chosen: s.chosen,
          also: also.length
            ? {
                text: also.map(a => a.text).join(' '),
                each: also.map(a => a.text),
                cite: joined(also.map(a => a.cite)),
                url: also[0].url,
              }
            : null,
          unsure: doubt.join(' '),
          unsettled: parts.some(p => p.unsettled),
          /* The condition of the lower end alone, for the client. */
          ifLow: parts.some(p => p.ifLow)
            ? ifOf(
                parts.map(p => ({ if: p.ifLow || p.if })),
                alone,
              )
            : '',
          still: told
            ? ''
            : [...new Set((s.whole ? parts : [s]).filter(p => p.status === 'fits').map(p => p.still))].join(' '),
          cite: joined(parts.map(p => p.cite)),
          /* What such a result supposes is told once, with the first figure it changes. Its name says the rest. */
          first: (ARRANGED.has(s.family) || s.family === 'prior') && !said.has(s.id),
          less: !!s.less,
        };
      })
      .sort((p, q) => (q.status !== 'open') - (p.status !== 'open'));
    others.forEach(s => said.add(s.id));
    /* Every established result is in the first line, and every open one is one more fact. Where two facts are open they can both hold, and the last result under the first such figure says so. The order of sentencing is part of the question about the event. */
    const open = r.alts.filter(a => !a.held && !a.settled);
    if (
      !mixed &&
      (new Set(open.map(a => (a.family === 'sameday' ? 'event' : a.family === 'prior' ? a.id : a.family))).size > 1 ||
        open.some(a => a.less))
    )
      mixed = r.alts[r.alts.length - 1].mixed = (scores ? lowerToo : t => t)(
        open.some(a => a.parts.length > 1) ? MIXED_ON : MIXED,
      );
    if (r.key === 'maximum' && r.alts.some(a => !ARRANGED.has(a.family))) {
      r.ordinary = true;
      r.label = 'Ordinary maximum';
    }
    /* Beside a minimum that a conflict holds back, “none found” is only what the rest of the law gives. */
    if (r.key === 'minimum' && r.alts.some(a => a.held)) r.label = OTHERWISE.minimum;
    if (r.key === 'fine' && r.alts.length) {
      r.ordinary = true;
      r.label = r.label.replace(/^F/, 'Ordinary f');
    }
  }
  return t;
}
