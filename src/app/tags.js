/* The outline of a report inside its PDF: which words are a heading, a paragraph, a list or a cell of a table, and in which order they are read. A screen reader follows it. Without it a PDF is only words at places on a page.
   jsPDF writes no tags, so this file adds them: marks around every piece of text while the pages are drawn, and at the end the tree of elements that points to those marks. ISO 32000-1, sections 14.6 to 14.8.
   Lines, bars, boxes and the repeated head and foot of a page are marked as decoration, so they are not read out.
   What this does not do: the page numbers in “At a glance” are links, and those are not in the tree. */
const TYPE = {
  h1: 'H1',
  h2: 'H2',
  h3: 'H3',
  p: 'P',
  ul: 'L',
  li: 'LI',
  table: 'Table',
  tr: 'TR',
  th: 'TH',
  td: 'TD',
  b: 'Span',
  span: 'Span',
  figure: 'Figure',
};
const BOX = { li: 'ul', tr: 'table' };
/* The nodes of a report as they were drawn, with a list around list items that follow each other and a table around rows that do. A row of column names starts a new table. */
export function grouped(kids) {
  const out = [];
  for (const n of kids) {
    const box = BOX[n.tag],
      last = out[out.length - 1],
      own = { ...n, kids: grouped(n.kids || []) };
    if (!box) out.push(own);
    else if (last && last.tag === box && !n.head) last.kids.push(own);
    else out.push({ tag: box, kids: [own] });
  }
  return out;
}
const attributes = n => {
  const l = [
    n.tag === 'th' && `/Scope /${n.scope === 'col' ? 'Column' : 'Row'}`,
    n.cols > 1 && `/ColSpan ${n.cols}`,
    n.rows > 1 && `/RowSpan ${n.rows}`,
  ].filter(Boolean);
  return (
    (l.length ? ` /A <</O /Table ${l.join(' ')}>>` : '') +
    /* A picture is read by its words. */
    (n.tag === 'figure'
      ? ` /Alt <FEFF${[...(n.text || '')]
          .flatMap(c => [...Array(c.length).keys()].map(i => c.charCodeAt(i).toString(16).padStart(4, '0')))
          .join('')}>`
      : '')
  );
};
export function tagger(doc) {
  const { write, events } = doc.internal,
    next = new Map(),
    here = () => doc.getCurrentPageInfo().pageNumber;
  return {
    /* Draws words that belong to a node of the report. */
    mark(node, draw) {
      const page = here(),
        id = next.get(page) || 0;
      next.set(page, id + 1);
      (node.marks = node.marks || []).push([page, id]);
      write(`/${TYPE[node.tag] || 'P'} <</MCID ${id}>> BDC`);
      draw();
      write('EMC');
    },
    decor(draw) {
      write('/Artifact BMC');
      draw();
      write('EMC');
    },
    /* nodes: from grouped(). Called once, when every page is drawn. */
    close(nodes) {
      const page = n => `${doc.getPageInfo(n).objId} 0 R`,
        parents = new Map();
      let root = 0;
      events.subscribe('putPage', ({ pageNumber }) => write(`/StructParents ${pageNumber - 1} /Tabs /S`));
      events.subscribe('putCatalog', () => write(`/MarkInfo <</Marked true>> /StructTreeRoot ${root} 0 R`));
      events.subscribe('postPutResources', () => {
        const { newObjectDeferred, newObjectDeferredBegin } = doc.internal,
          put = (id, body) => {
            newObjectDeferredBegin(id, true);
            write(body);
            write('endobj');
          };
        parents.clear();
        root = newObjectDeferred();
        /* → the number of the element, or 0 for one that holds nothing. */
        const element = (n, parent) => {
          const id = newObjectDeferred(),
            /* A list item holds its words in a body of its own. */
            body = n.tag === 'li' ? newObjectDeferred() : 0,
            on = (n.marks || [])[0]?.[0],
            own = (n.marks || []).map(([p, m]) => {
              if (!parents.has(p)) parents.set(p, []);
              parents.get(p)[m] = body || id;
              return p === on ? String(m) : `<</Type /MCR /Pg ${page(p)} /MCID ${m}>>`;
            }),
            kids = (n.kids || []).map(k => element(k, body || id)).filter(Boolean),
            all = [...own, ...kids.map(k => `${k} 0 R`)],
            /* An empty corner of a table stays, so that every row has the same number of cells. */
            keep = all.length || n.tag === 'td' || n.tag === 'th',
            at = on ? ` /Pg ${page(on)}` : '';
          put(
            id,
            keep
              ? `<</Type /StructElem /S /${TYPE[n.tag]} /P ${parent} 0 R${body ? '' : at}${attributes(n)} /K [${
                  body ? `${body} 0 R` : all.join(' ')
                }]>>`
              : 'null',
          );
          if (body)
            put(body, keep ? `<</Type /StructElem /S /LBody /P ${id} 0 R${at} /K [${all.join(' ')}]>>` : 'null');
          return keep ? id : 0;
        };
        const whole = newObjectDeferred(),
          tree = newObjectDeferred(),
          kids = nodes.map(n => element(n, whole)).filter(Boolean);
        put(whole, `<</Type /StructElem /S /Document /P ${root} 0 R /K [${kids.map(k => `${k} 0 R`).join(' ')}]>>`);
        put(
          tree,
          `<</Nums [${[...parents]
            .sort((a, b) => a[0] - b[0])
            .map(([p, l]) => `${p - 1} [${l.map(id => `${id} 0 R`).join(' ')}]`)
            .join(' ')}]>>`,
        );
        put(
          root,
          `<</Type /StructTreeRoot /K [${whole} 0 R] /ParentTree ${tree} 0 R /ParentTreeNextKey ${Math.max(
            0,
            ...parents.keys(),
          )}>>`,
        );
      });
      doc.viewerPreferences({ DisplayDocTitle: true });
    },
  };
}
