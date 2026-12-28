/* The second step: every page beside what was read on it. A person compares each row with the page, corrects it, leaves it out with a reason or adds one that is missing. Nothing is settled by itself. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { ArrowLeft, Check as Tick, ChevronDown, Eye, PencilLine, Plus } from 'lucide-preact';
import { explain, kindOf } from '../../reader/messages.mjs';
import { isBox, notesOf, othersOf, restOf } from '../../reader/notes.mjs';
import { tap } from '../platform.js';
import { PageView } from './PageView.jsx';
import { documentIssue, rowIssue, sourceDate } from './decisions.mjs';
import { land } from './land.js';
import * as R from './review.mjs';

const LABEL = {
    number: 'Offense no.',
    counts: 'Quantity',
    grade: 'Grade',
    title: 'Title',
    section: 'Section',
    subsection: 'Subsection',
    description: 'Description as printed',
    offense_date: 'Offense date, if printed',
    original_number: 'Original no.',
    inchoate: 'Attempt, solicitation or conspiracy',
    disposition: 'Disposition, if printed',
  },
  MAIN = ['number', 'counts', 'grade', 'title', 'section', 'subsection', 'description', 'offense_date'],
  REST = ['original_number', 'inchoate', 'disposition'],
  LACK = {
    number: 'the printed offense number',
    counts: 'the quantity',
    title: 'the title',
    section: 'the section',
    grade: 'the grade',
    description: 'the description',
  },
  /* Said on every scanned page, so it says nothing about this one. */
  USUAL = ['visual_check_required', 'image_text_layer', 'ocr', 'missing_subsection'];
/* What names the case on a page. It helps to see whether a page belongs here. No case in the app takes it over. */
const CASE = {
  otn: 'OTN',
  docket: 'docket',
  complaint: 'complaint',
  incident: 'incident',
  warrant: 'warrant',
  citation: 'citation',
};
export const namesOf = refs =>
  Object.entries(refs || {})
    .filter(([, l]) => l?.length)
    .map(([k, l]) => `${CASE[k] || k.replaceAll('_', ' ')} ${l.join(' / ')}`)
    .join(', ');
const list = l => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]);
/* A place on a page, as a button that marks it there. */
const Place = ({ job, p }) => (
  <button type="button" class="link" onClick={() => job.show(p.page, p.box)}>
    <Eye size={16} aria-hidden="true" /> {p.label}
  </button>
);
const show = v => (v === null || v === undefined || v === '' ? 'nothing' : String(v));
export const citation = v =>
  [`${v.title || '?'} § ${v.section || '?'}${v.subsection ? ' ' + v.subsection : ''}`, v.grade || 'no grade'].join(
    ' · ',
  );
/* A field keeps what is typed while it is typed. The check gets the same without the spaces around it, at once. */
function Text({ long, value, onText, ...o }) {
  const [text, setText] = useState(null),
    props = {
      ...o,
      value: text ?? value,
      onInput: e => {
        setText(e.currentTarget.value);
        onText(e.currentTarget.value);
      },
      onBlur: () => setText(null),
    };
  return long ? <textarea rows={2} {...props} /> : <input type="text" {...props} />;
}
/* After a row is settled its buttons are gone. The next open row takes over, or the button below when none is left. */
const onward = () =>
    land(
      '.ci-row.open.pending .ci-row-head',
      '.ci-foot .btn:not(:disabled)',
      '.ci-area:not(.done) .btn',
      '.ci-side h3',
    ),
  onRow = () => land('.ci-row.open .ci-row-head');
const STATE = { pending: 'To check', checked: 'Checked', excluded: 'Left out' };

function Row({ e, job }) {
  const { reading, row } = job.s,
    x = reading.extraction,
    was = job.readOf(e.id),
    /* This row was entered by hand in the place of the one that was read, or it is the one that was read and gave way. */
    hand = e.added && !!was,
    gave = !!job.s.instead[e.id],
    open = row === e.id,
    lacks = R.lacks(e),
    edited = !was ? [] : hand ? R.changedBy(was, e) : R.changed(x, e),
    fields = was?.evidence.fields || {},
    flags = [...new Set((was?.flags || []).filter(f => !USUAL.includes(f) && !f.startsWith('missing_')))],
    [more, setMore] = useState(REST.some(f => e.values[f])),
    /* Also when the field is empty now: a word that was read there must not vanish with its field. */
    rests = REST.some(f => e.values[f] || was?.[f]),
    [why, setWhy] = useState(null),
    asked = why !== null,
    at = useRef(),
    reason = useRef();
  useEffect(() => {
    if (asked) reason.current.focus();
  }, [asked]);
  useEffect(() => {
    /* The next row begins at the top of the list, wherever the last one ended. On a very small window the whole step moves instead of the list. */
    const el = at.current,
      box = el && [el.closest('.ci-side'), el.closest('.ci-in')].find(b => getComputedStyle(b).overflowY !== 'visible');
    if (!open || !box) return;
    const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top;
    if (top < 0 || top > box.clientHeight / 2) box.scrollTop += top - 12;
  }, [open]);
  const notes = was ? notesOf(was) : [],
    rest = was ? restOf(was, [...MAIN, ...REST]) : [],
    see = box => job.look(e.id, box),
    issue = e.status !== 'excluded' && rowIssue(R.asItStands(x, e));
  const field = f => {
    const id = `${e.id}-${f}`,
      seen = fields[f] || {},
      others = was ? othersOf(was, f, e.values[f]) : [],
      long = f === 'description',
      props = {
        id,
        long,
        value: String(e.values[f] ?? ''),
        autocomplete: 'off',
        spellcheck: false,
        autocapitalize: 'off',
        onText: t => job.change(e.id, f, t),
        ...(f === 'counts' && { inputMode: 'numeric' }),
      };
    return (
      <div class={'ci-field ' + f + (lacks.includes(f) ? ' lacks' : '')} key={f}>
        <label for={id}>{LABEL[f]}</label>
        <span class="ci-input">
          <Text {...props} />
          {isBox(seen.box) && (
            <button
              type="button"
              class="ci-eye"
              aria-label={`Show the ${LABEL[f].toLowerCase()} on the page`}
              onClick={() => see(seen.box)}
            >
              <Eye size={18} aria-hidden="true" />
            </button>
          )}
        </span>
        {edited.includes(f) && <small>Read as {show(was[f])}</small>}
        {f === 'subsection' && !e.added && !e.values[f] && !edited.includes(f) && (
          <small>None was read. Enter it if the page shows one.</small>
        )}
        {f === 'offense_date' && e.values[f] && !sourceDate(e.values[f]) && (
          <small>One full day is needed later, such as 07/15/2026, from January 1, 2024 to today.</small>
        )}
        {others.length > 0 && <small>Also read as {others.slice(0, 4).join(' / ')}</small>}
      </div>
    );
  };
  return (
    <li class={`ci-row ${e.status}${open ? ' open' : ''}`} ref={at}>
      <button
        type="button"
        class="ci-row-head"
        aria-expanded={open}
        onClick={() => (tap(), job.look(open ? null : e.id))}
      >
        <span class="ci-no">{e.values.number || '?'}</span>
        <span class="ci-row-text">
          <b>{e.values.description || 'No description'}</b>
          <small>
            {citation(e.values)} · {e.values.counts === null ? 'quantity not known' : `quantity ${e.values.counts}`}
          </small>
        </span>
        <span class={'ci-state ' + e.status}>{gave ? 'Replaced' : STATE[e.status]}</span>
        <ChevronDown size={18} class="turn" aria-hidden="true" />
      </button>
      {open && (
        <div class="ci-row-body">
          {e.status === 'excluded' ? (
            <p>{gave ? 'A row that was entered by hand takes its place.' : `Left out: ${e.note}`}</p>
          ) : (
            <>
              {flags.length > 0 && (
                <ul class="ci-flags">
                  {flags.map(f => (
                    <li key={f}>{explain(f)}</li>
                  ))}
                </ul>
              )}
              {notes.map(n => (
                <div class="ci-note" key={n.title}>
                  <b>{n.title}</b>
                  {n.lines.map(l => (
                    <p key={l}>{l}</p>
                  ))}
                  {n.places.length > 0 && (
                    <div class="ci-places">
                      {n.places.map((p, i) => (
                        <Place key={i} {...{ job, p }} />
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {hand && (
                <p class="foot out">
                  The fields were taken over from the reading. The quantity is yours to give. Compare every field with
                  the page.
                </p>
              )}
              <div class="ci-fields">
                {MAIN.map(field)}
                {(more || rests) && REST.map(field)}
              </div>
              <div class="ci-more">
                {!rests && (
                  <button type="button" class="link" aria-expanded={more} onClick={() => setMore(!more)}>
                    {more ? 'Fewer fields' : 'More fields'}
                  </button>
                )}
                {edited.length > 0 && !e.added && (
                  <button type="button" class="link" onClick={() => (job.reset(e.id), onRow())}>
                    Put back what was read
                  </button>
                )}
              </div>
              {was && (
                <details class="ci-raw">
                  <summary>Text as it was read</summary>
                  {was.evidence.excerpt && <pre>{was.evidence.excerpt}</pre>}
                  {rest.map((r, i) => (
                    <p key={i}>
                      {r.label}: {r.texts.join(' / ')} {r.mark && '(a mark may touch it)'}{' '}
                      {r.box && <Place job={job} p={{ label: 'Show it', page: r.page, box: r.box }} />}
                    </p>
                  ))}
                </details>
              )}
              {['inchoate', 'disposition']
                .filter(f => was?.[f] && !e.values[f])
                .map(f => (
                  <p class="notice stop" key={f}>
                    {f === 'inchoate'
                      ? `The page was read as “${was[f]}.” Without it, the completed offense would be added.`
                      : `The page was read as “${was[f]}.” Without it, the charge would be added as an open one.`}
                  </p>
                ))}
              {issue && (
                <div class="notice stop">
                  <p>{issue.text}</p>
                  {issue.hand && (
                    <button type="button" class="link" onClick={() => (tap(), job.byHand(e.id), onRow())}>
                      <PencilLine size={17} aria-hidden="true" /> Enter it by hand
                    </button>
                  )}
                </div>
              )}
              {e.status === 'pending' && lacks.length > 0 && (
                <p class="foot out warn">
                  Enter {list(lacks.map(f => LACK[f]))} from the page. If the page does not say, this row cannot go into
                  the case.
                </p>
              )}
            </>
          )}
          {why !== null ? (
            <form
              class="ci-why"
              onSubmit={ev => {
                ev.preventDefault();
                if (!why.trim()) return;
                job.leaveOut(e.id, why);
                setWhy(null);
                onward();
              }}
            >
              <label for={e.id + '-why'}>Why is this row left out?</label>
              <input
                id={e.id + '-why'}
                ref={reason}
                type="text"
                value={why}
                maxLength={300}
                placeholder="For example: printed twice"
                autocomplete="off"
                onInput={ev => setWhy(ev.currentTarget.value)}
              />
              <div class="pair">
                <button type="button" class="btn quiet" onClick={() => (setWhy(null), onRow())}>
                  Cancel
                </button>
                <button type="submit" class="btn" disabled={!why.trim()}>
                  Leave it out
                </button>
              </div>
            </form>
          ) : (
            <div class="pair">
              {e.status === 'pending' ? (
                <>
                  <button
                    type="button"
                    class="btn quiet"
                    onClick={() => (e.added && R.blank(e) ? (job.leaveOut(e.id), onward()) : setWhy(''))}
                  >
                    {e.added && R.blank(e) ? 'Remove' : 'Leave out'}
                  </button>
                  <button
                    type="button"
                    class="btn"
                    disabled={lacks.length > 0}
                    onClick={() => (tap(), job.check(e.id), onward())}
                  >
                    <Tick size={18} aria-hidden="true" /> Matches the page
                  </button>
                </>
              ) : (
                <button type="button" class="btn quiet" onClick={() => (job.reopen(e.id), onRow())}>
                  {gave ? 'Use the reading again' : e.status === 'excluded' ? 'Take it back in' : 'Change'}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </li>
  );
}
export function Check({ job }) {
  const { reading, review, page: n, row, place, busy } = job.s,
    x = reading.extraction,
    page = x.pages[n - 1],
    entries = R.entriesOn(review, n),
    areas = R.areasOn(x, n),
    left = R.openOn(review, x, n),
    done = review.pages.includes(n),
    all = R.isDone(review, x),
    issue = documentIssue(x),
    sum = R.sumOf(review),
    names = namesOf(page.references),
    head = useRef(),
    flags = page.flags.filter(f => !USUAL.includes(f)),
    refs = page.reference_evidence || {},
    footer = refs.numbered_footer || refs.pagination,
    jumps = [refs.previous_footer, refs.next_footer].filter(Boolean),
    /* A charge whose heading stands on this page and whose row stands on another. */
    heads = x.charges.filter(r => r.evidence.fields?.description?.page === n && r.evidence.page !== n);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) return void (first.current = false);
    head.current?.focus();
  }, [n]);
  /* On a very small window the page stands above the rows and moves away with them. A place that is to be shown brings it back. */
  useEffect(() => {
    if (place) document.querySelector('.ci-in')?.scrollTo({ top: 0 });
  }, [place]);
  const marks = [
    ...entries
      .filter(e => !job.s.instead[e.id])
      .map(e => [e, job.readOf(e.id)?.evidence.box])
      .filter(([, b]) => isBox(b))
      .map(([e, box]) => ({ box, kind: e.status, main: !place && e.id === row })),
    ...areas.filter(a => isBox(a.value.evidence.box)).map(a => ({ box: a.value.evidence.box, kind: 'area' })),
    ...(isBox(place) ? [{ box: place, kind: 'spot', main: true }] : []),
  ];
  return (
    <>
      <div class="ci-split">
        <PageView
          key={n}
          job={job}
          n={n}
          total={x.page_count}
          base={(360 - (page.rotation || 0)) % 360}
          marks={marks}
        />
        <div class="ci-side">
          <button type="button" class="link" onClick={job.back}>
            <ArrowLeft size={18} aria-hidden="true" /> Back to the pages
          </button>
          <nav class="ci-pages" aria-label="Pages">
            {x.pages.map(p => (
              <button
                type="button"
                key={p.page}
                aria-current={p.page === n ? 'page' : undefined}
                aria-label={`Page ${p.page}${review.pages.includes(p.page) ? ', checked' : ''}`}
                class={review.pages.includes(p.page) ? 'done' : ''}
                onClick={() => (tap(), job.goto(p.page))}
              >
                {review.pages.includes(p.page) ? <Tick size={14} aria-hidden="true" /> : null}
                {p.page}
              </button>
            ))}
          </nav>
          <h3 ref={head} tabIndex={-1}>
            Page {n} of {x.page_count} <small>{kindOf(page.kind)}</small>
          </h3>
          {names && <p class="foot out">On this page: {names}</p>}
          {issue && <p class="notice stop">{issue}</p>}
          {!issue && !x.groups.length && (
            <p class="notice">
              No list of charges was found in this document. Go back and take the pages again, or add each charge by
              hand from its page.
            </p>
          )}
          {(flags.length > 0 || footer?.number || refs.pagination?.tentative_total || jumps.length > 0) && (
            <ul class="ci-flags">
              {footer?.number && (
                <li>
                  Printed as page {footer.number}
                  {footer.total ? ` of ${footer.total}` : ''}.{' '}
                  {footer.total > x.page_count && `This document has only ${x.page_count}. Is a page missing?`}
                </li>
              )}
              {refs.pagination?.tentative_total && (
                <li>Possible total {refs.pagination.tentative_total}. Verify the mark.</li>
              )}
              {jumps.map(j => (
                <li key={j.page}>
                  Check for {j.unseen === 1 ? 'sheet' : 'sheets'} {j.missing_numbers.join(', ')}
                  {j.unseen > j.missing_numbers.length ? ' and others' : ''} in the original set.
                </li>
              ))}
              {flags.map(f => (
                <li key={f}>{explain(f)}</li>
              ))}
            </ul>
          )}
          {heads.map(r => (
            <button type="button" class="link" key={r.id} onClick={() => job.goto(r.evidence.page, r.id)}>
              Statute row {r.number} is on page {r.evidence.page}
            </button>
          ))}
          {n === 1 &&
            x.flags
              .filter(f => !['unresolved_source_text', ...USUAL].includes(f))
              .map(f => (
                <p class="foot out" key={f}>
                  {explain(f)}
                </p>
              ))}
          {entries.length === 0 && (
            <p class="foot out">
              No charge was found on this page. Read the page yourself, including its margins, before you go on.
            </p>
          )}
          <ul class="ci-rows">
            {entries.map(e => (
              <Row key={e.id} e={e} job={job} />
            ))}
          </ul>
          {areas.map(({ value, index }) => {
            const seen = review.areas.includes(index);
            return (
              <div class={'ci-area' + (seen ? ' done' : '')} key={index}>
                <b>Look here</b>
                <p>{explain(value.reason)}</p>
                {value.evidence.excerpt && <blockquote>{value.evidence.excerpt.slice(0, 400)}</blockquote>}
                <div class="pair">
                  {isBox(value.evidence.box) && (
                    <button type="button" class="btn quiet" onClick={() => job.show(n, value.evidence.box)}>
                      Show it
                    </button>
                  )}
                  <button
                    type="button"
                    class={'btn' + (seen ? ' quiet' : '')}
                    aria-pressed={seen}
                    onClick={() => (tap(), job.area(index, !seen))}
                  >
                    {seen ? 'Looked at' : 'I looked at it'}
                  </button>
                </div>
              </div>
            );
          })}
          <button type="button" class="link ci-add" onClick={() => (tap(), job.addRow(), onRow())}>
            <Plus size={18} aria-hidden="true" /> Add a charge that was missed
          </button>
        </div>
      </div>
      <footer class="ci-foot">
        {sum.rows > 0 && (
          <p class="foot">
            {sum.rows} {sum.rows === 1 ? 'row' : 'rows'}, {sum.counts} {sum.counts === 1 ? 'charge' : 'charges'}
            {sum.open > 0 && `, and ${sum.open} ${sum.open === 1 ? 'row' : 'rows'} without a quantity`}
          </p>
        )}
        {all ? (
          <button type="button" class="btn full" disabled={!!busy} onClick={() => (tap(), job.verify())}>
            Go on to the charges
          </button>
        ) : done ? (
          <button type="button" class="btn full" onClick={() => job.goto(job.nextOpen())}>
            Go to page {job.nextOpen()}
          </button>
        ) : (
          <>
            {(left.rows > 0 || left.areas > 0) && (
              <p class="foot" role="status">
                {[
                  left.rows && `${left.rows} ${left.rows === 1 ? 'row' : 'rows'} to check`,
                  left.areas && `${left.areas} ${left.areas === 1 ? 'place' : 'places'} to look at`,
                ]
                  .filter(Boolean)
                  .join(' and ')}{' '}
                on this page.
              </p>
            )}
            <button
              type="button"
              class="btn full"
              disabled={left.rows > 0 || left.areas > 0}
              onClick={() => (tap(), job.finish(), job.nextOpen() || land('.ci-foot .btn'))}
            >
              I checked all of page {n}
            </button>
          </>
        )}
      </footer>
    </>
  );
}
