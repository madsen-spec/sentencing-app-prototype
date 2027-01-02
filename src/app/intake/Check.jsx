/* The second step: every page beside what was read on it. A person compares each charge with the page, corrects it, skips it or adds one that is missing. A charge that several pages print is asked about once (papers.mjs). Nothing else is settled by itself. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { ArrowLeft, Check as Tick, ChevronDown, Eye, PencilLine, Plus } from 'lucide-preact';
import { explain, kindOf } from '../../reader/messages.mjs';
import { isBox, notesOf, othersOf, restOf } from '../../reader/notes.mjs';
import { tap } from '../platform.js';
import { PageView } from './PageView.jsx';
import { documentIssue, ended, endingOf, openCounts, sourceDate, unmarked, writtenOtherwise } from './decisions.mjs';
import { land, reveal } from './land.js';
import { catalog } from './lines.js';
import { leadOf, otherIncident, paperName, papersOf } from './papers.mjs';
import * as R from './review.mjs';
import { CORRECTED, UNREAD, lackText, list, orThese, pagesText, upper, vagueText } from './words.mjs';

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
  /* What this screen does by itself where several papers print the same charges. */
  HANDLED = ['multiple_charge_groups', 'check_overlapping_lists', 'secondary_charge_list'],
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
/* The numbers of a case, each kept on one line with the mark behind it: two of them are compared, and one digit can be all that differs. One that is longer than the line still breaks at its hyphens. No sign is put into it, so it can be copied. */
const NUMBER = /((?:\b[A-Z] )?\b[A-Z0-9]+(?:-[A-Z0-9]+)+\b[.,]?)/;
export const Numbers = ({ text }) =>
  text.split(NUMBER).map((t, i) =>
    i % 2 ? (
      <span class="ci-num" key={i}>
        {t}
      </span>
    ) : (
      t
    ),
  );
const a = s => (/^[aeiou]/.test(s) ? 'an ' : 'a ') + s;
export const times = n => (n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times');
/* How often another paper has a charge: by its lines, or by the quantity it prints. */
export const quantity = b =>
  b.lines ? `It lists this charge ${times(b.listed)}` : `It gives the quantity ${b.listed} for this charge`;
/* What a page prints on the lines below a charge: the act, the day. It tells two counts of the same offense apart. */
const linesText = f => {
  const s = (f?.lines || []).join(' ');
  return s.length > 240 ? s.slice(0, 239) + '…' : s;
};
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
  onRow = () => reveal('.ci-row.open .ci-row-head'),
  MISSED = 'Add a charge that was missed',
  /* After a skip on a closed row the list stays where it was, so the focus stays there too. */
  onNear = e => {
    const all = [...document.querySelectorAll('.ci-row.pending .ci-row-head')],
      here = e.currentTarget.closest('.ci-row').querySelector('.ci-row-head'),
      next = all.slice(all.indexOf(here) + 1).concat(all)[0];
    setTimeout(() => (next?.isConnected && next !== here ? next.focus() : onward()));
  };
const STATE = { checked: 'Checked', excluded: 'Skipped' };

/* What the other papers of the same document say about a charge. Where nothing differs, one line names them. Where something does, it can be taken over with one tap, and the row is still compared with its page. */
function Beside({ e, job }) {
  const { review } = job.s,
    all = job.beside(e.id),
    /* Sentences about the count, by its number. */
    told = job.told(e.id),
    v = e.values,
    settled = e.status !== 'pending',
    /* Where a paper ends only some counts of the charge, skipping it would take the others out too. */
    leave = () =>
      openCounts(job.contrary(e.id), v.counts).length
        ? 'In the last step you can leave out what is no longer open.'
        : 'If the charge is no longer open, skip it.',
    says = b => {
      const out = [],
        use = (words, label, f, value) => out.push({ words, label, act: () => job.change(e.id, f, value) });
      for (const s of b.section)
        use(
          v.section ? `It gives the section ${s}, not ${v.section}.` : `It gives the section ${s}.`,
          `Use ${s}`,
          'section',
          s,
        );
      for (const f of b.form)
        if (f) use(`It lists ${a(f.toLowerCase())}.`, `Enter it as ${a(f.toLowerCase())}`, 'inchoate', f);
        else out.push({ words: 'It lists the finished offense.' });
      for (const g of b.grade)
        use(v.grade ? `It gives the grade ${g}, not ${v.grade}.` : `It gives the grade ${g}.`, `Use ${g}`, 'grade', g);
      for (const s of b.subsection) {
        /* The list may write it with parentheses. */
        const [as] = writtenOtherwise({ ...v, subsection: s, grade: v.grade || b.grade[0] }, catalog());
        use(
          v.subsection ? `It gives the subsection ${s}, not ${v.subsection}.` : `It gives the subsection ${s}.`,
          `Use ${as || s}`,
          'subsection',
          as || s,
        );
      }
      for (const d of b.description) use(`It calls the charge “${d}.”`, 'Use these words', 'description', d);
      if (b.more) {
        const n = (v.counts || 0) + b.more,
          words = `${quantity(b)}${b.several ? `, and here it stands ${times(b.mine)}` : ''}.`;
        if (n > 0) use(words, `Make the quantity ${n}`, 'counts', n);
        else out.push({ words });
      }
      for (const n of b.copies) use(`It gives the quantity ${n}.`, `Make the quantity ${n}`, 'counts', n);
      for (const d of b.dates)
        if (v.offense_date && sourceDate(d) && sourceDate(d) !== sourceDate(v.offense_date))
          use(`It gives the offense date ${d}.`, `Use ${d}`, 'offense_date', d);
      if (b.counted)
        out.push({
          words: `It says ${b.counted}. ${leave()}`,
        });
      for (const d of b.dispositions)
        out.push({
          words: `It says “${d}${b.typed.includes(d) ? `”${CORRECTED}.` : '.”'}${
            ended(d) ? ' If the charge is no longer open, skip it.' : ''
          }`,
        });
      for (const words of new Set(b.vague.map(o => vagueText(review, o)))) out.push({ words });
      if (b.counted || b.dispositions.length) for (const words of job.alsoOn(b.pages)) out.push({ words });
      for (const o of b.acts)
        out.push({ words: `It prints “${o.word}” below the count, and page ${o.page} prints “${o.other}.”` });
      for (const o of b.numbers) out.push({ words: `Page ${o.page} gives it the number ${o.number}.` });
      return out;
    },
    where = b => `${pagesText(b.pages)} (${b.group === e.group ? 'the same page again' : b.name})`,
    /* One set of words is enough. */
    worded = all.find(b => b.description.length),
    parts = all.map(b => [b, says(b === worded ? b : { ...b, description: [] })]),
    plain = parts.filter(([, l]) => !l.length).map(([b]) => where(b)),
    days = [...new Set(all.flatMap(b => b.dates))];
  if (!all.length && !told.length) return null;
  return (
    <div class="ci-note ci-beside">
      <b>
        {all.some(b => b.rows.length)
          ? 'Printed more than once, listed once'
          : all.length
          ? 'Another paper has a different number of counts'
          : 'What a page says about this count'}
      </b>
      {plain.length > 0 && <p>The same on {list(plain)}.</p>}
      {parts
        .filter(([, l]) => l.length)
        .map(([b, l]) => (
          <div key={b.group}>
            <p>{upper(where(b))}:</p>
            <ul>
              {l.map(o => (
                <li key={o.words}>
                  {o.words}{' '}
                  {o.act && !settled && (
                    <button type="button" class="link" onClick={() => (tap(), o.act(), onRow())}>
                      {o.label}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      {told.map(o => (
        <p key={o.page + o.text}>
          Page {o.page} says: “{o.text}.” {leave()} {job.alsoOn([o.page]).join(' ')}
        </p>
      ))}
      {!v.offense_date && days.length > 0 && <p>Offense date there: {list(days)}. You can use it in the next step.</p>}
    </div>
  );
}
/* The rows of a page that say once more what is already listed. */
function Repeats({ rows, job }) {
  const { review } = job.s,
    now = R.repeatsNow(review),
    /* A line with the quantity 2 can stand for two charges. */
    all = rows.map(e => [e, now[e.id].to.map(t => R.liveOf(review, t)).filter(Boolean)]).filter(([, l]) => l.length),
    /* What repeats a skipped charge is not in the list either. */
    out = all.filter(([, l]) => l.every(t => t.status === 'excluded')).length,
    are = n => (n === 1 ? 'is' : 'are'),
    of = n => (n === 1 ? '1 charge' : `${n} charges`);
  return (
    <details class="ci-raw ci-same">
      <summary>
        {!out
          ? `${of(all.length)} on this page ${are(all.length)} already in your list`
          : out === all.length
          ? `${of(out)} on this page ${are(out)} the same as ${out === 1 ? 'one' : 'those'} you skipped`
          : `${of(all.length)} on this page ${are(all.length)} the same as others: ${
              all.length - out
            } in your list, ${out} skipped`}
      </summary>
      <ul>
        {all.map(([e, l]) => {
          const t = l.find(y => y.status !== 'excluded') || l[0],
            /* The outcome is said beside the words of the offense, and not as a part of them. */
            f = job.factOf(e.id),
            words = f?.description || e.values.description,
            name = [words || 'this charge', e.values.number && 'line ' + e.values.number].filter(Boolean).join(', ');
          return (
            <li key={e.id}>
              <b>{words || 'No description'}</b>
              <small>
                {citation(e.values)}
                {f?.outcome && `, with the outcome “${f.outcome}”`}. The same as{' '}
                {l
                  .map(
                    y =>
                      `${y.values.number ? 'offense ' + y.values.number : 'the charge'} on page ${y.page}${
                        y.status === 'excluded' ? ', which was skipped' : ''
                      }`,
                  )
                  .join(', and as ')}
                .{now[e.id].or && ` It can also be ${orThese(review, now[e.id].or)}: the page does not say which.`}
              </small>
              <span>
                <button
                  type="button"
                  class="link"
                  aria-label={`Go to page ${t.page}, ${t.values.description || 'the charge'}`}
                  onClick={() => (tap(), job.goto(t.page, t.id), onRow())}
                >
                  Go there
                </button>
                <button
                  type="button"
                  class="link"
                  aria-label={`List it as another charge: ${name}`}
                  onClick={() => (tap(), job.split(e.id), onRow())}
                >
                  List it as another charge
                </button>
              </span>
            </li>
          );
        })}
      </ul>
    </details>
  );
}

/* still: the page has a notice above the list that nobody has seen yet, so nothing scrolls it away. */
function Row({ e, job, still }) {
  const { reading, row } = job.s,
    x = reading.extraction,
    was = job.readOf(e.id),
    /* This row was entered by hand in the place of the one that was read, or it is the one that was read and gave way. */
    hand = e.added && !!was,
    gave = !!job.s.review.instead[e.id],
    open = row === e.id,
    lacks = R.lacks(e),
    edited = !was ? [] : hand ? R.changedBy(was, e) : R.changed(x, e),
    fields = was?.evidence.fields || {},
    flags = [...new Set((was?.flags || []).filter(f => !USUAL.includes(f) && !f.startsWith('missing_')))],
    [more, setMore] = useState(REST.some(f => e.values[f])),
    /* Also when the field is empty now: a word that was read there must not vanish with its field. */
    rests = REST.some(f => e.values[f] || was?.[f]),
    also = [
      ...new Set(
        job
          .beside(e.id)
          .filter(b => b.rows.length)
          .flatMap(b => b.pages),
      ),
    ].sort((p, q) => p - q),
    /* A charge on another paper than the one that comes first, and what is like it there. */
    [first] = papersOf(x),
    /* A count that took the place of one there stands for it. */
    apart = x.groups.length > 1 && leadOf(x, e.group) !== first?.group && !job.replaces(e.id) && first?.name,
    strange = apart && job.isOther(e.group),
    near = apart && !strange && job.near(e.id),
    /* Its page names two cases, or none in a file that holds two. */
    torn = !!apart && job.caseOpen(e.group),
    lone = apart && !torn && !e.added && !near?.exact,
    at = useRef();
  useEffect(() => {
    /* The next row begins at the top of the list, wherever the last one ended. On a very small window the whole step moves instead of the list. */
    const el = at.current,
      box = el && [el.closest('.ci-side'), el.closest('.ci-in')].find(b => getComputedStyle(b).overflowY !== 'visible');
    if (!open || !box) return;
    if (still) return void (box.scrollTop = 0);
    const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top;
    if (top < 0 || top > box.clientHeight / 2) box.scrollTop += top - 12;
  }, [open]);
  const notes = was ? notesOf(was) : [],
    rest = was ? restOf(was, [...MAIN, ...REST]) : [],
    see = box => job.look(e.id, box),
    issue = e.status !== 'excluded' && job.issueOf(e.id),
    fact = job.factOf(e.id),
    ending = was && endingOf(was),
    said = job.s.review.open.includes(job.placeOf(e.id)) && !issue?.open,
    misread = job.misreadOf(e.id),
    /* What was read there is asked about below, or a person has said that it was misread or that the charge is still open. */
    settled = said || !!misread || !!issue?.misread,
    blank = e.added && R.blank(e),
    begun = e.status !== 'excluded' && unmarked(e.values),
    clash = e.status !== 'excluded' && job.clashOf(e.id),
    core = e.status !== 'excluded' && job.behind(e.id);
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
        {f === 'offense_date' && fact?.day && !e.values[f] && (
          <small>
            The page prints {fact.day} for this charge.{' '}
            {e.status === 'pending' && (
              <button type="button" class="link" onClick={() => (tap(), job.change(e.id, f, fact.day), onRow())}>
                Use {fact.day}
              </button>
            )}
          </small>
        )}
        {f === 'subsection' && fact?.odd && (
          <small>The page prints {fact.odd} here. Enter what the original of this paper shows.</small>
        )}
        {others.length > 0 && <small>Also read as {others.slice(0, 4).join(' / ')}</small>}
      </div>
    );
  };
  return (
    <li class={`ci-row ${e.status}${open ? ' open' : ''}`} ref={at}>
      <div class="ci-row-top">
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
              {also.length > 0 && ` · also on ${pagesText(also)}`}
              {strange
                ? ' · from another case'
                : torn
                ? ' · of which case?'
                : near?.exact
                ? ` · like page ${near.entry.page}`
                : lone && ` · not on the ${apart}`}
            </small>
          </span>
          {e.status !== 'pending' && <span class={'ci-state ' + e.status}>{gave ? 'Replaced' : STATE[e.status]}</span>}
          <ChevronDown size={18} class="turn" aria-hidden="true" />
        </button>
        {/* One tap, whether the row is open or not. One that was checked has the same button inside. */}
        {e.status === 'pending' && !blank && (
          <button
            type="button"
            class="ci-skip"
            aria-label={`Skip ${e.values.description || 'this charge'}`}
            onClick={ev => (tap(), open ? onward() : onNear(ev), job.skip(e.id))}
          >
            Skip
          </button>
        )}
      </div>
      {open && (
        <div class="ci-row-body">
          {e.status === 'excluded' ? (
            <p>{gave ? 'A row that was entered by hand takes its place.' : 'Skipped. It does not go into the case.'}</p>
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
              {(lone || near || strange) && (
                <div class="ci-note ci-beside">
                  <b>
                    {strange
                      ? `The ${paperName(e.group)} is of another case`
                      : near?.again
                      ? `Page ${near.entry.page} has this offense, and the ${paperName(e.group)} has it once more`
                      : near?.exact
                      ? `Page ${near.entry.page} has this offense too`
                      : apart === paperName(e.group)
                      ? `This charge is not on the first ${apart}`
                      : `Found on the ${paperName(e.group)}, not on the ${apart}`}
                  </b>
                  {near ? (
                    <>
                      <p>
                        {near.exact ? 'Compare it with' : 'It is much like'}{' '}
                        {near.entry.values.number ? 'offense ' + near.entry.values.number : 'the charge'} on page{' '}
                        {near.entry.page}: {near.entry.values.description || 'no description'},{' '}
                        {citation(near.entry.values)}, quantity {near.entry.values.counts ?? 'not known'}
                        {near.entry.status === 'excluded' && ', which you skipped'}.
                        {near.others.length > 0 &&
                          ` It can just as well be ${orThese(job.s.review, near.others)}: the page does not say which.`}
                        {near.exact && ' Add this line only if it is one more count.'}
                      </p>
                      {linesText(fact) && (
                        <p>
                          Below this one the page prints: “{linesText(fact)}”
                          {linesText(job.factOf(near.entry.id)) &&
                            ` And below the other one: “${linesText(job.factOf(near.entry.id))}”`}
                        </p>
                      )}
                      <button type="button" class="link" onClick={() => (tap(), job.join(e.id, near.id), onward())}>
                        {near.others.length ? 'It is one of these charges' : 'It is the same charge'}
                      </button>
                    </>
                  ) : (
                    <p>Add it if it belongs to this case. If not, skip it.</p>
                  )}
                </div>
              )}
              <Beside {...{ e, job }} />
              {core && (
                <div class="ci-note ci-beside">
                  <b>{upper(a(core.form.toLowerCase()))} is charged by its own section</b>
                  <p>
                    Its sentencing figures come from the offense behind it.{' '}
                    {core.behind.length
                      ? 'Which one is it?'
                      : `Enter the section, subsection and grade of that offense, and ${core.form} in its own field.`}
                  </p>
                  {core.behind.map(b => (
                    <button
                      type="button"
                      class="link"
                      key={b.id}
                      onClick={() => {
                        const { title, section, subsection } = b.values;
                        tap();
                        job.fill(e.id, { title, section, subsection, inchoate: core.form });
                        onRow();
                      }}
                    >
                      {b.values.description}, {b.values.title} § {b.values.section} {b.values.subsection}
                    </button>
                  ))}
                </div>
              )}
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
              {said && <p class="foot out">You said that this charge is still open.</p>}
              {misread && <p class="foot out">You said that “{misread}” was misread.</p>}
              <div class="ci-more">
                {!rests && (
                  <button type="button" class="link" aria-expanded={more} onClick={() => setMore(!more)}>
                    {more ? 'Fewer fields' : 'More fields'}
                  </button>
                )}
                {(edited.length > 0 || said) && !e.added && (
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
                .filter(f => was?.[f] && !e.values[f] && !(f === 'disposition' && settled))
                .map(f => (
                  <p class="notice stop" key={f}>
                    {f === 'inchoate'
                      ? `The page was read as “${was[f]}.” Without it, the completed offense would be added.`
                      : `The page was read as “${was[f]}.” Without it, the charge would be added as an open one.`}
                  </p>
                ))}
              {ending &&
                ended(ending.text) &&
                !endingOf({ ...was, ...e.values }) &&
                !e.values.disposition &&
                !settled && (
                  <p class="notice stop">
                    The page was read as “{ending.text}.” Without it, the charge would be added as an open one.
                  </p>
                )}
              {begun && !core && (
                <div class="notice stop">
                  <p>
                    The page calls this {begun === 'attempt' ? 'an attempt' : a(begun)}, and no mark for it was read. As
                    it stands, the finished offense would be added.
                  </p>
                  <button
                    type="button"
                    class="link"
                    onClick={() => (tap(), job.change(e.id, 'inchoate', upper(begun)), onRow())}
                  >
                    Enter it as {begun === 'attempt' ? 'an attempt' : a(begun)}
                  </button>
                </div>
              )}
              {issue && (
                <div class="notice stop">
                  <p>{issue.text}</p>
                  {issue.open && job.alsoOn([e.page]).map(t => <p key={t}>{t}</p>)}
                  {issue.one && (
                    <button type="button" class="link" onClick={() => (tap(), job.byHand(e.id, 1), onRow())}>
                      It is 1 count
                    </button>
                  )}
                  {issue.hand && (
                    <button type="button" class="link" onClick={() => (tap(), job.byHand(e.id), onRow())}>
                      <PencilLine size={17} aria-hidden="true" />{' '}
                      {issue.one ? 'Enter another quantity' : 'Enter it by hand'}
                    </button>
                  )}
                  {issue.open && (
                    <button type="button" class="link" onClick={() => (tap(), job.asOpen(e.id), onRow())}>
                      {issue.misread ? 'It is still open' : 'Add it as an open charge'}
                    </button>
                  )}
                  {issue.misread && (
                    <button type="button" class="link" onClick={() => (tap(), job.misread(e.id), onRow())}>
                      It was misread
                    </button>
                  )}
                  {issue.number && (
                    <button
                      type="button"
                      class="link"
                      onClick={() => (tap(), job.change(e.id, 'number', issue.number), onRow())}
                    >
                      Use {issue.number}
                    </button>
                  )}
                </div>
              )}
              {clash && (
                <p class="notice stop">
                  The {paperName(e.group)} has another charge with the number {e.values.number}, on page {clash.page}.
                  If it is the same charge, skip one of the two. If not, correct the number.
                </p>
              )}
              {e.status === 'pending' && core && !lacks.length && (
                <p class="foot out warn">
                  To add this charge, enter the offense behind it. If you do not want it, skip it.
                </p>
              )}
              {e.status === 'pending' && lacks.length > 0 && (
                <p class="foot out warn">
                  To add this charge, enter {list(lacks.map(f => LACK[f]))}. If you do not want it, skip it.
                </p>
              )}
            </>
          )}
          <div class="pair">
            {e.status === 'pending' ? (
              <>
                <button type="button" class="btn quiet" onClick={() => (tap(), job.skip(e.id), onward())}>
                  {blank ? 'Remove' : 'Skip it'}
                </button>
                <button
                  type="button"
                  class="btn"
                  disabled={lacks.length > 0 || !!core || !!issue?.case || !!issue?.number}
                  onClick={() => (tap(), job.check(e.id), onward())}
                >
                  <Tick size={18} aria-hidden="true" /> Matches the page
                </button>
              </>
            ) : (
              <>
                {e.status === 'checked' && (
                  <button type="button" class="btn quiet" onClick={() => (tap(), job.skip(e.id), onward())}>
                    Skip it
                  </button>
                )}
                <button type="button" class="btn quiet" onClick={() => (tap(), job.reopen(e.id), onRow())}>
                  {gave ? 'Use the reading again' : e.status === 'excluded' ? 'Add it after all' : 'Change'}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </li>
  );
}
/* “One charge on page 5 is” */
const someOn = l =>
  `${l.length === 1 ? 'One charge' : `${l.length} charges`} on ${pagesText(
    [...new Set(l.map(e => e.page))].sort((p, q) => p - q),
  )} ${l.length === 1 ? 'is' : 'are'}`;
/* A page that names another case than a paper before it, or that may. A person can say which it is, both ways and again. */
function OtherCase({ job, other: o, listed, repeats }) {
  const { review } = job.s,
    now = R.repeatsNow(review),
    /* Where the charges of this page are listed, if none is listed here. */
    there = [...new Set(repeats.flatMap(e => now[e.id].to.map(t => R.liveOf(review, t)?.page).filter(Boolean)))].sort(
      (p, q) => p - q,
    ),
    where =
      listed.length || !there.length
        ? `apart from those on ${pagesText(o.first.pages)}`
        : `with those on ${pagesText(there)}`,
    from = `The ${o.first.name} on ${pagesText(o.first.pages)}`,
    say = word => (tap(), job.sayCase(o.group, word), onRow()),
    /* Two complaints that the reader took for one paper cannot be told apart as papers. */
    whole = o.first.group && o.first.group !== o.group,
    apart = o.said ? o.said === 'other' : o.sure,
    /* The page names two cases, or none in a file that holds two. */
    papers = papersOf(job.s.reading.extraction),
    [main] = papers,
    /* Which number it has in common with which of the two. */
    by = (o.by || []).map(b => [b, papers.find(p => p.group === b.group)]);
  return (
    <div class="notice stop">
      <p>
        <Numbers
          text={
            o.torn
              ? o.bare
                ? `This page has no docket number and no other number of a case, and this file holds papers of two cases: the ${
                    o.first.name
                  } on ${pagesText(o.first.pages)} is of one, and the ${o.torn.name} on ${pagesText(
                    o.torn.pages,
                  )} of another. `
                : by.length
                ? `This page has ${by
                    .map(([b, p]) => `the ${b.what} ${b.value} of the ${p.name} on page ${b.page}`)
                    .join(' and ')}, and those are of two cases. `
                : `This page has one number in common with the ${o.first.name} on ${pagesText(
                    o.first.pages,
                  )} and another with the ${o.torn.name} on ${pagesText(o.torn.pages)}, and those are of two cases. `
              : o.via
              ? `This page ${o.like ? 'has the charges of' : 'goes with'} the ${o.via.name} on ${pagesText(
                  o.via.pages,
                )}, which is of another case. `
              : o.both
              ? `${from} and this page have the same number of the police, and other papers in this file show two cases with that number. Two defendants after one incident have it in common, for example. `
              : !o.what && !o.none
              ? ''
              : o.none
              ? `${from} and this page have no number in common that shows that they are of one case. `
              : `This page has the ${o.what} ${o.here}. ${from} has ${o.there}. ${
                  o.same ? `Both have the ${o.same.what} ${o.same.value}. ` : ''
                }`
          }
        />
        {o.said
          ? apart
            ? `You said that this is another case, so its charges are listed ${where}.`
            : 'You said that it is the same case, so each charge is listed once.'
          : o.torn
          ? 'Say which case it is of. Until then its charges stand apart and cannot be added.'
          : apart
          ? `The charges here are listed ${where}. Skip them${
              listed.length ? '' : ' there'
            } if they do not belong to this case.`
          : o.odd
          ? 'Say whether it is the same case.'
          : o.none || o.both
          ? 'If this is another case, its charges are not the same ones.'
          : 'If one of the two was misread, go on. If this is another case, its charges are not the same ones.'}
      </p>
      {o.torn &&
        !o.said &&
        [...new Set(by.length ? by.map(([b]) => b.page) : [o.first.pages[0], o.torn.pages[0]])].map(n => (
          <p key={n}>
            <button type="button" class="link" onClick={() => (tap(), job.goto(n))}>
              Show page {n}
            </button>
          </p>
        ))}
      {o.torn && !o.said && (
        <p>
          <button type="button" class="link" onClick={() => say('same')}>
            It is the case of the {main.name} on {pagesText(main.pages)}: list each charge once
          </button>
        </p>
      )}
      {o.odd && !o.said && (
        <p>
          <button type="button" class="link" onClick={() => say('same')}>
            It is the same case: list each charge once
          </button>
        </p>
      )}
      {whole &&
        (apart ? (
          <button type="button" class="link" onClick={() => say('same')}>
            It is the same case: list each charge once
          </button>
        ) : (
          /* The last step sends a person here to answer it. */
          (repeats.length > 0 || o.said || !o.sure) && (
            <button type="button" class="link" onClick={() => say('other')}>
              {o.torn ? 'It is the other case' : 'It is another case: list its charges on their own'}
            </button>
          )
        ))}
    </div>
  );
}
export function Check({ job }) {
  const { reading, review, page: n, row, place, busy } = job.s,
    x = reading.extraction,
    page = x.pages[n - 1],
    here = R.entriesOn(review, n),
    entries = here.filter(e => !R.isRepeat(review, e.id)),
    repeats = here.filter(e => R.isRepeat(review, e.id)),
    areas = R.areasOn(x, n),
    doubts = R.doubtsOn(review, n),
    loose = R.looseOn(review, n),
    free = R.freeOn(review, x, n),
    gap = R.gapOn(x, n),
    left = R.openOn(review, x, n),
    done = review.pages.includes(n),
    all = R.isDone(review, x),
    issue = documentIssue(x),
    sum = R.sumOf(review),
    addRow = () => (tap(), job.addRow(), onRow()),
    /* Every charge was skipped, and this one last, on the last step. */
    last = !sum.rows && job.s.skipped.at(-1),
    names = namesOf(page.references),
    head = useRef(),
    papers = papersOf(x),
    several = papers.length > 1,
    strange = papers.filter(p => job.isOther(p.group)),
    /* This page names another case than a paper before it, or it may. */
    other = here.length > 0 && job.caseOf(n),
    /* The numbers of the court agree, and the one of the incident is another. */
    incident = page.group && page.references?.incident?.length > 0 && otherIncident(R.viewOf(review, x), page.group),
    told = job.s.told,
    /* The pages that are left when no charge waits any more. */
    calm = R.quiet(review, x),
    /* The pages of which only the lines of the charges were read. */
    bare = review.facts.bare,
    rest = x.page_count > 1 && calm.includes(n) && calm.length === x.page_count - review.pages.length,
    /* Those of them that were opened. They can be confirmed together, and no other page can. */
    opened = calm.filter(k => job.s.seen.includes(k)),
    /* A page is confirmed once it is drawn, and not by the second half of a double tap on the page before. */
    [stood, setStood] = useState(n),
    ready = stood === n && job.s.seen.includes(n),
    /* What the reader says about lists that repeat each other is taken care of here. */
    flags = page.flags.filter(f => !USUAL.includes(f) && !(f === 'secondary_charge_list' && several)),
    refs = page.reference_evidence || {},
    footer = refs.numbered_footer || refs.pagination,
    jumps = [refs.previous_footer, refs.next_footer].filter(Boolean),
    /* The notice over the list is seen first when a page opens for the first time. */
    shown = useRef(new Set()),
    still = !shown.current.has(n) && ((several && n === papers[0].pages[0]) || !!other),
    /* A charge whose heading stands on this page and whose row stands on another. */
    heads = x.charges.filter(r => r.evidence.fields?.description?.page === n && r.evidence.page !== n);
  const first = useRef(true);
  useEffect(() => {
    shown.current.add(n);
    if (first.current) return void (first.current = false);
    head.current?.focus();
  }, [n]);
  useEffect(() => {
    const t = setTimeout(() => setStood(n), 400);
    return () => clearTimeout(t);
  }, [n]);
  /* On a very small window the page stands above the rows and moves away with them. A place that is to be shown brings it back. */
  useEffect(() => {
    if (place) document.querySelector('.ci-in')?.scrollTo({ top: 0 });
  }, [place]);
  const marks = [
    ...entries
      .filter(e => !review.instead[e.id])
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
                aria-label={`Page ${p.page}, ${
                  review.pages.includes(p.page)
                    ? 'checked'
                    : p.page === n || job.s.seen.includes(p.page)
                    ? 'opened'
                    : 'not opened'
                }`}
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
          {names && (
            <p class="foot out">
              On this page: <Numbers text={names} />
            </p>
          )}
          {incident && (
            <p class="foot out">
              This page has the incident number <Numbers text={`${incident.here},`} /> and the {incident.first.name} on{' '}
              {pagesText(incident.first.pages)} has <Numbers text={`${incident.there}.`} /> The{' '}
              {incident.by.join(' and the ')} {incident.by.length > 1 ? 'are' : 'is'} the same.
            </p>
          )}
          {issue && <p class="notice stop">{issue}</p>}
          {several && n === papers[0].pages[0] && (
            <p class="notice ci-papers">
              Charges stand on{' '}
              {list([...papers].sort((p, q) => p.pages[0] - q.pages[0]).map(p => `${pagesText(p.pages)} (${p.name})`))}.
              The same charge is listed only once.
              {strange.length > 0 &&
                ` The ${list(strange.map(p => `${p.name} on ${pagesText(p.pages)}`))} ${
                  strange.length === 1 ? 'is' : 'are'
                } of another case, so the charges there are listed apart from the others.`}
            </p>
          )}
          {other && <OtherCase {...{ job, other, listed: entries, repeats }} />}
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
              .filter(f => !['unresolved_source_text', ...HANDLED, ...USUAL].includes(f))
              .map(f => (
                <p class="foot out" key={f}>
                  {explain(f)}
                </p>
              ))}
          {here.length === 0 && (
            <p class="foot out">
              No charge was found on this page. Read the page yourself, including its margins, before you go on.
            </p>
          )}
          {entries.length > 0 && (
            <ul class="ci-rows">
              {entries.map(e => (
                <Row key={e.id} {...{ e, job, still }} />
              ))}
            </ul>
          )}
          {repeats.length > 0 && <Repeats key={n} rows={repeats} job={job} />}
          {left.rows > 1 && (
            <button type="button" class="link ci-add" onClick={() => (tap(), job.skipRest(), onward())}>
              Skip the {left.rows} charges on this page that are not checked
            </button>
          )}
          {areas.map(({ value, index }) => {
            const seen = review.areas.includes(index);
            return (
              <div class={'ci-area' + (seen ? ' done' : '')} key={index}>
                <b>Look here</b>
                <p>{explain(value.reason)}</p>
                {value.evidence.excerpt && <blockquote>{value.evidence.excerpt.slice(0, 400)}</blockquote>}
                {R.lostIn(review, x, n, value) && (
                  <p>It is not clear for which charge. If a charge is no longer open, skip it.</p>
                )}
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
          {doubts.map(e => {
            const seen = R.sawDoubt(review, e.id),
              f = job.factOf(e.id) || {},
              r = job.readOf(e.id),
              to =
                R.isRepeat(review, e.id) &&
                R.repeatsNow(review)
                  [e.id].to.map(t => R.liveOf(review, t))
                  .find(Boolean);
            return (
              <div class={'ci-area' + (seen ? ' done' : '')} key={e.id}>
                <b>Look here</b>
                {f.drawn && (
                  <p>
                    {f.drawn === 'page'
                      ? 'Something is drawn or written by hand on this page, which is turned, so it is not known at which charge.'
                      : 'Something is drawn or written by hand at this charge.'}{' '}
                    Only the print was read: {[r.description, citation(r)].filter(Boolean).join(', ')}.
                  </p>
                )}
                {f.odd && (
                  <p>
                    The page itself prints the subsection as {f.odd}, with a question mark. It was read as{' '}
                    {show(r.subsection)}.
                  </p>
                )}
                {R.isStrange(review, e.id) && to ? (
                  <p>
                    This line was taken for a charge on page {to.page}:{' '}
                    {[r.description, citation(r)].filter(Boolean).join(', ')}. But here it has another act, another day
                    or another person. Compare the two. It can be the same charge in other words, or a new one under an
                    old number.
                  </p>
                ) : (
                  <p>
                    {to
                      ? `This line repeats a charge on page ${to.page}. If the paper says something else, correct the charge there.`
                      : 'If the paper says something else, correct the charge above.'}
                  </p>
                )}
                {R.isStrange(review, e.id) && to && (
                  <button type="button" class="link" onClick={() => (tap(), job.split(e.id), onRow())}>
                    List it as another charge
                  </button>
                )}
                <div class="pair">
                  {isBox(r.evidence.box) && (
                    <button type="button" class="btn quiet" onClick={() => job.show(n, r.evidence.box)}>
                      Show it
                    </button>
                  )}
                  <button
                    type="button"
                    class={'btn' + (seen ? ' quiet' : '')}
                    aria-pressed={seen}
                    onClick={() => (tap(), job.doubt(e.id, !seen))}
                  >
                    {seen ? 'Looked at' : 'I looked at it'}
                  </button>
                </div>
              </div>
            );
          })}
          {loose.length > 0 && (
            <div class={'ci-area' + (R.sawLoose(review, n) ? ' done' : '')}>
              <b>Look here</b>
              <p>
                Something is drawn or written by hand at {loose.length === 1 ? 'this line' : 'these lines'} of the list.
                Compare {loose.length === 1 ? 'it' : 'them'} with the charges above. If one that you want is missing,
                add it below.
              </p>
              <blockquote>{loose.join(' / ').slice(0, 400)}</blockquote>
              <div class="pair">
                <button
                  type="button"
                  class={'btn' + (R.sawLoose(review, n) ? ' quiet' : '')}
                  aria-pressed={R.sawLoose(review, n)}
                  onClick={() => (tap(), job.loose(!R.sawLoose(review, n)))}
                >
                  {R.sawLoose(review, n) ? 'Looked at' : 'I looked at it'}
                </button>
              </div>
            </div>
          )}
          {free.length > 0 && (
            <div class={'ci-area' + (R.sawFree(review, x, n) ? ' done' : '')}>
              <b>Look here</b>
              <p>
                The page prints {list(free.map(o => `“${o.text}”`))} here. It is not clear for which charge. If a charge
                is no longer open, skip it.
              </p>
              <div class="pair">
                {isBox(free[0].box) && (
                  <button type="button" class="btn quiet" onClick={() => job.show(n, free[0].box)}>
                    Show it
                  </button>
                )}
                <button
                  type="button"
                  class={'btn' + (R.sawFree(review, x, n) ? ' quiet' : '')}
                  aria-pressed={R.sawFree(review, x, n)}
                  onClick={() => (tap(), job.free(!R.sawFree(review, x, n)))}
                >
                  {R.sawFree(review, x, n) ? 'Looked at' : 'I looked at it'}
                </button>
              </div>
            </div>
          )}
          {gap && (
            <div class={'ci-area' + (R.sawGap(review, x, n) ? ' done' : '')}>
              <b>Look here</b>
              <p>
                This page is marked {gap.has} of {gap.of}. {upper(lackText(gap.lacks, gap.of))} not in the file. A
                charge or a change that stands there is not in this list.
              </p>
              <div class="pair">
                <button
                  type="button"
                  class={'btn' + (R.sawGap(review, x, n) ? ' quiet' : '')}
                  aria-pressed={R.sawGap(review, x, n)}
                  onClick={() => (tap(), job.gap(!R.sawGap(review, x, n)))}
                >
                  {R.sawGap(review, x, n) ? 'Looked at' : 'I looked at it'}
                </button>
              </div>
            </div>
          )}
          {left.areas > 1 && (
            <button type="button" class="btn quiet full" onClick={() => (tap(), job.areas(), onward())}>
              I looked at all {left.areas} places
            </button>
          )}
          {/* It stands here, behind all that a person answers on the page, and not beside the buttons below, where it would take the room from the page that it speaks of. */}
          {bare.includes(n) && !done && <p class="foot out">{UNREAD}</p>}
          <button type="button" class="link ci-add" onClick={addRow}>
            <Plus size={18} aria-hidden="true" /> {MISSED}
          </button>
        </div>
      </div>
      {/* It stands by itself, so that it stays in view where the whole step moves as one column. */}
      <div class="ci-told" role="status">
        {told && (
          <p>
            {told.joined.length > 0 &&
              `${someOn(told.joined)} the same as ${told.joined.length === 1 ? 'one' : 'others'} in your list, so ${
                told.joined.length === 1 ? 'it is' : 'they are'
              } listed once. `}
            {told.passed.length > 0 &&
              `${someOn(told.passed)} the same as ${told.passed.length === 1 ? 'one' : 'others'} you skipped. `}
            {told.moved.length > 0 &&
              `${someOn(told.moved)} now the same as ${list(
                told.moved.flatMap(e => orThese(review, R.repeatsNow(review)[e.id].to)),
              )}. `}
            {told.back.length > 0 &&
              `${someOn(told.back)} no longer the same as ${
                told.back.length === 1 ? 'one' : 'others'
              } in your list. Check or skip ${told.back.length === 1 ? 'it' : 'them'}.`}
          </p>
        )}
      </div>
      <footer class="ci-foot">
        {sum.rows > 0 && (
          <p class="foot">
            {sum.rows} {sum.rows === 1 ? 'charge' : 'charges'}, {sum.counts} {sum.counts === 1 ? 'count' : 'counts'}
            {sum.open > 0 && `, and ${sum.open} without a quantity`}
          </p>
        )}
        {all ? (
          <button
            type="button"
            class="btn full"
            disabled={!!busy}
            onClick={sum.rows ? () => (tap(), job.verify()) : last ? () => (tap(), job.takeAgain(last.id)) : addRow}
          >
            {sum.rows ? 'Go on to the charges' : last ? 'Take the last charge in again' : MISSED}
          </button>
        ) : done ? (
          <button type="button" class="btn full" onClick={() => job.goto(job.nextOpen())}>
            Go to page {job.nextOpen()}
          </button>
        ) : (
          <>
            {left.rows > 0 || left.areas > 0 ? (
              <p class="foot" role="status">
                {[
                  left.rows && `${left.rows} ${left.rows === 1 ? 'charge' : 'charges'} to check`,
                  left.areas && `${left.areas} ${left.areas === 1 ? 'place' : 'places'} to look at`,
                ]
                  .filter(Boolean)
                  .join(' and ')}{' '}
                on this page.
              </p>
            ) : (
              rest && (
                <p class="foot">
                  {calm.length > 1 ? `${calm.length} pages left.` : 'Last page.'} Look for{' '}
                  {calm.some(k => bare.includes(k)) ? 'a missed charge or outcome' : 'a missed charge'}.
                </p>
              )
            )}
            {/* It stands over the other button, which so keeps its place. */}
            {rest && opened.length > 1 && opened.includes(n) && (
              <button
                type="button"
                class="btn quiet full"
                disabled={!ready}
                onClick={() => (tap(), job.finish(true), job.nextOpen() || land('.ci-foot .btn'))}
              >
                I checked {pagesText(opened)}, which I opened
              </button>
            )}
            <button
              type="button"
              class="btn full"
              disabled={left.rows > 0 || left.areas > 0 || !ready}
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
