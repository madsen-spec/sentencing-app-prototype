/* What follows after the private answers were saved: how many, and the way to what they brought. */
import { useEffect } from 'preact/hooks';
import { state as live, useHeld } from '../store.js';
import { caseView, forClient } from '../model.js';
import { ofPerson } from '../choice.js';
import { pressingOf } from '../duties.js';
import { bring, goTo } from '../platform.js';

/* What the private answers bring to the page of the case: the rows for this person, the urgent tasks above the figures, and every task. Each has a key, and beside it what makes it another one. A task goes by its words on paper, where nothing counts down, so a minute that has passed brings nothing new. An urgent task is a new one where it stands another way or has another deadline, and not where only its words changed. */
export const broughtBy = c => {
  const v = caseView(c);
  return {
    mine: ofPerson(c, p => forClient(v.consequences, p)).map(a => [a.id, a.headline]),
    urgent: pressingOf(v).map(d => [d.key, d.status + '|' + d.due]),
    tasks: v.duties.map(d => [d.key, d.status + '|' + d.paper]),
  };
};
/* → { urgent, tasks: the keys of the new ones, mine: whether a row for this person is new }. was, now: broughtBy before and after the save. */
export function newSince(was, now) {
  const fresh = k => now[k].filter(([id, x]) => !was[k].some(y => y[0] === id && y[1] === x)).map(([id]) => id),
    urgent = fresh('urgent');
  return { urgent, tasks: fresh('tasks').filter(id => !urgent.includes(id)), mine: fresh('mine').length > 0 };
}
const savedWords = n => `${n} ${n === 1 ? 'answer' : 'answers'} saved`,
  tasksOf = l => `new urgent ${l.length === 1 ? 'task' : 'tasks'}`;
/* Around the save. from: the place the sheet was opened from, where the line will stand. n: how many answers there are now. The save returns what a screen reader says where an urgent task is new. */
export function useSaved(from) {
  const [, put] = useHeld('answers', null);
  return (n, save) => {
    const was = broughtBy(live.current);
    save();
    const x = newSince(was, broughtBy(live.current));
    put(n ? { from, n, ...x } : null);
    return n && x.urgent.length ? `${savedWords(n)}. ${x.urgent.length} ${tasksOf(x.urgent)}.` : undefined;
  };
}
/* The first of these tasks that has a row in sight, or else the heading of its list. */
export const rowOf = (ids, list) =>
  ids.map(id => document.querySelector(`.first [data-key="${CSS.escape(id)}"]`)).find(Boolean) ||
  document.querySelector(list) ||
  document.querySelector('.first h2');
/* It names no answer, because other people can see this page, and it goes with the next screen. */
export function SavedLine({ from, v }) {
  const [saved] = useHeld('answers', null),
    here = !!saved && saved.from === from;
  /* The row that was tapped can stand at the edge of the screen, and the line right below it. */
  useEffect(() => {
    if (here) bring(document.querySelector('.saved-line'));
  }, [saved]);
  if (!here) return null;
  const { n, urgent, tasks, mine } = saved,
    link = (words, to) => (
      <button type="button" class="link" onClick={() => goTo(to())}>
        {words}
      </button>
    ),
    /* The rows for this person stand far down the page. The tasks lead it. */
    more = mine || tasks.length > 0;
  return (
    <p class="saved-line">
      <b>{savedWords(n)}</b>
      {/* What can have a deadline comes first. */}
      {urgent.length > 0 &&
        link(`Go to the ${urgent.length === 1 ? '' : urgent.length + ' '}${tasksOf(urgent)}`, () =>
          rowOf(urgent, '.first.now h2'),
        )}
      {more
        ? link('Review new issues', () =>
            mine ? document.querySelector('[data-part=mine] h2') : rowOf(tasks, '.first.next h2'),
          )
        : !urgent.length && v.live.length > 0 && <span>Nothing new on these charges</span>}
      {v.totals && v.totals.counted.length > 0 && link('Jump to totals', () => document.querySelector('.totals h2'))}
    </p>
  );
}
