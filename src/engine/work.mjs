/* What the answers about a bank job, an auctioneer's license and health care work do to the rules that wait for them. answers.mjs takes these entries in and says what an entry returns.
 * Nothing here reads today's date. A bar that ends by itself is given as the day on which it ends. */
export const blankWork = () => ({
  sentencingDate: '', // from the dates of the case, like offenseDate
  bankConsent: '',
  released: '',
  licenseTerm: '',
  certified: '',
  attempted: '',
  careLink: '',
  earlierExclusions: '',
  coveredDays: null, // set from the case, never asked: the days of the offenses that a bank rule can reach, by the name of its answer, where they differ (app/side.js)
});
/* The same day so many months later. A month without that day ends the period on the first of the next one, which is the later reading. */
export function addMonths(day, n) {
  const [y, m, d] = day.split('-').map(Number),
    t = new Date(Date.UTC(y, m - 1 + n, d));
  return (t.getUTCDate() === d ? t : new Date(Date.UTC(y, m + n, 1))).toISOString().slice(0, 10);
}
const dayAfter = day => new Date(Date.parse(day) + 864e5).toISOString().slice(0, 10);
export const inFull = day =>
  new Date(day).toLocaleDateString('en-US', { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric' });
const cap = s => s.charAt(0).toUpperCase() + s.slice(1),
  isYoung = age => age !== '' && +age <= 21;

/* The days on which 12 U.S.C. § 1829 stops barring a person from an insured bank, the first one first. 12 U.S.C. § 1829(c)(1); 12 C.F.R. § 303.222(c).
 *   conduct   seven years or more since the offense, so its anniversary is free. With several covered offenses they run from the last one.
 *   release   the person was incarcerated for the offense, and five years or more have passed since release, so that anniversary is free
 *   youth     the person was 21 or younger at the offense, and MORE than 30 months have passed since sentencing, so the last day of the 30 months is still barred */
export function bankEnds({ offense = '', last = offense, released = '', sentenced = '', age = '' }) {
  const after = day => day && (!offense || day >= offense);
  return [
    last && { by: 'conduct', day: addMonths(last, 84) },
    after(released) && { by: 'release', day: addMonths(released, 60) },
    after(sentenced) && isYoung(age) && { by: 'youth', day: dayAfter(addMonths(sentenced, 30)) },
  ]
    .filter(Boolean)
    .sort((a, b) => a.day.localeCompare(b.day));
}
/* How long the bank bar lasts, with the days that were entered, and what is still missing. Empty where nothing was entered, so the rule keeps its own words.
   latest: the day of the last offense, where the case has several. */
const since = latest =>
  `seven years after the ${latest ? 'last offense in this case that the rule can reach' : 'offense'}`;
function bankTime(f, latest) {
  const l = bankEnds({
      offense: f.offenseDate,
      last: latest || f.offenseDate,
      released: f.released,
      sentenced: f.sentencingDate,
      age: f.defendantAge,
    }),
    has = by => l.some(x => x.by === by),
    end = {
      conduct: since(latest),
      release: 'five years after release',
      youth:
        'once more than 30 months have passed since sentencing, because the person was 21 or younger at the offense',
    };
  if (!l.length) return '';
  return [
    `The bar ends on ${inFull(l[0].day)}, ${end[l[0].by]}.`,
    ...l
      .slice(1)
      .map(
        x =>
          `${x.by === 'youth' ? 'The 30-month rule for a young person' : cap(end[x.by])} comes later, on ${inFull(
            x.day,
          )}.`,
      ),
    !has('conduct') && 'It can end sooner, seven years after the offense. The day of the offense is not entered.',
    !has('release') &&
      'If the person is incarcerated for this offense, five years after release ends it too, if that comes first.',
    !has('youth') &&
      (f.defendantAge === ''
        ? 'If the person was 21 or younger at the offense, it ends once more than 30 months have passed since sentencing.'
        : isYoung(f.defendantAge) &&
          'The person was 21 or younger at the offense, so it can end once more than 30 months have passed since sentencing. That day is not entered.'),
  ]
    .filter(Boolean)
    .join(' ');
}
/* A program has no sentence and no release, so only the seven years from the offense are sure. */
const programTime = (f, latest, last = latest || f.offenseDate) =>
  last
    ? `The bar ends on ${inFull(addMonths(last, 84))}, ${since(
        latest,
      )}. Whether the 30-month rule for a person aged 21 or younger runs without a sentence is not settled.`
    : '';
/* 12 U.S.C. § 1829(a)(1): no work at an insured bank without prior written consent. */
const bank = (key, time) => {
  const say = words => (words ? { say: { duration: words } } : {}),
    /* 12 C.F.R. § 303.222(c)(1)(iii): the seven years run from “the last date of any of the underlying offenses.” A count without a day leaves the last one open. */
    together = (f, days) => {
      if (new Set(days).size < 2) return '';
      const words = days.every(Boolean) && time(f, [...days].sort().pop());
      return words
        ? `${words} The bar stays until every covered offense in this case is past its own end.`
        : 'With several covered offenses, the seven years run from the last one. The day of one offense is not entered, so no end date is given.';
    },
    entry = (s, row) =>
      row.facts.bankConsent === 'yes'
        ? {
            answer: 'no',
            why: 'You answered that the FDIC has given its prior written consent. Check that it covers this offense and this job.',
            cite: '12 U.S.C. § 1829(a)(1)',
          }
        : { answer: 'open', ...say(together(row.facts, (row.facts.coveredDays || {})[key] || []) || time(row.facts)) };
  entry.across = (row, rows) => {
    const duration = together(
      row.facts,
      rows.map(r => r.facts.offenseDate),
    );
    return duration ? { duration } : null;
  };
  return entry;
};
/* The minimum period of a mandatory exclusion goes by earlier occasions of conviction, not by counts: 42 U.S.C. § 1320a-7(c)(3)(B), (G). */
const PERIOD = {
    none: 'At least 5 years, because no earlier occasion of conviction for a mandatory-exclusion offense was entered. Several counts on one occasion count once.',
    one: 'At least 10 years, because of one earlier occasion of conviction for a mandatory-exclusion offense. Several counts on one occasion count once.',
    more: 'Permanent, because of two or more earlier occasions of conviction for a mandatory-exclusion offense.',
  },
  /* A request for reinstatement waits for the end of a set term, 42 C.F.R. § 1001.3001(a), and a permanent exclusion has none. A reversal still ends it, § 1001.3005(a). */
  FOREVER =
    'A permanent exclusion has no end date, so there is no day on which to ask for reinstatement. If the conviction is reversed or vacated on appeal, the exclusion must be withdrawn, back to its first day. Another exclusion can still stand. Whether ARD without a guilty plea counts as a conviction is not settled.',
  /* earlier: the answer itself, for the client’s sentence (app/plain.js). */
  period = (row, r) => {
    const earlier = row.facts.earlierExclusions,
      words = PERIOD[earlier],
      [other = ''] = / For fraud or theft against another government program.*$/.exec(r.duration || '') || [];
    return words ? { duration: words + other, earlier, ...(earlier === 'more' && { relief: FOREVER }) } : null;
  },
  /* Found on this charge, it is the same exclusion whether or not a rule names the offense, so it goes by one name. */
  EXCLUDED = { title: 'Mandatory exclusion from Medicare and Medicaid for patient abuse' },
  excluded = (row, r) => {
    const say = { ...(row.facts.careLink === 'yes' && r.metBy === 'care' && EXCLUDED), ...period(row, r) };
    return Object.keys(say).length ? { say } : {};
  };
/* Whether the record is filed, for an offense that § 26(a) does not name. The comparison stays the Board’s, so the rule keeps its label and says what the answer leaves open. */
const FILED = {
  no: 'No filing reported. The § 26(a) record-filing condition remains open. Check again for a certified or exemplified record.',
  yes: 'Filing reported. Verify the record and date. Review the offense analogy and Act 53 before advising on suspension or revocation.',
  '': 'Confirm whether the Board received a certified or exemplified copy.',
};
const ACT_53 =
  '63 Pa.C.S. § 3113 and 18 Pa.C.S. § 9124(a.1)(3) do not call for an individual assessment first. No decision was found on that.';
export const WORK = {
  bank: bank('bank', bankTime),
  'bank-program': bank('bank-program', programTime),
  /* 63 P.S. § 734.26(a): a listed conviction during the license term, and a certified record filed with the Board. Of the inchoate crimes it names conspiracy to defraud alone. */
  auction: (s, row, r) => {
    const f = row.facts,
      like = s.inchoate && ['attempt', 'solicitation'].includes(f.attempted);
    if (f.licenseTerm === 'out')
      return {
        answer: 'no',
        why: 'You answered that the conviction is outside the license term. The Board’s power to refuse, suspend or revoke for an earlier conviction, or to suspend while a charge is pending, is a separate rule.',
        cite: '63 P.S. § 734.26(a)',
      };
    const missing = [
      f.licenseTerm !== 'in' && 'the conviction comes during the license term',
      s.inchoate &&
        f.attempted !== 'conspiracy' &&
        'the count is a criminal conspiracy to defraud, or the Board finds a like offense',
      f.certified !== 'yes' &&
        'a certified or exemplified copy of the record is filed with the Board' +
          (f.certified === 'no' ? '. None is filed yet, and one can still be filed.' : ''),
    ].filter(Boolean);
    return {
      answer: 'open',
      ...(like && { status: 'review' }),
      ...((like || r.status === 'review') && { say: { text: `${r.text} ${FILED[f.certified] || FILED['']}` } }),
      needs: missing.length ? missing.join(', and ') : ACT_53,
    };
  },
  /* 42 U.S.C. § 1320a-7(a)(2): any offense, if it relates to neglect or abuse of a patient in connection with the delivery of a health care item or service. */
  care: (s, row, r) =>
    row.facts.careLink === 'no'
      ? {
          answer: 'no',
          why: 'You answered that the offense did not involve neglect or abuse of a patient in the delivery of health care, which takes in any service for physical, mental or emotional needs. Other grounds for exclusion are separate.',
          cite: '42 U.S.C. § 1320a-7(a)(2)',
        }
      : row.facts.careLink === 'yes' && s.summary
      ? {
          answer: 'open',
          status: 'depends',
          needs:
            'a summary offense is a “criminal offense” under 42 U.S.C. § 1320a-7(a)(2). The regulation reaches “any offense,” 42 C.F.R. § 1001.101(b), and no decision on a summary offense was checked',
          ...excluded(row, r),
        }
      : row.facts.careLink === 'yes'
      ? {
          answer: 'yes',
          status: 'yes',
          needs:
            'the offense, as an attempt, a solicitation or a conspiracy, still relates to neglect or abuse of a patient',
          ...excluded(row, r),
        }
      : { answer: 'open', ...excluded(row, r) },
  /* The other mandatory grounds have a tie of their own to test, but the same periods. */
  exclusion: (s, row, r) => ({ answer: 'open', ...excluded(row, r) }),
};
