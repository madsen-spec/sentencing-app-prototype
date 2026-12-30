/* What a report will hold and what its file is called, for the preview that comes before every PDF (screens/Export.jsx). Everything here is read from the same case view that the report is made from. There is no screen here. */
import {
  FIGURES,
  bareNote,
  basisOf,
  boardName,
  cap,
  chargesOf,
  floorText,
  linesOf,
  nameOf,
  outside,
  ruledIn,
} from './model.js';
import { FLAGS, flagName } from './areas.js';
import { notice } from './approval.js';
import { duiClash, lawPoints, openFacts, passedDays } from './paper.js';
import { asides } from './settle.js';
import { idsOf, number, stateOf } from './counts.js';
import { outOfTotals, scopeLine } from './ended.js';
import { reviewParts } from './review.js';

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
/* The answers about the person and the case that shape a report. */
function answers(c) {
  const p = c.profile || {},
    h = c.history || {},
    plea = (c.plea || {})[c.side === 'offer' && c.offer ? 'offer' : 'charged'] || {};
  return [
    ...FLAGS.filter(f => p[f.id] && f.id !== 'licensed').map(f => low(flagName(f, p[f.id]))),
    ...(p.licensed ? (p.boards || []).map(b => low(boardName(b))) : []),
    /* Entries behind an answer that was changed to “No” are on no page. A saved ruling of the court is, whatever the answer says now. */
    ['violent', 'sexual', 'dui', 'older'].some(k => h[k] === 'some' || (h.ruling || {})[k]) && 'earlier convictions',
    (c.events || []).some(e => e.at) && 'the day of an arrest, plea or sentence',
    Object.values(c.dates || {}).some(Boolean) && 'dates of the case',
    (plea.terms || '').trim() && 'the terms of the agreement',
  ].filter(Boolean);
}
/* What to look at before the PDF leaves the app, each point with whether it stands open at once: what is urgent and what the score rests on. The rest opens under the number of points, with what it is about in its name (screens/Export.jsx). */
function risks(c, v, turns) {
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
  const offer = v.side === 'offer',
    title = x => `${x.id}. ${x.title[0]}`,
    under = x => [x.charge.count && 'Count ' + x.charge.count, nameOf(x.row)].filter(Boolean).join(', '),
    off = omitted(c),
    /* In the order they stand in on Case. */
    lists = ['maximum', 'range', 'probation', 'minimum', 'fine']
      .map(k => v.totals && v.totals.counted.length && v.totals.rows.find(r => r.key === k))
      .filter(Boolean)
      .map(r => linesOf(r).map(l => ({ ...l, key: r.key }))),
    rows = lists.flat(),
    /* What the court has ruled on is a figure of the PDF, and no fact that could bring one. */
    ruled = lists.map(ruledIn).filter(Boolean),
    turns = [...new Set(rows.filter(r => r.alt && !ruled.some(q => q.name === r.name)).map(r => low(r.name)))],
    left = outOfTotals(v),
    why = id => {
      const x = left.find(l => l.id === id);
      return x && x.why ? ` (${x.why})` : '';
    };
  const points = risks(c, v, turns);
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
    figures: rows
      .filter(r => !r.alt || ruled.includes(r))
      .map(r => ({
        name: r.alt ? `${LABEL.get(r.key)}, ${low(r.name)}` : r.name,
        value: r.both || (r.together === r.apart ? r.together : `${r.together} concurrent, ${r.apart} consecutive`),
      })),
    risks: points.map(([t]) => t),
    pressing: points.filter(([, now]) => now).map(([t]) => t),
    /* What the points that open further down are about. */
    about: cap(
      list(
        [
          v.unasked.length && 'questions not asked',
          v.conditions.length && 'mandatory minimums that a fact can bring',
          (turns.length || v.notes.some(n => !n.closed)) && 'facts that can change a figure',
          'the law',
        ].filter(Boolean),
      ),
    ),
    answers: answers(c),
    shownLabel: c.label.trim(),
  };
}
/* Above a client's summary in the public test version. */
export const NOT_FOR_CLIENTS =
  'Not for a real client. In this test version you can save the summary to look at it, but not share it.';
export const OUTSIDE =
  'Saving makes a separate copy outside this app. Erasing cases here does not erase downloads, backups or copies you shared.';
