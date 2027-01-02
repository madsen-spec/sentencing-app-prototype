/* A DUI line prints the number of the offense, and the entered history gives a number too. Here is when the two cannot both be right, and which lines the count could stand on instead.
 *
 * The app does not know which one is wrong. The charging document can call a second offense what the record makes a first one, and the history can lack a case or hold one that does not count. So neither is changed. The count
 * gets no figure (model.js), and the lines are read side by side for the lawyer: the ones that fit the entries, and the one that was chosen.
 *
 * An entry that is only incomplete is no contradiction: dui-after.mjs then says what is missing, and the figures of the line stand with that condition.
 * Another drive in the same case can be the earlier offense that a line asks for. Whether it counts when both are sentenced on one day is open (75 Pa.C.S. § 3806(b)(3); Vellon v. PennDOT, 292 A.3d 882 (Pa. 2023)), so that is
 * no contradiction either, and the note on the line says so.
 *
 * The number decides the grade and the penalty of every subsection of § 3802: 75 Pa.C.S. §§ 3803, 3804, 3806, read December 26, 2026. A line is only looked up here. Its figures are its own. */
import { dayWords, isDay, plusDays } from './calendar.mjs';
import { lineOf, matterNotes } from './dui-after.mjs';
import { ACT58, mattersOf, priorCount, tenYears, withinTen } from './dui-priors.mjs';
import { Limits } from './index.mjs';
import { NTH, eventOf, kindOf, words } from './same-event.mjs';

const KILLED = / ?\(prior conviction 75-3735\)/,
  CHILD = /(\d)(?:st|nd|rd|th)(?:\/subsq)? violation involving/,
  ORDINAL = ['', 'first', 'second', 'third', 'fourth', 'fifth'];
/* What a printed line says of the person: which offense it is, an earlier conviction under § 3735, how many times with a passenger under 18. form: its other words, which are the same through the series. */
function readLine(e) {
  const t = words(e),
    at = NTH.exec(t);
  return (
    at && {
      n: +at[1],
      more: !!at[2],
      killed: KILLED.test(t),
      child: +(CHILD.exec(t) || [])[1] || 0,
      form: t.replace(NTH, '#').replace(KILLED, '').replace(CHILD, '~'),
    }
  );
}
/* The line of the same series for another offense number. A passenger under 18 cannot have been in the car more often than there were offenses. */
function lineFor(list, e, n, killed) {
  const own = readLine(e),
    child = Math.min(own.child, n),
    same = list
      .filter(l => l.cite === e.cite && !l.removed)
      .map(l => ({ l, r: readLine(l) }))
      .filter(({ r }) => r && r.form === own.form && r.killed === killed && r.child === child),
    hit = same.find(({ r }) => r.n === n && !r.more) || same.find(({ r }) => r.more && r.n <= n);
  return hit ? hit.l : null;
}
const DEATH = /^(75 Pa\.C\.S\. § 3735\(a\)\(1\))\((ii?)\)$/;
/* A line in a few words: “a second offense”, “DUI after diversion”. */
export function lineWords(e) {
  const death = DEATH.exec(e.cite);
  return death
    ? `homicide by vehicle while DUI ${death[2] === 'i' ? 'without' : 'with'} an earlier DUI matter`
    : readingOf(e).replace(/^this is (?:a (?=DUI))?/, '');
}
/* What has to be true for a line to be the right one: “this is a second offense”, “this is a fourth or later offense after a conviction for homicide by vehicle while DUI”. */
export function readingOf(e) {
  const death = DEATH.exec(e.cite);
  if (death) return death[2] === 'i' ? 'there is no earlier DUI matter' : 'there is an earlier DUI matter';
  const r = readLine(e);
  return !r
    ? 'this is a DUI after diversion'
    : `this is a ${ORDINAL[r.n]}${r.more ? ' or later' : ''} offense${
        r.killed ? ' after a conviction for homicide by vehicle while DUI' : ''
      }`;
}
/* The lines that fit what was entered. */
function fitting(row, list) {
  const e = row.entry,
    death = DEATH.exec(e.cite);
  if (death) return list.filter(l => l.cite === `${death[1]}(${death[2] === 'i' ? 'ii' : 'i'})` && !l.removed);
  const own = readLine(e);
  if (!own) return [];
  const h = row.history || {},
    { offenseDate, sentencingDate } = row.facts,
    c = priorCount(h, offenseDate, sentencingDate),
    earlier = mattersOf(h).filter(x => x.what === '3735'),
    /* With no day for that conviction the line keeps what it says. Where its days cannot all be right, either reading can be the right one. */
    killed = earlier.some(x => x.convicted && offenseDate && x.convicted < offenseDate)
      ? [true]
      : earlier.some(x => x.wrong)
      ? [own.killed, !own.killed]
      : [!!earlier.length && own.killed];
  if (c.most === Infinity) return [];
  const numbers = Array.from({ length: c.most - c.least + 1 }, (_, i) => c.least + 1 + i);
  return [...new Set(killed.flatMap(k => numbers.map(n => lineFor(list, e, n, k))).filter(Boolean))];
}
/* How many other drives of the case could be the earlier offense. Only one with a lower number can: two lines for a second offense cannot each be the first one of the other. others: [{ nth, event }], the other DUI counts.
   Two counts with the same letter are one drive. Without letters nobody has said yet whether two counts for the same number are one drive under two subsections, as the totals take them (events.mjs), or two drives. least: as few drives as they can be. most: as many. */
function drivesBefore(row, others) {
  const { nth } = kindOf(row),
    own = eventOf(row),
    from = others.filter(o => !(own && o.event === own) && (nth && o.nth ? +o.nth < +nth : !!(own && o.event))),
    drives = [];
  for (const o of [...from.filter(o => o.event), ...from.filter(o => !o.event)]) {
    const same = drives.find(d => (o.event ? d.event === o.event : d.numbers.every(n => !n || !o.nth || n === o.nth)));
    if (same) same.numbers.push(o.nth);
    else drives.push({ event: o.event, numbers: [o.nth] });
  }
  return { least: drives.length, most: new Set(from.map((o, i) => o.event || i)).size };
}
/* The line is for a minor occupant, and the answer on the charge is that nobody in the car was under 18. The grade, the maximum, the jail term and a fine of the line all rest on that passenger. The boating lines have words of their own and ask no such question. */
const noChild = row => {
  const l = lineOf(row.entry);
  return l && l.child && (row.facts || {}).passenger === 'none'
    ? [
        {
          passenger: true,
          why: 'This line is for a DUI with a passenger under 18, and you answered that there was none.',
          cite: '75 Pa.C.S. §§ 3803(b)(5), 3804(c.1)',
          url: Limits.link('75', '3803'),
        },
      ]
    : [];
};
/* → null where the line and the entries can both be right. Otherwise { why, cite, url, lines }, lines: [{ entry, by }], by: 'entries' for a line that fits what was entered, 'line' for the chosen one, which always comes last.
   Another drive that fills the place of an earlier offense does not make up for a matter whose days cannot all be right. Where the line needs both, or may need both, it waits for those days.
   missing: the list has no line for the entries. It prints none for a fifth offense with a passenger under 18, or for a passenger beside an earlier § 3735 conviction.
   level: the alcohol level that was entered lies outside the line. No other line stands beside it then, because the entries do not say which level the record proves. passenger: the same for the answer that nobody was under 18. history: the earlier matters do not fit. days: what does not fit are the days of one of them among themselves, so the entries are wrong whichever line is right. */
export function misfitOf(row, list, others = []) {
  if (!row.entry || row.adjustments?.inchoate) return null;
  let notes = [
    ...matterNotes(row)
      .filter(n => n.misfit)
      .map(n => ({ ...n, ...n.misfit })),
    ...noChild(row),
  ];
  /* The level and the passenger are answers about this charge. No other drive changes them. */
  const own = n => !!(n.level || n.passenger),
    alone = notes.some(own),
    past = notes.filter(n => !own(n)),
    short = Math.max(0, ...past.map(n => n.short)),
    { least, most } = short && past.length < 2 ? drivesBefore(row, others) : { least: 0, most: 0 };
  if (short && most >= short)
    notes = notes.flatMap(n => (own(n) ? [n] : n.sound && least < n.sound.short ? [{ ...n, why: n.sound.why }] : []));
  if (!notes.length) return null;
  const all = alone ? [] : fitting(row, list),
    fits = all.filter(e => e.id !== row.entry.id),
    said = l => [...new Set(l.map(n => n.why))].join(' ');
  return {
    why: said(notes),
    /* The two parts of it: what the days of the earlier matters decide, and what no day changes. */
    past: said(notes.filter(n => !own(n))),
    mine: said(notes.filter(own)),
    cite: [...new Set(notes.map(n => n.cite))].join('; '),
    url: notes[0].url,
    lines: [...fits.map(entry => ({ entry, by: 'entries' })), { entry: row.entry, by: 'line' }],
    missing: !alone && !all.length && !!readLine(row.entry),
    level: notes.some(n => n.level),
    passenger: notes.some(n => n.passenger),
    history: notes.some(n => !own(n)),
    days: notes.some(n => n.days),
  };
}

/* ---- while the day of the offense is missing ---- */
/* The days on which an earlier matter can begin or cease to count: its own days, and the end of the ten years that run from each, with the few days there that 1 Pa.C.S. § 1908 may leave out (dui-priors.mjs). § 3802(h) reads them from its own first day on (afterDiversion). Between two of these days nothing changes, so one day speaks for all up to the next. */
const DAYS = ['offense', 'accepted', 'completed', 'convicted', 'sentenced'],
  around = d => {
    const ten = plusDays(`${+d.slice(0, 4) + 10}${d.slice(4, 7)}-01`, +d.slice(8) - 1),
      counts = t => tenYears(d, t) + withinTen(d, t),
      near = Array.from({ length: 16 }, (_, i) => plusDays(ten, i - 2));
    return [d, plusDays(d, 1), ...near.filter((t, i) => i && counts(t) !== counts(near[i - 1]))];
  },
  turns = (h, first, last) =>
    [
      first,
      ACT58,
      ...mattersOf(h)
        .flatMap(x => DAYS.map(k => x[k]).filter(isDay))
        .flatMap(around),
    ]
      .filter((d, i, l) => d >= first && d <= last && l.indexOf(d) === i)
      .sort();
/* Whether the line fits the entered matters, for every day that the offense can have from first to last. The answer for one day is the one that misfitOf() gives with that day entered. today: the day on which it is asked. end: the words for the last day, where a plea or a sentence sets it (currency.js, endWords).
   → null where nothing is entered that turns on the day. Otherwise { spans: [{ from, to }], misfit }, spans: the days on which the line fits. misfit: where there is no such day, what misfitOf() gives, with a reason that holds although no day is entered. never: these days, in words. */
export function fitDays(row, list, others, first, last, today, end) {
  if (!row.entry || !mattersOf(row.history).length) return null;
  const runs = [];
  for (const from of turns(row.history, first, last)) {
    const m = misfitOf({ ...row, facts: { ...row.facts, offenseDate: from } }, list, others),
      run = runs[runs.length - 1],
      /* The alcohol level and the passenger are the same on every day, so they are said once, after the days. */
      why = m && m.history ? m.past : '';
    if (run) run.to = plusDays(from, -1);
    if (run && run.why === why) run.all.push(m);
    else runs.push({ from, why, all: [m] });
  }
  runs[runs.length - 1].to = last;
  const spans = runs.filter(r => !r.why).map(({ from, to }) => ({ from, to }));
  return { spans, misfit: spans.length ? null : never(runs, today, end) };
}
/* One contradiction for all days. The reason of each run says which days it is for, where there is more than one. */
function never(runs, today, by) {
  const all = runs.flatMap(r => r.all),
    { from } = runs[0],
    { to } = runs[runs.length - 1],
    until = d => (d === today ? 'to today' : `through ${dayWords(d)}`),
    span = `from ${dayWords(from)} ${until(to)}`,
    /* The offense cannot come after its own plea or sentence either (currency.js). A line that has ended leaves later days, and they are only not its own. */
    end = span + (to === today ? '' : `, ${by ? by.last : 'the last day that the figures of this line are for'}`),
    way = to !== today && by ? by.way : '',
    fits = new Map(all.flatMap(m => m.lines.filter(l => l.by === 'entries').map(l => [l.entry.id, l]))),
    { mine } = all[0];
  return {
    ...all[0],
    why:
      (runs.length > 1
        ? `No day is entered for this offense, and this line fits on no day ${end}. ${runs
            .map(r => `From ${dayWords(r.from)} ${until(r.to)}: ${r.why}`)
            .join(' ')}${way}`
        : `${runs[0].why} No day is entered for this offense, but this is so on every day ${end}.${way}`) +
      (mine && ' ' + mine),
    cite: [...new Set(all.map(m => m.cite))].join('; '),
    lines: [...fits.values(), ...all[0].lines.filter(l => l.by === 'line')],
    missing: all.every(m => m.missing),
    days: all.some(m => m.days),
    never: span,
  };
}
