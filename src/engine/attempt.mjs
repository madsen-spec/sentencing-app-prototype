/* The maximum for an attempt, a solicitation or a conspiracy.
 * 18 Pa.C.S. § 905(a) gives each the grade of the crime itself, so its maximum is the crime's own: Commonwealth v. Hoke, 962 A.2d 664 (Pa. 2009).
 * One point stays open. Where the crime's statute sets a longer term than its grade does, or adds to it for a prior conviction or a minor, no decision was found
 * that settles whether the longer term comes along. (The doubling in 35 P.S. § 780-115 does not: Young. Helsel gives an attempt to rape a child the 40 years, in passing.)
 * Both figures are then shown, and marked as a question of law. */
import './self.js';
import { EXHAUST } from './fines.mjs';
const S = globalThis.self,
  link = (t, s) => S.SGChargeLimits.link(t, s),
  ACT = 'https://www.legis.state.pa.us/WU01/LI/LI/US/HTM/1972/0/0064..HTM',
  CL = 'https://www.courtlistener.com/opinion/';
const HOKE = {
  cite: '18 Pa.C.S. § 905(a); Commonwealth v. Hoke, 962 A.2d 664 (Pa. 2009)',
  url: CL + '1941132/commonwealth-v-hoke/',
};
const HELSEL = {
  cite: '18 Pa.C.S. § 905(a); Commonwealth v. Helsel, 53 A.3d 906, 910–11 & n.4 (Pa. Super. 2012)',
  url: CL + '5145670/commonwealth-v-helsel/',
};
const YOUNG = {
  cite: '35 P.S. § 780-115; Commonwealth v. Young, 922 A.2d 913, 917–18 (Pa. Super. 2007)',
  url: CL + '2074188/commonwealth-v-young/',
};
const MINOR = { cite: '35 P.S. § 780-114', url: ACT },
  PRIOR = { cite: '35 P.S. § 780-113(b), (c)', url: ACT };
const SAME = {
  text: 'An attempt, solicitation or conspiracy has the same maximum as the crime itself.',
  ...HOKE,
  settled: true,
};
const open = (what, both = 'maximums') =>
  `No decision was found on whether ${what} reaches an attempt, solicitation or conspiracy, so both ${both} are shown.`;
const STRICT =
  ' The Superior Court read a similar increase, § 780-115, strictly and kept it out of a conspiracy sentence.';
const OR_LIFE =
  'If the maximum is 20 years, the minimum sentence cannot be more than 10 years (120 months). This range is not cut to that, because the life maximum may apply instead.';
const NO = { distributionMinor: 'no', repeatPwid: 'no', priorSection13: 'no', repeatAdministrative: 'no' };

const size = t => {
  const m = /Up to (\d+) (year|month|day)s?$/.exec(String(t || ''));
  return m && { n: +m[1], unit: m[2], months: m[2] === 'year' ? +m[1] * 12 : m[2] === 'month' ? +m[1] : m[1] / 30 };
};
const years = n => ({ n, unit: 'year', months: n * 12 }),
  say = x => x.n + ' ' + x.unit + (x.n === 1 ? '' : 's'),
  one = x => ({ text: 'Up to ' + say(x), note: '', short: 'Up to ' + say(x) });
/* Two figures. law marks a point the courts have not settled, as opposed to a fact to be proved. A low figure in months goes through “months”, because the totals read two figures in years only. */
function two(low, high, fact, src) {
  const o = {
    least: low.months,
    most: high.months,
    leastWords: low.n + '-' + low.unit,
    mostWords: say(high),
    fact,
    ...src,
    law: true,
  };
  return {
    ...one(low),
    short: `Up to ${say(low)}, or up to ${low.unit === high.unit ? high.n : say(high)} if ${fact}`,
    ...(low.unit === 'year' ? { either: o } : { months: low.months, adjective: low.n + '-' + low.unit, later: o }),
  };
}
const cash = t => (/\$[\d,]+/.exec(t) || [''])[0];

function drug(row, info) {
  const m = info.raw.maximum,
    about = (row.entry.parentDescription || '') + ' ' + row.entry.desc,
    minor = /780-114/.test(about);
  /* Marijuana plants: the weight decides between 5 and 10 years, and a sale to a minor could double either. */
  if (m.either)
    return !minor
      ? { notes: [SAME] }
      : {
          maximum: two(
            years(m.either.least / 24),
            years(m.either.most / 12),
            'the marijuana weighed more than 1,000 pounds and the increase for distribution to a minor applies',
            MINOR,
          ),
          notes: [
            SAME,
            {
              text: `If only one of those is true, the maximum is ${m.either.most / 24} years. ${open(
                'the increase for distribution to a minor',
              )}${STRICT}`,
              ...MINOR,
            },
          ],
        };
  const now = size(m.text);
  if (!now) return null;
  const base = S.SGDrugPenalties.analyze({ ...row, adjustments: { ...row.adjustments, inchoate: false } }, NO),
    low = size(base.maximum.text),
    less = cash(base.fine.maximum),
    more = cash(info.raw.fine.maximum);
  /* Both amounts give way to a larger one that exhausts the assets and the profits, where the crime has that measure (fines.mjs). */
  const fine =
    !minor && less !== more
      ? `Up to ${less}, or up to ${more} if the increase for a prior conviction applies${
          /asset\/profit/.test(base.fine.maximum) ? `, or ${EXHAUST}` : ''
        }`
      : null;
  if (low.months !== now.months)
    return {
      maximum: two(
        low,
        now,
        minor ? 'the increase for distribution to a minor applies' : 'the increase for a prior conviction applies',
        minor ? MINOR : PRIOR,
      ),
      fine,
      notes: [
        SAME,
        {
          text:
            open(minor ? 'the increase for distribution to a minor' : 'the increase for a prior conviction') + STRICT,
          ...(minor ? MINOR : PRIOR),
        },
      ],
    };
  return {
    maximum: one(now),
    fine,
    notes: [
      SAME,
      ...(/780-115/.test(about)
        ? [
            {
              text: 'The doubled term and fine for a repeat offense are left out. The Superior Court has held that they do not reach a conspiracy, and it reasoned the same way about any attempt, solicitation or conspiracy.',
              ...YOUNG,
            },
          ]
        : fine
        ? [{ text: open('the higher fine for a prior conviction', 'fines') + STRICT, ...PRIOR }]
        : []),
    ],
  };
}
/* Title 18: the grade sets the ordinary term, and some crimes set a longer one, or a shorter one, for themselves. */
function crime(p, info, done) {
  const own = { cite: '18 Pa.C.S. §§ 905(a), 1104(1), 7107(b)', url: link('18', '7107') };
  if (/^7107\(/.test(p.key))
    return {
      maximum: two(years(1), years(5), 'the ordinary term for a first-degree misdemeanor applies', own),
      notes: [
        {
          text: 'The crime itself has a one-year maximum, less than its grade does. ' + open('the shorter term'),
          ...own,
        },
      ],
    };
  const lim = done.limit,
    most = lim.other ? lim.other.most : lim.months,
    longer = w => ({
      text:
        `The crime itself carries up to ${w}, more than its grade does. ` +
        (p.key === '3121(c)'
          ? 'The Superior Court has said that an attempt to rape a child carries that maximum under § 905(a), while deciding another question. No decision was found on a solicitation or a conspiracy, so both maximums are shown.'
          : open('the longer term') +
            ' The Superior Court has said that it does for an attempt to rape a child, while deciding another question.'),
      ...HELSEL,
    });
  if (lim.life && /^(3121\(d\)|3123\(c\))$/.test(p.key))
    return {
      maximum: { text: '20 years or life', note: '', short: '20 years or life', orLife: 240 },
      notes: [longer('life')],
    };
  if (!lim.months || most <= 240 || p.grade !== 'F-1') return null;
  return {
    maximum: two(
      years(20),
      years(most / 12),
      (lim.other ? lim.other.fact + ' and ' : '') + 'the longer term for the completed crime applies',
      HELSEL,
    ),
    notes: [longer(most / 12 + ' years')],
  };
}
/* Adds the step to what the calculator's modules answered for this row. The range is read again, because it is held to half the maximum. */
export function attempt(row, info, cell) {
  if (!row.entry || !row.adjustments || !row.adjustments.inchoate) return info;
  const L = S.SGChargeLimits,
    p = L.identify(row),
    done = L.charge({ ...row, adjustments: { ...row.adjustments, inchoate: false } }, null);
  const x =
    p.title === '35' && /^780-113/.test(p.key)
      ? drug(row, info)
      : p.title === '18'
      ? crime(p, info, done)
      : p.title === '75' && /^3808\((?:a\)\(1|b)\)/.test(p.key)
      ? { maximum: one({ n: 90, unit: 'day' }), fine: done.short.fine, notes: [SAME] }
      : p.title === '75' && p.key === '3367'
      ? { fine: done.short.fine, notes: [SAME] }
      : null;
  info.attempt = x ? [...x.notes] : [];
  if (x && x.fine) info.short.fine = x.fine;
  if (x && x.maximum) {
    info.raw.maximum = x.maximum;
    info.short.maximum = x.maximum.short;
    info.limit = L.limit(x.maximum.short, x.maximum, row);
    if (x.maximum.later) info.limit.other = x.maximum.later;
    if (x.maximum.orLife) Object.assign(info.limit, { orLife: x.maximum.orLife, why: OR_LIFE });
    info.range = L.fit(cell, info.limit, info.minimum);
    /* The range is read first, while the limit is still open, so it is not cut to half of 20 years. After that the totals can add the 20 years and name the life term. */
    if (x.maximum.orLife)
      Object.assign(info.limit, L.limit('Up to 20 years', null, null), {
        unknown: false,
        other: {
          least: 240,
          most: Infinity,
          leastWords: '20-year',
          mostWords: 'life',
          fact: 'the longer term for the completed crime applies',
          law: true,
          ...HELSEL,
        },
      });
  }
  /* Outside the Crimes Code and the Drug Act, an attempt keeps the crime's own minimum. */
  const floor = info.minimum && (info.minimum.fixed || info.minimum.when[0]);
  if (floor && p.title !== '18')
    info.attempt.push({
      text: 'The minimum shown is the one for the crime itself. Hoke held that a drug minimum that does not name conspiracy does not reach one, and called that “the correct rule.” Confirm the point before relying on this figure for an attempt, solicitation or conspiracy.',
      cite: `18 Pa.C.S. § 905(a); ${floor.cite}; Commonwealth v. Hoke, 962 A.2d 664, 668–69 (Pa. 2009)`,
      url: HOKE.url,
    });
  /* An attempt has the ordinary fine for its grade here. Where the crime sets its own, say so. */
  const own = done.short.fine,
    now = info.short.fine;
  if (p.title !== '35' && own !== now && /\$/.test(own) && /\$/.test(now))
    info.attempt.push({
      text: `The fine shown is the ordinary one for the grade. The crime itself carries ${own.replace(
        /^Up/,
        'up',
      )}. No decision was found on whether that fine reaches an attempt, solicitation or conspiracy.`,
      cite: '18 Pa.C.S. §§ 905(a), 1101',
      url: link('18', '1101'),
    });
  return info;
}
