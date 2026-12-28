/* Where each screen was left. The same window comes back by the number of points it was scrolled. A window that was turned, or type that was changed, comes back by what stood under the header, because the same number of points is another place there. What was chosen, and the control that was used last, stay in view if they were in view. */
import { bring } from './platform.js';
import { rem } from './room.js';

const screens = new Map(), // by name: the list of a tab under “charges|”, an open charge under “charges|” and what it is
  boxes = new WeakMap(); // the body of a sheet and a page of Court view, by themselves
const of = key => (typeof key === 'string' ? screens : boxes);
export const forget = key => screens.delete(key);
export const copy = (from, to) => (screens.has(from) ? screens.set(to, { ...screens.get(from) }) : screens.delete(to));

const page = () => document.scrollingElement,
  /* The form a page has: the width of the window, the type, and whether it fills the window or stands beside another. */
  form = box => [innerWidth, rem(), box === page() ? '' : box.className].join('|'),
  room = () => innerWidth + '|' + rem(),
  n = v => parseFloat(v) || 0;
/* What a place can be told by: the smallest parts of a page that hold words. */
const PARTS = 'h1, h2, h3, h4, p, li, dt, dd, th, td, label, legend, summary, button, a, input, select, textarea';
const said = e => e.localName + '|' + (e.dataset.id || e.textContent.slice(0, 90));
/* The part of the page that scrolls an element. A header, the tabs, a column that stays and all that lies on top of the page move with none. */
const boxOf = el => {
  for (let e = el; e; e = e.parentElement) {
    if (e.matches('.sheet-body, .court .page, .pane')) return e;
    if (/sticky|fixed/.test(getComputedStyle(e).position)) return null;
  }
  return page();
};
/* The lines between which a box can be read. */
const lines = box => {
  const s = getComputedStyle(box),
    r = box === page() ? { top: 0, bottom: innerHeight } : box.getBoundingClientRect();
  return [r.top + n(s.scrollPaddingTop), r.bottom - n(s.scrollPaddingBottom)];
};
const inView = el => {
  const box = el?.isConnected && boxOf(el);
  if (!box) return false;
  const r = el.getBoundingClientRect(),
    [top, bottom] = lines(box);
  return r.height > 0 && r.bottom > top && r.top < bottom;
};
/* A heading in the upper part of the screen, because what follows it is being read, or else the first part that shows. In two columns the end of one section and the heading of the next can stand far apart. */
function mark(box) {
  if (box.scrollTop < 2) return { start: true };
  const [top, bottom] = lines(box),
    all = [...box.querySelectorAll(PARTS)],
    first = (from, to, one) =>
      all.find(e => {
        const r = e.getBoundingClientRect();
        return r.height > 2 && r.bottom > from && r.top < to && one(e) && boxOf(e) === box;
      }),
    el =
      first(top + 4, top + (bottom - top) * 0.4, e => /^h\d$/i.test(e.localName)) ||
      first(top + 4, bottom, e => !e.querySelector(PARTS));
  if (!el) return null;
  const r = el.getBoundingClientRect(),
    words = said(el);
  return {
    el,
    words,
    nth: all.filter(e => said(e) === words).indexOf(el),
    /* Below the header by so many lines of type, or passed by such a part of its height. */
    gap: r.top >= top ? (r.top - top) / rem() : null,
    part: (top - r.top) / r.height,
  };
}
/* The same element, or in another form of the page the one with the same words. */
const find = (box, m) => {
  if (box.contains(m.el) && m.el.getClientRects().length) return m.el;
  const all = [...box.querySelectorAll(PARTS)].filter(e => said(e) === m.words);
  return all[m.nth] || all[0];
};

const due = new Map();
let timer = 0,
  frame = 0,
  hand = null;
/* The controls of the page that have the same name as this one. */
const alike = el => {
  const name = e => e.getAttribute('aria-label') || e.textContent.trim().slice(0, 90),
    is = name(el);
  return is ? [...document.querySelectorAll('main ' + el.localName)].filter(e => name(e) === is) : [];
};
/* The control that was used last. */
export const used = () => hand && hand.el;
export const touch = el => {
  hand = { el, seen: inView(el), room: room(), nth: alike(el).indexOf(el) };
  clearTimeout(timer);
  timer = setTimeout(settle, 120);
};
/* Where two columns become one, or one becomes two, the parts of the page are drawn anew. The control is then found again by its id, or else by its name, and the focus goes back to it. */
const again = () => {
  if (!hand || hand.el.isConnected) return;
  const { id } = hand.el.dataset,
    el = id ? document.querySelector(`main [data-id="${CSS.escape(id)}"]`) : hand.nth >= 0 && alike(hand.el)[hand.nth];
  if (!el) return;
  hand.el = el;
  if (document.activeElement === document.body) el.focus({ preventScroll: true });
};
/* It is gone with the part of the page that a turn took away, and the focus with it. */
export const lost = () => (hand && !hand.el.isConnected && document.activeElement === document.body ? hand.el : null);

/* Reads what stands where. A page that still moves is read once it rests. What is read in a new size before the places are put back says nothing about what was in view. */
export function settle() {
  clearTimeout(timer);
  /* The places are still being put back. */
  if (frame) {
    timer = setTimeout(settle, 120);
    return;
  }
  for (const [key, box] of due) {
    const p = of(key).get(key);
    if (p && box.isConnected && p.form === form(box))
      Object.assign(p, { mark: mark(box), old: false, chosen: inView(box.querySelector('[aria-current="true"]')) });
  }
  due.clear();
  if (hand?.room === room()) hand.seen = inView(hand.el);
}
/* Notes how far a box is scrolled. What the app has put back after a turn is no new place, so the way back leads to the first one again. */
export function keep(key, box) {
  const p = of(key).get(key),
    now = form(box);
  if (frame || (p && (p.at !== now || (p.form !== now && p.put === box.scrollTop)))) return;
  const same = p?.form === now && p;
  of(key).set(key, { ...same, top: box.scrollTop, old: same.old || same.top !== box.scrollTop, form: now, at: now });
  due.set(key, box);
  clearTimeout(timer);
  timer = setTimeout(settle, 120);
}
/* Puts a box back to the place kept for it, or to its start. show(place) can bring what is chosen into view where the form is new. */
export function restore(key, box, show) {
  const p = of(key).get(key),
    now = form(box),
    same = p?.form === now,
    m = p?.mark,
    go = top => box.scrollTo({ top, behavior: 'instant' }),
    el = m && !m.start && !(same && p.old) && find(box, m),
    /* How far the landmark is from where it stood. */
    off = () => {
      const r = el.getBoundingClientRect();
      return r.top - lines(box)[0] + (m.gap === null ? m.part * r.height : -m.gap * rem());
    };
  if (same || !el) go(!p || (m?.start && !same) ? 0 : p.top);
  /* The same points are the same place only as long as nothing above has grown or shrunk. */
  if (el && Math.abs(off()) > (same ? 1.5 : 0)) go(box.scrollTop + off());
  if (!same) {
    show?.(p);
    if (hand?.seen && hand.el.isConnected && hand.el !== box && boxOf(hand.el) === box)
      bring(hand.el, 'nearest', 'instant');
  }
  of(key).set(key, { ...(p || { top: box.scrollTop, form: now }), put: box.scrollTop, at: now });
}
/* The window was turned or the type has changed. Some rows settle a moment later, so the places are found once more in the next frames. */
export function refit(all) {
  const run = left => {
    all().forEach(x => restore(...x));
    frame = left && requestAnimationFrame(() => run(left - 1));
  };
  cancelAnimationFrame(frame);
  again();
  run(3);
  if (hand) hand.room = room();
}
