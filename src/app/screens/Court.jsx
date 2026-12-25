import { useLayoutEffect, useRef } from 'preact/hooks';
import { X, ChevronLeft, ChevronRight, Check, Info } from 'lucide-preact';
import { useStore, useHeld, set, setPrs, patchCharge, say, clearSaid, setPage } from '../store.js';
import {
  caseView,
  byArea,
  nameOf,
  gradeText,
  minimums,
  needs,
  notesFor,
  pleaPage,
  scoreNote,
  chargesOf,
  bareNote,
  beneath,
  nb,
  IMMIGRATION,
} from '../model.js';
import { DRAFT, SOURCES } from '../data.js';
import { figureSources } from '../../engine/notes.mjs';
import { AggMit, Cite, Dots, ExposureBar, KeyNotes, Pill, PrsStrip, RangeCap, RangeNotes, Years } from '../ui.jsx';
import { Facts, Weapon } from './Facts.jsx';
import { AreaSheet } from './AreaSheet.jsx';
import { plea, RULE, SOON } from '../plea.js';
import { calm, keepAwake, tap } from '../platform.js';

/* One charge per page, in type that reads at arm's length, then the totals and the plea. */
export function Court({ roomy }) {
  const s = useStore(),
    c = s.current,
    v = caseView(c),
    box = useRef(),
    [area, setArea] = useHeld('court', null),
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
  const now = kinds[page],
    who = [v.side === 'offer' && 'Offer', c.label.trim()].filter(Boolean).join(' · '),
    said = c.said || {},
    any = Object.keys(said).length > 0;
  const where = now.x
    ? v.views.length < 2
      ? now.x.charge.count
        ? 'Count ' + now.x.charge.count
        : 'Charge'
      : `Charge ${now.x.id} of ${v.views.length}`
    : now.totals
    ? 'All charges'
    : 'Plea colloquy';
  const clear = any && (
    <button type="button" class="link" onClick={clearSaid}>
      Clear checks
    </button>
  );
  const line = (key, label, value, status, open, under = []) => (
    <li>
      <button
        type="button"
        class="say-main"
        aria-pressed={!!said[key]}
        onClick={() => {
          tap();
          say(key);
        }}
      >
        <i>{said[key] && <Check size={18} strokeWidth={3} aria-hidden="true" />}</i>
        <span class="rt">
          <span class="rl">
            <b>{label}</b>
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
          <b aria-live="polite">{where}</b>
          {who && <small>{who}</small>}
        </p>
        <span class="nav">
          <button type="button" class="round" aria-label="Previous" aria-disabled={!page} onClick={() => go(page - 1)}>
            <ChevronLeft size={22} />
          </button>
          <button
            type="button"
            class="round"
            aria-label="Next"
            aria-disabled={page >= pages - 1}
            onClick={() => go(page + 1)}
          >
            <ChevronRight size={22} />
          </button>
        </span>
      </header>
      <div class="pages" ref={box} role="group" aria-label="Charges, one to a page" onScroll={scrolled}>
        {kinds.map((k, i) => (
          <section class="page" tabIndex={-1} inert={i !== page}>
            <div class="page-in">
              {k.x ? (
                <Charge
                  x={k.x}
                  profile={c.profile}
                  roomy={roomy}
                  line={line}
                  clear={clear}
                  openArea={a => setArea({ a, x: k.x })}
                />
              ) : k.totals ? (
                <Total v={v} />
              ) : (
                <Plea v={v} line={line} clear={clear} />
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
    </div>
  );
}

function Charge({ x, profile, roomy, line, clear, openArea }) {
  const keys = notesFor(x, true).filter(n => n.key && !n.stop),
    from = figureSources(x.row, x.info),
    own = x.charge.own !== null && x.charge.own !== undefined,
    note = scoreNote(x),
    warn = x.row.ogs === 'H5' && notesFor(x).find(n => n.stop && /H5/.test(n.text)),
    change = f =>
      patchCharge(x.uid, c => {
        c.facts = { ...c.facts, ...f };
      });
  const score = p =>
      own
        ? patchCharge(x.uid, c => {
            c.own = p;
          })
        : setPrs(p),
    key = (label, value) => [x.uid, label, value].join('|');
  const rows = [
    ['Maximum sentence', x.maxFull],
    ['Fine', x.fine],
    ...minimums(x).map(k => ['Mandatory minimum', k.text, k.status, null, [k.caution, k.cite]]),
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
          x.row.entry && x.row.ogs.length < 4 && 'OGS ' + x.row.ogs,
        ]}
      />
      <h1>
        {x.title[0]}
        {x.title[1] && <span> {x.title[1]}</span>}
      </h1>
      {x.alerts.map(a => (
        <p class="notice stop">
          {nb(a.text)} <Cite cite={a.cite} />
        </p>
      ))}
      <div class="court-cols">
        <div>
          {x.strip && (
            <>
              <p class="cap">Prior record score{own && ', this charge only'}</p>
              <PrsStrip strip={x.strip} value={x.prs} onChange={score} />
              {own && <p class="foot">This charge is scored separately. The other charges keep the case score.</p>}
              {note && (
                <p class="foot warn">
                  {note.text} <Cite cite={note.cite} />
                </p>
              )}
            </>
          )}
          {x.range ? (
            <div class="giant">
              <RangeCap v={x} />
              <p aria-live="polite">
                <strong class={x.range.small || x.range.big.length > 6 ? 'small' : ''}>{x.range.big}</strong>
                <Dots as="span" list={[x.range.unit, nb(x.range.sub)]} />
              </p>
              {!roomy && <p class="beneath">{nb(beneath(x))}</p>}
              <RangeNotes v={x} />
            </div>
          ) : (
            <p class="ask">
              {x.strip
                ? 'Choose a prior record score.'
                : needs(x) + (/^Needs/.test(needs(x)) ? '. Set it on the charge.' : '.')}
            </p>
          )}
          {warn && (
            <p class="notice stop">
              {nb(warn.text)} <Cite cite={warn.cite} />
            </p>
          )}
          <KeyNotes list={keys} />
          <Weapon v={x} onChange={change} />
          <ExposureBar bar={x.bar} range={x.range} min={x.min.text} />
          <AggMit v={x} />
          <Facts v={x} onChange={change} folded={!roomy} rest />
        </div>
        <div>
          <div class="head">
            <h2>On the record</h2>
            {clear}
          </div>
          <p class="hint">Check each one off as it is covered.</p>
          <ul class="say">
            {rows.map(([label, value, status, a, under]) =>
              line(key(label, value), label, value, status, a && (() => openArea(a)), under),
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
              {DRAFT} {nb(SOURCES)} Confirm every figure before you use it in court. No list of consequences is
              complete. “Depends” and “Review” turn on a fact or an open question. An area that is not listed has no
              rule in the app for this charge. Programs, supervision and record clearing are on the Case page.
            </p>
          )}
          {x.gap && (
            <p class="foot">
              {nb(x.gap.text)} <Cite cite={x.gap.cite} url={x.gap.url} />
            </p>
          )}
          {!x.row.entry && <p class="foot">{bareNote({ bare: [x.id], views: [x] })}</p>}
        </div>
      </div>
    </>
  );
}
function Total({ v }) {
  const t = v.totals,
    n = t.counted.length;
  return (
    <>
      <p class="where">
        {n} {n === 1 ? 'charge' : 'charges'} counted{t.left.length > 0 && `. Not counted: ${t.left.join(', ')}`}
      </p>
      <h1>Total exposure</h1>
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
              {r.key === 'maximum' &&
                v.notes.map(n => (
                  <p class="foot">
                    {nb(n.text)} <Cite cite={n.cite} url={n.url} />
                  </p>
                ))}
            </div>
          ))}
      </div>
      <p class="foot">
        {DRAFT} {nb(SOURCES)} Confirm every figure before you use it in court.
      </p>
    </>
  );
}
function Plea({ v, line, clear }) {
  const [first, ...rest] = plea(v),
    group = g => (
      <section>
        <h2>
          {g.title} <cite>{nb(g.cite)}</cite>
        </h2>
        <ul class="say plea">
          {g.items.map(([id, label, value]) => line(['plea', id, ...(value || [])].join('|'), label, value))}
        </ul>
      </section>
    );
  return (
    <>
      <div class="head">
        <h1>Plea colloquy</h1>
        {clear}
      </div>
      <p class="hint">
        What the rule requires the record to show, with {v.side === 'offer' ? 'the offer’s' : 'this case’s'} figures
        {v.left.length > 0 && ` for ${chargesOf(v.live.map(x => x.id))}`}. <Cite cite={RULE.cite} url={RULE.url} />{' '}
        {nb(SOON())}
      </p>
      <div class="court-cols">
        <div>{group(first)}</div>
        <div>{rest.map(group)}</div>
      </div>
      <p class="foot">
        {DRAFT} {nb(SOURCES)} Confirm every figure before you use it in court.
      </p>
    </>
  );
}
