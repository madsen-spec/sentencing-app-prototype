/* A count whose line and whose entered history do not fit each other (engine/dui-lines.mjs). It has no figure anywhere until the lawyer settles which one is wrong, and nothing is changed for them.
   What does not turn on the number of the offense stays: every rule that both readings bring, and the figures of the other charges.
   Unlike a count that the day of the offense closes (currency.js), it has its law in this app. So the rules, the questions and the duties of the charge as filed are still there. */
import { misfitOf } from '../engine/dui-lines.mjs';
import { HELD } from '../engine/scenarios.mjs';
import { eventOf, kindOf, relation } from '../engine/same-event.mjs';
import { entry, specOf } from '../engine/index.mjs';
import plain from '../../content/plain.json';

const todo = none =>
  `Check the dates, any other drive, how each earlier case ended, §§ 3802(h) and 3735, and the order of sentencing. Then correct the entries or choose the line that fits.${
    none
      ? ' The Commission’s list has no line for what you entered, so if the entries are right this app cannot calculate the charge.'
      : ''
  }`;
/* Where the entered alcohol level lies outside the line, only the record can settle it. */
const LEVEL =
    'Check the record, the time of the test and the exception in § 3802(g). Then correct the level, choose the line that fits, or answer that the record supports this line.',
  YOUNG = 'Correct the answer about the passenger, or choose the line without a minor occupant.',
  /* How many of the three do not fit. */
  number = m => [m.history, m.level, m.passenger].filter(Boolean).length,
  /* What holds for each reason, and for more than one, is said once. */
  UNTIL = m =>
    `The charge as filed was not changed. No range, minimum, maximum or fine is shown for it until ${
      number(m) > 2
        ? 'all three are settled'
        : number(m) > 1
        ? 'both are settled'
        : m.history
        ? 'the two agree'
        : 'then'
    }.`;
/* On a page that lists what each reading would bring, right under the notice, it would not be true that no figure is shown. */
export const overReadings = (v, text) =>
  v.readings.length < 2
    ? text
    : text.replace(
        'No range, minimum, maximum or fine is shown for it until the two agree.',
        'No result stands for it until the two agree. What each reading would bring is listed below.',
      );
/* What stands in place of the figures of one count. drives: the other DUI counts of its side. never: no day is entered for the offense, and the line and the earlier matters fit each other on no day that it can have (engine/assumed.mjs). */
export function misfitBy(row, list, drives, never) {
  const now = misfitOf(row, list, drives),
    m = never && !(now && now.history) ? never : now;
  return (
    m && {
      closed: true,
      held: true,
      state: 'history',
      /* What does not fit: the earlier matters, the alcohol level, the passenger under 18, or more than one of them. */
      history: m.history,
      level: m.level,
      passenger: m.passenger,
      days: m.days,
      ...(m.never && { never: m.never }),
      stop: HELD,
      why: m.why,
      text: `Stop. ${m.why} ${[m.history && todo(m.missing), m.level && LEVEL, m.passenger && YOUNG, UNTIL(m)]
        .filter(Boolean)
        .join(' ')}`,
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
  if (x.facts && x.facts.bacLine) x.facts = { ...x.facts, bacLine: '' }; // that answer spoke of the other line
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
/* Why a count is held back: 'number' for the earlier matters, 'level' for the alcohol level, 'both' for these two, 'passenger' for the answer that nobody was under 18, or 'several' for that one with another. The client's words have the same names (content/plain.json, figures). */
export const heldBy = ({ row: { none } }) =>
  none.passenger
    ? none.history || none.level
      ? 'several'
      : 'passenger'
    : !none.history
    ? 'level'
    : none.level
    ? 'both'
    : 'number';
/* What a line does not match where both are open. */
export const NEITHER = 'neither the entered history nor the alcohol level entered';
/* Whether a held count surely adds no sentence: it merged, or it is part of a graver count from the same crash (twin). Without a conviction on a graver one it would have a sentence of its own, so the outcome of one of them has to be known. */
export const addsNone = (v, views) =>
  v.outcome === 'merged' ||
  (!!v.twin &&
    views.some(x => {
      const k = kindOf(x.row) || {};
      return (
        x.counted &&
        x.outcome !== 'unknown' &&
        k.whole &&
        k.kind === kindOf(v.row).kind &&
        relation(x.row, v.row) === 'same'
      );
    }));
const NAMED = {
    number: 'history',
    level: 'alcohol level',
    both: 'history and alcohol level',
    passenger: 'answer about a passenger',
    several: 'entries',
  },
  /* What the totals miss without the held counts. It is open whether one adds a sentence whose outcome, or the outcome of the count that it is part of, is not known, or that may come from the same event as a counted one (engine/events.mjs). */
  missing = (on, views) => {
    const adds = on.filter(v => !addsNone(v, views)),
      kept = views.filter(v => v.counted && !v.row.none),
      open = v =>
        v.outcome === 'unknown' ||
        !!v.twin ||
        (v.outcome !== 'own' &&
          !kindOf(v.row).whole &&
          kept.some(x => (kindOf(x.row) || {}).kind === kindOf(v.row).kind && relation(x.row, v.row) !== 'apart'));
    return adds.length && kept.length
      ? ` The totals leave ${on.length > 1 ? 'them' : 'it'} out, so they ${
          adds.every(open) ? 'may be' : 'are'
        } too low.`
      : '';
  };
/* The sentence for the whole case. client: what stands on the first page of the client's summary. */
export function misfitNote(views, name) {
  const on = views.filter(isHeld);
  if (!on.length) return null;
  const ids = on.map(v => v.id),
    many = on.length > 1,
    by = Object.keys(NAMED)
      .map(k => [k, on.filter(v => heldBy(v) === k).map(v => v.id)])
      .filter(([, l]) => l.length),
    /* Counts with different reasons share one sentence for the client. */
    say =
      plain.figures[
        by.length < 2 ? by[0][0] : by.some(([k]) => /^(?:passenger|several)$/.test(k)) ? 'several' : 'both'
      ];
  return {
    stop: true,
    key: true,
    closed: true,
    ...(on.some(v => v.row.none.history) && { settle: 'dui' }),
    text:
      views.length < 2
        ? on[0].row.none.text
        : `${cap(by.map(([k, l]) => `conflicting ${NAMED[k]} on ${name(l)}`).join(', and '))}. ${on
            .map(v => (many ? `${cap(name([v.id]))}: ` : '') + v.row.none.why)
            .join(' ')} ${on.some(v => v.row.none.passenger) ? YOUNG + ' ' : ''}No figure is available for ${
            many ? 'them' : 'it'
          } until you settle that.${missing(on, views)}`,
    /* Another charge can be without figures for a reason of its own, such as its day, and one that is part of another charge brings no number to the first page. Then there is none to warn of. */
    client: views.some(v => v.counted && !v.row.none) ? say.some.replace('{0}', name(ids)) : say.all,
    cite: [...new Set(on.flatMap(v => v.row.none.cite.split('; ')))].join('; '),
    url: on[0].row.none.url,
  };
}
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
/* “Second offense, if the line is right.” What is still missing can leave more than one line that fits the entries. */
export const readingName = (r, all) =>
  `${cap(r.only.replace(/^this is an? |^there is /, ''))}, ${
    r.by === 'line'
      ? 'if the line is right'
      : r.days
      ? 'possible once the days are corrected'
      : all.filter(x => x.by === 'entries').length > 1
      ? 'possible on the entries'
      : 'if the entries are right'
  }`;
