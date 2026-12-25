/* The plea colloquy, item by item, from Pa.R.Crim.P. 590 as amended August 3, 2026, effective January 1, 2027 (56 Pa.B. 5398).
   Read in the official Pennsylvania Code on December 23, 2026. The figures come from the case. */
import { minimums, chargesOf, fullName, IMMIGRATION } from './model.js';

export const RULE = {
  cite: 'Pa.R.Crim.P. 590, as amended effective January 1, 2027',
  url: 'https://www.pacodeandbulletin.gov/Display/pacode?file=/secure/pacode/data/234/chapter5/s590.html',
};
/* Until the new rule takes effect, the page says which rule governs a plea today. */
export const SOON = (now = Date.now()) =>
  now < new Date('2027-01-01T00:00')
    ? 'This is the rule from January 1, 2027. For a plea before then, use the version in force.'
    : '';
const low = t => t.charAt(0).toLowerCase() + t.slice(1);
/* Read aloud, so nothing is left as an abbreviation. */
const most = t =>
  /^Life/.test(t)
    ? t.replace(/^Life( imprisonment)?/, 'life in prison')
    : /^\d/.test(t)
    ? 'up to ' + t
    : /^Depends/.test(t)
    ? 'maximum ' + low(t)
    : /^Same/.test(t)
    ? 'maximum is the ' + low(t)
    : 'maximum is ' + low(t);
const guide = x =>
  !x.range
    ? ''
    : ` Guidelines: ${x.range.min ? 'minimum ' : ''}${low(x.range.words)}${
        x.range.rc && !x.noRc ? ', or probation with restrictive conditions, if eligible' : ''
      }.`;

export function plea(v) {
  const many = v.live.length > 1,
    tag = x => (many ? `Charge ${x.id}: ` : ''),
    max = v.totals && v.totals.rows.find(r => r.key === 'maximum'),
    counted = v.live.filter(x => x.counted);
  const floors = v.live.flatMap(x =>
      minimums(x)
        .filter(k => k.status !== 'none')
        .map(
          k =>
            tag(x) +
            [k.text, k.cite, k.caution].filter(Boolean).join('. ').replace(/\.\. /g, '. ').replace(/\.?$/, '.'),
        ),
    ),
    murder = v.live.some(x => x.row.entry && /^18 Pa\.C\.S\. § 2502/.test(x.row.entry.cite));
  return [
    {
      title: 'Asked on the record',
      cite: '(a)(3)(i), (ii)',
      items: [
        [
          'voluntary',
          'The plea is knowing, intelligent and voluntary, with no coercion and no promises beyond the agreement',
        ],
        ['identity', 'Identity, and the ability to understand and take part'],
        ['counsel', 'Satisfaction with counsel, if represented'],
        ['basis', 'A factual basis for the plea'],
        ['elements', 'Nature and elements of each offense', v.live.map(x => tag(x) + fullName(x))],
        [
          'range',
          'Range of sentences, with fines',
          v.live.flatMap(x => [
            `${tag(x)}${most(x.maxFull)}. Fine: ${low(x.fine)}.${guide(x)}`,
            ...(x.gap ? [tag(x) + x.gap.text] : []),
          ]),
        ],
        [
          'aggregate',
          'Maximum aggregate sentence',
          max
            ? [
                max.both || max.apart,
                ...max.gaps,
                ...v.notes.filter(n => !n.lawyer).map(n => [n.text, n.cite && n.cite + '.'].filter(Boolean).join(' ')),
                ...(counted.length < v.live.length ? [`Counts ${chargesOf(counted.map(x => x.id))}.`] : []),
              ]
            : [],
        ],
        [
          'mandatory',
          'Any mandatory sentence',
          floors.length ? floors : ['None found for ' + (many ? 'these charges' : 'this charge')],
        ],
        ...(murder
          ? [['degree', 'Plea to murder generally: the Commonwealth may have a jury decide the degree of guilt']]
          : []),
        [
          'immigration',
          'Immigration',
          [IMMIGRATION, 'The court does not ask about immigration status. Rule 590, Comment.'],
        ],
      ],
    },
    {
      title: 'Understood, orally or in writing',
      cite: '(a)(3)(iii)',
      items: [
        ['lawyer', 'The right to counsel'],
        [
          'trial',
          'The rights to a trial, to file pretrial motions, to testify, to cross-examine and to call witnesses',
        ],
        ['jury', 'A jury of 12 and a part in choosing it, when a charge carries more than six months'],
        ['unanimous', 'A unanimous verdict'],
        ['innocence', 'Presumed innocent unless proven guilty beyond a reasonable doubt'],
        [
          'appeal',
          'After a plea, an appeal reaches only the legality of the sentence, whether the plea was voluntary, and the court’s jurisdiction',
        ],
        ['ard', 'The plea rules out ARD and may rule out other diversion'],
      ],
    },
    {
      title: 'Counsel, papers and the agreement',
      cite: '(a)(3)(iv), (v), (b)',
      items: [
        ['certified', 'Defense counsel certifies that the case was discussed and these items were explained'],
        ['written', 'Any written colloquy is read, completed, signed and made part of the record'],
        ['terms', 'The terms of any agreement are stated in open court'],
        [
          'bound',
          'The defendant understands and voluntarily accepts the terms, and knows the judge is not bound unless the judge accepts the agreement',
        ],
      ],
    },
  ];
}
