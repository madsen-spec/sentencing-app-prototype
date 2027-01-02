/* The figures that are read with the range. They stand right under it, with the same names on the charge page and in Court view. The rules behind them come further down the page. */
import {
  aloud,
  altText,
  altsOf,
  assumes,
  besideOrdinary,
  cap,
  factRanges,
  maxLine,
  minimumsBeside,
  nb,
  rangeAltName,
  rangeAltText,
  rangesLine,
  sourceOf,
  rcBarred,
  underOf,
  untilOf,
} from './model.js';
import { doubtOf, eitherOf } from '../engine/scenarios.mjs';
import { ZERO } from '../engine/prior.mjs';
import { eitherIf, inShort, isOpen, onFigure, splitIf } from '../engine/refusal.mjs';

const INSTEAD = /, or restrictive probation$/,
  /* The condition of a figure stands after it (refusal.mjs), so the words are looked for before it. */
  instead = t => INSTEAD.test(splitIf(t)[0]),
  without = t => onFigure(t, x => x.replace(INSTEAD, '')),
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
    : instead(v.min.text)
    ? 'floor'
    : 'no';
const CONDITIONS = {
  part: v =>
    `${within(v.range)} with the probation, ${
      v.noRc ? 'barred unless waived' : (instead(v.min.text) ? 'and for the mandatory minimum, ' : '') + 'if eligible'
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
    ? first(eitherIf([without(v.min.text.replace(/\.$/, '')), ...minimumsBeside(v, skip)]))
    : v.min.held
    ? 'Held back ' + v.min.until
    : v.min.shared
    ? v.min.text
    : v.min.tone === 'depends'
    ? v.range && v.range.name
      ? 'Depends on the court’s assessment'
      : 'Depends on the facts'
    : v.row.entry
    ? 'None found'
    : 'Not checked';
/* A minimum with a condition is not marked as a settled one. */
const toneOf = v => (isOpen(v.row) && v.min.tone === 'yes' ? 'depends' : v.min.tone);
export const figuresOf = v => [
  ['Mandatory minimum', floor(v), toneOf(v)],
  ['Maximum', first(maxLine(v)).replace(/\.$/, '')],
  ['Restrictive conditions (RC)', CONDITIONS[conditionsFor(v)](v)],
];
/* What the figures under it take for granted while the day of the offense is missing (assumes, model.js). It stands in every block of figures, right at them, so that none of them is read or copied without it. of: one charge, or the charges that the block adds up. words: where they are known already. */
export const Assumes = ({ of, words = assumes(of), as: T = 'p' }) =>
  words && <T class="assumes">{nb(cap(words).replace(/\.?$/, '.'))}</T>;
/* The same figures for the block of the ordinary result, with its fine. Another result that has a range of its own is not mixed into them: it stands below with its own minimum, maximum and fine. */
const ownFigures = v => {
  const skip = apart(v),
    [, , conditions] = figuresOf(v);
  return [
    ['Mandatory minimum', floor(v, skip), toneOf(v)],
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
          .map(a => `${low(altText(a))} ${underOf(a)}`),
      ].join(', or '),
    ],
  ].filter(Boolean);
};
/* The maximum for the large type of Court view, in the words of the row above. big, unit: a term, or life. words: any other text, which is never cut. more: what the line says after it, such as the longer term that a fact would bring. */
const TERM = /^(?:(Life)|(\d+(?: or \d+)*) (years?|months?|days?))$/;
export const mostOf = v => {
  const [, life, term, unit = ''] = TERM.exec(v.max) || [],
    big = life || term || '';
  return {
    name: besideOrdinary(v.solo, 'maximum') ? 'Ordinary maximum' : 'Maximum',
    big,
    unit,
    words: big ? '' : first(v.max).replace(/\.$/, ''),
    more: maxLine(v, apart(v)).slice(v.max.length).replace(/^, /, ''),
  };
};
/* Every other result of a charge that has a range of its own, as one block: what brings it, its range, and in one line the minimum, the maximum and the fine that go with that range. Nobody then has to pair a range from one list with a minimum from another. */
export const resultsOf = v =>
  v.ranges.map(b => {
    const of = key => altsOf(v.solo, key).find(a => a.id === b.id),
      all = new Set(['minimum', 'maximum'].flatMap(k => altsOf(v.solo, k)).map(a => a.id)),
      least = of('minimum')
        ? of('minimum').held
          ? 'Held back ' + untilOf([of('minimum')])
          : altText(of('minimum'))
        : floor(v, all),
      most = of('maximum')
        ? of('maximum').held
          ? 'held back ' + untilOf([of('maximum')])
          : altText(of('maximum'))
        : maxLine(v, all),
      fine = of('fine') ? altText(of('fine')) : v.fine;
    return {
      id: b.id,
      name: rangeAltName(b, v),
      range: rangeAltText(b, v),
      /* Two ranges for one result stand under each other, each with its score, and with what each of them rests on [A04, A05]. The years in parentheses stand in the totals. */
      ...(b.range.either && {
        two: eitherOf(b.range.words).map(([t, score], i) => `${i ? 'or ' : ''}${inShort(t)} with ${score}`),
      }),
      /* The authority stands with the rule, further down the page. */
      /* A result that names a day of its own takes no other one for granted. */
      rests: b.since || /\boffense was (?:on or after|before) /.test(b.if) ? '' : assumes(v),
      ...(b.unsure &&
        b.unsure !== ZERO && { note: doubtOf(b.unsure).replace(/(adopted score\..*) 204 [^.]*\. Code .*$/, '$1') }),
      rest: [
        least === 'None found'
          ? 'No mandatory minimum found'
          : 'Mandatory minimum ' + low(of('minimum') ? least : withInstead(v, least)),
        'Maximum ' + low(most),
        fine && 'Fine ' + low(fine),
      ]
        .filter(Boolean)
        .map(t => t + '.')
        .join(' '),
    };
  });
/* The ordinary minimum loses its “or restrictive probation” on the way to the row that has its own name. In the line of a block it keeps it. */
const withInstead = (v, least) =>
  v.min.tone === 'yes' && instead(v.min.text) ? onFigure(least, t => t + ', or restrictive probation') : least;
/* The name of the range itself. Beside a minimum that the court has ruled on it is the ordinary one: that minimum is not in it. Where two official sources print a different score, the one it rests on is part of the name. */
export const captionOf = v =>
  v.range.name ||
  /* The score as entered counts a conviction that is excluded, so the range in front is the one without it (model.js, rangesInView). */
  (v.lead
    ? rangeAltName(v.lead, v)
    : /^Life/.test(v.range.big)
    ? 'Matrix sentence'
    : (v.min.ruled ? 'Ordinary' : 'Standard') + (v.range.min ? ' range for the minimum' : ' range')) + sourceOf(v);
/* While a choice is open, some figures of a charge can be the same whatever is chosen (choice.js, standsIn). They stand in rows of words, each with every other result that a fact would bring, and the sentence about the choice stands in place of the rest. → [[name, words, tone]] */
const ROW = { minimum: 'Mandatory minimum', maximum: 'Maximum', fine: 'Fine' };
export function standingOf({ of, keys, ruled }) {
  const has = k => keys.includes(k),
    alone = { ...of, ranges: [], ...(!has('range') && { range: null, lead: null }) },
    names = keys.map(k => ROW[k]);
  return [
    ...(has('range')
      ? [
          [
            (ruled ? 'Ordinary guideline range' : 'Guideline range') +
              (of.range && of.range.min ? ' for the minimum' : ''),
            first(rangesLine(of).replace(/^Minimum /, '')),
          ],
          ...factRanges(of).map(b => [rangeAltName(b, of), first(rangeAltText(b, of))]),
        ]
      : []),
    ...ownFigures(alone).filter(([name]) => names.includes(name)),
  ];
}
/* The range in whole words, beside the large figure that only the eye reads. Months of restrictive conditions in it are a part of these words. */
export const Aloud = ({ range }) => <span class="sr">{aloud({ range: { ...range, rc: false } })}</span>;
/* A small range in signs, “4–7 RC”, and beside it the same in whole words. The place around it has to be positioned. */
export const Signs = ({ t, say }) => (
  <>
    <small aria-hidden="true">{t}</small>
    <span class="sr">, {say}</span>
  </>
);
/* Under a range they are one block with it, and the words under its number say what all of them take for granted. Without a range they say it themselves.
   rest: the maximum and those words stand above them already, as in Court view. */
export const Figures = ({ v, rest }) => (
  <>
    {!v.range && !rest && <Assumes of={v.stands ? v.stands.of : v} />}
    <dl class="figures">
      {(v.stands ? standingOf(v.stands) : ownFigures(v))
        .filter(([name]) => !rest || name !== 'Maximum')
        .map(([name, words, tone]) => (
          <div class={tone}>
            <dt>{name.replace(' (', '\u00a0(')}</dt>
            <dd>{nb(words)}</dd>
          </div>
        ))}
    </dl>
  </>
);
