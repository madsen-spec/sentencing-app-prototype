/* The reader inside the app beside the original Charge Reader 1.8.1, and beside pages in bad condition.
   usage: node tests/reader/parity.mjs [only-regex]   Needs reader-files/ (reader/README.md).
   Part one: every fictional document gives exactly the same result, field by field, as the original run natively (tests/fixtures/complaint/reference.py).
   Part two: photos of the same page that are turned, tilted, dark, shadowed, blurred, cut off or empty. The app must either read all of it or say what is wrong with the page. It must never read a wrong charge without a word. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { bytesOf, have, open, picture } from './node.mjs';
import { packet, pictureOf } from '../../src/reader/packet.mjs';
import { LIMITS, needsLight, troubles } from '../../src/app/intake/queue.js';
import { packetIssue } from '../../src/app/intake/decisions.mjs';

if (!have) {
  console.log('NOT RUN: reader-files/ is not here. See reader/README.md.');
  process.exit(2);
}
const HERE = path.resolve(import.meta.dirname, '../fixtures/complaint'),
  only = new RegExp(process.argv[2] || '.'),
  t0 = Date.now(),
  { py, reader, memory } = await open(),
  rows = x => x.charges.map(r => [r.number, r.title, r.section, r.subsection, r.counts, r.grade].join('|')),
  RIGHT = ['1|18|2701|(a)(1)|2|M2', '2|18|2705||1|M2'],
  doc = f => bytesOf(path.join(HERE, f)),
  kind = b => (b[0] === 0x25 ? 'pdf' : pictureOf(b).type),
  read = b => JSON.parse(reader.read(b, kind(b), () => {}));
/* One drawn page is gray, soft and full of speckles, as a copier makes them. There the two builds of the picture libraries put an edge of a line one pixel of 2,550 apart. Everything that was read, down to the last figure and flag, must be the same all the same. Only an edge in a box may be that one pixel off, only in this file, and the test says how many are. */
const SPECKLED = 'Packet-scanned.pdf',
  places = (got, want, inBox = false) => {
    if (inBox && typeof got === 'number' && typeof want === 'number')
      return got !== want && Math.abs(got - want) < 1.01 / 2550 ? 1 : 0;
    let n = 0;
    if (got && want && typeof got === 'object' && typeof want === 'object')
      for (const k of Object.keys(got)) {
        const off = places(got[k], want[k], inBox || k === 'box');
        if (off && typeof got[k] === 'number') got[k] = want[k];
        n += off;
      }
    return n;
  };
let bad = 0,
  ran = 0;
const check = (name, fn) => {
  if (!only.test(name)) return;
  const t = Date.now();
  ran++;
  try {
    const note = fn();
    console.log('ok   ', name, `${((Date.now() - t) / 1000).toFixed(1)} s`, note || '');
  } catch (e) {
    bad++;
    console.log('FAIL ', name, String(e.message).slice(0, 600));
  }
};
console.log(`started in ${((Date.now() - t0) / 1000).toFixed(1)} s`);

for (const f of fs.readdirSync(HERE).filter(f => /\.(pdf|jpg)$/.test(f)))
  check('same as the original: ' + f, () => {
    const want = JSON.parse(fs.readFileSync(path.join(HERE, 'expected', f + '.json'), 'utf8')),
      got = read(doc(f)),
      off = f === SPECKLED ? places(got, want) : 0;
    assert.deepStrictEqual(got, want);
    return `${want.row_count} rows${off ? `, ${off} edges of a place on the page one pixel off` : ''}`;
  });
check('two photos in one packet: two printed rows, three allegations, nothing from the narrative', () => {
  const x = read(packet([doc('Page-1.jpg'), doc('Page-2.jpg')]));
  assert.deepEqual(rows(x), RIGHT);
  assert.equal(x.page_count, 2);
  assert.deepEqual(x.pages[1].row_ids, []);
  assert.equal(
    x.charges.reduce((n, r) => n + r.counts, 0),
    3,
  );
});
check('a page from the camera twice gives two lists, which can never go into a case', () => {
  const x = read(packet([doc('Page-1.jpg'), doc('Page-1.jpg')]));
  assert.ok(x.flags.includes('multiple_charge_groups'), x.flags.join());
  assert.match(packetIssue({ ...x, charges: x.charges }, x), /more than one list/);
});

/* ---- pages in bad condition, drawn from Page-1.jpg by the image library that is in the app ---- */
py.runPython(`
import cv2, numpy as np
from pyodide.ffi import to_js
def _photo(data, how):
    page = cv2.imdecode(np.frombuffer(data.to_bytes() if hasattr(data,'to_bytes') else bytes(data), np.uint8), cv2.IMREAD_COLOR)
    rng = np.random.default_rng(1)
    H, W = page.shape[:2]
    w, h = 2100, 2800
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    def desk(quad, bg=(60, 75, 95), light=None):
        back = np.full((h, w, 3), bg, np.float32) + rng.normal(0, 8, (h, w, 1)).astype(np.float32)
        M = cv2.getPerspectiveTransform(np.float32([[0,0],[W,0],[W,H],[0,H]]), np.float32(quad))
        warp = cv2.warpPerspective(page, M, (w, h), flags=cv2.INTER_AREA).astype(np.float32)
        mask = cv2.warpPerspective(np.ones((H, W), np.float32), M, (w, h))[..., None]
        out = back * (1 - mask) + warp * mask
        if light is not None: out = out * light
        return np.clip(out + rng.normal(0, 5, out.shape), 0, 255).astype(np.uint8)
    def cast(edge, where, depth):
        y, x = np.mgrid[0:H, 0:W].astype(np.float32)
        far = {
            'below': y / H - .55,
            'across': y / H - .4 - .25 * x / W,
            'on the right': x / W - .6,
            'around': np.maximum(np.abs(x / W - .5) - .33, np.abs(y / H - .5) - .3),
        }[where]
        return (1 - (1 - depth) * np.clip(far / (.004 if edge == 'sharp' else .12) + .5, 0, 1))[..., None]
    resize = lambda light: cv2.resize(light[..., 0], (w, h))[..., None]
    flat = [[210,210],[1890,182],[1932,2555],[168,2590]]
    side = (0.35 + 0.65 * (xx / w))[..., None]
    made = {
        'turned right': lambda: cv2.rotate(page, cv2.ROTATE_90_CLOCKWISE),
        'upside down': lambda: cv2.rotate(page, cv2.ROTATE_180),
        'on a desk': lambda: desk(flat),
        'on a white desk': lambda: desk(flat, (200, 205, 210)),
        'tilted': lambda: desk([[364,294],[1750,364],[1995,2590],[126,2464]]),
        'dark': lambda: desk(flat, light=np.float32(.28)),
        'very dark': lambda: desk(flat, light=np.float32(.1)),
        'in shadow on one side': lambda: desk(flat, light=side),
        'blurred': lambda: cv2.GaussianBlur(desk(flat), (0, 0), 5),
        'shaken': lambda: cv2.filter2D(desk(flat), -1, np.full((1, 21), 1/21, np.float32)),
        'small': lambda: cv2.resize(page, None, fx=.3, fy=.3, interpolation=cv2.INTER_AREA),
        'cut off below': lambda: page[:int(H * .5)],
        'cut off on the right': lambda: page[:, :int(W * .36)],
        'an empty page': lambda: np.full((2800, 2100, 3), 245, np.uint8),
        **{f'filling the photo, with a {edge} shadow {where} ({int(depth * 100)}%)': (lambda e=edge, a=where, d=depth: np.clip(page * cast(e, a, d), 0, 255).astype(np.uint8))
           for edge in ('sharp', 'soft') for where in ('below', 'across', 'on the right', 'around') for depth in (.9, .75, .45)},
        'on a desk, half in shadow': lambda: desk(flat, light=resize(cast('sharp', 'below', .5))),
        'a desk without a page': lambda: np.clip(rng.normal(90, 9, (h, w, 3)), 0, 255).astype(np.uint8),
    }[how]()
    return to_js(np.frombuffer(cv2.imencode('.jpg', made, [cv2.IMWRITE_JPEG_QUALITY, 92])[1].tobytes(), np.uint8))
`);
const photo = py.globals.get('_photo'),
  base = py.toPy(doc('Page-1.jpg'));
/* What the pages screen does with a photo: it finds the edges, evens out shadows where that is needed, and measures. */
function through(how) {
  const shot = picture(photo(base, how)),
    [about, thumb] = reader.look(shot),
    { corners, quality } = JSON.parse(about),
    even = needsLight(quality);
  thumb.destroy?.();
  if (!corners && !even) return { bytes: shot, corners, even, said: troubles(quality), quality };
  const [after, small, out] = reader.fix(shot, JSON.stringify(corners || null), 0, even);
  small.destroy?.();
  return {
    bytes: picture(out),
    corners,
    even,
    said: troubles(even ? quality : JSON.parse(after).quality),
    quality,
  };
}
const full = ['turned right', 'upside down', 'on a desk', 'on a white desk', 'tilted', 'in shadow on one side'];
for (const how of full)
  check('read in full: a page ' + how, () => {
    const x = through(how);
    assert.deepEqual(rows(read(x.bytes)), RIGHT, JSON.stringify(x.quality));
    if (/desk|tilt|shadow/.test(how)) assert.ok(x.corners, 'its edges were found');
    return [x.corners && 'cut', x.even && 'evened', x.said.length && 'said: ' + x.said.join()]
      .filter(Boolean)
      .join(', ');
  });
/* A page that fills the photo has no edges to find. The edge of a shadow must never be taken for one, because the part in the shadow would be gone without a word. */
for (const edge of ['sharp', 'soft'])
  for (const where of ['below', 'across', 'on the right', 'around'])
    for (const depth of ['90%', '75%', '45%']) {
      const how = `filling the photo, with a ${edge} shadow ${where} (${depth})`;
      check('nothing cut away: a page ' + how, () => {
        const x = through(how);
        assert.equal(x.corners, null, JSON.stringify(x.corners));
        /* The deepest shadows can hide print. Then the reading may lack something, and the page says so. */
        const got = rows(read(x.bytes));
        assert.ok(String(got) === String(RIGHT) || x.said.length, 'read without a word: ' + got.join('  '));
        return [x.even && 'evened', x.said.join(), String(got) === String(RIGHT) ? 'all read' : got.join('  ')]
          .filter(Boolean)
          .join(', ');
      });
    }
check('read in full: a page on a desk, half in shadow', () => {
  const x = through('on a desk, half in shadow');
  assert.deepEqual(rows(read(x.bytes)), RIGHT, JSON.stringify([x.corners, x.quality]));
  return x.corners ? 'cut' : 'not cut';
});
/* Here a warning is wanted. Whether anything can still be read matters less than that it is never wrong in silence. */
for (const how of ['very dark', 'blurred', 'shaken', 'small'])
  check('warned about: a page that is ' + how, () => {
    const x = through(how);
    assert.ok(x.said.length, 'nothing was said: ' + JSON.stringify(x.quality) + JSON.stringify(LIMITS));
    return x.said.join();
  });
check('dark is read or warned about', () => {
  const x = through('dark'),
    got = rows(read(x.bytes));
  assert.ok(x.said.length || String(got) === String(RIGHT), String(got));
  return x.said.join() || 'read';
});
/* Of a page that is cut off, only what is there may be read. */
for (const how of ['cut off below', 'cut off on the right'])
  check('no invented charge: a page ' + how, () => {
    const x = read(through(how).bytes);
    for (const r of x.charges) {
      const right = RIGHT.map(s => s.split('|')).find(s => s[0] === r.number);
      assert.ok(right, 'a number that is not on the page: ' + r.number);
      for (const [f, i] of [
        ['title', 1],
        ['section', 2],
        ['subsection', 3],
        ['counts', 4],
        ['grade', 5],
      ])
        assert.ok(r[f] === null || String(r[f]) === right[i], `${f} was read as ${r[f]}`);
    }
    return rows(x).join('  ') || 'nothing read';
  });
for (const how of ['an empty page', 'a desk without a page'])
  check('nothing read: ' + how, () => assert.deepEqual(read(through(how).bytes).charges, []));

const m = memory();
console.log(
  `${ran - bad} of ${ran} right. Memory in MB:`,
  Object.fromEntries(Object.entries(m).map(([k, v]) => [k, Math.round(v / 1048576)])),
);
process.exit(bad ? 1 : 0);
