// The three native engines the reader calls, run as WebAssembly in the same thread.
// Every call is synchronous, so the unmodified Python code can use them as it does on a computer.

const fail = message => {
  throw new Error(message);
};

export function onnx(mod) {
  if (mod._OrtInit(1, 3) !== 0) fail('recognition engine did not start');
  const P = mod.PTR_SIZE;
  const heap = () => {
    mod.getValue(0, 'i8');
    return mod.HEAPU8;
  };
  const lastError = what => {
    const s = mod.stackSave();
    try {
      const p = mod.stackAlloc(2 * P);
      mod._OrtGetLastError(p, p + P);
      const m = Number(mod.getValue(p + P, '*'));
      fail(what + ': ' + (m ? mod.UTF8ToString(m) : 'unknown'));
    } finally {
      mod.stackRestore(s);
    }
  };
  const text = value => {
    const n = mod.lengthBytesUTF8(value) + 1,
      p = mod._malloc(n);
    mod.stringToUTF8(value, p, n);
    return p;
  };
  const sessions = new Map();
  let serial = 0;
  return {
    create(bytes) {
      const p = mod._malloc(bytes.length);
      if (!p) fail('not enough memory for a recognition model');
      heap().set(bytes, p);
      const tag = text('');
      const options = mod._OrtCreateSessionOptions(99, true, true, 0, false, 0, tag, 3, 0, 0);
      if (!options) lastError('options');
      const handle = mod._OrtCreateSession(p, bytes.length, options);
      mod._OrtReleaseSessionOptions(options);
      mod._free(p);
      mod._free(tag);
      if (!handle || typeof handle !== 'number') lastError('session');
      const s = mod.stackSave();
      const meta = [];
      let inputs;
      try {
        const c = mod.stackAlloc(2 * P);
        if (mod._OrtGetInputOutputCount(handle, c, c + P)) lastError('count');
        inputs = Number(mod.getValue(c, 'i32'));
        const total = inputs + Number(mod.getValue(c + P, 'i32'));
        for (let i = 0; i < total; i++) {
          const at = mod.stackAlloc(2 * P);
          if (mod._OrtGetInputOutputMetadata(handle, i, at, at + P)) lastError('metadata');
          const name = Number(mod.getValue(at, '*')),
            m = Number(mod.getValue(at + P, '*'));
          const n = Number(mod.getValue(m + 4, 'i32')),
            dims = [];
          for (let k = 0; k < n; k++) {
            const symbol = Number(mod.getValue(m + 8 + k * P, '*'));
            dims.push(symbol ? mod.UTF8ToString(symbol) : Number(mod.getValue(m + 8 + (k + n) * P, '*')));
          }
          mod._OrtFree(m);
          meta.push({ namePointer: name, name: mod.UTF8ToString(name), dims });
        }
      } finally {
        mod.stackRestore(s);
      }
      const id = ++serial;
      sessions.set(id, { handle, inputs: meta.slice(0, inputs), outputs: meta.slice(inputs) });
      return id;
    },
    describe(id) {
      const s = sessions.get(id);
      return JSON.stringify({ inputs: s.inputs, outputs: s.outputs });
    },
    // One float32 input and one float32 output is all the reader's models have.
    run(id, bytes, dims) {
      const s = sessions.get(id);
      const data = mod._malloc(bytes.length);
      if (!data) fail('not enough memory to read this line');
      heap().set(bytes, data);
      const stack = mod.stackSave();
      let input = 0,
        output = 0;
      try {
        const d = mod.stackAlloc(dims.length * P);
        dims.forEach((v, i) => mod.setValue(d + i * P, v, 'i32'));
        input = mod._OrtCreateTensor(1, data, bytes.length, d, dims.length, 1);
        if (!input) lastError('input');
        const names = mod.stackAlloc(P),
          values = mod.stackAlloc(P),
          outNames = mod.stackAlloc(P),
          outValues = mod.stackAlloc(P);
        mod.setValue(names, s.inputs[0].namePointer, '*');
        mod.setValue(values, input, '*');
        mod.setValue(outNames, s.outputs[0].namePointer, '*');
        mod.setValue(outValues, 0, '*');
        const code = mod._OrtRun(s.handle, names, values, 1, outNames, 1, outValues, 0);
        if (code !== 0) lastError('run');
        output = Number(mod.getValue(outValues, '*'));
        const t = mod.stackAlloc(4 * P);
        if (mod._OrtGetTensorData(output, t, t + P, t + 2 * P, t + 3 * P)) lastError('output');
        if (Number(mod.getValue(t, 'i32')) !== 1) fail('unexpected output type');
        const at = Number(mod.getValue(t + P, '*')),
          dp = Number(mod.getValue(t + 2 * P, '*')),
          n = Number(mod.getValue(t + 3 * P, 'i32'));
        const shape = [];
        for (let i = 0; i < n; i++) shape.push(Number(mod.getValue(dp + i * P, 'i32')));
        mod._OrtFree(dp);
        const size = shape.reduce((a, b) => a * b, 1) * 4;
        return { shape, data: heap().slice(at, at + size) };
      } finally {
        mod.stackRestore(stack);
        if (output) mod._OrtReleaseTensor(output);
        if (input) mod._OrtReleaseTensor(input);
        mod._free(data);
      }
    },
    close(id) {
      const s = sessions.get(id);
      if (s) {
        mod._OrtReleaseSession(s.handle);
        sessions.delete(id);
      }
    },
    size: () => heap().length,
  };
}

/* Tesseract 5.5.4 through its own C interface. */
export function tesseract(mod) {
  let api = 0;
  const heap = () => mod.HEAPU8;
  const text = value => {
    const n = mod.lengthBytesUTF8(value) + 1,
      p = mod._malloc(n);
    mod.stringToUTF8(value, p, n);
    return p;
  };
  const words = p => {
    if (!p) fail('text engine gave no answer');
    const s = mod.UTF8ToString(p);
    mod._TessDeleteText(p);
    return s;
  };
  return {
    open(data) {
      const p = mod._malloc(data.length);
      if (!p) fail('not enough memory for the text engine');
      heap().set(data, p);
      api = mod._TessBaseAPICreate();
      const language = text('eng'),
        code = mod._TessBaseAPIInit5(api, p, data.length, language, 1, 0, 0, 0, 0, 0, 0);
      mod._free(language);
      mod._free(p);
      if (code) fail('text engine did not start');
    },
    version: () => mod.UTF8ToString(mod._TessVersion()),
    mode: n => mod._TessBaseAPISetPageSegMode(api, n),
    variable(name, value) {
      const a = text(name),
        b = text(value),
        done = mod._TessBaseAPISetVariable(api, a, b);
      mod._free(a);
      mod._free(b);
      return done;
    },
    image(bytes, width, height, channels) {
      const p = mod._malloc(bytes.length);
      if (!p) fail('not enough memory for this image');
      heap().set(bytes, p);
      mod._TessBaseAPISetImage(api, p, width, height, channels, width * channels);
      mod._free(p); // the engine keeps a copy of its own
    },
    resolution: n => mod._TessBaseAPISetSourceResolution(api, n),
    text: () => words(mod._TessBaseAPIGetUTF8Text(api)),
    confidence: () => mod._TessBaseAPIMeanTextConf(api),
    table: page => words(mod._TessBaseAPIGetTsvText(api, page)),
    clear: () => mod._TessBaseAPIClear(api),
    forget: () => mod._TessBaseAPIClearAdaptiveClassifier(api),
    end() {
      if (!api) return;
      mod._TessBaseAPIEnd(api);
      mod._TessBaseAPIDelete(api);
      api = 0;
    },
    size: () => heap().length,
  };
}

export function pdfium(mod) {
  const view = () => new DataView(mod.HEAPU8.buffer);
  const config = mod._malloc(24);
  mod.HEAPU8.fill(0, config, config + 24);
  view().setInt32(config, 2, true);
  mod._FPDF_InitLibraryWithConfig(config);
  mod._free(config);
  const scratch = mod._malloc(64);
  const floats = n => {
    const v = view();
    return Array.from({ length: n }, (_, i) => v.getFloat32(scratch + i * 4, true));
  };
  const doubles = n => {
    const v = view();
    return Array.from({ length: n }, (_, i) => v.getFloat64(scratch + i * 8, true));
  };
  const documents = new Map();
  return {
    open(bytes) {
      const p = mod._malloc(bytes.length);
      if (!p) fail('not enough memory for this PDF');
      mod.HEAPU8.set(bytes, p);
      const doc = mod._FPDF_LoadMemDocument64(p, bytes.length, 0);
      if (!doc) {
        mod._free(p);
        return 0;
      }
      documents.set(doc, p);
      return doc;
    },
    close(doc) {
      if (documents.has(doc)) {
        mod._FPDF_CloseDocument(doc);
        mod._free(documents.get(doc));
        documents.delete(doc);
      }
    },
    lastError: () => mod._FPDF_GetLastError(),
    pages: doc => mod._FPDF_GetPageCount(doc),
    page: (doc, n) => mod._FPDF_LoadPage(doc, n),
    closePage: page => mod._FPDF_ClosePage(page),
    width: page => mod._FPDF_GetPageWidthF(page),
    height: page => mod._FPDF_GetPageHeightF(page),
    rotation: page => mod._FPDFPage_GetRotation(page),
    // FS_RECTF is left, top, right, bottom
    bbox(page) {
      return mod._FPDF_GetPageBoundingBox(page, scratch) ? floats(4) : null;
    },
    text: page => mod._FPDFText_LoadPage(page),
    closeText: t => mod._FPDFText_ClosePage(t),
    count: t => mod._FPDFText_CountChars(t),
    unicode: (t, i) => mod._FPDFText_GetUnicode(t, i) >>> 0,
    generated: (t, i) => mod._FPDFText_IsGenerated(t, i),
    textObject: (t, i) => mod._FPDFText_GetTextObject(t, i) >>> 0,
    // left, right, bottom, top
    charBox: (t, i) =>
      mod._FPDFText_GetCharBox(t, i, scratch, scratch + 8, scratch + 16, scratch + 24) ? doubles(4) : null,
    looseBox: (t, i) => (mod._FPDFText_GetLooseCharBox(t, i, scratch) ? floats(4) : null),
    bounded(t, left, top, right, bottom) {
      const n = mod._FPDFText_GetBoundedText(t, left, top, right, bottom, 0, 0);
      if (n <= 0) return new Uint8Array(0);
      const p = mod._malloc(n * 2);
      if (!p) fail('not enough memory for this page');
      mod._FPDFText_GetBoundedText(t, left, top, right, bottom, p, n);
      const out = mod.HEAPU8.slice(p, p + n * 2);
      mod._free(p);
      return out;
    },
    objects: (owner, inForm) => (inForm ? mod._FPDFFormObj_CountObjects(owner) : mod._FPDFPage_CountObjects(owner)),
    object: (owner, inForm, i) => (inForm ? mod._FPDFFormObj_GetObject(owner, i) : mod._FPDFPage_GetObject(owner, i)),
    objectType: o => mod._FPDFPageObj_GetType(o),
    // left, bottom, right, top
    objectBounds: o =>
      mod._FPDFPageObj_GetBounds(o, scratch, scratch + 4, scratch + 8, scratch + 12) ? floats(4) : null,
    /* What was drawn on a page. Every line and every shape of a path stands for itself, so it does not matter how a program put them together.
       → { marks: [[left, bottom, right, top, kind, count]], boxes, full }. kind: 1 a straight line, 0 ink (curves, many short parts), 2 ink that a program put on top, 3 a closed shape, 4 a bar as thin as a line. boxes: the small boxes of a form. full: there was more than fits. */
    drawn(page) {
      const marks = [],
        boxes = [],
        outlines = [],
        MOST = 20000,
        times = (a, b) => [
          a[0] * b[0] + a[1] * b[2],
          a[0] * b[1] + a[1] * b[3],
          a[2] * b[0] + a[3] * b[2],
          a[2] * b[1] + a[3] * b[3],
          a[4] * b[0] + a[5] * b[2] + b[4],
          a[4] * b[1] + a[5] * b[3] + b[5],
        ],
        at = ([x, y], m) => [x * m[0] + y * m[2] + m[4], x * m[1] + y * m[3] + m[5]],
        put = (l, kind) => {
          const x = l.map(p => p[0]),
            y = l.map(p => p[1]);
          marks.push([Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y), kind]);
        },
        /* Fully transparent: nobody sees it. A white stroke stays: it can hide what is read under it. */
        shows = (o, fill) =>
          !(fill ? mod._FPDFPageObj_GetFillColor : mod._FPDFPageObj_GetStrokeColor)(
            o,
            scratch,
            scratch + 4,
            scratch + 8,
            scratch + 12,
          ) || view().getUint32(scratch + 12, true) > 0,
        /* A pen that is wider under pressure is saved as the outline of its stroke. That covers little of its place, and a label with round corners fills it. */
        area = l => Math.abs(l.reduce((n, [x, y], i) => n + x * l.at(i - 1)[1] - y * l.at(i - 1)[0], 0)) / 2,
        stroke = (l, w, h) => l.length > 10 && Math.max(w, h) > 5 && w < 80 && h < 40 && area(l) < w * h * 0.6,
        flat = (a, b) => Math.abs(a[0] - b[0]) < 0.1 || Math.abs(a[1] - b[1]) < 0.1,
        shape = (l, curves, closed, fill) => {
          const [w, h] = [0, 1].map(k => Math.max(...l.map(p => p[k])) - Math.min(...l.map(p => p[k]))),
            back = closed || (l.length > 3 && Math.hypot(l[0][0] - l.at(-1)[0], l[0][1] - l.at(-1)[1]) < 0.5);
          if (fill) {
            /* A bar that is as thin as a line, and the flat outline of a pen. */
            if (h < 3 && w > 4) put(l, 4);
            else if (curves && h < 20 && w > 8 * h) put(l, 0);
            else if (stroke(l, w, h)) outlines.push(l);
            return;
          }
          const lines = l.slice(1).flatMap((p, i) => (l[i].next || p.curve ? [] : [[l[i], p]]));
          if (closed && l.length > 2) lines.push([l.at(-1), l[0]]);
          const plain = lines.filter(([a, b]) => flat(a, b)),
            long = plain.some(([a, b]) => Math.hypot(a[0] - b[0], a[1] - b[1]) > 18);
          if (back && !curves && w < 18 && h < 18 && plain.length === lines.length)
            boxes.push(
              [0, 1].map(k => Math.min(...l.map(p => p[k]))).concat([0, 1].map(k => Math.max(...l.map(p => p[k])))),
            );
          if (
            curves
              ? !long && !(l.length === 4 && w < 14 && h < 14) && !(back && h > 80)
              : lines.length > 5 &&
                /* A slow hand gives points so close that each step is level. */
                (plain.length * 2 < lines.length ||
                  (!back && lines.every(([a, b]) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 6)))
          )
            put(l, back ? 3 : 0);
          else lines.forEach(p => put(p, 1));
        },
        look = (owner, inForm, m, deep) => {
          const n = inForm ? mod._FPDFFormObj_CountObjects(owner) : mod._FPDFPage_CountObjects(owner);
          for (let i = 0; i < n && marks.length < MOST; i++) {
            const o = inForm ? mod._FPDFFormObj_GetObject(owner, i) : mod._FPDFPage_GetObject(owner, i),
              type = o ? mod._FPDFPageObj_GetType(o) : 0;
            if (type === 5 && deep < 6)
              look(o, true, mod._FPDFPageObj_GetMatrix(o, scratch) ? times(floats(6), m) : m, deep + 1);
            if (type !== 2 || !mod._FPDFPath_GetDrawMode(o, scratch, scratch + 4)) continue;
            const stroke = view().getInt32(scratch + 4, true),
              parts = Math.min(mod._FPDFPath_CountSegments(o), 2000);
            if (parts < 2 || !shows(o, !stroke)) continue;
            const own = mod._FPDFPageObj_GetMatrix(o, scratch) ? times(floats(6), m) : m;
            let l = [],
              curves = 0,
              closed = false;
            const end = () => {
              if (l.length > 1) shape(l, curves, closed, !stroke);
              [l, curves, closed] = [[], 0, false];
            };
            for (let k = 0; k < parts; k++) {
              const s = mod._FPDFPath_GetPathSegment(o, k),
                type = mod._FPDFPathSegment_GetType(s);
              if (type === 2) end();
              mod._FPDFPathSegment_GetPoint(s, scratch, scratch + 4);
              const p = at(floats(2), own);
              if (type === 1) (p.curve = true), curves++;
              l.push(p);
              if (mod._FPDFPathSegment_GetClose(s)) closed = true;
            }
            end();
          }
        };
      look(page, false, [1, 0, 0, 1, 0, 0], 0);
      /* Many of them are the letters of a page whose print was saved as shapes. */
      if (outlines.length <= 40) outlines.forEach(l => put(l, 0));
      for (let i = 0, n = mod._FPDFPage_GetAnnotCount(page); i < n && marks.length < MOST; i++) {
        const note = mod._FPDFPage_GetAnnot(page, i);
        if (!note) continue;
        const type = mod._FPDFAnnot_GetSubtype(note);
        /* 1 a note, 3 free text, 4 line, 5 square, 6 circle, 7 polygon, 8 many lines, 12 strike, 13 stamp, 14 caret, 15 ink. Not what is hidden (2) or not shown (32). */
        if ([1, 3, 4, 5, 6, 7, 8, 12, 13, 14, 15].includes(type) && !(mod._FPDFAnnot_GetFlags(note) & 34)) {
          const strokes = type === 15 ? mod._FPDFAnnot_GetInkListCount(note) : 0;
          for (let k = 0; k < strokes; k++) {
            const m = mod._FPDFAnnot_GetInkListPath(note, k, 0, 0),
              p = m && mod._malloc(m * 8);
            if (!p) continue;
            mod._FPDFAnnot_GetInkListPath(note, k, p, m);
            put(
              Array.from({ length: m }, (_, i) => [0, 4].map(d => view().getFloat32(p + i * 8 + d, true))),
              2,
            );
            mod._free(p);
          }
          if (!strokes && mod._FPDFAnnot_GetRect(note, scratch)) {
            const [l, t, r, b] = floats(4);
            put(
              [
                [l, t],
                [r, b],
              ],
              2,
            );
          }
        }
        mod._FPDFPage_CloseAnnot(note);
      }
      return { marks, boxes, full: marks.length >= MOST };
    },
    render(page, format, width, height, x, y, sourceWidth, sourceHeight, flags, form = 0) {
      const channels = format === 1 ? 1 : 3,
        stride = width * channels;
      const p = mod._malloc(stride * height);
      if (!p) fail('not enough memory for this page');
      const bitmap = mod._FPDFBitmap_CreateEx(width, height, format, p, stride);
      if (!bitmap) {
        mod._free(p);
        fail('not enough memory for this page');
      }
      try {
        mod._FPDFBitmap_FillRect(bitmap, 0, 0, width, height, 0xffffffff | 0);
        mod._FPDF_RenderPageBitmap(bitmap, page, x, y, sourceWidth, sourceHeight, 0, flags);
        if (form) mod._FPDF_FFLDraw(form, bitmap, page, x, y, sourceWidth, sourceHeight, 0, flags);
        return mod.HEAPU8.slice(p, p + stride * height);
      } finally {
        mod._FPDFBitmap_Destroy(bitmap);
        mod._free(p);
      }
    },
    /* A page with a form on it. read(form, widgets): what to do while the form is open. form goes to render(), which then draws what stands in the fields. widgets: { name, type, value, option, on, rect }, as they were filled in; rect is left, top, right, bottom from the bottom of the page. */
    form(doc, page, kind, read) {
      const callbacks = mod._malloc(256);
      mod.HEAPU8.fill(0, callbacks, callbacks + 256);
      view().setInt32(callbacks, 1, true);
      const form = mod._FPDFDOC_InitFormFillEnvironment(doc, callbacks),
        widgets = [];
      const words = ask => {
        const n = ask(0, 0);
        if (n <= 2) return '';
        const p = mod._malloc(n);
        ask(p, n);
        const s = new TextDecoder('utf-16le').decode(mod.HEAPU8.slice(p, p + n - 2));
        mod._free(p);
        return s;
      };
      try {
        if (form) mod._FORM_OnAfterLoadPage(page, form);
        for (let i = 0, n = form ? mod._FPDFPage_GetAnnotCount(page) : 0; i < n; i++) {
          const a = mod._FPDFPage_GetAnnot(page, i);
          if (a && mod._FPDFAnnot_GetSubtype(a) === kind && mod._FPDFAnnot_GetRect(a, scratch))
            widgets.push({
              rect: floats(4),
              type: mod._FPDFAnnot_GetFormFieldType(form, a),
              name: words((p, l) => mod._FPDFAnnot_GetFormFieldName(form, a, p, l)),
              value: words((p, l) => mod._FPDFAnnot_GetFormFieldValue(form, a, p, l)),
              option: words((p, l) => mod._FPDFAnnot_GetFormFieldExportValue(form, a, p, l)),
              on: !!mod._FPDFAnnot_IsChecked(form, a),
            });
          if (a) mod._FPDFPage_CloseAnnot(a);
        }
        return read(form, widgets);
      } finally {
        if (form) {
          mod._FORM_OnBeforeClosePage(page, form);
          mod._FPDFDOC_ExitFormFillEnvironment(form);
        }
        mod._free(callbacks);
      }
    },
    size: () => mod.HEAPU8.length,
  };
}
