/* The figures that are read with the range. They stand right under it, with the same names on the charge page and in Court view. The rules behind them come further down the page. */
import { aloud, altText, floorsBeside, maxLine, nb, rcNote } from './model.js';

const INSTEAD = /, or restrictive probation$/,
  first = t => t.charAt(0).toUpperCase() + t.slice(1);
/* Some cells of the matrix are probation with a number of months of restrictive conditions in it: 24 P / 1-3 RC. */
const WITHIN = /^with (.+) of restrictive conditions$/;
export const within = range => (WITHIN.exec(range.sub) || [])[1] || '';
/* Restrictive conditions: “part” when the range has months of them in it, “range” when the range allows them instead of jail, “floor” when only the mandatory term may be served that way, “shut” when a conviction here closes them, “no” when neither allows them. */
const conditionsFor = v =>
  v.range && within(v.range)
    ? 'part'
    : rcNote(v)
    ? 'shut'
    : v.range && v.range.rc && !v.noRc
    ? 'range'
    : INSTEAD.test(v.min.text)
    ? 'floor'
    : 'no';
const CONDITIONS = {
  part: v =>
    `${within(v.range)} with the probation, ${
      v.noRc
        ? 'barred unless waived'
        : (INSTEAD.test(v.min.text) ? 'and for the mandatory minimum, ' : '') + 'if eligible'
    }`,
  range: () => 'If eligible',
  floor: () => 'For the mandatory minimum, if eligible',
  shut: () => 'Barred unless waived',
  no: () => 'Not in this range',
};
const floor = v =>
  v.min.tone === 'yes'
    ? first(
        [
          v.min.text.replace(/\.$/, '').replace(INSTEAD, ''),
          ...floorsBeside(v.solo).map(a => `${altText(a).replace(INSTEAD, '')} under ${a.section}`),
        ].join(', or '),
      )
    : v.min.tone === 'depends'
    ? 'Depends on the facts'
    : v.row.entry
    ? 'None found'
    : 'Not checked';
export const figuresOf = v => [
  ['Mandatory minimum', floor(v), v.min.tone],
  ['Maximum', first(maxLine(v)).replace(/\.$/, '')],
  ['Restrictive conditions (RC)', CONDITIONS[conditionsFor(v)](v)],
];
/* The name of the range itself. */
export const captionOf = v =>
  /^Life/.test(v.range.big) ? 'Matrix sentence' : v.range.min ? 'Standard range for the minimum' : 'Standard range';
/* The range in whole words, beside the large figure that only the eye reads. Months of restrictive conditions in it are a part of these words. */
export const Aloud = ({ range }) => <span class="sr">{aloud({ range: { ...range, rc: false } })}</span>;
/* A small range in signs, “4–7 RC”, and beside it the same in whole words. The place around it has to be positioned. */
export const Signs = ({ t, say }) => (
  <>
    <small aria-hidden="true">{t}</small>
    <span class="sr">, {say}</span>
  </>
);
export const Figures = ({ v }) => (
  <dl class="figures">
    {figuresOf(v).map(([name, words, tone]) => (
      <div class={tone}>
        <dt>{name.replace(' (', '\u00a0(')}</dt>
        <dd>{nb(words)}</dd>
      </div>
    ))}
  </dl>
);
