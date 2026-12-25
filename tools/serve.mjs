/* Loads the app's own modules in Node, through Vite. tools/server.mjs keeps one such copy for the tests.
   root    another copy of the app, such as an older commit
   edits   [{ file, from, to }] changes a source file in memory only. A test can try what a change would do, and the file on the disk is never touched. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { threadId } from 'node:worker_threads';
import { createServer } from 'vite';
let count = 0;
export async function serve({ root = process.cwd(), edits = [] } = {}) {
  const cacheDir = path.join(os.tmpdir(), `colloquy-run-${process.pid}-${threadId}-${count++}`),
    left = new Set(edits);
  const server = await createServer({
    root,
    configFile: path.join(root, 'vite.config.js'),
    cacheDir,
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    appType: 'custom',
    logLevel: 'error',
    optimizeDeps: { noDiscovery: true },
    plugins: edits.length
      ? [
          {
            name: 'edited-in-memory',
            enforce: 'pre',
            transform(code, id) {
              const at = path.relative(root, id.split('?')[0]).replace(/\\/g, '/');
              let out = code;
              for (const e of edits.filter(e => e.file === at)) {
                if (out.split(e.from).length !== 2)
                  throw new Error(`The words to change must stand once in ${at}: ${String(e.from).slice(0, 80)}`);
                out = out.replace(e.from, () => e.to);
                left.delete(e);
              }
              return out === code ? null : { code: out, map: null };
            },
          },
        ]
      : [],
  });
  process.on('exit', () => {
    try {
      fs.rmSync(cacheDir, { recursive: true, force: true });
    } catch {
      /* another program has it open */
    }
  });
  /* A change to a file that nothing loaded would look like a change with no effect. */
  server.unused = () => [...left].map(e => e.file);
  return server;
}
