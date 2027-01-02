/* The days that a change in the law asks for beside the ones every case has: another day for one offense among several, the day a program was accepted, and the day on which a mandated reporter had cause to suspect someone. */
import { useMemo, useState } from 'preact/hooks';
import { caseView, chargesOf, daysThatHold, nb, newUid, splitDesc, wordsOf } from '../model.js';
import { idsOf } from '../counts.js';
import { PLEA, PROGRAM, SUSPICION } from '../questions.js';
import { openDays } from '../paper.js';
import { dayCheck, inDoubt, resultDays } from '../currency.js';
import { entry } from '../../engine/index.mjs';
import { dayOf, dayWords, noDay } from '../../engine/calendar.mjs';
import { RESULT } from '../../engine/duties.mjs';
import { EVENTS } from '../duties.js';
import { Fold, Switch } from '../ui.jsx';
import { Question } from './Answers.jsx';
import { When } from './When.jsx';

const nameOf = c =>
    c.spec.offense === undefined
      ? 'Chosen by grade or score'
      : splitDesc(wordsOf(entry(c.spec.offense)))
          .filter(Boolean)
          .join(': '),
  sidesOf = c => [
    ['', c.charges],
    [' in the offer', c.offer || []],
  ];
/* Whether a day has to be checked: it does not fit another day of the case, a notice of the case names it, or it is none on the calendar. */
const toCheck = s => {
  const odd = inDoubt(s),
    named = caseView(s).notes.flatMap(n => (n.asks || []).map(x => x.kind + x.day));
  return e => !!e.at && (noDay(e.at) || odd(e) || named.includes(e.kind + dayOf(e.at)));
};
/* The same as saved, or with the dates that the form holds. Marking a charge further down makes no field come or go. */
export function useToCheck(c, next) {
  const saved = useMemo(() => toCheck(c), [c]),
    typed = useMemo(() => toCheck({ ...next, events: c.events }), [c, next]);
  return e => saved(e) || typed(e);
}
/* Asked only where a known change turns on it, or where it was entered before. The day of the plea hearing is asked with the plea, and stands here too where it has to be checked. */
const LATER = {
  hearing: PLEA.hearing,
  filing: { kind: 'date', label: 'Day of the filing' },
  program: PROGRAM,
  suspicion: SUSPICION,
};
export function LaterDays({ c, dates, wrong, onChange }) {
  const asked = useMemo(() => openDays(c, caseView(c)).map(k => k.event), [c]),
    /* A plea entered for the same day stands for the hearing. */
    hearing = [(c.dates || {}).hearing, dates.hearing].some(at =>
      ['hearing', 'conviction'].some(kind => wrong({ kind, at })),
    ),
    /* No form asks for the filing. An older case can hold a day for it that is none on the calendar. */
    filing = noDay((c.dates || {}).filing);
  return Object.entries(LATER)
    .filter(([k]) => (k === 'hearing' ? hearing : k === 'filing' ? filing : dates[k] || asked.includes(k)))
    .map(([k, q]) => <Question key={k} q={q} value={dates[k] || ''} onChange={t => onChange(k, t)} />);
}
/* { uid: day } of the charges that have a day of their own. */
export const ownDays = c =>
  Object.fromEntries(
    sidesOf(c)
      .flatMap(([, l]) => l)
      .map(x => [x.uid, (x.facts || {}).offenseDate || ''])
      .filter(([, d]) => d),
  );
export const putOwnDays = (c, days) =>
  sidesOf(c)
    .flatMap(([, l]) => l)
    .forEach(x => {
      if (x.uid in days) x.facts = { ...x.facts, offenseDate: days[x.uid] };
    });
/* next: the case with what the form holds, for the check of each day. */
export function OwnDays({ c, next, days, onChange }) {
  const n = Object.values(days).filter(Boolean).length,
    [open, setOpen] = useState(n > 0);
  if (c.charges.length + (c.offer || []).length < 2) return null;
  return (
    <section>
      <Fold
        level="h2"
        label="Another day for one charge"
        right={n > 0 && <span class="tally">{n}</span>}
        open={open}
        onFlip={() => setOpen(!open)}
      >
        <div class="group pad after">
          {sidesOf(c).flatMap(([side, l]) => {
            const ids = idsOf(l);
            return l.map((x, i) => (
              <Question
                q={{ kind: 'date', label: `Charge ${ids[i]}${side}`, why: nameOf(x) }}
                value={days[x.uid] || ''}
                note={dayCheck(days[x.uid], next, x.uid)}
                onChange={t => onChange(x.uid, t)}
              />
            ));
          })}
          <p class="foot">
            {nb(
              'Each offense goes by its own day. If the days cannot be determined, the later one decides which guidelines apply.',
            )}{' '}
            <cite>{nb('204 Pa. Code § 303a.2(a)(3)(iii)')}</cite>
          </p>
        </div>
      </Fold>
    </section>
  );
}

/* The charges that a plea or a sentence was for. The day of the plea hearing and the day of sentencing stand for the whole case, so a charge with a later offense date has no figure until somebody says that the day was for another one. The same is true of a charge without an offense date, where that day leaves none that fits. A plea after sentencing asks the same question. The answer is kept as the plea or the sentence itself, with its charges. */
const KEPT_AS = { conviction: 'plea or verdict', sentence: 'sentence' };
/* events: a copy that may be changed. was: the events the case holds already, which stay when the last charge is taken off again. */
export function nameCharges(events, { kind, day }, uids, was = []) {
  const same = events.filter(e => e.kind === kind && dayOf(e.at || '') === day);
  if (!same.length) return [...events, { id: newUid(), kind, at: day, counts: uids }];
  same.forEach(e => (e.counts = uids));
  return uids.length ? events : events.filter(e => !same.includes(e) || was.some(x => x.id === e.id));
}
/* The entries of a plea or a sentence whose day has to be checked, and every entry whose day is none on the calendar. They were made in the sheet of a notice, which goes when the answer behind it changes, so the day can be corrected here too. */
export function EntryDays({ c, next, wrong, onChange }) {
  const rows = (c.events || []).filter(e => (RESULT.includes(e.kind) || noDay(e.at)) && wrong(e)),
    typed = e => (next.events || []).find(x => x.id === e.id),
    /* Two entries of one kind are told apart by the charges that they name. */
    of = e => {
      const ids = sidesOf(c).flatMap(([, l]) => idsOf(l).filter((_, i) => (e.counts || []).includes(l[i].uid)));
      return ids.length ? ', ' + chargesOf([...new Set(ids)].sort((a, b) => a - b)) : '';
    };
  return rows.length ? (
    <div class="group pad after">
      {rows.map(e => (
        <When
          key={e.id}
          label={(EVENTS.find(([k]) => k === e.kind) || ['', 'An event'])[1] + of(typed(e) || e)}
          why="Entered with a notice, or for certain charges. If the day is wrong, correct it or clear it."
          value={(typed(e) || {}).at || ''}
          onChange={t => onChange(e, t)}
        />
      ))}
    </div>
  ) : null;
}
/* An entry without a day says nothing more, unless it keeps when a notice was given. */
export function putDay(events, e, at) {
  const told = [e.given, e.planned].some(l => Object.values(l || {}).some(Boolean));
  return !events.some(x => x.id === e.id)
    ? [...events, { ...e, at }]
    : at || told
    ? events.map(x => (x.id === e.id ? { ...x, at } : x))
    : events.filter(x => x.id !== e.id);
}
export function ResultDays({ c, next, onChange }) {
  const rows = resultDays(next, daysThatHold(next));
  if (!rows.length) return null;
  /* A charge has one number as filed and in the offer, so it stands here once. */
  const counts = new Map();
  sidesOf(c).forEach(([, l]) => {
    const ids = idsOf(l);
    l.forEach((x, i) => counts.set(ids[i], counts.get(ids[i]) || x));
  });
  return rows.map(x => {
    const title = `Which charges was ${x.what} on ${dayWords(x.day)} for?`;
    return (
      <div class="group pad after" role="group" aria-label={title} key={x.kind + x.day}>
        <div class="head">
          <b>{nb(title)}</b>
        </div>
        {[...counts].map(([n, charge]) => (
          <Switch
            label={`Charge ${n}`}
            why={nameOf(charge)}
            checked={x.marked.includes(n)}
            onChange={yes =>
              onChange(
                x,
                [...counts].filter(([m]) => (m === n ? yes : x.marked.includes(m))).map(([, y]) => y.uid),
              )
            }
          />
        ))}
        <p class="foot">
          {nb(
            `${
              x.dated
                ? 'An offense date in this case is after that day.'
                : x.late
                ? 'No charge is sentenced before its plea or verdict.'
                : 'A charge without an offense date has no figure if that day was for it.'
            } Until a charge is marked, ${
              x.passed ? 'the figures go by the later day.' : 'the day counts for every charge.'
            } For the marked charges it is saved as the day of the ${
              KEPT_AS[x.kind]
            }, so a notice that runs from it counts from that day.`,
          )}
        </p>
      </div>
    );
  });
}
