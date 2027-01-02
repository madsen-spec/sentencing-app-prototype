/* What one count can bring when a fact the app does not have turns out one way or the other.
 *
 * The ordinary result of a count is its own maximum, its own fixed minimum and its own range. A branch is another complete result: the minimum, the maximum and the range that go together
 * if one statute applies. Every screen, total and report reads the same branches, so a floor from one result is never shown beside a ceiling from another.
 *
 * branch = {
 *   id, family,
 *   status: 'open'   the facts entered so far leave it possible
 *         | 'fits'   the facts entered meet it. It still needs the notice and the proof that its statute asks for.
 *         | 'found'  the sentencing court has ruled that it applies
 *   rank:  its place among the branches of its family, section: the section it comes from, short: the condition in a few words
 *   if:    'the person had one earlier conviction …'     the condition, to stand after “If ”
 *   when:  the sentence for the list of minimums that turn on a fact. A result that stands beside the ordinary one with figures of its own leaves it out.
 *   floor: { y, m, d, h } | null, life: true | false
 *   ceiling: months | null      null leaves the ordinary maximum as it is. A ceiling never lowers it: the minimum is “at least” that long, so a longer ordinary maximum stays within reach.
 *   also:  { text, cite, url }  what the ceiling leaves open: a greater sentence, or one that is the court's own choice. A ceiling with such a note is only the pair of the minimum, so every total that holds it reads “or more” (scenarios.mjs)
 *   once:  true where one criminal episode can bring this result only once, however many of its counts would qualify
 *   grade, ogs, prs, maximum (months), fine (words), stack { with, cite, url }: what this result sets for itself where a fact changes the grade, the gravity score, the prior record score, the fine or the order
 *           in which the sentences run. Each is optional, and what is left out stays as it is in the ordinary result. A new grade or score takes its range from its own cell of the matrix.
 *   most:  a maximum that is not a number of months: { days }, { life: true } for a maximum of life that the court need not impose, or { none: true } for a fine and no jail (unlisted.mjs). fixed: the whole mandatory term of this result, or null for none
 *   entry: the listed line this result stands on, where another line has that grade. A result with the grade 'Summary' has no score and no range
 *   moves: the rows of the totals this result can change: 'maximum', 'minimum', 'range', 'probation', 'fine'. Without it: 'minimum' and 'maximum'
 *   like: the id of another branch that the same fact brings, where two clauses give two results for it. A count without this one takes that one in the scenario, and a figure that is the same in both prints once
 *   onTop: one more finding on another branch of the same grade. It changes the score, so no rule that goes by the grade waits for it (model.js, eitherWay)
 *   unless: the opposite of “if”, for a result with a grade of its own: a rule that only the ordinary grade brings depends on it
 *   say, more: a sentence for the notes of the charge, and further notes { text, cite, url } that go with it
 *   needs: [what is still missing or unsettled, each in words], asks: [the ids of the questions that decide it, questions.js]
 *   several, severalIf: “short” and “if” where counts with different figures share one result
 *   proof: who must show it, how and when; still: the same in one sentence, for a result that fits what was entered
 *   cite, url, shown: the citation beside the sentence, where it is shorter }
 *
 * The branches made here are the ones that turn on an earlier conviction or on someone's age. Others have a file of their own and are listed in makers.mjs.
 *
 * Read in the statutes as they stood on December 25, 2026: 42 Pa.C.S. §§ 9714, 9715, 9717, 9718, 9718.2, 9756(b).
 */
import { SAYS } from './accepted.mjs';
import { admissionNotes, priors } from './history.mjs';
import { MAKERS } from './makers.mjs';
import { limitFor, mostWords } from './unlisted.mjs';

export const FAMILY = {
  /* No fact, but a second source for the same score (sources.mjs). It stands right beside the ordinary range. */
  source: { order: 0, label: 'The score in the printed Code', out: 'The score in the printed Code' },
  violent: {
    order: 1,
    label: 'Earlier convictions for a crime of violence',
    out: 'The minimum for earlier crimes of violence',
  },
  sexual: {
    order: 2,
    label: 'Earlier convictions for a listed sexual offense',
    out: 'The minimum for earlier listed sexual offenses',
  },
  murder: {
    order: 3,
    label: 'An earlier conviction for murder or voluntary manslaughter',
    out: 'Life for a second murder',
  },
  child: { order: 4, label: 'The victim’s age', out: 'The minimum for a young victim' },
  elder: { order: 5, label: 'An older victim', out: 'The minimum for an older victim' },
  dui: { order: 6, label: 'Earlier DUI matters', out: 'The higher grade or minimum for an earlier DUI matter' },
  refusal: { order: 6.5, label: 'What the refusal proves', out: 'The result without the refusal penalty' },
  grade: { order: 7, label: 'A fact that changes the grade', out: 'Another grade of this offense' },
  score: { order: 8, label: 'A finding that changes the gravity score', out: 'A higher gravity score' },
  gain: { order: 9, label: 'What the person gained', out: 'A fine measured by the gain' },
  paid: { order: 9.5, label: 'Payment for an arson', out: 'The fine for a paid arson' },
  prior: {
    order: 10,
    label: 'A conviction this score may have to leave out',
    out: 'A lower prior record score for this charge',
  },
  date: { order: 11, label: 'The day of the offense', out: 'The figures for another date' },
  /* These three are about the case, not about one charge (events.mjs). */
  event: { order: 12, label: 'Which counts came from one event', out: 'A sentence on each count' },
  sameday: {
    order: 13,
    label: 'Which DUI is sentenced first',
    out: 'A DUI sentenced the same day as an earlier offense',
  },
  outcome: { order: 14, label: 'How a count ended', out: 'The totals without a count' },
};
/* The rows of the totals a branch can change. */
export const movesOf = b => b.moves || ['minimum', 'maximum'];
const P9714 = { cite: '42 Pa.C.S. § 9714(a)', at: ['42', '9714'] },
  P9718 = { cite: '42 Pa.C.S. § 9718(a)', at: ['42', '9718'] };
const AGE_PROOF =
    'The Commonwealth must give notice before conviction, and the age has to be proved at trial beyond a reasonable doubt.',
  EITHER = 'The two terms are alternatives and are never added together.',
  STILL_AFTER = 'It still needs timely notice and proof of the earlier conviction.',
  STILL_TWO =
    'It still needs timely notice and proof that the earlier crimes came from separate criminal transactions, in the right order. Whether a jury must decide that is not settled.',
  ORDER = 'the second committed after the sentence for the first and a chance to reform',
  NOTICE_AFTER =
    'The Commonwealth must give notice. After a verdict it is due before sentencing. With a guilty plea it is due before the plea is entered. The court must have the complete record of earlier convictions. The judge decides whether they qualify, by a preponderance of the evidence.',
  SEPARATE =
    'Whether two convictions came from separate criminal transactions is a different question from whether they exist. A judge has decided it until now. After Erlinger v. United States (U.S. 2024) it is unsettled whether a jury must.';

/* A saved ruling and the answers that leave less possible than it counts (history.mjs). Either can be wrong, so no result that turns on earlier convictions is worked out, and the ordinary figures say that they are only that.
 * It speaks for its own section alone: a ruling under the other one can still set the figures. text: the whole notice, short: what stands in place of the minimum. */
const COUNTED = { one: 'one qualifying conviction', two: 'two or more qualifying convictions' };
const conflictOf = (h, section, limit) => ({
  section,
  ruled: h.ruled,
  most: h.most,
  text: `Conflicting history. ${SAYS.B01} The case has a saved court finding of ${
    COUNTED[h.ruled]
  } under ${section}, but ${
    h.said === 'none'
      ? 'you answered that there were none'
      : h.most
      ? 'the convictions entered allow only one'
      : 'no conviction entered can count for this charge'
  }. Check the dates and which charge the ruling covers. No repeat-offender figure or total under ${section} is available for this charge until you resolve the conflict. If the ruling stands, the figures shown here may be too low. ${
    h.most
      ? 'If a conviction is missing, add it.'
      : `If no earlier conviction counts, this charge has its ordinary maximum${
          limit.life ? ' of life' : limit.unknown || !limit.months ? '' : ' of ' + limit.plain
        } and no ${section} minimum.`
  }`,
  short: `Held back. A saved court ruling conflicts with the earlier convictions entered, so no ${section} minimum is shown.`,
});

/* A result that turns on a disputed fact: whether an earlier conviction came from a separate criminal transaction (history.mjs, priors). The judge decides that, so both outcomes stand in words and neither in a figure. brings: what one and what two convictions bring here. sure: the count is one that the statute reaches. */
const ENDS = {
  '§ 9714': {
    1: '10 years on each crime of violence charged here',
    2: 'one 25-year term for each criminal episode charged here',
  },
  '§ 9718.2': {
    1: 'a minimum of 25 years on each listed offense charged here',
    2: 'life in prison',
  },
};
function disputeOf({ dispute: d }, section, sure) {
  const it = d.many ? 'they' : 'it',
    set = can => {
      const l = can.filter(Boolean).map(n => ENDS[section][n]);
      return `${section} ${sure && can.length < 2 ? 'sets' : 'can set'} ${l.join(' or ')}.`;
    };
  return {
    dispute: true,
    section,
    text: `Held. Whether ${d.who} came from ${
      d.many ? 'separate criminal transactions' : 'a separate criminal transaction'
    } is disputed. If ${it} did, ${set(d.apart)} If ${it} did not, ${set(
      d.joined,
    )} No figure uses either until the court decides. The figures shown here leave both out and may be too low.`,
    short: `Held back. Whether an earlier conviction came from a separate criminal transaction is disputed, so no ${section} minimum is shown.`,
  };
}

/* Why the entered ones do not count, each reason once (history.mjs, counts). */
const whyNot = h => [...new Set((h.left || []).map(l => ' ' + l.why))].join('');

/* a: Limits, the engine's own limits. row and info: one charge. */
export function branchesOf(a, row, info, cov, tier) {
  const p = a.identify(row),
    f = row.facts || {},
    out = [],
    ruled = [],
    held = [],
    link = ([t, s]) => a.link(t, s),
    started =
      !!(row.adjustments && row.adjustments.inchoate) ||
      /Inchoate/.test(p.cite) ||
      /attempt\/solicitation\/conspiracy/i.test(p.desc);
  const add = b => out.push({ rank: 1, life: false, ceiling: null, also: null, needs: [], asks: [], proof: '', ...b });
  /* Who has to do what before a repeat-offender minimum can be imposed, as far as it has been entered. */
  const notice = kind => {
    const given = (row.history && row.history.notice && row.history.notice[kind]) || '';
    return given === 'yes'
      ? []
      : [
          given === 'no'
            ? 'notice from the Commonwealth, which it can still give, before a plea is entered or, after a verdict, before sentencing'
            : 'whether the Commonwealth has given notice',
        ];
  };

  /* ---- 42 Pa.C.S. § 9714: earlier crimes of violence ---- */
  const under = /^(?:2717|3311)$/.test(p.section) && p.title === '18'; // graded by another crime, § 9714(g) reaches it only if that crime was a first-degree felony
  if (cov || under) {
    const h = priors(row.history, 'violent', f.offenseDate),
      first = under ? 'the underlying crime was a first-degree felony and ' : '',
      status = n => (h.known && h.can[0] === n && !under ? (h.ruled ? 'found' : 'fits') : 'open'),
      needs = [
        ...(under ? ['whether the underlying crime was a first-degree felony'] : []),
        ...h.missing,
        ...(h.ruled ? [] : notice('violent')),
      ];
    if (h.conflict)
      held.push({
        family: 'violent',
        ...conflictOf(h, '§ 9714', info.limit),
        cite: '42 Pa.C.S. § 9714',
        url: link(P9714.at),
      });
    if (h.dispute && !h.can.length)
      held.push({
        family: 'violent',
        ...disputeOf(h, '§ 9714', !under),
        cite: '42 Pa.C.S. § 9714',
        url: link(P9714.at),
      });
    if (h.can.length === 1 && !h.can[0])
      ruled.push({
        family: 'violent',
        why: h.ruled
          ? 'You entered that the court ruled out § 9714.'
          : h.said === 'none'
          ? 'You answered that there is no earlier conviction for a crime of violence.'
          : 'No earlier conviction that you entered counts under § 9714.' + whyNot(h),
        cite: P9714.cite,
      });
    const one = h.can.includes(1),
      two = h.can.includes(2),
      words = {
        both: under
          ? `At least 10 years if the underlying crime was a first-degree felony and the person has an earlier conviction for a crime of violence. At least 25 years with two or more from separate criminal transactions, ${ORDER}.`
          : `At least 10 years if the person had already been convicted of a crime of violence. At least 25 years with two or more from separate criminal transactions, ${ORDER}.`,
        one: `At least 10 years if ${first}the person had already been convicted of a crime of violence.`,
        two: `At least 25 years if ${first}the person had already been convicted of two or more crimes of violence from separate criminal transactions, ${ORDER}.`,
      },
      law = { cite: under ? '42 Pa.C.S. § 9714(a), (g)' : P9714.cite, url: link(P9714.at) },
      admitted = admissionNotes(row.history, 'violent', f.offenseDate);
    if (one)
      add({
        id: 'violent-one',
        asks: ['history'],
        still: STILL_AFTER,
        family: 'violent',
        section: '§ 9714',
        status: status(1),
        if: first + 'the person had already been convicted of one crime of violence',
        short: 'one earlier crime of violence',
        when: two ? words.both : words.one,
        floor: { y: 10 },
        ceiling: 240,
        needs,
        proof: NOTICE_AFTER,
        admitted,
        ...law,
        cite: '42 Pa.C.S. § 9714(a)(1), (a.1), (d)',
        shown: law.cite,
      });
    if (two)
      add({
        id: 'violent-two',
        asks: ['history'],
        still: STILL_TWO,
        family: 'violent',
        rank: 2,
        section: '§ 9714',
        status: status(2),
        if:
          first +
          'the person had already been convicted of two or more crimes of violence from separate criminal transactions, ' +
          ORDER,
        short: 'two or more earlier crimes of violence',
        once: true,
        when: one ? words.both : words.two,
        floor: { y: 25 },
        ceiling: 600,
        /* 50 years goes with a minimum of 25, § 9714(a.1). It is no ceiling, § 9714(e). */
        also: {
          text: 'With two qualifying priors, 25 to 50 years illustrates one term. A longer sentence may be possible. Life requires a separate decision. The court may impose life without parole if it finds that 25 years is not enough to protect the public safety.',
          cite: '42 Pa.C.S. § 9714(a)(2), (a.1), (e)',
          url: law.url,
        },
        needs,
        proof: NOTICE_AFTER + ' ' + SEPARATE,
        admitted,
        ...law,
        cite: '42 Pa.C.S. § 9714(a)(2), (a.1), (d)',
        shown: law.cite,
      });
  }

  /* ---- 42 Pa.C.S. § 9718.2: earlier listed sexual offenses ---- */
  if (tier && tier.answer !== 'no' && tier.ask !== 'object') {
    const h = priors(row.history, 'sexual', f.offenseDate),
      first = tier.answer === 'need' ? tier.needs + ' and ' : '',
      lead = tier.answer === 'need' ? `If ${tier.needs}: at` : 'At',
      status = n => (h.known && h.can[0] === n && tier.answer === 'yes' ? (h.ruled ? 'found' : 'fits') : 'open'),
      needs = [
        ...(tier.answer === 'need' ? ['whether ' + tier.needs] : []),
        ...h.missing,
        ...(h.ruled ? [] : notice('sexual')),
      ],
      one = h.can.includes(1),
      two = h.can.includes(2),
      url = link(['42', '9718.2']),
      admitted = admissionNotes(row.history, 'sexual', f.offenseDate),
      LISTED = 'an offense listed in 42 Pa.C.S. § 9799.14, or an equivalent crime',
      words = {
        both: `${lead} least 25 years if the person had already been convicted of ${LISTED}. Life with two or more from separate criminal transactions, ${ORDER}.`,
        one: `${lead} least 25 years if the person had already been convicted of ${LISTED}.`,
        two: `${
          tier.answer === 'need' ? `If ${tier.needs}: life` : 'Life'
        } if the person had already been convicted of two or more offenses listed in 42 Pa.C.S. § 9799.14, or equivalent crimes, from separate criminal transactions, ${ORDER}.`,
      };
    if (h.conflict)
      held.push({ family: 'sexual', ...conflictOf(h, '§ 9718.2', info.limit), cite: '42 Pa.C.S. § 9718.2', url });
    if (h.dispute && !h.can.length)
      held.push({
        family: 'sexual',
        ...disputeOf(h, '§ 9718.2', tier.answer === 'yes'),
        cite: '42 Pa.C.S. § 9718.2',
        url,
      });
    if (h.can.length === 1 && !h.can[0])
      ruled.push({
        family: 'sexual',
        why: h.ruled
          ? 'You entered that the court ruled out § 9718.2.'
          : h.said === 'none'
          ? 'You answered that there is no earlier conviction for an offense listed in § 9799.14.'
          : 'No earlier conviction that you entered counts under § 9718.2.' + whyNot(h),
        cite: '42 Pa.C.S. § 9718.2(a)',
      });
    if (one)
      add({
        id: 'sexual-one',
        asks: ['history'],
        still: STILL_AFTER,
        family: 'sexual',
        section: '§ 9718.2',
        status: status(1),
        if:
          first +
          'the person had already been convicted of one offense listed in 42 Pa.C.S. § 9799.14 or an equivalent crime',
        short: 'one earlier listed sexual offense',
        when: two ? words.both : words.one,
        floor: { y: 25 },
        ceiling: 600,
        also: {
          text: 'With one qualifying prior, 25 to 50 years illustrates one term. A longer sentence may be possible. Section 9718.2(d) does not rule one out.',
          cite: '42 Pa.C.S. § 9718.2(b), (d)',
          url,
        },
        needs,
        proof: NOTICE_AFTER,
        admitted,
        cite: '42 Pa.C.S. § 9718.2(a)(1), (b), (c)',
        shown: '42 Pa.C.S. § 9718.2(a)',
        url,
      });
    if (two)
      add({
        id: 'sexual-two',
        asks: ['history'],
        still: STILL_TWO,
        family: 'sexual',
        rank: 2,
        section: '§ 9718.2',
        status: status(2),
        if:
          first +
          'the person had already been convicted of two or more offenses listed in 42 Pa.C.S. § 9799.14, or equivalent crimes, from separate criminal transactions, ' +
          ORDER,
        short: 'two or more earlier listed sexual offenses',
        once: true,
        when: one ? words.both : words.two,
        floor: null,
        life: true,
        needs,
        proof: NOTICE_AFTER + ' ' + SEPARATE,
        admitted,
        cite: '42 Pa.C.S. § 9718.2(a)(2), (c)',
        shown: '42 Pa.C.S. § 9718.2(a)',
        url,
      });
  }

  /* ---- 42 Pa.C.S. § 9715: a second murder ---- */
  if (info.minimum.when.some(w => /§ 9715\(a\)/.test(w.cite))) {
    const w = info.minimum.when.find(w => /§ 9715\(a\)/.test(w.cite));
    add({
      id: 'murder',
      family: 'murder',
      section: '§ 9715',
      status: 'open',
      if: 'the person has an earlier conviction for murder or voluntary manslaughter',
      short: 'an earlier murder or voluntary manslaughter',
      when: w.text,
      floor: null,
      life: true,
      needs: ['whether the person has an earlier conviction for murder or voluntary manslaughter'],
      proof: 'The court decides at sentencing, from the record of earlier convictions.',
      cite: w.cite,
      url: w.url,
    });
  }

  /* ---- 42 Pa.C.S. § 9718(a): the victim's age. The two terms are alternatives and are never added. ---- */
  const age = /^\d+$/.test(f.victimAge) ? +f.victimAge : null,
    CHILD = [
      [/^2702\(a\)\(1\)$/, { 13: 5, 16: 2 }],
      [/^2702\(a\)\(4\)$/, { 16: 2 }],
      [/^3121\(a\)\([1-5]\)$/, { 16: 10 }],
      [/^3123\(a\)\([1-5]\)$/, { 16: 10 }],
      [/^3125\(a\)\([1-6]\)$/, { 16: 5 }],
      [/^2502\(c\)$/, { 13: 15 }],
    ],
    kid = p.title === '18' && CHILD.find(([re]) => re.test(p.key)),
    KIDS = /^42 Pa\.C\.S\. § 9718\(a\)/,
    asked = info.minimum.when.find(w => KIDS.test(w.cite));
  if (kid && asked && !(started && p.key !== '2502(c)')) {
    const t = kid[1],
      para = { 13: '(a)(2)', 16: '(a)(1)' },
      hit =
        age === null
          ? null
          : Object.keys(t)
              .map(Number)
              .sort((x, y) => x - y)
              .find(n => age < n) || 0;
    if (hit === 0) ruled.push({ family: 'child', why: `You entered a victim of ${age}.`, cite: P9718.cite });
    for (const n of Object.keys(t)
      .map(Number)
      .sort((x, y) => x - y)) {
      if (hit !== null && hit !== n) continue;
      const both = t[13] && t[16];
      add({
        id: 'child-' + n,
        asks: ['victimAge'],
        still: 'It still needs notice before conviction, and proof of the age at trial beyond a reasonable doubt.',
        family: 'child',
        rank: n,
        section: '§ 9718',
        status: hit === n ? 'fits' : 'open',
        if: both && n === 16 && hit === null ? 'the victim was 13, 14 or 15' : `the victim was under ${n}`,
        short: both && n === 16 ? 'a victim of 13 to 15' : `a victim under ${n}`,
        when: hit === null ? asked.text : `At least ${t[n]} years if the victim was under ${n}.`,
        floor: { y: t[n] },
        needs: hit === null ? ['the victim’s age on the day of the offense'] : [],
        proof: AGE_PROOF + (both ? ' ' + EITHER : ''),
        cite: `42 Pa.C.S. § 9718${both && hit === null ? '(a)' + (n === 13 ? '(2)' : '(1)') : para[n]}, (c), (c.1)`,
        url: link(P9718.at),
        shown: hit === null ? asked.cite : `42 Pa.C.S. § 9718${para[n]}`,
      });
    }
  }

  /* ---- 42 Pa.C.S. § 9717(a): a person under 60, and a victim over 60 who is not a police officer ---- */
  const old = info.minimum.when.find(w => /^42 Pa\.C\.S\. § 9717\(a\)/.test(w.cite)),
    own = /^\d+$/.test(f.defendantAge) ? +f.defendantAge : null;
  if (old) {
    const out60 =
      own !== null && own >= 60
        ? `You entered a defendant of ${own}, who is not under 60.`
        : age !== null && age < 60
        ? `You entered a victim of ${age}, who is not over 60.`
        : f.victimOfficer === 'yes'
        ? 'You answered that the victim is a police officer.'
        : '';
    if (out60) ruled.push({ family: 'elder', why: out60, cite: '42 Pa.C.S. § 9717(a)' });
    else {
      const missing = [
          age === null && 'the victim’s age',
          age === 60 && 'whether a victim of exactly 60 is “over 60”',
          own === null && 'the defendant’s age',
          !f.victimOfficer && 'whether the victim is a police officer',
          'whether § 9717 can still be enforced',
        ].filter(Boolean),
        n = /^At least (\d+) (year|month)s/.exec(old.text);
      add({
        id: 'elder',
        asks: ['victimAge', 'defendantAge', 'victimOfficer'],
        still:
          'No decision was found on whether § 9717 can still be enforced. Under Alleyne a jury would have to find both ages.',
        family: 'elder',
        section: '§ 9717',
        status: 'open',
        if: 'the person is under 60 and the victim is over 60 and not a police officer',
        short: 'a victim over 60',
        when: old.text,
        floor: n[2] === 'year' ? { y: +n[1] } : { m: +n[1] },
        chosen: /not automatic/.test(old.text),
        needs: missing,
        proof:
          'No decision was found on whether § 9717 can still be enforced. An older decision let the judge decide these facts by a preponderance of the evidence. Under Alleyne a jury would have to find them beyond a reasonable doubt.',
        cite: '42 Pa.C.S. § 9717(a)',
        url: old.url,
        shown: old.cite,
      });
    }
  }
  MAKERS.forEach(make => make(a, row, info, { p, f, started, add, rule: x => ruled.push(x) }));
  return { list: out, ruled, held };
}

/* A maximum of so many months, in the words of limits.js. */
const limitOf = (a, months) => {
  const y = months / 12,
    n = Number.isInteger(y) ? y : months,
    unit = Number.isInteger(y) ? 'year' : 'month';
  return {
    months,
    term: a.term(unit === 'year' ? { y: n } : { m: n }),
    plain: `${n} ${unit}${n === 1 ? '' : 's'}`,
    adjective: `${n}-${unit}`,
    other: null,
  };
};
/* The same charge under one branch: its limit, its minimum, its fine and its range, worked out together. cell: the cell of the matrix for the score this result has. */
export function under(a, row, info, b, cell) {
  if (b.life)
    return {
      ...info,
      limit: { life: true, months: null, plain: 'life' },
      minimum: {
        ...info.minimum,
        when: [],
        fixed: { kind: 'life', term: null, text: 'Life imprisonment.', cite: b.cite, url: b.url, more: [] },
      },
      range: info.range && {
        ...info.range,
        big: 'Life',
        sum: { life: true, alone: true },
        notes: [{ text: 'The statute requires life.', cite: b.cite, url: b.url }],
      },
    };
  const old = info.minimum.fixed,
    held = old && old.kind === 'jail' && b.floor && a.inMonths(old.term) >= a.inMonths(b.floor), // the longer of two floors on one count controls; they are not added
    limit = b.most
      ? limitFor(b.most)
      : b.maximum
      ? limitOf(a, b.maximum)
      : !b.ceiling || info.limit.life || info.limit.months >= b.ceiling
      ? info.limit
      : limitOf(a, b.ceiling),
    fixed =
      b.fixed !== undefined
        ? b.fixed
        : !b.floor || (old && (old.kind === 'life' || old.kind === 'years-to-life' || held))
        ? old
        : {
            kind: 'jail',
            term: a.term(b.floor),
            text: `At least ${a.termText(a.term(b.floor))} in prison.`,
            cite: b.cite,
            url: b.url,
            more: [],
          },
    minimum = {
      ...info.minimum,
      when: b.floor || b.fixed !== undefined ? [] : info.minimum.when,
      fixed,
      stack: b.stack || info.minimum.stack,
    },
    short = {
      ...info.short,
      ...(b.most ? { maximum: mostWords(b.most) } : b.maximum && { maximum: 'Up to ' + limit.plain }),
      ...(b.fine && { fine: b.fine }),
    };
  return { ...info, limit, minimum, short, range: cell ? a.fit(cell, limit, minimum) : null };
}
/* The row of a charge under one branch: its grade, its scores and its cell of the matrix. */
export const rowUnder = (row, b, cellAt) => {
  if (!b.grade && !b.ogs && (b.prs === undefined || b.prs === null)) return row;
  const ogs = b.grade === 'Summary' ? '' : String(b.ogs || row.ogs),
    prs = b.prs === undefined || b.prs === null ? row.prs : String(b.prs);
  return {
    ...row,
    entry: b.entry || row.entry,
    grade: b.grade || row.grade,
    ogs,
    /* A result with a score of its own has only that one (sources.mjs). */
    codeOgs: b.grade || b.ogs ? '' : row.codeOgs,
    prs,
    cell: cellAt(ogs, prs),
    /* In the result for a refusal that § 3804(c) does not cover that question is answered, so nothing there waits for it (refusal.mjs, exceptionOpen). */
    ...(b.id === 'refusal' && { refusal: { ...row.refusal, state: 'general' } }),
  };
};
