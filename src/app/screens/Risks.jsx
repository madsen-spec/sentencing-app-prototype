import { edit, state as live, useDraft } from '../store.js';
import { cap, dueIn, hitsOf, nb } from '../model.js';
import { victimsOf } from '../duties.js';
import { dated, doneWords } from '../risks.js';
import { risksOf } from '../../engine/risks.mjs';
import { ruleStatus } from '../approval.js';
import { ENTRY, YESNO } from '../questions.js';
import { useResult } from '../voice.jsx';
import { Cite, DraftSheet, allFull, saved } from '../ui.jsx';
import { Question } from './Answers.jsx';
import { Victims } from './RiskFacts.jsx';
import { When } from './When.jsx';

/* Which private question holds the facts behind a row. */
export const FACTS = { guns: 'gun', orders: 'order', custody: 'family', care: 'elder' };

/* One row of what comes first: where it stands, the day it was done, what is still open, and the rule. Nothing changes until Save. onFacts opens the private questions behind it. */
export function RiskSheet({ id, tone, onClose, onFacts }) {
  const c = live.current,
    [d, change] = useDraft('risk-draft', risksOf(c)),
    /* Whether the person goes into a child-care center is a private answer, asked only here. */
    [p, changeP] = useDraft('risk-profile', c.profile || {}),
    seen = { ...c, risks: d, profile: p },
    was = dueIn(c).duties.find(x => x.key === id),
    row = dueIn(seen).duties.find(x => x.key === id),
    duty = (row || was || {}).duty,
    step = duty && doneWords(duty.id),
    changed = JSON.stringify([d, p]) !== JSON.stringify([risksOf(c), c.profile || {}]),
    keep = () =>
      edit(x => {
        x.risks = d;
        /* Only this answer, so that one given in another window meanwhile stays. */
        if (p.entry === undefined) delete x.profile.entry;
        else x.profile.entry = p.entry;
      }),
    stands = row ? row.when : 'This no longer applies with these answers.';
  /* Said after an answer, and never because the clock has moved. */
  useResult('.sheet')('risk|' + id, stands, JSON.stringify([d, p]));
  if (!duty) return null;
  /* Who the victim was is asked for each charge that can bring the 24 hours. */
  const victims = duty.id === 'gun-domestic' ? victimsOf(hitsOf(c)) : [],
    entry = duty.id === 'childcare-entry',
    now = <p class={'stand ' + (row ? tone(row.status) : '')}>{dated(stands)}</p>;
  return (
    <DraftSheet
      title={duty.title}
      sub={entry ? 'Ask in private, and write down when this was advised.' : duty.how}
      draft={['risk-draft', 'risk-profile']}
      onClose={onClose}
      onSave={keep}
    >
      {!entry && now}
      {(victims.length > 0 || step) && (
        <div class="group pad">
          {entry && (
            <>
              <Question
                q={ENTRY}
                value={p.entry === undefined ? '' : p.entry ? 'yes' : 'no'}
                onChange={t =>
                  changeP(x => {
                    if (t) x.entry = t === 'yes';
                    else delete x.entry;
                  })
                }
              />
              {/* What follows from the answer stands under it, so the answers stay where they were when one is chosen. Until then the question says it all. */}
              {!(row && row.status === 'ask') && now}
            </>
          )}
          <Victims list={victims} r={d} change={change} />
          {step && (
            <When
              label={step}
              why="Leave this blank until it was done."
              value={d.done[id] || ''}
              onChange={t =>
                change(x => {
                  if (t) x.done[id] = t;
                  /* Without a day nothing asks about proof, so no answer to that stays behind. */ else {
                    delete x.done[id];
                    delete x.proof[id];
                  }
                })
              }
            />
          )}
          {step && d.done[id] && (
            <Question
              q={{ kind: 'choice', label: 'Is there proof of it?', options: YESNO }}
              value={d.proof[id] || ''}
              onChange={t =>
                change(x => {
                  x.proof[id] = t;
                })
              }
            />
          )}
        </div>
      )}
      <div class="group pad after steps">
        <dl>
          <dt>Starts with</dt>
          <dd>{nb(duty.starts)}</dd>
          <dt>Last moment</dt>
          <dd>{nb(duty.last)}</dd>
          <dt>Who acts</dt>
          <dd>{nb(duty.who)}</dd>
          <dt>To whom</dt>
          <dd>{nb(cap(duty.to))}</dd>
        </dl>
        {FACTS[duty.area] && (
          <button
            type="button"
            class="link"
            onClick={() => {
              if (!allFull()) return;
              if (changed) keep();
              saved();
              setTimeout(() => onFacts(FACTS[duty.area]), 240);
            }}
          >
            {changed ? 'Save, and change the facts behind this' : 'Change the facts behind this'}
          </button>
        )}
      </div>
      {row && row.points.length > 0 && (
        <>
          <h2>For the attorney to decide or check</h2>
          <div class="group pad law">
            {row.points.map(t => (
              <p>{nb(t)}</p>
            ))}
          </div>
        </>
      )}
      <h2>The rule</h2>
      <div class="group pad law">
        <p>{nb(duty.text)}</p>
        {duty.penalty && <p>{nb(duty.penalty)}</p>}
        {duty.after && <p>{nb(duty.after)}</p>}
        <p class="cites">
          {duty.authority.map(a => (
            <Cite cite={a.cite} url={a.url} />
          ))}
        </p>
        <p class="stands">{nb(ruleStatus(duty.id))}</p>
      </div>
    </DraftSheet>
  );
}
