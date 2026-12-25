import { useMemo, useState, useRef } from 'preact/hooks';
import { Search, X, Plus, ChevronRight, Hash, ListPlus, Check } from 'lucide-preact';
import { useStore, useHeld, set, setView, viewOf, whatIs, addCharge, remember, forgetRecents } from '../store.js';
import {
  Logic,
  entry,
  tidyDesc,
  splitDesc,
  gradeText,
  pogText,
  nb,
  topicText,
  scoreKind,
  matrixRow,
  datedText,
} from '../model.js';
import { find, filterOf, NO_GRADE } from '../find.js';
import { Dots, Sheet, Row } from '../ui.jsx';
import { thud } from '../platform.js';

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

export function openLine(id, extra) {
  remember(id);
  set({ open: { spec: { offense: id }, facts: extra || {} } });
}

export function Charges() {
  const s = useStore(),
    input = useRef(),
    [picker, setPicker] = useHeld('picker', null),
    q = s.query.trim(),
    { plain, more, grade } = viewOf(q),
    view = p => setView(q, p);
  const res = useMemo(() => (q ? find(q, { noCorrection: plain }) : null), [q, plain]);
  const type = v => set({ query: v });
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
          more={more}
          setMore={more => view({ more })}
          grade={grade}
          setGrade={grade => view({ grade })}
          onPlain={() => view({ plain: true, grade: null })}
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
                  .filter(id => entry(id))
                  .slice(0, 4)
                  .map(id => {
                    const e = entry(id),
                      [t, d] = splitDesc((e.parent ? e.parent.desc + ': ' : '') + e.desc);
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
const Score = ({ e }) => (
  <span class="ogs">
    <b>{e.ogs.length > 3 ? '–' : e.ogs}</b>
    <small>OGS</small>
  </span>
);

function Results({ res, now, more, setMore, grade, setGrade, onPlain, onUnlisted }) {
  const all = res.results.map(r => r.e),
    by = filterOf(all),
    shown = grade ? all.filter(e => by.of(e) === grade) : all,
    ids = new Set(shown.map(e => e.id));
  let left = more;
  return (
    <div class="results">
      {res.correction && (
        <p class="hint">
          Showing results for <b>{res.correction.corrected}</b>.{' '}
          <button type="button" class="link" onClick={onPlain}>
            Search for {res.correction.typed}
          </button>
        </p>
      )}
      {res.under && (
        <p class="hint">
          No line lists {nb('§ ' + res.under.asked)}. These are the lines under {nb('§ ' + res.under.shown)}.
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
      <p class="count" aria-live="polite">
        {shown.length
          ? `${res.close ? 'Close matches: ' : ''}${shown.length} ${shown.length === 1 ? 'line' : 'lines'}`
          : res.topics.includes('weapon')
          ? ''
          : 'No lines match.'}
      </p>
      {by.all.length > 1 && all.length > 6 && (
        <div class="chips scroll" role="group" aria-label={'Filter by ' + by.name}>
          {by.all.map(g => (
            <button
              type="button"
              class="chip"
              aria-pressed={grade === g}
              onClick={() => setGrade(grade === g ? null : g)}
            >
              {by.name === 'grade' && g !== NO_GRADE ? g.toUpperCase().replace('MURDER', 'Murder') : g}
            </button>
          ))}
        </div>
      )}
      {!shown.length && !res.topics.length && (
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
      {res.groups.map(g => {
        const items = g.items.filter(e => ids.has(e.id)).slice(0, Math.max(0, left));
        left -= items.length;
        if (!items.length) return null;
        return (
          <section class="hit">
            <h2>{nb(g.cite)}</h2>
            <div class="group">
              {items.map(e => (
                <Line key={e.id} e={e} now={now} inchoate={!!res.objectOnly} />
              ))}
            </div>
          </section>
        );
      })}
      {shown.length > more && (
        <button type="button" class="btn quiet full" onClick={() => setMore(more + 60)}>
          Show {Math.min(60, shown.length - more)} more
        </button>
      )}
    </div>
  );
}
function Line({ e, now, inchoate }) {
  const [t, d] = splitDesc((e.parent ? e.parent.desc + ': ' : '') + e.desc),
    facts = inchoate && Logic.adjustability(e).inchoate ? { inchoate: true } : {},
    ready = ['num', 'murder'].includes(scoreKind(e)),
    [done, setDone] = useState(false);
  return (
    <div class="line">
      <button
        type="button"
        class="line-main"
        data-id={'o' + e.id}
        aria-current={now === JSON.stringify({ offense: e.id }) ? 'true' : undefined}
        onClick={() => openLine(e.id, facts)}
      >
        <span class="rt">
          <b>{amounts(d || t)}</b>
          <Dots
            list={[
              d ? t : '',
              gradeText(e.cls),
              e.pog && priorGroup(e.pog),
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
          aria-label={'Add to case: ' + tidyDesc(e.desc)}
          onClick={() => {
            thud();
            remember(e.id);
            addCharge({ offense: e.id }, facts);
            setDone(true);
            setTimeout(() => setDone(false), 1200);
          }}
        >
          {done ? <Check size={20} /> : <Plus size={20} />}
        </button>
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
      sub={kind === 'omni' ? 'Choose the grade. 204 Pa. Code § 303a.3' : 'Choose the offense gravity score.'}
      onClose={onClose}
    >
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
    </Sheet>
  );
}
