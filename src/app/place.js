/* The way back to the search field. */
import { flushSync } from 'preact/compat';
import { set, state } from './store.js';
import { forget } from './anchor.js';

/* The control that was pressed last and has a name of its own. The focus goes back to it when what it opened closes. */
export const pressed = { id: '' };

/* The field takes the focus within the tap itself: an iPhone opens its keyboard for nothing that comes later. */
function toField(patch) {
  flushSync(() => set(patch));
  const field = document.querySelector('input[type=search]');
  if (field) {
    field.focus();
    field.select();
  }
}
/* A new search starts with an empty field at the top of its page, whatever was open. */
export function newSearch() {
  forget('charges|');
  toField({ tab: 'charges', open: null, query: '' });
  (document.querySelector('.pane.list') || document.scrollingElement).scrollTo({ top: 0, behavior: 'instant' });
}
/* The slash key and Command-F keep the words that are there. Where the list stands beside the open charge, the charge stays open. */
export function toSearch(beside) {
  toField({ tab: 'charges', ...(beside && state.tab === 'charges' ? {} : { open: null }) });
}
