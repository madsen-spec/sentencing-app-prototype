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
  startOf,
} from './currency.js';
import {
  basisOf,
  cap,
  chargesOf,
  courtSets,
  duiOpen,
  nameOf,
  openOnRange,
  outside,
  prsOf,
  seenOf,
  unansweredAt,
  whyOwn,
} from './model.js';
import { idsOf } from './counts.js';
import { EARLIER } from './questions.js';
import { SAYS } from '../engine/accepted.mjs';
import { lineWords } from '../engine/dui-lines.mjs';
import { asksEarlier, levelOpen, lineOpen, mattersOpen } from '../engine/dui-after.mjs';
import { behindWords, isAfter, isEarly, isOdd, isWaiting } from './currency.js';
import { isHeld } from './misfit.js';
import { figureSources, leavesChild } from '../engine/notes.mjs';
import { reviewLine } from './review.js';
import { neverLooks, updateNotice } from './update.js';
import { isOpen } from '../engine/refusal.mjs';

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
/* The lines at the foot of every page: for the lawyer first who has checked what [C01], then which copy this is and how old it is, and what it is not. */
export function foot(kind, state) {
  const draft = releaseStatus().state !== 'current';
  return [
    ...(kind === 'client' ? [] : [reviewLine(state) + '.']),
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
    source: 'which of the two printed scores the court will use',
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
    refusal: 'what the refused test proves',
    date: 'the day of the offense',
    event: 'which counts came from one event',
    sameday: 'which DUI is sentenced first',
    outcome: 'how a count ends',
  },
  DEATH_FITS = 'whether earlier DUI matters count for homicide by vehicle while DUI',
  /* These also need notice and proof, whatever the facts are. */
  PROOF = ['violent', 'sexual', 'murder', 'child', 'elder'],
  sections = t => (t || '').match(/\d+(?:\.\d+)?(?=[(),;\s]|$)/g) || [];
/* The question of one charge that settles what is open under one of these names, for the link beside it. Nothing where no single question does. */
export function askFor(x, t) {
  if ([...x.unanswered, ...x.uncounted].some(l => lower(l).startsWith(t))) return unansweredAt(x);
  const kind = t === DEATH_FITS ? 'dui' : Object.keys(FACT).find(k => FACT[k] === t);
  return EARLIER[kind] ? kind : openOnRange(x).find(b => b.family === kind)?.ask;
}
/* What has to be checked before a figure is used, in the words that were accepted on December 26, 2026 [A05, A03].
   The score: which convictions still count can differ from charge to charge. A score that was checked against the record, or that the parties agreed on, has no such sentence. */
export function scoreCheck(state, view) {
  const on = view.live.filter(x => !x.row.none && !outside(x) && [null, undefined].includes(x.charge.own));
  if (!on.length || state.prs === null || ['record', 'agreed'].includes(state.prsBasis)) return '';
  return `Prior record score ${
    state.prsBasis === 'worked' ? 'worked out from the convictions entered, not checked' : 'assumed'
  }. Confirm what still counts ${
    view.live.length > 1 ? 'for each charge before using the combined figure' : 'before using the figures'
  }.`;
}
/* What nobody has looked up yet about the convictions on the score sheet, while a score in the case is worked out from them. Each half goes with its own mark (questions.js, PRS_SEEN). It changes no figure. A DUI charge rests on the sheet too, as far as a conviction is left in its score. */
export function seenCheck(state, view) {
  const { juvenile, lapse } = seenOf(state),
    on = view.live.filter(
      x =>
        !x.row.none &&
        !outside(x) &&
        ([null, undefined].includes(x.charge.own) || (x.charge.ownBy === 'worked' && +x.charge.own > 0)),
    );
  if (!on.length || state.prsBasis !== 'worked' || prsOf(state.counts) === '0') return '';
  return [
    !juvenile && 'Express finding for juvenile adjudications: not verified.',
    !lapse && 'Lapse of earlier convictions: not verified.',
  ]
    .filter(Boolean)
    .join(' ');
}
/* A charge with a score of its own, and why it has one. Until somebody has said which conviction was left out, the reports say so before any figure that rests on it [A05]. → [{ ids, given, text }] */
export function ownScores(state, view) {
  if (state.prs === null) return [];
  const by = new Map();
  view.live
    .filter(x => !x.row.none && !outside(x) && ![null, undefined, state.prs].includes(x.charge.own))
    .forEach(x => {
      const why = whyOwn(x),
        k = [x.charge.own, why && why.said].join('|');
      if (!by.has(k)) by.set(k, { ids: [], given: !!why, why, score: x.charge.own });
      by.get(k).ids.push(x.id);
    });
  return [...by.values()].map(({ why, score, ...r }) => ({
    ...r,
    text: `score ${score} for ${r.ids.length > 1 ? 'these charges' : 'this charge'} only, ${
      why
        ? why.said + (why.cite && (/ under$/.test(why.said) ? ' ' : ', ') + why.cite)
        : `no reason entered. Enter ${
            +score < +state.prs ? 'which conviction was left out' : 'why it is higher'
          } before using the figures`
    }.${why && why.id === 'lapsed' && !seenOf(state).lapse ? ' The lapse is not verified.' : ''}`,
  }));
}
/* A DUI line that prints the number of the offense takes a record for granted. The filing stays as it is, and the sentence goes once the earlier matters are entered and settle it. The count of prior offenses can be settled while the line itself still lacks a fact, such as the day a diversion program was completed. A charge that only the offer adds was never filed, and one that is looked up is no more than a line of the list. → [{ ids, text }] */
export function filedCheck(state, view) {
  const by = new Map(),
    open = duiOpen(state),
    ids = idsOf(state.charges),
    /* An offer can keep the number of a filed charge and change its line. */
    asFiled = x => state.charges[ids.indexOf(x.id)]?.spec.offense === x.row.entry.id,
    what = x =>
      view.lookup ? 'what this line stands for' : asFiled(x) ? 'the filed description' : 'the offered description';
  view.live
    .filter(
      x => x.row.entry && !x.row.none && /^75 Pa\.C\.S\. § 3802/.test(x.row.entry.cite) && (open || lineOpen(x.row)),
    )
    .forEach(x => {
      const t = `${cap(lineWords(x.row.entry).replace(/^an? /, ''))} is ${what(x)}`;
      by.set(t, [...(by.get(t) || []), x.id]);
    });
  return [...by].map(([t, ids]) => ({
    ids,
    text: `${t}. Confirm the prior record before relying on this grade, minimum or fine.`,
  }));
}
/* The answer that there is no earlier DUI matter, beside a score that counts a DUI conviction. One of the two entries is wrong and the app does not know which, so both are named and no figure changes [A03]. open: another person can read the screen. */
export function duiClash(state, view, open) {
  const n = state.counts || {},
    duis = (n.dui1 || 0) + (n.dui2 || 0) + (n.dui3 || 0),
    on = view.live.filter(x => !x.row.none && !outside(x));
  if (!duis || (state.history || {}).dui !== 'none' || state.prs === null) return '';
  if (!on.length || (prsOf(n) !== state.prs && !on.some(x => x.charge.ownBy === 'worked'))) return '';
  if (open) return 'Two entries on earlier convictions do not fit each other. See Case before using the figures.';
  return `The entries on earlier DUI matters do not fit each other. “Dates and earlier convictions” says there is none, and the convictions entered for the prior record score include ${duis} DUI ${
    duis > 1 ? 'convictions' : 'conviction'
  }. Correct the wrong entry before using the figures.`;
}
/* What to ask for while the record behind a filed DUI is open [A03]. */
export const RECORDS =
  'Ask for each earlier statute and its version, the dates of the conduct and the judgment, any diversion and when it was completed, the disposition now proposed, and the PennDOT record.';
/* A printed entry that another rule controls. It comes before everything else, because the printed entry may not be quoted at all [B07]. → [{ ids, text }] */
export function specialRules(view) {
  const on = view.live.filter(x => !x.row.none && courtSets(x));
  return on.length ? [{ ids: on.map(x => x.id), text: `${courtSets(on[0])}. ${SAYS.B07}` }] : [];
}
/* A day of the offense that lies after the arrest, the plea or the sentence (currency.js). It can be right, so no figure waits for it. → [{ ids, text }] */
export function passedDays(view) {
  const by = new Map();
  view.live.filter(x => x.passed).forEach(x => by.set(x.passed.text, [...(by.get(x.passed.text) || []), x.id]));
  return [...by].map(([text, ids]) => ({ ids, text: lower(text) }));
}
/* The same as sentences, for one view or for both sides of a comparison. */
export function dayLines(...views) {
  const by = new Map();
  views
    .flatMap(passedDays)
    .forEach(k =>
      by.set(k.text, [...(by.get(k.text) || []), ...k.ids.filter(id => !(by.get(k.text) || []).includes(id))]),
    );
  return [...by].map(([t, ids]) =>
    views.some(v => v.views.length > 1) ? `${cap(chargesOf(ids.sort((a, b) => a - b)))}: ${t}` : cap(t),
  );
}
/* All of it for one side, each as one sentence, in the order of page one of the reports. The totals on the screens say the same. open: another person can read the screen, so a reason that is there stays with the charge, only a missing one is named, and nothing is said about what was looked up on the earlier convictions. brief: without passedDays(), for a page that names them in fewer words (report.js). */
export function firstChecks(state, view, { open, brief } = {}) {
  const several = view.views.length > 1,
    on = (ids, t) => (several ? `${cap(chargesOf(ids))}: ${t}` : cap(t));
  return [
    ...specialRules(view).map(k => on(k.ids, k.text)),
    duiClash(state, view, open),
    ...(brief ? [] : passedDays(view)).map(k => on(k.ids, k.text)),
    scoreCheck(state, view),
    !open && seenCheck(state, view),
    ...ownScores(state, view)
      .filter(k => !open || !k.given)
      .map(k => on(k.ids, k.text)),
    ...filedCheck(state, view).map(k => on(k.ids, k.text)),
  ].filter(Boolean);
}
/* The same beside the figure of one charge. mine: it is in the case. What the case score rests on stands with the score itself there. */
export const chargeChecks = (state, v, mine) => {
  const one = { live: [v], views: [v], lookup: !mine };
  return [
    ...specialRules(one).map(k => k.text),
    duiClash(state, one),
    ...(mine ? ownScores(state, one) : []).map(k => k.text),
    ...filedCheck(state, one).map(k => k.text),
  ]
    .filter(Boolean)
    .map(cap);
};
/* A separate score that nobody has given a reason for. */
export const noReason = (state, v) => ownScores(state, { live: [v] }).some(k => !k.given);
/* → { list: each open fact in a few words with its charges, beside: the same without what a sentence above it says on every page, which is the score of scoreCheck(), the entries of duiClash(), the days of passedDays() and the notices on merged charges, rest: those of them that have no result of their own, few: the same without what the preview has a sentence on, keys: the same for the client (content/plain.json, first.facts), proof: whether a higher minimum also waits for notice and proof }. An empty list means that nothing the app knows of is open. */
export function openFacts(state, view) {
  const by = new Map(),
    keys = new Set(),
    /* The facts whose result stands in the table, and the score where scoreCheck() speaks of it. */
    shown = new Set(),
    checked = new Set(),
    told = new Set(),
    many = view.views.length > 1,
    /* No key: the client has read it another way. */
    add = (key, t, ids = []) => {
      const was = by.get(t) || [];
      if (key) keys.add(key);
      by.set(t, [...was, ...ids.filter(id => !was.includes(id))]);
    },
    on = view.live.filter(x => !x.row.none),
    scored = on.filter(x => !outside(x)),
    own = scored.filter(x => ![null, undefined].includes(x.charge.own)),
    t = view.totals || (on.length === 1 && on[0].solo) || {},
    held = (t.scenarios || []).filter(s => s.held),
    /* All established results at once are no fact of their own (whole). Each of them has its own entry. */
    open = (t.scenarios || []).filter(s => s.status !== 'found' && !s.held && !s.whole);
  /* It comes first, because an entry goes against the line here, and the Case page names only the first few. */
  on.filter(x => leavesChild(x.row)).forEach(x =>
    add('raises', 'whether the DUI line fits the passenger under 18 who is entered', [x.id]),
  );
  held.forEach(s =>
    s.dispute
      ? add(
          'dispute',
          'whether an earlier conviction came from a separate criminal transaction, which is disputed',
          s.ids,
        )
      : add('ruling', 'a saved court ruling that conflicts with the earlier convictions entered', s.ids),
  );
  if (scored.length > own.length && state.prs === null) {
    const t = 'the prior record score, which is not chosen';
    told.add(t);
    add('basis', t);
  } else if (scored.length > own.length && !['record', 'agreed'].includes(state.prsBasis)) {
    const t = `the prior record score, which ${
      state.prsBasis === 'worked' ? 'follows the convictions entered and was not checked' : 'is ' + basisOf(state)
    }`;
    checked.add(t);
    add('basis', t);
  }
  own.forEach(x => {
    told.add('the separate score');
    add('basis', 'the separate score', [x.id]);
  });
  if (duiClash(state, view)) {
    const t = 'whether there is an earlier DUI conviction';
    checked.add(t);
    add('dui', t);
  }
  /* Nothing in a record settles it. The client's sheet says so beside the figure. */
  on.filter(courtSets).forEach(x => add('', 'how the court assesses individual culpability', [x.id]));
  /* The entered matters leave open whether the line itself fits, or whether another one does. For homicide by vehicle this has words of its own, because the result for two earlier matters stands in the table and does not answer it. */
  const unsure = on.filter(x => mattersOpen(x.row)),
    deaths = unsure.filter(x => asksEarlier(x.row.entry).length).map(x => x.id);
  open.forEach(s => {
    const t = FACT[s.family] || lower(s.label),
      /* Those words name the earlier matters too, so the result has no entry beside them. */
      ids = s.family === 'dui' ? s.ids.filter(id => !deaths.includes(id)) : s.ids;
    shown.add(t);
    if (ids.length || !s.ids.length) add(s.family, t, ARRANGE.has(s.family) ? [] : ids);
  });
  unsure.forEach(x => add('dui', deaths.includes(x.id) ? DEATH_FITS : FACT.dui, [x.id]));
  /* A count with an open refusal can stand beside a graver one of the same drive. The totals then have no result for it, and it is still open. */
  on.filter(x => isOpen(x.row)).forEach(x => add('refusal', FACT.refusal, [x.id]));
  /* Separate drives for which the totals have no result on that question (events.mjs). */
  if (view.notes.some(n => n.unsaid)) add('event', FACT.event);
  if (view.notes.some(n => n.sameday)) add('sameday', FACT.sameday);
  /* The client's first page says it in a sentence of its own. */
  if (view.notes.some(n => n.crossed)) {
    const t = 'the dates of an earlier case, which cannot all be right';
    checked.add(t);
    add('', t);
  }
  /* Page one of a report prints its notices only where something is open, and the days of this case are. */
  view.notes
    .filter(n => n.on)
    .forEach(n => {
      checked.add(n.first);
      add('', n.first);
    });
  on.filter(x => levelOpen(x.row)).forEach(x => add('level', 'whether the alcohol level fits the DUI line', [x.id]));
  /* A minimum that turns on a fact without a result of its own. */
  view.conditions
    .filter(k => ![...held, ...open].some(s => sections(s.cite).some(n => sections(k.cite).includes(n))))
    .forEach(k => add('floor', 'a fact that brings a mandatory minimum', k.ids));
  on.forEach(x =>
    [...x.unanswered, ...x.uncounted]
      .map(l => l.replace(/ \(.*$/, ''))
      .forEach(l => add(GENERAL.has(l) ? l : 'fact', lower(l), [x.id])),
  );
  /* It counts in the figures, and nobody has entered how it is known. */
  on.filter(x => x.assumed).forEach(x =>
    x.assumed.facts.forEach(f => add(f.label, 'the source for ' + f.name, [x.id])),
  );
  const day = (key, t, ids) => {
    told.add(t);
    add(key, t, ids);
  };
  view.live.forEach(x => {
    if (isHeld(x)) {
      if (x.row.none.history) add('dui', 'whether the DUI line or the entered history is right', [x.id]);
      if (x.row.none.level) add('level', 'whether the alcohol level fits the DUI line', [x.id]);
      if (x.row.none.passenger)
        add('passenger', 'whether the DUI line or the answer about a passenger under 18 is right', [x.id]);
    } else if (isEarly(x)) day('date', 'the day of the offense, because the entry is still to come', [x.id]);
    else if (isAfter(x)) day('date', `the day of the offense, because the entry is after ${x.row.none.behind}`, [x.id]);
    else if (isOdd(x)) day('date', 'the day of the offense, because the entry is not on the calendar', [x.id]);
    else if (isWaiting(x)) add('', 'the choice between two versions', [x.id]);
    else if (x.row.none && x.row.none.closed) add('date', 'the law on the day of the offense', [x.id]);
    /* The client's first page says it in a sentence of its own. */
    view.notes
      .filter(n => n.merged && n.of === x.id)
      .forEach(n => {
        const t =
          n.merged !== 'score'
            ? 'which charge carries the sentence after the merger'
            : 'which range applies after the merger';
        checked.add(t);
        add('', t, [x.id]);
      });
    /* The client reads only that the lawyer has to check the date, because no figure waits. */
    if (x.passed) {
      const t = `the day of the offense, which is after ${and(x.passed.what)}`;
      checked.add(t);
      add('date', t, [x.id]);
    }
    if (!x.row.entry) add('offense', 'the offense, which was entered by its grade only', [x.id]);
  });
  scored
    .filter(x => !x.range && x.prs !== null)
    .forEach(x => add('crime', 'the crime that was attempted, solicited or agreed on', [x.id]));
  const named = l => l.map(([t, ids]) => t + (many && ids.length ? ` (${chargesOf(ids.sort((p, q) => p - q))})` : ''));
  return {
    list: named([...by]),
    beside: named([...by].filter(([t]) => !checked.has(t))),
    rest: named([...by].filter(([t]) => !checked.has(t) && !shown.has(t))),
    few: named([...by].filter(([t]) => !checked.has(t) && !shown.has(t) && !told.has(t))),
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
    held = view.live.filter(isHeld),
    scored = on.filter(x => x.range),
    guide = [
      ...on.filter(x => x.applied.length || x.unanswered.length).map(() => '303a.3'),
      ...scored.flatMap(x => ['303a.4', '303a.14', /^303a/.test(x.row.entry?.src || '') ? x.row.entry.src : '303a.11']),
    ];
  return compressed([
    ...on.filter(x => x.row.entry).map(x => nameOf(x.row)),
    ...held.flatMap(x => [nameOf(x.row), x.row.none.cite]),
    ...on.flatMap(x => figureSources(x.row, x.info).map(k => k.cite)),
    ...(view.totals ? view.totals.scenarios || [] : []).map(s => s.cite || ''),
    ...(view.totals && view.totals.counted.length > 1 ? ['42 Pa.C.S. § 9765'] : []),
    ...guide.map(s => '204 Pa. Code § ' + s),
  ]);
}

const and = l => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]);
const LEAD = { good: 0, early: 0, order: 0, soon: 1, date: 2, ahead: 3, review: 4, crosses: 5, line: 6, outside: 7 };
/* The plea page names its own version of Rule 590, and no other page prints that list. */
const here = c => !c.outputs.includes('plea');
/* The days this case lacks. The day of the offense always counts. Another day is named where a result turns on it: a law that begins on that day, an open point, or a text that this copy does not hold. Where the app's own words state both sides with their days, nothing is missing. */
export const openDays = (state, view, x = currencyOf(state, view)) =>
  x.missing
    /* The day of a suspicion is asked only for a person who works with children. */
    .filter(k => k.event !== 'suspicion' || !!(state.profile || {}).children)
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
          text: `${t.change.title}: ${startOf(t.change)}, by ${dayOfEvent(t.change.event)}.${
            ids.length ? ` ${cap(chargesOf(ids))}:` : ''
          } ${
            top.late && top.state === 'date'
              ? 'It took effect after this copy was checked. Enter the day.'
              : STANDS[top.state]
          } ${t.change.authority[0].cite}.`,
        };
      }),
    open = openDays(state, view, x),
    /* No change in the law is compared for a charge whose entry cannot be right. */
    wrong = (is, words) => {
      const ids = view.views.filter(is).map(v => v.id),
        many = ids.length > 1;
      if (ids.length)
        out.push({
          closed: true,
          text: `${view.views.length < 2 ? 'This charge' : cap(chargesOf(ids))} ${
            many ? 'have' : 'has'
          } ${words} no change in the law is compared for ${many ? 'them' : 'it'}.`,
        });
    };
  wrong(isEarly, 'an offense date that is still to come. Until it is corrected,');
  /* One sentence for the charges that the same days hold. */
  for (const days of new Set(view.views.filter(isAfter).map(behindWords)))
    wrong(
      v => isAfter(v) && behindWords(v) === days,
      `an offense date that is after ${days} Until one of them is corrected,`,
    );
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
              .map(c => `${or && twin(c) ? sameStart(c.title, twin(c).title) : c.title} (${startOf(c, shortDay)})`)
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
    rest: [
      ...noticesFor(state, updateNotice()).map(n => n.text),
      /* The preview already prints the note on a charge that is not calculated. */
      ...l.filter(p => !p.stop && !p.closed).map(p => p.text),
    ],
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
