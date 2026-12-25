/* Runs a function on a copy of the app that is changed only in memory, or on another folder, in a thread of its own. The engine’s files keep what they know on the global object, so two versions of the app cannot share a thread.
     await apart({ edits: [{ file, from, to }] }, async (reader, id) => …, 595)
   run gets the reader of tools/words.mjs, then the arguments. It travels as text, so it sees nothing else from where it was written. An import() in it starts from this folder. */
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
export function apart({ edits = [], root = process.cwd() }, run, ...args) {
  return new Promise((done, fail) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { edits, root, run: String(run), args } });
    w.once('message', m => (m.error ? fail(Object.assign(new Error(m.error), { stack: m.stack })) : done(m.value)));
    w.once('error', fail);
    w.once('exit', code => fail(new Error(`The copy stopped before it answered (${code}).`)));
  });
}
async function work({ edits, root, run, args }) {
  const { serve } = await import('./serve.mjs'),
    { reader } = await import('./words.mjs'),
    server = await serve({ root, edits });
  try {
    /* A direct eval, so that an import() in the function finds the files beside this one. The text comes from the caller’s own source. */
    const value = await eval(`(${run})`)(await reader(server), ...args);
    if (server.unused().length) throw new Error('Nothing read the changed file ' + server.unused().join(', ') + '.');
    return value;
  } finally {
    await server.close();
  }
}
if (!isMainThread && workerData?.run)
  work(workerData)
    .then(
      value => parentPort.postMessage({ value }),
      e => parentPort.postMessage({ error: e.message, stack: e.stack }),
    )
    .finally(() => process.exit(0));
