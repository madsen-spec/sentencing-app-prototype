/* The lines on which two official sources print a different gravity score and nothing else: the Pennsylvania Code as it is published, and the Commission's corrections, “Errata – Complete” of June 12, 2025.
 *
 * Which of the two a court must use is not settled. So both ranges are shown, each under the name of its source, and neither is adopted.
 * The Commission correction is the score in the list (offenses.json), and every other figure of the count is worked out with it. The score of the printed Code is one more result beside it (branches.mjs, family 'source'). It moves the range alone: the grade, the maximum, the mandatory minimum and the fine come from the statutes and are the same.
 * A line whose grade differs too is not one of these. There the statute decides the grade, and the count has one range (notes.mjs, corrected).
 *
 * They are two lines of 35 P.S. § 780-113, 33 of 30 Pa.C.S. § 5502 and one of 75 Pa.C.S. § 3802(a)(1). What the Code prints is in src/data/code-prints.json.
 */
export const CODE = 'printed Code',
  CORRECTION = 'Commission correction',
  /* The name of that result among the others of a count. */
  IN_CODE = 'printed-code';
/* What stands beside the two ranges wherever they stand. */
export const NEITHER = `The ${CODE} and the ${CORRECTION} give different scores. Neither is adopted here.`,
  /* The same where a required minimum or the maximum cuts both ranges down to one. */
  SAME = `The ${CODE} and the ${CORRECTION} give different scores. Both give the same range here.`,
  /* Every other result of such a count has one range. Two for each of them would be read as four answers. */
  OTHERS = `The other results are worked out with the ${CORRECTION}.`,
  /* The same under a total that counts such a line only in another arrangement of the counts. */
  COUNTED = `It counts a charge for which the ${CODE} and the ${CORRECTION} give different scores. The range uses the ${CORRECTION}, and neither is adopted here.`,
  /* Under a list of ranges, one for each prior record score or for each answer. */
  RANGES_USE = `These ranges use the ${CORRECTION}.`;
/* { the number of a line: [the section, the grade, the score, the prior offense group] }, as the Code prints them. */
let prints = {};
export const usePrints = p => {
  prints = p || {};
};
/* The score in the printed Code, where nothing but the score differs. '' where there is no second score. */
export const codeScore = e => {
  const [, grade, score] = (e && prints[e.id]) || [];
  return score && grade === e.cls && score !== e.ogs ? score : '';
};
export const hasTwoScores = row => !!(row && row.codeOgs);
/* “9 (Commission correction)”: the score that the figures of a count rest on, wherever the other range stands beside it or has a line of its own. */
export const scoreText = row => row.ogs + (hasTwoScores(row) ? ` (${CORRECTION})` : '');
/* “9 (Commission correction) or 7 (printed Code)”: where a score stands without its range, and nothing else on the page names the other one. */
export const scoresText = row => scoreText(row) + (hasTwoScores(row) ? ` or ${row.codeOgs} (${CODE})` : '');
const HERE = 'https://www.pacodeandbulletin.gov/Display/pacode?file=/secure/pacode/data/204/chapter303a/s',
  sectionOf = e => prints[e.id][0];
export function sourceResults(a, row, info, { add }) {
  if (!hasTwoScores(row)) return;
  const section = sectionOf(row.entry);
  add({
    id: IN_CODE,
    family: 'source',
    section: '§ ' + section,
    status: 'open',
    if: `the court uses the score in the ${CODE}`,
    short: `the ${CODE}`,
    ogs: row.codeOgs,
    unsure: NEITHER,
    moves: ['range', 'probation'],
    needs: ['which of the two scores the court will use'],
    asks: [],
    still: '',
    cite: '204 Pa. Code § ' + section,
    url: `${HERE}${section}.html`,
  });
}
