/* Earlier convictions that one count's prior record score has to leave out, 204 Pa. Code § 303a.4(b)(4).
 *
 * A score belongs to a count, § 303a.2(b)(1), and what is left out of it differs from count to count:
 *   (4)(ii)  every earlier DUI conviction, on a count of DUI
 *   (4)(i)   an earlier offense that raised the grade or the maximum of a later conviction. Whether that reaches only the count it raised, or every count, is not settled.
 * The app is given a number, not the convictions behind it, so it cannot take one out. Until the answer is known it shows the lowest range the rule can bring, the one at score 0, beside the ordinary one.
 *
 * Read in the Pennsylvania Code on December 25, 2026. DUI convictions are those under 75 Pa.C.S. ch. 38 and former § 3731. Homicide by vehicle while DUI, § 3735, is not one of them.
 */
import { priorsRaise } from './raised.mjs';

const RULE = 'https://www.pacodeandbulletin.gov/Display/pacode?file=/secure/pacode/data/204/chapter303a/s303a.4.html',
  AGAIN = 'If only some of them are, work the score out again for this charge.';
export const isDuiCount = p => p.title === '75' && p.section === '3802';
/* The three questions, by the id they have in questions.js. */
export const OUT = {
  outDui: {
    cite: '204 Pa. Code § 303a.4(b)(4)(ii)',
    short: 'earlier DUIs left out',
    if: 'every conviction behind this score is an earlier DUI',
    needs: 'whether this score counts an earlier DUI conviction',
    yes: 'You answered that this score already leaves out every earlier DUI conviction.',
    say: `An earlier DUI conviction is not scored on a DUI charge. If every conviction behind this score is a DUI, the score is 0 here. ${AGAIN}`,
  },
  outRaiser: {
    cite: '204 Pa. Code § 303a.4(b)(4)(i)',
    short: 'the raising conviction left out',
    if: 'the conviction that raised this charge is the only one behind this score',
    needs: 'whether this score counts the conviction that raised this charge',
    yes: 'You answered that this score already leaves out the conviction that raised this charge.',
    say: `An earlier offense that raised the grade or maximum of this charge is not scored on it. If it is the only conviction behind this score, the score is 0 here. If there are others, work the score out again for this charge.`,
  },
  outBan: {
    cite: '204 Pa. Code § 303a.4(b)(4)(i)',
    short: 'the disqualifying conviction left out',
    if: 'the conviction that creates the ban has to be left out and is the only one behind this score',
    needs: 'whether the conviction that creates the ban can be counted in this score',
    yes: 'You answered that this score already leaves out the conviction that creates the ban.',
    say: 'Whether the conviction that creates the firearm ban can be counted in the score for this charge is an open question. If it has to be left out and is the only one behind this score, the score is 0 here.',
  },
};
/* Which of the three this count raises. */
export function leavesOut(p, row) {
  if (!row.entry || !(+row.prs > 0)) return null;
  if (isDuiCount(p)) return 'outDui';
  /* 18 Pa.C.S. § 6105(a.1)(1.1)(i)(A): an earlier § 6105 conviction makes the charge F-1, so (b)(4)(i) names it in terms. A ban that rests on a listed felony or a drug felony makes it F-2 instead of the M-1 of § 6119, and whether that is a raised grade is open. Any other ban leaves it M-1. */
  if (p.title === '18' && /^6105\(a\)\(1\)/.test(p.key))
    return /previous conviction/i.test(row.entry.desc) ? 'outRaiser' : /^F/.test(row.entry.cls) ? 'outBan' : null;
  return priorsRaise(row.entry) ? 'outRaiser' : null;
}
const COUNTED = {
  outDui: 'an earlier DUI conviction',
  outRaiser: 'the conviction that raised this charge',
};
export function scoreResults(a, row, info, { p, f, add, rule }) {
  const q = leavesOut(p, row),
    b = row.beside;
  if (q) {
    const o = OUT[q];
    if (f[q] === 'yes') rule({ family: 'prior', why: o.yes, cite: o.cite });
    else
      add({
        id: q,
        family: 'prior',
        section: '§ 303a.4(b)(4)',
        status: f[q] === 'no' && q !== 'outBan' ? 'fits' : 'open',
        if: o.if,
        short: o.short,
        prs: '0',
        moves: ['range', 'probation'],
        say:
          f[q] === 'no' && COUNTED[q]
            ? `You answered that this score counts ${COUNTED[q]}. On this charge it has to be left out, so work the score out again. If no other conviction counts, the score is 0 here.`
            : o.say,
        needs: [o.needs],
        asks: [q],
        still: 'It holds only if no other conviction counts.',
        cite: o.cite,
        url: RULE,
      });
  } else if (b && row.entry && +row.prs > 0 && +b.prs < +row.prs)
    /* Another count of the case was raised by a DUI conviction that this score still counts. */
    add({
      id: 'raiser-' + b.prs,
      family: 'prior',
      section: '§ 303a.4(b)(4)(i)',
      status: 'open',
      if: `the earlier DUI that raised ${b.name} has to be left out here too`,
      short: 'the earlier DUI left out here too',
      prs: b.prs,
      moves: ['range', 'probation'],
      say: `An earlier DUI conviction raised the grade or maximum of ${b.name}. Whether such a conviction is left out of the score only there, or on every charge, is an open question. Without it the score here is ${b.prs}.`,
      needs: ['whether a conviction that raised one charge is also left out of the score of the others'],
      asks: [],
      still: '',
      cite: '204 Pa. Code §§ 303a.2(b)(1), 303a.4(b)(4)(i), (ii)',
      url: RULE,
    });
}
