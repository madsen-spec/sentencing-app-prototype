import { flushSync } from 'preact/compat';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { TriangleAlert, Trash2 } from 'lucide-preact';
import {
  acceptChanges,
  changesIn,
  dropLine,
  keepBoth,
  mine,
  openWaiting,
  settleAll,
  toast,
  useStore,
  waitsFor,
} from '../store.js';
import { cap, chargesOf, maxLine, nb, rangesLine } from '../model.js';
import { checked, longDate } from '../data.js';
import { canon, openSplits } from '../merge.js';
import { choicesOf } from '../choice.js';
import { SAYS, asked, dayOfEarlier, pack, withLater, wordsOf } from '../saved.js';
import { asideView, choiceWords, conflictsOf, resultWith } from '../settle.js';
import { Row, Sheet, Whole, saved } from '../ui.jsx';
import { tap, thud } from '../platform.js';

const dayOf = t => new Date(t).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
  timeOf = t =>
    (new Date(t).toDateString() === new Date().toDateString() ? '' : dayOf(t) + ', ') +
    new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit' });

/* A list of which one is taken. Nothing is taken at the start. The arrows move along it, as in every group of radio buttons. */
function Picks({ label, list, value, onPick }) {
  const box = useRef();
  const move = e => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const i = Math.max(
        0,
        list.findIndex(x => x.key === value),
      ),
      n = (i + d + list.length) % list.length;
    box.current.children[n].focus();
    onPick(list[n].key);
  };
  return (
    <div class="group picks" role="radiogroup" aria-label={label} ref={box} onKeyDown={move}>
      {list.map((x, i) => (
        <button
          type="button"
          role="radio"
          class="row"
          aria-checked={x.key === value}
          tabIndex={x.key === value || (i === 0 && !list.some(y => y.key === value)) ? 0 : -1}
          onClick={() => {
            tap();
            onPick(x.key);
          }}
        >
          <i aria-hidden="true" />
          <span class="rt">
            <b>{nb(x.main)}</b>
            {[].concat(x.under || []).map(t => (
              <small>{nb(t)}</small>
            ))}
          </span>
        </button>
      ))}
    </div>
  );
}

/* Two windows changed one thing in two ways. Both values stand side by side, and nothing is taken until someone says which. */
function Conflict({ onClose }) {
  const s = useStore(),
    now = conflictsOf(s.current),
    last = useRef(now),
    own = useRef(false),
    [took, setTook] = useState({});
  if (now.length) last.current = now;
  const list = last.current;
  /* The other window was quicker. */
  useEffect(() => {
    if (now.length || own.current) return;
    toast('This was settled in another window.');
    if (window.__closeSheet) saved();
  }, [now.length]);
  const chosen = list.map(x => x.values.find(v => canon(v.was) === took[x.id])),
    done = fn => () => {
      own.current = true;
      thud();
      fn();
      saved();
    },
    ready = list.length > 0 && chosen.every(Boolean),
    keep = done(() => settleAll(list.map((x, i) => [x.id, chosen[i].was]))),
    words = list.length > 1 ? 'Keep these' : 'Keep this one';
  const who = (v, all) => {
    if (v.by === null) return 'In the case now';
    const far = [...new Set(all.filter(x => x.by && !mine(x.by)).map(x => x.by))],
      name = !v.by
        ? 'An earlier version of the app'
        : mine(v.by)
        ? 'This window'
        : 'Another window' + (far.length > 1 ? ' ' + (far.indexOf(v.by) + 1) : '');
    return name + (v.at ? ', ' + timeOf(v.at) : '');
  };
  return (
    <Sheet
      title="Two windows changed this case"
      onClose={onClose}
      guard={{ holds: () => Object.keys(took).length > 0, save: ready && keep, words }}
      foot={
        <>
          <button type="button" class="btn quiet" onClick={() => window.__closeSheet()}>
            Not now
          </button>
          <button type="button" class="btn" disabled={!ready} onClick={keep}>
            {words}
          </button>
        </>
      }
    >
      <p class="foot top">Both versions are kept until you choose. Until then there is no report and no court view.</p>
      {list.map(x => (
        <section>
          <h2>{nb(x.label)}</h2>
          {x.where && <p class="foot top">{nb(x.where)}</p>}
          <Picks
            label={x.label}
            value={took[x.id]}
            onPick={k => setTook({ ...took, [x.id]: k })}
            list={x.values.map(v => ({ key: canon(v.was), main: v.words, under: who(v, x.values) }))}
          />
        </section>
      ))}
      <button type="button" class="btn quiet full" onClick={done(keepBoth)}>
        Keep both as separate cases
      </button>
      <p class="foot">The second version becomes a case of its own under Saved cases.</p>
    </Sheet>
  );
}

/* ---- another version of the rules ---- */
/* note: what belongs to a figure on either side. */
const Pair = ({ label, before, now, note, heads = ['Before', 'Now'], level: H = 'h3' }) => (
  <div class="cmp-row">
    <H>{nb(label)}</H>
    <div class="two-up">
      {[before, now].map((t, i) => (
        <div>
          <i>{heads[i]}</i>
          <b>
            <Whole t={nb(cap(String(t || 'None')))} />
          </b>
        </div>
      ))}
    </div>
    {note && <p class="note-of">{nb(note)}</p>}
  </div>
);
const SHORT = ['range', 'maximum', 'minimum', 'fine'];
/* What the figures below it assume while the day of the offense is missing (saved.js). */
const Assumes = ({ words }) => words && <p class="foot top">{nb(cap(words).replace(/\.?$/, '.'))}</p>;
/* The figures of one count as an earlier version showed them. day: what its day says about them. Where the entry cannot be right there is no figure. */
const Shown = ({ says, keys = Object.keys(SAYS), day }) =>
  day.why ? (
    <p>{nb(`${day.why} ${day.hide}`)}</p>
  ) : (
    <>
      <Assumes words={day.assumes} />
      <dl class="sum">
        {keys
          .filter(k => says[k])
          .map(k => (
            <div>
              <dt>{SAYS[k]}</dt>
              <dd>{nb(cap(withLater(says[k], day)))}</dd>
            </div>
          ))}
      </dl>
    </>
  );
/* Which line of this version a saved count is. c: the case. */
function Which({ x, c, value, onPick }) {
  const v = asideView(x, c),
    LEAVE = 'leave';
  return (
    <section>
      <h2>{nb(v.title)}</h2>
      <p class="foot top">
        {nb([v.name, v.grade].filter(Boolean).join(', '))}
        {v.before.length > 0 && nb('. Before: ' + v.before.join(', '))}
      </p>
      {v.day.why && <p class="foot top">{nb(`${v.day.why} No figure is shown for a line until it is corrected.`)}</p>}
      <Assumes words={v.day.assumes} />
      <Picks
        label={'Which line is it? ' + v.title}
        value={value === undefined ? undefined : value === null ? LEAVE : value}
        onPick={k => onPick(k === LEAVE ? null : k)}
        list={[
          ...(x.choices || []).map(l => {
            const w = choiceWords(l),
              /* These figures rest on the case, so none is shown while a choice about it is open. */
              r = !v.day.why && !choicesOf(c) && resultWith(x, l.entry, c.prs);
            return {
              key: l.entry,
              main: w.title,
              under: [
                w.under,
                r && `${rangesLine(r.view)}, max ${maxLine(r.view).replace(/^[DLOS]/, t => t.toLowerCase())}`,
              ],
            };
          }),
          { key: LEAVE, main: 'None of these for now', under: 'The count stays in the case and is not calculated' },
        ]}
      />
    </section>
  );
}
const HOW = {
  same: '',
  reworded: 'The words of this line changed.',
  rescored: 'The list has other figures for this line.',
};
/* The old result beside the new one. Nothing old goes away when the new one is taken. */
function Review({ onClose }) {
  const s = useStore(),
    c = s.current,
    last = useRef(null),
    [took, setTook] = useState({}),
    b = c.before && !c.before.light ? c.before : null,
    /* Every count that could be one of several, also one that was left out before. */
    ask = (c.aside || []).filter(x => x.why === 'ambiguous'),
    d = useMemo(() => {
      try {
        return b && changesIn(b);
      } catch {
        return null;
      }
    }, [b && b.id]);
  if (b || ask.length) last.current = { b, ask, d };
  const now = last.current || { b: null, ask: [], d: null },
    open = now.ask.filter(x => !(x.uid in took) && !x.left);
  const save = () => {
    thud();
    acceptChanges(now.ask.filter(x => x.uid in took).map(x => [x.uid, took[x.uid]]));
    toast(now.b ? 'The new results are in use. The earlier ones stay with the case.' : 'Saved');
    saved();
  };
  const ready = !open.length && (!!now.b || Object.keys(took).length > 0),
    words = now.b ? 'Use new results' : 'Save';
  return (
    <Sheet
      title={now.b ? 'The rules have changed' : 'Which line is it?'}
      onClose={onClose}
      wide
      guard={{ holds: () => Object.keys(took).length > 0, save: ready && save, words }}
      foot={
        <>
          <button type="button" class="btn quiet" onClick={() => window.__closeSheet()}>
            Not now
          </button>
          <button type="button" class="btn" disabled={!ready} onClick={save}>
            {words}
          </button>
        </>
      }
    >
      <p class="foot top">
        {now.b
          ? nb(
              `This case was saved${now.b.saved ? ' on ' + dayOf(now.b.saved) : ''}${
                now.b.law ? ' with version ' + now.b.law.app : ''
              }, and the list or the rules changed since. The earlier results are kept. Look at what differs before you use the new ones.`,
            )
          : 'The list has more than one line that this count could be.'}
      </p>
      {now.ask.map(x => (
        <Which
          x={x}
          c={c}
          value={x.uid in took ? took[x.uid] : x.left ? null : undefined}
          onPick={v => setTook({ ...took, [x.uid]: v })}
        />
      ))}
      {now.d && !now.d.figures && (
        <p class="notice">
          The version that saved this case kept no figures. Only the lines of the list can be compared.
        </p>
      )}
      {now.d && now.d.sides.map(x => <SideDiff x={x} many={now.d.sides.length > 1} />)}
    </Sheet>
  );
}
/* Calculated before, and now left out because of the day of the offense. */
const closed = k => !!(k.now && k.now.closed && k.before && !k.before.closed && k.figures.length);
/* A list that nobody worked out is not compared. “No rule found” would read as a result. */
const UNLISTED = {
  now: 'The consequences are not compared, because this version lists none for a charge that it does not calculate.',
  before:
    'The consequences are not compared, because the earlier version listed none for a charge that it did not calculate.',
};
/* The same for some of the charges, in the totals and the lists or in the lists alone. */
const LEFT_OUT = {
  now: { both: 'The totals and the lists now leave', totals: 'The totals now leave', lists: 'The lists now leave' },
  before: {
    both: 'The earlier totals and lists left',
    totals: 'The earlier totals left',
    lists: 'The earlier lists left',
  },
};
function SideDiff({ x, many }) {
  const hit = x.counts.filter(k => k.status === 'gone' || k.changes.length || k.figures.length),
    rest = x.counts.filter(k => !hit.includes(k) && k.status !== 'ambiguous');
  return (
    <section>
      <h2>{many ? x.label : 'Charges'}</h2>
      {hit.map(k => (
        <article class="moved change">
          <h3>
            {k.id}. {nb(k.title)}
          </h3>
          {k.name && <p class="foot top">{nb(k.name)}</p>}
          {k.status === 'gone' ? (
            <>
              <p>
                This version does not list this line. The count stays in the case and is not calculated.
                {k.before && !k.why ? ' These are its earlier figures.' : ''}
              </p>
              {k.before && <Shown says={k.before.says} keys={SHORT} day={k} />}
            </>
          ) : (
            <>
              {HOW[k.status] && <p>{HOW[k.status]}</p>}
              {k.figures.length > 0 && !closed(k) && <Assumes words={k.assumes} />}
              {[
                ...k.changes,
                ...(closed(k) ? [] : k.figures.filter(f => !k.changes.some(q => q.label === f.label))),
              ].map(f => (
                <Pair {...f} level="h4" />
              ))}
              {closed(k) && (
                <>
                  <p>
                    {nb(k.now.closed)} {nb(k.why ? k.hide : 'These are its earlier figures.')}
                  </p>
                  {!k.why && <Shown says={k.before.says} keys={SHORT} day={k} />}
                </>
              )}
              {k.changes.length > 0 && !k.figures.length && k.before && <p class="foot">Its figures stay the same.</p>}
            </>
          )}
        </article>
      ))}
      {rest.length > 0 && (
        <p class="foot out">
          {hit.length ? 'No change: ' : 'No change to any charge: '}
          {nb(rest.map(k => `${k.id}. ${k.title}`).join('; '))}.
        </p>
      )}
      {x.notices.map(t => (
        <p class="notice">New notice. {nb(t)}</p>
      ))}
      {x.out.map(k => (
        <p class="foot out">{nb(`${LEFT_OUT[k.side][k.from]} out ${chargesOf(k.ids)}.`)}</p>
      ))}
      {x.unshown && <p class="foot out">{nb(x.unshown)}</p>}
      {x.totals.length > 0 && <Assumes words={x.assumes} />}
      {(x.totals.length > 0 || x.areas.length > 0) && (
        <div class="cmp after">
          {x.totals.map(t => (
            <Pair {...t} />
          ))}
          {x.areas.map(t => (
            <Pair {...t} />
          ))}
        </div>
      )}
      {x.unlisted && <p class="foot out">{UNLISTED[x.unlisted]}</p>}
      {x.rules && !x.areas.length && (
        <p class="foot out">
          The rules about consequences changed too, in a way that no heading shows. Open the areas on Case to read them.
        </p>
      )}
    </section>
  );
}
/* What earlier versions showed for this case. It is read only. */
function Earlier({ onClose }) {
  const c = useStore().current,
    now = useMemo(() => pack(c), [c]),
    list = [...(c.earlier || [])].reverse();
  return (
    <Sheet
      title="Earlier results"
      sub="As an earlier version showed them. They are not used any more."
      onClose={onClose}
      wide
    >
      {list.map(b => (
        <section>
          <h2>{b.saved ? nb('Saved on ' + dayOf(b.saved)) : 'Day not known'}</h2>
          <p class="foot top">
            {b.law
              ? nb(`Version ${b.law.app}.${b.law.checked ? ` Rules as checked on ${longDate(b.law.checked)}.` : ''}`)
              : 'An earlier version, which did not say which rules it had.'}
          </p>
          {!b.shown && (
            <article class="moved change">
              <p>It kept no figures. The case held these charges.</p>
              <ul class="plain">
                {(b.inputs.charges || []).map(x => (
                  <li>
                    {nb(
                      wordsOf(x.rec) ||
                        String(x.line || '')
                          .split('|')
                          .slice(0, 3)
                          .filter(Boolean)
                          .join(', ') ||
                        'A count by grade or score',
                    )}
                  </li>
                ))}
              </ul>
            </article>
          )}
          {b.shown &&
            Object.entries(b.shown).map(([side, x]) =>
              x.counts.map(k => (
                <article class="moved change">
                  <h3>
                    {side === 'offer' && 'Offer, '}
                    {k.id}. {nb(k.title)}
                  </h3>
                  <Shown says={k.says} day={dayOfEarlier(b, k.uid, now)} />
                </article>
              )),
            )}
        </section>
      ))}
    </Sheet>
  );
}

/* ---- where it is said ---- */
/* Opens by itself once for each new thing that waits, when nothing else is open. After “Not now” it waits on Case. */
export function Waiting() {
  const s = useStore(),
    c = s.current,
    why = waitsFor(c),
    later = useRef(''),
    sign = !why
      ? ''
      : c.id +
        why +
        (why === 'conflict'
          ? openSplits(c)
              .map(x => x.id + x.values.length)
              .join()
          : (c.before || {}).id + '/' + asked(c).length);
  useEffect(() => {
    if (sign && sign !== later.current && !s.waiting && !s.court && !s.erasing && !window.__closeSheet) {
      later.current = sign;
      openWaiting(why);
    }
  });
  const close = () => {
      later.current = sign;
      openWaiting('');
    },
    Open = { conflict: Conflict, review: Review, earlier: Earlier }[s.waiting];
  return Open ? <Open key={s.waiting} onClose={close} /> : null;
}
/* What waits, and which figures stand on Case until then. While two values wait, a figure that they would bring differently stands nowhere (choice.js). */
const WAITS = c => {
  if (waitsFor(c) === 'conflict')
    return [
      'Two windows changed this case in different ways. Both versions are kept. Until you choose, each figure that the choice can change is held back, and there is no report and no court view.',
      'Compare and choose',
    ];
  if (c.before && !c.before.light)
    return [
      `The list or the rules changed since this case was saved. ${
        c.before.shown ? 'Its earlier results are kept' : 'The version that saved it kept no figures'
      }, and the figures below are the new ones. Look at the differences before you use them.`,
      'See what changed',
    ];
  return [
    'The list has more than one line that a count of this case could be. The count is not in the figures below. Until you choose, there is no report and no court view.',
    'Choose the line',
  ];
};
/* On Case, above everything else. */
export function WaitingNote() {
  const s = useStore(),
    c = s.current,
    why = waitsFor(c);
  if (why) {
    const [text, act] = WAITS(c);
    return (
      <div class="notice stop" role="status">
        <p>
          <TriangleAlert size={18} aria-hidden="true" /> {text}
        </p>
        <button type="button" class="link" onClick={() => openWaiting(why)}>
          {act}
        </button>
      </div>
    );
  }
  return c.before ? (
    <div class="notice">
      <p>
        An earlier version saved this case and kept no figures. These figures come from the rules as checked
        {checked ? nb(' on ' + longDate(checked)) : ''}. Compare them with your notes.
      </p>
      <button
        type="button"
        class="link"
        onClick={() => {
          flushSync(() => acceptChanges());
          /* The notice is gone, and the focus goes to the heading above it. */
          document.querySelector('.case h1')?.focus({ preventScroll: true });
        }}
      >
        OK
      </button>
    </div>
  ) : null;
}
/* The notice about changed rules stands above everything else, so on paper a charge or a total can be on another sheet than the notice. Print alone repeats it at each of them (styles.css). */
export function OnPaper({ as: T = 'p' }) {
  const { before } = useStore().current;
  return before && !before.light ? (
    <T class={T === 'p' ? 'notice on-paper' : 'on-paper'} aria-hidden="true">
      The list or the rules changed since this case was saved. Look at the differences first.
    </T>
  ) : null;
}
/* Beside a sentence that stands in place of a figure. */
export const Choose = () => (
  <button type="button" class="link" onClick={() => openWaiting('conflict')}>
    Compare and choose
  </button>
);
/* Instead of the reports and court view while something waits. */
export const blocked = c => {
  const why = waitsFor(c);
  if (why) openWaiting(why);
  return !!why;
};
export const EarlierRow = () => {
  const n = (useStore().current.earlier || []).length;
  return n ? (
    <Row
      label="Earlier results"
      detail={n === 1 ? 'What an earlier version showed' : `What earlier versions showed, ${n} times`}
      onClick={() => openWaiting('earlier')}
    />
  ) : null;
};
/* Counts of this side that are not calculated. They stay until a person takes them out. */
export function Asides({ list }) {
  return list.length ? (
    <div class="group after asides">
      {list.map(x => (
        <div class="line out">
          <div class="line-main">
            <span class="num" aria-hidden="true">
              {x.n ?? '–'}
            </span>
            <span class="rt">
              <b>{nb(x.title)}</b>
              <small>{nb([x.name, x.grade].filter(Boolean).join(', '))}</small>
              <small class="twin">
                Not calculated. {x.why}
                {x.before.length > 0 && nb(` Before: ${[...x.before, x.day.assumes].filter(Boolean).join(', ')}.`)}
                {x.day.why && x.kept && nb(` ${x.day.why} ${x.day.hide}`)}
              </small>
              {x.ask && (
                <button type="button" class="link" onClick={() => openWaiting('review')}>
                  Say which line it is
                </button>
              )}
            </span>
          </div>
          <button type="button" class="add danger" aria-label={'Remove ' + x.title} onClick={() => dropLine(x.uid)}>
            <Trash2 size={18} />
          </button>
        </div>
      ))}
    </div>
  ) : null;
}
