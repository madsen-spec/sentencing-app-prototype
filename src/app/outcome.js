/* What the app worked out for one charge, as data: each figure with its unit and its source, each result that waits for a fact, and a reason for every rule that fits the charge, whether it is in or out.
   There is no label in it and no sentence made for one reader, so a changed label cannot change a result. The tests and tools/impact.mjs compare this, and then check that every screen and report says the same.
   It states what the app says. It does not say that the law was checked, and nothing here approves a rule. */
import { Totals } from '../engine/index.mjs';
import { movesOf } from '../engine/branches.mjs';
import { bothScores, other } from '../engine/scenarios.mjs';
import { clauseHolds, subjectOf } from '../engine/consequences.mjs';
import { EXHAUST } from '../engine/fines.mjs';
import { figureSources } from '../engine/notes.mjs';
import { conditionOf, isOpen, splitIf } from '../engine/refusal.mjs';
import { idOf } from '../engine/registry.mjs';
import { checked, rules } from './data.js';

const MATRIX = '204 Pa. Code § 303a.14';
const UNITS = { y: 'years', m: 'months', d: 'days', h: 'hours' };
/* A term keeps the units the law gives it. plus: a second part in another unit, as in one month and 30 days. */
export function term(t) {
  if (!t) return null;
  const parts = Object.keys(UNITS)
    .filter(u => t[u])
    .map(u => ({ n: t[u], unit: UNITS[u] }));
  if (!parts.length) return { n: 0, unit: 'months' };
  const [first, ...plus] = parts;
  return plus.length ? { ...first, plus } : first;
}
function rangeOf(r) {
  if (!r) return null;
  const s = r.sum,
    base = {
      printed: r.printed,
      source: MATRIX,
      /* How far the longest lawful sentence, or a mandatory minimum, changed the printed range: none, part or all of it. */
      cutBy: { maximum: r.limit, minimum: r.floor },
      aggravated: r.aggravated,
      mitigated: r.mitigated,
    };
  if (s.life) return { ...base, life: true, byStatute: !!s.alone };
  if (s.probation !== undefined) {
    const rc = / (\d+)(?:-(\d+))? RC$/.exec(r.big);
    return {
      ...base,
      probation: r.days ? { n: r.days, unit: 'days' } : { n: s.probation, unit: 'months' },
      sanctions: !!s.sanctions,
      restrictive: rc && { from: +rc[1], to: +(rc[2] || rc[1]), unit: 'months' },
    };
  }
  return {
    ...base,
    from: term(s.lo),
    /* null: no upper figure. less: the range ends below it. atLeast: a mandatory minimum above the whole printed range took its place. */
    to: s.openTop || s.atLeast ? null : term(s.hi),
    less: !!s.less,
    open: !!s.openTop,
    atLeast: !!s.atLeast,
    restrictiveInstead: /\(RC\)/.test(r.big),
  };
}
function maximumOf(l) {
  if (l.life) return { life: true };
  if (!l.term) return null;
  return {
    ...term(l.term),
    ...(l.orLife && { orLife: true }),
    ...(l.other && { or: { n: l.other.most, unit: 'months' }, when: l.other.fact, source: l.other.cite }),
  };
}
const minimumOf = f =>
  f && {
    ...(f.term ? term(f.term) : { life: true }),
    kind: f.kind === 'jail' ? 'confinement' : f.kind,
    source: f.cite,
  };
/* The figures of a fine. words: the whole limit, where it says more than whole dollars can. null: no figure at all. */
function fineOf(words) {
  const f = Totals.fine(words),
    larger = String(words).includes(EXHAUST);
  return (
    f && {
      from: f.low,
      to: f.high,
      ...((f.open || larger) && { orMore: true }),
      ...(f.perDay && { each: 'day' }),
      ...(/ for each violation$/.test(words) && { each: 'violation' }),
      ...((f.other || larger || /\$[\d,]+\.\d/.test(words)) && { words }),
    }
  );
}
/* The sentence has to run after others. after: 'all', or the sentences that the statute names. */
const orderOf = s => s && { after: s.with, source: s.cite };
/* The result under each fact that can still change it. maximum null: that fact leaves the maximum as it is. A grade, a score, a range, a fine or an order of its own is there only where the fact changes it. */
function conditionalOf({ row, info: i }) {
  const scored = x => ({ score: { gravity: x.row.ogs, prior: x.row.prs }, range: rangeOf(x.info.range) }),
    /* Two scores, and nobody has settled which one applies: each with its range, and neither is the score of the result. */
    eitherOf = b => bothScores(b).map(e => scored(other({ row, info: i }, { ...b, ...e })));
  const named = i.branches.map(b => {
      const x = other({ row, info: i }, b),
        moves = movesOf(b).includes('range');
      return {
        id: b.id,
        status: b.status,
        when: b.if,
        ...(b.grade && { grade: b.grade }),
        ...(moves && (bothScores(b) ? { either: eitherOf(b) } : scored(x))),
        minimum: b.life ? { life: true } : term(b.floor),
        maximum: b.life
          ? { life: true }
          : b.maximum || b.most
          ? maximumOf(x.info.limit)
          : b.ceiling
          ? { n: b.ceiling / 12, unit: 'years', ...(b.also && { orMore: true }) }
          : null,
        ...(b.fine && { fine: fineOf(b.fine) || { words: b.fine } }),
        ...(b.stack && { order: orderOf(b.stack) }),
        /* Life as the court's own choice belongs to § 9714(a)(2) alone. Section 9718.2 has no such sentence. */
        ...(b.also && b.family === 'violent' && { mayAlso: { life: true, source: b.also.cite } }),
        source: b.cite,
        open: b.needs,
        proof: b.proof,
      };
    }),
    rest = i.minimum.when
      .filter(w => !i.branches.some(b => b.when === w.text))
      .map(w => {
        const [, title, section] = /^(\d+) (?:Pa\.C\.S\.|P\.S\.) §§? ([\w.()-]+)/.exec(w.cite) || [],
          n = /^At least (\d+) (year|month|day)s?\b/.exec(w.text);
        return {
          id: title ? `${title}:${section}` : w.cite,
          status: w.held ? 'held' : 'open',
          when: w.text,
          minimum: n && { n: +n[1], unit: n[2] + 's' },
          maximum: null,
          source: w.cite,
          open: [],
          proof: '',
        };
      });
  return [...named, ...rest];
}
/* Which part of a rule fits the charge, such as { cite: '75:3802', grade: 'm-1' }. */
function fits(clause, s) {
  const out = {};
  for (const k of Object.keys(clause))
    out[k] =
      k === 'cite' || k === 'range'
        ? clause[k].find(x => clauseHolds({ [k]: [x] }, s))
        : k === 'grade'
        ? s.grade
        : clause[k];
  return out;
}
function reasons(v) {
  const s = subjectOf(v.row, v.info),
    first = list => (list || []).find(c => clauseHolds(c, s)),
    answered = new Map(v.leftOut.map(x => [x.rule.id, x])),
    inside = new Set(v.consequences.map(m => m.rule.id)),
    out = [];
  for (const r of rules) {
    if (inside.has(r.id)) continue;
    const by = first(r.match),
      not = by && first(r.except),
      left = answered.get(r.id);
    if (left) out.push({ id: r.id, why: left.why, source: left.cite || '' });
    else if (not) out.push({ id: r.id, why: 'An exception in the rule fits this charge.', exception: fits(not, s) });
    else if (by && r.beside) out.push({ id: r.id, why: 'It speaks only where another charge brings it.' });
    else if (by && s.inchoate && r.inchoate === 'no')
      out.push({ id: r.id, why: 'It does not reach an attempt, solicitation or conspiracy.' });
    else if (by) out.push({ id: r.id, why: 'Another charge brings a rule that takes its place.' });
  }
  return {
    /* In the order of priority: what the conviction brings, then what depends on a fact, then what needs review. general: it comes with any conviction, so the screens show the rules about this one first. */
    rules: v.consequences.map(m => {
      const by = first(m.rule.match);
      return {
        id: m.rule.id,
        subject: m.rule.subject,
        status: m.status,
        general: !!m.general,
        /* What brings it: the conviction, unless the rule turns on something else, such as the open charge or a protection order. */
        event: m.rule.turnsOn || 'conviction',
        because: m.by
          ? { charges: m.by }
          : m.byMax
          ? { maximum: m.byMax }
          : by
          ? fits(by, s)
          : { total: m.rule.total || null },
        ...(m.inchoate && { inchoate: m.rule.inchoate }),
        ...((m.needs || m.rule.needs) && { open: m.needs || m.rule.needs }),
        sources: m.rule.authority.map(a => a.cite),
      };
    }),
    out,
  };
}
/* v: one charge, from charge() or a case view in model.js. */
export function outcome(v) {
  const i = v.info,
    e = v.row.entry,
    fine = fineOf(splitIf(v.fine)[0]),
    conditional = conditionalOf(v),
    r = rangeOf(i.range),
    { rules: on, out } = reasons(v);
  return JSON.parse(
    JSON.stringify({
      id: e ? idOf(e.id) : null,
      kind: v.row.sourceKind,
      cite: e ? e.cite : '',
      grade: e ? e.cls : v.row.grade || '',
      score: { gravity: v.row.ogs, prior: v.prs },
      /* from: the day the line took effect, where the list gives one. checked: when the law behind the rules was last read. */
      dates: { from: (e && e.eff) || null, checked },
      range: r,
      maximum: maximumOf(i.limit),
      minimum: minimumOf(i.minimum.fixed) || null,
      fine,
      /* While nobody has settled what a refused test proves, the range, the minimum and the fine above hold only on this condition. The result without it stands with the conditional ones. */
      ...(isOpen(v.row) && { only: conditionOf([v]) }),
      ...(i.minimum.stack && { order: orderOf(i.minimum.stack) }),
      sources: figureSources(v.row, i).map(x => x.cite),
      conditional,
      rules: on,
      out,
      open: [
        ...new Set([
          ...(i.limit.why ? [i.limit.why] : []),
          ...(fine ? [] : [v.fine]),
          ...conditional.flatMap(c => c.open),
        ]),
      ],
    }),
  );
}
