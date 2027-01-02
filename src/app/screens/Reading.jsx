import { useLayoutEffect, useRef } from 'preact/hooks';
import { nb } from '../model.js';
import { goTo } from '../platform.js';
import { classOf, namesIt, paged, parts, placesOf } from '../reading.js';

/* A report as a page to read: the tree that report.js kept while it drew the PDF, so the words are those of the PDF, in the same order (reading.js, tags.js). The sheet has the title, so each heading here is one level lower than in the PDF. */
const DOWN = { h1: 'h3', h2: 'h3', h3: 'h4' },
  /* On a phone the cells stand one below the other. The roles say that they are still a table. */
  ROLE = { table: 'table', tr: 'row', td: 'cell' };

function Node({ n, with: { links, places, first } }) {
  const here = n.tag === 'h2' && first.get(n.text) === n && places.get(n.text),
    to = n.tag === 'a' && places.get(n.to),
    inside = (
      <>
        {parts(n.text || '', links).map(p =>
          typeof p === 'string' ? (
            nb(p)
          ) : (
            <a class="to" href={p.url} target="_blank" rel="noopener noreferrer">
              {p.text}
            </a>
          ),
        )}
        {(n.kids || []).map((k, i) => (
          <>
            {i > 0 && ' '}
            <Node n={k} with={{ links, places, first }} />
          </>
        ))}
      </>
    );
  if (n.tag === 'a')
    return to ? (
      <a
        class="to"
        href={'#report-' + to}
        aria-label={namesIt(n) ? n.say : undefined}
        onClick={e => {
          e.preventDefault();
          goTo(document.getElementById('report-' + to));
        }}
      >
        {inside}
      </a>
    ) : (
      <span>{inside}</span>
    );
  /* A picture stands here as its words. */
  const Tag = DOWN[n.tag] || (n.tag === 'figure' ? 'p' : n.tag);
  return (
    <Tag
      id={here ? 'report-' + here : undefined}
      class={n.tag === 'h1' ? 'title' : n.tag === 'figure' ? 'soft' : classOf(n)}
      data-of={n.of}
      role={n.tag === 'th' ? (n.scope === 'col' ? 'columnheader' : 'rowheader') : ROLE[n.tag]}
      scope={n.tag === 'th' ? n.scope : undefined}
      colSpan={n.cols > 1 ? n.cols : undefined}
      rowSpan={n.rows > 1 ? n.rows : undefined}
    >
      {inside}
    </Tag>
  );
}
/* nodes: doc.reading of a report. inside: it stands in a page that has more than this, so it takes neither the focus nor the place. */
export function Reading({ nodes: report, inside }) {
  const box = useRef(),
    nodes = paged(report),
    places = placesOf(nodes),
    first = new Map();
  const walk = l =>
    l.forEach(n => {
      if (n.tag === 'h2' && !first.has(n.text)) first.set(n.text, n);
      walk(n.kids || []);
    });
  walk(nodes);
  useLayoutEffect(() => {
    if (inside) return;
    box.current.closest('.sheet-body').scrollTop = 0;
    box.current.focus({ preventScroll: true });
  }, []);
  return (
    <article class="reading" ref={box} aria-label={inside ? undefined : nodes.title} tabIndex={inside ? undefined : -1}>
      {nodes.map(n => (
        <Node n={n} with={{ links: nodes.links, places, first }} />
      ))}
    </article>
  );
}
