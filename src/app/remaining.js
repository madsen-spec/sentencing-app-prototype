/* What an acquittal on one count leaves of another. The count that is left keeps the figures it has alone. Whether the first verdict closes it is a question for the attorney, so nothing here answers it either way.
   Read December 25, 2026: Commonwealth v. Jones, 2026 PA Super 283 (Dec. 24, 2026), slip op. 7–9 (a claim first raised after sentence is waived), 14 (the defense agreed to separate trials), 10 and 15–18 (in the alternative, the verdict under § 6106 had not necessarily decided possession). */
import { outcomeOf, isOut } from './counts.js';
const on = section => v => new RegExp(`^18 Pa\\.C\\.S\\. § ${section}(?![\\d.])`).test((v.row.entry || {}).cite || ''),
  carried = on(6106),
  had = on(6105),
  cap = s => s.charAt(0).toUpperCase() + s.slice(1);
/* views: every count of one side. name: the words for a list of counts. */
export function acquittalNote(views, name) {
  const over = views.filter(v => carried(v) && outcomeOf(v.charge) === 'acquitted'),
    left = views.filter(v => had(v) && !isOut(v.charge));
  if (!over.length || !left.length) return null;
  const ids = l => name(l.map(v => v.id));
  return {
    lawyer: true,
    key: true,
    text: `${cap(ids(over))}, under § 6106, ended in an acquittal. That does not by itself end ${ids(
      left,
    )}, under § 6105. Attorney review: whether the Commonwealth may still prove possession turns on what the first verdict had to decide, on whether the defense asked for or agreed to separate trials, and on when the double jeopardy claim is raised. In Jones the claim came after sentence and was waived. The figures of ${ids(
      left,
    )} stay as they are.`,
    cite: 'Commonwealth v. Jones, 2026 PA Super 283, slip op. 7–18; Commonwealth v. Wallace, 602 A.2d 345 (Pa. Super. 1992), as described in Jones',
    url: 'https://www.pacourts.us/assets/opinions/Superior/out/J-S41025-26o%20-%20107047271386062631.pdf?cb=1',
  };
}
