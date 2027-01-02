/* The second step: the answers, one section at a time, each beside its place on the page. Nothing counts before a person has confirmed the section it stands in, and an entry that is not sure is looked at by itself first. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { ArrowRight, Check, FileText, Plus } from 'lucide-preact';
import form from '../../reader/form/layout.json';
import { tap } from '../platform.js';
import { land, show } from '../intake/land.js';
import { PageView } from '../intake/PageView.jsx';
import * as A from './answers.mjs';

const [W, H] = form.page,
  /* The box of an entry, or the room around the boxes that can be marked. */
  roomOf = f => {
    if (f.box) return f.box;
    const l = Object.values(f.boxes || {});
    if (!l.length) return null;
    return around(l, 2);
  },
  around = (l, pad = 0) => {
    const x = Math.min(...l.map(b => b[0])) - pad,
      y = Math.min(...l.map(b => b[1])) - pad;
    return [x, y, Math.max(...l.map(b => b[0] + b[2])) + pad - x, Math.max(...l.map(b => b[1] + b[3])) + pad - y];
  },
  TIPS = {
    '01': 'The days of the plea hearing and the sentencing go into the case. The arrest and the next event go in as reminders to check. On the last page you can add the county and the charging paper. The rest stays in the interview.',
    '02': 'Keep the filed number, the citation and the grade as the papers have them. The same letter means the same event.',
    '03': 'The score goes into the case as assumed. Earlier matters stay in the interview until counsel has checked the record.',
    '04': 'A yes or no about work, license, guns, citizenship, custody or an order goes into the case. It is kept with the case and can show in a report. A blank answer is not a no. Press an answer again to clear it.',
    '05': 'These notes stay in the interview. On the last page their dates can go into the case as reminders.',
  },
  ASKS = [
    ['yes', 'Yes'],
    ['no', 'No'],
    ['unknown', '?'],
  ],
  WHY = {
    mark: 'More than one box is marked, or one only faintly. Which one is meant?',
    read: 'This reading is not sure. Compare it with the page.',
    exact: 'Compare every sign with the page.',
  };
/* A piece of the page, as wide as the entry stands on it. */
const Clip = ({ url, box, what }) => {
  const [x, y, w, h] = box;
  return (
    <span
      class="fm-clip"
      role="img"
      aria-label={`${what} on the page`}
      style={{
        aspectRatio: `${w} / ${h}`,
        maxWidth: `${(w * 1.7) / 16}rem`,
        backgroundImage: `url(${url})`,
        backgroundSize: `${(W / w) * 100}% ${(H / h) * 100}%`,
        backgroundPosition: `${(x / (W - w)) * 100}% ${(y / (H - h)) * 100}%`,
      }}
    />
  );
};
/* What the app cannot use, said where it is typed. */
function hint(k, v) {
  if (!v.trim()) return '';
  if (['hearing', 'sentence'].includes(k) && !A.dayOf(v))
    return 'Not one full day, such as 07/15/2027, so it stays out of the case.';
  if (k === 'arrest' && !A.momentOf(v))
    return 'Not a day with a time, such as 11/09/2026 16:20, so no deadline can be counted from it.';
  if (/^c\d+_date$/.test(k) && !A.offenseDay(v)) return 'One full day is needed, from 01/01/2024 to today.';
  return '';
}
const idOf = k => 'fm-' + k;
function Look({ job, k, f }) {
  const r = job.s.answers,
    why = A.whyLook(r, k),
    others = (r.how[k]?.others || []).filter(o => o !== r.values[k]);
  if (!why) return null;
  return (
    <div class="fm-look" id={idOf(k) + '-look'}>
      <p>{WHY[why]}</p>
      {others.length > 0 && (
        <p>
          Also read as{' '}
          {others.map(o => (
            <button type="button" class="chip" key={o} onClick={() => (tap(), job.change(k, o), land(`#${idOf(k)}`))}>
              {o}
            </button>
          ))}
        </p>
      )}
      <button
        type="button"
        class="link"
        onClick={() => {
          tap();
          job.look(k);
          land(`#${idOf(k)}`);
        }}
      >
        <Check size={17} aria-hidden="true" />{' '}
        {f.kind === 'radio'
          ? 'No answer is meant'
          : r.values[k]
          ? `“${r.values[k]}” is right`
          : 'Nothing is written there'}
      </button>
    </div>
  );
}
/* One question with boxes to mark. */
function Marks({ job, k, f, url }) {
  const r = job.s.answers,
    v = r.values[k],
    why = A.whyLook(r, k),
    list = k === 'prs' ? [...['0', '1', '2', '3', '4'].map(n => [n, n]), ['unknown', '?']] : ASKS;
  return (
    <div class={'fm-ask' + (why ? ' lacks' : '') + (k === 'prs' ? ' long' : '')}>
      <div class="fm-q">
        <span id={idOf(k) + '-q'}>{f.label}</span>
        {url && <Clip url={url} box={roomOf(f)} what={f.label} />}
      </div>
      <div
        class="fm-marks"
        role="group"
        aria-labelledby={idOf(k) + '-q'}
        id={idOf(k)}
        tabIndex={-1}
        onFocusCapture={() => job.spot(k)}
      >
        {list.map(([x, t]) => (
          <button
            type="button"
            key={x}
            aria-pressed={v === x}
            aria-label={t === '?' ? 'Not known' : t}
            onClick={() => (tap(), job.change(k, v === x ? '' : x))}
          >
            {t}
          </button>
        ))}
      </div>
      <Look {...{ job, k, f }} />
    </div>
  );
}
function Entry({ job, k, url }) {
  const f = A.field(k),
    r = job.s.answers,
    v = r.values[k] || '',
    part = k.split('_')[1] || k,
    why = A.whyLook(r, k),
    said = hint(k, v),
    long = !/^[cp]\d+_/.test(k) && f.section === '05';
  if (f.kind === 'radio') return <Marks {...{ job, k, f, url }} />;
  const props = {
    id: idOf(k),
    value: v,
    autocomplete: 'off',
    autocapitalize: 'off',
    spellcheck: false,
    maxLength: 300,
    'aria-describedby': why ? idOf(k) + '-look' : said ? idOf(k) + '-hint' : undefined,
    onFocus: () => job.spot(k),
    onInput: e => job.change(k, e.currentTarget.value),
    ...(f.kind === 'integer' && { inputMode: 'numeric' }),
    ...(f.kind === 'date' && { placeholder: 'MM/DD/YYYY' }),
    ...(k === 'arrest' && { placeholder: 'MM/DD/YYYY HH:MM' }),
  };
  return (
    <div class={`ci-field fm-${part}` + (why ? ' lacks' : '')}>
      <label for={idOf(k)}>{f.label}</label>
      {url && f.box && <Clip url={url} box={f.box} what={f.label} />}
      {long ? <textarea rows={2} {...props} /> : <input type="text" {...props} />}
      {said && <small id={idOf(k) + '-hint'}>{said}</small>}
      <Look {...{ job, k, f }} />
    </div>
  );
}
/* What is empty on the page: one line for each, with its place, so a faint word is not lost. */
const Nothing = ({ what, box, url, onOpen }) => (
  <li>
    <span>
      {what}
      {url && box && <Clip url={url} box={box} what={what} />}
    </span>
    <button type="button" class="link" onClick={onOpen} aria-label={`Fill in: ${what}`}>
      Fill in
    </button>
  </li>
);
function Empties({ list, url }) {
  if (!list.length) return null;
  const all = (
    <ul class="fm-empty">
      {list.map(x => (
        <Nothing key={x.what} {...x} url={url} />
      ))}
    </ul>
  );
  return url ? (
    <section>
      <h4>Empty on the page</h4>
      {all}
    </section>
  ) : (
    <details class="ci-raw">
      <summary>{list.length === 1 ? '1 empty entry' : `${list.length} empty entries`}</summary>
      {all}
    </details>
  );
}

export function Answers({ job }) {
  const { answers: r, section, source, spot } = job.s,
    at = A.SECTIONS.indexOf(section),
    done = !!r.done[section],
    left = A.toLook(r, section),
    next = A.nextOpen(r),
    /* The pieces of the page stand beside the entries only where the entries were read from it. */
    url = source && source.kind !== 'pdf' ? source.url : '',
    [opened, setOpened] = useState({}),
    [page, setPage] = useState(false),
    side = useRef(),
    open = (k, to = k) => {
      setOpened(o => ({ ...o, [k]: true }));
      show('#' + idOf(to));
    },
    /* An entry that a person has touched stays in its place, also while it is empty. */
    shown = k =>
      r.byHand ||
      opened[k] ||
      r.seen[k] ||
      r.values[k] ||
      A.whyLook(r, k) ||
      r.how[k]?.from === 'print' ||
      A.field(k).kind === 'radio',
    keys = A.keysOf(r, section),
    kind = section === '02' ? 'c' : 'p',
    rows = A.rowsOf(r, section),
    first = rows[0],
    rowShown = row =>
      A.filled(r, row) ||
      opened[row] ||
      A.keysOfRow(row).some(k => r.seen[k] || A.whyLook(r, k)) ||
      (r.byHand && row === first),
    boxesOf = row => {
      const l = A.keysOfRow(row)
        .map(k => A.field(k).box)
        .filter(Boolean);
      return l.length ? around(l) : null;
    },
    what = section === '02' ? 'charge' : 'earlier matter';
  /* Beside the page the entries scroll by themselves. On a small screen or with large type everything scrolls as one. */
  useEffect(() => {
    const own = side.current,
      all = own.closest('.ci-in');
    own.scrollTop = 0;
    all.scrollTop += own.getBoundingClientRect().top - all.getBoundingClientRect().top;
  }, [section]);
  const more = () => {
    tap();
    const free = rows.find(row => !rowShown(row));
    if (!free) job.addRow(kind);
    const row = free || job.s.answers.rows[kind].at(-1);
    open(row, A.keysOfRow(row)[0]);
  };
  const marked = spot && A.field(spot),
    box = marked && (marked.box || marked.boxes) ? roomOf(marked) : null,
    view = source && (
      <PageView
        job={{ picture: async () => source.url }}
        n={1}
        total={1}
        base={0}
        of="intake form"
        marks={
          box
            ? [{ box: [box[0] / W, box[1] / H, (box[0] + box[2]) / W, (box[1] + box[3]) / H], kind: 'row', main: true }]
            : []
        }
      />
    );
  const entries = (
    <div class="ci-side fm-side" ref={side}>
      <nav class="ci-pages" aria-label="Sections">
        {A.SECTIONS.map((s, i) => (
          <button
            type="button"
            key={s}
            class={r.done[s] ? 'done' : ''}
            aria-current={s === section ? 'true' : undefined}
            aria-label={`${i + 1}. ${A.nameOfSection(s)}${r.done[s] ? ', confirmed' : ''}`}
            onClick={() => (tap(), job.goto(s), land('.fm-title'))}
          >
            {r.done[s] && <Check size={16} aria-hidden="true" />}
            {i + 1}
          </button>
        ))}
      </nav>
      <h3 class="fm-title" tabIndex={-1}>
        {A.nameOfSection(section)}
      </h3>
      <p class="foot">{TIPS[section]}</p>
      {job.s.unkept && at === 0 && (
        <p class="notice">
          This browser had no room to keep the reader. The next form needs a connection, or type the answers.
        </p>
      )}
      {source && (
        <button type="button" class="link fm-whole" aria-expanded={page} onClick={() => (tap(), setPage(!page))}>
          <FileText size={17} aria-hidden="true" /> {page ? 'Hide the page' : 'Show the whole page'}
        </button>
      )}
      {page && <div class="fm-page">{view}</div>}
      {keys.some(shown) && (
        <div class={section === '04' ? 'fm-asks' : 'fm-fields'}>
          {keys.filter(shown).map(k => (
            <Entry key={k} {...{ job, k, url }} />
          ))}
        </div>
      )}
      {rows.filter(rowShown).map(row => (
        <section
          class="fm-row"
          key={row}
          aria-label={`${what === 'charge' ? 'Charge' : 'Earlier matter'} ${row.slice(1)}`}
        >
          <h4>
            {what === 'charge'
              ? r.values[row + '_n']
                ? `Count ${r.values[row + '_n']}`
                : `Charge in row ${row.slice(1)}`
              : `Earlier matter ${row.slice(1)}`}
          </h4>
          <div class="fm-fields">
            {A.keysOfRow(row).map(k => (
              <Entry key={k} {...{ job, k, url }} />
            ))}
          </div>
        </section>
      ))}
      {rows.length > 0 && rows.length < A.MOST && (
        <button type="button" class="link ci-add" onClick={more}>
          <Plus size={18} aria-hidden="true" /> Add {what === 'charge' ? 'a charge' : 'an earlier matter'}
        </button>
      )}
      <Empties
        url={url}
        list={
          r.byHand
            ? []
            : [
                ...keys
                  .filter(k => !shown(k))
                  .map(k => ({ what: A.field(k).label, box: A.field(k).box, onOpen: () => (tap(), open(k)) })),
                ...rows
                  .filter(row => !rowShown(row) && boxesOf(row))
                  .map(row => ({
                    what: `Row ${row.slice(1)}`,
                    box: boxesOf(row),
                    onOpen: () => (tap(), open(row, A.keysOfRow(row)[0])),
                  })),
              ]
        }
      />
    </div>
  );
  return (
    <>
      <div class={source ? 'ci-split fm-split' : 'fm-one'}>
        {source && view}
        {entries}
      </div>
      <footer class="ci-foot">
        {left.length > 0 && (
          <p class="foot" role="status">
            {left.length === 1 ? '1 entry needs' : `${left.length} entries need`} a look first.{' '}
            <button type="button" class="link" onClick={() => (tap(), show(`#${idOf(left[0])}`))}>
              Show {left.length === 1 ? 'it' : 'the next'}
            </button>
          </p>
        )}
        {done ? (
          <button
            type="button"
            class="btn full"
            onClick={() => {
              tap();
              next ? job.goto(next) : job.to('case');
              land(next ? '.fm-title' : '.ci-title');
            }}
          >
            {next ? `Go on to section ${A.SECTIONS.indexOf(next) + 1}` : 'Go on to the charges'}{' '}
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            class="btn full"
            disabled={left.length > 0}
            onClick={() => {
              tap();
              land(job.confirm() ? '.fm-title' : '.ci-title');
            }}
          >
            {source ? `Section ${at + 1} of 5 matches the page` : `Section ${at + 1} of 5 is right`}
          </button>
        )}
      </footer>
    </>
  );
}
