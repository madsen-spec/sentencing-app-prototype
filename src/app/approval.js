/* What each rule and each client sentence may say about its own approval. The state comes from its print (versions.js), never from a date for the whole file.
   Nothing is approved now. An approval names one rule, one client sentence, the tests and the engine exactly. If one of them changes, the draft notice comes back for that rule and says what changed.
   A record is honored only with a named attorney and a real day. */
import { DRAFT, checked } from './data.js';
import { approvalOf, printOf, release, releaseOf } from './versions.js';
import { PART_NAMES, print as printed } from '../engine/versions.mjs';
import { dayWords, isDay } from '../engine/calendar.mjs';

const RELEASE_NAMES = { engine: 'engine', rules: 'rules', output: 'words of the app' };
const list = l => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]);
const upper = s => s.charAt(0).toUpperCase() + s.slice(1);
const sound = a => (a.state === 'current' && !(a.by && isDay(a.date)) ? { ...a, state: 'stale' } : a);
/* The first eight signs of a print are enough to tell two versions apart on paper. */
export const shortPrint = p => (p ? p.slice(0, 8) : '');
export const version = shortPrint(release.all);
const changedWords = (a, names) => {
  const l = a.changed.map(k => names[k]).filter(Boolean);
  return l.length
    ? `The ${list(l)} changed after ${a.by || 'someone'} approved it${isDay(a.date) ? ' on ' + dayWords(a.date) : ''}.`
    : 'The record of an approval is not complete.';
};
/* The version of a rule as it reads: its legal text and its predicate. The client sentence, the tests and the engine count for an approval too, and the version of the release at the foot of a page covers them. */
const versions = new Map();
export function versionOf(id) {
  const p = printOf(id);
  if (p && !versions.has(id)) versions.set(id, shortPrint(printed([p.law, p.when])));
  return versions.get(id) || '';
}
/* → { state: 'none' | 'stale' | 'current', text, version }. text is a whole sentence for the attorney. */
export function statusOf(id, records) {
  const a = sound(approvalOf(id, records));
  return {
    state: a.state,
    version: versionOf(id),
    text:
      a.state === 'current'
        ? `Approved by ${a.by} on ${dayWords(a.date)} for this text and rule version.`
        : `Draft, not yet approved by an attorney.${a.state === 'stale' ? ' ' + changedWords(a, PART_NAMES) : ''}`,
  };
}
/* The same in one short line beside a rule: “Draft, version 1a2b3c4d.” */
export function ruleStatus(id, records) {
  const s = statusOf(id, records);
  return s.state === 'none' ? `Draft, version ${s.version}.` : `${s.text} Version ${s.version}.`;
}
/* The release as a whole: this engine, these rules and these words together. */
export function releaseStatus(record) {
  const a = sound(releaseOf(record));
  return {
    state: a.state,
    version,
    text:
      a.state === 'current'
        ? `Approved by ${a.by} on ${dayWords(a.date)} for this exact release.`
        : DRAFT + (a.state === 'stale' ? ` ${upper(changedWords(a, RELEASE_NAMES))}` : ''),
  };
}
/* What a page says about the rules on it. Only a release that was approved as a whole takes the draft notice off a page. An approved rule says so beside itself. */
export const notice = () => releaseStatus().text;
/* What stands inside every answer on the screen. A picture or a copy of one figure then still says what it is, how old it is and which rules it came from. */
export const stamp = () =>
  [
    'Unofficial AI test. Fictional facts only.',
    releaseStatus().state !== 'current' && 'No attorney approval.',
    'Do not rely on this in a case.',
    `Sources checked ${dayWords(checked)}, version ${version}.`,
  ]
    .filter(Boolean)
    .join(' ');
/* A statement for the client is made from one or more rules. It is a draft unless every one of them is approved. */
export const clientDraft = ids => !ids.length || ids.some(id => statusOf(id).state !== 'current');
/* The statements on one sheet, each as the list of its rules. notice: what the sheet says about all of them. mark(rules): “ (Draft)” for one that is not approved, where another on the sheet is. */
export function clientStatus(statements) {
  const drafts = statements.filter(clientDraft).length,
    mixed = drafts > 0 && drafts < statements.length;
  return {
    notice: mixed
      ? 'An attorney has approved some of these statements. The ones marked “Draft” are not approved yet.'
      : drafts || !statements.length
      ? 'This is a draft. An attorney has not approved these statements yet.'
      : '',
    mark: rules => (mixed && clientDraft(rules) ? ' (Draft)' : ''),
  };
}
