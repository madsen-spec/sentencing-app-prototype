/* Whether an approval still fits what is in this copy of the app. Nothing is approved now: content/approval.json has no rules and no release in it.
   A recorded approval would look like this, and only an attorney can give one:
     "rules": { "lic-dui-18": { "by": "name", "date": "YYYY-MM-DD", "print": { law, when, client, tests, engine, all } } }
     "release": { "by": "name", "date": "YYYY-MM-DD", "print": { engine, rules, output, all } }
   node tools/versions.mjs shows the prints. It writes nothing. */
import built from 'virtual:versions';
import { ruleFiles } from './data.js';
import { entryOf } from './plain.js';
import { entriesOf, rulePrint, stateOf } from '../engine/versions.mjs';
import plain from '../../content/plain.json';
const file =
    Object.values(import.meta.glob('../../content/approval.json', { eager: true, import: 'default' }))[0] || {},
  /* The notices that are no rules, in a version that has them. */
  notices = Object.values(import.meta.glob('../../rules/duties.json', { eager: true, import: 'default' })),
  prints = new Map();
let raw = null;
/* What the client reads for a rule or a notice. A rule has a subject, a notice has none. */
export const clientOf = r => (r.subject ? entryOf(r) : plain.duties?.[r.id] || null);
/* The print of one rule as it stands in this copy: { law, when, client, tests, engine, all }. */
export function printOf(id) {
  raw ||= new Map([...ruleFiles, ...notices].flatMap(entriesOf).map(r => [r.id, r]));
  const rule = raw.get(id);
  if (!rule) return null;
  if (!prints.has(id))
    prints.set(id, rulePrint({ rule, client: clientOf(rule), tests: built.tests[id], engine: built.release.engine }));
  return prints.get(id);
}
const said = (approval, now) => ({
  ...stateOf(approval, now),
  by: approval?.by || '',
  date: approval?.date || '',
});
/* → { state: 'none' | 'current' | 'stale', changed: ['law', 'when', 'client', 'tests', 'engine'], by, date }. approvals: other records, for a test. */
export const approvalOf = (id, approvals = file.rules || {}) => said(approvals[id], printOf(id) || {});
/* The rules with an approval on record. */
export const approved = () => Object.keys(file.rules || {});
/* The same for the release as a whole: changed holds 'engine', 'rules' or 'output'. */
export const releaseOf = (approval = file.release) => said(approval, built.release);
export const release = built.release;
