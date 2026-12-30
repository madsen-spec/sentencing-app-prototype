/* What a paper prints around the line of a charge. The reader takes what stands in the row or the box of the charge. The day, the act and the outcome often stand on the lines below it, and a paper that changes the numbers of its counts says so in a sentence. Two counts of the same offense can only be told apart by these.
   The lines come from the text of the PDF itself (colloquy_reader.py, printed). A page that is only a picture has none, and then nothing here says anything. Nothing is filled in for a person and nothing is changed: it only decides which lines are put side by side. */

const flat = s =>
    String(s ?? '')
      .replace(/\s+/g, ' ')
      .trim(),
  NOUN = '(?:counts?|charges?|offenses?|items?|seq(?:uence)?\\.?|nos?\\.?|numbers?)',
  N = '#?\\s*(\\d{1,3})',
  /* “Former count 2 is now count 1.” “Count 2 becomes 5.” “Count 1 (formerly count 3).” → [the old number, the new one] */
  MOVED = [
    [
      new RegExp(
        `\\b(?:former(?:ly)?|prior|previous|old|original)\\s+(?:${NOUN}\\s*)?${N}\\s*,?\\s+(?:(?:is|was|has been|will be)\\s+)?(?:now|becomes?|became|renumbered(?:\\s+(?:as|to))?|changed to)\\s+(?:${NOUN}\\s*)?${N}`,
        'gi',
      ),
      1,
      2,
    ],
    [
      new RegExp(
        `\\b${NOUN}\\s*${N}\\s+(?:is|was|has been|will be|are|were)?\\s*(?:now|becomes?|became|renumbered(?:\\s+(?:as|to))?)\\s+(?:${NOUN}\\s*)?${N}`,
        'gi',
      ),
      1,
      2,
    ],
    [
      new RegExp(`\\b${NOUN}\\s*${N}\\s*[,(]*\\s*(?:formerly|originally|previously)\\s+(?:${NOUN}\\s*)?${N}`, 'gi'),
      2,
      1,
    ],
  ],
  /* “Counts 1 and 2 correspond to offenses 2 and 1 respectively.” */
  PAIRS = new RegExp(
    `\\b${NOUN}\\s*((?:\\d{1,3}(?:\\s*,\\s*|\\s+and\\s+|\\s*,\\s*and\\s+)?)+)\\s*(?:correspond|refer|relate)s?\\s+to\\s+(?:the\\s+)?(?:original\\s+)?${NOUN}\\s*((?:\\d{1,3}(?:\\s*,\\s*|\\s+and\\s+|\\s*,\\s*and\\s+)?)+)`,
    'gi',
  ),
  /* The numbers on this paper are those from before a change. */
  BEFORE = new RegExp(
    `\\b(?:original|former|prior|previous)\\s+(?:${NOUN}\\s*)${N}\\s+before\\s+(?:the\\s+)?(?:renumber|amend|chang)`,
    'i',
  ),
  /* It speaks of other numbers, and not in a way that is understood here. */
  SPEAKS = /\brenumber|\bformer(?:ly)?\s+(?:count|charge|offense|item|\d)|\boriginal\s+(?:count|charge|offense)\s+\d/i,
  all = s => (s.match(/\d+/g) || []).map(Number).map(String);

/* What the sentences of a page say about its numbers. → { moved: [[old, new]], before: they are the old ones, unclear } or null */
export function numbersIn(text) {
  const s = flat(text),
    moved = [];
  let rest = s;
  for (const m of s.matchAll(PAIRS)) {
    const [here, there] = [all(m[1]), all(m[2])];
    if (here.length === there.length) moved.push(...here.map((n, i) => [there[i], n]));
    rest = rest.replace(m[0], ' ');
  }
  for (const [re, old, now] of MOVED)
    for (const m of rest.matchAll(re)) {
      if (!moved.some(([a, b]) => a === String(+m[old]) && b === String(+m[now])))
        moved.push([String(+m[old]), String(+m[now])]);
    }
  const before = BEFORE.test(rest);
  for (const [re] of MOVED) rest = rest.replace(re, ' ');
  const unclear = !before && !moved.length && SPEAKS.test(rest);
  return moved.length || before || unclear ? { moved, before, unclear } : null;
}

const DATE = /\b(\d{1,2}[/.-]\d{1,2}[/.-](?:\d{4}|\d{2}))\b/,
  DAY =
    /\b(?:offense\s+(?:date|dt)|date\s+of\s+(?:the\s+)?(?:offense|violation|incident)|on\s+or\s+about|occurred\s+on)\b\.?\s*:?\s*/i,
  END = /\b(?:finding|disposition|verdict|outcome|result)\s*:\s*([^.;:|\n]{3,160})/i,
  /* The day, or the next field, on the same line. */
  NEXT =
    /\s+(?:on\s+)?(?:(?:offense|disposition|disp\.?)\s+)?(?:date|dt)\b.*$|\s+(?:on\s+|dated\s+)?\d{1,2}[/.-]\d{1,2}[/.-]\d.*$/i,
  /* What closes an information, also below each of its counts, and the one who signs it say nothing of the last count. */
  CLOSING =
    /\b(?:(?:all of which|contrary to)\b[^.]*?\b)?(?:against (?:the )?)?peace and dignity\b(?:\s+of\s+the\s+commonwealth\b)?\.?/gi,
  SIGNED =
    /^\W*(?:_{4,}|\/s\/|(?:[A-Z][\w.'’-]*,?\s+){0,5}(?:District Attorney|Attorney for the Commonwealth)\b[^.;]{0,40}$)/,
  /* The name in print above it. */
  NAMED = /^(?:[A-Z][\w.'’-]*,?\s+){1,4}[A-Z][\w.'’-]*$/,
  /* The words that courts write for the outcome of a charge. */
  OUTCOME =
    /^(?:(?:pled |pleaded |found |adjudged )?(?:not )?guilty\b|nolo\b|no contest\b|withdrawn\b|dismissed\b|nolle pross?\w*|quashed\b|pending\b|held for (?:court|trial)\b|waived (?:for|to) (?:court|trial)\b|proceed(?:ed)? to (?:court|trial)\b|bound over\b|acquitt\w*|mistrial\b|judgment of acquittal\b|demurrer\b|ard\b|transferred\b|merged\b|abated\b|disposed\b|replaced\b|charge changed\b|moved to\b|not guilty\b)/i,
  /* The line that a charge begins with. One that the reader did not take ends the lines of the charge before it. */
  BEGINS = /^\W*(?:count|offense|violation|charge|item)\s*#?\s*(?:\d{1,3}|\?|[ivx]+)\s*(?:[-–—:.)]|of\b)/i,
  /* As a row of a form or of a docket sheet begins: “2 2706 (a)(1)”, “2 1 18 § 2706”, “Count 2”. */
  LISTED = /^\W*(?:\d{1,3}\s+(?:\d{1,2}\s+){0,2}(?:§\s*)?\d{3,4}\b|(?:count|offense|charge)\s*#?\s*\d)/i,
  SMALL = new Set(
    'the and his her their its for with near from into who was were did that this said defendant offense offenses date dated statute description allegation alleged act acts particulars finding inchoate attempt solicitation conspiracy lead section subsection title counts count grade code reference additional data pennsylvania commonwealth'.split(
      ' ',
    ),
  );
/* A county is no person, and it tells no count from another. */
const PLACE =
  /\b(?:(?:[A-Z][a-z]+\s+){1,2}(?:County|Township|Borough|Street|Avenue|Road|City|Police|Department|Court)|(?:County|City|Township|Borough)\s+of\s+[A-Z][a-z]+)\b/g;
/* People, as an allegation names them: “J. Doe”, “Jane Doe”, “Jane DOE”. */
const namesIn = s => [
  ...new Set(
    [
      ...[...s.replace(PLACE, ' ').matchAll(/\b(?:[A-Z]\.\s?|[A-Z][a-z]+\s+)([A-Z][a-z]{2,}|[A-Z]{3,})\b/g)].map(m =>
        m[1].toLowerCase(),
      ),
      /* A minor is named by the initials, “A.B.”, and some papers write “Victim 1”. */
      ...[...s.matchAll(/(?:^|[^A-Za-z.])([A-Z])\.\s?([A-Z])\.(?:\s?([A-Z])\.)?(?![A-Za-z])/g)]
        .map(m => m.slice(1).filter(Boolean).join('.').toLowerCase())
        .filter(w => !['p.s', 'c.s', 'u.s', 'p.m', 'a.m', 'd.a', 'p.o', 'd.o.b'].includes(w)),
      ...[...s.matchAll(/\b(?:victim|minor|child|complainant)\s+(?:no\.?\s*|#\s*)?(\d{1,2})\b/gi)].map(
        m => 'victim ' + +m[1],
      ),
    ].filter(w => !SMALL.has(w)),
  ),
];
/* What stands before a surname of namesIn. letters: the first letter of each given name, [] for “Officer Doe”. begins: the words are the first of a sentence, so “Struck Avery” can be a verb and a given name. */
const TITLE =
    /^(?:officer|trooper|sergeant|sgt|corporal|cpl|lieutenant|lt|captain|capt|detective|det|agent|inspector|investigator|patrolman|patrolwoman|ptlm|chief|deputy|constable|tpr|ofc|mr|mrs|ms|miss|dr|judge|victim|complainant|defendant|minor|child)$/i,
  PERSON = /\b([A-Z]\.\s?|[A-Z][a-z]+\s+)([A-Z][a-z]{2,}|[A-Z]{3,})\b/g,
  /* The words before a surname, from the first given name on, and where they begin. */
  personAt = (text, m) => {
    const before = /(?:\b[A-Z](?:\.\s?|[a-z]+\s+))*$/.exec(text.slice(0, m.index))[0];
    return {
      at: m.index - before.length,
      last: m[2].toLowerCase(),
      given: (before + m[1])
        .split(/[.\s]+/)
        .filter(Boolean)
        .map(w => w.toLowerCase()),
    };
  };
const givenIn = s => {
  const out = {},
    text = s.replace(PLACE, ' ');
  for (const m of text.matchAll(PERSON)) {
    const { at, last, given } = personAt(text, m),
      was = out[last] || { letters: [], begins: false };
    out[last] = {
      letters: [...new Set([...was.letters, ...given.filter(w => !TITLE.test(w)).map(w => w[0])])],
      begins: was.begins || /(?:^|[.;:!?])\s*$/.test(text.slice(0, at)),
    };
  }
  return out;
};
/* The defendant, as the heading of a paper names them: “Commonwealth v. Casey Poe”, “VS.” with the name on a line below it, “Defendant: POE, CASEY A.” The heading can stand in two columns, and a form can print each part of the name in a cell of its own. Only a first name and a surname together count, and only the person who is named first. */
const VERSUS =
    /(?:^\W*|(?:^|\s{2,}|:\s*)com(?:m|monwealth)?\b\.?(?:\s+of\s+(?:pennsylvania|pa)\b\.?)?\W*)(?:vs?|versus)\b\.?\W*?(?=\s|$)/i,
  LABELED =
    /(?:^\W*|\s{2,})(?:name\s+of\s+(?:the\s+)?)?(?:defendant|accused)(?:['’]s)?(?:\s+name)?\s*:\s*(?:\(name[^)]*\)\s*:?)?/i,
  /* A caption of another case, with it or on the line below. */
  APART = /\b(?:co[-\s]*(?:defendant|accused)|related|consolidated|joined|joinder|companion)/i,
  /* Lines that name somebody else. */
  OTHERS = /\b(?:victim|complainant|witness|attorney|counsel|esq|judge|hon|assigned|officer|affiant|prosecutor)s?\b/i,
  /* What else stands in a heading. */
  HEADING =
    /^(?:otn|docket|case|number|no|sid|dob|d|cr|cp|mj|charges?|courts?|county|page|the|and|or|of|in|for|at|defendants?|accused|first|middle|last|gen|name|address|criminal|civil|action|division|trial|term|law|common|pleas|information|complaint|police|pennsylvania|commonwealth|district|magisterial|notice|hearing|date|filed|bail|summons|warrant|status|phone|telephone|street|avenue|road)$/i,
  SUFFIX = /^(?:jr|sr|junior|senior|ii|iii|iv)$/,
  short = w => ({ junior: 'jr', senior: 'sr' }[w] || w),
  wordsIn = t =>
    (t || '')
      .trim()
      .split(/\s+/)
      .map(w => w.replace(/[.,]+$/, ''))
      .filter(Boolean),
  isWord = w => /^[A-Z][A-Za-z'’-]*$/.test(w) && !HEADING.test(w),
  /* → { first, middle, last, suffix } or null. l: the words of a name in their order. */
  personOf = l => {
    const all = l.map(w => w.toLowerCase()),
      suffix = short(all.find(w => SUFFIX.test(w)) || ''),
      [first, ...rest] = all.filter(w => !SUFFIX.test(w)),
      last = rest.pop();
    return first?.length > 1 && last?.length > 1 && rest.length < 4 ? { first, middle: rest, last, suffix } : null;
  },
  /* right: the name stands in the right column. */
  nameIn = (s, right = false) => {
    const parts =
      /\bfirst(?:\s+name)?\s*:\s*([A-Z][A-Za-z'’-]+)(?:.*\bmiddle(?:\s+name)?\s*:\s*([A-Z][A-Za-z'’-]*))?.*\blast(?:\s+name)?\s*:\s*([A-Z][A-Za-z'’-]+)/i.exec(
        s,
      );
    if (parts) return personOf(parts.slice(1).filter(Boolean));
    /* The cells that hold nothing but such words, beside each other. */
    const runs = [[]];
    for (const c of s.trim().split(/\s{2,}|[:;|()[\]]/)) {
      const l = wordsIn(c),
        end = l.findIndex(w => !isWord(w)),
        some = end < 0 ? c.trim() : c.trim().split(/\s+/).slice(0, end).join(' ');
      if (some) runs.at(-1).push(some);
      if (end >= 0 || !c.trim()) runs.push([]);
    }
    const run = runs.filter(l => l.length).at(right ? -1 : 0);
    if (!run) return null;
    /* One cell holds the whole name, or each cell one part of it. */
    const text = wordsIn(run[0]).length > 1 ? run[0] : run.join(' '),
      [a, b, ...more] = text.split(',').map(wordsIn),
      jr = [b, ...more].flat().filter(w => w && SUFFIX.test(w.toLowerCase())),
      given = (b || []).filter(w => !SUFFIX.test(w.toLowerCase()));
    /* “Poe, Casey A.” and “Van Poe, Casey”. In “Casey Poe, Blair Roe” two people are named. */
    return personOf(given.length && (a.length < 2 || given.length < 2) ? [...given, a.at(-1), ...jr] : [...a, ...jr]);
  };
/* lines: what stands above the charges of a paper. → the defendant or null */
export function captionIn(lines) {
  for (const [i, line] of lines.entries()) {
    const t = line || '',
      m = LABELED.exec(t) || VERSUS.exec(t);
    if (!m || APART.test(t) || (/^(?:\S+\s+){0,3}\S+\s*$/.test(lines[i - 1] || '') && APART.test(lines[i - 1])))
      continue;
    const end = m.index + m[0].length,
      rest = t.slice(end),
      right = m.index > 0 && !VERSUS.test(m[0]);
    if (OTHERS.test(t.slice(0, end))) continue;
    /* What follows a colon or a bracket stands in the other column: the court, or the charges. */
    let who = OTHERS.test(rest) || (VERSUS.test(m[0]) && /^\s*[:;)|]/.test(rest)) ? null : nameIn(rest);
    for (let k = i + 1; !who && k < Math.min(i + 5, lines.length); k++) {
      const other = OTHERS.exec(lines[k]),
        /* A lawyer can stand in the column beside the name. */
        left = other ? lines[k].slice(0, other.index) : lines[k];
      if (APART.test(lines[k]) || LABELED.test(lines[k]) || (other && (right || !/\S\s{2,}(?:\S+\s)?$/.test(left))))
        break;
      who = nameIn(left, right);
    }
    if (who) return who;
  }
  return null;
}
/* An information can put the defendant's name before the act: “Casey Poe did strike another.” It tells no count from another, and nobody was hurt by that name. So it is read as “the defendant”. Only the full name of the heading counts, without another middle name and without another “Jr.” Any other name stays, because it can be a new victim. */
const unnamed = (s, d) =>
  !d
    ? s
    : s.replace(
        /(^|[^-\w])((?:[A-Z](?:\.\s?|[a-z]+\s+))+(?:[A-Z][a-z]{2,}|[A-Z]{3,}))\b(?:,?\s+(Jr|Sr|Junior|Senior|II|III|IV)\b\.?)?/g,
        (all, before, name, suffix) => {
          const l = name.toLowerCase().split(/[.\s]+/),
            /* “That Casey Poe did strike another.” */
            from = l.findIndex(
              w => !/^(?:that|and|on|in|at|when|while|whereas|then|the|said|defendant|accused|actor)$/.test(w),
            ),
            given = l.slice(from, -1),
            middle = given.slice(1),
            his =
              l.at(-1) === d.last &&
              short((suffix || '').toLowerCase()) === d.suffix &&
              (given.length ? given[0] === d.first : /^(?:defendant|accused|actor)$/.test(l.at(-2))) &&
              middle.length <= Math.max(1, d.middle.length) &&
              (!middle.length || !d.middle.length || middle[0][0] === d.middle[0][0]);
          return his ? before + 'the defendant' : all;
        },
      );
/* A hearing notice can end the line of a charge with its number: “Item 2.” */
const ITEM = /\s*\b(?:item|count|offense|charge)\s*(?:no\.?\s*|#\s*)?(\d{1,3})\W*$/i;
export const outcomeIn = s => (OUTCOME.test(flat(s)) ? flat(s) : null);
/* The outcome that stands after its word, on that line. Only where those words are none yet, it goes on in the next one: “Nolle” and “Prossed.” */
const endingIn = text => {
  const m = END.exec(text),
    of = s => outcomeIn(flat(s).replace(NEXT, ''));
  if (!m) return null;
  const more = /^\n([^.;:|\n]*)/.exec(text.slice(m.index + m[0].length))?.[1];
  return of(m[1]) || (more ? of(`${m[1]} ${more}`) : null);
};
/* The words after the day on the line of a docket sheet. The reader adds them to the description of a docket sheet of the Court of Common Pleas, because there the last column is usually a number. */
export function outcomeOf(r) {
  if (r.disposition) return { text: r.disposition, description: r.description };
  if (!/^(cp|mdj)_docket/.test(r.kind || r.group || '')) return null;
  const line = flat(r.evidence?.excerpt),
    /* A scan can damage the day, or none is printed. Then the last words of the row are looked at, those after its last figure. */
    last = line
      .replace(/^.*\d\S*\s+/, '')
      .split(' ')
      .slice(-5),
    said = DATE.test(line)
      ? outcomeIn(line.split(DATE).at(-1))
      : last.map((_, i) => outcomeIn(last.slice(i).join(' '))).find(Boolean),
    d = flat(r.description);
  if (!said) return null;
  return {
    text: said,
    description: d.toLowerCase().endsWith(' ' + said.toLowerCase()) ? d.slice(0, -said.length).trim() : r.description,
  };
}
/* The words that can tell one act from another: no short ones, and none that the form or the name of the offense brings. */
const offenseOf = r =>
  new Set(
    flat(r.description)
      .toLowerCase()
      .match(/[a-z]{3,}/g) || [],
  );
const wordsOf = (s, r) => {
  const own = offenseOf(r);
  return [
    ...new Set(
      (
        flat(s)
          .replace(/\b(?:[A-Z][a-z]+\s+County|County\s+of\s+[A-Z][a-z]+)\b/g, ' ')
          .match(/[A-Za-z][A-Za-z'’]{2,}/g) || []
      )
        .map(w => w.toLowerCase().replace(/['’]s?$/, ''))
        .filter(w => !SMALL.has(w) && !own.has(w)),
    ),
  ];
};
/* The numbers that a line gives its charge: “1-2” is two of them. */
export const numbersOf = v => {
  const m = /^\W*(\d{1,3})\s*[-–—]\s*(\d{1,3})\W*$/.exec(String(v ?? ''));
  if (!m) return /^\W*0*(\d{1,3})\W*$/.test(String(v ?? '')) ? [String(+String(v).replace(/\D/g, ''))] : [];
  const [a, b] = [+m[1], +m[2]];
  return b > a && b - a < 50 ? Array.from({ length: b - a + 1 }, (_, i) => String(a + i)) : [];
};
/* → { rows: { id: { numbers, day, words, outcome, description, lines } }, notes: { page: { moved, before, unclear, text } } }. x: the reading. printed: for each page its lines, [text, box], from top to bottom. */
export function factsOf(x, printed = null) {
  const rows = {},
    notes = {},
    loose = {},
    /* The heading of a paper: what stands above its first charge. */
    heads = new Map(),
    headOf = group => {
      if (!heads.has(group)) {
        const above = [];
        for (const p of x.pages.filter(p => p.group === group)) {
          const l = (printed?.[p.page - 1] || []).filter(([t]) => t !== null),
            rows = x.charges.filter(r => r.evidence.page === p.page),
            top = Math.min(...rows.map(r => r.evidence.box?.[1] ?? 1)),
            line = Math.min(...rows.map(r => r.evidence.line_start ?? Infinity)) - 1;
          above.push(...l.filter(([, at], k) => (at ? at[1] < top - 0.004 : k < line)).map(([t]) => t));
          if (rows.length) break;
        }
        heads.set(group, captionIn(above));
      }
      return heads.get(group);
    };
  for (const p of x.pages) {
    /* A line without words is a mark that somebody drew over the print. */
    const all = printed?.[p.page - 1] || [],
      lines = all.filter(([text]) => text !== null),
      marks = all.filter(([text]) => text === null).map(([, at]) => at),
      here = x.charges
        .filter(r => r.evidence.page === p.page)
        .sort(
          (a, b) =>
            (a.evidence.box?.[1] ?? 0) - (b.evidence.box?.[1] ?? 0) ||
            (a.evidence.line_start ?? 0) - (b.evidence.line_start ?? 0),
        ),
      placed = lines.filter(([, at]) => at),
      whole = at => at[1] <= 0 && at[3] >= 1,
      /* The marks that stand at one of the charges. */
      held = new Set();
    here.forEach((r, i) => {
      const box = r.evidence.box,
        next = here[i + 1]?.evidence.box?.[1] ?? 1,
        own = [],
        ends = [];
      let last = null;
      if (box) {
        for (const [text, at] of placed) {
          if (at[1] < box[1] - 0.004 || at[1] >= next - 0.004) continue;
          const inside = at[1] < box[3] - 0.002;
          /* A gap, a line in capitals or the beginning of another charge ends what belongs to this one. */
          if (
            !inside &&
            ((last && at[1] - last > 0.045) ||
              BEGINS.test(flat(text)) ||
              SIGNED.test(flat(text)) ||
              (/[A-Z]{4}/.test(text) && !/[a-z]/.test(text)))
          ) {
            if (SIGNED.test(flat(text)) && /\.$/.test(own.at(-2) || '') && NAMED.test(own.at(-1))) {
              own.pop();
              last = ends.at(-2);
            }
            break;
          }
          own.push(flat(text));
          ends.push((last = at[3]));
        }
      } else if (!placed.length && r.evidence.line_start) {
        /* A turned page gives its lines without a place, but in their order. */
        const from = r.evidence.line_start - 1,
          to = (here[i + 1]?.evidence.line_start ?? Infinity) - 1;
        for (let k = from; k < Math.min(to, lines.length, from + 40); k++) {
          const text = flat(lines[k][0]);
          if (
            k >= r.evidence.line_end &&
            (BEGINS.test(text) || SIGNED.test(text) || (/[A-Z]{4}/.test(text) && !/[a-z]/.test(text)))
          )
            break;
          own.push(text);
        }
      }
      const docket = /docket/.test(p.kind || r.group || ''),
        said = outcomeOf(r),
        text = own.join('\n'),
        /* Below the citation. The line of a docket sheet has everything in its own row. */
        after = docket ? '' : text.replace(/^.*§.*$/m, ''),
        at = DAY.exec(after),
        day = r.offense_date || (at && DATE.exec(after.slice(at.index, at.index + at[0].length + 14))?.[1]) || null,
        end = docket ? null : endingIn(after),
        /* Without the day and the place beside it. */
        act = unnamed(
          after
            .split('\n')
            .filter(l => !(DAY.test(l) && DATE.test(l)))
            .join('\n')
            .replace(CLOSING, ' ')
            .replace(END, ' '),
          headOf(p.group),
        ),
        odd = own
          .map(l => /§+\s*[\d.]+\s*((?:\([^()\s]*\))*\([^()\s]*\?[^()\s]*\)(?:\([^()\s]*\))*)/.exec(l)?.[1])
          .find(Boolean),
        span = own.map(l => /^(\d{1,3}\s*[-–—]\s*\d{1,3})\s+\d{3,5}\b/.exec(l)?.[1]).find(Boolean);
      rows[r.id] = {
        numbers: numbersOf(span || r.number || (/^notice/.test(p.kind || '') && ITEM.exec(r.description || '')?.[1])),
        ...(span && { span: span.replace(/\s/g, '') }),
        /* A subsection that the page itself prints with a question mark. */
        ...(odd && { odd }),
        /* Something is drawn by hand at this charge, a strike, a letter, a sign, or somewhere on its page. */
        ...(marks.filter(at => {
          /* On a turned page nothing has a place: only what is said of the whole page. */
          if (!box || whole(at)) return whole(at);
          const [top, bottom] = [box[1], Math.max(box[3], last ?? 0)],
            shared = Math.min(at[3], bottom) - Math.max(at[1], top);
          return shared > 0 && (shared * 2 > at[3] - at[1] || shared * 2 > bottom - top) && held.add(at);
        }).length > 0 && { drawn: marks.some(whole) ? 'page' : 'here' }),
        first: numbersOf(r.original_number),
        day,
        words: wordsOf(act, r),
        /* The name of the offense can say it as well: “Theft - Bicycle.” */
        own: [...offenseOf({ description: said?.description ?? r.description })].filter(w => !SMALL.has(w)),
        names: namesIn(act).filter(w => !offenseOf(r).has(w)),
        given: givenIn(act),
        outcome: said?.text || end || null,
        ...(!said && end && { below: true }),
        description: said?.description ?? r.description ?? null,
        /* What the page prints below the row, for a person to read. */
        lines: docket ? [] : own.filter(l => !/§/.test(l)).slice(0, 8),
      };
    });
    /* Drawn over a line of the list that the reader did not take for a charge: one that is struck through can be missing. */
    const free = marks
      .filter(at => !held.has(at) && !whole(at))
      .flatMap(at => placed.filter(([t, b]) => at[1] < b[3] && at[3] > b[1] && LISTED.test(t)).map(([t]) => flat(t)));
    if (free.length) loose[p.page] = [...new Set(free)];
    const top = here[0]?.evidence.box?.[1] ?? 1,
      said = numbersIn(
        lines
          .filter(([, at], k) => (at ? at[1] < top : k < (here[0]?.evidence.line_start ?? Infinity) - 1))
          .map(([t]) => t)
          .join('\n'),
      );
    if (said) notes[p.page] = said;
  }
  /* A docket sheet of the Court of Common Pleas gives the outcomes in a list of their own, once for each event of the case: “2 / Terroristic Threats   Nolle Prossed   M1.” The last one holds. A page of it without charges has no name of its own, only the docket number. */
  const numbers = p => (p.references?.docket || []).join();
  let sheet = null,
    listed = false;
  for (const p of x.pages) {
    if (p.group || !sheet || !numbers(p) || numbers(p) !== numbers(sheet)) {
      sheet = /^(cp|mdj)_docket/.test(p.group || '') ? p : null;
      listed = false;
    }
    for (const [text] of (sheet && printed?.[p.page - 1]) || []) {
      if (/^\W*disposition\b/i.test(text || '')) listed = true;
      const m = listed && /^\s*(\d{1,3})\s*\/\s*(\S.*?)\s{2,}(\S.*?)(?:\s{2,}.*)?$/.exec(text || ''),
        r = m && x.charges.find(r => r.group === sheet.group && numbersOf(r.number).includes(String(+m[1]))),
        word = v => flat(v).toLowerCase().split(' ')[0],
        said = r && word(r.description) === word(m[2]) && outcomeIn(m[3]);
      if (said && (!rows[r.id].outcome || rows[r.id].below)) Object.assign(rows[r.id], { outcome: said, below: true });
    }
  }
  return { rows, notes, loose };
}
