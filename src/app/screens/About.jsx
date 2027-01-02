import { useEffect, useRef } from 'preact/hooks';
import { edit, state as live, useDraft } from '../store.js';
import { boardName, boards, hitsOf, nb } from '../model.js';
import { victimsOf } from '../duties.js';
import { ASK, CITIZEN, EARLIER_CITIZEN, FLAGS, JOBS, ROLES, SUBJECTS } from '../areas.js';
import { rolesOf } from '../../engine/duties.mjs';
import { risksOf } from '../../engine/risks.mjs';
import { DraftSheet, Segmented } from '../ui.jsx';
import { tap } from '../platform.js';
import { YESNO } from '../questions.js';
import { Question } from './Answers.jsx';
import { useStill } from './Facts.jsx';
import { RiskFacts } from './RiskFacts.jsx';
import { useSaved } from './Saved.jsx';

/* Yes, no, or not asked. The third is where every question starts, and it is never read as a no. */
const TRI = [
  ['yes', 'Yes'],
  ['no', 'No'],
  [
    '',
    <>
      <span aria-hidden="true">?</span>
      <span class="sr">Not known</span>
    </>,
  ],
];
function Ask({ f, value, onChange }) {
  const still = useStill(),
    label = f.q || f.label;
  return (
    <div class="switch-row tri" data-id={'ask-' + f.id}>
      <span>
        <b>{label}</b>
        {f.why && <small>{nb(f.why)}</small>}
      </span>
      <Segmented
        label={label}
        value={value === undefined ? '' : value ? 'yes' : 'no'}
        options={TRI}
        onChange={(x, el) => {
          still(el);
          onChange(x === '' ? undefined : x === 'yes');
        }}
      />
    </div>
  );
}
/* Citizenship: Yes, No or Unsure. None of them is chosen before it is asked. Here a question mark beside Unsure would be two words for one thing, so an answer is taken back with a line of its own. */
function AskCitizen({ f, value, onChange }) {
  const still = useStill(),
    box = useRef(),
    now = CITIZEN.find(x => x[2] === value);
  return (
    <div class="switch-row tri three" data-id={'ask-' + f.id} ref={box}>
      <span>
        <b>{f.q}</b>
        <small>{nb(f.why)}</small>
        {value === 'unsure' && (
          <small class="now">Until you know, Unsure is treated like No: the immigration rules are shown.</small>
        )}
        {value === true && (
          <small class="now">
            {nb(
              `This case was answered in an earlier version with “${EARLIER_CITIZEN}”. That still counts. Choose No or Unsure to make it exact.`,
            )}
          </small>
        )}
      </span>
      <div>
        <Segmented
          label={f.q}
          value={now ? now[0] : ''}
          options={CITIZEN.map(x => x.slice(0, 2))}
          onChange={(x, el) => {
            still(el);
            onChange(CITIZEN.find(o => o[0] === x)[2]);
          }}
        />
        {value !== undefined && (
          <button
            type="button"
            class="link"
            onClick={() => {
              tap();
              onChange(undefined);
              box.current.querySelector('[role=radio]').focus();
            }}
          >
            Clear answer
          </button>
        )}
      </div>
    </div>
  );
}
/* The private questions about the person. Nothing changes until Save. at: the question to open at. from: the place it was opened from, which then says what was saved. */
export function About({ onClose, at, from }) {
  const c = live.current,
    [p, change] = useDraft('about-draft', c.profile || {}),
    [r, changeRisks] = useDraft('about-risks', risksOf(c)),
    roles = rolesOf(p),
    n = ASK.filter(id => p[id] !== undefined).length,
    saved = useSaved(from);
  useEffect(() => {
    const ask = at && document.querySelector(`.sheet [data-id=ask-${at}]`);
    if (!ask) return;
    ask.scrollIntoView({ block: 'start' });
    ask.querySelector('[role=radio][tabindex="0"]').focus({ preventScroll: true });
  }, []);
  const role = id =>
    change(x => {
      const l = rolesOf(x);
      x.childRole = l.includes(id) ? l.filter(r => r !== id) : [...l, id];
    });
  return (
    <DraftSheet
      title="About the defendant"
      sub={`For this case${
        c.offer ? ', as filed and in the offer' : ' only'
      }. Ask these in private. A question mark, or no choice, means not asked, never no.`}
      save={n ? `Save ${n} ${n > 1 ? 'answers' : 'answer'}` : 'Save'}
      draft={['about-draft', 'about-risks']}
      onClose={onClose}
      onSave={() =>
        saved(n, () =>
          edit(x => {
            x.profile = p;
            x.risks = r;
          }),
        )
      }
    >
      <div class="group pad">
        {ASK.map(id => {
          const f = FLAGS.find(q => q.id === id),
            One = id === 'noncitizen' ? AskCitizen : Ask;
          return (
            <>
              <One
                f={f}
                value={p[id]}
                onChange={t =>
                  change(x => {
                    if (t === undefined) delete x[id];
                    else x[id] = t;
                  })
                }
              />
              {p[id] && <RiskFacts id={id} r={r} change={changeRisks} victims={victimsOf(hitsOf(c))} />}
              {id === 'children' && p.children && (
                <div class="under">
                  <p class="foot">Which ones? The role decides who must be told.</p>
                  <div class="chips">
                    {ROLES.map(([k, words]) => (
                      <button
                        type="button"
                        class="chip"
                        aria-pressed={roles.includes(k)}
                        onClick={() => {
                          tap();
                          role(k);
                        }}
                      >
                        {words}
                      </button>
                    ))}
                  </div>
                  {roles.includes('school') && (
                    <Question
                      q={{
                        kind: 'choice',
                        options: YESNO,
                        label: 'Is the person an educator?',
                        why: 'An educator holds a certificate, or works for a charter school or a contracted provider in a post that would need one. A criminal complaint can then start 72 hours without an arrest.',
                        cite: '24 P.S. §§ 2070.1b, 2070.9a(c)',
                      }}
                      value={p.educator || ''}
                      onChange={t =>
                        change(x => {
                          if (t) x.educator = t;
                          else delete x.educator;
                        })
                      }
                    />
                  )}
                  {roles.includes('resident') && !roles.includes('foster') && (
                    <>
                      <Question
                        q={{
                          kind: 'age',
                          label: 'Age of the person who lives there',
                          why: 'A person under 18 does not count.',
                          cite: '23 Pa.C.S. § 6344(d)(4.1), (o), (p)',
                        }}
                        value={p.homeAge || ''}
                        onChange={t =>
                          change(x => {
                            x.homeAge = t;
                          })
                        }
                      />
                      <Question
                        q={{
                          kind: 'age',
                          label: 'Days lived there in one calendar year',
                          why: 'The year with the most days. Approval of the home turns on 30. The 72-hour notice does not.',
                          cite: '23 Pa.C.S. § 6344(o), (p)',
                        }}
                        value={p.homeDays || ''}
                        onChange={t =>
                          change(x => {
                            x.homeDays = t;
                          })
                        }
                      />
                    </>
                  )}
                </div>
              )}
              {id === 'licensed' && p.licensed && (
                <div class="under">
                  <Boards
                    value={p.boards || []}
                    onChange={b =>
                      change(x => {
                        x.boards = b;
                      })
                    }
                  />
                </div>
              )}
            </>
          );
        })}
      </div>
    </DraftSheet>
  );
}
function Boards({ value, onChange }) {
  return (
    <div class="field">
      <label>
        <span>License or job</span>
        <select
          value=""
          onChange={e => {
            const b = e.currentTarget.value;
            if (b) onChange([...new Set([...value, b])]);
            e.currentTarget.value = '';
          }}
        >
          <option value="">{value.length ? 'Add another license or job' : 'Choose a license or job'}</option>
          <optgroup label="State licensing boards">
            {boards
              .filter(b => !value.includes(b.slug))
              .map(b => (
                <option value={b.slug}>{b.name}</option>
              ))}
          </optgroup>
          <optgroup label="Other licenses and jobs">
            {JOBS.filter(j => !value.includes('job:' + j)).map(j => (
              <option value={'job:' + j}>{SUBJECTS[j]}</option>
            ))}
          </optgroup>
        </select>
      </label>
      {value.length > 0 && (
        <div class="chips">
          {value.map(slug => (
            <button
              type="button"
              class="chip on"
              aria-label={'Remove ' + boardName(slug)}
              onClick={() => onChange(value.filter(x => x !== slug))}
            >
              {boardName(slug)} ×
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
