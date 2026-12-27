/* A saved case and the version of the law it was worked out with.
   Each count is stored with the permanent record of its line (registry.mjs), and the case with the version of the rules and the figures it showed. When a later version opens it, nothing is worked out anew in silence:
     a line with new words or a new score keeps its count, and the old figures stand beside the new ones until someone has looked at them;
     a line that could be one of several, or that is no longer listed, is not calculated. The count stays with its old figures, and only a person takes it out or says which line it is.
   In the app a case holds only counts it can calculate. The others are in “aside”. In the store they stand in their own place in the list. There is no screen here. */
import { release } from 'virtual:versions';
import { LABELS, changesOf, findLine, recordOf, rowsOf } from '../engine/registry.mjs';
import { entry, ownKnown } from '../engine/index.mjs';
import { ownId } from '../engine/unlisted.mjs';
import { stamp as clockAt } from '../engine/calendar.mjs';
import { plansApart } from '../engine/duties.mjs';
import { risksOf } from '../engine/risks.mjs';
import registry from '../data/registry.json';
import { checked } from './data.js';
import { byArea, cap, caseView, lineName, linesOf, maxLine, nameOf, rangeLine } from './model.js';
import { isClosed } from './currency.js';
import { outcome } from './outcome.js';
import { print, renew } from './checks.js';
import { same } from './merge.js';

export const LAW = {
  app: __VERSION__,
  engine: release.engine.slice(0, 16),
  rules: release.rules.slice(0, 16),
  checked: checked || '',
};
const SIDES = ['charges', 'offer', 'was'];

/* ---- which line a stored count is ---- */
/* The first versions could hand a charge over by its number alone. Their list is the one the IDs were made from, so the number names the ID (registry.mjs). */
let first = null;
const byNumber = n => (first ||= rowsOf(registry))[n];
/* The record of a line that the app itself adds to the Commission's list (unlisted.mjs). */
const ownRecord = key => {
  const e = entry(ownId(key));
  return { id: e.id, ...Object.fromEntries(['cite', 'desc', 'cls', 'ogs', 'pog'].map(f => [f, e[f] || ''])) };
};
const NOTHING = { entry: null, before: null, now: null, changes: [], choices: [] };
function ownLine(x) {
  const key = x.spec.own;
  if (!ownKnown(ownId(key)))
    return { ...NOTHING, status: 'gone', before: x.rec || { cite: '', of: '', desc: 'Offense “' + key + '”' } };
  const now = ownRecord(key),
    changes = x.rec ? changesOf(x.rec, { ...x.rec, ...now }) : [];
  return {
    ...NOTHING,
    status: !changes.length ? 'same' : changes.some(c => !['cite', 'desc'].includes(c.field)) ? 'rescored' : 'reworded',
    before: x.rec || now,
    now,
    changes,
  };
}
/* Where a stored count stands in this version's list. A charge chosen by grade or score has no line. */
export function lineOf(x) {
  if (x.spec.own !== undefined && x.spec.own !== null) return ownLine(x);
  if (x.spec.offense === undefined) return { ...NOTHING, status: 'same' };
  /* Stored by this version: the same number, ID and words. */
  if (x.rec && same(recordOf(x.spec.offense), x.rec))
    return { ...NOTHING, status: 'same', entry: x.spec.offense, before: x.rec, now: x.rec };
  return findLine(x.rec || x.line || byNumber(x.spec.offense)) || { ...NOTHING, status: 'gone' };
}
const FOUND = ['same', 'reworded', 'rescored'];

/* ---- the form in the store ---- */
export const isCharge = x => !!x && !!x.spec && typeof x.spec === 'object',
  isCase = c =>
    !!c &&
    Array.isArray(c.charges) &&
    c.charges.every(isCharge) &&
    (!Array.isArray(c.offer) || c.offer.every(isCharge));
export const packOne = x => {
  if (!isCharge(x)) return x;
  const { figures, left, ...rest } = x;
  if (x.spec.own !== undefined && x.spec.own !== null)
    return ownKnown(ownId(x.spec.own)) ? { ...rest, rec: ownRecord(x.spec.own) } : rest;
  if (x.spec.offense === undefined) return x;
  const rec = recordOf(x.spec.offense),
    /* The line it was filed under is stored in the same way, because a later list can number it differently. */
    filed = x.filed && x.filed.offense !== undefined ? { filed: packOne({ spec: x.filed }) } : {};
  return { ...rest, ...filed, line: lineName(x.spec.offense), ...(rec && { rec }) };
};
export function pack(c) {
  const { aside = [], ...rest } = c,
    all = where => {
      if (!Array.isArray(c[where])) return c[where];
      const l = c[where].map(packOne);
      aside
        .filter(a => a.side === where)
        .sort((a, b) => a.place - b.place)
        .forEach(({ side, place, why, was, choices, ...x }) => l.splice(Math.min(place, l.length), 0, x));
      return l;
    };
  return { ...rest, charges: all('charges'), offer: all('offer') ?? null, was: all('was') || [] };
}
/* A charge as it is stored, back in the form the app works with. null: it needs a person first. */
export const unpackOne = x => {
  if (!isCharge(x)) return null;
  const at = lineOf(x),
    { rec, line, figures, left, filed, ...rest } = x,
    was = filed && unpackOne(filed);
  if (was) rest.filed = was.spec;
  return !FOUND.includes(at.status)
    ? null
    : at.entry === null
    ? rest
    : { ...rest, spec: { ...rest.spec, offense: at.entry } };
};
/* blank: an empty case, for the fields that an older version did not have. */
export function unpack(stored, blank) {
  const aside = [],
    all = where =>
      (stored[where] || []).filter(isCharge).flatMap((x, place) => {
        const one = unpackOne(x);
        if (one) return [one];
        const at = lineOf(x),
          shown = x.figures || seenIn(stored.shown, where, x.uid);
        aside.push({
          ...x,
          ...(shown && { figures: shown }),
          side: where,
          place,
          why: at.status,
          was: at.before,
          choices: at.choices,
        });
        return [];
      });
  const c = {
    ...blank,
    ...stored,
    law: stored.law || null,
    shown: stored.shown || null,
    charges: all('charges'),
    offer: Array.isArray(stored.offer) ? all('offer') : null,
    was: Array.isArray(stored.was) ? all('was') : [],
    /* A delivery that was still to come when the case was saved is a plan. The app before this one kept it as if the notice had been given. */
    events: Array.isArray(stored.events)
      ? stored.updated
        ? plansApart(stored.events, clockAt(stored.updated))
        : stored.events
      : [],
    risks: risksOf(stored),
  };
  delete c.aside;
  if (aside.length) c.aside = aside;
  /* Looked at in another window. */
  if (c.before && (c.earlier || []).some(x => x.id === c.before.id)) delete c.before;
  /* The day of the last change stands for the day the checks were taken off, so every window that opens the case says the same. */
  renew(c, c, stored.updated || 0);
  return c;
}
const seenIn = (shown, where, uid) =>
  shown && ((shown[where === 'offer' ? 'offer' : 'charged'] || {}).counts || []).find(x => x.uid === uid);

/* ---- the figures ---- */
export const SAYS = {
  grade: 'Grade',
  gravity: 'Offense gravity score',
  prior: 'Prior record score',
  range: 'Standard range',
  aggravated: 'Aggravated range',
  mitigated: 'Mitigated range',
  maximum: 'Longest sentence',
  minimum: 'Mandatory minimum',
  depends: 'Results that turn on a fact',
  fine: 'Fine',
};
const span = t =>
    !t
      ? ''
      : t.life
      ? 'life'
      : [t, ...(t.plus || [])].map(p => `${p.n} ${p.n === 1 ? p.unit.slice(0, -1) : p.unit}`).join(' '),
  /* What a line of words says in numbers. */
  numbers = t =>
    (String(t || '').match(/\d[\d,.]*|life|year|month|day|hour|\bRS\b|\bno(?:ne|t)?\b/gi) || [])
      .join(' ')
      .toLowerCase();
/* What the app shows for one side: in the words on the screen, and beside each a print of the figure itself, so that new words alone are not taken for a new figure. */
function figuresOf(c, side) {
  const v = caseView(c, side);
  return {
    counts: v.views.map(x => {
      const o = outcome(x),
        { printed, source, aggravated, mitigated, ...range } = o.range || {},
        { source: at, ...minimum } = o.minimum || {},
        says = {
          grade: o.grade,
          gravity: String(x.row.ogs ?? ''),
          prior: x.prs ?? 'not set',
          range: rangeLine(x),
          aggravated: x.agg || '',
          mitigated: x.mit || '',
          maximum: maxLine(x),
          minimum: (x.min && x.min.text) || '',
          depends: o.conditional
            .map(k => {
              const figures = [
                k.minimum && 'at least ' + span(k.minimum),
                k.maximum &&
                  (k.maximum.orMore ? `a maximum of ${span(k.maximum)} or more` : 'at most ' + span(k.maximum)),
              ].filter(Boolean);
              /* A result that is held back says so in sentences of its own and has no figure to name. */
              return !figures.length && /\.$/.test(k.when)
                ? cap(k.when).slice(0, -1)
                : `${cap(k.when)}: ${figures.join(', ') || 'another result'}`;
            })
            .join('. '),
          fine: x.fine || '',
        },
        figures = {
          grade: o.grade,
          gravity: says.gravity,
          prior: says.prior,
          range,
          aggravated: numbers(aggravated),
          mitigated: numbers(mitigated),
          maximum: o.maximum,
          minimum,
          depends: o.conditional.map(k => [k.id, k.status, k.minimum, k.maximum, k.mayAlso]),
          fine: o.fine,
        };
      /* The day of the offense can put a count outside the app (currency.js). An empty figure would read as “none.” */
      if (isClosed(x))
        for (const k of Object.keys(says)) if (!['grade', 'prior'].includes(k)) says[k] = 'Not calculated';
      return {
        uid: x.uid,
        id: x.id,
        title: x.title.filter(Boolean).join(': '),
        name: nameOf(x.row),
        counted: !!x.counted,
        ...(isClosed(x) && { closed: x.row.none.text }),
        says,
        prints: Object.fromEntries(Object.entries(figures).map(([k, f]) => [k, print(f)])),
      };
    }),
    totals: ((v.totals && v.totals.rows) || [])
      .flatMap(linesOf)
      .map(r => [
        r.name,
        r.both || (r.together === r.apart ? r.together : `${r.together} concurrent, ${r.apart} consecutive`),
      ]),
    areas: byArea(v.consequences, c.profile || {}).map(a => [a.label, a.status, a.headline]),
    rules: print(v.consequences.map(m => m.rule.id + ' ' + m.status).sort()),
  };
}
/* It goes through the store, so it holds nothing that JSON would drop. */
export const shownBy = c =>
  JSON.parse(JSON.stringify({ charged: figuresOf(c, 'charged'), ...(c.offer && { offer: figuresOf(c, 'offer') }) }));
const countsDiffer = (a, b) =>
    !b || a.counted !== b.counted || Object.keys(SAYS).some(k => a.prints[k] !== b.prints[k]),
  sideDiffers = (a, b) =>
    !b ||
    a.rules !== b.rules ||
    a.counts.length !== b.counts.length ||
    a.counts.some(x =>
      countsDiffer(
        x,
        b.counts.find(y => y.uid === x.uid),
      ),
    ) ||
    a.totals.length !== b.totals.length ||
    a.totals.some((x, i) => numbers(x[1]) !== numbers(b.totals[i][1]));
const differ = (then, now) => Object.keys(then).some(k => sideDiffers(then[k], now[k]));

/* ---- what an earlier version showed ---- */
/* So many earlier results stay with a case. */
const KEEP = 6;
const inputs = ({ before, earlier, split, law, shown, rev, seen, by, era, past, checks, page, ...x }) => x;
/* c: the case as opened, from stored. It gets “before” when this version says something else than the one that stored it. light: nothing is known to differ, but no figures were kept. From then on the case belongs to this version, and it is not compared again. */
export function compared(c, stored = pack(c), figures = true) {
  const law = stored.law || null;
  if (law && law.engine === LAW.engine && law.rules === LAW.rules) return c;
  const all = SIDES.flatMap(k => stored[k] || []).filter(isCharge),
    moved = all.some(x => lineOf(x).status !== 'same'),
    now = { ...c, law: LAW, shown: null };
  /* Working out the figures takes a moment, so for a list of cases it waits until one of them is opened. */
  if (!moved && !figures) return c;
  if (!all.length) return now;
  try {
    if (!moved && stored.shown && !differ(stored.shown, shownBy(c))) return now;
  } catch {
    return c; // it cannot be worked out, and the screen says so
  }
  const old = { law, shown: stored.shown || null, saved: stored.updated || 0, inputs: inputs(stored) },
    before = { id: print(old), ...old, ...(!moved && !stored.shown && { light: true }) },
    earlier = c.earlier || [];
  if (earlier.some(x => x.id === before.id)) return now;
  /* A second new version before anybody looked at the first difference: the oldest result stays the one to look at. */
  return c.before ? { ...now, earlier: [...earlier, before].slice(-KEEP) } : { ...now, before };
}
/* A stored case, ready to work with. listed: without its figures. */
export const opened = (stored, blank) => compared(unpack(stored, blank), stored),
  listed = (stored, blank) => compared(unpack(stored, blank), stored, false);
/* A case on its way into the store says what it shows and with which version. What an earlier version showed goes along as “before” if nobody has looked at the difference yet. A case that cannot be worked out is stored without figures. */
export function stamp(packed, blank) {
  try {
    const c = opened(packed, blank);
    return {
      ...packed,
      ...(c.before && { before: c.before }),
      ...(c.earlier && { earlier: c.earlier }),
      law: LAW,
      shown: shownBy(c),
    };
  } catch {
    return packed;
  }
}
/* The words of a line that this version does not list. */
export const wordsOf = b => (b ? [b.of, b.desc].filter(Boolean).join(': ') || b.cite || '' : '');
/* A row of the totals names its charge only where there is more than one: “With one earlier crime of violence (charge 1, § 9714).” Here it always does, so that a row is found again when another count joins or leaves the totals. */
const rowName = (side, name) => {
  const l = side.counts.filter(x => x.counted);
  return l.length === 1 ? name.replace(/\((?=§)/, `(charge ${l[0].id}, `) : name;
};
/* The old result beside the new one, worked out from the old inputs. */
export function differences(b, blank) {
  const { law, shown, saved, inputs: old } = b,
    now = shownBy(unpack({ ...old, checks: {}, past: [] }, blank));
  const sides = [
    ['charged', 'charges', 'As charged'],
    ['offer', 'offer', 'Offer'],
  ]
    .filter(([, where]) => (old[where] || []).length)
    .map(([k, where, label]) => {
      const was = shown && shown[k],
        is = now[k],
        counts = old[where].filter(isCharge).map((x, i) => {
          const at = lineOf(x),
            a = (was && was.counts.find(y => y.uid === x.uid)) || null,
            n = is.counts.find(y => y.uid === x.uid) || null;
          return {
            uid: x.uid,
            id: (a && a.id) || i + 1,
            status: at.status,
            title: (a || n || {}).title || wordsOf(at.before),
            name: (a || n || {}).name || (at.before || {}).cite || '',
            changes: at.changes.filter(c => c.field !== 'src').map(c => ({ ...c, label: LABELS[c.field] })),
            figures:
              a && n
                ? Object.keys(SAYS)
                    .filter(s => a.prints[s] !== n.prints[s])
                    .map(s => ({ label: SAYS[s], before: a.says[s], now: n.says[s] }))
                : [],
            before: a,
            now: n,
          };
        });
      return {
        side: k,
        label,
        counts,
        totals: !was
          ? []
          : was.totals.flatMap(([name, a]) => {
              const n = (is.totals.find(x => rowName(is, x[0]) === rowName(was, name)) || [])[1];
              return numbers(a) === numbers(n) ? [] : [{ label: name, before: a, now: n || 'Not calculated' }];
            }),
        areas:
          !was || was.rules === is.rules
            ? []
            : is.areas.flatMap(([name, status, line]) => {
                const a = was.areas.find(x => x[0] === name);
                return a && a[1] === status && a[2] === line ? [] : [{ label: name, before: a ? a[2] : '', now: line }];
              }),
        /* A rule came or went, or has another status, and no headline shows it. */
        rules: !!was && was.rules !== is.rules,
      };
    });
  return { law, now: LAW, saved, figures: !!shown, sides };
}

/* ---- what a person has to say first ---- */
/* Counts that could be one of several lines and wait for an answer. */
export const asked = c => (c.aside || []).filter(x => x.why === 'ambiguous' && !x.left);
/* Counts this version cannot calculate, on one side. */
export const notCalculated = (c, side = c.side) =>
  (c.aside || []).filter(x => x.side === (side === 'offer' && c.offer ? 'offer' : 'charges'));
export const unread = c => !!(c.before && !c.before.light) || asked(c).length > 0;
/* These change a copy of the case. The old inputs, version and figures stay in “earlier”. */
export function accept(c) {
  if (!c.before) return;
  c.earlier = [...(c.earlier || []).filter(x => x.id !== c.before.id), c.before].slice(-KEEP);
  delete c.before;
}
export function dropAside(c, uid) {
  c.aside = (c.aside || []).filter(a => a.uid !== uid);
  if (!c.aside.length) delete c.aside;
}
/* line: the entry of the line a person picked, or null to leave the count out of the calculation. */
export function answer(c, uid, line) {
  const x = (c.aside || []).find(a => a.uid === uid);
  if (!x) return;
  if (line === null) {
    c.aside = c.aside.map(a => (a === x ? { ...a, left: true } : a));
    return;
  }
  const { side, place, why, was, choices, rec, line: name, figures, left, ...rest } = x,
    list = c[side] || (c[side] = []),
    /* Its place counts the ones that are still aside. */
    at = place - c.aside.filter(a => a.side === side && a.place < place).length;
  list.splice(Math.min(at, list.length), 0, { ...rest, spec: { offense: line } });
  dropAside(c, uid);
}
