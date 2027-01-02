import { flushSync } from 'preact/compat';
import { useEffect } from 'preact/hooks';
import { CircleCheck, CircleQuestionMark, CircleSlash, Merge } from 'lucide-preact';
import { dropDraft, edit, state as live, toast, useDraft } from '../store.js';
import { listOf, nb, cap, chargesOf, fullName, ifMerged } from '../model.js';
import { LETTERS, OUTCOMES, idsOf, outcomeOf, stateOf } from '../counts.js';

import { tap } from '../platform.js';
import { Choices, Cite, DraftSheet } from '../ui.jsx';

const ICON = { withdrawn: CircleSlash, acquitted: CircleSlash, merged: Merge, unknown: CircleQuestionMark };
/* The button at the end of a charge line: how the charge ended, and the way to change it. */
export function StateButton({ v, onClick }) {
  const Icon = ICON[v.outcome] || (v.counted ? CircleCheck : Merge);
  return (
    <button
      type="button"
      class={'state ' + (v.outcome || (v.counted ? 'in' : 'twin'))}
      data-outcome={v.id}
      aria-label={`Charge ${v.id}: ${stateOf(v.outcome) || 'convicted or still open'}${
        v.counted ? '' : ', not in the totals'
      }. Change`}
      onClick={onClick}
    >
      <Icon size={22} strokeWidth={1.75} aria-hidden="true" />
    </button>
  );
}
/* What is said under the name of a charge that is not simply counted. */
export const stateLine = v => {
  const s = stateOf(v.outcome);
  return v.outcome === 'merged'
    ? `${cap(s)}. In the consequences, not in the totals.`
    : v.outcome === 'unknown'
    ? `${cap(s)}.${v.both ? ' The totals show both.' : v.row.none ? '' : ' The figures are for a conviction.'}`
    : v.outcome === 'own'
    ? ''
    : s
    ? `${cap(s)}. In no total.`
    : '';
};
/* Every other charge that could share the event of this one, and the letters in use. */
const event = c => (c.facts || {}).event || '';
export const setEvent = (c, letter) => {
  const { event: gone, ...rest } = c.facts || {};
  c.facts = letter ? { ...rest, event: letter } : rest;
};
/* How one charge ended, and which event it came from. Nothing changes until Save. */
export function OutcomeSheet({ uid, view, onClose }) {
  const c = live.current,
    list = listOf(c),
    x = list.find(q => q.uid === uid),
    v = view.views.find(q => q.uid === uid),
    [d, change] = useDraft('outcome-draft', { outcome: x ? outcomeOf(x) : '', event: x ? event(x) : '' }),
    gone = !x || !v;
  /* Another window took the charge out. If it comes back there, this does not open again by itself. */
  useEffect(() => {
    if (!gone) return;
    dropDraft('outcome-draft');
    onClose();
  }, [gone]);
  if (gone) return null;
  const ids = idsOf(list),
    word = v.event,
    others = view.views.filter(q => q.uid !== uid && q.event === word),
    ask = word && (others.length > 0 || d.event),
    said = others.map(q => `charge ${q.id}: ${event(q.charge) ? `${word} ${event(q.charge)}` : 'not known'}`);
  return (
    <DraftSheet
      title={`How did charge ${v.id} end?`}
      sub={nb(fullName(v))}
      draft="outcome-draft"
      onClose={onClose}
      onSave={() => {
        edit(k => {
          const q = listOf(k).find(z => z.uid === uid);
          delete q.counted;
          if (d.outcome) q.outcome = d.outcome;
          else delete q.outcome;
          setEvent(q, d.event);
        });
        tap();
      }}
    >
      <Choices
        label={`How charge ${v.id} ended`}
        value={d.outcome}
        /* A sentence of its own is worth saying only beside a count from the same event. */
        options={OUTCOMES.filter(([k]) => k !== 'own' || ask || d.outcome === k).map(([k, words, , why]) => [
          k,
          words,
          why,
        ])}
        onChange={t =>
          change(z => {
            z.outcome = t;
          })
        }
      />
      {d.outcome === 'merged' &&
        ifMerged(c, uid).map(n => (
          <p class="notice stop after" role="status">
            {nb(n.text)} <Cite cite={n.cite} url={n.url} />
          </p>
        ))}
      {ask && (
        <section class="group pad after">
          <div class="switch-row stack">
            <span>
              <b id="which-event">Which {word}?</b>
              <small>
                Charges with the same letter came from one {word}.{said.length > 0 && ` Now, ${said.join('; ')}.`}
              </small>
            </span>
            <div class="chips" role="group" aria-labelledby="which-event">
              {['', ...LETTERS.slice(0, Math.max(2, Math.min(LETTERS.length, others.length + 1)))].map(l => (
                <button
                  type="button"
                  class="chip"
                  aria-pressed={d.event === l}
                  onClick={() => {
                    tap();
                    change(z => {
                      z.event = l;
                    });
                  }}
                >
                  {l ? `${cap(word)} ${l}` : 'Not known'}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}
    </DraftSheet>
  );
}
/* Charges 1 and 2: one drive, or separate drives? One tap answers it for all of them, and Undo takes the answer back. A charge that fits several of the drives entered needs its own answer (which). */
export function EventAsk({ asks, onEach }) {
  const answer = (a, one) => {
    const was = structuredClone(live.current);
    tap();
    flushSync(() => {
      edit(k => {
        const list = listOf(k),
          ids = idsOf(list),
          mine = list.filter((_, i) => a.ids.includes(ids[i])),
          taken = new Set(list.map(event).filter(Boolean)),
          free = () => {
            const l = LETTERS.find(l => !taken.has(l)) || LETTERS[LETTERS.length - 1];
            taken.add(l);
            return l;
          };
        const shared = one && (mine.map(event).find(Boolean) || free());
        mine.filter(q => !event(q)).forEach(q => setEvent(q, one ? shared : free()));
      });
      toast(`${cap(chargesOf(a.ids))}: ${one ? 'one ' + a.word : 'separate ' + a.many}.`, () =>
        edit(k => {
          for (const side of ['charges', 'offer'])
            (k[side] || []).forEach(q => {
              const old = (was[side] || []).find(z => z.uid === q.uid);
              if (old) setEvent(q, event(old));
            });
        }),
      );
    });
    /* The question is gone. The focus goes to the next one, or to the name of the list. */
    (document.querySelector('.event-ask') || document.querySelector('.case .pinned h2'))?.focus({
      preventScroll: true,
    });
  };
  return asks.map(a =>
    a.which ? (
      <div
        class="event-ask"
        role="group"
        tabIndex={-1}
        aria-label={`Which ${a.word} did ${chargesOf(a.ids)} come from?`}
        key={a.ids.join()}
      >
        <p>
          {nb(
            `Which ${a.word} did ${chargesOf(
              a.ids,
            )} come from? Until you say, the totals count a sentence of its own for it.`,
          )}
        </p>
        <button type="button" class="btn quiet" onClick={() => onEach(a.ids[0])}>
          Choose the {a.word}
        </button>
      </div>
    ) : (
      <div
        class="event-ask"
        role="group"
        tabIndex={-1}
        aria-label={`Did ${chargesOf(a.ids)} come from one ${a.word}?`}
        key={a.ids.join()}
      >
        <p>
          {nb(`Did ${chargesOf(a.ids)} come from one ${a.word}? Until you say, the totals count a sentence on each.`)}
        </p>
        <div class="pair">
          <button type="button" class="btn quiet" onClick={() => answer(a, true)}>
            One {a.word}
          </button>
          <button type="button" class="btn quiet" onClick={() => answer(a, false)}>
            Separate {a.many}
          </button>
        </div>
        {a.ids.length > 2 && (
          <button type="button" class="link" onClick={() => onEach(a.ids[a.ids.length - 1])}>
            Some of each
          </button>
        )}
      </div>
    ),
  );
}
