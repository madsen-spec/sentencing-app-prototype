/* The full text of a statute and the elements of an offense, found by the citation of a charge line. Nothing here changes a figure, a rule or a consequence: it only reads.
 *
 * A statute (statutes/<title>.json, written by tools/build-statutes.mjs), by section, such as “18:2702”:
 *   { cite, act, heading, url, paras: [{ at: ['a', '1'], text, head }], history: [text], earlier: { law, until, url, part, heading, paras }, later: { from, law, url, heading, paras } }
 *   at: the subsection that the paragraph belongs to. head: how many of its letters are the heading in bold.
 *   act: the name of an act outside the consolidated statutes. earlier: the words that an act has since taken out, where a charge line still rests on them. later: the words that take the place of these on a day to come.
 * A breakdown (content/elements/<title>.json), by section and subsection, such as “18:2702(a)(1)”:
 *   { elements: [{ text, either, kind, at, quote }], silent, partly, grades: [{ grade, text, at, quote }], except: [{ text, at, quote }], words: [{ word, at }], notes: [{ text, cite, url }], earlier, was }
 *   at: “(a)(1)” in the same section, or “18:3903(a)” in another one. quote: the words of the statute that the line rests on, checked letter by letter by tools/elements-check.mjs.
 *   about: [{ text, at, quote }], what the statute itself says about proving an element, such as a mistake about age. grade: “none” where the text sets a penalty and names no grade.
 *   strict: { text, at, quote } where the statute itself says that no state of mind is needed.
 *   either: ways to meet one element, any one of which is enough. silent: the statute names no state of mind. partly: the ways or parts of the offense that it names none for, where it names one for the others. earlier: the breakdown is of the words that were taken out. was: the breakdown of the words before a change, for the charge lines that end with it.
 */
export const KINDS = { act: 'Conduct', mind: 'State of mind', result: 'Result', fact: 'Circumstance' };

const letters = t => [...String(t || '').matchAll(/\(([^()]+)\)/g)].map(m => m[1]);
/* “18 Pa.C.S. § 2702(a)(1)” → { key: '18:2702', path: ['a', '1'] }. A range of sections has no single text. */
export function readCite(cite) {
  const m = /^(\d+)\s+(?:Pa\.C\.S\.|P\.S\.)\s+§\s*([\d.]+(?:-[\d.]+)?)((?:\([^()]+\))*)/.exec(String(cite || ''));
  return m && { key: `${m[1]}:${m[2]}`, title: m[1], section: m[2], path: letters(m[3]) };
}
/* “(a)(1)” in the section it is said in, or “18:3903(a)” anywhere. */
export function placeOf(at, home) {
  const m = /^(?:(\d+:[\d.]+(?:-[\d.]+)?))?((?:\([^()]+\))*)$/.exec(String(at || ''));
  if (!m || (!m[1] && !home)) return null;
  return { key: m[1] || home, path: letters(m[2]) };
}
export const spell = path => path.map(p => `(${p})`).join('');
/* The breakdown for this subsection, or for the nearest one above it that has one. ended: the charge line is for offenses before a change, so where the older words have a breakdown of their own, it is that one. */
export function breakdownOf(at, elements, ended) {
  if (!at || !elements) return null;
  for (let n = at.path.length; n >= 0; n--) {
    const hit = elements[at.key + spell(at.path.slice(0, n))];
    if (hit) return (ended && hit.was) || hit;
  }
  return null;
}
/* Is this paragraph inside the subsection? */
export const inside = (para, path) => path.every((p, i) => para.at[i] === p);
/* The subsection as the text has it: the whole path, or as much of it as there is. Some clauses print their small letters inside one paragraph. */
export function nearest(paras, path) {
  for (let n = path.length; n > 0; n--) if (paras.some(p => inside(p, path.slice(0, n)))) return path.slice(0, n);
  return [];
}
/* The paragraphs to mark: the unbroken run under those letters that holds the words the line rests on, or the first run. Under a list of definitions the numbers start again with every word, so the same letters can stand in more than one place. Without letters, the paragraph with those words. */
export function passage(paras, path, quote) {
  const flat = t => t.replace(/\s+/g, ' '),
    words = quote ? [].concat(quote).map(flat) : [],
    runs = [];
  paras.forEach((p, i) => {
    if (path.length ? !inside(p, path) : !words.length || !flat(p.text).includes(words[0])) return;
    if (path.length && runs.length && runs.at(-1).to === i - 1) runs.at(-1).to = i;
    else runs.push({ from: i, to: i });
  });
  /* hit: the paragraph with the words. The first words of a line can stand above its clause, and then the next ones count. */
  for (const w of words)
    for (const r of runs) {
      const n = paras.slice(r.from, r.to + 1).findIndex(p => flat(p.text).includes(w));
      if (n >= 0) return { ...r, hit: r.from + n };
    }
  return runs.length ? { ...runs[0], hit: runs[0].from } : null;
}
const GONE = /\((?:Deleted by amendment|Reserved|Repealed)\)\.?(?:\s*\(.*\))?$/;
/* Were the words of this subsection taken out of the law? */
export function isGone(law, path) {
  if (!law.paras.length) return true;
  const own = law.paras.filter(p => inside(p, path)),
    up = nearest(law.paras, path);
  return own.length
    ? own.every(p => GONE.test(p.text))
    : up.length > 0 && law.paras.filter(p => inside(p, up)).every(p => GONE.test(p.text));
}
/* The paragraphs that define a word: the one that opens with it in quotation marks, and what is set in under it. */
export function defines(law, word, path = []) {
  const opens = t => /^(?:\([^()]+\)\s*)*"([^"]+?)\.?"/.exec(t),
    same = w => w.toLowerCase().replace(/[.,]$/, '') === word.toLowerCase(),
    from = law.paras.findIndex(p => {
      const m = opens(p.text);
      return (
        m &&
        inside(p, path) &&
        (same(m[1]) ||
          p.text
            .slice(0, 200)
            .split('"')
            .filter((_, i) => i % 2)
            .some(same))
      );
    });
  if (from < 0) {
    /* “(e) As used in this section, the term "bodily injury" means …” */
    const said = law.paras.find(
      p =>
        inside(p, path) &&
        [...p.text.matchAll(/"([^"]+?)\.?"/g)].some(m => same(m[1])) &&
        /\bmeans?\b|\bshall (?:mean|include)\b|\bincludes?\b/.test(p.text),
    );
    /* “except as provided by paragraph (2), "firearm" shall mean …” */
    const other = said && /except as provided (?:by|in) paragraph \(([\d.]+)\)/.exec(said.text);
    if (other) return [said, ...law.paras.filter(p => inside(p, [...said.at.slice(0, -1), other[1]]))];
    if (!said || !/:$/.test(said.text)) return said ? [said] : [];
    let n = law.paras.indexOf(said) + 1;
    while (n < law.paras.length && inside(law.paras[n], said.at) && law.paras[n].at.length > said.at.length) n++;
    return law.paras.slice(law.paras.indexOf(said), n);
  }
  /* It ends at the next word, or where its own subsection ends. In a section without subsections a letter opens the next part, and a number or “(i)” does not. */
  const home = law.paras[from].at,
    ends = p => opens(p.text) || !inside(p, home) || (!home.length && /^(?!i$)[a-z]/.test(p.at[0] || ''));
  let to = from + 1;
  while (to < law.paras.length && !ends(law.paras[to])) to++;
  /* The closing sentence of a definition with a list stands at the margin, without a letter. */
  const last = law.paras[to];
  if (last && to > from + 1 && home.length && last.at.length < home.length && !/^[("]/.test(last.text)) to++;
  return law.paras.slice(from, to);
}

/* The grade of a charge line in the letters of a breakdown: “Murder of 1st Degree” → “Murder-1”. Nothing where the line names no grade of its own, such as “Same as underlying offense”. */
export const gradeOf = cls => {
  const c = String(cls || '').replace(/\^\d$/, '');
  if (/^Murder/.test(c)) return 'Murder-' + (/1st|first/i.test(c) ? 1 : 2);
  if (c === 'Summary') return 'S';
  return /^(?:[FM](?:-[123])?|S)$/.test(c) ? c : null;
};
/* “(b)(1)(i) and (ii) and (1.1)(i)” → the three subsections, each with its whole path. */
const namedIn = (law, words) => {
  const out = [];
  for (const [g] of words.matchAll(/(?:\([^()\s]+\))+/g)) {
    const own = letters(g),
      up = out.at(-1) || [];
    let n = Math.max(0, up.length - 1);
    while (n > 0 && !law.paras.some(p => inside(p, [...up.slice(0, n), ...own]))) n--;
    out.push([...up.slice(0, n), ...own]);
  }
  return out;
};
/* One of the two is the other, or a part of it. */
const touches = (a, b) => a.every((l, i) => i >= b.length || b[i] === l);
/* What the official notes say about a court that struck the section, or the part of it that is asked about, with the amendments of that part since then. The notes stand with the newest first. Where the text has already been put right for the decision, there is nothing left to say. */
export const struck = (law, path = []) => {
  if (law.history.some(h => /effectuated the \d{4} unconstitutionality/.test(h))) return [];
  return law.history.flatMap((h, at) => {
    if (!/^\d{4} Unconstitutionality\./.test(h)) return [];
    const said = h.replace(/^\d{4} \w+\. /, ''),
      own = letters((/^Section [\d.]+((?:\([^()]+\))*)/.exec(said) || [])[1]);
    if (!touches(own, path)) return [];
    const since = law.history.slice(0, at).flatMap(n => {
      /* “2025 Amendment. Act 58 amended subsec. (a) and added subsec. (b)(4). See section 8 of Act 58 …” */
      const m = /^(\d{4}) Amendments?\. (Act \d+) ((?:amended|added) .*?)\.(?: [A-Z]|$)/.exec(
        n.replace(/\bsubsec(s?)\./g, 'subsection$1'),
      );
      if (!m || (law.later && law.later.law.startsWith(m[2] + ' ')) || !namedIn(law, m[3]).some(p => touches(own, p)))
        return [];
      return `After that decision, ${m[2]} of ${m[1]} ${m[3]}.`;
    });
    return [[said, ...since.reverse()].join(' ')];
  });
};
/* § 2301 is written for article B of Title 18, chapters 23 to 32. Its words are read elsewhere too, and the reader has to know that. */
export const outside = (to, home) => {
  const [t, s] = home.split(':');
  return to === '18:2301' && !(t === '18' && +s >= 2300 && +s < 3300);
};

/* Lines that cite a whole act and not a section of it. The Commission's words and the grade tell which penalty they mean. */
const ACTS = [
  [/6018\.101/, 'F-1', '35:6018.606(g)'],
  [/6018\.101/, 'F-2', '35:6018.606(f)'],
  [/6018\.101/, 'M-3', '35:6018.606(b)'],
  [/4001/, 'F-1', '35:4009(c)(1)'],
  [/4001/, 'M-2', '35:4009(b)(1)'],
  [/4001/, 'M-3', '35:4009(b)(3)'],
  [/691\.1/, 'M-3', '35:691.602(b)'],
];
/* Lines that cite § 6105(a)(1) and mean one of the offenses in (a.1), which their own words name. “(a.1)(2)(i)” is where accepting a firearm stood before it moved to (3). */
const ORDERS = [
  ['((a.1)(2)(i))', '18:6105(a.1)(3)'],
  ['((a.1)(2))', '18:6105(a.1)(2)'],
  ['((a.1)(5))', '18:6105(a.1)(5)'],
];
/* Where a charge line has its text: { key, path }. started: the line is itself an attempt, a solicitation or a conspiracy. whole: the line cites the act, and the place is a penalty of that act. order: the line cites another subsection than its own offense. */
export function placeFor(entry) {
  const at = readCite(entry.cite),
    order = at && at.key === '18:6105' && ORDERS.find(([words]) => String(entry.desc).includes(words));
  if (order) return { ...placeOf(order[1]), order: true };
  if (at) return { key: at.key, path: at.path, started: /inchoate/i.test(entry.cite) };
  const act = ACTS.find(([r, grade]) => r.test(entry.cite) && grade === entry.cls);
  return act ? { ...placeOf(act[2]), whole: true } : null;
}
/* Every place that such a line needs a breakdown for. */
export const namedPlaces = [...ACTS, ...ORDERS].map(a => a[a.length - 1]);
/* “18:3903” → “§ 3903”, and with its title where it is another one than the title it is read from. */
export const shortName = (law, path = []) => law.cite.replace(/^\d+ (?:Pa\.C\.S\.|P\.S\.) /, '') + spell(path);
