/* The three PDFs. The full report carries every figure, rule and citation; the short one gives the figures and each area at a glance, in about two pages; the client summary says it plainly. */
import {
  byArea,
  bySubject,
  forClient,
  nameOf,
  gradeText,
  notesFor,
  conditionsOf,
  altsOf,
  altName,
  altText,
  MERGES,
  earlierKinds,
  earlierText,
  rangeAltName,
  rangeAltText,
  floorsBeside,
  linesOf,
  floorText,
  rcNote,
  boardName,
  cap,
  chargesOf,
  whose,
  maxNote,
  needsOf,
  bareNote,
  scoreNote,
  compareView,
  needs,
  pogText,
  fullName,
  started,
  hoursNote,
  unansweredText,
  NO_RULE,
  APART_HEAD,
  STAYS_HEAD,
  unread,
  whole,
  basisOf,
  isContempt,
  isSummary,
  onlyIf,
  outside,
  provisional,
} from './model.js';
import { figureSources } from '../engine/notes.mjs';
import { MIXED } from '../engine/scenarios.mjs';
import { isLater } from '../engine/risks.mjs';
import { clientBlocks } from './risks.js';
import {
  tell,
  ended,
  rangeWords,
  clientRange,
  standIn,
  CLOSED,
  UNCOMPARED,
  NO_CRIME,
  clientMinimum,
  clientNotes,
  clientLines,
  clientOffer,
  clientName,
  clientFacts,
  clientAlt,
  clientRangeAlt,
  tagged,
  led,
  wordsFor,
} from './plain.js';
import { STATUS, RANK, JOBS, subjectOf } from './areas.js';
import { cited as labeled, clientSources, sourcesLine } from './currency.js';
import {
  authority,
  clientStatus,
  foot,
  lawLines,
  openFacts,
  ruleChanges,
  ruleFoot,
  ruleStatus,
  stampWords,
} from './paper.js';
import { version } from './approval.js';
import { EARLIER } from './questions.js';
import { omitted } from './output.js';
import { dayWords } from '../engine/calendar.mjs';
import {
  NOT_ADDED,
  apartForClient,
  endedForClient,
  endedLines,
  lastingFor,
  outOfTotals,
  standing,
  twinLine,
} from './ended.js';
import { sharePdf } from './platform.js';
import { clientWords } from './immigration.js';
import { leftAside } from './settle.js';
import { grouped, tagger } from './tags.js';
import { linksOf } from './reading.js';
import plain from '../../content/plain.json';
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
  TOP = 60, // under the band and the page header
  FOOT = H - 58;
const TITLE = {
  full: 'Sentencing exposure and consequences',
  short: 'Sentencing exposure',
  client: 'What a conviction could mean',
};
/* The client summary's own words for the figures. */
const CLIENT = {
  maximum: 'Longest sentence the law allows',
  ordinary: 'Ordinary longest sentence',
  range: 'What the guidelines suggest',
  probation: 'Probation in the guidelines',
  minimum: 'Shortest sentence the law requires',
  fine: 'Fines',
  ordinaryFine: 'Ordinary fines',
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
    : g === 'Summary' || g === 'Contempt'
    ? gradeText(g)
    : /^18 Pa/.test(g)
    ? 'Grade: see ' + g
    : /^Murder/.test(g)
    ? 'Murder of the ' + (/1st/.test(g) ? 'first' : 'second') + ' degree'
    : /^Same/.test(g)
    ? 'Grade as for the underlying crime'
    : 'Grade ' + gradeText(g);
const ogsLine = x =>
  outside(x)
    ? ''
    : String(x.row.ogs).length < 4
    ? 'OGS ' + x.row.ogs + (provisional(x) ? ' (provisional)' : '')
    : 'OGS taken from another crime';
const low = t => (/^([A-Z]{2}|[A-Z]-\d|U\.S|Act \d)/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));
/* Notes that say what to do in the app, in words for someone who holds only the paper. */
const paper = t =>
  t
    .replace(/^Choose a prior record score/, 'No prior record score chosen')
    .replace(/ (?:Add that crime, then turn on|Set that score on the charge)\b.*$/, '')
    .replace(/^Choose a license.*$/, 'No license or job named');

const EDITION = 'Guidelines, 8th Edition, for offenses on or after January 1, 2024. 204 Pa. Code Ch. 303a.';
const ORDER = ['maximum', 'range', 'probation', 'minimum', 'fine'];
/* “25 years plus 90 days” → months, only to tell which of two terms is longer. */
const length = t =>
    /life/i.test(t || '')
      ? Infinity
      : [...String(t || '').matchAll(/(\d+)\s(year|month|day|hour)/g)].reduce(
          (s, [, n, u]) => s + n * { year: 12, month: 1, day: 1 / 30, hour: 1 / 720 }[u],
          0,
        ),
  and0 = l => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]);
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
        say: `The PDF cannot print ${ch} in the test label. Use other letters.`,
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
    offer = v.side === 'offer',
    side = c.offer ? (offer ? 'The offer' : 'As charged') : '';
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
  /* Page 2 on says whose case it is, which side these pages are about and which section the page is in. “At a glance” gives the page of each section. */
  /* “ (Draft)” beside a statement for the client that no attorney has approved, where another on the sheet is approved. client() sets it. */
  let stamp = () => '';
  let y = 46,
    dry = false,
    now = '',
    said = '',
    quiet = false,
    columns = null,
    flush = 0, // where the first section begins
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
    y = TOP;
    if (columns) {
      quiet = true;
      columns();
      quiet = false;
    }
  };
  const need = h => {
    if (dry) reach = Math.max(reach, y + h);
    else if (y > TOP && y + h > FOOT) page();
  };
  /* What is drawn is kept as a tree of headings, paragraphs, lists and tables in the order it is read. The reading view shows it (reading.js), and the PDF carries it as tags (tags.js).
     node(tag, more, draw): whatever draw() puts on the page belongs to it. more: text, and scope, cols or rows for a cell. */
  const tags = tagger(doc),
    tree = [];
  let into = { tag: 'p', kids: tree };
  const node = (tag, more, draw) => {
    if (dry || quiet) return draw();
    const was = into;
    into = { tag, ...more, kids: [] };
    was.kids.push(into);
    draw();
    into = was;
  };
  /* A line, a bar or a box says nothing by itself. */
  const decor = draw => {
    if (!dry) tags.decor(draw);
  };
  const put = (...x) => {
    if (dry) return;
    if (quiet) return tags.decor(() => doc.text(...x));
    heads[doc.getNumberOfPages()] ??= now;
    said += x[0] + ' ';
    tags.mark(into, () => doc.text(...x));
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
    if (h < FOOT - TOP) need(h);
    fn();
  };
  const font = (style, size, color = INK) => {
    doc.setFont('PS', style);
    doc.setFontSize(size);
    doc.setTextColor(...color);
  };
  const text = (
    s,
    { style = 'normal', size = 10, color = INK, x = M, w = R - x, lead = 1.38, after = 0, as = 'p' } = {},
  ) => {
    font(style, size, color);
    const h = size * lead * (tight ? 0.96 : 1),
      all = clean(s);
    node(as, { text: all, soft: as === 'p' && color === SOFT }, () =>
      doc.splitTextToSize(all, w).forEach(l => {
        need(h);
        font(style, size, color);
        put(l, x, y + size * 0.82);
        y += h;
      }),
    );
    y += after * air;
  };
  const rule = (gap = 8) => {
    decor(() => {
      doc.setDrawColor(...LINE);
      doc.setLineWidth(0.7);
      doc.line(M, y, R, y);
    });
    y += gap * (tight ? 0.8 : 1);
  };
  /* A dash at the left and its words beside it. */
  const bullet = (s, { size = 10.5, x = M, after = 3, lead = 1.38 } = {}) =>
    node('li', {}, () => {
      need(size * 1.5);
      font('normal', size, SOFT);
      decor(() => doc.text('–', x, y + size * 0.82));
      text(s, { size, lead, x: x + 12, after, as: 'span' });
    });
  /* The full report is long, so each section is also a bookmark in the PDF. */
  const mark = s => {
    if (pageOf[s]) return;
    pageOf[s] = doc.getNumberOfPages();
    if (kind === 'full') doc.outline.add(null, clean(s).replace(/\u00a0/g, ' '), { pageNumber: pageOf[s] });
  };
  const h2 = (s, over = s) => {
    if (y > TOP && y !== flush) y += (kind === 'client' ? 10 : 14) * air;
    if (!dry) {
      now = over;
      need(24);
      mark(s);
    }
    text(s, { style: 'bold', size: kind === 'client' ? 13 : 14, after: kind === 'client' ? 3 : 5, as: 'h2' });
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
  const wide = (s, style, size) => {
    font(style, size);
    return doc.getTextWidth(clean(s));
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
    let at = top + a.length * h + 2;
    node('tr', {}, () => {
      node('th', { text: clean(k), scope: 'row' }, () => lines(b, M, top + size * 0.82, size, h, 'normal', SOFT));
      node('td', {}, () => {
        if (val) node('p', { text: clean(val) }, () => lines(a, M + lw, top + size * 0.82, size, h, 'medium', INK));
        n.forEach((l, i) => {
          node('p', { text: clean(notes[i]) }, () =>
            lines(l, M + lw, at + (size - 1) * 0.82, size - 1, g, 'normal', tone),
          );
          at += l.length * g + 2;
        });
      });
    });
    y = top + Math.max(body, b.length * h) + 4;
    rule(5);
  };
  /* The bar is a picture. Its words stand in the tree as the text of that picture. */
  const bar = view => {
    const q = view.bar;
    if (!q) return;
    if (dry) {
      y += 39;
      return;
    }
    const w = R - M,
      X = m => M + Math.min(1, m / q.max) * w,
      half = !q.life && q.kind !== 'probation';
    const box = (a1, a2, col) => {
      doc.setFillColor(...col);
      doc.rect(X(a1), y, Math.max(2, X(a2) - X(a1)), 16, 'F');
    };
    const draw = () => {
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
        if (half) {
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
        if (half) doc.text(q.say.half, X(q.half), y, { align: 'center' });
        doc.text(q.say.max + ' maximum', R, y, { align: 'right' });
      }
    };
    const words = q.life
      ? 'Bar: life.'
      : `Bar from 0 to ${q.say.max} maximum${
          [
            q.hi !== undefined && view.range && `the standard range, ${view.range.words}`,
            q.floor && `the mandatory minimum, ${view.min.text}`,
            half && `a line at ${q.say.half}, half of the maximum`,
          ]
            .filter(Boolean)
            .map(t => ', with ' + t)
            .join('') || ''
        }.`;
    node('figure', { text: clean(words) }, () => tags.mark(into, draw));
    y += 12;
  };
  /* Label above value, three across. A mark beside a label is the color of that part of the bar. */
  const grid = (cells, cols = 3) => {
    const w = (R - M) / cols;
    for (let i = 0; i < cells.length; i += cols) {
      const row = cells.slice(i, i + cols).map(([k, val, color, dot]) => {
          font('medium', 10);
          return { k, val, color, dot, l: doc.splitTextToSize(clean(val), w - 14) };
        }),
        h = 13 + Math.max(...row.map(c => c.l.length)) * 13 + 7;
      need(h);
      row.forEach((c, j) => {
        const thin = c.dot === TONE.yes;
        if (c.dot)
          decor(() => {
            doc.setFillColor(...c.dot);
            doc.rect(M + j * w, y + (thin ? 0.6 : 1.6), thin ? 2.4 : 7, thin ? 9 : 7, 'F');
          });
        node('tr', {}, () => {
          node('th', { text: clean(c.k), scope: 'row' }, () => {
            font('normal', 8.5, SOFT);
            put(c.k, M + j * w + (c.dot ? (thin ? 6 : 11) : 0), y + 8);
          });
          node('td', { text: clean(c.val) }, () => {
            font('medium', 10, c.color || INK);
            c.l.forEach((l, n) => put(l, M + j * w, y + 21.5 + n * 13));
          });
        });
      });
      y += h;
    }
  };
  const X2 = M + 150,
    X3 = M + 327,
    CW = 168; // the two columns of a table
  /* The six columns of the answer: a name, the word Concurrent or Consecutive, and the four figures. */
  const AX = [M, M + 136, M + 194, M + 286, M + 356, M + 409],
    AW = [132, 56, 88, 66, 50, 95],
    AT = 1.27, // the height of a line there
    HEADS = ['Guideline range for the minimum', 'Mandatory minimum', 'Maximum', 'Fine'];

  const one = v.live.length === 1,
    these = one ? 'this charge' : 'these charges',
    counted = !!v.totals && v.totals.counted.length > 0;
  const scored = v.live
    .filter(x => x.charge.own !== null && x.charge.own !== undefined && x.charge.own !== c.prs)
    .map(x => (several ? 'charge ' + x.id + ' ' : '') + 'scored at ' + x.charge.own)
    .join(', ');
  /* A score says nothing about charges that the guidelines do not cover. */
  const scoreText =
    v.live.length && v.live.every(outside)
      ? ''
      : c.prs !== null
      ? `Prior record score ${c.prs}, ${basisOf(c)}${scored ? ` (${scored})` : ''}`
      : scored
      ? cap(scored)
      : '';
  const together = () => {
    const t = v.totals;
    return !t || !t.counted.length || !several ? '' : t.left.length ? cap(chargesOf(t.counted)) + ' only' : '';
  };
  const cited = k => `${paper(k.text)}${k.cite ? ' ' + labeled(k.cite) + '.' : ''}`;
  const once = l => {
    const seen = new Set();
    return l.filter(k => !seen.has(k.text) && seen.add(k.text));
  };

  /* ---- what every page says at its top ---- */
  const lawyer = kind !== 'client';
  const band = () => {
    decor(() => {
      doc.setFillColor(...FILL);
      doc.rect(M - 8, 20, R - M + 16, 14.5, 'F');
    });
    const right = `${offer ? 'Offer' : 'As charged'} | version ${version}`,
      left = stampWords(kind);
    font('medium', 7.6, INK);
    const size = Math.min(7.6, (7.6 * (R - M - 10)) / (doc.getTextWidth(left) + doc.getTextWidth(right)));
    font('medium', size, INK);
    put(left, M, 30);
    put(right, R, 30, { align: 'right' });
  };
  node('p', { text: `${stampWords(kind)} ${offer ? 'Offer' : 'As charged'} | version ${version}` }, band);

  /* ---- the heading: the side with its counts, the score and how it is known, the days ---- */
  const chargesIn = v.views.length ? ': ' + chargesOf(v.views.map(x => x.id)) : '',
    days = c.dates || {},
    day = (name, d) => `${name}: ${d ? dayWords(d) : 'not entered'}`,
    /* A count can have a day of its own. */
    apartDays = v.views
      .map(x => [x.id, (x.charge.facts || {}).offenseDate || ''])
      .filter(([, d]) => d && d !== days.offense),
    offense =
      !days.offense && apartDays.length === v.views.length && v.views.length === 1
        ? day('Offense', apartDays[0][1])
        : day('Offense', days.offense) + apartDays.map(([id, d]) => `; charge ${id}, ${dayWords(d)}`).join('');
  const top = y;
  text(TITLE[kind], { style: 'bold', size: 19, lead: 1.2, after: 3, as: 'h1' });
  /* The name of the case and the day stand at the right of the title where they fit. */
  const beside0 = [label, 'Printed ' + today].filter(Boolean),
    room0 = R - M - 24 - wide(TITLE[kind], 'bold', 19),
    fits0 = beside0.every(t => wide(t, 'normal', 8.8) <= room0);
  if (fits0)
    beside0.forEach((t, i) =>
      node('p', { text: clean(t), soft: true }, () => {
        font('normal', 8.8, SOFT);
        put(clean(t), R, top + (beside0.length > 1 ? 7.5 : 16) + i * 11.5, { align: 'right' });
      }),
    );
  else text(beside0.join('   |   '), { size: 8.8, color: SOFT, after: 1 });
  if (lawyer) {
    text(
      [
        (offer ? 'The offer' : 'As charged') + (several || c.offer ? chargesIn : ''),
        scoreText || (v.live.some(x => x.strip) && 'No prior record score chosen'),
      ]
        .filter(Boolean)
        .join('   |   '),
      { style: 'medium', size: 10.5, after: 2 },
    );
    text([offense, day('Plea hearing', days.hearing), day('Sentencing', days.sentencing)].join('   |   '), {
      size: 8.8,
      color: SOFT,
      after: 1,
    });
    const kinds = earlierKinds(c);
    if (kinds.length)
      text(
        `Earlier convictions: ${kinds
          .map(k => `${low(EARLIER[k].label.replace(/^Earlier /, ''))}, ${low(earlierText(c, k))}`)
          .join('; ')}.`,
        { size: 8.8, color: SOFT, after: 1 },
      );
  }
  const sources = lawyer ? [EDITION, sourcesLine(c)].filter(Boolean).join(' ') : clientSources(c),
    sided = !lawyer && (offer ? 'The offer' : 'As charged') + (several ? chargesIn : '');
  if (sided) {
    const at = y;
    text(sided, { style: 'medium', size: 10.5, after: 3 });
    if (wide(sided, 'medium', 10.5) + wide(sources, 'normal', 8.5) + 20 <= R - M)
      node('p', { text: clean(sources), soft: true }, () => {
        font('normal', 8.5, SOFT);
        put(clean(sources), R, at + 8.6, { align: 'right' });
      });
    else text(sources, { size: 8.5, color: SOFT, after: 5 });
  } else text(sources, { size: 8.5, color: SOFT, after: 5 });
  /* How a charge ended, where that is not a conviction with a sentence. It stands on the first page, because it decides what the figures hold. */
  (lawyer ? endedLines(v).map(x => x.text) : endedForClient(v)).forEach(t =>
    text(t, { style: 'medium', size: lawyer ? 9.5 : 10.5, after: 3 }),
  );
  const dropped = offer ? omitted(c) : [];
  if (lawyer && dropped.length)
    text(`${cap(chargesOf(dropped))} as filed ${dropped.length > 1 ? 'are' : 'is'} not in the offer.`, {
      style: 'medium',
      size: 9.5,
      after: 3,
    });
  if (!v.live.length)
    text(
      lawyer
        ? 'No charge is left here that could bring a sentence.'
        : 'No charge is left here that could bring a sentence. Ask your lawyer what else to expect.',
      { style: 'medium', size: lawyer ? 9.5 : 10.5, after: 3 },
    );
  /* Counts of an older list that this version cannot calculate (settle.js). */
  const lacks = leftAside(c, v.side, kind === 'client');
  if (lacks) text(lacks, { style: 'medium', size: 9.5, after: 4 });
  y += 2;
  rule(7);
  flush = y;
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
    decor(() => {
      font('normal', 9.5, SOFT);
      doc.text(String(to), R, k.y + 8.2, { align: 'right' });
    });
    doc.link(M, k.y - 2, R - M, k.h, { pageNumber: to });
  });
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    if (i > 1) {
      quiet = true;
      band();
      quiet = false;
      /* The name and the side are always there. Where a long name needs the room, the date gives way first and then the title. */
      font('normal', 8, SOFT);
      const room = R - M - (heads[i] ? doc.getTextWidth(heads[i]) + 14 : 0),
        lead = [
          [label, side, TITLE[kind], today],
          [label, side, TITLE[kind]],
          [label, side],
        ].map(l => l.filter(Boolean).join('   |   ')),
        fits = lead.find(t => doc.getTextWidth(t) <= room) || lead[2];
      decor(() => {
        doc.setFontSize(Math.min(8, (8 * room) / Math.max(1, doc.getTextWidth(fits))));
        doc.text(fits, M, 47);
        font('normal', 8, SOFT);
        if (heads[i]) doc.text(heads[i], R, 47, { align: 'right' });
      });
    }
    /* The foot belongs to the last page. On the others it is decoration, so it is read once. */
    quiet = i < n;
    foot(kind, c).forEach((t, k) => {
      font('normal', 8, SOFT);
      const size = Math.min(8, (8 * (R - M)) / doc.getTextWidth(t));
      font('normal', size, SOFT);
      node('p', { text: clean(t), soft: true }, () => put(t, M, H - 42 + 10 * k));
    });
    quiet = false;
    decor(() => {
      font('normal', 8, SOFT);
      doc.text(`${i} of ${n}`, R, H - 32, { align: 'right' });
    });
  }
  doc.reading = Object.assign(grouped(tree), {
    title: [label, TITLE[kind]].filter(Boolean).join(': '),
    links: linksOf(v),
  });
  tags.close(doc.reading);
  return doc;

  /* Only function declarations may follow the return above. */
  /* One row of a table: a label and two columns, or one value across both. Each column can carry its own notes, and a row never splits between pages. */
  function cols(k, left, right, { gaps = [], under = [[], []], tone = [INK, INK] } = {}) {
    const wide = right === null,
      a = wrap(left, wide ? R - X2 : CW, 'medium', 10),
      b = wide ? [] : wrap(right, CW, 'medium', 10),
      kl = wrap(k, 144, 'normal', 9.2),
      small = (l, w) => l.map(g => [g, wrap(g, w, 'normal', 8.5)]),
      na = small(under[0], CW),
      nb = small(under[1], CW),
      below = small(gaps, R - X2),
      count = l => l.reduce((n, [, t]) => n + t.length, 0);
    const tall = (l, n) => l.length * 13.2 + count(n) * 11.6,
      body = Math.max(tall(a, na), tall(b, nb), kl.length * 13.2);
    need(body + count(below) * 11.6 + 8);
    const top = y,
      notes = (l, x, at) =>
        l.forEach(([g, t]) => {
          node('p', { text: clean(g), soft: true }, () => lines(t, x, at + 7.5, 8.5, 11.6, 'normal', SOFT));
          at += t.length * 11.6;
        }),
      side = (words, l, x, n, color) =>
        node('td', wide ? { cols: 2 } : {}, () => {
          node('p', { text: clean(words) }, () => lines(l, x, top + 8.5, 10, 13.2, 'medium', color));
          notes(n, x, top + l.length * 13.2);
        });
    node('tr', {}, () => {
      node('th', { text: clean(k), scope: 'row', rows: below.length ? 2 : 1 }, () =>
        lines(kl, M, top + 8.5, 9.2, 13.2, 'normal', SOFT),
      );
      side(left, a, X2, na, tone[0]);
      if (!wide) side(right, b, X3, nb, tone[1]);
    });
    if (below.length) node('tr', {}, () => node('td', { cols: 2 }, () => notes(below, X2, top + body)));
    y = top + body + count(below) * 11.6 + 2;
    rule(5);
  }
  function columnHeads(p, q) {
    font('normal', 8.5, SOFT);
    node('tr', { head: true }, () => {
      node('td', {}, () => {});
      node('th', { text: p, scope: 'col' }, () => put(p, X2, y + 7));
      node('th', { text: q, scope: 'col' }, () => put(q, X3, y + 7));
    });
    y += 13;
    rule(5);
  }

  /* ---- the answer: every count, then every total, each with its four figures on one line ---- */
  /* One line of it. cells: [{ col, to, tag, scope, rows, words: [{ t, style, size, color }] }] */
  function answerLine(cells, { head = false, after = 4.5, ruled = true } = {}) {
    const laid = cells.map(q => {
        const to = q.to ?? q.col,
          w = AX[to] + AW[to] - AX[q.col];
        return {
          ...q,
          to,
          parts: q.words
            .filter(p => p && p.t)
            .map(p => {
              const k = { style: 'normal', size: 8.5, color: SOFT, ...p };
              return { ...k, t: clean(k.t), l: wrap(k.t, w, k.style, k.size) };
            }),
        };
      }),
      tall = q => q.parts.reduce((s, p) => s + p.l.length * p.size * AT, 0),
      h = Math.max(...laid.map(tall));
    need(h + 6);
    const top = y;
    node('tr', { head }, () =>
      laid.forEach(q =>
        node(
          q.tag || 'td',
          { scope: q.tag === 'th' ? q.scope || (head ? 'col' : 'row') : '', cols: q.to - q.col + 1, rows: q.rows },
          () => {
            let at = top;
            q.parts.forEach(p => {
              node(q.parts.length > 1 ? 'p' : 'span', { text: p.t }, () =>
                lines(p.l, AX[q.col], at + p.size * 0.82, p.size, p.size * AT, p.style, p.color),
              );
              at += p.l.length * p.size * AT;
            });
          },
        ),
      ),
    );
    y = top + h + (ruled ? 1.5 : 0);
    if (ruled) rule(after);
  }
  function answerHead(name) {
    answerLine(
      [
        { col: 0, to: 1, tag: 'th', words: [{ t: name }] },
        ...HEADS.map((t, i) => ({ col: 2 + i, tag: 'th', words: [{ t }] })),
      ],
      { head: true },
    );
  }
  /* “66 to 78 months (5 years 6 months to 6 years 6 months)” → the months, and the years for the line under them. An open end in whole years reads “At least 25 years”, as on the charge itself. */
  function inYears(t) {
    const open = /^\d+ months \((\d+ years?)\) or more$/.exec(t);
    if (open) return ['At least ' + open[1], ''];
    const m = /^(.*?) \(([^()]*(?:year|month)[^()]*)\)(.*)$/.exec(t);
    return m ? [m[1] + m[3], `(${m[2]})`] : [t, ''];
  }
  /* The four figures of a total or of another result, as the words of four cells. big: the ordinary result, with its years. */
  function four(t, side, big) {
    const of = k => (t[k] ? t[k].both || t[k][side] || '' : ''),
      main = t => ({ t, style: big ? 'medium' : 'normal', size: big ? 10 : 9, color: INK }),
      jail = of('range').replace(/^(?:—|Probation only)$/, ''),
      prob = of('probation').replace(/^(?:—|None)$/, ''),
      [months, years] = inYears(jail || (prob ? prob + ' of probation' : '–'));
    return [
      [main(months), big && years && { t: years }, jail && prob && { t: `and ${inYears(prob)[0]} of probation` }],
      [
        main(
          of('minimum')
            .replace(/^None on .*$/, 'None found')
            .replace(/^Depends on the facts of (charges? .*)$/, 'Depends ($1)') || '–',
        ),
      ],
      [main(of('maximum') || '–')],
      [main(of('fine') || '–')],
    ].map(l => l.filter(Boolean));
  }
  /* The figures by their keys, from the rows of a total. */
  function byKey(t) {
    return Object.fromEntries(t.rows.map(r => [r.key, r]));
  }
  /* The other results that change a figure of t, in the order they are told: one that fits what was entered comes first. */
  function othersOf(t) {
    const alts = byRows(t).flatMap(r => linesOf(r).filter(a => a.alt));
    return (t.scenarios || [])
      .filter(s => alts.some(a => a.id === s.id))
      .map(s => ({
        ...s,
        fits: s.status !== 'open',
        notes: [...new Set(alts.filter(a => a.id === s.id).flatMap(a => a.gaps))].filter(g => g !== MIXED),
        mixed: alts.some(a => a.id === s.id && a.gaps.includes(MIXED)),
      }))
      .sort((a, b) => b.fits - a.fits);
  }
  /* The grade, the gravity score or the record score that a result has instead: “F-2, OGS 12”. */
  function raised(s) {
    return [
      ...new Set(
        v.live.flatMap(x =>
          x.ranges
            .filter(b => b.id === s.id)
            .map(b =>
              [
                b.grade && b.grade !== x.row.grade && gradeText(b.grade),
                b.ogs && b.ogs !== x.row.ogs && 'OGS ' + b.ogs,
                b.prs !== undefined && b.prs !== x.row.prs && 'PRS ' + b.prs,
              ]
                .filter(Boolean)
                .join(', '),
            ),
        ),
      ),
    ]
      .filter(Boolean)
      .join('; ');
  }
  /* Another result, whole: its four figures in both orders. What is the same in both stands once. */
  function otherLine(s, alone, name = altName(s)) {
    const [a, b] = [four(s, 'together'), four(s, 'apart')],
      same = a.map((p, i) => p.map(w => w.t).join('|') === b[i].map(w => w.t).join('|')),
      once = same.every(Boolean),
      title = [{ t: name, size: 8.8, color: INK, style: s.fits ? 'medium' : 'normal' }, { t: raised(s) }],
      notes = () =>
        s.notes.length &&
        answerLine([{ col: 0, to: 5, words: s.notes.map(t => ({ t: paper(t), size: 8.3 })) }], { after: 4 });
    keep(() => {
      if (once) {
        answerLine(
          [
            { col: 0, to: alone ? 1 : 0, tag: 'th', words: title },
            ...(alone ? [] : [{ col: 1, tag: 'th', words: [{ t: 'Either way' }] }]),
            ...a.map((words, i) => ({ col: 2 + i, words })),
          ],
          { ruled: !s.notes.length },
        );
        return notes();
      }
      const high = (words, col) =>
          words.reduce(
            (h, p) => h + wrap(p.t, AW[col], p.style || 'normal', p.size || 8.5).length * (p.size || 8.5) * AT,
            0,
          ),
        top = y,
        rows = [a, b].map(l => Math.max(8.5 * AT, ...l.map((w, i) => (same[i] ? 0 : high(w, 2 + i))))),
        whole = Math.max(
          high(
            title.filter(p => p.t),
            0,
          ),
          ...a.map((w, i) => (same[i] ? high(w, 2 + i) : 0)),
        );
      need(Math.max(rows[0] + rows[1], whole) + 6);
      answerLine(
        [
          { col: 0, tag: 'th', rows: 2, words: title },
          { col: 1, tag: 'th', words: [{ t: 'Concurrent' }] },
          ...a.map((words, i) => ({ col: 2 + i, words, rows: same[i] ? 2 : 1 })),
        ],
        { ruled: false },
      );
      y = top + rows[0];
      answerLine(
        [
          { col: 1, tag: 'th', words: [{ t: 'Consecutive' }] },
          ...b.map((words, i) => ({ col: 2 + i, words })).filter((_, i) => !same[i]),
        ],
        { ruled: false },
      );
      y = Math.max(top + rows[0] + rows[1], top + whole) + 1.5;
      if (s.notes.length) y += 1;
      else rule(4.5);
      notes();
    });
  }
  /* The figures of one charge as it was entered. */
  function countLine(x) {
    const r = x.range,
      [name, rest] = nameParts(x),
      left = several && !x.counted && outOfTotals(v).find(l => l.id === x.id),
      [months, years] = r ? inYears(r.words) : ['', ''],
      figure = (t, color = INK) => ({ t, style: 'medium', size: 10, color });
    keep(() =>
      answerLine([
        {
          col: 0,
          to: 1,
          tag: 'th',
          words: [
            { t: (several ? x.id + '. ' : '') + name, style: 'medium', size: 10, color: INK },
            { t: rest },
            {
              t: [
                nameOf(x.row),
                x.row.entry && gradeLine(x.row.grade).replace(/^Grade (?=[FM]\b)/, ''),
                !x.row.none && ogsLine(x),
                x.prs !== null && !outside(x) && !x.row.none && 'PRS ' + x.prs,
                x.charge.count && 'count ' + x.charge.count,
              ]
                .filter(Boolean)
                .join(', '),
            },
            x.applied.length && { t: x.applied.join('; '), color: INK },
            NOT_ADDED[x.outcome]
              ? { t: NOT_ADDED[x.outcome], color: INK }
              : left && { t: `Not in the totals${left.why ? `: ${left.why}` : ''}.`, color: INK },
          ],
        },
        {
          col: 2,
          words: r
            ? [figure(months), years && { t: years }, r.rc && !x.noRc && { t: 'or restrictive probation, if eligible' }]
            : [{ t: paper(needs(x)), color: INK }],
        },
        ...(x.row.none
          ? [3, 4, 5].map(col => ({ col, words: [figure('–')] }))
          : [
              { col: 3, words: [figure(x.min.text, TONE[x.min.tone] === SOFT ? INK : TONE[x.min.tone])] },
              { col: 4, words: [figure(x.maxFull)] },
              { col: 5, words: [figure(x.fine)] },
            ]),
      ]),
    );
  }
  function answer() {
    const on = v.live.filter(x => !x.row.none);
    if (!v.live.length) return;
    const t = several ? (counted ? v.totals : null) : on.length ? v.live[0].solo : null,
      many = several && counted && v.totals.counted.length > 1,
      others = t ? othersOf(t) : [],
      heads = () => answerHead('Charge');
    keep(() => {
      const title = !several
        ? 'The charge'
        : v.live.length === v.views.length
        ? 'All charges'
        : cap(chargesOf(v.live.map(x => x.id)));
      if (kind === 'full') h2(title);
      else text(title, { style: 'bold', size: 11.5, after: 3, as: 'h2' });
      heads();
      columns = heads;
      countLine(v.live[0]);
    });
    columns = heads;
    v.live.slice(1).forEach(countLine);
    const line = s => otherLine(s, !many);
    others.filter(s => s.fits).forEach(line);
    if (several && t) {
      const name = others.some(s => s.fits) ? 'Otherwise ' : '',
        /* Where another result is open, these are called what they are. */
        ordinary = others.length && !name ? ', ordinary' : '',
        which = t.left.length ? ', ' + chargesOf(t.counted) : '',
        rows = byKey(t);
      keep(() =>
        (many
          ? [
              ['Concurrent' + ordinary + which, 'together'],
              ['Consecutive' + ordinary + which, 'apart'],
            ]
          : [[cap(chargesOf(t.counted)) + ' only' + ordinary, 'together']]
        ).forEach(([word, side]) =>
          answerLine([
            {
              col: 0,
              to: 1,
              tag: 'th',
              words: [{ t: name ? name + low(word) : word, style: 'medium', size: 10, color: INK }],
            },
            ...four(rows, side, true).map((words, i) => ({ col: 2 + i, words })),
          ]),
        ),
      );
    }
    /* What is still open stands right under the figures it can change, before the other results. */
    const open = openFacts(c, v);
    if (open.list.length)
      keep(() => {
        const at = y;
        node('tr', {}, () =>
          node('td', { cols: 6 }, () => {
            y += 2;
            text(`Unresolved. Do not quote ${many ? 'a single total' : 'these figures as final'}.`, {
              style: 'bold',
              size: 10,
              x: M + 10,
              after: 1,
            });
            text(
              `Still open: ${open.list.join('; ')}. Each can change a figure here.${
                open.proof ? ' A higher minimum also needs the notice and the proof that its statute asks for.' : ''
              }`,
              { size: 9.2, x: M + 10, after: 3 },
            );
          }),
        );
        decor(() => {
          doc.setFillColor(...TONE.depends);
          doc.rect(M, at + 1.5, 2.4, y - at - 4, 'F');
        });
        y += 1;
        rule(4.5);
      });
    others.filter(s => !s.fits).forEach(line);
    columns = null;
    if (others.some(s => s.mixed)) text(MIXED, { size: 8.5, color: SOFT, after: 3 });
    /* What the totals take for granted. */
    const small = { size: 8.5, color: SOFT, after: 2 };
    if (several && t) {
      [...new Set(byRows(t).flatMap(r => r.gaps))].forEach(g =>
        text(paper(g.replace(/^It could be higher/, 'The mandatory minimum could be higher')), small),
      );
      if (v.notes.includes(MERGES)) text(cited(MERGES), small);
      v.live
        .filter(x => x.twin)
        .forEach(x => text([twinLine(x), cap(x.twin.cite) + '.', x.twin.more].filter(Boolean).join(' '), small));
    }
    if (on.length) text(`Authority: ${authority(v)}.`, { ...small, after: 4 });
  }
  function byRows(t) {
    return ORDER.map(k => t.rows.find(r => r.key === k)).filter(Boolean);
  }

  /* Two counts from one drive, trip or crash, for the client: what is counted, what else the totals show, and why. */
  function apart() {
    apartForClient(v).forEach(t => text(t, { size: 10.5, after: 5 }));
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
          /* The name of a summary offense already says so. */
          kind !== 'client' &&
            z.row.entry &&
            !isSummary(z) &&
            !isContempt(z) &&
            low(gradeLine(z.row.grade)).replace(/^grade /, ''),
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
    /* A side can be empty because nothing was added to it, or because no charge on it brings a conviction. */
    const none = (v, left, never) => (v.live.length ? '' : v.views.length ? left : never),
      waiting =
        !x.a.live.length && !x.b.live.length && x.a.views.length && x.b.views.length
          ? ['No charge on either side would bring a conviction, so nothing is compared here.']
          : [
              none(
                x.a,
                'Every charge as filed ended without a conviction, so nothing is compared here.',
                'The charges as filed have not been entered yet.',
              ),
              none(
                x.b,
                'No charge in the offer would bring a conviction, so nothing is compared here.',
                'The charges in the offer have not been entered yet.',
              ),
            ].filter(Boolean);
    /* A protection order and a contempt case stand there whatever else can be compared. */
    const separate = () =>
      x.apart.forEach((t, i) =>
        keep(() => {
          if (!i) {
            y += 5;
            text(APART_HEAD, { style: plain ? 'bold' : 'medium', size: plain ? 11.5 : 10, after: plain ? 3 : 4 });
            if (!plain) rule(5);
          }
          plain ? text(t.client, { size: 10.5, x: M + 14, after: 4 }) : beside(t);
        }),
      );
    if (x.empty) {
      keep(() => {
        h2('What the offer changes');
        text(plain ? [...waiting, ...(x.closed ? [UNCOMPARED] : []), 'Ask your lawyer.'].join(' ') : x.empty, {
          size: plain ? 11 : 9.5,
          after: 7,
        });
      });
      return separate();
    }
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
    columns = () => columnHeads('As charged', 'Offer');
    x.figures.slice(1).forEach(row);
    columns = null;
    separate();
    if (plain) return offerLines(x);
    if (x.blind) return keep(() => text(x.blind, foot));
    /* When both sides lead with the same rule, the difference is in the rules behind it, so those are named. */
    const some = l => l.slice(0, 4).join('; ') + (l.length > 4 ? `; and ${l.length - 4} more` : ''),
      alike = m => m.a.status === m.b.status && m.a.headline === m.b.headline,
      words = q =>
        q.status !== 'none' ? `${STATUS[q.status]}. ${q.headline}` : q.headline === NO_RULE ? NO_RULE : 'None found';
    /* After the separate cases the areas need a heading of their own, so that none of them reads as a separate case. */
    const own = x.apart.length > 0 && x.moved.length > 0;
    if (x.limits.length || own)
      keep(() => {
        y += own ? 5 : 2;
        if (own) text('Consequences that change', { style: 'medium', size: 10, after: 4 });
        x.limits.forEach(t => text(t, { size: 9.5, after: 4 }));
        if (x.moved.length) {
          y += own ? 0 : 3;
          columnHeads(...x.heads);
        }
      }, 40);
    columns = () => columnHeads(...x.heads);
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
    node('tr', {}, () => {
      node('th', { text: clean(t.title), scope: 'row' }, () => lines(kl, M, top + 8.5, 9.2, 13.2, 'normal', SOFT));
      node('td', { text: clean(t.text + (t.cite ? ' ' + t.cite + '.' : '')) }, () =>
        lines(l, X2, top + 8.4, 9, 12.2, 'normal', INK),
      );
    });
    y = top + h + 2;
    rule(5);
  }
  /* For the client: what leaves the list with the offer, what joins it, what reads differently, what no plea takes away, and what stays. */
  function offerLines(x) {
    const plain = r => bullet(r.text + stamp(r)),
      marked = r => told(r.status, r.text + stamp(r));
    const list = (title, l, draw, most = l.length) => {
      if (!l.length) return;
      l.slice(0, most).forEach((r, i) =>
        keep(() => {
          if (!i) {
            y += 5;
            text(title, { style: 'bold', size: 11.5, after: 3, as: 'h3' });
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
    list('Listed now, but not if you take the offer', o.gone, plain);
    list(gapA ? 'Listed for the offer' : 'Listed only if you take the offer', o.added, marked);
    list('Different with the offer', o.other, marked);
    list('What may help with the offer', o.help, plain);
    list(
      'Still possible if you take the offer',
      o.still.map(t => ({ text: t })),
      plain,
    );
    list('Would apply with or without the offer', o.sure, plain, 6);
    list('Could apply with or without the offer', o.maybe, plain, 6);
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
    node('li', {}, () => {
      font('medium', 9.5, TONE[status]);
      node('b', { text: SAY[status] + ':' }, () => put(SAY[status], M, y + 8.8));
      text(s, { size: 10.5, x: M + 74, after: 3, as: 'span' });
    });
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
    if (paged && !more)
      decor(() => {
        font('normal', 8.5, SOFT);
        doc.text('Page', R, y - 7, { align: 'right' });
      });
    rows.forEach(k => {
      font('normal', 9.5);
      const names = doc.splitTextToSize(clean(k.label), 142);
      const plain = (k.status === 'none' || k.status === 'off') && k.headline !== NO_RULE,
        x2 = M + 150,
        x3 = M + 203,
        by = cites && !plain ? behind(k) : '';
      font('normal', 8.5);
      const small = by
        ? doc.splitTextToSize(
            clean(by)
              .split('; ')
              .map(t => (doc.getTextWidth(t) <= RT - x3 ? t.replace(/ /g, '\u00a0') : t))
              .join('; '),
            RT - x3,
          )
        : [];
      font('normal', 9.5);
      const l = plain ? [] : doc.splitTextToSize(clean(k.headline), RT - x3),
        h = Math.max(names.length * L1, Math.max(1, l.length) * L1 + small.length * L2);
      need(h + 6);
      if (paged && !dry) refs.push({ label: k.label, page: doc.getNumberOfPages(), y, h: h + 4 });
      node('tr', {}, () => {
        font('normal', 9.5, SOFT);
        node('th', { text: clean(k.label), scope: 'row' }, () => names.forEach((t, i) => put(t, M, y + 8.2 + i * L1)));
        font('medium', 9.5, TONE[k.status]);
        node('td', { text: STATUS[k.status] }, () => put(STATUS[k.status], x2, y + 8.2));
        node('td', {}, () => {
          font('normal', 9.5, INK);
          if (l.length) node('p', { text: clean(k.headline) }, () => l.forEach((t, i) => put(t, x3, y + 8.2 + i * L1)));
          font('normal', 8.5, SOFT);
          if (small.length)
            node('p', { text: clean(by), soft: true }, () =>
              small.forEach((t, i) => put(t, x3, y + 7.6 + l.length * L1 + i * L2)),
            );
        });
      });
      y += h + 2;
      rule(4.5);
    });
  }
  /* What has a deadline, or has to be asked before one can be known, comes before every figure. Each notice is kept whole, with a bar beside it. */
  function beside1(draw, tone) {
    keep(() => {
      const top = y,
        page = dry || doc.getNumberOfPages();
      draw();
      decor(() => {
        if (page !== doc.getNumberOfPages()) return;
        doc.setFillColor(...tone);
        doc.rect(M, top + 1, 2.4, y - top - 7, 'F');
      });
    });
  }
  /* What is due or has to be asked today, one line each, before the figures. The rule behind each stands after them. */
  function doFirst() {
    const open = openDuties(),
      most = 5,
      row = (k, s) =>
        keep(() => {
          const top = y,
            l = wrap(k, 142, 'medium', 9.2),
            m = wrap(s, R - X2, 'normal', 9.2),
            h = Math.max(l.length, m.length) * 12;
          need(h + 3);
          const at = dry ? top : y;
          node('li', {}, () => {
            node('b', { text: clean(k) + ':' }, () => lines(l, M, at + 7.8, 9.2, 12, 'medium', INK));
            node('span', { text: clean(s) }, () => lines(m, X2, at + 7.8, 9.2, 12, 'normal', INK));
          });
          y = at + h + 2.5;
        });
    if (!open.length && !v.unasked.length) return;
    text('Do first', { style: 'bold', size: 11.5, after: 2, as: 'h2' });
    open.slice(0, most).forEach(d => row(d.title, d.paper + (several && d.because ? ` Because of ${d.because}.` : '')));
    if (open.length > most)
      row('And more', `${open.length - most} more after the figures, under “Do first: the rules”.`);
    if (v.unasked.length) row('Not asked yet', `${cap(v.unasked.map(f => f.ask).join(', '))}. A blank is not a no.`);
    y += 3;
    rule(6);
  }
  function openDuties() {
    return v.duties.filter(d => d.now || d.status === 'ahead');
  }
  /* The same again with the rule, the recipient, the proof and the citation of each. */
  function dutyRules(short) {
    const open = openDuties(),
      done = v.duties.filter(d => !open.includes(d)),
      long = open.length > 6,
      x = M + 12,
      small = { size: 9, color: SOFT, x, after: 2 };
    if (!v.duties.length) return;
    open.forEach((d, i) =>
      keep(() => {
        if (!i) h2('Do first: the rules');
        beside1(
          () => {
            text(d.title, { style: 'medium', size: 10, x, after: 1, as: 'h3' });
            if (!short || open.length > 5)
              text(d.paper + (several && d.because ? ` Because of ${d.because}.` : ''), { size: 9.5, x, after: 2 });
            /* In a long list what is not due keeps its section and leaves the rule to the full report. */
            if (short) text(long && isLater(d) ? d.duty.cite + '.' : `${d.duty.short} ${d.duty.cite}.`, small);
            else {
              text(`${d.duty.text} ${d.duty.cite}.`, { size: 9.5, x, after: 3 });
              if (d.duty.penalty) text(d.duty.penalty, { size: 9.5, x, after: 3 });
              if (d.duty.after) text(d.duty.after, { size: 9.5, x, after: 3 });
              d.points.forEach(t => text('To decide or check: ' + t, small));
              text(ruleStatus(d.rule), { ...small, size: 8.5 });
            }
            y += 6;
          },
          ['ask', 'counsel', 'local'].includes(d.status)
            ? TONE.review
            : ['plea', 'ahead'].includes(d.status)
            ? TONE.depends
            : TONE.yes,
        );
      }),
    );
    done.forEach((d, i) =>
      keep(() => {
        if (!i && !open.length) h2('Do first: the rules');
        text(`${d.title}. ${d.paper}`, { ...small, x: M, after: 3 });
      }),
    );
  }
  function attorney(short) {
    doFirst();
    answer();
    const areas = byArea(v.consequences, c.profile),
      profile = c.profile,
      chosen = profile.licensed ? (profile.boards || []).map(subjectOf) : [],
      mine = v.live.some(x => x.row.entry)
        ? forClient(v.consequences, profile).map(k => ({ ...k, headline: paper(k.headline) }))
        : [],
      /* What the first page has said already is not said again. */
      told = [MERGES],
      more = [
        ...v.conditions.map(k => ({ ...k, text: `${cap(chargesOf(k.ids))}: ${floorText(k)}` })),
        ...v.notes.filter(k => !told.includes(k)),
      ],
      small = { size: 9, color: SOFT, after: 2 };
    const changes = () => {
      if (more.length && !one)
        section(
          'What can change the totals',
          more.map(k => () => text(cited(k), short ? small : { size: 9.5, after: 4 })),
        );
    };
    const all = () => {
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
    dutyRules(short);
    if (short) changes();
    else all();
    v.live.forEach(x => charge(x, several, short));
    if (short) {
      all();
      return law(short);
    }
    changes();
    if (v.consequences.length)
      areas.forEach(k => {
        if (!k.list.length)
          return section(k.label, [
            () =>
              text(
                k.status === 'off'
                  ? 'Not covered in this version. Research it separately.'
                  : `No rule found for ${these}. That ${
                      k.headline === NO_RULE ? 'is not a clearance, and it ' : ''
                    }does not mean there is no consequence.`,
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
    /* What was done can still matter where a charge ended without a conviction, in the words of the offer comparison. */
    v.ended
      .filter(e => e.stays.length)
      .forEach(e =>
        section(
          `Charge ${e.id}: what can follow without a conviction`,
          e.stays.map(
            s => () => text(`${s.title}. ${s.text}${s.cite ? ' ' + s.cite + '.' : ''}`, { size: 9.5, after: 4 }),
          ),
        ),
      );
    if (v.leftOut.length)
      section(
        'Left out because of an answer',
        v.leftOut.map(
          k => () =>
            text(
              `${several ? cap(chargesOf(k.ids)) + ': ' : ''}${k.title}. ${k.why}${k.cite ? ' ' + k.cite + '.' : ''}`,
              {
                size: 9.5,
                after: 4,
              },
            ),
        ),
      );
    law(short);
  }
  /* How old this copy is, which known changes in the law reach the case, and which day is missing (paper.js). */
  function law(short) {
    const l = lawLines(c, v, short);
    if (!l.length) return;
    if (!short)
      return section(
        'Dates and changes in the law',
        l.map(t => () => text(t, { size: 9.5, after: 4 })),
      );
    keep(() => {
      h2('Dates and changes in the law');
      l.forEach(t => text(t, { size: 9, color: SOFT, after: 2 }));
    });
  }
  /* What stands behind the figures of one charge: the parts of its range, what another fact would make of it, the limit on a minimum, the notes and the statutes. */
  function charge(x, several, short) {
    const r = x.range,
      note = scoreNote(x),
      hours = hoursNote(x),
      after = one ? v.notes : [];
    keep(() => {
      if (y > TOP) y += short ? 8 : 16;
      if (!dry) now = several ? 'Charge ' + x.id : x.title[0].length < 44 ? x.title[0] : 'The charge';
      const [head, rest] = nameParts(x),
        name = `${several ? x.id + '. ' : ''}${head}`;
      if (!dry) {
        need(24);
        mark(name);
      }
      text(name, { style: 'bold', size: short ? 12 : 14, lead: 1.25, after: 2, as: 'h2' });
      if (rest) text(rest, { size: 10, after: 2 });
      text(
        [
          x.charge.count && 'Count ' + x.charge.count,
          nameOf(x.row),
          x.row.entry && gradeLine(x.row.grade),
          !x.row.none && ogsLine(x),
          x.prs !== null && !outside(x) && !x.row.none && 'PRS ' + x.prs,
          r && 'Level ' + r.level,
          x.row.entry?.pog &&
            !x.row.none &&
            'Prior offense group ' +
              pogText(x.row.entry.pog).replace(/^Same as the underlying offense$/, 'as for the underlying offense'),
        ]
          .filter(Boolean)
          .join('   |   '),
        { size: 9.5, color: SOFT, after: r ? 8 : 4 },
      );
      if (NOT_ADDED[x.outcome]) text(NOT_ADDED[x.outcome], { style: 'medium', size: 9.5, after: 6 });
      /* The answers leave no crime, so there is no figure to print. */
      if (x.row.none) {
        notesFor(x).forEach(k => text(cited(k), { size: 9.5, after: 4 }));
        return rule(4);
      }
      /* The figures themselves are on page one. */
      if (r)
        grid([
          [
            r.min ? 'Standard range (minimum term)' : 'Standard range',
            r.words + (r.rc && !x.noRc ? ', or probation with restrictive conditions (RC), if eligible' : ''),
            null,
            x.bar && x.bar.hi !== undefined && ACC,
          ],
          ['Mitigated', x.mit || 'None', null, x.bar && x.bar.mit != null && BAND],
          ['Aggravated', x.agg || 'None', null, x.bar && x.bar.agg != null && BAND],
        ]);
    });
    if (x.row.none) return;
    /* On page one the other results stand with the totals. Here they are the ones of this charge alone. */
    const others = several ? othersOf(x.solo) : [];
    others.forEach((s, i) => {
      keep(() => {
        if (!i) answerHead('This charge alone');
        otherLine(s, true, altName({ ...s, charges: '' }));
      });
      columns = () => answerHead('This charge alone');
    });
    columns = null;
    if (others.some(s => s.mixed) && !short) text(MIXED, { size: 8.5, color: SOFT, after: 3 });
    const all = notesFor(x),
      from = figureSources(x.row, x.info).map(k => k.cite),
      small = { size: 9, color: SOFT, after: 2 };
    if (x.applied.length) text('Facts applied: ' + x.applied.join('; ') + '.', { style: 'medium', size: 9, after: 3 });
    if (!short && unansweredText(x)) text(unansweredText(x), { size: 9, color: SOFT, after: 3 });
    if (short) {
      once(
        [
          r && r.why,
          hours,
          rcNote(x),
          x.min.caution && { ...x.min, text: 'Mandatory minimum: ' + low(x.min.caution) },
          ...conditionsOf(x).map(k => ({ ...k, text: 'Mandatory minimum: ' + low(floorText(k)) })),
          note,
          ...all.filter(k => k.key),
          ...after,
        ].filter(Boolean),
      )
        .filter(k => one || !v.conditions.some(q => floorText(q) === k.text))
        .forEach(k => text(cited(k), k.stop ? { ...small, color: INK } : small));
      limit(x);
      return rule(4);
    }
    limit(x);
    const notes = once(
      [...all.filter(k => k.key), rcNote(x), ...x.min.notes, note, ...all, hours, ...after].filter(Boolean),
    );
    if (notes.length) {
      y += 2;
      notes.forEach(k => keep(() => text(cited(k), { size: 9, color: k.stop ? INK : SOFT, after: 4 })));
    }
    if (from.length)
      keep(() => text('Statutes behind the figures: ' + from.join('; ') + '.', { size: 9, color: SOFT, after: 4 }));
  }
  /* The bar, behind the answer, with the reason for the mark in its middle. */
  function limit(x) {
    const q = x.bar;
    if (!q) return;
    const why = !q.life && q.kind !== 'probation' && !(q.floor > q.half);
    keep(() => {
      y += 3;
      text(why ? `Why the minimum cannot exceed ${q.say.half}` : 'The figures on one line', {
        style: 'medium',
        size: 9.5,
        after: 1,
        as: 'h3',
      });
      if (why)
        text(
          `A minimum may be no more than half of the maximum, and half of ${q.say.max} is ${q.say.half}. This is a limit, not a recommendation. 42 Pa.C.S. § 9756(b)(1).`,
          { size: 9, color: SOFT, after: 2 },
        );
      y += 3;
      bar(x);
    });
  }
  /* Boards the defendant has not named. Each rule is stated once, with the authority they share, then the boards it covers and what each cites of its own. */
  function boardLists(k, chosen) {
    const by = new Map();
    k.list
      .filter(m => m.rule.subject.startsWith('lic:') && !chosen.includes(m.rule.subject))
      .forEach(m => {
        const r = m.rule,
          key = JSON.stringify([r.title, r.text, needsOf(m), r.bars, r.relief, r.duration, m.status, whose(m)]);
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
        needs = needsOf(m) && 'If ' + needsOf(m).replace(/\.?$/, '.');
      text(`${label}: ${low(r.title)}`, { size: 9.5, w: R - M - 74, after: 1, as: 'h3' });
      standsAt(m.status, top + 8.6);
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
  /* Applies, Depends or Review, at the right of a rule's title. */
  function standsAt(status, at) {
    node('p', { text: STATUS[status] }, () => {
      font('medium', 9, TONE[status]);
      put(STATUS[status], R, at, { align: 'right' });
    });
  }
  function ruleBlock(m, subject, { cites, boards } = {}) {
    const r = m.rule,
      top = y,
      needs =
        needsOf(m) &&
        needsOf(m)
          .replace(/^applies if\s+/i, '')
          .replace(/\.?$/, '.'),
      line = (k, s) => {
        need(26);
        node('p', {}, () => {
          if (k)
            node('b', { text: k + ':' }, () => {
              font('medium', 8.5, SOFT);
              put(k, M, y + 7.8);
            });
          text(s, { size: 9.5, x: M + 54, after: 2, as: 'span' });
        });
      };
    text(r.title, { style: 'medium', size: 10.5, w: R - M - 74, after: 1, as: 'h3' });
    standsAt(m.status, top + 9);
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
    ruleChanges(m).forEach(t => line('Change', t));
    if (needs) {
      line('Applies if', cap(needs));
      r.bars.forEach(([k, t]) => line('', `${k}: ${t}.`));
    }
    if (r.relief) line('Relief', r.relief);
    if (boards) line('Boards', boards);
    const from = cites || (r.authority || []).map(k => k.cite);
    text(ruleFoot(m, from), { size: 8.5, color: SOFT, after: 9 });
  }
  function client() {
    const p = c.profile,
      first = clientBlocks(v.duties),
      { groups: found, help } = clientLines(v, p),
      all = v.consequences.filter(m => m.area === 'immigration'),
      kinds = { rules: all.map(m => m.rule.id) },
      status = clientStatus(
        [...first, ...found.flatMap(g => g.rows), ...help, ...(all.length ? [kinds] : [])].map(r => r.rules),
      );
    stamp = r => status.mark(r.rules || []);
    const task = (d, head, words, more) =>
        keep(() => {
          if (head) h2(head);
          beside1(() => {
            const x = M + 10;
            text(d.title + stamp(d), { style: 'bold', size: 11, x, after: 1, as: 'h3' });
            if (words) text(d.first, { size: 10.2, lead: 1.33, x, after: 2 });
            if (more) d.more.forEach(t => bullet(t, { size: 9.8, lead: 1.33, x, after: 1 }));
            y += 6;
          }, TONE.yes);
        }),
      tasks = details => first.forEach((d, i) => task(d, !i && 'Do this first', true, details));
    /* What cannot wait is asked on the first page and nowhere else. What the lawyer has answered is not asked again. */
    const say = plain.first,
      open = id => p[id] === undefined || p[id] === null,
      named = ids => ids.filter(open).flatMap(id => say.lists[id]),
      or = l => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' or ' + l[l.length - 1]),
      with0 = (t, l) => l.length && t.replace('{0}', or(l)),
      asksOfChildren = first.some(d => (d.rules || []).some(r => /^(?:cps|school|home)-notice$/.test(r))),
      care = named(asksOfChildren ? ['elder'] : ['children', 'elder']),
      asks = [
        open('gun') && say.tell.gun,
        open('family') && say.tell.family,
        open('order') && say.tell.order,
        say.tell.bail,
        open('noncitizen') && say.tell.noncitizen,
        !(p.boards || []).length && p.licensed !== false && say.tell.licensed,
        open('cdl') && say.tell.cdl,
        with0(say.tell.care, care),
        !['record', 'agreed'].includes(c.prsBasis) && say.tell.earlier,
        with0(say.tell.living, named(['housing', 'military', 'publicjob'])),
      ].filter(Boolean);
    const blank = c.prs === null && !scored && v.live.some(x => x.strip),
      rest = () => {
        keep(() => {
          h2(
            asks.length > 1
              ? 'Tell your lawyer today if any of these is true'
              : 'Tell your lawyer today if this is true',
          );
          text(say.why, { size: 10.2, lead: 1.33, after: 3 });
          boxes(asks);
        });
        keep(() => {
          h2('Before you sign anything');
          say.sign.forEach(t => bullet(t, { size: 10.2, lead: 1.33, after: 1.5 }));
        });
        inShort(blank);
      },
      fits =
        height(() => {
          tasks(true);
          rest();
        }) <=
        FOOT - y;
    tasks(fits);
    rest();
    if (!fits)
      first.filter(d => d.more.length).forEach((d, i) => task(d, !i && 'More about what to do first', false, true));
    const big = { size: 11, lw: 190 },
      jail = v.live.some(x => x.range && x.range.min);
    if (v.live.length) h2('How to read this sheet');
    if (v.live.length)
      text(
        `This sheet lists what the law allows for ${
          one ? 'the charge' : 'the charges'
        } below and what a conviction could change in your life. It is not a prediction. Your lawyer can tell you what is likely.`,
        { size: 11.5, after: 5 },
      );
    const without = (l, what) =>
        l.length
          ? `Pennsylvania’s sentencing guidelines do not cover ${what}, so no range is shown for ${
              l.length === v.live.length ? 'one' : chargesOf(l.map(x => x.id))
            }.`
          : '',
      uncovered = [
        without(v.live.filter(isSummary), 'summary offenses'),
        without(v.live.filter(isContempt), 'contempt cases'),
      ].filter(Boolean);
    if (v.live.length && v.live.every(outside))
      text(
        v.live.every(x => isSummary(x) || isContempt(x)) ? uncovered.join(' ') : 'No guideline range is shown here.',
        {
          size: 11.5,
          after: 4,
        },
      );
    else if (v.live.length)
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
              } The ranges are for offenses since January 1, 2024.`) +
          uncovered.map(t => ' ' + t).join(''),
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
        if (standing(x)) text(standing(x), { size: 11, after: 6 });
        if (x.row.none) return text(x.row.none.closed ? CLOSED : NO_CRIME, { size: 11, after: 6 });
        if (x.info.only) text(tell(onlyIf(x)), { size: 11, after: 6 });
        [...new Set(x.changes.map(k => k.client))].forEach(t => text(t, { size: 10.5, after: 6 }));
        if (x.info.raw.ends && !x.row.facts.offenseDate)
          text(
            `These figures are for an offense on or before ${x.info.raw.ends.through}. The law is different for a later one. Ask your lawyer.`,
            { size: 10.5, after: 6 },
          );
        pair(altsOf(x.solo, 'maximum').length ? CLIENT.ordinary : CLIENT.maximum, ended(tell(x.maxFull)), {
          ...big,
          notes: altsOf(x.solo, 'maximum').flatMap(a => clientAlt(a)),
        });
        if (!(blank && x.strip))
          pair(CLIENT.range, ended(clientRange(x)), {
            ...big,
            notes: [
              facts && `This counts ${facts}.`,
              standIn(x),
              hoursNote(x) && !x.range.min && tell(x.range.hours),
              ...x.ranges.map(b => clientRangeAlt(b, x)),
            ].filter(Boolean),
          });
        const [least, ...turns] = clientMinimum(x);
        pair(CLIENT.minimum, least, {
          ...big,
          notes: [...floorsBeside(x.solo).flatMap(a => clientAlt(a)), ...turns],
          tone: INK,
        });
        pair(altsOf(x.solo, 'fine').length ? 'Ordinary fine' : 'Fine', ended(tell(x.fine)), {
          ...big,
          notes: altsOf(x.solo, 'fine').flatMap(a => clientAlt(a)),
        });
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
    const groups = [],
      head = t => text(t, { style: 'bold', size: 11.5, after: 3, as: 'h3' });
    /* Immigration is never boiled down to a line per rule, and the sheet never says what the client's status is. */
    const imm = all.filter(m => !m.general),
      grave = [...new Set(imm.filter(m => ANY_SENTENCE.has(m.rule.id)).flatMap(m => m.ids))].sort((a, b) => a - b);
    if (all.length)
      groups.push(() => {
        head('Immigration' + stamp(kinds));
        const l = clientWords(
          all,
          grave.length
            ? `${several ? cap(chargesOf(grave)) : 'This charge'} can do so even with no jail time.`
            : imm.length
            ? `${one ? 'This charge raises' : 'These charges raise'} specific immigration questions.`
            : '',
        );
        l.forEach((t, i) => text(t, { size: 10.5, after: i === l.length - 1 ? 10 : 4 }));
      });
    /* A heading keeps its first two lines. After that a group may run onto the next page. A license or job with nothing found for it says so. */
    const jobs = p.licensed ? p.boards || [] : [],
      tellOf = r => {
        told(r.status, tagged(r.text, r.charges) + stamp(r));
        (r.more || []).forEach(t => text(t, { size: 10.5, x: M + 14, after: 3 }));
      };
    found.forEach(g => {
      const l = g.rows,
        end = () => {
          if (g.note) text(g.note, { size: 10.5, after: 3 });
          y += g.note ? 5 : 7;
        };
      groups.push(() => {
        head(g.name);
        l.slice(0, 2).forEach(tellOf);
        if (l.length < 3) end();
      });
      l.slice(2).forEach((r, i) =>
        groups.push(() => {
          tellOf(r);
          if (i === l.length - 3) end();
        }),
      );
    });
    lastingFor(v).forEach(({ title, lines }) =>
      groups.push(() => {
        head(title);
        lines.forEach(t => text(t, { size: 10.5, after: 3 }));
        y += 5;
      }),
    );
    if (!jobs.length && v.consequences.length)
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
        help.forEach(r => text(led(r.text, r.charges) + stamp(r), { size: 10.5, after: 3 }));
        y += 5;
      });
    if (groups.length) {
      const first = groups[0];
      groups[0] = () => {
        text(
          [
            '“Would apply” means the law attaches it to a conviction. “Could apply” means it turns on a fact or on someone’s decision. “Ask” means the answer is not settled.',
            status.notice,
          ]
            .filter(Boolean)
            .join(' '),
          { size: 9.5, color: SOFT, after: 8 },
        );
        first();
      };
      section('What else a conviction could change', groups);
    }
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
        rule(0);
      }
    }
  }
  /* Boxes to tick, two beside each other. */
  function boxes(l) {
    const w = (R - M - 18) / 2,
      size = 9.8,
      h = size * 1.3;
    for (let i = 0; i < l.length; i += 2) {
      const two = l.slice(i, i + 2).map(t => wrap(t, w - 16, 'normal', size)),
        tall = Math.max(...two.map(t => t.length)) * h;
      need(tall + 3);
      const top = y;
      two.forEach((t, k) => {
        const x = M + k * (w + 18);
        decor(() => {
          doc.setDrawColor(...SOFT);
          doc.setLineWidth(0.7);
          doc.rect(x, top + 0.8, 8.5, 8.5);
        });
        node('li', { text: clean(l[i + k]) }, () => lines(t, x + 16, top + size * 0.82, size, h, 'normal', INK));
      });
      y = top + tall + 3;
    }
  }
  /* The numbers on the first page: the ordinary ones, with the longest sentence and the highest minimum that another fact would bring right beside them. */
  function inShort(blank) {
    const on = v.live.filter(x => !x.row.none),
      t = several ? (counted ? v.totals : null) : on.length ? on[0].solo : null;
    if (!t) return;
    const say = plain.first,
      many = several && t.counted.length > 1,
      rows = byKey(t),
      open = openFacts(c, v),
      cell = (r, side) => (r ? r.both || r[side] || '' : ''),
      none = s => (/^None/.test(s) ? 'None found' : tell(s)),
      highest = key =>
        altsOf(t, key)
          .filter(a => length(a.both || a.together) > length(cell(rows[key], 'together')))
          .sort((a, b) => length(b.both || b.together) - length(a.both || a.together))[0],
      least = cell(rows.minimum, 'together'),
      X = [M, M + 214, M + 362],
      W = [204, many ? 140 : R - M - 214, 142],
      put1 = (cells, { head = false, soft = false } = {}) => {
        const size = head ? 8.8 : soft ? 9.6 : 10.2,
          h = size * 1.3,
          l = cells.map((s, i) => (s ? wrap(s, W[i], head || soft || !i ? 'normal' : 'medium', size) : [])),
          tall = Math.max(...l.map(q => q.length)) * h;
        need(tall + 5);
        const top = y;
        node('tr', { head }, () =>
          l.forEach((q, i) =>
            node(
              head ? (cells[i] ? 'th' : 'td') : i ? 'td' : 'th',
              { text: clean(cells[i]), scope: head ? (cells[i] ? 'col' : '') : i ? '' : 'row' },
              () =>
                lines(
                  q,
                  X[i],
                  top + size * 0.82,
                  size,
                  h,
                  head || soft || !i ? 'normal' : 'medium',
                  head || soft ? SOFT : INK,
                ),
            ),
          ),
        );
        y = top + tall + 1.5;
      },
      line = (label, key, words = s => tell(s)) => {
        const a = words(cell(rows[key], 'together') || '–'),
          b = words(cell(rows[key], 'apart') || cell(rows[key], 'together') || '–'),
          more = ['maximum', 'minimum'].includes(key) && highest(key);
        keep(() => {
          put1([label, a, ...(many ? [b] : [])]);
          if (more)
            put1(
              [
                say.if[more.family] || say.if.fact,
                words(more.both || more.together),
                ...(many ? [words(more.both || more.apart)] : []),
              ],
              { soft: true },
            );
          rule(3.5);
        });
      };
    keep(() => {
      h2('The numbers in short');
      put1(['', ...(many ? ['Sentences at the same time', 'One after another'] : ['This charge'])], { head: true });
      rule(4.5);
      line('Longest sentence the law allows', 'maximum');
    });
    line('Shortest sentence the law requires', 'minimum', none);
    if (rows.range && !blank) line('Guideline range for the minimum', 'range', s => inYears(tell(s))[0]);
    line(altsOf(t, 'fine').length ? 'Ordinary fine' : 'Fine', 'fine');
    keep(() => {
      if (/\d/.test(least)) text(say.least.replace('{0}', cap(tell(least))), { size: 10.2, lead: 1.33, after: 2 });
      if (open.keys.length)
        text(say.open.replace('{0}', and0([...new Set(open.keys.map(k => say.facts[k] || say.facts.fact))])), {
          size: 10.2,
          lead: 1.33,
          after: 4,
        });
    });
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
          r.ordinary ? (r.key === 'fine' ? CLIENT.ordinaryFine : CLIENT.ordinary) : CLIENT[r.key],
          same
            ? ended(say(a))
            : `${say(a)} if the sentences run at the same time. ${say(r.apart)} if they run one after another.`,
          {
            size: 11,
            lw: 190,
            notes: [
              ...r.gaps.map(tell),
              ...(r.key === 'minimum' ? floorsBeside(v.totals) : r.alts || []).flatMap(a => clientAlt(a, r.key)),
            ],
          },
        );
      });
  }
}
