const BOX = 'framepal-app-f4c9160f1cb8';
const BASE = ["./","app.js","manifest.webmanifest","icons/icon-192.png","m/70-BebasNeue_400Regular.ttf","m/71-Caveat_700Bold.ttf","m/72-PermanentMarker_400Regular.ttf","m/73-PlayfairDisplay_700Bold.ttf","m/74-SchibstedGrotesk_400Regular.ttf","m/75-SchibstedGrotesk_500Medium.ttf","m/76-SchibstedGrotesk_600SemiBold.ttf","m/77-SchibstedGrotesk_700Bold.ttf","m/78-SchibstedGrotesk_800ExtraBold.ttf","m/79-SpaceMono_700Bold.ttf","m/80-back-icon-mask.png","m/81-back-icon.png","m/82-clear-icon.png","m/83-close-icon.png","m/84-search-icon.png","m/85-korn.png"];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(BOX).then((c) => Promise.all(BASE.map((u) => fetch(u, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(u); return c.put(u, r); })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('framepal-app-') && k !== BOX).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope) || r.headers.has('range')) return;
  const page = r.mode === 'navigate';
  const kept = () => caches.open(BOX).then((c) => c.match(page ? './' : r, { ignoreSearch: true }));
  e.respondWith((async () => {
    const net = fetch(r);
    net.catch(() => {});
    try {
      return await Promise.race([net, new Promise((_, no) => setTimeout(no, 4000))]);
    } catch {
      return (await kept()) ?? net;
    }
  })());
});
