/* The words of a finished PDF, page by page, read from the file itself. The app's reports are written with embedded fonts, so each letter stands there as the number of a glyph, and each font has a table from glyphs to letters. */
import zlib from 'node:zlib';
export function pdfText(buffer) {
  const raw = Buffer.from(buffer).toString('latin1'),
    objects = new Map();
  for (const m of raw.matchAll(/(\d+) 0 obj([\s\S]*?)endobj/g)) objects.set(+m[1], m[2]);
  const stream = n => {
    const o = objects.get(n) || '',
      at = o.search(/stream\r?\n/);
    if (at < 0) return '';
    const head = o.slice(0, at),
      from = o.indexOf('\n', at) + 1,
      data = o.slice(from, from + +/\/Length (\d+)/.exec(head)[1]);
    return /FlateDecode/.test(head) ? zlib.inflateSync(Buffer.from(data, 'latin1')).toString('latin1') : data;
  };
  const fonts = new Map();
  for (const [n, o] of objects) {
    const to = /\/ToUnicode (\d+) 0 R/.exec(o);
    if (!to) continue;
    const table = new Map();
    for (const block of stream(+to[1]).matchAll(/beginbfchar([\s\S]*?)endbfchar/g))
      for (const [, a, b] of block[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g))
        table.set(parseInt(a, 16), String.fromCharCode(...b.match(/.{4}/g).map(x => parseInt(x, 16))));
    fonts.set(n, table);
  }
  const names = new Map();
  for (const o of objects.values())
    for (const [, k, n] of o.matchAll(/\/(F\d+) (\d+) 0 R/g)) if (fonts.has(+n)) names.set(k, fonts.get(+n));
  return [...objects.values()]
    .filter(o => /\/Type \/Page\b(?!s)/.test(o))
    .map(o => {
      let table = null;
      return [...stream(+/\/Contents (\d+) 0 R/.exec(o)[1]).matchAll(/\/(F\d+) [\d.]+ Tf|<([0-9a-fA-F]+)> Tj/g)]
        .flatMap(([, font, hex]) => {
          if (font) table = names.get(font);
          return font || !table ? [] : [hex.match(/.{4}/g).map(x => table.get(parseInt(x, 16)) ?? '?').join('')];
        })
        .join('\n')
        .replace(/\u00a0/g, ' ')
        .replace(/[\u2060\u200b]/g, '');
    });
}
