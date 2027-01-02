/* The answer of the Case page, in one card: which charges, on what score and day, what they could bring together, and what is still open. Everything it leaves out stands under it on the same page. */
import { ChevronDown, ChevronRight } from 'lucide-preact';
import { askScore, openWaiting, set, setBasis, state, useHeld, useOpened } from '../store.js';
import {
  MERGES,
  BASIS,
  assumes,
  basisOf,
  cap,
  chargesOf,
  countedIn,
  gradeText,
  gravity,
  isDui,
  isRaised,
  isSource,
  raisedOpen,
  linesOf,
  mayMerge,
  nameOf,
  nb,
  provisional,
} from '../model.js';
import { eitherOf } from '../../engine/scenarios.mjs';
import { inShort } from '../../engine/refusal.mjs';
import { idsOf } from '../counts.js';
import { waitingFor, withoutOpen } from '../choice.js';
import { notInTotals, scopeLine } from '../ended.js';
import { askFor, firstChecks, openFacts, scoreCheck, seenCheck } from '../paper.js';
import { goTo } from '../platform.js';
import { orderOf } from '../spoken.js';
import { Checks, Cite, Dots, PrsStrip, Stamp, Years, someOf } from '../ui.jsx';
import { Assumes } from '../figures.jsx';
import { stacked } from '../room.js';
import { dayText } from './Answers.jsx';
import { Shut } from './Currency.jsx';
import { ScoreUndo } from './Score.jsx';
import { OnPaper } from './Settle.jsx';

/* The charges that the totals count. Of an offer it is said which of them were filed and which it adds [C08]. */
const countedOf = (v, c) => {
  const filed = idsOf(c.charges),
    ids = v.totals.counted,
    was = ids.filter(n => filed.includes(n)),
    own = ids.filter(n => !filed.includes(n));
  return v.side !== 'offer'
    ? chargesOf(ids)
    : [was.length && `${chargesOf(was)} as filed`, own.length && `${chargesOf(own)}, added by the offer`]
        .filter(Boolean)
        .join(', and ');
};
/* Whose sentence the totals are, once there are two sides to take for each other [C06, C08]. */
const sentenceOf = (v, c) => `${v.side === 'offer' ? 'Offer sentence' : 'Sentence as charged'}: ${countedOf(v, c)}.`;
/* Which charges the figures are about. One charge opens its page. With more it leads to their list, unless the list stands beside this card.
   counted: the charges of this side that the totals count, in words. The switch between the sides stands right above, so the side has no second name here. */
function Which({ v, counted }) {
  const one = v.views.length === 1 && v.views[0],
    /* Names beside a list of numbers belong to those numbers. */
    names = (counted ? v.views.filter(x => v.totals.counted.includes(x.id)) : v.views).map(x => x.title[0]),
    few = names.length > 4 ? [...names.slice(0, 3), `${names.length - 3} more`] : names;
  return (
    <button
      type="button"
      class="whose"
      data-id="which"
      onClick={() => (one ? set({ open: { uid: one.uid } }) : goTo(document.querySelector('.pinned h2')))}
    >
      {one ? (
        <span class="rt">
          <b>{one.title[0]}</b>
          <Dots
            list={[
              one.title[1],
              nb(nameOf(one.row)),
              gradeText(one.row.grade),
              one.row.ogs &&
                one.row.ogs.length < 4 &&
                'Gravity score ' + nb(gravity(one)) + (provisional(one) ? ' (provisional)' : ''),
              counted,
            ]}
          />
        </span>
      ) : (
        <span class="rt run">
          <b>{counted || `${names.length} charges`}</b>
          <Dots list={few} />
        </span>
      )}
      <ChevronRight class="chev" size={18} aria-hidden="true" />
    </button>
  );
}
/* The day of the offense in a few words: the one that the charges of this side go by. Each can have a day of its own, and while one of them has none, that comes first. */
const dayOf = (v, c) => {
  const whole = (c.dates || {}).offense || '',
    /* Where every charge ended, their days are the only ones left to name. */
    on = v.live.length ? v.live : v.views,
    days = [...new Set(on.length ? on.map(x => (x.charge.facts || {}).offenseDate || whole) : [whole])];
  return days.includes('') ? 'Not entered' : days.length > 1 ? 'Entered by charge' : dayText(days[0]);
};
/* The first words of the longer notes in the score below. They stand with the figures while it is closed. */
const LEAVE = {
  dui: 'On a DUI charge, leave out every prior DUI conviction.',
  raised: 'A prior that raised the grade or maximum of a charge is left out of that charge’s score.',
  doubled:
    'Whether the prior that doubled the maximum of a drug charge under 35 P.S. § 780-115 is left out of that charge’s score is an open question.',
};
const scoreNotes = (v, c) =>
  +c.prs > 0
    ? {
        dui: v.views.some(isDui),
        raised: v.views.some(x => isRaised(x) && !raisedOpen(x)),
        doubled: v.views.some(raisedOpen),
      }
    : {};
/* What the figures rest on: the score of the case and the day of the offense. Until a score is chosen its row of five stands open. Later it opens with a tap, and stays open for as long as it is in use.
   takes: what the figures take for granted while there is no day (assumes, model.js), where the cell of the day says it for them. */
export function Rests({ v, c, onScore, onDay, takes }) {
  const [held, setHeld] = useHeld('case-score', false),
    none = c.prs === null,
    /* The values that wait for a choice (choice.js). None of them is the one in use, so both are named, and the cell leads to the choice. */
    scores = waitingFor(c, 'prs'),
    days = waitingFor(c, 'dates/offense'),
    open = !scores && (none || held),
    { dui, raised, doubled } = scoreNotes(v, c);
  return (
    <div class="rests">
      <div class={'halves' + (stacked() ? ' stacked' : '')}>
        {scores ? (
          <button type="button" class="cell" data-id="case-score" onClick={() => openWaiting('conflict')}>
            <span>
              <small>Prior record score</small>
              <b>{scores.map(p => p ?? 'none').join(' or ')}, not chosen</b>
            </span>
            <ChevronRight class="chev" size={18} aria-hidden="true" />
          </button>
        ) : none ? (
          <p class="cell">
            <small>Prior record score</small>
            <b>Not chosen</b>
          </p>
        ) : (
          <button
            type="button"
            class="cell fold"
            data-id="case-score"
            aria-expanded={open}
            onClick={() => setHeld(!open)}
          >
            <span>
              <small>Prior record score</small>
              <b>
                {c.prs}, {basisOf(c)}
              </b>
            </span>
            <ChevronDown size={18} aria-hidden="true" />
          </button>
        )}
        <button type="button" class="cell" data-id="case-day" onClick={days ? () => openWaiting('conflict') : onDay}>
          {takes ? (
            <span>
              <b>Offense date not entered</b>
              <small>{nb(takes)}</small>
            </span>
          ) : (
            <span>
              <small>Offense date</small>
              <b>{days ? 'Two entries, not chosen' : nb(dayOf(v, c))}</b>
            </span>
          )}
          <ChevronRight class="chev" size={18} aria-hidden="true" />
        </button>
      </div>
      {open && (
        <div class="score-set">
          <PrsStrip
            value={c.prs}
            onChange={p => {
              setHeld(true);
              askScore({ to: p });
            }}
          />
          <div class="basis">
            {none ? (
              <span>Choose one to see the guideline range.</span>
            ) : (
              <label>
                <span>How it is known</span>
                <select value={c.prsBasis || ''} onChange={e => setBasis(e.currentTarget.value)}>
                  {[...BASIS, ...(c.prsBasis === 'worked' ? [['worked', 'From the convictions entered']] : [])].map(
                    ([k, words]) => (
                      <option value={k}>{words}</option>
                    ),
                  )}
                </select>
              </label>
            )}
            {/* The row stays open afterwards, as after a tap on a number, so the Undo is in sight. */}
            <button
              type="button"
              class="link"
              onClick={() => {
                setHeld(true);
                onScore();
              }}
            >
              Work it out
            </button>
            <ScoreUndo />
          </div>
          {(dui || raised || doubled) && (
            <p class="foot warn">
              {dui &&
                'On a DUI charge, leave out every prior DUI conviction. Open that charge and set its score there. A prior DUI that has not lapsed can still count on the other charges. '}
              {(dui || raised) &&
                `A prior that raised the grade or maximum of a charge is left out of that charge’s score. ${
                  doubled
                    ? 'Whether that holds for the prior that doubled the maximum of a drug charge under 35 P.S. § 780-115 is an open question for the attorney. So is whether such a prior also drops out of the other charges. '
                    : 'Whether it also drops out of the other charges is an open question for the attorney. '
                }`}
              {doubled &&
                !dui &&
                !raised &&
                'Whether the prior that doubled the maximum of a drug charge under 35 P.S. § 780-115 is left out of that charge’s score, or of the others, is an open question for the attorney. '}
              <cite>{nb('204 Pa. Code § 303a.4(b)(4)')}</cite>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
/* One figure, for both ways of running the sentences or for each. The two ways are named right over their figures, so no scrolling parts the words from the numbers. */
const Line = ({ r }) => (
  <div class={'tr ' + (r.alt ? 'alt' : r.key)}>
    <span class="k">{nb(r.name.replace(', added together', ''))}</span>
    {r.wait ? (
      <span class="v both waits">{nb(r.both)}</span>
    ) : r.both || r.together === r.apart ? (
      <span class="v both">
        <Years t={r.both || r.together} />
      </span>
    ) : (
      <>
        <span class="v">
          <i>Concurrent</i>
          <Years t={r.together} />
        </span>
        <span class="v">
          <i>Consecutive</i>
          <Years t={r.apart} />
        </span>
      </>
    )}
    {r.gaps.map(g => (
      <small class="gap">{nb(g)}</small>
    ))}
  </div>
);
/* The other results of one figure in a few words. Two ranges for one result are not quoted without the caution that goes with them [A04]. */
const inBrief = list => {
  const apart = list.some(a => !a.both && a.together !== a.apart),
    each = list
      .map(a => a.both || a.apart)
      .map(t => (eitherOf(t) ? 'a range on a score that needs confirmation' : inShort(t)));
  return `${apart ? 'Consecutive: ' : ''}${[...new Set(each)].join('; ')}`;
};
/* One result that another fact would bring stands right under the figure it would replace. Two or more wait behind one row there, which says what they come to. */
function Others({ k, of, list }) {
  const [rows, setRows] = useOpened('totals', of),
    open = !!rows['others-' + k];
  if (list.length < 2) return list.map(r => <Line r={r} />);
  return (
    <>
      <button
        type="button"
        class="fold others"
        data-id={'others-' + k}
        aria-expanded={open}
        onClick={() => setRows({ ['others-' + k]: !open })}
      >
        <span class="rt">
          <b>{list.length} other results if a fact applies</b>
          {!open && <small>{nb(cap(inBrief(list)))}</small>}
        </span>
        <ChevronDown size={18} aria-hidden="true" />
      </button>
      {open && list.map(r => <Line r={r} />)}
    </>
  );
}
/* The figures of one side, in the order of Court view: the range first, because it is what a judge starts from, or else the probation. A result that the entered facts fit leads its figure. said: the line right above the table has what the figures take for granted. */
function Table({ v, c, said }) {
  const t = v.totals,
    rows = orderOf(t.rows)
      .map(k => t.rows.find(r => r.key === k))
      .filter(Boolean);
  return (
    <div class={'trs' + (t.counted.length === 1 ? ' one' : '')}>
      {!said && <Assumes of={countedIn(v)} />}
      {rows.map(r => {
        const lines = linesOf(r),
          at = lines.findIndex(a => !a.alt) + 1;
        return (
          <>
            {/* A result on facts that were entered stands beside the ordinary one. */}
            {lines
              .filter((a, i) => i < at || a.fits)
              .map(a => (
                <Line r={a} />
              ))}
            {/* The range with the other printed score turns on no fact, so it never waits behind that row. */}
            {lines.filter(isSource).map(a => (
              <Line r={a} />
            ))}
            <Others k={r.key} of={c.id} list={lines.slice(at).filter(a => !a.fits && !isSource(a))} />
          </>
        );
      })}
    </div>
  );
}
/* What nobody has answered. While every other result stands in the table with its fact, only what has no result there is named. */
export const openOn = (v, c) => {
  const { beside, rest } = openFacts(c, v),
    folded = v.totals.rows.some(r => linesOf(r).filter(a => a.alt && !a.fits && !isSource(a)).length > 1);
  return folded ? beside : rest;
};
/* The first of them by name. A longer list stands whole under “What can change the totals” (Case.jsx). */
export const FEW = 4;
function StillOpen({ v, c, onFacts }) {
  const rest = openOn(v, c);
  return (
    rest.length > 0 && (
      <p class="still-open">
        <b>Still open:</b> {nb(someOf(rest, FEW - 1, '; '))}. {rest.length > 1 ? 'Each' : 'It'} can change a figure.{' '}
        <button type="button" class="link" data-id="open-facts" onClick={onFacts}>
          {v.live.length > 1 ? 'Go to the charges' : 'Answer'}
        </button>
      </p>
    )
  );
}
export function Summary({ v, c: now, aside, wide, link, onScore, onDay }) {
  /* Nothing here speaks of a score that waits for a choice. */
  const c = withoutOpen(now),
    t = v.totals,
    figures = !!t && t.rows.length > 0 && t.counted.length > 0,
    several = figures && t.counted.length > 1,
    /* Once there is an offer, the charges behind the figures are named: in a line of its own where the list of charges stands beside this card, and else in the head of the card. */
    sided = figures && !!c.offer && !scopeLine(v),
    notes = [scoreCheck(c, v), seenCheck(c, v)],
    { dui, raised, doubled } = scoreNotes(v, c),
    [held] = useHeld('case-score', false),
    shut = !held,
    /* A rule that controls the entry, or a score that nobody has explained, comes before the numbers. That the score is assumed stands with the score, and what to confirm about it right after them. */
    first = figures ? firstChecks(c, v).filter(x => !notes.includes(x)) : [],
    /* On the smallest phone the cell of the day is the line right above the figures. There one line says that the day is missing and what the figures take for granted, so that the range stands in the first view. Where anything comes between the two, the table says it itself. */
    takes =
      figures &&
      stacked() &&
      shut &&
      now.prs !== null &&
      !first.length &&
      !waitingFor(now, 'dates/offense') &&
      dayOf(v, now) === 'Not entered' &&
      assumes(countedIn(v));
  /* What is open about one charge is asked on the page of that charge, which opens at the question that the line names first. */
  const toFacts = () => {
    if (v.live.length > 1) return goTo(document.querySelector('.pinned h2'));
    const x = v.live[0],
      ask = askFor(x, openOn(v, c)[0]);
    set({
      open: { uid: x.uid },
      opened: { ...state.opened, case: { of: x.uid, rows: ask ? {} : { facts: true, law: true } } },
      held: { ask },
    });
  };
  return (
    <section class="totals">
      <div class="head">
        <h2>
          {!figures ? 'No totals' : several ? 'Total exposure' : 'Exposure'}
          {v.side === 'offer' && ' with the offer'}
        </h2>
        {link}
      </div>
      {(figures || v.notes.some(n => n.closed)) && <Shut v={v} />}
      {figures && scopeLine(v) && <p class="notice stop">{nb(scopeLine(v))}</p>}
      {sided && wide && <p class="scope">{nb(sentenceOf(v, c))}</p>}
      <div class="total-card">
        {!wide && <Which v={v} counted={sided && nb(cap(countedOf(v, c)))} />}
        <Rests v={v} c={now} onScore={onScore} onDay={onDay} takes={takes} />
        {figures ? (
          <>
            <OnPaper />
            <Checks list={first} />
            <Table v={v} c={c} said={!!takes} />
            <Checks
              list={[
                ...notes,
                ...(shut ? [dui && LEAVE.dui, raised && LEAVE.raised, doubled && LEAVE.doubled] : []),
              ].filter(Boolean)}
            />
            <StillOpen v={v} c={c} onFacts={toFacts} />
            <Stamp />
          </>
        ) : (
          /* A day that has to be checked holds no charge by itself, so it is not the reason. */
          !v.notes.some(n => n.closed && !n.day) && (
            <p class="notice no-totals">No charge here could bring a sentence, so there are no totals.</p>
          )
        )}
      </div>
      {figures && v.notes.includes(MERGES) && mayMerge(v) && (
        <p class="foot out" data-id="merges">
          {nb('Each charge is counted with a sentence of its own. Charges that merge bring only one.')}{' '}
          <Cite cite={MERGES.cite} url={MERGES.url} />
        </p>
      )}
      {figures && t.left.length > 0 && <p class="foot out">{nb(notInTotals(v))}</p>}
      {figures && aside.length > 0 && (
        <p class="foot out">{nb(`Not calculated, so not in these totals: ${aside.map(x => x.title).join('; ')}.`)}</p>
      )}
    </section>
  );
}
