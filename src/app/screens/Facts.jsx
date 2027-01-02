import { useLayoutEffect, useRef } from 'preact/hooks';
import {
  RANGES_USE,
  aloud,
  factsFor,
  nb,
  questionsOf,
  scoreText,
  twoScores,
  unansweredText,
  weaponRanges,
} from '../model.js';
import { Fold, Segmented, Switch, someOf, tight } from '../ui.jsx';
import { Assumes, Signs } from '../figures.jsx';
import { inShort } from '../../engine/refusal.mjs';
import { bring } from '../platform.js';

/* An answer can change what stands above it: the row of scores turns, a note comes or goes. What was tapped stays where it is on the screen. Chrome does a part of that itself, and the second look counts it in.
   With a keyboard the next answer can stand under the tab bar. Safari brings it into view a moment after it takes the focus, and any scroll made here cancels that. So an answer reached by key is held only where all of it can be seen.
   A sheet that asks first changes the page later, so the place is kept until that sheet is gone. What was tapped in the sheet itself has changed it by then.
   room: a box above the control. At the start of a page there is nothing to scroll back, so what the page got shorter is left free under that box. */
export function useStill(room) {
  const held = useRef(null),
    top = el => el.getBoundingClientRect().top;
  useLayoutEffect(() => {
    const h = held.current;
    if (!h) return;
    if (h.el.closest('.scrim') || !document.querySelector('.scrim')) held.current = null;
    if (!h.el.isConnected) return;
    const box = room && room.current,
      page = h.el.closest('.sheet-body, .page, .pane') || document.scrollingElement; // a sheet, Court view, one of two panes, or the window
    if (box) box.style.marginBottom = '';
    const moved = top(h.el) - h.at;
    if (moved) page.scrollTop += moved;
    const short = h.at - top(h.el);
    if (box && short > 0.5) box.style.marginBottom = short + 'px';
  });
  return el => {
    const r = el.getBoundingClientRect(),
      seen = y => el.contains(document.elementFromPoint(r.left + r.width / 2, y));
    if (!el.matches(':focus-visible') || (seen(r.top + 2) && seen(r.bottom - 2))) held.current = { el, at: r.top };
  };
}
/* Brings the question with this name to the top of its page or sheet, with the focus in the answer that is marked now. A screen reader then says the question and that answer. */
export function toAnswer(ask, where) {
  const q = ask && document.querySelector(`${where} [data-ask="${ask}"]`);
  if (!q) return;
  const answer = q.querySelector('[role=radio][tabindex="0"]') || q.querySelector('select, input, button'),
    row = answer.closest('.switch-row');
  /* Each step measures where the last one left the page, so none of them glides. */
  bring(q, 'start', 'instant');
  /* A part of a sheet has a heading and a text before its first question. On a small phone that question can stand below them, out of view. */
  if (row !== q) bring(row, 'nearest', 'instant');
  /* In large type the question alone can fill the screen. */
  bring(answer, 'nearest', 'instant');
  answer.focus({ preventScroll: true });
}
/* The ranges beside a weapon that is only alleged are not the range in use. */
const ONLY_ALLEGED = 'Not counted yet. The ranges for possessed and used are what a finding by the court would bring.';
/* The range beside each answer has room for signs alone, so what all of them rest on stands under them (refusal.mjs). */
const RestsOn = ({ v }) =>
  v.range && v.range.rest ? <small>{nb(`These ranges hold only ${v.range.rest}.`)}</small> : null;
/* The question the prosecutor raises most, with the range each answer gives. When the rule leaves this offense out, it says so and why. */
export function Weapon({ v, onChange }) {
  const f = factsFor(v.row).find(x => x.id === 'dw'),
    still = useStill();
  if (!f) return null;
  if (f.kind === 'none')
    return (
      <p class="foot weapon-no">
        <b>{f.label}.</b> {nb(f.why)} {f.kept && nb(`Your answer, “${f.kept}”, is kept and adds nothing. `)}
        <cite>{nb(f.cite)}</cite>
        {f.check && ' ' + f.check}
      </p>
    );
  const w = v.range ? weaponRanges(v) : {},
    said = v.range ? weaponRanges(v, aloud) : {},
    on = /^(possessed|used)$/.test(f.value);
  /* The figure for a question nobody has answered is the one without the weapon, the same as for a no. */
  w.no = w.none;
  said.no = said.none;
  return (
    <div class="switch-row stack weapon" data-ask="dw">
      <span>
        <b>{f.label}</b>
        <small>
          {nb(f.why)} <cite>{nb(f.cite)}</cite>
        </small>
      </span>
      <Segmented
        label={f.label}
        value={f.value}
        options={f.options.map(([k, words]) => [k, words, w[k] && tight(w[k]), said[k]])}
        disabled={f.disabled}
        onChange={(x, el) => {
          still(el);
          onChange({ dw: x, ...(!/^(possessed|used)$/.test(x) && { dwBasis: '' }) });
        }}
      />
      <RestsOn v={v} />
      {on && (
        <label class="how-known">
          <span>How the weapon is known</span>
          <Pick value={f.basis.value} options={f.basis.options} onChange={x => onChange({ dwBasis: x })} />
        </label>
      )}
      {on && f.basis.value === 'alleged' && <small>{ONLY_ALLEGED}</small>}
      {v.range && twoScores(v) && <small>{RANGES_USE}</small>}
    </div>
  );
}
/* A list of answers. The first one is always that there is none yet. */
function Pick({ label, value, options, disabled, onChange }) {
  const still = useStill();
  return (
    <select
      aria-label={label}
      value={value}
      disabled={disabled}
      onChange={e => {
        still(e.currentTarget);
        onChange(e.currentTarget.value);
      }}
    >
      {options.map(([k, words]) => (
        <option value={k}>{words}</option>
      ))}
    </select>
  );
}
/* One finding: the question, what decides it, and the answer with how it is known. */
function Answer({ f, onChange }) {
  const still = useStill(),
    name = f.question || f.label;
  return (
    <div class={'switch-row stack ask-row' + (f.disabled ? ' off' : '')} data-ask={f.id}>
      <span>
        <b>{nb(name)}</b>
        <small>
          {nb(f.why)} <cite>{nb(f.cite)}</cite>
        </small>
      </span>
      <Pick label={name} value={f.value} options={f.options} disabled={f.disabled} onChange={onChange} />
      {f.numbers && (
        <div class="numbers">
          {f.numbers.map(([k, words, value]) => (
            <label>
              <span>{words}</span>
              <input
                type="text"
                inputmode="numeric"
                maxLength={6}
                placeholder="Not known"
                autocomplete="off"
                value={value}
                onChange={e => {
                  const t = e.currentTarget.value.replace(/,/g, '').trim();
                  if (t && !/^\d+$/.test(t)) {
                    e.currentTarget.value = value;
                    return;
                  }
                  still(e.currentTarget);
                  onChange(t, k);
                }}
              />
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
/* “Not answered: deadly weapon, school zone. The figures here are without them.” */
export const Unanswered = ({ v }) => {
  const text = unansweredText(v);
  return text && <p class="foot unanswered">{nb(text)}</p>;
};
/* What else was entered for a finding: how a weapon is known, and the numbers of images. */
function beside(f) {
  if (f.id === 'dw' && /^(possessed|used)$/.test(f.value))
    return (
      'How it is known: ' +
      f.basis.options.find(o => o[0] === f.basis.value)[1].replace(/^./, c => c.toLowerCase()) +
      (f.basis.value === 'alleged' ? '. ' + ONLY_ALLEGED : '')
    );
  return (f.numbers || [])
    .filter(([, , n]) => n)
    .map(([, words, n]) => words + ': ' + n)
    .join('. ');
}
/* The same findings where nothing is changed: each with what was entered for it, and for a weapon the range each answer would bring. An answer that a rule leaves out stays in sight, with the rule. */
export function FactsShown({ v, change }) {
  const row = v.row,
    facts = [
      ...questionsOf(row).map(q => ({ ...q, kind: 'answer' })),
      ...factsFor(row).filter(f => f.kind !== 'none' || f.kept),
    ],
    answer = f => f.options.find(o => o[0] === f.value)[1],
    armed = v.range && facts.some(f => f.id === 'dw' && f.kind !== 'none'),
    w = armed ? weaponRanges(v) : {},
    said = armed ? weaponRanges(v, aloud) : {},
    limit = (row.general || []).map(g => g.limit).find(Boolean);
  if (!facts.length) return null;
  return (
    <section class="score-facts shown">
      <h2>Facts in this score</h2>
      {armed && <Assumes of={v} />}
      <dl>
        {facts.map(f => {
          const at = f.id === 'dw' ? f.value : row.adjustments[f.id];
          return (
            <div>
              <dt>{f.label}</dt>
              <dd>
                {f.kind === 'none' ? (
                  <>
                    {f.kept}{' '}
                    <small>
                      {nb(f.why)} {f.check}
                    </small>
                  </>
                ) : f.id === 'dw' ? (
                  <ul>
                    {f.options.map(([k, words]) => (
                      <li class={at === k ? 'on' : ''} aria-current={at === k ? 'true' : undefined}>
                        {words}
                        {(w[k] || (k === 'no' && w.none)) && <Signs t={w[k] || w.none} say={said[k] || said.none} />}
                      </li>
                    ))}
                  </ul>
                ) : f.kind === 'answer' ? (
                  answer(f)
                ) : f.kind === 'switch' ? (
                  at ? (
                    'Yes, added'
                  ) : (
                    'Not added'
                  )
                ) : (
                  at || 'Not chosen'
                )}
                {f.kind !== 'none' && beside(f) && <small>{beside(f)}</small>}
                {f.id === 'dw' && f.kind !== 'none' && <RestsOn v={v} />}
                {f.id === 'dw' && limit && <small>{nb(limit)}</small>}
              </dd>
            </div>
          );
        })}
      </dl>
      <Unanswered v={v} />
      <p class="foot">The court decides these at sentencing. {change}</p>
    </section>
  );
}
/* The findings that move the gravity score, behind one row. While the row is closed it names what was entered. What nobody has answered stands beside the range at the top of the page. */
export function Facts({ v, onChange, open, onFlip }) {
  const title = 'Facts that change the score',
    row = v.row,
    facts = factsFor(row),
    asked = questionsOf(row),
    still = useStill();
  if (!facts.length && !asked.length) return null;
  const now = v.range && (
    <span class="live">
      Score {scoreText(row)}: <b>{nb(inShort(v.range.words))}</b>
      {/* It is true of the range beside each answer below as well. */}
      <Assumes of={v} as="small" />
    </span>
  );
  const named = [...asked, ...facts].map(f => f.label).filter(Boolean),
    sub = v.applied.length ? `Entered: ${v.applied.join('. ')}.` : someOf(named, 3, '; ');
  return (
    <section class="subject score-facts" data-part="facts">
      <Fold level="h2" label={title} sub={nb(sub)} open={open} onFlip={onFlip}>
        <div class="group pad">
          {now}
          {/* The findings that this offense alone can bring come first: while one is open, two results stand on every page. */}
          {asked.map(q => (
            <Answer f={q} onChange={(x, k = q.id) => onChange({ [k]: x })} />
          ))}
          {facts.map(f =>
            f.id === 'dw' ? (
              <Weapon v={v} onChange={onChange} />
            ) : f.kind === 'answer' ? (
              <Answer f={f} onChange={x => onChange({ [f.id]: x || false })} />
            ) : f.kind === 'switch' ? (
              <Switch
                label={f.label}
                why={f.why}
                cite={f.cite}
                checked={!!row.adjustments[f.id]}
                disabled={f.disabled}
                onChange={(x, el) => {
                  still(el);
                  onChange({ [f.id]: x, ...(f.id === 'gangConfirmed' && !x ? { gang: false } : {}) });
                }}
              />
            ) : (
              <label class="switch-row">
                <span>
                  <b>{f.label}</b>
                  <small>
                    {nb(f.why)} <cite>{nb(f.cite)}</cite>
                  </small>
                </span>
                <select
                  value={row.adjustments.underlying}
                  onChange={x => {
                    still(x.currentTarget);
                    onChange({ underlying: x.currentTarget.value });
                  }}
                >
                  <option value="">Choose</option>
                  {Array.from({ length: 30 }, (_, i) => (
                    <option>{i + 1}</option>
                  ))}
                </select>
              </label>
            ),
          )}
          <p class="foot">
            The court decides these at sentencing, by a preponderance of the evidence. A factor already in the offense
            or the line is not added again. <cite>{nb('204 Pa. Code § 303a.3(b)')}</cite>
          </p>
        </div>
      </Fold>
    </section>
  );
}
