/* What follows a sentence: reentry supervision, short sentence parole, early probation review, technical violations, credit for custody, backtime and who decides parole.
 * Every function answers one question from the facts it is given and says what is missing. A blank is never read as "no".
 * None of them returns a release date. A date is only the day a review or a Parole Board decision falls due.
 * Read in the official statutes and in the opinions that each comment names, December 2026.
 *
 * A term is a number of months or { y, m, d }. A day is 'YYYY-MM-DD'.
 * answer: 'yes', 'no', 'open' (a fact is missing, listed in needs), 'if' (a range that crosses the line), 'review' (the law or the record needs an attorney), 'may' (it may qualify, and somebody still decides). */
const term = t =>
    t === null || t === undefined || t === ''
      ? null
      : typeof t === 'number'
      ? { m: t, d: 0 }
      : { m: (t.y || 0) * 12 + (t.m || 0), d: t.d || 0 },
  over = (t, months) => t.m > months || (t.m === months && t.d > 0),
  blank = x => x === null || x === undefined || x === '';
const DAY = 86400000,
  at = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)),
  iso = n => new Date(n).toISOString().slice(0, 10);
export const addDays = (day, n) => iso(at(day) + n * DAY),
  addMonths = (day, n) => {
    const d = new Date(at(day)),
      last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n + 1, 0)).getUTCDate();
    return iso(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, Math.min(d.getUTCDate(), last)));
  };

/* 61 Pa.C.S. § 4505(c)(2): three-fourths of a minimum of 3 years or less, five-sixths of a longer one. */
export const rrriMinimum = months => (months <= 36 ? (months * 3) / 4 : (months * 5) / 6);

/* ---- reentry supervision, 61 Pa.C.S. § 6137.2 ---- */
const REENTRY = '61 Pa.C.S. § 6137.2';
/* minimum: the total ordinary minimum under 42 Pa.C.S. § 9756(b), never the RRRI minimum. upTo: the top of a range. ineligible: ineligible for parole for another reason. tier3: subject to 42 Pa.C.S. § 9718.5. offense: the date of the offense, if known. */
export function reentry({ state, minimum, upTo, life, death, ineligible, tier3, offense = '' }) {
  const no = why => ({ answer: 'no', months: 0, needs: [], why, cite: REENTRY }),
    least = term(minimum),
    most = term(blank(upTo) ? minimum : upTo);
  if (death) return no('It does not apply to a death sentence.');
  if (life) return no('It does not apply to a life sentence.');
  if (ineligible) return no('It does not apply to a person who is ineligible for parole.');
  if (tier3) return no('It does not apply to a person with mandatory probation under 42 Pa.C.S. § 9718.5.');
  if (state === false) return no('It applies only to a commitment to state prison.');
  if (most && most.m < 48) return no('The total minimum is under 4 years.');
  if (offense && offense < '2019-12-18')
    return {
      answer: 'review',
      months: 0,
      needs: [],
      why: 'For an offense before December 18, 2019 it would be an ex post facto punishment. Commonwealth v. Carey, 2021 PA Super 74.',
      cite: REENTRY,
    };
  const needs = [
    [least, 'the total minimum sentence'],
    [state, 'whether the commitment is to state prison'],
    [life, 'whether the sentence is life'],
    [death, 'whether the sentence is death'],
    [ineligible, 'whether the person is ineligible for parole for another reason'],
    [tier3, 'whether 42 Pa.C.S. § 9718.5 applies'],
  ]
    .filter(([v]) => blank(v))
    .map(([, say]) => say);
  if (needs.length)
    return { answer: 'open', months: 0, needs, why: 'A fact that decides it is missing.', cite: REENTRY };
  return {
    answer: least.m >= 48 ? 'yes' : 'if',
    months: 12,
    needs: least.m >= 48 ? [] : ['the total minimum reaches 4 years'],
    why: 'The court must add 12 months after the whole sentence, with the defendant present. It is outside the totals and can go past the maximum.',
    cite: REENTRY + '; Commonwealth v. Mumford, 2026 PA Super 31',
  };
}
/* § 6137.2(c). parole: 'board' granted by the Parole Board in this same incarceration, 'none', 'judge' granted by a county judge, 'earlier' in an earlier incarceration, or '' not known yet. */
export const reentryServed = parole => ({
  answer: { board: 'yes', none: 'no', judge: 'review', earlier: 'review' }[parole] || 'open',
  why:
    parole === 'board'
      ? 'Parole granted by the Parole Board during this incarceration satisfies the 12 months.'
      : parole === 'none'
      ? 'The 12 months are still owed.'
      : parole
      ? 'The statute speaks of parole granted by the Parole Board during the same incarceration.'
      : 'It is satisfied if the Parole Board grants parole during this incarceration.',
  cite: '61 Pa.C.S. § 6137.2(c)',
});

/* ---- short sentence parole, 61 Pa.C.S. § 6137.1 ---- */
const SHORT = '61 Pa.C.S. § 6137.1',
  SHORT_BARS = {
    excluded: { yes: 'An offense in the total sentence is on the list of exclusions, § 6137.1(a).' },
    pending: {
      excluding: 'A conviction on the pending charge would itself shut the person out, § 6137.1(a)(6).',
      felony: 'A pending felony charge bars it, § 6137.1(b.1)(2).',
    },
    hold: { felony: 'An outstanding felony warrant or a felony detainer bars it, § 6137.1(b.1)(2).' },
    misconduct: { major: 'A major disciplinary infraction bars it, § 6137.1(b.1)(1), (h).' },
  },
  UNNAMED =
    'The section names “a pending felony charge or outstanding felony arrest warrant or detainer.” Whether “felony” limits “detainer” is not settled, so it is open whether this hold bars parole at that date.',
  SHORT_REVIEW = {
    weapon: {
      yes: 'An earlier finding of guilt for an offense involving a deadly weapon, or for a firearms offense, shuts the person out once the prosecutor demonstrates it, § 6137.1(a)(3).',
    },
    hold: { misdemeanor: UNNAMED, other: UNNAMED },
  },
  SHORT_ASKS = {
    excluded: 'whether any offense in the total sentence is on the list of exclusions',
    weapon: 'whether the person was ever found guilty of an offense involving a deadly weapon or of a firearms offense',
    pending: 'whether another charge is pending, and which one',
    hold: 'whether there is a warrant, a detainer or another hold, and on what',
    misconduct: 'whether the person was found guilty of a major disciplinary infraction',
  };
/* minimum: the total ordinary minimum. rrri: the RRRI minimum, or false where none was imposed.
   excluded: 'yes', 'no' or ''. weapon: was the person ever found guilty, in any case, of an offense involving a deadly weapon or under 18 Pa.C.S. ch. 61, or the like elsewhere: 'yes', 'no' or ''.
   pending: 'none', 'excluding' (a conviction on it would exclude the person), 'felony', 'misdemeanor' or ''.
   hold: 'none', 'felony', 'to that detainer' (parole to a detainer on the underlying felony charge), 'misdemeanor', 'other' (probation, parole, immigration) or ''.
   misconduct: 'none', 'major' (sexual, assault or a credible threat, a weapon, escape), 'minor', 'pending' or ''. minimumDate: the date of the ordinary minimum. rrriDate: the date of the RRRI minimum. committed: the day of commitment. */
export function shortSentence(f) {
  const least = term(f.minimum),
    shorter = f.rrri === false ? null : term(f.rrri),
    fits = (least && !over(least, 24)) || (shorter && !over(shorter, 24)),
    out = (answer, why, needs = []) => ({ answer, why, needs, by: '', from: '', cite: SHORT });
  if (f.state === false) return out('no', 'It applies only to a commitment to state prison.');
  if (!fits && least && (f.rrri === false || shorter))
    return out('no', 'The shorter of the total minimum and the RRRI minimum is over 2 years.');
  for (const k of Object.keys(SHORT_BARS)) if (SHORT_BARS[k][f[k]]) return out('no', SHORT_BARS[k][f[k]]);
  const needs = [
    ...(blank(f.state) ? ['whether the commitment is to state prison'] : []),
    ...(!least ? ['the total minimum sentence'] : !fits ? ['the RRRI minimum, if one was imposed'] : []),
    ...Object.keys(SHORT_ASKS)
      .filter(k => blank(f[k]) || f[k] === 'pending')
      .map(k => SHORT_ASKS[k]),
  ];
  if (needs.length) return out('open', 'A fact that decides it is missing.', needs);
  for (const k of Object.keys(SHORT_REVIEW)) if (SHORT_REVIEW[k][f[k]]) return out('review', SHORT_REVIEW[k][f[k]]);
  const due =
      f.rrri === false ? f.minimumDate : f.minimumDate && f.rrriDate ? [f.minimumDate, f.rrriDate].sort()[0] : '',
    late = f.minimumDate && f.committed && f.committed > f.minimumDate;
  if (!late && due && f.committed > due)
    return out(
      'review',
      'The person was committed after the RRRI minimum date and before the ordinary one. The 30-day rule names only the ordinary minimum date.',
    );
  return {
    ...out(
      'may',
      'The person may qualify. The Parole Board approves parole without an interview unless it finds an identifiable threat or a need for more rehabilitation, § 6137.1(a)(9). The section creates no right to parole.',
    ),
    by: late ? addDays(f.committed, 30) : due || '',
    from: late ? 'commitment' : due ? 'minimum' : '',
  };
}

/* ---- early probation review, 42 Pa.C.S. § 9774.1, for probation imposed on or after June 11, 2024 ---- */
/* Months from sentencing to the date the person becomes eligible, when probation starts that day. */
export const reviewMonths = ({ months, felony }) =>
  blank(months) || blank(felony) ? null : Math.max(12, Math.min(felony ? 48 : 24, months / 2));
/* § 9774.1(b)(3). terms: [{ months, felony }]. episodes: 'one' (the same conduct or episode), 'separate' (separate conduct in separate episodes) or ''. Concurrent terms are not named in the statute. */
export function reviewTogether({ terms, episodes, concurrent = false }) {
  const cite = '42 Pa.C.S. § 9774.1(b)(3)';
  if (concurrent)
    return {
      answer: 'review',
      months: null,
      needs: [],
      why: 'The section adds consecutive terms and does not name concurrent ones.',
      cite,
    };
  if (terms.some(t => blank(t.months) || blank(t.felony)))
    return {
      answer: 'open',
      months: null,
      needs: ['the length and the grade of every term of probation'],
      why: '',
      cite,
    };
  const half = terms.reduce((n, t) => n + t.months, 0) / 2,
    by = cap => Math.max(12, Math.min(cap, half)),
    low = by(24),
    high = by(48);
  if (terms.some(t => t.felony) || episodes === 'separate' || low === high)
    return { answer: 'yes', months: high, needs: [], why: '', cite };
  if (episodes === 'one') return { answer: 'yes', months: low, needs: [], why: '', cite };
  return {
    answer: 'open',
    months: null,
    either: [low, high],
    needs: ['whether the counts rest on one episode, or on separate conduct in separate episodes'],
    why: '',
    cite,
  };
}
/* § 9774.1(b)(4), (5), (c). items: how many of the listed achievements were completed. stateParole: months on state parole, and clean: the last 12 without a violation. */
export function earlier({ from, felony, items = 0, stateParole = 0, clean = false }) {
  if (blank(from)) return null;
  const n = from - (stateParole >= 12 && clean ? 12 : 0) - (items > 0 ? 6 : 0) - (felony && items > 1 ? 6 : 0);
  return Math.max(12, n);
}
/* § 9774.1(a), (d). The probation office reports 30 days before the date, and the conference is due within 60 days after it. */
export function conference(sentenced, months) {
  if (!sentenced || blank(months)) return null;
  const eligible = addMonths(sentenced, months);
  return { eligible, report: addDays(eligible, -30), by: addDays(eligible, 60) };
}
/* § 9774.1(i) turns on the offense "for which the defendant was sentenced to probation". The statute does not say what an excluded count does to the others.
   counts: [{ id, probation: true, false or null, excluded: 'yes', 'no' or 'open' }]. */
export function companion(counts) {
  return counts.map(c => {
    if (c.probation === false) return { id: c.id, answer: 'no probation', needs: [], because: [] };
    if (c.excluded === 'yes') return { id: c.id, answer: 'excluded', needs: [], because: [] };
    const rest = counts.filter(o => o !== c && o.probation !== false && o.excluded !== 'no'),
      sure = rest.filter(o => o.probation && o.excluded === 'yes');
    if (sure.length)
      return {
        id: c.id,
        answer: 'unclear',
        needs: [],
        because: sure.map(o => o.id),
        why: 'The statute does not say whether an excluded count shuts out the other counts. No decision was found.',
      };
    const needs = rest.flatMap(o => [
      ...(o.probation ? [] : [`whether probation is imposed on charge ${o.id}`]),
      ...(o.excluded === 'yes' ? [] : [`whether charge ${o.id} is excluded`]),
    ]);
    return {
      id: c.id,
      answer: rest.length ? 'unclear if' : c.excluded === 'open' ? 'excluded if' : 'ordinary',
      needs: [...(c.excluded === 'open' ? [`whether charge ${c.id} is excluded`] : []), ...needs],
      because: rest.map(o => o.id),
    };
  });
}

/* ---- technical violations of probation, 42 Pa.C.S. § 9771(c)(2) ---- */
/* found: how many earlier technical violations a judge found. The caps do not reach a new conviction, and they limit only total confinement. */
export const technicalCap = found => ({
  answer: blank(found) ? 'open' : found > 1 ? 'no day cap' : 'cap',
  days: blank(found) || found > 1 ? null : found ? 30 : 14,
  treatment: 30,
  why: 'Only a violation that a judge found counts, whatever sentence followed, and the count does not start again: Yarnish, 2026 PA Super 213. Several heard at one first hearing count as one. Oglesby, 2026 PA Super 62, and Goodwin, 2026 PA Super 54, are under review. Without a day cap the statutory maximum still limits the sentence.',
  cite: '42 Pa.C.S. § 9771(b), (c)(2)',
});
/* A violation supports revocation only inside the probation term: not before it begins, Commonwealth v. Rosario, 294 A.3d 338 (Pa. 2023), and not after it ends, Commonwealth v. Hitchner, No. 69 MAP 2024 (Pa. July 21, 2026). ends: the last day of the term. */
export function inTerm({ on, starts, ends }) {
  const out = (answer, why) => ({ answer, why, cite: 'Rosario; Hitchner' });
  if (blank(on) || blank(ends)) return out('open', 'The day of the violation or the last day of the term is missing.');
  if (on > ends) return out('no', 'The term had ended. Neither a warrant nor absconding extends it.');
  if (blank(starts)) return out('review', 'The day the probation term began is not certain.');
  return on < starts
    ? out('no', 'The probation term had not begun.')
    : out('possible', 'The violation falls inside the term.');
}

/* ---- credit for custody, 42 Pa.C.S. § 9760 ---- */
const ONCE = '42 Pa.C.S. § 9760(4); Commonwealth v. Ellsworth, 97 A.3d 1255, 1257 (Pa. Super. 2014)';
/* Where one day in custody goes. newCharge: held on the new charge with bail unmet. detainer: 'none', 'probation', 'parole' (the Parole Board's), 'other' or ''. same: the detainer rests on the conduct behind the new charge.
   ended: how the new charge ended, 'prison', 'none' (no conviction or no prison term) or ''. older: how the case behind a probation detainer ended, 'probation' (nothing but probation), 'confinement' or ''.
   beyond: a day that exceeds a shorter new sentence. credited: already credited to a separate sentence. serving: already serving another sentence that day. */
export function creditDay({ credited, serving, newCharge, detainer, same, ended, older = '', beyond = false }) {
  const out = (to, why, cite) => ({ to, why, cite });
  if (credited) return out('none', 'The same day is never credited to two separate sentences.', ONCE);
  if (serving) return out('none', 'The person was already serving another sentence that day.', ONCE);
  if (blank(credited) || blank(serving))
    return out('open', 'It is not known whether another sentence already took this day.', '');
  if (detainer === 'other' || blank(detainer) || blank(newCharge))
    return out(
      'open',
      'The reason for the custody on this day is not known, or is a hold these cases do not cover.',
      '',
    );
  const held = newCharge || detainer !== 'none';
  if (!held) return out('none', 'No custody on these cases.', '42 Pa.C.S. § 9760(1)');
  if (detainer === 'none' && ended === 'none')
    return out(
      'review',
      'No sentence followed on this charge. The day may count toward another charge for conduct before this arrest.',
      '42 Pa.C.S. § 9760(4)',
    );
  if (blank(ended) && detainer !== 'none' && (newCharge || same !== false))
    return out('open', 'It is not known how the new charge ended.', '');
  if ((ended === 'none' || beyond) && detainer !== 'none')
    return out(
      'old',
      ended === 'none' ? 'The new charge ended without a prison term.' : 'The day exceeds a shorter new sentence.',
      ended === 'none'
        ? 'Gaito, 412 A.2d 568, 571 n.6 (Pa. 1980)'
        : 'Martin, 840 A.2d 299 (Pa. 2003); Smith, 171 A.3d 759 (Pa. 2017)',
    );
  if (newCharge) return out('new', 'Held on the new charge with bail unmet.', '42 Pa.C.S. § 9760(1); Gaito');
  if (blank(same))
    return out('open', 'It is not known whether the detainer rests on the conduct behind the new charge.', '');
  if (detainer === 'probation' && same)
    return blank(older)
      ? out('open', 'It is not known how the older case ended.', '')
      : older === 'confinement'
      ? out(
          'review',
          'In Phillips the older case ended only in probation. This one ended in confinement.',
          'Commonwealth v. Phillips, 344 A.3d 360 (Pa. 2025)',
        )
      : out(
          'new',
          'The probation detainer rests on the conduct behind the new charge, so the day counts there even after bail was posted.',
          'Commonwealth v. Phillips, 344 A.3d 360 (Pa. 2025)',
        );
  if (detainer === 'parole' && !same) return out('old', 'Held only on the Parole Board’s detainer.', 'Gaito');
  return detainer === 'parole'
    ? out(
        'review',
        'Gaito gives the day to the old sentence, and Phillips to the new one where the detainer rests on the same conduct. No decision joins the two.',
        'Gaito; Phillips',
      )
    : out(
        'review',
        'The detainer rests on other conduct, such as a technical violation. One decision credits the day to the confinement imposed on revocation, and that decision is under review.',
        'Commonwealth v. Clayborne, 2026 PA Super 61',
      );
}
const days = spans => {
  const s = new Set();
  for (const { from, to } of spans) for (let n = at(from); n <= at(to); n += DAY) s.add(n);
  return s;
};
/* Days in custody, both ends counted, with a day in two spans counted once. */
export const daysIn = spans => days(spans).size;
/* credits: [{ sentence, from, to, concurrentWith }]. twice: days given to two separate sentences. outside: days without custody. shared: days given to two sentences that run together, for which no authority was found, so they need review. */
export function creditLedger(custody, credits) {
  const held = days(custody),
    given = new Map();
  for (const c of credits) for (const n of days([c])) given.set(n, [...(given.get(n) || []), c]);
  const roots = l => new Set(l.map(c => c.concurrentWith || c.sentence)).size,
    all = [...given.values()],
    twice = all.filter(l => roots(l) > 1).length,
    shared = all.filter(l => roots(l) === 1 && new Set(l.map(c => c.sentence)).size > 1).length,
    outside = [...given.keys()].filter(n => !held.has(n)).length;
  return {
    custody: held.size,
    credited: given.size,
    twice,
    outside,
    shared,
    answer: twice || outside ? 'no' : shared ? 'review' : 'yes',
  };
}

/* ---- backtime, 61 Pa.C.S. § 6138(a) ---- */
/* What is left of the old maximum, in days. It is time still owed and not credit. ends: the last day of the old term, which is not a release date. */
export function backtime({ sentence, served, credit = 0, from = '' }) {
  if (blank(sentence) || blank(served) || blank(credit)) return { days: null };
  const left = Math.max(0, sentence - served - credit);
  return from ? { days: left, ends: addDays(from, left) } : { days: left };
}
/* § 6138(a)(5), (5.1): which term is served first. paroledFrom: 'state' or 'county'. next: where the new term is served, 'state', 'same county' (the prison the person was paroled from), 'county' or 'elsewhere' (federal or another state). */
export const servedFirst = ({ paroledFrom, next }) =>
  !paroledFrom || !next
    ? 'open'
    : next === 'elsewhere' || next === (paroledFrom === 'state' ? 'state' : 'same county')
    ? 'old'
    : 'new';
/* The day backtime begins. After a new county term it is the day of parole or release from that term, even for a person who never left custody: Herman v. Pa. Parole Bd., No. 735 C.D. 2026 (Pa. Cmwlth. Dec. 24, 2026). */
export const backtimeFrom = ({ paroledFrom, next }) =>
  next === 'elsewhere'
    ? 'the day the person is available to the Parole Board'
    : servedFirst({ paroledFrom, next }) === 'new'
    ? 'the day of parole or release from the new term'
    : 'the day of the return to custody on the old sentence';

/* ---- who decides parole, 61 Pa.C.S. § 6132; 42 Pa.C.S. §§ 9756(b), 9762, 9776 ---- */
/* maximum: of the whole continuous term. place: 'county', 'state' or ''. Reaching the minimum is the earliest possible parole date and gives no right to release, 42 Pa.C.S. § 9756(b)(2). */
export function whoDecides({ maximum, place }) {
  const most = term(maximum),
    cite = '61 Pa.C.S. § 6132; 42 Pa.C.S. § 9762';
  if (!most || !place) return { by: 'open', needs: ['the maximum of the whole term and where it is served'], cite };
  if (place === 'state')
    return most.m >= 24
      ? { by: 'Parole Board', needs: [], why: '', cite }
      : { by: 'review', needs: [], why: 'A maximum under 2 years belongs in county custody.', cite };
  return most.m < 60
    ? {
        by: 'judge',
        needs: [],
        why:
          most.m < 24
            ? ''
            : 'A maximum of 2 to under 5 years stays in the county only with the prison’s certification, the prosecutor’s consent and the court’s approval, § 9762(b)(2).',
        cite,
      }
    : { by: 'review', needs: [], why: 'A maximum of 5 years or more belongs in state prison.', cite };
}
