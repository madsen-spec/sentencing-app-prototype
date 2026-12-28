/* Several photographed pages as one PDF, so the reader sees one document. Each JPEG goes in as it is, byte for byte, and nothing is drawn again. */

/* The kind and size of a picture from its own first bytes. */
export function pictureOf(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.length);
  if (b.length > 24 && v.getUint32(0) === 0x89504e47)
    return { type: 'png', width: v.getUint32(16), height: v.getUint32(20), deepGray: b[24] === 16 && b[25] === 0 };
  if (b[0] !== 0xff || b[1] !== 0xd8) throw new Error('Not a JPEG or PNG picture.');
  let at = 2,
    turn = 1,
    more = false;
  while (at + 9 < b.length) {
    if (b[at] !== 0xff) throw new Error('A damaged JPEG picture.');
    const mark = b[at + 1];
    if (mark === 0xff) {
      at++;
      continue;
    }
    const size = v.getUint16(at + 2);
    if (mark === 0xe1 && v.getUint32(at + 4) === 0x45786966) turn = exifTurn(v, at + 10, at + 2 + size) || turn;
    if (mark === 0xe2 && v.getUint32(at + 4) === 0x4d504600) more = true;
    if (mark >= 0xc0 && mark <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mark))
      return {
        type: 'jpg',
        bits: b[at + 4],
        height: v.getUint16(at + 5),
        width: v.getUint16(at + 7),
        colors: b[at + 9],
        turn,
        /* The file holds a second picture, such as a preview. The reader would take it for another page. */
        more,
      };
    at += 2 + size;
  }
  throw new Error('A damaged JPEG picture.');
}
/* The turn that a camera noted. 1 is upright. */
function exifTurn(v, from, end) {
  try {
    const little = v.getUint16(from) === 0x4949,
      first = from + v.getUint32(from + 4, little);
    for (let i = 0, n = v.getUint16(first, little); i < n; i++) {
      const at = first + 2 + i * 12;
      if (at + 12 > end) return 0;
      if (v.getUint16(at, little) === 0x0112) return v.getUint16(at + 8, little);
    }
  } catch {
    /* no note that can be read */
  }
  return 0;
}
/* Only a plain upright JPEG can go into the packet untouched. Any other picture is drawn once more first (fix). */
export const plainPicture = b => {
  const p = pictureOf(b);
  return p.type === 'jpg' && !p.more && p.turn === 1 && p.bits === 8 && (p.colors === 1 || p.colors === 3);
};

export function packet(pages) {
  const parts = [],
    places = [];
  let size = 0;
  const put = x => {
    const b = typeof x === 'string' ? new TextEncoder().encode(x) : x;
    parts.push(b);
    size += b.length;
  };
  const object = (n, head, body) => {
    places[n] = size;
    put(`${n} 0 obj\n${head}`);
    if (body) {
      put('\nstream\n');
      put(body);
      put('\nendstream');
    }
    put('\nendobj\n');
  };
  put('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n');
  const kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${kids}] >>`);
  pages.forEach((bytes, i) => {
    const { width, height, colors } = pictureOf(bytes),
      ratio = 612 / Math.min(width, height),
      w = +(width * ratio).toFixed(3),
      h = +(height * ratio).toFixed(3),
      n = 3 + i * 3,
      draw = new TextEncoder().encode(`q ${w} 0 0 ${h} 0 0 cm /P Do Q`);
    object(
      n,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /P ${
        n + 2
      } 0 R >> >> /Contents ${n + 1} 0 R >>`,
    );
    object(n + 1, `<< /Length ${draw.length} >>`, draw);
    object(
      n + 2,
      `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /Device${
        colors === 1 ? 'Gray' : 'RGB'
      } /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>`,
      bytes,
    );
  });
  const table = size;
  put(
    `xref\n0 ${places.length}\n0000000000 65535 f \n${places
      .slice(1)
      .map(p => String(p).padStart(10, '0') + ' 00000 n \n')
      .join('')}`,
  );
  put(`trailer\n<< /Size ${places.length} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`);
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
