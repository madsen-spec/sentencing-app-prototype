/* Who has looked at what [C01]. Three reviews stand apart: the facts against the record, what the law makes of them, and the words of the report. Trained staff can prepare and check the first. The second and the third are for counsel, so the app has no way to say that either was done.
   A note that the facts were checked holds for exactly the entries it was made on, on both sides, and for one version of the rules. It is compared with the case each time it is read. So any change ends it, and taking the change back with Undo brings it back. */
import { version } from './approval.js';
import { print, signOf } from './checks.js';
import { clock, dayOf, dayWords } from '../engine/calendar.mjs';

/* The entries of both sides. The version of Rule 590 belongs to the checks of a plea, not to the facts (checks.js). */
const side = (c, k) => {
    const { version: _, ...rest } = signOf(c, k);
    return rest;
  },
  entries = c => print([side(c, 'charged'), c.offer ? side(c, 'offer') : null]);
/* → 'none' | 'checked' | 'changed' | 'version' */
export function factsState(c) {
  const f = c.factsChecked;
  return !f || !f.sign ? 'none' : f.sign !== entries(c) ? 'changed' : f.version !== version ? 'version' : 'checked';
}
const FACTS = {
    none: 'Facts not checked',
    checked: 'Facts checked',
    changed: 'Facts changed since they were checked',
    version: 'Facts checked under another version of the rules',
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
  }[state];
}
/* These change a copy of the case. */
export function checkFacts(c, at = Date.now()) {
  c.factsChecked = { sign: entries(c), at, version };
}
export function uncheckFacts(c) {
  delete c.factsChecked;
}
