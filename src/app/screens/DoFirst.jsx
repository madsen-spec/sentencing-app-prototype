import { useEffect, useState } from 'preact/hooks';
import { ChevronDown, ChevronRight, CircleCheck, Clock, MessageCircleQuestionMark } from 'lucide-preact';
import { edit, state as live, useDraft, useHeld } from '../store.js';
import { cap, chargesOf, hitsOf, nb, newUid } from '../model.js';
import { DUTIES, EVENTS, dutyView } from '../duties.js';
import { idsOf } from '../counts.js';
import { dated } from '../risks.js';
import { nowHere } from '../../engine/calendar.mjs';
import { OPENING, PAPERS, RESULT, plansApart } from '../../engine/duties.mjs';
import { isLater, isPressing, risksOf } from '../../engine/risks.mjs';
import { Cite, DraftSheet, someOf } from '../ui.jsx';
import { ruleStatus } from '../approval.js';
import { tap } from '../platform.js';
import { useResult } from '../voice.jsx';
import { YESNO } from '../questions.js';
import { About } from './About.jsx';
import { PrivateSheet } from './Private.jsx';
import { SavedLine } from './Saved.jsx';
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
  maybe: ['May be overdue', 'yes'],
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
  /* A delivery that somebody reports, in time or not, is not yet one that something shows (duties.js, claimOf). Where an hour decides whether it was in time, the word asks for the hour. */
  isClaim = d => !!d.claim && d.status !== 'check',
  tagOf = d => (d.own && STEP[d.status]) || (isClaim(d) ? 'Not confirmed' : TAG[d.status][0]),
  toneOf = d => (isClaim(d) ? 'depends' : TAG[d.status][1]);
/* What a row opens. A question about the person opens the private questions, at the one that was asked. Who the victim of a charge was is asked in the row's own sheet, and so is what a charge or the day of advice answers. tools/words.mjs opens each row the same way. */
const OWN_ASK = ['gun-domestic', 'care-abuse', 'childcare-entry'];
export const opens = d =>
  d.area === 'children'
    ? d.status === 'ask'
      ? 'about'
      : d.rule
    : d.status === 'ask' && !OWN_ASK.includes(d.rule)
    ? 'about:' + FACTS[d.area]
    : 'risk:' + d.key;
/* A long list keeps what is due, open or unasked in sight. The rest goes behind one row that names it. What is done or has ended always stands behind a row of its own, so a clock that still runs is never hidden with it and never lost under it. */
const MANY = 6;
const isDone = d => ['given', 'late', 'over'].includes(d.status) && !isClaim(d);
/* A row that opens a sheet of its own shows the first sentence of a long question here. The sheet begins with all of it. A row with a deadline, and one that opens the private questions, keeps every word. */
const brieflyOf = d =>
  d.status === 'ask' && /^risk:/.test(opens(d)) ? d.when.replace(/^(.{40,}?[.?]) (?=[A-Z]).*$/, '$1') : d.when;
/* Above the figures the first two tasks keep every word. From the third one on, a long text is cut to the one sentence that matters most, and its sheet begins with all of it, so that the figures stay near: the day with what it is counted from, what may not be done, or the first sentence. n: its place in the list. */
const sentences = t => t.replace(/([^.]{12}\.) (?=[A-Z\d])/g, '$1\n').split('\n');
export const inShort = (d, n) => {
  if (n < 2 || d.when.length < 96) return d.when;
  const all = sentences(d.when),
    one = r => all.find(t => r.test(t));
  return one(/\bby .*\d{4}\b/) || one(/ (?:may not|must) /) || all[0];
};
/* The parts of the list on the Case page. What is due today or holds now stands above the figures, and the rest right below them. Where nothing presses, all of it stands below. */
export const pressingOf = v => v.duties.filter(d => !isDone(d) && (isPressing(d) || d.leads));
/* The sheets behind the rows. On the Case page the rows stand in two places and share them. */
export function DutySheets({ v, id }) {
  const [open, setOpen] = useHeld(id, null),
    close = () => setOpen(null);
  return open === 'private' ? (
    <PrivateSheet v={v} onClose={close} />
  ) : open && /^about/.test(open) ? (
    <About onClose={close} at={open.slice(6)} from={id} />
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
  ) : null;
}
/* What has a deadline, or has to be asked before one can be known. v: { duties, toAsk }. part: “now” shows only what presses, “next” the rest, and neither draws the sheets. Without it the whole list stands in one place. link: what stands at the end of the heading. */
export function DoFirst({ v, id, brief, part, link }) {
  const [, setOpen] = useHeld(id, null),
    [more, setMore] = useHeld(id + '-more', false),
    [past, setPast] = useHeld(id + '-done', false),
    pressing = part ? pressingOf(v) : [],
    all = brief ? v.duties.filter(d => d.now || d.doubt) : v.duties,
    rows = !part ? all : part === 'now' ? pressing : all.filter(d => !pressing.includes(d)),
    done = rows.filter(isDone),
    still = rows.filter(d => !isDone(d)),
    /* What waits to be confirmed is work for today, however long the list is. */
    later = still.filter(d => isLater(d) && !isClaim(d)),
    /* How long the list is goes by all of it, wherever its rows stand. */
    rest = part !== 'now' && all.filter(d => !isDone(d)).length > MANY && later.length > 1 ? later : [],
    shown = still.filter(d => !rest.includes(d)),
    /* After the last of the pressing rows. A ban on having guns after a plea leads the list, and stays there. */
    at = shown.reduce((n, d, i) => (isPressing(d) ? i + 1 : n), 0),
    review = !brief && part !== 'now' && v.live.length > 0,
    /* Stands until a plea or a verdict is entered, also when the notice about the arrest is done. */
    again = brief || part === 'now' ? [] : v.again,
    asks = part === 'now' ? [] : v.toAsk;
  if (!rows.length && !asks.length && !review) return null;
  const row = (d, n) => (
    <button
      type="button"
      class={'row due ' + toneOf(d)}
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
          <span class={'pill ' + toneOf(d)}>{tagOf(d)}</span>
        </span>
        <em>{dated(part === 'now' ? inShort(d, n) : brieflyOf(d))}</em>
        {/* Above the figures what a task rests on is said only where its charge has left the list. */}
        {!brief && d.because && (part !== 'now' || (d.counts || []).some(h => h.gone)) && (
          <small>{nb(cap(d.because))}</small>
        )}
      </span>
      <ChevronRight class="chev" size={18} aria-hidden="true" />
    </button>
  );
  /* Rows that wait behind one row with their number and their names. */
  const behind = (list, name, id, Icon, on, flip) =>
    list.length > 0 && (
      <>
        <button type="button" class="row due more-due" data-id={id} aria-expanded={on} onClick={flip}>
          <span class="ri">
            <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
          </span>
          <span class="rt">
            <span class="rl">
              <b>{name}</b>
              <span class="tally">{list.length}</span>
            </span>
            {!on && <small>{nb(list.map(d => d.title).join('. ') + '.')}</small>}
          </span>
          <ChevronDown class="chev" size={18} aria-hidden="true" />
        </button>
        {on && list.map(row)}
      </>
    );
  const filed = v.side === 'offer' && !brief ? startedBy(rows) : [];
  return (
    <section class={'first' + (part ? ' ' + part : '')}>
      <div class="head">
        <h2 tabIndex={-1}>{part === 'next' ? 'What to do next' : 'Do first'}</h2>
        {link}
      </div>
      {filed.length > 0 && <p class="scope">{nb(`Filed events still open: ${chargesOf(filed)}.`)}</p>}
      <div class="group">
        {shown.slice(0, at).map(row)}
        {/* The same words in every case. What it is about comes only when it is opened. */}
        {review && (
          <button type="button" class="row due depends" data-id="private" onClick={() => setOpen('private')}>
            <span class="ri">
              <MessageCircleQuestionMark size={20} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span class="rt">
              <span class="rl">
                <b>Private review before a plea or program</b>
                <span class="pill depends">Every case</span>
              </span>
              <em>Go over it alone with every client, whatever is known. Open it to see what to verify.</em>
            </span>
            <ChevronRight class="chev" size={18} aria-hidden="true" />
          </button>
        )}
        {shown.slice(at).map(row)}
        {again.map(x => (
          <button type="button" class="row due none" data-id="again" onClick={() => setOpen(x.rules[0])}>
            <span class="ri">
              <Clock size={20} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span class="rt">
              <span class="rl">
                <b>{x.title}</b>
                <span class="pill none">{TAG.ahead[0]}</span>
              </span>
              <em>{nb(x.text)} Enter its day here when it happens.</em>
            </span>
            <ChevronRight class="chev" size={18} aria-hidden="true" />
          </button>
        ))}
        {behind(rest, 'In force, and for later', 'more-due', Clock, more, () => setMore(!more))}
        {asks.length > 0 && (
          <button type="button" class="row due" data-id="asks" onClick={() => setOpen('about')}>
            <span class="ri">
              <MessageCircleQuestionMark size={20} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span class="rt">
              <b>Ask in private</b>
              <small>{cap(someOf(asks.map(f => f.ask)))}</small>
            </span>
            <ChevronRight class="chev" size={18} aria-hidden="true" />
          </button>
        )}
        {behind(done, 'Done or ended', 'done-due', CircleCheck, past, () => setPast(!past))}
      </div>
      {!brief && part !== 'now' && <SavedLine from={id} v={v} />}
      {!part && <DutySheets v={v} id={id} />}
    </section>
  );
}
/* The numbers of the charges as filed that the open tasks rest on. */
const startedBy = rows =>
  [
    ...new Set(
      rows
        .filter(d => !isDone(d))
        .flatMap(d => d.counts || [])
        .filter(h => !h.offer && !h.gone)
        .map(h => h.n),
    ),
  ].sort((a, b) => a - b);
const KIND = new Map(EVENTS);
/* What Save keeps: an event without any day is a line that nobody filled in. */
const filled = d => ({
  ...d,
  events: d.events.filter(e => e.at || [e.given, e.planned].some(l => Object.values(l || {}).some(Boolean))),
});
/* One notice: where it stands, the days it turns on, and the rule. Nothing changes until Save. */
export function DutySheet({ rule, onClose }) {
  const c = live.current,
    duty = DUTIES.find(d => d.id === rule),
    [d, change] = useDraft('duty-draft', { events: c.events || [], was: c.was || [] }),
    now = { ...c, ...d },
    rows = dutyView(now, hitsOf(now)).duties.filter(x => x.rule === rule),
    points = [...new Set(rows.flatMap(x => x.points))],
    /* Every case has an event that opened it, and a charging paper. Until someone enters it, it stands here without a day. */
    missing = [
      ['first', OPENING, 'arrest'],
      ['paper', PAPERS, risksOf(c).paper || 'complaint'],
    ].filter(([, kinds]) => !d.events.some(e => kinds.includes(e.kind))),
    events = [...missing.map(([id, , kind]) => ({ id, kind, at: '' })), ...d.events],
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
      if (!e) x.events.unshift((e = { id: newUid(), kind: missing.find(([y]) => y === id)[2], at: '' }));
      fn(e);
    });
  return (
    <DraftSheet
      title={duty.title}
      sub={cap(duty.to) + '. ' + duty.how}
      draft="duty-draft"
      as={filled}
      onClose={onClose}
      onSave={() =>
        edit(x => {
          /* A delivery that is still to come is kept as a plan, and the task stays open. */
          x.events = plansApart(filled(d).events, nowHere());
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
                {!missing.some(([id]) => id === e.id) && (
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
              {row && <p class={'stand ' + toneOf(row)}>{dated(row.when)}</p>}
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
                  why="Leave this blank until it was given. A day still to come is kept as a plan."
                  value={(e.given || {})[rule] || ''}
                  onChange={t =>
                    put(e.id, x => {
                      x.given = { ...x.given, [rule]: t };
                      if (t && x.planned) delete x.planned[rule];
                    })
                  }
                />
                {(e.given || {})[rule] &&
                  [
                    ['got', `Did it go to ${duty.to}?`],
                    ['written', 'Was it in writing?'],
                    ['proof', 'Is there proof of delivery?'],
                  ].map(([k, label]) => (
                    <Question
                      key={k}
                      q={{ kind: 'choice', label, options: YESNO }}
                      value={(e[k] || {})[rule] || ''}
                      onChange={t =>
                        put(e.id, x => {
                          x[k] = { ...x[k], [rule]: t };
                        })
                      }
                    />
                  ))}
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
      <p class="foot">The app sends no notice to anyone. It keeps what is entered here.</p>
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
