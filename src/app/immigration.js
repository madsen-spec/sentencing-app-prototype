/* The immigration words that cannot wait. For the lawyer: the line for a noncitizen, which puts advice, travel and detention ahead of the grounds. For the client: what to ask, of whom and before what.
   Both read the rules on the charges. Neither says what anyone’s status is, and neither prints a figure that was entered. */
import { clauseHolds, subjectOf } from '../engine/consequences.mjs';
import { lossesOf } from '../engine/removal.mjs';
import { rules } from './data.js';
const PROMPT = 'Before any plea, program or travel: immigration advice',
  FRAUD = 'Fraud or deceit';
/* Detention at an arrest comes first, because it does not wait for a plea. */
const CUSTODY = [
  ['imm-custody-act', 'Detention can start at an arrest or a charge'],
  ['imm-custody-general', 'Detention without bond can follow a conviction'],
];
/* list: the rules on the charges. Returns the sentences in order, and the rules behind them. */
export function promptsFor(list) {
  const rule = id => list.find(m => m.rule.id === id),
    held = CUSTODY.find(([id]) => rule(id)),
    advice = rule('imm-advice');
  return advice
    ? { text: [PROMPT, held && held[1]].filter(Boolean), named: [advice, held && rule(held[0])].filter(Boolean) }
    : { text: [], named: [] };
}
/* The fraud counts among these, and what was entered on them. Each of them is told of the others, because the losses of related counts can be added (engine/removal.mjs). counts: [{ row, info }] of one side */
const ON_LOSS = rules.filter(
  r => r.metBy === 'loss' || (r.metBy === 'device' && r.bars.some(([name]) => name === FRAUD)),
);
export const lossesOn = counts =>
  lossesOf(
    counts
      .filter(({ row, info }) => ON_LOSS.some(r => r.match.some(c => clauseHolds(c, subjectOf(row, info)))))
      .map(({ row }) => row.facts.loss),
  );
/* A ground that turns on a term of one year. An answer of less than a year has already taken it off the list. */
const onYear = ({ rule: r }) =>
  r.metBy === 'one-year' ||
  (r.metBy === 'device' ? r.bars.some(([name]) => name !== FRAUD) : /maximum of one year or more/.test(r.needs || ''));
/* The client’s page. charge: a sentence on the charges, or nothing. */
export function clientWords(list, charge = '') {
  return [
    [
      'If you are not a U.S. citizen, a plea, a conviction or even a court program can lead to deportation, detention, or loss of the right to stay, return or become a citizen.',
      charge,
    ]
      .filter(Boolean)
      .join(' '),
    'Before you agree to a plea or a program, even for a lesser charge, talk to your lawyer and an immigration lawyer. Ask what the exact offense and the exact sentence would do. Ask if you could be detained now, before any conviction. Do not leave the country while the charge is open without asking them first. You could be stopped when you return.',
    ...(list.some(onYear)
      ? [
          'For some offenses, a jail or prison term of 6 to 12 months can count as a full year, even if it is suspended. A low minimum by itself does not protect you.',
        ]
      : []),
  ];
}
