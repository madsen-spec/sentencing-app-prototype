/* The third step: which line of the Commission's list each checked row is, and the day of the offense. Only lines with exactly the same title, section, subsection and grade are offered, and a person picks one even where there is only one. All rows go into the case together or none does. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { ArrowLeft, FileText } from 'lucide-preact';
import { gradeText, nb } from '../model.js';
import { tap } from '../platform.js';
import {
  dayNow,
  keyOf,
  linesNear,
  optionsFor,
  packetIssue,
  readyRow,
  sourceDate,
  validDate,
  writtenOtherwise,
} from './decisions.mjs';
import { catalog, lineText } from './lines.js';
import { namesOf } from './Check.jsx';
import { PageView } from './PageView.jsx';
import { isBox } from '../../reader/notes.mjs';

const many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;
export const stays = t => (t.name ? `“${t.name}” stays as it is.` : 'The open case stays as it is.');
const FEW = 12;
function Line({ row, i, job, issue }) {
  const k = keyOf(row),
    list = optionsFor(row, catalog()),
    printed = !!row.offense_date,
    /* A day that the row says is the row's own, whatever was entered before. */
    pick = {
      choice: '',
      date: '',
      ok: false,
      ...job.s.choices[k],
      ...(printed && { date: sourceDate(row.offense_date) }),
    },
    put = patch => job.choose(k, { ...pick, ok: false, ...patch }),
    other = list.length ? [] : writtenOtherwise(row, catalog()),
    near = list.length || other.length ? [] : linesNear(row, catalog()),
    badDate = printed && !sourceDate(row.offense_date),
    can = readyRow(row, { ...pick, ok: true }, list),
    [seen, setSeen] = useState(false),
    x = job.s.reading.extraction,
    n = row.evidence.page,
    was = job.readOf(row.id);
  return (
    <li class={'ci-match' + (pick.ok ? ' ok' : '')}>
      <small>
        Page {row.evidence.page}, offense {row.number}, {many(row.counts, 'count')}
      </small>
      <h3>{row.description}</h3>
      <p>
        {row.title} § {row.section}
        {row.subsection ? ' ' + row.subsection : ''} · {row.grade}
      </p>
      <button type="button" class="link" aria-expanded={seen} onClick={() => (tap(), setSeen(!seen))}>
        <FileText size={17} aria-hidden="true" /> {seen ? 'Hide the page' : 'Show the page'}
      </button>
      {seen && (
        <PageView
          job={job}
          n={n}
          total={x.page_count}
          base={(360 - (x.pages[n - 1].rotation || 0)) % 360}
          marks={isBox(row.evidence.box) ? [{ box: row.evidence.box, kind: 'row', main: true }] : []}
        />
      )}
      {was?.inchoate && !row.inchoate && (
        <p class="notice stop">
          The page was read as “{was.inchoate}.” As it stands now, the completed offense is added.
        </p>
      )}
      {other.length > 0 ? (
        <div class="notice stop">
          <p>
            The list writes this subsection {other.join(' or ')}. If the page means the same, write it that way and
            check the row again.
          </p>
          {other.map(x => (
            <button type="button" class="link" key={x} onClick={() => (tap(), job.rewrite(row.id, 'subsection', x))}>
              Write {x}
            </button>
          ))}
        </div>
      ) : list.length === 0 ? (
        <div class="notice stop">
          <p>
            No line has exactly this title, section, subsection and grade. Go back and compare the row with the page. If
            the page is right, leave the row out with a reason. The other rows can then go in, and you add this charge
            by hand in the case.
          </p>
          {near.length > 0 && (
            <>
              <p>
                {near.length > FEW
                  ? `The list has ${near.length} subsections and grades under this section. The first ${FEW}:`
                  : 'Under this section the list has:'}
              </p>
              <ul>
                {near.slice(0, FEW).map(e => (
                  <li key={e.id}>
                    {nb(e.cite)} · {gradeText(e.cls)}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      ) : (
        <>
          <fieldset class="ci-lines">
            <legend>Which line is it?</legend>
            {list.map(e => (
              <label key={e.id}>
                <input
                  type="radio"
                  name={'line-' + k}
                  checked={pick.choice === String(e.id)}
                  onChange={() => (tap(), put({ choice: String(e.id) }))}
                />
                <span>
                  <b>{lineText(e).title}</b>
                  <small>{lineText(e).more}</small>
                </span>
              </label>
            ))}
          </fieldset>
          <div class="ci-field">
            <label for={'day-' + i}>Day of the offense</label>
            {badDate ? (
              <p class="notice stop">
                The row says “{row.offense_date}”. One full day is needed, such as 07/15/2026, from January 1, 2024 to
                today. Go back to correct the row if it was misread.
              </p>
            ) : (
              <input
                id={'day-' + i}
                type="date"
                min="2024-01-01"
                max={dayNow()}
                value={pick.date}
                disabled={printed}
                onInput={e => put({ date: e.currentTarget.value })}
              />
            )}
            {printed && !badDate && <small>From the row. Go back to change it.</small>}
            {!printed && pick.date >= '1000' && !validDate(pick.date) && (
              <p class="notice stop">
                The app covers offenses from January 1, 2024 to today. For an earlier day, go back, leave this row out
                with a reason and look the charge up by hand.
              </p>
            )}
          </div>
          <label class="ci-tick">
            <input
              type="checkbox"
              checked={pick.ok}
              disabled={!can || !!issue}
              onChange={e => (tap(), job.choose(k, { ...pick, ok: e.currentTarget.checked }))}
            />
            <span>
              {printed
                ? `I compared the line, the grade, the day and the ${many(row.counts, 'count')} with the page.`
                : `I compared the line, the grade and the ${many(
                    row.counts,
                    'count',
                  )} with the page. The day is the one I entered.`}
            </span>
          </label>
        </>
      )}
    </li>
  );
}
export function Match({ job, target, earlier, onCommit }) {
  const { mapped, choices, sure } = job.s,
    p = mapped.projection,
    issue = packetIssue(p, mapped.review.extraction),
    total = p.charges.reduce((n, r) => n + (r.counts || 0), 0),
    left = p.charges.filter(r => !readyRow(r, choices[keyOf(r)], optionsFor(r, catalog()))).length,
    out = job.leftOut(),
    dated = p.charges.map(r => choices[keyOf(r)]?.date).find(Boolean),
    undated = p.charges.filter(r => !r.offense_date && !choices[keyOf(r)]?.date),
    names = namesOf(mapped.review.extraction.groups[0]?.references),
    head = useRef();
  useEffect(() => head.current?.focus(), []);
  return (
    <>
      <div class="ci-body">
        <div class="ci-narrow">
          <button type="button" class="link" onClick={job.back}>
            <ArrowLeft size={18} aria-hidden="true" /> Back to the check
          </button>
          <h3 class="ci-title" ref={head} tabIndex={-1}>
            {many(p.charges.length, 'row')}, {many(total, 'allegation')}
          </h3>
          {issue && (
            <p class="notice stop" role="alert">
              {issue}
            </p>
          )}
          {out.length > 0 && (
            <div class="notice">
              <p>Left out, and not added to the case:</p>
              <ul>
                {out.map(e => (
                  <li key={e.id}>
                    Page {e.page}, {e.text || 'no description'}: {e.note}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <ol class="ci-matches">
            {p.charges.map((r, i) => (
              <Line key={keyOf(r)} row={r} i={i} job={job} issue={issue} />
            ))}
          </ol>
          {dated && undated.length > 0 && (
            <button
              type="button"
              class="btn quiet full"
              onClick={() =>
                undated.forEach(r => {
                  const k = keyOf(r);
                  job.choose(k, { choice: '', ...job.s.choices[k], date: dated, ok: false });
                })
              }
            >
              Use the same day for the other {undated.length === 1 ? 'row' : undated.length + ' rows'}
            </button>
          )}
          <section class="ci-final">
            <h3>Before they go into the case</h3>
            <p>
              <b>
                {many(total, 'allegation')} from {many(p.charges.length, 'row')}
              </b>{' '}
              {target.fresh ? 'will go into the empty case that is open.' : `will go into a new case. ${stays(target)}`}{' '}
              They are entered as charged, with no plea and no finding of guilt. Each keeps the number that the
              complaint prints, which can differ from the count in a later information.
            </p>
            {earlier && (
              <p class="notice stop">
                This document was already read into “{earlier}”. Adding it again makes a second case with the same
                charges.
              </p>
            )}
            {names && <p>The pages name {names}.</p>}
            <label class="ci-tick">
              <input
                type="checkbox"
                checked={sure.person}
                onChange={e => job.be({ person: e.currentTarget.checked, counsel: false })}
              />
              <span>
                Every page belongs to this one person and this one complaint, and no page or charge is missing
                {out.length > 0 && ` except the ${many(out.length, 'row')} left out above`}.
              </span>
            </label>
            <label class="ci-tick">
              <input
                type="checkbox"
                disabled={!sure.person || !!issue || left > 0}
                checked={sure.counsel}
                onChange={e => job.be({ counsel: e.currentTarget.checked })}
              />
              <span>I am the attorney or work under one, and these are the charges to work with.</span>
            </label>
          </section>
        </div>
      </div>
      <footer class="ci-foot">
        {left > 0 && (
          <p class="foot" role="status">
            {many(left, 'row')} still to match.
          </p>
        )}
        <button
          type="button"
          class="btn full"
          disabled={!!issue || left > 0 || !sure.person || !sure.counsel}
          onClick={() => (tap(), onCommit())}
        >
          Add {many(total, 'charge')} to {target.fresh ? 'the case' : 'a new case'}
        </button>
      </footer>
    </>
  );
}
