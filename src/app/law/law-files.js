/* The texts as files of their own, which the app fetches. They are not imported as modules, because Safari remembers a module that once failed to load and never asks for it again. */
export const texts = import.meta.glob('../../../statutes/*.json', {
  query: '?url&no-inline',
  import: 'default',
  eager: true,
});
export const parts = import.meta.glob('../../../content/elements/*.json', {
  query: '?url&no-inline',
  import: 'default',
  eager: true,
});
export const load = f => fetch(f).then(r => (r.ok ? r.json() : Promise.reject(Error(f + ' ' + r.status))));
