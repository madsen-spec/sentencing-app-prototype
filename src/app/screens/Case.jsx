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
  ClipboardList,
} from 'lucide-preact';
import {
  useStore,
  set,
  edit,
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
  useOpened,
} from '../store.js';
import {
  assumes,
  caseView,
  countedIn,
  byArea,
  forClient,
  floorText,
  byDays,
  nameOf,
  notesFor,
  nb,
  boards,
  rangesLine,
  withoutLine,
  maxLine,
  minLine,
  chargesOf,
  bareNote,
  cap,
  pleaPage,
  filedAs,
  countName,
} from '../model.js';
import { ASK } from '../areas.js';
import { notice } from '../approval.js';
import { isClosed, lacksLaw } from '../currency.js';
import { Dots, ConsequenceRow, Fold, LeftOut, Listed, Notes, Segmented, Sheet, Switch, Row, Whole } from '../ui.jsx';
import { Assumes } from '../figures.jsx';
import { AreaSheet } from './AreaSheet.jsx';
import { Compare } from './Compare.jsx';
import { PrsHelper } from './Guide.jsx';
import { About } from './About.jsx';
import { HistorySheet, historyLine } from './Answers.jsx';
import { DoFirst, DutySheets, pressingOf, useMinute } from './DoFirst.jsx';
import { openFigures } from './Currency.jsx';
import { isPrivate, lastTaken } from '../checks.js';
import { checkFacts, factsState, factsWhy, reviewParts, uncheckFacts } from '../review.js';
import { PleaSheet, pleaLine } from './PleaSheet.jsx';
import { EventAsk, OutcomeSheet, StateButton, stateLine } from './Outcome.jsx';
import { Export } from './Export.jsx';
import { clientWaits } from '../output.js';
import { KeptLine, StoreNotes } from './Kept.jsx';
import { Asides, Choose, EarlierRow, OnPaper, WaitingNote, blocked } from './Settle.jsx';
import { twinLine } from '../ended.js';
import { boardsOf, ofPerson, openUnder, withoutOpen } from '../choice.js';
import { asides } from '../settle.js';
import { backup, bring, goTo, native, tap } from '../platform.js';
import { newSearch as findCharge } from '../place.js';
import { longest, usePin, useTall } from '../room.js';
import { ChargeRows, Copied, EditRows, OfferActs } from './Rows.jsx';
import { SavedLine } from './Saved.jsx';
import { sayRow, sayTo, sayTotals } from '../spoken.js';
import { useResult } from '../voice.jsx';
import { FormRow, ScanButton, ScanRow, canScan } from '../scan.jsx';
import { interviewOf } from '../form/record.js';
import { reminderRow } from '../reminders.js';
import { Interview } from './Interview.jsx';
import { FEW, Rests, Summary, openOn } from './Summary.jsx';

const many = n => (n ? `${n} ${n > 1 ? 'charges' : 'charge'}` : 'no charges');
/* “3 private answers saved”. The page can be seen by someone else, so the closed row never says which. */
const about = c => {
  /* The answers of its own sheet. Whether the person goes into a child-care center is asked and answered with the tasks. */
  const n = ASK.filter(id => c.profile[id] !== undefined).length,
    waits = openUnder(c, 'profile').length > 0;
  return waits
    ? 'Private answers: two entries, not chosen'
    : n
    ? `${n} private ${n === 1 ? 'answer' : 'answers'} saved`
    : 'Citizenship, firearms, licenses, work and family';
};

export function Case({ wide }) {
  useMinute();
  const s = useStore(),
    c = s.current,
    v = caseView(c),
    [sheet, setSheet] = useHeld('case', null),
    [rows, setRows] = useOpened('totals', c.id),
    more = !!rows.changes,
    all = !!rows.listed,
    aside = asides(c, v.side),
    has = v.views.length > 0,
    taken = lastTaken(c, v.side),
    /* How many checks on the plea list went because something they rested on changed. Those on the page of a charge are not counted here. */
    off = taken && !taken.why.includes('cleared') ? taken.marks.filter(m => /^Plea: /.test(m)).length : 0,
    pin = usePin(wide),
    offer = v.side === 'offer',
    label = c.label.trim(),
    close = () => setSheet(null),
    /* The hearing and the agreement can be opened from Court view. Then they close to the page they were opened from. */
    [inCourt] = useHeld('court', null),
    closePlea = () => {
      close();
      if (inCourt === true && !blocked(c)) set({ court: true, held: {} });
    };
  /* No file is made here. The preview comes first (Export.jsx). */
  const report = kind => blocked(c) || setSheet({ report: kind }),
    waits = clientWaits(c);
  useResult('.case')('case|' + c.id, sayTotals(v));
  /* What a person told in the interview this case was opened from, while this window is open. */
  const told = interviewOf(c.id);
  const mine = v.live.some(x => x.row.entry) || v.onlyIfItStays ? ofPerson(c, p => forClient(v.consequences, p)) : [];
  /* What the figures rest on stands with them. Before there is a charge it has a place of its own. */
  const rests = <Rests v={v} c={c} onScore={() => setSheet('score')} onDay={() => setSheet('history')} />;
  const person = (
    <>
      <section class="group">
        <Row
          icon={<UserRound size={20} strokeWidth={1.75} />}
          label="About the defendant"
          detail={about(c)}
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
        {told && (
          <Row
            icon={<ClipboardList size={20} strokeWidth={1.75} />}
            label="Interview answers"
            detail="As confirmed. In this window only"
            id="interview"
            onClick={() => setSheet('interview')}
          />
        )}
      </section>
      <SavedLine from="about" v={v} />
    </>
  );
  /* The label and where the case is kept. The line under the title says the second in two words and leads here. */
  const setup = (
    <section class="setup">
      <h2>Case setup</h2>
      <div class="group pad">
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
      </div>
    </section>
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
        <h2 tabIndex={-1}>{offer ? 'Charges in the offer' : 'Charges'}</h2>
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
      {!wide && !has && sides}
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
      {/* A version of the case still holds a charge that the one on the screen took out (choice.js). */}
      {has && v.absent > 0 && (
        <p class="notice">
          {v.absent > 1 ? `${v.absent} more charges wait` : 'One more charge waits'} for the choice and{' '}
          {v.absent > 1 ? 'are' : 'is'} not in this list. <Choose />
        </p>
      )}
      {!has && (
        <div class="empty">
          <p>
            {v.absent ? (
              <>
                {v.absent > 1 ? `${v.absent} charges wait` : 'A charge waits'} for the choice. <Choose />
              </>
            ) : offer ? (
              'Add the charges in the offer.'
            ) : (
              'Add charges to see the total exposure and every consequence in one place.'
            )}
          </p>
          <button type="button" class="btn" onClick={findCharge}>
            <Plus size={18} aria-hidden="true" /> Find a charge
          </button>
          {!offer && <ScanButton />}
        </div>
      )}
      <Asides list={aside} />
    </section>
  );
  /* What comes after the charges: the offer beside them, and the plea. */
  const acts = (c.offer || has) && (
    <section class="acts">
      {(c.offer || has) && (
        <div class="group">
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
                  /* The first thing to do with a copy is to change it, so its charges come into view. The switch between the sides stands at the top. */
                  goTo(document.querySelector('.pinned h2'), 'instant');
                  /* In the largest type on the smallest phone the heading and the first row do not fit together, and the row has the next step. */
                  bring(document.querySelector('.rows .line-acts'), 'nearest', 'instant');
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
  /* An order and a contempt case stand here with no charge left. What is due today stands above the figures, and what can wait for them below. */
  const dates = reminderRow(c),
    presses = pressingOf(v).length > 0 || !!dates?.now;
  /* The questions marked “Ask now” stand below the figures. So the first heading of the page counts them and leads to the first of them. */
  const toAsk = v.duties.filter(d => d.status === 'ask').length,
    ask = toAsk > 0 && (
      <span class="head-acts">
        <button
          type="button"
          class="link to-ask"
          data-id="to-ask"
          onClick={() => goTo(document.querySelector('.first.next [data-status=ask]'))}
        >
          {toAsk} <span>{toAsk === 1 ? 'question' : 'questions'} </span>
          {nb('to ask now')}
        </button>
      </span>
    );
  const press = presses && <DoFirst id="first-case" v={v} part="now" link={ask} dates={dates?.now && dates} />;
  const next = (has || v.duties.length > 0 || dates) && (
    <>
      <DoFirst id="first-case" v={v} part="next" dates={!dates?.now && dates} />
      <DutySheets v={v} id="first-case" />
    </>
  );
  const totals = has && (
    <Summary
      v={v}
      c={c}
      aside={aside}
      wide={wide}
      link={!presses && ask}
      onScore={() => setSheet('score')}
      onDay={() => setSheet('history')}
    />
  );
  /* The counts that the lists speak for. */
  const read = v.live.filter(x => !lacksLaw(x)),
    areas = ofPerson(c, p => byArea(v.consequences, p));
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
        <section class="changes listed">
          <Listed
            label={
              v.onlyIfItStays
                ? `If the ${v.absent > 1 ? 'charges stay and bring' : 'charge stays and brings'} a conviction`
                : v.views.length < 2 && v.live.length
                ? 'If convicted'
                : !v.live.length
                ? 'Without a conviction'
                : read.length < v.views.length
                ? `If convicted on ${chargesOf(read.map(x => x.id))}`
                : aside.length
                ? 'If convicted on every calculated charge'
                : 'If convicted on every charge'
            }
            areas={areas}
            open={all}
            onFlip={() => setRows({ listed: !all })}
            onOpen={setSheet}
          />
        </section>
      )}
      {v.consequences.length > 0 && <p class="foot out">{notice()} No list of consequences is complete.</p>}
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
  /* These qualify the totals, so they stay with them, behind one row that counts them. What controls the figures stands in the card itself. */
  const open = has && v.totals && v.totals.counted.length > 0 ? openOn(v, withoutOpen(c)) : [],
    points = [
      ...(open.length > FEW ? [{ text: `Still open: ${open.join('; ')}. Each can change a figure.` }] : []),
      ...v.live
        .filter(x => x.twin)
        .map(x => ({ ...x.twin, text: [twinLine(x), x.twin.more].filter(Boolean).join(' ') })),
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
        onFlip={() => setRows({ changes: !more })}
      >
        <div class="group pad">
          {v.conditions.length > 0 && <Assumes of={countedIn(v)} />}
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
          detail={waits ? waits.row : 'PDF in plain language'}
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
          disabled={factsState(c) === 'open'}
          onChange={on => edit(x => (on ? checkFacts(x) : uncheckFacts(x)))}
        />
      </div>
      <Dots as="p" class="foot out" data-id="review-line" list={reviewParts(c)} />
      <p class="foot out">Counsel decides contested facts, the law and the client’s words.</p>
    </section>
  );
  const scan = !offer && canScan && (
    <>
      {has && <ScanRow detail="Opens a new case" />}
      <div class="group">
        <FormRow detail={isEmpty(c) ? undefined : 'Opens a new case'} />
      </div>
    </>
  );
  /* Court view opens at the page it was left on. The plea has a row of its own, so the main button always goes to the charges. */
  return (
    <div class={'screen case' + (wide ? ' two' : '')}>
      <header class="large">
        <h1 tabIndex={-1} class={label.length > 32 ? 'lengthy' : label ? 'labeled' : undefined} style={longest(label)}>
          {label || 'Case'}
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
      <Dots
        as="p"
        class="case-status"
        list={[
          !isEmpty(c) || isStored(c.id) ? (
            <button type="button" class="link" onClick={() => goTo(document.querySelector('.setup h2'))}>
              {isStored(c.id) ? 'Kept on this device' : 'Temporary, not kept'}
            </button>
          ) : (
            'Temporary workspace'
          ),
          /* Not where the day of every charge lies outside these guidelines. */
          !(v.live.length && v.live.every(lacksLaw)) && nb('8th Edition'),
        ]}
      />
      <StoreNotes />
      <WaitingNote />
      {/* What is due today, the figures with what they rest on, what to do next, and then everything that can be changed or read. Where two columns can be read, what is due today and the charges stand beside the figures. */}
      {over && <SidePin>{over}</SidePin>}
      {!wide && has && sides}
      {!wide && press}
      <div class="cols" ref={pin}>
        {wide ? (
          <>
            <div class="col">
              {press}
              <div class="stay">
                {charges}
                {acts}
              </div>
            </div>
            <div class="col">
              {has ? totals : <section class="group pad">{rests}</section>}
              {changes}
              {next}
              {take || outputs}
              {results}
              {person}
              {setup}
              {scan}
            </div>
          </>
        ) : (
          <div class="col">
            {totals}
            {changes}
            {has && next}
            {charges}
            {acts}
            {!has && next}
            {!has && <section class="group pad">{rests}</section>}
            {take || outputs}
            {results}
            {person}
            {setup}
            {scan}
          </div>
        )}
      </div>
      {sheet === 'score' ? (
        <PrsHelper onClose={close} />
      ) : sheet === 'saved' ? (
        <Saved onClose={close} />
      ) : sheet === 'about' ? (
        <About onClose={close} from="about" />
      ) : sheet === 'history' ? (
        <HistorySheet onClose={close} />
      ) : sheet === 'interview' && told ? (
        <Interview x={told} onClose={close} />
      ) : sheet === 'plea' ? (
        <PleaSheet onClose={closePlea} />
      ) : sheet === 'compare' && c.offer ? (
        <Compare c={c} onClose={close} />
      ) : sheet && sheet.outcome ? (
        <OutcomeSheet uid={sheet.outcome} view={v} onClose={close} />
      ) : sheet && sheet.report ? (
        <Export kind={sheet.report} onClose={close} onDay={() => setSheet('history')} />
      ) : sheet && sheet.list ? (
        <AreaSheet
          a={sheet}
          boards={boardsOf(c)}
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
/* The figures of a charge stand between its number and its bin. On a narrow phone, or in larger type, “December 22, 2025” is wider than that. A day moves down whole, and where the line is narrower than the day it breaks between the parts of the day, and so never inside a number. */
const Dated = ({ t }) => byDays(t).map((x, i) => (i % 2 ? <span class="whole">{x}</span> : x));
/* acts: the ways out of the offer, in a line of their own under the charge. */
function ChargeLine({ c, v, on, tail, acts }) {
  const [t, d] = v.title,
    state = stateLine(v),
    /* The figures that are the same whatever is chosen (choice.js), and those of any other charge. */
    { of, keys } = v.stands || { of: v },
    has = k => (keys ? keys.includes(k) : k !== 'maximum' || !isClosed(v)),
    ordinary = v.stands ? v.stands.ruled : v.min.ruled,
    /* What the row shows under its figures. Its spoken name has to hold all of it. */
    own = v.charge.own !== null && v.charge.own !== undefined,
    note = v.alerts.length > 0 || v.min.caution || notesFor(v, true).some(n => n.key),
    filed = filedAs(v),
    count = countName(v.charge),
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
          withoutLine(v),
          filed,
          state,
          v.ends,
          twin,
        ])}
        onClick={() => set({ open: { uid: v.uid } })}
      >
        <span class="num">{v.id}</span>
        <span class="rt">
          <b>{t}</b>
          <small>
            {count && (
              /* A name from a paper is long, so it has a line of its own. */
              <span class={'count-of' + (/^Count/.test(count) ? '' : ' long')}>
                {count}
                <i> · </i>
              </span>
            )}
            {d || nameOf(v.row)}
          </small>
          <span class="mini">
            <span>
              {/* The ruled minimum in this row is not in the range. */}
              <Whole
                t={
                  !has('range')
                    ? v.wait
                    : ordinary
                    ? rangesLine(of).replace(/^Minimum /, 'Ordinary range ')
                    : rangesLine(of)
                }
              />
            </span>
            {has('maximum') && (
              <span>
                Max <Dated t={maxLine(of).replace(/^[DLOS]/, c => c.toLowerCase())} />
              </span>
            )}
            {has('minimum') && of.min.tone === 'yes' && (
              <span class="must">
                Mandatory <Dated t={minLine(of)} />
              </span>
            )}
            {v.stands && has('range') && (
              <span>
                <Dated t={v.wait} />
              </span>
            )}
            {/* It speaks of every figure in this row, so it comes right after them. */}
            {assumes(of) && (
              <span class="soft">
                <Dated t={cap(assumes(of))} />
              </span>
            )}
            {note && <span class="soft">See the note on this line</span>}
            {own && <span class="soft">Scored at {v.charge.own}</span>}
            {v.applied.map(a => (
              <span class="soft">{a}</span>
            ))}
            {withoutLine(v) && (
              <span class="soft">
                <Dated t={withoutLine(v)} />
              </span>
            )}
          </span>
          {filed && <small class="twin">{filed}</small>}
          {state && <small class="twin">{state}</small>}
          {v.ends && <small class="twin">{nb(v.ends)}</small>}
          {twin && <small class="twin">{twin}</small>}
          <OnPaper as="small" />
        </span>
        <ChevronRight class="chev" size={18} aria-hidden="true" />
      </button>
      {tail}
      {acts}
    </div>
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
