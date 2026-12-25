/* The ways to clear a conviction from a record, each by itself: automatic limited access after 7 or 10 years, a petition after 7 or 10 years, a conditional pardon, an unconditional pardon, and expungement at age 70.
 * 18 Pa.C.S. §§ 9102, 9122, 9122.1 to 9122.4, read in the official text, December 2026.
 * Nothing here gives a date or a promise. A blank fact is named in "missing" and is never read as "no". A question that no court has answered stays "not settled", whatever the facts.
 *
 * answer: 'barred', 'not settled', 'not yet', 'cannot tell', 'may be possible' (a court or an agency still acts), or 'applies' (a pardon of that kind was granted). A known bar outweighs an open question, and that outweighs a period that has not run.
 *
 * A conviction is recordOf(view) with { convicted, docket, otn, minimum, maximum }: the day of the conviction (plea or verdict, sentence or last disposition: which one starts the years is not settled, so give the latest), the docket and offense tracking number, and the sentence imposed on that count in months (0 for probation alone). related: true for another docket that came from the same events.
 * facts: { on: the day to test, later: [{ date, max, ... }] or null, restitution: the amount still owed, fee: paid or not, vacated: whether a court ever vacated an order for limited access,
 *   pardon: 'none', 'asked', 'granted' (kind not known), 'conditional', 'unconditional' or '', age, released: the last day of confinement or supervision, supervision: 'ended', 'open', 'none' (never confined or supervised) or '', arrests: [days] or null, prosecutions: [days] or null }.
 * A later conviction that matters by its kind carries the fields of recordOf too. */
import { subjectOf } from './consequences.mjs';
import { addMonths } from './supervision.mjs';
const blank = x => x === null || x === undefined || x === '';
/* true, false, or null where the facts do not tell. */
const some = (l, f) =>
    l.reduce((was, x) => {
      const now = f(x);
      return was === true || now === true ? true : was === null || now === null ? null : false;
    }, false),
  reaches = (x, months) =>
    blank(x.max) ? null : x.max >= months ? true : (blank(x.most) ? x.max : x.most) >= months ? null : false,
  over = (x, months) => reaches(x, months + 1),
  /* A later conviction may come with its date and maximum alone. Under two years its kind changes nothing here. */
  has = (x, k) => (x[k] === undefined ? (reaches(x, 24) === false ? false : null) : x[k]);

/* ---- what the listing says about one conviction ---- */
const LONG_DRUG = 84; // 18 Pa.C.S. § 106(b)(4): a maximum of not more than 7 years is a felony of the third degree
export function recordOf(view) {
  const s = subjectOf(view.row, view.info),
    n = parseFloat(s.section),
    crimes = s.title === '18',
    within = (a, b) => crimes && n >= a && n < b,
    at = re => crimes && re.test(s.key),
    drug = s.title === '35' && /^780-113(?![.\d])/.test(s.key),
    murder = s.grade === 'murder' || at(/^(?:2502|2704)(?!\d)/),
    felony = murder || /^f/.test(s.grade) || at(/^6318(?!\d)/) || (drug && !s.grade && s.maxMost > 24),
    minors = at(/^6301(?!\d)/);
  return {
    drug,
    grade: s.grade,
    murder,
    felony,
    misdemeanor: !felony && (/^m/.test(s.grade) || (drug && !s.grade)),
    max: s.unknown ? null : s.max,
    most: s.unknown ? null : s.maxMost,
    inchoate: s.inchoate,
    person: within(2301, 3300), // Article B of Part II
    family: within(4301, 4400), // Article D
    guns: within(6101, 6200),
    registrable: s.tier.answer === 'yes' ? true : s.tier.answer === 'no' ? false : null,
    threats: at(/^2706(?!\d)/),
    minors,
    minorsFirst: minors && /^6301\(a\)\(1\)/.test(s.key),
    animal: at(/^5533(?!\d)/),
    six: at(/^(?:3127|3129|4915\.1|4915\.2|5122|5510|5515)(?![\d.])/),
    property:
      within(3304, 3305) ||
      within(3503, 3504) ||
      within(3901, 4000) ||
      within(4101, 4200) ||
      (s.title === '62' && s.section === '481'),
  };
}

/* 18 Pa.C.S. § 9102: a qualifying offense is one under § 13 of the Drug Act, unless a minimum of 30 months or more or a maximum of 60 months or more was imposed on it. Either limit alone defeats it. Whether a sentence after revocation is the one "imposed on the offense" is open. */
export function qualifying({ drug, minimum, maximum, revoked = false }) {
  if (!drug || (!blank(minimum) && minimum >= 30) || (!blank(maximum) && maximum >= 60)) return 'no';
  if (revoked) return 'review';
  return blank(minimum) || blank(maximum) ? 'open' : 'yes';
}
/* §§ 9122.1(b.1), 9122.3(a.1): counts on one docket with one offense tracking number are one conviction. For automatic sealing that ends where the docket holds more than two felonies. least and most: how few and how many convictions the counts can be while a docket or number is blank. */
export function counted(list, { cap = false } = {}) {
  const known = x => !blank(x.docket) && !blank(x.otn),
    felonies = d => list.filter(x => x.felony && x.docket === d).length,
    loose = list.filter(x => x.felony && blank(x.docket)).length,
    split = (x, extra) => cap && !blank(x.docket) && felonies(x.docket) + extra > 2,
    groups = [];
  let apart = 0;
  for (const x of [...list].sort((a, b) => known(b) - known(a))) {
    if (split(x, 0)) {
      apart++;
      continue;
    }
    const g = groups.find(
      g =>
        (blank(g.docket) || blank(x.docket) || g.docket === x.docket) &&
        (blank(g.otn) || blank(x.otn) || g.otn === x.otn),
    );
    if (!g) groups.push({ docket: x.docket, otn: x.otn });
    else {
      if (blank(g.docket)) g.docket = x.docket;
      if (blank(g.otn)) g.otn = x.otn;
    }
  }
  const seen = new Set();
  let most = 0;
  for (const x of list) {
    const key = x.docket + '|' + x.otn;
    if (known(x) && !split(x, loose) && seen.has(key)) continue;
    seen.add(key);
    most++;
  }
  return { least: groups.length + apart, most };
}

/* ---- one way, weighed ---- */
const DECIDES = 'The court decides, and it may refuse. Sealing does not erase the conviction.',
  PROCESS =
    'The courts and the State Police process these records, so check whether an order was entered. Sealing does not erase the conviction.',
  FEE = 'the $132 fee, due when the petition is filed, 42 Pa.C.S. § 1725.7(a)',
  RESTITUTION = 'payment of all court-ordered restitution',
  NUMBERS = 'the docket and offense tracking number of each count',
  KINDS = 'the offense, grade and maximum of each other conviction',
  SENTENCE = 'the minimum and maximum sentence imposed on each Drug Act count';
function weigh(id, clock, cite, w, may) {
  const pick = l => [...new Set(l.filter(Boolean))],
    [bars, open, wait, lack] = ['bars', 'open', 'wait', 'lack'].map(k => w[k]),
    said = l => pick(l.map(x => x.why)).join(' '),
    answer = bars.length
      ? 'barred'
      : open.length
      ? 'not settled'
      : wait.length
      ? 'not yet'
      : lack.length
      ? 'cannot tell'
      : 'may be possible';
  return {
    id,
    answer,
    missing: bars.length ? [] : pick([...wait.map(x => x.missing), ...lack.map(x => x.missing), ...(w.owed || [])]),
    clock,
    why:
      said({ barred: bars, 'not settled': open, 'not yet': wait, 'cannot tell': lack }[answer] || []) ||
      (answer === 'cannot tell' ? 'A fact that decides it is missing.' : may),
    cite,
  };
}
const sheet = () => {
  const w = { bars: [], open: [], wait: [], lack: [] };
  return {
    ...w,
    bar: why => w.bars.push({ why }),
    doubt: why => w.open.push({ why }),
    later: (why, missing) => w.wait.push({ why, missing }),
    ask: missing => w.lack.push({ missing }),
  };
};
/* A bar that is known, or a fact that would decide it. */
const barIf = (w, held, why, missing) => (held === true ? w.bar(why) : held === null ? w.ask(missing) : 0);

/* The years free of conviction run from the latest conviction for an offense punishable by a year or more. The sections do not say which years count, so a full period that ended before a later conviction is left open. */
function clean(w, years, r, convictions, f) {
  if (blank(f.on)) w.ask('the day to test');
  if (blank(r.convicted)) w.ask('the date of the conviction');
  if (blank(f.later)) w.ask('each later conviction, with its date and maximum');
  const days = [];
  let short = false;
  for (const x of convictions) {
    const long = x === r ? true : reaches(x, 12);
    if (long === false) continue;
    if (blank(x.convicted)) {
      if (x !== r) w.ask('the date of each other conviction');
      continue;
    }
    if (long && !blank(r.convicted) && x.convicted >= r.convicted) days.push(x.convicted);
    if (blank(f.on) || f.on >= addMonths(x.convicted, years * 12)) continue;
    if (long) short = true;
    else w.ask('the maximum for each later conviction');
  }
  days.sort();
  if (short && days.some((d, i) => i && d >= addMonths(days[i - 1], years * 12)))
    w.doubt(
      'A full period free of conviction ended before a later conviction. Whether that period still counts is not settled. Giulian, 141 A.3d 1262 (Pa. 2016), read like words for summary offenses to allow any full period.',
    );
  else if (short)
    w.later(
      `The ${years} years free of conviction for an offense punishable by a year or more have not passed.`,
      `${years} full years free of such a conviction`,
    );
}
function money(w, f, petition) {
  if (blank(f.restitution)) w.ask(RESTITUTION);
  else if (f.restitution > 0) w.later('Restitution is still owed.', RESTITUTION);
  if (petition) {
    if (blank(f.fee)) w.ask(FEE);
    else if (!f.fee) w.later('The fee is not paid.', FEE);
  } else if (!f.fee)
    w.owed = ['the fee, owed once restitution is paid. Whether automatic sealing waits for it is not settled'];
}

/* ---- § 9122.1(b): who and what a petition does not reach ---- */
function petitionBars(w, r, all, f) {
  /* (b)(1): the offense itself, and an attempt, conspiracy or solicitation of one. */
  const long = over(r, 24),
    kind = (r.person && !(r.threats && r.misdemeanor)) || r.family || r.guns || r.minorsFirst || r.registrable;
  if (kind !== false && long !== false)
    barIf(
      w,
      kind && long ? true : null,
      'The offense is punishable by more than 2 years and involves danger to the person, the family, firearms, a registrable sexual offense or corruption of minors, § 9122.1(b)(1).',
      'the maximum for this offense, and whether it is a registrable sexual offense',
    );
  /* (b)(2)(i): the person, for good. The record itself counts. */
  barIf(
    w,
    some(all, x => (has(x, 'murder') || x.grade === 'f-1' ? true : reaches(x, 240))),
    'Murder, a first-degree felony or an offense punishable by 20 years or more bars every petition for good, § 9122.1(b)(2)(i).',
    KINDS,
  );
  if (all.some(x => x.drug && x.felony && x.grade === 'f' && x !== r && over(x, 120)))
    w.doubt(
      'Whether 18 Pa.C.S. § 106(b) makes a Drug Act felony with a maximum over 10 years a first-degree felony, which would bar every petition, is not settled.',
    );
  /* (b)(2)(ii) and (iii): the person, for 15 or 10 years from the other conviction. */
  const inside = (x, months) => (blank(x.convicted) || blank(f.on) ? null : f.on < addMonths(x.convicted, months)),
    both = (a, b) => (a === false || b === false ? false : a === null || b === null ? null : true),
    grave = x =>
      both(
        x.felony === undefined ? reaches(x, 84) : x.felony || reaches(x, 84),
        some(['person', 'family', 'guns', 'registrable'], k => has(x, k)),
      ),
    listed = x => has(x, 'six'),
    c = r.drug
      ? ' Section 9122.3(c) says that an offense eligible for automatic sealing is also eligible for a petition. Whether that lifts this bar for a Drug Act record is not settled.'
      : '';
  const hold = (held, why, missing) =>
    held === true ? w.later(why, 'the end of that period') : held === null ? w.ask(missing) : 0;
  hold(
    some(all, x => both(grave(x), inside(x, 180))),
    'A felony, or an offense punishable by 7 years or more, that involves danger to the person, the family, firearms or a registrable sexual offense bars every petition for 15 years, § 9122.1(b)(2)(ii)(A).' +
      c,
    KINDS,
  );
  hold(
    some(all, x => both(both(listed(x), !x.inchoate), inside(x, 180))),
    'Indecent exposure, or another offense on the short list in § 9122.1(b)(2)(ii)(C), bars every petition for 15 years.' +
      c,
    KINDS,
  );
  if (some(all, x => both(both(listed(x), !!x.inchoate), inside(x, 180))))
    w.doubt(
      'Whether an attempt at an offense on the short list in § 9122.1(b)(2)(ii)(C) brings the 15-year bar is not settled.',
    );
  const number = (months, test, n) => {
    const l = all.map(x => [x, both(test(x), inside(x, months))]),
      least = counted(l.filter(([, v]) => v === true).map(([x]) => x)).least,
      most = counted(l.filter(([, v]) => v !== false).map(([x]) => x)).most;
    return least >= n ? true : most >= n ? null : false;
  };
  hold(
    number(180, x => reaches(x, 24), 4),
    'Four or more offenses punishable by 2 years or more bar a petition for 15 years, § 9122.1(b)(2)(ii)(B).' + c,
    NUMBERS,
  );
  hold(
    number(120, x => over(x, 24), 2),
    'Two or more offenses punishable by more than 2 years bar a petition for 10 years, § 9122.1(b)(2)(iii).' + c,
    NUMBERS,
  );
}

/* ---- § 9122.3(a)(2): what ends automatic sealing for the person ---- */
const PERSON = {
  felony: 'A felony that is not a qualifying Drug Act offense ends it at any time, § 9122.3(a)(2)(i).',
  two: 'Two or more offenses punishable by more than 2 years end it at any time, § 9122.3(a)(2)(ii).',
  four: 'Four or more offenses punishable by a year or more end it at any time, § 9122.3(a)(2)(iii).',
  six: 'Indecent exposure, or another offense on the short list in § 9122.3(a)(2)(iv), ends it at any time.',
};
function personBars(all) {
  const felony = x => {
      if (x.felony === undefined) return over(x, 24) === false ? false : null;
      if (!x.felony) return false;
      const q = qualifying(x);
      return q === 'no' ? true : q === 'yes' ? false : null;
    },
    number = (test, n) => {
      const { least } = counted(
          all.filter(x => test(x) === true),
          { cap: true },
        ),
        { most } = counted(
          all.filter(x => test(x) !== false),
          { cap: true },
        );
      return least >= n ? true : most >= n ? null : false;
    };
  return [
    ['felony', some(all, felony), all.some(x => x.drug && x.felony && felony(x) === null) ? SENTENCE : KINDS],
    ['six', some(all, x => (has(x, 'six') && x.inchoate ? false : has(x, 'six'))), KINDS],
    ['two', number(x => over(x, 24), 2), NUMBERS],
    ['four', number(x => reaches(x, 12), 4), NUMBERS],
    ['attempt', all.some(x => x.six && x.inchoate), KINDS],
  ];
}
/* § 9122.3(b): counts on one docket with one tracking number are one case. A second tracking number on that docket, or a related docket, is left open. */
const sameCase = (r, x) => {
  if (x.related) return 'open';
  if (blank(r.docket) || blank(x.docket)) return null;
  if (r.docket !== x.docket) return false;
  return blank(r.otn) || blank(x.otn) ? null : r.otn === x.otn ? true : 'open';
};
const caseTrigger = x =>
  some(['person', 'family', 'guns', 'registrable', 'animal', 'minors', 'six'], k => has(x, k)) === true
    ? true
    : reaches(x, 60);

function automatic(id, r, others, all, f) {
  const w = sheet(),
    ten = id === 'automatic-10',
    years = ten ? 10 : 7;
  if (ten) {
    if (!r.drug) w.bar('It is only for an offense under § 13 of the Drug Act, § 9122.2(a)(1.1).');
    else {
      const q = qualifying(r);
      if (q === 'no')
        w.bar(
          'A minimum of 30 months or more, or a maximum of 60 months or more, on this count takes it out of the definition in § 9102.',
        );
      else if (q === 'open') w.ask(SENTENCE);
      else if (q === 'review')
        w.doubt('Whether a sentence after revocation is the one “imposed on the offense” under § 9102 is not settled.');
    }
  } else {
    const short = reaches(r, 25);
    if (!r.misdemeanor || (short === true && !/^m-[23]$/.test(r.grade)))
      w.bar(
        'It is only for a misdemeanor of the second or third degree, or one punishable by 2 years or less, § 9122.2(a)(1).',
      );
    else if (short === null) w.ask('the maximum for this offense');
    barIf(
      w,
      some(['person', 'family', 'guns', 'registrable', 'animal', 'minors'], k => r[k]),
      'The offense is in a group that § 9122.3(a)(1) shuts out of automatic sealing.',
      'whether this is a registrable sexual offense',
    );
  }
  /* The bars on the person. Section 9122.3(a) names only the 7-year path, and § 9122.2(a)(1.1) opens with "Subject to the exceptions under section 9122.3". */
  for (const [k, held, missing] of personBars(all)) {
    if (k === 'attempt') {
      if (held)
        w.doubt(
          'Whether an attempt at an offense on the short list in § 9122.3(a)(2)(iv) ends automatic sealing is not settled.',
        );
    } else if (!ten) barIf(w, held, PERSON[k], missing);
    else if (held === true)
      w.doubt(
        'Another conviction ends the 7-year path under § 9122.3(a)(2). Whether it also closes the separate 10-year path in § 9122.2(a)(1.1) is not settled.',
      );
    else if (held === null) w.ask(missing);
  }
  /* The bar for one case. Its last sentence, "This subsection shall not apply to a qualifying offense," does not say which record it protects. */
  for (const x of others) {
    const trigger = caseTrigger(x),
      same = sameCase(r, x);
    if (trigger === false || same === false) continue;
    if (x.drug) {
      /* Two qualifying drug offenses do not block each other on any reading, and a drug sentence over the limits is a bar on the person. */
      const q = qualifying(x);
      if (r.drug || q === 'no') continue;
      if (q === 'open') {
        w.ask(SENTENCE);
        continue;
      }
    }
    if (trigger === null) w.ask(KINDS);
    else if (same === null) w.ask(NUMBERS);
    else if (r.drug || x.drug)
      w.doubt(
        'An offense in the same case punishable by 5 years or more, or listed in § 9122.3(a), ends automatic sealing. Section 9122.3(b) adds that this does not apply to “a qualifying offense,” and which record those words protect is not settled.',
      );
    else if (same === 'open')
      w.doubt(
        'Whether a second offense tracking number, or a related docket, is “the same case” under § 9122.3(b) is not settled.',
      );
    else
      w.bar(
        'An offense in the same case is punishable by 5 years or more, or is listed in § 9122.3(a), and that ends automatic sealing, § 9122.3(b).',
      );
  }
  if (blank(f.vacated)) w.ask('whether a court ever vacated an order for limited access, § 9122.4');
  else if (f.vacated)
    w.doubt(
      'A court vacated an earlier order for limited access, and § 9122.2(a) takes that person out of automatic sealing. An attorney should read that order.',
    );
  clean(w, years, r, all, f);
  money(w, f, false);
  return weigh(
    id,
    `${years} years free of conviction for an offense punishable by a year or more`,
    ten ? '18 Pa.C.S. §§ 9102, 9122.2(a)(1.1), 9122.3' : '18 Pa.C.S. §§ 9122.2(a)(1), 9122.3',
    w,
    PROCESS,
  );
}
function petition(id, r, all, f) {
  const w = sheet(),
    ten = id === 'petition-10',
    years = ten ? 10 : 7;
  if (ten) {
    if (!r.felony || !(r.drug || r.property) || /^f-[12]$/.test(r.grade) || r.murder)
      w.bar(
        'It is only for a third-degree felony of theft, forgery, fraud, criminal mischief or trespass, or a qualifying Drug Act felony, § 9122.1(a.1).',
      );
    else if (r.drug) {
      const q = qualifying(r);
      if (q === 'no')
        w.bar(
          'A minimum of 30 months or more, or a maximum of 60 months or more, on this count takes it out of the definition in § 9102.',
        );
      else if (q === 'open') w.ask(SENTENCE);
      else if (q === 'review')
        w.doubt('Whether a sentence after revocation is the one “imposed on the offense” under § 9102 is not settled.');
      if (r.grade !== 'f-3' && over(r, LONG_DRUG))
        w.doubt(
          'The Drug Act gives this felony no degree. Whether 18 Pa.C.S. § 106(b) makes a felony with a maximum over 7 years one of the first or second degree, which § 9122.1(a.1) leaves out, is not settled.',
        );
    }
  } else if (r.felony) {
    const five = over(r, 60);
    if (!r.drug || /^f-/.test(r.grade) || five === true)
      w.bar('It is only for a misdemeanor, or an ungraded offense with a maximum of 5 years or less, § 9122.1(a).');
    else {
      if (five === null) w.ask('the maximum for this offense');
      w.doubt(
        'Whether the wait is 7 or 10 years is not settled. Section 9122.1(a) speaks of an “ungraded offense.” Section 9122.1(a.1) puts a qualifying Drug Act offense among the felonies.',
      );
    }
  } else if (!r.misdemeanor) w.ask('the grade and maximum of this offense');
  petitionBars(w, r, all, f);
  clean(w, years, r, all, f);
  money(w, f, true);
  return weigh(
    id,
    `${years} years free of conviction for an offense punishable by a year or more`,
    ten ? '18 Pa.C.S. §§ 9102, 9122.1(a.1), (b)' : '18 Pa.C.S. § 9122.1(a), (b)',
    w,
    DECIDES,
  );
}

/* ---- pardons ---- */
function pardon(id, f) {
  const kind = id === 'conditional-pardon' ? 'conditional' : 'unconditional',
    cond = kind === 'conditional',
    base = {
      id,
      clock: 'No waiting period is stated',
      cite: cond ? '18 Pa.C.S. § 9122.2(a)(4)' : '18 Pa.C.S. § 9122(a)(2.1), (a.1)',
      missing: [],
    },
    effect = cond
      ? 'A conditional pardon makes this conviction subject to limited access. Section 9122.2(b) names no continuing step for it, so check whether an order was entered. Limited access does not erase the conviction.'
      : 'An unconditional pardon requires expungement. The Board of Pardons reports it each quarter, and the court enters the order.';
  if (f.pardon === kind) return { ...base, answer: 'applies', why: effect };
  if (blank(f.pardon))
    return { ...base, answer: 'cannot tell', missing: ['whether a pardon was granted'], why: effect };
  if (f.pardon === 'granted')
    return {
      ...base,
      answer: 'cannot tell',
      missing: ['whether the pardon is conditional or unconditional'],
      why: effect,
    };
  return {
    ...base,
    answer: 'not yet',
    missing: [`${cond ? 'a conditional' : 'an unconditional'} pardon`],
    why: effect,
  };
}

/* ---- § 9122(b)(1): age 70 ---- */
function seventy(f) {
  const w = sheet(),
    need = '10 full years after the last day of confinement or supervision, with no arrest and no prosecution';
  if (blank(f.age)) w.ask('the person’s age');
  else if (f.age < 70) w.later('The person is under 70.', 'age 70');
  if (blank(f.supervision)) w.ask('whether confinement and supervision have ended');
  else if (f.supervision === 'open')
    w.later(
      'Supervision is still open, so the 10 years after final release have not begun.',
      'the end of all confinement and supervision',
    );
  else if (f.supervision === 'none')
    w.doubt(
      'Whether a person who was not confined or supervised for this offense has a “final release” is not settled.',
    );
  else if (blank(f.released)) w.ask('the last day of confinement or supervision');
  else {
    if (blank(f.arrests)) w.ask('each arrest since then');
    if (blank(f.prosecutions)) w.ask('each prosecution since then, even without an arrest');
    if (blank(f.on)) w.ask('the day to test');
    else {
      const days = [...(f.arrests || []), ...(f.prosecutions || [])].filter(d => d >= f.released && d <= f.on).sort(),
        full = d => f.on >= addMonths(d, 120),
        first = full(f.released) && !days.some(d => d < addMonths(f.released, 120)), // the ten years right after the release
        latest = full(days.length ? days[days.length - 1] : f.released); // the ten years before today
      if (first !== latest)
        w.doubt(
          'The statute asks for 10 years free of arrest or prosecution after final release. Whether any full 10 years are enough, or only the first or the latest 10, is not settled. Giulian, 141 A.3d 1262, 1268–70 (Pa. 2016), read like words for summary offenses to allow any five years. Torres, Nos. 3104 and 3105 EDA 2024 (Pa. Super. Aug. 5, 2025) (non-precedential), n.7, called Giulian inapposite to this paragraph while it answered an argument about the factors that a court weighs. It does not say which 10 years count.',
        );
      else if (!first) w.later('There are not yet 10 full years free of arrest or prosecution.', need);
    }
  }
  return weigh(
    'age-70',
    '10 years free of arrest or prosecution after final release from confinement or supervision, and age 70',
    '18 Pa.C.S. § 9122(b)(1)',
    w,
    'The court decides whether to expunge, and it may refuse.',
  );
}

/* Every way for one record, in the order of the statutes. others: the person's other convictions, in this case and in any other. */
export function routes(record, others = [], facts = {}) {
  const later = (facts.later || [])
      .filter(x => blank(x.date) || blank(facts.on) || x.date <= facts.on)
      .map((x, i) => ({ docket: 'later ' + i, otn: '', ...x, convicted: x.date })),
    all = [record, ...others, ...later];
  return [
    automatic('automatic-7', record, others, all, facts),
    automatic('automatic-10', record, others, all, facts),
    petition('petition-7', record, all, facts),
    petition('petition-10', record, all, facts),
    pardon('conditional-pardon', facts),
    pardon('unconditional-pardon', facts),
    seventy(facts),
  ];
}
