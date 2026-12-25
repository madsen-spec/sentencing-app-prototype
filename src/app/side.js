/* What the counts of one side tell the page of one charge, so that the page says what the case says. In the case itself consequences.mjs works these answers out over every count (across).
   losses    what was entered on the fraud counts, because the losses of related counts can be added (engine/removal.mjs)
   program   what bears on probation without verdict: a delivery charge beside it, and the answers about the person (engine/diversion.mjs)
   days      the days of the offenses that the bank rules can reach, where they differ, because the seven years run from the last one (engine/work.mjs)
   Only what adds something is passed on, so a charge that stands alone keeps the answer it has alone. */
import { matchRules } from '../engine/consequences.mjs';
import { programOf } from '../engine/diversion.mjs';
import { lossesOn } from './immigration.js';
import { rules } from './data.js';
const BANK = ['bank', 'bank-program'].map(key => [key, rules.filter(r => r.metBy === key)]);
const daysOn = counts => {
  const l = BANK.map(([key, asked]) => [
    key,
    counts.filter(({ row, info }) => matchRules(asked, row, info).length).map(({ row }) => row.facts.offenseDate),
  ]).filter(([, days]) => new Set(days).size > 1);
  return l.length ? Object.fromEntries(l) : null;
};
/* counts: [{ row, info }], the charges of one side that count */
export function sideOf(counts) {
  const side = { losses: lossesOn(counts), program: programOf(counts.map(x => x.row)), days: daysOn(counts) };
  return Object.fromEntries(Object.entries(side).filter(([, x]) => x));
}
