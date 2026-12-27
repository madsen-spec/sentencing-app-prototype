import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Plus, Check, ChevronDown, Search, Trash2 } from 'lucide-preact';
import {
  useStore,
  useHeld,
  set,
  addCharge,
  askScore,
  useOwnScore,
  setOwnWhy,
  patchCharge,
  removeCharge,
  toast,
  whatIs,
  answerFacts,
  viewOf,
  state as live,
} from '../store.js';
import {
  charge as view,
  onItsPage,
  byArea,
  forClient,
  notesOnPage,
  siblings,
  sourceText,
  nameOf,
  gradeText,
  scoreKind,
  tidyDesc,
  blankFactsOf,
  datedText,
  factsFor,
  questionsOf,
  asksOf,
  listOf,
  scoreNote,
  bareNote,
  pogText,
  aboutOf,
  altsOf,
  altName,
  altText,
  floorsBeside,
  leftOutOf,
  urgentFor,
  isDuiLine,
  outside,
  provisional,
  rangeLine,
  specOf,
  wordsOf,
  basisOf,
  outAsked,
  whyOwn,
  nb,
} from '../model.js';
import {
  Dots,
  PrsStrip,
  Scale,
  ConsequenceRow,
  AggMit,
  Notes,
  Bar,
  Checks,
  Row,
  RangeCap,
  RangeNotes,
  OtherRanges,
  KeyNotes,
  Cite,
  LeftOut,
  Stamp,
} from '../ui.jsx';
import { Aloud, Figures, within } from '../figures.jsx';
import { chargeChecks } from '../paper.js';
import { headOf, sayAnswer, sayScore } from '../spoken.js';
import { answerOf, entered, moved } from '../changed.js';
import { tell, useResult } from '../voice.jsx';
import { figureSources } from '../../engine/notes.mjs';
import { idOf } from '../../engine/unlisted.mjs';
import { notice } from '../approval.js';
import { isClosed, lacksLaw } from '../currency.js';
import { readAs } from '../misfit.js';
import { holds } from '../narrow.js';
import { idsOf } from '../counts.js';
import { NOT_ADDED } from '../ended.js';
import { COUNT, EARLIER, OWN_WHY } from '../questions.js';
import { Facts, useStill } from './Facts.jsx';
import { HistorySheet, LawFacts, ReviewHistory } from './Answers.jsx';
import { DoFirst, useMinute } from './DoFirst.jsx';
import { Filed, Readings } from './Readings.jsx';
import { AreaSheet } from './AreaSheet.jsx';
import { PrsHelper } from './Guide.jsx';
import { AddScore } from './Score.jsx';
import { takeOut } from './Rows.jsx';
import { bring, goTo, thud } from '../platform.js';
import { longest, tight, useTall } from '../room.js';

/* The parts of a long page, one tap below the answer. Each is named by what a reader looks for, and stands here only if the page has it. */
const PARTS = [
  ['Change facts', '.score-facts h2, .law-facts h2'],
  ['Consequences', '[data-part=person] h2, [data-part=convicted] h2'],
  ['Sources', '[data-part=sources] h2'],
];
function Jumps({ has }) {
  return (
    <nav class="jumps" aria-label="On this page">
      {PARTS.filter((_, i) => has[i]).map(([name, at]) => (
        <button type="button" class="chip" onClick={e => goTo(e.currentTarget.closest('.detail').querySelector(at))}>
          {name}
        </button>
      ))}
    </nav>
  );
}
/* Why this charge has a score of its own. Leaving a conviction out of a score needs a reason [A05]. The list holds the question about this score that belongs to the charge (prior.mjs), and picking it answers that question. */
function OwnWhy({ v }) {
  const c = v.charge,
    why = whyOwn(v),
    asked = outAsked(v);
  if (c.ownBy === 'worked')
    return <p class="foot">Worked out from the convictions entered, without the earlier DUI convictions.</p>;
  return (
    <label class="basis tall">
      <span>Why this charge has its own score</span>
      <select
        data-id="own-why"
        value={why ? why.id : ''}
        onChange={e => setOwnWhy(c.uid, e.currentTarget.value, asked)}
      >
        <option value="">No reason entered</option>
        {OWN_WHY.filter(r => !r.of || r.of === asked).map(r => (
          <option value={r.id}>{r.label}</option>
        ))}
      </select>
    </label>
  );
}
/* What the last edit changed, kept in view beside the page it was made on: the answer that was given, the old figure and the new one. */
function Changed({ text, list, onUndo }) {
  /* What takes the focus is brought into view below this line too (scroll-padding in styles.css). */
  const box = useTall('--told');
  /* In large type on a phone the line would cover the answer that it speaks of. There it holds the one figure that moved, and its name keeps the rest. */
  const few = tight(),
    shown = few ? [list.find(t => /→.*(day|month|year)/.test(t)) || list[0]] : list;
  return (
    <div class="changed" ref={box} role="group" aria-label={'What the last answer changed' + (few ? '. ' + text : '')}>
      <Dots
        as="p"
        list={[
          !few && <b>{nb(text)}</b>,
          ...shown.map(t => (
            <span role="img" aria-label={t.replace(/(\d)–(?=\d)/g, '$1 to ').replace(' → ', ', now ')}>
              {nb(t)}
            </span>
          )),
        ]}
      />
      <button type="button" class="link" onClick={onUndo}>
        Undo
      </button>
    </div>
  );
}
/* On a wide screen a charge stays open beside the search field, and so it can stand beside a list that it is not in. This line then says so, and the button that adds it names the charge and the side, because the heading of the page can be out of view. adds: the words of that button, or nothing for a charge that is in the case already. */
function Astray({ q, adds, where, onAdd }) {
  const box = useTall('--astray');
  return (
    <div class="astray" ref={box} role="group" aria-label="Not in this list">
      {!(adds && tight()) && (
        <p>
          <b>“{q}” does not list this charge.</b> {nb(where)}
        </p>
      )}
      {adds && (
        <button type="button" class="btn" onClick={onAdd}>
          <Plus size={18} aria-hidden="true" /> {nb(adds)}
        </button>
      )}
    </div>
  );
}
/* All that the figures of a page rest on. The line is about one answer, so it goes as soon as anything else has moved: a score, a day, an earlier conviction, the line itself, or an edit in another window. */
const groundOf = ({ current: c, open: o }) =>
  JSON.stringify([c.id, c.prs, c.charges, c.offer, c.dates, c.history, o.uid || o]);
const Nothing = () => null,
  toTop = () =>
    (document.querySelector('.pane.main') || document.scrollingElement).scrollTo({ top: 0, behavior: 'instant' });
/* onSearch: a new search from here, where no search field stands beside the charge. */
export function Detail({ onBack, backLabel, onSearch, split }) {
  useMinute();
  const s = useStore(),
    o = s.open,
    [area, setArea] = useHeld('area', null),
    [min, setMin] = useHeld('floors', false),
    [history, setHistory] = useHeld('history', false),
    [scale, setScale] = useHeld('scale', false),
    [last, setLast] = useHeld('changed', null),
    pressed = useRef(),
    floors = useRef(),
    asked = s.query.trim(),
    /* The charge was opened from another search, and the list that stands here now does not have it. */
    astray = useMemo(() => {
      if (!o || s.tab !== 'charges' || !asked || o.q === asked) return false;
      const spec = o.uid ? listOf(s.current).find(c => c.uid === o.uid)?.spec : o.spec;
      return !!spec && !holds(asked, viewOf(asked), idOf(spec));
    }, [o, s.tab, asked, s.current]),
    answer = useRef(),
    still = useStill(answer),
    result = useResult('.detail');
  /* The notes open below the figures, so bring them into view when they would be under the tabs. */
  useEffect(() => {
    if (min) bring(floors.current);
  }, [min]);
  if (!o) return null;
  const cur = s.current,
    list = listOf(cur),
    mine = o.uid ? list.find(c => c.uid === o.uid) : null,
    offer = cur.side === 'offer' && cur.offer,
    others = list.length > 0,
    every = cur.charges.length + (cur.offer || []).length;
  if (o.uid && !mine) return null;
  /* Looking a charge up never changes the case. Until it is added it can be tried at any score. In a case with no score, the one tried last stays for the next charge and says where it came from. */
  const carried = !mine && !o.prs && cur.prs === null && !!s.tried,
    c = mine || {
      uid: 'look',
      spec: o.spec,
      facts: blankFactsOf(o.facts),
      own: o.prs ?? (carried ? s.tried : null),
    };
  /* The number that the charge has everywhere else. */
  const n = mine ? idsOf(list)[list.indexOf(mine)] : 1,
    alone = view(c, cur.prs, n, aboutOf(cur)),
    v = mine ? onItsPage(alone, cur) : alone,
    { row, range } = v,
    /* The law for this day is not in this app. Its notice, the day itself and the count are then all that is shown. A DUI line that the entered history contradicts loses only its figures. */
    shut = isClosed(v),
    bare = lacksLaw(v),
    Hero = shut ? Nothing : 'section',
    Rules = bare ? Nothing : 'section',
    e = row.entry,
    own = !!mine && mine.own !== null,
    longer = altsOf(v.solo, 'maximum');
  const setFacts = f => {
    pressed.current = document.activeElement;
    let undo = () => set({ open: { ...live.open, facts: o.facts } });
    if (mine) undo = answerFacts(mine.uid, f);
    else set({ open: { ...o, facts: { ...o.facts, ...f } } });
    setLast({ text: entered(v, f), was: answerOf(v), ground: groundOf(live), undo });
  };
  const undoLast = () => {
    /* The line above goes, and the answer it spoke of stays where it stands. */
    if (pressed.current?.isConnected) still(pressed.current);
    setLast(null);
    last.undo();
    /* The button is gone, so the focus goes back to the answer that was changed. */
    const a = pressed.current;
    (a?.isConnected && a !== document.body ? a : document.querySelector('.detail h1'))?.focus({ preventScroll: true });
    tell('Undone');
  };
  /* ask = { to, counts, duiTo, basis }. On a charge that is only looked up, a score is a trial and stays in this view. */
  const pickPrs = ask => {
    const p = ask.duiTo !== null && ask.duiTo !== undefined && isDuiLine(c) ? ask.duiTo : ask.to;
    if (!mine) set({ open: { ...o, prs: p }, ...(cur.prs === null && { tried: p }) });
    else if (own) useOwnScore(mine.uid, p, p === ask.to ? '' : 'outDui');
    else askScore({ ...ask, uid: mine.uid });
  };
  const add = () => {
    const score = cur.prs;
    /* The case has no score, and this charge was looked at with one: that score is only used if someone says so. */
    if (score === null && v.prs !== null) return setArea({ adding: true });
    thud();
    const uid = addCharge(c.spec, c.facts, { say: words => tell(words) });
    set({ open: { uid, added: true, q: o.q } });
    if (v.prs !== score) toast(`Added at the case score of ${score}. The ${v.prs} you tried was not kept.`);
  };
  const found = v.consequences,
    areas = byArea(found, cur.profile),
    mineRows = forClient(found, cur.profile),
    /* A change in the law that leaves a figure open stands above the figures. */
    { top, marks, keys, rest } = notesOnPage(v),
    notes = shut ? [] : rest,
    sibs = bare && row.none.state === 'outside' ? [] : siblings(row),
    note = scoreNote(v),
    from = shut ? [] : figureSources(row, v.info),
    /* They stand under the ordinary figures, because it is those that they speak of, and before what another fact would bring. */
    checks = chargeChecks(cur, v, !!mine);
  const swap = id => {
    if (mine)
      patchCharge(mine.uid, x => {
        x.spec = specOf(id);
        x.facts = blankFactsOf();
        delete x.filed;
      });
    else set({ open: { spec: specOf(id), facts: {} } });
  };
  /* The same count worked out for the line that fits the entered history. */
  const useLine = id => {
    if (mine) patchCharge(mine.uid, x => readAs(x, id));
    else set({ open: { ...o, spec: specOf(id) } });
    toTop();
  };
  const scored = !!v.strip,
    head = mine && headOf(v, cur),
    needs = e && !scored;
  const [t, d] = v.title,
    said = sayAnswer(v),
    addable = !mine && (scored || !e || outside(v) || shut),
    /* “§ 3802(c) DUI”, and the side it would go to. */
    who = `${e ? e.cite.replace(/^\d+ (?:Pa\.C\.S\.|P\.S\.) /, '') : nameOf(row)} ${t}`,
    to = offer ? 'the offer' : 'As charged';
  /* A charge that was just added is still the one that was looked at. */
  result(
    o.added ? null : whatIs(o),
    [mine ? sayScore(v, list.length > 1) : v.strip && v.prs !== null && 'Prior record score ' + v.prs, said]
      .filter(Boolean)
      .join('. '),
    v.prs + said,
  );
  return (
    <article class="detail" key={whatIs(o)}>
      <Bar
        onBack={onBack}
        backLabel={backLabel}
        title={e ? nb(e.cite.replace(/^\d+ (?:Pa\.C\.S\.|P\.S\.) /, '')) : nameOf(row)}
        under={
          <>
            {astray && (
              <Astray
                q={asked}
                adds={addable && `Add ${who} to ${to}`}
                where={mine ? `It is charge ${n} of your case.` : 'It is open from an earlier search.'}
                onAdd={add}
              />
            )}
            {last && last.ground === groundOf(s) && (
              <Changed text={last.text} list={moved(last.was, answerOf(v))} onUndo={undoLast} />
            )}
          </>
        }
      >
        {onSearch && (
          <button type="button" class="again" aria-label="New search" onClick={onSearch}>
            <Search size={17} strokeWidth={2.4} aria-hidden="true" />
            <span>New search</span>
          </button>
        )}
        {mine ? (
          <span class="act done" tabIndex={-1}>
            <Check size={18} aria-hidden="true" /> {offer ? 'In offer' : 'In case'}
          </span>
        ) : (
          addable &&
          !astray && (
            <button type="button" class="act" onClick={add}>
              <Plus size={18} aria-hidden="true" /> {offer ? 'Add to offer' : 'Add to case'}
            </button>
          )
        )}
      </Bar>
      <header class="charge-head">
        <Dots as="p" class="where" list={[nb(nameOf(row)), ...(head ? head.seen.map(t => t && nb(t)) : [])]} />
        <h1 tabIndex={-1} style={longest(t)} aria-label={head ? head.said : undefined}>
          {t}
        </h1>
        {d && <p class="desc">{d}</p>}
      </header>
      {mine && NOT_ADDED[v.outcome] && <p class="notice">{nb(NOT_ADDED[v.outcome])}</p>}
      <Filed v={v} onUse={useLine} />
      {top.map(a => (
        <p class="notice stop">
          {nb(a.text)} <Cite cite={a.cite} /> <ReviewHistory n={a} open={() => setHistory(true)} />
        </p>
      ))}
      {marks.map(n => (
        <p class="notice">
          {nb(n.text)} <Cite cite={n.cite} url={n.url} />
        </p>
      ))}

      <Readings v={v} onUse={useLine} onFix={() => setHistory(true)} />
      <Hero class={'hero' + (scale ? ' scaled' : '')} aria-label="Sentence">
        {/* The answer first. Under it stand what it was worked out from, the five scores to compare, and then what explains it. */}
        {range ? (
          <div class="range" ref={answer}>
            <RangeCap v={v} />
            <p class="big">
              <strong class={range.small || range.big.length > 7 ? 'small' : ''} aria-hidden="true">
                {range.big}
              </strong>{' '}
              <span aria-hidden="true">{range.unit}</span>
              <Aloud range={range} />
            </p>
            {range.sub && (
              <p class="sub" aria-hidden={within(range) ? 'true' : undefined}>
                {nb(range.sub)}
              </p>
            )}
            <Stamp />
            <Figures v={v} />
            <Checks list={checks} />
            <OtherRanges v={v} />
          </div>
        ) : scored ? (
          <p class="ask">Choose a prior record score to see the guideline range.</p>
        ) : needs ? (
          <p class="ask">
            {outside(v) || row.none
              ? nb(rangeLine(v)) + '.' + (row.none || e.lost ? '' : ' Keep the count for its figures and consequences.')
              : scoreKind(e.id !== undefined ? { ogs: e.ogs } : e) === 'inchoateRule'
              ? 'Search for the crime that was attempted, solicited or agreed on, then turn on “Attempt, solicitation or conspiracy.”'
              : 'This score depends on another offense. Choose that offense’s score below.'}
          </p>
        ) : null}
        {!range && <Stamp />}
        {!range && !shut && <Checks list={checks} />}
        <Jumps
          has={[
            (!bare && factsFor(row).length + questionsOf(row).length > 0) ||
              asksOf(v).some(a => COUNT[a] || EARLIER[a]),
            e && mineRows.length + (bare ? 0 : areas.length) > 0,
            from.length > 0,
          ]}
        />
        <dl class="facts">
          <div>
            <dt>Grade</dt>
            <dd>{gradeText(row.grade) || '–'}</dd>
          </div>
          <div>
            <dt>Gravity score</dt>
            <dd>
              {row.ogs.length > 3 ? '–' : row.ogs || '–'}
              {provisional(v) && <small> (provisional)</small>}
              {e && !row.none && row.ogs !== e.ogs && e.ogs.length < 4 && <small> (was {e.ogs})</small>}
            </dd>
          </div>
          {scored && (
            <div>
              <dt>Prior record score</dt>
              <dd>
                {v.prs ?? 'Not chosen'}
                {mine && v.prs !== null && (own ? ', for this charge only' : `, ${basisOf(cur)}`)}
              </dd>
            </div>
          )}
          {e && e.pog && !row.none && (
            <div>
              <dt>Prior offense group</dt>
              <dd>{pogText(e.pog)}</dd>
            </div>
          )}
        </dl>
        {scored && (
          <>
            <div class="hero-prs">
              <h2>Prior record score</h2>
              <button type="button" class="link" onClick={() => setArea({ score: true })}>
                Work it out
              </button>
            </div>
            <PrsStrip
              strip={v.strip}
              value={v.prs}
              onChange={(p, el) => {
                still(el);
                pickPrs({ to: p });
              }}
            />
            {own ? (
              <>
                <p class="foot">
                  This changes the score for this charge only. The other charges keep their scores, and the totals
                  follow.{' '}
                  <button type="button" class="link" onClick={() => useOwnScore(mine.uid, null)}>
                    Use the case score
                  </button>
                </p>
                {cur.prs !== null && mine.own !== cur.prs && <OwnWhy v={v} />}
              </>
            ) : mine && every > 1 ? (
              <p class="foot">
                The case score, shared by {every} charges{cur.offer ? ' on both sides' : ''}.{' '}
                <button type="button" class="link" onClick={() => useOwnScore(mine.uid, cur.prs || '0')}>
                  Score separately
                </button>
              </p>
            ) : !mine && others && cur.prs !== null && v.prs !== cur.prs ? (
              <p class="foot">This view only. The case score stays at {cur.prs}.</p>
            ) : carried ? (
              <p class="foot warn">Score {s.tried} is from the last charge you looked up. Check it for this one.</p>
            ) : null}
            {note && (
              <p class="foot warn">
                {nb(note.text)} <Cite cite={note.cite} url={note.url} />
              </p>
            )}
          </>
        )}
        <RangeNotes v={v} />
        <KeyNotes list={keys} />
        <AggMit v={v} />
        <Scale v={v} open={scale} onFlip={() => setScale(!scale)} />
        <dl class="stats">
          <div>
            <dt>{longer.length ? 'Ordinary maximum' : 'Maximum'}</dt>
            <dd>
              {v.maxFull}
              {longer.map(a => (
                <small>{nb(`${altName(a)}: ${altText(a)}`)}</small>
              ))}
            </dd>
          </div>
          <div>
            <dt>{altsOf(v.solo, 'fine').length ? 'Ordinary fine' : 'Fine'}</dt>
            <dd>
              {v.fine}
              {altsOf(v.solo, 'fine').map(a => (
                <small>{nb(`${altName(a)}: ${altText(a)}`)}</small>
              ))}
            </dd>
          </div>
          <div class={v.min.tone}>
            <dt>Mandatory minimum</dt>
            <dd>
              {v.min.notes.length ? (
                <button type="button" class="more" aria-expanded={min} onClick={() => setMin(!min)}>
                  {nb(v.min.text)}
                  <ChevronDown size={16} aria-hidden="true" />
                </button>
              ) : (
                nb(v.min.text)
              )}
              {floorsBeside(v.solo).map(a => (
                <small>{nb(`${altName(a)}: ${altText(a)}`)}</small>
              ))}
              {v.min.caution && <small>{nb(v.min.caution)}</small>}
            </dd>
          </div>
        </dl>
        {min && v.min.notes.length > 0 && (
          <div class="floors" ref={floors}>
            <Notes list={v.min.notes} />
          </div>
        )}
        {v.gap && (
          <p class="foot">
            {nb(v.gap.text)} <Cite cite={v.gap.cite} url={v.gap.url} />
          </p>
        )}
      </Hero>

      {/* On a tablet the case beside this page already shows it. */}
      {e && !(split && s.tab === 'case') && <DoFirst id="first-charge" v={urgentFor(cur, c, found)} brief />}
      {!bare && <Facts v={v} onChange={setFacts} />}
      <LawFacts v={v} onChange={setFacts} mine={!!mine} />

      {e ? (
        <>
          {mineRows.length > 0 && (
            <section data-part="person">
              <h2>For this defendant</h2>
              <div class="group">
                {mineRows.map(a => (
                  <ConsequenceRow a={a} onOpen={() => setArea(a)} />
                ))}
              </div>
            </section>
          )}
          <Rules data-part="convicted">
            <h2>If convicted</h2>
            <div class="group">
              {areas.map(a => (
                <ConsequenceRow a={a} onOpen={() => setArea(a)} />
              ))}
            </div>
            <p class="foot out">{notice()} No list of consequences is complete.</p>
          </Rules>
        </>
      ) : (
        <p class="notice">{bareNote({ bare: [1], views: [v] })}</p>
      )}
      <LeftOut list={leftOutOf([v])} />

      {notes.length > 0 && (
        <section>
          <h2>Notes on this line</h2>
          <div class="group pad">
            <Notes list={notes} />
          </div>
        </section>
      )}
      {sibs.length > 1 && <Lines list={sibs} now={e.id} onPick={swap} cite={nb(e.cite)} />}
      {from.length > 0 && (
        <section data-part="sources">
          <h2>Statutes behind the figures</h2>
          <div class="group pad cites">
            {from.map(k => (
              <Cite cite={k.cite} url={k.url} />
            ))}
          </div>
        </section>
      )}
      {e && (
        <p class="source">
          {sourceText(e)}.{!e.own && ` Printed there as “${e.desc}.”`}
        </p>
      )}
      {mine && (
        <section>
          <h2>{offer ? 'In the offer' : 'In this case'}</h2>
          <div class="group pad">
            <label class="switch-row">
              <span>
                <b>Count number</b>
                <small>The original count on the charging document, for example 3. Optional.</small>
              </span>
              <input
                class="count-no"
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={mine.count || ''}
                aria-label="Count number"
                onInput={x => {
                  const k = x.currentTarget.value.trim();
                  patchCharge(mine.uid, q => {
                    q.count = k;
                  });
                }}
              />
            </label>
          </div>
          {/* On Case the row keeps the place of the charge and holds the Undo (Rows.jsx). */}
          <button
            type="button"
            class="btn quiet full danger"
            data-id={s.tab === 'case' ? 'undo-' + mine.uid : undefined}
            onClick={() => (s.tab === 'case' ? takeOut : removeCharge)(mine.uid)}
          >
            <Trash2 size={18} aria-hidden="true" /> {offer ? 'Remove from the offer' : 'Remove from the case'}
          </button>
        </section>
      )}
      {history ? (
        <HistorySheet onClose={() => setHistory(false)} />
      ) : area && area.score ? (
        <PrsHelper onUse={pickPrs} onClose={() => setArea(null)} />
      ) : area && area.adding ? (
        <AddScore
          spec={c.spec}
          facts={c.facts}
          prs={v.prs}
          name={who + (d ? ', ' + d : '')}
          to={to}
          q={o.q}
          onClose={() => setArea(null)}
        />
      ) : (
        area && (
          <AreaSheet
            a={area}
            boards={cur.profile.licensed ? cur.profile.boards : []}
            title={[t, d].filter(Boolean).join(': ')}
            onClose={() => setArea(null)}
          />
        )
      )}
    </article>
  );
}
function Lines({ list, now, onPick, cite }) {
  const [open, setOpen] = useState(false);
  return (
    <section>
      <h2>Other lines for {cite}</h2>
      <div class="group">
        {(open ? list : list.filter(x => x.id !== now).slice(0, 3)).map(x => (
          <Row
            label={tidyDesc(wordsOf(x))}
            detail={[gradeText(x.cls), datedText(x)].filter(Boolean).join(' · ')}
            right={
              x.id === now ? (
                <Check size={18} aria-label="Chosen" />
              ) : (
                <span class="ogs">
                  <b>{x.ogs.length > 3 ? '–' : x.ogs || '–'}</b>
                  <small>OGS</small>
                </span>
              )
            }
            onClick={
              x.id === now
                ? null
                : () => {
                    onPick(x.id);
                    toTop();
                  }
            }
            chevron={false}
          />
        ))}
        {!open && list.length > 4 && (
          <button type="button" class="row showall" onClick={() => setOpen(true)}>
            Show all {list.length}
          </button>
        )}
      </div>
    </section>
  );
}
