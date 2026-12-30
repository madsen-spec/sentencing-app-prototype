/* The third step: which line of the Commission's list each checked charge is, and the day of the offense. Only lines with exactly the same title, section, subsection and grade are offered, and a person picks one even where there is only one. All charges go into the case together or none does. One that is not wanted can still be skipped here. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { ArrowLeft, FileText } from 'lucide-preact';
import { gradeText, nb } from '../model.js';
import { tap } from '../platform.js';
import {
  dayNow,
  formOf,
  keyOf,
  linesNear,
  onlyBegun,
  optionsFor,
  packetIssue,
  readyRow,
  sourceDate,
  validDate,
  writtenOtherwise,
} from './decisions.mjs';
import { begins, catalog, lineText } from './lines.js';
import { namesOf, quantity, times } from './Check.jsx';
import { viewOf } from './review.mjs';
import { land, reveal } from './land.js';
import { otherCase, papersOf } from './papers.mjs';
import { PageView } from './PageView.jsx';
import { isBox } from '../../reader/notes.mjs';
import { pagesText, vagueText } from './words.mjs';

const many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;
export const stays = t => (t.name ? `“${t.name}” stays as it is.` : 'The open case stays as it is.');
const FEW = 12,
  AS = { attempt: 'an attempt', solicitation: 'a solicitation', conspiracy: 'a conspiracy' },
  linesOf = row => optionsFor(row, catalog(), begins),
  /* The line and the day that a row has so far, as buildBatch() hands them over. */
  lineOf = (row, pick) => {
    const line = linesOf(row).find(e => String(e.id) === pick?.choice);
    return {
      id: line?.id,
      date: sourceDate(row.offense_date) || pick?.date,
      begun: !!line && !!formOf(row) && !onlyBegun(line),
    };
  },
  dayText = d =>
    new Date(d + 'T12:00:00').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
  /* 18 Pa.C.S. §§ 901 to 903: the attempt, the solicitation and the conspiracy themselves. */
  itself = row => row.title === '18' && { 901: 'an attempt', 902: 'a solicitation', 903: 'a conspiracy' }[row.section];
function Line({ row, i, job, issue }) {
  const k = keyOf(row),
    list = linesOf(row),
    form = formOf(row),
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
    ends = job.endedBy(row.id),
    can = readyRow(row, { ...pick, ok: true }, list, ends),
    /* The days that a docket sheet of the same case prints for this charge. */
    days = printed ? [] : job.daysOf(row.id),
    /* What a docket sheet of the same case says became of it. */
    beside = job.beside(row.id),
    /* Where another paper names another charge than the one that goes in. */
    unlike = beside
      .map(b => [
        b,
        [
          ...b.form.map(f => (f ? AS[f.toLowerCase()] : 'the finished offense')),
          ...b.section.map(s => 'section ' + s),
          ...b.subsection.map(s => 'subsection ' + s),
          ...b.grade.map(g => 'grade ' + g),
        ],
      ])
      .filter(([, l]) => l.length),
    /* Where another paper has more or fewer counts, and nobody has settled it. */
    often = beside.filter(b => b.more),
    /* The same offense goes in from another paper too. Unless a person listed it on its own, they may be one charge. */
    like = !job.s.review.own.includes(job.placeOf(row.id)) && job.near(row.id),
    twin = like?.exact && like.entry.status === 'checked' && like.entry,
    [seen, setSeen] = useState(false),
    x = job.s.reading.extraction,
    n = row.evidence.page,
    was = job.readOf(row.id);
  return (
    <li class={'ci-match' + (pick.ok ? ' ok' : '')}>
      <small>
        Page {row.evidence.page}
        {row.number ? `, offense ${row.number}` : ''}, {many(row.counts, 'count')}
      </small>
      <h3 tabIndex={-1}>{row.description}</h3>
      <p>
        {row.title} § {row.section}
        {row.subsection ? ' ' + row.subsection : ''} · {row.grade}
        {form && ` · as ${AS[form]}`}
      </p>
      <div class="ci-more">
        <button type="button" class="link" aria-expanded={seen} onClick={() => (tap(), setSeen(!seen))}>
          <FileText size={17} aria-hidden="true" /> {seen ? 'Hide the page' : 'Show the page'}
        </button>
        <button
          type="button"
          class="link"
          aria-label={`Skip ${row.description}`}
          onClick={() => {
            tap();
            /* The next charge is now where this one was. */
            job
              .skipLast(row.id)
              .then(() =>
                reveal(`.ci-matches > :nth-child(${i + 1}) h3`, '.ci-title', '.ci-rows .ci-row-head', '#ci-title'),
              );
          }}
        >
          Skip this charge
        </button>
      </div>
      {seen && (
        <PageView
          job={job}
          n={n}
          total={x.page_count}
          base={(360 - (x.pages[n - 1].rotation || 0)) % 360}
          marks={isBox(row.evidence.box) ? [{ box: row.evidence.box, kind: 'row', main: true }] : []}
        />
      )}
      {ends && (
        <div class="notice stop">
          <p>
            {ends}{' '}
            {pick.open ? 'You said that this charge is still open.' : 'If this charge is no longer open, skip it.'}
          </p>
          <button type="button" class="link" onClick={() => (tap(), put({ open: !pick.open, to: ends }))}>
            {pick.open ? 'Take that back' : 'It is still open'}
          </button>
        </div>
      )}
      {unlike.map(([b, l]) => (
        <p class="notice" key={b.group}>
          The {b.name}, {pagesText(b.pages)}, has {l.join(', ')}.
        </p>
      ))}
      {often.map(b => (
        <p class="notice" key={b.group}>
          The {b.name}, {pagesText(b.pages)}: {quantity(b).replace(/^It/, 'it')}. Here{' '}
          {b.several ? `it stands ${times(b.mine)}` : `the quantity is ${row.counts}`}.
        </p>
      ))}
      {twin && (
        <p class="notice stop">
          Page {twin.page} has the same offense, and it goes in too. If the two are one charge, skip this one.
        </p>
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
            {itself(row)
              ? `This is the section for ${itself(
                  row,
                )} itself. The figures come from the offense behind it. Go back, enter the section, subsection and grade of that offense, and name ${itself(
                  row,
                )} in its own field.`
              : form
              ? `No line with exactly this title, section, subsection and grade has figures for ${AS[form]}.`
              : 'No line has exactly this title, section, subsection and grade.'}{' '}
            {!itself(row) && 'Compare it with the page once more.'} If you skip it, the other charges can still go in,
            and you can add this one by hand in the case.
          </p>
          <button type="button" class="link" onClick={() => (tap(), job.revisit(row.id))}>
            Go back to this charge
          </button>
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
            {days
              .filter(d => d.day !== pick.date)
              .map(d => (
                <button
                  type="button"
                  class="link"
                  key={d.day}
                  onClick={() => (tap(), put({ date: d.day }), land('#day-' + i))}
                >
                  Use {dayText(d.day)}, from the {d.name}, {pagesText(d.pages)}
                </button>
              ))}
            {days.length > 1 && row.counts > 1 && (
              <small>
                The {many(row.counts, 'count')} get the same day here. You can change the day of each one in the case.
              </small>
            )}
            {!printed && pick.date >= '1000' && !validDate(pick.date) && (
              <p class="notice stop">
                The app covers offenses from January 1, 2024 to today. For an earlier day, skip this charge and look it
                up by hand.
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
export function Match({ job, target, earlier, known, onCommit }) {
  const { mapped, choices, sure } = job.s,
    p = mapped.projection,
    issue = packetIssue(p, mapped.review.extraction),
    total = p.charges.reduce((n, r) => n + (r.counts || 0), 0),
    left = p.charges.filter(r => !readyRow(r, choices[keyOf(r)], linesOf(r), job.endedBy(r.id))).length,
    papers = papersOf(mapped.review.extraction),
    paper = papers[0]?.name || 'paper',
    from = [...new Set(p.charges.map(r => r.group))],
    cases = papers
      /* A paper can be of the same case, or of another one, because of what a person said about it or about one that it goes with. */
      .map(q => [q, otherCase(viewOf(job.s.review, mapped.review.extraction), q.group)])
      .filter(([, o]) => o),
    strange = cases.filter(([q, o]) => o.sure && from.includes(q.group)),
    /* Papers that may be of another case, and nobody has said so or not. */
    unsure = cases.filter(([, o]) => !o.sure),
    twice = p.charges.filter(r => job.beside(r.id).some(b => b.rows.length > 0)).length,
    out = job.leftOut(),
    dated = p.charges.map(r => choices[keyOf(r)]?.date).find(Boolean),
    undated = p.charges.filter(r => !r.offense_date && !choices[keyOf(r)]?.date),
    /* The one day that another paper prints for a charge that has none yet. */
    given = undated.map(r => [r, job.daysOf(r.id)]).filter(([, l]) => l.length === 1),
    names = namesOf(papers[0]?.references),
    /* Another file of the same case: every line and day chosen here is in one saved case. */
    same = earlier ? '' : known(p.charges.flatMap(r => Array(r.counts || 1).fill(lineOf(r, choices[keyOf(r)])))),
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
            {many(p.charges.length, 'charge')}, {many(total, 'count')}
          </h3>
          {issue && (
            <p class="notice stop" role="alert">
              {issue}
            </p>
          )}
          {out.length > 0 && (
            <div class="notice">
              <p>Skipped, and not added to the case:</p>
              <ul>
                {out.map(e => (
                  <li key={e.id}>
                    Page {e.page}, {e.text || 'no description'}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {given.length > 1 && (
            <button
              type="button"
              class="btn quiet full"
              onClick={() => {
                tap();
                given.forEach(([r, [d]]) => {
                  const k = keyOf(r);
                  job.choose(k, { choice: '', ...job.s.choices[k], date: d.day, ok: false });
                });
                land('.ci-match h3');
              }}
            >
              Use the days from the {given[0][1][0].name} for {given.length} charges
            </button>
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
              onClick={() => {
                undated.forEach(r => {
                  const k = keyOf(r);
                  job.choose(k, { choice: '', ...job.s.choices[k], date: dated, ok: false });
                });
                land('.ci-match h3');
              }}
            >
              Use the same day for the other {undated.length === 1 ? 'charge' : undated.length + ' charges'}
            </button>
          )}
          <section class="ci-final">
            <h3>Before they go into the case</h3>
            <p>
              <b>
                {many(p.charges.length, 'charge')} with {many(total, 'count')}
              </b>{' '}
              {target.fresh ? 'will go into the empty case that is open.' : `will go into a new case. ${stays(target)}`}{' '}
              They are entered as charged, with no plea and no finding of guilt. Each keeps the number that the {paper}{' '}
              prints{paper === 'information' ? '' : ', which can differ from the count in a later information'}.
              {from.length > 1 && ' A charge from another paper gets no number.'}
              {twice > 0 &&
                ` ${twice < p.charges.length ? `${twice} of them` : twice === 1 ? 'It' : 'They'} ${
                  twice === 1 ? 'stands' : 'stand'
                } on more than one page and ${twice === 1 ? 'goes' : 'go'} in once.`}
            </p>
            {earlier && (
              <p class="notice stop">
                This document was already read into “{earlier}”. Adding it again makes a second case with the same
                charges.
              </p>
            )}
            {same && (
              <p class="notice stop">
                “{same}” already has{' '}
                {total === 1 ? 'this charge with the same day' : 'these charges with the same days'}. If this is the
                same case, close this and open “{same}” instead. Adding the charges again makes a second case.
              </p>
            )}
            {names && <p>The pages name {names}.</p>}
            {strange.map(([q, o]) => (
              <p class="notice stop" key={q.group}>
                Some of these charges come from the {q.name} on {pagesText(q.pages)}, which{' '}
                {o.what
                  ? `has the ${o.what} ${o.here}, not ${o.there}`
                  : `is of another case${
                      o.via && !o.like ? `, as the ${o.via.name} on ${pagesText(o.via.pages)} is` : ''
                    }`}
                . Skip the charges of the other case.
              </p>
            ))}
            {unsure.map(([q, o]) => (
              <p class="notice stop" key={q.group}>
                {o.torn
                  ? `The ${q.name} on ${pagesText(q.pages)} ${o.bare ? 'names no case' : 'names two cases'}.`
                  : o.both
                  ? `The ${q.name} on ${pagesText(q.pages)} and the ${o.first.name} on ${pagesText(
                      o.first.pages,
                    )} have the same number of the police, and other papers in this file show two cases with that number.`
                  : o.none
                  ? `The ${q.name} on ${pagesText(q.pages)} and the ${o.first.name} on ${pagesText(
                      o.first.pages,
                    )} have no number in common.`
                  : `The ${q.name} on ${pagesText(q.pages)} has the ${o.what} ${o.here}, not ${o.there}.`}{' '}
                If it is of another case, go back to page {q.pages[0]} and say so there.
              </p>
            ))}
            <label class="ci-tick">
              <input
                type="checkbox"
                checked={sure.person}
                onChange={e => job.be({ person: e.currentTarget.checked, counsel: false })}
              />
              <span>
                Every charge here belongs to this one person and this one case, and no page or charge is missing
                {out.length > 0 && ` except the ${many(out.length, 'charge')} skipped above`}.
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
            {many(left, 'charge')} still to match.
          </p>
        )}
        <button
          type="button"
          class="btn full"
          disabled={!!issue || left > 0 || !sure.person || !sure.counsel}
          onClick={() => (tap(), onCommit())}
        >
          Add {many(total, 'count')} to {target.fresh ? 'the case' : 'a new case'}
        </button>
      </footer>
    </>
  );
}
