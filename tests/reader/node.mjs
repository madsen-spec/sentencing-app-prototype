/* The packaged reader in Node: the same files and the same code as in the worker of the app, without a browser. */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { start } from '../../src/reader/runtime.mjs';

const ROOT = path.resolve(import.meta.dirname, '../..'),
  SET = path.join(ROOT, 'reader-files');
export const lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'reader/lock.json'), 'utf8'));
export const have = lock.files.every(f => fs.existsSync(path.join(SET, f.name)));
export const bytesOf = file => {
  const b = fs.readFileSync(file);
  return new Uint8Array(b.buffer, b.byteOffset, b.length).slice();
};
export const open = () =>
  start({
    file: async name => bytesOf(path.join(SET, name)),
    load: name => import(pathToFileURL(path.join(SET, name)).href),
    python: { indexURL: path.join(SET, 'pyodide') + path.sep },
    list: lock.files.map(f => f.name),
  });
export const picture = out => {
  const b = out.toJs ? out.toJs() : out;
  out.destroy?.();
  return b.slice();
};
