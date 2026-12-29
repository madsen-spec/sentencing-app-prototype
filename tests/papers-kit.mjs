/* What the tests of several papers in one PDF share: small made-up documents, the original readings, and a job whose reader gives them back. */
import fs from 'node:fs';
import * as P from '../src/app/intake/papers.mjs';
import * as R from '../src/app/intake/review.mjs';
import { openJob } from '../src/app/intake/job.js';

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
export const start = async x => {
  const asked = [],
    job = openJob({
      paint: () => {},
      reader: {
        close() {},
        ask: async (what, o) => {
          asked.push([what, o]);
          return {
            pages: () => ({ total: x.page_count, thumb: new Uint8Array(4) }),
            read: () => ({ sha256: 'a'.repeat(64), packed: false, extraction: structuredClone(x) }),
            apply: () => applied(o),
          }[what]();
        },
      },
    });
  x.source_sha256 = 'a'.repeat(64);
  await job.add([new File([fs.readFileSync('tests/fixtures/complaint/Packet.pdf')], 'Packet.pdf')], 'file');
  for (let i = 0; i < 100 && job.s.items.some(y => y.state !== 'ready'); i++) await new Promise(r => setTimeout(r, 5));
  await job.read();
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
