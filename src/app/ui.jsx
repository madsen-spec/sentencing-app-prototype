import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { createPortal } from 'preact/compat';
import {
  Crosshair,
  Car,
  MapPin,
  Plane,
  Award,
  Briefcase,
  House,
  Route,
  FileCheck,
  X,
  ExternalLink,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
} from 'lucide-preact';
import { STATUS } from './areas.js';
import { calm, tap } from './platform.js';
import { clearToast, state } from './store.js';
import { EDITION, HOURS, Limits, maxNote, nb, rcNote } from './model.js';

const ICONS = { Crosshair, Car, MapPin, Plane, Award, Briefcase, House, Route, FileCheck };
export const AreaIcon = ({ name }) => {
  const I = ICONS[name];
  return I ? <I size={20} strokeWidth={1.75} aria-hidden="true" /> : null;
};

/* Short facts on one line with a dot between them. Each dot stands in the gap before its fact, so where the line breaks the edge cuts it off and none is left hanging. */
export const Dots = ({ as: T = 'small', list, ...o }) => (
  <T {...o} class={'dots' + (o.class ? ' ' + o.class : '')}>
    {list.filter(Boolean).map(x => (
      <span>{x}</span>
    ))}
  </T>
);
export const Pill = ({ status }) => <span class={'pill ' + status}>{STATUS[status]}</span>;

export function Segmented({ label, value, options, onChange, disabled }) {
  const box = useRef();
  const move = ev => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key];
    if (!d) return;
    ev.preventDefault();
    const i = Math.max(
        0,
        options.findIndex(o => o[0] === value),
      ),
      n = (i + d + options.length) % options.length;
    onChange(options[n][0]);
    box.current.children[n].focus();
  };
  return (
    <div class="segmented" role="radiogroup" aria-label={label} ref={box} onKeyDown={move}>
      {options.map(([v, words, under], i) => (
        <button
          type="button"
          role="radio"
          aria-checked={v === value}
          tabIndex={v === value || (i === 0 && !options.some(o => o[0] === value)) ? 0 : -1}
          disabled={disabled && v !== options[0][0]}
          onClick={() => {
            tap();
            onChange(v);
          }}
        >
          {words}
          {under && <small>{under}</small>}
        </button>
      ))}
    </div>
  );
}
export function Switch({ label, why, cite, checked, onChange, disabled }) {
  return (
    <label class={'switch-row' + (disabled ? ' off' : '')}>
      <span>
        <b>{label}</b>
        {why && (
          <small>
            {nb(why)}
            {cite && (
              <>
                {' '}
                <cite>{nb(cite)}</cite>
              </>
            )}
          </small>
        )}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={e => {
          tap();
          onChange(e.currentTarget.checked);
        }}
      />
    </label>
  );
}
/* The arrow stays on the line where the citation ends. */
const Arrowed = ({ t }) => {
  const at = Math.max(t.lastIndexOf(' '), t.lastIndexOf('\u00a0')) + 1;
  return (
    <>
      {t.slice(0, at)}
      <span class="tail">
        {t.slice(at)}
        <ExternalLink size={13} aria-hidden="true" />
      </span>
    </>
  );
};
export const Cite = ({ cite, url }) =>
  !cite ? null : /^https:\/\//.test(url || '') ? (
    <a class="cite" href={url} target="_blank" rel="noopener noreferrer">
      <Arrowed t={nb(cite)} />
    </a>
  ) : (
    <cite class="cite">{nb(cite)}</cite>
  );

/* The row of the matrix for this charge doubles as the control that picks the prior record score. */
export function PrsStrip({ strip, value, onChange, label = 'Prior record score' }) {
  const box = useRef();
  const move = ev => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key];
    if (!d) return;
    ev.preventDefault();
    const n = value === null ? 0 : Math.max(0, Math.min(4, +value + d));
    onChange(String(n));
    box.current.children[n].focus();
  };
  return (
    <div
      class={'prs' + (strip && strip.some(c => c.text.length > 6) ? ' long' : '')}
      role="radiogroup"
      aria-label={label}
      ref={box}
      onKeyDown={move}
    >
      {[0, 1, 2, 3, 4].map(p => {
        const c = strip && strip[p],
          on = value === String(p);
        return (
          <button
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on || (value === null && p === 0) ? 0 : -1}
            aria-label={`Prior record score ${p}${
              !c ? '' : `, ${c.text}${c.printed !== c.text ? ', matrix prints ' + c.printed : ''}, level ${c.level}`
            }`}
            onClick={() => {
              tap();
              onChange(String(p));
            }}
          >
            <span class="n">{p}</span>
            {c && <span class="t">{c.text.replace(/–/g, '–\u2060').replace(/ (?=(?:P|RC)\b)/g, '\u00a0')}</span>}
          </button>
        );
      })}
    </div>
  );
}

const term = m =>
  m >= 24 && m % 12 === 0
    ? m / 12 + ' years'
    : m < 1
    ? Math.round(m * 30) + ' days'
    : m === 12
    ? '1 year'
    : Math.round(m * 10) / 10 + (m === 1 ? ' month' : ' months');
/* Everything the court can do on this count, drawn to scale from zero to the statutory maximum. The red mark carries the printed minimum. */
export function ExposureBar({ bar, range, min }) {
  if (!bar) return null;
  if (bar.life)
    return (
      <div class="expo">
        <div class="track">
          <i class="life" />
        </div>
        <div class="scale">
          <span>0</span>
          <span>Life</span>
        </div>
      </div>
    );
  const pc = m => Math.max(0, Math.min(1, m / bar.max)) * 100 + '%',
    w = (a, b) => `max(3px, ${Math.max(0, (Math.min(b, bar.max) - a) / bar.max) * 100}%)`;
  const prob = bar.kind === 'probation',
    words = [];
  if (range) words.push('Standard range ' + range.words);
  if (bar.floor) words.push('Mandatory minimum ' + min);
  if (!prob) words.push('Highest minimum the law allows ' + term(bar.half));
  words.push('Maximum ' + term(bar.max));
  const at = bar.floor ? Math.min(1, bar.floor / bar.max) : 0,
    late = at > 0.5;
  return (
    <figure class={'expo' + (prob ? ' prob' : '')}>
      {bar.floor ? (
        <p
          class={'flag' + (late ? ' late' : '')}
          aria-hidden="true"
          style={late ? { marginRight: (1 - at) * 100 + '%' } : { marginLeft: at * 100 + '%' }}
        >
          Mandatory {min}
        </p>
      ) : null}
      <div class="track" role="img" aria-label={words.join('. ') + '.'}>
        {!prob && <i class="over" style={{ left: '50%', width: '50%' }} />}
        {bar.mit !== null && bar.mit !== undefined && (
          <i class="mit" style={{ left: pc(bar.mit), width: w(bar.mit, bar.lo) }} />
        )}
        {bar.agg !== null && bar.agg !== undefined && (
          <i class="agg" style={{ left: pc(bar.hi), width: w(bar.hi, bar.agg) }} />
        )}
        {bar.hi !== undefined && <i class="std" style={{ left: pc(bar.lo), width: w(bar.lo, bar.hi) }} />}
        {bar.floor ? <i class="floor" style={{ left: pc(bar.floor) }} /> : null}
      </div>
      <div class="scale" aria-hidden="true">
        <span>0</span>
        {!prob && (
          <span class="half">
            {term(bar.half)}
            <small>highest minimum</small>
          </span>
        )}
        <span class="end">
          {term(bar.max)}
          <small>maximum</small>
        </span>
      </div>
    </figure>
  );
}

/* The caption over the number. Its square is the color of the range on the bar below. */
export const RangeCap = ({ v }) => (
  <p class={'cap' + (v.bar && v.bar.hi !== undefined ? ' key' : '')}>
    {/^Life/.test(v.range.big) ? 'Matrix sentence' : v.range.min ? 'Standard range for the minimum' : 'Standard range'}
  </p>
);
const tie = t =>
  t
    .replace(/(§§?) /g, '$1\u00a0')
    .replace(/(\d) (months?|days?|years?|hours?)\b/g, '$1\u00a0$2')
    .replace(/(\d)–(?=\d)/g, '$1–\u2060');
export function AggMit({ v }) {
  if (!v.range || !(v.agg || v.mit)) return null;
  return (
    <dl class="aggmit">
      <div class="m">
        <dt>Mitigated</dt>
        <dd>{tie(v.mit || 'None')}</dd>
      </div>
      <div class="a">
        <dt>Aggravated</dt>
        <dd>{tie(v.agg || 'None')}</dd>
      </div>
    </dl>
  );
}
/* “67 to 85 months (5.6 to 7.1 years)” on two lines, broken where it reads best. */
const inYears = t => /^(.+) \(([^()]+ years)\)$/.exec(t);
export const Years = ({ t, how }) => {
  const m = inYears(t);
  return m ? (
    <>
      {tie(m[1])}
      <em class="yrs">
        {tie(m[2])}
        {how && ', ' + how}
      </em>
    </>
  ) : (
    <>
      {tie(t)}
      {how && <em class="yrs">{how}</em>}
    </>
  );
};
/* The same words on one line where they fit. What is in parentheses moves down whole, and breaks only if it is wider than its column. */
export const Whole = ({ t }) => {
  const m = /^(.*?) (\([^()]*\))(.*)$/.exec(t);
  return m ? (
    <>
      {tie(m[1])} <span class="whole">{tie(m[2])}</span>
      {tie(m[3])}
    </>
  ) : (
    <>{tie(t)}</>
  );
};
/* Cautions on this line of the listing. They are read with the figures, so they stand beside them and not at the foot of the page. */
export const KeyNotes = ({ list }) =>
  list.length > 0 && (
    <div class="under key-notes">
      {list.map(n => (
        <p>
          {nb(n.text)} <Cite cite={n.cite} url={n.url} />
        </p>
      ))}
    </div>
  );
/* A heading that opens what is under it. */
export const Fold = ({ label, right, open, onFlip, level: H = 'h3', children }) => (
  <>
    <H class="fold-h">
      <button type="button" class="fold" aria-expanded={open} onClick={onFlip}>
        <b>{label}</b>
        {right}
        <ChevronDown size={18} aria-hidden="true" />
      </button>
    </H>
    {open && children}
  </>
);
/* What has to be read with the number: why it is not the printed cell, the RC alternative, what was added, and which guidelines these are. */
export function RangeNotes({ v }) {
  const r = v.range;
  if (!r) return null;
  return (
    <div class="under">
      {r.why && (
        <p>
          {nb(r.why.text)} <Cite cite={r.why.cite} url={r.why.url} />
        </p>
      )}
      {r.rc &&
        (v.noRc ? (
          <p>
            {nb(rcNote(v).text)} <Cite cite={rcNote(v).cite} url={rcNote(v).url} />
          </p>
        ) : (
          <p>Or probation with restrictive conditions (RC), if eligible.</p>
        ))}
      {r.hours && (
        <p>
          {r.hours} <Cite cite={HOURS} />
        </p>
      )}
      {v.applied.length > 0 && <p class="applied">{v.applied.join('. ')}.</p>}
      <p class="edition">
        Level {r.level}. {EDITION}.
      </p>
    </div>
  );
}
/* A status sits on the label's line, so the answer under it has the full width. */
export function Row({ icon, label, detail, right, status, onClick, chevron = true, id, on }) {
  const inner = (
      <>
        {icon && <span class="ri">{icon}</span>}
        <span class="rt">
          {status ? (
            <span class="rl">
              <b>{label}</b>
              <Pill status={status} />
            </span>
          ) : (
            <b>{nb(label)}</b>
          )}
          {detail && <small>{detail}</small>}
        </span>
        {right}
        {onClick && chevron && <ChevronRight class="chev" size={18} aria-hidden="true" />}
      </>
    ),
    k = 'row' + (status ? ' told' : '') + (status && !onClick ? ' flat' : '');
  return onClick ? (
    <button type="button" class={k} data-id={id} aria-current={on ? 'true' : undefined} onClick={onClick}>
      {inner}
    </button>
  ) : (
    <div class={k}>{inner}</div>
  );
}
export const ConsequenceRow = ({ a, onOpen }) => (
  <Row
    icon={a.icon ? <AreaIcon name={a.icon} /> : null}
    label={a.label}
    detail={nb(a.headline)}
    status={a.status}
    onClick={a.list.length ? onOpen : null}
  />
);

export function RuleText({ m, charges }) {
  const max = maxNote(m);
  const r = m.rule;
  return (
    <article class="rule">
      <header>
        <h4>{nb(r.title)}</h4>
        <Pill status={m.status} />
      </header>
      <p>{nb(r.text)}</p>
      {max && <p class="needs">{nb(max)}</p>}
      {m.status === 'depends' && r.needs && (
        <div class="needs">
          <p>
            <b>Applies if</b> {nb(r.needs.replace(/^applies if\s+/i, ''))}
            {r.bars.length ? '.' : ''}
          </p>
          {r.bars.length > 0 && (
            <ul>
              {r.bars.map(([k, t]) => (
                <li>
                  <b>{nb(k)}:</b> {nb(t)}.
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {m.inchoate && (
        <p class="needs">
          <b>Attempt, solicitation or conspiracy:</b> {nb(r.inchoateNote || 'Confirm that this rule reaches it.')}
        </p>
      )}
      <dl>
        {r.duration && (
          <>
            <dt>How long</dt>
            <dd>{nb(r.duration)}</dd>
          </>
        )}
        {r.relief && (
          <>
            <dt>Relief</dt>
            <dd>{nb(r.relief)}</dd>
          </>
        )}
        {charges && (
          <>
            <dt>Charges</dt>
            <dd>{nb(charges)}</dd>
          </>
        )}
      </dl>
      <p class="cites">
        {(r.authority || []).map(x => (
          <Cite cite={x.cite} url={x.url} />
        ))}
      </p>
    </article>
  );
}

/* Bottom sheet on a phone, centered panel on a tablet. */
export function Sheet({ title, sub, onClose, children, wide }) {
  /* WebKit does not focus a button that was tapped, so the last control pressed stands in for it. */
  const box = useRef(),
    body = useRef(),
    from = useRef(document.activeElement === document.body ? window.__pressed : document.activeElement),
    drag = useRef(null);
  const [gone, setGone] = useState(false),
    leaving = useRef(false);
  const close = () => {
    if (leaving.current) return;
    leaving.current = true;
    setGone(true);
    setTimeout(onClose, calm() ? 0 : 220);
  };
  useLayoutEffect(() => {
    const app = document.querySelector('.app');
    if (state.toast) clearToast();
    if (app) app.inert = true; // the page behind is out of reach until the sheet closes
    body.current.focus({ preventScroll: true }); // so the arrows, Space and Page Down scroll what is in it
    const key = e => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close();
      }
      if (e.key === 'Tab') {
        const f = [
          ...box.current.querySelectorAll('a[href],button:not(:disabled),input:not(:disabled),select,textarea'),
        ].filter(n => n.offsetParent);
        if (!f.length) return;
        const a = document.activeElement;
        const last = f[f.length - 1];
        if (e.shiftKey && (a === f[0] || a === box.current)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (a === last || (a === body.current && !a.contains(last)))) {
          e.preventDefault();
          f[0].focus();
        }
      }
    };
    document.addEventListener('keydown', key, true);
    window.__closeSheet = close;
    return () => {
      document.removeEventListener('keydown', key, true);
      window.__closeSheet = null;
      if (app) app.inert = false;
      if (from.current?.isConnected) from.current.focus({ preventScroll: true });
    };
  }, []);
  const start = e => {
    drag.current = { y: e.touches[0].clientY, d: 0 };
  };
  const move = e => {
    if (!drag.current) return;
    const d = Math.max(0, e.touches[0].clientY - drag.current.y);
    drag.current.d = d;
    box.current.style.transition = 'none';
    box.current.style.transform = `translateY(${d}px)`;
  };
  const end = () => {
    const d = drag.current?.d || 0;
    drag.current = null;
    box.current.style.transition = '';
    box.current.style.transform = d > 90 ? 'translateY(100%)' : '';
    if (d > 90) close();
  };
  return createPortal(
    <div class={'scrim' + (gone ? ' gone' : '')} onClick={e => e.target === e.currentTarget && close()}>
      <section
        class={'sheet' + (wide ? ' wide' : '')}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        ref={box}
      >
        <header class="sheet-head" onTouchStart={start} onTouchMove={move} onTouchEnd={end}>
          <i class="grab" aria-hidden="true" />
          <div>
            <h2>{title}</h2>
            {sub && <p>{sub}</p>}
          </div>
          <button type="button" class="round" aria-label="Close" onClick={close}>
            <X size={20} />
          </button>
        </header>
        <div class="sheet-body" tabIndex={-1} ref={body}>
          {children}
        </div>
      </section>
    </div>,
    document.body,
  );
}
/* The page title moves into the bar once the heading has scrolled under it. */
function usePast() {
  const [past, setPast] = useState(false);
  useEffect(() => {
    const h = document.querySelector('.detail h1');
    if (!h || !window.IntersectionObserver) return;
    const o = new IntersectionObserver(([e]) => setPast(!e.isIntersecting && e.boundingClientRect.top < 200), {
      rootMargin: '-80px 0px 0px',
    });
    o.observe(h);
    return () => o.disconnect();
  }, []);
  return past;
}
export const Bar = ({ title, onBack, backLabel, children }) => (
  <div class={'bar' + (usePast() ? ' past' : '')}>
    {onBack ? (
      <button type="button" class="back" aria-label={backLabel} onClick={onBack}>
        <ChevronLeft size={24} aria-hidden="true" />
        <span>{backLabel}</span>
      </button>
    ) : (
      <span />
    )}
    <span class="bar-title" aria-hidden="true">
      {title}
    </span>
    <span class="bar-acts">{children}</span>
  </div>
);
export const Notes = ({ list }) => (
  <ul class="notes">
    {list.map(n => (
      <li class={n.stop ? 'stop' : ''}>
        {nb(n.text)} <Cite cite={n.cite} url={n.url} />
      </li>
    ))}
  </ul>
);
export { term, Limits };
