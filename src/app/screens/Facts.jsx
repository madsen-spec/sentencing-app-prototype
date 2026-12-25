import { useState } from 'preact/hooks';
import { ChevronDown } from 'lucide-preact';
import { factsFor, nb, weaponRanges } from '../model.js';
import { Segmented, Switch } from '../ui.jsx';

/* The question the prosecutor raises most, with the range each answer gives. When the rule leaves this offense out, it says so and why. */
export function Weapon({ v, onChange }) {
  const f = factsFor(v.row).find(x => x.id === 'dw');
  if (!f) return null;
  if (f.kind === 'none')
    return (
      <p class="foot weapon-no">
        <b>{f.label}.</b> {nb(f.why)} <cite>{nb(f.cite)}</cite>
      </p>
    );
  const w = v.range ? weaponRanges(v) : {};
  return (
    <div class="switch-row stack weapon">
      <span>
        <b>{f.label}</b>
        <small>
          {nb(f.why)} <cite>{nb(f.cite)}</cite>
        </small>
      </span>
      <Segmented
        label={f.label}
        value={v.row.adjustments.dw}
        options={f.options.map(([k, words]) => [k, words, w[k]])}
        disabled={f.disabled}
        onChange={x => onChange({ dw: x })}
      />
    </div>
  );
}
/* The findings that move the gravity score, shown the same way on the charge and in court. */
export function Facts({
  v,
  onChange,
  rest,
  folded,
  title = rest ? 'Other facts that change the score' : 'Facts that change the score',
}) {
  const row = v.row,
    facts = factsFor(row).filter(f => !rest || f.id !== 'dw'),
    on = facts.some(f => (f.kind === 'switch' ? row.adjustments[f.id] : f.id === 'underlying')),
    [open, setOpen] = useState(!folded || on);
  if (!facts.length) return null;
  const now = v.range && (
    <span class="live" aria-live="polite">
      Score {row.ogs}: <b>{nb(v.range.words.replace(/ \(.*\)$/, ''))}</b>
    </span>
  );
  return (
    <section class="score-facts">
      {folded ? (
        <h2 class="fold-h">
          <button type="button" class="fold" aria-expanded={open} onClick={() => setOpen(!open)}>
            <b>{title}</b>
            <ChevronDown size={18} aria-hidden="true" />
          </button>
        </h2>
      ) : (
        <div class="head">
          <h2>{title}</h2>
          {now}
        </div>
      )}
      {open && (
        <div class="group pad">
          {facts.map(f =>
            f.id === 'dw' ? (
              <Weapon v={v} onChange={onChange} />
            ) : f.kind === 'switch' ? (
              <Switch
                label={f.label}
                why={f.why}
                cite={f.cite}
                checked={!!row.adjustments[f.id]}
                disabled={f.disabled}
                onChange={x => onChange({ [f.id]: x, ...(f.id === 'gangConfirmed' && !x ? { gang: false } : {}) })}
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
                  onChange={x => onChange({ underlying: x.currentTarget.value })}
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
            The court decides these at sentencing. A factor already in the offense or the line is not added again.{' '}
            <cite>{nb('204 Pa. Code § 303a.3(b)')}</cite>
          </p>
        </div>
      )}
    </section>
  );
}
