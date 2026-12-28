/* Whether a build holds the two readers, through the module “virtual:intake”: Charge Reader for a complaint, and the reader of the intake form, which uses two of the same engines.
   The app for phones and tablets and the web version do, and only while reader-files/ is whole (tools/reader-files.mjs). Without them it gets an empty module, so no screen offers what is not there.
   READER=off leaves it out. READER=required stops the build when the files are not there. */
import fs from 'node:fs';
import path from 'node:path';
import { faults } from './reader-files.mjs';

const NAME = 'virtual:intake',
  PARTS = 'virtual:parts',
  WITHOUT = ['openIntake', 'openForm', 'readParts', 'scanWasCut'].map(n => `export const ${n} = null;`).join('\n');
export function readerPlugin(mode, root = process.cwd()) {
  const door = path.join(root, 'src/app/intake/open.js'),
    lock = path.join(root, 'reader/lock.json'),
    want = process.env.READER || 'auto';
  let build = false,
    has = false,
    out = 'dist';
  return {
    name: 'charge-reader',
    configResolved(c) {
      build = c.command === 'build';
      out = path.resolve(root, c.build.outDir);
      const may = want !== 'off' && fs.existsSync(door) && fs.existsSync(lock);
      if (!may) return;
      const bad = build ? faults(path.join(root, 'reader-files'), JSON.parse(fs.readFileSync(lock, 'utf8'))) : [];
      if (bad.length && want === 'required') throw new Error('The reader files are not whole: ' + bad.join(', '));
      if (bad.length)
        console.warn(
          `\nThis build is WITHOUT the two readers: ${bad.length} of their files are missing or differ. See reader/README.md.\n`,
        );
      has = !bad.length;
    },
    resolveId: id => (id === NAME ? (has ? door : '\0' + NAME) : id === PARTS ? '\0' + PARTS : null),
    /* “virtual:parts”: the licenses of everything in the app that others wrote. */
    async load(id) {
      if (id === '\0' + NAME) return WITHOUT;
      if (id !== '\0' + PARTS) return null;
      const { noticesText } = await import('./notices.mjs');
      return `export default ${JSON.stringify(
        noticesText + '\n\n' + fs.readFileSync(path.join(root, 'reader/NOTICES.txt'), 'utf8'),
      )}`;
    },
    closeBundle() {
      if (!build || !has) return;
      const { id, files } = JSON.parse(fs.readFileSync(lock, 'utf8'));
      for (const f of files) {
        /* On the web they stand under the id of their set (src/reader/files.mjs). */
        const to = path.join(out, 'reader', mode === 'web' ? id : '', f.name);
        fs.mkdirSync(path.dirname(to), { recursive: true });
        fs.copyFileSync(path.join(root, 'reader-files', f.name), to);
      }
    },
  };
}
