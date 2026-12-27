/* 18 Pa.C.S. § 9102, “qualifying offense”: an offense under § 13 of the Drug Act, or an attempt, conspiracy or solicitation of one, unless the sentence had a minimum of 30 months or more or a maximum of 60 months or more.
 * §§ 9122.1(a.1)(6), 9122.2(a)(1.1) and 9122.3 turn on it. Either limit alone takes the count out. A blank is never read as a short sentence, and an entry that cannot be right is not used.
 * The terms are the ones agreed or ordered on that count. No guideline figure and no maximum in the statute ever stands in for them. */
export const blankTerms = () => ({
  drugMin: '', // months: the shortest term agreed or ordered on a Drug Act count
  drugMax: '', // months: the longest
});
const LOW = 30,
  HIGH = 60,
  blank = x => x === null || x === undefined || x === '';
/* 'yes', 'no', 'open' while a term is missing, or 'review' after a revocation: whether the later sentence is the one “imposed” is not settled. */
export function qualifying({ drug, minimum, maximum, revoked = false }) {
  if (!drug || (!blank(minimum) && minimum >= LOW) || (!blank(maximum) && maximum >= HIGH)) return 'no';
  if (revoked) return 'review';
  return blank(minimum) || blank(maximum) ? 'open' : 'yes';
}
const number = t => (/^\d+(\.\d+)?$/.test(String(t ?? '').trim()) ? +t : null),
  months = n => (n === 1 ? '1 month' : `${n} months`),
  years = n => (n % 12 ? months(n) : n === 12 ? '1 year' : `${n / 12} years`);
/* What was entered for one count. most: the longest term the law allows on it, where that is known.
   state: 'blank', 'part' (one term, under its limit), 'within' (both under), 'over' (a limit is reached), or 'odd' (why says what cannot be right). words: the terms as entered. */
export function termsOf(facts, most) {
  const { drugMin, drugMax } = facts || {},
    lo = number(drugMin),
    hi = number(drugMax);
  if (lo === null && hi === null) return { state: 'blank', words: '', why: '' };
  const words =
      lo === null
        ? `a maximum of ${months(hi)}`
        : hi === null
        ? `a minimum of ${months(lo)}`
        : hi === 0
        ? 'no confinement'
        : `${lo} to ${months(hi)}`,
    long = Number.isFinite(most) && Math.max(lo || 0, hi || 0) > most,
    why = long
      ? `the law allows no more than ${years(most)} on this count`
      : lo !== null && hi !== null && lo > hi
      ? 'the minimum is longer than the maximum'
      : '';
  if (why) return { state: 'odd', words, why };
  return {
    state: { no: 'over', yes: 'within', open: 'part' }[qualifying({ drug: true, minimum: lo, maximum: hi })],
    words,
    why: '',
  };
}
/* The words that a rule's condition uses for the two limits. A rule says them in full, so that an answer can stand in their place. */
export const LIMITS_HELD = 'the sentence on this count was under 30 months minimum and under 60 months maximum',
  ENTERED = 'The sentence entered for this count';
const read = (s, row) => termsOf(row.facts, s.maxMost);
export const QUALIFYING = {
  /* Terms under both limits meet one condition, and the rest stay, so no answer here says that a record can be sealed. */
  'drug-sentence': (s, row, r) => {
    const { state, words, why } = read(s, row),
      needs = {
        within: `the sentence ordered on this count is the one you entered, ${words}, which is under both limits`,
        part: `${LIMITS_HELD} (you entered ${words} and not the other term)`,
        odd: `${LIMITS_HELD} (you entered ${words}, which is not used because ${why})`,
      }[state];
    return {
      answer: 'open',
      ...(needs && r.needs && { needs: r.needs.replace(LIMITS_HELD, needs) }),
      ...(state === 'within' && { say: { terms: words } }),
    };
  },
  /* One term at or over its limit is enough, whatever the other one is. */
  'drug-sentence-over': (s, row, r) => {
    const { state, words } = read(s, row);
    return state === 'over'
      ? {
          answer: 'yes',
          cite: '18 Pa.C.S. § 9102',
          say: { text: r.text.replace(ENTERED, `The sentence you entered for this count, ${words},`), terms: words },
        }
      : { answer: 'open' };
  },
};
