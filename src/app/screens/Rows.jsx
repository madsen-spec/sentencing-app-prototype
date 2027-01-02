/* The charges on Case, row by row: taking one out, putting it back where it stood, and what comes after an offer was copied. */
import { flushSync } from 'preact/compat';
import { useMemo } from 'preact/hooks';
import { Trash2 } from 'lucide-preact';
import { removeCharge, set, state, useHeld, useStore } from '../store.js';
import { cap, caseView, countName, listOf, nb } from '../model.js';
import { idsOf } from '../counts.js';
import { sayCount, sayTotals } from '../spoken.js';
import { tell, tellResult } from '../voice.jsx';
import { bring, tap, thud } from '../platform.js';
import { dayLines } from '../paper.js';
import { leftAside } from '../settle.js';
import { Stamp } from '../ui.jsx';
import { Moves, changedFigures, compared } from './Moves.jsx';

/* Which charges were taken out on this screen, with the order the rows had. Held until another tab is opened, for this case and this side. */
const NONE = { order: null, gone: {} },
  keyOf = c => c.id + '|' + (c.side === 'offer' && c.offer ? 'offer' : 'charged'),
  held = () => (state.held.rows || {})[keyOf(state.current)] || NONE;
const nameOf = v => v.title.filter(Boolean).join(': '),
  /* In an offer the number tells a charge apart from another one of the same name, and among the charges as filed what the papers call it. */
  spoken = g => (g.id ? `charge ${g.id}, ` : g.count ? g.count + ', ' : '') + nameOf(g);
const by = id => document.querySelector(`[data-id="${CSS.escape(id)}"]`),
  to = id => by(id)?.focus();

/* Takes a charge out of the side on the screen and leaves a row with its Undo in its place. */
function leave(uid) {
  const c = state.current,
    v = caseView(c).views.find(x => x.uid === uid),
    was = held(),
    now = listOf(c).map(x => x.uid),
    order = was.order ? [...was.order, ...now.filter(x => !was.order.includes(x))] : now,
    offer = c.side === 'offer' && !!c.offer,
    side = offer ? 'the offer' : 'the case';
  if (!v) return;
  /* Taking a filed charge out of the offer ends its part of the sentence and nothing else. */
  const more = offer && idsOf(c.charges).includes(v.id) ? 'Check any earlier deadlines.' : '',
    paper = !offer && countName(v.charge),
    row = { title: v.title, id: offer && v.id, paper, count: paper && sayCount(v), side, more },
    /* The charge that left last stands last, also when it was here before. */
    { [uid]: before, ...rest } = was.gone;
  removeCharge(uid, {
    order,
    say: (text, undo) => {
      row.undo = undo;
    },
  });
  set({
    held: {
      ...state.held,
      rows: { ...state.held.rows, [keyOf(c)]: { order, gone: { ...rest, [uid]: row } } },
    },
  });
  tell(cap(`${spoken(row)}: removed from ${side}${more && '. ' + more}`));
  /* Case may only come to the screen now, so it has no earlier result to compare with. */
  tellResult('.case', sayTotals(caseView(state.current)) || 'No charge is left');
}
/* The same from its row or from its own page. The focus goes to its Undo, and what stands in its row comes into view as far as Undo can stay there. */
export function takeOut(uid) {
  flushSync(() => leave(uid));
  const undo = by('undo-' + uid);
  undo?.focus();
  bring(undo?.parentElement, 'nearest', 'instant', undo);
  /* In very large letters the row can be higher than the window. Then its Undo counts. */
  bring(undo, 'nearest', 'instant');
}
const remove = uid => {
  thud();
  takeOut(uid);
};
/* The first two figures that move. The sheet has all of them. No figure stands here without the notice that the sheet has above it. */
function FirstMoves({ x, c }) {
  if (x.merged.length > 0 || dayLines(x.a, x.b).length > 0 || leftAside(c, 'charged'))
    return <p>A notice goes with these totals. Read it under “Compare totals.”</p>;
  const { changed, lines } = changedFigures(x.figures),
    labels = [...new Set(changed.map(l => l.label))],
    more = labels.length - 2,
    rest = [
      more > 0 && `${more} more main ${more > 1 ? 'figures change' : 'figure changes'}.`,
      ...x.counts,
      lines.some(l => l.other) && 'Conditions or alternatives also differ.',
    ].filter(Boolean);
  return (
    <>
      <p class="who">{changed.length ? 'As charged, then with the offer now:' : 'No main figure changes.'}</p>
      <Moves x={x} lines={changed.filter(l => labels.indexOf(l.label) < 2)} brief />
      {rest.length > 0 && <p class="same">{nb(rest.join(' '))}</p>}
      <Stamp />
    </>
  );
}
/* What the offer comes to without the charge, under the row of the one that left last. */
function OfferNow({ c, onCompare }) {
  const x = useMemo(() => compared(c), [c]);
  return (
    <div class="offer-now">
      {x.empty && <p>{nb(x.empty)}</p>}
      {x.figures.length > 0 && <FirstMoves x={x} c={c} />}
      <button type="button" class="link" onClick={onCompare}>
        Compare totals
      </button>
    </div>
  );
}
/* The two ways out of the offer, on the row of the charge itself [C06]. The line under the list says what they leave open. */
export function OfferActs({ v, onOutcome }) {
  const name = `charge ${v.id}, ${nameOf(v)}`;
  return (
    <div class="line-acts">
      <button type="button" class="link" data-outcome={v.id} aria-label={`Change outcome, ${name}`} onClick={onOutcome}>
        Change outcome
      </button>
      <button
        type="button"
        class="link"
        data-id={'out-' + v.uid}
        aria-label={`Remove from offer, ${name}`}
        aria-describedby="keeps"
        onClick={() => remove(v.uid)}
      >
        Remove from offer
      </button>
    </div>
  );
}
/* line(v, tail) draws one charge. tail stands at the end of the row, where its state is otherwise. after: what the rows together leave open. onCompare: opens the two sides beside each other. */
export function ChargeRows({ v, line, after, onCompare }) {
  useStore();
  const [on] = useHeld('edit', false),
    edit = on && v.side !== 'offer',
    { order, gone } = held(),
    here = v.views.map(x => x.uid),
    all = order ? [...order, ...here.filter(u => !order.includes(u))] : here,
    rows = all.filter(u => here.includes(u) || gone[u]),
    last = Object.keys(gone)
      .filter(u => !here.includes(u))
      .pop();
  if (!rows.length) return null;
  return (
    <div class="group rows">
      {rows.map(uid => {
        const x = v.views.find(y => y.uid === uid),
          g = gone[uid];
        if (x)
          return line(
            x,
            edit && (
              <button
                type="button"
                class="add danger"
                data-id={'out-' + uid}
                aria-label={`Remove charge ${x.id}, ${nameOf(x)}`}
                onClick={() => remove(uid)}
              >
                <Trash2 size={18} aria-hidden="true" />
              </button>
            ),
          );
        return (
          <div class="taken-out" key={uid}>
            <span class="rt">
              <b>{g.title[0]}</b>
              <small>
                {g.id
                  ? `Charge ${g.id}, removed from ${g.side}. ${g.more}`.trim()
                  : [g.title[1], g.paper, 'Removed from ' + g.side].filter(Boolean).join('. ')}
              </small>
            </span>
            <button
              type="button"
              class="add undo"
              data-id={'undo-' + uid}
              aria-label={'Undo, ' + spoken(g)}
              onClick={() => {
                thud();
                flushSync(g.undo);
                to(edit || v.side === 'offer' ? 'out-' + uid : uid);
                tell(cap(`${spoken(g)}: back in ${g.side}`));
              }}
            >
              Undo
            </button>
            {g.id && uid === last && <OfferNow c={state.current} onCompare={onCompare} />}
          </div>
        );
      })}
      {after}
    </div>
  );
}
/* The switch between reading the rows and taking charges out of them. */
export function EditRows() {
  const [edit, setEdit] = useHeld('edit', false);
  return (
    <button
      type="button"
      class="link"
      data-id="edit-rows"
      aria-label={edit ? 'Done, stop removing charges' : 'Edit, remove charges'}
      onClick={() => {
        tap();
        setEdit(!edit);
      }}
    >
      {edit ? 'Done' : 'Edit'}
    </button>
  );
}
const same = (a, b) => JSON.stringify({ ...a, uid: 0 }) === JSON.stringify({ ...b, uid: 0 });
/* While the offer is still a copy, there is nothing to compare. This says so for as long as it is true. */
export function Copied({ c }) {
  const n = c.charges.length;
  if (c.side !== 'offer' || !c.offer || !n || c.offer.length !== n || !c.offer.every((x, i) => same(x, c.charges[i])))
    return null;
  return (
    <p class="copied">
      The offer is a copy of the {n > 1 ? n + ' charges' : 'charge'}. Open {n > 1 ? 'one' : 'it'} to change it
      {n > 1 && ', or remove one'}.
    </p>
  );
}
