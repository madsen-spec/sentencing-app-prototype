import { useLayoutEffect, useRef } from 'preact/hooks';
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
  scoreNote,
  chargesOf,
  bareNote,
  altsOf,
  altName,
  altText,
  floorsBeside,
  linesOf,
  basisOf,
  nb,
  IMMIGRATION,
} from '../model.js';
import { leftAside, leftOffPlea } from '../settle.js';
import { notice } from '../approval.js';
import { isClosed, sourcesLine } from '../currency.js';
import { figureSources } from '../../engine/notes.mjs';
import { useMinute } from './DoFirst.jsx';
import {
  AggMit,
  Cite,
  Dots,
  ExposureBar,
  KeyNotes,
  OtherRanges,
  Pill,
  PrsTable,
  RangeCap,
  RangeNotes,
  Years,
} from '../ui.jsx';
import { Aloud, Figures, within } from '../figures.jsx';
import { placeOf, sayCount, sayRow, sayTotals, sayWhich } from '../spoken.js';
import { FactsShown } from './Facts.jsx';
import { Shut, openFigures } from './Currency.jsx';
import { AreaSheet } from './AreaSheet.jsx';
import { plea } from '../plea.js';
import { lastTaken, marksOf, WHY } from '../checks.js';
import { dayText } from './Answers.jsx';
import { NOT_ADDED, notInTotals } from '../ended.js';
import { calm, keepAwake, tap } from '../platform.js';
import { longest } from '../room.js';
import { Voice, useResult } from '../voice.jsx';

/* One charge per page, in type that reads at arm's length, then the totals and the plea. */
export function Court() {
  const s = useStore(),
    c = s.current,
    v = caseView(c),
    box = useRef(),
    [area, setArea] = useHeld('court', null),
    result = useResult('.court'),
    totals = pleaPage(v) > v.live.length;
  const kinds = [...v.live.map(x => ({ x })), ...(totals ? [{ totals: true }] : []), { plea: true }],
    pages = kinds.length,
    page = Math.min(c.page || 0, pages - 1),
    at = useRef({ n: page, w: 0 }),
    turn = useRef();
  /* The arrows turn pages from anywhere but a control that uses them itself. */
  useLayoutEffect(() => {
    keepAwake(true);
    const k = e => {
      if (window.__closeSheet || e.defaultPrevented) return;
      if (e.key === 'Escape') set({ court: false });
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
    el.scrollTo({ left: n * el.clientWidth, behavior: calm() ? 'instant' : 'smooth' });
  };
  turn.current = go;
  /* Someone else can read this screen, so it names the time and the section, never the reason. */
  /* The section of a gun, custody or protection order rule would give the reason away, so there only the time is named. */
  const urgent = v.duties.filter(d => d.now),
    dated = urgent.find(d => d.due && ['overdue', 'due'].includes(d.status)),
    stands = l => urgent.some(d => l.includes(d.status)),
    soon = dated
      ? dated.area === 'children'
        ? `${dated.status === 'overdue' ? 'A notice was due' : 'Notice due'} by ${dated.by}. ${dated.duty.cite}`
        : `${dated.status === 'overdue' ? 'A step was due' : 'A step is due'} by ${dated.by}. See Do first on Case.`
      : stands(['open', 'counsel', 'ask', 'check'])
      ? 'A time limit may be running. See Do first on Case.'
      : stands(['plea'])
      ? 'Something has to be settled before a plea. See Do first on Case.'
      : urgent.length
      ? 'Other matters stay open whatever happens here. See Do first on Case.'
      : '';
  const now = kinds[page],
    lacks = leftAside(c, v.side),
    who = [v.side === 'offer' && 'Offer', c.label.trim()].filter(Boolean).join(' · '),
    marks = marksOf(c, v.side),
    any = Object.keys(marks).length > 0,
    taken = lastTaken(c, v.side);
  const where = now.x
    ? v.views.length < 2
      ? now.x.charge.count
        ? 'Count ' + now.x.charge.count
        : 'Charge'
      : placeOf(now.x.id, v.views.indexOf(now.x) + 1, v.views.length)
    : now.totals
    ? 'All charges'
    : 'Plea colloquy';
  /* A page is named by its charge, and a button by the page it leads to: “Next, theft by unlawful taking, original count 3”. A turned page is said with its answer. */
  const nameOfPage = k => (k.x ? sayWhich(k.x, c, v.side) : k.totals ? 'Total exposure' : 'Plea colloquy'),
    leads = (word, k) =>
      word + (k ? ', ' + (k.x ? k.x.title[0] + ', ' + sayCount(k.x) : nameOfPage(k).toLowerCase()) : '');
  result('court|' + c.id, now.x ? sayRow(now.x, { ...c, side: v.side }) : now.totals ? sayTotals(v) : nameOfPage(now));
  const clear = any && (
    <button type="button" class="link" onClick={clearSaid}>
      Clear checks
    </button>
  );
  /* of: the charge the line belongs to, for the list of earlier checks. */
  const line = ({ key, of, label, cite, value, status, open, under = [] }) => (
    <li>
      <button
        type="button"
        class="say-main"
        aria-pressed={!!marks[key]}
        onClick={() => {
          tap();
          say(key, of ? `${of}: ${label}` : label);
        }}
      >
        <i>{marks[key] && <Check size={18} strokeWidth={3} aria-hidden="true" />}</i>
        <span class="rt">
          <span class="rl">
            <b>
              {nb(label)} {cite && <cite>{nb(cite)}</cite>}
            </b>
            {status && status !== 'none' && <Pill status={status} />}
          </span>
          {[].concat(value || []).map(t => (
            <em>{nb(t)}</em>
          ))}
          {under.filter(Boolean).map(t => (
            <small>{nb(t)}</small>
          ))}
        </span>
      </button>
      {open && (
        <button type="button" class="say-more" aria-label={'Details: ' + label} onClick={open}>
          <Info size={20} aria-hidden="true" />
        </button>
      )}
    </li>
  );
  return (
    <div class="court" role="dialog" aria-modal="true" aria-label="Court view">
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
        {soon && <small class="soon">{nb(soon)}</small>}
      </header>
      <div class="pages" ref={box} role="group" aria-label="Charges, one to a page" onScroll={scrolled}>
        {kinds.map((k, i) => (
          <section class="page" role="group" aria-label={nameOfPage(k)} tabIndex={-1} inert={i !== page}>
            <div class="page-in">
              {k.x ? (
                <Charge
                  x={k.x}
                  profile={c.profile}
                  basis={basisOf(c)}
                  line={line}
                  clear={clear}
                  taken={taken}
                  lacks={lacks}
                  many={v.views.length > 1}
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
          boards={c.profile.licensed ? c.profile.boards : []}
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
  const why = t.why.filter(w => w !== 'cleared').map(w => WHY[w]);
  return (
    <details class="taken">
      <summary>
        {why.length ? (
          <span>
            Something the earlier checks depended on has changed: {why.join(', and ')}. Go over each item again.
          </span>
        ) : (
          <span>The earlier checks were cleared.</span>
        )}{' '}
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
function Charge({ x, profile, basis, line, clear, taken, lacks, many, openArea }) {
  const all = notesFor(x, true),
    keys = all.filter(n => n.key && !n.stop),
    marks = all.filter(n => n.change && n.stop),
    from = figureSources(x.row, x.info),
    own = x.charge.own !== null && x.charge.own !== undefined,
    note = scoreNote(x),
    /* A charge whose law is not in this app has its notice here, and nothing to read out. */
    Cols = isClosed(x) ? Nothing : 'div',
    warn = x.row.ogs === 'H5' && notesFor(x).find(n => n.stop && /H5/.test(n.text)),
    change = (
      <button type="button" class="link" onClick={() => set({ court: false, tab: 'case', open: { uid: x.uid } })}>
        Change it on the charge page
      </button>
    );
  const key = (label, value) => [x.uid, label, value].join('|');
  const rows = [
    [
      altsOf(x.solo, 'maximum').length ? 'Ordinary maximum sentence' : 'Maximum sentence',
      x.maxFull,
      null,
      null,
      altsOf(x.solo, 'maximum').flatMap(a => [`${altName(a)}: ${altText(a)}.`, a.also && a.also.text]),
    ],
    [
      altsOf(x.solo, 'fine').length ? 'Ordinary fine' : 'Fine',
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
    ...(x.row.entry
      ? byArea(x.consequences, profile)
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
          x.charge.count && 'Count ' + x.charge.count,
          nb(nameOf(x.row)),
          gradeText(x.row.grade),
          x.row.entry &&
            x.row.ogs &&
            x.row.ogs.length < 4 &&
            'OGS ' + x.row.ogs + (provisional(x) ? ' (provisional)' : ''),
        ]}
      />
      <h1 style={longest(x.title[0])}>
        {x.title[0]}
        {x.title[1] && <span> {x.title[1]}</span>}
      </h1>
      {NOT_ADDED[x.outcome] && <p class="notice">{nb(NOT_ADDED[x.outcome])}</p>}
      {x.alerts.map(a => (
        <p class="notice stop">
          {nb(a.text)} <Cite cite={a.cite} />
        </p>
      ))}
      {marks.map(n => (
        <p class="notice stop">
          {nb(n.text)} <Cite cite={n.cite} url={n.url} />
        </p>
      ))}
      {isClosed(x) && <p class="foot">{change}</p>}
      <Cols class="court-cols">
        <div>
          {x.strip && (
            <p class="cap">
              {x.prs === null
                ? 'No prior record score is set'
                : `Prior record score ${x.prs}, ${own ? 'for this charge only' : basis}`}
            </p>
          )}
          {x.range ? (
            <div class="giant">
              <RangeCap v={x} />
              <p>
                <strong class={x.range.small || x.range.big.length > 6 ? 'small' : ''} aria-hidden="true">
                  {x.range.big}
                </strong>
                <Aloud range={x.range} />
                <Dots
                  as="span"
                  list={[
                    <span aria-hidden="true">{x.range.unit}</span>,
                    within(x.range) ? <span aria-hidden="true">{nb(x.range.sub)}</span> : nb(x.range.sub),
                  ]}
                />
              </p>
              <OtherRanges v={x} />
              <Figures v={x} />
            </div>
          ) : (
            <p class="ask">
              {x.strip ? (
                'The range needs a prior record score.'
              ) : (
                <>
                  {needs(x)}. {/^Needs/.test(needs(x)) && change}
                </>
              )}
            </p>
          )}
          {x.strip && (
            <>
              <PrsTable strip={x.strip} value={x.prs} />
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
          <ExposureBar bar={x.bar} range={x.range} min={x.min.text} />
          <AggMit v={x} />
          <FactsShown v={x} change={change} />
        </div>
        <div>
          <div class="head">
            <h2>On the record</h2>
            {clear}
          </div>
          <p class="hint">Check each one off as it is covered.</p>
          <Taken t={taken} />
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
function Total({ v, lacks }) {
  const t = v.totals,
    n = t.counted.length;
  return (
    <>
      <p class="where">
        {n} {n === 1 ? 'charge' : 'charges'} in the totals. {nb(notInTotals(v))}
      </p>
      <h1>Total exposure</h1>
      {lacks && <p class="notice stop">{nb(lacks)}</p>}
      <Shut v={v} />
      <div class="court-totals">
        {['maximum', 'range', 'probation', 'minimum', 'fine']
          .map(k => t.rows.find(r => r.key === k))
          .filter(Boolean)
          .map(r => (
            <div>
              <h2>{r.label}</h2>
              {r.both || r.together === r.apart ? (
                <p>
                  <Years t={r.both || r.together} />
                </p>
              ) : (
                <>
                  <p>
                    <small>Concurrent</small>
                    <Years t={r.together} />
                  </p>
                  <p>
                    <small>Consecutive</small>
                    <Years t={r.apart} />
                  </p>
                </>
              )}
              {r.gaps.map(g => (
                <p class="foot">{nb(g)}</p>
              ))}
              {linesOf(r)
                .filter(a => a.alt)
                .map(a => (
                  <p class="alt">
                    <small>{nb(a.name)}</small>
                    {a.both || a.together === a.apart ? (
                      <Years t={a.both || a.together} />
                    ) : (
                      <>
                        <span>
                          <Years t={a.together} how="concurrent" />
                        </span>
                        <span>
                          <Years t={a.apart} how="consecutive" />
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
      <p class="foot">
        <Basis /> Confirm every figure before you use it in court.
      </p>
    </>
  );
}
/* The items come from plea.js, for the day of the hearing. Without that day there is nothing to check off. */
function Plea({ v, line, clear, taken, lacks }) {
  const p = plea(v),
    enter = words => (
      <button type="button" class="link" onClick={() => set({ court: false, tab: 'case', held: { case: 'plea' } })}>
        {words}
      </button>
    ),
    group = g => (
      <section>
        <h2>
          {g.title} {g.cite && <cite>{nb(g.cite)}</cite>}
        </h2>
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
              }),
            )}
          </ul>
        )}
      </section>
    ),
    half = Math.ceil(p.groups.length / 2);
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
        </>
      ) : (
        <>
          <p class="hint">
            What the rule asks the record to show, with {v.side === 'offer' ? 'the offer’s' : 'this case’s'} figures
            {v.left.length > 0 && ` for ${chargesOf(v.live.map(x => x.id))}`}. Hearing on {nb(dayText(v.hearing))}:{' '}
            {nb(p.version.name)}. <Cite cite={p.version.cite} url={p.version.url} />
            {p.version.note && ' ' + p.version.note}
          </p>
          <p class="hint">
            A check here is a reminder. It does not show that the plea is valid.{' '}
            {enter('Change the hearing or the agreement')}
          </p>
          {lacks && <p class="notice stop">{nb(lacks)}</p>}
          <Taken t={taken} />
          <div class="court-cols">
            <div>{p.groups.slice(0, half).map(group)}</div>
            <div>{p.groups.slice(half).map(group)}</div>
          </div>
        </>
      )}
      <p class="foot">
        <Basis /> Confirm every figure before you use it in court.
      </p>
    </>
  );
}
