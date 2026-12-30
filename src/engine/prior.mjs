/* Earlier convictions that one count's prior record score has to leave out, 204 Pa. Code § 303a.4(b)(4).
 *
 * A score belongs to a count, § 303a.2(b)(1), and what is left out of it differs from count to count:
 *   (4)(ii)  every earlier DUI conviction, on a count of DUI
 *   (4)(i)   an earlier offense that contributed to a higher grade or maximum of a later conviction. Whether that reaches only the count it raised, or every count, is not settled.
 * The app is given a number, and only sometimes the convictions behind it. So it shows both ends of what can be left, the lowest score and the highest lower one, each with what has to remain for it, and adopts neither [A05]. With the convictions entered it takes them out itself.
 *
 * Read in the Pennsylvania Code on December 25, 2026, and (b)(1) and (b)(4) again on December 27, 2026. DUI convictions are those under 75 Pa.C.S. ch. 38 and former § 3731. Homicide by vehicle while DUI, § 3735, is not one of them.
 */
import { priorsRaise } from './raised.mjs';

export const RULE =
  'https://www.pacodeandbulletin.gov/Display/pacode?file=/secure/pacode/data/204/chapter303a/s303a.4.html';
const S = globalThis.self,
  AGAIN = 'If only some of them are, work the score out again for this charge.',
  WHICH = 'Confirm which prior changed the grade or maximum.';
export const isDuiCount = p => p.title === '75' && p.section === '3802';
/* The three questions, by the id they have in questions.js.
   groups: the prior offense groups such a conviction can be in. A DUI is in the first three, § 303a.10. A listed felony or a drug felony is in the second or above.
   if, say: where 0 is all that can be left. any: the condition where more than one score can be. */
export const OUT = {
  outDui: {
    groups: [1, 2, 3],
    cite: '204 Pa. Code § 303a.4(b)(4)(ii)',
    short: 'earlier DUIs left out',
    if: 'every conviction behind this score is an earlier DUI',
    any: 'this score counts an earlier DUI conviction',
    needs: 'whether this score counts an earlier DUI conviction',
    yes: 'You answered that this score already leaves out every earlier DUI conviction.',
    rule: 'An earlier DUI conviction is not scored on a DUI charge.',
    say: `If every conviction behind this score is a DUI, the score is 0 here. ${AGAIN}`,
    same: 'A score of 4 comes from crimes of violence alone, and no DUI is one. Leaving out an earlier DUI does not change it.',
    without: 'the earlier DUI convictions',
  },
  outRaiser: {
    groups: [1, 2, 3],
    cite: '204 Pa. Code § 303a.4(b)(4)(i)',
    short: 'the raising conviction left out',
    if: 'the conviction that raised this charge is the only one behind this score',
    any: 'this score counts the conviction that raised this charge',
    needs: 'whether this score counts the conviction that raised this charge',
    yes: 'You answered that this score already leaves out the conviction that raised this charge.',
    rule: `${WHICH} An earlier offense that raised the grade or maximum of this charge is not scored on it.`,
    say: 'If it is the only conviction behind this score, the score is 0 here. If there are others, work the score out again for this charge.',
    same: 'A score of 4 comes from crimes of violence alone. If the conviction that raised this charge is not one, leaving it out does not change the score.',
    without: 'the conviction that raised this charge',
  },
  outBan: {
    groups: [2, 3, 4],
    cite: '204 Pa. Code § 303a.4(b)(4)(i)',
    short: 'the disqualifying conviction left out',
    if: 'the conviction that creates the ban has to be left out and is the only one behind this score',
    any: 'the conviction that creates the ban has to be left out',
    needs: 'whether the conviction that creates the ban can be counted in this score',
    yes: 'You answered that this score already leaves out the conviction that creates the ban.',
    rule: `${WHICH} Whether the conviction that creates the firearm ban can be counted in the score for this charge is an open question.`,
    say: 'If it has to be left out and is the only one behind this score, the score is 0 here.',
    same: 'A score of 1 comes from misdemeanors alone, so the felony that creates the ban is not in it.',
    without: 'the conviction that creates the ban',
  },
};
/* 35 P.S. § 780-115 doubles the maximum of a drug offense after an earlier drug conviction. Whether § 303a.4(b)(4)(i) takes that conviction out of the score of the same charge is open, so its words name the point and adopt neither side. */
const DOUBLED = {
  ...OUT.outRaiser,
  short: 'the earlier drug conviction left out',
  if: 'the conviction that doubled this maximum has to be left out and is the only one behind this score',
  any: 'the conviction that doubled this maximum has to be left out',
  needs: 'whether the conviction that doubled this maximum can be counted in this score',
  yes: 'You answered that this score already leaves out the conviction that doubled this maximum.',
  rule: `${WHICH} Whether the conviction that doubled this maximum under 35 P.S. § 780-115 can be counted in the score for this charge is an open question.`,
  say: 'If it has to be left out and is the only one behind this score, the score is 0 here.',
  same: 'A score of 4 comes from crimes of violence alone. If the conviction that doubled this maximum is not one, leaving it out does not change the score.',
  without: 'the conviction that doubled this maximum',
};
/* Beside each other such a charge and one that a prior raised in another way have one line in the totals. Its words hold for both: the first is an open question, and the second a rule. */
const EACH = {
  short: OUT.outRaiser.short,
  if: 'the conviction that raised each of these charges has to be left out of its score and is the only one behind it',
  any: 'the conviction that raised each of these charges has to be left out of its score',
};
export const isDoubled = row => !!row.entry && /780-115/.test(row.entry.desc);
const wordsOf = (q, row) => (q === 'outRaiser' && isDoubled(row) ? DOUBLED : OUT[q]);
/* A crime of violence can raise a charge of stalking, 18 Pa.C.S. § 2709.1(c)(2), and an earlier conviction can raise one of weapons of mass destruction, § 2716. Both can be in the fourth group. */
const groupsOf = (q, e) =>
  q === 'outRaiser' && e && (/crime of violence/i.test(e.desc) || /^18 Pa\.C\.S\. § 2716/.test(e.cite))
    ? [1, 2, 3, 4]
    : OUT[q].groups;
/* Which of the three belong to this count, whatever its score, in the order they are settled. */
export function outOf(p, row) {
  if (!row.entry) return [];
  if (isDuiCount(p)) return ['outDui'];
  /* 18 Pa.C.S. § 6105(a.1)(1.1)(i)(A): an earlier § 6105 conviction makes the charge F-1, so (b)(4)(i) names it in terms. A ban that rests on a listed felony or a drug felony makes it F-2 instead of the M-1 of § 6119, and whether that is a raised grade is open. Any other ban leaves it M-1. A charge after an earlier § 6105 conviction can have both: the ban behind it still rests on a felony. */
  if (p.title === '18' && /^6105\(a\)\(1\)/.test(p.key))
    return [
      ...(/previous conviction/i.test(row.entry.desc) ? ['outRaiser'] : []),
      ...(/^F/.test(row.entry.cls) ? ['outBan'] : []),
    ];
  /* The doubled term of a repeat drug offense is left out for an attempt, a solicitation or a conspiracy (attempt.mjs), so no prior raised that maximum. */
  if (isDoubled(row) && row.adjustments && row.adjustments.inchoate) return [];
  return priorsRaise(row.entry) ? ['outRaiser'] : [];
}
/* At a score of 0 there is nothing to leave out. */
export const leavesOut = (p, row) => (+row.prs > 0 ? outOf(p, row) : []);

/* ---- what is left of a score ---- */
/* Only the most serious group that remains is counted, § 303a.13(b), so the same exclusion can leave different scores. mix: the convictions in the groups 1 to 4. */
const scoreOf = mix => S.SGLogic.prsFromCounts({ pog1: mix[0], pog2: mix[1], pog3: mix[2], pog4: mix[3] }).prs,
  upTo = n => Array.from({ length: n + 1 }, (_, i) => i),
  mixes = most => most.map(upTo).reduce((l, k) => l.flatMap(x => k.map(n => [...x, n])), [[]]),
  /* Three convictions stand for three or more. With a fourth, taking some out leaves nothing that three do not. */
  ANY = mixes([3, 3, 3, 3]),
  /* Every way to take at least one conviction out of the groups. */
  without = (mix, groups) =>
    mixes(mix.map((n, i) => (groups.includes(i + 1) ? n : 0)))
      .filter(out => out.some(Boolean))
      .map(out => mix.map((n, i) => n - out[i])),
  mixOf = n => [1, 2, 3, 4].map(g => n['pog' + g] || 0),
  known = new Map(),
  sorted = l => [...new Set(l)].sort((a, b) => a - b);
/* The scores that can be left on a count at prs. behind: the convictions entered on the score sheet, if they are what this score rests on. Then a score that comes out higher counts too, because three felonies of the second group weigh more than one of the third. */
export function leftOf(q, prs, behind = null, groups = OUT[q].groups) {
  if (behind) return sorted(without(mixOf(behind), groups).map(scoreOf)).filter(n => n !== +prs);
  const key = groups.join() + '|' + prs;
  if (!known.has(key))
    known.set(
      key,
      sorted(
        ANY.filter(mix => scoreOf(mix) === +prs)
          .flatMap(mix => without(mix, groups))
          .map(scoreOf),
      ).filter(n => n < +prs),
    );
  return known.get(key);
}
/* Said of a result whose name already gives the score, so the block of that result leaves it out (figures.jsx). */
export const ZERO = 'This charge then has PRS 0.';
/* What has to remain for each score. */
const REMAINS = [
  'no other conviction counts',
  'one or two misdemeanors do',
  'one serious crime, one or two other felonies, or three or more misdemeanors do',
  'one crime of violence, two or more serious crimes, or three or more other felonies do',
];
const endsText = l => l.map(n => `PRS ${n} if ${REMAINS[n]}.`).join(' ');
const COUNTED = {
  outDui: 'an earlier DUI conviction',
  outRaiser: 'the conviction that raised this charge',
};
/* The convictions of the score sheet, as far as they are behind the score of this count. taken: the earlier DUI convictions are already out of it. */
const duisIn = n => (n.dui1 || 0) + (n.dui2 || 0) + (n.dui3 || 0);
function leftOn(q, row) {
  const n = row.behind,
    o = wordsOf(q, row);
  if (!n) return { l: leftOf(q, row.prs, null, groupsOf(q, row.entry)), same: o.same };
  if (q === 'outDui') {
    /* The sheet says which convictions are DUIs, so what is left without them is known. */
    const left = scoreOf(mixOf(n).map((k, i) => Math.max(0, k - (n['dui' + (i + 1)] || 0))));
    return {
      l: n.taken || left === +row.prs ? [] : [left],
      same: n.taken
        ? 'The earlier DUI convictions entered for the case are already left out of this score.'
        : duisIn(n)
        ? `Without the earlier DUI convictions entered, this score stays at ${row.prs}.`
        : 'No DUI is among the convictions entered for this score.',
    };
  }
  const groups = groupsOf(q, row.entry),
    has = mixOf(n).some((k, i) => k && groups.includes(i + 1));
  return {
    l: leftOf(q, row.prs, n, groups),
    same: has
      ? `With the convictions entered, this score stays at ${row.prs} without ${o.without}.`
      : q === 'outBan'
      ? 'None of the convictions entered for this score is a felony, so the one that creates the ban is not in it.'
      : `None of the convictions entered for this score can be ${o.without}.`,
  };
}
export function scoreResults(a, row, info, { p, f, add, rule }) {
  const asked = leavesOut(p, row),
    b = row.beside;
  /* Of two questions about one score the second waits until the first one is settled, because a lower score is entered for the first and the second is asked of that one. → true where the result stands open */
  const result = (q, later) => {
    const o = wordsOf(q, row),
      /* Nobody has settled whether such a conviction is left out at all. */
      unsettled = q === 'outBan' || o === DOUBLED,
      { l, same } = leftOn(q, row),
      ruled = why => void rule({ family: 'prior', why, cite: o.cite });
    if (f[q] === 'yes') return ruled(o.yes);
    /* A DUI on the score sheet contradicts that answer (paper.js), and the sheet then says what the score counts. */
    if (q === 'outDui' && row.history?.dui === 'none' && !(row.behind && (row.behind.taken || duisIn(row.behind))))
      return ruled('You answered that there is no earlier DUI matter, so this score has none to leave out.');
    if (!l.length) return ruled(same);
    const [low, high] = [l[0], l[l.length - 1]],
      /* Nothing but 0 can be left, and nobody has entered what is behind the score. */
      bare = !row.behind && high === 0,
      stays =
        q !== 'outDui' &&
        row.behind &&
        without(mixOf(row.behind), groupsOf(q, row.entry)).some(mix => scoreOf(mix) === +row.prs),
      ends = bare
        ? ''
        : row.behind && q === 'outDui'
        ? `With the convictions entered, the score without ${o.without} is ${low}.`
        : row.behind
        ? `With the convictions entered, the score without it is ${l.join(' or ')}${
            stays ? `, or stays at ${row.prs}` : ''
          }${stays || l.length > 1 ? ', depending on which conviction it is' : ''}.`
        : endsText(l);
    add({
      id: q,
      family: 'prior',
      section: '§ 303a.4(b)(4)',
      status: f[q] === 'no' && !unsettled ? 'fits' : 'open',
      if: bare ? o.if : o.any,
      /* What the client reads: one condition with one range. */
      ...(!bare && low === 0 && { ifLow: o.if }),
      short: o.short,
      /* Which of the two it is, and the words for both of them at once (scenarios.mjs, speaker). */
      ...(q === 'outRaiser' && {
        point: o === DOUBLED ? 'doubled' : 'raised',
        each: { short: EACH.short, if: bare ? EACH.if : EACH.any, ...(!bare && low === 0 && { ifLow: EACH.if }) },
      }),
      prs: String(low),
      ...(high !== low && { prsElse: String(high), between: high - low > 1 }),
      unsure: ends || ZERO,
      moves: ['range', 'probation'],
      say:
        f[q] === 'no' && !unsettled
          ? `You answered that this score counts ${
              COUNTED[q]
            }. On this charge it has to be left out, so work the score out again. ${
              ends || 'If no other conviction counts, the score is 0 here.'
            }`
          : `${o.rule} ${
              bare
                ? o.say
                : `${
                    unsettled ? 'If it has to be left out, work' : 'Work'
                  } the score out again for this charge. ${ends}`
            }`,
      needs: [o.needs],
      asks: [q, ...later.filter(k => leftOn(k, row).l.length)],
      still: bare ? 'It holds only if no other conviction counts.' : '',
      cite: o.cite,
      url: RULE,
    });
    return true;
  };
  if (asked.length) asked.some((q, i) => result(q, asked.slice(i + 1)));
  else if (b && row.entry && +row.prs > 0 && +b.prs < +row.prs)
    /* An earlier DUI raised another count of the case, and a DUI is among the convictions entered for this score. */
    add({
      id: 'raiser-' + b.prs,
      family: 'prior',
      section: '§ 303a.4(b)(4)(i)',
      status: 'open',
      if: `the earlier DUI in this score raised ${b.name} and has to be left out here too`,
      short: 'the earlier DUI left out here too',
      prs: b.prs,
      unsure: `Without it this charge has PRS ${b.prs}.`,
      moves: ['range', 'probation'],
      say: `The convictions entered for this score include an earlier DUI. If it is the one that raised the grade or maximum of ${b.name}, whether it is left out of the score only there, or on every charge, is an open question. Without it the score here is ${b.prs}.`,
      needs: [
        `whether the earlier DUI in this score raised ${b.name}, and whether a conviction that raised one charge is also left out of the score of the others`,
      ],
      asks: [],
      still: '',
      cite: '204 Pa. Code §§ 303a.2(b)(1), 303a.4(b)(4)(i), (ii)',
      url: RULE,
    });
}
