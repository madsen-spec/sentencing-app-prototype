import { flushSync } from 'preact/compat';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { ArrowRight } from 'lucide-preact';
import { useStore, dropDraft, addCharge, notKept, set, toast, useOwnScore, useScore } from '../store.js';
import { cap, chargesOf, findCharge, nb, scoreChange, toldIn, untold } from '../model.js';
import { waitingFor } from '../choice.js';
import { Cite, Dots, Fold, Sheet } from '../ui.jsx';
import { Assumes } from '../figures.jsx';
import { bring, thud } from '../platform.js';
import { tell } from '../voice.jsx';

/* The button or link that changes a score goes with the change, so the focus goes to the score that is chosen now, and that comes into view. row: the part of the page with the row of five. */
export function changeScore(row, change) {
  flushSync(change);
  const chosen = row.querySelector('.prs [tabindex="0"]');
  bring(chosen, 'nearest', 'instant');
  chosen?.focus({ preventScroll: true });
}
/* The way back from the last change of a score. It stands beside the row of five until anything about a score changes again (store.js, scored). uid: the charge of this page. Without one it is about the score of the case. */
export function ScoreUndo({ uid }) {
  const s = useStore();
  if (!s.scored) return null;
  const { was, undo } = s.scored,
    at = c => findCharge(c, uid)?.own ?? c.prs,
    before = at(was);
  if (before === at(s.current)) return null;
  return (
    <button
      type="button"
      class="link score-undo"
      onClick={e => {
        changeScore(e.currentTarget.closest('.scored, .score-set'), undo);
        tell('Undone');
      }}
    >
      Undo{before !== null && ` (was ${before})`}
      <span class="sr">, the last change of the score</span>
    </button>
  );
}
const charges = n => `${n} ${n === 1 ? 'charge' : 'charges'}`;
/* A figure before and after, for the eye in signs and for the ear in whole words. */
const FromTo = ({ from, to, say }) => (
  <>
    <span class="from-to" aria-hidden="true">
      <span>{nb(from)}</span>
      <ArrowRight size={16} />
      <b>{nb(to)}</b>
    </span>
    <span class="sr">
      Now {say[0]}. Then {say[1]}.
    </span>
  </>
);
/* One charge with its range before and after. */
const Change = ({ r, to = r.to, say = r.say[1], prs }) => (
  <li>
    <span class="num">{r.id}</span>
    <span class="rt">
      <b>{r.title}</b>
      <Dots
        list={[r.filed, nb(r.name), prs !== undefined && nb('score ' + prs), r.leaves && 'earlier DUIs left out']}
      />
    </span>
    <FromTo from={r.from} to={to} say={[r.say[0], say]} />
  </li>
);
/* What moves with the ranges: the totals, and behind a heading that counts them the results that turn on a question still open. */
function Moves({ list, label, level: H, rests }) {
  const [open, setOpen] = useState(false),
    [sure, unsure] = [list.filter(x => !x.alt), list.filter(x => x.alt)],
    lines = l => (
      <>
        <Assumes words={rests} />
        <ul class="group score-list">
          {l.map(x => (
            <li>
              <span class="rt">
                {nb(x.name)}
                {x.caution && <small>{nb(x.caution)}</small>}
              </span>
              <FromTo {...x} />
            </li>
          ))}
        </ul>
      </>
    );
  return (
    <>
      {sure.length > 0 && (
        <>
          <H class="side">{label}</H>
          {lines(sure)}
        </>
      )}
      {unsure.length > 0 && (
        <div class="changes moves">
          <Fold
            level={H}
            label="Results that depend on an open question"
            right={<span class="tally">{unsure.length}</span>}
            open={open}
            onFlip={() => setOpen(!open)}
          >
            {lines(unsure)}
          </Fold>
        </div>
      )}
    </>
  );
}
/* The case score reaches every charge that has none of its own, on both sides. What would change is listed first, and nothing is written until one of the two buttons is pressed. */
export function ScoreChange() {
  const s = useStore(),
    ask = s.held['score-ask'],
    c = s.current,
    /* Another window changed the score meanwhile, and the two scores wait for a choice first (store.js, askScore). */
    late = !!ask && !!waitingFor(c, 'prs'),
    d = useMemo(() => ask && !late && scoreChange(c, ask), [c, ask, late]);
  useEffect(() => {
    if (!late) return;
    dropDraft('score-ask');
    set({});
  }, [late]);
  if (!d) return null;
  const one = d.one && !d.one.kept ? d.one : null,
    n = d.hit.length,
    two = d.sides.length > 1,
    done = fn => () => {
      thud();
      fn();
      window.__closeSheet();
    };
  return (
    <Sheet
      title={`Change the score to ${ask.to}?`}
      sub={`Nothing changes until you choose. The case score is ${
        c.prs === null ? 'not set' : c.prs
      } now. Ranges are for the minimum, in months.`}
      onClose={() => {
        dropDraft('score-ask');
        set({});
      }}
    >
      {one && (
        <section>
          <h2>Only this charge</h2>
          <Assumes words={one.alone.rests.rows} />
          <ul class="group score-list">
            <Change r={{ ...one, leaves: false }} to={one.alone.to} say={one.alone.say} prs={one.alone.prs} />
          </ul>
          <Moves
            list={one.alone.follows}
            rests={one.alone.rests.totals}
            label={!two ? 'Totals' : one.side === 'offer' ? 'Totals of the offer' : 'Totals as charged'}
            level="h3"
          />
          <button
            type="button"
            class="btn full"
            onClick={done(() => useOwnScore(one.uid, one.alone.prs, one.alone.why, ask))}
          >
            Change only this charge
          </button>
          <p class="foot out">
            The other charges keep their scores.
            {two && ` The same charge on the other side keeps its score too.`}
          </p>
        </section>
      )}
      <section>
        <h2>{one ? 'Every charge at the case score' : 'What changes'}</h2>
        {d.sides.map(x => (
          <>
            {two && <h3 class="side">{x.label}</h3>}
            <Assumes words={x.rests.rows} />
            <ul class="group score-list">
              {x.rows.map(r =>
                r.kept || r.outside ? (
                  <li class="kept">
                    <span class="num">{r.id}</span>
                    <span class="rt">
                      <b>{r.title}</b>
                      <small>
                        {nb(r.name)} · {r.outside ? 'no score applies' : 'keeps its own score of ' + r.prs[0]}
                      </small>
                    </span>
                    <span class="from-to" aria-hidden="true">
                      {nb(r.from)}
                    </span>
                    <span class="sr">{r.say[0]}</span>
                  </li>
                ) : (
                  <Change r={r} prs={r.leaves ? r.prs[1] : undefined} />
                ),
              )}
            </ul>
            <Moves list={x.follows} rests={x.rests.totals} label="Totals" level={two ? 'h4' : 'h3'} />
            {x.rows.some(r => r.again) && (
              <p class="foot out">
                {cap(chargesOf(x.rows.filter(r => r.again).map(r => r.id)))}: your answer about what the old score
                leaves out is asked again for the new one.
              </p>
            )}
            {x.rc && (
              <p class="foot out">
                {nb(x.rc.text)} <Cite cite={x.rc.cite} />
              </p>
            )}
          </>
        ))}
        <button type="button" class={'btn full' + (one ? ' quiet' : '')} onClick={done(() => useScore(ask))}>
          {n === 1 ? 'Change this charge' : `Change ${charges(n)}`}
          {two && ' on both sides'}
        </button>
      </section>
      <button type="button" class="btn quiet full" onClick={() => window.__closeSheet()}>
        Cancel
      </button>
    </Sheet>
  );
}
/* A charge is added after it was looked at with a score, and the case has none yet. That score was only tried, so the app asks what it is for. name, to: which charge every choice adds, and to which side, because the page behind the sheet can stand beside the list of another search.
   ask: the convictions behind the score, where the score sheet worked it out. They then go into the case with it. On a DUI charge prs leaves the earlier DUI convictions out, and the score of the case does not: a case that took prs would show the other charges too low. */
export function AddScore({ spec, facts, prs, ask, name, to, q, onClose }) {
  const s = useStore(),
    all = ask ? ask.to : prs,
    apart = all !== prs,
    offer = s.current.side === 'offer' && s.current.offer,
    /* score(uid, told) gives the charge its score, and with it the answers about what that score leaves out. → what the message says. */
    add = score => () => {
      thud();
      const uid = addCharge(spec, untold(facts), { quiet: true }),
        words = score(uid, { uid, prs, facts: toldIn(facts) });
      s.tried = undefined;
      window.__closeSheet();
      set({ open: { uid, added: true, q } });
      toast(words, s.scored?.undo, 'score');
    };
  return (
    <Sheet
      title={apart ? 'Use the scores you worked out?' : `Is ${prs} the prior record score?`}
      sub={nb(
        `Each choice adds ${name}, to ${to}. ${
          apart
            ? `The convictions you entered give a score of ${all}, and ${prs} on a DUI charge, which leaves the earlier DUI convictions out.`
            : `You looked at it with a score of ${prs}.`
        } The case has no score yet.`,
      )}
      onClose={onClose}
    >
      <button
        type="button"
        class="btn full"
        onClick={add((uid, told) => {
          const reach = useScore(ask || { to: prs }, told);
          return `Added. The case score is ${all}, ${ask ? 'from the convictions entered' : 'assumed'}${
            reach && `, and ${reach}`
          }${apart ? `. This charge has ${prs}` : ''}`;
        })}
      >
        Use {all} for the case{apart && `, ${prs} on this DUI`}
      </button>
      <button
        type="button"
        class="btn quiet full"
        onClick={add((uid, told) => {
          useOwnScore(uid, prs, apart ? 'outDui' : '', undefined, told);
          return [`Added. Score ${prs} is for this charge only`, notKept(s.current, ask)].filter(Boolean).join('. ');
        })}
      >
        Use {prs} for this charge only
      </button>
      <button type="button" class="btn quiet full" onClick={add(() => 'Added without a score')}>
        Add {offer ? 'to the offer ' : ''}without a score
      </button>
    </Sheet>
  );
}
