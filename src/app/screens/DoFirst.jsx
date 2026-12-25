import { useEffect, useState } from 'preact/hooks';
import { ChevronDown, ChevronRight, Clock, MessageCircleQuestionMark } from 'lucide-preact';
import { edit, state as live, useDraft, useHeld } from '../store.js';
import { cap, hitsOf, nb, newUid } from '../model.js';
import { DUTIES, EVENTS, dutyView } from '../duties.js';
import { idsOf } from '../counts.js';
import { dated } from '../risks.js';
import { OPENING, RESULT } from '../../engine/duties.mjs';
import { isLater } from '../../engine/risks.mjs';
import { Cite, DraftSheet } from '../ui.jsx';
import { ruleStatus } from '../approval.js';
import { tap } from '../platform.js';
import { useResult } from '../voice.jsx';
import { YESNO } from '../questions.js';
import { About } from './About.jsx';
import { Question } from './Answers.jsx';
import { FACTS, RiskSheet } from './Risks.jsx';
import { When } from './When.jsx';

/* A page that shows a deadline is drawn again every half minute, so the time left stays true. */
export function useMinute() {
  const [, set] = useState(0);
  useEffect(() => {
    const t = setInterval(() => set(n => n + 1), 3e4);
    return () => clearInterval(t);
  }, []);
}
/* The word beside each notice, and its tone. The tone is never the only sign. */
const TAG = {
  overdue: ['Overdue', 'yes'],
  due: ['Due', 'yes'],
  open: ['Check today', 'yes'],
  counsel: ['Counsel decides', 'review'],
  ask: ['Ask now', 'review'],
  check: ['Check the hour', 'depends'],
  ahead: ['Later', 'none'],
  late: ['Given late', 'depends'],
  given: ['Given', 'none'],
  force: ['In force', 'yes'],
  plea: ['Before the plea', 'depends'],
  local: ['Local rule', 'review'],
  over: ['Ended', 'none'],
};
/* A step that is taken, not a notice that is given. */
const STEP = { late: 'Done late', given: 'Done', check: 'Check the hour' },
  tagOf = d => (d.own && STEP[d.status]) || TAG[d.status][0];
/* What a row opens. A question about the person opens the private questions, at the one that was asked. Who the victim of a charge was is asked in the row's own sheet. tools/words.mjs opens each row the same way. */
export const opens = d =>
  d.area === 'children'
    ? d.status === 'ask'
      ? 'about'
      : d.rule
    : d.status === 'ask' && d.rule !== 'gun-domestic'
    ? 'about:' + FACTS[d.area]
    : 'risk:' + d.key;
/* A long list keeps what is due, open or unasked in sight. The rest goes behind one row that names it. */
const MANY = 6;
/* What has a deadline, or has to be asked before one can be known. It stands before everything a conviction could bring. v: { duties, unasked } */
export function DoFirst({ v, id, brief }) {
  const [open, setOpen] = useHeld(id, null),
    [more, setMore] = useHeld(id + '-more', false),
    rows = brief ? v.duties.filter(d => d.now) : v.duties,
    later = rows.filter(isLater),
    rest = rows.length > MANY && later.length > 1 ? later : [],
    asks = v.unasked,
    close = () => setOpen(null);
  if (!rows.length && !asks.length) return null;
  const row = d => (
    <button
      type="button"
      class={'row due ' + TAG[d.status][1]}
      data-id={'duty-' + d.rule}
      key={d.key}
      onClick={() => setOpen(opens(d))}
    >
      <span class="ri">
        {d.status === 'ask' ? (
          <MessageCircleQuestionMark size={20} strokeWidth={1.75} aria-hidden="true" />
        ) : (
          <Clock size={20} strokeWidth={1.75} aria-hidden="true" />
        )}
      </span>
      <span class="rt">
        <span class="rl">
          <b>{nb(d.title)}</b>
          <span class={'pill ' + TAG[d.status][1]}>{tagOf(d)}</span>
        </span>
        <em>{dated(d.when)}</em>
        {!brief && d.because && <small>{nb(cap(d.because))}</small>}
      </span>
      <ChevronRight class="chev" size={18} aria-hidden="true" />
    </button>
  );
  return (
    <section class="first">
      <h2>Do first</h2>
      <div class="group">
        {rows.filter(d => !rest.includes(d)).map(row)}
        {rest.length > 0 && (
          <button
            type="button"
            class="row due more-due"
            data-id="more-due"
            aria-expanded={more}
            onClick={() => setMore(!more)}
          >
            <span class="ri">
              <Clock size={20} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span class="rt">
              <span class="rl">
                <b>In force, and for later</b>
                <span class="tally">{rest.length}</span>
              </span>
              {!more && <small>{nb(rest.map(d => d.title).join('. ') + '.')}</small>}
            </span>
            <ChevronDown class="chev" size={18} aria-hidden="true" />
          </button>
        )}
        {more && rest.map(row)}
        {asks.length > 0 && (
          <button type="button" class="row due" data-id="asks" onClick={() => setOpen('about')}>
            <span class="ri">
              <MessageCircleQuestionMark size={20} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span class="rt">
              <b>Ask in private</b>
              <small>{cap(asks.map(f => f.ask).join(', '))}</small>
            </span>
            <ChevronRight class="chev" size={18} aria-hidden="true" />
          </button>
        )}
      </div>
      {open && /^about/.test(open) ? (
        <About onClose={close} at={open.slice(6)} />
      ) : open && /^risk:/.test(open) ? (
        <RiskSheet
          key={open}
          id={open.slice(5)}
          tone={s => TAG[s][1]}
          onClose={close}
          onFacts={q => setOpen('about:' + q)}
        />
      ) : open ? (
        <DutySheet key={open} rule={open} onClose={close} />
      ) : null}
    </section>
  );
}
const KIND = new Map(EVENTS);
/* One notice: where it stands, the days it turns on, and the rule. Nothing changes until Save. */
export function DutySheet({ rule, onClose }) {
  const c = live.current,
    duty = DUTIES.find(d => d.id === rule),
    [d, change] = useDraft('duty-draft', { events: c.events || [], was: c.was || [] }),
    now = { ...c, ...d },
    rows = dutyView(now, hitsOf(now)).duties.filter(x => x.rule === rule),
    points = [...new Set(rows.flatMap(x => x.points))],
    /* Every case has an event that opened it. Until someone enters it, it stands here without a day. */
    events = d.events.some(e => OPENING.includes(e.kind))
      ? d.events
      : [{ id: 'first', kind: 'arrest', at: '' }, ...d.events],
    charges = [
      ...c.charges.map((x, i) => [x.uid, 'Charge ' + idsOf(c.charges)[i]]),
      ...(c.offer || []).map((x, i) => [x.uid, `Offer, charge ${idsOf(c.offer)[i]}`]),
    ],
    result = useResult('.sheet');
  /* Said after an answer, and never because the clock has moved. */
  result(
    'duty|' + rule,
    rows
      .map(x => x.event && x.when)
      .filter(Boolean)
      .join('. '),
    JSON.stringify(d.events),
  );
  const put = (id, fn) =>
    change(x => {
      let e = x.events.find(y => y.id === id);
      if (!e) x.events.unshift((e = { id: newUid(), kind: 'arrest', at: '' }));
      fn(e);
    });
  return (
    <DraftSheet
      title={duty.title}
      sub={cap(duty.to) + '. ' + duty.how}
      draft="duty-draft"
      onClose={onClose}
      onSave={() =>
        edit(x => {
          x.events = d.events.filter(e => e.at || Object.values(e.given || {}).some(Boolean));
          x.was = d.was;
        })
      }
    >
      {events
        .filter(e => duty.events.includes(e.kind))
        .map(e => {
          const row = rows.find(x => x.event && x.event.id === e.id);
          return (
            <section key={e.id}>
              <div class="head">
                <h2>{KIND.get(e.kind)}</h2>
                {e.id !== 'first' && (
                  <button
                    type="button"
                    class="link"
                    onClick={() =>
                      change(x => {
                        x.events = x.events.filter(y => y.id !== e.id);
                      })
                    }
                  >
                    Remove
                  </button>
                )}
              </div>
              {row && <p class={'stand ' + TAG[row.status][1]}>{dated(row.when)}</p>}
              <div class="group pad">
                <When
                  label="When it happened"
                  value={e.at}
                  onChange={t =>
                    put(e.id, x => {
                      x.at = t;
                    })
                  }
                />
                {RESULT.includes(e.kind) && charges.length > 1 && (
                  <div class="switch-row stack">
                    <span>
                      <b>Which charges was it for?</b>
                    </span>
                    <div class="chips">
                      {charges.map(([uid, words]) => (
                        <button
                          type="button"
                          class="chip"
                          aria-pressed={(e.counts || []).includes(uid)}
                          onClick={() => {
                            tap();
                            put(e.id, x => {
                              const l = x.counts || [];
                              x.counts = l.includes(uid) ? l.filter(y => y !== uid) : [...l, uid];
                            });
                          }}
                        >
                          {words}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <When
                  label="Notice given"
                  why="Leave this blank until it was given in writing."
                  value={(e.given || {})[rule] || ''}
                  onChange={t =>
                    put(e.id, x => {
                      x.given = { ...x.given, [rule]: t };
                    })
                  }
                />
                {(e.given || {})[rule] && (
                  <Question
                    q={{ kind: 'choice', label: 'Is there proof of delivery?', options: YESNO }}
                    value={(e.proof || {})[rule] || ''}
                    onChange={t =>
                      put(e.id, x => {
                        x.proof = { ...x.proof, [rule]: t };
                      })
                    }
                  />
                )}
              </div>
            </section>
          );
        })}
      <div class="group pad after">
        <label class="field">
          <span>Another event starts another 72 hours</span>
          <select
            value=""
            onChange={e => {
              const kind = e.currentTarget.value;
              e.currentTarget.value = '';
              if (kind)
                change(x => {
                  x.events.push({ id: newUid(), kind, at: '' });
                });
            }}
          >
            <option value="">Add an event</option>
            {EVENTS.filter(([k]) => duty.events.includes(k)).map(([k, words]) => (
              <option value={k}>{words}</option>
            ))}
          </select>
        </label>
      </div>
      {d.was.length > 0 && rows.some(x => x.counts.some(h => h.gone)) && (
        <p class="notice">
          {nb(
            `This also rests on ${[...new Set(rows.flatMap(x => x.counts.filter(h => h.gone).map(h => h.name)))].join(
              ' and ',
            )}, which left the list. A charge that was withdrawn or reduced can still need a notice.`,
          )}{' '}
          <button
            type="button"
            class="link"
            onClick={() =>
              change(x => {
                x.was = [];
              })
            }
          >
            It was never filed
          </button>
        </p>
      )}
      <h2>The rule</h2>
      <div class="group pad law">
        <p>{nb(duty.text)}</p>
        <p>{nb(duty.penalty)}</p>
        {duty.after && <p>{nb(duty.after)}</p>}
        <p class="cites">
          {duty.authority.map(a => (
            <Cite cite={a.cite} url={a.url} />
          ))}
        </p>
        <p class="stands">{nb(ruleStatus(rule))}</p>
      </div>
      {points.length > 0 && (
        <>
          <h2>For the attorney to decide or check</h2>
          <div class="group pad law">
            {points.map(t => (
              <p>{nb(t)}</p>
            ))}
          </div>
        </>
      )}
    </DraftSheet>
  );
}
