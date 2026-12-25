const BOX = 'framepal-app-ff1f9bda3995';
const BASE = ["./","app.js","manifest.webmanifest","icons/icon-192.png","icons/badge-96.png","m/78-SchibstedGrotesk_400Regular.ttf","m/79-SchibstedGrotesk_500Medium.ttf","m/80-SchibstedGrotesk_600SemiBold.ttf","m/81-SchibstedGrotesk_700Bold.ttf","m/82-SchibstedGrotesk_800ExtraBold.ttf","m/84-back-icon-mask.png","m/85-back-icon.png","m/86-clear-icon.png","m/87-close-icon.png","m/88-search-icon.png","m/89-korn.png"];
// Prüfsummen: Liefert der Server beim Veröffentlichen kurz noch alte Dateien, wird diese Ablage verworfen und später neu versucht.
const SUM = {"./":"75846470d81c70b4c66a487e8c1adb0a017f8917a3a2c8fb7dcc2ebe3d660a52","app.js":"93dbf6e32200309b15c7f6cf31a7600d341d80ab627923ab37d80da79a3149fa"};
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

// Teil des Service Workers für Mitteilungen, scripts/pack-preview.mjs hängt ihn an sw.js an (HOME kommt von dort).
// Gegenstück auf der Seite: src/services/push.web.ts. Geprüft in tests/sw.test.ts.
// Hier merken sich Service Worker und Seite etwas füreinander. Der Name beginnt absichtlich nicht wie die Ablagen oben.
const NOTES = 'framepal-push';
const pages = async () => (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter((c) => new URL(c.url).pathname.startsWith(HOME));
// Steht der Chat, um den es geht, gerade offen da? Antwortet die Seite nicht gleich, gilt nein.
const asked = (page, data) => new Promise((ok) => {
  const line = new MessageChannel(), done = (yes) => { line.port1.close(); ok(yes); };
  setTimeout(() => done(false), 400);
  line.port1.onmessage = (e) => done(e.data === true);
  page.postMessage({ offen: data }, [line.port2]);
});
// iPhone und Safari verlangen, dass jede Nachricht sichtbar wird, sonst entziehen sie die Erlaubnis. Andere erlauben Stille, solange die Seite offen ist.
const STRICT = !/Chrom|Firefox/.test(navigator.userAgent);
self.addEventListener('push', (e) => e.waitUntil((async () => {
  let m = {};
  try { m = e.data.json() ?? {}; } catch { /* unlesbar, trotzdem etwas anzeigen */ }
  const front = (await pages()).find((c) => c.visibilityState === 'visible');
  const silent = !!front && !!m.data && (await asked(front, m.data));
  if (silent && !STRICT) return;
  const tag = m.tag || 'framepal';
  await self.registration.showNotification(m.title || 'Framepal', { body: m.body || 'Es gibt etwas Neues', tag, renotify: !silent && m.again === true, silent, lang: 'de', icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', data: { target: m.data ?? null, at: Date.now() } });
  if (silent) return (await self.registration.getNotifications({ tag })).forEach((n) => n.close());
  // Zahl am App-Symbol: was seit dem letzten Öffnen gekommen ist und noch dasteht. Wer die App gerade ansieht, braucht keine.
  if (front || !navigator.setAppBadge) return;
  const seen = Number(await (await (await caches.open(NOTES)).match('gesehen'))?.text()) || 0;
  await navigator.setAppBadge((await self.registration.getNotifications()).filter((n) => (n.data?.at ?? 0) > seen).length).catch(() => {});
})()));
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    // Das Ziel liegt in der Ablage statt in der Adresse: So findet es auch eine App, die gerade erst startet oder aufwacht.
    const kept = caches.open(NOTES).then((c) => c.put('ziel', new Response(JSON.stringify({ target: e.notification.data?.target, at: Date.now() }))));
    const list = await pages(), page = list.find((c) => c.visibilityState === 'visible') ?? list[0];
    if (!page) { await kept; return self.clients.openWindow('./'); }
    const shown = page.focus().catch(() => self.clients.openWindow('./'));
    await kept;
    page.postMessage('ziel');
    await shown;
  })());
});
// Der Browser hat das Abo erneuert: gleich wieder anmelden. Dem Server sagt es die App, sofort oder beim nächsten Öffnen.
self.addEventListener('pushsubscriptionchange', (e) => e.waitUntil((async () => {
  const options = e.oldSubscription?.options;
  if (!e.newSubscription && options?.applicationServerKey) await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: options.applicationServerKey }).catch(() => {});
  (await pages()).forEach((c) => c.postMessage('abo'));
})()));
