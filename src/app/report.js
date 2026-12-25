/* The three PDFs. The full report carries every figure, rule and citation; the short one gives the figures and each area at a glance, in about two pages; the client summary says it plainly. */
import {
  byArea,
  bySubject,
  forClient,
  nameOf,
  gradeText,
  notesFor,
  conditionsOf,
  floorText,
  rcNote,
  boardName,
  cap,
  chargesOf,
  whose,
  maxNote,
  bareNote,
  scoreNote,
  compareView,
  needs,
  pogText,
  fullName,
  started,
  hoursNote,
  IMMIGRATION,
  STAYS_HEAD,
  unread,
  whole,
} from './model.js';
import { figureSources } from '../engine/notes.mjs';
import {
  tell,
  ended,
  rangeWords,
  clientRange,
  clientMinimum,
  clientNotes,
  clientLines,
  clientOffer,
  clientName,
  clientFacts,
  tagged,
  led,
  wordsFor,
} from './plain.js';
import { STATUS, RANK, JOBS, subjectOf } from './areas.js';
import { SOURCES, old, reviewed, checked, longDate } from './data.js';
import { term } from './ui.jsx';
import { sharePdf } from './platform.js';
const INK = [17, 24, 25],
  SOFT = [74, 87, 89],
  LINE = [214, 221, 221],
  ACC = [14, 92, 84],
  BAND = [156, 196, 189],
  FILL = [233, 238, 238];
const TONE = { yes: [150, 37, 31], depends: [109, 73, 0], review: [47, 76, 112], none: SOFT, off: SOFT };
const M = 54,
  W = 612,
  H = 792,
  R = W - M,
  FOOT = H - 58;
const TITLE = {
  full: 'Sentencing exposure and consequences',
  short: 'Sentencing exposure',
  client: 'What a conviction could mean',
};
/* The client summary's own words for the figures. */
const CLIENT = {
  maximum: 'Longest sentence the law allows',
  range: 'What the guidelines suggest',
  probation: 'Probation in the guidelines',
  minimum: 'Shortest sentence the law requires',
  fine: 'Fines',
};
const SAY = { yes: 'Would apply', depends: 'Could apply', review: 'Ask' };
/* Immigration grounds that do not wait for a jail or prison sentence. */
const ANY_SENTENCE = new Set([
  'imm-drug-ground',
  'imm-drug-traffic',
  'imm-mj-traffic',
  'imm-firearm-ground',
  'imm-6105-af',
  'imm-murder-rape',
  'imm-sex-minor-af',
  'imm-child-porn-af',
  'imm-trafficking',
  'imm-prostitution-af',
  'imm-gun-traffic-af',
  'imm-arson-af',
  'imm-weapon-af',
  'imm-3126-a7',
  'imm-3126-a8',
]);
const briefCite = r => ((r.authority || [])[0]?.cite || '').replace(/ \([^)]{22,}\)$/, '');
const TRIED = ' (attempt, solicitation or conspiracy)';
/* The offense and its variant on one line, or on two when that would run long. */
const nameParts = (x, all = fullName(x)) =>
  all.length > 84 && x.title[1] ? [x.title[0] + (started(x) ? TRIED : ''), x.title[1]] : [all, ''];
/* The listing's own words where it prints no grade or score. */
const gradeLine = g =>
  !g
    ? ''
    : /^18 Pa/.test(g)
    ? 'Grade: see ' + g
    : /^Murder/.test(g)
    ? 'Murder of the ' + (/1st/.test(g) ? 'first' : 'second') + ' degree'
    : /^Same/.test(g)
    ? 'Grade as for the underlying crime'
    : 'Grade ' + gradeText(g);
const ogsLine = o => (String(o).length < 4 ? 'OGS ' + o : 'OGS taken from another crime');
const low = t => (/^([A-Z]{2}|[A-Z]-\d|U\.S|Act \d)/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));
/* Notes that say what to do in the app, in words for someone who holds only the paper. */
const paper = t =>
  t
    .replace(/^Choose a prior record score/, 'No prior record score chosen')
    .replace(/ (?:Add that crime, then turn on|Set that score on the charge)\b.*$/, '')
    .replace(/^Choose a license.*$/, 'No license or job named');
/* Counts from one drive, trip or crash: the reason, without its check box, and then without the charge it counts. */
const reason = x => x.twin.text.replace(/ Check the box .*$/, ''),
  because = x => reason(x).replace(/, so only charge \d+ is counted\.$/, ''),
  oneAct = x => /^One (\w+) (.+)$/.exec(because(x));
const EDITION = 'Guidelines, 8th Edition, for offenses on or after January 1, 2024. 204 Pa. Code Ch. 303a.';
const ORDER = ['maximum', 'range', 'probation', 'minimum', 'fine'];
/* A name is printed whole or not at all. Letters the typeface lacks lose their accent, and anything it still cannot draw stops the report. */
const SWAP = { Ł: 'L', ł: 'l', Đ: 'D', đ: 'd', Ø: 'O', ø: 'o', Ħ: 'H', ħ: 'h', ı: 'i', Ŧ: 'T', ŧ: 't' };
export function printable(name, has) {
  return [...String(name).normalize('NFC')]
    .map(ch => {
      if (/\s/.test(ch)) return ' ';
      if (has(ch)) return ch;
      const plain = SWAP[ch] || ch.normalize('NFD').replace(/\p{M}/gu, '');
      if ([...plain].every(has)) return plain;
      throw Object.assign(new Error('no glyph for ' + ch), {
        say: `The PDF cannot print ${ch} in the case name. Use initials.`,
      });
    })
    .join('')
    .trim();
}

/* A short report that would leave only a few lines on its last page is set again a little tighter, and that copy is kept if it saves the page. */
export async function buildReport(kind, c, v, tight = false) {
  const [{ jsPDF }, a, b, d] = await Promise.all([
    import('jspdf'),
    import('../fonts/PublicSans-400.ttf?inline'),
    import('../fonts/PublicSans-600.ttf?inline'),
    import('../fonts/PublicSans-700.ttf?inline'),
  ]);
  const doc = new jsPDF({ unit: 'pt', format: 'letter', compress: true });
  [
    [a, 'normal'],
    [b, 'medium'],
    [d, 'bold'],
  ].forEach(([f, style]) => {
    doc.addFileToVFS(style + '.ttf', f.default.split(',')[1]);
    doc.addFont(style + '.ttf', 'PS', style);
  });
  const today = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
    face = doc.getFont('PS', 'normal').metadata,
    label = printable(c.label, ch => face.characterToGlyph(ch.codePointAt(0)) > 0),
    several = v.views.length > 1,
    offer = v.side === 'offer';
  doc.setProperties({ title: TITLE[kind], creator: 'Colloquy' });
  doc.setLanguage('en-US');
  /* A last line never holds one word alone: the word before it moves down beside it. The number of lines stays the same, so nothing else on the page moves. */
  const split = doc.splitTextToSize;
  doc.splitTextToSize = (s, w) => {
    const l = split.call(doc, s, w),
      n = l.length;
    if (n < 2 || /\n/.test(s) || /\s/.test(l[n - 1].trim())) return l;
    const over = l[n - 2].trimEnd(),
      at = over.lastIndexOf(' '),
      pair = over.slice(at + 1) + ' ' + l[n - 1].trim();
    return at > 0 && /[\p{L}\p{N}]/u.test(over.slice(at + 1)) && doc.getTextWidth(pair) <= w
      ? [...l.slice(0, -2), over.slice(0, at), pair]
      : l;
  };
  /* Page 2 on says whose case it is and which section the page is in. “At a glance” gives the page of each section. */
  let y = M,
    dry = false,
    now = '',
    said = '',
    columns = null,
    reach = 0;
  const air = tight ? 0.6 : 1;
  const heads = {},
    pageOf = {},
    refs = [];
  /* Glyphs the embedded face lacks are written in words. */
  const clean = s =>
    whole(
      String(s)
        .replace(/[\u200b\u2060]/g, '')
        .replace(/≥\s?/g, 'at least ')
        .replace(/≤\s?/g, 'at most ')
        .replace(/\u2212/g, '-')
        .replace(/\u00a0/g, ' '),
    );
  /* A table that runs onto the next page names its columns again there. */
  const page = () => {
    doc.addPage();
    y = M;
    if (columns) columnHeads(...columns);
  };
  const need = h => {
    if (dry) reach = Math.max(reach, y + h);
    else if (y > M && y + h > FOOT) page();
  };
  const put = (...x) => {
    if (dry) return;
    heads[doc.getNumberOfPages()] ??= now;
    said += x[0] + ' ';
    doc.text(...x);
  };
  /* Measures a block first, with the room its last line asks for, then starts a new page if the whole of it would not fit on this one. */
  const height = fn => {
    const y0 = y,
      was = dry,
      far = reach;
    dry = true;
    reach = y0;
    fn();
    const h = Math.max(y, reach) - y0;
    dry = was;
    reach = Math.max(far, reach);
    y = y0;
    return h;
  };
  const keep = (fn, more = 0) => {
    const h = height(fn) + more;
    if (h < FOOT - M) need(h);
    fn();
  };
  const font = (style, size, color = INK) => {
    doc.setFont('PS', style);
    doc.setFontSize(size);
    doc.setTextColor(...color);
  };
  const text = (s, { style = 'normal', size = 10, color = INK, x = M, w = R - x, lead = 1.38, after = 0 } = {}) => {
    font(style, size, color);
    const h = size * lead * (tight ? 0.96 : 1);
    doc.splitTextToSize(clean(s), w).forEach(l => {
      need(h);
      font(style, size, color);
      put(l, x, y + size * 0.82);
      y += h;
    });
    y += after * air;
  };
  const rule = (gap = 8) => {
    if (!dry) {
      doc.setDrawColor(...LINE);
      doc.setLineWidth(0.7);
      doc.line(M, y, R, y);
    }
    y += gap * (tight ? 0.8 : 1);
  };
  /* The full report is long, so each section is also a bookmark in the PDF. */
  const mark = s => {
    if (pageOf[s]) return;
    pageOf[s] = doc.getNumberOfPages();
    if (kind === 'full') doc.outline.add(null, clean(s).replace(/\u00a0/g, ' '), { pageNumber: pageOf[s] });
  };
  const h2 = (s, over = s) => {
    if (y > M) y += 14 * air;
    if (!dry) {
      now = over;
      need(24);
      mark(s);
    }
    text(s, { style: 'bold', size: 14, after: 5 });
  };
  /* A heading never stands alone at the foot of a page: it travels with the first block under it. */
  const section = (title, blocks) =>
    blocks.forEach((f, i) =>
      keep(() => {
        if (!i) h2(title);
        f();
      }),
    );
  const wrap = (s, w, style, size) => {
    font(style, size);
    return doc.splitTextToSize(clean(s), w);
  };
  const lines = (l, x, top, size, step, style, color) => {
    font(style, size, color);
    l.forEach((t, i) => put(t, x, top + i * step));
  };
  /* Label at left, value at right, with what qualifies the value in smaller type under it. */
  const pair = (k, val, { lw = 150, size = 10, notes = [], tone = SOFT } = {}) => {
    const w = R - M - lw,
      a = val ? wrap(val, w, 'medium', size) : [],
      b = wrap(k, lw - 12, 'normal', size),
      n = notes.map(t => wrap(t, w, 'normal', size - 1)),
      h = size * 1.38,
      g = (size - 1) * 1.34,
      body = a.length * h + n.reduce((t, l) => t + l.length * g + 2, 0);
    need(Math.max(body, b.length * h) + 9);
    const top = y;
    lines(b, M, top + size * 0.82, size, h, 'normal', SOFT);
    lines(a, M + lw, top + size * 0.82, size, h, 'medium', INK);
    let at = top + a.length * h + 2;
    n.forEach(l => {
      lines(l, M + lw, at + (size - 1) * 0.82, size - 1, g, 'normal', tone);
      at += l.length * g + 2;
    });
    y = top + Math.max(body, b.length * h) + 4;
    rule(5);
  };
  const bar = view => {
    const q = view.bar;
    if (!q) return;
    if (dry) {
      y += 39;
      return;
    }
    const w = R - M,
      X = m => M + Math.min(1, m / q.max) * w;
    const box = (a1, a2, col) => {
      doc.setFillColor(...col);
      doc.rect(X(a1), y, Math.max(2, X(a2) - X(a1)), 16, 'F');
    };
    doc.setFillColor(...(q.life ? [87, 29, 41] : FILL));
    doc.rect(M, y, w, 16, 'F');
    if (!q.life) {
      if (q.mit != null) box(q.mit, q.lo, BAND);
      if (q.agg != null) box(q.hi, q.agg, BAND);
      if (q.hi !== undefined) box(q.lo, q.hi, ACC);
      if (q.floor) {
        doc.setFillColor(...TONE.yes);
        doc.rect(X(q.floor) - 1, y - 2, 2.4, 20, 'F');
      }
      if (q.kind !== 'probation') {
        doc.setDrawColor(...INK);
        doc.setLineWidth(0.8);
        doc.line(X(q.half), y - 2, X(q.half), y + 18);
      }
    }
    y += 27;
    font('normal', 8.5, SOFT);
    doc.text('0', M, y);
    if (q.life) doc.text('Life', R, y, { align: 'right' });
    else {
      if (q.kind !== 'probation') doc.text(term(q.half) + ', the highest minimum', X(q.half), y, { align: 'center' });
      doc.text(term(q.max) + ' maximum', R, y, { align: 'right' });
    }
    y += 12;
  };
  /* Label above value, three across. A mark beside a label is the color of that part of the bar. */
  const grid = (cells, cols = 3) => {
    const w = (R - M) / cols;
    for (let i = 0; i < cells.length; i += cols) {
      const row = cells.slice(i, i + cols).map(([k, val, color, dot]) => {
          font('medium', 10);
          return { k, color, dot, l: doc.splitTextToSize(clean(val), w - 14) };
        }),
        h = 13 + Math.max(...row.map(c => c.l.length)) * 13 + 7;
      need(h);
      row.forEach((c, j) => {
        const thin = c.dot === TONE.yes;
        if (c.dot && !dry) {
          doc.setFillColor(...c.dot);
          doc.rect(M + j * w, y + (thin ? 0.6 : 1.6), thin ? 2.4 : 7, thin ? 9 : 7, 'F');
        }
        font('normal', 8.5, SOFT);
        put(c.k, M + j * w + (c.dot ? (thin ? 6 : 11) : 0), y + 8);
        font('medium', 10, c.color || INK);
        c.l.forEach((l, n) => put(l, M + j * w, y + 21.5 + n * 13));
      });
      y += h;
    }
  };
  const X2 = M + 150,
    X3 = M + 327,
    CW = 168; // the two columns of a table
  /* A charge that was left out is named once, under the heading, and appears nowhere else. */
  const one = v.live.length === 1,
    these = one ? 'this charge' : 'these charges',
    counted = !!v.totals && v.totals.counted.length > 0;
  const scored = v.live
    .filter(x => x.charge.own !== null && x.charge.own !== undefined && x.charge.own !== c.prs)
    .map(x => (several ? 'charge ' + x.id + ' ' : '') + 'scored at ' + x.charge.own)
    .join(', ');
  const scoreText =
    c.prs !== null ? 'Prior record score ' + c.prs + (scored ? ` (${scored})` : '') : scored ? cap(scored) : '';
  const together = () => {
    const t = v.totals;
    return !t || !t.counted.length || !several ? '' : t.left.length ? cap(chargesOf(t.counted)) + ' only' : '';
  };
  const cited = k => `${paper(k.text)}${k.cite ? ' ' + k.cite + '.' : ''}`;
  const once = l => {
    const seen = new Set();
    return l.filter(k => !seen.has(k.text) && seen.add(k.text));
  };

  /* heading */
  text(TITLE[kind], { style: 'bold', size: 21, lead: 1.2, after: 4 });
  text(
    [label, c.offer && (offer ? 'The offer' : 'As charged'), today, kind !== 'client' && scoreText]
      .filter(Boolean)
      .join('   |   '),
    { color: SOFT, after: 3 },
  );
  text(
    kind !== 'client'
      ? [EDITION, SOURCES].filter(Boolean).join(' ')
      : checked
      ? `The law in this sheet was checked on ${longDate(checked)}.${
          old() ? ' Ask your lawyer what has changed since then.' : ''
        }`
      : '',
    { size: 8.5, color: SOFT, after: 6 },
  );
  if (v.out.length)
    text(
      `Left out: ${v.out.map(x => `charge ${x.id} (${low(x.title[0])})`).join(', ')}. ${
        v.live.length
          ? `These pages cover ${chargesOf(v.live.map(x => x.id))} only.`
          : kind === 'client'
          ? 'These pages do not cover any charge yet. Ask your lawyer.'
          : 'No charge is checked.'
      }`,
      { style: 'medium', size: 9.5, after: 6 },
    );
  rule(10);
  ({ full: attorney, short: attorney, client })[kind](kind === 'short');
  if (kind === 'short' && !tight && doc.getNumberOfPages() > 1 && y < M + 200) {
    const less = await buildReport(kind, c, v, true);
    if (less.getNumberOfPages() < doc.getNumberOfPages()) return less;
  }

  doc.caseName = label;
  const n = doc.getNumberOfPages();
  refs.forEach(k => {
    const to = pageOf[k.label];
    if (!to) return;
    doc.setPage(k.page);
    font('normal', 9.5, SOFT);
    doc.text(String(to), R, k.y + 8.2, { align: 'right' });
    doc.link(M, k.y - 2, R - M, k.h, { pageNumber: to });
  });
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    font('normal', 8, SOFT);
    if (i > 1) {
      doc.text([label, TITLE[kind], today].filter(Boolean).join('   |   '), M, 34);
      if (heads[i]) doc.text(heads[i], R, 34, { align: 'right' });
    }
    doc.text(
      kind === 'client'
        ? `${
            reviewed ? '' : 'Draft, not yet approved by an attorney. '
          }Talk with your lawyer before you decide anything. General information, not legal advice.`
        : `Colloquy. ${
            reviewed ? 'Rules reviewed ' + reviewed : 'Draft rules, not yet approved by an attorney'
          }. Confirm current law. General information, not legal advice.`,
      M,
      H - 32,
    );
    doc.text(`${i} of ${n}`, R, H - 32, { align: 'right' });
  }
  return doc;

  /* Only function declarations may follow the return above. */
  /* One row of a table: a label and two columns, or one value across both. Each column can carry its own notes, and a row never splits between pages. */
  function cols(k, left, right, { gaps = [], under = [[], []], tone = [INK, INK] } = {}) {
    const wide = right === null,
      a = wrap(left, wide ? R - X2 : CW, 'medium', 10),
      b = wide ? [] : wrap(right, CW, 'medium', 10),
      kl = wrap(k, 144, 'normal', 9.2),
      na = under[0].flatMap(g => wrap(g, CW, 'normal', 8.5)),
      nb = under[1].flatMap(g => wrap(g, CW, 'normal', 8.5)),
      below = gaps.flatMap(g => wrap(g, R - X2, 'normal', 8.5));
    const tall = (l, n) => l.length * 13.2 + n.length * 11.6,
      body = Math.max(tall(a, na), tall(b, nb), kl.length * 13.2);
    need(body + below.length * 11.6 + 8);
    const top = y;
    lines(kl, M, top + 8.5, 9.2, 13.2, 'normal', SOFT);
    lines(a, X2, top + 8.5, 10, 13.2, 'medium', tone[0]);
    lines(b, X3, top + 8.5, 10, 13.2, 'medium', tone[1]);
    lines(na, X2, top + a.length * 13.2 + 7.5, 8.5, 11.6, 'normal', SOFT);
    lines(nb, X3, top + b.length * 13.2 + 7.5, 8.5, 11.6, 'normal', SOFT);
    lines(below, X2, top + body + 7.5, 8.5, 11.6, 'normal', SOFT);
    y = top + body + below.length * 11.6 + 2;
    rule(5);
  }
  function columnHeads(p, q) {
    font('normal', 8.5, SOFT);
    put(p, X2, y + 7);
    put(q, X3, y + 7);
    y += 13;
    rule(5);
  }
  function totalsTable() {
    const t = v.totals,
      rows = ORDER.map(k => t.rows.find(r => r.key === k)).filter(Boolean),
      split = rows.some(r => !r.both && r.together !== r.apart);
    if (split) columnHeads('Concurrent', 'Consecutive');
    rows.forEach(r =>
      cols(r.label, paper(r.both || r.together), r.both || r.together === r.apart ? null : r.apart, {
        gaps: r.gaps.map(paper),
      }),
    );
  }
  /* Why a second count for one drive, trip or crash is not in the totals, and what to know where both are counted. The client reads one statement for all of them. */
  function apart() {
    const twins = v.live.filter(x => x.twin),
      out = twins.filter(x => !x.counted),
      both = twins.filter(x => x.counted && v.live.some(q => q.id === x.twin.with && q.counted)),
      pair = x => [x.id, x.twin.with].sort((a, b) => a - b),
      size = kind === 'client' ? 10.5 : 9.5;
    if (kind !== 'client') {
      out.forEach(x =>
        text([`Charge ${x.id}: ${low(reason(x))}`, cap(x.twin.cite) + '.', x.twin.more].filter(Boolean).join(' '), {
          size,
          after: 5,
        }),
      );
      return both.forEach(x => {
        const m = oneAct(x);
        text(
          [
            `${cap(chargesOf(pair(x)))} are both counted. ${
              m ? `If they came from one ${m[1]}, that ${m[2]}.` : reason(x)
            }`,
            cap(x.twin.cite) + '.',
            x.twin.more,
          ]
            .filter(Boolean)
            .join(' '),
          { size, after: 5 },
        );
      });
    }
    const by = new Map();
    out.forEach(x => {
      const k = because(x);
      by.set(k, [...(by.get(k) || []), x]);
    });
    by.forEach((l, k) => {
      const ids = l.map(x => x.id),
        open = l.filter(x => x.twin.open).map(x => x.id);
      text(
        `${cap(chargesOf(ids))} ${ids.length > 1 ? 'are' : 'is'} not counted${
          oneAct(l[0]) ? `, because ${low(k)}.` : `. ${k}`
        }${
          open.length
            ? ` A judge may be able to give a separate sentence on ${
                ids.length > 1 ? chargesOf(open) : 'it'
              }. Ask your lawyer.`
            : ''
        }`,
        { size, after: 5 },
      );
    });
    const acts = new Map();
    both.forEach(x => {
      const k = (oneAct(x) || [0, 'crash'])[1];
      acts.set(
        k,
        [...new Set([...(acts.get(k) || []), ...pair(x)])].sort((a, b) => a - b),
      );
    });
    acts.forEach((ids, act) =>
      text(
        `${cap(chargesOf(ids))} are ${
          ids.length > 2 ? 'all' : 'both'
        } counted here. If they came from one ${act}, a judge may be able to give only one sentence. Ask your lawyer.`,
        { size, after: 5 },
      ),
    );
  }
  /* The side of the comparison that these pages do not cover, named in full. */
  function otherSide(x) {
    const q = offer ? x.a : x.b,
      l = q.live.map(z =>
        [
          (q.views.length > 1 ? 'charge ' + z.id + ', ' : '') +
            (z.row.entry
              ? low(fullName(z))
              : kind === 'client'
              ? low(clientName(z))
              : z.row.sourceKind === 'omni'
              ? `an unlisted offense, ${z.row.grade}, omnibus score`
              : 'an offense with OGS ' + z.row.ogs),
          z.row.entry && nameOf(z.row),
          kind !== 'client' && z.row.entry && low(gradeLine(z.row.grade)).replace(/^grade /, ''),
          z.info.raw.ends && 'for offenses through ' + z.info.raw.ends.through,
        ]
          .filter(Boolean)
          .join(', '),
      );
    return `${offer ? 'As charged' : 'Offer'}: ${l.join('; ')}.`;
  }
  /* The charges as filed beside the offer: every figure, then only the areas that change. */
  function offerTable() {
    const x = compareView(c),
      plain = kind === 'client',
      foot = { size: 9, color: SOFT, after: 4 },
      say = (f, t) => (plain ? (f.key === 'range' ? rangeWords(t, /^(At least )?\d/.test(t)) : tell(t)) : paper(t));
    /* A side can be empty because nothing was added to it, or because every charge on it was left out. */
    const none = (v, left, never) => (v.live.length ? '' : v.views.length ? left : never),
      waiting =
        !x.a.live.length && !x.b.live.length && x.a.views.length && x.b.views.length
          ? ['No charge is included in these pages, so nothing is compared here.']
          : [
              none(
                x.a,
                'No charge as filed is included in these pages, so nothing is compared here.',
                'The charges as filed have not been entered yet.',
              ),
              none(
                x.b,
                'No charge in the offer is included in these pages, so nothing is compared here.',
                'The charges in the offer have not been entered yet.',
              ),
            ].filter(Boolean);
    if (x.empty)
      return keep(() => {
        h2('What the offer changes');
        text(plain ? [...waiting, 'Ask your lawyer.'].join(' ') : x.empty, { size: plain ? 11 : 9.5, after: 7 });
      });
    const cell = (f, q) =>
      q.one !== undefined
        ? say(f, q.one)
        : plain
        ? `${say(f, q.concurrent)} if they run at the same time, ${low(say(f, q.consecutive))} if one after another`
        : `${q.concurrent} concurrent\n${q.consecutive} consecutive`;
    const row = f =>
      cols(plain ? CLIENT[f.key] : f.label, cell(f, f.a), cell(f, f.b), {
        under: [f.a, f.b].map(q => (q.gaps || []).map(plain ? tell : paper)),
      });
    keep(() => {
      h2('What the offer changes');
      text(otherSide(x), { size: plain ? 11 : 9.5, after: 7 });
      if (x.figures.length) {
        columnHeads('As charged', 'Offer');
        row(x.figures[0]);
      }
    });
    columns = ['As charged', 'Offer'];
    x.figures.slice(1).forEach(row);
    columns = null;
    if (plain) return offerLines(x);
    if (x.blind) return keep(() => text(x.blind, foot));
    /* When both sides lead with the same rule, the difference is in the rules behind it, so those are named. */
    const some = l => l.slice(0, 4).join('; ') + (l.length > 4 ? `; and ${l.length - 4} more` : ''),
      alike = m => m.a.status === m.b.status && m.a.headline === m.b.headline,
      words = q => (q.status === 'none' ? 'None found' : `${STATUS[q.status]}. ${q.headline}`);
    if (x.limits.length)
      keep(() => {
        y += 2;
        x.limits.forEach(t => text(t, { size: 9.5, after: 4 }));
        if (x.moved.length) {
          y += 3;
          columnHeads(...x.heads);
        }
      }, 40);
    columns = x.heads;
    x.moved.forEach(m =>
      cols(m.label, words(m.a), alike(m) ? null : words(m.b), {
        tone: [TONE[m.a.status], TONE[m.b.status]],
        gaps: [
          m.gone.length && `Not listed with the offer: ${some(m.gone)}.`,
          m.still.length && `Still applies with the offer: ${m.still.join('; ')}.`,
          m.may.length && `Can still apply with the offer: ${m.may.join('; ')}.`,
          m.added.length && `Listed only with the offer: ${some(m.added)}.`,
          m.turned.length && `Label changes: ${some(m.turned)}.`,
          m.counted.length && `Number changes: ${m.counted.join('; ')}.`,
        ].filter(Boolean),
      }),
    );
    columns = null;
    x.stays.forEach((t, i) =>
      keep(() => {
        if (!i) {
          y += 5;
          text(STAYS_HEAD, { style: 'medium', size: 10, after: 4 });
          rule(5);
        }
        beside(t);
      }),
    );
    keep(() => {
      y += 2;
      text(x.close, foot);
    });
  }
  /* What a plea does not end: a label at left, the reason and its authority across both columns. */
  function beside(t) {
    const kl = wrap(t.title, 144, 'normal', 9.2),
      l = wrap(t.text + (t.cite ? ' ' + t.cite + '.' : ''), R - X2, 'normal', 9),
      h = Math.max(kl.length * 13.2, l.length * 12.2);
    need(h + 8);
    const top = y;
    lines(kl, M, top + 8.5, 9.2, 13.2, 'normal', SOFT);
    lines(l, X2, top + 8.4, 9, 12.2, 'normal', INK);
    y = top + h + 2;
    rule(5);
  }
  /* For the client: what leaves the list with the offer, what joins it, what reads differently, what no plea takes away, and what stays. */
  function offerLines(x) {
    const bullet = r => {
        need(16);
        font('normal', 10.5, SOFT);
        put('–', M, y + 8.6);
        text(r.text, { size: 10.5, x: M + 14, after: 3 });
      },
      marked = r => told(r.status, r.text);
    const list = (title, l, draw, most = l.length) => {
      if (!l.length) return;
      l.slice(0, most).forEach((r, i) =>
        keep(() => {
          if (!i) {
            y += 5;
            text(title, { style: 'bold', size: 11.5, after: 3 });
          }
          draw(r);
        }),
      );
      if (l.length > most)
        text('The rest are in the list that follows.', { size: 9.5, color: SOFT, x: M + 14, after: 3 });
    };
    const dark = [unread(x.a), unread(x.b)],
      both = dark[0] && dark[1],
      [gapA, gapB] = x.gaps,
      body = { size: 11, after: 6 },
      filed = x.a.live.length > 1 ? 'charges' : 'charge';
    if (dark[0] || dark[1])
      return keep(() =>
        text(
          `${
            both
              ? `The ${filed} as filed and the offer were`
              : dark[1]
              ? 'The offer was'
              : `The ${filed} as filed ${filed === 'charge' ? 'was' : 'were'}`
          } entered by grade only, so ${
            both || (dark[0] && filed !== 'charge') ? 'their' : 'its'
          } other effects were not checked. Immigration, licenses and other parts of your life can still be affected. Ask your lawyer.`,
          body,
        ),
      );
    /* A charge entered by grade was not checked. On the offer's side nothing is then said to go away or to grow less certain. On the other side nothing is said to be new or to grow more certain. */
    const part = (v, where) =>
      `${cap(chargesOf(v.bare))} ${where} ${v.bare.length > 1 ? 'were' : 'was'} entered by grade only, so ${
        v.bare.length > 1 ? 'their' : 'its'
      } other effects were not checked.`;
    if (gapB)
      keep(() =>
        text(
          `${part(x.b, 'of the offer')} Anything listed for the original ${filed} could still apply because of ${
            x.b.bare.length > 1 ? 'them' : 'it'
          }. Ask your lawyer.`,
          body,
        ),
      );
    if (gapA) keep(() => text(part(x.a, 'as filed'), body));
    const o = clientOffer(x, c.profile);
    list('Listed now, but not if you take the offer', o.gone, bullet);
    list(gapA ? 'Listed for the offer' : 'Listed only if you take the offer', o.added, marked);
    list('Different with the offer', o.other, marked);
    list('What may help with the offer', o.help, bullet);
    list(
      'Still possible if you take the offer',
      o.still.map(t => ({ text: t })),
      bullet,
    );
    list('Would apply with or without the offer', o.sure, bullet, 6);
    list('Could apply with or without the offer', o.maybe, bullet, 6);
    keep(() => {
      y += 3;
      text(
        (o.same ? 'The rest of this list stays the same. ' : '') +
          'A consequence that is not listed can still follow. Immigration, licenses and jobs can change too. Ask your lawyer.',
        { size: 10.5, after: 4 },
      );
    });
  }
  function told(status, s) {
    need(16);
    font('medium', 9.5, TONE[status]);
    put(SAY[status], M, y + 8.8);
    text(s, { size: 10.5, x: M + 74, after: 3 });
  }
  /* The authority for an area's line: first the rules it names, then others that carry its label. */
  function behind(k) {
    return [
      ...new Set(
        [...(k.named || []), ...k.list.filter(m => m.status === k.status && !m.general)]
          .map(m => briefCite(m.rule))
          .filter(Boolean),
      ),
    ]
      .slice(0, 3)
      .join('; ');
  }
  function glance(rows, cites, paged, more) {
    const RT = R - (paged ? 28 : 0),
      L1 = tight ? 12.2 : 12.6,
      L2 = tight ? 10.8 : 11.4;
    if (paged && !dry && !more) {
      font('normal', 8.5, SOFT);
      put('Page', R, y - 7, { align: 'right' });
    }
    rows.forEach(k => {
      font('normal', 9.5);
      const names = doc.splitTextToSize(clean(k.label), 142);
      const plain = k.status === 'none' || k.status === 'off',
        x2 = M + 150,
        x3 = M + 203,
        by = cites && !plain ? behind(k) : '';
      font('normal', 8.5);
      const small = by
        ? doc.splitTextToSize(
            clean(by)
              .split('; ')
              .map(t => t.replace(/ /g, '\u00a0'))
              .join('; '),
            RT - x3,
          )
        : [];
      font('normal', 9.5);
      const l = plain ? [] : doc.splitTextToSize(clean(k.headline), RT - x3),
        h = Math.max(names.length * L1, Math.max(1, l.length) * L1 + small.length * L2);
      need(h + 6);
      if (paged && !dry) refs.push({ label: k.label, page: doc.getNumberOfPages(), y, h: h + 4 });
      font('normal', 9.5, SOFT);
      names.forEach((t, i) => put(t, M, y + 8.2 + i * L1));
      font('medium', 9.5, TONE[k.status]);
      put(STATUS[k.status], x2, y + 8.2);
      font('normal', 9.5, INK);
      l.forEach((t, i) => put(t, x3, y + 8.2 + i * L1));
      font('normal', 8.5, SOFT);
      small.forEach((t, i) => put(t, x3, y + 7.6 + l.length * L1 + i * L2));
      y += h + 2;
      rule(4.5);
    });
  }
  function attorney(short) {
    const areas = byArea(v.consequences, c.profile),
      profile = c.profile,
      chosen = profile.licensed ? (profile.boards || []).map(subjectOf) : [],
      mine = v.live.some(x => x.row.entry)
        ? forClient(v.consequences, profile).map(k => ({ ...k, headline: paper(k.headline) }))
        : [],
      small = { size: 9, color: SOFT, after: 2 };
    const all = () => {
      /* What changes a total is never left to the other report. */
      if (!one && counted) {
        keep(() => {
          h2(together() || 'All charges');
          apart();
          totalsTable();
        });
        if (short) v.notes.forEach(k => text(cited(k), small));
      }
      if (c.offer) offerTable();
      if (v.bare.length && !(c.offer && unread(v))) text(bareNote(v), { size: 9.5, after: 4 });
      if (mine.length)
        keep(() => {
          h2('For this defendant');
          glance(mine, short);
        });
      /* The table may run onto the next page, but never leaves its heading behind, and never sends fewer than three rows ahead. */
      if (v.consequences.length) {
        keep(() => {
          h2('At a glance');
          if (short)
            text(
              `“Depends” and “Review” turn on a fact or an open question. “None found” means the app has no rule for ${these}, not that there is no consequence. The full report states each rule, the fact it turns on, the relief and every citation.`,
              { size: 8.5, color: SOFT, after: 7 },
            );
          glance(areas.slice(0, 3), short, !short);
        });
        glance(areas.slice(3, -3), short, !short, true);
        keep(() => glance(areas.slice(-3), short, !short, true));
      }
    };
    if (!short) all();
    v.live.forEach(x => charge(x, several, short));
    if (short) return all();
    const more = [...v.conditions.map(k => ({ ...k, text: `${cap(chargesOf(k.ids))}: ${floorText(k)}` })), ...v.notes];
    if (more.length && !one)
      section(
        'What can change the totals',
        more.map(k => () => text(cited(k), { size: 9.5, after: 4 })),
      );
    if (v.consequences.length)
      areas.forEach(k => {
        if (!k.list.length)
          return section(k.label, [
            () =>
              text(
                k.status === 'off'
                  ? 'Not covered in this version. Research it separately.'
                  : `No rule found for ${these}. That does not mean there is no consequence.`,
                { color: SOFT },
              ),
          ]);
        const blocks = bySubject(k.list)
          .filter(q => !(q.subject.startsWith('lic:') || JOBS.includes(q.subject)) || chosen.includes(q.subject))
          .flatMap(q => q.items.map(m => () => ruleBlock(m, q.label)));
        if (k.id === 'licensing') blocks.push(...boardLists(k, chosen));
        if (k.id === 'work') blocks.push(...jobList(k, chosen));
        section(k.label, blocks);
      });
  }
  function charge(x, several, short) {
    const r = x.range,
      note = scoreNote(x),
      hours = hoursNote(x),
      after = one ? v.notes : [];
    keep(() => {
      if (y > M) y += short ? 8 : 16;
      if (!dry) now = several ? 'Charge ' + x.id : x.title[0].length < 44 ? x.title[0] : 'The charge';
      const [head, rest] = nameParts(x),
        name = `${several ? x.id + '. ' : ''}${head}`;
      if (!dry) {
        need(24);
        mark(name);
      }
      text(name, { style: 'bold', size: short ? 12 : 14, lead: 1.25, after: 2 });
      if (rest) text(rest, { size: 10, after: 2 });
      text(
        [
          x.charge.count && 'Count ' + x.charge.count,
          nameOf(x.row),
          x.row.entry && gradeLine(x.row.grade),
          ogsLine(x.row.ogs),
          x.prs !== null && 'PRS ' + x.prs,
          r && 'Level ' + r.level,
          x.row.entry?.pog &&
            'Prior offense group ' +
              pogText(x.row.entry.pog).replace(/^Same as the underlying offense$/, 'as for the underlying offense'),
        ]
          .filter(Boolean)
          .join('   |   '),
        { size: 9.5, color: SOFT, after: 8 },
      );
      bar(x);
      grid([
        [
          r && r.min ? 'Standard range (minimum term)' : 'Standard range',
          r
            ? r.words + (r.rc && !x.noRc ? ', or probation with restrictive conditions (RC), if eligible' : '')
            : paper(needs(x)),
          null,
          x.bar && x.bar.hi !== undefined && ACC,
        ],
        ['Mitigated', r ? x.mit || 'None' : '–', null, x.bar && x.bar.mit != null && BAND],
        ['Aggravated', r ? x.agg || 'None' : '–', null, x.bar && x.bar.agg != null && BAND],
        ['Maximum', x.maxFull],
        ['Mandatory minimum', x.min.text, TONE[x.min.tone], x.bar && x.bar.floor && TONE.yes],
        ['Fine', x.fine],
      ]);
      if (x.applied.length)
        text('Facts applied: ' + x.applied.join('; ') + '.', { style: 'medium', size: 9, after: 3 });
      if (short) {
        const small = { size: 9, color: SOFT, after: 2 };
        once(
          [
            r && r.why,
            hours,
            rcNote(x),
            x.min.caution && { ...x.min, text: 'Mandatory minimum: ' + low(x.min.caution) },
            ...conditionsOf(x).map(k => ({ ...k, text: 'Mandatory minimum: ' + low(floorText(k)) })),
            note,
            ...notesFor(x).filter(k => k.key),
            ...after,
          ].filter(Boolean),
        ).forEach(k => text(cited(k), k.stop ? { ...small, color: INK } : small));
        rule(4);
      }
    });
    if (short) return;
    const all = notesFor(x),
      notes = once(
        [...all.filter(k => k.key), rcNote(x), ...x.min.notes, note, ...all, hours, ...after].filter(Boolean),
      ),
      from = figureSources(x.row, x.info).map(k => k.cite);
    if (notes.length) {
      y += 2;
      notes.forEach(k => keep(() => text(cited(k), { size: 9, color: k.stop ? INK : SOFT, after: 4 })));
    }
    if (from.length)
      keep(() => text('Statutes behind the figures: ' + from.join('; ') + '.', { size: 9, color: SOFT, after: 4 }));
  }
  /* Boards the defendant has not named. Each rule is stated once, with the authority they share, then the boards it covers and what each cites of its own. */
  function boardLists(k, chosen) {
    const by = new Map();
    k.list
      .filter(m => m.rule.subject.startsWith('lic:') && !chosen.includes(m.rule.subject))
      .forEach(m => {
        const r = m.rule,
          key = JSON.stringify([r.title, r.text, r.needs, r.bars, r.relief, r.duration, m.status, whose(m)]);
        by.set(key, [...(by.get(key) || []), m]);
      });
    return [...by.values()]
      .sort((a, b) => RANK[b[0].status] - RANK[a[0].status] || b.length - a.length)
      .map((l, i) => () => {
        const cites = l.map(m => (m.rule.authority || []).map(a => a.cite)),
          shared = cites[0].filter(q => cites.every(z => z.includes(q))),
          own = l.map((m, n) => [
            boardName(m.rule.subject.slice(4)),
            cites[n]
              .filter(q => !shared.includes(q))
              .map(q => q.replace(/^49 Pa\. Code (?=§)/, ''))
              .join(', '),
          ]);
        if (!i)
          text(`${chosen.some(q => q.startsWith('lic:')) ? 'Other boards' : 'Boards'} with a rule on ${these}`, {
            style: 'medium',
            after: 4,
          });
        ruleBlock(l[0], '', {
          cites: shared,
          boards: own.map(([n, q]) => n + (q ? ' (' + q + ')' : '')).join('; ') + '.',
        });
      });
  }
  /* Licenses and jobs that the defendant has not named, one short entry for each rule. Naming one in the app prints its rules in full. */
  function jobList(k, chosen) {
    const l = bySubject(k.list)
      .filter(q => JOBS.includes(q.subject) && !chosen.includes(q.subject))
      .sort((a, b) => a.label.localeCompare(b.label))
      .flatMap(q => q.items.map(m => [q.label, m]));
    return l.map(([label, m], i) => () => {
      if (!i) {
        text(`${chosen.some(q => JOBS.includes(q)) ? 'Other licenses' : 'Licenses'} and jobs with a rule on ${these}`, {
          style: 'medium',
          after: 1,
        });
        text('In brief. The app prints in full the rules for a license or job that is chosen for the defendant.', {
          size: 9,
          color: SOFT,
          after: 5,
        });
      }
      const top = y,
        r = m.rule,
        needs = m.status === 'depends' && r.needs ? 'If ' + r.needs.replace(/\.?$/, '.') : '';
      text(`${label}: ${low(r.title)}`, { size: 9.5, w: R - M - 74, after: 1 });
      font('medium', 9, TONE[m.status]);
      put(STATUS[m.status], R, top + 8.6, { align: 'right' });
      text(
        [
          several && whose(m) + (/\.$/.test(whose(m)) ? '' : '.'),
          needs,
          maxNote(m),
          m.inchoate && (r.inchoateNote || 'Confirm that this rule reaches an attempt, solicitation or conspiracy.'),
          r.duration && r.duration.replace(/\.?$/, '.'),
          r.relief && 'Relief: ' + r.relief,
          (r.authority || []).map(a => a.cite).join('; ') + '.',
        ]
          .filter(Boolean)
          .join(' '),
        { size: 8.5, color: SOFT, after: 6 },
      );
    });
  }
  function ruleBlock(m, subject, { cites, boards } = {}) {
    const r = m.rule,
      top = y,
      needs = m.status === 'depends' && r.needs ? r.needs.replace(/^applies if\s+/i, '').replace(/\.?$/, '.') : '',
      line = (k, s) => {
        need(26);
        if (k) {
          font('medium', 8.5, SOFT);
          put(k, M, y + 7.8);
        }
        text(s, { size: 9.5, x: M + 54, after: 2 });
      };
    text(r.title, { style: 'medium', size: 10.5, w: R - M - 74, after: 1 });
    font('medium', 9, TONE[m.status]);
    put(STATUS[m.status], R, top + 9, { align: 'right' });
    const about = [subject, several && whose(m), r.duration].filter(Boolean).join('   |   ');
    if (about) text(about, { size: 8.5, color: SOFT, after: 2 });
    text(
      r.text +
        (m.byMax ? ' ' + maxNote(m) : '') +
        (m.inchoate
          ? ' For an attempt, solicitation or conspiracy: ' + (r.inchoateNote || 'confirm that this rule reaches it.')
          : ''),
      { size: 9.5, after: 2 },
    );
    if (needs) {
      line('Applies if', cap(needs));
      r.bars.forEach(([k, t]) => line('', `${k}: ${t}.`));
    }
    if (r.relief) line('Relief', r.relief);
    if (boards) line('Boards', boards);
    const from = cites || (r.authority || []).map(k => k.cite);
    text(from.length ? from.join('; ') + '.' : 'Each board’s own authority is beside its name.', {
      size: 8.5,
      color: SOFT,
      after: 9,
    });
  }
  function client() {
    const p = c.profile,
      big = { size: 11, lw: 190 },
      jail = v.live.some(x => x.range && x.range.min),
      blank = c.prs === null && !scored && v.live.some(x => x.strip);
    if (v.live.length)
      text(
        `This sheet lists what the law allows for ${
          one ? 'the charge' : 'the charges'
        } below and what a conviction could change in your life. It is not a prediction. Your lawyer can tell you what is likely.`,
        { size: 11.5, after: 5 },
      );
    if (v.live.length)
      text(
        (jail
          ? 'A jail or prison sentence in Pennsylvania has a minimum and a maximum. The state’s sentencing guidelines suggest a range for the minimum. '
          : 'Pennsylvania has sentencing guidelines, which suggest a range to the judge. ') +
          (blank
            ? 'The range depends on the charge and on earlier convictions. Your lawyer has not entered a prior record score yet, so it is not shown here.'
            : `The range depends on the charge and on your prior record score, which counts earlier convictions.${
                scoreText
                  ? ` ${
                      c.prs !== null
                        ? `This sheet uses a score of ${c.prs}${scored ? ` (${scored})` : ''}.`
                        : `${cap(scored)}.`
                    }`
                  : ''
              } The ranges are for offenses since January 1, 2024.`),
        { size: 11.5, after: 4 },
      );
    v.live.forEach(x =>
      keep(() => {
        const facts = clientFacts(x),
          [head, rest] = x.row.entry ? nameParts(x) : [clientName(x), ''];
        h2(`${several ? x.id + '. ' : ''}${head}`, several ? 'Charge ' + x.id : 'The charge');
        if (rest) text(rest, { size: 10.5, after: 3 });
        text(
          [x.charge.count && 'Count ' + x.charge.count, x.row.entry ? nameOf(x.row) : 'Entered by its grade only']
            .filter(Boolean)
            .join('   |   '),
          { size: 9.5, color: SOFT, after: 6 },
        );
        if (x.info.raw.ends)
          text(
            `These figures are for an offense on or before ${x.info.raw.ends.through}. The law is different for a later one. Ask your lawyer.`,
            { size: 10.5, after: 6 },
          );
        pair(CLIENT.maximum, ended(tell(x.maxFull)), big);
        if (!(blank && x.strip))
          pair(CLIENT.range, ended(clientRange(x)), {
            ...big,
            notes: [facts && `This counts ${facts}.`, hoursNote(x) && !x.range.min && tell(x.range.hours)].filter(
              Boolean,
            ),
          });
        const [least, ...turns] = clientMinimum(x);
        pair(CLIENT.minimum, least, { ...big, notes: turns, tone: INK });
        pair('Fine', ended(tell(x.fine)), big);
        if (one) {
          y += 1;
          clientNotes(v).forEach(t => text(t, { size: 11, after: 4 }));
        }
      }),
    );
    if (!one && counted)
      keep(() => {
        h2(together() || 'All charges together');
        apart();
        clientTotals(blank);
        y += 1;
        clientNotes(v).forEach(t => text(t, { size: 11, after: 4 }));
      });
    if (c.offer) offerTable();
    if (v.bare.length && !(c.offer && unread(v)))
      text(
        `${one ? 'This charge' : cap(chargesOf(v.bare))} ${
          v.bare.length > 1 ? 'were' : 'was'
        } entered by grade only, so ${
          v.bare.length > 1 ? 'their' : 'its'
        } other effects are not listed here. Ask your lawyer.`,
        { size: 11, after: 4 },
      );
    const { groups: found, help } = clientLines(v, p),
      groups = [],
      head = t => text(t, { style: 'bold', size: 11.5, after: 3 });
    /* Immigration is never boiled down to a line per rule, and the sheet never says what the client's status is. */
    const all = v.consequences.filter(m => m.area === 'immigration'),
      imm = all.filter(m => !m.general),
      grave = [...new Set(imm.filter(m => ANY_SENTENCE.has(m.rule.id)).flatMap(m => m.ids))].sort((a, b) => a - b);
    if (all.length)
      groups.push(() => {
        head('Immigration');
        text(
          `${IMMIGRATION}${
            grave.length
              ? ` ${several ? cap(chargesOf(grave)) : 'This charge'} can do so even with no jail time.`
              : imm.length
              ? ` ${one ? 'This charge raises' : 'These charges raise'} specific immigration questions.`
              : ''
          } Talk with an immigration lawyer before any plea, including a plea to a lesser charge or a program.`,
          { size: 10.5, after: 10 },
        );
      });
    /* A heading keeps its first two lines. After that a group may run onto the next page. A license or job with nothing found for it says so. */
    const named = p.licensed ? p.boards || [] : [],
      say = r => told(r.status, tagged(r.text, r.charges));
    found.forEach(g => {
      const l = g.rows,
        end = () => {
          if (g.note) text(g.note, { size: 10.5, after: 3 });
          y += g.note ? 5 : 7;
        };
      groups.push(() => {
        head(g.name);
        l.slice(0, 2).forEach(say);
        if (l.length < 3) end();
      });
      l.slice(2).forEach((r, i) =>
        groups.push(() => {
          say(r);
          if (i === l.length - 3) end();
        }),
      );
    });
    if (!named.length && v.consequences.length)
      groups.push(() => {
        head('Licenses and jobs');
        text(
          'A state license, such as nursing or real estate, can be affected. So can some jobs, such as banking, insurance, security work and ride-share driving. Tell your lawyer what you do, and about any license you hold or plan to apply for.',
          { size: 10.5, after: 8 },
        );
      });
    if (help.length)
      groups.push(() => {
        head('What may help');
        help.forEach(r => text(led(r.text, r.charges), { size: 10.5, after: 3 }));
        y += 5;
      });
    if (groups.length) {
      const first = groups[0];
      groups[0] = () => {
        text(
          '“Would apply” means the law attaches it to a conviction. “Could apply” means it turns on a fact or on someone’s decision. “Ask” means the answer is not settled.',
          { size: 9.5, color: SOFT, after: 8 },
        );
        first();
      };
      section('What else a conviction could change', groups);
    }
    /* Nothing already answered is asked again. */
    const have = [
        !p.family && 'a custody case',
        !p.housing && 'public housing or benefits',
        !p.military && 'military service',
        !p.publicjob && 'a public job or pension',
      ].filter(Boolean),
      list = l => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' or ' + l[l.length - 1]);
    const asks = [
      !p.noncitizen && 'You are not a U.S. citizen.',
      !p.gun && 'You own or want to own a firearm, or your work requires one.',
      !named.length && 'Your work needs a license, a permit or a background check.',
      !p.cdl && 'You have a commercial driver’s license.',
      !(p.children && p.elder) &&
        `You work with ${list(
          [!p.children && 'children', !p.elder && 'older adults', !p.elder && 'patients'].filter(Boolean),
        )}.`,
      have.length && `You have ${list(have)}.`,
    ].filter(Boolean);
    if (asks.length)
      keep(() => {
        h2(asks.length > 1 ? 'Tell your lawyer if any of these is true' : 'Tell your lawyer if this is true');
        asks.forEach(s => {
          if (!dry) {
            doc.setDrawColor(...SOFT);
            doc.rect(M, y + 1.5, 9, 9);
          }
          text(s, { size: 11, x: M + 18, after: 5 });
        });
      });
    const terms = wordsFor(said);
    if (terms.length)
      keep(() => {
        h2('Words used here');
        terms.forEach(t => text(t, { size: 10.5, after: 3 }));
      });
    /* Lines to write on fill what is left of the page. They never take a page of their own. */
    const room = Math.min(6, Math.floor((FOOT - y - 44) / 24));
    if (room > 1) {
      h2('Your questions');
      for (let i = 0; i < room; i++) {
        y += 24;
        doc.setDrawColor(...LINE);
        doc.setLineWidth(0.7);
        doc.line(M, y, R, y);
      }
    }
  }
  function clientTotals(blank) {
    ORDER.map(k => v.totals.rows.find(r => r.key === k))
      .filter(Boolean)
      .forEach(r => {
        if (r.key === 'range' && blank) return;
        const say = t => (t === '—' ? '' : r.key === 'range' ? rangeWords(t, /^(At least )?\d/.test(t)) : tell(t)),
          a = r.both || r.together,
          same = r.both || r.together === r.apart || /^The same/.test(r.apart);
        pair(
          CLIENT[r.key],
          same
            ? ended(say(a))
            : `${say(a)} if the sentences run at the same time. ${say(r.apart)} if they run one after another.`,
          { size: 11, lw: 190, notes: r.gaps.map(tell) },
        );
      });
  }
}
/* Letters keep their base when a file name cannot hold the accent. */
export function fileName(kind, label) {
  const safe = [...String(label || '')]
    .map(ch => SWAP[ch] || ch)
    .join('')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .slice(0, 40)
    .replace(/^-+|-+$/g, '');
  return `${{ full: 'Full-report', short: 'Short-report', client: 'Client-summary' }[kind]}_${safe || 'case'}.pdf`;
}
export async function makeReport(kind, c, v) {
  const doc = await buildReport(kind, c, v);
  await sharePdf(doc, fileName(kind, doc.caseName));
}
