/* What the answers about one count do to its grade.
 *
 * A few offenses have one grade or another by a fact the Commission's list does not ask about. settle() takes the line that was chosen and what was answered, and works out which grades are still possible.
 * Every fact is yes, no or not known. A blank is never a “no”: a grade stays possible until an answer rules it out.
 *   - The chosen line leads as long as its grade is possible. The others stand beside it, each a whole result of its own (branches.mjs, family 'grade').
 *   - Where the answers rule the chosen grade out, the count moves to a line of a grade that is left, and says why.
 *   - Where the answers rule the offense itself out, there is no sentence and no consequence, and the count is left out of every total.
 * It also holds the figures for a date before the law changed, where the day of the offense is not known (family 'date').
 *
 * Read in the official statutes on December 25, 2026, and §§ 2709 and 3027 on December 27, 2026: 18 Pa.C.S. §§ 2706, 2709, 2904, 3027, 3929, 5503; 23 Pa.C.S. § 6344.3; 62 P.S. § 1407; and, for the figures of each grade, 18 Pa.C.S. §§ 1101, 1103, 1104, 1105.
 */
import { YES } from './findings.mjs';
import { figuresOf, isOwn, ownEntry, termOf } from './unlisted.mjs';

const yes = v => (v === 'yes' ? true : v === 'no' ? false : null),
  not = v => (v === null ? null : !v),
  all = (...l) => (l.includes(false) ? false : l.includes(null) ? null : true),
  any = (...l) => (l.includes(true) ? true : l.includes(null) ? null : false);
/* “24”, “24.5”, “$1,000.01”: a figure as it was typed, or null. */
export const figure = v => {
  const t = String(v ?? '').replace(/[$,\s]/g, '');
  return /^\d+(\.\d+)?$|^\.\d+$/.test(t) ? Number(t) : null;
};
const cents = v => (figure(v) === null ? null : Math.round(figure(v) * 100));
const list = (l, word = 'and') =>
  l.length < 3 ? l.join(` ${word} `) : l.slice(0, -1).join(', ') + ` ${word} ` + l[l.length - 1];

export const GRADES = {
  'F-2': { words: 'a second-degree felony', most: { years: 10 }, fine: 'Up to $25,000' },
  'F-3': { words: 'a third-degree felony', most: { years: 7 }, fine: 'Up to $15,000' },
  'M-1': { words: 'a first-degree misdemeanor', most: { years: 5 }, fine: 'Up to $10,000' },
  'M-2': { words: 'a second-degree misdemeanor', most: { years: 2 }, fine: 'Up to $5,000' },
  'M-3': { words: 'a third-degree misdemeanor', most: { years: 1 }, fine: 'Up to $2,500' },
  Summary: { words: 'a summary offense', most: { days: 90 }, fine: 'Up to $300' },
};
/* The grades that no fact of this file sets, in words. */
const OTHERS = { 'F-1': 'a first-degree felony', F: 'an ungraded felony', M: 'an ungraded misdemeanor' };
export const gradeWords = g => (GRADES[g] ? GRADES[g].words : OTHERS[g] || '');
/* “a first-degree misdemeanor or a third-degree felony” */
export const anyGrade = l => list(l.map(gradeWords), 'or');
const at = (title, a, b, c = 0) =>
  `https://www.legis.state.pa.us/WU01/LI/LI/CT/HTM/${title}/00.${[a, b, c]
    .map(n => String(n).padStart(3, '0'))
    .join('.')}..HTM`;

/* ---- 18 Pa.C.S. § 2904: interference with custody of children ---- */
const CUSTODY = '18 Pa.C.S. § 2904(a)',
  CUSTODY_URL = at('18', 29, 4),
  RELATION = 'the person is not the child’s parent or someone in an equivalent relation',
  ALARM =
    'knew that the conduct would cause serious alarm for the child’s safety or recklessly disregarded that likelihood',
  SIX =
    'good cause, no more than 24 hours, a valid custody order of a Pennsylvania court, partial custody or visitation under it, a person who lives in Pennsylvania, and a child who was not taken out of Pennsylvania';
function custody(e, f, find) {
  const parentLine = /parent\/guardian/.test(e.desc),
    who = parentLine ? 'parent' : f.custodian || '',
    stranger = who === 'parent' ? false : who === 'none' ? true : null,
    alarm = yes(f.alarm),
    hours = figure(f.custodyHours),
    terms = [
      [yes(f.goodCause), 'there was no good cause', 'whether there was good cause'],
      [
        hours === null ? null : hours <= 24,
        'the child was kept for more than 24 hours',
        'for how many hours the child was kept',
      ],
      [
        yes(f.paOrder),
        'no valid custody order of a Pennsylvania court covered the child',
        'whether a valid custody order of a Pennsylvania court covered the child',
      ],
      [
        yes(f.paCustody),
        'no such order gave the person partial custody or visitation',
        'whether that order gave the person partial custody or visitation',
      ],
      [yes(f.paResident), 'the person does not live in Pennsylvania', 'whether the person lives in Pennsylvania'],
      [
        not(yes(f.leftPa)),
        'the child was taken out of Pennsylvania',
        'whether the child was taken out of Pennsylvania',
      ],
    ],
    high = all(stranger, alarm),
    low = all(...terms.map(t => t[0])),
    can = [
      ...(high !== true && low !== true ? ['F-3'] : []),
      ...(high !== true && low !== false ? ['M-2'] : []),
      ...(high !== false ? ['F-2'] : []),
    ],
    /* F-3 is what the statute says unless something else is shown, so it leads where the chosen grade is out. */
    now = can.includes(e.cls) ? e.cls : can[0],
    openHigh = [
      stranger === null && 'whether the person is the child’s parent or in an equivalent relation',
      alarm === null && 'whether the person knew of or recklessly disregarded serious alarm for the child’s safety',
    ].filter(Boolean),
    openLow = terms.filter(t => t[0] === null).map(t => t[2]);
  const line = cls =>
    cls === 'F-2'
      ? find(CUSTODY, cls, /reckless disregard/)
      : find(CUSTODY, cls, who === 'parent' ? /\(parent\/guardian\)$/ : /(children|hrs\.)$/);
  const why = {
    'F-2': [
      stranger === false && 'the person is the child’s parent or guardian',
      alarm === false && 'the person did not know of or recklessly disregard serious alarm for the child’s safety',
    ].filter(Boolean),
    'F-3':
      high === true ? [`${RELATION} and ${ALARM}`] : low === true ? ['every condition for the lower grade is met'] : [],
    'M-2': high === true ? [`${RELATION} and ${ALARM}`] : terms.filter(t => t[0] === false).map(t => t[1]),
  }[e.cls];
  const no2 = 'the second-degree felony is not proved',
    open = {
      'F-2': {
        if: stranger === true ? 'the person ' + ALARM : alarm === true ? RELATION : `${RELATION}, and ${ALARM}`,
        short: alarm === true ? 'a person who is not in a parent’s place' : 'serious alarm for the child’s safety',
        needs: openHigh,
      },
      'F-3':
        now === 'F-2'
          ? {
              if: no2 + (low === null ? ', and a condition for the second-degree misdemeanor is missing' : ''),
              short: no2.replace('the ', 'a ').replace(' is', ''),
              needs: [...openHigh, ...openLow],
            }
          : {
              if: 'any condition for the lower grade is missing',
              short: 'a condition for the lower grade missing',
              needs: openLow,
            },
      'M-2': {
        if: `${now === 'F-2' ? no2 + ', and ' : ''}every condition for the lower grade is met: ${SIX}`,
        short: 'every condition for the lower grade',
        needs: [...(now === 'F-2' ? openHigh : []), ...openLow],
      },
    };
  return {
    key: '18-2904',
    section: '§ 2904(c)',
    cite: '18 Pa.C.S. § 2904(c)',
    url: CUSTODY_URL,
    asks: [
      ...(parentLine ? [] : ['custodian', 'alarm']),
      ...['custodyHours', 'goodCause', 'paOrder', 'paCustody', 'paResident', 'leftPa'],
    ],
    now,
    can,
    why,
    line,
    open,
    notes: [
      {
        key: true,
        text: `A second-degree misdemeanor needs all of these: ${SIX}. Exactly 24 hours still counts. If one is missing, the offense is a third-degree felony. This app does not decide who has to prove them.`,
        cite: '18 Pa.C.S. § 2904(c)(2)',
        url: CUSTODY_URL,
      },
      {
        text: `The offense is a second-degree felony if ${RELATION} and ${ALARM}.`,
        cite: '18 Pa.C.S. § 2904(c)(1)',
        url: CUSTODY_URL,
      },
      {
        key: true,
        text: 'A defense is a separate question and never lowers the grade: a belief that the act was necessary to preserve the child from danger, a child of 14 or older taken away at the child’s own instigation without enticement or a criminal purpose, or a parent, guardian or lawful custodian who did not act contrary to a court order.',
        cite: '18 Pa.C.S. § 2904(b)',
        url: CUSTODY_URL,
      },
      {
        text: 'Registration turns on the person’s relation to the child. The grade and the number of hours do not decide it.',
        cite: '42 Pa.C.S. § 9799.14(b)(3)',
        url: at('42', 97, 99, 14),
      },
    ],
  };
}

/* ---- 18 Pa.C.S. § 2706(d): terroristic threats ----
 * Only the effect of the threat decides the grade. The kind of place that was threatened, and the day, decide a point of the score instead (findings.mjs). */
const THREAT = /^18 Pa\.C\.S\. § 2706\(a\)\([123]\)$/,
  PEOPLE = 'the people in the building, place of assembly or facility of public transportation',
  OPERATIONS = 'their normal or customary operations';
function threat(e, f, find) {
  const diverted = yes(f.diverted),
    needs = [`whether the threat caused ${PEOPLE} to be diverted from ${OPERATIONS}`],
    can = [...(diverted !== true ? ['M-1'] : []), ...(diverted !== false ? ['F-3'] : [])];
  return {
    key: '18-2706',
    section: '§ 2706(d)',
    cite: '18 Pa.C.S. § 2706(d)',
    url: at('18', 27, 6),
    asks: ['diverted'],
    now: can.includes(e.cls) ? e.cls : can[0],
    can,
    why: [
      diverted
        ? `the threat caused ${PEOPLE} to be diverted from ${OPERATIONS}`
        : `the threat did not cause ${PEOPLE} to be diverted from ${OPERATIONS}`,
    ],
    line: cls => find(e.cite, cls, /./),
    open: {
      'F-3': {
        if: `the threat caused ${PEOPLE} to be diverted from ${OPERATIONS}`,
        short: 'people diverted from the building',
        needs,
      },
      'M-1': {
        if: `the threat did not cause ${PEOPLE} to be diverted from ${OPERATIONS}`,
        short: 'nobody diverted from the building',
        needs,
      },
    },
    notes: [],
  };
}

/* ---- 18 Pa.C.S. § 2709(a)(1) to (3): harassment ---- */
const HARASS = /^18 Pa\.C\.S\. § 2709\(a\)\([123]\)$/,
  HARASS_URL = at('18', 27, 9),
  OWN_HARASS = { '(1)': 'harassment-contact', '(2)': 'harassment-following', '(3)': 'harassment-conduct' },
  BEFORE = 'violated an order issued under 23 Pa.C.S. § 6108 that involves the same victim, family or household member';
/* The summary offense is the ordinary grade. The Commission lists these three paragraphs only for a person who has violated a protection order before. An order in force is no answer, and a blank keeps both grades open. */
function harassment(e, f, find) {
  const before = yes(f.priorOrder),
    can = [...(before !== false ? ['M-3'] : []), ...(before !== true ? ['Summary'] : [])],
    needs = before === null ? [`whether the person has previously ${BEFORE}`] : [];
  return {
    key: '18-2709',
    section: '§ 2709(c)',
    cite: '18 Pa.C.S. § 2709(c)(1), (3)',
    url: HARASS_URL,
    asks: ['priorOrder'],
    now: can.includes(e.cls) ? e.cls : can[0],
    can,
    why: [`the person has ${e.cls === 'M-3' ? 'not ' : ''}previously ${BEFORE}`],
    line: cls => (cls === 'M-3' ? find(e.cite, cls, /./) : ownEntry('own:' + OWN_HARASS[e.cite.slice(-3)])),
    open: {
      'M-3': {
        if: `the person has previously ${BEFORE}`,
        short: 'an earlier violation of a protection order',
        needs,
      },
      Summary: {
        if: `the person has not previously ${BEFORE}`,
        short: 'no earlier violation of a protection order',
        needs,
      },
    },
    notes:
      e.cls === 'M-3'
        ? [
            {
              key: true,
              text: 'This line is the exception. Harassment under § 2709(a)(1) to (3) is ordinarily a summary offense, up to 90 days and a $300 fine with no guideline range. It is a third-degree misdemeanor only if the person has previously violated a § 6108 order that involves the same victim, family or household member. An order that is only in force does not show that.',
              cite: '18 Pa.C.S. §§ 1101(7), 1105, 2709(c)(1), (3)',
              url: HARASS_URL,
            },
          ]
        : [],
  };
}

/* ---- 18 Pa.C.S. § 5503: disorderly conduct ---- */
const DISORDER = /^18 Pa\.C\.S\. § 5503\(a\)\([1-4]\)$/,
  DISORDER_URL = at('18', 55, 3),
  OWN_DISORDER = {
    '(1)': 'disorderly-fighting',
    '(2)': 'disorderly-noise',
    '(3)': 'disorderly-language',
    '(4)': 'disorderly-condition',
  },
  PUBLIC = 'intent to cause public inconvenience, annoyance or alarm, or recklessly creating a risk of it';
function disorderly(e, f, find) {
  const harm = yes(f.harmIntent),
    on = yes(f.persisted),
    high = any(harm, on),
    can = [...(high !== false ? ['M-3'] : []), ...(high !== true ? ['Summary'] : [])],
    now = can.includes(e.cls) ? e.cls : can[0],
    needs = [
      harm === null && 'whether the person meant to cause substantial harm or serious inconvenience',
      on === null && 'whether the person kept going after a reasonable warning or request to stop',
    ].filter(Boolean);
  return {
    key: '18-5503',
    section: '§ 5503(b)',
    cite: '18 Pa.C.S. § 5503(b)',
    url: DISORDER_URL,
    asks: ['publicIntent', 'harmIntent', 'persisted'],
    none:
      yes(f.publicIntent) === false
        ? {
            text: 'You answered that the person neither meant to cause public inconvenience, annoyance or alarm nor recklessly created a risk of it. Without that this is not an offense under § 5503, so no figure is shown and nothing is counted.',
            cite: '18 Pa.C.S. § 5503(a)',
            url: DISORDER_URL,
          }
        : null,
    now,
    can,
    why:
      e.cls === 'M-3'
        ? [
            'the person neither meant to cause substantial harm or serious inconvenience nor kept going after a reasonable warning or request to stop',
          ]
        : [
            harm === true && 'the person meant to cause substantial harm or serious inconvenience',
            on === true && 'the person kept going after a reasonable warning or request to stop',
          ].filter(Boolean),
    line: cls => (cls === 'M-3' ? find(e.cite, cls, /./) : ownEntry('own:' + OWN_DISORDER[e.cite.slice(-3)])),
    open: {
      'M-3': {
        if: 'the person meant to cause substantial harm or serious inconvenience, or kept going after a reasonable warning or request to stop',
        short: 'substantial harm intended, or persistence after a warning',
        needs,
      },
      Summary: {
        if: 'the person neither meant to cause substantial harm or serious inconvenience nor kept going after a reasonable warning or request to stop',
        short: 'no substantial harm intended and no persistence after a warning',
        needs,
      },
    },
    notes: [
      {
        text: `Every form of this offense needs ${PUBLIC}.`,
        cite: '18 Pa.C.S. § 5503(a)',
        url: DISORDER_URL,
      },
      ...(e.cls === 'M-3'
        ? [
            {
              key: true,
              text: 'It is a summary offense, up to 90 days and a $300 fine with no guideline range, unless the person meant to cause substantial harm or serious inconvenience, or kept going after a reasonable warning or request to stop.',
              cite: '18 Pa.C.S. §§ 1101(7), 1105, 5503(b)',
              url: DISORDER_URL,
            },
          ]
        : []),
      ...(/frightening/.test(e.desc)
        ? [
            {
              text: 'The Commission’s list prints “frightening.” The statute says “fighting,” and this app shows and searches the word of the statute.',
              cite: '18 Pa.C.S. § 5503(a)(1)',
              url: DISORDER_URL,
            },
          ]
        : []),
    ],
  };
}

/* ---- 18 Pa.C.S. § 3929: the summary offense of retail theft ---- */
const RETAIL = '18 Pa.C.S. § 3929(a)(1)',
  RETAIL_URL = at('18', 39, 29);
function retail(e, f, find) {
  const price = cents(f.retailValue),
    kind = f.retailKind || '',
    n = f.retailOffense || '',
    under = price === null ? null : price < 15000,
    over = price === null ? null : price > 100000,
    special = kind === 'firearm' || kind === 'vehicle' ? true : kind === 'ordinary' ? false : null,
    third = n === '3' ? true : n ? false : null,
    first = n === '1' ? true : n && n !== 'ard' ? false : null,
    second = n === '2' ? true : n && n !== 'ard' ? false : null,
    top = any(special, third, over),
    can = [
      ...(top !== true && under !== false && first !== false ? ['Summary'] : []),
      ...(top !== true && under !== false && second !== false ? ['M-2'] : []),
      ...(top !== true && under !== true ? ['M-1'] : []),
      ...(top !== false ? ['F-3'] : []),
    ];
  return {
    key: '18-3929',
    section: '§ 3929(b)(1)',
    cite: '18 Pa.C.S. § 3929(b)(1)',
    url: RETAIL_URL,
    asks: ['retailValue', 'retailOffense', 'retailKind'],
    now: can.includes(e.cls) ? e.cls : can[0],
    can,
    why: [
      kind === 'firearm' && 'the item was a firearm',
      kind === 'vehicle' && 'the item was a motor vehicle',
      third === true && 'this is a third or later offense',
      over === true ? 'the amount was more than $1,000' : under === false && 'the amount was $150 or more',
      n === '2' && 'this is a second offense',
    ].filter(Boolean),
    line: cls =>
      cls === 'Summary'
        ? e
        : cls === 'F-3'
        ? find(
            RETAIL,
            cls,
            third === true && special !== true && over !== true ? /3rd\/subsq/ : /firearm\/motor vehicle/,
          )
        : find(RETAIL, cls, cls === 'M-1' ? /1st\/2nd off/ : /2nd off/),
    open: {
      'F-3': {
        if: list(
          [
            over === null && 'the amount was more than $1,000',
            special === null && 'the item was a firearm or a motor vehicle',
            third === null && 'this is a third or later offense',
          ].filter(Boolean),
          'or',
        ),
        short: list(
          [
            over === null && 'more than $1,000',
            special === null && 'a firearm or motor vehicle',
            third === null && 'a third offense',
          ].filter(Boolean),
          'or',
        ),
        needs: [
          over === null && 'the price of the merchandise',
          special === null && 'what was taken',
          third === null && 'how many earlier offenses count',
        ].filter(Boolean),
      },
      'M-1': {
        if: 'the amount was $150 to $1,000' + (third === null ? ' and this is a first or second offense' : ''),
        short: 'an amount of $150 to $1,000',
        needs: ['the price of the merchandise'],
      },
      'M-2':
        n === 'ard'
          ? {
              if:
                'the earlier ARD or other diversion counts as a first offense' +
                (under === null ? ' and the amount was under $150' : ''),
              short: 'an earlier ARD that counts',
              needs: ['whether ARD can still count as an earlier offense, which is unsettled'],
              cite: '18 Pa.C.S. § 3929(b.1); Commonwealth v. Shifflett, 335 A.3d 1158 (Pa. 2025)',
            }
          : {
              if: 'this is a second offense' + (under === null ? ' and the amount was under $150' : ''),
              short: 'a second offense',
              needs: ['how many earlier offenses count'],
            },
    },
    notes: [],
  };
}

/* ---- 18 Pa.C.S. § 3027(c): promoting prostitution, subsection (a)(5) to (9) ----
 * The number of the offense sets the grade the Commission lists. Two other grounds make even a first one a third-degree felony, and nothing on the list asks about them. A third offense is a felony already. */
const PROMOTE = /^18 Pa\.C\.S\. § 3027\(a\)\([5-9]\)$/,
  COMPELS = 'the person compelled someone to engage in or promote prostitution',
  OWN_CARE =
    'the person promoted the prostitution of a spouse, child or ward, or of someone the person was responsible for';
/* Each ground as a result of its own. */
const GROUNDS = {
    compelled: { if: COMPELS, short: 'compulsion', needs: 'whether the person compelled anyone' },
    'in-care': {
      if: OWN_CARE,
      short: 'a spouse, child, ward or someone in the person’s care',
      needs: 'whether the person was responsible for the one who was promoted',
    },
  },
  /* The family points go on top of compulsion only on a finding of their own. */
  APART =
    'there is a separate court finding that the victim was a family or household member, which did not already set the grade';
/* Is it asked whether the court's family finding is separate from what set the grade? Only where both grounds are proved and there is a finding of the court. dv: the family answer. */
export const apartAsked = (dv, f) => f.compelled === 'yes' && f.inCare === 'yes' && dv === 'found';
/* Whether the family points count on the felony by compulsion. The court has to find the relationship, and that finding must not have set the grade: 204 Pa. Code § 303a.3(b)(3). An admission or an agreement is not taken for a finding of the court, so it leaves this open.
   → true | false | null while it is open. The answer about a separate finding counts only while it is asked for, so one that is left from other answers moves nothing. */
export const familyApart = (dv, f) =>
  dv === 'no'
    ? false
    : dv !== 'found'
    ? null
    : f.inCare === 'no'
    ? true
    : apartAsked(dv, f)
    ? yes(f.familyApart)
    : null;
/* What is missing before those points count, once the relationship is entered. */
export const apartNeeds = dv =>
  dv === 'found'
    ? 'whether the court’s family finding already set the grade'
    : 'a separate court finding that the victim was a family or household member';
/* dv: the answer about a family or household member. The points go with compulsion and never with the relationship that makes the grade (index.mjs, familyIsElement). */
function promoting(e, f, find, dv) {
  const compelled = yes(f.compelled),
    inCare = yes(f.inCare),
    felony = any(compelled, inCare),
    can = [...(felony !== true ? [e.cls] : []), ...(felony !== false ? ['F-3'] : [])],
    line = ground => ownEntry(`own:promoting-${e.cite.slice(-2, -1)}-${ground}`),
    left = [compelled === null && 'compelled', inCare === null && 'in-care'].filter(Boolean),
    join = (k, by) => left.map(g => GROUNDS[g][k]).join(by),
    /* Compulsion with the family points: a result of its own while it is open whether they count. */
    points = familyApart(dv, f),
    added = {
      entry: line('compelled'),
      with: { dv: 'found' },
      facts: { compelled: 'yes', inCare: 'yes', familyApart: 'yes' },
      ...(compelled
        ? { id: 'points-apart', if: APART, short: 'a separate family finding' }
        : { id: 'points-added', if: COMPELS + ', and ' + APART, short: 'compulsion and a separate family finding' }),
      needs: [...(compelled ? [] : [GROUNDS.compelled.needs]), apartNeeds(dv)],
      cite: '18 Pa.C.S. § 3027(c)(1)(i)(B)–(C); 204 Pa. Code § 303a.3(b)(3), (b)(5)(iv)',
    };
  return {
    key: '18-3027',
    section: '§ 3027(c)(1)(i)',
    cite: '18 Pa.C.S. § 3027(c)(1)(i)(B)–(C)',
    url: at('18', 30, 27),
    asks: ['compelled', 'inCare', 'familyApart'],
    now: can[0],
    can,
    why: [compelled === true && COMPELS, inCare === true && OWN_CARE].filter(Boolean),
    /* The relationship makes the grade only where compulsion is not what makes it, so the family points can still be a fact of their own beside compulsion. */
    line: cls =>
      cls !== 'F-3'
        ? e
        : line(compelled === false || (inCare === true && compelled !== true) ? 'in-care' : 'compelled'),
    open: {
      'F-3': [
        /* The two grounds are one result while both are open, because they bring the same score. A ground by itself has an id of its own, because another count can wait for the other one. */
        ...(left.length < 2
          ? left.map(g => ({
              ...GROUNDS[g],
              needs: [GROUNDS[g].needs],
              entry: line(g),
              id: 'F-3-' + g,
              like: 'F-3',
            }))
          : [{ if: join('if', ', or '), short: join('short', ', or '), needs: left.map(g => GROUNDS[g].needs) }]),
        ...(compelled === null && YES(dv) && points === null ? [{ ...added, onTop: true }] : []),
      ],
    },
    /* The grade is settled, and an open point can still move the score. With compulsion open this stands whether or not the family question is answered yet. */
    beside:
      felony && compelled !== false && points === null && (!compelled || YES(dv))
        ? [{ family: 'score', ...added }]
        : [],
    notes: [
      {
        text: 'The family question for the score is wider than these grounds and settles neither of them. It asks about any family or household member.',
        cite: '18 Pa.C.S. § 3027(c)(1)(i)(C); 204 Pa. Code § 303a.3(b)(5)(iv)',
        url: at('18', 30, 27),
      },
    ],
  };
}

/* ---- 62 P.S. § 1407: Medical Assistance provider fraud ---- */
function provider(e, f) {
  const prior = yes(f.mcarePrior),
    can = [...(prior !== true ? ['F-3'] : []), ...(prior !== false ? ['F-2'] : [])],
    needs = ['whether the person has an earlier conviction for conduct that § 1407(a) prohibits'];
  return {
    key: '62-1407',
    section: '62 P.S. § 1407(b)(1)',
    cite: '62 P.S. § 1407(b)(1)',
    url: 'https://www.legis.state.pa.us/WU01/LI/LI/US/HTM/1967/0/0021..HTM',
    asks: ['mcarePrior'],
    now: can.includes(e.cls) ? e.cls : can[0],
    can,
    why: [
      prior === true
        ? 'there is an earlier conviction for conduct that § 1407(a) prohibits'
        : 'there is no earlier conviction for conduct that § 1407(a) prohibits',
    ],
    line: cls => ownEntry(cls === 'F-2' ? 'own:mcare-fraud-repeat' : 'own:mcare-fraud-first'),
    open: {
      'F-2': {
        if: 'the person already had a conviction, in any state or federal court, for conduct that § 1407(a) prohibits',
        short: 'an earlier conviction for such fraud',
        needs,
      },
      'F-3': {
        if: 'the person had no earlier conviction, in any state or federal court, for conduct that § 1407(a) prohibits',
        short: 'no earlier conviction for such fraud',
        needs,
      },
    },
    notes: [],
  };
}

/* ---- 23 Pa.C.S. § 6344.3(h): no written notice within 72 hours ---- */
function notice(e, f) {
  const willful = yes(f.willful),
    late = not(yes(f.noticeTimely)),
    url = at('23', 63, 44, 3);
  return {
    key: '23-6344.3',
    asks: ['willful', 'noticeTimely'],
    none:
      willful === false
        ? {
            text: 'You answered that the failure was not willful. Only a willful failure is a crime under § 6344.3(h), so this is no crime on the facts entered. No figure is shown and nothing is counted.',
            cite: '23 Pa.C.S. § 6344.3(h)',
            url,
          }
        : late === false
        ? {
            text: 'You answered that written notice was given within 72 hours. That meets the duty, so this is no crime under § 6344.3(h). No figure is shown and nothing is counted.',
            cite: '23 Pa.C.S. § 6344.3(g)(1), (h)',
            url,
          }
        : null,
    only: list(
      [
        willful === null && 'the failure was willful',
        late === null && 'no written notice was given within 72 hours',
      ].filter(Boolean),
    ),
    now: e.cls,
    can: [e.cls],
    line: () => e,
    open: {},
    why: [],
    notes: [],
  };
}

const READ = [
  [e => e.cite === CUSTODY && ['F-2', 'F-3', 'M-2'].includes(e.cls), custody, true],
  [e => THREAT.test(e.cite) && ['F-3', 'M-1'].includes(e.cls), threat, true],
  [e => HARASS.test(e.cite) && ['M-3', 'Summary'].includes(e.cls), harassment, false],
  [e => DISORDER.test(e.cite) && ['M-3', 'Summary'].includes(e.cls), disorderly, false],
  [e => e.id === 'own:retail-theft-summary', retail, false],
  [e => PROMOTE.test(e.cite) && ['M-1', 'M-2'].includes(e.cls), promoting, true],
  [e => /^own:mcare-fraud-(first|repeat)$/.test(e.id), provider, true],
  [e => e.id === 'own:clearance-notice', notice, true],
];
/* e: the chosen line. f: the facts of the count. lines: the listing. started: an attempt, a solicitation or a conspiracy. It keeps the grade of the crime itself, so the same facts decide it, but no summary offense is offered for one.
   dv: the answer about a family or household member (findings.mjs). Returns null where nothing here speaks to this line. */
export function settle(e, f, lines, started, dv) {
  const hit = READ.find(([fits, , tries]) => fits(e) && (tries || !started));
  if (!hit) return null;
  const find = (cite, cls, re) => lines.find(x => !x.removed && x.cite === cite && x.cls === cls && re.test(x.desc)),
    g = hit[1](e, f, find, dv),
    out = { asks: g.asks, notes: g.notes, none: g.none || null, only: g.none ? '' : g.only || '', open: [], entry: e };
  if (g.none) return out;
  const to = g.now === e.cls ? e : g.line(g.now);
  if (!to) return out; // the listing no longer has that line: the chosen one stays, and nothing is said about it
  if (to !== e) {
    out.entry = to;
    out.moved = {
      text: `The answers rule out ${GRADES[e.cls].words}: ${list(g.why)}. These figures are for ${
        GRADES[g.now].words
      }.`,
      cite: g.cite,
      url: g.url,
    };
  }
  /* A grade can have more than one result, where the facts that bring it give it different scores. */
  out.open = [
    ...g.can
      .filter(cls => cls !== g.now)
      .flatMap(cls => [].concat(g.open[cls]).map(o => ({ entry: g.line(cls), cls, id: cls, ...o }))),
    ...(g.beside || []).map(o => ({ cls: g.now, ...o })),
  ]
    .filter(o => o.entry)
    .map((o, i) => ({
      cite: g.cite,
      ...o,
      id: `grade-${g.key}-${o.id}`,
      like: o.like && `grade-${g.key}-${o.like}`,
      rank: i + 1,
      section: g.section,
      url: g.url,
      asks: g.asks,
      unless: `the offense is ${GRADES[g.now].words}`,
    }));
  return out;
}
/* A mandatory jail term of an own line, in the shape limits.js gives one. */
export const fixedOf = l =>
  l && {
    kind: 'jail',
    term: termOf(l.days),
    flat: !!l.flat,
    text: l.text,
    cite: l.cite,
    url: l.url,
    more: l.more || [],
  };
/* The results that an open fact, or an open date, would bring instead (makers.mjs). */
export function make(a, row, info, { add }) {
  for (const o of row.open || []) {
    const own = isOwn(o.entry.id) && figuresOf(o.entry.id, row.facts),
      f = own || GRADES[o.cls],
      /* The same grade with another score leaves the maximum and the fine as they are. */
      alike = o.cls === row.grade;
    add({
      id: o.id,
      ...(o.like && { like: o.like }),
      ...(o.onTop && { onTop: true }), // one more finding on another result of the same grade (branches.mjs)
      family: o.family || 'grade',
      rank: o.rank,
      section: o.section,
      status: 'open',
      if: o.if,
      unless: o.unless,
      short: o.short,
      grade: o.entry.cls,
      ogs: o.ogs ?? o.entry.ogs, // with the points that were found for this count (index.mjs)
      entry: o.entry,
      ...(!alike && { most: f.most, fine: f.fine }),
      floor: null,
      moves: alike ? ['range', 'probation'] : ['maximum', 'range', 'probation', 'fine'],
      needs: o.needs,
      asks: o.asks,
      cite: o.cite,
      url: o.url,
    });
  }
  const l = row.entry && isOwn(row.entry.id) && figuresOf(row.entry.id, row.facts);
  if (l && l.was)
    add({
      id: 'before-act-58',
      family: 'date',
      section: 'the earlier § 1543(b)',
      status: 'open',
      if: `the offense was before ${l.until}`,
      short: `an offense before ${l.until}`,
      most: l.was.most,
      fine: l.was.fine,
      floor: null,
      fixed: fixedOf(l.was.least),
      moves: ['maximum', 'minimum', 'fine'],
      needs: ['the day of the offense'],
      asks: ['offenseDate'],
      cite: 'Act 58 of 2025',
      url: l.url,
    });
}
