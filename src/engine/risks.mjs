/* What can be due now, or already bars something, because of guns, a custody case, a protection order or a contempt case about one. rules/duties.json holds the words and the authority. This file only works out dates and answers.
 *
 * Four rules hold it together:
 *   A blank is a question and never a no. What nobody knows is shown as due now.
 *   An order and a contempt case are cases of their own. Nothing done to a charge changes them (23 Pa.C.S. § 6114(d)). Only a last day, a court, or the end of the contempt case does.
 *   Each ban on guns has a basis, a start and a relief of its own. The state period of up to 60 days is only the last day to sell or transfer, and it never runs beside an order or a domestic violence conviction.
 *   Two dates that the law sets apart are never merged, and of two dates for one step the earlier one leads.
 */
import { dayOf, instant, isDay, isTime, plusDays, plusHours } from './calendar.mjs';
import { courtDayAfter, courtDayBefore, isClosed } from './holidays.mjs';

export const COUNTIES =
  'Adams|Allegheny|Armstrong|Beaver|Bedford|Berks|Blair|Bradford|Bucks|Butler|Cambria|Cameron|Carbon|Centre|Chester|Clarion|Clearfield|Clinton|Columbia|Crawford|Cumberland|Dauphin|Delaware|Elk|Erie|Fayette|Forest|Franklin|Fulton|Greene|Huntingdon|Indiana|Jefferson|Juniata|Lackawanna|Lancaster|Lawrence|Lebanon|Lehigh|Luzerne|Lycoming|McKean|Mercer|Mifflin|Monroe|Montgomery|Montour|Northampton|Northumberland|Perry|Philadelphia|Pike|Potter|Schuylkill|Snyder|Somerset|Sullivan|Susquehanna|Tioga|Union|Venango|Warren|Washington|Wayne|Westmoreland|Wyoming|York'.split(
    '|',
  );
export const ELSEWHERE = 'Another state';

/* ---- the facts of the case ---- */
/* What each field may hold. A blank means not known. day: a day, with an hour where one is entered. */
const TRI = ['yes', 'no'],
  PLACE = [...COUNTIES, ELSEWHERE],
  ORDER = {
    kind: ['emergency', 'temporary', 'final'],
    county: PLACE,
    entered: 'day', // the day the court entered it
    served: 'day', // the day and hour the person was served
    until: 'day', // its last day, or the day a court ended it
    surrender: TRI, // it tells the person to turn in guns or gun licenses
    hearing: TRI, // it followed a hearing with actual notice and a chance to take part
    partner: TRI, // the protected person is an intimate partner, 18 U.S.C. § 921(a)(32)
    restrains: TRI, // it bars harassing, stalking or threatening that person or a child
    threat: TRI, // it finds a credible threat, or it expressly bars physical force
  },
  CONTEMPT = {
    how: ['private', 'police', 'civil'],
    economic: TRI, // only support, bills or other money terms were broken
    kind: ['emergency', 'temporary', 'final'], // the order it is about
    order: PLACE, // the county that entered the order
    violation: PLACE, // the county where it is said to have been broken
    filed: 'day',
    approval: ['approved', 'disapproved'], // the District Attorney's answer to a private complaint
    decided: 'day', // the day of that answer
    heard: 'day', // the day of the hearing
    result: ['guilty', 'over'],
  },
  CUSTODY = {
    met: TRI, // the first in-person contact with the custody court has happened
    contact: 'day', // the day of it, past or set
    served: 'day', // the day the person was served with the custody papers
    first: TRI, // the first form was served and filed
    change: 'day', // the day of the change that has to be reported
    set: TRI, // a conference, hearing or trial is set
    proceeding: 'day',
  },
  CASE = {
    paper: ['complaint', 'information', 'indictment'],
    carry: TRI, // a license to carry
    notice: 'day', // the day the sheriff's notice came
    county: COUNTIES, // where the criminal case is. It raises the question of a local rule and never answers it
  };
const thing = x => !!x && typeof x === 'object' && !Array.isArray(x),
  fill = (shape, x) =>
    Object.fromEntries(
      Object.entries(shape).map(([k, may]) => {
        const v = thing(x) ? x[k] : '';
        return [k, (may === 'day' ? isDay(v) || isTime(v) : may.includes(v)) ? v : ''];
      }),
    ),
  each = (shape, l, name) =>
    Array.isArray(l) ? l.filter(thing).map((x, i) => ({ id: String(x.id || name + (i + 1)), ...fill(shape, x) })) : [],
  kept = (x, ok) => (thing(x) ? Object.fromEntries(Object.entries(x).filter(([, v]) => ok(v))) : {}),
  /* Who the victim of a charge was: family is a current or former spouse, a co-parent, a child or ward, or someone who lived with the person. dating is a current or recent dating partner and nothing more. */
  VICTIM = ['family', 'dating', 'none'];
export const blankOrder = id => ({ id, ...fill(ORDER) });
export const blankContempt = id => ({ id, ...fill(CONTEMPT) });
/* The facts as a whole, whatever a saved case holds. victim: who the victim was, by the id of the charge. done: when a step was taken, by the key of its row. proof: whether there is proof of it. */
export function risksOf(state) {
  const r = thing(state && state.risks) ? state.risks : {};
  return {
    ...fill(CASE, r),
    custody: fill(CUSTODY, r.custody),
    orders: each(ORDER, r.orders, 'order'),
    contempts: each(CONTEMPT, r.contempts, 'case'),
    victim: kept(r.victim, v => VICTIM.includes(v)),
    done: kept(r.done, v => isDay(v) || isTime(v)),
    proof: kept(r.proof, v => TRI.includes(v)),
  };
}
export const blankRisks = () => risksOf(null);

const start = t => (isTime(t) ? t : t ? t + 'T00:00' : ''),
  /* The last moment of a day, or the moment itself. */
  end = t => (isTime(t) ? instant(t) : instant(t + 'T23:59')),
  earliest = l => l.filter(x => x && x.due).sort((a, b) => end(a.due) - end(b.due))[0] || null;
/* Where a step stands: done in time, done late, overdue, or due. A day without an hour lasts until midnight. A step done on the last day without an hour is checked where the time ended at an hour. */
const stands = (due, now, done) =>
  done
    ? due && end(start(done)) > end(due)
      ? 'late'
      : due && isTime(due) && !isTime(done) && done === dayOf(due)
      ? 'check'
      : 'given'
    : !due
    ? 'open'
    : instant(now) > end(due)
    ? 'overdue'
    : 'due';

/* ---- protection orders ---- */
/* An order ends on its last day. 23 Pa.C.S. § 6108(e)(1)(ii): a contempt petition or charge that was filed before that day, and not yet decided, carries it on. Where the day of filing is not known it is taken to be in time. */
export function orderNow(o, now, contempts = []) {
  const same = k => !k.order || !o.county || k.order === o.county;
  if (!o.until || dayOf(now) <= dayOf(o.until)) return { active: true, carried: false };
  const carried = contempts.some(k => !k.result && same(k) && (!k.filed || dayOf(k.filed) <= dayOf(o.until)));
  return { active: carried, carried };
}
/* 23 Pa.C.S. § 6110(b): an emergency order ends at the close of the next business day on which the court is open. The day comes from the calendar and the court may have been closed longer, so when it is past the question is what followed, and the order is not called ended. */
export function emergencyEnds(o, now) {
  if (o.kind !== 'emergency' || o.until) return null;
  const last = o.entered ? courtDayAfter(dayOf(o.entered)) : '';
  return { last, past: !last || dayOf(now) > last };
}
/* 18 U.S.C. § 922(g)(8): every part must hold. One no takes the order out of this clause and out of no other. */
export function federalOrderBan(o, now, contempts) {
  if (!orderNow(o, now, contempts).active) return { answer: 'no', no: [], ask: [], over: true };
  const parts = ['hearing', 'partner', 'restrains', 'threat'],
    no = parts.filter(k => o[k] === 'no'),
    ask = parts.filter(k => !o[k]);
  return { answer: no.length ? 'no' : ask.length ? 'ask' : 'yes', no, ask, over: false };
}
/* 18 Pa.C.S. § 6105(c)(6) has three grounds: an active final order under 23 Pa.C.S. § 6108, an active order under § 6107(b) that requires guns to be given up, and a ban under 18 U.S.C. § 922(g)(8). An emergency order and an order of another state are neither of the first two.
 * Whether an agreed final order without a term on guns is enough is open, so the ban is then treated as in force.
 * by: the ground, or the part that is still to be read. */
export function stateOrderBan(o, now, contempts) {
  const fed = federalOrderBan(o, now, contempts),
    federal = { answer: fed.answer, by: 'federal' };
  if (fed.over) return { answer: 'no', over: true };
  if (fed.answer === 'yes' || o.county === ELSEWHERE || o.kind === 'emergency') return federal;
  if (o.kind === 'final')
    return o.surrender === 'no' ? { answer: 'open', by: 'final' } : { answer: 'yes', by: 'final', terms: o.surrender };
  if (o.surrender === 'yes') return { answer: 'yes', by: 'terms' };
  return o.kind && o.surrender === 'no' ? federal : { answer: 'ask', by: 'terms' };
}
/* 23 Pa.C.S. § 6108(a)(7)(i): 24 hours from service of a temporary order or from entry of a final one. The form in Pa.R.Civ.P. 1905 counts from service, so the earlier of the two leads for a final order, and for one whose kind is not known. */
export function surrenderBy(o) {
  return earliest(
    [o.kind !== 'temporary' && o.entered && ['entry', o.entered], o.served && ['service', o.served]]
      .filter(Boolean)
      .map(([from, t]) => ({ from, at: t, due: plusHours(start(t), 24), hourUnknown: isDay(t) })),
  );
}

/* ---- contempt of a protection order ---- */
/* Northampton County Administrative Order 2026-13, 56 Pa.B. 8203. It is dated December 14, 2026 and says that it takes effect at once. Pa.R.J.A. 103(d)(5)(iii) counts 30 days from publication on December 26, 2026, so until January 25, 2027 the day it took effect is an open question. */
export const LOCAL = { county: 'Northampton', from: '2026-12-14', sure: '2027-01-25' };
/* Whether the local order reaches this case. Either county is enough: 23 Pa.C.S. § 6114(a.1) gives both of them the case. No county is ever assumed. */
export function localRule(k) {
  const no = why => ({ answer: 'no', why }),
    day = dayOf(k.filed);
  if (k.order !== LOCAL.county && k.violation !== LOCAL.county)
    return k.order && k.violation ? no('county') : { answer: 'ask', ask: ['county'] };
  if (k.how === 'police') return no('police');
  if (k.kind === 'emergency') return no('kind');
  if (day && day < LOCAL.from) return no('filed');
  if (k.how === 'private' && k.economic === 'yes') return no('economic');
  const ask = [
    !k.how && 'how',
    !k.kind && 'kind',
    !day && 'filed',
    k.how !== 'civil' && !k.economic && 'economic',
  ].filter(Boolean);
  return ask.length
    ? { answer: 'ask', ask }
    : { answer: 'yes', branch: k.how === 'civil' ? 'civil' : 'criminal', early: day < LOCAL.sure };
}
/* The hearing: ten days from filing in every county, 23 Pa.C.S. § 6113(f), and in Northampton also ten days from approval. Both are kept, and the earlier one leads. */
export function hearingBy(k) {
  const law = k.filed ? { from: 'filing', due: plusDays(dayOf(k.filed), 10) } : null,
    here = [k.order, k.violation].includes(LOCAL.county) && k.approval === 'approved' && k.decided,
    local = here ? { from: 'approval', due: plusDays(dayOf(k.decided), 10) } : null;
  return { first: earliest([law, local]), law, local };
}

/* ---- the custody form, Pa.R.Civ.P. 1915.3-2 ---- */
/* A date counted forward stays on its day: a last day on a weekend may be moved on, and the calendar day is the safe one. A date counted back to a day on which the court is closed goes to the business day before. */
const on = (from, day, n) => day && { from, exact: plusDays(dayOf(day), n), due: plusDays(dayOf(day), n), back: false },
  back = (from, day, n) =>
    day && { from, exact: plusDays(dayOf(day), -n), due: courtDayBefore(plusDays(dayOf(day), -n)), back: true },
  soonest = l => {
    const x = earliest(l.filter(Boolean));
    return x && { ...x, moved: x.due !== x.exact, closed: !x.back && isClosed(x.due) };
  };
/* c: the custody facts. from: the day of the arrest or summons, for a change whose day nobody entered.
 * stage  first   before the first in-person contact: the form itself, served and filed
 *        update  after it, and after a final order while the court keeps jurisdiction: the update
 *        either  nobody knows: the update's dates, with the question
 * sent   the first form is in and the first contact is still to come. A change then calls for a corrected form at once. */
export function custodyDates(c, now, from = '') {
  const today = dayOf(now),
    contact = dayOf(c.contact),
    past = !!contact && contact <= today,
    stage = past || c.met === 'yes' ? 'update' : c.met === 'no' || contact ? 'first' : 'either';
  if (stage === 'first')
    return {
      stage,
      sent: c.first === 'yes',
      serve: soonest([on('service', c.served, 30), back('contact', contact, 1)]),
      file: soonest([on('service', c.served, 30), on('contact', contact, 0)]),
      assumed: false,
    };
  const change = dayOf(c.change) || dayOf(from),
    proceeding = dayOf(c.proceeding);
  return {
    stage,
    sent: false,
    serve: soonest([on('change', change, 5), back('proceeding', proceeding, 1)]),
    file: soonest([on('change', change, 14), back('proceeding', proceeding, 5)]),
    change,
    assumed: !c.change && !!change,
    /* The first form's own last day, for the reader who does not know whether the first contact has happened. */
    either: stage === 'either' ? soonest([on('service', c.served, 30)]) : null,
  };
}

/* ---- guns, and the rows of the whole case ---- */
export const TRANSFER_DAYS = 60;
export const transferBy = day => plusDays(dayOf(day), TRANSFER_DAYS);
/* Which of these counts a duty reaches: surely, or on a question. when.open pairs the id of a rule with what is open. A third part, 'dv', holds the pair back until somebody has said that the victim was family or a partner.
   A rule in hit.maybe is one that only a fact would bring, such as one about an earlier conviction. The duty is then open on that fact, and says it. by names the two lists to read. */
const reach = (duty, hits, by = ['sure', 'open']) => {
  const [firm, loose] = by.map(k => (duty.when || {})[k] || []),
    fact = (h, id) => (h.maybe || {})[id],
    listed = h => firm.filter(id => h.rules.includes(id)),
    sure = hits.filter(h => listed(h).some(id => !fact(h, id)));
  if (sure.length) return { answer: 'yes', counts: sure, why: [] };
  const open = hits
    .map(h => [
      h,
      [
        ...listed(h).map(id => ({ what: 'only', rule: id, only: fact(h, id) })),
        ...loose
          .filter(([id, , needs]) => h.rules.includes(id) && (!needs || h[needs]))
          .map(([id, what]) => ({ what, rule: id })),
      ],
    ])
    .filter(([, l]) => l.length);
  return {
    answer: open.length ? 'open' : 'no',
    counts: open.map(([h]) => h),
    why: [...new Map(open.flatMap(([, l]) => l.map(w => [w.only || w.what, w]))).values()],
  };
};
/* A charge that was withdrawn or ended in an acquittal (out), or that left the list (gone), is neither pending nor ahead of a plea. What started with the arrest, an order or a contempt case does not end with it. */
const standsNow = h => !h.gone && !h.out;
/* The charges for which it matters who the victim was: a domestic violence rule reaches them, surely or once somebody has said so. */
export const askVictim = (duty, hits) =>
  hits.filter(h => standsNow(h) && reach(duty, [{ ...h, dv: true }]).answer !== 'no');
const RANK = 'overdue due open force counsel ask plea local check ahead late given over'.split(' ');
/* What stands behind the rest in a long list: a ban already in force, what comes later, and what is done. A ban on having guns after a plea or verdict is never put there. */
export const isLater = r => !r.leads && ['force', 'plea', 'local', 'ahead', 'late', 'given', 'over'].includes(r.status);
/* The most urgent first. The ban on having guns after a plea or verdict leads, so the state's days to sell are never read before it. Rows that share a place are ordered by their last moment. */
export const byUrgency = (a, b) =>
  !!b.leads - !!a.leads ||
  RANK.indexOf(a.status) - RANK.indexOf(b.status) ||
  (a.due && b.due ? end(a.due) - end(b.due) : 0);
/* list    the duties of rules/duties.json
 * person  the private answers
 * risks   the facts above
 * hits    every charge as filed, every charge that left the list (gone) and the charges of an offer (offer): { uid, n, name, rules, dv, contempt, out }. out: it was withdrawn, or the verdict was not guilty
 * events  what has happened in the criminal case: { id, kind, at, counts }
 * hearing the day of the plea hearing, if one is set
 * Returns rows without words, and what an answer left out. A row: { rule, duty, area, id, key, status, due, counts, why, … } */
export function risksDue({ list, person, risks, hits: all, events = [], now, hearing = '' }) {
  const p = person || {},
    /* An answer about the victim of a charge goes before the fact that raises its score. */
    hits = all.map(h => {
      const victim = risks.victim[h.uid] || (h.dv ? 'family' : '');
      return { ...h, victim, dv: ['family', 'dating'].includes(victim) };
    }),
    others = l => l.filter(h => h.victim !== 'none'),
    duty = id => list.find(d => d.id === id),
    rows = [],
    left = [],
    filed = hits.filter(h => !h.offer && standsNow(h)),
    convictions = events.filter(e => e.kind === 'conviction'),
    push = (id, status, more = {}) => {
      const d = duty(id),
        key = more.id ? id + ':' + more.id : id;
      if (d) rows.push({ rule: id, area: d.area, duty: d, key, due: '', counts: [], why: [], ...more, status });
    },
    done = (key, since) => {
      const t = risks.done[key] || '';
      /* A step taken before the event belongs to an earlier one. */
      return t && since && end(start(t)) < instant(start(since)) ? '' : t;
    };
  const orders = p.order === true ? risks.orders : [],
    contempts = p.order === true ? risks.contempts : [],
    standing = orders.filter(o => orderNow(o, now, contempts).active),
    /* The orders that can bar guns themselves. The state's days to sell never run for such a ban, 18 Pa.C.S. § 6105(a)(2)(ii). */
    barring = standing.filter(o => o.surrender === 'yes' || stateOrderBan(o, now, contempts).answer !== 'no');

  /* ---- guns ---- */
  if (p.gun === true) {
    const counts = e => ((e.counts || []).length ? hits.filter(h => e.counts.includes(h.uid)) : filed),
      settled = new Set(convictions.flatMap(e => counts(e).map(h => h.uid))),
      pending = reach(
        duty('gun-pending') || {},
        filed.filter(h => !settled.has(h.uid)),
      );
    if (pending.answer !== 'no')
      push(
        'gun-pending',
        risks.paper === 'complaint' ? 'ahead' : !risks.paper ? 'ask' : pending.answer === 'open' ? 'counsel' : 'force',
        { counts: pending.counts, why: pending.why, paper: risks.paper },
      );
    /* A conviction that brings the ban, or else the plea that would. */
    const hit = (id, some = l => l, by) =>
      convictions
        .map(e => ({ e, r: reach(duty(id) || {}, some(counts(e)), by) }))
        .filter(x => x.r.answer !== 'no')
        .sort((a, b) => (a.r.answer === 'open') - (b.r.answer === 'open'))[0];
    const banned = hit('gun-plea'),
      unsettled = hits.filter(h => standsNow(h) && !settled.has(h.uid)),
      ahead = reach(duty('gun-plea') || {}, unsettled),
      named = e => ({ event: e, unnamed: !(e.counts || []).length && filed.length > 1 });
    if (banned)
      push('gun-plea', banned.r.answer === 'open' ? 'counsel' : 'force', {
        counts: banned.r.counts,
        why: banned.r.why,
        ...named(banned.e),
        leads: true,
        sentenced: events.some(e => e.kind === 'sentence'),
      });
    else if (ahead.answer !== 'no')
      push('gun-plea', ahead.answer === 'open' ? 'counsel' : 'plea', {
        counts: ahead.counts,
        why: ahead.why,
        hearing,
      });
    const home = hit('gun-domestic', others),
      near = reach(duty('gun-domestic') || {}, others(unsettled)),
      known = l => l.some(h => h.dv),
      dating = l => known(l) && !l.some(h => h.victim === 'family'),
      stranger = reach(
        duty('gun-domestic') || {},
        hits.filter(h => h.victim === 'none' && !h.offer).map(h => ({ ...h, dv: true })),
      );
    if (home) {
      const t = home.e.at,
        due = t ? plusHours(start(t), 24) : '',
        given = done('gun-domestic', t);
      /* Who the victim was decides it, so the hours are not said to run until somebody has answered that. */
      push('gun-domestic', known(home.r.counts) || given ? stands(due, now, given) : 'ask', {
        ...named(home.e),
        counts: home.r.counts,
        why: home.r.why,
        due,
        given,
        hourUnknown: isDay(t),
        relation: !known(home.r.counts),
        dating: dating(home.r.counts),
      });
    } else if (near.answer !== 'no')
      push('gun-domestic', known(near.counts) ? 'plea' : 'ask', {
        counts: near.counts,
        why: near.why,
        hearing,
        relation: !known(near.counts),
        dating: dating(near.counts),
      });
    else if (stranger.answer !== 'no') left.push({ why: 'victim', duties: [duty('gun-domestic')] });
    /* The state's 60 days: only for a ban that rests on the conviction alone. */
    const sold = hit('gun-transfer');
    if (sold && !barring.length && !(home && known(home.r.counts))) {
      const t = sold.e.at,
        due = t ? transferBy(t) : '',
        given = done('gun-transfer', t);
      push('gun-transfer', stands(due, now, given), {
        ...named(sold.e),
        counts: sold.r.counts,
        why: sold.r.why,
        due,
        given,
      });
    }
    /* A charge can bar a license by itself. A conviction can do it where the charge does not, for any offense under the Drug Act or one listed in § 6105 (18 Pa.C.S. § 6109(e)(1)(ii), (iii)). A notice from the sheriff starts its days whatever is behind it. */
    const PLEA = ['convicted', 'convictedOpen'],
      license = duty('gun-license') || {},
      byCharge = reach(license, filed),
      ended = hit('gun-license', l => l, PLEA),
      byPlea = reach(license, unsettled, PLEA),
      ways = [
        { stage: 'charge', ...byCharge },
        ended && { stage: 'convicted', ...ended.r, ...named(ended.e) },
        { stage: 'plea', ...byPlea, hearing },
      ].filter(x => x && x.answer !== 'no'),
      /* A bar that is sure and has begun leads. After it a notice, whose days run whatever is open about the charge. Then a bar that is open, and last one that a plea would bring. */
      carry =
        ways.find(x => x.answer === 'yes' && x.stage !== 'plea') ||
        (risks.notice && { stage: 'notice', counts: [], why: [] }) ||
        ways[0];
    if (carry && risks.carry !== 'no') {
      const five = risks.notice ? { due: plusDays(dayOf(risks.notice), 5), from: 'notice' } : null,
        order = earliest(standing.filter(o => o.surrender === 'yes').map(surrenderBy)),
        /* While only a plea would end it, nothing sets a day here. An order and a domestic conviction have rows of their own. */
        first = earliest([
          five,
          carry.stage !== 'plea' && order && { ...order, from: 'order' },
          carry.stage !== 'plea' && home && home.e.at && { due: plusHours(start(home.e.at), 24), from: 'conviction' },
        ]),
        after = first && first.from === 'conviction' ? home.r.counts : [],
        given = done('gun-license', risks.notice);
      push(
        'gun-license',
        !risks.carry && !risks.notice
          ? 'ask'
          : given || first
          ? stands(first ? first.due : '', now, given)
          : carry.stage === 'plea'
          ? 'plea'
          : carry.answer === 'open'
          ? 'counsel'
          : 'open',
        {
          ...carry,
          /* While the charge leaves it open, or only a notice speaks, a conviction on one of these would end the license in any case. */
          later:
            byPlea.answer === 'yes' &&
            (carry.stage === 'notice' || (carry.stage === 'charge' && carry.answer === 'open'))
              ? byPlea.counts
              : [],
          due: first ? first.due : '',
          from: first ? first.from : '',
          /* The conviction behind the 24 hours, and whether its victim is known. */
          after,
          relation: after.length > 0 && !known(after),
          notice: five ? five.due : '',
          given,
        },
      );
    }
  } else if (p.gun === false) {
    const may = list.filter(d => d.area === 'guns' && reach(d, filed).answer !== 'no');
    if (may.length || standing.length) left.push({ why: 'gun', duties: may.length ? may : [duty('order-surrender')] });
  }

  /* ---- protection orders ---- */
  for (const o of orders) {
    const s = orderNow(o, now, contempts),
      brief = emergencyEnds(o, now);
    push('order-force', !s.active ? 'over' : brief && brief.past ? 'open' : 'force', {
      id: o.id,
      order: o,
      carried: s.carried,
      brief,
      federal: federalOrderBan(o, now, contempts),
      state: stateOrderBan(o, now, contempts),
    });
    if (!s.active || p.gun === false || o.surrender === 'no' || (o.kind === 'emergency' && o.surrender !== 'yes'))
      continue;
    const by = surrenderBy(o),
      key = 'order-surrender:' + o.id,
      given = done(key, by && by.at);
    push('order-surrender', o.surrender === 'yes' || given ? stands(by ? by.due : '', now, given) : 'open', {
      id: o.id,
      order: o,
      due: by ? by.due : '',
      from: by ? by.from : '',
      hourUnknown: !!by && by.hourUnknown,
      given,
    });
  }
  /* A contempt count on the list, or one that left it, with nothing entered about the case behind it. */
  const line = hits.filter(h => h.contempt);
  if (p.order === true && !orders.length && !contempts.length && !line.length) push('order-force', 'ask');
  if (p.order === false && !line.length && (risks.orders.length || risks.contempts.length || hits.length))
    left.push({ why: 'order', duties: [duty('order-force')] });

  /* ---- contempt cases ---- */
  if (!contempts.length && line.length) push('contempt-case', 'ask', { counts: line });
  for (const k of contempts) {
    const h = hearingBy(k),
      local = localRule(k),
      day = dayOf(now),
      over = !!h.first && day > h.first.due,
      /* After a disapproval there is no hearing to wait for, unless a court orders one. */
      refused = k.how === 'private' && k.approval === 'disapproved' && !k.heard,
      base = {
        id: k.id,
        contempt: k,
        local,
        due: h.first && !refused ? h.first.due : '',
        by: h,
        refused,
        home: risks.county,
      };
    push(
      'contempt-case',
      k.result
        ? 'over'
        : k.heard
        ? dayOf(k.heard) >= day
          ? 'ahead'
          : 'open'
        : over || refused
        ? 'counsel'
        : h.first
        ? 'due'
        : 'open',
      base,
    );
    if (k.result) continue;
    if (k.how === 'private' && k.approval !== 'approved')
      push('contempt-approval', k.approval === 'disapproved' ? 'counsel' : 'open', {
        ...base,
        due: '',
        /* Still with the District Attorney on the tenth day. */
        tenth: !k.approval && !!h.law && day >= h.law.due,
      });
    if (local.answer === 'yes') push('contempt-local', 'local', { ...base, due: '' });
  }

  /* ---- the custody form ---- */
  const listed = reach(duty('custody-serve') || {}, filed.concat(hits.filter(h => !h.offer && !standsNow(h))));
  if (p.family === true) {
    const opened = events.find(e => ['arrest', 'summons'].includes(e.kind) && e.at),
      d = custodyDates(risks.custody, now, opened ? opened.at : ''),
      first = d.stage === 'first',
      reported = listed.answer === 'yes' || contempts.length > 0 || !!risks.custody.change;
    const step = (id, x) => {
      const given = done(id, first ? '' : d.change);
      push(id, given || x ? stands(x ? x.due : '', now, given) : 'open', {
        ...(x || {}),
        /* Counted back from a proceeding, the last day can come before the change. */
        early: !!x && !first && !!d.change && x.exact < d.change,
        counts: listed.counts,
        why: listed.why,
        dates: d,
        custody: risks.custody,
        given,
      });
    };
    if (first && d.sent)
      push('custody-first-serve', 'counsel', { counts: listed.counts, dates: d, custody: risks.custody, sent: true });
    else if (first) {
      step('custody-first-serve', d.serve);
      step('custody-first-file', d.file);
    } else if (listed.answer === 'yes' || contempts.length) {
      step('custody-serve', d.serve);
      step('custody-file', d.file);
    } else if (hits.length || reported)
      push('custody-serve', 'counsel', {
        ...(d.serve || {}),
        counts: listed.counts,
        why: listed.why,
        dates: d,
        custody: risks.custody,
        unlisted: true,
      });
  } else if (p.family === false && listed.answer !== 'no')
    left.push({ why: 'family', duties: [duty('custody-serve')] });

  return { rows: rows.sort(byUrgency), left };
}
