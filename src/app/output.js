/* What a report will hold and what its file is called, for the preview that comes before every PDF (screens/Export.jsx). Everything here is read from the same case view that the report is made from. There is no screen here. */
import {
  CODE,
  FIGURES,
  NEITHER,
  SAME,
  assumes,
  bareNote,
  basisOf,
  boardName,
  cap,
  chargesOf,
  countedIn,
  floorText,
  isSource,
  linesOf,
  nameOf,
  outside,
  recounted,
  ruledIn,
} from './model.js';
import { cautionOf } from '../engine/scenarios.mjs';
import { FLAGS, flagName } from './areas.js';
import { notice } from './approval.js';
import { duiClash, lawPoints, openFacts, passedDays } from './paper.js';
import { asides } from './settle.js';
import { countWords, idsOf, isOut, number, stateOf } from './counts.js';
import { outOfTotals, scopeLine } from './ended.js';
import { notInFile } from './reminders.js';
import { reviewParts } from './review.js';
import { asClient, isWords } from './plain.js';

/* At the head of the last look before a PDF is made. */
export const LOOK =
  'Review the selected details before saving or exporting. Previously downloaded copies remain separate.';
export const REPORTS = {
  short: {
    label: 'Short report',
    file: 'Short-report',
    reader: 'The lawyer',
    holds: 'Every figure and one line per area',
  },
  full: { label: 'Full report', file: 'Full-report', reader: 'The lawyer', holds: 'Every rule, relief and citation' },
  client: {
    label: 'Client summary',
    file: 'Client-summary',
    reader: 'The client',
    holds: 'The same results in plain words',
  },
};
const LABEL = new Map(FIGURES);
const two = n => String(n).padStart(2, '0');
/* TEST, the side, the kind and the minute it was made. No label, no answer and no name is ever in it. at: a Date. */
export const fileName = (kind, side, at = new Date()) =>
  `TEST_Colloquy_${side === 'offer' ? 'Offer' : 'As-charged'}_${REPORTS[kind].file}_v${at.getFullYear()}${two(
    at.getMonth() + 1,
  )}${two(at.getDate())}-${two(at.getHours())}${two(at.getMinutes())}${two(at.getSeconds())}.pdf`;

const low = t => (/^([A-Z]{2}|[A-Z]-\d|U\.S|Act \d)/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1)),
  list = l => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]);
/* The filed charges that the offer does not have, by their numbers. A number stays with its charge. A case from before the numbers gets them here as it does when it opens (counts.js). */
export function omitted(c) {
  if (!c.offer) return [];
  const [filed, offer] = Object.values(
    number({ charges: c.charges.map(x => ({ ...x })), offer: c.offer.map(x => ({ ...x })) }),
  ).map(idsOf);
  return filed.filter(n => !offer.includes(n));
}
/* The client's summary waits until each charge it prints has a day of the offense, so no client takes home a figure that only assumes one. It sets the offer beside the charges as filed, so the charges of both count. A charge that ended without a conviction has no figure there. An entry that no offense can have is an entry: the sheet says so and gives that charge no figure (plain.js, closedFor). Nothing where the sheet can be made. */
export function clientWaits(c) {
  if ((c.dates || {}).offense) return null;
  const read = l => idsOf(l).map((n, i) => ({ n, out: isOut(l[i]), day: (l[i].facts || {}).offenseDate })),
    [sideA, sideB] = [c.charges, c.offer || []].map(read),
    undated = l => l.filter(x => !x.out && !x.day).map(x => x.n),
    filed = undated(sideA),
    /* A charge has one number on both sides, and is named once. */
    offered = undated(sideB).filter(n => !filed.includes(n)),
    ids = [...filed, ...offered],
    /* The same charge can have its day on one side alone. Then the words say which side lacks it. */
    dated = (n, l) => l.some(x => x.n === n && !x.out && x.day),
    alone = filed.some(n => dated(n, sideB));
  if (!ids.length) return null;
  const on = [
    filed.length && chargesOf(filed) + (offered.length || alone ? ' as filed' : ''),
    offered.length && `${chargesOf(offered)} in the offer`,
  ].filter(Boolean);
  return {
    row: 'Waits for the date of the offense',
    text: `The client summary waits for the date of the offense. No date is entered${
      new Set([...sideA, ...sideB].map(x => x.n)).size > 1 || alone || offered.length ? ` for ${on.join(' and ')}` : ''
    }. Enter ${ids.length > 1 ? 'the dates' : 'it'}, then open the summary again.`,
  };
}
/* The answers about the person and the case that a reader of this report can learn or guess. */
function answers(c, kind) {
  const p = c.profile || {},
    h = c.history || {},
    plea = (c.plea || {})[c.side === 'offer' && c.offer ? 'offer' : 'charged'] || {};
  return [
    ...FLAGS.filter(f => p[f.id] && f.id !== 'licensed').map(f => low(flagName(f, p[f.id]))),
    ...(p.licensed ? (p.boards || []).map(b => low(boardName(b))) : []),
    /* Either answer takes the question off the page, and neither is named here. */
    typeof p.entry === 'boolean' && 'entry to a child-care center or home',
    /* Entries behind an answer that was changed to “No” are on no page. A saved ruling of the court is, whatever the answer says now. */
    ['violent', 'sexual', 'dui', 'older'].some(k => h[k] === 'some' || (h.ruling || {})[k]) && 'earlier convictions',
    (c.events || []).some(e => e.at) && 'the day of an arrest, plea or sentence',
    /* The client's summary prints none of these days. */
    kind !== 'client' && Object.values(c.dates || {}).some(Boolean) && 'dates of the case',
    (plea.terms || '').trim() && 'the terms of the agreement',
  ].filter(Boolean);
}
/* What to look at before the PDF leaves the app, each point with whether it stands open at once: what is urgent and what the score rests on. The rest opens under the number of points, with what it is about in its name (screens/Export.jsx). */
function risks(c, v, turns, twice) {
  const first = v.duties.filter(d => d.now),
    own = v.live.filter(x => x.charge.own !== null && x.charge.own !== undefined),
    more = v.notes.filter(n => !n.closed).length,
    law = lawPoints(c, v),
    /* The preview prints the figures, so what can still change them stands above them. A fact with a result of its own is in the point on other figures, and a day that needs a check has a point above. */
    facts = openFacts(c, v).few;
  const pressing = t => t && [t, true],
    other = t => t && [t, false];
  return [
    ...v.notes.filter(n => n.closed).map(n => pressing(n.text)),
    ...passedDays(v).map(k => pressing(cap(v.views.length > 1 ? `${chargesOf(k.ids)}: ${k.text}` : k.text))),
    ...law.first.map(pressing),
    ...first.map(d => pressing(`${d.title}. ${d.paper}`)),
    other(notInFile(c)),
    pressing(twice),
    pressing(
      facts.length > 0 &&
        `Open in the figures: ${list(facts)}. ${facts.length > 1 ? 'Each' : 'It'} can change a figure.`,
    ),
    other(v.unasked.length && `Not asked yet: ${list(v.unasked.map(f => f.ask))}.`),
    pressing(
      c.prs === null &&
        v.live.some(x => !outside(x) && (x.charge.own === null || x.charge.own === undefined)) &&
        'No prior record score is chosen, so the ranges that need one are missing.',
    ),
    pressing(c.prs !== null && !c.prsBasis && 'The prior record score is assumed. Nobody has checked it.'),
    pressing(duiClash(c, v)),
    pressing(
      own.length &&
        `${cap(chargesOf(own.map(x => x.id)))} ${
          own.length === 1 ? 'has a score of its' : 'have scores of their'
        } own.`,
    ),
    other(turns.length && `A fact can bring other figures, which are in the PDF: ${turns.join('; ')}.`),
    ...v.conditions.map(f => other(`${cap(chargesOf(f.ids))}: ${floorText(f)}`)),
    other(more && `${more} ${more === 1 ? 'point' : 'points'} under “What can change the totals” on Case.`),
    pressing(bareNote(v)),
    other(c.before && 'An earlier version saved this case without figures, so no old result was compared.'),
    ...law.rest.map(other),
    pressing(notice()),
  ].filter(Boolean);
}
/* → everything the preview says. at: the moment the preview opened, which names the file. */
export function outputOf(kind, c, v, at = new Date()) {
  /* The preview shows the figures of the PDF, and the client's sheet leaves out what is not settled about a refused test. */
  if (kind === 'client') v = asClient(v);
  const offer = v.side === 'offer',
    title = x => `${x.id}. ${x.title[0]}`,
    under = x => [...countWords(x.charge), nameOf(x.row)].filter(Boolean).join(', '),
    off = omitted(c),
    /* In the order they stand in on Case. */
    lists = ['maximum', 'range', 'probation', 'minimum', 'fine']
      .map(k => v.totals && v.totals.counted.length && v.totals.rows.find(r => r.key === k))
      .filter(Boolean)
      .map(r => linesOf(r).map(l => ({ ...l, key: r.key }))),
    rows = lists.flat(),
    /* What the court has ruled on is a figure of the PDF, and no fact that could bring one. */
    ruled = lists.flatMap(l => [ruledIn(l), recounted(l)]).filter(Boolean),
    /* The figures with the other printed score of a line stand beside the first ones, and wait for no fact (engine/sources.mjs). The client's summary has no range that counts such a line, so its preview shows none. */
    forClient = kind === 'client',
    /* What the figures under it take for granted while the day of the offense is missing. */
    undated =
      !forClient && rows.length && assumes(countedIn(v))
        ? [{ name: 'Offense date not entered', both: assumes(countedIn(v)) }]
        : [],
    /* Nor has it one while the score still counts an excluded conviction (plain.js, clientRange). */
    miscounted = r => forClient && !r.alt && r.key === 'range' && !!recounted(linesOf(r)),
    twice =
      rows.some(r => r.from) &&
      [rows.some(r => (r.gaps || []).some(g => g.startsWith(SAME))) ? SAME : NEITHER, forClient && NO_RANGE]
        .filter(Boolean)
        .join(' '),
    turns = [
      ...new Set(rows.filter(r => r.alt && !isSource(r) && !ruled.some(q => q.name === r.name)).map(r => low(r.name))),
    ],
    left = outOfTotals(v),
    why = id => {
      const x = left.find(l => l.id === id);
      return x && x.why ? ` (${x.why})` : '';
    };
  const points = risks(c, v, turns, twice);
  return {
    kind,
    ...REPORTS[kind],
    file: fileName(kind, v.side, at),
    side: offer ? 'Offer' : 'As charged',
    /* Who has checked what [C01]. The client's sheet does not carry it, so the preview is where it is read. */
    review: reviewParts(c),
    counts: {
      in: v.live.map(x => ({
        title: title(x),
        under: under(x),
        note: x.counted ? (x.maybe ? 'Its outcome is not known' : '') : `Not in the totals${why(x.id)}`,
      })),
      /* A count that ended without a conviction has no page of figures. The report says how it ended and what stays. */
      out: v.out.map(x => ({ title: title(x), under: under(x), note: cap(stateOf(x.outcome)) })),
      aside: asides(c, v.side).map(x => ({ title: x.title, under: x.name, note: 'Not calculated. ' + x.why })),
    },
    /* The other side of the comparison: what the offer leaves out of the filed charges. */
    omitted:
      offer && off.length ? `${cap(chargesOf(off))} as filed ${off.length === 1 ? 'is' : 'are'} not in the offer.` : '',
    score:
      c.prs === null
        ? 'Not chosen'
        : `${c.prs}, ${basisOf(c)}${c.prsBasis === 'record' || c.prsBasis === 'agreed' ? '' : ', not confirmed'}`,
    /* Which charges the figures cover, where one of them has none. It stands before them. */
    scope: scopeLine(v),
    figures: [...undated, ...rows]
      .filter(r => !r.alt || ruled.includes(r) || (isSource(r) && !forClient))
      .filter(r => !(forClient && r.alt && recounted([r])))
      .filter((r, i, l) => !(forClient && r.from && l.slice(0, i).some(q => q.from)))
      .map(r => ({
        name: isSource(r)
          ? `${LABEL.get(r.key)}, ${CODE}`
          : r.alt
          ? `${LABEL.get(r.key)}, ${low(r.name)}`
          : forClient && r.from
          ? LABEL.get('range')
          : miscounted(r)
          ? r.label
          : r.name,
        value:
          forClient && r.from
            ? 'Not on this summary'
            : miscounted(r)
            ? 'Not on this sheet until the prior record score is corrected'
            : [
                r.both ||
                  (r.together === r.apart
                    ? r.together
                    : forClient && isWords(r.apart)
                    ? `${r.together} concurrent. Consecutive: ${low(r.apart).replace(/\.$/, '')}`
                    : `${r.together} concurrent, ${r.apart} consecutive`),
                r.alt && !isSource(r) && cautionOf(r),
              ]
                .filter(Boolean)
                .join('. '),
      })),
    risks: points.map(([t]) => t),
    pressing: points.filter(([, now]) => now).map(([t]) => t),
    /* What the points that open further down are about. */
    about: cap(
      list(
        [
          notInFile(c) && 'dates from the interview',
          v.unasked.length && 'questions not asked',
          v.conditions.length && 'mandatory minimums that a fact can bring',
          (turns.length || v.notes.some(n => !n.closed)) && 'facts that can change a figure',
          'the law',
        ].filter(Boolean),
      ),
    ),
    answers: answers(c, kind),
    shownLabel: c.label.trim(),
  };
}
/* Beside NEITHER, in the preview of the client's summary. */
const NO_RANGE = 'The client summary shows no range that counts such a charge.';
/* Above a client's summary in the public test version. */
export const NOT_FOR_CLIENTS =
  'Not for a real client. In this test version you can save the summary to look at it, but not share it.';
export const OUTSIDE =
  'Saving makes a separate copy outside this app. Erasing cases here does not erase downloads, backups or copies you shared.';
