/* Every section of law that a charge line of this app rests on, with the subsections its lines name.
   usage: node tools/statute-list.mjs            a count for each title, and the lines with no single section
          node tools/statute-list.mjs --json     { "18:2702": { cite, paths: { "(a)(1)": lines } } } */
import fs from 'node:fs';
import { ownLines } from '../src/engine/unlisted.mjs';
import { readCite, spell } from '../src/app/law/law.mjs';
const o = JSON.parse(fs.readFileSync('src/data/offenses.json', 'utf8')),
  at = o.fields.indexOf('cite'),
  cites = [...o.rows.map(r => (Array.isArray(r) ? r[at] : r.cite)), ...ownLines().map(l => l.cite)],
  out = {},
  ranges = {};
for (const c of cites) {
  const r = readCite(c);
  if (!r) {
    ranges[c] = (ranges[c] || 0) + 1;
    continue;
  }
  const s = (out[r.key] ||= { cite: c.replace(/(§ [\d.-]+).*$/, '$1'), paths: {} }),
    p = spell(r.path);
  s.paths[p] = (s.paths[p] || 0) + 1;
}
if (process.argv.includes('--json')) console.log(JSON.stringify({ sections: out, ranges }, null, 1));
else {
  const n = {};
  for (const k of Object.keys(out)) n[k.split(':')[0]] = (n[k.split(':')[0]] || 0) + 1;
  console.log('sections by title', n, 'in all', Object.keys(out).length);
  console.log(
    'subsections',
    Object.values(out).reduce((a, s) => a + Object.keys(s.paths).length, 0),
  );
  console.log('ranges, which name an act and not a section', ranges);
}
