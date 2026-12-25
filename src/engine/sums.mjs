/* The totals, with what has to be read beside them: a death sentence, figures that are floors, the alternatives to jail, charges scored from another crime, and charges nobody checked.
 * totals.js is not edited, so its rows and notes are finished here. */
import { Totals, matrixRow } from './index.mjs';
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

/* items: what Totals.total() was given, after it has decided which ones count. */
export function finish(t, items) {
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

  /* Death, where a counted charge allows it: 18 Pa.C.S. § 1102(a)(1). */
  if (on.some(x => /death in a qualifying case/.test(x.info.short.maximum))) {
    each(most, () => 'Life, or death in a qualifying case');
    each(floor, () => 'Life, or death in a qualifying case');
    each(range, () => 'Life without parole, or death');
  } else if (isLife(range))
    each(range, v =>
      /Details/.test(v)
        ? 'Life without parole as printed; current law differs (Commonwealth v. Lee)'
        : 'Life without parole',
    );

  /* One charge alone keeps its own words. The calculator's total says only “Depends on the facts.” */
  if (on.length === 1) {
    if (most && /^Depends/.test(most.both || most.together)) each(most, () => on[0].info.short.maximum);
    if (fine && /^Depends/.test(fine.both || fine.together)) each(fine, () => on[0].info.short.fine);
  }

  /* A total that leaves a charge out, or that adds a floor, is itself a floor. */
  if (on.some(x => x.info.limit.unknown)) more(most);
  if (on.some(x => x.info.range && x.info.range.sum && x.info.range.sum.atLeast)) more(range);

  /* A charge with no range either needs a prior record score or takes its gravity score from another crime. */
  const need = on.filter(x => !x.info.range),
    other = need.filter(x => !matrixRow(x.row.ogs)),
    crime = other.filter(x => ANOTHER.test(x.row.entry ? x.row.entry.cite : '')),
    rest = other.filter(x => !crime.includes(x)),
    score = need.filter(x => !other.includes(x));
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
  }
  /* noRc marks a charge in a case where a conviction closes restrictive probation, for the whole sentence. */
  if (!isLife(range)) {
    const may = on.filter(x => x.info.range && / \(RC\)/.test(x.info.range.big));
    add(
      range,
      may.filter(x => !x.noRc),
      'probation with restrictive conditions (RC) may be allowed instead, if eligible.',
    );
    add(
      range,
      may.filter(x => x.noRc),
      'probation with restrictive conditions (RC) is barred by a conviction here, unless the prosecutor waives eligibility and the court accepts it. 42 Pa.C.S. §§ 9802, 9804.',
    );
  }
  /* A probation range that comes with restrictive conditions says so, charge by charge: the calculator totals only the probation. */
  const rc = x => (/([\d-]+) RC$/.exec(x.info.range ? x.info.range.big : '') || [])[1];
  on.filter(rc).forEach(x =>
    add(
      get('probation'),
      [x],
      `with ${rc(x).replace('-', '–')} ${rc(x) === '1' ? 'month' : 'months'} of restrictive conditions.`,
    ),
  );

  /* Mandatory minimums that turn on a fact are never totaled as “None,” and a charge chosen by grade or score was never checked for one. */
  if (floor) {
    const turn = on.filter(x => Totals.conditions([x]).length),
      bare = on.filter(x => !x.row.entry),
      court = on.filter(x => x.info.minimum.note);
    /* A minimum the court has to work out for itself is not “None” either. */
    if (court.length && (isNone(floor) || /assessment$/.test(floor.both || floor.together))) {
      each(floor, () => 'Depends on the court’s assessment' + (alone ? '' : ' of ' + ids(court)));
      floor.gaps = floor.gaps.filter(g => !/own assessment\.$/.test(g));
    }
    if (!isLife(floor))
      add(
        floor,
        on.filter(x => !x.noRc && x.info.minimum.fixed && /restrictive/.test(x.info.minimum.fixed.text)),
        'restrictive probation may be allowed instead of jail.',
      );
    /* The minimum for a crime against a child needs notice from the Commonwealth. */
    if (!isNone(floor))
      add(
        floor,
        on.filter(x => /^42 Pa\.C\.S\. § 9718\(a\)/.test((x.info.minimum.fixed || {}).cite || '')),
        'the minimum for an offense against a child applies only if the Commonwealth gave notice before conviction. 42 Pa.C.S. § 9718(c.1).',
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
      .replace(
        '12 months of reentry supervision comes after it.',
        '12 months of reentry supervision follows the whole sentence.',
      )
      .replace(/^Charge \d+: this sentence/, m => (items.length === 1 ? 'This sentence' : m))
      .replace(/^A conviction on charge \d+ adds/, m => (items.length === 1 ? 'A conviction adds' : m))
      .replace(
        /, uncheck (charges? [^.]+)\.$/,
        (_, l) => `, ${l} ${/^charges/.test(l) ? 'bring' : 'brings'} no separate sentence.`,
      ),
  }));
