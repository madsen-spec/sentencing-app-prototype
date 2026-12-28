/* Starts Charge Reader 1.8.1 inside this app: Python, its image library and three recognition engines, all as WebAssembly from the app's own files.
   The same code runs in the worker of the app and in Node for the tests. file(name) → the bytes of one packaged file. load(name) → one packaged script as a module. */
import './refused.mjs';
import { onnx, pdfium, tesseract } from './engines.mjs';

const PLACE = 'pa_charge_reader/';

/* A stored ZIP without compression: each entry is a view into the one buffer, so nothing is held twice. */
export function entriesOf(zip) {
  const v = new DataView(zip.buffer, zip.byteOffset, zip.length),
    out = [];
  let end = zip.length - 22;
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error('A reader file is damaged.');
  let at = v.getUint32(end + 16, true);
  for (let n = v.getUint16(end + 10, true); n > 0; n--) {
    const size = v.getUint32(at + 24, true),
      name = v.getUint16(at + 28, true),
      local = v.getUint32(at + 42, true),
      from = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    if (v.getUint16(at + 10, true) !== 0) throw new Error('A reader file is damaged.');
    out.push([new TextDecoder().decode(zip.subarray(at + 46, at + 46 + name)), zip.subarray(from, from + size)]);
    at += 46 + name + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
  }
  return out;
}

/* calm: Python begins only once its files are here. Where they come over the net it would otherwise ask for each of them a second time beside the first. */
export async function start({ file, load, python, list, calm, step = () => {} }) {
  step('python');
  const parts = Promise.all([
    file('python.zip'),
    Promise.all(list.filter(f => f.startsWith(PLACE)).map(async f => [f, await file(f)])),
  ]);
  /* Python waits for ever when one of its own files is not there, so each is looked at beside the start. */
  const whole = Promise.all(list.filter(f => f.startsWith('pyodide/')).map(async f => void (await file(f)))),
    begin = (calm ? whole : Promise.resolve())
      .then(() => load('pyodide/pyodide.mjs'))
      .then(m => m.loadPyodide({ ...python, stdout() {}, stderr() {} })),
    /* A part that does not come over ends the start at once, not only when Python stands. */
    py = await Promise.race([begin, whole.then(() => begin), parts.then(() => begin)]);
  const site = py.runPython('import site; site.getsitepackages()[0]'),
    put = (name, bytes) => {
      const at = site + '/' + name;
      py.FS.mkdirTree(at.slice(0, at.lastIndexOf('/')));
      py.FS.writeFile(at, bytes, { canOwn: true });
    };
  const [libraries, models] = await parts;
  step('engines');
  for (const [name, bytes] of entriesOf(libraries)) put(name, bytes);
  for (const [name, bytes] of models) put(name, bytes);
  /* What the engines remark about their work goes nowhere, so no log can hold a word of a document. */
  const mute = { print() {}, printErr() {} },
    wasm = name => file('engines/' + name + '.wasm'),
    /* Asked for as a file first, so one that is missing is named as missing. */
    engine = async name => (await file(`engines/${name}.mjs`), load(`engines/${name}.mjs`));
  const [recognition, words, pages] = await Promise.all([
    engine('onnx').then(async m => m.default({ ...mute, numThreads: 1, wasmBinary: await wasm('onnx') })),
    engine('text').then(async m => m.default({ ...mute, wasmBinary: await wasm('text') })),
    engine('pdf').then(async m => m.default({ ...mute, wasmBinary: await wasm('pdf') })),
  ]);
  const engines = { onnx: onnx(recognition), tesseract: tesseract(words), pdfium: pdfium(pages) };
  py.registerJsModule('_colloquy_engines', engines);
  step('reader');
  const reader = py.pyimport('colloquy_reader');
  return {
    py,
    reader,
    memory: () => ({
      recognition: engines.onnx.size(),
      words: engines.tesseract.size(),
      pages: engines.pdfium.size(),
      python: py._module.HEAPU8.length,
    }),
  };
}
