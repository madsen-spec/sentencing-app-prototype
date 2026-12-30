/* The files that Charge Reader 1.8.1 needs inside the app: Python, its libraries, three recognition engines and the models. Together they are about 119 MB, so they stay out of Git in reader-files/, and reader/lock.json names every one with its size and SHA-256.
   node tools/reader-files.mjs                      compares reader-files/ with the lock
   node tools/reader-files.mjs install <folder>     takes a finished set from a folder, after comparing it
   node tools/reader-files.mjs fetch <address>      takes them from the web version, where they stand under the id of their set
   node tools/reader-files.mjs own                  puts the app's own Python files (src/reader/python) into the set that is there and writes the lock. The reader itself and everything else stay byte for byte
   node tools/reader-files.mjs assemble <folder>    makes the set anew from the published originals (reader/README.md) and writes the lock */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';

const HERE = path.resolve(import.meta.dirname, '..'),
  SET = path.join(HERE, 'reader-files'),
  LOCK = path.join(HERE, 'reader/lock.json');
const sha = b => crypto.createHash('sha256').update(b).digest('hex');

/* What does not fit, in words. An empty list: the set is whole. */
export function faults(dir = SET, lock = JSON.parse(fs.readFileSync(LOCK, 'utf8'))) {
  const bad = [];
  for (const f of lock.files) {
    const at = path.join(dir, f.name);
    if (!fs.existsSync(at)) bad.push(f.name + ' is missing');
    else if (fs.statSync(at).size !== f.size || sha(fs.readFileSync(at)) !== f.sha256) bad.push(f.name + ' differs');
  }
  return bad;
}

/* ---- ZIP in and out ---- */
function unzip(file) {
  const z = fs.readFileSync(file),
    out = new Map();
  let end = z.length - 22;
  while (z.readUInt32LE(end) !== 0x06054b50) end--;
  let at = z.readUInt32LE(end + 16);
  for (let n = z.readUInt16LE(end + 10); n > 0; n--) {
    const how = z.readUInt16LE(at + 10),
      packed = z.readUInt32LE(at + 20),
      name = z.readUInt16LE(at + 28),
      local = z.readUInt32LE(at + 42),
      from = local + 30 + z.readUInt16LE(local + 26) + z.readUInt16LE(local + 28),
      body = z.subarray(from, from + packed),
      key = z.toString('utf8', at + 46, at + 46 + name);
    if (!key.endsWith('/')) out.set(key, how ? zlib.inflateRawSync(body) : Buffer.from(body));
    at += 46 + name + z.readUInt16LE(at + 30) + z.readUInt16LE(at + 32);
  }
  return out;
}
/* Stored without compression and without a date, so the same files always give the same bytes. The app store packs it once more. */
function zip(entries) {
  const bodies = [],
    index = [];
  let at = 0;
  for (const [name, body] of [...entries].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const key = Buffer.from(name),
      h = Buffer.alloc(30),
      c = Buffer.alloc(46),
      crc = zlib.crc32(body);
    h.writeUInt32LE(0x04034b50, 0);
    h.writeUInt16LE(20, 4);
    h.writeUInt16LE(33, 12);
    h.writeUInt32LE(crc, 14);
    h.writeUInt32LE(body.length, 18);
    h.writeUInt32LE(body.length, 22);
    h.writeUInt16LE(key.length, 26);
    c.writeUInt32LE(0x02014b50, 0);
    c.writeUInt16LE(20, 4);
    c.writeUInt16LE(20, 6);
    c.writeUInt16LE(33, 14);
    c.writeUInt32LE(crc, 16);
    c.writeUInt32LE(body.length, 20);
    c.writeUInt32LE(body.length, 24);
    c.writeUInt16LE(key.length, 28);
    c.writeUInt32LE(at, 42);
    bodies.push(h, key, body);
    index.push(c, key);
    at += 30 + key.length + body.length;
  }
  const size = index.reduce((n, b) => n + b.length, 0),
    end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.size, 8);
  end.writeUInt16LE(entries.size, 10);
  end.writeUInt32LE(size, 12);
  end.writeUInt32LE(at, 16);
  return Buffer.concat([...bodies, ...index, end]);
}

/* ---- making the set ---- */
const once = (text, a, b) => {
  if (text.split(a).length !== 2) throw new Error('Expected once: ' + a.slice(0, 60));
  return text.replace(a, () => b);
};
/* Who made the parts, and under which license each one stands. The text ships with the app (reader/NOTICES.txt). */
const clean = b =>
  Buffer.from(b)
    .toString('utf8')
    .replace(/^\ufeff/, '')
    .replace(/\r\n?/g, '\n')
    .trim();
function noticesOf(at, wheels) {
  const text = (...p) => clean(fs.readFileSync(at(...p))),
    of = name => [...wheels].filter(([k]) => k.startsWith(name)).map(([, b]) => clean(b)),
    PARTS = [
      [
        'Models for recognizing print: PP-OCR of the PaddleOCR project, in the form of RapidOCR, renamed and otherwise unchanged (Apache-2.0)',
        [text('reader/notices/MODEL_LICENSES.md')],
      ],
      [
        'English model of Tesseract and the word list made from it (Apache-2.0)',
        [text('reader/notices/WORD_LIST.md'), text('reader/tessdata/LICENSE')],
      ],
      ['ONNX Runtime Web 1.31.1 (MIT)', [text('licenses/onnxruntime.txt'), text('licenses/onnxruntime-parts.txt')]],
      ['Tesseract 5.5.4 (Apache-2.0)', [text('licenses/tesseract.txt')]],
      ['Leptonica 1.87.0 (BSD-2-Clause)', [text('licenses/leptonica.txt')]],
      [
        'PDFium 7999 and the parts inside it (BSD-3-Clause, Apache-2.0 and others)',
        [
          text('pdfium/LICENSE'),
          ...fs
            .readdirSync(at('pdfium/licenses'))
            .sort()
            .map(f => f + '\n\n' + text('pdfium/licenses', f)),
        ],
      ],
      [
        'Pyodide 314.0.8 (MPL-2.0). It is used unchanged, and its source is at github.com/pyodide/pyodide',
        [text('licenses/pyodide.txt')],
      ],
      [
        'Python 3.14.2 (PSF-2.0) and the parts inside it',
        [text('licenses/cpython.txt'), text('licenses/cpython-parts.txt')],
      ],
      ['NumPy 2.4.6 (BSD-3-Clause and others)', of('numpy-')],
      [
        'OpenCV 4.11.0 for Python (Apache-2.0, the packaging MIT) and the parts inside it',
        [
          'This copy was built for the app with the modules core, imgproc, imgcodecs and dnn alone (reader/opencv/build.sh). It holds JPEG, PNG, zlib, Protobuf and FlatBuffers. FFmpeg, libwebp, libtiff and the other parts that the general list below names are not in it.',
          ...of('opencv_python-'),
        ],
      ],
      ['Pillow 12.2.0 (MIT-CMU)', of('pillow-')],
      [
        'Emscripten and its system libraries (MIT, University of Illinois/NCSA, Apache-2.0 with LLVM exceptions)',
        [text('licenses/emscripten.txt'), text('licenses/musl.txt'), text('licenses/libcxx.txt')],
      ],
    ],
    line = '='.repeat(72);
  for (const [name, l] of PARTS) if (!l.length || l.some(t => !t)) throw new Error('No license text for ' + name);
  return [
    'Charge Reader uses parts that others wrote. Each is listed here with its license.',
    '',
    ...PARTS.map(([name]) => name),
    '',
    ...PARTS.flatMap(([name, l]) => [line, name, line, '', l.join('\n\n' + '-'.repeat(72) + '\n\n'), '']),
  ].join('\n');
}
/* The small files that stand between the reader and the app. */
function ownFiles() {
  const own = path.join(HERE, 'src/reader/python'),
    out = new Map();
  for (const f of fs.readdirSync(own, { recursive: true, withFileTypes: true })) {
    const full = path.join(f.parentPath, f.name);
    if (f.isFile() && f.name.endsWith('.py'))
      out.set(path.relative(own, full).replaceAll('\\', '/'), fs.readFileSync(full));
  }
  return out;
}
function lockOf(files) {
  const list = files.sort((a, b) => (a.name < b.name ? -1 : 1)),
    id = sha(list.map(f => f.sha256 + '  ' + f.name).join('\n')).slice(0, 16);
  fs.writeFileSync(LOCK, JSON.stringify({ id, engine: '1.8.1', files: list }, null, 2) + '\n');
  return { list, id };
}
/* Parts of the libraries that the reader never opens. */
const SPARE = [
  /^cv2\/data\/.*\.xml$/,
  /^numpy\/(.*\/)?tests?\//,
  /^numpy\/(f2py|_core\/include|_core\/lib|random\/_examples|random\/lib|_pyinstaller)\//,
  /\.(pyi|pxd|pyx|c|h|a|typed)$/,
  /^PIL\/_(webp|avif|imagingtk)\./,
];
function assemble(from) {
  const at = (...p) => path.join(from, ...p),
    read = (...p) => fs.readFileSync(at(...p)),
    files = new Map(),
    libraries = new Map(),
    notices = new Map();
  for (const f of ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json'])
    files.set('pyodide/' + f, read('pyodide', f));
  /* As published it asks for a shared memory of up to 4 GB. An iPhone can refuse that at once (microsoft/onnxruntime issue 22086: iOS 17 took one of 192 MB). The largest page of the tests needs 91 MB. More than 256 MB ends the read with a message, never with another result. */
  files.set(
    'engines/onnx.mjs',
    Buffer.from(
      once(
        read('onnxruntime-web/dist/ort-wasm-simd-threaded.mjs').toString(),
        'initial:256,maximum:65536,shared:!0',
        'initial:256,maximum:4096,shared:!0',
      ),
    ),
  );
  files.set('engines/onnx.wasm', read('onnxruntime-web/dist/ort-wasm-simd-threaded.wasm'));
  files.set('engines/text.mjs', read('tesseract/tesseract.mjs'));
  files.set('engines/text.wasm', read('tesseract/tesseract.wasm'));
  /* A plain script that fills a global. Here it is a module that hands its engine over. Without “process” it takes no notice of Node, so the tests run what the app runs. */
  files.set(
    'engines/pdf.mjs',
    Buffer.from(
      'export default options => new Promise((done, onAbort) => {\nconst Module = { ...options, onAbort, onRuntimeInitialized: () => done(Module) };\n((Module, process) => {\n' +
        once(read('pdfium/lib/pdfium.js').toString(), 'var Module=typeof Module!="undefined"?Module:{};', '') +
        '\n})(Module);\n});\n',
    ),
  );
  files.set('engines/pdf.wasm', read('pdfium/lib/pdfium.wasm'));
  const wheels = fs.readdirSync(at('wheels')).filter(f => /^(numpy|opencv_python|pillow)-.*wasm32\.whl$/.test(f));
  if (wheels.length !== 3) throw new Error('Expected the wheels of NumPy, OpenCV and Pillow, and nothing else.');
  for (const w of wheels)
    for (const [name, body] of unzip(at('wheels', w)))
      if (/dist-info\/.*(LICEN[CS]E|COPYING|NOTICE|AUTHORS)/i.test(name)) notices.set(name, body);
      else if (!/dist-info\/(RECORD|INSTALLER|direct_url|PYODIDE)/.test(name) && !SPARE.some(r => r.test(name)))
        libraries.set(name, body);
  /* The reader, unchanged. Its models and word lists stand on their own, so an update can keep those that stay. */
  const kit = at('reader');
  for (const f of fs.readdirSync(kit, { recursive: true, withFileTypes: true })) {
    if (!f.isFile()) continue;
    const full = path.join(f.parentPath, f.name),
      name = 'pa_charge_reader/' + path.relative(kit, full).replaceAll('\\', '/');
    if (name.includes('__pycache__')) continue;
    if (/\.(onnx|traineddata)$|english-words\.txt$/.test(name)) files.set(name, fs.readFileSync(full));
    else libraries.set(name, fs.readFileSync(full));
  }
  for (const [name, body] of ownFiles()) libraries.set(name, body);
  files.set('python.zip', zip(libraries));
  fs.mkdirSync(SET, { recursive: true });
  for (const [name, body] of files) {
    fs.mkdirSync(path.dirname(path.join(SET, name)), { recursive: true });
    fs.writeFileSync(path.join(SET, name), body);
  }
  const { list, id } = lockOf([...files].map(([name, body]) => ({ name, size: body.length, sha256: sha(body) })));
  fs.writeFileSync(path.join(HERE, 'reader/NOTICES.txt'), noticesOf(at, notices));
  console.log(`${list.length} files, ${(list.reduce((n, f) => n + f.size, 0) / 1e6).toFixed(1)} MB, set ${id}`);
  return { libraries, notices };
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const [what, from] = process.argv.slice(2);
  if (what === 'assemble') assemble(path.resolve(from));
  else if (what === 'own') {
    const lock = JSON.parse(fs.readFileSync(LOCK, 'utf8')),
      at = path.join(SET, 'python.zip'),
      bad = faults().filter(b => !b.startsWith('python.zip '));
    if (bad.length) {
      console.error('Not done: ' + bad.join(', '));
      process.exit(1);
    }
    const inside = unzip(at),
      changed = [...ownFiles()].filter(([name, body]) => !inside.get(name)?.equals(body));
    for (const [name, body] of changed) inside.set(name, body);
    const body = zip(inside),
      known = lock.files.find(f => f.name === 'python.zip').sha256;
    /* The zip holds the reader too. It has to be the locked one before the change, or become it. */
    if (![sha(fs.readFileSync(at)), sha(body)].includes(known)) {
      console.error('Not done: python.zip differs from the lock in more than the own files');
      process.exit(1);
    }
    /* Not written into the file that is there: another copy of the app may share it. */
    fs.rmSync(at);
    fs.writeFileSync(at, body);
    const { id } = lockOf(
      lock.files.map(f => (f.name === 'python.zip' ? { ...f, size: body.length, sha256: sha(body) } : f)),
    );
    console.log(`${changed.map(([name]) => name).join(', ') || 'Nothing'} changed, set ${id}`);
  } else {
    if (what === 'install') {
      const bad = faults(path.resolve(from));
      if (bad.length) {
        console.error('Not taken: ' + bad.join(', '));
        process.exit(1);
      }
      for (const f of JSON.parse(fs.readFileSync(LOCK, 'utf8')).files) {
        fs.mkdirSync(path.dirname(path.join(SET, f.name)), { recursive: true });
        fs.copyFileSync(path.join(path.resolve(from), f.name), path.join(SET, f.name));
      }
    }
    if (what === 'fetch') {
      const { id, files } = JSON.parse(fs.readFileSync(LOCK, 'utf8')),
        lacks = f => {
          const to = path.join(SET, f.name);
          return !fs.existsSync(to) || sha(fs.readFileSync(to)) !== f.sha256;
        };
      for (const f of files.filter(lacks)) {
        const r = await fetch(`${from.replace(/\/?$/, '/')}${id}/${f.name}`),
          b = Buffer.from(await r.arrayBuffer());
        if (!r.ok || sha(b) !== f.sha256) {
          console.error(`Not taken: ${f.name} (${r.ok ? 'it differs' : r.status})`);
          process.exit(1);
        }
        fs.mkdirSync(path.dirname(path.join(SET, f.name)), { recursive: true });
        fs.writeFileSync(path.join(SET, f.name), b);
      }
    }
    const bad = faults();
    console.log(bad.length ? bad.join('\n') : 'The reader files are whole.');
    process.exit(bad.length ? 1 : 0);
  }
}
