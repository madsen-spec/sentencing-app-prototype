/* The third step: which line of the Commission's list each checked charge is, and the day of the offense. Only lines with exactly the same title, section, subsection and grade are offered. Where there is only one, it stands chosen, and a person compares it with the page and ticks the box. Where there are more, or where another paper names another offense, the person chooses. All charges go into the case together or none does. One that is not wanted can still be skipped here. */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { ArrowLeft, FileText } from 'lucide-preact';
import { countName, gradeText, nb } from '../model.js';
import { printedNumber } from '../counts.js';
import { tap } from '../platform.js';
import {
  boundTo,
  caseIssue,
  dayNow,
  formOf,
  keyOf,
  lackOf,
  linesNear,
  onlyBegun,
  openCounts,
  optionsFor,
  packetIssue,
  sourceDate,
  takenOf,
  validDate,
  withLine,
  writtenOtherwise,
} from './decisions.mjs';
import { begins, catalog, lineText } from './lines.js';
import { Numbers, namesOf, quantity, times } from './Check.jsx';
import { viewOf } from './review.mjs';
import { land, reveal, show } from './land.js';
import { givesNumbers, oneCase, otherCase, papersOf, siblingsOf, standOn } from './papers.mjs';
import { PageView } from './PageView.jsx';
import { BoxesLine, FootLine, LacksLine, LacksList } from './Lacks.jsx';
import { isBox } from '../../reader/notes.mjs';
import { list, pagesText, upper, vagueText } from './words.mjs';

/* The counts that go in, where a person takes only the open ones. */
const onlyOf = pick => (pick?.open && pick.only) || null;
const many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;
export const stays = t => (t.name ? `“${t.name}” stays as it is.` : 'The open case stays as it is.');
/* What a charge can still need (decisions.mjs, lackOf), in the order in which it is asked for. */
const NEEDS = {
    ends: ['Say whether it has ended', 'Say whether the charge has ended.'],
    none: ['Correct it or skip it', 'The list has no line for this charge. Correct it or skip it.'],
    line: ['Choose the line', 'No line is chosen.'],
    day: ['Enter the day', 'The day of the offense is missing.'],
    box: ['Compare it with the page', 'The charge is not compared with the page yet.'],
  },
  /* Where it stands on the screen. i: the place of the charge. */
  placesOf = (lack, i) => [
    { ends: `#ends-${i} button`, day: `#day-${i}`, box: `#box-${i}` }[lack] || `#line-${i} input`,
    `#line-${i} button`,
    `#match-${i} h3`,
  ],
  /* What the list above the last boxes calls each charge. Where two papers use one number, the page tells them apart. */
  namesFor = rows => {
    const l = rows.map(r => (r.number ? `Offense ${r.number}` : r.description));
    return l.map((t, i) => (l.indexOf(t) === l.lastIndexOf(t) ? t : `${t}, page ${rows[i].evidence.page}`));
  };
const FEW = 12,
  AS = { attempt: 'an attempt', solicitation: 'a solicitation', conspiracy: 'a conspiracy' },
  linesOf = row => optionsFor(row, catalog(), begins),
  /* Where another paper names another charge than the one that goes in: [[paper, what it names], …]. */
  unlikeOf = beside =>
    beside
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
  /* The page was read as an attempt, and a person took that away. */
  finished = (row, job) => !!job.readOf(row.id)?.inchoate && !row.inchoate,
  /* The page names no subsection, and the list has some under this section. */
  unnamed = row => !row.subsection && linesNear(row, catalog()).some(e => /\(/.test(e.cite)),
  inDoubt = (row, job) => unlikeOf(job.beside(row.id)).length > 0 || finished(row, job) || unnamed(row),
  pickOf = (row, job) => withLine(job.s.choices[keyOf(row)], linesOf(row), inDoubt(row, job)),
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
const wordsOf = e => e.text || 'no description';
/* One that was skipped on this step comes back as it was. */
const Again = ({ job, o }) => (
  <button
    type="button"
    class="link"
    aria-label={`Take it in again: ${wordsOf(o.e)}`}
    onClick={() => {
      tap();
      job.takeAgain(o.id).then(() => {
        const i = job.s.mapped?.projection.charges.findIndex(r => r.id === o.id);
        reveal(`#match-${i} h3`, '.ci-rows .ci-row-head', '#ci-title');
      });
    }}
  >
    Take it in again
  </button>
);
/* same: the button that gives its day to the others. */
function Line({ row, i, job, issue, same }) {
  const k = keyOf(row),
    list = linesOf(row),
    doubt = inDoubt(row, job),
    form = formOf(row),
    printed = !!row.offense_date,
    /* A day that the row says is the row's own, whatever was entered before. */
    pick = {
      choice: '',
      date: '',
      ok: false,
      ...withLine(job.s.choices[k], list, doubt),
      ...(printed && { date: sourceDate(row.offense_date) }),
    },
    /* A line that stands chosen by itself is written down with the box alone, so a doubt that comes later takes it back. */
    put = patch => job.choose(k, { ...pick, choice: job.s.choices[k]?.choice || '', ok: false, ...patch }),
    other = list.length ? [] : writtenOtherwise(row, catalog()),
    near = list.length || other.length ? [] : linesNear(row, catalog()),
    badDate = printed && !sourceDate(row.offense_date),
    /* What another paper says about its end. The answer “It is still open” rests on exactly this. */
    contrary = job.contrary(row.id),
    ends = contrary?.said,
    /* The counts that no paper calls ended, where the others did, and the words for all of them where the notice names each. */
    open = openCounts(contrary, row.counts),
    all = contrary?.by.some(l => l.units) && (row.counts === 2 ? 'both are' : `all ${row.counts} are`),
    skip = () => {
      tap();
      /* The next charge is now where this one was. */
      job.skipLast(row.id).then(() => reveal(`#match-${i} h3`, '.ci-title', '.ci-rows .ci-row-head', '#ci-title'));
    },
    /* The buttons change places with the answer, so the focus goes to the one that is there. */
    say = patch => (tap(), put({ to: bound, on: dayNow(), only: undefined, ...patch }), land(`#ends-${i} button`)),
    bound = boundTo(row, job.s.reading.sha256, contrary),
    lack = lackOf(row, pick, list, bound),
    /* The days that a docket sheet of the same case prints for this charge. */
    days = printed ? [] : job.daysOf(row.id, onlyOf(pick)),
    /* The day that was chosen is printed for the counts that stay out alone. */
    past = days.some(d => d.day === pick.date) && !job.daysOf(row.id, open).some(d => d.day === pick.date),
    /* What a docket sheet of the same case says became of it. */
    beside = job.beside(row.id),
    unlike = unlikeOf(beside),
    /* The counts of this offense that stay out by “Take only the open count”, at this line or at another one of it. */
    asRow = r => ({ id: r.id, group: r.group, values: r }),
    less = [
      asRow(row),
      ...siblingsOf(
        viewOf(job.s.review, job.s.reading.extraction),
        asRow(row),
        job.s.mapped.projection.charges.map(asRow),
      ),
    ].reduce((n, { values: r }) => n + r.counts - takenOf(r, job.s.choices[keyOf(r)]).length, 0),
    /* Where another paper has more or fewer counts than go in, and nobody has settled it. */
    often = beside.filter(b => b.more && b.more + less),
    /* The same offense goes in from another paper too. Unless a person listed it on its own, they may be one charge. */
    like = !job.s.review.own.includes(job.placeOf(row.id)) && job.near(row.id),
    twin = like?.exact && like.entry.status === 'checked' && like.entry,
    [seen, setSeen] = useState(false),
    x = job.s.reading.extraction,
    n = row.evidence.page,
    was = job.readOf(row.id);
  return (
    <li class={'ci-match' + (pick.ok ? ' ok' : '')} id={'match-' + i}>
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
        <button type="button" class="link" aria-label={`Skip ${row.description}`} onClick={skip}>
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
        <div class="notice stop" id={'ends-' + i}>
          <p>
            {ends}{' '}
            {!pick.open
              ? !open.length && 'If this charge is no longer open, skip it.'
              : pick.only
              ? `Only the open ${open.length === 1 ? 'count goes' : 'counts go'} into the case.`
              : `You said that ${all || 'this charge is'} still open.`}
          </p>
          {job.alsoOn(contrary.by.map(l => l.page)).map(t => (
            <p key={t}>{t}</p>
          ))}
          {pick.open ? (
            <button type="button" class="link" onClick={() => say({ open: false })}>
              Take that back
            </button>
          ) : (
            <>
              {open.length > 0 && (
                <button
                  type="button"
                  class="link"
                  onClick={() => say({ open: true, only: open, ...(past && { date: '' }) })}
                >
                  Take only the open {open.length === 1 ? 'count' : 'counts'}
                </button>
              )}
              <button type="button" class="link" onClick={() => say({ open: true })}>
                {all ? `${upper(all)} still open` : 'It is still open'}
              </button>
              {open.length > 0 && (
                <button type="button" class="link" onClick={skip}>
                  Skip this charge
                </button>
              )}
            </>
          )}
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
      {finished(row, job) && (
        <p class="notice stop">
          The page was read as “{was.inchoate}.” As it stands now, the completed offense is added.
        </p>
      )}
      {other.length > 0 ? (
        <div class="notice stop" id={'line-' + i}>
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
        <div class="notice stop" id={'line-' + i}>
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
          <fieldset class="ci-lines" id={'line-' + i}>
            <legend>{list.length > 1 || doubt ? 'Which line is it?' : 'The only line of the list that fits:'}</legend>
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
              <div class="notice stop">
                <p>
                  The row says “{row.offense_date}”. One full day is needed, such as 07/15/2026, from January 1, 2024 to
                  today. Correct the row if it was misread.
                </p>
                <button type="button" class="link" id={'day-' + i} onClick={() => (tap(), job.revisit(row.id))}>
                  Go back to this charge
                </button>
              </div>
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
            {!printed && !pick.date && !days.length && (
              <small id={'no-day-' + i}>No day was read for this charge. Enter it from the page.</small>
            )}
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
            {days.length > 1 && takenOf(row, pick).length > 1 && (
              <small>
                The {many(takenOf(row, pick).length, 'count')} get the same day here. You can change the day of each one
                in the case.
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
              id={'box-' + i}
              checked={pick.ok}
              disabled={!['box', ''].includes(lack) || !!issue}
              aria-describedby={lack === 'day' && !printed && !days.length ? 'no-day-' + i : undefined}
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
          {/* Below the box: it comes and goes, and the box may not move under the finger. */}
          {same}
        </>
      )}
    </li>
  );
}
export function Match({ job, target, earlier, known, partly, onCommit }) {
  const { mapped, choices, sure } = job.s,
    p = mapped.projection,
    x = viewOf(job.s.review, mapped.review.extraction),
    issue = packetIssue(p, x),
    /* Charges of two cases go in only once a person says that they stay together. */
    two = caseIssue(p, x),
    held = !!two?.keep && !!job.s.together,
    shut = !!issue || (!!two && !held),
    taken = r => takenOf(r, choices[keyOf(r)]).length,
    total = p.charges.reduce((n, r) => n + taken(r), 0),
    /* Where a person takes only the open counts of a charge. */
    cut = p.charges.filter(r => taken(r) < r.counts),
    names = namesFor(p.charges),
    open = p.charges
      .map((r, i) => ({ r, i, lack: lackOf(r, pickOf(r, job), linesOf(r), job.boundOf(r)) }))
      .filter(o => o.lack)
      .map(({ r, i, lack }) => ({ key: keyOf(r), name: names[i], lack, at: placesOf(lack, i) })),
    left = open.length,
    boxes = [sure.person, sure.counsel].filter(on => !on).length,
    papers = papersOf(x),
    lead = givesNumbers(x, p.charges),
    paper = papers.find(q => q.group === lead)?.name,
    from = [...new Set(p.charges.map(r => r.group))],
    kept = standOn(x, p.charges),
    onPages = q => `the ${q.name} on ${pagesText(q.pages)}`,
    /* A paper can be of another case because of what a person said about it or about one that it goes with. Here the charges of the first case were skipped, and only the others are left. */
    apart = !two && kept.length > 0 && otherCase(x, kept[0].group),
    /* Papers that may be of another case, and nobody has said so or not. Where the question about two cases stands above, it covers those whose charges are left. */
    unsure = papers
      .map(q => [q, otherCase(x, q.group)])
      .filter(([q, o]) => o && !o.sure && !(two && (from.includes(q.group) || q.pages[0] === two.page))),
    twice = p.charges.filter(r => job.beside(r.id).some(b => b.rows.length > 0)).length,
    /* What the first charge with a number will be called in the case. */
    named = p.charges.find(r => r.group === lead && printedNumber(r)),
    asFiled = named && {
      group: named.group,
      number: named.number,
      unit: takenOf(named, choices[keyOf(named)])[0],
      quantity: named.counts,
    },
    example = named && countName({ count: printedNumber(asFiled), source181: asFiled }),
    out = job.leftOut(),
    /* Those that were skipped on this step. Each leaves a line where it stood. */
    away = out.flatMap(e => job.s.skipped.filter(o => o.place === e.id).map(o => ({ ...o, e }))),
    place = r => job.s.review.entries.findIndex(e => e.id === (r.place || r.id)),
    /* The first charge whose day is entered. */
    dated = p.charges.find(r => linesOf(r).length > 0 && validDate(choices[keyOf(r)]?.date)),
    undated = p.charges.filter(r => !r.offense_date && !choices[keyOf(r)]?.date),
    /* The one day that another paper prints for a charge that has none yet. */
    given = undated.map(r => [r, job.daysOf(r.id, onlyOf(choices[keyOf(r)]))]).filter(([, l]) => l.length === 1),
    /* The numbers of the case that these charges are of, and of no other: from a paper that they come from, or else from one that goes with it. */
    numbers = [...kept, ...papers.filter(q => from.some(g => oneCase(x, g, q.group)))]
      .map(q => namesOf(q.references))
      .find(Boolean),
    /* Another file of the same case: every line and day chosen here is in one saved case. */
    picks = p.charges.flatMap(r => Array(taken(r) || 1).fill(lineOf(r, pickOf(r, job)))),
    same = earlier ? '' : known(picks),
    /* Or some of them. */
    some = earlier || same ? null : partly?.(picks),
    /* The charge whose day was offered to the others last. */
    source = useRef(),
    giver = undated.length ? dated : p.charges.find(r => keyOf(r) === source.current),
    others = p.charges.filter(r => r !== giver && !r.offense_date),
    high = useRef(),
    /* The offer stands under the first day that is entered, because one day for all charges is the usual case. Once the others have that day a line as high as the button says so in its place. Without it the next charge would move up, and the second of two quick taps would skip it. */
    sameDay = i =>
      undated.length === 0 ? (
        others.length > 0 &&
        others.every(r => choices[keyOf(r)].date === choices[keyOf(giver)]?.date) && (
          <p class="ci-given" style={{ minHeight: high.current + 'px' }}>
            The other {others.length === 1 ? 'charge has' : others.length + ' charges have'} the same day.
          </p>
        )
      ) : (
        <button
          type="button"
          class="btn quiet full"
          onClick={e => {
            high.current = e?.currentTarget?.offsetHeight || 50;
            undated.forEach(r => {
              const k = keyOf(r);
              job.choose(k, { choice: '', ...job.s.choices[k], date: choices[keyOf(dated)].date, ok: false });
            });
            land(`#day-${i}:enabled`, `#match-${i} h3`);
          }}
        >
          Use the same day for the other {undated.length === 1 ? 'charge' : undated.length + ' charges'}
        </button>
      ),
    /* An answer can take away a button above the list. Safari does not keep the place then, as other browsers do, so the charge that was touched goes back to where it stood before the page is drawn. */
    touched = useRef(),
    hold = e => {
      const el = e.target.closest('.ci-match');
      touched.current = el && { el, y: el.getBoundingClientRect().top };
      setTimeout(() => (touched.current = null));
    },
    head = useRef();
  useLayoutEffect(() => {
    const { el, y } = touched.current || {},
      off = el?.isConnected ? el.getBoundingClientRect().top - y : 0;
    if (Math.abs(off) > 1) el.closest('.ci-body').scrollTop += off;
  });
  useEffect(() => head.current?.focus(), []);
  if (undated.length && dated) source.current = keyOf(dated);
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
          {two && (
            <div class={held ? 'notice ci-two' : 'notice stop ci-two'} role={held ? 'status' : 'alert'}>
              <p>{held ? 'You said that these charges stay together in this case.' : <Numbers text={two.text} />}</p>
              {two.keep && (
                <button type="button" class="link" onClick={() => (tap(), job.keepTogether(!held))}>
                  {held ? 'Take that back' : 'Keep them together in this case'}
                </button>
              )}
              {!held && two.page && (
                <button type="button" class="link" onClick={() => (tap(), job.on(), job.goto(two.page))}>
                  Go back to page {two.page}
                </button>
              )}
            </div>
          )}
          {out.length + cut.length > 0 && (
            <div class="notice">
              <p>Skipped, and not added to the case:</p>
              <ul>
                {out.map(e => (
                  <li key={e.id}>
                    Page {e.page}, {wordsOf(e)}{' '}
                    {away
                      .filter(o => o.e === e)
                      .map(o => (
                        <Again key={o.id} {...{ job, o }} />
                      ))}
                  </li>
                ))}
                {cut.map(r => (
                  <li key={r.id}>
                    Page {r.evidence.page}, {r.description}, {r.counts - taken(r)} of {r.counts} counts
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
          <ol class="ci-matches" onClickCapture={hold} onInputCapture={hold} onChangeCapture={hold}>
            {[...p.charges, ...away]
              .sort((a, b) => place(a) - place(b))
              .map(r => {
                const i = p.charges.indexOf(r);
                return r.e ? (
                  <li class="ci-away" key={'away-' + r.id}>
                    <span role="status">
                      Skipped: {wordsOf(r.e)}, page {r.e.page}
                    </span>{' '}
                    <Again {...{ job, o: r }} />
                  </li>
                ) : (
                  <Line key={keyOf(r)} row={r} i={i} job={job} issue={issue} same={r === giver && sameDay(i)} />
                );
              })}
          </ol>
          <section class="ci-final">
            <h3>Before they go into the case</h3>
            <p>
              <b>
                {many(p.charges.length, 'charge')} with {many(total, 'count')}
              </b>{' '}
              {target.fresh ? 'will go into the empty case that is open.' : `will go into a new case. ${stays(target)}`}{' '}
              They are entered as charged, with no plea and no finding of guilt. Each keeps the number that the{' '}
              {paper || 'paper'} prints
              {example && ` and is named by it, such as “${example}”`}.
              {paper !== 'information' && ' A later information can number them differently.'}
              {paper &&
                from.length > 1 &&
                p.charges.some(r => r.group !== lead && !job.numbered(r.id)) &&
                ' A charge from another paper is named by that paper.'}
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
            {some && (
              <p class="notice">
                “{some.name}” already has {some.some} of these {some.of}{' '}
                {some.of === p.charges.length ? 'charges' : 'counts'} with the same day. This can be a newer paper of
                the same case. If it is, you can close this, open “{some.name}” and add the others there by hand.
              </p>
            )}
            {two
              ? kept.map(
                  q =>
                    namesOf(q.references) && (
                      <p key={q.group + q.pages}>
                        {upper(onPages(q))} names <Numbers text={`${namesOf(q.references)}.`} />
                      </p>
                    ),
                )
              : numbers && (
                  <p>
                    The pages name <Numbers text={`${numbers}.`} />
                  </p>
                )}
            {apart?.sure && (
              <p class="notice">
                These charges come from {list(kept.map(onPages))}. {upper(onPages(apart.first))}, which you skipped,{' '}
                <Numbers text={apart.what ? `has the ${apart.what} ${apart.there}.` : 'is of another case.'} />
              </p>
            )}
            {unsure.map(([q, o]) => (
              <p class="notice stop" key={q.group}>
                <Numbers
                  text={
                    o.torn
                      ? `The ${q.name} on ${pagesText(q.pages)} ${o.bare ? 'names no case' : 'names two cases'}.`
                      : o.both
                      ? `The ${q.name} on ${pagesText(q.pages)} and the ${o.first.name} on ${pagesText(
                          o.first.pages,
                        )} have the same number of the police, and other papers in this file show two cases with that number.`
                      : o.none
                      ? `The ${q.name} on ${pagesText(q.pages)} and the ${o.first.name} on ${pagesText(
                          o.first.pages,
                        )} have no number in common.`
                      : `The ${q.name} on ${pagesText(q.pages)} has the ${o.what} ${o.here}, not ${o.there}.`
                  }
                />{' '}
                If it is of another case, go back to page {q.pages[0]} and say so there.
              </p>
            ))}
            {!issue && <LacksList open={open} kinds={NEEDS} what="charge" />}
            <label class="ci-tick">
              <input
                type="checkbox"
                checked={sure.person}
                onChange={e => job.be({ person: e.currentTarget.checked, counsel: false })}
              />
              <span>
                Every charge here belongs to this one person{held ? '' : ' and this one case'}, and no page or charge is
                missing
                {cut.length > 0
                  ? ' except what was skipped above'
                  : out.length > 0 && ` except the ${many(out.length, 'charge')} skipped above`}
                .
              </span>
            </label>
            <label class="ci-tick">
              <input
                type="checkbox"
                disabled={!sure.person || shut || left > 0}
                aria-describedby={shut || left > 0 ? 'ci-lack' : undefined}
                checked={sure.counsel}
                onChange={e => job.be({ counsel: e.currentTarget.checked })}
              />
              <span>I am the attorney or work under one, and these are the charges to work with.</span>
            </label>
          </section>
        </div>
      </div>
      <footer class="ci-foot">
        {issue ? (
          <FootLine onGo={() => show('.ci-title')} go="Go there">
            Settle the note at the top first.
          </FootLine>
        ) : shut ? (
          <FootLine onGo={() => show('.ci-title')} go="Go there">
            Answer the question about two cases at the top first.
          </FootLine>
        ) : left > 0 ? (
          <LacksLine open={open} kinds={NEEDS} what="charge" />
        ) : (
          <BoxesLine
            left={boxes}
            at=".ci-final .ci-tick input:not(:checked)"
            ready={`Ready to add ${many(total, 'count')}.`}
          />
        )}
        <button
          type="button"
          class="btn full"
          disabled={shut || left > 0 || !sure.person || !sure.counsel}
          onClick={() => (tap(), onCommit())}
        >
          Add {many(total, 'count')} to {target.fresh ? 'the case' : 'a new case'}
        </button>
      </footer>
    </>
  );
}
