/* A device that has too little memory. Whatever engine is refused, the read must end with that word. It must never give a page back as empty, or with rows missing.
   usage: node tests/reader/memory.mjs   Needs reader-files/ (reader/README.md). Each limit has a process of its own, because memory that was once granted stays. */
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';

const [, me, limit] = process.argv;
if (limit) {
  /* All engines together get so many megabytes. This stands under the app's own watch, so it comes first. */
  const real = WebAssembly.Memory.prototype.grow,
    held = new Map();
  let most = Infinity;
  WebAssembly.Memory.prototype.grow = function (pages) {
    held.set(this, this.buffer.byteLength);
    const all = [...held.values()].reduce((a, b) => a + b, 0);
    if (all + pages * 65536 > most) throw new RangeError('refused');
    const before = real.call(this, pages);
    held.set(this, this.buffer.byteLength);
    return before;
  };
  const { bytesOf, open, picture } = await import('./node.mjs'),
    { packet } = await import('../../src/reader/packet.mjs'),
    { broken } = await import('../../src/reader/failed.mjs'),
    { forgetRefused, refused } = await import('../../src/reader/refused.mjs'),
    { py, reader, memory } = await open(),
    small = bytesOf('tests/fixtures/complaint/Page-1.jpg'),
    big = picture(
      py.runPython(`
from io import BytesIO
from PIL import Image
def larger(b):
    out = BytesIO()
    Image.open(BytesIO(b.to_py())).convert('RGB').resize((3000, 4000), Image.LANCZOS).save(out, 'JPEG', quality=90)
    return out.getvalue()
larger`)(small),
    );
  forgetRefused();
  const start = Object.values(memory()).reduce((a, b) => a + b, 0);
  /* What the engines have from the start does not count as growth. */
  most = +limit ? Math.max(0, +limit * 1048576 - start) + [...held.values()].reduce((a, b) => a + b, 0) : Infinity;
  let pages = null,
    code = '';
  try {
    const x = JSON.parse(reader.read(packet([small, big]), 'pdf', () => {}));
    pages = x.pages.map(p => [p.kind, p.row_ids.length]);
    code = broken(x);
  } catch (e) {
    code = 'error';
  }
  console.log(JSON.stringify({ limit: +limit, start: Math.round(start / 1048576), pages, code, refused: refused() }));
  process.exit(0);
}
let white = 0,
  bad = 0;
const RIGHT = JSON.stringify([
  ['complaint', 2],
  ['complaint', 2],
]);
for (const mb of [0, 420, 380, 340, 300, 270, 240, 210]) {
  const r = spawnSync(process.execPath, [me, String(mb)], { encoding: 'utf8' }),
    x = JSON.parse(r.stdout.trim().split('\n').at(-1) || 'null');
  try {
    assert.ok(x, r.stderr.slice(-400));
    const right = JSON.stringify(x.pages) === RIGHT;
    if (!mb) assert.deepEqual([right, x.refused], [true, false], 'without a limit all of it is read');
    assert.ok(right || x.refused || x.code, 'pages are missing without a word');
    if (!right && !x.code) white++;
    console.log('ok   ', mb ? `${mb} MB` : 'no limit', JSON.stringify(x));
  } catch (e) {
    bad++;
    console.log('FAIL ', mb, e.message, JSON.stringify(x));
  }
}
/* The case this is for did occur: an engine that was refused and said nothing itself. */
if (!white) console.log('FAIL  no limit led to a silent engine, so this test proves nothing');
process.exit(bad || !white ? 1 : 0);
