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
import { EXCLUDED } from '../engine/prior.mjs';
import { cautionOf, eachOnce, sinceOf, withoutSince } from '../engine/scenarios.mjs';
import { CORRECTION, IN_CODE } from '../engine/sources.mjs';
import { risksOf } from '../engine/risks.mjs';
import registry from '../data/registry.json';
import { checked } from './data.js';
import {
  NEITHER,
  aboutOf,
  assumedWords,
  byArea,
  cap,
  caseView,
  charge,
  chargesOf,
  codeLine,
  isSource,
  lineName,
  linesOf,
  maxLine,
  nameOf,
  rangeLine,
  rangesLine,
} from './model.js';
import { isClosed, wrongDay } from './currency.js';
import { outcome } from './outcome.js';
import { print, renew } from './checks.js';
import { isOut } from './counts.js';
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
  /* The print beside it is the one of the ordinary minimum, so a ruled one never takes its place. What it brings is compared with the results that turn on a fact. */
  minimumOf = m =>
    !m ? '' : m.ruled ? `${m.own.text.replace(/\.$/, '')}, or ${m.ruled.text} as the court ruled` : m.text || '',
  /* What a line of words says in numbers. */
  numbers = t =>
    (String(t || '').match(/\d[\d,.]*|life|year|month|day|hour|\bRS\b|\bno(?:ne|t)?\b/gi) || [])
      .join(' ')
      .toLowerCase();
/* A total that is only a floor is another figure than the same one without “or more.” The prints of a charge are kept with the case and compared as they are, so this is for the totals alone. */
const totalOf = t => numbers(String(t || '').replace(/\bor more\b/g, 'or 0'));
const MERGER = 'merger-general depends';
/* The other printed score of a line turns on no fact, and its range stands beside the first one. */
const waitsOf = o => o.conditional.filter(k => k.id !== IN_CODE),
  /* The results that turn on a fact, each in a sentence. x: the charge. A result of a later law says from which day on it is there, unless its condition does. */
  dependsLine = (x, waits) =>
    waits
      .map(k => {
        const figures = [
            k.minimum && 'at least ' + span(k.minimum),
            k.maximum && (k.maximum.orMore ? `a maximum of ${span(k.maximum)} or more` : 'at most ' + span(k.maximum)),
          ].filter(Boolean),
          since = sinceOf(x.info.branches.find(b => b.id === k.id) || {});
        /* A result that is held back says so in sentences of its own and has no figure to name. */
        return !figures.length && /\.$/.test(k.when)
          ? cap(k.when).slice(0, -1)
          : `${
              !/^[a-z§]/.test(k.when) ? k.when : `${k.status === 'found' ? 'The court ruled that' : 'If'} ${k.when}`
            }: ${figures.join(', ') || 'another result'}${since && !k.when.includes(since) ? `, for an ${since}` : ''}`;
      })
      .join('. ');
/* What the app shows for one side: in the words on the screen, and beside each a print of the figure itself, so that new words alone are not taken for a new figure. */
function figuresOf(c, side) {
  /* An open choice holds figures back on the screen alone (choice.js). What the store keeps to compare versions of the rules are the figures of the case as it stands. */
  const v = caseView({ ...c, split: undefined }, side),
    ids = v.consequences.map(m => m.rule.id + ' ' + m.status),
    merged = v.notes.filter(n => n.merged);
  return {
    counts: v.views.map(x => {
      const o = outcome(x),
        { printed, source, aggravated, mitigated, ...range } = o.range || {},
        { source: at, ...minimum } = o.minimum || {},
        waits = waitsOf(o),
        says = {
          grade: o.grade,
          gravity: String(x.row.ogs ?? ''),
          prior: x.prs ?? 'not set',
          range: rangesLine(x),
          aggravated: x.agg || '',
          mitigated: x.mit || '',
          maximum: maxLine(x),
          minimum: minimumOf(x.min),
          depends: dependsLine(x, waits),
          fine: x.fine || '',
        },
        figures = {
          grade: o.grade,
          gravity: says.gravity,
          prior: says.prior,
          /* The range in front can leave out a conviction that the score as entered still counts (model.js, rangesInView). An older version led with the other one. A second printed score that gives another range is new too for a case that an older version stored with one range (engine/sources.mjs). */
          range: x.lead
            ? { ...range, without: x.lead.ends || [{ prs: x.lead.prs }] }
            : [rangeLine(x), ''].includes(codeLine(x))
            ? range
            : { ...range, code: numbers(codeLine(x)) },
          aggravated: numbers(x.lead ? x.agg : aggravated),
          mitigated: numbers(x.lead ? x.mit : mitigated),
          maximum: o.maximum,
          minimum,
          /* The same result had the name of its question before. */
          depends: waits.map(k => [k.id === EXCLUDED ? 'outRaiser' : k.id, k.status, k.minimum, k.maximum, k.mayAlso]),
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
    /* The name, the figure, beside two ranges for one result the words that belong to them [A04, A05], and the figure it is a result for, with “+” for one that waits for a fact. */
    totals: ((v.totals && v.totals.rows) || []).flatMap(row =>
      linesOf(row).map(r => [
        r.name,
        r.both || (r.together === r.apart ? r.together : `${r.together} concurrent, ${r.apart} consecutive`),
        isSource(r) ? NEITHER : cautionOf(r) || '',
        row.key + (r.alt ? '+' : ''),
      ]),
    ),
    areas: byArea(v.consequences, c.profile || {}).map(a => [a.label, a.status, a.headline]),
    rules: print([...ids].sort()),
    /* With every other charge marked as merged, the general rule on merger is no longer listed. An older version listed it. This is the print with it, so that its absence alone is not taken for a change. */
    ...(v.merged.length > 0 && !ids.includes(MERGER) && { withMerger: print([...ids, MERGER].sort()) }),
    /* The notices on merged charges, each with a sign that stays the same when its words change. */
    ...(merged.length > 0 && { merged: merged.map(n => [`${n.merged} ${n.of}`, n.text]) }),
  };
}
/* It goes through the store, so it holds nothing that JSON would drop. */
export const shownBy = c =>
  JSON.parse(JSON.stringify({ charged: figuresOf(c, 'charged'), ...(c.offer && { offer: figuresOf(c, 'offer') }) }));
/* The minimum that a court has ruled on stands in the words alone. Its print holds only what the statute fixes for the charge, so the figure in the words counts too.
   The print of the range holds its months, so whether probation with restrictive conditions ("RC") is open is read from the words as well. */
const withRC = says => /\bRC\b/.test(says),
  figureDiffers = (a, b, k) =>
    a.prints[k] !== b.prints[k] ||
    (k === 'minimum' && numbers(a.says[k]) !== numbers(b.says[k])) ||
    (k === 'range' && withRC(a.says[k]) !== withRC(b.says[k])),
  countsDiffer = (a, b) => !b || a.counted !== b.counted || Object.keys(SAYS).some(k => figureDiffers(a, b, k)),
  sameRules = (a, b) => a.rules === b.rules || (!!b.withMerger && a.rules === b.withMerger),
  /* What nobody was told before: a merged charge that ranks above the ones in the totals. */
  newNotices = (a, b) => (b.merged || []).filter(([k]) => !(a.merged || []).some(x => x[0] === k)).map(x => x[1]),
  sideDiffers = (a, b) =>
    !b ||
    !sameRules(a, b) ||
    newNotices(a, b).length > 0 ||
    a.counts.length !== b.counts.length ||
    a.counts.some(x =>
      countsDiffer(
        x,
        b.counts.find(y => y.uid === x.uid),
      ),
    ) ||
    a.totals.length !== b.totals.length ||
    a.totals.some((x, i) => totalOf(x[1]) !== totalOf(b.totals[i][1]));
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
/* The row for a figure itself can change its name: “Maximum” is called “Ordinary maximum” once there is another result. */
const HEADS = [
    ['maximum', /^(?:Ordinary )?maximum$/i],
    ['range', /^Guideline range (?:for the minimum|otherwise)$/],
    ['probation', /^Probation (?:in the guideline ranges|otherwise)$/],
    ['minimum', /^Mandatory minimum(?: otherwise)?$/],
    ['fine', /^(?:Ordinary )?fines?(?:, added together)?$/i],
  ],
  headOf = ([name, , , key]) =>
    (key ? !/\+$/.test(key) && key : (HEADS.find(([, re]) => re.test(name)) || [])[0]) || '',
  WHAT = {
    maximum: 'Maximum',
    range: 'Guideline range',
    probation: 'Probation',
    minimum: 'Mandatory minimum',
    fine: 'Fine',
  };
/* The charges that a row names in parentheses. */
const NAMED = /\(charges? ([\dand, ]+), (?=§)/g;
/* The rows of the totals of two versions that belong together. One result has a row of the same name under each figure that it changes, so the name alone does not find it. Older versions stored a row without its figure. Then the rows of one name go together in their order, and where one side has fewer of them, the ones that read the same go first.
   A row that is left can name fewer charges or more than before, because one of them was marked as merged or is held back. It goes with a row of the same name that shares a charge with it.
   One drive brings one sentence, and another count of it can be the one that carries it now. Then a row for the count before goes with the same row for the count now. → [[was, is]], either of them can be missing */
function pairedRows(was, is) {
  const keyed = was.totals.every(x => x[3]),
    rowsOf = side =>
      side.totals.map(x => {
        const head = headOf(x),
          key = keyed ? x[3] + ' ' : '',
          /* A result that leads names the source of its score only since a line can have two printed ones (engine/sources.mjs). */
          name = rowName(side, withoutSince(x[0])).replace(', ' + CORRECTION, ''),
          ids = [...name.matchAll(NAMED)].flatMap(m => m[1].match(/\d+/g));
        return {
          x,
          at: head || key + name,
          bare: head || key + name.replace(NAMED, '('),
          ids: ids.length ? ids : side.counts.filter(k => k.counted).map(k => String(k.id)),
        };
      }),
    old = rowsOf(was),
    rest = rowsOf(is),
    take = fits => {
      const i = rest.findIndex(fits);
      return i < 0 ? null : rest.splice(i, 1)[0].x;
    },
    pair = (by, fits = () => true) => {
      const left = old.filter(o => !o.now),
        few = at => left.filter(o => o[by] === at).length !== rest.filter(q => q[by] === at).length,
        uneven = new Set(left.map(o => o[by]).filter(few)),
        mate = o => q => q[by] === o[by] && fits(o, q);
      left
        .filter(o => uneven.has(o[by]))
        .forEach(o => (o.now = take(q => mate(o)(q) && numbers(q.x[1]) === numbers(o.x[1]))));
      left.filter(o => !o.now).forEach(o => (o.now = take(mate(o))));
    },
    /* The counts of the totals of one version that the other one leaves out though it has their figures. */
    only = (side, other) =>
      side.counts
        .filter(k => k.counted && other.counts.some(q => q.uid === k.uid && !q.counted && !q.closed))
        .map(k => String(k.id)),
    [gone, come] = [only(was, is), only(is, was)];
  pair('at');
  pair('bare', (o, q) => o.ids.some(id => q.ids.includes(id)));
  if (gone.length && come.length) pair('bare', (o, q) => o.ids.join() === gone.join() && q.ids.join() === come.join());
  return [...old.map(o => [o.x, o.now]), ...rest.map(q => [null, q.x])];
}
/* ---- the day that earlier figures rest on ---- */
/* What the earlier figures of a charge without a day take for granted, in the words that stand beside the figures of this version (assumedWords, model.js). A count that needs a person first is no known line, so it has the general ones.
   Where the line fits the earlier matters on no day at all, this version shows no figure (misfit.js), and the earlier ones were right for no offense. */
function assumedOn(stored, x) {
  const all = l => l.map(unpackOne).filter(Boolean),
    one = unpackOne(x);
  if (!one) return { assumes: assumedWords({}) };
  const c = { ...stored, charges: all(stored.charges), offer: all(stored.offer) },
    v = charge(one, stored.prs ?? null, 1, aboutOf(c, stored.offer.includes(x) ? 'offer' : 'charged')),
    none = v.row.none;
  return {
    assumes: none && none.never ? `no offense ${none.never} fits these figures` : assumedWords(v.row),
    later: isClosed(v) ? [] : [maxLine(v), dependsLine(v, waitsOf(outcome(v)))].flatMap(laterIn),
  };
}
/* An earlier version printed “or 7 under §§ 3803, 3804” without the day from which on that figure is there. Beside the days that the figures assume that would not be true, so it gets the day that this version prints with the same words. */
const LATER = /,? for an offense on or after [A-Z][a-z]+ \d+, \d{4}/,
  PIECES = /(\. (?=[A-Z])|, or (?=\d|life))/;
const laterIn = words =>
  words
    .split(PIECES)
    .filter(t => LATER.test(t))
    .map(t => [t.replace(LATER, ''), t]);
/* One line of earlier figures as it stands on the page. day: what dayBehind() says about its charge. */
export const withLater = (words, { later = [] }) =>
  later.length && words
    ? String(words)
        .split(PIECES)
        .map(t => (later.find(([bare]) => bare === t) || [t, t])[1])
        .join('')
    : words;
const WRONG = {
    bad: 'The offense date entered for this charge is not a day on the calendar.',
    early: 'The offense date entered for this charge is still to come.',
    order: 'The dates entered for this charge cannot all be right.',
  },
  UNSHOWN = 'The earlier figures stay with the case. They are not shown while the date cannot be right.';
/* What has to be said about the day of one charge before an earlier figure of it is shown. stored: the case as it is stored (pack).
   why, hide: the entry cannot be right, so nothing that was worked out from it is shown again. assumes: there is no entry, and these words stand beside its figures. later: the figures that are there only from a later day on, without that day and with it (withLater). */
export function dayBehind(stored, uid) {
  const charges = (stored.charges || []).filter(isCharge),
    offer = (stored.offer || []).filter(isCharge),
    x = [...charges, ...offer].find(y => y.uid === uid);
  if (!x) return { why: '', hide: '', assumes: '', later: [] };
  const wrong = wrongDay({ ...stored, charges, offer }, x),
    day = (x.facts || {}).offenseDate || (stored.dates || {}).offense;
  const { assumes = '', later = [] } = day ? {} : assumedOn({ ...stored, charges, offer }, x);
  return { why: WRONG[wrong] || '', hide: wrong && UNSHOWN, assumes, later };
}
/* The same for results that lie with the case (Settle.jsx). now: the case as it stands. An entry that was corrected since was wrong all the same when these figures were worked out. */
export function dayOfEarlier(b, uid, now) {
  const then = dayBehind(b.inputs, uid),
    today = dayBehind(now, uid);
  return today.why || !then.why
    ? { ...then, why: today.why, hide: today.hide }
    : {
        ...then,
        why:
          then.why === WRONG.order
            ? 'The dates that these results rest on cannot all be right.'
            : 'The date that these results rest on cannot be right.',
        hide: 'The earlier figures stay with the case. They are not shown.',
      };
}
/* “Charge 2: assumes an offense on or after January 1, 2024.” The charges of a total that have no day, by what it assumes for them. l: [{ id, assumes }] */
function assumedIn(l) {
  const each = [...new Set(l.map(x => x.assumes))];
  return each.length < 2
    ? each[0]
      ? cap(each[0]) + '.'
      : ''
    : each
        .filter(Boolean)
        .map(words => `${cap(chargesOf(l.filter(x => x.assumes === words).map(x => x.id)))}: ${words}.`)
        .join(' ');
}
/* A charge without its law. It has no figures and lists no consequences. One whose line and history do not fit each other keeps its consequences, and its words begin with “Stop.” (misfit.js). */
const lawless = k => !!k.closed && !/^Stop\. /.test(k.closed);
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
        ended = new Set(old[where].filter(x => isCharge(x) && isOut(x)).map(x => x.uid)),
        /* No charge that is left has its law, so the side lists nothing for any of them. “No rule found” would be wrong for it. What is still listed for a charge that ended without a conviction says nothing about the others. */
        unlisted = ({ counts: l }) => {
          const left = l.filter(x => !ended.has(x.uid));
          return l.length > 0 && (left.length ? left : l).every(lawless);
        },
        counts = old[where].filter(isCharge).map((x, i) => {
          const at = lineOf(x),
            a = (was && was.counts.find(y => y.uid === x.uid)) || null,
            n = is.counts.find(y => y.uid === x.uid) || null,
            day = dayBehind(old, x.uid);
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
                    .filter(s => figureDiffers(a, n, s))
                    .map(s => ({ label: SAYS[s], before: withLater(a.says[s], day), now: n.says[s] }))
                : [],
            before: a,
            now: n,
            ...day,
          };
        }),
        /* A total of the earlier version with a charge whose day cannot be right has the figures of that charge in it. */
        wrong = counts.filter(x => x.why && x.before && x.before.counted).map(x => x.id),
        added = counts.filter(x => [x.before, x.now].some(y => y && y.counted)),
        /* The two totals stand beside each other. */
        beside = was && !wrong.length;
      return {
        side: k,
        label,
        counts,
        unshown: wrong.length
          ? `The earlier totals count ${chargesOf(
              wrong,
            )}. They stay with the case and are not shown while the date cannot be right.`
          : '',
        assumes: assumedIn(added),
        totals: !beside
          ? []
          : pairedRows(was, is).flatMap(([old, own]) => {
              const [short, , , key = ''] = own || old,
                /* A row that spoke for other charges before says which one it speaks for now. */
                full = rowName(is, short),
                name = old && own && withoutSince(rowName(was, old[0])) !== withoutSince(full) ? full : short,
                [a, n] = [old, own].map(x => (x ? x[1] : '')),
                note = eachOnce([old, own].map(x => x && x[2])).join(' ');
              return old && own && totalOf(a) === totalOf(n)
                ? []
                : [
                    {
                      label: /\+$/.test(key) ? `${WHAT[key.slice(0, -1)]}: ${name}` : name,
                      before: a || 'Not shown',
                      /* With another charge in the totals, a figure without a row is one that this charge does not have, such as a range beside probation alone. */
                      now: n || (headOf(old) && !is.totals.length ? 'Not calculated' : 'Not shown'),
                      ...(note && { note }),
                    },
                  ];
            }),
        /* The charges that one version leaves out and the other does not, of its totals, of its lists or of both. One that was merged, withdrawn or acquitted was in no total, and at most in the lists. One that is only held back stays in the lists. */
        out: !was
          ? []
          : [
              ['now', 'before', is],
              ['before', 'now', was],
            ]
              .filter(([, , shown]) => !unlisted(shown))
              .flatMap(([side, other]) => {
                const l = counts.filter(x => x[side] && x[other] && x[side].closed && !x[other].closed),
                  of = x =>
                    !lawless(x[side])
                      ? x[other].counted && 'totals'
                      : x[other].counted
                      ? 'both'
                      : !sameRules(was, is) && 'lists';
                return ['both', 'totals', 'lists'].map(from => ({
                  side,
                  from,
                  ids: l.filter(x => of(x) === from).map(x => x.id),
                }));
              })
              .filter(k => k.ids.length),
        /* Which version lists nothing, because it calculates no charge here. */
        unlisted: was && unlisted(was) !== unlisted(is) ? (unlisted(is) ? 'now' : 'before') : '',
        notices: was ? newNotices(was, is) : [],
        areas:
          !was || sameRules(was, is) || unlisted(was) !== unlisted(is)
            ? []
            : is.areas.flatMap(([name, status, line]) => {
                const a = was.areas.find(x => x[0] === name);
                return a && a[1] === status && a[2] === line ? [] : [{ label: name, before: a ? a[2] : '', now: line }];
              }),
        /* A rule came or went, or has another status, and no headline shows it. */
        rules: !!was && !sameRules(was, is) && unlisted(was) === unlisted(is),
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
