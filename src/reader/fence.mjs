/* The thread of a reader gets files from this app's own address and from nowhere else. The page has the same rule in its head (vite.config.js), but a browser does not pass that on to a thread, so here every way out that a program could take is shut. The one that a thread cannot shut, loading a program by its address, is refused by the service worker of the web version (web/sw.js). In the apps for phones no other address is ever loaded. */
const { protocol, host } = self.location,
  real = self.fetch.bind(self),
  shut = (at, name, value) => {
    try {
      Object.defineProperty(at, name, { value, configurable: false, writable: false });
    } catch {
      /* this browser has none, or holds on to it */
    }
  };
const fetch = (what, how) => {
  const to = new URL(typeof what === 'string' || what instanceof URL ? what : what.url, self.location.href);
  if (
    to.protocol !== protocol ||
    to.host !== host ||
    (how?.method && how.method !== 'GET') ||
    (what.method && what.method !== 'GET')
  )
    return Promise.reject(new TypeError('Not an address of this app.'));
  return real(what, how);
};
shut(self, 'fetch', fetch);
if (typeof WorkerGlobalScope === 'function') shut(WorkerGlobalScope.prototype, 'fetch', fetch);
/* A thread of its own would begin without this fence. */
for (const k of [
  'XMLHttpRequest',
  'WebSocket',
  'WebSocketStream',
  'EventSource',
  'WebTransport',
  'BroadcastChannel',
  'Worker',
  'SharedWorker',
])
  shut(self, k, undefined);
