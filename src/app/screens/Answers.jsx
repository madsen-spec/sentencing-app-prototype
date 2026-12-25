import { ChevronRight, Plus } from 'lucide-preact';
import { edit, set, state as live, useDraft, useHeld, useStore } from '../store.js';
import { COUNT, DATES, DUI_ASKED, DUI_WHAT, DUI_WHY, EARLIER, HOW, UNKNOWN, YESNO } from '../questions.js';
import { asksOf, chargesOf, earlierKinds, earlierText, nb, questionsOf } from '../model.js';
import { idsOf } from '../counts.js';
import { isClosed } from '../currency.js';
import { DraftSheet, Segmented } from '../ui.jsx';
import { newUid } from '../model.js';
import { useStill } from './Facts.jsx';
import { OwnDays, ProgramDay, ownDays, putOwnDays } from './Days.jsx';

/* What may stand in a field for a number, and the keyboard that goes with it. Anything else is not taken. */
const TYPED = {
  age: { ok: /^\d{1,3}$/, mode: 'numeric', long: 3 },
  hours: { ok: /^\d{1,5}(?:\.\d{1,2})?$/, mode: 'decimal', long: 8 },
  money: { ok: /^\$?\d{1,3}(?:,?\d{3})*(?:\.\d{1,2})?$/, mode: 'decimal', long: 15 },
  level: { ok: /^0?\.\d{1,4}$/, mode: 'decimal', long: 7 },
  months: { ok: /^\d{1,3}(?:\.\d{1,2})?$/, mode: 'decimal', long: 6 },
};
/* One question. Not known is an answer of its own, and the first one every question has. */
export function Question({ q, value, onChange }) {
  const still = useStill(),
    head = (
      <span>
        <b>{q.label}</b>
        {(q.why || q.cite) && (
          <small>
            {q.why && nb(q.why)} {q.cite && <cite>{nb(q.cite)}</cite>}
          </small>
        )}
      </span>
    );
  if (q.kind === 'choice')
    return (
      <div class="switch-row stack ask-row">
        {head}
        {q.options.length > 3 || q.long ? (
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
  const typed = TYPED[q.kind];
  return (
    <label class="switch-row ask-row">
      {head}
      <input
        type={typed ? 'text' : 'date'}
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
}
/* On a charge: the facts that decide which rule reaches it. The answers belong to this charge alone. Earlier convictions and dates belong to the case, so they open a sheet that says so. */
export function LawFacts({ v, onChange, mine }) {
  const s = useStore(),
    asks = asksOf(v),
    [, setOpen] = useHeld('history', false),
    scored = questionsOf(v.row).map(q => q.id), // asked above, with the facts that change the score
    own = asks.filter(a => COUNT[a] && !scored.includes(a)),
    earlier = asks.filter(a => EARLIER[a]);
  if (!own.length && !earlier.length) return null;
  return (
    <section class="law-facts">
      <h2>Facts that decide the law</h2>
      <div class="group pad">
        {own.map(a => (
          <Question q={COUNT[a]} value={(v.charge.facts || {})[a] || ''} onChange={x => onChange({ [a]: x })} />
        ))}
        {earlier.map(k => (
          <button type="button" class="switch-row ask-row to" onClick={() => setOpen(true)}>
            <span>
              <b>{EARLIER[k].row || 'Earlier convictions: ' + EARLIER[k].label.toLowerCase()}</b>
              <small>{nb(earlierText(s.current, k))}</small>
            </span>
            <ChevronRight class="chev" size={18} aria-hidden="true" />
          </button>
        ))}
        <p class="foot">
          {own.length > 0 &&
            (!mine
              ? 'These answers are for this view only. '
              : own.some(a => COUNT[a].person)
              ? 'What you answer about the person counts for every drug charge in the case. The other answers are for this charge only. '
              : 'These answers are for this charge only. ')}
          {!isClosed(v) && 'A blank is not a no. Until a fact is known, every result it could bring is shown.'}
        </p>
      </div>
    </section>
  );
}
const LETTERS = ['A', 'B', 'C', 'D', 'E'];
/* The facts about the case that reach every charge, on both sides. Nothing changes until Save. */
export function HistorySheet({ onClose }) {
  const c = live.current,
    from = {
      dates: { offense: '', hearing: '', sentencing: '', ...c.dates },
      history: { ...blank(), ...c.history },
      own: ownDays(c),
    },
    [d, change] = useDraft('history-draft', from),
    kinds = earlierKinds({ ...c, history: d.history });
  const setH = fn => change(x => fn(x.history));
  return (
    <DraftSheet
      title="Dates and earlier convictions"
      sub={c.offer ? 'For every charge, as filed and in the offer.' : 'For every charge in the case.'}
      draft="history-draft"
      onClose={onClose}
      onSave={() =>
        edit(x => {
          x.dates = d.dates;
          x.history = d.history;
          putOwnDays(x, d.own || {});
        })
      }
    >
      <div class="group pad">
        {DATES.map(([k, label, why]) => (
          <Question
            q={{ kind: 'date', label, why }}
            value={d.dates[k]}
            onChange={t =>
              change(x => {
                x.dates[k] = t;
              })
            }
          />
        ))}
        <ProgramDay
          c={c}
          value={d.dates.program || ''}
          onChange={t =>
            change(x => {
              x.dates.program = t;
            })
          }
        />
      </div>
      <OwnDays
        c={c}
        days={d.own || {}}
        onChange={(uid, t) =>
          change(x => {
            x.own = { ...x.own, [uid]: t };
          })
        }
      />
      {kinds.map(k =>
        k === 'dui' ? <DuiMatters h={d.history} setH={setH} /> : <Earlier kind={k} h={d.history} setH={setH} />,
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
function Earlier({ kind, h, setH }) {
  const E = EARLIER[kind],
    list = h.list.filter(x => x.kind === kind),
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
    <section>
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
              {q(
                'Which criminal transaction did it come from?',
                [UNKNOWN, ...LETTERS.map(l => [l, 'Transaction ' + l])],
                x.event || '',
                t => put(x.id, { event: t }),
              )}
              {q('Does the person admit it?', YESNO, x.admitted || '', t => put(x.id, { admitted: t }))}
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
      {h[kind] !== 'none' && (
        <div class="group pad after">
          {q('Has the Commonwealth given notice?', YESNO, (h.notice || {})[kind] || '', t =>
            setH(y => {
              y.notice = { ...y.notice, [kind]: t };
            }),
          )}
          {q('What has the court ruled?', E.ruling, (h.ruling || {})[kind] || '', t =>
            setH(y => {
              y.ruling = { ...y.ruling, [kind]: t };
            }),
          )}
        </div>
      )}
    </section>
  );
}
/* Earlier DUI matters. Each statute asks its own question of the same case, so the day of acceptance, of completion, of conviction and of sentence are kept apart (src/engine/dui-priors.mjs). */
function DuiMatters({ h, setH }) {
  const list = h.list.filter(x => x.kind === 'dui'),
    put = (id, f) =>
      setH(x => {
        Object.assign(
          x.list.find(y => y.id === id),
          f,
        );
      });
  return (
    <section>
      <h2>
        {EARLIER.dui.label} <cite>{nb(EARLIER.dui.cite)}</cite>
      </h2>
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
  admitted: '',
});
/* The row that opens the sheet, with what has been entered. */
export const dayText = t =>
  new Date(t + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
export const historyLine = c => {
  const day = dayText,
    d = c.dates || {},
    l = [
      d.offense && 'Offense ' + day(d.offense),
      d.sentencing && 'Sentencing ' + day(d.sentencing),
      d.program && 'Accepted into a program ' + day(d.program),
      ownDayLine(c),
      ...earlierKinds(c).map(k => `${EARLIER[k].label}: ${earlierText(c, k).replace(/^./, x => x.toLowerCase())}`),
    ].filter(Boolean);
  return l.length ? l.join('. ') : 'Not entered. They can change the minimum and the maximum';
};
/* “Another day for charge 2.” */
const ownDayLine = c => {
  const ids = idsOf(c.charges).filter((_, i) => (c.charges[i].facts || {}).offenseDate);
  return ids.length && c.charges.length > 1 ? 'Another day for ' + chargesOf(ids) : '';
};
export const openHistory = () => set({ held: { ...live.held, history: true } });
