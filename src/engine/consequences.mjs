/* Collateral-consequence matcher. Every legal statement lives in rules/*.json with its authority; this file only matches.
 *
 * rule = {
 *   id, area, subject,          subject groups rules that answer the same question (e.g. 'pa-firearms'); the strongest one leads
 *   status: 'yes' | 'depends' | 'review',
 *   match: [ clause, ... ]      any clause may match
 *   except: [ clause, ... ]     none may match
 *   inchoate: 'yes'|'no'|'depends'   does the rule reach an attempt, solicitation or conspiracy?  ('depends' turns a yes into depends)
 *   title, text, duration, needs, relief, inchoateNote, authority:[{cite,url}], ... }
 * clause = { cite:['18:2702','18:2702(a)(1)'], range:['18:3921-3934'], desc:'regex', notDesc:'regex', grade:['f-1','m-1',...],
 *            maxOver: months, maxAtMost: months, maxUnknown: true, cov: true (42 § 9714(g)), inchoate: true|false, all: true, src:['new'],
 *            family: true, where the charge says that the victim is a family or household member,
 *            leastMax: months, where the charge's own mandatory minimum means a maximum of at least this long, because a minimum is at most half of the maximum (42 § 9756(b)(1)) }
 *            tier: [1,2,3], where 42 Pa.C.S. § 9799.14 lists this very subsection in one of these tiers, or would on a fact that is still open (0 stands for §§ 901 to 903, which name no object crime). tiers.mjs answers it.
 *            tierSure: true | false, whether that answer is settled or still waits for the fact,
 *            summary: true, where the count is a summary offense. A clause without it never reaches one, because most rules speak of a crime, a felony or a misdemeanor,
 *            (contempt of court needs no key of its own: only a clause that names its section in cite reaches it, for the same reason. The same holds for an offense whose statute sets a fine and names no grade and no jail term, unlisted.mjs)
 *            overTerm: true | false, whether the sentence entered for a count under § 13 of the Drug Act reaches a limit of 18 Pa.C.S. § 9102, so that it is no “qualifying offense” (qualifying.mjs). A blank is false: nobody has said so,
 *            act: ['deliver','intent','possess','open','ask'], what a drug conviction rests on, for 21 U.S.C. § 862. diversion.mjs answers it: 'open' where no limits are settled, 'ask' where nobody has said }
 * metBy: the name of a question in answers.mjs that the rule waits for, such as 'tier' or 'cdl'. With the answer the rule applies, or it is left out and matchRules says why. The answer can also put its own words in the place of the rule's, such as the day on which a bar ends.
 * metBy with insteadOf and no beside: the rule says nothing until the answers bring it. Then it takes the place of the rules it names on the same charge, or stands beside them while its own needs are open. An open answer with instead: true takes their place as well, because it leaves none of them possible.
 * Four optional marks keep the offer comparison honest about what a plea to another charge does not end:
 *   turnsOn    the rule never turns on the conviction, but on 'order' a protection order, 'case' the open charge, 'property' how property was used, 'conduct' what was done,
 *              'petition' a civil petition by the victim, 'killing' a willful and unlawful killing, 'use' drug use, or 'refusal' and 'refusal-boat' a refused chemical test.
 *   outlasts   a plea to another offense on the same facts can bring it too: 'harm' the victim's loss, 'family' a finding in family court, 'housing', 'sheriff' a sheriff's judgment of character, 'health' a tie to health care, 'educator' discipline for the conduct, 'admission' an arrest, a charge or an admission.
 *   partly     the rule as listed ends with the charge, but part of the subject turns on something else: 'conduct', 'family', 'educator', or 'admission' what the person did or admitted.
 *   explains   true marks a rule that only states a limit on another one, so it is never listed as something a plea takes away.
 * One optional mark goes with turnsOn 'case': afterwards: true, for a duty that also covers how the charge ended, such as the report that an insurance producer owes. It stays after a withdrawal or an acquittal.
 * One optional mark says that no conviction on the charge is needed for what the card says: unconvicted: true, for advice before a plea, custody that starts at an arrest, a program in place of a conviction, or a decision that rests on what was done.
 *   Such a card never waits for a conviction where the end of the charge is not known. A rule with turnsOn does not need it.
 * Four optional keys say how the counts of one case work on each other. They work in together(), never on one charge alone:
 *   yieldsTo   [rule ids]   the rule is left out where another count surely brings one of these, such as a bar on the same program. A rule whose status is 'review' makes way for one of these that is 'depends' too, but only while nothing on its own charge settles it. Once an answer does, it stays, whatever another count brings.
 *   beside     { match, except, rules }   the rule speaks only where another count fits these clauses, or surely brings one of these rules. Its own match and except still test its own charge.
 *              may: [rule ids] that another count may bring but does not surely bring. The rule then stands beside the ones in insteadOf and replaces none of them.
 *              event: 'apart', where the two counts came from separate events (same-event.mjs), or 'one', where they may have come from one. A rule with 'one' stands beside the ones in insteadOf on the later count and replaces none. There rules also counts one that waits for a fact.
 *              With metBy, an answer that reads both counts (pair in answers.mjs) settles it: 'no' takes the other count out, and 'yes' makes the rule sure. While it is open, what is sure on this count alone stays,
 *              and the rule is left out where any count surely brings one of yieldsTo.
 *   insteadOf  [rule ids]   with beside: the rule takes the place of these on its own charge. The first one in the file that fits wins. It may name an earlier rule with beside, where two other counts work together.
 *   total      months       the rule turns on all the terms added together. It also speaks where the counts' maximums come to more than this, though no one count brings it, and never beside a life sentence.
 * One optional mark counts convictions: stacks: true, for a license suspension that comes once for each conviction, even from one crash. The driving line and the offer comparison say how many there are.
 * A beside clause tests the lower figure where the other count's maximum is one of two, and the inchoate value of a rule with beside is not read.
 * All parts of one clause must hold, except that cite and range are alternatives. A cite matches itself and anything under it: '18:2702' matches 2702(a)(1), and
 * '18:2502' matches the listing's own attempted-murder lines (key '2502Inchoate').
 * On its own charge, a rule that turns on the maximum is shown as 'depends', never 'yes', when the maximum is not settled. byMax says why: 'fact' (one of two figures, on a fact),
 * 'law' (one of two figures, on a question no decision settles) or 'inchoate' (an attempt with no stated maximum, tested as the completed offense).
 */
import { Limits, Logic, Totals, analyze, makeRow, statuteGrade, tier } from './index.mjs';
import { ANSWERS } from './answers.mjs';
import { drugAct } from './diversion.mjs';
import { termsOf } from './qualifying.mjs';
import { afterRefusal, exceptionOpen } from './refusal.mjs';
import { relation } from './same-event.mjs';
const RANK = { yes: 3, depends: 2, review: 1 };
export const TURNS_ON = [
    'order',
    'case',
    'property',
    'conduct',
    'petition',
    'killing',
    'use',
    'refusal',
    'refusal-boat',
  ],
  MET_BY = Object.keys(ANSWERS),
  CLAUSE = [
    ...['cite', 'range', 'desc', 'notDesc', 'grade', 'src', 'maxOver', 'maxAtMost', 'maxUnknown'],
    ...['leastMax', 'cov', 'family', 'inchoate', 'all', 'tier', 'tierSure', 'summary', 'act', 'overTerm'],
  ],
  OUTLASTS = ['harm', 'family', 'housing', 'sheriff', 'health', 'educator', 'admission'],
  PARTLY = ['conduct', 'family', 'educator', 'admission'];
export const under = (key, want) => key === want || (key.startsWith(want) && /[(I]/.test(key[want.length]));
export const isInchoate = row =>
  !!row.adjustments?.inchoate ||
  /Inchoate/.test(row.entry?.cite || '') ||
  /attempt\/solicitation\/conspiracy/i.test(row.entry?.desc || '');
const cache = new Map();
const rx = s => {
  if (!cache.has(s)) cache.set(s, new RegExp(s, 'i'));
  return cache.get(s);
};

/* The shortest maximum a judge could impose with this charge's own minimum. One under § 9718 needs notice and proof at trial, so by itself it settles nothing. */
const leastOf = f =>
  !f || /§ 9718\(/.test(f.cite || '')
    ? 0
    : /life/.test(f.kind)
    ? Infinity
    : f.kind === 'jail'
    ? 2 * Limits.inMonths(f.term)
    : 0;
export function subjectOf(row, info) {
  const p = Limits.identify(row),
    lim = info.limit,
    maxMost = lim.life || lim.orLife ? Infinity : lim.other ? lim.other.most : lim.months;
  return {
    title: p.title,
    key: p.key,
    section: p.section,
    desc: ((row.entry?.parentDescription || '') + ' ' + p.desc).trim(),
    grade: Logic.gradeOf(statuteGrade(row)),
    src: p.src,
    max: lim.life ? Infinity : lim.orLife || lim.months,
    maxMost,
    plain: lim.unknown || lim.orLife || lim.other ? '' : lim.plain || '',
    least: isInchoate(row) ? 0 : leastOf(info.minimum.fixed),
    unknown: !!lim.unknown && !lim.orLife,
    cov: !!info.cov,
    family: !!(row.adjustments?.dv || row.kin),
    inchoate: isInchoate(row),
    listed: !!row.entry,
    summary: row.grade === 'Summary',
    contempt: row.grade === 'Contempt',
    fineOnly: !!row.entry?.fineOnly,
    tier: row.entry ? tier(row) : { answer: 'no', tier: null },
    act: drugAct(row, isInchoate(row)),
    overTerm: p.title === '35' && under(p.key, '780-113') && termsOf(row.facts, maxMost).state === 'over',
  };
}
export function clauseHolds(c, s) {
  if (!!c.summary !== !!s.summary) return false;
  const named = (c.cite || []).some(x => {
    const [t, k] = x.split(':');
    return t === s.title && under(s.key, k);
  });
  if ((s.contempt || s.fineOnly) && !named) return false;
  if (c.cite || c.range) {
    /* A range that ends on a whole number takes in that section's decimals (5503.1); one that ends on a decimal stops there. */
    const b = (c.range || []).some(x => {
      const [t, r] = x.split(':'),
        [lo, hi] = r.split('-').map(Number),
        n = parseFloat(s.section);
      return t === s.title && n >= lo && (Number.isInteger(hi) ? n < hi + 1 : n <= hi);
    });
    if (!named && !b) return false;
  }
  if (c.desc && !rx(c.desc).test(s.desc)) return false;
  if (c.notDesc && rx(c.notDesc).test(s.desc)) return false;
  if (c.grade && !c.grade.includes(s.grade)) return false;
  if (c.src && !c.src.includes(s.src)) return false;
  if (c.maxOver !== undefined && !(s.max !== null && s.max > c.maxOver)) return false;
  if (c.maxAtMost !== undefined && !(s.max !== null && s.maxMost <= c.maxAtMost)) return false;
  if (c.maxUnknown && !s.unknown) return false;
  if (c.leastMax !== undefined && !(s.least >= c.leastMax)) return false;
  if (c.cov && !s.cov) return false;
  if (c.family && !s.family) return false;
  if (c.inchoate !== undefined && c.inchoate !== s.inchoate) return false;
  if (c.tier && !(s.tier.answer !== 'no' && c.tier.includes(s.tier.tier || 0))) return false;
  if (c.tierSure !== undefined && c.tierSure !== (s.tier.answer === 'yes')) return false;
  if (c.act && !c.act.includes(s.act)) return false;
  if (c.overTerm !== undefined && c.overTerm !== s.overTerm) return false;
  return !!(
    c.all ||
    c.cite ||
    c.range ||
    c.desc ||
    c.grade ||
    c.src ||
    c.maxOver !== undefined ||
    c.maxAtMost !== undefined ||
    c.maxUnknown ||
    c.leastMax !== undefined ||
    c.cov ||
    c.family ||
    c.tier ||
    c.act
  );
}
function completed(row, s) {
  const base = makeRow({ offense: row.entry.id, prs: row.prs, facts: {} }, 1),
    b = subjectOf(base, analyze(base));
  return b.unknown ? null : { ...s, max: b.max, maxMost: b.maxMost, unknown: false };
}
const UNGRADED = 'this violation is a crime, which this app does not settle';
/* left: a list that takes the rules an answer rules out, each with its reason. */
export function matchRules(rules, row, info, left = []) {
  if (row.none || (row.entry && row.entry.lost)) return [];
  /* Two cases where the maximum is not settled: an attempt with no stated maximum (tested as the completed offense), and a maximum that is one of two figures (tested at each). */
  const s = subjectOf(row, info),
    out = [],
    replaced = new Set(),
    twoFigures = s.maxMost !== s.max,
    tries = (
      s.unknown && row.adjustments?.inchoate && row.entry
        ? [completed(row, s)]
        : twoFigures
        ? [
            { ...s, max: s.maxMost },
            { ...s, maxMost: s.max },
          ]
        : []
    ).filter(Boolean);
  const holds = (r, x) => r.match.some(c => clauseHolds(c, x)) && !(r.except || []).some(c => clauseHolds(c, x));
  /* A line of the app's own that it does not grade (unlisted.mjs): whether a conviction is a crime at all is open, so nothing about it is certain. Where the statute only sets a fine, no rule about crimes reaches the line, and one that names its section keeps its own condition. */
  const ungraded = !!(row.entry && row.entry.own && !row.grade && !row.entry.fineOnly);
  for (const r of rules) {
    if (r.beside) continue;
    const strict = holds(r, s),
      byMax =
        !strict && tries.some(x => holds(r, x))
          ? !twoFigures
            ? 'inchoate'
            : info.limit.orLife || info.limit.other.law
            ? 'law'
            : 'fact'
          : false;
    if (!strict && !byMax) continue;
    let status = byMax && r.status === 'yes' ? 'depends' : r.status;
    const met = afterRefusal(r, row, r.metBy ? ANSWERS[r.metBy](s, row, r) : exceptionOpen(r, row));
    if (r.insteadOf && !(met && (met.answer === 'yes' || (met.answer === 'open' && met.needs)))) continue;
    if (met && met.answer === 'no') {
      left.push({ rule: r, why: met.why, cite: met.cite || '' });
      continue;
    }
    if (met && met.status && !byMax) status = met.status;
    else if (met && met.answer === 'yes' && !met.waits && !byMax && status === 'depends') status = 'yes';
    if (ungraded && status === 'yes') status = 'depends';
    if (s.inchoate) {
      if (r.inchoate === 'no') continue;
      if (r.inchoate === 'depends' && status === 'yes') status = 'depends';
    }
    if (r.insteadOf && (met.answer === 'yes' || met.instead)) r.insteadOf.forEach(id => replaced.add(id));
    out.push({
      rule: met && met.say ? { ...r, ...met.say } : r,
      status,
      inchoate: s.inchoate && (r.inchoate === 'depends' || !!r.inchoateNote),
      byMax,
      ...(met && met.needs ? { needs: met.needs } : ungraded ? { needs: UNGRADED } : {}),
    });
  }
  return out.filter(m => !replaced.has(m.rule.id)).sort((a, b) => RANK[b.status] - RANK[a.status]);
}
/* An answer can turn on the other counts too, such as the last day of several offenses. Its words are then worked out again over every count that waits for the same answer. */
function across(on, lists) {
  lists.forEach((l, i) => {
    lists[i] = l.map(m => {
      const ask = m.rule.metBy && ANSWERS[m.rule.metBy].across,
        rows = ask ? on.filter(o => o.asks.has(m.rule.metBy)).map(o => o.v.row) : [],
        { status = m.status, needs = m.needs, ...say } = (rows.length > 1 && ask(on[i].v.row, rows, on[i].s)) || {};
      return Object.keys(say).length ? { ...m, status, needs, rule: { ...m.rule, ...say } } : m;
    });
  });
}
/* The review of probation looks to the offense for which probation was imposed, 42 Pa.C.S. § 9774.1(i). A count that merged carries no sentence, so it has no review of its own and stands in the way of none. Everything that follows from the conviction stays. can: this count may carry a sentence. twin, counted: settled law merges it into another count of the same event (events.mjs). */
const OF_SENTENCE = new Set(['probation-review']);
const without = v => v.can === false || (v.counted === false && !!v.twin && v.twin.known && !v.twin.open);
export const ofSentence = (rule, v) => !OF_SENTENCE.has(rule.subject) || !without(v);
/* The condition a rule waits for when it needs a conviction that nobody has confirmed. */
export const convicted = ids => 'there is a conviction on ' + Totals.names(ids);
/* What the counted charges of one case do to each other. list: [{ id, row, info, consequences }]. Returns each charge's rules in the same order; a rule that another count brought names it in 'by'.
   maybe marks a charge whose outcome is not known. It takes no rule away from another charge, and what it would bring there waits for a conviction on it. A charge that ended without a conviction is not in the list.
   all also holds the charges chosen by grade or score. They bring no rules, but their terms count toward the total. */
export function together(rules, list, all = list) {
  const fit = (r, s) => (r.match || []).some(c => clauseHolds(c, s)) && !(r.except || []).some(c => clauseHolds(c, s)),
    extra = rules.filter(r => r.beside);
  const on = list.map(v => ({
    v,
    maybe: !!v.maybe,
    s: subjectOf(v.row, v.info),
    sure: new Set(v.consequences.filter(m => m.status === 'yes').map(m => m.rule.id)),
    named: new Set(v.consequences.filter(m => m.status !== 'review').map(m => m.rule.id)),
    asks: new Set(v.consequences.map(m => m.rule.metBy)),
  }));
  const lists = on.map(o => {
    const rest = on.filter(q => q !== o),
      any = (q, ids) => (ids || []).some(id => q.sure.has(id));
    if (!rest.length) return o.v.consequences;
    let l = o.v.consequences.filter(
      m =>
        !rest.some(
          q =>
            !q.maybe &&
            (m.rule.status === 'review'
              ? m.status === 'review' && (m.rule.yieldsTo || []).some(id => q.named.has(id))
              : any(q, m.rule.yieldsTo)),
        ),
    );
    for (const r of extra) {
      const gives = new Set(l.filter(m => r.insteadOf.includes(m.rule.id))),
        /* event: the rule speaks only of counts from separate events (apart), or only where the two may have come from one (one). Then it stands beside the later count's own rule and takes nothing away. */
        near = (gives.size && fit(r, o.s) ? rest : []).filter(
          q =>
            ofSentence(r, q.v) &&
            (!r.beside.event || (relation(o.v.row, q.v.row) === 'apart') === (r.beside.event === 'apart')),
        ),
        /* pair: an answer read from both counts together, such as a commercial driver at each of two incidents. */
        pair = r.metBy && ANSWERS[r.metBy].pair,
        /* An answer about this charge alone gives the rule its words, as it does in matchRules(). */
        own = (r.metBy && !pair && gives.size && ANSWERS[r.metBy](o.s, o.v.row, r)) || {},
        words = own.say ? { ...r, ...own.say } : r,
        needs = own.needs || r.needs,
        said = new Map(near.map(q => [q, pair ? pair(o.v.row, q.v.row).answer : ''])),
        /* What two counts of one event may bring does not turn on their order. The rule already speaks where a term of the later count is still open, so an open one of the earlier count brings it too. */
        brings = q =>
          r.beside.event === 'one' ? (r.beside.rules || []).some(id => q.named.has(id)) : any(q, r.beside.rules),
        fits = near.filter(q => said.get(q) !== 'no' && (fit(r.beside, q.s) || brings(q))),
        sure = fits.filter(q => said.get(q) === 'yes'),
        meets = sure.length ? sure : fits,
        status = sure.length ? 'yes' : r.status,
        /* While that answer is open, what surely follows from this count alone stays. */
        stays = m => !!pair && !sure.length && (m.status === 'yes' || !!m.rule.insteadOf);
      if (pair && !sure.length && on.some(q => (q === o || !q.maybe) && any(q, r.yieldsTo))) continue;
      if (r.beside.event === 'one') {
        const first = meets.filter(q => q.v.id < o.v.id).map(q => q.v.id);
        if (first.length) l = [...l, { rule: r, status: r.status, inchoate: false, byMax: false, by: first }];
        continue;
      }
      const by = meets.filter(q => !q.maybe).map(q => q.v.id),
        ifSo = meets.filter(q => q.maybe).map(q => q.v.id),
        may = near.filter(q => (r.beside.may || []).some(id => q.named.has(id) && !q.sure.has(id)));
      if (may.length)
        l = [...l, { rule: r, status: r.status, inchoate: false, byMax: false, by: may.map(q => q.v.id) }];
      /* What a count whose outcome is not known would bring stands beside what is there without it. */
      if (ifSo.length && !by.length)
        l = [
          ...l,
          {
            rule: words,
            status: status === 'yes' ? 'depends' : status,
            needs: [convicted(ifSo), status !== 'yes' && needs].filter(Boolean).join(', and '),
            inchoate: false,
            byMax: false,
            by: ifSo,
          },
        ];
      /* A rule that takes the place of one another count already brought names both counts. */
      if (by.length) {
        const from = [...gives].flatMap(m => m.by || []),
          /* What it replaces belonged to one result of a count only, such as a summary offense, so it does too. */
          one = [...gives].every(m => m.branch) ? [...gives][0] : null;
        l = [
          ...l.filter(m => !gives.has(m) || stays(m)),
          {
            rule: words,
            status: one && status === 'yes' ? 'depends' : status,
            ...(own.needs && { needs: own.needs }),
            ...(one && { needs: one.only, branch: one.branch, only: one.only, grades: one.grades, among: one.among }),
            inchoate: false,
            byMax: false,
            by: rest.map(q => q.v.id).filter(id => by.includes(id) || from.includes(id)),
          },
        ];
      }
    }
    return l;
  });
  across(on, lists);
  /* The higher figure counts where a maximum is one of two, because these rules say what could follow. A count that merged for sentencing adds no term. */
  const adds = rules.filter(r => r.total),
    terms = all.filter(v => v.can !== false).map(v => v.info.limit);
  if (!adds.length || all.length < 2) return lists;
  const life = terms.some(t => t.life),
    sum = terms.reduce((n, t) => n + (t.unknown ? 0 : t.other ? t.other.most : t.months || 0), 0),
    brought = r => lists.some(l => l.some(m => m.rule.id === r.id)),
    barred = r => on.some(o => (r.yieldsTo || []).some(id => o.sure.has(id)));
  return lists.map((l, i) =>
    adds.reduce(
      (l, r) =>
        life
          ? l.filter(m => m.rule.id !== r.id)
          : sum <= r.total ||
            brought(r) ||
            barred(r) ||
            on[i].s.summary ||
            (r.except || []).some(c => clauseHolds(c, on[i].s))
          ? l
          : [...l, { rule: r, status: r.status, inchoate: false, byMax: false }],
      l,
    ),
  );
}
