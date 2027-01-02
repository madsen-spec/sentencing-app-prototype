/* What a refused test proves, 75 Pa.C.S. § 3804(c).
 *
 * The lines of § 3802 for “refused testing” print the score that goes with the penalties of § 3804(c). That subsection reaches a refused breath test, and a refused blood test under a valid search warrant. It does not
 * reach a blood test that nobody had a warrant for: Commonwealth v. Monarch, 200 A.3d 51 (Pa. 2019), after Birchfield v. North Dakota, 579 U.S. 438 (2016). The name of the line does not say which test it was, or
 * whether the refusal is admitted or found. So the lawyer is asked both (questions.js, refusedTest and refusedProof), and the answers give one of three states:
 *   'tier'     a test that § 3804(c) names, and the refusal is admitted or found: the figures of the line stand
 *   'open'     anything that is missing, disputed or not settled: the figures of the line stand only with their condition (iff), and the whole result of the general impairment line stands beside them
 *   'general'  a blood test without a warrant: the general impairment penalty. A first offense takes the whole general line, with its score. From the second offense on, only the minimum and the fine change. Whether the
 *              grade and the score fall too is for counsel, so they stay as filed, and the whole general line stands beside them.
 * An accident that killed or seriously injured somebody brings § 3804(b), so then the line for an accident takes the place of the general one.
 * The name of the count stays as filed in every state, and so does what the refusal itself brings, such as the suspension of § 1547.
 *
 * Boats (30 Pa.C.S. § 5502) and the summary offense in 75 Pa.C.S. § 1543(b)(1.1)(i) have statutes of their own and are not read here. */
import './self.js';
import { CODE, CORRECTION } from './sources.mjs';

/* “1 month and 5 days” */
const termText = t => globalThis.self.SGChargeLimits.termText(t);
const FORM = 'DUI-incapable of safe driving: refused testing',
  GENERAL = 'DUI-general impairment/incapable of safe driving',
  CRASH = 'DUI-incapable of safe driving: accident w/BI/SBI/death',
  PENALTY = 'https://www.legis.state.pa.us/WU01/LI/LI/CT/HTM/75/00.038.004.000..HTM',
  CASES = 'Commonwealth v. Monarch, 200 A.3d 51 (Pa. 2019); Birchfield v. North Dakota, 579 U.S. 438 (2016)';
export const isRefused = e => !!e && /^75 Pa\.C\.S\. § 3802\(/.test(e.cite) && /refused testing/.test(e.desc);

/* The general line with the same number and the same marks, or the one for an accident. The general series stops at “4th/subsq,” so a fifth refusal has that one too. */
function lineBeside(e, list, crash) {
  const same = l => l.cite === e.cite && !l.removed;
  if (/§ 3802\(h\)/.test(e.cite))
    return list.find(
      l => same(l) && (crash ? /where there was an accident/ : /\(a\)\(1\) general impairment\)/).test(l.desc),
    );
  const desc = e.desc.replace(FORM, crash ? CRASH : GENERAL).replace(/\((?:4th|5th\/subsq) off\)/, '(4th/subsq off)');
  return list.find(l => same(l) && l.desc === desc);
}
const TEST = 'which test',
  PROOF = 'proof of refusal',
  BASIS = 'whether it covers that legal basis',
  /* The same in full, for the note on the charge. */
  WHOLE = {
    [TEST]: 'which test was refused',
    [PROOF]: 'whether the refusal is admitted or found',
    [BASIS]: 'whether § 3804(c) covers the legal basis of this blood test',
  };
/* → null for any other line. e: the line, f: what was answered about the count. */
export function refusalOf(e, f, list) {
  if (!isRefused(e)) return null;
  const { refusedTest: test = '', refusedProof: proof = '' } = f,
    crash = f.hurt === 'yes',
    missing = [
      !['breath', 'warrant', 'other'].includes(test) && TEST,
      test === 'other' && BASIS,
      !['admitted', 'found'].includes(proof) && PROOF,
    ].filter(Boolean),
    state = test === 'none' ? 'general' : missing.length ? 'open' : 'tier';
  return {
    state,
    test,
    proof,
    crash,
    first: /\(1st off\)/.test(e.desc),
    missing: state === 'open' ? missing : [],
    line: state === 'tier' ? null : lineBeside(e, list, crash) || null,
  };
}
/* A first offense without a warrant takes the whole general line. */
export const isWhole = r => !!r && r.state === 'general' && r.first && !!r.line;
export const isOpen = row => !!row && !row.none && !!row.refusal && row.refusal.state === 'open';
/* A count as it would be with the general impairment line in its place: the whole line, with everything that turns on a further fact there. */
export const asGeneral = x => {
  const less = x.row.refusal && x.row.refusal.other;
  return less ? { ...x, row: { ...less.row, uid: x.row.uid, id: x.row.id }, info: less.info } : x;
};
/* What the calculator is told (dui.js). While the answers are open it works out the penalties of § 3804(c), and every one of them then prints with its condition. */
export const penaltyOf = r =>
  !r || r.state === 'open'
    ? {}
    : r.state === 'tier'
    ? { duiRefusalTier: 'yes' }
    : { duiRefusalTier: 'no', duiOtherTier: r.crash ? 'B' : 'A' };

/* ---- the condition in the words of a figure ---- */
/* “72 hours, or restrictive probation, if § 3804(c) applies (missing: which test, proof of refusal)”. It is part of the words, so no surface can print the figure without it. */
const APPLIES = 'if § 3804(c) applies',
  AND = l => l.join(', and '),
  NUMBERS = l => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]);
/* list: the counted charges of one side. among: with other charges, the condition says which one it is about. */
export const conditionOf = (list, among) => {
  const on = list.filter(x => isOpen(x.row));
  return (
    on.length > 0 &&
    `${APPLIES}${among ? ` to charge${on.length > 1 ? 's' : ''} ${NUMBERS(on.map(x => x.id))}` : ''} (missing: ${[
      ...new Set(on.flatMap(x => x.row.refusal.missing)),
    ].join(', ')})`
  );
};
/* A figure that is no amount, such as “None found,” has no condition. “None” is a result of its own: a range of jail alone, with no probation in it. */
export const withIf = (words, iff) =>
  !iff || (!/\d/.test(words || '') && words !== 'None') || words.includes(APPLIES)
    ? words
    : `${words.replace(/\.$/, '')}${/, (?:or|plus) /.test(words) ? ',' : ''} ${iff}`;
/* The figure alone, and its condition. */
export const splitIf = t => {
  const at = String(t).search(/,? if § 3804\(c\) applies/);
  return at < 0 ? [t, ''] : [t.slice(0, at), t.slice(at).replace(/^,? /, '')];
};
/* A change to the figure that leaves its condition at the end. */
export const onFigure = (t, turn) => {
  const [words, iff] = splitIf(t);
  return withIf(turn(words), iff);
};
/* The figure under one more condition: “1 year if the offense …, and if § 3804(c) applies (missing: which test).” */
export const ifToo = (t, more) => {
  const [words, iff] = splitIf(t);
  return `${words} if ${more}${iff && ', and ' + iff}`;
};
/* Several figures in one line: “90 days, or 1 year under § 3803, if § 3804(c) applies (missing: which test), or 5 days under § 3804(a).” Figures side by side that have the same condition say it once. */
export const eitherIf = l => {
  const groups = [];
  for (const [words, iff] of l.map(splitIf)) {
    const last = groups[groups.length - 1];
    if (last && last.iff === iff) last.words += ', or ' + words;
    else groups.push({ words, iff });
  }
  return groups.map(g => withIf(g.words, g.iff)).join(', or ');
};
/* What stands in parentheses is mostly the same time in years, and a short place leaves it out. What is missing is never left out. */
export const inShort = t => t.replace(/ \((?!missing: )[^()]*\)/g, '');
/* The results of refusalResults() for a refusal that is still open, also where another count is counted in its place (scenarios.mjs). */
const OTHER = /^refusal(?:-led)?$/;
/* t: the totals with every other result beside them (scenarios.mjs). other: the same totals with the general impairment result on every open count. Each figure of t that is another one there says so. One that comes out the
 * same either way rests on something else, such as a longer minimum on another count, and stands as it is. The probation that § 3804(a)(1) adds beside that minimum does not make it another one: the jail term is as long. The maximum goes by the grade as filed, § 3803, so it has no condition. */
export function conditional(t, other, iff) {
  const of = (x, k) => (x && x[k]) || {},
    /* A total without a row for probation has none. */
    words = (r, side) => String(r.both || r[side] || 'None').replace(/, and [^,]* of probation$/, ''),
    /* l: the same figure there, or one for each order of sentencing that r stands for. null: not worked out there, so nobody can say that it is the same. */
    put = (r, l) => {
      /* The lower one of two ranges for one result stands alone too. */
      if (r.low)
        r.low = put(
          { ...r.low },
          l.map(q => q && (q.low || q)),
        );
      const turns = side => l.some(q => !q || words(r, side) !== words(q, side));
      if (r.both) {
        if (turns('together')) r.both = r.together = r.apart = withIf(r.both, iff);
      } else for (const side of ['together', 'apart']) if (turns(side)) r[side] = withIf(r[side], iff);
      return r;
    },
    ordinary = Object.fromEntries(other.rows.map(r => [r.key, r])),
    /* The same other result there. Where there is none, it changes nothing there, and the ordinary figure stands in its place. An order of sentencing goes by its name (events.mjs, byOrder), because two orders that come to the same figures here can have different ones there. */
    twins = (id, k) => {
      const { orders } = (t.scenarios || []).find(s => s.id === id) || {},
        found = (other.scenarios || []).find(s => s.id === id);
      return orders
        ? orders.map(o => (other.byOrder && other.byOrder.has(o) ? of(other.byOrder.get(o) || ordinary, k) : null))
        : [of(found || ordinary, k)];
    };
  for (const { key } of t.rows.filter(r => r.key !== 'maximum')) {
    const r = t.rows.find(r => r.key === key);
    (r.alts || []).filter(a => !OTHER.test(a.id) && !a.held).forEach(a => put(a, twins(a.id, key)));
    put(r, [of(ordinary, key)]);
  }
  /* The rows name these results as their parts, so they are changed where they stand. */
  for (const s of (t.scenarios || []).filter(s => !OTHER.test(s.id) && !s.held))
    for (const k of ['range', 'probation', 'minimum', 'fine']) if (s[k]) s[k] = put({ ...s[k] }, twins(s.id, k));
  return t;
}

/* ---- the other result (branches.mjs) ---- */
/* What would fall if the grade and the score went down with the penalty: '' where the general line has both of them as filed. A passenger under 18, an earlier § 3735 conviction or the number of the offense can make the grade by itself, and then only the score is left. */
const fallsOf = row => {
  const g = row.refusal.other.row;
  return g.grade !== row.grade ? 'both' : g.ogs !== row.ogs || g.codeOgs ? 'score' : '';
};
export function refusalResults(a, row, info, { add }) {
  const r = row.refusal;
  if (!r || !r.other || isWhole(r)) return;
  const { row: g, info: i } = r.other,
    open = isOpen(row),
    fixed = i.minimum.fixed,
    /* From the second offense on the minimum and the fine are the general ones already. What is left open is the grade and the score, where the two lines differ in them. */
    falls = fallsOf(row),
    what = falls === 'score' ? 'the gravity score' : 'the grade and the gravity score',
    verb = falls === 'score' ? ['falls', 'stays'] : ['fall', 'stay'];
  if (!open && !falls) return;
  add({
    id: open ? 'refusal' : 'refusal-grade',
    family: 'refusal',
    section: r.crash ? '§ 3804(b)' : '§ 3804(a)',
    status: 'open',
    ...(open
      ? {
          if: '§ 3804(c) does not cover the refusal',
          unless: '§ 3804(c) covers the refusal',
          short: 'a refusal that § 3804(c) does not cover',
          needs: r.missing.map(k => WHOLE[k]),
        }
      : {
          if: `${what} ${verb[0]} with the penalty`,
          unless: `${what} ${verb[1]} as filed`,
          short:
            falls === 'score'
              ? 'a score that falls with the penalty'
              : 'a grade and a score that fall with the penalty',
          needs: [`whether ${what} ${verb[0]} with the penalty`],
        }),
    grade: g.grade,
    ogs: g.ogs,
    /* The line beside the refusal can itself be one with two printed scores (sources.mjs). Then this result has both ranges, each with its score, and none of them is adopted. */
    ...(g.codeOgs && {
      ogsElse: g.codeOgs,
      unsure: `Two gravity scores are printed for the line for ${r.crash ? 'an accident' : 'general impairment'}. OGS ${
        g.ogs
      } is the ${CORRECTION}, and OGS ${g.codeOgs} is the ${CODE}. Neither is adopted here.${
        !open && g.codeOgs === row.ogs ? ` With the ${CODE} the score stays as filed.` : ''
      }`,
    }),
    maximum: i.limit.months,
    floor: fixed && fixed.kind === 'jail' ? fixed.term : null,
    fixed,
    fine: i.short.fine,
    stack: i.minimum.stack,
    moves: ['maximum', 'minimum', 'range', 'probation', 'fine'],
    asks: ['refusedTest', 'refusedProof'],
    proof: open ? 'The refusal has to be admitted or found.' : '',
    cite: `75 Pa.C.S. §§ 3803, 3804${r.crash ? '(b)' : '(a)'}`,
    url: PENALTY,
  });
}

/* ---- the license ---- */
/* The suspension and the interlock leave out a first offense that is penalized under § 3804(a). The rules say that a refusal line never gets that. Where § 3804(c) does not cover the refusal, or nobody knows yet, neither statute
 * says whether a person who refused gets it. So the rule waits, and the page never says that the exception fits. Everything that the refusal itself brings, § 1547 and the commercial license, stays as it is. */
const EXCEPTION = {
  'lic-dui-12-first': [
    'It does not cover this line.',
    'Whether it covers a refusal that § 3804(c) does not cover is not settled.',
    'exemption',
  ],
  'lic-dui-following-diversion-12': [
    'The first-offense exemption cannot apply because this line is not penalized under § 3804(a).',
    'The first-offense exemption covers a person penalized under § 3804(a). Whether it covers a refusal that § 3804(c) does not cover is not settled.',
    'exemption',
  ],
  'interlock-required': [
    'The first-offense exception does not fit this line because § 3804(a)(1) does not set the penalty.',
    'The first-offense exception covers a person penalized under § 3804(a)(1). Whether it covers a refusal that § 3804(c) does not cover is not settled.',
    'exception',
  ],
};
/* → null, or { status, needs, say } for a rule whose exception is open here (consequences.mjs). */
export function exceptionOpen(rule, row) {
  const x = EXCEPTION[rule.id],
    r = row.refusal;
  /* A line for an accident is penalized under § 3804(b), so the exception does not fit it. The interlock exception names § 3804(a)(1), the first offense alone. */
  if (!x || !r || r.state === 'tier' || r.crash || (rule.id === 'interlock-required' && !r.first)) return null;
  /* The app sets the space after a section sign so that no line breaks there, and the words here have a plain one. */
  const at = t => (rule.text.includes('§\u00a0') ? t.replace(/§ /g, '§\u00a0') : t),
    [was, now, name] = x;
  return {
    status: 'depends',
    needs: `${
      r.state === 'open' ? '§ 3804(c) covers the refusal, or ' : ''
    }the first-offense ${name} does not cover a person who refused a test`,
    say: { text: rule.text.replace(at(was), at(now)), refused: true },
  };
}
/* The same two exceptions on a line for general impairment or for a level under 0.10%, in a case that also has a line for refused testing from the same drive, as charged or in the offer. A plea to another line does not undo the refusal, and nothing settles whether the exceptions then fit. So these rules wait for that too, and never say that one fits.
 * met: what the answers say about the exception (consequences.mjs). An answer that already rules it out stands. */
const SPARED = {
  'lic-dui-first-general': ['exemption', 'Whether the first-offense exemption from a suspension fits after a refusal'],
  'interlock-first-general': ['exception', 'Whether the first-offense interlock exception fits after a refusal'],
};
SPARED['lic-dui-first-bac'] = SPARED['lic-dui-first-general'];
SPARED['interlock-first-bac'] = SPARED['interlock-first-general'];
export function afterRefusal(rule, row, met) {
  const x = SPARED[rule.id];
  if (!x || !row.refusedToo || (met && met.answer === 'no')) return met;
  const [name, title] = x;
  return {
    answer: 'open',
    status: 'depends',
    needs: [
      met && met.answer === 'yes' ? '' : (met && met.needs) || rule.needs,
      `the first-offense ${name} also covers a person who is said to have refused a test, which is not settled`,
    ]
      .filter(Boolean)
      .join(', and '),
    say: {
      title,
      text: `${rule.text} This case also has a line for refused testing. Whether the ${name} then fits is not settled.`,
      refused: true,
    },
  };
}
/* The events of the lines for refused testing in a list of charges: their letters, and '' for one that has none. entryOf: the line with that number. */
export const refusalsIn = (charges, entryOf) => [
  ...new Set(
    charges
      .filter(c => [c.spec, c.filed].some(x => x && x.offense !== undefined && isRefused(entryOf(x.offense))))
      .map(c => (c.facts || {}).event || ''),
  ),
];
/* Whether one of them can be from the drive of a count with these answers. Only two letters that differ rule that out. */
export const refusedBeside = (events, f) => (events || []).some(e => !e || !(f || {}).event || e === f.event);

/* ---- the note on the charge ---- */
const CLAUSE = { 1: '(1)', 2: '(2)', h: '(2)' },
  /* What a second or a later offense with a passenger under 18 adds to the jail term, § 3804(c.1)(2), (3). */
  ADDED = { 2: '1 month', 3: '6 months' };
/* n: the number of the offense, or h (dui-after.mjs, lineOf). */
export function refusalNote(k, row) {
  const r = row.refusal;
  if (!r) return null;
  const least =
      {
        1: '72 consecutive hours',
        2: '90 days',
        h: '90 days',
      }[k.n] || '1 year',
    tier = `3804(c)${CLAUSE[k.n] || '(3)'}`,
    note = (text, cite) => ({ key: true, text, cite, url: PENALTY });
  if (r.state === 'tier')
    return note(
      `You answered that the refusal of a ${
        r.test === 'breath' ? 'breath test' : 'blood test under a valid search warrant'
      } ${r.proof === 'found' ? 'was found' : 'is admitted'}. Section ${tier} then sets at least ${least}${
        ADDED[k.child] ? `, and § 3804(c.1) adds at least ${ADDED[k.child]} for the passenger under 18` : ''
      }.`,
      `75 Pa.C.S. §§ 1547, ${tier}`,
    );
  if (r.state === 'open')
    return note(
      `The minimum and the fine of § ${tier} cover a refused breath test, and a refused blood test under a valid search warrant, once the refusal is admitted or found. Missing: ${AND(
        r.missing.map(m => WHOLE[m]),
      )}.${r.proof === 'disputed' ? ' You answered that the refusal is disputed.' : ''}${
        r.test === 'other'
          ? ' The grading section, § 3803(b)(2), (4) and (4.1), also names a court order and any other constitutional basis. Section 3804(c) does not.'
          : ''
      } Without them the penalty of § 3804${r.crash ? '(b)' : '(a)'} is used, and it stands beside these figures.`,
      `75 Pa.C.S. §§ 3803, 3804; ${CASES}`,
    );
  if (!r.other) return null;
  const { row: g, info: i } = r.other,
    f = i.minimum.fixed;
  return note(
    `You answered that the blood test had no warrant. Section 3804(c) does not cover that refusal, so the ${
      r.crash ? 'penalty for an accident' : 'general impairment penalty'
    } is used: ${
      f.kind === 'probation'
        ? '6 months of probation'
        : `at least ${termText(f.term)}` +
          (ADDED[k.child] ? `, including ${ADDED[k.child]} for the passenger under 18,` : '')
    } and a fine of ${i.short.fine}. ${
      r.first
        ? `The gravity score is ${g.ogs}, from the line for ${
            r.crash ? 'an accident' : 'general impairment'
          }. The charge keeps its name.`
        : {
            both: 'The grade, the maximum and the gravity score stay as filed. Counsel must decide whether they fall too, § 3803.',
            score:
              'The gravity score stays as filed. Counsel must decide whether it falls too. The grade is the same either way.',
            '': 'The grade and the gravity score are the same either way.',
          }[fallsOf(row)]
    }${
      r.crash
        ? ''
        : ' If an accident injured or killed anyone, or damaged property, § 3804(b) sets a higher minimum and fine.'
    }`,
    `75 Pa.C.S. §§ 3803, 3804(a), (b); ${CASES}`,
  );
}
