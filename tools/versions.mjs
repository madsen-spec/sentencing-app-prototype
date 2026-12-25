/* What an approval would have to match. It only reads: it records nothing and approves nothing.
 *   node tools/versions.mjs               the prints of this release, and whether an approval still fits
 *   node tools/versions.mjs <rule id>     the prints of one rule, the changes in the law that reach it, the tests that name it, and its approval
 *   node tools/versions.mjs <rule id> --json   the same prints as data
 *   node tools/versions.mjs untested      the rules that no test names */
import { serve } from './serve.mjs';
import { linkedTests, rulesOf } from './prints.mjs';
import { changeLine, changesFor, tableOf } from './changes.mjs';
import { PART_NAMES } from '../src/engine/versions.mjs';
const root = process.cwd(),
  [id] = process.argv.slice(2).filter(a => !a.startsWith('--')),
  json = process.argv.includes('--json'),
  rules = rulesOf(root),
  linked = linkedTests(
    root,
    rules.map(r => r.id),
  ),
  server = await serve(),
  V = await server.ssrLoadModule('/src/app/versions.js'),
  parts = (p, names) =>
    Object.keys(names)
      .filter(k => p[k])
      .map(k => `  ${names[k]} ${p[k].slice(0, 16)}`),
  approval = (a, names) =>
    a.state === 'none'
      ? 'Approval: none recorded.'
      : a.state === 'current'
      ? `Approval: ${a.by}, ${a.date}. It fits.`
      : `Approval: ${a.by || 'no name'}, ${a.date || 'no date'}. It no longer fits${
          a.changed.length ? '. Changed since: ' + a.changed.map(k => names[k]).join(', ') : ''
        }.`;
const say = l => console.log(l.join('\n'));
let code = 0;
if (id === 'untested') {
  const none = rules.filter(r => !linked[r.id]);
  say([...none.map(r => r.id), `${none.length} of ${rules.length} rules are named in no test.`]);
} else if (id) {
  const p = V.printOf(id),
    rule = rules.find(r => r.id === id);
  if (!p) {
    console.error(`There is no rule with the ID ${id}.`);
    code = 1;
  } else if (json) console.log(JSON.stringify({ id, print: p, tests: linked[id] || [] }, null, 1));
  else {
    const changes = changesFor(tableOf(root), id);
    say([
      `${id}: ${rule.title}`,
      ...parts(p, PART_NAMES),
      changes.length
        ? 'Known changes in the law that reach it:'
        : 'No change in rules/changes.json names it. That does not mean that the law stands still.',
      ...changes.map(c => `  ${changeLine(c)}`),
      linked[id] ? 'Tests that name it:' : 'No test names it.',
      ...(linked[id] || []).map(t => `  ${t.file}: ${t.name}`),
      approval(V.approvalOf(id), PART_NAMES),
    ]);
  }
} else {
  const names = { engine: 'engine', rules: 'rules', output: 'words and screens' },
    notices = rules.filter(r => !r.subject).length,
    each = rules.map(r => [r.id, V.approvalOf(r.id)]).filter(([, a]) => a.state !== 'none');
  if (json) console.log(JSON.stringify(V.release, null, 1));
  else
    say([
      'This release:',
      ...parts(V.release, names),
      approval(V.releaseOf(), names),
      `${rules.length - notices} rules${notices ? ` and ${notices} notices` : ''}, ${
        each.length
      } with an approval on record.`,
      ...each.filter(([, a]) => a.state === 'stale').map(([k, a]) => `  ${k}. ${approval(a, PART_NAMES)}`),
      `${rules.filter(r => linked[r.id]).length} of them are named in a test by their ID.`,
    ]);
}
await server.close();
process.exit(code);
