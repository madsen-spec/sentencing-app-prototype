/* Who has looked at what [C01]. Three reviews stand apart: the facts against the record, what the law makes of them, and the words of the report. Trained staff can prepare and check the first. The second and the third are for counsel, so the app has no way to say that either was done.
   A note that the facts were checked holds for exactly the entries it was made on, on both sides, and for one version of the rules. It is compared with the case each time it is read. So any change ends it, and taking the change back with Undo brings it back.
   While two windows gave one entry two values and nobody has said which one is right (merge.js), nobody has checked the facts of this case, whichever window saved first. After the choice the note is compared again. */
import { version } from './approval.js';
import { print, signOf } from './checks.js';
import { canon } from './merge.js';
import { choicesOf } from './choice.js';
import { clock, dayOf, dayWords } from '../engine/calendar.mjs';

/* The entries of both sides. The version of Rule 590 belongs to the checks of a plea, not to the facts (checks.js).
   A count that was read from a paper was compared with one row of one page of one file. With another row, page or file beside it, or none, nobody has compared it. A case without such a count keeps the note it has. The checks of a plea do not rest on the paper, so this stands here and not in signOf. */
const side = (c, k) => {
    const { version: _, ...rest } = signOf(c, k),
      read = ((k === 'offer' ? c.offer : c.charges) || []).filter(x => x.source181);
    return read.length ? { ...rest, read: print(read.map(x => [x.uid, canon(x.source181)])) } : rest;
  },
  sides = c => [side(c, 'charged'), c.offer ? side(c, 'offer') : null],
  /* What a report prints about a charge or what stands on Case, and no check of a plea rests on: why a charge has a score of its own, and the counts of the case that this version does not calculate. */
  reasons = c =>
    [...c.charges, ...(c.offer || [])]
      .filter(x => (x.own ?? null) !== null)
      .map(x => [x.uid, x.ownBy || '', x.ownWhy || '']),
  aside = c =>
    (c.aside || []).map(x => [
      x.side,
      x.uid,
      canon([x.line, x.rec, x.facts, x.own, x.ownWhy, x.count, x.counted, x.outcome]),
    ]),
  /* A note without the id of its case is from an earlier version of the app. It keeps the meaning that it was given with. */
  entries = (c, id) => print([...sides(c), ...(id ? [reasons(c), aside(c)] : [])]);
/* Whether an open choice moves an entry. Two names for the case are no fact. */
const waits = c => {
  const choice = choicesOf(c);
  return !!choice && new Set(choice.cases.map(x => entries(x, x.id))).size > 1;
};
/* → 'none' | 'checked' | 'changed' | 'version' | 'open' */
export function factsState(c) {
  const f = c.factsChecked;
  return waits(c)
    ? 'open'
    : !f || !f.sign || (f.id && f.id !== c.id)
    ? 'none'
    : f.sign !== entries(c, f.id)
    ? 'changed'
    : f.version !== version
    ? 'version'
    : 'checked';
}
const FACTS = {
    none: 'Facts not checked',
    checked: 'Facts checked',
    changed: 'Facts changed since they were checked',
    version: 'Facts checked under another version of the rules',
    open: 'Facts not checked while two entries wait',
  },
  PENDING = ['Legal interpretation pending', 'Report review pending'];
/* For the lawyer: on Case, in the preview of every PDF and, as one line, at the foot of every page of the Short and the Full report. */
export const reviewParts = c => [FACTS[factsState(c)], ...PENDING];
export const reviewLine = c => reviewParts(c).join(' · ');
/* What the switch says about itself. */
export function factsWhy(c) {
  const state = factsState(c),
    f = c.factsChecked || {},
    on = f.at ? ` on ${dayWords(dayOf(clock(f.at)))}` : '';
  return {
    none: 'Turn this on once every entry of the case has been compared with the record. Any change turns it off.',
    checked: `Checked${on}, version ${f.version}. Any change turns it off.`,
    changed: `They were checked${on}. An entry has changed since then, so compare them with the record again.`,
    version: `They were checked${on} with version ${f.version} of the rules. This is version ${version}, so go over them again.`,
    open: 'This cannot be turned on while two entries for one fact wait for a choice.',
  }[state];
}
/* These change a copy of the case. The note belongs to this case alone, so it carries its id. */
export function checkFacts(c, at = Date.now()) {
  if (!waits(c)) c.factsChecked = { sign: entries(c, c.id), at, version, id: c.id };
}
export function uncheckFacts(c) {
  delete c.factsChecked;
}
