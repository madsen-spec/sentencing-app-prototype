/* What the offer moves: the main figures as charged and with the offer. The sheet about the offer shows all of them, the row of a charge that left it the first ones. */
import { ArrowRight } from 'lucide-preact';
import { assumedBeside, compareView, nb } from '../model.js';
import { orderOf } from '../spoken.js';
import { Years } from '../ui.jsx';

/* The two sides, with the figures in the order of the totals. */
export function compared(c) {
  const x = compareView(c);
  return { ...x, figures: orderOf(x.figures).flatMap(k => x.figures.filter(f => f.key === k)) };
}
const HOW = ['concurrent', 'consecutive'],
  NONE = /^None(?: found| on these charges by themselves)?$/;
/* Each figure of the two sides, one line for each way of serving the sentences. A side with one result has it both ways. Two ways of saying that there is none are no change of the figure. */
export function changedFigures(figures) {
  const lines = figures.flatMap(({ key, label, a, b, source }) => {
    const once = a.one !== undefined && b.one !== undefined,
      at = (v, k) => (v.one !== undefined ? v.one : v[k]),
      other = [...(a.gaps || []), ...(b.gaps || [])].some(
        g => !(a.gaps || []).includes(g) || !(b.gaps || []).includes(g),
      );
    return (once ? ['one'] : HOW).map((k, i) => {
      const [x, y] = [at(a, k), at(b, k)],
        none = x !== y && NONE.test(x) && NONE.test(y);
      return {
        key,
        label,
        how: once ? '' : k,
        a: x,
        b: y,
        moves: x !== y && !none,
        /* What stands beside the figure on one side only. The row for the other printed score has the same conditions as the one above it. */
        other: !i && !source && (other || none),
      };
    });
  });
  return { changed: lines.filter(l => l.moves), same: lines.filter(l => l.a === l.b), lines };
}
/* What the figures of the two sides take for granted without a day of the offense, before the first of them. */
export const Assumed = ({ x }) =>
  assumedBeside(x.a, x.b).map(([side, t]) => (
    <p class="assumes">
      {side && <b>{side}. </b>}
      {nb(t)}
    </p>
  ));
/* lines: from changedFigures(), all of them or the first ones. brief: without the lengths in years. */
export const Moves = ({ x, lines, brief }) => (
  <>
    <Assumed x={x} />
    {lines.length > 0 && (
      <dl class="moving">
        {lines.map(l => (
          <div>
            <dt>{l.label + (l.how ? `, ${l.how}` : '')}</dt>
            <dd>
              <span>
                <span class="sr">As charged </span>
                <Years t={l.a} brief={brief} />
              </span>
              <span class="now">
                <ArrowRight size={16} strokeWidth={2.4} aria-hidden="true" />
                <b>
                  <span class="sr">, with the offer </span>
                  <Years t={l.b} brief={brief} />
                </b>
              </span>
            </dd>
          </div>
        ))}
      </dl>
    )}
  </>
);
