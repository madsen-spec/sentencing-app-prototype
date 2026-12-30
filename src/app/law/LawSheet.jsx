/* What has to be proved, and the full text of the statute. One row on the page of a charge opens this window, so nobody who does not ask for it sees more than that row. Inside it, a citation leads to the words it rests on, and a word that the Code defines opens under its own name. */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { flushSync } from 'preact/compat';
import { ChevronLeft } from 'lucide-preact';
import { nb } from '../model.js';
import { longDate, smart } from '../data.js';
import { endsOf } from '../../engine/index.mjs';
import { Cite, Fold, Segmented, Sheet } from '../ui.jsx';
import {
  KINDS,
  breakdownOf,
  defines,
  gradeOf,
  inside,
  isGone,
  nearest,
  outside,
  passage,
  placeFor,
  placeOf,
  shortName,
  spell,
  struck,
} from './law.mjs';
import { lawOf } from './load.js';

const said = t => nb(smart(t)),
  low = t => t.replace(/^[A-Z](?=[a-z]*(?:[ ,:]|$))/, x => x.toLowerCase()),
  titleOf = key => key.split(':')[0];

/* A citation inside this window. It opens the statute at those words. */
const Pin = ({ at, quote, here, laws, onGo }) => {
  const to = placeOf(at, here.key),
    law = to && laws[to.key];
  if (!law || (to.key === here.key && !to.path.length)) return null;
  const name = to.key === here.key ? spell(to.path) : shortName(law, to.path);
  return (
    <button
      type="button"
      class="link pin"
      aria-label={`Read ${name} in the statute`}
      onClick={() => onGo({ ...to, quote }, 'statute')}
    >
      {nb(name)}
    </button>
  );
};
const Line = ({ x, lead, small, ...pin }) => (
  <li>
    <p>
      {lead && <b>{lead} </b>}
      {said(x.text)}
      {!x.either && ' '}
      {!x.either && <Pin at={x.at} quote={x.quote} {...pin} />}
    </p>
    {x.either && (
      <ul class="either">
        {x.either.map((t, i) => (
          <li>
            {i > 0 && <i>or </i>}
            {said(i > 0 ? low(t) : t)} {i === x.either.length - 1 && <Pin at={x.at} quote={x.quote} {...pin} />}
          </li>
        ))}
      </ul>
    )}
    {small && <small>{small}</small>}
  </li>
);
const GRADE = {
  S: 'Summary offense',
  F: 'Felony',
  M: 'Misdemeanor',
  'Murder-1': 'Murder of the first degree',
  'Murder-2': 'Murder of the second degree',
};
/* What a court has struck, in the words of the official notes. */
const Struck = ({ law, path }) =>
  struck(law, path).map(t => (
    <p class="notice">
      {said(t)} <small>From the official notes to this section</small>
    </p>
  ));
/* Which day's law stands below, where it is not simply the law of today. */
const Dated = ({ law, gone, old, ended }) => {
  const was = old && law.earlier;
  if (was)
    return (
      <p class="notice">
        <Cite cite={was.law} url={was.url} /> {gone ? 'took these words out of the law on' : 'changed these words on'}{' '}
        {longDate(was.until)}. They stand here as they were, for an offense that came before that day.
      </p>
    );
  return ended ? (
    <p class="notice">
      {nb(
        `This charge is for offenses through ${ended.through}. Below is the law as it reads today. ${ended.cite} changed it.`,
      )}
    </p>
  ) : gone ? (
    <p class="notice">These words are no longer in the law.</p>
  ) : null;
};
/* A word that the Code defines, closed until somebody asks. */
function Word({ w, here, laws, earlier, ...row }) {
  const to = placeOf(w.at, here.key),
    law = laws[to.key];
  if (!law) return null;
  const now = defines(law, w.word, to.path),
    paras = (earlier && law.earlier && defines({ paras: law.earlier.paras }, w.word, to.path)) || now;
  return (
    <Fold label={`“${w.word}”`} sub={nb(law.cite)} level="h4" {...row}>
      <Struck law={law} path={to.path} />
      <div class="group pad statute">
        <Paras list={paras.length ? paras : now} path={[]} />
      </div>
      {outside(to.key, here.key) && (
        <p class="foot">{nb('Section 2301 is written for chapters 23 to 32 of Title 18.')}</p>
      )}
    </Fold>
  );
}
/* Without a state of mind in the statute, § 302(c) fills the gap, and § 305 says where it does not. partly: what the statute names none for. */
const Silent = ({ partly, summary, onGo }) => (
  <p class="foot">
    {partly ? said(`For ${partly} the statute names no state of mind.`) : 'The statute names no state of mind.'}{' '}
    {summary ? (
      <>
        For a summary offense{' '}
        <button type="button" class="link" onClick={() => onGo({ key: '18:305', path: ['a', '1'] }, 'statute')}>
          {nb('18 Pa.C.S. § 305(a)(1)')}
        </button>{' '}
        asks for none, unless the definition of the offense includes one or the court decides that asking for one fits
        effective enforcement.
      </>
    ) : (
      <>
        <button type="button" class="link" onClick={() => onGo({ key: '18:302', path: ['c'] }, 'statute')}>
          {nb('18 Pa.C.S. § 302(c)')}
        </button>{' '}
        would then ask for intent, knowledge or recklessness, unless{' '}
        <button type="button" class="link" onClick={() => onGo({ key: '18:305', path: [] }, 'statute')}>
          {nb('§ 305')}
        </button>{' '}
        makes liability absolute.
      </>
    )}{' '}
    Check the decisions on this offense.
  </p>
);
function Elements({ part, place, entry, laws, started, ended, rows, onGo }) {
  if (!part) return <p class="ask">This section defines no offense of its own. Its text is under “Full statute.”</p>;
  const { elements, about = [], silent, partly, strict, grades = [], except = [], words = [], notes = [] } = part,
    pin = { here: place, laws, onGo },
    law = laws[place.key],
    cls = entry && gradeOf(entry.cls),
    fits = grades.filter(g => g.grade === cls),
    /* The ones that the charge is listed under stand here where the statute has many grades, and the others wait behind a row. More than three that fit wait there too, because the grade alone does not tell them apart. */
    many = fits.length > 3,
    shown = many ? [] : fits.length && grades.length > 3 ? fits : grades,
    several = new Set(grades.map(g => g.grade)).size > 1,
    today = !ended || !!part.earlier,
    court = struck(law, place.path),
    grade = x => (
      <Line
        x={x}
        lead={x.grade !== 'none' && (GRADE[x.grade] || x.grade) + ':'}
        small={
          several &&
          today &&
          x.grade === cls &&
          (fits.length === 1 ? 'The grade of this charge' : !many && 'One way to the grade of this charge')
        }
        {...pin}
      />
    ),
    line = x => <Line x={x} {...pin} />,
    ruling = n => (
      <li>
        {said(n.text || n)}{' '}
        {n.url ? <Cite cite={n.cite} url={n.url} /> : <small>From the official notes to this section</small>}
      </li>
    ),
    /* Two decisions stand under the elements, and a longer list waits behind a row. */
    rulings = [...court, ...notes],
    first = rulings.length > 3 ? rulings.slice(0, 2) : rulings,
    rest = rulings.slice(first.length),
    unlike = cls && today && !fits.length && (
      <p class="foot">
        {said(
          `This charge is listed as ${
            cls === 'S' ? 'a summary offense' : GRADE[cls] ? low(GRADE[cls]) : cls
          }. The statute as it reads today does not show that grade for it. Check it before you rely on it.`,
        )}
      </p>
    ),
    jury = grades.length > 1 && grades.some(g => g.grade !== 'none') && (
      <p class="foot">
        A fact that raises the maximum has to be proved to a jury like an element, except for a prior conviction.{' '}
        <Cite
          cite="Apprendi v. New Jersey, 530 U.S. 466, 490 (2000)"
          url="https://www.law.cornell.edu/supremecourt/text/530/466"
        />
      </p>
    ),
    one = grades.length === 1 && grades[0].grade !== 'none' && /^Every violation/.test(grades[0].text) && grades[0],
    more = [
      [many ? 'What sets the grade' : 'Other grades', grades.filter(g => !shown.includes(g)), grade, many && jury],
      ['Exceptions and defenses', except, line],
      ['Rules on proof', about, line],
    ].filter(([, list]) => list.length);
  return (
    <>
      {part.earlier || ended ? (
        <Dated law={law} gone={isGone(law, place.path)} old={part.earlier} ended={ended} />
      ) : null}
      {started && (
        <div class="notice">
          <p>This count is an attempt, a solicitation or a conspiracy. That has elements of its own:</p>
          <p class="ways">
            {[
              ['18:901', 'Attempt'],
              ['18:902', 'Solicitation'],
              ['18:903', 'Conspiracy'],
            ].map(([key, name]) => (
              <button type="button" class="link" onClick={() => onGo({ key, path: [] }, 'elements')}>
                {name}
              </button>
            ))}
          </p>
          <p>Below are the elements of the offense behind it.</p>
        </div>
      )}
      <h3>The Commonwealth has to prove</h3>
      <ol class="elements group pad">
        {elements.map(x => (
          <Line x={x} small={x.kind === 'mind' && KINDS.mind} {...pin} />
        ))}
      </ol>
      {strict ? (
        <p class="foot">
          {said(strict.text)} <Pin at={strict.at} quote={strict.quote} {...pin} />
        </p>
      ) : (
        (silent || partly) && (
          <Silent
            partly={partly}
            summary={entry ? cls === 'S' : grades.length > 0 && grades.every(g => g.grade === 'S')}
            onGo={onGo}
          />
        )
      )}
      {one && (
        <p class="foot">
          <b>Grade: {GRADE[one.grade] ? low(GRADE[one.grade]) : one.grade}.</b> {said(one.text)}{' '}
          <Pin at={one.at} quote={one.quote} {...pin} />
        </p>
      )}
      {one && unlike}
      {first.length > 0 && (
        <>
          <h3>What the courts have said</h3>
          <ul class="notes group pad">{first.map(ruling)}</ul>
          {rest.length > 0 && (
            <div class="folds">
              <section class="subject">
                <Fold
                  label="More decisions"
                  level="h4"
                  right={<span class="tally">{rest.length}</span>}
                  {...rows('More decisions')}
                >
                  <ul class="notes group pad">{rest.map(ruling)}</ul>
                </Fold>
              </section>
            </div>
          )}
        </>
      )}
      {!one && shown.length > 0 && (
        <>
          <h3>What sets the grade</h3>
          <ul class="elements group pad">{shown.map(grade)}</ul>
          {unlike}
          {jury}
        </>
      )}
      {more.length > 0 && (
        <>
          <h3>More from the statute</h3>
          <div class="folds">
            {more.map(([label, list, draw, after]) => (
              <section class="subject" key={label}>
                <Fold label={label} level="h4" right={<span class="tally">{list.length}</span>} {...rows(label)}>
                  <ul class="elements group pad">{list.map(draw)}</ul>
                  {after}
                </Fold>
              </section>
            ))}
          </div>
        </>
      )}
      {words.length > 0 && (
        <>
          <h3>Words the Code defines</h3>
          <div class="folds">
            {words.map(w => (
              <section class="subject" key={w.word + w.at}>
                <Word w={w} here={place} laws={laws} earlier={part.earlier} {...rows(w.word + w.at)} />
              </section>
            ))}
          </div>
        </>
      )}
      <p class="foot">
        Draft breakdown, not approved by an attorney. The text of the statute controls, and court decisions can add to
        it or narrow it.
      </p>
    </>
  );
}
/* How far a paragraph is set in: as far as the first of its own letters, “(2)” in “(2)(i)”. */
const deepOf = p =>
  Math.max(0, p.at.length - ((/^(?:\([^()\s]+\)\s*)+/.exec(p.text) || [''])[0].match(/\(/g) || [1]).length);
/* The paragraphs as they are printed. The bold heading stays bold, and the subsection that was asked for has a line beside it. */
const Paras = ({ list, path, quote, mark }) => {
  const at = passage(list, path, quote),
    /* In a section of a few lines there is nothing to look for. */
    run = at && (path.length || list.length > 3) ? at : null;
  return list.map((p, i) => (
    <p
      ref={run && i === run.hit ? mark : undefined}
      tabIndex={run && i === run.hit && mark ? -1 : undefined}
      class={run && i >= run.from && i <= run.to ? 'charged' : undefined}
      style={{ '--deep': deepOf(p) }}
    >
      {p.head ? (
        <>
          <b>{nb(p.text.slice(0, p.head))}</b>
          {nb(p.text.slice(p.head))}
        </>
      ) : (
        nb(p.text)
      )}
    </p>
  ));
};
function Statute({ law, place, read, ended, earlier, asked }) {
  const mark = useRef(),
    [open, setOpen] = useState({});
  const gone = !!law && isGone(law, place.path),
    was = law && law.earlier,
    next = law && law.later,
    old = !!was && (gone || earlier) && was.paras.some(p => inside(p, place.path));
  /* The page moves to the words that were asked for, with the opening line of their subsection above them where both fit. */
  useLayoutEffect(() => {
    const p = mark.current,
      body = p && p.closest('.sheet-body');
    if (!body) return;
    const y = n => n.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop,
      /* In very large type only the way back stays in view (styles.css). */
      bar = [...body.querySelectorAll('.law-bar, .law-bar .away')].find(n => getComputedStyle(n).position === 'sticky'),
      over = bar ? bar.offsetHeight + 24 : 8,
      room = body.clientHeight - over;
    let from = p;
    for (let n = p; n && y(p) - y(n) < room / 2; n = n.previousElementSibling)
      if (+n.style.getPropertyValue('--deep') === 0) {
        from = n;
        break;
      }
    body.scrollTop = y(from) < room / 2 ? 0 : y(from) - over;
    /* A citation was pressed, and the button is gone, so the reader goes on at the words it led to. */
    if (asked) p.focus({ preventScroll: true });
  }, [law, spell(place.path), String(place.quote)]);
  if (!law) return <p class="ask">The text of this statute is not in this copy.</p>;
  const row = k => ({ open: !!open[k], onFlip: () => setOpen({ ...open, [k]: !open[k] }) }),
    text = (l, on) => (
      <div class="statute">
        <Paras
          list={l.paras}
          path={on ? nearest(l.paras, place.path) : []}
          quote={on ? place.quote : undefined}
          mark={on ? mark : undefined}
        />
      </div>
    ),
    /* An act that printed one subsection only says nothing about the others. */
    share = was && was.part ? placeOf(was.part, place.key).path : [],
    fits = share.every((l, i) => i >= place.path.length || place.path[i] === l);
  return (
    <>
      <Dated law={law} gone={gone} old={old} ended={ended} />
      {!old && <Struck law={law} path={place.path} />}
      {law.act && <p class="foot top">{law.act}</p>}
      <h3>{nb(old ? was.heading : law.heading)}</h3>
      {old ? text(was, true) : text(law, true)}
      <div class="folds">
        {old && law.paras.length > 0 && (
          <section class="subject">
            <Fold label="The text today" {...row('now')}>
              {text(law)}
            </Fold>
          </section>
        )}
        {was && !old && fits && (
          <section class="subject">
            <Fold label={`The text ${was.part ? `of ${was.part} ` : ''}before ${longDate(was.until)}`} {...row('was')}>
              {text(was)}
              <p class="foot">
                <Cite cite={was.law} url={was.url} />
              </p>
            </Fold>
          </section>
        )}
        {next && (
          <section class="subject">
            <Fold label={`The text from ${longDate(next.from)}`} {...row('next')}>
              {text(next)}
              <p class="foot">
                The General Assembly’s site already prints this text. <Cite cite={next.law} url={next.url} />
              </p>
            </Fold>
          </section>
        )}
        {law.history.length > 0 && (
          <section class="subject">
            <Fold label="Amendments and official notes" {...row('history')}>
              <div class="statute notes-of">
                {law.history.map(t => (
                  <p>{nb(t)}</p>
                ))}
              </div>
            </Fold>
          </section>
        )}
      </div>
      <p class="foot">
        Copied from the site of the General Assembly on {longDate(read)}. An offense that came before a change is judged
        by the text of its day. <Cite cite={law.cite} url={law.url} />
      </p>
    </>
  );
}
const pane = () => document.querySelector('.offense-law').closest('.sheet-body');
export function LawSheet({ entry, name, started, onClose }) {
  const home = placeFor(entry),
    ended = endsOf(entry),
    [data, setData] = useState(null),
    [failed, setFailed] = useState(0),
    [view, setView] = useState('elements'),
    /* Where a citation has led. Back goes to the charge. */
    [away, setAway] = useState(null),
    /* The words to show in the statute, where a citation inside the same section was pressed. */
    [spot, setSpot] = useState(null),
    /* The rows that were opened, by place, so that they are still open on the way back. */
    [open, setOpen] = useState({}),
    /* How far down the elements were, and which button led away from them. */
    left = useRef({ y: 0, n: -1 }),
    /* The button that was pressed. Safari gives it no focus. */
    hit = useRef(null),
    led = useRef(false),
    place = away || home,
    title = place && titleOf(place.key),
    has = t => !!data && data.has.has(t),
    part = data && breakdownOf(place, data.parts, !away && ended);
  const need = titles => {
    let on = true;
    const list = titles.filter(t => !has(t));
    if (list.length)
      Promise.all(list.map(lawOf)).then(
        l => {
          if (!on) return;
          setData(d => ({
            has: new Set([...(d ? d.has : []), ...list]),
            read: (d && d.read) || l[0].statutes.read,
            laws: Object.assign({}, d && d.laws, ...l.map(x => x.statutes)),
            parts: Object.assign({}, d && d.parts, ...l.map(x => x.elements)),
          }));
          setFailed(0);
        },
        () => on && setFailed(n => n + 1),
      );
    return () => (on = false);
  };
  /* Title 18 defines the words and the states of mind for the other titles too. */
  useEffect(() => (title ? need([...new Set([title, '18'])]) : undefined), [title]);
  /* Some words are defined in a third title, such as “Controlled substance” for driving under the influence. */
  useEffect(
    () => (part ? need([...new Set([...JSON.stringify(part).matchAll(/"at":"(\d+):/g)].map(m => m[1]))]) : undefined),
    [part],
  );
  const keep = () => {
      if (view !== 'elements' || away) return;
      const p = pane();
      left.current = { y: p.scrollTop, n: [...p.querySelectorAll('button')].indexOf(hit.current) };
    },
    /* Back in the elements, at the line that led away. */
    restore = focus => {
      const p = pane();
      p.scrollTop = left.current.y;
      const b = focus && p.querySelectorAll('button')[left.current.n];
      if (focus) (b || p).focus({ preventScroll: true });
      if (b) {
        const y = b.getBoundingClientRect(),
          box = p.getBoundingClientRect();
        if (y.top < box.top + 60 || y.bottom > box.bottom) b.scrollIntoView({ block: 'center' });
      }
    };
  const go = (to, v) => {
      keep();
      led.current = true;
      flushSync(() => {
        if (to.key === home.key) {
          setAway(null);
          setSpot(to);
        } else {
          setAway(to);
          setSpot(null);
        }
        setView(v);
      });
      if (v === 'elements' || !document.querySelector('.offense-law .charged')) {
        pane().scrollTop = 0;
        const h = document.querySelector('.offense-law .back-to');
        if (h) h.focus({ preventScroll: true });
      }
    },
    back = () => {
      flushSync(() => {
        setAway(null);
        setSpot(null);
        setView('elements');
      });
      restore(true);
    };
  /* The phone's own Back leads from a citation to the elements first, and closes the window after that. */
  useLayoutEffect(() => {
    if (!away && !spot) return;
    const outer = window.__closeSheet;
    window.__closeSheet = back;
    return () => {
      if (window.__closeSheet === back) window.__closeSheet = outer;
    };
  }, [away, spot]);
  const law = data && place && data.laws[place.key],
    at = view === 'statute' && spot ? spot : place,
    tabs = !away || !!part;
  return (
    <Sheet title={name} sub={nb(entry.cite.replace(/ Inchoate$/, ''))} onClose={onClose} wide>
      <div
        class="offense-law"
        data-led={away || spot ? '' : undefined}
        onClickCapture={e => (hit.current = e.target.closest('button'))}
      >
        <div class="law-bar">
          {away && (
            <div class="away">
              <button type="button" class="link back-to" onClick={back}>
                <ChevronLeft size={18} aria-hidden="true" />{' '}
                {nb('Back to ' + (data && data.laws[home.key] ? shortName(data.laws[home.key], home.path) : name))}
              </button>
              {law && <b>{nb(shortName(law))}</b>}
            </div>
          )}
          {tabs && (
            <Segmented
              label="What to show"
              value={view}
              options={[
                ['elements', 'Elements'],
                ['statute', 'Full statute'],
              ]}
              onChange={v => {
                if (v === view) return;
                keep();
                led.current = false;
                flushSync(() => {
                  setSpot(null);
                  setView(v);
                });
                if (v === 'elements') away ? (pane().scrollTop = 0) : restore();
                else if (!document.querySelector('.offense-law .charged')) pane().scrollTop = 0;
                if (document.activeElement === document.body) pane().focus({ preventScroll: true });
              }}
            />
          )}
        </div>
        {law && failed > 0 && (
          <p class="notice" role="alert">
            Some definitions and citations could not be loaded. Close this window and try again.
          </p>
        )}
        {!place ? (
          <p class="ask">This line names no single section, so its text is not in this copy.</p>
        ) : !law && failed ? (
          <p class="ask" role="alert">
            The text could not be loaded. Close this window and try again.
          </p>
        ) : !law && !has(title) ? (
          <p class="ask" role="status">
            Opening the statute
          </p>
        ) : view === 'elements' ? (
          <>
            {away && law && <h3 class="of">{nb(law.heading)}</h3>}
            {home.whole && !away && (
              <p class="foot top">
                {nb(
                  part && part.grades.some(g => g.grade === gradeOf(entry.cls))
                    ? `This line cites the whole act. The penalty that fits its grade is ${law.cite}${spell(
                        home.path,
                      )}.`
                    : `This line cites the whole act. Its general penalty is ${law.cite}${spell(home.path)}.`,
                )}
              </p>
            )}
            {home.order && !away && (
              <p class="foot top">
                {nb(`This charge is listed under § 6105(a)(1). Its own offense is in § 6105${spell(home.path)}.`)}
              </p>
            )}
            <Elements
              part={part}
              place={place}
              entry={away ? null : entry}
              laws={data.laws}
              ended={away ? null : ended}
              /* § 2502, § 2507 and § 2604 have a breakdown of the attempt, the solicitation and the conspiracy themselves. */
              started={
                !away && (started || home.started) && !(part && part.elements.some(x => /^18:90[123]/.test(x.at)))
              }
              rows={k => {
                const id = place.key + spell(place.path) + k;
                return { open: !!open[id], onFlip: () => setOpen({ ...open, [id]: !open[id] }) };
              }}
              onGo={go}
            />
          </>
        ) : (
          <Statute
            key={place.key}
            law={law}
            place={at}
            read={data.read}
            ended={away ? null : ended}
            earlier={!away && !!part && !!part.earlier}
            asked={led.current}
          />
        )}
      </div>
    </Sheet>
  );
}
