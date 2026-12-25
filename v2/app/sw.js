/* Keeps the public test version on the device, so it opens with no signal.
   A page load goes to the network first, so a newer version is seen as soon as the browser's own copy is too old, within about ten minutes. With no answer in three seconds, or an error from the server, the kept page opens instead. Everything else has its content in its name or belongs to this version, so the kept copy is used. */
const KEY = 'colloquy2-0f3d5900d8af',
  FILES = ["./","assets/PublicSans-400-Co_fady5.js","assets/PublicSans-600-BONniXSx.js","assets/PublicSans-700-9KXbVmgh.js","assets/empty-BVbAFEK2.js","assets/index-9d2x2DBT.css","assets/index-zYYZx96_.js","assets/jspdf.es.min-DzyJEW6W.js","assets/public-sans-latin-400-normal-8Rpg0ruU.woff2","assets/public-sans-latin-500-normal-NlrCPXnF.woff2","assets/public-sans-latin-600-normal-Fru-LXNs.woff2","assets/public-sans-latin-700-normal-BqJmxWdE.woff2","assets/web-BCjFPDBo.js","assets/web-BYZ2U2u2.js","assets/web-D4CKcxt9.js","assets/web-DQAvycIk.js","assets/web-DyACuHG9.js","assets/web-ote7xI-r.js","assets/web-z2OkIlgE.js","favicon.svg","icon-180.png","icon-192.png","icon-512.png","manifest.webmanifest"],
  /* the files that this version's page asks for */
  MAIN = ["assets/index-9d2x2DBT.css","assets/index-zYYZx96_.js"];
/* While a new version is being published, the server may still send the old page beside the new files. Such a set is not kept, and the browser tries again later. */
const fill = async () => {
  const kept = await caches.open(KEY);
  await kept.addAll(FILES.map(f => new Request(f, { cache: f.startsWith('assets/') ? 'default' : 'reload' })));
  const page = await (await kept.match('./')).text();
  if (MAIN.every(f => page.includes(f))) return;
  await caches.delete(KEY);
  throw new Error('The server still sent an older page.');
};
addEventListener('install', e => e.waitUntil(fill()));
/* Once in place it also serves the page that brought it in, so a report can be made if the signal drops on the first visit. */
addEventListener('activate', e =>
  e.waitUntil(
    caches
      .keys()
      .then(all => Promise.all(all.filter(k => k.startsWith('colloquy2-') && k !== KEY).map(k => caches.delete(k))))
      .then(() => clients.claim()),
  ),
);
/* A missing page is passed on as it is, so the app stops opening once the site has been taken down. */
const page = async request => {
  const kept = await (await caches.open(KEY)).match('./');
  if (!kept) return fetch(request);
  return Promise.race([
    fetch(request).then(r => (r.status >= 500 || r.status === 429 ? Promise.reject() : r)),
    new Promise((_, no) => setTimeout(no, 3000)),
  ]).catch(() => kept);
};
addEventListener('fetch', e => {
  const { request } = e;
  if (request.method !== 'GET' || !request.url.startsWith(registration.scope)) return;
  /* The question whether a newer copy is out goes to the server itself. A kept answer would say nothing. */
  if (new URL(request.url).pathname === new URL('version.json', registration.scope).pathname) return;
  if (request.mode === 'navigate') e.respondWith(page(request));
  else e.respondWith(caches.match(request, { ignoreSearch: true }).then(hit => hit || fetch(request)));
});
