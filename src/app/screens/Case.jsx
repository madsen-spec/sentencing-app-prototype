import { useState } from 'preact/hooks';
import {
  ArrowLeftRight,
  CalendarDays,
  Handshake,
  ListChecks,
  Plus,
  FileText,
  Files,
  UserRound,
  Presentation,
  FolderOpen,
  FilePlus,
  Trash2,
  ChevronRight,
} from 'lucide-preact';
import {
  useStore,
  set,
  edit,
  askScore,
  setBasis,
  setPage,
  newCase,
  openCase,
  deleteCase,
  caseName,
  caseById,
  keepCase,
  isStored,
  isEmpty,
  waitsFor,
  setSide,
  toast,
  useHeld,
} from '../store.js';
import {
  caseView,
  byArea,
  forClient,
  floorText,
  nameOf,
  notesFor,
  nb,
  boards,
  rangeLine,
  maxLine,
  minLine,
  linesOf,
  isDui,
  isRaised,
  chargesOf,
  bareNote,
  cap,
  pleaPage,
  filedAs,
  BASIS,
} from '../model.js';
import { ASK } from '../areas.js';
import { notice } from '../approval.js';
import { isClosed, lacksLaw } from '../currency.js';
import { firstChecks } from '../paper.js';
import {
  Checks,
  Dots,
  PrsStrip,
  ConsequenceRow,
  Fold,
  LeftOut,
  Notes,
  Segmented,
  Sheet,
  Stamp,
  Switch,
  Row,
  Whole,
  Years,
} from '../ui.jsx';
import { AreaSheet } from './AreaSheet.jsx';
import { Compare } from './Compare.jsx';
import { PrsHelper } from './Guide.jsx';
import { About } from './About.jsx';
import { HistorySheet, historyLine } from './Answers.jsx';
import { DoFirst, useMinute } from './DoFirst.jsx';
import { Shut, openFigures } from './Currency.jsx';
import { isPrivate, lastTaken } from '../checks.js';
import { checkFacts, factsState, factsWhy, reviewParts, uncheckFacts } from '../review.js';
import { PleaSheet, pleaLine } from './PleaSheet.jsx';
import { EventAsk, OutcomeSheet, StateButton, stateLine } from './Outcome.jsx';
import { Export } from './Export.jsx';
import { KeptLine, StoreNotes } from './Kept.jsx';
import { Asides, EarlierRow, WaitingNote, blocked } from './Settle.jsx';
import { idsOf } from '../counts.js';
import { notInTotals, scopeLine, twinLine } from '../ended.js';
import { asides } from '../settle.js';
import { backup, bring, native, tap } from '../platform.js';
import { newSearch as findCharge } from '../place.js';
import { longest, usePin, useTall } from '../room.js';
import { ChargeRows, Copied, EditRows, OfferActs } from './Rows.jsx';
import { SavedLine } from './Saved.jsx';
import { sayRow, sayTo, sayTotals } from '../spoken.js';
import { useResult } from '../voice.jsx';

const many = n => (n ? `${n} ${n > 1 ? 'charges' : 'charge'}` : 'no charges');
/* “3 private answers saved”. The page can be seen by someone else, so the closed row never says which. */
const about = p => {
  const n = ASK.filter(id => p[id] !== undefined).length;
  return n
    ? `${n} private ${n === 1 ? 'answer' : 'answers'} saved`
    : 'Citizenship, firearms, licenses, work and family';
};

export function Case({ wide }) {
  useMinute();
  const s = useStore(),
    c = s.current,
    v = caseView(c),
    [sheet, setSheet] = useHeld('case', null),
    [more, setMore] = useHeld('changes', !!wide),
    aside = asides(c, v.side),
    has = v.views.length > 0,
    taken = lastTaken(c, v.side),
    /* How many checks on the plea list went because something they rested on changed. Those on the page of a charge are not counted here. */
    off = taken && !taken.why.includes('cleared') ? taken.marks.filter(m => /^Plea: /.test(m)).length : 0,
    pin = usePin(),
    offer = v.side === 'offer',
    close = () => setSheet(null),
    /* The hearing and the agreement can be opened from Court view. Then they close to the page they were opened from. */
    [inCourt] = useHeld('court', null),
    closePlea = () => {
      close();
      if (inCourt === true && !blocked(c)) set({ court: true, held: {} });
    };
  /* No file is made here. The preview comes first (Export.jsx). */
  const report = kind => blocked(c) || setSheet({ report: kind });
  useResult('.case')('case|' + c.id, sayTotals(v));
  const raised = v.views.some(isRaised),
    dui = v.views.some(isDui),
    mine = v.live.some(x => x.row.entry) ? forClient(v.consequences, c.profile) : [];
  const top = (
    <>
      <section class="group pad">
        <label class="field">
          <span>Test label</span>
          <input
            type="text"
            value={c.label}
            maxLength={40}
            placeholder="Made up, such as DEMO ONLY"
            aria-describedby="label-hint"
            autocomplete="off"
            enterkeyhint="done"
            onKeyDown={e => {
              if (e.key === 'Enter') e.currentTarget.blur();
            }}
            onInput={e => {
              const t = e.currentTarget.value;
              edit(x => {
                x.label = t;
              });
            }}
          />
          <small class="label-hint" id="label-hint">
            Made-up facts only. No real name, initials, docket number or other identifying fact.
          </small>
        </label>
        <KeptLine />
        <div class="field">
          <div class="head">
            <span>Prior record score</span>
            <button type="button" class="link" onClick={() => setSheet('score')}>
              Work it out
            </button>
          </div>
          <PrsStrip value={c.prs} onChange={p => askScore({ to: p })} />
        </div>
        {c.prs !== null && (
          <label class="basis">
            <span>How it is known</span>
            <select value={c.prsBasis || ''} onChange={e => setBasis(e.currentTarget.value)}>
              {[...BASIS, ...(c.prsBasis === 'worked' ? [['worked', 'From the convictions entered']] : [])].map(
                ([k, words]) => (
                  <option value={k}>{words}</option>
                ),
              )}
            </select>
          </label>
        )}
        {+c.prs > 0 && (dui || raised) && (
          <p class="foot warn">
            {dui &&
              'On a DUI charge, leave out every prior DUI conviction. Open that charge and set its score there. A prior DUI that has not lapsed can still count on the other charges. '}
            A prior that raised the grade or maximum of a charge is left out of that charge’s score. Whether it also
            drops out of the other charges is an open question for the attorney.{' '}
            <cite>{nb('204 Pa. Code § 303a.4(b)(4)')}</cite>
          </p>
        )}
      </section>
      <section class="group">
        <Row
          icon={<UserRound size={20} strokeWidth={1.75} />}
          label="About the defendant"
          detail={about(c.profile)}
          id="about"
          onClick={() => setSheet('about')}
        />
        <Row
          icon={<CalendarDays size={20} strokeWidth={1.75} />}
          label="Dates and earlier convictions"
          detail={nb(historyLine(c))}
          id="history"
          onClick={() => setSheet('history')}
        />
      </section>
      <SavedLine from="about" v={v} />
    </>
  );
  /* In two columns both show the same side, so the switch for it stands over both and stays in view [C08]. */
  const sides = c.offer && (
      <Segmented
        label="Which charges"
        value={v.side}
        options={[
          ['charged', 'As charged', many(c.charges.length)],
          ['offer', 'Offer', many(c.offer.length)],
        ]}
        onChange={setSide}
      />
    ),
    over = wide && sides;
  const charges = (
    <section class="pinned">
      <div class="head">
        <h2>Charges</h2>
        {has && (
          <span class="head-acts">
            <button type="button" class="link" aria-label={'Add a charge to ' + sayTo(c)} onClick={findCharge}>
              Add
            </button>
            {/* A charge of the offer has the two ways out on its own row. */}
            {!offer && <EditRows />}
          </span>
        )}
      </div>
      {c.lost && c.lost.length > 0 && (
        <div class="notice stop">
          <p>
            The Commission’s list changed in an app update, and {c.lost.length === 1 ? 'this charge' : 'these charges'}{' '}
            could not be matched. Find and add {c.lost.length === 1 ? 'it' : 'them'} again: {c.lost.join('; ')}.
          </p>
          <button
            type="button"
            class="link"
            onClick={() =>
              edit(x => {
                x.lost = [];
              })
            }
          >
            Dismiss
          </button>
        </div>
      )}
      {!over && sides}
      <Copied c={c} />
      <ChargeRows
        v={v}
        line={(x, tail) => (
          <ChargeLine
            key={x.uid}
            c={c}
            v={x}
            on={s.open?.uid === x.uid}
            tail={tail || (!offer && <StateButton v={x} onClick={() => setSheet({ outcome: x.uid })} />)}
            acts={offer && <OfferActs v={x} onOutcome={() => setSheet({ outcome: x.uid })} />}
          />
        )}
        onCompare={() => setSheet('compare')}
        after={<EventAsk asks={v.events} onEach={id => setSheet({ outcome: v.views.find(x => x.id === id).uid })} />}
      />
      {offer && has && (
        <p class="foot out keeps" id="keeps">
          Removing a charge from the offer keeps its earlier duties and deadlines.
        </p>
      )}
      {!has && (
        <div class="empty">
          <p>
            {offer
              ? 'Add the charges in the offer.'
              : 'Add charges to see the total exposure and every consequence in one place.'}
          </p>
          <button type="button" class="btn" onClick={findCharge}>
            <Plus size={18} aria-hidden="true" /> Find a charge
          </button>
        </div>
      )}
      <Asides list={aside} />
      {(c.offer || has) && (
        <div class="group after">
          <Row
            icon={<ArrowLeftRight size={20} strokeWidth={1.75} />}
            label={c.offer ? 'What the offer changes' : 'Compare with an offer'}
            detail={c.offer ? 'As charged beside the offer' : 'Copies these charges so you can change them'}
            onClick={() => {
              if (c.offer) setSheet('compare');
              else {
                tap();
                setSide('offer');
                setTimeout(() => {
                  bring(document.querySelector('.case .segmented'));
                  bring(document.querySelector('.rows .line-acts'));
                });
              }
            }}
          />
          {v.live.length > 0 && (
            <Row
              icon={<Handshake size={20} strokeWidth={1.75} />}
              label="Plea hearing and agreement"
              detail={nb(pleaLine(c))}
              id="plea-facts"
              onClick={() => setSheet('plea')}
            />
          )}
          {v.live.length > 0 && (
            <Row
              icon={<ListChecks size={20} strokeWidth={1.75} />}
              label="Plea colloquy"
              detail={
                off
                  ? `${off} earlier ${off === 1 ? 'check' : 'checks'} no longer ${
                      off === 1 ? 'counts' : 'count'
                    }. Go over each item again.`
                  : 'What Rule 590 asks the record to show'
              }
              id="plea"
              onClick={() => {
                tap();
                if (blocked(c)) return;
                setPage(pleaPage(v));
                set({ court: true });
              }}
            />
          )}
        </div>
      )}
      {/* Only here, never in court view: it is for the lawyer and the client alone. */}
      {v.live.length > 0 && isPrivate(taken) && (
        <p class="foot warn">
          An answer about the defendant, or an event such as an arrest, changed after items were checked in court view
          on this side. Before the plea, go over in private what that changes, such as immigration, driving, work, guns
          or an order. Do not ask about immigration status in court.
        </p>
      )}
    </section>
  );
  /* An order and a contempt case stand here with no charge left. */
  const first = (has || v.duties.length > 0) && <DoFirst id="first-case" v={v} />;
  const totals = has && <Totals v={v} c={c} aside={aside} />;
  /* The counts that the lists speak for. */
  const read = v.live.filter(x => !lacksLaw(x));
  const results = (
    <>
      {mine.length > 0 && (
        <section data-part="mine">
          <h2>For this defendant</h2>
          <div class="group">
            {mine.map(a => (
              <ConsequenceRow a={a} onOpen={() => setSheet(a)} />
            ))}
          </div>
        </section>
      )}
      {v.consequences.length > 0 && (
        <section class="listed">
          <h2>
            {v.views.length < 2 && v.live.length
              ? 'If convicted'
              : !v.live.length
              ? 'Without a conviction'
              : read.length < v.views.length
              ? `If convicted on ${chargesOf(read.map(x => x.id))}`
              : aside.length
              ? 'If convicted on every calculated charge'
              : 'If convicted on every charge'}
          </h2>
          <div class="group">
            {byArea(v.consequences, c.profile).map(a => (
              <ConsequenceRow a={a} onOpen={() => setSheet(a)} />
            ))}
          </div>
          <p class="foot out">{notice()} No list of consequences is complete.</p>
        </section>
      )}
      {v.ended
        .filter(e => e.stays.length)
        .map(e => (
          <section key={e.id}>
            <h2>{v.views.length > 1 ? `Charge ${e.id}, even` : 'Even'} without a conviction</h2>
            <div class="group pad">
              <Notes list={e.stays.map(k => ({ ...k, text: `${k.title}. ${k.text}` }))} />
            </div>
          </section>
        ))}
      <LeftOut list={v.leftOut} several={v.live.length > 1} />
      {v.bare.length > 0 && <p class="notice">{bareNote(v)}</p>}
    </>
  );
  /* These qualify the totals, so they stay with them: folded on a phone, open on a tablet. */
  const points = [
    ...v.live.filter(x => x.twin).map(x => ({ ...x.twin, text: [twinLine(x), x.twin.more].filter(Boolean).join(' ') })),
    ...v.conditions.map(f => ({ ...f, text: `${cap(chargesOf(f.ids))}: ${floorText(f)}` })),
    ...openFigures(v).filter(n => !n.stop),
    ...v.notes.filter(n => !n.closed),
  ];
  const changes = has && points.length > 0 && (
    <section class="changes">
      <Fold
        level="h2"
        label="What can change the totals"
        right={<span class="tally">{points.length}</span>}
        open={more}
        onFlip={() => setMore(!more)}
      >
        <div class="group pad">
          <Notes list={points} />
        </div>
      </Fold>
    </section>
  );
  const take = has && !v.live.length && (
    <section class="outputs">
      <h2>Reports</h2>
      <p class="foot out">A report needs a charge that could bring a sentence.</p>
    </section>
  );
  const outputs = v.live.length > 0 && (
    <section class="outputs">
      <h2>Reports</h2>
      <div class="group">
        <Row
          icon={<FileText size={20} strokeWidth={1.75} />}
          label="Short report"
          detail="PDF with every figure and one line per area"
          onClick={() => report('short')}
        />
        <Row
          icon={<Files size={20} strokeWidth={1.75} />}
          label="Full report"
          detail="PDF with every rule, relief and citation"
          onClick={() => report('full')}
        />
        <Row
          icon={<UserRound size={20} strokeWidth={1.75} />}
          label="Client summary"
          detail="PDF in plain language"
          onClick={() => report('client')}
        />
        <EarlierRow />
      </div>
      <p class="foot out">Each opens a preview first. Nothing is saved or shared before you confirm it there.</p>
      {/* Staff can check the facts. The law and the reports wait for counsel, and no switch stands for them [C01]. */}
      <div class="group pad" data-id="review">
        <Switch
          label="Facts checked against the record"
          why={factsWhy(c)}
          checked={factsState(c) === 'checked'}
          onChange={on => edit(x => (on ? checkFacts(x) : uncheckFacts(x)))}
        />
      </div>
      <Dots as="p" class="foot out" data-id="review-line" list={reviewParts(c)} />
      <p class="foot out">Counsel decides contested facts, the law and the client’s words.</p>
    </section>
  );
  /* Court view opens at the page it was left on. The plea has a row of its own, so the main button always goes to the charges. */
  return (
    <div class={'screen case' + (wide ? ' two' : '')}>
      <header class="large">
        <h1 tabIndex={-1} style={longest(c.label)}>
          {c.label.trim() || 'Case'}
        </h1>
        <div class="large-acts">
          {v.live.length > 0 && (
            <button
              type="button"
              class="act"
              data-id="court"
              onClick={() => {
                if (blocked(c)) return;
                if (c.page >= pleaPage(v)) setPage(0);
                set({ court: true });
              }}
            >
              <Presentation size={18} aria-hidden="true" /> Court view
            </button>
          )}
          <button type="button" class="round" aria-label="Saved cases" onClick={() => setSheet('saved')}>
            <FolderOpen size={20} />
          </button>
          <button type="button" class="round" aria-label="New case" onClick={newCase}>
            <FilePlus size={20} />
          </button>
        </div>
      </header>
      <StoreNotes />
      <WaitingNote />
      {/* On a phone everything runs in the order it is asked about. Where two columns can be read, the answers fill the second one, and the charges stay in view beside them. */}
      {over && <SidePin>{over}</SidePin>}
      <div class="cols" ref={pin}>
        <div class="col">
          {first}
          {top}
          {(has || !wide) && charges}
        </div>
        <div class="col">
          {!has && wide && charges}
          {totals}
          {changes}
          {results}
          {take || outputs}
        </div>
      </div>
      {sheet === 'score' ? (
        <PrsHelper onClose={close} />
      ) : sheet === 'saved' ? (
        <Saved onClose={close} />
      ) : sheet === 'about' ? (
        <About onClose={close} from="about" />
      ) : sheet === 'history' ? (
        <HistorySheet onClose={close} />
      ) : sheet === 'plea' ? (
        <PleaSheet onClose={closePlea} />
      ) : sheet === 'compare' && c.offer ? (
        <Compare c={c} onClose={close} />
      ) : sheet && sheet.outcome ? (
        <OutcomeSheet uid={sheet.outcome} view={v} onClose={close} />
      ) : sheet && sheet.report ? (
        <Export kind={sheet.report} onClose={close} />
      ) : sheet && sheet.list ? (
        <AreaSheet
          a={sheet}
          boards={c.profile.licensed ? c.profile.boards : []}
          title={c.label || (v.views.length > 1 ? 'All charges' : v.views[0]?.title[0])}
          onClose={close}
        />
      ) : null}
    </div>
  );
}
function SidePin({ children }) {
  return (
    <div class="side-pin" ref={useTall('--side')}>
      {children}
    </div>
  );
}
/* acts: the ways out of the offer, in a line of their own under the charge. */
function ChargeLine({ c, v, on, tail, acts }) {
  const [t, d] = v.title,
    state = stateLine(v),
    /* What the row shows under its figures. Its spoken name has to hold all of it. */
    own = v.charge.own !== null && v.charge.own !== undefined,
    note = v.alerts.length > 0 || v.min.caution || notesFor(v, true).some(n => n.key),
    filed = filedAs(v),
    twin = v.twin && nb([v.twin.line, v.twin.open && v.twin.known && v.twin.brief].filter(Boolean).join(' '));
  return (
    <div class={'line' + (v.counted ? '' : ' out') + (acts ? ' with-acts' : '')}>
      <button
        type="button"
        class="line-main"
        data-id={v.uid}
        aria-current={on ? 'true' : undefined}
        aria-label={sayRow(v, c, [
          note && 'See the note on this line',
          own && 'Scored at ' + v.charge.own,
          ...v.applied,
          filed,
          state,
          twin,
        ])}
        onClick={() => set({ open: { uid: v.uid } })}
      >
        <span class="num">{v.id}</span>
        <span class="rt">
          <b>{t}</b>
          <small>
            {v.charge.count && (
              <span class="count-of">
                {nb('Count ' + v.charge.count)}
                <i> · </i>
              </span>
            )}
            {d || nameOf(v.row)}
          </small>
          <span class="mini">
            <span>
              <Whole t={rangeLine(v)} />
            </span>
            {!isClosed(v) && <span>Max {nb(maxLine(v).replace(/^[DLOS]/, c => c.toLowerCase()))}</span>}
            {v.min.tone === 'yes' && <span class="must">Mandatory {nb(minLine(v))}</span>}
            {note && <span class="soft">See the note on this line</span>}
            {own && <span class="soft">Scored at {v.charge.own}</span>}
            {v.applied.map(a => (
              <span class="soft">{a}</span>
            ))}
          </span>
          {filed && <small class="twin">{filed}</small>}
          {state && <small class="twin">{state}</small>}
          {twin && <small class="twin">{twin}</small>}
        </span>
        <ChevronRight class="chev" size={18} aria-hidden="true" />
      </button>
      {tail}
      {acts}
    </div>
  );
}
/* Whose sentence the totals are, once there are two sides to take for each other [C06, C08]. */
const sentenceOf = (v, c) => {
  const filed = idsOf(c.charges),
    ids = v.totals.counted,
    was = ids.filter(n => filed.includes(n)),
    own = ids.filter(n => !filed.includes(n));
  return v.side !== 'offer'
    ? `Sentence as charged: ${chargesOf(ids)}.`
    : `Offer sentence: ${[
        was.length && `${chargesOf(was)} as filed`,
        own.length && `${chargesOf(own)}, added by the offer`,
      ]
        .filter(Boolean)
        .join(', and ')}.`;
};
function Totals({ v, c, aside }) {
  const t = v.totals;
  if (!t || !t.rows.length || !t.counted.length)
    return v.notes.some(n => n.closed) ? (
      <Shut v={v} />
    ) : (
      <p class="notice">No charge here could bring a sentence, so there are no totals.</p>
    );
  const one = t.counted.length === 1,
    get = k => t.rows.find(r => r.key === k),
    order = ['maximum', 'range', 'probation', 'minimum', 'fine'];
  /* The other results that a fact would bring stand right under the figure they would replace. */
  const rows = order.map(get).filter(Boolean).flatMap(linesOf),
    same = rows.every(r => r.both || r.together === r.apart);
  return (
    <section class="totals">
      <h2>
        {one ? 'Exposure' : 'Total exposure'}
        {v.side === 'offer' && ' with the offer'}
      </h2>
      <Shut v={v} />
      {scopeLine(v) ? (
        <p class="notice stop">{nb(scopeLine(v))}</p>
      ) : (
        c.offer && <p class="scope">{nb(sentenceOf(v, c))}</p>
      )}
      <Checks list={firstChecks(c, v)} />
      <div class="total-card">
        {!same && (
          <div class="tr th" aria-hidden="true">
            <span />
            <span>Concurrent</span>
            <span>Consecutive</span>
          </div>
        )}
        {rows.map(r => (
          <div class={'tr ' + (r.alt ? 'alt' : r.key)}>
            <span class="k">{nb(r.name.replace(', added together', ''))}</span>
            {r.both || r.together === r.apart ? (
              <span class="v both">
                <Years t={r.both || r.together} />
              </span>
            ) : (
              <>
                <span class="v">
                  <i>Concurrent</i>
                  <Years t={r.together} />
                </span>
                <span class="v">
                  <i>Consecutive</i>
                  <Years t={r.apart} />
                </span>
              </>
            )}
            {r.gaps.map(g => (
              <small class="gap">{nb(g)}</small>
            ))}
          </div>
        ))}
        <Stamp />
      </div>
      {t.left.length > 0 && <p class="foot out">{nb(notInTotals(v))}</p>}
      {aside.length > 0 && (
        <p class="foot out">{nb(`Not calculated, so not in these totals: ${aside.map(x => x.title).join('; ')}.`)}</p>
      )}
    </section>
  );
}
/* The lists are taken once. A deleted case keeps its row, with its own Undo, so nothing moves under the finger. */
function Saved({ onClose }) {
  const s = useStore(),
    [lists] = useState(() => [
      ['On this device', s.cases],
      [
        native ? 'In the app until it closes' : 'In this window only',
        [s.current, ...s.loose].filter(c => !isStored(c.id) && !isEmpty(c)),
      ],
    ]),
    [undo, setUndo] = useState({});
  /* A case that another window keeps while this list is open is added at the end, so that no row moves under a finger. */
  s.cases.forEach(c => {
    if (!lists.some(([, l]) => l.some(x => x.id === c.id))) lists[0][1] = [...lists[0][1], c];
  });
  const row = (old, here) => {
    const id = old.id,
      now = caseById(id),
      c = now || old,
      name = caseName(c),
      back = undo[id];
    if (back || !now)
      return (
        <div class="line" key={id}>
          <span class="line-main">
            <span class="rt">
              <b>{name}</b>
              <small>{back ? 'Deleted' : 'Deleted in another window'}</small>
            </span>
          </span>
          {back && (
            <button
              type="button"
              class="add undo"
              aria-label={'Undo, ' + name}
              onClick={() => {
                back();
                setUndo({ ...undo, [id]: null });
              }}
            >
              Undo
            </button>
          )}
        </div>
      );
    const n = c.charges.length + (c.aside || []).filter(x => x.side === 'charges').length;
    return (
      <div class="line" key={id}>
        <button
          type="button"
          class="line-main"
          onClick={() => {
            openCase(id);
            set({ open: null, tab: 'case' });
            window.__closeSheet();
          }}
        >
          <span class="rt">
            <b>{name}</b>
            <small>
              {[
                `${n} ${n === 1 ? 'charge' : 'charges'}`,
                c.offer && 'with an offer',
                id === s.current.id && 'open now',
                here && isStored(id) && 'now kept on this device',
                waitsFor(c) === 'conflict' && 'two versions to compare',
              ]
                .filter(Boolean)
                .join(', ')}
            </small>
            {s.refused && s.refused.id === id && (
              <small class="twin">
                {s.refused.full
                  ? 'This device has no room for it, so it is not kept.'
                  : 'This device did not take it, so it is not kept.'}
              </small>
            )}
          </span>
        </button>
        {!isStored(id) && (
          <button
            type="button"
            class="add undo"
            aria-label={`Keep ${name} on this device`}
            onClick={() => keepCase(id)}
          >
            Keep
          </button>
        )}
        <button
          type="button"
          class="add danger"
          aria-label={'Delete ' + name}
          onClick={() => setUndo({ ...undo, [id]: deleteCase(id) })}
        >
          <Trash2 size={18} />
        </button>
      </div>
    );
  };
  return (
    <Sheet
      title="Saved cases"
      sub={'Cases you keep stay on this device until you erase them. ' + backup}
      onClose={onClose}
    >
      {lists.map(([name, list], i) =>
        list.length ? (
          <section>
            <h2>{name}</h2>
            <div class="group">{list.map(x => row(x, i > 0))}</div>
          </section>
        ) : i ? null : (
          <div class="empty">
            <p>No case is kept on this device.</p>
          </div>
        ),
      )}
    </Sheet>
  );
}
