/* A count whose line and whose entered history do not fit each other (engine/dui-lines.mjs). It has no figure anywhere until the lawyer settles which one is wrong, and nothing is changed for them.
   What does not turn on the number of the offense stays: every rule that both readings bring, and the figures of the other charges.
   Unlike a count that the day of the offense closes (currency.js), it has its law in this app. So the rules, the questions and the duties of the charge as filed are still there. */
import { misfitOf } from '../engine/dui-lines.mjs';
import { HELD } from '../engine/scenarios.mjs';
import { eventOf, kindOf } from '../engine/same-event.mjs';
import { entry, specOf } from '../engine/index.mjs';
import plain from '../../content/plain.json';

const todo = none =>
  `Check the dates, any other drive, how each earlier case ended, §§ 3802(h) and 3735, and the order of sentencing. Then correct the entries or choose the line that fits.${
    none
      ? ' The Commission’s list has no line for what you entered, so if the entries are right this app cannot calculate the charge.'
      : ''
  } The charge as filed was not changed. No range, minimum, maximum or fine is shown for it until the two agree.`;
/* What stands in place of the figures of one count. drives: the other DUI counts of its side. */
export function misfitBy(row, list, drives) {
  const m = misfitOf(row, list, drives);
  return (
    m && {
      closed: true,
      held: true,
      state: 'history',
      stop: HELD,
      why: m.why,
      text: `Stop. ${m.why} ${todo(m.missing)}`,
      cite: m.cite,
      url: m.url,
      lines: m.lines.map(({ entry: e, by }) => ({ id: e.id, by })),
    }
  );
}
export const isHeld = v => !!(v.row.none && v.row.none.held);
/* The count x worked out for the line that fits the entered history. The charging document has not changed, so the count keeps the line it was filed under, and it keeps its facts. */
export function readAs(x, id) {
  const filed = (x.filed || x.spec).offense;
  x.spec = specOf(id);
  if (filed === id) delete x.filed;
  else x.filed = { offense: filed };
}
/* The DUI counts of one side: the number each line prints and the letter of its event. Another drive can be the earlier offense that a line asks for. */
export function drivesOf(counts) {
  return counts.flatMap(c => {
    const e = entry(c.spec.offense),
      row = { entry: e, facts: c.facts || {}, adjustments: {} };
    if (!e || !/^75 Pa\.C\.S\. § (?:3802|3735)/.test(e.cite) || row.facts.inchoate) return [];
    return [{ uid: c.uid, nth: kindOf(row).nth, event: eventOf(row) }];
  });
}
/* The sentence for the whole case. client: what stands on the first page of the client's summary. */
export function misfitNote(views, name) {
  const on = views.filter(isHeld);
  if (!on.length) return null;
  const ids = on.map(v => v.id),
    many = on.length > 1,
    alone = on.length === views.length,
    { cite, url } = on[0].row.none,
    say = plain.figures.number;
  return {
    stop: true,
    key: true,
    closed: true,
    settle: 'dui',
    text:
      views.length < 2
        ? on[0].row.none.text
        : `Conflicting history on ${name(ids)}. ${on
            .map(v => (many ? `${cap(name([v.id]))}: ` : '') + v.row.none.why)
            .join(' ')} No figure is available for ${many ? 'them' : 'it'} until you settle that.${
            alone ? '' : ` The totals leave ${many ? 'them' : 'it'} out, so they are too low.`
          }`,
    client: alone ? say.all : say.some.replace('{0}', name(ids)),
    cite,
    url,
  };
}
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
/* “Second offense, if the line is right.” What is still missing can leave more than one line that fits the entries. */
export const readingName = (r, all) =>
  `${cap(r.only.replace(/^this is an? |^there is /, ''))}, ${
    r.by === 'line'
      ? 'if the line is right'
      : all.filter(x => x.by === 'entries').length > 1
      ? 'possible on the entries'
      : 'if the entries are right'
  }`;
