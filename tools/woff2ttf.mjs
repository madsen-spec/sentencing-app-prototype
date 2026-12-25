/* WOFF 1 is a zlib-packed TrueType file. jsPDF embeds TrueType only, so this unpacks it. */
import fs from 'fs';
import zlib from 'zlib';
const [, , from, to] = process.argv,
  b = fs.readFileSync(from),
  n = b.readUInt16BE(12),
  t = [];
for (let i = 0, p = 44; i < n; i++, p += 20) {
  const [o, c, l, sum] = [4, 8, 12, 16].map(k => b.readUInt32BE(p + k));
  const d = b.subarray(o, o + c);
  t.push({ tag: b.subarray(p, p + 4), sum, l, data: c < l ? zlib.inflateSync(d) : d });
}
const e = Math.floor(Math.log2(n)),
  head = Buffer.alloc(12 + n * 16);
b.copy(head, 0, 4, 8);
head.writeUInt16BE(n, 4);
head.writeUInt16BE(16 << e, 6);
head.writeUInt16BE(e, 8);
head.writeUInt16BE(n * 16 - (16 << e), 10);
let at = head.length;
const out = [head];
t.forEach((x, i) => {
  const p = 12 + i * 16;
  x.tag.copy(head, p);
  head.writeUInt32BE(x.sum, p + 4);
  head.writeUInt32BE(at, p + 8);
  head.writeUInt32BE(x.l, p + 12);
  const pad = Buffer.alloc((4 - (x.l % 4)) % 4);
  out.push(x.data, pad);
  at += x.l + pad.length;
});
fs.writeFileSync(to, Buffer.concat(out));
