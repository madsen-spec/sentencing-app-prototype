/* The third step: which line of the list each count is, and what else goes from the interview into the case. A person picks every line, also where there is only one. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { ArrowLeft } from 'lucide-preact';
import { specOf } from '../../engine/index.mjs';
import { COUNTIES } from '../../engine/risks.mjs';
import { dayWords, hourWords } from '../../engine/calendar.mjs';
import { FLAGS } from '../areas.js';
import { charge, newCharge } from '../model.js';
import { find } from '../find.js';
import { tap } from '../platform.js';
import { catalog, lineText } from '../intake/lines.js';
import { stays } from '../intake/Match.jsx';
import * as A from './answers.mjs';
import * as C from './charges.mjs';

const FEW = 6,
  many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`,
  list = l => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]);
/* Why a line has no figures for the day of the offense, in the words of the case. */
const closed = (e, day) => charge(newCharge(specOf(e.id), { offenseDate: day }), null).row.none?.text || '';
const lineOf = pick => (pick?.choice ? catalog().find(e => String(e.id) === pick.choice) : null);
/* The lines that a search on Charges would show. */
function searched(q) {
  const r = find(q),
    known = new Set(catalog().map(e => e.id));
  return (r.which ? r.which.listed.flatMap(x => x.lines) : r.results.map(x => x.e)).filter(e => known.has(e.id));
}
function Count({ job, x }) {
  const pick = job.s.picks[x.row] || {},
    put = patch => job.pick(x.row, patch),
    [query, setQuery] = useState(''),
    [all, setAll] = useState(false),
    line = lineOf(pick),
    day = A.offenseDay(x.date),
    asked = query.trim(),
    cited = C.linesFor(x, catalog()),
    exact = cited.filter(e => C.exactly(x, e, catalog())),
    offers = asked
      ? searched(asked)
      : exact.length && !all
      ? exact
      : cited.length
      ? cited
      : x.desc
      ? searched(x.desc)
      : [],
    few = all || asked ? offers.slice(0, 40) : offers.slice(0, FEW),
    shown = line && !few.includes(line) ? [line, ...few] : few,
    issue = C.rowIssue(x, pick, line, closed),
    unfit = C.formIssue(line, pick.form),
    before = C.arrestBefore(job.s.answers, x),
    differs = line && !C.exactly(x, line, catalog()),
    id = 'fm-' + x.row;
  if (pick.out)
    return (
      <li class="ci-match">
        <h3>Count {x.n}</h3>
        <p>{[x.cite, x.desc].filter(Boolean).join(' · ')}. Not in the case. It stays in the interview answers.</p>
        <button type="button" class="link" onClick={() => (tap(), put({ out: false }))}>
          Take it in again
        </button>
      </li>
    );
  return (
    <li class={'ci-match' + (C.ready(x, pick, line, closed, catalog()) ? ' ok' : '')}>
      <small>
        {[day ? dayWords(day) : x.date || 'No offense date', x.event && `event ${x.event.toUpperCase()}`]
          .filter(Boolean)
          .join(', ')}
      </small>
      <h3>
        Count {x.n || '?'}: {x.desc || 'no description'}
      </h3>
      <p>
        On the form: {x.cite || 'no citation'} · {x.grade || 'no grade'}
      </p>
      {before && (
        <p class="notice">This day is after the arrest on {dayWords(before)}. Check both on the charging papers.</p>
      )}
      {issue && (
        <p class="notice stop">
          {issue}{' '}
          <button type="button" class="link" onClick={() => (tap(), job.goto('02'))}>
            Go back to the charges on the form
          </button>
        </p>
      )}
      <fieldset class="ci-lines">
        <legend>Which offense is it?</legend>
        {shown.map(e => (
          <label key={e.id}>
            <input
              type="radio"
              name={id + '-line'}
              checked={pick.choice === String(e.id)}
              onChange={() => (tap(), put({ choice: String(e.id), differs: false }))}
            />
            <span>
              <b>{lineText(e).title}</b>
              <small>{lineText(e).more}</small>
            </span>
          </label>
        ))}
        {!shown.length && (
          <p class="foot">
            {asked ? 'Nothing was found for that.' : 'Nothing in the list has this citation. Search for the offense.'}
          </p>
        )}
        {!asked && !all && cited.length > few.length && (
          <button type="button" class="link" onClick={() => (tap(), setAll(true))}>
            Show every line of this section
          </button>
        )}
      </fieldset>
      <div class="ci-field">
        <label for={id + '-find'}>Find another offense</label>
        <input
          type="text"
          id={id + '-find'}
          value={query}
          placeholder="Citation or name"
          autocomplete="off"
          enterkeyhint="search"
          onInput={e => setQuery(e.currentTarget.value)}
        />
      </div>
      {line && (
        <div class="ci-field">
          <label for={id + '-form'}>How is it charged?</label>
          <select
            id={id + '-form'}
            value={pick.form || ''}
            aria-describedby={unfit ? id + '-unfit' : undefined}
            onChange={e => (tap(), put({ form: e.currentTarget.value, differs: false }))}
          >
            <option value="">Choose</option>
            {C.FORMS.map(([k, t]) => (
              <option key={k} value={k}>
                {t}
              </option>
            ))}
          </select>
          {unfit && (
            <p class="notice stop" id={id + '-unfit'}>
              {unfit}
            </p>
          )}
        </div>
      )}
      {differs && (
        <label class="ci-tick">
          <input
            type="checkbox"
            checked={!!pick.differs}
            onChange={e => (tap(), put({ differs: e.currentTarget.checked }))}
          />
          <span>
            The citation or the grade on the form is not the one of this line. I checked the difference on the charging
            papers.
          </span>
        </label>
      )}
      <button type="button" class="link" onClick={() => (tap(), put({ out: true }))}>
        Leave this count out of the case
      </button>
    </li>
  );
}
/* One thing that the case has a place for and the form only names. It stays open until a person picks it. */
const Choice = ({ id, label, said, value, options, onChange }) => (
  <div class="ci-field">
    <label for={id}>{label}</label>
    <select id={id} value={value || ''} onChange={e => (tap(), onChange(e.currentTarget.value))}>
      <option value="">Leave open</option>
      {options.map(([k, t]) => (
        <option key={k} value={k}>
          {t}
        </option>
      ))}
    </select>
    <small>On the form: {said}</small>
  </div>
);
export function CasePage({ job, target, onCommit }) {
  const { answers: r, picks, more, sure } = job.s,
    v = r.values,
    rows = A.charges(r).map(row => C.rowIn(r, row)),
    inCase = rows.filter(x => !picks[x.row]?.out),
    out = rows.filter(x => picks[x.row]?.out),
    issue = C.listIssue(r),
    left = inCase.filter(x => !C.ready(x, picks[x.row], lineOf(picks[x.row]), closed, catalog())).length,
    open = A.nextOpen(r),
    arrest = C.arrestOf(r),
    priors = C.PRIORS.filter(([k]) => ['yes', 'no'].includes(v[k])),
    hearing = A.dayOf(v.hearing),
    sentencing = A.dayOf(v.sentence),
    /* What goes in, taken from the case itself, so that nothing goes in unnamed. */
    into = C.caseOf({ ...r, rows: { ...r.rows, c: [] } }, {}, [], more),
    person = Object.keys(into.profile).map(k => FLAGS.find(f => f.id === k).ask),
    goes = [
      inCase.length ? many(inCase.length, 'charge') : 'no charge',
      /^[0-4]$/.test(v.prs) && `prior record score ${v.prs}, marked as assumed`,
      hearing && `the plea hearing on ${dayWords(hearing)}`,
      sentencing && `the sentencing on ${dayWords(sentencing)}`,
      into.arrest && `the arrest on ${dayWords(into.arrest.slice(0, 10))}, with its deadlines`,
      into.risks.paper && `the ${into.risks.paper} as the charging paper`,
      into.risks.county && `${into.risks.county} County`,
      ...C.PRIORS.filter(([k]) => into.history[k]).map(
        ([k, label]) => `${into.history[k] === 'some' ? 'an' : 'no'} ${label[0].toLowerCase()}${label.slice(1)}`,
      ),
    ].filter(Boolean),
    head = useRef();
  useEffect(() => head.current?.focus(), []);
  return (
    <>
      <div class="ci-body">
        <div class="ci-narrow">
          <button type="button" class="link" onClick={() => (tap(), job.goto(job.s.section))}>
            <ArrowLeft size={18} aria-hidden="true" /> Back to the answers
          </button>
          <h3 class="ci-title" ref={head} tabIndex={-1}>
            {rows.length ? many(rows.length, 'charge') + ' on the form' : 'No charge on the form'}
          </h3>
          {!rows.length && (
            <p>
              {+v.total > 0 && `The count total on the form is ${+v.total}, and no charge is filled in. `}
              The case opens with the other answers{+v.total > 0 && ' and without a charge'}. Add a charge there, or go
              back and enter it here.
            </p>
          )}
          {issue && (
            <p class="notice stop" role="alert">
              {issue}{' '}
              <button type="button" class="link" onClick={() => (tap(), job.goto('02'))}>
                Go back to the charges on the form
              </button>
            </p>
          )}
          <ol class="ci-matches">
            {rows.map(x => (
              <Count key={x.row} {...{ job, x }} />
            ))}
          </ol>
          {(v.filing.trim() || v.county.trim() || v.arrest.trim() || priors.length > 0) && (
            <section class="fm-more">
              <h3>What the form leaves to counsel</h3>
              <p class="foot">
                Each of these can start a deadline or raise a sentence, so none is taken over by itself.
              </p>
              {v.filing.trim() && (
                <Choice
                  id="fm-paper"
                  label="Charging paper"
                  said={v.filing}
                  value={more.paper}
                  options={C.PAPERS}
                  onChange={paper => job.be({ paper })}
                />
              )}
              {v.county.trim() && (
                <Choice
                  id="fm-place"
                  label="County"
                  said={v.county}
                  value={more.county}
                  options={COUNTIES.map(c => [c, c])}
                  onChange={county => job.be({ county })}
                />
              )}
              {arrest ? (
                <label class="ci-tick">
                  <input
                    type="checkbox"
                    checked={!!more.arrest}
                    onChange={e => (tap(), job.be({ arrest: e.currentTarget.checked }))}
                  />
                  <span>
                    Count deadlines from the arrest at {hourWords(arrest)} on {dayWords(arrest.slice(0, 10))}, Eastern
                    time. I checked the day and the hour.
                  </span>
                </label>
              ) : (
                v.arrest.trim() && (
                  <p class="foot">
                    The arrest, “{v.arrest}”, stays in the interview. It is not a past day with a time, such as
                    11/09/2026 16:20.
                  </p>
                )
              )}
              {priors.map(([k, label]) => (
                <Choice
                  key={k}
                  id={'fm-prior-' + k}
                  label={label}
                  said={v[k] === 'yes' ? 'Yes' : 'No'}
                  value={more[k]}
                  options={
                    v[k] === 'yes'
                      ? [['some', 'There are some. Details to follow in the case']]
                      : [['none', 'None. I checked the record']]
                  }
                  onChange={x => job.be({ [k]: x })}
                />
              ))}
            </section>
          )}
          <section class="ci-final">
            <h3>Before the case opens</h3>
            <p>
              <b>
                Into {target.fresh ? 'the empty case' : 'a new case'}: {list(goes)}.
              </b>{' '}
              {!target.fresh && stays(target)}
            </p>
            {(person.length > 0 || into.risks.carry) && (
              <p>
                <b>The answers about the defendant go in too:</b>{' '}
                {list([...person, ...(into.risks.carry ? ['license to carry'] : [])])}. They are kept with the case and
                can show in a report.
              </p>
            )}
            {out.length > 0 && <p>Left out: {list(out.map(x => `count ${x.n}`))}.</p>}
            <p>
              Name, contacts, earlier matters and notes go no further. All answers stay in this window as “Interview
              answers” beside the case. That page is not saved or put in a report, and it is gone when this window
              closes or reloads.
            </p>
            {v.urgent.trim() && (
              <p class="notice stop">
                The form speaks of orders, notices or deadlines: “{v.urgent}”. Nothing is scheduled from it. Enter each
                one in the case.
              </p>
            )}
            <label class="ci-tick">
              <input
                type="checkbox"
                disabled={!!open || !!issue || left > 0}
                aria-describedby={open || issue || left > 0 ? 'fm-open' : undefined}
                checked={sure}
                onChange={e => job.sure(e.currentTarget.checked)}
              />
              <span>
                I am the attorney or work under one.{' '}
                {inCase.length > 0
                  ? 'I checked each count, how it is charged and its day against the charging papers.'
                  : 'I checked these answers.'}
              </span>
            </label>
          </section>
        </div>
      </div>
      <footer class="ci-foot">
        {open ? (
          <p class="foot" role="status" id="fm-open">
            Section {A.SECTIONS.indexOf(open) + 1} is not confirmed.{' '}
            <button type="button" class="link" onClick={() => (tap(), job.goto(open))}>
              Go there
            </button>
          </p>
        ) : issue ? (
          <p class="foot" role="status" id="fm-open">
            {issue}{' '}
            <button type="button" class="link" onClick={() => (tap(), job.goto('02'))}>
              Go back to the charges on the form
            </button>
          </p>
        ) : (
          left > 0 && (
            <p class="foot" role="status" id="fm-open">
              {many(left, 'charge')} still to settle.
            </p>
          )
        )}
        <button
          type="button"
          class="btn full"
          disabled={!!open || !!issue || left > 0 || !sure}
          onClick={() => (tap(), onCommit())}
        >
          Open the case{inCase.length > 0 && ` with ${many(inCase.length, 'charge')}`}
        </button>
      </footer>
    </>
  );
}
