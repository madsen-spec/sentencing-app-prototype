import { useEffect, useMemo, useRef } from 'preact/hooks';
import { Search, X, Plus, ChevronRight, Hash, ListPlus, Check } from 'lucide-preact';
import {
  useStore,
  useHeld,
  set,
  setView,
  state,
  viewOf,
  whatIs,
  addCharge,
  remember,
  forgetRecents,
} from '../store.js';
import {
  Logic,
  entry,
  specOf,
  tidyDesc,
  splitDesc,
  wordsOf,
  gradeText,
  pogText,
  nb,
  topicText,
  scoreKind,
  matrixRow,
  datedText,
  listOf,
  addedWords,
} from '../model.js';
import { idsOf } from '../counts.js';
import { find, NO_GRADE } from '../find.js';
import { goesAlong, narrow } from '../narrow.js';
import { Cite, Dots, Sheet, Row } from '../ui.jsx';
import { Question } from './Answers.jsx';
import { UnlistedNotes, WhenUnlisted } from './Unlisted.jsx';
import { NO_SCORE } from '../../engine/omnibus.mjs';
import { sayAdd, sayFound, sayTo } from '../spoken.js';
import { tell, tellResult } from '../voice.jsx';
import { bring, tap, thud } from '../platform.js';

/* The titles whose section numbers the search can find, by the names on a charging document. */
const CODES = {
  18: 'the Crimes Code',
  23: 'the law of domestic relations',
  30: 'the Fish and Boat Code',
  35: 'the Drug Act',
  42: 'the Judicial Code',
  75: 'the Vehicle Code',
};
const COMMON = [
  [
    'DUI',
    [
      ['First offense', 'dui 1st offense'],
      ['Second offense', 'dui 2nd offense'],
      ['Third offense', 'dui 3rd offense'],
      ['Refusal', 'dui refusal'],
      ['After ARD', 'dui after ard'],
      ['Fleeing police', 'fleeing'],
    ],
  ],
  [
    'Drugs',
    [
      ['Possession', 'possession'],
      ['Paraphernalia', 'paraphernalia'],
      ['PWID fentanyl', 'pwid fentanyl'],
      ['PWID cocaine', 'pwid cocaine'],
      ['PWID marijuana', 'pwid marijuana'],
      ['PWID meth', 'pwid methamphetamine'],
    ],
  ],
  [
    'Assault and threats',
    [
      ['Simple assault', 'simple assault'],
      ['Aggravated assault', 'aggravated assault'],
      ['REAP', '2705'],
      ['Terroristic threats', 'terroristic threats'],
      ['Strangulation', 'strangulation'],
      ['Harassment', 'harassment'],
      ['Stalking', 'stalking'],
    ],
  ],
  [
    'Theft and property',
    [
      ['Retail theft', 'retail theft'],
      ['Theft', 'theft'],
      ['Receiving stolen property', 'receiving stolen property'],
      ['Burglary', 'burglary'],
      ['Trespass', 'trespass'],
      ['Robbery', 'robbery'],
      ['Criminal mischief', 'criminal mischief'],
      ['Access device fraud', 'access device fraud'],
    ],
  ],
  [
    'Firearms',
    [
      ['Persons not to possess', '6105'],
      ['No license', '6106'],
      ['Philadelphia carry', '6108'],
      ['Altered number', '6110.2'],
    ],
  ],
  [
    'Sex offenses and children',
    [
      ['Indecent assault', 'indecent assault'],
      ['Endangering children', '4304'],
      ['Corruption of minors', '6301'],
      ['Child sexual abuse material', '6312'],
      ['Unlawful contact', '6318'],
    ],
  ],
];

/* The charge that each row of the list added last, for the strip under it with its own Undo. The strip goes with the search. */
const added = new Map();
/* The search that was said last. Coming back to its list is no news. */
let told = '';
/* q: the search that the line was opened from. Beside another list the charge says that it does not belong to it (Detail.jsx). */
export function openLine(id, extra) {
  remember(id);
  set({ open: { spec: specOf(id), facts: extra || {}, q: state.query.trim() } });
}

export function Charges() {
  const s = useStore(),
    input = useRef(),
    [picker, setPicker] = useHeld('picker', null),
    q = s.query.trim(),
    now = viewOf(q),
    { plain } = now;
  const res = useMemo(() => (q ? find(q, { noCorrection: plain, read: now.read }) : null), [q, plain, now.read]);
  const type = v => {
    added.clear();
    set({ query: v });
  };
  useEffect(
    () => () => {
      if (state.tab !== 'charges') added.clear();
    },
    [],
  );
  useEffect(() => {
    if (!q) told = '';
  }, [q]);
  return (
    <div class="screen">
      <header class="large">
        <h1 tabIndex={-1}>Charges</h1>
        {!q && <p>{nb('Pennsylvania guidelines, 8th Edition. Offenses on or after January 1, 2024.')}</p>}
      </header>
      {__WEB_TEST__ && !q && (
        <p class="notice stop test">
          <b>Test version.</b> No attorney has approved these rules. Use made-up facts, and do not rely on it in a real
          case.
        </p>
      )}
      <div class="searchbar">
        <form
          role="search"
          onSubmit={e => {
            e.preventDefault();
            input.current.blur();
            if (!document.documentElement.classList.contains('kb'))
              document.querySelector('.results .line-main, .results.which')?.focus();
          }}
        >
          <Search size={20} aria-hidden="true" />
          <input
            ref={input}
            type="search"
            value={s.query}
            onInput={e => type(e.currentTarget.value)}
            placeholder="Charge, statute or nickname"
            aria-label="Search charges"
            autocomplete="off"
            autocorrect="off"
            autocapitalize="none"
            spellcheck={false}
            enterkeyhint="search"
          />
          {s.query && (
            <button
              type="button"
              class="clear"
              aria-label="Clear search"
              onClick={() => {
                type('');
                input.current.focus();
              }}
            >
              <X size={18} />
            </button>
          )}
        </form>
      </div>
      {res?.which ? (
        <Which
          which={res.which}
          q={q}
          choose={read => {
            setView(q, { read });
            setTimeout(() => document.querySelector('.results .chose')?.focus());
          }}
          retype={() => input.current.focus()}
        />
      ) : res ? (
        <Results
          res={res}
          now={whatIs(s.open)}
          view={now}
          q={q}
          setView={p => setView(q, p)}
          onUnlisted={() => setPicker('omni')}
        />
      ) : (
        <>
          {s.recents.length > 0 && (
            <section>
              <div class="head">
                <h2>Recent</h2>
                <button type="button" class="link" onClick={forgetRecents}>
                  Clear
                </button>
              </div>
              <div class="group">
                {s.recents
                  .filter(id => entry(id) && !entry(id).lost)
                  .slice(0, 4)
                  .map(id => {
                    const e = entry(id),
                      [t, d] = splitDesc(wordsOf(e));
                    return (
                      <Row
                        id={'r' + id}
                        label={t}
                        detail={[nb(e.cite), d].filter(Boolean).join('. ')}
                        right={<Score e={e} />}
                        onClick={() => openLine(id)}
                        chevron={false}
                      />
                    );
                  })}
              </div>
            </section>
          )}
          <section class="common">
            <h2>Common charges</h2>
            <div class="common-grid">
              {COMMON.map(([name, list]) => (
                <div class="cg">
                  <h3>{name}</h3>
                  <ul>
                    {list.map(([words, query]) => (
                      <li>
                        <button
                          type="button"
                          onClick={() => {
                            type(query);
                            (document.querySelector('.pane.list') || document.scrollingElement).scrollTo({
                              top: 0,
                              behavior: 'instant',
                            });
                          }}
                        >
                          {words}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
          <section>
            <h2>Not in the list?</h2>
            <div class="group">
              <Row
                icon={<ListPlus size={20} strokeWidth={1.75} />}
                label="Unlisted offense"
                detail="A felony or misdemeanor only. Uses the omnibus score for its grade"
                onClick={() => setPicker('omni')}
              />
              <Row
                icon={<Hash size={20} strokeWidth={1.75} />}
                label="I know the gravity score"
                detail="Goes straight to the guideline range"
                onClick={() => setPicker('ogs')}
              />
            </div>
          </section>
        </>
      )}
      {picker && <Picker kind={picker} onClose={() => setPicker(null)} />}
    </div>
  );
}
/* The listing prints POG1. The app says the words. */
const priorGroup = pog =>
  ('Prior offense group ' + pogText(pog).replace('Same', 'same').replace('/POG', ' or ')).replace(
    / (?=\S+$)/,
    '\u00a0',
  );
/* An amount stays with its unit at the end of a line. */
const amounts = t => nb(t).replace(/(\d) (?=(?:g|lbs?|pills|plants)\b)/g, '$1\u00a0');
/* A default score is marked, and a line without one shows a dash. */
const Score = ({ e }) => (
  <span class="ogs">
    <b>{e.ogs.length > 3 ? '–' : e.ogs || '–'}</b>
    <small>{e.own && e.ogs ? 'Default' : 'OGS'}</small>
  </span>
);

/* What the lines of one reading have in common: the offense, then its description, or as much of it as they share, then the grades. */
function readingText(lines) {
  const named = lines.map(e => splitDesc(wordsOf(e))),
    one = l => [...new Set(l.filter(Boolean))],
    details = one(named.map(x => x[1])),
    same = details.reduce((a, b) => {
      let i = 0;
      while (i < a.length && a[i] === b[i]) i++;
      return a.slice(0, i);
    }, details[0] || ''),
    /* Up to the last whole word, without the mark or the bracket that opens the next part. */
    stem = details.length > 1 ? same.replace(/[^\s]*$/, '').replace(/[\s:;,(]+$/, '') : same,
    grades = one(lines.map(e => gradeText(e.cls)));
  return [
    one(named.map(x => x[0])).join(' or '),
    stem || (details.length < 3 ? details.join(', or ') : ''),
    grades.length < 4 && grades.join(', '),
    lines.length > 1 && lines.length + ' lines',
  ]
    .filter(Boolean)
    .join('. ');
}
/* A subsection typed with a point, such as “A.1” (find.js). Nothing is picked for anyone and nothing can be added from here. */
function Which({ which, q, choose, retype }) {
  const { typed, base, reads, listed, none } = which,
    marks = l => (l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l.at(-1) : l[0]);
  useEffect(() => {
    if (told === q + '|which') return;
    told = q + '|which';
    tellResult(
      '.results',
      `Check the subsection on the original page. ${
        listed.length > 1 ? listed.length + ' choices' : 'One choice'
      }. No charge has been added`,
      900,
    );
  }, [q]);
  return (
    <div class="results which" role="group" aria-label="Which subsection" tabIndex={-1}>
      <p class="notice stop">
        <b>Check the subsection on the original page.</b>{' '}
        {nb(`You entered ${typed}. The choices ${marks(reads)} can mean different offenses. No charge has been added.`)}
      </p>
      <div class="group">
        {listed.map(x => (
          <Row
            key={x.cite}
            id={'read' + x.read}
            label={x.cite}
            detail={nb(readingText(x.lines))}
            onClick={() => choose(x.read)}
          />
        ))}
      </div>
      {none.length > 0 && <p class="foot">{nb(`No line lists ${marks(none.map(r => '§ ' + base + r))}.`)}</p>}
      <button type="button" class="btn quiet full" onClick={retype}>
        Correct the citation
      </button>
    </div>
  );
}
/* view: the chip, the answers and the length of this list, kept with its search so that Back finds them (store.js). What each answer leaves is worked out in narrow.js. */
function Results({ res, now, view, q, setView, onUnlisted }) {
  const { grade, more } = view,
    n = narrow(res, { ...view, kind: grade }),
    all = res.results,
    shown = n.parts.reduce((t, p) => t + p.groups.reduce((s, g) => s + g.items.length, 0), 0),
    count = shown
      ? `${res.close ? 'Close matches: ' : ''}${shown} ${shown === 1 ? 'line' : 'lines'}`
      : res.topics.includes('weapon')
      ? ''
      : 'No lines match.',
    found = sayFound(n, count, res.topics.length + (n.lead ? 1 : 0));
  /* Said once, when the typing has stopped. */
  useEffect(() => {
    if (told === q + '|' + found) return;
    told = q + '|' + found;
    if (found) tellResult('.results', found, 900);
  }, [q, found]);
  /* A line under a broader section than the one that was typed is shown to compare. It is opened and read before it can be added. */
  const exact = e => !res.under || Logic.keyMatches(e.key, res.under.asked);
  let left = more;
  /* The lines of one part, as many as there is still room for. Under a heading of their own the statutes go down one level. */
  const lines = (groups, H) =>
    groups.map(g => {
      const items = g.items.slice(0, Math.max(0, left)),
        Box = H === 'h2' ? 'section' : 'div';
      left -= items.length;
      return items.length ? (
        <Box class="hit">
          {g.cite && <H>{nb(g.cite)}</H>}
          <div class="group">
            {items.map(e => (
              <Line
                key={e.id}
                e={e}
                now={now}
                inchoate={!!res.objectOnly}
                facts={goesAlong(n.facts, e)}
                look={!exact(e)}
                cited={!g.cite}
              />
            ))}
          </div>
        </Box>
      ) : null;
    });
  return (
    <div class="results">
      {res.correction && (
        <p class="hint">
          Showing results for <b>{res.correction.corrected}</b>.{' '}
          <button type="button" class="link" onClick={() => setView({ plain: true, grade: null })}>
            Search for {res.correction.typed}
          </button>
        </p>
      )}
      {res.chose && (
        <p class="hint chose" tabIndex={-1}>
          {nb(`You entered ${res.chose.typed} and chose ${res.chose.read}.`)}{' '}
          <button
            type="button"
            class="link"
            onClick={() => {
              setView({ read: '', grade: null });
              setTimeout(() => document.querySelector('.results.which')?.focus());
            }}
          >
            Choose again
          </button>
        </p>
      )}
      {res.under && (
        <p class="hint">
          {nb(
            res.under.own
              ? `The Commission does not list § ${res.under.asked}. What this app has for it comes first. Related lines under § ${res.under.shown} are shown for reference. Open one to check it before you add it.`
              : `No exact match. Related sections are shown for reference. You entered § ${res.under.asked}. These are the lines under § ${res.under.shown}. Open one to check it before you add it.`,
          )}
        </p>
      )}
      {res.titles && (
        <p class="notice stop">
          <b>Check the title on the original page.</b>{' '}
          {nb(
            `Section ${res.cite.key.split('(')[0]} is in ${res.titles
              .map(t => `Title ${t}, ${CODES[t]}`)
              .join(', and in ')}. These are different offenses.`,
          )}
        </p>
      )}
      {res.topics.map(t => (
        <p
          class={
            'notice' + (['pfa', 'contempt', 'ard', 'vop', 'parole', 'summary', 'vehicle'].includes(t) ? ' stop' : '')
          }
        >
          {topicText(t === 'inchoate' && res.objectOnly ? 'inchoateOne' : t)}
        </p>
      ))}
      {n.lead && <Lead text={n.lead} own={n.own} facts={n.facts} />}
      {n.kinds.length > 1 && (n.head || all.length > 6) && (
        <div class="narrow-by" role="group" aria-label={n.head || 'Filter by ' + n.by.name}>
          {n.head && <p aria-hidden="true">{n.head}</p>}
          <div class="chips">
            {n.kinds.map(g => (
              <button
                type="button"
                class="chip"
                aria-pressed={n.kind === g}
                onClick={() => {
                  tap();
                  setView({ grade: grade === g ? null : g });
                }}
              >
                {n.by.name === 'grade' && g !== NO_GRADE
                  ? g
                      .toUpperCase()
                      .replace('MURDER', 'Murder')
                      .replace('SUMMARY', 'Summary')
                      .replace('CONTEMPT', 'Contempt')
                  : g}
              </button>
            ))}
          </div>
        </div>
      )}
      {n.asks.length > 0 && (
        <div class="group pad asks" role="group" aria-label="Facts that decide the line">
          {n.asks.map(a => (
            <Question q={{ kind: 'choice', ...a }} value={a.value} onChange={x => setView({ [a.key]: x })} />
          ))}
        </div>
      )}
      <p class="count">
        {n.lost && nb(n.lost) + ' '}
        {count}
      </p>
      {!shown && !res.topics.length && (
        <div class="empty">
          <p>
            {res.citeNoMatch
              ? 'No line in the Commission’s lists has that statute. Check the number.'
              : 'Try fewer words, the statute number or another name.'}
          </p>
          <p>
            {nb(NO_SCORE.text)} <Cite cite={NO_SCORE.cite} url={NO_SCORE.url} />
          </p>
          <button type="button" class="btn quiet" onClick={onUnlisted}>
            Use an omnibus score for a felony or misdemeanor
          </button>
        </div>
      )}
      {n.parts.map(p =>
        !p.when ? (
          lines(p.groups, 'h2')
        ) : left > 0 ? (
          <section class={'part' + (p.ask ? ' maybe' : '')}>
            <h2>{nb(p.when)}</h2>
            {p.note && (
              <p class="foot top">
                {nb(p.note.text)} <Cite cite={p.note.cite} />
              </p>
            )}
            {lines(p.groups, 'h3')}
          </section>
        ) : null,
      )}
      {shown > more && (
        <button type="button" class="btn quiet full" onClick={() => setView({ more: more + 60 })}>
          Show {Math.min(60, shown - more)} more
        </button>
      )}
    </div>
  );
}
/* A search never settles a fact, so what is still to be confirmed stands above the lines. own: the summary offense, one tap away however long the questions are. */
function Lead({ text, own, facts }) {
  const [first] = text.match(/^.*?[.?]/);
  return (
    <p class="notice lead">
      <b>{first}</b> {nb(text.slice(first.length + 1))}
      {own && (
        <>
          {' '}
          <button
            type="button"
            class="link"
            data-id={'way' + own.id}
            onClick={() => openLine(own.id, goesAlong(facts, own))}
          >
            Open the summary offense
          </button>
        </>
      )}
    </p>
  );
}
/* known: what an answer above the list already says about the charge. look: a related line, which has no button to add it at once. cited: no heading over the line names its section, so the line does. */
function Line({ e, now, inchoate, facts: known, look, cited }) {
  const spec = specOf(e.id),
    [t, d] = splitDesc(wordsOf(e)),
    facts = { ...known, ...(inchoate && Logic.adjustability(e).inchoate ? { inchoate: true } : {}) },
    ready = !look && (!!e.own || ['num', 'murder'].includes(scoreKind(e))),
    plus = useRef(),
    put = added.get(e.id),
    l = listOf(state.current),
    /* The number the count keeps (counts.js), not its place in the list. */
    at = put ? idsOf(l)[l.findIndex(c => c.uid === put.uid)] || 0 : 0;
  return (
    <div class="line">
      <button
        type="button"
        class="line-main"
        data-id={'o' + e.id}
        aria-current={now === JSON.stringify(spec) ? 'true' : undefined}
        onClick={() => openLine(e.id, facts)}
      >
        <span class="rt">
          <b>{amounts(d || t)}</b>
          <Dots
            list={[
              cited ? nb(e.cite.replace(/^\d+ Pa\.C\.S\. /, '')) : d ? t : '',
              /* The label of a summary offense already says so. */
              e.cls !== 'Summary' && gradeText(e.cls),
              e.pog && priorGroup(e.pog),
              e.own && (e.ogs ? 'Not listed, so the score is provisional' : 'No guideline range'),
              e.src === 'unpub' && 'Reference list',
              datedText(e) && <em class={/^Through/.test(datedText(e)) ? 'dated old' : 'dated'}>{datedText(e)}</em>,
            ]}
          />
        </span>
        <Score e={e} />
      </button>
      {ready && (
        <button
          type="button"
          class="add"
          ref={plus}
          aria-label={sayAdd(e, state.current)}
          onClick={() => {
            thud();
            remember(e.id);
            let undo;
            const uid = addCharge(spec, facts, {
              say: (words, back) => {
                undo = back;
                tell(words);
              },
            });
            added.set(e.id, { uid, undo });
            set({});
            setTimeout(() => bring(plus.current?.parentElement.querySelector('.added')));
          }}
        >
          <Plus size={20} aria-hidden="true" />
        </button>
      )}
      {at > 0 && (
        <p class="added">
          <Check size={18} strokeWidth={2.6} aria-hidden="true" />
          <span>{addedWords(state.current, put.uid, at)}</span>
          <button
            type="button"
            class="link"
            aria-label={'Undo, ' + tidyDesc(wordsOf(e))}
            onClick={() => {
              thud();
              added.delete(e.id);
              put.undo();
              plus.current.focus();
              tell(`${tidyDesc(wordsOf(e))}: out of ${sayTo(state.current)} again`);
            }}
          >
            Undo
          </button>
        </p>
      )}
    </div>
  );
}
function Picker({ kind, onClose }) {
  const go = spec => {
    onClose();
    set({ open: { spec, facts: {}, q: state.query.trim() } });
  };
  return (
    <Sheet
      title={kind === 'omni' ? 'Unlisted offense' : 'Gravity score'}
      sub={kind === 'omni' ? 'Choose the grade.' : 'Choose the offense gravity score.'}
      onClose={onClose}
    >
      {kind === 'omni' && <WhenUnlisted />}
      {kind === 'omni' ? (
        <div class="group">
          {Logic.OMNIBUS.map((o, i) => (
            <Row
              label={o.cls}
              detail={priorGroup(o.pog)}
              right={
                <span class="ogs">
                  <b>{o.ogs}</b>
                  <small>OGS</small>
                </span>
              }
              onClick={() => go({ omni: i })}
              chevron={false}
            />
          ))}
        </div>
      ) : (
        <div class="keys">
          {Array.from({ length: 30 }, (_, i) => String(i + 1))
            .filter(n => matrixRow(n))
            .map(n => (
              <button type="button" onClick={() => go({ ogs: n })}>
                {n}
              </button>
            ))}
        </div>
      )}
      {kind === 'omni' && <UnlistedNotes />}
    </Sheet>
  );
}
