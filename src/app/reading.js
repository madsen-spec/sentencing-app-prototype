/* A report as a page that can be read on a screen or aloud: the same words as the PDF in the same order, with its headings, lists and tables, in one column. report.js keeps the tree while it draws (doc.reading), so the two cannot say different things.
   screens/Reading.jsx shows it in the app. page() makes a whole web page of it, for the example files and the tests. There is no screen here. */

/* What a text is made of: plain words and citations with their address. The longest citation wins, so “42 Pa.C.S. § 9714(a)” is not cut at “§ 9714”. links: [[citation, address], …] */
export function parts(text, links = []) {
  const flat = text.replace(/\u00a0/g, ' '),
    hits = [];
  for (const [cite, url] of links) {
    for (let i = flat.indexOf(cite); i >= 0; i = flat.indexOf(cite, i + cite.length)) {
      const end = i + cite.length;
      if (/[\w(.]/.test(flat[end] || '') && !/^\.(?:\s|$)/.test(flat.slice(end))) continue;
      if (!hits.some(h => i < h.end && h.at < end)) hits.push({ at: i, end, url });
    }
  }
  hits.sort((a, b) => a.at - b.at);
  const out = [];
  let from = 0;
  for (const h of hits) {
    if (h.at > from) out.push(text.slice(from, h.at));
    out.push({ text: text.slice(h.at, h.end), url: h.url });
    from = h.end;
  }
  if (from < text.length) out.push(text.slice(from));
  return out;
}
/* Every citation of a case with its address, the longest first. x: any part of the case view. */
export function linksOf(x) {
  const all = new Map(),
    seen = new Set();
  const walk = v => {
    if (!v || typeof v !== 'object' || seen.has(v)) return;
    seen.add(v);
    if (typeof v.cite === 'string' && v.cite && /^https:\/\//.test(v.url || '')) {
      const cite = v.cite.replace(/\u00a0/g, ' ');
      if (!all.has(cite)) all.set(cite, v.url);
    }
    for (const k of Array.isArray(v) ? v : Object.values(v)) walk(k);
  };
  walk(x);
  return [...all].sort((a, b) => b[0].length - a[0].length);
}

/* The headings that a link in the report leads to: words → address on the page. The first part of a name is the one that is meant, as in the PDF. */
export function placesOf(nodes) {
  const out = new Map(),
    heads = new Set();
  const walk = l =>
    l.forEach(n => {
      if (n.tag === 'h2' && n.text) heads.add(n.text);
      if (n.tag === 'a') out.set(n.to, n.to.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
      walk(n.kids || []);
    });
  walk(nodes);
  for (const s of out.keys()) if (!heads.has(s)) out.delete(s);
  return out;
}

/* On a narrow page the cells of a row stand one below the other, far from the head of their table. So each cell with a figure has the name of its column (of), and the page writes it in front of the figure there. A name in the head that every reader so meets again beside the figures is not shown twice (named). The words of the report stay as they are.
   A name is given only where it is sure: the table names two columns or more, and the cells of the row fill its columns. A row without a name of its own holds a note, and a cell over more than two columns holds a sentence. */
const wordsOf = n => [n.text, ...(n.kids || []).map(wordsOf)].filter(Boolean).join(' '),
  wide = n => n.cols || 1,
  widthOf = row => row.kids.reduce((n, k) => n + wide(k), 0),
  lower = t => t.charAt(0).toLowerCase() + t.slice(1);
function named(table) {
  const [head, ...rows] = table.kids;
  if (!head.head) return table;
  const names = [],
    seen = new Set();
  let at = 0;
  head.kids.forEach((k, i) => {
    if (i && k.tag === 'th' && wide(k) === 1) names[at] = k.name || wordsOf(k);
    at += wide(k);
  });
  if (names.filter(Boolean).length < 2) return table;
  /* How many rows a cell from above still takes in each column. */
  const down = Array(at).fill(0),
    kids = rows.map(row => {
      const own = row.kids.some(k => k.tag === 'th'),
        fits = widthOf(row) + down.filter(Boolean).length === at,
        taken = down.map(Boolean);
      let col = 0;
      const cells = row.kids.map(k => {
        while (taken[col]) col++;
        const from = col;
        col += wide(k);
        for (let i = from; i < col; i++) down[i] = (k.rows || 1) + (down[i] || 0);
        const of = names.slice(from, col).filter(Boolean);
        if (k.tag !== 'td' || !own || !fits || of.length !== wide(k) || of.length > 2) return k;
        of.forEach((_, i) => seen.add(from + i));
        /* One figure over the rows for concurrent and for consecutive sentences is the same for both. */
        return { ...k, of: of.map((t, i) => (i ? lower(t) : t)).join(' and ') + (k.rows > 1 ? ', either way' : '') };
      });
      down.forEach((n, i) => (down[i] = Math.max(0, n - 1)));
      return { ...row, kids: cells };
    });
  at = 0;
  const top = head.kids.map(k => {
    const same = names[at] && seen.has(at) && wordsOf(k) === names[at];
    at += wide(k);
    return same ? { ...k, named: true } : k;
  });
  return {
    ...table,
    kids: [{ ...head, kids: top, named: top.every(k => k.named || !wordsOf(k)) }, ...kids],
  };
}
/* One sentence between two rows, as in the client summary, ends a table. The rows after it would then stand under no head at all, so here they go on in the same table, with the sentence in a row of its own. */
function joined(nodes) {
  const out = [];
  nodes.forEach(n => {
    const [table, note] = out.slice(-2);
    if (
      n.tag === 'table' &&
      !n.kids[0].head &&
      note &&
      note.tag === 'p' &&
      table.tag === 'table' &&
      table.kids[0].head &&
      widthOf(table.kids[0]) === widthOf(n.kids[0])
    ) {
      const cols = widthOf(n.kids[0]);
      out.splice(-2, 2, {
        ...table,
        kids: [...table.kids, { tag: 'tr', kids: [{ tag: 'td', cols, kids: [note] }] }, ...n.kids],
      });
    } else out.push(n);
  });
  return out;
}
/* The report as it stands on a page: nodes of doc.reading, or a part of them. */
export const paged = nodes =>
  Object.assign(
    joined(nodes).map(n => (n.tag === 'table' ? named(n) : n)),
    { links: nodes.links, title: nodes.title },
  );

/* What the words of a node look like: in small type, in bold, or not seen because every figure under them has them too. */
export const classOf = n => ['soft', 'bold', 'named'].find(k => n[k]);
const safe = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function html(node, links, places, used = new Set()) {
  /* A picture stands here as its words. */
  const n = node.tag === 'figure' ? { ...node, tag: 'p', soft: true } : node,
    to = n.tag === 'a' && places.get(n.to),
    here = n.tag === 'h2' && !used.has(n.text) && places.get(n.text);
  if (here) used.add(n.text);
  const inside =
      parts(n.text || '', links)
        .map(p => (typeof p === 'string' ? safe(p) : `<a href="${safe(p.url)}">${safe(p.text)}</a>`))
        .join('') + (n.kids || []).map(k => html(k, links, places, used)).join(' '),
    more = [
      to && ` href="#${to}"`,
      to && namesIt(n) && ` aria-label="${safe(n.say)}"`,
      here && ` id="${here}"`,
      n.tag === 'th' && ` scope="${n.scope === 'col' ? 'col' : 'row'}"`,
      n.cols > 1 && ` colspan="${n.cols}"`,
      n.rows > 1 && ` rowspan="${n.rows}"`,
      n.of && ` data-of="${safe(n.of)}"`,
      classOf(n) && ` class="${classOf(n)}"`,
    ]
      .filter(Boolean)
      .join('');
  return `<${n.tag}${more}>${inside}</${n.tag}>${/^(?:h\d|p|ul|table|tr|li)$/.test(n.tag) ? '\n' : ''}`;
}
/* A name for a link that says more than the words that are seen. It has to hold those words, so that someone who speaks to the screen can say what stands there. */
export const namesIt = n => n.say && n.say.includes(n.text);
const STYLE = `:root{color-scheme:light dark}
body{margin:0;font:1.0625rem/1.5 "Public Sans",system-ui,sans-serif}
main{max-width:46rem;margin:0 auto;padding:1.25rem 1rem 3rem}
h1{font-size:1.6rem;line-height:1.2;margin:.6em 0 .4em}
h2{font-size:1.25rem;line-height:1.25;margin:1.7em 0 .4em}
h3{font-size:1.05rem;margin:1.2em 0 .2em}
p{margin:.4em 0}
ul{padding-left:1.2em}
li p{display:inline}
table{border-collapse:collapse;width:100%;margin:.6em 0}
th,td{text-align:left;vertical-align:top;padding:.45em .7em .45em 0;border-top:1px solid #8886;font-weight:400}
th[scope=col]{font-size:.9em}
td p{white-space:pre-line}
td p:first-child,b,.bold{font-weight:600}
td .soft:first-child{font-weight:400}
.soft{font-size:.92em;opacity:.85}
@media (max-width:38rem){table,tr,th,td{display:block;border:0;padding:0}tr{border-top:1px solid #8886;padding:.5em 0}td{padding-left:1em}.named{display:none}td[data-of]::before{content:attr(data-of) ": ";opacity:.85}td[data-of]>p:first-child{display:inline}}`;
function wholeOf(nodes) {
  const places = placesOf(nodes),
    used = new Set();
  return paged(nodes)
    .map(n => html(n, nodes.links, places, used))
    .join('');
}
/* nodes: doc.reading of a report. */
export const page = (nodes, { title = nodes.title } = {}) =>
  `<!doctype html>
<html lang="en-US">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${safe(title)}</title>
<style>${STYLE}</style>
</head>
<body>
<main>
${wholeOf(nodes)}</main>
</body>
</html>
`;
/* What stands on the first page of a report, for the preview: its opening with the first part, and the parts after that. A list or a table that runs on is cut where the page ends. */
const pageOf = n => Math.min(...(n.marks || []).map(m => m[0]), ...(n.kids || []).map(pageOf), Infinity);
export function firstPage(nodes) {
  const cut = l =>
      l
        .filter(n => pageOf(n) === 1)
        .map(n => (n.tag === 'ul' || n.tag === 'table' ? { ...n, kids: cut(n.kids || []) } : n)),
    page = cut(nodes),
    heads = page.flatMap((n, i) => (n.tag === 'h2' ? [i] : [])),
    at = heads[1] || page.length,
    part = l => Object.assign(l, { links: nodes.links, title: nodes.title });
  return { opening: part(page.slice(0, at)), rest: part(page.slice(at)), heads: heads.slice(1).map(i => page[i].text) };
}
