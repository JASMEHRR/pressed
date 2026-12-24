// Fresh copy when online, saved copy when not. Also adds the two headers that let the photo cutter use more than one core.
const C = 'pressed-17', SHELL = ['./', 'style.css', 'fonts/familjen.woff2', 'fonts/figtree.woff2', ...['app', 'state', 'bag', 'image', 'planner', 'units', 'plan-text', 'clothes-text', 'guess', 'shot', 'share', 'weather', 'sample', 'store', 'cut', 'cut-worker', 'join', 'matte-worker', 'iron', 'ironed', 'config', 'account', 'cloud', 'sync', 'merge'].map(f => `src/${f}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('pressed-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
const headers = r => { const h = new Headers(r.headers); h.set('cross-origin-opener-policy', 'same-origin'); h.set('cross-origin-embedder-policy', 'require-corp'); h.set('cross-origin-resource-policy', 'same-origin'); return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h }); };
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope) || /\/signin\.html/.test(e.request.url)) return; // the page Google sends people back to has a one-time code in its address, which must not be kept
  const saved = () => caches.match(e.request, { ignoreSearch: true }), fresh = () => fetch(e.request).then(r => { if (r.ok && r.status === 200) { const k = r.clone(); e.waitUntil(caches.open(C).then(c => c.put(e.request, k)).catch(() => {})); } return r; });
  e.respondWith((async () => { const big = /\/(vendor|fonts)\//.test(e.request.url), r = big ? (await saved()) || await fresh() : await fresh().catch(async () => (await saved()) || Response.error()); return r.type === 'error' ? r : headers(r); })());
});
