/* How much room there is, measured in the type that is shown. The same window holds half as many words when the type is twice as large, so a second column goes by this and not by points. */
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { ties } from './model.js';

export const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
/* A tablet or a desktop, not a phone on its side. The height is the device's, because a keyboard takes half of an iPad's window and must not change the layout under it. styles.css has the same words. */
const WIDE = '(min-width: 900px) and (min-device-width: 500px) and (min-device-height: 500px)',
  DEVICE = '(min-device-width: 500px) and (min-device-height: 500px)';
/* The column of the tabs beside a wide page, in points (styles.css). */
const TABS = 208;
/* The tabs stand in a column of their own, and a list beside the open charge, only where both can be read: 43 times the size of the type for the two. */
export const isWide = () => matchMedia(WIDE).matches && (innerWidth - TABS) / rem() >= 43;
/* The two columns of the Case screen: 44 times the size of the type for the two and the space between them (.cols in styles.css). */
export const twoColumns = () =>
  matchMedia(DEVICE).matches && innerWidth - (isWide() ? TABS + 48 : 32) >= 44 * rem() + 26;
/* A phone in large type. styles.css stacks its rows at the same width. */
export const tight = () => (innerWidth - 32) / rem() <= 17.4;

/* A heading is as large as its longest word allows, so that no word of it breaks. styles.css reads this. */
export const longest = t =>
  '--long: ' +
  Math.max(
    6,
    ...String(t)
      .split(/[\s\u200b/–—-]+/)
      .map(w => w.length),
  );

/* Draws the screen again when the window gets another width or the type another size. A keyboard changes only the height. */
export function useRoom() {
  const now = () => {
      ties.loose = innerWidth / rem() <= 12.5;
      return innerWidth + '|' + rem();
    },
    [is, set] = useState(now);
  useLayoutEffect(() => {
    const f = () => set(now()),
      em = document.createElement('i'),
      o = new ResizeObserver(f);
    em.style.cssText = 'position:fixed;top:0;left:0;width:1rem;height:1px;visibility:hidden;pointer-events:none';
    document.body.append(em);
    o.observe(em);
    addEventListener('resize', f);
    f();
    return () => {
      removeEventListener('resize', f);
      o.disconnect();
      em.remove();
    };
  }, []);
  return is;
}

/* Tells the styles how tall something is that stays in view, so that whatever scrolls under it keeps clear of it. name: the custom property (styles.css). */
export function useTall(name) {
  const box = useRef(),
    root = document.documentElement.style,
    fit = () => box.current && root.setProperty(name, box.current.offsetHeight + 'px');
  /* With other words in it the height is told at once: what is scrolled into view right after them would else keep clear of the old height, and end up below the headers. */
  useLayoutEffect(fit);
  useLayoutEffect(() => {
    const o = new ResizeObserver(() => requestAnimationFrame(fit));
    o.observe(box.current);
    return () => {
      o.disconnect();
      root.setProperty(name, '');
    };
  }, []);
  return box;
}

/* Two columns of the Case screen: while the longer one scrolls, the first stays in view if the window holds it, or else its list of charges with what stands under it, if the window holds that. What is longer than the window does not stay, because the keyboard could not reach its upper end. The rule itself is in styles.css (data-pin). two: the columns are drawn anew when their number changes, so the new ones are then watched and the old ones no longer. */
export function usePin(two) {
  const ref = useRef(),
    fit = () => {
      const all = ref.current,
        col = all?.querySelector('.col');
      if (!col) return;
      const pane = all.closest('.pane'),
        high = pane ? pane.clientHeight - 8 : innerHeight - (document.querySelector('.tabs')?.offsetHeight || 0) - 8;
      for (const [name, e] of [
        ['column', col],
        ['list', all.querySelector('.stay')],
      ]) {
        all.dataset.pin = name;
        if (e && e.offsetHeight + parseFloat(getComputedStyle(e).top) <= high) return;
      }
      all.dataset.pin = '';
    };
  useLayoutEffect(fit);
  useLayoutEffect(() => {
    /* A frame later, because staying in view can change the height of the column that is being reported. */
    const o = new ResizeObserver(() => requestAnimationFrame(fit));
    ref.current?.querySelectorAll('.col, .stay').forEach(e => o.observe(e));
    addEventListener('resize', fit);
    return () => {
      o.disconnect();
      removeEventListener('resize', fit);
    };
  }, [two]);
  return ref;
}
