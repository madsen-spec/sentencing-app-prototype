/* What a report says about its own age and approval, and what a case has to know about dates and changes in the law. report.js and the sheet screens/Currency.jsx print it. */
import { checked } from './data.js';
import { clientStatus, notice, releaseStatus, ruleStatus, version } from './approval.js';
import {
  STANDS,
  changesOf,
  cited,
  currencyOf,
  dayOfEvent,
  federalThrough,
  headline,
  lagOf,
  noticesFor,
  shortDay,
} from './currency.js';
import { cap, chargesOf, basisOf, nameOf, outside } from './model.js';
import { figureSources } from '../engine/notes.mjs';
import { neverLooks, updateNotice } from './update.js';
import { dayWords } from '../engine/calendar.mjs';

const APP = typeof __VERSION__ === 'string' ? __VERSION__ : '';
/* How old this copy is, in one line for the top of every screen and the foot of every page. stop: something is wrong with it. update: a state of update.js, or the present one. */
export function ageLine(state, update) {
  const l = noticesFor(state, updateNotice(update));
  return {
    stop: l.length > 0,
    text: [headline(l) || (checked && `Sources checked ${shortDay(checked)}.`), neverLooks(update)]
      .filter(Boolean)
      .join(' '),
  };
}
/* The two lines at the foot of every page: which copy this is and how old it is, then what it is not. */
export function foot(kind, state) {
  const draft = releaseStatus().state !== 'current';
  return [
    `Colloquy ${APP}, version ${version}. ${ageLine(state).text}`,
    kind === 'client'
      ? `${
          draft ? 'Draft, not yet approved by an attorney. ' : ''
        }Talk with your lawyer before you decide anything. General information, not legal advice.`
      : `${notice()} Confirm current law. General information, not legal advice.`,
  ];
}
/* “42 Pa.C.S. § 9721; Commonwealth v. X (review granted). Draft, version 1a2b3c4d.” */
export const ruleFoot = (m, cites) =>
  [
    cites.length ? cites.map(cited).join('; ') + '.' : 'Each board’s own authority is beside its name.',
    ruleStatus(m.rule.id),
    federalThrough(m.rule),
  ]
    .filter(Boolean)
    .join(' ');
/* The changes in the law that a merged rule carries, each with its charges. */
export const ruleChanges = m =>
  changesOf(m).map(k => `${k.ids.length ? cap(chargesOf(k.ids)) + ': ' : ''}${k.text} ${k.cite}.`);

/* What every page says at its top, so that no page by itself can pass for an official or an approved one. */
export const stampWords = kind =>
  [
    kind === 'client'
      ? 'Unofficial software test with fictional facts.'
      : 'Unofficial software test. Fictional facts only.',
    releaseStatus().state === 'current' ? 'Drafted by AI.' : 'Drafted by AI, not approved by an attorney.',
    kind === 'client' && 'Not for a real client.',
  ]
    .filter(Boolean)
    .join(' ');

/* ---- what has to be settled before one total can be quoted ---- */
const lower = t => t.charAt(0).toLowerCase() + t.slice(1),
  FACT = {
    violent: 'earlier convictions for a crime of violence',
    sexual: 'earlier convictions for a listed sexual offense',
    murder: 'an earlier conviction for murder or voluntary manslaughter',
    child: 'the victim’s age',
    elder: 'the victim’s age',
    dui: 'earlier DUI matters',
    grade: 'a fact that decides the grade',
    score: 'a finding that changes the gravity score',
    gain: 'what the person gained',
    paid: 'whether the fire was set for pay',
    prior: 'an earlier conviction that the score may have to leave out',
    date: 'the day of the offense',
    event: 'which counts came from one event',
    sameday: 'which DUI is sentenced first',
    outcome: 'how a count ends',
  },
  /* These also need notice and proof, whatever the facts are. */
  PROOF = ['violent', 'sexual', 'murder', 'child', 'elder'],
  sections = t => (t || '').match(/\d+(?:\.\d+)?(?=[(),;\s]|$)/g) || [];
/* → { list: each open fact in a few words with its charges, keys: the same for the client (content/plain.json, first.facts), proof: whether a higher minimum also waits for notice and proof }. An empty list means that nothing the app knows of is open. */
export function openFacts(state, view) {
  const by = new Map(),
    keys = new Set(),
    many = view.views.length > 1,
    add = (key, t, ids = []) => {
      const was = by.get(t) || [];
      keys.add(key);
      by.set(t, [...was, ...ids.filter(id => !was.includes(id))]);
    },
    on = view.live.filter(x => !x.row.none),
    scored = on.filter(x => !outside(x)),
    own = scored.filter(x => ![null, undefined].includes(x.charge.own)),
    t = view.totals || (on.length === 1 && on[0].solo) || {},
    open = (t.scenarios || []).filter(s => s.status !== 'found');
  if (scored.length > own.length && state.prs === null) add('basis', 'the prior record score, which is not chosen');
  else if (scored.length > own.length && !['record', 'agreed'].includes(state.prsBasis))
    add(
      'basis',
      `the prior record score, which ${
        state.prsBasis === 'worked' ? 'follows the convictions entered and was not checked' : 'is ' + basisOf(state)
      }`,
    );
  own.forEach(x => add('basis', 'the separate score', [x.id]));
  open.forEach(s => add(s.family, FACT[s.family] || lower(s.label), ARRANGE.has(s.family) ? [] : s.ids));
  /* A minimum that turns on a fact without a result of its own. */
  view.conditions
    .filter(k => !open.some(s => sections(s.cite).some(n => sections(k.cite).includes(n))))
    .forEach(k => add('floor', 'a fact that brings a mandatory minimum', k.ids));
  on.forEach(x =>
    [...x.unanswered, ...x.uncounted]
      .map(l => l.replace(/ \(.*$/, ''))
      .forEach(l => add(GENERAL.has(l) ? l : 'fact', lower(l), [x.id])),
  );
  view.live.forEach(x => {
    if (x.row.none && x.row.none.closed) add('date', 'the law on the day of the offense', [x.id]);
    if (!x.row.entry) add('offense', 'the offense, which was entered by its grade only', [x.id]);
  });
  scored
    .filter(x => !x.range && x.prs !== null)
    .forEach(x => add('crime', 'the crime that was attempted, solicited or agreed on', [x.id]));
  return {
    list: [...by].map(([l, ids]) => l + (many && ids.length ? ` (${chargesOf(ids.sort((p, q) => p - q))})` : '')),
    keys: [...keys],
    proof: open.some(s => PROOF.includes(s.family)),
  };
}
const ARRANGE = new Set(['event', 'sameday']),
  GENERAL = new Set(['Deadly weapon', 'Family or household member', 'School zone', 'Criminal gang']);

/* ---- the authority behind the figures, in one paragraph ---- */
/* The parts of a citation, at semicolons that do not stand inside parentheses. */
const partsOf = t => {
    const out = [''];
    let deep = 0;
    for (const ch of t) {
      if (ch === '(') deep++;
      if (ch === ')') deep--;
      if (ch === ';' && !deep) out.push('');
      else out[out.length - 1] += ch;
    }
    return out.map(x => x.trim()).filter(Boolean);
  },
  TITLE = /^((?:\d+ )?(?:Pa\.C\.S\.|Pa\. Code|P\.S\.|U\.S\.C\.)) §§? (.+)$/,
  /* “1101”, “780-114 to 780-115”, “1103–1104”, then “(a)(1)” or “(2)–(6)”. Later parts of one section have no number of their own. */
  SECTION = /^(\d[\w.]*(?:-\d[\w.]*)?(?:(?:–| to )\d[\w.-]*)?)?((?:\([\w.]+\))*(?:–(?:\([\w.]+\))+)?)$/,
  between = (p, ranges, form) => {
    const m = form.exec(p);
    return ranges.some(r => {
      const [x, z] = r.split('–').map(q => form.exec(q || ''));
      return m && x && z && +m[1] >= +x[1] && +m[1] <= +z[1];
    });
  },
  inOrder = (a, b) => a.localeCompare(b, 'en', { numeric: true });
/* “18 Pa.C.S. § 1101(2); 18 Pa.C.S. §§ 1101, 1103–1104” becomes “18 Pa.C.S. §§ 1101(2), 1103–1104”. A decision, an act and whatever is worded another way stay as they are. */
export function compressed(cites) {
  const by = new Map(),
    rest = [];
  for (const cite of cites) {
    let title = '';
    for (const part of partsOf(cite.replace(/\u00a0/g, ' ').replace(/ Inchoate\b/g, ''))) {
      const m = TITLE.exec(part) || (title && /^§§? /.test(part) && [0, title, part.replace(/^§§? /, '')]),
        list = m ? m[2].split(/, (?:and )?| and /).map(t => SECTION.exec(t)) : [];
      if (!m || !list[0]?.[1] || list.some(x => !x)) {
        if (!rest.includes(part)) rest.push(part);
        continue;
      }
      title = m[1];
      if (!by.has(title)) by.set(title, new Map());
      let last = '';
      for (const [, section, more] of list) {
        last = section || last;
        const parts = by.get(title).get(last) || new Set();
        if (more) parts.add(more);
        by.get(title).set(last, parts);
      }
    }
  }
  return [
    ...[...by].map(([title, at]) => {
      const spans = [...at.keys()].filter(n => /–/.test(n)),
        l = [...at]
          /* A section that a span names already, and a part inside a span of parts, are not named again. */
          .filter(([n, parts]) => parts.size || !between(n, spans, /^(\d+)$/))
          .sort((a, b) => inOrder(a[0], b[0]))
          .map(([n, parts]) => {
            const all = [...parts],
              runs = all.filter(p => /–/.test(p));
            return (
              n +
              all
                .filter(p => !between(p, runs, /^\((\d+)\)$/))
                .sort(inOrder)
                .join(', ')
            );
          });
      return `${title} ${l.length > 1 || /–| to /.test(l[0].replace(/\(.*/, '')) ? '§§' : '§'} ${l.join(', ')}`;
    }),
    ...rest,
  ].join('; ');
}
/* Every charge's own section, the statutes behind its figures and behind each other result, and the guideline sections for the score, the range and the merger. */
export function authority(view) {
  const on = view.live.filter(x => !(x.row.none && x.row.none.closed)),
    scored = on.filter(x => x.range),
    guide = [
      ...on.filter(x => x.applied.length || x.unanswered.length).map(() => '303a.3'),
      ...scored.flatMap(x => ['303a.4', '303a.14', /^303a/.test(x.row.entry?.src || '') ? x.row.entry.src : '303a.11']),
    ];
  return compressed([
    ...on.filter(x => x.row.entry).map(x => nameOf(x.row)),
    ...on.flatMap(x => figureSources(x.row, x.info).map(k => k.cite)),
    ...(view.totals ? view.totals.scenarios || [] : []).map(s => s.cite || ''),
    ...(view.totals && view.totals.counted.length > 1 ? ['42 Pa.C.S. § 9765'] : []),
    ...guide.map(s => '204 Pa. Code § ' + s),
  ]);
}

const and = l => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]);
const LEAD = { good: 0, soon: 1, date: 2, ahead: 3, review: 4, crosses: 5, line: 6, outside: 7 };
/* The plea page names its own version of Rule 590, and no other page prints that list. */
const here = c => !c.outputs.includes('plea');
/* The days this case lacks. The day of the offense always counts. Another day is named where a result turns on it: a law that begins on that day, an open point, or a text that this copy does not hold. Where the app's own words state both sides with their days, nothing is missing. */
export const openDays = (state, view, x = currencyOf(state, view)) =>
  x.missing
    .map(k => ({ ...k, changes: k.changes.filter(c => here(c) && (!c.said || c.begins || c.open || c.later)) }))
    .filter(k => k.changes.length || k.event === 'offense');
/* The words with which two titles begin alike. */
const sameStart = (a, b) => {
  const x = a.split(' '),
    y = b.split(' '),
    n = x.findIndex((w, i) => w !== y[i]);
  return x.slice(0, n < 0 ? x.length : n).join(' ');
};
/* Which known changes reach this case with a result that is open, and which day is missing. stop: no figure or rule that it reaches may be relied on. */
function points(state, view) {
  if (!view.live.length) return [];
  const x = currencyOf(state, view),
    out = x.marked
      .filter(t => here(t.change))
      .map(t => {
        const top = t.at.reduce((a, b) => (LEAD[b.state] > LEAD[a.state] ? b : a)),
          ids = view.views.length < 2 ? [] : t.at.filter(a => a.id && a.state === top.state).map(a => a.id);
        return {
          stop: LEAD[top.state] >= LEAD.crosses,
          text: `${t.change.title}: ${dayWords(t.change.date)}, by ${dayOfEvent(t.change.event)}.${
            ids.length ? ` ${cap(chargesOf(ids))}:` : ''
          } ${
            top.late && top.state === 'date'
              ? 'It took effect after this copy was checked. Enter the day.'
              : STANDS[top.state]
          } ${t.change.authority[0].cite}.`,
        };
      }),
    open = openDays(state, view, x);
  if (open.length) {
    const all = [...new Map(open.flatMap(k => k.changes).map(c => [c.id, c])).values()].sort((a, b) =>
        a.date < b.date ? -1 : 1,
      ),
      /* A plea or a program: one of the two days is enough, so both are asked for as one, and their two changes are named once. */
      twin = c => c.event !== 'program' && all.find(o => o.event === 'program' && o.id === c.either),
      paired = open.some(k => k.event === 'hearing' && k.changes.some(twin)),
      asked = open.filter(k => !(paired && k.event === 'program' && k.changes.every(c => c.either))),
      or = asked.length < open.length ? ' or of acceptance into a program' : '';
    out.push({
      text: `Not entered: ${and(
        asked.map(
          k =>
            dayOfEvent(k.event) +
            (k.event === 'hearing' ? or : '') +
            (view.views.length > 1 && k.ids.length ? ` (${chargesOf(k.ids)})` : ''),
        ),
      )}.${
        all.length
          ? ` These changes in the law turn on ${asked.length > 1 ? 'them' : 'it'}: ${all
              .filter(c => !(or && c.event === 'program' && c.either))
              .map(c => `${or && twin(c) ? sameStart(c.title, twin(c).title) : c.title} (${shortDay(c.date)})`)
              .join('; ')}.`
          : ''
      }`,
    });
  }
  return out;
}
export const caseLines = (state, view) => points(state, view).map(p => p.text);
/* The same with what is wrong with the age of the copy, for the preview of a PDF. first: what may not be relied on, which belongs right below the figures. */
export function lawPoints(state, view) {
  const l = points(state, view);
  return {
    first: l.filter(p => p.stop).map(p => p.text),
    rest: [...noticesFor(state, updateNotice()).map(n => n.text), ...l.filter(p => !p.stop).map(p => p.text)],
  };
}
/* How far the sources behind these pages had been published when they were read. */
export function lagLine(view) {
  const l = lagOf(view.consequences.flatMap(m => (m.rule.authority || []).map(a => a.cite)));
  return l.length
    ? `Read as published: ${l
        .map(s => `${s.name}, through ${s.through}`)
        .join('; ')}. Later laws and decisions are not in this copy.`
    : '';
}
/* The block “Dates and changes in the law” of a report. */
export const lawLines = (state, view, short) =>
  [
    ...noticesFor(state, updateNotice()).map(n => n.text),
    ...caseLines(state, view),
    !short && view.live.length && lagLine(view),
  ].filter(Boolean);
export { clientStatus, ruleStatus };
