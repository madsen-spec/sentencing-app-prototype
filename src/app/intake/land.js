/* Where the focus goes when the control that was pressed is gone: the first of these places that is there. Without it a keyboard or a screen reader starts again at the top. */
const go = (places, then) =>
  setTimeout(() => {
    const box = document.querySelector('dialog.ci-dialog'),
      el = places.reduce((found, p) => found || box?.querySelector(p), null);
    el?.focus({ preventScroll: true });
    if (el) then?.(el);
  });
export const land = (...places) => go(places);
/* The same for a place that a keyboard would otherwise leave outside of what is seen. What is in view stays where it is. */
export const reveal = (...places) => go(places, el => el.scrollIntoView({ block: 'nearest', behavior: 'instant' }));
/* The same for a place that can lie outside what is seen: the whole entry comes into view with the focus. */
export const show = (...places) =>
  go(places, el =>
    (el.closest('.ci-field, .fm-ask') || el).scrollIntoView({
      block: 'center',
      inline: 'nearest',
      behavior: 'instant',
    }),
  );
