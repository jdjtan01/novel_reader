// App files and chapter lists: newest first, saved copy when offline.
// Chapters: saved copy straight away, refreshed in the background.
const APP = 'novels-app-v2', TEXT = 'novels-text-v1';
const SHELL = ['./', 'reader/style.css', 'reader/app.js', 'reader/scenes.js', 'reader/fonts/grenze-gotisch-latin-wght-normal.woff2', 'reader/marked.js', 'manifest.webmanifest', 'README.md', 'reader/icon-192.png',
  'reader/fonts/literata-latin-wght-normal.woff2', 'reader/fonts/literata-latin-wght-italic.woff2', 'reader/fonts/schibsted-grotesk-latin-wght-normal.woff2'];
self.addEventListener('install', e => { e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('novels-') && k !== APP && k !== TEXT).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith(/\/chapter-\d+[^/]*\.md$/.test(u.pathname) ? chapter(e) : fresh(e));
});
async function chapter(e) {
  const c = await caches.open(TEXT), old = await c.match(e.request);
  const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
  if (old) { e.waitUntil(net.catch(() => {})); return old; }
  return net;
}
async function fresh(e) {
  const c = await caches.open(APP);
  try { const r = await fetch(e.request); if (r.ok) c.put(e.request, r.clone()); return r; }
  catch (err) { const old = await c.match(e.request, { ignoreSearch: true }) || (e.request.mode === 'navigate' && await c.match('./')); if (old) return old; throw err; }
}
