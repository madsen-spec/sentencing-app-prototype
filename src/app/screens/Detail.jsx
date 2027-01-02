import { useEffect, useMemo, useRef } from 'preact/hooks';
import { flushSync } from 'preact/compat';
import { Plus, Check, Search, Trash2 } from 'lucide-preact';
import {
  useStore,
  useHeld,
  useOpened,
  set,
  addCharge,
  askScore,
  useOwnScore,
  setOwnWhy,
  setSeen,
  patchCharge,
  removeCharge,
  toast,
  whatIs,
  answerFacts,
  openWaiting,
  viewOf,
  state as live,
} from '../store.js';
import {
  chargePage,
  byArea,
  forClient,
  notesOnPage,
  siblings,
  unansweredAt,
  unansweredText,
  sourceText,
  nameOf,
  gradeText,
  scoreKind,
  tidyDesc,
  blankFactsOf,
  datedText,
  listOf,
  gravity,
  scoreNote,
  scoresOfLine,
  scoresText,
  sourceOf,
  twoScores,
  bareNote,
  pogText,
  altsOf,
  assumes,
  cap,
  besideOrdinary,
  altName,
  altText,
  floorsBeside,
  leftOutOf,
  urgentFor,
  isDuiLine,
  scoreFor,
  outside,
  provisional,
  rangeAltName,
  rangeLine,
  specOf,
  wordsOf,
  basisOf,
  factsFor,
  outAsked,
  raisedOpen,
  seenOf,
  whyOwn,
  bySheet,
  findCharge,
  own as ownScore,
  nb,
  withAnswers,
  RANGES_USE,
  asksOf,
  lookedUp,
  openOnRange,
  questionsOf,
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
  Applied,
  RangeNotes,
  OtherRanges,
  KeyNotes,
  Cite,
  Fold,
  LeftOut,
  Listed,
  Stamp,
  StripNote,
} from '../ui.jsx';
import { Aloud, Assumes, Figures, within } from '../figures.jsx';
import { chargeChecks } from '../paper.js';
import { headOf, sayAnswer, sayScore } from '../spoken.js';
import { answerOf, entered, moved } from '../changed.js';
import { tell, useResult } from '../voice.jsx';
import { figureSources } from '../../engine/notes.mjs';
import { dayWords } from '../../engine/calendar.mjs';
import { inShort } from '../../engine/refusal.mjs';
import { idOf } from '../../engine/unlisted.mjs';
import { notice } from '../approval.js';
import { isClosed, isOdd, lacksLaw } from '../currency.js';
import { boardsOf, ofPerson, waitingFor, withoutOpen } from '../choice.js';
import { overReadings, readAs } from '../misfit.js';
import { holds } from '../narrow.js';
import { idsOf, paperOf } from '../counts.js';
import { notAdded } from '../ended.js';
import { COUNT, EARLIER, OWN_WHY, wordedFor } from '../questions.js';
import { Facts, toAnswer, useStill } from './Facts.jsx';
import { HistorySheet, LawFacts, ReviewHistory } from './Answers.jsx';
import { DoFirst, useMinute } from './DoFirst.jsx';
import { Filed, Readings } from './Readings.jsx';
import { AreaSheet } from './AreaSheet.jsx';
import { LawSheet } from '../law/LawSheet.jsx';
import { placeFor } from '../law/law.mjs';
import { PrsHelper, SeenMark } from './Guide.jsx';
import { AddScore, ScoreUndo, changeScore } from './Score.jsx';
import { Choose, OnPaper } from './Settle.jsx';
import { takeOut } from './Rows.jsx';
import { bring, goTo, marked, thud } from '../platform.js';
import { placeAgain } from '../toast.jsx';
import { longest, tight, useTall } from '../room.js';

const FromSheet = () => (
  <p class="foot">Worked out from the convictions entered, without the earlier DUI convictions.</p>
);
/* Why this charge has a score of its own. Leaving a conviction out of a score needs a reason [A05]. The list holds the questions about this score that belong to the charge (prior.mjs), and picking one answers it. */
function OwnWhy({ v, cur }) {
  const c = v.charge,
    why = whyOwn(v),
    asked = outAsked(v);
  if (c.ownBy === 'worked') return <FromSheet />;
  return (
    <>
      <label class="basis tall">
        <span>Why this charge has its own score</span>
        <select
          data-id="own-why"
          value={why ? why.id : ''}
          onChange={e => setOwnWhy(c.uid, e.currentTarget.value, asked)}
        >
          <option value="">No reason entered</option>
          {OWN_WHY.filter(r => [].concat(r.of || []).every(q => asked.includes(q))).map(r => (
            <option value={r.id}>{wordedFor(r, raisedOpen(v)).label}</option>
          ))}
        </select>
      </label>
      {/* The mark of the score sheet, which a case with a typed score never opens. */}
      {why && why.id === 'lapsed' && (
        <SeenMark of="lapse" value={seenOf(cur).lapse} onChange={lapse => setSeen({ lapse })} />
      )}
    </>
  );
}
const low = t => t.replace(/^[A-Z](?=[a-z])/, x => x.toLowerCase());
/* Parts of one line with a comma between them. After a part that ends as a sentence, such as “None. The mandatory minimum is higher.”, the next one begins a sentence of its own. */
const inLine = l =>
  l
    .filter(Boolean)
    .reduce((a, t) => (!a ? t : a.endsWith('.') ? `${a} ${t.charAt(0).toUpperCase()}${t.slice(1)}` : `${a}, ${t}`), '');
/* What the last edit changed, kept in view beside the page it was made on: the answer that was given, the old figure and the new one. */
function Changed({ text, list, rests, onUndo }) {
  /* What takes the focus is brought into view below this line too (scroll-padding in styles.css). */
  const box = useTall('--told');
  /* In large type on a phone the line would cover the answer that it speaks of. There it holds the one figure that moved, and its name keeps the rest. */
  const few = tight(),
    /* What the new figure takes for granted without a day of the offense (assumes, model.js). */
    taken = rests && list.some(t => /→/.test(t)) ? rests : '',
    shown = few ? [list.find(t => /→.*(day|month|year)/.test(t)) || list[0]] : [...list, taken].filter(Boolean);
  return (
    <div
      class="changed"
      ref={box}
      role="group"
      aria-label={['What the last answer changed', few && text, few && cap(taken)].filter(Boolean).join('. ')}
    >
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
/* All that the figures of a page rest on. The line is about one answer, so it goes as soon as anything else has moved: a score, a day, an earlier conviction, the line itself, or an edit in another window, also one that leaves a choice open. */
const groundOf = ({ current: c, open: o }) =>
  JSON.stringify([c.id, c.prs, c.charges, c.offer, c.dates, c.history, c.split, o.uid || o]);
/* Right under the range: what nobody has answered, each with the way to its question. First what would bring another range, by the first of its names and the number of the others. Then the general findings that the figures here are without: “Not answered: deadly weapon.” */
function OpenLines({ v, onAsk }) {
  const [first, ...more] = openOnRange(v),
    rest = unansweredText(v),
    line = (id, ask, name, words) => (
      <p class="open-line">
        {words}{' '}
        <button type="button" class="link" data-id={id} aria-label={'Answer: ' + name} onClick={() => onAsk(ask)}>
          Answer
        </button>
      </p>
    );
  return (
    <>
      {first &&
        line(
          'open-range',
          first.ask,
          first.text,
          <>
            <b>Still open:</b> {nb(first.text)}
            {more.length > 0 && nb(`, and ${more.length} more question${more.length > 1 ? 's' : ''}`)}.
          </>,
        )}
      {rest && line('open-facts', unansweredAt(v), rest.replace(/^[^:]*: |\. .*$/g, ''), nb(rest))}
    </>
  );
}
const Nothing = () => null,
  toTop = () =>
    (document.querySelector('.pane.main') || document.scrollingElement).scrollTo({ top: 0, behavior: 'instant' });
/* onSearch: a new search from here, where no search field stands beside the charge. */
export function Detail({ onBack, backLabel, onSearch, split }) {
  useMinute();
  const s = useStore(),
    o = s.open,
    [area, setArea] = useHeld('area', null),
    [history, setHistory] = useHeld('history', false),
    /* The question that another screen opened this charge for (Summary.jsx). */
    [wanted, setWanted] = useHeld('ask', null),
    [scale, setScale] = useHeld('scale', false),
    /* The parts below the answer. Each waits behind a row that says what is in it. */
    [parts, setParts] = useOpened(s.tab, whatIs(o)),
    part = k => ({ open: isOpen(k), onFlip: () => setParts({ [k]: !isOpen(k) }) }),
    [last, setLast] = useHeld('changed', null),
    pressed = useRef(),
    asked = s.query.trim(),
    /* The charge was opened from another search, and the list that stands here now does not have it. */
    astray = useMemo(() => {
      if (!o || s.tab !== 'charges' || !asked || o.q === asked) return false;
      const spec = o.uid ? listOf(s.current).find(c => c.uid === o.uid)?.spec : o.spec;
      return !!spec && !holds(asked, viewOf(asked), idOf(spec));
    }, [o, s.tab, asked, s.current]),
    answer = useRef(),
    lead = useRef(),
    picked = useRef(false),
    still = useStill(answer),
    result = useResult('.detail');
  /* A new score changes the answer right below the control. Where the whole of it is not in view, the page moves just far enough to show the range with its name. The name was once left behind the bar. */
  const scoredAt = useRef();
  useEffect(() => {
    const now = lead.current && lead.current.innerText,
      was = scoredAt.current;
    scoredAt.current = now;
    if (now && was !== now && picked.current) {
      bring(lead.current, 'nearest', undefined, picked.current);
      placeAgain();
    }
    /* A case with several charges asks first. The answer then changes once that sheet is gone. */
    if (was !== now || !document.querySelector('.scrim')) picked.current = false;
  });
  const jump = useRef();
  useEffect(() => {
    if (!wanted) return;
    setWanted(null);
    /* It draws the page anew, and an effect that does so would start itself again. */
    queueMicrotask(() => jump.current(wanted));
  }, [wanted]);
  /* An answer in the sheet can take away the link that opened it. The focus then goes to the next one, or to the heading. */
  const sheet = useRef(false);
  useEffect(() => {
    if (sheet.current && !history && document.activeElement === document.body)
      (document.querySelector('.detail .open-line .link') || document.querySelector('.detail h1'))?.focus({
        preventScroll: true,
      });
    sheet.current = !!history;
  }, [history]);
  if (!o) return null;
  const cur = s.current,
    list = listOf(cur),
    mine = o.uid ? list.find(c => c.uid === o.uid) : null,
    offer = cur.side === 'offer' && cur.offer,
    others = list.length > 0,
    every = cur.charges.length + (cur.offer || []).length;
  if (o.uid && !mine) return null;
  /* Looking a charge up never changes the case. Until it is added it can be tried at any score. In a case with no score, the one tried last stays for the next charge and says where it came from. */
  const tried = !mine && !o.prs && cur.prs === null && s.tried?.of === cur.id ? s.tried : null,
    /* What somebody tapped on a DUI charge can leave the earlier DUI convictions out, so it goes to no other kind of charge. The score sheet knows both scores. */
    carried = !!tried && (tried.basis === 'worked' || !tried.dui || isDuiLine(o)),
    look = {
      uid: 'look',
      spec: o.spec,
      facts: blankFactsOf(o.facts),
      own: o.prs ?? (carried ? scoreFor(tried, o) : null),
    },
    /* The convictions behind the score that is tried here, if it was worked out. */
    worked = mine ? null : o.prs ? o.ask : carried && tried.basis === 'worked' ? tried : null,
    /* A charge that is looked up has the score that it would have once it is added. */
    lookIn = x => lookedUp(x, look, o.at),
    c = mine || lookIn(cur);
  /* The number that the charge has everywhere else. */
  const n = mine ? idsOf(list)[list.indexOf(mine)] : 1,
    v = chargePage(cur, n, x => (mine ? listOf(x).find(q => q.uid === mine.uid) : lookIn(x))),
    /* The case without a score that waits for a choice (choice.js), for every line here that names it. */
    known = withoutOpen(cur),
    { row, range } = v,
    /* The law for this day is not in this app. Its notice, the day itself and the count are then all that is shown. A DUI line that the entered history contradicts loses only its figures. */
    shut = isClosed(v),
    bare = lacksLaw(v),
    Hero = shut ? Nothing : 'section',
    /* What is the same whatever is chosen stands also while the rest waits for a choice (choice.js): the grade, the gravity score and some of the figures. */
    { stands } = v,
    grade = row.grade || (stands && stands.grade) || '',
    rated = stands && stands.gravity ? stands.of : v,
    e = row.entry,
    own = !!mine && mine.own !== null,
    /* The score of this charge waits for a choice between two. A third one would leave both of them open. */
    unsettled =
      !!mine &&
      !!(waitingFor(cur, `${offer ? 'offer' : 'charges'}/${mine.uid}/own`) || (!own && waitingFor(cur, 'prs'))),
    /* Where a score that nobody chose here comes from. One that was worked out can differ from the number that the last charge had. */
    source =
      carried &&
      (worked
        ? `Score ${v.prs} comes from the convictions you entered at an earlier lookup${
            isDuiLine(o) && worked.duiTo && worked.duiTo !== worked.to ? ', without the earlier DUI convictions' : ''
          }.`
        : `Score ${v.prs} is from the last charge you looked up.`),
    /* The score the charge would have if nobody had given it one. */
    back = own && bySheet(cur, { ...mine, own: null }).own,
    longer = altsOf(v.solo, 'maximum');
  /* A part that has to be dealt with stands open at first: a score that waits for the score of another offense, an answer that a rule leaves out, and a day that is not on the calendar. */
  const waits = {
      facts: (e && !v.strip) || factsFor(row).some(f => f.kind === 'none' && f.kept),
      law: isOdd(v),
    },
    isOpen = k => parts[k] ?? !!waits[k];
  const setFacts = f => {
    /* The part that an answer is given in stays open, also where that answer settles what it stood open for. */
    setParts({ ...(isOpen('facts') && { facts: true }), ...(isOpen('law') && { law: true }) });
    pressed.current = document.activeElement;
    let undo = () => set({ open: { ...live.open, facts: o.facts, at: o.at } });
    if (mine) undo = answerFacts(mine.uid, f);
    /* at: the score that an answer about the score was given for (lookedUp, model.js). */
    if (!mine) set({ open: { ...o, facts: withAnswers(c.facts, f), at: v.prs } });
    setLast({ text: entered(v, f), was: answerOf(v), ground: groundOf(live), undo });
  };
  /* To one question of this charge, with the focus in it. Those about earlier convictions stand in a sheet, the others in one of two parts of this page. */
  const toQuestion = ask => {
    if (EARLIER[ask]) return setHistory(ask);
    const here = COUNT[ask] && !questionsOf(row).some(q => q.id === ask) ? 'law' : 'facts';
    flushSync(() => setParts({ [here]: true }));
    toAnswer(ask, '.detail');
  };
  jump.current = toQuestion;
  const undoLast = () => {
    /* The line above goes, and the answer it spoke of stays where it stands. */
    if (pressed.current?.isConnected) still(pressed.current);
    flushSync(() => {
      setLast(null);
      last.undo();
    });
    /* The button is gone, so the focus goes back to the answer that was changed. */
    const a = pressed.current;
    (a?.isConnected && a !== document.body ? marked(a) : document.querySelector('.detail h1'))?.focus({
      preventScroll: true,
    });
    tell('Undone');
  };
  /* ask = { to, counts, duiTo, basis }. On a charge that is only looked up, a score is a trial and stays in this view. */
  const pickPrs = took => {
    if (unsettled) return openWaiting('conflict');
    /* A tap on the number that the convictions entered already give this charge agrees with it. They stay with the score, and with them the score of the other kind of charge. */
    const ask = !took.counts && worked && took.to === scoreFor(worked, c) ? worked : took,
      p = scoreFor(ask, c);
    if (!mine)
      set({
        open: { ...o, prs: p, ask: ask.basis === 'worked' ? ask : undefined },
        ...(cur.prs === null && { tried: { ...ask, dui: isDuiLine(c), of: cur.id } }),
      });
    else if (own) useOwnScore(mine.uid, p, p === ask.to ? '' : 'outDui', ask);
    else askScore({ ...ask, uid: mine.uid });
  };
  const add = () => {
    const score = known.prs,
      open = !!waitingFor(cur, 'prs');
    /* The case has no score, and this charge was looked at with one: that score is only used if someone says so. */
    if (score === null && v.prs !== null && !open) return setArea({ adding: true });
    thud();
    /* An answer about the score goes along only if the charge has that score in the case. */
    const { facts } = lookedUp(known, { ...c, own: null }, v.prs),
      uid = addCharge(c.spec, facts, { say: words => tell(words) });
    set({ open: { uid, added: true, q: o.q } });
    const got = ownScore(findCharge(live.current, uid));
    if (v.prs !== (got ?? score))
      toast(
        open && got === null
          ? `Added. The ${v.prs} you tried was not kept, because the case score waits for a choice.`
          : got === null
          ? `Added at the case score of ${score}. The ${v.prs} you tried was not kept.`
          : `Added at a score of ${got}, without the earlier DUI convictions. The ${v.prs} you tried was not kept.`,
      );
  };
  const found = v.consequences,
    areas = ofPerson(cur, p => byArea(found, p)),
    mineRows = ofPerson(cur, p => forClient(found, p)),
    /* A change in the law that leaves a figure open stands above the figures. */
    { top, marks, keys, rest } = notesOnPage(v),
    notes = shut ? [] : rest,
    sibs = bare && row.none.state === 'outside' ? [] : siblings(row),
    note = scoreNote(v),
    from = shut ? [] : figureSources(row, v.info),
    /* They stand under the ordinary figures, because it is those that they speak of, and before what another fact would bring. */
    checks = chargeChecks(known, v, !!mine);
  const scoreAlone = (e, p) => changeScore(e.currentTarget.closest('.hero'), () => useOwnScore(mine.uid, p));
  /* What the score is and what goes with it stand below the range. Between the score and the range stands nothing, so on the smallest phone too both are in view after a tap. A score of its own and one carried over come first, then what nobody has answered (OpenLines), then a rule against the score. That the score is shared comes after the figures. */
  const whose = !unsettled && (
      <>
        {own ? (
          <>
            <p class="foot">
              This changes the score for this charge only. The other charges keep their scores, and the totals follow.{' '}
              {back !== mine.own && (
                <button type="button" class="link" onClick={e => scoreAlone(e, null)}>
                  {back === null ? 'Use the case score' : 'Use the score from the convictions entered'}
                </button>
              )}
            </p>
            {known.prs !== null && mine.own !== known.prs && <OwnWhy v={v} cur={cur} />}
          </>
        ) : carried ? (
          <p class="foot warn">{source} Check it for this one.</p>
        ) : null}
      </>
    ),
    against = !unsettled && note && (
      <p class="foot warn">
        {nb(note.text)} <Cite cite={note.cite} url={note.url} />
      </p>
    ),
    shared =
      own || unsettled ? null : mine && every > 1 && cur.prs ? (
        <p class="foot">
          The case score, shared by {every} charges{cur.offer ? ' on both sides' : ''}.{' '}
          <button type="button" class="link" onClick={e => scoreAlone(e, cur.prs)}>
            Score separately
          </button>
        </p>
      ) : !mine && c.ownBy === 'worked' ? (
        <FromSheet />
      ) : !mine && others && known.prs !== null && v.prs !== known.prs ? (
        <p class="foot">This view only. The case score stays at {known.prs}.</p>
      ) : null;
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
    else set({ open: { ...o, spec: specOf(id), facts: { ...o.facts, bacLine: '' } } });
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
              <Changed text={last.text} list={moved(last.was, answerOf(v))} rests={assumes(v)} onUndo={undoLast} />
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
        <Dots
          as="p"
          class="where"
          list={[
            nb(nameOf(row)),
            gradeText(grade),
            rated.row.ogs && rated.row.ogs.length < 4 && (
              <>
                {nb('Gravity score ' + gravity(rated))}
                {provisional(rated) && ' (provisional)'}
              </>
            ),
            ...(head ? head.seen : []),
          ]}
        />
        <h1 tabIndex={-1} style={longest(t)} aria-label={head ? head.said : undefined}>
          {t}
        </h1>
        {d && <p class="desc">{d}</p>}
      </header>
      {mine && notAdded(v) && <p class="notice">{nb(notAdded(v))}</p>}
      {v.ends && (
        <p class="notice">
          {nb(v.ends)} <Choose />
        </p>
      )}
      <Filed v={v} onUse={useLine} />
      {top.map(a => (
        <p class="notice stop">
          {nb(overReadings(v, a.text))} {a.choice && <Choose />} <Cite cite={a.cite} />{' '}
          <ReviewHistory n={a} open={() => setHistory(true)} />
        </p>
      ))}
      {marks.map(n => (
        <p class="notice">
          {nb(n.text)} <Cite cite={n.cite} url={n.url} />
        </p>
      ))}

      <Readings v={v} onUse={useLine} onFix={() => setHistory(true)} />
      {mine && <OnPaper />}
      {stands && (
        <section class="hero" aria-label="Sentence">
          <div class="range">
            <Figures v={v} />
          </div>
          <KeyNotes list={stands.notes} />
          <Stamp />
        </section>
      )}
      <Hero class="hero" aria-label="Sentence">
        {/* The score stands above the answer, so nothing that a new score changes can move the control or its result out of view. */}
        {scored && (
          <div class="scored">
            <div class="hero-prs">
              <h2>
                <span>Prior record score</span>{' '}
                {mine && v.prs !== null && <small>{own ? 'for this charge only' : basisOf(cur)}</small>}
              </h2>
              <button type="button" class="link" onClick={() => setArea({ score: true })}>
                Work it out
              </button>
              {mine && <ScoreUndo uid={mine.uid} />}
            </div>
            <PrsStrip
              bare
              strip={v.strip}
              value={v.prs}
              carried={carried && (worked ? 'the convictions entered at an earlier lookup' : 'your last lookup')}
              onChange={(p, el) => {
                picked.current = el;
                still(el);
                pickPrs({ to: p });
              }}
            />
          </div>
        )}
        {/* The answer: the range with its name, what qualifies it, and the other figures of the sentence, each once. */}
        {range ? (
          <div class="range" ref={answer}>
            <div class="lead" ref={lead}>
              <RangeCap v={v} />
              <p class="big">
                <strong class={range.small || range.big.length > 7 ? 'small' : ''} aria-hidden="true">
                  {range.big}
                </strong>{' '}
                <span aria-hidden="true">{range.unit}</span>
                <Aloud range={range} />
              </p>
              {range.sub && (
                <p class="sub" aria-hidden={within(range) || range.either ? 'true' : undefined}>
                  {nb(range.sub)}
                </p>
              )}
              {range.rest && (
                <p class="sub" aria-hidden="true">
                  {nb(range.rest)}
                </p>
              )}
              {/* Under the number, so that the number stays in the first view of a small phone. */}
              <Assumes of={v} />
            </div>
            {v.assumed && (
              <div class="under">
                <Applied v={v} />
              </div>
            )}
            {whose}
            {!shut && !bare && <OpenLines v={v} onAsk={toQuestion} />}
            {against}
            <Figures v={v} />
            <Checks list={checks} />
            {shared}
            <OtherRanges v={v} />
            <RangeNotes v={v} first />
          </div>
        ) : scored ? (
          <>
            <p class="ask">
              {v.wait ? (
                <>
                  {nb(v.wait)} <Choose />
                </>
              ) : (
                'Choose a prior record score to see the guideline range.'
              )}
            </p>
            {whose}
            {against}
            {shared}
          </>
        ) : needs ? (
          <p class="ask">
            {outside(v) || row.none
              ? nb(rangeLine(v)) + '.' + (row.none || e.lost ? '' : ' Keep the count for its figures and consequences.')
              : scoreKind(e.id !== undefined ? { ogs: e.ogs } : e) === 'inchoateRule'
              ? 'Search for the crime that was attempted, solicited or agreed on, then turn on “Attempt, solicitation or conspiracy.”'
              : 'This score depends on another offense. Choose that offense’s score below.'}
          </p>
        ) : null}
        {!range && !shut && (
          <div class="range">
            <Figures v={v} />
            <Checks list={checks} />
          </div>
        )}
        <KeyNotes list={keys} />
        <Stamp />
      </Hero>

      {/* On a tablet the case beside this page already shows it. */}
      {e && !(split && s.tab === 'case') && <DoFirst id="first-charge" v={urgentFor(cur, c, found)} brief />}
      {mineRows.length > 0 && e && (
        <section data-part="person">
          <h2>For this defendant</h2>
          <div class="group">
            {mineRows.map(a => (
              <ConsequenceRow a={a} onOpen={() => setArea(a)} />
            ))}
          </div>
        </section>
      )}
      {!e && <p class="notice">{bareNote({ bare: [1], views: [v] })}</p>}
      {/* Everything else, each part behind a row that names it. */}
      <div class="folds pieces">
        {!bare && <Facts v={v} onChange={setFacts} {...part('facts')} />}
        <LawFacts v={v} onChange={setFacts} mine={!!mine} {...part('law')} />
        {scored && !shut && (
          <section class={'subject compare' + (scale ? ' scaled' : '')} data-part="scores">
            <Fold
              level="h2"
              label="Compare all five scores"
              sub={nb(
                range && (v.mit || v.agg)
                  ? inLine([
                      v.lead
                        ? 'Without the raising conviction'
                        : v.prs === null
                        ? 'At each open score'
                        : 'With this score',
                      `mitigated ${low(v.mit || 'none')}`,
                      `aggravated ${low(v.agg || 'none')}`,
                      assumes(v),
                    ])
                  : 'The range at each prior record score',
              )}
              {...part('scores')}
            >
              <div class="group pad">
                <Assumes of={v} />
                <PrsStrip
                  strip={v.strip}
                  value={v.prs}
                  carried={carried && (worked ? 'the convictions entered at an earlier lookup' : 'your last lookup')}
                  label="Range at each prior record score"
                  onChange={(p, el) => {
                    still(el);
                    pickPrs({ to: p });
                  }}
                />
                <StripNote strip={v.strip} />
                {/* The answer can be out of view from here, so its short form stands beside the control, with the way back to all of it. */}
                {range && (
                  <p class="foot now-at">
                    {v.lead
                      ? nb(rangeAltName(v.lead, v))
                      : /* The range is the same at each of the scores that wait for a choice. */
                        `${v.prs === null ? 'At each open score' : 'Score ' + v.prs}${sourceOf(v)}`}
                    : <b>{nb(inShort(range.words))}</b>{' '}
                    <button
                      type="button"
                      class="link"
                      onClick={x => goTo(x.currentTarget.closest('.detail').querySelector('.hero-prs h2'))}
                    >
                      See the full result
                    </button>
                  </p>
                )}
                {twoScores(v) && <p class="foot">{RANGES_USE}</p>}
                <AggMit v={v} said />
                {range && <Scale v={v} open={scale} onFlip={() => setScale(!scale)} />}
              </div>
            </Fold>
          </section>
        )}
        {e && !bare && (
          <section class="subject" data-part="convicted">
            <Listed label="If convicted" areas={areas} onOpen={setArea} {...part('convicted')} />
          </section>
        )}
        {e && (
          <section class="subject" data-part="elements">
            <div class="group">
              <Row
                id="open-law"
                label="Elements and full statute"
                detail={nb(
                  'What has to be proved, and the text of ' +
                    (placeFor(e) ? '§ ' + placeFor(e).key.split(':')[1] : 'the statute'),
                )}
                onClick={() => setArea({ law: true })}
              />
            </div>
          </section>
        )}
        <section class="subject" data-part="sources">
          <Fold
            level="h2"
            label="Calculation and authorities"
            sub="How the figures were reached, notes on this line and the sources"
            {...part('sources')}
          >
            <div class="group pad">
              <dl class="facts">
                <div>
                  <dt>Grade</dt>
                  <dd>{gradeText(grade) || '–'}</dd>
                </div>
                <div>
                  <dt>Gravity score</dt>
                  <dd>
                    {rated.row.ogs.length > 3 ? '–' : rated.row.ogs ? scoresText(rated.row) : '–'}
                    {provisional(rated) && <small> (provisional)</small>}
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
              {!shut && <RangeNotes v={v} more />}
              {!shut && !range && <Scale v={v} open={scale} onFlip={() => setScale(!scale)} />}
              {!shut && <Assumes of={v} />}
              {!shut && (
                <dl class="stats">
                  <div>
                    <dt>{besideOrdinary(v.solo, 'maximum') ? 'Ordinary maximum' : 'Maximum'}</dt>
                    <dd>
                      {v.maxFull}
                      {longer.map(a => (
                        <small>{nb(`${altName(a)}: ${altText(a)}`)}</small>
                      ))}
                    </dd>
                  </div>
                  <div>
                    <dt>{besideOrdinary(v.solo, 'fine') ? 'Ordinary fine' : 'Fine'}</dt>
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
                      {nb(v.min.text)}
                      {floorsBeside(v.solo).map(a => (
                        <small>{nb(`${altName(a)}: ${altText(a)}`)}</small>
                      ))}
                      {v.min.caution && <small>{nb(v.min.caution)}</small>}
                    </dd>
                  </div>
                </dl>
              )}
              {!shut && v.min.notes.length > 0 && (
                <div class="floors">
                  <Notes list={v.min.notes} />
                </div>
              )}
              {stands && stands.floors.length > 0 && (
                <div class="floors">
                  <Notes list={stands.floors} />
                </div>
              )}
              {!shut && v.gap && (
                <p class="foot">
                  {nb(v.gap.text)} <Cite cite={v.gap.cite} url={v.gap.url} />
                </p>
              )}
              {notes.length > 0 && (
                <>
                  <h3>Notes on this line</h3>
                  <Notes list={notes} />
                </>
              )}
              {from.length > 0 && (
                <>
                  <h3>Statutes behind the figures</h3>
                  <p class="cites">
                    {from.map(k => (
                      <Cite cite={k.cite} url={k.url} />
                    ))}
                  </p>
                </>
              )}
              {e && (
                <p class="source">
                  {sourceText(e)}.{!e.own && ` Printed there as “${e.desc}.”`}
                </p>
              )}
            </div>
          </Fold>
        </section>
        {sibs.length > 1 && (
          <section class="subject" data-part="lines">
            <Fold
              level="h2"
              label={<>Other lines for {nb(e.cite)}</>}
              right={<span class="tally">{sibs.length - 1}</span>}
              {...part('lines')}
            >
              <Lines list={sibs} now={e.id} onPick={swap} />
            </Fold>
          </section>
        )}
      </div>
      {e && !bare && <p class="foot out">{notice()} No list of consequences is complete.</p>}
      <LeftOut list={leftOutOf([v])} />
      {mine && (
        <section>
          <h2>{offer ? 'In the offer' : 'In this case'}</h2>
          <div class="group pad">
            {mine.source181 && <p class="foot from-paper">{fromPaper(mine.source181)}</p>}
            {mine.source181?.contrary && <p class="foot from-paper contrary">{answeredOpen(mine.source181)}</p>}
            {mine.source181?.cases && <p class="foot from-paper cases">{keptTogether(mine.source181)}</p>}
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
        <HistorySheet
          at={history}
          also={mine ? undefined : asksOf(v).filter(a => EARLIER[a])}
          onClose={() => setHistory(false)}
        />
      ) : area && area.score ? (
        <PrsHelper
          onUse={pickPrs}
          onClose={() => setArea(null)}
          start={mine ? undefined : (worked || {}).counts}
          marks={mine ? undefined : (worked || {}).seen}
          now={
            unsettled
              ? `Two windows entered another score for ${own ? 'this charge' : 'this case'}. Compare and choose first.`
              : own
              ? `This charge has a score of ${v.prs} of its own.`
              : !mine && v.prs !== null && cur.prs === null
              ? carried
                ? source
                : `You are trying a score of ${v.prs}.`
              : undefined
          }
        />
      ) : area && area.law ? (
        <LawSheet entry={e} name={t} started={!!c.facts?.inchoate} onClose={() => setArea(null)} />
      ) : area && area.adding ? (
        <AddScore
          spec={c.spec}
          facts={c.facts}
          prs={v.prs}
          ask={worked}
          name={who + (d ? ', ' + d : '')}
          to={to}
          q={o.q}
          onClose={() => setArea(null)}
        />
      ) : (
        area && (
          <AreaSheet
            a={area}
            boards={boardsOf(cur)}
            title={[t, d].filter(Boolean).join(': ')}
            onClose={() => setArea(null)}
          />
        )
      )}
    </article>
  );
}
/* Where a charge came from that Scan or Import Charges added. Only for the lawyer: no report and no court page has it. */
const FIELD = {
  number: 'number',
  counts: 'quantity',
  grade: 'grade',
  title: 'title',
  section: 'section',
  subsection: 'subsection',
  offense_date: 'date',
  original_number: 'original number',
  inchoate: 'attempt, solicitation or conspiracy',
};
const listed = l => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]);
export const fromPaper = x => {
  const was = Object.entries(x.edited || {}).map(([f, v]) =>
    FIELD[f] ? `the ${FIELD[f]} (first read as ${v ?? 'nothing'})` : `the ${f}`,
  );
  /* The other lines that say this charge once more. One that can be another charge as well is said apart. */
  const [firm, either] = [false, true].map(e => (x.also || []).filter(a => !!a.either === e)),
    pages = l => [...new Set(l.map(a => a.page))].filter(n => n !== x.page).sort((a, b) => a - b),
    say = l => `page${l.length > 1 ? 's' : ''} ${listed(l)}`,
    /* A range such as 3-5 is a number for each count. */
    [, from, to] = /^(\d+)[-–](\d+)$/.exec(x.number) || [],
    mine = n => n === x.number || (+n >= from && +n <= to),
    /* The pages where it has another number, and nowhere this one. */
    other = pages(firm)
      .map(page => [page, [...new Set(firm.filter(a => a.page === page && a.number).map(a => a.number))]])
      .filter(([, l]) => x.number && l.length && !l.some(mine));
  return [
    `Added from page ${x.page} of a scanned ${paperOf(x.group)}`,
    x.number && `, printed offense ${x.number}`,
    x.form && `, as ${x.form === 'attempt' ? 'an attempt' : 'a ' + x.form}`,
    x.quantity > 1 && `, count ${x.unit} of ${x.quantity}`,
    pages(firm).length > 0 && `, also on ${say(pages(firm))}`,
    '. ',
    pages(either).length > 0 && `${cap(say(pages(either)))} can have this charge too, or one like it. `,
    ...other.map(([page, l]) => `Page ${page} gives it the number${l.length > 1 ? 's' : ''} ${listed(l)}. `),
    x.dayFrom && x.dayFrom.page !== x.page && `The day of the offense is printed on page ${x.dayFrom.page}. `,
    x.byHand && 'A person entered it by hand from the page. ',
    x.given && 'It was read from the page, and a person gave the quantity. ',
    was.length > 0 && `A person corrected ${listed(was)}. `,
    'A person compared it with the page then. A change made here since is not compared with it.',
  ]
    .filter(Boolean)
    .join('');
};
/* The papers name two cases, or may, and the person who added the charge answered that their charges stay together here. Which of the two it was is not kept, so the line says only that it was asked. */
export const keptTogether = ({ cases }) =>
  `The app asked whether the papers are of two cases. You answered on ${dayWords(
    cases.on,
  )}, that their charges stay together in this case.`;
/* A page said that the charge ended, and the person who added it answered that it is still open: the page, its words and the day of the answer (intake/decisions.mjs, traceOf). For the lawyer alone, like the line above it. An answer in the last step can come on a later day than one on the page itself. */
export const answeredOpen = ({ contrary }) =>
  [...new Set(contrary.map(c => c.on))]
    .flatMap(on => [
      ...new Set(
        contrary
          .filter(c => c.on === on)
          .map(
            c =>
              `${cap(paperOf(c.group))}, page ${c.page}${c.either ? ', for this charge or one like it' : ''}: ${
                c.words ? `“${c.words}.”` : 'another outcome.'
              }`,
          ),
      ),
      `You answered on ${dayWords(on)}, that this charge is still open.`,
    ])
    .join(' ');
function Lines({ list, now, onPick }) {
  return (
    <div class="group">
      {list.map(x => (
        <Row
          label={tidyDesc(wordsOf(x))}
          detail={[gradeText(x.cls), datedText(x), scoresOfLine(x)].filter(Boolean).join(' · ')}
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
    </div>
  );
}
