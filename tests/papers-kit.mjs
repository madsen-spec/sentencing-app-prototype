/* What the tests of several papers in one PDF share: small made-up documents, the original readings, and a job whose reader gives them back. */
import fs from 'node:fs';
import * as P from '../src/app/intake/papers.mjs';
import * as R from '../src/app/intake/review.mjs';
import { openJob } from '../src/app/intake/job.js';
import { factsOf } from '../src/app/intake/printed.mjs';

export const read = f => JSON.parse(fs.readFileSync(`tests/fixtures/complaint/expected/${f}.json`, 'utf8')),
  /* A small document of our own: rows as [group, page, section, subsection, grade, more]. */
  doc = (rows, refs = {}) => {
    const charges = rows.map(([group, page, section, subsection, grade, more = {}], i) => ({
        id: 'r' + (i + 1),
        group,
        kind: group.split(':')[0],
        number: null,
        title: '18',
        section,
        subsection,
        grade,
        counts: 1,
        quantity_basis: /docket/.test(group) ? 'one_listed_row' : 'printed_quantity',
        description: 'Simple Assault',
        flags: [],
        evidence: { page, fields: {} },
        ...more,
      })),
      groups = [...new Set(charges.map(r => r.group))],
      total = Math.max(...charges.map(r => r.evidence.page));
    return {
      schema: 'pa-charge-reader/1',
      version: '1.8.1',
      status: 'review_required',
      human_verified: false,
      page_count: total,
      pages: Array.from({ length: total }, (_, i) => ({
        page: i + 1,
        group: charges.find(r => r.evidence.page === i + 1)?.group,
        row_ids: charges.filter(r => r.evidence.page === i + 1).map(r => r.id),
        flags: [],
      })),
      candidates: [],
      groups: groups.map(group => ({ group, references: refs[group] || {}, flags: [] })),
      charges,
    };
  },
  listed = x => {
    const same = P.foldsOf(x);
    return x.charges.filter(r => !same[r.id]).map(r => r.id);
  },
  to = x => Object.fromEntries(Object.entries(P.foldsOf(x)).map(([k, v]) => [k, v.to.join('+')]));
export const C = 'complaint:1',
  N = 'notice:1',
  D = 'mdj_docket:1';

/* ---- the job ---- */
/* The checked rows as the reader hands them on (reviewed.py). */
export const applied = ({ review }) => {
  const x = review.extraction,
    kept = review.entries.filter(e => e.status === 'checked'),
    charges = kept.map(e => {
      const r = x.charges.find(y => y.id === e.id);
      return {
        ...r,
        ...e.values,
        id: e.id,
        group: e.group,
        kind: e.kind,
        evidence: r ? r.evidence : { page: e.page },
        quantity_basis: r && r.counts === e.values.counts ? r.quantity_basis : 'reviewer_entered',
      };
    });
  return {
    ...x,
    charges,
    row_count: charges.length,
    pages: x.pages.map(p => ({ ...p, row_ids: charges.filter(r => r.evidence.page === p.page).map(r => r.id) })),
    groups: [...new Set(charges.map(r => r.group))].map(group => {
      const l = charges.filter(r => r.group === group),
        n = l.reduce((m, r) => m + r.counts, 0);
      return {
        group,
        row_count: l.length,
        represented_quantity: n,
        known_quantity_subtotal: n,
        unknown_quantity_rows: 0,
      };
    }),
    review: {
      steps_complete: true,
      extraction_version: '1.8.1',
      checked_pages: review.checked_pages,
      checked_candidates: review.checked_candidates,
      excluded_ids: review.entries.filter(e => e.status === 'excluded' && !e.added).map(e => e.id),
      decisions: Object.fromEntries(review.entries.map(e => [e.id, { status: e.status, changed_fields: [] }])),
    },
  };
};
/* printed: the lines of each page as the PDF itself gives them, [text, box] (colloquy_reader.py, printed). */
export const start = async (x, printed = null) => {
  const asked = [],
    job = openJob({
      paint: () => {},
      reader: {
        close() {},
        ask: async (what, o) => {
          asked.push([what, o]);
          return {
            pages: () => ({ total: x.page_count, thumb: new Uint8Array(4) }),
            read: () => ({ sha256: 'a'.repeat(64), packed: false, extraction: structuredClone(x), printed }),
            apply: () => applied(o),
          }[what]();
        },
      },
    });
  x.source_sha256 = 'a'.repeat(64);
  await job.add([new File([fs.readFileSync('tests/fixtures/complaint/Packet.pdf')], 'Packet.pdf')], 'file');
  for (let i = 0; i < 100 && job.s.items.some(y => y.state !== 'ready'); i++) await new Promise(r => setTimeout(r, 5));
  await job.read();
  /* Every page was opened, as on the screen (PageView.jsx). */
  x.pages.forEach(p => job.drawn(p.page));
  return { job, asked, at: id => job.s.review.entries.find(e => e.id === id) };
};
export const settle = job => {
  for (let i = 0; i < 60 && !R.isDone(job.s.review, job.s.reading.extraction); i++) {
    const open = R.entriesOn(job.s.review, job.s.page).find(e => e.status === 'pending');
    if (open) job.check(open.id);
    else {
      job.areas();
      job.finish(true);
      if (job.nextOpen()) job.goto(job.nextOpen());
    }
  }
};

/* ---- papers whose pages are printed text, so that the lines around each charge count too ---- */
export const I = 'charge_list:1',
  CP = 'cp_docket:1',
  /* A document whose pages are printed text. rows: [group, page, number, section, subsection, grade, { act, day, end, … }]. Each row stands on its own line, and what belongs to it on the lines below. notes: { page: a sentence above the list }. */
  paper = (rows, refs = {}, notes = {}) => {
    const at = {},
      x = doc(
        rows.map(([group, page, number, section, subsection, grade, { act, day, end, below, ...more } = {}]) => {
          const n = (at[page] = (at[page] || 0) + 1),
            top = 0.1 + n * 0.1,
            docket = /docket/.test(group);
          return [
            group,
            page,
            section,
            subsection,
            grade,
            {
              number,
              evidence: {
                page,
                fields: {},
                box: [0.1, top, 0.9, top + 0.015],
                excerpt: docket
                  ? `${number} 18 § ${section} ${subsection} ${more.description || 'Simple Assault'} ${day || ''} ${
                      end || ''
                    }`
                  : '',
              },
              ...(docket && {
                kind: group.split(':')[0],
                offense_date: day,
                /* The reader puts the last column of this sheet at the end of the words. */
                description: `${more.description || 'Simple Assault'}${end ? ' ' + end : ''}`,
              }),
              ...more,
              ...(docket && end && { description: `${more.description || 'Simple Assault'} ${end}` }),
            },
          ];
        }),
        refs,
      ),
      printed = x.pages.map(p => [
        ...(notes[p.page] ? [[notes[p.page], [0.1, 0.05, 0.9, 0.065]]] : []),
        ...x.charges
          .map((r, i) => [r, rows[i][6] || {}])
          .filter(([r]) => r.evidence.page === p.page)
          .flatMap(([r, m]) => {
            const [a, top, b, low] = r.evidence.box;
            return [
              [m.line || `${r.number} ${r.section}${r.subsection} ${r.grade}`, r.evidence.box],
              ...[m.act, !/docket/.test(r.group) && m.day && `Offense date: ${m.day}`, m.below]
                .filter(Boolean)
                .map((t, k) => [t, [a, low + 0.002 + k * 0.016, b, low + 0.016 + k * 0.016]]),
            ];
          }),
      ]);
    x.pages.forEach(p => {
      p.method = 'pdf_text';
      p.kind = p.group?.split(':')[0];
      p.references = refs[p.group] || {};
    });
    return [x, printed];
  },
  links = ([x, printed]) =>
    Object.fromEntries(
      Object.entries(P.foldsOf({ ...x, facts: factsOf(x, printed) })).map(([k, s]) => [
        k,
        s.to.join('+') + (s.or ? ' or ' + s.or.join(' or ') : ''),
      ]),
    ),
  ONE = { docket: ['MJ-12345-CR-0000071-2026'], otn: ['T 123456-1'] },
  ONE_CP = { docket: ['CP-12-CR-0000071-2026'], otn: ['T 123456-1'] },
  TWO = { docket: ['CP-12-CR-0000090-2026'], otn: ['T 765432-1'] };
/* The same of a job as it stands now. */
export const linksOf = job =>
  Object.fromEntries(
    Object.entries(R.repeatsNow(job.s.review))
      .sort()
      .map(([k, s]) => [k, s.to.join('+') + (s.or ? ' or ' + s.or.join(' or ') : '')]),
  );
