import { useEffect, useRef, useState } from 'preact/hooks';
import { Plus, Check, ChevronDown, Search, Trash2 } from 'lucide-preact';
import {
  useStore,
  useHeld,
  set,
  addCharge,
  askScore,
  useOwnScore,
  patchCharge,
  removeCharge,
  toast,
  whatIs,
} from '../store.js';
import {
  charge as view,
  byArea,
  forClient,
  notesFor,
  siblings,
  sourceText,
  nameOf,
  gradeText,
  scoreKind,
  tidyDesc,
  blankFactsOf,
  datedText,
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
  nb,
} from '../model.js';
import {
  Dots,
  PrsStrip,
  ExposureBar,
  ConsequenceRow,
  AggMit,
  Notes,
  Bar,
  Row,
  RangeCap,
  RangeNotes,
  OtherRanges,
  KeyNotes,
  Cite,
  LeftOut,
} from '../ui.jsx';
import { Aloud, Figures, within } from '../figures.jsx';
import { sayAnswer, sayScore, sayWhich } from '../spoken.js';
import { tell, useResult } from '../voice.jsx';
import { figureSources } from '../../engine/notes.mjs';
import { notice } from '../approval.js';
import { isClosed } from '../currency.js';
import { idsOf } from '../counts.js';
import { NOT_ADDED } from '../ended.js';
import { Facts, useStill } from './Facts.jsx';
import { HistorySheet, LawFacts } from './Answers.jsx';
import { DoFirst, useMinute } from './DoFirst.jsx';
import { AreaSheet } from './AreaSheet.jsx';
import { PrsHelper } from './Guide.jsx';
import { AddScore } from './Score.jsx';
import { takeOut } from './Rows.jsx';
import { bring, thud } from '../platform.js';
import { longest } from '../room.js';

const Nothing = () => null;
/* onSearch: a new search from here, where no search field stands beside the charge. */
export function Detail({ onBack, backLabel, onSearch, split }) {
  useMinute();
  const s = useStore(),
    o = s.open,
    [area, setArea] = useHeld('area', null),
    [min, setMin] = useHeld('floors', false),
    [history, setHistory] = useHeld('history', false),
    floors = useRef(),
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
  const v = view(c, cur.prs, 1, aboutOf(cur)),
    { row, range } = v,
    /* The law for this day is not in this app. Its notice, the day itself and the count are then all that is shown. */
    shut = isClosed(v),
    [Section, List] = shut ? [Nothing, Nothing] : ['section', 'dl'],
    e = row.entry,
    own = !!mine && mine.own !== null,
    longer = altsOf(v.solo, 'maximum');
  const setFacts = f =>
    mine
      ? patchCharge(mine.uid, x => {
          x.facts = { ...x.facts, ...f };
        })
      : set({ open: { ...o, facts: { ...o.facts, ...f } } });
  /* ask = { to, counts, duiTo, basis }. On a charge that is only looked up, a score is a trial and stays in this view. */
  const pickPrs = ask => {
    const p = ask.duiTo !== null && ask.duiTo !== undefined && isDuiLine(c) ? ask.duiTo : ask.to;
    if (!mine) set({ open: { ...o, prs: p }, ...(cur.prs === null && { tried: p }) });
    else if (own) useOwnScore(mine.uid, p);
    else askScore({ ...ask, uid: mine.uid });
  };
  const add = () => {
    const score = cur.prs;
    /* The case has no score, and this charge was looked at with one: that score is only used if someone says so. */
    if (score === null && v.prs !== null) return setArea({ adding: true });
    thud();
    const uid = addCharge(c.spec, c.facts, { say: words => tell(words) });
    set({ open: { uid, added: true } });
    if (v.prs !== score) toast(`Added at the case score of ${score}. The ${v.prs} you tried was not kept.`);
  };
  const found = v.consequences,
    areas = byArea(found, cur.profile),
    mineRows = forClient(found, cur.profile),
    all = notesFor(v, true),
    keys = all.filter(n => n.key && !n.stop),
    /* A change in the law that leaves a figure open stands above the figures. */
    marks = all.filter(n => n.change && n.stop),
    notes = shut ? [] : all.filter(n => !keys.includes(n) && !marks.includes(n)),
    sibs = shut && row.none.state === 'outside' ? [] : siblings(row),
    note = scoreNote(v),
    from = shut ? [] : figureSources(row, v.info);
  const swap = id =>
    mine
      ? patchCharge(mine.uid, x => {
          x.spec = specOf(id);
          x.facts = blankFactsOf();
        })
      : set({ open: { spec: specOf(id), facts: {} } });
  const n = mine ? idsOf(list)[list.indexOf(mine)] : 0,
    scored = !!v.strip,
    needs = e && !scored;
  const [t, d] = v.title,
    said = sayAnswer(v);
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
          (scored || !e || outside(v) || shut) && (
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
            mine && (offer ? 'Offer, charge' : 'Charge') + '\u00a0' + n,
            mine && mine.count && 'Count\u00a0' + mine.count,
          ]}
        />
        <h1 tabIndex={-1} style={longest(t)} aria-label={mine ? sayWhich(v, cur) : undefined}>
          {t}
        </h1>
        {d && <p class="desc">{d}</p>}
      </header>
      {mine && NOT_ADDED[v.outcome] && <p class="notice">{nb(NOT_ADDED[v.outcome])}</p>}
      {v.alerts.map(a => (
        <p class="notice stop">
          {nb(a.text)} <Cite cite={a.cite} />
        </p>
      ))}
      {marks.map(n => (
        <p class="notice">
          {nb(n.text)} <Cite cite={n.cite} url={n.url} />
        </p>
      ))}

      <Section class="hero" aria-label="Sentence">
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
            <OtherRanges v={v} />
            <Figures v={v} />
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
        <List class="facts">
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
              <dd>{v.prs ?? 'Not chosen'}</dd>
            </div>
          )}
          {e && e.pog && !row.none && (
            <div>
              <dt>Prior offense group</dt>
              <dd>{pogText(e.pog)}</dd>
            </div>
          )}
        </List>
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
              <p class="foot">
                This changes the score for this charge only. The other charges keep their scores.{' '}
                <button type="button" class="link" onClick={() => useOwnScore(mine.uid, null)}>
                  Use the case score
                </button>
              </p>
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
        <ExposureBar bar={v.bar} range={range} min={v.min.text} />
        <AggMit v={v} />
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
      </Section>

      {/* On a tablet the case beside this page already shows it. */}
      {e && !(split && s.tab === 'case') && <DoFirst id="first-charge" v={urgentFor(cur, c, found)} brief />}
      {!shut && <Facts v={v} onChange={setFacts} />}
      <LawFacts v={v} onChange={setFacts} mine={!!mine} />

      {e ? (
        <>
          {mineRows.length > 0 && (
            <section>
              <h2>For this defendant</h2>
              <div class="group">
                {mineRows.map(a => (
                  <ConsequenceRow a={a} onOpen={() => setArea(a)} />
                ))}
              </div>
            </section>
          )}
          <Section>
            <h2>If convicted</h2>
            <div class="group">
              {areas.map(a => (
                <ConsequenceRow a={a} onOpen={() => setArea(a)} />
              ))}
            </div>
            <p class="foot out">{notice()} No list of consequences is complete.</p>
          </Section>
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
        <section>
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
        <AddScore spec={c.spec} facts={c.facts} prs={v.prs} onClose={() => setArea(null)} />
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
                    (document.querySelector('.pane.main') || document.scrollingElement).scrollTo({
                      top: 0,
                      behavior: 'instant',
                    });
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
