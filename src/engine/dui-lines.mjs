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
import { matterNotes } from './dui-after.mjs';
import { mattersOf, priorCount } from './dui-priors.mjs';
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
    /* With no day for that conviction the line keeps what it says. */
    killed =
      earlier.some(x => x.convicted && offenseDate && x.convicted < offenseDate) || (!!earlier.length && own.killed);
  if (c.most === Infinity) return [];
  const numbers = Array.from({ length: c.most - c.least + 1 }, (_, i) => c.least + 1 + i);
  return [...new Set(numbers.map(n => lineFor(list, e, n, killed)).filter(Boolean))];
}
/* How many other drives of the case could be the earlier offense. Only one with a lower number can: two lines for a second offense cannot each be the first one of the other. others: [{ nth, event }], the other DUI counts.
   Two lines for the same number without a letter are taken as one drive, as in the totals (events.mjs). */
function drivesBefore(row, others) {
  const { nth } = kindOf(row),
    own = eventOf(row),
    from = others
      .map((o, i) => ({ ...o, i }))
      .filter(o => !(own && o.event === own) && (nth && o.nth ? +o.nth < +nth : !!(own && o.event)));
  return new Set(from.map(o => o.event || o.i)).size;
}
/* → null where the line and the entries can both be right. Otherwise { why, cite, url, lines }, lines: [{ entry, by }], by: 'entries' for a line that fits what was entered, 'line' for the chosen one, which always comes last.
   missing: the list has no line for the entries. It prints none for a fifth offense with a passenger under 18, or for a passenger beside an earlier § 3735 conviction. */
export function misfitOf(row, list, others = []) {
  if (!row.entry || row.adjustments?.inchoate) return null;
  const notes = matterNotes(row).filter(n => n.misfit);
  if (!notes.length) return null;
  const short = Math.max(...notes.map(n => n.misfit.short));
  if (short && notes.length < 2 && drivesBefore(row, others) >= short) return null;
  const fits = fitting(row, list).filter(e => e.id !== row.entry.id),
    whys = notes.map(n => n.misfit.why);
  return {
    why: [...new Set(whys)].join(' '),
    cite: [...new Set(notes.map(n => n.cite))].join('; '),
    url: notes[0].url,
    lines: [...fits.map(entry => ({ entry, by: 'entries' })), { entry: row.entry, by: 'line' }],
    missing: !fits.length && !!readLine(row.entry),
  };
}
