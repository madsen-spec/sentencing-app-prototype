/* The totals, with what has to be read beside them: a death sentence, figures that are floors, the alternatives to jail, charges scored from another crime, and charges nobody checked.
 * totals.js is not edited, so its rows and notes are finished here. */
import { Limits, Totals, matrixRow } from './index.mjs';
import { EXHAUST, TWICE, cash } from './fines.mjs';
/* The three lines that stand for an attempt, a solicitation or a conspiracy with no crime named. */
export const ANOTHER = /^18 Pa\.C\.S\. § 90[123]$/;

const ids = l => Totals.names(l.map(x => x.id)),
  cap = s => s.charAt(0).toUpperCase() + s.slice(1),
  low = s => s.charAt(0).toLowerCase() + s.slice(1);
const each = (r, f) => {
  if (r) for (const k of ['both', 'together', 'apart']) if (r[k]) r[k] = f(r[k]);
};
const isLife = r => !!r && /^Life/.test(r.both || r.together),
  isNone = r => !!r && /^None/.test(r.both || r.together);

/* The calculator adds up whole dollars. What a fine says beyond its figures stays with it: cents, a limit for each violation, a larger amount that no figure can give, and a gain that is not known. */
const penny = (words, last) => {
  const l =
      String(words)
        .split(', or up to ')[0]
        .match(/\$[\d,]+(?:\.\d\d)?/g) || [],
    m = /\.(\d\d)$/.exec((last ? l[l.length - 1] : l[0]) || '');
  return m ? +m[1] : 0;
};
function wholeFine(fine, on, add) {
  const words = x => x.info.short.fine,
    per = x => (/ for each violation$/.exec(words(x)) || [''])[0],
    larger = on.filter(x => words(x).includes(EXHAUST)),
    twice = on.filter(x => words(x) === TWICE),
    many = on.length > 1;
  const least = on.reduce((t, x) => t + (/^Up to/.test(words(x)) ? 0 : penny(words(x))), 0),
    most = on.reduce((t, x) => t + penny(words(x), true), 0);
  if (least || most) {
    const plus = (s, c) => cash(+s.replace(/[$,]/g, '') * 100 + c);
    each(fine, v => {
      const l = v.match(/\$[\d,]+/g) || [];
      return l.length === 2
        ? v.replace(l[0], plus(l[0], least)).replace(/(to )(\$[\d,]+)/, (_, to, s) => to + plus(s, most))
        : v.replace(/\$[\d,]+/, s => plus(s, most));
    });
  }
  if (!many) {
    each(fine, v => v + per(on[0]));
    /* A drug fine alone keeps its whole measure. Where the weight decides between two limits, the total takes the ordinary one and its gap has the rest. */
    if (larger.length && !/, or up to /.test(words(on[0]))) each(fine, () => words(on[0]));
    return;
  }
  add(fine, on.filter(per), 'the fine is for each violation. The total counts one.');
  /* The gap of a count with two limits already prints its whole fine. */
  const plain = larger.filter(x => !/, or up to /.test(words(x)));
  if (plain.length) {
    each(fine, v => (/, or more$/.test(v) ? v : v + ', or more'));
    add(fine, plain, `the fine can be ${EXHAUST}.`);
  }
  if (twice.length) {
    const rest = on.filter(x => !twice.includes(x) && !Totals.fine(words(x)));
    fine.gaps = fine.gaps.filter(g => !/^Not counting .*where the fine depends on the facts\.$/.test(g));
    if (rest.length) fine.gaps.push(`Not counting ${ids(rest)}, where the fine depends on the facts.`);
    each(fine, v =>
      /^Depends/.test(v) ? `${TWICE} on ${ids(twice)}` : `${v}, plus ${TWICE.replace(/^U/, 'u')} on ${ids(twice)}`,
    );
  }
}
/* Whether a count with a range that is only “at least” (x) can set the top of the range for sentences that run together. Its minimum is at most half of its maximum, 42 Pa.C.S. § 9756(b)(1), so the total is worked out once more with that half in place of the floor. Where the maximum is not known, or its half is no more than the floor, as beside 25 years under § 9714, that rule sets no limit here, and the count can always go higher. */
function reaches(x, t, items) {
  const { limit: l, range } = x.info,
    most = l.other ? Math.max(l.other.most, l.months) : l.months;
  if (l.life || l.orLife || l.unknown || !(most / 2 > Limits.inMonths(range.sum.lo))) return true;
  const top = q => Limits.inMonths(q.minimum.together[1]),
    high = { ...x.info, range: { ...range, sum: { ...range.sum, hi: { m: most / 2 } } } };
  return top(Totals.total(items.map(q => ({ ...q, choice: q.counted, ...(q === x && { info: high }) })))) > top(t);
}
/* Of two ends that come to the same number of months, the calculator prints the one that was entered first: “4 months” or “90 days plus 1 month.” Then the total is added up once more with the ranges in whole months first, so the order of entry changes no word. → the range for sentences that run together */
const inParts = x => {
  const { lo, hi } = (x.info.range && x.info.range.sum) || {};
  return [lo, hi].some(e => e && (e.d || e.h));
};
const wholeMonths = items =>
  Totals.total([...items].sort((p, q) => inParts(p) - inParts(q)).map(x => ({ ...x, choice: x.counted }))).rows.find(
    r => r.key === 'range',
  ).together;
/* items: what Totals.total() was given, after it has decided which ones count. */
export function finish(t, items) {
  /* Two rows with one name: the calculator adds a dash beside restorative sanctions when another charge has no range. */
  const twin = t.rows.filter(r => r.key === 'range');
  if (twin.length > 1) {
    twin[1].gaps = [...new Set(twin.flatMap(r => r.gaps))];
    t.rows = t.rows.filter(r => r !== twin[0]);
  }
  const on = items.filter(x => x.counted),
    alone = items.length === 1,
    get = k => t.rows.find(r => r.key === k),
    range = get('range'),
    floor = get('minimum'),
    most = get('maximum'),
    fine = get('fine');
  const add = (r, l, words) => {
    if (r && l.length) r.gaps.push(alone ? cap(words) : cap(ids(l)) + ': ' + words);
  };
  const more = r => each(r, v => (/^\d/.test(v) && !/ or more$/.test(v) ? v + ' or more' : v));
  if (!on.length) return t;
  /* One range has no other to run beside or after. The calculator says “The same for each charge” of restorative sanctions alone, also where there is one charge. */
  if (range && !range.both && on.filter(x => x.info.range).length === 1) range.apart = range.together;

  /* Death, where a counted charge allows it: 18 Pa.C.S. § 1102(a)(1). */
  if (on.some(x => /death in a qualifying case/.test(x.info.short.maximum))) {
    each(most, () => 'Life, or death in a qualifying case');
    each(floor, () => 'Life, or death in a qualifying case');
    each(range, () => 'Life without parole, or death');
  } else if (isLife(range)) {
    /* Second-degree murder by an adult: the court assesses individual culpability, and the matrix still prints LWOP. A count with mandatory life without parole decides the total all the same. */
    const fixed = on.some(x => x.info.range && x.info.range.sum && x.info.range.sum.alone),
      lee = on.some(x => /individual culpability/.test(x.info.minimum.note || ''));
    each(range, v =>
      !/Details/.test(v) || fixed
        ? 'Life without parole'
        : lee
        ? 'Set by the court after it assesses individual culpability (Commonwealth v. Lee; historical matrix entry: LWOP)'
        : 'Life without parole as printed; current law differs (Commonwealth v. Lee)',
    );
  }

  /* One charge alone keeps its own words. The calculator's total says only “Depends on the facts.” */
  if (on.length === 1) {
    if (most && /^Depends/.test(most.both || most.together)) each(most, () => on[0].info.short.maximum);
    if (fine && /^Depends/.test(fine.both || fine.together)) each(fine, () => on[0].info.short.fine);
  }
  if (fine) wholeFine(fine, on, add);

  /* A total that leaves a charge out, or that adds a floor, is itself a floor. */
  if (on.some(x => x.info.limit.unknown)) more(most);
  if (range && t.minimum && on.length > 1 && on.some(inParts)) range.together = wholeMonths(items);
  const least = on.filter(x => x.info.range && x.info.range.sum && x.info.range.sum.atLeast);
  if (range && least.length) {
    /* One after another every open end counts. Together the longest term controls, so a short one with an open end leaves the top of a longer range as it is. */
    const { together } = range;
    more(range);
    if (t.minimum && !least.some(x => reaches(x, t, items))) range.together = together;
  }

  /* A count that is a crime only if a fact is so says it beside the maximum. A fine and no jail is never “0 months.” */
  on.filter(x => x.info.only).forEach(x =>
    add(most, [x], `counted only if ${x.info.only}. Otherwise there is no crime.`),
  );
  each(most, v => (v === '0 months' ? 'No jail term' : v));

  /* A charge with no range is outside the guidelines, needs a prior record score, or takes its gravity score from another crime. */
  const need = on.filter(x => !x.info.range),
    petty = need.filter(x => x.row.grade === 'Summary'),
    court = need.filter(x => x.row.grade === 'Contempt'),
    bareOwn = need.filter(
      x => !petty.includes(x) && !court.includes(x) && x.row.entry && x.row.entry.own && !x.row.ogs,
    ),
    out = [...petty, ...court, ...bareOwn],
    other = need.filter(x => !out.includes(x) && !matrixRow(x.row.ogs)),
    crime = other.filter(x => ANOTHER.test(x.row.entry ? x.row.entry.cite : '')),
    rest = other.filter(x => !crime.includes(x)),
    score = need.filter(x => !other.includes(x) && !out.includes(x));
  if (bareOwn.length && most) {
    const open = on.filter(x => x.info.limit.unknown && !bareOwn.includes(x));
    most.gaps = most.gaps.filter(g => !/^Not counting .*The maximum there depends/.test(g));
    if (open.length)
      most.gaps.push(`Not counting ${ids(open)}. The maximum there depends on a fact or on another crime.`);
    for (const r of alone ? [] : [most, fine].filter(Boolean))
      add(r, bareOwn, 'not counted. This app does not grade it.');
    if (fine) fine.gaps = fine.gaps.filter(g => !(alone && /^Not counting/.test(g)));
  }
  if (range && need.length) {
    range.gaps = range.gaps.filter(g => !/^Choose a prior record score/.test(g));
    if (score.length)
      range.gaps.push(alone ? 'Choose a prior record score.' : 'Choose a prior record score for ' + ids(score) + '.');
    add(
      range,
      crime,
      'the score comes from the crime attempted, solicited or agreed on. Add that crime, then turn on “Attempt, solicitation or conspiracy.”',
    );
    add(range, rest, 'the score comes from another offense. Set that score on the charge.');
    add(range, petty, 'a summary offense has no guideline range.');
    add(range, court, 'contempt has no guideline range.');
    add(range, bareOwn, 'this app does not grade the offense, so there is no range.');
    /* The calculator prints a dash where a charge has no range. With nothing else to choose, that is the answer, and beside probation or restorative sanctions the dash goes and its note moves to that row. */
    if ((range.both || range.together) === '—' && out.length === need.length) {
      const with_ = t.rows.find(r => r !== range && ['range', 'probation'].includes(r.key));
      if (with_) {
        with_.gaps = [...with_.gaps, ...range.gaps];
        t.rows = t.rows.filter(r => r !== range);
      } else {
        range.label = 'Guideline range';
        Object.assign(range, {
          both: 'No guideline range',
          together: 'No guideline range',
          apart: 'No guideline range',
        });
      }
    }
  }
  /* noRc marks a charge in a case where a conviction closes restrictive probation, for the whole sentence. */
  const BARRED =
      'probation with restrictive conditions (RC) is barred by a conviction here, unless the prosecutor waives eligibility and the court accepts it. 42 Pa.C.S. §§ 9802, 9804.',
    may = isLife(range) ? [] : on.filter(x => x.info.range && / \(RC\)/.test(x.info.range.big));
  if (!isLife(range)) {
    add(
      range,
      may.filter(x => !x.noRc),
      'probation with restrictive conditions (RC) may be allowed instead, if eligible.',
    );
    add(
      range,
      may.filter(x => x.noRc),
      BARRED,
    );
  }
  /* A probation range that comes with restrictive conditions says so, charge by charge: the calculator totals only the probation. */
  on.filter(x => x.info.range && x.info.range.rcWords).forEach(x =>
    add(get('probation'), [x], `with ${x.info.range.rcWords} of restrictive conditions.`),
  );

  /* Mandatory minimums that turn on a fact are never totaled as “None,” and a charge chosen by grade or score was never checked for one. */
  if (floor) {
    /* A minimum that a conflict holds back (history.mjs) has a line of its own in the totals. It is no open fact of the ordinary one. */
    const turn = on.filter(x => Totals.conditions([x]).length && x.info.minimum.when.some(w => !w.held)),
      bare = on.filter(x => !x.row.entry),
      judged = on.filter(x => x.info.minimum.note);
    /* A minimum the court has to work out for itself is not “None” either. */
    if (judged.length && (isNone(floor) || /assessment$/.test(floor.both || floor.together))) {
      each(floor, () => 'Depends on the court’s assessment' + (alone ? '' : ' of ' + ids(judged)));
      floor.gaps = floor.gaps.filter(g => !/own assessment\.$/.test(g));
    }
    if (!isLife(floor)) {
      const instead = on.filter(x => x.info.minimum.fixed && /restrictive/.test(x.info.minimum.fixed.text));
      add(
        floor,
        instead.filter(x => !x.noRc),
        'restrictive probation may be allowed instead of jail.',
      );
      /* The way out of a DUI minimum does not go without a word. Where the range prints these conditions too, the range has said it. */
      add(
        floor,
        instead.filter(x => x.noRc && !may.includes(x)),
        BARRED,
      );
    }
    /* The minimum for a crime against a child needs notice from the Commonwealth, and proof of the age. */
    if (!isNone(floor))
      add(
        floor,
        on.filter(x => /^42 Pa\.C\.S\. § 9718\(a\)/.test((x.info.minimum.fixed || {}).cite || '')),
        'the minimum for an offense against a child applies only if the Commonwealth gave notice before conviction and proved the age beyond a reasonable doubt. 42 Pa.C.S. § 9718(c), (c.1).',
      );
    /* An attempt, solicitation or conspiracy listed without its crime can still carry that crime's minimum. */
    if (crime.length && isNone(floor))
      each(floor, () => 'Depends on the underlying crime' + (alone ? '' : ' of ' + ids(crime)));
    if (bare.length === on.length) each(floor, () => 'Not checked');
    else {
      if (turn.length && isNone(floor)) each(floor, () => 'Depends on the facts' + (alone ? '' : ' of ' + ids(turn)));
      else if (turn.length && /^\d/.test(floor.both || floor.together))
        floor.gaps.push('It could be higher on the facts' + (alone ? '' : ' of ' + ids(turn)) + '.');
      else if (alone && isNone(floor)) each(floor, () => 'None found');
      if (bare.length)
        floor.gaps.push(`Not counting ${ids(bare)}, which ${bare.length === 1 ? 'was' : 'were'} not checked.`);
    }
  }
  /* The calculator points to a charge's own page. Paper has none, so the whole fine is printed here. */
  if (fine)
    fine.gaps = fine.gaps.map(g => {
      const m = /^Charge (\d+) counts as (\$[\d,]+)\. Its details/.exec(g),
        x = m && items.find(q => String(q.id) === m[1]);
      return x ? `Charge ${m[1]} counts as ${m[2]}. Its fine is ${low(x.info.short.fine)}.` : g;
    });
  /* One charge alone: its by-the-day fine is the figure on the row, so nothing was left out. */
  /* Cautions about one charge print in the order of the charges, then the ones about the total. */
  const at = g => +(/^Charges? (\d+)/.exec(g) || [0, 99])[1];
  t.rows.forEach(r => {
    r.gaps = [...r.gaps].sort((a, b) => at(a) - at(b));
  });
  if (alone)
    t.rows.forEach(r => {
      r.gaps = r.gaps
        .filter(g => !/where the fine runs by the day\.$/.test(g))
        .map(g => g.replace(/^Charge \d+ counts as/, 'Counted as').replace('Its fine is', 'The fine is'));
    });
  return t;
}
/* The rules for charges sentenced together, in words that also make sense on paper and beside a single column. */
export const reword = (notes, items) =>
  notes.map(n => ({
    ...n,
    text: n.text
      .replace(/^Charge \d+ must run after the other sentences, so it is added in both columns/, m =>
        items.length === 1
          ? 'This sentence must run after any other sentence'
          : m.replace('in both columns', 'to the total either way'),
      )
      .replace('so they are added together in both columns', 'so they are added together either way')
      .replace(/^Charge \d+: this sentence/, m => (items.length === 1 ? 'This sentence' : m))
      .replace(/^A conviction on charge \d+ adds/, m => (items.length === 1 ? 'A conviction adds' : m))
      .replace(
        /, uncheck (charges? [^.]+)\.$/,
        (_, l) => `, ${l} ${/^charges/.test(l) ? 'bring' : 'brings'} no separate sentence.`,
      ),
  }));
