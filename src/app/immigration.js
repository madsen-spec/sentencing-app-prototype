/* The immigration words that cannot wait. For the lawyer: the line for a noncitizen, which puts advice, travel and detention ahead of the grounds. For the client: what to ask, of whom and before what.
   Both read the rules on the charges. Neither says what anyone’s status is, and neither prints a figure that was entered. */
import { clauseHolds, subjectOf } from '../engine/consequences.mjs';
import { lossesOf } from '../engine/removal.mjs';
import { rules } from './data.js';
/* The reminder that every client gets, whatever has been answered [A07]. It says nothing about anyone’s status. */
export const REMINDER =
  'Speak privately with your lawyer about immigration before any plea, program or travel. Detention may be possible even before conviction.';
/* What the lawyer verifies before the plea or the program: what each point is, and why it can turn the advice around. */
export const REVIEW = [
  ['The offense', 'The exact subsection and grade, and the facts that would be admitted with it.'],
  [
    'Admissions',
    'What is said in a plea, in a written colloquy or to enter a program can count even without a conviction.',
  ],
  [
    'Custody',
    'Any detainer, and whether federal detention could start now. For some offenses an arrest or a charge is enough.',
  ],
  [
    'The proposed sentence',
    'The term the judge would order, with any suspended part. It is not the guideline range, and it is not the legal maximum.',
  ],
];
const PROMPT = 'Before any plea, program or travel: immigration advice',
  FRAUD = 'Fraud or deceit';
/* Detention at an arrest comes first, because it does not wait for a plea. */
const CUSTODY = [
  ['imm-custody-act', 'Detention can start at an arrest or a charge'],
  ['imm-custody-general', 'Detention without bond can follow a conviction'],
];
/* list: the rules on the charges. Returns the sentences in order, and the rules behind them. */
export function promptsFor(list) {
  const rule = id => list.find(m => m.rule.id === id),
    held = CUSTODY.find(([id]) => rule(id)),
    advice = rule('imm-advice');
  return advice
    ? { text: [PROMPT, held && held[1]].filter(Boolean), named: [advice, held && rule(held[0])].filter(Boolean) }
    : { text: [], named: [] };
}
/* The fraud counts among these, and what was entered on them. Each of them is told of the others, because the losses of related counts can be added (engine/removal.mjs). counts: [{ row, info }] of one side */
const ON_LOSS = rules.filter(
  r => r.metBy === 'loss' || (r.metBy === 'device' && r.bars.some(([name]) => name === FRAUD)),
);
export const lossesOn = counts =>
  lossesOf(
    counts
      .filter(({ row, info }) => ON_LOSS.some(r => r.match.some(c => clauseHolds(c, subjectOf(row, info)))))
      .map(({ row }) => row.facts.loss),
  );
/* A ground that turns on a term of one year. An answer of less than a year has already taken it off the list. */
const onYear = ({ rule: r }) =>
  r.metBy === 'one-year' ||
  (r.metBy === 'device' ? r.bars.some(([name]) => name !== FRAUD) : /maximum of one year or more/.test(r.needs || ''));
/* What to ask in private about these charges: detention first, then removal [A07]. A question stands here because a rule on a charge turns on it. It is the same whatever is known about the person, and it answers nothing.
   of: the rules behind it, by id or as a test. fits: a federal category that the section of the charge may or may not match. cite: which of their authorities go with it, where it is not the first. */
const fits = (name, what, of, cite) => ({
    kind: 'Removal',
    name,
    of,
    cite,
    section: true,
    text: `Which section and paragraph would the plea name, and does it fit the federal definition of ${what}?`,
  }),
  isOf = (q, r) => (typeof q.of === 'function' ? q.of(r) : q.of.includes(r.id));
export const ASKS = [
  {
    kind: 'Detention',
    name: 'Detention now',
    of: ['imm-custody-act'],
    text: 'Does an entry or document ground in 8 U.S.C. § 1182(a)(6)(A), (6)(C) or (7) apply? Only with one of them is this arrest or charge enough for detention under § 1226(c)(1)(E). Ask how and when the person entered, what papers they hold, and the dates of the arrest, the charge and any custody.',
  },
  {
    kind: 'Detention',
    name: 'Detention now, by another charge',
    of: ['imm-custody-other'],
    text: 'The 2025 law does not name this kind of offense. Is a theft or burglary charge filed beside it?',
  },
  {
    kind: 'Detention',
    name: 'Detention after a conviction',
    of: ['imm-custody-general'],
    text: 'Would the conviction make the person deportable or inadmissible on a criminal ground? Custody without bond can then follow release.',
  },
  fits(
    'The theft section',
    'theft',
    ['imm-theft-af', 'imm-unauth-use', 'imm-theft-land', 'imm-access-device', 'imm-access-card'],
    /\(43\)\(G\)|Baghdad/,
  ),
  fits('The burglary section', 'burglary', ['imm-burglary-af']),
  fits('The robbery section', 'theft or of a crime of violence', ['imm-robbery-af']),
  fits(
    'The element of force',
    'a crime of violence',
    ['imm-agg-force', 'imm-agg-reckless', 'imm-simple-a3', 'imm-threats-a1', 'imm-cov-general'],
    /\(43\)\(F\)/,
  ),
  fits(
    'The forgery section',
    'forgery or counterfeiting',
    ['imm-forgery-af', 'imm-access-device', 'imm-device-making'],
    /\(R\)/,
  ),
  fits('The obstruction section', 'obstruction of justice or perjury', ['imm-obstruction-af']),
  {
    kind: 'Removal',
    name: 'The term',
    of: r => onYear({ rule: r }),
    text: 'What maximum would the judge order on each count, with any suspended part? One year or more is the line, so a term of 6 to 12 months meets it. The legal maximum and the guideline range are other numbers.',
    from: ['imm-sentence', /§ 1101\(a\)\(48\)/],
  },
  {
    kind: 'Removal',
    name: 'The loss or amount',
    of: r =>
      r.metBy === 'loss' ||
      (r.metBy === 'device' && r.bars.some(([name]) => name === FRAUD)) ||
      r.id === 'imm-laundering-af',
    text: 'What loss or amount is tied to each count? More than $10,000 matters at any sentence.',
    cite: /\(M\)|\(D\)/,
  },
  {
    kind: 'Removal',
    name: 'The drug',
    of: r => /^imm-(?:drug-|mj-|possession|paraphernalia|pwv)/.test(r.id),
    text: 'Which drug would the record name, and is it on the federal list? For marijuana: how much, and was there payment?',
    cite: /§ 1227\(a\)\(2\)\(B\)|\(43\)\(B\)/,
  },
  {
    kind: 'Removal',
    name: 'The weapon',
    of: ['imm-firearm-ground', 'imm-6108', 'imm-6105-af', 'imm-weapon-af', 'imm-gun-traffic-af'],
    text: 'Would the record show a firearm or a device that federal law covers?',
  },
  {
    kind: 'Removal',
    name: 'The victim',
    of: ['imm-dv'],
    text: 'Was the victim a spouse, a partner, a co-parent or another person that family violence law protects? Evidence outside the record can prove it.',
  },
  {
    kind: 'Removal',
    name: 'The child',
    of: r => /^imm-(?:child-|ewoc|corruption|3126-a[78]|sex-minor)/.test(r.id),
    text: 'How old was the victim, and would the elements fit the federal definitions of child abuse or sexual abuse of a minor?',
    cite: /§ 1227\(a\)\(2\)\(E\)|\(43\)\(A\)/,
  },
  {
    kind: 'Removal',
    name: 'The order',
    of: ['imm-protection-order'],
    text: 'Which term of the order is said to be broken? A court’s finding on a protective term is enough, without a conviction.',
  },
  {
    kind: 'Removal',
    name: 'The missed hearing',
    of: ['imm-fta-af'],
    text: 'Did a court order the appearance, on a felony charge that allows two years or more?',
  },
  {
    kind: 'Removal',
    name: 'Moral turpitude',
    of: ['imm-cimt-long', 'imm-cimt-short'],
    text: 'If this is a crime involving moral turpitude: when was the person last admitted, and what earlier convictions are there? One within five years after admission, or two at any time, can support removal.',
    cite: /§ 1227\(a\)\(2\)\(A\)/,
  },
  {
    kind: 'Removal',
    name: 'The DUI record',
    of: ['imm-dui', 'imm-dui-drug'],
    text: 'Would the record show driving while knowingly barred from driving? Are there other DUI convictions?',
    cite: /Vucetic|Castillo-Perez/,
  },
];
/* v: one side of the case (model.js). → [{ kind, name, text, ids: its charges, rules: the ids of the rules, cites: [{ cite, url }] }] */
export function asksOn(v) {
  const list = v.consequences.filter(m => m.area === 'immigration'),
    sections = ids => [
      ...new Set(
        v.views.filter(x => ids.includes(x.id) && x.row.entry).map(x => x.row.entry.cite.replace(/\s+/g, ' ')),
      ),
    ];
  return ASKS.flatMap(({ of, section, cite, from, ...q }) => {
    const on = list.filter(m => isOf({ of }, m.rule));
    if (!on.length) return [];
    const ids = [...new Set(on.flatMap(m => m.ids))].sort((a, b) => a - b),
      wanted = from && list.find(m => m.rule.id === from[0]),
      cites = (wanted ? [[wanted.rule, from[1]]] : on.map(m => [m.rule, cite])).flatMap(([r, re]) => {
        const l = re ? r.authority.filter(a => re.test(a.cite)) : [];
        return l.length ? l : r.authority.slice(0, 1);
      }),
      filed = section ? sections(ids) : [];
    return [
      {
        ...q,
        text: q.text + (filed.length ? ` ${v.side === 'offer' ? 'In the offer' : 'Filed'}: ${filed.join('; ')}.` : ''),
        ids,
        rules: on.map(m => m.rule.id),
        cites: cites
          .filter((a, i) => cites.findIndex(b => b.cite === a.cite) === i)
          .map(({ cite, url }) => ({ cite, url })),
      },
    ];
  });
}
/* The client’s page. charge: a sentence on the charges, or nothing. */
export function clientWords(list, charge = '') {
  return [
    [
      'If you are not a U.S. citizen, a plea, a conviction or even a court program can lead to deportation, detention, or loss of the right to stay, return or become a citizen.',
      charge,
    ]
      .filter(Boolean)
      .join(' '),
    'Before you agree to a plea or a program, even for a lesser charge, talk to your lawyer and an immigration lawyer. Ask what the exact offense and the exact sentence would do. Ask if you could be detained now, before any conviction. Do not leave the country while the charge is open without asking them first. You could be stopped when you return.',
    ...(list.some(onYear)
      ? [
          'For some offenses, a jail or prison term of 6 to 12 months can count as a full year, even if it is suspended. A low minimum by itself does not protect you.',
        ]
      : []),
  ];
}
