import { useLayoutEffect, useMemo } from 'preact/hooks';
import { ChevronRight, Plus } from 'lucide-preact';
import { edit, set, state as live, useDraft, useHeld, useStore } from '../store.js';
import { COUNT, DATES, DUI_ASKED, DUI_WHAT, DUI_WHY, EARLIER, HOW, UNKNOWN, YESNO, wordedFor } from '../questions.js';
import { RECORDS } from '../paper.js';
import {
  asksOf,
  cap,
  carriersOf,
  chargesOf,
  conflictedCounts,
  earlierKinds,
  earlierText,
  misfitsOf,
  nb,
  newUid,
  questionsOf,
  raisedOpen,
  splitDesc,
  wordsOf,
} from '../model.js';
import { entry } from '../../engine/index.mjs';
import { admissionNotes, entered } from '../../engine/history.mjs';
import { dayWords, noDay } from '../../engine/calendar.mjs';
import { idsOf } from '../counts.js';
import { entriesOf } from '../choice.js';
import { crossedDays, dayCheck, lacksLaw } from '../currency.js';
import { isBlank } from '../draft.js';
import { Cite, DraftSheet, Fold, Segmented, Switch, someOf, useNoDay } from '../ui.jsx';
import { toAnswer, useStill } from './Facts.jsx';
import {
  EntryDays,
  LaterDays,
  OwnDays,
  ResultDays,
  nameCharges,
  ownDays,
  putDay,
  putOwnDays,
  useToCheck,
} from './Days.jsx';

/* What may stand in a field for a number, and the keyboard that goes with it. Anything else is not taken. */
const TYPED = {
  age: { ok: /^\d{1,3}$/, mode: 'numeric', long: 3 },
  hours: { ok: /^\d{1,5}(?:\.\d{1,2})?$/, mode: 'decimal', long: 8 },
  money: { ok: /^\$?\d{1,3}(?:,?\d{3})*(?:\.\d{1,2})?$/, mode: 'decimal', long: 15 },
  level: { ok: /^0?\.\d{1,4}$/, mode: 'decimal', long: 7 },
  months: { ok: /^\d{1,3}(?:\.\d{1,2})?$/, mode: 'decimal', long: 6 },
};
/* One question. Not known is an answer of its own, and the first one every question has. q.ask: its name on the page, for a link that leads to it (toAnswer). note: what has to be said about the day that was entered (dayCheck in currency.js). */
export function Question({ q, value, onChange, note }) {
  const still = useStill(),
    noDayYet = useNoDay(),
    head = (
      <span>
        <b>{q.label}</b>
        {!q.brief && (q.why || q.cite) && (
          <small>
            {q.why && nb(q.why)} {q.cite && <cite>{nb(q.cite)}</cite>}
          </small>
        )}
      </span>
    );
  if (q.kind === 'choice')
    return (
      <div class={'switch-row ask-row ' + (q.brief ? 'brief' : 'stack')} data-ask={q.ask}>
        {head}
        {q.brief || q.options.length > 3 || q.long ? (
          <select
            aria-label={q.label}
            value={value}
            onChange={e => {
              still(e.currentTarget);
              onChange(e.currentTarget.value);
            }}
          >
            {q.options.map(([k, words]) => (
              <option value={k}>{words}</option>
            ))}
          </select>
        ) : (
          <Segmented
            label={q.label}
            value={value}
            options={q.options}
            onChange={(x, el) => {
              still(el);
              onChange(x);
            }}
          />
        )}
      </div>
    );
  const typed = TYPED[q.kind],
    field = (
      <label class="switch-row ask-row" data-ask={q.ask}>
        {head}
        <input
          type={typed ? 'text' : 'date'}
          {...(typed ? {} : noDayYet.look)}
          inputmode={typed ? typed.mode : undefined}
          maxLength={typed ? typed.long : undefined}
          placeholder={typed ? 'Not known' : undefined}
          autocomplete="off"
          value={value}
          onChange={e => {
            const t = e.currentTarget.value.trim().replace(/\s*%$/, '');
            if (typed && t && !typed.ok.test(t)) {
              e.currentTarget.value = value;
              return;
            }
            still(e.currentTarget);
            onChange(t);
          }}
        />
      </label>
    );
  return typed ? (
    field
  ) : (
    <>
      {field}
      {noDayYet.said}
      <OddDay value={value} onClear={() => onChange('')} />
      {note && (
        <p class="when-odd" role="status">
          {nb(note.text)}
        </p>
      )}
    </>
  );
}
/* On a charge: the facts that decide which rule reaches it. The answers belong to this charge alone. Earlier convictions and dates belong to the case, so they open a sheet that says so. */
export function LawFacts({ v, onChange, mine, open, onFlip }) {
  const s = useStore(),
    facts = v.charge.facts || {},
    /* A day that is none on the calendar can be corrected here, also where nothing asks for it any more. */
    odd = Object.keys(facts).filter(k => COUNT[k] && COUNT[k].kind === 'date' && noDay(facts[k])),
    asks = [...new Set([...asksOf(v), ...odd])],
    [, setOpen] = useHeld('history', false),
    scored = questionsOf(v.row).map(q => q.id), // asked above, with the facts that change the score
    own = asks.filter(a => COUNT[a] && !scored.includes(a)),
    earlier = asks.filter(a => EARLIER[a]);
  if (!own.length && !earlier.length) return null;
  const names = [...own.map(a => COUNT[a].label), ...earlier.map(k => EARLIER[k].row || EARLIER[k].label)];
  return (
    <section class="subject law-facts" data-part="law">
      <Fold level="h2" label="Facts that decide the law" sub={nb(someOf(names, 2, '; '))} open={open} onFlip={onFlip}>
        <div class="group pad">
          {own.map(a => (
            <Question
              q={{ ...wordedFor(COUNT[a], raisedOpen(v)), ask: a }}
              value={(v.charge.facts || {})[a] || ''}
              note={a === 'offenseDate' && dayCheck((v.charge.facts || {})[a], s.current, v.uid || '')}
              onChange={x => onChange({ [a]: x })}
            />
          ))}
          {earlier.map(k => (
            <button type="button" class="switch-row ask-row to" onClick={() => setOpen(k)}>
              <span>
                <b>{EARLIER[k].row || 'Earlier convictions: ' + EARLIER[k].label.toLowerCase()}</b>
                {/* Of two versions that wait for a choice neither is named (choice.js). */}
                <small>
                  {nb(cap(entriesOf(s.current, 'law-' + k, c => [[k, earlierText(c, k), 'history']])[0][1]))}
                </small>
              </span>
              <ChevronRight class="chev" size={18} aria-hidden="true" />
            </button>
          ))}
          <p class="foot">
            {own.length > 0 &&
              (!mine
                ? `These answers go with the charge when you add it. ${
                    own.some(a => a.startsWith('out')) ? 'An answer about the score stays only with that score. ' : ''
                  }`
                : own.some(a => COUNT[a].person)
                ? 'What you answer about the person counts for every drug charge in the case. The other answers are for this charge only. '
                : 'These answers are for this charge only. ')}
            {!lacksLaw(v) && 'A blank is not a no. Until a fact is known, every result it could bring is shown.'}
          </p>
        </div>
      </Fold>
    </section>
  );
}
const LETTERS = ['A', 'B', 'C', 'D', 'E'];
/* “Yes” opens an empty record by itself, and that stands for an earlier matter nobody has described yet. Once the answer is taken back it says nothing. */
const known = d => ({
  ...d,
  history: { ...d.history, list: d.history.list.filter(x => d.history[x.kind] === 'some' || !isBlank(x)) },
});
/* The facts about the case that reach every charge, on both sides. Nothing changes until Save.
   From the page of a charge that is only looked up, also: the kinds of earlier conviction that matter to that charge, which no charge of the case may need. at: the kind that the sheet was opened for. */
export function HistorySheet({ onClose, also = [], at }) {
  const c = live.current,
    from = {
      dates: { offense: '', hearing: '', sentencing: '', ...c.dates },
      history: { ...blank(), ...c.history },
      own: ownDays(c),
      events: c.events || [],
    },
    [d, change] = useDraft('history-draft', from),
    asked = earlierKinds({ ...c, history: d.history }),
    /* A saved ruling is always in sight, also where no charge is left that it could reach. */
    kinds = ['violent', 'sexual', 'dui'].filter(
      k => asked.includes(k) || also.includes(k) || (d.history.ruling || {})[k],
    ),
    /* The case as it would stand once this is saved. The form says what does not fit before that. */
    next = useMemo(() => {
      const x = JSON.parse(JSON.stringify(c));
      x.dates = d.dates;
      x.history = d.history;
      x.events = d.events || [];
      putOwnDays(x, d.own || {});
      return x;
    }, [c, d]),
    wrong = useToCheck(c, next);
  const setH = fn => change(x => fn(x.history));
  useLayoutEffect(() => toAnswer(at, '.sheet'), []);
  return (
    <DraftSheet
      title="Dates and earlier convictions"
      sub={`For every charge${c.offer ? ', as filed and in the offer' : ' in the case'}${
        also.length ? ', and for the charge on the screen' : ''
      }.`}
      draft="history-draft"
      as={known}
      onClose={onClose}
      onSave={() =>
        edit(x => {
          x.dates = d.dates;
          x.history = d.history;
          if (JSON.stringify(d.events) !== JSON.stringify(from.events)) x.events = d.events;
          putOwnDays(x, d.own || {});
        })
      }
    >
      <div class="group pad">
        {DATES.map(([k, label, why]) => (
          <Question
            q={{ kind: 'date', label, why }}
            value={d.dates[k]}
            note={k === 'offense' && dayCheck(d.dates[k], next)}
            onChange={t =>
              change(x => {
                x.dates[k] = t;
              })
            }
          />
        ))}
        <LaterDays
          c={c}
          dates={d.dates}
          wrong={wrong}
          onChange={(k, t) =>
            change(x => {
              x.dates[k] = t;
            })
          }
        />
      </div>
      <OwnDays
        c={c}
        next={next}
        days={d.own || {}}
        onChange={(uid, t) =>
          change(x => {
            x.own = { ...x.own, [uid]: t };
          })
        }
      />
      <EntryDays
        c={c}
        next={next}
        wrong={wrong}
        onChange={(e, t) =>
          change(x => {
            x.events = putDay(x.events, e, t);
          })
        }
      />
      <ResultDays
        c={c}
        next={next}
        onChange={(day, uids) =>
          change(x => {
            x.events = nameCharges(x.events, day, uids, from.events);
          })
        }
      />
      {kinds.map(k =>
        k === 'dui' ? (
          <DuiMatters h={d.history} setH={setH} next={next} />
        ) : (
          <Earlier kind={k} h={d.history} setH={setH} next={next} looked={also.includes(k)} />
        ),
      )}
      {!kinds.length && (
        <p class="foot top">
          No charge in this case needs an answer here about earlier convictions or DUI matters. If one is added, it is
          asked here.
        </p>
      )}
      <p class="foot top">
        The prior record score is worked out by other rules. It does not show whether an earlier conviction counts here.
        What you enter is not proof and not an admission.
      </p>
    </DraftSheet>
  );
}
const blank = () => ({ violent: '', sexual: '', dui: '', older: '', list: [], notice: {}, ruling: {} });
const COUNTED = { one: 'one earlier conviction', two: 'two or more earlier convictions' };
/* A ruling and an answer that do not fit each other. Either can be the wrong one, so nothing is cleared here, and nothing is worked out from them until one is changed. */
const Conflict = ({ ruled, none, at }) => (
  <p class="notice stop after" role="status">
    {nb(
      `The saved ruling and the answers do not fit. The ruling counts ${COUNTED[ruled]}, and ${
        none ? 'the answer above is “No.”' : 'the convictions entered above do not allow that many.'
      } Nothing was removed. Change whichever is wrong. Until then no repeat-offender result is shown for ${chargesOf(
        at,
      )}.`,
    )}
  </p>
);
/* The counts a ruling was made on. A ruling on one offense does not decide another, so with several it is asked. */
function Covers({ kind, counts, covers, setH }) {
  return (
    <div class="group pad after" role="group" aria-label="Which charges does the ruling cover?">
      <div class="head">
        <b>Which charges does the ruling cover?</b>
      </div>
      {counts.map(({ n, on, charge }) => (
        <Switch
          label={`Charge ${n}`}
          why={splitDesc(wordsOf(entry(charge.spec.offense)))
            .filter(Boolean)
            .join(': ')}
          checked={on.some(c => covers.includes(c.uid))}
          onChange={yes =>
            setH(y => {
              const rest = covers.filter(uid => !on.some(c => c.uid === uid));
              y.covers = { ...y.covers, [kind]: yes ? [...rest, charge.uid] : rest };
            })
          }
        />
      ))}
      <p class="foot">
        A ruling on one offense does not decide another. Until a charge is marked, each one goes by the convictions and
        dates entered.
      </p>
    </div>
  );
}
/* looked: the charge on the screen, which is not in the case yet, asks this. */
function Earlier({ kind, h, setH, next, looked }) {
  const E = EARLIER[kind],
    list = h.list.filter(x => x.kind === kind),
    ruled = (h.ruling || {})[kind] || '',
    counts = carriersOf(next, kind),
    covers = (h.covers || {})[kind] || [],
    /* The count that the ruling was made on is no longer in the case. */
    lost = covers.length > 0 && !counts.some(x => x.on.some(c => covers.includes(c.uid))),
    against = ruled ? conflictedCounts(next, kind) : [],
    /* A notice and a ruling belong to a charge of the case (rulingsOf, model.js), so there has to be one first. */
    later = looked && !counts.length && !ruled,
    offense = (next.dates || {}).offense || '',
    /* What an answer on an admission leaves to be proved, right under the question. */
    left = admissionNotes(h, kind, offense, true),
    /* Whether the number of convictions that count turns on a dispute, on the day of any charge that could carry the result. A ruling ends it. */
    days = ruled ? [] : [...new Set(counts.flatMap(x => x.on.map(c => (c.facts || {}).offenseDate || offense)))],
    turns = days.some(day => entered(h, kind, day).dispute),
    q = (label, options, value, onChange) => (
      <Question q={{ kind: 'choice', label, options }} value={value} onChange={onChange} />
    ),
    put = (id, f) =>
      setH(x => {
        Object.assign(
          x.list.find(y => y.id === id),
          f,
        );
      });
  return (
    <section data-ask={kind}>
      <h2>
        {E.label} <cite>{nb(E.cite)}</cite>
      </h2>
      <div class="group pad">
        {q(
          `Any earlier conviction for ${/^[aeiou]/.test(E.what) ? 'an' : 'a'} ${E.what}, or an equivalent crime?`,
          [['some', 'Yes'], ['none', 'No'], UNKNOWN],
          h[kind],
          x =>
            setH(y => {
              y[kind] = x;
              if (x === 'some' && !y.list.some(z => z.kind === kind)) y.list.push(one(kind));
            }),
        )}
      </div>
      {h[kind] === 'some' && (
        <>
          {list.map((x, i) => (
            <div class="group pad after">
              <div class="head">
                <b>Earlier conviction {i + 1}</b>
                <button
                  type="button"
                  class="link"
                  onClick={() =>
                    setH(y => {
                      y.list = y.list.filter(z => z.id !== x.id);
                    })
                  }
                >
                  Remove
                </button>
              </div>
              {q('What did the earlier case end in?', HOW, x.how || '', t => put(x.id, { how: t }))}
              {q(E.listed, YESNO, x.listed, t => put(x.id, { listed: t }))}
              {[
                ['offense', 'Day that offense was committed'],
                ['convicted', 'Day of conviction'],
                ...(x.how === 'merged' ? [] : [['sentenced', 'Day of sentence']]),
              ].map(([k, label]) => (
                <Question q={{ kind: 'date', label }} value={x[k] || ''} onChange={t => put(x.id, { [k]: t })} />
              ))}
              {x.how !== 'merged' && (kind === 'violent' || list.length > 1) && (
                <>
                  {q('Was the person confined on that sentence?', YESNO, x.confined || '', t =>
                    put(x.id, { confined: t, ...(t !== 'yes' && { released: '' }) }),
                  )}
                  {x.confined === 'yes' && (
                    <Question
                      q={{ kind: 'date', label: 'Day of release' }}
                      value={x.released || ''}
                      onChange={t => put(x.id, { released: t })}
                    />
                  )}
                </>
              )}
              {kind === 'violent' &&
                list.length > 1 &&
                q('Was it sentenced as a second strike, under § 9714(a)(1)?', YESNO, x.strike || '', t =>
                  put(x.id, { strike: t }),
                )}
              {list.length > 1 &&
                q('Is it disputed whether this was a separate criminal transaction?', YESNO, x.disputed || '', t =>
                  put(x.id, { disputed: t }),
                )}
              {list.length > 1 && x.disputed === 'yes' && days.length > 0 && (
                <p class="foot" role="status">
                  {turns
                    ? 'The number of earlier convictions that count turns on this. No repeat-offender figure is shown until the court decides.'
                    : 'The number of earlier convictions that count is the same either way. Nothing is held back for this.'}
                </p>
              )}
              {q(
                'Which criminal transaction did it come from?',
                [UNKNOWN, ...LETTERS.map(l => [l, 'Transaction ' + l])],
                x.event || '',
                t => put(x.id, { event: t }),
              )}
              {q('Does the person admit it?', YESNO, x.admitted || '', t => put(x.id, { admitted: t }))}
              <CrossedDays id={x.id} next={next} />
              {left
                .filter(n => n.ids.includes(x.id))
                .map(n => (
                  <p class="foot" role="status">
                    {nb(n.own)} <Cite cite={n.cite} />
                  </p>
                ))}
            </div>
          ))}
          <button
            type="button"
            class="btn quiet full"
            onClick={() =>
              setH(y => {
                y.list.push(one(kind));
              })
            }
          >
            <Plus size={18} aria-hidden="true" /> Add another
          </button>
          <p class="foot">
            Convictions with the same letter came from one criminal transaction. Two docket numbers do not make two
            transactions.
          </p>
        </>
      )}
      {kind === 'sexual' && (
        <div class="group pad after">
          <Question
            q={{
              kind: 'choice',
              label: 'Any earlier conviction covered by the older registration law?',
              why: 'For an offense before December 20, 2012. It has its own list, 42 Pa.C.S. § 9799.55, and it can turn a Tier I or II offense into Tier III.',
              options: [['some', 'Yes'], ['none', 'No'], UNKNOWN],
            }}
            value={h.older || ''}
            onChange={x =>
              setH(y => {
                y.older = x;
              })
            }
          />
        </div>
      )}
      {against.length > 0 && <Conflict ruled={ruled} none={h[kind] === 'none'} at={against} />}
      {later && h[kind] !== 'none' && <p class="foot">A notice or a ruling is entered after the charge is added.</p>}
      {/* The ruling stays here whatever is answered above it. */}
      {(h[kind] !== 'none' || ruled) && !later && (
        <div class="group pad after">
          {q('Has the Commonwealth given notice?', YESNO, (h.notice || {})[kind] || '', t =>
            setH(y => {
              y.notice = { ...y.notice, [kind]: t };
            }),
          )}
          {q('What has the court ruled?', E.ruling, ruled, t =>
            setH(y => {
              y.ruling = { ...y.ruling, [kind]: t };
              /* A ruling is kept with the count it was made on, so it never passes to one that is added later. */
              y.covers = { ...y.covers, [kind]: !t ? [] : counts.length === 1 ? [counts[0].uid] : covers };
            }),
          )}
        </div>
      )}
      {ruled && !counts.length && (
        <p class="foot">No charge in this case can carry this result now, so the ruling changes no figure.</p>
      )}
      {ruled && (counts.length > 1 || (lost && counts.length > 0)) && (
        <Covers kind={kind} counts={counts} covers={covers} setH={setH} />
      )}
    </section>
  );
}
/* Earlier DUI matters. Each statute asks its own question of the same case, so the day of acceptance, of completion, of conviction and of sentence are kept apart (src/engine/dui-priors.mjs). */
function DuiMatters({ h, setH, next }) {
  const list = h.list.filter(x => x.kind === 'dui'),
    against = misfitsOf(next),
    put = (id, f) =>
      setH(x => {
        Object.assign(
          x.list.find(y => y.id === id),
          f,
        );
      });
  return (
    <section data-ask="dui">
      <h2>
        {EARLIER.dui.label} <cite>{nb(EARLIER.dui.cite)}</cite>
      </h2>
      <p class="foot top">{RECORDS}</p>
      <div class="group pad">
        <Question
          q={{
            kind: 'choice',
            label: 'Any earlier DUI conviction, juvenile adjudication, ARD or test refusal?',
            options: [['some', 'Yes'], ['none', 'No'], UNKNOWN],
          }}
          value={h.dui || ''}
          onChange={x =>
            setH(y => {
              y.dui = x;
              if (x === 'some' && !y.list.some(z => z.kind === 'dui')) y.list.push(matter());
            })
          }
        />
      </div>
      {h.dui === 'some' && (
        <>
          {list.map((x, i) => (
            <div class="group pad after">
              <div class="head">
                <b>Earlier matter {i + 1}</b>
                <button
                  type="button"
                  class="link"
                  onClick={() =>
                    setH(y => {
                      y.list = y.list.filter(z => z.id !== x.id);
                    })
                  }
                >
                  Remove
                </button>
              </div>
              <Question
                q={{ kind: 'choice', label: 'What was it?', why: DUI_WHY, options: DUI_WHAT }}
                value={x.what || ''}
                onChange={t => put(x.id, { what: t })}
              />
              {DUI_ASKED.filter(a => a.of.includes(x.what)).map(a => (
                <Question
                  q={{ kind: a.options ? 'choice' : 'date', ...a }}
                  value={x[a.id] || ''}
                  onChange={t => put(x.id, { [a.id]: t })}
                />
              ))}
              <CrossedDays id={x.id} next={next} />
            </div>
          ))}
          <button
            type="button"
            class="btn quiet full"
            onClick={() =>
              setH(y => {
                y.list.push(matter());
              })
            }
          >
            <Plus size={18} aria-hidden="true" /> Add another
          </button>
          <p class="foot">
            An ARD alone is not a prior offense at sentencing. It can still bar a new ARD, count against a commercial
            license and support a charge of DUI after diversion.
          </p>
        </>
      )}
      {against.map(({ why, ids }) => (
        <p class="notice stop after" role="status">
          {nb(
            `${why} Nothing was changed. Earlier matters are corrected here. The line and its other answers are on the charge page. Until they agree, no figure is shown for ${chargesOf(
              ids,
            )}.`,
          )}
        </p>
      ))}
    </section>
  );
}
const matter = () => ({
  id: newUid(),
  kind: 'dui',
  what: '',
  state: '',
  offense: '',
  accepted: '',
  completed: '',
  convicted: '',
  sentenced: '',
  lowest: '',
  commercial: '',
  seen: '',
});
const one = kind => ({
  id: newUid(),
  kind,
  how: '',
  listed: '',
  offense: '',
  convicted: '',
  sentenced: '',
  confined: '',
  released: '',
  strike: '',
  event: '',
  disputed: '',
  admitted: '',
});
/* The row that opens the sheet, with what has been entered. */
export const dayText = t =>
  noDay(t)
    ? dayWords(t)
    : new Date(t + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
/* Under a date field. A saved or copied case can hold an entry that is no day, such as February 30, and the field itself then looks empty. The entry is shown as it was made, and nothing else is put in its place. */
export const OddDay = ({ value, onClear }) =>
  noDay(value) ? (
    <p class="when-odd" role="status">
      {nb(`The entry “${value}” is not a day on the calendar. Check the original document, then enter the day.`)}{' '}
      <button type="button" class="link" onClick={onClear}>
        Clear the entry
      </button>
    </p>
  ) : null;
/* Under the entries of one earlier matter whose days do not fit each other. Each of them is a real day, so its own field says nothing. Nothing is changed for anyone. */
const CrossedDays = ({ id, next }) =>
  crossedDays(next)
    .filter(x => x.id === id)
    .map(({ text }) => (
      <p class="when-odd" role="status">
        {nb(
          `These days cannot all be right: ${text}. They count as not entered until they are corrected from the original document.`,
        )}
      </p>
    ));
export const historyLine = c => {
  /* Two entries wait for a choice (choice.js), so neither is named as the one. A remark that only one of them brings goes with it. */
  const l = entriesOf(c, 'history', historyIn)
    .filter(([, words]) => words)
    .map(([name, words, waits]) => (waits ? `${name}: ${words}` : words));
  return l.length ? l.join('. ') : 'Not entered. They can change the minimum and the maximum';
};
/* Each entry of that row by its name, with the words that stand for it and its place in the case. */
const historyIn = c => {
  const on = (name, k) => [name, (c.dates || {})[k] ? `${name} ${dayText(c.dates[k])}` : '', 'dates/' + k];
  return [
    on('Offense', 'offense'),
    on('Sentencing', 'sentencing'),
    on('Accepted into a program', 'program'),
    ['Another day for a charge', ownDayLine(c), 'charges'],
    ...earlierKinds(c).map(k => [
      EARLIER[k].label,
      `${EARLIER[k].label}: ${earlierText(c, k).replace(/^./, x => x.toLowerCase())}`,
      'history',
    ]),
  ];
};
/* “Another day for charge 2.” */
const ownDayLine = c => {
  const ids = idsOf(c.charges).filter((_, i) => (c.charges[i].facts || {}).offenseDate);
  return ids.length && c.charges.length > 1 ? 'Another day for ' + chargesOf(ids) : '';
};
/* Under a notice about a ruling and an answer that do not fit, or about a DUI line and the entered matters, or about days that do not fit each other: the way to the form that settles it. From Court view and from the totals it opens on the Case page. */
const REVIEW = {
  history: 'Review earlier convictions',
  dui: 'Review earlier DUI matters',
  days: 'Review the dates',
};
export const ReviewHistory = ({ n, open = () => set({ court: false, tab: 'case', held: { case: 'history' } }) }) =>
  REVIEW[n.settle] ? (
    <button type="button" class="link" onClick={open}>
      {REVIEW[n.settle]}
    </button>
  ) : null;
