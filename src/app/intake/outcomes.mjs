/* How a paper prints that a charge ended: in a column of a docket sheet, on a line of its own, or in a sentence that names the count. What such words mean is not decided here. Words that are not known count as well: then a person is asked. */

export const flat = s =>
    String(s ?? '')
      .replace(/\s+/g, ' ')
      .trim(),
  DATE = /\b(\d{1,2}[/.-]\d{1,2}[/.-](?:\d{4}|\d{2}))\b/;
const /* The day, or the next field, on the same line. */
  NEXT =
    /\s+(?:on\s+)?(?:(?:offense|disposition|disp\.?)\s+)?(?:date|dt)\b.*$|\s+(?:on\s+|dated\s+)?\d{1,2}[/.-]\d{1,2}[/.-]\d.*$/i,
  /* The words that courts write for the outcome of a charge. */
  OUTCOME =
    /^(?:(?:pled |pleaded |found |adjudged )?(?:not )?guilty\b|nolo\b|no contest\b|withdrawn\b|dismissed\b|nol(?:le)?[\s.-]*pros\w*|quashed\b|pending\b|held for (?:court|trial)\b|waived (?:for|to) (?:court|trial)\b|proceed(?:ed)? to (?:court|trial)\b|bound over\b|acquitt\w*|mistrial\b|judgment of acquittal\b|demurrer\b|ard\b|transferred\b|merged\b|abated\b|disposed\b|replaced\b|charge changed\b|moved to\b|not guilty\b)/i,
  /* What a docket sheet writes beside a charge that waits, or that goes on to the Court of Common Pleas. It is still open. Anything else in that column may be its end. */
  GOES_ON =
    /^\W*(pending|((held|waived)( for)?|pending|proceed(s|ed)?( to)?|bound over( for| to)?) (court|trial)|bound over)(\s*\([^()]*\))?\W*$/i;
/* Also of “All charges held for court.” */
export const ended = v => typeof v === 'string' && !!v.trim() && !GOES_ON.test(behind(v));
export const outcomeIn = s => (OUTCOME.test(flat(s)) ? flat(s) : null);

/* The numbers of counts in a sentence: “1”, “1 and 2”, “1, 3 and 4”, “1 to 3”, “one”. */
const ONES = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'],
  NTH = ['first', 'second', 'third', 'fourth', 'fifth'],
  ROMAN = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x'],
  /* Not “he would drop the charges I filed.” */
  WHAT =
    '(?:counts?(?:\\(s\\))?|cts?\\.?(?=\\s+\\d)|(?:charges?|offenses?)(?:\\(s\\))?(?!\\s+i\\s+(?!(?:is|was|has|and|to|by|of|on|hereby|withdrawn|dismissed)\\b)\\w))',
  /* Not “she withdrew the charges two weeks later”, and no day. */
  NO = `(?:(?:nos?\\.?|numbers?|#)\\s*)?(?:(?!\\d+[/-]\\d+[/-]\\d)\\d{1,3}|${[...ONES, ...ROMAN].join(
    '|',
  )})\\b(?!\\s+(?:hour|day|week|month|year|time)s?\\b)`,
  OLD = '(?:(?:the|its|new|former|original|old|prior)\\s+)*',
  /* The next one of a list. */
  STEP = `\\s*(?:(?:[-–]|to\\b|through\\b|thru\\b)\\s*(?:${WHAT}\\s+)?|(?:(?:,|&|and\\b|as\\s+well\\s+as\\b|(?:along|together)\\s+with\\b)\\s*)+(?:(?:(?:as\\s+to|at|on|to|the|charges?|offenses?)\\s+)*${OLD}${WHAT}\\s+)?)${NO}`,
  NOS = `${NO}(?:${STEP})*`,
  numbersOn = s => {
    const out = [],
      of = w => +w || [ONES, ROMAN].map(l => l.indexOf(w) + 1).find(Boolean),
      all =
        s
          .toLowerCase()
          .replace(new RegExp(WHAT, 'g'), ' ')
          .match(/\w+|[-–]/g) || [];
    all.forEach((w, i) => {
      const n = of(w),
        first = /^(?:[-–]|to|through|thru)$/.test(all[i - 1]) && of(all[i - 2]);
      for (let k = first + 1; first && k < n && out.length < 50; k++) out.push(k);
      if (n) out.push(n);
    });
    return [...new Set(out)].map(String);
  };

/* The words that courts write around an outcome or in place of one. None of them is a name, so a saved case can keep them, and a line that has no others tells no act. */
const COURT = new RegExp(
    `^(?:[\\s\\-–—/(),.;:…]*(?:${WHAT}\\s+${NOS}|rule\\s+\\d{1,4}|true\\s+bill|(?:lack\\s+of|insufficient)\\s+evidence|${[
      ...NTH,
      'a after all also an and are as at be been before by dated for from has have hereby in into is new no not now of on or original per prior the this to under upon was were with without',
      'case charge charged charges complaint count counts indictment information matter offense offenses',
      'accelerated acquittal acquitted added adjudicated adjudication affirmed agreement amended appeal appealed ard arraignment bench bound changed civil closed commonwealth compromise conference consolidated contendere contest convicted conviction court death deceased deferred deleted delinquent demurrer denied discharge discharged dismiss dismissal dismissed dismisses disposed disposition district diversion diverted downgraded dropped entered expunged failure filed final found granted guilty hearing held hung inactive incompetent judgment jury juvenile leave lesser lower magisterial merged mistrial motion moved moves negotiated nol nolle nolo non open order over pending plea pled preliminary prejudice probation proceed proceeded program pros pross prossed prosecute prosecution prosequi quash quashed reduced refiled rehabilitative reinstated remanded removed replaced replaces request rescinded reversed revoked rule satisfied sentenced settled severed stay stayed stricken strike strikes struck summary superseded suspended sustained terminated traffic transferred trial treatment ungraded vacated verdict waived withdraw withdrawal withdrawn withdraws',
    ]
      .join(' ')
      .replaceAll(' ', '|')})(?![\\w'’]))+`,
    'i',
  ),
  /* Those of them that say nothing alone. */
  PLAIN =
    /^(?:[\s\-–—/(),.;:…]*(?:an?|the|this|all|and|or|of|on|by|for|from|to|in|into|at|as|is|are|was|were|be|been|has|have|per|new|now|not?|also|hereby|with|without|under|upon|after|before|dated|original|prior|case|matter|information|complaint|commonwealth|court|counts?|charge[sd]?|offenses?|\d+)(?![\w'’]))*[\s\-–—/(),.;:]*$/i,
  AROUND =
    /^(?:[\s\-–/(),]+(?:plea|contendere|negotiated|non-?negotiated|open|jury|non-?jury|bench|trial|by|the|of|at|to|in|for|on|with|without|prejudice|lack|evidence|prosecution|commonwealth|court|lower|district|non-?traffic|traffic|summary|offense|charge|case|sustained|withdrawn|dismissed|disposed|merged)\b)+/i,
  LOOSE = /(?:[\s\-–/(),.;:]+(?:by|the|of|at|to|in|for|on|with|without|and|or|is|are|was|were|per|as|from))+$/i,
  LONG = 120;
/* The part of a printed outcome that a saved case keeps: the outcome itself and the usual words around it. What comes after them is free text and could name somebody, such as who withdrew the charge. An outcome in words that are not known is kept as far as a court has written it, and nothing of it where it begins with other words. */
export const outcomeWords = s => {
  const line = flat(s).replace(/^\W+/, ''),
    m = OUTCOME.exec(line),
    of = t => (w => (PLAIN.test(w) ? '' : w))(COURT.exec(t)?.[0] || ''),
    longer = (a, b) => (b.length > a.length ? b : a),
    /* “Count 1 (Simple Assault) is withdrawn” → “Count 1 … is withdrawn” */
    said = m
      ? m[0] + (AROUND.exec(line.slice(m[0].length))?.[0] || '')
      : longer(of(line), of(flat(bared(line.replace(BUT, ' '), ' … ')).replace(/ … ,/g, ' …')));
  return (said.length > LONG ? said.slice(0, LONG).replace(/\s+\S*$/, '') : said).replace(LOOSE, '');
};

/* The numbers of a case are no outcome. Anything else with a whole word in it can be one. */
const NUMBERS = /(?:\bL?OTN\b\W*)?\b[A-Z]\s?\d{6}\s?-?\s?\d\b|\b[A-Z]{2}-\d{2,5}-[A-Z]{2}-\d+-\d{4}\b|\bL?OTN\b/gi;
export const strangeIn = s => (/(?:^|[^\w])[a-z]{3,}(?!\w)/i.test(flat(s).replace(NUMBERS, ' ')) ? flat(s) : null);

/* “All counts except Count 1”: not that one. */
const BUT = new RegExp(
  `\\b(?:except|excluding|but|besides|save|other\\s+than|apart\\s+from)(?:\\s+(?:for|only))?\\s+(?:the\\s+)?${WHAT}\\s+${NOS}`,
  'gi',
);
/* “Charge withdrawn”, “All counts are dismissed”: the outcome begins behind this. */
const OF_THEM =
    /^\W*(?:(?:the|this|these|all|each|said|other|remaining|original|former|prior|old)\s+)*(?:charges?|counts?|offenses?|case)(?:\(s\))?\s*(?:[-–—:]\s*)?(?:(?:is|are|was|were|has|have|been|hereby|now|also)\s+)*/i,
  behind = s => flat(s).replace(OF_THEM, ''),
  /* An empty field has the next one behind it: “Disposition:   Disposition Date:” */
  dayless = s => flat(` ${flat(s)}`.replace(NEXT, '')).replace(/[\s.;,]+$/, '');
/* Words that say an outcome and nothing else: “Withdrawn”, “Charge withdrawn by the Commonwealth.”, “Nolle prossed 01/09/2026”. An act can begin with the same word: “Transferred the money to another.” → the words without the day, or null */
export const onlyOutcome = s => {
  const line = flat(s).replace(/[\s.;,]+$/, ''),
    bare = behind(line.replace(BUT, ' ')),
    m = OUTCOME.exec(bare);
  if (!m) return null;
  const more = bare.slice(m[0].length),
    said = COURT.exec(more)?.[0] || '',
    rest = more.slice(said.length);
  return !/[A-Za-z0-9]/.test(rest) ||
    /^\W*\d{1,2}[/.-]\d{1,2}[/.-]\d/.test(rest) ||
    /* Who withdrew it: “by ADA Jane Roe”. */
    (/^(?:withdrawn|dismissed|nol)/i.test(bare) &&
      /\bby(?:\s+the)?$/i.test(said) &&
      /^\s*(?!defendant|accused|actor|suspect)(?:[A-Z][\w.'’-]*,?\s*){1,6}(?:on\s*)?(?:\d[\d/.-]*)?$/.test(rest))
    ? dayless(line)
    : null;
};
/* “All other counts are dismissed” is said of several charges. */
export const ofSeveral = s => /^\W*(?:the\s+)?(?:all|both|each|every|these|other|remaining)\b/i.test(flat(s));
/* The same in a line that says more: “Count 1 goes to trial. All other counts are withdrawn.” → its words, or null */
export const amongIt = s =>
  (flat(s).match(/[^.;]+/g) || []).map(p => ofSeveral(p) && onlyOutcome(p)).find(Boolean) || null;
const LABEL = /^\W*(?:(?:final|case|charge)\s+)*(finding|disposition|disp\.?|verdict|outcome|result|status)\s*:\s*/i,
  /* No act begins with these. One can begin with “Guilty knowledge” or “Found guilty of an earlier offense, he …” */
  NO_ACT =
    /^(?:nol(?:le)?[\s.-]*pros|quashed|acquitt|mistrial|judgment of acquittal|demurrer|held for (?:court|trial)|waived (?:for|to) (?:court|trial)|proceed(?:ed)? to (?:court|trial)|bound over)/i;
/* A line of its own that says how a charge ended. above: the line before it. An act can go on in a new line with such a word: “… caused the money to be / withdrawn.” So the line above has to be at its end, or this one begins as a sentence does. strict: on a docket sheet, where a line with more on it tells of something else. → the words, or null */
export function standing(text, above = '', strict = false) {
  const line = flat(text),
    label = LABEL.exec(line),
    said = label ? line.slice(label[0].length) : line;
  if (label) {
    /* A field behind an empty one is no outcome: “Disposition:   Judge: …” */
    const own = String(text)
        .replace(LABEL, '')
        .split(/\s{3,}/)[0],
      known = onlyOutcome(said) || onlyOutcome(own);
    return known || (/^d/i.test(label[1]) && (outcomeIn(own) || !/:/.test(own)) ? strangeIn(dayless(own)) : null);
  }
  /* A form that prints them to choose from says none: “Guilty      Not Guilty” */
  if (cellsOf(String(text)).filter(c => outcomeIn(behind(c.text))).length > 1) return null;
  const begins = /^\W*[A-Z][a-z]/.test(line) || (!/[a-z]/.test(line) && /[a-z]/.test(above));
  if (!begins && !/(?:^|[.;:!?)\d])\s*$|§/.test(above)) return null;
  return !strict && NO_ACT.test(behind(line)) ? dayless(line.split(/[.;]\s/)[0]).slice(0, 160) : onlyOutcome(line);
}
/* The outcome that stands after its word, on that line. Only where those words are none yet, it goes on in the next one: “Nolle” and “Prossed.” */
export const END = /\b(finding|disposition|verdict|outcome|result)\s*:\s*([^.;:|\n]{3,160})/i;
export const endingIn = text => {
  const m = END.exec(text),
    cut = s => flat(` ${flat(s)}`.replace(NEXT, '')),
    of = s => outcomeIn(behind(cut(s))) && cut(s);
  if (!m) return null;
  const rest = text.slice(m.index + m[0].length),
    more = /^\n([^.;:|\n]*)/.exec(rest)?.[1];
  return (
    of(m[2]) || (more && of(`${m[2]} ${more}`)) || (/^d/i.test(m[1]) && !/^:/.test(rest) ? strangeIn(cut(m[2])) : null)
  );
};

/* ---- the column of a docket sheet ---- */
/* Where a sign of a line stands, from 0 to 1 over the page. The reader writes one space for every three points of a gap, on a sheet that is 612 points wide, and the letters share the rest. at: the box of the line. */
const placeIn = (s, at) => {
  const blank = v => v.length - v.replace(/\s/g, '').length,
    gap = 3 / 612,
    letter = at && (at[2] - at[0] - gap * blank(s)) / Math.max(1, s.length - blank(s));
  return i => (at ? at[0] + gap * blank(s.slice(0, i)) + letter * (i - blank(s.slice(0, i))) : null);
};
/* The cells of a line, and where each begins. */
export const cellsOf = (s, at) => {
  const x = placeIn(s, at);
  return [...s.matchAll(/\S+(?:\s\S+)*/g)].map(m => ({ text: m[0], from: m.index, x: x(m.index) }));
};
/* Whether the words of the next line complete those of this one: “Held for” and “Court”, “Guilty Plea -” and “Negotiated.” */
export const completes = (a, b) =>
  (!outcomeIn(behind(a)) && !!outcomeIn(behind(`${a} ${b}`))) ||
  (/\([^)]*$/.test(a) && /^[^(]*\)/.test(b)) ||
  (/\s[-–—/]$/.test(a) && !!strangeIn(b) && !DATE.test(b));
/* The cell for the outcome: what stands after the day, or under the heading “Disposition”, on the line of the row, and what the next lines hold in the same column. The description goes on in those lines too. Without a place for each line only what completes the words is taken: “Nolle” and “Prossed”, “Held for” and “Court.”
   lines: [text, box, whether it stands in the row itself or below it]. day: the day of the offense, as it was read. column: where that heading begins. → the pieces, one for each line, or null */
export function endCell(lines, day = null, column = null) {
  const dated = lines.findIndex(([t]) => DATE.test(t)),
    [line, box] = lines[Math.max(0, dated)] || [''],
    said = dated < 0 ? '' : day && line.includes(day) ? day : DATE.exec(line)[1],
    from = said && line.indexOf(said),
    under = column !== null && !!box && column - 0.04;
  if (!said && under === false) return null;
  const cells = cellsOf(said ? ' '.repeat(from + said.length) + line.slice(from + said.length) : line, null)
      .map(c => ({ text: c.text, x: placeIn(line, box)(c.from) }))
      .filter(c => said || c.x > under)
      /* The outcome can have a day of its own before it. */
      .map(c => ({ ...c, text: c.text.replace(/^\W*\d{1,2}[/.-]\d{1,2}[/.-]\d+\W*/, '') }))
      .filter(c => strangeIn(c.text)),
    cell = cells.find(c => outcomeIn(behind(c.text))) || cells[0];
  if (!cell) return null;
  const pieces = [
      cells
        .slice(cells.indexOf(cell))
        .map(c => c.text)
        .join(' '),
    ],
    left = box && (said ? (placeIn(line, box)(from) + cell.x) / 2 : under);
  for (const [more, place, within] of lines.slice(Math.max(0, dated) + 1)) {
    const below = cellsOf(more, place),
      own = (place && box ? below.filter(c => c.x > left) : below.slice(-1)).find(
        c => (box && within) || completes(pieces.join(' '), c.text),
      );
    if (!own) break;
    pieces.push(own.text);
  }
  return pieces;
}
/* The reader puts the pieces that its own text of the row has into the description, each at the end of its line, or the first one into a field of its own. → the description without them, or as it was where none stands there */
export function without(description, pieces, excerpt) {
  const lines = String(excerpt ?? '')
      .split('\n')
      .map(flat),
    low = v => v.toLowerCase();
  let head = ' ' + flat(description),
    tail = null;
  for (const p of [...pieces].reverse()) {
    const i = lines.some(l => l.endsWith(p)) ? low(head).lastIndexOf(' ' + low(p)) : -1;
    if (i < 0) continue;
    tail = head.slice(i + 1 + p.length) + ' ' + (tail || '');
    head = head.slice(0, i);
  }
  return (tail !== null && flat(head + ' ' + tail)) || description;
}

/* ---- sentences about counts ---- */
/* A sentence is read clause by clause: which counts it names (“count 1 and count 2” is one list), what stands before them (“The Commonwealth withdraws …”) and what comes behind them (“… is held for court”). A count that may have ended is asked about. One of which the same sentence plainly says that it goes on is not. */
const /* What comes behind a count and ends it. */
  GONE =
    '(?:withdrawn|dismissed|nol(?:le)?[\\s.-]*pros\\w*|quashed|stricken|acquitt(?:ed|al)|not\\s+guilty(?!\\s+plea))\\b',
  /* An act can use these of a person or a thing: “Count 1: struck the victim.” So they count only as “is struck”, or where the sentence ends with them. */
  TAKEN = '(?:struck|dropped|replaced|superseded|merged|deleted|removed)\\b',
  /* With these it goes on. */
  STAYS =
    '(?:held(?=\\s+(?:for\\s+(?:court|trial)|over)\\b|[\\s,]*$)|bound\\s+over|waived|remains?|stands?|proceed(?:s|ing)?|go(?:es|ing)?|continues?|tried|amended|added|replaces?|supersedes?|pending|open|set|listed|scheduled)\\b',
  AUX =
    '(?:(?:is|are|was|were|has|have|been|being|be|will|shall|must|having|to|since|then|hereby|now|also|both|all|marked|which|\\w+ly|and(?=\\s+(?:hereby|is|are)\\b))\\s+)*',
  LEAD = `^[\\s,:|()–—-]*(?:(?:and\\s+)?(?:the|that|this|said)\\s+(?:charge|count|offense)s?\\s+)?${AUX}`,
  ENDED = new RegExp(
    `${LEAD}(?:${GONE}|(?:is|are|was|were|be|been|being)\\s+(?:(?:hereby|now|also|both|all)\\s+)*${TAKEN}|${TAKEN}(?=[\\s,|)]*(?:and\\s+)?(?:new\\s+)?$|\\s+by\\s+(?:order|the\\s+(?:court|commonwealth))\\b))`,
    'i',
  ),
  GOES = new RegExp(`${LEAD}${STAYS}`, 'i'),
  /* “… was held for court but has since been withdrawn” */
  LATER = new RegExp(`\\b(?:and|but)\\s+(?=(?:is|are|was|were|has|have)\\s)${AUX}${GONE}`, 'i'),
  REFUSED = new RegExp(`${LEAD}(?:denied|refused|rejected|not\\s+(?:granted|approved))\\b`, 'i'),
  /* “As to count 2, the Commonwealth enters a nolle prosequi”: what a court says behind such words is said of that count. */
  OF_IT = /(?:^|[,|]|\b(?:and|but|while)\b)\s*(?:as\s+to|at|on|with\s+re(?:spect|gard)\s+to|in\s+regard\s+to)\s+$/i,
  TOLD = new RegExp(
    `^(?!.*\\b(?:plea|denie[ds]|refused|rejected|not(?!\\s+guilty))\\b)[\\s,]*(?:[^,|]{3,60},\\s*)?(?:(?:the|a)\\s+)?(?:commonwealth|district\\s+attorney|court|jury|we|verdict|judgment|motion|petition|charges?)\\b(?:(?!\\b(?:alleg\\w*|charges|when|which|that)\\b)[^,|])*?\\b(?:${GONE}|(?:withdraw|dismiss)(?:s|es)?\\b)`,
    'i',
  ),
  /* “Count 1, nolle prosequi is entered as to count 2”, “guilty on count 1, not guilty on count 2” */
  OF_NEXT = new RegExp(
    `^[\\s,]*${GONE}\\s+(?:(?:is|was|be|hereby|granted|entered|requested)\\s+)*(?:as\\s+to|on|at|of)\\s+$`,
    'i',
  ),
  /* What stands before a count and ends it, with the small words between the two. */
  ENDS =
    /\b(?:withdr[ae]w(?:s|n|ing|al)?|dismiss(?:es|ed|ing|al)?|quash(?:es|ed|ing)?|strik(?:es?|ing)|stricken|struck(?=\s+$)|delet(?:es?|ed|ing|ion)|drop(?:s|ped|ping)?|acquit(?:s|ted|tal)?|not\s+(?:guilty|(?:to\s+|be\s+)?(?:proceed|prosecut|pursu)(?:e|ing)?))\b/gi,
  LINK =
    /^\s*(?:[:|–—-]\s*)?(?:(?:is|are|was|were|be|been|has|have|hereby|granted|entered|requested|filed|on|for|of|to|at|as|with|respect|regard|the|new|former|original|old|prior|its|both|only|each|defendant|him|her|them|charges?(?:\s+in)?|offenses?(?:\s+in)?)\s+)*\(?$/i,
  /* Not where that was not done, or was asked for and refused. */
  NOT =
    /\b(?:not\s+(?:(?:yet|to|be|been)\s+)*|den(?:y|ies|ying)\s+(?:(?:the|his|her|their|said|\w+['’]s?)\s+)*(?:motion|petition|request)\s+to\s+)$/i,
  /* What stands before a count that goes on. */
  KEEPS =
    /(?:\b(?:proceed(?:s|ed|ing)?|trial|tried|held(?:\s+for\s+(?:court|trial))?|bound\s+over|hearing|waiver|sentenc\w+|stands?|set|convicted|guilty|contendere|contest|ard|ple(?:as?|ads?|aded|ading|d))(?:\s*:|\s+(?:only\s+)?(?:on|of|to|for|at|as\s+to))|\b(?:waives?|adds?|adding|amends?|amending|(?:is|are)\s+now|except(?:\s+for)?|exception\s+of|other\s+than))\s+(?:(?:the|new|both)\s+)*$/i,
  /* “New count 4 replaces count 2”, “Count 2 is replaced by count 4 and count 1 by count 5” */
  REPLACES =
    /\b(?:replaces?|supersedes?|substituted\s+for|in\s+(?:place|lieu)\s+of)\s+(?:(?:the|new|former|original|old|prior)\s+)*$/i,
  BY = /(?:\b(?:replaced|superseded)\s+|^\s*)(?:by|with)\s+(?:(?:the|new)\s+)*$/i,
  /* “Pleads not guilty to count 1” is no acquittal. */
  pleaded = s => /\bple(?:a|d|ad\w*)\b/i.test(s) && !/\b(?:found|finds?|verdict|jury)\b/i.test(s),
  /* What can stand between the number and those words: “Count 1 (Simple Assault) is withdrawn”, “Count 1 - Simple Assault is withdrawn”, “Count 1 of the complaint is withdrawn.” A name is in capitals or between commas, and an act is not. */
  inAny = s => s.replace(/\\?[a-z]/g, c => (c[1] ? c : `[${c}${c.toUpperCase()}]`)),
  VERB = inAny(
    `\\b(?:${GONE}|${TAKEN}|(?:is|are|was|were|has|have|held|bound|waived|remains?|guilty|nolo|hfc|ard)\\b(?!\\s+suspended))`,
  ),
  SAID = inAny(`${AUX}(?:${GONE}|replaced|superseded|deleted|denied|refused|${STAYS})`),
  NAME = `(?:(?!${VERB}|${inAny(
    WHAT,
  )}|[Aa][Nn][Dd]\\s+(?:[a-z]|${SAID}))(?:[A-Z][\\w'’/-]*,?|DUI:|\\(\\w{1,4}\\),?|\\w+\\s+[Oo]ffense,?|[-–—]|of|by|to|the|in|with|and|or|for|as|an?|at|on|not|be|is|are|without|original|prior|amended|charged|complaint|information)(?:\\s+|(?=,\\s))){1,9}`,
  NAMED = new RegExp(
    `^\\s*(?:\\((?![^()]*${VERB})[^();]{1,80}\\)|,\\s*[Ff]ormerly\\b[^,.;]{1,20},|,(?:(?!${VERB})[^,.;:|()\\d]){3,60}(?=,)|(?:[-–—,|]\\s*)?${NAME}[-–—|]?)(?=${inAny(
      STEP,
    )}|[\\s,|]*${SAID})`,
  ),
  /* “Simple Assault (Count 1) and Harassment (Count 2)” */
  LABELLED = new RegExp(`\\)([\\s,]*(?:[Aa][Nn][Dd]\\s+)?)${NAME}\\((?=${inAny(WHAT)}\\s)`, 'g'),
  /* “18 Pa.C.S. § 2701(a)(1)” */
  CITED =
    /,?\s*(?:in\s+violation\s+of\s+|under\s+)?\b\d{1,2}\s+(?:Pa\.?\s*C\.?\s*S\.?(?:\s*A\.)?|P\.\s*S\.)\s*(?:§+|Section\b|Sec\.)?\s*(?:[\d.-]*\d)?(?:\(\w{1,3}\))*/gi,
  MORE = new RegExp(`^${STEP}`, 'i'),
  ONE = new RegExp(`\\b${WHAT}\\s+${NO}`, 'gi'),
  LIST = new RegExp(`\\b${WHAT}\\s+${NOS}`, 'gi'),
  /* The sentence without the names of the offenses and their sections. */
  bared = (s, gap = ' ') => {
    const line = flat(s).replace(CITED, '');
    let out = '',
      at = 0;
    for (const m of line.matchAll(ONE)) {
      if (m.index < at) continue;
      for (let end = m.index + m[0].length; end; ) {
        out += line.slice(at, end);
        let next = MORE.exec(line.slice((at = end)));
        const name = !next && NAMED.exec(line.slice(at));
        if (name) {
          out += gap;
          /* The comma behind a name parts the clauses. */
          at += name[0].replace(/,\s*$/, '').length;
          next = MORE.exec(line.slice(at));
          if (!next) at += /^[\s,]*/.exec(line.slice(at))[0].length;
        }
        end = next && at + next[0].length;
      }
    }
    return out + line.slice(at);
  },
  /* “All counts except count 1 are withdrawn”: count 1 stays. “All are held for court except count 1”: it may have ended. “Except for count 1, count 2 is withdrawn” is read as it stands. */
  except = (kept, t, at, all) => {
    const list = t.slice(t.search(ONE)),
      before = all.slice(0, at).split(/[.;]/).at(-1),
      after = all.slice(at + t.length).split(/[.;]/)[0],
      several = /^but/i.test(t)
        ? /\b(?:all|every|each)\s+(?:(?:the|other)\s+)*(?:count|charge|offense)?s?\s*$/i.test(before)
        : /\b(?:all|every|each|other|remaining)\b/i.test(before) || before.search(ONE) >= 0;
    if (!several || /^\W*which\b/i.test(after)) return t;
    if (/\b(?:held\s+for|bound\s+over|waived)\b/i.test(before + after) && (before + after).search(ENDS) < 0)
      return ` withdrawn: ${list}`;
    kept.push(...numbersOn(list));
    return ' ';
  },
  /* “… withdraws count 1, and count 2 is held”: the end of a list can begin a clause of its own. → how many parts of the list belong to what stands before it. behind: what comes after the list. ended: whether that ends counts. Then it is said of as many as it can be, because one question too many is better than none. */
  parted = (parts, behind, ended) => {
    const last = parts.length - 1,
      several = k => numbersOn(parts.slice(k).join('')).length > 1,
      are = /^[\s,]*(?:are|were|have|remain|proceed|go)\b/i.test(behind),
      /* Where such a clause can begin: “… counts 1 and 2, count 3 …”, “… count 1, and count 2 …” */
      apart = (list, k) =>
        /(?:\band\b|&)\s*[^,\s][^,]*,\s*(?:(?:and|&)\s+)?(?:new\s+)?$/i.test(list) ||
        (k === 1 && /,\s*(?:and|&)\s+(?:new\s+)?$/i.test(list)),
      from = parts.map((_, k) => k).filter(k => k && apart(parts.slice(0, k).join(''), k) && (!are || several(k)));
    if (/^[\s,]*(?:is|was|has|remains|stands|proceeds|goes|continues|replaces|supersedes)\b/i.test(behind)) return last;
    return ended ? from[0] || 1 : from.at(-1) || (are && !several(last) ? Math.max(1, last - 1) : last);
  };
/* → for each count that ended or may have ended by a sentence: the number of the one that took its place, or nothing */
function endedIn(s) {
  const out = new Map(),
    kept = [],
    line = bared(s)
      .replace(/\bnol(?:le)?[\s.-]*pros(?:\w+|\b\.?)/gi, 'withdrawn')
      /* A form that prints both to choose from says neither. */
      .replace(/\b(?:not\s+)?guilty[\s|/()[\]_]*(?:or\s+)?(?:not\s+)?guilty\b/gi, 'verdict')
      /* “First count withdrawn.” The words “second offense” can be a part of a name too: “DUI, second offense”. */
      .replace(new RegExp(`\\b(${NTH.join('|')})\\s+(count|charge|offense)\\b`, 'gi'), (all, n, what, at, s) =>
        /^o/i.test(what) && !/(?:^\W*|[.;]\s*|\b(?:the|and)\s+)$/i.test(s.slice(0, at))
          ? all
          : `${what} ${NTH.indexOf(n.toLowerCase()) + 1}`,
      )
      .replace(LABELLED, '$1')
      .replace(BUT, (t, at, all) => except(kept, t, at, all)),
    lists = [...line.matchAll(LIST)],
    put = (olds, news) => olds.forEach((n, i) => out.set(n, news?.[news.length === olds.length ? i : 0]));
  /* from: up to where the words belong to the list before. prior: that list, in the same sentence: its end, its last counts, whether they ended, and whether the next ones take their place. */
  let from = 0,
    prior = null;
  lists.forEach((m, i) => {
    const end = m.index + m[0].length,
      next = lists[i + 1]?.index,
      open = line.slice(0, m.index).split(/[.;]/).at(-1),
      left = line.slice(from, m.index).split(/[.;]/).at(-1),
      right = line.slice(end, next).split(/[.;]/)[0];
    if (/[.;]/.test(line.slice(prior?.end, m.index))) prior = null;
    /* What stands before it: whether that ends the counts, or keeps them. */
    const verb = [...left.matchAll(ENDS)].at(-1),
      place = REPLACES.test(open),
      ends =
        place ||
        /* “Count 1 is dismissed, as is count 2.” */
        (prior?.ends &&
          /^[\s,]*(?:and\s+)?(?:(?:so|as)\s+(?:is|are|was|were)|(?:along|together)\s+with)\s+$/i.test(left)) ||
        /* “The motion to dismiss is denied as to count 1 and granted as to count 2.” */
        (/\bgranted\s+(?:as\s+to|for|on)\s+$/i.test(left) && open.search(ENDS) >= 0) ||
        /^\W*(?:withdrawn|dismissed)(?:,|[^:]*:)\s*$/i.test(left) ||
        (verb &&
          LINK.test(left.slice(verb.index + verb[0].length).replace(/\b[A-Z][a-z][\w'’-]*\s*/g, '')) &&
          !NOT.test(left.slice(0, verb.index)) &&
          !(/guilty/i.test(verb[0]) && pleaded(open))),
      /* What comes behind it. */
      by = end + right.length === next && BY.test(right) && /replac|supersed/i.test(open + right),
      gone = !OF_NEXT.test(right) && (ENDED.exec(right) || (OF_IT.test(left) && TOLD.exec(right))),
      goes = !gone && GOES.exec(right),
      later = goes && LATER.exec(right),
      over = by || later || (gone && !(/guilty/i.test(gone[0]) && pleaded(open))),
      /* A motion can be pending too. */
      stays =
        goes &&
        !(
          /(?:pending|open|set|listed|scheduled)$/i.test(goes[0]) &&
          /\b(?:motion|petition|request|withdrawal|dismissal)\b/i.test(open)
        ),
      parts = m[0].split(new RegExp(`(?=\\b${WHAT}\\s+${NO})`, 'i'));
    from = by ? next : end + (later ? later.index + later[0].length : (gone || goes)?.[0].length || 0);
    if (ends && REFUSED.test(right) && !/\b(?:appeal|objection|opposition)\b/i.test(open)) return;
    /* How many parts of the list belong to what stands before it. “The plea to count 1 is withdrawn” ends no count. */
    const its = place || prior?.by || /\b(?:guilty|ple\w+)\s+\S+\s+$/i.test(left);
    let k = ends || prior?.by || KEEPS.test(left) ? parts.length : 0;
    if (k && (over || stays)) k = k > 1 ? parted(parts, right, !!over) : over && !its ? 0 : 1;
    const [front, back] = [parts.slice(0, k), parts.slice(k)].map(l => numbersOn(l.join('')));
    if (prior?.by) put(prior.numbers, front);
    else if (ends) put(front, place ? prior?.numbers : undefined);
    if (over) put(back);
    prior = { end, by, ends: back.length ? over : ends, numbers: back.length ? back : front };
  });
  kept.forEach(n => out.delete(n));
  return out;
}
export const saysOfCounts = s => endedIn(s).size > 0;
/* No sentence ends with these. */
const UNFINISHED =
    /(?:[,&]|\b(?:and|or|but|except|than|by|with|to|through|on|of|at|as|for|the|an?|new|both|is|are|was|were|be|hereby|withdraw(?:s|ing)?|withdrew|dismiss(?:es|ing)?|delet(?:es?|ing)|strik(?:es?|ing)|replaces?|supersedes?|nolle))$/i,
  /* A line can end behind the number of a count, or within the name of its offense: “… withdraws Count 1, Simple” and “Assault, and Count 2.” In a list of counts with their outcomes that of the last one can stand in the next line. */
  TOLD_OF = new RegExp(`${VERB}[^,;.|]{0,40}[,;.|]\\s*(?:[Aa][Nn][Dd]\\s+)?$`),
  goesOn = (above, line) => {
    if (above.search(ONE) < 0) return false;
    const parts = above.split(ONE),
      tail = parts.at(-1),
      both = `${tail} ${line}`,
      name = NAMED.exec(both)?.[0] || '',
      more = name.length - tail.length - 1;
    if (TOLD_OF.test(parts.at(-2)) && name.length >= tail.length && OUTCOME.test(both.slice(name.length).trim()))
      return true;
    return line.search(ONE) > 0 ? !tail || more >= 0 : more > 0 && (/[,)]\s*$/.test(name) || both[name.length] === ',');
  };
/* What the lines of a page say of counts by their numbers. lines: from top to bottom. → [{ numbers, by: { a number: the one that took its place }, old: they are numbers from before, first: those of the complaint, text: the words of the page }] */
export function sayingsIn(lines) {
  const whole = [];
  /* A sentence can go on in the next line, also where that one begins with “Count 2” or a number alone. A wide gap parts two columns. */
  for (const line of lines.map(t => flat(String(t ?? '').replace(/(\S)\s{3,}(?=\S)/g, '$1 | ')))) {
    const above = whole.at(-1);
    if (
      above &&
      ((/^[a-z(]/.test(line) && !/[.;:]$/.test(above)) ||
        UNFINISHED.test(above) ||
        goesOn(above, line) ||
        (/\bcounts?$/i.test(above) && /^\d{1,3}\b(?!\s*\|)/.test(line)))
    )
      whole.push(`${whole.pop()} ${line}`);
    else whole.push(line);
  }
  return whole
    .map(line => [line, endedIn(line)])
    .filter(([, ended]) => ended.size)
    .map(([line, ended]) => {
      const parts = line.match(/[^.;]+[.;]*/g);
      return {
        numbers: [...ended.keys()],
        by: Object.fromEntries([...ended].filter(([, now]) => now)),
        ...(/\b(?:former|original|old|prior)\s+(?:count|charge|offense)/i.test(line) && { old: true }),
        ...(/\bof\s+the\s+(?:\w+\s+){0,2}complaint\b/i.test(line) && { first: true }),
        text: flat(
          parts
            .slice(Math.max(0, parts.findIndex(saysOfCounts)))
            .join('')
            .replaceAll('|', ' '),
        )
          .slice(0, 240)
          .replace(/[\s.;,]+$/, ''),
      };
    });
}
/* A line that takes a paper, or what it says, back or changes it. It is read beside what the page says of an outcome. */
const UNDOES =
    /\b(?:void(?:ed)?|disregard(?:ed)?|supersed(?:ed?|es|ing)|amend(?:ed|ment|s)|revoked|rescinded|reinstated|set aside)\b/i,
  /* “Bail Revoked” and “the Act of 1972, as amended” take back no paper. */
  OF_ELSE = /\b(?:bail|bond|probation|parole|licen[sc]e|privileges?|supervision|sentence)\b/i,
  OF_LAW = /\b(?:as|last)\s+amended\b|\b(?:first|second|\w+th)\s+amendment\b/gi;
export const undoingIn = lines =>
  [
    ...new Set(
      lines
        .flatMap(t => String(t ?? '').split(/\s{3,}/))
        .filter(t => UNDOES.test(t.replace(OF_LAW, '')) && !OF_ELSE.test(t) && !saysOfCounts(t))
        .map(t => flat(t).slice(0, 160)),
    ),
  ].slice(0, 3);
