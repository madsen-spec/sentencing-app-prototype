import { useState } from 'preact/hooks';
import {
  ArrowLeftRight,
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
  setPrs,
  setPage,
  newCase,
  openCase,
  deleteCase,
  caseName,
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
  isDui,
  isRaised,
  chargesOf,
  bareNote,
  cap,
  pleaPage,
} from '../model.js';
import { FLAGS, JOBS, SUBJECTS } from '../areas.js';
import { DRAFT } from '../data.js';
import { PrsStrip, ConsequenceRow, Fold, Notes, Segmented, Sheet, Row, Whole, Years } from '../ui.jsx';
import { AreaSheet } from './AreaSheet.jsx';
import { Compare } from './Compare.jsx';
import { PrsHelper } from './Guide.jsx';
import { backup, bring, native, tap } from '../platform.js';
import { makeReport } from '../report.js';

const findCharge = () => {
  set({ tab: 'charges', open: null, query: '' });
  setTimeout(() => document.querySelector('input[type=search]')?.focus(), 40);
};
const REPORT = { short: 'Short report', full: 'Full report', client: 'Client summary' };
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
  const s = useStore(),
    c = s.current,
    v = caseView(c),
    [sheet, setSheet] = useHeld('case', null),
    [busy, setBusy] = useState(false),
    [more, setMore] = useHeld('changes', !!wide),
    has = v.views.length > 0,
    offer = v.side === 'offer',
    close = () => setSheet(null);
  const report = async kind => {
    if (busy) return;
    setBusy(kind);
    try {
      await makeReport(kind, c, v);
      if (!native) toast(`${REPORT[kind]} made. Look in your downloads.`);
    } catch (e) {
      console.error(e);
      toast(
        e.say ||
          (native
            ? 'The PDF could not be made. Try again.'
            : 'The PDF could not be made. Check your connection, reload the page and try again.'),
      );
    } finally {
      setBusy(false);
    }
  };
  const raised = v.views.some(isRaised),
    dui = v.views.some(isDui),
    mine = v.live.some(x => x.row.entry) ? forClient(v.consequences, c.profile) : [],
    who = about(c.profile);
  const top = (
    <>
      <section class="group pad">
        <label class="field">
          <span>Case name</span>
          <input
            type="text"
            value={c.label}
            maxLength={40}
            placeholder={__WEB_TEST__ ? 'A made-up name' : 'Initials or a short label'}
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
        </label>
        <div class="field">
          <div class="head">
            <span>Prior record score</span>
            <button type="button" class="link" onClick={() => setSheet('score')}>
              Work it out
            </button>
          </div>
          <PrsStrip value={c.prs} onChange={setPrs} />
        </div>
        {+c.prs > 0 && (dui || raised) && (
          <p class="foot warn">
            {dui &&
              'Prior DUI convictions are left out of the score for a DUI charge. If that lowers it, open the DUI charge and score it separately. '}
            {raised && 'Leave out any earlier offense that raised the grade or maximum of one of these charges. '}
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
      </section>
    </>
  );
  const charges = (
    <section>
      <div class="head">
        <h2>Charges</h2>
        {has && (
          <button type="button" class="link" onClick={findCharge}>
            Add
          </button>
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
            ['charged', 'As charged'],
            ['offer', 'Offer'],
          ]}
          onChange={setSide}
        />
      )}
      {has ? (
        <div class="group">
          {v.views.map(x => (
            <ChargeLine v={x} on={s.open?.uid === x.uid} many={v.views.length > 1} />
          ))}
        </div>
      ) : (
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
                toast('Charges copied to the offer. Open one to change or remove it.');
                setTimeout(() => bring(document.querySelector('.case .segmented')));
              }
            }}
          />
          {v.live.length > 0 && (
            <Row
              icon={<ListChecks size={20} strokeWidth={1.75} />}
              label="Plea colloquy"
              detail="What the record must show, with these figures"
              id="plea"
              onClick={() => {
                tap();
                setPage(pleaPage(v));
                set({ court: true });
              }}
            />
          )}
        </div>
      )}
    </section>
  );
  const totals = has && <Totals v={v} />;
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
        <section>
          <h2>
            {v.views.length < 2
              ? 'If convicted'
              : v.left.length
              ? 'If convicted on the checked charges'
              : 'If convicted on every charge'}
          </h2>
          <div class="group">
            {byArea(v.consequences, c.profile).map(a => (
              <ConsequenceRow a={a} onOpen={() => setSheet(a)} />
            ))}
          </div>
          <p class="foot out">{DRAFT} No list of consequences is complete.</p>
        </section>
      )}
      {v.bare.length > 0 && <p class="notice">{bareNote(v)}</p>}
    </>
  );
  /* These qualify the totals, so they stay with them: folded on a phone, open on a tablet. */
  const points = [...v.conditions.map(f => ({ ...f, text: `${cap(chargesOf(f.ids))}: ${floorText(f)}` })), ...v.notes];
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
      <p class="foot out">Check a charge to make a report.</p>
    </section>
  );
  const outputs = v.live.length > 0 && (
    <section class="outputs">
      <h2>Reports</h2>
      <div class="group">
        <Row
          icon={<FileText size={20} strokeWidth={1.75} />}
          label="Short report"
          detail={busy === 'short' ? 'Making the PDF…' : 'PDF with every figure and one line per area'}
          onClick={() => report('short')}
        />
        <Row
          icon={<Files size={20} strokeWidth={1.75} />}
          label="Full report"
          detail={busy === 'full' ? 'Making the PDF…' : 'PDF with every rule, relief and citation'}
          onClick={() => report('full')}
        />
        <Row
          icon={<UserRound size={20} strokeWidth={1.75} />}
          label="Client summary"
          detail={busy === 'client' ? 'Making the PDF…' : 'PDF in plain language'}
          onClick={() => report('client')}
        />
      </div>
    </section>
  );
  /* Court view opens at the page it was left on. The plea has a row of its own, so the main button always goes to the charges. */
  return (
    <div class={'screen case' + (wide ? ' two' : '')}>
      <header class="large">
        <h1 tabIndex={-1}>{c.label.trim() || 'Case'}</h1>
        <div class="large-acts">
          {v.live.length > 0 && (
            <button
              type="button"
              class="act"
              data-id="court"
              onClick={() => {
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
      {/* On a phone everything runs in the order it is asked about. On a tablet the answers fill the second column. */}
      {wide ? (
        <div class="cols">
          <div class="col">
            {top}
            {has && charges}
          </div>
          <div class="col">
            {!has && charges}
            {totals}
            {changes}
            {results}
            {take || outputs}
          </div>
        </div>
      ) : (
        <>
          {top}
          {charges}
          {totals}
          {changes}
          {results}
          {take || outputs}
        </>
      )}
      {sheet === 'score' ? (
        <PrsHelper onClose={close} />
      ) : sheet === 'saved' ? (
        <Saved onClose={close} />
      ) : sheet === 'about' ? (
        <About c={c} onClose={close} />
      ) : sheet === 'compare' && c.offer ? (
        <Compare c={c} onClose={close} />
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
function ChargeLine({ v, on, many }) {
  const [t, d] = v.title;
  return (
    <div class={'line' + (v.counted ? '' : ' out')}>
      <button
        type="button"
        class="line-main"
        data-id={v.uid}
        aria-current={on ? 'true' : undefined}
        onClick={() => set({ open: { uid: v.uid } })}
      >
        <span class="num">{v.id}</span>
        <span class="rt">
          <b>{t}</b>
          <small>{[v.charge.count && 'Count ' + v.charge.count, d || nameOf(v.row)].filter(Boolean).join(' · ')}</small>
          <span class="mini">
            <span>
              <Whole t={rangeLine(v)} />
            </span>
            <span>Max {nb(v.max.replace(/^[DLOS]/, c => c.toLowerCase()))}</span>
            {v.min.tone === 'yes' && <span class="must">Mandatory {nb(v.min.text)}</span>}
            {(v.alerts.length > 0 || v.min.caution || notesFor(v, true).some(n => n.key)) && (
              <span class="soft">See the note on this line</span>
            )}
            {v.charge.own !== null && v.charge.own !== undefined && <span class="soft">Scored at {v.charge.own}</span>}
            {v.applied.map(a => (
              <span class="soft">{a}</span>
            ))}
          </span>
          {v.twin && !v.counted && v.charge.counted !== false && (
            <small class="twin">
              {v.twin.text}
              {v.twin.open && ' ' + v.twin.brief}
            </small>
          )}
        </span>
        <ChevronRight class="chev" size={18} aria-hidden="true" />
      </button>
      {many && (
        <label class="tick">
          <input
            type="checkbox"
            checked={v.counted}
            aria-label={`Count charge ${v.id}`}
            onChange={e => {
              const x = e.currentTarget.checked;
              edit(k => {
                (k.side === 'offer' && k.offer ? k.offer : k.charges).find(q => q.uid === v.uid).counted = x;
              });
            }}
          />
        </label>
      )}
    </div>
  );
}
function Totals({ v }) {
  const t = v.totals;
  if (!t || !t.rows.length || !t.counted.length) return <p class="notice">Check at least one charge to see totals.</p>;
  const one = t.counted.length === 1,
    get = k => t.rows.find(r => r.key === k),
    order = ['maximum', 'range', 'probation', 'minimum', 'fine'];
  const rows = order.map(get).filter(Boolean),
    same = rows.every(r => r.both || r.together === r.apart);
  return (
    <section class="totals">
      <h2>
        {one ? 'Exposure' : 'Total exposure'}
        {v.side === 'offer' && ' with the offer'}
      </h2>
      <div class="total-card">
        {!same && (
          <div class="tr th" aria-hidden="true">
            <span />
            <span>Concurrent</span>
            <span>Consecutive</span>
          </div>
        )}
        {rows.map(r => (
          <div class={'tr ' + r.key}>
            <span class="k">{r.label.replace(', added together', '')}</span>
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
      {t.left.length > 0 && <p class="foot out">Not counted: {chargesOf(t.left)}.</p>}
    </section>
  );
}
function About({ c, onClose }) {
  const p = c.profile;
  return (
    <Sheet title="About the defendant" sub="Adds a section for this person here and in the reports." onClose={onClose}>
      <div class="group pad">
        <div class="chips">
          {FLAGS.map(f => (
            <button
              type="button"
              class="chip"
              aria-pressed={!!p[f.id]}
              onClick={() => {
                tap();
                edit(x => {
                  x.profile[f.id] = !x.profile[f.id];
                });
              }}
            >
              {f.label}
            </button>
          ))}
        </div>
        {p.licensed && (
          <Boards
            value={p.boards || []}
            onChange={b =>
              edit(x => {
                x.profile.boards = b;
              })
            }
          />
        )}
      </div>
      <button type="button" class="btn full" onClick={() => window.__closeSheet()}>
        Done
      </button>
    </Sheet>
  );
}
function Boards({ value, onChange }) {
  return (
    <div class="field">
      <label>
        <span>License or job</span>
        <select
          value=""
          onChange={e => {
            const b = e.currentTarget.value;
            if (b) onChange([...new Set([...value, b])]);
            e.currentTarget.value = '';
          }}
        >
          <option value="">{value.length ? 'Add another license or job' : 'Choose a license or job'}</option>
          <optgroup label="State licensing boards">
            {boards
              .filter(b => !value.includes(b.slug))
              .map(b => (
                <option value={b.slug}>{b.name}</option>
              ))}
          </optgroup>
          <optgroup label="Other licenses and jobs">
            {JOBS.filter(j => !value.includes('job:' + j)).map(j => (
              <option value={'job:' + j}>{SUBJECTS[j]}</option>
            ))}
          </optgroup>
        </select>
      </label>
      {value.length > 0 && (
        <div class="chips">
          {value.map(slug => (
            <button
              type="button"
              class="chip on"
              aria-label={'Remove ' + boardName(slug)}
              onClick={() => onChange(value.filter(x => x !== slug))}
            >
              {boardName(slug)} ×
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
/* The list is taken once. A deleted case keeps its row, with its own Undo, so nothing moves under the finger. */
function Saved({ onClose }) {
  const s = useStore(),
    [list] = useState(() => s.cases),
    [undo, setUndo] = useState({});
  return (
    <Sheet
      title="Saved cases"
      sub={'Saved on this device. ' + backup + ' Name a case to find it again.'}
      onClose={onClose}
    >
      {list.length ? (
        <div class="group">
          {list.map(c =>
            undo[c.id] ? (
              <div class="line" key={c.id}>
                <span class="line-main">
                  <span class="rt">
                    <b>{caseName(c)}</b>
                    <small>Deleted</small>
                  </span>
                </span>
                <button
                  type="button"
                  class="add undo"
                  aria-label={'Undo, ' + caseName(c)}
                  onClick={() => {
                    undo[c.id]();
                    setUndo({ ...undo, [c.id]: null });
                  }}
                >
                  Undo
                </button>
              </div>
            ) : (
              <div class="line" key={c.id}>
                <button
                  type="button"
                  class="line-main"
                  onClick={() => {
                    openCase(c.id);
                    set({ open: null, tab: 'case' });
                    window.__closeSheet();
                  }}
                >
                  <span class="rt">
                    <b>{caseName(c)}</b>
                    <small>
                      {c.charges.length} {c.charges.length === 1 ? 'charge' : 'charges'}
                      {c.offer ? ', with an offer' : ''}
                      {c.id === s.current.id ? ', open now' : ''}
                    </small>
                  </span>
                </button>
                <button
                  type="button"
                  class="add danger"
                  aria-label={'Delete ' + caseName(c)}
                  onClick={() => setUndo({ ...undo, [c.id]: deleteCase(c.id) })}
                >
                  <Trash2 size={18} />
                </button>
              </div>
            ),
          )}
        </div>
      ) : (
        <div class="empty">
          <p>No saved cases yet.</p>
        </div>
      )}
    </Sheet>
  );
}
