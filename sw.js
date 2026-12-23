const BOX = 'framepal-app-c2d33baa444b';
const BASE = ["./","app.js","manifest.webmanifest","icons/icon-192.png","m/78-SchibstedGrotesk_400Regular.ttf","m/79-SchibstedGrotesk_500Medium.ttf","m/80-SchibstedGrotesk_600SemiBold.ttf","m/81-SchibstedGrotesk_700Bold.ttf","m/82-SchibstedGrotesk_800ExtraBold.ttf","m/84-back-icon-mask.png","m/85-back-icon.png","m/86-clear-icon.png","m/87-close-icon.png","m/88-search-icon.png","m/89-korn.png"];
// Prüfsummen: Liefert der Server beim Veröffentlichen kurz noch alte Dateien, wird diese Ablage verworfen und später neu versucht.
const SUM = {"./":"75846470d81c70b4c66a487e8c1adb0a017f8917a3a2c8fb7dcc2ebe3d660a52","app.js":"30dfd3b43f6e9567d8abac8e84860784734703303ec1ea2f23c254c5e6de2e78"};
const hex = async (r) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await r.arrayBuffer()))].map((x) => x.toString(16).padStart(2, '0')).join('');
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(BOX).then((c) => Promise.all(BASE.map(async (u) => {
    const r = await fetch(u, { cache: 'no-cache' });
    if (!r.ok || (SUM[u] && (await hex(r.clone())) !== SUM[u])) throw new Error(u);
    await c.put(u, r);
  }))).then(() => self.skipWaiting(), async (x) => { await caches.delete(BOX); throw x; }));
});
self.addEventListener('activate', (e) => {
  // Die vorige Ablage bleibt noch liegen, falls eine offene Seite daraus läuft.
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('framepal-app-') && k !== BOX).slice(0, -1).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
const HOME = new URL('./', location).pathname;
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(HOME) || r.headers.has('range')) return;
  const page = r.mode === 'navigate';
  if (page && u.pathname !== HOME && u.pathname !== HOME + 'index.html') return;
  e.respondWith((async () => {
    const box = await caches.open(BOX);
    const kept = (await box.match(page ? './' : r, { ignoreSearch: true })) ?? (page ? undefined : await caches.match(r, { ignoreSearch: true }));
    if (kept) return kept;
    const got = await fetch(r);
    // Zierschriften kommen erst dazu, wenn sie jemand braucht.
    if (got.ok && u.pathname.endsWith('.ttf')) box.put(r, got.clone()).catch(() => {});
    return got;
  })());
});
