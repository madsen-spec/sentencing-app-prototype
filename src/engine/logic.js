/* Sentencing grid — lookup logic (no DOM).
 * Every rule here is taken from 204 Pa. Code ch. 303a (8th Edition, errata through 6/12/2025).
 * The same file runs in the page and in the Node tests.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SGLogic = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------------- text helpers ---------------- */
  var DASHES = /[‐-―−]/g;
  function normalize(s) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(DASHES, '-')
      .replace(/[‘’“”"']/g, '')
      .replace(/\s+/g, ' ').trim();
  }
  function words(s) {
    return normalize(s).replace(/§/g, ' ').split(/[^a-z0-9]+/).filter(Boolean);
  }
  var STOP = { of: 1, the: 1, an: 1, and: 1, or: 1, to: 1, in: 1, 'for': 1, by: 1, on: 1, at: 1, is: 1,
    charge: 1, charged: 1, charges: 1, offense: 1, offence: 1, crime: 1, pa: 1, pennsylvania: 1, my: 1, i: 1, was: 1, with: 1, w: 1,
    commit: 1, committing: 1, a: 1, crimes: 1, over: 1, than: 1, more: 1, less: 1, above: 1, below: 1, about: 1,
    someone: 1, somebody: 1, got: 1, caught: 1, arrested: 1, accused: 1, been: 1, being: 1, having: 1, had: 1, me: 1, him: 1, her: 1, his: 1, their: 1 };
  // Words that only reach the listing through a synonym; they do not count as the visitor's own words in ranking.
  var NOCOVER = { stole: 1, steal: 1, stealing: 1, steals: 1 };

  /* ---------------- grades ---------------- */
  function gradeOf(cls) {
    var c = normalize(cls).replace(/\^\d+/g, '').replace(/\s+/g, '');
    var m = c.match(/^(f|m)(-[123])?/);
    if (/^murder/.test(c)) return 'murder';
    if (!m) return '';
    return m[1] + (m[2] || '');
  }

  /* ---------------- citations ---------------- */
  function citeParts(cite) {
    var m = String(cite).match(/^(\d+)\s+(Pa\.C\.S\.|P\.S\.)\s*§§?\s*(.*)$/);
    if (!m) return { title: '', key: normalize(cite).replace(/\s+/g, '') };
    var key = m[3].replace(/\s+inchoate$/i, '').replace(/\s+/g, '').toLowerCase().replace(DASHES, '-');
    return { title: m[1], key: key };
  }
  var ROMAN = /^(i|ii|iii|iv|v|vi|vii|viii|ix|x|xi|xii)$/;
  /* Read a citation typed by a visitor. Returns {title, key} or null. Leftover words are returned in rest. */
  function parseCitation(q) {
    var s = normalize(q).replace(/([a-z0-9)])\*+(?=\s|$)/g, '$1')
      .replace(/§+/g, ' ')
      .replace(/\bpa\.?\s*c\.?\s*s\.?\s*a?\.?(?=\s|\d|$)/g, ' ')
      .replace(/\bp\.\s*s\.?(?=\s|\d|$)/g, ' ')
      .replace(/\b(section|sect|sec)\b\.?\s*/g, ' ')
      .replace(/\b(\d{1,2})-(\d{3,4})\b/g, '$1 $2') // the Commission's "75-3802" form
      .replace(/\s+/g, ' ').trim();
    var m = s.match(/(?:^|\s)(?:(\d{1,2})\s+)?((?:780-)?\d{3,4}(?:\.\d+)?)(?!\d)/);
    if (!m) return null;
    var title = m[1] || '';
    var base = m[2];
    // Subsections follow the section: "(a)(1)", "a 1 ii", "a1", "(c)". Stop at the first word that is not
    // a subsection mark, so "2nd", "third", "refusal" or "offense" stay search words.
    var tail = s.slice(m.index + m[0].length);
    var parts = [], pos = 0, mm;
    var subRun = /^(?:[a-z]|[ivx]+|\d{1,3}(?:\.\d+)?)$/;
    while (pos < tail.length) {
      var rest0 = tail.slice(pos);
      if ((mm = rest0.match(/^\s*\(([a-z0-9.]{1,6})\)/))) {
        parts.push(mm[1]); pos += mm[0].length; continue;
      }
      if ((mm = rest0.match(/^\s*([a-z0-9.]+)(?=\s|\(|$)/))) {
        var word = mm[1];
        var runs = word.match(/[a-z]+|\d+(?:\.\d+)?/g) || [];
        if (/^\d+(st|nd|rd|th)$/.test(word) || /^[fm]-?[123]$/.test(word) || !runs.length || !runs.every(function (r) { return subRun.test(r) || ROMAN.test(r); })) break;
        runs.forEach(function (r) { parts.push(r); });
        pos += mm[0].length; continue;
      }
      break;
    }
    var before = s.slice(0, m.index).trim();
    var after = tail.slice(pos).trim();
    var rest = [before, after].filter(Boolean).join(' ');
    return { title: title, base: base, key: base + parts.map(function (p) { return '(' + p + ')'; }).join(''), rest: rest };
  }
  function keyMatches(entryKey, qKey) {
    if (entryKey.indexOf(qKey) !== 0) return false;
    var next = entryKey.charAt(qKey.length);
    return next === '' || next === '(' || next === '*';
  }

  /* ---------------- search synonyms (draft list) ---------------- */
  var ALIASES = [
    [/\b(dwi|drunk driving|driving drunk|drinking and driving|driving under the influence|driving while intoxicated)\b/, 'dui'],
    [/\bshoplift(ing|ed)?\b/, 'retail theft'],
    [/\b(?:md)?pwi(?:m?d)?\b|\bpwitd\b/, 'possession with intent to deliver'],
    [/\b(drug dealing|dealing drugs|selling drugs|drug delivery)\b/, 'possession with intent to deliver'],
    [/\b(weed|pot|cannabis|thc)\b/, 'marijuana'],
    [/\b(crack|coke)\b/, 'cocaine'],
    [/\bmeth\b/, 'methamphetamine'],
    [/\bagg(ravated)? assault\b/, 'aggravated assault'],
    [/\bagg assault\b/, 'aggravated assault'],
    [/\breap\b/, 'recklessly endangering another person'],
    [/\brsp\b/, 'receiving stolen property'],
    [/\bpic\b/, 'possessing instruments of crime'],
    [/\b(gun|guns|handgun|pistol|rifle)\b/, 'firearms'],
    [/\b(carrying without a license|carry without a license|no license to carry|carrying a firearm without a license)\b/, 'carried w/o license'],
    [/\b(felon in possession|person not to possess|persons not to possess)\b/, 'persons not to possess'],
    [/\b(dus|driving while suspended|driving under suspension|driving on a suspended license|suspended license)\b/, 'suspended'],
    [/\b(hit and run|leaving the scene)\b/, 'accident involving'],
    [/\b(fleeing|eluding|fleeing and eluding)\b/, 'fleeing or eluding'],
    [/\bjoyriding\b/, 'unauthorized use'],
    [/\b(child pornography|child porn|csam)\b/, 'sexual abuse of children'],
    [/\bewoc\b/, 'endangering welfare of children'],
    [/\binvoluntary deviate sexual intercourse\b/, 'idsi'],
    [/\b(choking|choke)\b/, 'strangulation'],
    [/\bcredit card( fraud)?\b/, 'access device'],
    [/\b(check fraud|bounced check|bad checks)\b/, 'bad check'],
    [/\bvandalism\b/, 'criminal mischief'],
    [/\bcarjacking\b/, 'robbery of motor vehicle'],
    [/\b(fake id|false id)\b/, 'false identification'],
    [/\b(tampering with evidence|evidence tampering)\b/, 'tampering w/physical evidence'],
    [/\bwitness intimidation\b/, 'intimidation of witness'],
    [/\bvehicular homicide\b/, 'homicide by vehicle'],
    [/\bterroristic threat\b/, 'terroristic threats'],
    [/\bthreats\b/, 'terroristic threats'],
    [/\bsimple possession of marijuana\b/, 'small amt. of marijuana'],
    [/\bparaphernalia\b/, 'possession drug paraphernalia'],
    [/\bgraffiti\b/, 'graffiti'],
    [/\bburglary\b/, 'burglary'],
    [/\bboating under the influence\b|\bbui\b/, 'watercraft under influence'],
    [/\brefus(al|e|ed|ing)?\b/, 'refused'],
    [/\b(attempted|attempting|attempts)\b/, 'attempt'],
    [/\b(after|following)\s+(ard|accelerated rehabilitative disposition|diversion)\b/, 'following diversion'],
    [/\bard\b/, 'diversion'],
    [/\b(conspired|conspiring|conspire)\b/, 'conspir'],
    [/\b(solicited|soliciting)\b/, 'solicit'],
    [/\bcrash\b/, 'accident'],
    [/\b(child|children|kid|kids|minor) in (the )?(car|vehicle)\b/, 'minor occupant'],
    [/\b(drugged driving|dui drugs|drug dui)\b/, 'dui controlled substances'],
    [/\b(stole|steal|stealing|steals|stolen)\s+(a\s+|an\s+|my\s+|the\s+|his\s+|her\s+)?(car|auto|automobile|vehicle|truck|motorcycle)\b|\b(car|auto|automobile|vehicle|motorcycle)\s+theft\b|\bgrand theft auto\b/, 'theft motorized vehicle'],
    [/\b(stole|steal|stealing|steals)\b/, 'theft'],
    [/\bembezzl\w*/, 'theft by failure'],
    [/\bbreaking and entering\b|\bb\s*&\s*e\b/, 'burglary'],
    [/\breckless endangerment\b/, 'recklessly endangering another person'],
    [/\b(police officer|police officers|officer|officers|cop|cops|state trooper|trooper)\b/, 'law enforcement officer'],
    [/\b(police officer|police officers|officer|officers|cop|cops|state trooper|trooper)\b/, 'police'],
    [/\b(human trafficking|sex trafficking|labor trafficking)\b/, 'trafficking in individuals'],
    [/\b(prescription fraud|doctor shopping|fraudulent prescription|forged prescription)\b/, 'acquisition of controlled substance'],
    [/\b(solicitation of (a )?prostitutes?|soliciting (a )?prostitutes?|solicit(ing)? prostitution|solicitation of prostitution|patronizing a prostitute)\b/, 'patronizing prostitutes'],
    [/\b(bail jumping|jumping bail|skipping bail|skipped bail|failure to appear|failing to appear|fta)\b/, 'default in required appearance'],
    [/\b(revenge porn\w*|intimate images?|nude photos?|nudes)\b/, 'dissemination of intimate image'],
    [/\bsexting\b/, 'transmission sexually explicit image'],
    [/\b(child endangerment|endangering (a |the )?child(ren)?)\b/, 'endangering welfare of children'],
    [/\b(witness tampering|tampering with (a )?witness(es)?)\b/, 'intimidation of witness'],
    [/\b(fake id|false id)\b/, 'false id card'],
    [/\b(dog|cock|animal)\s*fight(ing|s)?\b/, 'animal fighting'],
    [/\bunauthorized use of (an? )?(motor vehicle|car|vehicle|automobile)\b/, 'unauthorized use of auto'],
    [/\bstraw (purchase\w*|purchas\w*|buyer|buy\w*)\b/, 'sale/transfer materially false'],
    [/\bgrams?\b/, 'g'],
    [/\b(dealing|dealer|dealers|deals|deal)\b/, 'intent to deliver'],
    [/\b(possession of|possessing|possess)\s+(marijuana|weed|pot|cannabis)\b|\b(marijuana|weed|pot|cannabis)\s+possession\b/, 'small amt. of marijuana'],
    [/\b(possession of|possessing|possess)\s+(marijuana|weed|pot|cannabis|cocaine|crack|heroin|fentanyl|meth\w*|pills|drugs|narcotics|a controlled substance|controlled substances?)\b|\b(marijuana|weed|pot|cannabis|cocaine|crack|heroin|fentanyl|meth\w*|drug)\s+possession\b|\bpossession of drugs\b/, 'simple possession'],
    [/\b(carr(y|ying|ied)|concealed carry)\b.*\b(without|w\/o|no)\b.*\blicen[sc]e\b|\bunlicensed carry\b|\bcarrying (a |an )?(concealed )?(gun|firearm|pistol|handgun|weapon)\b/, 'carried w/o license']
  ];

  /* Topics the matrix does not cover, or that need a note (all from the guideline text). */
  var TOPICS = [
    { re: /\b(pfa|protection from abuse|protective order|restraining order)\b/, id: 'pfa' },
    { re: /\b(contempt|icc)\b/, id: 'contempt' },
    { re: /\b(ard|accelerated rehabilitative)\b/, id: 'ard' },
    { re: /\b(probation violation|violation of probation|probation revocation|vop|gagnon)\b/, id: 'vop' },
    { re: /\b(parole violation|parole revocation|violation of parole)\b/, id: 'parole' },
    { re: /\b(speeding|careless driving|reckless driving|driving without (a )?licen[sc]e|unlicensed driving|no driver'?s licen[sc]e|traffic ticket|summary offense|summary|public drunkenness|public intoxication|drunk in public|publicly drunk|(?:no|without|expired|lapsed) (?:car )?(?:insurance|registration|inspection)|expired (?:tags?|sticker)|red light|stop sign|texting while driving|tailgating|driving with no licen[sc]e|underage drinking|minor in possession|open container|non-traffic citation)\b/, id: 'summary' },
    { re: /^(?!.*\b(?:dui|dwi|drunk|drinking|high|stoned)\b).*\b(?:hit|hitting|struck|scraped|sideswiped|bumped|damaged)\b.*\bparked\b|^unattended (?:car|vehicle)s?$/, id: 'summary' },
    { re: /\b(attempt|attempted|conspiracy|conspire|conspired|solicitation|solicit|solicited|inchoate)\b/, id: 'inchoate' },
    { re: /\b(domestic|dv)\b/, id: 'domestic' }
  ];
  var OUTSIDE = { pfa: 1, contempt: 1, ard: 1, vop: 1, parole: 1, summary: 1 };
  function topicsFor(q) {
    var n = normalize(q), out = [];
    TOPICS.forEach(function (t) { if (t.re.test(n) && out.indexOf(t.id) < 0) out.push(t.id); });
    // 18 Pa.C.S. §§ 5505 and 6308 are summary offenses only, so a search by number gets the same notice as their names.
    var cited = parseCitation(n);
    if (cited && (!cited.title || cited.title === '18') && /^(?:5505|6308)$/.test(cited.base) && out.indexOf('summary') < 0) out.push('summary');
    // Section 1543 is a summary offense until a third (b)(1) or a second (b)(1.1) violation: 75 Pa.C.S. § 1543.
    if (cited && (!cited.title || cited.title === '75') && cited.base === '1543') out.push('dus');
    return out;
  }

  /* Search-only expansions of abbreviations the Commission uses in descriptions (display text is never changed). */
  var ABBREV = [
    [/w\/o\b/gi, 'without'], [/\bw\//gi, 'with '], [/\bsubsq\b/gi, 'subsequent'], [/\boff\)/gi, 'offense)'],
    [/\bsbi\b/gi, 'serious bodily injury'], [/\bbi\b/gi, 'bodily injury'], [/\bsusp\./gi, 'suspended'], [/\blic\./gi, 'license'],
    [/\bsched\b/gi, 'schedule'], [/\boper\./gi, 'operate'], [/\bamt\./gi, 'amount'], [/\bagg\./gi, 'aggravated'],
    [/\bsubst\./gi, 'substance'], [/\bprev\./gi, 'previous'], [/\bidsi\b/gi, 'involuntary deviate sexual intercourse'],
    [/\bghb\b/gi, 'gamma hydroxybutyric'], [/\bbac\b/gi, 'blood alcohol'], [/\bmisd\./gi, 'misdemeanor'], [/\bassn\b/gi, 'association']
  ];
  function expandAbbrev(desc) {
    var add = [];
    ABBREV.forEach(function (a) { if (a[0].test(desc)) add.push(desc.replace(a[0], ' ' + a[1] + ' ')); a[0].lastIndex = 0; });
    return add.join(' ');
  }
  var NUMWORDS = [[/\bfirst\b/g, '1st'], [/\bsecond\b/g, '2nd'], [/\bthird\b/g, '3rd'], [/\bfourth\b/g, '4th'], [/\bfifth\b/g, '5th']];
  function queryWords(q) {
    var n = normalize(q).replace(/(\d),(?=\d{3}\b)/g, '$1');
    NUMWORDS.forEach(function (x) { n = n.replace(x[0], x[1]); });
    // street names that only ever mean one listed drug
    n = n.replace(/\b(weed|pot|cannabis|thc)\b/g, 'marijuana').replace(/\b(crack|coke)\b/g, 'cocaine');
    return n;
  }

  /* Search-only charging-paper expansions. Display descriptions remain the source text. */
  var QUERY_ABBREV = [
    [/\bmdse\b/g, 'merchandise'], [/\bunlaw\b/g, 'unlawful'], [/\bprop\b/g, 'property'],
    [/\bcontr\s+subst\b/g, 'controlled substance'], [/\bparaph\b/g, 'paraphernalia'],
    [/\bgen\s+imp\b/g, 'general impairment'], [/\boff\b/g, 'offense'],
    [/\bposs\b/g, 'possession']
  ];
  // Made-up docket forms.
  var CHARGE_PHRASES = {
    'firearms not to be carried w o license': 'firearms carried without license',
    'dui gen imp inc of driving safely 1st off': 'dui general impairment incapable safe driving 1st',
    'use poss of drug paraph': 'possession drug paraphernalia',
    'disorderly conduct engage in fighting': 'disorderly conduct threatening behavior',
    'resisting arrest other law enforcement': 'resisting arrest',
    'int poss contr subst by per not reg': 'simple possession',
    'criminal trespass enter structure': 'criminal trespass',
    'poss instrument of crime with intent': 'possessing instruments of crime',
    'fleeing or attempting to elude officer': 'fleeing or eluding police',
    'driving while operating privilege suspended dui related': 'suspended dui',
    'poss of firearm prohibited': 'persons not to possess',
    'make repairs sell etc offens weap': 'prohibited offensive weapons'
  };
  function expandQuery(q) {
    var n = queryWords(q), phrase = CHARGE_PHRASES[words(n).join(' ')];
    if (phrase) return phrase;
    QUERY_ABBREV.forEach(function (x) { n = n.replace(x[0], x[1]); });
    return n;
  }
  // Synonym words form part of the searchable index, not the printed description.
  // Their frequency is the number of source lines reached by the indexed synonym.
  var SPELLING_SYNONYMS = [
    ['shoplifting', 'retail theft'], ['vehicular', 'homicide by vehicle']
  ];
  function spellingIndex(index) {
    var frequency = Object.create(null);
    index.list.forEach(function (e) {
      if (e.removed) return;
      var seen = Object.create(null);
      e.descWords.concat(e.otherWords).forEach(function (w) {
        if (/^[a-z]{4,}$/.test(w) && !seen[w]) { seen[w] = true; frequency[w] = (frequency[w] || 0) + 1; }
      });
    });
    SPELLING_SYNONYMS.forEach(function (x) {
      frequency[x[0]] = keywordSearch(index, x[1]).filter(function (r) { return r.all; }).length;
    });
    index.wordFrequency = frequency;
    index.spellingWords = Object.keys(frequency).filter(function (w) { return frequency[w] > 0; }).sort();
  }
  // Optimal-string-alignment edit distance: a swap of neighboring letters costs one edit.
  function editDistance(a, b, limit) {
    if (Math.abs(a.length - b.length) > limit) return limit + 1;
    var prev2 = null, prev = [], curr, i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      curr = [i];
      for (j = 1; j <= b.length; j++) {
        curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) curr[j] = Math.min(curr[j], prev2[j - 2] + 1);
      }
      prev2 = prev; prev = curr;
    }
    return prev[b.length];
  }
  function correctQuery(index, query) {
    var original = String(query || ''), n = normalize(original);
    if (!n || parseCitation(n) || topicsFor(n).some(function (t) { return OUTSIDE[t]; })) return null;
    var protectedWords = Object.create(null), typedGrade = gradeFilterFrom(n);
    if (typedGrade) words(typedGrade.text).forEach(function (w) { protectedWords[w] = true; });
    ALIASES.forEach(function (a) {
      var match = n.match(a[0]);
      if (match) words(match[0]).forEach(function (w) { protectedWords[w] = true; });
    });
    QUERY_ABBREV.forEach(function (a) {
      var match = n.match(a[0]);
      if (match) words(match[0]).forEach(function (w) { protectedWords[w] = true; });
    });
    if (CHARGE_PHRASES[words(n).join(' ')] || first(NAMED, n) || drugAct(n)) return null;
    var replacements = [], done = Object.create(null);
    words(n).forEach(function (tok) {
      if (done[tok] || tok.length < 4 || !/^[a-z]+$/.test(tok) || STOP[tok] || ORDINARY[tok] || protectedWords[tok]) return;
      done[tok] = true;
      var stems = stemsOf(tok);
      var matches = index.spellingWords.some(function (w) {
        return w === tok || w.indexOf(tok) === 0 || stems.some(function (st) { return w.indexOf(st) === 0; });
      });
      if (matches) return;
      var limit = tok.length <= 7 ? 1 : 2, best = null, distance = limit + 1, frequency = -1;
      index.spellingWords.forEach(function (w) {
        if (Math.abs(w.length - tok.length) > limit) return;
        var d = editDistance(tok, w, limit), f = index.wordFrequency[w];
        if (d <= limit && (d < distance || (d === distance && f > frequency))) { best = w; distance = d; frequency = f; }
      });
      if (best) replacements.push({ from: tok, to: best });
    });
    if (!replacements.length) return null;
    var corrected = original;
    replacements.forEach(function (r) { corrected = corrected.replace(new RegExp('\\b' + r.from + '\\b', 'gi'), r.to); });
    return { typed: original, corrected: corrected, words: replacements };
  }

  /* ---------- names the listing does not print ----------
   * Everyday words, lawyers' shorthand and docket labels, each pointing to the statutes it usually means, in that order.
   * Search only: a pointer never changes a listed description, grade or score. Words left over narrow the lines when a line has them.
   * '18:2701' is title and section; '~word' keeps only the lines that print that word. An empty list means the listing has no such line. */
  var DRUGS = '(?:oxycodone|oxycontin|oxys?|percocets?|percs?|vicodin|hydrocodone|norco|morphine|dilaudid|hydromorphone|opioids?|opiates?|xanax|alprazolam|klonopin|clonazepam|valium|diazepam|ativan|lorazepam|benzos?|adderall|amphetamines?|ritalin|vyvanse|suboxone|subutex|buprenorphine|methadone|tramadol|ketamine|lsd|shrooms|mushrooms|psilocybin|steroids|xylazine|tranq|pills)';
  var SOLD = '(?:sell\\w*|sold|deal\\w*|deliver\\w*|traffick\\w*|distribut\\w*|(?:md)?pwi(?:m?d)?|pwitd|with intent)';
  var A = '(?:a |an |the |my |his |her |their |someones |somebodys |neighbors )*';
  var WEED = '(?:weed|pot|cannabis|marijuana)';
  var HAD = '(?:possession of |possessing |possess |poss |having |had |caught with |some )*';
  var WHERE = '(?: (?:possession|in ' + A + '(?:car|vehicle|pocket|house|bag|purse|backpack)))?';
  var LOVED = '(?:wife|husband|girlfriend|boyfriend|partner|spouse|ex|fiancee?|roommate)';
  var NAMED = [
    // lawyers' shorthand
    ['\\bvufa\\b|\\buniform firearms act\\b', '18:6105 18:6106 18:6106.1 18:6107 18:6108 18:6110.1 18:6110.2 18:6111 18:6115 18:6117 18:6121 18:6122'],
    ['\\bpdp\\b', '35:780-113(a)(32)'], ['\\bcucf\\b', '18:7512'], ['\\buumv\\b', '18:3928'],
    // docket labels
    ['^manuf\\w* del\\w* or poss\\w* w(?:ith)? int\\w*', '35:780-113(a)(30)'],
    ['^access device is used', '18:4106(a)(1)(ii) 18:4106'],
    ['^poss\\w* (?:of )?(?:an? )?instruments? of (?:a )?crimes?\\b', '18:907'],
    ['^poss\\w* (?:of )?(?:a )?weapons?\\b', '18:907(b) 18:912 18:913 18:908 18:6105 18:6106'],
    ['^driv\\w* while oper\\w* priv\\w*', '75:1543', 'dus'],
    ['^dui controlled subst\\w* impaired ability', '75:3802(d)(2)'],
    ['^dui controlled subst\\w* sched\\w* (?:2|3|ii|iii)(?: or (?:3|iii))?\\b', '75:3802(d)(1)(ii)'],
    ['^harassment comm\\w* repeatedly in another', '18:2709(a)(7)'],
    ['^unlawful restraint serious bodily', '18:2902(a)(1)'],
    ['^agg\\w* assault attempts to cause or causes bi to', '18:2702(a)(3)'],
    // hurting or threatening someone
    ['\\bdomestic (?:violence|assault|battery|abuse|dispute|simple assault)\\b|^(?:domestic|dv)$|\\b(?:beat|beating|hit|hitting|punch\\w*|push\\w*|shov\\w*|slap\\w*|grabb?\\w*|kick\\w*)\\b.*\\b' + LOVED + '\\b', '18:2701 18:2718 18:2709 18:2706 18:2705', 'domestic'],
    ['\\bstrangl\\w*|\\bchoked\\b', '18:2718'],
    ['\\bsp[ia]t(?:s|ting)?\\b.*\\b(?:police|officers?|cops?|troopers?)\\b', '18:2702.1(a)(2) 18:2702(a)(3) 18:2709(a)(1)'],
    ['^(?!.*law enforcement).*\\b(?:hit|hitting|punch\\w*|kick\\w*|push\\w*|shov\\w*|struck|striking|bit|bite|biting|elbow\\w*|assault\\w*|attack\\w*|fight\\w*|fought)\\b.*\\b(?:police|cops?|troopers?|officers?)\\b', '18:2702(a)(3) 18:2702(a)(2) 18:2702(a)(6) 18:2702.1 18:5104'],
    ['\\b(?:run|ran|running) (?:away )?from ' + A + '(?:police|cops?|officers?|troopers?)\\b|\\bpolice chase\\b', '18:5104.2 75:3733 18:5126 18:5104'],
    ['\\bbomb (?:threats?|hoax|scare)\\b', '18:2706(a)(2) 18:2706(a)(3) 18:2715 18:4905'],
    ['^(?!.*mass destruction)(?:made |making |make )?(?:a |an |verbal |death )*threat(?:s|en|ened|ening)?(?: (?:to|against|someone|somebody|my|him|her|people|over)\\b.*)?$', '18:2706 18:2709(a)(4) 18:2709.1'],
    ['\\bthreaten\\w* (?:texts?|emails?|messages?|calls?|letters?|notes?)\\b', '18:2706 18:2709'],
    ['^(?:a |in |into |got |getting |bar |fist |street |school )*(?:fight|fights|fighting|fistfight|brawl)$', '18:5503(a)(1) 18:2701 18:2709(a)(1)'],
    ['\\broad rage\\b', '18:2705 18:2701 18:2706'],
    ['\\bstab(?:bed|bing)?\\b', '18:2702 18:2701(a)(2) 18:907'],
    ['^child abuse$|\\babus\\w* ' + A + '(?:child|children|kids?)\\b', '18:4304 18:2701 18:2702(a)(8) 18:2702(a)(9)'],
    ['^(?:elder|elderly|senior) abuse$|\\babus\\w* ' + A + '(?:elderly|senior)\\b', '18:2713.1 18:2713'],
    ['\\bcyber ?bull\\w*', '18:2709(a.1) 18:2709'],
    ['\\bharass\\w* (?:text\\w*|calls?|phone calls?|messages?|emails?)\\b|\\b(?:text\\w*|calls?|messages?|emails?) harass\\w*', '18:2709'],
    ['\\b(?:took|taking|keeping) my (?:own )?(?:kids?|child|children|son|daughter)\\b|\\bcustody interference\\b', '18:2904'],
    // guns
    ['\\b(?:point\\w*|brandish\\w*|waved|waving|pulled)\\b.*\\b(?:gun|firearm|pistol|handgun|rifle|knife|weapon)\\b', '18:2701(a)(3) 18:2705 18:2706 18:2702(a)(6)'],
    ['\\b(?:shot|shoot|shooting|fired|firing)\\b.*\\b(?:gun|shots?|firearm|pistol|rifle|at)\\b|^shooting$', '18:2705 18:2707.1 18:2702 18:2702.1'],
    ['\\bghost guns?\\b', '18:6106 18:6105'], ['\\bserial number\\b', '18:6110.2'], ['\\bbrass knuckles?\\b|\\bblack ?jacks?\\b|\\bsawed off\\b|\\bsilencers?\\b', '18:908'],
    ['\\bconceal\\w* (?:carry\\w*|gun|firearm|weapon)\\b|\\b(?:gun|firearm|pistol|handgun) in (?:my |the |a )?(?:car|vehicle|truck|glove ?box|purse|waistband)\\b', '18:6106 18:6108'],
    ['\\b(?:guns?|firearms?|knife|knives|weapons?) (?:at|in|to|on) ' + A + 'schools?\\b', '18:912'],
    ['\\b(?:lied|lying|lie|false statements?)\\b.*\\b(?:gun|firearm|pistol|handgun|background check)\\b|\\b4473\\b', '18:6111(g)(4) 18:4904(b)'],
    // lying
    ['\\b(?:lied|lying|lie) on ' + A + '(?:form|application)\\b', '18:4904 18:6111(g)(4)'],
    ['\\b(?:lied|lying|lie|false (?:statements?|information|reports?|name)) to ' + A + '(?:police|cops?|officers?|troopers?)\\b|\\bfalse police reports?\\b|\\bfalse name\\b', '18:4906 18:4914 18:4904'],
    ['\\b(?:gave|giving|give|used|using) .*\\b(?:fake|false|wrong) names?\\b', '18:4914 18:4906'],
    ['\\b(?:hid|hide|hiding|destroy\\w*|flush\\w*) ' + A + '(?:evidence|drugs)\\b', '18:4910 18:5105'],
    ['\\b(?:help\\w*|hid|hiding|harbor\\w*) ' + A + '(?:fugitive|suspect|wanted)\\b', '18:5105'],
    ['\\b(?:miss\\w*|skipp\\w*|didnt go to|did not go to) ' + A + '(?:court|hearing|trial)\\b', '18:5124'],
    ['\\bswatt(?:ing|ed)\\b|\\b(?:fake|false|prank) 911\\b|\\b911 hang ?ups?\\b', '18:4905 18:4906'],
    ['\\bimpersonat\\w* ' + A + '(?:police|officer|cop|trooper)\\b.*', '18:4912'],
    ['^obstruct(?:ion|ing|ed)?(?: of justice| justice)?$', '18:5101 18:4958 18:3016'],
    // taking or damaging property
    ['\\bpick ?pocket\\w*|\\bpurse snatch\\w*', '18:3921 18:3701(a)(1)(v)'],
    ['\\bporch pirate?\\w*|\\b(?:stole|steal\\w*|took|taking|theft of)\\b.*\\b(?:packages?|mail)\\b|\\bmail theft\\b', '18:3936 18:3921'],
    ['\\b(?:stole|steal\\w*|took|taking|skimm\\w*|theft)\\b.*\\b(?:work|job|employer|register|boss)\\b|\\bembezzl\\w*|\\bemployee theft\\b', '18:3927 18:3921'],
    ['\\b(?:stole|steal\\w*|took|taking|theft)\\b.*\\b(?:stores?|walmart|target|mall|shop)\\b|\\b(?:switch\\w*|chang\\w*) .*\\b(?:tags?|prices?)\\b|\\bself ?checkout\\b', '18:3929 18:3921'],
    ['\\b(?:debit|credit|gift|bank) cards?\\b', '18:4106'],
    ['\\b(?:broke|break|breaking|broken|got) in(?:to)? ' + A + '(?:cars?|vehicles?|trucks?|autos?|van)\\b|\\bcar break ?ins?\\b|\\btheft from ' + A + '(?:car|vehicle|auto)\\b', '18:3934 18:3304 18:3921'],
    ['\\bhome invasion\\b|\\b(?:broke|break|breaking|broken) in(?:to)?(?: ' + A + '(?:house|home|apartment|building|store|business|garage|shed|residence|school|church|trailer|room))?$', '18:3502 18:3503(a)'],
    ['\\b(?:broke|broken|smash\\w*|punched|kicked) (?:in )?' + A + '(?:windows?|doors?|windshield|tv|television|phone|wall|mirror|headlight)\\b|\\bkey(?:ed|ing) ' + A + '(?:car|truck|vehicle)\\b|\\bslash\\w* ' + A + 'tires?\\b|\\bdamag\\w* ' + A + '(?:car|truck|house|property)\\b|\\bproperty damage\\b', '18:3304'],
    ['\\brobb(?:ed|ing) ' + A + '(?:store|bank|person|man|woman|someone|somebody|people|guy)\\b|\\b(?:bank|store|armed|gas station) robbery\\b|\\bmugg(?:ed|ing)\\b|\\bhold ?up\\b|\\bstick ?up\\b', '18:3701'],
    ['\\bdine and dash\\b|\\b(?:ran|run|running|skipp\\w*|walk\\w*) (?:out )?on ' + A + '(?:bill|tab|check|fare)\\b', '18:3926'],
    ['\\b(?:fake|counterfeit)\\b.*\\b(?:money|bills?|currency|cash)\\b', '18:4101'],
    ['\\bjoy ?rid(?:e|es|ing)\\b', '18:3928'],
    ['\\b(?:snap|food stamps?|ebt)\\b', '18:7313 18:7314'],
    ['\\b(?:welfare|unemployment|public assistance|medicaid|social security) fraud\\b', ''],
    // drugs
    ['\\b' + SOLD + '\\b.*\\b' + DRUGS + '\\b|\\b' + DRUGS + '\\b.*\\b' + SOLD + '\\b', '35:780-113(a)(30)', 'drug'],
    ['\\b(?:fake|forged?|forging|altered|phony|stolen) (?:a )?(?:prescriptions?|scripts?|rx)\\b', '35:780-113(a)(12)'],
    ['\\b' + DRUGS + '\\b', '35:780-113(a)(16)', 'drug'],
    ['\\bhash(?:ish)?\\b', '35:780-113(a)(31) 35:780-113(a)(16)'],
    ['\\b(?:edibles?|vapes?|vaping|wax|dabs?)\\b', '35:780-113(a)(31) 35:780-113(a)(16)', 'drug'],
    ['\\bgrow\\w*\\b.*\\b(?:' + WEED + '|plants?)\\b|\\bgrow (?:house|op|operation)\\b|\\b' + WEED + ' (?:plants?|grow)\\b', '35:780-113(a)(30)~plants'],
    ['\\b' + SOLD + ' (?:of |to |' + A + '|some )*' + WEED + '\\b', '35:780-113(a)(30)~marijuana 35:780-113(a)(31)'],
    ['^' + HAD + '(?:' + WEED + '|thc)' + WHERE + '$', '35:780-113(a)(31) 35:780-113(a)(16) 35:780-113(a)(30)~marijuana'],
    ['\\b(?:sold|sell|selling|dealt|dealing) .*\\b(?:cocaine|crack|coke)\\b', '35:780-113(a)(30)~cocaine'], ['\\b(?:sold|sell|selling|dealt|dealing) .*\\bheroin\\b', '35:780-113(a)(30)~heroin'],
    ['\\b(?:sold|sell|selling|dealt|dealing) .*\\bmeth\\w*\\b', '35:780-113(a)(30)~methamphetamine'], ['\\b(?:sold|sell|selling|dealt|dealing) .*\\bfentanyl\\b', '35:780-113(a)(30)~fentanyl'],
    ['^' + HAD + 'heroin' + WHERE + '$', '35:780-113(a)(16) 35:780-113(a)(30)~heroin'],
    ['^' + HAD + '(?:cocaine|crack(?: cocaine)?|coke)' + WHERE + '$', '35:780-113(a)(16) 35:780-113(a)(30)~cocaine'],
    ['^' + HAD + '(?:crystal )?meth(?:amphetamine)?' + WHERE + '$', '35:780-113(a)(16) 35:780-113(a)(30)~methamphetamine'],
    ['^' + HAD + 'fentanyl' + WHERE + '$', '35:780-113(a)(16) 35:780-113(a)(30)~fentanyl'],
    ['^' + HAD + '(?:mdma|ecstasy|molly)' + WHERE + '$', '35:780-113(a)(16) 35:780-113(a)(30)~mdma'],
    ['^' + HAD + '(?:drugs?|narcotics)(?: charges?)?' + WHERE + '$', '35:780-113(a)(16) 35:780-113(a)(32) 35:780-113(a)(30)'],
    ['^(?!.*\\b(?:bombs?|hypodermic|assault)\\b).*\\b(?:bongs?|pipes?|bowls?|grinders?|needles?|syringes?)\\b', '35:780-113(a)(32)'],
    // sex offenses
    ['\\bstatutory rape\\b|\\bsex with ' + A + '(?:minor|child|teen\\w*|underage)\\b', '18:3122.1 18:3121(c) 18:3123(b) 18:6301'],
    ['\\b(?:minors?|child|children|kids?|teen\\w*)\\b.*\\bonline\\b|\\bonline\\b.*\\b(?:minors?|child|children|kids?|teen\\w*)\\b', '18:6318 18:7512'],
    ['\\bsen[dt]\\w* (?:nudes?|naked)\\b', '18:3131 18:6321 18:6312'],
 ['\\bgrop(?:e|ed|ing)\\b|\\b(?:unwanted|inappropriate\\w*) touch\\w*\\b|\\bmolest\\w*|\\btouch\\w* ' + A + '(?:child|minor|kid|girl|boy|student)\\b', '18:3126 18:3125'],
    ['\\bflash(?:er|ed|ing)\\b|\\bexpos(?:ed|ing) (?:my|him|her)self\\b|\\bpublic (?:sex|nudity)\\b', '18:3127 18:5901'],
    ['\\bpeeping\\b|\\bvoyeur\\w*', '18:7507.1 18:5506'],
    ['\\bfail\\w* to register\\b|\\bmegans law\\b|\\bsorna\\b|\\bsex offender\\b', '18:4915.1 18:4915.2'],
    // the rest
    ['\\b(?:kids?|child|children|baby)\\b.*\\b(?:alone|unattended|hot car)\\b|\\b(?:left|leaving) ' + A + '(?:kids?|child|children|baby)\\b', '18:4304'],
    ['^(?!.*(?:controlled|\\balc)).*\\bdui\\b.*\\b(?:' + WEED + '|thc|drugs?|pills|heroin|cocaine|meth|fentanyl)\\b|\\b(?:' + WEED + '|drugs?)\\b.*\\bdui\\b', '75:3802(d)'],
    ['\\b(?:underage|under 21|minor|teen\\w*) (?:dui|drunk driv\\w*)\\b|\\bdui (?:under 21|underage|minor)\\b', '75:3802(e)'],
    ['\\brefus\\w* (?:the |a |to take |to do )*(?:breath\\w*|blood|chemical)\\b', '75:3802(a)(1)~refused'],
    ['\\bhit ' + A + '(?:car|vehicle|truck|person|pedestrian|bike|bicycle)\\b', '75:3743 75:3742'],
    ['\\binsurance (?:scam|fraud)\\b', '18:4117'],
    ['\\bcorrupt\\w* (?:a |an |of )*minors?\\b', '18:6301 18:6318'],
    ['\\b(?:giv\\w*|gave|bought|buy\\w*|provid\\w*|serv\\w*|furnish\\w*|sell\\w*|sold) (?:alcohol|beer|liquor|drinks?) (?:to|for) (?:a |an )*(?:minors?|kids?|teens?|teenagers?|underage)\\b', '18:6310.1'],
    ['\\burinat\\w*|\\bpeeing\\b|\\bpublic urination\\b', '18:5503(a)(4) 18:5901'],
    ['\\bset(?:ting)? ' + A + 'fires?\\b|\\bstart\\w* ' + A + 'fire\\b|\\bburn(?:ed|ing|t)? (?:down )?' + A + '(?:house|car|building|home|barn|garage)\\b', '18:3301'],
    ['\\bthr(?:ew|ow|owing|own)\\b.*\\b(?:cars?|vehicle|road|roadway|highway|overpass|bus|truck)\\b', '18:2707'],
    ['\\b(?:cell ?)?phones? in(?:to)? ' + A + '(?:jail|prison)\\b', '18:5123(c.1) 18:5123(c.2)'],
    ['\\b(?:contraband|smuggl\\w*|drugs?|tobacco|weapons?) (?:in|into|to) ' + A + '(?:jail|prison)\\b', '18:5123 18:5122'],
    ['\\brefus\\w* to leave\\b|\\bwouldnt leave\\b|\\btold (?:me )?to leave\\b', '18:3503(b)'],
    ['\\byell\\w*\\b|\\b(?:cursing|swearing) at\\b', '18:5503'], ['\\bblock\\w* (?:the |a )?(?:traffic|road|street|highway)\\b', '18:5507 18:5503'],
    ['\\bsquatt\\w*\\b|\\b(?:empty|abandoned|vacant) (?:house|building|home|property)\\b', '18:3503'],
    ['\\binterfer\\w* with ' + A + '(?:police|officers?|arrest|investigation)\\b', '18:5101 18:5104'],
    ['\\b(?:escorts?|hookers?|prostitutes?)\\b', '18:5902'], ['\\bneglect\\w* ' + A + '(?:child|children|kids?|baby)\\b', '18:4304'],
    ['\\b(?:kill\\w*|hurt|abus\\w*|kick\\w*|neglect\\w*|starv\\w*|shot) ' + A + '(?:dogs?|cats?|animals?|pets?|puppy|horse)\\b', '18:5534 18:5533 18:5532'],
    ['\\blitter\\w*', '18:6501'], ['^manslaughter$', '18:2504 18:2503'], ['^(?:criminal )?solicitation$', '18:902'],
    ['\\bdui (?:homicide|death|manslaughter)\\b|\\bkill\\w* (?:someone |somebody )?(?:while )?(?:driving )?(?:drunk|dui)\\b', '75:3735 75:3732'],
    ['\\b(?:dui|drunk\\w*)\\b.*\\bboat\\w*\\b|\\bboat\\w* (?:dui|drunk)\\b', '30:5502'],
    ['\\bblew (?:a |over )\\b|\\bfail\\w* (?:the |a )?(?:breath\\w*|field sobriety|blood)\\b', '75:3802(a)(1) 75:3802(a)(2) 75:3802(b) 75:3802(c)'],
    ['\\b(?:drove|driv\\w*) (?:while )?(?:high|stoned)\\b', '75:3802(d)'],
    ['\\b(?:leav\\w*|left) (?:the scene of )?' + A + '(?:accident|crash|wreck)\\b|\\bleft the scene\\b', '75:3742 75:3743 75:3742.1'],
    ['\\bsuspended (?:drivers? )?licen[sc]e\\b|\\blicen[sc]e (?:was |is )?suspended\\b|\\bdriv\\w* (?:while |with |on )?(?:a |my )*suspended\\b|\\bdriving (?:under|after) (?:suspension|revocation)\\b|\\bdus\\b', '75:1543', 'dus'],
    ['^(?=.*\\b(?:drunk|drinking|intoxicated)\\b)(?=.*\\b(?:driv\\w*|drove|cars?|trucks?|vehicle|wheel|parked)\\b)', '75:3802']
  ].map(function (x) { return { re: new RegExp(x[0]), keys: x[1].split(' ').filter(Boolean), topic: x[2] || null }; });
  /* Used only when no line has every word typed: the likeliest charges for a verb or an object, shown as close matches. */
  var LIKELY = [
    [/\b(?:stole|steal\w*|stolen|theft|took)\b/, '18:3921 18:3925'],
    [/\b(?:hit|hitting|hurt|punch\w*|push\w*|shov\w*|slap\w*|kick\w*|beat|beating|bit|bite|biting|attack\w*|assault\w*)\b/, '18:2701 18:2709(a)(1) 18:2705'],
    [/\b(?:drunk|drinking|dui|dwi)\b.*\b(?:driv\w*|car|dui|dwi)\b|\bdui\b/, '75:3802'],
    [/\b(?:guns?|firearms?|pistol|handgun|rifle)\b/, '18:6105 18:6106'],
    [/\b(?:follow\w*|harass\w*|stalk\w*|text\w*|calling)\b/, '18:2709 18:2709.1'],
    [/\b(?:scam\w*|fraud\w*|con(?:ned|ning)?)\b/, '18:3922 18:4120 18:4106'],
    [/\b(?:weed|pot|cannabis|marijuana|joints?|blunts?)\b/, '35:780-113(a)(31) 35:780-113(a)(16)'],
    [/\b(?:drugs?|narcotics|heroin|cocaine|crack|meth|methamphetamine|fentanyl)\b/, '35:780-113(a)(16) 35:780-113(a)(30)'],
    [/\b(?:broke|broken|smash\w*|damag\w*|destroy\w*|spray ?paint\w*)\b/, '18:3304'],
    [/\btrespass\w*\b/, '18:3503'], [/\bweapons?|\bknife\b|\bknives\b/, '18:907 18:908']
  ].map(function (x) { return { re: x[0], keys: x[1].split(' '), topic: null }; });
  /* Ordinary words. The spelling helper leaves them as typed: without this list it turned "wife" into "wire" and "drinking" into "driving". */
  var ORDINARY = {};
  ('abstract accent according accuracy accurately acids acknowledge acre across actively activist activists adding adds adoption advise affected ages aimed aiming aims aired alan alcoholic alive allen anger apart apparent appeal appropriate approved areas arena arriving arts assess assessed assistant assuming athletic attention auction audit aunt award awhile bail bake baking ball band bang banner bare bark barn base bases bass batteries battle beach bear beast beating beds beef been beers behavioral behaviour bell bells bent beth bets bids bill bills bleeding bloody bloom boarding bobby bone boot border bore born boss bother bowl brain bread breathe bride bring bringing brings broadway brothers bullying bury buses butter cafe cage cake cakes calls calm came cape cards cared cares carl cars carson cart casey cash cast cats cave cease cell cells cent center certainly chan change changed changing charm charming charter chat cheek chen chick chicks chile chill chip choosing chose chuck clan clause clear clearing clicking clubs clue coaching coalition codes cole collective collector come commented comments commerce committee compassion competent composer concepts concerts concluded confession conflict conflicts congrats connected connecting connection conscious consensus consisted consists constant construct context continent contractor contractors contrast convenience convenient convention convince convinced cool cooling cooperation cope coral cord core corn correctly cost cracking crap creation creative creature critical crops cure currency currently curse curtain dale dame dancer dare dark darker date days deadline deaf dealt dean dear debts debut deck declined dedicated dedication deep deer defeated defendant defended defender defenders defending defensive delicate delicious dental deployed deployment depression depth designated destructive detail detailed detection detective dial died difference digging dimension directly director discusses disgusting disk distress district diversity diving division does dogs done doug downs drag drain dreaming dress drilling drinking driven drop dropping drove drum drums dual dull earn earning earnings ease east easter eight elder election electrical emotion emotions ending ensure entities error estate estimate evaluation exception excluded excluding exclusive executive existing expanding expansion expensive explicitly exploration explored exploring expression extended extensive face faces facing factory facts fade fair fake fall falling falls fame fare farm farmer farming farther fast faster fate fears feast feat federation feed feelings fees fell fellow file filing fill finds fine finishes finishing fired fires firm fitness five flags flat floating flood focusing fold fond foods fool ford forget fork formation formerly fortunate foul fraction freak fred freed freezing frequent frog fuel fully functional fury gains games gate gathering gave gear gender generation generations generator given gives giving goat gods goin gold gone grace grade grain greatest gross hail hall hand hang harbour hard hart hate having head healthy hear heck height hell here hiding hill hills historian historical hobby holder hole hollow homer homes hood hope horn horrible host hosted hugh hull hype ideal identify impressive inability inclined incorrect independent india indicate indie infantry infection informal inherited injection innocent insisted inspector instance instruction interact interface internal interrupted iphone isnt isolation jail jake jose judgement judiciary july jumping junction kate keen keeps kent khan kids kills kings knight knocking labour laid lake lakes lame lands lane last lasted late later layer lead leading leaked lean learning lectures legs lets lewis liability licence lift lifted light lighting lightning lights liking lime lined lines lining link literary lived lively liver lives lone lose loses love loving maid majority maker makers male males mall mama maps marc market marketing mars mary mask masks mates math mature meal meals medal medicare medieval mere mess messenger might migration mild mill mills mind mine miners missions mistress mode moderate monkey month mood moore moral moses moss most motivation mount mouse move movement myth nail nails named names near nick nine nintendo node none nope note notion obsession occurred officially olive onion opens operational operative opposition optional organised original ours outlined oval oven owen owned pace pages palace pale pants paris park parker parking parks particle particles partly pasta paste patent patience patrol patterns pause peer pending perception personally personnel peterson petition phase photography physician picks pics pine plain plains plane planet planets plays please pleased pleasure point policies policy polite politically politician polls pools poor pork port portions ports pose positively pounds practical prayer precious precision prediction presence president pretending preview previously prey pride prime prince princess principle procedure processor productive profession profiles programme programmes progress projects promised promises promising promotion prompted prone prosecution prospect prosperity protective protests province provinces publication publicity pull pulls qualified races rack rage raids rain random ranger raped rare rated rates rating rational rats rays reads ready real rear reasonably reception reds reduction reed refuge reid rejected rejection relation relations relative relaxed relaxing relief relieved remained remaining remember reminder rental repeatedly replaced replacement replacing replies republic reserves residence resign resigned resistance resistant resort respected responded restored revealed rice rick riding riots rise rising risks risky river rivers rode rome roof root rope rose roses ross rounds safely safer sail sailing sake sales sand sang save says scale scare scored scores scream searching seas seasonal seats secondly secretly security seed seeks sees self sending sent sergeant seth settings settling sexuality shall shame shaw shed shell shells shifting shocking shoe shoes shopping shops shorts shot shouting shown shows sigh sight simply simulation sings sits skill slap sleeping slight slow smarter snow soap socks sold sole solution some sore sorts south speaking specially specialty specific speculation spell spelling spend spending spots sprint stage stake stakes stan standing stare starring stats statue stays steam steering step stepping sterling sticking sticks stones stopping stops stories storms strain streak stroke structural sued suite supposed survival suspected suspects swap sword symbolic taken tale tales talking tall tape taste taxes team tears tells tender tent terminal texts thai thank thats theatre thee theme then these think thorough thou though thread threads three thus tide tight till times tire tired tone tool topic torn toss tours towns track tracking trail transform transit transition translation treasure tree tribe trip turning types ultimate uncertain unemployed unit unlikely unlimited unto uploaded user users vacation vague valve vast versions views villages void wade waiting wake waking wales wall walter wang warm warming wars watching waves ways wealth wear wearing well wells went were whale what white whole whore wide width wife wild wine wings wipe wise wish wishing witch wondering wood woods wool word words wore workshop worn worrying worse wounds wrap wright yale yang yard yeah years yelling york yours youth zones').split(' ').forEach(function (w) { ORDINARY[w] = 1; });
  /* Of those, words the listing never prints. A search does not fail because one of them is in it. */
  var EVERYDAY = {};
  ('wife husband girlfriend boyfriend partner spouse fiance friend neighbor boss mother father mom dad son daughter brother sister ex cell jail rage home house wall money window door tires pipe beer drunk yard party online internet facebook instagram snapchat ' +
   'phone text texts call calls kill hurt punch punched push pushed slap slapped kick kicked spit wallet purse bike boat bank teacher nurse doctor walk walked drove park parked lying lied broke burned says said told walmart target mall').split(' ').forEach(function (w) { EVERYDAY[w] = ORDINARY[w] = 1; });
  function pointed(index, hit, q) {
    var left = words(words(q).join(' ').replace(hit.re, ' ')).filter(function (w) { return !STOP[w] && !EVERYDAY[w]; }), stems = left.map(stemsOf), rows = [], seen = {}, most = 0;
    hit.keys.forEach(function (key, order) {
      var part = key.split('~'), at = part[0].split(':');
      index.list.forEach(function (e) {
        if (e.removed || seen[e.id] || e.title !== at[0] || !keyMatches(e.key, at[1]) || part[1] && !tokenScore(part[1], e)) return;
        var n = left.filter(function (w, i) { return tokenScore(w, e, stems[i]) > 0; }).length;
        seen[e.id] = 1; most = Math.max(most, n);
        rows.push({ e: e, score: 2000 - order, all: true, left: n });
      });
    });
    return rows.filter(function (r) { return r.left === most; });
  }
  function first(table, q) { var t = words(q).join(' ').replace(/\bpenn?sylvania\b/g, ''); return table.filter(function (x) { return x.re.test(t); })[0] || null; }
  /* Four or more words exactly as the listing prints them always mean that line. */
  function printed(index, q) {
    var t = words(q);
    return t.length > 3 && index.list.some(function (e) { return !e.removed && e.printed.indexOf(' ' + t.join(' ') + ' ') >= 0; });
  }
  /* "a30", "(a)(30)", "a31 i": Drug Act subsections written the way lawyers say them. */
  function drugAct(q) {
    var m = normalize(q).match(/^(?:\(a\)\s*\(([123]\d)\)|a([123]\d)(?![\d.]))\s*(?:\((i{1,3})\)|(i{1,3})(?=\s|$))?/);
    if (!m) return null;
    return { re: new RegExp('^a ?' + (m[1] || m[2]) + '(?: ?' + (m[3] || m[4] || '') + ')?(?= |$)'), keys: ['35:780-113(a)(' + (m[1] || m[2]) + ')' + (m[3] || m[4] ? '(' + (m[3] || m[4]) + ')' : '')], topic: null };
  }

  /* ---------------- index ---------------- */
  function buildIndex(data) {
    var F = {};
    data.fields.forEach(function (f, i) { F[f] = i; });
    var list = data.rows.map(function (r) {
      var e = {};
      data.fields.forEach(function (f, i) { e[f] = r[i]; });
      return e;
    });
    list.forEach(function (e) {
      var cp = citeParts(e.cite);
      e.title = cp.title;
      e.key = cp.key;
      e.grade = gradeOf(e.cls);
      if (e.variantOf !== null && e.variantOf !== undefined) {
        e.parent = list[e.variantOf];
      }
      var desc = (e.parent ? e.parent.desc + ' ' : '') + e.desc;
      e.searchDesc = normalize(desc);
      e.descWords = words(desc);
      e.firstWord = e.descWords[0] || '';
      e.printed = ' ' + e.descWords.join(' ') + ' ';
      var extra = expandAbbrev(desc);
      if (extra) e.descWords = e.descWords.concat(words(extra));
      if (/\d,\d{3}/.test(desc)) e.descWords = e.descWords.concat(words(desc.replace(/(\d),(?=\d{3}\b)/g, '$1')));
      e.otherWords = words(e.cite + ' ' + (e.group || '') + ' ' + e.cls);
    });
    var index = { list: list, notes: data.notes, sources: data.sources };
    spellingIndex(index);
    return index;
  }

  var SRC_WEIGHT = { '303a.9': 1.0, '303a.10': 1.0, 'new': 0.9, 'unpub': 0.8 };

  /* Unqualified short searches reviewed against the Commission's listing. Prefer the named
     ordinary offense family; descriptive qualifiers and explicit citations keep the lexical ranking.
     This changes ordering only, never a listed description, grade or OGS. */
  var SHORT_SEARCH = {
    'aggravated assault': { title: '18', key: '2702' },
    'agg assault': { title: '18', key: '2702' },
    'possession': { title: '35', key: '780-113(a)(16)' },
    'drug possession': { title: '35', key: '780-113(a)(16)' },
    'assault': { title: '18', key: '2701' },
    'theft': { title: '18', key: '3921' },
    'burglary': { title: '18', key: '3502' },
    'trespass': { title: '18', key: '3503' },
    'strangulation': { title: '18', key: '2718' },
    'harassment': { title: '18', key: '2709' },
    'fleeing': { title: '75', key: '3733' },
    'paraphernalia': { title: '35', key: '780-113(a)(32)' }
  };

  /* Shorter forms of a longer query word, tried only when the word itself matches nothing:
     "trespassing" -> "trespass", "accidents" -> "accident", "endangerment" -> "endanger". */
  var SUFFIXES = ['ing', 'ment', 'ers', 'ies', 'ed', 'es', 'er', 's'];
  function stemsOf(tok) {
    var out = [];
    if (tok.length < 6 || /\d/.test(tok)) return out;
    SUFFIXES.forEach(function (suf) {
      if (tok.slice(-suf.length) === suf && tok.length - suf.length >= 4) out.push(suf === 'ies' ? tok.slice(0, -3) + 'y' : tok.slice(0, -suf.length));
    });
    return out;
  }
  function tokenScore(tok, e, stems) {
    var best = 0, i, j, w;
    if (e.firstWord && (e.firstWord === tok || (tok.length >= 3 && e.firstWord.indexOf(tok) === 0))) return 5;
    for (i = 0; i < e.descWords.length; i++) {
      w = e.descWords[i];
      if (w === tok) { best = 3; break; }
      if (tok.length >= 2 && w.indexOf(tok) === 0 && !/^\d+$/.test(tok)) best = Math.max(best, 2);
    }
    if (best) return best;
    for (i = 0; i < e.otherWords.length; i++) {
      w = e.otherWords[i];
      if (w === tok || (tok.length >= 2 && w.indexOf(tok) === 0)) return 1;
    }
    if (stems && stems.length) {
      for (j = 0; j < stems.length; j++) {
        for (i = 0; i < e.descWords.length; i++) if (e.descWords[i].indexOf(stems[j]) === 0) return 1;
      }
    }
    return 0;
  }

  function gradeFilterFrom(q) {
    var n = normalize(q).replace(/\s+/g, ' ');
    var m = n.match(/\b([fm])\s*-?\s*([123])\b/);
    if (m) return { grade: m[1] + '-' + m[2], text: m[0] };
    if (/\bfelony\b/.test(n)) return { prefix: 'f', text: 'felony' };
    if (/\bmisdemeanou?r\b/.test(n)) return { prefix: 'm', text: n.match(/\bmisdemeanou?r\b/)[0] };
    return null;
  }

  function keywordSearch(index, q) {
    q = queryWords(q);
    var toks = words(q).filter(function (t) { return !STOP[t]; });
    if (!toks.length) return [];
    var stems = toks.map(stemsOf);
    var phrase = normalize(q);
    var out = [];
    index.list.forEach(function (e) {
      if (e.removed) return;
      var total = 0, matched = 0;
      for (var i = 0; i < toks.length; i++) {
        var s = tokenScore(toks[i], e, stems[i]);
        if (s) { matched++; total += s; }
      }
      if (!matched) return;
      var all = matched === toks.length;
      if (phrase.length > 3 && e.searchDesc.indexOf(phrase) !== -1) total += (e.searchDesc.indexOf(phrase) === 0 ? 10 : 6);
      out.push({ e: e, score: total * (SRC_WEIGHT[e.src] || 1) + (all ? 100 : 0), all: all, matched: matched });
    });
    return out;
  }

  function duiSearchOrdinals(query) {
    var ordinals = /\b(\d+(?:st|nd|rd|th))\b/g;
    var minorQualifier = /\b(\d+(?:st|nd|rd|th))[\s-]+(?:violation\s+involving\s+)?minor[\s-]+occupant\b/g;
    var minor = [];
    var other = queryWords(query).replace(minorQualifier, function (_, ordinal) {
      minor.push(ordinal);
      return ' minor occupant';
    });
    return { offense: other.match(ordinals) || [], minor: minor };
  }

  function matchesDuiOrdinals(entry, requested) {
    if (entry.title !== '75' || !keyMatches(entry.key, '3802')) return true;
    if (!requested.offense.length && !requested.minor.length) return true;
    var offense = entry.desc.match(/\b(\d+)(?:st|nd|rd|th)(\/subsq)?\s+off(?:ense)?\b/i);
    var minor = entry.desc.match(/\b(\d+)(?:st|nd|rd|th)(\/subsq)?\s+violation\s+involving\s+minor\s+occupant\b/i);
    function matches(values, line) {
      return values.every(function (ordinal) {
        if (!line) return false;
        var value = parseInt(ordinal, 10), listed = Number(line[1]);
        return value === listed || Boolean(line[2]) && value > listed;
      });
    }
    return matches(requested.offense, offense) && matches(requested.minor, minor);
  }

  /* ---------- amounts ----------
   * "shoplifting $200", "PWID cocaine 15 grams", "2 lbs of marijuana": the amount is taken out of the words, and the lines whose
   * printed range does not hold it are dropped. A range or a comparison sign means the listing's own wording was typed: leave it alone. */
  var UNITS = { g: ['weight', 1], kg: ['weight', 1000], oz: ['weight', 28.3495], lb: ['weight', 453.592], plant: ['plants', 1], pill: ['pills', 1] };
  var MONEY = /(?:\b(under|below|less than|over|above|more than|at least|about|around|only)\s+)?(?:\$\s*(\d[\d,]*(?:\.\d+)?)\s*(k\b)?|\b(\d[\d,]*(?:\.\d+)?)\s*(k\s+)?(?:dollars?|bucks)\b)/g;
  var MEASURE = /(?:\b(under|below|less than|over|above|more than|at least|about|around|only)\s+)?\b(\d[\d,]*(?:\.\d+)?|\.\d+|(?:an?|half an?|half)(?=\s))\s*(?:(kilograms?|kilos?|kgs?|grams?|gms?|g|ounces?|ozs?|pounds?|lbs?)\b\.?|((?:[a-z]+\s+){0,2}?)(plant|pill|tablet)s?\b)/g;
  function amountFrom(text) {
    var t = ' ' + String(text).toLowerCase() + ' ';
    if (/[<>=]|\$\s*[\d,.]+\s*-|\d\s*-\s*\$|\d\s*-\s*[\d,.]+\s*(?:g|lbs?|pills|plants)\b/.test(t)) return null;
    var found = [], rest;
    function take(re, read) { rest = t.replace(re, function () { var a = read(Array.prototype.slice.call(arguments)); found.push(a); return ' ' + (a.keep || '') + ' '; }); }
    function near(word, v) { return /^(?:under|below|less than)$/.test(word || '') ? v * 0.9999 : /^(?:over|above|more than)$/.test(word || '') ? v * 1.0001 : v; }
    take(MONEY, function (m) { return { kind: 'money', v: near(m[1], parseFloat((m[2] || m[4]).replace(/,/g, '')) * (m[3] || m[5] ? 1000 : 1)) }; });
    if (!found.length) take(MEASURE, function (m) {
      var n = /^half/.test(m[2]) ? 0.5 : /^an?$/.test(m[2]) ? 1 : parseFloat(m[2].replace(/,/g, '')), u = m[3] || m[5];
      var unit = UNITS[/^k/.test(u) ? 'kg' : /^o/.test(u) ? 'oz' : /^(?:l|po)/.test(u) ? 'lb' : /^pl/.test(u) ? 'plant' : /^(?:pi|t)/.test(u) ? 'pill' : 'g'];
      // "12 marijuana plants" still means marijuana plants.
      return { kind: unit[0], v: near(m[1], n * unit[1]), keep: m[5] ? m[4] + unit[0] : '' };
    });
    if (!found.length || !/[a-z]{3}|§|\d{3}/.test(rest)) return null;
    if (found.length > 1) rest = rest.replace(/\b(?:between|from|to|and)\b/g, ' ');
    // Between two amounts, the lower one names the line.
    var least = found.reduce(function (a, b) { return b.kind === a.kind && b.v < a.v ? b : a; });
    return { kind: least.kind, v: least.v, hash: /\bhash/.test(t), rest: rest.replace(/\b(?:worth|value|valued|total|totaling|in cash)\b/g, ' ').replace(/\s+/g, ' ').trim() };
  }
  var PRINTED = {
    money: /([<>=]{0,2})\s*\$\s*(\d[\d,.]*)(?:\s*-\s*([<>=]{0,2})\s*\$\s*(\d[\d,.]*))?()/g,
    weight: /([<>=]{0,2})\s*(\d[\d,.]*)(?:\s*-\s*([<>=]{0,2})\s*(\d[\d,.]*))?\s*(g|lb)s?\b/g,
    plants: /([<>=]{0,2})\s*(\d[\d,.]*)(?:\s*-\s*([<>=]{0,2})\s*(\d[\d,.]*))?\s*(plant)s\b/g,
    pills: /([<>=]{0,2})\s*(\d[\d,.]*)(?:\s*-\s*([<>=]{0,2})\s*(\d[\d,.]*))?\s*(pill)s\b/g
  };
  /* true or false when the line prints a range of that kind; null when it prints none; 'other' when it is graded by another measure. */
  function holds(e, amount) {
    var d = (e.parent ? e.parent.desc + ' ' : '') + e.desc, list = [], m, re = PRINTED[amount.kind];
    re.lastIndex = 0;
    while ((m = re.exec(d))) if (m[1] || m[4]) list.push(m);
    if (!list.length) return amount.kind !== 'money' && ['weight', 'plants', 'pills'].some(function (k) { return k !== amount.kind && d.search(PRINTED[k]) >= 0; }) ? 'other' : null;
    m = amount.hash ? list[list.length - 1] : list[0];
    var size = m[5] ? UNITS[m[5]][1] : 1, low = parseFloat(m[2].replace(/,/g, '')) * size, high = m[4] ? parseFloat(m[4].replace(/,/g, '')) * size : null, v = amount.v;
    if (high !== null) return (m[1] === '>' ? v > low : v >= low) && (m[3] === '<' ? v < high : v <= high);
    return m[1] === '<' ? v < low : m[1] === '>' ? v > low : m[1].indexOf('<') >= 0 ? v <= low : v >= low;
  }
  function withAmount(amount, res) {
    var fit = {}, top = res.groups[0], none = false;
    res.results.forEach(function (r) { fit[r.e.id] = holds(r.e, amount); });
    var some = function (v) { return res.results.some(function (r) { return fit[r.e.id] === v; }); }, yes = some(true);
    if (!yes && !some(false)) return res; // nothing found is graded by that measure
    var rank = function (e) { return fit[e.id] !== true ? 2 : /by threat/.test(e.desc) ? 1 : 0; };
    var stays = function (e) { return fit[e.id] !== false && !(yes && fit[e.id] === 'other'); };
    // The likeliest statute has no line for that amount, apart from lines for repeat offenders.
    none = top && top.items.some(function (e) { return fit[e.id] === false; }) && !top.items.some(function (e) { return fit[e.id] === true && !/\b(?:2nd|3rd|subsq)\b/.test(e.desc.replace(/1st\/2nd/, '')); });
    res.groups = res.groups.filter(function (g) {
      // Lines that hold the amount come first, with a taking by threat after a plain one. The rest keep the listing's order.
      g.items = g.items.filter(stays).sort(function (a, b) { return rank(a) - rank(b) || a.id - b.id; });
      return g.items.length;
    });
    res.results = res.results.filter(function (r) { return stays(r.e); });
    res.topics = res.topics.filter(function (t) { return t !== 'retail' || amount.kind !== 'money' || amount.v < 150; });
    if (none && amount.kind === 'money' && res.topics.indexOf('retail') < 0) res.topics.push('amount');
    return res;
  }

  /* Main search. Returns {results:[{e,score}], groups:[{key, cite, items}], close:boolean, topics:[...], cite:obj|null} */
  function search(index, query, opts) {
    opts = opts || {};
    var typed = String(query || '').trim(), amount = opts.noAmount ? null : amountFrom(typed);
    if (amount) return withAmount(amount, search(index, amount.rest, Object.assign({}, opts, { noAmount: true })));
    var correction = opts.noCorrection ? null : correctQuery(index, typed);
    var q = correction ? correction.corrected : typed;
    var res = { results: [], groups: [], close: false, topics: topicsFor(q), cite: null, grade: null, correction: correction };
    if (!q) return res;
    var gf = gradeFilterFrom(q);
    res.grade = gf;
    var qNoGrade = expandQuery(gf ? normalize(q).replace(gf.text, ' ') : q);
    var cite = parseCitation(qNoGrade);
    var duiOrdinals = duiSearchOrdinals(cite ? cite.rest : qNoGrade);
    var scored = [], plainWords = gf ? normalize(q).replace(gf.text, ' ') : q;
    var hit = cite && (cite.title || !cite.rest) || CHARGE_PHRASES[words(queryWords(plainWords)).join(' ')] || printed(index, plainWords) ? null : drugAct(plainWords) || first(NAMED, plainWords);
    if (hit) {
      cite = null;
      scored = pointed(index, hit, plainWords).filter(function (r) { return matchesDuiOrdinals(r.e, duiOrdinals); });
      if (hit.topic && res.topics.indexOf(hit.topic) < 0) res.topics.push(hit.topic);
    }
    if (cite) {
      res.cite = cite;
      index.list.forEach(function (e) {
        if (e.removed) return;
        if (cite.title && e.title !== cite.title) return;
        var ok = keyMatches(e.key, cite.key) ||
          (e.title === '35' && keyMatches(e.key, '780-' + cite.key));
        if (ok && matchesDuiOrdinals(e, duiOrdinals)) scored.push({ e: e, score: 1000 - e.id / 10000, all: true });
      });
      if (cite.rest && scored.length) {
        var restQ = queryWords(cite.rest);
        var restVariants = [restQ];
        ALIASES.forEach(function (a) { if (a[0].test(restQ)) restVariants.push(restQ.replace(a[0], a[1])); });
        var restSets = restVariants.map(function (v) {
          var tk = words(v).filter(function (t) { return !STOP[t]; });
          return { toks: tk, stems: tk.map(stemsOf) };
        }).filter(function (x) { return x.toks.length; });
        if (restSets.length) {
          scored = scored.filter(function (r) {
            return restSets.some(function (set) { return set.toks.every(function (t, i) { return tokenScore(t, r.e, set.stems[i]) > 0; }); });
          });
        }
      }
    }
    if (cite && !cite.rest && !scored.length) res.citeNoMatch = true;
    // Most Vehicle Code violations are summary offenses, which have no line: 75 Pa.C.S. § 6502(a).
    if (res.citeNoMatch && res.topics.indexOf('dus') < 0 && (cite.title === '75' || !cite.title && /^(?:1501|3362|3714|3736)$/.test(cite.base))) res.topics.push('vehicle');
    var scopedDuiOrdinal = cite && cite.base === '3802' && (!cite.title || cite.title === '75') && (duiOrdinals.offense.length || duiOrdinals.minor.length);
    if (!hit && !scored.length && !res.citeNoMatch && !scopedDuiOrdinal) {
      var variants = [qNoGrade];
      var n = queryWords(qNoGrade);
      var all = n, hits = 0;
      ALIASES.forEach(function (a) {
        if (a[0].test(n)) variants.push(n.replace(a[0], a[1]));
        if (a[0].test(all)) { all = all.replace(a[0], a[1]); hits++; }
      });
      if (hits > 1) variants.push(all); // several common names in one query: "driving under the influence after ard"
      var best = {};
      variants.forEach(function (v) {
        keywordSearch(index, v).forEach(function (r) {
          var prev = best[r.e.id];
          if (!prev || r.score > prev.score) best[r.e.id] = r;
        });
      });
      var arr = Object.keys(best).map(function (k) { return best[k]; }).filter(function (r) { return matchesDuiOrdinals(r.e, duiOrdinals); });
      // Prefer lines that contain the visitor's own words over lines found only through a synonym.
      var own = words(queryWords(qNoGrade)).filter(function (t) { return !STOP[t] && !NOCOVER[t]; });
      var ownStems = own.map(stemsOf);
      arr.forEach(function (r) {
        var cov = 0;
        for (var i = 0; i < own.length; i++) if (tokenScore(own[i], r.e, ownStems[i])) cov++;
        r.score += 5 * cov;
      });
      var full = arr.filter(function (r) { return r.all; });
      if (full.length) scored = full;
      else if (cite && !cite.rest) { scored = []; res.citeNoMatch = true; }
      else {
        var maxM = 0;
        arr.forEach(function (r) { if (r.matched > maxM) maxM = r.matched; });
        // A close match shares two words, or half of what was typed. One word in four is a coincidence.
        var typedWords = words(plainWords).filter(function (t) { return !STOP[t]; }), kept = typedWords.filter(function (t) { return !EVERYDAY[t]; }), asked = kept.length || typedWords.length;
        // "graffiti on a wall": the listing never prints "wall", so try again without such words.
        if (kept.length && kept.length < typedWords.length && !opts.noEveryday && !res.topics.some(function (t) { return OUTSIDE[t]; })) {
          var fewer = search(index, kept.join(' '), { noCorrection: true, noEveryday: true });
          if (fewer.results.length && !fewer.close) { fewer.correction = correction; return fewer; }
        }
        scored = arr.filter(function (r) { return r.matched === maxM && (maxM > 1 || maxM * 2 >= asked); });
        var likely = res.topics.indexOf('inchoate') < 0 && first(LIKELY, plainWords);
        if (likely && (!scored.length || maxM * 2 <= typedWords.length)) scored = pointed(index, likely, plainWords);
        res.close = scored.length > 0;
      }
    }
    var outside = hit ? [] : res.topics.filter(function (t) { return OUTSIDE[t]; });
    // Standalone excluded-proceeding/summary searches show the notice; a DUI after ARD is a distinct listed offense.
    var explicitDui = /\b(dui|dwi|driving under the influence|drunk driving)\b/.test(normalize(q));
    var topicRemainder = normalize(q);
    TOPICS.forEach(function (t) { if (OUTSIDE[t.id]) topicRemainder = topicRemainder.replace(t.re, ' '); });
    var noticeOnly = !words(topicRemainder).some(function (w) {
      return !STOP[w] && !/^(violation|violations|order|criminal|indirect|direct|court|sentence|sentencing|case|revocation|ticket)$/.test(w);
    });
    if (outside.length && (res.close || (!cite && !explicitDui && noticeOnly))) { scored = []; res.close = false; }
    if (gf) {
      scored = scored.filter(function (r) {
        if (gf.grade) return r.e.grade === gf.grade;
        return r.e.grade.charAt(0) === gf.prefix;
      });
    }
    var preferred = !cite && !res.close && SHORT_SEARCH[normalize(qNoGrade)];
    if (preferred) scored.forEach(function (r) {
      if (r.e.title === preferred.title && keyMatches(r.e.key, preferred.key)) r.score += 50;
    });
    scored.sort(function (a, b) { return b.score - a.score || a.e.id - b.e.id; });
    res.results = scored;
    // group by citation key, keep group order by best score, items in document order
    var groups = {}, order = [];
    scored.forEach(function (r) {
      var k = r.e.src === 'new' ? 'new|' + r.e.cite : r.e.cite;
      if (!groups[k]) { groups[k] = { key: k, cite: r.e.cite, items: [], best: r.score }; order.push(k); }
      groups[k].items.push(r.e);
    });
    res.groups = order.map(function (k) {
      var g = groups[k];
      g.items.sort(function (a, b) { return a.id - b.id; });
      return g;
    });
    // A first retail theft under $150 is a summary offense, so the listing starts at the second: 18 Pa.C.S. § 3929(b)(1)(i).
    if (res.groups[0] && /^18 Pa\.C\.S\. § 3929\(a\)/.test(res.groups[0].cite) && res.topics.indexOf('retail') < 0) res.topics.push('retail');
    /* "attempted burglary", "conspiracy to commit robbery": when no line has every word, search for the
       object offense itself (§ 303a.3(a)(3)(i) scores the inchoate from it); the inchoate notice explains the switch. */
    if (res.close && res.topics.indexOf('inchoate') !== -1 && !opts.noStrip) {
      var stripped = normalize(q).replace(INCH_WORDS, ' ').replace(/\s+/g, ' ').trim();
      if (stripped && words(stripped).some(function (t) { return !STOP[t]; })) {
        var r2 = search(index, stripped, { noStrip: true, noCorrection: opts.noCorrection });
        if (r2.results.length && !r2.close) { r2.topics = res.topics; r2.objectOnly = true; r2.correction = correction; return r2; }
      }
    }
    return res;
  }
  var INCH_WORDS = /\b(criminal\s+)?(attempt(ed|ing|s)?|conspir(acy|ed|ing|e)?|solicit(ation|ed|ing)?|inchoate)\b/g;

  /* ---------------- OGS values ---------------- */
  function parseOgs(label) {
    var t = String(label || '').trim();
    var m;
    if ((m = t.match(/^(\d{1,2})$/))) return { kind: 'num', n: parseInt(m[1], 10) };
    if (/^(H[1-6]|G[12])$/.test(t)) return { kind: 'murder', label: t };
    if (/^\(\+2\)$/.test(t)) return { kind: 'plus', add: 2 };
    if ((m = t.match(/OGS\s*(\d+),\s*which-?\s*-?\s*ever is greater/i))) return { kind: 'maxOf', n: parseInt(m[1], 10) };
    if (/^See § 303a\.3/.test(t)) return { kind: 'same' };
    if (/^F-1 \(-1\)$/.test(t)) return { kind: 'inchoateRule' };
    return { kind: 'unknown', text: t };
  }

  var UFA_LOW = 6101, UFA_HIGH = 6128; // 18 Pa.C.S. Chapter 61, Subchapter A (Uniform Firearms Act of 1995)
  function sec18(e) {
    if (e.title !== '18') return null;
    var m = e.key.match(/^(\d{3,4})(\.\d+)?/);
    return m ? { n: parseInt(m[1], 10), dot: m[2] || '' } : null;
  }

  /* Which OGS adjustments the guideline text allows for this line. */
  function adjustability(e) {
    var p = parseOgs(e.ogs);
    var murder = p.kind === 'murder';
    var s = sec18(e);
    var key = e.key;
    var a = { inchoate: null, dw: null, school: null, gang: null, dv: null };
    // Inchoate: § 303a.3(a)(3)(i). Not offered on a line that is itself an inchoate line
    // (the listing's "Attempt/solicitation/conspiracy to murder" lines).
    var isInchoateLine = /\bInchoate\b/.test(e.cite) || /^\W*attempt\/solicitation\/conspiracy/i.test(e.desc);
    if (p.kind === 'num' && !isInchoateLine) {
      if (e.title === '35' && /^780-/.test(key)) a.inchoate = { delta: 0, rule: 'C' };
      else if (e.grade === 'f-1') a.inchoate = { delta: -1, rule: 'A' };
      else a.inchoate = { delta: 0, rule: 'B' };
    }
    if (murder) return a; // § 303a.3(b)(3): no enhancement adjustments at Level G or H
    // General enhancements apply to all offenses unless otherwise provided (§ 303a.3(b)(1)(i)), so they are
    // offered on numeric lines and on the lines whose OGS comes from an underlying offense
    // ((+2), "same as underlying", "greater of"): the visitor enters the underlying OGS first.
    if (p.kind !== 'num' && p.kind !== 'plus' && p.kind !== 'maxOf' && p.kind !== 'same') return a;
    // Deadly weapon: § 303a.3(b)(5)(i); exclusions in (C); no double counting under § 303a.3(b)(3)
    var dwExcluded = null, dwCaveat = null;
    var riotWeapon = s && keyMatches(key, '5501(3)');
    if (s) {
      if (s.n === 907 && !s.dot) dwExcluded = '18 Pa.C.S. § 907';
      else if (s.n === 908 && !s.dot) dwExcluded = '18 Pa.C.S. § 908';
      else if (s.n === 912 && !s.dot) dwExcluded = '18 Pa.C.S. § 912';
      else if (s.n === 913 && !s.dot) dwExcluded = '18 Pa.C.S. § 913';
      else if (keyMatches(key, '2701(a)(2)')) dwExcluded = '18 Pa.C.S. § 2701(a)(2)';
      else if (keyMatches(key, '2702(a)(4)')) dwExcluded = '18 Pa.C.S. § 2702(a)(4)';
      else if (s.n >= UFA_LOW && s.n <= UFA_HIGH) dwExcluded = 'the Uniform Firearms Act';
      else if (s.n >= 3921 && s.n <= 3934 && /firearm/i.test(e.desc)) {
        // "(>$1,000/or firearm/motor vehicle)": a firearm is only one of the alternatives on the line
        if (/\bor firearm\b/i.test(e.desc)) dwCaveat = 'Does not apply if the property stolen was a firearm.';
        else dwExcluded = 'theft when the property stolen is a firearm';
      }
      // A deadly weapon is an element of the line, § 303a.3(b)(5)(i)(C)(VIII)
      else if (keyMatches(key, '2702.1(a)(1)') && /firearm/i.test(e.desc)) dwExcluded = 'assault of a law enforcement officer by discharging a firearm, where the firearm is an element';
      else if (s.n === 2707 && s.dot === '.1') dwExcluded = 'discharging a firearm into an occupied structure, where the firearm is an element';
      else if (s.n === 2716 && !s.dot) dwExcluded = 'weapons of mass destruction, where possessing or using the weapon is an element';
      // The weapon is one alternative element, or is already counted in the line
      else if (s.n === 2703 && !s.dot && /deadly weapon/i.test(e.desc)) dwCaveat = 'Does not apply if the assault was committed with a deadly weapon; the weapon is then an element of this line.';
      else if (riotWeapon) dwCaveat = 'Does not apply to the deadly weapon this line already counts.';
      else if ((s.n === 908 && s.dot === '.1') || (s.n === 5122 && !s.dot) || (s.n === 6161 && !s.dot) || (s.n === 6162 && !s.dot) || (s.n === 6302 && !s.dot))
        dwCaveat = 'Does not apply to the weapon, device or explosive that the offense is about.';
    }
    a.dw = dwExcluded ? { excluded: dwExcluded } : { possessed: 2, used: 3, disabled: Boolean(riotWeapon) };
    if (dwCaveat) a.dw.caveat = dwCaveat;
    // School zone: § 303a.3(b)(5)(ii) — only 35 P.S. § 780-113(a)(14) and (a)(30)
    if (e.title === '35' && (keyMatches(key, '780-113(a)(14)') || keyMatches(key, '780-113(a)(30)'))) a.school = { add: 1 };
    // Criminal gang: § 303a.3(b)(5)(iii) — crimes of violence (42 Pa.C.S. § 9714(g); POG4 in the listing,
    // § 303a.4(a)(3)(iv)) or (a)(30). POG4 matches the § 9714(g) list except the lines flagged below.
    if (/POG4/.test(e.pog) || (e.title === '35' && keyMatches(key, '780-113(a)(30)'))) {
      a.gang = { add: 2 };
      if (s && key === '2704' && isInchoateLine) a.gang = { disabled: true };
      else if (s && key === '2717') a.gang.confirmation = 'The conviction is for terrorism under 18 Pa.C.S. § 2717(b)(2).';
      else if (s && key === '3311') a.gang.confirmation = 'The conviction is for ecoterrorism classified under 18 Pa.C.S. § 3311(b)(3).';
    }
    // Domestic violence: § 303a.3(b)(5)(iv) — 18 Pa.C.S. Chapters 25, 27, 29, 30, 31, 49
    if (s) {
      var ch = Math.floor(s.n / 100);
      if ([25, 27, 29, 30, 31, 49].indexOf(ch) !== -1 && s.n >= 1000) a.dv = { add: 2, chapter: ch };
    }
    return a;
  }

  function eligibleWeapon(rules) {
    return rules.dw && !rules.dw.excluded && !rules.dw.disabled;
  }

  function eligibleGang(rules, options) {
    return rules.gang && !rules.gang.disabled && (!rules.gang.confirmation || options.gangConfirmed === true);
  }

  function removeUnavailableAdjustments(entry, options) {
    var rules = adjustability(entry);
    var removed = false;
    if (options.dw !== 'none' && !eligibleWeapon(rules)) {
      options.dw = 'none';
      removed = true;
    }
    if (options.gang && !eligibleGang(rules, options)) {
      options.gang = false;
      removed = true;
    }
    ['inchoate', 'school', 'dv'].forEach(function (key) {
      if (options[key] && !rules[key]) {
        options[key] = false;
        removed = true;
      }
    });
    return removed;
  }

  /* Apply the chosen adjustments. opts: {inchoate, dw:'none'|'possessed'|'used', school, gang, gangConfirmed, dv, underlying} */
  function adjustOgs(e, opts) {
    opts = opts || {};
    var p = parseOgs(e.ogs);
    var steps = [], notes = [];
    var cur = null;
    if (p.kind === 'num') cur = p.n;
    else if (p.kind === 'murder') return { final: p.label, murder: true, steps: [], notes: [] };
    else if (p.kind === 'plus' || p.kind === 'maxOf' || p.kind === 'same') {
      var u = parseInt(opts.underlying, 10);
      if (!(u >= 1 && u <= 30)) return { final: null, needsUnderlying: p.kind, steps: [], notes: [] };
      if (p.kind === 'plus') { cur = Math.min(u + 2, 30); steps.push({ id: 'plus2', from: u, to: cur }); }
      else if (p.kind === 'maxOf') { cur = Math.max(u, p.n); steps.push({ id: 'maxOf', from: u, to: cur, n: p.n }); }
      else { cur = u; steps.push({ id: 'same', from: u, to: cur }); }
    } else {
      return { final: null, unsupported: p.kind, steps: [], notes: [] };
    }
    var a = adjustability(e);
    if (opts.inchoate && a.inchoate) {
      var nxt = Math.max(1, cur + a.inchoate.delta);
      steps.push({ id: 'inchoate', rule: a.inchoate.rule, from: cur, to: nxt });
      cur = nxt;
    }
    var add = 0, parts = [];
    if (eligibleWeapon(a) && (opts.dw === 'possessed' || opts.dw === 'used')) { add += a.dw[opts.dw]; parts.push({ id: 'dw-' + opts.dw, add: a.dw[opts.dw] }); }
    if (opts.school && a.school) { add += 1; parts.push({ id: 'school', add: 1 }); }
    if (opts.gang && eligibleGang(a, opts)) { add += 2; parts.push({ id: 'gang', add: 2 }); }
    if (opts.dv && a.dv) { add += 2; parts.push({ id: 'dv', add: 2 }); }
    parts.forEach(function (pt) {
      var nxt = Math.min(30, cur + pt.add);
      steps.push({ id: pt.id, from: cur, to: nxt, add: pt.add, capped: cur + pt.add > 30 });
      cur = nxt;
    });
    return { final: String(cur), steps: steps, notes: notes, adjust: a };
  }

  /* ---------------- prior record score: § 303a.13(b) ---------------- */
  var PRS_TABLE = { 4: [0, 3, 4, 4], 3: [0, 2, 3, 3], 2: [0, 2, 2, 3], 1: [0, 1, 1, 2] };
  function prsFromCounts(c) {
    for (var g = 4; g >= 1; g--) {
      var n = parseInt(c['pog' + g], 10) || 0;
      if (n > 0) return { prs: PRS_TABLE[g][Math.min(n, 3)], group: g, count: n };
    }
    return { prs: 0, group: null, count: 0 };
  }

  /* ---------------- omnibus OGS: § 303a.11(a) ---------------- */
  var OMNIBUS = [
    { cls: 'F-1 + (max > 20 years)', ogs: 22, pog: 'POG3/POG4' },
    { cls: 'F-1', ogs: 14, pog: 'POG3' },
    { cls: 'F-2', ogs: 11, pog: 'POG3' },
    { cls: 'F-3', ogs: 9, pog: 'POG2' },
    { cls: 'Felony Not Classified', ogs: 9, pog: 'POG2' },
    { cls: 'M-1', ogs: 7, pog: 'POG1' },
    { cls: 'M-2', ogs: 4, pog: 'POG1' },
    { cls: 'M-3', ogs: 2, pog: 'POG1' },
    { cls: 'Misdemeanor Not Classified', ogs: 2, pog: 'POG1' }
  ];

  /* ---------------- reading a cell ---------------- */
  function yrs(mo) {
    var y = mo / 12;
    var s = (Math.round(y * 10) / 10).toString();
    return s + (s === '1' ? ' year' : ' years');
  }
  function months(n) { return n + (n === 1 ? ' month' : ' months'); }
  function withYears(n) { return n >= 24 ? months(n) + ' (' + yrs(n) + ')' : months(n); }

  function describeCell(text) {
    var t = String(text).trim(), m, out = { text: t, paren: null, plain: '', kind: '' };
    var pm = t.match(/\s\((\d+-\d+)\)$/);
    if (pm) { out.paren = pm[1]; t = t.slice(0, pm.index).trim(); }
    if (t === 'LWOP or Death') { out.kind = 'lwopd'; out.plain = 'Life without the possibility of parole, or death'; return out; }
    if (t === 'LWOP') { out.kind = 'lwop'; out.plain = 'Life without the possibility of parole'; return out; }
    if ((m = t.match(/^(\d+)$/))) { out.kind = 'single'; out.lo = +m[1]; out.plain = withYears(out.lo); return out; }
    if ((m = t.match(/^(\d+)-(\d+)( \(RC\))?$/))) {
      out.kind = 'range'; out.lo = +m[1]; out.hi = +m[2]; out.rc = !!m[3];
      out.plain = (out.hi >= 24 ? out.lo + ' to ' + out.hi + ' months (' + yrs(out.lo).replace(/ years?$/, '') + ' to ' + yrs(out.hi) + ')' : out.lo + ' to ' + out.hi + ' months');
      if (out.rc) out.plain += '; RC: probation with restrictive conditions is an alternative';
      return out;
    }
    if ((m = t.match(/^(\d+)-<(\d+)( \(RC\))?$/))) {
      out.kind = 'rangeLt'; out.lo = +m[1]; out.hi = +m[2]; out.rc = !!m[3];
      out.plain = out.lo + ' months up to, but less than, ' + out.hi + ' months';
      if (out.rc) out.plain += '; RC: probation with restrictive conditions is an alternative';
      return out;
    }
    if ((m = t.match(/^(\d+)-SL$/))) { out.kind = 'toSL'; out.lo = +m[1]; out.plain = withYears(out.lo) + ' up to the statutory limit (SL)'; return out; }
    if ((m = t.match(/^(\d+) P$/))) { out.kind = 'prob'; out.p = +m[1]; out.plain = m[1] + ' months of probation'; return out; }
    if ((m = t.match(/^(\d+) P \/ (\d+(?:-\d+)?) RC$/))) {
      out.kind = 'probRC'; out.p = +m[1]; out.rcMonths = m[2];
      out.plain = m[1] + ' months of probation (P) / ' + m[2] + (m[2] === '1' ? ' month' : ' months') + ' of restrictive conditions (RC)';
      return out;
    }
    if (t === 'RS') { out.kind = 'rs'; out.plain = 'Restorative sanctions (RS), such as a fine, restitution or community service'; return out; }
    if ((m = t.match(/^RS - (\d+) P$/))) { out.kind = 'rsToP'; out.p = +m[1]; out.plain = 'Restorative sanctions (RS) up to ' + m[1] + ' months of probation (P)'; return out; }
    out.kind = 'other'; out.plain = t;
    return out;
  }

  /* Numbers for Levels C-F only, from § 303a.6(c)(3) and (d)(3)-(4). */
  var ADJ = { C: 3, D: 6, E: 9, F: 12 };
  function aggMitNumbers(text, level) {
    var N = ADJ[level];
    if (!N) return null;
    var d = describeCell(text);
    var r = { agg: null, mit: null };
    if (d.kind === 'range') {
      r.agg = 'more than ' + d.hi + ' up to ' + (d.hi + N) + ' months';
    } else if (d.kind === 'toSL') {
      r.agg = 'none above the statutory limit (§ 303a.6(c)(5))';
    } else {
      r.agg = null; // "<" tops are not computed
    }
    if (d.kind === 'range' || d.kind === 'rangeLt' || d.kind === 'toSL') {
      if (level === 'C' && d.lo <= 3) r.mit = 'RS (restorative sanctions)';
      else {
        r.mitLow = d.lo - N;
        r.mit = r.mitLow + (r.mitLow === 1 ? ' month' : ' months') + ' or more but less than ' + d.lo + ' months';
      }
    }
    return r;
  }

  var MINIMUM_RANGE_NOTE = 'These are advisory ranges for the minimum term of confinement. The court sets the actual minimum and maximum sentence.';
  var SL_DEFINITION = 'SL (statutory limit): the longest legal minimum sentence, which is one-half the maximum period allowed by law.';

  function confinementRange(cell, description) {
    return /^[C-H]$/.test(cell.level) && /^(range|rangeLt|toSL|single)$/.test(description.kind);
  }

  return {
    minimumRangeNote: MINIMUM_RANGE_NOTE, slDefinition: SL_DEFINITION, confinementRange: confinementRange,
    normalize: normalize, words: words, gradeOf: gradeOf, citeParts: citeParts, parseCitation: parseCitation,
    keyMatches: keyMatches, buildIndex: buildIndex, search: search, topicsFor: topicsFor, correctQuery: correctQuery,
    parseOgs: parseOgs, adjustability: adjustability, adjustOgs: adjustOgs,
    removeUnavailableAdjustments: removeUnavailableAdjustments, eligibleGang: eligibleGang,
    prsFromCounts: prsFromCounts, PRS_TABLE: PRS_TABLE, OMNIBUS: OMNIBUS,
    describeCell: describeCell, aggMitNumbers: aggMitNumbers, yrs: yrs, OUTSIDE: OUTSIDE, queryWords: queryWords
  };
}));
