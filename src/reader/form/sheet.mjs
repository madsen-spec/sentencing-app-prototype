/* The intake form PA-01 as a picture: finding it, laying it flat, and looking into each of its boxes. Plain figures and no canvas, so the same code runs in the thread of the app and in the tests.
   The method and its limits are those of the form's own reader (PA-01, schema colloquy.pa.intake/1): four black squares, two striped marks, and boxes at fixed places in points from the top left. A picture is { data, width, height, channels }. */
import form from './layout.json';

export { form };
/* Pixels for each point of the form once it lies flat. */
export const S = 3;
/* Thrown with words for the screen. */
export class NotTheForm extends Error {
  code = 'form';
}
const bright = (d, i) => (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
export function gray(p) {
  if (p.channels === 1) return p.data;
  const g = new Uint8Array(p.width * p.height);
  for (let k = 0, i = 0; k < g.length; k++, i += p.channels) g[k] = bright(p.data, i);
  return g;
}
/* Smaller by the mean of what falls on each pixel. */
function smaller(g, w, h, W, H) {
  const out = new Uint8Array(W * H),
    X = Array.from({ length: W + 1 }, (_, x) => Math.min(w, Math.round((x * w) / W))),
    Y = Array.from({ length: H + 1 }, (_, y) => Math.min(h, Math.round((y * h) / H)));
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const x2 = Math.max(X[x] + 1, X[x + 1]),
        y2 = Math.max(Y[y] + 1, Y[y + 1]);
      let sum = 0;
      for (let j = Y[y]; j < y2; j++) for (let i = X[x]; i < x2; i++) sum += g[j * w + i];
      out[y * W + x] = sum / ((x2 - X[x]) * (y2 - Y[y]));
    }
  return out;
}
/* The projection that takes a point of the form to its place in the picture, from the places of the four squares. */
function solve(points) {
  const rows = [];
  points.forEach(([u, v], i) => {
    const [x, y] = form.markers[i];
    rows.push([x, y, 1, 0, 0, 0, -x * u, -y * u, u], [0, 0, 0, x, y, 1, -x * v, -y * v, v]);
  });
  for (let col = 0; col < 8; col++) {
    let p = col;
    for (let r = col + 1; r < 8; r++) if (Math.abs(rows[r][col]) > Math.abs(rows[p][col])) p = r;
    [rows[p], rows[col]] = [rows[col], rows[p]];
    const v = rows[col][col];
    if (Math.abs(v) < 1e-7) return null;
    for (let j = col; j < 9; j++) rows[col][j] /= v;
    for (let r = 0; r < 8; r++)
      if (r !== col) {
        const f = rows[r][col];
        for (let j = col; j < 9; j++) rows[r][j] -= f * rows[col][j];
      }
  }
  return rows.map(r => r[8]);
}
/* Dark spots of the size and shape of a corner square, the best sixteen. */
function squares(g, w, h, cut) {
  const n = w * h,
    dark = new Uint8Array(n),
    queue = new Uint32Array(n),
    found = [],
    size = Math.max(w, h);
  let end = 0;
  for (let i = 0; i < n; i++) dark[i] = g[i] < cut ? 1 : 0;
  const add = i => {
    if (dark[i]) {
      dark[i] = 0;
      queue[end++] = i;
    }
  };
  for (let i = 0; i < n; i++) {
    if (!dark[i]) continue;
    let head = 0,
      left = w,
      top = h,
      right = 0,
      low = 0,
      xs = 0,
      ys = 0;
    end = 0;
    add(i);
    while (head < end) {
      const at = queue[head++],
        y = (at / w) | 0,
        x = at - y * w;
      xs += x;
      ys += y;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      low = Math.max(low, y);
      if (x > 0) add(at - 1);
      if (x < w - 1) add(at + 1);
      if (y > 0) add(at - w);
      if (y < h - 1) add(at + w);
    }
    const a = right - left + 1,
      d = low - top + 1;
    if (
      a < size * 0.005 ||
      d < size * 0.005 ||
      a > size * 0.045 ||
      d > size * 0.045 ||
      a / d < 0.44 ||
      a / d > 2.26 ||
      left === 0 ||
      top === 0 ||
      low === h - 1 ||
      right === w - 1
    )
      continue;
    const fill = end / (a * d);
    if (fill > 0.47) found.push([xs / end + 0.5, ys / end + 0.5, end, fill]);
  }
  return found.sort((a, b) => b[2] * b[3] - a[2] * a[3]).slice(0, 16);
}
/* How well the two striped marks stand where this projection puts them. 0: they do not. */
function stripes(g, w, h, m) {
  const measure = (x, y) => {
    let v = 0;
    for (const p of [-0.7, 0, 0.7])
      for (const r of [-1, 0, 1]) {
        const X = x + p,
          Y = y + r,
          den = X * m[6] + Y * m[7] + 1,
          ix = Math.floor((X * m[0] + Y * m[1] + m[2]) / den),
          iy = Math.floor((X * m[3] + Y * m[4] + m[5]) / den);
        if (ix < 0 || ix >= w || iy < 0 || iy >= h) return NaN;
        v += g[ix + iy * w];
      }
    return v / 9;
  };
  let sum = 0;
  for (const [x, y, code] of form.codes) {
    const a = Array.from(code, (_, i) => measure(x + 4 * i + 2, y + 5)),
      mean = bit => {
        const l = a.filter((_, i) => code[i] === bit);
        return l.reduce((n, v) => n + v, 0) / l.length;
      },
      black = mean('1'),
      white = mean('0');
    if (!(white - black > 65)) return 0;
    if (a.some((v, i) => v < (black + white) / 2 !== (code[i] === '1'))) return 0;
    sum += white - black;
  }
  return sum;
}
function identify(p) {
  const k = Math.min(1, 1850 / Math.max(p.width, p.height)),
    w = Math.round(p.width * k),
    h = Math.round(p.height * k),
    whole = gray(p),
    g = k < 1 ? smaller(whole, p.width, p.height, w, h) : whole;
  for (const cut of [105, 72, 145]) {
    const sq = squares(g, w, h, cut),
      n = sq.length;
    let best = 0,
      chosen = null;
    for (let i = 0; i < n - 3; i++)
      for (let j = i + 1; j < n - 2; j++)
        for (let l = j + 1; l < n - 1; l++)
          for (let z = l + 1; z < n; z++) {
            const pts = [sq[i], sq[j], sq[l], sq[z]],
              cx = pts.reduce((s, q) => s + q[0] / 4, 0),
              cy = pts.reduce((s, q) => s + q[1] / 4, 0);
            pts.sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));
            let area = 0,
              good = true;
            for (let a = 0; a < 4; a++) {
              const [x, y] = pts[a],
                [x2, y2] = pts[(a + 1) % 4],
                [x3, y3] = pts[(a + 2) % 4];
              area += (x * y2 - x2 * y) / 2;
              if ((x2 - x) * (y3 - y2) - (y2 - y) * (x3 - x2) < w * h * 0.09) good = false;
            }
            if (!good || area < w * h * 0.16 || pts.some(q => q[2] < area * 0.00009 || q[2] > area * 0.00148)) continue;
            /* Each of the four ways round, so a page that stands on its head is found too. */
            for (let a = 0; a < 4; a++) {
              const round = pts.slice(a).concat(pts.slice(0, a)),
                m = solve(round),
                score = m ? stripes(g, w, h, m) : 0;
              if (score > best) {
                chosen = round;
                best = score;
              }
            }
          }
    if (chosen) return solve(chosen.map(q => [(q[0] * p.width) / w, (q[1] * p.height) / h]));
  }
  throw new NotTheForm(
    'This was not recognized as the intake form PA-01. Lay the sheet flat in even light, with all four black squares and both striped marks in the picture, and take it from straight above.',
  );
}
/* The form lying flat, S pixels for each point, in red, green and blue. */
export function flat(p) {
  if (Math.max(p.width, p.height) < 900)
    throw new NotTheForm('This picture is too small. Use the original scan, or move closer with the whole page in it.');
  const m = identify(p),
    width = form.page[0] * S,
    height = form.page[1] * S,
    data = new Uint8Array(width * height * 3),
    { data: src, width: sw, height: sh, channels: c } = p,
    one = c === 1 ? 0 : 1;
  for (let j = 0, d = 0; j < height; j++) {
    const y = (j + 0.5) / S,
      a = m[1] * y + m[2],
      b = m[4] * y + m[5],
      e = m[7] * y + 1;
    for (let i = 0; i < width; i++, d += 3) {
      const x = (i + 0.5) / S,
        f = x * m[6] + e,
        px = (x * m[0] + a) / f - 0.5,
        py = (x * m[3] + b) / f - 0.5,
        u = Math.floor(px),
        v = Math.floor(py),
        dx = px - u,
        dy = py - v;
      if (u < 0 || u >= sw - 1 || v < 0 || v >= sh - 1) {
        data[d] = data[d + 1] = data[d + 2] = 255;
        continue;
      }
      const base = (u + v * sw) * c;
      for (let k = 0; k < 3; k++) {
        const z = base + k * one,
          t = z + sw * c;
        data[d + k] = (src[z] * (1 - dx) + src[z + c] * dx) * (1 - dy) + (src[t] * (1 - dx) + src[t + c] * dx) * dy;
      }
    }
  }
  return { data, width, height, channels: 3 };
}
/* One box of the flat form in gray. pad: points more on every side. */
function box(p, [x, y, w, h], pad = 0) {
  const width = Math.round((w + 2 * pad) * S),
    height = Math.round((h + 2 * pad) * S),
    left = Math.round((x - pad) * S),
    top = Math.round((y - pad) * S),
    data = new Uint8Array(width * height).fill(255);
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const X = left + i,
        Y = top + j;
      if (X >= 0 && Y >= 0 && X < p.width && Y < p.height)
        data[j * width + i] =
          p.channels === 1 ? p.data[Y * p.width + X] : bright(p.data, (Y * p.width + X) * p.channels);
    }
  return { data, width, height, channels: 1 };
}
/* Which box of a question is marked. unclear: more than one, or a mark too faint to count. */
export function marksIn(p, f) {
  const scores = Object.entries(f.boxes).map(([k, b]) => {
      const g = box(p, b, -1.9).data,
        light = g.slice().sort()[Math.floor(0.94 * g.length)],
        cut = Math.min(188, Math.max(90, light * 0.76));
      return { k, score: g.reduce((n, v) => n + (v < cut ? 1 : 0), 0) / g.length };
    }),
    picked = scores.filter(a => a.score > 0.063),
    partly = scores.filter(a => a.score > 0.024);
  return {
    value: picked.length === 1 && partly.length === 1 ? picked[0].k : '',
    unclear: partly.length > 1 || picked.length !== partly.length,
  };
}
/* The writing in a box, on white, ready to be read. null: the box is empty. */
export function lineIn(p, f) {
  const { data: g, width: w, height: h } = box(p, f.box),
    hist = new Uint32Array(256);
  for (const v of g) hist[v]++;
  let paper = 255,
    total = 0;
  while (paper > 0 && (total += hist[paper]) < g.length * 0.28) paper--;
  const clean = new Uint8Array(g.length);
  let dark = 0,
    left = w,
    right = -1,
    top = h,
    low = -1;
  for (let i = 0; i < g.length; i++) {
    const x = i % w,
      y = (i / w) | 0;
    if (g[i] < paper * 0.77 && x > 0 && x < w - 1 && y > 0 && y < h - 1) {
      dark++;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      low = Math.max(low, y);
    }
    clean[i] = Math.max(0, Math.min(255, (g[i] - paper + 18) * 1.62 + 255));
  }
  if (dark < 6 || right - left < 1 || low - top < 2) return null;
  left = Math.max(0, left - 3);
  right = Math.min(w - 1, right + 3);
  const width = right - left + 1 + 28,
    height = h + 12,
    data = new Uint8Array(width * height).fill(255);
  for (let j = 0; j < h; j++) data.set(clean.subarray(j * w + left, j * w + right + 1), (j + 6) * width + 14);
  return { data, width, height, channels: 1 };
}
/* A second look at light or thin strokes: each one a pixel wider. */
export function bolder({ data: g, width: w, height: h }) {
  const data = new Uint8Array(g.length);
  for (let i = 0; i < g.length; i++)
    data[i] = Math.min(g[i], g[i - 1] ?? 255, g[i + 1] ?? 255, g[i - w] ?? 255, g[i + w] ?? 255);
  return { data, width: w, height: h, channels: 1 };
}
/* A third look, drawn half as large again. */
export function larger({ data: g, width: w, height: h }, k = 1.45) {
  const width = Math.round(w * k),
    height = Math.round(h * k),
    data = new Uint8Array(width * height);
  for (let j = 0; j < height; j++) {
    const y = Math.max(0, Math.min(h - 1, (j + 0.5) / k - 0.5)),
      v = Math.min(h - 2, Math.floor(y)),
      dy = y - v;
    for (let i = 0; i < width; i++) {
      const x = Math.max(0, Math.min(w - 1, (i + 0.5) / k - 0.5)),
        u = Math.min(w - 2, Math.floor(x)),
        dx = x - u,
        a = v * w + u;
      data[j * width + i] =
        (g[a] * (1 - dx) + g[a + 1] * dx) * (1 - dy) + (g[a + w] * (1 - dx) + g[a + w + 1] * dx) * dy;
    }
  }
  return { data, width, height, channels: 1 };
}
