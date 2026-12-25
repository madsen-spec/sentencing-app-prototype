/* What follows a sentence and stands outside the totals: reentry supervision, and why no release date is printed.
 * The calculator shows its note on 61 Pa.C.S. § 6137.2 from the guideline range alone and without its exceptions, so the app leaves that note out and writes its own.
 * supervision.mjs answers whether the 12 months can apply. This file gives it the figures of the case. */
import { Limits, tier } from './index.mjs';
import { reentry } from './supervision.mjs';

export const REENTRY = {
    text: 'If the total minimum in state prison is four years or more, the court must add 12 months of reentry supervision after the whole sentence. Any parole the Parole Board grants during the same incarceration satisfies it. It does not apply to a death or life sentence, to a person otherwise ineligible for parole, or with probation under § 9718.5. It is not in the totals.',
    cite: '61 Pa.C.S. § 6137.2',
    url: Limits.link('61', '6137.2'),
  },
  RELEASE = {
    text: 'No release date is calculated. Credit for time in custody, another sentence, backtime or a detainer can change it. Where parole is possible, the Parole Board or the judge decides it.',
    cite: '42 Pa.C.S. § 9760; 61 Pa.C.S. §§ 6132, 6138',
    url: Limits.link('42', '9760'),
  },
  /* Commonwealth v. Kramer, slip op. 11–13, called a separate term for each Tier III count warranted and not expressly required. */
  SEVERAL = {
    beside: '42 Pa.C.S. § 9718.5',
    text: ' Whether each of these charges adds three years of its own is not settled.',
    cite: '; Commonwealth v. Kramer, 2025 PA Super 282',
  };
const LIFE = /^Life/,
  words = r => (r && (r.both || r.apart || r.together)) || '';
/* “10 years”, “12 years and 6 months” or “25 to 50 months” as a number of months, the first figure of each kind. Months of probation are no confinement. */
export const monthsIn = say => {
  const y = /(\d+) years?/.exec(say),
    m = /(\d+) months?\b(?! of probation)/.exec(say);
  return (y ? 12 * y[1] : 0) + (m ? +m[1] : 0);
};
/* The longest total minimum the printed figures allow, if the sentences run one after another: the top of the guideline range, a mandatory minimum, or the minimum of another result the facts still leave open. */
export function longestMinimum(totals, items) {
  const on = items.filter(x => x.counted),
    sum = x => (x.info.range && x.info.range.sum) || {},
    top = totals.minimum ? Limits.inMonths(totals.minimum.apart[1]) : 0,
    floor = totals.floor ? Limits.inMonths(totals.floor.apart) : 0,
    /* A range without an upper end stops at half of the maximum, 42 Pa.C.S. § 9756(b)(1). */
    half = totals.maximum ? Limits.inMonths(totals.maximum.apart) / 2 : Infinity,
    /* “Less than 30 months” does not reach 30 months. */
    range = on.some(x => sum(x).openTop) ? Math.max(top, half) : on.some(x => sum(x).less) ? top - 1 / 30 : top,
    other = (totals.scenarios || [])
      .filter(s => !s.life && !LIFE.test(words(s.maximum)) && !LIFE.test(words(s.minimum)))
      .map(s => monthsIn(words(s.minimum)));
  return Math.max(range, floor, ...other);
}
/* The notes of a case with the app's own words on what comes after the sentence. */
export function after(notes, totals, items) {
  const on = items.filter(x => x.counted),
    row = k => totals.rows.find(r => r.key === k),
    life = ['minimum', 'maximum'].some(k => LIFE.test(words(row(k)))),
    most = longestMinimum(totals, items),
    r = reentry({
      state: true,
      minimum: 0,
      upTo: { m: Math.floor(most), d: Math.round((most % 1) * 30) },
      life,
      death: false,
      ineligible: false,
      tier3: on.some(x => {
        const t = x.row.entry ? tier(x.row) : null;
        return Limits.tierThree(x.row) || (t && t.answer === 'yes' && t.tier === 3);
      }),
    });
  const several = on.filter(x => Limits.tierThree(x.row)).length > 1;
  /* Where every printed figure is probation, no release from custody is in question. Without a range, as with no prior record score, it can be. */
  const custody = most > 0 || on.some(x => !(x.info.range && x.info.range.sum && x.info.range.sum.probation));
  return [
    ...notes
      .filter(n => n.cite !== REENTRY.cite)
      .map(n =>
        several && n.cite === SEVERAL.beside ? { ...n, text: n.text + SEVERAL.text, cite: n.cite + SEVERAL.cite } : n,
      ),
    ...(r.answer === 'no' ? [] : [REENTRY]),
    ...(LIFE.test(words(row('minimum'))) || !custody ? [] : [RELEASE]),
  ];
}
