/* The one place that speaks by itself. What an edit did and the result it left are said together, once, after the change has settled. Nothing else on a page is a live region, or a screen reader would say the same figure two or three times.
   A sheet and Court view are dialogs, and a reader may leave out what stands outside of an open dialog, so each of them holds a region of its own and the topmost one speaks. */
import { useEffect, useRef } from 'preact/hooks';
import { used } from './anchor.js';

export const Voice = () => <p class="sr" data-voice="" aria-live="polite" aria-atomic="true" />;

const WAIT = 450, // longer than a sheet takes to close
  STAY = 8000; // after that the words go, or an old result could still be found at the end of the page
let timer = 0,
  over = 0,
  what = '';
/* By the part of the screen that shows it, as a selector. */
const results = new Map();
const region = () =>
  document.querySelector('.scrim:not(.gone) [data-voice]') ||
  document.querySelector('.court [data-voice]') ||
  document.querySelector('[data-voice]');
/* Beside each other, a charge and its case can both have a new result after one edit. The part that holds the control used last gives it. */
const mine = () => {
  const all = [...results.keys()];
  for (const e of [used(), document.activeElement, window.__pressed]) {
    const one = all.find(box => e?.closest?.(box));
    if (one) return one;
  }
  return all.at(-1);
};
function speak() {
  const el = region(),
    words = [what, results.get(mine())].filter(Boolean).join(' ');
  what = '';
  results.clear();
  if (!el || !words) return;
  /* The same words twice are said twice: a region that did not change is silent. */
  if (el.textContent === words) el.textContent = '';
  requestAnimationFrame(() => {
    el.textContent = words;
  });
  clearTimeout(over);
  over = setTimeout(() => document.querySelectorAll('[data-voice]').forEach(e => (e.textContent = '')), STAY);
}
const soon = wait => {
  clearTimeout(timer);
  timer = setTimeout(speak, wait);
};
const ended = t => (/[.?!”]$/.test(t) ? t : t + '.');
/* What was done, in a sentence. A later one takes the place of an earlier one that was not said yet. */
export function tell(words, wait = WAIT) {
  what = ended(words);
  soon(wait);
}
/* The result after an edit, and the part of the screen that shows it. */
export function tellResult(box, words, wait = WAIT) {
  results.set(box, ended(words));
  soon(wait);
}
/* For a part of the screen that shows a result, such as the open charge. It gives back a function that takes, at every drawing, what the result is about, the result in words, and what makes it another result if that is not every word of it. The first result is read by whoever comes to the page. Each later one is said, and one that was not said yet when something else is opened is not said any more. */
export function useResult(box) {
  const now = useRef(null),
    was = useRef(null);
  now.current = null;
  useEffect(() => {
    const n = now.current,
      w = was.current;
    was.current = n;
    if (!w) return;
    if (w.about !== n?.about) results.delete(box);
    else if (w.key !== n.key && n.words) tellResult(box, n.words);
  });
  useEffect(() => () => results.delete(box), []);
  return (about, words, key = words) => {
    now.current = { about: about ?? was.current?.about, words, key };
  };
}
