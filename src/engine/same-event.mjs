/* Did two counts come from one event: a drive, a trip on the water or a crash? The lawyer says so with a letter on each charge (facts.event), and the same letter is the same event. Nothing here decides what one event brings: events.mjs
 * does that for the totals and consequences.mjs for the rules between counts. */
import { Limits } from './index.mjs';

export const KIND = {
  dui: { one: 'drive', many: 'drives', act: 'driving under the influence', crash: 'crash' },
  boat: { one: 'trip', many: 'trips', act: 'driving a boat under the influence', crash: 'accident' },
  scene: { one: 'crash', many: 'crashes', act: 'leaving the scene', crash: 'crash' },
};
export const NTH = /\((\d)(?:st|nd|rd|th)(\/subsq)? off\)/,
  words = e => (e.parentDescription || (e.parent && e.parent.desc) || '') + ' ' + e.desc;
/* What a count is to the others from its event. nth: the offense number its line prints. whole: a crash crime that already holds the impaired driving or boating, so the count for that is part of it. */
export function kindOf(row) {
  if (!row.entry) return null;
  const p = Limits.identify(row),
    nth = (NTH.exec(words(row.entry)) || [])[1] || '';
  if (p.title === '75' && p.section === '3802') return { kind: 'dui', nth };
  if (p.title === '75' && /^3735(?:\.1)?$/.test(p.section)) return { kind: 'dui', nth: '', whole: true };
  if (p.title === '30' && p.section === '5502') return { kind: 'boat', nth };
  if (p.title === '30' && p.section === '5502.1') return { kind: 'boat', nth: '', whole: true };
  if (p.title === '75' && p.section === '3742') return { kind: 'scene', nth: '' };
  return null;
}
/* What the event is called for this charge, for the question on the screen. */
export const eventWord = row => {
  const k = kindOf(row);
  return k ? KIND[k.kind].one : 'incident';
};
export const eventOf = row => (row.facts && row.facts.event) || '',
  /* Lines for different offense numbers: two counts from one event have the same earlier offenses, so these cannot both be right for one. */
  clash = (k, l) => !!k.nth && !!l.nth && k.nth !== l.nth;
/* same, apart or open. Letters decide it. Without them only lines for different offense numbers do. */
export function relation(a, b) {
  const p = eventOf(a),
    q = eventOf(b);
  if (p && q) return p === q ? 'same' : 'apart';
  const k = kindOf(a),
    l = kindOf(b);
  return k && l && k.kind === l.kind && clash(k, l) ? 'apart' : 'open';
}
