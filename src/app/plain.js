/* The client summary in its own words. Every sentence is in content/plain.json, so the wording can be read and changed there. This file only decides which ones print, and in what order. */
import plain from '../../content/plain.json';
import {
  NOT_BY_CONVICTION,
  boards,
  byArea,
  cap,
  chargesOf,
  conditionsOf,
  forClient,
  isDui,
  minimums,
  needs,
  nthOpen,
  provisional,
  ruledOn,
  sentenceOf,
  twoScores,
} from './model.js';
import { RANK } from './areas.js';
import { clientChanges, isAfter, isClosed, isEarly, isNoDay, isOdd, lacksLaw } from './currency.js';
import { heldBy, isHeld } from './misfit.js';
import { isRetail } from './retail.js';
import { eitherOf, mixedOf } from '../engine/scenarios.mjs';
import { COUNTS_BAN, EXCLUDED } from '../engine/prior.mjs';
import { isOpen, splitIf } from '../engine/refusal.mjs';

/* ---- figures ---- */
const shape = (s, whole) =>
  new RegExp(
    (whole ? '^' : '') + s.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\d\}/g, '(.+?)') + (whole ? '$' : ''),
    whole ? '' : 'g',
  );
const WHOLE = plain.figures.whole.map(([a, b]) => [shape(a, true), b]),
  /* A figure inside a part is kept: “{1}” is the first one in it. */
  PARTS = plain.figures.parts.map(([a, b]) => [shape(a), b.replace(/\{(\d)\}/g, '$$$1')]);
/* A phrase the app prints, in the client's words. “Charge 2” loses its capital when it no longer opens the sentence. */
export function tell(text) {
  const hit = WHOLE.find(([re]) => re.test(text)),
    out = hit
      ? text.replace(hit[0], (...m) =>
          hit[1].replace(/\{(\d)\}/g, (_, n, at) => (at ? m[n].replace(/^Charge/, 'charge') : m[n])),
        )
      : text;
  return PARTS.reduce((t, [re, to]) => t.replace(re, to), out);
}
export const known = text =>
  WHOLE.some(([re]) => re.test(text)) || PARTS.some(([re]) => new RegExp(re.source).test(text));
/* A sentence ends with a period. A bare figure does not. */
export const ended = t =>
  /[.”]$/.test(t) ||
  !/\. |\b(?:is|are|was|were|has|have|had|must|may|could|depends?|appl(?:y|ies)|injured|weighed)\b/.test(t)
    ? t
    : t + '.';
const low = t => t.charAt(0).toLowerCase() + t.slice(1);
/* “(charge 1)” goes inside the sentence, so the period before it comes out, even one that stands before a closing quotation mark. */
export const tagged = (text, charges) => (charges ? text.replace(/\.(”?)$/, '$1') + ` (${charges}).` : text);
/* What may help speaks of “this record” and “other convictions,” so there the charge comes first. */
export const led = (text, charges, side = '') => (charges ? `${cap(charges)}${side}: ${low(text)}` : text);
/* What a refused test proves is for the lawyer to settle (engine/refusal.mjs). The client gets neither of the two results: no figure that rests on § 3804(c), and no range while the score turns on the refusal. The maximum stays, because it goes by the grade as filed.
   One view of the case is read here once, before the sheet or its table with the offer is written, so no page of either can print such a figure. */
const REFUSED = plain.figures.refused,
  byRefusal = a => a.family === 'refusal';
/* A row or another result with these words for every figure that rests on § 3804(c). Another charge can settle the sentences at the same time and leave only the sum open, so each side is read by itself and a settled one stays. */
const openIn = (r, words) => {
  const put = t => (splitIf(t || '')[1] ? words : t),
    [together, apart] = [put(r.together), put(r.apart)];
  return {
    ...r,
    both: put(r.both) || (together === words && apart === words ? words : r.both),
    together,
    apart,
    ...(r.low && { low: openIn(r.low, words) }),
    ...(r.high && { high: openIn(r.high, words) }),
  };
};
/* The notes under a minimum say what can take the place of its jail term. For a charge without a settled minimum there is none, so its note goes and the note of another charge stays. */
const gapsFor = (gaps, open) =>
  gaps.flatMap(g => {
    const [, ids, end] = /^Charges? ([\d, and]+): (.*)$/.exec(g) || [],
      all = ids ? ids.match(/\d+/g).map(Number) : [],
      left = all.filter(id => !open.includes(id));
    return left.length === all.length ? [g] : left.length ? [`${cap(chargesOf(left))}: ${end}`] : [];
  });
/* own: 'all' where the row speaks for such a charge alone, 'range' where only its score is open. open: the charges whose refusal is open, where the row speaks for several charges. The words then name them, because another charge can have a refused test of its own that is settled. */
const rowFor = (r, own, open) => {
  const alts = (r.alts || []).filter(a => !byRefusal(a)),
    words =
      r.key !== 'minimum' ? REFUSED.short : open.length ? REFUSED.whyOf.replace('{0}', chargesOf(open)) : REFUSED.why,
    ranged = ['range', 'probation'].includes(r.key),
    shut = { both: words, together: words, apart: words };
  if (r.key === 'maximum') return { ...r, alts };
  /* No figure of another result stands beside a range that is not shown. The result without an excluded conviction stays all the same, in these words, because the sheet reads from it that the score has to be worked out again. */
  if (own === 'all' || (ranged && (own || (r.alts || []).some(byRefusal))))
    return {
      ...r,
      ...shut,
      gaps: [],
      alts: alts.filter(a => a.settled && isRecount(a)).map(a => ({ ...a, ...shut })),
      none: false,
    };
  return {
    ...openIn(r, words),
    gaps: r.key === 'minimum' ? gapsFor(r.gaps, open) : r.gaps,
    /* Another result with nothing settled in it tells the client nothing. One that is entered stays, because it leads the row. */
    alts: alts.map(a => openIn(a, REFUSED.short)).filter(a => a.both !== REFUSED.short || a.settled),
  };
};
const totalsFor = (t, own, open = []) => t && { ...t, rows: t.rows.map(r => rowFor(r, own, open)) };
const ownOf = x => (isOpen(x.row) ? 'all' : (x.info.branches || []).some(byRefusal) ? 'range' : '');
export function asClient(v) {
  if (!v.live.some(ownOf)) return v;
  const as = new Map(
      v.views.map(x => {
        const own = ownOf(x),
          open = own === 'all';
        return [
          x,
          !own
            ? x
            : {
                ...x,
                solo: totalsFor(x.solo, own),
                /* An earlier DUI after a diversion program would raise the same minimum. */
                info: {
                  ...x.info,
                  branches: x.info.branches.filter(b => !byRefusal(b) && !(open && b.family === 'dui')),
                },
                range: x.range && { ...x.range, words: REFUSED.short, rc: false, hours: '', either: '' },
                ranges: [],
                ...(open && { fine: REFUSED.short, min: { ...x.min, text: REFUSED.why, caution: '' } }),
              },
        ];
      }),
    ),
    of = x => as.get(x) || x,
    on = is => (v.views.length > 1 ? v.live.filter(x => is(ownOf(x))).map(x => x.id) : []),
    counted = v.live.filter(x => v.totals && v.totals.counted.includes(x.id)).map(ownOf);
  return {
    ...v,
    views: v.views.map(of),
    live: v.live.map(of),
    out: v.out.map(of),
    totals: totalsFor(
      v.totals,
      !counted.length || !counted.every(Boolean) ? '' : counted.every(o => o === 'all') ? 'all' : 'range',
      on(o => o === 'all'),
    ),
    /* The charges for which a refused test leaves something open, for the pages that speak of several charges. */
    refused: on(Boolean),
  };
}
/* What is open is told in whole sentences, so no words can follow it. Such a side comes after the way of sentencing it belongs to. a, b: the figures of sentences at the same time and one after another, in the client's words. */
export const isWords = t => /^not settled yet\. /i.test(t);
export const twoWays = (a, b, together = 'if the sentences run at the same time') =>
  `${a} ${together}. ${
    isWords(b) ? `If they run one after another: ${low(b)}` : `${cap(b)} if they run one after another.`
  }`;
/* An offense that was chosen by its grade, and the facts that moved a score. */
export const clientName = v => plain.figures.grades[v.row.grade] || `An offense with a gravity score of ${v.row.ogs}`;
/* The charges on the first page, one line each: the offense, which offense of its kind the line stands for, and the grade in words. Lines that would read alike keep their variant. */
const NTH = { '1st': 'first', '2nd': 'second', '3rd': 'third', '4th': 'fourth', '5th': 'fifth' },
  nthOf = t => {
    /* “1st/2nd offense” is either one, and “2nd or later offense or for resale” does not need a second one. */
    if (/\b1st\/2nd offense|offense or for\b/.test(t)) return '';
    if (/\bSecond or subsequent offense\b/.test(t)) return 'second or later';
    const m = /\b(1st|2nd|3rd|4th|5th)( or later|\/later)? offense\b/.exec(t);
    return m ? NTH[m[1]] + (m[2] ? ' or later' : '') : '';
  },
  /* The words of a line that say which offense of its kind it is, and what joins them to the rest. */
  COUNTED =
    /(?:, |\()?\b\d(?:st|nd|rd|th)(?:\/\u200b?2nd)?(?:(?: or |\/\u200b?)later)?(?: (?:offense|violation))?(?: within \d+\syears)?(?: and |\))?(?! degree| truancy)/,
  UNGRADED = { M: 'misdemeanor', F: 'felony', Contempt: 'contempt case' };
export function clientCharges(views) {
  const parts = views.map(v => {
      if (!v.row.entry) return { name: clientName(v), more: '', nth: '', grade: '' };
      const [name, more = ''] = v.title,
        /* The line and the entered history do not agree on the number, or the charge has no figures because of its day. The sheet then treats it as no such offense, so the first page names no number. */
        none = isClosed(v) && !(isHeld(v) && !v.row.none.history),
        nth = none ? '' : nthOf(more),
        /* A letter in parentheses is part of a citation: “§ 3802(c), (d)”. */
        [which] = more.split(/ \((?![a-z]\))|: |; /),
        grade = low((plain.figures.grades[v.row.grade] || '').replace(/^An? /, '')) || UNGRADED[v.row.grade] || '',
        /* While an earlier DUI matter is open, the number is only what the charge says, and so is a DUI after diversion. A count held back for another reason has the same matter open, and the reading of its line shows it (misfit.js). */
        unsure = !none && isDui(v) && nthOpen(v.readings.length ? v.readings[0].view : v);
      return {
        name,
        more: none ? which.replace(COUNTED, '') : which,
        nth: (nth && plain.first.nth.replace('{0}', nth)) + (unsure ? plain.first.unsure : ''),
        grade: grade && ` (${grade})`,
        held: isHeld(v),
      };
    }),
    /* A line without a grade, such as murder, says which one it is too. A count that is held back shows no grade, so a missing grade does not tell it apart from another count. */
    sameGrade = (p, q) => p.grade === q.grade || (p.held && !p.grade) || (q.held && !q.grade),
    alike = p =>
      !(p.nth + p.grade) || parts.filter(q => q.name + q.nth === p.name + p.nth && sameGrade(p, q)).length > 1;
  return parts.map((p, i) => ({
    id: views[i].id,
    text: p.name + (p.more && alike(p) ? `: ${/^[A-Z]{2}/.test(p.more) ? p.more : low(p.more)}` : '') + p.nth + p.grade,
  }));
}
const named = l =>
  l.map(a => plain.figures.facts[a.replace(/(?:, (?:[+−]|set at )\d+)?(?:, if established)?$/, '')]).filter(Boolean);
export const clientFacts = v => {
  const l = named(v.applied);
  return l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1];
};
/* What the range counts, for the client. A fact that nobody has a source for is named as open, with the range without it. */
export const clientCounts = v => {
  const facts = clientFacts(v),
    a = v.assumed,
    open = a ? named(a.steps) : [];
  if (!facts) return '';
  return [
    `This counts ${facts}.`,
    open.length &&
      (open.length === named(v.applied).length
        ? plain.figures.notShown
        : plain.figures.notShownOf.replace('{0}', open.join(' and '))),
    a &&
      a.range &&
      plain.figures[open.length > 1 ? 'withoutThem' : 'withoutIt'].replace(
        '{0}',
        low(rangeWords(a.range.words, a.range.min)) +
          (a.range.rc && !v.noRc ? ', or probation with strict conditions' : ''),
      ),
  ]
    .filter(Boolean)
    .join(' ');
};
/* Another result that a fact would bring: the condition first, then the figure. A result that fits what the lawyer entered says that it is not decided yet, and who decides it. */
const inYourWords = t => plain.figures.ifs.reduce((s, [a, b]) => s.split(a).join(b), t);
const countsBan = a => (a.parts || [a]).some(p => p.id === COUNTS_BAN);
export const isRecount = a => (a.parts || [a]).some(p => p.id === EXCLUDED);
/* The one result of which the client reads both ends: the probation for a second retail theft of goods under $150, when the earlier theft is left out of the score. The other convictions decide between the two terms. */
const TERM = /^(.+?)(?: of probation(?:, with (.+))?)?$/,
  /* → [each term in the client's words, and the conditions it can have], or nothing where the words hold one term */
  twoTerms = t => eitherOf(t)?.map(([w]) => TERM.exec(tell(w)).slice(1)),
  isTheft = (b, v) =>
    b.id === 'outRaiser' &&
    b.range.either === 'prs' &&
    !!v.row.entry &&
    isRetail(v.row.entry) &&
    /probation with .*probation/.test(b.range.words),
  /* “12 or 18 months”, and “12 to 18 months, or 18 to 24 months” where another charge adds a range. between: there are results between the two. */
  orTerms = ([[low], [high]], between) =>
    between
      ? `between ${low} and ${high}`
      : [low, high].every(t => /^\d+ months$/.test(t))
      ? `${parseInt(low, 10)} or ${high}`
      : `${low}${/ to |,/.test(low + high) ? ',' : ''} or ${high}`,
  /* Such a result of a total: that of each charge it speaks of, and the name of those charges. views: the charges of its side. Nothing where one of them has another result. */
  theftsOf = (a, views) => {
    const parts = a.parts || [],
      ids = parts.flatMap(p => p.ids),
      found = views.filter(v => ids.includes(v.id)).map(v => v.ranges.find(b => isTheft(b, v)));
    return (
      parts.every(p => p.id === 'outRaiser') &&
      found.length > 0 &&
      found.every(Boolean) && { found, whose: views.length > 1 ? chargesOf(ids) : 'this charge' }
    );
  },
  /* The range of a total turns on the same conviction as the probation in the row under it, so it names the same condition. */
  theftIf = (a, key, views) => {
    const l = key === 'range' && !a.either && theftsOf(a, views);
    return l ? plain.figures.theft.if.replace('{0}', l.whose) : '';
  },
  theftTotal = (a, key, views) => {
    const l = key === 'probation' && a.either === 'prs' && theftsOf(a, views);
    if (!l) return '';
    const between = l.found.some(b => b.between),
      [x, y] = [a.both || a.together, a.both || a.apart].map(t => {
        const two = twoTerms(t);
        return two ? orTerms(two, between) : tell(t);
      }),
      { total, ways } = plain.figures.theft;
    return (x === y ? total.replace('{1}', x) : ways.replace('{1}', twoWays(x, y))).replace('{0}', l.whose);
  };
/* views: the charges of the side that the result belongs to. */
export const clientAlt = (a, key, views = []) => {
  /* A result that a conflict or a dispute holds back has no figure and no condition to name. */
  if (a.held) return [tagged(a.dispute ? plain.figures.disputed : plain.figures.held, a.charges)];
  /* A total that counts a line with two printed scores, in this arrangement alone, has no number either. */
  if (a.two) return [`If ${inYourWords(a.if)}: ${low(plain.first.unsettled)}`];
  /* A range that turns on a score nobody has settled is for the lawyer. The client reads that it is open, and no number [A04]. */
  if (a.either === 'ogs') return [`If ${inYourWords(a.if)}: ${low(plain.figures.unsure)}`];
  /* No range stands on this sheet while the score still counts an excluded conviction (clientRange). */
  if (key === 'range' && isRecount(a)) return [];
  /* What is left of a prior record score is worked out by the lawyer. The client reads the lowest end, with the one condition that brings it [A05]. A second retail theft is the exception (theftTotal). */
  const say = t => (key === 'range' ? low(rangeWords(t, /^(At least )?\d/.test(t))) : tell(t)),
    r = a.either ? a.low : a,
    top = countsBan(a) && a.high;
  return [
    theftTotal(a, key, views) ||
      `If ${theftIf(a, key, views) || inYourWords((a.either && a.ifLow) || a.if)}: ${
        r.both || r.together === r.apart
          ? ended(say(r.both || r.together)).replace(/\.?$/, '.')
          : twoWays(say(r.together), say(r.apart))
      }`,
    ...(top
      ? [
          plain.figures.higher.replace(
            '{0}',
            top.both || top.together === top.apart
              ? low(say(top.both || top.together))
              : `${low(say(top.together))} if the sentences run at the same time, or ${low(
                  say(top.apart),
                )} if they run one after another`,
          ),
        ]
      : []),
    /* Beside a line for everything that is established, what a part of it still needs has been told there. */
    ...(a.status === 'fits' && a.still ? [plain.figures.fitsFor[a.family] || plain.figures.fits] : []),
    ...(ruledOn(a) ? [plain.figures.ruled] : []),
    ...[a.once, a.ranged].filter(Boolean).map(t => tell(t)),
    /* Which charge carries a term can change the figure. */
    ...(a.turn ? [tell(a.turn)] : []),
    ...(a.also ? (a.also.each || [a.also.text]).map(tell) : []),
    ...(a.unsettled && key === 'range' ? [plain.figures.unsure] : []),
    ...(a.bare && key === 'range' ? [plain.figures.bare] : []),
    ...(a.mixed
      ? [
          (mixedOf(a.mixed).on ? plain.figures.mixedOn : plain.figures.mixed).replace(
            'higher than',
            mixedOf(a.mixed).lower ? 'higher or lower than' : 'higher than',
          ),
        ]
      : []),
  ];
};
/* The same in the table that sets the offer beside the charges as filed: the condition with its figure, whether it fits what was entered, and whether a range is settled. A row of that table is narrow and never divided, so the rest is told with the totals of the sheet. */
export const clientBeside = (a, key, views) => {
  const [first, ...rest] = clientAlt(a, key, views),
    keep = [plain.figures.unsure, plain.figures.ruled, plain.figures.fits, ...Object.values(plain.figures.fitsFor)],
    higher = plain.figures.higher.split('{0}')[0];
  return [first, ...rest.filter(t => keep.includes(t) || t.startsWith(higher))].filter(Boolean);
};
/* What a figure of that table counts because the judge ruled on it, and the ordinary figure beside it. q: one side of a row (compareView). ordinary: its ordinary figure in words. A range beside such figures says that it is the ordinary one. */
export function clientLead(q, ordinary) {
  const { facts, leads, leadsBoth, ordinary: name } = plain.first,
    named = found =>
      [
        ...new Set(q.lead.parts.filter(p => (p.status === 'found') === found).map(p => facts[p.family] || facts.fact)),
      ].join(' and ');
  if (!q.lead) return q.ordinary ? [name + '.'] : [];
  return [
    (named(false) ? leadsBoth : leads).replace('{0}', named(true)).replace('{1}', named(false)),
    `${name}: ${low(ordinary).replace(/\.$/, '')}.`,
  ];
}
/* The range one charge would have with another score or grade. */
export const clientRangeAlt = (b, v) => {
  if (isTheft(b, v)) {
    const two = twoTerms(b.range.words),
      { charge, strict } = plain.figures.theft;
    return [charge.replace('{0}', orTerms(two, b.between)), two[1][1] && strict.replace('{0}', two[1][1])]
      .filter(Boolean)
      .join(' ');
  }
  return `If ${inYourWords((b.range.either && b.ifLow) || b.if)}: ${
    b.range.either === 'ogs'
      ? low(plain.figures.unsure)
      : low(rangeWords((b.range.low || b.range).words, b.range.min)) +
        ((b.range.low || b.range).rc && !v.noRc ? ', or probation with strict conditions' : '') +
        '.' +
        (countsBan(b) && b.range.high
          ? ' ' + plain.figures.higher.replace('{0}', low(rangeWords(b.range.high.words, b.range.min)))
          : '') +
        (b.bare ? ' ' + plain.figures.bare : '')
  }`;
};
/* The guideline range is a range for the minimum, and the sheet always says so. */
export const rangeWords = (words, min) =>
  !min
    ? tell(words)
    : /^At least /.test(words)
    ? `A minimum of ${words.slice(9)} or more`
    : /^\d/.test(words)
    ? 'A minimum of ' + words
    : tell(words);
/* An offense that the Commission does not list has the default score for its grade. */
export const NO_CRIME = plain.figures.nocrime;
/* A charge without figures: its law is not in this copy, because of the day of the offense (currency.js), or its line does not fit the entered history, the alcohol level or the answer about a passenger (misfit.js). */
export const closedFor = v =>
  isHeld(v)
    ? plain.figures[heldBy(v)].charge
    : isEarly(v)
    ? plain.figures.badday.early
    : isAfter(v)
    ? plain.figures.badday.order
    : isOdd(v)
    ? plain.figures.badday.charge
    : plain.figures.closed;
/* by: the reasons why the two sides are not compared: 'bad' for an entry that is no day, 'early' for one that is still to come, 'order' for one after its own plea or sentence, 'day', 'held', 'level', 'both', 'passenger' or 'several'. */
export const uncomparedFor = by =>
  by.map(
    k =>
      ({
        held: plain.figures.number.uncompared,
        level: plain.figures.level.uncompared,
        both: plain.figures.both.uncompared,
        passenger: plain.figures.passenger.uncompared,
        several: plain.figures.several.uncompared,
        bad: plain.figures.badday.uncompared,
        early: plain.figures.badday.apart,
        order: plain.figures.badday.unmatched,
      }[k] || plain.figures.uncompared),
  );
export const standIn = v => (v.range && provisional(v) ? plain.figures.standin : '');
/* Where the score as entered still counts a conviction that has to be left out, the sheet has no range at all until the lawyer has worked the score out again. */
export const UNSETTLED = plain.first.unsettled;
export const recountFor = ids => plain.figures.recount.replace('{0}', ids ? chargesOf(ids) : 'this charge');
/* A line for which two official sources print a different score (engine/sources.mjs) has two ranges. The client reads that it is not settled, and no number of either one, also where both come to the same. */
export const openRange = v => twoScores(v) && !!v.range;
export const clientRange = v =>
  !v.range
    ? tell(needs(v))
    : v.lead
    ? recountFor()
    : openRange(v)
    ? plain.figures.sources.charge
    : rangeWords(v.range.words, v.range.min) +
      (v.range.rc && !v.noRc ? ', or probation with strict conditions such as house arrest, if you qualify' : '');
/* A minimum that stands can carry two cautions, its own and one on another minimum that is held back (model.js, minimumOf). Each has its own words for the client. */
const cautioned = t => {
  const at = t.indexOf('Another minimum, under ');
  return at > 0 ? tell(t.slice(0, at).trim()) + ' ' + tell(t.slice(at)) : tell(t);
};
/* The shortest sentence the law requires, first as an answer, then each one that turns on a fact. */
export function clientMinimum(v) {
  const list = minimums(v),
    facts =
      v.info.minimum.when.some(w => !w.held) &&
      conditionsOf(v).length > 0 &&
      list[0].status === 'depends' &&
      !v.info.minimum.note;
  const l = [
    facts && 'It depends on the facts.',
    ...list.map(k => (k.caution ? tell(k.text).replace(/\.?$/, '. ') + cautioned(k.caution) : tell(k.text))),
  ].filter(Boolean);
  return l.length > 1 ? l.map(t => t.replace(/\.?$/, '.')) : [ended(l[0])];
}
/* Why the first page has no numbers: the day entered for a charge has to be checked, or it lies outside this app. Nothing where the reason is another one. */
export function numberless(v) {
  const say = plain.first.none,
    of = is => v.live.filter(is).map(x => x.id),
    days = v.live.filter(lacksLaw),
    l = [
      ['early', of(isEarly), 'check'],
      ['bad', of(isNoDay), 'check'],
      ['order', of(isAfter), 'check'],
      ['day', of(x => lacksLaw(x) && !isOdd(x)), 'law'],
    ].filter(([, ids]) => ids.length);
  return !days.length
    ? ''
    : [
        say.say.replace(
          '{0}',
          l
            .map(([k, ids]) => say[k].replace('{0}', v.views.length > 1 ? chargesOf(ids) : 'this charge'))
            .join(', and because '),
        ),
        ...new Set(l.map(([, , then]) => say[then])),
      ].join(' ');
}
const merges = n => plain.figures.merge.starts.some(s => n.text.startsWith(s));
/* The one line for the client on charges that merge, always with its condition. Which charges can merge at all is open for counsel, so different days and separate events do not take it away: the lawyer's pages leave that open too. */
export const mergeFor = v => (v.notes.some(merges) ? plain.figures.merge.say : '');
/* What the law adds to the totals. Notes on which charges merge are for the lawyer, so the client gets one line that covers them. */
export function clientNotes(v) {
  const merge = mergeFor(v),
    /* A note with words of its own for the client stands on the first page (report.js). */
    out = v.notes.filter(n => !n.lawyer && !n.client && !merges(n)).map(n => tell(n.text));
  /* What a statute says about release, for a charge that is counted. An attempt is not named there. */
  const own = plain.figures.notes.flatMap(([cite, say]) => {
    const at = v.live
      .filter(x => x.counted && x.row.entry && !x.row.adjustments?.inchoate && x.row.entry.cite.startsWith(cite))
      .map(x => x.id);
    return at.length ? [tagged(say, tagOf(v, at))] : [];
  });
  return [...own, ...out, ...(merge ? [merge] : [])];
}

/* The charges a line speaks for. They are named unless the line speaks for the whole case: every charge that is left, or the only one there is. */
const tagOf = (v, at) =>
  v.views.length === 1 || (at.length === v.live.length && at.every(id => v.live.some(x => x.id === id)))
    ? ''
    : chargesOf(at);

/* ---- consequences ---- */
/* Work rules that reach people who have not said what they do. The rest appear once the lawyer says the client does that work. */
export const WORK_FOR_ALL = new Set(['childcare', 'school', 'eldercare', 'hiring']);
export const GROUPS = {
  firearms: 'Firearms',
  driving: 'Driving',
  registration: 'Sex offender registration',
  work: 'Work',
  civic: 'Family, housing and civic life',
  record: 'Your record',
};
const FIRST = [
  'custody',
  'housing',
  'benefits',
  'voting',
  'jury',
  'military',
  'travel',
  'victims',
  'dna',
  'name',
  'victim-contact',
  'civil-liability',
  'animals',
  'estate',
];
export const isBoard = r => r.subject.startsWith('lic:') || r.subject === 'licensing' || r.subject === 'health-license';
/* Boards share one sentence for each rule title. A variant is for the boards, or the facts, that need their own. Two of the boards are commissions. */
const VARIANTS = plain.variants.map(v => [new RegExp(v.rules), v.say]),
  COMMISSIONS = new Set(boards.filter(b => /Commission/.test(b.name)).map(b => 'lic:' + b.slug));
export const variantOf = r => VARIANTS.findIndex(([re]) => re.test(r.id));
/* A ban whose length goes by earlier cases. Once the lawyer has said how many there were (engine/work.mjs, period), the sentence names the one length that follows, and the next one says what was entered. A ban for life has no day on which to ask. */
function lasting(e, earlier) {
  const { any, apply, none } = plain.periods,
    p = earlier && plain.periods[earlier],
    out = [...any, ...(earlier === 'more' ? [apply] : [])];
  return p && e.more
    ? { ...e, say: e.say.replace(none.for, p.for), more: [p.say, ...e.more.filter(t => !out.includes(t))] }
    : e;
}
/* The sentence that the lawyer entered for a Drug Act count, named with its figures so that another one is easy to spot. */
const ENTERED = 'your lawyer entered,',
  withTerms = (e, terms) =>
    terms
      ? {
          ...e,
          say: e.say.replace(ENTERED, `${ENTERED} ${terms === 'no confinement' ? 'no time in jail' : terms},`),
        }
      : e;
export function entryOf(r) {
  const e = isBoard(r) ? plain.boards[r.title] : sentenceOf(r);
  if (!e) return null;
  const full = typeof e === 'string' ? { say: e } : { ...e };
  if (!isBoard(r)) return withTerms(lasting(full, r.earlier), r.terms);
  const own = VARIANTS[variantOf(r)];
  if (own) full.say = own[1];
  if (COMMISSIONS.has(r.subject)) full.say = full.say.replace(/\b([Tt])he Board\b/g, '$1he Commission');
  return full;
}
/* Where the grade is open, a rule that only some of the possible grades bring (model.js, eitherWay) opens with its grade, unless its own words already do. The sentence after it stays the one that both sides of an offer are compared by. */
const gradeLead = (say, grades, among) => {
  const l = grades.map(g => plain.figures.grades[g] && low(plain.figures.grades[g]));
  /* A client cannot do much with “no set grade,” so there the sentence stays as it is. */
  if (!l.length || !l.every(Boolean) || /\bthis (?:is|was)(?: graded| treated)?(?: as)? an? |struck down/i.test(say))
    return '';
  return among > 1 && grades.length === among
    ? 'If this is graded above a summary offense'
    : 'If this is graded as ' + (l.length < 3 ? l.join(' or ') : l.slice(0, -1).join(', ') + ' or ' + l[l.length - 1]);
};
const opened = (lead, say) => (!lead ? say : /^If /.test(say) ? `${lead} and ${say.slice(3)}` : `${lead}, ${low(say)}`);
/* Terms the client may not know, explained only on a sheet that uses them. */
export const wordsFor = said => plain.words.filter(([re]) => new RegExp(re).test(said)).map(([, t]) => t);
/* One line for each sentence, naming the charges that carry its strongest label. */
function rowsOf(list) {
  const rows = new Map();
  list.forEach(m => {
    const e = entryOf(m.rule);
    if (!e || !e.say) return;
    const scope = m.rule.subject.startsWith('lic:') ? m.rule.subject : '',
      key = scope + '|' + e.say,
      each = (m.each || m.ids.map(id => ({ id, status: m.status }))).map(x => ({
        ...x,
        grades: m.grades || m.printed || [],
        among: m.among || 0,
      })),
      old = rows.get(key);
    if (old) {
      old.each.push(...each);
      old.rules.push(m.rule.id);
      old.general = old.general && m.general;
      old.more = [...new Set([...old.more, ...clientChanges(m)])];
    } else
      rows.set(key, {
        key,
        scope,
        base: e.say,
        stacks: !!m.rule.stacks,
        help: !!e.help,
        more: [...(e.more || []), ...clientChanges(m)],
        topic: e.topic || '',
        weight: e.weight || 0,
        subject: m.rule.subject,
        general: m.general,
        each: [...each],
        rules: [m.rule.id],
      });
  });
  return [...rows.values()].map(r => {
    const status = r.each.reduce((s, x) => (RANK[x.status] > RANK[s] ? x.status : s), 'review'),
      top = r.each.filter(x => x.status === status),
      at = [...new Set(top.map(x => x.id))].sort((a, b) => a - b),
      /* The grade is named where every charge with the strongest label waits for the same one. Two rules with one sentence can wait for two grades of one charge, and then both are named. */
      leads = at.map(id => {
        const own = top.filter(x => x.id === id);
        return own.every(x => x.grades.length)
          ? gradeLead(r.base, [...new Set(own.flatMap(x => x.grades))], own[0].among)
          : '';
      }),
      lead = leads.every(l => l === leads[0]) ? leads[0] : '';
    return { ...r, status, at, lead, say: opened(lead, r.base), all: [...new Set(r.each.map(x => x.id))] };
  });
}
/* A license, a job or a role the client has, with nothing found for it. Silence would read as good news. */
const ROLES = {
  cdl: 'your commercial license',
  children: 'your work with children',
  elder: 'your work in health or elder care',
  health: 'work that Medicare or Medicaid pays for',
  military: 'your military service',
  publicjob: 'your job',
};
function unlisted(v, job, body) {
  const read = v.live.filter(x => x.row.entry).map(x => x.id),
    one = v.live.length === 1,
    these = one ? 'this charge' : v.bare.length ? chargesOf(read) : 'these charges',
    skipped = v.bare.length ? `, and ${chargesOf(v.bare)} ${v.bare.length > 1 ? 'were' : 'was'} not checked` : '';
  return job
    ? `No rule was found that ties ${these} to ${job}${skipped}. That is not a clearance. It does not mean your work is safe. Ask your lawyer before you decide.`
    : `${cap(these)} ${one || read.length === 1 ? 'is' : 'are'} not on this ${body}’s list${
        skipped
          ? `${skipped}. The ${body} can still weigh ${v.live.length > 2 ? 'all of them' : 'both'}.`
          : `, but the ${body} can still weigh ${one ? 'it' : 'them'}.`
      } That is not a clearance. Ask your lawyer before you decide.`;
}
/* “You could lose it” adds nothing below “You lose it” for the same charge. */
const covered = (r, rows) =>
  !!r.topic &&
  rows.some(
    q =>
      q !== r &&
      q.topic === r.topic &&
      q.scope === r.scope &&
      q.status === 'yes' &&
      q.weight > r.weight &&
      r.all.every(id => q.at.includes(id)),
  );
/* Every group on the sheet after immigration: what the lawyer said about the client first, then each area, then what may help. A row that speaks to every board repeats under each one the client named, so nothing is said once and missed. */
const SHARED = new Set(['licensing', 'health-license']);
/* What a DUI conviction would add to a crash charge. Beside a DUI charge that is entered, that charge’s own lines say it. */
const COMPANION = new Set(['lic-dui-companion', 'interlock-companion']);
export function clientLines(v, profile) {
  const dui = v.live.some(isDui),
    every = rowsOf(
      v.consequences.filter(m => !['immigration', 'sentencing'].includes(m.area) && !(dui && COMPANION.has(m.rule.id))),
    ),
    rows = every.filter(r => !covered(r, every)),
    live = v.live.length,
    used = new Set(),
    groups = [];
  const at = r => {
      const i = FIRST.indexOf(r.subject);
      return i < 0 ? 99 : i;
    },
    order = l => [...l].sort((a, b) => a.general - b.general || at(a) - at(b) || RANK[b.status] - RANK[a.status]);
  const take = (name, test, board = '', note = '') => {
    const l = order(rows.filter(r => (!used.has(r.key) || (board && SHARED.has(r.subject))) && !r.help && test(r)));
    l.forEach(r => used.add(r.key));
    if (l.length || note)
      groups.push({
        name,
        board,
        note,
        /* A further sentence that two lines of one group share is read once, after the last of them. */
        rows: l.map((r, i) => ({
          status: r.status,
          text: r.say,
          base: r.base,
          lead: r.lead,
          more: r.more.filter(t => !l.slice(i + 1).some(q => q.more.includes(t))),
          charges: tagOf(v, r.at),
          rules: r.rules,
          topic: r.topic,
          weight: r.weight,
          own: !!r.scope,
          times: r.stacks ? r.at.length : 1,
        })),
      });
  };
  /* The military row brings the federal gun ban with it for the lawyer. On this sheet the ban stays under Firearms, where the client will look for it. */
  if (live)
    forClient(v.consequences, profile)
      .filter(k => k.id !== 'noncitizen')
      .forEach(k => {
        const ids = new Set(
            k.list
              .filter(m => k.id !== 'military' || m.rule.subject === 'military')
              .map(m => (m.rule.subject.startsWith('lic:') ? m.rule.subject : '') + '|' + (entryOf(m.rule) || {}).say),
          ),
          board = k.id.startsWith('lic:'),
          job = k.id.startsWith('job:') ? 'your job' : ROLES[k.id];
        take(
          board ? 'Your license: ' + low(k.label) : k.id === 'licensed' ? 'Your license or job' : k.label,
          r => ids.has(r.key) && (k.id !== 'licensed' || r.general),
          board ? k.label : '',
          (board || job) && !k.top && v.consequences.length
            ? unlisted(v, job, COMMISSIONS.has(k.id) ? 'commission' : 'board')
            : '',
        );
      });
  take('Your health care license', r => r.subject === 'health-license');
  byArea(v.consequences, profile)
    .filter(k => GROUPS[k.id])
    .forEach(k => {
      const mine = new Set(k.list.map(m => m.rule.id));
      take(GROUPS[k.id], r => r.rules.some(id => mine.has(id)) && (k.id !== 'work' || WORK_FOR_ALL.has(r.subject)));
    });
  const help = order(rows.filter(r => r.help)).map(r => ({
    text: r.say,
    base: r.base,
    charges: tagOf(v, r.at),
    rules: r.rules,
  }));
  return { groups, help };
}

/* ---- the offer ---- */
const sentences = s => (s.match(/.+?\.”?(?= [A-Z“]|$)/g) || [s]).map(t => t.trim()),
  strength = r => RANK[r.status] * 10 + r.weight,
  BEFORE = { yes: 'would apply', depends: 'could apply', review: 'is an open question' };
/* Two sentences that open with the same condition, “If the victim was your spouse, …”: what the first one says after it, so the condition is read once. */
function after(a, b) {
  let n = 0;
  while (n < a.length && a[n] === b[n]) n++;
  const at = a.slice(0, n).lastIndexOf(', ') + 2,
    whole = s => /^(?:you|federal law|it|the (?:judge|court|state|board|law|sheriff))\b/.test(s.slice(at));
  return at > 1 && /^If /.test(a) && whole(a) && whole(b) ? a.slice(at) : '';
}
/* A side where no record can be sealed. */
const ENDLESS = /^school-(?:lifetime|drug-felony)$/,
  NEVER = /^rc-(?:felony|misd|other)-never/,
  shut = v => v.live.every(x => v.consequences.some(m => NEVER.test(m.rule.id) && m.ids.includes(x.id)));
/* A line, and the rules that bring the same thing more surely. Beside one of them in the offer it is never read as something new, or as something that ended. */
export const SURER = {
  'fa-pa-dv-review': ['fa-pa-dv'],
  'fa-fed-g9-review': ['fa-fed-g9'],
  'fa-ltcf-dv-review': ['fa-ltcf-dv'],
  'civ-military-dv-review': ['civ-military-dv'],
  'civ-military-sexual-depends': ['civ-military-sexual'],
  'civ-dependency-aggravated-review': ['civ-dependency-aggravated'],
  'health-any-offense': ['health-patient-abuse'],
  'civ-housing-registrant': ['civ-housing-lifetime'],
  'childcare-daycare-registry': ['childcare-daycare-violence'],
  'cdl-felony-vehicle': ['cdl-dui', 'cdl-dui-life', 'cdl-dui-two-drives', 'cdl-leaving-scene'],
  'cdl-fatal': ['cdl-dui', 'cdl-dui-life', 'cdl-dui-two-drives', 'cdl-leaving-scene'],
};
const surer = (r, l) => l.some(z => z.rules.some(id => (SURER[r.rules[0]] || []).includes(id)));
/* What the two sides say about the same subject. A topic, such as the federal gun ban, is one subject however many rules speak to it, so a ban that stays in other words is never shown as both gone and new.
   Each line is followed on its own, by the sentence it opens with. Where the strongest line as filed ends, the client reads everything the offer brings on that subject and then what would apply without the offer. Where it stays, a further line is told if the offer brings it, and beside a line as filed that was at least as strong and has ended or grown less certain, if there is one. A line that only the charges as filed bring is told as gone when it weighs more than the strongest one the offer brings there.
   x.lasting holds the rules a plea does not end by itself, and those are never listed as gone. Where a side holds a charge that was not checked, nothing is said to go away or to grow less certain because of the offer, or to be new with it. */
export function clientOffer(x, profile) {
  const lasting = new Set(x.lasting),
    [gapA, gapB] = x.gaps,
    [p, q] = [x.a, x.b].map(v => clientLines(v, profile)),
    out = { gone: [], added: [], other: [], sure: [], maybe: [] },
    named = new Set();
  const first = r => sentences(r.base)[0],
    twin = (r, l) => l.find(z => first(z) === first(r)),
    lasts = r => r.rules.some(id => lasting.has(id));
  /* Heard on a subject: every line but one that a sure and heavier line already covers. */
  const heard = l => l.filter(r => twin(r, l) === r && !l.some(z => z.status === 'yes' && z.weight > r.weight));
  const side = v => {
      const g = new Map();
      v.groups.forEach(q =>
        q.rows
          .filter(r => r.topic !== 'lawsuit' && !r.rules.every(id => NOT_BY_CONVICTION.has(id)))
          .forEach(r => {
            const board = r.own ? q.board : '',
              key = board + '|' + (r.topic || r.text);
            if (!g.has(key)) g.set(key, []);
            if (!g.get(key).some(z => z.said === r.text)) g.get(key).push({ ...r, said: r.text, board });
          }),
      );
      return g;
    },
    A = side(p),
    B = side(q);
  /* The strongest line stands first and, of two that weigh the same, the one that is on both sides. */
  const sort = (g, other) =>
    g.forEach((l, k) => {
      const o = other.get(k) || [];
      l.sort((m, n) => strength(n) - strength(m) || !!twin(n, o) - !!twin(m, o));
    });
  sort(A, B);
  sort(B, A);
  /* Each conviction has its own record and the two sides number their charges apart, so what is said about a record names its charge. */
  const at = (was, now) =>
      cap(
        [was?.charges && was.charges + ' as filed', now?.charges && now.charges + ' of the offer']
          .filter(Boolean)
          .join(', '),
      ),
    name = (r, s) => (r.board ? `${r.board}: ${low(s)}` : s);
  const line = (r, was, now, s = r.said) => {
    const text = name(r, s),
      of = /^rc-/.test(r.rules[0]) && at(was, now);
    return { status: r.status, text: of ? `${of}: ${low(text)}` : text, rules: r.rules };
  };
  /* A bar that one count brought on the record of another is not said to end, or to be new, where the other side leaves no record that can be sealed. The same goes for a school ban that could have no end date, where the other side brings one that has none. */
  const same = (r, other) =>
    (NEVER.test(r.rules[0]) && shut(other)) ||
    (r.rules[0] === 'school-promoting-prostitution-new' && other.consequences.some(m => ENDLESS.test(m.rule.id)));
  /* Lines of the offer in one item share its label, so each of the others has the same label or says in its own words that it is not certain. A charge that was not checked could still bring the line as filed. */
  const unsure = r =>
    !!r.lead || /\b(?:[Ii]f|could|might|may)\b/.test(first(r)) || /not clear|struck down/.test(r.said);
  const instead = (l, z, too = '') => {
    const a = sentences(z.said),
      two = a
        .slice(0, 2)
        .filter((s, i) => !i || s.length < 40 || !l.some(r => sentences(r.said).includes(s)))
        .join(' '),
      rest = !too && l.length < 2 && after(a[0], sentences(l[0].said)[0]);
    return gapB && strength(l[0]) <= strength(z)
      ? `This could still apply too: ${two}`
      : `Without the offer, ${rest ? `if that is true, ${rest}` : `this ${BEFORE[z.status]}${too}: ${two}`}`;
  };
  /* A last sentence that two lines share, such as “The ban has no end date,” is said once, after both. */
  const joined = l => {
    const s = l.map(r => sentences(r.said)),
      end = a => a[a.length - 1];
    return s
      .flatMap((a, i) => (a.length > 1 && s.slice(i + 1).some(b => end(b) === end(a)) ? a.slice(0, -1) : a))
      .join(' ');
  };
  B.forEach((l, k) => {
    const kin = A.get(k) || [],
      was = kin[0],
      told = heard(l),
      over = heard(kin).filter(z => !twin(z, told)),
      ends = over.filter(z => !lasts(z)),
      lost = over.includes(was) && !(gapA && strength(told[0]) >= strength(was)),
      pairs = new Map();
    const fresh = r => out.added.push(line(r, null, r)),
      beside = (r, t) => {
        const o = line(r);
        out.other.push({ ...o, text: `${o.text} ${t}` });
      };
    if (lost) told.sort((m, n) => strength(n) - strength(m) || !!twin(m, kin) - !!twin(n, kin));
    told.forEach((r, i) => {
      const old = twin(r, kin);
      if (!old && surer(r, l)) return;
      const z = lost
        ? was
        : !old &&
          was &&
          heard(kin).find(z => {
            const t = twin(z, told);
            return (!t || RANK[t.status] < RANK[z.status]) && strength(z) >= strength(r) + gapA;
          });
      if (z) return pairs.set(z, [...(pairs.get(z) || []), r]);
      if (!old) return !was && same(r, x.a) ? 0 : fresh(r);
      if (old.status !== r.status) {
        const up = RANK[r.status] > RANK[old.status];
        return up && gapA
          ? fresh(r)
          : beside(
              r,
              !up && gapB
                ? 'It could still be certain, because part of the offer was not checked.'
                : `Without the offer, it ${BEFORE[old.status]}.`,
            );
      }
      /* A suspension that comes once for each conviction is shorter with one conviction than with two. */
      if (old.said === r.said && old.times !== r.times && !(r.times < old.times ? gapB : gapA))
        return beside(
          r,
          `With the offer, that is ${r.times} conviction${r.times > 1 ? 's' : ''} instead of ${old.times}.`,
        );
      /* The same with or without the offer. An open question that stays, and a lesser line, are only in the list that follows. */
      if (r.status === 'review' || (i && old !== was)) return;
      /* Two lines as filed that weigh the same, and one of them ends. */
      const even = ends[0];
      if (!i && even && !gapB && strength(even) >= strength(r) && told.every(q => twin(q, kin))) {
        named.add(even);
        return beside(r, instead([r], even, ' too'));
      }
      const a = sentences(old.base),
        both = sentences(r.base).filter(s => a.includes(s));
      (r.status === 'yes' ? out.sure : out.maybe).push(line(r, old, r, opened(r.lead, both.join(' '))));
    });
    pairs.forEach((l, z) => {
      const items = [];
      named.add(z);
      l.forEach(r => {
        const i = items.find(i => i[0].status === r.status || unsure(r));
        if (i) i.push(r);
        else items.push([r]);
      });
      items.forEach(i =>
        out.other.push({
          status: i[0].status,
          text: `${name(i[0], joined(i))} ${instead(i, z)}`,
          rules: i.flatMap(r => r.rules),
        }),
      );
    });
  });
  if (!gapB)
    A.forEach((l, k) => {
      const left = heard(B.get(k) || []),
        stay = Math.max(0, ...l.filter(lasts).map(strength)),
        ends = heard(l).filter(
          z => !twin(z, left) && !named.has(z) && !lasts(z) && !surer(z, left) && strength(z) > stay && !same(z, x.b),
        );
      ends
        .filter((z, i) => (left.length ? z.weight > left[0].weight : !i || z.weight > ends[0].weight))
        .forEach(z => out.gone.push(line(z, z)));
    });
  const order = l => l.sort((m, n) => RANK[n.status] - RANK[m.status]);
  [out.gone, out.added, out.other].forEach(order);
  /* What may help with the offer and not with the charges as filed, such as asking a court to seal the record later. A charge that was not checked could block it, so nothing is then said. */
  const had = new Set(p.help.map(r => r.base)),
    help = gapB
      ? []
      : q.help
          .filter(r => !had.has(r.base))
          .map(r => ({ text: led(r.text, r.charges, ' of the offer'), rules: r.rules }));
  /* The rest of the sheet is called the same only when every line on it is. */
  const all = v =>
      [
        ...v.groups.flatMap(g => [...g.rows.map(r => [g.name, r.status, r.text].join('|')), g.name + '|' + g.note]),
        ...v.help.map(r => r.text),
      ]
        .sort()
        .join('\n'),
    filed = x.a.live.length > 1 ? 'the original charges' : 'the original charge';
  /* A refused test has a second line for a pilot. */
  const pilot = profile.licensed && (profile.boards || []).includes('job:pilot');
  return {
    ...out,
    help,
    still: x.kinds
      .flatMap(k => (k === 'refusal' && pilot ? [k, 'refusal-pilot'] : [k]))
      .map(k => plain.stays[k])
      .filter(Boolean)
      .map(t => t.replace('the original charge', filed)),
    same: !gapA && !gapB && !x.kinds.length && all(p) === all(q),
  };
}
