/* The plea colloquy, item by item, for the rule in force on the day of the hearing.
 *
 * Pa.R.Crim.P. 590 was amended by Order No. 564 of August 3, 2026, 56 Pa.B. 5398, effective January 1, 2027. The day of the plea hearing decides which version applies, never the day the page is opened. Without that day both lists stand there to read, and neither can be worked through [A10].
 * Read on December 25, 2026: the old rule and Comment in the Bulletin, which prints them with the changes; the new rule in the Pennsylvania Code.
 * An item is a reminder. The app never marks one, and a full list does not show that a plea is valid.
 */
import {
  CODE,
  altName,
  altsOf,
  assumes,
  besideOrdinary,
  chargesOf,
  filedText,
  floorsBeside,
  fullName,
  isSource,
  linesOf,
  minimums,
  rangeAltName,
  sourceNote,
  sourceOf,
} from './model.js';

export { WORDING, VERSIONS, isDay, versionOf, NO_DATE, NOT_HERE, blankSide, blankPlea, pleaOf } from './hearing.js';
import { SAYS } from '../engine/accepted.mjs';
import { ifToo, onFigure } from '../engine/refusal.mjs';
import { sinceOf } from '../engine/scenarios.mjs';
import { VERSIONS, versionOf, HOLD, NO_DATE, NOT_HERE, PMC } from './hearing.js';
import { notInTotals } from './ended.js';
import { isClosed } from './currency.js';

const low = t => t.charAt(0).toLowerCase() + t.slice(1),
  cap = t => t.charAt(0).toUpperCase() + t.slice(1);
/* Read aloud, so nothing is left as an abbreviation. */
const most = t =>
  /^Life/.test(t)
    ? t.replace(/^Life( imprisonment)?/, 'life in prison')
    : / or more$/.test(t)
    ? 'a maximum of ' + t
    : /^\d/.test(t)
    ? 'up to ' + t
    : /^Depends/.test(t)
    ? 'maximum ' + low(t)
    : /^No jail/.test(t)
    ? low(t)
    : /^Same/.test(t)
    ? 'maximum is the ' + low(t)
    : 'maximum is ' + low(t);
const rangeOf = (x, r) =>
  `${r.min ? 'minimum ' : ''}${onFigure(
    low(r.words),
    t => t + (r.rc && !x.noRc ? ', or probation with restrictive conditions, if eligible' : ''),
  )}`;
const guide = x =>
  !x.range
    ? ''
    : ` Guidelines${x.lead ? ' ' + low(rangeAltName(x.lead, x)) : sourceOf(x)}: ${rangeOf(x, x.range)}${
        x.min.ruled ? ', the ordinary range' : ''
      }.${sourceNote(x) && ' ' + sourceNote(x)}`;

/* Another result, with what it turns on. One that a conflict holds back has a name and no figure, so it is not read out as a sentence that could follow. */
const result = (a, words) =>
  a.held ? `${altName(a)}: ${low(a.both)}. ${a.cite}.` : `${ifToo(words, a.if)}. ${a.cite}.`;

const NO_CRIME = 'On the facts entered this is no crime, so there is no range to name. A plea needs a factual basis.';
/* What the figures of an item take for granted without a day of the offense (assumes, model.js). A result that holds only from a later day on has that day, unless its condition reads it out already. */
const rests = l =>
  [
    ...new Set([
      assumes(l),
      ...l
        .flatMap(x => x.info.branches)
        .filter(b => sinceOf(b) && !b.like && !/\boffense was on or after /.test(b.if))
        .map(b => `With ${b.short}: ${sinceOf(b)}.`),
    ]),
  ]
    .filter(Boolean)
    .join(' ');
/* The figures of the case, in the words both lists use. */
function figures(v) {
  const many = v.live.length > 1,
    tag = x => (many ? `Charge ${x.id}: ` : ''),
    max = v.totals && v.totals.rows.find(r => r.key === 'maximum'),
    counted = v.live.filter(x => x.counted),
    floors = v.live.flatMap(x =>
      isClosed(x)
        ? [`${tag(x)}${x.row.none.stop}. No mandatory minimum is shown for it.`]
        : [
            ...minimums(x)
              .filter(k => k.status !== 'none')
              .map(
                k =>
                  tag(x) +
                  [k.text, k.cite, k.caution].filter(Boolean).join('. ').replace(/\.\. /g, '. ').replace(/\.?$/, '.'),
              ),
            ...floorsBeside(x.solo).map(
              a =>
                `${tag(x)}${cap(
                  ifToo(
                    onFigure(a.both || a.together, t => t.replace(/, or .*$/, '$&,')),
                    a.if,
                  ),
                )}. ${a.cite}.`,
            ),
          ],
    );
  const range = x => [
      `${cap(most(x.maxFull))}${besideOrdinary(x.solo, 'maximum') ? ', the ordinary maximum' : ''}. Fine: ${low(
        x.fine,
      )}${besideOrdinary(x.solo, 'fine') ? ', the ordinary limit' : ''}.${guide(x)}`,
      ...altsOf(x.solo, 'maximum').flatMap(a =>
        [result(a, cap(most(a.both || a.together))), a.also && `${a.also.text} ${a.also.cite}.`].filter(Boolean),
      ),
      ...x.ranges.map(r =>
        isSource(r)
          ? `Guidelines, ${CODE}: ${rangeOf(x, r.range)}. ${r.cite}. ${r.unsure}`
          : `Guidelines: ${ifToo(low(r.range.words), r.if)}. ${r.cite}.${r.unsure ? ' ' + r.unsure : ''}`,
      ),
      ...altsOf(x.solo, 'fine').map(a => `Fine: ${ifToo(low(a.both || a.together), a.if)}. ${a.cite}.`),
      ...(x.gap ? [x.gap.text] : []),
    ],
    lost = counted.filter(x => x.info.limit.unknown).map(x => x.id);
  return {
    /* id, label and cite of a reminder that each count needs for itself. figured: it reads out figures, so it has what those take for granted without a day of the offense as well (rests; assumes, model.js). That is no part of the value, so a check that was made on the figures stays with them. */
    per: (id, label, cite, value = () => [], figured = false) =>
      v.live.map(x => ({
        id: `${id}:${x.uid}`,
        label: many ? label.replace(/the (?:charge|offense|plea)$/, 'charge ' + x.id) : label,
        value: value(x),
        cite,
        ...(figured && { rests: rests([x]) }),
      })),
    everyRests: rests(v.live),
    totalRests: max ? rests(counted) : '',
    name: x => [fullName(x), filedText(x)].filter(Boolean),
    range: x => (isClosed(x) ? [`${x.row.none.text} ${x.row.none.cite}.`] : x.row.none ? [NO_CRIME] : range(x)),
    aggregate: max
      ? [
          ...(lost.length
            ? [
                `The longest total is not known, because the maximum of ${chargesOf(
                  lost,
                )} is not known. This is the rest of it.`,
              ]
            : []),
          ...linesOf(max).flatMap(a => [
            a.alt ? result(a, a.both || a.apart) : (a.both || a.apart) + (a.ordinary ? ', the ordinary maximum' : ''),
            ...a.gaps,
          ]),
          ...v.notes.filter(n => !n.lawyer).map(n => [n.text, n.cite && n.cite + '.'].filter(Boolean).join(' ')),
          ...(counted.length < v.views.length ? [notInTotals(v)] : []),
        ]
      : [],
    mandatory: floors.length ? floors : ['None found for ' + (many ? 'these charges' : 'this charge')],
    murder: v.live.some(x => x.row.entry && /^18 Pa\.C\.S\. § 2502/.test(x.row.entry.cite)),
  };
}
const TERMS = p =>
  p.terms.trim() ? [p.terms.trim()] : ['The terms have not been entered. Add them under Plea hearing and agreement.'];
const SEALED = (cite, value) => ({
  id: 'sealed',
  label:
    'Specific conditions go on the record in camera and are sealed only by order of the judge, for good cause, and with the consent of the defendant, defense counsel and the prosecutor',
  value,
  cite,
});
const degree = (F, p, cite) =>
  F.murder && p.murder !== 'no'
    ? [
        {
          id: 'degree',
          label: 'Plea to murder generally: the Commonwealth has the right to have a jury decide the degree of guilt',
          value: p.murder === 'yes' ? [] : ['Only if the plea is to murder generally and not to a stated degree.'],
          cite,
        },
      ]
    : [];
const nolo = (p, cite) =>
  p.kind === 'nolo' ? [{ id: 'nolo', label: 'The judge consents to a plea of nolo contendere', cite }] : [];

function oldList(v, F) {
  const p = v.plea;
  return [
    {
      title: 'Asked on the record',
      cite: '(A)(3), Comment',
      note: 'In open court. The judge asks, or lets either attorney ask.',
      items: [
        ...nolo(p, '(A)(2)'),
        { id: 'voluntary', label: 'The plea is voluntary and understanding', cite: '(A)(3)' },
        ...F.per('nature', 'The nature of the charge', 'Comment (1)', F.name),
        ...F.per('basis', 'A factual basis for the plea', 'Comment (2)'),
        { id: 'jury', label: 'The right to a trial by jury', cite: 'Comment (3)' },
        { id: 'innocence', label: 'Presumed innocent until found guilty', cite: 'Comment (4)' },
        ...F.per('range', 'The range of sentences and fines for the charge', 'Comment (5)', F.range, true),
        {
          id: 'bound',
          label: 'The judge is not bound by a plea agreement unless the judge accepts it',
          cite: 'Comment (6)',
        },
        ...degree(F, p, 'Comment (7), (C)'),
      ],
    },
    {
      title: 'Papers and the agreement',
      cite: '(B), Comment',
      note: p.agreement === 'no' ? 'No plea agreement entered.' : '',
      items: [
        ...(p.written === 'no'
          ? []
          : [
              {
                id: 'written',
                label:
                  'Any written colloquy is read, completed and signed by the defendant, made part of the record, and supplemented by some questions asked aloud',
                cite: 'Comment',
              },
            ]),
        ...(p.agreement === 'no'
          ? []
          : [
              {
                id: 'terms',
                label:
                  'Counsel for both sides state the terms of the agreement on the record in open court, with the defendant present',
                value: TERMS(p),
                cite: '(B)(1)',
              },
              ...(p.sealed === 'yes' ? [SEALED('(B)(1)')] : []),
              {
                id: 'accepts',
                label: 'Asked separately by the judge: the defendant understands and voluntarily accepts the terms',
                cite: '(B)(2)',
              },
            ]),
      ],
    },
    {
      title: 'From case law, not Rule 590',
      cite: '',
      items: [
        ...(v.live.length > 1
          ? [
              {
                id: 'consecutive',
                label: 'The sentences can run one after another',
                cite: 'Commonwealth v. Persinger, 615 A.2d 1305 (Pa. 1992)',
              },
            ]
          : []),
        {
          id: 'aggregate',
          label: 'The longest total if every sentence runs one after another',
          value: F.aggregate,
          rests: F.totalRests,
          cite: 'Persinger; Commonwealth v. Carter, 656 A.2d 463 (Pa. 1995)',
        },
      ],
    },
    {
      title: 'Earlier hearing • review existing duties',
      cite: '',
      note: 'Rule 590 names these only from January 1, 2027. Duties that exist already do not wait for that day, such as counsel’s advice on immigration. Padilla v. Kentucky, 559 U.S. 356, 369, 374 (2010).',
      items: [
        { id: 'identity', label: 'Identity, and the capacity to understand and take part', cite: '' },
        ...(p.counsel === 'no' ? [] : [{ id: 'counsel', label: 'Satisfaction with counsel', cite: '' }]),
        { id: 'mandatory', label: 'Any mandatory sentence', value: F.mandatory, rests: F.everyRests, cite: '' },
        { id: 'immigration', label: 'Immigration warning, given to every defendant', value: WARNING, cite: '' },
      ],
    },
  ];
}
/* The three consequences the new rule names. */
const WARNING = [
  'If the defendant is not a citizen of the United States, a conviction may have consequences of deportation, exclusion from admission to the United States, or denial of naturalization under federal law.',
];
/* A jury of twelve is explained when any charged offense, not only one in the plea, carries more than six months. */
const JURY = {
  yes: { value: ['A charge in this case carries more than six months.'] },
  unknown: { value: ['Needed if any charged offense carries more than six months. That is not known here.'] },
};
function newList(v, F) {
  const p = v.plea,
    right = (id, label, cite, value) => ({ id, label, cite, ...(value && { value }) });
  return [
    {
      title: 'Asked with the judge present',
      cite: '(a)(3)(ii)',
      note: 'In open court. The judge asks, or lets either attorney ask. This app names each offense and does not list its elements.',
      items: [
        ...nolo(p, '(a)(2)'),
        { id: 'identity', label: 'Identity', cite: '(A)' },
        { id: 'capacity', label: 'Capacity to comprehend and communicate in the proceedings', cite: '(B)' },
        ...(p.counsel === 'no' ? [] : [{ id: 'counsel', label: 'Satisfaction with counsel', cite: '(C)' }]),
        ...F.per('basis', 'A factual basis for the plea', '(D)'),
        ...F.per('elements', 'The nature and elements of the offense', '(E)(I)', F.name),
        ...F.per('range', 'The range of sentences, with fines, for the charge', '(E)(I)', F.range, true),
        {
          id: 'aggregate',
          label: 'Maximum aggregate sentence',
          value: F.aggregate,
          rests: F.totalRests,
          cite: '(E)(I)',
        },
        { id: 'mandatory', label: 'Any mandatory sentence', value: F.mandatory, rests: F.everyRests, cite: '(E)(I)' },
        ...degree(F, p, '(E)(II), (c)'),
        {
          id: 'immigration',
          label: 'Immigration warning, given to every defendant',
          value: [...WARNING, 'The court does not ask about immigration status. Rule 590, Comment.'],
          cite: '(E)(III)',
        },
      ],
    },
    {
      title: 'Understood, orally or in writing',
      cite: '(a)(3)(iii)',
      note: p.written === 'no' ? 'No written colloquy, so each of these is asked aloud.' : '',
      items: [
        right('lawyer', 'The right to counsel', '(A)'),
        right('trial', 'The right to a trial', '(B)'),
        right('motions', 'The right to file and litigate pretrial motions', '(B)'),
        right('testify', 'The right to testify', '(B)'),
        right('cross', 'The right to cross-examine witnesses', '(B)'),
        right('witnesses', 'The right to call witnesses', '(B)', ['The rule’s list of rights is not complete.']),
        ...(JURY[v.jury] ? [right('jury', 'A jury of 12, and a part in choosing it', '(C)', JURY[v.jury].value)] : []),
        right('unanimous', 'A unanimous verdict', '(D)'),
        right('innocence', 'Presumed innocent unless proven guilty beyond a reasonable doubt', '(E)'),
        right(
          'appeal',
          'After a guilty plea the grounds to appeal are limited to the legality of the sentence, the voluntariness of the plea and the jurisdiction of the court',
          '(F)',
          [
            'These are the rule’s words. After a plea with no agreed sentence, or with only a cap, the defendant may still ask the Superior Court to review the parts that were not agreed. Commonwealth v. Harris, 2026 PA Super 24.',
          ],
        ),
        right('ard', 'The plea rules out ARD and may rule out other diversion', '(G)'),
      ],
    },
    {
      title: 'Counsel and papers',
      cite: '(a)(3)(iv), (v)',
      note:
        p.counsel === 'no'
          ? 'The rule does not say who certifies when the defendant has no lawyer. Attorney review.'
          : '',
      items: [
        ...(p.counsel === 'no'
          ? []
          : [
              {
                id: 'discussed',
                label: 'Defense counsel certifies the opportunity to discuss the case with the defendant',
                cite: '(iv)',
              },
              {
                id: 'explained',
                label: 'Defense counsel certifies that every item under (ii)(E) and (iii) was explained',
                cite: '(iv)',
              },
            ]),
        ...(p.written === 'no'
          ? []
          : [
              {
                id: 'written',
                label:
                  'Any written colloquy is read, completed and signed by the defendant and made part of the record',
                cite: '(v)',
              },
            ]),
      ],
    },
    {
      title: 'The agreement',
      cite: '(b)',
      note: p.agreement === 'no' ? 'No plea agreement entered.' : '',
      items:
        p.agreement === 'no'
          ? []
          : [
              {
                id: 'terms',
                label:
                  'Counsel for both sides state the terms of the agreement on the record in open court, with the defendant present',
                value: TERMS(p),
                cite: '(b)(1)',
              },
              ...(p.sealed === 'yes'
                ? [
                    SEALED('(b)(1)', [
                      'The duties to disclose under Rule 573 and Brady stay in place. Rule 590, Comment.',
                    ]),
                  ]
                : []),
              {
                id: 'accepts',
                label: 'Asked separately by the judge: the defendant understands and voluntarily accepts the terms',
                cite: '(b)(2)',
              },
              {
                id: 'bound',
                label:
                  'Asked separately by the judge: the defendant understands that the judge is not bound unless the judge accepts the agreement',
                cite: '(b)(2)',
              },
            ],
    },
    {
      title: 'What the judge finds',
      cite: '(a)(3)(i), Comment',
      items: [
        {
          id: 'finding',
          label: 'The judge finds, on the record, that the plea is knowing, intelligent and voluntary',
          cite: '(a)(3)(i)',
        },
        {
          id: 'promises',
          label: 'No promise outside the plea agreement and no coercion produced the plea',
          cite: 'Comment',
        },
      ],
    },
  ];
}
/* What a check beside an item means [A10]. */
export const CHECKED = SAYS.A10;
/* v is the case view, with the day of the hearing and what is known about the plea. ask: why there is no list to work through. both: the two lists to read while the day is not known, and hold: why neither can be checked off. */
export function plea(v) {
  const id = versionOf(v.hearing),
    ask = NOT_HERE[v.plea.forum] || (id ? '' : NO_DATE),
    F = figures(v),
    list = k => ({
      version: { ...VERSIONS[k], note: [VERSIONS[k].note, v.plea.forum === 'pmc' && PMC].filter(Boolean).join(' ') },
      groups: (k === 'old' ? oldList : newList)(v, F).filter(g => g.items.length || g.note),
    });
  if (NOT_HERE[v.plea.forum]) return { ask, enter: false, groups: [] };
  if (ask) return { ask, enter: true, groups: [], both: [list('old'), list('new')], hold: HOLD };
  return list(id);
}
