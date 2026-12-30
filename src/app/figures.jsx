/* The figures that are read with the range. They stand right under it, with the same names on the charge page and in Court view. The rules behind them come further down the page. */
import {
  aloud,
  altText,
  altsOf,
  broughtBy,
  floorsBeside,
  maxLine,
  nb,
  rangeAltName,
  rangeAltText,
  rcBarred,
} from './model.js';
import { doubtOf, eitherOf } from '../engine/scenarios.mjs';
import { ZERO } from '../engine/prior.mjs';

const INSTEAD = /, or restrictive probation$/,
  first = t => t.charAt(0).toUpperCase() + t.slice(1),
  low = t => t.replace(/^[A-Z](?=[a-z])/, x => x.toLowerCase()).replace(/\.$/, '');
/* Some cells of the matrix are probation with a number of months of restrictive conditions in it: 24 P / 1-3 RC. */
const WITHIN = /^with (.+) of restrictive conditions$/;
export const within = range => (WITHIN.exec(range.sub) || [])[1] || '';
/* Restrictive conditions: “part” when the range has months of them in it, “range” when the range allows them instead of jail, “floor” when only the mandatory term may be served that way, “shut” when a conviction here closes them, “no” when neither allows them. */
const conditionsFor = v =>
  v.range && within(v.range)
    ? 'part'
    : rcBarred(v)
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
/* skip: results that are told in a block of their own (resultsOf). */
const NONE = new Set(),
  apart = v => new Set(v.ranges.map(b => b.id));
const floor = (v, skip = NONE) =>
  v.min.tone === 'yes'
    ? first(
        [
          v.min.text.replace(/\.$/, '').replace(INSTEAD, ''),
          ...floorsBeside(v.solo)
            .filter(a => !skip.has(a.id))
            .map(a => `${altText(a).replace(INSTEAD, '')} under ${broughtBy(a)}`),
        ].join(', or '),
      )
    : v.min.held
    ? 'Held back until a conflict is resolved'
    : v.min.shared
    ? v.min.text
    : v.min.tone === 'depends'
    ? v.range && v.range.name
      ? 'Depends on the court’s assessment'
      : 'Depends on the facts'
    : v.row.entry
    ? 'None found'
    : 'Not checked';
export const figuresOf = v => [
  ['Mandatory minimum', floor(v), v.min.tone],
  ['Maximum', first(maxLine(v)).replace(/\.$/, '')],
  ['Restrictive conditions (RC)', CONDITIONS[conditionsFor(v)](v)],
];
/* The same figures for the block of the ordinary result, with its fine. Another result that has a range of its own is not mixed into them: it stands below with its own minimum, maximum and fine. */
const ownFigures = v => {
  const skip = apart(v),
    [, , conditions] = figuresOf(v);
  return [
    ['Mandatory minimum', floor(v, skip), v.min.tone],
    ['Maximum', first(maxLine(v, skip)).replace(/\.$/, '')],
    /* Whether restrictive conditions are open turns on the range, so without one there is nothing to say. */
    v.range && conditions,
    v.fine && [
      'Fine',
      /* Twice a proven gain has no range of its own, so it stands beside the ordinary limit, as another maximum does. */
      [
        v.fine,
        ...altsOf(v.solo, 'fine')
          .filter(a => !skip.has(a.id) && !a.held)
          .map(a => `${low(altText(a))} under ${a.section}`),
      ].join(', or '),
    ],
  ].filter(Boolean);
};
/* Every other result of a charge that has a range of its own, as one block: what brings it, its range, and in one line the minimum, the maximum and the fine that go with that range. Nobody then has to pair a range from one list with a minimum from another. */
export const resultsOf = v =>
  v.ranges.map(b => {
    const of = key => altsOf(v.solo, key).find(a => a.id === b.id),
      all = new Set(['minimum', 'maximum'].flatMap(k => altsOf(v.solo, k)).map(a => a.id)),
      least = of('minimum')
        ? of('minimum').held
          ? 'Held back until a conflict is resolved'
          : altText(of('minimum'))
        : floor(v, all),
      most = of('maximum')
        ? of('maximum').held
          ? 'held back until a conflict is resolved'
          : altText(of('maximum'))
        : maxLine(v, all),
      fine = of('fine') ? altText(of('fine')) : v.fine;
    return {
      id: b.id,
      name: rangeAltName(b, v),
      range: rangeAltText(b, v),
      /* Two ranges for one result stand under each other, each with its score, and with what each of them rests on [A04, A05]. The years in parentheses stand in the totals. */
      ...(b.range.either && {
        two: eitherOf(b.range.words).map(
          ([t, score], i) => `${i ? 'or ' : ''}${t.replace(/ \([^()]*\)/g, '')} with ${score}`,
        ),
      }),
      /* The authority stands with the rule, further down the page. */
      ...(b.unsure &&
        b.unsure !== ZERO && { note: doubtOf(b.unsure).replace(/(adopted score\..*) 204 [^.]*\. Code .*$/, '$1') }),
      rest: [
        least === 'None found'
          ? 'No mandatory minimum found'
          : 'Mandatory minimum ' + low(least + alternative(v, of('minimum'))),
        'Maximum ' + low(most),
        fine && 'Fine ' + low(fine),
      ]
        .filter(Boolean)
        .map(t => t + '.')
        .join(' '),
    };
  });
/* The ordinary minimum loses its “or restrictive probation” on the way to the row that has its own name. In the line of a block it keeps it. */
const alternative = (v, a) =>
  !a && v.min.tone === 'yes' && INSTEAD.test(v.min.text) ? ', or restrictive probation' : '';
/* The name of the range itself. Beside a minimum that the court has ruled on it is the ordinary one: that minimum is not in it. */
export const captionOf = v =>
  v.range.name ||
  (/^Life/.test(v.range.big)
    ? 'Matrix sentence'
    : (v.min.ruled ? 'Ordinary' : 'Standard') + (v.range.min ? ' range for the minimum' : ' range'));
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
    {ownFigures(v).map(([name, words, tone]) => (
      <div class={tone}>
        <dt>{name.replace(' (', '\u00a0(')}</dt>
        <dd>{nb(words)}</dd>
      </div>
    ))}
  </dl>
);
