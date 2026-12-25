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
} from '../model.js';
import { idsOf } from '../counts.js';
import { find, NO_GRADE } from '../find.js';
import { narrow } from '../narrow.js';
import { Cite, Dots, Sheet, Row } from '../ui.jsx';
import { Question } from './Answers.jsx';
import { UnlistedNotes, WhenUnlisted } from './Unlisted.jsx';
import { sayAdd, sayFound, sayTo } from '../spoken.js';
import { tell, tellResult } from '../voice.jsx';
import { bring, tap, thud } from '../platform.js';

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
export function openLine(id, extra) {
  remember(id);
  set({ open: { spec: specOf(id), facts: extra || {} } });
}

export function Charges() {
  const s = useStore(),
    input = useRef(),
    [picker, setPicker] = useHeld('picker', null),
    q = s.query.trim(),
    now = viewOf(q),
    { plain } = now;
  const res = useMemo(() => (q ? find(q, { noCorrection: plain }) : null), [q, plain]);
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
              document.querySelector('.results .line-main')?.focus();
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
      {res ? (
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
                detail="Uses the omnibus score for its grade"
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

/* view: the chip, the answers and the length of this list, kept with its search so that Back finds them (store.js). What each answer leaves is worked out in narrow.js. */
function Results({ res, now, view, q, setView, onUnlisted }) {
  const { grade, more } = view,
    n = narrow(res, { kind: grade, child: view.child, past: view.past }),
    all = res.results,
    shown = n.parts.reduce((t, p) => t + p.groups.reduce((s, g) => s + g.items.length, 0), 0),
    count = shown
      ? `${res.close ? 'Close matches: ' : ''}${shown} ${shown === 1 ? 'line' : 'lines'}`
      : res.topics.includes('weapon')
      ? ''
      : 'No lines match.',
    found = sayFound(n, count, res.topics.length);
  /* Said once, when the typing has stopped. */
  useEffect(() => {
    if (told === q + '|' + found) return;
    told = q + '|' + found;
    if (found) tellResult('.results', found, 900);
  }, [q, found]);
  let left = more;
  /* The lines of one part, as many as there is still room for. Under a heading of their own the statutes go down one level. */
  const lines = (groups, H) =>
    groups.map(g => {
      const items = g.items.slice(0, Math.max(0, left)),
        Box = H === 'h2' ? 'section' : 'div';
      left -= items.length;
      return items.length ? (
        <Box class="hit">
          <H>{nb(g.cite)}</H>
          <div class="group">
            {items.map(e => (
              <Line key={e.id} e={e} now={now} inchoate={!!res.objectOnly} facts={n.facts} />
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
      {res.under && (
        <p class="hint">
          {nb(
            res.under.own
              ? `The Commission does not list § ${res.under.asked}. What this app has for it comes first, then the listed lines under § ${res.under.shown}.`
              : `No line lists § ${res.under.asked}. These are the lines under § ${res.under.shown}.`,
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
          {t === 'retail' && n.own && (
            <>
              {' '}
              <button type="button" class="link" data-id={'way' + n.own.id} onClick={() => openLine(n.own.id)}>
                Open the summary offense
              </button>
            </>
          )}
        </p>
      ))}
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
      <p class="count">{count}</p>
      {!shown && !res.topics.length && (
        <div class="empty">
          <p>
            {res.citeNoMatch
              ? 'No line in the Commission’s lists has that statute. Check the number.'
              : 'Try fewer words, the statute number or another name.'}
          </p>
          <button type="button" class="btn quiet" onClick={onUnlisted}>
            Use an omnibus score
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
/* known: what an answer above the list already says about the charge. */
function Line({ e, now, inchoate, facts: known }) {
  const spec = specOf(e.id),
    [t, d] = splitDesc(wordsOf(e)),
    facts = { ...known, ...(inchoate && Logic.adjustability(e).inchoate ? { inchoate: true } : {}) },
    ready = !!e.own || ['num', 'murder'].includes(scoreKind(e)),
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
              d ? t : '',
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
          <span>
            {state.current.side === 'offer' && state.current.offer
              ? 'Added to the offer as charge '
              : 'Added as charge '}
            {at}
          </span>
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
    set({ open: { spec, facts: {} } });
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
