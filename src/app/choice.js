/* What an open choice holds back. Two windows gave one thing two values (merge.js), and nobody has said yet which one is right. Until then no page shows a figure that the two would bring differently, not even the one of the version that was stored first: the warning can be out of view, and a printed page can stand without it.
   So the case is worked out once with each value that was kept, in the way that a choice would settle it (store.js, settleAll). What comes out the same every time stands. In place of anything else stands what has to be chosen. A difference that this file does not understand holds the figure back too. Nothing is chosen here, and there is no screen. */
import {
  aboutOf,
  assumes,
  caseView,
  charge,
  countedIn,
  floorText,
  linesOf,
  listOf,
  maxLine,
  minLine,
  namesOf,
  notesFor,
  rangesLine,
  withoutLine,
} from './model.js';
import { idsOf } from './counts.js';
import { lacksLaw } from './currency.js';
import { inPlace, openSplits, same, settle } from './merge.js';
import { pack, unpack } from './saved.js';
import { byUrgency } from '../engine/risks.mjs';
import { nowHere } from '../engine/calendar.mjs';
import { conflictsOf } from './settle.js';

const print = x => JSON.stringify(x),
  alike = l => l.every(x => x === l[0]);
/* One page asks many times for the same case, and each way to settle it is a whole case to work out. So the last answers are kept, under all that they rest on: what was asked, the case in full, and the minute, because a deadline says how long is left. A case that changed is another text, so nothing old can stand. The label and the time of the last change bring no figure, so a letter typed there starts nothing again. What is kept goes to several pages, and none of them may change it. */
const KEPT = 8,
  kept = new Map();
function once(what, state, make) {
  const { label, updated, ...rest } = state,
    key = [what, state.now || nowHere(), print(rest)].join('|');
  if (!kept.has(key)) kept.set(key, make());
  const x = kept.get(key);
  /* The one that was asked for last goes last. */
  kept.delete(key);
  kept.set(key, x);
  while (kept.size > KEPT) kept.delete(kept.keys().next().value);
  return x;
}

/* ---- what is open, in words ---- */
/* → { name, about }: “Choose {name} to see this range.” and “Applies if the open choice about {about} brings it.” An answer that nobody else may see is never named, because the Case page can be seen by someone else. */
function nameOf(state, { at, keys: [k] }, { where, label }) {
  const [a] = at,
    two = (name, about = name) => ({ name, about }),
    asked = (more = '') => two(`one answer for “${label}”${more}`, `“${label}”${more}`);
  if (!a)
    return k === 'prs'
      ? two('the prior record score')
      : k === 'offer'
      ? two('one version of the offer', 'the offer')
      : asked();
  if (a === 'charges' || a === 'offer') {
    const l = state[a] || [],
      n = idsOf(l)[l.findIndex(x => x.uid === (at[1] || k))],
      it = n
        ? `charge ${n}${a === 'offer' ? ' of the offer' : state.offer ? ' as filed' : ''}`
        : 'the charge that was taken out';
    return at.length < 2
      ? two(`whether ${it} stays in ${a === 'offer' ? 'the offer' : 'the case'}`)
      : at.length > 2
      ? asked(` on ${it}`)
      : k === 'own'
      ? two(`the score of ${it}`)
      : k === 'spec'
      ? two(`the offense of ${it}`)
      : k === 'outcome' || k === 'counted'
      ? two(`how ${it} ended`)
      : asked(` on ${it}`);
  }
  if (a === 'dates' && k === 'offense') return two('the day of the offense');
  if (a === 'profile' || a === 'risks') return two('one of the private answers', 'the private answers');
  if (a === 'history') return two('one version of the earlier convictions', 'the earlier convictions');
  if (a === 'plea') return two('one version of the plea hearing and agreement', 'the plea');
  if (a === 'events' && at.length > 1) return two(`one ${k === 'at' ? 'time' : 'answer'} for “${where}”`, `“${where}”`);
  return asked();
}

/* ---- every way to settle it ---- */
/* With more ways than this only the ones with one other value each are worked out, so that no task is missed, and every figure waits. */
const MOST = 32;
/* null: nothing is open. cases: the case as each choice would leave it, all at one moment, and now is the place of the one that stands on the screen.
   many: they are not all of them. alike: whether one print is the same in all of them. says(what, prints): the sentence in place of what differs, which names the choices that the difference turns on. about(prints): the same for a rule that waits. */
export const choicesOf = state =>
  (state.split || []).some(x => !x.took) ? once('ways', state, () => waysOf(state)) : null;
function waysOf(state) {
  const stored = structuredClone(pack(state)),
    open = openSplits(stored);
  if (!open.length) return null;
  const named = conflictsOf(state),
    names = open.map(x =>
      nameOf(
        state,
        x,
        named.find(y => y.id === x.id),
      ),
    ),
    /* A value that stands in the case and is none of the two, as after a later change, is one more way (settle.js). */
    values = open.map(x => {
      const here = inPlace(stored, x),
        l = x.values.map(v => v.was);
      return l.some(was => same(was, here)) ? l : [...l, here];
    }),
    first = open.map((x, i) => values[i].findIndex(was => same(was, inPlace(stored, x)))),
    many = values.reduce((n, l) => n * l.length, 1) > MOST,
    now = state.now || nowHere(),
    ways = many
      ? [first, ...values.flatMap((l, k) => l.map((_, i) => first.map((x, n) => (n === k ? i : x))))]
      : values.reduce((all, l) => all.flatMap(way => l.map((_, i) => [...way, i])), [[]]),
    cases = ways.map(way => {
      const one = structuredClone(stored);
      open.forEach((x, i) => settle(one, x.id, values[i][way[i]]));
      delete one.split;
      return { ...unpack(one, {}), now };
    }),
    /* The choices that a difference turns on: two ways that differ in nothing else bring something else. */
    turns = prints =>
      many
        ? names
        : names.filter((_, k) =>
            ways.some((a, i) =>
              ways.some((b, j) => prints[i] !== prints[j] && a.every((x, n) => (n === k ? x !== b[n] : x === b[n]))),
            ),
          );
  return {
    many,
    cases,
    now: ways.findIndex(way => print(way) === print(first)),
    alike: prints => !many && alike(prints),
    says(what, prints) {
      const l = turns(prints);
      return `${l.length === 1 ? `Choose ${l[0].name}` : 'Make the open choices'} to see ${what}.`;
    },
    about(prints) {
      const l = turns(prints);
      return l.length === 1 ? `the open choice about ${l[0].about} brings it` : 'the open choices bring it';
    },
  };
}
/* The values that wait for one place in the case, or null. id: as merge.js names it. Two that hold the same value there, as when only how a score is known differs, leave nothing open. */
export function waitingFor(state, id) {
  const x = openSplits(state).find(y => y.id === id),
    k = x && x.keys[0],
    l = x && [...new Set([...x.values.map(v => v.was), inPlace(state, x)].map(was => was[k] ?? null))];
  return l && l.length > 1 ? l : null;
}
/* What the private answers bring, for a page that sorts its rules by them. read(profile): rows of { id, status, headline, list, … }. A row that every version brings alike stands. One that only some of them bring, or that reads another way in each, stands too and says that it waits, whichever version was saved first. The answer behind it is never named, because other people can see the page. */
export function ofPerson(state, read) {
  const choice = choicesOf(state),
    own = read(state.profile || {});
  if (!choice || !openUnder(state, 'profile').length) return own;
  const each = [...new Map(choice.cases.map(c => [print(c.profile), c.profile || {}])).values()],
    ways = each.map(read),
    /* The order of the rows for a person to whom all of it applies, so that it does not tell which version came first. */
    whole = {};
  each.forEach(p =>
    Object.entries(p).forEach(([k, x]) => {
      whole[k] = Array.isArray(x) ? [...new Set([...(whole[k] || []), ...x])] : whole[k] || x;
    }),
  );
  const ids = [...new Set([read(whole), ...ways].flatMap(l => l.map(a => a.id)))].filter(id =>
      ways.some(l => l.some(a => a.id === id)),
    ),
    find = l => id => l.find(a => a.id === id),
    seen = a => print(a && [a.label, a.status, a.headline, a.list.map(ruleOf)]);
  return ids.map(id => {
    const all = ways.map(l => find(l)(id)),
      there = all.filter(Boolean),
      a = find(own)(id) || there[0],
      /* A rule that is sure with one answer and open with the other is open. */
      sure = m =>
        there.every(x =>
          x.list.some(y => y.rule.id === m.rule.id && y.rule.title === m.rule.title && y.status === m.status),
        );
    return alike(all.map(seen))
      ? a
      : {
          ...a,
          status: all.every(x => x && x.status === a.status) ? a.status : 'depends',
          headline: [PRIVATE, alike(there.map(x => x.headline)) && a.headline].filter(Boolean).join('. '),
          list: a.list.map(m => (sure(m) ? m : { ...m, status: 'depends' })),
        };
  });
}
const PRIVATE = 'Waits for the choice between two private answers';
/* The jobs and licenses that any of the versions names. They only open their part of a sheet. */
export const boardsOf = state => [
  ...new Set(
    [state, ...((choicesOf(state) || {}).cases || [])].flatMap(({ profile: p }) => (p && p.licensed && p.boards) || []),
  ),
];
/* The open choices about one part of the case: 'profile', 'history' or 'charges/{uid}/facts'. */
export const openUnder = (state, at) => openSplits(state).filter(x => x.id === at || x.id.startsWith(at + '/'));
/* One row that names several entries of the case. row: its name. read(state): [[name, words, where it stands in the case], …]. Of two entries that wait for a choice neither is named. Where another choice moves only a remark on an entry, the remark goes and the entry stays. → [[name, words, whether it waits], …] */
export function entriesOf(state, row, read) {
  const choice = choicesOf(state);
  return choice
    ? once(row, state, () => heldEntries(state, choice, read))
    : read(state).map(([name, words]) => [name, words, false]);
}
function heldEntries(state, choice, read) {
  const ways = choice.cases.map(read),
    /* Every name once, in the order of the row. */
    names = ways.reduce((all, l) => (l.length > all.length ? l : all)).concat(...ways);
  return [...new Map(names.map(x => [x[0], x])).values()].map(([name, , at]) => {
    const all = ways.map(l => (l.find(x => x[0] === name) || [])[1] || '');
    if (alike(all)) return [name, all[0], false];
    if (openUnder(state, at).length) return [name, NOT_CHOSEN, true];
    const there = all.filter(Boolean).map(t => t.split('. '));
    return [name, there[0].filter(t => there.every(l => l.includes(t))).join('. '), false];
  });
}
const NOT_CHOSEN = 'two entries, not chosen';
/* The case for a line that names its score: without one while the score waits. */
export const withoutOpen = state => (waitingFor(state, 'prs') ? { ...state, prs: null, prsBasis: '' } : state);

/* ---- one charge ---- */
const lineOf = l => [l.name, l.both, l.together, l.apart],
  withNotes = l => [...lineOf(l), l.gaps],
  BY_SCORE = ['range', 'probation'],
  solo = v => (v.solo && v.solo.rows) || [],
  rowsOf = (v, is) =>
    solo(v)
      .filter(r => BY_SCORE.includes(r.key) === is)
      .map(r => linesOf(r).map(lineOf)),
  gapsOf = l => [...new Set(l.flatMap(r => linesOf(r).flatMap(x => x.gaps)))],
  /* What stands under those rows. A note moves to another row when the one it stood under is gone, so the notes are compared by themselves. */
  notesUnder = v => gapsOf(solo(v)),
  /* The notes of a charge without a score that a page shows. Those under its range speak of a range that is not there, or ask for a score, so they are neither compared nor shown (withoutRange). */
  notesLeft = v => gapsOf(solo(v).filter(r => !BY_SCORE.includes(r.key))),
  withoutRange = v => ({
    ...v,
    solo: {
      ...v.solo,
      rows: solo(v).map(r => (BY_SCORE.includes(r.key) ? { ...r, gaps: [], alts: [] } : r)),
    },
  }),
  ruleOf = m => [m.rule.id, m.status, m.needs, m.branch, m.byMax, m.ids, m.each, m.inchoate, m.rule.needs, m.rule.bars],
  rangeOf = v => [rangesLine(v), v.range, v.ranges, v.lead, v.agg, v.mit, v.noRc, withoutLine(v)],
  /* What a score moves on the page of a charge. */
  scored = v => print([...rangeOf(v), rowsOf(v, true), notesUnder(v)]),
  /* A notice about days that do not fit each other, or that name no charge, stands beside the figures and moves none of them (currency.js, on). */
  stops = v => v.alerts.filter(a => !a.on),
  /* Every other figure there, with what it assumes and what qualifies it. */
  figures = v =>
    print([
      [v.row.grade, v.row.ogs, v.row.codeOgs, v.row.none],
      [maxLine(v), v.maxFull, minLine(v), v.min, v.fine, rowsOf(v, false)],
      [assumes(v), stops(v), v.changes, v.gap, v.passed, v.applied],
      v.strip,
    ]),
  /* How the charge ended, and whether it counts beside the others. */
  place = v => print([v.outcome, v.counted, v.both, v.twin]),
  others = v => figures(v) + place(v),
  /* What each reading of a line that does not fit would bring, with the score that it takes for granted (Readings.jsx). */
  readingsIn = v => print(v.readings.map(r => [r.by, r.view.title, r.view.prs, scored(r.view), figures(r.view)])),
  /* The figures of a charge one by one, each with all that stands in its row or right under it. */
  rowIn = (v, key) =>
    solo(v)
      .filter(r => r.key === key)
      .map(r => linesOf(r).map(withNotes)),
  ROWS = {
    range: v => print([rangeOf(v), ...BY_SCORE.map(k => rowIn(v, k))]),
    maximum: v => print([maxLine(v), v.maxFull, rowIn(v, 'maximum')]),
    minimum: v => print([minLine(v), v.min, rowIn(v, 'minimum')]),
    fine: v => print([v.fine, rowIn(v, 'fine')]),
  },
  /* What all of them take for granted, and what every one of them is subject to. */
  common = v => print([assumes(v), stops(v), v.changes, v.gap, v.passed, v.info.only]);
/* The words of a rule that the app fills in from the case, such as the day on which a bar ends, and what each of them is called while it waits. */
const WORDS = {
  text: 'what this rule says here',
  duration: 'how long this lasts',
  relief: 'what relief there is',
};
/* The row m with a sentence in place of each of these words that a choice moves. The rest of the row stands as it is: a bar that applies either way still applies. of(k): what k says in every way. */
function saidIn(m, choice, of) {
  const waits = Object.keys(WORDS)
    .map(k => [k, of(k)])
    .filter(([, prints]) => !alike(prints.filter(t => t !== null)));
  return waits.length
    ? {
        ...m,
        rule: { ...m.rule, ...Object.fromEntries(waits.map(([k, prints]) => [k, choice.says(WORDS[k], prints)])) },
      }
    : m;
}
/* A rule that every way brings with one status, because a charge brings it whatever is chosen. Only the other charges wait, so nothing reads as unsure that is sure. lists: the rows of one rule in every way. Nothing where that is not so. */
function sureOf(lists, now) {
  const m = (lists[now] || [])[0],
    head = x => print([x.rule.id, x.status, x.needs, x.branch, x.rule.needs, x.rule.bars]);
  if (!m || !m.each || !lists.every(l => l && l.length === 1 && head(l[0]) === head(m))) return null;
  const inAll = e => lists.every(([x]) => x.each.some(y => print(y) === print(e))),
    sure = m.each.filter(inAll);
  if (!sure.some(e => e.status === m.status)) return null;
  const rest = new Map(lists.flatMap(([x]) => x.each.filter(e => !inAll(e)).map(e => [e.id, waitingOne(e)]))),
    each = [...sure, ...rest.values()].sort((x, y) => x.id - y.id);
  return { ...m, ids: each.map(e => e.id), each };
}
const waitingOne = ({ maybe, met, out, ...x }) => ({ ...x, status: 'depends' });
/* Rules as each way has them. One that every way brings alike stands. Any other one waits, whichever way brings it, so none goes missing. A rule that has another name with another answer is another rule here. */
function rulesOf(lists, choice) {
  const by = l => {
      const m = new Map(),
        named = r => r.id + '|' + r.title;
      l.forEach(x => m.set(named(x.rule), [...(m.get(named(x.rule)) || []), x]));
      return m;
    },
    all = lists.map(by),
    of = all[choice.now],
    ids = [...new Set([of, ...all].flatMap(m => [...m.keys()]))];
  return ids.flatMap(id => {
    const prints = all.map(m => print((m.get(id) || []).map(ruleOf))),
      one = i => k => all.map(m => print(m.get(id)[i].rule[k] || ''));
    if (choice.alike(prints)) return of.get(id).map((m, i) => saidIn(m, choice, one(i)));
    const sure =
      !choice.many &&
      sureOf(
        all.map(m => m.get(id)),
        choice.now,
      );
    if (sure) return saidIn(sure, choice, one(0));
    const m = saidIn((of.get(id) || all.find(x => x.has(id)).get(id))[0], choice, k =>
      all.map(x => (x.has(id) ? print(x.get(id).map(y => y.rule[k] || '')) : null)),
    );
    return {
      ...m,
      status: 'depends',
      needs: choice.about(prints),
      branch: undefined,
      ...(m.each && { each: m.each.map(waitingOne) }),
    };
  });
}
/* The figures of a charge that come out the same in every way, row by row. Nothing where the charge is not in the case in every way, has no figures in one of them, or is read under another condition there: then its rows cannot be compared one by one, and the whole charge waits.
   → { of, keys, … }, or null. of: the charge as the version on the screen has it. Only the rows in keys may be read from it (standingOf, figures.jsx). ruled: a version has a minimum that the court has ruled on, so the range is called the ordinary one. */
function standsIn(choice, views) {
  const at = views[choice.now];
  if (choice.many || !views.every(v => v && v.solo && !v.row.none && !v.readings.length) || !alike(views.map(common)))
    return null;
  const keys = Object.keys(ROWS).filter(k => alike(views.map(ROWS[k]))),
    same = of => (alike(views.map(v => print(of(v)))) ? of(at) : ''),
    notes = views.map(v => notesFor(v, true).filter(n => n.key && !n.stop));
  return keys.length
    ? {
        of: at,
        keys,
        grade: same(v => v.row.grade),
        gravity: alike(views.map(v => print([v.row.ogs, v.row.codeOgs]))),
        /* Its place in the matrix. */
        cell: keys.includes('range') && alike(views.map(v => print([v.prs, v.row.ogs, v.row.codeOgs]))),
        ruled: views.some(v => v.min.ruled),
        /* The notes that go with these figures in every way, and what stands under the minimum. */
        notes: notes[choice.now].filter(n => notes.every(l => l.some(x => x.text === n.text))),
        floors: keys.includes('minimum') ? at.min.notes : [],
      }
    : null;
}
/* The notes on the page of a charge that only some of the ways bring, such as the one that its line is the wrong one. They stand on no page (notesFor), and a sentence says that they wait. beside: the prints behind the sentence that stands there already. Where that one names the same choice, no second one is needed. The readings of a line that does not fit wait too, where they are not the same in every way. */
function notesHeld(choice, views, beside) {
  const l = views.map(v => notesFor(v, true).map(n => n.text)),
    unsure = [...new Set(l.flat())].filter(t => !l.every(x => x.includes(t))),
    says = prints => choice.says('every note on this charge', prints),
    ends = says(l.map(x => print(unsure.filter(t => x.includes(t))))),
    reads = views.map(readingsIn),
    waits = [
      !alike(reads) && choice.says('what each reading would bring', reads),
      unsure.length > 0 && !(beside && says(beside) === ends) && ends,
    ].filter(Boolean);
  return {
    ...(!alike(reads) && { readings: [] }),
    ...(unsure.length && { unsure }),
    ...(waits.length && { ends: waits.join(' ') }),
  };
}
/* views: the same charge in every way to settle the case, or nothing where it is not in the case. bare(): the charge without any score. shut(says, facts): the charge without figures, and with other answers than its own if some are given. */
function heldCharge(choice, views, { bare, shut }) {
  const at = views[choice.now],
    there = views.filter(Boolean),
    /* Whether every version of the charge has the same there. */
    common = of => alike(there.map(v => print(of(v)))),
    [range, rest] = [scored, others].map(fn => views.map(v => (v ? fn(v) : ''))),
    all = range.map((t, i) => t + rest[i]),
    /* The rules wait one by one, whatever becomes of the figures. */
    lists = {
      consequences: rulesOf(
        views.map(v => (v ? v.consequences : [])),
        choice,
      ),
      leftOut: at.leftOut.filter(x => views.every(v => v && v.leftOut.some(y => print(y) === print(x)))),
    };
  const inAll = at.alerts.filter(a => there.every(v => v.alerts.some(x => x.text === a.text)));
  /* No score is named that only one version has, also where the figures are the same at both. No notice stands that only one version brings. */
  const named = {
    alerts: inAll,
    ...(!common(v => v.prs) && { prs: null }),
    ...(!common(v => v.charge.own ?? null) && { charge: noScore(at.charge) }),
  };
  if (choice.alike(all)) return { ...at, ...lists, ...named, ...notesHeld(choice, views) };
  /* Only the score is open: the range waits, and everything beside it stands. */
  const n = choice.alike(rest) && bare();
  if (
    n &&
    !n.range &&
    n.strip &&
    others(n) === rest[0] &&
    notesLeft(n).every(t => views.every(v => notesUnder(v).includes(t)))
  )
    return {
      ...withoutRange(n),
      ...lists,
      alerts: inAll,
      wait: choice.says('this range', all),
      ...notesHeld(choice, views, all),
    };
  /* Every figure is the same, and only how the charge ended, or whether it counts beside another one, is open. */
  if (views.every(Boolean) && choice.alike(views.map(v => scored(v) + figures(v)))) {
    const counts = !alike(views.map(v => print([v.counted, v.both, v.twin]))),
      { ends, ...held } = notesHeld(choice, views, views.map(place));
    return {
      ...at,
      ...lists,
      ...named,
      outcome: '',
      ...(counts && { counted: true, both: false, twin: null }),
      ...held,
      ends: [
        choice.says(counts ? 'whether this charge counts in the totals' : 'the rest of this charge', views.map(place)),
        ends,
      ]
        .filter(Boolean)
        .join(' '),
    };
  }
  const stands = standsIn(choice, views),
    moved = stands && Object.keys(ROWS).filter(k => !stands.keys.includes(k)),
    turn = moved && moved.length ? views.map(v => moved.map(k => ROWS[k](v)).join()) : all,
    /* No version has the law for the day of this charge, so no choice brings a figure, and no rule was looked up. The charge waits for its law and not for the choice. A reason that is the same in every version stands (known). */
    lost = there.every(lacksLaw),
    known = lost && common(v => v.row.none),
    ended = views.map(v => (v ? print(v.outcome) : '')),
    wait = lost
      ? choice.says('why this charge is not calculated', all)
      : !stands
      ? choice.says('these figures', all)
      : !moved.length
      ? choice.says('the rest of this charge', all)
      : choice.says(moved.join() === 'range' ? 'this range' : 'the other figures', turn),
    closed = known ? at : shut(wait),
    /* An answer can give a line another name, such as one for a parent or for compulsion. While it is open, the line has the name under which it was filed. */
    line =
      common(v => v.charge.spec) && !common(v => v.title)
        ? shut(
            wait,
            mapped(at.charge.facts, (x, k) => (common(v => (v.charge.facts || {})[k] ?? '') ? x : '')),
          )
        : closed;
  return {
    ...closed,
    ...named,
    title: line.title,
    row: {
      ...closed.row,
      entry: line.row.entry,
      ...(lost && !known && { none: { closed: true, stop: wait, text: wait } }),
    },
    ...(!lost && { wait }),
    ...(stands && { stands, changes: at.changes, gap: at.gap, ends: notesHeld(choice, views, turn).ends }),
    /* The reason for having no figure is the same in every version. How the charge ended, and the notes beside it, can still differ. */
    ...(known && {
      ends: [
        !alike(ended) && choice.says('the rest of this charge', ended),
        views.every(Boolean) && notesHeld(choice, views, !alike(ended) && ended).ends,
      ]
        .filter(Boolean)
        .join(' '),
    }),
    /* The sentence about the choice, and of the others only what every version says. An answer that is open has ruled nothing out. */
    alerts: [...closed.alerts.filter(a => a.choice), ...inAll],
    passed: common(v => v.passed) ? closed.passed : null,
    counted: lost ? at.counted : true,
    /* What was added to the score, such as “Deadly weapon used, +3”, where every version adds it. */
    applied: at.applied.filter(t => there.every(v => v.applied.includes(t))),
    outcome: common(v => v.outcome) ? at.outcome : '',
    ...lists,
  };
}
const noScore = ({ ownBy, ownWhy, ...c }) => ({ ...c, own: null }),
  unscored = c => ({
    ...c,
    prs: null,
    prsBasis: '',
    charges: c.charges.map(noScore),
    offer: c.offer && c.offer.map(noScore),
  }),
  shutOn =
    (state, side, c, id) =>
    (wait, facts = c.facts) =>
      charge(noScore({ ...c, facts }), null, id, { ...aboutOf(state, side).forOne(c), wait }),
  mapped = (x, fn) => Object.fromEntries(Object.entries(x || {}).map(([k, y]) => [k, fn(y, k)]));

/* ---- what is due ---- */
/* What a task says about its time. Two rules can ask the same question in the same words, and then it is the same task whichever of them brings it. The charges that bring it and the points to check stand beside it and are compared by themselves (besideDue): a deadline that no choice moves is urgent whatever becomes of the list of its charges. */
const dueOf = d => print([d.status !== 'ask' && d.key, d.status, d.title, d.when, d.by]);
/* The charges of a task that every way has, whatever else can be open about them. */
const chargesIn = all => {
  const of = d => (d && d.counts) || [],
    is = h => print([h.uid, h.n, !!h.gone, !!h.offer]),
    alikeIn = h => all.map(d => of(d).find(x => is(x) === is(h)));
  return of(all.find(Boolean))
    .filter(h => alikeIn(h).every(Boolean))
    .map(h => ({
      ...h,
      out: alike(alikeIn(h).map(x => x.out)) ? h.out : '',
      /* With an offer in one version, “charge 1” alone would not say which list it is on. */
      beside: all.some(d => of(d).some(x => x.beside)),
    }));
};
/* The task d with what is the same beside it. all: the same task in every way. No number stands there that only one way has. */
function besideDue(choice, d, all) {
  const who = all.map(x => x.because),
    asked = all.map(x => print(x.points)),
    counts = chargesIn(all),
    more = all.some(x => (x.counts || []).length > counts.length);
  return {
    ...d,
    ...(!alike(who) && {
      counts,
      because: !counts.length
        ? 'the open choice decides which charge brings it'
        : namesOf(counts) + (more ? '. The open choice can add a charge here' : ''),
    }),
    ...(!alike(asked) && {
      points: [
        ...d.points.filter(t => all.every(x => x.points.includes(t))),
        choice.says('every point to check here', asked),
      ],
    }),
  };
}
/* The time that a plea or a verdict starts can turn on the charges it is for. The words without them are true in every way. */
const withoutCharges = t =>
  t.replace(/^A plea or verdict(?: on .+?)? (?:starts|can start) /, 'A plea or verdict can start ');
/* lists: { duties, again, dutiesOut, unasked, toAsk } in every way to settle the case. A task with another deadline, or one that only some ways bring, keeps its row and says what to choose. With more ways than are worked out, each choice was tried alone, and a deadline that none of them moves stands. */
function heldDuties(choice, lists) {
  const at = lists[choice.now],
    keep = k => {
      const all = lists.map(x => new Set((x[k] || []).map(print)));
      return choice.many ? [] : (at[k] || []).filter(x => all.every(s => s.has(print(x))));
    },
    sure = at.duties.flatMap(d => {
      const all = lists.map(x => x.duties.find(y => dueOf(y) === dueOf(d)));
      return all.every(Boolean) ? [besideDue(choice, d, all)] : [];
    }),
    /* The rules with a row that is not the same in every way, each once. */
    open = new Map();
  [at, ...lists].forEach(x =>
    x.duties.filter(d => !sure.some(s => dueOf(s) === dueOf(d))).forEach(d => open.has(d.rule) || open.set(d.rule, d)),
  );
  const ofRule = rule => lists.map(x => print(x.duties.filter(d => d.rule === rule).map(dueOf))),
    waits = [...open.values()].map(d => {
      const due = lists.some(x => x.duties.some(y => y.rule === d.rule && y.due)),
        says = choice.says(due ? 'this deadline' : 'what is due here', ofRule(d.rule));
      return {
        ...d,
        status: 'open',
        now: true,
        claim: false,
        doubt: false,
        due: '',
        by: '',
        when: says,
        paper: says,
        because: '',
        points: [],
        /* A question with two answers has none yet. */
        answered: '',
        counts: chargesIn(lists.map(x => x.duties.find(y => y.rule === d.rule))),
        wait: true,
      };
    }),
    again = lists.map(x => print((x.again || []).map(y => [y.title, y.text]))),
    /* The same without the charges. */
    later = lists.map(x => print((x.again || []).map(y => [y.rules, y.title, withoutCharges(y.text)]))),
    each = k => [...new Map([at, ...lists].flatMap(x => (x[k] || []).map(f => [f.id, f]))).values()];
  return {
    duties: [...waits, ...sure].sort(byUrgency),
    again: alike(again)
      ? at.again
      : alike(later)
      ? at.again.map(y => ({ ...y, text: withoutCharges(y.text) }))
      : ([at, ...lists].map(x => x.again || []).find(l => l.length) || []).map(x => ({
          ...x,
          text: choice.says('whether a new time limit starts', again),
        })),
    dutiesOut: keep('dutiesOut'),
    unasked: each('unasked'),
    toAsk: each('toAsk'),
  };
}
/* fn(state) → { duties, … }, for the pages that ask for the duties alone. */
export function dutiesHeld(state, fn) {
  const choice = choicesOf(state);
  return choice ? { ...fn(choice.cases[choice.now]), ...heldDuties(choice, choice.cases.map(fn)) } : null;
}

/* ---- the page of one charge ---- */
/* read(state, c): the page of the charge c of that case. pick(state): that charge, or nothing where it is not in the case. */
export function chargeHeld(state, pick, read) {
  const choice = choicesOf(state);
  if (!choice) return null;
  const at = choice.cases[choice.now],
    views = choice.cases.map(s => pick(s) && read(s, pick(s)));
  if (!views[choice.now]) return null;
  return heldCharge(choice, views, {
    bare: () => read(unscored(at), pick(unscored(at))),
    shut: shutOn(at, at.side, pick(at), views[choice.now].id),
  });
}

/* ---- the whole case ---- */
const LABELS = {
    maximum: 'Maximum',
    range: 'Guideline range for the minimum',
    probation: 'Probation in the guideline ranges',
    minimum: 'Mandatory minimum',
    fine: 'Fines',
  },
  noteOf = n => print([n.text, n.cite]),
  condition = f => print([f.ids, floorText(f)]),
  endOf = e => print([e.id, e.listed, e.stays]);
const rowsIn = v => (v && v.totals && v.totals.counted.length ? v.totals.rows : []);
function heldTotals(choice, views) {
  const keys = [...new Set(views.flatMap(v => rowsIn(v).map(r => r.key)))],
    base = [views[choice.now], ...views].find(v => rowsIn(v).length);
  if (!base) return views[choice.now].totals;
  return {
    ...base.totals,
    left: base.totals.left.filter(id => views.every(v => v && v.totals && v.totals.left.includes(id))),
    rows: keys.map(key => {
      const prints = views.map(v => {
        const r = rowsIn(v).find(x => x.key === key);
        return r ? print([assumes(countedIn(v)), v.totals.counted, r.from, linesOf(r).map(withNotes)]) : '';
      });
      if (choice.alike(prints)) return rowsIn(base).find(r => r.key === key);
      const says = choice.says(key === 'range' ? 'this range' : 'this figure', prints);
      return { key, label: LABELS[key] || '', both: says, together: says, apart: says, gaps: [], alts: [], wait: true };
    }),
  };
}
/* The case for the screen while a choice is open: the same view as caseView gives, with a sentence in place of each figure that the choice can change. null: nothing is open. */
export function caseHeld(state, on) {
  const choice = choicesOf(state),
    side = on === 'offer' && state.offer ? 'offer' : 'charged';
  return choice && once(side, state, () => heldCase(choice, side));
}
function heldCase(choice, side) {
  const at = choice.cases[choice.now],
    /* A way without an offer has no such side. */
    views = choice.cases.map(s => (side === 'offer' && !s.offer ? null : caseView(s, side))),
    here = views[choice.now],
    find = (v, uid) => v && v.views.find(x => x.uid === uid);
  let plain = null;
  const one = v => {
      const c = listOf(at, side).find(x => x.uid === v.uid);
      return heldCharge(
        choice,
        views.map(q => find(q, v.uid)),
        {
          bare() {
            plain ||= caseView(unscored(at), side);
            return find(plain, v.uid);
          },
          shut: shutOn(at, side, c, v.id),
        },
      );
    },
    shown = here.views.map(one),
    /* A charge is out of the figures only where every way leaves it out. */
    isGone = v => views.every(q => q && (q.out || []).some(x => x.uid === v.uid)),
    out = shown.filter(isGone),
    live = shown.filter(v => !isGone(v)),
    ids = l => l.map(v => v.id),
    /* Charges that only another version still has. They have no row, because this one took them out. */
    absent = new Set(views.flatMap(v => (v ? v.views.map(x => x.uid) : [])).filter(uid => !find(here, uid))),
    totals = heldTotals(choice, views),
    common = (k, sig) =>
      choice.many ? [] : here[k].filter(x => views.every(v => v && v[k].some(y => sig(y) === sig(x)))),
    [notes, conditions, ended] = [
      common('notes', noteOf),
      common('conditions', condition),
      common('ended', endOf).filter(e => out.some(v => v.id === e.id)),
    ],
    /* The notes on the totals that only some ways bring. */
    said = views.map(v => (v ? print([v.notes.map(noteOf), v.conditions.map(condition), v.ended.map(endOf)]) : '')),
    /* A day that has to be checked holds no charge by itself (currency.js, day). */
    holds = n => n.closed && !n.day,
    /* No version has totals, and the reason is not the same in each. A version without an offer gives no reason. */
    none = !notes.some(holds) && !views.some(v => rowsIn(v).length) && views.some(v => v && v.notes.some(holds)),
    all = views.map(v =>
      v
        ? print([
            v.views.map(x => [x.uid, scored(x), others(x)]),
            ((v.totals && v.totals.rows) || []).map(r => linesOf(r).map(withNotes)),
          ])
        : '',
    ),
    due = heldDuties(
      choice,
      views.map((v, i) => v || caseView(choice.cases[i], 'charged')),
    );
  if (live.length > 1) live.forEach(v => (v.among = true));
  return {
    ...here,
    views: shown,
    live,
    out,
    left: ids(out),
    absent: absent.size,
    /* The rules below come with one of those charges alone. */
    onlyIfItStays: absent.size > 0 && !live.length && views.some(v => v && v.live.length > 0),
    ended,
    merged: ids(live.filter(v => v.outcome === 'merged')),
    maybe: ids(live.filter(v => v.maybe)),
    bare: ids(live.filter(v => !v.row.entry)),
    events: choice.alike(views.map(v => print(v && v.events))) ? here.events : [],
    totals,
    notes: choice.alike(said)
      ? notes
      : [
          ...notes,
          { text: choice.says(none ? 'why there are no totals' : 'every note on these totals', said), closed: none },
        ],
    conditions,
    consequences: rulesOf(
      views.map(v => (v ? v.consequences : [])),
      choice,
    ),
    leftOut: common('leftOut', print),
    ...due,
    /* For a page that shows something else that rests on these figures. */
    ...(!choice.alike(all) && { waits: what => choice.says(what, all) }),
  };
}
/* The two sides beside each other. read(state): the comparison for one way. Two sides are compared whole or not at all. */
export function comparisonHeld(state, read) {
  const choice = choicesOf(state);
  if (!choice) return null;
  const ways = choice.cases.map(read),
    here = ways[choice.now],
    prints = ways.map(({ a, b, ...x }) => print(x)),
    [a, b] = [caseHeld(state, 'charged'), caseHeld(state, 'offer')],
    apart = here.apart.filter(x => ways.every(w => w.apart.some(y => print(y) === print(x))));
  return choice.alike(prints)
    ? { ...here, a, b }
    : {
        ...here,
        a,
        b,
        ...Object.fromEntries(
          Object.entries(here)
            .filter(([k, x]) => Array.isArray(x) && !['heads', 'gaps'].includes(k))
            .map(([k]) => [k, []]),
        ),
        apart,
        closed: undefined,
        blind: '',
        close: '',
        empty: choice.says('the two sides beside each other', prints),
      };
}
