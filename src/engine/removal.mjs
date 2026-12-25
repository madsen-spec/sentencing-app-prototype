/* Two figures that immigration law reads on a count of conviction: the longest term of confinement the judge orders, and the loss of the victims.
 * A theft, forgery, counterfeiting, violence or obstruction offense is an aggravated felony only with a term of at least one year. Fraud or deceit needs a loss of more than $10,000 and no term. 8 U.S.C. § 1101(a)(43)(F), (G), (M)(i), (R), (S), (48)(B).
 * The most that the law allows and the guideline range are other numbers. Nothing here takes either one for the sentence. An entry that cannot be squared with the count is questioned and not followed.
 * Whether an offense fits a federal category turns on its elements, so that stays a question. No answer here makes a rule say that it applies. answers.mjs takes these entries in and says what an entry returns. */
export const blankRemoval = () => ({
  imposedMax: '', // months, suspended time included
  loss: '', // dollars: the actual loss tied to this count, or the intended loss of an attempt, a conspiracy or a scheme that failed
  losses: null, // set from the case, never asked: lossesOf() the fraud counts of the same side, or null for one count
});
/* The statute looks to the counts covered by the conviction, Nijhawan v. Holder, 557 U.S. 29, 42 (2009). Sokpa-Anku v. Lynch, 835 F.3d 793, 795–96 (8th Cir. 2016), added the losses of three related counts and left unrelated ones open. No Third Circuit ruling on several counts was found.
   So a low figure on one count does not end the question while the counts together could pass the limit. entries: what was entered on each fraud count. */
export function lossesOf(entries) {
  const l = entries.map(number);
  return l.length > 1
    ? {
        sum: Math.round(l.reduce((n, x) => n + (x || 0), 0) * 100) / 100,
        blank: l.some(x => x === null),
        any: l.some(x => x !== null),
      }
    : null;
}
/* The words that a rule's condition uses for each test. A rule that waits for one of them says them in full, so that an answer can take them out. */
export const ONE_YEAR =
    'the judge orders confinement on this count with a maximum of one year or more, counting suspended time',
  LOSS = 'the victim loss tied to this count is more than $10,000';
const INTENDED = 'the loss the person intended on this count is more than $10,000',
  WITH = ', alone or with related counts,',
  RELATED = ' The losses of related counts can be added.',
  PROOF = 'the government proves the loss by clear and convincing evidence',
  REST = ' The other immigration grounds have tests of their own.',
  AF = '8 U.S.C. § 1101(a)(43)',
  YEAR = 12,
  LIMIT = 10000;
const number = t => {
    const s = String(t ?? '').replace(/[$,\s]/g, '');
    return /^\d+(\.\d+)?$/.test(s) ? +s : null;
  },
  test = (t, meets) => (number(t) === null ? 'open' : meets(number(t)) ? 'yes' : 'no');
export const yearTest = t => test(t, n => n >= YEAR),
  lossTest = t => test(t, n => n > LIMIT);
const months = n => (n === 1 ? '1 month' : `${n} months`),
  dollars = n => '$' + n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }),
  join = (...l) => l.filter(Boolean).join('. ');

/* Each figure on one count: 'no' with the words that say so, 'yes' with a note on the entry, or 'open' with a note where the entry does not fit the count. */
function year(s, f) {
  const n = number(f.imposedMax),
    answer = yearTest(f.imposedMax);
  /* The law requires more than a year, as for murder. */
  if (s.least >= YEAR)
    return {
      answer: 'yes',
      note: answer === 'no' ? `The ${months(n)} that you entered is less than the law requires for this count` : '',
    };
  if (answer === 'no')
    return {
      answer,
      note: n
        ? `You entered a maximum of ${months(n)} on this count.`
        : 'You entered that no confinement is ordered on this count.',
    };
  if (answer === 'yes' && s.maxMost !== null && !s.unknown && n > s.maxMost)
    return {
      answer: 'open',
      note: `The ${months(
        n,
      )} that you entered is more than the maximum shown for this count, so check that it is the term on this count alone`,
    };
  return { answer, note: answer === 'yes' ? `The ${months(n)} that you entered meets the one-year test` : '' };
}
/* The listing prints the amounts behind the grade of a theft count, such as “($100,000-<$500,000).” That amount is not the loss, so it answers nothing. It only shows where an entry is likely to belong to something else.
   The amount in § 4119 is a retail value and is left out. */
function graded(e) {
  const m = /\((?:[^()]*?& )?([=<>]*)\$([\d,]+)(?:-<?\$([\d,]+))?/.exec((e && e.desc) || '');
  if (!m || /amt\. unk/.test(e.desc) || /§ 4119/.test(e.cite)) return { least: 0, most: Infinity, says: '' };
  const [, sign, a, b] = m,
    first = number(a),
    below = sign.includes('<');
  return {
    least: below ? 0 : first,
    most: b ? number(b) : below ? first : Infinity,
    says: sign === '>' ? `more than ${dollars(first)}` : `${dollars(first)} or more`,
  };
}
function loss(s, row, f) {
  const n = number(f.loss),
    answer = lossTest(f.loss),
    all = f.losses,
    { least, most, says } = graded(row.entry);
  if (answer === 'open') return { answer, note: '' };
  const entry = `${s.inchoate ? 'intended loss of ' : ''}${dollars(n)} that you entered`;
  if (answer === 'no' && least > LIMIT)
    return { answer: 'open', note: `The ${entry} does not fit the grade of this count, which rests on ${says}` };
  if (answer === 'no' && all && (all.sum > LIMIT || all.blank))
    return {
      answer: 'open',
      note: `The ${entry} is not over $10,000 by itself. ${
        all.sum > LIMIT
          ? `The losses that you entered on the fraud counts come to ${dollars(
              all.sum,
            )} together. The Eighth Circuit has added the losses of related counts. No Third Circuit ruling on that was found`
          : 'But another fraud count has no loss entered, and the losses of related counts can be added'
      }`,
    };
  if (answer === 'no')
    return {
      answer,
      note: `You entered ${s.inchoate ? 'an intended loss' : 'a loss'} of ${dollars(n)} on this count${
        all ? ` and ${dollars(all.sum)} on the fraud counts together` : ''
      }.`,
    };
  return {
    answer,
    note: `The ${entry} is over $10,000${
      most <= LIMIT
        ? `, but this count is graded on no more than ${dollars(most)}, so check that it is tied to this count`
        : ''
    }`,
  };
}
/* Attempt and conspiracy are named in § 1101(a)(43)(U). Solicitation is not, so it waits for review whatever the figures are. */
const asked = (s, f) => (s.inchoate && f.attempted === 'solicitation' ? { status: 'review' } : {}),
  lossWords = (s, l, f) =>
    l.answer === 'yes'
      ? PROOF
      : (s.inchoate ? INTENDED : LOSS).replace(/ is more/, f.losses ? WITH + ' is more' : ' is more'),
  FAILED = ' For an attempt, a conspiracy or a scheme that failed, the loss the person intended can count.';
export const REMOVAL = {
  'one-year': (s, row, r) => {
    const f = row.facts || {},
      y = year(s, f);
    return y.answer === 'no'
      ? {
          answer: 'no',
          why: `${y.note} This ground needs at least one year.${REST}`,
          cite: `${AF}, (48)(B)`,
        }
      : {
          answer: 'open',
          ...asked(s, f),
          needs: join(y.answer === 'yes' ? r.needs.replace(ONE_YEAR + ', and ', '') : r.needs, y.note),
        };
  },
  loss: (s, row, r) => {
    const f = row.facts || {},
      l = loss(s, row, f);
    return l.answer === 'no'
      ? {
          answer: 'no',
          why: `${l.note} This ground needs more than $10,000.${f.losses ? '' : RELATED}${
            s.inchoate ? '' : FAILED
          }${REST}`,
          cite: `${AF}(M)(i), (U)`,
        }
      : { answer: 'open', ...asked(s, f), needs: join(r.needs.replace(LOSS, lossWords(s, l, f)), l.note) };
  },
  /* The access device sections can meet up to three grounds, each with a test of its own. The rule lists them in bars, and an answer takes away only the ones that it closes. */
  device: (s, row, r) => {
    const f = row.facts || {},
      y = year(s, f),
      l = loss(s, row, f),
      FRAUD = 'Fraud or deceit',
      bars = r.bars
        .filter(([k]) => (k === FRAUD ? l : y).answer !== 'no')
        .map(([k, t]) => [
          k,
          k === FRAUD
            ? join(t.replace(LOSS, lossWords(s, l, f)), l.note)
            : join(y.answer === 'yes' ? t.replace(', and ' + ONE_YEAR, '') : t, y.note),
        ]);
    if (bars.length) return { answer: 'open', ...asked(s, f), say: { bars } };
    const others = r.bars.map(([k]) => k).filter(k => k !== FRAUD);
    return {
      answer: 'no',
      why: `${y.note} ${l.note} The ${others.join(' and ').toLowerCase()} ground${
        others.length > 1 ? 's need' : ' needs'
      } at least one year, and the fraud ground needs more than $10,000.${f.losses ? '' : RELATED}${
        s.inchoate ? '' : FAILED
      }${REST}`,
      cite: `${AF}${[others.includes('Theft') && '(G)', '(M)(i)', others.includes('Counterfeiting') && '(R)', '(U)']
        .filter(Boolean)
        .join(', ')}, (48)(B)`,
    };
  },
  /* The petty offense exception reads the term ordered too, § 1182(a)(2)(A)(ii)(II): six months or less. */
  petty: (s, row, r) => {
    const n = number((row.facts || {}).imposedMax);
    return n === null
      ? { answer: 'open' }
      : {
          answer: 'open',
          say: {
            relief: `${r.relief} The ${months(n)} that you entered is ${
              n > 6
                ? 'over the six-month limit.'
                : 'within the six-month limit. This also has to be the only such crime.'
            }`,
          },
        };
  },
};
