/* The parts of a fingerprint that need the source folder: which tests name a rule, the engine, and a whole release. The app gets them when it is built, through the module “virtual:versions” in vite.config.js. */
import fs from 'node:fs';
import path from 'node:path';
import { dataPrint, entriesOf, sha256, print } from '../src/engine/versions.mjs';
/* A checkout on another computer may end its lines differently. That is no change. */
const read = f => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n'),
  under = (root, dir, fits) =>
    !fs.existsSync(path.join(root, dir))
      ? []
      : fs
          .readdirSync(path.join(root, dir), { recursive: true, withFileTypes: true })
          .filter(f => f.isFile() && fits.test(f.name))
          .map(f => path.relative(root, path.join(f.parentPath, f.name)).replace(/\\/g, '/'))
          .sort(),
  ofFiles = (root, files) => print(files.map(f => [f, sha256(read(path.join(root, f)))]));
/* Everything that turns a charge into figures and matched rules, the calculator’s frozen files and the Commission’s lists included. */
export const enginePrint = root => ofFiles(root, [...under(root, 'src/engine', /./), ...under(root, 'src/data', /./)]);
/* A release: the exact engine, the exact rules and the exact words. The file with the approvals is left out, or recording one would undo it. */
export const releasePrint = root => {
  const parts = {
    engine: enginePrint(root),
    rules: ofFiles(root, under(root, 'rules', /\.json$/)),
    output: ofFiles(root, [
      ...under(root, 'src/app', /./),
      ...under(root, 'content', /\.json$/).filter(f => f !== 'content/approval.json'),
      ...under(root, 'statutes', /\.json$/),
    ]),
  };
  return { ...parts, all: print(parts) };
};
/* The data files the app reads, each with a print of what is in it. The app compares them with what it holds when it starts (src/app/fit.js). */
export const dataPrints = root =>
  Object.fromEntries(
    [
      ...under(root, 'rules', /\.json$/),
      ...under(root, 'src/data', /\.json$/),
      ...under(root, 'content', /^(plain|guide)\.json$/),
    ].map(f => [f, dataPrint(JSON.parse(read(path.join(root, f))))]),
  );
/* Each source file with its own print, so a comparison can name the files that differ. */
export const sourcePrints = root =>
  Object.fromEntries(
    ['src', 'rules', 'content'].flatMap(d => under(root, d, /./)).map(f => [f, sha256(read(path.join(root, f)))]),
  );
/* Which tests name a rule by its ID: { id: [{ file, name, print }] }. A file is cut at each test, and what stands between two tests, such as a table of expected results, counts as a part of its own. */
export function linkedTests(root, ids) {
  const known = new Set(ids),
    out = {};
  for (const file of under(root, 'tests', /\.mjs$/)) {
    const parts = read(path.join(root, file)).split(/^(?= *(?:await )?test\()|(?<=^\}\);\n)/m);
    for (const part of parts) {
      const name = (/^ *(?:await )?test\(\s*(['"`])(.*?)\1/.exec(part) || [])[2] || 'outside the tests';
      for (const id of new Set(part.match(/[a-z0-9]+(?:-[a-z0-9.]+)+/g) || []))
        if (known.has(id)) (out[id] ||= []).push({ file, name, print: sha256(part) });
    }
  }
  return out;
}
export const rulesOf = root =>
  under(root, 'rules', /\.json$/).flatMap(f => entriesOf(JSON.parse(read(path.join(root, f)))));
export function versionsPlugin(root = process.cwd()) {
  const name = 'virtual:versions';
  return {
    name: 'versions',
    resolveId: id => (id === name ? '\0' + name : null),
    load(id) {
      if (id !== '\0' + name) return null;
      const linked = linkedTests(
        root,
        rulesOf(root).map(r => r.id),
      );
      const tests = Object.fromEntries(
        Object.entries(linked).map(([k, l]) => [k, l.map(t => t.print.slice(0, 16)).sort()]),
      );
      /* One name for each part: saved.js reads the release, fit.js the prints of the data, approval.js the tests. */
      return `export const release = ${JSON.stringify(releasePrint(root))}, fits = ${JSON.stringify(
        dataPrints(root),
      )}, tests = ${JSON.stringify(tests)};
export default { release, fits, tests };`;
    },
  };
}
