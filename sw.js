// One service worker for the whole site (landing, playback, prototype), so each works with no network after one visit.
// Pages: network first (updates show up right away when online), cached copy when offline.
// Other files: cache first.
const CACHE = "mt-aryse-v4";
const FILES = ["./", "icon.svg", "playback/", "playback/manifest.webmanifest", "playback/icon.svg", "prototype/", "prototype/manifest.webmanifest", "prototype/icon-192.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  if (e.request.mode === "navigate") {
    e.respondWith(
      fetch(e.request)
        .then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return res; })
        .catch(() => caches.match(e.request).then((hit) => hit || caches.match("./")))
    );
    return;
  }
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request)));
});
