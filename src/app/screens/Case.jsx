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
  boardName,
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
  BASIS,
} from '../model.js';
import { FLAGS } from '../areas.js';
import { notice } from '../approval.js';
import { isClosed } from '../currency.js';
import { PrsStrip, ConsequenceRow, Fold, LeftOut, Notes, Segmented, Sheet, Row, Whole, Years } from '../ui.jsx';
import { AreaSheet } from './AreaSheet.jsx';
import { Compare } from './Compare.jsx';
import { PrsHelper } from './Guide.jsx';
import { About } from './About.jsx';
import { HistorySheet, historyLine } from './Answers.jsx';
import { DoFirst, useMinute } from './DoFirst.jsx';
import { Shut, openFigures } from './Currency.jsx';
import { PleaSheet, pleaLine } from './PleaSheet.jsx';
import { EventAsk, OutcomeSheet, StateButton, stateLine } from './Outcome.jsx';
import { Export } from './Export.jsx';
import { KeptLine, StoreNotes } from './Kept.jsx';
import { Asides, EarlierRow, WaitingNote, blocked } from './Settle.jsx';
import { notInTotals, twinLine } from '../ended.js';
import { asides } from '../settle.js';
import { backup, bring, native, tap } from '../platform.js';
import { newSearch as findCharge } from '../place.js';
import { longest, usePin } from '../room.js';
import { ChargeRows, Copied, EditRows } from './Rows.jsx';
import { sayRow, sayTo, sayTotals } from '../spoken.js';
import { useResult } from '../voice.jsx';

const many = n => (n ? `${n} ${n > 1 ? 'charges' : 'charge'}` : 'no charges');
/* “Not a U.S. citizen, owns firearms, nursing” */
const about = p => {
  const l = FLAGS.filter(f => p[f.id] && !(f.id === 'licensed' && (p.boards || []).length))
    .map(f => f.label)
    .concat(p.licensed ? (p.boards || []).map(boardName) : []);
  return l.length
    ? cap(
        l.map((t, i) => (i && !/^(U\.S|Medicare|EMS)/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t)).join(', '),
      )
    : '';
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
    pin = usePin(),
    offer = v.side === 'offer',
    close = () => setSheet(null);
  /* No file is made here. The preview comes first (Export.jsx). */
  const report = kind => blocked(c) || setSheet({ report: kind });
  useResult('.case')('case|' + c.id, sayTotals(v));
  const raised = v.views.some(isRaised),
    dui = v.views.some(isDui),
    mine = v.live.some(x => x.row.entry) ? forClient(v.consequences, c.profile) : [],
    who = about(c.profile);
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
          detail={who || 'Citizenship, firearms, licenses, work and family'}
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
    </>
  );
  const charges = (
    <section class="pinned">
      <div class="head">
        <h2>Charges</h2>
        {has && (
          <span class="head-acts">
            <button type="button" class="link" aria-label={'Add a charge to ' + sayTo(c)} onClick={findCharge}>
              Add
            </button>
            <EditRows />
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
      {c.offer && (
        <Segmented
          label="Which charges"
          value={v.side}
          options={[
            ['charged', 'As charged', many(c.charges.length)],
            ['offer', 'Offer', many(c.offer.length)],
          ]}
          onChange={setSide}
        />
      )}
      <Copied c={c} />
      <ChargeRows
        v={v}
        line={(x, tail) => (
          <ChargeLine
            key={x.uid}
            c={c}
            v={x}
            on={s.open?.uid === x.uid}
            tail={tail || <StateButton v={x} onClick={() => setSheet({ outcome: x.uid })} />}
          />
        )}
        after={<EventAsk asks={v.events} onEach={id => setSheet({ outcome: v.views.find(x => x.id === id).uid })} />}
      />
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
                  bring(document.querySelector('.copied button'));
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
              detail="What Rule 590 asks the record to show"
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
    </section>
  );
  /* An order and a contempt case stand here with no charge left. */
  const first = (has || v.duties.length > 0) && <DoFirst id="first-case" v={v} />;
  const totals = has && <Totals v={v} aside={aside} />;
  /* The counts that the lists speak for. */
  const read = v.live.filter(x => !isClosed(x));
  const results = (
    <>
      {mine.length > 0 && (
        <section>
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
        <About onClose={close} />
      ) : sheet === 'history' ? (
        <HistorySheet onClose={close} />
      ) : sheet === 'plea' ? (
        <PleaSheet onClose={close} />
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
function ChargeLine({ c, v, on, tail }) {
  const [t, d] = v.title,
    state = stateLine(v),
    /* What the row shows under its figures. Its spoken name has to hold all of it. */
    own = v.charge.own !== null && v.charge.own !== undefined,
    note = v.alerts.length > 0 || v.min.caution || notesFor(v, true).some(n => n.key),
    twin =
      v.twin && nb([v.twin.line, v.twin.open && (v.twin.known || v.counted) && v.twin.brief].filter(Boolean).join(' '));
  return (
    <div class={'line' + (v.counted ? '' : ' out')}>
      <button
        type="button"
        class="line-main"
        data-id={v.uid}
        aria-current={on ? 'true' : undefined}
        aria-label={sayRow(v, c, [
          note && 'See the note on this line',
          own && 'Scored at ' + v.charge.own,
          ...v.applied,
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
          {state && <small class="twin">{state}</small>}
          {twin && <small class="twin">{twin}</small>}
        </span>
        <ChevronRight class="chev" size={18} aria-hidden="true" />
      </button>
      {tail}
    </div>
  );
}
function Totals({ v, aside }) {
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
