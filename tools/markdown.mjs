/* Just enough Markdown for the review pages: headings with {#ids}, lists, tables, code blocks, pictures, links, bold and code. One text makes both the web page and the file a reviewer can be handed, so the two cannot differ. */
export const esc = s =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/* Words from the rules and the listing, made safe to sit inside Markdown. */
export const safe = s =>
  String(s ?? '')
    .replace(/[\u2060\u200b]/g, '')
    .replace(/\u2011/g, '-')
    .replace(/\u00a0/g, ' ')
    .replace(/[\\*`|[\]]/g, '\\$&')
    .replace(/\s*\n\s*/g, ' ');
export const link = (text, url) =>
  url ? `[${safe(text)}](${url.replace(/\(/g, '%28').replace(/\)/g, '%29')})` : safe(text);
/* A backslash keeps the next mark as printed. Those marks are set aside first and put back last. */
const inline = s => {
  const kept = [];
  return esc(s.replace(/\\([\\*`|[\]])/g, (_, c) => `\u0001${kept.push(c) - 1}\u0002`))
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img src="$2" alt="$1" loading="lazy">')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/(§§?) (?=\S)/g, '$1&nbsp;')
    .replace(/\b(Rule|No\.) (?=\d)/g, '$1&nbsp;')
    .replace(/(\d) (?=(g|kg|mg)\b)/g, '$1&nbsp;')
    .replace(/\u0001(\d+)\u0002/g, (_, n) => esc(kept[n]));
};
const slug = s =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
const PICTURE = /!\[[^\]]*\]\([^)\s]+\)/g;
const cells = l =>
  l
    .trim()
    .replace(/^\||\|$/g, '')
    .split(/(?<!\\)\|/)
    .map(x => x.trim());
export function html(md) {
  const lines = md.split('\n'),
    out = [],
    named = [...md.matchAll(/^#{1,5} .+ \{#([\w-]+)\}$/gm)].map(m => m[1]),
    used = new Set(named);
  if (used.size < named.length)
    throw new Error('Two headings use the id ' + named.find((x, n) => named.indexOf(x) < n));
  let i = 0,
    section = '';
  const para = [];
  /* Pictures that stand alone scroll sideways in a box, which takes its name from the heading above it, as a box of text does. */
  const flush = () => {
    const t = para.join(' '),
      pictures = (t.match(PICTURE) || []).length;
    if (pictures && !t.replace(PICTURE, '').trim())
      out.push(
        `<div class="shots" tabindex="0" role="group" aria-label="${pictures > 1 ? 'Pictures' : 'Picture'}: ${esc(
          section,
        )}">${inline(t)}</div>`,
      );
    else if (t) out.push(`<p>${inline(t)}</p>`);
    para.length = 0;
  };
  while (i < lines.length) {
    const l = lines[i],
      h = /^(#{1,5}) (.+?)(?: \{#([\w-]+)\})?$/.exec(l);
    if (/^```/.test(l)) {
      flush();
      const body = [];
      while (!/^```/.test(lines[++i])) {
        if (i >= lines.length) throw new Error('A code block is not closed');
        body.push(lines[i]);
      }
      out.push(`<pre tabindex="0" role="group" aria-label="${esc(section)}, as text">${esc(body.join('\n'))}</pre>`);
      i++;
    } else if (h) {
      flush();
      let id = h[3] || slug(h[2]);
      if (!h[3] && used.has(id)) {
        let n = 2;
        while (used.has(id + '-' + n)) n++;
        id += '-' + n;
      }
      used.add(id);
      section = h[2].replace(/\*\*|`/g, '').replace(/\\(.)/g, '$1');
      out.push(`<h${h[1].length} id="${id}">${inline(h[2])}</h${h[1].length}>`);
      i++;
    } else if (/^\|/.test(l)) {
      flush();
      const rows = [];
      while (/^\|/.test(lines[i] || '')) rows.push(cells(lines[i++]));
      const [head, , ...body] = rows,
        /* Up to three columns with a link in every row are a list of places. On a phone each row becomes a block of its own. */
        places = head.length < 4 && body.every(r => r.some(c => /\]\(/.test(c)));
      if (body.some(r => r.length !== head.length)) throw new Error('A table row has the wrong number of cells: ' + l);
      out.push(
        `<div class="wide${places ? ' places' : ''}" tabindex="0" role="group" aria-label="Table: ${esc(
          head.filter(Boolean).join(', '),
        )}"><table><thead><tr>${head
          .map(c => (c ? `<th scope="col">${inline(c)}</th>` : '<td></td>'))
          .join('')}</tr></thead><tbody>${body
          .map(
            r =>
              `<tr>${r
                .map((c, n) => (n ? `<td>${inline(c)}</td>` : `<th scope="row">${inline(c)}</th>`))
                .join('')}</tr>`,
          )
          .join('')}</tbody></table></div>`,
      );
    } else if (/^(-|\d+\.) /.test(l)) {
      flush();
      const kind = /^-/.test(l) ? 'ul' : 'ol',
        items = [];
      while (/^(-|\d+\.) |^ {2,}\S/.test(lines[i] || '')) {
        if (/^ {2,}- /.test(lines[i])) (items[items.length - 1].sub ||= []).push(lines[i].trim().slice(2));
        else if (/^ /.test(lines[i])) items[items.length - 1].t += ' ' + lines[i].trim();
        else items.push({ t: lines[i].replace(/^(-|\d+\.) /, '') });
        i++;
      }
      out.push(
        `<${kind}>${items
          .map(
            x =>
              `<li>${inline(x.t)}${x.sub ? `<ul>${x.sub.map(q => `<li>${inline(q)}</li>`).join('')}</ul>` : ''}</li>`,
          )
          .join('')}</${kind}>`,
      );
    } else {
      if (l.trim()) para.push(l.trim());
      else flush();
      i++;
    }
  }
  flush();
  return out.join('\n');
}
