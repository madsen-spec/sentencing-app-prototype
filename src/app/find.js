/* Search as it is said in a courtroom. The matching itself is in the calculator's modules; this reads courthouse shorthand, puts the likelier lines first, adds the app's own lines and narrows a long DUI list. */
import { Logic, getIndex, offered, ownHits, repeats } from './model.js';
import { isRetail, retailLeft, retailWords } from './retail.js';

const NAMES =
    'cocaine|crack|heroin|fentanyl|meth\\w*|amphetamine\\w*|marijuana|weed|cannabis|pcp|lsd|mdma|ecstasy|molly|xylazine|oxy\\w*|percocet|xanax|suboxone|psilocybin|mushrooms',
  ANY = '(?:drugs?|narcotics?|cds|controlled(?:\\s+(?:dangerous\\s+)?substances?)?)';
const DRUG = new RegExp(`\\b(?:${NAMES}|${ANY})\\b`, 'i'),
  SELL =
    /\b(deliver(?:y|ing|ed|s)?|sales?|sell(?:ing|s)?|sold|distribut\w+|deal(?:ing|er)?|traffick\w+)\b(?:\s+of\b)?/i,
  DOCTOR = /practitioner|doctor|physician|pharmac|prescri/i;
/* Possession with no amount and no intent to deliver is § 780-113(a)(16), whatever the drug. Marijuana has lines of its own, and so does an inmate. */
const PLAIN = [
    `\\bsimple\\s+poss\\w*\\s+(?:of\\s+)?(?!marijuana|weed|cannabis)(?:${NAMES})\\b`,
    `(?:\\bsimple\\s+)?\\bposs(?:ession|essing|ess)?\\s+(?:of\\s+)?(?:an?\\s+)?${ANY}\\b(?!\\s*(?:with|w/|and|paraph))`,
  ].map(x => new RegExp(x, 'i')),
  INSIDE = /inmate|prison|jail|contraband/i;
const TIER = /\btier\s*(1|2|3|i{1,3}|one|two|three)\b/i,
  WHICH = {
    1: 'general impairment',
    i: 'general impairment',
    one: 'general impairment',
    2: 'high rate',
    ii: 'high rate',
    two: 'high rate',
    3: 'highest rate',
    iii: 'highest rate',
    three: 'highest rate',
  };
/* A blood alcohol number names its tier: 75 Pa.C.S. § 3802(a)(2), (b), (c), or on a boat 30 Pa.C.S. § 5502(a)(2), (a.1), (a.2). */
const BAC = /(\bbac\s*(?:of\s*|=\s*)?|^|[^\d.])0?\.(\d{2,3})\b\s*%?/i,
  BOAT = /\b(?:boat\w*|watercraft|bui)\b/i,
  DUI = /\b(dui|dwi|3802)\b/i;
const tierOf = n =>
  n < 0.08 || n > 0.5
    ? null
    : n < 0.1
    ? ['general impairment bac', '(a)(2)', '(a)(2)']
    : n < 0.16
    ? ['high rate', '(b)', '(a.1)']
    : ['highest rate', '(c)', '(a.2)'];
/* Shorthand the search does not know, in the words it does. */
export const SHORT = {
  aa: 'aggravated assault',
  aabv: 'aggravated assault by vehicle',
  aabvdui: 'aggravated assault by vehicle while dui',
  aidpi: 'accident involving death or personal injury',
  ccw: 'firearms carried without a license',
  cocf: 'criminal use of communication facility',
  cuf: 'criminal use of communication facility',
  dc: 'disorderly conduct',
  ddrd: 'drug delivery resulting in death',
  drd: 'drug delivery resulting in death',
  ftr: 'failure to register',
  gta: 'grand theft auto',
  hbv: 'homicide by vehicle',
  hbvdui: 'homicide by vehicle while dui',
  ia: 'indecent assault',
  rico: 'corrupt organizations',
  ssa: 'statutory sexual assault',
  tbut: 'theft by unlawful taking',
  tt: 'terroristic threats',
  tut: 'theft by unlawful taking',
  uua: 'unauthorized use of automobile',
  uuv: 'unauthorized use of automobile',
};
const NTH = { 1: '1st', 2: '2nd', 3: '3rd', 4: '4th' };
/* Phrases as they are said, how each is spotted, and the listing's words for it. The tests read the first column. */
export const SAID = [
  ['attempted murder 1', /\b((?:attempt|conspir|solicit)\w*\b.*\bmurder)\s*1\b/i, '$1'],
  ['murder 1, murder 2, murder 3', /\bmurder\s*([123])\b/i, (m, n) => `${NTH[n]} degree murder`],
  ['felony murder', /\bfelony[\s-]+murder\b/i, '2nd degree murder'],
  ['homicide, criminal homicide', /^(?:criminal\s+)?homicide$/i, 'murder'],
  [
    'drug-induced homicide, overdose death',
    /\b(?:drugs?|fentanyl|heroin|overdose)[\s-]+(?:induced\s+homicide|homicide|deaths?)\b|\b(?:fatal|deadly)\s+overdose\b/i,
    'drug delivery resulting in death',
  ],
  [
    'physical menace, simple assault by physical menace',
    /^(?:simple\s+assault\s+)?(?:by\s+)?physical\s+menace$|^simple\s+assault\s+(?:by\s+)?menace$/i,
    'simple assault fear of sbi',
  ],
  ['cyberstalking', /\bcyber[\s-]*stalk\w*/i, 'stalking'],
  ['hate crime', /\bhate\s+crimes?\b/i, 'ethnic intimidation'],
  ['statutory rape', /\bstat(?:utory)? rape\b/i, 'statutory sexual assault'],
  [
    'indecent assault under 13',
    /\b(assault|rape|idsi)\b(?:\s+(?:on|of|against))?(?:\s+an?)?(?:\s+(?:child(?:ren)?|minor|victim))?\s+(?:under|below|less\s+than|younger\s+than)\s+(?:age\s+)?(13|16)\b/i,
    '$1 victim <$2',
  ],
  ['public masturbation', /\b(?:public\s+masturbat\w+|masturbat\w+(?:\s+in\s+public)?)\b/i, 'indecent exposure'],
  ['hidden camera, upskirting', /\bhidden\s+cameras?\b|\bupskirt\w*/i, 'invasion of privacy'],
  ['stun gun, taser', /\b(?:stun[\s-]*guns?|tasers?)\b/i, 'electric incapacitation device'],
  [
    'unlawful possession of a firearm, prohibited person',
    /\b(?:unlawful|illegal)\s+(?:possession\s+of\s+(?:an?\s+)?(?:firearms?|guns?|handguns?)|(?:firearm|gun)\s+possession)\b|\bprohibited\s+(?:person|possessor)\b(?:\s+(?:firearms?|guns?))?/i,
    'persons not to possess',
  ],
  ['carrying concealed', /\bcarrying\s+(?:an?\s+)?concealed(?:\s+(?:weapon|gun|firearm))?\b/i, 'concealed carry'],
  [
    'weapon in prison, weapon in jail',
    /\bweapons?\s+in\s+(?:a\s+)?(?:prison|jail)\b/i,
    'weapons implements for escape',
  ],
  ['strong-arm robbery', /\bstrong[\s-]*arm(?:ed)?\s+robbery\b/i, 'robbery'],
  ['blackmail', /\bblackmail\w*/i, 'theft by extortion'],
  [
    'cable theft, utility theft, fare evasion',
    /\b(?:cable|utility|electric(?:ity)?|water)\s+theft\b|\btheft\s+of\s+(?:cable|utilit(?:y|ies)|electric(?:ity)?|water)\b|\bfare\s+evasion\b|\bfailure\s+to\s+pay\s+(?:a\s+)?fare\b/i,
    'theft of services',
  ],
  [
    'failure to return rental car',
    /\bfail(?:ure|ed|ing)?\s+to\s+return\s+(?:an?\s+)?(?:rental|rented|leased)\b(?:\s+\w+)?/i,
    'theft of leased property',
  ],
  ['counterfeit goods', /\bcounterfeit\s+(?:goods|merchandise|clothing|handbags?)\b/i, 'trademark counterfeiting'],
  [
    'elder financial abuse',
    /\belder(?:ly)?\s+financial\s+(?:abuse|exploitation)\b/i,
    'financial exploitation of older adult',
  ],
  ['money laundering', /\bmoney\s+launder\w*/i, 'dealing in proceeds'],
  ['racketeering', /\bracketeer\w*/i, 'corrupt organizations'],
  ['hacking', /\b(?:computer\s+)?hack(?:ing|ed|er)?\b/i, 'unlawful use of computer'],
  [
    'wiretapping, secret recording',
    /\bwire\s*tap\w*(?:\s+act)?\b|\bsecret(?:ly)?\s+record\w*/i,
    'interception of wire',
  ],
  [
    'leaving scene, fled the scene',
    /\b(?:leaving|left|flee(?:ing)?|fled)\s+(?:from\s+)?(?:the\s+)?(?:accident\s+)?scene\b/i,
    'leaving the scene',
  ],
  [
    'failure to stop for police, fled from police',
    /\bfled\b(?:\s+from)?|\bfail(?:ure|ed|ing)?\s+to\s+stop\s+for\s+(?:the\s+)?(?:police|cops?|an?\s+officer)\b/i,
    'fleeing',
  ],
  ['drag racing, street racing', /\b(?:drag|street|illegal)\s+rac(?:ing|e)\b/i, 'racing on highways'],
  [
    'fake license plate, fake registration, fake inspection sticker',
    /\b(?:fake|altered|forged|counterfeit)\s+(?:inspection(?:\s+stickers?)?|registration|(?:license\s+)?plates?)\b/i,
    'altered forged counterfeit documents and plates',
  ],
  ['unlicensed driver', /\bunlicensed\s+driver\b/i, 'unlicensed driving'],
  [
    'DUI with a child, DUI kid passenger',
    /\b((?:dui|dwi)(?:\s+\S+\s+off\w*)?)\s+(?:with\s+)?(?:an?\s+)?(?:child|kid|minor\s+passenger)\b(?!\s+in\b)(?:\s+passenger)?/i,
    '$1 child in car',
  ],
  ['furnishing alcohol', /\bfurnishing\s+(?:alcohol|liquor|beer)$/i, 'furnishing alcohol to minors'],
  [
    'obtaining drugs by fraud',
    /\bobtain(?:ing|ed)?\s+(?:drugs?|narcotics?|pills)\s+by\s+fraud\b/i,
    'acquisition by fraud',
  ],
  [
    'PWID second offense, PWID cocaine 2nd',
    /\b(pwid\b.*?)\s+(?:2nd|second|3rd|third|repeat)\b(?:\s+or\s+subsequent)?(?:\s+off\w*)?/i,
    '$1 subsequent',
  ],
  ['marijuana grow', /^(?:marijuana\s+|weed\s+)?grow(?:\s*(?:op|house|operation))?$/i, 'marijuana plants'],
  ['delivery', /^(?:drug\s+)?deliver(?:y|ing)$/i, 'pwid'],
  ['691.602', /(?:\b35\s*p\.?\s*s\.?\s*(?:§+\s*)?|§+\s*|(^|[^\d.]))691\.\d+(?:\([\w.]+\))*/i, '$1clean streams'],
  [
    'possession cocaine, possession marijuana',
    new RegExp(`\\bposs(?:ession|essing|ess)?\\s+(?=(?:${NAMES})\\b)`, 'i'),
    'possession of ',
  ],
];
/* Phrases whose words another statute shares. The charge each one means in court goes first, and whatever else was found stays below it. If the listing lacks one of the other words, the phrase itself, or the last column, is searched alone. */
export const FIRST = [
  [
    'aggravated assault',
    /\bagg(?:ravated)?\.?\s+assault\b(?!.*\b(?:unborn|vehicle|dui|prisoner)\b)/i,
    '18 Pa.C.S. § 2702(',
  ],
  [
    'assault with a deadly weapon',
    /^(?!.*\bsimple\b).*\bassault\b.*\b(?:deadly|dangerous)\s+weapon\b/i,
    '18 Pa.C.S. § 2702(a)(4)',
  ],
  ['corruption of minors', /\bcorrupt\w*\s+(?:of\s+)?(?:an?\s+)?minors?\b/i, '18 Pa.C.S. § 6301('],
  ['extortion', /^(?:theft\s+by\s+)?extortion$/i, '18 Pa.C.S. § 3923('],
  [
    'false ID to police',
    /\bfalse\s+(?:id|ident\w*|name)\b.*\b(?:police|officers?|cops?|law\s+enforcement)\b/i,
    '18 Pa.C.S. § 4914(',
    'false identification',
  ],
  ['instrument of crime', /\binstruments?\s+of\s+(?:a\s+)?crime\b/i, '18 Pa.C.S. § 907('],
  ['possession of stolen property', /\bstolen\s+(?:property|goods)\b/i, '18 Pa.C.S. § 3925('],
  [
    'possession of marijuana with intent',
    /^(?!.*\bparaph).*\bposs\w*\b.*\b(?:with|w\/)\s*intent\b/i,
    '35 P.S. § 780-113(a)(30)',
  ],
];
/* A citation written out in words, in the short form the search reads. The number that follows is what is looked up. */
const NUMBER = '(?=(?:§+|sec(?:tion|\\.)?s?)?\\s*\\d)',
  WRITTEN = [
    [new RegExp(`\\btit(?:le|\\.)\\s*(18|23|30|35|42|75)\\b[\\s,]*${NUMBER}`, 'i'), '$1 '],
    [/\bpa\.?\s*cons(?:olidated|\.)?\s*stat(?:utes?|s|\.)?(?:\s*ann(?:otated|\.)?)?/i, 'pa.c.s.'],
    [new RegExp(`\\bcrimes\\s+code\\b[\\s,]*${NUMBER}`, 'i'), '18 '],
    [new RegExp(`\\b(?:motor\\s+)?vehicle\\s+code\\b[\\s,]*${NUMBER}`, 'i'), '75 '],
    [/\b(18|23|30|42|75)\s*[-:]\s*(?=\d{3,4}\b)/, '$1 '],
    /* The Drug Act's own number for the offense: section 13(a)(30) of Act 64. */
    [
      /(?:\bact\s*64\b[\s,]*)?(?:§+|\bsec(?:tion|\.)?|\bcs)\s*13\s*\(?a\)?\s*\(?(1[0-9]|3[0-9])\)?(?!\d)/i,
      '35 780-113(a)($1)',
    ],
  ];
/* “dui 2” is a second offense, and so is “dui 1 prior.” Read as loose text, the number would match a subsection or a year. */
const COUNT =
  /\b(dui|dwi)\s*#?\s*([1-4])d?\b(?!\.|\s*(?:[-–%]|to\b|counts?\b|cts?\b|y(?:ea)?rs?\b|mo(?:nth)?s?\b|days?\b))(\s+off\w*)?(\s+priors?\b)?/i;
export const spoken = q =>
  SAID.reduce(
    (s, [, re, to]) => s.replace(re, to),
    WRITTEN.reduce((s, [re, to]) => s.replace(re, to), q).replace(
      COUNT,
      (m, w, n, off, prior) => `${w} ${NTH[Math.min(4, +n + (prior ? 1 : 0))]} offense`,
    ),
  )
    .replace(/\b[a-z]+\b/gi, w => (Object.hasOwn(SHORT, w.toLowerCase()) ? SHORT[w.toLowerCase()] : w))
    .replace(/\b(by vehicle)[\s-]+dui\b/i, '$1 while dui');
/* What happened, as a person tells it, in words the listing has. Only retail, library and mail theft have a step for a first offense, so “first” is left out of any other theft. A number alone after a theft is its amount, unless the listing has that number as a section. A gun with no permit is § 6106. */
const THEFT = /\b(?:theft|shoplift\w*|stole|stolen|steal\w*)\b/i,
  STEPS = /\b(?:retail|shoplift\w*|library|mail)\b/i,
  A_FIRST = /\b(?:an?\s+)?(?:1st|first)\b(?!\s+degree)(?:[\s-]+(?:offen[sc]e|time))?/i,
  ALONE = /\s(\d+k|\d[\d,]+(?:\.\d\d)?)(?=$|\s+(?:1st|first|2nd|second|3rd|third)\b)/i,
  A_CAR = /\btheft\s+of\s+(?:(?:an?|the|his|her)\s+)?(?:car|truck|van|suv|motorcycle)\b/i,
  OF_AMOUNT = /\b(?:of|for)\s+(?=(?:(?:under|below|less than|over|above|more than|at least|about|around)\s+)?\$)/i,
  GUN = /\b(?:(?:hand)?guns?|firearms?|pistols?|revolvers?|concealed|carry(?:ing)?)\b/i,
  NO_PERMIT =
    /(?:\bwith\s+|\bw\/\s*)?(?:\bno|\bwithout|\bw\/o)\s+(?:(?:an?|any|valid)\s+)*(?:(?:(?:hand)?gun|firearms?|carry)\s+)?(?:permit|licen[sc]e)\b(?:\s+to\s+carry\b)?|\bunlicen[sc]ed\b/i;
let sections;
const isSection = n => (sections ||= new Set(getIndex().list.map(e => e.key.split('(')[0]))).has(n.replace(/,/g, ''));
export function told(asked) {
  let q = asked.replace(/\$?\s*\b(\d[\d,]*(?:\.\d+)?)\s*(?:dollars?|bucks)\b/i, ' $$$1');
  if (THEFT.test(q)) {
    if (!STEPS.test(q)) q = q.replace(A_FIRST, ' ');
    if (!q.includes('$')) q = q.trim().replace(ALONE, (m, n) => (isSection(n) ? m : ' $' + n));
    q = q.replace(A_CAR, 'auto theft').replace(OF_AMOUNT, '');
  }
  if (GUN.test(q) && NO_PERMIT.test(q) && !/\bphil(?:a|ly)/i.test(q)) {
    const rest = q.replace(NO_PERMIT, ' ');
    q = (GUN.test(rest) ? rest : 'gun') + ' without license';
  }
  return q.replace(/\s+/g, ' ').trim();
}
const keep = (res, test) => ({
  ...res,
  results: res.results.filter(r => test(r.e)),
  groups: res.groups.map(g => ({ ...g, items: g.items.filter(test) })).filter(g => g.items.length),
});
const only = (res, start) => keep(res, e => e.cite.startsWith(start));
/* §§ 780-114 and 780-115 raise another drug crime. Their lines stand under that crime and name the section in the description. */
const RAISED = /(?:\b35\s*p\.?\s*s\.?\s*(?:§+\s*)?|§+\s*|(^|\D))780-11([45])(?!\d)(?:\([\w.]+\))*/i;
/* A subsection the listing does not have, such as one read from a charging document. The nearest one above it that has lines is shown, and the screen says so. */
function nearest(res, run) {
  const { title, base, key } = res.cite,
    parts = key.match(/\([^()]*\)/g) || [];
  for (let n = parts.length - 1; n >= 0; n--) {
    const shown = base + parts.slice(0, n).join(''),
      r = run((title ? title + ' ' : '') + shown);
    if (r.results.length) return { ...r, under: { asked: key, shown } };
  }
  return res;
}
/* One set of lines above another, with no line twice. */
const above = (top, rest) => {
  if (!top.results.length) return rest;
  const seen = new Set(top.results.map(r => r.e.id)),
    cites = new Set(top.groups.map(g => g.cite));
  return {
    ...rest,
    correction: rest.correction || top.correction,
    results: [...top.results, ...rest.results.filter(r => !seen.has(r.e.id))],
    groups: [...top.groups, ...rest.groups.filter(g => !cites.has(g.cite))],
  };
};
/* Lines of one section that come after its others, both in the results and in the groups the screen prints. */
const inOrder = (res, late) => {
  const order = [...new Set(res.results.map(r => r.e.cite))],
    rank = e => order.indexOf(e.cite) * 2 + late(e),
    sorted = (list, e) => [...list].sort((a, b) => rank(e(a)) - rank(e(b)));
  return {
    ...res,
    results: sorted(res.results, r => r.e),
    groups: res.groups.map(g => ({ ...g, items: sorted(g.items, e => e) })),
  };
};
/* What stands after the plain lines of its section: a homicide or an assault by vehicle that needs an additional factor, a theft that is not graded by value and, when an amount was typed, any line that names none. The search has already dropped the ranges the amount does not fit. */
const after = amount => e =>
  /\badditional factor\b/i.test(e.desc) ||
  ((amount || /^18 Pa\.C\.S\. § 39/.test(e.cite)) && !/\$/.test((e.parent ? e.parent.desc : '') + e.desc));
/* Under § 780-113(a)(30) the listing opens with sales to a minor. The number alone means the plain offense, so those lines follow it. */
const plainFirst = res => {
  const late = r => /780-11[45]/.test(r.e.desc),
    order = [...new Set(res.results.map(r => r.e.cite))],
    rank = r => order.indexOf(r.e.cite) * 2 + late(r);
  return { ...res, results: [...res.results].sort((a, b) => rank(a) - rank(b)) };
};
/* The app's own lines (unlisted.mjs) come after the listed ones. They come first where the search names a subsection or an offense that the Commission does not list, and alone where the list has only a near match. An own line that is the ordinary grade of its paragraph stands before the listed line of that paragraph, which holds only on a fact that raises it. */
let mine;
function withOwn(res, said) {
  const cite = res.cite && { title: res.cite.title, key: res.under ? res.under.asked : res.cite.key },
    {
      list: found,
      first,
      whole,
    } = ownHits(
      [...new Set(said.filter(Boolean).map(s => s.toLowerCase()))],
      cite,
      res.grade,
      (mine ||= offered(getIndex().list)),
    ),
    /* Another paragraph that the list has: its ordinary grades say nothing of the one that was typed. */
    list = whole && res.results.length && !res.under ? found.filter(e => !e.ordinary) : found;
  /* These two notes speak of an own line, so they go when none is shown. */
  if (!list.length) return { ...res, topics: res.topics.filter(t => t !== 'retail' && t !== 'dus') };
  const listed = res.close ? { results: [], groups: [] } : res,
    top = first && (!cite || !!res.under || !!res.citeNoMatch),
    leads = list.filter(e => e.ordinary && listed.groups.some(g => g.cite === e.cite)),
    apart = list.filter(e => !leads.includes(e)),
    hit = e => ({ e, score: 0, all: true }),
    groups = [...new Set(apart.map(e => e.cite))].map(c => ({
      key: 'own|' + c,
      cite: c,
      items: apart.filter(e => e.cite === c),
    })),
    join = (a, b) => (top ? [...b, ...a] : [...a, ...b]),
    led = listed.results.flatMap((r, i) => [
      ...(listed.results.findIndex(x => x.e.cite === r.e.cite) === i
        ? leads.filter(e => e.cite === r.e.cite).map(hit)
        : []),
      r,
    ]);
  return {
    ...res,
    results: join(led, apart.map(hit)),
    groups: join(
      listed.groups.map(g => ({ ...g, items: [...leads.filter(e => e.cite === g.cite), ...g.items] })),
      groups,
    ),
    topics: res.topics.filter(
      t =>
        !['vehicle', 'amount'].includes(t) &&
        (t !== 'summary' || list.length > 6) &&
        (t !== 'contempt' || !res.topics.includes('pfa')),
    ),
    close: false,
    citeNoMatch: false,
    under:
      res.under && top
        ? { ...res.under, own: true }
        : whole && !listed.results.length
        ? { asked: cite.key, shown: cite.key.split('(')[0] }
        : res.under,
  };
}
/* One number in two titles, such as 18 and 75 Pa.C.S. § 6308. A bare number names neither, so both are shown, the lower title first, and the screen says to check the title. */
function titled(res) {
  if (!res.cite || res.cite.title || res.close) return res;
  const titles = [...new Set(res.results.map(r => r.e.title))].sort((a, b) => a - b);
  if (titles.length < 2) return res;
  /* With a paragraph typed, its own lines already stand first. */
  if (res.cite.key.includes('(')) return { ...res, titles };
  const at = e => titles.indexOf(e.title);
  return {
    ...res,
    titles,
    results: [...res.results].sort((a, b) => at(a.e) - at(b.e)),
    groups: [...res.groups].sort((a, b) => at(a.items[0]) - at(b.items[0])),
  };
}
/* “A.1” on a docket sheet can be (a.1) or (a)(1), and in some sections these are two offenses: 18 Pa.C.S. §§ 2709 and 3124.2, 30 Pa.C.S. § 5502. Marks in parentheses are exact. Where a point stands between bare marks, every way to read them is given here, and none is taken as the right one.
   typed: the marks as they were typed. reads: each way to write them out. put(read): the search with one of them in their place. */
const SECTION = /(?:^|[\s§-])((?:780-)?\d{3,4}(?:\.\d+)?)(?!\d)/,
  EXACT = /^[\s§]*\(([a-z0-9.]{1,6})\)/i,
  BARE = /^[\s§]*([a-z0-9.]+)(?=[\s(*]|$)/i,
  NO_MARK = /^[\s§]*(?:[fm]\s*-?\s*[123]\b|\d+(?:st|nd|rd|th)\b)/i,
  MARK = /^(?:[a-z]|[ivx]+|\d{1,3})$/i;
export function pointed(asked) {
  const m = SECTION.exec(asked);
  if (!m) return null;
  const from = m.index + m[0].length,
    rest = asked.slice(from),
    marks = [];
  let at = 0,
    start = null,
    point = false;
  for (;;) {
    const left = rest.slice(at),
      exact = EXACT.exec(left),
      bare = !exact && !NO_MARK.test(left) && BARE.exec(left),
      pieces = exact ? [exact[1]] : bare ? bare[1].match(/\.|[a-z]+|\d+/gi) : [];
    if (!pieces.length || (bare && !pieces.every(x => x === '.' || MARK.test(x)))) break;
    for (const x of pieces)
      if (x === '.' && bare) point = true;
      else {
        marks.push({ x: x.toLowerCase(), exact: !!exact, point });
        point = false;
      }
    start ??= at + left.search(/[^\s§]/);
    at += (exact || bare)[0].length;
  }
  /* A letter or a number, a point and a number can be one mark: (a.1), (1.1). */
  const joins = (a, b) => b && b.point && !a.exact && !b.exact && /^(?:[a-z]|\d+)$/.test(a.x) && /^\d+$/.test(b.x),
    ways = i =>
      i >= marks.length
        ? ['']
        : [
            ...(joins(marks[i], marks[i + 1]) ? ways(i + 2).map(w => `(${marks[i].x}.${marks[i + 1].x})${w}`) : []),
            ...ways(i + 1).map(w => `(${marks[i].x})${w}`),
          ],
    reads = ways(0);
  return reads.length < 2
    ? null
    : {
        base: m[1],
        typed: rest.slice(start, at).trim(),
        reads,
        put: read => `${asked.slice(0, from)}${read} ${rest.slice(at)}`.trim(),
      };
}
/* The lines under one reading, listed or the app's own, for each title that has them. */
const under = asked => {
  const { title, key } = Logic.parseCitation(spoken(asked)),
    by = new Map();
  for (const e of [...getIndex().list, ...(mine ||= offered(getIndex().list))])
    if (
      !e.removed &&
      !repeats().has(e.id) &&
      (!title || e.title === title) &&
      (Logic.keyMatches(e.key, key) || (e.title === '35' && Logic.keyMatches(e.key, '780-' + key)))
    )
      by.set(e.title, [...(by.get(e.title) || []), e]);
  return [...by.values()];
};
/* opts.read: the reading that someone chose for a subsection typed with a point. Without one, the readings that have a line are named and no line is shown. */
export function find(asked, opts) {
  const p = pointed(asked);
  if (!p) return search(asked, opts);
  if (p.reads.includes(opts?.read))
    return { ...search(p.put(opts.read), opts), chose: { typed: p.typed, read: opts.read } };
  const listed = p.reads.flatMap(read =>
    under(p.put(read)).map(lines => ({ read, cite: lines[0].cite.replace(/§.*$/, '§ ') + p.base + read, lines })),
  );
  if (listed.length) {
    const none = p.reads.filter(r => !listed.some(x => x.read === r));
    return {
      results: [],
      groups: [],
      topics: [],
      close: false,
      cite: null,
      grade: null,
      correction: null,
      amount: false,
      which: { typed: p.typed, base: p.base, reads: p.reads, listed, none },
    };
  }
  /* No reading has a line. The nearer family may belong to the wrong one, so the whole section is shown. */
  const whole = search(p.put(''), opts);
  return whole.cite && whole.results.length && !whole.close
    ? { ...whole, under: { asked: `${p.base} ${p.typed}`, shown: p.base } }
    : search(asked, opts);
}
function search(asked, opts) {
  const meant = opts?.noCorrection ? asked : asked.replace(/\bth(?:ie|ei)f\b/gi, 'theft'),
    q = told(meant);
  return withRetail(lookUp(asked, meant, q, opts), q, opts);
}
/* Retail theft: every line that the words of the search do not rule out, in the order of its steps (retail.js). The words that name a fact are left out of the matching, or a firearm at $500 would match nothing. */
function withRetail(res, q, opts) {
  const typed = retailWords(q, res.correction?.corrected);
  if (!typed) return res;
  const wide = typed.rest === q ? res : lookUp(typed.rest, typed.rest, typed.rest, opts),
    hits = new Map(wide.results.map(r => [r.e, r])),
    lines = [...hits.keys()].filter(isRetail),
    listed = lines.filter(e => !e.own);
  if (wide.close || lines.length <= hits.size * 0.6) return res;
  if (listed.length && listed.every(e => /disaster/.test(e.desc))) return res;
  const retail = { typed, lines },
    others = res.close ? [] : res.results.filter(r => !isRetail(r.e)),
    results = [...retailLeft(retail).left.map(e => hits.get(e) || { e, score: 0, all: true }), ...others],
    cites = [...new Set(results.map(r => r.e.cite))];
  return {
    ...res,
    close: false,
    results,
    groups: cites.map(cite => ({ key: cite, cite, items: results.map(r => r.e).filter(e => e.cite === cite) })),
    /* What these two notes say, the page now asks. */
    topics: res.topics.filter(t => t !== 'retail' && t !== 'amount'),
    retail,
  };
}
function lookUp(asked, meant, q, opts) {
  const amount = /\$\s*\d/.test(q),
    late = after(amount);
  let res = look(q, opts);
  if (meant !== asked || res.correction)
    res = { ...res, correction: { typed: asked, corrected: res.correction ? res.correction.corrected : meant } };
  if (res.cite && !/minor|child|school|juvenile|780-11[45]/i.test(asked)) res = plainFirst(res);
  if (res.results.some(r => late(r.e))) res = inOrder(res, late);
  return { ...titled(withOwn(res, [asked, q, spoken(q), res.correction && res.correction.corrected])), amount };
}
function look(asked, opts) {
  const q = spoken(asked),
    run = x => {
      const r = Logic.search(getIndex(), x, opts);
      return { ...r, results: r.results.filter(k => !repeats().has(k.e.id)) };
    };
  const tier = q.match(TIER),
    bac = q.match(BAC),
    dui = DUI.test(q),
    boat = BOAT.test(q),
    at = bac && (dui || boat || /\bbac\b/i.test(q)) && tierOf(+`.${bac[2]}`);
  if (tier && dui) return run(q.replace(TIER, WHICH[tier[1].toLowerCase()]));
  const raised = !/780-113/.test(q) && q.match(RAISED);
  if (raised) {
    const found = keep(run(q.replace(RAISED, '$1 35 780-113 ')), e => e.desc.includes('780-11' + raised[2]));
    if (found.results.length) return found;
  }
  if (at) {
    const words = q.replace(BAC, (_, before) => (before.length > 1 ? '' : before) + ` ${at[0]} `),
      found = boat
        ? only(run('watercraft ' + words.replace(BOAT, ' ').replace(DUI, ' ')), '30 Pa.C.S. § 5502' + at[2])
        : only(run((dui ? '' : 'dui ') + words), '75 Pa.C.S. § 3802' + at[1]);
    if (found.results.length) return found;
  }
  const first = FIRST.find(([, re]) => re.test(q)),
    plain = !INSIDE.test(q) && PLAIN.find(re => re.test(q));
  let res = run(q);
  if (res.citeNoMatch && res.cite) return nearest(res, run);
  if (first) {
    const mine = only(res, first[2]);
    res = mine.results.length
      ? above(mine, res)
      : { ...above(only(run(first[3] || first[0]), first[2]), res), close: false };
  }
  if (plain) {
    const simple = run(q.replace(plain, 'simple possession'));
    if (simple.results.length && !simple.close) res = res.close ? simple : above(simple, res);
  }
  if (/\bdwe\b|deadly weapon|enhancement/i.test(q)) return { ...res, topics: ['weapon', ...res.topics] };
  if (!SELL.test(q) || !DRUG.test(q) || DOCTOR.test(q) || /\bdeath\b/i.test(q)) return res;
  /* A street sale is charged under (a)(30). The practitioner lines share its words but not its facts. */
  const street = run(q.replace(SELL, 'pwid ').replace(new RegExp(`\\b${ANY}`, 'i'), ' '));
  return !street.results.length || street.close ? res : { ...above(street, res), close: false };
}
/* A DUI search is narrowed by the kind of DUI, which is what the case turns on. Every line under § 3802 carries the same few grades. */
const KINDS = [
  ['Refusal', /refus/i],
  ['Highest', /highest rate/i],
  ['High', /high rate/i],
  ['Drugs', /controlled|metabolite|solvent|\bdrug/i],
  ['General', /./],
];
/* A search for drug delivery is narrowed by the drug. The listing puts the largest amount of heroin first, whatever was meant. */
const DRUGS = [
  ['Fentanyl', /fentanyl/i],
  ['Heroin', /heroin/i],
  ['Cocaine', /cocaine/i],
  ['Meth', /methamphetamine/i],
  ['Marijuana', /marijuana/i],
  ['Other narcotics', /other narcotics/i],
  ['MDMA', /\bMDMA\b/],
  ['PCP', /\bPCP\b/],
  ['Other', /./],
];
const kindIn = (kinds, cite) => e =>
  cite.test(e.cite) ? kinds.find(k => k[1].test((e.parent ? e.parent.desc + ' ' : '') + e.desc))[0] : null;
export const duiKind = kindIn(KINDS, /^75 Pa\.C\.S\. § 3802/),
  drugKind = kindIn(DRUGS, /^35 P\.S\. § 780-113/);
export const NO_GRADE = 'No grade';
const BY = [
  ['kind of DUI', duiKind, ['General', 'High', 'Highest', 'Drugs', 'Refusal']],
  ['drug', drugKind, DRUGS.map(k => k[0])],
];
/* Every line stands under one chip, so a chip never hides a line without a word: what has no kind of its own is “Other”, and what has no grade, of its own or from the line above it, is “No grade”. */
export const filterOf = list => {
  for (const [name, kind, order] of BY) {
    const named = new Set(list.map(kind).filter(k => k && k !== 'Other'));
    if (named.size > 1 && list.filter(kind).length > list.length * 0.6) {
      const of = e => kind(e) || 'Other',
        found = new Set(list.map(of));
      return { name, of, all: [...new Set([...order, 'Other'])].filter(k => found.has(k)) };
    }
  }
  const of = e => e.grade || e.parent?.grade || NO_GRADE,
    found = new Set(list.map(of));
  return {
    name: 'grade',
    of,
    all: [...[...found].filter(k => k !== NO_GRADE).sort(), ...(found.has(NO_GRADE) ? [NO_GRADE] : [])],
  };
};
