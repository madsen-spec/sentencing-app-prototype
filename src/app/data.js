import offenses from '../data/offenses.json';
import matrix from '../data/matrix.json';
import codePrints from '../data/code-prints.json';
import registry from '../data/registry.json';
import changes from '../../rules/changes.json';
import { load } from '../engine/index.mjs';
import { useRegistry } from '../engine/registry.mjs';
import { useChanges } from '../engine/currency.mjs';
import { areaOf } from './areas.js';
const files = import.meta.glob(
  '../../rules/{firearms,registration,driving,immigration,licensing,work,civic,sentencing}.json',
  { eager: true, import: 'default' },
);
const extra = import.meta.glob(['../../content/guide.json', '../../content/approval.json', '../../rules/boards.json'], {
  eager: true,
  import: 'default',
});
const guide = extra['../../content/guide.json'] || [],
  boards = extra['../../rules/boards.json'] || [];
load(offenses, matrix, codePrints);
useRegistry(registry, offenses);
export const ruleFiles = Object.values(files);
/* Typewriter quotes in the rule files are set as printed ones on screen and paper. */
export const smart = s =>
  s
    .replace(/(\d)\("/g, '$1 ("')
    .replace(/"([^"]*)"/g, '“$1”')
    .replace(/(\w|\.)'(?=\w)/g, '$1’')
    .replace(/(\w)'/g, '$1’')
    .replace(/'(?=\w)/g, '‘')
    .replace(/(§§?) /g, '$1\u00a0');
const set = v => (typeof v === 'string' ? smart(v) : v);
export const rules = ruleFiles
  .flatMap(f => f.rules)
  .map(r => ({
    ...r,
    title: set(r.title),
    text: set(r.text),
    needs: set(r.needs),
    relief: set(r.relief),
    duration: set(r.duration),
    inchoateNote: set(r.inchoateNote),
    bars: (r.bars || []).map(l => l.map(set)),
    authority: (r.authority || []).map(a => ({ ...a, cite: set(a.cite) })),
  }));
/* An area with no rules in this build must say so. It must never look like a clean result. */
export const covered = new Set(rules.map(areaOf));
/* The day on which the oldest of the rule files was last compared with its sources. The known changes in the law are measured from it (currency.js). */
export const checked = ruleFiles.map(f => f.checked).sort()[0] || '';
useChanges(changes, checked);
export const longDate = d =>
  new Date(d + 'T12:00').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
const { privacyPolicy = '', maker = '', makerSite = '' } = extra['../../content/approval.json'] || {};
/* What stands on every page until an attorney has approved this exact release. A date alone approves nothing: approval.js reads the records, and each rule shows its own state there. */
export const DRAFT = 'Draft rules, not yet approved by an attorney.';
export { matrix, guide, boards, privacyPolicy, maker, makerSite };
