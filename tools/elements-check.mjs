/* Checks every breakdown of an offense against the text of its statute (statutes/): each quote has to stand there word for word, in the place that the line names, and each subsection that a charge line names needs a breakdown.
   usage: node tools/elements-check.mjs [folder or file of breakdowns]   content/elements when none is named */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { KINDS, defines, inside, namedPlaces, placeOf } from '../src/app/law/law.mjs';
export const statutes = () =>
  Object.assign({}, ...fs.readdirSync('statutes').map(f => JSON.parse(fs.readFileSync('statutes/' + f, 'utf8'))));
export const wanted = () => {
  const { sections, ranges } = JSON.parse(
    execFileSync(process.execPath, ['tools/statute-list.mjs', '--json'], { encoding: 'utf8' }),
  );
  return {
    keys: [
      ...new Set([
        ...Object.entries(sections).flatMap(([k, s]) => Object.keys(s.paths).map(p => k + p)),
        ...namedPlaces,
      ]),
    ],
    ranges,
  };
};
const GRADES = /^(?:F-[123]|F|M-[123]|M|S|Murder-[12]|none)$/,
  PARTS = 'elements silent partly strict about grades except notes words earlier was'.split(' '),
  FIELDS = 'kind grade word text either at quote cite url'.split(' '),
  norm = t => t.replace(/\s+/g, ' ').trim();
/* The grade that a quote spells out: “a felony of the third degree” → F-3. Nothing where it spells out none, or more than one. */
const DEGREE = { first: 1, second: 2, third: 3 };
export const spelled = quote => {
  const all = [
    ...new Set(
      [
        ...[]
          .concat(quote || [])
          .join(' ')
          .matchAll(/\b(felony|misdemeanor)(?: (?:of|in) the (first|second|third) degree)/gi),
      ].map(m => m[1][0].toUpperCase() + '-' + DEGREE[m[2].toLowerCase()]),
    ),
  ];
  return all.length === 1 && !/one grade higher|increased one grade|same grade|whichever is greater/.test(quote)
    ? all[0]
    : null;
};
/* What is wrong with one breakdown, as a list of sentences. */
export function faults(key, b, st) {
  const out = [],
    home = placeOf(key),
    law = home && st[home.key];
  if (!law) return [key + ' names no section that is here'];
  const say = t => out.push(`${key}: ${t}`),
    find = (x, what) => {
      const to = placeOf(x.at, home.key);
      if (!to || !st[to.key]) return say(`${what} points to ${x.at}, which is not here`);
      const s = st[to.key],
        texts = [s, x.earlier || b.earlier ? s.earlier : null].filter(Boolean),
        /* the subsection itself, and the opening words that stand over it */
        near = texts.map(t =>
          norm(
            t.paras
              .filter(
                p => inside(p, to.path) || (p.at.length <= to.path.length && p.at.every((l, i) => l === to.path[i])),
              )
              .map(p => p.text)
              .join(' '),
          ),
        );
      if (to.path.length && !texts.some(t => t.paras.some(p => inside(p, to.path))))
        say(`${what} points to ${x.at}, which the statute does not have`);
      const quotes = [].concat(x.quote || []);
      if (!quotes.length || quotes.some(q => norm(q).length < 3)) say(`${what} has no quote`);
      else
        for (const q of quotes)
          if (!near.some(n => n.includes(norm(q)))) say(`${what} quotes “${q}”, which is not in ${x.at}`);
    };
  for (const f of Object.keys(b)) if (!PARTS.includes(f)) say('has a part that nothing shows: ' + f);
  for (const x of PARTS.flatMap(f => (Array.isArray(b[f]) ? b[f] : [])))
    for (const f of Object.keys(x)) if (!FIELDS.includes(f)) say('has a line with ' + f + ', which nothing shows');
  if (!(b.elements || []).length) say('has no elements');
  if (!(b.grades || []).length) say('has no grade');
  if (b.was) out.push(...faults(key, b.was, st));
  const seen = new Set();
  for (const [i, x] of (b.elements || []).entries()) {
    if (!x.text) say(`element ${i + 1} has no text`);
    if (seen.has(x.text)) say(`element ${i + 1} stands there twice`);
    seen.add(x.text);
    if (!KINDS[x.kind]) say(`element ${i + 1} has the kind ${x.kind}`);
    find(x, `element ${i + 1}`);
  }
  if (!(b.elements || []).some(x => x.kind === 'mind') && !b.silent && !b.partly && !b.strict)
    say('names no state of mind and does not say that the statute is silent');
  if (b.silent && (b.partly || b.elements.some(x => x.kind === 'mind')))
    say('says that the statute is silent, and names a state of mind');
  if (b.strict) find(b.strict, 'the line on absolute liability');
  for (const [i, x] of (b.about || []).entries()) find(x, `the line about proof ${i + 1}`);
  for (const [i, x] of (b.grades || []).entries()) {
    if (!GRADES.test(x.grade)) say(`grade ${i + 1} reads ${x.grade}`);
    if (!x.text) say(`grade ${i + 1} has no text`);
    const own = spelled(x.quote);
    if (own && own !== x.grade && !/^(?:Murder|none)/.test(x.grade))
      say(`grade ${i + 1} reads ${x.grade}, and its quote ${own}`);
    find(x, `grade ${i + 1}`);
  }
  for (const [i, x] of (b.except || []).entries()) find(x, `exception ${i + 1}`);
  for (const w of b.words || []) {
    const to = placeOf(w.at, home.key);
    if (!to || !st[to.key]) say(`the word ${w.word} points to ${w.at}, which is not here`);
    else if (
      !defines(
        b.earlier
          ? { ...st[to.key], paras: [...st[to.key].paras, ...((st[to.key].earlier || {}).paras || [])] }
          : st[to.key],
        w.word,
        to.path,
      ).length
    )
      say(`${w.at} does not define “${w.word}”`);
  }
  for (const n of b.notes || [])
    if (!n.text || !n.cite || !n.url) say('a note needs its text, its citation and its address');
  const words = JSON.stringify(
    [b.elements, b.about, b.grades, b.except, b.notes].map(l => (l || []).map(x => [x.text, x.either])),
  );
  if (/[—;]|--|\b(?:shall|hereinafter|aforesaid|thereof)\b/i.test(words))
    say(
      'uses a dash, a semicolon or statute English: ' +
        (/.{0,30}(?:[—;]|--|\b(?:shall|hereinafter|aforesaid|thereof)\b).{0,20}/i.exec(words) || [])[0],
    );
  return out;
}
export function readAll(at) {
  const files = fs.statSync(at).isDirectory()
      ? fs
          .readdirSync(at, { recursive: true })
          .filter(f => f.endsWith('.json'))
          .map(f => path.join(at, f))
      : [at],
    all = {},
    twice = [];
  for (const f of files)
    for (const [k, b] of Object.entries(JSON.parse(fs.readFileSync(f, 'utf8')))) {
      if (all[k]) twice.push(k + ': stands in two files');
      all[k] = b;
    }
  return { all, twice };
}
if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const at = process.argv[2] || 'content/elements',
    only = process.argv.includes('--keys')
      ? new Set(JSON.parse(fs.readFileSync(process.argv[process.argv.indexOf('--keys') + 1], 'utf8')))
      : null,
    st = statutes(),
    { all, twice } = readAll(at),
    need = wanted().keys.filter(k => !only || only.has(k)),
    list = [
      ...twice,
      ...need.filter(k => !all[k]).map(k => k + ': no breakdown'),
      ...Object.entries(all).flatMap(([k, b]) => faults(k, b, st)),
    ];
  list.forEach(l => console.log(l));
  console.log(`${Object.keys(all).length} breakdowns, ${need.length} needed, ${list.length} to repair`);
  process.exitCode = list.length ? 1 : 0;
}
