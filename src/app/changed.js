/* What one edit on the page of a charge did, for the line that stays in view there (screens/Detail.jsx). An answer can stand two screens below the figure that it moves, so the line names the answer and gives the old figure beside the new one. */
import { codeLine, factsFor, questionsOf, scoreSpan, sourceOf } from './model.js';
import { figuresOf } from './figures.jsx';
import { COUNT } from './questions.js';
import { isOdd, isUnfit } from './currency.js';
import { isHeld } from './misfit.js';
import { dayWords, isDay } from '../engine/calendar.mjs';

/* The figures of an answer that an edit can move, as the page prints them. */
export const answerOf = v => {
  const [[, minimum], [, maximum]] = figuresOf(v);
  return {
    /* Why the charge has no figure now, where one of its entries cannot be right. */
    held: isOdd(v) || isUnfit(v) ? 'its days are right' : isHeld(v) ? 'its line and the entries fit each other' : '',
    ogs: v.row.none ? '' : v.row.ogs || '',
    /* Where two official sources print a different score: which one this is, and the range with the other one. */
    from: sourceOf(v),
    code: codeLine(v),
    grade: v.row.grade || '',
    /* The score that the range in front is read from (model.js, rangesInView). */
    prs: v.lead ? scoreSpan(v.lead, 'prs').replace('PRS ', '') || v.lead.prs : v.prs,
    big: v.range ? v.range.big : '',
    /* With the condition of a range that rests on a refused test (engine/refusal.mjs). */
    unit: v.range ? [v.range.unit, v.range.rest].filter(Boolean).join(' ') : '',
    minimum,
    maximum,
    fine: v.fine || '',
  };
};
/* A question keeps its mark. Any other label is followed by a colon. */
const lead = t => (/\?$/.test(t) ? t + ' ' : t.replace(/\.$/, '') + ': '),
  /* A weapon counts only once the court finds it. Until someone says how it is known, its points are an assumption. */
  assumed = (f, facts) =>
    /^(possessed|used)$/.test(f.dw) && !/^(admitted|agreed|found|counted)$/.test((facts || {}).dwBasis || '')
      ? ', if established'
      : '';
/* “Deadly weapon: Used, if established”. f: the answers of one edit, facts: the ones before it. */
export function entered(v, f) {
  const asked = [...questionsOf(v.row), ...factsFor(v.row)];
  for (const [id, x] of Object.entries(f)) {
    if (id === 'dwBasis' && 'dw' in f) continue;
    if (id === 'dwBasis') {
      const { basis } = asked.find(q => q.id === 'dw') || {};
      return (
        'How the weapon is known: ' + (((basis || {}).options || []).find(o => o[0] === x) || ['', 'Not entered'])[1]
      );
    }
    const q = asked.find(q => q.id === id) || COUNT[id],
      number = asked.flatMap(q => q.numbers || []).find(([k]) => k === id);
    if (number) return `${number[1]}: ${x || 'Not known'}`;
    if (!q) continue;
    const option = (q.options || []).find(o => o[0] === x || (x === false && o[0] === ''));
    return `${lead(q.label)}${
      option ? option[1] : x === true ? 'Yes' : x === false ? 'No' : isDay(x) ? dayWords(x) : x || 'Not known'
    }${assumed(f, v.charge.facts)}`;
  }
  return 'Facts changed';
}
/* The old answer beside the new one: only what moved, with the scores that the range is read from. A charge that is held back has no figure on any page, so its old ones do not stand here either. */
export function moved(a, b) {
  if (b.held) return [`No figure of this charge is shown until ${b.held}`];
  const arrow = (x, y) => `${x || 'none'} → ${y || 'none'}`,
    out = [],
    range = a.big !== b.big || a.unit !== b.unit;
  if (a.grade !== b.grade) out.push('Grade ' + arrow(a.grade, b.grade));
  if (a.ogs !== b.ogs) out.push('OGS ' + arrow(a.ogs, b.ogs) + (b.from || ''));
  else if (range && b.ogs) out.push('OGS ' + b.ogs + (b.from || ''));
  if (range) {
    if (b.prs !== null && b.prs !== undefined) out.push('PRS ' + b.prs);
    out.push(
      a.unit === b.unit || !a.big
        ? `${arrow(a.big, b.big)} ${b.unit}`.trim()
        : `${a.big} ${a.unit} → ${b.big ? `${b.big} ${b.unit}` : 'no range'}`.trim(),
    );
  }
  if (b.code && a.code !== b.code) out.push('Printed Code: ' + low(b.code));
  for (const [k, name] of [
    ['minimum', 'Mandatory minimum: '],
    ['maximum', 'Maximum: '],
    ['fine', 'Fine: '],
  ])
    if (a[k] !== b[k]) out.push(name + arrow(low(a[k]), low(b[k])));
  return out.length ? out : ['No figure changed'];
}
const low = t => t.replace(/^(None|Depends|Held|Not|Up|Minimum)\b/, x => x.toLowerCase());
