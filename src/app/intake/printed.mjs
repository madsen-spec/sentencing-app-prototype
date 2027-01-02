/* What a paper prints around the line of a charge. The reader takes what stands in the row or the box of the charge. The day, the act and the outcome often stand on the lines below it, and a paper that changes the numbers of its counts says so in a sentence. Two counts of the same offense can only be told apart by these.
   The lines come from the text of the PDF itself (colloquy_reader.py, printed). A page that is only a picture has none, and then nothing here says anything. Nothing is filled in for a person and nothing is changed: it only decides which lines are put side by side. */

import {
  DATE,
  END,
  amongIt,
  cellsOf,
  completes,
  endCell,
  endingIn,
  ended,
  flat,
  ofSeveral,
  onlyOutcome,
  outcomeIn,
  sayingsIn,
  saysOfCounts,
  standing,
  strangeIn,
  undoingIn,
  without,
} from './outcomes.mjs';

export { outcomeIn, outcomeWords } from './outcomes.mjs';

const NOUN = '(?:counts?|charges?|offenses?|items?|seq(?:uence)?\\.?|nos?\\.?|numbers?)',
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

const DAY =
    /\b(?:offense\s+(?:date|dt)|date\s+of\s+(?:the\s+)?(?:offense|violation|incident)|on\s+or\s+about|occurred\s+on)\b\.?\s*:?\s*/i,
  /* What closes an information, also below each of its counts, and the one who signs it say nothing of the last count. */
  CLOSING =
    /\b(?:(?:all of which|contrary to)\b[^.]*?\b)?(?:against (?:the )?)?peace and dignity\b(?:\s+of\s+the\s+commonwealth\b)?\.?/gi,
  SIGNED =
    /^\W*(?:_{4,}|\/s\/|(?:[A-Z][\w.'’-]*,?\s+){0,5}(?:District Attorney|Attorney for the Commonwealth)\b[^.;]{0,40}$)/,
  /* The name in print above it. */
  NAMED = /^(?:[A-Z][\w.'’-]*,?\s+){1,4}[A-Z][\w.'’-]*$/,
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
/* What a docket sheet prints in its column for the outcome. The reader adds it to the description of a docket sheet of the Court of Common Pleas, because there the last column is usually a number.
   lines: the printed lines of the row, [text, box]. Without them only its text is there, and of that no more is taken than what is sure. column: where the heading “Disposition” stands (columnIn). */
export function outcomeOf(r, lines = [], column = null) {
  if (!/^(cp|mdj)_docket/.test(r.kind || r.group || ''))
    return r.disposition ? { text: r.disposition, description: r.description } : null;
  const text = String(r.evidence?.excerpt ?? ''),
    dated = lines.some(([t]) => DATE.test(t)),
    pieces = endCell(dated || column !== null ? lines : text.split('\n').map(t => [t]), r.offense_date, column),
    cell = pieces?.join(' ') || '',
    d = flat(r.description),
    low = v => flat(v).toLowerCase();
  /* The reader takes the first line of the cell and leaves the next one in the description. Of three lines it can take the first and the last. */
  if (r.disposition)
    return cell.length > r.disposition.length &&
      low(cell).split(' ')[0] === low(r.disposition).split(' ')[0] &&
      low(r.disposition)
        .split(' ')
        .every(w => low(cell).split(' ').includes(w))
      ? { text: cell, description: without(r.description, pieces.slice(1), text) }
      : { text: r.disposition, description: r.description };
  /* The description can stand behind the day. */
  if (cell && (outcomeIn(cell) || !low(d).startsWith(low(cell))))
    return { text: cell, description: without(r.description, pieces, text) };
  /* A scan can damage the day, or none is printed. Then the last words of the row are looked at, those after its last figure. Or the outcome stands before the day. */
  const behind = DATE.test(text),
    last = (behind ? d : flat(text).replace(/^.*\d\S*\s+/, '')).split(' ').slice(behind ? -4 : -5),
    said = last.map((_, i) => (behind ? onlyOutcome : outcomeIn)(last.slice(i).join(' '))).find(Boolean),
    /* Without “Disposition:” before it. */
    rest =
      said && low(d).endsWith(' ' + low(said))
        ? d
            .slice(0, -said.length)
            .trim()
            .replace(/\s+\w+\s*:$/, '')
        : '';
  return said && (rest || !behind) ? { text: said, description: rest || r.description } : null;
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
/* The numbers of a case that a page prints only where it speaks of another one: “Compare a related filing. Docket Number: …” → { docket, otn } or null */
const NOTED = /\b(?:compare|see|cf)\b/i,
  /* An earlier case of the person, before its number: “was convicted of Robbery in 2019 at CP-…” What an order of this very case can say does not count: “is sentenced at,” “placed on probation at,” “released on bail at.” “Prior docket” and “previously docketed at” give the number that this case had in the other court, and a “prior order” or a “prior hearing” is one of this case. The words and the number stand in one sentence, and no label such as “Docket:” parts them. */
  EARLIER =
    /\b(?:convicted|convictions?|adjudicated|(?:(?:while|was|is|been|already|currently|still|then)\s+|,\s*)on\s+(?:\w+\s+)?(?:probation|parole)|previously\s+(?:been\s+)?(?:sentenced|found\s+guilty|ple(?:d|ad(?:ed)?))|prior(?!\s+(?:to|(?:(?!(?:at|in|of|for|under)\b)\w+\s+){0,3}(?:docket|dkt|court|number|nos?|otn|counsel|attorney|judge|justice|hearing|order|bail|bond|complaint|information|filing|proceedings?|charges?|dismissal|withdrawal))\b))\b(?:[^.:;?]|\b(?:nos?|dkt)\.|\.(?=\S))*$/i,
  /* The sentence leads to the number. At the foot of a page the number of the page itself can follow words such as “a person who has been convicted of an offense.” */
  LEADS = /(?:\b(?:at|in|under|and|or|to|convictions?|case|county|pleas|docket|dkt|number|nos?|otn)\.?|[,(#&–—-])\s*$/i,
  /* A sentence that goes on in the next line, also where that one begins with a name. */
  GOES_ON = /(?:^|\s)(?:an?|and|at|by|case|common|docket|for|from|in|nos?\.|number|of|on|or|the|to|under|with)\s*$/i,
  /* A police complaint is there before the Court of Common Pleas gives the case a number. So a number of that court in one of its sentences is that of another case: “was on bail at CP-…,” “Prior DUI: CP-…” Behind a mere label, or the names of the parties, it can be the number of this case, which somebody added. */
  LABEL =
    /^\W*(?:(?:(?:in|the|courts?|of|common|pleas|cp|ccp|cr|mj|otn|clerk|magisterial|district|criminal|action|law|division|docket|dkt|case|information|nos?|number|term|\w+\s+county|pennsylvania|\w|(?=\w*\d)\w+)\b\W*)*|commonwealth\b.*\bvs?\b.*)$/i,
  told = s =>
    LEADS.test(s.replace(/(?::|\bof)\s*$/i, ',')) &&
    !LABEL.test(
      s
        .replace(/\b(nos?|dkt|vs?)\./gi, '$1')
        .split(/[.;]\s/)
        .at(-1),
    ),
  notedIn = (references, lines, complaint = false) => {
    const tight = s => s.toUpperCase().replace(/[^A-Z0-9]/g, ''),
      /* “See reverse side” can stand in the other column. */
      speaks = s => APART.test(s) || NOTED.test(s.split(/\s{3,}/).at(-1)),
      /* Whether the line speaks of another case before it gives the number. */
      other = (v, k) => {
        const t = lines[k],
          i = [...t].findIndex((_, i) => tight(t.slice(0, i + 1)).includes(v)),
          above = lines[k - 1] || '',
          own = t.slice(0, i + 1);
        /* What stands before the number, from the beginning of the sentence. */
        let at = own.length;
        while (at && tight(own.slice(at)) !== v) at--;
        let said = own.slice(0, at);
        for (let j = k; j && k - j < 3 && (/^\s*[a-z(]/.test(lines[j]) || GOES_ON.test(lines[j - 1])); j--)
          said = `${lines[j - 1].trim()} ${said.trim()}`;
        said = said.split(/\s{3,}/).at(-1);
        return (
          speaks(own) ||
          (/^(?:\S+\s+){0,3}\S+\s*$/.test(above) && speaks(above)) ||
          (EARLIER.test(said) && LEADS.test(said)) ||
          (complaint && v.startsWith('CP') && told(said))
        );
      },
      found = ['docket', 'otn'].map(key => [
        key,
        (references?.[key] || []).filter(r => {
          const at = lines.flatMap((t, k) => (tight(r) && tight(t).includes(tight(r)) ? [k] : []));
          return at.length > 0 && at.every(k => other(tight(r), k));
        }),
      ]);
    return found.some(([, l]) => l.length) ? Object.fromEntries(found) : null;
  };
const CAPITALS = s => /[A-Z]{4}/.test(s) && !/[a-z]/.test(s),
  /* Where the column for the outcome begins, by the last heading of a list above a line: “Seq   Statute   Grade   Disposition.” */
  columnIn = (lines, top) => {
    const heads = lines
      .filter(([, at]) => at[1] < top)
      .map(([t, at]) => cellsOf(t, at))
      .filter(l => l.length > 2)
      .flatMap(l => l.filter(c => /^disposition$/i.test(c.text)));
    return heads.at(-1)?.x ?? null;
  };
/* → { rows: { id: { numbers, day, words, outcome, description, lines } }, notes: { page: { moved, before, unclear, text } }, loose, free, says, noted, undoes, bare }. x: the reading. printed: for each page its lines, [text, box], from top to bottom.
   By page: loose: lines of the list that something is drawn over. free: the outcomes that belong to no charge for certain. noted: the numbers of another case that it mentions. undoes: what takes the paper back or changes it. says: the sentences about a count by its number (outcomes.mjs, sayingsIn). bare: the pages with charges that give no lines. */
export function factsOf(x, printed = null) {
  const rows = {},
    notes = {},
    loose = {},
    free = {},
    says = [],
    noted = {},
    undoes = {},
    bare = [],
    /* The lines that belong to a charge. */
    owned = new Set(),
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
        ends = [],
        /* The same with the places of their words, for the columns of a docket sheet. */
        cells = [];
      let last = null;
      if (box) {
        for (const line of placed) {
          const [text, at] = line;
          if (at[1] < box[1] - 0.004 || at[1] >= next - 0.004) continue;
          const inside = at[1] < box[3] - 0.002;
          /* A gap, a line in capitals or the beginning of another charge ends what belongs to this one. */
          if (
            !inside &&
            ((last && at[1] - last > 0.045) ||
              BEGINS.test(flat(text)) ||
              SIGNED.test(flat(text)) ||
              (CAPITALS(text) && !standing(text, own.at(-1))))
          ) {
            if (SIGNED.test(flat(text)) && /\.$/.test(own.at(-2) || '') && NAMED.test(own.at(-1))) {
              own.pop();
              last = ends.at(-2);
            }
            break;
          }
          own.push(flat(text));
          cells.push([text, at, inside]);
          owned.add(line);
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
            (BEGINS.test(text) || SIGNED.test(text) || (CAPITALS(text) && !standing(text, own.at(-1))))
          )
            break;
          own.push(text);
          owned.add(lines[k]);
        }
      }
      const docket = /docket/.test(p.kind || r.group || ''),
        said = outcomeOf(r, cells, box && columnIn(placed, box[1])),
        text = own.join('\n'),
        /* Below the citation. The line of a docket sheet has everything in its own row. */
        after = docket ? '' : text.replace(/^.*§.*$/m, ''),
        /* The lines that say how the charge ended and nothing else. The last one that ends it holds. */
        alone = docket ? [] : own.map((l, k) => (k ? standing(l, own[k - 1]) : null)),
        its = alone.filter((o, k) => o && !ofSeveral(own[k])),
        lone = its.findLast(ended) || its[0],
        at = DAY.exec(after),
        day = r.offense_date || (at && DATE.exec(after.slice(at.index, at.index + at[0].length + 14))?.[1]) || null,
        end = docket ? null : endingIn(after) || lone || null,
        /* Without the day and the place beside it. */
        act = unnamed(
          after
            .split('\n')
            .filter(l => !(DAY.test(l) && DATE.test(l)) && !alone.some((o, k) => o && own[k] === l) && !saysOfCounts(l))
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
    const over = marks
      .filter(at => !held.has(at) && !whole(at))
      .flatMap(at => placed.filter(([t, b]) => at[1] < b[3] && at[3] > b[1] && LISTED.test(t)).map(([t]) => flat(t)));
    if (over.length) loose[p.page] = [...new Set(over)];
    const top = here[0]?.evidence.box?.[1] ?? 1,
      said = numbersIn(
        lines
          .filter(([, at], k) => (at ? at[1] < top : k < (here[0]?.evidence.line_start ?? Infinity) - 1))
          .map(([t]) => t)
          .join('\n'),
      );
    if (said) notes[p.page] = said;
    const texts = lines.map(([t]) => t),
      others = notedIn(p.references, texts, /complaint$/.test(p.kind)),
      back = undoingIn(texts);
    says.push(...sayingsIn(texts).map(o => ({ page: p.page, ...o })));
    if (others) noted[p.page] = others;
    if (back.length) undoes[p.page] = back;
    if (here.length && !lines.length) bare.push(p.page);
  }
  /* A docket sheet of the Court of Common Pleas gives the outcomes in a list of their own, once for each event of the case: “2 / Terroristic Threats   Nolle Prossed   M1.” The last one holds. A page of it without charges has no name of its own, only the docket number. */
  const numbers = p => (p.references?.docket || []).join(),
    ITEMS = /^\s*(\d{1,3})\s*\/\s*(\S.*?)\s{2,}(\S.*?)(?:\s{2,}.*)?$/;
  let sheet = null,
    listed = false,
    /* The last outcome of that list, for the words that go on in its next line. */
    open = null;
  for (const p of x.pages) {
    if (p.group || !sheet || !numbers(p) || numbers(p) !== numbers(sheet)) {
      /* The list goes on over the page, and its heading need not stand there again. */
      if (!p.group || p.group !== sheet?.group) listed = false;
      sheet = /^(cp|mdj)_docket/.test(p.group || '') ? p : null;
    }
    const lines = printed?.[p.page - 1] || [],
      here = sheet ? x.charges.filter(r => r.evidence.page === p.page && r.evidence.box) : [],
      items = lines.some(([t]) => ITEMS.test(t || ''));
    open = null;
    for (const [k, line] of lines.entries()) {
      const [text, at] = line;
      if (text === null) continue;
      if (sheet) {
        if (/^\W*disposition\b/i.test(text)) listed = true;
        const m = listed && ITEMS.exec(text),
          r = m && x.charges.find(r => r.group === sheet.group && numbersOf(r.number).includes(String(+m[1]))),
          word = v => flat(v).toLowerCase().split(' ')[0],
          cells = cellsOf(text, at);
        if (r && word(r.description) === word(m[2]) && strangeIn(m[3])) {
          if (!ended(rows[r.id].outcome) || rows[r.id].below)
            Object.assign(rows[r.id], { outcome: flat(m[3]), below: true });
          open = rows[r.id].below && [rows[r.id], cells[1]?.x];
          continue;
        }
        if (
          open &&
          cells.length === 1 &&
          completes(open[0].outcome, flat(text)) &&
          !(Math.abs(cells[0].x - open[1]) > 0.02)
        ) {
          open[0].outcome += ' ' + flat(text);
          continue;
        }
        open = null;
      }
      /* An outcome on a line of its own. On a docket sheet it belongs to the row that it touches, where no other one is as near. Everywhere else a person has to see for which charge it is. */
      const among = amongIt(text),
        several = !!among || ofSeveral(text),
        within = r => at && at[1] >= r.evidence.box[1] - 0.004 && at[1] < r.evidence.box[3] - 0.002;
      /* The headings in that list are no such line. “All other charges are withdrawn” is one there too. */
      if ((sheet && listed && items && !several) || (!among && saysOfCounts(text))) continue;
      if (!several && (sheet ? here.some(within) : owned.has(line))) continue;
      const said = standing(text, sheet ? '' : lines[k - 1]?.[0] || '', true) || among;
      if (!said) continue;
      const gap = b => (at ? Math.max(0, b[1] - at[3], at[1] - b[3]) : 1),
        [one, two] = here.map(r => [gap(r.evidence.box), r]).sort((a, b) => a[0] - b[0]),
        its = !several && one?.[0] < 0.03 && !(two?.[0] <= one[0] * 2) && rows[one[1].id];
      if (its) {
        const known = flat(its.outcome).toLowerCase().endsWith(flat(text).toLowerCase());
        if (!known && !ended(its.outcome)) Object.assign(its, { outcome: said, below: true });
      } else if (ended(said) && !free[p.page]?.some(o => o.text === said))
        (free[p.page] ||= []).push({ text: said, box: at, group: (sheet || p).group });
    }
  }
  /* Where every charge of the paper is asked about already, such a line says nothing new: the entries of a docket sheet repeat “Guilty Plea” and “Nolle Prossed.” */
  for (const [page, l] of Object.entries(free)) {
    const left = l.filter(o => {
      const its = x.charges.filter(r => !o.group || r.group === o.group);
      return !its.length || its.some(r => !ended(rows[r.id].outcome));
    });
    if (left.length) free[page] = left.map(({ text, box }) => ({ text, box }));
    else delete free[page];
  }
  return { rows, notes, loose, free, says, noted, undoes, bare };
}
