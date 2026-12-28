/* The app's side of the reader: it starts the reader's thread, asks it one thing at a time and ends it.
   Ending the thread is the only way to stop a read, and it gives up every page the thread holds. */

/* What this phone or browser must be able to do. An older one says so before anything is chosen. The two short programs only ask whether they are valid. */
const SIMD = [
    0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11,
  ],
  CATCH = [0, 97, 115, 109, 1, 0, 0, 0, 1, 4, 1, 96, 0, 0, 3, 2, 1, 0, 10, 8, 1, 6, 0, 6, 64, 25, 11, 11];
export function supported() {
  try {
    return (
      typeof Worker === 'function' &&
      !!globalThis.crypto?.subtle &&
      WebAssembly.validate(new Uint8Array(SIMD)) &&
      WebAssembly.validate(new Uint8Array(CATCH)) &&
      !!new WebAssembly.Memory({ initial: 1, maximum: 1, shared: true })
    );
  } catch {
    return false;
  }
}
const stopped = () => new DOMException('Stopped', 'AbortError'),
  failure = (code, name = '') => Object.assign(new Error(code), { code, kind: name });

/* After these the thread cannot be trusted any more: its memory is spent or an engine stopped in the middle. */
const SPENT = ['memory', 'stopped'];
/* heard: told how much of the reader has come over, where it is not in the app itself (files.mjs), and null when nothing more is coming. */
export function openReader(make = () => new Worker(new URL('./worker.js', import.meta.url), { type: 'module' })) {
  let worker = null,
    serial = 0;
  const own = { heard: () => {} };
  const waits = new Map();
  const put = (id, w) => live().postMessage({ ...w.x, id, what: w.what });
  const end = error => {
    worker?.terminate();
    worker = null;
    own.heard(null);
    const all = [...waits.values()];
    waits.clear();
    all.forEach(w => w.no(error));
  };
  /* One question ended the thread. Only that one fails. The others go to a new thread, in the same order. */
  const spend = (id, error) => {
    const w = waits.get(id);
    waits.delete(id);
    worker?.terminate();
    worker = null;
    own.heard(null);
    w?.no(error);
    try {
      waits.forEach((x, n) => put(n, x));
    } catch {
      end(failure('stopped'));
    }
  };
  function live() {
    if (worker) return worker;
    const mine = make();
    worker = mine;
    mine.onmessage = ({ data }) => {
      if (data.files) return void (worker === mine && own.heard(data.files));
      const w = worker === mine && waits.get(data.id);
      if (!w) return;
      if (['load', 'files'].includes(data.failed)) own.heard(null);
      if (SPENT.includes(data.failed)) return spend(data.id, failure(data.failed, data.name));
      if (data.done || data.failed) waits.delete(data.id);
      if (data.done) w.yes(data.done);
      else if (data.failed) w.no(failure(data.failed, data.name));
      else w.on(data);
    };
    /* The thread itself failed, for instance for want of memory. It answers in order, so the first question was the one. */
    mine.onerror = e => {
      e.preventDefault();
      if (worker === mine) spend(waits.keys().next().value, failure('stopped'));
    };
    mine.postMessage({ base: document.baseURI });
    return mine;
  }
  /* on: steps of the start and pages of a read. signal: ends the thread, whatever it is doing. */
  const ask = (what, x = {}, { signal, on = () => {} } = {}) =>
    new Promise((yes, no) => {
      if (signal?.aborted) return no(stopped());
      const id = ++serial,
        stop = () => end(stopped()),
        done = f => v => {
          signal?.removeEventListener('abort', stop);
          f(v);
        };
      signal?.addEventListener('abort', stop, { once: true });
      const w = { yes: done(yes), no: done(no), on, what, x };
      waits.set(id, w);
      try {
        put(id, w);
      } catch {
        end(failure('stopped'));
      }
    });
  return Object.assign(own, { ask, close: () => end(stopped()) });
}
