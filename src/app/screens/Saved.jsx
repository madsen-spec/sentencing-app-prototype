/* What follows after the private answers were saved: how many, and the way to what they brought. */
import { useEffect } from 'preact/hooks';
import { state as live, useHeld } from '../store.js';
import { caseView, forClient } from '../model.js';
import { Dots } from '../ui.jsx';
import { bring, goTo } from '../platform.js';

/* What the private answers bring to the page of the case: the rows for this person, and the tasks at the top. */
const broughtBy = c => {
  const v = caseView(c);
  return {
    mine: forClient(v.consequences, c.profile).map(a => a.id + '|' + a.headline),
    tasks: v.duties.map(d => d.rule + '|' + d.status + '|' + d.when),
  };
};
/* Around the save. from: the place the sheet was opened from, where the line will stand. n: how many answers there are now. */
export function useSaved(from) {
  const [, put] = useHeld('answers', null);
  return (n, save) => {
    const was = broughtBy(live.current);
    save();
    const now = broughtBy(live.current),
      more = k => now[k].some(x => !was[k].includes(x));
    put(n ? { from, n, mine: more('mine'), tasks: more('tasks') } : null);
  };
}
/* It names no answer, because other people can see this page, and it goes with the next screen. */
export function SavedLine({ from, v }) {
  const [saved] = useHeld('answers', null),
    here = !!saved && saved.from === from;
  /* The row that was tapped can stand at the edge of the screen, and the line right below it. */
  useEffect(() => {
    if (here) bring(document.querySelector('.saved-line'));
  }, [saved]);
  if (!here) return null;
  const to = s => () => goTo(document.querySelector(s)),
    /* The rows for this person stand far down the page. The tasks lead it. */
    fresh = saved.mine ? '[data-part=mine] h2' : saved.tasks ? '.first h2' : '';
  return (
    <Dots
      as="p"
      class="saved-line"
      list={[
        <b>
          {saved.n} {saved.n === 1 ? 'answer' : 'answers'} saved
        </b>,
        fresh ? (
          <button type="button" class="link" onClick={to(fresh)}>
            Review new issues
          </button>
        ) : (
          v.live.length > 0 && 'Nothing new on these charges'
        ),
        v.totals && v.totals.counted.length > 0 && (
          <button type="button" class="link" onClick={to('.totals h2')}>
            Jump to totals
          </button>
        ),
      ]}
    />
  );
}
