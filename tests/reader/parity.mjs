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
import { foldsOf } from '../../src/app/intake/papers.mjs';
import { factsOf } from '../../src/app/intake/printed.mjs';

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
check('the lines that a PDF prints: each with its place, none for a picture, and the reading stays the same', () => {
  const lines = f => JSON.parse(reader.printed(doc(f))),
    x = read(doc('Packet.pdf')),
    l = lines('Packet.pdf');
  assert.equal(l.length, x.page_count);
  const text = l.flat().map(([t]) => t);
  assert.ok(
    text.some(t => /2701/.test(t)),
    'the line of a charge is there',
  );
  for (const [, box] of l.flat()) {
    assert.equal(box.length, 4);
    assert.ok(box[0] < box[2] && box[1] < box[3] && box.every(v => v > -0.01 && v < 1.01), box.join());
  }
  assert.deepEqual(lines('Scanned.pdf').flat(), []);
  assert.deepStrictEqual(read(doc('Packet.pdf')), x);
});
/* A page of our own: words in Helvetica and what is drawn over them. more: what else its page says. broken: a second page that is not there. */
const pdf = (lines, drawn, note = '', { more = '', broken = false } = {}) => {
  const words = lines.map(([x, y, t]) => `BT /F 11 Tf ${x} ${y} Td (${t}) Tj ET`).join('\n'),
    stream = `${words}\n1.3 w\n${drawn}`,
    parts = [
      '<</Type/Catalog/Pages 2 0 R>>',
      broken ? '<</Type/Pages/Kids[99 0 R 3 0 R]/Count 2>>' : '<</Type/Pages/Kids[3 0 R]/Count 1>>',
      `<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F 5 0 R>>/ExtGState<</G<</CA 0/ca 0>>>>>>${
        note && '/Annots[6 0 R]'
      }${more}>>`,
      `<</Length ${stream.length}>>stream\n${stream}\nendstream`,
      '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>',
      ...(note ? [note] : []),
    ],
    at = [];
  let s = '%PDF-1.7\n';
  parts.forEach((p, i) => ((at[i] = s.length), (s += `${i + 1} 0 obj${p}endobj\n`)));
  const x = s.length;
  s += `xref\n0 ${parts.length + 1}\n0000000000 65535 f \n${at
    .map(n => String(n).padStart(10, '0') + ' 00000 n \n')
    .join('')}trailer<</Size ${parts.length + 1}/Root 1 0 R>>startxref\n${x}\n%%EOF`;
  return Uint8Array.from(s, c => c.charCodeAt(0));
};
check('what is drawn by hand over the print is marked, and the rules and boxes of a form are not', () => {
  const L = [
      [72, 700, 'Criminal Information'],
      [72, 660, 'Count 1 - Simple Assault'],
      [72, 640, '18 Pa.C.S. \\247 2701\\(a\\)\\(1\\)    M2'],
      [72, 620, 'Alleged act: struck a neighbor.'],
      [72, 400, 'Page 1 of 1'],
    ],
    /* The outline of a stroke that goes up and comes down again. */
    outline = (x, y) =>
      `${x} ${y} m ${x + 1} ${y + 4} l ${x + 2} ${y + 8} l ${x + 3} ${y + 11} l ${x + 4} ${y + 8} l ${x + 5} ${
        y + 4
      } l ${x + 6} ${y} l ${x + 5.2} ${y} l ${x + 4.2} ${y + 4} l ${x + 3.4} ${y + 7} l ${x + 3} ${y + 9} l ${
        x + 2.6
      } ${y + 7} l ${x + 1.8} ${y + 4} l ${x + 0.8} ${y} l h f`,
    marks = (drawn, note) => JSON.parse(reader.printed(pdf(L, drawn, note)))[0].filter(([t]) => t === null).length;
  const none = {
      'the rules of a table': '60 652 m 560 652 l S 60 634 m 560 634 l S 60 600 m 60 700 l S 178 600 m 178 700 l S',
      'an underline': '72 657 m 210 657 l S',
      'a frame with round corners': '60 610 m 560 610 l 565 610 570 615 570 620 c 570 690 l 60 690 l h S',
      'a cross in a box': '170 640 8 8 re S 171 641 m 177 647 l S 171 647 m 177 641 l S',
      'a seal that is filled': '180 640 m 190 650 200 650 210 640 c f',
      'a flourish where nothing is printed': '300 200 m 320 230 340 170 360 200 c S',
      /* These were taken for handwriting before December 30, 2026. */
      'a table in one path':
        '60 652 m 560 652 l 60 634 m 560 634 l 60 616 m 560 616 l 60 616 m 60 652 l 560 616 m 560 652 l S',
      'a frame with round corners that nobody closed':
        '65 610 m 555 610 l 560 610 560 610 560 615 c 560 685 l 560 690 560 690 555 690 c 65 690 l 60 690 60 690 60 685 c 60 615 l 60 610 60 610 65 610 c S',
      'a large seal behind the words': '200 640 m 200 720 80 720 80 640 c 80 560 200 560 200 640 c S',
      'a stroke that nobody sees': '/G gs 174 636 m 200 650 l S',
      /* Since the second check of December 30, 2026. */
      'headings with a bar below them, as a word processor draws it': '72 658 138 1.1 re f 72 638.2 124 1.1 re f',
      'a label with round corners behind the grade':
        '176 638 m 200 638 l 203 638 204 639 204 642 c 204 648 l 204 651 203 652 200 652 c 176 652 l 173 652 172 651 172 648 c 172 642 l 172 639 173 638 176 638 c f',
      'a page whose print was saved as shapes': Array.from({ length: 50 }, (_, i) => outline(72 + i * 9, 640)).join(
        ' ',
      ),
    },
    one = {
      'a strike through the grade': '176 644 m 196 644 l S',
      'a stroke across the grade': '174 636 m 200 650 l S',
      'a letter with a curve': '205 640 m 210 655 215 655 220 640 c S',
      'a line of many short parts': '176 640 m 180 646 l 184 640 l 188 646 l 192 640 l 196 646 l 200 640 l S',
      'the same inside a form of its own': 'q 1 0 0 1 100 300 cm 105 340 m 110 355 115 355 120 340 c S Q',
      /* And these were not seen. */
      'a strike from one margin to the other': '15 644 m 600 644 l S',
      'initials in the margin': '540 640 m 545 655 550 655 555 640 c S',
      'the outline of a pen, filled': '72 643 m 110 646 150 642 200 644 c 150 643 110 647 72 644 c f',
      /* These were not seen before the second check of December 30, 2026. */
      'a slow and level strike, its points close together':
        '72 644 m ' + Array.from({ length: 60 }, (_, i) => `${74 + i * 2} 644 l`).join(' ') + ' S',
      'one letter of a pen that is wider under pressure': outline(205, 640),
    },
    two = {
      'a cross over the grade': '176 640 m 196 650 l S 176 650 m 196 640 l S',
      'the same as one path': '176 640 m 196 650 l 176 650 m 196 640 l S',
    };
  for (const [what, drawn] of Object.entries(none)) assert.equal(marks(drawn), 0, what);
  for (const [what, drawn] of Object.entries(one)) assert.equal(marks(drawn), 1, what);
  assert.equal(
    marks('', '<</Type/Annot/Subtype/Ink/Rect[174 634 202 652]/InkList[[176 640 200 650]]>>'),
    1,
    'ink that a program put on top',
  );
  assert.equal(marks('', '<</Type/Annot/Subtype/Link/Rect[72 634 202 652]>>'), 0, 'a link is no mark');
  for (const [what, drawn] of Object.entries(two)) assert.equal(marks(drawn), 2, what);
  assert.equal(marks('72 644 m 110 644.5 l 150 643.5 l 200 644 l S'), 3, 'a strike in several pieces: each of them');
  for (const kind of [
    'Text/Contents(not this one)',
    'Stamp/Name/Withdrawn',
    'Square',
    'Circle',
    'StrikeOut/QuadPoints[72 652 202 652 72 634 202 634]',
  ])
    assert.equal(marks('', `<</Type/Annot/Subtype/${kind}/Rect[72 634 202 652]>>`), 1, kind);
  assert.equal(
    marks('', '<</Type/Annot/Subtype/Ink/F 2/Rect[174 634 202 652]/InkList[[176 640 200 650]]>>'),
    0,
    'ink that is hidden',
  );
  /* Another page of the file that cannot be opened takes nothing away. */
  const whole = JSON.parse(reader.printed(pdf(L, one['a letter with a curve'], '', { broken: true })));
  assert.deepEqual([whole.length, whole[0].length, whole[1].length], [2, 0, L.length + 1]);
  /* A turned page gives its lines without a place, and what is drawn there is said of the whole page. */
  const turned = d => JSON.parse(reader.printed(pdf(L, d, '', { more: '/Rotate 180' })))[0];
  assert.deepEqual(
    turned(one['a letter with a curve']).filter(([t]) => t === null),
    [[null, [0, 0, 1, 1]]],
  );
  assert.equal(turned(none['the rules of a table']).filter(([t]) => t === null).length, 0);
  assert.ok(turned('').length > 3 && turned('').every(([, at]) => at === null));
  const x = read(pdf(L, one['a letter with a curve'])),
    p = JSON.parse(reader.printed(pdf(L, one['a letter with a curve'])));
  assert.deepEqual(
    x.charges.map(r => [r.section, r.grade, !!factsOf(x, p).rows[r.id].drawn]),
    [['2701', 'M2', true]],
  );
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
/* Until December 28, 2026, two lists in one document were refused. Since then each charge is listed once (papers.mjs). */
check('a page from the camera twice gives two lists, and the app lists each charge once', () => {
  const x = read(packet([doc('Page-1.jpg'), doc('Page-1.jpg')]));
  assert.ok(x.flags.includes('multiple_charge_groups'), x.flags.join());
  const same = foldsOf(x);
  assert.deepEqual(
    x.charges.filter(r => !same[r.id]).map(r => r.evidence.page),
    [1, 1],
  );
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
