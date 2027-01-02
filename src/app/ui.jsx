import { useEffect, useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { createPortal, flushSync } from 'preact/compat';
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
import { Assumes, captionOf, resultsOf } from './figures.jsx';
import { eitherOf } from '../engine/scenarios.mjs';
import { ruleStatus, stamp } from './approval.js';
import { federalThrough } from './currency.js';
import { changesOf, cited } from './currency.js';
import { calm, goTo, tap } from './platform.js';
import { clearToast, dropDraft, isTouched, saveDraft, state } from './store.js';
import { Voice, tell } from './voice.jsx';
import { IssueButton } from './issue/Issue.jsx';
import {
  EDITION,
  Limits,
  cap,
  chargesOf,
  factRanges,
  hoursNote,
  isSource,
  maxNote,
  nb,
  needsLead,
  needsOf,
  noOffenseDay,
  pastBar,
  rcNote,
  sourceNote,
  sourceOf,
  stripNote,
  withoutLine,
} from './model.js';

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
/* Inside every answer, right under its figures: what this is and what it is not. */
export const Stamp = () => <p class="foot stamp">{nb(stamp())}</p>;
/* A link to a heading further down on the same page or sheet. to: its id. */
export const ToPart = ({ to, children }) => (
  <button
    type="button"
    class="link"
    onClick={() => {
      tap();
      goTo(document.getElementById(to));
    }}
  >
    {children}
  </button>
);
/* What somebody has to confirm before a figure is used, right beside the figure (paper.js) [A03, A05]. */
export const Checks = ({ list }) =>
  list.length > 0 && (
    <div class="checks">
      {list.map(t => (
        <p key={t}>{nb(t)}</p>
      ))}
    </div>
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
    box.current.children[n].focus();
    onChange(options[n][0], box.current.children[n]);
  };
  return (
    <div class="segmented" role="radiogroup" aria-label={label} ref={box} onKeyDown={move}>
      {options.map(([v, words, under, said], i) => (
        <button
          type="button"
          role="radio"
          aria-checked={v === value}
          aria-label={said ? `${words}, ${said}` : undefined}
          tabIndex={v === value || (i === 0 && !options.some(o => o[0] === value)) ? 0 : -1}
          disabled={disabled && v !== options[0][0]}
          onClick={e => {
            tap();
            onChange(v, e.currentTarget);
          }}
        >
          {words}
          {under && <small>{under}</small>}
        </button>
      ))}
    </div>
  );
}
/* One of several answers, each with a line that says what it does. The browser's own radio buttons carry the keys and the spoken state. */
export function Choices({ label, value, options, onChange }) {
  const name = useId();
  return (
    <fieldset class="group choices">
      <legend class="sr">{label}</legend>
      {options.map(([v, words, why]) => (
        <label class="choice" key={v}>
          <input
            type="radio"
            name={name}
            checked={v === value}
            onChange={() => {
              tap();
              onChange(v);
            }}
          />
          <span>
            <b>{nb(words)}</b>
            {why && <small>{nb(why)}</small>}
          </span>
        </label>
      ))}
    </fieldset>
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
          onChange(e.currentTarget.checked, e.currentTarget);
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
/* A decision whose review was granted, or a draft that is not in force yet, says so beside its name (currency.js). */
export const Cite = ({ cite, url }) =>
  !cite ? null : /^https:\/\//.test(url || '') ? (
    <a class="cite" href={url} target="_blank" rel="noopener noreferrer">
      <Arrowed t={nb(cited(cite))} />
    </a>
  ) : (
    <cite class="cite">{nb(cited(cite))}</cite>
  );

/* The row of the matrix for this charge doubles as the control that picks the prior record score. The five stand side by side where their ranges fit, and one below the other where they do not. That is measured, because a row can hold 6 P or 186–240, in type of any size. */
function useFit(strip) {
  const box = useRef(),
    ranges = strip ? strip.map(c => c.text).join() : '';
  useLayoutEffect(() => {
    const row = box.current,
      fit = () => {
        row.style.minHeight = row.offsetHeight + 'px'; // or the page is shorter for a moment, and Safari moves it up
        row.classList.remove('down');
        row.classList.toggle('down', row.scrollWidth > row.clientWidth);
        row.style.minHeight = '';
      },
      o = new ResizeObserver(() => requestAnimationFrame(fit));
    fit();
    o.observe(row.parentElement); // not the row: its own padding can hide a change of width
    o.observe(row.querySelector('.n')); // grows with the type, also where the row itself does not
    return () => o.disconnect();
  }, [ranges]);
  return box;
}
const isLong = strip => (strip && strip.some(c => c.text.length > 6) ? ' long' : '');
/* The same row where nothing is changed: what each score would bring, with the score in use marked. Court view shows this one.
   led: another range stands in front, because the score still counts a conviction that is excluded (model.js, rangesInView). The marked score is then only the one that was entered. */
export function PrsTable({ strip, value, led }) {
  const box = useFit(strip);
  return (
    <ul class={'prs fixed' + isLong(strip)} aria-label="Range at each prior record score" ref={box}>
      {strip.map(c => (
        <li class={value === c.prs ? 'on' : ''} aria-current={value === c.prs ? 'true' : undefined}>
          <span class="n">
            <span class="sr">Score </span>
            {c.prs}
          </span>
          <span class="t" aria-hidden="true">
            {tight(c.text)}
          </span>
          <span class="sr">
            , {c.say}
            {value === c.prs && (led ? ', the score as entered' : ', the score in use')}
          </span>
        </li>
      ))}
    </ul>
  );
}
/* What the ranges of the row rest on, where that is not settled. Its signs have no room for it (stripNote, model.js). */
export const StripNote = ({ strip }) => stripNote(strip) && <p class="foot">{nb(stripNote(strip))}</p>;
/* bare: only the five numbers, for the place right above the answer. Their ranges are then in the spoken names, and stand in the comparison further down the page. */
/* carried: where the score comes from, when nobody has chosen it for this charge. It is marked, and not checked. */
export function PrsStrip({ strip, value, onChange, label = 'Prior record score', bare, carried }) {
  const box = useFit(bare ? null : strip);
  const move = ev => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key];
    if (!d) return;
    ev.preventDefault();
    const five = [...box.current.children],
      n = Math.max(0, Math.min(4, (value === null ? five.indexOf(document.activeElement) : +value) + d));
    /* While nothing is chosen the arrows only go along the row. Enter or Space chooses. */
    if (value !== null) onChange(String(n), five[n]);
    five[n].focus();
  };
  return (
    <div class={'prs' + (bare ? '' : isLong(strip))} role="radiogroup" aria-label={label} ref={box} onKeyDown={move}>
      {[0, 1, 2, 3, 4].map(p => {
        const c = strip && strip[p],
          here = value === String(p),
          on = here && !carried;
        return (
          <button
            type="button"
            role="radio"
            class={here && carried ? 'carried' : undefined}
            aria-checked={on}
            tabIndex={here || (value === null && p === 0) ? 0 : -1}
            aria-label={`Prior record score ${p}${
              !c ? '' : `, ${c.say}${c.printed && '. The matrix prints ' + c.printed}, level ${c.level}`
            }${here && carried ? `. From ${carried}, not chosen here` : ''}`}
            onClick={e => {
              tap();
              onChange(String(p), e.currentTarget);
            }}
          >
            <span class="n">{p}</span>
            {c && !bare && <span class="t">{tight(c.text)}</span>}
          </button>
        );
      })}
    </div>
  );
}

/* Everything the court can do on this count, drawn to scale from zero to the statutory maximum. The red mark carries the printed minimum. */
/* ordinary: the court has ruled on a minimum that this maximum does not reach (pastBar, model.js). from: the source of the range, where two print a different score (sourceOf). */
export function ExposureBar({ bar, range, min, ordinary, led, from }) {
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
  /* A range that can be two is not drawn on the bar (model.js, rangesInView). */
  if (range && !led) words.push(from ? `Standard range${from}: ${range.words}` : 'Standard range ' + range.words);
  if (bar.floor) words.push('Mandatory minimum ' + min);
  if (!prob)
    words.push(
      (ordinary ? 'Highest minimum under the ordinary maximum ' : 'Highest minimum the law allows ') + bar.say.half,
    );
  words.push((ordinary ? 'Ordinary maximum ' : 'Maximum ') + bar.say.max);
  const at = bar.floor ? Math.min(1, bar.floor / bar.max) : 0,
    late = at > 0.5;
  return (
    <figure class={'expo' + (prob ? ' prob' : '')}>
      {ordinary && (
        <p class="foot top" aria-hidden="true">
          Under the ordinary maximum
        </p>
      )}
      {bar.floor ? (
        <p
          class={'flag' + (late ? ' late' : '')}
          aria-hidden="true"
          style={late ? { marginRight: (1 - at) * 100 + '%' } : { marginLeft: at * 100 + '%' }}
        >
          Mandatory {nb(min)}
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
            {bar.say.half} <small>highest minimum</small>
          </span>
        )}
        <span class="end">
          {bar.say.max} <small>maximum</small>
        </span>
      </div>
    </figure>
  );
}

/* The caption over the number. Its square is the color of the range on the bar below. */
export const RangeCap = ({ v }) => (
  <p class={'cap' + (v.bar && v.bar.hi !== undefined ? ' key' : '')}>
    {captionOf(v)}
    {/* The range with the other printed score turns on no fact. It stands below by its own name. */}
    {factRanges(v).some(b => !isSource(b)) && ', unless a fact below applies'}
  </p>
);
/* What was added to the score. While nobody has entered how a fact is known, this stands right under the range, with the range without that fact. */
export const Applied = ({ v }) =>
  v.applied.length > 0 && (
    <p class="applied">
      {nb([v.applied.join('. ') + '.', withoutLine(v) && withoutLine(v) + '.'].filter(Boolean).join(' '))}
    </p>
  );
/* Every other result that an open fact would bring, right under the ordinary one: what brings it, its range, and the figures that go with that range. */
export const OtherRanges = ({ v }) =>
  v.ranges.length > 0 && (
    <dl class="other-ranges">
      {resultsOf(v).map(b => (
        <div>
          <dt>{nb(b.name)}</dt>
          <dd>{b.two ? b.two.map(t => <span class="way">{nb(t)} </span>) : nb(b.range)}</dd>
          <dd class="rest">{nb(b.rest)}</dd>
          {b.rests && <dd class="rest assumes">{nb(cap(b.rests))}.</dd>}
          {b.note && <dd class="rest">{nb(b.note)}</dd>}
        </div>
      ))}
    </dl>
  );
/* How the two ends of a sentence relate, drawn to scale. That is another question than the range answers, so the scale waits behind its name, and it says what the half of the maximum is. */
export function Scale({ v, open, onFlip }) {
  const { bar } = v;
  if (!bar) return null;
  const long = (bar.say || {}).max,
    adjective = /^\d+ (year|month|day)s?$/.test(long || '') ? long.replace(/ (year|month|day)s?$/, '-$1') : '';
  return (
    <div class="scale-fold">
      <Fold level="h2" label="How minimum and maximum terms relate" open={open} onFlip={onFlip}>
        <Assumes of={v} />
        <ExposureBar
          bar={bar}
          range={v.range}
          min={(v.min.own || v.min).text}
          ordinary={pastBar(v)}
          led={!!v.lead}
          from={sourceOf(v)}
        />
        {!bar.life && (
          <p class="foot">
            {nb(
              bar.kind === 'probation'
                ? `If the court imposes confinement, a minimum may be no more than half of the maximum imposed. Half of ${long} is ${bar.say.half}.`
                : adjective
                ? `For an ordinary ${adjective} maximum imposed, half is ${bar.say.half}.`
                : `For an ordinary maximum of ${long} imposed, half is ${bar.say.half}.`,
            )}{' '}
            A shorter maximum changes that limit.{' '}
            <Cite cite="42 Pa.C.S. § 9756(b)(1)" url={Limits.link('42', '9756')} />
          </p>
        )}
      </Fold>
    </div>
  );
}
/* A range short enough for a button, broken only between its parts. */
export const tight = t => tie(t.replace(/–/g, '–\u2060').replace(/ (?=(?:P|RC)\b)/g, '\u00a0'));
const tie = t =>
  t
    .replace(/(§§?) /g, '$1\u00a0')
    .replace(/(\d) (months?|days?|years?|hours?)\b/g, '$1\u00a0$2')
    .replace(/(\d)–(?=\d)/g, '$1–\u2060');
/* said: the block that these two stand in has said already what they take for granted. */
export function AggMit({ v, said }) {
  if (!v.range || !(v.agg || v.mit)) return null;
  return (
    <>
      {!said && <Assumes of={v} />}
      <dl class="aggmit">
        <div class="m">
          <dt>Mitigated{sourceOf(v)}</dt>
          <dd>{tie(v.mit || 'None')}</dd>
        </div>
        <div class="a">
          <dt>Aggravated{sourceOf(v)}</dt>
          <dd>{tie(v.agg || 'None')}</dd>
        </div>
      </dl>
    </>
  );
}
/* “53 to 71 months (4 years 5 months to 5 years 11 months)” on two lines, broken where it reads best. “4 years 5 months” and “to 5 years 11 months” each move down whole. “or more” belongs to both. */
const inYears = t => /^(.+?) \((\d[^()]*\byears?\b[^()]*|up to [^()]*\byears?\b[^()]*)\)( or more)?$/.exec(t);
const Terms = ({ t }) =>
  t
    .split(/(\(?(?:to (?:less than )?)?\d+ years? \d+ months?[,)]?)/)
    .map((x, i) => (i % 2 ? <span class="whole">{tie(x)}</span> : tie(x)));
/* brief: without the length in years. */
export const Years = ({ t, how, brief }) => {
  /* Two ranges for one result, each with the score it goes with, stand under each other. */
  const two = eitherOf(t),
    m = inYears(t);
  return two ? (
    two.map(([words, ogs], i) => (
      <span class="way">
        <Years t={(i ? 'or ' : '') + words} how={[`with ${ogs}`, how].filter(Boolean).join(', ')} brief={brief} />{' '}
      </span>
    ))
  ) : m && !brief ? (
    <>
      {tie(m[1] + (m[3] || ''))}
      <em class="yrs">
        <Terms t={m[2] + (m[3] || '') + (how ? ', ' + how : '')} />
      </em>
    </>
  ) : (
    <>
      {tie(m ? m[1] + (m[3] || '') : t)}
      {how && <em class="yrs">{how}</em>}
    </>
  );
};
/* The same words on one line where they fit. What is in parentheses moves down whole, and breaks only if it is wider than its column. */
export const Whole = ({ t }) => {
  const m = /^(.*?) (\([^()]*\))(.*)$/.exec(t);
  return m ? (
    <>
      {tie(m[1])}{' '}
      <span class="whole">
        <Terms t={m[2]} />
      </span>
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
/* A long list on a closed row: the first of it by name, and how many more there are. All of it stands behind the row. */
export const someOf = (l, keep = 3, between = ', ') =>
  l.length > keep + 1 ? `${l.slice(0, keep).join(between)} and ${l.length - keep} more` : l.join(between);
/* A heading that opens what is under it. sub: what stands behind it in a few words, shown while it is closed. */
export const Fold = ({ label, sub, icon, right, open, onFlip, level: H = 'h3', id, children }) => (
  <>
    <H class="fold-h">
      <button type="button" class="fold" data-id={id} aria-expanded={open} onClick={onFlip}>
        {icon && <span class="ri">{icon}</span>}
        {sub && !open ? (
          <span class="rt">
            <b>{label}</b>
            <small>{sub}</small>
          </span>
        ) : (
          <b>{label}</b>
        )}
        {right}
        <ChevronDown size={18} aria-hidden="true" />
      </button>
    </H>
    {open && children}
  </>
);
/* The rules an answer took off the list, with the reason, so a wrong answer can be found and corrected. */
export function LeftOut({ list, several }) {
  const [open, setOpen] = useState(false);
  return !list.length ? null : (
    <section class="changes">
      <Fold
        level="h2"
        label="Left out because of an answer"
        right={<span class="tally">{list.length}</span>}
        open={open}
        onFlip={() => setOpen(!open)}
      >
        <ul class="notes group pad">
          {list.map(k => (
            <li>
              {nb(`${several ? cap(chargesOf(k.ids)) + ': ' : ''}${k.title}. ${k.why}`)} <Cite cite={k.cite} />
            </li>
          ))}
        </ul>
      </Fold>
    </section>
  );
}
/* What has to be read with the number: why it is not the printed cell, why RC is closed, what was added, and which guidelines these are. first: only the part that qualifies the number, for the place right under it. more: only the rest. */
export function RangeNotes({ v, first, more }) {
  const r = v.range,
    hours = hoursNote(v);
  if (!r) return null;
  if (more)
    return (
      <div class="under">
        {hours && (
          <p>
            {nb(hours.text)} <Cite cite={hours.cite} />
          </p>
        )}
        <p class="edition">Matrix level {r.level}.</p>
      </div>
    );
  return (
    <div class="under">
      {sourceNote(v) && <p>{nb(sourceNote(v))}</p>}
      {r.why && (
        <p>
          {nb(r.why.text)} <Cite cite={r.why.cite} url={r.why.url} />
        </p>
      )}
      {rcNote(v) && (
        <p>
          {nb(rcNote(v).text)} <Cite cite={rcNote(v).cite} url={rcNote(v).url} />
        </p>
      )}
      {hours && !first && (
        <p>
          {nb(hours.text)} <Cite cite={hours.cite} />
        </p>
      )}
      {!v.assumed && <Applied v={v} />}
      <p class="edition">
        {first ? `${EDITION}.` : `Level ${r.level}. ${EDITION}.`}
        {noOffenseDay(v) && ' The day of the offense is not entered.'}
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

/* What the closed list of consequences says about itself: the areas that a rule surely reaches by name, and how many turn on a fact or wait for a review. */
const inShort = areas => {
  const at = k => areas.filter(a => a.status === k),
    n = (l, one, more) => l.length > 0 && `${l.length} ${l.length > 1 ? more : one}`;
  return [
    at('yes').length > 0 &&
      `${STATUS.yes}: ${at('yes')
        .map(a => a.label)
        .join('; ')}`,
    [
      n(at('depends'), 'area depends on the facts', 'areas depend on the facts'),
      n(at('review'), 'needs a review', 'need a review'),
    ]
      .filter(Boolean)
      .join(', '),
  ]
    .filter(Boolean)
    .map(t => t + '.')
    .join(' ');
};
/* Every area that a conviction touches, behind one row. */
export const Listed = ({ label, areas, open, onFlip, onOpen }) => (
  <Fold level="h2" label={label} sub={nb(inShort(areas))} open={open} onFlip={onFlip}>
    <div class="group">
      {areas.map(a => (
        <ConsequenceRow a={a} onOpen={() => onOpen(a)} />
      ))}
    </div>
  </Fold>
);

/* level: the heading of the rule, one below the heading it stands under. */
export function RuleText({ m, charges, level: H = 'h4' }) {
  const max = maxNote(m),
    needs = needsOf(m);
  const r = m.rule;
  return (
    <article class="rule">
      <header>
        <H>{nb(r.title)}</H>
        <Pill status={m.status} />
      </header>
      <p>{nb(r.text)}</p>
      {max && <p class="needs">{nb(max)}</p>}
      {changesOf(m).map(k => (
        <p class="needs change">
          <b>{k.ids.length ? cap(chargesOf(k.ids)) : 'Change in the law'}:</b> {nb(k.text)}{' '}
          <Cite cite={k.cite} url={k.url} />
        </p>
      ))}
      {needs && (
        <div class="needs">
          <p>
            <b>{needsLead(m) === 'Applies if' ? 'Applies if' : needsLead(m) + ':'}</b>{' '}
            {nb(needs.replace(/^applies if\s+/i, ''))}
            {r.bars.length || needs.includes('. ') ? '.' : ''}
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
      <p class="stands">{nb(`${ruleStatus(r.id)} ${federalThrough(r)}`.trim())}</p>
    </article>
  );
}

/* A day that does not exist, or half of one, typed into a date field: the browser keeps it to itself and hands over an empty value, so without a word the field would count as left blank. */
export const isNoDay = field => !!(field.validity && field.validity.badInput);
const NO_DAY = 'What was typed is not a full day on the calendar, so no day is entered. Check the original document.';
export function useNoDay(words = NO_DAY) {
  const [odd, setOdd] = useState(false),
    look = e => setOdd(isNoDay(e.currentTarget));
  return {
    look: { onBlur: look, ...(odd && { onInput: look }) },
    said: odd && (
      <p class="when-odd" role="status">
        {nb(words)}
      </p>
    ),
  };
}
/* What is typed into the sheet on the screen and is not a full day or a full hour. */
const noDay = () => [...document.querySelectorAll('.sheet :is(input[type=date], input[type=time])')].find(isNoDay);
/* Nothing is saved over half a day or half an hour. The way goes back to its field. */
export function allFull() {
  const odd = noDay();
  if (!odd) return true;
  odd.focus();
  odd.scrollIntoView({ block: 'center' });
  tell(`Not saved. ${odd.type === 'time' ? 'An hour is not complete' : 'A date is not a full day on the calendar'}`);
  return false;
}
const SAVED = 'saved';
/* How a sheet closes once its entries are saved, so that it does not ask about them. */
export const saved = () => window.__closeSheet(SAVED);
/* A sheet that changes nothing until Save. Cancel, the cross, Escape, Back, a tap beside it and a swipe down leave the case as it was, and where something was entered they ask first. draft: the name of its draft, or a list of them. as: what Save would keep of the first one (store.js, isTouched). onSave can return what a screen reader says in place of “Saved for this case”. */
export function DraftSheet({ title, sub, onClose, onSave, save = 'Save', draft, as, children, ready = true, wide }) {
  const drafts = [].concat(draft || []);
  const keep = () => {
    if (!allFull()) return;
    const said = drafts.length ? saveDraft(drafts, onSave) : onSave();
    tell(typeof said === 'string' ? said : 'Saved for this case');
    saved();
  };
  return (
    <Sheet
      title={title}
      sub={sub}
      wide={wide}
      onClose={() => {
        drafts.forEach(dropDraft);
        onClose();
      }}
      guard={{
        holds: () => drafts.some((k, i) => isTouched(k, i ? undefined : as)) || !!noDay(),
        save: ready && keep,
        words: save,
      }}
      foot={
        <>
          <button type="button" class="btn quiet" onClick={() => window.__closeSheet()}>
            Cancel
          </button>
          <button type="button" class="btn" disabled={!ready} onClick={keep}>
            {save}
          </button>
        </>
      }
    >
      {children}
    </Sheet>
  );
}
/* Bottom sheet on a phone, centered panel on a tablet.
   tables: it shows tables of several columns, so it may be wider on a large screen.
   guard: { holds, save, words } for a sheet that takes entries. While holds() is true no way out closes it at once: it says that something is not saved, and asks. save: what its own button does, where it can be pressed now. words: what that button says. */
export function Sheet({ title, sub, onClose, children, wide, tables, foot, guard }) {
  /* WebKit does not focus a button that was tapped, so the last control pressed stands in for it. */
  const box = useRef(),
    body = useRef(),
    from = useRef(document.activeElement === document.body ? window.__pressed : document.activeElement),
    drag = useRef(null);
  const [gone, setGone] = useState(false),
    [sure, setSure] = useState(false),
    leaving = useRef(false),
    stayAt = useRef(),
    fresh = useRef(false),
    asked = useRef(null),
    last = useRef(); // the sheet closes with what it shows then, not with what it showed when it opened
  last.current = { onClose, guard, sure };
  const close = () => {
    if (leaving.current) return;
    leaving.current = true;
    setGone(true);
    setTimeout(() => last.current.onClose(), calm() ? 0 : 220);
  };
  /* A browser hands over what is typed into a field only when the field is left. */
  const loses = () => {
    const f = document.activeElement;
    if (box.current.contains(f) && f.matches('input, textarea')) {
      asked.current = f;
      f.blur();
    }
    return !!last.current.guard && last.current.guard.holds();
  };
  const leave = () => {
    if (leaving.current) return;
    if (last.current.sure) return stayAt.current.focus();
    asked.current = document.activeElement;
    if (loses()) setSure(true);
    else close();
  };
  const stay = () => {
    flushSync(() => setSure(false));
    const f = asked.current;
    (f?.isConnected && f !== document.body && !f.disabled ? f : body.current).focus({ preventScroll: true });
  };
  /* Escape and the phone's own Back answer the question with Stay, as in the window that reads a paper. */
  const step = () => (last.current.sure ? stay() : leave());
  /* The question stands where Cancel and Save were. The second half of a double tap there answers nothing. */
  useLayoutEffect(() => {
    if (!sure) return;
    stayAt.current.focus();
    fresh.current = true;
    const t = setTimeout(() => {
      fresh.current = false;
    }, 450);
    return () => clearTimeout(t);
  }, [sure]);
  useLayoutEffect(() => {
    const app = document.querySelector('.app');
    if (state.toast) clearToast();
    if (app) app.inert = true; // the page behind is out of reach until the sheet closes
    body.current.focus({ preventScroll: true }); // so the arrows, Space and Page Down scroll what is in it
    const key = e => {
      /* A window over the sheet, such as “Report an issue”, answers its own keys. */
      if (document.querySelector('dialog[open]')) return;
      if (e.key === 'Escape') {
        e.stopPropagation();
        step();
      }
      if (e.key === 'Tab') {
        const f = [
          ...box.current.querySelectorAll('a[href],button:not(:disabled),input:not(:disabled),select,textarea'),
        ].filter(n => n.offsetParent && !n.closest('[inert]'));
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
    /* A reload or a closed tab would lose the entries without a question, so the browser asks its own. */
    const warn = e => {
      if (leaving.current || !last.current.guard?.holds()) return;
      e.preventDefault();
      e.returnValue = true;
    };
    document.addEventListener('keydown', key, true);
    if (guard) addEventListener('beforeunload', warn);
    window.__closeSheet = how => (how === SAVED ? close() : step());
    return () => {
      document.removeEventListener('keydown', key, true);
      removeEventListener('beforeunload', warn);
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
    const out = d > 90 && !loses();
    box.current.style.transform = out ? 'translateY(100%)' : '';
    if (out) close();
    else if (d > 90) leave();
  };
  return createPortal(
    <div class={'scrim' + (gone ? ' gone' : '')} onClick={e => e.target === e.currentTarget && leave()}>
      <section
        class={'sheet' + (wide ? ' wide' : '') + (tables ? ' tables' : '')}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        aria-describedby={sub ? 'sheet-sub' : undefined}
        tabIndex={-1}
        ref={box}
      >
        <header class="sheet-head" onTouchStart={start} onTouchMove={move} onTouchEnd={end}>
          <i class="grab" aria-hidden="true" />
          <h2>{title}</h2>
          <span class="head-acts">
            <IssueButton />
            <button type="button" class="round" aria-label="Close" onClick={leave}>
              <X size={20} />
            </button>
          </span>
        </header>
        {/* The sentence under the title scrolls with the rest. In large type on a small phone it left no room for anything else. */}
        <div class={'sheet-body' + (foot || sure ? ' footed' : '')} tabIndex={-1} ref={body} inert={sure}>
          {sub && (
            <p class="sheet-sub" id="sheet-sub">
              {sub}
            </p>
          )}
          {children}
        </div>
        {sure ? (
          <div class="unsaved" role="alertdialog" aria-labelledby="unsaved" aria-describedby="unsaved-more">
            <p>
              <b id="unsaved">You have unsaved entries.</b>{' '}
              <span id="unsaved-more">Discard leaves the case as it was.</span>
            </p>
            <div class="pair">
              <button type="button" class="btn quiet" onClick={() => fresh.current || close()}>
                Discard
              </button>
              <button type="button" class="btn quiet" ref={stayAt} onClick={stay}>
                Stay
              </button>
            </div>
            {guard.save && (
              <button
                type="button"
                class="btn full"
                onClick={() => {
                  if (fresh.current) return;
                  flushSync(() => setSure(false));
                  guard.save();
                }}
              >
                {guard.words}
              </button>
            )}
          </div>
        ) : (
          foot && <div class="pair sheet-acts">{foot}</div>
        )}
        <Voice />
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
/* under: a line of its own below the row, which stays in view with it. */
export const Bar = ({ title, onBack, backLabel, under, children }) => (
  <div class={'bar' + (usePast() ? ' past' : '')}>
    {onBack ? (
      <button type="button" class="back" aria-label={'Back to ' + backLabel.replace(/^R/, 'r')} onClick={onBack}>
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
    {under}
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
export { Limits };
