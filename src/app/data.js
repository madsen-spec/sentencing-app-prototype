import offenses from '../data/offenses.json';
import matrix from '../data/matrix.json';
import { load } from '../engine/index.mjs';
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
load(offenses, matrix);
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
export const checked = ruleFiles.map(f => f.checked).sort()[0] || '';
/* One switch for every draft notice: the review date in content/approval.json. */
export const longDate = d =>
  new Date(d + 'T12:00').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
const {
  date: okDate = '',
  privacyPolicy = '',
  maker = '',
  makerSite = '',
} = extra['../../content/approval.json'] || {};
export const reviewed = okDate ? longDate(okDate) : '';
export const DRAFT = reviewed ? `Rules reviewed ${reviewed}.` : 'Draft rules, not yet approved by an attorney.';
/* The app needs no network, so a copy can grow older than the law in it. After 60 days it says so. */
export const old = (now = Date.now()) => !!checked && now - new Date(checked + 'T12:00') > 60 * 864e5;
export const SOURCES = checked
  ? `Sources checked ${longDate(checked)}.${
      old() ? ' That is more than 60 days ago. Check for changes in the law.' : ''
    }`
  : '';
export { matrix, guide, boards, privacyPolicy, maker, makerSite };
