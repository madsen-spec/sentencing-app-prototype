import { ArrowRight } from 'lucide-preact';
import { useStore, dropDraft, addCharge, set, toast, useOwnScore, useScore } from '../store.js';
import { nb, scoreChange } from '../model.js';
import { Dots, Sheet } from '../ui.jsx';
import { thud } from '../platform.js';

const charges = n => `${n} ${n === 1 ? 'charge' : 'charges'}`;
/* One charge with its range before and after, for the eye in signs and for the ear in whole words. */
const Change = ({ r, to = r.to, say = r.say[1], prs }) => (
  <li>
    <span class="num">{r.id}</span>
    <span class="rt">
      <b>{r.title}</b>
      <Dots
        list={[
          r.count && nb('Count ' + r.count),
          nb(r.name),
          prs !== undefined && nb('score ' + prs),
          r.leaves && 'earlier DUIs left out',
        ]}
      />
    </span>
    <span class="from-to" aria-hidden="true">
      <span>{nb(r.from)}</span>
      <ArrowRight size={16} />
      <b>{nb(to)}</b>
    </span>
    <span class="sr">
      Now {r.say[0]}. Then {say}.
    </span>
  </li>
);
/* The case score reaches every charge that has none of its own, on both sides. What would change is listed first, and nothing is written until one of the two buttons is pressed. */
export function ScoreChange() {
  const s = useStore(),
    ask = s.held['score-ask'];
  if (!ask) return null;
  const c = s.current,
    d = scoreChange(c, ask),
    one = d.one && !d.one.kept ? d.one : null,
    n = d.hit.length,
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
          <ul class="group score-list">
            <Change r={{ ...one, leaves: false }} to={one.alone.to} say={one.alone.say} prs={one.alone.prs} />
          </ul>
          <button type="button" class="btn full" onClick={done(() => useOwnScore(one.uid, one.alone.prs))}>
            Change only this charge
          </button>
          <p class="foot out">
            The other charges keep their scores.
            {d.sides.length > 1 && ` The same charge on the other side keeps its score too.`}
          </p>
        </section>
      )}
      <section>
        <h2>{one ? 'Every charge at the case score' : 'What changes'}</h2>
        {d.sides.map(x => (
          <>
            {d.sides.length > 1 && <h3 class="side">{x.label}</h3>}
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
          </>
        ))}
        <button type="button" class={'btn full' + (one ? ' quiet' : '')} onClick={done(() => useScore(ask))}>
          {n === 1 ? 'Change this charge' : `Change ${charges(n)}`}
          {d.sides.length > 1 && ' on both sides'}
        </button>
      </section>
      <button type="button" class="btn quiet full" onClick={() => window.__closeSheet()}>
        Cancel
      </button>
    </Sheet>
  );
}
/* A charge is added after it was looked at with a score, and the case has none yet. That score was only tried, so the app asks what it is for. */
export function AddScore({ spec, facts, prs, onClose }) {
  const s = useStore(),
    offer = s.current.side === 'offer' && s.current.offer,
    add = (then, words) => () => {
      thud();
      const uid = addCharge(spec, facts, { quiet: true });
      then(uid);
      s.tried = undefined;
      window.__closeSheet();
      set({ open: { uid, added: true } });
      toast(words);
    };
  return (
    <Sheet
      title={`Is ${prs} the prior record score?`}
      sub={`You looked at this charge with a score of ${prs}. The case has no score yet.`}
      onClose={onClose}
    >
      <button
        type="button"
        class="btn full"
        onClick={add(() => useScore({ to: prs }), `Added. The case score is ${prs}, assumed`)}
      >
        Use {prs} for the case
      </button>
      <button
        type="button"
        class="btn quiet full"
        onClick={add(uid => useOwnScore(uid, prs), `Added. Score ${prs} is for this charge only`)}
      >
        Use {prs} for this charge only
      </button>
      <button type="button" class="btn quiet full" onClick={add(() => {}, 'Added without a score')}>
        Add {offer ? 'to the offer ' : ''}without a score
      </button>
    </Sheet>
  );
}
