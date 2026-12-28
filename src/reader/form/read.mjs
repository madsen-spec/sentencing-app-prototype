/* Reads one intake form PA-01: the fields of the PDF where it was filled in on a screen, and otherwise the marks and the writing on the page. It uses two of the engines of the complaint reader, PDFium and Tesseract, and none of its models.
   Nothing is guessed. A box that is empty stays empty, two marks stay a question, and a reading that is not sure says so. A person compares every answer with the page (src/app/form/). */
import { pdfium, tesseract } from '../engines.mjs';
import { NEEDS } from './needs.mjs';
import { NotTheForm, bolder, flat, form, larger, lineIn, marksIn } from './sheet.mjs';

const mute = { print() {}, printErr() {} };
export async function engines({ file, load }) {
  const engine = async name => {
    const [, wasmBinary] = await Promise.all([file(`engines/${name}.mjs`), file(`engines/${name}.wasm`)]);
    return (await load(`engines/${name}.mjs`)).default({ ...mute, wasmBinary });
  };
  const [pages, words, english] = await Promise.all([engine('pdf'), engine('text'), file(NEEDS[4])]),
    text = tesseract(words);
  text.open(english);
  text.variable('classify_enable_learning', '0');
  return { pdf: pdfium(pages), text };
}

const WIDGET = 20,
  RADIO = 3,
  TEXT = 6,
  near = ([x, y, w, h], [left, top, right, bottom]) =>
    Math.max(
      Math.abs(x - left),
      Math.abs(form.page[1] - y - h - bottom),
      Math.abs(x + w - right),
      Math.abs(form.page[1] - y - top),
    ) <= 1.5;
/* The answers in the PDF's own fields. One counts only where its box stands exactly where the form has it. */
function typed(widgets) {
  const out = {};
  for (const f of form.fields) {
    const l = widgets.filter(w => w.name === f.key);
    if (!l.length) continue;
    if (f.kind === 'radio') {
      if (
        l.length !== Object.keys(f.boxes).length ||
        !l.every(w => w.type === RADIO && Object.hasOwn(f.boxes, w.option) && near(f.boxes[w.option], w.rect))
      )
        continue;
      const on = l.filter(w => w.on).map(w => w.option);
      if (on.length < 2) out[f.key] = on[0] || '';
    } else if (l.length === 1 && l[0].type === TEXT && near(f.box, l[0].rect)) out[f.key] = l[0].value;
  }
  return out;
}
export function openPdf(pdf, bytes) {
  const doc = pdf.open(bytes);
  if (!doc) throw new NotTheForm('This PDF could not be opened. It may be damaged or locked with a password.');
  try {
    if (pdf.pages(doc) !== 1)
      throw new NotTheForm('Choose a PDF with one page: one form for one docket. Split a longer file first.');
    const page = pdf.page(doc, 0);
    try {
      const k = 2376 / Math.max(pdf.width(page), pdf.height(page)),
        width = Math.round(pdf.width(page) * k),
        height = Math.round(pdf.height(page) * k);
      return pdf.form(doc, page, WIDGET, (form, widgets) => ({
        /* 1: with what stands in the fields. 16: red, green, blue. */
        picture: {
          data: pdf.render(page, 2, width, height, 0, 0, width, height, 1 | 16, form),
          width,
          height,
          channels: 3,
        },
        typed: typed(widgets),
      }));
    } finally {
      pdf.closePage(page);
    }
  } finally {
    pdf.close(doc);
  }
}

/* ---- the writing ---- */
const ONLY = {
  event: 'ABCDEF',
  integer: '0123456789',
  date: '0123456789/-',
  datetime: '0123456789/: -APM',
  phone: '0123456789-().+ x',
  grade: 'FMUS0123456789-+',
};
function readLine(text, img, kind) {
  const as = mode => {
    text.mode(mode);
    text.variable('tessedit_char_whitelist', ONLY[kind] || '');
    text.image(img.data, img.width, img.height, 1);
    text.resolution(250);
    return {
      value: text
        .text()
        .trim()
        .replace(/\s*[\r\n]+\s*/g, ' '),
      sure: text.confidence(),
    };
  };
  const a = as(kind === 'event' ? 10 : 7);
  if (a.value && a.sure >= 40) return a;
  const b = as(8);
  return b.value && (!a.value || b.sure > a.sure) ? b : a;
}
/* Only the form of a reading counts here, such as a full date. No word list and no law stands behind it. */
function worth(f, a) {
  if (!a.value) return -200;
  const more =
    f.kind === 'date'
      ? /^\d{2}\/\d{2}\/\d{4}$/.test(a.value)
        ? 30
        : -30
      : f.kind === 'grade'
      ? /^[FM]-?[123]$|^[SFMU]$/.test(a.value)
        ? 24
        : 0
      : f.kind === 'cite' && /[%=!?]/.test(a.value)
      ? -20
      : 0;
  return a.sure + more;
}
const bare = s => s.replace(/\s/g, '');
function readBox(text, f, img) {
  const first = readLine(text, img, f.kind),
    check = !first.value || first.sure < 80,
    looks = [first];
  if (check) {
    looks.push(readLine(text, bolder(img), f.kind));
    if (first.value !== looks[1].value || !first.value) looks.push(readLine(text, larger(img), f.kind));
  }
  const best = looks.reduce(
    (a, x) => (bare(x.value) !== bare(a.value) && worth(f, x) > worth(f, a) + 5 ? x : a),
    first,
  );
  return { value: best.value, check, others: [...new Set(looks.map(x => x.value))].filter(v => v && v !== best.value) };
}

/* picture: { data, width, height, channels } of a photo, or pdf: the bytes of a PDF. → the flat page, and for each field its value and where it comes from:
     form    a field of the PDF
     box     a mark in one of the boxes. unclear: more than one, or too faint
     print   read from the page. check: not sure. others: what a second look read
     empty   nothing stands there */
export function readForm({ pdf, text }, { picture, bytes }, step = () => {}) {
  const from = bytes ? openPdf(pdf, bytes) : { picture, typed: {} },
    page = flat(from.picture),
    fields = {},
    lines = [];
  for (const f of form.fields) {
    const has = Object.hasOwn(from.typed, f.key),
      own = from.typed[f.key];
    if (f.kind === 'radio') {
      const m = marksIn(page, f),
        unclear = m.unclear || (has && own !== m.value);
      fields[f.key] = {
        value: unclear ? '' : has ? own : m.value,
        from: has ? 'form' : 'box',
        ...(unclear && { unclear }),
      };
      continue;
    }
    const img = lineIn(page, f);
    if (has && (own !== '' || !img))
      fields[f.key] = { value: own, from: 'form', ...(own !== '' && !img && { check: true }) };
    else if (img) lines.push([f, img]);
    else fields[f.key] = { value: '', from: 'empty' };
  }
  lines.forEach(([f, img], i) => {
    step(i + 1, lines.length);
    const { value, check, others } = readBox(text, f, img);
    fields[f.key] = { value, from: 'print', ...(check && { check }), ...(others.length && { others }) };
  });
  return {
    page,
    fields,
    kind: lines.length
      ? Object.keys(from.typed).length
        ? 'mixed'
        : 'picture'
      : Object.keys(from.typed).length
      ? 'pdf'
      : 'picture',
  };
}
