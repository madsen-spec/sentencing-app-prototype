/* The charges on Case, row by row: taking one out, putting it back where it stood, and what comes after an offer was copied. */
import { flushSync } from 'preact/compat';
import { Trash2 } from 'lucide-preact';
import { removeCharge, set, state, useHeld, useStore } from '../store.js';
import { caseView, listOf } from '../model.js';
import { sayTotals } from '../spoken.js';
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
  const row = { title: v.title, side };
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
  tell(`${nameOf(v)}: removed from ${side}`);
  /* Case may only come to the screen now, so it has no earlier result to compare with. */
  tellResult('.case', sayTotals(caseView(state.current)) || 'No charge is left');
}
/* line(v, tail) draws one charge. tail stands at the end of the row, where its state is otherwise. after: what the rows together leave open. */
export function ChargeRows({ v, line, after }) {
  useStore();
  const [edit] = useHeld('edit', false),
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
                onClick={() => {
                  thud();
                  flushSync(() => takeOut(uid));
                  to('undo-' + uid);
                }}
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
              </small>
            </span>
            <button
              type="button"
              class="add undo"
              data-id={'undo-' + uid}
              aria-label={'Undo, ' + g.title.filter(Boolean).join(': ')}
              onClick={() => {
                thud();
                flushSync(g.undo);
                to(edit ? 'out-' + uid : uid);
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
  const [edit, setEdit] = useHeld('edit', false),
    n = c.charges.length;
  if (c.side !== 'offer' || !c.offer || !n || c.offer.length !== n || !c.offer.every((x, i) => same(x, c.charges[i])))
    return null;
  return (
    <p class="copied">
      The offer is a copy of the {n > 1 ? n + ' charges' : 'charge'}. Open {n > 1 ? 'one' : 'it'} to change it
      {n > 1 && ', or remove one'}.
      {!edit && (
        <>
          {' '}
          <button
            type="button"
            class="link"
            onClick={() => {
              tap();
              flushSync(() => setEdit(true));
              document.querySelector('.rows [data-id^="out-"]')?.focus({ preventScroll: true });
            }}
          >
            Edit charges
          </button>
        </>
      )}
    </p>
  );
}
