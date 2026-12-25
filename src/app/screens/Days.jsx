/* The days that a change in the law asks for beside the ones every case has: another day for one offense among several, and the day a program was accepted. */
import { useMemo, useState } from 'preact/hooks';
import { caseView, nb, splitDesc, wordsOf } from '../model.js';
import { idsOf } from '../counts.js';
import { PROGRAM } from '../questions.js';
import { openDays } from '../paper.js';
import { entry } from '../../engine/index.mjs';
import { Fold } from '../ui.jsx';
import { Question } from './Answers.jsx';

const nameOf = c =>
    c.spec.offense === undefined
      ? 'Chosen by grade or score'
      : splitDesc(wordsOf(entry(c.spec.offense)))
          .filter(Boolean)
          .join(': '),
  sidesOf = c => [
    ['', c.charges],
    [' in the offer', c.offer || []],
  ];
/* Asked only where a known change turns on it, or where it was entered before. */
export function ProgramDay({ c, value, onChange }) {
  const asked = useMemo(() => openDays(c, caseView(c)).some(k => k.event === 'program'), [c]);
  return value || asked ? <Question q={PROGRAM} value={value} onChange={onChange} /> : null;
}
/* { uid: day } of the charges that have a day of their own. */
export const ownDays = c =>
  Object.fromEntries(
    sidesOf(c)
      .flatMap(([, l]) => l)
      .map(x => [x.uid, (x.facts || {}).offenseDate || ''])
      .filter(([, d]) => d),
  );
export const putOwnDays = (c, days) =>
  sidesOf(c)
    .flatMap(([, l]) => l)
    .forEach(x => {
      if (x.uid in days) x.facts = { ...x.facts, offenseDate: days[x.uid] };
    });
export function OwnDays({ c, days, onChange }) {
  const n = Object.values(days).filter(Boolean).length,
    [open, setOpen] = useState(n > 0);
  if (c.charges.length + (c.offer || []).length < 2) return null;
  return (
    <section>
      <Fold
        level="h2"
        label="Another day for one charge"
        right={n > 0 && <span class="tally">{n}</span>}
        open={open}
        onFlip={() => setOpen(!open)}
      >
        <div class="group pad after">
          {sidesOf(c).flatMap(([side, l]) => {
            const ids = idsOf(l);
            return l.map((x, i) => (
              <Question
                q={{ kind: 'date', label: `Charge ${ids[i]}${side}`, why: nameOf(x) }}
                value={days[x.uid] || ''}
                onChange={t => onChange(x.uid, t)}
              />
            ));
          })}
          <p class="foot">
            {nb(
              'Each offense goes by its own day. If the days cannot be determined, the later one decides which guidelines apply.',
            )}{' '}
            <cite>{nb('204 Pa. Code § 303a.2(a)(3)(iii)')}</cite>
          </p>
        </div>
      </Fold>
    </section>
  );
}
