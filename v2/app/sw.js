/* Keeps the public test version on the device, so it opens with no signal.
   A page load goes to the network first, so a newer version is seen as soon as the browser's own copy is too old, within about ten minutes. With no answer in three seconds, or an error from the server, the kept page opens instead. Everything else has its content in its name or belongs to this version, so the kept copy is used. */
const KEY = 'colloquy2-2f6fe2252511',
  /* The readers and their models, which the app keeps by itself when one is first used (src/reader/files.mjs). They stay through a new version of the app as long as their set is the same. */
  READER = 'colloquy2-reader-3d69c56d1f90008d',
  FILES = ["./","assets/18-DGvzYC3v.json","assets/18-FBg-fueQ.json","assets/23-BmAnyqIK.json","assets/23-DKHg-0WE.json","assets/30-Bhbp5nwy.json","assets/30-_0ZIWxFH.json","assets/35-BRUTeGY0.json","assets/35-Ct7wkCY3.json","assets/42-DwZVnWws.json","assets/42-Rs4tpqLb.json","assets/62-BMaJyGGt.json","assets/62-Boq22xcS.json","assets/75-D-TqFZoJ.json","assets/75-D1S2Nn9x.json","assets/Colloquy-Intake-PA01-DZ-3ThI4.pdf","assets/Form-CAFr1biB.js","assets/Form-CB8CScPb.css","assets/Intake-DdH_Nx6E.js","assets/PublicSans-400-Co_fady5.js","assets/PublicSans-600-BONniXSx.js","assets/PublicSans-700-9KXbVmgh.js","assets/_virtual_parts-CYledYzh.js","assets/empty-BVbAFEK2.js","assets/index-C7sKh3hN.js","assets/index-DzSXeuKp.css","assets/jspdf.es.min-BchZe9kx.js","assets/public-sans-latin-400-normal-8Rpg0ruU.woff2","assets/public-sans-latin-500-normal-NlrCPXnF.woff2","assets/public-sans-latin-600-normal-Fru-LXNs.woff2","assets/public-sans-latin-700-normal-BqJmxWdE.woff2","assets/web-3WTq9gUM.js","assets/web-BY8Unoet.js","assets/web-CpSdB_ON.js","assets/web-Cxw2u1n7.js","assets/web-DABpA01A.js","assets/web-fBIsgrYf.js","assets/web-gkEXjUUy.js","assets/window-CEvvmes0.js","assets/window-Dm649BcJ.css","assets/worker-CB0yXtcY.js","assets/worker-XJWgeBcR.js","favicon.svg","icon-180.png","icon-192.png","icon-512.png","manifest.webmanifest"],
  /* the files that this version's page asks for */
  MAIN = ["assets/index-C7sKh3hN.js","assets/index-DzSXeuKp.css"];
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
      .then(all =>
        Promise.all(all.filter(k => k.startsWith('colloquy2-') && k !== KEY && k !== READER).map(k => caches.delete(k))),
      )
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
  /* Neither the app nor a thread of it asks another address for anything (src/reader/fence.mjs). */
  if (new URL(request.url).origin !== location.origin) return e.respondWith(Response.error());
  if (request.method !== 'GET' || !request.url.startsWith(registration.scope)) return;
  /* The question whether a newer copy is out goes to the server itself. A kept answer would say nothing. */
  if (new URL(request.url).pathname === new URL('version.json', registration.scope).pathname) return;
  if (request.mode === 'navigate') e.respondWith(page(request));
  else e.respondWith(caches.match(request, { ignoreSearch: true }).then(hit => hit || fetch(request)));
});
