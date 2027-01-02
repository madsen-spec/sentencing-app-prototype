/* node tools/rules.mjs lines 18:2702            every listing line under a citation, with grade, OGS, maximum
 * node tools/rules.mjs find "regex"            lines by description
 * node tools/rules.mjs check rules/firearms.json [ruleId]   schema errors, line count per rule, sample lines (all lines if a ruleId is given)
 * node tools/rules.mjs all                     the same schema checks on every rule file at once, and any rule that matches no line. The duties of rules/duties.json are checked too (tools/duties.mjs)
 * node tools/rules.mjs none rules/x.json subject            lines no rule for that subject reaches (grouped by section)  */
import fs from 'node:fs';
import { problemsOf } from './duties.mjs';
import * as E from '../src/engine/index.mjs';
import {
  CLAUSE,
  MET_BY,
  OUTLASTS,
  PARTLY,
  TURNS_ON,
  clauseHolds,
  matchRules,
  subjectOf,
  together,
  under,
} from '../src/engine/consequences.mjs';
const j = f => JSON.parse(fs.readFileSync(f, 'utf8'));
E.load(j('src/data/offenses.json'), j('src/data/matrix.json'), j('src/data/code-prints.json'));
/* The Commission's lines, then the app's own: unlisted offenses and summary offenses (unlisted.mjs). */
const list = Object.values(E.getIndex().list)
  .filter(e => e && !e.removed)
  .concat(E.ownLines());
const [, , cmd, a, b] = process.argv;
const rowOf = (e, x = {}) => {
  const r = E.makeRow({ offense: e.id, prs: 0, facts: x });
  return [r, E.analyze(r)];
};
const show = e => {
  const [r, i] = rowOf(e);
  return `${String(e.id).padStart(4)}  ${e.cite}  [${e.cls} | OGS ${e.ogs} | max ${
    i.limit.life ? 'life' : i.limit.unknown ? '?' : i.limit.plain
  }${i.limit.other ? ' (or ' + i.limit.other.mostWords + ')' : ''}] ${e.parent ? e.parent.desc + ' — ' : ''}${e.desc}`;
};
if (cmd === 'lines') {
  const [t, k] = a.split(':');
  list
    .filter(e => {
      const s = subjectOf(...rowOf(e));
      return s.title === t && under(s.key, k);
    })
    .forEach(e => console.log(show(e)));
} else if (cmd === 'find')
  list
    .filter(e => new RegExp(a, 'i').test((e.parent ? e.parent.desc + ' ' : '') + e.desc))
    .forEach(e => console.log(show(e)));
else if (cmd === 'check' || cmd === 'all') {
  const every = fs
      .readdirSync('rules')
      .filter(f => /\.json$/.test(f))
      .map(f => 'rules/' + f),
    files = cmd === 'all' ? every : [a],
    rules = files.flatMap(f => j(f).rules || []),
    ids = new Set();
  let bad = 0;
  const err = m => {
    bad++;
    console.log('ERROR', m);
  };
  for (const r of rules) {
    if (ids.has(r.id)) err('dup ' + r.id);
    ids.add(r.id);
    for (const k of ['id', 'area', 'subject', 'status', 'match', 'inchoate', 'title', 'text', 'authority'])
      if (!r[k]) err(`${r.id}: missing ${k}`);
    if (!['yes', 'depends', 'review'].includes(r.status)) err(r.id + ' status');
    if (!['yes', 'no', 'depends'].includes(r.inchoate)) err(r.id + ' inchoate');
    if (r.status === 'depends' && !r.needs) err(r.id + ': depends without needs');
    for (const [k, l] of [
      ['turnsOn', TURNS_ON],
      ['outlasts', OUTLASTS],
      ['partly', PARTLY],
    ])
      if (r[k] && !l.includes(r[k])) err(r.id + ' ' + k);
    if (['turnsOn', 'outlasts', 'partly', 'explains'].filter(k => r[k]).length > 1) err(r.id + ' has two marks');
    if (
      r.bars !== undefined &&
      !(
        r.needs &&
        Array.isArray(r.bars) &&
        r.bars.length &&
        r.bars.every(l => l.length === 2 && l.every(s => typeof s === 'string' && s && !/[.:]$/.test(s)))
      )
    )
      err(r.id + ': bars are pairs of a label and a text, without the last mark, under a condition');
    if (r.stacks !== undefined && !(r.stacks === true && r.subject === 'license' && r.status === 'yes'))
      err(r.id + ': stacks is for a license suspension that surely follows');
    if (r.afterwards !== undefined && !(r.afterwards === true && r.turnsOn === 'case'))
      err(r.id + ': afterwards is for a duty on an open charge that also covers how the charge ended');
    if (r.unconvicted !== undefined && !(r.unconvicted === true && !r.turnsOn))
      err(r.id + ': unconvicted is for a rule that needs no conviction, and one with turnsOn says so already');
    if (r.metBy !== undefined && !MET_BY.includes(r.metBy)) err(r.id + ': metBy names an answer in answers.mjs');
    for (const c of [...(r.match || []), ...(r.except || []), ...(r.beside?.match || []), ...(r.beside?.except || [])])
      for (const k of Object.keys(c)) if (!CLAUSE.includes(k)) err(r.id + ': unknown key in a clause: ' + k);
    for (const x of r.authority || []) if (!x.cite) err(r.id + ' authority');
    if ((r.title || '').length > 70) err(r.id + ' title over 70 characters');
    if ((r.text || '').length > 420) err(r.id + ' text over 420 characters');
  }
  /* Rules that work between two counts of one case name rules that exist, and a rule that speaks beside another count takes the place of one that does not, or of an earlier one that does. */
  const byId = new Map(rules.map((r, n) => [r.id, { ...r, n }])),
    earlier = (r, id) =>
      r.beside && (r.insteadOf || []).includes(id) && byId.get(id).beside && byId.get(id).n < byId.get(r.id).n;
  for (const r of rules) {
    if (r.beside ? !r.insteadOf?.length : r.insteadOf && !(r.insteadOf.length && r.metBy))
      err(r.id + ': insteadOf goes with beside or with metBy');
    if (r.beside && ![r.beside.match, r.beside.rules, r.beside.may].some(l => l?.length))
      err(r.id + ' beside is empty');
    for (const k of Object.keys(r.beside || {}))
      if (!['match', 'except', 'rules', 'may', 'event'].includes(k)) err(r.id + ': unknown key in beside: ' + k);
    if (r.beside?.event !== undefined && !['one', 'apart'].includes(r.beside.event))
      err(r.id + ': event is one or apart');
    if (r.total !== undefined && (!(r.total > 0) || r.status === 'yes' || r.beside))
      err(r.id + ': total goes with a rule on its own charge that says what could follow');
    for (const id of [
      ...(r.yieldsTo || []),
      ...(r.insteadOf || []),
      ...(r.beside?.rules || []),
      ...(r.beside?.may || []),
    ]) {
      if (id === r.id) err(r.id + ' names itself');
      if (!byId.has(id)) err(r.id + ' names ' + id + ', which is not a rule here');
      else if (byId.get(id).beside && !earlier(r, id))
        err(r.id + ' names ' + id + ', which itself speaks beside another count');
    }
  }
  /* The duties, each with its client words, and the rules that they rest on. */
  const duties = files.flatMap(f => j(f).duties || []);
  if (duties.length)
    problemsOf(
      duties,
      j('content/plain.json').duties,
      new Set(every.flatMap(f => (j(f).rules || []).map(r => r.id))),
    ).forEach(err);
  const hit = {};
  for (const e of list) {
    const [r, i] = rowOf(e);
    for (const m of matchRules(rules, r, i)) (hit[m.rule.id] ??= []).push(e);
  }
  /* A rule that speaks only of attempts is tested on each line marked as one. */
  const tries = rules.filter(r => !hit[r.id] && r.match.some(c => c.inchoate === true));
  if (tries.length)
    for (const e of list) {
      const [r, i] = rowOf(e, { inchoate: true });
      for (const m of matchRules(tries, r, i)) (hit[m.rule.id] ??= []).push(e);
    }
  /* A rule that waits in silence for an answer is tested on its own clauses, and beside the rules it takes the place of. */
  const waits = rules.filter(r => r.insteadOf && !r.beside);
  for (const e of waits.length ? list : []) {
    const [row, i] = rowOf(e),
      s = subjectOf(row, i),
      ids = new Set(matchRules(rules, row, i).map(m => m.rule.id));
    for (const r of waits)
      if (
        r.match.some(c => clauseHolds(c, s)) &&
        !(r.except || []).some(c => clauseHolds(c, s)) &&
        r.insteadOf.some(id => ids.has(id))
      )
        (hit[r.id] ??= []).push(e);
  }
  /* A rule that speaks beside another count is tested on pairs of lines, until one pair brings it. One that takes the place of such a rule is tested on that pair and a third line. */
  if (!bad && rules.some(r => r.beside)) {
    const all = list.map(e => {
      const [row, info] = rowOf(e);
      return { id: e.id, e, row, info, consequences: matchRules(rules, row, info) };
    });
    for (const r of rules.filter(r => r.beside)) {
      const own = all
        .filter(
          v =>
            v.consequences.some(m => r.insteadOf.includes(m.rule.id)) &&
            r.match.some(c => clauseHolds(c, subjectOf(v.row, v.info))),
        )
        .slice(0, 40);
      for (const o of own) {
        if (all.some(q => q !== o && together(rules, [o, q])[0].some(m => m.rule === r))) {
          hit[r.id] = [o.e];
          break;
        }
      }
      const first = !hit[r.id] && r.insteadOf.map(id => byId.get(id)).find(x => x.beside);
      if (first)
        for (const o of all
          .filter(
            v =>
              v.consequences.some(m => first.insteadOf.includes(m.rule.id)) &&
              r.match.some(c => clauseHolds(c, subjectOf(v.row, v.info))),
          )
          .slice(0, 10)) {
          const q = all.find(q => q !== o && together(rules, [o, q])[0].some(m => m.rule.id === first.id));
          if (q && all.some(z => z !== o && z !== q && together(rules, [o, q, z])[0].some(m => m.rule === r))) {
            hit[r.id] = [o.e];
            break;
          }
        }
    }
  }
  if (cmd === 'all') {
    for (const r of rules) if (!hit[r.id]) err(r.id + ' matches no line');
    console.log(`${rules.length} rules and ${duties.length} duties in ${files.length} files, ${bad} errors`);
    process.exit(bad ? 1 : 0);
  }
  for (const r of rules) {
    const h = hit[r.id] || [];
    if (b && r.id !== b) continue;
    console.log(`\n${r.id} [${r.status}] ${h.length} lines${h.length ? '' : '   <-- matches nothing'}`);
    (b ? h : h.filter((_, n) => n % Math.ceil(h.length / 6) === 0)).forEach(e => console.log('   ' + show(e)));
  }
  console.log(`\n${rules.length} rules${duties.length ? `, ${duties.length} duties` : ''}, ${bad} errors`);
} else if (cmd === 'none') {
  const rules = j(a).rules.filter(r => !b || r.subject === b),
    g = {};
  for (const e of list) {
    const [r, i] = rowOf(e);
    if (!matchRules(rules, r, i).length) (g[e.cite.replace(/\(.*/, '')] ??= []).push(e);
  }
  for (const k of Object.keys(g))
    console.log(k, g[k].length, g[k][0].desc.slice(0, 80), '|', [...new Set(g[k].map(e => e.cls))].join(','));
}
