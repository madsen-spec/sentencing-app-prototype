/* The answer of the Case page, in one card: which charges, on what score and day, what they could bring together, and what is still open. Everything it leaves out stands under it on the same page. */
import { ChevronDown, ChevronRight } from 'lucide-preact';
import { askScore, set, setBasis, state, useHeld, useOpened } from '../store.js';
import {
  MERGES,
  BASIS,
  basisOf,
  cap,
  chargesOf,
  gradeText,
  isDui,
  isRaised,
  raisedOpen,
  linesOf,
  mayMerge,
  nameOf,
  nb,
  provisional,
} from '../model.js';
import { eitherOf } from '../../engine/scenarios.mjs';
import { idsOf } from '../counts.js';
import { notInTotals, scopeLine } from '../ended.js';
import { firstChecks, openFacts, scoreCheck } from '../paper.js';
import { goTo } from '../platform.js';
import { ORDER } from '../spoken.js';
import { Checks, Cite, Dots, PrsStrip, Stamp, Years, someOf } from '../ui.jsx';
import { dayText } from './Answers.jsx';
import { Shut } from './Currency.jsx';

/* Whose sentence the totals are, once there are two sides to take for each other [C06, C08]. */
const sentenceOf = (v, c) => {
  const filed = idsOf(c.charges),
    ids = v.totals.counted,
    was = ids.filter(n => filed.includes(n)),
    own = ids.filter(n => !filed.includes(n));
  return v.side !== 'offer'
    ? `Sentence as charged: ${chargesOf(ids)}.`
    : `Offer sentence: ${[
        was.length && `${chargesOf(was)} as filed`,
        own.length && `${chargesOf(own)}, added by the offer`,
      ]
        .filter(Boolean)
        .join(', and ')}.`;
};
/* Which charges the figures are about. One charge opens its page. With more it leads to their list, unless the list stands beside this card. */
function Which({ v }) {
  const one = v.views.length === 1 && v.views[0],
    names = v.views.map(x => x.title[0]),
    few = names.length > 4 ? [...names.slice(0, 3), `${names.length - 3} more`] : names;
  return (
    <button
      type="button"
      class="whose"
      data-id="which"
      onClick={() => (one ? set({ open: { uid: one.uid } }) : goTo(document.querySelector('.pinned h2')))}
    >
      <span class="rt">
        <b>{one ? names[0] : `${names.length} charges`}</b>
        {one ? (
          <Dots
            list={[
              one.title[1],
              nb(nameOf(one.row)),
              gradeText(one.row.grade),
              one.row.ogs &&
                one.row.ogs.length < 4 &&
                nb('Gravity score ' + one.row.ogs) + (provisional(one) ? ' (provisional)' : ''),
            ]}
          />
        ) : (
          <Dots list={few} />
        )}
      </span>
      <ChevronRight class="chev" size={18} aria-hidden="true" />
    </button>
  );
}
/* The day of the offense in a few words. Each charge can have a day of its own. */
const dayOf = (v, c) =>
  (c.dates || {}).offense
    ? dayText(c.dates.offense)
    : c.charges.length && c.charges.every(x => (x.facts || {}).offenseDate)
    ? 'Entered by charge'
    : 'Not entered';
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
/* What the figures rest on: the score of the case and the day of the offense. Until a score is chosen its row of five stands open. Later it opens with a tap, and stays open for as long as it is in use. */
export function Rests({ v, c, onScore, onDay }) {
  const [held, setHeld] = useHeld('case-score', false),
    none = c.prs === null,
    open = none || held,
    { dui, raised, doubled } = scoreNotes(v, c);
  return (
    <div class="rests">
      <div class="halves">
        {none ? (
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
        <button type="button" class="cell" data-id="case-day" onClick={onDay}>
          <span>
            <small>Offense date</small>
            <b>{nb(dayOf(v, c))}</b>
          </span>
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
            <button type="button" class="link" onClick={onScore}>
              Work it out
            </button>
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
/* One figure, for both ways of running the sentences or for each. */
const Line = ({ r }) => (
  <div class={'tr ' + (r.alt ? 'alt' : r.key)}>
    <span class="k">{nb(r.name.replace(', added together', ''))}</span>
    {r.both || r.together === r.apart ? (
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
      .map(t => (eitherOf(t) ? 'a range on a score that needs confirmation' : t.replace(/ \([^()]*\)/g, '')));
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
/* The figures of one side, the range first: it is what a judge starts from. A result that the entered facts fit leads its figure. */
function Table({ v, c }) {
  const t = v.totals,
    rows = ORDER.map(k => t.rows.find(r => r.key === k)).filter(Boolean),
    same = rows.flatMap(linesOf).every(r => r.both || r.together === r.apart);
  return (
    <div class={'trs' + (t.counted.length === 1 ? ' one' : '')}>
      {!same && (
        <div class="tr th" aria-hidden="true">
          <span />
          <span>Concurrent</span>
          <span>Consecutive</span>
        </div>
      )}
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
            <Others k={r.key} of={c.id} list={lines.slice(at).filter(a => !a.fits)} />
          </>
        );
      })}
    </div>
  );
}
/* What nobody has answered. While every other result stands in the table with its fact, only what has no result there is named. */
export const openOn = (v, c) => {
  const { beside, rest } = openFacts(c, v),
    folded = v.totals.rows.some(r => linesOf(r).filter(a => a.alt && !a.fits).length > 1);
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
export function Summary({ v, c, aside, wide, link, onScore, onDay }) {
  const t = v.totals,
    figures = !!t && t.rows.length > 0 && t.counted.length > 0,
    several = figures && t.counted.length > 1,
    note = scoreCheck(c, v),
    { dui, raised, doubled } = scoreNotes(v, c),
    [held] = useHeld('case-score', false),
    shut = !held;
  /* The one open fact of one charge is asked on the page of that charge. */
  const toFacts = () =>
    v.live.length > 1
      ? goTo(document.querySelector('.pinned h2'))
      : set({
          open: { uid: v.live[0].uid },
          opened: { ...state.opened, case: { of: v.live[0].uid, rows: { facts: true } } },
        });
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
      {figures &&
        (scopeLine(v) ? (
          <p class="notice stop">{nb(scopeLine(v))}</p>
        ) : (
          c.offer && <p class="scope">{nb(sentenceOf(v, c))}</p>
        ))}
      <div class="total-card">
        {!wide && <Which v={v} />}
        <Rests v={v} c={c} onScore={onScore} onDay={onDay} />
        {figures ? (
          <>
            {/* A rule that controls the entry, or a score that nobody has explained, comes before the numbers. That the score is assumed stands with the score, and what to confirm about it right after them. */}
            <Checks list={firstChecks(c, v).filter(x => x !== note)} />
            <Table v={v} c={c} />
            <Checks
              list={[
                note,
                ...(shut ? [dui && LEAVE.dui, raised && LEAVE.raised, doubled && LEAVE.doubled] : []),
              ].filter(Boolean)}
            />
            <StillOpen v={v} c={c} onFacts={toFacts} />
            <Stamp />
          </>
        ) : (
          !v.notes.some(n => n.closed) && (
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
