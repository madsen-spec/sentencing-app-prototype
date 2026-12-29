import { Plus } from 'lucide-preact';
import { nb, newUid } from '../model.js';
import { RISK, RISK_LEAD, YESNO } from '../questions.js';
import { OWN_BANS } from '../risks.js';
import { blankContempt, blankOrder } from '../../engine/risks.mjs';
import { tap } from '../platform.js';
import { Question } from './Answers.jsx';
import { When } from './When.jsx';

/* What is asked under three of the private answers: guns, a custody case, and a protection order or a contempt case about one. Not known is an answer of its own, and never a no. The county of the criminal case is not taken for any other. */
/* Who the victim was, for each charge that it matters for. */
export const Victims = ({ list, r, change }) =>
  list.map(v => (
    <Question
      key={v.uid}
      q={{
        kind: 'choice',
        label: v.label,
        why: v.name + '. ' + RISK.victimWhy,
        options: RISK.victimOf(r.victim[v.uid]),
      }}
      value={r.victim[v.uid] || ''}
      onChange={t =>
        change(x => {
          if (t) x.victim[v.uid] = t;
          else delete x.victim[v.uid];
        })
      }
    />
  ));
/* One list of questions over one set of facts. */
const Facts = ({ list, of, put }) =>
  list
    .filter(([, , q]) => !q.if || q.if(of))
    .map(([k, label, q]) =>
      q.when ? (
        <When key={k} label={label} why={q.why} cite={q.cite} value={of[k]} onChange={t => put(k, t)} />
      ) : (
        <Question
          key={k}
          q={
            q.day
              ? { kind: 'date', label, why: q.why, cite: q.cite }
              : { kind: 'choice', label, why: q.why, cite: q.cite, options: q.options || YESNO, long: q.long }
          }
          value={of[k]}
          onChange={t => put(k, t)}
        />
      ),
    );
function Several({ list, name, facts, add, onAdd, onRemove, onPut }) {
  return (
    <>
      {list.map((x, i) => (
        <div class="one-of" role="group" aria-label={`${name} ${i + 1}`} data-id={x.id} key={x.id}>
          <div class="head">
            <b>
              {name} {i + 1}
            </b>
            <button type="button" class="link" onClick={() => onRemove(x.id)}>
              Remove
            </button>
          </div>
          <Facts list={facts} of={x} put={(k, t) => onPut(x.id, k, t)} />
        </div>
      ))}
      <button
        type="button"
        class="btn quiet full"
        onClick={() => {
          tap();
          onAdd();
        }}
      >
        <Plus size={18} aria-hidden="true" /> {list.length ? 'Add another ' + add : 'Add a ' + add}
      </button>
    </>
  );
}
/* id: the private question that was answered with Yes. r: the facts (engine/risks.mjs). change(fn) lets fn alter a copy. victims: the charges for which it matters who the victim was. */
export function RiskFacts({ id, r, change, victims = [] }) {
  if (id === 'gun')
    return (
      <div class="under" data-id="facts-gun">
        <Facts
          list={RISK.gun}
          of={r}
          put={(k, t) =>
            change(x => {
              x[k] = t;
            })
          }
        />
        <Victims list={victims} r={r} change={change} />
        <div class="foot own-bans">
          <p>{nb(OWN_BANS.lead)}</p>
          <ul>
            {OWN_BANS.list.map(([words, cite]) => (
              <li key={cite}>
                {nb(words)}. <cite>{nb(cite)}</cite>
              </li>
            ))}
          </ul>
          <p>{nb(OWN_BANS.end)}</p>
        </div>
      </div>
    );
  if (id === 'family')
    return (
      <div class="under" data-id="facts-family">
        <div class="foot">
          {RISK_LEAD.custody.map(t => (
            <p key={t}>{nb(t)}</p>
          ))}
        </div>
        <Facts
          list={RISK.custody}
          of={r.custody}
          put={(k, t) =>
            change(x => {
              x.custody[k] = t;
            })
          }
        />
      </div>
    );
  if (id !== 'order') return null;
  const lists = [
    ['orders', 'Protection order', 'protection order', RISK.orders, blankOrder],
    ['contempts', 'Contempt case', 'contempt case', RISK.contempts, blankContempt],
  ];
  return (
    <div class="under" data-id="facts-order">
      <p class="foot">
        An order and a contempt case are cases of their own. They stay here whatever happens to the charges.
      </p>
      {lists.map(([k, name, add, facts, blank]) => (
        <Several
          list={r[k]}
          name={name}
          add={add}
          facts={facts}
          onAdd={() =>
            change(x => {
              x[k].push(blank(newUid()));
            })
          }
          onRemove={uid =>
            change(x => {
              x[k] = x[k].filter(y => y.id !== uid);
            })
          }
          onPut={(uid, f, t) =>
            change(x => {
              x[k].find(y => y.id === uid)[f] = t;
            })
          }
        />
      ))}
      <Question
        q={{
          kind: 'choice',
          label: RISK.county[0],
          why: RISK.county[2],
          options: RISK.county[1],
        }}
        value={r.county}
        onChange={t =>
          change(x => {
            x.county = t;
          })
        }
      />
    </div>
  );
}
