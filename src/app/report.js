/* The three PDFs. The full report carries every figure, rule and citation; the short one gives the figures and each area at a glance, in about two pages; the client summary says it plainly. */
import {
  byArea,
  bySubject,
  caseView,
  forClient,
  nameOf,
  gradeText,
  notesFor,
  conditionsOf,
  altsOf,
  length,
  stillLonger,
  pastBar,
  ruledLine,
  ruledOn,
  altName,
  altText,
  MERGES,
  earlierKinds,
  earlierText,
  AS_ENTERED,
  rangeAltName,
  scoreSpan,
  rangeAltText,
  floorsBeside,
  linesOf,
  floorText,
  lineChoice,
  rcNote,
  boardName,
  cap,
  chargesOf,
  countedIn,
  whose,
  maxNote,
  needsLead,
  needsOf,
  assumes,
  bareNote,
  scoreNote,
  compareView,
  recounted,
  needs,
  pogText,
  fullName,
  started,
  hoursNote,
  unansweredText,
  withoutLine,
  NO_RULE,
  APART_HEAD,
  STAYS_HEAD,
  unread,
  whole,
  basisOf,
  isContempt,
  isDui,
  isSummary,
  onlyIf,
  outside,
  provisional,
  filedAs,
  filedText,
  filedForClient,
  CODE,
  CORRECTION,
  NEITHER,
  SAME,
  isSource,
  scoresText,
  sourceOf,
  sourceWords,
  twoScores,
} from './model.js';
import { countWords } from './counts.js';
import { figureSources } from '../engine/notes.mjs';
import { EXCLUDED } from '../engine/prior.mjs';
import { Limits } from '../engine/index.mjs';
import { doubtOf, eachOnce, eitherOf, enteredName, isMixed, onlyEntered } from '../engine/scenarios.mjs';
import { splitIf } from '../engine/refusal.mjs';
import { isLater, isPressing } from '../engine/risks.mjs';
import { SAME_INCIDENT } from '../engine/events.mjs';
import { clientBlocks } from './risks.js';
import {
  asClient,
  tell,
  ended,
  rangeWords,
  numberless,
  clientRange,
  isRecount,
  isWords,
  recountFor,
  twoWays,
  UNSETTLED,
  openRange,
  standIn,
  closedFor,
  uncomparedFor,
  NO_CRIME,
  clientMinimum,
  clientNotes,
  mergeFor,
  clientLines,
  clientOffer,
  clientName,
  clientCharges,
  clientCounts,
  clientAlt,
  clientBeside,
  clientLead,
  clientRangeAlt,
  tagged,
  led,
  wordsFor,
} from './plain.js';
import { STATUS, RANK, JOBS, LEADS, subjectOf } from './areas.js';
import { cited as labeled, clientSources, lacksLaw, sourcesLine } from './currency.js';
import {
  authority,
  clientStatus,
  foot,
  lawLines,
  openFacts,
  ruleChanges,
  ruleFoot,
  ruleStatus,
  RECORDS,
  filedCheck,
  firstChecks,
  passedDays,
  stampWords,
} from './paper.js';
import { isHeld, overReadings, readingName } from './misfit.js';
import { version } from './approval.js';
import { EARLIER } from './questions.js';
import { clientWaits, omitted, outputOf } from './output.js';
import { dayWords } from '../engine/calendar.mjs';
import {
  notAdded,
  apartForClient,
  endedForClient,
  endedLines,
  scopeLine,
  lastingFor,
  outOfTotals,
  standing,
  twinLine,
} from './ended.js';
import { sharePdf } from './platform.js';
import { asksOn, clientWords } from './immigration.js';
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
  worked: plain.first.longestSo,
  range: 'What the guidelines suggest',
  probation: 'Probation in the guidelines',
  minimum: 'Shortest sentence the law requires',
  fine: 'Fines',
  ordinaryFine: 'Ordinary fines',
};
/* Two figures in one place: “6 months if they run at the same time, 12 months if one after another” */
const bothWays = (a, b) =>
  isWords(b)
    ? twoWays(a, b, 'if they run at the same time')
    : plain.first.ways.replace('{0}', a).replace('{1}', low(b));
/* In place of a range that turns on a score nobody has settled, wherever a table has room for a few words. */
const NOT_SETTLED = plain.first.unsettled;
/* Above the two columns of an offer that moves no figure. */
const NO_CHANGE = plain.first.noChange;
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
    ? 'OGS ' + scoresText(x.row) + (provisional(x) ? ' (provisional)' : '')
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
/* Long answers of a table, divided into the figure and what goes with it. */
const CELL = [
  /^(Set by the court) (after .+)$/,
  /^(No automatic life without parole); (.+)$/,
  /^((?:Up to |\$[\d,]+ to )\$[\d,]+), (or a larger amount .+)$/,
];
/* Which counts merge is open until somebody decides it [B04]. */
const SHARED = `${SAME_INCIDENT} ${labeled('§ 9765')}.`;
/* The notices that stand above the figures of page one: on merged counts, and on days that do not fit each other. first: the same in few words. */
const aheadOf = n => !!(n.merged || n.first);
const PROOF_TOO = 'A higher minimum also needs the notice and the proof that its statute asks for.',
  /* The open results that raise a mandatory minimum. */
  PROVEN = new Set(['violent', 'sexual', 'murder', 'child', 'elder']),
  /* The bar on restrictive probation in one line. The whole sentence stands behind the page (engine/sums.mjs). */
  RC_SHUT =
    /[Pp]robation with restrictive conditions \(RC\) is barred by a conviction here, unless the prosecutor waives eligibility and the court accepts it\./,
  RC_WAIVED = 'a conviction here bars restrictive probation unless it is waived.',
  /* “Page 1 stands on its own.” n: the last page with the figures. */
  standsAlone = n => (n < 2 ? 'Page 1 stands on its own.' : `Pages 1 ${n < 3 ? 'and' : 'to'} ${n} stand on their own.`);
const and0 = l => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]);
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

/* The way of every screen from a case to its PDF. It takes the case alone and works it out itself, so no view of an older case can reach a page, and the client's summary is not made while it waits for a day. → null where no charge is left, { waits } where it has to wait, or else { view, pdf }: what the preview says, and the maker of the file. */
export function reportOf(kind, c, at) {
  const waits = kind === 'client' && clientWaits(c),
    v = !waits && caseView(c);
  if (waits) return { waits };
  return v.live.length ? { view: outputOf(kind, c, v, at), pdf: () => buildReport(kind, c, v) } : null;
}
/* A short report that would leave only a few lines on its last page is set again a little tighter, and that copy is kept if it saves the page.
   ahead: the page that page one names for the figures and the whole notices. With very many charges page one runs onto the next. Then the report is set once more with the page where they really stand. */
export async function buildReport(kind, c, v, tight = false, ahead = 2) {
  if (kind === 'client') v = asClient(v);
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
    figuresOn = 0, // where page one had no room for them
    pushed = false, // page one had no room for the figures
    reach = 0;
  /* Set a little tighter: a whole short report (tight), or the first page of the client summary, where that keeps it on one page. 'most': that page once more a little tighter. */
  let snug = tight;
  const lineGap = () => (snug === 'most' ? 0.93 : snug ? 0.96 : 1);
  /* What the figures assume without a day of the offense stands once, in the first line of the first table (unalike). */
  let inHead = false;
  const air = () => (snug ? 0.6 : 1);
  const heads = {},
    placeOf = {}, // heading → its page and its height there
    refs = []; // the words that lead to such a place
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
    if (dry || quiet) return void draw();
    const was = into,
      own = { tag, ...more, kids: [] };
    was.kids.push(own);
    into = own;
    draw();
    into = was;
    return own;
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
  /* The parts of a block, its heading first. A page that can hold all of it has it whole. A longer one runs on, and its heading still takes the first part along. */
  const block = parts => {
    const all = () => parts.forEach(f => f());
    if (height(all) < FOOT - TOP) return keep(all);
    keep(() => parts.slice(0, 2).forEach(f => f()));
    parts.slice(2).forEach(f => keep(f));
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
    const h = size * lead * lineGap(),
      all = clean(s);
    node(as, { text: all, soft: as === 'p' && color === SOFT, bold: as === 'p' && style === 'bold' }, () =>
      doc.splitTextToSize(all, w).forEach(l => {
        need(h);
        font(style, size, color);
        put(l, x, y + size * 0.82);
        y += h;
      }),
    );
    y += after * air();
  };
  const rule = (gap = 8) => {
    decor(() => {
      doc.setDrawColor(...LINE);
      doc.setLineWidth(0.7);
      doc.line(M, y, R, y);
    });
    y += gap * (snug ? 0.8 : 1);
  };
  /* A bold word and the sentences after it, as one paragraph. */
  const leadIn = (head, s, { size = 10.2, lead = 1.33, x = M, after = 0 } = {}) => {
    const w = R - x,
      h = size * lead * lineGap(),
      all = clean(s),
      gap = wide(head, 'bold', size) + size * 0.3;
    font('normal', size);
    const top = doc.splitTextToSize(all, w - gap)[0].trimEnd(),
      more = all.slice(top.length).trim(),
      l = more ? doc.splitTextToSize(more, w) : [];
    need(h * Math.min(2, 1 + l.length));
    node('h3', { text: clean(head) }, () => lines([clean(head)], x, y + size * 0.82, size, h, 'bold', INK));
    node('p', { text: all }, () => {
      lines([top], x + gap, y + size * 0.82, size, h, 'normal', INK);
      y += h;
      l.forEach(t => {
        need(h);
        lines([t], x, y + size * 0.82, size, h, 'normal', INK);
        y += h;
      });
    });
    y += after * air();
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
    if (placeOf[s]) return;
    placeOf[s] = { page: doc.getNumberOfPages(), y };
    if (kind === 'full') doc.outline.add(null, clean(s).replace(/\u00a0/g, ' '), { pageNumber: placeOf[s].page });
  };
  /* back: the heading of an earlier part. Its page stands at the right end of the line, as a way back to it. */
  const h2 = (s, over = s, back = '') => {
    if (y > TOP && y !== flush) y += (kind === 'client' ? 10 : 14) * air();
    if (!dry) {
      now = over;
      need(24);
      mark(s);
    }
    const top = y,
      from = placeOf[back];
    text(s, { style: 'bold', size: kind === 'client' ? 13 : 14, after: kind === 'client' ? 3 : 5, as: 'h2' });
    if (!from || dry) return;
    const said = `${back}: page ${from.page}`,
      w = wide(said, 'normal', 8.5);
    font('normal', 8.5, SOFT);
    node('p', {}, () => {
      const it = node('a', { text: said, to: back, say: 'Go back to ' + back }, () => put(said, R - w, top + 11.5));
      refs.push({ node: it, label: back, page: doc.getNumberOfPages(), box: [R - w - 4, top - 1, R, top + 16] });
    });
  };
  /* A heading never stands alone at the foot of a page: it travels with the first block under it. */
  const section = (title, blocks, back) =>
    blocks.forEach((f, i) =>
      keep(() => {
        if (!i) h2(title, title, back);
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
            q.hi !== undefined && view.range && `the standard range${sourceOf(view)}, ${view.range.words}`,
            q.floor && `the mandatory minimum, ${(view.min.own || view.min).text}`,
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
  /* Before the first number, and again on each page that the numbers run on to. */
  const scope = scopeLine(v);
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
    /* While nobody has entered any of them, they stand with the facts that are open. */
    const kinds = earlierKinds(c);
    if (kinds.some(k => earlierText(c, k) !== 'Not known'))
      text(
        `Earlier convictions: ${kinds
          .map(k => `${low(EARLIER[k].label.replace(/^Earlier /, ''))}, ${low(earlierText(c, k))}`)
          .join('; ')}.`,
        { size: 8.8, color: SOFT, after: 1 },
      );
  }
  /* With no charge that these guidelines reach, their name would only mislead. */
  const reached = !v.live.length || !v.live.every(lacksLaw),
    sources = lawyer ? [reached && EDITION, sourcesLine(c)].filter(Boolean).join(' ') : clientSources(c),
    /* Whether an offer is shown, and that a later page sets it beside the charges as filed. Where the two cannot be compared, that page says why (offerTable). */
    besideOffer =
      lawyer || !v.live.length ? '' : !c.offer ? 'offered' : compareView(c, asClient).empty ? '' : 'compared',
    sided =
      !lawyer &&
      (offer ? 'The offer' : 'As charged') +
        (several ? chargesIn : '') +
        (besideOffer && `. ${plain.first[besideOffer]}`);
  if (sided) {
    const at = y,
      fits = wide(sided, 'medium', 10.5) + wide(sources, 'normal', 8.5) + 20 <= R - M;
    text(sided, { style: 'medium', size: 10.5, after: 3 });
    if (fits)
      node('p', { text: clean(sources), soft: true }, () => {
        font('normal', 8.5, SOFT);
        put(clean(sources), R, at + 8.6, { align: 'right' });
      });
    /* What the client is charged with, by name and grade, before anything that counts it. */
    if (v.live.length) {
      const l = clientCharges(v.live),
        name = k => (several ? k.id + '. ' : '') + k.text;
      if (l.length < 5) l.forEach(k => text(name(k), { size: 10.2, lead: 1.33 }));
      else text(l.map(name).join('; ') + '.', { size: 10.2, lead: 1.33 });
      y += 3;
    }
    if (!fits) text(sources, { size: 8.5, color: SOFT, after: 3 });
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
  doc.pushed = pushed;
  /* The day beside an event that the case has twice gives way before the figures leave page one. */
  if (pushed && !c.unnamed && v.duties.some(d => d.on)) {
    const q = { ...c, unnamed: true },
      r = await buildReport(kind, q, caseView(q));
    if (!r.pushed) return r;
  }
  if (figuresOn && figuresOn !== ahead && ahead === 2) return buildReport(kind, c, v, tight, figuresOn);
  if (kind === 'short' && !tight && doc.getNumberOfPages() > 1 && y < M + 200) {
    const less = await buildReport(kind, c, v, true);
    if (less.getNumberOfPages() < doc.getNumberOfPages()) return less;
  }

  doc.caseName = label;
  const n = doc.getNumberOfPages();
  /* A link is a place on a page and the words that stand there. tags.js writes both, so that a reader who hears the page finds it too [P03]. */
  refs.forEach(({ node: it, label, page, box, number }) => {
    const to = placeOf[label];
    if (!to) return void (it.tag = 'span');
    if (number) {
      doc.setPage(page);
      decor(() => {
        font('normal', 9.5, SOFT);
        doc.text(String(to.page), R, number, { align: 'right' });
      });
    }
    it.link = { page, box, to: to.page, top: to.y - 4, say: `${it.say}, page ${to.page}` };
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
    /* The last line stands level with the number of the page. */
    foot(kind, c).forEach((t, k, all) => {
      font('normal', 8, SOFT);
      const size = Math.min(8, (8 * (R - M)) / doc.getTextWidth(t));
      font('normal', size, SOFT);
      node('p', { text: clean(t), soft: true }, () => put(t, M, H - 32 - 10 * (all.length - 1 - k)));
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
  /* under: what the figures of each column take for granted (assumes, model.js), in small type in its head. name: the column without it, for the page (reading.js). */
  function columnHeads(p, q, under = []) {
    const small = [0, 1].map(i => (under[i] ? wrap(under[i], CW, 'normal', 8.5) : []));
    font('normal', 8.5, SOFT);
    node('tr', { head: true }, () => {
      node('td', {}, () => {});
      [p, q].forEach((t, i) =>
        node('th', { text: clean([t, under[i]].filter(Boolean).join('. ')), name: t, scope: 'col' }, () => {
          put(t, i ? X3 : X2, y + 7);
          lines(small[i], i ? X3 : X2, y + 17.6, 8.5, 10.6, 'normal', SOFT);
        }),
      );
    });
    y += 13 + Math.max(...small.map(l => l.length)) * 10.6;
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
  /* The name of a table with what its figures take for granted while the day of the offense is missing (assumes, model.js). Where one sentence is true of every charge in it, it stands in brackets behind the name. The name of the range beside it takes two lines anyway, so page one loses none, and each page that repeats the head has it again. list: the charges of the table. */
  function headed(name, list) {
    const t = assumes(list);
    return !t ? name : /^Assumes/.test(t) ? `${name} (${low(t).replace(/\.$/, '')})` : `${name}. ${t}`;
  }
  /* The charges of the first table do not all lack a day, or do not all assume the same one. Then the words stand in the rows that they are true of, and in the ones that add these up. Without room for that they stand once, charge by charge, in the first line of the table (bench). */
  function unalike() {
    return !/^(?:Assumes|$)/.test(assumes(v.live));
  }
  function inRows() {
    return unalike() && !inHead;
  }
  function assumedTotal() {
    return inRows() ? assumes(countedIn(v)) : '';
  }
  /* “66 to 78 months (5 years 6 months to 6 years 6 months)” → the months, and the years for the line under them. An open end in whole years reads “At least 25 years”, as on the charge itself. */
  function inYears(t) {
    const open = /^\d+ months \((\d+ years?)\) or more$/.exec(t);
    if (open) return ['At least ' + open[1], ''];
    const m = /^(.*?) \(([^()]*(?:year|month)[^()]*)\)(.*)$/.exec(t);
    return m ? [m[1] + m[3], `(${m[2]})`] : [t, ''];
  }
  /* A narrow cell has the figure in its own size and what goes with it in small type under it. “Life imprisonment” is wider than its column, and nothing else can be meant there.
     The condition of a figure that rests on a refused test (engine/refusal.mjs) stands under it in the same way, so that the figures keep their place on page one. */
  function cellOf(t, k) {
    const [words, iff] = splitIf(t);
    if (iff) return [...cellOf(words, k), { t: iff }];
    const [, a, b] = CELL.map(re => re.exec(t)).find(Boolean) || [0, t.replace(/^Life imprisonment$/, 'Life')];
    return [{ t: a, color: INK, ...k }, b && { t: b }].filter(Boolean);
  }
  /* The four figures of a total or of another result, as the words of four cells. big: the ordinary result, with its years. */
  function four(t, side, big) {
    const of = k => (t[k] ? t[k].both || t[k][side] || '' : ''),
      main = t => cellOf(t, { style: big ? 'medium' : 'normal', size: big ? 10 : 9 }),
      jail = of('range').replace(/^(?:—|Probation only)$/, ''),
      /* “None if § 3804(c) applies” is no range of probation either. The range beside it has the same condition. */
      prob = of('probation').replace(/^(?:—|None(?: if .*)?)$/, ''),
      /* Two ranges for one result, because nobody has settled its score: each stands with the score it goes with. */
      either = eitherOf(jail),
      [months, years] = inYears(jail || (prob ? prob + ' of probation' : '–')),
      range = either
        ? either.flatMap(([t, ogs], i) => {
            const [m, y] = inYears(t);
            return [...main((i ? 'or ' : '') + m), { t: (big && y ? y + ' ' : '') + 'with ' + ogs }];
          })
        : [...main(months), big && years && { t: years }],
      /* The ordinary range names the source of its score, where another official source prints a different one, and so does a result that leads. The range with that score has a line of its own. */
      from = (t.range || {}).from || (t.probation || {}).from;
    return [
      [from && { t: from + ':' }, ...range, jail && prob && { t: `and ${inYears(prob)[0]} of probation` }],
      main(
        of('minimum')
          .replace(/^None on .*$/, 'None found')
          .replace(/^Depends on the facts of (charges? .*)$/, 'Depends ($1)') || '–',
      ),
      main(of('maximum') || '–'),
      main(of('fine') || '–'),
    ].map(l => l.filter(Boolean));
  }
  /* The figures by their keys, from the rows of a total. */
  function byKey(t) {
    return Object.fromEntries(t.rows.map(r => [r.key, r]));
  }
  /* The other results that change a figure of t, in the order they are told: everything that is established, then each part of it alone, then what is open. */
  function othersOf(t) {
    const alts = byRows(t).flatMap(r => linesOf(r).filter(a => a.alt)),
      { range, probation } = byKey(t),
      from = (range || {}).from || (probation || {}).from,
      /* A row that one part moves by itself has the line of that part. What it still needs stands with the line for all of them. */
      own = s => a => s.whole ? a.settled && !a.alone : a.id === s.id && (!s.alone || a.alone);
    return (t.scenarios || [])
      .filter(s => s.whole || alts.some(a => a.id === s.id))
      .map(s => {
        const l = alts.filter(own(s)),
          gaps = [...new Set(l.flatMap(a => a.gaps))],
          two = l.find(a => a.either);
        return {
          ...s,
          fits: s.status !== 'open',
          /* A result that leads stands before the range that names its source, so it names the source too. */
          ...(from && s.status !== 'open' && !s.held && s.range && { range: { ...s.range, from } }),
          /* A score that is not settled stands beside the score itself (raised), and the notes of the charge give the reason. Two ranges never stand without the words that neither is adopted [A04], or without what has to remain for each [A05]. */
          notes: eachOnce([
            ...(two ? [doubtOf(two.unsure)] : []),
            ...(isSource(s) || s.two ? l.map(a => a.unsure).filter(Boolean) : []),
            ...gaps.filter(g => !isMixed(g) && !l.some(a => a.unsure === g)),
            /* The table prints the range of such a result as well, also where it moves no row of the totals. */
            ...[(s.range || {}).ranged, s.inRange && (s.range || {}).turn].filter(g => g && !gaps.includes(g)),
          ]),
          mixed: gaps.find(isMixed),
        };
      })
      .sort((a, b) => b.fits - a.fits);
  }
  function mixedOf(l) {
    return l.map(s => s.mixed).find(Boolean);
  }
  /* The grade, the gravity score or the record score that a result has instead: “F-2, OGS 12”, or “F-3, OGS 13 or 14 (not settled)”. Where several counts have different ones, each is named with its count. on: the counts that the line speaks of. */
  function raised(s, on = v.live) {
    const ids = (s.parts || [s, ...(s.with || [])]).map(p => p.id),
      by = new Map();
    on.forEach(x => {
      const l = [...(x.lead ? [x.lead] : []), ...x.ranges].filter(b => ids.includes(b.id)),
        last = k => (l.filter(b => b[k] !== undefined && b[k] !== x.row[k]).pop() || {})[k],
        span = k =>
          l
            .map(b => scoreSpan(b, k))
            .filter(Boolean)
            .pop(),
        words = [
          last('grade') && gradeText(last('grade')),
          span('ogs') ? `${span('ogs')} (not settled)` : last('ogs') && 'OGS ' + last('ogs'),
          span('prs') || (last('prs') !== undefined && 'PRS ' + last('prs')),
        ]
          .filter(Boolean)
          .join(', ');
      if (words) by.set(words, [...(by.get(words) || []), x.id]);
    });
    return by.size < 2 ? [...by.keys()].join('') : [...by].map(([w, l]) => `${cap(chargesOf(l))}: ${w}`).join('; ');
  }
  /* Another result, whole: its four figures in both orders. What is the same in both stands once. says: what these figures take for granted, where the head of the table does not say it. */
  function otherLine(s, alone, name = altName(s), on, says = '') {
    const [a, b] = [four(s, 'together'), four(s, 'apart')],
      same = a.map((p, i) => p.map(w => w.t).join('|') === b[i].map(w => w.t).join('|')),
      once = same.every(Boolean),
      title = [
        { t: name, size: 8.8, color: INK, style: s.fits ? 'medium' : 'normal' },
        { t: raised(s, on) },
        { t: says },
      ],
      notes = () =>
        s.notes.length &&
        answerLine([{ col: 0, to: 5, words: s.notes.map(t => ({ t: paper(t), size: 8.3 })) }], { after: 4 });
    /* A result that a conflict holds back has a place in the table and no figure in it. */
    if (s.held)
      return keep(() =>
        answerLine([
          { col: 0, to: 1, tag: 'th', words: title },
          { col: 2, to: 5, words: [{ t: s.maximum.both + '.', style: 'medium', size: 9, color: INK }] },
        ]),
      );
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
      /* Two ranges that lead a charge (model.js, rangesInView) stand one under the other, each with its score. */
      two = x.lead && eitherOf(r.words),
      figure = (t, color = INK) => cellOf(t, { style: 'medium', size: 10, color }),
      rangeOf = q => [
        ...figure(inYears(q.words)[0]),
        inYears(q.words)[1] && { t: inYears(q.words)[1] },
        q.rc && !x.noRc && { t: 'or restrictive probation, if eligible' },
      ],
      /* Two official sources print a different score for this line: both ranges stand in the cell, each under the name of its source. So page one never has one of them alone, however little room it has. */
      second = r && x.ranges.find(isSource),
      /* A minimum that the court has ruled on has a maximum of its own. So the row keeps the ordinary figures together and names the ruled ones, and with one charge they stand in the next row. */
      { ruled, own } = x.min,
      inkOf = tone => (TONE[tone] === SOFT ? INK : TONE[tone]);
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
                countWords(x.charge)
                  .join(', ')
                  .replace(/^./, t => t.toLowerCase()),
              ]
                .filter(Boolean)
                .join(', '),
            },
            inRows() && assumes(x) && { t: `${cap(assumes(x))}.`, color: INK },
            x.applied.length && {
              t: x.applied.join('; ') + (withoutLine(x) && `. ${withoutLine(x)}`),
              color: INK,
            },
            x.filed && { t: filedAs(x), color: INK },
            x.lead && {
              t: `The range is given ${low(rangeAltName(x.lead, x))}.${
                several ? ` With the score as entered it is ${inYears(x.ranges[0].range.words)[0]}.` : ''
              }`,
              color: INK,
            },
            /* Among several counts the line of the totals with the other score says it for all of them. */
            twoScores(x) && r && (!several || !x.counted) && { t: sourceWords(x), color: INK },
            /* A term that only one of several charges can carry stands once, in the totals under them. */
            ruled && several && !x.min.shared && { t: ruledLine(x), color: INK },
            notAdded(x)
              ? { t: notAdded(x), color: INK }
              : left && { t: `Not in the totals${left.why ? `: ${left.why}` : ''}.`, color: INK },
          ],
        },
        {
          col: 2,
          ...(isHeld(x) && { to: 5 }),
          words: two
            ? two.flatMap(([t, score], i) => {
                const [m, y] = inYears(t);
                return [
                  ...cellOf((i ? 'or ' : '') + m, { style: 'medium', size: 9 }),
                  { t: [y, 'with ' + score].filter(Boolean).join(' ') },
                ];
              })
            : r
            ? [
                twoScores(x) && { t: `${CORRECTION}${second ? '' : ' and ' + CODE}:` },
                ...rangeOf(r),
                second && { t: `or, ${CODE}:` },
                ...(second ? rangeOf(second.range) : []),
              ]
            : isHeld(x)
            ? [{ t: needs(x) + '.', style: 'medium', size: 9, color: INK }]
            : [{ t: paper(needs(x)), color: INK }],
        },
        ...(isHeld(x)
          ? []
          : x.row.none
          ? [3, 4, 5].map(col => ({ col, words: figure('–') }))
          : [
              {
                col: 3,
                words: ruled
                  ? [...figure(own.text, inkOf(own.tone)), { t: 'otherwise' }]
                  : figure(x.min.text, inkOf(x.min.tone)),
              },
              /* Beside a result that a conflict holds back or that was ruled on, this is the ordinary limit and is called that. */
              { col: 4, words: [...figure(x.maxFull), (x.min.held || ruled) && { t: 'ordinary' }] },
              { col: 5, words: figure(x.fine) },
            ]),
      ]),
    );
  }
  /* ---- page one of the lawyer's reports: a bench sheet that can be read alone [P02] ---- */
  /* What it stands on. t: the totals, or the one charge. many: two counts or more are added up. others: every other result. source: the one with the other printed score. */
  function answered() {
    const on = v.live.filter(x => !x.row.none),
      t = several ? (counted ? v.totals : null) : on.length ? v.live[0].solo : null,
      many = several && counted && v.totals.counted.length > 1,
      others = t ? othersOf(t) : [],
      loose = others.filter(s => !s.fits);
    return {
      on,
      t,
      many,
      sure: others.filter(s => s.fits),
      loose: loose.filter(s => !isSource(s)),
      /* The totals with the other printed score of a line. They turn on no fact, so they stand with the ordinary ones. */
      source: loose.find(isSource),
      others,
    };
  }
  /* The side, its charges and the condition. It stands above the figures on every page but the first, whose title says it. */
  function conditional(open) {
    if (open.list.length)
      text(`${offer ? 'The offer' : 'As charged'}${several || c.offer ? chargesIn : ''}. Conditional only.`, {
        style: 'bold',
        size: 10,
        after: scope ? 1 : 4,
      });
    if (scope) text(scope, { style: 'bold', size: 10, after: 4 });
  }
  /* The notices on merged counts, and the days of an offense that lie after another day, in a few words for a first page without room. The next page has them whole. */
  function noticesInBrief() {
    const merged = new Map(),
      passed = new Map(),
      put = (map, key, id) => key && map.set(key, [...(map.get(key) || []), id]);
    v.live.forEach(x => {
      const kinds = v.notes.filter(n => n.merged && n.of === x.id).map(n => n.merged);
      put(merged, kinds.join(), x.id);
      put(passed, x.passed && and0(x.passed.what), x.id);
    });
    return [
      ...[...merged].map(
        ([kinds, ids]) =>
          `${cap(chargesOf(ids))} ${
            ids.length < 2 ? 'is marked as merged but has' : 'are marked as merged but have'
          } a higher ${kinds.replace(',', ' and ').replace('score', 'gravity score')}. ${
            /grade/.test(kinds) ? 'The totals may be too low.' : 'Which range applies is open.'
          }`,
      ),
      ...[...passed].map(
        ([days, ids]) =>
          `The day of the offense${ids.length < v.live.length ? ` on ${chargesOf(ids)}` : ''} is after ${days}.`,
      ),
      ...v.notes.map(n => n.first).filter(Boolean),
      `See page ${ahead}.`,
    ].join(' ');
  }
  /* The name of the table, and in one breath with it that nothing here is final [P02]. What has to be checked before any figure is used follows, before the first figure: the score [A05], a DUI line that prints a number [A03] and, where no line below stands for them, the facts that are open. */
  function headOf(title, open, named, brief) {
    if (!dry) {
      now = title;
      mark(title);
    }
    if (!open.list.length) return text(title, { style: 'bold', size: 11.5, after: 3, as: 'h2' });
    const l = [
      /* What nobody may take the totals for, while a merged count is higher than the ones in them. */
      ...(brief ? [[noticesInBrief()]] : v.notes.filter(aheadOf).map(n => [cited(n)])),
      firstChecks(c, v, { brief }),
      named && [
        open.beside.length && `Still open: ${open.beside.join('; ')}. Each can change a figure.`,
        open.proof && PROOF_TOO,
      ],
    ]
      .map(k => (k || []).filter(Boolean).join(' '))
      .filter(Boolean);
    beside1(() => {
      text(`${title}. No final ${several ? 'total' : 'figure'} until the records below are checked.`, {
        style: 'bold',
        size: 11,
        x: M + 10,
        after: 2,
        as: 'h2',
      });
      l.forEach(t => text(t, { size: 8.8, lead: 1.34, x: M + 10, after: 1 }));
      y += 6;
    }, TONE.depends);
  }
  /* Every count, what is established, and the ordinary totals. home: they stand on page one. */
  function counts({ t, many, sure, loose, source }, open, home) {
    const heads = first => {
      if (first && home) {
        if (scope) text(scope, { style: 'bold', size: 10, after: 4 });
      } else conditional(open);
      answerHead(unalike() ? 'Charge' : headed('Charge', v.live));
      if (unalike() && inHead) answerLine([{ col: 0, to: 5, words: [{ t: assumes(v.live), color: INK }] }]);
    };
    keep(() => {
      heads(true);
      columns = heads;
      countLine(v.live[0]);
    });
    columns = heads;
    v.live.slice(1).forEach(countLine);
    /* A single charge that leads with the result without an excluded conviction has it in its own line already. Its place is taken by the figures at the score as entered. */
    sure.forEach(s =>
      !several && s.id === EXCLUDED
        ? otherLine(
            {
              ...s,
              ...byKey(t),
              id: AS_ENTERED,
              parts: null,
              with: [],
              notes: [v.live[0].lead.unsure, v.live[0].ranges[0].unsure],
            },
            true,
            rangeAltName(v.live[0].ranges[0], v.live[0]),
          )
        : otherLine(s, !many, undefined, undefined, assumedTotal()),
    );
    if (several && t) {
      const first = sure.filter(s => !s.held),
        entered = enteredName(first),
        /* The figures at a score that still counts an excluded conviction are named by that score, as in the totals on the screen (linesOf). */
        name = !first.length
          ? ''
          : !entered
          ? 'Otherwise '
          : (onlyEntered(first) ? entered : 'Otherwise, ' + low(entered)) + ', ',
        /* Where another result is open, these are called what they are. */
        ordinary = (sure.length || loose.length) && !name ? ', ordinary' : '',
        which = t.left.length ? ', ' + chargesOf(t.counted) : '',
        rows = byKey(t);
      /* The warning under the totals never moves to the next page without them. */
      keep(
        () =>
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
                words: [
                  { t: name ? name + low(word) : word, style: 'medium', size: 10, color: INK },
                  { t: assumedTotal(), color: INK },
                ],
              },
              ...four(rows, side, true).map((words, i) => ({ col: 2 + i, words })),
            ]),
          ),
        open.list.length ? 60 : 0,
      );
      if (source) otherLine(source, !many, undefined, undefined, assumedTotal());
    }
    columns = null;
  }
  /* Two orders of one figure: “10 years (consecutive: 10 years plus 90 days)”. The years in brackets behind the months stay in the table. */
  function ordered(r, many) {
    const [a, b] = ['together', 'apart'].map(k =>
      (r ? r.both || r[k] || '' : '')
        .replace(/ \([^()]*(?:year|month)[^()]*\)/g, '')
        .replace(/^Depends on the facts of (charges? .*)$/, 'depends on $1'),
    );
    return a === b || !many ? a : `${a} (consecutive: ${b})`;
  }
  /* What one open fact would change, in a line: only the figures that it moves. A range that only follows a higher minimum stands in the table behind this page, and so does one whose score is not settled. */
  function moved(s, rows, many) {
    const say = (key, name) => {
        const a = ordered(s[key], many);
        return a && a !== ordered(rows[key], many) ? `${name} ${a}.` : '';
      },
      score = raised(s),
      l = [score && score + '.', say('minimum', 'Minimum'), say('maximum', 'Maximum'), say('fine', 'Fine')].filter(
        Boolean,
      );
    return [
      ...l,
      ...(l.length > (score ? 1 : 0) && (!score || /not settled/.test(score))
        ? []
        : [say('range', 'Range'), say('probation', 'Probation')]),
    ]
      .filter(Boolean)
      .join(' ');
  }
  /* Two qualifying priors are an example of a term and no limit. Page one has the sentence that was accepted for it [A02]. What the court has to find for life stands behind the page. */
  function strikeNote(s) {
    return (s.notes.find(t => /^With (?:two|one) qualifying prior/.test(t)) || '').replace(
      / The court may impose life.*$/,
      '',
    );
  }
  /* Right under the ordinary totals: that they are not final, and what each open fact would make of them, one line each. Without room for the lines it names the page that has them, and the highest of them. */
  function unresolved({ t, many, loose, others }, open, form) {
    if (!open.list.length) return;
    const lead = `Unresolved. Do not quote ${many ? 'a single total' : 'these figures as final'}.`,
      strike = loose.map(strikeNote).filter(Boolean),
      /* One qualifying prior and two are told apart [A02]. */
      single = loose.filter(s => /-one$/.test(s.id)).map(s => `${altName(s)}: minimum ${ordered(s.minimum, many)}.`),
      /* What a refused test proves is open in the figures themselves, so the other result always stands beside them (engine/refusal.mjs). It is no higher one. */
      [beside, raising] = [true, false].map(on => loose.filter(s => (s.family === 'refusal') === on)),
      top = key => {
        const size = s =>
          length(ordered(s[key], many).replace(/ \(consecutive.*$/, '')) * 1000 + length((s[key] || {}).apart || '');
        return raising.length ? raising.reduce((a, s) => (size(s) > size(a) ? s : a)) : null;
      },
      rows = t && byKey(t),
      highest = ['minimum', 'maximum']
        .map(key => {
          const s = top(key),
            a = s && ordered(s[key], many);
          return a && a !== ordered(rows[key], many) ? `${key} ${a}` : '';
        })
        .filter(Boolean)
        .join(', '),
      said = form.rows
        ? [mixedOf(others), open.proof && loose.length && PROOF_TOO]
        : [
            loose.length > 0 &&
              `The figures with each open fact are on page ${doc.getNumberOfPages() + 1}.${
                highest ? ` The highest there: ${highest}.` : ''
              }`,
            ...single,
            ...beside.map(s => `${altName(s)}: ${moved(s, t && byKey(t), many)}`),
            ...strike,
          ];
    keep(() => {
      const at = y;
      node('tr', {}, () =>
        node('td', { cols: 6 }, () => {
          y += 2;
          text(lead, { style: 'bold', size: 10, x: M + 10, after: 1 });
          if (assumedTotal() || said.some(Boolean))
            text([assumedTotal(), ...said].filter(Boolean).join(' '), { size: 8.8, lead: 1.34, x: M + 10, after: 3 });
        }),
      );
      decor(() => {
        doc.setFillColor(...TONE.depends);
        doc.rect(M, at + 1.5, 2.4, y - at - 4, 'F');
      });
    });
    if (form.rows) loose.forEach(s => openLine(altName(s), moved(s, rows, many), strikeNote(s)));
    const rest = form.rows ? open.rest : [];
    if (rest.length)
      text(`${loose.length ? 'Also open' : 'Still open'}: ${rest.join('; ')}. Each can change a figure.`, {
        size: 8.8,
        lead: 1.34,
        x: M + 10,
        after: 2,
      });
    y += 1;
    rule(4.5);
  }
  /* One open fact at the left, and what it would change beside it. */
  function openLine(name, says, more) {
    const x = M + 10,
      x2 = M + 272,
      size = 8.6,
      h = size * AT,
      a = wrap(name, x2 - x - 8, 'medium', size),
      b = wrap(says, R - x2, 'normal', size),
      m = more ? wrap(more, R - x, 'normal', 8.3) : [],
      body = Math.max(a.length, b.length) * h;
    need(body + m.length * h + 3);
    const top = y;
    node('tr', {}, () => {
      node('th', { text: clean(name), scope: 'row', cols: 3 }, () =>
        lines(a, x, top + size * 0.82, size, h, 'medium', INK),
      );
      node('td', { cols: 3 }, () => {
        node('p', { text: clean(says) }, () => lines(b, x2, top + size * 0.82, size, h, 'normal', INK));
        if (more) node('p', { text: clean(more) }, () => lines(m, x, top + body + size * 0.82, 8.3, h, 'normal', SOFT));
      });
    });
    y = top + body + m.length * h + 2.5 * air();
  }
  /* What the totals take for granted, in small print. Which counts merge is open until somebody decides it [B04]. */
  function takenFor({ t, on, loose }, form) {
    const small = { size: 8.5, color: SOFT, after: 2 };
    if (several && t) {
      [...new Set(byRows(t).flatMap(r => r.gaps))]
        /* Where an open result has a higher minimum, the lines above say so already. */
        .filter(g => !/^It could be higher/.test(g) || !loose.some(s => PROVEN.has(s.family)))
        .map(g => g.replace(/^It could be higher/, 'The mandatory minimum could be higher').replace(RC_SHUT, RC_WAIVED))
        .forEach(g => text(paper(cap(g)), small));
      if (v.notes.includes(MERGES) && !form.brief) text(SHARED, small);
      v.live
        .filter(x => x.twin)
        .forEach(x => text([twinLine(x), cap(x.twin.cite) + '.', x.twin.more].filter(Boolean).join(' '), small));
    }
    if (form.sources && on.length) text(`Authority: ${authority(v)}.`, { ...small, after: 4 });
  }
  /* Page one, and the next where the figures do not fit on it. The figures are never cut by the end of a page: they stand whole on page one, or all of them stand on page two [P02]. */
  function bench(short, q) {
    if (!v.live.length) return doFirst();
    const open = openFacts(c, v),
      title = !several
        ? 'The charge'
        : v.live.length === v.views.length
        ? 'All charges'
        : cap(chargesOf(v.live.map(x => x.id))),
      figures = (form, home) => {
        keep(() => headOf(title, open, !form.rows, form.brief), 60);
        counts(q, open, home);
        unresolved(q, open, form);
        takenFor(q, form);
        if (short)
          text(
            `${standsAlone(
              doc.getNumberOfPages(),
            )} The appendix has the rest: each result in full, the rules and the citations.`,
            {
              size: 8.5,
              color: SOFT,
            },
          );
      },
      page1 = form => {
        doFirst();
        figures(form, true);
      },
      /* What gives way where there is no room: first the charges say in one line what their figures assume without a day (unalike), then the authority goes behind the page, then the lines are set closer, then the lines for each open fact give way to their names, and last the notices on merged counts and on a day of the offense that lies after another one, which then stand whole on the next page. */
      forms = [{ rows: true, sources: true }, { rows: true }, { sources: true }, {}]
        .flatMap(f => (unalike() ? [f, { ...f, inHead: true }] : [f]))
        .flatMap(f => [f, { ...f, snug: true }]),
      told = v.notes.some(aheadOf) || v.live.some(x => x.passed),
      fits = (draw, room) => f => {
        let h = 0;
        set(() => (h = height(() => draw(f))), f);
        return h <= room;
      },
      set = (draw, f) => {
        snug = tight || !!f.snug;
        inHead = !!f.inHead;
        draw(f);
        snug = tight;
        inHead = false;
      },
      whole = [...forms, ...(told ? forms.map(f => ({ ...f, brief: true })) : [])].find(fits(page1, FOOT - y));
    if (whole) set(page1, whole);
    else {
      pushed = true;
      doFirst();
      headOf(title, open, true, told);
      v.live.forEach(x =>
        text(
          [
            (several ? x.id + '. ' : '') + fullName(x),
            nameOf(x.row),
            x.row.entry && gradeLine(x.row.grade).replace(/^Grade (?=[FM]\b)/, ''),
          ]
            .filter(Boolean)
            .join(', ') + '.',
          { size: 9.2, lead: 1.34, after: 1 },
        ),
      );
      y += 4;
      text(`The figures are on page ${ahead}, together with what they assume.`, { style: 'bold', size: 10 });
      page();
      figuresOn = doc.getNumberOfPages();
      const f = forms.find(fits(g => figures(g, false), FOOT - TOP)) || forms[0];
      set(g => figures(g, false), f);
      return f;
    }
    return whole;
  }
  /* Every other result with its four figures in both orders. */
  function inFull({ many, loose, others }, open, name = 'Every other result in full') {
    if (!loose.length) return;
    const heads = () => {
        conditional(open);
        answerHead(headed('If one fact changes', several ? countedIn(v) : v.live));
      },
      all = () => {
        keep(() => {
          h2(name);
          heads();
          columns = heads;
          otherLine(loose[0], !many);
        });
        columns = heads;
        loose.slice(1).forEach(s => otherLine(s, !many));
        columns = null;
        if (mixedOf(others)) text(mixedOf(others), { size: 8.5, color: SOFT, after: 3 });
      };
    keep(all);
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
    const plain = kind === 'client',
      x = plain ? compareView(c, asClient) : compareView(c),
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
        text(plain ? [...waiting, ...uncomparedFor(x.closed || []), 'Ask your lawyer.'].join(' ') : x.empty, {
          size: plain ? 11 : 9.5,
          after: 7,
        });
      });
      return separate();
    }
    /* No range for a client while the score of that side still counts an excluded conviction. */
    const recountIn = (f, q) => plain && f.key === 'range' && !!q.lead && isRecount(q.lead);
    const cell = (f, q) =>
      recountIn(f, q)
        ? UNSETTLED
        : q.one !== undefined
        ? say(f, q.one)
        : plain
        ? bothWays(say(f, q.concurrent), say(f, q.consecutive))
        : `${q.concurrent} concurrent\n${q.consecutive} consecutive`;
    /* The name of a figure says no more than both sides hold. */
    const named = f =>
      f.key !== 'maximum'
        ? CLIENT[f.key]
        : f.a.lead || f.b.lead
        ? CLIENT.worked
        : f.a.longer || f.b.longer
        ? CLIENT.ordinary
        : CLIENT.maximum;
    /* The client reads no range for a side with a line that has two printed scores, and nothing that rests on one of them. So the row for the second score is the lawyer's alone. */
    const [filed, offered] = ['a', 'b'].map(k => plain && x.figures.some(f => f[k].two)),
      open = (f, i) => ['range', 'probation'].includes(f.key) && [filed, offered][i],
      ranges = x.figures.filter(f => ['range', 'probation'].includes(f.key) && !f.source),
      figures = x.figures.filter(f => !(plain && f.source) && !(filed && offered && ranges.indexOf(f) > 0));
    const row = f =>
      cols(
        plain ? (filed && offered && f === ranges[0] ? CLIENT.range : named(f)) : f.label,
        ...[f.a, f.b].map((q, i) => (open(f, i) ? NOT_SETTLED : cell(f, q))),
        {
          /* Another result is told in the client’s words, as on the later pages of the sheet: no number for a range whose score nobody has settled [A04], and of a prior record score the lower end with its one condition [A05]. */
          under: [f.a, f.b].map((q, i) =>
            open(f, i) || recountIn(f, q)
              ? []
              : plain
              ? [
                  ...clientLead(q, cell(f, q.plain || q)),
                  ...(q.notes || []).map(tell),
                  ...(q.alts || []).flatMap(a => clientBeside(a, f.key, [x.a, x.b][i].views)),
                ].filter(Boolean)
              : (q.gaps || []).map(paper),
          ),
        },
      );
    /* For the client, where the lawyer's table has the same in both columns of every row, the sentence that nobody has to look for a difference. */
    const figuresOf = q => JSON.stringify([q.one, q.concurrent, q.consecutive, q.gaps]),
      unmoved = plain && x.figures.length > 0 && x.figures.every(f => figuresOf(f.a) === figuresOf(f.b));
    const heads = () => columnHeads('As charged', 'Offer', plain ? [] : [x.a, x.b].map(q => assumes(countedIn(q))));
    keep(() => {
      h2('What the offer changes');
      text(otherSide(x), { size: plain ? 11 : 9.5, after: 7 });
      x.merged
        .map(n => (plain ? n.client : [n.side, cited(n)].filter(Boolean).join(' ')))
        .filter((t, i, l) => t && l.indexOf(t) === i)
        .forEach(t => text(t, { style: plain ? 'bold' : 'medium', size: plain ? 11 : 9.5, after: 7 }));
      if (unmoved) text(NO_CHANGE, { size: 11, after: 7 });
      if (figures.length) {
        heads();
        row(figures[0]);
      }
    });
    columns = heads;
    figures.slice(1).forEach(row);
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
  /* cites: the Short report, which has no part of its own for an area. So the authority and the lead of the area stand in the row. */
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
        lead = cites && !plain && k.lead ? doc.splitTextToSize(clean(k.lead), RT - x3) : [],
        h = Math.max(names.length * L1, (Math.max(1, l.length) + lead.length) * L1 + small.length * L2);
      need(h + 6);
      node('tr', {}, () => {
        font('normal', 9.5, SOFT);
        const label = { text: clean(k.label) },
          name = () => names.forEach((t, i) => put(t, M, y + 8.2 + i * L1));
        if (!paged) node('th', { ...label, scope: 'row' }, name);
        else
          node('th', { scope: 'row' }, () => {
            const it = node('a', { ...label, to: label.text, say: 'Go to ' + label.text }, name),
              page = doc.getNumberOfPages();
            if (it) refs.push({ node: it, label: k.label, page, box: [M, y - 2, R, y + h + 2], number: y + 8.2 });
          });
        font('medium', 9.5, TONE[k.status]);
        node('td', { text: STATUS[k.status] }, () => put(STATUS[k.status], x2, y + 8.2));
        node('td', {}, () => {
          font('normal', 9.5, INK);
          if (l.length) node('p', { text: clean(k.headline) }, () => l.forEach((t, i) => put(t, x3, y + 8.2 + i * L1)));
          if (lead.length)
            node('p', { text: clean(k.lead) }, () => lead.forEach((t, i) => put(t, x3, y + 8.2 + (l.length + i) * L1)));
          font('normal', 8.5, SOFT);
          if (small.length)
            node('p', { text: clean(by), soft: true }, () =>
              small.forEach((t, i) => put(t, x3, y + 7.6 + (l.length + lead.length) * L1 + i * L2)),
            );
        });
      });
      y += h + 2;
      rule(4.5);
    });
  }
  /* What has a deadline, or has to be asked before one can be known, comes before every figure. Each notice is kept whole, with a bar beside it. */
  function beside1(draw, tone, tail = 6) {
    keep(() => {
      const top = y,
        page = dry || doc.getNumberOfPages();
      draw();
      decor(() => {
        if (page !== doc.getNumberOfPages()) return;
        doc.setFillColor(...tone);
        doc.rect(M, top + 1, 2.4, y - top - 1 - tail, 'F');
      });
    });
  }
  /* What is due or has to be asked today, before the figures. The rule behind each stands after them. A review of immigration alone with the client is a step in every case, whatever has been answered [P01, A07]. The door of a child-care center is a question that most violent charges bring, so it stands with the other questions. */
  function doFirst() {
    const door = v.duties.find(d => d.rule === 'childcare-entry' && d.status === 'ask'),
      due = openDuties().filter(d => d !== door),
      asks = [...v.unasked.map(f => f.ask), ...(door ? ['entry to a child-care center'] : [])],
      most = 5,
      shown = due.slice(0, most),
      /* After the last step that is running, as on the screen. */
      at = shown.reduce((n, d, i) => (isPressing(d) ? i + 1 : n), 0),
      /* The charges behind a step are named where it is not all of them. */
      every = chargesOf(v.live.map(x => x.id)),
      step = d => [d.title, d.paper + (several && d.because && d.because !== every ? ` Because of ${d.because}.` : '')],
      l = [
        ...shown.slice(0, at).map(step),
        ...(v.live.length
          ? [
              [
                'Private immigration review before plea or diversion',
                'Verify offense, admissions, custody and proposed sentence.',
              ],
            ]
          : []),
        ...shown.slice(at).map(step),
        ...(due.length > most
          ? [['And more', `${due.length - most} more after the figures, under “Do first: the rules”.`]]
          : []),
        ...v.again.map(x => [x.title, x.text]),
        ...(asks.length ? [['Not asked yet', `${cap(asks.join(', '))}. A blank is not a no.`]] : []),
      ];
    if (!l.length) return;
    text('Do first', { style: 'bold', size: 11.5, after: 3, as: 'h2' });
    steps(l);
    y += 5 * air();
    rule(6);
  }
  /* Steps in two columns, each a few bold words and then what to do. The list runs down the first column and on in the second. A step is never divided. */
  function steps(l) {
    const w = (R - M - 20) / 2,
      size = 9.2,
      h = size * 1.3 * (snug ? 0.97 : 1),
      gap = 4 * air(),
      set = l.map(([head, s]) => {
        const all = clean(s),
          k = wrap(head + '.', w, 'bold', size),
          used = wide(k[k.length - 1], 'bold', size) + size * 0.3;
        font('normal', size);
        const beside = w - used > 60 ? doc.splitTextToSize(all, w - used)[0].trimEnd() : '',
          rest = all.slice(beside.length).trim();
        return { k, used, beside, all, more: rest ? wrap(rest, w, 'normal', size) : [] };
      }),
      tall = q => (q.k.length + q.more.length) * h + gap,
      high = part => part.reduce((n, q) => n + tall(q), 0),
      room = n => Math.max(high(set.slice(0, n)), high(set.slice(n))),
      /* It is divided where it takes the least room. */
      half = set.map((_, i) => i + 1).reduce((a, n) => (room(n) < room(a) ? n : a), set.length);
    need(room(half));
    const top = y;
    set.forEach((q, i) => {
      const second = i >= half,
        x = M + (second ? w + 20 : 0),
        at = top + high(set.slice(second ? half : 0, i)) + size * 0.82,
        last = at + (q.k.length - 1) * h;
      node('li', {}, () => {
        node('b', { text: clean(l[i][0]) + '.' }, () => lines(q.k, x, at, size, h, 'bold', INK));
        node('span', { text: q.all }, () => {
          if (q.beside) lines([q.beside], x + q.used, last, size, h, 'normal', INK);
          lines(q.more, x, last + h, size, h, 'normal', INK);
        });
      });
    });
    y = top + room(half) - gap;
  }
  function openDuties() {
    return v.duties.filter(d => d.now || d.status === 'ahead');
  }
  /* The same again with the rule, the recipient, the proof and the citation of each. */
  function dutyRules(short) {
    const open = openDuties(),
      done = v.duties.filter(d => !open.includes(d)),
      long = open.length > 6,
      /* The notices of one rule share its text. Each keeps its own event, end and points. */
      firstOf = d => open.find(x => x.rule === d.rule && x.area === 'children'),
      /* The rule of a notice that is done stays, because a plea or a verdict starts it again. */
      again = v.again.flatMap(x =>
        x.duties
          .filter(q => !open.some(d => d.rule === q.id))
          .map(q => ({
            rule: q.id,
            duty: q,
            title: q.title,
            paper: x.text,
            status: 'ahead',
            points: [],
          })),
      ),
      heads = [...open.filter(d => d.area !== 'children' || firstOf(d) === d), ...again],
      sharing = d => (d.area === 'children' ? open.filter(x => x.rule === d.rule) : [d]),
      x = M + 12,
      small = { size: 9, color: SOFT, x, after: 2 };
    if (!v.duties.length && !heads.length) return;
    heads.forEach((d, i) =>
      keep(() => {
        if (!i) h2('Do first: the rules');
        beside1(
          () => {
            text(d.title, { style: 'medium', size: 10, x, after: 1, as: 'h3' });
            if (!short || open.length > 5)
              sharing(d).forEach(q =>
                text(q.paper + (several && q.because ? ` Because of ${q.because}.` : ''), { size: 9.5, x, after: 2 }),
              );
            /* In a long list what is not due keeps its section and leaves the rule to the full report. */
            if (short) text(long && isLater(d) ? d.duty.cite + '.' : `${d.duty.short} ${d.duty.cite}.`, small);
            else {
              text(`${d.duty.text} ${d.duty.cite}.`, { size: 9.5, x, after: 3 });
              if (d.duty.penalty) text(d.duty.penalty, { size: 9.5, x, after: 3 });
              if (d.duty.after) text(d.duty.after, { size: 9.5, x, after: 3 });
              [...new Set(sharing(d).flatMap(q => q.points))].forEach(t => text('To decide or check: ' + t, small));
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
        if (!i && !heads.length) h2('Do first: the rules');
        text(`${d.title}. ${d.paper}`, { ...small, x: M, after: 3 });
      }),
    );
  }
  function attorney(short) {
    const q = answered(),
      form = bench(short, q),
      others = name => inFull(q, openFacts(c, v), name);
    let named;
    /* What follows starts on a page of its own. In the short report nobody has to read it [P02]. */
    if (v.live.length) {
      const n = doc.getNumberOfPages();
      page();
      if (short) {
        const start = () => {
            h2('Appendix');
            text(`${standsAlone(n)} Read on only for each other result in full, the rules and the citations.`, {
              size: 9.5,
              color: SOFT,
              after: 6,
            });
          },
          most = FOOT - TOP;
        /* A table that fills the page by itself begins at its top, with the name of this part in the head of the page. The heading would otherwise stand alone on a page before it, and page one says already what follows. */
        if (!(form && form.brief) && height(others) < most && height(start) + height(others) > most)
          (heads[doc.getNumberOfPages()] = 'Appendix'), (named = 'Appendix: every other result in full');
        else start();
      }
    }
    /* What page one had only in short. Where the figures stand on page two, it stands there with them. */
    if (form && form.brief)
      keep(() => {
        h2('Notices in full');
        [
          ...v.notes.filter(aheadOf).map(cited),
          ...passedDays(v).map(k => (several ? `${cap(chargesOf(k.ids))}: ${k.text}` : cap(k.text))),
          v.notes.includes(MERGES) && SHARED,
        ]
          .filter(Boolean)
          .forEach(t => text(t, { size: 9.5, after: 4 }));
        y += 4;
      });
    others(named);
    if (form && !form.sources && q.on.length) text(`Authority: ${authority(v)}.`, { size: 8.5, color: SOFT, after: 4 });
    if (filedCheck(c, v).length)
      keep(() => {
        h2('Records to ask for');
        text(RECORDS, { size: 9.5, after: 6 });
      });
    /* lead: what has to be kept apart before the rules of an area are read (areas.js). */
    const areas = byArea(v.consequences, c.profile).map(k => ({ ...k, lead: (k.list.length && LEADS[k.id]) || '' })),
      profile = c.profile,
      chosen = profile.licensed ? (profile.boards || []).map(subjectOf) : [],
      mine = v.live.some(x => x.row.entry)
        ? forClient(v.consequences, profile).map(k => ({ ...k, headline: paper(k.headline) }))
        : [],
      more = [
        ...v.conditions.map(k => ({ ...k, text: `${cap(chargesOf(k.ids))}: ${floorText(k)}` })),
        /* The ones on merged counts and on days that do not fit each other stand above the totals. */
        ...v.notes.filter(n => !aheadOf(n)),
      ],
      small = { size: 9, color: SOFT, after: 2 };
    const changes = () => {
      if (more.length && !one)
        section(
          'What can change the totals',
          [v.conditions.length && assumes(countedIn(v)), ...more.map(cited)]
            .filter(Boolean)
            .map(t => () => text(t, short ? small : { size: 9.5, after: 4 })),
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
    /* A notice about the days of the case stands on page one, or whole on the next, and is not printed again. */
    v.live.forEach(x => charge({ ...x, alerts: x.alerts.filter(n => !n.on) }, several, short));
    if (short) {
      all();
      return law(short);
    }
    changes();
    if (v.consequences.length)
      areas.forEach(k => {
        if (!k.list.length)
          return section(
            k.label,
            [
              () =>
                text(
                  k.status === 'off'
                    ? 'Not covered in this version. Research it separately.'
                    : `No rule found for ${these}. That ${
                        k.headline === NO_RULE ? 'is not a clearance, and it ' : ''
                      }does not mean there is no consequence.`,
                  { color: SOFT },
                ),
            ],
            'At a glance',
          );
        const blocks = bySubject(k.list)
          .filter(q => !(q.subject.startsWith('lic:') || JOBS.includes(q.subject)) || chosen.includes(q.subject))
          .flatMap(q => q.items.map(m => () => ruleBlock(m, q.label)));
        if (k.id === 'licensing') blocks.push(...boardLists(k, chosen));
        if (k.id === 'work') blocks.push(...jobList(k, chosen));
        if (k.id === 'immigration') blocks.unshift(...privately());
        /* It goes with the first rule, so that it never stands alone under the heading. */
        if (k.lead && blocks.length) {
          const first = blocks.shift();
          blocks.unshift(() => {
            text(k.lead, { size: 9.5, after: 6 });
            first();
          });
        }
        section(k.label, blocks, 'At a glance');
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
              `${several ? cap(chargesOf(k.ids)) + ': ' : ''}${k.title}. ${k.why}${k.check ? ' ' + k.check : ''}${
                k.cite ? ' ' + k.cite + '.' : ''
              }`,
              {
                size: 9.5,
                after: 4,
              },
            ),
        ),
      );
    law(short);
  }
  /* The questions on detention and removal that these charges raise, before the rules behind them [A07]. They are the same whatever is known about the person. */
  function privately() {
    return asksOn(v).map((q, i) => () => {
      if (!i) text('Ask in private about these charges', { style: 'bold', size: 10.5, after: 4, as: 'h3' });
      leadIn(
        `${q.name}${several ? ' (' + chargesOf(q.ids) + ')' : ''}.`,
        `${q.text} ${q.cites.map(a => a.cite).join('; ')}.`,
        { size: 9.5, x: M + 12, after: 4 },
      );
    });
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
  /* A DUI count whose line and history do not fit each other (misfit.js): what each reading would bring, each as a whole and under its own name. */
  function bothReadings(x) {
    if (x.readings.length < 2) return;
    const cell = (t, more) => [{ t, size: 9, color: INK }, more && { t: more }];
    x.readings.forEach((r, i) =>
      keep(() => {
        if (!i) answerHead('What each reading would bring');
        const { view } = r,
          second = view.ranges.find(isSource),
          rangeOf = q => cell(inYears(q.words)[0], q.rc && !view.noRc && 'or restrictive probation, if eligible');
        answerLine([
          {
            col: 0,
            to: 1,
            tag: 'th',
            words: [
              { t: readingName(r, x.readings), size: 8.8, color: INK },
              {
                t: [gradeText(view.row.grade), 'OGS ' + scoresText(view.row), view.prs !== null && 'PRS ' + view.prs]
                  .filter(Boolean)
                  .join(', '),
              },
              assumes(view) && { t: `${cap(assumes(view))}.` },
            ],
          },
          {
            col: 2,
            words: view.range
              ? [
                  twoScores(view) && { t: `${CORRECTION}${second ? '' : ' and ' + CODE}:` },
                  ...rangeOf(view.range),
                  second && { t: `or, ${CODE}:` },
                  ...(second ? rangeOf(second.range) : []),
                  twoScores(view) && { t: second ? NEITHER : SAME },
                ].filter(Boolean)
              : cell(paper(needs(view))),
          },
          { col: 3, words: cell(view.min.text) },
          { col: 4, words: cell(view.maxFull) },
          { col: 5, words: cell(view.fine) },
        ]);
      }),
    );
    y += 4;
  }
  /* What stands behind the figures of one charge: the parts of its range, what another fact would make of it, the limit on a minimum, the notes and the statutes. */
  function charge(x, several, short) {
    const r = x.range,
      note = scoreNote(x),
      hours = hoursNote(x),
      after = one ? v.notes.filter(n => !n.on) : [];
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
          countWords(x.charge).join(', '),
          nameOf(x.row),
          x.row.entry && gradeLine(x.row.grade),
          !x.row.none && ogsLine(x),
          x.prs !== null && !outside(x) && !x.row.none && 'PRS ' + x.prs,
          r && !x.lead && 'Level ' + r.level,
          x.row.entry?.pog &&
            !x.row.none &&
            'Prior offense group ' +
              pogText(x.row.entry.pog).replace(/^Same as the underlying offense$/, 'as for the underlying offense'),
        ]
          .filter(Boolean)
          .join('   |   '),
        { size: 9.5, color: SOFT, after: r ? 8 : 4 },
      );
      if (notAdded(x)) text(notAdded(x), { style: 'medium', size: 9.5, after: 6 });
      if (x.filed) text(filedText(x), { style: 'medium', size: 9.5, after: 6 });
      /* The answers leave no crime, so there is no figure to print. */
      if (x.row.none) {
        /* Beside other charges, a day to correct stands with the notices of the case. An answer that speaks against the line moves no figure, so the short report leaves it out, as it does for any other charge. */
        notesFor(x)
          .filter(k => (one || !k.day) && !(short && k.clash))
          .forEach(k => text(short ? cited(k) : overReadings(x, cited(k)), { size: 9.5, after: 4 }));
        return short || x.readings.length < 2 ? rule(4) : undefined;
      }
      /* The figures themselves are on page one. */
      if (r) {
        const second = x.ranges.find(isSource),
          says = q => q.words + (q.rc && !x.noRc ? ', or probation with restrictive conditions (RC), if eligible' : ''),
          named = q => (q.min ? 'Standard range (minimum term)' : 'Standard range');
        if (assumes(x)) text(`${cap(assumes(x))}.`, { size: 9, color: SOFT, after: 3 });
        grid(
          [
            [
              x.lead ? rangeAltName(x.lead, x) : named(r) + sourceOf(x),
              says(r),
              null,
              x.bar && x.bar.hi !== undefined && ACC,
            ],
            second && [`${named(second.range)}, ${CODE}`, says(second.range)],
            [`Mitigated${sourceOf(x)}`, x.mit || 'None', null, x.bar && x.bar.mit != null && BAND],
            [`Aggravated${sourceOf(x)}`, x.agg || 'None', null, x.bar && x.bar.agg != null && BAND],
            x.lead && [rangeAltName(x.ranges[0], x), x.ranges[0].range.words],
          ].filter(Boolean),
          /* The names with a source are longer. */
          twoScores(x) ? 2 : 3,
        );
        if (twoScores(x)) text(sourceWords(x), { size: 9, color: SOFT, after: 3 });
      }
    });
    if (x.row.none) return short ? undefined : bothReadings(x);
    /* On page one the other results stand with the totals. Here they are the ones of this charge alone. */
    const others = several ? othersOf(x.solo) : [];
    others.forEach((s, i) => {
      keep(() => {
        if (!i) answerHead(headed('This charge alone', [x]));
        otherLine(s, true, altName({ ...s, charges: '' }), [x]);
      });
      columns = () => answerHead(headed('This charge alone', [x]));
    });
    columns = null;
    if (mixedOf(others) && !short) text(mixedOf(others), { size: 8.5, color: SOFT, after: 3 });
    /* Beside other charges, a day to correct stands with the notices of the case. */
    const all = notesFor(x).filter(k => one || !k.day),
      from = figureSources(x.row, x.info).map(k => k.cite),
      small = { size: 9, color: SOFT, after: 2 };
    if (x.applied.length)
      text(
        [`Facts applied: ${x.applied.join('; ')}.`, withoutLine(x) && withoutLine(x) + '.'].filter(Boolean).join(' '),
        {
          style: 'medium',
          size: 9,
          after: 3,
        },
      );
    if (!short && unansweredText(x)) text(unansweredText(x), { size: 9, color: SOFT, after: 3 });
    if (short) {
      once(
        [
          r && r.why,
          hours,
          rcNote(x),
          ...cautions(x),
          ...conditionsOf(x).map(k => ({ ...k, text: 'Mandatory minimum: ' + low(floorText(k)) })),
          ...x.min.notes.filter(k => k.admitted || k.both),
          note,
          ...all.filter(k => k.key),
          ...lineChoice(
            x,
            false,
            all.filter(k => k.key),
          ),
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
  /* What the minimums of a charge still need. The one that was ruled on has its words with the notes of a single charge (ruledNotes), and what a conflict holds back stands with the conditions. */
  function cautions(x) {
    const { ruled, own, shared } = x.min;
    return (ruled ? [shared && own, !(one && x.counted) && ruled] : [x.min])
      .filter(k => k && k.caution)
      .map(k => ({ ...k, text: 'Mandatory minimum: ' + low(k.caution) }));
  }
  /* The bar, behind the answer, with the reason for the mark in its middle. */
  function limit(x) {
    const q = x.bar;
    if (!q) return;
    const why = !q.life && q.kind !== 'probation' && !(q.floor > q.half),
      beyond = why && pastBar(x),
      max = why && (beyond ? 'the ordinary ' : '') + q.say.max;
    keep(() => {
      y += 3;
      text(
        why
          ? `Why the minimum cannot exceed ${q.say.half}${beyond ? ' under the ordinary maximum' : ''}`
          : 'The figures on one line',
        {
          style: 'medium',
          size: 9.5,
          after: 1,
          as: 'h3',
        },
      );
      if (assumes(x)) text(`${cap(assumes(x))}.`, { size: 9, color: SOFT, after: 2 });
      if (why)
        text(
          `A minimum may be no more than half of the maximum, and half of ${max} is ${q.say.half}. This is a limit, not a recommendation. 42 Pa.C.S. § 9756(b)(1).`,
          { size: 9, color: SOFT, after: 2 },
        );
      if (!why && q.kind === 'probation' && !q.life)
        text(
          `If the court imposes confinement, a minimum may be no more than half of the maximum imposed. Half of ${q.say.max} is ${q.say.half}. This is a limit, not a recommendation. 42 Pa.C.S. § 9756(b)(1).`,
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
      line(needsLead(m), cap(needs));
      r.bars.forEach(([k, t]) => line('', `${k}: ${t}.`));
    }
    if (r.relief) line('Relief', r.relief);
    if (boards) line('Boards', boards);
    const from = cites || (r.authority || []).map(k => k.cite);
    text(ruleFoot(m, from), { size: 8.5, color: SOFT, after: 9 });
  }
  function client() {
    const p = c.profile,
      /* Two reminders stand on every sheet, whatever anybody has answered, so the page never tells what was answered [A07, B11]. */
      { neutral, brief } = plain.first,
      always = ['immigration', 'work'].map(k => ({
        rules: [],
        title: neutral[k].title,
        first: neutral[k].text,
        lines: [],
        more: neutral[k].more || [],
        brief: { area: k, text: neutral[k].text },
      })),
      first = [...clientBlocks(v.duties, v.again), ...always],
      /* The door of a child-care center is one of the questions on the first page, until somebody has answered it. What it means stands behind that page until the person was advised, whatever the answer was. */
      door = v.duties.find(d => d.rule === 'childcare-entry' && !d.given),
      behind = door ? [{ ...door.client, first: '', lines: [], rules: [door.rule] }] : [],
      { groups: found, help } = clientLines(v, p),
      all = v.consequences.filter(m => m.area === 'immigration'),
      kinds = { rules: all.map(m => m.rule.id) },
      status = clientStatus(
        [...first, ...behind, ...found.flatMap(g => g.rows), ...help, ...(all.length ? [kinds] : [])].map(r => r.rules),
      );
    stamp = r => status.mark(r.rules || []);
    /* The room under one task. */
    const tail = () => (snug ? 4 : 6),
      task = (d, head, words, more) =>
        keep(() => {
          if (head) h2(head);
          beside1(
            () => {
              const x = M + 10;
              text(d.title + stamp(d), { style: 'bold', size: 11, x, after: 1, as: 'h3' });
              if (words) {
                if (d.first) text(d.first, { size: 10.2, lead: 1.33, x, after: 2 });
                /* What holds from this moment on, whatever the answer turns out to be. */
                if (d.now) text(d.now, { style: 'bold', size: 10.2, lead: 1.33, x, after: 2 });
                /* One line for each event, each with its own end. They never leave the page of the task. */
                d.lines.forEach(t => bullet(t, { size: 10.2, lead: 1.33, x, after: 1 }));
              }
              if (more) d.more.forEach(t => bullet(t, { size: 9.8, lead: 1.33, x, after: 1 }));
              y += tail();
            },
            TONE.yes,
            tail(),
          );
        }),
      tasks = details => first.forEach((d, i) => task(d, !i && 'Do this first', true, details || d.whole)),
      /* The same tasks for a page without room: a bold word and the short sentences of each area, as one paragraph. What stands in full above is said again in full behind the page. */
      inBrief = () => {
        /* Work with children stands with the other words about work. */
        const about = d => d.brief && (d.brief.area === 'children' ? 'work' : d.brief.area);
        first
          .filter((d, i) => !d.brief || first.findIndex(x => about(x) === about(d)) === i)
          .forEach((d, i) => {
            if (!d.brief) return task(d, !i && 'Do this first', true, d.whole);
            const same = first.filter(x => about(x) === about(d)),
              title = (neutral[about(d)] || brief[about(d)]).title,
              words = same.flatMap(x => [x.now, (brief[x.brief.area] || {}).text, x.brief.text]).filter(Boolean);
            keep(() => {
              if (!i) h2('Do this first');
              beside1(
                () => leadIn(title + '.', [...new Set(words)].join(' '), { x: M + 10, after: tail() }),
                TONE.yes,
                tail(),
              );
            });
          });
      };
    /* What cannot wait is asked on the first page and nowhere else. What the lawyer has answered is not asked again. Citizenship is never one of these questions: the reminder above stands for it on every sheet. */
    const say = plain.first,
      open = id => p[id] === undefined || p[id] === null,
      named = ids => ids.filter(open).flatMap(id => say.lists[id]),
      or = l => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' or ' + l[l.length - 1]),
      with0 = (t, l) => l.length && t.replace('{0}', or(l)),
      asksOfChildren = first.some(d => (d.rules || []).some(r => /^(?:cps|school|educator|home)-notice$/.test(r))),
      care = named(asksOfChildren ? ['elder'] : ['children', 'elder']),
      living = named(['housing', 'military', 'publicjob']),
      /* Each question by its id: the sentence beside its box, and the few words that some have where the boxes stand behind the page. */
      asked = [
        ['gun', open('gun')],
        ['family', open('family')],
        ['order', open('order')],
        ['bail', true],
        ['licensed', !(p.boards || []).length && p.licensed !== false],
        ['cdl', open('cdl')],
        ['care', care.length > 0],
        ['door', !!door && !door.answered],
        ['earlier', !['record', 'agreed'].includes(c.prsBasis)],
        ['living', living.length > 0],
      ]
        .filter(([, on]) => on)
        .map(([id]) => id),
      words = { care: or(care), living: or(living) },
      sentence = id => (id === 'door' ? door.client.first : say.tell[id].replace('{0}', words[id])),
      /* What has a time limit stands first. */
      phrases = Object.keys(say.about)
        .filter(id => asked.includes(id))
        .map(id => say.about[id]);
    const blank = c.prs === null && !scored && v.live.some(x => x.strip),
      /* Whether there are numbers at all (inShort). A sentence that points to them stands only where there are. */
      numbered = several ? counted : v.live.some(x => !x.row.none),
      why = say.why.replace(' below', ''),
      asks = why =>
        keep(() => {
          h2(
            asked.length > 1
              ? 'Tell your lawyer today if any of these is true'
              : 'Tell your lawyer today if this is true',
          );
          text(why, { size: 10.2, lead: 1.33, after: 3 });
          boxes(asked.map(sentence));
        }),
      asksInBrief = () =>
        keep(() => leadIn('Tell your lawyer today', say.about.some.replace('{0}', or(phrases)), { after: 2 })),
      sign = () =>
        keep(() => {
          h2('Before you sign anything');
          say.sign.forEach(t => bullet(t, { size: 10.2, lead: 1.33, after: 1.5 }));
        }),
      front = (t, numbers) => {
        if (t.brief) inBrief();
        else tasks(t.more);
        if (t.lean) {
          y += 2 * air();
          asksInBrief();
        } else {
          if (t.brief) text(say.behind, { size: 10.2, lead: 1.33 });
          asks(numbered ? say.why : why);
        }
        sign();
        if (numbers) return inShort(blank, t);
        if (t.over || !numbered) return;
        y += 6 * air();
        text(say.next, { style: 'bold', size: 10.2, lead: 1.33 });
      },
      /* All of this belongs on the first page, the numbers with everything they assume included [A01]. Where it is too long, one thing after another gives way: the space between the lines, the details of a task, its longer words, the other results in the table except those of the minimum, that some charges may count as one, the boxes beside the questions with the causes of a longer sentence that the lines under the table name too, and the last of those results. Before each of these the lines can stand a little closer once more. Nothing is lost: what leaves the page stands right behind it. */
      forms = [
        { more: true, rows: true },
        { rows: true },
        { brief: true, rows: true },
        { brief: true, rows: 'minimum' },
        { brief: true, rows: 'minimum', apart: true },
        { brief: true, lean: true, rows: 'minimum' },
        { brief: true, lean: true, rows: 'minimum', apart: true },
        { brief: true, lean: true },
        { brief: true, lean: true, apart: true },
      ].flatMap(t => {
        const closer = l => [l, { ...l, snug: true }, { ...l, snug: 'most' }];
        return [...closer(t), ...(t.lean ? closer({ ...t, once: true }) : [])];
      }),
      fits = numbers => t => {
        snug = t.snug || false;
        return height(() => front(t, numbers)) <= FOOT - y;
      },
      /* A page that cannot hold the numbers whole leaves all of them to the next one [P02]. */
      whole = forms.find(fits(true)),
      /* Steps with a running clock are never shortened, so they alone can be longer than the page. Then the first page says at its top that the numbers follow. */
      form = whole || forms.find(fits(false)) || { ...forms[forms.length - 1], over: true };
    pushed = !whole;
    snug = form.snug || false;
    if (form.over && numbered) text(say.later, { style: 'bold', size: 10.2, lead: 1.33, after: 4 });
    front(form, !!whole);
    snug = false;
    if (!whole) keep(() => inShort(blank, { rows: true }));
    if (form.lean) asks(whole && numbered ? say.whyBehind : why);
    /* Behind the page: the details of each task, after its full words where the page had only the short ones. */
    [
      ...first.filter(
        d => (form.brief && d.brief && d.first !== d.brief.text) || (!form.more && d.more.length && !d.whole),
      ),
      ...behind,
    ].forEach((d, i) =>
      task(
        { ...d, now: '' },
        !i && 'More about what to do first',
        !!(form.brief && d.brief && d.first !== d.brief.text),
        true,
      ),
    );
    const big = { size: 11, lw: 190 },
      jail = v.live.some(x => x.range && x.range.min),
      /* A sheet without a single range does not name the score and the dates of its ranges. */
      sides = c.offer ? compareView(c) : { a: v, b: v },
      shownHere = [...sides.a.live, ...sides.b.live],
      ranged = !shownHere.some(openRange) || shownHere.some(x => x.range && !openRange(x));
    if (v.live.length)
      keep(() => {
        h2('How to read this sheet');
        text(
          `This sheet lists what the law allows for ${
            one ? 'the charge' : 'the charges'
          } below and what a conviction could change in your life. It is not a prediction. Your lawyer can tell you what is likely.`,
          { size: 11.5, after: 5 },
        );
      });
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
                scoreText && ranged && !v.live.every(x => x.lead || !x.strip)
                  ? ` ${
                      c.prs !== null
                        ? `This sheet uses a score of ${c.prs}${scored ? ` (${scored})` : ''}.`
                        : `${cap(scored)}.`
                    }`
                  : ''
              }${ranged ? ' The ranges are for offenses since January 1, 2024.' : ''}`) +
          uncovered.map(t => ' ' + t).join(''),
        { size: 11.5, after: 4 },
      );
    v.live.forEach(x =>
      keep(() => {
        const facts = clientCounts(x),
          [head, rest] = x.row.entry ? nameParts(x) : [clientName(x), ''];
        h2(`${several ? x.id + '. ' : ''}${head}`, several ? 'Charge ' + x.id : 'The charge');
        if (rest) text(rest, { size: 10.5, after: 3 });
        text(
          [countWords(x.charge).join(', '), x.row.entry ? nameOf(x.row) : 'Entered by its grade only']
            .filter(Boolean)
            .join('   |   '),
          { size: 9.5, color: SOFT, after: 6 },
        );
        if (standing(x)) text(standing(x), { size: 11, after: 6 });
        if (filedForClient(x)) text(filedForClient(x), { size: 11, after: 6 });
        if (x.row.none) return text(x.row.none.closed ? closedFor(x) : NO_CRIME, { size: 11, after: 6 });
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
            /* Where two scores are printed for the line, nothing that rests on one of them stands under the answer. */
            notes: (openRange(x)
              ? []
              : [
                  facts,
                  standIn(x),
                  hoursNote(x) && !x.range.min && tell(x.range.hours),
                  ...(x.lead ? [] : x.ranges.map(b => clientRangeAlt(b, x))),
                ]
            ).filter(Boolean),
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
      block([
        () => {
          h2(together() || 'All charges together');
          if (scope) text(scope, { style: 'bold', size: 11, after: 4 });
          apart();
        },
        ...clientTotals(blank),
        ...clientNotes(v).map((t, i) => () => {
          if (!i) y += 1;
          text(t, { size: 11, after: 4 });
        }),
      ]);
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
  /* Boxes to tick, in two columns. The list runs down the first one and on in the second. */
  function boxes(l) {
    const w = (R - M - 18) / 2,
      size = 9.8,
      h = size * 1.3,
      gap = snug ? 2 : 3,
      said = l.map(t => wrap(t, w - 16, 'normal', size)),
      high = part => part.reduce((n, t) => n + t.length * h + gap, 0),
      room = n => Math.max(high(said.slice(0, n)), high(said.slice(n))),
      /* It is divided where it takes the least room. */
      half = said.map((_, i) => i + 1).reduce((a, n) => (room(n) < room(a) ? n : a), l.length);
    need(room(half));
    const top = y;
    said.forEach((t, i) => {
      const second = i >= half,
        x = M + (second ? w + 18 : 0),
        at = top + high(said.slice(second ? half : 0, i));
      decor(() => {
        doc.setDrawColor(...SOFT);
        doc.setLineWidth(0.7);
        doc.rect(x, at + 0.8, 8.5, 8.5);
      });
      node('li', { text: clean(l[i]) }, () => lines(t, x + 16, at + size * 0.82, size, h, 'normal', INK));
    });
    y = top + room(half) - gap;
  }
  /* The other results on the first page. Every number comes from one set of findings that stands in its own line, so no row borrows from another set.
     sure: what is established, all of it together. open: on top of that, the open result that adds the most to the longest sentence and the one that adds the most to the required one, each in both rows that it changes. higher: every open result that adds to this figure, the highest first. */
  function setsOf(t, rows) {
    const keys = ['maximum', 'minimum'],
      size = (r, side) => length((r && (r.both || r[side])) || ''),
      /* A sum that is still open has no size, so no other sum stands above it. */
      above = (a, b) =>
        size(a, 'together') - size(b, 'together') ||
        (isWords((b && b.apart) || '') ? 0 : size(a, 'apart') - size(b, 'apart')),
      sure = key => altsOf(t, key).find(a => a.settled && !a.alone),
      /* What earlier convictions for violence or a sexual offense could bring is an example of a term and no limit, so it has a sentence and no row [A02]. */
      loose = key => altsOf(t, key).filter(a => !a.held && !a.settled && !['violent', 'sexual'].includes(a.family)),
      higher = key =>
        loose(key)
          .filter(a => above(a, sure(key) || rows[key]) > 0)
          .sort((a, b) => above(b, a)),
      ids = keys
        .map(key => higher(key)[0])
        .filter(Boolean)
        .map(a => a.id);
    return {
      sure,
      higher,
      open: key => (keys.includes(key) ? loose(key).filter(a => ids.includes(a.id)) : []),
    };
  }
  /* The DUI counts that an earlier DUI after a diversion program raises, or could raise: the sentence each would have, and that it stands apart. */
  function raisedDui() {
    return v.live
      .filter(x => x.counted)
      .flatMap(x => (x.info.branches || []).filter(b => b.id === 'dui-h1' && b.stack).map(b => ({ x, b })))
      .map(({ x, b }) =>
        plain.first.dui[b.status === 'open' ? 'open' : 'fits']
          .replace('{0}', several ? chargesOf([x.id]) : 'this charge')
          .replace('{1}', Limits.termText(b.fixed ? b.fixed.term : Limits.term(b.floor)))
          .replace('{2}', b.maximum % 12 ? `${b.maximum} months` : `${b.maximum / 12} years`),
      );
  }
  /* The terms that earlier convictions could bring while nobody has entered them, each with the charges it reaches. */
  function strikesOpen() {
    const say = plain.first.strike;
    return Object.keys(say).flatMap(id => {
      const l = v.live
        .filter(
          x => (!several || x.counted) && altsOf(x.solo, 'minimum').some(a => a.id === id && !a.held && !a.settled),
        )
        .map(x => x.id);
      return l.length ? [say[id].replace('{0}', several ? chargesOf(l) : 'this charge')] : [];
    });
  }
  /* What the figures take for granted, in one paragraph right above them: the score, the days nobody has entered, and what a required minimum belongs to. */
  function assumed(blank, hasRange, apart) {
    const say = plain.first,
      on = v.live.filter(x => !x.row.none),
      own = on.filter(x => x.strip && x.prs !== null && x.prs !== c.prs),
      score =
        c.prs !== null
          ? c.prs +
            (several ? ' for each charge' : '') +
            (own.length ? `, but ${and0(own.map(x => `${x.prs} for charge ${x.id}`))}` : '')
          : and0(own.map(x => x.prs + (several ? ` for charge ${x.id}` : ''))),
      undated = on.filter(x => !(x.charge.facts || {}).offenseDate && !(c.dates || {}).offense),
      /* The required minimums that stand whatever is still open, and the charge of each. One that the court has ruled on is in the table already, unless it may fall on another charge. */
      floors = several
        ? on.filter(x => x.counted && (x.min.shared ? x.min.tone === 'yes' : !x.min.ruled) && /^\d/.test(x.min.text))
        : [],
      /* With a second DUI charge in the totals, “that charge” names neither. */
      dui = floors.length === 1 && isDui(floors[0]) && on.filter(x => x.counted && isDui(x)).length === 1;
    return [
      say.assume,
      blank
        ? say.score.none
        : hasRange &&
          score &&
          say.score[['record', 'agreed'].includes(c.prsBasis) ? 'known' : 'assumed'].replace('{0}', score),
      undated.length &&
        (undated.length === on.length
          ? say.undated.all
          : say.undated.some.replace('{0}', chargesOf(undated.map(x => x.id)))),
      undated.length && hasRange && say.undated.since,
      !apart && v.notes.includes(MERGES) && mergeFor(v),
      ...(dui
        ? [say.floor.dui]
        : floors.map(x =>
            /* “90 days, or restrictive probation” is the minimum and another sentence. The minimum alone stands here, as in the table. */
            say.floor.other.replace('{0}', tell(x.min.text.split(', or ')[0])).replace('{1}', `charge ${x.id}`),
          )),
      say.home,
    ]
      .filter(Boolean)
      .join(' ');
  }
  /* The numbers on the first page. rows: with a row for the other results that change them most, in every figure or only in the minimum. lean: without the sentence that says once more what a required minimum is. once: no cause of a longer sentence is named twice. */
  function inShort(blank, { rows: all, lean, apart, once }) {
    const on = v.live.filter(x => !x.row.none),
      t = several ? (counted ? v.totals : null) : on.length ? on[0].solo : null,
      /* What nobody may rely on yet comes before every number, and stands even where there is no number. */
      stops = eachOnce(v.notes.map(n => n.client)),
      stop = () => stops.forEach(s => text(s, { style: 'bold', size: 11, lead: 1.33, after: 4 }));
    if (!t) {
      const none = numberless(v);
      return (
        (stops.length || none) &&
        keep(() => {
          h2('The numbers in short');
          stop();
          if (none) text(none, { size: 10.2, lead: 1.33, after: 4 });
        })
      );
    }
    const say = plain.first,
      /* What a refused test means is open for one charge of several, and the page names it. */
      factOf = k =>
        (say.facts[k] || say.facts.fact).replace(
          '{0}',
          (v.refused || []).length ? chargesOf(v.refused) : 'this charge',
        ),
      many = several && t.counted.length > 1,
      rows = byKey(t),
      /* A line with two printed scores is counted, or the score of a charge still counts an excluded conviction: the range has no number here, and nothing on this page rests on one of them (plain.js, clientRange). */
      unsettled =
        [rows.range, rows.probation].some(r => r && r.from) || (!!rows.range && !!recounted(linesOf(rows.range))),
      keys = ['maximum', 'minimum', ...(blank || unsettled ? [] : ['range']), 'fine'],
      /* What the lawyer still has to check. Which of two printed scores counts is no such fact, and the row of the range says that it is open. */
      checks = openFacts(c, v).keys.filter(k => k !== 'source'),
      /* A passenger under 18 beside a line that counts none can only raise the numbers, so the sheet has a sentence of its own on that. An offer can leave the passenger out on purpose, and no answer could then take the warning over its numbers away. So there the sentence stands alone. */
      named = checks.filter(k => k !== 'raises'),
      doubts = offer ? named : checks,
      /* That sentence says already that the lawyer has to check the passenger, so the list beside it does not. */
      listed = named.filter(k => k !== 'passenger' || !checks.includes('raises')),
      { sure, higher, open: loose } = setsOf(t, rows),
      longer = stillLonger(t, several ? on.filter(x => x.counted) : on, sure('maximum')),
      dui = raisedDui(),
      /* A question about one event has words of its own only where the charges are then counted one by one. Whether they merge is for the court, and no fact that somebody proves. */
      when = a => (a.family !== 'event' || /-each$/.test(a.id) ? say.if[a.family] : '') || say.if.fact,
      ifWords = a => (a.parts.length > 1 ? say.too.replace('{0}', when(a)) : when(a)),
      /* The sentence below on a DUI after a diversion program has the same years in it, so that result has no row of its own here. */
      untold = a => !dui.length || a.parts.some(p => p.family !== 'dui'),
      /* Nobody can tell two rows with the same words apart, such as those for two orders of sentencing. The highest one then stands for all of them. */
      open = key =>
        (all === true || all === key ? loose(key).filter(untold) : [])
          .map(a => higher(key).find(b => ifWords(b) === ifWords(a)) || a)
          .filter((a, i, l) => l.findIndex(b => b.id === a.id) === i),
      /* What could make the longest sentence longer and has no row of its own here, by its cause and without a number. once: without what the sentences under the table say anyway, for a page without room. */
      below = a =>
        a.parts.every(p =>
          p.family === 'dui' ? dui.length > 0 : ['violent', 'sexual'].includes(p.family) && strikesOpen().length > 0,
        ),
      longerIf = [
        ...new Set([
          ...longer.results
            .filter(a => !(once && below(a)) && !open('maximum').some(b => ifWords(b) === ifWords(a)))
            .map(a => ifWords(a).replace(/ as well$/, '')),
          ...longer.causes.map(k => say.if[k]).filter(t => !open('maximum').some(b => ifWords(b) === t)),
        ]),
      ].map(low),
      other = key => altsOf(t, key).length > 0,
      notSure = other('maximum') || other('minimum') || doubts.length > 0 || stops.length > 0,
      least = (rows.minimum.both || rows.minimum.together) + '',
      /* Whether the guidelines print a number at all. A summary offense has none. */
      given = key => !blank && !unsettled && !!rows[key] && /\d/.test(rows[key].both || rows[key].together || ''),
      /* Whether a range that rests on the score stands here. Beside a range that is not settled yet, the probation of another charge is none that the sentence on the score could speak of. */
      ranged = given('range') || (given('probation') && !isWords((rows.range || {}).both || '')),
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
      line = (label, key, words = s => tell(s), left = null, under = '') => {
        /* A range that turns on a gravity score nobody has settled has no number on this page [A04]. Of a prior record score the lowest end stands here, with the condition that brings it [A05]. */
        const put = (name, k, style) => {
            const r = k.either === 'prs' ? k.low : k,
              said = t => (k.two || eitherOf(t) ? say.unsettled : words(t)),
              [short, long] = [said(r.both || r.together), said(r.both || r.apart || r.together)];
            /* One column stands for one charge. A result that counts more of them can still have two figures, and then both stand in it, or the longer one would be missing. */
            put1([name, ...(many ? [short, long] : [short === long ? short : bothWays(short, long)])], style);
          },
          soft = { soft: true },
          entered = sure(key);
        keep(() => {
          put(label, entered || rows[key]);
          /* One event brings the 25-year sentence once. What the other charges for violence then need is open, and the row under the number says so. */
          if (key === 'minimum' && entered && entered.left)
            put1([say.left[entered.left], say.left.still, ...(many ? [say.left.still] : [])], soft);
          /* On a page without room the sentence below on what the lawyer still has to check gives the reason why the ordinary minimum is open. */
          const { both } = rows[key];
          if (entered)
            put(say.ordinary, lean && isWords(both || '') ? { both: plain.figures.refused.short } : rows[key], soft);
          /* A result that a conflict holds back stands under the figure it could change, without a figure of its own. */
          altsOf(t, key)
            .filter(k => k.held)
            .forEach(k => put1([when(k), tell(k.both), ...(many ? [tell(k.both)] : [])], soft));
          open(key).forEach(k => put(ifWords(k), k, soft));
          if (left) put1([left[0], left[1], ...(many ? [left[1]] : [])], soft);
          if (under) {
            y -= 2;
            text(under, { size: 9.4, lead: 1.2, color: SOFT });
          }
          rule(3.5);
        });
      },
      /* What the first numbers count, and which charges a term of 25 years stands for. */
      byRuling = a => a.parts.every(p => p.status === 'found'),
      firsts = keys.flatMap(key => (sure(key) ? sure(key).parts : [])),
      kindsOf = l => [...new Set(l.map(p => p.family))],
      kinds = [firsts.filter(p => p.status !== 'found'), firsts.filter(p => p.status === 'found')].map(kindsOf),
      /* What the columns count. It stands again, with what nobody may rely on yet, wherever the table runs on to another page. */
      heads = () => {
        if (scope) text(scope, { style: 'bold', size: 10.2, lead: 1.33, after: 4 });
        put1(
          [
            '',
            ...(many
              ? ['Sentences at the same time', 'One after another']
              : [several ? cap(chargesOf(t.counted)) + ' only' : 'This charge']),
          ],
          { head: true },
        );
        rule(4.5);
      },
      paired = [sure('maximum'), ...open('maximum')]
        .filter(a => a && a.also)
        .flatMap(a => a.parts.filter(p => p.also && say.higher[p.family]).map(p => ({ p, once: a.once })))
        .filter(({ p }, i, l) => l.findIndex(q => q.p.id === p.id) === i);
    keep(() => {
      h2('The numbers in short');
      /* A notice that says so itself is enough. */
      if (notSure && !stops.some(s => s.startsWith(say.checked)))
        text(`${say.checked} ${say.check}`, { style: 'bold', size: 11, lead: 1.33, after: 4 });
      stop();
      text(assumed(blank, ranged, apart), {
        size: 10.2,
        lead: 1.33,
        after: 4,
      });
      if (firsts.length) {
        const named = l => and0(l.map(k => say.facts[k] || say.facts.fact)),
          [asEntered, asRuled] = kinds;
        text(
          (!asRuled.length ? say.counts : !asEntered.length ? say.countsRuled.replace('{0}', '{1}') : say.countsBoth)
            .replace('{0}', named(asEntered))
            .replace('{1}', named(asRuled)),
          { size: 10.2, lead: 1.33, after: 4 },
        );
      }
      if (
        !blank &&
        !unsettled &&
        [sure('range'), ...open('range')].some(a => a && [a, ...(a.parts || [])].some(p => p.bare))
      )
        text(say.bare, { size: 10.2, lead: 1.33, after: 4 });
      heads();
      columns = () => {
        text(`The numbers in short, continued${notSure ? `. ${say.checked} ${say.check}` : ''}`, {
          style: 'bold',
          size: 10.2,
          lead: 1.33,
          after: 4,
        });
        heads();
      };
      /* A maximum that goes with a mandatory minimum is no limit, and neither is one that a result still open would raise. This page does not let either pass for one. */
      line(
        sure('maximum')
          ? sure('maximum').also || longer.any
            ? say.longestSo
            : say.longest
          : longer.any
          ? CLIENT.ordinary
          : say.longest,
        'maximum',
        undefined,
        null,
        longerIf.length ? say.couldBeLonger.replace('{0}', longerIf.join(', or ')) : '',
      );
    });
    /* A minimum that the judge has to work out for one charge is no part of the number that another charge brings, and the row says so. */
    const judged = many && /^\d/.test(least) ? on.filter(x => x.counted && x.info.minimum.note).map(x => x.id) : [];
    line(
      'Shortest sentence the law requires',
      'minimum',
      s => (/^None/.test(s) ? 'None found' : tell(s)),
      judged.length ? [say.judged.replace('{0}', chargesOf(judged)), tell('Depends on the court’s assessment')] : null,
    );
    if (unsettled && !blank)
      keep(() => {
        put1(['Guideline range for the minimum', say.unsettled, ...(many ? [say.unsettled] : [])]);
        rule(3.5);
      });
    else if (rows.range && !blank)
      line(
        /* A required minimum that stands above it is not in this range either. */
        (other('range') || sure('minimum')) && !sure('range')
          ? 'Ordinary guideline range for the minimum'
          : 'Guideline range for the minimum',
        'range',
        s => inYears(tell(s))[0],
      );
    if (given('probation')) line(CLIENT.probation, 'probation', s => inYears(tell(s))[0]);
    line(other('fine') && !sure('fine') ? 'Ordinary fine' : 'Fine', 'fine');
    columns = null;
    const entered = sure('minimum'),
      small = { size: 10.2, lead: 1.33 },
      words = [
        /* What is still open is no least time. */
        entered && !isWords(entered.both || entered.together)
          ? (byRuling(entered) ? say.leastRuled : say.leastIf).replace('{0}', tell(entered.both || entered.together))
          : !lean &&
            /^\d/.test(least) &&
            (other('minimum') ? say.leastOrdinary : say.least).replace('{0}', tell(least)),
        /* Two totals side by side turn on the charge that carries the one long term. */
        ...[
          ...new Set(
            keys
              .map(k => /\b(\d+)-year term/.exec((sure(k) || {}).turn || ''))
              .filter(Boolean)
              .map(m => m[1]),
          ),
        ].map(n => say.turn.replace('{0}', n)),
        ...paired.map(({ p, once }) =>
          say.higher[p.family].replace(
            '{0}',
            !several ? 'this charge' : once && p.ids.length > 1 ? 'one charge' : chargesOf(p.ids),
          ),
        ),
      ].filter(Boolean);
    if (words.length) keep(() => text(cap(words.join(' ')), { ...small, after: 2 }));
    /* What could change them: earlier convictions first, then a DUI after a diversion program, then what a fine is, then what is still open. On a page without room two of them share a paragraph. */
    const after = [
      strikesOpen(),
      dui.length ? [...new Set(dui), say.dui.after] : [],
      rows.fine && /\d/.test(rows.fine.both || rows.fine.together || '') ? [say.fines] : [],
      [
        listed.length > 0 && say.open.replace('{0}', and0([...new Set(listed.map(factOf))])),
        checks.includes('raises') && say.passenger,
      ].filter(Boolean),
    ];
    (lean ? [after.slice(0, 2).flat(), after.slice(2).flat()] : after)
      .filter(l => l.length)
      .forEach((l, i, all) =>
        keep(() => text(l.join(' '), { ...small, after: i < all.length - 1 ? 2 : snug ? 1 : 4 })),
      );
  }
  /* The rows of the later page, each as a part of its own (block). */
  function clientTotals(blank) {
    const rows = ORDER.map(k => v.totals.rows.find(r => r.key === k)).filter(r => r && !(r.key === 'range' && blank)),
      /* A total that counts a line with two printed scores has no number here, whichever range it would use. */
      twice = v.live.filter(x => x.counted && openRange(x)).map(x => x.id),
      /* Nor has one that still counts an excluded conviction. */
      recount = r => {
        const lead = r.key === 'range' && recounted(linesOf(r));
        return lead && recountFor([...new Set(lead.parts.filter(p => p.id === EXCLUDED).flatMap(p => p.ids))]);
      },
      /* The words that two facts can both be true may stand with that range alone. They still hold where two other rows turn on different facts, and the last of those then has them. */
      shut = rows.filter(r => r.from).flatMap(r => r.alts || []),
      left = rows.filter(r => !r.from && (r.alts || []).length),
      both = shut.some(a => a.mixed) && new Set(left.flatMap(r => r.alts.map(a => a.family))).size > 1;
    return (
      rows
        /* Ranges of probation alone have a row of their own, and one of the two is enough to say it. */
        .filter((r, i, l) => !(r.from && l.slice(0, i).some(q => q.from)))
        .map(r => () => {
          if (r.from || recount(r))
            return pair(
              CLIENT.range,
              [r.from && plain.figures.sources.total.replace('{0}', chargesOf(twice)), recount(r)]
                .filter(Boolean)
                .join(' '),
              { size: 11, lw: 190 },
            );
          const say = t => (t === '—' ? '' : r.key === 'range' ? rangeWords(t, /^(At least )?\d/.test(t)) : tell(t)),
            a = r.both || r.together,
            same = r.both || r.together === r.apart || /^The same/.test(r.apart);
          pair(
            r.key === 'maximum'
              ? /* The same test as on the first page, and beside a result that was ruled the figure here is still the ordinary one. */
                stillLonger(
                  v.totals,
                  v.live.filter(x => x.counted),
                ).any || (r.alts || []).some(a => a.settled)
                ? CLIENT.ordinary
                : CLIENT.maximum
              : r.ordinary
              ? CLIENT.ordinaryFine
              : CLIENT[r.key],
            same ? ended(say(a)) : twoWays(say(a), say(r.apart)),
            {
              size: 11,
              lw: 190,
              notes: [
                ...r.gaps.map(tell),
                /* The charges tell the minimums that turn on an earlier conviction, but this row may say that none was found, so what was ruled stands here too, and so does a result that a dispute or a conflict holds back. */
                ...(r.alts || [])
                  .filter(
                    (a, i, l) =>
                      r.key !== 'minimum' || a.held || a === l.find(ruledOn) || floorsBeside(v.totals).includes(a),
                  )
                  .flatMap(a => clientAlt(a, r.key, v.views)),
                both && r === left[left.length - 1] && plain.figures.mixed,
              ].filter(Boolean),
            },
          );
        })
    );
  }
}
