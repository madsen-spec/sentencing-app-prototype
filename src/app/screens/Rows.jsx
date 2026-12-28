/* The charges on Case, row by row: taking one out, putting it back where it stood, and what comes after an offer was copied. */
import { flushSync } from 'preact/compat';
import { Trash2 } from 'lucide-preact';
import { removeCharge, set, state, useHeld, useStore } from '../store.js';
import { caseView, listOf, nb } from '../model.js';
import { idsOf } from '../counts.js';
import { ORDER, sayTotals } from '../spoken.js';
import { tell, tellResult } from '../voice.jsx';
import { tap, thud } from '../platform.js';

/* Which charges were taken out on this screen, with the order the rows had. Held until another tab is opened, for this case and this side. */
const NONE = { order: null, gone: {} },
  keyOf = c => c.id + '|' + (c.side === 'offer' && c.offer ? 'offer' : 'charged'),
  held = () => (state.held.rows || {})[keyOf(state.current)] || NONE;
const nameOf = v => v.title.filter(Boolean).join(': ');
const to = id => document.querySelector(`[data-id="${CSS.escape(id)}"]`)?.focus();

/* Takes a charge out of the side on the screen and leaves a row with its Undo in its place. */
export function takeOut(uid) {
  const c = state.current,
    v = caseView(c).views.find(x => x.uid === uid),
    was = held(),
    now = listOf(c).map(x => x.uid),
    order = was.order ? [...was.order, ...now.filter(x => !was.order.includes(x))] : now,
    side = c.side === 'offer' && c.offer ? 'the offer' : 'the case';
  if (!v) return;
  /* Taking a filed charge out of the offer ends its part of the sentence and nothing else. */
  const more =
      side === 'the offer' && idsOf(c.charges).includes(v.id)
        ? `Filed charge ${v.id} is out of the offer’s sentence. Check any earlier deadlines.`
        : '',
    row = { title: v.title, side, more };
  removeCharge(uid, {
    order,
    say: (text, undo) => {
      row.undo = undo;
    },
  });
  set({
    held: {
      ...state.held,
      rows: { ...state.held.rows, [keyOf(c)]: { order, gone: { ...was.gone, [uid]: row } } },
    },
  });
  tell(`${nameOf(v)}: removed from ${side}${more && '. ' + more}`);
  /* Case may only come to the screen now, so it has no earlier result to compare with. */
  tellResult('.case', sayTotals(caseView(state.current), ORDER) || 'No charge is left');
}
/* Takes a charge out, and leaves the focus on its Undo. */
const remove = uid => {
  thud();
  flushSync(() => takeOut(uid));
  to('undo-' + uid);
};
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
    rows = all.filter(u => here.includes(u) || gone[u]);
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
                {g.title[1] && g.title[1] + '. '}Removed from {g.side}
                {g.more && '. ' + nb(g.more)}
              </small>
              {g.more && (
                <button type="button" class="link" onClick={onCompare}>
                  Compare totals
                </button>
              )}
            </span>
            <button
              type="button"
              class="add undo"
              data-id={'undo-' + uid}
              aria-label={'Undo, ' + g.title.filter(Boolean).join(': ')}
              onClick={() => {
                thud();
                flushSync(g.undo);
                to(edit || v.side === 'offer' ? 'out-' + uid : uid);
                tell(`${g.title.filter(Boolean).join(': ')}: back in ${g.side}`);
              }}
            >
              Undo
            </button>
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
