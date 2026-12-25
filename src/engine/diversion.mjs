/* Two questions about a drug charge. Can the court use probation without verdict (35 P.S. § 780-117)? And what does the conviction rest on, for the federal benefits a court may deny (21 U.S.C. § 862)?
 * answers.mjs takes these entries in and says what an entry returns. Nothing here says that a person is eligible: what was entered is not proof, and the court may refuse. */
export const blankDiversion = () => ({
  drugAct: '',
  pwv: '',
  pwvPlea: '',
  pwvProof: '',
  pwvConviction: '',
  pwvArd: '',
  pwvEpisodes: '',
  pwvJuvenile: '',
  pwvPending: '',
  pwvUsed: '',
  pwvFiled: '', // set from the case, never asked: filedUnder() of the charges as filed
  pwvCase: null, // set from the case, never asked: programOf() the counts of the same side, or null where they add nothing
});

/* ---- 21 U.S.C. § 862: distribution, possession, or neither ---- */
const MINORS = /Distribution to minors/,
  /* The clauses that name one kind of conduct themselves. */
  NAMED = [
    [/^35 P\.S\. § 780-113\(a\)\((?:26\)|31\)\(iii\))/, 'deliver'],
    [/^35 P\.S\. § 780-113\(a\)\(31\)\(ii\)/, 'intent'],
    [/^35 P\.S\. § 780-113\(a\)\(38\)/, 'make'],
  ],
  /* The clauses that cover several. The Commission prints “Possession with intent to deliver” for all of § 780-113(a)(30), so the line does not settle it. */
  MIXED = /^(?:35 P\.S\. § 780-113\(a\)\((?:1|13|14|15|25|30|36)\)|18 Pa\.C\.S\. § (?:2506(?!\d)|5123\(a\)))/;
/* Does the app have to ask what the conviction rests on? */
export const conductAsked = e => !!e && MIXED.test(e.cite) && !MINORS.test(e.desc);
/* 'deliver', 'intent' or 'possess', 'open' where no limits are settled, 'ask' where the record has to say, and '' where § 862 has nothing to do with the charge or a rule finds it by its clause.
   Federal appeals courts have kept manufacture, McCormick, 603 F. App’x 194 (4th Cir. 2015), and conspiracy, Gardner, 32 F.4th 504 (6th Cir. 2022), out of the limits for distribution. Nobody has put them under the ones for possession. */
export function drugAct({ entry: e, facts: f = {} }, inchoate = false) {
  if (!e) return '';
  let act = MINORS.test(e.desc)
    ? 'deliver'
    : (NAMED.find(([re]) => re.test(e.cite)) || [])[1] || (conductAsked(e) ? f.drugAct || 'ask' : '');
  /* Only clause (36) covers possession alone. */
  if (act === 'possess' && !/\(36\)/.test(e.cite)) act = 'ask';
  if (!act) return '';
  /* An attempted transfer is a delivery, 21 U.S.C. § 802(8). An attempt at anything else, a conspiracy and a solicitation are not. */
  if (inchoate)
    act =
      f.attempted === 'conspiracy' || f.attempted === 'solicitation'
        ? 'open'
        : f.attempted !== 'attempt' || act === 'ask'
        ? 'ask'
        : act === 'deliver'
        ? act
        : 'open';
  return ['deliver', 'intent', 'possess', 'ask'].includes(act) ? act : 'open';
}

/* ---- 35 P.S. § 780-117: probation without verdict ---- */
/* § 780-117(1)(vi): a person who “is charged with violating clause (14), (30) or (37).” 'charge' where a charge as filed is under one of them, 'tried' where it is only an attempt, a solicitation or a conspiracy. */
const LISTED = /^35 P\.S\. § 780-113\(a\)\((?:14|30|37)\)/;
export const filedUnder = charges => {
  const l = charges.filter(c => LISTED.test(c.cite || ''));
  return !l.length ? '' : l.some(c => !c.inchoate) ? 'charge' : 'tried';
};
/* Each condition: what has to hold (must), the answers that meet it (ok), the ones that close the route (no), and the ones that the statute does not settle (look). own: the answer is about this charge, not about the person. */
const CONDITIONS = [
  {
    ask: 'pwvPlea',
    own: true,
    label: 'Plea',
    must: 'a guilty or no contest plea',
    ok: ['plea'],
    no: { trial: 'The verdict came after a trial, and the statute asks for a guilty or no contest plea.' },
  },
  {
    ask: 'pwvProof',
    label: 'Drug dependency',
    must: 'proof through the testimony of a physician or psychologist trained in drug abuse',
    ok: ['testimony'],
    no: { none: 'There is no testimony of a trained physician or psychologist to prove drug dependency.' },
    look: { report: 'only a written report is planned. The statute asks for testimony and does not mention a report' },
  },
  {
    ask: 'pwvConviction',
    label: 'Earlier convictions',
    must: 'no drug conviction under state or federal law, and no misdemeanor or felony conviction in Pennsylvania or for an equivalent crime in another state, however old',
    ok: ['none', 'summary'],
    no: {
      drug: 'There is an earlier drug conviction.',
      crime: 'There is an earlier misdemeanor or felony conviction.',
    },
    look: { federal: 'an earlier federal conviction that is not a drug offense. The statute does not mention one' },
  },
  {
    ask: 'pwvArd',
    label: 'Earlier ARD',
    must: 'no ARD placement, at any time, on a Drug Act charge or a Pennsylvania misdemeanor or felony charge',
    ok: ['none'],
    no: { yes: 'There was an earlier ARD placement, which is enough whether or not it was completed.' },
    look: { unclear: 'an ARD that was expunged, or diversion in another state. The statute does not mention either' },
  },
  {
    ask: 'pwvEpisodes',
    label: 'Other offenses',
    must: 'no charge or plea to offenses from separate conduct or episodes that could be tried separately under 18 Pa.C.S. § 110',
    ok: ['one'],
    no: { several: 'There are offenses from separate conduct or episodes that could be tried separately.' },
  },
  {
    ask: 'pwvJuvenile',
    label: 'Juvenile record',
    must: 'no adjudication for conduct that would violate clause (30) or (37) of § 780-113(a)',
    ok: ['none', 'other'],
    no: { listed: 'There is a juvenile adjudication for conduct that would violate clause (30) or (37).' },
    look: {
      unclear:
        'an adjudication that was expunged, or one as a “dangerous juvenile offender.” The statute points to 42 Pa.C.S. § 6302, which no longer defines that term',
    },
  },
  {
    ask: 'pwvPending',
    label: 'Pending charges',
    must: 'no pending charge under clause (14), (30) or (37) of § 780-113(a), here or in another case',
    ok: ['none'],
    no: {
      open: 'A charge under clause (14), (30) or (37) of § 780-113(a) is pending.',
      here: 'Another charge in this case is under clause (14), (30) or (37) of § 780-113(a) and is pending. Whether the route opens once that charge is withdrawn, dismissed or amended is not settled.',
    },
    look: {
      gone: 'a charge under clause (14), (30) or (37) was filed and is now withdrawn, dismissed or amended. Whether that opens the route is not settled',
      charge:
        'the charge under clause (14), (30) or (37) as filed is withdrawn, dismissed or amended first. Whether that opens the route is not settled',
      tried:
        'an attempt, solicitation or conspiracy to violate clause (14), (30) or (37) is charged. Whether that closes the route is not settled',
    },
  },
  {
    ask: 'pwvUsed',
    label: 'Earlier use',
    must: 'no earlier probation without verdict, because it is available once',
    ok: ['no'],
    no: { yes: 'The person has had probation without verdict before, and it is available once.' },
  },
];
/* The answers about the route itself, without the gate and the question on conduct. */
export const VERDICT_ASKS = CONDITIONS.map(c => c.ask);
/* closed: every reason that shuts the route. open: [label, text] for each condition that is not met yet, or that only the attorney can weigh. Both empty means that the court may consider it. */
export function withoutVerdict(f, { inchoate = false, later = false, hurt = false, score = null } = {}) {
  const closed = later
      ? ['A charge here is for a later offense, which rests on an earlier conviction under the Drug Act.']
      : [],
    open = [];
  for (const c of CONDITIONS) {
    /* A charge in the case was filed, whatever was answered about it. */
    const x =
      (c.ask === 'pwvPending' && (f.pwvFiled === 'here' || f.pwvPending !== 'open') && f.pwvFiled) || f[c.ask] || '';
    if ((c.no || {})[x]) closed.push(c.no[x]);
    else if (!c.ok.includes(x))
      open.push([
        c.label,
        (c.look || {})[x] ||
          c.must +
            (c.ask === 'pwvConviction' && score
              ? `. The prior record score of ${score} in use here points to an earlier conviction or adjudication`
              : ''),
      ]);
  }
  /* Cappellini, 456 Pa. Super. 498, 503–06 (1997): the route was used for a solicitation and an attempt, and nobody asked if it may be. */
  if (inchoate)
    open.push([
      'Type of charge',
      'an attempt, solicitation or conspiracy is charged under the Crimes Code. Whether it counts as an offense under the Drug Act is not settled',
    ]);
  if (hurt)
    open.push(['Nonviolent offense', 'this offense involves bodily injury, and the act does not define nonviolent']);
  return { closed, open };
}
/* The answers about the person are given on one count and hold for each one. Of two answers, the one that closes the route is used, and then the one that leaves it to the attorney. */
const shared = rows => {
  const weigh = (c, x) => ((c.no || {})[x] ? 3 : (c.look || {})[x] ? 2 : x ? 1 : 0);
  return Object.fromEntries(
    CONDITIONS.filter(c => !c.own).map(c => [
      c.ask,
      rows.map(r => r.facts[c.ask] || '').sort((a, b) => weigh(c, b) - weigh(c, a))[0],
    ]),
  );
};
const isLater = row => /\(2nd\/sub/.test((row.entry || {}).desc || '');
/* What the counts of one side say together, so that the page of one charge says no less than the case. here: one of them is under clause (14), (30) or (37). later: one is for a later offense. said: the answers about the person, from each count that asks for them. */
export function programOf(rows) {
  const cite = row => (row.entry || {}).cite || '',
    route = rows.filter(
      row =>
        /^35 P\.S\. § 780-113(?:\(a\)|\.1|\.4)/.test(cite(row)) && !LISTED.test(cite(row)) && row.facts.pwv !== 'no',
    ),
    here = rows.some(row => LISTED.test(cite(row)) && !(row.adjustments || {}).inchoate),
    later = route.some(isLater),
    said = shared(route);
  return here || later || Object.values(said).some(Boolean) ? { here, later, said } : null;
}
const read = (s, row, rows) => {
    const at = row.facts.pwvCase || {},
      { closed, open } = withoutVerdict(
        {
          ...row.facts,
          ...shared(at.said ? [...rows, { facts: at.said }] : rows),
          ...(at.here ? { pwvFiled: 'here' } : {}),
        },
        {
          inchoate: s.inchoate,
          later: !!at.later || rows.some(isLater),
          hurt: /^780-113\(a\)\(38\)\(ii\)/.test(s.key),
          score: row.prs && row.prs !== '0' ? row.prs : null,
        },
      ),
      duration = `No longer than the maximum for this offense${s.plain ? `, ${s.plain} here` : ''}`;
    return closed.length
      ? {
          status: 'yes',
          needs: '',
          say: {
            title: 'No probation without verdict on the facts entered',
            text: `The facts entered close this route. ${closed.join(' ')} What was entered is not proof.`,
            bars: [],
            duration: '',
            relief:
              'Section 780-118 is a separate treatment route before trial. It needs the agreement of the Commonwealth and the court, and it is also available once.',
          },
        }
      : open.length
      ? {
          status: 'depends',
          needs: 'each condition below is met and the court agrees',
          say: { title: 'Probation without verdict: conditions to check', bars: open, duration },
        }
      : {
          status: 'depends',
          needs: 'the court agrees. It may refuse even when every condition is met',
          say: { title: 'Probation without verdict may be considered', bars: [], duration },
        };
  },
  verdict = (s, row) =>
    row.facts.pwv === 'no'
      ? {
          answer: 'no',
          why: 'You answered that probation without verdict is not being considered.',
          cite: '35 P.S. § 780-117',
        }
      : { answer: 'open', ...read(s, row, [row]) };
verdict.across = (row, rows, s) => {
  const { say, ...rest } = read(s, row, rows);
  return { ...rest, ...say };
};
export const DIVERSION = {
  'without-verdict': verdict,
  /* The conduct decides which rule matches (the clause key act), so there is nothing left for the answer to do. The entry names the question. */
  'drug-act': () => ({ answer: 'open' }),
};
