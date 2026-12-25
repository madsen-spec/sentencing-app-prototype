import { useEffect, useRef, useState } from 'preact/hooks';
import { Plus, Check, ChevronDown, Trash2 } from 'lucide-preact';
import { useStore, useHeld, set, addCharge, setPrs, patchCharge, removeCharge, toast, whatIs } from '../store.js';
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
  beneath,
  pogText,
  settled,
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
  KeyNotes,
  Cite,
} from '../ui.jsx';
import { figureSources } from '../../engine/notes.mjs';
import { DRAFT } from '../data.js';
import { Facts } from './Facts.jsx';
import { AreaSheet } from './AreaSheet.jsx';
import { PrsHelper } from './Guide.jsx';
import { bring, thud } from '../platform.js';

export function Detail({ onBack, backLabel, split }) {
  const s = useStore(),
    o = s.open,
    [area, setArea] = useHeld('area', null),
    [min, setMin] = useHeld('floors', false),
    floors = useRef();
  /* The notes open below the figures, so bring them into view when they would be under the tabs. */
  useEffect(() => {
    if (min) bring(floors.current);
  }, [min]);
  if (!o) return null;
  const cur = s.current,
    list = listOf(cur),
    mine = o.uid ? list.find(c => c.uid === o.uid) : null,
    offer = cur.side === 'offer' && cur.offer,
    others = list.length > 0;
  if (o.uid && !mine) return null;
  /* Looking a charge up never changes the case. Until it is added it can be tried at any score. In a case with no score, the one tried last stays for the next charge and says where it came from. */
  const carried = !mine && !o.prs && cur.prs === null && !!s.tried,
    c = mine || {
      uid: 'look',
      spec: o.spec,
      facts: blankFactsOf(o.facts),
      own: o.prs ?? (carried ? s.tried : null),
    };
  const v = view(c, cur.prs),
    { row, range } = v,
    e = row.entry,
    own = !!mine && mine.own !== null;
  const setFacts = f =>
    mine
      ? patchCharge(mine.uid, x => {
          x.facts = { ...x.facts, ...f };
        })
      : set({ open: { ...o, facts: { ...o.facts, ...f } } });
  const pickPrs = p =>
    own
      ? patchCharge(mine.uid, x => {
          x.own = p;
        })
      : !mine
      ? set({ open: { ...o, prs: p }, ...(cur.prs === null && { tried: p }) })
      : setPrs(p);
  const add = () => {
    thud();
    const tried = o.prs ?? null,
      score = cur.prs,
      uid = addCharge(c.spec, c.facts, { quiet: true });
    set({ open: { uid, added: true } });
    if (tried !== null && score === null) setPrs(tried);
    else if (tried !== null && tried !== score) toast(`Added at the case score of ${score}.`);
  };
  const found = settled(v.consequences, cur.profile),
    areas = byArea(found, cur.profile),
    mineRows = forClient(found, cur.profile),
    all = notesFor(v, true),
    keys = all.filter(n => n.key && !n.stop),
    notes = all.filter(n => !keys.includes(n)),
    sibs = siblings(row),
    note = scoreNote(v),
    from = figureSources(row, v.info);
  const swap = id =>
    mine
      ? patchCharge(mine.uid, x => {
          x.spec = { offense: id };
          x.facts = blankFactsOf();
        })
      : set({ open: { spec: { offense: id }, facts: {} } });
  const n = mine ? list.indexOf(mine) + 1 : 0,
    scored = !!v.strip,
    needs = e && !scored;
  const [t, d] = v.title;
  return (
    <article class="detail" key={whatIs(o)}>
      <Bar
        onBack={onBack}
        backLabel={backLabel}
        title={e ? nb(e.cite.replace(/^\d+ (?:Pa\.C\.S\.|P\.S\.) /, '')) : nameOf(row)}
      >
        {mine ? (
          <span class="act done" role="status" tabIndex={-1}>
            <Check size={18} aria-hidden="true" /> {offer ? 'In offer' : 'In case'}
          </span>
        ) : (
          (scored || !e) && (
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
        <h1 tabIndex={-1}>{t}</h1>
        {d && <p class="desc">{d}</p>}
        <dl class="facts">
          <div>
            <dt>Grade</dt>
            <dd>{gradeText(row.grade) || '–'}</dd>
          </div>
          <div>
            <dt>Gravity score</dt>
            <dd>
              {row.ogs.length > 3 ? '–' : row.ogs}
              {e && row.ogs !== e.ogs && e.ogs.length < 4 && <small> (was {e.ogs})</small>}
            </dd>
          </div>
          {e && e.pog && (
            <div>
              <dt>Prior offense group</dt>
              <dd>{pogText(e.pog)}</dd>
            </div>
          )}
        </dl>
      </header>
      {v.alerts.map(a => (
        <p class="notice stop">
          {nb(a.text)} <Cite cite={a.cite} />
        </p>
      ))}

      <section class="hero" aria-label="Sentence">
        {scored && (
          <>
            <div class="hero-prs">
              <h2>Prior record score</h2>
              {!mine || (list.length < 2 && !own) ? (
                <button type="button" class="link" onClick={() => setArea({ score: true })}>
                  Work it out
                </button>
              ) : own ? (
                <button
                  type="button"
                  class="link"
                  onClick={() =>
                    patchCharge(mine.uid, x => {
                      x.own = null;
                    })
                  }
                >
                  Use the case score
                </button>
              ) : (
                <button
                  type="button"
                  class="link"
                  onClick={() =>
                    patchCharge(mine.uid, x => {
                      x.own = cur.prs || '0';
                    })
                  }
                >
                  Score separately
                </button>
              )}
            </div>
            <PrsStrip strip={v.strip} value={v.prs} onChange={pickPrs} />
            {own ? (
              <p class="foot">This charge only. The other charges keep the case score.</p>
            ) : mine && list.length > 1 ? (
              <p class="foot">Applies to every charge in the case.</p>
            ) : !mine && others && cur.prs !== null && v.prs !== cur.prs ? (
              <p class="foot">This view only. The case score stays at {cur.prs}.</p>
            ) : carried ? (
              <p class="foot warn">Score {s.tried} is from the last charge you looked up. Check it for this one.</p>
            ) : null}
            {note && (
              <p class="foot warn">
                {note.text} <Cite cite={note.cite} />
              </p>
            )}
          </>
        )}
        {range ? (
          <div class="range">
            <RangeCap v={v} />
            <p class="big" aria-live="polite">
              <strong class={range.small || range.big.length > 7 ? 'small' : ''}>{range.big}</strong>{' '}
              <span>{range.unit}</span>
            </p>
            {range.sub && <p class="sub">{nb(range.sub)}</p>}
            {!split && <p class="beneath">{nb(beneath(v))}</p>}
            <RangeNotes v={v} />
          </div>
        ) : scored ? (
          <p class="ask">Choose a prior record score to see the guideline range.</p>
        ) : needs ? (
          <p class="ask">
            {scoreKind(e.id !== undefined ? { ogs: e.ogs } : e) === 'inchoateRule'
              ? 'Search for the crime that was attempted, solicited or agreed on, then turn on “Attempt, solicitation or conspiracy.”'
              : 'This score depends on another offense. Choose that offense’s score below.'}
          </p>
        ) : null}
        <KeyNotes list={keys} />
        <ExposureBar bar={v.bar} range={range} min={v.min.text} />
        <AggMit v={v} />
        <dl class="stats">
          <div>
            <dt>Maximum</dt>
            <dd>{v.maxFull}</dd>
          </div>
          <div>
            <dt>Fine</dt>
            <dd>{v.fine}</dd>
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
      </section>

      <Facts v={v} onChange={setFacts} />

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
          <section>
            <h2>If convicted</h2>
            <div class="group">
              {areas.map(a => (
                <ConsequenceRow a={a} onOpen={() => setArea(a)} />
              ))}
            </div>
            <p class="foot out">{DRAFT} No list of consequences is complete.</p>
          </section>
        </>
      ) : (
        <p class="notice">{bareNote({ bare: [1], views: [v] })}</p>
      )}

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
          {sourceText(e)}. Printed there as “{e.desc}.”
        </p>
      )}
      {mine && (
        <section>
          <h2>{offer ? 'In the offer' : 'In this case'}</h2>
          <div class="group pad">
            <label class="switch-row">
              <span>
                <b>Count number</b>
                <small>As the charging document numbers it. Optional.</small>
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
          <button type="button" class="btn quiet full danger" onClick={() => removeCharge(mine.uid)}>
            <Trash2 size={18} aria-hidden="true" /> {offer ? 'Remove from the offer' : 'Remove from the case'}
          </button>
        </section>
      )}
      {area && area.score ? (
        <PrsHelper value={v.prs} onUse={pickPrs} onClose={() => setArea(null)} />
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
            label={tidyDesc((x.parent ? x.parent.desc + ': ' : '') + x.desc)}
            detail={[gradeText(x.cls), datedText(x)].filter(Boolean).join(' · ')}
            right={
              x.id === now ? (
                <Check size={18} aria-label="Chosen" />
              ) : (
                <span class="ogs">
                  <b>{x.ogs.length > 3 ? '–' : x.ogs}</b>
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
