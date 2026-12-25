/* What a change in the law does to a case, in words for the screen, the reports and the client. engine/currency.mjs compares the days, rules/changes.json names the changes and their sources.
   Nothing here says that the law is current. What it can say is how old this copy is, which known changes it holds, and which day is missing. */
import { checked, longDate } from './data.js';
import {
  ageOf,
  authorityOf,
  changeOf,
  fitOf,
  known,
  labelOf,
  lagOf,
  ofCount,
  passedSince,
  ruleMark,
  spanOf,
} from '../engine/currency.mjs';
import { dayWords, nowHere } from '../engine/calendar.mjs';
import { endsOf, entry } from '../engine/index.mjs';
import { idOf } from '../engine/registry.mjs';
import { isOwn } from '../engine/unlisted.mjs';
import { isOut } from './counts.js';

/* The day in Pennsylvania. The device only says what time it is now. A test, or a saved case that is looked at again, can bring its own. */
export const todayOf = state => ((state && state.now) || nowHere()).slice(0, 10);
const day = d => dayWords(d);
/* “Dec. 23, 2026”, for a place without much room. */
const SHORT = {
  January: 'Jan.',
  February: 'Feb.',
  August: 'Aug.',
  September: 'Sept.',
  October: 'Oct.',
  November: 'Nov.',
  December: 'Dec.',
};
export const shortDay = d => day(d).replace(/^[A-Z][a-z]+/, m => SHORT[m] || m);

/* The event whose day decides. */
const DAY_OF = {
    offense: 'the day of the offense',
    hearing: 'the day of the plea hearing',
    plea: 'the day of the plea or verdict',
    sentencing: 'the day of sentencing',
    license: 'the day of the license step',
    release: 'the day of release',
    filing: 'the day of the filing',
    program: 'the day of acceptance into the program',
    now: 'the day on which it is applied',
  },
  ONE = {
    offense: 'an offense',
    hearing: 'a plea hearing',
    plea: 'a plea or verdict',
    sentencing: 'a sentence',
    license: 'a license step',
    release: 'a release',
    filing: 'a filing',
    program: 'an acceptance into a program',
    now: 'a decision',
  };
export const dayOfEvent = k => DAY_OF[k];
/* The days of one count: its own offense, license step and release, and what the case says for all. */
export const daysOf = (facts, about = {}) => ({
  offense: (facts && facts.offenseDate) || about.offense || '',
  sentencing: about.sentencing || '',
  license: (facts && facts.restoration) || '',
  release: (facts && facts.released) || '',
  ...about.eventDays,
});
/* The part of the case that these days come from. A key stands only where it holds something, so a case without it reads as before. */
export const datesFor = state => {
  const d = state.dates || {},
    days = Object.fromEntries(['hearing', 'filing', 'program'].filter(k => d[k]).map(k => [k, d[k]])),
    late = passedSince(checked, todayOf(state));
  return { ...(Object.keys(days).length && { eventDays: days }), ...(late.length && { late }) };
};

/* ---- the listing of a count ---- */
const lineOf = row => (!row.entry ? '' : isOwn(row.entry.id) ? row.entry.id : idOf(row.entry.id) || '');
const spanFor = row => (!row.entry || isOwn(row.entry.id) ? null : spanOf(row.entry.eff, endsOf(entry(row.entry.id))));
const countOf = (row, about, rules = []) => ({
  line: lineOf(row),
  span: spanFor(row),
  rules,
  days: daysOf(row.facts, about),
});
const NOTHING = 'This app shows no score, range, maximum or consequences for this charge.';
const from = c => `${ONE[c.event]} from ${day(c.date)} on`,
  changed = (c, m) => (m.late || c.date <= checked ? 'changed' : 'changes');
/* “Bank work after a conviction: the law changed on October 1, 2024, by the day of the plea or verdict.” */
const turnOf = (c, m) => `${c.title}: the law ${changed(c, m)} on ${day(c.date)}, by ${DAY_OF[c.event]}.`;
/* The change lies beyond what this copy holds. */
const beyond = (c, m, what = 'this') =>
  `${turnOf(c, m)} This copy was checked on ${day(
    checked,
  )} and does not hold the later text. Do not rely on ${what} for ${ONE[c.event]} on or after that day.`;
/* A count that this app must not calculate: the offense is older than the guidelines it holds, the listing was not in force on that day, or the law of that day is not in this copy. */
export function closedBy(row, about) {
  const f = countOf(row, about),
    c = ofCount(f, about.late);
  if (!c.closed) return null;
  const own = { closed: true, state: c.figures };
  if (c.figures === 'outside') {
    const s = c.marks.find(m => m.state === 'outside').change;
    return {
      ...own,
      stop: 'Outside this app',
      text: `The offense is from ${day(f.days.offense)}. The Eighth Edition covers offenses from ${day(
        s.date,
      )} on. An earlier offense goes by the edition in force on that day. ${NOTHING}`,
      cite: s.authority[0].cite,
      url: s.authority[0].url,
    };
  }
  if (c.fit) {
    const e = entry(row.entry.id),
      ends = endsOf(e),
      t = c.turn && c.turn.change;
    return {
      ...own,
      stop: 'Not the listing for that day',
      text: `This line does not fit what you entered. The offense is from ${day(
        f.days.offense,
      )}, and the listing is for offenses ${
        c.fit === 'early' ? `from ${day(f.span.from)} on` : `through ${day(f.span.to)}`
      }. ${
        c.fit === 'late'
          ? (ends && ends.next) || 'Choose the listing for that day.'
          : t && t.held === 'after'
          ? 'There is no older listing.'
          : 'Choose the listing for that day.'
      } ${NOTHING}`,
      cite: (ends && ends.cite) || (t && t.authority[0].cite) || '',
      url: (t && t.authority[0].url) || '',
    };
  }
  const m = c.marks.find(x => x.line && x.state === 'crosses');
  return {
    ...own,
    stop: 'Not verified for that day',
    text: `${m.side === 'before' ? earlier(m.change) : beyond(m.change, m, 'this charge')} ${NOTHING}`,
    cite: m.change.authority[0].cite,
    url: m.change.authority[0].url,
  };
}
const earlier = c => c.was || `This is the law for ${from(c)}. What applied before that day is not in this app.`;
/* The case-wide sentence about the counts that were closed. */
export const isClosed = v => !!(v.row.none && v.row.none.closed);
export function closedNote(views, name) {
  const shut = views.filter(isClosed);
  if (!shut.length) return null;
  const upper = s => s.charAt(0).toUpperCase() + s.slice(1),
    many = shut.length > 1,
    it = many ? 'them' : 'it',
    /* With no other charge there are no totals and no list to leave it out of. */
    rest =
      shut.length === views.length
        ? ''
        : ` The totals and the lists leave ${it} out. No rule that looks at the other charges counts ${it}.`;
  return {
    stop: true,
    key: true,
    closed: true,
    text: `${upper(name(shut.map(v => v.id)))} ${
      many ? 'are' : 'is'
    } not calculated, because of the day of the offense.${rest}`,
    cite: shut[0].row.none.cite,
    url: shut[0].row.none.url,
  };
}

/* Two sides are compared only where every count on both is calculated. A count without figures would look like a gain of the offer. */
export const uncompared = (a, b, name) => {
  const said = [
    [a, 'As charged'],
    [b, 'In the offer'],
  ]
    .map(([v, side]) => [side, v.live.filter(isClosed).map(x => x.id)])
    .filter(([, ids]) => ids.length)
    .map(
      ([side, ids]) =>
        `${side}, ${name(ids)} ${ids.length > 1 ? 'are' : 'is'} not calculated, because of the day of the offense.`,
    );
  return said.length ? said.join(' ') + ' The figures would leave that out, so the two sides are not compared.' : '';
};

/* ---- the marks on rules and figures ---- */
/* The words of one mark, or null where the app's own text already says it. */
function sayMark(m) {
  const c = m.change,
    a = c.authority[0],
    on = m.day && day(m.day),
    late = m.late ? ' It took effect after this copy was checked.' : '';
  let text = '';
  if (m.state === 'crosses') text = m.side === 'before' ? earlier(c) : beyond(c, m);
  else if (m.state === 'review')
    text =
      m.why === 'start'
        ? `Which law applies on ${on} is not settled. ${c.why}`
        : `${turnOf(c, m)} ${{ ...c.open, ...c.later }[m.why]}`;
  else if (m.state === 'ahead') text = `This is the text for ${from(c)}. It was read before that day. Confirm it.`;
  else if (m.state === 'soon' || m.state === 'date') {
    if (c.said && !m.late) return null;
    text = c.held === 'both' ? `${turnOf(c, m)} ${c.what}` : c.held === 'before' ? beyond(c, m) : '';
  }
  if (!text) return null;
  return {
    id: c.id,
    state: m.state,
    late: m.late,
    text: text + (m.state === 'ahead' || !late ? '' : late),
    client: `Part of this law ${changed(c, m)} on ${day(c.date)}. Ask your lawyer before you rely on it.`,
    cite: a.cite,
    url: a.url,
  };
}
/* A rule never stands as settled where the law for the day is open, unknown to this copy, or passed it by. A rule named under same has one answer under both texts, so an open day leaves that answer. */
const unsure = (m, id) =>
  m.state === 'crosses' ||
  (m.state === 'review' && !(m.change.same || []).includes(id)) ||
  (m.late && m.change.held !== 'both' && m.change.held !== 'after');
export function markRule(rule, marks) {
  if (rule.change || !marks.length) return rule;
  const m = dayMet(rule, marks);
  const k = ruleMark(marks, m.rule.id),
    say = k && sayMark(k);
  if (!say) return m;
  return {
    ...m,
    change: say,
    status: k.state === 'crosses' || (unsure(k, m.rule.id) && m.status === 'yes') ? 'review' : m.status,
  };
}
/* A rule whose condition names the first day of the law no longer waits for that day once the days that decide are entered. What is left then is a fact, or an open point of law. */
function dayMet(m, marks) {
  const id = m.rule.id,
    met = marks.find(
      k =>
        (k.side === 'after' || (k.side === 'before' && k.state === 'review')) && k.change.needs && id in k.change.needs,
    );
  if (!met || m.status !== 'depends') return m;
  const needs = met.change.needs[id];
  return needs ? { ...m, needs } : { ...m, status: 'yes', needs: undefined };
}
/* The rules of one count, marked. Where a law begins on a day and the day that decides lies before it, the rule goes off the list with its reason. */
export function markRules(list, row, about, left = []) {
  const { marks } = ofCount(
      countOf(
        row,
        about,
        list.map(m => m.rule.id),
      ),
      about.late,
    ),
    stay = list.filter(m => {
      const by = marks.filter(k => k.change.begins && k.rules.includes(m.rule.id)),
        off = by.find(k => k.side === 'before' && k.state === 'good');
      if (!off || by.some(k => k.side && k.side !== 'before')) return true;
      left.push({
        rule: m.rule,
        why: `The law begins on ${day(off.change.date)}, and ${DAY_OF[off.change.event].replace(
          /^the day of /,
          'the day entered for ',
        )} is ${day(off.day)}.`,
        cite: off.change.authority[0].cite,
      });
      return false;
    });
  return stay.map(m => markRule(m, marks));
}
export const marksOf = (row, about, ids) => ofCount(countOf(row, about, ids), about.late).marks;
/* A note under the figures that names the day and the open point by itself (notes.mjs). */
const inNote = m => m.change.said && !m.late && (m.change.outputs.join() === 'note' || !!m.change.finding);
/* What stands beside the figures of a count: a start that is in doubt, a text read before its day, a change that came after the check. */
export function figureMarks(row, about) {
  const c = ofCount(countOf(row, about), about.late);
  return c.closed
    ? []
    : c.marks
        .filter(m => m.line && !m.change.scope && !inNote(m))
        .map(sayMark)
        .filter(Boolean);
}
/* What the client reads about the changes one rule carries, each sentence once. */
export const clientChanges = m => [...new Set((m.each || [m]).map(x => x.change && x.change.client).filter(Boolean))];
/* Which charges a mark of a merged rule speaks of. → [{ ids, …mark }] */
export function changesOf(m) {
  if (!m.each) return m.change ? [{ ...m.change, ids: [] }] : [];
  const by = new Map();
  m.each.forEach(x => {
    if (!x.change) return;
    if (!by.has(x.change.text)) by.set(x.change.text, { ...x.change, ids: [] });
    by.get(x.change.text).ids.push(x.id);
  });
  return [...by.values()].map(x => (x.ids.length === m.each.length ? { ...x, ids: [] } : x));
}

/* ---- the age of the copy ---- */
/* Every statement that has to stand at the head of the app, the gravest first. update: what the last look for a newer copy brought (update.js), or null where a copy never looks. */
export function noticesFor(state, update = null) {
  const today = todayOf(state),
    age = ageOf(checked, today),
    late = age.state === 'clock' ? [] : passedSince(checked, today),
    out = [];
  if (age.state === 'clock')
    out.push({
      id: 'clock',
      tone: 'stop',
      short: 'Check the clock on this device.',
      text: `Check the clock on this device. It says ${day(today)}, and this copy was checked on ${day(
        checked,
      )}. Until the clock is right, this app cannot tell how old it is.`,
    });
  if (late.length)
    out.push({
      id: 'passed',
      tone: 'stop',
      short: `${late.length === 1 ? 'One change' : late.length + ' changes'} in the law since the check on ${shortDay(
        checked,
      )}${age.state === 'old' ? `, ${age.days} days ago` : ''}.`,
      text: `${
        late.length === 1 ? 'One known change' : late.length + ' known changes'
      } in the law took effect after this copy was checked on ${day(checked)}: ${late
        .map(id => `${changeOf(id).title}, ${day(changeOf(id).date)}`)
        .join('; ')}. The statements ${late.length === 1 ? 'it touches' : 'they touch'} are marked.`,
    });
  if (age.state === 'old')
    out.push({
      id: 'old',
      tone: 'stop',
      short: `Checked ${shortDay(checked)}, ${age.days} days ago.`,
      text: `This copy was checked on ${day(checked)}. That was ${
        age.days
      } days ago. Check for changes in the law before you rely on it.`,
    });
  if (update) out.push(update);
  return out;
}
/* The one line for the head of the screen and the foot of a page: the gravest of these, and after it what the last look brought. A change that has passed must not hide that the look failed. */
export const headline = l => [l[0]?.short, l.length > 1 && l[l.length - 1].after].filter(Boolean).join(' ');
/* One line for the head of a report: when the rules were checked, and what is wrong with that. */
export function sourcesLine(state) {
  if (!checked) return '';
  const l = noticesFor(state);
  return `Sources checked ${longDate(checked)}.${l
    .map(
      x =>
        ' ' +
        {
          clock: 'The clock of the device was set to an earlier day. Check it.',
          passed: x.text.replace(/ took effect after this copy was checked on [^:]*:/, ' took effect since then:'),
          old: `That was ${ageOf(checked, todayOf(state)).days} days ago. Check for changes in the law.`,
        }[x.id],
    )
    .join('')}`;
}
export function clientSources(state) {
  if (!checked) return '';
  const l = noticesFor(state);
  return `The law in this sheet was checked on ${longDate(checked)}.${
    l.length ? ' Ask your lawyer what has changed since then.' : ''
  }`;
}

/* ---- the whole case ---- */
const NAMES = ['offense', 'hearing', 'sentencing', 'license', 'filing', 'program', 'release'];
/* view: caseView(state). Which known changes touch this case and how each stands, which days are missing, and which sources are under review. */
export function currencyOf(state, view) {
  const by = new Map(),
    each = [];
  for (const v of view.views) {
    /* A charge that ended without a conviction has no figures. What is still listed for it can turn on a day. */
    const ids = view.consequences.filter(m => m.ids.includes(v.id)).map(m => m.rule.id),
      f = { ...countOf(v.row, v.about, ids), ...(isOut(v.charge) && { line: 'none', span: null }) },
      c = ofCount(f, v.about.late);
    each.push({ id: v.id, ...c });
    c.marks.forEach(m => {
      const k = m.change.id;
      if (!by.has(k)) by.set(k, { change: m.change, at: [] });
      by.get(k).at.push({
        id: v.id,
        /* The change that began or ended the listing says that the listing does not fit. */
        state: c.fit && m === c.turn ? 'line' : m.state,
        side: m.side,
        day: m.day,
        late: m.late,
        why: m.why,
        rules: m.rules,
        line: m.line,
      });
    });
  }
  /* Rule 590 reaches the plea and no single count. */
  known()
    .changes.filter(c => c.event === 'hearing' && c.outputs.includes('plea'))
    .forEach(c => {
      const hearing = (state.dates || {}).hearing || '',
        m = ofPlea(c, hearing);
      by.set(c.id, { change: c, at: [{ id: 0, day: hearing, rules: [], line: false, ...m }] });
    });
  const touching = [...by.values()].sort((a, b) => (a.change.date < b.change.date ? -1 : 1)),
    missing = NAMES.map(event => {
      const l = touching.filter(t => t.at.some(x => x.state === 'date' || x.state === 'soon') && eventOf(t) === event);
      return {
        event,
        changes: l.map(t => t.change),
        /* The charges that miss it. The other days belong to the case as a whole. */
        ids: !['offense', 'license', 'release'].includes(event)
          ? []
          : [...new Set(l.flatMap(t => t.at.filter(x => !x.day && x.id).map(x => x.id)))].sort((a, b) => a - b),
      };
    }).filter(x => x.changes.length);
  return {
    each,
    touching,
    missing,
    marked: touching.filter(t =>
      t.at.some(x => ['review', 'crosses', 'ahead', 'line', 'outside'].includes(x.state) || x.late),
    ),
  };
}
/* The day that is missing may belong to another event than the change itself: the fee for child victims asks for the offense too. */
const eventOf = t => {
  const x = t.at.find(y => y.state === 'date' && y.why),
    e = x ? x.why : t.change.event;
  /* A plea is entered on the day of the hearing. */
  return e === 'plea' ? 'hearing' : e;
};
const ofPlea = (c, hearing) => {
  const side = !hearing ? '' : hearing < c.date ? 'before' : 'after';
  return { side, late: false, state: !side ? 'date' : side === 'after' && c.date > checked ? 'ahead' : 'good' };
};
/* “Applied: the law from January 1, 2024.” One line for each change in the sheet about sources. */
export const STANDS = {
  good: 'The day entered lies where this app holds the law.',
  soon: 'Nothing to change before that day.',
  ahead: 'The later text applies. It was read before it took effect.',
  date: 'Turns on a day that is not entered.',
  review: 'Not settled for the day entered.',
  crosses: 'This app does not hold the law for that day.',
  line: 'The listing was not in force on that day.',
  outside: 'Outside this app.',
};

/* ---- the authorities ---- */
export { authorityOf, labelOf, lagOf, known, changeOf };
/* “Federal text as published through Dec. 17, 2026.” It stands beside each rule that rests on a federal text. A page that opens today can still show an older edition, so the day of the check says less here. With several sources the earliest day counts. */
export const federalThrough = r => {
  const l = lagOf((r.authority || []).map(a => a.cite)).filter(s => s.federal);
  return l.length ? `Federal text as published through ${shortDay(l.map(s => s.day).sort()[0])}.` : '';
};
/* “(review granted)” beside a citation, or nothing. */
export const cited = cite => {
  const l = String(cite || '')
    .split('; ')
    .map(x => [x, labelOf(x)]);
  return l.some(x => x[1]) ? l.map(([x, y]) => (y ? `${x} (${y})` : x)).join('; ') : cite;
};
export { fitOf };
