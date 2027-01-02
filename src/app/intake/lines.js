/* The lines a checked row can stand for, and how each one reads. */
import {
  Logic,
  datedText,
  getIndex,
  gradeText,
  lineScores,
  nb,
  offered,
  repeats,
  tidyDesc,
  wordsOf,
} from '../model.js';

/* What the search on Charges offers too: the Commission's list without its doubles, and the app's own lines for what the list leaves out, such as summary offenses. */
let lines = null;
export const catalog = () =>
  (lines ||= [...getIndex().list.filter(e => !e.removed && !repeats().has(e.id)), ...offered(getIndex().list)]);
/* Whether the list has a step down for an attempt, a solicitation or a conspiracy on this line. */
export const begins = e => !!Logic.adjustability(e).inchoate;
/* The words of the Charges screen. Two lines can differ only in an earlier conviction, in the score or in the day they begin. */
export const lineText = e => ({
  title: tidyDesc(wordsOf(e)),
  more: [nb(e.cite), gradeText(e.cls), e.ogs && `offense gravity score ${lineScores(e)}`, datedText(e)]
    .filter(Boolean)
    .join(' · '),
});
