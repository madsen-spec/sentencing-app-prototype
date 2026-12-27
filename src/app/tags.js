/* The outline of a report inside its PDF: which words are a heading, a paragraph, a list or a cell of a table, and in which order they are read. A screen reader follows it. Without it a PDF is only words at places on a page.
   jsPDF writes no tags, so this file adds them: marks around every piece of text while the pages are drawn, and at the end the tree of elements that points to those marks. ISO 32000-1, sections 14.6 to 14.8.
   Lines, bars, boxes and the repeated head and foot of a page are marked as decoration, so they are not read out.
   A place that can be pressed is an object of its own beside the page. It stands in the tree together with the words that are seen there, and it says where it leads [P03]. */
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
  a: 'Link',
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
/* Words that no page shows, in the form that every reader takes. */
const hidden = s =>
  `<FEFF${[...Array(s.length).keys()].map(i => s.charCodeAt(i).toString(16).padStart(4, '0')).join('')}>`;
const attributes = n => {
  const l = [
    n.tag === 'th' && `/Scope /${n.scope === 'col' ? 'Column' : 'Row'}`,
    n.cols > 1 && `/ColSpan ${n.cols}`,
    n.rows > 1 && `/RowSpan ${n.rows}`,
  ].filter(Boolean);
  return (
    (l.length ? ` /A <</O /Table ${l.join(' ')}>>` : '') +
    /* A picture is read by its words. */
    (n.tag === 'figure' ? ` /Alt ${hidden(n.text || '')}` : '')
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
        parents = new Map(),
        height = doc.internal.pageSize.getHeight(),
        links = [];
      /* link: { page, box: [left, top, right, bottom], to, top, say }. Its key follows those of the pages. */
      const find = l =>
        l.forEach(n => {
          if (n.link) links.push(Object.assign(n.link, { key: doc.getNumberOfPages() + links.length }));
          find(n.kids || []);
        });
      find(nodes);
      let root = 0;
      events.subscribe('putPage', ({ pageNumber }) => {
        write(`/StructParents ${pageNumber - 1} /Tabs /S`);
        const mine = links.filter(l => l.page === pageNumber);
        mine.forEach(l => (l.id = doc.internal.newObjectDeferred()));
        if (mine.length) write(`/Annots [${mine.map(l => l.id + ' 0 R').join(' ')}]`);
      });
      events.subscribe('putCatalog', () => write(`/MarkInfo <</Marked true>> /StructTreeRoot ${root} 0 R`));
      events.subscribe('postPutResources', () => {
        const { newObjectDeferred, newObjectDeferredBegin } = doc.internal,
          put = (id, body) => {
            newObjectDeferredBegin(id, true);
            write(body);
            write('endobj');
          };
        parents.clear();
        links.forEach(({ id, page: on, box: [x1, y1, x2, y2], to, top, say, key }) =>
          put(
            id,
            `<</Type /Annot /Subtype /Link /P ${page(on)} /Rect [${[x1, height - y2, x2, height - y1]
              .map(n => n.toFixed(2))
              .join(' ')}] /Border [0 0 0] /F 4 /Dest [${page(to)} /XYZ 0 ${(height - top).toFixed(
              2,
            )} 0] /StructParent ${key} /Contents ${hidden(say)}>>`,
          ),
        );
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
            all = [
              ...own,
              ...kids.map(k => `${k} 0 R`),
              ...(n.link ? [`<</Type /OBJR /Pg ${page(n.link.page)} /Obj ${n.link.id} 0 R>>`] : []),
            ],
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
          if (n.link) parents.set(n.link.key + 1, id);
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
            .map(([p, l]) => `${p - 1} ${Array.isArray(l) ? `[${l.map(id => `${id} 0 R`).join(' ')}]` : `${l} 0 R`}`)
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
