import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { X, ChevronLeft, ChevronRight, Check, Info } from 'lucide-preact';
import { useStore, useHeld, set, say, clearSaid, setPage } from '../store.js';
import {
  caseView,
  byArea,
  nameOf,
  gradeText,
  minimums,
  needs,
  provisional,
  notesFor,
  pleaPage,
  gravity,
  scoreNote,
  twoScores,
  chargesOf,
  bareNote,
  altsOf,
  besideOrdinary,
  altName,
  altText,
  floorsBeside,
  linesOf,
  recounted,
  basisOf,
  openWords,
  noOffenseDay,
  countedIn,
  lineChoice,
  nb,
  IMMIGRATION,
  RANGES_USE,
  countName,
} from '../model.js';
import { countWords } from '../counts.js';
import { leftAside, leftOffPlea } from '../settle.js';
import { notice } from '../approval.js';
import { isClosed, lacksLaw, sourcesLine } from '../currency.js';
import { figureSources } from '../../engine/notes.mjs';
import { useMinute } from './DoFirst.jsx';
import {
  AggMit,
  Checks,
  Cite,
  Dots,
  KeyNotes,
  OtherRanges,
  Pill,
  PrsTable,
  RangeCap,
  Applied,
  RangeNotes,
  Scale,
  Stamp,
  StripNote,
  Years,
} from '../ui.jsx';
import { Aloud, Assumes, Figures, mostOf, within } from '../figures.jsx';
import { duiClash, firstChecks, noReason } from '../paper.js';
import { orderOf, placeOf, sayCount, sayRow, sayTotals, sayWhich } from '../spoken.js';
import { FactsShown } from './Facts.jsx';
import { Shut, openFigures } from './Currency.jsx';
import { AreaSheet } from './AreaSheet.jsx';
import { CHECKED, plea } from '../plea.js';
import { lastTaken, marksOf, WHY } from '../checks.js';
import { ReviewHistory, dayText } from './Answers.jsx';
import { rowOf } from './Saved.jsx';
import { Filed } from './Readings.jsx';
import { notAdded, notInTotals, scopeLine } from '../ended.js';
import { calm, goTo, keepAwake, tap } from '../platform.js';
import { longest, tight, useRoom } from '../room.js';
import { linksOf, parts } from '../reading.js';
import { Voice, useResult } from '../voice.jsx';

/* The Tab key goes around inside Court view, in both directions, and never out to the case behind it or to the browser. */
function around(e) {
  const all = [
      ...document.querySelectorAll('.front :is(a[href], button, input, select, textarea, summary):not(:disabled)'),
    ].filter(x => !x.closest('[inert]') && x.getClientRects().length && x.tabIndex >= 0),
    [first, last] = [all[0], all.at(-1)],
    at = document.activeElement,
    /* The page itself has the focus when it opens. It stands before its own controls and after the buttons over it. */
    out = !at || !at.closest('.front');
  if (!first) return;
  if (e.shiftKey ? at === first || out : at === last || out) {
    e.preventDefault();
    (e.shiftKey ? last : first).focus();
  }
}
let lines = 0;
const plenty = n => `${n} more ${n === 1 ? 'result' : 'results'} below`;
/* One item of a list. Its box has a short name and one result as its description. A reader of the screen would otherwise hear every result of a count, up to 400 words, as the name of one button. The other results stand below as text of their own, and the sources open apart from the box.
   still: an item to read, on a list that cannot be worked through yet. It has no button and no box, so nothing can look checked.
   rests: what the figures in it take for granted without a day of the offense (assumes, model.js). It stands before them, and a reader of the screen hears it before the first one. */
function Line({ on, onCheck, label, cite, value, status, open, under = [], sources = [], still, rests }) {
  const id = useRef('line' + ++lines).current,
    [shown, setShown] = useState(false),
    values = [].concat(value || []),
    small = under.filter(Boolean),
    more = values.length - 1 + small.length,
    pill = status && status !== 'none',
    first = (
      <span class="rt">
        <span class="rl">
          <b>
            <span id={id}>{nb(label)}</span> {cite && <cite>{nb(cite)}</cite>}
          </b>
          {pill && (
            <span id={id + 'is'}>
              <Pill status={status} />
            </span>
          )}
        </span>
        {rests && (
          <small class="assumes" id={id + 'rests'}>
            {nb(rests)}
          </small>
        )}
        {values.length > 0 && <em id={id + 'first'}>{nb(values[0])}</em>}
        {more > 0 && (
          <span id={id + 'more'} hidden>
            {plenty(more)}
          </span>
        )}
      </span>
    ),
    rest = (more > 0 || sources.length > 0) && (
      <div class="say-words">
        {values.slice(1).map(t => (
          <em>{nb(t)}</em>
        ))}
        {small.map(t => (
          <small>{nb(t)}</small>
        ))}
        {sources.length > 0 && (
          <>
            <button
              type="button"
              class="link"
              aria-expanded={shown}
              aria-label={'Sources: ' + label}
              onClick={() => setShown(!shown)}
            >
              Sources
            </button>
            {shown && (
              <ul class="say-sources">
                {sources.map(k => (
                  <li>
                    <Cite cite={k.text} url={k.url} />
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    );
  if (still)
    return (
      <li>
        <div class="say-main still">{first}</div>
        {rest}
      </li>
    );
  return (
    <li>
      <button
        type="button"
        class="say-main"
        role="checkbox"
        aria-checked={on}
        aria-labelledby={id}
        aria-describedby={
          [pill && 'is', rests && 'rests', values.length > 0 && 'first', more > 0 && 'more']
            .filter(Boolean)
            .map(t => id + t)
            .join(' ') || undefined
        }
        onClick={onCheck}
      >
        <i>{on && <Check size={18} strokeWidth={3} aria-hidden="true" />}</i>
        {first}
      </button>
      {open && (
        <button type="button" class="say-more" aria-label={'Details: ' + label} onClick={open}>
          <Info size={20} aria-hidden="true" />
        </button>
      )}
      {rest}
    </li>
  );
}
/* One charge per page, in type that reads at arm's length, then the totals and the plea. */
export function Court() {
  const s = useStore(),
    c = s.current,
    v = caseView(c),
    box = useRef(),
    [area, setArea] = useHeld('court', null),
    [scale, setScale] = useHeld('scale', false),
    result = useResult('.court'),
    totals = pleaPage(v) > v.live.length;
  useRoom();
  const kinds = [...v.live.map(x => ({ x })), ...(totals ? [{ totals: true }] : []), { plea: true }],
    pages = kinds.length,
    page = Math.min(c.page || 0, pages - 1),
    at = useRef({ n: page, w: 0 }),
    turn = useRef(),
    /* The charge that was on the screen last, for the way back from the totals. Its place can change, so it is known by its own name. */
    from = useRef(null);
  if (kinds[page].x) from.current = kinds[page].x.uid;
  /* The arrows turn pages from anywhere but a control that uses them itself. */
  useLayoutEffect(() => {
    keepAwake(true);
    const k = e => {
      if (window.__closeSheet || e.defaultPrevented) return;
      if (e.key === 'Escape') set({ court: false });
      if (e.key === 'Tab') around(e);
      const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (d && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) {
        e.preventDefault();
        turn.current(at.current.n + d);
      }
    };
    addEventListener('keydown', k);
    return () => {
      keepAwake(false);
      removeEventListener('keydown', k);
    };
  }, []);
  /* The page on screen has the focus, so the other keys scroll it. Someone stepping through with the Next button keeps it. */
  useLayoutEffect(() => {
    const a = document.activeElement;
    if (!(a && a.closest('.court > header') && a.matches(':focus-visible')))
      box.current.children[page].focus({ preventScroll: true });
  }, [page]);
  /* Turning the phone changes the width of every page, so the place is kept by page, not by pixels. */
  useLayoutEffect(() => {
    const el = box.current,
      fit = () => {
        at.current.w = el.clientWidth;
        el.scrollTo({ left: at.current.n * el.clientWidth, behavior: 'instant' });
      },
      r = new ResizeObserver(fit);
    fit();
    r.observe(el);
    return () => r.disconnect();
  }, []);
  const scrolled = e => {
    const el = e.currentTarget;
    if (el.clientWidth !== at.current.w) return;
    const n = Math.round(el.scrollLeft / el.clientWidth);
    if (n !== at.current.n) {
      at.current.n = n;
      setPage(n);
    }
  };
  const go = n => {
    const el = box.current;
    n = Math.max(0, Math.min(pages - 1, n));
    /* A slide over other pages would open each of them on its way: the header, the focus and the charge to go back to. */
    el.scrollTo({
      left: n * el.clientWidth,
      behavior: calm() || Math.abs(n - at.current.n) > 1 ? 'instant' : 'smooth',
    });
  };
  turn.current = go;
  /* Someone else can read this screen, so it names the time and never the reason. The section would give the reason away. */
  const urgent = v.duties.filter(d => d.now),
    first = l => urgent.find(d => l.includes(d.status)),
    dated = urgent.find(d => d.due && ['overdue', 'maybe', 'due'].includes(d.status)),
    runs = first(['open', 'counsel', 'ask', 'check']),
    before = first(['plea']),
    claimed = urgent.find(d => d.claim),
    /* The task that the line speaks of. */
    meant = dated || runs || before || claimed || urgent[0],
    may = { overdue: 'was due', maybe: 'may have been due', due: 'is due' },
    soon = dated
      ? dated.area === 'children'
        ? `${dated.status === 'due' ? 'Notice due' : 'A notice ' + may[dated.status]} by ${dated.by}.`
        : `A step ${may[dated.status]} by ${dated.by}.`
      : runs
      ? 'A time limit may be running.'
      : before
      ? 'Something has to be settled before a plea.'
      : claimed
      ? 'A notice still has to be checked.'
      : meant
      ? 'Other matters stay open whatever happens here.'
      : v.again.length
      ? v.again[0].court
      : '';
  /* Leaves Court view for the row of that task on Case, or for the heading of the list where it has none in sight. */
  const toUrgent = () => {
    set({ court: false, tab: 'case', open: null });
    setTimeout(() => goTo(rowOf(meant ? [meant.key] : [], '.first h2'), 'instant'));
  };
  const now = kinds[page],
    lacks = leftAside(c, v.side),
    /* Which side it is stands before the name of the case, and in large type it stands there alone. */
    who = [v.side === 'offer' ? 'Offer' : 'As charged', !tight() && c.label.trim()].filter(Boolean).join(' · '),
    marks = marksOf(c, v.side),
    any = Object.keys(marks).length > 0,
    taken = lastTaken(c, v.side);
  /* What a paper calls a charge is too long for this line. It stands right above the figures. */
  const where = now.x
    ? v.views.length < 2
      ? countWords(now.x.charge).find(t => t.startsWith('Count ')) || 'Charge'
      : placeOf(now.x.id, v.views.indexOf(now.x) + 1, v.views.length)
    : now.totals
    ? 'All charges'
    : 'Plea colloquy';
  /* A page is named by its charge, and a button by the page it leads to: “Next, theft by unlawful taking, original count 3”. A turned page is said with its answer. */
  const nameOfPage = k => (k.x ? sayWhich(k.x, c, v.side) : k.totals ? 'Total exposure' : 'Plea colloquy'),
    leads = (word, k) =>
      word + (k ? ', ' + (k.x ? k.x.title[0] + ', ' + sayCount(k.x) : nameOfPage(k).toLowerCase()) : '');
  result(
    'court|' + c.id,
    now.x ? sayRow(now.x, { ...c, side: v.side }, [], true) : now.totals ? sayTotals(v) : nameOfPage(now),
  );
  const clear = any && (
    <button type="button" class="link" onClick={clearSaid}>
      Clear checks
    </button>
  );
  /* of: the charge the line belongs to, for the list of earlier checks. */
  const line = ({ key, of, ...x }) => (
    <Line
      {...x}
      on={!!marks[key]}
      onCheck={() => {
        tap();
        say(key, of ? `${of}: ${x.label}` : x.label);
      }}
    />
  );
  /* One step to the totals, and one step back to the charge that was on the screen. */
  const back = v.live.find(x => x.uid === from.current) || v.live[0],
    hop = totals && (
      <button
        type="button"
        class="link hop"
        aria-label={now.totals ? `Back to charge ${back.id}, ${back.title[0]}` : 'Totals, all charges'}
        onClick={() => go(now.totals ? kinds.findIndex(k => k.x === back) : kinds.findIndex(k => k.totals))}
      >
        {now.totals ? (innerWidth < 500 || tight() ? 'Charge ' : 'Back to charge ') + back.id : 'Totals'}
      </button>
    );
  return (
    <div class={'court' + (tight() ? ' big-type' : '')}>
      <header>
        <button type="button" class="round" aria-label="Close court view" onClick={() => set({ court: false })}>
          <X size={22} />
        </button>
        <p>
          <b>{where}</b>
          {who && <small>{who}</small>}
        </p>
        <span class="nav">
          {/* The words that say where a button leads are its name. The short one stands in for them where a reader does not follow the reference. */}
          <span id="court-previous" hidden>
            {leads('Previous', kinds[page - 1])}
          </span>
          <button
            type="button"
            class="round"
            aria-label="Previous"
            aria-labelledby="court-previous"
            aria-disabled={!page}
            onClick={() => go(page - 1)}
          >
            <ChevronLeft size={22} />
          </button>
          <span id="court-next" hidden>
            {leads('Next', kinds[page + 1])}
          </span>
          <button
            type="button"
            class="round"
            aria-label="Next"
            aria-labelledby="court-next"
            aria-disabled={page >= pages - 1}
            onClick={() => go(page + 1)}
          >
            <ChevronRight size={22} />
          </button>
        </span>
        {/* In large type on a phone only a day stands before the link, so that the answer below keeps its place. */}
        {(hop || soon) && (
          <div class="second">
            {hop}
            {soon && (
              <small class="soon">
                {(!tight() || dated) && nb(soon).replace(/\([^)]*\)/, t => t.replace(/ /g, '\u00a0')) + ' '}
                <button type="button" class="link" onClick={toUrgent}>
                  Urgent tasks
                </button>
              </small>
            )}
          </div>
        )}
      </header>
      <div class="pages" ref={box} role="group" aria-label="Charges, one to a page" onScroll={scrolled}>
        {kinds.map((k, i) => (
          <section class="page" role="group" aria-label={nameOfPage(k)} tabIndex={-1} inert={i !== page}>
            <div class="page-in">
              {k.x ? (
                <Charge
                  x={k.x}
                  basis={basisOf(c)}
                  bare={noReason(c, k.x)}
                  line={line}
                  clear={clear}
                  taken={taken}
                  lacks={lacks}
                  many={v.views.length > 1}
                  scale={scale}
                  onScale={() => setScale(!scale)}
                  openArea={a => setArea({ a, x: k.x })}
                />
              ) : k.totals ? (
                <Total v={v} lacks={lacks} />
              ) : (
                <Plea v={v} line={line} clear={clear} taken={taken} lacks={leftOffPlea(c, v.side)} />
              )}
            </div>
          </section>
        ))}
      </div>
      {area && (
        <AreaSheet
          a={area.a}
          title={area.x.title.filter(Boolean).join(': ')}
          boards={[]}
          onClose={() => setArea(null)}
        />
      )}
      <Voice />
    </div>
  );
}

/* Checks that were taken off, kept apart from the ones that count now. */
/* Whether these rules were approved, when they were checked, and what has changed since. */
function Basis() {
  return (
    <>
      {notice()} {nb(sourcesLine(useStore().current))}
    </>
  );
}
function Taken({ t }) {
  if (!t) return null;
  const why = [...new Set(t.why.filter(w => !['cleared', 'older'].includes(w)).map(w => WHY[w]))];
  return (
    <details class="taken">
      <summary>
        <span>
          {why.length
            ? `Something the earlier checks depended on has changed: ${why.join(', and ')}. Go over each item again.`
            : t.why.includes('older')
            ? `The earlier checks do not count now, because ${WHY.older}. Go over each item again.`
            : 'The earlier checks were cleared.'}
        </span>{' '}
        <b>
          Show {t.marks.length} earlier {t.marks.length === 1 ? 'check' : 'checks'}
        </b>
      </summary>
      <p class="foot">
        Made{' '}
        {t.at
          ? 'before ' + new Date(t.at).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })
          : 'earlier'}
        {t.hearing ? `, for a hearing on ${dayText(t.hearing)}` : ''}. They do not count now.
      </p>
      <ul>
        {t.marks.map(m => (
          <li>{nb(m)}</li>
        ))}
      </ul>
    </details>
  );
}
const Nothing = () => null;
/* One of the two figures that lead the page of a charge, with its name and what belongs to it. In large type on a phone the number comes first, and its name right after it. */
const Led = ({ cap, number, children }) => (
  <div class="led">
    {!tight() && cap}
    <p class="big">{number}</p>
    {tight() && cap}
    {children}
  </div>
);
/* The range, then the maximum, in one size, and once below them what both rest on. ask: what stands in place of a range. */
function Answer({ x, ask }) {
  const { range } = x,
    most = mostOf(x),
    /* The longer of the two decides about the size. A maximum in words is always long. */
    small = range?.small || !most.big || [range?.big || '', most.big].some(t => t.length > 8);
  return (
    <div class={'giant' + (small ? ' small' : '')}>
      {ask || (
        <Led
          cap={<RangeCap v={x} />}
          number={
            <>
              <strong aria-hidden="true">{range.big}</strong> <span aria-hidden="true">{range.unit}</span>
              <Aloud range={range} />
            </>
          }
        >
          {range.sub && (
            <p class="sub" aria-hidden={within(range) || range.either ? 'true' : undefined}>
              {nb(range.sub)}
            </p>
          )}
          {range.rest && (
            <p class="sub" aria-hidden="true">
              {nb(range.rest)}
            </p>
          )}
        </Led>
      )}
      <Led
        cap={<p class="cap">{most.name}</p>}
        number={
          <>
            {most.big && <strong>{most.big}</strong>} <span>{nb(most.unit || most.words)}</span>
          </>
        }
      >
        {most.more && <p class="sub">{nb(most.more)}</p>}
      </Led>
      <Assumes of={x} />
      {range && x.assumed && (
        <div class="under">
          <Applied v={x} />
        </div>
      )}
      <Stamp />
      <Figures v={x} rest />
      {range && <OtherRanges v={x} />}
    </div>
  );
}
/* Someone else can read this screen. The areas are therefore the ones that everyone gets: no answer about the person changes a word here. The Case page has the private view. */
const ANYONE = {};
function Charge({ x, basis, bare, line, clear, taken, lacks, many, scale, onScale, openArea }) {
  const c = useStore().current,
    all = notesFor(x, true),
    /* A DUI line that the entered history contradicts has rules to go over, and no figure (misfit.js). */
    shut = isClosed(x),
    keys = shut ? [] : [...all.filter(n => n.key && !n.stop), ...lineChoice(x, false, all)],
    marks = all.filter(n => n.change && n.stop),
    /* Days that do not fit each other, or that name no charge, leave the figures standing. So the notices about them are short here, in one place and with one way to the days, and the first figure stays in sight. */
    days = shut ? [] : x.alerts.filter(a => a.on),
    from = shut ? [] : figureSources(x.row, x.info),
    own = x.charge.own !== null && x.charge.own !== undefined,
    note = scoreNote(x),
    /* A charge whose law is not in this app has its notice here, and nothing to read out. */
    Cols = lacksLaw(x) ? Nothing : 'div',
    warn = all.find(n => n.lee),
    edit = words => (
      <button
        type="button"
        class="link"
        onClick={() => set({ court: false, tab: 'case', open: { uid: x.uid, court: true } })}
      >
        {words}
      </button>
    ),
    change = edit('Change it on the charge page'),
    ask = !x.range && (
      <p class="ask">
        {x.strip ? (
          <>The range needs a prior record score. {edit('Choose it on the charge page')}</>
        ) : (
          <>
            {needs(x)}. {/^Needs/.test(needs(x)) && change}
          </>
        )}
      </p>
    );
  const key = (label, value) => [x.uid, label, value].join('|');
  const figures = () => [
    [
      besideOrdinary(x.solo, 'maximum') ? 'Ordinary maximum sentence' : 'Maximum sentence',
      x.maxFull,
      null,
      null,
      altsOf(x.solo, 'maximum').flatMap(a => [`${altName(a)}: ${altText(a)}.`, a.also && a.also.text]),
    ],
    [
      besideOrdinary(x.solo, 'fine') ? 'Ordinary fine' : 'Fine',
      x.fine,
      null,
      null,
      altsOf(x.solo, 'fine').map(a => `${altName(a)}: ${altText(a)}.`),
    ],
    ...minimums(x).map((k, i) => [
      'Mandatory minimum',
      k.text,
      k.status,
      null,
      [...(i ? [] : floorsBeside(x.solo).map(a => `${altName(a)}: ${altText(a)}.`)), k.caution, k.cite],
    ]),
  ];
  const rows = [
    ...(shut ? [] : figures()),
    ...(x.row.entry
      ? byArea(x.consequences, ANYONE)
          .filter(a => a.list.length && !['sentencing', 'record'].includes(a.id))
          .map(a => [a.label, a.id === 'immigration' ? IMMIGRATION : a.headline, a.status, a])
      : []),
  ];
  return (
    <>
      <Dots
        as="p"
        class="where"
        list={[
          countName(x.charge),
          nb(nameOf(x.row)),
          gradeText(x.row.grade),
          x.row.entry &&
            x.row.ogs &&
            x.row.ogs.length < 4 &&
            'OGS ' + gravity(x) + (provisional(x) ? ' (provisional)' : ''),
          /* What the figures rest on stands before the figures. */
          x.strip &&
            (x.prs === null
              ? 'No prior record score'
              : `PRS ${x.prs}, ${own ? 'for this charge only' + (bare ? ', no reason entered' : '') : basis}`),
          !shut && openWords(x),
          !shut && noOffenseDay(x) && 'Offense date not entered',
        ]}
      />
      <h1 style={longest(x.title[0])}>
        {x.title[0]}
        {x.title[1] && <span> {x.title[1]}</span>}
      </h1>
      {notAdded(x) && <p class="notice">{nb(notAdded(x))}</p>}
      <Filed v={x} />
      {x.alerts
        .filter(a => !days.includes(a))
        .map(a => (
          <p class="notice stop">
            {nb(a.text)} <Cite cite={a.cite} /> <ReviewHistory n={a} />
          </p>
        ))}
      {days.length > 0 && (
        <p class="notice stop in-short">
          {nb(days.map(a => a.first).join(' '))} <ReviewHistory n={days[0]} />
        </p>
      )}
      {marks.map(n => (
        <p class="notice stop">
          {nb(n.text)} <Cite cite={n.cite} url={n.url} />
        </p>
      ))}
      {shut ? <p class="foot">{change}</p> : <Checks list={[duiClash(c, { live: [x] }, true)].filter(Boolean)} />}
      <Cols class="court-cols">
        <div class={scale ? 'scaled' : undefined}>
          {shut ? (
            <>
              {ask}
              <Stamp />
            </>
          ) : (
            <Answer x={x} ask={ask} />
          )}
          {x.strip && (
            <>
              {/* Without a range the table goes on right under the figures that say it. */}
              {x.range && <Assumes of={x} />}
              <PrsTable strip={x.strip} value={x.prs} led={!!x.lead} />
              {twoScores(x) && <p class="foot">{RANGES_USE}</p>}
              <StripNote strip={x.strip} />
              <p class="foot">Court view shows the case and does not change it. {change}</p>
              {note && (
                <p class="foot warn">
                  {nb(note.text)} <Cite cite={note.cite} url={note.url} />
                </p>
              )}
            </>
          )}
          <RangeNotes v={x} />
          {warn && (
            <p class="notice stop">
              {nb(warn.text)} <Cite cite={warn.cite} />
            </p>
          )}
          <KeyNotes list={keys} />
          <AggMit v={x} />
          <Scale v={x} open={scale} onFlip={onScale} />
          {!shut && <FactsShown v={x} change={change} />}
        </div>
        <div>
          <div class="head">
            <h2>On the record</h2>
            {clear}
          </div>
          <p class="hint">Check each one off as it is covered.</p>
          <Taken t={taken} />
          {!shut && <Assumes of={x} />}
          <ul class="say">
            {rows.map(([label, value, status, a, under]) =>
              line({
                key: key(label, value),
                of: many && 'Charge ' + x.id,
                label,
                value,
                status,
                open: a && (() => openArea(a)),
                under,
              }),
            )}
          </ul>
          {from.length > 0 && (
            <p class="foot sources">
              Statutes behind the figures:{' '}
              {from.map(k => (
                <Cite cite={k.cite} url={k.url} />
              ))}
            </p>
          )}
          {x.row.entry && (
            <p class="foot">
              <Basis /> Confirm every figure before you use it in court. No list of consequences is complete. “Depends”
              and “Review” turn on a fact or an open question. An area that is not listed has no rule in the app for
              this charge. Programs, supervision and record clearing are on the Case page.
            </p>
          )}
          {x.gap && (
            <p class="foot">
              {nb(x.gap.text)} <Cite cite={x.gap.cite} url={x.gap.url} />
            </p>
          )}
          {!x.row.entry && <p class="foot">{bareNote({ bare: [x.id], views: [x] })}</p>}
          {lacks && <p class="foot">{nb(lacks)}</p>}
        </div>
      </Cols>
    </>
  );
}
/* Which of the charges in the totals have no day of the offense. A day can stand on each charge, so the one of the case alone does not answer that. */
function undated(v) {
  const all = countedIn(v).filter(x => !x.row.none),
    l = all.filter(noOffenseDay);
  return (
    l.length > 0 && 'Offense date not entered' + (l.length < all.length ? ' for ' + chargesOf(l.map(x => x.id)) : '')
  );
}
/* What the totals rest on: the score, and what is still open about the counts [readers' review, 3]. */
function restsOn(c, v) {
  const on = v.live.filter(x => x.strip && x.counted),
    scores = on.map(x => (x.prs === null ? 'not chosen' : x.prs)),
    open = on.map(openWords);
  return [
    on.length > 0 &&
      (new Set(scores).size > 1
        ? 'PRS by charge: ' + scores.join(', ')
        : on[0].prs === null
        ? 'No prior record score'
        : `PRS ${on[0].prs}, ${basisOf(c)}`),
    ['History open', 'A fact is open', 'Two scores'].find(t => open.includes(t)),
    undated(v),
  ];
}
function Total({ v, lacks }) {
  const c = useStore().current,
    t = v.totals,
    n = t.counted.length;
  return (
    <>
      <Dots as="p" class="where" list={[`${n} ${n === 1 ? 'charge' : 'charges'} in the totals`, ...restsOn(c, v)]} />
      {notInTotals(v) && <p class="where">{nb(notInTotals(v))}</p>}
      <h1>Total exposure</h1>
      {lacks && <p class="notice stop">{nb(lacks)}</p>}
      <Shut v={v} />
      {scopeLine(v) && <p class="notice stop">{nb(scopeLine(v))}</p>}
      <Checks list={firstChecks(c, v, { open: true })} />
      <div class="court-totals">
        {orderOf(t.rows)
          .map(k => t.rows.find(r => r.key === k))
          .filter(Boolean)
          .map(r => {
            /* A range without a conviction that the entered score still counts comes first, and the ordinary one follows under its own name. */
            const all = linesOf(r),
              lead = r.key === 'range' && recounted(all);
            return { r, first: lead || r, rest: lead ? all.filter(a => a !== lead) : all.filter(a => a.alt), lead };
          })
          .map(({ r, first, rest, lead }) => (
            <div>
              <h2>{r.label}</h2>
              <Assumes of={countedIn(v)} />
              {lead && <p class="foot">{nb(lead.name)}</p>}
              {first.both || first.together === first.apart ? (
                <p>
                  <Years t={first.both || first.together} />
                </p>
              ) : (
                <>
                  <p>
                    <small>Concurrent</small>
                    <Years t={first.together} />
                  </p>
                  <p>
                    <small>Consecutive</small>
                    <Years t={first.apart} />
                  </p>
                </>
              )}
              {first.gaps.map(g => (
                <p class="foot">{nb(g)}</p>
              ))}
              {rest.map(a => (
                <p class="alt">
                  <small>{nb(a.name)}</small>
                  {a.both || a.together === a.apart ? (
                    <Years t={a.both || a.together} />
                  ) : (
                    <>
                      <span>
                        <small>Concurrent</small>
                        <Years t={a.together} />
                      </span>
                      <span>
                        <small>Consecutive</small>
                        <Years t={a.apart} />
                      </span>
                    </>
                  )}
                  {a.gaps.map(g => (
                    <small>{nb(g)}</small>
                  ))}
                </p>
              ))}
              {r.key === 'maximum' &&
                [...v.notes.filter(n => !n.closed), ...openFigures(v).filter(n => !n.stop)].map(n => (
                  <p class="foot">
                    {nb(n.text)} <Cite cite={n.cite} url={n.url} />
                  </p>
                ))}
            </div>
          ))}
      </div>
      <Stamp />
      <p class="foot">
        <Basis /> Confirm every figure before you use it in court.
      </p>
    </>
  );
}
/* The items come from plea.js, for the day of the hearing. Without that day there is nothing to check off. */
const Title = ({ level, children }) => (level === 3 ? <h3 class="group-title">{children}</h3> : <h2>{children}</h2>);
function Plea({ v, line, clear, taken, lacks }) {
  const p = plea(v),
    links = linksOf(v),
    /* Every source that an item names and that has an address, once. */
    sourcesOf = i => {
      const l = (i.value || []).flatMap(t => parts(t, links).filter(x => typeof x !== 'string'));
      return l.filter((x, n) => l.findIndex(y => y.text === x.text) === n);
    },
    /* The sheet closes to this page again (Case.jsx). */
    enter = words => (
      <button
        type="button"
        class="link"
        onClick={() => set({ court: false, tab: 'case', open: null, held: { case: 'plea', court: true } })}
      >
        {words}
      </button>
    ),
    group = still => g =>
      (
        <section>
          <Title level={still ? 3 : 2}>
            {g.title} {g.cite && <cite>{nb(g.cite)}</cite>}
          </Title>
          {g.note && <p class="hint">{nb(g.note)}</p>}
          {g.items.length > 0 && (
            <ul class="say plea">
              {g.items.map(i =>
                line({
                  key: ['plea', i.id, ...(i.value || [])].join('|'),
                  of: 'Plea',
                  label: i.label,
                  cite: i.cite,
                  value: i.value,
                  sources: sourcesOf(i),
                  rests: i.rests,
                  still,
                }),
              )}
            </ul>
          )}
        </section>
      ),
    columns = (l, still) => (
      <div class="court-cols">
        <div>{l.slice(0, Math.ceil(l.length / 2)).map(group(still))}</div>
        <div>{l.slice(Math.ceil(l.length / 2)).map(group(still))}</div>
      </div>
    ),
    rule = version => (
      <>
        {nb(version.name)}. <Cite cite={version.cite} url={version.url} />
        {version.note && ' ' + version.note}
      </>
    );
  return (
    <>
      <div class="head">
        <h1>Plea colloquy</h1>
        {p.version && clear}
      </div>
      {p.ask ? (
        <>
          <p class="notice stop">{nb(p.ask)}</p>
          <p>{enter(p.enter ? 'Enter the hearing date' : 'Change the plea hearing')}</p>
          <Taken t={taken} />
          {p.both && (
            <>
              <p class="hint">{p.hold}</p>
              {lacks && <p class="notice stop">{nb(lacks)}</p>}
              {p.both.map(b => (
                <section class="version" data-version={b.version.id} key={b.version.id}>
                  <h2>{nb(b.version.heading)}</h2>
                  <p class="hint">
                    <Cite cite={b.version.cite} url={b.version.url} /> {b.version.note}
                  </p>
                  {columns(b.groups, true)}
                </section>
              ))}
            </>
          )}
        </>
      ) : (
        <>
          <p class="version-head">{nb(p.version.heading)}</p>
          <p class="hint">
            What the rule asks the record to show, with {v.side === 'offer' ? 'the offer’s' : 'this case’s'} figures
            {v.left.length > 0 && ` for ${chargesOf(v.live.map(x => x.id))}`}. Hearing on {nb(dayText(v.hearing))}:{' '}
            {rule(p.version)}
          </p>
          {/* The key to the check marks, in words: a mark here would look like an item that is done. */}
          <p class="hint key">A check mark means: {CHECKED}</p>
          <p class="hint">
            It means only that you reviewed the item. It does not show that the plea is valid.{' '}
            {enter('Change the hearing or the agreement')}
          </p>
          {lacks && <p class="notice stop">{nb(lacks)}</p>}
          <Taken t={taken} />
          {columns(p.groups)}
        </>
      )}
      <p class="foot">
        <Basis /> Confirm every figure before you use it in court.
      </p>
    </>
  );
}
