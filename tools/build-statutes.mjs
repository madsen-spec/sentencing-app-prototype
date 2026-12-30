/* Writes statutes/<title>.json from the General Assembly's own pages: the whole text of every section that a charge line rests on, and of the sections that define its words.
   usage: node tools/build-statutes.mjs <folder with the pages> [--read 2026-12-30]
   The folder holds one page for each title or act, saved as SOURCES names them. Nothing is typed or corrected by hand: a page that reads differently stops the tool. */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
const SITE = 'https://www.legis.state.pa.us/WU01/LI/LI/';
const title = n => ({
    file: `t${n}.htm`,
    url: `${SITE}CT/HTM/${n}/${n}.HTM`,
    cite: s => `${+n} Pa.C.S. § ${s}`,
    mark: s => `${+n}c${s}`,
  }),
  act = (year, n, name, cite, own) => ({
    file: `u-${year}-${+n}.htm`,
    url: `${SITE}US/HTM/${year}/0/${n}..HTM`,
    cite,
    act: name,
    mark: s => `${year}00${n}u${own(s)}`.replace(/^(\d{4})00(\d{4})u/, '$1$2u'),
  });
export const SOURCES = {
  1: title('01'),
  18: title('18'),
  23: title('23'),
  30: title('30'),
  42: title('42'),
  75: title('75'),
  /* Purdon's numbers of an act and the act's own: 35 P.S. § 780-113 is section 13 of the Controlled Substance Act. */
  '35:780': act(
    1972,
    '0064',
    'The Controlled Substance, Drug, Device and Cosmetic Act',
    s => `35 P.S. § ${s}`,
    s => s.replace(/^780-1/, '').replace(/^0/, ''),
  ),
  '35:6018': act(
    1980,
    '0097',
    'Solid Waste Management Act',
    s => `35 P.S. § ${s}`,
    s => s.replace(/^6018\./, ''),
  ),
  '35:40': act(
    1959,
    '0787',
    'Air Pollution Control Act',
    s => `35 P.S. § ${s}`,
    s => String(+s.replace(/^40/, '')),
  ),
  '35:691': act(
    1937,
    '0394',
    'The Clean Streams Law',
    s => `35 P.S. § ${s}`,
    s => s.replace(/^691\./, ''),
  ),
  62: act(
    1967,
    '0021',
    'Human Services Code',
    s => `62 P.S. § ${s}`,
    s => s,
  ),
};
/* Sections that no charge line names, but that define the words of the ones above or say how they are proved. */
export const BESIDE = {
  18: '103 105 106 301 302 303 304 305 306 307 308 309 310 311 312 313 501 505 506 507 905 906 1102 1104 2301 2501 2601 2602 2603 2607 2608 2711 2801 2806 2810 3001 3018 3019 3101 3102 3103 3104 3105 3106 3107 3203 3216 3218 3501 3901 3902 3903 4501 4701 4901 4951 5501 5531 5536 5542 5560 5561 5702 5901 6102 6106.1 6109 6118 6119 6308.1 6310.6 7101 7301 7501 7508 7601 7611 7624 7701 7705'.split(
    ' ',
  ),
  30: ['5501', '102'],
  75: '102 3101 3316.1 3801 3803 3804 3806 3810 6502 6503'.split(' '),
  35: [
    '780-102',
    '780-104',
    '780-113.7',
    '780-114',
    '780-115',
    '780-121',
    '6018.103',
    '6018.401',
    '6018.606',
    '6018.610',
    '4003',
    '4008',
    '4009',
    '691.1',
    '691.602',
    '691.611',
  ],
  23: ['6102', '6108'],
  42: ['8332.1', '9712'],
  62: ['1401', '1408'],
};
/* Words that a charge line still rests on and that were since taken out of the law. The act that took them out prints them in brackets, beside the new words in bold, so the older text is that page with the brackets kept and the bold words left out.
   law: the act, as its own page dates it. until: the day the act took effect. part: the subsection that the act prints, where it does not print the whole section. */
const LAWS = 'US/HTM/';
export const EARLIER = {
  '18:5902': {
    file: 'l-2026-41.htm',
    url: LAWS + '2026/0/0041..HTM',
    law: 'Act 41 of July 20, 2026',
    until: '2026-09-18',
    starts: '§ 5902.',
  },
  '18:6318': {
    file: 'l-2025-5.htm',
    url: LAWS + '2025/0/0005..HTM',
    law: 'Act 5 of June 27, 2025',
    until: '2025-08-26',
    starts: '§ 6318.',
    part: '(a)',
  },
  '18:7510': {
    file: 'l-2015-34.htm',
    url: LAWS + '2015/0/0034..HTM',
    law: 'Act 34 of July 10, 2015',
    until: '2015-09-08',
    starts: '§ 7510.',
  },
  '35:780-113': {
    file: 'l-2013-53.htm',
    url: LAWS + '2013/0/0053..HTM',
    law: 'Act 53 of July 9, 2013',
    until: '2014-04-05',
    starts: 'Section 13.',
    part: '(a)(40)',
  },
};
/* Words that the General Assembly already prints although they are not the law yet. The act prints the old words beside the new ones, so the text of today is the printed one with those changes taken back.
   from: the day the act takes effect. */
const ACT36 = {
  file: 'l-2026-36.htm',
  url: LAWS + '2026/0/0036..HTM',
  law: 'Act 36 of July 20, 2026',
  from: '2027-11-20',
};
export const LATER = {
  '75:102': { ...ACT36, starts: '§ 102.' },
  '75:3801': { ...ACT36, starts: '§ 3801.' },
  '75:3806': { ...ACT36, starts: '§ 3806.' },
  '75:3808': { ...ACT36, starts: '§ 3808.' },
};
export const sourceOf = key => {
  const [t, s] = key.split(':');
  return SOURCES[t] ? t : Object.keys(SOURCES).find(k => k.startsWith(t + ':') && s.startsWith(k.split(':')[1]));
};
const NAMED = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const plain = h =>
  h
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&#(x?)([0-9a-f]+);/gi, (_, x, n) => String.fromCodePoint(parseInt(n, x ? 16 : 10)))
    .replace(/&([a-z]+);/gi, (m, n) => {
      if (!(n in NAMED)) throw Error('a sign this tool does not know: ' + m);
      return NAMED[n];
    })
    .replace(/[\s\u00a0]+/g, ' ')
    .trim();
const inches = (style, k) => parseFloat((new RegExp(k + ':\\s*(-?[\\d.]+)in').exec(style) || [])[1] || 0);
/* The paragraphs of one block of the page, with the indent of each and the part of it that is in bold. */
export const blocks = h =>
  [...h.matchAll(/<p\b([^>]*)>([\s\S]*?)<\/p>/g)]
    .map(([, a, x]) => {
      const m = /^\s*((?:<a\b[^>]*>\s*<\/a>\s*)*)<b>([\s\S]*?)<\/b>/.exec(x),
        text = plain(x);
      return {
        x: inches(a, 'padding-left') + inches(a, 'text-indent'),
        left: inches(a, 'padding-left'),
        text,
        bold: m ? plain(m[2]).length : 0,
        center: /text-align:\s*center/.test(a),
      };
    })
    .filter(p => p.text);
const LABEL = /^\(([a-z]{1,5}|[A-Z]{1,3}|\d+)((?:\.\d+)?)\)\s*/,
  STEP = 0.4;
/* Which subsection each paragraph belongs to: its own letters, and the ones that it is set in under. */
export function placed(list) {
  const stack = [];
  return list.map(p => {
    const labels = [];
    let rest = p.text,
      m;
    const bold = p.bold;
    while ((m = LABEL.exec(rest))) {
      labels.push(m[1] + m[2]);
      rest = rest.slice(m[0].length);
      /* “(a) Offense defined.--(1) A person …” has two. */
      const head = /^[A-Z][^()]{0,160}?\.--\s*(?=\()/.exec(rest);
      if (head && labels.length === 1) rest = rest.slice(head[0].length);
    }
    while (stack.length && stack[stack.length - 1].x > p.x + (labels.length ? -0.05 : 0.05)) stack.pop();
    labels.forEach((l, i) => stack.push({ l, x: p.x + i * STEP }));
    return { at: stack.map(s => s.l), text: p.text, ...(bold && { head: Math.min(bold, p.text.length) }) };
  });
}
/* An act that is not in the consolidated statutes is printed flush left, so there the kind of the letter says how deep it stands: (a), (1), (i), (A), (I). A letter counts only where it is the next one of its row. */
const ROMAN = 'i ii iii iv v vi vii viii ix x xi xii xiii xiv xv xvi xvii xviii xix xx xxi xxii xxiii xxiv xxv'.split(
    ' ',
  ),
  ROWS = [
    /* the place of a label in its row, counted from 1, or 0 */
    l => (/^[a-z]$/.test(l) ? l.charCodeAt(0) - 96 : 0),
    l => (/^\d+$/.test(l) ? +l : 0),
    l => ROMAN.indexOf(l) + 1,
    l => (/^[A-Z]$/.test(l) ? l.charCodeAt(0) - 64 : 0),
    l => ROMAN.map(x => x.toUpperCase()).indexOf(l) + 1,
  ];
/* loose: an act that changes a law prints only the parts it changes, so its letters skip. */
export function lettered(list, loose) {
  let stack = [];
  const follows = (l, row) => {
    const [main, dot] = l.split('.'),
      n = ROWS[row](main),
      now = stack.find(x => x.row === row);
    if (!n) return false;
    if (loose) return !now || n > now.n || (n === now.n && !!dot);
    return now ? n === now.n + 1 || (n === now.n && !!dot) : n === 1 || (row === 0 && !stack.length);
  };
  return list.map(p => {
    let rest = p.text,
      m;
    while ((m = LABEL.exec(rest))) {
      const l = m[1] + m[2],
        deepest = stack.length ? stack[stack.length - 1].row : -1,
        /* the row that goes on, from the deepest one up, then a new row right below */
        row =
          loose && l === 'i' && deepest === 1
            ? 2
            : [
                ...[4, 3, 2, 1, 0].filter(r => stack.some(x => x.row === r)),
                ...[0, 1, 2, 3, 4].filter(r => r > deepest),
              ].find(r => follows(l, r));
      if (row === undefined) break;
      stack = [...stack.filter(x => x.row < row), { l, row, n: ROWS[row](l.split('.')[0]) }];
      rest = rest.slice(m[0].length);
      const head = /^[A-Z][^()]{0,160}?\.--\s*(?=\()/.exec(rest);
      if (head) rest = rest.slice(head[0].length);
    }
    return { at: stack.map(x => x.l), text: p.text };
  });
}
export function sectionOf(page, source, s) {
  const mark = source.mark(s),
    starts = [...page.matchAll(/<div class="Comment">([^<]*)<\/div>/g)],
    of = k => starts.map((m, i) => ({ m, i })).filter(({ m }) => m[1] === mark + k),
    slice = ({ m, i }) => page.slice(m.index + m[0].length, starts[i + 1] ? starts[i + 1].index : page.length);
  const body = of('s');
  if (body.length !== 1) throw Error(`${mark}: ${body.length} texts`);
  const [head, ...paras] = blocks(slice(body[0]));
  if (source.act) {
    const [, name, first] = /^(Section [\d.]+\.\s.*?\.)(?:--(.*))?$/.exec(head.text) || [, head.text],
      all = first ? [{ text: first }, ...paras] : paras,
      /* “(602 amended Oct. 10, 1980, P.L.894, No.157)” */
      past = p => /^\([\d.]+ (?:added|amended|repealed|renumbered)\b.*\)$/.test(p.text);
    return {
      heading: name,
      paras: lettered(all.filter(p => !past(p))),
      history: [...all.filter(past).map(p => p.text), ...of('v').flatMap(v => blocks(slice(v)).map(p => p.text))],
    };
  }
  return { heading: head.text, paras: placed(paras), history: of('v').flatMap(v => blocks(slice(v)).map(p => p.text)) };
}
/* The days still to come on which an amendment in the history of a section takes effect: “July 20, 2026, P.L.436, No.36, eff. 16 months”. */
const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '),
  dayOf = (m, d, y) => new Date(Date.UTC(+y, MONTHS.indexOf(m.slice(0, 3)), +d)),
  iso = d => d.toISOString().slice(0, 10);
/* An act outside the consolidated statutes does not say when an amendment takes effect. This is the day of the newest one among the sections here. A newer one has to be read before its words are taken over. */
const NEWEST = '2016-06-08';
export function newerActs(history) {
  return history
    .flatMap(h => [...h.matchAll(/\b([A-Z][a-z]+)\.? (\d+), (\d{4}), P\.L\./g)])
    .map(m => iso(dayOf(m[1], m[2], m[3])))
    .filter(d => d > NEWEST);
}
export function notYet(history, read) {
  const out = new Set();
  for (const h of history)
    for (const [all, m, d, y, when] of h.matchAll(
      /([A-Z][a-z]+)\.? (\d+), (\d{4}), (?:[^;()]*, )?P\.L\.[^;()]*?No\.[\w-]+, eff\. ([^;)]+)/g,
    )) {
      if (/^imd/.test(when)) continue;
      const n = /^(\d+|one) (day|mo|year)/.exec(when),
        fixed = /^([A-Z][a-z]+)\.? (\d+), (\d{4})/.exec(when);
      if (!n && !fixed) throw Error('a start that this tool cannot read: ' + all);
      let x;
      if (fixed) x = dayOf(...fixed.slice(1));
      else {
        const k = n[1] === 'one' ? 1 : +n[1];
        x = dayOf(m, d, y);
        if (n[2] === 'day') x.setUTCDate(x.getUTCDate() + k);
        else x.setUTCMonth(x.getUTCMonth() + (n[2] === 'mo' ? k : 12 * k));
      }
      if (iso(x) > read) out.add(iso(x));
    }
  return [...out].sort();
}
/* What an act prints of one section, paragraph by paragraph: the words before it and the words after it. A new paragraph is in bold as a whole, by its style. */
export function changed(page, starts) {
  const tidy = t =>
      plain(t)
        .replace(/ +([.,;:])/g, '$1')
        .replace(/ +/g, ' ')
        .trim(),
    list = [...page.slice(page.indexOf('<body')).matchAll(/<p\b([^>]*)>([\s\S]*?)<\/p>/g)]
      .map(([, style, x]) => {
        const h = /font-weight:(?:&#xA;|\s)*bold/.test(style) ? `<b>${x}</b>` : x;
        return {
          was: tidy(h.replace(/<b>[\s\S]*?<\/b>/g, '').replace(/[[\]]/g, '')),
          now: tidy(h.replace(/\[[^\]]*\]/g, '')),
        };
      })
      .filter(p => p.was || p.now),
    from = list.findIndex(p => p.was.startsWith(starts));
  if (from < 0) throw Error('the act does not print ' + starts);
  const to = list.findIndex((p, i) => i > from && /^(?:§ |Section \d+(?:\.\d+)?\. |APPROVED--)/.test(p.was || p.now));
  return list.slice(from, to < 0 ? undefined : to).filter(p => p.was !== '* * *');
}
/* The text of today, from the printed one: every paragraph that the act changes has to stand there as the act leaves it, and is put back. */
export function takenBack(section, e, page) {
  const [head, ...rest] = changed(page, e.starts),
    same = t => t.replace(/\s+/g, ' ').trim(),
    paras = section.paras.map(p => ({ ...p }));
  if (same(head.now) !== same(section.heading)) throw Error('the heading is not the one that the act prints');
  let at = 0;
  for (const c of rest) {
    const name = (/^(?:\([^()]+\)|"[^"]+")/.exec(c.was) || [])[0],
      i = paras.findIndex(
        (p, n) =>
          n >= at &&
          (c.now ? same(p.text) === c.now : p.text.startsWith(name) && /\(Deleted by amendment\)/.test(p.text)),
      );
    if (i < 0) throw Error('not printed as the act leaves it: ' + (c.now || c.was).slice(0, 80));
    if (c.was !== c.now) {
      if (!c.was) {
        paras.splice(i, 1);
        at = i;
        continue;
      }
      const bold = p => (/^(?:\([a-z.\d]+\) .*?\.--|"[^"]+")/.exec(p) || [''])[0].length;
      if (paras[i].head) paras[i].head = bold(c.was) || paras[i].head;
      paras[i].text = c.was;
    }
    at = i + 1;
  }
  return { heading: head.was, paras };
}
export function earlierOf(page, e, act) {
  const [head, ...rest] = changed(page, e.starts)
    .filter(p => p.was)
    .map(p => ({ text: p.was }));
  if (!act) return { heading: head.text, paras: lettered(rest, true) };
  const [, name, first] = /^(Section [\d.]+\.\s.*?\.)--(.*)$/.exec(head.text);
  return { heading: name, paras: lettered([{ text: first }, ...rest], true) };
}
if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const [dir] = process.argv.slice(2),
    at = process.argv.indexOf('--read'),
    read = at > 0 ? process.argv[at + 1] : new Date().toISOString().slice(0, 10),
    { sections } = JSON.parse(
      execFileSync(process.execPath, [path.join(import.meta.dirname, 'statute-list.mjs'), '--json'], {
        encoding: 'utf8',
      }),
    ),
    keys = new Set([...Object.keys(sections), ...Object.entries(BESIDE).flatMap(([t, l]) => l.map(s => t + ':' + s))]),
    pages = {},
    out = {},
    sources = {},
    bad = [];
  for (const key of keys) {
    const id = sourceOf(key),
      [t, s] = key.split(':');
    if (!id) {
      bad.push(key + ': no source');
      continue;
    }
    const source = SOURCES[id];
    if (!pages[id]) {
      const file = path.join(dir, source.file),
        raw = fs.readFileSync(file);
      pages[id] = raw.toString('utf8');
      sources[source.file] = {
        url: source.url,
        revised: (/name="revised" content="([^"]*)"/.exec(pages[id]) || [])[1],
        sha256: createHash('sha256').update(raw).digest('hex'),
      };
    }
    try {
      const { heading, paras, history } = sectionOf(pages[id], source, s);
      (out[t] ||= {})[key] = {
        cite: source.cite(s),
        ...(source.act && { act: source.act }),
        heading,
        url: source.act
          ? source.url
          : `${SITE}CT/HTM/${t.padStart(2, '0')}/00.${String(Math.floor(+s.split('.')[0] / 100)).padStart(
              3,
              '0',
            )}.${String(+s.split('.')[0] % 100).padStart(3, '0')}.${String(s.split('.')[1] || 0).padStart(
              3,
              '0',
            )}..HTM`,
        paras,
        history,
      };
      const now = out[t][key],
        coming = notYet(history, read),
        e = EARLIER[key],
        l = LATER[key];
      if (source.act && newerActs(history).length)
        throw Error('has an amendment that nobody has read yet: ' + newerActs(history).join());
      if (coming.join() !== (l && l.from > read ? l.from : ''))
        throw Error('the page prints words that take effect only on ' + (coming.join() || 'no later day'));
      const lawPage = x => {
        const raw = fs.readFileSync(path.join(dir, x.file));
        sources[x.file] = {
          url: SITE + x.url,
          revised: (/name="revised" content="([^"]*)"/.exec(raw) || [])[1],
          sha256: createHash('sha256').update(raw).digest('hex'),
        };
        return raw.toString('utf8');
      };
      if (coming.length) {
        now.later = { from: l.from, law: l.law, url: SITE + l.url, heading, paras };
        Object.assign(now, takenBack({ heading, paras }, l, lawPage(l)));
      }
      if (e) {
        now.earlier = {
          law: e.law,
          until: e.until,
          url: SITE + e.url,
          ...(e.part && { part: e.part }),
          ...earlierOf(lawPage(e), e, source.act),
        };
      }
    } catch (e) {
      bad.push(key + ': ' + e.message);
    }
  }
  fs.mkdirSync('statutes', { recursive: true });
  const order = (a, b) => a.localeCompare(b, 'en', { numeric: true });
  for (const [t, l] of Object.entries(out)) {
    fs.writeFileSync(
      `statutes/${t}.json.new`,
      `{\n"read": ${JSON.stringify(read)},\n` +
        Object.keys(l)
          .sort(order)
          .map(k => JSON.stringify(k) + ': ' + JSON.stringify(l[k]))
          .join(',\n') +
        '\n}\n',
    );
    fs.renameSync(`statutes/${t}.json.new`, `statutes/${t}.json`);
  }
  fs.writeFileSync('tools/statute-sources.json', JSON.stringify({ read, sources }, null, 1) + '\n');
  console.log(
    Object.entries(out)
      .map(([t, l]) => `${t}: ${Object.keys(l).length}`)
      .join(', '),
    '\nnot found:',
    bad,
  );
}
